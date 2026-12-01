"""What is at the very top and bottom of the source frame?

The body is a stable 267 px band sitting on baseline y=330, but several clips
reach the frame edges (jumping reaches y=359, some props reach y=0). Before
fixing a vertical crop we need to know whether that edge content is the
character (must keep) or dust/sparkle (may clip).
"""

import subprocess
import sys
from pathlib import Path

import numpy as np

SRC = Path("artwork/ai-sisters-src/pet")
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
        yield i, np.frombuffer(raw[i * fb:(i + 1) * fb], dtype=np.uint8).reshape(H, W, 4)[..., 3]


def report(clip: Path, edge=6):
    """Per clip: how many frames have alpha in the top/bottom `edge` rows."""
    top = bottom = 0
    n = 0
    max_row = 0
    min_row = H
    for _, a in frames_of(clip):
        n += 1
        m = a > ALPHA_MIN
        if not m.any():
            continue
        ys = np.nonzero(m.any(axis=1))[0]
        min_row = min(min_row, int(ys[0]))
        max_row = max(max_row, int(ys[-1]))
        if m[:edge].any():
            top += 1
        if m[H - edge:].any():
            bottom += 1
    return {"frames": n, "topTouch": top, "bottomTouch": bottom, "minY": min_row, "maxY": max_row}


for sister in sys.argv[1:] or ["gemini", "minimax", "qwen", "ernie", "nvidia"]:
    print(f"=== {sister}")
    for clip in sorted((SRC / (sister + "-animation")).glob("*.webm")):
        r = report(clip)
        flag = ""
        if r["topTouch"] or r["bottomTouch"]:
            flag = "  <-- reaches edge"
        print(f"  {clip.stem:22s} y[{r['minY']:3d},{r['maxY']:3d}] top={r['topTouch']:3d}/{r['frames']:3d} bottom={r['bottomTouch']:3d}/{r['frames']:3d}{flag}")
