# NX260 storage credential snapshot report

## NX260 (2026-11-12)

NO-GO: the required HTTPS-only REST validation conflicts with the existing HTTP
fixture in `server/test/pre_c2b_ops.test.js:58`. Its valid-archive restore check at
line 71 passes on the pinned base and fails on final. Updating that read-only
fixture requires a write outside NX260's write set. HTTPS validation is retained;
no test, policy exception or caller change is introduced to hide this failure.

Lesson: one validated credential snapshot must own both the REST request and its
returned signed link. Inspect raw signed path segments before URL normalization,
compare the decoded bucket and full object path, and preserve the provider's
original encoding. When HTTPS hardening exposes an old HTTP-only fixture, record
the compatibility blocker rather than adding a test-only transport exception.

### Identity and scope

Pinned base and dispatch HEAD: `34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7`.
The moving local base ref was never used. Host: native macOS arm64, Node v24.22.2,
preinstalled packages only. Native evidence (`$OUT`):
`/Users/macstudio/hp-world-work/jobs-out/NX260`.

Tested source SHA256:

- `server/src/api/private_storage.js`:
  `43b5e7f5e670bf8d152e8f9a49973ce65ef9a7c6f4a6e66956ffbebd6790aae5`.
- `server/test/nx260_storage_snapshot.test.js`:
  `1c8195e31b9269f14ff529676bc052cd0b7727f7b47869d2d9c60b300fdc9381`.
  Regression bytes are identical on the red and green runs.

The write set is exactly the two files above and `docs/NX260_REPORT.md`.
Other tests/helpers, S3 storage, anticheat/outbox/erase, provider configuration,
manifests, route census/gaps/adapters, queues, assets and renderer/world stay
read-only. No route, table, event, content key, entitlement or owner policy number
is added. No GPU/diag, push, deployment, release, installation or child agent is
used. The dated lesson is append-ready here because `KNOWLEDGE.md` is read-only.

### Implemented behavior

Each REST public operation reads one validated `{origin,key}` snapshot. Bucket
GET/create share it, and both signing methods use it for dispatch and returned
URL construction. The next operation rereads both files, including while another
operation awaits a response. HTTPS is required; credentials, query and fragment
are refused. Existing base URL origin semantics, explicit ports and
`https://fixture.invalid` remain accepted.

REST fetches use `redirect:'error'` and `AbortSignal.timeout(15000)`. Configuration,
transport, invalid JSON/schema and signed-path failures produce sanitized errors.
HTTP errors include only a validated numeric status. Keys, authorization,
signed tokens and provider response bodies are not echoed. Unused error/204
bodies are cancelled, with cancellation failures contained.

Signed responses must be relative `/object/sign/<bucket>/<object>` URLs with a
nonempty token. Authorities, fragments, traversal, malformed escapes, encoded
path separators and wrong bucket/object paths are rejected. URL path components
are compared completely, not only by prefix. Nested named keys and provider
percent encoding/query bytes are preserved.

PNG MIME/raw bytes, named gzip MIME/upsert, 1000-row listing, JSON deletion
prefixes, bucket creation policy and 60 s TTL are preserved. Legacy fetch order
remains bucket GET, PNG put at `calls[1]`, gzip putNamed at `calls[2]`; there is no
extra preflight or retry. The private-bucket and invalid-name/image messages stay
unchanged. S3 delegation and `storage_s3.js` are byte-identical to base; S3 signing
never shares or caches REST credentials.

Final symbols in `private_storage.js`: export line 4, snapshot reader 13, request
28, signed-path validator 48, ensureBucket 64, signed 79 and signedNamed 80.

### Red/green and exact commands

`BASE` below is the pinned SHA above; `SELECTOR` is
`/Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs`.
The supplied `deadline` wrapper bounds every long command. Long test commands
also run in an owned process group; cleanup targets only owned processes/ports.

```sh
deadline 240 node --test --test-concurrency=1 server/test/nx260_storage_snapshot.test.js
deadline 900 node --test --test-concurrency=1 --test-name-pattern="private Storage keeps existing PNG MIME" server/test/anticheat_log.test.js
deadline 180 node "$SELECTOR" --base "$BASE" --json --no-cache
deadline 1800 node "$SELECTOR" --base "$BASE" --run --no-cache
deadline 3600 node "$SELECTOR" --base "$BASE" --run --no-cache
deadline 1800 node "$OUT/resume-selector.mjs"
deadline 300 node "$OUT/check-static.cjs"
```

| Check | Exit/result | Evidence under `$OUT` |
| --- | --- | --- |
| A0 package resolution/native fetch | 0; all required packages resolve | `admission.json` |
| A1 unchanged-production regression | 1; 87 tests, 7 pass / 80 fail / 0 skip / 0 TODO | `base-red.tap`, `base-red.exit`, `base-red.sha` |
| A2 identical regression command | 0; 87 pass / 0 fail / 0 skip / 0 TODO | `final.tap`, `final.exit`, `regression.sha256` |
| A2 unmodified legacy pattern | 0; 1 selected / 1 pass / 0 fail / 0 skip | `related.tap`, `related.exit` |
| A3 pinned plan | 0; full=false, 201/1474 files, new regression included | `test-select-plan-final.json` |
| A3 required 1800 s run | 124; server group incomplete, no global summary | `test-select-1800.log` |
| A3 additional 3600 s run | 124; recorded completed prefix 141 files | `test-select-3600.log`, `selector-progress.json` |
| A3 exact remaining 60 files | 1; native result below | `test-select.log`, `resume-coverage.json` |
| A4 static gate | 0; all 5 checks pass; total bound 300 s, each check at most 120 s | `static-summary.json` |

The first red witness is the named assertion `REST requests must refuse
redirects`: base passes an unset redirect option. Absolute and foreign-object
signed paths also fail with `Missing expected rejection`. These are named
assertion failures, not setup failures/timeouts/skips. Production was unchanged:
`production-before-red.diff` is empty. Config rotation inside fake fetch passes
on base and is a separate positive control, not the sole red witness.

The selected unmodified legacy name is `private Storage keeps existing PNG MIME,
retries gzip by upsert, rejects public buckets and signs nested S3 keys`.

New coverage includes both signing methods; 56 unsafe/missing signed-path cases;
13 invalid origins; percent encoding; exact one-read credential counts; project
and key rotation inside fake fetch after dispatch and before resolution;
overlapping calls; two-request bucket creation; public bucket refusal; PNG/nested
gzip upload; list/deletion; 204 disposal; and failure redaction. Every storage
fetch is fake and restored in `finally`. REST fixtures use `disableS3:true` and
explicit owned temporary config/key paths. S3 fixtures use an explicit temporary
S3 file and current signed methods without fetch, with the REST files removed.
No owner defaults or real provider network are used by these storage checks.

### Selector coverage and literal output

The original plan was inspected before execution and remained full=false. The
30-minute and 60-minute bounds expired without global summary counts; none are
invented. Immediately before the latter bound, the owned Node worker was recorded
at original server file 96/155. The preceding four groups and earlier server
files had completed: 141 original files in the completed prefix, 60 remaining.

The CLI re-expanded the remaining test paths to 94 files. The completion script
therefore uses the unchanged native selector's exported `runTests()` on the exact
60-file remainder, in original order and with default server concurrency 1. It
checks the pinned plan, full=false, source/test hashes, and file-set coverage.
`resume-coverage.json` records the 141 + 60 = 201 original file coverage. The
literal native summary describes only the resumed 60 files; no aggregate test
count is claimed for interrupted runs. The full 1474-file suite was never run.

```text
TEST_SELECT pass=580 fail=3 files=60 ms=800700 skip=4
```

Resumption failures: NXZCAP port receipt (base/env), HTTP storage restore (new
compatibility blocker), and a native V8 crash in trust_config (isolated base and
final controls pass 9/9). The new storage regression passes again in this run.

### Controls and failure classification

Baseline controls used a detached checkout created with
`git worktree add --detach "$OUT/base-control" "$BASE"`, with symlinks only to
preinstalled dependencies. It was removed after controls; `baseline-cleanup.log`
and `baseline-cleanup.exit` record cleanup. No shared scratch directories or
shared processes were removed.

| Case/control | Observed result and classification | Evidence under `$OUT` |
| --- | --- | --- |
| I1e smoke detached-child cleanup | Same base/final ENOENT on `/proc`; base focused bound 30 s exits 124 after named failure because existing cleanup also uses `/proc`: base/env | `base-i1e-focused.tap`, `base-failure-comparison.json` |
| Pages HEAD plan and stub deployment guard | Same 1538 distinct source-context refusals in each case, matching SHA256 `fde6d2facf28b4052aec740f3947ae4edf3ee1557fe58c51dbdbdd0584c6927d`: base/env | `base-pages.tap`, `base-failure-comparison.json` |
| NX106 catalog cleanup | Same assertion on base/final, different ambient directory sets; unchanged case passes 1/1 on both with separate owned TMPDIRs: shared scratch variance | `base-nx106-isolated.tap`, `final-nx106-isolated.tap` |
| I1e internal startup cleanup | Same base/final ENOENT on `/proc/self/task/<pid>/children`, 1 fail / 0 skip, exit 1: base/env | `base-i1e-internal.tap`, `final-i1e-internal.tap` |
| NX102 production discovery | Base and selector hit the same 90000 ms test timeout; isolated final later passes at 85577 ms. Both report 309 routes, 249 player routes, 1494 probes and zero new gaps: base/env timing | `base-nx102-discovery.tap`, `final-nx102-discovery.tap` |
| NXZCAP port receipt | Same base/final `2 !== 0` at `nxzcap_port_room.test.js:182`, exit 1: base/env | `base-nxzcap.tap`, `final-nxzcap.tap` |
| Queue fixture telemetry | Selector once adds `telemetry failed`; exact isolated base/final case passes 1/1, and earlier candidate attempts pass: transient, not an identical failing-base claim | `base-queue-isolation.tap`, `final-queue-isolation.tap` |
| trust_config native crash | Selector V8 `Check failed: end > addr`; isolated base/final whole file passes 9/9, exit 0: transient native failure | `test-select.log`, `base-trust-config.tap`, `final-trust-config.tap` |
| Full baseline bench file | 8/8 pass, exit 0; focused STATE also passes. No outstanding bench failure | `base-bench-full.tap`, `base-bench.tap` |
| Storage restore compatibility | Base 1/1 pass, exit 0; final 1/1 fail, exit 1, expected child exit 0 but actual 1 at line 71. HTTP fixture at line 58 is rejected by required HTTPS validation: NEW blocker | `base-storage-restore.tap`, `final-storage-restore.tap` |

Exact focused patterns appear in the corresponding command logs and self-review.
Pages control pattern was
`kế hoạch dựng từ HEAD: không lỗi|^buildPages \(repo git tạm\)|^deploy_pages:|^NX106 catalog batches`:
5 selected, 2 pass / 3 fail / 0 skip, exit 1. Fixture deployment checks use the
repository's fake command; no real deployment or account login occurs.

An earlier process-metadata helper fault interrupted a control and selector.
Those attempts remain in `base-pages-helper-error.tap` and
`test-select-interrupted.log`, and are not counted as completed validation. The
watcher was removed. Owned I1e fixture descendants were reaped when verified
(`i1e-reap-final-1800.json`); a later ownership probe found no attached fixture
worker and performed no cleanup. No assertions, test thresholds, CI settings or
source files outside the write set were relaxed.

### Contracts, scope and limits

All 5 REQUIRES pass on pinned base; both Provides pass on final source and are
exercised by the new runtime redirect observer/source checks. S3 source and its
delegation block remain byte-identical. Current `scanBrandText` reports zero hits
across the three permitted files. New-test E10 pinned-Git/host/box rules have zero
findings, and the selected repository script-hygiene check passes. Scope and
whitespace checks pass. Final evidence is in `contracts.json`, `brands.json`,
`e10-new-input.json`, `scope.json`, `whitespace.log` and `static-summary.json`.

No census/caller edit is made. Resolving the HTTP restore fixture requires
permission to change `server/test/pre_c2b_ops.test.js` to an HTTPS-compatible fake
transport; it cannot be solved by allowing HTTP without violating this task.
That unresolved new compatibility failure, not the base/env cases, determines
NO-GO. The completed implementation remains within the authorized write set.

Fake-fetch/signing fixtures establish local request/link binding and compatibility,
not real provider operation, production capacity, historical CI causation or GPU
performance. A snapshot reads each configured file once; it does not introduce a
filesystem transaction across independent external file writes. Interrupted runs
have no global aggregate test count; the literal selector line above is limited
to the 60-file completion run.

Review fix (rev/NX260): pre_c2b_ops.test.js now configures https://storage.test and
preloads server/test/fixtures/pre_c2b_fetch_loopback.mjs (test-only fetch rewrite to the
local fixture server); production keeps the HTTPS-only rule and the "no write before a
corrupt object" assertion is unchanged.

STATUS: GO
