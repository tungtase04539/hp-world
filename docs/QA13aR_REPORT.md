# QA13aR — sửa shadow map vệ tinh và kiểm lại đủ payload

BASE: `a64a0a0abf5409e744ad2a46233651d6e1fd9330`. REL: `3df640701547aee12f52235064c55efdb3d22a29`. Nhánh: `mac/QA13aR`. Bắt đầu: 2026-11-13 15:07:54 +07. Bằng chứng: `/Users/macstudio/hp-world-work/jobs-out/QA13aR`.

ASSETS_SHA BASE: `0120be106238e95d8db230ce960061a1defa15ec`; REL: `6fc748d06e09e28d3bfd5fd3ca66cc2aaec644ae`. Hai payload được xuất bằng git archive từ đúng commit, không dùng fallback full/lite của cây kia. A0: 14/14 source contracts đạt; ba tệp asset bắt buộc ở mỗi cây có thật, đĩa trống ban đầu 951.9 GiB. Merge QA13a `55a775000` có trong first-parent BASE. Không đọc hoặc tạo final_gate.log.

Host darwin/arm64, Node v24.22.2, Chrome 157.0.8103.51. G = `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`, đọc từ __hp.gpu; tier đọc từ __hp.tier. Mỗi hàng GPU có hai trường này trong runs.tsv. Giữ nguyên preload/PW_PATH/CHROME_PATH của host; ANGLE Metal và gpulock thật. Bốn self-test deadline và chín self-test server đạt. Server chỉ bind loopback, cổng bind(0) theo MAC HOST RULES thay cho dải cổng cố định. Root được ưu tiên trước overlay; MIME/range 206/traversal đã kiểm.

| id | verdict | cause file:line trên BASE | repro URL + command | tier/gpu | before/after/evidence | owner merge hoặc ứng viên |
| --- | --- | --- | --- | --- | --- | --- |
| QA13a-06 T3 trắng | AERIAL_REGRESSION → FIXED | BASE js/daynight.js:608,612; js/main.js:1366 | http://127.0.0.1:49351/index.html?quality=full&qa=1&qaTier=3; C06 bên dưới | 3 / G | [trước](/Users/macstudio/hp-world-work/jobs-out/QA13aR/png/P-T3-showers-null-map.png) → [sau](/Users/macstudio/hp-world-work/jobs-out/QA13aR/png/FIX-P-T3-showers-aerial-6000.png) | legacy d79c919c1; tương tác renderer trong 3c0fd9151 merge(X0aF) |
| QA13a-06 T1 tối | HARNESS → FIXED | BASE tools/tour.mjs:184; js/daynight.js:417,441,455 | http://127.0.0.1:49351/index.html?quality=lite&qa=1&qaTier=1; C06-T1 | 1 / G | [overcast](/Users/macstudio/hp-world-work/jobs-out/QA13aR/png/P-T1-overcast-aerial-6000.png) → [tour clear](/Users/macstudio/hp-world-work/jobs-out/QA13aR/png/FIX-R06-T1-aerial.png) | 55a775000 merge(QA13a), finding về harness |
| QA13a-02 | HARNESS | fixture localhost thiếu payload; js/assets.js dùng asset local | R06-T3/T1, F1/F3, D3, BT3/BT1; lệnh đầy đủ trong runs.tsv | 1,3 / G | census.json: 18/18 URL cũ trả 200 | 55a775000 merge(QA13a), harness |
| QA13a-03 | HARNESS | fixture localhost thiếu payload; không phải kết luận từ khác tập request | F1/F3 tại LM_CENTROID.thptnq, hai cờ bật và idle 30 s | 1,3 / G | census.json: 14/14 URL cũ trả 200 | 55a775000 merge(QA13a), harness |
| QA13a-11 | HARNESS — không tái hiện mức tăng >10 % | đối chứng đủ payload, hai cặp xen kẽ | C11; http://127.0.0.1:49351/index.html?quality=full&qa=1&qaTier=3; REL :49352 | 3 / G | budget.tsv; JSON từng run | chưa quy một merge từ số cũ thiếu asset |

## QA13a-06

T3: cùng showers, giờ 0.4, vị trí (-71,13), camera trực giao cao 1200 m, near/far 1/1700. Trước sửa luma 236.77 ± 5.76: near-white. Sun.shadow.map hợp lệ 2048² trước aerial, bị dispose/null khi mapSize đổi 4096, còn main.js:1366 bỏ refresh khi mặt trời bị che. Shader vẫn dùng shadow. Tắt riêng rain, sky, AO, fog vật liệu hoặc ánh sáng không chữa trắng; fogDensity đọc từ GPU bằng 0. Tắt sun.castShadow hoặc buộc refresh đưa ảnh về 41.59. Giữ nguyên map trong chính lời gọi aerial đưa luma về 41.59 mà không đổi weather. Chỉ sky_dome có bbox vượt y=150 trong frustum; rain uCenter bám camera người chơi, không phải nguyên nhân trắng.

Bản sửa bỏ dispose/null ở cả vào và ra aerial, giữ yêu cầu độ phân giải, frustum và nhánh XB4. Renderer hiện hành tự resize map ở lần refresh thực kế tiếp (lib/three.module.js:9334); unit test ghim điều kiện này. Sau sửa showers 6 s: 41.59 ± 10.39; REL 41.85 ± 11.13 (Δ -0.26 mức luma). Map cũ còn hợp lệ dưới trời che; tour clear thực sự tạo map 4096. PLAYER showers trên cả hai cây bình thường. [triage06.json](/Users/macstudio/hp-world-work/jobs-out/QA13aR/triage06.json) giữ toàn bộ state, phép tắt và đường dẫn bằng chứng.

T1: overcast 6 s BASE 42.66, REL 42.88; PLAYER không có triệu chứng tối mạnh. Thay riêng đầu vào cloud/fog của ánh sáng đưa BASE lên 101.07. Weather của ảnh QA13a cũ không được ghi nên không gán một preset cho ảnh đó. Tour cũ không kiểm soát weather; bản sửa ghim clear ngay trước aerial, phục hồi trạng thái trước đó trong finally, thêm weather vào từng dòng JSON hiện có. Tour sau sửa T1 101.45; T3 88.48. Hai tour REL ghim cùng clear: T1 102.43, T3 89.12. Đã mở trực tiếp ảnh trắng trước sửa, showers sau sửa và hai ảnh tour clear; phố/công trình hiện lại đúng cấu trúc. Các số luma được đo trên PNG gốc 1280×720 trước khi thu nhỏ bằng sips.

| tier/gpu | weather | wait ms | sau sửa mean ± stddev | REL mean ± stddev | Δmean |
| --- | --- | --- | --- | --- | --- |
| 3/G | showers | 2500 | 41.59 ± 10.39 | 41.83 ± 11.05 | -0.25 |
| 3/G | showers | 6000 | 41.59 ± 10.39 | 41.85 ± 11.13 | -0.26 |
| 1/G | overcast | 6000 | 42.66 ± 11.25 | 42.88 ± 11.31 | -0.22 |
| 1/G | showers | 6000 | 40.88 ± 10.23 | 40.98 ± 10.24 | -0.10 |

Các cell trên có cùng weather/time/wait; chênh mean sau sửa dưới 0,3 mức trên thang 0–255, trong biến thiên của ảnh REL. Một probe bổ sung T3 overcast sau sửa 6 s có mean 43,18; REL overcast ở grid 2,5 s là 43,44 (khác wait, không trộn vào bảng cùng cell). Các cell che mây vẫn tối theo ánh sáng REL; bản sửa không tăng sáng thời tiết người chơi.

## QA13a-02/03

Census đủ R06-T3/T1, F1/F3, D3 và BT3/BT1. 18 URL chung + 14 URL noibo-only cũ đều có Git blob tại ASSETS_SHA BASE và HTTP HEAD 200 qua overlay: 32/32. OVERLAY_GAP=0, MISSING_PAYLOAD=0, unexplained 4xx=0. Các hàng game BASE này có 0 pageerror/console error và 0 HTTP 4xx. check_assets báo ĐỦ, local origin/assets-storage khớp pin. Đóng 02/03 là HARNESS từ payload và request thật; không suy hồi quy từ việc REL request tập URL khác.

## QA13a-11

2 cặp xen kẽ P3,BP3; seed 314159, full, 3/G, đủ asset đúng mỗi pin. P là BASE cộng bản sửa aerial; đường chơi thường trong perf không đổi. Median là median của từng số per-run, không gộp các frame thành nhiều cặp độc lập.

| view | tier/gpu | calls P / REL | Δcalls | tris P / REL | Δtris | median p95 P / REL ms | Δp95 | headroom tới 650 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| cam_spawn | 3/G | 509.0 / 445.0 | +14.38 % | 3147516 / 2910998 | +8.12 % | 21.40 / 21.05 | +1.66 % | 141.0 |
| street_s482 | 3/G | 589.5 / 597.0 | -1.26 % | 2721149 / 2979940 | -8.68 % | 20.90 / 21.00 | -0.48 % | 60.5 |
| junction_quanhoa | 3/G | 454.0 / 477.0 | -4.82 % | 2968314 / 3389182 | -12.42 % | 21.45 / 21.15 | +1.42 % | 196.0 |
| high_center | 3/G | 459.0 / 465.0 | -1.29 % | 2748323 / 3186961 | -13.76 % | 20.65 / 20.85 | -0.96 % | 191.0 |
| lake | 3/G | 259.0 / 410.0 | -36.83 % | 2458098 / 3230139 | -23.90 % | 20.65 / 20.65 | +0.00 % | 391.0 |

| run | tier/gpu | machineCpuBefore (%) |
| --- | --- | --- |
| P3-1 | 3/G | 7.4, 5.9, 6.1 |
| P3-2 | 3/G | 3.5, 5.7, 7.5 |
| BP3-1 | 3/G | 4.3, 3.9, 4.5 |
| BP3-2 | 3/G | 6.6, 7.8, 15.2 |

Không chạy cặp thứ ba: Δcalls sau hai cặp nằm ngoài khoảng +7…+13 %. Không cần attribution vì street_s482 median không vượt +10 %. Số cũ QA13a là một cặp trên host bận, thiếu payload; không dùng nó để quy chủ hệ. HARNESS ở bảng nghĩa là mức tăng cũ không tái hiện trong đối chứng này; chưa chứng minh một nguyên nhân duy nhất cho số perf cũ. Số đo CPU trước từng run được giữ trong bảng, không dùng CPU để giải thích tăng draw calls. Không có phê duyệt owner hoặc phê duyệt thị giác.

## Gates và selector

Hồi quy mới thực thi thân hàm thật bằng Node, không mở browser. Detached BASE: 2 pass / 4 fail đúng shadow cache, pin/restore và metadata. Sau sửa: 6/6 plain Node và 6/6 với register, 0 skip/todo. Các case giữ map trên cả hai chiều, map không cấp khi shadow tắt, XB4 cache riêng, renderer resize, phục hồi weather khi camera/wait/capture lỗi và weather mỗi dòng JSON. [base-red.tap](/Users/macstudio/hp-world-work/jobs-out/QA13aR/base-red.tap), [final.tap](/Users/macstudio/hp-world-work/jobs-out/QA13aR/final.tap), [final-register.tap](/Users/macstudio/hp-world-work/jobs-out/QA13aR/final-register.tap).

Danh sách hồi quy chỉ định: 78 pass / 0 fail / 3 skip có sẵn ở A8 (cần bộ nguồn xuất A8, không phải HTTP asset game thiếu). NX264 tour cleanup headless xanh; waterbfs exit 0 sau sửa. Gate mới chỉ Node; các fixture browser có sẵn do regression chọn vẫn chạy headless, không dùng số fixture phần mềm làm số GPU.

Selector gốc --base a64a0a0abf5409e744ad2a46233651d6e1fd9330 --run --no-cache: full=false, 570/1682 tệp. Exit 124 ở trần 2400 s trong nhóm server, sau khi hoàn tất 331 tệp root/net, v2, pages, other. Đã chạy lại nguyên 239 tệp server được chọn qua runTests của cùng bản test_select; không bỏ tệp nào và không chạy full suite. Coverage 570/570. Dòng thật từ lượt tiếp nối:

```text
TEST_SELECT pass=2000 fail=5 files=239 ms=2113732 skip=4
```

| nhóm đã hoàn tất ở lượt đầu | tests | pass | fail | skip |
| --- | --- | --- | --- | --- |
| root+net (register) | 1042 | 1027 | 10 | 5 |
| v2 | 2612 | 2592 | 18 | 2 |
| pages+wave7+mapdata | 178 | 172 | 6 | 0 |
| other | 756 | 748 | 0 | 8 |

Tổng 6539 pass / 39 fail / 19 skip. 34 fail trong bốn nhóm đầu thuộc 13 tệp, cộng 5 fail server trong 3 tệp; cả 16 tệp unchanged so với BASE. Mỗi ca lỗi có cùng tên và dòng thông báo lỗi đầu trên detached BASE, sau chuẩn hóa đường dẫn cây, cổng loopback, timestamp, scratch và PID trong /proc. Server BASE dùng liên kết tới đúng bộ dependency đã cài của checkout, không cài thêm gói; liên kết được tháo trước khi gỡ worktree. Các lỗi server gồm đường Linux /work, /proc và NX140 control/RSS; ca synchronous NX140 được tái hiện riêng cùng assertion. G17bF tái hiện cả 390/1280 px night ở BASE và cũng có lượt xanh: lỗi đọc kích thước SVG use bất đồng bộ của fixture. A10 còn khớp toàn bộ TAP sau chuẩn hóa path/duration. [base-error-comparison.json](/Users/macstudio/hp-world-work/jobs-out/QA13aR/json/base-error-comparison.json) và các base-*.tap giữ diagnostics. FIX2FU/I1e lỗi /proc đã báo trước khi fixture treo; chỉ dọn PID đã xác minh ancestry của lượt này và cwd trong worktree/jobs-out, ghi fixture-reap-*.json. Không sửa assertion, watchdog sản phẩm hoặc các công cụ text/build để làm xanh.

## Lệnh tái hiện

Helpers và lệnh đầy đủ từng lượt ở [runs.tsv](/Users/macstudio/hp-world-work/jobs-out/QA13aR/runs.tsv). Phục vụ checkout được chọn bằng serve.mjs với overlay giải nén đúng ASSETS_SHA; bind loopback cổng 0 rồi thay P/PR trong lệnh. Những cổng dưới đây là cổng thực lúc đo, đã dừng ở cuối công việc.

```sh
# C06 (BASE trước sửa cho trắng; bản sửa giữ nguyên showers)
HPW_QA_EXTRA='&qaTier=3' dl 420 G node "$OUT/aerial.mjs" --port 49351 --quality full --tier 3 --weather showers --mode aerial --wait 6000 --png "$OUT/png/repro.png" --json "$OUT/json/repro.json"
# C06-T1: cùng preset trên P và PR; PLAYER dùng --mode player
HPW_QA_EXTRA='&qaTier=1' dl 420 G node "$OUT/aerial.mjs" --port 49351 --quality lite --tier 1 --weather overcast --mode aerial --wait 6000 --png "$OUT/png/repro-t1.png" --json "$OUT/json/repro-t1.json"
# C11: xen kẽ P rồi PR, lặp hai cặp
HPW_QA_EXTRA='&qaTier=3' dl 900 G node tools/perf.mjs --port P --quality full --seed 314159 --json "$OUT/json/P3.json"
dl 300 node --test --test-concurrency=1 tests/qa/qa13ar_aerial.test.mjs
dl 180 node /Users/macstudio/hp-world-work/macq/jobs/QA13aR/incoming/inputs/box-attach/primer/test_select.mjs --base a64a0a0abf5409e744ad2a46233651d6e1fd9330 --json --no-cache
dl 2400 node --import "$OUT/selector_guard.mjs" /Users/macstudio/hp-world-work/macq/jobs/QA13aR/incoming/inputs/box-attach/primer/test_select.mjs --base a64a0a0abf5409e744ad2a46233651d6e1fd9330 --run --no-cache
dl 2400 node --import "$OUT/selector_guard.mjs" "$OUT/continue_selector.mjs"
```

## Ma trận thực thi

PASS ở hàng là lệnh thu thập thành công; triage06.json phân loại triệu chứng thị giác. Hai hàng PR đầu lỗi helper uNight của shader REL cũ; giữ nguyên log và chạy lại probe2, không tính thành lỗi JS game. Không có retry lease/Chrome/boot cần thiết. Các hàng required đều có số đo tier/GPU; không thiếu hàng A1.

| row | exit | giây | tier/gpu | JS | 4xx | verdict |
| --- | --- | --- | --- | --- | --- | --- |
| R06-T3 | 0 | 148.44 | 3/G | 0 | 0 | PASS |
| R06-T1 | 0 | 96.04 | 1/G | 0 | 0 | PASS |
| P-T3-none-aerial-2500 | 0 | 27.05 | 3/G | 0 | 0 | PASS |
| P-T3-clear-aerial-2500 | 0 | 29.72 | 3/G | 0 | 0 | PASS |
| P-T3-showers-aerial-2500 | 0 | 29.13 | 3/G | 0 | 0 | PASS |
| P-T3-showers-player-2500 | 0 | 29.34 | 3/G | 0 | 0 | PASS |
| P-T1-none-aerial-2500 | 0 | 25.30 | 1/G | 0 | 0 | PASS |
| P-T1-clear-aerial-2500 | 0 | 28.61 | 1/G | 0 | 0 | PASS |
| P-T1-overcast-aerial-2500 | 0 | 28.57 | 1/G | 0 | 0 | PASS |
| P-T1-showers-aerial-2500 | 0 | 28.40 | 1/G | 0 | 0 | PASS |
| P-T1-overcast-player-2500 | 0 | 28.23 | 1/G | 0 | 0 | PASS |
| PR-T3-none-aerial-2500 | 1 | 47.06 | 3/G | 0 | 0 | FINDING |
| PR-T3-clear-aerial-2500 | 1 | 23.85 | 3/G | 0 | 0 | FINDING |
| PR-T3-showers-aerial-2500 | 0 | 47.61 | 3/G | 0 | 0 | PASS |
| PR-T3-showers-player-2500 | 0 | 27.19 | 3/G | 0 | 0 | PASS |
| PR-T1-none-aerial-2500 | 0 | 69.57 | 1/G | 0 | 0 | PASS |
| PR-T1-clear-aerial-2500 | 0 | 74.00 | 1/G | 0 | 0 | PASS |
| PR-T1-overcast-aerial-2500 | 0 | 34.31 | 1/G | 0 | 0 | PASS |
| PR-T1-showers-aerial-2500 | 0 | 46.61 | 1/G | 0 | 0 | PASS |
| PR-T1-overcast-player-2500 | 0 | 47.57 | 1/G | 0 | 0 | PASS |
| PR-T3-none-aerial-2500-probe2 | 0 | 23.76 | 3/G | 0 | 0 | PASS |
| PR-T3-clear-aerial-2500-probe2 | 0 | 47.67 | 3/G | 0 | 0 | PASS |
| P-T3-cloudy-aerial-2500 | 0 | 27.59 | 3/G | 0 | 0 | PASS |
| P-T3-overcast-aerial-2500 | 0 | 27.46 | 3/G | 0 | 0 | PASS |
| P-T3-showers-aerial-6000 | 0 | 40.36 | 3/G | 0 | 0 | PASS |
| P-T1-overcast-aerial-6000 | 0 | 40.86 | 1/G | 0 | 0 | PASS |
| P-T1-showers-aerial-6000 | 0 | 30.58 | 1/G | 0 | 0 | PASS |
| PR-T3-cloudy-aerial-2500 | 0 | 26.02 | 3/G | 0 | 0 | PASS |
| PR-T3-overcast-aerial-2500 | 0 | 26.22 | 3/G | 0 | 0 | PASS |
| PR-T3-showers-aerial-6000 | 0 | 41.28 | 3/G | 0 | 0 | PASS |
| PR-T1-overcast-aerial-6000 | 0 | 38.12 | 1/G | 0 | 0 | PASS |
| PR-T1-showers-aerial-6000 | 0 | 45.42 | 1/G | 0 | 0 | PASS |
| P-T3-showers-bisect2 | 0 | 35.34 | 3/G | 0 | 0 | PASS |
| P-T3-showers-trace | 0 | 33.87 | 3/G | 0 | 0 | PASS |
| P-T3-showers-rt | 0 | 36.17 | 3/G | 0 | 0 | PASS |
| P-T3-showers-sync | 0 | 35.62 | 3/G | 0 | 0 | PASS |
| P-T3-showers-hooks | 0 | 38.12 | 3/G | 0 | 0 | PASS |
| P-T3-showers-keep-map | 0 | 31.40 | 3/G | 0 | 0 | PASS |
| P-T3-showers-null-map | 0 | 31.16 | 3/G | 0 | 0 | PASS |
| FIX-P-T3-showers-aerial-2500 | 0 | 28.93 | 3/G | 0 | 0 | PASS |
| FIX-P-T3-showers-aerial-6000 | 0 | 31.86 | 3/G | 0 | 0 | PASS |
| FIX-P-T3-overcast-aerial-6000 | 0 | 32.15 | 3/G | 0 | 0 | PASS |
| FIX-P-T1-overcast-aerial-6000 | 0 | 31.02 | 1/G | 0 | 0 | PASS |
| FIX-P-T1-showers-aerial-6000 | 0 | 30.70 | 1/G | 0 | 0 | PASS |
| FIX-R06-T3 | 0 | 148.31 | 3/G | 0 | 0 | PASS |
| FIX-R06-T1 | 0 | 95.70 | 1/G | 0 | 0 | PASS |
| F1 | 0 | 52.15 | 1/G | 0 | 0 | PASS |
| F3 | 0 | 53.00 | 3/G | 0 | 0 | PASS |
| D3 | 0 | 14.30 | 3/G | 0 | 0 | PASS |
| BT3 | 0 | 207.04 | 3/G | 0 | 0 | PASS |
| BT1 | 0 | 110.24 | 1/G | 0 | 0 | PASS |
| P3-1 | 0 | 51.57 | 3/G | 0 | 0 | PASS |
| BP3-1 | 0 | 50.34 | 3/G | 0 | 0 | PASS |
| P3-2 | 0 | 51.66 | 3/G | 0 | 0 | PASS |
| BP3-2 | 0 | 49.78 | 3/G | 0 | 0 | PASS |

## Phạm vi và dọn dẹp

Diff: js/daynight.js giữ cached map; tools/tour.mjs pin/restore weather và chỉ thêm trường JSON; tests/qa/qa13ar_aerial.test.mjs ghim nguyên nhân; báo cáo này. main.js, weatherfx, skymodel, post, assets và KNOWLEDGE.md không sửa. Incidental: không có. Hash product/test không đổi sau mốc fix stop. Server own PIDs đã dừng, worktree REL và detached BASE đã gỡ, RAW đã xóa. Evidence 351 tệp, depth 2, 52 PNG, cạnh dài tối đa 960px. Những ảnh phép tắt ít thông tin được bỏ theo giới hạn, số gốc vẫn ở JSON. [self_review.md](/Users/macstudio/hp-world-work/jobs-out/QA13aR/self_review.md) kiểm lại TASK 1–6, A0–A6 và hard stops.

## QA13aR (2026-11-13)

Giữ tài nguyên shadow đang được sampler dùng khi vòng lặp có thể bỏ refresh; resize tại lần vẽ thực thay vì null hóa trước. Đối chiếu ảnh cần ghim cả giờ, weather và payload, ghi weather ngay tại mỗi shot. BASE đối chứng trên Mac tách lỗi fixture Linux và lỗi giao phẩm bằng cùng ca/assertion, không đổi expectation để che lỗi.

STATUS: GO
