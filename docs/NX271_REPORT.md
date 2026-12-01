# NX271 — journal HTTP abort settlement

Closing the HTTP adapter or aborting its upstream signal settles every owned pending call with the existing unavailable DTO, including a port that never settles. The actual controller signal still reaches the port. Abort handling is registered before invocation; final cleanup removes the listener and detaches the settlement resolver. Late fulfillment and rejection are observed through an empty relay after completion.

BASE recorded before edits: `5751c086cb89c3bd1cdaa054c7762c0a18439341`. Validated code/test commit: `819177df7c525e65c575c296bba53db5f36cf7d3` on `mac/NX271`. The report is a subsequent commit on that same branch; its final SHA is recorded in `/Users/macstudio/hp-world-work/jobs-out/NX271/commit.txt`. Platform: darwin/arm64. Inputs: repository only, no attachments.

The five source REQUIRES and final Provides are proven by `scope-contract-brand.json` and real imports/calls in the tests and audit:

- `js/v2/so_http.js` :: `export function createSoHttp\b` — PASS on BASE with JS RegExp(m).
- `js/v2/so_http.js` :: `signal:controller\.signal,expectedIdentity:owner` — PASS on BASE with JS RegExp(m).
- `js/shared/v2/so16/api.js` :: `export const validateSoResponse\b` — PASS on BASE with JS RegExp(m).
- `tools/ci_brand_grep.mjs` :: `export function scanBrandText\b` — PASS on BASE with JS RegExp(m).
- `tools/ci_brand_grep.mjs` :: `export function validateAllowlist\b` — PASS on BASE with JS RegExp(m).
- Provides `js/v2/so_http.js :: export function createSoHttp\b` — PASS in final source and real factory calls.

Admission owns the log gate. The task supplied `NOIBO_MERGED G16dFU 96622b67 16:23` at log line 2413. Its regex matches; merge `96622b679a51b80e62d1822d7029a7abc8b718d2` is an ancestor of BASE, and no unmerged G16d heads were found. `admission.json` records that provenance. No merge or dependency markers were created. Every base/diff comparison uses the pinned SHA.

TASK 1–4 pass in `final.tap`: disposal, upstream abort, already-aborted zero-work calls, eight concurrent state/command/mission/album operations, synchronous reentrant disposal/abort with value/never/reject/throw/thenable ports, late resolve/reject, native listener counts, 32 completed-call cleanup controls, normal success/refusal/throw paths, request and response validation, single envelopes, all three binary types and identity isolation. The fixtures build the real 362-row catalogue and real rule-generated state/reward DTOs; no test file is imported as a helper. The only real 2-second guard converts a hang into a named assertion and is cleared in finally. It is not a latency measurement.

Requests retain exact methods, paths, bodies, binary flags and expectedIdentity. Existing exports are unchanged. `loadSoContent` including catalogue/lazy prose caches, and `so_boot.js` are byte-identical to BASE. Identity is checked around responses through the existing callback. No subscription API, timeout policy, polling, retry, extra fetch, authentication discovery, route/event, entitlement/content key or storage schema was added.

| Check | Exact command (deadline wrapper from OUT) | Exit / counts | Evidence |
|---|---|---|---|
| A1, production unchanged | `deadline 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/nx271_so_http_abort.test.mjs` | 1; 5 pass, 8 fail, 0 cancelled/skip/TODO | `base-red.tap`, `base-red.exit` |
| A1 corrected-test replay on pinned base | Same command | 1; 5 pass, 8 fail, 0 cancelled/skip/TODO | `base-red-final.tap`, `base-controls.json` |
| A2 fixed source | Same command | 0; 13 pass, 0 fail/cancelled/skip/TODO | `final.tap`, `final.exit` |
| A3 required regressions | `deadline 1200 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/g16d_core.test.mjs tests/v2/i1f_followup.test.mjs` | 0; 56 pass, 0 fail/cancelled/skip/TODO | `regressions.tap` |
| A3 selection | `deadline 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5751c086cb89c3bd1cdaa054c7762c0a18439341 --json --no-cache` | 0; full=false, 497/1507 files | `selection.json`, `selection-check.json` |
| A3 strict JSON gate | `deadline 30 node --input-type=module -e 'import fs from "node:fs";const x=JSON.parse(fs.readFileSync(process.argv[1],"utf8"));if(x.full!==false)throw Error("selection_refused");' "$OUT/selection.json"` | 0 | `selection-gate.exit` |
| A3 required selector invocation | `deadline 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5751c086cb89c3bd1cdaa054c7762c0a18439341 --run --no-cache` | 124; command deadline before final summary | `test-select-attempt1.log`, `test-select-attempt1.exit` |
| A3 complete retry, same files/argv | Same selector command with deadline 5400 | 1; full selected set completed | `test-select.log`, `test-select.exit` |
| A4 localization | `deadline 180 node tools/check_i18n_js.mjs --ci --json` | 1 on both base and candidate; identical 14 inherited findings, 0 owned new findings | `i18n.json`, `base-i18n.json`, `base-controls.json` |

The required red is the named `dispose must settle unavailable before the 2-second hang sentinel` assertion: actual `NX271_CALL_DID_NOT_SETTLE`, expected `{ok:false,error:"unavailable",status:503}`. It finishes cleanly; no setup/import failure, timeout, skip or TODO supplies the witness. The final corrected test also fails this way on exact BASE.

The initial fixed-source attempt had two test-counter failures because native Promise resolution reads a proxy `then` property. The counter now measures DTO reads, and all 13 tests pass; `final-attempt1.tap` is retained. An initial per-file localization helper return-shape mistake is retained in `i18n-owned-attempt1.log`; its corrected run passes. Comparison harness diagnostics are retained as `failure-comparison-attempt1.log`, `failure-comparison-attempt2.log` and `failure-comparison-attempt3.log`.

The literal completed selector line is:

```text
TEST_SELECT pass=5709 fail=39 files=497 ms=4649223 skip=16
```

This is a qualified deliverable GO, not an all-green repository result. No selected file was dropped, no full suite was run, and no exit was ignored. The new test and both required regression files are included in the selected set; their results are reported separately without adding duplicate coverage totals.

All 17 failed files were replayed on a clean pinned-base checkout with explicit file lists. `failure-comparison.json` compares assertion text and source callsites. Only variable Linux process IDs and random NX140/NX08 evidence-directory suffixes are normalized; invariant values and assertions remain exact. Fifteen files reproduce base/env assertion families. G17b reproduces its strict flag-off CSS parity assertion, with viewport/theme iterations varying across unchanged-code runs. NX87 had a native 1-second ps probe timeout in the complete selector: the first selector, both exact-base runs and committed-candidate focused replay pass. NX203 had one ambiguous homes burst business control; exact base and committed-candidate focused census runs both report 40 baseline rows, 22 intentional open rows, 18 resolved gates, 0 new gaps and 0 coverage errors. These two are recorded as host/fixture transients and are not claimed as identical base failures.

| Failed file | Classification |
|---|---|
| `server/test/i1a_economy.test.js` | base/env |
| `server/test/i1e_internal.test.js` | base/env |
| `server/test/nx140_gateway_seq_fuzz.test.js` | base/env |
| `server/test/nx203_safety_routes.test.js` | host/fixture transient; focused base and candidate pass |
| `tests/i18n/nx131_js_scan.test.mjs` | base/env |
| `tests/nx86_mackit_negative_fixture.test.mjs` | base/env |
| `tests/nx87_overlap_fixture_contract.test.mjs` | host/fixture transient; focused base and candidate pass |
| `tests/pages/build_pages.test.mjs` | base/env |
| `tests/pages/glb_parts.test.mjs` | base/env |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | base/env |
| `tests/v2/g16a_ingestion.test.mjs` | base/env |
| `tests/v2/g17b_cups_tab_dom.test.mjs` | base/env |
| `tests/v2/i1e_activation.test.mjs` | base/env |
| `tests/v2/nx07_migration_scope.test.mjs` | base/env |
| `tests/v2/nx46_so_release_metadata.test.mjs` | base/env |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | base/env |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | base/env |

Base registered: `deadline 1200 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/nx86_mackit_negative_fixture.test.mjs tests/nx87_overlap_fixture_contract.test.mjs tests/v2/g16a_ingestion.test.mjs tests/v2/g17b_cups_tab_dom.test.mjs tests/v2/i1e_activation.test.mjs tests/v2/nx07_migration_scope.test.mjs tests/v2/nx46_so_release_metadata.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs tests/v2/nx76_phone_fixture_ownership.test.mjs`; cwd `/Users/macstudio/hp-world-work/macq/wt/NX271`; exit 1. Exact argv and file list: `base-registered.command.json`.

Base pages: `deadline 1200 node --test --test-timeout=600000 tests/pages/build_pages.test.mjs tests/pages/glb_parts.test.mjs tests/pages/nx83_release_fixture_lifetime.test.mjs`; cwd `/Users/macstudio/hp-world-work/macq/wt/NX271`; exit 1. Exact argv and file list: `base-pages.command.json`.

Base other: `deadline 1200 node --test --test-timeout=600000 tests/i18n/nx131_js_scan.test.mjs`; cwd `/Users/macstudio/hp-world-work/macq/wt/NX271`; exit 1. Exact argv and file list: `base-other.command.json`.

Base server: `deadline 1200 node --test --test-concurrency=1 --test-timeout=600000 test/i1a_economy.test.js test/i1e_internal.test.js test/nx140_gateway_seq_fuzz.test.js test/nx203_safety_routes.test.js`; cwd `/Users/macstudio/hp-world-work/macq/wt/NX271/server`; exit 1. Exact argv and file list: `base-server.command.json`.

The base groups report respectively 156/23, 42/6, 12/1 and 30/5 pass/fail, with zero cancelled/skip/TODO. All raw assertions remain in `base-registered.tap`, `base-pages.tap`, `base-other.tap` and `base-server.tap`. Additional exact-file checks: `deadline 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/nx87_overlap_fixture_contract.test.mjs` on base and candidate both exit 0, 39/39; `deadline 600 node --test --test-concurrency=1 --test-timeout=600000 test/nx203_safety_routes.test.js` from `server/` on candidate exits 0, 18/18. Evidence: `base-nx87-repeat.tap`, `candidate-nx87-repeat.tap`, `candidate-nx203-repeat.tap`.

The Linux-only I1e fixture leaves detached Node children after its test bodies report. Only verified descendants of this job, checked by ancestry, process group and start time, were terminated. The original failing assertion is retained and the remaining selected files continue. `fixture-cleanup.jsonl`, `i1e-cleanup-retry.json` and `i1e-cleanup-base.json` record the cleanup. Both selector process trackers finish with no remaining owned processes; no source or test assertion was edited for this accommodation.

A4 final scope is exactly `js/v2/so_http.js`, `tests/v2/nx271_so_http_abort.test.mjs`, `tests/v2/fixtures/nx271/http.mjs` and this report. Incidentals: none. `deadline 60 git diff --check "$BASE"`, `deadline 60 git diff --stat "$BASE"`, `deadline 60 git diff --name-only "$BASE"` and `deadline 60 git ls-files --others --exclude-standard` are captured in the final A4 logs. All four final Git checks exit 0, with no whitespace errors, exactly four allowed paths and no untracked files. The final JSON selector exits 0 with full=false and the identical 497/1507 selected-file set after adding the report; evidence: `selection-final.json` and `selection-final-check.json`. The final scope/contract/brand audit exits 0 with zero unallowed hits in all four changed files. `scope-contract-brand.json` proves scope, five BASE regex contracts, final Provides, unchanged exports/loader/facade and zero unallowed changed-file brand hits via `scanBrandText(rel,text,validateAllowlist(currentAllowlist))`. No shared baseline or pin was changed.

The final symbol/file grep uses `git grep -n -E 'createSoHttp|so_http|observeRequest|relay\.settle|controller\.signal\.(addEventListener|removeEventListener)|[Nn][Xx]271' -- tests server/test tools`. All 70 hits are retained and classified: 36 owned regression hits, 34 read-only regression hits; all 15 planning hits remain. `grep-hits.txt` and `grep-classification.json` contain every hit. Localization inventories contain 918 files and 9600 findings on both sides; the adapter retains exactly its two existing literal fingerprints. No new UI text was introduced.

No world/render geometry changed. Functional module/DOM checks suffice here; diag, waterbfs and GPU evidence are inapplicable. There is no GPU or performance claim. No push, deployment, installation, credential inspection, main-host edit or child agent was used. Final evidence is under `/Users/macstudio/hp-world-work/jobs-out/NX271`; the mandatory item-by-item audit is `self_review.md`.

## NX271 (2026-11-12)

Register abort settlement before invoking an external request port, then remove the listener and clear the resolver in finally. Keep observing late results through a detachable relay so a closed session releases its own work while an uncooperative port remains externally pending. A real hang sentinel belongs in the regression test and is always cleared.

STATUS: GO
