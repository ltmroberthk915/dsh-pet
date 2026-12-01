"""Is the y>345 content in the running clip really the character's feet?

Gemini's running clip touches y=359 on 63/120 frames. A crop that ends at
y=348 would cut it. Measure the alpha mass per row band so we know whether
that band is a thin blur sliver or the actual shoe.
"""

import subprocess
import numpy as np

CLIP = "artwork/ai-sisters-src/pet/gemini-animation/轻快小跑.webm"
W, H = 640, 360


def load():
    proc = subprocess.run(
        ["ffmpeg", "-v", "error", "-c:v", "libvpx-vp9", "-i", CLIP,
         "-f", "rawvideo", "-pix_fmt", "rgba", "-"],
        capture_output=True, check=True,
    )
    raw = proc.stdout
    fb = W * H * 4
    return [np.frombuffer(raw[i * fb:(i + 1) * fb], dtype=np.uint8).reshape(H, W, 4)
            for i in range(len(raw) // fb)]


frames = load()
print("frames:", len(frames))

bands = [(300, 330), (331, 340), (341, 348), (349, 355), (356, 359)]
totals = {b: 0 for b in bands}
for arr in frames:
    a = arr[..., 3] > 8
    for b in bands:
        totals[b] += int(a[b[0]:b[1] + 1].sum())

print("\nrow band  totalAlphaPx  avgPerFrame  asOfBody(rows 63..330)")
body = sum(int((arr[..., 3] > 8)[63:331].sum()) for arr in frames)
for b, v in totals.items():
    print(f"{b[0]:3d}-{b[1]:3d}   {v:10d}   {v/len(frames):10.1f}   {100*v/max(1,body):6.2f}%")

# how wide is the y>=349 content?
maxw = 0
for arr in frames:
    a = arr[..., 3] > 8
    if a[349:].any():
        xs = np.nonzero(a[349:].any(axis=0))[0]
        maxw = max(maxw, int(xs[-1] - xs[0] + 1))
print(f"\nwidest y>=349 content: {maxw} px")
