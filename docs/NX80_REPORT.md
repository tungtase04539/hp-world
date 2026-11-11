NXSb / NX80 — queue server and frontage fixture isolation

Dispatch/root SHA: 9b2e762aca4011dc534293d2703a471e2b66ea81.
Attached inspected source: befe55662fe198a2a87de5d15e347495db5896dc.
Tests-first commit: de4676b. All final test/helper/fixture bytes use the frozen matrix digest c36bc1beca3aeeda8c8426cb1bef8a6b3e747a5eb43a662b254ddb1026d3b1c4.
Evidence directory: /work/evidence/nxsb/.

Diagnosis and limit

No valid dispatch consumer defect has been reproduced. Both original files remain byte-for-byte unchanged, including the existing sleep(100), actual-assigned FIFO sort, real HTTP/WS, disposable memory database, assertions, negative cases and shipped required-content traversal. No production or shared helper is changed. This is a diagnostic/coverage delivery, not a verified consumer fix.

14/14 attached manifest entries match SHA-256 and byte counts. The two original source hashes and core_util source hash also match the supplied diagnostic pins. Historical f849c84 queue-server and 544dd32 frontage workers received SIGKILL and passed on one-file reruns (7652ms and 6753ms respectively). The raw records contain no RSS, cgroup event history or complete worker timeline; the cause of those kills remains unknown.

Real interrupted WORLD setup and interrupted first lease INSERT both reach app.stop, close all observed clients/sockets, stop all timers/session persistence and finish shutdown. A subsequent fresh fixture starts with zero accounts, club/lease rows and reservations, a distinct DB identity and an absent previous temporary identity table. Actual bound game/admin ports are recorded and refused after stop. The initial draft that treated still-live clients before stop as a failure was rejected: app.stop already owns their eventual closure. Its TAP also had a harness bug matching summary skipped=0. Archived pilot-instrumentation evidence is invalid as a package base witness and is never counted toward the matrix.

Commands, results and matrix

The exact argv, every exit/signal and child result are retained in JSON/TAP. The acceptance commands use the unchanged register loader, test-concurrency=1 and bounded timeout, as specified. base-red.tap is honestly a GREEN behavioral replay on dispatch (4 pass, exit 0); the required red witness is absent. regression.tap and originals.tap are final acceptance runs with the same frozen fixture bytes.

Final regression: 4/4 pass, exit 0, 0 skip. Final originals: 2/2 pass, exit 0, 0 skip. The 3600s-bounded repeat command finished with exit 0.

| File | Isolated | Contended | Failure/skip |
| --- | --- | --- | --- |
| tests/ld_queue_server.test.mjs | 10/10 | 10/10 | 0 |
| tests/ld_queue_frontage.test.mjs | 10/10 | 10/10 | 0 |
| tests/nx80_queue_fixture_isolation.test.mjs | 10/10 | 10/10 | 0 |

All 60 result rows share the frozen digest. Twenty complete regression invocations include exactly one complete fresh run of each original; those child results supply the same twenty original repetitions without duplicate matrix execution. Forty interrupted originals and eighty deliberate failing child controls are additional expected negatives, excluded from the successful original totals. Raw TAP, events, commands, PIDs, exits/signals and samples are under repeats.json.d; repeats.json and matrix-audit.json give the inventory. All work/teardown deadlines passed without forced termination.

Complete owned process-tree RSS peak 2287.99MiB; sampled cgroup memory.current peak 3196.09MiB. Kernel cgroup lifetime memory.peak at end 3220.11MiB; it is a lifetime watermark, not a reset per-file metric. memory.events max/oom/oom_kill/oom_group_kill deltas are zero.

Selector completed all 28 selected files with full=false and exit 1, without a timeout. Both original queue files and the new regression were included and passed. Literal result:

TEST_SELECT pass=242 fail=16 files=28 ms=937306 skip=20

All five failing files are unchanged and reproduce on clean dispatch. E10 reports `E10 every pinned Git, host or box input declares its environment contract`: `tests/npc5/nk1b.test.mjs: host path` (base-e10.tap, exit 1). J12b reports `two generator runs produce byte-identical checked-in outputs`: the generated obstacle hash differs from the checked-in hash. G3a/G3c current integration checks report `NX21_CRANE_LAYOUT: 390x844 host rectangles predictor clipped outside stage`. NX21 then fails its ordinary consumers, six positive-control subtests, source export and final proof-matrix assertion; its parent subtest also fails. The latter four files reproduce in base-selected.tap (40 pass, 15 fail, exit 1); inherited-failures.json records exact names, shared error signatures and identical source hashes. Both temporary dispatch worktrees were removed successfully. No out-of-scope repair was attempted.

The 20 environmental skips are unchanged gates in unmodified files: two optional attached-input checks (R0_OV/R0_ATTACH unset), three Pages asset-history checks and one deploy-input check (missing pinned storage commits), eight image comparison checks (image dependency unavailable), and six platform checks requiring a different operating system. selector-summary.json retains every full skipped name and observed reason; skip-inventory.json maps names to unchanged dispatch source and explains the six boolean platform gates. No queue/regression repetition has a skip. The selector is therefore not green; these inherited failures still prevent GO.

Acceptance command ledger (working directory /work/repo; BASE is the dispatch/root SHA above, E is /work/evidence/nxsb):

| Command | Exit | Evidence |
| --- | --- | --- |
| `timeout -k 10s 240s node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/nx80_queue_fixture_isolation.test.mjs` before existing-file edits | 0, green; missing red witness | base-red.tap; base-red.exit.json; base-red-hashes.json |
| Same regression command after freeze | 0 | regression.tap; regression.exit.json |
| `timeout -k 10s 240s node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/ld_queue_server.test.mjs tests/ld_queue_frontage.test.mjs` | 0 | originals.tap; originals.exit.json |
| `timeout -k 10s 3600s node tests/fixtures/nx80/repeat.mjs --isolated 10 --contended 10 --out /work/evidence/nxsb/repeats.json` | 0 | repeats.json; repeats.log; repeats.exit.json |
| `timeout -k 10s 120s node /work/attach/primer/test_select.mjs --base 9b2e762aca4011dc534293d2703a471e2b66ea81 --json` | 0 | selection.json; selection-guard.json |
| `timeout -k 10s 1800s node /work/attach/primer/test_select.mjs --base 9b2e762aca4011dc534293d2703a471e2b66ea81 --run --concurrency 1` | 1, inherited failures | test_select.log; test_select.exit.json |
| `timeout -k 10s 60s node tools/ci_brand_grep.mjs --json` | 0 | brand-repo.json; brand-repo.exit.json |
| Bounded `git diff --check/--stat/--name-status BASE` and `git status --short --untracked-files=all` | 0 each | diff-check.txt; diff-stat.txt; changed.txt; status.txt and exit JSON |

Child commands have explicit loaders/argv and scrub NODE_TEST_*, test filters, NODE_OPTIONS and TEST_DB_URL. The owned evidence environment only chooses output directories. Exact child commands, signals, duration, named TAP and lifecycle events remain in each result.json. No retry result replaces a failing run.

Resources and cleanup

Node v24.21.0, 4 CPUs, cgroup memory.max=6979321856 bytes (6656MiB). Host total memory is not the container limit. The T+15 pilot budget and final freeze are recorded in pilot-budget.json and freeze.json. One small memory-DB plus ephemeral HTTP listener sends its actual identity/port at an explicit IPC ready barrier before each contended regression. It remains alive across sequential heavy consumers, releases at the end, closes listener/DB and is reaped. There are no parallel heavy release, geometry or DB suites.

Every original success invocation gets a fresh Node process and full named TAP inventory. Parent awaits both exit and close, matches reporter pass names and counts, rejects zero/partial results and skips, bounds work to 220s plus bounded descendant cleanup below 240s, and treats every forced TERM/KILL or deadline as failure. Process IDs, process-tree RSS, cgroup memory.current/peak/events (including tmpfs), worker test events, actual socket endpoints, clock samples, DB marker identity and scratch owner/path are retained per invocation. matrix-resources.jsonl also samples the complete owned matrix tree including the small fixture. Environment scrub proof is in env-scrub.json. No shared or host database is reset.

Assertions and negatives

Original assertion call sites remain exactly 15 (queue) and 6 (frontage); original-inventory.json records all assertion lines, full names and zero skips. Preserve burst capacity/reservation accounting, old/new ticket ownership, same-session reconnect ID, five durable state fields, two-tab takeover, L4 reconnect allowance, reverse FIFO polling by actually assigned positions, occupied-front refusal and all required story/jobs/party APIs.

The new test observes those complete consumers under controlled setup exceptions, then repeats each fresh. Four real failing child controls prove substantive assertion failure, early exit, exit without the expected named result and a nonzero late exit cannot pass the runner. They are expected negatives, not failed repetitions or base defect witnesses. New expiry coverage uses the production createClubs service over the real disposable database, injects only its supported local clock and verifies front_taken at expiry minus 1ms, non-owner role refusal, exact-expiry reassignment, unchanged WEEK lease duration/fund debit, and independent clock/DB state in a second fixture. The expiry negative was absent from the original frontage file; it exists only in the owned new fixture.

Contracts, scope and checks

All nine REQUIRES symbols and the report Provides regex match (contracts.json). The final status line of this report is checked separately. Source pins for the real helpers, brand scanner and its validated allowlist remain unchanged. No producer API or downstream gate is introduced.

Changed-file scanBrandText covers every new test, fixture JSON/code and this report, including any untracked path, with the unchanged validated tools/data/brand_grep_allow.json: zero hits (brand-changed.json). The repository CLI scan also exits 0. Diff checks pass; all 15 new regular files are inside WRITE_SET (allowlist.json). The two originals, all production paths, existing fixtures, helpers, config and data remain unchanged. There are no binary files, asset copies, dependency copies, symlinks or release changes. Exact final line counts are retained in diff-stat.txt. Tests-first commit de4676b precedes documentation commits, all with the requested co-author trailer.

The post-commit acceptance helper records its result in accept-check.json/accept-check.log. Its PARTIAL handling does not certify the missing behavioral witness or a green selector; self_review.md is the final criterion-by-criterion audit and preserves both failures. Unreproduced targets remain unchanged: replacing the original sleep or rewriting their cleanup is deferred until a valid consumer failure is available.

Lessons and policy

A close instruction on the successful test path does not by itself prove a post-stop leak: observe actual completed stop and socket close. Historical SIGKILL does not establish OOM. Keep network timers native and inject clocks only through existing service APIs. Preserve actual FIFO assignment order under concurrent HTTP arrival. The runner must compare full test names and final child status, not only an early pass event. No outer serialOnly proposal is justified by the available telemetry; outer CI admission and the historical cause remain unverified. No host queues, policies, daemons or live state were changed.

STATUS: PARTIAL: no reproducible dispatch base defect; selector has inherited failures; historical SIGKILL cause and trusted admission remain unverified.
