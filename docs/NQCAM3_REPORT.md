# NQCAM3 — bàn giao camera Trường Ngô Quyền

**GO cho phần đã hoàn tất: mục 1, 4, 5. Mục 2 và 3 NOT DONE.** Đây là bàn giao một phần theo điều khoản của đề bài cho phép bỏ phần chưa an toàn; không tuyên bố đã sửa toàn bộ năm mục.

- Base hotfix cố định: `cebe77f81901141eff417876f2d059bac93a0ebd`. Nhánh: `mac/NQCAM3`. Commit mã: `7222f3448c09f130c7ba50ae4fd202dc779b2fb6`.
- Không dùng ref noibo; không push/deploy/release, không sửa production, không chạy Docker, không gọi tác tử con.
- Chỉ sửa camera trong WRITE_SET; hai ngoại lệ hẹp được liệt kê riêng dưới đây. `js/main.js` đúng **1.798 dòng**, mọi byte ngoài `updateCamera` bằng base; `KNOWLEDGE.md` chỉ nối cuối.
- Bằng chứng nằm trong `/Users/macstudio/hp-world-work/jobs-out/NQCAM3`. `E/` không được commit. Báo cáo này được sao nguyên byte sang `E/NQCAM3_REPORT.md` và jobs-out.

## Kết quả từng mục

| Mục | Kết quả | Bằng chứng / giới hạn |
|---|---|---|
| 1. Cột hiên | DONE | Dither chỉ các vertex thuộc arcade-pier trong ellipse chiếu của người chơi, nằm giữa mắt và người. Stucco riêng campus, giữ sáu batch, không thêm pass/texture. 24 lượt đi hướng sân: 4.406/17.178 khung che → 50/17.178 (**25,649% → 0,291%**, đích <3%). Cả bốn vùng hiên trong ma trận 185 cấu hình cũng <0,73%. |
| 2. Mép tường quét boom | **NOT DONE** | Bản easing/hysteresis thử giảm jump 60,4% và oscillation 14,4%, chưa đạt 80%/70%; khung trong tường tăng 2.740 → 2.961 (+8,1%). Đã gỡ toàn bộ bản thử. Solver boom cuối cùng giữ nguyên base. |
| 3. Tán cây | **NOT DONE** | Ellipsoid cứng làm xấu hiên tầng trên; bản mềm vẫn tăng oscillation 660 → 742 (+12,4%) và chưa loại hết tình huống nằm trong tán. Đã gỡ toàn bộ volume cây; không giao một nửa giải pháp. |
| 4. Ngồi / chơi trống | DONE | Mắt ngồi tiến 0,45 m, nâng 0,38 m, kẹp trong phòng; giữ FOV, hướng và actor. Trống chọn một trong năm phía vai bằng camera-ray; 296 vị trí đi tới được trong prompt đều thấy mặt trống. Đóng trả lại góc/zoom trước khi mở. Đủ năm cell trên T1 portrait/landscape và PC T3 landscape. |
| 5. Ra L2 | DONE | Đặt lại y/yaw trước, snap + `refresh(0)` ngay trong transition. Khung đầu đã là pose hợp lệ của solver. Đối chứng dùng pending zoom 40 m và camera cũ sau tường để bắt đúng lỗi một khung. |

Shader nối tiếp hook hiện có, kể cả ánh sáng đêm; trước draw chỉ bật dither khi đúng camera đã cập nhật và vị trí mắt còn khớp. Camera photo/phụ hoặc điện ảnh đã dịch mắt nhận vật liệu opaque; trở lại view chính phục hồi uniform trong cùng frame; vật liệu chung và program key của địa danh khác không bị sửa. Nguồn opaque lấy từ `lmOriginalMaterial` khi publication fade đang chạy, để không giữ nhầm opacity thấp của bản tạm. Regression kiểm cả late publication, remove/re-add cùng số lượng con và dispose material. Khi ra ngoài campus hoặc cưỡi xe, uniform tắt.

## Audit cùng ma trận NQCAM2

Chạy công cụ hiện tại trên nguồn base và nhánh, không đổi ma trận/tour: **185 cấu hình**, 169.649 nút, **7.437 m**, 26.703 điểm tour, 0 uncovered, 23.621 tam giác, 24.314.369 khung. Nhóm chính 162 cấu hình tái hiện đúng baseline 23.501 jump và 16.709 oscillation. Audit base 121.665 s; nhánh 123.658 s.

Oracle tam giác giữ một tia opaque đối chứng. Với hình đã dither, coverage <20% được coi là nhìn xuyên được; CPU projection được kiểm khớp công thức vertex shader, còn ảnh GPU xác nhận người thực sự hiện ra. Các bộ đếm inside wall/pier/plate không dùng dither. Audit và 90 ảnh chính chụp ở commit `0c0b43699`; commit `7222f3448` sau đó chỉ thêm guard camera ở trước draw, giữ nguyên byte patch GLSL, helper hình học, updateCamera, controller và drum. Bộ ảnh guard và lượt moving perf cuối dùng commit `7222f3448`; các gate cuối cũng chạy ở commit đó. Xem guard-provenance.json trong jobs-out. Đây là thay đổi cách đo độ che để phản ánh shader, không phải nới ngưỡng va chạm.

| Nhóm | Khung | Hidden | Inside wall | Inside pier | Boom jump >3 m/khung | Oscillation | Near-plane cut (khung) |
|---|---:|---:|---:|---:|---:|---:|---:|
| main | 17,211,852 | 247,031 → 129,675 | 70,494 → 70,494 | 46,005 → 46,005 | 23,501 → 23,501 | 16,709 → 16,709 | 395,034 → 393,221 |
| drone90 | 743,720 | 235,065 → 228,706 | 2,682 → 2,682 | 1,227 → 1,227 | 3,152 → 3,152 | 515 → 515 | 12,695 → 12,669 |
| slow | 5,020,101 | 74,734 → 35,626 | 20,209 → 20,209 | 10,070 → 10,070 | 1,978 → 1,978 | 362 → 362 | 112,822 → 112,425 |
| reverse | 1,338,696 | 18,737 → 8,758 | 5,742 → 5,742 | 3,046 → 3,046 | 1,638 → 1,638 | 915 → 915 | 29,534 → 29,454 |
| total | 24,314,369 | 575,567 → 402,765 | 99,127 → 99,127 | 60,348 → 60,348 | 30,269 → 30,269 | 18,501 → 18,501 | 550,085 → 547,769 |

Tất cả số inside wall/pier/plate, low, target pop, boom jump và oscillation giữ nguyên. Near-cut khung giảm 550.085 → 547.769; số *đoạn sự kiện* clipE 27.310 → 27.328 do phân đoạn bề mặt nhìn thấy ở mép dither, không phải pose camera mới. Các lỗi tồn tại của base (đặc biệt drone 90 m, tường và tán cây) không được coi là đã sửa.

Bảng từng khu dưới đây dùng **đủ 185 cấu hình**, trước → sau. Cột inside ghi riêng wall / pier và không đổi ở mọi khu.

| Khu | Khung | Hidden % trước → sau | Jump trước → sau | Oscillation trước → sau | Inside wall / pier, trước = sau | Near-cut khung trước → sau |
|---|---:|---:|---:|---:|---:|---:|
| D3_south_steps | 20,520 | 3.475% → 3.460% | 120 → 120 | 49 → 49 | 0 / 0 | 3,599 → 3,599 |
| D4_loggia_0.08 | 152,610 | 3.177% → 0.278% | 214 → 214 | 236 → 236 | 0 / 11,746 | 17,044 → 16,687 |
| D6_upper_floor | 1,185,480 | 3.129% → 3.115% | 982 → 982 | 557 → 557 | 17,984 / 323 | 51,911 → 51,900 |
| D7_rooms2 | 755,820 | 0.149% → 0.081% | 1,137 → 1,137 | 1,101 → 1,101 | 15,070 / 41 | 31,062 → 31,062 |
| D7_veranda_0 | 213,210 | 13.828% → 0.335% | 756 → 756 | 429 → 429 | 5 / 3,405 | 6,528 → 6,341 |
| D7_veranda_1 | 205,350 | 11.856% → 0.729% | 425 → 425 | 399 → 399 | 2,338 / 5,931 | 13,229 → 13,174 |
| D8_rooms2 | 975,180 | 0.304% → 0.244% | 1,476 → 1,476 | 1,072 → 1,072 | 22,913 / 104 | 83,192 → 83,191 |
| D8_veranda_0 | 266,910 | 12.857% → 0.535% | 898 → 898 | 498 → 498 | 1 / 4,238 | 7,433 → 7,329 |
| D8_veranda_1 | 310,095 | 13.854% → 0.490% | 1,048 → 1,048 | 611 → 611 | 7,310 / 8,520 | 33,897 → 33,300 |
| D9 | 222,015 | 2.465% → 2.465% | 423 → 423 | 327 → 327 | 14 / 0 | 1,990 → 1,990 |
| J1_A3_steps | 1,965 | 8.295% → 8.295% | 38 → 38 | 5 → 5 | 0 / 0 | 901 → 901 |
| J1_deck | 436,710 | 5.818% → 5.729% | 777 → 777 | 497 → 497 | 20,046 / 2,226 | 62,562 → 62,411 |
| J2_A3_steps | 5,280 | 1.023% → 0.455% | 29 → 29 | 4 → 4 | 0 / 10 | 14 → 14 |
| J2_deck | 510,045 | 2.128% → 1.588% | 642 → 642 | 541 → 541 | 11,918 / 2,495 | 25,536 → 25,437 |
| P1 | 184,980 | 1.516% → 1.509% | 245 → 245 | 72 → 72 | 0 / 20 | 837 → 837 |
| S1 | 15,840 | 1.749% → 1.749% | 21 → 21 | 5 → 5 | 0 / 14 | 49 → 49 |
| S2 | 89,235 | 1.488% → 0.490% | 422 → 422 | 424 → 424 | 4 / 59 | 9,581 → 9,581 |
| S6 | 40,020 | 1.864% → 1.864% | 23 → 23 | 3 → 3 | 0 / 1 | 213 → 213 |
| S7 | 33,855 | 1.388% → 1.341% | 40 → 40 | 21 → 21 | 0 / 16 | 81 → 81 |
| S8 | 82,875 | 3.093% → 1.774% | 357 → 357 | 183 → 183 | 0 / 23 | 778 → 778 |
| S9 | 104,880 | 1.687% → 1.429% | 209 → 209 | 294 → 294 | 0 / 28 | 13,452 → 13,449 |
| campus_other | 50,310 | 5.631% → 5.309% | 406 → 406 | 246 → 246 | 1,497 / 826 | 10,586 → 10,581 |
| detail_Y5_platform | 32,775 | 14.651% → 14.651% | 28 → 28 | 52 → 52 | 0 / 0 | 3,533 → 3,533 |
| detail_Y5_step | 5,415 | 10.803% → 10.803% | 8 → 8 | 1 → 1 | 0 / 0 | 168 → 168 |
| g_D1 | 1,153,455 | 3.189% → 3.189% | 870 → 870 | 640 → 640 | 0 / 0 | 1,936 → 1,936 |
| g_D3 | 444,495 | 3.582% → 3.582% | 163 → 163 | 153 → 153 | 0 / 0 | 1,075 → 1,075 |
| g_D6 | 1,038,555 | 0.145% → 0.014% | 982 → 982 | 666 → 666 | 0 / 393 | 3,592 → 3,592 |
| g_D7 | 748,245 | 0.743% → 0.430% | 1,501 → 1,501 | 1,061 → 1,061 | 18 / 263 | 29,768 → 29,767 |
| g_D8 | 900,225 | 0.157% → 0.134% | 1,013 → 1,013 | 797 → 797 | 2 / 317 | 13,580 → 13,569 |
| g_D9 | 116,655 | 1.990% → 1.990% | 512 → 512 | 202 → 202 | 2 / 1 | 14,680 → 14,680 |
| g_G1a | 20,925 | 2.432% → 2.432% | 23 → 23 | 33 → 33 | 0 / 0 | 22 → 22 |
| g_G1b | 16,995 | 2.248% → 2.248% | 28 → 28 | 33 → 33 | 0 / 0 | 15 → 15 |
| g_J1 | 358,710 | 1.357% → 0.114% | 517 → 517 | 335 → 335 | 0 / 291 | 2,591 → 2,583 |
| g_J2 | 389,520 | 1.509% → 0.028% | 746 → 746 | 458 → 458 | 1 / 675 | 1,565 → 1,550 |
| g_N1 | 259,185 | 3.993% → 3.992% | 248 → 248 | 235 → 235 | 0 / 21 | 923 → 923 |
| g_yard | 9,672,321 | 2.280% → 2.059% | 10,873 → 10,873 | 5,450 → 5,450 | 4 / 17,712 | 83,516 → 82,805 |
| street | 3,293,708 | 0.959% → 0.959% | 2,069 → 2,069 | 811 → 811 | 0 / 649 | 18,646 → 18,646 |

S2/S8/S9/D9: số inside, jump và oscillation bằng base; near-cut không tăng. JSON đầy đủ: [trước](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/audit-before-metrics.json) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/audit-after-final.json). Bản thử đã bỏ: [control 5 cấu hình](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/audit-base-quick.json), [wall trial](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/audit-sweep-quick.json), [canopy trial](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/audit-tree-safe-quick.json).

## GPU thật và ảnh trước/sau

Chrome headless, **ANGLE Metal Apple M5 Ultra**, đi qua `tools/qa/gpulock.mjs`; localhost cổng ephemeral, assets đọc từ pin repo, không truy cập game production. PC **1920×1080, qaTier=3**; phone **932×430 và 430×932, qaTier=1**. Math.random có seed, clock/RAF thật, dynamics vẫn bật. Mỗi capture JSON ghi tier/GPU thực từ `__hp`, renderer và lỗi trang/console/HTTP. Pose camera phòng thật được ghi bằng renderer hook trong bộ `rooms-*`; trường camera trong bộ main ở cảnh indoor vẫn là camera thế giới. Trường `shots[].boom` lấy replay `camProbe`, chỉ dùng cho hiên/tường/cây và cửa sổ perf, không dùng để kết luận boom của trống hay phòng. L2 có pose/boom controller thật riêng trong `l2Exit`; regression trống kiểm trực tiếp camera thật của solver.

SHA256 và kích thước từng ảnh: [evidence manifest](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/evidence-manifest.json); [kiểm tra hash/kích thước/lỗi tất cả 17 capture](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/evidence-verification.json).

Mười lượt chụp bằng chứng trước/sau (hai lượt chính × hai tier, trống × hai tier × trước/sau, năm phòng × trước/sau) hoàn tất **90 ảnh, 0 page errors, 0 console errors, 0 HTTP errors**. Đã xem ảnh cột, đầu khi ngồi, trống, L2 và cả năm phòng portrait. Các ảnh wall/tree là đối chứng cho phần chưa sửa.

| Cảnh | T1 trước / sau | T3 trước / sau |
|---|---|---|
| Cột 1 | [trước](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/final-before-t1/veranda-0.1502018329048432.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/final-after-t1/veranda-0.1502018329048432.png) | [trước](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/final-before-t3/veranda-0.1502018329048432.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/final-after-t3/veranda-0.1502018329048432.png) |
| Cột 2 | [trước](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/final-before-t1/veranda-0.30091643877784147.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/final-after-t1/veranda-0.30091643877784147.png) | [trước](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/final-before-t3/veranda-0.30091643877784147.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/final-after-t3/veranda-0.30091643877784147.png) |
| Cột 3 | [trước](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/final-before-t1/veranda-0.4525556741347236.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/final-after-t1/veranda-0.4525556741347236.png) | [trước](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/final-before-t3/veranda-0.4525556741347236.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/final-after-t3/veranda-0.4525556741347236.png) |
| Mép tường (NOT DONE) | [trước](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/final-before-t1/wall-sweep.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/final-after-t1/wall-sweep.png) | [trước](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/final-before-t3/wall-sweep.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/final-after-t3/wall-sweep.png) |
| Dưới cây (NOT DONE) | [trước](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/final-before-t1/tree.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/final-after-t1/tree.png) | [trước](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/final-before-t3/tree.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/final-after-t3/tree.png) |
| Ngồi lớp 11 | [trước](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/final-before-t1/classroom-seated-landscape.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/final-after-t1/classroom-seated-landscape.png) | [trước](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/final-before-t3/classroom-seated-landscape.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/final-after-t3/classroom-seated-landscape.png) |
| Khung đầu ra L2 | [trước](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/final-before-t1/L2-exit-first-frame.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/final-after-t1/L2-exit-first-frame.png) | [trước](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/final-before-t3/L2-exit-first-frame.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/final-after-t3/L2-exit-first-frame.png) |
| Chơi trống, điểm tiếp cận sau cột | [trước](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/column-before-t1/drum-playing.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/column-after-t1/drum-playing.png) | [trước](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/column-before-t3/drum-playing.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/column-after-t3/drum-playing.png) |

Ảnh trống rõ hình học (chỉ ẩn HUD trong harness): [T1 trước](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/column-before-t1/drum-playing-view.png) / [T1 sau](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/column-after-t1/drum-playing-view.png); [PC trước](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/column-before-t3/drum-playing-view.png) / [PC sau](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/column-after-t3/drum-playing-view.png). Vị trí tiếp cận cách standPoint 1,077 m, đi tới được, dùng đúng placePlayer quay camera. Điểm này tái hiện cột chắn ở base.

Guard camera bổ sung trên commit cuối: bốn lượt trước/sau × T1/T3, **12 ảnh**, cả bốn hoàn tất với 0 page/console/HTTP errors. Tổng ảnh proof là **102** (không tính ba ảnh perf). Uniform thực đọc từ renderer: normal=1, secondary=0, cinematic sau khi dịch mắt=0, trả camera chơi=1. Đã xem ảnh normal/secondary T1 và normal/cinematic T3; dither chỉ còn ở camera chơi đã cập nhật. Shader của commit `0c0b436` và `7222f34` giống nguyên byte; guard chỉ quyết định bật/tắt trước draw. [provenance](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/guard-provenance.json)

| Guard | T1 trước / sau | T3 trước / sau |
|---|---|---|
| Camera chơi | [trước](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/guard-before-t1/normal-view.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/guard-after-t1/normal-view.png) | [trước](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/guard-before-t3/normal-view.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/guard-after-t3/normal-view.png) |
| Camera phụ cùng pose | [trước](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/guard-before-t1/secondary-opaque.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/guard-after-t1/secondary-opaque.png) | [trước](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/guard-before-t3/secondary-opaque.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/guard-after-t3/secondary-opaque.png) |
| Camera cinematic đã dịch mắt | [trước](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/guard-before-t1/cinematic-stale-opaque.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/guard-after-t1/cinematic-stale-opaque.png) | [trước](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/guard-before-t3/cinematic-stale-opaque.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/guard-after-t3/cinematic-stale-opaque.png) |

Log guard: [guard-before-t1](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/guard-before-t1/capture.json), [guard-after-t1](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/guard-after-t1/capture.json), [guard-before-t3](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/guard-before-t3/capture.json), [guard-after-t3](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/guard-after-t3/capture.json); script [capture-guard.mjs](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/capture-guard.mjs).

| Cell T1 | Landscape trước / sau | Portrait trước / sau |
|---|---|---|
| nq_lop_hoc | [trước](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/rooms-before-t1/classroom-seated-landscape.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/rooms-after-t1/classroom-seated-landscape.png) | [trước](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/rooms-before-t1/classroom-seated-portrait.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/rooms-after-t1/classroom-seated-portrait.png) |
| nq_hanh_lang | [trước](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/rooms-before-t1/nq_hanh_lang-landscape.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/rooms-after-t1/nq_hanh_lang-landscape.png) | [trước](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/rooms-before-t1/nq_hanh_lang-portrait.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/rooms-after-t1/nq_hanh_lang-portrait.png) |
| nq_truyen_thong | [trước](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/rooms-before-t1/nq_truyen_thong-landscape.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/rooms-after-t1/nq_truyen_thong-landscape.png) | [trước](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/rooms-before-t1/nq_truyen_thong-portrait.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/rooms-after-t1/nq_truyen_thong-portrait.png) |
| nq_hoi_truong | [trước](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/rooms-before-t1/nq_hoi_truong-landscape.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/rooms-after-t1/nq_hoi_truong-landscape.png) | [trước](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/rooms-before-t1/nq_hoi_truong-portrait.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/rooms-after-t1/nq_hoi_truong-portrait.png) |
| nq_hanh_lang_a2 | [trước](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/rooms-before-t1/nq_hanh_lang_a2-landscape.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/rooms-after-t1/nq_hanh_lang_a2-landscape.png) | [trước](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/rooms-before-t1/nq_hanh_lang_a2-portrait.png) / [sau](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/rooms-after-t1/nq_hanh_lang_a2-portrait.png) |

L2 được vào bằng cửa thật và chụp ngay trong callback exit, trước tick kế tiếp. Probe cố tình tạo camera cũ sau tường và pending zoom; trước: `[-218.57,8.13,313.496]`; sau: `[-218.57,7.751455181,308.210850808]`, người đứng y=6,13. Đây là regression trạng thái chuyển tiếp, không tuyên bố mọi lần rời L2 bình thường đều từng bị lỗi.

## Chi phí TIER 1

Giữ sáu mesh/batch campus. Mask float chỉ ở mesh stucco: **81.772 byte T1**, 211.608 byte T3; không sao chép texture. Cache fresh T1 **141 → 142 programs**, T3 **289 → 290**. Các bộ đếm calls dưới đây gom đủ cả frame; số calls=1 trong snapshot T3 riêng lẻ chỉ là post-pass cuối, không dùng làm kết luận.

| Phép đo T1, dynamics bật | Base | Nhánh |
|---|---:|---:|
| Fresh run, trung bình 3 cửa sổ frame median | 16,300 ms | 16,267 ms |
| Fresh run, CPU render median theo cửa sổ | 1,8 / 2,0 / 2,0 ms | 2,1 / 2,1 / 2,1 ms |
| Fresh run, GPU median / p95 (450 mẫu mỗi lượt) | 0,729875 / 0,886250 ms | 0,924250 / 1,200375 ms |
| Fresh run, draw calls | 238–241 | 238–240 |
| Paired ABBA ×2, trung bình 4 cửa sổ GPU median | 0,797864 ms | 0,796708 ms |
| Paired ABBA ×2, frame / CPU median trung bình | 16,15 / 1,85 ms | 16,10 / 1,85 ms |
| Xen kẽ ABBA mỗi khung, GPU median (600 mẫu mỗi bên) | 0,937958 ms | 0,941416 ms |
| Xen kẽ mỗi khung, GPU mean / p95 | 1,119196 / 2,144208 ms | 1,153614 / 2,172291 ms |
| Xen kẽ mỗi khung, frame / CPU render median | 16,2 / 2,0 ms | 16,3 / 2,0 ms |
| Xen kẽ mỗi khung, calls median / khoảng | 239 / 238–241 | 239 / 238–241 |
| Camera di chuyển, CPU camera mean / p95 | 0,036167 / 0,100000 ms | 0,036833 / 0,100000 ms |
| Camera di chuyển, GPU median / mean | 0,906375 / 1,076460 ms | 0,904874 / 1,019397 ms |
| Camera di chuyển, GPU p95 | 1,934250 ms | 1,813749 ms |
| Camera di chuyển, frame / CPU render median | 16,1 / 2,1 ms | 16,4 / 2,1 ms |
| Camera di chuyển, calls median / khoảng | 238 / 231–242 | 239 / 231–242 |

Hai fresh run cách nhau theo thời gian trên host dùng chung có GPU/CPU cao hơn ở lượt sau; không bỏ số này. Phép đo paired đổi đúng vật liệu cùng cảnh và camera, 1.440 GPU queries theo cửa sổ; phép xen kẽ tiếp theo có 1.200 queries, thay vật liệu mỗi khung để giảm ảnh hưởng tần số/tải host. Chênh GPU median xen kẽ **+0,003458 ms (+0,37%)**, CPU/calls giữ nguyên; giữa các cửa sổ paired dao động lớn hơn hiệu ứng cần đo. Không tăng draw/pass; các phép luân phiên không cho một mức tăng GPU median nhất quán. Các lượt fresh/paired đầu giữ camera tại pose hiên, có dynamics; chúng đo shader/render, chưa tách CPU camera. Bổ sung lượt **camera di chuyển**: cùng camera state và biến solver, xen kẽ nguyên hàm updateCamera base/nhánh + vật liệu tương ứng, đi dọc D8 liên tục, boom 0,8–13 m, 600 mẫu mỗi phía. Lượt camera di chuyển đã chạy lại trên commit cuối `7222f34`, bao gồm guard mỗi draw. CPU camera tăng khoảng **0,000667 ms**, CPU render median bằng nhau; frame median tăng 0,3 ms, GPU mean giảm 0,057064 ms. Draw calls giữa các frame có NPC động nên median 238 → 239; khoảng 231–242 bằng nhau, mesh/batch không tăng. Các số gốc vẫn ghi nguyên trong bảng. Lượt này 0 page/console/HTTP errors; giữ cả 1.200 sample thô trong JSON. **Đây là chi phí cấu hình T1 trên Mac, chưa phải đo FPS trên điện thoại vật lý.**

Dữ liệu: [fresh base](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/final-before-t1/capture.json), [fresh branch](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/final-after-t1/capture.json), [paired](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/paired-after-t1/capture.json), [interleaved](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/interleaved-after-t1/capture.json), [moving camera](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/moving-after-t1/capture.json). Script thực thi: [capture.mjs](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/capture.mjs), [capture-drum.mjs](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/capture-drum.mjs), [capture-rooms.mjs](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/capture-rooms.mjs), [perf-paired.mjs](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/perf-paired.mjs), [perf-interleaved.mjs](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/perf-interleaved.mjs), [perf-moving.mjs](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/perf-moving.mjs).

## Regression đỏ trên base, xanh trên nhánh

Mỗi file mới tự nạp register ở câu đầu; chạy cả plain `node --test <file>` và `node --import ./tests/net/register.mjs --test <file>`. Cùng file test, đổi `TEST_TARGET_ROOT` sang detached worktree đúng base để đối chứng; không sửa test khi chạy base.

| File / ca | Base, plain + preload | Nhánh, plain + preload |
|---|---|---|
| nqcam3_camera: hiên hướng sân | Đỏ: 4.406/17.178 bị che | Xanh: 50/17.178 |
| nqcam3_camera: private material / mask / publication lifecycle | Đỏ: campus không có stucco riêng | Xanh |
| nqcam3_camera: ngoài campus | Xanh, control | Xanh, 11.520 pose bitwise |
| nqcam3_views: ngồi trong hai hướng phone | Đỏ: mắt nằm trong đầu | Xanh |
| nqcam3_views: khung đầu ra L2 | Đỏ: camera chưa khớp solver | Xanh |
| nqcam3_views: trống | Đỏ: cột chắn mặt trống | Xanh; thêm 296 approach đều rõ |

Tổng mỗi chế độ: **base 5 đỏ + 1 control xanh; nhánh 6/6 xanh**. Log `final-gates-logs/branch-{plain,preload}-tests_nqcam3_{camera,views}.test.mjs.log` và `new-base-{plain,preload}-{camera,views}.log` trong jobs-out; guard camera phụ còn có log `guard-camera-{plain,preload}.log`.

Outside-campus so Float64 camera position/quaternion/boom với nguồn updateCamera + footprints + cam_volumes ở SHA base bất biến, chạy cùng engine (không pin nhầm Math.sin giữa arm64/x64). 11.520 pose cho hash bằng nhau trên host này: `a934bf7a85e63c096a9f2064ff331c4d865c5dd3479995fa1a87230626326e46`. Shader/material chung của landmark khác giữ cùng object/hook/program key; không sửa kit hoặc file hash-pinned.

## Các gate bắt buộc và test selector

Tám gate bắt buộc đều xanh plain + preload, từng file một: `nqcam2_camera`, `nqcam2_exit`, `hff_nq_camera`, `ltstadfp3_camera`, `gfx_patch_audit`, `nq/nq01_controller`, `nq/nqfix3_escape`, `nq/nqpolish2_rooms`. Syntax ESM đủ 11 file JS/MJS thay đổi, `git diff --check` sạch; [scope và syntax](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/syntax-and-scope.json). Repo hygiene E/ xanh cả hai chế độ ([plain](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/hygiene-plain.log), [preload](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/hygiene-preload.log)); [SHA256 các file mã](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/code-manifest.json).

Theo chỉ dẫn cụ thể cuối đề không chạy selector rộng 53 phút/full suite: đã lấy selection rộng **chỉ JSON** (835/2.111 ở thời điểm trước khi thêm hai test), rồi chạy selector trên danh sách 111 test tham chiếu trực tiếp + bắt buộc, `--files-from`, concurrency 1. Selector mở rộng ra 197/2.113; Darwin skip một file nên thực thi 196. Không có quyết định FULL; không báo SELECTOR_FULL_SKIPPED sai. Danh sách tham chiếu đã kiểm thêm basename và các fixture con: [reference coverage](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/reference-coverage.json); các hit trùng tên ở module shuttle/server/content hay comment không đọc file đổi được phân loại rõ. Lệnh có timeout **6.600 giây**, đủ thời gian chờ slot; TEST_SELECT_WAIT được chờ bình thường.

```text
timeout 6600 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base cebe77f81901141eff417876f2d059bac93a0ebd --files-from /Users/macstudio/hp-world-work/jobs-out/NQCAM3/direct-tests.txt --run --concurrency 1 --test-timeout 240000
TEST_SELECT_INFO base=files changed=111 selected=197/2113 full=no graph_ms=801 parsed=5862 reparsed=0
TEST_SELECT pass=2199 fail=22 files=196 ms=2356288 skip=22
```

[Log selector nguyên văn](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/test-select.log). Selector bắt đầu trong lúc bản thử camera còn tồn tại: 2 ca HFF + 1 ca LTSTADFP3 đã đỏ lúc đó; chúng **đã được sửa và chạy xanh lại ở trạng thái cuối cả hai chế độ**, không gán nhầm base/env. Bộ 197 file không chạy lặp lại; log lần đầu được giữ nguyên. Các đỏ còn lại đối chiếu base bên dưới. Kiểm tra browser được selector chọn đã chạy headless; ENTRY layout dùng gpulock/Metal. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` được ghi base/env đúng chỉ dẫn, CI Linux chạy lại.


Chạy trực tiếp ghi nhận 129 file, 258 lượt nhánh (plain/preload): 216 xanh, 42 đỏ đã đối chiếu base bên dưới. JSON đầy đủ từng mã thoát, thời gian và log: [direct-results.json](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/direct-results.json); [supplemental-results.json](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/supplemental-results.json); [remaining-results.json](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/remaining-results.json); [final-gates-results.json](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/final-gates-results.json). Các deadline thăm dò 100 giây không đủ cho một số build test đã được chạy lại với ngân sách dài hơn; không dùng timeout đó để kết luận base/env.


Gate cuối trên commit mã `7222f3448c09f130c7ba50ae4fd202dc779b2fb6`: 22 lượt đã hoàn tất, 0 đỏ; [log kết quả](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/final-gates-results.json). Danh sách gồm hai file regression mới, tám gate bắt buộc và nqdanhnhan1 (kiểm plan build mới).


### Đối chứng các lỗi base/env

| File | Chế độ đỏ | Nhánh / base | Lý do |
|---|---|---|---|
| `tests/cifix122_actgear2_inputs.test.mjs` | plain, preload | plain: 1/1, preload: 1/1 | Census/fixture đầu vào đã đỏ ở base; xem log cặp để biết assertion. |
| `tests/cifix73_hermetic_fixtures.test.mjs` | plain, preload | plain: 1/1, preload: 1/1 | Census/fixture đầu vào đã đỏ ở base; xem log cặp để biết assertion. |
| `tests/cifix84_nqoc_env_gate.test.mjs` | plain, preload | plain: 1/1, preload: 1/1 | Census/fixture đầu vào đã đỏ ở base; xem log cặp để biết assertion. |
| `tests/cifix94_nqocq3_input_contract.test.mjs` | plain, preload | plain: 1/1, preload: 1/1 | Census/fixture đầu vào đã đỏ ở base; xem log cặp để biết assertion. |
| `tests/e10_hermetic_census.test.mjs` | plain, preload | plain: 1/1, preload: 1/1 | Census/fixture đầu vào đã đỏ ở base; xem log cặp để biết assertion. |
| `tests/entry1_name_layout.test.mjs` | plain, preload | plain: 1/1, preload: 1/1 | Timeout captcha #entryV2 .u3-captcha > div; cùng lỗi trên base. |
| `tests/gfx_gbfxa_late.test.mjs` | plain | plain: 1/1 | Loader/package ở chế độ plain, cùng lỗi trên base. |
| `tests/gfx_x0dfu_off.test.mjs` | plain | plain: 1/1 | Loader/package ở chế độ plain, cùng lỗi trên base. |
| `tests/gfx_xb10ardy_street.test.mjs` | plain | plain: 1/1 | Loader/package ở chế độ plain, cùng lỗi trên base. |
| `tests/gfx_xb2c_runtime.test.mjs` | plain | plain: 1/1 | Loader/package ở chế độ plain, cùng lỗi trên base. |
| `tests/gfx_xb5b8_contract.test.mjs` | plain | plain: 1/1 | Loader/package ở chế độ plain, cùng lỗi trên base. |
| `tests/net/gamehooks.test.mjs` | plain | plain: 1/1 | Loader/package ở chế độ plain, cùng lỗi trên base. |
| `tests/nqo/nqoc_build.test.mjs` | plain, preload | plain: 1/1, preload: 1/1 | remoteSoleMatrices không được bind trong runtime_motion; cùng lỗi trên base. |
| `tests/nx20_hermetic_inputs.test.mjs` | plain, preload | plain: 1/1, preload: 1/1 | Census/fixture đầu vào đã đỏ ở base; xem log cặp để biết assertion. |
| `tests/nx225_hermetic_census.test.mjs` | plain, preload | plain: 1/1, preload: 1/1 | Census/fixture đầu vào đã đỏ ở base; xem log cặp để biết assertion. |
| `tests/nx86_mackit_negative_fixture.test.mjs` | plain, preload | plain: 1/1, preload: 1/1 | Fixture đòi Linux /proc / subreaper; cùng lỗi trên base. I1e có cleanup cưỡng bức sau lỗi /proc vì timer/child không tự kết thúc. |
| `tests/pages/build_pages.test.mjs` | plain, preload | plain: 1/1, preload: 1/1 | Asset D_portrait_man_ga.webp: bytes 10.650 khác 42.648 của fixture; cùng lỗi trên base. |
| `tests/v2/g15c_runtime.test.mjs` | plain | plain: 1/1 | Loader/package ở chế độ plain, cùng lỗi trên base. |
| `tests/v2/g4b_isolation.test.mjs` | plain | plain: 1/1 | Loader/package ở chế độ plain, cùng lỗi trên base. |
| `tests/v2/g4c_isolation.test.mjs` | plain | plain: 1/1 | Loader/package ở chế độ plain, cùng lỗi trên base. |
| `tests/v2/g5b_integration.test.mjs` | plain, preload | plain: 1/1, preload: 1/1 | Loader/package ở chế độ plain, cùng lỗi trên base. Fixture số thực sai khác Math.sin một ULP trên arm64; cùng diff trên base. |
| `tests/v2/g5d_acceptance.test.mjs` | plain | plain: 1/1 | Loader/package ở chế độ plain, cùng lỗi trên base. |
| `tests/v2/g5f_isolation.test.mjs` | plain | plain: 1/1 | Loader/package ở chế độ plain, cùng lỗi trên base. |
| `tests/v2/i1e_activation.test.mjs` | plain, preload | plain: 1/1, preload: 1/1 | Fixture đòi Linux /proc / subreaper; cùng lỗi trên base. I1e có cleanup cưỡng bức sau lỗi /proc vì timer/child không tự kết thúc. |
| `tests/v2/nx07_migration_scope.test.mjs` | plain, preload | plain: 1/1, preload: 1/1 | Fixture đòi Linux /proc / subreaper; cùng lỗi trên base. I1e có cleanup cưỡng bức sau lỗi /proc vì timer/child không tự kết thúc. |
| `tests/v2/nx25_transport_ports.test.mjs` | plain | plain: 1/1 | Loader/package ở chế độ plain, cùng lỗi trên base. |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | plain, preload | plain: 1/1, preload: 1/1 | Fixture đòi Linux /proc / subreaper; cùng lỗi trên base. I1e có cleanup cưỡng bức sau lỗi /proc vì timer/child không tự kết thúc. |

Các lỗi được coi là base/env chỉ khi lỗi thực sự tái hiện ở đúng base; không thay đổi assertion để làm chúng xanh. I1e ở hai chế độ đều phát lỗi thực /proc trên nhánh và base rồi cần cleanup riêng; không tính lượt đó là chạy kết thúc bình thường. Các file không có đỏ trong bảng đã xanh ở cả hai chế độ đã chạy. Không chạy full suite. Báo cáo chi tiết so sánh lỗi: [failure-comparison.json](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/failure-comparison.json).

## Test oracles updated

- `tests/nq/nq01_controller.test.mjs:127`: trước `camera.position.y - (0.48 + 1.15)`; sau `camera.position.y - (0.48 + 1.15 + .38)`, cùng tolerance `<1e-8`. Quyết định được viện dẫn: **NQCAM3 mục 4 yêu cầu nâng/offset camera ngồi để không bị đầu nhân vật che**, và quy tắc orchestrator 14/11 cho phép sửa tối thiểu oracle ngoài WRITE_SET đang pin đúng hành vi cũ cần đổi. Giữ mọi assertion FOV, tiếp cận ghế, event, đứng dậy và actor. Test mới riêng vẫn đỏ trên base.
- Không hạ/đổi threshold của các camera test cũ khác; không re-pin hash nào.

## Incidental

- `tests/e10_hermetic_census.test.mjs:16`: thêm **một dòng** CENSUS_ALLOW cho test mới `tests/nqcam3_camera.test.mjs`, ghi rõ SHA owner, bounded Git read và lý do fixture Float64 cùng engine. Đây là registry incidental do file mới tồn tại, được quy tắc census 13/11 cho phép (≤10 dòng); không đổi assertion logic. Bốn missing entry có sẵn ở base được giữ nguyên: `nq/nqa12_clock` (host path), `nq/nqpolish1_feedback`, `nq/nqpolish1_pose`, `nq/nqpolish1_shuttle` (pinned Git).

## Tệp thay đổi và ranh giới

`js/main.js` chỉ hai dòng trong updateCamera; `js/cam_volumes.js`/`js/footprints.js` thêm hook hiển thị camera; `js/lm/thptnq_campus.js` clone material và gắn range trong block NQCAM3, không sửa collision solids; `js/nq/interior/controller.js` chỉ pose camera; `js/nq/world/drum.js` chỉ lease/view pose; audit và hai test mới; một oracle + một census row nêu trên; KNOWLEDGE append; báo cáo này.

Không sửa `thptnq_detail`, glue, CSS, content, server, resolveAll/tryMove/updatePlayerOnFoot, kit hay các file hash-pinned. Không thêm user-facing text. Hai thử nghiệm wall/canopy đều đã gỡ trước commit mã.

## Lệnh tái chạy và bằng chứng

```sh
# Mỗi file một lần plain rồi preload; test mới đầu file tự nạp register.
timeout 600 node --test tests/nqcam3_camera.test.mjs
timeout 600 node --import ./tests/net/register.mjs --test tests/nqcam3_camera.test.mjs
timeout 600 node --test tests/nqcam3_views.test.mjs
timeout 600 node --import ./tests/net/register.mjs --test tests/nqcam3_views.test.mjs
# Base regression: cùng lệnh, TEST_TARGET_ROOT trỏ detached cây đúng SHA base.
TEST_TARGET_ROOT=E/NQCAM3/base-check timeout 600 node --test tests/nqcam3_camera.test.mjs
TEST_TARGET_ROOT=E/NQCAM3/base-check timeout 600 node --test tests/nqcam3_views.test.mjs
# Cùng matrix trên base và branch, jobs=2 để giới hạn tải host.
TEST_TARGET_ROOT=E/NQCAM3/base timeout 900 node tools/qa/nqcampus/cam_audit.mjs --jobs 2 --out /Users/macstudio/hp-world-work/jobs-out/NQCAM3/audit-before-metrics.json
timeout 900 node tools/qa/nqcampus/cam_audit.mjs --jobs 2 --out /Users/macstudio/hp-world-work/jobs-out/NQCAM3/audit-after-final.json
# Chụp lần lượt; --base phục vụ module camera ở SHA base, không checkout nhánh đang làm.
timeout 5400 node tools/qa/gpulock.mjs run -- node /Users/macstudio/hp-world-work/jobs-out/NQCAM3/capture.mjs --base --tier 1
timeout 5400 node tools/qa/gpulock.mjs run -- node /Users/macstudio/hp-world-work/jobs-out/NQCAM3/capture.mjs --tier 1
# Tương tự --tier 3; capture-rooms/capture-drum/perf-paired/perf-interleaved có cùng cơ chế.
```

Ảnh/log/JSON nằm ngoài git. [Runner trực tiếp](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/run_direct.py) và [Runner đối chứng](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/run_supplemental.py) dùng TMPDIR riêng `/Users/macstudio/hp-world-work/tmp/NQCAM3`. Fixture I1e trên Mac đã rò một child spin do không có `/proc`; chỉ dừng đúng PID con do lệnh của phiên này tạo, kiểm ancestry và cwd trước mỗi signal, ghi [owned-fixture-cleanup.json](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/owned-fixture-cleanup.json) / [direct-owned-cleanup.json](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/direct-owned-cleanup.json) / [i1e-direct-cleanup.json](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/i1e-direct-cleanup.json) / [i1e-watcher-cleanup.json](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/i1e-watcher-cleanup.json). Không dùng kill theo tên/port, không động tiến trình job khác. Temp riêng đã được dọn sau khi toàn bộ test xong; [biên bản cleanup](/Users/macstudio/hp-world-work/jobs-out/NQCAM3/temp-cleanup.json).


Chốt báo cáo 2026-11-18 16:45 UTC; khoảng 120 phút tính từ 14:46 UTC. Phạm vi GO chỉ gồm 1/4/5; 2/3 để lại rõ ràng, không còn mã thử trong commit bàn giao.

STATUS: GO
