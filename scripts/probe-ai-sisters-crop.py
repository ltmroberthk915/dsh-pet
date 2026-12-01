"""Probe 2: per-sister crop planning.

A frames2d pet needs ONE uniform frame size (a per-frame canvas resize would
change the character's on-screen scale between frames), so every clip must be
cropped by the same window. But some clips throw props far outside the body
(Qwen's twin fans open to 616 px, Ernie's drag effect to 608 px, Nvidia's knock
ripples to 497 px).

So we measure, for each sister:
  * the body box (the columns/rows that are occupied in most frames),
  * how much alpha a candidate crop would clip, and on how many frames.

The report lets us pick a crop that keeps the body and the persistent props
while accepting the loss of a few one-off sparkles.
"""

import json
import subprocess
import sys
from pathlib import Path

import numpy as np

SRC = Path(sys.argv[1] if len(sys.argv) > 1 else "artwork/ai-sisters-src/pet")
OUT = Path(sys.argv[2] if len(sys.argv) > 2 else "output/ai-sisters-crop-probe.json")
ALPHA_MIN = 8
W, H = 640, 360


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


def analyse(sister: str, clips: list[Path]):
    boxes = []           # (x0, y0, x1, y1, area) per frame
    col_occ = np.zeros(W, dtype=np.int64)
    row_occ = np.zeros(H, dtype=np.int64)
    total = 0
    for clip in clips:
        for a in frames_of(clip):
            m = a > ALPHA_MIN
            total += 1
            if not m.any():
                boxes.append((0, 0, 0, 0, 0))
                continue
            xs = np.nonzero(m.any(axis=0))[0]
            ys = np.nonzero(m.any(axis=1))[0]
            col_occ[xs[0]:xs[-1] + 1] += 1
            row_occ[ys[0]:ys[-1] + 1] += 1
            boxes.append((int(xs[0]), int(ys[0]), int(xs[-1]), int(ys[-1]), int(m.sum())))

    def span(occ, frac):
        keep = np.nonzero(occ >= total * frac)[0]
        return (int(keep[0]), int(keep[-1])) if keep.size else (0, 0)

    row = {
        "frames": total,
        "unionBox": [min(b[0] for b in boxes), min(b[1] for b in boxes),
                     max(b[2] for b in boxes), max(b[3] for b in boxes)],
        # "persistent" extent = present in >= X% of frames
        "span50": {"x": span(col_occ, 0.50), "y": span(row_occ, 0.50)},
        "span20": {"x": span(col_occ, 0.20), "y": span(row_occ, 0.20)},
        "span05": {"x": span(col_occ, 0.05), "y": span(row_occ, 0.05)},
    }

    # How much alpha would a candidate crop clip?
    def crop_loss(x0, y0, x1, y1):
        clipped_frames = 0
        clipped_px = 0
        total_px = 0
        for bx0, by0, bx1, by1, area in boxes:
            if area == 0:
                continue
            total_px += area
            if bx0 < x0 or bx1 > x1 or by0 < y0 or by1 > y1:
                clipped_frames += 1
        return {"clippedFrames": clipped_frames, "clippedFramesPct": round(100 * clipped_frames / max(1, total), 2)}

    cand = {}
    for name, box in (
        ("union", row["unionBox"]),
        ("p05", [row["span05"]["x"][0], row["span05"]["y"][0], row["span05"]["x"][1], row["span05"]["y"][1]]),
        ("p20", [row["span20"]["x"][0], row["span20"]["y"][0], row["span20"]["x"][1], row["span20"]["y"][1]]),
        ("p50", [row["span50"]["x"][0], row["span50"]["y"][0], row["span50"]["x"][1], row["span50"]["y"][1]]),
    ):
        cand[name] = {
            "box": box,
            "w": box[2] - box[0] + 1,
            "h": box[3] - box[1] + 1,
            "aspect": round((box[2] - box[0] + 1) / (box[3] - box[1] + 1), 3),
            **crop_loss(*box),
        }
    row["candidates"] = cand
    return row


def main():
    sisters = sorted(p.name[: -len("-animation")] for p in SRC.iterdir()
                     if p.is_dir() and p.name.endswith("-animation"))
    report = {}
    for sister in sisters:
        clips = sorted((SRC / (sister + "-animation")).glob("*.webm"))
        report[sister] = analyse(sister, clips)
        c = report[sister]["candidates"]
        print(f"{sister:14s} union {c['union']['w']:4d}x{c['union']['h']:3d} "
              f"| p05 {c['p05']['w']:4d}x{c['p05']['h']:3d} ({c['p05']['clippedFramesPct']:5.2f}% frames clipped) "
              f"| p20 {c['p20']['w']:4d}x{c['p20']['h']:3d} ({c['p20']['clippedFramesPct']:5.2f}%) "
              f"| p50 {c['p50']['w']:4d}x{c['p50']['h']:3d} ({c['p50']['clippedFramesPct']:5.2f}%)",
              flush=True)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("\nwritten", OUT)


if __name__ == "__main__":
    main()
