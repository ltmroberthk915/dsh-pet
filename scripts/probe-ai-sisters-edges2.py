"""Which clips actually reach the frame's top/bottom edge, with readable names
written to a UTF-8 JSON file (the console mangles the Chinese clip names)."""

import json
import subprocess
from pathlib import Path

import numpy as np

SRC = Path("artwork/ai-sisters-src/pet")
ALPHA_MIN = 8
W, H = 640, 360
EDGE = 6


def frames_of(clip: Path):
    proc = subprocess.run(
        ["ffmpeg", "-v", "error", "-c:v", "libvpx-vp9", "-i", str(clip),
         "-f", "rawvideo", "-pix_fmt", "rgba", "-"],
        capture_output=True, check=True,
    )
    raw = proc.stdout
    fb = W * H * 4
    for i in range(len(raw) // fb):
        yield i, np.frombuffer(raw[i * fb:(i + 1) * fb], dtype=np.uint8).reshape(H, W, 4)[..., 3]


out = {}
for sister_dir in sorted(p for p in SRC.iterdir() if p.is_dir() and p.name.endswith("-animation")):
    sister = sister_dir.name[: -len("-animation")]
    per_clip = {}
    for clip in sorted(sister_dir.glob("*.webm")):
        top = bottom = 0
        n = 0
        min_y, max_y = H, 0
        for _, a in frames_of(clip):
            n += 1
            m = a > ALPHA_MIN
            if not m.any():
                continue
            ys = np.nonzero(m.any(axis=1))[0]
            min_y = min(min_y, int(ys[0]))
            max_y = max(max_y, int(ys[-1]))
            if m[:EDGE].any():
                top += 1
            if m[H - EDGE:].any():
                bottom += 1
        per_clip[clip.stem] = {"frames": n, "minY": min_y, "maxY": max_y,
                               "topTouch": top, "bottomTouch": bottom}
    out[sister] = per_clip

Path("output/ai-sisters-edges.json").write_text(
    json.dumps(out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

# Console summary: which clip names touch an edge, per sister.
for sister, clips in out.items():
    hits = [f"{name}(top {v['topTouch']}, bottom {v['bottomTouch']})"
            for name, v in clips.items() if v["topTouch"] or v["bottomTouch"]]
    print(sister, "->", "; ".join(hits) if hits else "none")
