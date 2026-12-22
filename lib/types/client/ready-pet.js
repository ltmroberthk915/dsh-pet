import { useEffect, useRef, useState } from 'react';
import { paletteAtlas } from "./palette.js";
import { resolveWorkTrack } from "./work-motion.js";
import { rememberImage, workFrames } from "./run-cycles.js";
import { petJson } from "./pet-api.js";
const loaded = new Map();
function loadDefinition(id) {
    const cached = loaded.get(id);
    if (cached)
        return cached;
    const result = window.dshPetOverlay
        ? window.dshPetOverlay.call('definition')
        : petJson('/api/pet/pets?id=' + encodeURIComponent(id)).then(entries => entries[0]);
    const job = result.then(entry => {
        if (!entry?.frames2d || entry.id !== id)
            throw new Error('Stale character response');
        return entry;
    }).catch(error => { loaded.delete(id); throw error; });
    if (loaded.size >= (window.dshPetOverlay ? 2 : 6))
        loaded.delete(loaded.keys().next().value);
    loaded.set(id, job);
    return job;
}
function entryFrame(definition, state) {
    if (!definition.frames2d)
        return paletteAtlas(definition.atlasUrl, definition.id, state.color, definition.compactPalettes);
    const { tracks, phases } = definition.frames2d;
    const track = resolveWorkTrack(definition.id, tracks, state) ?? phases[state.phase] ?? phases.idle;
    return workFrames(definition.id, tracks)[track]?.frames[0] ?? definition.atlasUrl;
}
/** Commit an identity only after its actual entry pose has decoded. A newer
 * selection invalidates pending work, including a slow A → B → A response. */
export function useReadyPet(list, incoming) {
    const summary = list.find(d => d.id === incoming?.pet.id);
    const active = incoming?.display.visible && !incoming.display.bubbleOnly;
    const deferred = active && !!summary && (summary.renderer === 'frames2d' && !summary.frames2d
        || typeof Image.prototype.decode === 'function' && (!summary.renderer || ['frames2d', 'sprite2d'].includes(summary.renderer)));
    const [ready, setReady] = useState();
    const [failed, setFailed] = useState();
    const latest = useRef(incoming);
    latest.current = incoming;
    const previous = useRef(undefined);
    const palette = summary?.renderer === 'frames2d' ? undefined : incoming?.color?.palette;
    useEffect(() => {
        let stale = false, retry;
        if (!deferred || !summary) {
            setReady(undefined);
            setFailed(undefined);
            return;
        }
        const prepare = async () => {
            try {
                const definition = summary.renderer === 'frames2d' && !summary.frames2d ? await loadDefinition(summary.id) : summary;
                if (stale || !latest.current)
                    return;
                const url = entryFrame(definition, latest.current);
                if (typeof Image.prototype.decode === 'function') {
                    const image = new Image();
                    image.src = url;
                    await image.decode();
                    if (stale)
                        return;
                    if (definition.frames2d)
                        rememberImage(url, image);
                }
                if (latest.current?.pet.id === summary.id) {
                    setReady({ definition, snapshot: latest.current, url });
                    setFailed(undefined);
                }
            }
            catch {
                if (!stale) {
                    setFailed(summary.id);
                    retry = setTimeout(() => void prepare(), 3000);
                }
            }
        };
        void prepare();
        return () => { stale = true; clearTimeout(retry); };
    }, [summary, deferred, palette]);
    const presented = !incoming || !summary || !active ? undefined
        : !deferred ? { definition: summary, snapshot: incoming, url: undefined }
            : ready?.definition.id === incoming.pet.id ? { ...ready, snapshot: incoming } : previous.current;
    if (presented || !active)
        previous.current = presented;
    return { definition: presented?.definition ?? (!active ? summary : undefined), snapshot: presented?.snapshot ?? incoming,
        preparedUrl: presented?.url, failed: failed !== undefined && failed === summary?.id };
}
