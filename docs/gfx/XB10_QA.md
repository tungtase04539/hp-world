# XB10 QA contracts

XB10a repairs QA only. Production images still use `golden.mjs` and `gallery.mjs`;
performance still enters through `perf_gate.mjs`. No runtime file, budget, asset pin,
camera pose or default product flag changes here. The only scene changes are
C4/C8 variant = 2026-06-20 (XD6 sunset), C7 variant = 2026-12-28 (XD4 seasons).
C7 main remains 2026-06-10. The existing date assertion uses only these dispatched
date leaves and an authority comment; the host E10 ownership list must retain
that exact test scope. Upstream camera owners retain all pose work.

## Real-clock golden performance

```sh
node tools/qa/gfx/perf_gate.mjs --views golden --pairs 5 --tier 3 --profile T3 \
  --a-root . --b-root . --flags-a gfx2=0 --flags-b gfx2=1 \
  --viewport 1920x1080 --oled-care off --out /absolute/evidence/T3
```

The default is all 48 C1–C8 × main/variant × walk/bike/high cells. Use
`--golden-set main-walk-high` for the 16-cell supplementary viewport run. `--limit`
is diagnostic only. `--flags-a`/`--flags-b` default to empty and accept just one
`gfx2` query parameter. An empty flag appends no bytes to a d13/std URL; their
defaults and CSV schema 5 are unchanged. Remove inherited `HPW_QA_EXTRA` before
golden runs. Other existing runner switches, including phone emulation,
`--hide-sys` and `--compare-d13`, retain their purpose.

`xb10_perf_golden.mjs` is the adapter behind that entry point. It resolves cameras
using `resolveCamera`, LM and terrain ground height. Phone yaw/FOV overrides apply
first. Bike eye and target remain distinct. `conditionToHook` supplies time,
calendar date and wetness. Wetness is applied after each weather update; pin
readbacks must match after measurement. Traffic and NPC simulation run with seed
314159. The image hook, virtual clocks and simulation pausing are forbidden here.

Hardware uses at least five ABBA groups. Each window follows at least 1.8 seconds
of real settle and waits for at least 60 completed `rendered` events. Render and
memory scans have real deadlines. Cooperative `bytes()` must finish with
`pending=false` and finite `measuredAt`; initialized zeroes are not measurements.
All shadow/post/other/total values remain in raw windows, rather than just the
last composer pass.

The software exception permits `--pairs 1`, groups AA/BB into exactly two
sequential boots when the roots share a flag-off baseline, and labels every timing
row `UNMEASURED-BOX`. Golden servers use ports 18270/18271 via existing
`startServer`. Only explicit software runs may substitute missing full GLBs with
their supplied lite twins; `assetFallback` and every missing request are retained.
Host runs have no asset fallback. Full-profile memory after a lite substitution
needs explicit full-residency accounting or remains `UNMEASURED`.

Outputs are the unchanged `perf.csv` schema 5 and `summary.json`, plus mandatory
`windows.json` (`hp-xb10-windows/1`). Its `records[]` contain a unique key including
run, side, viewport and cell; run/pair/order/side; source identity; flags; expected
pins/pose; actual pin readback, GPU/tier/profile; settle; completed-frame count;
the raw `window` and `bytes`; texture audit; same-profile flag-off `baseline`
program record; unmodified `evaluation`; explicit per-budget `rows`; corrected
window and estimate sources; frame proxy; and retained errors. Baseline-only
windows are retained and keyed too. Different source trees get separate flag-off
baselines. No CSV omission can erase a missing memory or program row.

## CPU probe

```sh
node tools/qa/gfx/xb10_probe.mjs --mode parity,counts \
  --base /absolute/base --final . --profiles T1 --flags gfx2=1 \
  --cells main-walk-high --limit 2 --smoke --out /absolute/evidence/probe
```

`runProbe(options)` accepts the same camel-free option names as the CLI, with
`mode`/`profiles` either CSV strings or arrays. Modes are `parity`, `counts` and
`combined`; one Chromium process serves the entire requested list. Contexts are
sequential, teleporting between cells. Parity boots base, final-control and final
at each profile; the latter two use the same final root, URL, seed and view order
in separate fresh contexts. Counts retain one boot per tree/profile/flag. The
final T1-on counts session also serves combined checks. CPU Chromium uses the
system paths and SwiftShader arguments from `/opt/box/game-shot.mjs`, service
workers blocked, 320×180 DPR1 and logged MSAA disablement. This CPU footprint
keeps the standard 16:9 projection and full view/profile matrix; it is not a
native host render preset. No browser starts on
module import. The output always has `parity/`, `counts/`, `combined/` and a root
`summary.json`; per-mode results are `comparison.json`.

Parity always compares all 24 `views_std.json` views at **exactly T1 and T3**, with
`gfx2=0`, irrespective of `--profiles`, `--flags`, `--cells`, `--limit` or `--smoke`.
It reuses the golden plan/clock/hook and existing canvas screenshot/PNG decoder.
Actual GLSL submitted to linked WebGL programs supplies the SHA256 set, never
`program.cacheKey`. Each comparison retains source-set and decoded RGBA hashes,
size, settle and pixel difference. Exact RGBA equality implies deltaE 0 in this
comparison; it is not a display colour measurement. Compressed source records
are `*-sources.json.gz`, including the control boots. Reference PNGs are retained
until their final comparison; passing captures are removed. A failed comparison
retains base, control and final PNGs under `parity/failures/`.

`parity/comparison.json` contains `selfControl` (`hp-xb10-self-parity/1`): final
source identity, the two boot roles, and all 48 T1/T3 view comparisons. Each entry
retains both capture records, decoded RGBA differences, actual GLSL-source-set
equality, settle status and `deltaE` (0 only for exact RGBA). The ordinary
`comparisons[]` still records base versus final in `rgba`, `programSourcesEqual`
and `deltaE`; `baseVsFinalPass`/`baseVsFinalStatus` report its independent verdict.
The `selfControl` summary on that row and `label` describe the control outcome.
Any pixel or program-source mismatch between final-tree boots receives
`NONDETERMINISTIC-CONTROL`, and the affected profile/view is listed separately in
`nondeterministicViews`. Missing or unsettled controls are
`UNMEASURED-CONTROL`/`UNSETTLED-CONTROL`. None of these labels can pass parity,
even if base versus final happened to agree. A deterministic control leaves the
base/final comparison labelled `PASS` or `FAIL`. No tolerance is applied.

XB10b reads `parity.deterministicPass` next to `nondeterministicViews` as a
supplementary regression result. It requires exactly one comparison for each of
the 24 standard views at both T1 and T3, and settled self-controls throughout.
Every deterministic view must have label `PASS` and exact base/final RGBA and
GLSL equality. Only views labelled `NONDETERMINISTIC-CONTROL` are excluded from
that regression verdict. Missing, duplicate, extra or unrecognised views, and
missing/unsettled controls, make it false; an empty or interrupted run cannot
pass. XB10b must retain the excluded list and independent `baseVsFinalStatus`
for follow-up. `parity.pass` remains the strict acceptance result: it requires
all 48 exact base/final comparisons **and** all 48 passing self-controls.
`deterministicPass:true` never waives a failed strict parity result. The existing
`classifyParity(comparison, control)` signature and `selfControl` flow are kept.
A complete matrix of 47 deterministic `PASS` rows and one settled
`NONDETERMINISTIC-CONTROL` row can therefore have `deterministicPass:true` and
`parity.pass:false`; XB10b must retain that strict failure.

Parity pages alone intercept `/js/cellsink.js` and wrap the exact
`sink.settleTextures(dead);` anchor with a private LCG seeded at 314159. The
source must contain that anchor exactly once; otherwise the probe fails before
navigation. `Math.random` is saved/restored with `try/finally`, including paint
errors. This isolates lazy cell-atlas paint from earlier boot RNG consumption.
The repository's runtime source is unchanged, and the same injection applies to
base, control and final parity boots. `sessions[].cellAtlasInjection` records the
source/injected SHA256, seed, anchor count and route requests; an unused route
also fails the probe. Standalone count/performance pages do not install it.

Each parity capture (including `base`, `selfControl.reference` and
`selfControl.repeat`) retains `cellAtlas` (`hp-xb10-cell-atlas/1`). Its `pages[]`
contain texture name, scene/material reference, observed dimensions and SHA256
of CPU canvas RGBA read with `getImageData` while the clock is held. Shared pages
are deduplicated by object identity. Unreadable pages retain a null hash and
error with `complete:false`; no pixel data is invented. These hashes diagnose
paint reproducibility, including `cellAtlas0`; they do not replace exact image
comparison or constitute GPU readback, display colour or timing evidence.

The parity settle gate combines the existing stream/sign-fade/final-shadow gate
with **8 consecutive completed rendered frames** of unchanged atlas and stream
state. It checks atlas drawn count, pending and still-schedulable jobs, resident
counts, slot owners, ready/born attributes, CITYX keys/residency, horizon draws,
programs and render counts. Landmark, asset, sign, CITYX/handoff and horizon
queues must be empty, and `fabricAtlasInfo()` must confirm the facade worker
has installed its atlas. Changes or new work reset the consecutive-frame count.
`settle.atlasStream` retains frame samples, the final snapshot and scheduling
clock; an empty in-flight queue or stable total draw count alone is insufficient.
Its `signPixels` records required sign IDs, slots and SHA256 of their readable
CPU cell pixels while the clock is held. `drawn` is cumulative since atlas
creation, including boot and previous views: a different total alone does not
prove that currently rendered sign pixels differ. Pixel hashes are diagnostic;
the parity verdict still compares the exact decoded canvas RGBA and GLSL sets.
The virtual clock is held only after both gates succeed (or the deadline fails).
Two matching boots are a reproducibility control for that run, not a guarantee
about every future boot or hardware renderer.

`--diagnostics` adds parity-only observations without changing this matrix or
its verdicts. A second source route intercepts `js/shopsign_atlas.js` at the
single exact `stats.drawn++;` anchor. It records each accepted installation's
sign ID, slot, cumulative count, scheduling time, stored born value, warmup flag
and required/prefetch state. Anchor drift or an unused route fails closed;
`sessions[].signTraceInjection` retains both source hashes and the request count.
Per-boot `*-sign-installs.json.gz` files retain the events from boot onward and
the `[from,to)` event range ending at each of the 24 standard captures. Each
capture's `signInstalls` references that file and range. No counters, slots,
worker jobs or fade values are reset by this observer.

At T3 `game_8`, diagnostics also write `*-game_8-render.json.gz`, referenced with
its compressed-file SHA256 in `renderDiagnostic`. The acceptance PNG is saved
first. With the clock still held, the diagnostic records scene/AO/blur/composer
colour buffers and postprocess uniforms, then observes one additional render.
For the rectangle x287,y79,33×37 in the 320×180 PNG, it retains the exact colour
hash after each submitted scene draw. Draws that change those pixels retain
actual linked-program uniform values, material/depth/blend state, transforms,
geometry/instance-attribute hashes and source texture references. Viewport
coordinates convert the PNG's top-left origin to the framebuffer's bottom-left
origin. Source textures retain readable CPU hashes and GPU mip hashes from
temporary framebuffer attachments; unsupported or failed reads retain errors
and null hashes. Renderer methods, render target and framebuffer bindings are
restored even on failure. These observations help locate alpha/depth effects
that raycasts cannot establish. They do not replace the original PNG/GLSL
comparison, measure performance or waive a strict failure.

Only parity uses frozen visual phases. Before a reused off session provides count
baselines, the image hook is released, native clocks/rAF restored and stats
restarted. Parity temporarily freezes `Timer.getDelta` and `Clock.getDelta` at
zero; streaming time still advances through the existing golden clock. Every
touched timer is reset on the native clock before reuse; the immutable boot
`perfstatic` flag is never enabled. The VM regression exercises both clock APIs
and the actual image-to-count reset. On sessions warm the matching standard-view shader history when the
baseline came from parity. Counts and performance use real clocks throughout.

Counts default to 16 main walk/high cells × T3/T2M/T1. `--cells all` selects 48;
`--limit N` and `--smoke` affect counts only. The enabled flags default to `gfx2=1`
and may explicitly name the combined subsystem selection. A same-profile flag-off
completed window supplies `sample.programsBase` to the authoritative `evaluate`.
Raw and corrected bytes and their sources stay together. The six count rows are:

| Budget key | Raw source |
| --- | --- |
| callsTotal | `window.callsP95.total`, including every render pass |
| callsMain | `window.callsP95.main` (not applicable to T0) |
| trisTotal | `window.trisP95.total`, including shadow/post/other |
| programsOverBase | `max(0, programs - programsBase)` on the same profile |
| gfx2TexMiB | completed bytes estimate or documented allocation catalog |
| gpuMemMiB | completed texMiB + geoMiB + rtMiB estimates |

The raw count window merges completed `bytes()` fields; its earlier memory values
remain under `memoryAudit.bytesAtWindowCutoff` alongside the unmodified final
`bytes` record. This distinguishes a completed measurement from initial values.

Unknown textures or compressed arrays require explicit catalog allocation records,
including source and corrected totals; otherwise both affected memory rows remain
`UNMEASURED`. Zero memory with no finite scan timestamp is never accepted. T0 keeps
only applicable rows. Frame/CPU/GPU timing is `UNMEASURED-BOX`; frame proxy is
separately labelled. A missing applicable count value fails even a smoke run.
`--smoke` permits recording inherited over-budget values for **XB10a only**, retains
their `FAIL` rows and emits `SMOKE-NOT-ACCEPTANCE`. XB10b/XB10c must use strict
counts; no exit code can convert a smoke result into a budget PASS. Record actual
flag/module state: pre-X0d builds do not establish combined integration.

For each completed window, `memoryAudit.unknownTextureDetails[]` names the
unknown textures alongside the existing `unknownTextureIds` and raw
`unknownTextures` count. Details include UUID, texture name, scene/material
`reference`, readable width/height/depth, source UUID/label, image type,
format/type and gfx2 tag. `sourceLabel` uses a readable image URL, authored source
label or texture name; the reference can identify an unnamed released canvas.
Unavailable dimensions/labels remain `null`. `rawBytes:0` is the estimator's
unknown sentinel, never a claim of zero allocation or an inferred replacement
size. `unknownTextureCountMatches` compares the audit's unique texture count
against the completed raw scan; a mismatch remains visible for follow-up.
These fields are retained in probe `counts/comparison.json` and golden
`windows.json`. XB10b supplies allocation provenance and sizes through the
catalog below, selecting measured textures by `name` and/or the exact observed
`reference`. Naming an unknown texture does not make its memory rows measured.

The XB10aFUFU box audit identified `hp-tree-leaves`, referenced by
`tree_pits.material.map`. The tree atlas deliberately clears `texture.image`
after upload (`js/trees.js:2450`); its readable dimensions are consequently null
in the audit. Its observed UUID `00000000-0000-0000-0000-000000000000` is a
placeholder and cannot select an allocation. XB10b must attach the allocation
provenance/catalog entry for the measured tier and source using
`name:"hp-tree-leaves"` and/or the exact reference copied from the audit, with
no placeholder `uuid` field. The unknown sentinel is not an empty allocation.

Both golden performance and the probe accept optional `--catalog <json>`
(`runProbe({catalog})` also accepts the parsed object). This is explicit input,
never a guessed repair. Schema `hp-xb10-allocation-catalog/1` contains `source`,
`allocations[{name?,reference?,uuid?,kind,rawBytes,bytes,gfx2}]`,
`unknownTexturesAccounted` and four corrected MiB totals. Kind is texture,
geometry or renderTarget. Observed unknown/compressed textures are matched by
name/reference; all supplied selector fields must match. A name alone is allowed
only when it identifies one observed texture. Ambiguous names require a unique
exact reference. Duplicate/overlapping allocations, missing texture coverage,
an audit count mismatch or any all-zero UUID selector leave memory unmeasured.
Meaningful UUID selectors remain supported for older measured-run catalogs and
additional explicit full-residency allocations; UUIDs need not survive a reboot.
Each unknown's `rawBytes` must be 0 and each compressed array's must equal its
raw audited estimate. Corrections must equal raw totals plus the recorded
allocation differences. Full-profile lite fallback additionally
needs `fullResidency:true`, the same `assetsSha` and nonempty allocations.
Exact input bytes are retained as `allocation_catalog.json`, hash referenced from
each affected record, with no replacement of a retained different catalog.

Combined mode uses T1 and a 60-second real-clock mounted drive. Optional
`--checks tests/fixtures/gfx_xb10b/probe_checks.mjs` loads a repository module
exporting `async probeChecks({page,profile})`; it may use the existing live page.
It must return this shape, with observed evidence for every required check:

```json
{"schema":"hp-xb10-probe-checks/1","checks":[
  {"id":"singleLibrary","pass":true,"evidence":{"observed":"..."}},
  {"id":"patch","pass":true,"evidence":{"observed":"..."}},
  {"id":"exposure","pass":true,"evidence":{"observed":"..."}},
  {"id":"solar","pass":true,"evidence":{"observed":"..."}}
]}
```

The example is a schema illustration, never acceptance evidence. Missing,
duplicate, failed or empty-evidence required checks reject combined mode. Without
a module the drive can be retained, but combined checks remain unmeasured and the
mode fails. XB10b supplies the test fixture; XB10a adds no runtime instrumentation.

## Raw bundle validation

`validateBundle(bundle, {root, candidate, requireComplete=false})` and
`validateGateB(record, options)` are synchronous and return
`{valid,complete,issues,rows}`. `valid` describes integrity, provenance and coverage;
`complete` means all applicable technical gates have measured passing results.
Candidate B must meet the new budget. A retains its measured legacy cap and every
actual row; it need not meet the new limits for B. Both sides need valid identity/pins,
sufficient samples and fully recorded applicable measurements. Null aggregate
`evaluation.pass` logic never substitutes for individual rows.

The bundle schema is `hp-xb10-bundle/1`:

```text
round: 1 | 2
candidate: {commit, assetsSha, scenesSha256, lookSha256}
captures: [{render: pc|phone, flags, manifest: relative/path/manifest.json}]
performance: [{profile, method: host|emulation|software, file: relative/perf.csv}]
files: [{path: relative/raw/file, sha256}]
sourceIdentity: [{source: canonical/repo/path, path: relative/snapshot, sha256}]
owner: optional original owner reference
```

`sourceIdentity` stages exact code bytes needed to verify source hashes and asset,
scene and look pins; direct inventory paths or a `source/` prefix also work for
canonical source snapshots. Every referenced raw file must occur in `files`, with
its actual SHA256, including PNGs, manifests, CSV, summary, `windows.json` and source
snapshots. Paths are relative to the **raw bundle root**. Absolute paths,
traversal, duplicate entries, symlinks/escapes and unverified references are invalid.
Validation only reads raw files. An existing source/asset pin is never rewritten.

Each pc/phone × before/new capture must record all 48 cells: 192 PNGs for complete
evidence. A failed capture has its own retained error entry and makes completion
false; a missing cell is invalid integrity. Identity, flags, seed, GPU/profile,
source hashes, conditions, readback pins, settle and same-render paired poses must
agree. Keep errors and lite fallbacks. Software captures cannot satisfy hardware
gates. Existing `hp-golden-run/1` manifests are consumed without rebasing paths.
Missing native profile metadata stays unmeasured. A host may use the existing
`afterShots` callback of `runCapture` to retain `hp-xb10-device/1` in a separate JSON file,
then reference it with `captures[].device`. It records head/render/label, actual
GPU/tier and `resolveProfile` profile/source from that same page; GPU/tier and
capture identity must match the original manifest. Original manifest bytes remain
intact. Host render viewport/DPR must match the scene presets, and decoded PNGs
must pass the existing nonblank-image thresholds.

Performance `file` normally points to schema-5 CSV; its sibling must be named
`windows.json`. A diagnostic input may point directly to `windows.json` too.
Raw keyed windows, baseline provenance and per-row `evaluate` values must agree
with CSV. Actual URL flag/profile/tier/dynamics readbacks must agree with recorded
metadata; absent readback or a profile inferred only from tier stays unmeasured.
Complete evidence needs 48 cells and five full ABBA groups for each
T3/T2/T2M/T1 profile. Supplementary 16-cell files do not replace the main gate.
Missing GPU timers retain `UNMEASURED` and a separate vsync-off frame proxy with
16.7 ms limit; that proxy never becomes GPU PASS. Desktop phone emulation is not
a real phone. XH0/XH2 own real-device bench and soak.

```sh
node tools/qa/gfx/xb10_bundle.mjs --bundle /raw/root/bundle.json --out /validation
node tools/qa/gfx/xb10_bundle.mjs --gate-b /raw/approval.pending.json \
  --bundle /raw/root/bundle.json --owner /original/owner-export.json --out /validation
```

Both commands write `validation.json`. `--bundle` exits nonzero for invalid
integrity, but valid diagnostic bundles can exit zero with `complete=false`.
Inspect the result explicitly. `requireComplete:true` additionally rejects
incompletion through the API. Round 2 copies the **whole original root** beneath
`round1/` and calls validation with `root` set to that directory. Do not prefix or
rewrite paths inside any original manifest.

## Host images and owner Gate B

The host uses existing `golden.mjs` for each render and flag side. Existing
`gallery.mjs` has one before slot, so generate companion pc-before and phone-before
pages, compare corresponding render profiles and retain every warning. Host-only
generated HTML may label and link those pages, deduplicate only byte-identical
derivatives and namespace verdict storage by candidate + bundle SHA + round.
Preserve raw PNGs/manifests, enforce the combined 60 MB/250-file gallery limit,
and include only self-made game renders. Reference images are not gallery cells
or colour samples. No publishing or messages to others are part of this job.

Owner record schema `hp-gfx-gate-b/1` has `decision:"approved"`, round,
`ownerExportSha256`, `ownerDate`, eight distinct `scenes[{id,verdict:"duyet"}]`, the
same candidate tuple and `bundleSha256`. The validator requires original owner
bytes (`options.owner`: Buffer, file path or original text), exact original
`options.bundleBytes`, the parsed `options.bundle`, and a host attestation:

```text
hostAttestation: {
  by, receivedFromOwner: true, reviewedCandidate: <candidate tuple>,
  bundleSha256, gallerySha256, ownerSource: <original relative filename>, attestedAt
}
```

The host is the provenance boundary for receiving an authentic owner export and
binding the actually reviewed gallery/candidate. Gallery exports alone contain no
candidate digest. A structurally valid test fixture is not evidence of human
approval. Reject stale identity, mismatched bundle hash, 7/8 decisions, templates
or absent attestation. Only after round 2 may explicit written acceptance of all
eight scenes replace the export; keep the original text and an exact
`ownerAcceptance:{quote,source,sha256}` matching the attested original file.
Owner validity and technical completion remain separate. No tests, successful
command or unavailable timing imply owner approval.

Written acceptance must state a current, unconditional approval. Negation, a
promise to approve later or approval conditional on more changes is rejected.
Keep the full original line around a quoted acceptance; a quote cannot remove
its negation. Unrelated wording such as no further changes required can accompany
an explicit approval.

Only the HOST writes `docs/gfx/gate_b_approval.json`, after receiving and validating
the actual original. XB10a creates no approval record. Host handoff still needs
full/lite pinned assets, exact merged candidate and look identity, native viewport,
real GPU runs with the existing GPU lock, OLED Care owner action, complete images
and clips, diagnostics/tour, strict counts, raw bundle, paired galleries and owner
input. Unmeasured rows stay unmeasured.

## XB10aFUFUFUFFU follow-up (2026-11-06)

The T3 `game_8` residual is the repeating texture on `hd_cleared_dirt`.
`js/world.js:1907` paints it immediately through ordinary `makeTex`, using five
shared `Math.random()` calls per iteration at lines 1910–1912. It is painted
before cell-sink recording and is not one of the seven `cellAtlas` pages. The
minimal runtime fix belongs to this callback in **world.js**, outside this job's
allowlist; no runtime source has been edited.

Two fresh final-tree T3 contexts replayed all 24 standard views in their original
order. Both settled at every view. They match exactly at 23/24 views; `game_8`
differs at 9 blue-channel pixels, max delta 1, bounds x302,y86,17×27. This is
inside the earlier x287,y79,33×37 rectangle; the earlier 419/641-pixel failures
remain historical failures. All 24 camera records, required sign-cell hashes
and seven CPU cell-atlas hashes match. Sign drawn totals differ by 12 from the
first view onward (332/320), ending at 2206/2194. That offset predates the first
pixel mismatch, which occurs only at view 24.

At the rectangle, the first differing submitted draw is `hd_cleared_dirt`, draw
29. Immediately after it, 86 half-float colour pixels differ; 71 survive into
the scene target. Its transform and material settings agree (allocation IDs
91/93 differ). AO and blur buffers, postprocess uniforms and exposure agree
exactly. The later sign draw changes zero pixels in the rectangle. All retained
framebuffer reads have GL error 0.

A separate fresh-boot `game_8` pair confirms the texture cause: 501 pixels,
max delta 2, at exactly x287,y79,33×37. The dirt canvas CPU hashes are
`d6c3d7ced2a28eb399afd196f92384407b810d56d1590fa13c72038dbd092d12` and
`e3e1640737e31dba015555b6e53806626b23b92ccaa2e85372139ac1a28095f9`.
GPU mips 0–7 also differ; mip 8 agrees. Geometry/instance bytes, submitted GLSL,
actual bound-program uniforms, material settings, transform and postprocess
state match. Thus the difference already exists in the painted texture, before
postprocessing. The supplementary pair uses C1 warmup followed directly by
`game_8`, and does not substitute for the full-history pair above.

The sign count path is `receive` → `pump` → `install`
(`js/shopsign_atlas.js:234`, `:294`, `:268`), with startup `warmStep` at line 346.
Accepted owner/version-matching
packets set `aSignBorn` at line 287 and increment `stats.drawn` at line 290.
The diagnostic trace retains one event per actual increment. In the
supplementary unmodified boots, warmup has 86/90 installs while `warming=true`;
before golden application totals are 90/94 with two jobs still pending.
`resetSignSlots` consequently returns false; C1 drains to 106/107, then
`game_8` installs the same 20 cells, yielding 126/127. Every event count equals
the reported drawn count. These are cumulative accepted installs, including
startup and prefetch. Idle resets (`js/gfx/golden_hook.js:32`) clear owners,
ready values and mesh count but retain `born` storage and `stats.drawn`.
Inactive slots above `mesh.count` are not submitted, and the shader also clips
`aSignReady<0.5` (`js/shopsign_atlas.js:205`). Resetting historical born values
or forcing the counters equal would not repair the dirt pixels.

The minimal owner fix is a private RNG inside the dirt paint callback, replacing
only its five `Math.random()` call sites with `dirtRandom()`. Keep the existing
900 iterations, palette, rectangle sizes and texture settings:

```js
let dirtSeed = 314159;
const dirtRandom = () => {
  dirtSeed = (Math.imul(dirtSeed, 1664525) + 1013904223) >>> 0;
  return dirtSeed / 4294967296;
};
```

This makes the paint independent of RNG consumption before the callback. The
browser experiment and proposed diff are evidence only; the shipped probe
continues to observe the unmodified dirt source. No tolerance, view exclusion,
counter normalization or new runtime flag is used.

Two fresh T3 boots with the private-paint experiment produce **exactly equal
`game_8` images**, zero differing pixels, and equal CPU dirt pixels plus all nine
GPU mip hashes. Their CPU hash is
`40218ec7c5400056c09183ada97f4c3044c1ff1d694046c6a0f51bba56828203`.
Their sign totals still differ, 127/126. Geometry, GLSL, actual uniforms and
postprocess state remain equal. Across all four supplementary boots the
diagnostic render preserves the original PNG exactly, and every target/draw/mip
read reports GL error 0. This validates the local paint fix for the affected
view; it does not establish a new T1+T3 strict acceptance result. After the
runtime owner applies the fix, rerun the complete base/control/final matrix at
both profiles. The probe's strict verdicts continue to reject the unmodified
runtime's reproduced mismatch.

Actual box base: `d0eb6f6755b0dfea5cba2c490b130810c4ac4fcf` (archive root).
The requested host merge `ba10eec2` is unavailable as a Git object here; no host
ancestry is asserted. The browser is Chromium 156.0.8078.73, tier/profile 3/T3,
SwiftShader, 320×180 DPR1, MSAA 0, blocked service workers and recorded software
asset fallbacks. Every navigated boot retains the known full-asset
`/assets/n2s/N1_body_male.glb` 404 and aborted requests. There are no page or
console errors; this is not a full-asset, hardware timing or display-colour
acceptance run. T1 was not rerun in this diagnosis.

Evidence is `/work/evidence/xb10afufufuffu/`: `replay.mjs` and its two full
histories, `history-T3.csv`, `history-summary.json`, `residual-crops.png`, the
supplementary `targeted.mjs`/`targeted-fixed.mjs` scripts and per-boot render
archives, `targeted-comparison.json`, source identities and preservation checks.
The initial experimental source route rejected an ambiguous anchor before
navigation; its failed summary/log remain intact. The corrected route includes
this lot's base fill colour in the unique anchor. `minimal-runtime-fix.diff` is
a proposed owner patch only; `git apply --check` passes and the runtime remains
untouched. CPU-unreadable image bitmaps retain null hashes/errors; their GPU
mips were read directly.

Validation command:

```sh
node --test --test-concurrency=1 tests/gfx_xb10a_*.test.mjs
```

Baseline: 42/42 pass. Updated: **47/47 pass**, no failures, skips or cancellations.
New tests cover accepted/stale packet observations, anchor drift, full matrix
preservation, actual buffer/source hashes, draw-time attribute snapshots,
coordinate conversion, renderer/framebuffer restoration and failed reads.
`classifyParity`, `deterministicParityPass`, the `nondeterministicViews`
assignment and the `hp-xb10-bundle/1` declaration line remain byte-for-byte
unchanged. No threshold is relaxed.

STATUS: PARTIAL — root cause and validated minimal fix documented; runtime owner
application and complete strict acceptance remain open.
