# B1PRE — economy sim re-check groups 1–5 + SOFT daily cap

Gói phân tích report-only hoàn tất; mọi tuning chỉ là đề xuất. BASE: `12b816af2785cc44de23abefaab163c4beb2313d`. Bắt đầu 13/11/2026 16:33:44 UTC; snapshot không có lịch sử/ref noibo ngoài BASE.

## PRECONDITION

Hoàn tất 16:34:44 UTC (T+1): 14/14 REQUIRES, REQUIRES_NOT và 5/5 SHA-256 prefix đạt. Lệnh `node -e` import `runSim(loadSimTables())` xác nhận mọi gate PASS và JSON-normalized deep-equal snapshot 06/11: **BASE sim reproduces 06/11**. n=1 tái hiện ECONOMY_SIM.md; không có trường stale. Chi tiết: precondition.json, base-reproduce.txt, base_sim.json.gz trong /work/evidence.

## Kết quả bàn giao

- Tiền nhóm n=1/2/3/4/5: +0/+10/+15/+20/+20%; job XP không tăng theo nhóm. Gate b/d PASS mọi nhóm; c PASS/PASS/FAIL/FAIL/FAIL vì living/active xuống dưới 15% ở nhóm 3–5. a/a2/e là mục tiêu solo, tham khảo dưới nhóm.
- Ngày thực của runSim không chạm trần ở cả 1440 profile-days mỗi n (6 profile × 2 ladder × 120). Không suy rộng kết quả quality 1/modifiers 0 sang MAX-STACK.
- Lưới hạng cố định đủ 560 ca; 129 ca chạm trần (113 tài khoản <72 giờ, 16 tài khoản ≥72 giờ). Markdown có 222 hàng: đủ 140 tổ hợp chu và mọi hàng chạm trần ở hạng khác. Chu xoay nghề 4 giờ MAX-STACK tối đa 3078000 đ, dưới trần 3500000 đ của tài khoản ≥72 giờ.
- Cả 129 ca chạm trần được tính lại với ca 360 giây; chênh lớn nhất +27090 đ (+1.425257%) tại n=4, cham_decay, MAX-STACK, <72 giờ, tho_ca. JSON tách sai số floor và phần trần.
- Bốn đề xuất số độc lập được đo trên clone. livingPerHour +15% hoặc groupMoney [0,0,0.08,0.10,0.12] đưa c về PASS trong các clone đo. softCapFactor 0.5→0.4 và decay từ phút 240 là 0.4→0.3 không đổi runtime vì hardcode; hiệu ứng thay hệ số được ghi rõ là model/needs code change. Không áp dụng tuning.

## Sản phẩm và hash tài liệu sinh

Chỉ thêm 5 tệp trong WRITE_SET: tools/v2/b1pre_sim.mjs, tests/v2/b1pre_sim.test.mjs, docs/v2/B1PRE_REPORT.md, docs/v2/b1pre_sim.json, docs/B1PRE_REPORT.md. Công cụ xuất runGroupScenarios và capProbe; import không đọc dữ liệu/ghi/chạy sim. CLI chỉ ghi hai tài liệu docs/v2 mới khi --write. JSON ổn định, thụt hai dấu cách và newline cuối. Báo cáo phân tích gồm đủ bảy phần, bảng nhóm, trần, talent XP, mọi gate và đề xuất có số đo/rủi ro.

| Tệp sinh | SHA-256 |
|---|---|
| docs/v2/B1PRE_REPORT.md | aa0fd73b461b06ceb30fa9f20bc8f2fba376cc6fa5047ad86351ccd58b245274 |
| docs/v2/b1pre_sim.json | 0563ca22f13396961a14f41ad8fe82b103ee26561b6a06b5d28bd9e2e6fe92d3 |

## Bằng chứng A1–A5

| Gate | Kết quả | Bằng chứng |
|---|---|---|
| A1 | PASS | Chỉ đúng 5 tệp mới trong WRITE_SET; diff frozen exit 0; năm full SHA đầu/cuối giống nhau. |
| A2 | PASS | Hai lần CLI --write bản cuối in cùng hai hash; generate-1.txt và generate-2.txt byte-equal. |
| A3 | PASS | Test mới 5/5, 30.649 giây <60; hồi quy yêu cầu final 44/44, 0 skip; BASE 39 pass +1 lỗi load do thiếu module B1PRE. Không có lỗi mới ở hồi quy yêu cầu. |
| A4 | PASS | Bảy phần; bảng n=1..5 có 5 dòng; JSON 560 ID duy nhất; bảng trần 222 hàng, đủ 140 chu và mọi hạng khác chạm; 129 shift checks; 11 hàng XP; bốn đề xuất đều có clone measurements (7 runSim) và hai model đối chứng. |
| A5 | PASS | softCapFactor có 3 dòng trong báo cáo; n=1 tái hiện nguyên ECONOMY_SIM.md và JSON 06/11. |

| Tệp frozen | SHA-256 đầu = cuối |
|---|---|
| content/v2/economy.json | d4f3c8c9ce69bf292e46f18a461e8c18c77c33375c574d9be92f5ab3757bab4a |
| docs/v2/ECONOMY_SIM.md | bd89bbd7a6d10d34a650ddaf684baaeb9301c0b561f0b9b7578b6b515310c086 |
| docs/v2/economy_sim_v2.json | 1c918e744253c270a1995463cd97a8f189b418c1331426bf2578705699bdb656 |
| tools/economy_sim_v2.mjs | 08d2ebe4e3bef5d089c2fe716621c56b3458aac7893b0648e290f09ddd16a4d8 |
| js/shared/jobs3.js | c75f839bd54a6026011c409b1893b480e3670a5f30e2bbc4e176cf27e2f00f1c |

## Lệnh tái hiện và hồi quy BASE/final

```sh
export BASE=12b816af2785cc44de23abefaab163c4beb2313d
node tools/v2/b1pre_sim.mjs --write
node --test tests/v2/b1pre_sim.test.mjs
node --test tests/v2/econ_targets.test.mjs tests/v2/nxzcap_daily_room.test.mjs tests/v2/i1f_cap.test.mjs tests/v2/s1_followup.test.mjs tests/v2/nx113_b1_report.test.mjs tests/v2/b1pre_sim.test.mjs
node /work/attach/primer/test_select.mjs --base "$BASE"
env -u CHROME_PATH -u PW_PATH TMPDIR=/work/evidence/scratch node /work/attach/primer/test_select.mjs --base "$BASE" --run
```

Lệnh hồi quy sáu tệp y hệt trên BASE và final: BASE 39/40 pass, chỉ thiếu tools/v2/b1pre_sim.mjs; final 44/44 pass. Test mới đỏ tại BASE chỉ bằng ERR_MODULE_NOT_FOUND của gói này; không dùng assertion fail khác làm chứng cứ. Log: regression-base.tap, regression-final.tap, b1pre-tests.tap, b1pre-base-final.tap và baseline-tree.json. Import guard ban đầu chặn cả source reads của ESM loader (4/5); đã sửa guard cho phép đọc module source và cấm data IO/mọi writer, sau đó 5/5. Đây là lỗi harness đã sửa, không gán thành env.

Selector final chọn 56/1716 tệp, full=no. Kết quả: `TEST_SELECT pass=709 fail=59 files=56 ms=3878164 skip=28`.
BASE replay có giới hạn: `TEST_SELECT pass=39 fail=19 files=12 ms=213209`. 13 tệp lỗi được xác nhận cũng lỗi trên BASE (NX21 chỉ ca focused); còn 3 tệp chưa xác nhận, liệt kê ở dưới. Không tuyên bố toàn bộ selector không có hồi quy.
Đã tạm chuyển đúng năm tệp mới ra scratch, xác nhận tracked tree bằng BASE và git status sạch, chạy BASE, rồi khôi phục tất cả và xác nhận hash trước/sau. NX21 chỉ chạy lại ca ordinary G3a/G3c consumers trên BASE; không chạy lại ma trận gần 17 phút.

## Env items và giới hạn kiểm định rộng

Hồi quy yêu cầu và test mới không skip. Các lỗi trong log selector rộng liên quan thiếu sharp/PGlite, AO kitGeometry cũ, các kiểm kê input Git/fixture, NX21_UNKNOWN_EDGE của dynamic import trong js/lm/index.js, và các watchdog/child timeout của test cũ. Tên assertion/nguyên nhân đầy đủ giữ trong test-select-final.txt; chỉ phân loại là lỗi có sẵn khi BASE replay xác nhận. Hai test rendered Chromium dùng nhánh env skip có sẵn do task cấm browser; lượt selector bỏ CHROME_PATH/PW_PATH. Không cài gói, chạy browser/GPU/network/fetch hay sub-agent; không kết luận hiệu năng.

| Tệp selector báo lỗi | BASE |
|---|---|
| `tests/e10_hermetic_census.test.mjs` | FAIL khi chạy lại nguyên tệp |
| `tests/gfx_ao1a_bake.test.mjs` | FAIL khi chạy lại nguyên tệp |
| `tests/gfx_gbdc_decal_gen.test.mjs` | FAIL khi chạy lại nguyên tệp |
| `tests/gfx_x0es2_publication.test.mjs` | FAIL khi chạy lại nguyên tệp |
| `tests/gfx_x0es3_repairs.test.mjs` | FAIL khi chạy lại nguyên tệp |
| `tests/net/nx79_road_scope_lifetime.test.mjs` | Chưa xác nhận trên BASE; không phân loại đã có sẵn |
| `tests/nx87_overlap_fixture_contract.test.mjs` | Chưa xác nhận trên BASE; không phân loại đã có sẵn |
| `tests/qa/nx153_telemetry.test.mjs` | FAIL khi chạy lại nguyên tệp |
| `tests/qa/nx182_gdd_trace.test.mjs` | FAIL khi chạy lại nguyên tệp |
| `tests/v2/g3a_isolation.test.mjs` | FAIL khi chạy lại nguyên tệp |
| `tests/v2/g3c_isolation.test.mjs` | FAIL khi chạy lại nguyên tệp |
| `tests/v2/g4d_isolation.test.mjs` | FAIL khi chạy lại nguyên tệp |
| `tests/v2/g7_schema.test.mjs` | FAIL khi chạy lại nguyên tệp |
| `tests/v2/nx07_migration_scope.test.mjs` | FAIL khi chạy lại nguyên tệp |
| `tests/v2/nx21_port_isolation.test.mjs` | FAIL ca ordinary consumers; ma trận khác chưa đối chiếu |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | Chưa xác nhận trên BASE; không phân loại đã có sẵn |

Để giữ hạn chốt, đã gửi SIGTERM tới đúng worker fixture hiệu chỉnh âm thanh ở 2026-11-13T17:56:09.776375+00:00; selector sau đó vẫn ghi ca này PASS (409577 ms). Vì có tác động bên ngoài, không dùng PASS đó làm bằng chứng kiểm định. Số tổng selector giữ nguyên nguyên văn; hành động/đường dẫn/PID có trong selector-interruption.json.

Kiểm nghiệm thu hình thức sau commit dùng --no-tests để không lặp selector kéo dài và không khởi chạy full sim sau T+70; toàn bộ lượt test thực tế có log riêng. Không tuyên bố đã lặp toàn bộ selector trên BASE.

## Thời gian và bằng chứng

PRECONDITION T+1; implementation cuối trước T+65; các lượt sim cuối hoàn tất 17:32:19 UTC (T+59), không bắt đầu full sim sau T+70. Bản báo cáo đầu đã ghi ở T+81.07 (<85), bằng chứng report-issued-before85.json; bản cập nhật đối chiếu BASE ghi 2026-11-13T18:01:08.610Z, dùng 87.41 phút. Dữ liệu/log: acceptance-evidence.json, final-summary.json, final-verification-timing.json, pacing-cap-hits.json, freeze-end.json, generate-1.txt, generate-2.txt và các TAP/selector nêu trên trong /work/evidence. Scratch được xóa sau khi khôi phục tệp và kiểm định. Hash commit và kiểm tra cuối ghi commit.json, accept-check.json; một commit theo subject/trailer yêu cầu, không push.

GO xác nhận hoàn tất gói phân tích report-only; tuning và cân bằng live vẫn do chủ dự án quyết định. Giới hạn selector rộng được công khai ở trên.

STATUS: GO
