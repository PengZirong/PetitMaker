#!/usr/bin/env bash
# Replay a matching Vite checkout with the ten archived saves and the previous
# review round in artifacts/visual-regression. Use a fresh output number.
set -euo pipefail
n=${1:?Pass review number}
[[ "$n" =~ ^[1-9][0-9]+$ ]] && (( n >= 43 )) || exit 2
base=artifacts/visual-regression
maps=EGHFABCDIJ
if (( n >= 46 ));then maps=DCEGHFABIJLK;fi
for name in district field hd outing excursion verify eight; do
  if [[ -e "$base/$name$n" ]];then
    printf 'Output exists: %s\n' "$base/$name$n" >&2
    exit 1
  fi
done
export EDITOR_URL=${EDITOR_URL:-http://127.0.0.1:5173} SCENES="$PWD/artifacts/ten"
if (( n >= 46 ));then export SCENES="$PWD/artifacts/twelve";fi
export WIDTH=1280 HEIGHT=720 QUALITY=full MODES=hq VIDEO_FPS=4
capture() {
  node scripts/rendering/capture.mjs "$@"
}
board() {
  SHOW_CLASSIC=1 node scripts/rendering/district-board.mjs "$n" "$base" "$1"
}

# Warm up and time the unscaled window separately from archiving.
SAMPLES=5 capture "$base/eight$n" "$maps" medium
export SAMPLES=1 CHECK_LOD=1
WARM_SMALL=1 EXTRA_HD="$base/hd$n" VIDEO_SECONDS=2 SWEEP=9 MOVIE_VIEW=focus \
  capture "$base/district$n" EGHF medium,side,focus,probe
board EGHF
WARM_SMALL=1 WIDTH=1920 HEIGHT=1080 COAST_DETAILS=1 DETAILS=1 VIDEO_SECONDS=3 \
  SWEEP=12 MOVIE_VIEW=player FIXED=ABCD capture "$base/field$n" CABD player,medium
board ABCD
WARM_SMALL=1 WIDTH=1920 HEIGHT=1080 VIDEO_SECONDS=2 SWEEP=9 MOVIE_VIEW=focus \
  capture "$base/outing$n" JI medium,side,focus
board IJ
if (( n >= 46 ));then
  WARM_SMALL=1 WIDTH=1920 HEIGHT=1080 VIDEO_SECONDS=2 SWEEP=9 MOVIE_VIEW=focus \
    capture "$base/excursion$n" KL medium,side,focus
  board KL
fi
WARM_SMALL=1 VIDEO_SECONDS=2 SWEEP=0 MOVIE_VIEW=side capture "$base/district$n/canal" F side
WIDTH=960 HEIGHT=540 REGRESSION=1 capture "$base/verify$n" A medium
node scripts/rendering/verify-ten.mjs "$n" "$base"
node scripts/rendering/compare-eight.mjs "$n" "$base" "$((n-1))"
