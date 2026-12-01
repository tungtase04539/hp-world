# NX149 / NYEc committed street help

The scoped producer is implemented and its 22 focused checks pass. Acceptance is NO-GO because the two new endpoints are absent from the protected NX102 route inventory. That creates seven new census failures; these are not base/env failures.

Pinned base: `888b95ac119b2e17bd2dddbadded9a2f1035e952`.
Code commit: `8edc542a20a13175bbe5e45614f4ea9ac7d2b572` on `mac/NYEc`.
Host: native darwin arm64, Node v24.22.2 (`host.json`). Work began 2026-11-11 19:28:36 UTC. All production/test changes were frozen before the final selected runs, well before T+175. No push, deployment or release was performed.

## Inputs and contracts

Attachment SHA-256: `9f7e3acf57f0ee8693fb914ef22e2bd7a4df0ac968c9c18d81efada5b921f9ad`. TAR members were checked for absolute paths, traversal, links and special files before extraction outside the repository. Extraction took 0.002 seconds. No evidence archive was unpacked. All 12 supplied SHA256SUMS manifest entries pass.

Read CLAUDE.md, relevant KNOWLEDGE.md, facts.md, approach-facts.md and contract-H.md. Initial HEAD equaled the pinned base, which overrides the stale local noibo ref for every diff. All 12 source REQUIRES and 8 PROVIDES pass the supplied audit. Its five REQUIRES_LOG entries are explicitly DISPATCH_LOG_GATE: dispatch admission is an input, not a native claim that live logs were reread.

The native and extracted primer copies are byte-identical: SHA-256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`. Input/audit evidence is under `/Users/macstudio/hp-world-work/jobs-out/NYEc`.

## Implementation

Three production files provide the discovered lazy feature, producer/archive readers and migration243. Normal FEATURES plus V2_ENABLED exposes authenticated POST `/v1/street-help/start` and `/v1/street-help/submit`. Disabled registration has zero host/content/DB/route/timer effects for this feature; anonymous calls do not initialize content or the service. Services are resolved at request time, including when street_help registers before world_v2.

Start retains a producer UUID, random seed, canonical six-field occurrence, canonical lead, integer trusted start time, actual hoc_viec mechanic task and NYEa task hash. Submit uses scoreStreetHelp on that retained task and raw actions with trusted elapsed time, actor, NPC, current occurrence and weather intensity > .15. The local loader converts every NPC index record and includes policy, jobs/ranks, anchors and paths. Its world_copy overlay copies the events object without rewriting the borrowed table. Display variants/copy are excluded from occurrence identity.

Authority resolution can query the database, so it runs outside db.tx. Under the account row lock, the producer samples trusted time and the live accepted session/connection, rejects replaced/stale/nonfinite state and rechecks after storage awaits. The bounded authority envelope must remain within 2000 ms and the same calendar day. Native fractional app.nowMs and lastAcceptT values are handled consistently while retained epoch times are integer milliseconds. Stop is idempotent, drains in-flight work and prevents stale callbacks from committing.

Task/request/success writes commit atomically. SQL enforces account/occurrence and account/request uniqueness, account ownership, status/completeness, epoch ordering and lowercase hash shape. Same-request and new-request matching-proof replays precede mutable world eligibility after authentication/ownership. Different intent/proof conflicts. No cross-account request lookup or money/XP/reputation/relationship award is introduced; NXVd alone owns relationship consumption/gain.

Readers project exactly the 12 H fields from complete committed requested-account successes. They neither write nor recompute old lead attribution. Missing/foreign/pending/incomplete rows return null; query errors throw. Lists sort helpId ascending, default/cap128, reject invalid limits and remain archive readers rather than consumption cursors.

## Red and focused green

- `red.txt`: initial missing-route assertion before creating production files.
- `red-enabled.txt`: corrected actual V2_ENABLED test on the pinned production tree with all three candidate production files withheld; assertion failure at missing start route, without import errors. testConfig does not map an overrides-only V2_ENABLED value into config, so the final regression sets the actual flag.
- `red-final-a1.txt`: the final exact A1 test rerun on clean pinned production; exit1 at `normal feature discovery must register start`, no missing-module error.
- `reader-red-clock.txt`, `authority-red.txt`, `clock-red.txt`: additional candidate regressions exposed incomplete eventType coercion, a queryable-authority transaction boundary and rejection of the native fractional clock. All were corrected before the final frozen-source validation.
- `focused-final.txt`: **22 pass, 0 fail, 0 skip**. `selected-nx149.txt` independently records the same 22 passes inside the selected server batch.

Real loopback HTTP evidence: `NX149_HTTP canonical=k2.2.0 lead=npc.n18_chu_tam start=200 submit=200 committed-reader=1`. Real K2/K5 dry/wet schedules use actual retained mechanic inputs, including paired torque. A valid occurrence bus notice produces no success. The real under-18 policy permits used=0 and rejects used=3600 with the clock installed before normal feature registration.

Coverage includes both start/submit account/session/policy/finite-position gates; malformed/spoofed intents; foreign help/lead/zone; stale accepted position, sleep, weather, expiry and insufficient remaining time; early/late/incomplete/reordered/oversized/future logs; hashes and exact projections; same/new-request replay and conflict; concurrent actions and direct SQL constraints; rollback after task/success writes; durable restart; stop; reader faults and old attribution; unchanged seeded money/XP/relationship state; and 129 real route-produced successes proving list order/default/cap. No successful help fixture is inserted.

Both public and game fixtures execute the real migration runner, reapply without loss and verify indexes, domain/completeness/hash/time/FK checks, cascade and runner RLS/server_only behavior. Concurrency evidence is real PGlite with serialized test processes and concurrent action calls, not a multi-connection database claim.

## Selected validation and base attribution

`selection.json` selects **332/1398 files, full=false**, audited before --run. All 332 selected files have completed results from unchanged source and the unchanged primer: 73 nonserver files from the combined invocation plus all 259 server files from a fresh bounded serial batch. `selection-coverage.json` verifies the exact union and all four production/test SHA-256 values.

The combined 1800-second invocation reached its limit during the server group and has no completed aggregate footer. Its completed nonserver groups are retained in `selected-final.txt`. The entire server selection was rerun through the exported, unmodified primer runTests with concurrency1; `selected-server.txt` completed inside its own 1800-second bound. These are completed batches, not a claim that the combined invocation finished.

| Completed group | Files | Pass | Fail | Skip |
|---|---:|---:|---:|---:|
| root/net | 11 | 45 | 0 | 1 |
| v2 | 49 | 744 | 11 | 1 |
| pages/build | 2 | 50 | 2 | 0 |
| other | 11 | 147 | 0 | 0 |
| server | 259 | 1875 | 13 | 7 |
| Total completed coverage | 332 | 2861 | 26 | 9 |

Literal completed server-batch footer:

```text
TEST_SELECT pass=1875 fail=13 files=259 ms=1514993 skip=7
```

All nine failed files were rerun against clean pinned production with the five candidate files withheld, then restored byte-for-byte (`base-state.txt`, `base-held-files.json`, `base-comparison-control.txt`). First base footer:

```text
TEST_SELECT pass=69 fail=17 files=9 ms=392563
```

Two additional gateway-fuzz retries reproduce the remaining intermittent selected cases on the base with unchanged resource limits. Comparison matches testcase, assertion/error and normalized PID/temp/evidence paths, not just file names. `failure-comparison.json` accounts for **19 base/env cases and 7 candidate-only census cases, zero unclassified differences**.

| File | Failed cases in selected runs | Attribution |
|---|---:|---|
| server/test/i1a_economy.test.js | 1 | base/env: unavailable /work fixture path |
| server/test/i1e_internal.test.js | 1 | base/env: Linux /proc children path |
| server/test/nx140_gateway_seq_fuzz.test.js | 3 | base/env: same minimization/RSS failures reproduced, including base retries; limits unchanged |
| server/test/nx91_lifecycle.test.js | 1 | base/env: same existing provider-list expectation |
| tests/pages/build_pages.test.mjs | 2 | base/env: identical public-plan/CLI assertions |
| tests/v2/i1e_activation.test.mjs | 1 | base/env: Linux /proc process collection |
| tests/v2/nx07_migration_scope.test.mjs | 2 | base/env: identical native process-fixture failures |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | 8 | base/env: same absent borrowed-session fixture |
| server/test/nx102_route_census.test.js | 7 | NEW: two unclassified street-help routes; base passes these cases |

The Linux process-collection test left synthetic timer descendants alive after its recorded failure. Only those verified test-owned descendants were terminated so subsequent tests could run; both final/base cleanups and identities are retained in `selected-final-native-cleanup.json` and `base-native-cleanup.json`. No failure was removed or converted into a pass. `selected-preliminary.txt` preserves the earlier invocation stopped to correct the fractional-clock defect.

## Acceptance blocker and handoff

NX102 reports `unclassified_route` for both `/v1/street-help/start` and `/v1/street-help/submit`. Its hardcoded inventory/adapter reconciliation then skips on-mode probes, causing seven assertions at nx102_route_census.test.js lines101,134,150,172,179,188,204. This is a new integration failure, not a native exemption.

The required follow-up is to add reviewed classifications and real task/accepted-session probe adapters in `server/test/fixtures/nx102/routes.json`, `server/test/fixtures/nx102/adapters.json`, and the owning setup code in `server/scripts/route_census.mjs` as needed. These are outside the explicit WRITE_SET and remain unchanged. Then rerun the census and selected checks. The scoped implementation cannot receive GO with that coverage gate missing.

## Scope and limits

Manifest, source contracts, changed-file brands and scope audits pass. The only deliverables are the three production files, server/test/nx149_committed_help.test.js and this report. Existing migrations, policy, NPC relationships/completions/facts, economy/caps, Activities, chess Board API v1, fishing/kite split, generated files and KNOWLEDGE.md are unchanged. Final command/stat/untracked checks and the per-item A1-A6/Provides review are in `self_review.md`; tested source hashes are in `tested-source-sha256.json`. The results NYEc_REPORT.md is byte-identical to this report.

Every long command used the supplied run-deadline.mjs. The full suite was never run. No browser/GPU work, downloads/installs, sudo, child agents, credential/auth-home reads, push, deploy or release. diag N/A. Relationship consumption, multi-connection validation and rendering remain outside this producer job.

STATUS: NO-GO: two street-help routes lack protected NX102 census classification/adapters, causing seven new selected-test failures


## NYEcF — NX102 census integration (2026-11-12)

The census integration is complete. This section closes the NYEc blocker and supersedes its historical NO-GO above. Latest acceptance: **GO**.

NYEcF uses pinned base `c99d4a4c95fa7bc2d5d03a062c99c9f28567b8e5`, native macOS arm64 and Node v24.22.2. Initial HEAD matched that base. The requested `rv/NYEc` alias is absent on this host; verified local counterpart `mac/NYEc` (`34443736`) contains exactly the five specified files. Merge `bcbff9ba` imported it with `--no-ff` and no conflicts. Census code commit: `450f9f1cde7f271df0d618bbef3c8b39e54e711f` on `mac/NYEcF`. Every NYEcF base comparison uses the pinned SHA.

### Classifications and real probes

Added two V2-only, player-authenticated POST classifications and matching bearer adapters for `/v1/street-help/start` and `/v1/street-help/submit`. Their source-linked reasons state active-account authentication, age 16+/18+, a fresh accepted session for new work, account-scoped replay and no payout. All 183 previous classification rows and 153 previous adapter rows, including NX151 edits, remain identical and in the same order.

The census setup uses normal FEATURES, real access-token verification, the actual session manager/gateway authority and canonical K2/NPC scheduling. Start returns a real retained task. Submit prepares its pending task through authenticated HTTP start, derives the complete mechanic inputs including paired torque from that task, then submits through real HTTP. No task or successful-help row is inserted by the fixture; no authority, scoring or auth stub is added. Only these serialized scenarios use a restored deterministic event clock; existing limiter/auth/playtime clocks and test timeouts remain unchanged.

Each route must first refuse the valid intent with the connection absent: HTTP403 `NO_SESSION`, zero committed writes. The same actor then succeeds with HTTP200, a matching retained result and writes restricted to the two street-help tables. Identical replay must match storage and write nothing. Both routes also run missing-token, query-token, deleted, banned and exhausted 16–17 probes. The submit minor's task is created as an adult before the fixture lowers its account/session age; its durable exhausted budget is still seeded before the first playtime read. This gives the gate a valid pending task rather than an unrelated missing-task refusal.

NYEc has no rate limiter. The two adapters explicitly retain `kind:none` and declare source-linked burst policy exceptions for this no-payout producer. Three actual identical requests must produce one new retained result followed by two write-free replays. These are recorded as `policy_exception`, with `missing_limiter` visible; they make no HTTP429/rate-protection claim. Failed replay, extra writes, failed positive controls and auth/eligibility defects remain hard census errors. No allowance is added to `gaps.json`; its SHA-256 remains `5719f76bda5402c7dd086ecb76584ffafb7d4ede188d085aba611e02cc4bfcbe`.

### Validation and regression

All commands ran from the worktree with explicit outer deadlines. Focused logs and the standalone regression are in `/Users/macstudio/hp-world-work/jobs-out/NYEcF/`.

| Check | Result | Evidence |
|---|---|---|
| Merged base + NYEc, before census fix: `node --test server/test/nx102_route_census.test.js` | 4 pass / 7 fail; the two unclassified routes | `nx102-before.txt` |
| Final `node --test server/test/nx102_route_census.test.js` | **11 pass / 0 fail / 0 skip** | `nx102-after.txt` |
| Final `node --test server/test/nx149_committed_help.test.js` | **22 pass / 0 fail / 0 skip** | `nx149-after.txt` |
| New `node --test /Users/macstudio/hp-world-work/jobs-out/NYEcF/nx102_street_help_regression.test.mjs` | **1 pass / 0 fail** | `regression-after.txt`, `nx102-street-help.json` |
| Same new regression on actual pinned HEAD | **0 pass / 1 expected failure**, missing reviewed entries (`0 !== 2`); no missing-module error | `regression-base.txt` |
| Original NX102 suite on actual pinned HEAD | **11 pass / 0 fail** | `nx102-base.txt` |

The new regression also fails on the merged tree before this fix (`regression-before.txt`). It verifies prior NX151 rows, both successful controls, both pre-success session refusals, all ten security/eligibility probes and the two honest replay exceptions. It is kept in jobs-out to respect the repository WRITE_SET; the same control/replay invariants are enforced by the committed census harness on every normal NX102 run.

The final production census contains 306 routes, 246 matched controls, 1,476 probes and 17 explicit policy exceptions: **0 coverage errors, 0 new gaps**, 196 existing gaps and 14 resolved-gap warnings. The selected run independently passes NX102, all 22 NX149 checks and all six NX151 shop/world checks.

Required selector command (3600-second outer timeout, owned TMPDIR):

```sh
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base c99d4a4c95fa7bc2d5d03a062c99c9f28567b8e5 --run
```

`selection.json` confirms **341/1,408 files, full=false**. Completed footer from `test-select.txt`:

```text
TEST_SELECT pass=2973 fail=19 files=341 ms=2315281 skip=9
```

### Pinned-base failure attribution

All **19 selected failures are base/env**. The eight failed files were rerun using the unmodified primer runner on an actual detached checkout whose HEAD and source tree were verified against the pinned SHA. The first comparison reproduced 18 failures (`TEST_SELECT pass=57 fail=18 files=8 ms=393413`). One bounded NX140 file retry reproduced all three NX140 failures (`TEST_SELECT pass=0 fail=3 files=1 ms=45155`), including the initially intermittent async case. Resource limits, assertions and test timeouts were unchanged.

| File | Cases | Attribution |
|---|---:|---|
| `server/test/i1a_economy.test.js` | 1 | base/env: missing Linux `/work` fixture path |
| `server/test/i1e_internal.test.js` | 1 | base/env: Linux `/proc/.../children` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 | base/env: identical fault-minimization assertions and child-RSS ceiling; async case reproduced on the bounded retry |
| `server/test/nx91_lifecycle.test.js` | 1 | base/env: same stale provider-list expectation |
| `tests/pages/build_pages.test.mjs` | 2 | base/env: identical public-plan/CLI assertions |
| `tests/v2/i1e_activation.test.mjs` | 1 | base/env: Linux `/proc` lifecycle collection |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | base/env: identical native process-fixture failures |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 8 | base/env: same unavailable borrowed-session fixture |

`failure-comparison.json` matches all 19 testcase locations/names and assertion messages after normalizing temporary paths and process IDs: zero unmatched or differing candidate failures. Both baseline checkouts restored `mac/NYEcF` and all candidate file hashes (`base-check.json`, `base-fuzz-retry.json`). The `/proc` lifecycle failure left synthetic timer descendants on both sides; only their verified test-owned launcher/timer processes were terminated after the failure was recorded. Identities and signals are retained in `selected-native-cleanup.json` and `base-native-cleanup.json`.

### Scope and handoff

`source-audit.json` verifies the NYEc production modules, migration243 and 22-test file are byte-identical to the imported NYEc work. No production behavior was changed. The fix changes only the two census fixtures, census setup and this report append. All seven code, fixture and test hashes match the frozen files used by the focused and selected checks. The gap baseline is unchanged; no task test was skipped. `git diff --check` passes. The final report is copied byte-for-byte to `jobs-out/NYEcF/NYEcF_REPORT.md`; final commit and hashes are recorded in `final-state.json` there.

Read CLAUDE.md and the relevant KNOWLEDGE.md census guidance. No new attachments, child agents, installs, credential/auth-home reads, sudo, push, deploy or release. The full suite was never run. No GPU/performance or deployment claim is made.

STATUS: GO
