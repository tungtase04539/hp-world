# NX214 — Album photos on home frames

Date: 2026-11-12. Branch: `mac/NX214`. Host: macOS arm64. Pinned base and captured initial HEAD: `f0f47516e1ff2abe7b1259c07a04af97edda6f7e`.
Source commit: `72ac8011011be572b37b3d5bcf1d5721b4a21279` (production and tests; the report is committed separately). Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX214`.

The feature binds album IDs to home frames, checks new bindings in the existing server transaction, supplies owner album tiles to admitted guests on join, and adds a phone picker. Rendering belongs to NX215; this job claims no visual or GPU acceptance.

## TASK 1–5 and implemented contract

1. `js/shared/home.js` exports `HOME_PHOTO_VERSION=1`, `isHomePhotoItem` and pure `hungPhotoIds`. Only the eight `khung_anh` rows with `flags.photo >= 1` can bind an album photo, on wall or surface placements. IDs must be exact lowercase UUIDs and unique throughout one layout. Paintings and the calendar remain decorations. Capacity still sums all existing `flags.photo` values, including blank frames and all four pinboard slots. The existing 2000-layout G7 check and a new 2500-layout comparison with the frozen pinned validator preserve photo-free results.
2. `server/src/game/homes.js` compares new and stored IDs for the edited house after rule validation and before ledger/home writes. One parameterized album query checks only added IDs. Missing or foreign IDs return `400 photo_not_owned`, without a revision, ledger change or receipt. Replay stays before this check. Retained deleted IDs remain editable, including in an inactive owned house.
3. The phone shows Hang photo, Remove photo and Photos hung n/cap in Vietnamese and English. The separate `data-home-photo-picker` uses the registered `so` facade, excludes bindings elsewhere in the active layout, requests tile Blobs, validates the replacement layout locally and uses the normal layout action. If the facade is absent, opening the picker dynamically imports `so_boot.js`, starts the service and awaits `ready`. The five existing static imports remain the only static dependencies. Buttons have 44 px minimum targets. Empty albums show one camera hint. Closing, replacing, disposing or receiving a late tile result preserves URL cleanup. Ownership errors have translated copy.
4. Join alone can add `photoTiles`, containing exactly available, hung rows owned by the home owner. SQL also joins accounts and excludes deleted owners. The map is omitted when there are no bindings, with zero extra album SQL; missing/deleted/foreign rows contribute no tile. Poll, move and leave have no tiles. The response is bounded to 12 IDs; the unchanged schema bounds each tile to 8000 bytes. Deleted owners still fail admission before any tile read. Legacy room code is unchanged. A successful phone album list identifies absent IDs as Photo deleted and keeps Remove available. No album file or deletion behavior changes.
5. Production modules in the new tests are imported as namespaces. The accepted tests-first run on unchanged production had 3 pass / 20 fail. After two test-only coverage additions, the exact final 25-case test files on verified pinned sources have 3 pass / 22 fail, with no setup, link, cancellation, skip or TODO failure. Final production has 25 pass / 0 fail / 0 skipped / 0 TODO. Both test sets cover server transactions and guest privacy, and the existing G7/I1d phone harness covers online/solo binding, removal, local validation, lazy readiness, translations and URL lifetime.

## Commands and results

All long commands were bounded. Outputs and exit files are retained beside this report.

| Gate | Command | Exit and evidence |
| --- | --- | --- |
| A1 | `node "$OUT/check_requires.mjs" "$OUT/base-source" "$OUT/requires-recheck.txt"` | 0; all 14 REQUIRES and 2 REQUIRES_NOT pass on the admission source. `requires.txt` records the original checkout check. |
| A2 base | `node --test --test-concurrency=1 --test-timeout=900000 tests/v2/nx214_home_photos.test.mjs server/test/nx214_home_photos.test.js` in the pinned source tree | 1; `base-red.tap`, `base-red.exit`, `base-source-verify.txt`. The original unchanged-production run is retained in `base-red-before-test-extensions.tap`. |
| A2 final | The same two-file command in the task worktree | 0; `final.tap`, `final.exit`; 25/25. |
| A3 select | `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base f0f47516e1ff2abe7b1259c07a04af97edda6f7e --json --no-cache` | 0; `selection.json`, `selection.exit`; full=false. |
| A3 run | `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base f0f47516e1ff2abe7b1259c07a04af97edda6f7e --run --no-cache` | 1; qualified below; `selected-run.log`, `selected-run.exit`, `TEST_SELECT.txt`. |
| A3 explicit | `node --test --test-concurrency=1 tests/v2/g7_rules.test.mjs tests/v2/g7_phone.test.mjs tests/v2/i1d_apps.test.mjs server/test/homes_v2.test.js server/test/homes_v2_http.test.js` | 0; `required-explicit.tap`, `required-explicit.exit`; 38/38, no failures/skips/TODO. |
| A4 | `node "$OUT/verify_scope.mjs" "$ROOT" "$BASE" "$OUT"` | 0; `scope.json`, `scope.txt`, `brands.json`, `provides.json`, `source_manifest.json`, `forbidden-diff.txt`. |
| A5 | Server cases in the A2 command | 0; `sizes.json` and the `NX214_SIZE` diagnostic in `final.tap`. |

Literal selector result:

```text
TEST_SELECT_INFO base=f0f47516e1ff2abe7b1259c07a04af97edda6f7e changed=5 selected=586/1461 full=no graph_ms=1352 parsed=4498 reparsed=4498
TEST_SELECT pass=6192 fail=53 files=586 ms=5631738 skip=40
```

## Selected checks and bounded base comparisons

The selector ran 586 of 1461 files, with full=false. All 25 NX214 cases passed in the selected run. All 18 named must-stay-green files were selected and passed; their source diff is empty (`must-green.json`). The 40 selected skips belong to existing tests; the new tests and required explicit command have zero skips or TODOs.

There are 52 failed leaf records plus one failed parent matrix record. The comparison evidence accounts for every one:

| Classification | Raw failures | Evidence and resolution |
| --- | ---: | --- |
| base/env | 49, including the one parent | 48 leaf failures have pinned-base witnesses in `base-comparisons.json`. These cover missing Linux process APIs/paths, native GPU lease contention, existing source/coverage pins, existing release-text refusals, service/fixture/resource failures and the cups matrix described below. No existing assertion was edited. |
| Source provenance resolved by committing | 2 | NX112 required clean tracked production bytes. After the authorized source commit, `current-nx112-committed.tap` passes 6/6; the two selected cases also pass on base in `base-selected-server.tap`. |
| Transient native runtime failure | 1 | The selector encountered a native V8 JIT allocation check in fix1. The entire unchanged file passes 21/21 on current code and on base: `current-fix1-control.tap`, `base-selected-fix1.tap`. This is not reported as an identical base failure. |
| Transient shared scratch snapshot | 1 | NX106 sampled a foreign temporary catalog directory that disappeared during parallel execution. The same case passes on current code and base: `current-catalog-control.tap`, `base-selected-pages.tap`. This is not reported as an identical base failure. |

The cups exception is qualified precisely: original code failed the 390 px day matrix row after external SVG use bounds became zero. Separate-path base controls passed. Pinned production sources were therefore installed temporarily in the original worktree only after the main selector finished. That unchanged parent matrix and source assertion failed on the 390 px night row with the same zero SVG bounds. The row varies; the shared failing parent/assertion is inherited. `base-selected-cups-samepath-1.tap` and `same-path-base-control.json` retain this result, the pinned source hashes and byte-for-byte restoration proof. No SVG, test, delay, assertion or layout was modified to obtain it.

Comparison normalization removes source-root paths, temporary-name suffixes, loopback ports, process/thread IDs and the NX83 duration/TAP transcript checksum. It retains assertion results, error conditions, fixture issues, inventory and cleanup/resource results. `base-comparisons.json` has zero unresolved records and links every witness or passing control. No test is waived merely because it is outside this task.

The localization baseline check also fails on the pinned base. A targeted comparison found additional ambiguity from the old translator shorthand, so the final phone translator and new error-label pairs are explicit. `phone-i18n-delta.json` reports 79 findings on base, 22 existing findings on final code and no newly flagged literal. The final 25-case and 38-case commands were rerun after this cleanup. The final selector JSON, including the report, selects the identical 586-file set (`selection-final.json`, `selection-final-compare.txt`); no dependency edge or additional required test was introduced by that cleanup.

Exact base argv and limits are retained in each `base-*.command.json`; outputs and exits use the same prefix. The pinned source tree has detached metadata at the base SHA, and original bytes for every production file. Unchanged audit blobs and installed dependencies are shared without modification. `base-source-verify.txt` verifies the three changed production files against pinned Git bytes and verifies identical final regression files.

The unchanged FIX2FU and I1e process-cleanup tests failed on absent Linux `/proc` and kept completed test workers alive. Only those verified owned workers and descendants were bounded so the selector could continue. Raw failures, process identities and signals are retained in `selector-stall-bound.json`, `selector-i1e-stall-bound.json`, and the matching bounded base controls. No assertion or existing test source was changed.

## A4 scope, brands and Provides

Only the three authorized production modules, two new NX214 test files and this report change. Incidental edits: none. API and database diffs against the pinned base are empty. Album, rendering, v2 adapters, content, migrations, contracts and KNOWLEDGE remain unchanged. The repository `scanBrandText` function reports zero hits on changed files. All six Provides patterns are asserted in the new client tests and checked again in `provides.json`; their behavior is covered by the passing shared, phone and authority cases. There is no new art, emoji or SVG text. No install, paid API, push, deployment or child agent was used.

## A5 sizes and practical limits

| Measured fixture | UTF-8 JSON bytes |
| --- | ---: |
| Townhouse join: 80 placements, 12 hung tiles of 8000 bytes, one occupant | 135363 |
| Townhouse layout request: all 80 slots and 12 photo IDs | 6036 |
| Existing layout body limit | 32768 |

The request fits the unchanged limit. The join is about 132.2 KiB. The existing `net.home` fetch timeout is 1800 ms, so a large tile response can still time out on a slow connection. This task does not change transport settings or claim a network benchmark.

The version-1 pinboard binding represents the first `photo:true` part, part 0 of `bang_ghim_anh`; its other three pins remain paper. A deleted photo leaves its stored binding in place and its frame can remain paper until Remove. No cascade is introduced. These are the known contract limits; visual application remains with NX215.

## NX214 (2026-11-12)

- `flags.photo` is a capacity cost. Album eligibility additionally requires category `khung_anh`; painting/calendar costs must remain unchanged.
- Under the existing home transaction, check only the ID difference for the edited house. Rechecking retained IDs would make later album deletion lock unrelated layout edits.
- Guest tiles must be selected from hung IDs and qualified by the home owner and account status. Omit the entire field and all album SQL for photo-free layouts.
- The album facade registers before its service is ready. Lazy consumers must await the returned service, and view-owned Blob URLs need guards for close and late responses.

STATUS: GO
