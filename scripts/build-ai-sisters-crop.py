"""Build the per-sister horizontal crop window that import-ai-sisters.py bakes in.

Rules proven by the probes:
  * Vertical: keep the FULL 0..359 rows. Characters jump to y=25 (ahoge) and
    props reach y=1; cropping vertically would cut a head mid-animation. Keeping
    the full height also means every sister renders at the same body scale.
  * Horizontal: the crop width becomes the pet's `cell` width, and the desktop
    window is sized `size * cell.width / cell.height`. A window widened by a
    one-off prop (Qwen's twin fans reach 616 px) would therefore leave the
    sister parked in a mostly-empty 1.5x-wide box for its whole life.
    So the window is sized from the BODY-envelope (present in >=5% of frames),
    clamped to [MIN_W, MAX_W], which keeps every sister's window comparable.
"""

import json
from pathlib import Path

PAD = 6
MIN_W = 320
# Sized from the persistent envelope, not the prop extremes: a 480 px cap plus
# a 320 px floor keeps every sister within 1.5x of each other.
MAX_W = 480
W = 640

bbox = json.loads(Path("output/ai-sisters-bbox.json").read_text(encoding="utf-8"))
crop_probe = json.loads(Path("output/ai-sisters-crop-probe.json").read_text(encoding="utf-8"))
table = {}
for sister, info in sorted(bbox["perSister"].items()):
    x0, y0, x1, y1 = info["box"]
    # The p05 span is where the character and its held props actually live; the
    # union box only adds one-off sparkles and flung props.
    px0, px1 = crop_probe[sister]["span05"]["x"]
    left = max(0, px0 - PAD)
    right = min(W - 1, px1 + PAD)
    width = right - left + 1
    if width < MIN_W:
        grow = MIN_W - width
        left = max(0, left - grow // 2)
        right = min(W - 1, left + MIN_W - 1)
        left = max(0, right - MIN_W + 1)
        width = right - left + 1
    if width > MAX_W:
        # Centre the cap on the body span so the character stays centred.
        centre = (px0 + px1) // 2
        left = max(0, min(W - MAX_W, centre - MAX_W // 2))
        width = MAX_W
    table[sister] = {
        "x": left,
        "w": width,
        "y": 0,
        "h": 360,
        "aspect": round(width / 360, 3),
        "bodySpan": [px0, px1],
        "union": [x0, y0, x1, y1],
    }

Path("docs/ai-sisters-crop.json").write_text(
    json.dumps(table, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

print(f"{'sister':14s} {'x':>4s} {'w':>4s} {'aspect':>6s}  union")
for s, v in table.items():
    print(f"{s:14s} {v['x']:4d} {v['w']:4d} {v['aspect']:6.2f}  {v['union']}")
