#!/usr/bin/env python3
"""Launch timings by content, from frames.py's CSV of a recording of testLaunchForVideo (iOS) or launch.sh (Android).
Same rules as ../analyze_launch2.py:
  t0        first frame that leaves the still home screen held >= 1.5 s (no outgoing bubble, some edges: not the
            black or white frames a simulator shows while it starts the app)
  content   edge energy of the transcript band, relative to the settled frame at t0 + REF s
  visible   first frame >= 50 %   complete  first frame >= 90 %
With --sim the settled screen is the median frame with bubbles in the next REF s (see below).
Usage: launch.py frames.csv [REF seconds, default 0.9] [--sim] [--android]   (simulator: launch.py x.csv 8 --sim)"""
import csv, statistics, sys
rows = [(float(r["t"]), float(r["diff"]), float(r["edge"]), float(r["green"])) for r in csv.DictReader(open(sys.argv[1]))]
SIM = "--sim" in sys.argv
# Android launchers animate a little (clock, wallpaper): there "still" means a change under 8, not 2
STILL = 8 if "--android" in sys.argv else 2
args = [a for a in sys.argv[2:] if not a.startswith("-")]
REF = float(args[0]) if args else 0.9
res, i = [], 1
while i < len(rows):
    j = i
    while j < len(rows) and rows[j][1] < STILL and rows[j][3] < 0.003 and rows[j][2] > 1:
        j += 1
    if j >= len(rows):
        break
    if rows[j - 1][0] - rows[i][0] >= 1.5:
        t0 = rows[j][0]
        win = [r for r in rows if t0 - 0.02 <= r[0] <= t0 + REF + 0.01]
        # the settled screen: the frame t0 + REF s later (as on the iPhone), or in the simulator, where a launch can
        # take longer than the test waits, the median frame among those that show bubbles (incoming messages keep
        # changing the screen a little)
        shown = sorted(r[2] for r in win if r[3] > 0.05)
        ref = (shown[len(shown) // 2] if shown else win[-1][2]) if SIM else win[-1][2]
        k0 = next((k for k, r in enumerate(win) if r[0] > t0 and r[2] < 0.25 * ref), 0)  # skip the home screen's own edges
        vis = next((r[0] for r in win[k0:] if r[2] >= 0.5 * ref), None)
        com = next((r[0] for r in win[k0:] if r[2] >= 0.9 * ref), None)
        # a launch cut by the end of the recording has no settled screen after it: nothing to read
        if vis is not None and vis > t0:
            res.append((round((vis - t0) * 1000), round((com - t0) * 1000) if com else None))
            if "-v" in sys.argv: print(f"  t0={t0:.3f} visible={vis:.3f} complete={com if com is None else round(com, 3)} ref={ref:.2f}")
        while j < len(rows) and rows[j][0] < t0 + 3:
            j += 1
    i = j + 1
print(f"{sys.argv[1]}: {len(res)} launches")
for k, name in ((0, "visible"), (1, "complete")):
    v = [r[k] for r in res]
    ok = [x for x in v if x is not None]
    print(f"  {name:8s} ms: {v}" + (f"  median {statistics.median(ok):.0f}, sd {statistics.pstdev(ok):.0f}" if ok else ""))
