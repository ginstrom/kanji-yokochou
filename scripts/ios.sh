#!/usr/bin/env bash
# Boot an iOS Simulator and open the game in its Safari.
#
#   npm run ios            # typical phone (newest base iPhone), dev server on 5173
#   npm run ios -- small   # small phone (iPhone SE, 375 pt wide)
#   PORT=4173 npm run ios  # open the preview build instead of the dev server
#
# Start the server yourself first (`npm run dev`, or `npm run preview -- --port 4173 --strictPort`).
# The Simulator shares the Mac's network, so localhost works with no port mapping.
# Safari's Develop menu → Simulator attaches Web Inspector to the page.
# First run creates the simulators; see "iOS Simulator" in README.md for installing Xcode.
set -euo pipefail

PORT="${PORT:-5173}"
URL="http://localhost:$PORT/?playtest"

case "${1:-phone}" in
  phone) NAME=ky-phone ;;
  small) NAME=ky-small ;;
  *) echo "usage: npm run ios [-- phone|small]" >&2; exit 2 ;;
esac

if ! xcrun simctl help >/dev/null 2>&1; then
  echo "xcrun simctl not found. Install Xcode and run: sudo xcode-select -s /Applications/Xcode.app" >&2
  echo "See \"iOS Simulator\" in README.md." >&2
  exit 1
fi

# Prints the UDID of simulator $NAME on the newest iOS runtime, creating it if needed.
find_or_create() {
  xcrun simctl list -j runtimes devicetypes devices | NAME="$NAME" node -e '
    const data = JSON.parse(require("fs").readFileSync(0, "utf8"));
    const name = process.env.NAME;
    const runtimes = data.runtimes.filter((r) => r.platform === "iOS" && r.isAvailable);
    if (!runtimes.length) {
      console.error("No iOS runtime installed. In Xcode: Settings → Components → iOS.");
      process.exit(1);
    }
    const runtime = runtimes.at(-1);
    const existing = (data.devices[runtime.identifier] || []).find((d) => d.name === name && d.isAvailable);
    if (existing) { console.log(existing.udid); process.exit(0); }
    const supported = runtime.supportedDeviceTypes || data.devicetypes;
    let type;
    if (name === "ky-small") {
      type = supported.find((t) => /^iPhone SE/.test(t.name));
    } else {
      type = supported
        .filter((t) => /^iPhone \d+$/.test(t.name))
        .sort((a, b) => parseInt(a.name.slice(7)) - parseInt(b.name.slice(7)))
        .at(-1);
    }
    if (!type) {
      console.error(`No suitable iPhone device type for ${name} on ${runtime.name}.`);
      process.exit(1);
    }
    console.error(`Creating ${name} (${type.name}, ${runtime.name})`);
    console.log(`CREATE ${type.identifier} ${runtime.identifier}`);
  '
}

RESULT=$(find_or_create)
if [[ $RESULT == CREATE* ]]; then
  read -r _ TYPE RUNTIME <<<"$RESULT"
  UDID=$(xcrun simctl create "$NAME" "$TYPE" "$RUNTIME")
else
  UDID=$RESULT
fi

echo "Booting $NAME"
xcrun simctl bootstatus "$UDID" -b >/dev/null
# Show the booted device. Xcode 27 replaced Simulator.app with DeviceHub.app; older Xcodes
# have Simulator.app. Open by path, since a fresh Xcode install is not always indexed by name.
DEV_DIR=$(xcode-select -p)
for app in "$DEV_DIR/../Applications/DeviceHub.app" "$DEV_DIR/Applications/Simulator.app"; do
  if [[ -d $app ]]; then
    open "$app" --args -CurrentDeviceUDID "$UDID"
    break
  fi
done

if ! curl -s -o /dev/null "http://localhost:$PORT/"; then
  echo "Note: nothing is listening on localhost:$PORT yet. Start the server, then reload in the simulator."
fi
xcrun simctl openurl "$UDID" "$URL"
echo "Opened $URL on $NAME ($UDID). Web Inspector: Safari → Develop → Simulator."
