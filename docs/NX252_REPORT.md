# NX252 — Lightning rejects invalid numbers

Date: 2026-11-12. Branch: mac/NX252. Host: darwin arm64, Node v24.22.2.
Dispatch HEAD and every base comparison: 97e97eaf5433f7f7cdb9e4aac082621014baf31d. The stale local noibo ref was never used as a diff target.
Evidence root: /Users/macstudio/hp-world-work/jobs-out/NX252/. Temporary helpers, comparison checkout and runtime evidence are outside the source checkout.

## Change and source identity

NaN night input passed through clamp into the gain and lastProxy, so a later valid frame remained poisoned. lightningSchedule had no duration check and Infinity could keep its loop running indefinitely.

The schedule now requires a finite, nonnegative number before RNG setup. The existing 600-second default, zero result, RNG, seed/revision handling and finite schedule algorithm remain intact. No finite duration cap was added.

update rejects a frame when any supplied frame.nowMs, weather.nowMs, frame.night, weather.precipitation or weather.transitionStart is not finite. Null and undefined retain the existing nullish defaults. Validation precedes clock sampling/source changes, schedule or anchor changes, proxy/pulse/bolt state, transforms and uniforms. Rejection returns the previous result by identity; the next valid frame matches a control that never received the rejected frame. wind, realDt and dt remain unconsumed and unvalidated.

luminanceProxy and thunderDelayS reject invalid numeric arguments with RangeError and preserve their valid/default formulas. Import/profile behavior and ready/dispose ownership are unchanged. No production import, timer, clock source, graphics resource, shader string, audio trigger or schedule event was added.

| Source | SHA-256 |
| --- | --- |
| Base lightning.js | 4a6b1fd1031f320e7bc82cd8267dc628af443b7f020da97b8d143d299adf7337 |
| Final lightning.js (10,811 bytes) | 9dbb44d55b3203992710d67584487e6ef4da915c1d479b96e757bddf5041a078 |
| New regression (16,229 bytes) | e38c9621303bcb5859e4b9d351a5ac50d5ea2329ca3dbef18882ec3ec16425fe |

All base input hashes and Git blob IDs are in base-hashes.json. Final source/test/blob identities, read-only file preservation and scope results are in final-audit.json. Commit identity is retained separately in commit.json after the local commit.

## TASK and A0–A6

| Item | Result | Evidence |
| --- | --- | --- |
| TASK 1 — duration entry check/default/zero/unchanged finite schedules | PASS | final.tap, base-schedules.json, schedule-comparison.json |
| TASK 2 — reject before all frame mutation; nullish defaults; full recovery | PASS | final.tap, NX252_RECOVERY and NX252_FRAMES diagnostics |
| TASK 3 — helper RangeErrors, no-DOM/profile and ownership behavior | PASS | final.tap, valid-comparison.json, final-audit.json |
| TASK 4 — all five profiles, both modes, timestamps/rain/anchors/counters/transforms/uniforms | PASS | final.tap; unchanged neighbours.tap; raw shaders and WEATHER_DATA preserved |
| TASK 5 — recovery assertion first, duration child only after recovery, 3-second child deadline | PASS | base-red.tap, base-red-detached.tap, final.tap; test body at line 58 |
| A0 — guidance, pinned source contracts and hashes | PASS | requires.json (6/6, RegExp m), base-hashes.json, guidance.txt, preflight.log |
| A1 — pre-edit symbol/caller/enumeration census | PASS | census.txt |
| A2 — deterministic base red, final required test green | PASS | base-red.tap exit 1 for NaN; final.tap exit 0, 1/1, no skip/TODO/cancellation |
| A3 — focused neighbours with unchanged assertions | PASS | neighbours.tap: 26/26, no skip/TODO/cancellation; tracked-census.log: 3/3 after staging new test |
| A4 — bounded CPU diagnostic and water connectivity | PASS, diagnostic base/env | diag-base-env.json; waterbfs.log exit 0, five reachable destinations |
| A5 — inspected full=false; required selector plus new regression | PASS after bounded continuation; inherited results below | selection.json, selection-check.json, selector-plan.json, selector-run.log |
| A6 — Provides/REQUIRES, syntax, scope, brands, no new Vietnamese JS literals | PASS (final recheck recorded outside report) | final-audit.json, syntax.log, test-syntax.log, diff-stat.txt, source-diff-check.log, staged-diff-check.log |

CLAUDE.md and relevant KNOWLEDGE sections (testing, E10, XB4d and native-host QA) were read. No applicable AGENTS.md or APPROACH_NX252.md exists inside this worktree. Admission log markers were checked upstream; no final_gate.log was read or synthesized. The task's report-only lesson requirement overrides the older instruction to edit KNOWLEDGE.md.

Census decision: No enumeration, caller, allowlist or fixture outside WRITE_SET needs an edit. XB4d/audio NX136 consume byte-identical valid schedules. No import was added; the audio adapter remains unchanged.

## Regression and exact byte/virtual evidence

The first sequential assertion creates T0 seed 7/revision 0, injects night:NaN at the first scheduled pulse +10 ms, then checks a valid night:1 frame at +20 ms against a fresh control. Unchanged production fails with “bad-night recovery: flash must be finite, got NaN” in a finite assertion, before the duration child starts. The final test's initial rejection snapshot leaves the initial result, diagnostics and uniforms intact. The same final test also reproduces the intended red result on detached BASE.

The required regression contains 500 warm rejected-frame snapshots, 4,000 following control frames and 150 fresh-instance fallback-anchor cases across T0/T1/T2M/T2/T3 and normal/reduced modes. It compares result identity, all numeric outputs (tolerance 1e-12), schedule/clock/proxy diagnostics, transforms, uniform values and references. Repeated valid pulse frames match control visibility/pulse IDs and exhaust the private bolt-frame counter without an extra consumed frame. Nullish fields, the weather clock even when shadowed, inactive weather, guarded clock sampling and ignored fields are covered.

The bounded duration child rejects 11 malformed durations with RangeError before seed/revision coercion (zero RNG coercions); zero and -0 produce [], and the default remains 600. Both child probes have an explicit 3-second timeout and must exit successfully rather than time out. The no-DOM child covers all five profiles, object gates, ready and idempotent dispose.

Five committed finite schedule fixtures include seed 19/revision 37: 14 strikes, 6,624 JSON bytes, SHA-256 1c34187f8a714998cd5300c134c0cfa0b8bf969f7d2335ddb78d76108b0a3950. The regression checks 65 short/exact-boundary/long prefix cases against finite schedules, including a 10,000-second reference. All authored pulse ranges and sound-delay formulas remain unchanged. The unchanged NX136 adapter emits 14 cues for these 14 strikes with zero timing error; NX218 needs no caller or audio change.

Independent direct BASE/current comparison: 616 finite schedule cases, 7,328,781 JSON bytes, exact equality; 1,080,090 virtual valid frames in 30 profile/mode/night traces, maximum numeric error 0; 106 valid helper cases, exact equality. Backward clock/revision checks remain unchanged. Trace hashes and input grids are retained in valid-comparison.json and schedule-comparison.json.

| Shader | Bytes | Unchanged SHA-256 |
| --- | --- | --- |
| VS | 572 | 04aadea2b02d11e0f2c442e700654fc6c2bae941c42ae978a77d7fbeaa9d43ea |
| FS | 1325 | 4b6f50c36cca8c6733247e57bd4e7e9667220fb49371d1a9408008a6814669b7 |

The existing safety tests still enforce the WEATHER_DATA rolling 3-flash limit, 0.6 proxy jump and 400 ms reduced support. WEATHER_DATA and its design constants remain byte-identical. The source sections implementing ready and dispose also remain byte-identical.

## Commands and exits

All long commands use the supplied local deadline.mjs helper. run-logged.mjs invokes that same helper and records exact argv, cwd, deadline, start/end and exit in commands.jsonl. The .tap evidence files retain the native host's default Node reporter format. Primary commands were:

| Exact command (dl is the supplied deadline helper) | Exit/result | Evidence |
| --- | --- | --- |
| dl 120 node "$OUT/preflight.mjs" | 0, contracts 6/6 | preflight.log, requires.json |
| dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=540000 tests/gfx_nx252_lightning_numbers.test.mjs | 1 before product edit; 0 after | base-red.tap, final.tap |
| Same required regression command in detached BASE | 1, same NaN assertion | base-red-detached.tap |
| dl 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=840000 tests/gfx_xb4d_lightning.test.mjs tests/audio/nx136_thunder.test.mjs tests/e10_hermetic_census.test.mjs | 0, 26/26 | neighbours.tap |
| dl 600 node --import ./tests/net/register.mjs "$OUT/compare-valid.mjs" | 0 | valid-comparison.log and JSON |
| dl 600 node tools/diag.mjs --port 58804 --quality lite --software | 1 on both final and BASE; identical missing assets | diag-final.log, diag-base.log, diag-base-env.json |
| dl 180 node --import ./tests/net/register.mjs tools/waterbfs.mjs | 0 | waterbfs.log, water_debug.png |
| dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 97e97eaf5433f7f7cdb9e4aac082621014baf31d --json --no-cache | 0; full=false, 353/1479 | selection.json, selection-check.json |
| dl 3600 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 97e97eaf5433f7f7cdb9e4aac082621014baf31d --run --no-cache | 124, recovered with unchanged planned commands | selector-run.log |
| dl 3000 node "$OUT/selector-continuation.mjs" | 124 near the end; conservative suffix rerun | selector-continuation.log |
| dl 900 node "$OUT/selector-continuation.mjs" selector-resume-final.json selector-final-coverage.json | 0, final 8 files / 38 tests | selector-final-continuation.log |
| dl 180 node "$OUT/scope-audit.mjs"; bounded node --check for product/test; git diff checks | 0; final recheck complete | final-audit.json, syntax.log, test-syntax.log, diff-stat.txt |

Literal selector result from the unmodified selector run engine used for the bounded continuation:

```text
TEST_SELECT pass=38 fail=0 files=8 ms=69221
```

The inspected plan includes all 353 selected files: root/net 48, v2 53, pages 6, other 24, server 222. The required 3,600-second invocation reached its deadline during homes_v2 and exited 124 before its aggregate summary. The first conservative serial snapshot covers a 203-file prefix and restarts homes_v2 for the remaining 150 paths with the original Node arguments, concurrency and assertions. That 3,000-second continuation also reached its bound near the end. The final recovery conservatively restarts v2_g0b_hooks and executes the last eight files. selector-final-coverage.json reports complete=true, exit=0, and the exact union of a 345-file completed prefix plus eight final files: all 353 selected paths. The final eight files pass 38/38 with no skip. Overlap around the deadline is intentional; no combined pass count is invented from overlapping runs. No full suite was requested and no selected file was dropped. Any existing skip and inherited failure counts remain visible in the literal result and retained logs; the new regression has zero skip/TODO/cancellation.

## Inherited failures and CPU runtime limits

| Selected test file | Failing cases | Classification | Identical BASE/current invariant | Evidence |
| --- | --- | --- | --- | --- |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | base/env | Missing prctl; identical four failures | nx86-base-env.json |
| tests/v2/i1e_activation.test.mjs | 1 | base/env | ENOENT scanning /proc | i1e-base-env.json |
| tests/v2/nx07_migration_scope.test.mjs | 2 | base/env | Linux supervisor rejects darwin; mutation passes in complete runs | nx07-base-env.json |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | base/env | Same held-startup assertion and Linux host guards | nx75-base-env.json |
| tests/pages/build_pages.test.mjs | 2 | base/env | Identical release refusal fingerprints | pages-base-env.json |
| tests/pages/glb_parts.test.mjs | 1 | base/env | Identical release refusal fingerprint | pages-base-env.json |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | 3 | base/env | Same two fixture issue arrays and interruption assertion | pages-base-env.json |
| tests/i18n/nx131_js_scan.test.mjs | 1 | base/env | Same inventory baseline assertion; lightning has zero findings | i18n-base-env.json |
| server/test/i1a_economy.test.js | 1 | base/env | ENOENT mkdtemp /work restart fixture | i1a-base-env.json |
| server/test/i1e_internal.test.js | 1 | base/env | ENOENT opening /proc/self/task/<pid>/children | i1e-server-base-env.json |
| server/test/nx102_route_census.test.js | 1 | base/env | Same 90000 ms test cancellation | nx102-base-env.json |
| server/test/nx140_gateway_seq_fuzz.test.js | 3 | base/env | Same minimization assertions and child RSS ceiling | server-late-base-env.json |
| server/test/nxzcap_port_room.test.js | 1 | base/env | Same actual 2 / expected 0 at line 182 | server-late-base-env.json |

I1e's existing /proc collector failed on Mac and left its interval fixture alive after all test bodies completed. Only the two fixture process groups, validated by the unique NX252 temporary pidFile path and parent/group IDs, received SIGTERM (4683 and 4659). The selector runner and its test worker were left running. i1e-process-recheck.log confirmed no matching fixture process remained.

The initial native V8/Wasm auth-test crash (end > addr) did not recur: the unchanged full file passed 13/13 in three current runs and two BASE runs. No identical BASE crash is claimed; native-reruns.json retains the original failure and all five results, following E10 three-pass flake guidance. The initial selected migration mutation timeout also did not recur in complete current/BASE runs (one mutation pass and two identical Linux supervisor failures each); early 180-second probes are retained and superseded. All 25 remaining distinct selected failure cases have exact BASE/current invariant evidence. No assertion, test timeout, baseline, or allowance was changed.

The CPU diagnostic used the repository's loopback static-serving pattern and only preinstalled local files. Final server PID 52689, base server PID 12726, port 58804 reused after close; both servers closed in finally. Both runs report tier 1 and the same CPU SwiftShader renderer (full renderer strings retained in diag-final-server.json and diag-base-server.json), with the exact source SHA-256 above. Both have 74 vehicles/36 walkers, all listed world invariants at zero, 7 console 404s and the same 12 missing asset requests across eight paths. The full bounded command and failure lists match exactly on BASE. No payload was downloaded or substituted.

CPU software functional diagnostics only. No screenshot, photometric, photosensitivity, FPS, or hardware GPU claim. No finite schedule design cap or WEATHER_DATA constant changed. Linux CI must rerun inherited platform-dependent cases.

The first detached regression invocation used a relative copy source from the detached cwd and did not find the test. It was immediately corrected to the absolute NX252 source; base-red-detached.tap then reproduced the intended NaN assertion. The setup-only failed invocation remains in commands.jsonl.

Remaining required gaps: none for the NX252 deliverable. Inherited host-only cases remain for Linux CI as listed above.

## Scope and delivery

Only js/gfx/weather/lightning.js, tests/gfx_nx252_lightning_numbers.test.mjs and docs/NX252_REPORT.md are changed. All other source, tests, census/allowlists, audio, constants, i18n baseline and KNOWLEDGE.md are read-only. scanBrandText/brandHits used the validated existing allowlist on changed files; zero new brand hits and zero added non-ASCII JS literals were found. Source contracts and all four Provides patterns were rechecked with RegExp flag m; behavior is covered by the required regression and focused neighbours.

Provides: export function createLightning(, export function lightningSchedule(, export function luminanceProxy(, export function thunderDelayS(. No signature or downstream caller changed.

Local delivery uses only mac/NX252 and the requested Vietnamese message/coauthor trailer. The resulting identity is captured in commit.json. Detached comparison checkout removal and the final TASK/A0–A6 checklist are captured in base-worktree-remove.log and self_review.md before completion. No push, deploy, release, child agent, credential access or publication was performed.

## NX252 (2026-11-12)

- Validate every consumed nullish frame number before sampling a clock or changing schedule/anchor/envelope state. A finite value on a later frame cannot repair a NaN retained by the safety proxy.
- Test rejection as an atomic no-op: snapshot state and uniforms, retain result identity, then compare following pulse/bolt frames with a control that never saw the malformed frame.
- Keep the finite NaN recovery assertion first in one sequential body; run potentially unbounded duration controls only afterward in an explicitly bounded child. Pin ordinary schedules by finite JSON byte/digest fixtures and preserve shader bytes and authored safety constants.
- Classify Mac-only inherited fixture/runtime failures using exact bounded commands on the pinned detached base, retain the real failure and cleanup evidence, and leave Linux assertions unchanged.

STATUS: GO
