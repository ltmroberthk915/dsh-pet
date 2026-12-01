"""Render the converted 蓝毛大肥鱼 next to a sister, so the shared body scale and
crop can be checked side by side before shipping."""

import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs" / "whale-fish-sheet.png"
CHECK = ((58, 62, 72), (96, 100, 110))
TILE_H = 220

CASES = [
    ("whale-fish", "idle"),
    ("whale-fish", "running-right"),
    ("whale-fish", "jumping"),
    ("whale-fish", "perk"),
    ("gemini", "idle"),
    ("claude", "idle"),
]


def checker(w, h, tile=10):
    a = np.zeros((h, w, 4), np.uint8)
    a[..., 3] = 255
    yy, xx = np.mgrid[0:h, 0:w]
    c = ((yy // tile + xx // tile) % 2).astype(bool)
    a[c] = (*CHECK[0], 255)
    a[~c] = (*CHECK[1], 255)
    return Image.fromarray(a, "RGBA")


rows = []
for pet, track in CASES:
    d = ROOT / "assets" / pet / "frames" / track
    if not d.is_dir():
        print("skip", pet, track)
        continue
    files = sorted(d.glob("*.webp"))
    picks = [files[i] for i in np.linspace(0, len(files) - 1, 4).astype(int)]
    imgs = [Image.open(p).convert("RGBA") for p in picks]
    w, h = imgs[0].size
    rows.append((f"{pet}/{track}", w, h, len(files), imgs))

col_w = max(r[1] for r in rows)
header = 22
PAD = 8
sheet = Image.new("RGB", (PAD + (col_w + PAD) * 4, PAD + (TILE_H + header + PAD) * len(rows)), (18, 18, 22))
draw = ImageDraw.Draw(sheet)
for ri, (label, w, h, n, imgs) in enumerate(rows):
    top = PAD + ri * (TILE_H + header + PAD)
    draw.text((PAD, top + 4), f"{label}  {w}x{h}  {n}f", fill=(230, 230, 240))
    for ci, img in enumerate(imgs):
        left = PAD + ci * (col_w + PAD)
        bg = checker(w, TILE_H)
        scaled = img.resize((round(img.width * TILE_H / img.height), TILE_H), Image.LANCZOS)
        bg.alpha_composite(scaled, ((w - scaled.width) // 2, 0))
        sheet.paste(bg.convert("RGB"), (left, top + header))

sheet.save(OUT)
print("saved", OUT, sheet.size)
