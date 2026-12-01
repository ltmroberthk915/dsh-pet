"""Probe: measure the union alpha bounding box across every upstream clip so the
fixed crop window never clips a character mid-animation (breathing, jumping,
running and the 破壁互动 props all move within the 640x360 frame).

Also records per-clip per-frame bbox so we can see how much the subject drifts;
a drifting subject means the crop must be sized from the union, not from one
idle frame.
"""

import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image

SRC = Path(sys.argv[1] if len(sys.argv) > 1 else "artwork/ai-sisters-src/pet")
OUT = Path(sys.argv[2] if len(sys.argv) > 2 else "output/ai-sisters-bbox.json")
ALPHA_MIN = 8


def decode_frames(clip: Path):
    """Yield RGBA numpy arrays for every frame of the clip via ffmpeg."""
    proc = subprocess.run(
        [
            "ffmpeg",
            "-v", "error",
            "-c:v", "libvpx-vp9",
            "-i", str(clip),
            "-f", "rawvideo",
            "-pix_fmt", "rgba",
            "-",
        ],
        capture_output=True,
        check=True,
    )
    raw = proc.stdout
    frame_bytes = 640 * 360 * 4
    count = len(raw) // frame_bytes
    for i in range(count):
        buf = raw[i * frame_bytes:(i + 1) * frame_bytes]
        yield np.frombuffer(buf, dtype=np.uint8).reshape(360, 640, 4)


def main():
    sisters = sorted(p.name[: -len("-animation")] for p in SRC.iterdir() if p.is_dir() and p.name.endswith("-animation"))
    report = {"perSister": {}, "union": None}
    union = None
    for sister in sisters:
        clip_dir = SRC / (sister + "-animation")
        sister_box = None
        per_clip = {}
        for clip in sorted(clip_dir.glob("*.webm")):
            box = None
            frames = 0
            for arr in decode_frames(clip):
                frames += 1
                a = arr[..., 3]
                mask = a > ALPHA_MIN
                if not mask.any():
                    continue
                ys = np.nonzero(mask.any(axis=1))[0]
                xs = np.nonzero(mask.any(axis=0))[0]
                b = [int(xs[0]), int(ys[0]), int(xs[-1]), int(ys[-1])]
                box = b if box is None else [min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[2]), max(box[3], b[3])]
            if box is None:
                box = [0, 0, 639, 359]
            per_clip[clip.stem] = {"box": box, "frames": frames}
            sister_box = box if sister_box is None else [
                min(sister_box[0], box[0]), min(sister_box[1], box[1]),
                max(sister_box[2], box[2]), max(sister_box[3], box[3]),
            ]
        report["perSister"][sister] = {"box": sister_box, "clips": per_clip}
        union = sister_box if union is None else [
            min(union[0], sister_box[0]), min(union[1], sister_box[1]),
            max(union[2], sister_box[2]), max(union[3], sister_box[3]),
        ]
        print(f"{sister:14s} box={sister_box} w={sister_box[2]-sister_box[0]+1} h={sister_box[3]-sister_box[1]+1}", flush=True)

    report["union"] = union
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("\nUNION", union, "w=", union[2] - union[0] + 1, "h=", union[3] - union[1] + 1)
    print("written", OUT)


if __name__ == "__main__":
    main()
