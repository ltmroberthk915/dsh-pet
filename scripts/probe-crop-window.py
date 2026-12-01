"""Draw the planned crop rectangle on the widest frame of the widest sisters,
so we can see exactly what a width cap would cut."""

import json
import subprocess
import numpy as np
from pathlib import Path
from PIL import Image, ImageDraw

SRC = Path("artwork/ai-sisters-src/pet")
W, H = 640, 360
PAD = 6
MIN_W, MAX_W = 320, 560
TARGETS = ["qwen", "ernie", "nvidia", "kimi"]
CHECKER = ((64, 68, 78), (108, 112, 122))


def frames(clip):
    proc = subprocess.run(
        ["ffmpeg", "-v", "error", "-c:v", "libvpx-vp9", "-i", str(clip),
         "-f", "rawvideo", "-pix_fmt", "rgba", "-"],
        capture_output=True, check=True,
    )
    raw = proc.stdout
    fb = W * H * 4
    return [np.frombuffer(raw[i * fb:(i + 1) * fb], dtype=np.uint8).reshape(H, W, 4)
            for i in range(len(raw) // fb)]


def crop_window(union, cx=None):
    x0, _, x1, _ = union
    left = max(0, x0 - PAD)
    right = min(W - 1, x1 + PAD)
    width = right - left + 1
    width = max(MIN_W, min(MAX_W, width))
    centre = cx if cx is not None else (left + right) // 2
    left = centre - width // 2
    left = max(0, min(W - width, left))
    return left, width


bbox = json.loads(Path("output/ai-sisters-bbox.json").read_text(encoding="utf-8"))
rows = []
for sister in TARGETS:
    clips = sorted((SRC / (sister + "-animation")).glob("*.webm"))
    # widest frame overall
    best = None
    for clip in clips:
        for arr in frames(clip):
            a = arr[..., 3] > 8
            if not a.any():
                continue
            xs = np.nonzero(a.any(axis=0))[0]
            w = int(xs[-1] - xs[0] + 1)
            if best is None or w > best[0]:
                best = (w, arr.copy(), clip.name, int(xs[0]), int(xs[-1]))
    w, arr, name, x0, x1 = best
    left, width = crop_window(bbox["perSister"][sister]["box"])
    im = Image.fromarray(arr, "RGBA")
    bg = Image.new("RGBA", im.size, (0, 0, 0, 255))
    yy, xx = np.mgrid[0:H, 0:W]
    c = ((yy // 12 + xx // 12) % 2).astype(bool)
    base = np.zeros((H, W, 4), np.uint8)
    base[..., 3] = 255
    base[c] = (*CHECKER[0], 255)
    base[~c] = (*CHECKER[1], 255)
    bg = Image.fromarray(base, "RGBA")
    bg.alpha_composite(im)
    d = ImageDraw.Draw(bg)
    d.rectangle([left, 0, left + width - 1, H - 1], outline=(255, 0, 160), width=2)
    rows.append((sister, name, w, x0, x1, left, width, bg.convert("RGB")))
    print(f"{sister:8s} widest={w:3d}px x[{x0},{x1}] -> crop x[{left},{left+width-1}] w={width}  clip={name}")

sheet = Image.new("RGB", (W, H * len(rows)), (16, 16, 20))
for i, r in enumerate(rows):
    sheet.paste(r[7], (0, i * H))
out = r"C:\Users\Ming\AppData\Local\Temp\ais-probe\crop-check.png"
sheet.save(out)
print("saved", out, sheet.size)
