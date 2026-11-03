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


## J12aFF — vòng sửa thứ hai, 01/11/2026

### Gốc đối chiếu và phương pháp

Hộp cung cấp một commit gốc `7c179b098308d39d0ae054a55b8dc321d4886d2d` (`base`), không có object `a493d177`. Bằng chứng đối chiếu dùng chính nguồn được cấp: lưu bản gốc trước sửa, commit test riêng `4e330d8`, chạy đỏ rồi sửa theo nhóm. Không dựng giả lịch sử Git. `base-info.json`, `behavior-test-hashes.json` và log trước/sau lưu tại `/work/evidence/j12aFF/`.

Không sửa hold split/character/player_hold, kite, server/authority, map2, terrain/world/water, traffic hay package. Chỉ generator ghi `js/shared/fish_spots.js`. Giữ thời hạn reel, economy, hooks `game.life2`, Kênh exclusion, ground_local, cityx và toàn bộ đĩa xe 2,5 m. Chỉ sửa thêm lỗi chữ `C?u ??t` có sẵn trong KNOWLEDGE thành `Cầu Đất`, để kiểm UTF-8 của sổ tay đạt.

CPU Chromium/SwiftShader dùng để kiểm chức năng, hình học và kích thước; không kết luận FPS hoặc chất lượng bloom trên GPU thật. Riêng G16 ghi số đo A/B cùng viewport nhỏ theo yêu cầu, kèm CPU profile; đây không phải benchmark GPU. Các asset full vắng trong hộp được máy chủ QA ánh xạ tới bản lite đã cấp; từng ánh xạ ghi trong browser JSON, không thay asset trong repo.

### G1–G16

| Finding | Nguyên nhân và thay đổi | Hồi quy / phép kiểm |
|---|---|---|
| G1 | Loại nhầm theo depth của plane nước cực rộng. Gỡ 58/60 đĩa chỉ do SwiftShader, đặt lại hai đĩa khi tia góc camera thực gặp cột/vòm cổng; giữ đĩa đèn `[-44.1,885,1.5]`, phao khuất thật `[-22.3,869.5,1.5]`, mọi đĩa xe/ground/cityx. Ring +0,03 m; material thân/antenna/ring polygon offset −1/−4, depthTest giữ bật. | Assert Hồ Sen≥3, F12/F13 exclusions; quét stand/ground/tree/vehicle và tia camera dist6/pitch0,22 bỏ riêng water/sky/horizon tại TIER0/2/3. |
| G2 | `press()` chỉ nhận ready, trong khi HUD cho bấm result. Cho result bắt đầu casting, reset progress/tension/holding/released và bỏ thẻ. | Fake clock catch→300 ms→press: đỏ trên base, xanh sau sửa; browser recast trong result. |
| G3 | Spread spot đưa kind river/lake thẳng sang map2. Mọi route fishing dùng đúng x/z/id/label/kind dịch. | Hero, row, mount deep link và commerce ở VI/EN: đỏ→xanh. `js/map2/index.js` in kind vào `map2PlaceKind`, không sửa map2. |
| G4 | Sprite nhân scale đọc phao và RGB×3 tạo quầng lớn. Local scale=min(0,012;0,0165/scale), energy1,6 ở TIER≥2, giữ3 ở TIER0/1 và màu vàng #FFD27A. | Hàm scale1/3,2 và bốn tier đỏ→xanh; số đo projected sprite tại1280×720/TIER3/21h. |
| G5 | Prefix thủy vực khiến pill tên dài xuống dòng. Chỉ giữ suffix phố/địa danh; tên số giữ water. CSS nowrap/cao44, tên ellipsis có giới hạn. | SpotText street/numeric đỏ→xanh; DOM390×844 với tên dài nhất core/cityx. |
| G6 | Hero route kế thừa typography quá lớn. Title18/24 display và được xuống dòng, meta13 ink2, route16/20 cao48 rộngauto flex1, tối đa200px, padding0 20, icon18. Inline important thắng font/min-height!important của CTA chung; words giữ một hàng cùng icon để nút không ép tên còn vài ký tự. Hàng thường giữ nguyên. | DOM cả VI/EN đỏ→xanh; ảnh ngày/đêm đối chiếu P7. |
| G7 | Bốn sọc nhỏ hòa thành hồng. Canvas vẽ một lần hai mảng kem #FFF8EE/đỏ #D7261E và tip vàng6px. UV dùng chiều cao chung0–0,18m, không lặp dải màu ở chỗ ghép thân/antenna. | Test UV đỏ→xanh; crop3× phao Tam Bạc/phone/ngày, RGB trung bình các phần ba bbox. |
| G8 | registerLayer đặt enabled=true mặc định mỗi refresh. Cityx chỉ cập nhật dữ liệu; đổi ngôn ngữ phải cập nhật nhãn qua API đăng ký nhưng truyền lại trạng thái bật/tắt hiện tại. lastLargeFrame=0 xin redraw. | Tắt layer→đổi VI/EN→cityx load vẫn tắt: đỏ→xanh; kiểm DOM thật. |
| G9 | Card PC giữa màn che angler. Chuyển sang left50%+120/bottom120/transform none, co chiều rộng khi viewport nhỏ. | Bbox card và vertex projection angler tại1280×720 và1024×640: trong viewport, không giao nhau. |
| G10 | Lerp cả xyz sớm nâng phao khỏi mặt nước. X/z tiến về điểm bờ dưới đầu cần; y=surface+0,01 tới85%, chỉ nâng ở15% cuối. Run dùng lại ripple quanh phao hiện tại. | Fake surface ở0/.34/.7/.85/.9/1 đỏ→xanh; kiểm ripple/budget, ảnh kéo ngày/đêm. |
| G11 | Search80m để lại tên số. Tìm road tới150m, rồi nearest landmark từ tên VI/EN committed trong `js/landmarks.js`, tọa độ `LM_CENTROID`/`LM`. Rút cả từ/viết tắt suffix, không clip, thêm “ · 2” khi trùng, ≤30 codepoint. | Assert uniqueness/length/coverage; hai lần generator byte-identical. |
| G12 | Thẻ hiện ngay khi receipt tới che cá đang bay lên tay. Chuẩn bị thẻ ẩn, chỉ hiện khi result→ready sau1,2s; reduced motion hiện ngay. Recast/exit hủy pending. Lifetime8s từ lúc hiện. Phone thẻ nhỏ bên trái, dưới đường đầu và trên action. | Fake clock1199/1200ms + reduced motion; bbox và ảnh lift/card PC/phone. |
| G13 | Interaction gần hơn của check-in thắng câu cá từ3–4,5m. Fishing facing water±60° ưu tiên d=−1 trong4,5m. Authority/start radius3m giữ nguyên; ngoài3m chỉ đường tới stand. | Cạnh tranh với prompt d=.01 tại4,5/3,5/2,5/1m: đỏ→xanh. Không sửa job. |
| G14 | Rule cũ cố ý chừa joystick. Thêm body.hobby-active #joystick visibility:hidden trong CSS câu cá, dùng lifecycle class đã có. | Class active và gỡ sau close/stow/phone/teleport/destroy; computed visibility thật trên phone. |
| G15 | Stand target2m cách bệ lan can1,8m. Riêng Sông Tam Bạc targetwaterSD0,81m, lọc rounding≤0,87, mặt bệ riverbank rộng0,17m → khoảng hở0,63–0,70m. | Năm số đo trước/sau, toàn bộ stand collision, tia camera và ảnh PC. |
| G16 | Module/geometry/texture/shader lần đầu chỉ tạo khi nhấn câu. Khi tới30m, idle-load fish_world và compile vật liệu theo ánh sáng scene; TIER2/3 warm cả framebuffer và linear target. CSS vẫn chỉ tải khi HUD cần, remote vẫn riêng. | Test proximity/load-once/destroy/compiler; lazy request log và first-cast A/B+CPU profile. |

Lời nhắc “Tam Bạc về đêm” lúc10h thuộc `CHECKINS.tam_bac_night` và vòng addInteraction check-in có sẵn trong life2; UI thẻ stamp có nhãn “Ghé khi lên đèn” nhưng prompt ngoài phố không lọc giờ. G13 chỉ chỉnh fishing, để chủ sở hữu check-in xử lý riêng.

### Điểm câu, kiểm hình học và tên

Kết quả cuối: **125 điểm = 123 core + 1 cityx + 1 far**. Điểm far Lạch Tray vẫn chỉ là dữ liệu, không hiện layer/start khi chưa tải vùng. Kênh và Đồ Sơn không phát sinh điểm. Hồ Sen tăng từ 1 lên 11; hai hồ còn lại giữ nguyên số và tọa độ.

| Thủy vực | Core | Cityx | Far |
|---|---:|---:|---:|
| Sông Tam Bạc | 25 | 0 | 0 |
| Sông Cấm | 25 | 0 | 0 |
| Sông Lạch Tray | 0 | 0 | 1 |
| Hồ Bán Nguyệt | 2 | 0 | 0 |
| Hồ Sen | 11 | 0 | 0 |
| Hồ Tam Bạc | 25 | 0 | 0 |
| Hồ Tiên Nga | 10 | 1 | 0 |
| Sông Đào Hạ Lý | 25 | 0 | 0 |

Hồ Sen cuối (mét, x/z); “khôi phục” là ID không có trong tập base được cấp:

| ID | Stand (x, z) | Cast (x, z) | Trạng thái |
|---|---|---|---|
| `fish_ho_sen_m648_8571` | (-64.8, 857.1) | (-52.1, 866.6) | khôi phục |
| `fish_ho_sen_m605_8840` | (-60.5, 884) | (-44.8, 881.1) | khôi phục |
| `fish_ho_sen_m547_9155` | (-54.7, 915.5) | (-39, 912.6) | khôi phục |
| `fish_ho_sen_m489_9469` | (-48.9, 946.9) | (-33.2, 944) | khôi phục |
| `fish_ho_sen_m438_9745` | (-43.8, 974.5) | (-28.1, 971.6) | khôi phục |
| `fish_ho_sen_m366_10138` | (-36.6, 1013.8) | (-20.9, 1010.9) | khôi phục |
| `fish_ho_sen_m301_10492` | (-30.1, 1049.2) | (-14.4, 1046.3) | khôi phục |
| `fish_ho_sen_m274_8539` | (-27.4, 853.9) | (-26.3, 869.8) | khôi phục |
| `fish_ho_sen_m35_8523` | (-3.5, 852.3) | (-2.4, 868.2) | khôi phục |
| `fish_ho_sen_165_8509` | (16.5, 850.9) | (17.6, 866.8) | khôi phục |
| `fish_ho_sen_565_10474` | (56.5, 1047.4) | (43.9, 1037.7) | giữ |

Đã gỡ 58 đĩa trong danh sách 60, sau đó thêm lại hai đĩa có chứng cứ cột/vòm cổng ở góc máy thực. Vì vậy diff cuối gỡ ròng **56 đĩa cũ**. Hai ngoại lệ bắt buộc vẫn giữ: `fish_ho_sen_m598_8879` (đèn trước camera, cast −44,1/885) và `fish_ho_sen_m234_8536` (phao khuất thật trên GPU, cast −22,3/869,5). Đĩa xe 2,5 m, ground_local F12 và cityx Hồ Tiên Nga nguyên vẹn; `m431_9784`, `m279_10610` vẫn không được chọn.

Các ứng viên mới loại bởi **hình học thật** (đĩa quanh cast, bán kính 1,5 m):

| ID ứng viên | Cast / đĩa | Vật cản |
|---|---|---|
| `fish_song_dao_ha_ly_m12335_m6742` | (-1249.5, -674.2) | bụi hoa giấy `riverbank_bloom` |
| `fish_song_dao_ha_ly_m12314_34` | (-1247.2, 5.5) | bụi hoa giấy `riverbank_bloom` |
| `fish_song_tam_bac_m3532_m5824` | (-366.7, -573.9) | mái nhà/bè `riverbank_shacks` / `tb_shack` |
| `fish_song_tam_bac_m4991_m7972` | (-512, -787.9) | mái nhà/bè `riverbank_shacks` / `tb_shack` |
| `fish_song_tam_bac_m3521_m5784` | (-365.6, -569.9) | mái nhà/bè `riverbank_shacks` / `tb_shack` |
| `fish_song_tam_bac_m5229_m8322` | (-528.7, -817.3) | mái nhà/bè `riverbank_shacks` / `tb_shack` |
| `fish_song_tam_bac_m5161_m8265` | (-530.1, -818.8) | mái nhà/bè `riverbank_shacks` / `tb_shack` |
| `fish_song_tam_bac_m5143_m8218` | (-529.2, -816.3) | mái nhà/bè `riverbank_shacks` / `tb_shack` |
| `fish_song_tam_bac_m5038_m8037` | (-516.7, -794.4) | mái nhà/bè `riverbank_shacks` / `tb_shack` |
| `fish_song_tam_bac_m4745_m7613` | (-488, -752.9) | mái nhà/bè `riverbank_shacks` / `tb_shack` |
| `fish_song_tam_bac_m4703_m7546` | (-483, -745.1) | mái nhà/bè `riverbank_shacks` / `tb_shack` |
| `fish_song_tam_bac_m3884_m6359` | (-401.9, -627.4) | mái nhà/bè `riverbank_shacks` / `tb_shack` |
| `fish_song_tam_bac_m3628_m5953` | (-376.3, -586.8) | mái nhà/bè `riverbank_shacks` / `tb_shack` |
| `fish_ho_sen_m540_9194` | (-38.3, 916.5) | cột `props_furniture`, góc yaw +0,12, hit 1,40 m |
| `fish_ho_sen_m402_9942` | (-24.5, 991.3) | vòm `hosen_arches`, góc yaw +0,12, hit 8,65 m |

`riverbank_bloom` là tên mesh hoa giấy, không phải hiệu ứng bloom quang học. Những ID Tam Bạc đổi do dịch stand và chọn lại theo spacing không đồng nghĩa bị loại: generator vẫn duy trì 25 điểm sông Tam Bạc. Hai ứng viên Hồ Sen mới loại vốn không nằm trong tập 11 đã chọn, nên không làm đổi byte của kết quả cuối.

Quét phi nước ở **TIER 0/2/3**: mỗi tier có **124 điểm đang hoạt động + 57 ứng viên Hồ Sen còn hợp lệ**, 0 lỗi ground trên mặt nước, xe đỗ, thân cây, stand collision và camera-ray. Stand không bị resolver dịch (max 0 m). Camera dist 6/pitch 0,22 thử cả yaw theo cast và yaw thực +0,12; ray tới thân phao bỏ riêng water/sky_dome/horizon_ground, giữ mesh đất/tường/cột/cây/nhà. Scene phục hồi toàn bộ instance matrices để culler không giấu vật cản; cityx tile 3,−1 đã tải. `final-audit-t{0,2,3}.json` giữ cả negative controls có vật cản; `spot-validation.json` lọc tập cuối bằng tọa độ/đĩa exclusion, không gọi các negative controls là điểm đạt.

Hai lần `node tools/gen_fish_spots.mjs` cho byte giống nhau; SHA-256 `6eeae5b92d9bc91f43f2ea190663a2b9baea6624a15a1ec70ef73182958f7e4b`. Bằng chứng `generator-1.log`, `generator-2.log`, `spot-validation.json`; kiểm Hồ Sen≥3 trong `tests/j12a_spots.test.mjs` và `j12aFF_spots.test.mjs`.

Tên: **119/125 (95,2%)** dùng đường hoặc địa danh: 92 đường trong 80 m, 4 đường 80–150 m, 23 địa danh; 6 tên legacy có nghĩa giữ nguyên. **125/125 không còn tên số thuần**, duy nhất mỗi thủy vực, ≤30 codepoint VI. Dữ liệu road từ `ROADS_DT.name`; fallback VI/EN từ registry `js/landmarks.js`, vị trí `LM_CENTROID`/`LM`. Bản base thực tế có 26 tên số và 89 tên mô tả trên 115 điểm (ngược số lượng trong finding); `names.json` ghi nguồn/khoảng cách từng tên. Một số địa danh dự phòng cách xa bờ và suffix viết tắt còn khô; chưa bịa tên phố mới.

### Stand sát bờ (G15)

Khoảng hở dưới đây từ tâm stand tới mặt bệ lan can: waterSD trừ bề rộng bệ 0,17 m trong `js/riverbank.js`. Dùng cùng số đo hình học, không suy từ ảnh. Hai hàng cuối có ID thay đổi theo tọa độ sinh mới; hàng cuối là cặp điểm được chọn gần nhau trong cùng đoạn bờ, không phải một điểm chỉ tịnh tiến.

| Điểm sau sửa | ID trước (nếu khác) | Trước (m) | Sau (m) |
|---|---|---:|---:|
| `tam_bac_ke_1` | — | 1.822 | 0.684 |
| `tam_bac_ke_2` | — | 1.865 | 0.649 |
| `tam_bac_ke_3` | — | 1.803 | 0.687 |
| `fish_song_tam_bac_m15155_4429` | `fish_song_tam_bac_m15149_4439` | 1.815 | 0.650 |
| `fish_song_tam_bac_m15065_3368` | `fish_song_tam_bac_m15307_3510` | 1.810 | 0.686 |

Ảnh PC `after-t0-pc-tam-bac-day-float.png` và `after-t0-pc-tam-bac-day-lift.png` cho stand/camera sau sửa. Toàn bộ điểm đã chạy lại stand collision và camera-ray sau khi đổi offset.

### Kiểm thử và lỗi môi trường

Test hành vi dùng **cùng byte mã test** trên base và sau sửa (`behavior-test-hashes.json`): **27 ca: 1 đạt / 26 trượt → 27 đạt / 0 trượt**. Các finding bắt buộc G2/G3/G4/G5/G6/G8/G10 đều đỏ trước rồi xanh sau. Commit test đầu `4e330d8`; các test sâu thêm khi kiểm ảnh/driver phát hiện sai lệch cũng commit riêng trước sửa: `f2af3e5` (cascade hero), `8c11f51` (UV phao), `da46713` (prime renderer). Log riêng `before/after-g6-cascade.log`, `before/after-g7-uv.log`, `before/after-g16-prime.log`; log cùng bộ cuối `before/after-final-behavior.log`. Test G12 hủy thẻ khi recast đã đạt trên base và tiếp tục đạt, không gọi đó là hồi quy từng thất bại.

| Lệnh | Kết quả cuối | Bằng chứng |
|---|---|---|
| `node --test tests/j12a_*.test.mjs tests/j12aF_*.test.mjs tests/j12aFF_*.test.mjs tests/life2.test.mjs tests/discover.test.mjs tests/act_style_b_hobby.test.mjs tests/act_compact.test.mjs` | 109 ca: 107 đạt, 1 lỗi thiếu Git, 1 skip asset | `final-focused.log` |
| `node --import ./tests/net/register.mjs --test tests/net/fixride.test.mjs tests/j12a_hold.test.mjs` | 7 ca: 4 đạt, 3 skip asset full/N2 | `final-hold.log` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs` | 933 ca: 920 đạt, 7 lỗi môi trường, 6 skip | `final-all.log` |
| `node tools/waterbfs.mjs` | Đạt các tuyến; exit 0 | `waterbfs.log`, `water_debug.png` |
| `node --test tests/j12aF_alloc.test.mjs tests/j12a_fish_state.test.mjs` | 11/11; guard chạy trên bản CRLF thật của mọi fish module, thêm kiểm LF và heap sau warm-up | `final-allocation-crlf.log` |

Bộ toàn bộ trên nguồn base được cấp: 903 ca, 889 đạt, 8 trượt, 6 skip (`base-all.log`). Bảy lỗi dưới đây có cùng nguyên nhân trên base và sau sửa, không thay test để né lỗi:

| Test | Nguyên nhân môi trường |
|---|---|
| `act_compact`: activities retain actual state counts | `git show 74050a34` thiếu object, đúng lỗi đã được nêu trong giao việc |
| `ld_invite`: first page code transfer delta | Thiếu object `4c29ddead…` để lấy byte nguồn đối chiếu |
| `ld_queue_frontage` | Không có gói `ws` trong hộp |
| `ld_queue_server` | Không có gói `ws` trong hộp |
| `preship_fixset`: rollback SQL on PostgreSQL | Không có `@electric-sql/pglite`, không có server node_modules |
| `tour_overlay_policy` | Test cứng `C:/Program Files/Google/Chrome/Application/chrome.exe`, hộp chỉ có `/usr/bin/chromium` |
| `ui3_brand` | Không có gói `sharp` |

Lỗi thứ tám trên base là chữ lỗi mã hóa `C?u ??t` trong KNOWLEDGE; sửa thành `Cầu Đất` làm kiểm sổ tay UTF-8 đạt. Không cài gói, không sửa package/test ngoài allowlist. `test-summary.json` ghi hash log, số ca và tên từng lỗi.

### Số đo HUD, phao và budget

Pill phone 390×844: tên core dài nhất được thử là **“Hồ Sen · Đường Vòng Hồ Sen · 2”**, hiển thị **“Đường Vòng Hồ Sen · 2”**; cityx là **“Hồ Tiên Nga · Phố Tiên Nga · 2”**, hiển thị **“Phố Tiên Nga · 2”**. Cả hai cao **44 px**; tên/mồi đều cao 20 px, cùng y, không tràn viewport và không có “· Mồi 77” mồ côi. DOM dùng tên thật từ kết quả generator, không thay CSS khi đo.

Hero ngày/đêm: title `700 18px/24px Baloo 2`, meta `500 13px/18px Be Vietnam Pro`, màu ink-2 theo theme; nút **200×48 px**, `600 16px/20px`, icon 18. Meta đo thật “Câu cá · 407 m”; test VI/EN kiểm cả “Fishing · 0 m” trong fixture. Map destination DOM: **“Câu cá” / “Fishing”**, không còn river/lake/canal. Tắt fishing layer rồi đổi VI→EN vẫn tắt; cityx được test bằng callback frame với state thật của registerLayer mock (`after-ui.json`, `j12aFF_directory.test.mjs`).

Phao Tam Bạc phone/ngày: bbox thân+antenna **3,74×18,70 CSS px**. Crop 3× đã xem thấy ngọn đỏ và thân kem tách được. RGB trung bình phần ba trên/dưới bbox (kể cả pixel nền/khử răng cưa): trước **(152,83;147,42;138,46) / (188,83;162,96;157,96)**; sau **(149,07;130,33;116,03) / (138,10;138,13;127,00)**. Đây là số đo screenshot, không phải màu vật liệu; script `pixels.py`, dữ liệu `float-colour.json`. Quầng TIER3/21h/PC1280×720 có kích thước chiếu **10,288 CSS px**, trong khoảng yêu cầu 10–14; không dùng màu bloom SwiftShader để kết luận mỹ thuật GPU.

Budget lấy chênh lệch cùng scene khi bật/tắt nhóm câu, ba cặp ổn định ở pha floating ban đêm. Đây là kiểm ngân sách hình học/draw được giao, không phải kết luận FPS trong hộp. Node còn kiểm pha catch, buffer reuse và ripple trong run.

| TIER | Own calls / tris | Trần own | Remote cap | Remote calls / tris |
|---|---:|---:|---:|---:|
| 0 | **4 / 250** | 4 / 600 | 2 | **3 / 304** |
| 3 | **4 / 402** | 6 / 2.000 | 8 | **3 / 2.144** |

Remote không có trần tris trong yêu cầu, giữ nguyên code/geometry từ base. Run ripple dùng cùng geometry/material của bobber, không thêm mesh/call; khi progress≤0,85, node fake surface xác nhận y=surface+0,01, sau đó mới nâng. Ring ở surface+0,03 và polygonOffset không tắt depthTest.

### Ảnh đối chiếu và tự phê bình

Ảnh dưới `/work/evidence/quality/`; `quality-index.json` ghi đầu vào/crop/hash của **22 PNG ghép đôi**. Bản chụp đầy đủ sau sửa giữ riêng theo `after-t{0,3}-{pc,phone}-{tam-bac,ho-sen}-{day,night}-float.png`; Tam Bạc thêm `-reel`, `-lift`, `-card`. Ảnh PC1280×720 và phone390×844 chỉ dùng chức năng/mỹ thuật; đo G16 dùng viewport320×180.

- Phao: `g7-float-before-after.png`, `g7-float-P6a.png`, hai `crop-*-t0-phone-float-3x.png`.
- Quầng đêm: `g4-glow-before-after.png`, `g4-glow-P6a.png`.
- Kéo phao: `g10-reel-{day,night}-{before-after,P6a}.png`.
- Pill: `g5-pill-before-after.png`, `g5-pill-P6a.png`.
- Hero: `g6-hero-{10,21}-{before-after,P7}.png`.
- Thẻ PC: `g9-card-{day,night}-{before-after,P5}.png`; thẻ phone `g12-phone-{day,night}-P5.png`.
- Nhãn bản đồ: `g3-map-label-before-after.png`, `g3-map-label-P7.png`. P7 không có artboard destination card, nên ảnh này đối chiếu với vùng pin/danh mục P7 và ghi rõ giới hạn.

Theo P6a, hai mảng phao nay đọc được trên phone; quầng được tách khỏi readability scale và ring không bị nâng cùng phao khi kéo. HUD vẫn dùng progress ring/Space chip đã được chủ dự án quyết định ở J12aF, không thêm sức cá/độ dài dây không có authority. Trên CPU, nước/ánh sáng và độ gắt của ring vẫn khác artboard; không sửa toàn cảnh hay loại điểm theo sai số depth SwiftShader.

Theo P7, hero bớt lấn tiêu đề mục: nút 16 px/48 px, title18 và meta13; tên dài được xuống dòng nên thẻ cao hơn mẫu tên ngắn, nhưng không còn nút full-width chữ 24 px. Nhãn ghim vẫn dùng artwork P7 đã có; tắt layer được giữ. Tên địa danh giúp bỏ số thuần, dù các suffix viết tắt và landmark cách xa bờ chưa tự nhiên bằng một tên địa phương được biên tập thủ công.

Theo P5, tranh cá/loài/nơi/giờ giữ đúng dữ liệu có thật và palette ngày/đêm. Thẻ phone hẹp hơn artboard để tránh người câu; tranh thu còn104×65, ít nổi bật hơn mẫu. Thẻ PC chuyển sang phải theo G9; cả hai đợi cá tới tay rồi mới hiện. Không thêm cân nặng/độ hiếm/giá bán/nút thả cá không được economy cung cấp. Cá 3D trong lift vẫn nhỏ ở góc máy xa; vòng này giải quyết vật cản từ UI, không tăng kích cỡ cá hay đổi pose đã được duyệt.

### Thẻ và vòng đời phiên (G9/G12/G14)

Đo với camera mặc định dist6/pitch0,22; bbox angler lấy tất cả vertex đã skinning của mesh nhân vật đang hiện, không lấy bounding box ở bind pose và không tính cần câu. Tất cả thẻ nằm trọn viewport và không giao bbox người câu:

| Viewport | Thẻ (x, y, w, h), px | Angler (left, top, right, bottom), px | Giao nhau |
|---|---|---|---|
| 1280×720 | (760.00, 410.00, 360.00, 196.00) | (600.14, 402.56, 680.47, 587.06) | không |
| 1024×640 | (632.00, 330.00, 360.00, 196.00) | (480.11, 357.83, 544.38, 521.83) | không |
| 390×844 | (8.00, 486.62, 131.00, 163.00) | (148.27, 471.90, 242.44, 688.16) | không |

Phone: đầu angler ở y≈471,90, thẻ bắt đầu y486,63, dưới đầu và bên trái thân; thẻ kết thúc y649,63, trên cụm action. Card được chuẩn bị lúc catch nhưng ẩn tới result→ready ở1,2 s; ảnh `-lift.png` tại0,6 s cho thấy cá bay về tay trước khi card hiện. Reduced motion hiện ngay theo cùng cờ mà mesh dùng. Fake clock kiểm1199/1200ms và tuổi thẻ8s sau lúc hiện.

Browser kiểm joystick có `visibility:hidden` khi `body.hobby-active` bật; class được gỡ sau **close, stow, phone, teleport, destroy**. Dùng cùng cơ chế body-class của kite (`kite-active`) nhưng giữ class lifecycle câu cá sẵn có, không sửa kite/touch-fit. Các ca thiếu mồi/thoát/cleanup cũ tiếp tục qua bộ J12a/J12aF.

`play.mjs` dùng clock solo điều khiển để đi đủ các pha thật (command cast/reel và receipt của life2 solo); chỉnh progress0,34 riêng ở frame chụp G10, rồi tiếp tục input/step tới receipt. `measure.mjs` stub receipt chỉ để đo layout/budget, không dùng làm bằng chứng authority. Không có máy chủ game trong hộp; server/hold/hook không đổi.

### Nạp sớm và lần thả đầu (G16)

Trong bán kính30 m mới idle-load `fish_world.js`, dựng geometry, compile theo ánh sáng scene và khởi tạo texture. TIER2/3 compile thêm biến thể linear render target; một lần vẽ scissor/viewport ở ngoài framebuffer làm nóng buffer/pipeline, không hiện props/pose. Target/viewport/scissor/autoClear/shadow được phục hồi bằng finally, kể cả lỗi driver. Destroy khi compile còn pending không upload texture đã dispose. Test compiler/live lights/disposal/render-state đỏ→xanh.

Request log: ở quảng trường xa điểm câu, **không có fish_world, fish_remote hay hobby-world.css**. Tới cách stand29 m, chỉ có **fish_world.js**; CSS tới lúc HUD hiện mới tải, remote vẫn theo nearby casts. Không tạo key localStorage mới.

A/B TIER0, SwiftShader, viewport320×180, một Chrome, không chạy suite CPU song song: `readPixels` làm rỗng việc GPU trước start/cast và đồng bộ sau từng draw. Không dùng `gl.finish()` đơn thuần hoặc thời gian screenshot làm số đo. Dữ liệu `before/after-frame-timing.json`, trace `*.cpuprofile.gz`, driver `timing-frame.mjs`.

| Số đo trong hộp | Base | Sau sửa |
|---|---:|---:|
| Start API sau khi đã đứng gần điểm | 99,6 ms | **8,1 ms** |
| Frame thả đầu, đồng bộ readPixels | 881,1 ms | **592,0 ms** |
| Ba frame kế tiếp | 581,3 / 500,9 / 524,9 ms | 602,3 / 522,5 / 593,2 ms |
| Frame đầu trừ median ba frame sau | 356,2 ms | **-1,2 ms** |
| Shader program mới trong lần thả đầu | 2 | **0** |

Đây là bằng chứng tương đối cho phần khởi tạo một lần, không phải FPS/gameplay performance trên GPU thật. Chênh lệch −1,2 ms nằm trong dao động phép đo, không có nghĩa là công việc khởi tạo có thời gian âm. Các số ban đầu chưa làm rỗng hàng đợi được giữ ở `*-frame-timing-undrained.*`, không trộn vào bảng. Lần batch QA cũ bị ngắt giữa TIER3 phone đã được chạy tiếp; ảnh/log dang dở giữ dưới `interrupted-*`. Hai browser boot tạm chồng khoảng11 s khi khởi động lại batch đã bị dừng; mọi số đo G16 và lượt QA cuối chạy lại tuần tự.

### Điều kiện máy chủ QA và request bị hủy

Lần kiểm đầu với mọi response `Cache-Control: no-store` có `ERR_ABORTED` ở GLB ngay lúc boot, dù worker nhận đủ byte và `assetFetchLog.error=null`. Không quy chúng cho teardown, không bỏ qua trong thống kê. Ví dụ N1_Nam đủ5.933.100 byte, lechan đủ554.348 byte; raw CDP cũng báo canceled. Header Content-Length, Connection:close và trì hoãn response không khắc phục.

Đã tách hàm fetch stream nguyên bản từ `js/assets.js` ra **trang trống không tải game/render/fishing**, 12 request mỗi biến thể. Kết quả:

| Phép thử | Nhận đủ byte | ERR_ABORTED |
|---|---:|---:|
| no-store, worker stream, có CDP phụ | 12/12 | 2 |
| no-store, main stream, có CDP phụ | 12/12 | 8 |
| no-store, worker stream, bỏ CDP phụ | 12/12 | 6 |
| no-store, main stream, bỏ CDP phụ | 12/12 | 11 |
| no-store, worker arrayBuffer | 12/12, ở cả hai lượt | 0 |
| **public,max-age=3600**, worker stream / main stream / arrayBuffer | **36/36** | **0** |

Worker ghi nhận0 lần gọi AbortController.abort; các lỗi xảy ra trước lúc terminate worker/đóng browser. Đây là tương tác stream/no-store trong Chromium của hộp, độc lập với sửa câu cá. Chẩn đoán: `network-repro.mjs`, `network-repro.json`, `network-repro-no-cdp.json`, `network-repro-cache.json` và log tương ứng.

Máy chủ QA cuối trả **public,max-age=3600 cho asset tĩnh**, giữ **no-store cho JS/CSS**. Đây là policy asset hợp lệ: `tools/ops/cf_r2_sync.mjs:44` của repo đang đưa asset lên CDN với `public,max-age=31536000,immutable`. Mỗi driver vẫn mở browser/profile/context mới, service worker bị chặn; không tận dụng cache của một lượt trước và không lọc lỗi mạng. Cùng nguồn/asset được chạy lại toàn bộ ma trận; không sửa `js/assets.js`, loader, server hay policy sản phẩm. Các log cũ giữ trong `nocache/`, không bị dùng làm log “0 lỗi”. Driver còn chờ ảnh HUD decode ở vòng thời gian giả để việc chuyển phase tức thì không tự hủy request icon đang tải.

### Nghiệm thu browser cuối và bàn giao

Ma trận cuối dùng cùng code đã đóng băng, asset cacheable hợp lệ và browser/context mới cho từng driver. **16/16 ca** Tam Bạc + Hồ Sen phục hồi `fish_ho_sen_m648_8571`, ngày/đêm, PC/phone, TIER0/3 đi đủ start→cast→bite→hook→reel→catch→recast. **4/4** kiểm bổ sung bấm lại sau catch300ms chuyển result→casting, đóng thẻ. Thẻ ẩn trong lift, hiện sau1,2s; bbox/joystick/budget giữ kết quả đã nêu.

| Nhóm phiên cuối | Ca chơi | Pageerror | Console error | Request hỏng |
|---|---:|---:|---:|---:|
| after-t0-pc | 4/4 | 0 | 0 | 0 |
| after-t0-phone | 4/4 | 0 | 0 | 0 |
| after-t3-pc | 4/4 | 0 | 0 | 0 |
| after-t3-phone | 4/4 | 0 | 0 | 0 |

Ba phiên auditTIER0/2/3, hai phiên đo DOM/budget, UI VI/EN và timing sau sửa cũng **0 pageerror, 0 console.error, 0 HTTP≥400, 0 requestfailed**. Không cần miễn trừ ERR_ABORTED ở các phiên cuối. `browser-summary.json` ghi từng case, hash log và hash7 nguồn được tải; `spot-validation.json` ghi hash audit cuối. Lượt timing base/sau đều dùng cùng policy cache. Các số no-store cũ được giữ trong `nocache/`, không phải kết quả nghiệm thu cuối.

Driver từng bị chờ vô hạn ảnh `C_map_station-128.webp` có loading=lazy ở màn ẩn khi chờ tất cả document.images. Đã thu phạm vi decode về `#hobbyHud img`, hủy lượt chưa hoàn tất và chạy mới PC TIER0; `cache-play.mjs.log` giữ lần hủy chủ động, `cache-final-t0-pc.log` là lượt đạt thay thế. Đây là sửa driver ngoài repo, không sửa logic game hoặc lọc lỗi. Các request SVG bị hủy lúc teardown/chuyển phase quá nhanh trong các log cũ vẫn giữ nguyên dưới `nocache/`; không gộp chúng vào số0 của lượt mới.

Phạm vi cuối: **20 tệp đều thuộc allowlist**, không asset/GLB/package/symlink/đường dẫn bảo vệ; `scope-audit.json` kiểm cả trailer tác giả và các vùng hold/kite/map2/server/net nguyên vẹn. `git diff --stat a493d177` không chạy được vì object thiếu; `requested-base-diff.log`/`git-environment-proof.json` giữ lỗi thật, `final-diff-stat.txt` đối chiếu cây gốc được cấp7c179b0. Không tạo ref giả. Bằng chứng chỉ trong `/work/evidence/j12aFF/` và `/work/evidence/quality/`, dưới50MB (`evidence-size.json`); không push/deploy.

Claude cần kiểm trên host: phao đỏ/kem, glow và ring tại **tất cả11 điểm Hồ Sen trong bảng**, đặc biệt10 điểm khôi phục, ở TIER0/2/3, ngày/đêm; bloom/bite dip với GPU thật; lượt cá bay lên tay và thẻ PC/phone; stand sát lan can ở Tam Bạc; first-start/first-cast trên RTX4060; hold/full/N2 với asset đầy đủ; chạy lại các test thiếu dependency/Git và đối chiếu diff đúnga493d177. Artefact depth riêng của plane nước rất rộng trên SwiftShader **không là lý do loại điểm hay NO-GO**.

STATUS: GO
