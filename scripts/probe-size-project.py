"""Project the 16-sister total from the six measured configs, weighting each
unsampled sister by its source clip bytes (art complexity), then sanity check
that the sample really is representative."""

import json
from pathlib import Path

ROSTER = json.loads(Path("docs/ai-sisters-roster.json").read_text(encoding="utf-8"))
SRC = Path("artwork/ai-sisters-src/pet")

src_bytes = {}
for d in SRC.iterdir():
    if d.is_dir() and d.name.endswith("-animation"):
        src_bytes[d.name[: -len("-animation")]] = sum(f.stat().st_size for f in d.glob("*.webm"))

MEASURED = {
    # tag: {sister: MB}
    "h200-q80-e3": {"doubao": 4.67, "gemini": 7.00, "claude": 6.80,
                    "kimi": 6.96, "qwen": 7.38, "grok": 8.26},
    "h180-q80-e3": {"doubao": 4.08, "gemini": 5.96, "claude": 5.81,
                    "kimi": 5.96, "qwen": 6.31, "grok": 7.06},
    "h200-q74-e3": {"doubao": 4.26, "gemini": 6.36, "claude": 6.17,
                    "kimi": 6.33, "qwen": 6.69, "grok": 7.58},
    "h200-q80-s2": {"doubao": 6.82, "gemini": 10.49, "claude": 9.92,
                    "kimi": 9.96, "qwen": 10.84, "grok": 12.29},
    "h270-q80-s2": {"doubao": 10.09, "gemini": 16.32, "claude": None,
                    "kimi": None, "qwen": None, "grok": 19.16},
}

print("source bytes per sister (MB):")
for s, b in sorted(src_bytes.items(), key=lambda kv: -kv[1]):
    print(f"  {s:14s} {b/1048576:6.2f}")

print(f"\n{'config':14s} {'mean/sister':>11s} {'flat16':>8s} {'bySource16':>11s} {'spread':>7s}")
for tag, m in MEASURED.items():
    vals = {k: v for k, v in m.items() if v is not None}
    if len(vals) < 4:
        continue
    ratios = {k: (v * 1048576) / src_bytes[k] for k, v in vals.items()}
    mean_ratio = sum(ratios.values()) / len(ratios)
    spread = (max(ratios.values()) - min(ratios.values())) / mean_ratio
    flat = sum(vals.values()) / len(vals) * len(src_bytes)
    by_source = sum(b * mean_ratio for b in src_bytes.values()) / 1048576
    print(f"  {tag:14s} {sum(vals.values())/len(vals):10.2f}M {flat:7.1f}M {by_source:10.1f}M {100*spread:6.1f}%")

# Which sisters are NOT sampled and could dominate the error?
sampled = set(MEASURED["h200-q80-e3"])
print("\nunsampled sisters (weighted by source bytes):")
for s, b in sorted(src_bytes.items(), key=lambda kv: -kv[1]):
    if s not in sampled:
        print(f"  {s:14s} {b/1048576:6.2f} MB  ({100*b/sum(src_bytes.values()):4.1f}% of total)")
total_src = sum(src_bytes.values())
sampled_src = sum(src_bytes[s] for s in sampled)
print(f"\nsampled covers {100*sampled_src/total_src:.1f}% of source bytes")
