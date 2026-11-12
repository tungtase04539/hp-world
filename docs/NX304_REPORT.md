# NX304 — Auth deletion outbox

Implementation commit: `b6242bef20ca396288f7f6dbf55dafa6baa7bbd1` (code and owned tests).
Implementation branch: `mac/NX304`. Pinned base: `9690904ede0b9e37408d6cbd0d630b348baa7ded`.
The historical source anchor in the attachment is `24f96db574a8f2d7ed5c1997a331ef205f47d7a7`;
its worker bytes match the pinned base. No comparison uses the local noibo ref.

Input archive SHA-256: `35cf12758e93b70e3b1abc5a9fb81e9e6524f7b3ee896d00a20b32401df141a1`.
Base worker SHA-256: `b4866b47564292a53987e93910cdebd936baad013247e4c5c6ed7c2e8eb7997a`.

Final worker SHA-256: `b387961c743cdc102e74e0e4a33d37627ecf68b30284418c514ec4b5fddecdf7`.
New test SHA-256: `d73f80dd49b92daff5e56744727b5635b513b24a8a2bae8b8e690ff83067b1b0`.

Verified attachment members (SHA-256):

| Member | SHA-256 |
| --- | --- |
| `deadline.mjs` | `e800116c30537ac2e663a5f1a0d43c7e8992de395ee1848c8fb339c67ba49518` |
| `facts.md` | `39364c7304b90c4725a2db510f3a5e7a2a14058dcc4fd1dcb9dff16d99d7ea09` |
| `package.json` | `637495d856f247e9dd5c2be3ab44dfad64d778f099071f2f805f566d813a5b6c` |
| `references.json` | `a3969da7d118665c38971ee0dd59960bbda9d6eadce629ad760b501435cba5f9` |
| `verify.mjs` | `f177a01624f02635801f216479c4452942542d79a0deef8e00ce45b9828fed68` |

Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NX304` (`OUT` below).

## Change and behavior

The worker validates and snapshots an HTTPS origin and nonempty string credential
before I/O, rejects userinfo/query/fragment/protocol errors with a generic error,
encodes the account path segment, and sends DELETE with `redirect:'error'` and
the existing 15-second abort signal. It cancels response bodies without reading
or logging them, while tolerating legacy responses without status/body/cancel.
Acknowledgement preserves `ok` or exactly 404, with explicit rejection of 3xx.

A module-local WeakMap coalesces the same DB object, normalized origin and exact
credential into one batch. Conflicting overlapping configuration fails before
more I/O. The entry exists before SELECT, including synchronous re-entry, and
clears in finally on success or rejection. Separate DB objects remain independent.
This is one-process exclusion; it is not a distributed lease.

The due-only ordered LIMIT 100, acknowledgement SQL, and persisted exponential
retry SQL are unchanged. A failed acknowledgement reports no done row and retries
durably. SELECT/retry-write failures reject and release the in-flight entry.
There is no production caller, new route, schema, migration, field, timer or right.

## Verification

All commands run at the assigned worktree with the supplied deadline helper;
`BASE`, `OUT`, `INPUT`, `WORK_ROOT`, and the 180-minute job deadline are exported
from `OUT/run.sh`. No dependency installation, provider call, real account,
push, deployment or server restart was performed. No browser/GPU/performance
claim is made; selected tests use their existing local fixtures.

- A0: SHA-256 and all seven tar members inspected before extraction; no absolute,
  traversal, link or special members, and no evidence archive extracted.
  `dl 60 node "$INPUT/verify.mjs" inputs`: exit 0, `INPUTS_OK NX304 5`.
  `dl 120 node "$INPUT/verify.mjs" requires "$BASE"`: exit 0, `REQUIRES_OK NX304 4`.
  Read facts/references and relevant CLAUDE/KNOWLEDGE guidance. Dependencies are
  empty; trusted admission remains upstream and no DEPS_OK/gate marks were created.
- A1: The new test was written before production changes. The exact specified
  node test command against unchanged source exited 1 with 0 pass, 2 assertion
  failures, 0 skips/TODO/cancellations (`OUT/base-red.tap`, `base-red.exit`).
  First: redirect was undefined instead of error. Second: two remote attempts
  instead of one. Both original test bodies remain byte-identical in the final
  file. The saved original source/test and fingerprints are in OUT.
- A2: The focused command `dl 900 node --test --test-concurrency=1 --test-timeout=600000 server/test/nx304_auth_outbox.test.js` exits 0: 23 pass, 0 fail/skip/TODO/cancelled (`OUT/final.tap`, `final.exit`). The file covers 200/204/404, 301/302/307/308, local signal abort,
  origin and credential snapshotting, normalized configuration, mismatch refusal,
  synchronous re-entry, separate DBs, cleanup and legacy mocks. Migrated in-memory
  PGlite verifies durable rows, 100 earliest due rows, future exclusion, exact
  1/2/4/32/60/60/60-minute controls, one retry under overlap, and SELECT/ack/retry
  DB faults with re-entry. Gates release in finally and PGlite closes in finally.
- A3: `dl 1800 node "$INPUT/verify.mjs" regressions`: exit 0;
  d14b 10/10, capacity 2/2, legacy outbox 1/1, script hygiene 87/87;
  total 100 pass, 0 fail, 0 skip/TODO. The live consumer was parsed only with
  `node --check tools/qa/pre_c2b_live.mjs`. `REGRESSIONS_OK NX304 tests=4 syntax=1`
  is in `OUT/regressions.log`.
- A4: Initial exact selector command exited 1 with `full=false`, 47/1525 files:

  `TEST_SELECT pass=628 fail=8 files=47 ms=1383771 skip=1`

  A bounded replay of the six failing files ran on candidate and an exact pinned
  base tree at the same path (`OUT/base-comparisons.json`, `exact-base-tree.json`).
  All three owned files were restored byte-for-byte in finally. The comparison
  utility exited 1 because the cohort was 4 pass/2 fail on uncommitted source and
  6 pass/0 fail on clean base. Its diagnostic 33 is the byte length of the dirty
  worker path from git diff, rather than a count of source mismatches. The code
  commit resolves that required HEAD-equality precondition without changing tests.

  Five persistent failures match base exactly: both Pages checks, the G16a and
  NX46 generated JSON checks, and the I1e process fixture. Exact names, counts,
  commands and logs are retained in `OUT/matched-base-env.json` and the candidate/base
  TAP files. The I1e fixture fails on missing /proc on this Mac and leaves detached
  children; only observed numeric descendants of our own runner were stopped,
  after fresh ancestry/cwd checks (`OUT/selected-owned-cleanup.json`,
  `comparison-owned-cleanup.json`). Its failure remains counted.

  The initial ride-cadence failure was nx111_ride_quote_cap. Exact standalone
  candidate and base replays both pass. Its original run crossed Vietnam midnight;
  an optional local Date-offset attempt passed too and did not reproduce the
  failure (`OUT/base-midnight.tap`, exit 0; its expected-failure assertion exited
  1). No causal claim follows from that attempt. The original failure is retained.
  One inherited skip is the ring input/CSV check with R0_OV unset; owned tests have
  zero skips.

  Final run on committed source: `dl 1800 python3 "$OUT/run-final-selection.py"`
  invokes the same native Node selector command with the pinned base, --run and
  --no-cache. It exits 1 solely for the five reproduced base/env failures; no
  test was removed or weakened. The final JSON selection remains full=false and
  exactly the same 47 files. All server tests pass, including all 23 NX304 tests,
  all six cohort checks and cadence. The fixture cleanup again verifies current
  ancestry to the owned controller and cwd before signalling only its persistent
  numeric child PIDs (`OUT/selected-final-owned-cleanup.json`).

  `TEST_SELECT pass=631 fail=5 files=47 ms=1141217 skip=1`

  Evidence: `OUT/selected-final.log`, `selected-final.exit`,
  `selected-final-controller.log`, `selection-verdict.json`, `TEST_SELECT.txt`.

  | Exact-file replay | Candidate pass/fail | Pinned-base pass/fail | Final disposition |
  | --- | --- | --- | --- |
  | server/test/nx111_ride_cadence.test.js | 1/0 | 1/0 | Final selector passes; original intermittent failure retained |
  | server/test/nx112_u18_cohort.test.js | 4/2 before commit | 6/0 | All six pass after committing runtime source |
  | tests/pages/build_pages.test.mjs | 32/2 | 32/2 | base/env: existing source-context build refusals |
  | tests/v2/g16a_ingestion.test.mjs | 2/1 | 2/1 | base/env: existing generated art JSON byte mismatch |
  | tests/v2/i1e_activation.test.mjs, exact failed name | 0/1 | 0/1 | base/env: missing /proc |
  | tests/v2/nx46_so_release_metadata.test.mjs | 6/1 | 6/1 | base/env: same generated art JSON byte mismatch |

  The five base/env failures are outside NX304 and satisfy the Mac base-comparison
  rule. There are zero unresolved failures in this deliverable or its new tests.
- A5: Preliminary source contracts pass 4/4 and final-helper checks pass 3/3
  Provides, changed-file scope, unchanged route surface and zero new brand hits
  using the current scanBrandText and validated allowlist. An early report scan
  rejected prose punctuation; the report was reworded and the unchanged scanner
  then passed (`OUT/preliminary-audit.log`, exit 1; `preliminary-audit-2.log`, exit 0).
  `dl 120 node "$INPUT/verify.mjs" requires "$BASE"`: exit 0, 4/4 contracts.
  `dl 180 node "$INPUT/verify.mjs" final "$BASE"`: exit 0, changed=3,
  provides=3, new_brand_hits=0 (`OUT/pre-final-audit.log`, `final-audit.log`).
  `dl 60 python3 "$OUT/scope-audit.py"`: exit 0, identical SQL, unchanged original
  witnesses and all read-only snapshots (`OUT/scope-audit.json`). The final report
  selection check again has full=false and the identical 47 files
  (`OUT/selection-final-report.json`). Git diff --check passes; the final stat is
  in `OUT/final-audit.log`. The docs report and OUT copy are identical.
  Implementation and report commits stay on mac/NX304 with the required
  Vietnamese subjects and co-author trailer; commit records are in OUT.
  Mandatory final TASK/A0-A5 review: `OUT/self_review.md`.

## Source contracts and limits

| Provides marker | Named behavior verified | Evidence |
| --- | --- | --- |
| export async function drainAuthDeletions | Original parameters, default fetch and done/failed result shape remain | Focused tests and read-only legacy outbox regression |
| redirect: error | DELETE options explicitly refuse redirects; 301/302/307/308 preserve the durable row | Unchanged first red witness, final options and PGlite status controls |
| WeakMap | Per-DB overlap has one fetch/ack or retry; normalized configuration, conflicts, re-entry and independent DBs behave correctly | Unchanged second red witness and final barrier/DB-fault controls |

The three SQL statements are byte-identical to base (`OUT/scope-audit.json`).
The worker has zero route declarations before and after the change. All eight
named census/enumerator/migration snapshots and all four regressions plus the
syntax-only consumer match pinned-base bytes. The only production-writable file
is the worker. Existing game rules, policy numbers, content, route/opcode/event
registries, schemas, migrations, timers and outbox fields are untouched.

These checks establish local worker behavior and persisted PGlite controls.
There is no distributed lease, live-provider deletion, deployment, browser,
GPU, performance or real-account certification. Native runtime is darwin/arm64,
Node v24.22.2 (`OUT/runtime.json`).

## Scope and references

Only the production worker, the new owned test and this report are writable.
Existing regressions, census fixtures/enumerators, shared codecs and migrations
remain read-only. Their SHA-256 snapshots are in `OUT/readonly-hashes.json`.
The final grep inventory preserves all 13 supplied references and adds 44 owned
regression references. Each hit is individually classified below; the full line
text and validation mode are in `OUT/references-classified.json`. The search uses
all five attachment patterns plus `authDeletionDrains`, `deletionOrigin`, and
`Invalid Auth deletion configuration` (`OUT/references-final.txt`, `symbols-final.txt`).
The added private symbols have no callers outside the worker; the public export
has no production caller. No read-only source-parser assertion or anchor changed.
Incidental edits/fixture changes: none. All new fixtures are self-made and local;
the new test has no host paths or historical Git commands.

| Hit | Classification | Validation |
| --- | --- | --- |
| `server/test/d14b.test.js:96` | Read-only regression | A3 |
| `server/test/fix_server_capacity.test.js:8` | Read-only regression | A3 |
| `server/test/fix_server_capacity.test.js:11` | Read-only regression | A3 |
| `server/test/fix_server_outbox.test.js:5` | Read-only regression | A3 |
| `server/test/fix_server_outbox.test.js:8` | Read-only regression | A3 |
| `server/test/fix_server_outbox.test.js:9` | Read-only regression | A3 |
| `server/test/fix_server_outbox.test.js:11` | Read-only regression | A3 |
| `server/test/fix_server_outbox.test.js:12` | Read-only regression | A3 |
| `server/test/fix_server_outbox.test.js:13` | Read-only regression | A3 |
| `server/test/fix_server_outbox.test.js:14` | Read-only regression | A3 |
| `server/test/fix_server_outbox.test.js:15` | Read-only regression | A3 |
| `server/test/nx304_auth_outbox.test.js:4` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:35` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:58` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:62` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:90` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:96` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:109` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:121` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:125` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:135` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:147` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:149` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:170` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:196` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:197` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:200` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:201` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:212` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:224` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:237` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:253` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:261` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:272` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:274` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:275` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:283` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:296` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:305` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:306` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:309` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:312` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:313` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:324` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:336` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:337` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:338` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:352` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:356` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:379` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:384` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:385` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:386` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:409` | Owned regression | A1 and A4 |
| `server/test/nx304_auth_outbox.test.js:417` | Owned regression | A1 and A4 |
| `tools/qa/pre_c2b_live.mjs:134` | Read-only regression | syntax only |
| `tools/qa/pre_c2b_live.mjs:139` | Read-only regression | syntax only |

## NX304 (2026-11-12)

Credential-bearing administrative fetches should refuse redirects explicitly.
Install process-local exclusion before the first DB call, compare normalized
destination and credential before sharing a batch, and release the entry in
finally. Keep durable retries authoritative and preserve lightweight injected
fetch response compatibility. A promise shared in one module provides no
cross-process lease. Source-provenance checks against HEAD require committing
the authorized runtime edits before the final selected run.

STATUS: GO
