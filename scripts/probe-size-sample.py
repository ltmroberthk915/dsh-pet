"""The width-only size model failed (65 % spread) because per-sister art
complexity, not width, dominates the byte count. Measure more sisters and use
a direct per-sister mean instead of a model."""

import json
import subprocess
import sys
from pathlib import Path

HEIGHT = int(sys.argv[1]) if len(sys.argv) > 1 else 200
QUALITY = int(sys.argv[2]) if len(sys.argv) > 2 else 80
VTOP = 16

# Cover the small/large source range plus the two widest crops.
SAMPLE = sys.argv[3].split(",") if len(sys.argv) > 3 else [
    "doubao", "gemini", "claude", "kimi", "qwen", "grok",
]

out = Path(f"output/probe-sample-h{HEIGHT}")
cmd = [
    sys.executable, "scripts/import-ai-sisters.py",
    "--sisters", ",".join(SAMPLE),
    "--height", str(HEIGHT), "--quality", str(QUALITY),
    "--vtop", str(VTOP), "--out", str(out), "--measure",
]
print(" ".join(cmd), flush=True)
proc = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
print(proc.stdout[-4000:])
if proc.returncode != 0:
    print(proc.stderr[-3000:])
    raise SystemExit(proc.returncode)

report = json.loads((Path("output") / "ai-sisters-import-measure.json").read_text(encoding="utf-8"))
results = {r["id"]: r for r in report["results"]}

crops = json.loads(Path("docs/ai-sisters-crop.json").read_text(encoding="utf-8"))
src_bytes = {}
for d in Path("artwork/ai-sisters-src/pet").iterdir():
    if d.is_dir() and d.name.endswith("-animation"):
        src_bytes[d.name[: -len("-animation")]] = sum(f.stat().st_size for f in d.glob("*.webm"))

sampled = list(results.values())
mean_mb = sum(r["bytes"] for r in sampled) / len(sampled) / 1048576
print("\n=== sampled ===")
for r in sampled:
    print(f"  {r['id']:14s} {r['bytes']/1048576:6.2f} MB  cell={r['cell']['width']}x{r['cell']['height']}")
print(f"  mean = {mean_mb:.2f} MB/sister")

# Bytes per unit of *source* MB, so the unsampled sisters are weighted by how
# much art they actually contain rather than assumed uniform.
ratios = {r["id"]: (r["bytes"] / 1048576) / (src_bytes[r["id"]] / 1048576) for r in sampled}
mean_ratio = sum(ratios.values()) / len(ratios)
spread = (max(ratios.values()) - min(ratios.values())) / mean_ratio
print(f"  bytes/sourceMB mean = {mean_ratio:.3f}  spread = {100*spread:.1f}%")

projected = sum((b / 1048576) * mean_ratio for b in src_bytes.values())
projected_flat = mean_mb * len(src_bytes)
print(f"\nprojected 16 total: by-source {projected:.1f} MB | flat {projected_flat:.1f} MB")
print(f"config: height={HEIGHT} quality={QUALITY} vtop={VTOP}")
