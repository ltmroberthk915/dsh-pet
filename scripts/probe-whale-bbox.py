"""Measure the 蓝毛大肥鱼 alpha envelope so its frames2d crop can be chosen the
same way the AI sisters' was.

The sisters all share a ~267 px body on a foot baseline of y=330; the fish is a
different character, so nothing can be assumed. Measures, per clip:
  * the union alpha box,
  * the >=5% / >=20% / >=50% persistent spans,
and then scores candidate crop windows by how much alpha they would clip.
"""

import json
import subprocess
from pathlib import Path

import numpy as np

SRC = Path("artwork/whale-src/webm")
OUT = Path("output/whale-bbox.json")
W, H = 640, 360
ALPHA_MIN = 8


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
    report = {}
    union_all = None
    col_occ = np.zeros(W, dtype=np.int64)
    row_occ = np.zeros(H, dtype=np.int64)
    per_clip = {}
    total = 0

    for clip in sorted(SRC.glob("*.webm")):
        box = None
        n = 0
        for a in frames_of(clip):
            m = a > ALPHA_MIN
            n += 1
            total += 1
            if not m.any():
                continue
            xs = np.nonzero(m.any(axis=0))[0]
            ys = np.nonzero(m.any(axis=1))[0]
            col_occ[xs[0]:xs[-1] + 1] += 1
            row_occ[ys[0]:ys[-1] + 1] += 1
            b = [int(xs[0]), int(ys[0]), int(xs[-1]), int(ys[-1])]
            box = b if box is None else [min(box[0], b[0]), min(box[1], b[1]),
                                         max(box[2], b[2]), max(box[3], b[3])]
        if box is None:
            box = [0, 0, W - 1, H - 1]
        per_clip[clip.stem] = {"box": box, "frames": n,
                               "w": box[2] - box[0] + 1, "h": box[3] - box[1] + 1}
        union_all = box if union_all is None else [min(union_all[0], box[0]), min(union_all[1], box[1]),
                                                   max(union_all[2], box[2]), max(union_all[3], box[3])]
        print(f"  {clip.stem:22s} x[{box[0]:3d},{box[2]:3d}] y[{box[1]:3d},{box[3]:3d}] "
              f"w={box[2]-box[0]+1:3d} h={box[3]-box[1]+1:3d} n={n}", flush=True)

    def span(occ, frac):
        keep = np.nonzero(occ >= total * frac)[0]
        return [int(keep[0]), int(keep[-1])] if keep.size else [0, 0]

    report["perClip"] = per_clip
    report["frames"] = total
    report["unionBox"] = union_all
    report["span50"] = {"x": span(col_occ, 0.50), "y": span(row_occ, 0.50)}
    report["span20"] = {"x": span(col_occ, 0.20), "y": span(row_occ, 0.20)}
    report["span05"] = {"x": span(col_occ, 0.05), "y": span(row_occ, 0.05)}

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("\nunion   :", union_all, "w =", union_all[2] - union_all[0] + 1)
    print("span50  :", report["span50"])
    print("span20  :", report["span20"])
    print("span05  :", report["span05"])
    print("written :", OUT)


if __name__ == "__main__":
    main()
