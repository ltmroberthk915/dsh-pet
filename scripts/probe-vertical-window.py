"""Pick the vertical crop window.

The renderer sizes a frames2d pet from its cell ratio and `display.size`
(default 160 px tall), with the canvas letterboxed by objectFit: contain. So
the fraction of the crop the character actually fills decides how big the
sister appears relative to the existing pets:

    miku          457 / 512 = 89 % of the frame
    whale-refined 198 / 208 = 95 %
    this import   267 / <crop height>

A 360-row crop would render the sisters ~20 % smaller than the pets they
replace. Measure what a tighter vertical window really costs first.
"""

import json
import subprocess
from pathlib import Path

import numpy as np

SRC = Path("artwork/ai-sisters-src/pet")
W, H = 640, 360
MIN = 8

WINDOWS = [(0, 359), (16, 351), (24, 343), (32, 335), (40, 343), (48, 347), (56, 343)]


def frames_of(clip: Path):
    proc = subprocess.run(
        ["ffmpeg", "-v", "error", "-c:v", "libvpx-vp9", "-i", str(clip),
         "-f", "rawvideo", "-pix_fmt", "rgba", "-"],
        capture_output=True, check=True,
    )
    raw = proc.stdout
    fb = W * H * 4
    for i in range(len(raw) // fb):
        yield np.frombuffer(raw[i * fb:(i + 1) * fb], dtype=np.uint8).reshape(H, W, 4)[..., 3]


def main():
    sisters = sorted(p.name[: -len("-animation")] for p in SRC.iterdir()
                     if p.is_dir() and p.name.endswith("-animation"))
    rows = []
    for sister in sisters:
        masks = []
        for clip in sorted((SRC / (sister + "-animation")).glob("*.webm")):
            for a in frames_of(clip):
                masks.append(a > MIN)
        total = len(masks)
        total_alpha = sum(int(m.sum()) for m in masks)
        entry = {"sister": sister, "frames": total, "windows": {}}
        for (y0, y1) in WINDOWS:
            lost = 0
            clipped = 0
            for m in masks:
                inside = int(m[y0:y1 + 1].sum())
                outside = int(m.sum()) - inside
                if outside > 0:
                    clipped += 1
                    lost += outside
            entry["windows"][f"{y0}-{y1}"] = {
                "h": y1 - y0 + 1,
                "clippedFramesPct": round(100 * clipped / max(1, total), 2),
                "lostAlphaPct": round(100 * lost / max(1, total_alpha), 3),
            }
        rows.append(entry)
        cells = " ".join(
            f"{y0}-{y1}:{entry['windows'][f'{y0}-{y1}']['clippedFramesPct']:5.1f}%/{entry['windows'][f'{y0}-{y1}']['lostAlphaPct']:5.3f}%"
            for (y0, y1) in WINDOWS)
        print(f"{sister:14s} {cells}", flush=True)

    out = Path("output/ai-sisters-vertical-probe.json")
    out.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print("\n=== aggregate (worst sister per window) ===")
    for (y0, y1) in WINDOWS:
        key = f"{y0}-{y1}"
        worst_clip = max(r["windows"][key]["clippedFramesPct"] for r in rows)
        worst_lost = max(r["windows"][key]["lostAlphaPct"] for r in rows)
        mean_lost = sum(r["windows"][key]["lostAlphaPct"] for r in rows) / len(rows)
        fill = 267 / (y1 - y0 + 1)
        print(f"  y{y0:3d}-{y1:3d} h={y1-y0+1:3d} fill={fill*100:5.1f}%  "
              f"worstClipped={worst_clip:5.1f}%  worstLost={worst_lost:6.3f}%  meanLost={mean_lost:6.3f}%")
    print("\nwritten", out)


if __name__ == "__main__":
    main()
