"""Resolve the contradiction: does 轻快小跑 really reach y=359?

Print per-frame bbox for the first frames and count frames whose bottom is
below 340. Also print the exact file name bytes so we are certain which clip
was measured.
"""

import subprocess
import numpy as np
from pathlib import Path

CLIP = Path("artwork/ai-sisters-src/pet/gemini-animation/轻快小跑.webm")
W, H = 640, 360
MIN = 8

print("clip repr:", repr(CLIP.name))
print("size bytes:", CLIP.stat().st_size)
print("all gemini clips:")
for p in sorted(CLIP.parent.glob("*.webm")):
    print("   ", repr(p.name), p.stat().st_size)

proc = subprocess.run(
    ["ffmpeg", "-v", "error", "-c:v", "libvpx-vp9", "-i", str(CLIP),
     "-f", "rawvideo", "-pix_fmt", "rgba", "-"],
    capture_output=True, check=True,
)
raw = proc.stdout
fb = W * H * 4
n = len(raw) // fb
print("\nframes decoded:", n, "(expected ~120)")

below340 = 0
maxbot = 0
for i in range(n):
    a = np.frombuffer(raw[i * fb:(i + 1) * fb], dtype=np.uint8).reshape(H, W, 4)[..., 3]
    m = a > MIN
    if not m.any():
        print(f"  frame {i}: empty")
        continue
    ys = np.nonzero(m.any(axis=1))[0]
    bot = int(ys[-1])
    maxbot = max(maxbot, bot)
    if bot > 340:
        below340 += 1
        if below340 <= 5:
            xs = np.nonzero(m.any(axis=0))[0]
            print(f"  frame {i}: y[{int(ys[0])},{bot}] x[{int(xs[0])},{int(xs[-1])}]")

print(f"\nframes with bottom > 340: {below340}/{n}")
print("global max bottom:", maxbot)
