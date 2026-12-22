/**
 * Pet HTTP routes — the browser half talks to the host through plain
 * same-origin JSON endpoints ('/api/pet/*') and loads pet assets from
 * '/pet/<id>/*'. The '/plugins/' endpoint only serves client bundles and RPC
 * domains are platform-registered, so the pet serves its own API and media —
 * the same pattern as dsh-remote-web-ui's '/api/pair' family. The asset route
 * is one prefix registration serving every registry entry (manifest, atlas,
 * optional previews), so adding a pet never touches route wiring. Both the
 * JSON API, the asset prefix, and the Live2D runtime prefix are loopback-only
 * by default; a live paired-device cookie is an extra allow path when
 * remote-web-ui is loaded.
 * @module dsh-pets-multiworkers/routes
 */
import { existsSync, realpathSync, statSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join, sep } from 'node:path';
import { clipRoutes } from "./clip-library.js";
import { DECORATION_ASSET_PREFIX, petEntryView, petPackageRoot } from "./registry.js";
import { isPetAllowed } from "./access.js";
import { dshHome } from "./dsh-home.js";
import { readJsonBody, writeJson } from "./http.js";
import { isLoopbackRequest } from "./loopback.js";
/** Browser-facing base path of the pet API. */
export const PET_API_PREFIX = '/api/pet';
/** Browser-facing base path of the pet asset routes ('/pet/<id>/...'). */
export const PET_ASSET_PREFIX = '/pet';
const MANIFEST_FILE = 'pet.json';
const PREVIEW_DIR = 'previews';
const PREVIEW_PATTERN = /^[A-Za-z0-9._-]+$/;
/**
 * Per-class size ceilings for served pet assets, in bytes (pet-center M2 P3,
 * issue #623). Constants are tested directly; makePetRoutes accepts an
 * override so tests can exercise the 413 path with tiny caps.
 */
export const PET_ASSET_CAPS = {
    /** pet.json manifest. */
    manifest: 64 * 1024,
    /** Atlas, preview and Live2D texture imagery. */
    image: 20 * 1024 * 1024,
    /** Live2D model closure files (.moc3, motion/physics/expression JSON; M3). */
    model: 32 * 1024 * 1024,
};
/** Imagery extensions classify into the image cap; everything else served from a closure is model-class. */
const IMAGE_EXTENSIONS = new Set(['.webp', '.png', '.gif', '.jpg', '.jpeg']);
/** Lowercased file extension ('' when none). */
function extensionOf(file) {
    const dot = file.lastIndexOf('.');
    return dot < 0 ? '' : file.slice(dot).toLowerCase();
}
/**
 * Realpaths of containment bases, resolved once per base instead of once per
 * request: every asset/runtime/decoration request used to pay a base
 * realpathSync on the hot path. Bases are registry entry directories and the
 * runtime roots — an immutable, registry-bounded set. Only successes are
 * cached (a missing base keeps failing per request), and a symlinked base
 * re-pointed mid-process fails containment until restart, which is the
 * deny-safe direction.
 */
const REAL_BASE_CACHE = new Map();
/**
 * realpath containment: resolve both sides and require the candidate to stay
 * inside the base directory. A pet directory (or an atlas/preview inside it)
 * that is a symlink escaping its root is rejected, never followed. The
 * candidate is realpath'ed live on every call; only the base side is cached.
 */
export function containedRealpath(base, candidate) {
    try {
        let realBase = REAL_BASE_CACHE.get(base);
        if (realBase === undefined) {
            realBase = realpathSync(base);
            REAL_BASE_CACHE.set(base, realBase);
        }
        const realCandidate = realpathSync(candidate);
        return realCandidate === realBase || realCandidate.startsWith(realBase + sep)
            ? realCandidate
            : undefined;
    }
    catch {
        return undefined;
    }
}
const MIME_BY_EXT = {
    '.webp': 'image/webp',
    '.png': 'image/png',
    '.gif': 'image/gif',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.json': 'application/json',
};
/** Content type by file extension (safe fallback: octet-stream). */
function mimeFor(file) {
    const dot = file.lastIndexOf('.');
    if (dot < 0)
        return 'application/octet-stream';
    return MIME_BY_EXT[file.slice(dot).toLowerCase()] ?? 'application/octet-stream';
}
/** Weak validator from size + mtime, shared by the three file routes. */
function weakEtag(stat) {
    return '"' + stat.size.toString(16) + '-' + Math.round(stat.mtimeMs).toString(16) + '"';
}
/** Answer 304 when If-None-Match matches the etag; true when handled. */
function revalidated(req, res, etag) {
    if (req.headers['if-none-match'] !== etag)
        return false;
    res.writeHead(304, { etag, 'cache-control': 'no-cache' });
    res.end();
    return true;
}
/** Require the method or answer 405. */
function requireMethod(req, res, method) {
    if (req.method === method)
        return true;
    writeJson(res, 405, { ok: false, error: 'method-not-allowed' });
    return false;
}
/** Shared route fence: loopback always passes; a live paired-device cookie is an extra allow path. */
function guard(ctx, req, res) {
    if (isPetAllowed(ctx, req))
        return true;
    writeJson(res, 403, { ok: false, error: 'forbidden: loopback-only' });
    return false;
}
/** Wrap one async service call as a GET JSON route (request passed through for query params). */
function getRoute(ctx, path, run) {
    return {
        kind: 'exact',
        path,
        handler: (req, res) => {
            if (!guard(ctx, req, res))
                return;
            if (!requireMethod(req, res, 'GET'))
                return;
            run(req).then((value) => writeJson(res, 200, value), (error) => {
                writeJson(res, 500, { ok: false, error: error instanceof Error ? error.message : String(error) });
            });
        },
    };
}
/** Wrap one async service call as a POST JSON route (body passed through). */
function postRoute(ctx, path, run) {
    return {
        kind: 'exact',
        path,
        handler: (req, res) => {
            if (!guard(ctx, req, res))
                return Promise.resolve();
            if (!requireMethod(req, res, 'POST'))
                return Promise.resolve();
            if (req.headers['content-type']?.split(';')[0]?.trim().toLowerCase() !== 'application/json') {
                writeJson(res, 415, { ok: false, error: 'application-json-required' });
                return Promise.resolve();
            }
            // Shared lenient reader (64 KiB cap): an empty body yields null and is
            // restored to {} at the call site (legacy empty-body semantics); invalid
            // JSON and over-limit bodies also yield null, so the endpoint validators
            // below keep answering 400 with the same { ok: false, error } envelope.
            return readJsonBody(req, { maxBytes: 64 * 1024 }).then((parsed) => {
                if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
                    writeJson(res, 400, { ok: false, error: 'invalid-json-object' });
                    return;
                }
                const payload = parsed;
                const record = (typeof payload === 'object' && payload !== null) ? payload : {};
                return run(record).then((value) => writeJson(res, 200, value), (error) => {
                    writeJson(res, 400, { ok: false, error: error instanceof Error ? error.message : String(error) });
                });
            }, (error) => {
                writeJson(res, 400, { ok: false, error: error instanceof Error ? error.message : String(error) });
            });
        },
    };
}
/** Legacy URL aliases: each entry's directory basename (e.g. 'whale'). */
function dirAliases(registry) {
    const aliases = new Map();
    for (const entry of registry.entries) {
        const alias = entry.dir.split(/[\\/]/).pop() ?? '';
        if (alias !== '' && !aliases.has(alias))
            aliases.set(alias, entry);
    }
    return aliases;
}
/**
 * The one asset handler behind the '/pet' prefix. Resolves the pet by id (or
 * legacy directory alias), then serves exactly the files a manifest declares:
 * pet.json, the entry's servable set (the sprite2d atlas, or the live2d
 * model3.json plus its reference closure — pet-center M3), and optional
 * 'previews/<name>' media. The servable match is an exact string comparison
 * against scan-time normalized paths, so crafted '..' or '.' segments never
 * match; containedRealpath stays as the second layer. Composed pets without
 * a manifest file get a synthesized pet.json.
 */
function assetHandler(ctx, registry, caps) {
    const aliases = dirAliases(registry);
    // The servable match is a Set probe instead of a linear scan: a full live2d
    // closure routinely exceeds a hundred files, each fetched through this
    // handler per mount. The registry is an immutable snapshot, so the sets are
    // built once per handler.
    const servableById = new Map(registry.entries.map(entry => [entry.id, new Set(entry.servable)]));
    return ((req, res) => {
        if (!guard(ctx, req, res))
            return;
        if (req.method !== 'GET' && req.method !== 'HEAD') {
            res.writeHead(405);
            res.end();
            return;
        }
        let pathname;
        try {
            pathname = new URL(req.url ?? '/', 'http://pet.local').pathname;
        }
        catch {
            res.writeHead(400);
            res.end();
            return;
        }
        const segments = pathname.split('/').filter(segment => segment !== '');
        if (segments[0] !== 'pet' || segments[1] === undefined) {
            res.writeHead(404);
            res.end();
            return;
        }
        let id;
        try {
            id = decodeURIComponent(segments[1]);
        }
        catch {
            res.writeHead(400);
            res.end();
            return;
        }
        const entry = registry.byId(id) ?? aliases.get(id);
        if (entry === undefined) {
            res.writeHead(404);
            res.end();
            return;
        }
        const rest = [];
        for (const segment of segments.slice(2)) {
            let decoded;
            try {
                decoded = decodeURIComponent(segment);
            }
            catch {
                res.writeHead(400);
                res.end();
                return;
            }
            rest.push(decoded);
        }
        const rel = rest.join('/');
        let file;
        let synthesized = false;
        if (rest.length === 1 && rest[0] === MANIFEST_FILE) {
            const manifestFile = join(entry.dir, MANIFEST_FILE);
            file = existsSync(manifestFile) ? manifestFile : undefined;
            if (file === undefined)
                synthesized = true;
        }
        else if (rest.length > 0 && servableById.get(entry.id)?.has(rel)) {
            file = join(entry.dir, rel);
        }
        else if (rest.length === 2 && rest[0] === PREVIEW_DIR && PREVIEW_PATTERN.test(rest[1])) {
            const preview = join(entry.dir, PREVIEW_DIR, rest[1]);
            file = existsSync(preview) ? preview : undefined;
        }
        if (synthesized) {
            const body = Buffer.from(JSON.stringify(petEntryView(entry, registry.globalVoice), null, 2), 'utf8');
            res.writeHead(200, {
                'content-type': 'application/json; charset=utf-8',
                'content-length': String(body.byteLength),
                'cache-control': 'no-cache',
            });
            if (req.method === 'HEAD') {
                res.end();
                return;
            }
            res.end(body);
            return;
        }
        if (file === undefined) {
            res.writeHead(404);
            res.end();
            return;
        }
        // realpath containment: a symlink escaping the pet directory is refused.
        const resolved = containedRealpath(entry.dir, file);
        if (resolved === undefined) {
            res.writeHead(403);
            res.end();
            return;
        }
        // Enforce the size ceiling before the file is read into memory.
        const cap = rest.length === 1 && rest[0] === MANIFEST_FILE
            ? caps.manifest
            : IMAGE_EXTENSIONS.has(extensionOf(rel)) ? caps.image : caps.model;
        let stat;
        try {
            stat = statSync(resolved);
            if (stat.size > cap) {
                res.writeHead(413);
                res.end();
                return;
            }
        }
        catch {
            res.writeHead(404);
            res.end();
            return;
        }
        // 'no-cache' forces revalidation before every reuse, and the validator
        // lets repeat requests settle as 304 — atlases and frames are the largest
        // payloads the plugin serves (up to the 20 MB image cap), and without a
        // validator every remount or page load would re-download them in full.
        const etag = weakEtag(stat);
        if (revalidated(req, res, etag))
            return;
        return readFile(resolved).then((body) => {
            res.writeHead(200, {
                'x-content-type-options': 'nosniff',
                'content-security-policy': "default-src 'none'; sandbox",
                'content-type': mimeFor(resolved),
                'content-length': String(body.byteLength),
                'cache-control': 'no-cache',
                etag,
            });
            if (req.method === 'HEAD') {
                res.end();
                return;
            }
            res.end(body);
        }, () => {
            res.writeHead(404);
            res.end();
        });
    });
}
/** Browser-facing base path of the plugin runtime files (pet-center M3). */
export const PET_RUNTIME_PREFIX = PET_API_PREFIX + '/runtime';
/**
 * The runtime files the route may serve, by exact name (no slashes, no
 * user-controlled path segments, so traversal is structurally impossible):
 * the user-supplied Cubism Core from the pet runtime directory (the plugin
 * never bundles or downloads it — issue #623 M1 §0) and the plugin-shipped
 * MIT vendor bundle from the package lib directory.
 */
const RUNTIME_FILES = {
    'live2dcubismcore.min.js': { root: 'runtimeDir' },
    'live2d-vendor.js': { root: 'vendorDir' },
    'live2d-vendor.js.map': { root: 'vendorDir' },
};
/** Size ceiling for one runtime file (the Cubism Core is ~200 KB today). */
export const PET_RUNTIME_CAP = 16 * 1024 * 1024;
/**
 * The runtime handler behind '/api/pet/runtime/<name>'. A missing file
 * answers 404 with a JSON marker the client renderer turns into install
 * guidance (the Cubism Core is user-supplied, so its absence is a normal
 * state, not an error).
 */
function runtimeHandler(ctx, roots) {
    return ((req, res) => {
        if (!guard(ctx, req, res))
            return;
        if (req.method !== 'GET' && req.method !== 'HEAD') {
            res.writeHead(405);
            res.end();
            return;
        }
        let pathname;
        try {
            pathname = new URL(req.url ?? '/', 'http://pet.local').pathname;
        }
        catch {
            res.writeHead(400);
            res.end();
            return;
        }
        const rest = pathname.slice(PET_RUNTIME_PREFIX.length).replace(/^\/+/, '');
        let name;
        try {
            name = decodeURIComponent(rest);
        }
        catch {
            res.writeHead(400);
            res.end();
            return;
        }
        const spec = RUNTIME_FILES[name];
        // Exact-name allow-list: anything with a path separator never matches.
        if (spec === undefined) {
            res.writeHead(404);
            res.end();
            return;
        }
        const base = spec.root === 'runtimeDir' ? roots.runtimeDir : roots.vendorDir;
        const file = join(base, name);
        if (!existsSync(file)) {
            writeJson(res, 404, { ok: false, error: 'runtime-file-missing', file: name });
            return;
        }
        const resolved = containedRealpath(base, file);
        if (resolved === undefined) {
            res.writeHead(403);
            res.end();
            return;
        }
        let stat;
        try {
            stat = statSync(resolved);
            if (stat.size > PET_RUNTIME_CAP) {
                res.writeHead(413);
                res.end();
                return;
            }
        }
        catch {
            res.writeHead(404);
            res.end();
            return;
        }
        // Same validator as the asset routes: the Cubism Core and vendor bundle
        // ride every page load of a live2d pet, so revalidation should settle as
        // 304 instead of re-downloading the full bodies.
        const etag = weakEtag(stat);
        if (revalidated(req, res, etag))
            return;
        return readFile(resolved).then((body) => {
            res.writeHead(200, {
                'content-type': name.endsWith('.map') ? 'application/json' : 'application/javascript; charset=utf-8',
                'content-length': String(body.byteLength),
                'cache-control': 'no-cache',
                etag,
            });
            if (req.method === 'HEAD') {
                res.end();
                return;
            }
            res.end(body);
        }, () => {
            res.writeHead(404);
            res.end();
        });
    });
}
/**
 * The decoration asset handler behind '/api/pet/decoration/<id>/<file>'
 * (pet-center M5, #567). Serves exactly the files a decoration descriptor
 * declares — decoration.json and the PNG/WebP strip — by exact allow-list
 * match, with realpath containment and the same size ceilings as pet
 * assets. Crafted '..' or '.' segments never match the normalized closure.
 */
function decorationHandler(ctx, registry, caps) {
    return (req, res) => {
        if (!guard(ctx, req, res))
            return;
        if (req.method !== 'GET' && req.method !== 'HEAD') {
            res.writeHead(405);
            res.end();
            return;
        }
        let pathname;
        try {
            pathname = new URL(req.url ?? '/', 'http://pet.local').pathname;
        }
        catch {
            res.writeHead(400);
            res.end();
            return;
        }
        const segments = pathname.split('/').filter(segment => segment !== '');
        const prefixSegments = DECORATION_ASSET_PREFIX.split('/').filter(segment => segment !== '');
        if (segments.length < prefixSegments.length + 2) {
            res.writeHead(404);
            res.end();
            return;
        }
        for (let i = 0; i < prefixSegments.length; i += 1) {
            if (segments[i] !== prefixSegments[i]) {
                res.writeHead(404);
                res.end();
                return;
            }
        }
        let id;
        try {
            id = decodeURIComponent(segments[prefixSegments.length]);
        }
        catch {
            res.writeHead(400);
            res.end();
            return;
        }
        const entry = registry.decorationById?.(id);
        if (entry === undefined) {
            res.writeHead(404);
            res.end();
            return;
        }
        const rest = [];
        for (const segment of segments.slice(prefixSegments.length + 1)) {
            let decoded;
            try {
                decoded = decodeURIComponent(segment);
            }
            catch {
                res.writeHead(400);
                res.end();
                return;
            }
            rest.push(decoded);
        }
        const rel = rest.join('/');
        if (!entry.servable.includes(rel)) {
            res.writeHead(404);
            res.end();
            return;
        }
        const file = join(entry.dir, rel);
        const resolved = containedRealpath(entry.dir, file);
        if (resolved === undefined) {
            res.writeHead(403);
            res.end();
            return;
        }
        const cap = rel === 'decoration.json' ? caps.manifest : caps.image;
        let stat;
        try {
            stat = statSync(resolved);
            if (stat.size > cap) {
                res.writeHead(413);
                res.end();
                return;
            }
        }
        catch {
            res.writeHead(404);
            res.end();
            return;
        }
        // Weak ETag from size + mtime: 'no-cache' forces revalidation, and the
        // validator lets repeat requests settle as 304 — the ornament remounts
        // on whisper and display-session flips, and without a validator each
        // remount would re-download the full strip body.
        const etag = weakEtag(stat);
        if (revalidated(req, res, etag))
            return;
        readFile(resolved).then((body) => {
            res.writeHead(200, {
                'x-content-type-options': 'nosniff',
                'content-security-policy': "default-src 'none'; sandbox",
                'content-type': mimeFor(resolved),
                'content-length': String(body.byteLength),
                'cache-control': 'no-cache',
                etag,
            });
            if (req.method === 'HEAD') {
                res.end();
                return;
            }
            res.end(body);
        }, () => {
            res.writeHead(404);
            res.end();
        });
    };
}
/** Build the full route family (API + assets + runtime) for one service. */
export function makePetRoutes(deps) {
    const { service, ctx, desktop } = deps;
    const apiRoutes = [
        getRoute(ctx, PET_API_PREFIX + '/state', async (req) => {
            // The browser half reports the GUI's current session id so the bubble
            // stack can lead with the session the user is actually looking at.
            const current = new URL(req.url ?? '/', 'http://pet.local').searchParams.get('current');
            const state = await service.state(current === null ? undefined : current);
            return desktop ? { ...state, desktop: desktop.status() } : state;
        }),
        getRoute(ctx, PET_API_PREFIX + '/pets', (req) => {
            const query = new URL(req.url ?? '/', 'http://pet.local').searchParams;
            return service.pets(query.get('id') ?? undefined, query.get('summary') === '1');
        }),
        postRoute(ctx, PET_API_PREFIX + '/session-pet', (body) => {
            if (typeof body.sessionId !== 'string' || typeof body.petId !== 'string')
                return Promise.reject(new Error('invalid-session-pet'));
            return service.setSessionPet(body.sessionId, body.petId);
        }),
        getRoute(ctx, PET_API_PREFIX + '/diagnostics', () => service.diagnostics()),
        postRoute(ctx, PET_API_PREFIX + '/session-viewed', (body) => {
            if (typeof body.sessionId !== 'string' || typeof body.revision !== 'number')
                return Promise.reject(new Error('invalid-viewed-session'));
            return service.markSessionViewed(body.sessionId, body.revision);
        }),
        // '专属宠物保持': the conversation row menu reads the kept list on open and
        // writes one toggle; the state snapshot also carries it, so a 2 s poll keeps
        // the menu row current without extra requests.
        getRoute(ctx, PET_API_PREFIX + '/kept-sessions', async () => ({ sessions: service.keptSessions() })),
        postRoute(ctx, PET_API_PREFIX + '/session-keep', (body) => {
            if (typeof body.sessionId !== 'string' || typeof body.keep !== 'boolean')
                return Promise.reject(new Error('invalid-session-keep'));
            return service.setSessionKept(body.sessionId, body.keep);
        }),
        postRoute(ctx, PET_API_PREFIX + '/interact', (body) => {
            const kind = body.kind;
            if (kind !== 'pet' && kind !== 'feed')
                return Promise.reject(new Error('invalid-kind'));
            return service.interact(kind);
        }),
        postRoute(ctx, PET_API_PREFIX + '/set-visible', (body) => {
            const visible = body.visible;
            if (typeof visible !== 'boolean')
                return Promise.reject(new Error('invalid-visible'));
            return service.setVisible(visible);
        }),
        postRoute(ctx, PET_API_PREFIX + '/set-config', (body) => service.setConfig({
            ...Object.fromEntries(['size', 'right', 'bottom', 'bubbleScale', 'animationFps', 'animationRunFpsLimit', 'animationActionFps', 'animationRunFpsFloor', 'animationRunFpsCeiling', 'sharedPlayback', 'companionMode', 'perSessionModels', 'animationMode', 'animationTickSlope', 'animationTickIntercept', 'desktopEnabled', 'multiPetEnabled', 'bubbleOnly', 'hoverPanelEnabled', 'visible'].filter(key => Object.hasOwn(body, key)).map(key => [key, body[key]])),
            ...(typeof body.right === 'number' ? { right: body.right } : {}),
            ...(typeof body.bottom === 'number' ? { bottom: body.bottom } : {}),
            ...(typeof body.visible === 'boolean' ? { visible: body.visible } : {}),
        }, body.petId)),
        postRoute(ctx, PET_API_PREFIX + '/set-name', (body) => {
            const name = body.name;
            if (typeof name !== 'string')
                return Promise.reject(new Error('invalid-name'));
            return service.setName(name);
        }),
        postRoute(ctx, PET_API_PREFIX + '/set-skin', (body) => {
            const skin = body.skin;
            if (skin !== undefined && typeof skin !== 'string')
                return Promise.reject(new Error('invalid-skin'));
            return service.setSkin(skin === undefined || skin === '' ? undefined : skin);
        }),
        postRoute(ctx, PET_API_PREFIX + '/set-pet', (body) => {
            const petId = body.petId;
            if (typeof petId !== 'string')
                return Promise.reject(new Error('invalid-pet'));
            return service.setPetId(petId, body.fallback === true);
        }),
        // Gameplay verbs (miku-pet generalization): touch rolls a named zone's
        // branch; the omitted-zone form is the plain-click boost during a touch
        // animation. Mode/tick/buy drive the work, sleep and shop loops.
        postRoute(ctx, PET_API_PREFIX + '/gameplay/touch', (body) => {
            const zone = body.zone;
            if (zone !== undefined && typeof zone !== 'string')
                return Promise.reject(new Error('invalid-zone'));
            return service.gameplayTouch(zone, typeof body.petId === 'string' ? body.petId : undefined);
        }),
        postRoute(ctx, PET_API_PREFIX + '/gameplay/mode', (body) => {
            const mode = body.mode;
            // The id is checked against the pet's own mode set in the service (work,
            // sleep, or any declared 'modes' entry).
            if (mode !== null && typeof mode !== 'string')
                return Promise.reject(new Error('invalid-mode'));
            return service.gameplaySetMode(mode, typeof body.petId === 'string' ? body.petId : undefined);
        }),
        postRoute(ctx, PET_API_PREFIX + '/gameplay/work-tick', (body) => service.gameplayWorkTick(typeof body.petId === 'string' ? body.petId : undefined)),
        postRoute(ctx, PET_API_PREFIX + '/gameplay/buy', (body) => {
            const item = body.item;
            if (typeof item !== 'string')
                return Promise.reject(new Error('invalid-item'));
            return service.gameplayBuy(item, typeof body.petId === 'string' ? body.petId : undefined);
        }),
    ];
    if (desktop) {
        const nativeRoutes = [
            getRoute(ctx, PET_API_PREFIX + '/desktop/status', async () => desktop.status()),
            postRoute(ctx, PET_API_PREFIX + '/desktop/configure', async (body) => desktop.configure(body)),
            postRoute(ctx, PET_API_PREFIX + '/desktop/reset', async () => desktop.resetPosition()),
            postRoute(ctx, PET_API_PREFIX + '/desktop/retry', async () => desktop.retry()),
            postRoute(ctx, PET_API_PREFIX + '/desktop/ack-open', async (body) => desktop.acknowledge(body.revision)),
        ];
        for (const route of nativeRoutes)
            apiRoutes.push({ ...route, handler(req, res) {
                    if (!isLoopbackRequest(req)) {
                        writeJson(res, 403, { error: 'desktop-local-only' });
                        return;
                    }
                    return route.handler(req, res);
                } });
    }
    const assetRoute = {
        kind: 'prefix',
        path: PET_ASSET_PREFIX,
        handler: assetHandler(ctx, service.registrySnapshot(), deps.assetCaps ?? PET_ASSET_CAPS),
    };
    const runtimeRoute = {
        kind: 'prefix',
        path: PET_RUNTIME_PREFIX,
        handler: runtimeHandler(ctx, {
            runtimeDir: deps.runtimeDir ?? join(dshHome(), 'pets', '.runtime'),
            vendorDir: deps.vendorDir ?? join(petPackageRoot(import.meta.url), 'lib'),
        }),
    };
    const decorationRoute = {
        kind: 'prefix',
        path: DECORATION_ASSET_PREFIX,
        handler: decorationHandler(ctx, service.registrySnapshot(), deps.assetCaps ?? PET_ASSET_CAPS),
    };
    return [...apiRoutes, ...clipRoutes(ctx), assetRoute, runtimeRoute, decorationRoute];
}
// Re-exported for the package surface (the registry owns the definition now).
export { petPackageRoot } from "./registry.js";
