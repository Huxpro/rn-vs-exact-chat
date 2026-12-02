# Simulator and emulator runs

- `final-session.log`: the run behind the Lynx table in the main README (final builds of both apps).
- `earlier-session.log`: an hour earlier, same React Native build, Lynx before its last change (200 rows in the first
  frame instead of 50). The README's ranges for idle CPU and memory, and React Native's robot scroll that reached
  message 1, come from it.
- `sim-*.csv`: per-frame data of the recordings (`bench/sim/frames.py`), launches and Android robot scrolls.
- `*-launch-rn-vs-lynx.mp4`: one launch of each app side by side from those recordings, aligned on the frame where
  the launch leaves the home screen.
