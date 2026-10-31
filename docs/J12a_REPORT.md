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

## J12aF — vòng sửa theo ba bản duyệt, 31/10/2026

### Gốc đối chiếu và phạm vi bằng chứng

Hộp này chỉ chứa commit `5ea5986c0d00ce25844815e64b680b390cbea537` (`base`), là cây J12a được cấp cho lượt sửa. Không có ref `box/J12a`, object `e1fdc378`, `3df64070` hoặc `74050a34`. Đã giữ bản mã gốc ngoài repo và chạy cùng các kiểm thử hành vi mới trên nó. Không tạo ref giả để thay cho lịch sử bị thiếu. Bằng chứng: `/work/evidence/j12aF/git-availability.json`, `before-final-behavior.log`, `base-all.log`. Phạm vi diff thực tế dùng `5ea5986`; đối chiếu đúng `3df64070` cần Claude chạy trên host có lịch sử Git.

Driver, log và số đo nằm trong `/work/evidence/j12aF/`; PNG ghép đối chiếu nằm trong `/work/evidence/quality/`. Các artboard P5/P6a/P7 đã được mở dưới dạng HTML trong Chromium. Gói đính kèm thiếu `support.js` và các URL `/_blob/`; máy chủ QA cung cấp bộ mở rộng `sc-for`/`renderVals`, ánh xạ blob về đúng artwork đính kèm và font cục bộ. Không sửa tệp thiết kế. Bốn SVG ghim được chép nguyên byte; SHA-256 trong PROVENANCE.md.

Chromium dùng SwiftShader: chỉ kiểm chức năng, projection, màu pixel và số calls/tam giác. Không dùng số khung/giây hoặc thời gian khung làm bằng chứng hiệu năng. TIER 2/3 được ép bằng `qaTier`, xác nhận bằng `__hp.tier`; URL asset full thiếu được máy chủ QA ánh xạ sang chính asset lite đã cấp, có nhật ký ánh xạ. Không chép GLB vào patch.

Để CPU render chậm không làm trôi cửa sổ câu 2,8 s, driver điều khiển đồng hồ authority solo và gọi đúng handler input/state của phiên; hình ảnh được giữ tại các pha đã đạt. Timer thẻ cũng được giữ khi chụp; thời hạn chính xác 8.000 ms được kiểm bằng đồng hồ giả ở Node. Các ảnh điện thoại cuối phải đi qua nút “Vẫn chơi màn hình dọc”; driver kiểm `elementFromPoint` tại phao để tránh nghiệm thu nhầm ảnh lớp hướng màn hình.

### F1–F18: nguyên nhân, thay đổi và hồi quy

| Finding | Nguyên nhân và sửa | Kiểm trước/sau |
|---|---|---|
| F1 | Phao vật lý quá nhỏ ở camera xa. Scale `clamp(distance/7,1,3.5)` mỗi frame; idle ring 0,22–0,26 m/24 đoạn, alpha 0,35→0,5; dip 0,03/0,10 m nhân scale. | `F1` trong j12aF_visual: gốc thiếu scale/ring, bản sửa đạt clamp, alpha, dip; projection browser đạt kích thước ở cả hai bờ/giờ/thiết bị, nhưng **visual F1 chưa đạt** tại Hồ Sen/phone/TIER 3 ban ngày. |
| F2 | Chấm 5 mm/quầng vật lý không có kích thước đọc được. Sprite radial 32² trên mọi TIER, scale 0,012, sizeAttenuation false, multiplier RGB=3, additive, không tone mapping/depth write; chỉ đổi visible khi qua ngưỡng đêm. TIER ≥2 giữ core HDR. | `F2` trượt trên gốc, đạt mọi TIER; ảnh/crop 3×: **7/8 ca đêm đạt, Hồ Sen/phone/TIER 0 trượt F2**, kể cả chụp lại với mesh bám mặt nước. |
| F3 | `ready` ẩn thẻ sau 1,2 s và toast lặp lại. Thẻ tách khỏi trạng thái phiên, giữ đến primary kế tiếp/8 s; rộng min(360px,92vw), ảnh 160×100 contain, panel teal 16 px, tên 22 px, nơi/giờ game 13 px; bỏ catch toast. | `F3`/`F3-F9 EN`: gốc trượt, bản sửa giữ qua ready, đóng tại 7.999/8.000 ms và Space, 0 catch toast; ảnh P5 ngày/đêm PC/phone. |
| F4 | Giữ 1,2 s cộng hai lượt chạy không đủ hạn server. Fill 0,8 s, seed chỉ 0/1 run, nhả ≥0,15 s; giữ gần `expiresAt−350−RTT` gửi reel ngay, progress lên 1 trong settling. RTT là lượt command gần nhất, mặc định online 150/solo 0 ms. | Tám tổ hợp reaction×runs×RTT và deadline guard đều trượt gốc/đạt bản sửa; bảng thời gian dưới. Server vẫn quyết định kết quả. |
| F5 | Receipt solo còn sống sau cất cần; online gửi cast trùng. End session xóa riêng receipt solo. Online refresh rồi resume cùng spot theo castAt/biteAt, kể cả hết mồi; khác spot đếm “Phao cũ còn N s”/“Old float: N s left”, chỉ viết lại mỗi giây/ngôn ngữ. | Chuỗi solo cast→Esc→start→cast, resume online không gửi cast, ba pha floating/nibble/bite, countdown/hết mồi/hết hạn đều trượt gốc/đạt bản sửa. |
| F6 | Chỉ check-in có ghim, hàng đầu không có hero P7. Đăng ký layer fishing bằng API có sẵn, 4 ảnh tải một lần, core/cityx đã nạp, cluster theo thủy vực khi span >1.500 m; refresh ngôn ngữ/cityx. Hero “Gần bạn nhất” có Chỉ đường primary. | Node layer/cluster/far/DOM hero trượt gốc, đạt bản sửa; ảnh map/hero đối chiếu P7. Không sửa map2. |
| F7 | Chữ nằm trong nút 64 px, nút đóng thiếu nhãn, PC lệch phải. Nút 72 px chỉ glyph 28 px; chip nhãn bên dưới, Space ở PC, Cất cần 44 px trên trái, spot/mồi trên phải, PC giữa đáy 32 px. | `F7` DOM trượt gốc, đạt bản sửa; browser kiểm từng text node và diện tích HUD. Giữ coach, progress, ẩn ctxBtn, hai theme/reduced motion. |
| F8 | Kênh trong dữ liệu nước không tương ứng mặt nước nhìn thấy. Generator loại mọi tên bắt đầu bằng Kênh ở cả core/cityx. | `F8` trượt gốc, đạt sau sinh; danh sách 12 ID bị bỏ ở dưới. Kind canal trong timing/fish weights giữ nguyên. |
| F9 | Copy mô tả triển khai và nhầm “Đã thu cần”. Ready “Sẵn sàng · thả câu”; catch “Được cá!”; miss “Cá sổng mất”, cùng bản EN đã chỉ định. | `F9`/EN trượt gốc, đạt sau; ≤30 code point VI; miss dùng status, không toast. |
| F10 | LineBasic sáng 0,8 làm dây đêm nổi hơn phao. Day #D9D0BA/0,45, night #5A6577/0,22, đổi khi qua NIGHT_U 0,5; remote LineSegments cùng quy tắc. | `F10` riêng trượt gốc, đạt bản sửa và không ghi màu lặp; Node remote + pixel max luminance ở dưới. |
| F11 | Reduced motion luôn truyền phase ready. Dùng phase thật với PHASE_END và dt=0, bỏ riêng swing/flick. | `F11` trượt gốc tại casting/floating/reeling, đạt pitch bằng normal end pose từng pha. |
| F12 | Ground local tại TIER 2/3 cao hơn nước, pass cũ chỉ TIER 0. Quét lại từng tier, thêm đĩa tại đầu phao bị che, sinh lại; kiểm cả mực nước thấp nhất trong sweep ứng viên. | Gốc tái hiện hai Hồ Bán Nguyệt và một Kênh. Điểm thay thế vướng thêm được phát hiện và loại tiếp; final pass ở dưới. |
| F13 | Không kiểm xe đỗ trên bờ/đường vung. Driver chụp ma trận instance xe đỗ từ scene trước cull, đo khoảng cách đến stand và đoạn 3 m sau lưng, loại bằng đĩa 2,5 m. | Gốc có ba stand Hồ Sen lỗi, gồm −27,9/1061. Bản sửa có regression tọa độ và final browser pass. |
| F14 | Regex bắt buộc LF. Đổi sang `@frame\\r?\\n`; chạy chính guard trên bản sao CRLF trong thư mục tạm, gồm remote. | Gốc 0 block/trượt, bản sửa đạt; kiểm source và 10.000 bước sim sau warm-up dưới 64 KiB. |
| F15 | Click tên hàng chỉ truyền leisure, deep link chọn gần nhất. Hàng truyền spot.id; deep link route đúng stand hoặc start trong 3 m. | Click hàng xa bằng handler DOM thật: gốc trượt, bản sửa đích đúng tọa độ hàng. |
| F16 | STREETS chỉ là 26 điểm nhãn. Dùng khoảng cách tới từng đoạn `ROADS_DT.name` đã commit trong 80 m; fallback số, đụng tên thêm “ · 2”… theo từng thủy vực. | `F16` trượt gốc, đạt tên đoạn gần nhất, không trùng; đếm street names ở dưới. |
| F17 | Remote nằm trong owner mesh, chỉ tải sau phiên riêng. Tách factory fish_remote, LIFE2 import lần đầu nearbyCasts khác rỗng; geometry helpers dùng chung, không tải world/CSS. Group `dyn` tránh culler instance tĩnh ghi đè ma trận/count. | Fake poll chưa có phiên và culler đều trượt gốc/đạt bản sửa; browser kiểm request, caps và ngân sách 3 calls. |
| F18 | Mô tả gọi đích palm thành wrist. Mặc định vẫn palm; `spec.wrist === true` bỏ bù palm cho N1, fallback dùng wrist giải phẫu. | N1 lite nam/nữ và fallback kiểm cả hai chế độ; các kiểm wrist mới trượt gốc. Fixride nguyên byte và vẫn đạt các ca có asset; full/N2 skip trong hộp. |

Không đổi tiêu chí hình học còn lại của generator, hold mặc định, server cast/reel, game.life2, kite, cleanup, kinh tế hoặc khóa localStorage. Remote tách lifetime, giữ caps 2/4/6/8 và ba lượt vẽ. Root owner, cần, hold, HUD và camera vẫn qua đường cleanup cũ.

### Điểm câu và nguồn kiểm vật cản

Nguồn xe đỗ là scene InstancedMesh `props_bikes_far`, `props_cars_covered`, `props_cars_mid`, `props_cars_far`. Driver sao chụp `instanceMatrix` ngay sau bước đặt instance trong `js/props.js` qua máy chủ QA, trước khi cull nén mảng; dữ liệu giữ trong `userData.qaParkedMatrices` của scene. Đây là instrumentation ngoài repo, không sửa traffic/props. TIER 0 đọc 13.355 instance; TIER 2/3 đọc 16.533 (bao gồm các LOD, khoảng cách chỉ cần một hit). Tia phao không bỏ ground_local; bỏ sky_dome và horizon_ground trong lõi vì shader không vẽ chúng tại đó. Stand còn được kiểm resolveCollisions và cây sống.

Dữ liệu cuối: **115 điểm = 113 core + 1 cityx + 1 far**; Đồ Sơn 0. **83/109 điểm sinh tự động** có tên đoạn đường (sáu ID legacy giữ nguyên nhãn); tên lấy `ROADS_DT.name` trong dữ liệu đã commit, khoảng cách tới đoạn ≤80 m, chống trùng trong từng thủy vực.

| Thủy vực | core | cityx | far |
|---|---:|---:|---:|
| Sông Tam Bạc | 25 | 0 | 0 |
| Sông Cấm | 25 | 0 | 0 |
| Sông Lạch Tray | 0 | 0 | 1 |
| Hồ Bán Nguyệt | 2 | 0 | 0 |
| Hồ Sen | 1 | 0 | 0 |
| Hồ Tam Bạc | 25 | 0 | 0 |
| Hồ Tiên Nga | 10 | 1 | 0 |
| Sông Đào Hạ Lý | 25 | 0 | 0 |
| **Tổng** | **113** | **1** | **1** |

Quét scene `after-spots-tier{0,2,3}.json`: **116/116 core đạt ở từng TIER**, 0 ground_local che đầu phao, 0 xe đỗ trong hành lang kiểm, 0 cây gần và 0 sai lệch stand >0,5 m. Lọc camera sau đó chỉ bỏ ba điểm Hồ Sen, không thêm tọa độ mới: **113/113 điểm core cuối là tập con đã đạt**. `final-selected-spots.json` đối chiếu từng ID và x/z/cx/cz với ba pass thô, giữ SHA-256 nguồn; không ghi đè 116 thành 113 để giả làm lượt chạy mới. `__hp.tier` và chuỗi SwiftShader có trong từng JSON. Ngoài các điểm đã chọn, sweep ứng viên so ground_local với mực nước thấp `waterLevelAt − 0,061 m`. Tổng đĩa loại trừ tăng **381 → 510**. Các điểm thay tạm `fish_ho_ban_nguyet_2181_12289` (cast 202,2/1229,7) và `fish_ho_ban_nguyet_2142_12235` (cast 204,1/1235,8) cũng bị loại sau quét lại; giữ bằng chứng lỗi ở `spots-sweep1-tier*.json` và `spot-sweep.log`.

Hai lần chạy generator độc lập byte-identical, SHA-256 `f59e9708033b5afa7f7a458feccb3d604d2f3036012ec60c795e5be730e143d2`; `spots-sha-first.txt`, `spots-sha-second.txt`. Kiểm phủ ≥40 core, ≥5 thủy vực, ≥8 Tam Bạc, ≥6 Cấm, ≥3 hồ có ≥2 điểm và thứ tự sáu ID legacy đều đạt.

Các ID cũ bị bỏ (29); chi tiết tọa độ/vùng ở `spots-final-diff.json`:

| ID | Lý do |
|---|---|
| `fish_ho_ban_nguyet_1970_12255` | Đầu phao bị ground_local che ở TIER 2/3 |
| `fish_ho_ban_nguyet_2178_12267` | Đầu phao bị ground_local che ở TIER 2/3 |
| `fish_ho_sen_m234_8536` | Không vượt đủ bốn tổ hợp camera và mực nước trong surface-matrix |
| `fish_ho_sen_165_8509` | Không vượt đủ bốn tổ hợp camera và mực nước trong surface-matrix |
| `fish_ho_sen_m648_8571` | Depth của mặt nước toàn cục che phao ở camera PC mặc định trong SwiftShader |
| `fish_ho_sen_m598_8879` | Depth của mặt nước toàn cục che phao ở camera PC mặc định trong SwiftShader |
| `fish_ho_sen_m489_9469` | Depth của mặt nước toàn cục che phao ở camera PC mặc định trong SwiftShader |
| `fish_ho_sen_m540_9194` | Chọn lại phân bố sau loại xe đỗ; không kết luận bản thân điểm này có vật cản |
| `fish_ho_sen_m431_9784` | Xe đỗ sát stand/đoạn vung sau lưng |
| `fish_ho_sen_m395_9981` | Chọn lại phân bố sau loại xe đỗ; không kết luận bản thân điểm này có vật cản |
| `fish_ho_sen_m359_10178` | Xe đỗ sát stand/đoạn vung sau lưng |
| `fish_ho_sen_m279_10610` | Xe đỗ sát stand/đoạn vung sau lưng |
| `fish_ho_tien_nga_15852_m1497` | Vỉa hè cityx sidewalk_3,-1 cao 2,25 m che đầu phao |
| `fish_ho_tien_nga_15882_m1252` | ground_local cao 2,012 m che đầu phao |
| `fish_ho_tien_nga_15884_m684` | cityx_ground cao 2,015 m che đầu phao |
| `fish_ho_tien_nga_15892_m1004` | cityx_ground cao 2,015 m che đầu phao |
| `fish_ho_tien_nga_15994_m420` | cityx_ground cao 2,015 m che đầu phao |
| `fish_kenh_13079_2994` | Bỏ thủy vực Kênh (4 core/8 cityx) |
| `fish_kenh_14602_2326` | Bỏ thủy vực Kênh (4 core/8 cityx) |
| `fish_kenh_14858_2213` | Bỏ thủy vực Kênh (4 core/8 cityx) |
| `fish_kenh_15662_1855` | Bỏ thủy vực Kênh (4 core/8 cityx) |
| `fish_kenh_15898_1631` | Bỏ thủy vực Kênh (4 core/8 cityx) |
| `fish_kenh_15904_1325` | Bỏ thủy vực Kênh (4 core/8 cityx) |
| `fish_kenh_15958_720` | Bỏ thủy vực Kênh (4 core/8 cityx) |
| `fish_kenh_16246_1250` | Bỏ thủy vực Kênh (4 core/8 cityx) |
| `fish_kenh_16571_1245` | Bỏ thủy vực Kênh (4 core/8 cityx) |
| `fish_kenh_16970_1237` | Bỏ thủy vực Kênh (4 core/8 cityx) |
| `fish_kenh_17170_1233` | Bỏ thủy vực Kênh (4 core/8 cityx) |
| `fish_kenh_17377_1233` | Bỏ thủy vực Kênh (4 core/8 cityx) |

Quét mở rộng cityx sau khi tile `3,-1` tải và fade đạt 255 phát hiện 23/24 ứng viên Hồ Tiên Nga bị nền/vỉa hè che. Thêm 23 đĩa `[cx,cz,1.5]` từ hợp của ba TIER; 10 điểm core Hồ Tiên Nga vẫn đạt. Chỉ ứng viên `fish_ho_tien_nga_15954_m422` (stand 1595,4/−42,2; cast 1596,1/−58,1) được giữ. Driver mô phỏng đúng vùng radial/cell discard của material cityx khi xét ray; không coi phần shader đã bỏ là vật cản. Nguồn thô: `cityx-candidates-tier*.json`, `cityx-exclusions.json`; pass cuối: `cityx-spots-tier*.json`. Các điểm core Hồ Tiên Nga không đổi sau bổ sung cityx; cả 10 điểm được kiểm lại khi tile đã nạp.

Ảnh PC phát hiện thêm lỗi depth tại Hồ Sen dù tia xuống điểm thả đúng nước. Tia từ camera tới đầu phao không gặp vật cản hữu hình; tắt riêng plane nước toàn cục trong QA hoặc chia nó thành lưới 16×16 làm phao hiện lại. Plane đang rộng 214.900×191.600 m chỉ hai tam giác. Thử bias nhỏ không giải quyết được; không áp dụng bias lớn/tắt depth-test, không đổi nước hoặc renderer trong mã game.

Driver cô lập chính water mesh/material và fishing mesh tại camera mặc định, framebuffer 1280×720/depth 24 bit: 61 ứng viên Hồ Sen, 43 bị depth che chấm phao dưới 8 px, trong đó 7/10 điểm đang chọn; 18 ứng viên đạt. Thêm 43 đĩa `[cx,cz,1.5]` rồi sinh lại, còn **4 điểm Hồ Sen**. Đây là lọc bảo thủ theo khả năng chơi trong hộp, không phải số đo hiệu năng; host GPU cần đối chiếu khả năng giữ lại các ứng viên này. Bằng chứng: `float-probe.json`, `water-depth-probe*.log`, `depth-bias-probe.log`, `water-sweep.json`, `water-depth-exclusions.json`, các crop `depth-*.png` và `water-sweep-*.png`.

Pass tiếp theo thêm ground mesh thật vào scene kiểm, giữ shader discard và tô material-ID đỏ=nước/xanh=đất. Ba ứng viên còn phao nhưng mặt đất hiện dưới nó: `fish_ho_sen_m593_8560`, `fish_ho_sen_m554_8558`, `fish_ho_sen_m514_8555`. Thêm ba đĩa cast 1,5 m; 15/61 ứng viên vượt cả depth và bề mặt nước. Bốn điểm Hồ Sen ở bước này đều đạt pass PC (`water-ground-sweep.json`, `water-ground-exclusions.json`), nhưng kiểm mở rộng dưới đây tiếp tục thu hẹp chúng.

Ảnh đầy đủ tiếp tục bắt lỗi ở điện thoại TIER 3: `fish_ho_sen_m354_8544` không thấy phao dù projection đạt. Vì thế mở rộng trên 18 ứng viên vượt pass PC đầu: TIER 3 thật, near/far lấy từ camera sống (0,3/90.000), PC 1280×720 ratio 1 và phone 390×844 ratio render 1,5, hai mức nước −0,061/+0,061 m. Chỉ `fish_ho_sen_565_10474` vượt đủ bốn tổ hợp. Thêm 14 đĩa chưa trùng, cuối cùng **Hồ Sen còn một điểm**; vẫn đủ ba hồ khác có ≥2 điểm. `surface-matrix.json`, `surface-matrix-exclusions.json`, `phone-depth-failure-ho-sen-night.png` giữ bằng chứng. `water-ground-final-selection.json` hiện tham chiếu bốn tổ hợp cuối của đúng điểm còn lại. Đây là phép render cô lập nước/ground/phao, chưa thay cho screenshot đầy đủ (được kiểm riêng bên dưới).

Các điểm thay tạm `fish_ho_sen_m593_8560`, `fish_ho_sen_m354_8544`, `fish_ho_sen_m75_8525` và bốn điểm ở lượt lọc xe (`fish_ho_sen_m547_9155`, `fish_ho_sen_m438_9745`, `fish_ho_sen_m366_10138`, `fish_ho_sen_m301_10492`) không còn trong output. ID mới cuối duy nhất là cityx `fish_ho_tien_nga_15954_m422`; 29 ID gốc bị bỏ có đầy đủ tọa độ trong `spots-final-diff.json`.

### Thời gian kéo, kích thước và ngân sách

| Phản ứng ở bite/run/re-press (ms) | Runs bản sửa | RTT (ms) | Margin J12a (ms; runs cũ) | Margin J12aF (ms) |
|---:|---:|---:|---:|---:|
| 350 | 0 | 0 | 411 (1) | **1641** |
| 350 | 0 | 150 | 411 (1) | **1641** |
| 350 | 1 | 0 | -60 (2) | **820** |
| 350 | 1 | 150 | -60 (2) | **820** |
| 700 | 0 | 0 | -639 (1) | **1291** |
| 700 | 0 | 150 | -639 (1) | **1291** |
| 700 | 1 | 0 | -1810 (2) | **290** |
| 700 | 1 | 150 | -1810 (2) | **290** |

Margin là `expiresAt − thời điểm gửi reel`, bước đồng hồ giả 10 ms. Fake authority nhận lệnh sau RTT và quyết định caught. Reaction 700 ms/1 run còn 290 ms, gồm đủ 150 ms RTT; guard khi đang giữ còn 350+RTT ms được kiểm riêng, gửi đúng một lần và progress=1 ngay. Log hai lần cùng test in đầy đủ seed policy, run/resume/catch/miss: `before-final-behavior-timing.json`, `after-final-behavior-timing.json`.

Kích thước dưới đây là **CSS px**, PC 1280×720/DPR 1 và phone 390×844/DPR 3; camera dist 6/pitch 0,22. TIER 0 render ratio 1, TIER 3 phone ratio 1,5 theo chính sách có sẵn. Bbox thân/antenna + ring vượt ngưỡng PC 14 px và phone 18 px trong cả 16 ca. Số đo không tính sprite để tăng bbox. **Projection không chứng minh thấy được phao:** crop ngày Hồ Sen/phone/TIER 3 vẫn không đạt độ rõ của phao/ring (visual-review.json).

| Nơi | TIER | Thiết bị | Ngày 10:00 | Đêm 21:00 |
|---|---:|---|---:|---:|
| Sông Tam Bạc | 0 | PC | 20.48 | 20.45 |
| Sông Tam Bạc | 0 | Phone | 24.00 | 23.98 |
| Sông Tam Bạc | 3 | PC | 20.48 | 20.46 |
| Sông Tam Bạc | 3 | Phone | 24.00 | 23.98 |
| Hồ Sen | 0 | PC | 21.48 | 21.46 |
| Hồ Sen | 0 | Phone | 25.18 | 25.15 |
| Hồ Sen | 3 | PC | 21.49 | 21.46 |
| Hồ Sen | 3 | Phone | 25.19 | 25.16 |

Lõi sáng được đo bằng thành phần pixel ấm liên thông gần tâm sprite, luminance ≥50% đỉnh vùng đo; quầng bloom được ghi riêng trong JSON. Luminance là sRGB tuyến tính 0–1; max dọc dây bỏ vùng cách tâm phao <30 px, giữ cả nền tại các pixel đó. Vì vậy số đo dây không loại bỏ ảnh hưởng cảnh nền.

| Nơi / TIER / máy | Lõi sáng (px) | Max dây | Max phao | Đạt ≥8×8 và dây < phao |
|---|---:|---:|---:|---|
| t0-pc-tam-bac-night | 12×12 | 0.0378 | 0.8349 | Có |
| t0-phone-tam-bac-night | 13×13 | 0.0331 | 0.9283 | Có |
| t3-pc-tam-bac-night | 23×24 | 0.0608 | 0.9816 | Có |
| t3-phone-tam-bac-night | 27×26 | 0.1838 | 0.9816 | Có |
| t3-phone-ho-sen-night | 26×20 | 0.0603 | 0.9716 | Có |
| t3-pc-ho-sen-night | 23×22 | 0.0668 | 0.9648 | Có |
| t0-pc-ho-sen-night | 11×12 | 0.0317 | 0.7385 | Có |
| t0-phone-ho-sen-night | không đủ pixel sáng | 0.0361 | 0.0493 | KHÔNG |

HUD: **0 text node tràn** trong 156 tổ hợp phase/thiết bị/theme/tên điểm; diện tích lớn nhất **PC 8.04% / phone 11.46%**, dưới 10%/18%. Thẻ kết quả cao 196 px, rộng 360 px PC / 358,80 px phone, ảnh 160×100; cả 16 ca bắt được cá và thẻ vẫn hiện sau ready. Thời hạn 8 s/primary và không toast được kiểm riêng bằng fake clock.

| TIER | Phiên riêng đêm: calls / tris | Nhận cá (Node): calls / tris | Remote: số cần / calls / tris | Giới hạn riêng |
|---|---:|---:|---:|---|
| 0 | 4 / 250 | 2 / 232 | 2 / 3 / 304 | ≤4 / ≤600 |
| 3 | 4 / 402 | 2 / 328 | 8 / 3 / 2144 | ≤6 / ≤2000 |

Các cặp ẩn/hiện renderer giữ cùng camera; ba mẫu mỗi tier cho cùng số calls/tam giác. Chỉ đây là ngân sách hình học, không đo hay kết luận FPS/thời gian khung từ CPU. Nguồn: final-play.json, final-budgets.json, glow-line-measurements.json, hud-all-phases.json, remote-lazy.json.

Diện tích HUD là tổng các bề mặt điều khiển thường trực; thẻ kết quả tạm thời đo riêng theo giới hạn P5 ≤45% chiều cao. Root phủ viewport để đặt hai pill trên và cụm thao tác dưới không được tính là một bề mặt che kín. Float bbox chỉ lấy thân/antenna và idle ring đang nhìn thấy, không tính sprite hay event ripple đã ẩn.

### Kiểm thử, ảnh và kiểm tiếp trên host

Bộ hành vi dùng cùng mã test trên hai cây (`behavior-test-hashes.json`): **J12a 38 ca / 5 đạt / 32 trượt / 1 skip → J12aF 38 ca / 37 đạt / 0 trượt / 1 skip**. Các ca cũ giữ nguyên vẫn đạt; 32 ca bắt lỗi được in cả trước và sau. Log: `before-final-behavior.log`, `after-final-behavior.log`.

| Lệnh | Kết quả | Bằng chứng |
|---|---|---|
| `node --test tests/j12a_*.test.mjs tests/j12aF_*.test.mjs tests/life2.test.mjs tests/discover.test.mjs tests/act_style_b_hobby.test.mjs tests/act_compact.test.mjs` | 79 ca: 77 đạt, 1 lỗi nền, 1 skip | final-focused.log |
| `node --import ./tests/net/register.mjs --test tests/net/fixride.test.mjs tests/j12a_hold.test.mjs` | 7 ca: 4 đạt, 0 lỗi, 3 skip asset full/N2 | final-fixride.log |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs` | 797 ca: 779 đạt, 15 lỗi nền, 3 skip | final-all.log |
| Cùng toàn bộ lệnh trên cây J12a được cấp | 766 ca: 748 đạt, cùng 15 lỗi, 3 skip | base-all.log, suite-comparison.json |
| `node tools/waterbfs.mjs` | Đạt | waterbfs.log, water_debug.png |
| `node --test tests/j12aF_alloc.test.mjs tests/j12a_fish_state.test.mjs` | Đạt guard LF/CRLF và heap sau warm-up | allocation-crlf.log |

Mỗi JSON `.summary.json` ghi tên lỗi và SHA-256 log. 15 tên lỗi chung với bản gốc được cấp (không có lỗi mới):

- `activities retain actual state counts and every authored coach key`
- `Esc and forced room/home closure release only dialogue ducking, cancel speech, and skip completion`
- `phone contact, call and quest labels have EN paths`
- `front door pictures and OG art match approved provenance`
- `invitation uses the site mode and preserves legal, age, identity and boot hooks`
- `first page code transfer delta stays under 10 KiB and art references have provenance`
- `tests/ld_queue_frontage.test.mjs`
- `tests/ld_queue_server.test.mjs`
- `dialogue adds a social line, keeps original story lines, language and completion action`
- `rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice`
- `rollback executes recovery in order when cleanup succeeds (all production calls stubbed)`
- `rollback executes recovery in order when cleanup fails (all production calls stubbed)`
- `save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock`
- `tests/ui3_brand.test.mjs`
- `tests/wave7_atlas.test.mjs`

Lỗi focused là `activities retain actual state counts and every authored coach key`: test gọi `git show 74050a34:js/life.js` nhưng object không có trong hộp. Các lỗi còn lại thuộc fixture DOM cũ, lịch sử Git/asset thiếu, đường Chrome Windows và phụ thuộc server/sharp không được cấp. Không cài package hay sửa các kiểm ngoài phạm vi. Chưa có bằng chứng các lỗi này trên chính `3df64070` vì object đó không tồn tại ở đây.

Browser: 16 chuỗi start→cast→nibble→bite→hook→reel→catch qua handler/authority solo thật, hai bờ × ngày/đêm × PC/phone × TIER 0/3. 0 pageerror, 0 console.error, 0 HTTP lỗi và 0 request cùng origin lỗi ngoài các hủy chủ động. **Có 26 request ERR_ABORTED** trong tập log cuối (N1/lê-chân khi boot/đổi nhân vật); bản gốc maps cũng tái hiện các hủy này. Giữ riêng toàn bộ aborted trong JSON, không gọi chúng là request thành công. Do acceptance yêu cầu tuyệt đối 0 failed requests, gate này chưa được xác nhận sạch.

Không request fish_world.js/hobby-world.css/fish_remote.js trước lúc cần trong các ca bắt đầu phiên. Poll remote đầu tiên khi chưa câu lần nào chỉ tải fish_remote.js trong ba module đó; caps2/8 và ba draw calls được đo thật. Map/directory mở trước phiên không tải các module owner. Kiểm tự động bằng verify-evidence.mjs: **còn lỗi: final-t0-phone-ho-sen-night glow / line luminance, F1 final-t3-phone-ho-sen-day visual review, F2 final-t0-phone-ho-sen-night visual review**; kết quả và từng nhóm error ở acceptance-summary.json. Tập điểm cuối và nguồn quét được chứng minh bởi final-selected-spots.json, không giả định isolated render thay thế toàn cảnh.


**Lỗi hình ảnh chưa xử lý xong:** F1 ở Hồ Sen/phone/TIER 3 ban ngày và F2 ở Hồ Sen/phone/TIER 0 ban đêm. Bbox đạt 25 px không đủ để gọi hình ảnh đạt: crop thật vẫn bị che. Đã sửa driver vốn giữ cả mesh khi mặt nước còn dao động, chụp lại hai ca TIER 0/phone với mesh cập nhật từng frame; F2 vẫn trượt. Ảnh trước/sau sửa driver, log và visual-review.json được giữ đầy đủ. Chẩn đoán QA tắt/chia nhỏ plane nước toàn cục làm thay đổi lỗi, nhưng không đưa bất kỳ thay đổi nước/renderer, depth-test hoặc bias lớn vào game vì ngoài allowlist hoặc làm sai che khuất thật. **Không đề nghị merge vòng này.** Claude cần kiểm GPU thật và quyết định sửa phần nước riêng; lọc bảo thủ còn một điểm Hồ Sen chưa giải quyết được toàn bộ góc máy/tier.

Phạm vi: **30 tệp được phép**, bốn SVG ghim nguyên byte so attachment, không symlink/GLB/node_modules/tệp cấm, `tests/net/fixride.test.mjs` nguyên byte. `scope-audit.json` ghi từng đường dẫn và hash. `git diff --stat 5ea5986` là đối chiếu khả dụng; `git diff --stat box/J12a` không chạy được vì ref không có. Sáu commit theo nhóm, mỗi commit có KNOWLEDGE cùng thay đổi và trailer tác giả theo yêu cầu.

Có **44 PNG đối chiếu/crop** ở `/work/evidence/quality/` (`quality-index.json` liệt kê đầy đủ):

- `hud-{pc,phone}-{day,night}-{before-after,P6a}.png`: bố cục trước/sau và artboard P6a.
- `card-{pc,phone}-{day,night}-{before-after,P5}.png`: thẻ nhận cá trước/sau và P5.
- `float-final-t{0,3}-{pc,phone}-{tam-bac,ho-sen}-day.png`: tám crop phao ban ngày 3×.
- `float-{pc,phone}-before-after.png`, `line-{pc,phone}-before-after.png`: crop phao ban ngày 3× và dây ban đêm.
- `glow-final-t{0,3}-{pc,phone}-{tam-bac,ho-sen}-night.png`: tám crop quầng đêm 3×; Tam Bạc ghép cả bản J12a.
- `{map,hero}-{day,night}-{before-after,P7}.png`: ghim và hero danh bạ theo P7.

Ảnh nguyên ở `/work/evidence/j12aF/final-t{0,3}-{pc,phone}-{tam-bac,ho-sen}-{day,night}-{hud,card}.png`; ảnh bản đồ thêm `final-map-clusters-night.png`. Nguồn artboard là `ref-P5-Ca.png`, `ref-P6a-HudCauCa.png`, `ref-P7-GhimDanhBa.png`, với tọa độ cắt trong `reference-artboards.json`. Các ảnh lỗi bị thay giữ riêng dưới `clipped-final-*` và `surface-failure-*`, không dùng làm ảnh đạt.

Tự phê bình theo P5/P6a/P7: Tam Bạc đã có điểm nhìn rõ hơn, nhưng Hồ Sen chưa đạt F1/F2 ở các ca đã nêu; sprite có chủ ý lớn hơn nguồn phát vật lý. Thẻ chỉ dùng loài/nơi/giờ thật mà economy hiện có cung cấp, không tự thêm cân nặng/độ hiếm/thả cá. Cụm PC giữ meter vòng và Space chip theo quyết định sửa; không thêm thanh sức cá không có authority. Danh bạ giữ cấu trúc ba điểm gần và disclosure, hero chỉ thay hàng đầu. Hồ Sen và cityx mỗi nơi chỉ còn một điểm; độ phủ này bảo thủ theo lỗi render trong hộp, cần host GPU đối chiếu trước khi cân nhắc khôi phục ứng viên. Hiệu ứng bloom, độ sáng dot trên GPU thật và asset full cần art director xem lại ở TIER 2/3; không suy từ độ thô của SwiftShader để tối ưu hay đổi phong cảnh.

Claude cần chạy trên host: đối chiếu các lỗi nền đúng `3df64070`, kiểm N1 full/N2 với asset đầy đủ, và xem mỹ thuật TIER 2/3 trên GPU thật (ngày/đêm, phao/ring/bloom/dây, P5/P6a/P7). Không có server change trong vòng này; không push/deploy.

STATUS: NO-GO: F1/F2 tại Hồ Sen còn trượt kiểm ảnh CPU; thiếu object box/J12a/3df64070 để đối chiếu lịch sử bắt buộc; còn request ERR_ABORTED trong browser; final-t0-phone-ho-sen-night glow / line luminance, F1 final-t3-phone-ho-sen-day visual review, F2 final-t0-phone-ho-sen-night visual review.
