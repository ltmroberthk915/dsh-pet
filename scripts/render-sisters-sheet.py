"""Render a contact sheet of the converted sisters so the crop, scale and
alpha edges can be judged before anything ships.

Uses the actual encoded frames from assets/<id>/frames/<track>/, composited on
a checkerboard the way the desktop window would show them.
"""

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
TRACK = sys.argv[1] if len(sys.argv) > 1 else "idle"
FRAMES = int(sys.argv[2]) if len(sys.argv) > 2 else 4
OUT = Path(sys.argv[3]) if len(sys.argv) > 3 else ROOT / "docs" / "sisters-frames-sheet.png"

roster = json.loads((ROOT / "docs" / "ai-sisters-roster.json").read_text(encoding="utf-8"))
TILE_H = 200
PAD = 8


def checker(w, h, tile=10):
    a = np.zeros((h, w, 4), np.uint8)
    a[..., 3] = 255
    yy, xx = np.mgrid[0:h, 0:w]
    c = ((yy // tile + xx // tile) % 2).astype(bool)
    a[c] = [58, 62, 72, 255]
    a[~c] = [96, 100, 110, 255]
    return Image.fromarray(a, "RGBA")


rows = []
for entry in roster:
    sister = entry["id"]
    track_dir = ROOT / "assets" / sister / "frames" / TRACK
    if not track_dir.is_dir():
        print(f"skip {sister}: no {TRACK}")
        continue
    files = sorted(track_dir.glob("*.webp"))
    if not files:
        continue
    picks = [files[i] for i in np.linspace(0, len(files) - 1, FRAMES).astype(int)]
    images = [Image.open(p).convert("RGBA") for p in picks]
    w, h = images[0].size
    rows.append((sister, entry["name"], w, h, len(files), images))

if not rows:
    raise SystemExit("nothing to render")

col_w = max(r[2] for r in rows)
header = 22
sheet_w = PAD + (col_w + PAD) * FRAMES + 150
sheet_h = PAD + (TILE_H + header + PAD) * len(rows)
sheet = Image.new("RGB", (sheet_w, sheet_h), (18, 18, 22))
draw = ImageDraw.Draw(sheet)

for row_index, (sister, name, w, h, n, images) in enumerate(rows):
    top = PAD + row_index * (TILE_H + header + PAD)
    draw.text((PAD, top + 4), f"{name}  {w}x{h}  {n}f", fill=(230, 230, 240))
    for col, image in enumerate(images):
        left = PAD + col * (col_w + PAD)
        bg = checker(w, TILE_H)
        scaled = image.resize((round(image.width * TILE_H / image.height), TILE_H), Image.LANCZOS)
        bg.alpha_composite(scaled, ((w - scaled.width) // 2, 0))
        sheet.paste(bg.convert("RGB"), (left, top + header))

sheet.save(OUT)
print(f"saved {OUT} {sheet.size}  ({len(rows)} sisters, track={TRACK})")
