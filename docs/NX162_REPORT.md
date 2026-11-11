# NYHb / NX162 — fleet accrual boundary parity audit

Audit-tool correctness: **PASS**. Game parity: **FAIL**. One measured staggered-expiry sequence leaves online long accrual with **833 more in the fleet till** than solo, online partitioned accrual and the independent oracle. All 24 field mismatches remain in the trace. This package adds measurement and makes no game fix.

Execution: native arm64 macOS, 2026-11-12 (UTC+07:00), Node v24.22.2. Branch: `mac/NYHb`. HEAD captured before edits and every base/diff target: `b6898dc34bd81752173bd666558bba234a42ca7b`. The stale local branch alias was never a diff target. Historical attachment anchors identify `2b4eee3c0fc47bbeb1a104d7731a2eaa75a430b5`; the actual dispatch source/table identities are in the trace.

Native work root: `/Users/macstudio/hp-world-work`. `INPUT=/Users/macstudio/hp-world-work/jobs-out/NYHb/input/NYHb-in`; `EVIDENCE=/Users/macstudio/hp-world-work/jobs-out/NYHb`. The uploaded tar SHA-256 is `ba08d2306942c214d7efa4e485caf4589f1363382efc056d258725d1ba389e33`, equal to its adjacent `.tar.sha256`. All 16 archive entries were checked before extraction: no absolute/traversing paths, symlinks, hardlinks or special files. Extraction was outside the worktree; no `evidence.tar.gz` was unpacked. See `input-verification.json`, `input-list.txt`, `extracted-input-hashes.json` and `requires.log`. The four merge records for G9r, G11FUFU, G20 and I1aFU come from the SHA-verified attached facts and are retained verbatim in `merge-gates.txt`.

The deliverable is `tools/qa/fleet_boundary_parity.mjs`, the new `tests/v2/nx162_boundary_audit.test.mjs`, this report and one EOF knowledge section. The tool exports version `fleet-boundary-parity/1`, `runFleetBoundaryAudit(options)` and `checkFleetBoundaryTrace(trace)`. Import does not start an audit, write evidence or load an authority. CLI codes are 0 for agreement, 1 for measured mismatches, and 2 for invalid input/tool failure; an unavailable authority is UNMEASURED and nonzero. Output must be an empty owned directory outside the worktree, including after resolving symlinks.

The full CLI runs 16 labels sequentially: 64 solo/online × long/partitioned runs, 756 measured checkpoints, and one disposable PGlite at a time. Each database is migrated with the real migration runner and removed in `finally`. Reopen uses a persistent disposable PGlite directory and fresh coordinator/fleet objects. Solo reopen creates both a fresh passive and a fresh fleet on the same Store. The checked passive wallet port calls `wallet.credit(key, amount, 'till_collect')` and rejects asynchronous/non-ok replies; fleet gets the G20 wallet directly. Only initial account/wallet/level fixtures are seeded. Licence, purchases, assignment and hires use real commands. Balances, prices, limits, rates and hire duration derive from current tables/rules.

All accrual uses labelled UTC milliseconds and explicit UTC+07:00 days; there are no sleeps to earn income. The oracle starts from independent rule fixtures and the action schedule, calls the pure `accrueFleet` for requested income/remainder, and separately applies `passiveCap`, earned-day room, combined till room and collections. It splits at midnights, driver expiries, actions and checkpoints; future expiries are also listed with `withinWindow:false`. No measured adapter output feeds that oracle. Additional checks reconstruct committed serialized/SQL rows, recompute receipt requests, and cross-check wallet/credit/collection/day sums.

Comparisons preserve exact integer wallet, till, earned, cap, cursor, remainder and driver expiry values. Account/request-key representation differences are documented; raw keys, source labels, SQL rows, insertion metadata and serialized Store bytes are retained. SQL numeric/date fields are read as exact game values, and absent earned-day rows have G11's defined zero value. No timing or money tolerance is used. Repeat reads, retries and rollback guards compare the complete stored bytes or deterministic SQL-row serialization. The controlled shop fixture invokes the real G11 shop-bucket credit against real fleet capacity; it creates no fake fleet receipt or shop ownership state. Fleet's own offline policy is retained.

| Axis | Verdict | Comparisons | Field mismatches |
|---|---|---:|---:|
| A: partitions within each authority | FAIL; solo agrees, online long differs | 288 | 8 |
| B: solo versus online | FAIL for long; partitioned agrees | 378 | 8 |
| C: each versus independent oracle and committed evidence | FAIL for online long | 12,155 | 8 |

The failing sequence hires car at 2026-11-04 10:00 VN and motorbike at 11:00 VN, then observes at 2026-11-05 12:00 VN. It crosses VN midnight and expiries at 10:00 and 11:00 VN. At `final` and `final-repeat`:

| Run | Fleet till | Earned on 2026-11-05 | Wallet | Remainder |
|---|---:|---:|---:|---:|
| Solo long | 49,166 | 20,833 | 1,998,140,000 | 0 |
| Solo partitioned | 49,166 | 20,833 | 1,998,140,000 | 0 |
| Online long | **49,999** | **21,666** | 1,998,140,000 | 0 |
| Online partitioned / oracle | 49,166 | 20,833 | 1,998,140,000 | 0 |

Both driver expiries are null by the final checkpoint; accruedAt is exactly `1793854800000` and current cap is 0 in every run. The online long receipt for `[2026-11-05T03:00:00Z,2026-11-05T04:00:00Z)` requests 833 and applies 833. The independent model applies 0 because the remaining driver's 20,000 cap is already occupied/exceeded. The partitioned online receipt requests 833 and applies 0. This is one defect represented by four fields at two checkpoints on each axis, rather than 24 independent defects. See `finding-detail.json` and `mismatches.json` for every integer and raw identity.

Source-based inference for the next owner: `server/src/game/fleet.js` credits several boundary intervals before saving final vehicle flags; `createI1EconomyPorts` reads cap holdings from SQL with `driver_until IS NOT NULL`. That snapshot can still include the first expired driver inside the long transaction. The observed receipt overcredit is confirmed; a fix and its review belong to **I1/G9 integration**, outside this package.

The other known paths were explicitly measured. Solo's day-sized publication and retained reducer remainder under a G11 clamp produce requested 428, applied 1 and remainder 57,810,000 in `shared-clamp-fraction`, matching online and the specified oracle. The online no-active-driver path advances the cursor with cap 0 after expiry in `expiry`, `coincident` and the reopen cases; it creates no post-expiry income. The fleet-only full-till checkpoint holds 49,166 against the reduced 20,000 cap with room 0, then collects 49,166. Full shop-bucket occupancy is also measured through G11. Full-wallet refusal/retry leave Store/SQL state, cursor, tills and receipts byte-identical; after creating room, the same request collects 1,250 once and replay creates no second wallet credit. The closed-page expiry gap earns 28,750 remaining till after the earlier 1,250 collection, and reconnect replay preserves it.

| Scenario | Measurement | Field mismatches |
|---|---|---:|
| `fractional` | MEASURED | 0 |
| `midnight-before` | MEASURED | 0 |
| `midnight-exact` | MEASURED | 0 |
| `midnight-after` | MEASURED | 0 |
| `expiry` | MEASURED | 0 |
| `coincident` | MEASURED | 0 |
| `multiple-expiries` | MEASURED | 24 |
| `till-full` | MEASURED | 0 |
| `shared-shop-half` | MEASURED | 0 |
| `shared-shop-full` | MEASURED | 0 |
| `shared-shop-collect` | MEASURED | 0 |
| `shared-clamp-fraction` | MEASURED | 0 |
| `collect-replay` | MEASURED | 0 |
| `reopen-gap` | MEASURED | 0 |
| `reopen-expiry` | MEASURED | 0 |
| `wallet-refusal` | MEASURED | 0 |

The focused Node command passes: **1 test, 0 failures, 0 skips**, with exactly three real scenarios (`fractional`, `expiry`, `wallet-refusal`) plus trace corruption controls. It checks import safety, dropped intervals, wrong remainders, missing boundaries/scenarios/checkpoints, duplicates, malformed money/receipts/SQL clocks, requested credit, and missing guards. The fixture child has 80/90-second audit/process deadlines, a 110-second test deadline, and cleanup in `finally`; outer deadline is 120 seconds. The final identical new test was run against the pinned base tree with only that test added, and fails with `ERR_MODULE_NOT_FOUND` because the audit contract is absent. This is a new-tool regression result, distinct from the measured game defect. See `final-new-test.tap`, `base-final-new-test.tap`, `base-tree-proof.json` and `base-restoration.json`.

The normal matrix exits 1 with 24 mismatches and no tool errors. Offline `--check` exits 1 and reproduces all 12,821 comparisons and all 24 mismatches exactly. The separate `--inject-drop-interval` run exits 1 with 29 mismatches: it removes the actual 428 credited interval at `fractional/solo/long/final-repeat`, and `missing_money_checkpoint` reports committed-credit sum 0 versus till 428. Offline check reproduces that negative result. This mutation affects QA trace evidence only; original per-step output remains in `partial-raw.jsonl`.

The initial matrix is retained under `audit-first/`; a strengthened intermediate contract and source snapshot are under `audit-v1/`, `audit-negative-v1/` and `audit-tool-v1.mjs`. The initial run records A=54, B=8, C=8 (70 field mismatches), including 46 additional stored-state/timing comparisons in `shared-shop-collect` and `wallet-refusal` before common materialization. Those observations, including their interim till/earned values, remain retained evidence for I1/G9 review. The final matrix adds explicit common observing checkpoints before those actions; its 24 count applies to that recorded schedule and does not assert the earlier stored states were equal. No production logic was repaired and no run retried until green. The final matrix still records the same 833 money defect.

The selector preview is **full=false**, 40/1,390 files. The attached and explicitly requested host selector have identical SHA-256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`. The completed run reports exactly:

```text
TEST_SELECT pass=373 fail=18 files=40 ms=912127 skip=10
```

All 18 failures reproduce on the pinned base with the same failing names and error markers. The publication-policy failure has the same ordered 13 source-context errors. The base tree was proven clean before adding only the final regression, then all four owned files were restored byte-for-byte. These failures are **base/env**, not introduced by this audit:

| Selected file | Classification | Failing cases | Base TAP |
|---|---|---:|---|
| `tests/e10_hermetic_census.test.mjs` | base/env | 1 | `base-selected-0.tap` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | base/env | 4 | `base-selected-1.tap` |
| `tests/nx87_overlap_fixture_contract.test.mjs` | base/env | 5 | `base-selected-2.tap` |
| `tests/pages/build_pages.test.mjs` | base/env | 1 | `base-selected-3.tap` |
| `tests/v2/i1e_activation.test.mjs` | base/env | 1 | `base-selected-4.tap` |
| `tests/v2/nx07_migration_scope.test.mjs` | base/env | 2 | `base-selected-5.tap` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | base/env | 4 | `base-selected-6.tap` |

NX86/NX87 require Linux `prctl`; NX07/NX75 require Linux `/proc`/subreaping. I1e fails on `/proc` and leaves a child handle open; its base reproduction has the identical failure and requires a 160-second process deadline (exit 124). E10's two pre-existing host-path census entries and the publication source-context errors are base-owned. See `base-comparison.json` for the exact names, markers and errors. No existing test was changed. The initial unbounded-file selector invocation was interrupted and retained as `selector-interrupted.log`. The completed invocation adds Node's 120-second test timeout and records external cleanup/deadlines for owned workers; the I1e worker required that external bound. PID/creation-time ownership and cleanup are retained in `selector-processes.json`, `selector-cleanup.json` and `selected-worker-deadlines.json`.

Named deployment exclusions, preserved in every test/selector shell, are `deploy_pages:` and `stub.*wrangler.*deploy:` via `--test-skip-pattern=^(?:deploy_pages:|stub.*wrangler.*deploy:)`. The initial mandatory deployment sentinel command passes 1/0 with neither forbidden body executed; an explicit TAP repetition is `deployment-skip-final.tap`. The selector also retains these ten original skips (two missing optional R0 inputs; eight unavailable Python/Pillow fixtures); no dependency was installed:

- attached inputs and recorded CSV hash, when explicitly enabled
- attach-gated full CITYX parity and every input checksum
- make_triptych: order rule, khoá, manifest, hình học khung, resume, samples, seed, force
- splitTriptych: 3 khung, sai cỡ → lỗi "triptych size"
- runAb: call file theo vị trí, cfg/cache, --limit, --force, summary tự chạy
- runAb: --limit cắt sau cache; thiếu tham số → reject; seed mismatch → reject chữ seed
- runAb: thử lại tối đa 3 request, cộng usd cả lần hỏng; unit hỏng → _failed.json
- runAb: HPW_AB_CHAT_STUB → stub true, cfg có |stub
- ab_select CLI: mask xám, heuristic trừ trời, missing; in JSON cuối
- fb_probe: dải mặt tiền, medianS/V, chromaShare, speckle, hueBins, ratio; cỡ sai → skipped

No full suite, `--full`, push, deployment, release, live database operation or child agent was used. Browser/GPU work is not part of the fleet audit; unrelated native UI coverage came only from the required selector. Activities, Board host API v1, fishing/kite boundaries, game/server/shared logic, tables, migrations, existing tests and assets are unchanged. Diag is inapplicable to this measurement-only change. All 1,414 tracked production files in `js/`, `server/src/` and `content/v2/` have identical before/after hashes, aggregate SHA-256 `5b827116608daee65b9d6010f964857a7588836a7e9aa736c639859835d02a24`; the production-source diff against the pinned base is empty.

Tool source SHA-256: `cc7533f377e74f3e33b6638b747ee6477bbaf52090833faf42b321cd0513470a`. Every measured source and migration hash is in `audit/trace.json`; the production manifest is `production-identity-after.json`.

| Current table | SHA-256 |
|---|---|
| `content/v2/economy.json` | `d4f3c8c9ce69bf292e46f18a461e8c18c77c33375c574d9be92f5ab3757bab4a` |
| `content/v2/fleet.json` | `bf17fdd7235a5fe9ae388a0447f2b09e426a80a1c75f0a8b9d3994600362e48b` |
| `content/v2/shops.json` | `c296bf01ec43ca6c7bd176e88e9c6555775ab8c88d5663b74d0e9642f307c9f6` |
| `content/v2/jobs.json` | `ba30ac3854009717c91e426c46cc55c0882ec045426520703b558d6972dcce72` |
| `content/v2/ranks.json` | `4ed27cde43392f7d690ea1b4869729e5a57b1e7c63ae79d37f41648c1a8dc15e` |
| `content/v2/fleet_running.json` | `24c998732f52b8086ac4644ed9b7bb11510840d0af4b992e47d78b7b1cfaa2e8` |

All paths below are relative to `EVIDENCE`; they are outside Git. Each audit directory also contains `artifacts.json`, `progress.json`, `partial-raw.jsonl`, deterministic `summary.json`, and the full clock/command schedule. `raw-output-hashes.json` inventories retained raw audit/validation outputs, including earlier attempts. `commands.md` records exact commands and bounds. The native `NYHb_REPORT.md` is byte-identical to this file. The final staged packet check verifies REQUIRES 11/11, Provides 3/3, EOF/scope and zero changed-file brand hits; see `packet-final.log`. `self_review.md` contains the final acceptance audit, diff stat, commit identity and evidence references.

| Principal output | SHA-256 |
|---|---|
| `audit/trace.json` | `bfa103bf9351365c2dae3496f60cedfaa27448d467f414816177d79c33d4493d` |
| `audit/summary.json` | `5cf6fce3fba4647771abfe2631776abe4dc979696d1634d814eb87929cebc4ee` |
| `audit/raw.jsonl` | `db0e566fdf0cb9a5d6586728dfb7e148118d44bd432f05cbde365f13963d8a0a` |
| `audit/commands.json` | `8cc70f279162b27fbd759c55cdb66eb7495a52f5e99a7a85fb1ccdb40067fe76` |
| `audit-negative/trace.json` | `e4eb0b016bff949855a8f41c1d7477a296997784f732a824822cc8ecc85c0a88` |
| `check.log` | `1ba1dcaf5978808e90b8f10eb5c20fee11479cc674023302de3bc0aa18d2eeb3` |
| `check-negative.log` | `e93d62a10b09ad512c111343a6f2650d8b78695e69e789ad02760afa1c581d85` |
| `final-new-test.tap` | `3df384e183ba3a907ea29ee41f44891e05eefd49a56a177ec1e66615602352d9` |
| `base-final-new-test.tap` | `4ca720fbd284a6019f666766cddd80f38eeaed0abd6bc012f8c8b6887ee99938` |
| `selector.log` | `ecb9217dd1dd6fb84720f4fb7c8aa60cca203aacbca90f0a4d57a4145a42b786` |
| `base-comparison.json` | `f4152678341eb8b261b5ef5bc77a3963e1aaf10d7a3dcf85d90b840e9edef611` |

Reproduction, from the worktree, using fresh owned output paths (real mismatch exit 1 is expected):

```sh
export INPUT="/Users/macstudio/hp-world-work/jobs-out/NYHb/input/NYHb-in"
export EVIDENCE="/Users/macstudio/hp-world-work/jobs-out/NYHb"
export NODE_OPTIONS="${NODE_OPTIONS:+$NODE_OPTIONS }--test-skip-pattern=^(?:deploy_pages:|stub.*wrangler.*deploy:)"
node "$INPUT/run-deadline.mjs" 120 node --test --test-concurrency=1 tests/v2/nx162_*.test.mjs
node "$INPUT/run-deadline.mjs" 600 node tools/qa/fleet_boundary_parity.mjs --out "$EVIDENCE/reproduce-audit"
node "$INPUT/run-deadline.mjs" 60 node tools/qa/fleet_boundary_parity.mjs --check "$EVIDENCE/reproduce-audit/trace.json"
node "$INPUT/run-deadline.mjs" 600 node tools/qa/fleet_boundary_parity.mjs --out "$EVIDENCE/reproduce-negative" --inject-drop-interval
```

Next owner: I1/G9 integration must investigate the cap-holdings snapshot after each driver expiry, submit any production fix under a separate allowlist, and rerun this matrix plus Linux CI. Review the 46 retained earlier stored-state/timing observations as well. This report does not certify game parity.

STATUS: PARTIAL: audit tool verified; game parity FAIL with an 833 online long-interval overcredit after staggered driver expiries; I1/G9 integration owns follow-up.
