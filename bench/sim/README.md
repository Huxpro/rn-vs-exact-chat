# Simulator and emulator runs (`bench/sim/`)

The measurements in the main README come from one iPhone 17 Pro over USB. These scripts run the same scenarios on an
**iOS Simulator** and an **Android emulator**, for the four apps: React Native (`rn/`), Exact (`exact-app/`), Nitro UI
(`nitro-ui/`) and Lynx (`lynx/`), on a Mac with no phone plugged in.

Simulator and emulator numbers are **not comparable with the iPhone numbers** and should only be read side by side,
app against app, from the same session:

- the apps run on the Mac's CPU (Apple silicon, arm64);
- `ios.sh` turns the simulator's accessibility off, as on a phone without VoiceOver: with it on (any accessibility query, the
  device helper's `describe-ui` included, turns it on for good) every app loads the accessibility runtime at launch,
  about 1.5 s more before its first frame (`../results/sim/launch-ax.txt`);
- React Native is the only app here with dynamic frameworks (15): the simulator's dyld takes about 1.5 s more to load
  them before `main()`, where an iPhone takes about 30 ms more; its simulator launch is not its phone launch;
- the Android emulator forwards its GPU calls to the Mac's GPU (`hw.gpu.mode=host`): frame times are not a phone's;
- the Mac is shared with other jobs. Every scenario alternates the apps and turns their order between rounds, and the
  load of the Mac is written into the session log.

## What each script does

`session.sh` runs one session: on each platform, two rounds of launches, three rounds of robot passes, then the apps at
rest; the robot recordings are read at the end, so text recognition never runs during a measurement.

| Scenario | iOS Simulator (`ios.sh`) | Android emulator (`android.sh`) |
|---|---|---|
| Launch, first frame | `floor.py` on the recording below (not XCTest's launch metric: XCTest drives the apps through accessibility) | `am start -W` after `force-stop`, `TotalTime`, 10 launches |
| Launch, messages visible / screen complete | 5 `simctl launch` from the home screen, recorded by `simrec.py` | 5 launches from the home screen, recorded with `screenrecord` |
| Robot scroll (PROTOCOL.md) | one fling of 500 pt in 62 ms every 0.17 s for 25 s, from the newest message, sent and recorded by `simrec.py` | the same pace with `input swipe` (55 % of the screen, about 500 dp, in 62 ms), each started on time in the background |
| Robot scroll, reading | `../track.py` on the recording: message 1, stops, readable frames, conversation gone by, jumps | the same, plus `dumpsys gfxinfo` over the pass |
| At rest, 1 message/s | CPU time between 15 s and 75 s (`ps`), `footprint` at 10, 35 and 75 s | `/proc/<pid>/stat` utime+stime between 15 s and 75 s, PSS at 10, 35 and 75 s |

- `simrec.py` drives an iOS Simulator through Synara's device helper (`SIM_HELPER`, built by owl's
  `server/simHelper/build.sh`): the simulator's own frames, encoded in hardware and stamped one by one, and touches sent
  straight to its HID daemon. `simctl io recordVideo` fell to a few frames per second on a loaded Mac, and XCTest's
  synthesized events came late; with the helper all 148 flings leave on time and the recording keeps 30 to 40 frames
  per second. Recordings are re-encoded at a constant 60 frames/s (a missing frame repeats the previous one), as the
  iPhone's USB capture is, so `track.py` reads them unchanged. Android's `screenrecord` gets the same re-encoding.
- `frames.py` turns a recording into the per-frame CSV that `../screenrec.swift` writes for the iPhone (bubble colours,
  frame-to-frame change, edge energy). `launch.py` applies `../analyze_launch2.py`'s rules (50 % and 90 % of the settled
  screen's detail) from the frame where the launch leaves the home screen; with `--sim` the settled screen is the median
  frame with bubbles in the next 8 s, because a simulator launch takes longer than the 0.9 s the iPhone reading uses.
- On Android, every app is compiled ahead of time first (`cmd package compile -m speed -f`): right after `adb install`
  an app's Java/Kotlin runs in ART's interpreter for its first launches, while a phone gets it compiled (Play's cloud
  profiles, background dexopt).
- Earlier scenarios kept in the scripts (`top`, `gaps.py`, `same.py`, the XCUITest `testBurstToTop` with
  `oldestVisibleId()`): the first simulator runs, before PROTOCOL.md's robot; not used for the results.

## Run

```sh
# builds: each app's own README, for the simulator (Release, arm64) and as Android release APKs (arm64-v8a only)
(cd bench/ui && xcodegen generate && xcodebuild -project Bench.xcodeproj -scheme Bench -sdk iphonesimulator \
  -destination id=$UDID -derivedDataPath ../build-sim CODE_SIGNING_ALLOWED=NO build-for-testing)
(cd bench && swiftc -O ocr.swift -o ocr)
python3 -m venv .venv && .venv/bin/pip install numpy av
cd bench/sim
UDID=<booted simulator> ANDROID_SERIAL=emulator-5554 SIM_HELPER=<synara-device-helper> PYTHON=../../.venv/bin/python ./session.sh
```
