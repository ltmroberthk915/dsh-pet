#!/usr/bin/env python3
"""Convert the original dsh-pet 蓝毛大肥鱼 clips into a frames2d pet.

This is the DeepSeek-family companion: the upstream AI-sisters pack never made a
DeepSeek sister (its own pack ships 16 vendors and `has deepseek? false`), while
this repo's `modelPalette()` already maps `deepseek` onto the `ds` palette. The
original fat fish is the canonical DeepSeek look, so it becomes the 17th entry.

Source clips: `artwork/whale-src/webm/*.webm` — PC2005-cloud/dsh-pet. See
THIRD_PARTY_NOTICES.md for character attribution and CC BY-NC-SA terms.
Fetch them with `node scripts/fetch-whale-clips.mjs`.

Why the constants match the sisters' import exactly:
  * The fish's body is 267 px tall on a foot baseline of y=330 — identical to
    every AI sister, which is what the upstream README means by "1:1 aligned to
    the fat-fish baseline".
  * Its ≥5%-of-frames envelope is x[180,446] -> the same 320 px window + 6 px pad
    the sisters use, so it lands on the identical 186x200 cell and therefore the
    same desktop window footprint.
  * Clips are 241 frames (one is 118). every3 would keep 81 > the 64-frame cap,
    so every4 (61 frames, 167 ms/frame) is the smoothest legal sampling.

Usage:
  python scripts/import-whale-fish.py --measure
"""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
import time
from pathlib import Path

import numpy as np
from PIL import Image

REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_SRC = REPO_ROOT / "artwork" / "whale-src" / "webm"
DEFAULT_OUT = REPO_ROOT / "assets"
CROP_TABLE = REPO_ROOT / "docs" / "whale-fish-crop.json"

PET_ID = "whale-fish"
DISPLAY_NAME = "蓝毛大肥鱼"
DIR_NAME = "whale-fish"

SRC_W, SRC_H = 640, 360
ALPHA_MIN = 8
MAX_FRAMES_PER_TRACK = 64
SOURCE_FPS = 24

# Upstream clip -> (track, loop, fallback). Same vocabulary as the sisters so
# both families answer the identical phase/gameplay contract.
CLIP_TRACKS: dict[str, dict] = {
    "待机呼吸休闲": {"tracks": ["idle"], "loop": True},
    "东张西望": {"tracks": ["waiting"], "loop": True},
    "写代码": {"tracks": ["running"], "loop": True},
    "开心小跑": {"tracks": ["running-right"], "loop": True, "mirrorTo": "running-left"},
    "点击回应-元气挥手": {"tracks": ["waving"], "loop": False, "fallback": "idle"},
    "点击回应-开心跃动": {"tracks": ["jumping"], "loop": False, "fallback": "idle"},
    "工作状态-垂头叹气冒汗": {"tracks": ["failed"], "loop": False, "fallback": "idle"},
    "被鼠标拖拽悬空反馈": {"tracks": ["drag"], "loop": True},
    "睡觉-开始": {"tracks": ["sleep-intro"], "loop": False, "fallback": "sleep"},
    "睡觉-循环": {"tracks": ["sleep"], "loop": True},
    "睡觉-起来": {"tracks": ["standup"], "loop": False, "fallback": "idle"},
    "鲸鱼吐泡泡特效": {"tracks": ["perk"], "loop": False, "fallback": "idle", "crop": {"x": 108, "w": 360}},
    "原地敲击桌面互动": {"tracks": ["knock"], "loop": False, "fallback": "idle"},
    "照镜子": {"tracks": ["peek"], "loop": False, "fallback": "idle"},
    "荡秋千": {"tracks": ["swing"], "loop": False, "fallback": "idle", "crop": {"x": 154, "w": 330}},
    "原地小憩沉眠": {"tracks": ["lounge"], "loop": False, "fallback": "idle"},
    "打瞌睡被惊醒": {"tracks": ["doze"], "loop": False, "fallback": "idle"},
    # Source-frame intervals [first, stop). Each work track starts directly
    # on its distinctive pose. Loops close between similar poses. The longer
    # native clips remain intact in the optional on-demand WebM catalogue.
    "工作状态-思考冒泡": {"tracks": ["thinking"], "loop": True, "segment": (137, 185)},
    "工作状态-忙碌点按": {"tracks": ["busy"], "loop": True, "segment": (96, 178)},
    "工作状态-清点归档": {"tracks": ["review"], "loop": True, "segment": (70, 120)},
    "工作状态-原地踱步张望": {"tracks": ["pacing"], "loop": True, "segment": (155, 201)},
    "工作状态-雀跃庆祝": {"tracks": ["celebrate"], "loop": False, "fallback": "idle", "segment": (54, 110)},
    "轻快记录": {"tracks": ["record"], "loop": True, "segment": (72, 162)},
    "吃白饭": {"tracks": ["eat"], "loop": False, "fallback": "idle", "segment": (66, 112)},
}

PHASES = {
    "idle": "idle",
    "waiting": "waiting",
    "thinking": "thinking",
    "tool": "busy",
    "review": "review",
    "done": "celebrate",
    "failed": "failed",
}

IDLE_ACTS = [
    {"track": "perk", "weight": 30, "phrases": ["啵啵啵～吐个泡泡", "看我喷水！"]},
    {"track": "knock", "weight": 20, "phrases": ["咚咚咚，在吗？", "敲敲屏幕～"]},
    {"track": "peek", "weight": 20, "phrases": ["照照镜子…", "今天也很可爱"]},
    {"track": "swing", "weight": 25, "phrases": ["荡秋千～", "飞高高！"]},
    {"track": "lounge", "weight": 20, "phrases": ["摸鱼一下下…", "躺平一会儿"]},
    {"track": "doze", "weight": 15, "phrases": ["打瞌睡了…", "呼…没睡着！"]},
]


def log(message: str) -> None:
    print(message, flush=True)


def decode_clip(clip: Path) -> list[np.ndarray]:
    proc = subprocess.run(
        ["ffmpeg", "-v", "error", "-c:v", "libvpx-vp9", "-i", str(clip),
         "-f", "rawvideo", "-pix_fmt", "rgba", "-"],
        capture_output=True, check=True,
    )
    fb = SRC_W * SRC_H * 4
    count = len(proc.stdout) // fb
    if count == 0:
        raise RuntimeError(f"decoded no frames from {clip}")
    return [np.frombuffer(proc.stdout[i * fb:(i + 1) * fb], dtype=np.uint8).reshape(SRC_H, SRC_W, 4)
            for i in range(count)]


def pick_sampling(frame_count: int, requested: int = 0) -> int:
    if requested > 0:
        kept = len(range(0, frame_count, requested))
        if kept > MAX_FRAMES_PER_TRACK:
            raise RuntimeError(f"stride {requested} keeps {kept} frames, above the {MAX_FRAMES_PER_TRACK} cap")
        return requested
    for stride in (2, 3, 4, 5):
        if len(range(0, frame_count, stride)) <= MAX_FRAMES_PER_TRACK:
            return stride
    raise RuntimeError(f"clip of {frame_count} frames cannot fit the {MAX_FRAMES_PER_TRACK} frame cap")


def encode_track(frames, out_dir: Path, crop: dict, out_h: int, quality: int,
                 stride: int, mirror: bool = False) -> dict:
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
        name = f"f{index:03d}_{ms}.webp"
        image.save(out_dir / name, "WEBP", quality=quality, method=4)
        names.append(name)
    return {"frames": names, "ms": ms, "outW": out_w, "outH": out_h}


def build_manifest(track_entries: dict[str, dict]) -> dict:
    tracks: dict[str, dict] = {}
    for name, entry in track_entries.items():
        spec = entry["spec"]
        track: dict = {"frames": entry["frames"]}
        if not spec["loop"]:
            track["loop"] = False
            track["fallback"] = spec["fallback"]
        tracks[name] = track

    return {
        "petManifestVersion": 2,
        "id": PET_ID,
        "displayName": DISPLAY_NAME,
        "description": (
            "蓝毛大肥鱼来自 PC2005-cloud/dsh-pet。原型「溟月」由上善无形创作，"
            "女仆鲸鱼娘由 ZipZipPipe 设计。此版本按会话状态选取工作动作片段。"
        ),
        "author": "PC2005-cloud (art) / dsh-pets-multiworkers (frames2d port)",
        "license": "CC-BY-NC-SA-4.0",
        "homepage": "https://github.com/PC2005-cloud/dsh-pet",
        "renderer": "frames2d",
        "frames2d": {"dir": "frames", "defaultFrameMs": 167, "tracks": tracks, "phases": PHASES},
        "gameplay": {
            "idleDirector": {"intervalMs": 6000, "maxMiss": 2, "idleWeight": 40, "acts": IDLE_ACTS},
            "stats": {"energy": {"max": 100, "initial": 100, "decayPerMinute": 0.25}},
            "touch": {"zones": [
                {"name": "head", "y0": 0, "y1": 0.55, "branches": [
                    {"probability": 1, "state": "waving", "stateMs": 2400,
                     "phrases": ["摸摸头～", "嘿嘿，好舒服"]}]},
                {"name": "body", "y0": 0.55, "y1": 1, "branches": [
                    {"probability": 1, "state": "jumping", "stateMs": 2000,
                     "phrases": ["哇！", "别闹啦～"]}]},
            ]},
            "work": {"state": "running", "successState": "jumping", "failState": "failed",
                     "tickMs": 10000, "successProbability": 0.6,
                     "resultMs": {"success": 1600, "fail": 2000}},
            "sleep": {"state": "sleep-intro", "wakeState": "standup",
                      "restore": {"stat": "energy", "amount": 4, "intervalMs": 30000}},
            "dragState": "drag",
        },
        "version": "1.1.0",
        "frameDensity": 1,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--src", type=Path, default=DEFAULT_SRC)
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    parser.add_argument("--height", type=int, default=200)
    parser.add_argument("--quality", type=int, default=80)
    parser.add_argument("--vtop", type=int, default=16)
    parser.add_argument("--stride", type=int, default=0)
    parser.add_argument("--measure", action="store_true")
    args = parser.parse_args()

    crop = json.loads(CROP_TABLE.read_text(encoding="utf-8"))[PET_ID]
    vcrop = {**crop, "y": args.vtop, "h": SRC_H - args.vtop}

    target = args.out / DIR_NAME
    frames_root = target / "frames"
    log(f"whale-fish  src={args.src}  out={target}  height={args.height} quality={args.quality}")
    started = time.time()
    track_entries: dict[str, dict] = {}
    total_frames = 0
    for clip_name, spec in CLIP_TRACKS.items():
        clip = args.src / f"{clip_name}.webm"
        if not clip.is_file():
            raise FileNotFoundError(f"missing clip {clip_name}.webm")
        decoded = decode_clip(clip)
        frame_crop = {**vcrop, **spec.get("crop", {})}
        if "segment" in spec:
            first, stop = spec["segment"]
            if stop > len(decoded):
                raise ValueError(f"short clip {clip_name} ({len(decoded)} frames, need {stop})")
            decoded = decoded[first:stop]
            # Include tools and stars above the head. The slightly wider cell
            # preserves the aspect ratio and the original screen-space baseline.
            if spec["tracks"][0] in ("busy", "celebrate"):
                frame_crop = {"x": 148, "w": 332, "y": 2, "h": 356}
            x, y = frame_crop["x"], frame_crop["y"]
            for frame in decoded:
                alpha = frame[:, :, 3] >= ALPHA_MIN
                if alpha.sum() != alpha[y:y+frame_crop["h"], x:x+frame_crop["w"]].sum():
                    raise ValueError(f"work pose clipped in {clip_name}")
        stride = pick_sampling(len(decoded), args.stride)
        for track_name in spec["tracks"]:
            entry = encode_track(decoded, frames_root / track_name, frame_crop, args.height,
                                 args.quality, stride)
            track_entries[track_name] = {"frames": entry["frames"], "spec": spec,
                                         "outW": entry["outW"], "outH": entry["outH"]}
            total_frames += len(entry["frames"])
        if "mirrorTo" in spec:
            mirrored = {"loop": spec["loop"], "fallback": spec.get("fallback", "idle")}
            entry = encode_track(decoded, frames_root / spec["mirrorTo"], frame_crop, args.height,
                                 args.quality, stride, mirror=True)
            track_entries[spec["mirrorTo"]] = {"frames": entry["frames"], "spec": mirrored,
                                               "outW": entry["outW"], "outH": entry["outH"]}
            total_frames += len(entry["frames"])
        del decoded

    over = {n: len(e["frames"]) for n, e in track_entries.items() if len(e["frames"]) > MAX_FRAMES_PER_TRACK}
    if over:
        raise RuntimeError(f"tracks over the frame cap: {over}")

    manifest = build_manifest(track_entries)
    (target / "pet.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
                                     encoding="utf-8")

    files = list(frames_root.rglob("*.webp"))
    total_bytes = sum(f.stat().st_size for f in files)
    first = next(iter(track_entries.values()))
    log(f"\n{PET_ID:14s} {len(track_entries):2d} tracks  {len(files):4d} files  "
        f"max/track={max(len(e['frames']) for e in track_entries.values()):2d}  "
        f"{total_bytes / 1048576:6.2f} MB  cell={first['outW']}x{first['outH']}  "
        f"{time.time() - started:5.1f}s")
    log(f"total frames = {total_frames}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
