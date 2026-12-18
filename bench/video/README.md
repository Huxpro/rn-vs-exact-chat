# The simulator video (`bench/video/`)

`../results/sim/four-apps.mp4`: the four apps side by side, cut from the recordings of the simulator session
(`../sim/session.sh`), with [Remotion](https://www.remotion.dev).

- `prepare.py` cuts the clips from `../runs` (launches: each app's median launch; robot: each app's first pass), makes
  the speed changes with ffmpeg, and writes `public/data.json`: launch times from `../sim/launch.py`, and for the robot
  the time of message 1 and the oldest message on screen every 0.1 s, from `../track.py`'s readings. Nothing on screen
  is typed by hand.
- iOS launches come from `simctl launch` recordings (`../sim/floor.py`'s, 4 per app, `runs/sim-ios-simctl-launch-*`),
  not the session's XCTest ones, and start at the simulator's launch floor: an empty app's median tap to first frame
  (2.15 s, `../results/sim/launch-floor.txt`). That part is the simulator starting a process, the same black or
  white screen for every app, so it is cut and the clock shows what each app adds to it.
- `src/Root.tsx` lays the four phones out and maps each frame back to real time for the counters.

```sh
npm install && python3 prepare.py && npm run render    # out/four-apps.mp4, 1920x1080, 60 fps
```
