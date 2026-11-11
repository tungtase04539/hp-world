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
