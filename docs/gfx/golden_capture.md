# Golden scene capture and review

X0c supplies a QA measuring tool. It does not enable a new rendering style.
`gfx2` is only passed through; before X0d, `gfx2=0` and `gfx2=1` do not select
different product code. Software rendering proves composition and reproducibility,
not colour fidelity, phone frame rate, GPU cost or visual approval.

## Scene and camera contract

`tools/qa/gfx/golden_scenes.json` uses `hp-golden-scenes/1`. Keep the eight
owner scenes C1–C8, their two conditions and three camera keys. Coordinates are
metres relative to a named `LM` key, never generated building indices. A road
hint is the exact `ROADS_DT.name`. C8 identifies a `STYLE.KTT` subject with an
anchor-relative centroid hint; validation decodes the current footprint data.
Its large block has a clear street frontage, while the closer small KTT-tagged
footprints are narrow individual houses. Re-run validation after regeneration.

Yaw is the **look direction** (`0` = south / +Z, `pi/2` = east / +X).
Positive pitch looks down. Walk eyes are 1.6 m above the eye footprint's ground.
Bike coordinates describe the target at 2.2 m; the eye trails it by 10 horizontal
metres and rises by `10 * tan(0.30)`. High eyes are 40–80 m, except C8 at 300 m.
`resolveCamera()` returns world X/Z and ground-relative Y; the hook adds the eye
footprint's ground height to both eye and target. FOV is vertical, in degrees;
all other angles are radians. Each camera has an English composition note.
An optional `renders.phone` or `renders.pc` object may override only `fov` and
`yaw`. The runner records the selected override per image and passes the resolved
camera data to the hook without changing the bench `list()` shape. C1 phone walk
uses FOV 90 and yaw 2.9823 to include the opera facade.

The default date is October 4, 2026. C7 explicitly selects June 10 and December
15. C5's after-rain condition pins the shared wet-surface uniform at 0.6 after
the existing weather controller runs. For every other condition the wrapper
passes the original value through. No weather module is edited.

## Commands

Use the QA tools from the same source checkout as `--tree`. Both that checkout
and its assets must be available. No dependency installation is performed.
The node tests, PNG decoder, sampler and PNG gallery require only built-in Node
modules. The browser runner uses the already installed Playwright package.

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 \
  tests/gfx_golden_scenes.test.mjs tests/gfx_golden_tools.test.mjs \
  tests/gfx_gallery.test.mjs tests/gfx_random_views.test.mjs

node tools/qa/gfx/golden.mjs --env box --tree . --render pc --label before \
  --flags gfx2=0 --scenes all --out /work/evidence/x0c/runs

node tools/qa/gfx/random_views.mjs --seed 20261105 --out random_views.json
node tools/qa/gfx/golden.mjs --env box --tree . --render pc --label before \
  --flags gfx2=0 --scenes C1,C3,C5 --views random_views.json --out runs_det
node tools/qa/gfx/golden.mjs --compare runs/before-pc runs_det/before-pc
```

`--conds main,variant` and `--cams walk,bike,high` preserve the requested order.
`--scenes all` follows C1–C8. Each invocation starts one browser, warms the initial C1 pose, then visits all
requested poses in that session. Startup warmup results are retained separately
from the accepted shots, along with time until the session is ready. `--views` appends sampled views after the golden shots.
The comparison checks decoded RGBA bytes for every shared scene/condition/camera,
including alpha, and writes `compare.json` alongside the second manifest.
A nonzero comparison exit code means a pixel difference or missing/invalid PNG.

For the host, preview the exact URL, viewport, DPR, init script and shot order
without importing the host launcher or acquiring a GPU lock:

```sh
node tools/qa/gfx/golden.mjs --env host --tree . --render pc --label before --flags gfx2=0 --plan
node tools/qa/gfx/golden.mjs --env host --tree . --render phone --label new --flags gfx2=1 --plan
```

Host capture uses the existing `tools/qa/launch.mjs` and its GPU lock. Use ports
18270–18279 only. Supply the installed browser and Playwright paths as required
by that launcher. The host package chooses the dedicated GPU for PC and the
integrated GPU for the emulated phone profile:

```sh
node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/qa/gfx/golden.mjs --env host --tree . --port 18270 --render pc --label before --flags gfx2=0 --out golden-round1
node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/qa/gfx/golden.mjs --env host --tree . --port 18271 --render pc --label new --flags gfx2=1 --out golden-round1
node tools/qa/gpulock.mjs run --gpu igpu -- node tools/qa/gfx/golden.mjs --env host --tree . --port 18272 --render phone --label new --flags gfx2=1 --clips C4:main:high --out golden-round1
```

PC host viewport is 1280×720, DPR 1, tier 3. Phone is 390×844, DPR 3, tier 1,
with mobile/touch emulation and `qaProfile=T2M` passed through. Touch does not
select quality. The phone profile is emulation, not a physical-device claim.
Box overrides are 640×360 PC and 390×844 phone, both DPR 1. Box MSAA is explicitly
disabled on the scene render target; the host path keeps its render profile.

The box serves an existing `assets_lite/<path>` **only when** a requested
`assets/<path>` is missing. The manifest records its count/examples and every
remaining 404. Host capture never substitutes assets. Service workers are
blocked in both environments to avoid extra in-memory asset copies.

## Hook, determinism and settling

The runner imports `/js/gfx/golden_hook.js` only after the game has started and
passes validated JSON with `__hp.golden.load(json)`. The shipped hook imports
only `js/` modules and is inert outside `qaAllowed()` origins. Before `load`,
`list()` is empty; afterwards its stable shape is an array of `{id, conditions,
cameras}` with absolute world Y in its resolved cameras. Pure `planApply()` describes all time/weather/wetness/date/camera calls and the stream, sign-fade and stable-render phases.

The capture uses a perspective override for every pose, including C8. The
player is teleported to the eye footprint and hidden; no vehicle is spawned.
The runner closes overlays and explicitly hides `#minimap`, the normal HUD roots and all non-canvas descendants; touch HUD CSS explicitly restores child visibility, so a rule on body children alone is insufficient.
The base `pick` helper includes invisible meshes, so the QA wrapper temporarily
excludes invisible objects from raycasts. The QA capture also hides NPC/traffic groups, scene sprites, falling petals and
the player's shadow through the public scene graph. Their previous visibility
is restored on release. These exclusions are recorded in each state. Release restores wrapped methods, the camera, player visibility,
weather/date and the original occlusion setting.

The init script seeds the same LCG used by the host launcher and supplies a
virtual `performance.now()` / `Date.now()`, advancing 1/30 s per animation frame.
Callbacks in one frame see the same timestamp. Real wall time is retained for
settle deadlines. A scoped visual phase uses the canonical scene index, so a
subset has the same tree/rain/water phase as the full scene list. Activity `Date.now()` is bound to the same canonical visual phase; this includes
shuttle players outside the NPC4 and traffic controllers. The scheduling
clock keeps advancing for loading, culling and CITYX transitions. Captures hold
the animation callbacks and gate traffic/NPC updates. The scene specification also passes the existing
QA `perfstatic=1` switch to keep accumulated world animation phases static.
The report records the measured limits of these controls; do not infer exact
reproducibility from seeded randomness alone.

Apply first warms asset/CITYX/horizon queues without drawing the full world on
every loader tick. It also prepares rider models and the nine-row rain roof mask.
These ticks advance by 1/30 s; they are preparation, not
rendered frames or performance samples. Settling then requires at least six game
`rendered` events after apply, three
consecutive unchanged `renderer.info` draw/triangle/geometry/texture counts, and empty known
queues: assets, landmark idle builds, CITYX including handoff transitions/retiring cells, horizon streaming, and required/pending shop-sign atlas cells. New sign installs must also age at least 500 ms on the advancing scheduling clock; the atlas update runs after the fixed visual callback so signs can complete their 0.35 s fade. The timeout
is 90 seconds of wall time; a long synchronous software-GL frame can delay the
callback beyond that deadline. With a composer, the draw/triangle fields describe its final render pass; they
are not whole-scene performance totals. The manifest includes both the result and queue
states and preparation timing. A timeout is a failure, never silently accepted as a successful settle.

Each image records the applied and reported condition, camera matrices, tier,
GPU, optional future graphics profile, pixel statistics, SHA-256 and nine rays
at the NDC thirds (`hitGrid`, `minHitDist`, plus the original centre fields). Blank images (`std < 4` or fewer than 16 quantized colours), unsettled
images, walk/bike centre hits under 6 m and any grid hit under 3 m fail
individually; capture continues. Random samples may retry deterministic nearby
sidewalk positions that retain the original spawn region; every rejected pose
and grid is retained. Phone images additionally compare their top-right 96 CSS
pixel square with a capture that removes all other body roots; any differing
pixel fails the overlay check.
The software box's seconds per shot are scheduling measurements only.

## Clips and gallery

Host clips have 300 frames at 30 fps / 10 seconds. `--clips` accepts comma-separated
`scene:condition:camera` selections. Box clips are explicitly limited to 12 frames
at 320×180 and remain frames-only. Pixel dimensions are kept in a separate viewport object, so 180 pixels never overrides the orbit height in metres. If `ffmpeg` is available on the host, the helper
also produces H.264 / yuv420p `clip.mp4`; otherwise its manifest has `mp4: null`.

```sh
node tools/qa/gfx/gallery.mjs \
  --before golden-round1/before-pc/manifest.json \
  --pc golden-round1/new-pc/manifest.json \
  --phone golden-round1/new-phone/manifest.json \
  --round 1 --out golden-gallery --jpeg 85
```

Only PNGs named in `hp-golden-run/1` manifests are accepted, and every digest is
rechecked before copying. Prohibited imagery path fragments are rejected. The
page contains game renders only, with relative local links, inline CSS/script
and no remote resources. It never sends a verdict anywhere. Missing images show
`Chưa chụp`. Failed shots and camera poses that differ from the before column carry explicit review badges. Clicking a preview opens the exported image at its natural size. If `sharp`
resolves through `server/package.json` and `--jpeg` is supplied, previews are
JPEGs with a maximum 1280 px long edge; otherwise full PNGs are copied. Original
PNGs remain in the capture runs for pixel comparison, independently of this
review export.

Each scene exposes `Duyệt` / `Cần sửa` and a note. Every localStorage access is
protected; copying also exposes a selectable JSON fallback when clipboard access
is unavailable. Verdict JSON is `{round, scenes:[{id, verdict, note}], ts}`;
`verdict.template.json` starts with null verdicts and timestamp. The counter is
always out of eight. Cards expand independently and columns stack below 700 px.

The builder prints bytes/file count and warns above 60 MB or 250 files. JPEG
exports avoid duplicating the source PNGs in the publication directory; verify
the reported total before private publication. Building the gallery is not publication or owner approval.

## Determinism evidence

The foundation pair differed by 321 pixels over nine of 18 shared images. The
fix-round report is the authority for the fresh A/B pair and final camera gates.
`--ablations` performs independent in-session probes: runtime random reseeding,
visual-clock release and sim-pause release at C3; wetness 0.6 versus 0 at C5
variant; June versus December at C7. A zero-pixel result is reported as
`removed/not proven`, never as a needed control. The boot seed is retained as the
specified reproducible construction input, but changing it after construction
cannot establish its causal effect; there is no boot-seed necessity claim.

The gallery displays `Tier · short GPU name`; the raw adapter string stays in
capture manifests. Rendering software is labelled explicitly. Final browser
checks and outstanding limitations are recorded in `docs/X0c_REPORT.md`.

The fix-round full pair is 17/18 identical (71 changed pixels in C1 main high).
That residual came from activity players using a separate Date clock; a targeted
pair after the hook correction is identical. A full 48/18 recapture with that
correction remains unverified. Consult the report for the final phone/gallery
checks and any additional boot verification.
