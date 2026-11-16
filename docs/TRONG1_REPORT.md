# TRONG1 — trống R1, gian S9 và Đánh trống

Đã dựng và commit trống nằm ngang, vị trí dùng chung với runtime, trò chơi ba hồi trống, âm thanh thủ tục, nhiệm vụ học sinh và phần hoàn thiện S9. Các cổng hình học, ngân sách, tương tác và nội dung đã đạt. Hồ sơ B2/B3 **chưa đạt cổng chất lượng ảnh**: sáu mẫu màu có ΔE2000 18,22–31,61 > 8; sai lệch dùi tới tia ảnh N081 lớn nhất 8,92 cm > 5 cm. Không nhận hồ sơ này là đã được chủ sở hữu duyệt phát hành.

- BASE duy nhất: `5e0a5302f2735328ba269df72c8c4bc7554b2af2`.
- Nhánh: `mac/TRONG1`. Commit mã cuối được build/kiểm: `9e71aa1c68eb1e18671e83e064cdb55c15aeb4dc`; các commit trước: `8178ec95a`, `f2c78e737`, `c7b1abaa2`. Commit tài liệu cuối chứa báo cáo này.
- E: `/Users/macstudio/hp-world-work/jobs-out/TRONG1`. Chỉ một bộ giao chủ sở hữu: `E/owner/`.
- macOS arm64; Chrome headless qua `tools/qa/gpulock.mjs`, ANGLE Metal, Apple M5 Ultra. Không push/deploy/release, fetch mạng, cài gói, đổi ASSETS_SHA hoặc dùng tác tử con.

## Nguồn đã đọc và phạm vi

Các số dòng BASE dưới đây đều thuộc SHA ghim, không dùng ref noibo cục bộ.

| Nguồn | Điểm dùng |
|---|---|
| `CLAUDE.md:1`, `CLAUDE.md:8`; `KNOWLEDGE.md:28873`, `:28897`, `:28899` | Dựng thủ tục, ảnh chỉ đối chiếu; diag/water/tour; sổ all-opt-in cộng flames, caps340000/142000 và đếm đủ post passes |
| `js/lm/thptnq_campus.js:233`, `:244`, `:495`, `:533` | Flight/stairwell, ba gian thang, trống cũ đứng Ø0,86 m và hộp sắt |
| `js/lm/thptnq_detail.js:10`, `:28`, `:42`, `:311` | Trang atlas giữa, blueFold, painter và phát sáng đêm |
| `js/lm/kit.js:65`, `:367`, `:390`, `:465`; `js/device.js:73`, `:101` | TIER, biến đổi/lathe, màu baked của kit và LITE |
| `tools/qa/nqcampus/probe.mjs:79`, `:89`, `:140`, `:227`; `facts.mjs:40` | Sáu buffer, đường gate V4 đang chạy; pin kích thước legacy không sửa theo R13 |
| `tests/nqcampus_followup.test.mjs:28`, `tests/nqcampus_fufu.test.mjs:47`, `tests/nqcampus4c_detail.test.mjs:113` | Số feature, soffit, atlas và caps |
| `tests/nqcampus4_layout.test.mjs`, `tests/nqcampus_geometry.test.mjs` | D8 chuyển động, route S9, geometry/overlap |
| `js/nq/glue/install.js:82`, `:86`, `:122`, `:131`, `:169` | Tasks/sfx, worldRoot, provider hiện hữu và stopAll khi đổi cue |
| `js/nq/world/interactions.js:38`; `js/nq/audio/sfx.js:8`, `:16`, `:64` | Kiểu prompt, pool 24 sources, giữ nguyên phase cues/drumSchedule |
| `content/nq/ceremony.json`; `js/nq/role/tasks.js:10`; `content/nq/roles.json`; `js/nq/glue/events.js:5` | Gather/flag, nhiệm vụ, event types hiện có |
| `js/input.js:29`, `:192`; `js/character.js:250`, `:455`; `js/rp_props.js:13` | Lease, Space bị input chính chặn khi giữ lease, foreR và public prop API |
| `js/jobs4/service/musician.js:130` | Tham khảo cách chấm tap; không dùng đường chạy musician |

MAC_ATTACH_DIR là `/Users/macstudio/hp-world-work/macq/jobs/TRONG1/incoming/inputs`. Đã dùng survey `jobs-out/TRONG/DRUM_SURVEY.md:3`, `:11`, `:23`, `:44`, `:61`, `:67`; năm board HTML và `canvas.json`; đề xuất tương tác `jobs-out/NQTUONGTAC/DE_XUAT.md:45`; quy tắc `jobs-out/TXP1/TEXT_RULE.md:3`; ảnh N081/N086/N087/N073/N079/N080, REVIEW và spec NQDANHNHAN1 đính kèm. Ảnh gốc/chụp/crop chỉ nằm trong `E/evidence` hoặc `E/owner`; không vào repo/fixture/dist.

`thptnq_r1_pose.js` không import gì: constants, `drumPose`, `s9Layout` dùng chung builder/runtime theo R8. Runtime truyền NQ_PLAN, không kéo kit/device/three qua module pose. Không sửa plan, generator, site, phòng/cửa L2, shared UI/input/character, assets hoặc manifest. Mã nối install dùng anchor sau import tables và sau rooms; không chạm provider BASE dòng 129–140; dưới 15 dòng thêm/thay.

## Camera và kiểm chứng độc lập

`E/fits.json`: pinhole least squares từ các giao điểm lưới gạch 0,60 m; mốc chân trụ thang cố định neo phép tịnh tiến. Trống, chân giá và dùi **không** là đầu vào giải camera. Mốc chân trụ dùng cao độ ảnh 0,30 m, không dùng bậc BASE 0,165 m.

| Ảnh | Mốc kiến trúc | RMS / trần | f fit | Camera local (u,y,n), m | Kiểm chứng tâm mặt | RMS biên mặt |
|---|---:|---:|---:|---|---:|---:|
| N081 1086×1448 | 9 | 2,659 / 6 px | 3096,28 px | 55,7410; 1,5475; −4,0260 | 37,26 px | 27,65 px |
| N086 1448×1086 | 12 | 0,708 / 10 px | 575,66 px | 53,7030; 1,6118; −0,1300 | 7,49 px | 6,27 px |

RMS kiến trúc đạt nhưng không chứng nhận trống đã khớp ảnh. N081 có focal lệch khoảng 16% so với survey 2640–2680 px; cao camera 1,55 m so với 1,35 m. Phép giải chủ yếu dùng một mặt phẳng gạch, nên cần bổ sung mốc kiến trúc ở nhiều độ cao khi làm tiếp. Ba chân giá được kiểm riêng; chân sau phía tây bị che một phần, đánh dấu ±12 px. Đã sửa điểm chân thứ ba bị nhận nhầm gần dùi; không thay camera để làm residual trống đẹp hơn.

| Đại lượng suy độc lập từ mặt trước | N081 | N086 | Chọn dựng |
|---|---:|---:|---:|
| Ø mặt theo chiều đứng | 0,9669 m (−5,2%) | 1,0179 m | 1,02 m |
| Cao trục trên sàn | 1,3708 m (−5,5%) | 1,4332 m | 1,45 m |

Giữ kích thước được duyệt vì N086 ủng hộ survey; ghi cả các số vượt 5% của N081 theo yêu cầu. Không coi N081 là fit hình dáng đã đạt. Overlay cyan và residual ở `E/owner/overlay_N081.jpg`, `overlay_N086.jpg`.

## Đo so với dựng

| Đại lượng | Survey/đề xuất | Fit/chọn | Dựng | Dung sai/kết quả |
|---|---:|---:|---:|---|
| Ø mặt / Ø phình | 1,02 / 1,22 m | Giữ, N086 xác nhận mặt | 1,02 / 1,22 m | Mesh–meta ≤1 cm, đạt |
| Dài thân | 0,83 m, mâu thuẫn giá ngoài 0,94 m | 0,88 m | 0,88 m | Trong 0,83–0,92 m |
| Trục trên sàn | 1,45 m | 1,45 m | 1,45 m | Mesh–meta ≤1 cm |
| Tâm chân E–W / N–S | 0,53 / 0,86 m | 0,53 / 0,80 m | 0,53 / 0,80 m | N–S trong 0,80–0,86 m |
| Tiết diện chân | 0,08² m | Giữ | 0,08² m | ±1 cm; bốn chân chạm sàn |
| Giá ngoài E–W / N–S | 1,08 / 0,94 m | 1,08 / 0,88 m | 1,08 / 0,88 m | Ưu tiên vật lý, không ép hai đầu flush sai |
| Gông | 0,05 m dày; đầu khoảng 1,04 m | s=±0,375 m | Bản nằm ở s=±0,35–0,40 m; đầu cao tối đa 1,055 m T2+ | Toàn bản có trị tuyệt đối s≤0,43 m; đạt |
| Tiếp xúc gông–thân | Gap/penetration ≤1 cm | Profile mesh từng LOD | T0/T1 ≤5,682 mm; T2 ≤2,363 mm; T3 ≤1,883 mm | Ray kiểm tam giác thật; đạt |
| Ray dọc trên / dưới | 0,72–0,79 / 0,11–0,17 m | Giữ | Tâm 0,755 / 0,14 m | Không có khung sàn, không có ray trước trên |
| Dùi | Survey 0,65 m không tới ray | Quyết định 5: 0,75 m | 0,75 m, shaft Ø0,03, knob Ø0,04 m | Kích thước đạt; fit ảnh chưa đạt |
| Điểm tựa dùi | Ray đông | Cao 0,755 m | 0,755 m; chân tâm cao 0,02015 m | Trục ngoài mặt ray, không xuyên ray dưới |
| Góc dùi | Khoảng 76° | 78,46° | 78,46° | Cần duyệt residual ảnh dưới đây |
| Hoa văn | Hai vòng 0,77R / 0,93R | Scroll tự vẽ, đối xứng quay bốn | Chung ô quadrant | Op log đúng radii, không chữ/gradient/clip/drawImage |

Hai mặt gông chi tiết dùng bán kính **mesh sau giảm LOD** tại chính mặt đó; không dùng riêng công thức parabol để khẳng định tiếp xúc. T0/T1 dùng gông hộp theo R1. `E/fit_drum.json` lưu lựa chọn, mâu thuẫn survey và ray samples theo tier.

`E/stick_fit.json` đo khoảng cách vuông góc từ endpoint dựng tới tia pixel quan sát, không suy ngược giao tia gần song song mặt sàn:

| Ảnh | Chân dùi | Đầu tựa | Trần |
|---|---:|---:|---:|
| N081 | 6,96 cm / 28,14 px | 8,92 cm / 36,48 px | 5 cm: không đạt |
| N086 | 2,70 cm / 6,22 px | 5,56 cm / 10,99 px | Đầu tựa chưa đạt |

## Vị trí

Đọc floorY từ surface/host; generated plan hiện không có trường sàn riêng nên runtime dùng constant khảo sát sàn hiện hữu 0,08 m. Không dùng E.R1.point cho hình học; E.R1.facing_deg chỉ đối chiếu hướng.

| Đại lượng D8 local | BASE | Mới / điều kiện |
|---|---:|---:|
| Tâm u | 52,03069 m | 51,48588 m = Wf−0,66 |
| Tâm n | 3,39894 m | 2,78779 m = Rf+0,15+L/2 |
| Wf / Rf | 52,14588 / 2,19779 m | Giữ vì R7 hoãn đổi dốc |
| Mặt trước n | Trống cũ đứng | 2,34779 m, đúng Rf+0,15 |
| Khe thân–mép flight đông | Không áp dụng | 0,0500 m, trong 0,05–0,10 |
| Sàn trống / trục trên Y0 | 0,08 m / không áp dụng | 0,08 / 1,53 m |
| Trống cách mặt tường tây | — | Phần sàn trống 0,78097 m ≥0,5; trục khoảng 1,391 m từ mặt tường (survey chéo khoảng 1,6 m) |
| Headroom dưới flight trên | — | 1,5654 m ≥1,0 |
| Hướng pháp tuyến mặt trước | — | Bearing 350,097°, meta 350,1° |

World BASE `(−207,896203; 307,966684)` → mới `(−208,538003; 307,458336)`; standPoint `(−208,742661; 306,286067)`, cách mặt trước 0,75 m. `E/placement.json` có đủ local/world, foot/top dùi. Pose runtime và tâm bbox XZ mesh sai ≤1 cm ở cả bốn tier. Ray/triangle kiểm không giao các feature S9. Có đúng một solid cho footprint trống+giá.

## S9 và quyết định tầng

| Đại lượng | Ảnh ± sai số | BASE | Dựng |
|---|---:|---:|---:|
| Tầng trệt D8 | 5,0 ±0,4 m | 4,05 m | 4,05 m, hoãn theo R7 |
| Riser thường | 0,20 ±0,025 m | 0,165417 m | Giữ BASE |
| Tread | 0,28 ±0,025 m | 0,383693 m | Giữ BASE |
| “Bậc đầu 0,30” | Cao riser đầu, ±0,05 m; bị trụ che một phần | 0,165417 m | Giữ BASE; không coi là tread |
| Bậc mỗi nhánh | N087 thấy rõ 10 tread; đầu flight bị cắt/che; ước cả nhánh 12–13 | 12 | 12 |
| Rộng flight | 1,78 ±0,15 m | 1,810973 m | Giữ |
| Chiếu nghỉ | Chưa đủ ảnh đo độc lập chắc chắn | 1,40 m, y=2,065 trên Y0 | Giữ |
| Trụ vuông | 0,14 ±0,025 m; khoảng 1,0 ±0,1 m trên tread ảnh đầu | Chưa có | 0,14 m; cao 1,34 m trên sàn, khoảng 1,175 m trên tread BASE đầu; cần duyệt do riser đang hoãn |
| Tay vịn | 0,13 ×0,15 m, ±0,025/0,03 | Chưa có | 0,13 ×0,15 m, đỉnh bo T2+ |
| Baluster | Một bộ/tread, pitch 0,28 ±0,025 m | Chưa có S9 này | Một bộ/tread T2+, pitch theo BASE 0,383693 m |
| Dải xám | 0,22 ±0,04 m | Chưa có | 0,22 m ở T2+; T1 dùng màu đỉnh trên quad cũ |

Theo R7, tầng ước lượng ≥4,30 m nên không nhét flight 10×0,28 m và landing sâu 3,2 m vào tầng 4,05 m. `s9Layout` giữ pitch và landing BASE, chỉ thay finish, rails và cửa; `E/S9_FOLLOWUP.md` là đề bài nâng tầng + chia bậc **sau NQDANHNHAN1**. Dòng đầu `owner/tom_tat.txt` nêu hoãn và lý do.

S9 dùng đỏ `#8A3A35`, xám `#858281`, sắt xanh, trụ/tay vịn ochre; có mặt bên xám, landing border và door card 0,9×1,725 m T2+ từ ô door hiện hữu. Sửa winding riser và soffit riêng S9 để mặt ngoài nhìn đúng; không thêm triangle cho sửa normals. Số feature kind stair vẫn 12. Route/accessGate S9 đạt; geometryAudit năm mục đều 0, overlapAudit `[]`. S2/S8: tám feature hash tam giác bằng BASE tại cả bốn tier, lưu `qa/geometry.json` và test pin. Không đổi outline S9, bay D8, veranda, D7/S2/S8.

Hoàn thiện còn giới hạn: granite hiện dùng màu đỉnh, chưa có hạt đá nhỏ như N087; T1 dải xám là nội suy màu trên topology cũ theo ngân sách R1. Chiều cao trụ so tread hiện hữu và pitch lan can cần duyệt cùng follow-up tầng.

## Ngân sách và atlas

Số sau `finishCampusMesh`, không phải ước lượng primitive:

| TIER | Campus BASE → mới | Net | R1 BASE → mới / cap | S9_rail / cap | Calls BASE → mới |
|---:|---:|---:|---:|---:|---:|
| 0 | 8502 → 8686 | +184 | 44 → 164 / 200 | 64 / 100 | 6 → 6 |
| 1 | 8502 → 8740 | **+238 ≤350** | 44 → 218 / 220 | 64 / 100 | 6 → 6 |
| 2 | 17361 → 19038 | +1677 | 68 → 702 / 800 | 830 / 900 | 6 → 6 |
| 3 | 17361 → 19374 | +2013 | 68 → 1038 / 1200 | 830 / 900 | 6 → 6 |

T0 thực sự build được trong harness. T0/T1 dùng barrel 12×3, fan 12, không rim nổi, gông hộp; T2 24×6/fan24; T3 32×8/fan32. T2+ có rim và hai vòng sau. Caps campus 8900/25000 giữ nguyên. Tổng toàn LM kèm queued flames T3 **319283 ≤340000**, T1 **141317 ≤142000**; BASE 317270/141079.

Key set đúng BASE: `flat|core`, `sign_thptnq|core`, `nq_louvres|core`, `nq_paving|core`, `stucco|core`, `tileFR|core`. Dùi runtime 12/24/40/40 tris ở T0/1/2/3, một material/mesh, tối đa thêm một call.

| Ô atlas | BASE [x,y,w,h] | Mới |
|---|---|---|
| blueFold | [.84,1.81,.14,.08] | [.28,1.72,.14,.08] |
| drumHead | — | [.83,1.72,.15,.15] |
| drumRim | — | [.83,1.90,.15,.03] |

34 ô cũ giữ nguyên w/h và toàn paint op log sau khi bỏ đúng phép translate ô; hash pin `12099b244d33ae77b97064f15951d89b3675e89c91101b1cd7fddc9503e75c83`. Không overlap, tất cả trang giữa. Ô mặt opaque toàn phần; R chừa 3 px cả bốn phía tại W512; pattern tiếp diễn ở hai cạnh thẳng. Không clip, gradient, dùng return của canvas API, text hoặc ảnh. Sợi hướng tâm tương phản 2,5%; bỏ vệt sơn bất đối xứng 7–8 giờ theo R5. Painter W1024 median 0,10 ms, max 0,20 ms trên Metal cuối, dưới 3 ms.

## Kiểm màu

`owner/do_mau.json`: median các vùng vật liệu tương ứng trong ảnh N081 và T3 ban ngày, RGB → Lab D65 → ΔE2000. Mã vật liệu giữ palette crimson/vermilion được duyệt, sheen ≤35%; riêng R1 bỏ darkening baked của kit, không đổi kit hay ánh sáng chung. Tuy nhiên ảnh ra vẫn tối hơn ảnh thật.

| Vùng | RGB ảnh → render | ΔE2000 / trần 8 |
|---|---|---:|
| Thân phía sáng | [113,27,28] → [45,29,28] | 18,64 — không đạt |
| Giá phía sáng | [205,32,44] → [81,29,30] | 25,09 — không đạt |
| Tâm mặt | [110,82,75] → [45,35,32] | 18,22 — không đạt |
| Ngoài mặt | [112,71,60] → [38,32,32] | 20,75 — không đạt |
| Vòng trắng | [223,222,228] → [119,114,118] | 31,61 — không đạt |
| Vành xám | [135,124,124] → [73,73,77] | 20,54 — không đạt |

Camera ảnh thật bị trụ D8 hiện hữu che trong cả BASE và cảnh mới. B2/B3 chi tiết vì vậy có nhãn **tách D8 trong công cụ QA** để nhìn trống/S9; kèm `canh_day_du_N081/N086.jpg` và ảnh main game. Không dùng ảnh tách này để chứng nhận cảnh đầy đủ đã khớp. Cần sửa quan hệ D8/S9 trong job được quyền sửa plan/hình học D8; TRONG1 không ẩn trụ trong game.

## Tương tác, âm thanh và QA

Menu → đếm 3 s → chơi → kết quả; ba pattern có 12/22/42 note, duration 6,68/9,60/20,0544 s, hồi tăng tốc và ba hồi kết đúng chín tiếng. Judge dùng note sớm nhất chưa chấm, ±50 ms Chuẩn, ±110 ms Tốt; sai mặt/quá giờ Trượt, stray chỉ phát âm. Accuracy `(2*Chuẩn+Tốt)/(2*N)`; label 90%/70%.

Prompt ≤1,2 m, quay về trống ±60°, y lệch sàn ≤0,6 m; thoát nếu >2,5 m hoặc leo thang. Có test tranh prompt L2 ở chân S9 và người ở veranda trên. Gather/flag khóa và hủy vòng không ghi điểm. Một lease ở menu/countdown/playing; bắt input_context_busy. Capture Space/J = Mặt, F/K = Tang; Space đúng một hit. Mọi thoát trả lease, dùi, propId cũ; dùng public setProp(0)/restore và PROP_ANCHOR.foreR. Không sửa character/input/shared roleplay. Swing 90 ms xuống/160 ms lên, nhỏ hơn khi reduced motion.

UI có style đếm tham chiếu, song ngữ qua contentTable/contentText/setUiText, lane nhìn trước 1,8 s, best localStorage có try/catch, không tên/leaderboard. Học sinh ≥70% hoàn thành Trực trống một lần/ngày VN, đúng một role_task event; alumni/guest chơi được nhưng không được task. Âm thanh chỉ máy cục bộ là giới hạn đã biết.

Tùng: sine 92→60 Hz/120 ms, τ0,35 s, partial×1,59/τ0,18 s và noise≤25 ms, ba sources. Cắc: buffer tự tổng hợp noise lọc 2,6 kHz, wood 1150 Hz, thump110 Hz, 80 ms, một source. Không thu âm/sample nhập. Nhóm hit ≤9 sources; chỉ cướp hit cũ, không cướp melody. `when` hỗ trợ offline; muted/zero/hidden không tạo nodes; stopAll cue không khóa hit sau. Test ba hồi dày vẫn lên melody note mới.

| Browser run cuối | Perfect, cả ba pattern | +80 ms | Sai surface | Input → source schedule/CPU max |
|---|---|---|---|---:|
| PC T3 | 100% Chuẩn | Toàn Tốt | Toàn Trượt | 0 / 0,80 ms |
| PC T1 | 100% Chuẩn | Toàn Tốt | Toàn Trượt | 0 / 0,70 ms |
| Phone T1 390×844 | 100% Chuẩn | Toàn Tốt | Toàn Trượt | 0 / 0,80 ms |

27 lượt pattern/case/mode trong `qa/drum_play_pc.json`, `drum_play_phone.json`; zero console/page errors ở fixture dùng mã production. Kiểm close, Esc, đi xa, leo cao, vào trong, mount, ride, hidden, ceremony, dispose: mỗi thoát trả lease đúng một lần. Phone QA dùng Chrome headless 390×844, body.touch và T1 trên GPU Metal của Mac. Nút phone 76 px, hai pointerdown Tang/Mặt đều phát âm, không horizontal overflow. Main game smoke: mở menu, chuyển dùi/prop thật, Space một note, Esc khôi phục, tầng trên không prompt/không mở.

| FPS median 3 | BASE idle | Mới idle | Mới playing | Δ playing/idle | Calls BASE → mới |
|---|---:|---:|---:|---:|---:|
| Main game T1 | 60,00 | 60,00 | 60,00 | khoảng 0% | 173 →174 |
| Main game T3 | 60,00 | 60,00 | 60,00 | khoảng 0% | 188 →189 |
| Fixture campus T1 | — | 60,004 | 60,004 | khoảng 0% | 7 →8 idle; 7 khi dùi ở tay ngoài camera fixture |
| Fixture campus T3 | — | 60,000 | 60,000 | 0% | 7 →8 idle; 7 playing |

Main game dùng cùng seed/camera hiên, timefreeze13:18 và perfstatic; renderer calls cộng đủ các post passes, không lấy riêng final quad T3. Vsync60 giới hạn số đo. Mọi mẫu lưu `__hp.tier` và `__hp.gpu` Metal trong `qa/fullperf.json`, `qa/native.json`. Camera không đổi theo touch. Các HTTP404 asset cục bộ được phân loại BASE bên dưới.

Năm WAV ở `owner/am_thanh`: OfflineAudioContext qua cùng createNqSfx/play({when}), 44100 Hz, 16-bit mono; peak tung0,487, cac0,326, vao_lop0,673, ra_choi0,587, ba_hoi0,792, không clipping. `qa/deliverables.json` kiểm đủ chín JPEG bắt buộc, năm header WAV, tóm tắt10 dòng và các giá trị contact/stick/màu cuối.

## Gates và hồi quy

- Focused **195/195 pass**, plain và `--import ./tests/net/register.mjs`, concurrency1: hai test mới, toàn `tests/nqcampus*.test.mjs`, nq06/nq10/nq11/nq12/nq13/nq18/nquifix, nqflagfix, nx142_lm_budget và nhaken2g_caps. Logs `qa/focused-final-{plain,preload}.log`.
- Regression mới trên BASE: **16/16 fail**; primary assertion `headDiameter === 1.02` fail với cylinder cũ, các runtime/pure pose/cue/task mới vắng. `qa/fails-on-base-final.log`. Hai test tự load register ở statement đầu; test con nhập pure pose bằng plain Node không register. listMigrations() không có version trùng; không dùng số migration mới.
- Default/phocang: planBuild/buildPages cục bộ tại commit mã `9e71aa1c6`, mỗi dist 4469 file, `errors=[]`, drum.json có cả plan và dist. `qa/builds.json`; không sửa manifest hoặc phát hành.
- checkContent(releaseText(...).check) cả 10 JS production đổi: `errors=[]`; `qa/text.json`. ci_brand_grep exit0, 0 hits/77 allowed/0 stale; check_assets exit0, ASSETS_SHA giữ nguyên. `qa/brand.log`, `qa/check_assets.log`.
- waterbfs exit0, mọi đích tới được; log `qa/waterbfs.log`. Lượt cuối ghi debug trong E. Lượt đầu tool mặc định từng ghi `/tmp/water_debug.png`; không xóa file dùng chung đó.
- diag/tour đã chạy và xem ảnh quanh trường/D8/S9; invariant nhân vật/giao thông đều 0. Exit1 do bảy console404 asset local; BASE diag tái hiện cùng bảy lỗi (`qa/diag-base.log`). Fullperf T3 BASE/mới cùng chín lỗi do các asset thiếu và lechan retry; T1 BASE chín/mới mười một vì thêm hai request ambience-rain. Cùng path rain thiếu cũng có trên BASE T3; không sửa audio ambience/asset. Không pageerror mới. Các path ở `qa/fullgame.json`/`fullperf.json`; không tải asset ngoài để che lỗi.

Lệnh selector bắt buộc đã khởi chạy với timeout5400 s (90 phút), có chờ slot Mac. Lượt trực tiếp không có footer vì fixtures v2 giữ handles; dùng thêm wrapper job-local `tools/qa/trong1/selector.mjs` chèn `--test-force-exit` cho các test group và lượt này hoàn tất. Không sửa selector ghim. Chỉ chạy selection, không chạy full suite. Các browser test được chọn chạy headless theo regression scope.

```text
timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5e0a5302f2735328ba269df72c8c4bc7554b2af2 --run
timeout 5400 node tools/qa/trong1/selector.mjs --base 5e0a5302f2735328ba269df72c8c4bc7554b2af2 --run
TEST_SELECT_INFO base=5e0a5302f2735328ba269df72c8c4bc7554b2af2 changed=35 selected=575/1920 full=no graph_ms=728 parsed=5475 reparsed=18
TEST_SELECT pass=5409 fail=24 files=574 ms=3650269 skip=22
```

Đã chạy574 file trong575 file được chọn; watchdog Darwin được bỏ theo preamble. Có24 lỗi thô:21 lỗi/cancellation có đối chứng BASE/env, một crash native V8 retry pass cả BASE/mới, hai pin census nqflagfix đã sửa và chạy lại pass ở cả hai chế độ. Selector đã đọc pin cũ trước sửa, nên footer thô vẫn giữ hai lỗi đó. Không xóa hoặc sửa log để biến lượt selector thành pass. Chi tiết ở `qa/test_select_force.log`; lượt trực tiếp ở `qa/test_select.log`.

| Nhóm lỗi selector/kiểm nền | Đối chứng BASE / xử lý |
|---|---|
| NX86, bốn ca | BASE cùng lỗi prctl/subreaper trên Darwin, `qa/base-nx86.log` |
| NX07, hai ca | BASE cùng yêu cầu Linux /proc/prctl; negative mutations vẫn pass, `qa/base-nx07.log` |
| NX75, bốn ca | BASE cùng ba lỗi host Linux và timeout startup35s, `qa/base-nx75.log` |
| I1e activation timeout detached grandchild | BASE cùng lỗi, `qa/base-i1e.log` |
| build_pages:175 | BASE cùng `D_portrait_man_ga.webp` 10650 ≠42648 bytes, `qa/base-pages.log`; planBuild errors=[] riêng đạt |
| rgclean3g:193/243 | Hai cancellation pending Promise trên cả BASE/mới, `qa/base-pages.log`, `pages-retry.log`; không sửa slice bị deny |
| nqname_identity:151/176 | Hai cancellation giống BASE, `qa/base-name.log`; năm test trước pass; không sửa identity |
| server i1a_economy:50 | BASE/mới cùng thiếu `/work/i1a-restart-*`, `qa/base-server-failures.log` |
| server i1e_internal:24 | BASE/mới cùng thiếu `/proc/self/task/.../children`, cùng log |
| chat_retention_bounds V8 native crash | Lượt selector crash V8 `Check failed: end > addr`; retry BASE và mới đều pass, `qa/server-retry.log` và base-server-failures |
| NX140 gateway sequence fuzz, ba ca ở selector | BASE có cùng lỗi replay verification và `child-rss-ceiling`/`resource-baseline`; retry mới hai fail/một pass do ngưỡng bộ nhớ biến động trên host. `qa/base-nx140-deps.log`, `nx140-retry-evidence.log`; không sửa server/harness hoặc trần bộ nhớ |
| NXJc/NXJcc ở lượt selector đầu | Timeout lúc host bận; retry BASE2/2 và mới2/2, `qa/base-nxjc.log`, `nxjc-retry.log`; lượt force-exit không lỗi nhóm này |
| Darwin skip watchdog | TEST_SELECT_DARWIN_SKIP fix2fu_watchdog là BASE/env theo preamble; CI Linux chạy lại |

Các lỗi BASE/env không là lý do NO-GO của deliverable. Không sửa server, CI, source text scanner hoặc assertion tính năng khác để làm xanh.

## Test oracles updated

Thẩm quyền: owner task5f thêm Trực trống; review R1 bắt đo net T1 sau finishCampusMesh và cho cập nhật pin delta/global totals, giữ nguyên absolute caps; MAC HOST RULE “TEST ORACLES OUTSIDE WRITE_SET” cho assertion chỉ ghim hành vi cũ bắt buộc thay đổi.

| File:dòng hiện tại | Trước → sau | Quyết định |
|---|---|---|
| `tests/nq/nq18_role.test.mjs:280` | student flag/seat/duty → thêm drum | Task5f |
| `tests/nq/nq18_role.test.mjs:376` | Danh sách activity ids → thêm drum | Task5f |
| `tests/nqcampus4c_detail.test.mjs:119` | Delta cap T1/T3 500/4000 →725/4099; delta thực 487/2086 →725/4099 | Task2f + R1; campus caps8900/25000 giữ |
| `tests/nx142_lm_budget.test.mjs:116` | NQCAMPUS4_DELTA {3:2395,1:714} →{3:4408,1:952} | R1 bổ sung pin bị thiếu |
| `tests/lm/nhaken2g_caps.test.mjs:25` | Tổng T3/T1 317270/141079 →319283/141317 | R1; caps340000/142000 giữ |
| `tests/nq/nqflagfix.test.mjs:56` | Tổng campus T1/T3 8502/17361 →8740/19374 | Ngoại lệ test oracle + R1 đòi đổi hình học R1/S9. Chỉ cập nhật census tổng; mọi kiểm cloth/pole/tail/drawRange/calls giữ nguyên |

Pin mô tả `tools/qa/nqcampus/facts.mjs:40`: “one .6–1.2 m drum/stand” → head1.02/bulge1.22/length0.88 và kiểm trong test mới. Không sửa legacy probe:140 theo R13; gate V4 count và màu giữ. Không đổi nq10_sfx pin hoặc phase/drumSchedule cũ.

## Bộ giao chủ sở hữu

Các sheet JPEG q85, caption tiếng Việt bằng HTML; không SVG text. Đã xem B2/B3, mặt trống, S9, PC, phone và đêm, cùng ảnh tour trường. Chỉ ảnh reference ở E.

- `owner/B2_N081.jpg`, `B2_N086.jpg`: ảnh | massing, mặt chưa vẽ.
- `owner/B3_N081.jpg`, `B3_N086.jpg`: ảnh | T3 | T1, residual caption; `overlay_N081/N086.jpg` và `canh_day_du_N081/N086.jpg` bổ sung cảnh không ẩn trụ.
- `owner/B3_mat_trong.jpg`: T3 | T1 | crop mặt N081.
- `owner/cau_thang_S9.jpg`: ảnh | BASE | mới; cả BASE/mới tách D8 trong QA để thấy S9, có caption pitch/landing/hoãn tầng. Bản BASE đầy đủ vẫn ở evidence.
- `owner/pc_choi.jpg`, `dien_thoai.jpg`, `dem.jpg`: menu/lane/result, phone390×844 T1 và đêm20:15 T3.
- `owner/am_thanh/{tung,cac,vao_lop,ra_choi,ba_hoi}.wav`.
- `owner/do_mau.json`, `tom_tat.txt` đúng10 dòng; HTML nguồn các sheet đi kèm trong cùng package.

R15: chụp đêm20:15 tránh session19:30; vòng trắng hiện sáng rõ hơn cảnh do atlas trang giữa phát sáng, đã ghi trong caption/tóm tắt. Không thêm identifier kết thúc Band/sign/board để lách text gate. R5 bỏ smear7–8 giờ và dùng sợi radial, đã ghi deviation được review chấp thuận.

## Phần cần chủ sở hữu/việc tiếp theo

1. Chưa đạt ΔE≤8: cần hiệu chỉnh vật liệu/chiếu sáng được phép, giữ so sánh lit/shaded cùng vùng; không sửa pixel ảnh hoặc tăng sáng sheet.
2. Cần giải camera với mốc kiến trúc nhiều độ cao và fit lại dùi ≤5 cm; N081 hiện chưa xác nhận kích thước/placement. Không bỏ residual khó hoặc dùng drum làm mốc camera.
3. Duyệt chiều cao tầng khoảng5 m và quan hệ trụ D8 che góc ảnh. Đề bài follow-up `E/S9_FOLLOWUP.md` gồm tầng, phòng/cửa liên quan, pitch S9, landing và rails sau NQDANHNHAN1; TRONG1 giữ pitch theo R7.
4. Duyệt hạt granite, cao trụ so bậc đầu và ánh vòng trắng đêm. Mặt T1 đa giác và gông hộp là giảm LOD theo R1 đã duyệt; âm thanh chưa đồng bộ cho người chơi khác.

NQDANHNHAN1 overlap: **không có file code/asset/test chạm chung**; chỉ KNOWLEDGE.md cùng nối cuối. Không sửa plan/doors.L2; tôn trọng spec F2 mới có cửa ở chân S9 hoặc veranda trên. Job thứ hai merge TRONG1/NQDANHNHAN1 phải chạy lại cả hai prompt tests và ảnh B3 từ hiên. NQ13 integration hiện pass.

Incidental: không có sửa census/registry ngoài scope khác; pin census nqflagfix được liệt kê riêng ở Test oracles updated. Các migration mới không thêm; uniqueness assertion chạy trên tree hiện tại.

Ưu tiên/checkpoint R9: hình học/vị trí và B2/B3 được giữ thành package trước khi chốt runtime, sound/task và S9; đóng mã chức năng ở commit9e71aa1c6 trước mốc T+160, không chờ timeout mới tạo hồ sơ. Phần chưa đạt được ghi rõ ở trên; NO-GO do cổng ảnh của deliverable, không do slot test hoặc lỗi BASE/env.

STATUS: NO-GO: màu ΔE2000 vượt 8 và dùi lệch ảnh vượt 5 cm; B2/B3 chưa đạt cổng duyệt.
