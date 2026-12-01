# NX254 audit session report

Base: `34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7`. Branch: `mac/NX254`.
Native validation: macOS arm64, Node v24.22.2, 2026-11-12.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX254` (`OUT` below).
The implementation commit SHA is recorded in `OUT/commit.txt` after committing this report.

## Change

`createI18nAuditSession({modules={},maxModels=32}={})` owns translator signatures and a lexical-model LRU. Capacity is an integer in 1..1024. Keys contain the normalized relative filename and exact source string, including separate source revisions at one filename. `checkSource`, `stats` and idempotent `close` are the only session methods. Checking a closed session throws.

Models finish all binding/scope writes during analysis. The model record is frozen; private lexical collections and resolver closures are read-only after publication. Each check owns its checked bindings, findings, global-resolution memo and visited sets. Call-local model pins preserve binding identity when import or caller traversal evicts an owner from the session LRU. Pins expire at call return; the persistent LRU never exceeds capacity. Hits count both persistent and call-local model reuse; evictions count capacity removals from the persistent LRU. Stats are detached snapshots; closing clears retained models, signatures and the module-map reference.

Standalone `checkSource(source,{file,modules})` closes its temporary session in `finally`. `audit({root,sources})` uses one session and closes it in `finally`. Scanned source remains inert data. No translation, content, baseline, caller or census file changes.

The legacy APIs preserve an existing multi-script HTML quirk: all script checks use the first inline script. A private session-construction flag preserves those exact diagnostics. The new session API checks each distinct script with its exact source identity. `OUT/legacy-compat-red.tap` captures the added compatibility assertion failing before this boundary was restored; the green regression verifies both behaviors.

## Red and green controls

Commands run from the checkout, through the bounded `deadline` helper. Captured exit files record the child command status.

- Before production edits: `deadline 300 node tools/check_i18n.mjs`, exit 0. `OUT/before-audit.txt` contains the unchanged clean-audit output. `OUT/base-sha.txt` and `OUT/base-red-sha256.txt` preserve provenance.
- Regression first: `deadline 240 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/i18n/nx254_audit_session.test.mjs`, exit 1 on unchanged production. `OUT/base-red.tap`: named `NX254_CAPABILITY` assertion, 0 pass / 1 fail / 0 skip / 0 TODO. The final test is also run against an owned detached worktree at the pinned base: `OUT/base-red-final-test.tap`.
- The identical regression command after implementation writes `OUT/final.tap`: 12 pass / 0 fail / 0 skip / 0 TODO, exit 0.
- Required legacy command: `deadline 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/d5_brand.test.mjs tests/i18n/nx127_content.test.mjs tests/i18n/nx131_js_scan.test.mjs`. No name filter. `OUT/related.tap` records 37 pass / 1 inherited fail / 0 skip. All seven d5 and all eighteen nx127 cases pass. NX131 has twelve pass and one baseline ratchet failure.
- Exact-file base control: `deadline 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/i18n/nx131_js_scan.test.mjs`, exit 1, 12 pass / 1 fail / 0 skip. `OUT/base-nx131.tap` reproduces `actual js inventory is byte deterministic, complete per-owner, and covered by version:1 baseline` at the unchanged baseline comparison assertion. Full inventory byte comparison is recorded separately.
- After implementation, the real audit command exits 0; exact comparison against the before snapshot exits 0. Findings remain unchanged and ordered. `OUT/audit-compare.exit` and the final comparison provide the byte-level evidence.

The synthetic control checks 64 consumers sharing two translator modules. One session builds **66** models; independent sessions build **192**. All **256** findings match isolated `checkSource` results exactly, including order. A separate pinned-base control also compares those 256 findings byte for byte (`OUT/synthetic-compare.exit`, exit 0). Capacity 8 retains 8 models with 58 evictions. Separate LRU cases exceed eight distinct modules and verify recency, eviction and rebuild. Other controls cover stale source and imported source, two independent sessions, alias/import cycles, reordered callers, capacity 1 owner eviction, changing caller resolution, inline scripts, close, error recovery, and every unchanged `catalogueCases()` assertion. All 55 catalogue cases, including 41 rejection cases, match the pinned-base results exactly (`OUT/catalogue-compare.exit`, exit 0). The legacy multi-script HTML findings also match the base exactly (`OUT/legacy-html-compare.exit`, exit 0).

The first implementation-test attempt used incomplete text `const` as an exception fixture; the existing permissive lexer accepts that text. The fixture now supplies a non-string source, which exercises the existing TypeError boundary without changing the assertions. The failed attempt is retained in `OUT/implementation-attempt-1.tap`. A baseline test-copy setup error is retained in `OUT/base-red-final-test.setup-failure.tap`; the subsequent capability assertion is the accepted red control.

## Affected selection

At A3 the finished code and regression selected 46/1,474 files with `full === false`, using the pinned base and `--no-cache`. The required default command exited 124 at its 1,800-second bound while the pages group was active; no final `TEST_SELECT pass=...` line was emitted. `OUT/test-select.log` and `OUT/test-select.exit` preserve this incomplete required run. The new regression was also run explicitly and passed 12/12. No full suite was run.

Two earlier broader attempts included the draft report and selected 47 files, adding an asset-manifest test. Their interrupted/timeout traces remain in `OUT/test-select-report-draft-attempt.log` and `OUT/test-select-timeout-attempt.log`. The draft was moved to OUT so A3 preceded report generation, following the task order. Final report changes are covered by the A4 scope and changed-file brand checks.

A separate native diagnostic run adds `--test-timeout 120000` to bound individual tests. Its results are recorded separately in `OUT/test-select-bounded.log`; this is not presented as completion of the required default invocation. It exited 1 after accounting for all 46 selected files. This diagnostic does not replace the incomplete required invocation.

Literal diagnostic summary:

```text
TEST_SELECT pass=541 fail=20 files=46 ms=1418665 skip=10
```

The diagnostic new regression passed all 12 cases and repeated the 66 versus 192 model-build control. The seven failing files are retained in `OUT/test-select-summary.json`. The HEAD-plan pages case also fails on the pinned base (`OUT/base-pages-head.tap`, exit 1, exact pattern `^kế hoạch dựng từ HEAD:`). The diagnostic stub-auth guard and shared-temporary-catalog cleanup differences were not separately reproduced; no exact-match claim is made for them. The release guard test uses `stub_wrangler.mjs` with `--dry-run`, without an account or real deployment.

During validation, shared Git `core.worktree` configuration redirected ordinary Git calls to another job. Explicit worktree checks confirmed that the NX254 source had only the three authorized changes. No shared configuration was edited. `OUT/git-bin/git` pins `core.worktree` per invocation only for the two owned checkouts; disposable test repositories keep their original Git context. The selector plan is rechecked under that host isolation. Interrupted selector traces and the misleading scope check are retained; they are not accepted as completed selection evidence.

The unchanged I1e smoke cleanup test fails on this host because its process census reads Linux `/proc`. That error leaves its synthetic detached child alive and prevents the runner from exiting. `OUT/reap-i1e.mjs` cleans only fixture processes with the exact smoke marker and an owned-checkout working directory, after the failure is recorded or the fixture becomes orphaned. It also records and kills their observed descendants. The failure remains visible; assertions, timeouts, skips and test sources are unchanged. `OUT/owned-reaping.jsonl` records ownership and post-kill samples. One immediate sample showed an exiting process; the final PID check confirms it no longer exists, and no owned smoke/selector markers remain. The focused base control records the same `ENOENT ... scandir '/proc'` error.

## Base/env controls and comparison limits

Existing failures are documented separately from the deliverable verdict. The NO-GO above is for incomplete required A3 accounting, not for the base/env failures themselves.

| Existing file/control | Pinned-base evidence | Observation |
| --- | --- | --- |
| NX86 fixture | `base-nx86.tap`, exit 1, 2 pass / 4 fail | Darwin lacks Linux `prctl`. |
| I1e smoke cleanup, exact name pattern | `base-i1e-smoke.tap`, exit 1, 1 fail | `ENOENT` reading `/proc`; owned synthetic descendants were cleaned after failure. |
| NX07 migrations | `base-nx07.tap`, exit 1, 3 fail | Two Linux-supervisor refusals and the same 115,000 ms mutation timeout. The base links the same preinstalled packages; the earlier missing-package attempt is retained separately. |
| NX08 browser contract | `base-nx08-parity.tap`, exit 1, 4 fail | Same session-startup hook failure, code 1, before substantive browser cases. Independent catalogue assertions pass in the required regression and d5. |
| NX75 lifetime | `base-nx75.tap`, exit 1, 2 pass / 4 fail | Startup observation failure plus explicit Linux-supervisor requirements. |
| NX131 ratchet | `base-nx131.tap`, exit 1, 12 pass / 1 fail | Existing unpaired text at `js/lm/index.js:85`; complete final/base inventories are byte-identical. |
| NX87 mutation fixture | `base-nx87-mutations.tap`, exit 1, 24 pass / 9 fail | Supervisor-observation failures at unchanged harness line 70; parameter cases vary by run. Selected E15/G13 cases specifically showed a one-second `ps` sampling timeout. A six-call isolated base control completed without reproducing that exact timeout, so no exact parameter-specific reproduction is claimed. All 44 producer/consumer/fixture inputs match byte for byte (`base-nx87-ps-control.json`). The full-file base attempt also hit its 600-second bound. |

The focused I1e pattern was `^I1e smoke timeout cleans a real detached grandchild before returning# NX254 audit session report

Base: `34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7`. Branch: `mac/NX254`.
Native validation: macOS arm64, Node v24.22.2, 2026-11-12.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX254` (`OUT` below).
The implementation commit SHA is recorded in `OUT/commit.txt` after committing this report.

## Change

`createI18nAuditSession({modules={},maxModels=32}={})` owns translator signatures and a lexical-model LRU. Capacity is an integer in 1..1024. Keys contain the normalized relative filename and exact source string, including separate source revisions at one filename. `checkSource`, `stats` and idempotent `close` are the only session methods. Checking a closed session throws.

Models finish all binding/scope writes during analysis. The model record is frozen; private lexical collections and resolver closures are read-only after publication. Each check owns its checked bindings, findings, global-resolution memo and visited sets. Call-local model pins preserve binding identity when import or caller traversal evicts an owner from the session LRU. Pins expire at call return; the persistent LRU never exceeds capacity. Hits count both persistent and call-local model reuse; evictions count capacity removals from the persistent LRU. Stats are detached snapshots; closing clears retained models, signatures and the module-map reference.

Standalone `checkSource(source,{file,modules})` closes its temporary session in `finally`. `audit({root,sources})` uses one session and closes it in `finally`. Scanned source remains inert data. No translation, content, baseline, caller or census file changes.

The legacy APIs preserve an existing multi-script HTML quirk: all script checks use the first inline script. A private session-construction flag preserves those exact diagnostics. The new session API checks each distinct script with its exact source identity. `OUT/legacy-compat-red.tap` captures the added compatibility assertion failing before this boundary was restored; the green regression verifies both behaviors.

## Red and green controls

Commands run from the checkout, through the bounded `deadline` helper. Captured exit files record the child command status.

- Before production edits: `deadline 300 node tools/check_i18n.mjs`, exit 0. `OUT/before-audit.txt` contains the unchanged clean-audit output. `OUT/base-sha.txt` and `OUT/base-red-sha256.txt` preserve provenance.
- Regression first: `deadline 240 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/i18n/nx254_audit_session.test.mjs`, exit 1 on unchanged production. `OUT/base-red.tap`: named `NX254_CAPABILITY` assertion, 0 pass / 1 fail / 0 skip / 0 TODO. The final test is also run against an owned detached worktree at the pinned base: `OUT/base-red-final-test.tap`.
- The identical regression command after implementation writes `OUT/final.tap`: 12 pass / 0 fail / 0 skip / 0 TODO, exit 0.
- Required legacy command: `deadline 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/d5_brand.test.mjs tests/i18n/nx127_content.test.mjs tests/i18n/nx131_js_scan.test.mjs`. No name filter. `OUT/related.tap` records 37 pass / 1 inherited fail / 0 skip. All seven d5 and all eighteen nx127 cases pass. NX131 has twelve pass and one baseline ratchet failure.
- Exact-file base control: `deadline 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/i18n/nx131_js_scan.test.mjs`, exit 1, 12 pass / 1 fail / 0 skip. `OUT/base-nx131.tap` reproduces `actual js inventory is byte deterministic, complete per-owner, and covered by version:1 baseline` at the unchanged baseline comparison assertion. Full inventory byte comparison is recorded separately.
- After implementation, the real audit command exits 0; exact comparison against the before snapshot exits 0. Findings remain unchanged and ordered. `OUT/audit-compare.exit` and the final comparison provide the byte-level evidence.

The synthetic control checks 64 consumers sharing two translator modules. One session builds **66** models; independent sessions build **192**. All **256** findings match isolated `checkSource` results exactly, including order. A separate pinned-base control also compares those 256 findings byte for byte (`OUT/synthetic-compare.exit`, exit 0). Capacity 8 retains 8 models with 58 evictions. Separate LRU cases exceed eight distinct modules and verify recency, eviction and rebuild. Other controls cover stale source and imported source, two independent sessions, alias/import cycles, reordered callers, capacity 1 owner eviction, changing caller resolution, inline scripts, close, error recovery, and every unchanged `catalogueCases()` assertion. All 55 catalogue cases, including 41 rejection cases, match the pinned-base results exactly (`OUT/catalogue-compare.exit`, exit 0). The legacy multi-script HTML findings also match the base exactly (`OUT/legacy-html-compare.exit`, exit 0).

The first implementation-test attempt used incomplete text `const` as an exception fixture; the existing permissive lexer accepts that text. The fixture now supplies a non-string source, which exercises the existing TypeError boundary without changing the assertions. The failed attempt is retained in `OUT/implementation-attempt-1.tap`. A baseline test-copy setup error is retained in `OUT/base-red-final-test.setup-failure.tap`; the subsequent capability assertion is the accepted red control.

## Affected selection

At A3 the finished code and regression selected 46/1,474 files with `full === false`, using the pinned base and `--no-cache`. The required default command exited 124 at its 1,800-second bound while the pages group was active; no final `TEST_SELECT pass=...` line was emitted. `OUT/test-select.log` and `OUT/test-select.exit` preserve this incomplete required run. The new regression was also run explicitly and passed 12/12. No full suite was run.

Two earlier broader attempts included the draft report and selected 47 files, adding an asset-manifest test. Their interrupted/timeout traces remain in `OUT/test-select-report-draft-attempt.log` and `OUT/test-select-timeout-attempt.log`. The draft was moved to OUT so A3 preceded report generation, following the task order. Final report changes are covered by the A4 scope and changed-file brand checks.

A separate native diagnostic run adds `--test-timeout 120000` to bound individual tests. Its results are recorded separately in `OUT/test-select-bounded.log`; this is not presented as completion of the required default invocation. Its final summary is pending.

During validation, shared Git `core.worktree` configuration redirected ordinary Git calls to another job. Explicit worktree checks confirmed that the NX254 source had only the three authorized changes. No shared configuration was edited. `OUT/git-bin/git` pins `core.worktree` per invocation only for the two owned checkouts; disposable test repositories keep their original Git context. The selector plan is rechecked under that host isolation. Interrupted selector traces and the misleading scope check are retained; they are not accepted as completed selection evidence.

The unchanged I1e smoke cleanup test fails on this host because its process census reads Linux `/proc`. That error leaves its synthetic detached child alive and prevents the runner from exiting. `OUT/reap-i1e.mjs` cleans only fixture processes with the exact smoke marker and an owned-checkout working directory, after the failure is recorded or the fixture becomes orphaned. It also records and kills their observed descendants. The failure remains visible; assertions, timeouts, skips and test sources are unchanged. `OUT/owned-reaping.jsonl` records ownership and empty remaining-process lists. The focused base control records the same `ENOENT ... scandir '/proc'` error.

. The focused NX87 parent pattern was `^all 32 actual spec mutations fail their relevant original assertion and restore cleanly# NX254 audit session report

Base: `34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7`. Branch: `mac/NX254`.
Native validation: macOS arm64, Node v24.22.2, 2026-11-12.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX254` (`OUT` below).
The implementation commit SHA is recorded in `OUT/commit.txt` after committing this report.

## Change

`createI18nAuditSession({modules={},maxModels=32}={})` owns translator signatures and a lexical-model LRU. Capacity is an integer in 1..1024. Keys contain the normalized relative filename and exact source string, including separate source revisions at one filename. `checkSource`, `stats` and idempotent `close` are the only session methods. Checking a closed session throws.

Models finish all binding/scope writes during analysis. The model record is frozen; private lexical collections and resolver closures are read-only after publication. Each check owns its checked bindings, findings, global-resolution memo and visited sets. Call-local model pins preserve binding identity when import or caller traversal evicts an owner from the session LRU. Pins expire at call return; the persistent LRU never exceeds capacity. Hits count both persistent and call-local model reuse; evictions count capacity removals from the persistent LRU. Stats are detached snapshots; closing clears retained models, signatures and the module-map reference.

Standalone `checkSource(source,{file,modules})` closes its temporary session in `finally`. `audit({root,sources})` uses one session and closes it in `finally`. Scanned source remains inert data. No translation, content, baseline, caller or census file changes.

The legacy APIs preserve an existing multi-script HTML quirk: all script checks use the first inline script. A private session-construction flag preserves those exact diagnostics. The new session API checks each distinct script with its exact source identity. `OUT/legacy-compat-red.tap` captures the added compatibility assertion failing before this boundary was restored; the green regression verifies both behaviors.

## Red and green controls

Commands run from the checkout, through the bounded `deadline` helper. Captured exit files record the child command status.

- Before production edits: `deadline 300 node tools/check_i18n.mjs`, exit 0. `OUT/before-audit.txt` contains the unchanged clean-audit output. `OUT/base-sha.txt` and `OUT/base-red-sha256.txt` preserve provenance.
- Regression first: `deadline 240 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/i18n/nx254_audit_session.test.mjs`, exit 1 on unchanged production. `OUT/base-red.tap`: named `NX254_CAPABILITY` assertion, 0 pass / 1 fail / 0 skip / 0 TODO. The final test is also run against an owned detached worktree at the pinned base: `OUT/base-red-final-test.tap`.
- The identical regression command after implementation writes `OUT/final.tap`: 12 pass / 0 fail / 0 skip / 0 TODO, exit 0.
- Required legacy command: `deadline 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/d5_brand.test.mjs tests/i18n/nx127_content.test.mjs tests/i18n/nx131_js_scan.test.mjs`. No name filter. `OUT/related.tap` records 37 pass / 1 inherited fail / 0 skip. All seven d5 and all eighteen nx127 cases pass. NX131 has twelve pass and one baseline ratchet failure.
- Exact-file base control: `deadline 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/i18n/nx131_js_scan.test.mjs`, exit 1, 12 pass / 1 fail / 0 skip. `OUT/base-nx131.tap` reproduces `actual js inventory is byte deterministic, complete per-owner, and covered by version:1 baseline` at the unchanged baseline comparison assertion. Full inventory byte comparison is recorded separately.
- After implementation, the real audit command exits 0; exact comparison against the before snapshot exits 0. Findings remain unchanged and ordered. `OUT/audit-compare.exit` and the final comparison provide the byte-level evidence.

The synthetic control checks 64 consumers sharing two translator modules. One session builds **66** models; independent sessions build **192**. All **256** findings match isolated `checkSource` results exactly, including order. A separate pinned-base control also compares those 256 findings byte for byte (`OUT/synthetic-compare.exit`, exit 0). Capacity 8 retains 8 models with 58 evictions. Separate LRU cases exceed eight distinct modules and verify recency, eviction and rebuild. Other controls cover stale source and imported source, two independent sessions, alias/import cycles, reordered callers, capacity 1 owner eviction, changing caller resolution, inline scripts, close, error recovery, and every unchanged `catalogueCases()` assertion. All 55 catalogue cases, including 41 rejection cases, match the pinned-base results exactly (`OUT/catalogue-compare.exit`, exit 0). The legacy multi-script HTML findings also match the base exactly (`OUT/legacy-html-compare.exit`, exit 0).

The first implementation-test attempt used incomplete text `const` as an exception fixture; the existing permissive lexer accepts that text. The fixture now supplies a non-string source, which exercises the existing TypeError boundary without changing the assertions. The failed attempt is retained in `OUT/implementation-attempt-1.tap`. A baseline test-copy setup error is retained in `OUT/base-red-final-test.setup-failure.tap`; the subsequent capability assertion is the accepted red control.

## Affected selection

At A3 the finished code and regression selected 46/1,474 files with `full === false`, using the pinned base and `--no-cache`. The required default command exited 124 at its 1,800-second bound while the pages group was active; no final `TEST_SELECT pass=...` line was emitted. `OUT/test-select.log` and `OUT/test-select.exit` preserve this incomplete required run. The new regression was also run explicitly and passed 12/12. No full suite was run.

Two earlier broader attempts included the draft report and selected 47 files, adding an asset-manifest test. Their interrupted/timeout traces remain in `OUT/test-select-report-draft-attempt.log` and `OUT/test-select-timeout-attempt.log`. The draft was moved to OUT so A3 preceded report generation, following the task order. Final report changes are covered by the A4 scope and changed-file brand checks.

A separate native diagnostic run adds `--test-timeout 120000` to bound individual tests. Its results are recorded separately in `OUT/test-select-bounded.log`; this is not presented as completion of the required default invocation. Its final summary is pending.

During validation, shared Git `core.worktree` configuration redirected ordinary Git calls to another job. Explicit worktree checks confirmed that the NX254 source had only the three authorized changes. No shared configuration was edited. `OUT/git-bin/git` pins `core.worktree` per invocation only for the two owned checkouts; disposable test repositories keep their original Git context. The selector plan is rechecked under that host isolation. Interrupted selector traces and the misleading scope check are retained; they are not accepted as completed selection evidence.

The unchanged I1e smoke cleanup test fails on this host because its process census reads Linux `/proc`. That error leaves its synthetic detached child alive and prevents the runner from exiting. `OUT/reap-i1e.mjs` cleans only fixture processes with the exact smoke marker and an owned-checkout working directory, after the failure is recorded or the fixture becomes orphaned. It also records and kills their observed descendants. The failure remains visible; assertions, timeouts, skips and test sources are unchanged. `OUT/owned-reaping.jsonl` records ownership and empty remaining-process lists. The focused base control records the same `ENOENT ... scandir '/proc'` error.

; its 32 permission subtests ran unchanged. No assertions, test files, thresholds, skips or CI configuration were relaxed.

## Observations and limits

`/usr/bin/time -l` observations, without an absolute speed claim or timing threshold:

| Command | Before wall seconds | After wall seconds | Before peak RSS bytes | After peak RSS bytes |
| --- | ---: | ---: | ---: | ---: |
| Real audit | 5.99 | 8.80 | 1035567104 | 992935936 |
| Unmodified d5 file | 7.67 | 12.09 | 693714944 | 1122680832 |

Logs: `OUT/before-audit.time`, `OUT/after-audit.time`, `OUT/before-d5.time`, `OUT/after-d5.time`. The d5 wrapper includes the test runner and its child; these are command-level RSS observations. Host scheduling, concurrent validation, instrumentation and process layout affect these numbers. The integer model counts and retained-model bound are the performance gate. Capacity bounds model count rather than total source bytes; a check may transiently pin more than the persistent capacity to preserve identity.

The synthetic corpus does not establish the cause of historical CI signals, production capacity or GPU performance. No renderer/world changes require a diagnostic or GPU run. No push, deploy, release, install, paid API call or child agent was used. The external dependency-log gate remains trusted; this host did not read or fabricate its markers.

## Contracts and scope

Base REQUIRES checks pass for `checkSource`, `audit`, the d5 `audit()` consumer and `catalogueCases`; see `OUT/requires-base.json`. All three Provides regexes and their API behaviors pass. Changed-file scanning through the current `scanBrandText` API has zero hits. E10 and script hygiene pass all 90 checks, with zero skips and no new findings. Final scope, report-copy, commit and self-review evidence is recorded in OUT. The final self-review explicitly leaves A3 completion FAIL and records this NO-GO; the completed feature gates pass. Only `tools/check_i18n.mjs`, `tests/i18n/nx254_audit_session.test.mjs` and this report may be committed.

## NX254 (2026-11-12)

Reuse immutable lexical models only within an explicit audit lifetime. A cache key needs both normalized filename and exact source. Binding identity must remain stable throughout one resolution walk even if the persistent LRU evicts a model. Keep caller-resolution memos, visited sets and checked catalogues local to each check; counter controls provide a scheduling-independent proof of reuse. Preserve real audit findings before optimization and compare the result byte for byte afterward.

STATUS: NO-GO: required native affected-selector run timed out after 1800 seconds without its final TEST_SELECT summary
