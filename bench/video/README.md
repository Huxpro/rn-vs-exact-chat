# The simulator video (`bench/video/`)

`../results/sim/four-apps.mp4`: the four apps side by side, cut from the recordings of the simulator session
(`../sim/session.sh`), with [Remotion](https://www.remotion.dev).

- `prepare.py` cuts the clips from `../runs` (launches: each app's median launch; robot: each app's first pass), makes
  the speed changes with ffmpeg, and writes `public/data.json`: launch times from `../sim/launch.py`, and for the robot
  the time of message 1 and the oldest message on screen every 0.1 s, from `../track.py`'s readings. Nothing on screen
  is typed by hand. The iOS launches are `../sim/ios.sh`'s, with the simulator's accessibility off.
- `src/Root.tsx` lays the four phones out and maps each frame back to real time for the counters.

```sh
npm install && python3 prepare.py && npm run render    # out/four-apps.mp4, 1920x1080, 60 fps
```
