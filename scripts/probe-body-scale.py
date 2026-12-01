"""Does every sister's BODY render at the same pixel size?

The window width differs per sister because the crop width differs, but that is
only transparent margin. What matters is whether the character itself lands at
the same size, since the desktop draws the frame at `display.size` tall.
"""

import json
from pathlib import Path

import numpy as np
from PIL import Image

roster = json.loads(Path("docs/ai-sisters-roster.json").read_text(encoding="utf-8"))
ALPHA = 8

print(f"{'sister':14s} {'cell':>9s} {'bodyBox':>14s} {'bodyH':>6s} {'bodyW':>6s} {'fillH':>6s}")
heights = []
for entry in roster:
    manifest = json.loads((Path("assets") / entry["id"] / "pet.json").read_text(encoding="utf-8"))
    idle = manifest["frames2d"]["tracks"]["idle"]["frames"]
    frame_dir = Path("assets") / entry["id"] / "frames" / "idle"
    # Union the body over a few idle frames so breathing does not skew it.
    picks = [idle[i] for i in np.linspace(0, len(idle) - 1, 5).astype(int)]
    union = None
    shape = None
    for name in picks:
        with Image.open(frame_dir / name) as im:
            a = np.array(im.convert("RGBA"))[..., 3] > ALPHA
            shape = im.size
            union = a if union is None else (union | a)
    ys = np.nonzero(union.any(axis=1))[0]
    xs = np.nonzero(union.any(axis=0))[0]
    body_h = int(ys[-1] - ys[0] + 1)
    body_w = int(xs[-1] - xs[0] + 1)
    heights.append(body_h)
    print(f"{entry['id']:14s} {shape[0]:4d}x{shape[1]:<4d} "
          f"{body_w:4d}x{body_h:<4d}     {body_h:5d} {body_w:6d} {body_h/shape[1]*100:5.1f}%")

print(f"\nbody height range: {min(heights)}..{max(heights)} px "
      f"(spread {max(heights)-min(heights)} px, {100*(max(heights)-min(heights))/max(heights):.1f}% of max)")
