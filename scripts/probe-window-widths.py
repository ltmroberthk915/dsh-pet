"""How wide does the desktop window get for each sister?

desktop/pet-main.js measure():
    width  = size * (cell.width / cell.height)
    height = max(..., size + 220)
with display.size defaulting to 160 px. A 279x200 cell therefore asks for a
223 px window while a 186x200 cell asks for 149 px, so a per-sister crop width
changes the window footprint as well as the on-screen body scale.
"""

import json
from pathlib import Path

SIZE = 160
CROP_SCALE = 200 / 344  # output height / vertical source window height

roster = json.loads(Path("docs/ai-sisters-roster.json").read_text(encoding="utf-8"))
rows = []
for entry in roster:
    manifest = json.loads(Path("assets") .joinpath(entry["id"], "pet.json").read_text(encoding="utf-8"))
    first = next(iter(manifest["frames2d"]["tracks"].values()))
    track = manifest["frames2d"]["tracks"]["idle"]
    frame_dir = Path("assets") / entry["id"] / "frames" / "idle"
    from PIL import Image
    with Image.open(frame_dir / track["frames"][0]) as im:
        cw, ch = im.size
    rows.append((entry["id"], cw, ch, SIZE * cw / ch))

print(f"{'sister':14s} {'cell':>9s} {'winW@160':>9s}")
for sister, cw, ch, win in sorted(rows, key=lambda r: -r[3]):
    print(f"{sister:14s} {cw:4d}x{ch:<4d} {win:8.0f}px")
wins = [r[3] for r in rows]
print(f"\nmin {min(wins):.0f}px  max {max(wins):.0f}px  ratio {max(wins)/min(wins):.2f}x")
print(f"(miku reference: 512x512 -> {SIZE*512/512:.0f}px; whale-refined 192x208 -> {SIZE*192/208:.0f}px)")
