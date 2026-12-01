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

The XB10aFUFUFUFFU residual diagnostic also observes `renderBufferDirect` on
the last completed `game_8` frame in every base/control/final parity boot. It
keeps world draws whose projected geometry bounds overlap the previously observed
320×180 bbox `{x:287,y:79,width:33,height:37}`, plus observations from other
cameras, including fullscreen post draws and shadow submissions with no scene.
Bounds are conservative (including uncertain boxes crossing the near plane);
they identify candidates, not exact fragment coverage. Instanced bounds retain
the candidate instance indices. Only `world:true` draws use this bbox filter;
other cameras use a different pixel space and have `world:false`.

Each `*-game_8-draws.json.gz` (`hp-xb10-draw-audit/1`) records ordered draws,
scene references, geometry/index byte hashes, world matrices, material state,
actual linked-program uniform values after submission, depth/blend/viewport
state and GPU texture mip hashes, including implicit environment and shadow
textures. GPU-only geometry attributes retain null hashes and explicit errors.
The observer forwards every original draw
and never renders another image. After the ordinary PNG capture, it reads
color texture storage through a temporary read framebuffer, restoring the
previous read framebuffer and pixel-pack-buffer bindings in `finally`.
Unsupported/unreadable texture levels retain errors, without invented hashes.
Observer failures, unavailable CPU raycasts and diagnostic exceptions remain
in the compressed evidence; they cannot interrupt an original draw or change
the independent RGBA/GLSL and control verdicts.
Scene/AO/blur/composer targets retain the bbox values in their readable GPU
type, including floating point intermediates before tone mapping and dither;
type 5131 (`HALF_FLOAT`) retains raw uint16 IEEE binary16 words, while type 5126
(`FLOAT`) retains float32 values. Coordinates in these readbacks use a bottom-left
origin. Each capture's
`drawAudit` links and hashes its compressed diagnostic. Ray hits at the bbox
center and two corners help identify the candidate geometry.

The same file retains all sign slot owners, wanted/ready/born values, submitted
instance range and instance matrices. `stats.drawn` increments only after a
generation-valid packet is installed (`js/shopsign_atlas.js:268–290`); worker
completion and prefetch history affect this cumulative counter. The existing
per-view reset (`js/gfx/golden_hook.js:32–37`) clears owners and ready values and
sets `mesh.count=0`, while historical born/matrix storage remains. Consequently
an inactive born difference alone does not establish a rendered difference.
The `cellsink.js:958` interception concerns lazy facade paint, a separate path.
Both final boots still traverse all 24 standard views in order, retaining the
settled per-view atlas snapshots for history comparison. The observer is
removed when the parity clock is released for a count session. These diagnostics
do not alter image thresholds, classification, supplementary verdict semantics
or the bundle schema.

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

## XB10aFUFUFUFFU investigation (2026-11-06)

The 320×180 `game_8` bbox `{x:287,y:79,width:33,height:37}` is a cleared
ground plot at Hoàng Diệu port, rather than upper-floor windows. The center ray
hits world `(335.11,2.06,-894.67)`, on `mrgm0_1,-5` after static merging. Its
map transform is exactly 22×9, matching `hd_cleared_dirt` in
`js/world.js:1894–1909`. This canvas is painted before the cell-sink block and
is not one of the audited `cellAtlas` pages. Its five `Math.random()` sites
(`js/world.js:1897,1899`, 900 speckles) consume the shared boot RNG.

The new T1 capture reproduced the old bbox: 628 changed pixels, max channel
delta 2, with base/control exact and both comparisons against final failing.
All submitted draw uniforms, material/depth/blend state, readable geometry byte
hashes and lighting matched. The dirt texture's GPU mip levels 0–6 differed; its
1×1 mip matched. One additional anonymous map also differed; the other eight
observed textures matched. The extra map belongs to the Hội nghị body's
66×11.5×18 box (`world.js:2035–2041`), verified by matching its position/normal/UV
and index byte hashes. Its opaque 68×1.1×20 roof covers it in this strictly
top-down view. Bbox crops and ray hits identify the visible dirt
surface. No sign draw intersects this bbox. Its left edge is already about
480m horizontally from the aerial camera, beyond the sign shader's 250m cutoff.

Across the full 24-view T1 final/control history, the drawn counter offset was
−89 throughout, and all corresponding per-view installation deltas matched.
At `game_8`, owners/ready values matched and born differences were in inactive
slots 128 and 133–135. This is historical storage from earlier views. The
counter path is `shopsign_atlas.js:268–290` (valid packet → CPU/GPU upload →
instance transform/born/ready → `drawn++`). The texture count at
`cellsink.js:1007` is `stats.texDrawn`; the sign count observed
here is `world.shopSignAtlas.stats.drawn`. The existing
reset at `golden_hook.js:32–37` does not reset the cumulative counter or erase
inactive born/matrix storage. Neither resetting these counters nor relaxing a
pixel threshold fixes the changed ground texture.

Minimal runtime fix for the owning package: inside the existing dirt canvas
callback at `js/world.js:1894`, give only its speckle painter a local RNG:

```js
let dirtSeed = 15021;
const dirtRandom = () => {
  dirtSeed = (Math.imul(dirtSeed, 1664525) + 1013904223) >>> 0;
  return dirtSeed / 4294967296;
};
```

Replace the five calls to `Math.random()` in that callback with `dirtRandom()`.
Keep its colors, 900 iterations, rectangle sizes, canvas dimensions and sampler
settings. Do not reseed global RNG, change sign slots, exposure, AO or tolerance.
The actual extracted callback generated different draw-command hashes after
five different parent-RNG prefixes; the proposed local RNG made all five
hashes identical. This experiment records commands, not a GPU render after the
fix. `world-dirt-proposed-fix.patch` passes `git apply --check` and remains
outside the repo under `/work/evidence/xb10afufufuffu/`. The runtime source is
unchanged because `js/world.js` is outside this task's allowlist. The owner must
apply the minimal fix and rerun strict T1/T3 plus both fresh final boots before
claiming fixed-runtime parity.

Evidence and incremental notes are under `/work/evidence/xb10afufufuffu/`:
the normal full probe in `candidate/`, raw compressed draw audits, `history.csv`,
`history.json`, state diffs, original failure PNGs, crop strips, source snapshots,
the proposed patch and `dirt-experiment.json`. The normal probe uses one
Chromium and six sequential contexts with all 24 views at T1/T3. Earlier audit
development failures are retained separately in `diagnostic/` and `restart/`.
Tests: `node --import ./tests/net/register.mjs --test --test-concurrency=1
tests/gfx_xb10a_*.test.mjs` passed 52/52, zero failures/skips/TODOs. Ten new
tests cover projection bounds, GPU hashes and floating point readbacks, binding
restoration, unreadable GPU attributes/images, observer cleanup and failures,
binary16 words, raycast failures, and preservation of exact/failing comparisons
when an audit throws. These synthetic tests are distinct from browser evidence.

The completed normal CLI run was:

```sh
node tools/qa/gfx/xb10_probe.mjs --mode parity --base . --final . \
  --out /work/evidence/xb10afufufuffu/candidate
```

It used probe implementation `14587df`, Chromium 156.0.8078.73/SwiftShader,
320×180 DPR1, MSAA0, and supplied lite assets. Both roots point to the same
unchanged supplied runtime; this is a reproducibility control. Subsequent
commits only add documentation and the binary16 test. All six contexts and the
browser/servers closed; CLI exit **1**, `fatal:null`.

| Profile | Exact base/final RGBA | Exact final/final RGBA | Settled controls | Equal GLSL sets |
| --- | --- | --- | --- | --- |
| T1 | 23/24 | 23/24 | 24/24 | 24/24 in both pairs |
| T3 | 23/24 | 24/24 | 24/24 | 24/24 in both pairs |

Strict `parity.pass=false`, `selfControl.pass=false` and
`parity.deterministicPass=false`. `nondeterministicViews` contains only T1
`game_8` with `baseVsFinalStatus:"FAIL"`. The supplementary result also fails
because T3 `cam_spawn` is a deterministic-control `FAIL`: the two final boots
are exact, while base/final differ by 14 pixels/max4 at
`{x:129,y:50,width:7,height:4}` on the Opera banner. Base/control differ there
too, but that independent observation does not change the existing
classification contract or waive the failure. Its source is not established by
the `game_8` draw audit and requires a separate investigation.

T3 `game_8` is exact in all three pairings in this run, so the historical T3
419-pixel failure was not reproduced. The two fresh final boots have matching
draw uniforms, lighting, readable geometry hashes and readable color texture
mip hashes at its bbox, plus identical scene/AO/blur/composer-write half-float
storage. The AO radius is 7, strength 0.7, exposure 0.7859347361910061; bloom is disabled. No
postprocessing adjustment is proposed. The unused composer-read buffer remains
not uploaded, depth is not color-readable, and `hp-tree-leaves` has released its
image/dimensions; their missing hashes remain unknown.

The full 24-view T3 final/control history has a constant −92 drawn offset,
identical per-view install deltas and identical owners/ready values. At
`game_8`, inactive born slots 54,55,133–135 differ without any image difference;
both boots installed 20 additional signs since `game_6`. This independently
rules out the counter offset and inactive born storage as an image-parity gate.

All 144 captures retain complete CPU cell-atlas audits. T1's two pages match
across all 72 captures. T3 has seven pages, stable within each boot; six pages
match all boots, but `cellAtlas1` differs in base versus both identical final
boots. The hashes are retained in `T3-atlas-by-boot.json`; this is an additional
observation, not proof of the Opera banner's cause. The changed T1 dirt map is
outside these atlases, and the T3 atlas difference does not affect `game_8`.

There are zero page/console errors in all six sessions. Each T3 boot retains
one `/assets/n2s/N1_body_male.glb` 404, software full-to-lite fallback and aborted
requests; these are not full-residency or real-GPU acceptance evidence. No
count/timing, colour-display or Gate B result is claimed. Large native JSON is
preserved byte-exact in `candidate/summary.json.gz` and
`candidate/parity/comparison.json.gz`; `compression.json` records both hashes.
`verification.json` records the unchanged verdict functions/assignments, bundle
schema/file, original tests and runtime, with exactly the three allowlisted
changed paths. No threshold, source view, budget or bundle schema was relaxed.

STATUS: PARTIAL — localized dirt-paint fix documented for its runtime owner;
strict parity remains failed, including the separate `cam_spawn` observation.

## FIX2 (2026-11-06)

The runtime owner applied the documented seed15021 local RNG to `hd_cleared_dirt` in commit `65135fe`; its five calls now use `dirtRandom()`. The extracted Node callback is red on the supplied base and green on the candidate for five unrelated parent-RNG prefixes. Part C adds only three night lightboxes through the existing signMats hook in `bc7a545`. Its one-browser BASE/FINAL contrast probe passes all 24 cases, all six day crops are exact, and complete traversal program deltas are0 at T1/T3. Full details: `docs/FIX2_REPORT.md`, `/work/evidence/fix2/contrast/summary.json`.

One normal B1 run, exactly the requested command, ran after that browser closed:

```sh
node tools/qa/gfx/xb10_probe.mjs --mode parity --base . --final . --out /work/evidence/fix2/parity
```

It ran18:11:02–19:23:04UTC on clean committed A+C (`bc7a54522e5f0354bd67e87960ea42dc7748cfee`), one Chromium156.0.8078.73/SwiftShader, six sequential contexts, all 24 standard views×T1/T3, 320×180 DPR 1/MSAA0. Both roots are the same complete candidate: a reproducibility control, not an image comparison with the untouched snapshot. Every context and server/browser closed, CLI exit 1, fatal:null. `pipeline.json` binds ordering, source hash, clean status and run count 1.

| Profile | Exact base/final RGBA | Exact final/final RGBA | Exact base/control RGBA | Settled controls | Equal GLSL base/final; final/final |
| --- | --- | --- | --- | --- | --- |
| T1 | 24/24 | 24/24 | 24/24 | 24/24 | 24/24;24/24 |
| T3 | 24/24 | 24/24 | 24/24 | 24/24 | 0/24;0/24 |

`game_8` RGBA is exact in ALL THREE pairings at BOTH tiers, max channel delta0. The documented dirt image failure no longer reproduces. T3 `cam_spawn` is also exact in all three pairings, including the historical Opera bbox{x:129,y:50,width:7,height:4}; no Opera pixel discrepancy was reproduced. All144captures have readable CPU cell-atlas audits. Each page has one stable hash within each boot; all corresponding pages match across boots. T1 has 2pages and T3 has 7. T3 `cellAtlas1` is `8baee100c2471b48d3c4e2e2d70c8150f243a1b343e17472f35cd66e23929dfe` in all three boots. The other six pages also match. Full per-page hashes: `b2/final-analysis.json`, `analysis-summary.json`. This does not prove a cause for the earlier, absent banner/atlas observations; no painter was changed on inference alone. A new bbox draw audit was not run for an image difference that did not reproduce.

Strict `parity.pass=false` and `selfControl.pass=false`. Every T3 row is `NONDETERMINISTIC-CONTROL`, with `baseVsFinalStatus:"FAIL"`, zero RGBA difference and unequal GLSL sets. `parity.deterministicPass=true` under the preserved supplementary semantics; it does not waive strict failure. `nondeterministicViews` has all 24 T3 views. XB10b still needs strict parity.

The remaining failure is program-cache history, rather than canvas pixels. Base/control T3 have equal GLSL sets at every matched view. FINAL is a strict superset: four extra linked-source hashes at the first view; one ordinary depth variant subsequently appears in base/control too, leaving three extra hashes at the last view (unique program sets 222/222/225). The immutable raw linked sources identify the differing layouts:

| Hash | Observed source layout/owner evidence |
| --- | --- |
| `7eda3c77b1d117fb76334d1d6b0c625336ef7d90241513247a28119c77352c41` | MeshDepthMaterial, DEPTH_PACKING 3200; eventually present in all boots |
| `b3ec7b482d128d5fb6ddf5449b76c0f949302551b969d0f496cb9b5b4de0bfaf` | MeshDepthMaterial, USE_SKINNING, DEPTH_PACKING 3201; actor custom-depth setup at `js/n1_character.js:119` |
| `d5cb02c9778378bf0920e7106f1ca29ccd36df5326fe5c81932b50bbe8886a6a` | MeshDepthMaterial, skinning+morph texture stride 1/count 1, packing 3200; grip morph setup at `js/n1_character.js:49` |
| `e36bf988cc6f1b4b4f83eda9587667ebd1cbca3cea1cdd9be80aa9d8ecef60a0` | Standard+normal/roughness/metalness maps, DoubleSide, exact uLeChanNight/lcRim code from `js/lm/lechan_lights.js:99–111` |

These are not Lambert lightbox programs. `tools/qa/gfx/xb10_probe.mjs:305–313` reads ALL retained renderer programs, so programs compiled during startup remain in the strict set even if the later pixels do not use them. The bounded startup path at `js/warmup.js:73,77,146–155,275–282,296–305` races a1500ms deadline, compiles batches while active, and retains already-linked materials after timeout; mounted/unmounted actor representatives and landmark owners depend on which asynchronous layouts are available. `js/assets.js:466–477` independently compiles arriving GLBs. `js/main.js:1683–1688` retains warmup owners. The T3 sessions also record different abort paths for the optional LeChan/N1 GLBs, plus the same missing `/assets/n2s/N1_body_male.glb`404. A frame's settled streaming queues do not canonicalize this earlier cache history.

An evidence-only Node experiment executes the actual extracted `warmupScene` with the same ten layouts and simulated compile costs 1/1600. It returns complete/cache 10 versus timeout/cache 8, preserving the original1500ms budget. Evidence: `b2/warmup-budget-experiment.mjs/.json`, `b2/program-diff.json`, `b2/final-analysis.json`, and native `parity/*-T3-sources.json.gz`. This proves the partial-cache mechanism. The native run did not record the exact startup compile owner/time trace, so the precise GLB delivery/deadline crossing in those six browser boots remains unverified. No shared-RNG/lazy-painter cause was proved in the four runtime files permitted by B2; no B2 runtime patch or second B1 run was made.

The exact PROPOSED owner patch below is QA-only exhaustive warmup after actor/asset readiness; normal game warmup stays bounded. It applies cleanly to the supplied files (`git apply --check`), but is NOT applied or browser-tested. Both files are outside FIX2's runtime allowlist. It must gain a fail-closed watchdog for stalled providers and prove canonical handling of already-cancelled GLB compile owners; merely completing a later scene traversal may not remove an earlier orphaned program. Do not dispose shared materials, reset/filter the measured source set, change verdicts, increase acceptance tolerances or claim this proposal fixes strict parity. A verified complete fix and rerun remain open; therefore FIX2 is NO-GO.

```diff
diff --git a/js/warmup.js b/js/warmup.js
--- a/js/warmup.js
+++ b/js/warmup.js
@@ -68,9 +68,9 @@
 export async function warmupScene({ renderer, scene, camera, renderTarget = null,
   horizon, prepare = () => {}, updateLate = () => {}, variants = async () => [],
   render = () => renderer.render(scene, camera), bloomMaterials = [], uploadTextures = null, pumpUploads = null,
-  player = null, playerCastShadow = true, timeoutMs = 1500, horizonMs = 1500, uploadBudgetMs = 8,
+  player = null, playerCastShadow = true, timeoutMs = 1500, horizonMs = 1500, uploadBudgetMs = 8, exhaustive = false,
   frame = nextFrame, now = () => performance.now() } = {}) {
-  const began = now(), budgetMs = Math.max(0, Math.min(1500, timeoutMs)), deadlineAt = began + budgetMs, retained = new Set(), representatives = new Set(), signal = new AbortController();
+  const began = now(), budgetMs = exhaustive ? Infinity : Math.max(0, Math.min(1500, timeoutMs)), deadlineAt = began + budgetMs, retained = new Set(), representatives = new Set(), signal = new AbortController();
   const stats = { compileSyncMs: 0, compileCalls: 0, textures: 0, renders: 0, shadowPasses: 0, shadowCasters: 0, horizonReady: false, stages: {} };
   let stopped = false, timer;
   const random = createWarmRandom(), sync = fn => withWarmRandom(random, fn);
@@ -293,7 +293,7 @@
     sync(() => draw());
     stats.stages.drawMs = now() - drawStart;
   };
-  const deadline = new Promise(resolve => { timer = setTimeout(() => resolve({ reason: 'timeout' }), budgetMs); });
+  const deadline = new Promise(resolve => { if (!exhaustive) timer = setTimeout(() => resolve({ reason: 'timeout' }), budgetMs); });
   try {
     const working = work();
     const pumping = pumpUploads ? pumpWhilePending() : new Promise(() => {});
diff --git a/js/main.js b/js/main.js
--- a/js/main.js
+++ b/js/main.js
@@ -1659,7 +1659,17 @@
 // Keep material owners alive: disposing a representative material deletes the
 // cached GL program when the last real actor using it disappears.
 let _warmOwners;
+const _parityWarmup = !!window.__xb10NativeClock?.parityActive;
+if (_parityWarmup) {
+  const { assetsBusy } = await import('./assets.js');
+  await player.ready.catch(() => {});
+  while (assetsBusy()) {
+    pumpAssetUploads(8);
+    await new Promise(resolve => requestAnimationFrame(resolve));
+  }
+}
 const _warmup = warmupScene({
+  exhaustive: _parityWarmup,
   renderer, scene, camera, renderTarget: scenePass?.sceneRT ?? null,
   horizon: horizonCity,
   prepare: () => { dayNight.update(0, pState.pos, camera); },
```

All six browser sessions have zero page/console errors. Lite asset fallback/aborted loads and the T3 body404 are retained as limitations, not full-residency evidence. Existing XB10 tests remain52/52. Probe source, every verdict/view/budget/tolerance, supplementary semantics and the `hp-xb10-bundle/1` contract are byte-identical. Native summary/comparison JSON is gzip-preserved byte-exact; `compression.json` records input/output/roundtrip hashes. Full regression, scope, inherited failures and host checks are in `docs/FIX2_REPORT.md`.

STATUS: NO-GO — image parity and signs pass; T3 retained-GLSL parity still open, complete warmup/asset-history fix not validated.

## FIX2FU (2026-11-06)

The B2 proposal is now applied to `js/warmup.js` and `js/main.js`, gated by
`qaAllowed()`, `qa=1` and the parity runner's `__xb10NativeClock.parityActive`.
Ordinary player/count/performance boots retain the 1,500 ms warmup limit.
Parity follows replacement `player.ready` promises, drains asset uploads and
deferred landmarks, then exhausts scene/actor/bloom compilation and horizon
readiness/uploads. It releases the landmark idle event before waiting; Start
still waits for `boot.finish`. Exhaustive provider failure fails readiness.
`sessions[].parityWarmup` records the result; `budgetMs:null, exhaustive:true`
means an exhaustive QA run, rather than a missing bounded measurement.

The external Node supervisor runs the unchanged B1 child command once:

```sh
node tools/qa/gfx/xb10_watchdog.mjs --mode parity --base . --final . \
  --out /work/evidence/fix2fu/parity
```

It records `watchdog.json` and `probe.log` while the child runs. The default
total deadline is 7,200,000 ms; silence for 1,200,000 ms also fails. These use
the parent process's real clock, independently of page clocks, rAF and CDP.
On expiry it preserves partial results, records a failing summary, and sends
TERM/KILL to the owned process tree, including separate browser process groups.
Linux PID start times prevent signalling a reused PID. Exit 124 means timeout;
`--timeout-ms`, `--idle-ms`, `--grace-ms` configure the supervisor only.

`xb10_programs.mjs` observes compilation before the first runtime shader warmup.
A GLSL source is excluded only if every observed compile owner is a cancelled
GLB (AbortError or observed removal of its attached root), none remains in a
scene, none has submitted a draw, and no live or retained warmup material owns
the program. Unknown owners and ordinary compile errors stay in the set. Hidden
resident GLBs, shared programs, detached warm representatives and previously
drawn programs stay too. No material or renderer program is disposed/reset.
There is no source-hash allowlist. Another eligible program with identical GLSL
always protects that hash. Every capture retains `programEligibility` with the
raw source set and all exclusions/owner evidence; compressed source files keep
the raw linked GLSL, including exclusions. Strict RGBA equality, all 24 views at
T1/T3, self-controls and verdict functions are unchanged.

One complete B1 child run used clean candidate
`02c8443630ad22cefdc5c06469bc36711d5faa14`, 21:34:02–22:45:42 UTC, with one
Chromium 156.0.8078.73/SwiftShader and six sequential fresh contexts. Both roots
were the same candidate. This is a reproducibility control; it does not compare
with the unmodified snapshot. The standard 320×180 DPR1/MSAA0 setup, clocks,
seed, cameras, all 24 views and every strict verdict function remain unchanged.
No second B1 run was made.

| Profile | Exact base/final RGBA | Exact final/final RGBA | Exact base/control RGBA | Equal GLSL base/final; final/final | Settled controls |
| --- | --- | --- | --- | --- | --- |
| T1 | 24/24 | 24/24 | 24/24 | 24/24; 24/24 | 24/24 |
| T3 | 24/24 | 24/24 | 24/24 | 0/24; 24/24 | 24/24 |

`selfControl.pass=true`, **`parity.pass=false`**, `deterministicPass=false`,
`nondeterministicViews=[]`; native CLI exit **1**, `fatal:null`. All T3 rows have
label `FAIL` with passing controls, rather than `NONDETERMINISTIC-CONTROL`.
T1 ends with 119 unique source hashes in each boot; T3 ends with 231/232/232
in base/control/final. Every warmup finishes with `stage:"complete"`, horizon
ready, no provider error and `exhaustive:true`. The two historical skin/morph
depth hashes `b3ec7b…bfaf` and `d5cb02…6a6a` are now present in all T3 boots.

The sole remaining difference at **every** T3 view is
`e36bf988cc6f1b4b4f83eda9587667ebd1cbca3cea1cdd9be80aa9d8ecef60a0`, present
only in control/final. Its vertex GLSL is byte-identical to the common Lê Chân
program `b8a5e75b815494bd4462aac433a92e6ad563bbce21d1f062490ed694c0f1f6a1`.
The fragment difference is precisely the screen variant's `TONE_MAPPING`,
tone-mapping functions and sRGB output transfer versus the common program's
linear output without tone mapping. These are actual linked sources, not cache
keys. `LeChan-fragment.diff` retains the complete diff.

The extra program was never submitted by `renderBufferDirect`, but compile
owner 7 is a **complete, attached** `assets/lechan.glb` root, with no removal
or compile error. Its material still protects the program; warm traversal owner
185 also observes it. It is therefore **not eligible** for the cancelled-GLB
exception. Exactly **zero** programs were excluded in all 144 captures. Network
`ERR_ABORTED` alone is not proof that a linked program lost its owner. Removing
this hash, clearing material caches, or treating an attached hidden GLB as an
orphan would conceal the remaining failure. Exhaustive later warmup cannot
undo a screen variant linked earlier. Canonical render-target handling before
the first GLB compile still needs a fix; this run does not record that call's
exact target/time, so it does not prove which startup callback selected it.

All 144 CPU cell-atlas audits are readable; each corresponding page matches
across boots (T1 two pages, T3 seven). `game_8` and `cam_spawn` are exact in all
three pairings at both tiers. Native T3 failure PNGs retain all three identical
images because GLSL equality still fails. The viewed street, Opera and port
captures show the world, not a title screen.

Every session has zero page/console errors. Each T3 boot retains the inherited
`/assets/n2s/N1_body_male.glb` 404; request-failure counts are T1 29/27/28 and
T3 33/22/27. Full-to-lite software fallbacks remain in the native server logs;
this is not full-asset residency or RTX performance/colour evidence. All contexts,
browser and servers closed; the watchdog finished normally with child code1,
`timedOut:false`, `survivors:[]`.

Tests: `node --import ./tests/net/register.mjs --test --test-concurrency=1
tests/fix2fu_*.test.mjs tests/perf1_warmup.test.mjs tests/gfx_xb10a_*.test.mjs`
passed **72/72**, no failures/skips. New tests exercise exhaustive late layouts,
horizon completion, provider failure/stall, the unchanged player deadline,
cancelled/shared/live/drawn/warm program owners, raw GLSL retention and duplicate
hash protection, plus external total/idle expiry, blocked event loops and
descendants in separate process groups. Syntax and diff whitespace checks pass.
The post-B1 review tightened observer ownership: unrelated environment helpers
created inside a GLB compile stay unknown unless the GLB material actually owns
their programs. This has a regression test. The final 72-test run includes this
change; the native browser evidence remains bound to `02c8443`. It excluded zero
programs already, and the stricter ownership rule does not waive its failure.

Evidence is `/work/evidence/fix2fu/`: `final-analysis.json`, `atlas-consistency.json`,
`LeChan-program-owners.json`, `LeChan-fragment.diff`, `contracts-verified.json`,
`scope.json`, `tests.tap` (initial71), `tests-final.tap` (final72), and native
`parity/` sources/images/watchdog/logs.
Large native JSON is gzip-preserved byte-exact; `compression.json` binds original,
compressed and roundtrip hashes. The earlier FIX2 report remains historical.
Only QA warmup/readiness and probe instrumentation changed; the optional day
emissive adjustment was omitted.

STATUS: NO-GO — self-control and all RGBA pairs pass; one retained Lê Chân
screen-program variant still prevents strict T3 base/final GLSL parity.

## FIX2FUFU (2026-11-07)

Parity QA binds `scenePass.sceneRT` immediately after postprocessing setup,
before `buildWorld`, asset delivery and the asynchronous tour-intro scene
compiles. T1 keeps its screen target. The same `qaAllowed() && qa=1 &&
parityActive` gate protects this startup change. Normal warmup keeps its
1,500 ms deadline and independent horizon limit; `js/warmup.js` is unchanged.

`__hp.parityWarmup` keeps one state object from startup through completion.
`targetBoundAtMs`, `firstGlbCompile` and `glbCompiles` record native monotonic
milliseconds, compile owner/URLs, actual target kind/dimensions/colour space,
renderer tone mapping/output colour space, completion time and state. The
observer records targets without changing them. Later stage updates preserve
this startup evidence. Parity opens `world.lmProc.releaseIdle()` directly;
the idempotent gate no longer needs a premature `hp3d:boot-ready` event that
could trigger `brand.js` autoStart.

One B1 is run with the same candidate for both roots, as a reproducibility
control. `HPW_QA_SOURCE_ONLY=1` disables Git identity lookup for this snapshot;
native source hashes and the external evidence manifest identify the files.

```sh
HPW_QA_SOURCE_ONLY=1 node tools/qa/gfx/xb10_watchdog.mjs \
  --mode parity --base . --final . --out /work/evidence/fix2fufu/parity
```

The single B1 ran 00:49:02–02:00:10 UTC with Chromium 156.0.8078.73/SwiftShader,
one browser and six sequential fresh contexts. Both roots contain the same
candidate files: this tests boot reproducibility, not a comparison with the
unmodified snapshot. The native probe, 24 views, seed, clocks, camera setup,
strict RGBA/GLSL verdicts and orphan eligibility predicate are unchanged.

| Profile | Exact base/final RGBA | Exact final/control RGBA | Exact base/control RGBA | Equal GLSL base/final; final/control | Settled controls |
| --- | --- | --- | --- | --- | --- |
| T1 | 24/24 | 24/24 | 24/24 | 24/24; 24/24 | 24/24 |
| T3 | 24/24 | 24/24 | 24/24 | 24/24; 24/24 | 24/24 |

**`parity.pass=true`, `selfControl.pass=true`, `deterministicPass=true`**,
`nondeterministicViews=[]`, `fatal:null`, native CLI and watchdog exit **0**.
All six warmups finish `stage:"complete"`, horizon ready, without provider
errors. All 144 captures retain **zero exclusions**; raw and eligible source
lists are identical. No orphan-policy extension was needed.

The first GLB compile is `assets/lechan.glb`, owner6, in all three T3 boots:

| Boot role | Target bound at (ms) | First GLB compile start (ms) | Complete (ms) | Actual target |
| --- | --- | --- | --- | --- |
| base | 2150.0 | 51928.3 | 52885.0 | sceneRT, 320×180 |
| control | 2232.1 | 46300.4 | 46363.9 | sceneRT, 320×180 |
| final | 2676.2 | 51210.7 | 51320.3 | sceneRT, 320×180 |

These are native monotonic page times, not the frozen image clock. Each T3
boot traces four compile calls containing GLB owners, all on sceneRT. Target
texture `colorSpace:""` is preserved literally in the trace; Three r186 uses
working linear output for this non-XR render target. T1 traces the screen
target as expected. No target is rewritten by the observer.

Each T1 boot retains 119 unique source hashes and each T3 boot 156. The complete
sorted raw lists (one hash per line, final newline) have SHA-256:

| Profile | SHA-256, identical in base/control/final |
| --- | --- |
| T1 | `30c60eee09013f7298924eb1c6d2346326ef4260f6c2dcc83422c8d5f73bacef` |
| T3 | `0081d9073c0d792e30002b856223ee563eaf54679c647c12eb8e2412cc851e3a` |

`source-grep.json` records `rg -n` over all three T3 raw lists: screen hash
`e36bf988cc6f1b4b4f83eda9587667ebd1cbca3cea1cdd9be80aa9d8ecef60a0` is absent
(exit1), while the sceneRT hash
`b8a5e75b815494bd4462aac433a92e6ad563bbce21d1f062490ed694c0f1f6a1` is present
in each (exit0). Raw linked sources remain in the six native `*-sources.json.gz`
files. This is source evidence, not a hash exclusion list or a cache reset.

All sessions have zero page/console errors. T3 retains the inherited
`/assets/n2s/N1_body_male.glb`404 once per boot. Request-failure counts remain
17/26/30 at T1 and 25/30/32 at T3, with native full-to-lite fallbacks preserved.
This is software-renderer parity evidence, not full-asset residency or RTX
performance/colour evidence. The optional day emissive change was omitted.
Eight native T3 PNG references were retained; the street, Opera House and lake
views were inspected and show the game world. All contexts/browser/servers
closed, watchdog `timedOut:false, survivors:[]`; both server ports refused
connections immediately after B1.

Final regression command:

```sh
HPW_QA_SOURCE_ONLY=1 node --import ./tests/net/register.mjs --test \
  --test-concurrency=1 tests/fix2fu*.test.mjs tests/perf1_warmup.test.mjs \
  tests/gfx_xb10a_*.test.mjs tests/a11_lm_budget.test.mjs \
  tests/gfx_warmup.test.mjs tests/gfx_x0dfu_warmup.test.mjs
```

Tests cover all three QA gates, early binding and actual target/time recording,
first-compile retention, idempotent direct idle release without boot readiness,
the player 1500ms cap with a stalled horizon, and the separate horizon limit.
The initial 75-test suite and 20 additional landmark/registry tests passed. An
aggregate attempt made during B1 had 89/96 pass and seven fixed-port collisions;
its complete log is retained as `tests-port-conflict.tap`. The final aggregate
run, after B1 closed its servers, passed **96/96**, zero failures/skips. Syntax
and diff whitespace checks also pass.

Evidence: `/work/evidence/fix2fufu/` contains `final-analysis.json`,
`candidate-sources.json`, `candidate-stability.json`, `input.json`,
`runtime-baseline.diff`, `source-sets/`, `source-set-checks.json`,
`source-grep.json`, `cleanup.json`, `images.json`, `views/`, test logs and
native `parity/` watchdog/logs/linked GLSL. Large JSON is gzip-preserved
byte-exact with roundtrip hashes in `compression.json`.

STATUS: PASS — FIX2FUFU strict B1 RGBA/GLSL and self-control pass at T1/T3.
