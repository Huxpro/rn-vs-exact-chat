#!/usr/bin/env python3
"""Cuts the simulator recordings into the clips of the video and writes public/data.json (`npm run prepare`).

Every number on screen comes from the measurements: launch times from ../sim/launch.py (the launch of each app whose
"messages visible" time is the median of its series), message 1 and the message counter from ../track.py's readings.
Speed changes are made here, with ffmpeg, so the video plays every clip at 1x and the counters map frames to real time.
Needs ffmpeg and the recordings in ../runs (they are not kept in the repository; ../results/sim has the readings).
"""
import csv, json, os, re, statistics, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
RUNS = os.path.join(HERE, "..", "runs")
OUT = os.path.join(HERE, "public")
PY = sys.executable
APPS = ["rn", "exact", "nitro", "lynx"]
os.makedirs(OUT, exist_ok=True)

def launches(csv_path, android):
    args = [PY, os.path.join(HERE, "..", "sim", "launch.py"), csv_path, "8", "--sim", "-v"] + (["--android"] if android else [])
    out = subprocess.run(args, capture_output=True, text=True).stdout
    return [dict(t0=float(a), vis=float(b), com=float(c)) for a, b, c in re.findall(r"t0=([\d.]+) visible=([\d.]+) complete=([\d.]+)", out)]

def median_launch(ls):
    m = statistics.median(l["vis"] - l["t0"] for l in ls)
    return min(ls, key=lambda l: abs(l["vis"] - l["t0"] - m))

def cut(src, dst, start, dur, speed=1.0, width=360):
    """[start, start+dur) of src, played `speed` times faster (0.25 = 4x slower), 60 fps."""
    vf = f"setpts=(PTS-STARTPTS)/{speed},fps=60,scale={width}:-2"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{max(start, 0):.3f}", "-t", f"{dur:.3f}", "-i", src, "-an", "-vf", vf,
                    "-c:v", "libx264", "-crf", "18", "-preset", "veryfast", "-pix_fmt", "yuv420p", os.path.join(OUT, dst)], check=True)

def track(path):
    rows = [(float(r["t"]), int(r["id_min"])) for r in csv.DictReader(open(path)) if r["id_min"]]
    first = next((t for t, i in rows if i == 1), None)
    # counter: the oldest message read so far, sampled every 0.1 s
    series, low, k = [], 10**9, 0
    t = 0.0
    while t <= rows[-1][0] + 0.05:
        while k < len(rows) and rows[k][0] <= t:
            low = min(low, rows[k][1]); k += 1
        series.append(None if low == 10**9 else low)
        t += 0.1
    return first, series

data = {}
# ---- launches: iOS (simctl launch with the simulator's accessibility off, from a fresh install: ../sim/ios.sh), Android (RN's first series: its second ran into a load spike)
for plat, android, files in (("ios", False, {a: f"sim-ios-launch-ax0-{a}" for a in APPS}),
                             ("android", True, {"rn": "sim-android-launch-rn-0", "exact": "sim-android-launch-exact-1",
                                                "nitro": "sim-android-launch-nitro-1", "lynx": "sim-android-launch-lynx-1"})):
    pre, real = (0.3, 2.8) if not android else (0.3, 1.2)          # seconds shown before t0, real-time window
    slow_from, slow_len, slow = (0.3, 0.6, 0.25) if not android else (0.0, 1.0, 1 / 6)
    d = data[f"{plat}_launch"] = {"pre": pre, "real": real, "slowFrom": slow_from, "slowLen": slow_len, "slow": slow, "apps": {}}
    for a in APPS:
        l = median_launch(launches(os.path.join(RUNS, files[a] + ".csv"), android))
        src = os.path.join(RUNS, files[a] + ".mp4")
        cut(src, f"{plat}-launch-{a}.mp4", l["t0"] - pre, pre + real)
        cut(src, f"{plat}-launch-slow-{a}.mp4", l["t0"] + slow_from, slow_len, slow)
        d["apps"][a] = {"visible": round(l["vis"] - l["t0"], 3), "complete": round(l["com"] - l["t0"], 3)}
# ---- robot: the first pass of each app; iOS 8 s at real speed then 4x; Android 4x throughout
for plat in ("ios", "android"):
    real = 8.0 if plat == "ios" else 2.0
    d = data[f"{plat}_robot"] = {"real": real, "fast": 4, "end": 28.0, "apps": {}}  # 25 s of flings, then the list glides to a stop
    for a in APPS:
        base = os.path.join(RUNS, f"sim-{plat}-robot-{a}-1")
        first, series = track(base + ".track.csv")
        cut(base + ".mp4", f"{plat}-robot-{a}.mp4", 0, real)
        cut(base + ".mp4", f"{plat}-robot-fast-{a}.mp4", real, d["end"] - real, 4)
        d["apps"][a] = {"message1": first, "oldest": series}
json.dump(data, open(os.path.join(OUT, "data.json"), "w"))
print(json.dumps({k: {a: {kk: vv for kk, vv in v.items() if kk != "oldest"} for a, v in d["apps"].items()} for k, d in data.items()}, indent=1))
