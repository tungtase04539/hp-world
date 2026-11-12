# NX259 — S3 endpoint and private-write boundary

Base: `34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7` (immutable dispatch base;
also admission HEAD). Branch: `mac/NX259`. Native environment: macOS arm64,
Node v24.22.2. Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX259` (`$OUT`).
The local `noibo` ref is not used. Final commit identity is recorded in
`$OUT/commit.sha` and `$OUT/self_review.md` alongside this report.

The S3 module validates each freshly read credential snapshot before signing,
rejects ambiguous endpoint components, and wraps configuration/signing failures
without retaining private exception details. Private writes reject redirects,
retain the 15-second abort deadline, and cancel unused bodies in `finally`.
Cleanup failures cannot replace an HTTP status or cause a completed write to fail.

Validation covers HTTPS, raw and parsed userinfo/query/fragment delimiters,
nonblank string keys, and the effective region's lowercase alphanumeric/hyphen
segments. It also rejects URL control characters, backslashes and surrounding
whitespace. The existing falsy-region default remains `ap-south-1`.

The eight-method surface, PNG/named-key restrictions, endpoint path prefix,
encoded bucket, nested separators, raw credential scope prefix, default region
and 60-second expiry remain compatible. Signed helpers perform no fetch.
The original method return block and both name validators match the base bytes
(`compatibility-source.json`). The module adds no retry, cache, provisioning,
listing or public URL behavior.

Tested SHA-256 values:

- `server/src/api/storage_s3.js`: `9352382820b6568ec53e6324ecebc5188e6bb4ef4b695c235c7148b1975a2cc6`.
- `server/test/nx259_s3_boundary.test.js`: `5c431afa5390449b8fc20a99df5e2e4d9fd4db94bcd520ac34adef6f12fa705b`.

## Validation

Every command uses the supplied native `deadline` wrapper and `set -o pipefail`.
`BASE` is the immutable SHA above; `SELECTOR` is
`/Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs`.
The pre-edit package admission resolved all required installed server packages
without installing anything (`admission-initial.json`, repeated in `admission.json`).

| Check | Exact command | Exit and result | Evidence |
| --- | --- | --- | --- |
| A1, before production edits | `deadline 180 node --test --test-concurrency=1 server/test/nx259_s3_boundary.test.js` | 1; 18 pass, 87 fail, zero skips/TODO | `base-red.tap`, `base-red.exit`, `base-source-unchanged.log`, `base-source-blob.txt` |
| Final identical regression | `deadline 180 node --test --test-concurrency=1 server/test/nx259_s3_boundary.test.js` | 0; 146 pass, zero fail/skip/TODO | `final.tap`, `final.exit` |
| Final regression on detached base | Same regression command in the owned detached base checkout | 1; 2 pass, 144 fail, zero skips/TODO | `base-final-regression.tap`, `base-control-sha.txt`, `regression-identical.txt` |
| Focused legacy consumers | `deadline 900 node --test --test-concurrency=1 --test-name-pattern="private Storage\|S3 signed private URL" server/test/anticheat_log.test.js server/test/d14b.test.js` | 0; 2 pass, zero fail/skip/TODO | `related.tap`, `related.exit` |
| A3 plan | `deadline 180 node "$SELECTOR" --base "$BASE" --json --no-cache` | 0; `full:false`, 201/1474 files; includes the new regression | `test-select-plan.json`, `test-select-plan-final.json` |
| A3 affected run | `deadline 1800 node "$SELECTOR" --base "$BASE" --run --no-cache` | Full invocations: 1800-second and supplemental 3000-second bounds expired; native completion summaries below | `test-select-attempt1.log`, `test-select.log` |
| A4 contracts, scope, brands and new-test hygiene | `deadline 120 node "$OUT/audit.mjs" "$BASE" "$OUT"` | 0; REQUIRES 4/4, Provides 2/2, zero outside files/brand hits/new E10 findings | `audit-current.log`, `contracts.json`, `scope.json`, `brand-check.json`, `new-test-hygiene.json` |
| Sanitized fetch/disposal capture | `deadline 120 node "$OUT/capture_boundary.mjs" "$OUT"` | 0; one attempt per scenario, expected cancellation counts, generic errors, zero captured logs | `boundary-capture.json`, `capture.exit` |

The A1 named assertion is `private PUT must set redirect: error before sending`:
the valid fake Response lets the base PUT finish, then options contain
`undefined` instead of `error`. Both query and fragment rejection assertions
also fail on base. The finalized regression was copied byte-for-byte into
`git worktree add --detach "$OUT/base-worktree" "$BASE"` and replayed there.

The focused legacy pattern selects exactly:

- `private Storage keeps existing PNG MIME, retries gzip by upsert, rejects public buckets and signs nested S3 keys`.
- `D14b S3 signed private URL uses separate storage credential and 60s expiry`.

The new 146 cases/subcases exercise all six signing/write entry points,
corrupt/missing/directory configs, invalid key types and regions, unsafe URLs,
301/302/307/308 policy rejection, HTTP status failures, transport/abort/timeout,
and awaited cancellation on success and failure. Cancellation rejection and
absent bodies are covered. Errors and captured logs are checked for synthetic
credentials, full endpoint/signed URLs and signed query markers. A separate
UTF-8 byte encoder and SigV4 implementation recompute canonical path/query and
signature with a fixed UTC clock, including nested anticheat and PNG keys,
IDN/port/path/bucket/credential encoding, default region and credential rereads.

An initial test-helper check mistook whitespace-only invalid values for a secret
marker in stack indentation. The helper now tracks meaningful input strings;
all invalid config/signing cases additionally require the exact generic error.
The initial trace is retained in `final-harness-whitespace.tap`. The initial
audit VM-array comparison failure is retained in `audit-vm-array.log`.

## Affected-run controls

The prescribed 1800-second invocation and a supplemental 3000-second invocation both expired. Their logs are retained; neither produced an overall summary. The latter completed the root/net, v2 and Pages groups (34 selected files), then expired in the other group.

The remaining 167 planned files are partitioned into disjoint sets of 90 and 77 and executed with the unmodified native selector module exported runTests/planRuns/loadSerial APIs. Each runner retains the native preloads, serial rules and group concurrency. The second runner uses an owned detached validation worktree containing the exact final source/test/report copies; source and regression SHA-256 values match the implementation checkout. This is a final-code validation copy, separate from the unmodified base control checkout.

Commands: deadline 1070 node "$OUT/owned-run.cjs" 1050 node "$OUT/run-completion.mjs" <owned-root> "$OUT" <a-or-b>. The selected arrays and completed earlier arrays are recorded in completion-a-files.json and completion-b-files.json.

Actual native completion summaries (no combined marker is synthesized):

```text
TEST_SELECT pass=261 fail=1 files=90 ms=970302
TEST_SELECT pass=0 fail=1 files=77 ms=971223
```

Disjoint planned coverage: 34 completed earlier + 90 + 77 = 201/201 planned files. Set equality: true. Native summary file counts describe planned inputs; interrupted groups did not complete all of those files. Interrupted: true.

The earlier completed groups record 332 pass, 4 fail and 2 skip; the four failures are one I1e /proc case and three Pages cases. Those counts are group observations, not an overall selector marker.

I1e smoke timeout cleans a real detached grandchild before returning reproduces ENOENT/scandir /proc on the pinned base (base-i1e.tap). It is base/env. Its inherited live timer required reaping the verified owned worker subtree after its last test. Ownership and cleanup proofs are retained in selector-worker-cleanup.json, selector-final-i1e-cleanup.json and owned-*.json.

The final Pages failures and base controls are recorded in test-select.log.summary.json, base-pages-head.tap, base-pages-rest.tap and base-failure-matches.json. Matching result: false. The isolated temporary-repository case passes on base with worktree isolation (base-pages-tempfixture.tap); its earlier failure is not counted as matching base failure evidence.

The shared Git core.worktree setting changed to another job during validation. Explicit --work-tree checks confirm only the allowed files changed. The OUT-only command adapter isolates this job without modifying owner configuration. Both selector plans select exactly the same 201/1474 files with full:false.

Invalid/partial controls are retained: test-select-attempt1.log (1800-second deadline); test-select-attempt2.log (OUT supervisor process-list probe error); test-select-attempt3.log (interrupted before the supplemental run); base-pages-adapter-initial.tap (invalid fixture initialization); base-pages-focused-guard-failure.tap (OUT supervisor error); and base-pages-focused.tap (900-second bound without assertion evidence). None is presented as a successful baseline proof. Verified owned orphan subtrees were reaped; the supervisor was corrected to tolerate transient process-list failures and relative test paths.
## Scope and limits

WRITE_SET is exactly `server/src/api/storage_s3.js`,
`server/test/nx259_s3_boundary.test.js`, and `docs/NX259_REPORT.md`.
`private_storage.js`, all existing tests, `CLAUDE.md` and `KNOWLEDGE.md` retain
their base hashes. The current changed-file `scanBrandText` API reports zero
hits for both JavaScript files; the same module raw brandHits API reports zero
hits in the Markdown prose. The new regression has zero findings under
the current E10 rules and spawns no child processes. Script hygiene passes 87/87, zero skips/TODO and zero unallowlisted findings
across 1763 tracked scripts (script-hygiene.tap). Final scope evidence is in
audit-final.log, scope.json and commit-files.txt.

No route, schema/table, wire/event/content key, entitlement, metric, census row,
world/renderer or asset changes are required. No diagnostic/GPU run or GPU
claim applies. No push, deployment, release, dependency install, production
configuration change, real endpoint access or bucket provisioning was performed.
All new fixtures are self-made synthetic JSON/bytes in owned temporary directories;
fake fetch, console and clock mocks are restored in `finally`.

These checks establish local signing, redirect policy, cleanup and error
boundaries. They do not establish live bucket configuration or provider capacity.
Cleanup errors are deliberately ignored after attempting cancellation, preserving
the completed write or original HTTP status and avoiding a new retry signal.


## NX259 (2026-11-12)

Check raw endpoint delimiters as well as parsed URL fields: empty query,
fragment and userinfo delimiters can disappear from URL component properties.
Keep error redaction around configuration parsing and signing as well as fetch.
Dispose of unused bodies without replacing the original HTTP diagnostic.

STATUS: NO-GO: affected selection did not complete before the hard job reserve; native summaries include interrupted groups
