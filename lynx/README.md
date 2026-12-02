# Lynx version

The same chat app as `../rn/`, written with [Lynx](https://lynxjs.org) (ReactLynx 0.129, Lynx SDK 4.2.0, PrimJS 4.2.1),
ported file by file from the React Native one: `src/chat.ts` ← `rn/src/chat.ts`, `src/Row.tsx` ← `rn/src/Row.tsx`,
`src/App.tsx` ← `rn/App.tsx`. Same rows, same bitmaps, same 200 / 200 / 600 window, one incoming message per second.

| | |
|---|---|
| List | `<list custom-list-name="list-container">` (Lynx's C++ list), a 200 to 600 row window loaded in pages of 200, an `item-key` per row and an estimated height for each (exact for days, voice notes and bare photos) |
| Data | rows prepared at build time (`scripts/prepare-data.mjs`); the main thread, which renders the first frame (Instant First-Frame Rendering), only gets the last 200 rows; the background thread gets all 10,000 |
| Bitmaps | the RN app's photos, waveforms, tails and ticks, packaged as files by the hosts; SF Symbols pre-rendered to PNG (`scripts/icons.swift`) |
| Hosts | `ios/` (Swift, CocoaPods, xcodegen) and `android/` (Kotlin, Gradle): one full-screen `LynxView` that loads `dist/main.lynx.bundle` synchronously |
| IDs | iOS `fr.magrin.lynxchat`, Android `fr.magrin.lynxchat` |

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
