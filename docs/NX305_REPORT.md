# NX305 — private image byte ownership

Pinned base and initial HEAD: `9690904ede0b9e37408d6cbd0d630b348baa7ded`.
Branch: `mac/NX305`. Native macOS arm64, Node `v24.22.2`.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX305` (all evidence names below are relative to this directory).

`put` now rejects unsupported containers with `TypeError('Invalid image bytes')`
and synchronously copies an accepted Buffer or Uint8Array with `Buffer.from`
before its first await. Reassigning the local `bytes` parameter makes every
existing quota check, ownership insert and storage upload use that same private
snapshot. A sliced view copies only its own range; concurrent calls get separate
copies. No image format, size, ID or UUID policy was added.

The entire production diff is three lines at method entry. Removing those lines
reproduces the pinned source byte for byte, including its source-parser anchors.
Account KEY SHARE precedes image FOR UPDATE; the global quota lock, ready update,
rollback, outbox trigger/accounting, sweep coalescing, signed lookup and cleanup
timer retain their existing implementation. The tests also exercise these paths.

## A0 — inputs, guidance and source contracts

Read `CLAUDE.md`, the D14/private-storage and E10 guidance in `KNOWLEDGE.md`, then
`facts.md` and `references.json` before examining consumers. No applicable
`AGENTS.md` exists in this checkout. The write set for this task keeps KNOWLEDGE read-only;
the append-ready lesson is included below.

The archive checksum was verified, then every member was inspected for absolute
paths, traversal, links and special types before extraction into the job output
directory, under a 60-second alarm. The archive contains one directory and six
regular files; no evidence archive was unpacked. `staging.json` records the pin,
archive digest, entries and job deadline. Manifest verification passed all five
declared file hashes (`inputs.log`).

| Input | SHA-256 |
| --- | --- |
| NX305-in.tar | `6816ffae4f9e823d27f26924c9e2f6365e07efbef827dca1e595cb3398043e38` |
| MANIFEST.json | `3340f8bbc61a1e6eb940b2e271d7da045d5e69d6148e05f4a4d834a6afa058cb` |
| deadline.mjs | `e800116c30537ac2e663a5f1a0d43c7e8992de395ee1848c8fb339c67ba49518` |
| facts.md | `668c1f6a3ae23ef613029a13224d78dbc19e9f016be4fc52868e349a490c09f9` |
| package.json | `43b21f63698e061d3715ac234cb48c9d0d998ab332d3db63aa0649a31ecf6fce` |
| references.json | `8a8160827599ff6785dc78a473759d6eb8a924daa678c33a8255dbc5d19a6b74` |
| verify.mjs | `f177a01624f02635801f216479c4452942542d79a0deef8e00ce45b9828fed68` |

The attached facts name an older historical commit; all base/diff/test-selection
operations use the dispatch pin above. The initial production SHA-256 equals the
attached source hash, so the mutation witness remains valid:
`9b0a8c998fae58af02ca54585bd5ab89d85c1eb487d6f8b83510d82b2a7ed37e`.
Final production SHA-256:
`7b62af4e4276ca2093235b3c50c129aeb77c56de1808ad3ed903c39cadddb4bc`.
See `initial-hashes.txt`, `red-source.sha256` and `scope-contracts.json`.

All five REQUIRES match on the pin and current source. The deletion trigger is
also exercised through real migrations, and the current brand scanner and
validated allowlist are used by the final audit. Trusted upstream DEPS_OK
admission is relied on as specified. Raw `noibo/final_gate.log` is absent from the
worktree and attachments; no admission or merge marker was synthesized.

## A1/A2 — mutation proof and task controls

The new regression file was written before production changed. Its corrected
three-test witness was run against unchanged production and exited 1: all three
tests failed only at `storage receives the bytes present at put entry`. The
Buffer case uploaded `after!` instead of `before`; the offset view uploaded six
mutated bytes; the interleaved case also uploaded the final caller bytes.
`base-red.tap` and `base-red.exit` preserve this result. There were zero skips,
TODOs, cancellations or setup failures in this accepted red run.

The first draft used arbitrary IDs in a real migrated DB and failed the existing
ID constraint. That attempt is retained separately in `setup-failure.log` and
`setup-failure.exit`; it is not the red witness. Only the new self-made IDs were
corrected, while production and all existing fixtures remained unchanged. The
separate local-double control retains arbitrary-ID acceptance at this API.

`red-witness.test.js` preserves the accepted red source. The final test file
starts with those exact bytes; later controls were appended. The unchanged three
witnesses passed after implementation (`witness-green.log`, 3 pass/0 fail).
The complete final file passes 9/9 with zero skips/TODOs/cancellations
(`final.tap`, `final.exit`).

| Task control | Result and evidence in the nine-test file |
| --- | --- |
| Buffer snapshot before the first await | First quota `db.tx` held on an explicit promise; mutate `Buffer.from('before')`, release, require original uploaded bytes and a disjoint memory range. Later caller mutation cannot change the upload. |
| Sliced Uint8Array | Nonzero byteOffset, sentinel bytes outside the six-byte range, caller mutation while held; upload and DB count both equal the original six bytes. Mutating the uploaded copy cannot change the caller. |
| Per-call isolation | Two overlapping caller views, different entry contents, both quota calls held, second call released first; each uploaded copy retains its own entry bytes and cannot mutate the other copy. |
| Unsupported inputs | Eleven unsupported containers, including hostile length access, reject with the exact sanitized TypeError before any DB/storage call. |
| Legacy acceptance | Arbitrary owner/image strings with empty and non-image Buffer/Uint8Array fixtures pass through a local DB double; inserted byte counts match uploads. No fixture image decoding is introduced. |
| Real normal put | The three mutation witnesses and quota-boundary case use real in-memory PGlite and the repository migration runner; rows become ready and their stored byte counts equal the uploaded lengths. |
| Storage failure after ownership commit | A committed pending row is observed before the second transaction; a local partial-upload double throws. Readiness rolls back, the row is deleted and the real trigger queues its exact snapshot byte count. |
| Final DB update failure | The attempted ready update is made to violate the existing SQL status constraint inside real PGlite; rollback is observed before cleanup. A local uploaded blob remains charged in the durable outbox. No schema fixture changes are needed. |
| Durable deletion accounting | Both failure cases keep six bytes charged after a failed sweep, increment attempts, and release capacity only after successful local removal. Failed images cannot obtain a signed lookup. |
| Account gone | Delete the account after ownership commits and before the second transaction; the real cascade queues deletion, upload is refused, and sweep releases the recorded bytes. |
| Quota exhausted | A sliced six-byte snapshot exactly fills the 10 GiB quota; the next put gets storage_full/507 before upload, without an image/outbox orphan. Existing alert, signed lookup and 5000 ms timer behavior are checked. |

Every real database closes in `finally`; controlled barriers release and pending
puts settle in `finally`. The new tests start no server, child process, network
request or timer, and use no host path, historical Git command or external fixture.

## A3 — read-only regressions and consumers

The supplied verifier exited 0: `REGRESSIONS_OK NX305 tests=4 syntax=1`.

| File | Pass / fail / skip |
| --- | --- |
| server/test/d14b.test.js | 10 / 0 / 0 |
| server/test/fix_server_quota.test.js | 2 / 0 / 0 |
| server/test/supabase_db.test.js | 1 / 0 / 1 |
| tests/tools/script_hygiene.test.mjs | 87 / 0 / 0 |
| tools/qa/pre_c2b_live.mjs | Syntax check only; exit 0 |

Total: 100 passed, 0 failed, 1 inherited optional PostgreSQL skip because the
disposable PostgreSQL input is absent. The existing 10000-row quota test,
its fixtures and every assertion remain byte-identical. The live consumer was
never executed. Evidence: `regressions.log`, `regressions.exit`, protected hashes
in `scope-contracts.json`.

## A4 — selected tests and base comparisons

`selection.json` reports `full=false`, 204 selected files out of 1525, with only
the three allowed files changed. The required default-serial --run attempt hit
its 1800-second command deadline while running the existing NX111 cadence file;
its unmodified output and exit 124 are retained as `selected-serial.log` and
`selected-serial.exit`. The nine new tests had already passed independently.
A supplementary bounded --run with concurrency two completed in 1399355 ms, exit 1. Its selection
was checked against `selection-serial.json` and contains the exact same 204
files. No full-suite fallback or selected-test removal is used.

```text
TEST_SELECT pass=1671 fail=11 files=204 ms=1399355 skip=8
```

All 204 selected files completed, including all nine NX305 tests passing again.
Of the eleven failing assertions, nine reproduce identically on the pinned base
and two were the existing NX112 requirement that production sources equal their
committed Git blobs. The implementation was then committed without changing its
bytes, and the exact NX112 file passed all six tests, zero failures/skips/TODOs
(`nx112-postcommit.log`, exit 0). The two source checks are resolved, rather than
classified as environment failures. No required failure in this deliverable
remains unresolved.

The following failures are reproduced on the exact pinned base, in a detached
checkout under the job output directory. They are classified `base/env` per the
Mac test rule; they do not reflect changes to this deliverable.

| Selected file | Identical base result | Evidence |
| --- | --- | --- |
| tests/v2/g16a_ingestion.test.mjs | Generated output mismatch: content/v2/so16/art.json | base-compare-v2.log |
| tests/v2/i1e_activation.test.mjs | ENOENT scanning Linux /proc in existing child cleanup | base-compare-v2.log |
| tests/v2/nx46_so_release_metadata.test.mjs | Generated output mismatch: content/v2/so16/art.json | base-compare-nx46.log |
| tests/pages/build_pages.test.mjs — HEAD plan | Existing release source-context refusals | base-compare-pages.log, base-compare-pages.json |
| tests/pages/build_pages.test.mjs — login guard | The same release refusals make its expected exit 2 become exit 1; the test uses a local stub and dry-run only | base-compare-pages.log, base-compare-pages.json |
| server/test/i1e_internal.test.js — startup-timeout cleanup | ENOENT opening Linux /proc/self/task/<pid>/children before child startup | base-compare-i1e.log |
| server/test/nx140_gateway_seq_fuzz.test.js — synchronous fault replay | minimizedReplay.verified is false at line 18 | base-compare-nx112-nx140.log |
| server/test/nx140_gateway_seq_fuzz.test.js — asynchronous fault replay | minimizedReplay.verified is false at line 33 | base-compare-nx112-nx140.log |
| server/test/nx140_gateway_seq_fuzz.test.js — clean sequence | child-rss-ceiling at resource-baseline on native arm64 | base-compare-nx112-nx140.log |

The first exact base comparison ran two files: 12 pass/2 fail/0 skip, exit 1.
The NX46 comparison ran one file: 6 pass/1 fail/0 skip, exit 1. The pages comparison
selected the affected HEAD-plan and login-guard names: 1 pass/2 fail/0 skip, exit 1;
all 4350 release diagnostic lines exactly match the serial selected-run failure output.
The server I1e comparison selected the one failing name: 0 pass/1 fail/0 skip,
exit 1. The final two-file base comparison passed all six NX112 cases and failed
the same three NX140 cases, exit 1, zero skips. The generated-art mismatches and release refusals are inherited fixture
or product state; no unrelated art or release checker was changed.
The /proc failure left local fixture processes alive in both checkouts. Before
stopping six fixture processes across the two selection attempts and base comparison, the parent chain of each exact PID was checked
against its own launcher shell and its cwd was checked inside this worktree or
the output for this job. Only those PIDs received SIGTERM; both comparisons and the
selection attempts then continued. `owned-process-census.json`, `owned-process-census-concurrent.json` and
`fixture-cleanup.jsonl` retain the verification. No process belonging to another job was
signaled, and no port was freed.

The eight inherited selector skips are: optional R0_OV CSV input, G5G_BASE source
parity input, the fixj2 PostgreSQL row-lock fixture, Windows ACL, Windows
PowerShell parsing, TEST_DB_URL, D14_TEST_DB_URL, and the disabled real-HTTPS
Siteverify test. Every skip is in an unchanged test; NX305 has none.

## Consumer census and grep classification

The initial grep exactly matched all ten supplied references. Re-grep covered
the API/import paths, privateImages, owner/quota anchors and the added sanitized
error literal across tests, server/test and tools. No production symbol was
renamed; Uint8Array and Buffer.from are existing platform builtins.
`references-before.txt`, `references-after.txt` and `references-classified.json`
retain each hit and its validation mode.

| Hit (path:line) | Classification and validation |
| --- | --- |
| server/test/d14b.test.js:11 | Read-only regression; A3 |
| server/test/d14b.test.js:39 | Read-only regression; A3 |
| server/test/fix_server_quota.test.js:5 | Read-only regression; A3 |
| server/test/fix_server_quota.test.js:10 | Read-only regression; A3 |
| server/test/fix_server_quota.test.js:27 | Read-only regression; A3 |
| server/test/supabase_db.test.js:4 | Read-only regression; A3 |
| server/test/supabase_db.test.js:94 | Read-only regression; A3 |
| tools/qa/pre_c2b_live.mjs:13 | Read-only regression; syntax only |
| tools/qa/pre_c2b_live.mjs:117 | Read-only regression; syntax only |
| tools/qa/pre_c2b_live.mjs:118 | Read-only regression; syntax only |
| server/test/nx305_image_snapshot.test.js:5 | Owned new regression; final 9/9 |
| server/test/nx305_image_snapshot.test.js:17 | Owned new regression; final 9/9 |
| server/test/nx305_image_snapshot.test.js:139 | Owned new regression; sanitized error assertion |
| server/test/nx305_image_snapshot.test.js:150 | Owned new regression; legacy quota double |
| server/test/nx305_image_snapshot.test.js:265 | Owned new regression; account-gone assertion |
| server/test/nx305_image_snapshot.test.js:284 | Owned new regression; quota/timer/signed controls |

Incidental hits/edits: none. Existing regression fixtures, route-census test and
its routes/adapters/gaps JSON, route census script, shared codec test and I1
inventory helper are all unchanged. Fifteen protected file hashes, including
migrations 144–146, match the pin. Storage adapters, routes, schema, media formats,
gameplay policies, public gates and content are untouched.

## A5 — final contracts, scope and commands

The final audit checks the three-file write set, both Provides, unchanged route
surface and zero new brand hits using the current scanner and validated
allowlist. Current source contracts pass 5/5. The Provides behavior is exercised by constructing the
real service and proving copied, range-correct, per-call bytes, rather than
relying only on matching text.

The first full-report audit exited 1 because the unchanged scanner applies its
JavaScript lexer to report prose and found an unterminated apostrophe span.
The prose was reworded; scanner rules and allowlist remain unchanged. The initial
failure is retained in `final-audit-initial.log`, followed by the passing final
audit below.

All commands run from the implementation root unless a base-checkout cwd is
explicitly stated. `dl` is the supplied deadline wrapper and additionally obeys
the 130-minute absolute job deadline. Test scratch stays under the job output.

| Command | Exit/result | Evidence |
| --- | --- | --- |
| dl 60 node "$INPUT/verify.mjs" inputs | 0; 5 hashes | inputs.log |
| dl 120 node "$INPUT/verify.mjs" requires "$BASE" | 0; 5 contracts | requires-initial.log |
| dl 900 node --test --test-concurrency=1 --test-timeout=600000 server/test/nx305_image_snapshot.test.js (unchanged production) | 1; 0 pass/3 behavioral failures/0 skip | base-red.tap, base-red.exit |
| Same command after entry-copy implementation | 0; 3 pass/0 fail/0 skip | witness-green.log |
| Same command with appended controls | 0; 9 pass/0 fail/0 skip | final.tap, final.exit |
| dl 1800 node "$INPUT/verify.mjs" regressions | 0; 4 files, 100 pass/0 fail/1 skip, 1 syntax check | regressions.log |
| dl 180 node "$WORK_ROOT/box-attach/primer/test_select.mjs" --base 9690904ede0b9e37408d6cbd0d630b348baa7ded --json --no-cache | 0; full=false | selection.json |
| dl 30 node --input-type=module -e '...if(j.full!==false)throw Error("full_suite_forbidden")'; repeated full=false and cohort equality assertions | 0 | selection-guard.log |
| dl 1800 node "$WORK_ROOT/box-attach/primer/test_select.mjs" --base 9690904ede0b9e37408d6cbd0d630b348baa7ded --run --no-cache | 124; command deadline, incomplete serial attempt retained | selected-serial.log, selected-serial.exit |
| Same 1800-second bounded command with --concurrency 2; unchanged 204-file selection | 1; 1671 pass/11 fail/8 skip, all 204 files complete; 9 base/env failures and 2 subsequently resolved pre-commit source checks | selected.log, selected.exit |
| dl 900 node --test --test-concurrency=1 --test-timeout=600000 tests/v2/g16a_ingestion.test.mjs tests/v2/i1e_activation.test.mjs (base checkout) | 1; 12 pass/2 fail/0 skip | base-compare-v2.log |
| dl 600 node --test --test-concurrency=1 --test-timeout=600000 tests/v2/nx46_so_release_metadata.test.mjs (base checkout) | 1; 6 pass/1 fail/0 skip | base-compare-nx46.log |
| Bounded pages base comparison; exact command below (base checkout) | 1; 1 pass/2 fail/0 skip | base-compare-pages.log |
| dl 120 node --test --test-concurrency=1 --test-timeout=600000 --test-name-pattern='^I1e rejected options and startup timeout leave no generated fixture or child$' test/i1e_internal.test.js (base checkout/server) | 1; 0 pass/1 fail/0 skip | base-compare-i1e.log |
| dl 900 node --test --test-concurrency=2 --test-timeout=600000 test/nx112_u18_cohort.test.js test/nx140_gateway_seq_fuzz.test.js (base checkout/server) | 1; 6 pass/3 fail/0 skip | base-compare-nx112-nx140.log |
| dl 900 node --test --test-concurrency=1 --test-timeout=600000 test/nx112_u18_cohort.test.js (implementation/server, after commit) | 0; 6 pass/0 fail/0 skip | nx112-postcommit.log |
| dl 120 node "$INPUT/verify.mjs" requires "$BASE" | 0; 5 contracts | requires-final.log |
| dl 180 node "$INPUT/verify.mjs" final "$BASE" (first full-report draft) | 1; report lexical formatting, corrected without scanner changes | final-audit-initial.log |
| dl 180 node "$INPUT/verify.mjs" final "$BASE" | 0; 3 changed files, 2 Provides, unchanged routes, 0 new brand hits | final-audit.log |
| dl 60 node "$OUT/final_integrity.mjs" | 0; source/test freeze, 15 protected hashes, exact selected cohort, all failure dispositions, identical reports | final-integrity.json, final-integrity.log |
| dl 30 git diff --check "$BASE" | 0 | diff-check.log |

```bash
dl 600 node --test --test-concurrency=1 --test-timeout=600000 --test-name-pattern='^(kế hoạch dựng từ HEAD:|deploy_pages: giữ cổng)' tests/pages/build_pages.test.mjs
```

The completed implementation is committed only on `mac/NX305`, with the required
Vietnamese subject and co-author trailer. The report is finalized in that same
local commit. `self_review.md` maps every task and A0–A5 requirement to evidence
and includes the final commit receipt. No push or deployment follows this GO.

Limitations: local deterministic fixtures and PGlite establish byte ownership and
durable accounting. They do not certify remote uploads, production PostgreSQL
concurrency, browser rendering, GPU performance or deployment. No provider call,
real account, dependency installation, push, release or deployment was performed.
Features and all nine new controls were complete within seven minutes, before T+75
(`timing.json`); remaining work is verification/reporting.

## NX305 (2026-11-12)

Copy accepted byte views synchronously before asynchronous work. Use the owned
copy for both quota accounting and upload, and prove isolation with controlled
transaction barriers and mutations of overlapping caller views.

STATUS: GO
