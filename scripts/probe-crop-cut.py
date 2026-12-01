"""Does the p05-based crop cut the *body* of qwen/grok?

qwen's span05 is x[100,500] -> crop 413 px, but its body envelope (present in
>=50% of frames) may be much narrower. The controlling video is
认真写代码 (x[100,506], 407 px) and 招牌特技 (x[24,639], 616 px).

Render the widest body frames through the planned crop rectangle so we can see
whether the character itself survives.
"""

import json
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

SRC = Path("artwork/ai-sisters-src/pet")
CROP = json.loads(Path("docs/ai-sisters-crop.json").read_text(encoding="utf-8"))
W, H = 640, 360
VTOP = 16
CHECK = ((58, 62, 72), (96, 100, 110))


def frames(clip):
    proc = subprocess.run(
        ["ffmpeg", "-v", "error", "-c:v", "libvpx-vp9", "-i", str(clip),
         "-f", "rawvideo", "-pix_fmt", "rgba", "-"],
        capture_output=True, check=True,
    )
    raw = proc.stdout
    fb = W * H * 4
    return [np.frombuffer(raw[i * fb:(i + 1) * fb], dtype=np.uint8).reshape(H, W, 4)
            for i in range(len(raw) // fb)]


def checker(w, h, tile=12):
    a = np.zeros((h, w, 4), np.uint8)
    a[..., 3] = 255
    yy, xx = np.mgrid[0:h, 0:w]
    c = ((yy // tile + xx // tile) % 2).astype(bool)
    a[c] = (*CHECK[0], 255)
    a[~c] = (*CHECK[1], 255)
    return Image.fromarray(a, "RGBA")


for sister, clips in (("qwen", ["认真写代码", "招牌特技-个人秀"]),
                      ("grok", ["认真写代码", "招牌特技-个人秀"])):
    crop = CROP[sister]
    x0, cw = crop["x"], crop["w"]
    tiles = []
    for name in clips:
        path = SRC / f"{sister}-animation" / f"{name}.webm"
        if not path.is_file():
            continue
        fs = frames(path)
        # widest frame of that clip
        best = None
        for i, arr in enumerate(fs):
            a = arr[..., 3] > 8
            if not a.any():
                continue
            xs = np.nonzero(a.any(axis=0))[0]
            w = int(xs[-1] - xs[0] + 1)
            if best is None or w > best[0]:
                best = (w, i, arr.copy())
        width, index, arr = best
        im = Image.fromarray(arr, "RGBA")
        bg = checker(W, H)
        bg.alpha_composite(im)
        d = ImageDraw.Draw(bg)
        d.rectangle([x0, VTOP, x0 + cw - 1, H - 1], outline=(255, 0, 160), width=2)
        d.text((8, 8), f"{sister} {name} f{index} w={width}", fill=(255, 255, 0))
        tiles.append(bg.convert("RGB"))

    if tiles:
        sheet = Image.new("RGB", (W, H * len(tiles)), (16, 16, 20))
        for i, t in enumerate(tiles):
            sheet.paste(t, (0, i * H))
        out = Path(r"C:\Users\Ming\AppData\Local\Temp\ais-probe") / f"crop-cut-{sister}.png"
        sheet.save(out)
        print("saved", out)
