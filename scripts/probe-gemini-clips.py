"""Resolve the contradiction with UTF-8 output written to a file (the console
mangles CJK names, which is how two probes ended up disagreeing about which
clip reaches y=359)."""

import json
import subprocess
from pathlib import Path

import numpy as np

SRC = Path("artwork/ai-sisters-src/pet/gemini-animation")
W, H = 640, 360
MIN = 8


def measure(clip: Path):
    proc = subprocess.run(
        ["ffmpeg", "-v", "error", "-c:v", "libvpx-vp9", "-i", str(clip),
         "-f", "rawvideo", "-pix_fmt", "rgba", "-"],
        capture_output=True, check=True,
    )
    raw = proc.stdout
    fb = W * H * 4
    n = len(raw) // fb
    top, bot = H, 0
    below340 = 0
    for i in range(n):
        a = np.frombuffer(raw[i * fb:(i + 1) * fb], dtype=np.uint8).reshape(H, W, 4)[..., 3]
        m = a > MIN
        if not m.any():
            continue
        ys = np.nonzero(m.any(axis=1))[0]
        top = min(top, int(ys[0]))
        bot = max(bot, int(ys[-1]))
        if int(ys[-1]) > 340:
            below340 += 1
    return {"file": clip.name, "bytes": clip.stat().st_size, "frames": n,
            "minY": top, "maxY": bot, "framesBelow340": below340}


out = [measure(c) for c in sorted(SRC.glob("*.webm"))]
Path("output/gemini-clip-extents.json").write_text(
    json.dumps(out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

for r in out:
    print(f"{r['frames']:3d}f  y[{r['minY']:3d},{r['maxY']:3d}]  below340={r['framesBelow340']:3d}  {r['bytes']:8d}  {r['file']}")
