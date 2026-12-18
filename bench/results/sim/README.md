# Simulator session, 17 December 2026

The runs behind "Four apps on simulators" in the main README (`../../sim/session.sh`).

- `session-ios.log`, `session-android.log`: everything each scenario printed, with the Mac's load at the start and end
  of each platform. The first Android pass of this session ran into a load spike and was stopped; Android was run
  again alone (`session-android.log`).
- `track-ios.log`, `track-android.log`: `../../track.py`'s summary of every robot pass; `*.track.csv`: its frame by
  frame reading (which messages each frame shows).
- `sim-*-launch-*.csv`: per-frame data of the launch recordings (`../../sim/frames.py`); the iOS ones are the second
  series (the first one's recordings were overwritten; its numbers are in the log).
- `ios-sim-robot-4apps.mp4`: the first robot pass of each app in the iOS Simulator, side by side, from the start of the
  flings. `android-emu-launch-4apps.mp4`: one launch of each app on the emulator, aligned on the frame where the
  launch leaves the home screen (React Native's is from the series the load spike hit).
- `four-apps.mp4`: a one-minute cut of the session, the four apps side by side (`../../video/`).
- The robot recordings themselves (about 70 MB each) are not kept here.
