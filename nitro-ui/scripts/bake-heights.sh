#!/bin/sh
# Regenerates data/text-heights.json on the connected iPhone (for its screen width), then re-bakes the rows.
# The installed build must be current. Rebuild afterwards (scripts/device.sh) to ship the new heights.
set -e
cd "$(dirname "$0")/.."
DEVICE=${DEVICE:?set DEVICE to the iPhone UDID (xcrun devicectl list devices)}
xcrun devicectl device process launch --terminate-existing --device "$DEVICE" fr.magrin.nitrochat -- -BakeTextHeights >/dev/null
sleep 5
xcrun devicectl device copy from --device "$DEVICE" --domain-type appDataContainer --domain-identifier fr.magrin.nitrochat \
  --source Documents/text-heights.json --destination data/text-heights.json >/dev/null
bun scripts/prepare-data.ts
