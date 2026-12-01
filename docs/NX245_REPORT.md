# NX245 - Local benchmark cancellation

Base/source SHA: `97e97eaf5433f7f7cdb9e4aac082621014baf31d`. Branch: `mac/NX245`.
Native host: darwin/arm64, Node v24.22.2. Job began 2026-11-12 11:47:43 UTC.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX245`. No attachments, installs, downloads, child agents, push or deployment.

## Cause and change

The old cancellation boolean was checked only at camera boundaries. A valid C1
with no rendered frames kept its nominal and watchdog timers alive after cancel;
the pending memory scan also had no cancellation wakeup. Sequential teardown could
stop at the first restore exception and leave the running guard set.

Each run now owns one cancellation signal and wait registry. Waits register before
scheduling or suspending, settle once, unregister and clear all their timers and
frame completion callbacks. Memory scanning checks that signal before and after
slices and awaits. Queued hooks, heartbeat and scan callbacks become inert when
their run ends. Idle/double/late cancel is synchronous and inert where appropriate;
a later run receives a fresh signal.

One finally path attempts every cleanup action independently. It removes hooks and
intervals, restores occlusion/time/weather/pin/FPS and tracking, and stops stats
only when this run activated them. Tracking identity guards protect replacement
owners. A private entry reservation rejects reentrant profile providers before activation; validation errors release that reservation. An outer finally releases running even after restore failures. Optional
cleanupErrors metadata records step/message while preserving the primary abort.
FPS restoration belongs to this path; the public withBenchFps helper remains byte
identical. The existing optional weather API remains optional on interior refusal.

The uncancelled 120000 ms watchdog, nominal/extended dwell, late GPU refresh and
interrupted soak heartbeat semantics are retained. Imports and all code before
createBench and after its factory are unchanged; no geometry/shader/world, network,
user setting, public flag or required schema key was introduced.

## Source and byte evidence

| Item | Bytes | SHA-256 |
| --- | ---: | --- |
| Base js/gfx/bench.js | 18053 | 2ac4401781c7fb6ea7468b70ea5fe1633d873a6dd48f7009dace39e028be4f83 |
| Final js/gfx/bench.js | 21807 | b88d1c40e467f2b3340d78cb7d075876f0d0e642d5b74ed1b8ff50104acb491d |
| Final cancellation test | 26979 | 227f803d3984934a4d66821f70b92998288ca267bd3965d8658e13ab60ee8c34 |

Production delta: 3754 bytes. withBenchFps/import identity:
true/true.
The const platform= line remains byte identical, with exactly one existing exact
line allowlist exception. Read-only source hashes and scope are in requires.json
and source-audit.json. No bench_schema.js, i18n baseline, allowlist, caller,
KNOWLEDGE.md, lock, asset or other package file is edited.

## TASK and A0-A6

| Requirement | Status | Evidence |
| --- | --- | --- |
| TASK 1: run-scoped wakeup, idle/double/late cancel, clean next run | PASS | final.tap; metrics.json |
| TASK 2: registered waits, timers released, bounded memory cancellation, retained controls | PASS | final.tap; no extra timer firing on cancel; stale callback and timer-registration rejection cases |
| TASK 3: guaranteed cleanup, primary error, cleanup metadata, ownership and concurrency | PASS | eight-error cleanup matrix; active/refused stats, replacement tracker, reentrant run and failing unsubscribe controls |
| TASK 4: real createBench, virtual hooks/timers and required phase/race/control coverage | PASS | 28/28, zero failure/cancel/skip/TODO in final.tap |
| A0: instructions, pinned source contracts and hashes | PASS | requires.json: 6/6 m-flag regex checks against BASE; CLAUDE.md and relevant X0b/brand/census KNOWLEDGE guidance read; no applicable APPROACH_NX245.md found |
| A1: pre-edit caller and census audit | PASS | census.txt: 1261029 bytes; gfx_bench, NX135, perf_entry and read-only QA callers; 24 root gfx JS modules, no new module/enumeration or denied edit needed |
| A2: failing first on unchanged production; final same command | PASS | base-red.tap: 4 pass/13 fail in initial 17-case file; finalized BASE control: 5 pass/23 fail in 28; final.tap: 28/0 in 28 |
| A3: unchanged neighbours and platform pin | PASS with base/env | neighbours-final.tap and base-neighbours.tap: 13 pass/12 identical BUILD_RADIUS loader failures; brand-line-final.tap: 1/0 |
| A4: pure QA control changes; GPU/browser/diag | PASS / N/A | exact three-file diff; virtual functional evidence only; no visual, performance or owner approval claim |
| A5: required selector, all selected files and exact base comparisons | PASS with bounded continuation and base/env controls | full=false; all 363 selected files complete; 140 original completed files plus 223 replayed server files; 38 per-failure records accounted; no whole suite run |
| A6: source/Provides, syntax, scope, brands, i18n and hermetic census | PASS with inherited i18n | syntax logs exit 0; E10 3/0; zero added non-ASCII literals; inherited i18n findings only; source-audit.json |

REQUIRES_LOG admission was checked upstream as instructed. No live admission or
final_gate log was read or synthesized. The old exact boolean-only cancel source
contract is checked on BASE; final Provides and behavior check the replacement.
Provides createBench, withBenchFps and cancel each match their required regex and
are exercised through the real module in final.tap. Caller signatures are unchanged.

## Virtual cancellation gate

| Observation after 32 microtask turns | Unchanged base | Final |
| --- | ---: | ---: |
| Promise settled | false | true |
| Live timeout handles | 2 | 0 |
| Live interval handles | 1 | 0 |
| Virtual timers fired | 0 | 0 |

The first fixture is a valid golden C1 and emits no rendered frame. Its failing
base control fires the old virtual watchdog only in finally to release it before
restoring timer globals; it never waits 120 real seconds. The final abortReason
contains cancellation and survived=false. All hooks are absent and each registered
unsubscribe was called once. Cancellation during dwell, post-nominal first-frame
wait, pending scan and between completed cameras adds zero timer firings and
leaves zero handles. The first camera is committed before the boundary cancellation,
with only one teleport. Three watchdog/last-frame orders settle once, retaining
whichever primary outcome won. Eight simultaneous restore failures each record one
metadata entry, all eight callbacks are invoked once, and another run succeeds.
These are virtual functional counts, not host timing or GPU measurements.

## Commands and inherited observations

Every long command uses the supplied deadline.mjs helper (dl SEC COMMAND... below).
commands.jsonl records exact argument arrays, bounds, exits and durations. Files
ending .tap retain the requested command's native Node spec output and footer.

- A0/A1: dl 120 node /Users/macstudio/hp-world-work/jobs-out/NX245/preflight.mjs -> 0.
- A2/base/final: dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=540000 tests/gfx_nx245_bench_cancel.test.mjs -> base 1, final 0.
- A3: dl 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=840000 tests/gfx_bench.test.mjs tests/a11y/nx135_reduced_flash.test.mjs -> 1 on candidate and BASE, same 12 loader errors; all 13 gfx_bench cases pass.
- A3: dl 300 node --import ./tests/net/register.mjs --test --test-name-pattern="benchmark device detection" tests/pages/rel2_brand_gate.test.mjs -> 0.
- A5 inspect: dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 97e97eaf5433f7f7cdb9e4aac082621014baf31d --json --no-cache -> 0; full=false. selection-inspect.log retains raw output, selection.json the JSON portion.
- A5 run: dl 3600 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 97e97eaf5433f7f7cdb9e4aac082621014baf31d --run --no-cache -> 124 at the 3600 s bound, during server tests; all 223 server files then completed through the same unmodified selector engine (continuation exit 1 for the failures below).
- A6: dl 300 node tools/check_i18n_js.mjs --ci -> 1, 9656 inherited findings; BASE -> 1, 9657 findings. Normalized comparison adds zero and removes the obsolete cancellation literal; baseline stays read-only.
- A6: dl 300 node --import ./tests/net/register.mjs --test tests/e10_hermetic_census.test.mjs -> 0, 3/3.
- A6: dl 120 node --check js/gfx/bench.js and dl 120 node --check tests/gfx_nx245_bench_cancel.test.mjs -> 0.
- Source/brand audit: dl 180 node /Users/macstudio/hp-world-work/jobs-out/NX245/source-audit.mjs -> 0; final report hash and scope are refreshed after this report update.

## Selector coverage and literal result

The required one-hour command completed root/net (57 files), v2 (52), Pages (7)
and other (24): 140 files. Its server group was interrupted by the command deadline.
The continuation imported runTests/planRuns/loadSerial from the same read-only,
preinstalled selector and replayed all 223 originally selected server files, using
the same preload mapping and concurrency=1. Completed-group results exclude the
interrupted server prefix. selection-resume.json proves 140 + 223 = 363, missing=[],
extra=[], finished=true. final-input-verification.json confirms the final selection
has exactly the same 363 paths and full=false. All runs preceded the commit.
The finalized 28-case regression was also run after the final controller changes.

Literal continuation output (223-file server group):

```text
TEST_SELECT pass=1806 fail=7 files=223 ms=3380533 skip=4
```

| Completed group | Files | Pass | Fail | Cancelled | Skip |
| --- | ---: | ---: | ---: | ---: | ---: |
| root/net | 57 | 439 | 15 | 0 | 3 |
| v2 | 52 | 609 | 7 | 1 | 2 |
| Pages | 7 | 97 | 7 | 0 | 0 |
| other | 24 | 401 | 1 | 0 | 8 |
| server continuation | 223 | 1806 | 7 | 0 | 4 |
| Complete selected coverage | 363 | 3352 | 37 | 1 | 17 |

These are raw inherited-suite results, not a claim of a zero-failure suite. The new
regression has 28 pass, zero failure/cancellation/skip/TODO. The 38 named failure or
cancellation records have bounded per-name BASE comparisons in
failure-comparisons.json; none is waived as a whole-suite assumption.

| Inherited observation | Exact BASE/candidate evidence |
| --- | --- |
| 3 watchdog cases: absent /proc; failed worker retains handles | base-watchdog.tap; owned worker/descendant release JSON, after all three cases reported failure |
| 4 NX86 cases: missing prctl | base-nx86.tap, same source assertions |
| NX87 contracts and aggregate | base-nx87-full.tap, candidate-nx87-full.tap, nx87-comparison.json; A1/A14F pass on both exact reruns; ASSET1 initially had a host SIGTERM and both exact reruns fail on supervisor telemetry; remaining named failures reproduce |
| I1e process census | base-i1e.tap: same /proc failure; 180 s bound also recorded pending worker; owned detached descendants cleaned |
| 3 NX07 / 4 NX75 cases | base-nx07.tap, base-nx07-negative.tap, base-nx75.tap: explicit unsupported-darwin refusals, startup wait and the same 115000 ms negative-control timeout |
| 2 build Pages cases and GLB plan | base-build-pages.tap, base-glb-parts.tap: same pre-existing nonempty source-context/release plan errors and dry-run refusal; only stub_wrangler is used by the existing guard test |
| Catalog scratch refusal census | base-catalog.tap: same one-directory residue assertion; temporary directory suffix differs |
| 3 NX83 lifecycle/barrier cases | base-nx83.tap: same gate/barrier/input-helper assertions |
| JS inventory baseline coverage | base-i18n-test.tap: same false versus true baseline assertion; CLI comparison adds zero findings and removes one obsolete literal |
| Native age-band worker termination | exact base-age-band.tap and candidate-age-band.tap each pass all 7 cases; the batch-only termination is recorded as transient |
| Server I1a / I1e | base-server-i1a.tap: missing /work fixture; base-server-i1e.tap: missing /proc child census, normalizing only the PID |
| 3 NX140 resource controls | base-server-nx140.tap: same false observation assertions and native arm64 child-rss-ceiling resource baseline; evidence directory suffix differs |
| Port reconnect residue | base-server-nxzcap.tap: same 2 versus 0 assertion at the unchanged line 182 |

All comparison commands, bounds and exits are in commands.jsonl. Failed existing
workers were released only after their cases reported failure; PID records remain
in the release JSON files. No inherited assertion was changed. The temporary BASE
worktree's tracked diff was empty and its bench source retained the pinned hash;
base-worktree-remove.log records successful removal. No box/fix branch was held.

## Scope, timing and remaining observations

Exactly three allowed files are changed: js/gfx/bench.js, the new regression and
this report. The output report is identical. source-audit.json captures regexes,
validated-allowlist brand scans (zero added hits), the exact platform line, literal
inventory, read-only hashes, changed/untracked paths and git diff --stat BASE.
The source/test were last modified at 2026-11-12T13:19:10.128Z /
2026-11-12T13:18:05.850Z, before the 2026-11-12T13:32:43Z feature stop.
Validation/report work remained within the 2026-11-12T14:47:43Z hard stop.

The inherited native/repository fixture observations above remain for Linux CI.
No unresolved NX245 behavior, required test, scope or source-contract failure
remains. There is no visual, GPU performance or owner approval claim. The final
commit and post-commit scope checks are recorded separately in the evidence.

## NX245 (2026-11-12)

- A cancellation boolean cannot wake a suspended promise. Register waits before
  scheduling and settle them once while releasing timers and completion callbacks.
- Memory loops need cancellation checks around each slice and await, including
  already queued callbacks. Scope callbacks to their owning run.
- Attempt restores independently, preserve the primary error and expose cleanup
  failures. Release the running guard in an outer finally and stop only owned stats.
- Tracking identity protects newer wrappers. Keep optional restore APIs optional;
  retain interrupted-soak evidence and the unchanged public FPS helper contract.

STATUS: GO
