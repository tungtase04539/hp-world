# NX99 / NXWfc — Ride quality from one recent finished driver task

A ride now uses the full-precision result of one recent, finished driver task. The task remains historical work; G11 pays the separate later ride interval. All 61 owned regression checks pass, and all selected-test failures reproduce on the pinned base.

## Provenance and inputs

- Admitted BASE and initial HEAD: `1d752292065ce15ce922a8574abc031493cd807e`; branch `mac/NXWfc`.
- Source-facts snapshot: `be619be7265ce107524cb4ee895279c330269e7e`. Contracts were re-anchored on admitted BASE.
- Recorded local `git rev-parse noibo`: `3f9b2c2db091716b68e27d3ff288ad00defce11a`. Every task diff/selection uses the pinned BASE.
- Native evidence root: `/Users/macstudio/hp-world-work/jobs-out/NXWfc`. The rerun tag overrides the historical NXWf output name. This report is identical to `NXWfc_REPORT.md` there.
- Input archive: the named MAC_ATTACH `NXWf-in.tar`; SHA256 `1f573e0388124677b79b9aba100951d685e1448a7818315954135450d27b1989`. The adjacent checksum matches; listing rejected traversal, links and non-file/directory entries before extraction outside the repository, within 60 seconds. Only this input archive was extracted.
- All ten entries of `SHA256SUMS` pass (`archive-verify.json`, `archive-list.txt`, `input-sha256.json`, `inputs.txt`). Input helpers remain unchanged.
- REQUIRES_LOG source is solely the supplied `NXWfc-merges/noibo_merged_records.txt`: lines 3156 G5g, 1668 G11FUFU and 3623 I1bB. The anchored checks strip only the supplied line-number prefix. See `requires-log.txt`.
- Native arm64 CPU validation with preinstalled dependencies; no installs, child agents, push, deployment or release. Task start: `2026-11-11T11:42:14Z`; feature-stop/hard limits: `14:12:14Z` / `14:42:14Z`. Production edits ended at about `11:51Z`.

## Implementation and boundaries

Only `createRideProvider`, its necessary read-only imports and the required marker change in production. `available` is byte-identical to BASE, including exclusion of any live accepted task. `scope-audit.json` checks this mechanically and also compares the entire surrounding production source.

At quote, using q from the caller under the G11 account lock, the provider chooses the newest unused eligible task for that seller: car maps to taxi, motorbike to xe_om. It requires status done, both valid flags, result.finished true, matching task/result identity and job, finite numeric result.quality, and valid flag arrays without afk. Finish time must be inside the inclusive original quote window `[quoteTime - ORDER_TTL_MS, quoteTime]`. Equal finish times sort by task_id ascending. Score magnitude never ranks candidates. The 30-minute freshness window reuses the existing G11 TTL as an engineering bound.

An open or done ride order reserves its qualityTaskId. Cancelled/expired orders do not reserve it. The quote adds qualityTaskId and qualityTaskFingerprint only when it binds a task. The SHA256 fingerprint includes account, task ID, job, exact SQL finish timestamp, complete JSONB result and task flags. SQL epoch text preserves microseconds; the rounded numeric quality column is not the score source.

Verification re-reads that same task through q, checks the original quote window and exact evidence, and rejects competing open/done bindings. Missing, foreign, wrong-job, changed or invalid evidence returns ride_unverified, with no replacement task or quality fallback. Full result changes and even a one-microsecond finish change are tested. Valid bound quality is clamped by clampQuality using the existing economy table, range 0.8–1.25.

With no eligible binding, quote/verify/receipt shapes remain unchanged and quality stays 1. A task finishing after the order was quoted cannot retrofit quality. Bounded test diagnostics and this report record fallback reasons: absent eligible task, stale/future result, already reserved/used score, foreign seller, wrong job, unfinished/invalid/substituted evidence, afk and malformed score/flags. There is no public fallback-reason field or new flag.

Route planning/fare, distance/duration, seat/alight, channel, session freshness, reconnect/restart and accepted-task checks remain intact. G11 retains rank, counters, 3/day pair cap, replay, money, effects and the +10% customer bonus after the quality clamp. G5 task state/wage/XP, G2 payroll, receipt format, registration, transport policy, fuel/rental and jobs4Transport remain unchanged. No migration, ledger kind, shared rule/content or feature adapter changes.

Provides: `createRideProvider` and `export const G11_RIDE_TASK_QUALITY_V1 = 'g11.ride-task-quality.v1'`. Requires 12/12, attached log requirements 3/3 and Provides 2/2 pass.

## Regression and finance evidence

The tests were written and run before production edits, using real G5 transport scoring, real G2 finishing, real ride.ask/cars membership, the real I1 alight observer and real G11 settlement. An initial fixture query used a nonexistent ledger column; it was corrected while production still matched BASE. The corrected pre-edit run was 32 pass / 23 expected failures. A1 reached the actual defect: the finished task scored 1.2 but BASE verified 1 and paid 14,895.

The final expanded tests on BASE are 34 pass / 27 expected failures. Candidate: **61 pass / 0 fail / 0 skip / 0 TODO** (`regression-base-final.txt`, `regression-final.txt`). The fixture includes no fake ride provider and uses no attachment at test runtime. G2 purity is **2/2** (`purity.txt`).

Real A1 ledger trace (amounts in game currency; complete IDs/receipts in `behavior-final.json`):

| Source / key | BASE | Final | Work |
| --- | ---: | ---: | --- |
| job4_rental / job4rent:<taskId> | -30,000 | -30,000 | Existing G2 taxi acceptance |
| job4_wage / job4:<taskId> | 21,665 | 21,665 | Finished G5/G2 task, quality 1.2; XP 13 |
| svc_buy / svc_buy:<orderId> | -19,000 | -19,000 | Later ride |
| svc_wage / svc_wage:<orderId> | 14,895 | 17,873 | Later 250-second ride; quality 1 → 1.2 |

The G5 interval is `[1793554791667, 1793555069431]` Unix ms, 277.764 seconds (4.6294 verified minutes). The ride interval is `[1793555070431, 1793555320431]`, 250 seconds, starting one second after G5 finished. G11 sees earnedToday 21,665 and the prior work counter; it never pays those G5 seconds again. Task rows and XP are identical before/after the ride. The fixture aligns the SQL timestamp of the historical wage to its injected clock; the wage itself comes from real G2 settlement.

All clamp cases settle through real G11:

| Stored result | Rounded column | Verified quality | Seller wage | Buyer charge |
| ---: | ---: | ---: | ---: | ---: |
| 1.3 | 1.3 | 1.25 | 18,619 | 19,000 |
| 0.5 | 0.5 | 0.8 | 11,916 | 19,000 |
| 1.23456 | 1.235 | 1.23456 | 18,389 | 19,000 |

The out-of-range values are trusted-store safety fixtures, not a claim that normal G5 scoring emits them. Actual shared G5 recordings produce 1.2, 1.25 and an invalid result; server and `js/v2/solo/jobs4.js` twins use identical stored task/seed/events and match validity, quality, money, XP, verified minutes and replay. Services remain online-only.

No-task BASE/final serialized evidence matches exactly after normalizing generated UUIDs/session identities, per-account ledger sequence IDs and SQL wall clocks:

- Output/projection: 1,032 bytes, SHA256 `b1a5a446cf9cfc0044218951666d6d434d9984132a789e960983cb299b253d2e`.
- Complete affected order/log/wallet/passive rows, task/XP state and events: 2,106 bytes, SHA256 `307261a32c288da089e8ac3531af11e7aeb7e90b3581c19844ede8ace8570a33`.

Quote and verification also assert literal serialized legacy shapes. No-task receipt wage stays 14,895, with buyer/seller balances 981,000 / 1,014,895. See `behavior-final.json` and both regression logs.

Coverage includes newest valid matching task and stable ties; freshness endpoints, stale and future results; precision/clamps; changed result under the same ID; foreign/wrong-job/missing evidence; open/done reservation and second ride quality 1; accepted work exclusion at quote/verify; no later retrofit; session/reconnect/restart/channel/seat/distance/duration/alight checks; exact 10-second alight and 2,500ms state boundaries; rollback/retry; three counted rides then pair_cap; concurrent completion/replay with exactly one svc_wage per ride.

Normal enabled directory discovery boots unmodified FEATURES and links before listen; whenI1Ready is called only after boot in the test. Disabled registry/transport touch no provider, route, timer or DB ports. No startup registration was changed.

## Selected tests and base/env classification

Both primer copies have identical SHA256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`. Selection admits **full=false, 242/1321 files**. No full suite was run. PGlite processes run serially.

Attached-primer result, exit 1:

```text
TEST_SELECT pass=1760 fail=8 files=242 ms=1653637 skip=8
```

Host-primer result:

```text
TEST_SELECT pass=1758 fail=10 files=242 ms=1404034 skip=8
```

All ten host-run failures are base/env under the binding Mac test rule, rather than deliverable failures. Each base comparison restored the exact pinned production source and removed owned additions temporarily; `*-base-context.json` records empty tracked/untracked diffs and exact restoration. `base-env-comparison.json` compares full diagnostics, normalizing only volatile OS PID/fixture clocks and Node internal runner frames/nested TAP duration fields. All ten match. The first run passed the two world-scheduler checks; the host run later failed them. A clean BASE rerun reproduces both at the same world_v2_http:118 end-event count assertion (2 versus 1), including its wrapper child exit (1 versus 0); see base-env-world.txt. No world source was changed.

| Selected case | Class | Matching BASE diagnostic | Evidence |
| --- | --- | --- | --- |
| I1e smoke timeout cleans a real detached grandchild before returning | base/env | Error: ENOENT: no such file or directory, scandir '/proc' | `base-env-v2.txt` |
| NX07 migration scope: migration 220 target accepts current catch-up | base/env | Error: NX75 supervisor requires Linux with readable /proc, prctl(PR_SET_CHILD_SUBREAPER), and Python 3 (python3 on PATH); unsupported platform: darwin | `base-env-v2.txt` |
| NX07 migration scope: G9r migration 240 target accepts current catch-up | base/env | Error: NX75 supervisor requires Linux with readable /proc, prctl(PR_SET_CHILD_SUBREAPER), and Python 3 (python3 on PATH); unsupported platform: darwin | `base-env-v2.txt` |
| kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD | base/env | Inherited source-context/release-reference diagnostics (exact complete body matches BASE) | `base-env-pages.txt` |
| deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản | base/env | Existing stub exits 1 instead of expected 2 after the same inherited build refusals | `base-env-pages.txt` |
| I1a durable reopen across VN midnight preserves fleet remainder, accrual identity and collection replay | base/env | Error: ENOENT: no such file or directory, mkdtemp '/work/i1a-restart-XXXXXX' | `base-env-server.txt` |
| I1e rejected options and startup timeout leave no generated fixture or child | base/env | Error: ENOENT: no such file or directory, open '/proc/self/task/37572/children' | `base-env-server.txt` |
| NX11 nx11_world_provider: production HTTP boots once, rejects a real duplicate and tears down | base/env | Same world end-event count 2 != 1 at world_v2_http:118; wrapper child status 1 != 0 | `base-env-world.txt` |
| NX90 same claim, same/new request receipts, concurrent drains and a new cycle never duplicate a gain | base/env | 403 not_eligible instead of 200; same assertion/data after volatile clocks normalize | `base-env-server.txt` |
| G15b REAL HTTP + connected V2 clients: accepted derived area, identical state, one start/end; unrelated/stale/cleared/reconnect excluded | base/env | Same world end-event count 2 != 1 at world_v2_http:118; wrapper child status 1 != 0 | `base-env-world.txt` |

The unchanged I1e smoke test reports ENOENT /proc, completes its named cases, then retains child handles. Only its captured owned worker/descendants were reaped; the failing result was retained. Ownership/cleanup evidence is in `selector-processes.json`, `selector-worker-timeout.json`, `base-env-v2-owned-cleanup.json` and `test_select_host-owned-cleanup.json`. The host run also has a 600-second per-file ceiling inside the required 1,800-second overall deadline. The build checks use their existing stub; no real deployment occurred.

## Commands, scope and limits

`INPUT=/Users/macstudio/hp-world-work/jobs-out/NXWfc/input/NXWf-in`, `BASE=1d752292065ce15ce922a8574abc031493cd807e`. Every substantive validation command, exact argv, exit and duration is recorded in `commands.jsonl`; outputs are the corresponding .txt files. Deadline wrapper is the unchanged attached run-deadline.mjs (60/120/600/1800-second bounds as specified).

| Evidence | Exit | Seconds | Exact deadline-wrapped command |
| --- | ---: | ---: | --- |
| `inputs.txt` | 0 | 0.087 | `node /Users/macstudio/hp-world-work/jobs-out/NXWfc/input/NXWf-in/run-deadline.mjs 60 node /Users/macstudio/hp-world-work/jobs-out/NXWfc/input/NXWf-in/verify-contracts.mjs inputs` |
| `requires-before.txt` | 0 | 0.09 | `node /Users/macstudio/hp-world-work/jobs-out/NXWfc/input/NXWf-in/run-deadline.mjs 60 node /Users/macstudio/hp-world-work/jobs-out/NXWfc/input/NXWf-in/verify-contracts.mjs requires` |
| `requires-log.txt` | 0 | 0.084 | `node /Users/macstudio/hp-world-work/jobs-out/NXWfc/input/NXWf-in/run-deadline.mjs 60 node /Users/macstudio/hp-world-work/jobs-out/NXWfc/requires-log.mjs` |
| `regression-base-corrected.txt` | 1 | 2.113 | `node /Users/macstudio/hp-world-work/jobs-out/NXWfc/input/NXWf-in/run-deadline.mjs 600 node --test --test-concurrency=1 server/test/nx99_ride_quality.test.js` |
| `regression-base-final.txt` | 1 | 4.152 | `node /Users/macstudio/hp-world-work/jobs-out/NXWfc/input/NXWf-in/run-deadline.mjs 600 node --test --test-concurrency=1 server/test/nx99_discovery.test.js server/test/nx99_ride_quality.test.js` |
| `regression-final.txt` | 0 | 4.142 | `node /Users/macstudio/hp-world-work/jobs-out/NXWfc/input/NXWf-in/run-deadline.mjs 600 node --test --test-concurrency=1 server/test/nx99_discovery.test.js server/test/nx99_ride_quality.test.js` |
| `purity.txt` | 0 | 0.138 | `node /Users/macstudio/hp-world-work/jobs-out/NXWfc/input/NXWf-in/run-deadline.mjs 600 node --test tests/v2/g2_purity.test.mjs` |
| `selection-final.txt` | 0 | 0.636 | `node /Users/macstudio/hp-world-work/jobs-out/NXWfc/input/NXWf-in/run-deadline.mjs 120 node /Users/macstudio/hp-world-work/jobs-out/NXWfc/input/NXWf-in/primer/test_select.mjs --base 1d752292065ce15ce922a8574abc031493cd807e --json` |
| `selection-host-final.txt` | 0 | 0.676 | `node /Users/macstudio/hp-world-work/jobs-out/NXWfc/input/NXWf-in/run-deadline.mjs 120 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 1d752292065ce15ce922a8574abc031493cd807e --json` |
| `test_select.txt` | 1 | 1654.183 | `node /Users/macstudio/hp-world-work/jobs-out/NXWfc/input/NXWf-in/run-deadline.mjs 1800 node /Users/macstudio/hp-world-work/jobs-out/NXWfc/input/NXWf-in/primer/test_select.mjs --base 1d752292065ce15ce922a8574abc031493cd807e --run` |
| `test_select_host.txt` | 1 | 1404.653 | `node /Users/macstudio/hp-world-work/jobs-out/NXWfc/input/NXWf-in/run-deadline.mjs 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 1d752292065ce15ce922a8574abc031493cd807e --run --test-timeout 600000` |
| `base-env-server.txt` | 1 | 26.334 | `node /Users/macstudio/hp-world-work/jobs-out/NXWfc/input/NXWf-in/run-deadline.mjs 600 node --test --test-concurrency=1 server/test/i1a_economy.test.js server/test/i1e_internal.test.js server/test/nx90_claim_relationship.test.js` |
| `base-env-v2.txt` | 1 | 32.842 | `node /Users/macstudio/hp-world-work/jobs-out/NXWfc/input/NXWf-in/run-deadline.mjs 180 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=spec --test-timeout=120000 tests/v2/i1e_activation.test.mjs tests/v2/nx07_migration_scope.test.mjs` |
| `base-env-pages.txt` | 1 | 218.072 | `node /Users/macstudio/hp-world-work/jobs-out/NXWfc/input/NXWf-in/run-deadline.mjs 600 node --test --test-concurrency=1 --test-name-pattern 'kế hoạch dựng từ HEAD\|deploy_pages: giữ cổng' tests/pages/build_pages.test.mjs` |
| `base-env-world.txt` | 1 | 8.514 | `node /Users/macstudio/hp-world-work/jobs-out/NXWfc/input/NXWf-in/run-deadline.mjs 180 node --test --test-concurrency=1 --test-timeout=600000 server/test/nx11_world_provider.test.js server/test/world_v2_http.test.js` |
| `base-env-comparison.txt` | 0 | 0.138 | `node /Users/macstudio/hp-world-work/jobs-out/NXWfc/input/NXWf-in/run-deadline.mjs 60 python3 /Users/macstudio/hp-world-work/jobs-out/NXWfc/compare-failures.py` |
| `base-env-host-comparison.txt` | 0 | 0.144 | `node /Users/macstudio/hp-world-work/jobs-out/NXWfc/input/NXWf-in/run-deadline.mjs 60 python3 /Users/macstudio/hp-world-work/jobs-out/NXWfc/compare-failures.py test_select_host.txt base-env-host-comparison` |
| `provides.txt` | 0 | 0.078 | `node /Users/macstudio/hp-world-work/jobs-out/NXWfc/input/NXWf-in/run-deadline.mjs 60 node /Users/macstudio/hp-world-work/jobs-out/NXWfc/input/NXWf-in/verify-contracts.mjs provides` |
| `runtime.txt` | 0 | 0.09 | `node /Users/macstudio/hp-world-work/jobs-out/NXWfc/input/NXWf-in/run-deadline.mjs 60 node -p 'JSON.stringify({node:process.version,platform:process.platform,arch:process.arch})'` |

An initial changed-file scan hit a Markdown lexing error; prose apostrophes were reworded and the unchanged checker rerun. Final changed-file brand result: `CHANGED_BRAND files=4 hits=0`. Final Requires/Provides and allowlist/boundary checks pass; `name-status.txt`, `stat.txt`, `scope-audit.json` and `diff-check.txt` cover the final staged/committed diff against pinned BASE.

Owned files:

- `server/src/game/jobs4/transport.js` — provider, marker, necessary read-only imports only.
- `server/test/nx99_ride_quality.test.js` — inline reusable scorer/store/ride/settlement fixtures and regression matrix.
- `server/test/nx99_discovery.test.js` — actual default directory discovery and disabled-port proof.
- `docs/NX99_REPORT.md` — this report.

G2 pay, solo jobs4, G11 services, registry, I1 provider adapter and KNOWLEDGE.md retain BASE bytes. All unspecified files and the protected UI, Board API, hobby split and world/render paths remain outside the diff. No public flags or repins.

Limits: one in-memory PGlite connection with serialized processes and queued concurrent requests; no multi-connection PostgreSQL concurrency claim. Native CPU functional evidence only. diag, waterbfs and screenshots are N/A because there is no world/render change. The Linux integration rerun remains with laptop CI. Owner questions: none required for this scope; the freshness bound is explicitly engineering, and existing owner-approved economic numbers were reused.

## Append-ready lessons

- Ride quality may reference one recent finished task while G11 alone owns the later ride settlement. Keep the accepted-task exclusion unchanged and never consume or repay the referenced task.
- Bind task identity plus exact account/job/finish/result evidence at quote. Read full-precision result.quality; numeric task columns can round. SQL epoch/JSONB text permits exact change detection, including sub-millisecond finish changes.
- Reserve one scored task through existing open/done order metadata under G11 account locks. Unbound orders retain quality 1 permanently; changed bound evidence must refuse rather than select another task.
- Native selected-test failures need exact pinned-base proof. Retained process cleanup must be limited to captured owned children and must preserve the failed assertion.

Commit evidence: `commit.txt` and `commit-verification.json`; Vietnamese subject with the requested co-author trailer. Final item-by-item audit: `self_review.md` in the native evidence root.

## merge with noibo NX99

NXWfcF merges `fix/NXWfc` (`43df753f59fce39ecaacaa1b089b7c3abd37be03`) into the result branch created from noibo (`ddfd6b706eab21f0a3e7e640e53215529e7afc64`). The earlier NX99 implementation is replaced by the branch implementation, including strict string flags and exact SQL finish/result/flags fingerprint evidence. There is one provider path and one marker, immediately after the provider doc comment. The `available` query and all surrounding production code retain noibo bytes.

The single quality suite starts with the 425-line branch version. It ports uncovered noibo cases for missing/invalid evidence, cancelled/offered tasks, both vehicle selection/ties, freshness, start replay, competing done-order verification, accepted jobs, driver reconnect, short routes, malformed alight observations, stored-score solo replay and durable no-task golden hashes. The new malformed column-flags regression fails on unchanged noibo and passes with the retained branch provider. No test names are duplicated.

The two noibo registration cases are retained. The final continuation baseline includes the NX95 tour and NX94 photo providers, so the enabled assertion now pins the current five providers (eat, fleet_rental, photo, ride, tour). Branch discovery keeps its distinct boot with unmodified default FEATURES and complete I1_FEATURES checks; its duplicate disabled-registry/transport test is dropped in favour of the noibo registration test. The preceding sections describe the historical Mac run. Current Windows commands, outcomes, selected-test line, scope and clean merge-tree evidence belong to `jobs-out/NXWfcF/NXWfcF_REPORT.md`. No feature, economy, UI, chess or hobby-policy change is added by this fix round.

STATUS: GO
