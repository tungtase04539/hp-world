# TOUR-CAM

`js/main.js` initializes `initTourCamera` after the phone. No HUD module changes.

Dispatch `hp3d:landmark-intro` with `{id, force?:boolean}`. Supported real landmark IDs:
`opera`, `quanhoa`, `lechan`, `lake`, `market`, `port`. The breakfast stop shares `opera`;
there are seven story stops and six distinct landmark views. Requests queue in order.
Every recognized string request ends with `hp3d:landmark-intro-done` `{id, skipped}`;
unknown IDs, a previously seen intro, or an occupied director camera return `skipped:true`.
Escape, Space, Enter or the 52px touch button skip a running intro.

`content/tour/intros.json` maps IDs to `{seconds, frames:[{pos:[x,y,z],look:[x,y,z]},...]}`.
Coordinates are world metres, absolute altitude; duration is 3–5 seconds. No caption strings
are needed in this catalog. CONTENT owns subsequent copy/story wiring.

The catalog loads at module import, and shader compilation warms the existing city scene
through cloned cameras before the first shot. No model request is initiated by playback.
Existing director mode freezes player controls; capture-phase keyboard handling prevents
phone/menu/interaction shortcuts. `body.tour-camera` hides DOM HUD siblings while a full
screen pointer shield keeps touch input away from the world. Camera transforms, focus and
keys restore on completion, skip or destruction. A wall-clock timeout releases the lock
even if rendering pauses. TIER <= 1 and OS reduced motion use the first frame as a static
view, retaining the same short duration. Higher TIER uses the existing eased camera spline.

Seen flags are device-local and account-scoped via `net.hudIdentity().playerId`:
`hp3d.tour.intro.v1:<encoded-player-id>:<landmark-id>`. They do not sync between devices
and are observations only, never reward authority. `force:true` replays a view.

QA: `node --test tests/tour_camera.test.mjs`; run browser and diagnostics through
`node tools/qa/gpulock.mjs run --gpu dgpu -- C:/PROGRA~1/Git/bin/bash.exe tools/qa/tour_camera.sh`
and the same command with `diag`. Ports 11020–11024; child servers and browsers close
in cleanup/finally. The solo fixture applies the public build's site-mode replacement
while serving worktree source and pinned release assets; it is not a deployed release.

World limitation: current port cranes resolve to quayZ=4629 through `nearestRiverPoint`,
whereas `LM.port=[1163,-1050]`. This package films the real landmark/warehouse waterfront
and does not move the world geometry. Integrators should repair that anchor separately.
