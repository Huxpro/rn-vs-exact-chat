#!/usr/bin/env python3
"""Screen recording and robot for an iOS Simulator, through Synara's device helper (SIM_HELPER: the path of a built
synara-device-helper; owl's server/simHelper/build.sh builds it). `simctl io recordVideo` delivers a few frames per
second on a loaded Mac; the helper takes the simulator's own frames, encodes them in hardware and stamps each one, so
the recording keeps its frame rate and its clock. It also sends touches straight to the simulator's HID daemon.

  simrec.py UDID out.mp4 record SECONDS                      record only
  simrec.py UDID out.mp4 robot SECONDS PERIOD [HOLD]         record; one upward fling every PERIOD s for SECONDS s
                                                              (PROTOCOL.md: 500 pt in 62 ms), then HOLD s more (3)
The flings are paced on the wall clock and don't wait for the app. Needs PyAV (pip install av) and ffmpeg.
"""
import json, os, socket, struct, subprocess, sys, tempfile, threading, time
from fractions import Fraction
import av

udid, out, mode = sys.argv[1], sys.argv[2], sys.argv[3]
helper = os.environ.get("SIM_HELPER") or sys.exit("set SIM_HELPER to synara-device-helper")
p = subprocess.Popen([helper], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True)
lock = threading.Lock()
replies: dict = {}
ready = threading.Event()

def pump():
    for line in p.stdout:
        m = json.loads(line)
        if m.get("method") == "ready": ready.set()
        if "id" in m:
            with lock: replies[m["id"]] = m
threading.Thread(target=pump, daemon=True).start()
ready.wait(10)
n = 0
def call(method, params=None, timeout=15):
    global n
    with lock: n += 1; k = n
    p.stdin.write(json.dumps({"jsonrpc": "2.0", "id": k, "method": method, "params": params or {}}) + "\n"); p.stdin.flush()
    t = time.time()
    while time.time() - t < timeout:
        with lock:
            if k in replies:
                m = replies.pop(k)
                if "error" in m: raise SystemExit(f"{method}: {m['error']}")
                return m["result"]
        time.sleep(0.002)
    raise SystemExit(f"{method}: no answer")

geo = call("attach", {"udid": udid})
sock = os.path.join(tempfile.mkdtemp(), "f.sock")
srv = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM); srv.bind(sock); srv.listen(1)
frames = []  # (timestamp ms, keyframe, config, payload)
def recv():
    c, _ = srv.accept()
    buf = b""
    while True:
        d = c.recv(1 << 20)
        if not d: break
        buf += d
        while len(buf) >= 4:
            (ln,) = struct.unpack_from("<I", buf)
            if len(buf) < 4 + ln: break
            env = buf[4:4 + ln]; buf = buf[4 + ln:]
            flags = env[3]; (ts,) = struct.unpack_from("<d", env, 8); idl = env[16]
            frames.append((ts, bool(flags & 1), bool(flags & 2), env[17 + idl:]))
threading.Thread(target=recv, daemon=True).start()
info = call("stream.start", {"socketPath": sock, "keyframeIntervalSeconds": 1.0})

if mode == "record":
    time.sleep(float(sys.argv[4]))
elif mode == "robot":
    secs, period = float(sys.argv[4]), float(sys.argv[5])
    hold = float(sys.argv[6]) if len(sys.argv) > 6 else 3
    h = geo.get("pointHeight") or 874
    dy = 500 / h  # 500 pt
    y0 = 0.25
    t0 = time.time(); k = late = 0
    while k * period < secs:
        wait = t0 + k * period - time.time()
        if wait > 0: time.sleep(wait)
        elif wait < -0.05: late += 1
        threading.Thread(target=call, args=("swipe", {"startX": 0.5, "startY": y0, "endX": 0.5, "endY": y0 + dy, "durationMs": 62}), daemon=True).start()
        k += 1
    print(f"BENCH simrobot flings={k} seconds={time.time() - t0:.1f} late={late}")
    time.sleep(hold)
stats = call("stream.stop")
time.sleep(0.3)
p.stdin.close(); p.terminate()

# mux: Annex B into MPEG-TS with the helper's own timestamps, then re-encode at a constant 60 frames/s, as the
# iPhone's USB capture is: a missing frame repeats the previous one, and every time is good to about +-17 ms
ts_path = out + ".ts"
o = av.open(ts_path, "w", format="mpegts")
st = o.add_stream("h264", rate=60)
st.width, st.height = info["pixelWidth"], info["pixelHeight"]
tb = Fraction(1, 90000)
t0 = next((f[0] for f in frames if not f[2]), 0)
cfg = b""; last = -1
for ts, key, config, payload in frames:
    if config: cfg = payload; continue
    pts = max(int(round((ts - t0) * 90)), last + 1); last = pts
    pkt = av.Packet((cfg if key else b"") + payload); pkt.pts = pkt.dts = pts; pkt.time_base = tb; pkt.stream = st
    pkt.is_keyframe = key
    o.mux(pkt)
o.close()
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", ts_path, "-vf", "fps=60", "-c:v", "libx264", "-preset", "veryfast", "-crf", "16",
                "-pix_fmt", "yuv420p", out], check=True)
os.remove(ts_path)
dur = (frames[-1][0] - t0) / 1000 if frames else 0
print(f"recorded {sum(1 for f in frames if not f[2])} frames in {dur:.1f} s; helper dropped {stats.get('droppedBusyFrames')} busy, {stats.get('droppedSocketFrames')} socket")
