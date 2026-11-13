# TRJAM — dormant gridlock resolver

The candidate failed A3 and was reverted. The delivered traffic runtime is
byte-identical to the pinned BASE; this job does not fix the remaining jams.
Read-only Mac replay/sidecar tools and this report are retained. No push,
deployment, release, installation, download, paid API or child agent was used.

Started: 2026-11-14 00:30 ICT (2026-11-13 17:30 UTC). Feature work stopped and
runtime was reverted at T+36 min, well before T+110/T+165 limits.
Branch: `mac/TRJAM`.
BASE: `2d17603bd4b81b83f7f41777b71cb845db30990b`.
Port reference: `194f5a7b33163f27693f21fbf68795b3a9a66194`.
TRSIG/TRSIGFU BASE merges: `f90f58ced`, `d549e4756` (ancestry checked).
Sealed candidate: `ce82c6bbc6edd2354f10a259eacbe2b78f5aaf17`.
Runtime revert: `f82bb34f0`; candidate-test removal: `b03cc1e2b`.
No constants retune was recorded: PASS_S=20, RETIRE_AFTER=90 throughout.
Evidence root: `/Users/macstudio/hp-world-work/jobs-out/TRJAM`.

## A0–A1: inputs, contracts and historical Mac port

Read CLAUDE.md, relevant traffic/§8e KNOWLEDGE.md, attached APPROACH_CD12R §1–3,
REJECTED.md and CD9 reference. KNOWLEDGE.md is read-only under this task; the
lesson is recorded below. All 18 pinned-base REQUIRES/REQUIRES_NOT checks pass
(`requires.json`). BASE was captured before edits and equals the dispatch pin.

Archive SHA-256:
`91a010d1bd8ca2c486007ee82de7faf485a89cc9c03864b2b960c71a68e7cad2`.
All 1,870 members are regular files/directories with safe relative paths; all
1,770 SHA256SUMS entries pass. Listing and verification are in
`archive-list.json` and `attachment-verify.json`. Extraction had a 60 s deadline.

`tools/qa/trjam/port.py` runs the unchanged CD9/CD10 modules. It redirects `/work`
Path construction and TemporaryDirectory paths under OUT/work, sets job-local
attachment/evidence/source/temp paths and resolves a worktree's actual GIT_DIR.
No existing QA runner or read-only runtime module was edited.

Historical detached-reference proof, completed at T+4 min:

| Cell | Required | Measured |
| --- | --- | --- |
| Harness T3 b25 max / >120 s episodes / cycle samples | 1705.95 / 185 / 69625 | 1705.95 / 185 / 69625 |
| Headline 15m T1 seed1 Centre / ĐBP / Cầu Đất | 40.10 / 64.95 / 71.20 | 40.10 / 64.95 / 71.20 |

Commands use `node "$INPUT/run-deadline.mjs" 1800 python3 tools/qa/trjam/port.py run
port-proof --root "$OUT/port-ref" --revision 194f5a7b33163f27693f21fbf68795b3a9a66194
--kind harness --cells '3,25' --workers 1`, and the corresponding `--kind headline
--cells '15,1,1'`. Evidence: `port-proof.json`, `port-harness.log`,
`port-headline.log` and sealed source manifests.

After proof, BASE harness and headline batches completed 66 jobs: 54 harness
cells and 36 headline areas. Completed cells were not rerun. The two batch
completion records are bound by `ev/base/full-complete.json`.

Port development notes: Python 3.9 lacks tar extraction's `filter` keyword, so
extraction used the already-validated regular-only archive. A sidecar Path
factory bug failed before launching any cell and was fixed; initial logs remain.
The frozen headline runner imports a temporary traffic_instr.mjs: the first
sidecar loader covered only traffic.js. The loader now covers both. Completed
BASE headline raw/diagnostic files were retained; their absent optional 5 s speed
samples are not invented. Sidecars moved into a sibling sidecar/ tree to avoid
the unchanged analyzer's raw-data glob (`sidecar-relocations.json` binds hashes).

## Frozen acceptance and candidate design

Metrics were committed before A3: zero-activation raw-scalar identity; no harness
bubble over 900 s; tier episode sums at most 50% of BASE; no newly >120 s bubble;
tier mean speed/stopped share not worse. Headline area×tier×duration three-seed
mean lock max at most 1.10×BASE, no new >120 s episode, unchanged CD10 D comparator,
ĐBP T3 seed3 not worse and zero headline G4 retires. Safety permits zero new frozen
observer events per cell. Old per-seed floor is reported separately. CPU gate is
six interleaved T1/seed1 pairs at at most +5%; A6 is functional GPU evidence only.
A3 requires at least 8/12 target bubbles below 900 s and no headline area worse.

The rejected candidate exported frozen GRIDLOCK={T_G:120,PASS_S:20,
RETIRE_AFTER:90,FADE_S:1.5,RETIRE_IN_VIEW:true}. Its existing 1 s ring tick reused
findWaitCycles, classified stationary cycles/dead chains read-only, restricted
stuck exits and nearby spawns, then allowed one physically clear pass or safe
pre-conflict committed replan. Persistent sets requested a monotonic shrink/sink
before retirement. Every original member moving one body length or leaving ended
the restriction in the same prepare tick. No runtime IDs, coordinates or tier
branches were added. Before activation, RNG and existing decision state remain
unchanged. The final runtime contains none of this candidate code.

## A2: failing-first and focused tests

The first test is `TRJAM committed cycle clears`, using the real CD10 graph. It
pins the committed cycle at 200 s before T_G, follows those same bodies for 600 s,
and applies the specified `maxStationary < 300` assertion. Independent jams in the
same bubble are judged by the probe/full harness, not substituted for that cycle.
Exact BASE fails by AssertionError `TRJAM cycle still stuck 507.6 s`, without
syntax error, skip or timeout (`a2-red-base-final-fixture.log`).

Candidate A2 passes 13/13 with zero skips/failures both plain Node and register
preload (`a2-final-plain.log`, `a2-final-preload.log`). Commands:
`dl 600 node [--import ./tests/net/register.mjs] --test --test-concurrency=1
 tests/net/traffic_trjam_*.test.mjs`.
The 900 s dormancy case compares 18,000 per-tick hashes and RNG call counts against
byte-pinned BASE copies, using independently constructed controllers. Policy tests
cover G2, independent SAT body/swept-path checks every 50 ms with a permitted pass
and an intruding body, first-conflict replan boundaries, ≥T_G red phases, dead
chains/non-agent roots, same-tick release, monotonic presentation/kill and the
RETIRE_IN_VIEW=false in-view case. Exact path frontiers can have `following=true`
even across approaches; replan entry uses these physical conflicts too.

Source-review limitation: the G3 controller body list enumerates live agents.
Parked props still rely on the existing traffic movement guard; the candidate
has no dedicated parked-body pass oracle. Its complete “every other body” scope
is therefore not certified by these flat-world Node fixtures. This is an
unresolved required safety check, not an acceptance claim; the candidate was
already rejected at A3 and was not modified afterward.

Tests were removed with the rejected runtime so final HEAD carries no knowingly
failing feature tests. They remain in candidate history and `cand1-tests.tar`.
The fixture archive is 163,840 bytes, below 2 MB.

## A3: sealed probe — FAIL, 6/12 below 900 s

`run_piece.py` invokes the port with a read-only sidecar: activation records and,
every 5 s per bubble/area, mean road speed, stationary >10 s share, >120 s count
and cycles persisting >60 s. On cand1, with/without sidecar, harness cell data and
all headline simulation scalars match on `3,25` and `15,1,1`. One harness row and
three headline rows contain sidecar samples. Only measured wallS/fleet.ms timing
fields are excluded (`a3-sidecar-noninterference.json`, input hashes retained).

Probe commands used sealed revision ce82c6bbc, five workers, original seeds/plan:
`dl 1800 python3 tools/qa/trjam/run_piece.py run cand1 --revision <cand1>
 --kind harness --cells '1,1;1,10;1,14;1,22;1,25;3,1;3,9;3,11;3,14;3,22;3,25;3,26'
 --workers 5`, then headline cells `15,1,1;15,3,3`. `cand1-plain` contains only the
required equivalence controls. No completed cell was rerun within a label.

| Tier/cell | BASE max s | cand1 max s | BASE >120 episodes | cand1 episodes | Activations cycle/chain | G3 pass/replan | G4 retires |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| T1 b1 | 1772.80 | 1772.80 | 472 | 477 | 4/22 | 0/0 | 7 |
| T1 b10 | 1234.20 | 215.95 | 94 | 10 | 2/6 | 6/0 | 2 |
| T1 b14 | 1797.15 | 1797.15 | 85 | 143 | 3/19 | 10/0 | 11 |
| T1 b22 | 1753.40 | 432.10 | 28 | 124 | 5/14 | 1/0 | 13 |
| T1 b25 | 1145.35 | 225.25 | 40 | 39 | 5/10 | 7/0 | 7 |
| T3 b1 | 1753.35 | 1753.35 | 1021 | 1080 | 0/76 | 0/0 | 21 |
| T3 b9 | 1788.20 | 315.45 | 329 | 349 | 14/29 | 10/2 | 8 |
| T3 b11 | 1361.85 | 1361.85 | 35 | 35 | 0/0 | 0/0 | 0 |
| T3 b14 | 1799.95 | 1799.95 | 226 | 195 | 2/8 | 3/0 | 4 |
| T3 b22 | 1789.00 | 432.00 | 40 | 137 | 7/9 | 0/0 | 16 |
| T3 b25 | 1707.75 | 1023.50 | 169 | 353 | 19/70 | 13/4 | 55 |
| T3 b26 | 1733.00 | 405.55 | 107 | 173 | 14/39 | 7/7 | 20 |

Only 6/12 pass the 900 s probe cap (required ≥8). All six sampled headline areas
are raw-scalar identical to BASE; no headline area worsens and headline retires
are zero. Probe zero-activation identity passes for T3 b11 and all six headline
areas. Frozen observer safety has zero new events in all 12 harness and six
headline areas (`probe-metrics.json`). These are probe results, not full coverage.

| Scope | Bubbles >900 s | >120 s episodes | Mean speed m/s | Stationary >10 s share | Activations cycle/chain | G3 pass/replan | G4 retires |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| BASE full T1, 27 bubbles | 6 | 963 | 4.2900 | 18.7317% | — | — | — |
| BASE matched T1, 5 probe bubbles | 5 | 719 | 1.4430 | 72.5492% | — | — | — |
| cand1 matched T1, 5 probe bubbles | 2 | 793 | 2.6689 | 48.6496% | 19/71 | 24/0 | 40 |
| BASE full T3, 27 bubbles | 10 | 3676 | 3.8088 | 26.5685% | — | — | — |
| BASE matched T3, 7 probe bubbles | 7 | 1927 | 1.8518 | 63.6111% | — | — | — |
| cand1 matched T3, 7 probe bubbles | 4 | 2322 | 2.3612 | 54.1234% | 56/231 | 33/13 | 124 |

Probe episodes increase 719→793 (T1, +10.29%) and 1927→2322 (T3, +20.50%), despite
better matched mean speed and stopped share. The sampled counts alone also make
the A4 episode cap impossible for this sealed candidate: 793 already exceeds
0.5×963=481.5 (T1), and 2322 exceeds 0.5×3676=1838 (T3). Missing cells have
non-negative episode counts, so a full run cannot rescue those bounds. A full
candidate total is not measured. Final delivered runtime is exactly BASE; no
final improvement is claimed.

The A3 stop rule was applied immediately: export patch, revert, NO-GO. There was
no constants retune, second candidate, A4 full candidate run or live run.

## Headline 36: BASE and available cand1 probe

Lock max seconds. “—” means cand1 was not measured, not zero or inherited BASE.

| Minutes | Tier | Seed | Area | BASE max | cand1 probe max | cand1 G4 retires |
| --- | --- | --- | --- | ---: | ---: | ---: |
| 15 | T1 | 1 | Centre | 52.65 | 52.65 | 0 |
| 15 | T1 | 1 | ĐBP | 60.05 | 60.05 | 0 |
| 15 | T1 | 1 | Cầu Đất | 60.45 | 60.45 | 0 |
| 15 | T1 | 2 | Centre | 54.60 | — | — |
| 15 | T1 | 2 | ĐBP | 64.10 | — | — |
| 15 | T1 | 2 | Cầu Đất | 58.90 | — | — |
| 15 | T1 | 3 | Centre | 807.20 | — | — |
| 15 | T1 | 3 | ĐBP | 62.50 | — | — |
| 15 | T1 | 3 | Cầu Đất | 59.70 | — | — |
| 15 | T3 | 1 | Centre | 58.20 | — | — |
| 15 | T3 | 1 | ĐBP | 61.30 | — | — |
| 15 | T3 | 1 | Cầu Đất | 70.50 | — | — |
| 15 | T3 | 2 | Centre | 61.95 | — | — |
| 15 | T3 | 2 | ĐBP | 65.40 | — | — |
| 15 | T3 | 2 | Cầu Đất | 71.15 | — | — |
| 15 | T3 | 3 | Centre | 56.85 | 56.85 | 0 |
| 15 | T3 | 3 | ĐBP | 64.10 | 64.10 | 0 |
| 15 | T3 | 3 | Cầu Đất | 96.15 | 96.15 | 0 |
| 30 | T1 | 1 | Centre | 52.65 | — | — |
| 30 | T1 | 1 | ĐBP | 61.40 | — | — |
| 30 | T1 | 1 | Cầu Đất | 64.25 | — | — |
| 30 | T1 | 2 | Centre | 56.20 | — | — |
| 30 | T1 | 2 | ĐBP | 64.10 | — | — |
| 30 | T1 | 2 | Cầu Đất | 58.90 | — | — |
| 30 | T1 | 3 | Centre | 1707.20 | — | — |
| 30 | T1 | 3 | ĐBP | 62.50 | — | — |
| 30 | T1 | 3 | Cầu Đất | 64.60 | — | — |
| 30 | T3 | 1 | Centre | 59.70 | — | — |
| 30 | T3 | 1 | ĐBP | 61.30 | — | — |
| 30 | T3 | 1 | Cầu Đất | 115.60 | — | — |
| 30 | T3 | 2 | Centre | 61.95 | — | — |
| 30 | T3 | 2 | ĐBP | 65.40 | — | — |
| 30 | T3 | 2 | Cầu Đất | 71.15 | — | — |
| 30 | T3 | 3 | Centre | 58.60 | — | — |
| 30 | T3 | 3 | ĐBP | 65.85 | — | — |
| 30 | T3 | 3 | Cầu Đất | 96.15 | — | — |

## A4–A6, regression scope and limitations

A4 full candidate and unchanged three-seed D comparison: NOT RUN after A3 FAIL.
FLOOR_PERSEED: NOT RUN (full cand1 coverage absent); no floor owner decision or
self-approval is asserted. Six-pair candidate CPU gate: NOT RUN after A3 stop.
A6 base/final T1/T3 Opera/b26 180 s dwells and tools/diag.mjs: NOT RUN after A3
stop; no A6 screenshots, tier/GPU measurements, visual approval or performance
claim exist. Selected native Chromium regressions below are separate from A6.

A5 traffic suite was nevertheless run on final and exact detached BASE with a
1500 s deadline, register preload and test-concurrency=1. Both have 138 tests:
115 pass, the same 6 fail, 11 inherited skips and 6 inherited TODOs. A corrected
BASE-cwd replay matches the initial baseline result. `traffic-test-comparison.json`
binds the exact six names and failure signatures; no new traffic failure exists.
These inherited failures are not the NO-GO reason.

Candidate-stage SELECTOR_FULL_SKIPPED: shared fixture readers triggered FULL
(46>40). The per-file dependency fallback was computed (619 files plus A5 list;
CLI expansion 645, full=false), but candidate A3 failed before A5 execution. After
runtime/test removal, final diff has seven files and selects 59/1720, full=false.
The final pinned-base --run is the one required for the delivered changes.
Both named selector paths have identical SHA-256
`b9fed1a65c50e5a6fff4ecf3e69b463e480fcd3a65ba30a08b06e6f6220a28c2`.
Every selector invocation has a 5400 s outer deadline. Mac-wide slot waiting is
permitted; it is not a NO-GO condition. The full suite was never run.

The first BASE CLI replay treated all selected filenames as changed, expanded to
97 files and bypassed the unchanged-file quarantine. It was stopped and retained
as test-select-base-expanded-stopped.log. Its three WDMAC watchdog tests had already
passed with empty-survivor assertions. The final BASE comparison uses the unchanged
selector exports on the exact final list, with the original seven changed paths,
so the same Darwin quarantine yields 58 executed files on each tree.

The selected I1e fixture spawns detached children then reads /proc on macOS. Both
replays therefore preload OUT/process_guard.mjs: before any signal it validates
live ancestry to the job's recorded shell/command PID, process start identity and
cwd inside this worktree/OUT. It intercepts group signals into individually checked
PIDs and cleans descendants on uncaught exceptions while the parent is alive.
Errors remain visible. A standalone I1e proof reports the expected ENOENT and all
three signaled PIDs are gone (guard-i1e-proof.json). No reparented or foreign PID is
signaled. Owned stop proofs and every guard signal are retained as JSON evidence;
process-guard-audit.json validates all 101 signal records against the ancestry,
start-identity and own-cwd rules; 775 signal requests were refused.
No read-only test or shared watchdog implementation was changed. TMPDIR is OUT/tmp.

Command: `node "$OUT/deadline.mjs" 5400 node
 /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs
 --base 2d17603bd4b81b83f7f41777b71cb845db30990b --run --no-cache`.

Final selector: `TEST_SELECT pass=843 fail=46 files=58 ms=851122 skip=4`.
BASE same-file selector: `TEST_SELECT pass=781 fail=79 files=58 ms=923094 skip=10`.
Final failed files: `tests/gfx_ao1a_bake.test.mjs`, `tests/net/nx79_road_scope_lifetime.test.mjs`, `tests/pages/build_pages.test.mjs`, `tests/v2/fixtures/nxjc/rendered.test.mjs`, `tests/v2/g3a_isolation.test.mjs`, `tests/v2/g3c_isolation.test.mjs`, `tests/v2/g4d_isolation.test.mjs`, `tests/v2/i1e_activation.test.mjs`, `tests/v2/nx21_port_isolation.test.mjs`.
All 43 distinct final named failures reproduce on BASE at the same test location with the same primary assertion/error; the selector reports 46 failure events including nested/duplicate events. No unmatched final named failure remains (`selector-comparison.json`).

The raw BASE/final totals differ. The detached BASE initially lacked the existing
server dependencies; linking the already-installed shared server/node_modules
(no installation) gives 37 tests, 36 pass, 0 fail, 1 skip in the four affected
server files. A six-test BASE replay also reproduces the existing G3a/G3c/G4D/NX21
assertions. These supplemental logs are retained; raw selector lines above have
not been rewritten to imply equal aggregate totals.

The selected NXJc/NXJcc native headless fixture passed on the initial BASE replay.
Final attempts failed before browser launch because all three shared Apple GPU
slots were busy. A respectful 20-minute attempt to acquire one lease also expired;
no shared lease was cleared. The same fixture was then rerun on BASE and failed
with the identical GPU-lock timeout (selector-nxjc-base-contention.log). Thus this
is reproduced base/env contention, not a final functional GPU certificate.
The selected browser consumer uses the existing gpulock, headless Chromium and
ANGLE Metal. js/, css/, index.html, content/ and lib/ are exactly BASE-identical
(ui-runtime-identity.json). No A6 result or visual-approval claim follows from
these selected regression runs.

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is base/env (/proc fixture)
and is left to Linux CI. Existing selected tests are executed as selected,
including their headless browser consumers if applicable; no browser restriction
was used to suppress regression files. No new browser test was added.

## Load guard (report only, no density/storage change)

Targets are the unchanged DENS×0.5 and tier caps. Directed usable storage excludes
origin boxes and approach stop margins; bubble membership uses the runner's six
samples. It is an aggregate lane-length estimate, not a local exit guarantee.
`load-guard.mjs/json` retain all 54 rows and the exact calculation.

| Tier | Want bikes range | Want cars range | Usable lane storage range m | Requested body+gap / storage range |
| --- | ---: | ---: | ---: | ---: |
| T1 | 5–78 | 1–11 | 476.65–5935.00 | 2.75%–12.40% |
| T3 | 8–169 | 1–22 | 1013.02–10515.43 | 3.56%–10.60% |

Body+gap lengths: bike 3.6 m; car 7.3 m is the van/truck upper bound (ordinary cars 6.0 m). Sparse-city aggregate storage cannot
establish room on the particular stuck exit; density, graph and signals were not
changed. Load-guard work is outside this mechanism's runtime scope.

## A7: final scope, archive and owner items

Final diff is limited to docs/TRJAM_REPORT.md and tools/qa/trjam/. Traffic runtime,
existing tests, controller API registry and every other read-only file match BASE.
The temporary one-row controller registry addition was an allowed incidental
while cand1 added gridlock; it was reverted with the feature. Final incidental
edits: none. No final GRIDLOCK export is claimed: the required candidate Provides
is deliberately absent after rejection. The final decision marker below remains.

`cand1-runtime.patch`: 22,159 bytes, SHA-256
`6b74a8e2c4fc03384a8e685cfe5c84d8ac29a65199f9003e8c06af185376d2fd`.
`cand1-complete.patch`: 188,304 bytes, SHA-256
`65819521a3e889b6f1ba345bbfbdfba52d7f3970bff6aa2dd091cfd84887261a`.
`cand1-tests.tar`: SHA-256
`3d44687c2cf7ddabf6d8d33287987087ed404823cf69ddc2bec504d10448bef3`.
Runtime restoration hashes are in `candidate-export-and-revert.json`.
Candidate test/tool/report/runtime commits are separate, Vietnamese, with the
requested Co-Authored-By trailer. No push or deploy occurred.
Own detached BASE and historical-port worktrees were removed after all their
replays finished; worktree-cleanup.json records the cwd/process and identity
checks. Shared dependencies were only unlinked from those own trees.

Live-versus-BASE: attached cd9.md's live column describes the older live source;
for example T3 b25 was live 1799.55 s /194 episodes versus CD9 1705.95/185. Those
figures serve historical context and A1 proof only. Post-TRSIG pinned BASE is the
floor here; its actual measured counts above differ from the older CD9 numbers.
No new live traffic run was made.

Owner questions: RETIRE_IN_VIEW remained true in rejected cand1. It used 164 probe
retires and permitted retirement in view; a separate visible-retire count was not
sampled. false is supported by the candidate unit test
but was not a matrix retune. The owner floor choice is not reached because A3
fails; no 3-seed-floor exception was self-approved.

## TRJAM (2026-11-14)

Dormancy is testable: pin all authoritative state and RNG counts, and prevent a
prepared controller from silently crossing the BASE/candidate boundary in the
fixture. Frozen runners can create temporary modules, so prove actual sidecar
coverage as well as output identity. Keep sidecar filenames outside unchanged
raw-data globs. A safe local recovery can improve average flow while increasing
long-stop episode counts and leaving other locks intact; the 6/12 probe is a
rejection, not evidence for relaxing the full gate or adding a city-wide repair.

TRJAM_DECIDED: REVERTED

STATUS: NO-GO: A3 only 6/12 target bubbles below 900 s (requires at least 8/12)
