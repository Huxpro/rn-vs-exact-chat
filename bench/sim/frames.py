#!/usr/bin/env python3
"""Per-frame CSV from a screen recording of a simulator / emulator (the role screenrec.swift plays for a USB iPhone).

simctl recordVideo and adb screenrecord write variable-frame-rate video (no frame while the screen is still), so the
video is resampled to a constant 60 frames/s first: every time read from it is good to about +-17 ms, as on the iPhone.
Columns, in the transcript band (y 20-80 %) like screenrec.swift:
  t      seconds from the start of the video
  green  share of pixels in the outgoing bubble colour (#D9FDD3)
  white  share of pure-white pixels (incoming bubbles)
  diff   mean absolute luminance change from the previous frame, whole screen
  lum    mean luminance, whole screen
  edge   mean |frame - 9x9 box blur| (text and bubble edges; analyze_launch2.py's content measure)
Usage: frames.py video.mp4 out.csv
"""
import subprocess, sys
import numpy as np

W, H = 270, 585  # every frame is scaled to this; both test devices are about 9:19.5
src, out = sys.argv[1], sys.argv[2]
p = subprocess.Popen(["ffmpeg", "-v", "error", "-i", src, "-vf", f"fps=60,scale={W}:{H}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
                     stdout=subprocess.PIPE)
y0, y1 = int(H * 0.2), int(H * 0.8)

def edge(lum):
    band = lum[y0:y1]
    k = 9
    c = np.cumsum(np.cumsum(np.pad(band, ((k // 2 + 1, k // 2), (k // 2 + 1, k // 2)), mode="edge"), 0), 1)
    blur = (c[k:, k:] - c[:-k, k:] - c[k:, :-k] + c[:-k, :-k]) / (k * k)
    return float(np.abs(band - blur).mean())

prev = None
with open(out, "w") as f:
    f.write("t,green,white,diff,lum,edge\n")
    i = 0
    while True:
        buf = p.stdout.read(W * H * 3)
        if len(buf) < W * H * 3:
            break
        fr = np.frombuffer(buf, np.uint8).reshape(H, W, 3).astype(np.int16)
        r, g, b = fr[..., 0], fr[..., 1], fr[..., 2]
        lum = (r * 3 + g * 6 + b) / 10.0
        band = slice(y0, y1)
        green = ((abs(r[band] - 0xD9) < 10) & (abs(g[band] - 0xFD) < 8) & (abs(b[band] - 0xD3) < 10)).mean()
        white = ((r[band] > 250) & (g[band] > 250) & (b[band] > 250)).mean()
        d = 0.0 if prev is None else float(np.abs(lum - prev).mean())
        prev = lum
        f.write(f"{i / 60:.4f},{green:.4f},{white:.4f},{d:.2f},{lum.mean():.1f},{edge(lum):.3f}\n")
        i += 1
p.wait()
