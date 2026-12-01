"""Visual check of the two riskiest vertical extents: Gemini's jump reaching
y=25 and Minimax's special reaching y=1. Are those the character (must keep)
or sparkles (may clip)?"""

import subprocess
import numpy as np
from PIL import Image

W, H = 640, 360
CASES = [
    ("artwork/ai-sisters-src/pet/gemini-animation/点击回应-开心跃动.webm", "gemini-jump"),
    ("artwork/ai-sisters-src/pet/minimax-animation/招牌特技-个人秀.webm", "minimax-special"),
    ("artwork/ai-sisters-src/pet/qwen-animation/招牌特技-个人秀.webm", "qwen-special"),
]


def frames(clip):
    proc = subprocess.run(
        ["ffmpeg", "-v", "error", "-c:v", "libvpx-vp9", "-i", clip,
         "-f", "rawvideo", "-pix_fmt", "rgba", "-"],
        capture_output=True, check=True,
    )
    raw = proc.stdout
    fb = W * H * 4
    return [np.frombuffer(raw[i * fb:(i + 1) * fb], dtype=np.uint8).reshape(H, W, 4)
            for i in range(len(raw) // fb)]


def checker(w, h, tile=12):
    a = np.zeros((h, w, 4), dtype=np.uint8)
    a[..., 3] = 255
    yy, xx = np.mgrid[0:h, 0:w]
    c = ((yy // tile + xx // tile) % 2).astype(bool)
    a[c] = [70, 70, 80, 255]
    a[~c] = [110, 110, 120, 255]
    return Image.fromarray(a, "RGBA")


for clip, label in CASES:
    fs = frames(clip)
    best = None
    for i, arr in enumerate(fs):
        a = arr[..., 3] > 8
        if not a.any():
            continue
        ys = np.nonzero(a.any(axis=1))[0]
        if best is None or ys[0] < best[1]:
            best = (i, int(ys[0]))
    i, top = best
    im = Image.fromarray(fs[i], "RGBA").crop((100, 0, 540, 200))
    bg = checker(*im.size)
    bg.alpha_composite(im)
    out = f"C:\\Users\\Ming\\AppData\\Local\\Temp\\ais-probe\\{label}-top.png"
    bg.convert("RGB").save(out)
    print(f"{label}: highest frame #{i} top y={top} -> {out}")
