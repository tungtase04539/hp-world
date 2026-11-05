# XB10a — round 1 QA repair and evidence contracts

Baseline `XB10_BASE=4d896cdbedf592adff8c5f09d14fd7b8bc3f9535` is the archive-root
commit actually dispatched. Input validation passed all nine files; REQUIRES
passed all 19 contracts before any repair. No upstream contract was reconstructed.
Evidence root: `/work/evidence/xb10a/`. The base tree staged from that commit is
`/work/xb10-base`; supplied lite assets are hardlinked, not copied or committed.

## Scope and implementation

Only the authorized QA modules, tests, documentation and one append-only
KNOWLEDGE section change. No runtime/world, budget, generated data, asset pin or
package changes. The scene diff has exactly three leaves: C4.variant and
C8.variant date = 2026-06-20 (XD6 sunset); C7.variant = 2026-12-28 (XD4 seasons
overrides XD6). C7.main remains 2026-06-10. The existing golden test changes only
matching date expectations with an authority comment. All camera-owner poses,
hours, weather and boot settings remain byte-preserved.

`perf_gate.mjs` integrates the golden adapter in 11 changed lines (limit 40).
Its d13/std empty-flag URLs and defaults remain byte-identical. Golden resolution
uses all 48 cells, terrain ground height, phone overrides before resolution and
conditionToHook. Weather writes before the wetness pin; the runner reads pins
back and rejects mismatches. Simulation runs with traffic/NPCs and seed 314159,
real timers, >=1.8 s settle and >=60 completed rendered events. Hardware requires
>=5 ABBA groups. Software explicitly records invalid timing and logged lite
fallbacks. CSV schema 5 and summary remain; windows.json adds full keyed evidence
and individual evaluate rows, including missing metrics.

The probe uses one Chromium and sequential contexts, the existing golden
plan/clock/hook and screenshot/PNG helpers. Parity always covers 24 standard views
at T1+T3 with gfx2=0; limits/smoke apply only to counts. Actual linked shader
sources form SHA256 sets. Passing duplicate PNGs are removed after exact decoded
RGBA comparison; failure PNGs remain. Image-only Timer/Clock freezing is restored
and reset before a reused session supplies real-clock count baselines. The
immutable perfstatic boot flag is never enabled in the probe. Memory scans must
complete with finite timestamps; raw/corrected estimates and explicit allocation
sources remain together. Unknown or compressed-array allocations cannot pass
without accounting. Combined mode supports the XB10b repository check fixture
and reuses T1-on for the 60-second real-clock drive.

The synchronous bundle validator distinguishes valid integrity from complete
technical acceptance, verifies the 192-cell capture inventory, raw hashes,
source/asset/scene/look pins, profiles/GPU, poses, pins, settle and ABBA windows.
A is a fully recorded legacy control; B must meet the new budgets. Missing GPU
time stays UNMEASURED, with a separate frame proxy. Original paths are validated
relative to the staged root without rewriting manifests. Owner Gate B requires
the authentic original, all eight scenes and a host attestation binding the
reviewed candidate/gallery/bundle. Round 2 written acceptance needs the exact
original quote/file/hash. No owner approval record was created.

## Red and green regression evidence

Tests were committed first in `2bcaa33`, before implementation `924b5e3`.
Command from the repository root:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb10a_*.test.mjs
```

The base run (`red-base.tap`) failed 13/13. Existing CLI regressions demonstrate
non-finite C1 world coordinates/time and 16 instead of 48 cells; these failures
are independent of absent new modules. `base-cli-trace.jsonl` and `base-cli.log`
preserve the mocked-launcher reproduction. CLI tests import no browser.
The final serial run (`green-final.tap`) passed 25/25 with zero skips, including the full
synthetic completion case, provenance guards, orbit warmup, weather-writer order
and initialized-zero memory rejection. Source snapshots in the evidence record
the precise tool/runtime hashes of each attempt. Runtime files remain unchanged.

Final review added test-first owner-context assertions in c46169b/3b17994.
The focused command below failed before repair (`owner-context-red.tap`, 1/1):
the validator accepted a sentence saying not all eight scenes were approved.
The same regression also covers separated Vietnamese negation, future promises
and conditional approval, while preserving explicit approval with no further
changes required. Repair f82c55f passes the full 25-test final suite.

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-name-pattern='XB10a written owner acceptance' tests/gfx_xb10a_bundle.test.mjs
```

## Browser evidence

Exact acceptance command:

```sh
node tools/qa/gfx/xb10_probe.mjs --mode parity,counts --base /work/xb10-base --final . --profiles T1 --flags gfx2=1 --cells main-walk-high --limit 2 --smoke --out /work/evidence/xb10a/probe
```

Results are saved incrementally in `probe/` and `probe.log`. Failed/interrupted
attempts 1–4 remain separately retained. Attempt 1 exposed per-view atlas/stream
settle history; the existing golden warmup now runs for every standard view.
Attempt 2 was stopped because perfstatic could not be released for count reuse.
Attempt 3 was stopped before comparisons when source review found the main loop
uses THREE.Timer. Both Timer and Clock now have tested image-only freeze/reset.
Attempt 4 retained a cam_high_lake settle failure: restoring the orbit anchor
after warmup created a CITYX transition while scene dt was held. The existing
golden warmup now receives the actual standard anchor/projection. The fresh run
uses a logged 320×180 CPU viewport with unchanged 16:9 projection and full
24-view T1+T3 coverage. This is not native host image evidence.
No measurements from those attempts are relabelled as passing evidence.

The full parity matrix has finished. All views met their settle gate, and all
48 comparisons have identical linked shader-source SHA256 sets.

| Profile | Views | Exact decoded RGBA | Failed views |
| --- | --- | --- | --- |
| T1 | 24 | 24 | none |
| T3 | 24 | 22 | pano_071_h180, game_8 |

The T3 failures retain both original PNGs under `probe/parity/failures/`.
`pano_071_h180` differs at 438 pixels (maximum byte delta 13), and `game_8`
differs at 436 pixels (maximum byte delta 2). Recorded camera/projection and
settled queues agree. Atlas drawn counts differ by one; the cause is unresolved.
Exact parity remains FAIL. No tolerance or inferred cause overrides that result.

All four count windows contain 60 completed rendered frames and completed bytes
scans (pending=false, finite measuredAt). Each scan has unknownTextures=1; no
supplied allocation catalog proves its size. Both memory rows remain UNMEASURED.

| gfx2 | Cell | callsTotal | callsMain | trisTotal | programsOverBase | gfx2TexMiB | gpuMemMiB |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0 control | C1_main_walk | 549 FAIL | 527 FAIL | 1390455 FAIL | 0 PASS | UNMEASURED | UNMEASURED |
| 0 control | C1_main_high | 477 FAIL | 454 FAIL | 1235961 FAIL | 0 PASS | UNMEASURED | UNMEASURED |
| 1 | C1_main_walk | 545 FAIL | 522 FAIL | 1349178 FAIL | 0 PASS | UNMEASURED | UNMEASURED |
| 1 | C1_main_high | 484 FAIL | 463 FAIL | 1218423 FAIL | 0 PASS | UNMEASURED | UNMEASURED |

T1 limits respectively are 180, 140, 1000000, 6, 48 MiB and 300 MiB.
The flag-off controls already exceed the first three limits; these inherited
overruns stay FAIL. Raw known partial memory is retained, never treated as a
complete total. Native-clock reset evidence before baseline reuse records
perfStatic=false, clockFrozen=false, imageClock=false and goldenHook=false.
Counts schemaValid=false, budgetPass=false; smoke is SMOKE-NOT-ACCEPTANCE.
After probe closure and final tests, the exact standalone smoke command was:

```sh
CHROME_PATH=/usr/bin/chromium node tools/qa/gfx/perf_gate.mjs --software --views golden --limit 2 --pairs 1 --tier 1 --profile T1 --a-root . --b-root . --flags-a gfx2=0 --flags-b gfx2=1 --out /work/evidence/xb10a/perf-smoke
```

It exited 0 after exactly two sequential boots, retaining eight schema-5 CSV
rows and eight raw windows (C1 main walk/bike, two records per side/cell).
Every window has at least 60 completed rendered frames after 1800 ms settle,
finite pass/triangle counts and completed bytes scans. All eight timing rows
are invalid; timingVerdict=null and each timing evaluate row is UNMEASURED-BOX.
All eight memory windows remain UNMEASURED. The inherited shader console error
is retained in summary/errors. `perf-smoke-assertions.json` records these checks
and original file hashes; raw files are `perf-smoke/perf.csv`, `summary.json`
and mandatory `windows.json`. Exit 0 establishes schema/count capture only.

Raw evidence is `probe/summary.json`, `probe/parity/comparison.json`, four
`probe/parity/*-sources.json.gz` archives, four retained failure PNGs,
`probe/counts/comparison.json` and `probe/combined/comparison.json` (mode not
requested). `probe-assessment.json` summarizes those originals without replacing
them. The probe execution source is commit `1fb9515`; later bundle/test-only
commits do not change its executable or runtime source hashes. The standalone
perf execution snapshot is `e4c8087` in `perf-smoke-source.json`.
The probe closed with exit 1, fatal=null, browserProcesses=1 and all five sessions
closed. Raw records also retain a missing n2s body request on both T3 trees,
215/214 logged base/final lite substitutions, streaming request aborts and one
T1-on shader compilation console error involving vec4 vColor and vec3 emissive.
These observations are not repaired in runtime here and no clean-browser claim
is made. On this pre-X0d snapshot gfx2=1 adds the existing street module to
`__hp.gfx`; flag-off exposes stats/budget/bench/hud. The combined flags module is
absent and lookSha256=null. This is not combined-feature integration evidence.
These diagnostic probe/perf files do not establish a complete candidate bundle;
the absent look identity must not be replaced by an invented acceptance pin.
Smoke over-budget rows remain FAIL and are not XB10b acceptance. Software timings
are invalid regardless of command exit code.

## Existing checks and host handoff

Base and final targeted golden/gallery/perf/budget tests both pass 35/35,
with identical names and no failures/skips/TODOs (`legacy-base.tap`,
`legacy-final.tap`, `legacy-comparison.json`). Command:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_golden*.test.mjs tests/gfx_gallery.test.mjs tests/gfx_perf_gate*.test.mjs tests/gfx_budget*.test.mjs
node tools/waterbfs.mjs
```

Base/final water BFS both reach all five destinations with identical output
(`water-base.log`, `water-final.log`, `water-comparison.json`). The final run uses
HPW_DEBUG_DIR=/work/evidence/xb10a/water-final to retain the generated PNG.
No diag is required for this QA-only change: no runtime or world file changed.

Provides passes 6/6 (`provides-final.log`). Full brand scan is unchanged from
base: 0 hits, 77 allowed, 0 stale (`brand-base.log`, `brand-final.log`). The
supplied final scope checker requires a buffer-only workaround: its default
1 MiB child-process output buffer cannot read the unchanged 2.2 MiB KNOWLEDGE
baseline. Original failure is retained in `scope-progress.log`. This command
uses the original checker/assertions and increases only that buffer to 16 MiB:

```sh
node /work/attach/XB10a-in/check.mjs provides
NODE_OPTIONS='--import /work/evidence/xb10a/check_buffer.mjs' node /work/attach/XB10a-in/check.mjs final --base 4d896cdbedf592adff8c5f09d14fd7b8bc3f9535
git diff --check
```

Final scope/brand evidence is `scope-final.log` and `scope_brand.json`; final
stat/allowlist and byte preservation are `diff-stat-final.txt`,
`allowlist-final.json` and `knowledge-prefix.json`. The original 2,235,608 bytes
of KNOWLEDGE are preserved with exactly one appended XB10a section. Fixture
sources stay below 64 KiB. Dependency proposal remains []; no installs or push.

The host still needs the exact merged candidate and DESIGN/look identity,
full/lite pinned assets, strict counts, real-GPU complete ABBA windows, native
viewport and phone emulation evidence, 192 images and clips, companion galleries,
diag/tour, and authentic owner input. The guide `docs/gfx/XB10_QA.md` documents
CLIs, schemas, raw files, profile honesty and the handoff. Timing, technical
completion and owner approval are independent.

no GPU timing, colour or Gate B claim

STATUS: PARTIAL — two T3 views fail exact parity; count memory rows are UNMEASURED (one unknown texture without allocation evidence); retained asset/shader errors require host follow-up.
