# QA13a — quét QA chỉ đọc sau đợt gộp 13/11

BASE: `bc6805f4be43269c3289af1a18dd0122e6621969`. REL: `3df640701547aee12f52235064c55efdb3d22a29`. Nhánh công việc: `mac/QA13a`. Bắt đầu: 2026-11-13 09:26:48 +07. Bằng chứng: `/Users/macstudio/hp-world-work/jobs-out/QA13a`.

Phạm vi là độ phủ lượt quét. Các finding bên dưới vẫn mở và cần chủ gói xử lý/xác nhận. Không có phê duyệt của chủ gói hoặc phê duyệt hình ảnh trong báo cáo này. Chỉ `docs/QA13a_REPORT.md` được thay đổi trong checkout; helper và hồi quy báo cáo ở thư mục bằng chứng.

## Máy và cách đo

darwin/arm64, Node v24.22.2, Google Chrome 157.0.8103.51. GPU G = `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`, đọc từ `__hp.gpu` ở các boot thành công; tier đọc từ `__hp.tier`. Mọi hàng GPU có số đo dùng G. D0 không boot nên không có `__hp`; D0.retry chỉ đọc được tier/GPU từ module device, ghi rõ nguồn và không dùng làm số perf. Waterbfs là Node thuần, GPU/tier không áp dụng.

Giữ nguyên NODE_OPTIONS/PW_PATH/CHROME_PATH của host. Log ghi tham số `--use-angle=metal`; không dùng perfbudget, D3D11 hoặc SwiftShader cho số GPU. Đĩa ban đầu 992 GiB trống; các lượt đều kiểm tra mức tối thiểu 15 GiB. Cổng và PID ở `ports.txt`; server chỉ bind 127.0.0.1.

Helper deadline giữ process group riêng, kiểm quan hệ cha/con và cwd trước signal; cap bắt đầu khi marker lease được tạo; lease chờ tối đa 420 s, hết hạn trả 75, runtime cap trả 124, TERM rồi KILL sau 2 s. Bốn self-test đạt (`json/deadline-selftest.json`). Adapter GPU Mac của host có thêm cap payload mặc định 300 s: D0/D0.retry và M1 chạm cap này trước cap ngoài 900 s. M1 đã boot; không thử lại sau timeout đó. D0 được thử lại đúng một lần vì timeout trước boot. Không có lần thứ ba.

Sau hai lần D0, helper quan sát giới hạn bốn request HTTP localhost đồng thời, thử lại lỗi transport tối đa ba lần, vẫn chuyển nguyên mọi HTTP 404 cho trang. Cách này áp dụng đối xứng cho các hàng còn lại và REL; không sửa server, launcher, game hoặc biến môi trường preload. hpReady/startReady là số đo trong điều kiện này. Các URL asset ngoài Git thiếu trong checkout làm cảnh dùng phần tài nguyên hiện có; không suy số đo này thành hiệu năng của bộ payload phát hành đầy đủ.

## Contract và ma trận

`requires.json`: 12/12 đạt trên git show BASE, gồm REQUIRES_NOT báo cáo ở BASE. REL có sẵn. Cap/lease/giờ bắt đầu và toàn bộ lệnh từng lần chạy ở `rows.json`, `runs.tsv`, `logs/matrix.log`. Exit khác 0 được giữ như finding/run-with-failure.

| row | exit | tier | gpu | JS/console errors | giây | kết quả |
| --- | --- | --- | --- | --- | --- | --- |
| SMOKE | 1 | 1 | G | 11 | 45.77 | FINDING |
| W | 0 | n/a Node | n/a Node | 0 | 0.29 | PASS |
| D0 | 124 | unavailable | unavailable | unavailable | 300.12 | TIMEOUT |
| D0.retry | 124 | 0 (device; chưa __hp) | G | 1 | 300.13 | TIMEOUT |
| D1 | 1 | 1 | G | 7 | 13.63 | FINDING |
| D2 | 1 | 2 | G | 7 | 14.11 | FINDING |
| D3 | 1 | 3 | G | 7 | 14.04 | FINDING |
| T1 | 1 | 1 | G | 20 | 74.71 | FINDING |
| T3 | 1 | 3 | G | 22 | 81.76 | FINDING |
| M1 | 124 | 3 | G | 12 | 300.13 | TIMEOUT |
| M2 | 1 | 3 | G | 9 | 46.38 | FINDING |
| M3 | 1 | 1 | G | 11 | 46.41 | FINDING |
| M4 | 1 | 3 | G | 9 | 46.68 | FINDING |
| F1 | 1 | 1 | G | 7 | 13.24 | FINDING |
| F3 | 1 | 3 | G | 7 | 13.72 | FINDING |
| FP1 | 1 | 1 | G | 13 | 50.47 | FINDING |
| FP3 | 1 | 3 | G | 13 | 50.82 | FINDING |
| FS1 | 1 | 1 | G | 11 | 45.48 | FINDING |
| FS3 | 1 | 3 | G | 11 | 45.41 | FINDING |
| P0 | 1 | 0 | G | 13 | 50.57 | FINDING |
| P1 | 1 | 1 | G | 13 | 50.34 | FINDING |
| BP1 | 1 | 1 | G | 12 | 49.56 | FINDING |
| P2 | 1 | 2 | G | 17 | 50.86 | FINDING |
| P3 | 1 | 3 | G | 13 | 50.78 | FINDING |
| BP3 | 1 | 3 | G | 13 | 51.54 | FINDING |
| BW | 0 | n/a Node | n/a Node | 0 | 0.28 | PASS |
| BD1 | 1 | 1 | G | 9 | 11.5 | FINDING |
| BD3 | 1 | 3 | G | 7 | 11.92 | FINDING |
| BT1 | 1 | 1 | G | 23 | 73.68 | FINDING |
| BT3 | 1 | 3 | G | 21 | 87.67 | FINDING |
| FT3 | 1 | 3 | G | 24 | 82.31 | FINDING |

D0 ban đầu: số lỗi không thu được trước khi adapter đóng browser, không ghi giả thành 0. D0.retry: lỗi reset kết nối và ảnh màn lỗi tải phố. M1: đếm console qua observer vì mobile.mjs chưa tới phần in tổng kết; ảnh game dọc vẫn là màn chọn nhân vật, không tạo được ảnh mob-land-game. Các probe M2/M3 đã start nhưng lớp rotateHint phủ ảnh; M4 không có lớp đó. M2/M4 tự nhiên T3; M3 ép T1. Đó là giả lập viewport/cảm ứng trên máy này.

## Ngân sách

Ngưỡng từ `js/gfx/budget.js`: T0 120 calls / 400,000 tris; T1 180 / 1,000,000; T2 500 / 4,000,000; T3 650 / 6,000,000. Calls/tris là một khung với autoReset=false, gồm các pass như công cụ gốc. Không gọi các giá trị một khung này là p95 calls/tris. FPS/p95 frame và CPU của perf lấy mẫu theo công cụ gốc. `budget.tsv` và `json/budget.json` giữ từng view, tier, GPU, giới hạn, delta và machineCpuBefore.

| row | tier/GPU | views | calls lớn nhất / trần | tris lớn nhất / trần | fps min..max | p95 lớn nhất ms | view vượt trần |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SMOKE | 1/G | 1 | 478 / 180 | 1,195,758 / 1,000,000 | n/a | n/a | spawn |
| M1 | 3/G | 1 | 325 / 650 | 1,740,675 / 6,000,000 | n/a | n/a | không |
| M2 | 3/G | 1 | 256 / 650 | 1,883,304 / 6,000,000 | n/a | n/a | không |
| M3 | 1/G | 1 | 270 / 180 | 907,794 / 1,000,000 | n/a | n/a | spawn |
| M4 | 3/G | 1 | 427 / 650 | 2,228,544 / 6,000,000 | n/a | n/a | không |
| FP1 | 1/G | 5 | 691 / 180 | 1,396,855 / 1,000,000 | 60.1..60.2 | 23.8 | cam_spawn, street_s482, junction_quanhoa, high_center, lake |
| FP3 | 3/G | 5 | 566 / 650 | 2,265,875 / 6,000,000 | 60..60.2 | 23.5 | không |
| FS1 | 1/G | 1 | 584 / 180 | 1,188,624 / 1,000,000 | n/a | n/a | thptnq |
| FS3 | 3/G | 1 | 499 / 650 | 2,082,677 / 6,000,000 | n/a | n/a | không |
| P0 | 0/G | 5 | 625 / 120 | 1,340,043 / 400,000 | 59.8..60.2 | 23 | cam_spawn, street_s482, junction_quanhoa, high_center, lake |
| P1 | 1/G | 5 | 691 / 180 | 1,397,215 / 1,000,000 | 59.9..60.2 | 23.8 | cam_spawn, street_s482, junction_quanhoa, high_center, lake |
| BP1 | 1/G | 5 | 716 / 180 | 1,422,853 / 1,000,000 | 60..60.1 | 23 | cam_spawn, street_s482, junction_quanhoa, high_center, lake |
| P2 | 2/G | 5 | 568 / 500 | 2,249,183 / 4,000,000 | 60..60.4 | 23.3 | street_s482 |
| P3 | 3/G | 5 | 639 / 650 | 3,014,744 / 6,000,000 | 60..60.2 | 23.7 | không |
| BP3 | 3/G | 5 | 549 / 650 | 2,320,180 / 6,000,000 | 60..60.2 | 22.8 | không |

A/B dùng P1→BP1 và P3→BP3 liền nhau, cùng tool/seed 314159, chỉ đổi server tree. Bảng delta là phần trăm so REL. Khi machineCpuBefore vượt 10%, biến động calls/p95 theo ngưỡng S3 chỉ được ghi heads-up trên host bận; không kết luận nguyên nhân từ một cặp boot.

| row/view | tier/GPU | Δcalls % | Δtris % | Δp95 % | CPU trước noibo / REL % |
| --- | --- | --- | --- | --- | --- |
| P1/cam_spawn | 1/G | 0.66 | -1.49 | 4.09 | 27.69, 27, 27.22 / 26.73, 26.58, 26.61 |
| P1/street_s482 | 1/G | -3.49 | -1.8 | 12.26 | 27.69, 27, 27.22 / 26.73, 26.58, 26.61 |
| P1/junction_quanhoa | 1/G | -3.86 | -0.02 | 8.26 | 27.69, 27, 27.22 / 26.73, 26.58, 26.61 |
| P1/high_center | 1/G | -3.8 | -1.61 | 0.87 | 27.69, 27, 27.22 / 26.73, 26.58, 26.61 |
| P1/lake | 1/G | -7.78 | 2.36 | 1.8 | 27.69, 27, 27.22 / 26.73, 26.58, 26.61 |
| P3/cam_spawn | 3/G | 5.28 | -2.34 | 1.33 | 26.84, 26.68, 26.45 / 27.28, 30.27, 28.54 |
| P3/street_s482 | 3/G | 16.39 | 29.94 | -10.53 | 26.84, 26.68, 26.45 / 27.28, 30.27, 28.54 |
| P3/junction_quanhoa | 3/G | 0.26 | -3.23 | 4.87 | 26.84, 26.68, 26.45 / 27.28, 30.27, 28.54 |
| P3/high_center | 3/G | 2.96 | -5.52 | 5.19 | 26.84, 26.68, 26.45 / 27.28, 30.27, 28.54 |
| P3/lake | 3/G | -5.13 | -1.47 | 1.46 | 26.84, 26.68, 26.45 / 27.28, 30.27, 28.54 |

## waterbfs và ảnh

W và BW đều 5/5 TỚI ĐƯỢC; không có TẮC/KHÔNG CÓ NƯỚC GẦN. Log giống byte: True; mask PNG giống byte: True. SHA-256 mask: `257fff1052d737561c76cc63028de90cf0d3e10330a2766a83887d4ad1f62f5d`. BW dùng chính tools/waterbfs.mjs + terrain.js của REL; bản cũ ghi PNG theo cwd, helper thu về RAW/BW trước khi gỡ worktree. Chi tiết: `json/water.json`.


Đã mở 84 PNG noibo bằng view_image; danh sách, nhận xét và SHA-256 ở `tour_review.tsv` / `review_notes.json`. Phần tour gốc có 27 ảnh/lượt; ảnh close của helper cũng được xem. Đối chiếu BT1/BT3 theo tên tệp; điểm đứng, thời tiết, người/xe và tiến độ tải có thể khác nhau nên không chấm sai khác pixel thành hồi quy. Đã đối chiếu đủ 27 tên ảnh tour gốc mỗi tier, cùng ảnh helper cuối lượt, T1↔BT1 và T3↔BT3. Toạ độ đứng làm tròn trong log khớp ở từng cặp tương ứng (23 điểm T1, 23 điểm T3); T1 và T3 có thể chọn góc khác nhau. Chưa chấm trùng từng pixel/yaw. T3 noibo có mưa, BT3 khô; FT3 khô chụp bản đồ bình thường. T1 noibo aerial tối mạnh; T3 noibo aerial gần trắng, cả hai được giữ cạnh ảnh REL. Mái/ray đã thấy trên REL; khác biệt mặc định cây, nhãn, vòm/nóc và vạch đường nằm trong FINDINGS. Các bảng tour-ui-cleanup đều 27/27 success/captured; FT3 quanhoa vẫn có banner va chạm thoáng qua nên ghi trong nhận xét ảnh.


Ảnh giữ lại ở `png/`, sips -Z 960; ánh xạ bản gốc/hash ở `json/png-manifest.json`. Ảnh còn lại và RAW đã được xử lý theo tự kiểm cuối. Không chỉnh hình để che finding.

## FINDINGS

| id | sev | title | repro URL/params | tier/gpu | screenshot | suspected merge | owner package |
| --- | --- | --- | --- | --- | --- | --- | --- |
| QA13a-01 | S1 | D0 không boot trên transport localhost | http://127.0.0.1:18730/index.html?quality=lite&qa=1&qaTier=0 | 0 (device ở retry; chưa __hp) / Apple M5 Ultra / ANGLE Metal | [D0.retry--close-1-noBoot.png](/Users/macstudio/hp-world-work/jobs-out/QA13a/png/D0.retry--close-1-noBoot.png) | unknown — không có bằng chứng quy một merge | unknown — lỗi transport/QA host |
| QA13a-02 | S2 | Console 404 chung với REL: payload local thiếu | http://127.0.0.1:18730/index.html?quality=lite&qa=1&qaTier=1; http://127.0.0.1:18731/index.html?quality=lite&qa=1&qaTier=1; http://127.0.0.1:18731/index.html?quality=full&qa=1&qaTier=3 | 1,3 / Apple M5 Ultra / ANGLE Metal | [SMOKE--SMOKE.png](/Users/macstudio/hp-world-work/jobs-out/QA13a/png/SMOKE--SMOKE.png); [BT1--tour-nhaken.png](/Users/macstudio/hp-world-work/jobs-out/QA13a/png/BT1--tour-nhaken.png) | unknown — fixture ngoài Git; ASSETS_SHA tại 0959827c9 chỉ là dấu vết | unknown — thiếu payload đầu vào |
| QA13a-03 | S1 | Console 404 noibo chưa có request đối chứng REL | http://127.0.0.1:18730/index.html?quality=lite&qa=1&qaTier=1&nq2011=1&schools2011=1&nq2011date=2026-11-20T09:00; http://127.0.0.1:18730/index.html?quality=full&qa=1&qaTier=3&nq2011=1&schools2011=1&nq2011date=2026-11-20T09:00 | 1,3 / Apple M5 Ultra / ANGLE Metal | [FS1--FS1.png](/Users/macstudio/hp-world-work/jobs-out/QA13a/png/FS1--FS1.png); [FS3--FS3.png](/Users/macstudio/hp-world-work/jobs-out/QA13a/png/FS3--FS3.png) | unknown — không suy hồi quy từ khác tập request | unknown — thiếu payload đầu vào/chưa cô lập |
| QA13a-04 | S2 | Vượt BUDGET T0/T1 và calls T2 | http://127.0.0.1:18730/index.html?quality=lite&qa=1&qaTier=0; http://127.0.0.1:18730/index.html?quality=lite&qa=1&qaTier=1; http://127.0.0.1:18730/index.html?quality=full&qa=1&qaTier=2 | 0,1,2 / Apple M5 Ultra / ANGLE Metal | [P0--close-1-1.png](/Users/macstudio/hp-world-work/jobs-out/QA13a/png/P0--close-1-1.png); [P1--close-1-1.png](/Users/macstudio/hp-world-work/jobs-out/QA13a/png/P1--close-1-1.png); [M3--M3.png](/Users/macstudio/hp-world-work/jobs-out/QA13a/png/M3--M3.png) | unknown — nhiều hệ vẽ; 4799cf586 là merge định nghĩa trần | unknown — chưa có A/B cô lập từng hệ |
| QA13a-05 | S2 | M1 chưa hoàn tất vào game/ảnh ngang gameplay | http://127.0.0.1:18730/index.html?&qa=1 | 3 / Apple M5 Ultra / ANGLE Metal | [M1--mob-portrait-game.png](/Users/macstudio/hp-world-work/jobs-out/QA13a/png/M1--mob-portrait-game.png); [M1--mob-land-title.png](/Users/macstudio/hp-world-work/jobs-out/QA13a/png/M1--mob-land-title.png) | unknown — barrier chọn nhân vật có từ trước REL | unknown — công cụ mobile cũ + cap adapter Mac |
| QA13a-06 | S2 | Tour vệ tinh T3 gần trắng; T1 tối mạnh so REL | http://127.0.0.1:18730/index.html?quality=full&qa=1&qaTier=3; http://127.0.0.1:18730/index.html?quality=lite&qa=1&qaTier=1; http://127.0.0.1:18730/index.html?quality=full&qa=1&qaTier=3&nq2011=1&schools2011=1&nq2011date=2026-11-20T09:00 | 1,3 / Apple M5 Ultra / ANGLE Metal | [T3--tour-aerial_center.png](/Users/macstudio/hp-world-work/jobs-out/QA13a/png/T3--tour-aerial_center.png); [BT3--tour-aerial_center.png](/Users/macstudio/hp-world-work/jobs-out/QA13a/png/BT3--tour-aerial_center.png); [T1--tour-aerial_center.png](/Users/macstudio/hp-world-work/jobs-out/QA13a/png/T1--tour-aerial_center.png); [BT1--tour-aerial_center.png](/Users/macstudio/hp-world-work/jobs-out/QA13a/png/BT1--tour-aerial_center.png); [FT3--tour-aerial_center.png](/Users/macstudio/hp-world-work/jobs-out/QA13a/png/FT3--tour-aerial_center.png) | unknown; đường camera/composer/sky là nghi vấn, chưa cô lập | unknown — nhiều thay đổi render/thời tiết |
| QA13a-07 | S2 | Unflagged change vs REL: tán cây/cỏ/bồn hoa | http://127.0.0.1:18730/index.html?quality=lite&qa=1&qaTier=1; http://127.0.0.1:18730/index.html?quality=full&qa=1&qaTier=3 | 1,3 / Apple M5 Ultra / ANGLE Metal | [T1--tour-bvviettiep.png](/Users/macstudio/hp-world-work/jobs-out/QA13a/png/T1--tour-bvviettiep.png); [BT1--tour-bvviettiep.png](/Users/macstudio/hp-world-work/jobs-out/QA13a/png/BT1--tour-bvviettiep.png); [T1--tour-nhaken.png](/Users/macstudio/hp-world-work/jobs-out/QA13a/png/T1--tour-nhaken.png); [BT1--tour-nhaken.png](/Users/macstudio/hp-world-work/jobs-out/QA13a/png/BT1--tour-nhaken.png) | 63335c12a merge(A9F); f3310d006 merge(XB6F); không cô lập toàn bộ độ sáng | A9F / XB6F (các đầu mối xác minh) |
| QA13a-08 | S2 | Unflagged change vs REL: nhãn world nền trắng/lớn | http://127.0.0.1:18730/index.html?quality=lite&qa=1&qaTier=1; http://127.0.0.1:18730/index.html?quality=full&qa=1&qaTier=3 | 1,3 / Apple M5 Ultra / ANGLE Metal | [T1--tour-postoffice.png](/Users/macstudio/hp-world-work/jobs-out/QA13a/png/T1--tour-postoffice.png); [BT1--tour-postoffice.png](/Users/macstudio/hp-world-work/jobs-out/QA13a/png/BT1--tour-postoffice.png); [T1--tour-thptnq.png](/Users/macstudio/hp-world-work/jobs-out/QA13a/png/T1--tour-thptnq.png); [BT1--tour-thptnq.png](/Users/macstudio/hp-world-work/jobs-out/QA13a/png/BT1--tour-thptnq.png) | 6b389d4ef merge(A18F); ddfd6b706 merge(NYCa) | A18F / NYCa |
| QA13a-09 | S2 | Unflagged change vs REL: vòm bảo tàng/rồng nóc đình | http://127.0.0.1:18730/index.html?quality=lite&qa=1&qaTier=1; http://127.0.0.1:18730/index.html?quality=full&qa=1&qaTier=3 | 1,3 / Apple M5 Ultra / ANGLE Metal | [T1--tour-museum.png](/Users/macstudio/hp-world-work/jobs-out/QA13a/png/T1--tour-museum.png); [BT1--tour-museum.png](/Users/macstudio/hp-world-work/jobs-out/QA13a/png/BT1--tour-museum.png); [T1--tour-dinhhk.png](/Users/macstudio/hp-world-work/jobs-out/QA13a/png/T1--tour-dinhhk.png); [BT1--tour-dinhhk.png](/Users/macstudio/hp-world-work/jobs-out/QA13a/png/BT1--tour-dinhhk.png) | 5fdccb9c7 merge(A10); d29ab7e46 merge(WORLD1) | A10 / WORLD1 |
| QA13a-10 | S2 | Unflagged change vs REL: vạch giữa đường ở góc chợ | http://127.0.0.1:18730/index.html?quality=lite&qa=1&qaTier=1; http://127.0.0.1:18730/index.html?quality=full&qa=1&qaTier=3 | 1,3 / Apple M5 Ultra / ANGLE Metal | [T1--tour-market.png](/Users/macstudio/hp-world-work/jobs-out/QA13a/png/T1--tour-market.png); [BT1--tour-market.png](/Users/macstudio/hp-world-work/jobs-out/QA13a/png/BT1--tour-market.png) | d869bd5f8 merge(TRAFFIC-CD10b) / eb6c601af merge(TRAFFIC-CD9): nghi vấn | unknown — chưa cô lập strip/way; đầu mối TRAFFIC-CD10b/CD9 |
| QA13a-11 | S3 | Heads-up: P3 street_s482 tăng calls so REL | http://127.0.0.1:18730/index.html?quality=full&qa=1&qaTier=3; http://127.0.0.1:18731/index.html?quality=full&qa=1&qaTier=3 | 3 / Apple M5 Ultra / ANGLE Metal | [P3--close-1-1.png](/Users/macstudio/hp-world-work/jobs-out/QA13a/png/P3--close-1-1.png); [BP3--close-1-1.png](/Users/macstudio/hp-world-work/jobs-out/QA13a/png/BP3--close-1-1.png) | unknown — một cặp boot, chưa tách hệ vẽ | unknown — cần chủ perf kiểm A/B chuyên biệt |
| QA13a-12 | S4 | Ghi chú có sẵn: mái/ray và điểm đứng tour bị che | http://127.0.0.1:18730/index.html?quality=lite&qa=1&qaTier=1; http://127.0.0.1:18731/index.html?quality=lite&qa=1&qaTier=1 | 1 / Apple M5 Ultra / ANGLE Metal | [T1--tour-thcsnq.png](/Users/macstudio/hp-world-work/jobs-out/QA13a/png/T1--tour-thcsnq.png); [BT1--tour-thcsnq.png](/Users/macstudio/hp-world-work/jobs-out/QA13a/png/BT1--tour-thcsnq.png); [T1--tour-station.png](/Users/macstudio/hp-world-work/jobs-out/QA13a/png/T1--tour-station.png); [BT1--tour-station.png](/Users/macstudio/hp-world-work/jobs-out/QA13a/png/BT1--tour-station.png) | pre-existing trên REL; không có bằng chứng merge mới | unknown — quan sát hình học/điểm đứng, chưa chẩn đoán lỗi |

**QA13a-01.** D0 và lần thử lại cùng exit 124 ở cap payload 300 s của adapter Mac. Retry ghi net::ERR_CONNECTION_RESET khi tải module và chụp màn lỗi tải phố. Lần đầu không thu được GPU/tier/JS tổng kết nên giữ unavailable. Retry chỉ có tier/GPU từ device.js, không phải __hp. Sau khi helper giới hạn request localhost, P0 boot và đo đủ năm view T0. Không chạy lần D0 thứ ba, không quy lỗi này cho chất lượng T0 của sản phẩm.

Repro tree: `bc6805f4be43269c3289af1a18dd0122e6621969`; hàng D0, D0.retry trong `runs.tsv` có lệnh đầy đủ. Nguồn: logs/D0.log, logs/D0.retry.log; git log --oneline --first-parent REL..BASE -- tools/qa/launch.mjs và git blame BASE -L 82,103 -- tools/qa/launch.mjs (REL/BASE là các SHA ghim ở đầu báo cáo); json/history.json

**QA13a-02.** Có 18 đường dẫn 404 được quan sát ở cả hai cây, gồm lechan.glb, N1_Nam.glb và horizon/land.png. Diag BD1/BD3 cũng trả lỗi console 404. Phần trùng lặp được ghi pre-existing và hạ S1→S2 theo hợp đồng. Asset lỗi làm các tool thoát 1; không có chứng cứ đủ để quy việc thiếu tệp trên máy QA cho một merge sản phẩm. REL còn thiếu flowerbed_a.glb nên khác biệt bồn hoa phải đọc cùng tình trạng payload.

Repro tree: `bc6805f4be43269c3289af1a18dd0122e6621969`; hàng D1, BD1, BD3 trong `runs.tsv` có lệnh đầy đủ. Nguồn: logs/server-base.log, logs/server-REL.log, json/asset-census.json; git log --oneline --first-parent REL..BASE -- js/assets.js; git blame BASE -L 40,80 và 165,173 -- js/assets.js; json/history.json

**QA13a-03.** Ngoài tập chung, 14 đường dẫn lỗi chỉ xuất hiện trong request noibo của lượt này (xem census), trong đó có các voice/sfx/NPC biến thể. Đây là lỗi console hiện tại theo mức S1 của spec. Không gọi chúng là hồi quy mới chỉ vì REL không request cùng tệp: các tuyến, NPC và thời điểm âm thanh không hoàn toàn trùng. Các hàng có cờ không có pageerror được quan sát; lỗi là HTTP/asset console. Không cài/tải payload để làm sạch kết quả.

Repro tree: `bc6805f4be43269c3289af1a18dd0122e6621969`; hàng FP1, FP3, FS1 trong `runs.tsv` có lệnh đầy đủ. Nguồn: json/asset-census.json, json/FP1.json, json/FP3.json, logs/FS1.log; git log --oneline --first-parent REL..BASE -- js/assets.js; git blame BASE -L 165,173 -- js/assets.js; json/history.json

**QA13a-04.** T0: tối đa 625 calls và 1,340,043 tris, trần 120/400,000. T1 P1: tối đa 691/1,397,215, trần 180/1,000,000. T2 street_s482: 568 calls >500, tris còn dưới 4M. FP1 có 5/5 view vượt calls, FS1 584 calls/1,188,624 tris vượt cả hai trần T1; M3 270 calls vượt 180. Có 19 mẫu noibo vượt ít nhất một trần (không cộng 5 view REL vượt trần T1). T3 không vượt trần tuyệt đối trong các view perf/probe đã lấy. Các ảnh perf là ảnh cuối lượt ở lake; số từng view nằm trong JSON, không suy số view từ hình ảnh.

Repro tree: `bc6805f4be43269c3289af1a18dd0122e6621969`; hàng P0, P1, P2, FP1, FS1, M3 trong `runs.tsv` có lệnh đầy đủ. Nguồn: budget.tsv, json/budget.json; git log --oneline --first-parent REL..BASE -- js/gfx/budget.js js/main.js; git blame BASE -L 7,23 -- js/gfx/budget.js và -L 1380,1403 -- js/main.js; json/history.json

**QA13a-05.** M1 có __hp và Metal nhưng mob-portrait-game.png vẫn là màn chọn Nam/Nữ. mobile.mjs start:false rồi tap Start, không chọn data-gender như launcher hiện tại. Sau đó các tap hội thoại ẩn chờ hết action timeout; adapter Mac đóng browser sau 300 s tại mobile.mjs:44, chưa có mob-land-game.png hoặc phần tổng kết. Không retry vì timeout xảy ra sau boot. ensureChosen tại appearance.js:106–111 đến từ 2c1d4a6c5, đã là tổ tiên REL; không gán lỗi này cho J11F chỉ vì đó là merge gần nhất sửa hint. M2/M3 vào world nhưng rotateHint phủ ảnh; M4 ngang hiện world/HUD/joystick.

Repro tree: `bc6805f4be43269c3289af1a18dd0122e6621969`; hàng M1 trong `runs.tsv` có lệnh đầy đủ. Nguồn: logs/M1.log, json/mobile-review.json, json/M2.json..M4.json; git log --oneline --first-parent REL..BASE -- js/ui/appearance.js tools/mobile.mjs; git blame BASE -L 98,114 -- js/ui/appearance.js và -L 16,29 -- tools/mobile.mjs; json/history.json

**QA13a-06.** Cùng bước cuối tour setTime(0.4), teleport và aerial(-71,13,340): T3 noibo mưa cho ảnh gần trắng, chỉ còn nét mảnh; BT3 hiện world đầy đủ. T1 noibo rất tối trong khi BT1 sáng rõ. FT3 khô/sáng chụp bản đồ bình thường, nên không kết luận lỗi xảy ra mọi boot hoặc do cờ NQ/SC. Đây là finding thị giác của công cụ gốc với --wait mặc định, cần điều tra state camera/thời tiết/chuyển thời gian. Không đổi wait hoặc làm lại một hàng sản phẩm để chọn ảnh đẹp. Lịch sử daynight có 9e8affcc4 merge(XB4H) và post có 3c0fd9151 merge(X0aF); đó là đầu mối xem xét, chưa phải thủ phạm đã chứng minh.

Repro tree: `bc6805f4be43269c3289af1a18dd0122e6621969`; hàng T3, T1, FT3 trong `runs.tsv` có lệnh đầy đủ. Nguồn: logs/T1.log, logs/T3.log, tour_review.tsv; git log --oneline --first-parent REL..BASE -- js/main.js js/daynight.js js/post.js; git blame BASE -L 1543,1570 -- js/main.js, -L 479,485 -- js/daynight.js và -L 178,186 -- tools/tour.mjs; json/history.json

**QA13a-07.** Tán cây noibo dày hơn rõ so REL tại quán hoa, hồ, phố gần bệnh viện và nhiều góc khác; cảnh phía sau bị che nhiều hơn. Nhà kèn có vòng hoa đỏ thay trạng thái bồn xanh/asset thiếu ở REL. Cần chủ gói xác nhận thay đổi mặc định là chủ ý; chưa có xác nhận đó. Màu sáng/tối còn phụ thuộc ánh sáng và thời tiết, không quy mọi khác biệt cho atlas cây. Không thấy đồ lễ NQ/SC trong các ảnh cờ tắt.

Repro tree: `bc6805f4be43269c3289af1a18dd0122e6621969`; hàng T1, T3 trong `runs.tsv` có lệnh đầy đủ. Nguồn: cặp PNG theo tên trong tour_review.tsv; git log --oneline --first-parent REL..BASE -- js/trees.js; git blame BASE -L 92,110 -- js/trees.js (atlas/CELL_SLOTS); json/history.json

**QA13a-08.** Nhãn địa danh/NPC noibo chuyển sang nền trắng bo góc và có kích thước lớn hơn; REL là chữ viền. Ví dụ cùng góc bưu điện và trường: nhãn chiếm/che nhiều world hơn. Đây là thay đổi UI/world ngoài cờ NQ/SC, cần chủ gói xác nhận chủ ý. Không gán cho TXP1a chỉ theo tên gói: lịch sử/blame chỉ ra world_labels.js, với roundedRect tại c836c0802 và nền tại 02115bbc5; NYCa có thay đổi cỡ chữ.

Repro tree: `bc6805f4be43269c3289af1a18dd0122e6621969`; hàng T1, T3 trong `runs.tsv` có lệnh đầy đủ. Nguồn: git log --oneline --first-parent REL..BASE -- js/world_labels.js; git blame BASE -L 250,278 -- js/world_labels.js; world.makeTextSprite tại js/world.js:22033–22038; json/history.json

**QA13a-09.** Vòm bảo tàng noibo màu kẽm tối thay vòm sáng REL; đình có rồng khối đặc xanh trên nóc thay nét/chi tiết cũ. Cặp T1 cùng góc và FT3 khô vẫn cho thấy khác biệt vật liệu/chi tiết. Cần chủ gói xác nhận chủ ý của các thay đổi mặc định. Source có slate/zincMaterial và ridgeDragonsSolid, phù hợp dấu vết; không gọi đây là nội dung NQ/SC bị leak.

Repro tree: `bc6805f4be43269c3289af1a18dd0122e6621969`; hàng T1, T3 trong `runs.tsv` có lệnh đầy đủ. Nguồn: git log --oneline --first-parent REL..BASE -- js/lm/baotang.js js/lm/dinhhk.js; git blame BASE -L 25,34 và 49,67 -- js/lm/baotang.js, -L 124,132 -- js/lm/dinhhk.js; json/history.json

**QA13a-10.** Ở cặp ảnh chợ cùng bố cục, REL có vạch giữa đường vàng, noibo có vạch trắng; FT3 khô cũng trắng. Cần chủ gói xác nhận chủ ý, không suy do thời tiết từ một cặp mưa/khô. roadnet.js có các cập nhật phân loại/hiển thị vạch một chiều trong CD9/CD10b, nhưng lượt quét chưa ánh xạ camera sang strip/way cụ thể nên chủ sở hữu chính xác giữ unknown.

Repro tree: `bc6805f4be43269c3289af1a18dd0122e6621969`; hàng T1, T3 trong `runs.tsv` có lệnh đầy đủ. Nguồn: git log --oneline --first-parent REL..BASE -- js/roadnet.js; git blame BASE -L 1501,1526 -- js/roadnet.js; json/history.json

**QA13a-11.** P3 street_s482: 639 calls so BP3 549 (+16.39%); tris +29.94%; p95 20.4 ms so 22.8 ms (-10.53%). Trần T3 tuyệt đối vẫn đạt (650 calls/6M tris). machineCpuBefore ở các lượt A/B vượt 10%, nên theo spec đây là S3 heads-up trên host bận, không quy CPU bận là nguyên nhân của tăng calls. P1/BP1 không có view vượt ngưỡng tăng calls 10% hoặc p95 15%.

Repro tree: `bc6805f4be43269c3289af1a18dd0122e6621969`; hàng P3, BP3 trong `runs.tsv` có lệnh đầy đủ. Nguồn: budget.tsv, json/P3.json, json/BP3.json; git log --oneline --first-parent REL..BASE -- js/main.js js/assets.js; git blame BASE -L 1380,1403 -- js/main.js, -L 165,173 -- js/assets.js; json/history.json

**QA13a-12.** Mảng mái trông rời gần THCS và dải ray dày phủ tiền cảnh đã có trên REL ở cùng tên ảnh; không coi là hồi quy 13/11. Một số góc cảng/rạp/trường nhìn tường hoặc tán cây nhiều, vì vậy ảnh này hạn chế đánh giá mặt tiền. Đây là ghi chú chất lượng/độ phủ thị giác, không khẳng định thiết kế hình học sai khi chưa có chẩn đoán.

Repro tree: `bc6805f4be43269c3289af1a18dd0122e6621969`; hàng T1, BT1 trong `runs.tsv` có lệnh đầy đủ. Nguồn: cặp PNG T1/BT1 và T3/BT3; git log --oneline --first-parent REL..BASE -- js/citygen.js; git blame BASE -L 1615,1632 -- js/citygen.js; tour đứng/điểm chọn trong logs/T*.log và json/tour-positions.json; json/history.json

Các đường dẫn 404 chung với REL: /assets/N1_Nam.glb, /assets/audio/ambience/ambience-street.ogg, /assets/audio/sfx/sfx-marker.ogg, /assets/horizon/land.png, /assets/lechan.glb, /assets/npc4_P1_l0_f0.glb, /assets/npc4_P2_l0_f0.glb, /assets/npc4_P2_l0_f1.glb, /assets/npc4_P4_l0_f0.glb, /assets_lite/N1_Nam.glb, /assets_lite/audio/ambience/ambience-street.ogg, /assets_lite/audio/sfx/sfx-marker.ogg, /assets_lite/horizon/land.png, /assets_lite/lechan.glb, /assets_lite/npc4_P1_l0_f0.glb, /assets_lite/npc4_P2_l0_f0.glb, /assets_lite/npc4_P2_l0_f1.glb, /assets_lite/npc4_P4_l0_f0.glb. Đường dẫn chỉ quan sát ở noibo: /assets/audio/ambience/ambience-bicycle-bell.ogg, /assets/audio/ambience/ambience-rain.ogg, /assets/audio/sfx/sfx-gust.ogg, /assets/audio/sfx/sfx-impact-car.ogg, /assets/audio/voice/hp_voice_014.ogg, /assets/audio/voice/hp_voice_069.ogg, /assets/audio/voice/hp_voice_070.ogg, /assets/audio/voice/hp_voice_073.ogg, /assets/audio/voice/hp_voice_074.ogg, /assets/n2s/N1_body_male.glb, /assets_lite/audio/ambience/ambience-bicycle-bell.ogg, /assets_lite/audio/ambience/ambience-rain.ogg, /assets_lite/audio/voice/hp_voice_014.ogg, /assets_lite/audio/voice/hp_voice_070.ogg. Đây là tập request quan sát, không phải census toàn bộ payload phát hành. `json/asset-census.json` giữ tập hai phía.

Không quan sát leak NQ/SC ở các ảnh mặc định hoặc tên object/UI được lấy mẫu. Với cờ bật, chỉ chấm crash/console/ngân sách; không ghi việc chưa tích hợp tính năng NQ/SC thành lỗi, vì SC07 chưa gộp.

## Kiểm thử hồi quy và selector

`node /Users/macstudio/hp-world-work/jobs-out/QA13a/deadline.mjs 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base bc6805f4be43269c3289af1a18dd0122e6621969 --run`

```text
TEST_SELECT pass=490 fail=5 files=28 ms=1063756 skip=1
```

Selector chọn 28/1653 tệp, full=no, chạy đủ root/net (có register), v2 (có register), pages và other theo chế độ của selector. Kết quả có 5 fail được phân loại **base/env**, 0 lỗi mới do giao phẩm: ba FIX2FU lỗi ENOENT scandir /proc trên Mac; hai ca pages bị source-context từ chối với cùng danh sách chẩn đoán trên base (không khẳng định đổi sang Linux sẽ làm hai ca này xanh). Đối chứng giữ HEAD đúng SHA ghim, tạm chuyển duy nhất báo cáo thuộc WRITE_SET ra ngoài rồi trả lại; git status và diff sạch, hash nguồn kiểm thử/watchdog khớp base. `json/base-error-comparison.json` so từng tên ca và toàn bộ phần lỗi trước stack, cả 5 giống hệt.

FIX2FU treo sau khi báo đủ ba lỗi: đã xác minh PID/start/quan hệ tới shell của phiên và cwd trước TERM/KILL, chỉ dọn fixture và worker của lượt này, để selector tiếp tục. `json/selector-owned-audit.json`, `json/selector-stall-cleanup.json` giữ bằng chứng. Đối chứng FIX2FU thêm helper theo dõi spawn/dọn con trước khi cha thoát để không bỏ lại fixture; không đổi nguồn kiểm thử, watchdog hay assertion, lỗi vẫn là cùng ENOENT. Các ca pages chỉ dùng dry-run/stub_wrangler, không gọi wrangler thật hoặc phát hành. Selector giữ nguyên mọi tệp được chọn, không ép browser-free hoặc bỏ test trình duyệt; các mock/guard không dùng làm số GPU. Không chạy full suite. Lệnh đối chứng chính: `node "$OUT/deadline.mjs" 660 node "$OUT/base_verify.mjs"`; các args và mã thoát ở `json/base-verification-results.json`.


Hồi quy mới `report_regression.test.mjs` ở thư mục bằng chứng chỉ kiểm giao phẩm báo cáo: SHA ghim, các hàng đã đo và cấu trúc bằng chứng. Base thiếu báo cáo nên đỏ; bản cuối phải xanh. Không có hồi quy sản phẩm được thêm/sửa trong repo. Bản cuối đạt cả plain Node và với register; BASE ghim trượt đúng vì báo cáo chưa tồn tại.

## Lệnh và khả năng tái hiện

Mọi lệnh GPU chạy tuần tự từ checkout BASE, qua gpulock; marker lease riêng từng hàng. Ngoại lệ BW chạy bản waterbfs của REL. `logs/<row>.log` giữ stdout/stderr và tham số Metal. Helper quan sát cũng chụp một ảnh trước close và ghi metadata, không chỉnh trạng thái game.

```sh
cd /Users/macstudio/hp-world-work/macq/wt/QA13a
set -o pipefail
BASE=bc6805f4be43269c3289af1a18dd0122e6621969
REL=3df640701547aee12f52235064c55efdb3d22a29
OUT=/Users/macstudio/hp-world-work/jobs-out/QA13a
RAW=/Users/macstudio/hp-world-work/tmp/qa13a_raw
dl(){ node "$OUT/deadline.mjs" "$@"; }
# Hai server QA đã được tạo và dừng theo ports.txt / cleanup.json:
python3 -m http.server 18730 --bind 127.0.0.1
git worktree add --detach '/Users/macstudio/hp-world-work/tmp/qa13a_rel' "$REL"
(cd '/Users/macstudio/hp-world-work/tmp/qa13a_rel' && python3 -m http.server 18731 --bind 127.0.0.1)
```

Các lệnh sau là bản ghi của từng lần chạy; khi tái hiện, tạo lại RAW và thư mục evidence con được ghi trong lệnh, xóa riêng marker lease của hàng đó trước khi chạy.

```sh
# SMOKE
HPW_QA_EXTRA='&qaTier=1' QA13A_EVIDENCE='/Users/macstudio/hp-world-work/tmp/qa13a_raw/SMOKE/close' 'node' '/Users/macstudio/hp-world-work/jobs-out/QA13a/deadline.mjs' '--lease' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.SMOKE' '--lease-sec' '420' '900' 'node' 'tools/qa/gpulock.mjs' 'run' '--' 'sh' '-c' 'touch "$0"; exec "$@"' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.SMOKE' 'node' '--import' '/Users/macstudio/hp-world-work/jobs-out/QA13a/observe.mjs' '/Users/macstudio/hp-world-work/jobs-out/QA13a/probe.mjs' '--port' '18730' '--png' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/SMOKE.png' '--json' '/Users/macstudio/hp-world-work/jobs-out/QA13a/json/SMOKE.json' '--quality' 'lite'

# W
HPW_QA_EXTRA='' HPW_DEBUG_DIR='/Users/macstudio/hp-world-work/tmp/qa13a_raw/W' QA13A_EVIDENCE='/Users/macstudio/hp-world-work/tmp/qa13a_raw/W/close' 'node' '/Users/macstudio/hp-world-work/jobs-out/QA13a/deadline.mjs' '300' 'node' 'tools/waterbfs.mjs'

# D0
HPW_QA_EXTRA='&qaTier=0' QA13A_EVIDENCE='/Users/macstudio/hp-world-work/tmp/qa13a_raw/D0/close' 'node' '/Users/macstudio/hp-world-work/jobs-out/QA13a/deadline.mjs' '--lease' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.D0' '--lease-sec' '420' '900' 'node' 'tools/qa/gpulock.mjs' 'run' '--' 'sh' '-c' 'touch "$0"; exec "$@"' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.D0' 'node' '--import' '/Users/macstudio/hp-world-work/jobs-out/QA13a/observe.mjs' 'tools/diag.mjs' '--port' '18730' '--quality' 'lite'

# D0.retry
HPW_QA_EXTRA='&qaTier=0' QA13A_EVIDENCE='/Users/macstudio/hp-world-work/tmp/qa13a_raw/D0.retry/close' 'node' '/Users/macstudio/hp-world-work/jobs-out/QA13a/deadline.mjs' '--lease' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.D0.retry' '--lease-sec' '420' '900' 'node' 'tools/qa/gpulock.mjs' 'run' '--' 'sh' '-c' 'touch "$0"; exec "$@"' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.D0.retry' 'node' '--import' '/Users/macstudio/hp-world-work/jobs-out/QA13a/observe.mjs' 'tools/diag.mjs' '--port' '18730' '--quality' 'lite'

# D1
HPW_QA_EXTRA='&qaTier=1' QA13A_EVIDENCE='/Users/macstudio/hp-world-work/tmp/qa13a_raw/D1/close' 'node' '/Users/macstudio/hp-world-work/jobs-out/QA13a/deadline.mjs' '--lease' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.D1' '--lease-sec' '420' '900' 'node' 'tools/qa/gpulock.mjs' 'run' '--' 'sh' '-c' 'touch "$0"; exec "$@"' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.D1' 'node' '--import' '/Users/macstudio/hp-world-work/jobs-out/QA13a/observe.mjs' 'tools/diag.mjs' '--port' '18730' '--quality' 'lite'

# D2
HPW_QA_EXTRA='&qaTier=2' QA13A_EVIDENCE='/Users/macstudio/hp-world-work/tmp/qa13a_raw/D2/close' 'node' '/Users/macstudio/hp-world-work/jobs-out/QA13a/deadline.mjs' '--lease' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.D2' '--lease-sec' '420' '900' 'node' 'tools/qa/gpulock.mjs' 'run' '--' 'sh' '-c' 'touch "$0"; exec "$@"' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.D2' 'node' '--import' '/Users/macstudio/hp-world-work/jobs-out/QA13a/observe.mjs' 'tools/diag.mjs' '--port' '18730' '--quality' 'full'

# D3
HPW_QA_EXTRA='&qaTier=3' QA13A_EVIDENCE='/Users/macstudio/hp-world-work/tmp/qa13a_raw/D3/close' 'node' '/Users/macstudio/hp-world-work/jobs-out/QA13a/deadline.mjs' '--lease' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.D3' '--lease-sec' '420' '900' 'node' 'tools/qa/gpulock.mjs' 'run' '--' 'sh' '-c' 'touch "$0"; exec "$@"' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.D3' 'node' '--import' '/Users/macstudio/hp-world-work/jobs-out/QA13a/observe.mjs' 'tools/diag.mjs' '--port' '18730' '--quality' 'full'

# T1
HPW_QA_EXTRA='&qaTier=1' QA13A_EVIDENCE='/Users/macstudio/hp-world-work/tmp/qa13a_raw/T1/close' 'node' '/Users/macstudio/hp-world-work/jobs-out/QA13a/deadline.mjs' '--lease' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.T1' '--lease-sec' '420' '1500' 'node' 'tools/qa/gpulock.mjs' 'run' '--' 'sh' '-c' 'touch "$0"; exec "$@"' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.T1' 'node' '--import' '/Users/macstudio/hp-world-work/jobs-out/QA13a/observe.mjs' 'tools/tour.mjs' '--port' '18730' '--out' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/T1' '--quality' 'lite'

# T3
HPW_QA_EXTRA='&qaTier=3' QA13A_EVIDENCE='/Users/macstudio/hp-world-work/tmp/qa13a_raw/T3/close' 'node' '/Users/macstudio/hp-world-work/jobs-out/QA13a/deadline.mjs' '--lease' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.T3' '--lease-sec' '420' '1500' 'node' 'tools/qa/gpulock.mjs' 'run' '--' 'sh' '-c' 'touch "$0"; exec "$@"' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.T3' 'node' '--import' '/Users/macstudio/hp-world-work/jobs-out/QA13a/observe.mjs' 'tools/tour.mjs' '--port' '18730' '--out' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/T3' '--quality' 'full'

# M1
HPW_QA_EXTRA='' QA13A_EVIDENCE='/Users/macstudio/hp-world-work/tmp/qa13a_raw/M1/close' 'node' '/Users/macstudio/hp-world-work/jobs-out/QA13a/deadline.mjs' '--lease' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.M1' '--lease-sec' '420' '900' 'node' 'tools/qa/gpulock.mjs' 'run' '--' 'sh' '-c' 'touch "$0"; exec "$@"' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.M1' 'node' '--import' '/Users/macstudio/hp-world-work/jobs-out/QA13a/observe.mjs' 'tools/mobile.mjs' '--port' '18730' '--out' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/M1'

# M2
HPW_QA_EXTRA='' QA13A_EVIDENCE='/Users/macstudio/hp-world-work/tmp/qa13a_raw/M2/close' 'node' '/Users/macstudio/hp-world-work/jobs-out/QA13a/deadline.mjs' '--lease' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.M2' '--lease-sec' '420' '900' 'node' 'tools/qa/gpulock.mjs' 'run' '--' 'sh' '-c' 'touch "$0"; exec "$@"' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.M2' 'node' '--import' '/Users/macstudio/hp-world-work/jobs-out/QA13a/observe.mjs' '/Users/macstudio/hp-world-work/jobs-out/QA13a/probe.mjs' '--port' '18730' '--png' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/M2.png' '--json' '/Users/macstudio/hp-world-work/jobs-out/QA13a/json/M2.json' '--vw' '375' '--vh' '812' '--mobile' '--quality' ''

# M3
HPW_QA_EXTRA='&qaTier=1' QA13A_EVIDENCE='/Users/macstudio/hp-world-work/tmp/qa13a_raw/M3/close' 'node' '/Users/macstudio/hp-world-work/jobs-out/QA13a/deadline.mjs' '--lease' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.M3' '--lease-sec' '420' '900' 'node' 'tools/qa/gpulock.mjs' 'run' '--' 'sh' '-c' 'touch "$0"; exec "$@"' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.M3' 'node' '--import' '/Users/macstudio/hp-world-work/jobs-out/QA13a/observe.mjs' '/Users/macstudio/hp-world-work/jobs-out/QA13a/probe.mjs' '--port' '18730' '--png' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/M3.png' '--json' '/Users/macstudio/hp-world-work/jobs-out/QA13a/json/M3.json' '--vw' '375' '--vh' '812' '--mobile' '--quality' ''

# M4
HPW_QA_EXTRA='' QA13A_EVIDENCE='/Users/macstudio/hp-world-work/tmp/qa13a_raw/M4/close' 'node' '/Users/macstudio/hp-world-work/jobs-out/QA13a/deadline.mjs' '--lease' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.M4' '--lease-sec' '420' '900' 'node' 'tools/qa/gpulock.mjs' 'run' '--' 'sh' '-c' 'touch "$0"; exec "$@"' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.M4' 'node' '--import' '/Users/macstudio/hp-world-work/jobs-out/QA13a/observe.mjs' '/Users/macstudio/hp-world-work/jobs-out/QA13a/probe.mjs' '--port' '18730' '--png' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/M4.png' '--json' '/Users/macstudio/hp-world-work/jobs-out/QA13a/json/M4.json' '--vw' '812' '--vh' '375' '--mobile' '--quality' ''

# F1
HPW_QA_EXTRA='&qaTier=1&nq2011=1&schools2011=1&nq2011date=2026-11-20T09:00' QA13A_EVIDENCE='/Users/macstudio/hp-world-work/tmp/qa13a_raw/F1/close' 'node' '/Users/macstudio/hp-world-work/jobs-out/QA13a/deadline.mjs' '--lease' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.F1' '--lease-sec' '420' '900' 'node' 'tools/qa/gpulock.mjs' 'run' '--' 'sh' '-c' 'touch "$0"; exec "$@"' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.F1' 'node' '--import' '/Users/macstudio/hp-world-work/jobs-out/QA13a/observe.mjs' 'tools/diag.mjs' '--port' '18730' '--quality' 'lite'

# F3
HPW_QA_EXTRA='&qaTier=3&nq2011=1&schools2011=1&nq2011date=2026-11-20T09:00' QA13A_EVIDENCE='/Users/macstudio/hp-world-work/tmp/qa13a_raw/F3/close' 'node' '/Users/macstudio/hp-world-work/jobs-out/QA13a/deadline.mjs' '--lease' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.F3' '--lease-sec' '420' '900' 'node' 'tools/qa/gpulock.mjs' 'run' '--' 'sh' '-c' 'touch "$0"; exec "$@"' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.F3' 'node' '--import' '/Users/macstudio/hp-world-work/jobs-out/QA13a/observe.mjs' 'tools/diag.mjs' '--port' '18730' '--quality' 'full'

# FP1
HPW_QA_EXTRA='&qaTier=1&nq2011=1&schools2011=1&nq2011date=2026-11-20T09:00' QA13A_EVIDENCE='/Users/macstudio/hp-world-work/tmp/qa13a_raw/FP1/close' 'node' '/Users/macstudio/hp-world-work/jobs-out/QA13a/deadline.mjs' '--lease' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.FP1' '--lease-sec' '420' '900' 'node' 'tools/qa/gpulock.mjs' 'run' '--' 'sh' '-c' 'touch "$0"; exec "$@"' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.FP1' 'node' '--import' '/Users/macstudio/hp-world-work/jobs-out/QA13a/observe.mjs' 'tools/perf.mjs' '--port' '18730' '--seed' '314159' '--json' '/Users/macstudio/hp-world-work/jobs-out/QA13a/json/FP1.json' '--quality' 'lite'

# FP3
HPW_QA_EXTRA='&qaTier=3&nq2011=1&schools2011=1&nq2011date=2026-11-20T09:00' QA13A_EVIDENCE='/Users/macstudio/hp-world-work/tmp/qa13a_raw/FP3/close' 'node' '/Users/macstudio/hp-world-work/jobs-out/QA13a/deadline.mjs' '--lease' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.FP3' '--lease-sec' '420' '900' 'node' 'tools/qa/gpulock.mjs' 'run' '--' 'sh' '-c' 'touch "$0"; exec "$@"' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.FP3' 'node' '--import' '/Users/macstudio/hp-world-work/jobs-out/QA13a/observe.mjs' 'tools/perf.mjs' '--port' '18730' '--seed' '314159' '--json' '/Users/macstudio/hp-world-work/jobs-out/QA13a/json/FP3.json' '--quality' 'full'

# FS1
HPW_QA_EXTRA='&qaTier=1&nq2011=1&schools2011=1&nq2011date=2026-11-20T09:00' QA13A_EVIDENCE='/Users/macstudio/hp-world-work/tmp/qa13a_raw/FS1/close' 'node' '/Users/macstudio/hp-world-work/jobs-out/QA13a/deadline.mjs' '--lease' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.FS1' '--lease-sec' '420' '900' 'node' 'tools/qa/gpulock.mjs' 'run' '--' 'sh' '-c' 'touch "$0"; exec "$@"' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.FS1' 'node' '--import' '/Users/macstudio/hp-world-work/jobs-out/QA13a/observe.mjs' '/Users/macstudio/hp-world-work/jobs-out/QA13a/probe.mjs' '--port' '18730' '--png' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/FS1.png' '--json' '/Users/macstudio/hp-world-work/jobs-out/QA13a/json/FS1.json' '--teleport' 'thptnq' '--quality' 'lite'

# FS3
HPW_QA_EXTRA='&qaTier=3&nq2011=1&schools2011=1&nq2011date=2026-11-20T09:00' QA13A_EVIDENCE='/Users/macstudio/hp-world-work/tmp/qa13a_raw/FS3/close' 'node' '/Users/macstudio/hp-world-work/jobs-out/QA13a/deadline.mjs' '--lease' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.FS3' '--lease-sec' '420' '900' 'node' 'tools/qa/gpulock.mjs' 'run' '--' 'sh' '-c' 'touch "$0"; exec "$@"' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.FS3' 'node' '--import' '/Users/macstudio/hp-world-work/jobs-out/QA13a/observe.mjs' '/Users/macstudio/hp-world-work/jobs-out/QA13a/probe.mjs' '--port' '18730' '--png' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/FS3.png' '--json' '/Users/macstudio/hp-world-work/jobs-out/QA13a/json/FS3.json' '--teleport' 'thptnq' '--quality' 'full'

# P0
HPW_QA_EXTRA='&qaTier=0' QA13A_EVIDENCE='/Users/macstudio/hp-world-work/tmp/qa13a_raw/P0/close' 'node' '/Users/macstudio/hp-world-work/jobs-out/QA13a/deadline.mjs' '--lease' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.P0' '--lease-sec' '420' '900' 'node' 'tools/qa/gpulock.mjs' 'run' '--' 'sh' '-c' 'touch "$0"; exec "$@"' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.P0' 'node' '--import' '/Users/macstudio/hp-world-work/jobs-out/QA13a/observe.mjs' 'tools/perf.mjs' '--port' '18730' '--seed' '314159' '--json' '/Users/macstudio/hp-world-work/jobs-out/QA13a/json/P0.json' '--quality' 'lite'

# P1
HPW_QA_EXTRA='&qaTier=1' QA13A_EVIDENCE='/Users/macstudio/hp-world-work/tmp/qa13a_raw/P1/close' 'node' '/Users/macstudio/hp-world-work/jobs-out/QA13a/deadline.mjs' '--lease' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.P1' '--lease-sec' '420' '900' 'node' 'tools/qa/gpulock.mjs' 'run' '--' 'sh' '-c' 'touch "$0"; exec "$@"' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.P1' 'node' '--import' '/Users/macstudio/hp-world-work/jobs-out/QA13a/observe.mjs' 'tools/perf.mjs' '--port' '18730' '--seed' '314159' '--json' '/Users/macstudio/hp-world-work/jobs-out/QA13a/json/P1.json' '--quality' 'lite'

# BP1
HPW_QA_EXTRA='&qaTier=1' QA13A_EVIDENCE='/Users/macstudio/hp-world-work/tmp/qa13a_raw/BP1/close' 'node' '/Users/macstudio/hp-world-work/jobs-out/QA13a/deadline.mjs' '--lease' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.BP1' '--lease-sec' '420' '900' 'node' 'tools/qa/gpulock.mjs' 'run' '--' 'sh' '-c' 'touch "$0"; exec "$@"' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.BP1' 'node' '--import' '/Users/macstudio/hp-world-work/jobs-out/QA13a/observe.mjs' 'tools/perf.mjs' '--port' '18731' '--seed' '314159' '--json' '/Users/macstudio/hp-world-work/jobs-out/QA13a/json/BP1.json' '--quality' 'lite'

# P2
HPW_QA_EXTRA='&qaTier=2' QA13A_EVIDENCE='/Users/macstudio/hp-world-work/tmp/qa13a_raw/P2/close' 'node' '/Users/macstudio/hp-world-work/jobs-out/QA13a/deadline.mjs' '--lease' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.P2' '--lease-sec' '420' '900' 'node' 'tools/qa/gpulock.mjs' 'run' '--' 'sh' '-c' 'touch "$0"; exec "$@"' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.P2' 'node' '--import' '/Users/macstudio/hp-world-work/jobs-out/QA13a/observe.mjs' 'tools/perf.mjs' '--port' '18730' '--seed' '314159' '--json' '/Users/macstudio/hp-world-work/jobs-out/QA13a/json/P2.json' '--quality' 'full'

# P3
HPW_QA_EXTRA='&qaTier=3' QA13A_EVIDENCE='/Users/macstudio/hp-world-work/tmp/qa13a_raw/P3/close' 'node' '/Users/macstudio/hp-world-work/jobs-out/QA13a/deadline.mjs' '--lease' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.P3' '--lease-sec' '420' '900' 'node' 'tools/qa/gpulock.mjs' 'run' '--' 'sh' '-c' 'touch "$0"; exec "$@"' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.P3' 'node' '--import' '/Users/macstudio/hp-world-work/jobs-out/QA13a/observe.mjs' 'tools/perf.mjs' '--port' '18730' '--seed' '314159' '--json' '/Users/macstudio/hp-world-work/jobs-out/QA13a/json/P3.json' '--quality' 'full'

# BP3
HPW_QA_EXTRA='&qaTier=3' QA13A_EVIDENCE='/Users/macstudio/hp-world-work/tmp/qa13a_raw/BP3/close' 'node' '/Users/macstudio/hp-world-work/jobs-out/QA13a/deadline.mjs' '--lease' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.BP3' '--lease-sec' '420' '900' 'node' 'tools/qa/gpulock.mjs' 'run' '--' 'sh' '-c' 'touch "$0"; exec "$@"' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.BP3' 'node' '--import' '/Users/macstudio/hp-world-work/jobs-out/QA13a/observe.mjs' 'tools/perf.mjs' '--port' '18731' '--seed' '314159' '--json' '/Users/macstudio/hp-world-work/jobs-out/QA13a/json/BP3.json' '--quality' 'full'

# BW
(cd '/Users/macstudio/hp-world-work/tmp/qa13a_rel' && HPW_QA_EXTRA='' HPW_DEBUG_DIR='/Users/macstudio/hp-world-work/tmp/qa13a_raw/BW' QA13A_EVIDENCE='/Users/macstudio/hp-world-work/tmp/qa13a_raw/BW/close' 'node' '/Users/macstudio/hp-world-work/jobs-out/QA13a/deadline.mjs' '300' 'node' 'tools/waterbfs.mjs')

# BD1
HPW_QA_EXTRA='&qaTier=1' QA13A_EVIDENCE='/Users/macstudio/hp-world-work/tmp/qa13a_raw/BD1/close' 'node' '/Users/macstudio/hp-world-work/jobs-out/QA13a/deadline.mjs' '--lease' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.BD1' '--lease-sec' '420' '900' 'node' 'tools/qa/gpulock.mjs' 'run' '--' 'sh' '-c' 'touch "$0"; exec "$@"' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.BD1' 'node' '--import' '/Users/macstudio/hp-world-work/jobs-out/QA13a/observe.mjs' 'tools/diag.mjs' '--port' '18731' '--quality' 'lite'

# BD3
HPW_QA_EXTRA='&qaTier=3' QA13A_EVIDENCE='/Users/macstudio/hp-world-work/tmp/qa13a_raw/BD3/close' 'node' '/Users/macstudio/hp-world-work/jobs-out/QA13a/deadline.mjs' '--lease' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.BD3' '--lease-sec' '420' '900' 'node' 'tools/qa/gpulock.mjs' 'run' '--' 'sh' '-c' 'touch "$0"; exec "$@"' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.BD3' 'node' '--import' '/Users/macstudio/hp-world-work/jobs-out/QA13a/observe.mjs' 'tools/diag.mjs' '--port' '18731' '--quality' 'full'

# BT1
HPW_QA_EXTRA='&qaTier=1' QA13A_EVIDENCE='/Users/macstudio/hp-world-work/tmp/qa13a_raw/BT1/close' 'node' '/Users/macstudio/hp-world-work/jobs-out/QA13a/deadline.mjs' '--lease' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.BT1' '--lease-sec' '420' '1500' 'node' 'tools/qa/gpulock.mjs' 'run' '--' 'sh' '-c' 'touch "$0"; exec "$@"' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.BT1' 'node' '--import' '/Users/macstudio/hp-world-work/jobs-out/QA13a/observe.mjs' 'tools/tour.mjs' '--port' '18731' '--out' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/BT1' '--quality' 'lite'

# BT3
HPW_QA_EXTRA='&qaTier=3' QA13A_EVIDENCE='/Users/macstudio/hp-world-work/tmp/qa13a_raw/BT3/close' 'node' '/Users/macstudio/hp-world-work/jobs-out/QA13a/deadline.mjs' '--lease' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.BT3' '--lease-sec' '420' '1500' 'node' 'tools/qa/gpulock.mjs' 'run' '--' 'sh' '-c' 'touch "$0"; exec "$@"' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.BT3' 'node' '--import' '/Users/macstudio/hp-world-work/jobs-out/QA13a/observe.mjs' 'tools/tour.mjs' '--port' '18731' '--out' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/BT3' '--quality' 'full'

# FT3
HPW_QA_EXTRA='&qaTier=3&nq2011=1&schools2011=1&nq2011date=2026-11-20T09:00' QA13A_EVIDENCE='/Users/macstudio/hp-world-work/tmp/qa13a_raw/FT3/close' 'node' '/Users/macstudio/hp-world-work/jobs-out/QA13a/deadline.mjs' '--lease' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.FT3' '--lease-sec' '420' '1500' 'node' 'tools/qa/gpulock.mjs' 'run' '--' 'sh' '-c' 'touch "$0"; exec "$@"' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/lease.FT3' 'node' '--import' '/Users/macstudio/hp-world-work/jobs-out/QA13a/observe.mjs' 'tools/tour.mjs' '--port' '18730' '--out' '/Users/macstudio/hp-world-work/tmp/qa13a_raw/FT3' '--quality' 'full'
```

## Độ phủ, dọn dẹp và phạm vi thay đổi

Không có hàng không chạy: đủ 25 ID bắt buộc (gồm BP1/BP3/BW vì REL có sẵn), một retry D0, và năm hàng tuỳ chọn BD1/BD3/BT1/BT3/FT3, tổng 31 bản ghi. D0/D0.retry/M1 là run-with-failure như bảng; không biến thành hàng thiếu hoặc số đo giả. Không có exit 75/LEASE_TIMEOUT hoặc renderer không phải Apple trong hàng có số đo. GPU cuối kết thúc 10:04:55 +07, trước launch stop 11:56:48 +07. RAW đã xoá sau khi xác minh hash của 60 ảnh giữ lại; danh sách gốc ở `json/raw-inventory.json`. Hai PID server đã kết thúc, worktree qa13a_rel đã gỡ; chỉ báo cáo thuộc WRITE_SET thay đổi.


Tự kiểm từng TASK 1–7, Hard stops và A0–A5 ở `self_review.md`. `cleanup.json` ghi server đã dừng và worktree REL đã gỡ. Incidental: không có thay đổi ngoài WRITE_SET. Không push, deploy, cài đặt hoặc tải payload.

## QA13a (2026-11-13)

Bài học để chuyển vào sổ tay sau này (KNOWLEDGE.md giữ chỉ đọc): đối chiếu cap ngoài với cap mặc định của adapter GPU Mac; giữ cả lần lỗi và lần thử lại. Fan-out tải module có thể gây reset ở server tĩnh, nên ghi rõ mọi giới hạn request dùng đối xứng A/B. __hp sẵn sàng/điều khiển có rect không chứng minh lớp hướng dẫn không che màn hình: cần xem ảnh và trạng thái overlay. Cảm ứng được xác nhận độc lập tier. Waterbfs lịch sử ghi PNG theo cwd, cần thu ảnh từ worktree riêng trước khi gỡ. Mọi nghi vấn merge phải đi kèm lịch sử/blame và mức chắc chắn, không suy chủ gói từ tên gần nhất.

STATUS: GO
