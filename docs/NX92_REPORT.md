# NXWb / NX92 — Server-trusted food proofs

The two owned production modules add server evidence for G4 food discovery,
tasting and teacher proximity. Normal enabled directory discovery installs
`foodProofs`; disabled registration returns before touching the host. G4/G16
continue to own validation, transactions, request receipts, Sổ writes and emits.

## Provenance and boundaries

- Source facts were supplied at `be619be7265ce107524cb4ee895279c330269e7e`.
  Admitted BASE and initial HEAD are
  `5d81d192bb77a082f3b3a9c0d3e664afbe5bf08b`. Initial local `noibo` was
  `3f9b2c2db091716b68e27d3ff288ad00defce11a`; it was recorded and never used
  as a diff/test target. Branch: `mac/NXWb`.
- Verified code and tests are committed as
  `9cb64e805babdc40752f6421dffbc2d6308910ce` with the requested Vietnamese
  subject and Co-Authored-By trailer. The final report is a separate follow-up
  commit; no history is rewritten.
- Native worktree: `/Users/macstudio/hp-world-work/macq/wt/NXWb`.
  Evidence: `/Users/macstudio/hp-world-work/jobs-out/NXWb`.
  Extracted INPUT: that evidence directory’s `inputs/NXWb-in`.
- Input TAR SHA256:
  `13646e8e61c7806091e23076cd57f72393cad4a666de78c236ef19a51208d87e`.
  Adjacent hash verified; all members listed and checked against traversal,
  links and special files before extraction. All ten SHA256SUMS entries pass.
  The first extraction attempt used a Python option unavailable on this Mac;
  no extraction occurred, then explicit member validation/extraction succeeded
  within a 60-second alarm. No evidence archive was unpacked.
- `contracts-requires.txt`: all 17 required symbols pass. The five actual
  dependency merge commits are ancestors of pinned BASE, verified and printed
  in `admission-ancestry.txt` as `NOIBO_MERGED G4fF`, `G16d`, `I1bB`, `G12c`
  and `NXWa`. Git subjects use `merge(TAG)` rather than the runner trace
  prefix; initial literal-prefix searches failed and are retained separately.
- Owned files: `server/src/game/v2/food_proofs.js`,
  `server/src/game/v2/features/food_proofs.js`,
  `server/test/nx92_food_proofs.test.js`, and this report. No existing
  production, authority, loader, integration, NPC, content, migration, ledger,
  cap, solo, route-census, rendering or asset file is changed.

## Evidence rules

`createFoodProofs({app,...trustedPorts})` exposes only `find`, `taste` and
`teacherNear`. Find/taste accept exactly food/evidence IDs and return either
`null` (invalid to the unchanged G4 authority) or exactly
`{npcId,atMs,verified:true}`. NPC identity is always the catalogue’s
`food.seller ?? food.teacher`, never the player seller UUID. The catalogue owns
food aliases; no NPC aliases or schedule/geometry substitutes are introduced.

Find requires the current account’s active, connected, non-pending accepted
session. The existing G11/I1 accepted-snapshot lifetime is 2,500 ms. Session
object, ID, connection, validator, entity, accepted time and position are checked
again after awaited ports; missing, replaced, disconnected, future or stale
state fails closed. Find and teacher proximity use the NPC index/interim
conversion, anchors and paths from `api/npc.js`’s source layout. They evaluate
`npcStateAt` with `gameTime` and `gameHourFloat`, require atWork/talkable/not
moving/not offHours, and allow distance <=4 m. Weather uses the existing
worldclock intensity >0.15 decision, rejecting unknown intensity. Content is
loaded only on first presence use. Session checks retain the native fractional
epoch precision; the published find timestamp uses G4’s whole milliseconds.

Taste uses one joined read through the supplied G4 `tx.q`: the buyer’s done eat
service order, matching service log, and this account’s
`i1:eat:<order UUID>` needs receipt. It verifies order/account/seller/job/dish,
target shape, consumption action/kind/food identity, actual needs-result shape,
numeric bounds and shared effects, log payment identity and fields, and the
order/log completion time. It accepts completion age 0 through ORDER_TTL_MS
(1,800,000 ms) inclusive; future or +1 ms older receipts fail. This is an
engineering freshness limit from G11, not a new owner balance amount.

The unchanged NXWa producer writes consumption, log and done status in the same
G11 transaction. Matching PostgreSQL tuple `xmin` versions bind those writes;
later changes, including plausible changed JSON, invalidate evidence. Matching
the reader’s current transaction is refused, so even genuine provisional done
writes do not qualify before commit. Native PGlite support was verified in
`pg-receipt-version-port-final.txt`; the initial SQL probe’s missing xid8 cast
failure is retained. No schema, receipt store or proof cache was added. The
committed rows are the trusted source; coherent privileged database replacement
of all evidence is outside this boundary.

NXWa’s eat delivery calls `consumeTx` with kind `food`, including catalogue
drinks; the producer checks that actual source contract. It does not fabricate
an NPC-meal source or add an NPC-meal endpoint. Taste still requires a current
accepted player session but requires no NPC position, serving hours or weather.

Feature registration constructs only an inert facade. It neither reads
downstream services nor awaits I1 readiness; catalogue/session/weather ports
resolve per call. Existing G4 closures therefore work when the feature precedes
jobs4/services/so. No providers, routes, timers, subscriptions or DB work are
created when disabled; the enabled feature adds one internal provider and no
routes/timers/subscriptions.

## Regression and parity evidence

`server/test/nx92_food_proofs.test.js` was written and run before production
edits. In `regression-base-food-proof.txt`, normal enabled discovery creates a
real NXWa opt-in G4/G8/G11 order, validates its real task log, completes delivery
and persists a genuine G10 consumption receipt. G4 then returns
`food_proof_unavailable`, and the success assertion fails. Seller learning and
safety/eligibility are controlled fixture prerequisites; foodProofs and the eat
verifier/delivery/receipts are never mocked. Two earlier fixture-only failures
(duplicate cap source, missing controlled social port) are preserved. The first
test bytes/hash are in `regression-first.test.js`/`.sha256`.

The final tests cover the full find -> real eat -> taste -> scored lesson path,
duplicate G4 requests, real G11 completion replay, pending/rolled-back and
uncommitted done evidence, food aliases, null-seller fallback, exact 4 m/outside,
dry/wet serving and closed/commuting/sleeping hours, incomplete/stale/replaced
sessions, awaited identity changes, invalid weather/schedules/geometry, foreign
and wrong-dish receipts, changed row/result/identity/timestamps, ID-only G4
validation and real HTTP rejection of submitted proof bodies. G4 proof SQL and
G16 writes are instrumented on q while global DB reads are prohibited; injected
failure rolls back both Sổ and receipt with no callback/emission, then retry
commits once. Already committed G4 replays remain valid after session loss and
receipt expiry.

Reusable case data is inline in the owned test. Eight shared presence fixtures
exercise the actual online and `js/v2/solo/food_proofs.js` producers, with shared
recipe reduction. The positive path also consumes through the actual solo
needs module, compares find/taste proofs, and compares tim/nem/hoc stamps and
`canSellFood` with the shared reducer. Online services and money remain
online-only; no solo production code changes.

Explicit parity gap: solo taste ALSO requires the seller/teacher NPC present
(`js/v2/solo/food_proofs.js:120-121`); authorized online taste is receipt-based.
The absent-NPC fixture accepts the real online receipt and gets `npc_absent`
from solo. **Owner question:** should future online taste additionally require
the canonical seller/teacher NPC to be present? No presence condition was
invented, no full parity is claimed, and this question does not block the
authorized receipt producer. No new owner amount is proposed.

## Validation and financial trace

Acceptance commands, exits, deadlines and evidence filenames are recorded in
`commands.jsonl`. Commands use the attached `run-deadline.mjs`; no GNU timeout,
Docker, installation, GPU or Safari is needed. PGlite test processes run
serially. The test selector additionally uses `--concurrency 1` to serialize its
otherwise parallel “other” group. The native and attached selector helpers have
the same SHA256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`.
No full suite is run; selection must have `full=false` before execution.

The acceptance command forms below use INPUT/EVIDENCE from Provenance and
BASE=`5d81d192bb77a082f3b3a9c0d3e664afbe5bf08b`. Each runs from the native
worktree. The command ledger records the expanded absolute argv, exit and
elapsed time, including expected red runs and diagnostic failures.

| Command | Deadline | Evidence |
| --- | ---: | --- |
| `node "$INPUT/run-deadline.mjs" 60 node "$INPUT/verify-contracts.mjs" inputs` | 60 s | `contracts-inputs.txt` |
| `node "$INPUT/run-deadline.mjs" 60 node "$INPUT/verify-contracts.mjs" requires` | 60 s | `contracts-requires.txt` |
| `node "$INPUT/run-deadline.mjs" 120 node "$INPUT/primer/test_select.mjs" --base "$BASE" --json` | 120 s | `selection.json`, `selection.stderr.txt` |
| `node "$INPUT/run-deadline.mjs" 1800 node "$INPUT/primer/test_select.mjs" --base "$BASE" --run --concurrency 1` | 1,800 s | `test_select.txt` |
| `node "$INPUT/run-deadline.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE" --run --concurrency 1` | 1,800 s | `test_select-native.txt` |
| `node "$INPUT/run-deadline.mjs" 600 node --test --test-concurrency=1 server/test/nx92_*.test.js` | 600 s | `regression-base-food-proof.txt` before production, `regression.txt` final |
| `node "$INPUT/run-deadline.mjs" 60 node "$INPUT/verify-contracts.mjs" provides` | 60 s | `contracts-provides-final.txt` |
| `node "$INPUT/run-deadline.mjs" 60 node "$INPUT/brand-changed.mjs" "$BASE"` | 60 s | `brand-final.txt` |
| `node "$INPUT/run-deadline.mjs" 60 git diff --name-status "$BASE"` | 60 s | `diff-name-status-final.txt` |
| `node "$INPUT/run-deadline.mjs" 60 git diff --stat "$BASE"` | 60 s | `diff-stat-final.txt` |

- Before production: the intended A1 test fails after genuine committed
  delivery (`regression-base-food-proof.txt`, exit 1). The expanded test-first
  run is also retained in `regression-base-full.txt`; it includes corrected
  fixture development errors and missing new modules, not just the A1 failure.
- First implementation: 13/16 pass, with three test-harness errors; corrected
  harness: 16/16 pass. Extended real receipt/twin coverage: 18/18 pass.
- Review caught both whole-millisecond proof formatting and fractional accepted
  session timing. The focused cases failed before correction
  (`regression-fractional-clock-red.txt` and
  `regression-fractional-accept-red.txt`, exit 1), then passed with raw session
  comparisons and integer proof timestamps
  (`regression-fractional-accept-green.txt`, exit 0).
- Final committed-source regression: 19/19 pass, zero skipped/cancelled/TODO
  (`regression.txt`, exit 0, 12,246 ms). The final
  test file also reproduces the intended A1 failure on an exact detached BASE
  (`regression-pinned-base-final-test.txt`, exit 1).
- Initial selection exposed two G4 import-boundary failures in the new producer.
  Removing the unnecessary rules import and consuming the existing validated
  catalogue port fixes both unchanged test files: `g4-isolation-fixed.txt`,
  9/9 pass. The final production regression above includes this correction.
- Initial selection then stalled after the existing I1e cleanup case failed.
  `base-i1e-complete.txt` reproduces the exact ENOENT scandir /proc failure on
  pinned BASE. The unchanged helper leaves fixture processes/timers alive;
  scoped cleanup after the recorded test failure lets the test runner finish
  with its failure intact. Only job-owned fixture PIDs are identified and
  checked before cleanup; PID evidence is retained. The interrupted initial
  selected run is preserved as `test_select-intermediate-stalled.txt`.
- Attached helper selection completed with `full=false`, 264/1,383 files,
  exit 1 in 1,744,514 ms (`test_select.txt`). Its literal summary is:

  `TEST_SELECT pass=2091 fail=21 files=264 ms=1744514 skip=6`

  Two NX112 cohort assertions require source files to equal their HEAD blobs.
  They failed while the new modules were uncommitted, then both passed after
  the verified code commit (`candidate-postcommit-checks.txt`). The first run
  also had an intermittent legacy NXWG photo score of 1.25 instead of 0.8.
  That case passes on the candidate in isolation, five pinned-base trials in
  the original worktree, and the full pinned-base NXWG file
  (`base-quality-trial-1.txt` through `-5.txt`, `base-nxwg-full.txt`). It is
  also green at 0.8 in the full final candidate NXWG file within
  `native-tail-exact.txt`. It is tracked separately from the proven base/env
  cases below; no existing scorer or test was changed.
- The explicitly requested native helper ran against committed, frozen source
  with the same `full=false`, 264-file selection. It reached the required
  1,800-second deadline and exited 124 (`test_select-native.txt`); no terminal
  TEST_SELECT summary is claimed for that interrupted command. Its completed
  groups have root 45/0, v2 375/3, Pages 50/2 and other 130/0 pass/fail. Both
  NX112 cohort/reconciliation checks pass with committed source; the real
  cohort takes 81,602 ms. All 19 NX92 cases pass again before the deadline.
  `native-worker-progress.json` records the bounded process tree advancing to
  `server/test/nx95_tour.test.js` at the deadline.
- The inclusive unfinished tail is 63 originally selected server files,
  enumerated in `native-tail-files.txt` and `native-tail-coverage.json`. A
  helper-based tail selection expanded that seed into 91 files, including
  completed groups and one related NX10 file (`native-tail-selection.json`,
  `full=false`). The initial strict-subset diagnostic correctly flagged that
  extra file; this was a selection diagnostic, not a weakened test assertion.
  That redundant run was stopped after 126 seconds, retaining its recorded
  I1e failure and scoped cleanup (`test_select-native-tail.txt`, exit 124;
  `native-tail-stop.json`). The exact 63-file tail ran directly with
  `node --test --test-concurrency=1` and a 900-second deadline; its expanded
  argv is in `commands.jsonl` and its output is `native-tail-exact.txt`.
  It finished in 283,567 ms: 535 pass, two fail, three skipped, zero cancelled
  or TODO, exit 1. Both failures are the matching base route-order/whitelist
  cases below. `selected-final-coverage.json` verifies 201 completed prefix
  files plus the exact 63-file inclusive tail cover all 264 originally
  selected files against frozen committed production source. Recovery did not
  skip, weaken or edit any selected test. No native full-run summary is
  fabricated, and no full suite was run.

Nineteen distinct selected assertions have matching failures on pinned BASE
on this Mac: eighteen in the first completed run, plus the native run’s
asynchronous-fault minimizer assertion. These are classified **base/env**,
with unmodified test/implementation bytes and normalized message comparisons
retained. They do not fail an NX92 test and are not a standalone reason for
NO-GO under the MAC TEST RULE.

| Existing failure | Count | Pinned-base evidence |
| --- | ---: | --- |
| I1a durable reopen uses unavailable `/work` fixture path | 1 | `base-server-failures.txt`, `base-env-server-comparison.json` |
| I1e startup and detached-child cleanup use Linux `/proc` | 2 | `base-server-failures.txt`, `base-i1e-complete.txt`, `base-env-v2-comparison.json` |
| NX07 220/240 migration supervisor requires `/proc` and prctl | 2 | `base-nx07-scope.txt`, `base-env-v2-comparison.json` |
| Existing Pages public-plan/deployment-stub guards | 2 | `base-pages-failures.txt`, `base-env-pages-comparison.json` |
| NX102 route census lacks existing photo/tour classifications and strict-empty count | 6 | `base-server-failures.txt`, `base-env-server-comparison.json` |
| NX140 swallowed throw / asynchronous rejection minimizer controls | 2 | `base-server-failures.txt`, `base-env-server-comparison.json`, `base-original-path-async-1.txt`, `base-env-async-comparison.json` |
| NX140 child RSS resource-baseline ceiling | 1 | `base-original-path-rss.txt`, `base-env-rss-comparison.txt` |
| NX91 expected three providers while BASE has five | 1 | `base-server-failures.txt`, `base-env-server-comparison.json` |
| NXWG repair/photo/tour HTTP route ordering | 1 | `base-server-failures.txt`, `base-nxwg-full.txt` |
| Existing static whitelist lacks `js/i18n_weather.js` | 1 | `base-server-failures.txt`, `base-env-server-comparison.json` |

For the RSS comparison, the detached evidence worktree passed once but the
candidate failed. The same pinned BASE was therefore tested in the original
worktree path and failed with the identical `child-rss-ceiling` /
`resource-baseline` payload, zero handler/rejection/exception/logger faults,
child exit 1, and identical native runtime flags. The own branch, code/test
hashes and report bytes were restored and verified afterward
(`base-original-path-summary.json`). This was a reversible checkout with no
history rewrite. Pages tests exercise stubs; no deployment occurred. No
denylisted census, manifest, route, provider or legacy test was changed.

The additional native asynchronous case observes the injected rejection and
fully closes DB/connections/sessions/timers. Its clean minimizer control hits
the same RSS resource-baseline ceiling, making verified false. The selected
case itself fails identically on pinned BASE in the original worktree on the
first comparison attempt. `base-env-async-comparison.json` compares the exact
fault, child/runtime, cleanup, minimized-frame and clean-control payloads;
`base-original-path-async-summary.json` verifies branch, file hashes and report
restoration. The native run has no new NX92 assertion failure.

Final acceptance artifacts are `brand-final.txt` (CHANGED_BRAND files=4 hits=0),
`contracts-provides-final.txt` (3/3), `diff-name-status-final.txt`,
`diff-stat-final.txt` and `scope-final.txt`. The pinned-base diff contains only
the four owned additions listed above. `self_review.md` records each A1–A4,
command, scope, contract, report-identity and commit check with its exact
command/evidence. The native report is byte-identical to this file.
An earlier report scan hit the unchanged JS tokenizer on ASCII prose
apostrophes; report punctuation was corrected. The brand scanner/export was
never changed.

The tests print exact `NX92_DISCOVERY_TRACE`, `NX92_PATH_TRACE`,
`NX92_FRESHNESS_TRACE`, `NX92_ROLLBACK_TRACE` and `NX92_PARITY_GAP` records.
Learning changes no wallet/till amount. Existing eat settlement supplies one
`svc_buy` debit and one shop till credit, with no second wallet wage; consumption
and service log remain one each after replay. In the final standalone
`NX92_PATH_TRACE`, order `7074f3b9-7ce5-4a22-a942-a982d2ca326b` has buyerPays
15,000; sellerGets/intoTill 36,886; verified seconds 454; one `svc_buy` wallet
entry of -15,000; one shop till balance of 36,886; and learningMoneyChanges 0.
There is no second seller wallet wage. The taste proof is
`{npcId:n28_chi_nga,atMs:1793629413333,verified:true}`. The exact Sổ stamps are
tim 1793628933333, nem 1793629413333 and hoc 1793629533333. These are observed
fixture outputs, not new owner amounts. G8/G11 retain the existing payment,
quality, bonus and cap formula. The rollback trace reports committedChanges 0;
the retry settles exactly once. Freshness traces accept ages 0/1,800,000 and
refuse 1,800,001/-1 ms.

Concrete unchanged source anchors: lazy G4 proof resolution is
`server/src/game/v2/integration/providers.js:41`; actual NXWa consumption is
that file’s line 107 (`consumeTx` with the order UUID); needs receipt storage is
`server/src/game/needs.js:29`; G11 inserts the log and updates done/completed_at
at `server/src/game/services.js:211`; and canonical NPC record/anchor/path
loading follows `server/src/api/npc.js:11`. The new joined proof read is
`server/src/game/v2/food_proofs.js:36`, with accepted-session rechecks at line
103 and shared NPC evaluation at line 130. No alternate meal source is claimed.

No claim is made about multi-connection PostgreSQL contention: PGlite serializes
these transactions. No world/render change: diag, waterbfs and screenshots are
N/A. This delivery does not authorize public activation, a push, deployment,
release, or any production server restart.

## Append-ready lessons

NX92: G4 proof producers can register before jobs4/services/so when they defer
all downstream access until each q-bound call; use the validated catalogue port
instead of adding an incoming G4 rules import. Never wait for whenI1Ready during
feature registration. Match NPC80 IDs through index/interim conversion and
authored anchors/paths, with the shared fractional game clock and a fresh
accepted session rechecked after awaits. Server nowMs is fractional; normalize
the proof clock like G4. NXWa’s committed eat order/log/needs writes share one
PostgreSQL tuple version; reject later modifications and current-transaction
provisional evidence. The needs receipt’s database-default created_at is not the
G11 completion clock; use the matching order.completed_at/log.created_at for
freshness. Online taste is receipt-based; solo’s additional NPC presence remains
an explicit owner question. G4/G16 continue to own receipts, replay, Sổ and
post-commit emits. Do not edit KNOWLEDGE.md in this task.

STATUS: GO
