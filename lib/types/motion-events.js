import { writeJson } from "./http.js";
// Events carry no session data. Clients re-read their own focused projection.
// One outstanding request per surface, with ordinary polling as a recovery path.
let revision = 0;
const waiting = new Set();
export function signalMotion() {
    revision++;
    for (const notify of waiting)
        notify();
}
export function waitForMotion(req, res) {
    const after = new URL(req.url ?? '/', 'http://pet.local').searchParams.get('after');
    if (after !== String(revision) || waiting.size >= 32) {
        writeJson(res, 200, { revision });
        return;
    }
    const cleanup = () => {
        clearTimeout(timer);
        waiting.delete(send);
        res.removeListener('close', cleanup);
    };
    const send = () => {
        cleanup();
        if (!res.destroyed)
            writeJson(res, 200, { revision });
    };
    const timer = setTimeout(send, 3500);
    waiting.add(send);
    res.once('close', cleanup);
}
