#!/usr/bin/env bash
# Usage: bash scripts/rendering/capture-wake108.sh ROOT PREVIOUS_CHECKOUT CANDIDATE_CHECKOUT
# Both Vite editors must already be serving the specified checkouts.
set -eu
root=$(realpath "$1")
prev=$(realpath "$2")
next=$(realpath "$3")
scripts=$(dirname "$(realpath "$0")")
probe="$root/trials108/probes/wake"
test "$(git -C "$prev" rev-parse HEAD)" = b50bfb0b4511160308c1f7abbfb28e36df0bdffe
sha=$(git -C "$next" rev-parse HEAD)
capture_wake108() (
  cd "$1"
  git diff --exit-code HEAD -- src public
  EDITOR_URL="$2" SCENES="$root/twelve" MODES=hq WIDTH=1280 HEIGHT=720 QUALITY=full \
    WARM_SMALL=1 START_POSED=1 SAMPLES=1 STRICT_CATALOG=1 STRICT_NORMALS=1 \
    SAMPLE_MOTION=2,2.25,2.5,2.75 node "$scripts/capture.mjs" "$probe/$3" HK focus
)
capture_wake108 "$prev" "${PREVIOUS_URL:?}" 107
capture_wake108 "$next" "${EDITOR_URL:?}" 108
node "$scripts/verify-water108.mjs" "$root" "$sha" >"$probe/summary.json.tmp"
mv "$probe/summary.json.tmp" "$probe/summary.json"
