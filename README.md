# React Native vs Exact vs Nitro UI: the same chat app, measured on an iPhone

A WhatsApp-style chat app, built three times by an AI agent from the same spec: in **React Native (Expo)**, with **[Exact](https://github.com/expo/exact)**, and with **[Nitro UI](https://nitro-ui.com)**. The numbers below come from one session on one iPhone 17 Pro, on 7 December 2026, with the three apps on the versions of 4 December and under the same rules.

This compares three apps that an agent wrote. It does not say what each framework can do at its best. The apps were built from the same spec, each was then tuned from its own measurements, and the three were finally brought under the same rules by one identical prompt (see [how they were built](#how-the-three-apps-were-built)). Anyone who knows one of the frameworks better is welcome to send a pull request for its app: it will be measured the same way.

- [`PROTOCOL.md`](PROTOCOL.md): what was measured and how.
- [`PROMPT.md`](PROMPT.md): the prompt the three apps received before this session, word for word.
- [`bench/results/2026-12-07/`](bench/results/2026-12-07/): every run, the log of the session, and the data of its film, one line per frame.

> **This fork** adds a fourth app, in **[Lynx](https://lynxjs.org)** (`lynx/`), and measures the four apps on an **iOS Simulator** and an **Android emulator** with the same scenarios, the robot of `PROTOCOL.md` included: see [Four apps on simulators](#four-apps-on-simulators-this-fork). Those numbers come from a Mac, not a phone, and are not comparable with the iPhone tables below.

Two seconds of the robot scroll, the three apps side by side, at real speed and then 4 times slower:

https://github.com/user-attachments/assets/62d4bdee-7af5-489a-a72e-745c33aba614

> **These results replace the first ones.** The numbers published here on 2 December had real problems:
>
> - Nitro UI was measured three weeks after the other two, on a newer iOS, and the other two were not on current versions.
> - The Nitro UI app carried text heights precomputed for the test phone's screen width. That should not have been part of the comparison.
> - Each app prepared part of the conversation at build time, in its own way.
> - The scroll comparison rested on one scroll by hand per app.
>
> They stay in the history of this file ([`af60051`](https://github.com/magrinj/rn-vs-exact-chat/blob/af60051/README.md)). Beto Moedano re-ran that first version on his own, on an iPhone Duo and a Pixel 8a ([results](https://github.com/betomoedano/rn-vs-exact-chat/tree/duo-and-pixel-8a-runs), [video](https://www.youtube.com/watch?v=ZoVVEPBopmA)).

## Results

One iPhone 17 Pro, iOS 27.2.1, Release builds, one session. Each cell is the median, with the lowest and highest run in brackets.

| Measure | React Native | Exact | Nitro UI | Runs per app |
|---|---|---|---|---|
| App size (`.app`, on disk)⁸ | 47.4 MB | 29.8 MB | 26.0 MB | — |
| App size without the conversation⁸ | 44.4 MB | 23.9 MB | 24.5 MB | — |
| Warm launch, first frame¹ | 119 ms (117–122), a white frame | 130 ms (127–140) | 145 ms (142–151) | 20 |
| Launch from a tap on the icon, transcript at half its final detail² | 317 ms (300–384) | 284 ms (266–334) | 284 ms (266–300) | 12 |
| First launch after a reboot, same reading²·³ | 450 ms | 367 ms | 417 ms | 1 |
| CPU at rest, share of one core⁴ | 2.7% | 3.8–4.0% | 1.3% | 2, 2 and 1 |
| Memory at rest, 65 s after launch⁴ | 68 MB, still rising | 27–28 MB | 61 MB | 2, 2 and 1 |
| Robot scroll, time to message 1⁵ | 17.1 s (14.0–21.5) | 13.1 s (12.8–20.0) | 11.1 s (6.6–12.6) | 5 |
| Robot scroll, stops per pass⁵·⁶ | 5 (2–9) | 1 (1–8) | none | 5 |
| Robot scroll, time stopped per pass⁵·⁶ | 5.4 s (2.0–9.0) | 1.1 s (0.9–8.1) | none | 5 |
| Robot scroll, frames with readable messages⁵ | 58% (45–67) | 98% (97–98) | 98% (97–99) | 5 |
| Robot scroll, conversation gone by between readable frames⁵ | 84% (78–91) | 6% (4–6) | 2% (1–4), jumps not counted⁷ | 5 |
| Robot scroll, passes with a jump⁵·⁷ | none seen | none seen | 3 of 5 | 5 |

1. `XCTApplicationLaunchMetric`: from the launch request to the app's first frame, as iOS reports it. React Native's first frame is still white, so this row does not rank it.
2. Read from one film of the screen. Every launch is a tap on the app's icon, sent through Xcode's Device Hub, and the clock starts on the frame where the icon darkens under the finger. The touch lasts about 0.12 s, and iOS's opening animation starts about 0.17 s after that frame. The number is the first frame where the transcript has half the detail (text, bubble outlines) of the settled screen. **It does not mean the same thing for the three apps, and it does not rank them.** React Native's window is white while iOS opens it, apart from the header and the input bar, and its messages appear in one step. Exact's and Nitro UI's messages are in the window from its first frames and fade in with iOS's animation: their 284 ms is a moment of that animation, the same at every launch, and says only that they were ready before it. With another share of the detail the order changes: at 30%, 317, 250 and 250 ms; at 70%, 317 ms for the three; at 90%, 334, 368 and 384 ms. Each time is good to about ±17 ms.
3. Each app's first launch since the phone was restarted, about 15 minutes earlier, in the order Nitro UI, Exact, React Native. The first one launched also pays for what the system loads for the first time. One launch per app: this row does not rank the apps.
4. Instruments (Activity Monitor), at the newest message while one message arrives every second. CPU is averaged over the last 50 seconds of a 65-second run. React Native's memory is still rising when the run ends (57, 59–60, then 68 MB at 10, 35 and 65 s). Nine runs were planned and five were recorded (see the limits).
5. A robot sends every app the same gestures through Xcode's Device Hub: one upward fling of 500 pt at about 8,000 pt/s every 0.17 s, about six per second, for 25 seconds. Each pass is followed frame by frame on the film. A frame is readable when its messages can be identified by their text and clock time; the list is blank or half drawn on the others. A jump is two frames in a row, both readable, that are far apart in the conversation; it can only be seen where the list is readable, which for React Native is a small part of the conversation.
6. A stop is 0.4 s or more during which the list advances by less than 150 messages per second while the gestures go on (the first second of the scroll is left out). Exact's stops fall where its window of loaded messages ends, most of them just above a multiple of 200, its page size. Several of React Native's come back at the same messages from one pass to another. Both look like a list waiting for its next page; that cause was not instrumented. Without their stops, React Native and Exact take 11.7 to 12.5 s, which is what Nitro UI takes in the two passes where it does not jump (12.0 and 12.6 s).
7. Nitro UI's list jumped in three of its five passes: by 3,519 and by 5,275 messages from one frame to the next, less than half a second after the scroll started, and once through about 570 messages in less than a tenth of a second. In the two large jumps, 35% and 53% of the conversation was never on screen, which the row above does not count. Its two shortest times to message 1 (8.4 s and 6.6 s) are those two passes. The cause is not known: it can be the app's paging, the patch of Nitro UI's renderer, or the list itself. The three jumps are in [a 14-second clip](bench/results/2026-12-07/nitro-jumps.mp4), at real speed and then 8 times slower.
8. Sizes are what the bundle takes on disk. It holds the conversation's text: once as a 1.5 MB file in Nitro UI, once as a 3.0 MB string in React Native's JavaScript bundle, twice as a 3.0 MB string in Exact.

### What the numbers say

- **Size**: React Native's bundle is the largest. Exact's and Nitro UI's are within 1 MB of each other once the conversation's own text is set aside.
- **Launch**: the film cannot rank the three. Exact and Nitro UI have their messages in the window while iOS is still opening it, so they were ready before the animation let anyone see. React Native's window is white during that animation, then its messages appear, 317 ms after the finger touched the icon. At that moment Exact's and Nitro UI's transcripts are at about 70% of their final detail. The three median launches are [side by side in a clip](bench/results/2026-12-07/launch-side-by-side.mp4), 8 times slower. iOS's own first-frame metric puts the three within 26 ms of each other.
- **At rest**: Nitro UI uses the least CPU and Exact the most. Exact uses the least memory and React Native the most. These rows rest on one or two runs per app.
- **Very fast scrolling**: at six flings per second none of the three lists keeps up, each in its own way.
  - React Native's list is blank or half drawn on four frames out of ten, and it stops five times per pass, for 5.4 s in all.
  - Exact's list stays readable. It stops once in three of its passes, and four and eight times in the two others.
  - Nitro UI's list stays readable and never stops, but it jumps in three passes out of five, twice over a third to a half of the conversation.

  Two seconds of the three median passes are [side by side in a clip](bench/results/2026-12-07/scroll-side-by-side.mp4). The time to message 1 does not rank the apps: it is made of the stops and of the jumps. Without them, the three take about 12 s.

The three median launches side by side, 8 times slower:

https://github.com/user-attachments/assets/4f6abaa7-4120-45e6-bb51-00cedb23cacd

Nitro UI's three jumps, each at real speed and then 8 times slower:

https://github.com/user-attachments/assets/bd333fba-56f5-4208-868f-f5d894304cc9

### Limits

- One phone, one iOS version, one session.
- The versions are those of 4 December. Legend List 3.9.3 and Nitro UI 0.4.0 came out on 6 December, React Native 0.88.2 on 7 December, and none of them is measured. Reanimated 4.8.1 came out on the morning of 4 December; the app has 4.8.0.
- The three apps were written by an agent, not by someone who knows each framework in depth. They did not get the same instructions all along: after the same build spec, each was tuned from its own measurements, and Exact's agent alone was asked, in November, to fix page loading during very fast scrolls, which is what the scroll test stresses.
- The scroll is an extreme one: about six flings per second for 25 seconds. Nothing here says how the three lists behave at an ordinary pace.
- The launch read from the film cannot separate Exact from Nitro UI, and what it gives for them is a moment of iOS's animation (see note 2).
- The stop measure was added after the session, when the passes were read. Its two thresholds (0.4 s, 150 messages per second) were chosen then.
- The film has 53 to 54 frames per second during the scrolls, against 58 at rest: about one frame in ten is not captured, for the three apps alike. A jump is seen between two captured frames, which can be up to 50 ms apart.
- The robot goes through Xcode's Device Hub. Two of the 41 launch taps never reached the phone and were sent again 8 s later; the two launches that followed are among React Native's three slowest (366 ms).
- At rest, only five of the nine planned runs were recorded: after them, Instruments stopped returning from its recordings, and the cause was not found.
- Exact's first frame comes at 130 ms here. The same app gave 120 ms three days earlier, in the rehearsal session of 4 December, where the two other apps were within 2 ms of their numbers here. This is not explained.
- The Nitro UI app runs on a patched renderer, and has a native module of its own to measure text (see the protocol). Its jumps may come from that patch.
- When jumps follow one another frame after frame, the tracker counts the first only.
- No hitch count.
- What the agent cost was not measured again. Android and other iPhones are not covered; Beto Moedano's run of the first version covers an iPhone Duo and a Pixel 8a.

## Four apps on simulators (this fork)

A fourth app, **Lynx** (`lynx/`: Lynx SDK 4.2.0, PrimJS 4.2.1, ReactLynx 0.129.5), built from the React Native one, under the rules of [`PROMPT.md`](PROMPT.md), and the four apps measured on an **iPhone 18 Pro Simulator (iOS 27.2)** and an **Android 17 emulator (API 37, arm64, 1080×2424)** on one Mac (Apple M1 Pro), on 17 December 2026, in Release builds. The other three are this repository's apps at `b29451a`, Exact at `expo/exact@8e02f1191`; Nitro UI and Exact were also built for Android here (see below). Method, scripts and limits: [`bench/sim/README.md`](bench/sim/README.md); every run: [`bench/results/sim/`](bench/results/sim/). A one-minute video of the session, the four apps side by side: [`bench/results/sim/four-apps.mp4`](bench/results/sim/four-apps.mp4).

**These are a Mac's numbers.** The apps run on the Mac's CPU; the Mac was shared with other jobs and its load is in the logs. Read the apps against each other, never against the iPhone tables.

### iOS Simulator

| Measure | React Native | Exact | Nitro UI | Lynx | Runs per app |
|---|---|---|---|---|---|
| App size (`.app` for a device, on disk) | 47.8 MB | 30.5 MB | 26.6 MB | **26.1 MB** | — |
| Launch, messages visible¹ ² (median) | 2.38 s, 2.43 s | **583 ms, 592 ms** | 600 ms, 617 ms | 675 ms, 675 ms | 2 series of 4 |
| Robot scroll, message 1 reached³ | 0 of 3 (oldest shown: 1,289 to 1,960) | 0 of 3 (440 to 876) | **3 of 3** (22.8–23.9 s) | **3 of 3** (22.7–23.8 s) | 3 |
| Robot scroll, stops per pass³ | 5–6 (9.3–10.2 s) | 4 (6.0–6.6 s) | 0–2 (up to 1.5 s) | **0–1 (up to 0.9 s)** | 3 |
| Robot scroll, frames with readable messages³ | 57–63% | 95–97% | **98%** | 97–98% | 3 |
| Robot scroll, conversation gone by between readable frames³ | 88–91% | 6–10% | **2–4%** | 3–5% | 3 |
| Robot scroll, jumps³ | none | none | none | none | 3 |
| CPU at rest⁴ | 2.3–2.4% | 2.1–2.3% | **0.8–0.9%** | 2.8–3.1% | 2 |
| Memory at rest⁴ (10 → 75 s) | 61 → 73 MB, rising | **29 → 29–32 MB** | 63 → 64 MB | 57 → 58–60 MB | 2 |

### Android emulator

| Measure | React Native | Exact | Nitro UI | Lynx | Runs per app |
|---|---|---|---|---|---|
| APK size (arm64-v8a only) | **35.7 MB** | 40.2 MB | 36.1 MB | 44.7 MB | — |
| Launch, first frame⁵ (median) | **144 ms**, a blank splash⁶ | 193–198 ms | 311–313 ms | 280–306 ms | 2 series of 10 |
| Launch, messages visible² (median) | 433 ms⁶ | **267–317 ms** | 500–550 ms | 467–633 ms | 2 series of 5 |
| Launch, screen complete² (median) | 450 ms⁶ | **267–317 ms** | 633–683 ms | 583–750 ms | 2 series of 5 |
| Robot scroll, oldest message shown after 25 s⁷ | 8,503–8,649 | **7,738**–8,047 | 8,041–8,162 | 7,844–8,209 | 3 |
| Robot scroll, frames with readable messages³ | 89–92% | **97–99%** | 96–98% | 97–98% | 3 |
| Robot scroll, conversation gone by between readable frames³ | 10–15% | **1–2%** | 2–5% | 3–4% | 3 |
| Robot scroll, jumps³ | none | 1 pass (205 and 415 messages) | none | none | 3 |
| Robot scroll, janky frames (`dumpsys gfxinfo`) | **4.6–5.9%** | 7.1–13.1% | 9.0–15.2% | 3.7–13.7% | 3 |
| Robot scroll, frame time p90 / p99 | 19–25 / 31–42 ms | 17–25 / 22–150 ms | 21–32 / 31–65 ms | 17–31 / 29–85 ms | 3 |
| CPU at rest⁴ | 11.8–12.0% | 0.5–0.6%⁸ | 6.3–6.4% | **5.4–7.2%** | 2 |
| Memory at rest⁴ (PSS, 10 → 75 s) | 97–107 → 116 MB | 75–77 MB⁸ | 89 → 97–98 MB | 95 → 105–106 MB | 2 |

1. With the simulator's accessibility off, as on a phone without VoiceOver (`bench/sim/ios.sh` turns it off; `simctl launch` from the home screen; the second series starts from a fresh install, so its first launch is the first open, and it is no slower). With accessibility on, every app loads the accessibility runtime at launch, about 1.5 s more for each app (an empty SwiftUI app: 2.06 s to its first frame instead of under 0.5 s); that is where the 2.5–4 s of the first readings of 17 December came from. A fresh Softoy simulator has it off; any accessibility query (the device helper's `describe-ui`, like `idb ui describe-all` or AXe) turns it on and it stays on. React Native's extra 1.8 s is almost all before `main()`: 1.80–1.91 s from the process start to its first log line, against 0.28 s for Nitro UI. It is the only one of the four with dynamic frameworks (15, 29 MB: React, hermesvm, Expo modules, SDWebImage), and the simulator's dyld spends that time loading them. On the iPhone the same app launches 33 ms behind the others (see above), so this is the simulator's, not React Native's. All rounds: `bench/results/sim/launch-ax.txt`. The robot and at-rest rows were measured with accessibility on.
2. From a recording of launches from the home screen (`bench/sim/launch.py`, the rules of `analyze_launch2.py`): the first frame with half (visible) or 90% (complete) of the settled screen's detail, from the frame where the launch leaves the home screen.
3. `PROTOCOL.md`'s robot (one fling of 500 pt in 62 ms every 0.17 s for 25 s, from the newest message), followed by `bench/track.py` on the recording. In the iOS Simulator the flings and the recording go through the simulator's own HID and frame buffer (`bench/sim/simrec.py`).
4. 60 s at the newest message, one incoming message per second. iOS: CPU time of the process, `footprint`. Android: `/proc/<pid>/stat`, `dumpsys meminfo`.
5. `am start -W` after `force-stop` (`TotalTime`), every app compiled ahead of time first.
6. First series only: the second ran while the Mac's load jumped (React Native's first frame went to 800 ms); it is in the log.
7. The emulator's robot (`input swipe` at the same pace) moves every list far less than the iOS one: no app gets near message 1, and every pass stays under `track.py`'s 150 messages per second, so its stops measure nothing here. The oldest message shown says how far each list went.
8. On Android, the Exact app never shows the incoming messages (its iOS build does): its numbers at rest are not those of a chat receiving one message per second.

### How Lynx got there

The Lynx app was built from the React Native one, file by file (`lynx/README.md`), then tuned in two passes, each change from a measurement:

- First pass: an estimated height for every row; the main thread, which draws the first frame (Lynx's Instant First-Frame Rendering), gets only the newest rows; 50 rows in the first frame instead of 200, because Lynx's first frame builds every row of the window on the UI thread (200 rows took about 120 ms more than 50 on the emulator); older pages asked for well before the edge.
- Second pass, after the December rules: `data/messages.json` ships as a file that the host reads and hands to both threads, which parse only the newest 52 messages at launch and the rest when it is first needed (the bundle went from 4.6 MB to 126 KB, and the app's memory at rest from 80 to 58 MB in the Simulator, from 125–140 to 105 MB on the emulator); no `<list-item>` element reused across renders, which leaked native memory on Android (below); older pages only once the launch jump to the newest message is done.
- **A ReactLynx issue found on the way:** handing ReactLynx the same `<list-item>` element object again on a later render (a cache of elements per row) made every list update keep native memory on Android, about 0.3 MB per update with 250 rows, with no plateau. Building the elements on every render keeps it flat. A minimal repro is in [`lynx/repro/`](lynx/repro/).
- React Native, Exact and Nitro UI were not changed, apart from what Android needed: an `android.package` for React Native, the Android platform in Exact's `app.json`, and an Android implementation of Nitro UI's `TextMeasure` module (the same `TextView` setup as Nitro UI's own labels).

### What the numbers say

- **Fast scrolling in the iOS Simulator** gives the same picture as the iPhone: React Native's list is blank in most frames while it flies and stops at its pages, Exact stops at its pages, Nitro UI goes through. **Lynx goes through as Nitro UI does**: message 1 in all three passes, no stop over a second, 97–98% of frames readable.
- **Launch**: in the Simulator the four apps are within the noise of each other, React Native last. On the emulator Exact shows its messages first; Lynx and Nitro UI come about 0.2 s later, React Native in between.
- **At rest**, Nitro UI uses the least CPU on iOS and Exact the least memory. In the Simulator Lynx uses a little more CPU than React Native and Exact (2.8–3.1%) and less memory than React Native and Nitro UI; on the emulator about half of React Native's CPU, close to Nitro UI, with a little more memory than Nitro UI.
- **Size**: Lynx's iOS app is the smallest by a little; its APK is the largest (the `<textarea>` element comes with Lynx's XElement package and its graphics libraries).

### Limits

- A simulator and an emulator on a shared Mac, not phones; a launch series that ran while the Mac's load jumped is left out where noted.
- The Android robot does not reproduce the iPhone's fling speed (note 7), and Exact's Android build does not receive messages (note 8).
- Lynx was tuned in two passes by the agent that built it; the other three apps had one pass each, by their own agents, before the December rules.

## The app

- 10,000 messages (79% text, 12% photos, 9% voice notes), 30 photos, and one incoming message every second.
- A generated, deterministic French conversation: see `data/` and `data/generate.py`.
- The three apps ship `messages.json` unchanged and parse it on the phone. Nothing computed from the messages is produced at build time.
- Constraints shared by the three apps:
  - the app opens on the newest messages;
  - all 10,000 messages stay reachable by scrolling;
  - an incoming message never copies or reprocesses the whole history;
  - the reading position stays put.

| | React Native | Exact | Nitro UI |
|---|---|---|---|
| Folder | `rn/` | `exact-app/` | `nitro-ui/` |
| Stack | Expo SDK 58.1.1, RN 0.88.1, Hermes, Legend List 3.9.2, react-native-keyboard-controller 1.22.7, Reanimated 4.8.0, worklets 0.14.1, expo-image | Exact (expo/exact at commit `8e02f1191`) | nitro-ui 0.3.0, React 19.3 |
| List | `KeyboardAwareLegendList`, a 200 to 600 row window loaded in pages of 200 | `list virtualized=true`, a 200 to 400 message window moved in steps of 200 | Nitro UI `List`, a 200 to 900 row window loaded in pages of 300 |
| Row heights | given by the app for rows without text, measured by the list for the others | measured by the list | text measured by the app with a native call when a page loads (`Modules/TextMeasure`), then given to the list |
| Patch | none | none | one (`nitro-ui/patches/`): the list uses each row's height before the row is shown, keeps the reading position when rows are added above, and does not pin itself to the bottom while a finger is on it |

## How the three apps were built

1. **Build.** React Native and Exact were built in November and Nitro UI three weeks later, by an agent working from the same build prompt, each with its own framework's documentation.
2. **Optimization pass.** Each app then got a prompt with the same constraints and a list of fixes written from its own measurements. Nitro UI's pass is the one that precomputed text heights for the test phone.
3. **Same rules for the three, 4 December.** Versions were brought up to date (see the protocol for which ones) and the three apps received one identical prompt ([`PROMPT.md`](PROMPT.md)): messages are data read on the phone, nothing is computed from them at build time, the conversation and the incoming messages are the same everywhere, and the next page is requested at least 5 screens ahead. What each app changed is in the commit that added this prompt, and summed up in the protocol.

## What the agent cost

These numbers are from the first build of each app (steps 1 and 2 above), with the claude-opus-5-5 model. They were not measured again in December. They cover the whole session of the agent dedicated to each app. Exact's session includes a fix for loading pages during very fast scrolls. Nitro UI's cost leaves out its check on the phone with Argent; its other rows cover the whole session.

| | React Native | Exact | Nitro UI |
|---|---|---|---|
| Cost | $13.26 | $27.34 | about $28.30¹ |
| API time | 26 min 23 s | 41 min 53 s | 46 min 21 s² |
| Lines added / removed | +710 / −65 | +296 / −97 | +467 / −42²·³ |
| Requests | 182 | 258 | 156² |

1. Build and optimization only. The whole session cost $37.68; it also holds a check on the phone with Argent and an unrelated question, about $9.30 together. That share is estimated from the token counts of each part of the transcript.
2. Whole session, as Claude Code's cost screen reports it.
3. The count did not move after the build, although the optimization pass changed the app a lot: that pass edited files mostly through shell commands and scripts, which this counter does not seem to see.

## Method and tools (`bench/`)

- `session.sh`: the session. `film` makes one recording of the screen while it taps the icons and runs the robot through Device Hub, and logs every action; `rest` runs what needs no picture (Apple's launch metric, then the apps at rest).
- `screenrec.swift`: records the screen of the iPhone plugged in over USB (the same source QuickTime uses) and writes, for every frame, its timestamp, the share of visible bubbles and the change from the previous frame.
- `hubtap.swift`, `hubflick.swift`: one tap, and the robot's stream of flings, sent as mouse events to the Device Hub window. `hub.sh` runs one robot pass on a recording of its own.
- `session.py`: cuts the film from the log. It reads the launch times (the frame where the icon darkens, then the moment the messages' edges reach 50% and 90% of those of the settled screen) and runs `track.py` on each scroll.
- `track.py` (with `ocr.swift`): follows a scroll frame by frame. It reads the text of each frame and matches it to the conversation.
- `summary.py`: the tables of `results/2026-12-07/README.md`, from the files of the session.
- `incoming.py`: checks on a recording that an app receives the incoming messages the file prescribes, in order.
- `ui/`: an XCUITest project (generate it with `xcodegen`), used here for Apple's launch metric (`warm.sh`). It drives the three apps by their bundle ID (`TEST_RUNNER_BENCH_APP=rn|exact|nitro`).
- `idle.sh` + `idle.py`: CPU and memory at rest under Instruments.
- `make_video.py`: a comparison video cut from the film, with each app's median launch and median scroll.
- `clips.py`: the three clips of the results folder, cut from the film (every jump, the median launches side by side, two seconds of the median scrolls side by side).
- `results/2026-12-07/`: every run of the session. `results/2026-12-04/` is the rehearsal session (see the protocol); `cold.sh`, `robot.sh` and `analyze_launch2.py` are the scripts it used. The files directly in `results/` belong to the first version.

## Reproduce

```sh
git clone https://github.com/magrinj/rn-vs-exact-chat && cd rn-vs-exact-chat
git clone https://github.com/expo/exact exact && git -C exact checkout 8e02f1191   # the framework, expected at ../exact by exact-app

# React Native
cd rn && npm install && node scripts/build-rows.mjs && npx expo prebuild -p ios   # build-rows needs rsvg-convert (brew install librsvg)
xcodebuild -workspace ios/Chat.xcworkspace -scheme Chat -configuration Release -destination generic/platform=iOS -derivedDataPath ios/build -allowProvisioningUpdates
xcrun devicectl device install app --device $DEVICE ios/build/Build/Products/Release-iphoneos/Chat.app

# Exact
cd ../exact-app && bun exact.mjs ios --release --device --phone $DEVICE

# Nitro UI (set your signing team in ios/NitroUI.xcodeproj first)
cd ../nitro-ui && bun install && DEVICE=$DEVICE scripts/device.sh

# Tools
cd ../bench && for t in screenrec ocr hubtap hubflick; do swiftc -O $t.swift -o $t; done
(cd ui && DEVELOPMENT_TEAM=<your team> xcodegen generate && xcodebuild -project Bench.xcodeproj -scheme Bench -destination id=$DEVICE -derivedDataPath build -allowProvisioningUpdates build-for-testing)

# The session: restart the phone, unlock it, open its screen in Xcode's Device Hub (View Screen)
DEVICE=<udid> SESSION=<name> HUB="x yFrom yTo" ICONS="rn=x,y exact=x,y nitro=x,y" ./session.sh film
DEVICE=<udid> SESSION=<name> ./session.sh rest
python3 session.py runs/<name> && python3 summary.py runs/<name>
```

- On the iPhone: Auto-Lock set to Never, Do Not Disturb on, the three apps' icons alone on one page of the home screen.
- `HUB` and `ICONS` are positions in the Device Hub window, in screen points of the Mac: where the robot drags, and where each icon is. They depend on the size of that window.
- The terminal needs the Accessibility permission to send mouse events, and the Mac must be left alone during `film`.
