/**
 * frames2d renderer — plays the free-form named frame-sequence tracks of a
 * frames2d pet (manifest v2 'frames2d' block). The pet center picks the
 * track from the ActivityPhase stream (phase -> track map, idle fallback);
 * the gameplay driver may force a track through the handle's setState
 * override (drag/work/sleep/shop...), and a finished non-loop track settles
 * into its fallback, releasing the override when the fallback matches the
 * phase-mapped track. Rendering never throws: a broken track list degrades
 * to the first decodable frame, and the 1.2 s stall watchdog re-kicks the
 * playback chain after timer throttling.
 *
 * Frame presentation has two modes picked once at mount by capability
 * probing:
 * - Canvas bitmap buffer (default where createImageBitmap/fetch/2D context
 *   exist): frames are decoded once into an ImageBitmap on demand, with a
 *   bounded look-ahead window over the playing track, and drawn onto one
 *   <canvas> - steady-state playback issues zero DOM mutations and zero
 *   re-decodes (measured hotspot: swapping <img>.src per frame drove image
 *   decode + invalidation every tick).
 * - Classic <img> fallback (jsdom/tests or missing APIs): identical to the
 *   historical behavior - cache-warm Image elements plus guarded src swaps,
 *   so environments without modern decoding keep working unchanged.
 *
 * @module dsh-pets-multiworkers/client/renderers/frames2d
 */
import { PET_RENDERER_API_VERSION } from "../../contracts/renderer.js";
import { animationFps, optionalFps, playbackFrameDuration } from "../../animation.js";
import { calibrated, isRun, physicalTrack, workFrames, takeImage } from "../run-cycles.js";
import { applyEnvelopeTrack, petEnvelopes } from "../pet-hit-envelope.js";
import { OUTFITS } from "../../session-colors.js";
import { dyeFrame } from "../outfit-colors.js";
export function canDyeFrames() {
    return typeof createImageBitmap === 'function' && typeof fetch === 'function'
        && typeof OffscreenCanvas === 'function' && typeof OffscreenCanvas.prototype.transferToImageBitmap === 'function';
}
/** Stall watchdog period: a looping track stuck longer re-kicks its chain. */
const WATCHDOG_MS = 1200;
function isRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
/** Fail-closed client-side validation of the served frames2d block. */
function validateFrames2dConfig(config) {
    if (!isRecord(config) || !isRecord(config.tracks) || !isRecord(config.phases)) {
        throw new Error('frames2d config requires tracks and phases objects');
    }
    const tracks = {};
    for (const [name, raw] of Object.entries(config.tracks)) {
        if (!isRecord(raw) || !Array.isArray(raw.frames) || raw.frames.length === 0
            || raw.frames.some(f => typeof f !== 'string' || f === '')
            || !Array.isArray(raw.durations) || raw.durations.length !== raw.frames.length
            || raw.durations.some(d => typeof d !== 'number' || !(d > 0))) {
            throw new Error('frames2d track ' + JSON.stringify(name) + ' needs same-length frames/durations');
        }
        tracks[name] = {
            frames: raw.frames,
            durations: raw.durations,
            loop: raw.loop !== false,
            ...(typeof raw.fallback === 'string' ? { fallback: raw.fallback } : {}),
        };
    }
    const phases = config.phases;
    if (typeof phases.idle !== 'string' || tracks[phases.idle] === undefined) {
        throw new Error('frames2d phases.idle must name an existing track');
    }
    // Skins: keep entries whose idleTrack survives validation and loops —
    // a non-looping base idle would settle into itself forever. Click actions
    // with an unresolvable track are dropped from that skin.
    let skins;
    if (Array.isArray(config.skins)) {
        const resolved = [];
        for (const skin of config.skins) {
            if (!isRecord(skin) || typeof skin.id !== 'string' || typeof skin.label !== 'string'
                || typeof skin.idleTrack !== 'string' || skin.idleTrack === '')
                continue;
            const target = tracks[skin.idleTrack];
            if (target === undefined || !target.loop)
                continue;
            let clickActions;
            if (Array.isArray(skin.clickActions)) {
                const kept = [];
                for (const action of skin.clickActions) {
                    if (!isRecord(action) || typeof action.track !== 'string' || action.track === ''
                        || typeof action.probability !== 'number' || !(action.probability > 0) || action.probability > 1)
                        continue;
                    if (tracks[action.track] === undefined)
                        continue;
                    kept.push({
                        track: action.track,
                        probability: action.probability,
                        ...(Array.isArray(action.phrases) ? { phrases: action.phrases } : {}),
                    });
                }
                if (kept.length > 0)
                    clickActions = kept;
            }
            let gameplayTracks;
            if (isRecord(skin.gameplayTracks)) {
                const kept = {};
                for (const [state, trackName] of Object.entries(skin.gameplayTracks)) {
                    if (typeof trackName !== 'string' || trackName === '' || tracks[trackName] === undefined)
                        continue;
                    kept[state] = trackName;
                }
                if (Object.keys(kept).length > 0)
                    gameplayTracks = kept;
            }
            resolved.push({
                id: skin.id,
                label: skin.label,
                idleTrack: skin.idleTrack,
                ...(clickActions === undefined ? {} : { clickActions }),
                ...(gameplayTracks === undefined ? {} : { gameplayTracks }),
            });
        }
        if (resolved.length > 0)
            skins = resolved;
    }
    const frameDensity = Number.isInteger(config.frameDensity) && config.frameDensity >= 1 && config.frameDensity <= 4
        ? config.frameDensity : 1;
    return { tracks, frameDensity,
        ...(OUTFITS.includes(config.outfit) ? { outfit: config.outfit } : {}),
        ...(typeof config.initialTrack === 'string' && tracks[config.initialTrack] !== undefined ? { initialTrack: config.initialTrack } : {}),
        ...(config.isSecondary === true ? { isSecondary: true } : {}),
        ...(config.tickMode === true ? { tickMode: true } : {}), phases: phases, ...(skins === undefined ? {} : { skins }) };
}
export const frames2dRenderer = {
    id: 'frames2d',
    apiVersion: PET_RENDERER_API_VERSION,
    validateConfig: validateFrames2dConfig,
    mount(ctx, config) {
        const measured = calibrated(ctx.petId);
        let secondary = config.isSecondary === true;
        let tickMode = config.tickMode === true;
        if (measured)
            config = { ...config, tracks: workFrames(ctx.petId, config.tracks) };
        const reducedMotion = typeof window !== 'undefined'
            && typeof window.matchMedia === 'function'
            && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        // Capability probe: the canvas path needs decode-to-bitmap, same-origin
        // fetch, and a real 2D context (jsdom returns null and falls back below).
        let canvas = null;
        let context2d = null;
        let img = null;
        try {
            if (typeof createImageBitmap === 'function' && typeof fetch === 'function') {
                const probe = document.createElement('canvas');
                // A 200 px sprite is cheaper to blit than a separate GPU-backed
                // drawing surface for every transparent secondary window.
                const c2d = probe.getContext('2d', measured ? { willReadFrequently: true } : undefined);
                if (c2d !== null) {
                    canvas = probe;
                    context2d = c2d;
                }
            }
        }
        catch {
            canvas = null;
            context2d = null;
        }
        if (canvas !== null && context2d !== null) {
            canvas.dataset.dshPetFrames2d = ctx.petId;
            canvas.draggable = false;
            canvas.style.width = '100%';
            canvas.style.height = '100%';
            canvas.style.objectFit = 'contain';
            canvas.style.pointerEvents = 'none';
            ctx.container.appendChild(canvas);
        }
        else {
            img = document.createElement('img');
            img.dataset.dshPetFrames2d = ctx.petId;
            img.alt = '';
            img.draggable = false;
            img.style.width = '100%';
            img.style.height = '100%';
            img.style.objectFit = 'contain';
            img.style.pointerEvents = 'none';
            ctx.container.appendChild(img);
        }
        // All calibrated strips have a common source height. Let the decoder
        // preserve each strip's own aspect ratio (the props can change width).
        // Quantize up to cover fractional DPI without decoding larger than native.
        const nativeHeight = measured && canvas ? petEnvelopes[ctx.petId]?.height : undefined;
        function displayHeight() {
            if (!nativeHeight)
                return undefined;
            const cssHeight = ctx.container.clientHeight;
            if (!cssHeight)
                return nativeHeight;
            return Math.min(nativeHeight, Math.ceil(cssHeight * (window.devicePixelRatio || 1) / 8) * 8);
        }
        let decodeHeight = displayHeight();
        // The largest native loop occupies 8.66 MiB (61 x 186 x 200). Retire
        // inactive tracks on transitions, independently of the hard byte cap.
        const maxBytes = (measured ? 10 : 32) * 1024 * 1024;
        const decoding = new Map();
        const decodedFrames = new Map();
        const inFlight = new Map();
        let decodedBytes = 0, requestedUrl;
        const closeFrame = (frame) => {
            try {
                frame.source.close?.();
            }
            catch { /* already released */ }
        };
        // Transfer the recolored bitmap into the existing LRU. Nothing runs on
        // a cache hit and switching outfits doesn't retain an extra set of frames.
        let outfit = config.outfit;
        let scratch;
        const colorFrame = (frame) => {
            if (!outfit || scratch === null)
                return frame;
            const { width, height } = frame;
            try {
                if (!scratch)
                    scratch = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true });
                if (!scratch)
                    return frame;
                const buffer = scratch.canvas;
                if (buffer.width !== width)
                    buffer.width = width;
                if (buffer.height !== height)
                    buffer.height = height;
                // transferToImageBitmap leaves a blank backing store for the next frame.
                scratch.drawImage(frame.source, 0, 0, width, height);
                const pixels = scratch.getImageData(0, 0, width, height);
                dyeFrame(pixels.data, width, height, ctx.petId, outfit);
                scratch.putImageData(pixels, 0, 0);
                const source = buffer.transferToImageBitmap();
                closeFrame(frame);
                return { source, width, height };
            }
            catch {
                scratch = null; // A blocked canvas read must not interrupt playback.
                return frame;
            }
        };
        const releaseFrame = (url) => {
            decoding.delete(url);
            inFlight.get(url)?.abort();
            inFlight.delete(url);
            const frame = decodedFrames.get(url);
            if (frame) {
                decodedFrames.delete(url);
                decodedBytes -= frame.width * frame.height * 4;
                closeFrame(frame);
            }
        };
        const trimFrames = (newest) => {
            for (const url of decodedFrames.keys()) {
                if (decodedBytes <= maxBytes)
                    break;
                // Do not close a frame before a queued canvas paint can consume it.
                // A single oversized source is allowed, as is the newest decode.
                if (url === requestedUrl || url === newest)
                    continue;
                releaseFrame(url);
            }
        };
        // All frame fetches funnel through a small pool. Full-library warm passes
        // on large pets fire 1100+ requests at once, which trips the browser's
        // in-flight request limit (net::ERR_INSUFFICIENT_RESOURCES) and fails
        // whole batches of frames while starving the rest of the page. Playback
        // demand jumps ahead of the warm backlog.
        const poolLimit = () => measured ? secondary ? 2 : 4 : 8;
        const frameQueue = [];
        let activeFrames = 0;
        const releaseExcept = (keep) => {
            for (const url of decoding.keys())
                if (!keep?.has(url))
                    releaseFrame(url);
            for (let i = frameQueue.length - 1; i >= 0; i--) {
                if (!keep?.has(frameQueue[i].url))
                    frameQueue.splice(i, 1)[0].release(false);
            }
        };
        const decodeFrame = async (url, signal) => {
            try {
                const response = await fetch(url, { signal });
                if (!response.ok)
                    throw new Error('http ' + response.status);
                const blob = await response.blob();
                if (signal.aborted)
                    return undefined;
                const bitmap = decodeHeight && nativeHeight && decodeHeight < nativeHeight
                    ? await createImageBitmap(blob, { resizeHeight: decodeHeight, resizeQuality: 'high' })
                    : await createImageBitmap(blob);
                return { source: bitmap, width: bitmap.width, height: bitmap.height };
            }
            catch {
                if (signal.aborted)
                    return undefined;
                // Fail-open: classic Image decode keeps non-modern runtimes alive.
                return await new Promise((resolve) => {
                    try {
                        const pre = new Image();
                        const finish = (frame) => {
                            signal.removeEventListener('abort', cancel);
                            pre.onload = pre.onerror = null;
                            resolve(frame);
                        };
                        const cancel = () => { finish(); pre.removeAttribute?.('src'); };
                        signal.addEventListener('abort', cancel, { once: true });
                        pre.onload = () => finish(pre.naturalWidth > 0 ? { source: pre, width: pre.naturalWidth, height: pre.naturalHeight } : undefined);
                        pre.onerror = () => finish();
                        pre.src = url;
                    }
                    catch {
                        resolve(undefined);
                    }
                });
            }
        };
        const pumpFrames = () => {
            while (activeFrames < poolLimit() && frameQueue.length > 0) {
                const queued = frameQueue.shift();
                activeFrames += 1;
                queued.release(true);
            }
        };
        const loadFrame = (url, jump = false) => {
            // Jump first: warm-enqueued frames already carry their memo, so a
            // playback demand must reorder the unstarted entry before the cache
            // lookup short-circuits.
            if (jump) {
                requestedUrl = url;
                const index = frameQueue.findIndex((queued) => queued.url === url);
                if (index > 0)
                    frameQueue.unshift(frameQueue.splice(index, 1)[0]);
            }
            const warm = jump && !decoding.has(url) ? takeImage(url) : undefined;
            if (warm) {
                const decoded = colorFrame({ source: warm, width: warm.naturalWidth, height: warm.naturalHeight });
                decodedFrames.set(url, decoded);
                decodedBytes += decoded.width * decoded.height * 4;
                decoding.set(url, Promise.resolve(decoded));
                trimFrames(url);
            }
            const cached = decoding.get(url);
            if (cached !== undefined) {
                const frame = decodedFrames.get(url);
                if (frame !== undefined) {
                    decodedFrames.delete(url);
                    decodedFrames.set(url, frame);
                }
                return cached;
            }
            let release;
            const gate = new Promise((resolve) => { release = resolve; });
            const job = gate.then(async (start) => {
                if (!start)
                    return undefined;
                try {
                    if (disposed || decoding.get(url) !== job)
                        return undefined;
                    const controller = new AbortController();
                    inFlight.set(url, controller);
                    let frame = await decodeFrame(url, controller.signal);
                    // createImageBitmap cannot be cancelled. A late result for the
                    // same URL must never evict a newer decode or paint over it.
                    if (decoding.get(url) !== job) {
                        if (frame)
                            closeFrame(frame);
                        return undefined;
                    }
                    inFlight.delete(url);
                    if (!frame) {
                        decoding.delete(url);
                        return undefined;
                    }
                    frame = colorFrame(frame);
                    decodedFrames.set(url, frame);
                    decodedBytes += frame.width * frame.height * 4;
                    trimFrames(url);
                    return frame;
                }
                finally {
                    activeFrames -= 1;
                    pumpFrames();
                }
            });
            decoding.set(url, job);
            const entry = { url, release };
            if (jump)
                frameQueue.unshift(entry);
            else
                frameQueue.push(entry);
            pumpFrames();
            return job;
        };
        /**
         * Bounded look-ahead window: decode only the frames playback is about to
         * need. The historical warm pass decoded every frame of every track up
         * front - a shipped pet carries ~1.1k 512x683 frames, so that pass pulls
         * tens of megabytes and retains every decoded bitmap for the life of the
         * page. Prefetching the playing track's next frames keeps loops and phase
         * switches warm while unplayed tracks (and every unselected skin's
         * frames) stay on demand, where playback jumps the queue anyway.
         */
        const prefetchCount = () => reducedMotion ? 0 : measured ? secondary ? 2 : 4 : 12;
        const prefetchAhead = (trackId, index) => {
            const def = config.tracks[trackId];
            if (def === undefined)
                return;
            const end = Math.min(def.frames.length, index + 1 + prefetchCount());
            for (let ahead = index + 1; ahead < end; ahead += 1) {
                const url = def.frames[ahead];
                if (url !== undefined)
                    void loadFrame(url);
            }
        };
        let disposed = false;
        let timer;
        let watchdog;
        let track = config.initialTrack ?? config.phases.idle;
        let frameIndex = 0;
        let releaseThrough = 0;
        let lastAdvance = Date.now();
        let override;
        let activityTrack = config.initialTrack;
        let playbackFps;
        let runningLimit = 0;
        let otherActionFps = 0;
        // Skin base idle: every "back to idle" target resolves through this
        // (idle phase, unmapped phases and fallbacks), so a selected skin swaps
        // the pet's resting look without touching gameplay tracks.
        let baseIdle = config.phases.idle;
        let drawToken = 0;
        let lastDrawnUrl;
        const trackForPhase = (phase) => {
            const mapped = config.phases[phase];
            if (mapped === undefined)
                return baseIdle;
            const target = mapped === config.phases.idle ? baseIdle : mapped;
            return config.tracks[target] !== undefined ? target : baseIdle;
        };
        const activityTarget = () => activityTrack === undefined
            ? trackForPhase(ctx.phase.get())
            : activityTrack === config.phases.idle ? baseIdle : activityTrack;
        const durationOf = (ms) => {
            // Apply the speed limits in the original eight-frame unit. A four-pose
            // stride at one reference fps must take eight seconds, just like the whale.
            const base = playbackFrameDuration(track, ms, playbackFps, runningLimit, otherActionFps);
            return measured && tickMode && isRun(track) && playbackFps !== undefined
                ? base * 8 / (config.tracks[track]?.frames.length || 8) : base;
        };
        const frameDuration = () => durationOf(config.tracks[track]?.durations[frameIndex] ?? 200);
        let loopDuration = 0;
        /** Canvas path: paints the newest requested frame; stale draws drop out. */
        const paintCanvas = (url) => {
            if (context2d === null || canvas === null)
                return;
            const myToken = ++drawToken;
            void loadFrame(url, true).then((frame) => {
                if (disposed || frame === undefined || myToken !== drawToken)
                    return;
                if (lastDrawnUrl === url)
                    return;
                lastDrawnUrl = url;
                // The predecoded entry image and legacy fallbacks may still be at
                // source resolution. Present them on the same grid as the bitmaps.
                const height = Math.min(frame.height, decodeHeight ?? frame.height);
                const width = Math.ceil(frame.width * height / frame.height);
                if (canvas.width !== width || canvas.height !== height) {
                    canvas.width = width;
                    canvas.height = height;
                }
                else {
                    context2d.clearRect(0, 0, canvas.width, canvas.height);
                }
                context2d.drawImage(frame.source, 0, 0, width, height);
            }).catch(() => { });
        };
        const show = (trackId, index) => {
            const def = config.tracks[trackId];
            const url = def?.frames[index];
            if (url === undefined)
                return;
            const element = canvas ?? img;
            if (element !== null && element.dataset.dshPetTrack !== trackId)
                element.dataset.dshPetTrack = trackId;
            const sprite = ctx.container.closest('[data-dsh-pet-hit]');
            if (sprite)
                applyEnvelopeTrack(sprite, physicalTrack(ctx.petId, trackId));
            if (img !== null) {
                if (img.getAttribute('src') !== url)
                    img.src = url;
                return;
            }
            // A one-shot never needs frames behind the playhead again. Also
            // release frames skipped by the secondary window's paint limiter.
            if (measured && !def.loop) {
                while (releaseThrough < index)
                    releaseFrame(def.frames[releaseThrough++]);
            }
            paintCanvas(url);
            if (frameQueue.length < poolLimit())
                prefetchAhead(trackId, index);
        };
        const schedule = (ms) => {
            if (disposed)
                return;
            // Skip intermediate paints on fast streams. Elapsed time still advances
            // the full stride so a secondary pet does not run in slow motion.
            timer = setTimeout(tick, measured ? Math.max(ms, secondary ? 1000 / 24 : 1000 / 60) : ms);
        };
        function tick() {
            if (disposed)
                return;
            const def = config.tracks[track];
            if (def === undefined || def.frames.length === 0)
                return;
            const now = Date.now();
            let remaining = Math.max(0, now - lastAdvance);
            if (def.loop) {
                loopDuration ||= def.durations.reduce((sum, ms) => sum + durationOf(ms), 0);
                remaining %= loopDuration;
            }
            let completed = false;
            while (remaining >= frameDuration()) {
                remaining -= frameDuration();
                if (frameIndex + 1 < def.frames.length)
                    frameIndex++;
                else if (def.loop)
                    frameIndex = 0;
                else {
                    completed = true;
                    break;
                }
            }
            if (!completed) {
                lastAdvance = now - remaining;
                show(track, frameIndex);
                schedule(Math.max(1, frameDuration() - remaining));
                return;
            }
            // Non-loop completion: settle into the fallback — an explicit fallback to
            // a real track wins, except when it points back at the manifest idle
            // (that resolves through the skin base idle); anything else lands on
            // the skin base idle. When the settle target is what the phase map
            // plays anyway, release the gameplay override.
            if (measured && track === 'peek' && ctx.petId !== 'whale-fish' && activityTrack === 'peek' && override === undefined && config.tracks.running) {
                play('running');
                return;
            }
            const target = def.fallback !== undefined && config.tracks[def.fallback] !== undefined
                ? (def.fallback === config.phases.idle ? baseIdle : def.fallback)
                : baseIdle;
            if (activityTrack !== undefined && override !== undefined && target === baseIdle) {
                override = undefined;
                play(activityTarget());
                return;
            }
            if (target === activityTarget())
                override = undefined;
            play(target);
        }
        function play(trackId) {
            if (disposed)
                return;
            if (config.tracks[trackId] === undefined)
                trackId = baseIdle;
            if (timer !== undefined)
                clearTimeout(timer);
            const turn = measured && isRun(track) && isRun(trackId) && track !== trackId;
            const progress = turn ? Math.min(1, Math.max(0, (Date.now() - lastAdvance) / frameDuration())) : 0;
            if (measured && canvas && trackId !== track) {
                const next = config.tracks[trackId];
                const keep = new Set(next.frames);
                // Reversing a stride is common. Keep the opposite short cut when
                // already decoded, without fetching it just in case.
                if (isRun(trackId)) {
                    const reverse = trackId === 'running-left' ? 'running-right' : 'running-left';
                    for (const url of config.tracks[reverse]?.frames ?? [])
                        keep.add(url);
                }
                // A temporary tap or knock should not cause the current loop to
                // load from scratch. Only the currently held loop is eligible.
                const resume = config.tracks[activityTarget()];
                if (!next.loop && resume?.loop)
                    for (const url of resume.frames)
                        keep.add(url);
                releaseExcept(keep);
            }
            track = trackId;
            releaseThrough = 0;
            if (!turn || frameIndex >= config.tracks[track].frames.length)
                frameIndex = 0;
            loopDuration = 0;
            lastAdvance = Date.now() - progress * frameDuration();
            show(track, frameIndex);
            if (reducedMotion)
                return;
            schedule((1 - progress) * frameDuration());
        }
        const unsubscribe = ctx.phase.subscribe((phase) => {
            if (override !== undefined)
                return;
            const target = activityTrack === undefined ? trackForPhase(phase) : activityTarget();
            if (target !== track)
                play(target);
        });
        // Watchdog: a throttled-away timer (background tab) leaves the chain
        // dead; re-kick when a looping track has not advanced on schedule.
        if (!reducedMotion) {
            watchdog = setInterval(() => {
                if (disposed)
                    return;
                const def = config.tracks[track];
                if (def === undefined || !def.loop)
                    return;
                const expected = frameDuration() + WATCHDOG_MS;
                if (Date.now() - lastAdvance > expected) {
                    // Keep one scheduling chain even after a suspended desktop wakes.
                    if (timer !== undefined)
                        clearTimeout(timer);
                    tick();
                }
            }, WATCHDOG_MS);
        }
        // A change of scale affects resolution, never animation time. Coalesce
        // size slider and monitor changes. Keep the last painted pixels visible
        // until the new decode arrives, including under reduced motion.
        let resizeTimer;
        let resizeObserver;
        const resize = () => {
            if (disposed)
                return;
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => {
                const next = displayHeight();
                if (disposed || decodeHeight === next || !ctx.container.clientHeight)
                    return;
                decodeHeight = next;
                releaseExcept();
                lastDrawnUrl = undefined;
                show(track, frameIndex);
            }, 120);
        };
        if (nativeHeight) {
            if (typeof ResizeObserver === 'function') {
                resizeObserver = new ResizeObserver(resize);
                try {
                    resizeObserver.observe(ctx.container, { box: 'device-pixel-content-box' });
                }
                catch {
                    resizeObserver.observe(ctx.container);
                }
            }
            window.addEventListener('resize', resize);
        }
        play(track);
        let disposedOnce = false;
        const dispose = () => {
            if (disposedOnce)
                return;
            disposedOnce = true;
            disposed = true;
            resizeObserver?.disconnect();
            if (nativeHeight)
                window.removeEventListener('resize', resize);
            clearTimeout(resizeTimer);
            unsubscribe();
            if (timer !== undefined)
                clearTimeout(timer);
            if (watchdog !== undefined)
                clearInterval(watchdog);
            // No outstanding fetch or decode should pin the rest of the cache.
            releaseExcept();
            scratch = undefined;
            if (canvas) {
                canvas.width = 0;
                canvas.height = 0;
            }
            canvas?.remove();
            img?.remove();
        };
        ctx.onCleanup(dispose);
        return {
            dispose,
            setOutfit(next) {
                if (disposed || outfit === next)
                    return;
                outfit = next;
                if (!next)
                    scratch = undefined;
                releaseExcept();
                lastDrawnUrl = undefined;
                show(track, frameIndex);
            },
            setState(next) {
                if (disposed)
                    return;
                if (next === undefined) {
                    override = undefined;
                    const target = activityTarget();
                    if (target !== track)
                        play(target);
                    return;
                }
                if (config.tracks[next] === undefined)
                    return;
                override = next;
                if (next !== track)
                    play(next);
            },
            setIdleTrack(next) {
                if (disposed)
                    return;
                if (next === undefined || (config.tracks[next] !== undefined && config.tracks[next].loop)) {
                    baseIdle = next ?? config.phases.idle;
                }
                // A skin only owns the resting look: re-resolve only when no
                // gameplay override is active (active overrides end into baseIdle).
                if (override === undefined) {
                    const target = activityTarget();
                    if (target !== track)
                        play(target);
                }
            },
            setActivityTrack(next) {
                if (disposed || (next !== undefined && config.tracks[next] === undefined))
                    return;
                if (activityTrack === next)
                    return;
                activityTrack = next;
                if (override === undefined) {
                    const target = activityTarget();
                    if (target !== track)
                        play(target);
                }
            },
            setSecondary(value) {
                if (secondary === value)
                    return;
                secondary = value;
            },
            setPlaybackFps(next, runLimit = 0, actionFps = 0, tick = false) {
                if (disposed)
                    return;
                const value = next === undefined ? undefined : animationFps(next);
                const limit = optionalFps(runLimit), actions = optionalFps(actionFps);
                if (playbackFps === value && runningLimit === limit && otherActionFps === actions && tickMode === tick)
                    return;
                const previous = frameDuration();
                const progress = Math.min(1, Math.max(0, (Date.now() - lastAdvance) / previous));
                loopDuration = 0;
                tickMode = tick;
                playbackFps = value;
                runningLimit = limit;
                otherActionFps = actions;
                if (reducedMotion)
                    return;
                if (timer !== undefined)
                    clearTimeout(timer);
                const duration = frameDuration();
                lastAdvance = Date.now() - progress * duration;
                schedule(Math.max(1, (1 - progress) * duration));
            },
            currentTrack() {
                return track;
            },
        };
    },
};
