# NX316b — ClockSync giữ trạng thái khi đầu vào lỗi hoặc tràn số

Báo cáo ngày 17/11/2026. Nhánh riêng `nx316b`; BASE bất biến của hộp: `2f5963990ab1d62e7bf84cca774e9cd5c90cfa76`. Commit mã/test cuối: `840e75eb85b905de84f6473a255a91245304774f`. Commit báo cáo và FINAL_HEAD được ghi riêng trong `final-receipt.json` bên ngoài repo để tránh hash tự tham chiếu. Điều phối giữ merge runtime tới REL2_CUT; lượt này chỉ commit cục bộ.

## Vấn đề và bản sửa

BASE nhận `addSample(0,1000,Infinity)`, trả Infinity và đánh dấu synced với offset/lastLocal không hữu hạn. `serverNow(Infinity)` sau sync làm hỏng mốc slew về sau. Hai median cộng hai số hữu hạn trước khi chia có thể tạo Infinity.

`addSample` kiểm ba primitive hữu hạn bằng `Number.isFinite`, sau đó kiểm RTT hữu hạn không âm và offset hữu hạn trước mọi ghi vào ring, head/n/samples, target/applied/lastLocal hoặc scratch. Mẫu lỗi trả NaN và giữ nguyên toàn bộ own state, descriptor, danh tính buffer và byte kể cả `_idx`/`_tmp`. `serverNow` chặn local không hữu hạn/khác kiểu trước mọi ghi.

Helper nội bộ `midpoint(a,b)` dùng `(a+b)/2` khi tổng hữu hạn; chỉ khi tổng tràn mới dùng `a/2+b/2`. Dùng cùng phép tính cho midpoint local và hai even median, nhận được các mẫu cực trị hợp lệ thay vì loại bỏ chúng. Tổng hữu hạn tránh mất subnormal do chia từng số quá sớm. Không thêm export/API, field hay buffer cho instance; giữ cách cấp phát median có sẵn.

Constructor, toàn bộ day helpers và thân `serverNow` cho đầu vào hợp lệ giữ nguyên byte so BASE. Giữ window 32, chọn best 8 theo RTT, median offset, slew 0.005, snap khi lỗi >1000 ms, unsynced NaN và hành vi local lùi/bằng. Không đổi weather/game clock policy, PONG, route/opcode hay consumer.

## Môi trường và tái lập

Đọc primer `/work/attach/primer/PROJECT_PRIMER.md` trước tiên, CLAUDE.md và các mục KNOWLEDGE về clock/weather/kiểm thử liên quan; KNOWLEDGE chỉ đọc. Bắt đầu 08:31:41Z, feature hoàn tất trước T+80; hạn 10:21:41Z. Node v24.21.0, npm 11.19.0; PGlite 0.5.10, ws 8.22.0, pg 8.23.1, jose 6.2.12 từ dependency được cấp sẵn. Không cài gói, không thêm dependency, không account/DB ngoài hộp, không truy cập dữ liệu người chơi, không subagent.

Evidence gốc: `/work/evidence/NX316b/`; `command-inventory.json` lưu lệnh/exit/log, các `*.command.txt`, `*.exit` và stdout/stderr giữ nguyên. Tất cả lượt dài dùng `timeout -k 5s`, shell `set -o pipefail`. Worktree BASE cách ly dùng cùng dependency chỉ đọc; test mới chỉ được chép vào khi replay và được dọn trong finally.

## A1 — test trước source, BASE đỏ và bản sửa xanh

Oracle tự chứa `server/test/nx316b_clock_inputs.test.js` được viết và chạy trước khi sửa production. Một fixture cực trị ở lượt đầu được sửa thành lũy thừa hai biểu diễn chính xác, sau đó chạy lại BASE cả hai mode trước khi sửa source; giữ riêng log `*-initial`. Oracle cuối không đổi từ lượt đỏ cuối đến xanh và pinned replay; SHA256 `7f5d10bea14e8bdd5eb1c6a05c92139ccdd78050dac6e2963d09540bf6c713f4`.

| Lệnh từ gốc repo | BASE | Final | Evidence |
|---|---|---|---|
| `timeout -k 5s 180s node --test --test-concurrency=1 server/test/nx316b_clock_inputs.test.js` | exit 1; 1 pass / 12 fail | exit 0; 13/13 | `base-red-plain.*`, `green-plain.*` |
| `timeout -k 5s 180s node --import ./tests/net/register.mjs --test --test-concurrency=1 server/test/nx316b_clock_inputs.test.js` | exit 1; 1 pass / 12 fail | exit 0; 13/13 | `base-red-loader.*`, `green-loader.*` |

Primary đỏ đúng assertion giá trị trả về Infinity, không phải import/setup/timeout. Hai ca bắt buộc đỏ trên BASE: hai lần `(0,MAX,0)` làm target Infinity; hai lần `(0,0,MAX)` làm rttMedian Infinity. Final giữ chính xác MAX ở cả hai. Pinned BASE replay cùng oracle/mode/deps cho cùng 1 pass /12 fail mỗi mode (`base-pinned-red-*`, `base-pinned-replay.log`). Không skip/TODO hay oracle nới lỏng.

13 test bao phủ 108 lần từ chối NaN/±Infinity/khác kiểu ở mọi vị trí trên cold/warm, 16 negative/RTT overflow/offset overflow với endpoint hữu hạn, 36 local lỗi trên cold/warm; sync → Infinity local → mẫu hữu hạn → slew tiếp đúng. Có zero RTT, signed zero, epoch/monotonic, cực trị hữu hạn, cùng/trái dấu và subnormal; even offset/RTT median không tràn. Oracle độc lập 137 mẫu kiểm best8, skew/outlier, thống kê RTT và nhiều vòng ring, rồi reject/recover. Kiểm API/default/slew/snap/backward/equal và danh tính/kích thước bốn buffer.

1200 lượt interleaving xác định, seed in log `0x316b2026`, đối chiếu valid-only reference nhận cùng valid calls/times: 378 valid sample, 410 valid now, 388 sample bị loại và 218 now bị loại. Kiểm toàn trạng thái mỗi lượt; dung sai tuyệt đối ≤1e-6 ms và tương đối ≤1e-12; không tăng allocation của instance.

## A2 — consumer bắt buộc chỉ đọc

| CWD và lệnh chính xác | BASE / Final | Evidence |
|---|---|---|
| `/work/repo`: `timeout -k 5s 600s node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=180000 tests/ld_clock.test.mjs tests/weather.test.mjs` | mỗi lượt exit 0; 13/13 | `ro-base-client.*`, `ro-green-client.*` |
| `/work/repo/server`: `timeout -k 5s 600s node --test --test-concurrency=1 --test-timeout=180000 test/shared_misc.test.js` | mỗi lượt exit 0; 5/5 | `ro-base-server.*`, `ro-green-server.*` |

Không skip/TODO trong coverage A1/A2; ba tệp RO_TESTS tồn tại, chạy nguyên byte.

## A3 — selector và fallback có giới hạn: chưa đạt

Snapshot 2026-11-17T10:12:15.853233+00:00: graph có **810 tệp runtime**, 90 non-runtime (86 scanner, 4 name-only). Loại 12 entry live theo fallback được duyệt, còn **798 runtime cần coverage**; 640 tệp đã có kết quả lượt chạy và **158 còn thiếu**. Số đã chạy bao gồm kết quả đỏ, không phải tổng pass. Chi tiết từng path/reason/evidence và khoảng trống: `runtime-edges-authoritative.json`, `coverage-audit.json`. Có 20 file lỗi chưa phân loại xong/ENV-unresolved trong `required-unresolved.json`. Vì vậy A3 không đủ điều kiện GO.

Lệnh preview quy định là `timeout -k 5s 180s node /work/attach/primer/test_select.mjs --base "$BASE" --json --no-cache`, exit0. Lượt đầu chỉ test mới chọn89/2024 (`selector-test-first.json`); source+test chọn900/2024 (`selector-main.json`); thêm report vẫn900, zero added paths (`selector-with-report.json`). Tất cả `full:false`. Preview per-source clock chọn898; new-test-only chọn89, cùng cờ `--json --no-cache`, exit0. Không chạy FULL hay cả thư mục.

Preflight giữ đủ selected/reasons, chặn external PostgreSQL và browser live. 12 file dưới đây có syntax exit0, không tính browser/GPU là bằng chứng performance. Ba entry browser gián tiếp bị bỏ sót ở preflight đầu đã được ghi nhận, đóng tiến trình thuộc lượt này và chuyển sang safe syntax theo fallback:

- `server/test/j2_hello_final_lock_pg.test.js` — syntax exit 0; cạnh/reason gốc: `live-exclusions-final.json`.
- `server/test/pg_boot.test.js` — syntax exit 0; cạnh/reason gốc: `live-exclusions-final.json`.
- `tests/club_form.test.mjs` — syntax exit 0; cạnh/reason gốc: `live-exclusions-final.json`.
- `tests/gfx_gfx2fixa_draw.test.mjs` — syntax exit 0; cạnh/reason gốc: `live-exclusions-final.json`.
- `tests/lm/nx126_bvviettiep.test.mjs` — syntax exit 0; cạnh/reason gốc: `live-exclusions-final.json`.
- `tests/ltstadext_integration.test.mjs` — syntax exit 0; cạnh/reason gốc: `live-exclusions-final.json`.
- `tests/nq/nqfix1ffu_preview_layout.test.mjs` — syntax exit 0; cạnh/reason gốc: `live-exclusions-final.json`.
- `tests/v2/g17b_cups_tab_dom.test.mjs` — syntax exit 0; cạnh/reason gốc: `live-exclusions-final.json`.
- `tests/v2/nx276_needs_d2_glyphs.test.mjs` — syntax exit 0; cạnh/reason gốc: `live-exclusions-final.json`.
- `tests/v2/fixtures/nxjc/rendered.test.mjs` — syntax exit 0; cạnh/reason gốc: `live-exclusions-final.json`.
- `tests/gfx_xb2c_health_world_t1.test.mjs` — syntax exit 0; cạnh/reason gốc: `live-exclusions-final.json`.
- `tests/gfx_xb2c_health_world_t3.test.mjs` — syntax exit 0; cạnh/reason gốc: `live-exclusions-final.json`.

**Sửa phân loại trong QA:** lý do BFS đầu tiên chứa `=>`/`=>>` từng được dùng để phân loại168 scanner/732runtime. Kiểm lại graph chỉ qua import/run, bỏ read/scan/any, phát hiện82 file vẫn có đường runtime khác; đồng thời4 file first-reason khác không có đường runtime thuần. Kết quả đúng là810runtime/90non-runtime. Các syntax check trước đó không được tính coverage runtime cho82 file này. Cạnh đầy đủ được lưu trong `runtime-edges-authoritative.json`; `js/gfx/street_qa/plans.js` vẫn chỉ là registry đường dẫn, không cập nhật row/hash.

Sau JSON preview new-test-only non-FULL/offline, chạy đúng `timeout -k 5s 600s node /work/attach/primer/test_select.mjs --files server/test/nx316b_clock_inputs.test.js --run --no-cache`, exit124 tại `nx21_port_isolation`; giữ log thô. Có88 syntax check từ new-test selection và87 check bổ sung, tất cả0. Đối chiếu graph cuối chứng minh **90/90 non-runtime (86 scanner, 4 name-only)** đã syntax pass (`scanner-authoritative-coverage.json`). Các đường runtime còn lại được chạy bằng danh sách tường minh qua `runTests`, concurrency1 trong từng pool, per-test180000ms; helper per-file có timeout300s. Những lượt bị ngắt/timeout được đưa lại vào danh sách còn thiếu, không suy ra pass.

Áp lực RAM có nhiều SIGKILL và counter OOM tăng trong lúc test song song; đã chia lại pool và giảm số pool server. Log/trace ghi các lượt dừng143, timeout124 và file lặp lại để phục hồi. Không thay oracle, dependency, fixture hay production để né lỗi.

| Lượt | Exit | Kết quả file khi có manifest | Lệnh/evidence |
|---|---|---|---|
| `selector-newtest-run` | 124 | prefix/log thô; không suy ra tổng pass | `selector-newtest-run.command.txt`, `selector-newtest-run.log` |
| `selector-remaining-run` | 143 | prefix/log thô; không suy ra tổng pass | `selector-remaining-run.command.txt`, `selector-remaining-run.log` |
| `partition-root-resume` | 124 | prefix/log thô; không suy ra tổng pass | `partition-root-resume.command.txt`, `partition-root-resume.log` |
| `partition-v2` | 124 | prefix/log thô; không suy ra tổng pass | `partition-v2.command.txt`, `partition-v2.log` |
| `v2-resume` | 1 | 58 file exit0; 3 exit1; 0 ngắt/timeout | `v2-resume.command.txt`, `v2-resume.log` |
| `partition-server` | 143 | prefix/log thô; không suy ra tổng pass | `partition-server.command.txt`, `partition-server.log` |
| `partition-server-1` | 143 | prefix/log thô; không suy ra tổng pass | `partition-server-1.command.txt`, `partition-server-1.log` |
| `partition-server-2` | 143 | prefix/log thô; không suy ra tổng pass | `partition-server-2.command.txt`, `partition-server-2.log` |
| `srv-a` | 124 | 35 file exit0; 2 exit1; 1 ngắt/timeout | `srv-a.command.txt`, `srv-a.log` |
| `srv-b` | 124 | 19 file exit0; 3 exit1; 2 ngắt/timeout | `srv-b.command.txt`, `srv-b.log` |
| `srv-c` | 143 | 5 file exit0; 0 exit1; 1 ngắt/timeout | `srv-c.command.txt`, `srv-c.log` |
| `srv-c-resume-queue` | 124 | prefix/log thô; không suy ra tổng pass | `srv-c-resume-queue.command.txt`, `srv-c-resume-queue.log` |
| `partition-other` | 143 | prefix/log thô; không suy ra tổng pass | `partition-other.command.txt`, `partition-other.log` |
| `other-resume` | 1 | 57 file exit0; 4 exit1; 0 ngắt/timeout | `other-resume.command.txt`, `other-resume.log` |
| `final-replay` | TERM; wrapper không lưu exit | 36 file exit0; 2 exit1; 2 ngắt/timeout | `final-replay.command.txt`, `final-replay.log` |

Mỗi `*.command.txt` lưu đúng lệnh; `command-inventory.json` tập hợp lệnh/exit. Các lượt prefix không có summary được giữ nguyên. Tất cả 250 dòng literal tìm được từ log được lưu nguyên văn trong `TEST_SELECT_LITERALS.txt`, kèm nguồn/dòng trong `selector-literals.json`. Một lượt bounded chạy test mới và đủ3 RO_TESTS có literal:

```text
TEST_SELECT pass=31 fail=0 files=4 ms=3852
```

Các đỏ đã replay ở BASE bất biến, cùng deps/fixture và mode (filter tên chỉ dùng cho đúng assertion cũ, không lọc A1/A2):

| File | Assertion/nguồn lỗi | Phân loại và evidence BASE |
|---|---|---|
| `tests/v2/g3a_isolation.test.mjs` | NX21_UNKNOWN_EDGE: js/lm/index.js -> import('./' + file) @9343; possible target js/jobs4/port/crane.js | BASE-identical; exit1; `classification-progress.json` |
| `tests/v2/g3c_isolation.test.mjs` | NX21_UNKNOWN_EDGE: js/lm/index.js -> import('./' + file) @9343; possible target js/jobs4/port/crane.js | BASE-identical; exit1; `classification-progress.json` |
| `tests/v2/g4d_isolation.test.mjs` | 25 jobs4/food + shared/v2/jobs/food incoming files, expected [] | BASE-identical; exit1; `classification-progress.json` |
| `tests/doson_flagoff.test.mjs` | M1c boot byte proof requires local merge history: 1b03aa732954b515303fb628df0e794620528f0a | BASE-identical; exit1; `classification-progress.json` |
| `tests/pages/rgclean3f_slice.test.mjs` | fatal: path js/lm/bvviettiep.js exists on disk, but not in c189e81ceb28a6e4f6498526b72524ed6d7530d2 | BASE-identical; exit1; `base-replay-rgclean3f.log` |
| `tests/gfx_xb2a_provides.test.mjs` | js/gfx/kits/ao_geometry.js -> js/gfx/kits/dialects.js; actual false, expected true | BASE-identical; exit1; `base-replay-small-more.log` |
| `tests/gfx_xb9_mapping.test.mjs` | gear_kiosk:gear_kiosk:gear_gate_body; actual undefined, expected true | BASE-identical; exit1; `base-replay-small-more.log` |
| `tests/v2/nx34b_vehicle_templates.test.mjs` | missing60351fe1b63ffe550d243cd8e40ca925f8bc1599:js/v2/vehicle_kit.js and js/vehicles.js | BASE-identical; exit1; `base-replay-small-more.log` |
| `tests/ltstadafu_artifacts.test.mjs` | actual unresolved imports js/lm/index.js './' + file @9343 and js/lm/idle_build.js moduleURL @26204; expected[] | BASE-identical; exit1; `base-replay-pin-assertions.log` |
| `tests/v2/sevb_shelter.test.mjs` | fatal bad object5a3d75c049b1d2fd84a0b33dcd1f362f6671fd99; gitdiff status128 | BASE-identical; exit1; `base-replay-pin-assertions.log` |
| `tests/match4v4/c_flags.test.mjs` | missingf88fc05fb8abea1b40d748c4bdb3d3791c0a6a43:js/dot1.js; gitshow status128 | BASE-identical; exit1; `base-replay-cflags.log` |

Các file còn lỗi chưa có đối chứng/kết quả phục hồi đầy đủ; giữ ENV-unresolved, chưa kết luận NEW hay BASE-identical:

- `server/test/alert_admin.test.js` — partition-server.log: file worker failed.
- `server/test/audit_hello_closed_final.test.js` — partition-server.log: file worker failed.
- `server/test/m4_gateway.test.js` — srv-b-results.json: exit 1.
- `server/test/nx102_route_census.test.js` — srv-b-results.json: exit 124.
- `server/test/nx151_shop_world.test.js` — srv-a-results.json: exit 1.
- `server/test/nx170_actor_gate.test.js` — srv-b-results.json: exit 1.
- `server/test/nx176_jobs_limits.test.js` — srv-b-results.json: exit 1.
- `server/test/nx197_social_gate.test.js` — srv-a-results.json: exit 1.
- `tests/gfx_gbre_world.test.mjs` — selector-remaining-run.log: worker failed after 756775ms; alternative import/run path exists.
- `tests/gfx_patch_audit.test.mjs` — selector-remaining-run.log: file worker failed.
- `tests/lm/cifix105_oracles.test.mjs` — final-replay-results.json: exit 1.
- `tests/lm/cifix93_profile_budget.test.mjs` — partition-other.log: all-opt-in ledger T1/T3 failed.
- `tests/nq/nq13_integration.test.mjs` — other-resume-results.json: exit 1.
- `tests/nq/nqdanhnhan1.test.mjs` — other-resume-results.json: exit 1.
- `tests/nx38_generator_output.test.mjs` — final-replay-results.json: exit 124.
- `tests/pages/rgclean3j_slice.test.mjs` — partition-other.log: child status null !=0.
- `tests/pages/rgfixthcs_release.test.mjs` — partition-other.log: file worker failed.
- `tests/shuttle/a_ui.test.mjs` — other-resume-results.json: exit 1.
- `tests/v2/i1e_proof.test.mjs` — partition-v2.log: file worker failed.
- `tests/v2/nx76_phone_fixture_ownership.test.mjs` — v2-resume-results.json: exit 1.

Full danh sách runtime chưa hoàn tất nằm trong `coverage-audit.json`; không sửa oracle của chủ khác để làm xanh. Giới hạn timebox dành phần cuối cho cleanup, báo cáo, tự rà soát, commit và acceptance. Điều phối cần hoàn tất coverage/đối chứng còn thiếu trước merge runtime REL2_CUT.

## A4 — scope, contracts, census và kiểm tra tĩnh

WRITE_SET đúng ba tệp được phép; không incidental. Source SHA256 `f96f0e66402e6e88e381affb3049da454378ad380792d40f841af77269b795bb`. Năm REQUIRES và một PROVIDES được kiểm bằng regex trên source thực, export shape giữ nguyên. Cú pháp mỗi JS đổi dùng `timeout -k 5s 60s node --input-type=module --check < file`, exit 0. `git diff --check "$BASE"` và checker scope/hash/protected exit0; kiểm cuối bằng `timeout -k 5s 180s node /work/evidence/NX316b/static_checks.mjs`, lưu `static-checks.json/log/exit`.

Scoped census symbol/string thay đổi trong tests/server/test/tools: BASE 47 hit, final 108 hit ở 15 file; 14 file Read-only và test mới owned. Chi tiết từng hit/classification trong `consumer-classification.json` và census gốc; tools JS/MJS liên quan chỉ syntax check. Không sửa historical nx87, i18n baseline, registry hay oracle cũ. Hai runtime caller `js/net/net.js`, `js/net/net_worker.js` cùng protocol/codec/constants và clock/weather policy giữ nguyên; cú pháp consumer đạt. Không có route census bổ sung được chỉ định; zero route/opcode change được kiểm bằng phạm vi diff và byte source được bảo vệ.

Brand: gọi `scanBrandText`/`validateAllowlist` từ `tools/ci_brand_grep.mjs`, allowlist giữ nguyên. Cả ba file, gồm report cuối, đã kiểm không có hit (exit0) qua `static_checks.mjs`; allowlist và 17 file bảo vệ giống BASE. i18n chạy bounded `timeout -k 5s 600s node tools/check_i18n_js.mjs --ci --json` ở BASE/final, exit 0 cả hai, 1137 file /9031 finding có sẵn, clock 0, zero new finding (`i18n-comparison.json`). Không baseline rewrite, renderer/world change hay yêu cầu GPU.

## Chốt lượt và bàn giao

Đã dừng cây tiến trình QA sở hữu lúc 10:11:47Z bằng `timeout -k 5s 30s python3 /work/evidence/NX316b/stop_helpers.py`, exit0; 10 tiến trình nhận TERM, không cần KILL (`stop-helpers.json`). Lượt `final-replay` bị ngắt tại `cifix93_profile_budget`; wrapper bị dừng cùng cây nên không có exit cuối, không ghi giả exit0. Các prefix kết quả được giữ, paired BASE replay cuối chưa chạy. Counter OOM là bằng chứng giới hạn môi trường, không thay thế kết quả assertion.

Worktree BASE sạch đã gỡ bằng `timeout -k 5s 60s python3 /work/evidence/NX316b/cleanup_base.py`, exit0; chỉ unlink symlink dependency đã xác minh đích `/work/repo/server/node_modules`, không sửa dependency. `cleanup-base.json` ghi BASE/status/diff/exit. Bằng chứng ngoài repo khoảng12MB; không commit evidence.

Sau commit báo cáo, chạy `timeout -k 5s 180s node /work/attach/primer/accept_check.mjs --tag NX316b --no-tests --out /work/evidence/NX316b/acceptance.json`. Cờ `--no-tests` được công cụ hỗ trợ, dùng để giữ fallback có giới hạn và tránh chạy lại900selection có browser/PostgreSQL. Nó bỏ phần selector ở acceptance, không làm A3 đạt; warning/exit thực được ghi vào `acceptance.log/exit`, `final-receipt.json` và `self_review.md` sau commit. Tự rà soát cuối liệt kê mọi TASK/A1–A5, PASS/FAIL và lệnh/exit/evidence. FINAL_HEAD, diff/stat, clean status và hash ba file có trong receipt ngoài repo để tránh tự tham chiếu hash báo cáo.

## Rủi ro và giới hạn

Phạm vi chỉ chặn đầu vào ClockSync và sửa arithmetic trung bình; không đổi constructor policy. `serverNow` vẫn có thể trả kết quả không biểu diễn được nếu phép cộng local hợp lệ với applied hợp lệ tràn, đúng policy hiện hữu và ngoài yêu cầu đổi API. Chỉ guard local không hữu hạn/khác kiểu bảo đảm trả NaN không ghi trạng thái. Không mở rộng nhiệm vụ sang thời tiết, day helpers hoặc format mạng.

Các lỗi selector lịch sử hoặc môi trường phải có đối chứng rõ; không sửa fixture/oracle của chủ khác. Evidence giữ cả lượt timeout, setup race replay đầu và kiểm tra tài nguyên. Không merge/push/deploy/release; HOLD_MERGE thuộc điều phối.

## NX316b (2026-11-17)

Bài học sẵn để append KNOWLEDGE: kiểm primitive hữu hạn và toàn bộ giá trị dẫn xuất trước bất kỳ ghi state nào, kể cả ring cursor/scratch. Hai endpoint hữu hạn không bảo đảm phép trừ hay tổng hữu hạn; median chẵn cũng có thể tự tạo Infinity sau khi mẫu đã hợp lệ. Trung bình nên dùng tổng/chia khi tổng hữu hạn, fallback nửa từng số khi tổng tràn để giữ subnormal. Test rejection phải snapshot descriptor, identity và byte toàn bộ own state, xen invalid calls vào cùng valid-only timeline có seed, đồng thời giữ oracle độc lập cho selection/ring.

STATUS: NO-GO: A3 còn 158 runtime thiếu coverage và 20 file ENV-unresolved trong timebox; A1, RO_TESTS A2 và A4 đạt
