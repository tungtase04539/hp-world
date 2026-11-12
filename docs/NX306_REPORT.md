# NX306 Admin CIDR configuration fails closed

The guard now validates the complete trimmed IPv4 CIDR before converting its decimal mask. Both effective lists are fully parsed before any middleware, metric registration or startup log. The new regression and the required direct regressions pass. Ten selected failures are covered by pinned-base evidence and classified as base/env; two clean-source prerequisites pass after the unchanged implementation bytes are committed.

## Identity and verified inputs (A0)

- Worktree branch: `mac/NX306`; source base and initial HEAD: `9690904ede0b9e37408d6cbd0d630b348baa7ded`.
- Runtime: Node v24.22.2, darwin/arm64. Existing dependencies and the supplied native preload were used.
- Verified archive SHA-256: `55bf25e0eccc20bd4b38817caef7889cb9c123135b6a2987d5ca21a5743d8aad`.
- Original production SHA-256: `c65156854647d227d6860916979045d71853e8cd9b0ee36ea2f3495534bdef39`.
- Final production SHA-256: `f1679f7feeca524b151a74939e1240384a60922262338597fd6c046becf0bea7`.
- Final new-test SHA-256: `9d9b93bfbf352787ab12cc8c5f61d922daa262f3d40222c8f8e2959dd5139e2b`.
- Feature source and new-test bytes were frozen before the T+65 cutoff; `feature-freeze.json` records the matching hashes at T+40 minutes. Later work is verification and reporting.
- First-test witness SHA-256: `ec2fe15ead21a274a40b593e937b213a61362aeea9b9ca04e59261502a2ba8dc`; its original bytes remain unchanged in the final test file.
- The archive was SHA-256 checked, every member inspected for absolute/traversal paths, links and special types, then staged only under the job output directory within a 60-second alarm. No nested evidence archive was extracted. Evidence: `input-staging.json`, `inputs.log`, `source-hashes-initial.log`, `red-source-hashes.log` and `source-audit.json`.
- `facts.md`, `references.json` and package metadata were read before the new regression. The five manifest hashes verified with `INPUTS_OK NX306 5`; their exact values remain in `NX306-in/MANIFEST.json`. The historical commit in attachment metadata is reference context only: all task Git comparisons use the pinned base above. The original source hash and concrete numerical witness match the attachment.
- All four Requires expressions pass on the pinned base. Named behavior was checked through the new parser/installer controls and positive/negative calls to the current text scanner and allowlist validator. Dependency list is empty. Trusted admission remains with the dispatcher; no `noibo/final_gate.log` was supplied in this checkout and no `DEPS_OK` mark was created or asserted.
- Read `CLAUDE.md` and the relevant `KNOWLEDGE.md` testing, fixture and port guidance. The lesson is appended below because the task explicitly keeps the knowledge file read-only.

## Implementation and TASK controls

Only `server/src/api/admin_edge_guard.js` changes production behavior. `parseCidr` requires a primitive string and matches one IPv4 token with an optional slash followed by decimal digits. An omitted mask remains /32; decimal values 0 through 32, including decimal leading zeros, remain valid. Optional outer whitespace is removed from returned `text`. Empty masks, extra slashes, internal whitespace, numeric alternative syntaxes, suffixes and object coercion fail before use.

`parseIpv4` keeps its original octet policy, including one to three decimal digits and leading zeros. Net and mask remain unsigned. Diagnostics identify a bad CIDR, quote at most 96 input characters after replacing non-printable/non-ASCII characters, and use a constant message for non-string values. They never invoke object coercion.

List parsing retains every explicit item, including empty strings, nested/non-string values and sparse array holes, so validation cannot silently discard a malformed entry. Undefined/null absent lists and a wholly blank list string retain the existing empty-list convention. An empty item within a nonempty comma list or array is invalid. Both effective lists are validated before effects. Options > config > env and nullish fallthrough remain unchanged; shadowed lower-priority values are not effective configuration.

The bodies of `parseIpv4`, `ipInCidrs`, `cameThroughCloudflare` and `installAdminEdgeGuard` match base byte-for-byte. The installer still registers one middleware on valid configuration, checks CF headers before deny before allow, uses the same socket-source input, and retains the existing counter, reasons, warning, 403 status and response code. Transport normalization is unchanged. `source-audit.json` records the unchanged-body hashes.

The new file contains 45 deterministic tests with zero skips/TODOs:

- Its first test asserts rejection of both task literal `10.x.x.x` examples and the concrete `10.0.0.0` witnesses from `facts.md`. Literal `x` octets already throw on base; the numerical trailing-field witness is the genuine base-red assertion. `base-witness.log` independently records that the base accepts the numerical trailing field and converts an empty numerical mask to `{net:0,mask:0}`.
- Every mask 0..32 is checked against 13 fixed addresses, giving 429 subnet cases. An independent multiplication/division oracle covers 127/128/255 boundaries, zero, broadcast, first/last subnet addresses, and adjacent excluded addresses. Bare /32, decimal octets, outer spaces/tabs/newlines and trimmed text are checked explicitly.
- Invalid masks cover empty, multiple slashes, whitespace, signed, exponent, fractional, hexadecimal/binary/octal, out-of-range and junk forms. Non-string primitives, boxed strings, arrays, hostile coercion hooks and a proxy fail without coercion. Control-character and long-input diagnostics are checked.
- Collector apps prove every invalid allow or deny entry at each effective options/config/env layer installs zero middleware and creates no startup info, child logger or metric counter. Empty/sparse/non-string list items fail as well. Both environment variables are isolated and restored in `finally`.
- Valid private allowlists admit their expected peers and reject outside peers. Overlapping deny takes priority. All five existing explicit CF-header forms refuse an otherwise allowed peer; CF also takes priority over a deny hit. Counter labels, warning fields, 403/forbidden, forwarded-header non-authority, precedence and optional logging/metrics are checked.
- Fixtures are self-made in-memory data and collector callbacks. The new tests open no listener, stream, server, tunnel or child process and contain no host path or historical Git command. No new test is skipped.

An initial final-test run exposed native environment NUL truncation in the fixture matrix. The matrix now tests NUL directly through parser/options/config and tests only representable strings through env; no production rejection was weakened. The corrected final run passes 45/45. The additional scanner probe initially used a common-word example that is not a denied token; it now uses a token from the existing watchlist and proves a positive hit plus a clean negative. Scanner and allowlist sources remain unchanged. These diagnostic attempts are preserved in `final-initial.tap` and `source-audit-initial.log`.

## Commands, counts and acceptance (A1–A5)

All long commands used the supplied `dl`/`deadline.mjs` wrapper, bounded by their individual deadlines and the 120-minute job deadline. Input staging additionally used a native 60-second alarm. `BASE` was exported from initial HEAD before repository edits. Command context is preserved in `context.sh` in the output directory.

| Acceptance | Exact command or operation | Exit / result | Evidence |
| --- | --- | --- | --- |
| A0 inputs | `dl 60 node "$INPUT/verify.mjs" inputs` | 0; 5 hashes verified | `inputs.log` |
| A0 Requires | `dl 120 node "$INPUT/verify.mjs" requires "$BASE"` | 0; 4 contracts | `requires-initial.log` |
| A1 base-red | `dl 900 node --test --test-concurrency=1 --test-timeout=600000 server/test/nx306_admin_cidr.test.js` | 1; 0 pass, 1 genuine assertion failure, 0 skip/TODO | `base-red.tap`, `base-red.exit` |
| A1 untouched production | SHA check plus `git diff -- server/src/api/admin_edge_guard.js` before implementation | source hash matches; diff is 0 bytes | `red-source-hashes.log`, `red-production.diff` |
| A1/A2 final | Same test command as base-red | 0; 45 pass, 0 fail/skip/TODO | `final.tap`, `final.exit` |
| A3 enumerated regressions | `dl 1800 node "$INPUT/verify.mjs" regressions` | 0; ops_netprobe 6/6 and script_hygiene 87/87; no skips/TODOs | `regressions.log`, `regressions.exit` |
| A3 consumers | Package `syntaxOnly` array | empty; no live/operator consumer invoked | `NX306-in/package.json` |
| A4 selection | `dl 180 node "$WORK_ROOT/box-attach/primer/test_select.mjs" --base 9690904ede0b9e37408d6cbd0d630b348baa7ded --json --no-cache` | 0; full=false; 200 of 1525 files | `selection.json`, `selection.exit` |
| A4 full guard | `dl 30 node --input-type=module -e` with explicit `j.full!==false` rejection | 0 | `selection.json`; exact tool command in execution record |
| A4 first selected attempt | `dl 1800 node "$WORK_ROOT/box-attach/primer/test_select.mjs" --base 9690904ede0b9e37408d6cbd0d630b348baa7ded --run --no-cache` | 124; wrapper deadline during NX111, before selector completion | `selected-attempt-1.log`, `selected-attempt-1.exit` |
| A4 complete selected rerun | Same node/selector arguments under `dl 3600` | 1; 12 failures classified below; no unresolved NX306 failure | `selected.log`, `selected.exit` |
| A4 exact base replays | `dl 1800 python3 "$OUT/replay_base.py"`; exact node arguments/cwd in comparison JSON | 0 for comparison operation; observed base pass/fail results retained separately | `base-comparisons.json`, `base-exact-*.tap`, `base-tree-proof.json` |
| A4 clean-source prerequisites | `dl 600 python3 "$OUT/run_clean_source.py"`; both exact NX112 test names on committed candidate | 0; 2 pass, 0 fail/skip/TODO | `candidate-clean-comparisons.json`, `candidate-clean-*.tap`, `candidate-clean.exit` |
| A5 source/body/consumer controls | `dl 120 node "$OUT/audit_source.mjs"` | 0; 6 regexes, 4 unchanged bodies, 9 read-only files, scanner/allowlist behavior | `source-audit.json`, `source-audit.log` |
| A5 Requires repeat | `dl 120 node "$INPUT/verify.mjs" requires "$BASE"` | 0; 4 contracts | `requires-final.log` |
| A5 scope/Provides/routes/brands | `dl 180 node "$INPUT/verify.mjs" final "$BASE"` | 0; 3 allowed files, 2 Provides, unchanged route surface, 0 new brand findings | `final-audit.log` |

The supplied native commands retain the native spec reporter even when the evidence suffix is `.tap`. No test count was inferred from duplicated failure summaries.

Literal selector line:

```text
TEST_SELECT pass=1696 fail=12 files=200 ms=2431992 skip=6
```

The first selected attempt consumed its 30-minute outer deadline, including the stalled inherited cleanup fixture, and ended before all files ran. Its incomplete log and exit are retained. The complete repeat uses the identical selector arguments, file set, serial execution and test assertions with a 60-minute outer deadline bounded by the remaining job budget. No test assertion or individual test threshold was changed. The selected run never requested a full suite and no selected file was removed. Exact base comparisons temporarily restored every changed/untracked task path so `git status --porcelain` was empty against the pinned initial HEAD. Candidate bytes were backed up under the job output directory, restored in `finally`, and checked by SHA-256. No base commit was created.

## Selected failure resolutions and skips

| Exact failing test | Resolution / base result | Diagnostic / evidence |
| --- | --- | --- |
| G16a generator: all182 exact outputs reproducible with ICN1,196 symbols,198 IDs and0 gaps (tests/v2/g16a_ingestion.test.mjs) | base/env; direct exit 1, 1 fail | `content/v2/so16/art.json`; base-exact-1.tap |
| I1e smoke timeout cleans a real detached grandchild before returning (tests/v2/i1e_activation.test.mjs) | base/env; direct exit 1, 1 fail | `ENOENT: no such file or directory, scandir '/proc'`; base-exact-2.tap |
| NX46 portable ICN1-complete generation is deterministic and matches all 182 current outputs (tests/v2/nx46_so_release_metadata.test.mjs) | base/env; direct exit 1, 1 fail | `current output: content/v2/so16/art.json`; base-exact-3.tap |
| kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD (tests/pages/build_pages.test.mjs) | base/env; direct exit 1, 1 fail | `js/act3d/textures.js:41:20: source-context: Unresolved member vi`; base-exact-4.tap |
| deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản (tests/pages/build_pages.test.mjs) | base/env; direct exit 1, 1 fail | `js/act3d/textures.js:41:20: source-context: Unresolved member vi`; base-exact-5.tap |
| I1e rejected options and startup timeout leave no generated fixture or child (server/test/i1e_internal.test.js) | base/env; direct exit 1, 1 fail | `ENOENT: no such file or directory, open '/proc/self/task/`; base-exact-6.tap |
| NX106 catalog batches preserve large blobs, small shared backings and hash/size/missing refusals (tests/pages/build_pages.test.mjs) | base/env; direct exit 0, 0 fail; paired scratch-race base/candidate both exit 1 | `catalog scratch is cleaned after refusals`; base-exact-7.tap; nx106-race-base.tap and nx106-race-candidate.tap |
| NX112: real minor/adult cohort proves XP intervals, equal nonzero wages, limit, replay and midnight (server/test/nx112_u18_cohort.test.js) | resolved after source commit; base exit 0, committed candidate exit 0 | `worktree sources must equal the tracked Git blobs`; base-exact-8.tap; candidate-clean-1.tap |
| NX112: the real capture rejects an inconsistent committed balance and retains failed reconciliation rows (server/test/nx112_u18_cohort.test.js) | resolved after source commit; base exit 0, committed candidate exit 0 | `worktree sources must equal the tracked Git blobs`; base-exact-9.tap; candidate-clean-2.tap |
| NX140 observes a swallowed synchronous handler throw (server/test/nx140_gateway_seq_fuzz.test.js) | base/env; direct exit 1, 1 fail | `nx140_gateway_seq_fuzz.test.js:18:10`; base-exact-10.tap |
| NX140 observes an asynchronous handler rejection (server/test/nx140_gateway_seq_fuzz.test.js) | base/env; direct exit 1, 1 fail | `nx140_gateway_seq_fuzz.test.js:33:10`; base-exact-11.tap |
| NX140 seeded valid sequences preserve policies, canary and cleaned memory (server/test/nx140_gateway_seq_fuzz.test.js) | base/env; direct exit 1, 1 fail | `child-rss-ceiling`; base-exact-12.tap |

Ten listed failures have matching pinned-base failure evidence and are base/env under the Mac test rule, including the paired shared-temp control described below. The generated-art and page-build failures are inherited content/source-check findings; no claim is made that macOS itself causes those mismatches. Both process/fixture-cleanup failures specifically require unavailable Linux `/proc` paths. The three gateway-fuzz failures retain their exact assertion/failure markers in the base logs. These inherited failures do not fail NX306 acceptance.

The two NX112 cases are separately resolved, not waived as base/env. Their selected-run assertion requires tracked runtime sources to equal HEAD; the uncommitted changed source path made its diff output 35 bytes long. Both tests pass on the clean pinned base. After committing the frozen candidate bytes, both exact tests also pass on the candidate with the original source-cleanliness assertions intact. Updating the report afterward does not touch any source path included in that predicate or its source digest. The final commit contains the same verified runtime bytes; these resolutions require no production or test change.

NX106 passed in the first selected attempt and failed in the repeat when another catalog scratch name appeared in the shared temporary root. Its direct base result is shown explicitly above, including a pass if the race was absent. A paired, bounded exact-test control also runs on both candidate and clean pinned base in separate job-owned temporary roots. After the existing fixture commit proves the test has taken its scratch snapshot, a companion creates one empty peer catalog directory under that same owned root. Both unchanged tests then fail the identical scratch-cleanup assertion and include the peer name in the diagnostic. The peer is removed only by the code that created it. This reproduces the shared-root interference without deleting, scanning or altering any foreign temporary files. Exact commands, source hashes, barrier records and failure logs are in `nx106-race-candidate.json` and `nx106-race-base.json`; the existing test source is unchanged.

The selector reports 6 inherited skips. The new NX306 tests and both required direct regressions have zero skips/TODOs. Exact inherited skip lines:

- ﹣ attached inputs and recorded CSV hash, when explicitly enabled (0.117458ms) # R0_OV not set
- ﹣ G5gcFU flag off leaves boot, vehicles, wire and ride source identical to dispatch (when G5G_BASE is supplied) (0.0985ms) # ENV: supply G5G_BASE dispatch checkout for source parity
- ﹣ J2F [pg]: a ban committed while the final account lock waits must be observed (0.398ms) # requires disposable fixj2 PostgreSQL; PGlite cannot model concurrent row locks
- ﹣ D3 ACL script restricts only a disposable synthetic file to its current owner (0.513ms) # SKIP
- ﹣ ops scripts parse in Windows PowerShell 5.1 (0.085791ms) # SKIP
- ﹣ [pg] boot with DB_URL: migrations, /healthz, PING/PONG (0.319ms) # TEST_DB_URL not set (run npm run test:pg)

The inherited I1e cleanup test left two fixture processes alive during each selected attempt. Only those exact PIDs were sent SIGTERM after verifying their complete ancestry back to the job shell, stable process identity and cwd inside this worktree. The test failure remained recorded and the selector continued. The first wrapper automatic deadline also had its selector/wrapper ancestry and cwd verified before expiry. The repeat uses an ownership watcher to close the same failed fixture promptly. The exact base replay uses the same ownership/cwd verification for its own fixture children. Evidence: `owned-fixture-cleanup.json`, `original-deadline-owner-proof.json`, `selected-retry-owned-cleanup.json`, `base-owned-cleanup.json`. No process was signalled by name, command-line pattern, port or base SHA, and no process from another job was signalled. The new NX306 tests need no such cleanup.

Selected page tests exercise an existing dry-run entrypoint with a local stub login tool. No real account, provider call, deployment, push, release, server restart, browser/GPU claim, package installation or download was used for this deliverable. Existing regression listeners are local test fixtures; NX306 collector tests install no real listener.

## References, Provides and scope

Re-grep command: `rg -n 'admin_edge_guard\.js|parseCidr|parseIpv4|ipInCidrs|installAdminEdgeGuard|splitList|admin_edge_guard: bad CIDR|admin edge guard on' tests server/test tools`. Every hit is classified below; complete matching line text is in `references-final.txt` and `reference-classifications.json`. All nine supplied reference rows remain byte-identical. Added production diagnostic/comment strings have zero external hits (`added-string-references.txt`). No public symbol was added or renamed; the only new parser locals are function-scoped.

| Reference hit | Classification |
| --- | --- |
| server/test/nx306_admin_cidr.test.js:3 | Owned NX306 regression |
| server/test/nx306_admin_cidr.test.js:6 | Owned NX306 regression |
| server/test/nx306_admin_cidr.test.js:7 | Owned NX306 regression |
| server/test/nx306_admin_cidr.test.js:8 | Owned NX306 regression |
| server/test/nx306_admin_cidr.test.js:9 | Owned NX306 regression |
| server/test/nx306_admin_cidr.test.js:27 | Owned NX306 regression |
| server/test/nx306_admin_cidr.test.js:30 | Owned NX306 regression |
| server/test/nx306_admin_cidr.test.js:34 | Owned NX306 regression |
| server/test/nx306_admin_cidr.test.js:48 | Owned NX306 regression |
| server/test/nx306_admin_cidr.test.js:52 | Owned NX306 regression |
| server/test/nx306_admin_cidr.test.js:53 | Owned NX306 regression |
| server/test/nx306_admin_cidr.test.js:55 | Owned NX306 regression |
| server/test/nx306_admin_cidr.test.js:57 | Owned NX306 regression |
| server/test/nx306_admin_cidr.test.js:77 | Owned NX306 regression |
| server/test/nx306_admin_cidr.test.js:90 | Owned NX306 regression |
| server/test/nx306_admin_cidr.test.js:97 | Owned NX306 regression |
| server/test/nx306_admin_cidr.test.js:98 | Owned NX306 regression |
| server/test/nx306_admin_cidr.test.js:161 | Owned NX306 regression |
| server/test/nx306_admin_cidr.test.js:191 | Owned NX306 regression |
| server/test/nx306_admin_cidr.test.js:206 | Owned NX306 regression |
| server/test/nx306_admin_cidr.test.js:210 | Owned NX306 regression |
| server/test/nx306_admin_cidr.test.js:211 | Owned NX306 regression |
| server/test/nx306_admin_cidr.test.js:214 | Owned NX306 regression |
| server/test/nx306_admin_cidr.test.js:242 | Owned NX306 regression |
| server/test/nx306_admin_cidr.test.js:259 | Owned NX306 regression |
| server/test/nx306_admin_cidr.test.js:260 | Owned NX306 regression |
| server/test/nx306_admin_cidr.test.js:266 | Owned NX306 regression |
| server/test/nx306_admin_cidr.test.js:267 | Owned NX306 regression |
| server/test/nx306_admin_cidr.test.js:274 | Owned NX306 regression |
| server/test/nx306_admin_cidr.test.js:275 | Owned NX306 regression |
| server/test/nx306_admin_cidr.test.js:282 | Owned NX306 regression |
| server/test/nx306_admin_cidr.test.js:291 | Owned NX306 regression |
| server/test/nx306_admin_cidr.test.js:304 | Owned NX306 regression |
| server/test/ops_netprobe.test.js:9 | Read-only regression |
| server/test/ops_netprobe.test.js:30 | Read-only regression |
| server/test/ops_netprobe.test.js:31 | Read-only regression |
| server/test/ops_netprobe.test.js:32 | Read-only regression |
| server/test/ops_netprobe.test.js:33 | Read-only regression |
| server/test/ops_netprobe.test.js:34 | Read-only regression |
| server/test/ops_netprobe.test.js:35 | Read-only regression |
| server/test/ops_netprobe.test.js:36 | Read-only regression |
| server/test/ops_netprobe.test.js:37 | Read-only regression |

There are 9 read-only regression hits, 33 owned NX306 regression hits, and zero incidental hits. Both package regressions ran. No read-only assertion, source parser anchor, fixture, registry or enumerator was edited.

Requires exports `parseCidr`, `installAdminEdgeGuard`, `scanBrandText` and `validateAllowlist` exist and have the named behavior described above. Provides exports `parseCidr` and `ipInCidrs` retain their public shape and their tested parse/membership behavior. `source-audit.json` records the regex and behavioral results.

Only the three WRITE_SET paths are changed or committed. The seven named census/enumerator/codec files and both read-only regression files match the pinned base by byte and SHA-256. Route keys remain unchanged; there is one valid middleware installation and zero on invalid configuration. Opcode, event, metric name, source-IP, normalization and policy contracts remain unchanged. World/game/client/generated/assets/audio, configuration/locks/CI, knowledge files, queues, dependency artifacts and gate logs were not edited. The protected place names, Activities/Board, hold controls, chat/age/time/demo/trade policies are unaffected by this parser-only production scope.

The current scanBrandText implementation and unchanged validated allowlist checked all three changed files against the pinned base. Per-file findings are recorded in brand-findings.json; new findings are zero for each path. The required final verifier repeats the comparison.

Final diff statistics are retained in `final-audit.log` and `commit.log`. The commit is limited to this worktree branch with the required Vietnamese subject and co-author trailer; final commit identity, clean status and the item-by-item review are recorded in `self_review.md`.

## Limitations

This is deterministic local parser and collector validation, the two required direct regressions, the permitted selected test set, and exact inherited-failure comparisons. It is not an IPv6 redesign, live admin/network change, transport certification, deployment approval, browser/GPU benchmark or full-suite result. Full Linux CI remains with the merge process. No new skip/TODO, scope exception, fixture waiver or unresolved NX306 failure is required.

## NX306 (2026-11-12)

Validate the entire IPv4 CIDR grammar before numeric conversion: an empty mask becomes zero through `Number`, and destructuring a split can discard trailing fields. Reject malformed selected configuration before installing middleware or logging readiness. Retain empty and sparse list items until validation, avoid object coercion in both parsing and error messages, and test subnet boundaries with independent unsigned arithmetic. Keep environment restoration in `finally` and distinguish exact base/env evidence from a new deliverable regression.

STATUS: GO
