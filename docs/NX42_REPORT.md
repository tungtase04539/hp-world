# NX42 — NXIa: điểm hẹn NPC80 trong truyện

Queue tag: **NXIa**, PLAN_NEXT4 NX42; thay thế NX42 cũ. BASE: `9eeed6561966f6c70a042a747d1aee93818f09a5` (bản noibo phẳng trong hộp). Commit mã đầu: `45fb3cb`; mã chốt sau tự rà soát: `018464d`.

Truyện giờ dùng vị trí lịch G12 của NPC canonical, đóng tương tác khi NPC ngủ hoặc nguồn chưa sẵn sàng. Điểm nguồn của món đang mang chỉ dùng tính thời gian vận chuyển, nên người giao đi ngủ không ngăn giao hàng tới nơi hợp lệ. Không đổi vị trí NPC, nội dung truyện, thưởng, phiên bản hay nguồn thời tiết.

**Kết quả cuối: PARTIAL.** Mã và hồi quy NX42 hoàn tất, nhưng nghiệm thu tự động sau commit thoát 1 vì phân loại `server/test/world_v2_http.test.js` là lỗi mới: candidate thất bại, lượt BASE chạy sau đó đạt. Bằng chứng cùng epoch tái hiện lỗi thời điểm trên cả hai cây được giữ nguyên bên dưới; không dùng bằng chứng đó để tuyên bố công cụ đã đạt. Sửa test/worldclock để ổn định kiểm tra nằm ngoài allowlist, nên không sửa và không chốt GO.

## Hợp đồng và tích hợp

- Resolver thuần nhận đúng `npc.nNN_slug`, từ chối alias, ID lạ, tọa độ và target trộn. Chế độ lịch gọi `npcStateAt` trên record chuyển bằng `fromInterim`; chế độ snapshot ghép `records[i]/states[i]`, yêu cầu `status='ready'`, không lấy nguồn dự phòng. Kết quả bất biến; người ngủ vẫn có vị trí với `talkable=false`.
- `register()` nạp bất đồng bộ index, 80 hồ sơ, anchors và paths một lần; lỗi đọc/chuyển đổi đóng toàn bộ nguồn canonical. Không gọi `npcRel` hoặc dịch vụ NPC đăng ký sau quest API. Chiếu 54 NPC được giver/target canonical của truyện v2 tham chiếu vào `quest3Content` trước khi engine sao chép, kể cả đầu vào đã có `content.v2`. Dòng thêm chỉ gồm `{id,hourRanges,canonical:true}`; giờ thức liền nhau được gộp, Khoa là `[[6,23]]`. Giữ `===` từng dòng legacy; đăng ký lại giữ mảng và phiên bản catalog.
- Cờ v2 tắt giữ nội dung bằng BASE. `loadV2StoryContent(base)` giữ kết quả chuyển đổi cũ và không tự chiếu NPC. Thiếu nguồn hoặc chưa có `worldclock.phoActive()===true` thì canonical đóng. Mỗi lần tra lịch dùng cùng `at`, `gameTime(at)`, `gameHourFloat(at)` và `weather(at).intensity>.15`.
- Điểm hẹn server bất biến, `reachable:true`, `public:false`, cần talkable, `inPlayDisc` và `landOk`. `supportsQuest` kiểm graph wet/dry và nguồn/clock theo khả năng, không phụ thuộc ngủ hay vị trí đang di chuyển. Các bằng chứng chưa hỗ trợ vẫn đóng, gồm `v2_bus.bus='none'` và việc nhóm cần nhiều người.
- Dwell canonical chỉ xét tập ID khác nhau của các nhánh collect/deliver/photo/wait/goto được nội dung tham chiếu, mỗi ID một lần mỗi STATE. Giữ 4 m, STATE không quá 2.000 ms, pending correction, reset epoch, dwell ít nhất 1.000 ms và photo fallback. Start qua `near()` được kiểm session thật bằng `ctx.sessionId` trong world adapter. Không sửa engine/gateway.
- Client đọc lại `ctx.npc80` mỗi tick/render/act, chia sẻ tối đa một snapshot giữa các lời gọi lồng nhau. Không đăng ký listener, timer, fetch, store hay runtime mới và không dispose dịch vụ. Tick 10 Hz sẵn có cập nhật câu báo ngủ/tải/không có dữ liệu VI/EN và nút; source hồi phục hoặc thay dịch vụ không cần remount. `relationshipStatus` không khóa vị trí. Solo, presence và payload qnet giữ hợp đồng cũ; UI không phải bằng chứng tiến độ online.

31 REQUIRES và 4 Provides đạt trong `contracts_scope_brand.json`. Lịch sử hộp chỉ có commit BASE phẳng; năm REQUIRES_LOG thuộc kiểm tra depsd/precheck của host tại admission, đúng trường `logGates.checkedBy` của verifier đính kèm; không dựng lịch sử giả. Phạm vi chỉ ba tệp sản phẩm, tệp test mới, fixtures NX42 và báo cáo này. KNOWLEDGE và mọi tệp bị cấm giữ nguyên.

## Đỏ, xanh và kiểm thử

Trước sửa sản phẩm, lệnh hồi quy tên `canonical authored mentor` qua register/worldclock/G12 thật thất bại do world trả `null`, không phải lỗi import hoặc skip. Mốc `1793555539062.5`, trời khô, G12 cho Khoa đang work/talkable tại `(45.8369,5.37)`. Bản sửa trả cùng x/z trong `1e-9` và điểm bất biến. `base.sha`, `base_fail.txt` và `first_green.txt` giữ bằng chứng. Harness ban đầu thiếu db đã được sửa trước lượt đỏ chốt; lịch sử thao tác nằm trong `progress.md`.

Lệnh chính:

```sh
timeout 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx42_story_npc_targets.test.mjs
```

`regression.txt`: **17 pass, 0 fail, 0 skipped, 0 todo**. Chỉ tạo ONE PGlite trong hồi quy này; register thật cung cấp nội dung cho api/quest3 và engine thật. Bao gồm start Khoa trong 4 m, chặn remote/ngủ/cũ/pending/chưa có v2bus, đối thoại/choice, dwell và reset, carry online/solo ở biên 17,6 m/s, graph wet/dry/malformed/missing, đăng ký lại/cờ tắt, snapshot lifecycle và ngân sách snapshot/listener. Các subprocess chỉ tiêm lỗi I/O để kiểm loader; không sửa dữ liệu trên đĩa. Chế độ `once` xác nhận 83 đường dẫn đọc đúng một lần. Kiểm thiếu index dùng chung với origin/story cũng không ném lỗi từ register. Kết quả điểm canonical trong nước/ngoài play disc đóng; snapshot tiêm vào server không thay nguồn lịch. Lượt rà soát callback màn cha phát hiện render lồng nhau đọc hai snapshot (`client_nested_red.txt`, lỗi thực `2 !== 1`); callback refresh/receive/qnet nay chia sẻ snapshot cùng hành động và hồi quy đã xanh.

Preflight sau commit mã: `selection.json` và `selection_final.json`, **full=false, 308/1261 tệp**. Lệnh đúng thời hạn đề bài (`timeout 1800s ... --run --no-cache`) thoát **124**, bị cắt ở `test/fix_r1.test.js`, nên không có dòng literal tổng kết TEST_SELECT. Giữ log nguyên vẹn ở `selected.txt`. Lượt bổ sung trên mã chốt dùng cùng 308 tệp, thời hạn ngoài 7.200s, hoàn tất sau khoảng 68 phút, thoát 1 do các lỗi dưới đây. Không ép hoặc chạy FULL. Dòng nguyên văn trong `selected_final.txt`:

```text
TEST_SELECT pass=2539 fail=21 files=308 ms=4098183 skip=36
```

| Nhóm chọn lọc | Pass | Fail | Skip |
|---|---:|---:|---:|
| root/net | 539 | 3 | 3 |
| v2 | 982 | 17 | 2 |
| pages/wave7/mapdata | 68 | 0 | 5 |
| other | 143 | 0 | 14 |
| server | 807 | 1 | 12 |

21 lỗi tương ứng **19 tên khác nhau**, gồm test cha NX21 và G3a/G3c được import lặp. Đối chiếu thủ công tái hiện mọi tên trên BASE với cùng đầu vào, gồm epoch cố định cho G15b; **0 tên lỗi chưa giải thích trong đối chiếu này**. Nghiệm thu tự động vẫn phân loại G15b là mới khi lượt BASE chạy ở thời điểm khác đạt, nên điều kiện GO chưa đạt. `selected_summary.json` và `baseline_comparison_final.json` giữ tổng số và danh sách, không tính skip là pass. Các skip thuộc đầu vào/môi trường đã có, gồm PostgreSQL riêng, Windows và uWebSockets; không có skip/todo trong hồi quy NX42 mới.

Các lỗi kế thừa đã đối chiếu theo tên và thông báo assertion, dùng BASE bất biến `/work/nxia-base`, cùng Node flags và các dependency/asset được cấp. Không sửa test cũ hay nguồn ngoài phạm vi:

| Tệp / nhóm | Lỗi tái hiện trên BASE | Bằng chứng |
|---|---|---|
| `tests/e10_hermetic_census.test.mjs` | Host path `tests/npc5/nk1b.test.mjs` chưa được gate | `base_static_failures.txt`, `candidate_static_failures.txt` |
| `tests/gfx_xb2a_provides.test.mjs` | Cạnh import `ao_geometry.js -> dialects.js` chưa thuộc isolation allowlist | `base_static_failures.txt` |
| `tests/sensitive_sites.test.mjs` | Băm `js/jobs4/port/crane.js` khác pin lịch sử | `base_static_failures.txt` |
| `tests/v2/g3a_isolation.test.mjs`, `g3c_isolation.test.mjs` | `NX21_CRANE_LAYOUT: 390x844 host rectangles predictor clipped outside stage` | `base_v2_failures.txt` |
| `tests/v2/i1d_online.test.mjs` | QueueCard không có row, `assert.ok(row)` | `base_v2_failures.txt` |
| `tests/v2/nx21_port_isolation.test.mjs` | Cùng layout ở ordinary consumers, sáu positive-control G3a/G3c, export và proof matrix; giữ cả failure cha | `base_nx21_failures.txt` |
| `tests/v2/nx34b_vehicle_templates.test.mjs` | Hai test cần nguồn Git pin `60351fe1b63ffe550d243cd8e40ca925f8bc1599` không có trong hộp phẳng | `base_nx34b_failures.txt` |
| `server/test/world_v2_http.test.js` | Đếm hai push end thay vì một ở dòng 118, phụ thuộc sự kiện K1 active lúc boot | `base_world_pinned.txt`, `candidate_world_pinned.txt`, `world_v2_comparison.json` |

Bảng này bao phủ chín tệp lỗi. Riêng G15b không được gọi kế thừa chỉ vì chạy lại xanh: chạy nguyên tệp ngay sau đó trên BASE và candidate đều 2/2 pass; hai lượt lặp mỗi phía qua API `runTests` nguyên bản của selector cũng đạt. Lượt chọn lọc thất bại lúc K1 có `k1.109.0` (giờ 1–3) active tại boot. Preload ngoài repo `world_boot_clock.mjs` đưa cùng epoch boot về `2026-11-10T18:28:30.000Z` trên **cả hai cây nguồn giữ nguyên**, giữ thời lượng monotonic; cả hai tái hiện đúng `2 !== 1` tại dòng 118. Scheduler còn đóng occurrence cũ khi test nhảy tới ngày tương lai, trong khi bộ đếm client chỉ lọc loại/area. Giữ cả log lỗi, log chạy lại xanh và preload có băm; không đổi assertion, clock sản phẩm hay che lỗi lượt chọn lọc. Đây là lỗi test hiện có phụ thuộc giờ thực, không phải thay đổi NPC80. Input attachment qua băm ở `input_integrity.json`; source manifest host cũ khớp BASE cho 33/34 tệp, riêng `js/dot3q.js` đã khác trước lượt này và được giữ nguyên.

Kiểm chức năng bổ sung qua register thật: cả 54 ID được chiếu giữ capability tại năm mốc 2/6,25/10/15,25/23,5 giờ phố, **270 kiểm tra, 0 unsupported** (`all_canonical_capabilities.json`). Các test server G18 hiện có đạt cả 9 ca; world legacy D3-10/D3-12/D3-25 và tour 18 cảnh cũng đạt trong lượt chọn lọc.

## Kiểm kê anchor và giới hạn thời tiết

Lệnh tái lập dữ liệu chỉ đọc:

```sh
timeout 60s node tests/v2/fixtures/nx42/reachability.mjs > /work/evidence/nxia/reachability.json
```

Có **54 NPC canonical**, **237 block thức**, tất cả anchor dry/wet của các block này đều qua `inPlayDisc && landOk`. Không NPC nào thiếu block thức đi được. Đây là kiểm tra anchor, không chứng minh mọi điểm dọc tuyến hoặc thời gian người chơi có thể đến được. JSON giữ ID quest, activity, anchorId, tọa độ và kết quả từng predicate cho từng block.

Server `server/src/game/worldclock.js` hiện cố định intensity=0; client online `js/npc80/schedule.js` chọn wet khi `weather.current.precipitation>.15`. **Có thể bị server từ chối ngay tại tâm anchor wet**: 41 block thức của 18 NPC có hai tâm dry/wet lệch hơn 4 m (20 cặp tọa độ khác nhau). Tại giữa mỗi block, lịch wet/dry thật lệch hơn 4 m ở 35 trường hợp, cùng 18 ID. Trong 35 vị trí lịch đó, 29 đã đứng đúng anchor wet; 6 còn đang di chuyển. JSON phân biệt anchor với vị trí nội suy trên đường; không dùng việc đứng trước ở đích trong lúc NPC đang đi làm bằng chứng lệch thời tiết. Người đứng lệch tâm còn có thể vượt bán kính server ngay cả khi hai tâm cách dưới 4 m. Đây là giới hạn nguồn thời tiết hiện có; lượt này giữ nguyên cả hai nguồn và không di chuyển anchor để che lệch.

Các bảng bên dưới liệt kê toàn bộ block thức đi được và các cặp anchor lệch trên 4 m.

| NPC canonical | Block thức dry (index: giờ phố) | Block thức wet (index: giờ phố) |
|---|---|---|
| `npc.n05_co_ba` | 1:4–5; 2:5–14; 3:14–15; 4:15–17; 5:17–21 | 1:4–5; 2:5–14; 3:14–15; 4:15–17; 5:17–21 |
| `npc.n10_bac_tu` | 1:5–6; 2:6–20; 3:20–21; 4:21–24 | 1:5–6; 2:6–20; 3:20–21; 4:21–24 |
| `npc.n13_anh_quang` | 1:6–7; 2:7–18; 3:18–19; 4:19–20; 5:20–23 | 1:6–7; 2:7–18; 3:18–19; 4:19–20; 5:20–23 |
| `npc.n15_ong_son` | 1:7–8; 2:8–19; 3:19–20; 4:20–23 | 1:7–8; 2:8–19; 3:19–20; 4:20–23 |
| `npc.n16_hieu` | 1:6–7; 2:7–22; 3:22–23; 4:23–24 | 1:6–7; 2:7–22; 3:22–23; 4:23–24 |
| `npc.n17_chi_lan` | 1:7–8; 2:8–20; 3:20–21; 4:21–24 | 1:7–8; 2:8–20; 3:20–21; 4:21–24 |
| `npc.n18_chu_tam` | 1:4–5; 2:5–22; 3:22–23; 4:23–24 | 1:4–5; 2:5–22; 3:22–23; 4:23–24 |
| `npc.n19_vy` | 1:6–7; 2:7–19; 3:19–20; 4:20–23 | 1:6–7; 2:7–19; 3:19–20; 4:20–23 |
| `npc.n20_ba_quynh` | 1:7–8; 2:8–20; 3:20–21; 4:21–24 | 1:7–8; 2:8–20; 3:20–21; 4:21–24 |
| `npc.n24_co_ngan` | 1:4–14; 2:14–15; 3:15–18; 4:18–21 | 1:4–14; 2:14–15; 3:15–18; 4:18–21 |
| `npc.n25_bao` | 1:4–12; 2:12–13; 4:17–19; 5:19–22; 6:22–24 | 1:4–12; 2:12–13; 4:17–19; 5:19–22; 6:22–24 |
| `npc.n26_di_hanh` | 1:5–18; 2:18–19; 3:19–22 | 1:5–18; 2:18–19; 3:19–22 |
| `npc.n27_chu_dung` | 1:6–20; 2:20–21; 3:21–23 | 1:6–20; 2:20–21; 3:21–23 |
| `npc.n29_ong_mui` | 1:7–11; 2:11–12; 3:12–15; 4:15–19; 5:19–22 | 1:7–11; 2:11–12; 3:12–15; 4:15–19; 5:19–22 |
| `npc.n30_thu` | 1:7–14; 2:14–15; 3:15–20; 4:20–22 | 1:7–14; 2:14–15; 3:15–20; 4:20–22 |
| `npc.n31_bac_hai` | 1:5–20; 2:20–21; 3:21–22 | 1:5–20; 2:20–21; 3:21–22 |
| `npc.n32_anh_cuong` | 1:6–18; 2:18–19; 3:19–23 | 1:6–18; 2:18–19; 3:19–23 |
| `npc.n33_co_hoa` | 1:6–16; 2:16–17; 3:17–23 | 1:6–16; 2:16–17; 3:17–23 |
| `npc.n35_ba_lieu` | 1:5–14; 2:14–15; 3:15–20 | 1:5–14; 2:14–15; 3:15–20 |
| `npc.n36_chu_phong` | 1:7–17; 2:17–18; 3:18–23 | 1:7–17; 2:17–18; 3:18–23 |
| `npc.n37_ong_khai` | 1:6–18; 2:18–19; 3:19–23 | 1:6–18; 2:18–19; 3:19–23 |
| `npc.n38_ngoc` | 1:7–14; 2:14–15; 3:15–20; 4:20–23 | 1:7–14; 2:14–15; 3:15–20; 4:20–23 |
| `npc.n39_chu_tho` | 1:5–14; 2:14–15; 3:15–21 | 1:5–14; 2:14–15; 3:15–21 |
| `npc.n40_ba_nam` | 1:6–17; 2:17–18; 3:18–23 | 1:6–17; 2:17–18; 3:18–23 |
| `npc.n45_anh_dat` | 0:0–6; 1:6–7; 3:14–15; 4:15–17; 5:17–18; 6:18–24 | 0:0–6; 1:6–7; 3:14–15; 4:15–17; 5:17–18; 6:18–24 |
| `npc.n46_chi_hue` | 1:6–7; 2:7–8; 3:8–16; 4:16–17; 5:17–22 | 1:6–7; 2:7–8; 3:8–16; 4:16–17; 5:17–22 |
| `npc.n47_kien` | 1:7–8; 2:8–15; 3:15–16; 4:16–22; 5:22–23 | 1:7–8; 2:8–15; 3:15–16; 4:16–22; 5:22–23 |
| `npc.n48_co_oanh` | 1:4–5; 2:5–11; 3:11–12; 4:12–13; 5:13–18 | 1:4–5; 2:5–11; 3:11–12; 4:12–13; 5:13–18 |
| `npc.n49_ong_luan` | 1:6–7; 2:7–18; 3:18–19; 4:19–21 | 1:6–7; 2:7–18; 3:18–19; 4:19–21 |
| `npc.n50_xuan` | 1:5–6; 2:6–10; 3:10–11; 4:11–15; 5:15–16; 6:16–20; 7:20–21 | 1:5–6; 2:6–10; 3:10–11; 4:11–15; 5:15–16; 6:16–20; 7:20–21 |
| `npc.n53_anh_manh` | 1:5–6; 2:6–22; 3:22–23; 4:23–24 | 1:5–6; 2:6–22; 3:22–23; 4:23–24 |
| `npc.n54_chi_trang` | 1:5–6; 2:6–14; 3:14–15; 4:15–16; 5:16–21 | 1:5–6; 2:6–14; 3:14–15; 4:15–16; 5:16–21 |
| `npc.n55_anh_vinh` | 1:6–7; 2:7–17; 3:17–18; 4:18–20 | 1:6–7; 2:7–17; 3:17–18; 4:18–20 |
| `npc.n56_chi_duyen` | 1:4–5; 2:5–21; 3:21–22 | 1:4–5; 2:5–21; 3:21–22 |
| `npc.n58_co_bich` | 1:5–6; 2:6–22; 3:22–23; 4:23–24 | 1:5–6; 2:6–22; 3:22–23; 4:23–24 |
| `npc.n59_ong_long` | 1:4–5; 2:5–9; 3:9–10; 4:10–15; 5:15–16; 6:16–19; 7:19–20 | 1:4–5; 2:5–9; 3:9–10; 4:10–15; 5:15–16; 6:16–19; 7:19–20 |
| `npc.n60_sang` | 0:0–6; 1:6–7; 3:14–15; 4:15–20; 5:20–21; 6:21–22; 7:22–24 | 0:0–6; 1:6–7; 3:14–15; 4:15–20; 5:20–21; 6:21–22; 7:22–24 |
| `npc.n61_co_kim` | 1:6–7; 2:7–9; 3:9–21; 4:21–22 | 1:6–7; 2:7–9; 3:9–21; 4:21–22 |
| `npc.n62_ong_nam_dinh` | 1:5–6; 2:6–18; 3:18–20 | 1:5–6; 2:6–18; 3:18–20 |
| `npc.n63_ha` | 1:6–7; 2:7–8; 3:8–18; 4:18–20 | 1:6–7; 2:7–8; 3:8–18; 4:18–20 |
| `npc.n64_bac_bang` | 1:5–6; 2:6–22 | 1:5–6; 2:6–22 |
| `npc.n66_anh_quoc` | 1:6–7; 2:7–19; 3:19–20 | 1:6–7; 2:7–19; 3:19–20 |
| `npc.n67_chi_tra` | 1:5–6; 2:6–7; 3:7–12; 4:12–13; 5:13–16; 6:16–17; 7:17–21 | 1:5–6; 2:6–7; 3:7–12; 4:12–13; 5:13–16; 6:16–17; 7:17–21 |
| `npc.n68_hung` | 1:7–8; 2:8–12; 3:12–13; 4:13–14; 5:14–15; 6:15–22 | 1:7–8; 2:8–12; 3:12–13; 4:13–14; 5:14–15; 6:15–22 |
| `npc.n69_ba_sen` | 1:3–4; 2:4–9; 3:9–11; 4:11–12; 6:14–20 | 1:3–4; 2:4–9; 3:9–11; 4:11–12; 6:14–20 |
| `npc.n70_cu_thinh` | 1:4–5; 2:5–7; 3:7–11; 4:11–12; 5:12–14; 6:14–16; 7:16–18; 8:18–20 | 1:4–5; 2:5–7; 3:7–11; 4:11–12; 5:12–14; 6:14–16; 7:16–18; 8:18–20 |
| `npc.n71_chi_phuong` | 1:6–8; 2:8–9; 3:9–10; 4:10–14; 5:14–16; 6:16–17; 7:17–21 | 1:6–8; 2:8–9; 3:9–10; 4:10–14; 5:14–16; 6:16–17; 7:17–21 |
| `npc.n73_ong_trung` | 1:6–7; 2:7–20; 3:20–21 | 1:6–7; 2:7–20; 3:20–21 |
| `npc.n74_hau` | 1:6–7; 2:7–19; 3:19–21 | 1:6–7; 2:7–19; 3:19–21 |
| `npc.n75_co_dao` | 1:3–4; 2:4–9; 3:9–11; 4:11–12; 6:14–20 | 1:3–4; 2:4–9; 3:9–11; 4:11–12; 6:14–20 |
| `npc.n76_khang` | 1:4–5; 2:5–8; 3:8–12; 4:12–13; 5:13–16; 6:16–17; 7:17–20; 8:20–22 | 1:4–5; 2:5–8; 3:8–12; 4:12–13; 5:13–16; 6:16–17; 7:17–20; 8:20–22 |
| `npc.n77_chi_loan` | 1:7–8; 2:8–9; 3:9–21 | 1:7–8; 2:8–9; 3:9–21 |
| `npc.n79_ong_bon` | 1:5–6; 2:6–10; 3:10–12; 4:12–13; 5:13–15; 6:15–18; 7:18–20 | 1:5–6; 2:6–10; 3:10–12; 4:12–13; 5:13–15; 6:15–18; 7:18–20 |
| `npc.n80_khoa` | 1:6–7; 2:7–15; 3:15–23 | 1:6–7; 2:7–15; 3:15–23 |

Index là `record.schedule` sau chuyển đổi, bắt đầu từ 0; mọi dòng trên đạt cả hai predicate. Không có NONE/FLAG.

| NPC canonical / block | Dry (x,z) m | Wet (x,z) m | Cách nhau m |
|---|---|---|---:|
| `npc.n05_co_ba` / 1,2 | (-45.5166,8.0001) | (-49.7785,3.7293) | 6.034 |
| `npc.n19_vy` / 1,2 | (66.3712,-496.887) | (65.4701,-489.104) | 7.835 |
| `npc.n24_co_ngan` / 2,4 | (-1077.43,195.066) | (-1076.69,200.329) | 5.314 |
| `npc.n24_co_ngan` / 3 | (-1138.08,133.375) | (-1128.23,126.632) | 11.940 |
| `npc.n25_bao` / 5 | (-1146.69,276.141) | (-1140.76,276.262) | 5.928 |
| `npc.n26_di_hanh` / 2,3 | (-1077.43,195.066) | (-1076.69,200.329) | 5.314 |
| `npc.n29_ong_mui` / 1,4 | (-1025.92,272.696) | (-1018.08,271.12) | 7.997 |
| `npc.n29_ong_mui` / 2,3,5 | (-909.599,242.466) | (-912.231,249.85) | 7.839 |
| `npc.n32_anh_cuong` / 1 | (-1120.79,-1081.32) | (-1122.31,-1075.55) | 5.965 |
| `npc.n33_co_hoa` / 2,3 | (-1110.15,-1121.7) | (-1112.18,-1114.01) | 7.954 |
| `npc.n36_chu_phong` / 2,3 | (-1110.66,-1119.78) | (-1112.18,-1114.01) | 5.965 |
| `npc.n37_ong_khai` / 2,3 | (-1118.76,-1089.01) | (-1117.24,-1094.78) | 5.965 |
| `npc.n40_ba_nam` / 1 | (-1109.14,-1125.55) | (-1112.18,-1114.01) | 11.930 |
| `npc.n47_kien` / 3,4 | (460.29,-190.346) | (469.164,-198.287) | 11.908 |
| `npc.n50_xuan` / 1,2,5,6 | (568.055,132.232) | (563.766,131.487) | 4.353 |
| `npc.n63_ha` / 2,3 | (-606.076,1078.7) | (-617.65,1080.87) | 11.775 |
| `npc.n64_bac_bang` / 2 | (-608.005,1079.06) | (-617.65,1080.87) | 9.813 |
| `npc.n67_chi_tra` / 2,6,7 | (-611.863,1079.78) | (-617.65,1080.87) | 5.888 |
| `npc.n71_chi_phuong` / 3,4,6,7 | (1039.2,1103.48) | (1034.76,1104.33) | 4.520 |
| `npc.n77_chi_loan` / 2,3 | (1044.98,1102.96) | (1034.76,1104.33) | 10.313 |

## Giới hạn catalog khi ngủ

Engine hiện lọc truyện phụ chưa nhận theo khoảng cách tối đa 50 m tới giver. Giver canonical đang ngủ trả điểm hẹn null, khoảng cách trở thành Infinity, nên truyện phụ đó bị ẩn khỏi catalog dù `supportsQuest` vẫn true. Truyện main và tiến độ active/done theo quy tắc cũ. Hồi quy engine thật xác nhận phiên bản catalog không đổi khi NPC ngủ/thức; hành vi lọc này được báo cáo theo phạm vi, không sửa engine.

## Bằng chứng, diff và ghi chú KNOWLEDGE chờ nối

Tất cả log và số liệu tại `/work/evidence/nxia/`; `tools/diag.mjs` N/A theo đề vì không đổi render/hình học, world adapter được kiểm chức năng. Không suy FPS/GPU từ hộp CPU. Không chạy whole suite, npm install/test, tải gói, push, deploy hay giải nén tar.

Diff cuối gồm **7 tệp, 912 dòng thêm, 37 dòng bớt**, đúng allowlist; `diff_stat.txt`, `diff_check.txt` và `contracts_scope_brand.json` là bằng chứng máy. Ba tệp sản phẩm là resolver mới, world adapter và story view; còn lại là hồi quy, hai fixture NX42 và báo cáo. Các Activities tab, Board API v1 và phân chia fishing/kite hold ở ngoài diff.

Sau commit cuối, chạy công cụ nghiệm thu của primer với test bật và không bỏ so sánh BASE:

```sh
node /work/attach/primer/accept_check.mjs --tag NXIa --spec /in/task.md --report docs/NX42_REPORT.md --tests-timeout-sec 7200 --out /work/evidence/nxia/accept_check.json
```

`accept_check.json`/`accept_check.txt` giữ kết quả công cụ sau commit; `self_review.md` được ghi cuối cùng sau khi đọc lại toàn bộ nghiệm thu, ánh xạ từng mục PASS/FAIL tới lệnh và log. Không dùng `--no-tests`, không sửa selector hoặc kiểm nghiệm thu.

Lượt trên hoàn tất lúc **19:58 UTC**, thoát **1**, không timeout. Dòng literal trong kết quả nghiệm thu:

```text
TEST_SELECT pass=2539 fail=21 files=308 ms=4501842 skip=36
ACCEPT_SUMMARY ok=0 status=GO fails=tests_failed
```

Công cụ xác nhận 8 tệp hỏng cả BASE; tệp thứ chín `server/test/world_v2_http.test.js` được phân loại mới vì chạy lại ở BASE đạt. Assertion vẫn là `actual:2, expected:1`; số test/count giống lượt bổ sung. Cả bốn Provides kiểm được đều đạt, không todo/skip mới, không thay đổi chưa commit, evidence không rỗng. Cảnh báo Provides thứ năm là câu văn “Test exports/both modes/npcTargets/registration.”, đã kiểm chức năng bằng hồi quy mới. Không chạy lại toàn bộ lượt chọn lọc để tìm thời điểm xanh và không đổi clock để làm lượt nghiệm thu đạt. Giữ kết quả trượt nguyên vẹn; báo cáo chuyển PARTIAL. Lượt kiểm báo cáo sau commit cuối lưu riêng ở `accept_check_partial.json`/`.txt`; trạng thái PARTIAL khiến chính công cụ bỏ nhánh test, kết quả đó chỉ xác nhận bàn giao PARTIAL hợp lệ, không phải nghiệm thu test xanh.

Ghi chú có thể nối vào KNOWLEDGE (tệp gốc chỉ đọc):

- NXIa/NX42: quest3 canonical NPC80 dùng record `fromInterim` và lịch G12; snapshot client chỉ có cặp records/states, không có anchors/paths. Quan hệ có thể unavailable trong khi vị trí ready.
- Chiếu giờ thức lên `quest3Content.npcs.npcs` trước api/quest3 reload; thêm point vào world riêng không đủ vì engine còn kiểm catalog NPC và giờ. Giữ identity legacy khi chuyển nội dung.
- `supportsQuest` là khả năng graph/nguồn/clock, không phải điểm hẹn hiện thời. Canonical start dùng session ID kiểm STATE freshness/pending vì không gọi perform. Dwell chỉ lấy accepted STATE, không lấy UI.
- Carry nguồn canonical là vị trí kể cả ngủ; đích và presence vẫn đòi talkable. Hằng 17,6 m/s và dwell 1 giây giữ nguyên.
- Catalog proximity còn ẩn side giver canonical khi ngủ. Server fixed-clear và client precipitation có thể chọn anchor khác hơn 4 m; cần chủ nguồn thời tiết đồng bộ tiếp, không dịch NPC hoặc nới bán kính để che lỗi.

STATUS: PARTIAL: da noi diem hen NPC80 va dat 17/17 hoi quy; con gate G15b phu thuoc thoi diem bi accept_check phan loai loi moi
