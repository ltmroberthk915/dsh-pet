import { readFile, realpath, stat } from 'node:fs/promises';
import { join, sep } from 'node:path';
import { isPetAllowed } from "./access.js";
import { dshHome } from "./dsh-home.js";
import { writeJson } from "./http.js";
import { waitForMotion } from "./motion-events.js";
import { originalActions } from "./original-actions.js";
export function clipRoutes(ctx) {
    return [{
            kind: 'exact', path: '/api/pet/motion-events',
            handler(req, res) {
                if (!isPetAllowed(ctx, req))
                    return writeJson(res, 403, {});
                if (req.method !== 'GET')
                    return writeJson(res, 405, {});
                waitForMotion(req, res);
            },
        }, {
            kind: 'prefix', path: '/api/pet/original',
            async handler(req, res) {
                if (!isPetAllowed(ctx, req))
                    return writeJson(res, 403, {});
                if (req.method !== 'GET')
                    return writeJson(res, 405, {});
                const match = /^\/api\/pet\/original\/([a-z0-9-]+)\/(\d+)$/.exec(new URL(req.url ?? '/', 'http://pet.local').pathname);
                const id = match?.[1], name = id && originalActions(id).flatMap(group => group.names)[Number(match?.[2])];
                if (!id || !name)
                    return writeJson(res, 404, {});
                try {
                    const root = await realpath(join(dshHome(), 'pet-originals', 'v1'));
                    const file = await realpath(join(root, id, name + '.webm'));
                    if (!file.startsWith(root + sep) || (await stat(file)).size > 8 * 1024 * 1024)
                        return writeJson(res, 404, {});
                    const data = await readFile(file);
                    res.writeHead(200, { 'content-type': 'video/webm', 'content-length': data.length, 'cache-control': 'private, max-age=3600' });
                    res.end(data);
                }
                catch {
                    writeJson(res, 404, { error: 'originals-not-installed' });
                }
            },
        }];
}
