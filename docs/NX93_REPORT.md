# NX93 / NXWc — Online vehicle repair

Implemented and validated within the five-file allowlist. The final owned regression passes 50/50; the required I1 boot/coordinator checks pass 6/6. The completed selector has 20 failed assertions: nine are reproduced on the pinned base and classified `base/env`; eleven require changes to existing NX102, NX99 and NXWg tests/classifications outside this task's write set. Those gates remain intact, so this handoff is NO-GO.

Source facts SHA: `be619be7265ce107524cb4ee895279c330269e7e`. Admitted BASE and initial HEAD: `8f55e83e5a660867787931c04e04d47b28c4c721`. Initial local `noibo`: `3f9b2c2db091716b68e27d3ff288ad00defce11a` (recorded before edits; unused for comparisons). Branch: `mac/NXWc`.

Native worktree: `/Users/macstudio/hp-world-work/macq/wt/NXWc`. EVIDENCE: `/Users/macstudio/hp-world-work/jobs-out/NXWc`. INPUT: `/Users/macstudio/hp-world-work/jobs-out/NXWc/inputs/NXWc-in`. BASE is the admitted SHA above throughout. The input TAR's SHA256 is `5d24c6d74f8896f10b0c75e41202067aa5cdbcbe0118e8d3f710389bbc48b6ee`; the adjacent checksum and all ten SHA256SUMS entries passed before code work. Archive members were checked before extraction for traversal, links and special files; only regular input files/directories were extracted outside the repository under a 60-second alarm. No evidence archive was unpacked.

## Behavior and ownership

- `svc_repair.js` exports `SERVICE_KIND='repair'`, returns before host access when disabled, obtains the I1 job tables, builds the real G6 `mechanicPlugin` host, and calls the NXWg registration and route helpers. It adds no I1 participant or readiness wait.
- `createRepairServiceProvider` supplies callable `jobId:()=> 'sua_xe'`, `quote`, `verify`, and `deliver`. NXWg owns `svc_repair` reservations, trusted task/rank/context/minimum duration, immutable scoring evidence and consumption. Its submit path calls `bindOpenOrder` under the same q and persists the sole order ID in `task.boundOrderId`. The provider calls `readForQuote`, `readVerified` and `consume` using the caller's q. It implements no separate identity, route, reservation or registration mechanism.
- Targets contain `task_id` and `vehicle_id`. Quote reads the buyer-owned licensed fleet row and shared G9 `repairQuote`, rejects undamaged or foreign vehicles, and persists vehicle/condition/free plus task/buyer/seller identity. HTTP owner, price, quality and rank claims are rejected.
- Delivery re-locks the existing active account row under G11 q and re-reads the vehicle and free decision. Changed quote state yields `shop_changed`. It updates condition to 100 and wear carry to 0, increments fleet revision once, and sets the VN free-repair day only when free. Work consumption and these effects share G11's money/log transaction.
- The provider does not accrue or collect, call `applyFleet`/fleet commands, write money or receipt rows, or emit events. G11 writes `svc_buy`/`svc_wage`, stores the service receipt and emits completion only after commit. Passive cursor/remainder/day/earned/till/credit rows, unrelated vehicle fields and existing rental rows remain byte-equivalent as structured DB values.

## Fails-first and financial evidence

`regression-base.txt` records the new HTTP test before production edits: normal V2 directory boot, prepare 404, quote `503 {"error":"service_unavailable"}`. The assertion expected HTTP 200; this is a behavior failure, without missing imports or a fake provider.

Final owned evidence (`regression-final.txt`, also `regression.txt`): 50 tests passed, 0 failed, 0 skipped. All fifty also passed in the completed selector. Normal HTTP prepare → quote/start → mechanic submit → complete repairs once, with exactly one `svc_wage` and one paid `svc_buy`; completion replay adds neither effect nor payment. Both paid and free forced failures happen after actual delivery and wage insertion; full fleet, task, wallet, service and economy-aggregate snapshots return to their original values.

For condition 70, shared G9 quotes 18,000; 240 scored/order seconds at quality 1.25 pay the apprentice 16,250. A free condition-9 repair bills 0 and pays the same wage. Eight inline solo twins cover condition 0/9/10/70/99, free unused/used/previous-day and the 60,000 cap. All use shared `repairQuote` and the existing `js/v2/solo/fleet.js` with the real solo wallet.

The deliberate cursor difference is asserted: online preserves remainder 0.625 and its earlier accrual cursor; the existing solo fleet command advances accrual and resets remainder to 0. Repair price, condition, wear carry, revision and free-day effects match. Condition is excluded from passive capacity, so repair alone must not reset online fractional accrual.

The 16-case wage matrix uses four trusted ranks, real mechanic quality 1.25 or approximately 0.95, and bills 0 or 600. Starting the order 30 seconds after acceptance and completing 15 seconds after submit still pays only 210 seconds: `floor(min(verifiedMinutes*60,(submitted_at-created_at)/1000))`. Perfect-quality wages by rank are 14,218 / 18,593 / 23,333 / 27,708; lower-quality wages are 10,806 / 14,131 / 17,733 / 21,058. Each matches the existing `shiftPay`; changing the buyer bill leaves the wage identical.

Three counted repairs in one VN day succeed; the fourth quote/start is blocked by `pair_cap`; exact VN midnight restores three slots. Tests also cover account-wide emergency-free use, changes in condition/ownership/free eligibility, invalid/AFK/future/short/unbound/paid/reused or corrupted proof, transaction-level eligibility, insufficient funds, seller wallet cap, same-device exclusion, G2 finish/listOffers protection, replay, concurrent complete, and forced failure after delivery and wage insertion. Full snapshots prove rollback of fleet, work, wallet rows, receipts, service log/order and economy aggregates; paid rollback also undoes the buyer debit.

## Required out-of-scope updates

These eleven candidate-only assertions all pass in the pinned production base view. Exact final/base failure names, assertion frames and headers are recorded in `failure-comparison.json` and `failure-comparison-final.txt`.

| Owner/path | Assertions | Exact missing contract or trace |
|---|---:|---|
| NX102: `server/scripts/route_census.mjs`, existing `server/test/nx102_route_census.test.js` / fixtures | 6 | `unclassified_route`, listener `game`, method `POST`, mode `on`, template `/v1/services/repair/work`. The production ratchet and five dependent controls fail before their intended probes. These paths are explicitly denylisted. |
| NX99: `server/test/nx99_registration.test.js:30` | 1 | Expected providers `['eat','fleet_rental','ride']`; actual discovery correctly includes `repair`. Its hard-coded provider list needs its owner's update. |
| NXWg: `server/test/nxwg_boot.test.js:12` / `:28` / `:42` | 3 | The injected `svc_fixture` declares repair while discovery also loads real `svc_repair`: sorted `service_provider_registered`; reversed/shuffled `i1_link_duplicate:svc_repair`. |
| NXWg: `server/test/nxwg_work.test.js:379` | 1 | Its HTTP fixture injects another repair provider after normal discovery: `v2_feature_failed:svc_fixture`, caused by `service_provider_registered`. |

No existing adapter/test, census classification, reviewed ratchet, registration helper or integration coordinator was edited. Hiding the real provider or bypassing duplicate/coverage gates would violate this task. Actual normal directory discovery in the owned tests passes sorted, reversed and shuffled, including repair before services/service_tour; all stop with zero timers. The existing required I1b/I1a tests also pass unchanged.

## Base/env proof

`baseline-run.mjs` checked that HEAD remained BASE, verified all existing production bytes against BASE, temporarily moved only the two new owned production modules into EVIDENCE, ran only the eleven failed files, then restored both modules with SHA256 equality in `finally`. No ref, history or existing source file was rewritten. Evidence: `base-comparison.txt` and `base-targets.json`.

The failed-file base run completed with `TEST_SELECT pass=105 fail=9 files=11 ms=512738`. Eight failures match the candidate by test name, error and assertion frame. The base NX140 full-file run instead hit its unrelated RSS ceiling; the one isolated, unchanged synchronous case in `nx140-base-sync2.txt` then reproduced the candidate's exact `false !== true` at line 18. This supplies the ninth identical candidate failure. The initial isolated diagnostic failed before testing because its explicit evidence directory did not exist; that setup error is preserved in `nx140-base-sync.txt` and is not used as proof.

| Base/env cases | Count | Matching observation |
|---|---:|---|
| I1e activation cleanup; I1e internal cleanup | 2 | Missing `/proc` and `/proc/self/task/<pid>/children`. |
| NX07 migration 220/240 targets | 2 | Existing supervisor explicitly requires Linux and rejects `darwin`. |
| Pages plan and stubbed dry-run guard | 2 | Existing text-flow/source-context refusals under the unchanged HEAD. No real deployment or account login occurs. |
| I1a durable reopen | 1 | Missing Linux fixture prefix `/work/i1a-restart-XXXXXX`; no such directory was created. |
| NX90 claim replay | 1 | Same `403 not_eligible` versus expected replay snapshot at the same assertion. |
| NX140 synchronous fault replay | 1 | Same failed `minimizedReplay.verified` assertion, independently reproduced on BASE. |

These nine are `base/env` under the supplied Mac rule and are not the reason for NO-GO. The independent base-only NX140 RSS failure is retained, without attributing it to repair. The verdict is the eleven out-of-scope integration-test/classification updates above.

The existing I1e `/proc` census throws after spawning a test-only interval child, leaving handles open. In each affected run, only that exact recognized fixture and its child were killed after the test had already failed, with command identity and descendant ownership checked. The failed test was neither skipped nor changed. Ownership chains/hashes are in `owned-fixture-cleanup.jsonl`; the helper is `cleanup-i1e-fixture.py`.

## Validation commands and scope

Exact command arrays, timestamps, exit codes and evidence names are recorded in `commands.jsonl` and `commands.md`; setup/provenance details are in `setup-audit.md` and `base.txt`. All long commands use the verified attached deadline helper (the initial extraction uses a 60-second alarm). Native PGlite test processes run serially; no multi-connection PostgreSQL claim is made.

| Command (INPUT/EVIDENCE/BASE defined above) | Exit | Evidence/result |
|---|---:|---|
| `node "$INPUT/run-deadline.mjs" 60 node "$INPUT/verify-contracts.mjs" inputs` | 0 | `contracts-inputs.txt`: 10/10 |
| Same deadline/helper, `verify-contracts.mjs requires` | 0 | `contracts-requires.txt`: 16/16 before production edits |
| `node "$INPUT/run-deadline.mjs" 600 node --test --test-concurrency=1 server/test/nx93_repair.test.js` before production edits | 1 | `regression-base.txt`: HTTP 503 behavior witness |
| `node "$INPUT/run-deadline.mjs" 120 node "$INPUT/primer/test_select.mjs" --base "$BASE" --json` | 0 | `selection.json`: 245/1333, `full=false`; final JSON recheck in `selection-final.json` |
| `node "$INPUT/run-deadline.mjs" 1800 node "$INPUT/primer/test_select.mjs" --base "$BASE" --run` | 124 | `test_select.txt`: exact required first run reached the final world file, then hit its deadline; all NX93 tests had passed. No summary is invented for this timed-out run. |
| `node "$INPUT/run-deadline.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE" --run` | 1 | `test_select-host.txt`: completed all 245 files; literal line below. Both primer files have identical SHA256 in `primer-hashes.txt`. |
| `node "$INPUT/run-deadline.mjs" 600 node --test --test-concurrency=1 server/test/nx93_*.test.js` | 0 | `regression-final.txt`: 50/50, 0 skips |
| `node "$INPUT/run-deadline.mjs" 600 node --test --test-concurrency=1 server/test/i1b_boot.test.js server/test/i1a_coordinator.test.js` | 0 | `boot-orders.txt`: 6/6, 0 skips |
| `node "$INPUT/run-deadline.mjs" 1260 node "$EVIDENCE/baseline-run.mjs" 1200 node "$EVIDENCE/run-base-subset.mjs"` | 1 | `base-comparison.txt`: only the eleven failed files, restored source hashes |
| Isolated unchanged NX140 synchronous test under BASE, 660/600-second outer/inner deadlines, exact argv in log | 1 | `nx140-base-sync2.txt`: identical assertion at line 18 |
| `node "$INPUT/run-deadline.mjs" 60 node "$INPUT/verify-contracts.mjs" provides` | 0 | `contracts-provides-final.txt`: 4/4 |
| `node "$INPUT/run-deadline.mjs" 60 node "$INPUT/brand-changed.mjs" "$BASE"` | 0 | `brand-changed.txt`: `CHANGED_BRAND files=5 hits=0` |
| `node "$INPUT/run-deadline.mjs" 60 git diff --name-status "$BASE"` and `--stat "$BASE"` | 0 | `diff-name-status.txt`, `diff-stat.txt`: only the five named additions |
| `git diff --check "$BASE"`, scope check and report byte-parity check under 60-second deadlines | 0 | `diff-check.txt`, `scope-final.txt`, `report-parity.txt` |

Completed candidate selector, verbatim:

`TEST_SELECT pass=1814 fail=20 files=245 ms=1554610 skip=6`

No full suite was run. The two primer scripts' SHA256 is `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`. Intermediate fixture-writing/check failures and the first timeout remain in their original evidence files and the command log.

Inputs: PASS 10/10. Requires: PASS 16/16. Provides: PASS 4/4. Six required merge ancestors are verified against BASE and emitted as `NOIBO_MERGED` admission evidence in `requires-log-verified.txt`; they are not claimed to be literal commit-message markers.

Files owned: `server/src/game/v2/features/svc_repair.js`, `server/src/game/v2/service_repair.js`, `server/test/nx93_boot.test.js`, `server/test/nx93_repair.test.js`, `docs/NX93_REPORT.md`. No existing production file is modified. The native `NXWc_REPORT.md` is byte-identical to this report; final commit metadata and the clean branch check are in `commit.txt` and `git-status-final.txt`. The mandatory item-by-item review is `self_review.md`.

No installs, sub-agents, new flags, schema/ledger kinds, shared-rule/content edits, push, deploy, release, history rewrite or GPU work. World/render unchanged: diag, waterbfs and screenshots N/A. No real rendering/performance or multi-connection PostgreSQL claim follows from these native CPU/PGlite results. Feature work ended well before T+210; validation and handoff completed inside the 240-minute limit.

Owner questions: no new gameplay numbers or approvals are needed. The existing 600/point, 60,000 cap, condition <10 free repair once per VN day, three pair repairs and wage rules are reused unchanged. NX102, NX99 and NXWg owners need to update their existing classifications/fixtures through their own write sets before this change can pass the complete selected gate.

## Append-ready lessons

- Online repair must write only the repair fields under G11 q. G9's general fleet reducer also advances accrual and clears fractional remainder; copying that behavior would lose online passive entitlement despite condition having no effect on capacity.
- Synthetic service feature fixtures must reserve a service kind without colliding with normally discovered production providers. A real new provider exposes duplicate-registration failures in the existing NXWg fixture, while normal sorted/reversed/shuffled discovery remains valid.
- Route census classifications and hard-coded provider inventories need updates from their owners when a newly discovered feature adds a route/provider. Preserve these gates and hand off the exact missing classification rather than hiding the feature.
- Scored reservation time, submitted order time and later completion time differ. NXWg bounds paid seconds by the submitted interval after order creation; G11 then applies its existing integer/time/rank/quality wage rules.
- Compare actual reporter failures by case and assertion, not just total counts or raw child stdout. NX140 varied between its replay check and RSS check; the isolated BASE replay check was needed to prove the identical failure.

STATUS: NO-GO: eleven selected assertions require out-of-scope NX102, NX99 and NXWg classification/test updates

NXWcF (11/11/2026): đã merge `--no-ff fix/NXWc` không xung đột vào worktree riêng từ `noibo@229564a3c` (merge `b39806f3a`); phần sửa sau merge chỉ gồm test/fixture và đoạn báo cáo này, không sửa production. NX99 nhận thêm provider `repair`; fixture tiêm qua discovery dùng `photo`/`tour` chưa có provider thật vì kernel chỉ chấp nhận `repair/photo/tour`, còn fixture kernel độc lập vẫn kiểm tra `repair`. Giữ kiểm tra limiter chung giữa fixture và repair thật; ổn định fixture điểm ảnh 0,8 bằng cách quay camera 180° theo hướng task, giữ nguyên assertion (128/128 seed đạt, fixture cũ sai ở 25 seed). Census bổ sung POST `/v1/services/repair/work` ở V2 bật với bearer/account limiter, đủ sáu probe bảo vệ, không đổi `gaps.json`. Test hồi quy mới đỏ trên base vì inventory thiếu route, xanh trên nhánh sửa; cả tám tệp nghiệm thu `nx93_*`, `nx99_registration`, `nxwg_*`, `nx102_route_census`, `i1b_boot`, `i1a_coordinator` đạt 100/100, không bỏ qua. Lệnh `node C:/Users/Admin/hp-world-work/box-attach/primer/test_select.mjs --base 229564a3c313ef3134635265e19235fd3b5178f4 --run` hoàn tất dưới watchdog 3600 giây, chọn 253/1352 tệp (`full=no`): `TEST_SELECT pass=1860 fail=49 files=253 ms=2827095 skip=17`. Không sửa chín lỗi base/env lịch sử: sáu còn tái hiện, ba nhóm I1a durable reopen/NX90/NX140 xanh trong lượt này; 41 lượt lỗi bổ sung trên Windows đã tái hiện trên base. Hai lỗi mức tiến trình ở `admin_dot1` và `nx23_netprobe_lifecycle` không tái hiện khi chạy riêng: cả base và nhánh sửa đều đạt lần lượt 7/7 và 12/12; vẫn giữ nguyên hai lỗi trong số liệu selector. Log và đối chiếu ở `C:/Users/Admin/hp-world-work/phaseD/jobs/evidence/NXWcF/` (`test-select.txt`, `validation.json`, `acceptance-final.json`, các log `base-*`); hai lượt selector gián đoạn do thiếu dependency và thay watchdog được giữ riêng, không dùng làm kết quả cuối. Activities, API Board/cờ và câu cá/diều giữ nguyên; không push/deploy. STATUS: PASS NXWcF trong phạm vi test/fixture; selector còn lỗi ngoài phạm vi.
NXWcFccF (11/11/2026): gộp --no-ff fix/NXWcFcc từ noibo@baf18f49c; giữ cách noibo suy realKinds/expectedKinds và fixture repair tự lùi khi có provider thật; NX99 suy các svc_* từ SERVICE_KIND. Giữ census repair/work và regression đỏ trên base, xanh trên cây merge; bổ sung phân loại photo/work, tour/work đang có thật, không đổi gaps.json. Giữ fixture ảnh quay tương đối; oracle tài khoản bị xóa assert chính xác 401 unauthorized sau revoke. Tám tệp nghiệm thu nx93_*, nx99_registration, nxwg_boot, nxwg_work, nx102_route_census, i1b_boot, i1a_coordinator đạt 100/100, không skip. Production repair giữ nguyên từ nhánh merge; Activities “Đời sống phố / Câu cá & diều / Bàn cờ”, API Board cờ v1 và tách câu cá/diều giữ nguyên. Báo cáo: jobs-out/NXWcFccF/NXWcFccF_REPORT.md; không push/deploy.
