# Eye-level walking check

Use the public scene fixtures designated by SCENES. The commands below assume
two running local editors and distinct output directories. Keep these auxiliary
shots separate from the survey and from the full-quality timing run.

```sh
export SCENES=/path/to/public-twelve
export EDITOR_URL=http://127.0.0.1:5173

# Test the UI with a residual object selection. The existing door test
# still runs without TRAIL_UI.
TRAIL_UI=1 TRAIL_MAP=G TRAIL_VIEW=detail92 node scripts/rendering/check-photo-walk.mjs

# New editor. The default modes are classic,hq.
CHECK_TRAIL=1 node scripts/rendering/capture.mjs /tmp/trail-current G detail92

# The exact same stance, field of view and orientation on the previous editor.
# Use the same capture runner. Identify the served editor's checkout separately.
CHECK_TRAIL=1 TRAIL_SOURCE=/tmp/trail-current TRAIL_RENDERER_ROOT=/path/to/previous-checkout \
  EDITOR_URL=http://127.0.0.1:5174 node scripts/rendering/capture.mjs /tmp/trail-previous G detail92

# R51 has Classic only. This mode is accepted exclusively on replay.
MODES=classic CHECK_TRAIL=1 TRAIL_SOURCE=/tmp/trail-current TRAIL_RENDERER_ROOT=/path/to/r51-checkout \
  EDITOR_URL=http://127.0.0.1:5175 node scripts/rendering/capture.mjs /tmp/trail-r51 G detail92
```

A custom orbit can be used as a starting point with the dedicated `trail` view.
This example expresses the existing G/detail92 approach. Use the same explicit
orbit on replay. Use a fresh directory for each distinct custom approach.
The UI test also accepts TRAIL_VIEW_JSON.

```sh
TRAIL_VIEW_JSON='{"tx":-24.5,"tz":-23.3,"azimuth":0,"pitch":17.6,"distance":11.6,"fov":34}' \
  CHECK_TRAIL=1 node scripts/rendering/capture.mjs /tmp/trail-custom G trail
```

Inputs are trial positions. The operation rejects blocked or unsafe approaches.
Keep a record of failed viewpoints. The capture writes both the starting
orbit and `G-trail95-detail92-{classic,hq}` with companion JSON. For historical
replay, use the same viewport, public saves, zoom, shader settings and clock.
The editor must have compatible walking controls. The old editor receives
the plan through its Photo controller and its free orbit is restored by the
harness. Only the current UI exercises the new feature. Check `sha` against
the actual served checkout, `scriptSha` against the capture runner, and
`source` against the editor that planned the landing. The checks compare
stance, projection, camera matrix, inventory counts and original pixels.
The query samples include a possible initial collision-index build. Neither
those samples nor the first rendered frame replace the full-quality benchmark.
