"""What is in the bottom band (y=331..359) during the running clip?

Gemini reaches y=359 on 63/120 running frames. If that band is the character's
own feet/contact shadow we must keep it; if it is dust or motion blur we may
crop it and gain a tighter canvas.
"""

import subprocess
import numpy as np
from PIL import Image

CLIP = "artwork/ai-sisters-src/pet/gemini-animation/轻快小跑.webm"
W, H = 640, 360


def frames():
    proc = subprocess.run(
        ["ffmpeg", "-v", "error", "-c:v", "libvpx-vp9", "-i", CLIP,
         "-f", "rawvideo", "-pix_fmt", "rgba", "-"],
        capture_output=True, check=True,
    )
    raw = proc.stdout
    fb = W * H * 4
    for i in range(len(raw) // fb):
        yield i, np.frombuffer(raw[i * fb:(i + 1) * fb], dtype=np.uint8).reshape(H, W, 4)


picks = []
for i, arr in frames():
    a = arr[..., 3]
    if (a[331:].sum() > 0) and len(picks) < 6 and i % 12 == 0:
        picks.append((i, arr.copy()))

print("picked frames:", [p[0] for p in picks])

tiles = []
for i, arr in picks:
    im = Image.fromarray(arr, "RGBA").crop((180, 300, 470, 360))
    bg = Image.new("RGBA", im.size, (40, 44, 52, 255))
    bg.alpha_composite(im)
    tiles.append((i, bg.convert("RGB")))

if tiles:
    w = sum(t.width for _, t in tiles)
    h = max(t.height for _, t in tiles)
    sheet = Image.new("RGB", (w, h), (20, 20, 24))
    x = 0
    for _, t in tiles:
        sheet.paste(t, (x, 0))
        x += t.width
    sheet.save(r"C:\Users\Ming\AppData\Local\Temp\ais-probe\run-bottom-band.png")
    print("saved", sheet.size)
else:
    print("no frames reach y>=331")
