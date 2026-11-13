# NQ14F — tour native, golden và hiệu năng nq2011

**NO-GO cho nghiệm thu sản phẩm.** Đã chụp đủ 48 golden thật, manifest hợp lệ, 12/12 SSIM và đủ 10 cửa sổ hiệu năng trên Apple M5 Ultra / ANGLE Metal. Hai finding sản phẩm còn mở: sync mặc định ON và bảng đen bị cắt/che ở 390×844. Cổng 0 lỗi console vẫn không đạt vì bộ asset cục bộ thiếu, tái hiện trên BASE.

BASE ghim: `0dcbe4eba8c5437df5b1f8762116e0346b3d2d0c`; nhánh riêng `mac/NQ14F`. E là thư mục bằng chứng `jobs-out/NQ14F` được giao. Không dùng ref noibo cục bộ làm diff target. `fix/NQ14` thực tế trỏ tới merge NQ15 cũ và đã là tổ tiên; đã chạy merge nhánh đó, rồi merge `--no-ff 1f3b32b81` để lấy đúng năm tệp NQ14. Trước final tests, merge lại BASE ghim trả “Already up to date”. `drive.json`, `base-merge-final.log`.

## Thay đổi và hành trình

Giữ thư viện tour thuần Node và các ngưỡng gốc. Runner thêm query sync rõ ràng: record/perf OFF, check ON trong solo, audit default bỏ query; thêm capture-only cho 390×844 không ghi golden; bấm nút `rotateDismiss` của sản phẩm trước hành trình dọc. Test tự nạp register ngay câu đầu, chỉ import mô-đun repo động sau đó.

Hành trình thật dùng teleport gần cổng → KeyE → picker → chọn student/save → đồng phục → camera photo→flagpole → D1/KeyE → panel/liên kết phòng → gửi lời mẫu → watch_show → tường → rời phòng. Chỉ `qa.walkTo` bên trong ô phòng; các lần dùng được ghi ở taps. Không dùng qa.enter để vượt cửa. NQ18 dùng báo cáo thực tế `docs/NQ18c_REPORT.md` thay tên chưa tồn tại trong spec.

Lượt record đầu đạt 44/48 vì runner bỏ qua nút “Vẫn chơi màn hình dọc”. Giữ nguyên `rec/summary.json`, log và ảnh lỗi. Sau sửa harness, `--record --variants m1 --out "$OUT/rec-m1"` chụp lại đủ 12 cảnh; manifest thay bằng PNG native mới. Bộ cuối lấy t1/t2/t3 từ rec và m1 từ rec-m1; `final-record-rows.json` ghi nguồn từng dòng. Không tạo ảnh hoặc manifest giả.

## A0–A6

| Cổng | Kết quả cuối | Bằng chứng trong E |
| --- | --- | --- |
| A0 | PASS: đọc CLAUDE, KNOWLEDGE liên quan và DESIGN §1/2/3 NQ14/6–8; source contracts 21/21 trên BASE | requires.json |
| A1 | PASS: 48 census hits có quyết định; drive từ báo cáo và nguồn ghim | census.txt, drive.json |
| A2 | PASS: 10/10 plain và 10/10 preload, 0 fail/skip/todo; BASE 0/10, đúng assertion tám cảnh thiếu và regression sync đỏ | base-red.tap, base-sync-regression.tap, final-plain.tap, final-preload.tap |
| A3 | 48/48 PNG, 20/20 room budgets, 12/12 SSIM; FAIL: 0 lỗi console và readability mobile | native-summary.json, rec/, rec-m1/, chk/, visual-review.json |
| A4 | Đủ 10/10; FPS ratio 1.006024, cả ba yard budgets PASS; runner exit 1 do lỗi asset giữ nguyên | perf/perf.csv, perf/summary.json, perf/boots.json |
| A5 | Named regression 521/521, 0 fail/skip/todo; DESIGN bổ sung 42/42; selector chỉ chạy 60 file, các lỗi đã đối chứng BASE | regression-named.tap, design-regression.tap, selector.log, base-comparison-summary.json |
| A6 | PASS phạm vi: 54 tệp trong WRITE_SET; 48 PNG + manifest; không sửa js/content/css/KNOWLEDGE hay test khác | scope.json, final-diff-stat.txt, self_review.md |

Mỗi lệnh dài có deadline riêng, server dùng cổng 0 và đóng trong finally. Mọi boot NQ qua `tools/qa/launch.mjs::openGame`, lease theo boot và `--use-angle=metal`; không dùng software renderer cho số đo. A3/A4 hoàn tất trước T+100/T+130 của vòng sửa; thời điểm UTC trong phase-exits.json và after-perf-exits.json.

## Ma trận scene × variant

GPU của mọi dòng: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`, đo từ cả `__hp.gpu` và WebGL renderer; tier lấy từ `__hp.tier`. Calls/tris = main+other P95. Cột lỗi là snapshot console/page tại ảnh, không lọc 404. SSIM chỉ chạy cho t2.

| Scene | Variant / tier | GPU | FPS | p95 ms | Calls | Tris | SSIM | Lỗi |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| gate | t1 / 1 | Apple M5 Ultra / Metal | 59.88 | 18.60 | 317 | 995158 | — | 7 |
| gate | t2 / 2 | Apple M5 Ultra / Metal | 59.88 | 20.10 | 305 | 1763375 | 0.999361 | 7 |
| gate | t3 / 3 | Apple M5 Ultra / Metal | 59.88 | 21.00 | 430 | 2588451 | — | 7 |
| gate | m1 / 1 | Apple M5 Ultra / Metal | 59.88 | 18.90 | 202 | 736160 | — | 7 |
| picker | t1 / 1 | Apple M5 Ultra / Metal | 60.24 | 18.50 | 313 | 978042 | — | 11 |
| picker | t2 / 2 | Apple M5 Ultra / Metal | 59.88 | 21.20 | 301 | 1753895 | 0.997635 | 11 |
| picker | t3 / 3 | Apple M5 Ultra / Metal | 59.88 | 20.70 | 427 | 2576611 | — | 11 |
| picker | m1 / 1 | Apple M5 Ultra / Metal | 59.88 | 18.40 | 197 | 724289 | — | 11 |
| uniform | t1 / 1 | Apple M5 Ultra / Metal | 59.88 | 17.60 | 309 | 947518 | — | 11 |
| uniform | t2 / 2 | Apple M5 Ultra / Metal | 60.24 | 20.90 | 291 | 1724671 | 0.998097 | 11 |
| uniform | t3 / 3 | Apple M5 Ultra / Metal | 59.88 | 21.50 | 415 | 2536276 | — | 11 |
| uniform | m1 / 1 | Apple M5 Ultra / Metal | 59.88 | 18.40 | 192 | 690271 | — | 11 |
| yard_gather | t1 / 1 | Apple M5 Ultra / Metal | 59.88 | 19.20 | 278 | 987792 | — | 7 |
| yard_gather | t2 / 2 | Apple M5 Ultra / Metal | 59.88 | 19.90 | 256 | 1775815 | 0.998995 | 7 |
| yard_gather | t3 / 3 | Apple M5 Ultra / Metal | 59.88 | 19.70 | 370 | 2615004 | — | 7 |
| yard_gather | m1 / 1 | Apple M5 Ultra / Metal | 59.88 | 17.70 | 128 | 670284 | — | 7 |
| yard_flag | t1 / 1 | Apple M5 Ultra / Metal | 60.24 | 18.30 | 286 | 989597 | — | 13 |
| yard_flag | t2 / 2 | Apple M5 Ultra / Metal | 59.88 | 20.20 | 273 | 1779338 | 0.999524 | 11 |
| yard_flag | t3 / 3 | Apple M5 Ultra / Metal | 59.88 | 18.80 | 387 | 2610360 | — | 11 |
| yard_flag | m1 / 1 | Apple M5 Ultra / Metal | 60.24 | 19.20 | 127 | 664211 | — | 11 |
| yard_show | t1 / 1 | Apple M5 Ultra / Metal | 60.24 | 20.50 | 286 | 993744 | — | 7 |
| yard_show | t2 / 2 | Apple M5 Ultra / Metal | 59.88 | 18.70 | 271 | 1781485 | 0.997796 | 7 |
| yard_show | t3 / 3 | Apple M5 Ultra / Metal | 59.88 | 19.50 | 388 | 2621702 | — | 7 |
| yard_show | m1 / 1 | Apple M5 Ultra / Metal | 59.88 | 19.20 | 128 | 669922 | — | 7 |
| yard_confetti | t1 / 1 | Apple M5 Ultra / Metal | 60.24 | 17.80 | 287 | 994336 | — | 7 |
| yard_confetti | t2 / 2 | Apple M5 Ultra / Metal | 60.24 | 17.70 | 272 | 1783445 | 0.994001 | 7 |
| yard_confetti | t3 / 3 | Apple M5 Ultra / Metal | 60.24 | 19.50 | 389 | 2625062 | — | 7 |
| yard_confetti | m1 / 1 | Apple M5 Ultra / Metal | 59.88 | 18.00 | 129 | 670528 | — | 7 |
| nq_hanh_lang | t1 / 1 | Apple M5 Ultra / Metal | 60.24 | 17.30 | 19 | 4235 | — | 13 |
| nq_hanh_lang | t2 / 2 | Apple M5 Ultra / Metal | 59.88 | 17.46 | 19 | 6615 | 0.999999 | 11 |
| nq_hanh_lang | t3 / 3 | Apple M5 Ultra / Metal | 60.24 | 17.72 | 19 | 6727 | — | 13 |
| nq_hanh_lang | m1 / 1 | Apple M5 Ultra / Metal | 60.61 | 17.52 | 18 | 4233 | — | 11 |
| nq_truyen_thong | t1 / 1 | Apple M5 Ultra / Metal | 60.61 | 17.62 | 13 | 2948 | — | 13 |
| nq_truyen_thong | t2 / 2 | Apple M5 Ultra / Metal | 59.88 | 17.82 | 13 | 3060 | 0.999992 | 11 |
| nq_truyen_thong | t3 / 3 | Apple M5 Ultra / Metal | 60.24 | 17.36 | 13 | 3172 | — | 13 |
| nq_truyen_thong | m1 / 1 | Apple M5 Ultra / Metal | 60.61 | 18.52 | 10 | 2005 | — | 11 |
| nq_lop_hoc | t1 / 1 | Apple M5 Ultra / Metal | 60.61 | 19.04 | 20 | 6970 | — | 13 |
| nq_lop_hoc | t2 / 2 | Apple M5 Ultra / Metal | 60.24 | 17.82 | 20 | 7242 | 0.999968 | 11 |
| nq_lop_hoc | t3 / 3 | Apple M5 Ultra / Metal | 60.24 | 17.66 | 20 | 7274 | — | 13 |
| nq_lop_hoc | m1 / 1 | Apple M5 Ultra / Metal | 59.52 | 18.16 | 17 | 6942 | — | 11 |
| nq_hoi_truong | t1 / 1 | Apple M5 Ultra / Metal | 60.24 | 17.96 | 24 | 13202 | — | 13 |
| nq_hoi_truong | t2 / 2 | Apple M5 Ultra / Metal | 60.24 | 17.20 | 30 | 13286 | 0.999094 | 11 |
| nq_hoi_truong | t3 / 3 | Apple M5 Ultra / Metal | 59.17 | 17.50 | 30 | 13286 | — | 13 |
| nq_hoi_truong | m1 / 1 | Apple M5 Ultra / Metal | 60.24 | 17.58 | 22 | 12461 | — | 11 |
| wall | t1 / 1 | Apple M5 Ultra / Metal | 60.24 | 17.26 | 19 | 4235 | — | 13 |
| wall | t2 / 2 | Apple M5 Ultra / Metal | 59.88 | 17.52 | 19 | 6615 | 1.000000 | 11 |
| wall | t3 / 3 | Apple M5 Ultra / Metal | 59.17 | 17.82 | 19 | 6727 | — | 13 |
| wall | m1 / 1 | Apple M5 Ultra / Metal | 60.61 | 18.56 | 15 | 4183 | — | 11 |

48 PNG: **1,569,172 bytes**, lớn nhất **48,494 bytes**; mỗi cạnh dài 192 px, manifest 48 SHA-256 khớp bytes. Dưới 64 KiB/PNG và 3 MiB tổng. Không host path/user name trong manifest hoặc golden metadata.

Font ready 48/48; SVG text/tspan Việt 0; DOM NFC sai 0; canvas NFC sai 0; lời vừa gửi hiện trong texture 4/4; đồng phục state và ảnh 4/4. Room stats dùng nguồn 30 render của scene nq-player khi cửa sổ gfx không có frame; source/n/samples nằm trong JSON. SSIM min=0.994001, max=1.000000, không giảm ngưỡng, không cần rerun SSIM.

## Ngân sách và ABBA

| Tier | Room max calls / tris quan sát | Budget calls / tris | Yard Δcalls | Limit + tol | Δshadow | Δtris |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| T1 | 24 / 13202 | 55 / 20000 | 16 | 23 + 2 | 0 | 11381 |
| T2 | 30 / 13286 | 70 / 35000 | 26 | 47 + 2 | 0 | 17621 |
| T3 | 30 / 13286 | 90 / 50000 | 37 | 63 + 2 | -2 | 25186 |

20/20 room shots đạt zero-margin, shadow calls/tris đều 0. T2 OFF call spread bằng 0 nên tol=2. Yard Δshadow T3=-2 là giảm calls shadow của cảnh world, không suy là shadow map NQ.

| Window | Tier | Side | p50 ms | FPS | Calls | Shadow | Tris |
| ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 2 | OFF | 16.700 | 59.88 | 246 | 0 | 1765872 |
| 2 | 2 | ON | 16.700 | 59.88 | 272 | 0 | 1783479 |
| 3 | 2 | ON | 16.600 | 60.24 | 272 | 0 | 1785249 |
| 4 | 2 | OFF | 16.600 | 60.24 | 246 | 0 | 1765874 |
| 5 | 2 | OFF | 16.700 | 59.88 | 246 | 0 | 1765846 |
| 6 | 2 | ON | 16.600 | 60.24 | 272 | 0 | 1783477 |
| 7 | 2 | ON | 16.600 | 60.24 | 272 | 0 | 1783481 |
| 8 | 2 | OFF | 16.700 | 59.88 | 246 | 0 | 1764750 |
| 9 | 1 | OFF | 16.700 | 59.88 | 271 | 0 | 982955 |
| 10 | 3 | OFF | 16.700 | 59.88 | 352 | 104 | 2599876 |

T2 ABBA(2): FPS ratio offP50/onP50=1.006024 ≥0,95. Hai tỷ lệ cặp 1.000000 / 1.006024, spread=0.602%; không đủ điều kiện >10% để rerun và không rerun perf. Sáu boot OFF chỉ fetch /js/nq/flag.js trong cây NQ và không content/nq: isolation PASS. T1/T3 ON lấy đúng ảnh yard_confetti record, OFF dùng cùng camera.

## Finding, chữ và owner frames

| ID / mức | Nguồn / owner | Kết quả, scene và bằng chứng |
| --- | --- | --- |
| F1 / high | js/nq/flag.js:2 / NQ15 | NQ_SYNC_DEFAULT=true; default OFF = FAIL/UNMET. Audit default t2/gate bỏ hẳn nq2011sync, đo 0 request /v1/nq/ trong solo. Solo net=null không chứng minh default OFF. Record/perf explicit 0; check explicit 1 vẫn 0 request và giữ lời cục bộ. default-sync/boots.json, drive.json. Không sửa flag.js. |
| F2 / high art | js/nq/interior/camera.js:14–18; js/nq/glue/view.js:42; css/nq.css:27 / NQ01, NQ13 | 390×844, nq_lop_hoc: phần lời mới bên phải ra ngoài viewport, role controls che một phần bảng. Texture 2× nguyên vẹn nhưng full frame không đạt readability. mobile390/shots/m1/nq_lop_hoc.png, visual-review.json. Không sửa sản phẩm để tránh finding. |
| F3 / base/env | js/assets.js:171 và asset bundle của môi trường | Thiếu GLB nhân vật/Lê Chân, horizon và audio cục bộ. t2/gate candidate/BASE cùng đúng 7 lỗi console 404; native-base-comparison.json. Không thay asset hay dùng lite fallback để làm xanh. Cổng 0 lỗi A3/A4 vẫn FAIL. |
| F4 / medium flaky | tests/qa/nx265_d13_evidence.test.mjs:44,249 / QA owner | 3 lượt quiet: 64/0, 62/2, 64/0; lỗi child + parent do spawnSync ETIMEDOUT 20 s ở quality mismatch, thay ca đã nêu trước đó tại line 210. Root cause chưa chứng minh; không sửa assertion/allowlist. nx265-quiet-summary.json, nx265-source-identity.json. |

Đã xem bằng mắt crop 2× banner, picker, blackboard có lời mới, exhibit và wall. Dấu Việt hiển thị đủ trong các crop đã xem. Palette contrast nhỏ nhất 5.896:1 ≥4,5:1; contrast.json ghi riêng pixel nào xác nhận và trạng thái picker kiểm bằng nguồn. Đây là kiểm palette/ảnh, không phải phép đo photometry của mọi pixel 3D. Nút Save đang disabled trong picker ban đầu được ghi rõ, không tính vào contrast của nút enabled.

Picker và wall reader đọc được ở 390×844; bảng đen full frame FAIL như F2. Bốn owner frames thật được lưu với tiền tố NQ14F trong `jobs-out/NQ14/owner` theo yêu cầu và bản giống byte trong E/owner; SHA-256 ở owner-frames.json. QA agent đã xem ảnh, **chưa có owner/visual approval**. Goldens giữ cả các giới hạn asset của môi trường; không coi bộ này là duyệt phát hành hay tự re-record sau thay đổi art của owner.

Default run đo 0 request /v1/nq/; final record 0 request và 0 HTTP ≥400 dưới js/nq, content/nq, css/nq.css. Tổng lỗi console/page của 16 boot record cuối là 132, check 34. Tất cả được giữ trong net-errors.json; không gọi đây là “0 lỗi”.

## A5 selector và đối chứng BASE

Chỉ hai invocation selector: JSON preview từ MAC_ATTACH và --run bằng primer được chỉ định, hai bản tool cùng SHA-256 (selector-identity.json). Đã stage WRITE_SET/goldens trước A5. full=false, không chạy full suite. Thêm --test-timeout 180000 và deadline ngoài 2700 s để giới hạn test cũ.

```text
TEST_SELECT_INFO base=0dcbe4eba8c5437df5b1f8762116e0346b3d2d0c changed=54 selected=60/1699 full=no graph_ms=1846 parsed=4980 reparsed=4980
TEST_SELECT pass=883 fail=16 files=60 ms=1270113 skip=10
```

| File lỗi | BASE / candidate fail | Phân loại và chứng cứ |
| --- | --- | --- |
| tests/fix2fu_watchdog.test.mjs | 3 / 3 | base/env; witness names/location/message/code/errno/actual/expected khớp sau chuẩn hóa root; source SHA-256 giống |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 / 4 | base/env; witness names/location/message/code/errno/actual/expected khớp sau chuẩn hóa root; source SHA-256 giống |
| tests/v2/i1e_activation.test.mjs | 1 / 1 | base/env; witness names/location/message/code/errno/actual/expected khớp sau chuẩn hóa root; source SHA-256 giống |
| tests/v2/nx07_migration_scope.test.mjs | 2 / 2 | base/env; witness names/location/message/code/errno/actual/expected khớp sau chuẩn hóa root; source SHA-256 giống |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 / 4 | base/env; witness names/location/message/code/errno/actual/expected khớp sau chuẩn hóa root; source SHA-256 giống |
| tests/pages/build_pages.test.mjs | 2 / 2 | base/inherited; witness names/location/message/code/errno/actual/expected khớp sau chuẩn hóa root; source SHA-256 giống |

Tổng 16 failure: 14 base/env và 2 base/inherited; 0 failure mới. 10 skip đều từ test cũ; test NQ14F và named regression có 0 skip/todo. NX265 đạt trong lượt selector cuối.

NX07 BASE lần đầu thiếu symlink dependency PGLite, có thêm một lỗi BASE-only; giữ log gốc, rồi nối đúng dependency preinstalled như candidate và chạy lại BASE. Bảng trên dùng lượt deps-ready. Không cài hoặc tải package. Hai whole-file control build_pages ban đầu bị deadline 240 s trước khi xuất assertion; giữ cả log/exit 124. Sau đó replay đúng hai assertion lỗi với deadline 900 s ở cả BASE/candidate, khớp 2/2; selector vẫn chạy trọn file candidate. Các giới hạn control không được tính là failure mới hoặc là PASS.

Browser selector không bị bỏ qua: tests/v2/fixtures/nxjc/rendered.test.mjs chạy headless qua gpulock/Metal, 2/2 test PASS, 15 production/viewport rows và 54 UI state rows; selector-browser-audit.json.

FIX2FU/I1e lỗi /proc để lại fixture/timer. Chỉ sau khi mọi assertion trong file đã báo xong, dọn PID của phiên này; mỗi signal có ancestry từ own spawn receipt, birth/parent recheck và cwd trong worktree/E. Không signal theo tên, port hay base SHA; không đụng process khác. cleanup-receipts.jsonl giữ cả TERM và escalation cho worker FIX2FU; không đổi fail count hoặc assertion. Detached BASE được gỡ sau đối chứng.

NX265 ba lượt quiet dùng load1 21,73 / 22,07 / 23,72 trên 30 CPU, không yêu cầu “máy không có job khác”. Hai lượt 64/64 và một lượt 62/64 chứng minh flaky; BASE control 64/64. Selector cuối và mọi failure mới, nếu có, được ghi nguyên trong selector.log. Không miễn trừ timeout khác chỉ vì số fail giống. Content check có 167 finding ngoài NQ và khớp byte BASE; brand check sạch.

## Incidental

Không có. E10/NX225 và script hygiene đạt nguyên trạng; không đổi census count, assertion hay allowlist.

## NQ14 (2026-11-14)

Capture thật và SHA đúng chỉ khép thiếu sót fixture; vẫn phải tách native measurements, lỗi môi trường, mặc định sản phẩm và khả năng đọc trên màn hình. Ảnh crop chữ đúng không chứng minh full frame mobile đọc được. Solo không có network host cũng không chứng minh sync mặc định OFF. KNOWLEDGE.md giữ chỉ đọc.

STATUS: NO-GO: NQ15 sync mặc định ON; bảng đen 390x844 bị cắt/che; A3/A4 không đạt 0 lỗi console
