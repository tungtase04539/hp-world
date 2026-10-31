# J12a — Câu cá trong thế giới Hải Phòng

## Phạm vi và mốc gốc

Lượt hộp bắt đầu 31/10/2026. Kho được cấp có commit gốc `451af58d47990f70d70f03203dc1d85a454b7e93`; không có object `3df64070`. Mọi đối chiếu trước/sau và phạm vi dòng dùng gốc thực tế này; không giả định đã kiểm được cây Git không tồn tại trong hộp.

Đã thay câu cá trong bảng bằng phiên đứng trên bờ thật: cần tre gắn nhân vật N1, hai tay IK, dây/phao trên nước, cá cắn theo đồng hồ authority, giật/giữ/nhả để kéo và nhận cá qua command LIFE2. Điện thoại là danh bạ; overlay câu cá chỉ còn mua đồ, túi cá, bán cá và chỉ đường. Check-in giữ nguyên; diều cũ giữ nguyên khi chưa đăng ký provider J12b.

Các nhóm tệp thay đổi:

- Sinh dữ liệu: `tools/gen_fish_spots.mjs`, `tools/data/fish_spots_exclude.json`, `js/shared/fish_spots.js`, `js/shared/life2.js`.
- Phiên và hình ảnh: `js/hobby/fish_state.js`, `fish_sim.js`, `fish_mesh.js`, `fish_world.js`, `css/ui3/hobby-world.css`, bốn tranh cá và ba SVG từ gói thiết kế trong `assets/uikit/activities/` cùng `PROVENANCE.md`.
- Tích hợp: `js/life2.js`, API hold trong `js/n1_character.js` / `js/character.js`, nhãn tab và thứ tự registry trong `js/phone/activities.js`.
- Server: `server/src/game/life2.js`, `server/test/life2.test.js`, `server/test/life2_spots.test.js`.
- Kiểm thử: `tests/j12a_*.test.mjs`; chỉ đổi kỳ vọng gameplay câu cá đã bỏ trong life2/discover/act_style_b_hobby/act_compact. Ghi chú trong `KNOWLEDGE.md` §10 và báo cáo này.

Hai ngoại lệ allowlist do chỉ dẫn mới nhất của chủ dự án: chép artwork bắt buộc dưới `assets/uikit/activities/`, và đổi nhãn tab thành **Câu cá & diều** trong `js/phone/activities.js`. Không thêm Bàn cờ; registry vẫn nhận section tiếp theo. Không sửa J12b, main/world/terrain/mapdata/trees/net, CSS của J11, cấu hình bảo vệ hoặc GLB. Không push/deploy.

## Điểm câu và bằng chứng bờ

Generator chỉ đọc dữ liệu đã commit. Lấy mẫu mép 4 m; đi theo gradient waterSD tới bờ khô cao ≥1 m, waterSD 0,8–5 m. Tránh footprint/LM ≥4 m tại chỗ đứng, khoảng hở 2,5 m suốt đoạn vung cần −3→+4 m; tránh lòng đường và cầu ≥15 m. Chọn đoạn thả dài nhất trong 16→8 m, thử mỗi 0,1 m sau làm tròn tọa độ; đầu phao waterSD≤−3, không cắt đất trở lại. Giãn điểm ≥20 m, tối đa 25/thủy vực. Test tính lại theo địa hình hiện tại để phát hiện thay đổi của J4.

| Thủy vực | core | cityx | far |
|---|---:|---:|---:|
| Sông Tam Bạc | 25 | 0 | 0 |
| Sông Cấm | 25 | 0 | 0 |
| Sông Đào Hạ Lý | 25 | 0 | 0 |
| Hồ Tam Bạc | 25 | 0 | 0 |
| Hồ Sen | 11 | 0 | 0 |
| Hồ Bán Nguyệt | 4 | 0 | 0 |
| Hồ Tiên Nga | 10 | 5 | 0 |
| Kênh | 4 | 8 | 0 |
| Sông Lạch Tray | 0 | 0 | 1 |
| **Tổng** | **129** | **13** | **1** |

Đồ Sơn = **0**: có vùng cấu hình dành sẵn nhưng dữ liệu nước và vùng đi được hiện tại chưa cung cấp bờ đủ điều kiện tại đó. Sáu ID cũ luôn đứng đầu theo thứ tự cũ; năm điểm đầu được snap tới bờ hợp lệ trong 40 m. `lach_tray_ke_1` giữ ở `far`, không hiện/không bắt đầu câu trên client; server vẫn nhận ID cũ. Cityx chỉ hiện khi `game.world.cityx` đã nạp.

Có **381 đĩa loại trừ duy nhất**, sinh từ kiểm tra cây sống và lớp ground_local chắn điểm thả. Tọa độ/lý do thô nằm trong `exclusions.json`, `exclusions-summary.json`, các `banks-pass*.json` bên ngoài repo; input tái sinh là JSON trong tools/data. Quét ứng viên trước chọn 25 suất giúp tránh cây mà vẫn phân bố điểm quanh bờ.

Lượt cuối `banks-final.json`: **129/129 core, 0 lỗi** về lệch đứng >0,5 m, trunkNear(stand,2.5), hoặc tia xuống điểm thả không chạm nước đầu tiên. Không bỏ qua thuyền, cầu, sàn hay ground_local. Tia bỏ riêng phần `horizon_ground` bị shader discard trong lõi; tia từ camera bỏ `sky_dome` vì vertex shader đặt nó ở vô cực. Log vẫn giữ tên hit thô để thấy rõ khác biệt giữa ray hình học và hình thực sự vẽ. Hai lần sinh có SHA256 trùng (`spots-sha-first.txt`, `spots-sha-second.txt`); bỏ đĩa trùng không thay output.

SHA256 dữ liệu cuối: `511934f289b23c8bac09d333caba2776f09cd7318f0ee18d04db3e0b601734e5`.

## API tay và J12b

`setHold({right,left,bend?,grip})`, `setHold(null)`, `palmWorld('L'|'R',out)` có trên N1 và rig thủ tục. Không dùng prop roleplay nên không ép N1 về rig thủ tục. Riding luôn ưu tiên. Solver hai xương dùng chung với poseRider; null trả clip/morph, các vector và đích tay tái sử dụng. Đối chiếu thêm với bản gốc trên N1 lite:160 ca cưỡi,5600 thành phần vị trí/quaternion trùng bit (`ride-comparison.json`). Hệ tọa độ group: +Z trước, +X tay trái N1.

Đích hold được hiểu là **điểm nắm lòng bàn tay** để đạt phép kiểm palm≤3 cm và đặt tay đúng thân cần; solver tự bù offset FIX-RIDE 6,5 cm dọc/2,5 cm cao để ra cổ tay. Đây là cách giải quyết chỗ mô tả gọi đích là “wrist” nhưng acceptance lại đo palm ngay tại đích. J12b nên dùng điểm tiếp xúc dây. Đường cần 70°→110°→20° có thành phần ngang để cả hai tay với tới; nam/nữ N1 lite có sai số lớn nhất **0,01031214 m** trên toàn đường thả. Full N1 không có trong hộp; ghi rõ test skip. Fixride gốc không sửa.

`game.life2` giữ stamps, thêm count, progress, recordProgress và useKite. Progress chỉ ghi dưới `hp3d.life2.solo.v1.progress[kind]`, kể cả online, không gửi server. Provider diều nhận directory/open/nearbyKites, offline nhận []; legacy interaction/paint/lease bị tắt. Chuyển check-in hoặc unmount gọi stop với lý do đã quy định; bắt đầu câu cá dừng provider đang hoạt động. Không provider thì các kiểm thử diều cũ vẫn đi đúng nhánh cũ.

## Trạng thái, authority và cleanup

```text
idle → ready → casting [release 0,55 s: cast đúng một lần]
                     → floating → nibble ×2 → bite
                                               ↓ giật
                    ready ← result ← reeling ← hooked
                                      ↕ giữ / nhả ≥0,15 s khi cá chạy
                 [progress=1: reel đúng một lần]
cast lỗi → returning 0,6 s → ready
expired + tap → reel ngay → kết quả authority
clock chưa sync → unsynced (đóng băng tiến trình)
```

Phát bóng bay 0,9 s; nibbles theo biteAt−1,2/−0,6 s. Giữ đủ 1,2 s, 1–2 lần chạy lấy seed cast_at. Client không tự quyết cá thoát; response caught/không caught quyết định kho cá, tiền và hook resident/talent như trước. Bait chỉ có món cũ, không đổi giá/kinh tế.

`biteDelayMs = clamp(round(uniform[4000,10000] × giờ × thủy vực),3000,15000)` ms. Giờ dùng cửa sổ nửa mở: [05,07), [17,19) ×0,7; [11,14) ×1,25; [20,24) hoặc [00,04) ×0,9; còn lại ×1. Hồ ×0,85, sông ×1, kênh ×1,1; mồi cũ ×1. Expiry vẫn bite+2800 ms hoặc talent hook hiện có. Tỷ trọng đối/rô phi/chép/bống: sông 35/20/15/30; hồ 10/40/35/15; kênh 15/35/20/30. Solo và server dùng chung hàm.

Một đường kết thúc cho W/joystick >0,5 trong 250 ms, nút đóng, Esc, mount, phone, overlay, photo, interior/home, relocation>1,5 m, pagehide và destroy. Nhả pose/hold/HUD ngay; cất cần 0,4 s và bỏ scene objects, tái dùng geometry; khôi phục camera. Timer 400 ms bảo đảm gỡ cần cả khi frame ngoài trời dừng trong interior/home; start lại/destroy hủy timer cũ. Mở khay điện thoại Nửa cũng thu cần qua hp3d:phone-open dù cờ phoneOpen vẫn false. Easing camera nhường ngay cho drag và wheel/pinch. Không gửi cancel hay reel khi cleanup. Start từ khoảng cách ≤3 m snap vào stand trước kiểm relocation; thiếu đồ chỉ hiện đường tới Chợ Sắt, không pose.

`nearbyCasts` chỉ chứa `{spot_id,bite_at,expires_at}`, tối đa20 của người khác trong220 m. Client vẽ tối đa2/4/6/8 theo tier bằng hai InstancedMesh và một LineSegments. Không dùng appearance prop byte. Để giữ ràng buộc không tải/khởi tạo fishing trước phiên đầu, cần của người khác chỉ bắt đầu được vẽ sau phiên câu đầu tiên của người xem; các lần poll sau vẫn cập nhật dù đã thu cần. Chưa có tay remote bám cần; cần remote neo tại stand, movement sync vẫn giữ avatar thật.

## Ngân sách và kiểm thử

Số renderer là trung vị3 cặp vẽ ẩn/hiện tại cùng camera và đồng hồ dừng; chỉ đếm draw calls/tam giác, không suy ra FPS hoặc thời gian khung từ SwiftShader.

| TIER | Phiên riêng khi phao nổi: calls / triangles | Khi nhận cá (Node): calls / triangles | Từ xa: số cần / calls / triangles | Giới hạn riêng |
|---|---:|---:|---:|---:|
| 0 | 4 / 248 | 3 / 328 | 2 / 3 / 304 | ≤4 / ≤600 |
| 1 (Node) | 5 / 248 | 3 / 280 | 4 / 3 / 608 | — |
| 2 (Node) | 5 / 352 | 3 / 376 | 6 / 3 / 1608 | — |
| 3 | 5 / 352 | 3 / 376 | 8 / 3 / 2144 | ≤6 / ≤2000 |

Bằng chứng `budget-0.json`, `budget-3.json` giữ từng mẫu, TIER và chuỗi GPU. Hộp chỉ có assets_lite; ép qaTier=3 làm base yêu cầu một số URL assets/. Máy chủ QA ánh xạ đúng các tệp đã được cung cấp trong assets_lite cho những URL thiếu, ghi từng ánh xạ trong fixtures; không sửa hay chép asset vào patch. Vì vậy đây là kiểm ngân sách câu cá tại TIER3 trên nền asset lite, không phải xác nhận chất lượng asset full. Quét cây tại TIER3 vẫn có129 điểm core,0 thân cây chắn.

Bộ J12a có24 ca:23 đạt,1 skip GLB full; gồm terrain/footprint/bridge/road, geometry, state machine/authority, vòng đời adapter, provider J12b và IK trên N1 lite. Allocation guard chạy10000 bước có cast thật sau80000 bước warm-up: heap giảm4400 byte sau GC, dưới64 KiB (`allocation.json`); source guard quét các hàm @frame.

| Lệnh | Kết quả cuối | Bằng chứng |
|---|---|---|
| Focused: J12a + life2/discover/act_style_b_hobby/act_compact | 48 ca;46 đạt,1 lỗi base,1 skip | final-focused.log / .summary.json |
| Fixride không sửa | 3 ca;1 đạt,2 skip asset thiếu | final-fixride.log |
| Toàn bộ tests/*.test.mjs, register.mjs, concurrency1 | 766 ca;748 đạt,15 lỗi base,3 skip | final-all.log / .summary.json |
| node tools/waterbfs.mjs | Đạt | waterbfs.log, water_debug.png |
| Parse server và6 file test được yêu cầu | 7/7 đạt | server-parse-checks.json |

Bản gốc thực tế:742 tests,725 pass,15 fail,2 skip (`base-verified-tests.log`). Đối chiếu danh tính từng lỗi theo file+tên test, không theo số dòng: không có lỗi mới. Kiểm thử code chạy trên commitc139636; sau đó chỉ chỉnh CSS đặt thẻ nhận cá ngoài grid để giữ nút kéo cố định, được kiểm vị trí trực tiếp trong browser; test-comparison-final.json ghi danh tính lỗi, HEAD và SHA256 các log. Các log pre-freeze giữ lần chạy trước để có dấu vết, không dùng làm kết quả cuối.

Các lỗi của base được ghi đủ tên trong `base-verified-tests.summary.json`; đối chiếu theo (file, tên test), không theo số dòng đã dịch chuyển:

| File | Số lỗi | Lý do trên base |
|---|---:|---|
| act_compact | 1 | Thiếu object lịch sử74050a34 |
| audio_review, npc_talk_runtime | 2 | DOM fixture thiếu dots.append |
| en_polish | 1 | Kỳ vọng copy EN của app nhiệm vụ không còn khớp |
| ld_invite | 3 | Đường ảnh hero-, regex PUBLIC_SOLO cũ, thiếu object4c29ddead… |
| ld_queue_frontage, ld_queue_server | 2 | Thiếu package ws |
| preship_fixset | 3 | Thiếu PGlite và hai kỳ vọng exit code của wrapper rollback |
| tour_overlay_policy | 1 | Cứng đường Chrome Windows không tồn tại trong hộp |
| ui3_brand | 1 | Thiếu sharp |
| wave7_atlas | 1 | Canvas fixture getImageData trả undefined tại facade_atlas.js:419 |

Server chưa chạy vì hộp không có PGlite/node_modules. Đã bổ sung privacy/cap/range nearbyCasts, sáu legacy IDs kể cả far, bounds bite≥3000, expiry/idempotency và fish weights. `node --check` đạt cho life2*.test.js, talent_b_life2, talent_core_hooks, sec_audit. **Run by Claude on the host:** các file này với PGlite thật. Lệnh từ gốc repo: `node --test server/test/life2*.test.js server/test/talent_b_life2.test.js server/test/talent_core_hooks.test.js server/test/sec_audit.test.js`. Diff server được kiểm chỉ chạm vùng dòng gốc2,13–18,41–59 (`server-diff-scope.json`).

Browser chốt ngày31/10: `browser-verdict.json` đạt cả11 nhóm kiểm. Tám lượt tại Tam Bạc/Hồ Sen đều vào bằng E hoặc nút cảm ứng, thả/giật/giữ/nhả và nhận cá qua command solo. Phao ở trong viewport, tia camera bắt phao thật trước vật thể hữu hình khác; cả floating/bite/reeling không mở overlay/dialog/phone. Diện tích HUD: phone **8,5065%**, PC **4,2396%**. Trên phone, nút kéo giữ nguyên tọa độ khi hiện thẻ cá; có coach marker. Hai tệp world/CSS không được request trước phiên đầu. Không pageerror, console.error, request thất bại hoặc HTTP lỗi cùng origin trong các lượt cuối.

Cleanup browser đạt khi giữ W0,5 s, lên xe đạp thật, mở điện thoại, teleport; cần/root/HUD đều được gỡ. Khay điện thoại Nửa cũng thu cần dù phoneOpen=false. Bán một cá ở chợ giảm túi4→3, tăng tiền40000→41800 và doanh thu ngày0→1800. Danh bạ ngày/đêm có3 điểm gần,129 điểm trong disclosure, tiến độ nhìn thấy và không tràn ngang; commerce chỉ còn đồ/túi. Chỉ số chi tiết và đầu vào QA có trong `pc-assertions.json`, `phone-assertions.json`, `final-pc.json`, `final-phone.json`, `cleanup-browser.json`, `directory-browser.json`.

## Hình ảnh, thiết kế và khoảng trống

TIER0–1 có quầng quang học nhẹ quanh đốm phao đêm (bán kính7 cm,12 tam giác, alpha .28→0), gộp material nên không tăng draw calls; thân6 cm/antenna12 cm không đổi. TIER≥2 dùng đốm HDR và bloom. VFX gợn/quầng không nhận raycast như mặt rắn; phép kiểm vẫn bắt thân/antenna thật.

Nguồn duy nhất cho tranh cá/icon: **Claude Design, Phố Cảng, self-made**, gói đính kèm activities3d. Dùng P5/P6a/P7 và token Phượng Hạ/Cảng Đêm, font đã đóng gói, không font mạng, không emoji, không SVG text. Cần, phao, vảy cá và gợn tự dựng/canvas; không ảnh thật/nhãn hàng.

Ảnh gameplay dùng Chromium CPU/SwiftShader, qaTier=0, đồng hồ QA có điều khiển để kiểm đúng trạng thái: PC1280×720/DPR1 và phone390×844/DPR3; renderer của TIER0 vẫn dùng pixelRatio1 theo base. Không coi đây là kiểm ngoại hình asset full trên GPU. Lượt chốt đặt nhạc nền=0 bằng preference có sẵn để clock QA không hủy stream nhạc đang tải; SFX câu cá/ambience vẫn bật, không bỏ qua lỗi request. Ảnh danh bạ đối chiếu trước/sau dùng nấc Nửa giống base; ảnh đối chiếu P7 chọn nút Đầy có sẵn để thấy nhiều nội dung ở cùng viewport.

Tám ảnh yêu cầu, trong `/work/evidence/j12a/`:

| Chỗ / giờ | Điện thoại | PC |
|---|---|---|
| Tam Bạc ngày | fish-tam-bac-day-phone.png | fish-tam-bac-day-pc.png |
| Tam Bạc đêm | fish-tam-bac-night-phone.png | fish-tam-bac-night-pc.png |
| Hồ Sen ngày | fish-ho-sen-day-phone.png | fish-ho-sen-day-pc.png |
| Hồ Sen đêm | fish-ho-sen-night-phone.png | fish-ho-sen-night-pc.png |

Ảnh bổ sung: `fish-bite-phone.png`, `fish-catch-phone.png`, `fish-reward-day-phone.png`, `fish-reeling-day-phone.png`, `fish-cast-pc.png`, `fish-commerce-market-phone.png`, cùng directory/commerce ngày/đêm và directory ở khay Đầy. Có **38 PNG ghép đối chiếu** dưới `/work/evidence/quality/`: reference P5/P6a/P7 và trước/sau cho gameplay, vung cần, kéo, cá cắn, nhận cá, danh bạ, commerce; thêm vòng sửa khung dọc và ánh phao đêm. `comparisons.json` liệt kê đủ tệp; `reference-render.json` có0 lỗi. `j12a/INDEX.md` phân biệt bằng chứng cuối và các lượt trung gian. Tổng bằng chứng dưới50 MB; driver/log/JSON/PNG không đưa vào repo.

Design gaps: gói thiết kế không có màn commerce đồ câu riêng; dùng nhịp card/token P7 và giữ accordion gear/bag của J11, có ảnh so P7 để đối chiếu khoảng cách này. Canvas P6 vẽ phao phóng đại và meter lớn; bản này giữ kích thước thật6+12 cm, nút64 px và ring gọn theo task nên phao ban ngày nhỏ hơn reference. Canvas P5 đề xuất cân nặng/độ hiếm, thả lại và sáu loài mới; không tự thêm metadata/kinh tế chưa có authority, chỉ dùng bốn tranh ứng với item hiện có và thẻ nhận cá nhỏ. Không thay hệ ghim bản đồ chung. N1 full và backend online phải kiểm tiếp trên host. Bản thực tế world.js còn dao động mặt nước±6 cm; phao/gợn theo offset mesh để không chìm/nổi lệch, không sửa code của J4.

Gói `effects/effects.json` chỉ có capture/check/win/lose/draw của bàn cờ, không có bộ thông số câu cá. Bản này dùng easing lift cubic-bezier(.2,.8,.2,1) cho thẻ nhận cá; thời gian thả, gợn và kéo theo task. Không thêm hiệu ứng bàn cờ vào câu cá.

Tự đánh giá thị giác: đã xem tám ảnh gameplay và các cặp tham chiếu cho HUD, nhận cá, danh bạ, commerce, vung/kéo và ánh đêm. Màu giấy/đỏ ngày, xanh mực/vàng đêm, font, bo góc và icon bám bộ Phố Cảng; HUD giữ phần lớn mặt nước và nhân vật trong khung. Thẻ cá hiện phía trên, không đẩy nút thao tác. Điểm còn yếu so với reference: phao kích thước thật ở khoảng22 m từ camera chỉ chiếm vài pixel trên màn390 px, dễ lẫn vào normal nước ban ngày; quầng đêm TIER0 rất nhẹ. P5 cho tranh cá lớn hơn và nhiều thông tin hơn, còn thẻ này chỉ báo kết quả thật để giữ HUD nhỏ. Danh bạ ba điểm gần chiếm nhiều chiều cao hơn P7 vì giữ hit target và cơ chế khay của app hiện có. Nền thành phố/ánh nước thuộc base lite nên ảnh chưa có độ mượt của asset full; cần kiểm tiếp trên host có GPU. Đây là tự đánh giá để bàn giao cho art director, chưa thay cho duyệt mỹ thuật của chủ dự án.

Phạm vi cuối:36 tệp, không tệp cấm, GLB hoặc symlink; artwork nhỏ hơn200 KB/tệp, trùng nguồn đính kèm, không SVG text. Báo cáo phạm vi có trong `scope-audit.json`. Mã và ghi chú được commit theo từng bước, có checkpoint ở mốc hai giờ; không push/deploy. GO cho bàn giao J12a với các phần kiểm host đã nêu rõ ở trên.

STATUS: GO
