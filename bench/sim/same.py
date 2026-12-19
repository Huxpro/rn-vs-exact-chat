#!/usr/bin/env python3
"""Exit 0 when two raw `adb exec-out screencap` dumps show the same transcript (rows 15-85 % of the screen)."""
import sys
a, b = (open(p, "rb").read() for p in sys.argv[1:3])
w, h = (int.from_bytes(a[i:i + 4], "little") for i in (0, 4))
hdr = len(a) - w * h * 4
row = w * 4
lo, hi = hdr + int(h * 0.15) * row, hdr + int(h * 0.85) * row
sys.exit(0 if a[lo:hi] == b[lo:hi] else 1)
