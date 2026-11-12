# NX267 — Fleet acknowledged-purchase read recovery

Fleet acknowledged-purchase recovery passes all 22 mounted regressions. Overall NO-GO: required A4 localization command exits 1 on the pinned base in files outside WRITE_SET.

Pinned base and pre-edit HEAD: `5013c60c029de58926e0dfeca14b17b6d8cbb3dd`. Planning SHA supplied by dispatch: `eec0c7e31f3e9e9b6665557da8b978e5d43e251d`.
Branch: `mac/NX267`. Implementation commit: `9956ee3c35e2c995ea8dd425b515b05b25eb72b4`. Fleet source blob: `03316027c0f9fad08a43a62ddd6c9e164cd3b89c`.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX267/`. Inputs: repository only; no attachments.

## NX267 (2026-11-12)

Treat acknowledgement as the end of mutation recovery. Retire the saved intent before the authoritative GET, keep a separate in-memory awaiting-read flag, and let ErrorChip retry the read. A failed read must never reconstruct the completed intent with a new requestId. Keep mutation controls disabled until authoritative state arrives.

The change preserves the GDD §5.3 / §16 purchase and single-wallet purpose. A successful embedded state publishes immediately. Network uncertainty retains the original pending body and requestId for explicit replay. Definitive refusals keep the existing retirement and explicit retry behavior.

## TASK and mounted behavior

| Item | Result and evidence |
| --- | --- |
| 1. Separate acknowledgement from unresolved mutation | PASS. `pending` retires before the GET. Read failures bind the existing ErrorChip to `refresh`; no second `api.transact`. `base-red.tap`, `final.tap`. |
| 2. Block stale mutation controls and recover repeated reads | PASS. Shared button/on guards and assign selects include `awaitingRead`; refresh remains available. Read retries serialize, stay retryable, and restore controls on success. Embedded state avoids an extra GET. `final.tap`. |
| 3. Preserve uncertainty, refusals, saved recovery and lifetimes | PASS. Exact bodies and original requestId survive network/503 uncertainty and reopen. 409/501 refusals retain existing behavior. Late results and retained handlers cannot act after unmount or account change. `final.tap`, `regressions.tap`. |
| 4. Actual mounted app, G14 and controlled API ports | PASS. The new test imports the shipped mount, G14 DOM support and real G20 store/wallet/G9 authority; only API promises and account identity are controlled. No timed sleeps, browser, external input, environment skips or test-file helper imports. `final.tap`, E10 results in `regressions.tap`. |

The 22 cases cover buy, licence, level upgrade, tier upgrade, driver hire and collect; repeated read rejection/success; controls and duplicate clicks; embedded state; lost committed reply and exact replay; saved pending recovery; definitive refusal; unmount/account change in mutation/read/read-retry phases; reopen; and a later explicit purchase with a fresh requestId. The decisive buy also asserts one actual wallet entry and one additional vehicle.

## A1 and A2

The test and minimal fixture were written before production edits. `production-before-red.txt` is an empty production diff. Both runs use:

`deadline 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/nx267_fleet_ack_read.test.mjs`

- A1: exit 1; 22 tests; 12 pass / 10 fail / 0 skip / 0 TODO. Required behavioral red: after `{ok:true,data:{}}`, rejected GET, and real ErrorChip retry, actual transact count is 2 versus expected 1. It reaches the actual mounted buy handler; no setup/import/timeout/skip/TODO witness.
- A2: exit 0; 22 tests; 22 pass / 0 fail / 0 skip / 0 TODO. Same test files and command. Read retry leaves exactly the original request body as the sole posted body, then authoritative state re-enables a later explicit purchase.

## A3 — regressions and selected execution

`deadline 1200 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/g9_phone.test.mjs tests/v2/i1d_apps.test.mjs tests/v2/i1d_swap.test.mjs tests/v2/nx08_phone_contract.test.mjs tests/e10_hermetic_census.test.mjs`

Exit 1; 35 tests; 32 pass / 3 fail / 0 skip / 0 TODO. G9, I1d apps, I1d swap and E10 pass. The three NX08 child-launch cases fail in the Linux-only `/proc` helper; exact-file clean-base comparison is retained.

`deadline 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5013c60c029de58926e0dfeca14b17b6d8cbb3dd --json --no-cache`

Exit 0. `selection.json` is valid JSON with full=false, 359/1506 files selected. `selection-guard.txt` and `selection-repeat-guard.txt` exit 0. The initial combined stdout/stderr capture was retained as `selection-combined.log` and replaced by stdout-only JSON before execution.

`deadline 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5013c60c029de58926e0dfeca14b17b6d8cbb3dd --run --no-cache`

First attempt: exit 124; `selector-run.log`. It reached the server group and exceeded the 1800-second bound. `selector-ownership.json` records zero remaining owned processes. The 3600-second repeat was rescheduled before its deadline; exit 124, with the explicit reason in `selector-reschedule.json`. The final complete run uses a 5400-second bound; exit 1, `selector-final.log`. All selected files remain in that run. Passing files shared with the explicit regression batch are counted once for file coverage.

Literal completed selector line: `TEST_SELECT pass=3308 fail=32 files=359 ms=4267560 skip=16`.

Selected failures and clean-base comparisons:

| File | Base exit | Base counts | Classification |
| --- | ---: | --- | --- |
| `server/test/chat_gate.test.js` | 0 | 9 tests; 9 pass / 0 fail / 0 skip / 0 TODO | final rerun pass; combined-run worker failure retained; complete isolated base and final file runs both pass |
| `server/test/i1a_economy.test.js` | 1 | 1 tests; 0 pass / 1 fail / 0 skip / 0 TODO | base/env; hard-coded /work scratch directory is unavailable on this host |
| `server/test/i1e_internal.test.js` | 1 | 1 tests; 0 pass / 1 fail / 0 skip / 0 TODO | base/env; Linux /proc child-process census is unavailable |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 1 | 3 tests; 0 pass / 3 fail / 0 skip / 0 TODO | base/env; same resource-ceiling failures on the native arm64 host |
| `server/test/nx170_actor_gate.test.js` | 0 | 8 tests; 8 pass / 0 fail / 0 skip / 0 TODO | final rerun pass; combined-run worker failure retained; complete isolated base and final file runs both pass |
| `tests/i18n/nx131_js_scan.test.mjs` | 1 | 1 tests; 0 pass / 1 fail / 0 skip / 0 TODO | base/env; unchanged shared localization ratchet debt |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 1 | 4 tests; 0 pass / 4 fail / 0 skip / 0 TODO | base/env; unchanged native supervisor fixture failure |
| `tests/pages/build_pages.test.mjs` | 1 | 2 tests; 0 pass / 2 fail / 0 skip / 0 TODO | base/env; unchanged page-plan assertions fail on the pinned base |
| `tests/pages/glb_parts.test.mjs` | 1 | 1 tests; 0 pass / 1 fail / 0 skip / 0 TODO | base/env; unchanged page-plan assertions fail on the pinned base |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 1 | 3 tests; 0 pass / 3 fail / 0 skip / 0 TODO | base/env; Linux process ownership fixture requires /proc or Linux subreaper support |
| `tests/v2/fixtures/nxjc/rendered.test.mjs` | 1 | 2 tests; 0 pass / 2 fail / 0 skip / 0 TODO | base/env; required production browser measurement fixture is absent |
| `tests/v2/g16a_ingestion.test.mjs` | 1 | 1 tests; 0 pass / 1 fail / 0 skip / 0 TODO | base/env; unchanged generated content/v2/so16/art.json differs from the strict producer output |
| `tests/v2/i1e_activation.test.mjs` | 1 | 1 tests; 0 pass / 1 fail / 0 skip / 0 TODO | base/env; Linux process ownership fixture requires /proc or Linux subreaper support |
| `tests/v2/nx07_migration_scope.test.mjs` | 1 | 2 tests; 0 pass / 2 fail / 0 skip / 0 TODO | base/env; Linux process ownership fixture requires /proc or Linux subreaper support |
| `tests/v2/nx08_phone_contract.test.mjs` | 1 | 3 tests; 0 pass / 3 fail / 0 skip / 0 TODO | base/env; Linux process ownership fixture requires /proc or Linux subreaper support |
| `tests/v2/nx46_so_release_metadata.test.mjs` | 1 | 1 tests; 0 pass / 1 fail / 0 skip / 0 TODO | base/env; unchanged generated content/v2/so16/art.json differs from the strict producer output |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 1 | 4 tests; 0 pass / 4 fail / 0 skip / 0 TODO | base/env; Linux process ownership fixture requires /proc or Linux subreaper support |

All base commands are bounded exact-file controls targeting the already failing names recorded in `base-results.json`, individual `base-*.tap.command.json` records and `commands.jsonl`. `base-clean.txt` proves HEAD and the worktree were exactly the pinned base, with the new files temporarily removed from both tree and index. The three owned files were saved outside the checkout and restored byte for byte in finally; `base-restored.txt` records the restored scope.

## A4 — scope, localization, contracts and brands

`deadline 180 node tools/check_i18n_js.mjs --ci --json`

FAIL: final exit 1; clean-base exit 1. Final and base each have 14/14 ratchet findings in `js/lm/index.js` and `js/phone/house.js`. The required exit-zero gate remains unmet. These files and the shared baseline are outside WRITE_SET. `base-comparison.json`, `i18n.json`, `base-i18n.json`.
Fleet localization fingerprints are unchanged: 29 before and 29 after; 0 additions, 0 removals. No new UI copy or storage schema was added. `i18n-delta.json`; baseline blob equality is in `audit.json`.

The scope commands are recorded with exits in their command JSON records:

- `deadline 60 git diff --check 5013c60c029de58926e0dfeca14b17b6d8cbb3dd` — exit 0; `final-diff-check.txt`.
- `deadline 60 git diff --stat 5013c60c029de58926e0dfeca14b17b6d8cbb3dd` — exit 0; `final-diff-stat.txt`.
- `deadline 60 git diff --name-only 5013c60c029de58926e0dfeca14b17b6d8cbb3dd` — exit 0; `final-diff-names.txt`.
- `deadline 60 git ls-files --others --exclude-standard` — exit 0; `final-untracked.txt`.

Allowed changes are exactly `js/phone/fleet.js`, `tests/v2/nx267_fleet_ack_read.test.mjs`, `tests/v2/fixtures/nx267/fleet.mjs` and this report. Incidentals: none. No census row or pin was refreshed.

All 41 audited read-only files match the pinned base blobs. The 39 dispatch planning hits and 79 live grep hits are retained individually and classified in `audit.json`; the raw live grep is `references.txt`. Every non-owned hit is read-only regression.

`deadline 60 git grep -n -E 'fleet[.]js|validateFleetIntent|pendingByAccount|hp3d[.]fleet[.]pending|retry-pending|reloadAfter|awaitingRead' -- tests server/test tools` — exit 0.

Requires at the pinned base, evaluated with JS RegExp in multiline mode:

| File | Pattern | Result |
| --- | --- | --- |
| `js/phone/fleet.js` | `export function mount\b` | PASS |
| `js/phone/fleet.js` | `if\(!state\)await reloadAfter\(\)` | PASS |
| `js/v2/phone/lifecycle.js` | `export function mountI1Phone\b` | PASS |
| `js/shared/v2/fleet.js` | `export const validateFleetIntent\b` | PASS |
| `tools/ci_brand_grep.mjs` | `export function scanBrandText\b` | PASS |
| `tools/ci_brand_grep.mjs` | `export function validateAllowlist\b` | PASS |
| Final `js/phone/fleet.js` | `export function mount\b` | PASS Provides |

The nx08 mutation anchors `title: {vi: 'Đội xe', en: 'Fleet'}` and `title:t('title')` remain byte-identical. Existing exports and synchronous disposer/ready behavior are preserved.

Admission log evidence was supplied by dispatch: G9r merge df17f2df at 18:44, log line 2558; I1dFUFU merge 4f1dcab9 at 12:48, log line 3305. Pinned-history and ancestry checks confirm both merges; no local unmerged G9r/I1d follow-up branches were found. Admission logs remain owned by the runner; no marker was created or rewritten.

The supplied G9r marker matches `^NOIBO_MERGED G9r[cFUB0-9]*\s`; the supplied I1dFUFU marker matches `^NOIBO_MERGED I1d[cFUB0-9]*\s`. Both admission regex checks pass on the dispatcher excerpts.

Fleet has zero source-context errors in both versions; `source-context-delta.json`. Page-plan refusal details reproduced on the base belong to unchanged source files.

The bounded changed-file brand audit calls `scanBrandText(rel,text,validateAllowlist(currentAllowlist))`, which uses brandHits. All changed files, including the report, have zero unallowed hits. `audit.log` and `audit.json` retain results and unchanged file hashes.

## Limits and final review

The change is functional DOM/module work. It changes no server idempotency, transport/vehicle authority, content key, route, event, entitlement, world geometry, camera or budget. World diagnostics and GPU/performance evidence are inapplicable. Existing browser regressions used one CPU-only native Chromium owner through the committed bridge; client connections reuse that owner. Ownership and shutdown evidence is retained in browser and selector ownership JSON files.

The final checklist is external `self_review.md`, with each TASK/A1–A4 item, command, exit and evidence path. Status follows the explicit A4 exit-zero requirement. Selected failures reproduced on the base are classified as base/env under the host rule.

STATUS: NO-GO: required A4 localization command exits 1 on the pinned base in files outside WRITE_SET
