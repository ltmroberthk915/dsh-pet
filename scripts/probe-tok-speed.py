"""What does the tok/s formula actually do to the imported characters?

The binding fix makes running-right/left respond to tokensPerSecond. But the
new characters carry 61-frame run tracks while the old whale had 8, so the
visible effect is a different cycle period, not a different frame rate. Print
the real numbers so the claim can be checked rather than asserted.
"""

import json
import math
from pathlib import Path

# Mirrors src/animation.ts: tickFps / playbackFrameDuration.
def tick_fps(tps, slope, intercept):
    return min(float("inf"), max(1.0, slope * max(0.0, tps) + intercept))


def effective_fps(mode, fps_setting, slope, intercept, run_limit, rate):
    if mode == "native":
        return None
    fps = tick_fps(rate, slope, intercept) if mode == "tick" and rate is not None else fps_setting
    return min(run_limit, fps) if run_limit and run_limit > 0 else fps


def playback_frame_duration(track, native_ms, run_fps, run_limit, action_fps):
    if track in ("running-right", "running-left"):
        duration = native_ms if run_fps is None else 1000.0 / max(1.0, run_fps)
        limit = run_limit or 0
        return max(duration, 1000.0 / limit) if limit > 0 else duration
    return 1000.0 / action_fps if action_fps and action_fps > 0 else native_ms


def main():
    # The settings sheet in the screenshots: tick mode, slope 1, intercept -60.
    MODE, SLOPE, INTERCEPT, LIMIT, ACTION = "tick", 1.0, -60.0, 0, 0

    tracks = {}
    for name, dirname in (("whale-fish", "whale-fish"), ("gemini", "gemini"),
                          ("claude", "claude"), ("whale-refined", "whale-refined")):
        p = Path("assets") / dirname / "pet.json"
        m = json.loads(p.read_text(encoding="utf-8"))
        if m["renderer"] != "frames2d":
            continue
        tr = m["frames2d"]["tracks"].get("running-right")
        if tr is None:
            continue
        # Native per-frame duration comes from the filename _<ms> suffix.
        first = tr["frames"][0]
        ms = int(first.rsplit("_", 1)[1].split(".")[0])
        tracks[name] = {"frames": len(tr["frames"]), "nativeMs": ms}

    print(f"settings: mode={MODE} slope={SLOPE} intercept={INTERCEPT} "
          f"runLimit={LIMIT} actionFps={ACTION}\n")
    header = f"{'tok/s':>6} {'fps':>8} {'ms/frame':>9}"
    for name, t in tracks.items():
        header += f" | {name} cycle"
    print(header)
    print("-" * len(header))

    for tps in (0, 60, 80, 100, 120, 150, 174, 250, 400):
        fps = effective_fps(MODE, 12, SLOPE, INTERCEPT, LIMIT, tps)
        row = f"{tps:6d} {fps:8.1f}"
        # Frame duration is identical for every pet: it depends on fps, not art.
        row += f" {playback_frame_duration('running-right', 100, fps, LIMIT, ACTION):9.2f}"
        for name, t in tracks.items():
            dur = playback_frame_duration("running-right", t["nativeMs"], fps, LIMIT, ACTION)
            cycle = t["frames"] * dur / 1000.0
            row += f" | {cycle:8.2f}s"
        print(row)

    print("\nframe-duration depends only on fps; the art decides how many frames")
    print("fit in one loop. Screen refresh caps the *visible* rate at ~60 Hz.")
    print("\n" + "=" * 60)
    print("frames per run track:")
    for name, t in tracks.items():
        print(f"  {name:14s} {t['frames']:3d} frames, native {t['nativeMs']} ms")


if __name__ == "__main__":
    main()
