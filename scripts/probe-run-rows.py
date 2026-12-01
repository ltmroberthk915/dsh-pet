"""Definitive row histogram for the disputed running clip.

One probe said rows 349+ are empty; another said frames reach y=359.
Print the exact per-row alpha mass so the crop decision rests on one number.
"""

import subprocess
import numpy as np

CLIP = "artwork/ai-sisters-src/pet/gemini-animation/轻快小跑.webm"
W, H = 640, 360
MIN = 8

proc = subprocess.run(
    ["ffmpeg", "-v", "error", "-c:v", "libvpx-vp9", "-i", CLIP,
     "-f", "rawvideo", "-pix_fmt", "rgba", "-"],
    capture_output=True, check=True,
)
raw = proc.stdout
fb = W * H * 4
n = len(raw) // fb
print("file:", CLIP)
print("bytes:", len(raw), "frameBytes:", fb, "frames:", n)

row_mass = np.zeros(H, dtype=np.int64)
frames_with = np.zeros(H, dtype=np.int64)
for i in range(n):
    a = np.frombuffer(raw[i * fb:(i + 1) * fb], dtype=np.uint8).reshape(H, W, 4)[..., 3] > MIN
    row_mass += a.sum(axis=1)
    frames_with += a.any(axis=1)

print("\nrow  totalAlpha  framesWithAlpha")
for r in range(320, H):
    print(f"{r:3d}  {row_mass[r]:10d}  {frames_with[r]:6d}")

last = int(np.nonzero(row_mass)[0][-1])
print("\nlast row with any alpha:", last)
