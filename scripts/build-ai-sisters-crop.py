"""Build the per-sister horizontal crop window that import-ai-sisters.py bakes in.

Rules proven by the probes:
  * Vertical: keep the FULL 0..359 rows. Characters jump to y=25 (ahoge) and
    props reach y=1; cropping vertically would cut a head mid-animation. Keeping
    the full height also means every sister renders at the same body scale.
  * Horizontal: widen to the union of what that sister's clips actually use,
    plus a small safety pad. Anything narrower clips real props (Qwen's twin
    fans reach 616 px, Ernie's drag burst 608 px, Kimi's prism 399 px).
"""

import json
from pathlib import Path

PAD = 6
MIN_W = 320
# A sister whose props fling far out (Qwen's twin fans reach 616 px, Ernie's
# drag burst 599 px) would otherwise force a 620 px-wide canvas for a 267 px
# body. The canvas probe shows a 480 px cap costs 0.02 % of the alpha mass, and
# the electron window only ever needs to fit the body.
MAX_W = 480
W = 640

bbox = json.loads(Path("output/ai-sisters-bbox.json").read_text(encoding="utf-8"))
table = {}
for sister, info in sorted(bbox["perSister"].items()):
    x0, y0, x1, y1 = info["box"]
    left = max(0, x0 - PAD)
    right = min(W - 1, x1 + PAD)
    width = right - left + 1
    if width < MIN_W:
        grow = MIN_W - width
        left = max(0, left - grow // 2)
        right = min(W - 1, left + MIN_W - 1)
        left = max(0, right - MIN_W + 1)
        width = right - left + 1
    if width > MAX_W:
        # Centre the cap on the character's body, not on the prop envelope, so
        # the body stays centred in the electron window.
        centre = (x0 + x1) // 2
        left = max(0, min(W - MAX_W, centre - MAX_W // 2))
        width = MAX_W
    table[sister] = {
        "x": left,
        "w": width,
        "y": 0,
        "h": 360,
        "aspect": round(width / 360, 3),
        "union": [x0, y0, x1, y1],
    }

Path("docs/ai-sisters-crop.json").write_text(
    json.dumps(table, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

print(f"{'sister':14s} {'x':>4s} {'w':>4s} {'aspect':>6s}  union")
for s, v in table.items():
    print(f"{s:14s} {v['x']:4d} {v['w']:4d} {v['aspect']:6.2f}  {v['union']}")
