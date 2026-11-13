## Tom tat

T3 r315, số ô tổng hợp p95 / dense: xb8b2 0/0; xb8b2BudgetOnly 6/6; racct 6/6.
Cùng đầu vào: q1 7/4; q1strict 0/0; q1nb4 4/4. Đây là mô phỏng; vòng nhà vẫn O0/OFF.
Luật cũ bị chặn bởi combined.bytes và combined.tris; cột chỉ ngân sách và racct bị budget.calls.
Q1 tách quỹ 12 ô, 60 calls, 150000 tris, 64 MiB hình học; khung OFF đã vượt: calls. q1strict chặn cả phần đã vượt này.
Dense giữ calls, nhân tris và bytes với 3.785226567349: 7 ô cần 213430 tris và 75.513461 MiB, nên Q1 chỉ nhận 4 ô tại r315.
Chưa đo được khung K trong vòng, chi phí thật từng ô ngoài hai kịch bản, D3D11 và điện thoại. Không kết luận K1, RADMIT hay quyết định Q1.

# RING_ADMIT — mô phỏng luật nhận ô

Apple M5 Ultra Metal, not phone, not laptop. **simulation, not a fit, not an approval**. Mọi hàng có `claim:"none"`. T2 vẫn OFF trong wave 2 (K7).

Các số trước ngoặc là hàng tổng hợp tại pha lưới đạt worstNeedCells; trong ngoặc là min–max của tám vị trí. Mỗi cặp là p95 / dense. coversNeed so với số ô của bán kính yêu cầu, kể cả khi NB4 thu bán kính xuống 220 m.

## T3

| Luật | r220: p95 / dense | r315: p95 / dense | r400: p95 / dense | r450: p95 / dense | Chặn tại r315: p95; dense |
|---|---|---|---|---|---|
| xb8b2 | 0 / 0 (0–0 / 0–0) | 0 / 0 (0–0 / 0–0) | 0 / 0 (0–0 / 0–0) | 0 / 0 (0–0 / 0–0) | budget.calls, combined.bytes, combined.tris; budget.calls, combined.bytes, combined.tris |
| xb8b2BudgetOnly | 4 / 4 (1–3 / 1–3) | 6 / 6 (5–6 / 5–6) | 6 / 6 (6–6 / 6–6) | 6 / 6 (6–6 / 6–6) | budget.calls; budget.calls |
| racct | 4 / 4 (1–3 / 1–3) | 6 / 6 (5–6 / 5–6) | 6 / 6 (6–6 / 6–6) | 6 / 6 (6–6 / 6–6) | budget.calls; budget.calls |
| q1 | 4 / 4 (1–3 / 1–3) | 7 / 4 (5–7 / 4–4) | 9 / 4 (9–9 / 4–4) | 12 / 4 (9–9 / 4–4) | đủ ô yêu cầu; tris |
| q1strict | 0 / 0 (0–0 / 0–0) | 0 / 0 (0–0 / 0–0) | 0 / 0 (0–0 / 0–0) | 0 / 0 (0–0 / 0–0) | preExistingOver.calls; preExistingOver.calls |
| q1nb4 | 4 / 4 (1–3 / 1–3) | 4 / 4 (1–3 / 1–3) | 2 / 2 (1–3 / 1–3) | 4 / 4 (1–3 / 1–3) | radius; radius |

## T2 — chỉ tham khảo

Q1 dùng cùng các trần đề xuất của T3 và gắn informational:true; không bật T2. q1strict giữ chặn phần khung đã vượt ngân sách T2.

| Luật | r220: p95 / dense | r315: p95 / dense | r400: p95 / dense | r450: p95 / dense | Chặn tại r315: p95; dense |
|---|---|---|---|---|---|
| xb8b2 | 0 / 0 (0–0 / 0–0) | 0 / 0 (0–0 / 0–0) | 0 / 0 (0–0 / 0–0) | 0 / 0 (0–0 / 0–0) | budget.calls, combined.bytes, combined.tris; budget.calls, combined.bytes, combined.tris |
| xb8b2BudgetOnly | 4 / 4 (1–3 / 1–3) | 5 / 5 (5–5 / 5–5) | 5 / 5 (5–5 / 5–5) | 5 / 5 (5–5 / 5–5) | budget.calls; budget.calls |
| racct | 4 / 4 (1–3 / 1–3) | 5 / 5 (5–5 / 5–5) | 5 / 5 (5–5 / 5–5) | 5 / 5 (5–5 / 5–5) | budget.calls; budget.calls |
| q1 | 4 / 4 (1–3 / 1–3) | 7 / 4 (5–7 / 4–4) | 9 / 4 (9–9 / 4–4) | 12 / 4 (9–9 / 4–4) | đủ ô yêu cầu; tris |
| q1strict | 0 / 0 (0–0 / 0–0) | 0 / 0 (0–0 / 0–0) | 0 / 0 (0–0 / 0–0) | 0 / 0 (0–0 / 0–0) | preExistingOver.bytes, preExistingOver.calls; preExistingOver.bytes, preExistingOver.calls |
| q1nb4 | 4 / 4 (1–3 / 1–3) | 4 / 4 (1–3 / 1–3) | 2 / 2 (1–3 / 1–3) | 4 / 4 (1–3 / 1–3) | radius; radius |

## T2M / T1 / T0

Ba luật Q1 là n/a. Các cột cũ vẫn được tính; T0 lấy SHARES của T1 và BUDGET của T0.

### T2M

| Luật | r220: p95 / dense | r315: p95 / dense | r400: p95 / dense | r450: p95 / dense | Chặn tại r315: p95; dense |
|---|---|---|---|---|---|
| xb8b2 | 0 / 0 (0–0 / 0–0) | 0 / 0 (0–0 / 0–0) | 0 / 0 (0–0 / 0–0) | 0 / 0 (0–0 / 0–0) | budget.calls, combined.bytes, combined.tris; budget.tris, combined.bytes, combined.tris |
| xb8b2BudgetOnly | 3 / 2 (1–3 / 1–2) | 3 / 2 (3–3 / 2–2) | 3 / 2 (3–3 / 2–2) | 3 / 2 (3–3 / 2–2) | budget.calls; budget.tris |
| racct | 3 / 2 (1–3 / 1–2) | 3 / 2 (3–3 / 2–2) | 3 / 2 (3–3 / 2–2) | 3 / 2 (3–3 / 2–2) | budget.calls; budget.tris |

### T1

| Luật | r220: p95 / dense | r315: p95 / dense | r400: p95 / dense | r450: p95 / dense | Chặn tại r315: p95; dense |
|---|---|---|---|---|---|
| xb8b2 | 0 / 0 (0–0 / 0–0) | 0 / 0 (0–0 / 0–0) | 0 / 0 (0–0 / 0–0) | 0 / 0 (0–0 / 0–0) | budget.calls, combined.bytes, combined.calls, combined.tris; budget.tris, combined.bytes, combined.calls, combined.tris |
| xb8b2BudgetOnly | 2 / 1 (1–2 / 1–1) | 2 / 1 (2–2 / 1–1) | 2 / 1 (2–2 / 1–1) | 2 / 1 (2–2 / 1–1) | budget.calls; budget.tris |
| racct | 2 / 1 (1–2 / 1–1) | 2 / 1 (2–2 / 1–1) | 2 / 1 (2–2 / 1–1) | 2 / 1 (2–2 / 1–1) | budget.calls; budget.tris |

### T0

| Luật | r220: p95 / dense | r315: p95 / dense | r400: p95 / dense | r450: p95 / dense | Chặn tại r315: p95; dense |
|---|---|---|---|---|---|
| xb8b2 | 0 / 0 (0–0 / 0–0) | 0 / 0 (0–0 / 0–0) | 0 / 0 (0–0 / 0–0) | 0 / 0 (0–0 / 0–0) | budget.tris, combined.bytes, combined.tris; budget.tris, combined.bytes, combined.tris |
| xb8b2BudgetOnly | 2 / 0 (1–2 / 0–0) | 2 / 0 (2–2 / 0–0) | 2 / 0 (2–2 / 0–0) | 2 / 0 (2–2 / 0–0) | budget.tris; budget.tris |
| racct | 2 / 0 (1–2 / 0–0) | 2 / 0 (2–2 / 0–0) | 2 / 0 (2–2 / 0–0) | 2 / 0 (2–2 / 0–0) | budget.tris; budget.tris |

## Đầu vào và phép tính

- xb8b2 gọi nguyên xb8b2AdmitReplica với môi trường water + sky + HLOD và allocatedBytes có shared. xb8b2BudgetOnly giữ kết quả admittedBudgetOnly, bỏ chặn combined trong cột chẩn đoán.
- racct gọi cùng replica, chỉ giữ water + sky; HLOD/shared ở phần khung có sẵn (góc nhìn RS4). Không nhập ring_account.mjs.
- Q1 chọn ô gần trước, bỏ ô không vừa rồi thử tiếp; trần quỹ và phần tăng của toàn khung đều được kiểm từng metric. OFF > trần được ghi preExistingOver, không chặn q1/q1nb4; q1strict chặn. Card cộng một lần khi có ít nhất một ô.
- binding ghi các lý do từ chối ô; hết nhu cầu có thể không có binding. Replica cũ gộp chẩn đoán hai lượt chọn như hợp đồng gốc. Không suy số ô tăng thêm từ binding của cột khác.
- worstNeedCells và discCells được nhập trực tiếp. Hàng vị trí chỉ lấy key có trong sectors; d là khoảng cách tới điểm gần nhất của ô vuông. Hàng tổng hợp dùng ringPosition của worstNeedCells, không cắt theo sectors. NB4 dùng cùng vị trí tổng hợp của bán kính gốc: r400 có thể chỉ còn 2 ô ở r220, không phải cực đại riêng của r220.
- p95 là nearest rank. Cộng các nhóm trong từng frame trước khi lấy p95 theo view; lấy max giữa các view cho từng metric. Dense = max ledgerT3Tris / perCell.T3.tris, chỉ nhân tris và bytes.

frameSource: **core-max-proxy**; measured: **false** (chỉ nguồn khung OFF; số ô nhận luôn là mô phỏng).

T3 OFF: 828 calls / 3312105 tris / 1239.660356 MiB; đã cộng 11184812 bytes texture chưa rõ kích thước từ control. Card: 0.15625 MiB.

T3 r315 cần 7 ô: p95 35 calls / 56385 tris / 19.949522 MiB; dense 35 / 213430 / 75.513461 MiB. need chỉ là hình học, chưa cộng card.

Nguồn mặc định là core-max-proxy, vì ring_frame.complete=false và chưa có K OFF/ON trong vòng. Khung proxy dùng max allocation view cộng max tổng unsized bytes trong control của cùng profile; T2M/T1/T0 chưa có phần cộng này nên memoryLowerBound=true. Chỉ khi complete=true và đủ K OFF walk/high khớp cả tám vị trí mới dùng measured cho profile; hàng tổng hợp lấy max K OFF. MiB của K compact vẫn là cận dưới khi không có audit texture K.

Các số gọi vẽ và cấp phát logic không đo FPS, VRAM driver hay tốc độ máy đích. Khung đã vượt từ trước vẫn hiện trong withinBudget=false, kể cả khi passesApplicableChecks=true. Không có thay đổi runtime, phê duyệt chủ dự án, quyết định Q1/RADMIT hoặc kết luận K1.

## SHA-256

| Tệp | SHA-256 |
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

## Dòng máy đọc

RADMIT_SIM {"T3":{"q1":{"r315":{"binding":{"dense":["tris"],"p95":[]},"dense":4,"p95":7}},"q1nb4":{"r315":{"binding":{"dense":["radius"],"p95":["radius"]},"dense":4,"p95":4}},"q1strict":{"r315":{"binding":{"dense":["preExistingOver.calls"],"p95":["preExistingOver.calls"]},"dense":0,"p95":0}},"racct":{"r315":{"binding":{"dense":["budget.calls"],"p95":["budget.calls"]},"dense":6,"p95":6}},"xb8b2":{"r315":{"binding":{"dense":["budget.calls","combined.bytes","combined.tris"],"p95":["budget.calls","combined.bytes","combined.tris"]},"dense":0,"p95":0}},"xb8b2BudgetOnly":{"r315":{"binding":{"dense":["budget.calls"],"p95":["budget.calls"]},"dense":6,"p95":6}}},"frameSource":"core-max-proxy","inputs":{"docs/gfx/rb1_gpu.json":"c7ac630e1cb1ad1b78b5a1c485071e9d49b278d251f860af941b0aaf11b8a09b","docs/gfx/rb1_options.json":"4b7f443b44acaa259ee0648eb9d948cddfae65b9461ded73efb33f02a1842ac0","docs/gfx/ring_cards.json":"3089abef5dbd9f8418a65f24cb38ad0b3654253cd6a7d466d61237e648217c68","docs/gfx/ring_env_mac.json":"4fa86f554f79a14aad9c550920a39c0f5627192b7c2f57a41f19b4aa03738825","docs/gfx/ring_frame.json":"6ea525035756c1514342d25f4a72920b58fb1592bf1c747a29ca65bd168d5028","js/cityx_policy.js":"d2791e7f45969665e3848c6d0aa2b71ce216c58cd4e2859266055cc4bfd9b0bd","js/gfx/budget.js":"7ed942afa76e05c83262ee9407024132ead22a5681489f86690989aee12d4461","tools/data/ring/sectors.json":"51797e4bac2b9b70ade5734266132fa9123eed85346a05c0507891e7174ed768","tools/gfx/ring_budget.mjs":"69f0a19180e3c5e78759dd072cdbb6f2810d326d5096db2a89984891bd9015ea","tools/gfx/ring_frame_lib.mjs":"3ecdcac94e761488b813d17db47c32b0196d39f5a082723883104a17c7fa027b","tools/gfx/ring_regions.mjs":"a6a874c0d1a95c208738e7507c3a4a55f9bbfcebaa884c24858c0dddb68355e1"},"need":{"T3":{"r315":{"cells":7,"dense":{"MiB":75.51346075009441,"bytes":79181602.619491,"calls":35,"tris":213430},"p95":{"MiB":19.949522018432617,"bytes":20918590,"calls":35,"tris":56385}}}}}
