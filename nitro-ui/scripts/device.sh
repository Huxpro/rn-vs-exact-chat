#!/bin/sh
# Release build -> install -> launch on the physical iPhone (the NitroUI CLI only targets simulators).
set -e
cd "$(dirname "$0")/.."
DEVICE=${DEVICE:?set DEVICE to the iPhone UDID (xcrun devicectl list devices)}
bun scripts/prepare-data.ts
bun run typecheck
xcodebuild -project ios/NitroUI.xcodeproj -scheme NitroUI -configuration Release \
  -destination generic/platform=iOS -derivedDataPath .nitro/build -allowProvisioningUpdates -quiet build
APP=.nitro/build/Build/Products/Release-iphoneos/NitroUI.app
xcrun devicectl device install app --device "$DEVICE" "$APP"
xcrun devicectl device process launch --terminate-existing --device "$DEVICE" fr.magrin.nitrochat
