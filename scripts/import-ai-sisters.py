#!/usr/bin/env python3
"""Convert the upstream `dsh-pet-ai-sisters` WebM clips into this repo's
frames2d WebP frame sequences.

Input
-----
`artwork/ai-sisters-src/pet/<id>-animation/*.webm` — 17 clips per sister,
640x360 VP9 with alpha, 24 fps, 96..129 frames each. Fetch them first with
`node scripts/fetch-ai-sisters-packs.mjs` (it verifies the pinned SHA-512).

Output
------
`assets/<id>/pet.json` plus `assets/<id>/frames/<track>/f<nnn>_<ms>.webp`.

Why these constants (all measured, see docs/ai-sisters-recon.md):
  * Sample every 2nd frame when that stays inside the 64-frame manifest cap,
    otherwise every 3rd. 24 fps / 2 = 83 ms, / 3 = 125 ms per output frame, so
    a sampled track still plays at the original speed.
  * Vertical crop is the FULL 0..359 rows for every sister. Characters jump to
    y=25 and props reach y=1..359, and a shared height also means every sister
    renders at the same body scale.
  * Horizontal crop is per sister: the union of what its own clips use, padded
    by 6 px. A narrower shared window would cut real props (Qwen's twin fans
    reach 616 px, Ernie's drag burst 599 px).
  * `running-left` is the horizontal mirror of `running-right`. The frames2d
    renderer never flips frames, and session motion needs both directions, so
    the mirrored copy has to exist on disk.

Usage
-----
  python scripts/import-ai-sisters.py                       # all 16
  python scripts/import-ai-sisters.py --sisters gemini      # one
  python scripts/import-ai-sisters.py --measure --sisters gemini
"""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
import time
from pathlib import Path

import numpy as np
from PIL import Image

REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_SRC = REPO_ROOT / "artwork" / "ai-sisters-src" / "pet"
DEFAULT_OUT = REPO_ROOT / "assets"
CROP_TABLE = REPO_ROOT / "docs" / "ai-sisters-crop.json"

SRC_W, SRC_H = 640, 360
ALPHA_MIN = 8
MAX_FRAMES_PER_TRACK = 64          # manifest-v2 FRAMES2D_MAX_FRAMES
SOURCE_FPS = 24
MAX_TRACKS = 64

# Upstream clip name -> (track names it feeds, loop, fallback).
# 17 clips cover the 7 activity phases plus the gameplay vocabulary; only
# `轻快小跑` produces two tracks (one per direction).
CLIP_TRACKS: dict[str, dict] = {
    "待机呼吸休闲": {"tracks": ["idle"], "loop": True},
    "东张西望": {"tracks": ["waiting"], "loop": True},
    "认真写代码": {"tracks": ["running"], "loop": True},
    "轻快小跑": {"tracks": ["running-right"], "loop": True, "mirrorTo": "running-left"},
    "点击回应-元气挥手": {"tracks": ["waving"], "loop": False, "fallback": "idle"},
    "点击回应-开心跃动": {"tracks": ["jumping"], "loop": False, "fallback": "idle"},
    "委屈叹气冒汗": {"tracks": ["failed"], "loop": False, "fallback": "idle"},
    "被鼠标拖拽悬空反馈": {"tracks": ["drag"], "loop": True},
    "睡觉-开始": {"tracks": ["sleep-intro"], "loop": False, "fallback": "sleep"},
    "睡觉-循环": {"tracks": ["sleep"], "loop": True},
    "睡觉-起来": {"tracks": ["standup"], "loop": False, "fallback": "idle"},
    "招牌特技-个人秀": {"tracks": ["perk"], "loop": False, "fallback": "idle"},
    "敲敲玻璃求关注": {"tracks": ["knock"], "loop": False, "fallback": "idle"},
    "钻文件夹探头": {"tracks": ["peek"], "loop": False, "fallback": "idle"},
    "坐姿悠闲晃脚": {"tracks": ["swing"], "loop": False, "fallback": "idle"},
    "悠闲小憩摸鱼": {"tracks": ["lounge"], "loop": False, "fallback": "idle"},
    "抱云朵小憩": {"tracks": ["doze"], "loop": False, "fallback": "idle"},
}

# ActivityPhase -> track. Every phase is covered by a declared track.
PHASES = {
    "idle": "idle",
    "waiting": "waiting",
    "thinking": "running",
    "tool": "running-right",
    "review": "running",
    "done": "jumping",
    "failed": "failed",
}

# Ambient lines the idle director may say. Deliberately generic: the upstream
# per-sister voice pool is written for its own work-status pipeline, and
# inventing personality lines here would put words in each character's mouth.
IDLE_ACTS = [
    {"track": "perk", "weight": 30, "phrases": ["看我的招牌动作！", "闪亮登场～", "给你表演一个！"]},
    {"track": "knock", "weight": 20, "phrases": ["咚咚咚，在吗？", "敲敲屏幕看看你在不在～"]},
    {"track": "peek", "weight": 20, "phrases": ["翻翻文件夹…", "这里藏着什么好东西？"]},
    {"track": "swing", "weight": 25, "phrases": ["坐下歇会儿～", "晃啊晃～"]},
    {"track": "lounge", "weight": 20, "phrases": ["摸鱼一下下…", "偷个懒，别告状！"]},
    {"track": "doze", "weight": 15, "phrases": ["抱着云朵睡一下…", "就闭眼一会儿…"]},
]


def log(message: str) -> None:
    print(message, flush=True)


def decode_clip(clip: Path) -> list[np.ndarray]:
    """Return every frame of one clip as an RGBA uint8 array (h, w, 4)."""
    proc = subprocess.run(
        [
            "ffmpeg", "-v", "error",
            "-c:v", "libvpx-vp9",      # VP9 alpha needs the explicit decoder
            "-i", str(clip),
            "-f", "rawvideo", "-pix_fmt", "rgba", "-",
        ],
        capture_output=True,
        check=True,
    )
    frame_bytes = SRC_W * SRC_H * 4
    count = len(proc.stdout) // frame_bytes
    if count == 0:
        raise RuntimeError(f"decoded no frames from {clip}")
    return [
        np.frombuffer(proc.stdout[i * frame_bytes:(i + 1) * frame_bytes], dtype=np.uint8)
        .reshape(SRC_H, SRC_W, 4)
        for i in range(count)
    ]


def pick_sampling(frame_count: int, requested: int = 0) -> int:
    """Return the frame stride, honouring an explicit request within the cap.

    With no request the picker keeps the smoothest sampling that still fits the
    64-frame manifest cap (stride 2 for a 120-frame clip).
    """
    if requested > 0:
        kept = len(range(0, frame_count, requested))
        if kept > MAX_FRAMES_PER_TRACK:
            raise RuntimeError(
                f"stride {requested} keeps {kept} frames, above the {MAX_FRAMES_PER_TRACK} cap"
            )
        return requested
    for stride in (2, 3):
        if len(range(0, frame_count, stride)) <= MAX_FRAMES_PER_TRACK:
            return stride
    raise RuntimeError(
        f"clip of {frame_count} frames needs stride 4, which would drop below 6 fps; "
        "refusing to silently degrade the animation"
    )


# Small, per-action exceptions measured on the original WebMs. Keep the
# same crop throughout an action so props cannot move the camera every frame.
ACTION_CROPS = {
    ("grok", "running"): {"x": 120, "w": 364},   # left edge of the laptop
    ("grok", "jumping"): {"x": 145, "w": 338},  # right ponytail
    ("minimax", "perk"): {"y": 0, "h": 360},   # top of the glowing ribbon
}


def encode_track(
    frames: list[np.ndarray],
    out_dir: Path,
    crop: dict,
    out_h: int,
    quality: int,
    stride: int,
    mirror: bool = False,
) -> dict:
    """Crop, scale and encode one track. Returns its manifest entry."""
    x0, y0 = crop["x"], crop["y"]
    cw, ch = crop["w"], crop["h"]
    out_w = max(1, round(cw * (out_h / ch)))
    ms = round(1000 * stride / SOURCE_FPS)

    sampled = frames[::stride]
    out_dir.mkdir(parents=True, exist_ok=True)
    names: list[str] = []
    for index, arr in enumerate(sampled):
        image = Image.fromarray(arr[y0:y0 + ch, x0:x0 + cw], "RGBA")
        if image.size != (out_w, out_h):
            image = image.resize((out_w, out_h), Image.LANCZOS)
        if mirror:
            image = image.transpose(Image.FLIP_LEFT_RIGHT)
        # '<index>_<ms>.webp' lets the registry read the duration from the name
        # (FRAMES2D_FILENAME_MS) and sort frames numerically.
        name = f"f{index:03d}_{ms}.webp"
        # method=4 encodes this content in ~20 ms; method=6 costs ~5.4 s per
        # frame for a ~2% smaller file, which would make the full run take days.
        image.save(out_dir / name, "WEBP", quality=quality, method=4)
        names.append(name)
    return {"frames": names, "ms": ms, "outW": out_w, "outH": out_h}


def build_pet_json(
    sister: str,
    display_name: str,
    track_entries: dict[str, dict],
    cell: dict,
) -> dict:
    tracks: dict[str, dict] = {}
    for name, entry in track_entries.items():
        spec = entry["spec"]
        track: dict = {"frames": entry["frames"]}
        if not spec["loop"]:
            track["loop"] = False
            track["fallback"] = spec["fallback"]
        tracks[name] = track

    gameplay = {
        "idleDirector": {"intervalMs": 6000, "maxMiss": 2, "idleWeight": 40, "acts": IDLE_ACTS},
        "stats": {"energy": {"max": 100, "initial": 100, "decayPerMinute": 0.25}},
        "touch": {
            "zones": [
                {
                    "name": "head",
                    "y0": 0,
                    "y1": 0.55,
                    "branches": [
                        {"probability": 1, "state": "waving", "stateMs": 2400,
                         "phrases": ["摸摸头～", "嘿嘿，好舒服"]},
                    ],
                },
                {
                    "name": "body",
                    "y0": 0.55,
                    "y1": 1,
                    "branches": [
                        {"probability": 1, "state": "jumping", "stateMs": 2000,
                         "phrases": ["哇！", "别闹啦～"]},
                    ],
                },
            ],
        },
        "work": {
            "state": "running",
            "successState": "jumping",
            "failState": "failed",
            "tickMs": 10000,
            "successProbability": 0.6,
            "resultMs": {"success": 1600, "fail": 2000},
        },
        "sleep": {"state": "sleep-intro", "wakeState": "standup",
                  "restore": {"stat": "energy", "amount": 4, "intervalMs": 30000}},
        "dragState": "drag",
        "dragEndState": "standup",
    }

    return {
        "petManifestVersion": 2,
        "id": sister,
        "displayName": display_name,
        "description": (
            "上游 dsh-pet-ai-sisters（MIT, © 2026 linyucion）的 24fps 透明动画，"
            "转成本仓库 frames2d 帧序列；裁剪与抽帧见 docs/ai-sisters-recon.md。"
        ),
        "author": "linyucion (art) / dsh-pets-multiworkers (frames2d port)",
        "license": "MIT",
        "homepage": "https://github.com/linyucion/dsh-pet-ai-sisters",
        "renderer": "frames2d",
        "frames2d": {
            "dir": "frames",
            "defaultFrameMs": 125,
            "tracks": tracks,
            "phases": PHASES,
        },
        "gameplay": gameplay,
        "version": "1.0.0",
        "frameDensity": 1,
        "_cell": cell,  # stripped before writing; kept for the caller
    }


def import_sister(
    sister: str,
    display_name: str,
    src_dir: Path,
    out_root: Path,
    crop: dict,
    out_h: int,
    quality: int,
    vtop: int = 0,
    stride: int = 0,
) -> dict:
    clip_dir = src_dir / f"{sister}-animation"
    if not clip_dir.is_dir():
        raise FileNotFoundError(f"missing upstream clips for {sister}: {clip_dir}")

    stride_requested = stride

    target = out_root / sister
    frames_root = target / "frames"
    if frames_root.exists():
        shutil.rmtree(frames_root)

    # The vertical window is shared by every sister so their body scale matches;
    # `crop` only carries the per-sister horizontal window.
    vcrop = {**crop, "y": vtop, "h": SRC_H - vtop}

    started = time.time()
    track_entries: dict[str, dict] = {}
    total_frames = 0
    for clip_name, spec in CLIP_TRACKS.items():
        clip = clip_dir / f"{clip_name}.webm"
        if not clip.is_file():
            raise FileNotFoundError(f"{sister}: missing clip {clip_name}.webm")
        decoded = decode_clip(clip)
        stride = pick_sampling(len(decoded), stride_requested)
        for index, track_name in enumerate(spec["tracks"]):
            entry = encode_track(
                decoded, frames_root / track_name,
                {**vcrop, **ACTION_CROPS.get((sister, track_name), {})}, out_h, quality, stride,
                mirror=False,
            )
            track_entries[track_name] = {"frames": entry["frames"], "spec": spec,
                                         "outW": entry["outW"], "outH": entry["outH"]}
            total_frames += len(entry["frames"])
        if "mirrorTo" in spec:
            mirrored = {"loop": spec["loop"], "fallback": spec.get("fallback", "idle")}
            entry = encode_track(
                decoded, frames_root / spec["mirrorTo"], vcrop, out_h, quality, stride,
                mirror=True,
            )
            track_entries[spec["mirrorTo"]] = {"frames": entry["frames"], "spec": mirrored,
                                               "outW": entry["outW"], "outH": entry["outH"]}
            total_frames += len(entry["frames"])

    if len(track_entries) > MAX_TRACKS:
        raise RuntimeError(f"{sister}: {len(track_entries)} tracks exceeds the {MAX_TRACKS} cap")
    over = {n: len(e["frames"]) for n, e in track_entries.items()
            if len(e["frames"]) > MAX_FRAMES_PER_TRACK}
    if over:
        raise RuntimeError(f"{sister}: tracks over the frame cap: {over}")

    first = next(iter(track_entries.values()))
    cell = {"width": first["outW"], "height": first["outH"]}
    manifest = build_pet_json(sister, display_name, track_entries, cell)
    manifest.pop("_cell")
    (target / "pet.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )

    files = list(frames_root.rglob("*.webp"))
    total_bytes = sum(f.stat().st_size for f in files)
    return {
        "id": sister,
        "tracks": len(track_entries),
        "frames": total_frames,
        "files": len(files),
        "bytes": total_bytes,
        "cell": cell,
        "maxFramesPerTrack": max(len(e["frames"]) for e in track_entries.values()),
        "crop": crop,
        "seconds": round(time.time() - started, 1),
    }


def load_roster() -> list[dict]:
    path = REPO_ROOT / "docs" / "ai-sisters-roster.json"
    return json.loads(path.read_text(encoding="utf-8"))


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sisters", default="all",
                        help="'all', a comma list, or 'wave1'/'wave2'")
    parser.add_argument("--src", type=Path, default=DEFAULT_SRC)
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    parser.add_argument("--height", type=int, default=270,
                        help="output frame height in px (the vertical window is scaled to this)")
    parser.add_argument("--vtop", type=int, default=16,
                        help="first source row of the shared vertical window (default 16: "
                             "keeps every character, drops only the top sparkles)")
    parser.add_argument("--quality", type=int, default=80)
    parser.add_argument("--stride", type=int, default=0,
                        help="sample every Nth source frame (0 = smoothest that fits the cap). "
                             "8 = the every3 cadence agreed in the recon plan.")
    parser.add_argument("--measure", action="store_true",
                        help="do not write pet.json/frames; just report per-sister size")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    roster = load_roster()
    by_id = {entry["id"]: entry for entry in roster}
    if args.sisters.strip().lower() == "all":
        chosen = [entry["id"] for entry in roster]
    elif args.sisters.strip().lower() == "wave1":
        chosen = [entry["id"] for entry in roster if entry["kind"] != "secondary"]
    else:
        chosen = [s.strip() for s in args.sisters.split(",") if s.strip()]
        unknown = [s for s in chosen if s not in by_id]
        if unknown:
            raise SystemExit(f"unknown sister id(s): {unknown}")

    crops = json.loads(CROP_TABLE.read_text(encoding="utf-8")) if CROP_TABLE.is_file() else {}
    missing_crop = [s for s in chosen if s not in crops]
    if missing_crop:
        raise SystemExit(
            f"no crop window for {missing_crop}; run scripts/build-ai-sisters-crop.py first"
        )

    log(f"sisters : {', '.join(chosen)}")
    log(f"source  : {args.src}")
    log(f"output  : {args.out}  height={args.height}px quality={args.quality}")
    log("")

    results = []
    grand_started = time.time()
    for sister in chosen:
        if args.dry_run:
            log(f"[dry-run] {sister} crop={crops[sister]}")
            continue
        result = import_sister(
            sister,
            by_id[sister]["name"],
            args.src,
            args.out,
            crops[sister],
            args.height,
            args.quality,
            args.vtop,
            args.stride,
        )
        results.append(result)
        log(
            f"{sister:14s} {result['tracks']:2d} tracks  {result['files']:4d} files  "
            f"max/track={result['maxFramesPerTrack']:2d}  "
            f"{result['bytes']/1048576:6.2f} MB  cell={result['cell']['width']}x{result['cell']['height']}  "
            f"{result['seconds']:5.1f}s"
        )

    if results:
        total_bytes = sum(r["bytes"] for r in results)
        log("")
        log(f"total: {sum(r['files'] for r in results)} files, "
            f"{total_bytes/1048576:.1f} MB, {time.time()-grand_started:.1f}s")

    if args.measure:
        report = REPO_ROOT / "output" / "ai-sisters-import-measure.json"
        report.parent.mkdir(parents=True, exist_ok=True)
        report.write_text(json.dumps(
            {"height": args.height, "quality": args.quality, "results": results},
            ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        log(f"report: {report}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
