"""Which clips actually need the wider window for qwen and grok?

Their bodies fit in 320 px like everyone else, but the persistent envelope is
wider. Find the responsible clip so we can judge whether keeping the extra width
is right or whether we are padding for a single effect.
"""

import json
from pathlib import Path

crop = json.loads(Path("docs/ai-sisters-crop.json").read_text(encoding="utf-8"))
edges = json.loads(Path("output/ai-sisters-edges.json").read_text(encoding="utf-8"))
bbox = json.loads(Path("output/ai-sisters-bbox.json").read_text(encoding="utf-8"))

for sister in ("qwen", "grok", "kimi", "minimax", "nvidia", "ernie"):
    info = bbox["perSister"][sister]
    print(f"\n=== {sister} cropW={crop[sister]['w']} span05={crop[sister]['bodySpan']}")
    for clip, v in sorted(info["clips"].items(), key=lambda kv: -(kv[1]["box"][2] - kv[1]["box"][0])):
        x0, y0, x1, y1 = v["box"]
        w = x1 - x0 + 1
        frames = v["frames"]
        touch = edges[sister][clip]
        print(f"  {clip:22s} x[{x0:3d},{x1:3d}] w={w:3d} n={frames:3d} "
              f"top={touch['topTouch']:3d} bottom={touch['bottomTouch']:3d}")
