# Lynx version

The same chat app as `../rn/`, written with [Lynx](https://lynxjs.org) (ReactLynx 0.129.5, Lynx SDK 4.2.0, PrimJS 4.2.1),
ported file by file from the React Native one: `src/chat.ts` ← `rn/src/chat.ts`, `src/Row.tsx` ← `rn/src/Row.tsx`,
`src/App.tsx` ← `rn/App.tsx`. It follows `../PROMPT.md`: the conversation is `data/messages.json`, shipped unchanged and
parsed on the phone; rows are prepared page by page; one incoming message per second, in file order.

| | |
|---|---|
| List | `<list custom-list-name="list-container">` (Lynx's C++ list), an `item-key` and an estimated height per row, a 50 to 600 row window loaded in pages of 200, the next page asked for 60 rows (more than 5 screens) before the edge |
| Data | the hosts read `data/messages.json` from the app's files and hand its text to the page in `globalProps`; at launch each thread parses only the newest 52 messages, cut from the end of the text; the whole text is parsed when an older page or the incoming stream first needs it |
| First frame | Lynx renders it on the main thread (Instant First-Frame Rendering) and builds every row of the window there, so the first window is 50 rows (about four screens); the next 200 come once the list has jumped to the newest message |
| Bitmaps | the RN app's photos, waveform shapes, tails and ticks, packaged as files by the hosts; SF Symbols pre-rendered to PNG (`scripts/icons.swift`) |
| Hosts | `ios/` (Swift, CocoaPods, xcodegen) and `android/` (Kotlin, Gradle, arm64-v8a): one full-screen `LynxView`, edge to edge, safe-area insets in `globalProps`, bundle loaded synchronously |
| IDs | iOS and Android `fr.magrin.lynxchat` |

`repro/` is a minimal ReactLynx repro found while building this app: a `<list-item>` element object handed to ReactLynx
again on a later render keeps native memory on Android at every list update.

## Build

```sh
cd lynx && npm install && npm run prepare-data && npm run build   # dist/main.lynx.bundle

# iOS (Release)
cd ios && xcodegen generate && pod install
xcodebuild -workspace LynxChat.xcworkspace -scheme LynxChat -configuration Release -destination generic/platform=iOS -allowProvisioningUpdates DEVELOPMENT_TEAM=<team>
#   simulator: -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO

# Android (release APK, signed with the debug key)
cd ../android && ./gradlew :app:assembleRelease          # app/build/outputs/apk/release/app-release.apk
```

Lynx's iOS pods build from source with `-Werror`; the Podfile turns the deprecation warnings that newer SDKs raise back into warnings.
