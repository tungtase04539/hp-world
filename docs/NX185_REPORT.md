# NX185 — QUALITY-13

The pool metrics and saturation warning are implemented and the new regression passes. Acceptance remains NO-GO because the required catalog entry breaks two read-only catalog gates: G22 freezes every non-V2 entry, and F2 pins the complete catalog file hash.

## Source and scope

- Pinned base, captured before edits: `fcda5958a0339f545bb479ca005f992996956adc`.
- Validated code commit before the report-only amendment: `5fa9e483139656758a0a48102b32bf0dca8e721d`.
- Branch: `mac/NX185`; native arm64 host, existing dependencies only.
- Read `CLAUDE.md` and the relevant operational/testing entries in `KNOWLEDGE.md`. The lesson below is append-ready; `KNOWLEDGE.md` remains read-only.
- Changed paths are exactly the six WRITE_SET paths. Evidence is in `/Users/macstudio/hp-world-work/jobs-out/NX185`.
- Implementation was frozen before the feature-stop deadline. Subsequent work was validation, documentation, and local commits. No push, deployment, production restart, or external database was used.

## Gauges and lifecycle

| Gauge, rendered with `hp_` | pg value | PGlite value |
| --- | --- | --- |
| `db_pool_total` | `pool.totalCount` | 0 |
| `db_pool_idle` | `pool.idleCount` | 0 |
| `db_pool_waiting` | `pool.waitingCount` | 0 |
| `db_pool_max` | configured pool maximum | 0 |

Labels are `pool="game"`, `pool="background"`, or `pool="public"`, with `mode="pg"` or `mode="pglite"`. Snapshot keys use the metrics API's sorted form, such as `mode="pg",pool="game"`.

`registerDbPoolMetrics` owns one registry per metrics object through a WeakMap. Its named-pool Map is shared by all four collection callbacks, so the background registration cannot lose its callback through metric-name deduplication. Each collection replaces existing rows. Close unregisters the matching registration; closing an older replacement cannot remove the current pool.

The pg branch registers the main and recursive background pools. PGlite registers labelled zeros. Connection, SSL, URL rotation, transaction, pool-limit, and timeout code is byte-identical after removing only the metrics additions and close-time unregister calls; `source-checks.json` and `final-checks.json` contain the assertions.

## Alert behavior

One sample sends `db_pool_saturated` when any known pg pool has finite numeric values with `waiting > 0`, `max > 0`, and `total >= max`. Missing rows, invalid types, non-finite values, inherited/unknown labels, and PGlite rows cannot trigger it. The new probe has its own catch block and uses the existing snapshot.

The warning text is authored Vietnamese: “Nhóm kết nối CSDL đã đầy và có tác vụ đang chờ.” The runbook reads: “Đối chiếu db_pool_waiting và db_pool_total với db_query_ms trước khi tăng poolMax.”

The previous collector source, including snapshot access, latency/errors probes, thresholds, and exception behavior, is byte-identical after removing the added probe. A throwing snapshot still rejects the sample as on base; malformed pool rows do not prevent latency/errors alerts or `ready()`.

## Commands and results

Commands ran from the worktree, or from `server` for server test paths, with `OUT=/Users/macstudio/hp-world-work/jobs-out/NX185`, pipefail, and this timeout helper:

```sh
dl(){ s=$1; shift; perl -e 'alarm shift; exec @ARGV' "$s" "$@"; }
```

| Check | Command | Exit / evidence |
| --- | --- | --- |
| A1, regression first | `cd server && dl 300 node --test --test-concurrency=1 test/nx185_pool_metrics.test.js` | 1 expected: 31 pass, 11 feature failures, 0 skip; `base-red-exact.log`, `base-red.tap` |
| A2, regression | same command on implementation | 0: 42 pass, 0 fail, 0 skip; `final-exact.log`, `final.tap` |
| A2, neighbours | `cd server && dl 600 node --test --test-concurrency=1 test/ops1_catalog.test.js test/alert_admin.test.js test/g22_catalog.test.js` | 1: 14 pass, G22 fails, 0 skip; `neighbours-exact.log`, `neighbours.tap`; unchanged base was 15/15 in `base-neighbours.tap` |
| A3, plan | `dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base fcda5958a0339f545bb479ca005f992996956adc --json --no-cache` | 0: `full=false`, 326/1414 files; `selection.json` |
| A3, required run | `dl 2400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base fcda5958a0339f545bb479ca005f992996956adc --run --no-cache` | 142 at the bound; `selector-run.log` |
| Pending server files | `dl 1200 node "$OUT/resume-selector.mjs"` | 142; 180 original selected paths, concurrency 1; `selector-continuation.log`, `continuation-plan.json` |
| Final pending tail | `dl 600 node "$OUT/resume-selector.mjs" "$OUT/continuation-checkpoint.json" "$OUT/continuation-tail-plan.json"` | 0; 61 files, 361 pass, 0 fail, 1 skip; `selector-tail.log` |
| Exact failure comparisons | `dl 1800 node "$OUT/compare-base.mjs"` | runner 0 with every candidate file restored; per-test commands/exits in `base-comparisons-results.json` |
| Clean committed cohort | `cd server && dl 300 node --test --test-reporter=tap --test-concurrency=1 --test-name-pattern='^NX112: (?:real minor/adult cohort proves XP intervals, equal nonzero wages, limit, replay and midnight\|the real capture rejects an inconsistent committed balance and retains failed reconciliation rows)$' test/nx112_u18_cohort.test.js` | 0: 2/2; `nx112-postcommit.tap` |
| Private temporary directory | `TMPDIR="$OUT/nx106-tmp" dl 120 node --test --test-reporter=tap --test-concurrency=1 --test-name-pattern='^NX106 catalog batches preserve large blobs, small shared backings and hash/size/missing refusals$' tests/pages/build_pages.test.mjs` | 0: 1/1; `nx106-private-tmp.tap` |
| Report-selected manifest test | `dl 180 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/nx48_asset_manifest.test.mjs` | 0: 54 pass, 0 fail, 0 skip; `final-doc-selected.tap` |
| A4 / source invariants | `dl 30 node "$OUT/verify.mjs" --reports` | `final-checks.json`; exact scope, regexes, preservation, brand scans, and identical reports |

The required test commands were retained with the native default reporter in `*-exact.log`. Additional executions with `--test-reporter=tap` produced the TAP files. The final regression file hash matches the file used for the last base-red run. `base-production-diff.txt` is empty, proving production was unchanged during that run.

The bounded continuations call the unchanged selector's exported `runTests`, use its serial configuration, and contain only pending paths from the original `full=false` selection. Conservative checkpoints overlap completed files. `selector-coverage.json` accounts for all 326 planned file paths, with no missing path. These runs do not establish a successful single full-selection invocation; both earlier timeout exits remain recorded.

The final report adds one manifest test to the plan: `final-selection.json` remains `full=false` at 327/1414 paths. The additional exact file passes all 54 checks, so the final planned paths are covered as well.

Literal selector line, for the **final 61-file tail only**, retained in `TEST_SELECT.txt`:

```text
TEST_SELECT pass=361 fail=0 files=61 ms=415487 skip=1
```

## Failure classification

G22 and F2 both pass on the pinned base and fail on the candidate. G22 compares the entire non-V2 catalog against frozen fixtures, contrary to the dispatch assumption. F2 expects the base catalog SHA-256 `e1d00e9e1126a2f7e77bb0749f77c3112b854b5f737a4444d50e4753cdcdc196`; the required addition changes it. Resolving these gates requires an authorized extension to the G22 catalog fixtures and the F2 pin, all outside WRITE_SET. Neither gate was weakened or changed.

`failure-comparisons.json` records 23 identical normalized candidate/base failure messages, with no unmatched base failure. Normalization only removes whitespace and generated process/temporary-directory identifiers.

| Classification | Cases | Evidence / cause |
| --- | --- | --- |
| base/env | I1e lifecycle (1), NX07 scope (2), NX75 lifetime (4), NX76 ownership (8) | corresponding `*-base.tap`; absent `/proc`, unsupported supervisor host, or identical fixture startup failure |
| base/env | I1a reopen (1), I1e startup cleanup (1) | missing `/work` or `/proc`; candidate/base TAP pairs |
| base/env | NX140 handler/resource checks (3) | identical failed assertions/resource ceiling; candidate/base TAP pairs |
| base/env | NX91 provider discovery (1) | identical expected/actual provider sets; candidate/base TAP pairs |
| base/env | page build-plan and dry-run content guards (2) | identical source-content refusals; `pages-selected-failures-base.tap`, original selector log |
| Cleared precondition | NX112 cohort (2) | initially refused dirty source paths; base and committed candidate both pass |
| Shared temporary-directory interference | NX106 scratch enumeration (1) | base isolated pass; global candidate checks observed unrelated scratch creation/removal; private-TMPDIR candidate passes unchanged assertions |

The confirmed code compatibility blockers are the two new catalog gates. The base/env cases are not used as a reason for NO-GO. The original selector timeout remains a validation limitation.

## Provides, scope, and brands

| Provides regex | Result and behavior evidence |
| --- | --- |
| `export function registerDbPoolMetrics\b` | PASS; one registration per metrics object, both pg pools, independent registries, replacement-safe cleanup |
| `db_pool_waiting` in db.js | PASS; exact rendered game waiting value 3, background rows, live updates, removal on close |
| `db_pool_saturated:\s*\['warning'` | PASS; authored warning and runbook checked in the regression |
| `db_pool_saturated` in operational-alerts.js | PASS; every known pg pool, recovery/no waiting, malformed rows, PGlite exclusion, latency/errors preservation |

`git diff --stat fcda5958a0339f545bb479ca005f992996956adc` is retained in `scope-stat.txt`. The only paths are db.js, alert-catalog.js, operational-alerts.js, ops1_catalog.test.js, nx185_pool_metrics.test.js, and this report. The OPS1 edit is exactly the required added-list append. Read-only implementation and test files are untouched.

Changed JavaScript files were scanned with `scanBrandText`; this report was scanned with `brandHits`, both from `tools/ci_brand_grep.mjs`. There are zero added hits. One unchanged technical-acronym hit in db.js line 1 is also present on the pinned base and is retained explicitly in the scan evidence. No live pg database, browser, or GPU claim is made; pg wiring uses a fake Pool and PGlite is real and in memory.

## NX185 (2026-11-12)

- Bộ đăng ký metrics trả lại gauge đầu tiên theo tên. Dùng WeakMap theo metrics và Map theo tên pool để một callback nhìn thấy cả game, background và public; xóa hàng cũ mỗi lần thu thập và hủy đăng ký theo đúng đối tượng khi đóng.
- Snapshot sắp nhãn theo tên khóa. Chỉ báo bão hòa cho pg khi waiting dương, max hữu hạn dương và total đạt max; bỏ qua dữ liệu sai kiểu, nhãn lạ và PGlite, đồng thời giữ nguyên các probe hiện có.
- Khi thêm kind cảnh báo, kiểm cả danh sách OPS1, fixture toàn catalog của G22 và pin băm toàn tệp F2. Các cổng đóng băng catalog cần được mở phạm vi rõ ràng trước khi có thể nghiệm thu kind mới.
- Test tự băm nguồn cần chạy sau commit để nguồn làm việc trùng blob đã ghi. Test liệt kê scratch toàn bộ thư mục tạm cần TMPDIR riêng trên máy dùng chung; không thay assertion để che nhiễu từ tác vụ khác.

STATUS: NO-GO: G22/F2 catalog gates reject the required alert and their updates are outside WRITE_SET.
