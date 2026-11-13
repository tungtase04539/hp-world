# RADMITSIM — mô phỏng luật nhận ô vòng nhà

BASE: `eb522ca8426a6c58050d71fd6d37bd8ea11c1552` (snapshot một commit của noibo trong hộp). Ngày thực hiện: 2026-11-13.

Hoàn tất bộ mô phỏng phục vụ câu hỏi Q1 với 2.160 hàng: 5 profile × 6 luật × 4 bán kính × (hàng tổng hợp + 8 vị trí) × 2 kịch bản. `claim:"none"`; vòng nhà giữ O0/OFF. **simulation, not a fit, not an approval**. Merge vẫn do orchestrator giữ tới REL1711_CUT; commit này chỉ bàn giao công cụ, tài liệu và kiểm thử. Không có phê duyệt chủ dự án, quyết định Q1/RADMIT, kết luận K1 hoặc thay đổi runtime.

Apple M5 Ultra Metal, not phone, not laptop. Đây là nhãn của đầu vào đã đo trước; lượt này không mở browser, không đo GPU/FPS, không cài gói hoặc dùng mạng.

## Kết quả chính

T3 r315: xb8b2 combined nhận **0 ô**; xb8b2BudgetOnly và racct nhận **6 ô**; Q1 nhận **7 ô p95 / 4 ô dense**; q1strict nhận **0**; NB4 nhận **4** trong hàng tổng hợp. Các giá trị prototype đều khớp, sai số phần phân số ≤1e-6, không điều chỉnh hằng số theo kết quả.

Q1 thay cách tính phần tăng của vòng nhà: quỹ riêng 12 ô / 60 calls / 150.000 tris / 64 MiB hình học, cộng card một lần ở kiểm tra toàn khung. Cột cũ giữ nguyên phép replica và cả phần môi trường water + sky + HLOD/shared. Cột racct giữ replica nhưng chỉ water + sky trong envUsed; HLOD/shared vẫn nằm trong khung OFF. Không nhập ring_account.mjs.

Luật cũ bị combined.bytes và combined.tris vì môi trường đã vượt phần cấp phát chung trước khi nhận ô. Cột chỉ ngân sách/racct T3 bị budget.calls=32. Q1 không khóa phần tăng chỉ vì một metric OFF đã vượt sẵn; metric đó vẫn được ghi preExistingOver và withinBudget=false. q1strict cho thấy kết quả khi phần vượt sẵn cũng khóa nhận ô.

## T3 — số ô và giới hạn

Hàng tổng hợp đặt tại ringPosition do worstNeedCells trả về; các khoảng là tám vị trí thực trong ring_frame. Mỗi ô có cùng giá p95 hoặc dense của kịch bản. Binding là lý do từ chối ứng viên: hết nhu cầu có thể không có binding dù vừa chạm trần. Replica gốc gộp chẩn đoán lượt budget-only/combined, đúng hợp đồng nhập trực tiếp.

| Luật | Bán kính m | Tổng hợp p95 / dense | Tám vị trí min–max p95 / dense | Chặn p95 ; dense |
|---|---:|---|---|---|
| xb8b2 | 220 | 0 / 0 | 0–0 / 0–0 | combined.bytes, combined.tris ; combined.bytes, combined.tris |
| xb8b2 | 315 | 0 / 0 | 0–0 / 0–0 | budget.calls, combined.bytes, combined.tris ; budget.calls, combined.bytes, combined.tris |
| xb8b2 | 400 | 0 / 0 | 0–0 / 0–0 | budget.calls, combined.bytes, combined.tris ; budget.calls, combined.bytes, combined.tris |
| xb8b2 | 450 | 0 / 0 | 0–0 / 0–0 | budget.calls, combined.bytes, combined.tris ; budget.calls, combined.bytes, combined.tris |
| xb8b2BudgetOnly | 220 | 4 / 4 | 1–3 / 1–3 | đủ ô yêu cầu ; đủ ô yêu cầu |
| xb8b2BudgetOnly | 315 | 6 / 6 | 5–6 / 5–6 | budget.calls ; budget.calls |
| xb8b2BudgetOnly | 400 | 6 / 6 | 6–6 / 6–6 | budget.calls ; budget.calls |
| xb8b2BudgetOnly | 450 | 6 / 6 | 6–6 / 6–6 | budget.calls ; budget.calls |
| racct | 220 | 4 / 4 | 1–3 / 1–3 | đủ ô yêu cầu ; đủ ô yêu cầu |
| racct | 315 | 6 / 6 | 5–6 / 5–6 | budget.calls ; budget.calls |
| racct | 400 | 6 / 6 | 6–6 / 6–6 | budget.calls ; budget.calls |
| racct | 450 | 6 / 6 | 6–6 / 6–6 | budget.calls ; budget.calls |
| q1 | 220 | 4 / 4 | 1–3 / 1–3 | đủ ô yêu cầu ; đủ ô yêu cầu |
| q1 | 315 | 7 / 4 | 5–7 / 4–4 | đủ ô yêu cầu ; tris |
| q1 | 400 | 9 / 4 | 9–9 / 4–4 | đủ ô yêu cầu ; tris |
| q1 | 450 | 12 / 4 | 9–9 / 4–4 | đủ ô yêu cầu ; tris |
| q1strict | 220 | 0 / 0 | 0–0 / 0–0 | preExistingOver.calls ; preExistingOver.calls |
| q1strict | 315 | 0 / 0 | 0–0 / 0–0 | preExistingOver.calls ; preExistingOver.calls |
| q1strict | 400 | 0 / 0 | 0–0 / 0–0 | preExistingOver.calls ; preExistingOver.calls |
| q1strict | 450 | 0 / 0 | 0–0 / 0–0 | preExistingOver.calls ; preExistingOver.calls |
| q1nb4 | 220 | 4 / 4 | 1–3 / 1–3 | đủ ô yêu cầu ; đủ ô yêu cầu |
| q1nb4 | 315 | 4 / 4 | 1–3 / 1–3 | radius ; radius |
| q1nb4 | 400 | 2 / 2 | 1–3 / 1–3 | radius ; radius |
| q1nb4 | 450 | 4 / 4 | 1–3 / 1–3 | radius ; radius |

NB4 thu bán kính về 220 m tại cùng vị trí. Vì hàng tổng hợp r400 dùng pha đạt cực đại của r400, sau khi thu về r220 còn 2 ô tại pha đó; đây không phải cực đại riêng 4 ô của r220. Không thay vị trí để làm tăng số nhận.

## T2 — chỉ tham khảo, vẫn OFF theo K7

Các hàng Q1 của T2 dùng cùng trần đề xuất T3 và đều informational:true. T2 OFF hiện vượt cả calls và bytes; q1/q1nb4 ghi cờ và chỉ xét phần trần còn áp dụng, q1strict chặn. Không dùng các số tham khảo để bật T2 trong wave 2.

| Luật | Bán kính m | Tổng hợp p95 / dense | Tám vị trí min–max p95 / dense | Chặn p95 ; dense |
|---|---:|---|---|---|
| xb8b2 | 220 | 0 / 0 | 0–0 / 0–0 | combined.bytes, combined.tris ; combined.bytes, combined.tris |
| xb8b2 | 315 | 0 / 0 | 0–0 / 0–0 | budget.calls, combined.bytes, combined.tris ; budget.calls, combined.bytes, combined.tris |
| xb8b2 | 400 | 0 / 0 | 0–0 / 0–0 | budget.calls, combined.bytes, combined.tris ; budget.calls, combined.bytes, combined.tris |
| xb8b2 | 450 | 0 / 0 | 0–0 / 0–0 | budget.calls, combined.bytes, combined.tris ; budget.calls, combined.bytes, combined.tris |
| xb8b2BudgetOnly | 220 | 4 / 4 | 1–3 / 1–3 | đủ ô yêu cầu ; đủ ô yêu cầu |
| xb8b2BudgetOnly | 315 | 5 / 5 | 5–5 / 5–5 | budget.calls ; budget.calls |
| xb8b2BudgetOnly | 400 | 5 / 5 | 5–5 / 5–5 | budget.calls ; budget.calls |
| xb8b2BudgetOnly | 450 | 5 / 5 | 5–5 / 5–5 | budget.calls ; budget.calls |
| racct | 220 | 4 / 4 | 1–3 / 1–3 | đủ ô yêu cầu ; đủ ô yêu cầu |
| racct | 315 | 5 / 5 | 5–5 / 5–5 | budget.calls ; budget.calls |
| racct | 400 | 5 / 5 | 5–5 / 5–5 | budget.calls ; budget.calls |
| racct | 450 | 5 / 5 | 5–5 / 5–5 | budget.calls ; budget.calls |
| q1 | 220 | 4 / 4 | 1–3 / 1–3 | đủ ô yêu cầu ; đủ ô yêu cầu |
| q1 | 315 | 7 / 4 | 5–7 / 4–4 | đủ ô yêu cầu ; tris |
| q1 | 400 | 9 / 4 | 9–9 / 4–4 | đủ ô yêu cầu ; tris |
| q1 | 450 | 12 / 4 | 9–9 / 4–4 | đủ ô yêu cầu ; tris |
| q1strict | 220 | 0 / 0 | 0–0 / 0–0 | preExistingOver.bytes, preExistingOver.calls ; preExistingOver.bytes, preExistingOver.calls |
| q1strict | 315 | 0 / 0 | 0–0 / 0–0 | preExistingOver.bytes, preExistingOver.calls ; preExistingOver.bytes, preExistingOver.calls |
| q1strict | 400 | 0 / 0 | 0–0 / 0–0 | preExistingOver.bytes, preExistingOver.calls ; preExistingOver.bytes, preExistingOver.calls |
| q1strict | 450 | 0 / 0 | 0–0 / 0–0 | preExistingOver.bytes, preExistingOver.calls ; preExistingOver.bytes, preExistingOver.calls |
| q1nb4 | 220 | 4 / 4 | 1–3 / 1–3 | đủ ô yêu cầu ; đủ ô yêu cầu |
| q1nb4 | 315 | 4 / 4 | 1–3 / 1–3 | radius ; radius |
| q1nb4 | 400 | 2 / 2 | 1–3 / 1–3 | radius ; radius |
| q1nb4 | 450 | 4 / 4 | 1–3 / 1–3 | radius ; radius |

T2M/T1/T0: Q1, q1strict, q1nb4 là n/a (admitted=null); ba luật cũ vẫn tính trong JSON và RING_ADMIT.md. T0 dùng SHARES của T1 cùng BUDGET của T0.

## Giá ô, môi trường và khung OFF

needCells theo worstNeedCells: r220=4, r315=7, r400=9, r450=12; khớp ring_frame.worstNeedCells. Các ứng viên của từng vị trí dùng discCells, giới hạn theo key sectors; d đo tới điểm gần nhất của ô vuông 450 m. T3 r315 tại ring_1..ring_8: 7,7,5,6,7,7,7,5.

| Profile | Env calls / tris / bytes | Water+sky calls / tris / bytes | Giá ô calls / tris / bytes |
|---|---|---|---|
| T3 | 22 / 1773459 / 414133398 | 4 / 9610 / 22681893 | 5 / 8055 / 2988370 |
| T2 | 22 / 1773459 / 303959318 | 4 / 9610 / 22640293 | 5 / 8055 / 2988370 |
| T2M | 15 / 449971 / 82804118 | 4 / 9610 / 7212869 | 4 / 7938 / 2928732 |
| T1 | 15 / 449971 / 66289050 | 4 / 9610 / 4853577 | 4 / 7938 / 2928732 |
| T0 | 8 / 287662 / 51035265 | 4 / 9610 / 3795397 | 1 / 7883 / 2867124 |

Môi trường calls/tris dùng synchronizedP95 trên tổng water+sky+HLOD của từng frame, không cộng percentile rời. Bytes lấy allocation.allocatedBytes; phần split sky/water/hlod/shared được giữ trong JSON. Hệ số dense = max ledgerT3Tris / perCell.T3.tris = 30490/8055 = 3.7852265673494725. Chỉ tris và bytes tăng; calls giữ nguyên.

| Profile | OFF calls / tris | OFF MiB | Unsized bytes cộng vào proxy | memoryLowerBound |
|---|---|---:|---:|---|
| T3 | 828 / 3312105 | 1239.660355568 | 11184812 | false |
| T2 | 831 / 3235148 | 1123.643263817 | 11184812 | false |
| T2M | 987 / 2062915 | 391.622338931 | null (chưa đo) | true |
| T1 | 986 / 2062914 | 378.120065371 | null (chưa đo) | true |
| T0 | 682 / 1589991 | 351.562899272 | null (chưa đo) | true |

T3 r315 cần 7 ô: p95 35 calls / 56385 tris / 19.949522 MiB; dense 35 / 213430 / 75.513461 MiB. Dense chỉ nhận 4 ô: 4×30490=121960 tris; ô thứ năm cần 152450 tris, vượt 150000.

T3 OFF là 828 calls (>650), 3312105 tris, 1239.660355568 MiB (=1228.993688 MiB logic +11184812 bytes thu hồi). Quỹ cũ T3: 32 calls / 300000 tris / 161061273.600000024 bytes; cells=20, radius=900. Card runtime cộng một lần: 0.15625 MiB, ngoài trần hình học 64 MiB.

T3 Q1 p95 r315 sau phần tăng: 863 calls / 3368490 tris / 1259.766128 MiB. passesApplicableChecks=true nhưng withinBudget=false do calls đã vượt sẵn. Đây không phải chứng minh toàn khung vừa ngân sách.

## Đầu vào và tính tái lập

Tất cả tám prefix SHA đã nêu trong đề khớp. Sáu JSON được đọc từ repo; năm nguồn dùng lại cũng có SHA. ring_budget.mjs và ring_frame_lib.mjs chỉ được nhập và giữ nguyên byte. Không ghim SHA ring_budget trong test.

| Đường dẫn | SHA-256 |
|---|---|
| docs/gfx/rb1_gpu.json | c7ac630e1cb1ad1b78b5a1c485071e9d49b278d251f860af941b0aaf11b8a09b |
| docs/gfx/rb1_options.json | 4b7f443b44acaa259ee0648eb9d948cddfae65b9461ded73efb33f02a1842ac0 |
| docs/gfx/ring_cards.json | 3089abef5dbd9f8418a65f24cb38ad0b3654253cd6a7d466d61237e648217c68 |
| docs/gfx/ring_env_mac.json | 4fa86f554f79a14aad9c550920a39c0f5627192b7c2f57a41f19b4aa03738825 |
| docs/gfx/ring_frame.json | 6ea525035756c1514342d25f4a72920b58fb1592bf1c747a29ca65bd168d5028 |
| js/cityx_policy.js | d2791e7f45969665e3848c6d0aa2b71ce216c58cd4e2859266055cc4bfd9b0bd |
| js/gfx/budget.js | 7ed942afa76e05c83262ee9407024132ead22a5681489f86690989aee12d4461 |
| tools/data/ring/sectors.json | 51797e4bac2b9b70ade5734266132fa9123eed85346a05c0507891e7174ed768 |
| tools/gfx/ring_budget.mjs | 69f0a19180e3c5e78759dd072cdbb6f2810d326d5096db2a89984891bd9015ea |
| tools/gfx/ring_frame_lib.mjs | 3ecdcac94e761488b813d17db47c32b0196d39f5a082723883104a17c7fa027b |
| tools/gfx/ring_regions.mjs | a6a874c0d1a95c208738e7507c3a4a55f9bbfcebaa884c24858c0dddb68355e1 |

loadInputs là bộ đọc đầu vào; các phép admit/simulate/render/serialize không đọc tệp hoặc đổi dữ liệu đầu vào. CLI --check chỉ đọc tài liệu đích để so sánh. Thiếu hoặc sai dữ liệu tạo lỗi có tên trường; admitted=null khi API không thể tính, không lấp 0/NaN. Import im lặng; hai lần chạy cho byte giống nhau. Markdown sinh lại có LF, 11446 bytes (<48 KiB), không timestamp, đường dẫn máy hoặc tên người dùng.

## Kiểm tra và bằng chứng

Bằng chứng trong OUT=/work/evidence. Setup: `set -o pipefail`; `dl(){ timeout -k 5 "$@"; }`. Các lượt kiểm tra cuối gỡ CHROME_PATH/PW_PATH để tuân thủ lệnh cấm browser; chỉ các test browser kế thừa được gate môi trường của chính chúng ghi skip. Test mới không skip/todo. Lượt selector đầu đã dừng trước nhóm browser (selector-initial-stop.json xác nhận không browser chạy); log được giữ, không dùng làm kết quả cuối.

| Cổng | Lệnh / exit / bằng chứng |
|---|---|
| A0 | `git show "$BASE":<path>` + JavaScript RegExp m qua check_inputs.py; requires.json: 16/16 PASS; inputs.json: SHA và prefix khớp; exit 0. Đã đọc primer, CLAUDE.md, KNOWLEDGE.md phần ring/gfx và 8e, RFRAME_REPORT.md, RING_FRAME.md, RB1_REPORT.md. |
| A1 BASE đỏ | Detached BASE + duy nhất test mới: `dl 300 node --test --test-reporter=tap --test-concurrency=1 tests/ring_admit_sim.test.mjs`; exit 1, lỗi đầu đúng `RADMITSIM ring_admit_sim.mjs missing simulate`; không lỗi import/cú pháp, 0 skip. red.tap. |
| generate-reviewed | `node tools/gfx/ring_admit_sim.mjs --json /work/evidence/ring_admit.json`; exit 0; generate-reviewed.log. |
| check-reviewed-1 | `node tools/gfx/ring_admit_sim.mjs --check`; exit 0; check-reviewed-1.log. |
| check-reviewed-2 | `node tools/gfx/ring_admit_sim.mjs --check`; exit 0; check-reviewed-2.log. |
| recompute-reviewed | `node /work/evidence/recompute.mjs`; exit 0; recompute-reviewed.log. |
| final-reviewed | `node --test --test-reporter=tap --test-concurrency=1 tests/ring_admit_sim.test.mjs`; exit 0; final-reviewed.log. |
| final-preload | `node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/ring_admit_sim.test.mjs`; exit 0; final-preload.tap. |
| regression-reviewed | `node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/ring_admit_sim.test.mjs tests/gfx_rframe.test.mjs tests/gfx_rb1_table.test.mjs tests/gfx_rb1_lib.test.mjs tests/gfx_rs5_ring_cards.test.mjs tests/nx207r_ring_options.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/asset1_brand_grep.test.mjs`; exit 1; regression-reviewed.log. |
| brand | `node tools/ci_brand_grep.mjs`; exit 0; brand.log. |
| selector-final | `node /work/attach/primer/test_select.mjs --base eb522ca8426a6c58050d71fd6d37bd8ea11c1552 --run --no-cache`; exit 124; selector-final.log. |
| selection-final | `timeout -k 5 180 node /work/attach/primer/test_select.mjs --base eb522ca8426a6c58050d71fd6d37bd8ea11c1552 --json --no-cache`; exit 0; selection.json + selection-final-stderr.log. |
| regression-base | `node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_rframe.test.mjs tests/gfx_rb1_table.test.mjs tests/gfx_rb1_lib.test.mjs tests/gfx_rs5_ring_cards.test.mjs tests/nx207r_ring_options.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/asset1_brand_grep.test.mjs`; exit 1; regression-base.log. |
| selection-base | `node /work/attach/primer/test_select.mjs --base eb522ca8426a6c58050d71fd6d37bd8ea11c1552 --files-from /work/evidence/changed-files.txt --json --no-cache`; exit 0; selection-base.log. |
| selector-base | `node /work/attach/primer/test_select.mjs --base eb522ca8426a6c58050d71fd6d37bd8ea11c1552 --files-from /work/evidence/changed-files.txt --run --no-cache`; exit 124; selector-base.log. |

**A4 chưa đạt:** selector final hết 2400 giây, exit 124, bị ngắt tại tests/v2/nx75_migration_fixture_lifetime.test.mjs và không có dòng TEST_SELECT tổng kết. selector-final-timeout.json lưu biên nhận; không suy ra pass/fail cho các nhóm chưa chạy. Trạng thái NO-GO là do kiểm chứng chưa hoàn tất, không phải quyết định chính sách Q1/RADMIT.

Để đóng A4, cần hoàn tất test_select --run với cùng bộ chọn full=false và đối chiếu mọi lỗi theo tên ở BASE trong môi trường có cùng các gói đã cấp. Các nhóm chưa chạy không có kết quả nghiệm thu; không dùng kiểm tra metadata sau commit để thay thế lượt này.

BASE sạch không chứa test mới sau A1; selection-base.json có 54/1715 tệp, full=false, khác danh sách cuối duy nhất test RADMITSIM mới (55/1716). Bản log selection-base.log giữ nguyên INFO + JSON; bản .json chỉ chuẩn hóa phần JSON để đọc được. Worktree không tự có server/node_modules được cấp: trước nhóm v2 đã nối đường chỉ đọc ngoài repo tới đúng cây gói sẵn có, không cài/copy. Ba lỗi BASE thiếu sharp trước khi nối được ghi riêng trong base-dependency-mapping.json, không dùng để gán lỗi final là kế thừa. Symlink này bị gỡ cùng worktree, không thuộc patch/bằng chứng mang ra.


Giới hạn timeout: generate/check/recompute/test mới 300 s; named regression 1800 s; brand 300 s; selection JSON 180 s; selector --run 2400 s. Không chạy full suite. Phép tái tính độc lập đọc JSON thô và nhập các export cũ, không nhập simulator: recompute.mjs/recompute.json, 96/96 trường hợp T3 ở mọi bán kính, worst-case và ring_5 (14,-15), cả p95/dense, gồm cả cột budget-only bổ sung. So sánh admitted/keys/used/binding/need/coversNeed/OFF/projected frame; tất cả khớp.

**A4 chưa đạt:** selector cuối hoặc selector BASE không hoàn tất trong giới hạn bắt buộc. Không có dòng TEST_SELECT tổng kết thì không thể xác nhận toàn bộ lỗi là kế thừa; NO-GO dù kiểm thử mới và phép tính độc lập đạt. Exit 124 là timeout, không được đổi thành đạt.

Đối chiếu lỗi kế thừa: FAIL. Chi tiết theo tên test và signature ở base-comparison.json.

- named: final có 3 tên lỗi; BASE tái hiện 3 tên lỗi; tên lỗi mới: 0.
- selector: final có 42 tên lỗi; BASE tái hiện 47 tên lỗi; tên lỗi mới: 0.

Các tên lỗi final đã tái hiện theo tên ở BASE (không sửa ngoài WRITE_SET):

- AO1a: generated default data imports inertly and validates against current real inputs
- CRLF-text / G3a
- CRLF-text / G3c
- E10 every pinned Git, host or box input declares its environment contract
- G3a current port integration boundary: default graph, flag, inert imports and contracts
- G3c current port integration boundary: default graph, flag, inert imports and contracts
- G4D I1 incoming edges stay behind the verified off graph
- NX07 migration scope: migration 220 target accepts current catch-up
- NX07 migration scope: unrelated forward DDL and fresh-history negative mutations
- NX21 mutations and positive controls execute through BOTH old consumers
- NX21 ordinary G3a/G3c consumers need no historical revision
- NX21 source export has no Git, tags, ancestors or git executable
- NX21 writes its complete executable proof matrix
- NX79 lifetime: the existing capture consumer settles success and cancellation without owned leftovers
- crane-layout-bounds / G3a
- crane-layout-bounds / G3c
- design-cap / G3a
- design-cap / G3c
- eager-mount / G3a
- eager-mount / G3c
- eager-registration / G3a
- eager-registration / G3c
- frame-api-removal / G3a
- frame-api-removal / G3c
- frame-layout / G3a
- frame-layout / G3c
- frame-slot / G3a
- frame-slot / G3c
- guarded-enabled-only-import / G3a
- guarded-enabled-only-import / G3c
- innocuous-props-implementation / G3a
- innocuous-props-implementation / G3c
- missing-live-module / G3a
- missing-live-module / G3c
- producer-cap-breach / G3a
- producer-cap-breach / G3c
- registry-flag-defeated / G3a
- registry-flag-defeated / G3c
- unguarded-shared-crane / G3a
- unguarded-shared-crane / G3c
- unguarded-transitive / G3a
- unguarded-transitive / G3c

`TEST_SELECT_INFO base=eb522ca8426a6c58050d71fd6d37bd8ea11c1552 changed=4 selected=55/1716 full=no graph_ms=19500 parsed=5023 reparsed=5023`
`TEST_SELECT_INFO base=files changed=4 selected=54/1715 full=no graph_ms=21008 parsed=5021 reparsed=5021`

Đợt named regression đầu và cuối đều giữ các finding census về tests/pages/txp2c_modules.test.mjs; các finding này không thuộc test mới. Bằng chứng gốc development-1.tap giữ lần kiểm thử import đầu chưa phân biệt Node 24 đọc mã ESM với đọc dữ liệu; fixture đã sửa để cho phép đúng mã module, chặn đọc dữ liệu/ghi tệp, rồi đạt.

| Cổng đóng băng / phạm vi | Bằng chứng |
|---|---|
| A3 | `git diff --exit-code "$BASE" -- js server lib assets index.html content tools/gfx/ring_budget.mjs tools/gfx/ring_frame_lib.mjs tools/gfx/rb1_table.mjs docs/gfx/rb1_options.json docs/gfx/ring_frame.json docs/gfx/ring_options.json KNOWLEDGE.md`: exit 0, frozen-diff.log rỗng. `git grep -n ring_admit_sim -- js index.html`: exit 1 nghĩa là không có kết quả, runtime-grep.log rỗng. |
| A5 | audit.mjs / fence.json: đúng bốn WRITE_SET, tệp thường, toàn bộ Provides khớp RegExp m, SHA đầu vào không đổi, diff --check exit 0; diff-stat.txt. |
| Tự rà soát | self_review.md kiểm TASK 1–6 và A0–A5, gồm lệnh, exit và bằng chứng. GO chỉ dành cho gói bằng chứng đã hoàn tất. |

## Điều còn chưa đo

Chưa có các hàng in-ring K OFF/ON, HLOD overlap hoặc chi phí đo thật của từng ô tại tám vị trí; ring_frame.complete=false. frameSource=core-max-proxy, measured=false. Thử synthetic K có đủ OFF walk/high khớp tám vị trí chỉ chứng minh điều kiện chuyển nguồn trong công cụ; không tạo số đo K thực. MiB của K compact vẫn là cận dưới khi không có audit texture K.

D3D11/laptop, điện thoại, VRAM driver, upload/biên dịch GPU, độ trung thực hình ảnh và chi phí ô ngoài hai kịch bản p95/dense chưa được kiểm. Cộng cực đại từng metric giữa các view là proxy bảo thủ, không phải một frame đồng thời đã đo tại ring. Q1 chỉ là đề xuất; số ô nhận không chứng minh K1, RADMIT, fit, hoặc cho phép bật vòng.

## RADMITSIM (2026-11-13)

Giữ cạnh nhau cột luật cũ, phần tăng ring-specific và quỹ riêng đề xuất: trừ HLOD/shared vào 10% môi trường có thể khóa mọi ô trước khi ring tiêu gì. Tách rõ phần OFF đã vượt với phần tăng gây vượt, và giữ cột strict để chủ dự án thấy tác động chính sách đó. p95 không đại diện cụm ô dense: tại cùng r315, số ô Q1 giảm từ 7 xuống 4 vì tris. KNOWLEDGE.md chỉ đọc; bài học được ghi ở đây.

## Dòng máy đọc

RADMIT_SIM {"T3":{"q1":{"r315":{"binding":{"dense":["tris"],"p95":[]},"dense":4,"p95":7}},"q1nb4":{"r315":{"binding":{"dense":["radius"],"p95":["radius"]},"dense":4,"p95":4}},"q1strict":{"r315":{"binding":{"dense":["preExistingOver.calls"],"p95":["preExistingOver.calls"]},"dense":0,"p95":0}},"racct":{"r315":{"binding":{"dense":["budget.calls"],"p95":["budget.calls"]},"dense":6,"p95":6}},"xb8b2":{"r315":{"binding":{"dense":["budget.calls","combined.bytes","combined.tris"],"p95":["budget.calls","combined.bytes","combined.tris"]},"dense":0,"p95":0}},"xb8b2BudgetOnly":{"r315":{"binding":{"dense":["budget.calls"],"p95":["budget.calls"]},"dense":6,"p95":6}}},"frameSource":"core-max-proxy","inputs":{"docs/gfx/rb1_gpu.json":"c7ac630e1cb1ad1b78b5a1c485071e9d49b278d251f860af941b0aaf11b8a09b","docs/gfx/rb1_options.json":"4b7f443b44acaa259ee0648eb9d948cddfae65b9461ded73efb33f02a1842ac0","docs/gfx/ring_cards.json":"3089abef5dbd9f8418a65f24cb38ad0b3654253cd6a7d466d61237e648217c68","docs/gfx/ring_env_mac.json":"4fa86f554f79a14aad9c550920a39c0f5627192b7c2f57a41f19b4aa03738825","docs/gfx/ring_frame.json":"6ea525035756c1514342d25f4a72920b58fb1592bf1c747a29ca65bd168d5028","js/cityx_policy.js":"d2791e7f45969665e3848c6d0aa2b71ce216c58cd4e2859266055cc4bfd9b0bd","js/gfx/budget.js":"7ed942afa76e05c83262ee9407024132ead22a5681489f86690989aee12d4461","tools/data/ring/sectors.json":"51797e4bac2b9b70ade5734266132fa9123eed85346a05c0507891e7174ed768","tools/gfx/ring_budget.mjs":"69f0a19180e3c5e78759dd072cdbb6f2810d326d5096db2a89984891bd9015ea","tools/gfx/ring_frame_lib.mjs":"3ecdcac94e761488b813d17db47c32b0196d39f5a082723883104a17c7fa027b","tools/gfx/ring_regions.mjs":"a6a874c0d1a95c208738e7507c3a4a55f9bbfcebaa884c24858c0dddb68355e1"},"need":{"T3":{"r315":{"cells":7,"dense":{"MiB":75.51346075009441,"bytes":79181602.619491,"calls":35,"tris":213430},"p95":{"MiB":19.949522018432617,"bytes":20918590,"calls":35,"tris":56385}}}}}

STATUS: NO-GO: A4 selector final và BASE đều hết 2400 giây (exit 124), chưa hoàn tất kiểm thử được chọn
