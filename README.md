# React Native vs Exact vs Nitro UI: the same chat app, measured on an iPhone

A WhatsApp-style chat app, built three times by an AI agent from the same spec: in **React Native (Expo)**, with **[Exact](https://github.com/expo/exact)**, and with **[Nitro UI](https://nitro-ui.com)**. Each version then got the same optimization prompt. Nitro UI was added a month later (see [Nitro UI, added later](#nitro-ui-added-later)). All three were measured on the same iPhone 17 Pro, in Release builds.

https://github.com/user-attachments/assets/b66c8bc0-32e3-4e7c-ac0a-282987cc5519

Launch in real time, then the same launch in ×6 slow motion, then a scroll by hand up to message 1. The end of React Native's scroll is sped up ×4, shown on screen. Both screens are aligned on the moment the finger leaves the icon.

## The app

- 10,000 messages (79% text, 12% photos, 9% voice notes), 30 photos, and one incoming message every second.
- A generated, deterministic French conversation: see `data/` and `data/generate.py`.
- Constraints shared by all three apps:
  - the newest bubbles are visible on the first frame;
  - all 10,000 messages stay reachable by scrolling;
  - an incoming message never copies or reprocesses the whole history;
  - the reading position stays put.

| | React Native | Exact | Nitro UI |
|---|---|---|---|
| Folder | `rn/` | `exact-app/` | `nitro-ui/` |
| Stack | Expo SDK 58, RN 0.88.1, Hermes, Legend List 3.7.2, react-native-keyboard-controller 1.22.7, Reanimated 4.7.1, expo-image | Exact (expo/exact at commit `57c86055`) | nitro-ui 0.2.1, React 19.3 |
| List | `KeyboardAwareLegendList`, a 200 to 600 row window loaded in pages | `list virtualized=true`, a 200 to 400 row window loaded in pages | Nitro UI `List`, a 200 to 900 row window loaded in pages of 300 |
| Data | rows prepared at build time (`scripts/build-rows.mjs`) | rows computed in `app.ts` | rows and text heights prepared at build time (`scripts/prepare-data.ts`, `scripts/bake-heights.sh`); heights measured natively (`Modules/TextMeasure`) when the screen width differs |
| Note | two patches (`rn/patches/`) to react-native-worklets and Reanimated: at rest, the screen ran at 120 frames/s with nothing to draw | — | one patch (`nitro-ui/patches/`): the list uses those heights before a row is shown, and keeps the reading position when rows are added or removed above it |

## Nitro UI, added later

- Built by an agent from the same build prompt as the other two, with the Nitro UI docs instead of Expo's. Like the others, it was not allowed to use Argent or the iOS Simulator for that build.
- A second prompt then let it use Argent on the iPhone to check scrolling, sending and the keyboard. The first build jumped while scrolling up: text rows were only measured once on screen. The agent added a native module that measures every text the way Nitro UI draws it, and a patch so the list uses those heights from the start.
- It then got the same optimization prompt as the other two, with its own measurements. Before that pass it loaded all 10,000 rows and measured every text at launch: 817 ms to a complete screen on a cold start, and 7% CPU at rest. The data from before the pass is in `bench/results/nitro-before-optimization/`.

## What the agent cost

These numbers cover the whole session of the agent dedicated to each app, with the claude-opus-5-5 model. All three include the build and the optimization pass. On top of that, Exact's session includes a fix for loading pages during very fast scrolls. Nitro UI's cost leaves out its check on the phone with Argent; its other rows cover the whole session.

| | React Native | Exact | Nitro UI |
|---|---|---|---|
| Cost | $13.26 | $27.34 | about $28.30¹ |
| API time | 26 min 23 s | 41 min 53 s | 46 min 21 s² |
| Lines added / removed | +710 / −65 | +296 / −97 | +467 / −42²·³ |
| Requests | 182 | 258 | 156² |

1. Build and optimization only. The whole session cost $37.68; it also holds a check on the phone with Argent (with the fix for the jumps) and an unrelated question, about $9.30 together. That share is estimated from the token counts of each part of the transcript.
2. Whole session, as Claude Code's cost screen reports it.
3. The count did not move after the build, although the optimization pass changed the app a lot: that pass edited files mostly through shell commands and scripts, which this counter does not seem to see.

## Results

Every measurement was taken on one iPhone 17 Pro, with Release builds. Nitro UI was measured a month after the other two, with the same scripts. Its cold start comes from a recording right after a phone reboot, like the other two. Its hand scroll in the video comes from a second recording, after the app was closed but without a reboot, because the first scroll was clumsy; both runs are in `bench/results/` (`hand-nitro-cold.csv`, `hand-nitro-2.csv`).

| Measure | React Native | Exact | Nitro UI | Sample |
|---|---|---|---|---|
| Installed size (.app) | 54 MB | 37 MB | **25 MB** | — |
| Cold start, messages visible¹ | 250 ms | 150 ms | **110 ms** | 1 launch per app |
| Cold start, screen complete¹ | 283 ms | 200 ms | **175 ms** | 1 launch per app |
| During iOS's launch animation | white screen | messages already shown | messages already shown | — |
| Warm launch, first frame² | 215 ms | 228 ms | **158 ms** | 20 launches per app, std dev < 3% |
| Warm launch, messages visible³ (median) | 325 ms | 283 ms | **225 ms** | 10 launches per app |
| Warm launch, screen complete³ (median) | 338 ms | 392 ms | **321 ms** | 10 launches per app |
| Hand scroll to message 1⁶ (from the first gesture) | 44.0 s | 15.5 s | **7.9 s** (9.3 s on a first run) | 1 run per app; Nitro UI: 2 |
| Robot scroll to message 1⁴ | reached 1 time out of 3 | **reached 3 times out of 3** (92–97 s) | reached 0 times out of 3 | 3 runs per app |
| Frames with a gap in the list, robot scroll⁵ | 0.4–0.9% | **0–0.1%** | 0.4–0.5% | 2 to 3 runs |
| Frames with a gap in the list, hand scroll⁵ | 2.0% | 0.5% | 0.2–1.2% | 1 run per app; Nitro UI: 2 |
| Idle CPU (60 s, 1 message/s) | 2.8–3.0% | 2.9% | **1.4–1.5%** | 2, 1 and 2 runs |
| Idle memory (physical footprint) | 53 → 62 MB, rising | **20 → 23 MB** | 57 → 62 MB | 2, 1 and 2 runs |

— : not measured.

1. From the moment the finger leaves the icon, read from the screen recording: each app's first launch after a phone reboot.
2. `XCTApplicationLaunchMetric`, Apple's launch metric in XCTest.
3. From the start of iOS's launch animation, read from the screen recording.
4. Bursts of gestures synthesized by XCTest: about 8 flings per second at 8,000 pt/s, capped at 800 flings, about 97 s.
5. Frames, taken while the list is moving, where the message area holds almost no bubble.
6. Up to the first frame that shows message 1. Once at the top, the finger kept flinging and the list bounced; that part is not counted. (Measured up to the end of the bounces, the earlier figures were 44.7 s and 18.3 s.) React Native's time is read from the ×4 part of the video, so it is accurate to about ±0.3 s.

### What the numbers say

- **Memory**: Exact uses almost 3 times less than the other two, and its memory doesn't climb at rest.
- **Launch**: Exact shows its messages during iOS's launch animation, while React Native shows a white screen, then the messages. On a warm launch, React Native's first frame comes 13 ms earlier and its screen is complete about 50 ms earlier. Exact's edge is showing content during the animation, not being faster everywhere.
- **Very fast scrolling**: Exact goes back through the 10,000 messages faster and with fewer gaps. React Native stays smooth, but travels less per fling.
- **Idle CPU**: Nitro UI uses half as much as the other two. React Native gets to 3% thanks to the two patches in `rn/patches/`; without them, it sat at 7%, as did Nitro UI before its optimization pass.
- **Nitro UI**: the smallest app, the fastest launch, cold and warm, and the fastest hand scroll, with its messages already shown during iOS's launch animation, like Exact. Its optimization pass bought that by loading in pages: the robot no longer reaches message 1 within its 800 flings, which the unoptimized version did twice out of two.

### Limits

- **No hitch count**: Instruments kept losing its link to the phone during React Native's scrolls, so no comparison is published.
- Cold start and the hand scroll rest on **a single run per app**.
- Nitro UI was measured a month after the other two. Before its optimization pass, two hand-scroll runs of the same build took 6.8 s and 11.0 s: the finger's speed weighs a lot on that measure.
- The screen recording comes over USB at 60 frames/s at most, so every time read from it is accurate to about ±17 ms. During the robot's bursts, that stream drops to 16–30 frames/s, for every app.
- The phone also has other apps installed. Measurements were taken with Do Not Disturb on and the phone plugged in.

## Method and tools (`bench/`)

- `screenrec.swift`: records the screen of the iPhone plugged in over USB (the same source QuickTime uses) and writes, for every frame, its timestamp, the share of visible bubbles and the change from the previous frame.
- `analyze_launch2.py`: launch times read from the recording. It finds the start of the launch animation, then the moment the messages' edges (text, bubble outlines) reach 50% and then 90% of those of the final screen. This also counts messages that are still fading in during iOS's animation.
- `ui/`: an XCUITest project (generate it with `xcodegen`) that drives the three apps identically, by their bundle ID (`TEST_RUNNER_BENCH_APP=rn|exact|nitro`).
  - Flings are sent as one synthesized event, so they follow each other without a pause.
  - XCTest's wait-for-idle is turned off, because a chat that receives a message every second is never idle.
- `warm.sh`: warm launches. `top.sh`: robot scroll to the top. `idle.sh` + `idle.py`: idle under Instruments.
- `make_video.py`: builds the side-by-side video from two hand-scroll recordings.
- `make_video3.py`: builds the three-app video from `linkedin.mp4` and Nitro UI's hand-scroll recording.
- `screenrec` can be stopped early with Ctrl-C: it still finishes the video file.
- `results/`: the raw data of each recording, one line per frame.

## Reproduce

```sh
git clone https://github.com/magrinj/rn-vs-exact-chat && cd rn-vs-exact-chat
git clone https://github.com/expo/exact exact && git -C exact checkout 57c86055   # the framework, expected at ../exact by exact-app

# React Native
cd rn && npm install && node scripts/build-rows.mjs && npx expo prebuild -p ios
xcodebuild -workspace ios/Chat.xcworkspace -scheme Chat -configuration Release -destination generic/platform=iOS -allowProvisioningUpdates
xcrun devicectl device install app --device $DEVICE ios/build/.../Release-iphoneos/Chat.app

# Exact
cd ../exact-app && bun exact.mjs ios --release --device --phone $DEVICE

# Nitro UI (set your signing team in ios/NitroUI.xcodeproj first)
cd ../nitro-ui && bun install && DEVICE=$DEVICE scripts/device.sh

# Measurements
cd ../bench && swiftc -O screenrec.swift -o screenrec
(cd ui && DEVELOPMENT_TEAM=<your team> xcodegen generate && xcodebuild -project Bench.xcodeproj -scheme Bench -destination id=$DEVICE -allowProvisioningUpdates build-for-testing)
DEVICE=<udid> ./warm.sh
```

Before measuring, on the iPhone: Auto-Lock set to Never, Do Not Disturb on, and only one Instruments or XCUITest session at a time.
