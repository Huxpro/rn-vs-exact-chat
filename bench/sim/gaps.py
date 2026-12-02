#!/usr/bin/env python3
"""Frames with a gap in the list, from frames.py's CSV of a scroll recording.
Moving frame: diff >= 3 (the transcript is scrolling). Gap: almost no bubble in the transcript band
(green + white < 3 %): the list is showing wallpaper where messages should be.
Usage: gaps.py frames.csv"""
import csv, sys
rows = [(float(r["green"]) + float(r["white"]), float(r["diff"])) for r in csv.DictReader(open(sys.argv[1]))]
moving = [b for b, d in rows if d >= 3]
gaps = sum(1 for b in moving if b < 0.03)
print(f"{sys.argv[1]}: {len(moving)} moving frames, {gaps} with a gap ({100 * gaps / max(1, len(moving)):.2f} %)")
