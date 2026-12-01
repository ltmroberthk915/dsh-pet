"""Measure how much of its own frame the existing bundled pets fill, so the
imported sisters can be cropped to a comparable apparent size."""

import json
import numpy as np
from PIL import Image
from pathlib import Path

ALPHA_MIN = 8


def bbox_of(path):
    im = Image.open(path).convert("RGBA")
    a = np.array(im)[..., 3]
    m = a > ALPHA_MIN
    if not m.any():
        return None
    xs = np.nonzero(m.any(axis=0))[0]
    ys = np.nonzero(m.any(axis=1))[0]
    return (int(xs[0]), int(ys[0]), int(xs[-1]), int(ys[-1])), im.size


out = {}
for pet, sub, pats in (
    ("miku", "assets/miku/thumb", ["idle/*.webp", "running-right/*.webp"]),
    ("whale-refined", "assets/whale-refined/previews", ["idle.gif"]),
):
    records = []
    for pat in pats:
        for p in sorted(Path(sub).glob(pat)):
            r = bbox_of(p)
            if r is None:
                continue
            box, size = r
            records.append({
                "file": str(p),
                "frame": size,
                "box": box,
                "w": box[2] - box[0] + 1,
                "h": box[3] - box[1] + 1,
                "fillH": round((box[3] - box[1] + 1) / size[1], 3),
                "fillW": round((box[2] - box[0] + 1) / size[0], 3),
            })
    if records:
        hs = [r["h"] for r in records]
        out[pet] = {
            "frame": records[0]["frame"],
            "maxCharacterH": max(hs),
            "minCharacterH": min(hs),
            "maxFillH": max(r["fillH"] for r in records),
            "maxFillW": max(r["fillW"] for r in records),
            "samples": records,
        }

print(json.dumps({k: {kk: vv for kk, vv in v.items() if kk != "samples"} for k, v in out.items()},
                 ensure_ascii=False, indent=2))
Path("output/existing-pet-fill.json").write_text(
    json.dumps(out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
