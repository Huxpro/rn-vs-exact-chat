# Simulator and emulator runs (`bench/sim/`)

The measurements in the main README come from one iPhone 17 Pro over USB. These scripts run the same scenarios on an
**iOS Simulator** and an **Android emulator**, so that the Lynx version (`../../lynx/`) can be compared with the React
Native one on both platforms, on machines without a phone plugged in.

Simulator and emulator numbers are **not comparable with the iPhone numbers** and should only be read side by side,
app against app, from the same run:

- the apps run on the Mac's CPU (Apple silicon, arm64), with the simulator's own launch overhead (about 2.3 s of black
  screen before any app code shows, every launch);
- the Android emulator forwards its GPU calls to the Mac's GPU (`hw.gpu.mode=host`): frame times are not a phone's;
- the Mac these ran on is shared with other jobs, so each scenario alternates the apps and repeats.

## What each script does

| Scenario | iOS Simulator (`ios.sh`) | Android emulator (`android.sh`) |
|---|---|---|
| Launch, first frame | `testLaunchFirstFrame` (XCTest's launch metric), 10 launches | `am start -W` after `force-stop`, `TotalTime`, 10 launches |
| Launch, messages visible / screen complete | `testLaunchForVideo` (5 launches) recorded with `simctl io recordVideo` | 5 launches from the home screen recorded with `screenrecord` |
| Robot scroll to message 1 | `testBurstToTop`: bursts of 40 flings at 8,000 pt/s, one every 0.25 s, up to 800; prints the oldest message reached | bursts of 40 `input swipe` (55 % of the screen in 30 ms), up to 800 |
| Smoothness while scrolling | not measured (see below) | `dumpsys gfxinfo` over the robot scroll: janky frames, frame-time percentiles |
| Idle, 1 message/s | CPU time between 15 s and 75 s (`ps`), `footprint` at 10, 35, 75 s | `/proc/<pid>/stat` utime+stime between 15 s and 75 s, PSS at 10, 35, 75 s |

- `frames.py` turns a recording into the per-frame CSV that `screenrec.swift` writes for the iPhone (bubble colours,
  frame-to-frame change, edge energy), after resampling the variable-frame-rate video to 60 frames/s.
- `launch.py` applies `../analyze_launch2.py`'s rules (50 % and 90 % of the settled screen's edges). With `--sim`, the
  settled screen is the most detailed frame with bubbles in the next 8 s, because a simulator launch can take longer than
  the 0.9 s the iPhone analysis assumes.
- `gaps.py`: among frames where the screen moves, the share whose transcript band holds almost no bubble (< 3 % of
  pixels in either bubble colour). **Not used for the results**: on a loaded Mac, `simctl io recordVideo` and
  `screenrecord` deliver a few frames per second while the list flies, far too few to count gap frames. XCTest's
  scrolling hitch metric is device-only (the simulator only reports the scroll's duration), so the iOS Simulator runs
  have no smoothness figure.
- Message 1: the XCUITest's check (three phrases on screen) also fires elsewhere in the conversation, because the
  generated phrases repeat and an app may keep off-screen rows in its accessibility tree. With `STRICT_TOP` (set by
  `ios.sh`) it also needs the on-screen order to be messages 1, 2, 3. `oldestVisibleId()` reads that order from one
  snapshot of the accessibility tree and matches three consecutive texts against `data/messages.json`.
- On Android, both apps are compiled ahead of time first (`cmd package compile -m speed -f`): right after `adb install`
  an app's Java/Kotlin runs in ART's interpreter for its first launches, while a phone gets it compiled (Play's cloud
  profiles, background dexopt). Without it the Lynx host's Java UI code dominated its launch.
- On Android, "message 1 reached" can't be read from the accessibility tree: `uiautomator` waits for an idle app, and a
  chat with a message every second never is (the same reason `../ui` turns XCTest's wait off). `android.sh` sends one
  more upward fling instead and checks that the transcript did not move (`same.py`).
- In the iOS Simulator, XCTest's synthesized-event completion fires before the gesture has played; `testBurstToTop`
  now waits out the burst's duration, so bursts don't pile up (on a device the completion already comes at the end).

## Run

```sh
# build: rn/ (README), lynx/ (lynx/README.md), for the simulator and as Android release APKs (arm64-v8a only)
(cd rn && npx expo prebuild -p android && cd android && ./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a)
(cd bench/ui && xcodegen generate && xcodebuild -project Bench.xcodeproj -scheme Bench -sdk iphonesimulator \
  -destination id=$UDID -derivedDataPath ../build-sim CODE_SIGNING_ALLOWED=NO build-for-testing)
python3 -m venv .venv && .venv/bin/pip install numpy
cd bench/sim
UDID=<booted simulator> PYTHON=../../.venv/bin/python ./ios.sh launch rn lynx      # then: top, idle
ANDROID_SERIAL=emulator-5554 PYTHON=../../.venv/bin/python ./android.sh launch rn lynx
```
