"""Extrapolate the 16-sister total from the 3 sampled sisters, and identify
which sisters in the full set are the size outliers (their props widen the
crop window, so their per-frame bytes grow with width)."""

import json
from pathlib import Path

src_bytes = {}
for sister_dir in sorted(Path("artwork/ai-sisters-src/pet").iterdir()):
    if not (sister_dir.is_dir() and sister_dir.name.endswith("-animation")):
        continue
    total = sum(f.stat().st_size for f in sister_dir.glob("*.webm"))
    src_bytes[sister_dir.name[: -len("-animation")]] = total

crops = json.loads(Path("docs/ai-sisters-crop.json").read_text(encoding="utf-8"))

print(f"{'sister':14s} {'srcMB':>6s} {'cropW':>5s} {'area':>7s} {'areaShare':>9s}")
rows = []
for sister, b in sorted(src_bytes.items(), key=lambda kv: -kv[1]):
    crop = crops[sister]
    rows.append((sister, b / 1048576, crop["w"], crop["w"] * (360 - 16)))

total_area = sum(r[3] for r in rows)
for sister, mb, w, area in rows:
    print(f"{sister:14s} {mb:6.2f} {w:5d} {area:7d} {100*area/total_area:8.1f}%")

# Measured bytes for the three sampled sisters at each config, then a
# per-sister model: bytes ~ sourceMB * cropWidth (alpha area scales with width
# for a shared height). Fit the constant on the three samples.
MEASURED = {
    "h270-q80": {"doubao": 10.09, "gemini": 16.32, "grok": 19.16, "height": 270, "q": 80},
    "h200-q80": {"doubao": 6.82, "gemini": 10.49, "grok": 12.29, "height": 200, "q": 80},
    "h180-q80": {"doubao": 5.95, "gemini": 8.94, "grok": 10.51, "height": 180, "q": 80},
    "h240-q74": {"doubao": 7.86, "gemini": 12.47, "grok": 14.74, "height": 240, "q": 74},
}

print("\n=== projected 16-sister total ===")
for tag, m in MEASURED.items():
    ks = []
    for sister in ("doubao", "gemini", "grok"):
        denom = src_bytes[sister] / 1048576 * crops[sister]["w"]
        ks.append(m[sister] / denom)
    k = sum(ks) / len(ks)
    spread = (max(ks) - min(ks)) / k
    proj = sum((b / 1048576) * crops[s]["w"] * k for s, b, _, _ in rows)
    print(f"  {tag:11s} k={k:.4f} (spread {100*spread:4.1f}%)  projected={proj:6.1f} MB")
