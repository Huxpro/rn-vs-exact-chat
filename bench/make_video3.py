#!/usr/bin/env python3
"""LinkedIn video (1080x1350), three iPhones: React Native, Exact, Nitro UI.

RN and Exact come from the finished two-phone video (../linkedin.mp4): their raw .mov are gone,
so their screens are cropped out of it, keeping its timeline (A launch, B slow motion x6, C1 scroll, C2 RN x4, END).
ponytail: the old video's badges are burned into its screens; the new badges are drawn over them, same place, same time.
Nitro UI comes from runs/hand-nitro-opt-cold.mov; its times are in s after LIFT (first frame leaving the home screen).
Needs runs/hand-nitro-opt-cold.mov (the raw recording, not in the repo; its per-frame data is results/hand-nitro-cold.csv).
Usage: make_video3.py  ->  runs/linkedin3.mp4"""
import subprocess
from PIL import Image, ImageDraw

OLD = "../linkedin.mp4"
NITRO = "runs/hand-nitro-opt-cold.mov"          # launch (cold, after a reboot)
NITRO_SCROLL = "runs/hand-nitro-opt-2.mov"     # hand scroll (second take, warm launch)
# old video: timeline and screen rectangles (see rn-vs-exact-chat/bench/make_video.py)
O_A, O_B, O_LAUNCH, O_SLOW_END = 1.3, 4.7, 0.6, 1.3 + 6 * 0.65
O_SCR = {"rn": (64, 189), "exact": (576, 189)}
O_SW, O_SH = 440, 957

READY = {"rn": 0.283, "exact": 0.200, "nitro": 0.175}
UP = {"rn": 44.0, "exact": 15.5, "nitro": 7.9}   # first frame showing message 1 (bounces after it ignored)
N_LIFT = 4.3584 - 0.9371                       # Nitro cold take: LIFT in .mov time
S_LIFT, N_SCROLL = 6.1307 - 0.8132, 1.2168     # scroll take: LIFT in .mov time; first scroll frame, s after LIFT

SLOW, FAST, C1LEN, HOLD = 6, 4, 19.5, 0.5
A = 0.1 + HOLD + 0.7
B = SLOW * (0.1 + HOLD + 0.05) + 0.8
C1 = C1LEN
C2 = 34.05 - O_A - O_B - C1LEN - 2.0          # RN's sped-up tail, as in the old video
END = 2.0
TOTAL = A + B + C1 + C2 + END

apps = ("rn", "exact", "nitro")
names = {"rn": "React Native", "exact": "Exact", "nitro": "Nitro UI"}
k_ = 324 / 468
SW, SH, BZ = round(O_SW * k_), round(O_SH * k_), 10
PW, PH = SW + 2 * BZ, SH + 2 * BZ
X = {"rn": 30, "exact": (1080 - PW) // 2, "nitro": 1080 - 30 - PW}
Y = 320
OUT = "runs"

fr = Image.new("RGBA", (PW, PH), (0, 0, 0, 0))
d = ImageDraw.Draw(fr)
d.rounded_rectangle((0, 0, PW - 1, PH - 1), 51, fill=(18, 18, 20, 255), outline=(92, 92, 98, 255), width=2)
d.rounded_rectangle((BZ, BZ, BZ + SW - 1, BZ + SH - 1), 42, fill=(0, 0, 0, 0))
d.rounded_rectangle((PW // 2 - 43, BZ + 8, PW // 2 + 43, BZ + 31), 12, fill=(0, 0, 0, 255))
fr.save(f"{OUT}/frame3.png")
m = Image.new("L", (SW, SH), 0)
ImageDraw.Draw(m).rounded_rectangle((0, 0, SW - 1, SH - 1), 42, fill=255)
m.save(f"{OUT}/mask3.png")
bg = Image.new("RGB", (1080, 1350))
for y in range(1350):
    c = int(14 + 14 * y / 1350)
    ImageDraw.Draw(bg).line([(0, y), (1080, y)], fill=(c, c + 2, c + 6))
bg.save(f"{OUT}/bg3.png")

def ts(t):
    h, r = divmod(t, 3600); mi, s = divmod(r, 60)
    return f"{int(h)}:{int(mi):02d}:{s:05.2f}"

ev = []
def text(t1, t2, x, y, s, size, colour="FFFFFF", bold=0, an=8, style="S"):
    ev.append(f"Dialogue: 0,{ts(t1)},{ts(t2)},{style},,0,0,0,,{{\\an{an}\\pos({x},{y})\\fs{size}\\b{bold}"
              f"\\1c&H{colour[4:6]}{colour[2:4]}{colour[0:2]}&}}{s}")

for t1, t2, s in [(0, A, "Ouverture"), (A, A + B, "Ouverture · ralenti ×6"),
                  (A + B, A + B + C1, "Scroll vers le haut, au doigt"),
                  (A + B + C1, A + B + C1 + C2, "Scroll vers le haut · accéléré ×4"),
                  (A + B + C1 + C2, TOTAL, "Jusqu'au message 1 sur 10 000")]:
    text(t1, t2, 540, 90, s, 54, bold=1)
cx = {k: X[k] + PW // 2 for k in apps}
for k in apps:
    text(0, TOTAL, cx[k], Y + PH + 22, names[k], 40, bold=1)

GREY, GREEN = "BFC5CC", "34C759"
fmt_s = lambda v: f"{v:.1f} s".replace(".", ",")
step = 1 / 60
t = 0.0
while t < TOTAL:
    for k in apps:
        if t < A + B:
            r = t - 0.1 if t < A else -0.1 + (t - A) / SLOW
            done = r >= READY[k]
            s = f"Prête · {READY[k] * 1000:.0f} ms" if done else f"{max(r, 0) * 1000:.0f} ms"
        else:
            r = (t - A - B - 0.2) if t < A + B + C1 else (C1LEN - 0.2 + (t - A - B - C1) * FAST)
            done = r >= UP[k]
            s = fmt_s(min(max(r, 0), UP[k]))
        text(t, t + step, cx[k], Y + PH + 76, s, 34, GREEN if done else GREY)
    t += step
for k in apps:
    reach = A + B + 0.2 + UP[k] if UP[k] <= C1LEN - 0.2 else A + B + C1 + (UP[k] - (C1LEN - 0.2)) / FAST
    text(reach, TOTAL, cx[k], Y + PH // 2, f"✓ Message 1 · {fmt_s(UP[k])}", 30, "FFFFFF", 1, 5, "Badge")
text(0, A + B, 540, 1300, "Même iPhone 17 Pro, builds Release. Compteur depuis le relâchement du doigt sur l'icône.", 24, "8A9099")
text(A + B, TOTAL, 540, 1300, "Même iPhone 17 Pro, builds Release, même doigt. Compteur depuis le premier geste de scroll.", 24, "8A9099")

with open(f"{OUT}/overlay3.ass", "w") as f:
    f.write("""[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1350

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: S,Helvetica Neue,40,&H00FFFFFF,&H00FFFFFF,&H00000000,&H80000000,0,0,0,0,100,100,0,0,1,0,2,8,0,0,0,1
Style: Badge,Helvetica Neue,30,&H00FFFFFF,&H00FFFFFF,&H10000000,&H10000000,1,0,0,0,100,100,0,0,3,14,0,5,0,0,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
""" + "\n".join(ev) + "\n")

def old_screen(k, src):
    x, y = O_SCR[k]
    c = f"crop={O_SW}:{O_SH}:{x}:{y},fps=60"  # fps before tpad, or tpad pads nothing
    return (f"[{src}]split=3[{k}0][{k}1][{k}2];"
            f"[{k}0]trim=0:{O_LAUNCH},setpts=PTS-STARTPTS,{c},tpad=stop_mode=clone:stop_duration={A - O_LAUNCH:.3f}[{k}a];"
            f"[{k}1]trim={O_A}:{O_SLOW_END:.3f},setpts=PTS-STARTPTS,{c},"
            f"tpad=stop_mode=clone:stop_duration={B - (O_SLOW_END - O_A):.3f}[{k}b];"
            f"[{k}2]trim={O_A + O_B}:34.05,setpts=PTS-STARTPTS,{c}[{k}c]")

def nitro_screen(i, j):
    k = "nitro"
    seg = lambda a, b, L=N_LIFT: f"trim={L + a:.3f}:{L + b:.3f},setpts=PTS-STARTPTS,fps=60"
    return (f"[{i}:v]split=2[{k}0][{k}1];[{j}:v]null[{k}2];"
            f"[{k}0]{seg(-0.1, HOLD)},tpad=stop_mode=clone:stop_duration={A - 0.1 - HOLD:.3f}[{k}a];"
            f"[{k}1]{seg(-0.1, HOLD + 0.05)},setpts={SLOW}*PTS,fps=60,"
            f"tpad=stop_mode=clone:stop_duration={B - SLOW * (0.15 + HOLD):.3f}[{k}b];"
            f"[{k}2]{seg(N_SCROLL - 0.2, N_SCROLL + UP[k] + 0.8, S_LIFT)},"
            f"tpad=stop_mode=clone:stop_duration={C1 + C2 + END - UP[k] - 1.0:.3f}[{k}c]")

def finish(k):
    return (f"[{k}a][{k}b][{k}c]concat=n=3:v=1,fps=60,trim=0:{TOTAL:.3f}[{k}cat];"
            f"[{k}cat]scale={SW}:{SH},format=rgba[{k}s];[{k}s][m{k}]alphamerge[{k}r]")

fc = ";".join([
    "[1:v]split=2[oldrn][oldexact]", old_screen("rn", "oldrn"), old_screen("exact", "oldexact"), nitro_screen(2, 5),
    "[3:v]split=3[mrn][mexact][mnitro]", *[finish(k) for k in apps],
    "[4:v]split=3[frn][fexact][fnitro]",
    f"[0:v][rnr]overlay={X['rn'] + BZ}:{Y + BZ}[o1];[o1][exactr]overlay={X['exact'] + BZ}:{Y + BZ}[o2];"
    f"[o2][nitror]overlay={X['nitro'] + BZ}:{Y + BZ}[o3];"
    f"[o3][frn]overlay={X['rn']}:{Y}[o4];[o4][fexact]overlay={X['exact']}:{Y}[o5];[o5][fnitro]overlay={X['nitro']}:{Y}[o6];"
    f"[o6]ass={OUT}/overlay3.ass,trim=0:{TOTAL:.3f},format=yuv420p[v]"])
cmd = ["ffmpeg", "-v", "error", "-y", "-loop", "1", "-framerate", "60", "-i", f"{OUT}/bg3.png",
       "-i", OLD, "-i", NITRO, "-loop", "1", "-i", f"{OUT}/mask3.png", "-loop", "1", "-i", f"{OUT}/frame3.png", "-i", NITRO_SCROLL,
       "-filter_complex", fc, "-map", "[v]", "-t", f"{TOTAL:.3f}", "-r", "60",
       "-c:v", "libx264", "-crf", "18", "-preset", "slow", "-movflags", "+faststart", f"{OUT}/linkedin3.mp4"]
r = subprocess.run(cmd, capture_output=True, text=True)
print(r.stderr[-2000:] or f"ok {OUT}/linkedin3.mp4, {TOTAL:.1f} s")
