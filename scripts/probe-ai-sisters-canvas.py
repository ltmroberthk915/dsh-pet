"""Probe 3: pick the frame canvas size.

The desktop sizes a frames2d pet from its cell ratio (pet-main.js measure()),
and the renderer draws with objectFit: contain, so the CROP HEIGHT fixes the
character's on-screen height while the CROP WIDTH only changes how much empty
transparent margin the window carries (plus the electron window width).

So: keep the full 360 px height for every sister (identical body scale), and
choose the narrowest square-ish width that does not visibly eat props.

This probe scores a few candidate widths per sister:
  clippedFramesPct  - how many frames lose any alpha at all
  lostAlphaPct      - how much of the total character coverage is lost
"""

import json
import subprocess
import sys
from pathlib import Path

import numpy as np

SRC = Path(sys.argv[1] if len(sys.argv) > 1 else "artwork/ai-sisters-src/pet")
OUT = Path(sys.argv[2] if len(sys.argv) > 2 else "output/ai-sisters-canvas-probe.json")
ALPHA_MIN = 8
W, H = 640, 360
CANVAS_H = 360
CANDIDATES = [320, 360, 400, 440, 480, 520, 560, 640]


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
    report = {}

    for sister in sisters:
        clips = sorted((SRC / (sister + "-animation")).glob("*.webm"))
        # Pass 1: body centre = centre of the columns occupied in >=50% of frames.
        col_occ = np.zeros(W, dtype=np.int64)
        row_occ = np.zeros(H, dtype=np.int64)
        masks = []
        for clip in clips:
            for a in frames_of(clip):
                m = a > ALPHA_MIN
                masks.append(m)
                if not m.any():
                    continue
                xs = np.nonzero(m.any(axis=0))[0]
                ys = np.nonzero(m.any(axis=1))[0]
                col_occ[xs[0]:xs[-1] + 1] += 1
                row_occ[ys[0]:ys[-1] + 1] += 1
        total = len(masks)
        body_cols = np.nonzero(col_occ >= total * 0.50)[0]
        cx = int((body_cols[0] + body_cols[-1]) // 2)
        body_rows = np.nonzero(row_occ >= total * 0.50)[0]
        base_y = int(body_rows[-1])

        total_alpha = sum(int(m.sum()) for m in masks)
        entry = {
            "frames": total,
            "bodyCentreX": cx,
            "bodyBaseY": base_y,
            "bodyWidth": int(body_cols[-1] - body_cols[0] + 1),
            "bodyHeight": int(body_rows[-1] - body_rows[0] + 1),
            "totalAlphaPx": total_alpha,
            "candidates": {},
        }

        for width in CANDIDATES:
            x0 = cx - width // 2
            x1 = x0 + width
            # Slide the window horizontally if it would leave the source frame,
            # so the scored box is always the one we could really crop.
            if x0 < 0:
                x0, x1 = 0, width
            if x1 > W:
                x0, x1 = W - width, W
            clipped_frames = 0
            lost = 0
            for m in masks:
                inside = m[:, x0:x1]
                outside = int(m.sum()) - int(inside.sum())
                if outside > 0:
                    clipped_frames += 1
                    lost += outside
            entry["candidates"][str(width)] = {
                "x0": x0,
                "x1": x1,
                "clippedFrames": clipped_frames,
                "clippedFramesPct": round(100 * clipped_frames / max(1, total), 2),
                "lostAlphaPct": round(100 * lost / max(1, total_alpha), 3),
                "aspect": round(width / CANVAS_H, 3),
            }

        report[sister] = entry
        c = entry["candidates"]
        cells = " ".join(
            f"{w}:{c[str(w)]['clippedFramesPct']:5.1f}/{c[str(w)]['lostAlphaPct']:5.2f}" for w in CANDIDATES
        )
        print(f"{sister:14s} body {entry['bodyWidth']:4d}x{entry['bodyHeight']:3d} cx={cx:3d} | {cells}", flush=True)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("\n(column legend: width:clippedFrames% / lostAlpha%)")
    print("written", OUT)


if __name__ == "__main__":
    main()
