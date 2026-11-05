# XB10aFUFU — self-parity control and unknown texture identity

F1/F2 QA changes and the required acceptance tests are complete. The updated
probe completed every planned image pair and count window. Determinism remains
partial: T3 matched 24/24 views; T1 retained two explicit control failures.

The primer was read before repository inspection. All six REQUIRES anchors are
present, including the original three `tests/gfx_xb10a_*.test.mjs` files. The box
contains a squashed snapshot at `9d74cbf` (`base`); the `b1e66857` object is not
available, so Git ancestry cannot be verified here. XB10a code is present and has
not been recreated.

Only the permitted QA tools, their tests/fixtures, documentation and one appended
KNOWLEDGE section are changed. Runtime, budgets and assets are unchanged.
There is no GPU timing, display colour or Gate B claim.

Browser evidence uses Chromium 156.0.8078.73, ANGLE/SwiftShader on CPU,
320×180 DPR1 with MSAA disabled and service workers blocked. The supplied assets
are lite. The existing box server also uses its logged full-to-lite and missing
asset fallbacks. T3 boots log a 404 for `assets/n2s/N1_body_male.glb`;
request cancellations during streaming are retained in session records.
These captures do not establish parity with the unavailable full asset set or
a hardware renderer. Software frame times are not interpreted as performance.

Evidence is written incrementally to `/work/evidence/xb10afufu/`.
`contract-gate.json` records all six anchors and matching test files; `scope.json`
checks the allowlist and that KNOWLEDGE only has one appended section. Copies of
the two unmodified tool sources are retained outside the repo.

Large raw image-result JSON files are stored losslessly as `.json.gz`, including
`settled-self/parity/comparison.json.gz` and both run summaries.
`json-archives.json` records byte lengths and SHA256 before/after compression;
round-trip equality was verified. `assess.mjs` reads either representation.

F1 adds a second final-tree boot at each profile and records exact self-control
comparisons alongside base/final comparisons. An unsuccessful self-control
cannot pass parity, even when base/final RGBA agrees. F2 records readable texture
identity and dimensions without supplying an allocation catalog or guessing sizes.

The settle extension requires eight consecutive completed rendered frames with
unchanged atlas/stream state, including drawn/required/resident/cached counts,
pending and schedulable jobs, slot owners and ready/born attributes. It waits for
facade installation, empty landmark/asset/sign/CITYX/handoff/horizon queues, and
the existing sign-fade and final-shadow gate. Required sign cell SHA256 records
help distinguish actual pixel changes from the cumulative `drawn` counter.
All image comparisons still require exact decoded RGBA and linked GLSL sets.

The unmodified probe ran first, with both roots pointing at this same runtime:

```sh
node tools/qa/gfx/xb10_probe.mjs --mode parity --base . --final . \
  --out /work/evidence/xb10afufu/original-self
```

Both T1 and T3 matched exact decoded RGBA in **24/24 views**. The historical
438-pixel `pano_071_h180` and 436-pixel `game_8` differences did not reproduce in
this pair of boots. This does not establish their historical cause. T1 also had
equal linked GLSL sets in 24/24; T3 had unequal sets in 24/24, so the original
probe correctly exited 1. One cached MeshStandardMaterial variant existed only
in the first T3 boot, SHA256
`e36bf988cc6f1b4b4f83eda9587667ebd1cbca3cea1cdd9be80aa9d8ecef60a0`.
`original-shader-gap.json` identifies its defines; the full source archives and
failure images are retained. Stable rendered counters alone did not guarantee
that boot program history agreed. A different cumulative atlas drawn count is
also insufficient to prove a difference in the currently displayed sign cells.

The updated run uses implementation commit `96f6b49`:

```sh
node tools/qa/gfx/xb10_probe.mjs --mode parity,counts --base . --final . \
  --profiles T1 --flags gfx2=1 --cells main-walk-high --limit 2 --smoke \
  --out /work/evidence/xb10afufu/settled-self
```

It always covers all 48 base/final and all 48 final/final comparisons. Count
limits affect the two count cells only. Original and updated output are separate;
`assess.mjs` writes `assessment.json` from their unmodified comparison records.

An additional diagnostic of the first two updated captures (base/control,
not a replacement for final/control) found matching exact RGBA, shader sets and
required sign cell pixels in all 24 views of **each** profile. The cumulative
atlas `drawn` difference was constant across each complete tour: control minus
base was **+13 at T1** and **−108 at T3**. For example, T1's first view recorded
319 versus 332 drawn, with identical required slot/pixel contents. `drawn`
increments at each installation (`js/shopsign_atlas.js:290`), while
`resetSignSlots` resets allocation, not that lifetime counter
(`js/gfx/golden_hook.js:31`). Its boot-history prefix is not a count of currently
displayed cells. These pairs are retained in `reference-diagnostics.json`;
`T1-reference-diagnostics.log` and `T3-reference-diagnostics.log` record the full
diagnostics. This rules out using a one-count `drawn` difference alone as evidence
of a current sign raster mismatch. It does not identify the historical pixel
differences' cause.

All 48 formal base/final and all 48 final/control comparisons have finished:

| Profile | Base/final exact RGBA | Base/final equal GLSL sets | Final/control exact RGBA | Final/control equal GLSL sets | Parity PASS |
| --- | ---: | ---: | ---: | ---: | ---: |
| T1 | 22/24 | 24/24 | 22/24 | 24/24 | 22/24 |
| T3 | 24/24 | 24/24 | 24/24 | 24/24 | 24/24 |

All captures passed the extended settle gate. T3 has deltaE 0 for every view in
both pairings, including `pano_071_h180` and `game_8`. The original probe's RGBA
also matched in its particular pair of boots; this run therefore does not
establish that the new gate caused T3's reproducibility. The two T1 failures
below are explicitly `NONDETERMINISTIC-CONTROL`, with independent base/final
`FAIL`. Pixel counts and bounds are identical for the two pairings:

| T1 view | Different RGBA pixels | Maximum byte delta | Difference bounds |
| --- | ---: | ---: | --- |
| pano_071_h180 | 495 | 12 | x131, y45, 170×39 |
| game_8 | 641 | 2 | x287, y79, 33×37 |

For pano_071, all three cameras, required sign slots and cell pixel hashes agree;
all linked shader sets agree too. Each capture passed eight consecutive stable
frames. The difference image localizes the mismatch to upper facade windows;
it is not explained by an unresolved sign job or different required sign pixels.
`T1-pano071-diagnostic.json` retains these readbacks and
`T1-pano071-diff.png` shows control/final/highlighted differences. Global seeded
RNG readbacks differ between boots; their causal role has not been established.
The stronger queue gate alone therefore does not guarantee reproducibility.
The probe correctly keeps both the control failure and the base/final failure,
with all three original PNGs in `settled-self/parity/failures/`.

A separate two-boot T1 diagnostic, selecting only `pano_071_h180`, reproduced
the same **495 pixels / max 12 / x131,y45,170×39** mismatch. Both boots settled
and closed without page errors. Its rays encountered the merged building mesh
`mrgm1_-2,-5`, material `cellAtlas`, texture `cellAtlas0` (2048×2048). The CPU
canvas hashes differ (`04abcf3c…` versus `20fe46be…`), as do uploaded level-zero
RGBA hashes (`723cd084…` versus `cf5456f8…`); framebuffer readbacks reported no
GL error. This identifies changing atlas contents in the reproduced case,
beyond a cumulative sign counter. It narrows investigation to the cell atlas;
the originating paint/packing step and the exact affected atlas region remain
unproven. Raycasts also intersect alpha-cutout leaf triangles and do not by
themselves identify the visible fragment. `texture-diagnostic.mjs`, its
`texture-diagnostic/summary.json` and both original PNGs retain the full evidence.
This selected-view diagnostic supplements the full tour and does not replace it.

All four T1 count windows completed 60/60 rendered frames. Each has
`unknownTextures=1` and `unknownTextureCountMatches=true`, with the same readable
identity below:

| Cell | Flag | Completed frames | Unknown texture | Memory rows |
| --- | --- | ---: | --- | --- |
| C1_main_walk | gfx2=0 | 60/60 | hp-tree-leaves | UNMEASURED |
| C1_main_high | gfx2=0 | 60/60 | hp-tree-leaves | UNMEASURED |
| C1_main_walk | gfx2=1 | 60/60 | hp-tree-leaves | UNMEASURED |
| C1_main_high | gfx2=1 | 60/60 | hp-tree-leaves | UNMEASURED |

```json
{
  "uuid": "00000000-0000-0000-0000-000000000000",
  "name": "hp-tree-leaves",
  "reference": "scene.children[354](tree_pits).material.map",
  "sourceLabel": "hp-tree-leaves",
  "width": null,
  "height": null,
  "depth": null,
  "rawBytes": 0,
  "gfx2": false
}
```

This is the observed UUID, not a generated substitute. `js/trees.js:2450`
clears the leaf atlas image after upload, explaining why dimensions cannot be
read by the estimator. The probe identifies the allocation without inferring
its size. No catalog was supplied; `gpuMemMiB` and `gfx2TexMiB` correctly remain
`UNMEASURED` in every window. XB10b must supply the allocation provenance/catalog.

The updated probe used seven sequential contexts in one Chromium process;
all closed, with no fatal exception and no page errors. The enabled T1 count
session recorded one shader compile console error: a MeshStandardMaterial
multiplies vec3 `totalEmissiveRadiance` by vec4 `vColor` (fragment line 1720).
The logged error excerpt is retained in its session record. No runtime shader fix is
in this QA-only scope, and these count windows do not establish functional or
budget acceptance for the enabled renderer. The probe exited 1 with parity and
memory failures preserved. Combined mode/Gate B was not run.

The required acceptance command passed **67/67**, zero failures/skips:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 \
  tests/gfx_xb10a_*.test.mjs tests/gfx_golden*.test.mjs \
  tests/gfx_gallery.test.mjs tests/gfx_perf_gate*.test.mjs tests/gfx_budget*.test.mjs
```

`acceptance-final.log` records the final rerun (67 pass, zero fail/skip), the
command and the four matched XB10a test files
(the three originals and the new control test). Tests exercise late atlas work,
consecutive-frame reset, facade timeout/cleanup, exact/control verdicts, two
fresh final boots and persisted comparison/failure files, unknown texture
metadata, and the real browser audit callback with synthetic texture objects.
Synthetic images/measurements are labelled fixtures, not browser evidence.

`git diff 9d74cbf --check` and the scope audit pass. The audit verifies the eight
changed paths against the allowlist and checks the original KNOWLEDGE bytes are
an unchanged prefix followed by exactly one XB10aFUFU section. Exported
`runProbe`, `validateBundle`, `validateGateB` and CLI flags are preserved.

F2 identity reporting is complete. F1 supplies the stronger gate and the required
fail-closed self-control fallback; the originating T1 cell-atlas variation is
not isolated, so a blanket reproducibility claim is not supported. XB10b should
retain the control and investigate its failing views before claiming parity.

STATUS: PARTIAL
