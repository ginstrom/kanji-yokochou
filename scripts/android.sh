#!/usr/bin/env bash
# Boot an Android emulator and open the game in its Chrome.
#
#   npm run android            # typical phone (Pixel 7, 412 dp wide), dev server on 5173
#   npm run android -- small   # small phone (320 dp wide)
#   PORT=4173 npm run android  # open the preview build instead of the dev server
#
# Start the server yourself first (`npm run dev`, or `npm run preview -- --port 4173 --strictPort`).
# `adb reverse` maps the emulator's localhost to the Mac, so no LAN address or hotspot is needed,
# and chrome://inspect in desktop Chrome attaches DevTools to the page.
# First run creates the AVDs; see "Android emulator" in README.md for installing the SDK.
set -euo pipefail

export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
if [[ -z "${JAVA_HOME:-}" && -d /opt/homebrew/opt/openjdk@17 ]]; then
  export JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home
fi

IMAGE="system-images;android-35;google_apis_playstore;arm64-v8a"
ADB="$ANDROID_HOME/platform-tools/adb"
EMULATOR="$ANDROID_HOME/emulator/emulator"
AVDMANAGER="$ANDROID_HOME/cmdline-tools/latest/bin/avdmanager"
PORT="${PORT:-5173}"
URL="http://localhost:$PORT/?playtest"

case "${1:-phone}" in
  phone) AVD=ky-phone ;;
  small) AVD=ky-small ;;
  *) echo "usage: npm run android [-- phone|small]" >&2; exit 2 ;;
esac

for tool in "$ADB" "$EMULATOR" "$AVDMANAGER"; do
  [[ -x "$tool" ]] || { echo "Missing $tool. See \"Android emulator\" in README.md." >&2; exit 1; }
done

create_avd() {
  local name=$1 device=$2
  echo "Creating AVD $name"
  echo no | "$AVDMANAGER" create avd --name "$name" --package "$IMAGE" --device "$device" >/dev/null
  local config="$HOME/.android/avd/$name.avd/config.ini"
  {
    echo "hw.keyboard=yes"   # type on the Mac keyboard (names, readings)
    echo "hw.gpu.enabled=yes"
    echo "hw.gpu.mode=host"
    if [[ $name == ky-small ]]; then
      # 640x1136 at 320 dpi = 320x568 dp, the narrowest layout the game supports.
      echo "hw.lcd.width=640"
      echo "hw.lcd.height=1136"
      echo "hw.lcd.density=320"
    fi
  } >>"$config"
}

if ! "$EMULATOR" -list-avds | grep -qx "$AVD"; then
  case $AVD in
    ky-phone) create_avd ky-phone pixel_7 ;;
    ky-small) create_avd ky-small pixel_4 ;;
  esac
fi

running_avd() {
  local serial
  for serial in $("$ADB" devices | awk '/^emulator-/{print $1}'); do
    if [[ "$("$ADB" -s "$serial" emu avd name 2>/dev/null | head -1 | tr -d '\r')" == "$AVD" ]]; then
      echo "$serial"
      return
    fi
  done
}

SERIAL=$(running_avd || true)
if [[ -z $SERIAL ]]; then
  echo "Booting $AVD"
  nohup "$EMULATOR" -avd "$AVD" -no-boot-anim -no-snapshot-save >/dev/null 2>&1 &
  for _ in $(seq 1 120); do
    SERIAL=$(running_avd || true)
    [[ -n $SERIAL ]] && break
    sleep 1
  done
  [[ -n $SERIAL ]] || { echo "Emulator did not appear in adb devices" >&2; exit 1; }
fi

ADBS=("$ADB" -s "$SERIAL")
"${ADBS[@]}" wait-for-device
until [[ "$("${ADBS[@]}" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" == 1 ]]; do sleep 1; done

"${ADBS[@]}" reverse "tcp:$PORT" "tcp:$PORT" >/dev/null
if ! curl -s -o /dev/null "http://localhost:$PORT/"; then
  echo "Note: nothing is listening on localhost:$PORT yet. Start the server, then reload in the emulator."
fi
"${ADBS[@]}" shell am start -a android.intent.action.VIEW -d "$URL" com.android.chrome >/dev/null
echo "Opened $URL on $AVD ($SERIAL). DevTools: chrome://inspect in desktop Chrome."
