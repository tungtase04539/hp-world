# NX168F — transaction-aware authority venues

Pinned base: `e198f9c43589e684f7afbdd73bf01e1ac8b7e2b9`. Branch: `mac/NX168F`.
Host: native macOS arm64, Node 24.22.2, PGlite memory databases. Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX168F`.

## Scope and caller audit

Read `CLAUDE.md`, the relevant `KNOWLEDGE.md` entries and talent knowledge page, and `docs/NX168_REPORT.md`. `jobs/NX168.md` is absent; no attachments were supplied. The job prompt supplies the fix specification. All comparisons use the pinned base; the local `noibo` ref is unused.

- Gateway accepts `(accountId, opts)` and uses `readVenues(opts?.q ?? app.db, accountId)`. These are its only two changed lines. Key order, other values/functions and the null-session early return remain intact.
- Talent `payWork(q)` passes `{q}`. `bridge.workSlots.settle(q)` already forwards that exact transaction to `payWork`; no bridge edit is needed.
- The default port authority wrapper forwards `(id, options)`. Its transactional callers already pass `{q, now}`. The service-tour wrapper already does so and remains unchanged.
- I1 mixed `contextInTx(q, id)` refreshes venues through gateway context with `{q}`. Its warmed values, position and weather behavior are retained.
- `jobs4/service.js` has no transactional authority-context call. `v2/service_work.js`, ordinary jobs4, services, origin, world-v2, resident cohorts, rare items, NPC gifts and street-help resolve their relevant authority contexts before their transactions. No edit is needed at those sites.
- The audit found two direct/indirect transaction paths outside WRITE_SET: `api/talents.js` drops options in the wage adapter and omits `{q}` in the group policy; NPC talk calls an ID-only authority from `game/npc_rel.js` inside `db.tx`, through another ID-only adapter in `api/npc.js`.

Four argument-only edits for those three out-of-scope files are prepared in `scope-extension.patch` under the evidence directory. Scope expansion has been requested; those source files remain unchanged pending authorization. The new adapter witnesses fail immediately at the missing-transaction boundary, while successful calls use the real gateway and database. No null context is substituted.

The shared/durable venue resolvers, story readers, solo context, client code, content, migrations, generated map data and `api/jobs4.js` allowlist are unchanged. The knowledge-book lesson remains in this report because `KNOWLEDGE.md` is outside WRITE_SET.

## Regression evidence

The current branch started exactly at the pinned base. Before production edits, the newly added transaction case failed because gateway context waited for commit, the talent witness failed its existing completion assertion, and the I1 case failed because its warmed venues omitted the uncommitted fleet. Evidence: `base-regression.log/.json`, `base-integration-regression.log/.json`.

The talent witness's null-context escape hatch is removed. A failed deadline now rejects the source transaction; teardown awaits the real pending work after rollback. The assertion remains, and successful settlement must produce a positive wage inside the transaction.

| Run | Pass | Fail | Result |
| --- | ---: | ---: | --- |
| Pinned-base gateway/talent regressions | 0 | 2 | Expected behavior failures; no stall |
| Pinned-base I1 regression | 0 | 1 | Expected stale-venue failure |
| Initial focused server/client NX168 tests after in-scope fix | 17 | 0 | Includes the three regression witnesses |
| Default port/talent API/NPC adapter audit | 1 | 2 | Port passes; talent API and NPC lack q outside WRITE_SET |
| Registered group-policy adapter audit | 0 | 1 | The group policy also drops q outside WRITE_SET |
| NX168 neighbours | 122 | 0 | All eight specified files pass |

Validation is in progress. Per-file results and the literal selector footer will be added before commit. Existing tests other than the explicitly requested talent witness are preserved; only NX168 cases are added. No existing failure cohort is replayed on a base tree.

NX112's first run rejected uncommitted `server/src` bytes with `worktree sources must equal the tracked Git blobs`. The in-scope candidate is checkpointed before final validation; NX112 will be rerun against that commit. Final report-only amendments do not alter the tested source bytes.

## Operations

Only preinstalled dependencies are used. Test commands have overall deadlines and owned test-file watchdogs below 15 minutes. No full suite, child agent, credential access, push, deployment, release or production restart is performed. No GPU result is claimed.


Historical NX168F status: GO after the approved scope-extension patch (23/23 adapter/neighbour tests and 133/133 further neighbours).

## NX168FFU — documentation/test follow-up (2026-11-12)

Snapshot: `58dfce6782983e3fe1e93f143440103d00ac63dc` (flattened noibo, NX168F already merged); Linux x64, Node 24.21.0, preinstalled `server/node_modules`. Both required file-content preconditions match. Historical NX168F sections above describe the earlier macOS run; this follow-up supersedes their unfinished validation notes. Runtime sources are unchanged.

Evidence is written incrementally to `/work/evidence/nx168ffu/` (`discovery.json`, per-file TAP logs, `isolated-final.json`, `isolated-summary.json`, `progress.md`). Every requested matching file runs alone with `node --test --test-concurrency=1 --test-reporter=tap`; v2 files additionally use `--import ./tests/net/register.mjs`. A supervisor sends TERM at 895 seconds and KILL after at most another 5 seconds to the owned process group. No full suite is run.

The original pre-NX168F base tree is unavailable: the root commit is the already-fixed snapshot; follow-up commits only add this documentation/test work. “pre-existing/env” below classifies failure messages unrelated to `authority.context`; it does not claim a historical base replay. NX83 has no matching file in the two suggested directories; a targeted search found `tests/pages/nx83_release_fixture_lifetime.test.mjs`. It is included in the isolated replay below.

The added `server/test/nx168_authority_context.test.js` scans `server/src` for registry lookups and authority aliases. It counts reviewed ID-only calls made before transactions, requires q on five transactional caller paths, checks `(id,options)` forwarding at four adapters, and checks gateway/I1 venue reads. Its fourteen in-memory controls drop q at each of the five paths, drop forwarded options or the options parameter at each of the four wrappers, and add an unreviewed ID-only registry call. All are rejected without touching production. This is a grep-style census of the current call shapes, not an interprocedural JavaScript proof; existing live transaction witnesses cover the actual registered paths. Initial witness result: 2 pass, 0 fail, 0 skip. The requested rule is recorded verbatim in KNOWLEDGE §8e.

| File | Pass | Fail | Cancelled | Exit | Result / attribution |
| --- | ---: | ---: | ---: | ---: | --- |
| `server/test/i1a_coordinator.test.js` | 4 | 0 | 0 | 0 | PASS |
| `server/test/i1a_economy.test.js` | 7 | 0 | 0 | 0 | PASS |
| `server/test/i1a_fuel.test.js` | 1 | 0 | 0 | 0 | PASS |
| `server/test/i1a_wages.test.js` | 2 | 0 | 0 | 0 | PASS |
| `server/test/i1e_internal.test.js` | 7 | 0 | 0 | 0 | PASS |
| `server/test/nx102_route_census.test.js` | 10 | 0 | 1 | 1 | pre-existing/env: internal 90-second timeout; message has no venues/context/q |
| `server/test/nx112_u18_cohort.test.js` | 6 | 0 | 0 | 0 | PASS |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 | 0 | 0 | 0 | PASS (corrected isolated rerun) |
| `server/test/nx91_eat.test.js` | 27 | 0 | 0 | 0 | PASS |
| `server/test/nx91_lifecycle.test.js` | 2 | 0 | 0 | 0 | PASS |
| `server/test/nx91_solo.test.js` | 2 | 0 | 0 | 0 | PASS |
| `tests/v2/i1a_offgraph.test.mjs` | 2 | 0 | 0 | 0 | PASS |
| `tests/v2/i1a_weather.test.mjs` | 2 | 0 | 0 | 0 | PASS |
| `tests/v2/i1e_activation.test.mjs` | 11 | 0 | 0 | 0 | PASS |
| `tests/v2/i1e_proof.test.mjs` | 3 | 0 | 0 | 0 | PASS |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 4 | 0 | 0 | 0 | PASS |

Isolated aggregate: **93 pass, 0 fail, 1 cancelled, 0 skip across 16 files**. All supervisors finished before 900 seconds. NX83 completed 4/4 in 216.885 seconds. The NX102 cancellation makes that file exit 1 despite Node’s fail counter remaining zero.

NX102 cancelled test: `production discovery in both flag modes passes the reviewed ratchet without writing it`; `testTimeoutFailure`, `test timed out after 90000ms`. This diagnostic contains no venues/context/q reference, so the requested label is **pre-existing/env**; timeout alone does not establish its root cause.

NX140 initial 0/3 is an invalid runner setup (`ENOENT` in `mkdtemp`): the evidence parent selected by this follow-up did not exist. The raw log is retained; after creating that evidence parent, the isolated rerun passed 3/3 in 85.287 seconds. The initial setup error is not attributed to repository code. I1e proof subsequently passed 3/3 in 466.383 seconds; its `fatal: Needed a single revision` stderr did not fail the assertions. The three focused server NX168 files passed 17/17 in 14.942 seconds (0 fail/skip), including both new static tests and the existing live transaction witnesses. The bounded selector completed; its result and failure attribution follow.

The selector used the root snapshot as its diff base (the actual pre-NX168F ancestor is unavailable), selected **37/1,456 files**, `full=no`, and ran with `--test-timeout 300000` under an overall 2,400-second process-group bound. It finished in 898.526 seconds without that supervisor firing. No added test uses skip/todo. The selector retained 11 existing skips, including missing storage-history/assets and optional host probes; these are not passes.

| Selected failing file | Failing cases | Message | venues/context/q mentioned? | Attribution |
| --- | ---: | --- | --- | --- |
| `tests/qa/nx153_telemetry.test.mjs` | 5 | Missing Git object `63f855fcbf65622f42e717c4e9eb816a7bc91f84^{commit}` | No | pre-existing/env: historical object unavailable |
| `server/test/nx110_ownership.test.js` | 6 | `nx110_run_failed`, including four expected-error mismatches | No | pre-existing/env by diagnostic scope; generic message does not identify root cause |
| `server/test/nx152_workers.test.js` | 6 | `i1g_uws_unavailable`, including expected health/source/abort mismatches | No | pre-existing/env: native uWS admission unavailable |

All seventeen failing test names, verbatim:

- `NX153: targeted manifests match pinned tracked files and trusted argv/cwd with exact config`
- `NX153: atomic ledger consumes twenty total starts across manifests/restarts and refuses the twenty-first`
- `NX153: concurrent duplicate, failed-start and crashed reservations never restore credit or relaunch`
- `NX153: independent process contenders share one reservation and ledger corruption fails closed`
- `NX153F: Windows drive, UNC and mixed separators preserve traversal, junction and durable-ledger guards`
- `NX110 real routes complete prepared ownership, genuine offers, receipt replays and independent reconciliation`
- `NX110 separate test clock: mixed cap, full till halts accrual, collect preserves earnedToday and refuses conflicting replay`
- `NX110 capture initialization failure propagates and closes the disposable server`
- `NX110 abort after preparation drains capture and closes timers and sockets`
- `NX110 unexpected participant disconnect fails closed with real socket evidence`
- `NX110 independent reconciliation corruption fails closed after real routes and retains failure evidence`
- `NX152 real owned v2 API/IPC: uws workers=0`
- `NX152 real owned v2 API/IPC: uws workers=2`
- `NX152 labelled probe-failure control: child exits 0 before capture while parent reports proof error`
- `NX152 labelled malformed boot-source control: health cannot replace the owned source identity`
- `NX152 real uws+2 abort cleanup before capture`
- `NX152 real uws+2 abort cleanup after capture`

Raw diagnostics and the complete selected-file plan are in `selector.log`, `selector-failure-names.json` and `selector-plan.json`. Runtime hashes for the eight audited production files remain unchanged.

Selector command:

```sh
node /work/attach/primer/test_select.mjs --base 58dfce6782983e3fe1e93f143440103d00ac63dc --run --test-timeout 300000
```

The mandatory acceptance ran after committing all changes, using `node /work/attach/primer/accept_check.mjs --tag NX168FFU --report docs/NX168F_REPORT.md --tests-timeout-sec 2400 --out /work/evidence/nx168ffu/acceptance.json`. It completed with `ACCEPT_SUMMARY ok=1 status=GO fails=-`: selector 556 pass/17 fail across 37 files, **0 newly failing files**, and all three failed files also failed on the already-fixed root snapshot. It found 0 new skip/todo and 0 uncommitted paths. This base replay is relative to NX168FFU only; it cannot reconstruct pre-NX168F behavior. The exact emitted result is retained in `acceptance-summary.json` and `acceptance.log` (the supervisor reused the full-JSON output path; its own record is `acceptance-supervisor.json`). A final documentation-only amendment records this result; final structural acceptance uses `--no-tests`, relying on the completed mandatory run rather than claiming a second test replay.

Literal selector footer:

```text
TEST_SELECT pass=556 fail=17 files=37 ms=896136 skip=11
```

STATUS: GO — NX168FFU scope complete; focused NX168 17/17; isolated files 93 pass/0 fail/1 timeout cancellation; mandatory acceptance passed with 0 newly failing files. Historical/pre-existing/env failures and all limits are recorded above; runtime behavior unchanged.
