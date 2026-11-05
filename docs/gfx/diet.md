XB13 mặc định tắt; chỉ URL `gfx2=diet` hoặc `gfx2=1` mới bật.
Không đổi chất lượng theo cảm ứng, màu, mật độ, LOD hay sương.
Lớp A chưa đạt cổng; chỉ QA `dietOnly=A` được thử phép gộp.
Số lượt vẽ trong hộp dùng được; thời gian SwiftShader không phải hiệu năng GPU.
Xem `docs/XB13_REPORT.md` trước khi bật hoặc nhập thay đổi.

# Legacy draw-call diet

The integration consists of one import, one cached tick guard, one guarded tick
call, and one guarded build call in `world.js`. No profile module, local storage,
menu, shader patch, Three.js upgrade, or input-dependent quality change is added.
`flag.js` is deliberately a small pure function for replacement by X0d's parser.

`applyDiet({scene, THREE, mergeGeometries, T, LITE, TIER, farHideList, shadowOn,
qaProfile})` runs synchronously once per scene, under private seeded entropy with
`Math.random` restored in `finally`. `TIER` defaults to the existing device
module. The only profile-specific rule is the local-QA `qaProfile=T2M` caster
experiment. Its current hook runs after the existing two merge passes, so it can
only affect still-separate small casters; it cannot recover tiny sources already
baked into legacy merged meshes.

`dietStats()` returns a detached snapshot. Local QA receives the same snapshot
through a getter at `window.__hp.diet` after `hp3d:world-started`; changing it
cannot change the optimizer. `dietTick` is throttled by real time to 250 ms and
has no scene traversal while B has no eligible owners. Its QA timing samples
measure the synchronous body only.

## Current classes and exclusions

No class is enabled by default, including when `gfx2=diet` or `gfx2=1`.
The box result is **NO-GO**: required call ratios, candidate build cost and strict
identity did not pass. The retained candidate is a host investigation tool.
A failed the T1 saving/build gate and has not earned visual acceptance.
Explicit local QA `gfx2=diet&dietOnly=A` retains the candidate for host review;
public URLs cannot enable it. The default entry point does not traverse or
modify the scene. The separate QA T2M caster experiment remains opt-in.

A groups non-Lambert opaque static meshes by cell, exact material instance,
cast/receive flags, frustum culling, and full attribute signature. Landmark
`lmp_<id>` groups use their own id instead of mixing with street geometry.
Buckets of one remain unchanged. Large sources split by triangle centroid; a
connected material/state set is replaced only if all its fragments are ready
and there is a strict net mesh reduction. The same materials are retained,
merged matrices are identity, real-vertex bounds are calculated, and negative
determinants reverse triangle winding. Raw typed attribute values, normalized
flags, and GPU types survive; positions, normals, and tangents use Three's
standard matrix transforms. Input geometry is never disposed because owner
handles can retain it outside the scene.

The default exclusions include transparent/custom-blended/object-space
materials, custom vertex shaders, render callbacks, noMerge, farHide list and
tags, dynamic/hidden ancestors, non-default layers/render order, skinned and
morph geometry, instanced attributes, custom shadow materials, partial draw
ranges, child-bearing meshes, singular transforms, named lookup roots, activity
roots, ground/water, and other GFX2 package ownership. `lm_*` names are retained
because pre-freeze lookup removals use that public prefix. Bone names and the
`life_`/`npc4_local` prefixes are also retained.

The sole candidate shader allowlist resolves the actual `roadnet` material
instance from identity-transformed `roads_x,z` meshes, checks its known cache
key, DataArrayTexture and aSurf/aZeb signature, and rejects it if any consumer
has a non-identity transform. That shader uses world coordinates and forwards
attributes unchanged. It still requires its own browser visual gate; a failed
class must be disabled by default and remain only behind local QA `dietOnly`.

`dietOnly=A,B` and `dietSkip=A` are read only when `qaAllowed()` permits local
QA. They do not bypass general exclusions. B/C are not implemented in this
baseline: instcull, trees and props already own empty-batch visibility, and
census must show actual same-geometry/material duplicates before C is justified.
The instance tests assert non-interference with those owners. D is a follow-up
for XB5/XB6; E is optional and requires a separate filtering/memory gate.

## Box measurements

No install is needed. The tools use the repo's Three.js via its existing Node
loader, the supplied Chromium, and Playwright's bundled PNG decoder (or pngjs
if present). Full screenshots go under `/work/tmp`; evidence JSON, thumbnails
and crops go under `/work/evidence/xb13`.

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_diet_*.test.mjs
node tools/qa/gfx/diet_census.mjs --root /work/base --tier 1 --views d13 --attrib \
  --shots /work/tmp/xb13/base_t1 --out /work/evidence/xb13/census_base_t1.json
node tools/qa/gfx/diet_census.mjs --root /work/repo --tier 1 --views d13 --attrib \
  --extra '&gfx2=diet&dietOnly=A' --shots /work/tmp/xb13/on_t1 \
  --out /work/evidence/xb13/census_on_t1.json
node tools/qa/gfx/diet_compare.mjs \
  --a /work/evidence/xb13/census_base_t1.json \
  --b /work/evidence/xb13/census_on_t1.json \
  --out /work/evidence/xb13/compare_t1.json
```

Supported census flags: `--root`, `--tier 1|2|3`, `--extra`, `--views d13|std|file`,
`--viewport 1280x720`, `--shots`, `--attrib`, `--out`, `--limit`, and `--time 21`.
A file view list uses the same schema as `tools/qa/views_std.json`. The 39 D13
views are the 24 standard views, two high cameras, eight far cameras and five
street cameras. There is one browser per invocation and no concurrent Chrome.

The local server serves source only from `--root`. For untracked assets it can
use `DIET_ASSET_ROOT` (defaults to the tool checkout), and records every full
asset request substituted by an available lite payload. External requests are
blocked and service workers are disabled. The launch/ready/character/solo entry
sequence is derived from `/opt/box/game-shot.mjs`.

Census fixes the seed before module evaluation, pins clear weather and quality,
uses D13's camera setup, hides the player, and sets tree wind to zero. It waits
for deferred landmark construction and uses a paused RAF scheduler with a
fixed game update per view. This is necessary to avoid unbounded SwiftShader
render queues; it is a harness deviation from live D13 and is recorded in the
report. View setup still waits 1.8 seconds. Main-pass counts are read immediately
after shadow-disabled rendering. The full pipeline forces shadow refresh and
turns `info.autoReset` off. When T1 has neither post nor shadow, that same render
is the full pipeline. With a composer, the redundant count-only main pass uses
a one-pixel scissor; its frustum, meshes, materials and triangle submission stay
the same. Screenshot rasterization always uses the full viewport.

Attribution wraps and restores each object's render callbacks and records actual
renderer deltas, including multi-material groups. Empty instances submit no
calls. Geometry bytes deduplicate backing ArrayBuffers and exclude textures,
driver allocation and render targets. X0b's existing subsystem rules are reused
without mutating scene metadata. Material-name classification recovers flattened
cellAtlas/cellmat building meshes. Anonymous roots remain `other`; top unknown
prefixes and their share are reported honestly.

The comparison accepts JSON or `.json.gz` inputs and reports counts, triangles, object count, geometry bytes, program
cache-key hashes, medians/p90, subsystem sums and image gates. RGB8 is decoded
through the sRGB transfer function to linear RGB, converted to D65 XYZ/Lab, then
compared with CIEDE2000. Alpha participates in exact-byte identity. Every
connected differing pixel cluster above four pixels is listed. Broad failures
with over 100 clusters get an enclosing crop instead of thousands of files;
large crops are scaled with their original coordinates retained. Six worst-view
pairs get 480×270 thumbnails. Full-resolution PNGs are not evidence artifacts.

## Host verification

Set `CHROME_PATH` and `PW_PATH` to local tools for the census. Use the unchanged
hardware D13 harness for submit timings and ABBA results:

```sh
D13_EXTRA='&gfx2=diet' HPW_GPU=igpu bash tools/qa/d13.sh
D13_EXTRA='&gfx2=diet' HPW_GPU=dgpu bash tools/qa/d13.sh
```

The commands above exercise the final no-transform control. Run a separate
candidate ABBA with `D13_EXTRA='&gfx2=diet&dietOnly=A'` on each GPU; those savings
must not be assigned to default ON. Keep A QA-only until its own gates pass.

Repeat flag-off/on ABBA at the final merged commit on both GPUs, recording CPU
submit p50/p95, exact asset payloads, source hashes and all image gates. Control
the coach overlay animation and wait for identical streamed scene populations.
The box baseline T1 predates a harness correction that removed one redundant
render; repeat both sides with the same final harness. A post-route replay with
different objects is not a pixel noise floor. Run the future golden scenes when
available. Re-audit roadnet's exact shader allowlist and culling on r185+.
Box calls/triangles are GPU independent;
box wall time is not a host frame-rate or GPU-performance result.
