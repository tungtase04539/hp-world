# NYFcFU — saved solo catalog reconciliation

Date: 2026-11-12. Branch: `mac/NYFcFU`. Pinned base: `7a8596361009f91e8a213b79bd897ef77985144b`. Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NYFcFU` (`OUT` below).

## Change

`js/v2/solo/shop4.js` now reconciles the cloned saved state inside `read()`. It finds catalog IDs absent as own keys in the saved lot map and initializes only those rows through the existing `createOwnershipState` factory. New rows receive the same available-lot defaults as a fresh save. The existing transaction boundary persists them on successful state/command paths.

Saved rows retain their ownership and all other fields. Generated carts, shifts, account metadata, saved rules, wallet records and command receipts remain intact. A removed catalog lot remains in the saved map and is reported through the existing `places` response when owned, or `available` when vacant. The current `catalog` still describes the current composed tables. Repeated reads and a persisted reload produce identical saved bytes and zero extra storage writes when time is held fixed.

Only the permitted production file, new regression file and this report change. The existing NX154 test, other G8 adapters, I1 integration, catalog/content, shared rules, packages and lockfiles retain their base bytes.

## Regression and base comparison

`tests/v2/nyfcfu_saved_state.test.mjs` uses the required historical pre-overlay loader from `8db5bb98801a6ac7d067bc9efbf7c885d53b531c`, with SHA-256 `3f38cb72539caf468c83b9e8423742299d9677c3d224bb495f16dc4f553c69cc`. Missing history fails explicitly through `gitHas`; there is no fixture skip or fallback. This historical loader is a fixture, distinct from the pinned job base.

The fixture uses the production local SoloStore, wallet and shop adapter, actual old/current content loaders, an owned stall and generated cart, genuine command receipts, and 500000 units of declared fixture funding. Its fixed clock isolates catalog admission from elapsed gameplay. Serialized comparisons cover every pre-existing shop-state field and every other store row. The six cases cover admission of all 120 core fronts; owned/runtime/unknown-field preservation and old receipt replay; no-write idempotence and reload; owned/vacant catalog removals; saved ownership winning over changed catalog metadata plus missing stalls/unrelated fronts; command-before-polling claim/replay; and rejected-command rollback.

| Focused run (both files, including existing NX154 integration) | Pass | Fail | Skip/TODO | Exit |
| --- | ---: | ---: | ---: | ---: |
| Untouched pinned production, new regression first | 17 | 7 | 0/0 | 1 |
| Final production | 24 | 0 | 0/0 | 0 |

All six new tests failed on the base for missing admission: five observed `0 !== 120`, and the direct front command returned `unavailable`. The existing pre-overlay NX154 test also observed `0 !== 120`. After the change, all six and the existing test pass directly and inside the selected run. Actual normal I1 saved-session evidence records 120 available core fronts, preserved wallet/receipts/replays, and a successful front claim. See `base-red.tap`, `final.tap`, `base-selected-evidence.json`, and `final-selected-evidence.json`.

Focused command, with `OUT` and the appropriate evidence tag:

```sh
timeout 180s node --test --test-reporter=tap --test-concurrency=1 tests/v2/nyfcfu_saved_state.test.mjs tests/v2/nx154_front_catalog.test.mjs
```

## Selected suites

The selector chose the same 441 of 1409 files on the base and final source, with `full=false`. This includes the shop4, NX154, G8 solo and I1 solo suites. The full repository suite was never run.

The base production file matched the pinned SHA and had an empty diff throughout baseline testing. The first 1800-second selector command completed 367 selected files and timed out while starting `server/test/nx90_claim_relationship.test.js`. A separate 900-second command executed that file and all 73 remaining selected server files: 679 pass, 1 fail, 3 skip. Thus all 441 selected files were executed on the base across bounded runs. Three exact failed server files were then rerun to retain complete diagnostics: 14 pass, 3 fail. `baseline-coverage.json`, `base-selected.log`, `base-remainder-files.json`, `base-remainder.log`, and `base-extra.log` retain this evidence; no aggregate base TEST_SELECT line is invented for the interrupted command.

Base selector command:

```sh
timeout -k 10s 1800s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --files js/v2/solo/shop4.js,tests/v2/nyfcfu_saved_state.test.mjs --run --no-cache
```

Required final selector command (all selected files, one run):

```sh
timeout -k 10s 3000s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 7a8596361009f91e8a213b79bd897ef77985144b --run --no-cache
```

Literal final line:

```text
TEST_SELECT pass=4670 fail=39 files=441 ms=2084424 skip=16
```

New failing names versus all recorded pinned-base observations: **0**. The 7 required saved-state failures are resolved. `test-comparison.json` and `tests-by-name.tsv` retain the complete name comparison. The extra selected failure names were checked with the production file temporarily restored to the pinned bytes. 6 bounded exact-file run(s) retained all assertions; the final production bytes were restored and verified. See `new-name-base-comparisons.json` and `base-followup-*.log`.

Three known post-assertion hangs were bounded at 180 seconds per owned test-file process in both base and final runs: `tests/v2/i1e_activation.test.mjs`, `tests/pages/build_pages.test.mjs`, and `tests/pages/nx83_release_fixture_lifetime.test.mjs`. Their failures/timeouts remain in the results. The watchdog used descendant ownership and process start identities, and cleanup recorded zero remaining owned test processes. Logs: `*-watchdog.log`, `*-file-timeouts.jsonl`, and `final-selected-cleanup.json`.

## Inherited selected failures

`base/env` below means the same diagnostic was reproduced on pinned production after normalizing numeric `/proc` PIDs, numeric loopback HTTP ports, the NX08 fixture scratch suffix, and Node internal child-process close stack frames. Raw outputs are retained. The G17bF parent row aggregates individually base-reproduced viewport failures; Node emits no separate parent error body. `base/variable` means the failing name was observed on the pinned base, while its full diagnostic varied; no byte-identical diagnostic claim is made for those 3 rows. The cups viewport and NX140 gateway cases can vary between runs. These classifications are separate from the new saved-state checks, which all pass without skips.

| Classification | Selected file | Failed test name |
| --- | --- | --- |
| base/env | `server/test/i1a_economy.test.js` | I1a durable reopen across VN midnight preserves fleet remainder, accrual identity and collection replay |
| base/env | `server/test/i1e_internal.test.js` | I1e rejected options and startup timeout leave no generated fixture or child |
| base/env | `server/test/nx140_gateway_seq_fuzz.test.js` | NX140 observes an asynchronous handler rejection |
| base/variable | `server/test/nx140_gateway_seq_fuzz.test.js` | NX140 seeded valid sequences preserve policies, canary and cleaned memory |
| base/env | `server/test/nx91_lifecycle.test.js` | NX91 normal enabled directory discovery links the real eat provider before serving requests |
| base/env | `tests/e10_hermetic_census.test.mjs` | E10 every pinned Git, host or box input declares its environment contract |
| base/env | `tests/i18n/nx131_js_scan.test.mjs` | actual js inventory is byte deterministic, complete per-owner, and covered by version:1 baseline |
| base/env | `tests/nx86_mackit_negative_fixture.test.mjs` | NX86 actual original consumer passes inside a three-slot outer environment |
| base/env | `tests/nx86_mackit_negative_fixture.test.mjs` | NX86 supervisor reaps detached descendants and removes owned fixtures on abort |
| base/env | `tests/nx86_mackit_negative_fixture.test.mjs` | NX86 supervisor reaps detached descendants and removes owned fixtures on deadline |
| base/env | `tests/nx86_mackit_negative_fixture.test.mjs` | NX86 supervisor reaps detached descendants and removes owned fixtures on failure |
| base/env | `tests/nx87_overlap_fixture_contract.test.mjs` | all 32 actual spec mutations fail their relevant original assertion and restore cleanly |
| base/env | `tests/nx87_overlap_fixture_contract.test.mjs` | complete original consumer with absent host archives and unrelated cwd |
| base/env | `tests/nx87_overlap_fixture_contract.test.mjs` | complete original consumer with misleading host archives and unrelated cwd |
| base/env | `tests/nx87_overlap_fixture_contract.test.mjs` | deadline and abort reap owned descendants and close supervisor handles |
| base/env | `tests/nx87_overlap_fixture_contract.test.mjs` | missing and inherited-missing inputs fail explicitly in the complete original consumer |
| base/env | `tests/pages/build_pages.test.mjs` | tests/pages/build_pages.test.mjs |
| base/env | `tests/pages/glb_parts.test.mjs` | kế hoạch dựng từ HEAD: bản gốc OVERSIZE được phát hành = các phần (không còn tệp nguyên), lite nguyên tệp, mọi tệp ≤ 25 MiB |
| base/variable | `tests/pages/nx83_release_fixture_lifetime.test.mjs` | NX83 complete original consumers retain scratch until delayed Git completion and isolate fixture settings |
| base/variable | `tests/pages/nx83_release_fixture_lifetime.test.mjs` | NX83 independent real build outputs clean success, refusal and error siblings |
| base/env | `tests/v2/g17b_cups_tab_dom.test.mjs` | 1280 px day |
| base/env | `tests/v2/g17b_cups_tab_dom.test.mjs` | 390 px day |
| base/env | `tests/v2/g17b_cups_tab_dom.test.mjs` | 390 px night |
| base/env | `tests/v2/g17b_cups_tab_dom.test.mjs` | G17bF DOM: 390/1280 px, readable controls, named relay teams and flag-off parity |
| base/env | `tests/v2/i1e_activation.test.mjs` | I1e smoke timeout cleans a real detached grandchild before returning |
| base/env | `tests/v2/nx07_migration_scope.test.mjs` | NX07 migration scope: G9r migration 240 target accepts current catch-up |
| base/env | `tests/v2/nx07_migration_scope.test.mjs` | NX07 migration scope: migration 220 target accepts current catch-up |
| base/env | `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | NX75 lifetime: acquisition, assertion and cleanup faults retain ownership and rejection |
| base/env | `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | NX75 lifetime: actual G7 startup cancellation closes the acquired DB before game mode starts |
| base/env | `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | NX75 lifetime: actual NX07 target cancellation drains startup before the next target |
| base/env | `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | NX75 lifetime: parent exit and deadline both reap detached owners before scratch removal |
| base/env | `tests/v2/nx76_phone_fixture_ownership.test.mjs` | NX76 real G8 QueueCard requires the captured readiness account and keeps leave receipt identity |
| base/env | `tests/v2/nx76_phone_fixture_ownership.test.mjs` | NX76 real authority dispose fault is asserted and all owned disposers run |
| base/env | `tests/v2/nx76_phone_fixture_ownership.test.mjs` | NX76 real authority setup fault is asserted and all owned disposers run |
| base/env | `tests/v2/nx76_phone_fixture_ownership.test.mjs` | NX76 resource cleanup is awaited, idempotent and exposes every body/disposal failure |
| base/env | `tests/v2/nx76_phone_fixture_ownership.test.mjs` | NX76 runChild cancellation awaits the resistant detached descendant without timing out |
| base/env | `tests/v2/nx76_phone_fixture_ownership.test.mjs` | NX76 runChild close waits for delayed descendant checks before releasing the borrowed owner |
| base/env | `tests/v2/nx76_phone_fixture_ownership.test.mjs` | NX76 runChild spawn error is bounded and leaves the borrowed owner available |
| base/env | `tests/v2/nx76_phone_fixture_ownership.test.mjs` | NX76 runChild timeout reaps a TERM-resistant detached descendant |

Exact diagnostics and normalized hashes: `failure-details.json` and `failure-adjudication.json`. No assertions, timing thresholds, unrelated code or selected files were removed to obtain this result.

## Native inputs and final review

The attached tar passed its adjacent checksum, path/link checks and all 7 manifest payload hashes. Tar SHA-256: `87f749cfd6cefb801d774784ea27cf139ac6002e09f9db84e472ea40e0344a7c`. Native capability: Node `v24.22.2`, ABI `137`, `darwin/arm64`; worktree `loadUws()` succeeds. Worktree and linked dependency lock SHA-256 both equal `938a8ec2efccbbc4cf0b82a9e1dadc1761c43119f146d91567381a2ae770eb34`. All 16 source contracts in the attached context pass. See `inputs.json`, `input-check.log`, `a0.json`, `a0.log`, and `requires.log`. Dependencies were preinstalled.

| Final source | SHA-256 |
| --- | --- |
| `js/v2/solo/shop4.js` | `21f1e1419ab80a8fda2127b02486b7be1c96cc09c3fc9d318e9764f5e630a72a` |
| `tests/v2/nyfcfu_saved_state.test.mjs` | `63ede88bd583b1a56059fcffe901c6d05f0d4c585527d3ac7aa3fde12011af00` |

Final checks cover the exact three-file write set, unchanged selected set after adding the report, production bytes matching selected-run evidence, whitespace, changed-file brands using the repository scanner and validated allowlist, identical output/docs reports, owned-process cleanup and the 7 required green tests. See `final-review.json`, `git-diff-stat.txt`, `self_review.md`, and the local `commit.log`. The local commit uses the requested Vietnamese message and `Co-Authored-By: gpt-6.1-sol <noreply@openai.com>` trailer; external hooks and signing are disabled for this task-scoped commit to avoid paths outside the authorized scope.

## NYFcFU (2026-11-12)

Append-ready lesson for read-only KNOWLEDGE.md: reconcile saved solo catalogs by own ID membership and the shared ownership factory. Persist only absent catalog rows, retain saved ownership and runtime/removed rows, and verify upgrades from a pinned historical loader through actual storage and adapters. Tests should compare serialized saved fields, old receipt replay, no-write reload idempotence, missing non-core lots and transaction rollback, as well as the normal I1 saved-session path.

STATUS: GO
