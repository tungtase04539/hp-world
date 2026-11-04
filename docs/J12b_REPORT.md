# J12b — Diều trong thế giới Hải Phòng

Diều được thả ngay tại địa điểm thật, có cánh giấy/khung tre/đuôi, dây võng nối bàn tay, gió chung, lái trái/phải, nhả/thu dây, mất gió và vướng cây/nhà. HUD nhỏ thay cho bầu trời 2D; bay tối và gió yếu được phép khi trời khô. Không mất vật phẩm khi hạ hoặc vướng.

## Phạm vi và nguồn nền

Hộp nhận một commit nền tổng hợp `9f56eea`; đối tượng Git `3df64070` không có trong bản sao. Vì vậy bằng chứng diff dùng `9f56eea`, là toàn bộ cây nền được cung cấp. Không push, deploy, sửa rig/LIFE2 closure/main/map/terrain/trees/fishing hay file cấu hình bảo vệ.

- Generator/data: `tools/gen_kite_spots.mjs`, `tools/data/kite_spots_exclude.json`, `js/shared/kite_spots.js`, `js/hobby/kite_obst.js`.
- Gió/mô phỏng: `js/shared/kite.js`, `js/hobby/kite_sim.js`.
- Client: `js/hobby/kite_install.js`, `kite_session.js`, `kite_camera.js`, `kite_world.js`, `kite_mesh.js`, `kite_design.js`, `kite_hud.js`; `css/ui3/kite-hud.css`.
- Tích hợp: đúng hai dòng mới trong `js/dot2.js`; server chỉ thêm import sau dòng 4 và sửa các dòng nhánh kite được giao.
- Kiểm thử: bốn `tests/j12b_*.test.mjs`, `server/test/kite_lease.test.js`; tài liệu này và phần J12b nối cuối `KNOWLEDGE.md`.
- Ngoại lệ được chủ dự án cho phép ở quyết định cuối: biểu thức `kiteWeatherOk` trong `js/shared/life2.js` và kỳ vọng tương ứng trong `tests/life2.test.mjs`, `tests/act_style_b_hobby.test.mjs`, `server/test/life2.test.js`; 11 SVG/PNG dùng thật dưới `assets/uikit/activities/`.

## Địa điểm và vật cản

**65 điểm: 26 core, 39 cityx; 24 khu tên khác nhau (12 khu có core).**

| Khu | core | cityx |
|---|---:|---:|
| Quảng trường Nhà hát lớn | 1 | 0 |
| Bãi cỏ Cầu Hoàng Văn Thụ | 4 | 0 |
| Công viên Phố Cầu Bính | 0 | 4 |
| Bãi cỏ Phố Cầu Bính | 0 | 3 |
| Bãi ven sông Tam Bạc | 0 | 4 |
| Công viên Đường Lê Thánh Tông | 0 | 4 |
| Công viên Đường Lê Hồng Phong | 0 | 3 |
| Bãi cỏ Phố Lạch Tray | 2 | 2 |
| Bãi cỏ Phố Trần Nguyên Hãn | 0 | 3 |
| Công viên Phố Trần Nguyên Hãn | 0 | 1 |
| Công viên Phố Lạch Tray | 0 | 4 |
| Bãi cỏ Đường Lê Quang Đạo | 0 | 4 |
| Bãi ven sông Cấm | 4 | 0 |
| Vườn hoa Nguyễn Du | 4 | 0 |
| Vườn hoa An Biên | 1 | 0 |
| Vườn hoa Tố Hữu | 4 | 0 |
| Công viên Phố Lê Lai | 0 | 3 |
| Công viên Phố Bạch Đằng | 0 | 3 |
| Vườn hoa Nguyễn Bỉnh Khiêm | 2 | 0 |
| Bãi cỏ Phố Bạch Đằng | 0 | 1 |
| Công viên Phố Nguyễn Đức Cảnh | 1 | 0 |
| Vườn hoa Nguyễn Văn Trỗi | 1 | 0 |
| Vườn hoa Kim Đồng | 1 | 0 |
| Bãi cỏ Phố Lê Lai | 1 | 0 |

Lưới 6 m; đất khô, cao ≥1 m; đĩa trống ≥12 m; điểm cách nhau ≥40 m; ≤4 điểm/khu; sector gió nền (1,.3), ±60°, 10–55 m không có vật cản cao >10 m. Đường bao `LM_POLY.square` là sân lát, không phải tòa nhà. Sân opera lấy đĩa 55 m dịch 9 m theo hướng mặt tiền, đúng cách world dựng sân. Bán kính tối đa chứng minh là 39,5 m vì `waterSD` chỉ chính xác tới 40 m. Cityx kiểm thêm dải chuyển tiếp địa hình. Cityx không hiện prompt/directory nếu URL không bật cityx.

Bảng vật cản mỗi điểm: 24 phương ×12 vành, bán kính ngoài 5…60 m, Uint8/base64, đơn vị 0,5 m. Giá trị max bảo thủ trên ô: footprint `heightOf+PARAPET_H`, địa danh 20 m, lòng đường+vỉa+1 m cao 8 m. Khi bay còn đối chiếu mái runtime và `trunkNear(...,3.5)` → nền+9 m. Sentinel mái -1 là không có vật cản.

695 ứng viên bị loại theo phép đo cây runtime; lý do cụ thể nằm trong JSON exclusions và `tree-candidates.json`/`square-tree-all.json`. `tree-final.json`: 26/26 core qua tâm không cây trong 8 m, sector 2 m ≤6 mẫu cây, dịch chuyển sau teleport ≤0,5 m. Cityx mới kiểm dữ liệu Node, chưa có lượt cây runtime với cityx bật.

**Xung đột tại alias square:** không có ứng viên opera đáp ứng đồng thời tiêu chí cây và cách tọa độ legacy ≤60 m. Khảo sát dày 1 m cũng không tìm được điểm như vậy. Chọn điểm hợp lệ trên lưới tác giả `(-6,91), r=13`, cách legacy 66,91 m, và giữ id `square` theo yêu cầu discover bắt buộc. Lease vẫn chấp nhận vòng 85 m cũ quanh `(60,80)`. Đây là lệch có chủ đích khỏi giới hạn ghép alias 60 m, chưa coi là đã được nghiệm thu; bằng chứng `square-compatibility.json`. `river`/`lechan` vẫn có alias legacy 85 m, không ép tạo điểm không đạt.

## Gió và chuyến bay

Thời gian online lấy `net.weatherClock().now`, solo dùng `Date.now()`. Hướng chuẩn hóa windVector (mặc định 1,.3), xoay thêm `35°sin(2πt/600000+1.1)+10°sin(2πt/97000)`. Tốc độ:

`(1.2+10w+1.8b+0.8·ven_nước) × (1+0.18sin(2πt/11000)+0.10sin(2πt/3700+1.3))` m/s.

`b=sin²(π(h−12)/6)` trong 12–18 h, ngoài bằng 0. Sky gate chỉ loại precipitation>.15, showers/thunderstorm; không chặn giờ hoặc gió thấp.

Dây 3…60 m; nhả +3 m/s, thu −2,5 m/s. W hiệu dụng = ms + tốc độ thu thực; khi chạm giới hạn dây không còn tăng gió giả. Wmin=2,5, Wmax=9. θeq=`clamp(.15+.9(W−2.5)/6.5,0,1.35)·cos(φ)^.7`; bám với hệ số .8; φ chặn ±1,25; lái tốn .15|steer| rad/s; sway nhỏ; nhả dây giảm góc thêm .008×tốc độ nhả. Phóng L=5, θ=.3; sau 3 s chưa vượt .34 rad thì rơi, chỉ gió/thu dây đủ mạnh mới cứu. Gió thấp 1,2 s → stall, thêm .35 s → falling; tốc độ rơi −(.35+.2θ). Cao <.8 m → landed; dưới obstacleTop+.6 → tangled.

Hạ/vướng thu lại 2 s và chờ 5 s kể từ khi kết thúc trước lần phóng tiếp. Các lối thoát thường thu 1 s. Đổi cảnh/mount/teleport/destroy ẩn ngay. Một endFlight dọn pose, hold, HUD, camera/FOV, timer; lease pending hoàn tất trước kite_stop duy nhất. Theo dõi cả cờ body của nội thất/nhà vì main không gọi frame/pose trong các cảnh đó. Điện thoại khay kiểm cả sự kiện phone-open và DOM hidden.

Điểm cao nhất là độ cao trên nền thật. Bay liên tục ≥10 m trong ≥8 s phát đúng một experience-complete và resident signal; kết thúc ghi best/flights/lastKite. Camera boom 9 m/pitch .12, nhìn 45% về diều; FOV thích ứng 60…100° để giữ cả chân người và diều trong khung ở dây dài, nhường kéo camera 1,5 s và phục hồi khi kết thúc. Đầu boom tránh thân cây trong 3,5 m bằng góc lệch gần nhất ±15°…±90°, giữ nguyên chiều dài 9 m; điểm đứng sạch cây 8 m chưa đủ để camera 9 m thoáng.

## Hook và multiplayer

J12a chưa có trong nhánh này. Đã kiểm cả hook giả và fallback thực:

- `setHold` tùy chọn; `palmWorld('R',out)` được dùng cả khi hàm trả void; thiếu hook bắt đầu dây ở local `(-.22,1.18,.38)`, tay dùng idle clip.
- `count` tùy chọn; solo đọc save hiện hữu, online đọc GET items. Không thêm/ghi khóa localStorage.
- `progress/recordProgress` tùy chọn; fallback RAM, không hứa lưu sau tải lại.
- `useKite(provider)` được gọi khi có; standalone GET remote mỗi 3,5 s chỉ trong chuyến bay. Legacy closure vẫn tồn tại như hợp đồng; park/garden QA cách mọi legacy field >85 m. Square prompt mới thắng tại tâm mới.

Lease kite gửi mỗi 3,5 s, dây làm tròn; thất bại tự kết thúc. Remote lấy cùng gió/đồng hồ và góc cân bằng, một InstancedMesh và một LineSegments, gần nhất ≤220 m, caps 2/4/6/8. Loại instance ra khỏi tầm khi người chơi di chuyển, hết dữ liệu sau 12 s. Chưa đồng bộ steering/mode; cần cột schema riêng. Progress diều chưa có persistence server.

## Hình ảnh và ngân sách

Nguồn: **Claude Design, Phố Cảng, self-made**, MANIFEST/DECISIONS và P4/P6b/P7. 11 asset sao chép nguyên byte, mỗi file <200 KB; SHA-256 và đường dẫn nguồn trong `design-provenance.json`. Không ảnh chụp có bản quyền, thương hiệu hay font mới. Không chữ Việt trong SVG text.

Phượng/én giữ đúng outline/skin được giao; `life2_kite_song` ánh xạ cánh én theo legacyItemId của bộ thiết kế. Sao cảng giữ hình vàng phẳng theo quyết định chủ dự án, không nhầm với mẫu diều sáo mới. CanvasTexture 256 ở TIER0–1 và 512 ở TIER2–3 theo P4 (thay yêu cầu 256 chung ban đầu). Bề ngang cánh thực khoảng 1 m; đuôi theo kites.json: phượng 3,6 m, én 2,4 m; sao cũ 3,5 m. 16 đoạn ribbon cập nhật tại chỗ, thanh tre cùng geometry/material. Dây 32 điểm preallocated.

Lantern: billboard cộng sáng + tâm tự phát sáng, chung mesh cánh/đuôi; TIER0 chỉ billboard. Shader lantern bỏ tone mapping và nguồn sáng, không có Light; tăng sáng smoothstep NIGHT_U .5→.8. TIER≥2 dùng bloom sẵn của thế giới. HUD dùng token/font/icon UI3, ngày/đêm, VI/EN, reduced motion, nút ≥44 px. Coach không liên quan và thông báo địa danh không che HUD lúc bay.

| TIER | Own calls | Own triangles | Remote calls / cap | Remote triangles | Nguồn |
|---:|---:|---:|---:|---:|---|
| 0 | 2 | 40–50 (phượng 40) | 2 / 2 | 192 | Đo phượng + remote 3 cặp; mẫu khác đếm geometry |
| 1 | 2 | 48–208 | 2 / 4 | 392 | Đếm geometry |
| 2 | 2 | 92–362 | 2 / 6 | 852 | Đếm geometry |
| 3 | 2 | 92–362 (phượng 142) | 2 / 8 | 1136 | Đo phượng + remote 3 cặp; mẫu khác đếm geometry |

Hai phép đo phượng và remote ở TIER0/3 là chênh lệch renderer cùng scene/camera, ba cặp visible/hidden; các mẫu/TIER khác được đếm trực tiếp từ geometry; **không dùng SwiftShader để kết luận FPS/thời gian khung hoặc hiệu năng GPU**. `geometry-budget.json` liệt kê từng mẫu; `budget-tier0.json`/`budget-tier3.json` chứa số thô. TIER3 có lỗi asset nền full thiếu trong hộp, không do diều; ngân sách hình học vẫn đo trực tiếp. Phải xác nhận lại lượt sạch lỗi với asset full trên host.

## Bằng chứng trình duyệt và thiết kế

Trình duyệt Chromium CPU/SwiftShader, solo, quality=lite, service worker tắt. Ảnh cuối: phone 390×844, DPR 3, isMobile/hasTouch; PC 1280×720. Hai nơi: square(-6,91), Vườn hoa Nguyễn Văn Trỗi(144,54), điểm vườn cách mọi legacy field >85 m. Phượng ở square; sao cảng ở vườn trong lượt phone.

| PNG trong /work/evidence/j12b | TIER | Theme | Cao (m) | Dây (m) | HUD / viewport |
|---|---:|---|---:|---:|---:|
| kite-square-day-phone.png | 1 | day | 21.2 | 32 | 13.39% |
| kite-square-night-phone.png | 1 | night | 21.2 | 32 | 13.39% |
| kite-garden-day-phone.png | 1 | day | 21.4 | 32 | 13.39% |
| kite-garden-night-phone.png | 1 | night | 21.2 | 32 | 13.39% |
| kite-square-day-pc.png | 1 | day | 21.0 | 32 | 5.08% |
| kite-square-night-pc.png | 1 | night | 21.0 | 32 | 5.08% |
| kite-garden-day-pc.png | 1 | day | 21.4 | 32 | 5.09% |
| kite-garden-night-pc.png | 1 | night | 21.4 | 32 | 5.09% |

Tám ảnh kiểm thêm đầu cần camera không sát thân cây (3,5 m), và qua kiểm điểm diều trong viewport, cao hơn đầu người trên màn hình; dây bắt đầu tại bàn tay fallback, sai số lớn nhất 0.00000651 m (<0,1 m). J12a palm hook chưa có trong trang; hook giả trả void/Vector3 được kiểm bằng Node. Không activity overlay, dialog mở hay phone khi bay; có data-coach="life.kite.fly". Lái trái/phải qua phím thật/touch native CDP, nhả dây tới 32 m; ghi số góc lái trong JSON.

Lượt cuối 058/062: errors 0/0, failed same-origin requests 0/0 (bao gồm ERR_ABORTED). Trước chuyến đầu, lazy request list đều rỗng: [] / []. File gốc: jobs/058-phone-camera.json, jobs/062-pc-clear-view.json; phone-shots.json/pc-shots.json là bảng số cuối.

Fixture ảnh cuối đặt âm lượng nhạc bằng 0 qua khóa thiết lập hiện hữu hp.audio.v1 (âm thanh khác vẫn bật), để đổi giờ không hủy luồng media đang phát. Các lượt 048/049/050 trước đó có ERR_ABORTED ở music-afternoon/evening khi đổi giờ; giữ nguyên log, không xóa lỗi khỏi số liệu. Public hp3dTheme.setGameClock được gọi cùng lúc ép giờ QA để đồng bộ màu HUD; nhịp CPU chậm khiến cập nhật .5 giây mô phỏng của main có thể muộn hơn ảnh. Không thay CSS hay texture để chụp.

Bổ sung: kite-stall-pc.png (gió 1,5 m/s, mode stall rồi falling), kite-tangle-pc.png (va chạm cây runtime thật), kite-directory-vi.png/day, kite-directory-en.png/night, kite-landscape-en.png (reduced-motion, HUD 13,63%, transition 0 s). Tangle tự phục hồi camera ngay khi kết thúc; harness xoay yaw camera như thao tác người chơi để nhìn lại điểm va chạm trước khi thu. Không sửa collider/cây/bảng vật cản.

Lượt hiệu ứng cuối: jobs/064-effects-clean.json (stall/falling) và jobs/068-tangle-camera-view.json (tangled với trunkNear thật) đều 0 errors, 0 request hỏng. Ảnh vướng ở lượt 064 bị mặt nước che, lượt 066 bị thân cây sát camera che; giữ cả hai ảnh chẩn đoán. Lượt 068 dùng kế hoạch điều khiển va chạm thật gần azimuth 0,9 rad rồi xoay camera thường tới góc không sát cây sau khi game đã trả camera. Diều vẫn nằm trong viewport, trên đầu người và nối đúng bàn tay. Không sửa vị trí diều/cây hoặc geometry để chụp. Bảng kết quả gọn: final-browser-summary.json; 16 ảnh đối chiếu cuối ở jobs/069-compare.json.

Cleanup: browser-cleanup.json (E, phone, mount, teleport, showers) và browser-scenes.json (activity, home thật, photo state, destroy) đều inactive, không HUD, không own kite group trong scene. Fake-game tests kiểm lease stop đúng một lần, kể cả renewal đang chờ; không có server online trong hộp để thử lease browser.

Bộ ảnh so sánh dưới /work/evidence/quality: design-{day,night}-{phone,pc}.png; before-after-{day,night}-{phone,pc}.png; directory-{vi,en}.png; materials-reference.png; lantern-day-night.png; landscape-reference.png; stall-reference.png; before-after-stall.png; before-after-tangle.png. P6b/P7 được mở rộng offline từ chính canvas/CSS/ảnh được giao, dùng font local. Before là closure/UI legacy không sửa trong cùng client; cảnh mới dùng provider J12b. Các ảnh kite-material-tier{0,3}-{day,night}.png kiểm riêng phần giấy, tre, ribbon và đèn.

TIER3: tier3-baseline-comparison.json chứng minh cả 7 URL tải hỏng của lượt diều đều hỏng ở client nền; các loại console.error giống nhau. Base còn thiếu thêm 1 NPC full tùy thời điểm tải. Không có lỗi module diều mới; vẫn chưa đạt lượt TIER3 sạch lỗi khi chỉ có assets_lite.


QA dùng gió cố định 7 m/s, freeze/advance chỉ khi qaAllowed để đưa mô phỏng qua đủ thời gian trên CPU; hành động khởi động, nhả dây, lái vẫn qua phím thật/touch CDP. Không thay cây/mái hay giả vật cản. Chuyến tangle tìm thao tác lái/gió thấp rồi chạy mô phỏng tới va chạm với cây runtime. TIER0/3 chỉ kiểm số hình học, không đo timing. Session/storage seed sở hữu diều không thay danh mục vật phẩm.

### Design gaps và tự phê bình

- Bộ thiết kế không có skin riêng cho sao cảng cũ (mẫu `kite-sao` là diều sáo khác); giữ sao vàng phẳng theo DECISIONS. Chưa mở thêm bốn mẫu vì contract GEAR chỉ có ba mã.
- P6b vẽ diều minh họa lớn hơn tỷ lệ thật nhiều lần. Trong game cánh ~1 m ở xa 30 m nhỏ hơn rõ rệt, đặc biệt PC; ưu tiên tỷ lệ thật, màu/ribbon/lantern để giữ khả năng nhận ra. Chưa có cánh tay cầm cuộn dây đúng tư thế trên nhánh standalone; chờ rig hook J12a.
- Bố cục điều khiển được thu gọn để đạt giới hạn diện tích và giữ joystick trái hiện hữu; chưa chép nguyên cụm nút lái trái của mockup. Phím W/S giữ đúng hợp đồng task (P6b mockup ghi đảo chiều).
- Directory chỉ là phần diều do provider cung cấp trong shell hiện hữu. Vì nhánh này chưa có hook useKite của J12a, driver gọi trực tiếp provider.directory vào phoneScreen để kiểm VI/EN; đây chưa phải kiểm tích hợp điều hướng LIFE2 sau merge. Tab chung, check-in, số cá và cờ thuộc các việc khác. Không tự thay navigation shared khi J12a/J13 còn chạy.
- Asset/thời tiết/cảnh nền hiện hữu giới hạn độ đẹp của ảnh lite: cây, bóng và người có thể thô. Ảnh close-up kiểm riêng giấy/tre/ribbon/lantern giúp art director đánh giá phần mới. Chưa coi tự đánh giá này là duyệt mỹ thuật của chủ dự án.
- effects.json được đọc; timeline chi tiết trong đó dành cho cờ, không có timeline riêng cho stall/tangle/lantern. Dùng chuyển động liên tục của mô phỏng, thu cubic-out 1/2 s và fade strip 600 ms theo P6b.

## Kiểm thử

| Lệnh / nhóm | Nền | Sau thay đổi |
|---|---|---|
| Targeted: j12b + life2 + discover + act_style_b_hobby | 20/20 (chưa có j12b) | 43/43 |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs` | 742: 725 pass, 15 fail, 2 skip | 765: 748 pass, cùng 15 fail, 2 skip |
| `node --check server/test/kite_lease.test.js server/src/game/life2.js` và check implementation riêng | — | 0 |
| Sim/session trước bổ sung camera | — | 18/18 |

Generator chạy hai lần cho byte giống nhau; Camera tránh thân cây: 2/2 bài hình học mới; test spot tự tính lại dữ liệu, đĩa/sector/bảng/alias. Hash ở `generated-sha256.txt`. 10.000 bước sau GC: heap delta −1.520 byte, dưới 65.536; static guard mọi hàm @frame qua. `failure-comparison-camera.json`: newFailures=[]; log gốc không rút gọn trong base-all.log/final-all-camera.log. Không sửa 15 bài lỗi nền để làm xanh giả.

`server/test/kite_lease.test.js`: spot mới gần tâm/ngoài r+40, legacy square, dry night/zero wind, rain/storm, dây 3…60, account khác thấy lease, stop xóa lease. **PGlite không có trong hộp: run by Claude on the host**. Syntax đã kiểm riêng cả test lẫn implementation; không báo test DB đã chạy.

15 lỗi đều có mặt trước và sau (file + tên chính xác):

| File | Test | Lý do nền |
|---|---|---|
| tests/act_compact.test.mjs:49:1 | activities retain actual state counts and every authored coach key | Error: Command failed: git show 74050a34:js/life.js |
| tests/audio_review.test.mjs:98:1 | Esc and forced room/home closure release only dialogue ducking, cancel speech, and skip completion | TypeError: dots.append is not a function |
| tests/en_polish.test.mjs:25:1 | phone contact, call and quest labels have EN paths | Active tasks · your progress missing in unified quest app |
| tests/ld_invite.test.mjs:29:1 | front door pictures and OG art match approved provenance | Error: ENOENT: no such file or directory, open 'assets/brand/ui3-out/hero-' |
| tests/ld_invite.test.mjs:52:1 | invitation uses the site mode and preserves legal, age, identity and boot hooks | The input did not match the regular expression /if \(PUBLIC_SOLO\) \{\s*Object\.assign\(strings\.vi/. Input: |
| tests/ld_invite.test.mjs:65:1 | first page code transfer delta stays under 10 KiB and art references have provenance | Error: Command failed: git show 4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481:index.html |
| tests/ld_queue_frontage.test.mjs:1:1 | tests/ld_queue_frontage.test.mjs | Thiếu package ws trong hộp |
| tests/ld_queue_server.test.mjs:1:1 | tests/ld_queue_server.test.mjs | Thiếu package ws trong hộp |
| tests/npc_talk_runtime.test.mjs:21:1 | dialogue adds a social line, keeps original story lines, language and completion action | TypeError: dots.append is not a function |
| tests/preship_fixset.test.mjs:117:1 | rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice | Error [ERR_MODULE_NOT_FOUND]: Cannot find package '@electric-sql/pglite' imported from /work/repo/server/src/db/db.js |
| tests/preship_fixset.test.mjs:133:43 | rollback executes recovery in order when cleanup succeeds (all production calls stubbed) | spawn kết quả status=null thay vì 0 trong môi trường hộp |
| tests/preship_fixset.test.mjs:133:43 | rollback executes recovery in order when cleanup fails (all production calls stubbed) | spawn kết quả status=null thay vì 0 trong môi trường hộp |
| tests/tour_overlay_policy.test.mjs:5:1 | save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock | browserType.launch: Failed to launch chromium because executable doesn't exist at C:/Program Files/Google/Chrome/Application/chrome.exe |
| tests/ui3_brand.test.mjs:1:1 | tests/ui3_brand.test.mjs | Thiếu package sharp trong tools/gen_ui3_brand.mjs |
| tests/wave7_atlas.test.mjs:1:1 | tests/wave7_atlas.test.mjs | Canvas stub getImageData trả undefined, .data lỗi trong facade_atlas.js |

## Lỗi dựng hình nền phát hiện khi ngước máy

Trên SwiftShader, ở một số góc nhìn gần hướng đông và FOV khoảng 100°, mặt nước toàn cục ghi đè sân/nhân vật bằng một mảng phẳng màu sương. Pixel trace xác định draw `water` ghi đè `ground_local`; ẩn diều hoặc sky không sửa được. Mesh nước nền chỉ có hai tam giác trên miền **214.900 × 191.600 m**. Thử lưới 4×4/16×16 trong harness làm mặt sân hiện lại, trả geometry gốc thì lỗi trở lại. Đây là bằng chứng vấn đề raster/depth của tam giác rất lớn, không khẳng định đã xác định chi tiết driver gây lỗi.

`base-water.json` và hai ảnh base-water đối chiếu lại trên client nền, không nạp module diều, chỉ tái tạo vị trí/quaternion/FOV camera. Phép chia lưới chỉ để chẩn đoán rồi hoàn nguyên; ảnh nghiệm thu dùng geometry nước gốc. Không sửa `world.js`, `water.js` hay terrain; chuyển khuyến nghị chia lưới tĩnh cho J4. Góc máy thả diều có thể làm lộ lỗi này, nên vẫn là giới hạn hình ảnh của bản tích hợp hiện tại dù nguyên nhân nằm ngoài phần diều. Lượt 060 vẫn lộ lỗi ở hai ảnh PC ban ngày dù phép chiếu/toàn bộ kiểm DOM đạt; giữ nguyên chúng ở water-camera-square-day-pc.png và water-camera-garden-day-pc.png. Lượt 062 chụp bổ sung bằng thao tác lái thật về azimuth 0,6 rad để có bố cục đọc được; không ẩn nước hay thay nền trong ảnh. Lượt 064 vướng cây cũng tái hiện lỗi ở hướng khác, giữ ảnh water-camera-tangle-pc.png. Lượt 066 bị thân cây sát camera thường che, giữ ảnh camera-tree-tangle-pc.png; lượt 068 xoay camera thường ra góc thoáng sau va chạm thật. Kiểm số tọa độ chiếu đơn thuần không phát hiện được lỗi che khuất này.

## Việc tiếp theo và điều kiện nhập

Steering/mode chưa đồng bộ; cần schema cột trước khi truyền trạng thái thật. Progress chỉ theo J12a hoặc RAM, chưa có endpoint server. Chạy lại server PGlite và cảnh TIER3 với bộ asset full. J4 cần xử lý mặt nước hai tam giác khi camera ngước lên; kiểm lại các góc đó sau khi gộp. Duyệt mỹ thuật các cặp so sánh. Xử lý rõ ngoại lệ alias square 66,91 m so với ngưỡng 60 m; bản này ưu tiên điểm sạch cây và discover hợp lệ, không tự sửa cây/bản đồ để lách tiêu chí.

STATUS: NO-GO: alias square vượt 60 m; lỗi mặt nước nền khi ngước máy cần J4; TIER3 sạch lỗi cần asset full, PGlite và duyệt mỹ thuật trên host.

## J12bF — vòng sửa 31/10/2026

Đã sửa camera, vật liệu, HUD và tên bãi trong phạm vi được giao; không đổi mô phỏng, gió, tiêu chí bãi/vật cản, lease, hook, lazy loading hoặc ngân sách. **Chưa đạt toàn bộ nghiệm thu:** F8 yêu cầu báo trước 3 giây trong khi mô hình đã khóa hạ từ 18 m sau 1,90 giây; hộp thiếu asset full và các object Git lịch sử để chứng minh đúng revision yêu cầu. Đây là kết luận của vòng J12bF; các dòng trạng thái J12b phía trên là lịch sử.

Hộp thực nhận `ad0ba9b (base)`. `git cat-file -t a138ac0d`, `3df64070`, `c979fdf9` đều trả128: Not a valid object name (`j12bF/git-base-objects.json`). Vì vậy mọi số **trước** dưới đây là trên cây đầu vào ad0ba9b; không gán chúng cho các SHA không có. Đã kiểm bốn sửa host có sẵn: wind base3.2, route prompt legacy85m, ẩn experienceHelp, regex CRLF. `base-host-fixes.json` chứng minh wind/install/sim/obst/mapdata/dot2 không đổi byte.

Bằng chứng ở `/work/evidence/j12bF/` và `/work/evidence/quality/`; một progress duy nhất `j12bF/PROGRESS.md`. Không cài gói, không tác tử con, không push/deploy. Không có node_modules server; không báo DB/lease integration đã chạy.

### Từng phát hiện và hồi quy

| Finding | Nguyên nhân | Thay đổi | Trước → sau / đo |
|---|---|---|---|
| F1 | Fit rộng95–100°, đồng trục che đuôi/dây; canopy trên tia nhìn. | Cap68°, nhìn60%, lệch±.45 với dead band±.18; kiểm thân cây tại5/10/15m, r3.5; thử boom9/7.5/6 trước góc tránh rộng. PC thu tới6 trước tăng lens khi thiếu khung. Touch giữ9 khi vùng chân cần; mép chừa30px. Giấy/nan có floor30/32px, scale1–2; không đổi vị trí bay/đuôi. | camera + materials: đỏ→xanh; bảng12ảnh dưới, ray tree instances và silhouette thật, không tính đuôi vào chiều cao cánh. |
| F2 | Mặt giấy phía người chơi chỉ có Lambert bóng tối. | Cộng diffuseColor.rgb ×.55×(1−uKiteNight) sau lights_fragment_end; giữ night emission; tối đa.04 thêm cho mực tối qua tone curve (cream không nâng); cache v2. | Shader đỏ→xanh; bảng luminance9×9, before/after/P4/_check PNG. |
| F3 | Sprite/core kích thước thế giới thành chấm2–4px. | Offset ×max(1,−viewZ×.02); energy.85, RGB(1,.70,.28), core±.05 TIER≥1; bù halo20 CSS px (TIER0:28px) vì .02 riêng chỉ6–10px. | Shader/geometry/floor đỏ→xanh; pixel A/B quầng, tier0/1/3; vẫn2 draw own, không Light. |
| F4 | Dây LineBasic trắng không theo đêm. | Hai Color cache #e9dbc0→#6b6359, opacity.84→.55 theo NIGHT_U; fog giữ. | Lerp endpoints/midpoint/identity đỏ→xanh; crop đêm3×. |
| F5 | Đuôi rộng.06m thành các nét rời. | Half-width.05×max(1,distance/20), sửa buffer tại chỗ;16 đoạn giữ. | Width/buffer identity đỏ→xanh; crop30m ngày/đêm PC/phone. |
| F6 | endFlight trả camera/FOV ngay trong lúc diều đang thu. | Giữ camera1s/2s; vướng giữ.8s trước thu; sau đó ease-out cubic.6s. Reduced motion fade.15s; lối đổi cảnh trả ngay. Dây bám vị trí diều và chiều dài còn lại. | Fake-clock return/hold/immediate/reduced đỏ→xanh; hai ảnh va chạm thật inView. |
| F7 | Toast dùng mặc định check-circle. | warning cho tangled/landed/weather/lease, info cooldown;2600ms. | Fake game đỏ→xanh; component thật trong Chromium: check-circle trước,4 warning/1 info sau. |
| F8 | HUD đợi sim chuyển stall. | Báo W<Wmin và lowTime>.2; giữ1.5s sau hồi gió. Không đổi sim. | Hai test đỏ→xanh cho báo sớm/hold; đo18m: lead1.617s, KHÔNG đạt3s. Browser tương tự; xem bảng sự cố. |
| F9 | Fit điểm tâm bỏ qua vùng ngón tay. | Foot touch y≥−.35, x≤.15; chỉnh aim trước FOV; PC foot−.65. | Real camera hook đỏ→xanh;12ảnh avatar bbox không giao nút/pad; rects đầy đủ trong JSON. |
| F10 | Focus touch giữ lại, ring token khác hệ. | Release blur; :focus-visible2px accent + bg; coarse focus không visible bỏ outline. | Fake DOM đỏ→xanh; touch frame kế tiếp none/false; Tab solid2px accent, PNG. |
| F11 | Pill Lái không có vùng nhấn hay phản hồi. | Hai well56px, chevron26px stroke1.75 currentColor tự vẽ; caption13px/600; VI/EN, aria-pressed, drag phụ, coach giữ. | DOM VI/EN press/release/cancel/blur đỏ→xanh; P6b portrait/landscape/PC cả2theme. |
| F12 | Text touch12px thấp hơn type scale. | Button13px/600, place14px; stat Gió thêm6px, tên dài wrap. | Browser mọi text HUD scrollWidth≤clientWidth; JSON không overflow; HUD dưới18%/10%. |
| F13 | Generator luôn thêm chỉ số thô. | Một bãi bỏ hậu tố; nhiều bãi “· bãi N”/“· field N”; chỉ chạy generator. | Tên duy nhất/single-index đỏ→xanh; hai lượt sinh byte-identical;65id/position/r không đổi. |
| F14 | Dây sáng/aliased ở TIER1 phone. | TIER≤1 day alpha.6, nhân hệ số đêm.55/.84; không thêm draw. | Lerp low-tier đỏ→xanh; crop phone TIER1 ngày/đêm3×. |
| F15 | Hai progress chỉ khác chữ hoa/thường làm opener từ chối. | Chỉ j12bF/PROGRESS.md; kiểm casefold toàn cây, không symlink/dependency/asset repo mới. | check-evidence.py → OK; evidence-paths.log; archive dưới50MB. |

### Camera: phép chiếu và vùng an toàn

Main shots: solo, `quality=lite&qa=1&weather=clear&timefreeze=1&aq=0&qaTier=1`; PC1280×720 DPR1, phone390×844 DPR3/touch. Clock QA cố định rồi tiến đơn điệu; **không override gió**. Mỗi lượt dùng input nhả tới30,5m và lái cảhai hướng; khi clear gust làm phóng thất bại thì thả lại đúng cooldown, lưu mọi attempt. SwiftShader chỉ kiểm chức năng/hình học, không báo FPS hay thời gian khung.

Ba điểm: square(−6,91), Nguyễn Du bãi1(510,−186), Cấm bãi1(498,−1440). “Cánh” là outline giấy thật chiếu ra CSS px (TIER0 bỏ vùng trong suốt), không cộng đuôi. Sag là khoảng cách trung điểm dây tới đoạn tay→diều. Tia camera→tâm diều raycast trên tree InstancedMesh; bbox avatar bảo thủ từ Three.Box3, so mọi rect nút/pad. JSON giữ số chưa làm tròn, rects và input traces.

| Ảnh / nơi–giờ–máy | FOV° | Cánh CSSpx | Sag px | Tree hits | Overlap | Quad halo px |
|---|---|---|---|---|---|---|
| square-day-pc | 60.00 | 29.97 | 6.89 | 0 | 0 | — |
| square-night-pc | 60.00 | 29.99 | 19.55 | 0 | 0 | 20.06 |
| garden-day-pc | 60.00 | 29.98 | 16.27 | 0 | 0 | — |
| garden-night-pc | 60.00 | 29.99 | 17.44 | 0 | 0 | 20.07 |
| river-day-pc | 62.61 | 29.98 | 7.16 | 0 | 0 | — |
| river-night-pc | 60.00 | 29.98 | 13.87 | 0 | 0 | 20.47 |
| square-day-phone | 68.00 | 31.97 | 8.29 | 0 | 0 | — |
| square-night-phone | 68.00 | 31.97 | 14.48 | 0 | 0 | 21.38 |
| garden-day-phone | 68.00 | 31.96 | 10.24 | 0 | 0 | — |
| garden-night-phone | 60.00 | 31.98 | 11.83 | 0 | 0 | 20.76 |
| river-day-phone | 68.00 | 31.97 | 6.22 | 0 | 0 | — |
| river-night-phone | 66.30 | 31.96 | 7.28 | 0 | 0 | 21.36 |

Nguồn: `pc-matrix.json`, `phone-matrix.json`, các PNG cùng tên. Các số halo ở bảng này là kích thước quad; vùng sáng nhìn thấy được đo độc lập ở bảng F3. Cánh đạt≥28PC/≥30phone; toàn silhouette ở trong màn. Camera đơn thuần chỉ cho khoảng20–28px trong các thử nghiệm, nên floor giấy/nan là bổ sung biểu diễn có giới hạn, cần art director xác nhận; không âm thầm tăng hằng size/model. Ép boom6 trên touch làm diều vượt mép khi cao (portrait: `phone-short-boom-rejected.json`; landscape: `diagnostic-short-boom-phone-ui.json`, `landscape-high-before.log`), nên giữ9 khi cần chân an toàn; trường hợp tránh cây vẫn thử6. Đây là ngoại lệ cụ thể với cách hiểu “luôn thu tới6” trong đề.

### Màu giấy

| Skin | Mặt nhìn | L10 | L16 | L21 | L10/texture | L16/texture | Đêm |
|---|---|---|---|---|---|---|---|
| sao | player | 183.44 | 219.33 | 136.69 | 95.4% | 114.1% | ≤16h |
| sao | sun | 223.27 | 219.33 | 136.69 | 116.1% | 114.1% | ≤16h |
| song | player | 66.21 | 106.45 | 41.45 | 82.0% | 131.8% | ≤16h |
| song | sun | 113.03 | 106.45 | 41.45 | 139.9% | 131.8% | ≤16h |
| phuong | player | 212.63 | 234.56 | 173.08 | 87.7% | 96.7% | ≤16h |
| phuong | sun | 238.28 | 234.56 | 173.08 | 98.3% | 96.7% | ≤16h |

L=.2126R+.7152G+.0722B trên8-bit sRGB; trung bình81px của ô9×9 giữa ảnh. Raycast UV từng pixel về đúng vùng texture để lấy mẫu tham chiếu. Material thật + đèn scene thật clone vào canvas256², cùng CustomToneMapping/exposure/outputColorSpace của game. Camera đối diện mặt giấy phía người chơi; mặt sun-side chọn theo dấu normal·sunDirection để không đo mép giấy gần song song tia nắng. Cảnh21h dùng cùng mặt sun-side của16h để so; không lấy pixel đèn cho bảng pigment. TIER1 và3 đều đủ81px/mẫu, min daytime lần lượt81.97% và81.08%; night≤16h ở cảhai. Hiệu chuẩn .55 riêng so với bù mực ở paper-calibration.json. Không đo FPS. `sail-luminance.json` chứa36 cặp before/after; bảng giấy màu dùng `pigment-luminance.json` nếu có (gold/navy/cream, tách quầng khỏi vùng đo), còn ảnh full sail giữ đèn.

### Đèn và ngân sách

| TIER | Máy | Glow width CSSpx | Glow height CSSpx | Dây m | Crop quality/ |
|---|---|---|---|---|---|
| 0 | pc | 23.00 | 15.00 | 30.5 | lantern-tier0-pc-3x.png |
| 0 | phone | 23.67 | 14.67 | 30.5 | lantern-tier0-phone-3x.png |
| 1 | pc | 15.00 | 14.00 | 30.5 | lantern-tier1-pc-3x.png |
| 1 | phone | 16.00 | 14.00 | 30.5 | lantern-tier1-phone-3x.png |
| 3 | pc | ≥50 (ROI) | ≥50 (ROI) | 30.5 | lantern-tier3-pc-3x.png |
| 3 | phone | ≥50 (ROI) | ≥50 (ROI) | 30.5 | lantern-tier3-phone-3x.png |

Đo A/B bật/tắt đúng uniform halo ở cùng camera/scene, vùng warm delta luma>4/255 và R>B+2. Crop3× dùng pixel thật. Quầng không phải mặt trăng. TIER0 sprite-only; TIER≥1 core và halo cùng geometry với cánh/đuôi, không Light.

| TIER | Máy | Own calls/tris | Remote calls/tris | Remote cap |
|---|---|---|---|---|
| 0 | pc | 2 / 40 | 2 / 192 | 2 |
| 0 | phone | 2 / 40 | 2 / 192 | 2 |
| 1 | pc | 2 / 98 | 2 / 392 | 4 |
| 1 | phone | 2 / 98 | 2 / 392 | 4 |
| 3 | pc | 2 / 142 | 2 / 1136 | 8 |
| 3 | phone | 2 / 142 | 2 / 1136 | 8 |

Mỗi delta lặp3 cặp visible/hidden; render target64², cùng scene/camera. Giới hạn own:2calls/400tris TIER0,3/1500 TIER≥1; remote2calls, cap2/4/6/8. Các số trên chỉ chứng minh draw/geometry, không là đo hiệu năng GPU. TIER3 URL ép assets full, hộp chỉ có lite: lỗi404 asset nền được giữ nguyên trong errors-tier3-*.json, không redirect sang lite để làm xanh.

### Sự cố, focus, bố cục

| Máy | Cao đầu stall m | Báo sau s | Lead tới landed s | Tangle inView | Wind override tangle |
|---|---|---|---|---|---|
| pc | 18.038 | 0.267 | 1.633 | True | None |
| phone | 18.047 | 0.333 | 1.567 | True | None |

Stall riêng ép1,2m/s sau khi chờ độcao18±.15m, không lái/thu để đo; trả override=null sau đo. Node chính xác18m/L30: trước báo1.2167s, landed1.90s, lead.6833s; sau báo.2833s, landed1.90s, lead1.6167s. Hai lượt in số trong before-new-tests-final.log / after-new-tests-final.log. Tangle dùng va chạm vật cản thật, không gọi endFlight để giả va chạm; ảnh giữ khung trước thu. Main shots không dùng override.

Ảnh ngang bổ sung phát hiện giấy bị strip số liệu che; camera nay chỉnh aim ngang trong vùng chân an toàn để giấy nằm cạnh strip284px. Hồi quy landscape-before-fit.log và landscape-high-before.log đỏ → landscape-after-fit.log xanh; ảnh hai theme được chụp lại, không sửa cảnh/ẩn HUD. Ở844×390, trần scale2× giới hạn cánh còn25,65px; ngưỡng30CSSpx đã kiểm trên phone390×844 đúng ma trận yêu cầu. Touch “Nhả dây”: frame kế tiếp outline-style=none, focus=false; Tab: solid2px accent; reduced motion transition0s. HUD portrait≈14.0%, landscape14.883%, PC≈5.45%. Kiểm thêm đúng bất đẳng thức scrollWidth≤clientWidth, không dung sai:22 phần tử chữ ×12 cấu hình phone (3bãi ×2giờ ×dọc/ngang), tất cả không overflow (`strict-phone-text.json`); đây là component HUD thật với CSS/theme đang dùng trong trang. Toast visual dùng module ui.js thật trong trang component riêng, vì HUD router của world đã pause có thể giữ FIFO ordinary notice ở hud-hint-muted; không sửa ui.js/router để chụp. `toast-checks.json` xác nhận href sprite và nội dung từng reason.

### Tên bãi và sinh lại

| Khu | Số bãi | Tên VI sau / mẫu |
|---|---|---|
| Quảng trường Nhà hát lớn | 1 | Quảng trường Nhà hát lớn |
| Bãi cỏ Cầu Hoàng Văn Thụ | 4 | Bãi cỏ Cầu Hoàng Văn Thụ · bãi 1…4 |
| Công viên Phố Cầu Bính | 4 | Công viên Phố Cầu Bính · bãi 1…4 |
| Bãi cỏ Phố Cầu Bính | 3 | Bãi cỏ Phố Cầu Bính · bãi 1…3 |
| Bãi ven sông Tam Bạc | 4 | Bãi ven sông Tam Bạc · bãi 1…4 |
| Công viên Đường Lê Thánh Tông | 4 | Công viên Đường Lê Thánh Tông · bãi 1…4 |
| Công viên Đường Lê Hồng Phong | 3 | Công viên Đường Lê Hồng Phong · bãi 1…3 |
| Bãi cỏ Phố Lạch Tray | 4 | Bãi cỏ Phố Lạch Tray · bãi 1…4 |
| Bãi cỏ Phố Trần Nguyên Hãn | 3 | Bãi cỏ Phố Trần Nguyên Hãn · bãi 1…3 |
| Công viên Phố Trần Nguyên Hãn | 1 | Công viên Phố Trần Nguyên Hãn |
| Công viên Phố Lạch Tray | 4 | Công viên Phố Lạch Tray · bãi 1…4 |
| Bãi cỏ Đường Lê Quang Đạo | 4 | Bãi cỏ Đường Lê Quang Đạo · bãi 1…4 |
| Bãi ven sông Cấm | 4 | Bãi ven sông Cấm · bãi 1…4 |
| Vườn hoa Nguyễn Du | 4 | Vườn hoa Nguyễn Du · bãi 1…4 |
| Vườn hoa An Biên | 1 | Vườn hoa An Biên |
| Vườn hoa Tố Hữu | 4 | Vườn hoa Tố Hữu · bãi 1…4 |
| Công viên Phố Lê Lai | 3 | Công viên Phố Lê Lai · bãi 1…3 |
| Công viên Phố Bạch Đằng | 3 | Công viên Phố Bạch Đằng · bãi 1…3 |
| Vườn hoa Nguyễn Bỉnh Khiêm | 2 | Vườn hoa Nguyễn Bỉnh Khiêm · bãi 1…2 |
| Bãi cỏ Phố Bạch Đằng | 1 | Bãi cỏ Phố Bạch Đằng |
| Công viên Phố Nguyễn Đức Cảnh | 1 | Công viên Phố Nguyễn Đức Cảnh |
| Vườn hoa Nguyễn Văn Trỗi | 1 | Vườn hoa Nguyễn Văn Trỗi |
| Vườn hoa Kim Đồng | 1 | Vườn hoa Kim Đồng |
| Bãi cỏ Phố Lê Lai | 1 | Bãi cỏ Phố Lê Lai |

65 tên VI/EN duy nhất;26core/39cityx, tất cảid/x/z/r không đổi. `renamed-spots.json` liệt kê đủ65 mapping VI/EN trước/sau. Id square và legacy alias giữ. Generator chạy hai lần cùng SHA256; obstacles byte-identical với base; `generated-sha256.txt`, `generator-check.log`. Không sửa tay mapdata hay generated files.

### Kiểm thử, giới hạn môi trường, scope

| Lệnh | Trước (cây đầu vào) | Sau |
|---|---|---|
| node --test tests/j12bF_*.test.mjs | 20 tests /20 fail | 20 pass |
| F13 name test | 1 fail | 1 pass |
| node --test tests/j12b_*.test.mjs tests/j12bF_*.test.mjs tests/life2.test.mjs tests/discover.test.mjs tests/act_style_b_hobby.test.mjs | 44 pass | 65 pass |
| node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs | 766 /749 pass /15 fail /2 skip | 787 /770 pass /15 fail /2 skip |
| CRLF copy j12b + j12bF | — | 45 pass |
| node tools/gen_kite_spots.mjs && git diff --exit-code js/shared/kite_spots.js js/hobby/kite_obst.js | — | exit0 |
| node --expose-gc allocation guard,10.000 steps | — | -23096 bytes <65.536 |
| Allocation trên bản CRLF,10.000 steps | — | -22936 bytes <65.536 |
| Static // @frame, LF + CRLF | — | pass |

Raw logs: `before-new-tests-final.log`, `before-spots.log`, `base-targeted.log`, `base-all.log`, `final-targeted.log`, `final-all.log`, `final-crlf.log`, `frame-static.log`, `allocation.json`, `allocation-crlf.json`. Mỗi test hành vi mới thực sự chạy đỏ trên cây trước; không dùng mô phỏng kết quả test. Không có lỗi mới trong full-suite;15 tên lỗi nền chính xác dưới đây (nguyên nhân và vị trí trùng bảng J12b phía trên, bằng chứng mới ở cảhai log):

- Esc and forced room/home closure release only dialogue ducking, cancel speech, and skip completion

- activities retain actual state counts and every authored coach key

- dialogue adds a social line, keeps original story lines, language and completion action

- first page code transfer delta stays under 10 KiB and art references have provenance

- front door pictures and OG art match approved provenance

- invitation uses the site mode and preserves legal, age, identity and boot hooks

- phone contact, call and quest labels have EN paths

- rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice

- rollback executes recovery in order when cleanup fails (all production calls stubbed)

- rollback executes recovery in order when cleanup succeeds (all production calls stubbed)

- save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock

- tests/ld_queue_frontage.test.mjs

- tests/ld_queue_server.test.mjs

- tests/ui3_brand.test.mjs

- tests/wave7_atlas.test.mjs

Không thể chứng minh các lỗi này cũng fail ở3df64070 vì object không tồn tại; không đánh tráo cây đầu vào thành3df64070. Lỗi nền gồm ws/PGlite/sharp thiếu, Chrome Windows/PowerShell, git object/asset thiếu và các stub/copy ngoài phạm vi. Không cài package hay sửa test ngoài allow-list.

| Browser log | pageerror | console.error | Failed requests raw | Lazy modules trước bay |
|---|---|---|---|---|
| pc-errors | 0 | 0 | 2 | 0 |
| phone-errors | 0 | 0 | 3 | 0 |
| landscape-errors | 0 | 0 | 1 | 0 |
| errors-tier0-pc | 0 | 0 | 0 | 0 |
| errors-tier0-phone | 0 | 0 | 1 | 0 |
| errors-tier3-pc | 0 | 9 | 12 | 0 |
| errors-tier3-phone | 0 | 10 | 13 | 0 |

Các lượt lite có0 pageerror,0 console.error và0 HTTP≥400; các request ERR_ABORTED do tải/streaming nền vẫn được tính và giữ trong log, cũng có trên baseline (`base-browser-open.json`, base-smoke/summary.json). Vì yêu cầu viết “0 failed same-origin requests”, không chứng nhận điều kiện tuyệt đối này. Không có kite_world.js/kite_obst.js/kite-hud.css trước chuyến bay đầu. Chưa chứng nhận lượt full TIER3 sạch khi thiếu full GLB.

`git diff --stat a138ac0d` không chạy được vì thiếu object; `allowed-files.json`/`diff-stat-input.txt` kiểm fallback ad0ba9b, chỉ các file được phép. Không sửa server, dot2, main, world, terrain, trees, mapdata, networking, fish, config, symlink hoặc asset. `git diff --check` sạch. F15: `python3 /work/evidence/j12bF/check-evidence.py` in đúng:

```text
OK
```

Kiểm nghiệm thu tổng hợp: `acceptance.json` / `acceptance-check.log` còn đúng ba mục chưa đạt: `F8_required_three_seconds`, `strict_browser_zero`, `historical_refs`. Các mục camera, màu giấy, đèn, budget, tangle, focus, HUD, lazy loading, phạm vi file và case-path đều đạt. Dung lượng bằng chứng khoảng 40.4 MB, dưới50 MB.

### Ảnh, tự đánh giá và bàn giao host

Danh sách gốc:12 matrix PNG square/garden/river × day/night × pc/phone; tangle-*.png, stall-*.png; hud-landscape-16/21.png; lantern-tier{0,1,3}-{pc,phone}.png; sail-*.png và pigment-*.png. Danh sách tấm ghép ở `quality-files.json`: camera trước/sau, sail trước/sau và P4/_check, P6b portrait/landscape/PC hai theme, focus, toasts, crop3× dây/đuôi/lantern. Artboard P4/P6b được mở từ HTML đính kèm trong Chromium; support.js chỉ ánh xạ asset/font offline, không sửa attachment;7/7 ảnh P4 và6/6 ảnh P6b tải được.

Mọi chevron mới tự vẽ path `M15 6l-6 6 6 6` / `M9 6l6 6-6 6`, currentColor, stroke1.75,26px; inline SVG không text. Không có raster/icon tải ngoài hay thương hiệu mới. Các skin/design tham chiếu chỉ từ activities3d có MANIFEST/DECISIONS; không đổi artwork sở hữu. PNG đối chiếu chỉ crop/scale/ghép và ghi nhãn, không retouch cảnh hay thay nền.

Tự đánh giá: cánh sáng hơn phía người chơi, đuôi liền và tách dây, đèn ấm đọc được, dây đêm bớt trắng; HUD có well/feedback rõ theo P6b và giữ type scale. Floor giấy/nan và halo là điều chỉnh khả năng đọc thêm ngoài công thức đơn thuần, cần duyệt cảm giác tỷ lệ trên GPU thật. Bố cục portrait có lúc diều gần mép, đã chừa30px; cần kiểm thao tác dài, đổi hướng phi liên tục và safe-area thiết bị thật. Không suy chất lượng AA/FPS từ SwiftShader. Trong12ảnh cuối FOV≤68 không thấy mặt nước J4 xuyên sân; không sửa hay che mặt nước, không coi J4 đã giải quyết.

Host Claude: mở evidence bằng công cụ safe opener; chạy với lịch sử Git đầy đủ để chứng minh a138ac0d/3df64070, phụ thuộc gốc/server và asset full; kiểm lại PC TIER3/phone TIER1 trên GPU thật (paper floor, warm halo, string AA, camera transition, portrait/landscape). F8 cần chủ dự án chọn lại điều kiện3s hoặc thay mô hình ở phạm vi được phép; vòng này giữ nguyên model đúng chỉ dẫn. Không merge khi các điều kiện còn thiếu chưa được xử lý.

STATUS: NO-GO: F8 không thể báo trước 3 giây với mô hình khóa; thiếu full assets/lịch sử Git để chứng nhận TIER3 và các revision yêu cầu; request ERR_ABORTED nền chưa đạt tiêu chí 0 tuyệt đối.

## J12bG — tư thế, điện thoại và điều khiển (01/11/2026)

Đã sửa cả sáu nhóm; 89/89 test kite + fishing/LIFE2 hiện có và 28/28 mẫu gió tự nhiên đạt. Toàn kho có 795 đạt, 15 lỗi trùng base và 2 skip. Chưa đủ điều kiện GO: bản base thiếu test fishing hold J12a, server thiếu PGlite, và một số góc chơi vẫn bị lỗi mặt nước nền che avatar.

Lượt này dùng cây đầu vào `f6e6b84` (commit `base` do hộp cung cấp). Đây là bản chụp mã nguồn được giao, không giả định các object `57976af2/a138ac0d/3df64070` tồn tại. Bằng chứng trước/sau ở `/work/evidence/j12bG/`; chỉ một Chromium chạy cùng lúc, SwiftShader dùng kiểm chức năng/hình học, không suy hiệu năng. Gói evidence khoảng 49,3 MB; `validation.json` kiểm giới hạn 50 MB và tính toàn vẹn, không thay kết luận nghiệm thu mỹ thuật. Không push, deploy, cài gói, tạo agent con, sửa map/asset/config bảo vệ.

### Nguyên nhân, sửa và hồi quy

| Mục | Nguyên nhân trên cây được giao | Sửa | Trước → sau |
|---|---|---|---|
| 1 — tay/người | Session chỉ gọi hold lúc phóng; **cả hai rig trong cây này chưa có setHold/palmWorld**, và không có fish_mesh.js/J12a hold test. | Thêm overlay IK có thể gỡ trên hai rig; reset trước clip, áp lại sau animation mỗi frame. Dây nối từ palm trái, đoạn ngắn từ cuộn tre tay phải. Có nhìn lên, sway/lean, thu/nhả, tung/lùi và bước đổi chân. | Sau 120 khung idle: baseline lệch40–68cm; hồi quy N1/fallback <5cm; GLB N1 thật max 0,55 cm. Script riêng giữ nguyên skeleton/clip của hai GLB N1 thật kiểm thêm sai số/headfront. |
| 2 — khung dọc/ngang | Offset .45rad vượt nửa FOV ngang dọc; chỉnh vùng chân sau đó lại đẩy diều; vùng tránh strip quá nhỏ. | Portrait bám trục diều, offset≤.55×nửa horizontal FOV; giải vùng an toàn sau đổi lens. Mép32px, portrait kite y≤.56NDC. Ngang đặt ngoài strip +margin hoặc dưới strip. | 28 mẫu Node gió tự nhiên: nền3/14 dọc và11/14 ngang trượt; sau28/28 đạt. Bảng ảnh trình duyệt ở dưới. Hồi quy bổ sung cao16–26m: khi không thể thỏa vùng chân ưu tiên, dùng mép trên vùng diều để đưa chân y799–998→568–725px, trước các nút phải ở y734px. |
| 3 — trả camera | Quaternion đích qb trùng object bị slerp ghi đè; cuối .6s nhảy hướng. | Sao chép qb riêng, smoothstep1.2s cho orbit, quaternion≤min(15°,360°/s×dt), giữ overlay tới khi bắt kịp; đổi cảnh hủy overlay. | Nền159.45°/frame,116 điểm avatar ngoài khung; sau≤15° tại20/30/60Hz,0 ngoài khung. |
| 4 — cảnh báo | Đợi W<Wmin, model có thể chạm đất sau1.9s, không còn đủ3s phản ứng. | Dự báo W<2.875 và trend âm; gió đã rất yếu cũng báo ngay. Glide3.25s bảo đảm cửa sổ cứu khi gió tụt đột ngột; không trì hoãn vướng cây/nhà. | F8 thật assert≥3s; sáu ca cao3/10/18m, giảm chậm/đột ngột đạt3.18–3.58s kể cả tick HUD chậm. |
| 5 — điều khiển | Pad lái ở phải, joystick còn hiện; pill ngang wrap; PC có nhiều viên rời. | Pad ngón trái, W/S bên phải, ẩn joystick trong chuyến; pill ngang nowrap/ellipsis; PC một glass chứa nút/caption/keycap A·D filled. Giữ hai ngón theo pointerId: focus của nút thứ hai và pointerup toàn cục cũ không còn hủy ngón thứ nhất. | Hồi quy CSS/hold input và ảnh trước/sau. |
| 6 — giấy/đèn/dây/toast | Giấy tới2× nhưng đuôi không scale; core cộng sáng1.8 làm trắng; dây ngày quá nhạt; toast diều bị FIFO tải chặn. | Cap1.45× cả giấy/nan/đuôi; core(1,.62,.22), energy1 và alpha thật; dây TIER≤1 #a89a80/.72 ban ngày; phone dùng lane thông báo riêng2600ms. | Bốn hồi quy material/string đỏ nền→xanh; phone toast test giữ nguyên notice tải, thay/gỡ đúng notice diều. |

### Bảng tư thế

Targets local: tay phải(−.27,1.22,.29)m, trái(.25,1.48,.33)m; theo hướng diều với time constant .1s. Pitch≤55°, yaw±50°, thân≤90°/s kể cả phóng; N1 dùng `neck`/`Neck` và `Head`, fallback dùng `B.head`. Cổ tay trái xoay theo hướng dây, grip morph .9; default wrist của contact khác giữ nguyên. Thân mở lệch .7rad (~40°) khỏi hướng diều để lộ cuộn dây, đầu quay phần còn lại.

Chân trụ giữ world contact và quaternion; sai lệch trụ tối đa .081cm/frame trên fallback, .023cm/frame trên N1 fixture. Chân còn lại bước .28s/nhấc7cm. S quay 1,5 Hz, bán kính 3,5 cm; W tiến6.5cm; lái sway18°/lean5°. Reduced motion bỏ quay/tung/lùi/sway. Stall/falling hạ tay28cm và đầu theo độ cao. EndFlight/destroy/mount/unmount/relocation/phone/overlay/weather dọn hold và cuộn. Hold chỉ có contacts không sửa đầu/chân của hoạt động khác. Bộ điều khiển bàn tay mới được thêm do hai rig trong cây đầu vào thiếu API này; không thay hợp đồng câu cá hay morph nắm ghi-đông có sẵn.

Cuộn tre tự dựng: trục ngắn, hai đĩa, band dây và hai gờ dây; **144/192/288/288 tam giác** ở TIER0/1/2/3, một mesh/material/draw. Dây cuộn→palm và32 điểm dây chính dùng cùng Line/34 điểm. Không đưa GLB hay asset mới vào patch. Remote vẫn giữ diều instanced; không thêm pose cho người khác: API production không cung cấp rig theo lease/account, chỉ có getter QA; mở rộng mạng nằm ngoài phạm vi.

<!-- J12BG_POSE_TABLE -->
| Rig | Action | Palm L cm | Palm R cm | Head pitch° | Head yaw° |
|---|---|---:|---:|---:|---:|
| fallback | flying | <0.01 | <0.01 | 33.80 | 40.11 |
| fallback | reel | <0.01 | <0.01 | 49.16 | 40.09 |
| fallback | pay | <0.01 | <0.01 | 32.48 | 40.22 |
| fallback | left | <0.01 | <0.01 | 13.66 | 40.23 |
| fallback | right | <0.01 | <0.01 | 18.24 | 35.28 |
| N1 male | flying | <0.01 | <0.01 | 34.40 | 40.11 |
| N1 male | reel | <0.01 | <0.01 | 49.78 | 40.09 |
| N1 male | pay | <0.01 | <0.01 | 33.07 | 40.22 |
| N1 male | left | <0.01 | <0.01 | 14.23 | 40.23 |
| N1 male | right | <0.01 | <0.01 | 18.82 | 35.28 |
| N1 female | flying | <0.01 | <0.01 | 34.40 | 40.11 |
| N1 female | reel | <0.01 | <0.01 | 49.78 | 40.09 |
| N1 female | pay | 0.55 | <0.01 | 33.08 | 40.22 |
| N1 female | left | <0.01 | <0.01 | 14.23 | 40.23 |
| N1 female | right | <0.01 | <0.01 | 18.82 | 35.28 |

Nguồn: `pose-final.log` (fallback, clip Idle120frames), `real-rig.json` (N1 GLB nam/nữ thật; đo headfront độc lập). Texture chỉ được bỏ khỏi lượt Node để không cần decoder ảnh; skeleton/vertex/clip giữ nguyên. Script `real-rig.mjs` nằm trong evidence, không chép asset vào patch.
<!-- /J12BG_POSE_TABLE -->

### Khung hình tự nhiên và ảnh

Mở `/work/evidence/j12bG/review.html` để đổi máy/giờ/thao tác và so ảnh trước/sau; `validation.json` kiểm kích thước, băm mã nguồn, vùng an toàn và giới hạn evidence. Metadata cuối là `before/pc,phone,landscape-all-results.json`, `after/pc,phone,landscape-all-results.json` và `after-detail/pc,phone-all-results.json`; các bộ metadata cũ nằm trong `pre-final-metadata/`. Trang đối chiếu đã kiểm 40 tổ hợp lựa chọn, không lỗi JS hay ảnh thiếu (`review-check.json`).

Ảnh thao tác: PC1280×720 DPR1, phone390×844 DPR3, opera square(−6,91), ngày16h/đêm21h. Driver dùng gió `kiteWind` thật, không gọi setWind; clock QA tiến để mô phỏng đủ bước trên CPU. Frame checks dùng screenshot CSSpx cho28 mẫu dọc/ngang, giữ ảnh thao tác ở kích thước yêu cầu. Crop `*-pose.png` lấy nguyên pixel avatar từ cùng góc máy, không thay camera/đèn/vật liệu. Driver advance10s mô phỏng rồi chờ3 frame `rendered` trước khi khóa RAF của game, nên phép chiếu/PNG cùng khung thật. Lượt chẩn đoán20 frame cũng tái hiện lỗi chân xuống860px trước sửa. Kiểm hai ngón: CDP phát touchStart thật cho lái+thu/nhả cùng lúc; partial release dùng DOM PointerEvent với pointerId lấy từ sự kiện thật vì CDP không nhả riêng qua danh sách active points; cuối cùng native touchEnd nhả tất cả. Test DOM và thao tác giữ này đều lưu riêng. Các lượt driver hỏng trước khi chốt được giữ trong log/JSON và không tính vào mẫu đạt; PNG góc gần bị hook diều ghi đè đã bỏ để giữ trần50MB (`discarded-detail-images.json`).

Cả ba bộ ảnh cuối đều không có pageerror, lỗi HTTP hay GLB còn lỗi ở lần fetch cuối. Raw `ERR_ABORTED` trong lúc thay lượt tải vẫn được giữ nguyên trong JSON; không gọi đó là “0 requestfailed”.

Kết quả ảnh cuối: base dọc6/14, ngang0/14 nằm trong vùng an toàn; sau sửa cả28/28 đạt. Hai lượt dùng đúng cùng dãy gió tự nhiên (dọc4.17–6.91m/s, ngang4.04–7.03m/s). Tọa độ là tâm diều theo CSS px; điều kiện ảnh: x cách mép ít nhất 26 px, y từ 24 đến chiều cao−110 px, ngoài strip mở rộng 26 px. Đây là kiểm tọa độ/sự che bởi HUD; lỗi mặt nước nền được đánh giá riêng, không được che bằng kết quả chiếu.

<!-- J12BG_FRAME_TABLE -->
| Orientation | Sample | Before x/y px | In frame | After x/y px | In frame |
|---|---:|---:|---|---:|---|
| phone | 1 | 108.3 / 156.5 | yes | 183.8 / 185.7 | yes |
| phone | 2 | 91.7 / 144.3 | no | 184.0 / 185.7 | yes |
| phone | 3 | 80.3 / 111.6 | no | 184.3 / 185.7 | yes |
| phone | 4 | 61.0 / 79.3 | no | 184.0 / 185.7 | yes |
| phone | 5 | 53.8 / 88.6 | no | 184.3 / 185.7 | yes |
| phone | 6 | 50.9 / 131.6 | no | 184.3 / 185.7 | yes |
| phone | 7 | 49.4 / 164.1 | yes | 184.5 / 193.0 | yes |
| phone | 8 | 47.4 / 171.1 | yes | 184.4 / 199.9 | yes |
| phone | 9 | 35.3 / 177.3 | yes | 184.2 / 207.6 | yes |
| phone | 10 | 21.7 / 201.8 | no | 184.3 / 232.7 | yes |
| phone | 11 | 20.2 / 222.8 | no | 184.4 / 248.3 | yes |
| phone | 12 | 27.0 / 208.9 | yes | 184.5 / 238.1 | yes |
| phone | 13 | 27.4 / 166.2 | yes | 184.1 / 198.6 | yes |
| phone | 14 | 18.9 / 131.8 | no | 184.0 / 185.7 | yes |
| landscape | 1 | 257.0 / 53.8 | no | 232.1 / 42.9 | yes |
| landscape | 2 | 256.0 / 74.8 | no | 227.8 / 42.9 | yes |
| landscape | 3 | 256.0 / 79.2 | no | 227.0 / 42.9 | yes |
| landscape | 4 | 256.0 / 63.0 | no | 230.1 / 42.9 | yes |
| landscape | 5 | 260.6 / 49.2 | no | 233.8 / 42.9 | yes |
| landscape | 6 | 266.9 / 49.5 | no | 235.0 / 42.9 | yes |
| landscape | 7 | 270.7 / 48.3 | no | 236.2 / 42.9 | yes |
| landscape | 8 | 279.2 / 39.4 | no | 240.0 / 40.2 | yes |
| landscape | 9 | 279.9 / 18.9 | no | 240.0 / 35.1 | yes |
| landscape | 10 | 279.9 / 16.0 | no | 240.0 / 35.1 | yes |
| landscape | 11 | 279.9 / 33.7 | no | 240.0 / 35.1 | yes |
| landscape | 12 | 278.3 / 48.5 | no | 238.1 / 42.9 | yes |
| landscape | 13 | 273.4 / 48.4 | no | 236.8 / 42.9 | yes |
| landscape | 14 | 269.1 / 49.5 | no | 235.5 / 42.9 | yes |
<!-- /J12BG_FRAME_TABLE -->

<!-- J12BG_SCREENSHOTS -->
Ma trận đầy đủ sau sửa trong `after/` và `after-detail/` (đường dẫn tương đối dưới evidence):

| View | Day16h | Night21h |
|---|---|---|
| pc · flying | `pc-16-flying.png` | `pc-21-flying.png` |
| pc · reel | `pc-16-reel.png` | `pc-21-reel.png` |
| pc · pay | `pc-16-pay.png` | `pc-21-pay.png` |
| pc · left | `pc-16-left.png` | `pc-21-left.png` |
| pc · right | `pc-16-right.png` | `pc-21-right.png` |
| phone · flying | `phone-16-flying.png` | `phone-21-flying.png` |
| phone · reel | `phone-16-reel.png` | `phone-21-reel.png` |
| phone · pay | `phone-16-pay.png` | `phone-21-pay.png` |
| phone · left | `phone-16-left.png` | `phone-21-left.png` |
| phone · right | `phone-16-right.png` | `phone-21-right.png` |

`after/`: 20 ảnh camera chơi, mỗi ảnh có crop nguyên pixel `*-pose.png`. `after-detail/`: 20 ảnh toàn khung cùng tên ở đúng viewport/DPR, dùng QA camera gần phía trước để đọc tay/cuộn/dây/gaze; không dùng chúng cho bảng framing.

`before/`: đủ 10 ảnh PC toàn khung; phone giữ ảnh toàn khung `phone-16-flying.png`, `phone-21-flying.png` và cả 10 crop người đúng thao tác. Tám ảnh toàn khung phone trước sửa và 20 crop cận cảnh sau đã bỏ để giữ trần 50 MB; `retained-evidence-manifest.json` ghi hash và ảnh giữ lại tương ứng. Baseline pose cũng có hồi quy đỏ độc lập trên cả hai rig.

Mẫu gió: `phone-natural-01.png`…`14.png`, `landscape-natural-01.png`…`14.png`, giữ đủ trong cả `before/` và `after/`. Bổ sung: `after/pc-16-fallback.png`, `after/phone-16-reduced.png`, `after/phone-toast-loading.png`, `lantern-night-crop.png`; `base-smoke/01.png` là lượt game-shot ban đầu. PNG chỉ nén lại IDAT lossless, giữ nguyên pixel; `png-lossless-repack.json` lưu hash trước/sau và hash luồng pixel đã lọc. Nhật ký/JSON của các lượt driver hỏng vẫn giữ riêng, không tính là ảnh đạt.
<!-- /J12BG_SCREENSHOTS -->

### Góc trả và thời gian báo trước

| Tốc độ bước kiểm | Max góc/khung PC | Portrait | Landscape | Avatar ngoài khung |
|---|---:|---:|---:|---:|
| 60Hz | 6.00° | 5.94° | 6.00° | 0 |
| 30Hz | 12.00° | 7.33° | 12.00° | 0 |
| 20Hz | 15.00° | 10.98° | 15.00° | 0 |

Đây là bước mô phỏng, **không phải FPS SwiftShader**. Hồi quy dùng camera hook thật và orbit175°, kiểm cả đầu/chân xuyên suốt và frame đầu sau khi trả xong (`camera-test.log`, `base-camera-test.log`).

| Cao / dây | Gió tụt đột ngột | Gió giảm chậm |
|---|---:|---:|
| 3m /5m | 3.533s | 3.583s |
| 10m /20m | 3.217s | 3.267s |
| 18m /30m | 3.183s | 3.233s |

`warning-test.log` tính cả lệch pha HUD8Hz; F8 từ18m dùng bàn tay fixture cũ1.18m cho3.283s, nền1.617s. Glide là thay đổi mô phỏng có chủ đích của J12bG để đáp ứng cửa sổ3s; không giữ giả thông báo sau khi diều đã chạm đất, không đổi gió hay vật cản.

### Kiểm thử và phạm vi

<!-- J12BG_TESTS -->
| Kiểm thử | Trước | Sau |
|---|---|---|
| Root suite với loader và test-concurrency=1 | 770 pass /15 fail /2 skip | 795 pass /15 fail /2 skip |
| `node --test tests/` nguyên văn, Node24 | MODULE_NOT_FOUND `/work/repo/tests` | cùng lỗi CLI |
| Kite + fishing/LIFE2 client | baseline giữ log riêng | targeted-final.log:89 pass |
| N1/helmet/remote + fishing/LIFE2 | — | compat-final.log:36 pass |
| Server kite lease/LIFE2 | không có PGlite |4 test chặn bởi thiếu dependency |

Lệnh tương đương chạy toàn bộ root là `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs`. `test-comparison.json` đối chiếu tên lỗi, `newFailures=[]`. Không sửa test ngoài phạm vi để làm xanh. Mỗi lỗi dưới đây đều có trên cây nền và sau sửa:

- Esc and forced room/home closure release only dialogue ducking, cancel speech, and skip completion
- activities retain actual state counts and every authored coach key
- dialogue adds a social line, keeps original story lines, language and completion action
- first page code transfer delta stays under 10 KiB and art references have provenance
- front door pictures and OG art match approved provenance
- invitation uses the site mode and preserves legal, age, identity and boot hooks
- phone contact, call and quest labels have EN paths
- rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice
- rollback executes recovery in order when cleanup fails (all production calls stubbed)
- rollback executes recovery in order when cleanup succeeds (all production calls stubbed)
- save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock
- tests/ld_queue_frontage.test.mjs
- tests/ld_queue_server.test.mjs
- tests/ui3_brand.test.mjs
- tests/wave7_atlas.test.mjs
<!-- /J12BG_TESTS -->

Thử thêm `helmet_relb_regression.test.mjs` cũng gặp hai lỗi trên cả nền và bản sửa: `shipped N1 normals stay bit-identical; cover owns only position, with no stale tangent` và `shipped actor spawn timing sample (owned geometry, 30 fresh clones)`. Fixture đòi GLB full trong object Git lịch sử không có trong hộp; chưa tới phần đo/assert hình học. Giữ `base-extra-unavailable.log` và `compat-extra-unavailable.log`; không lấy lượt đó làm số liệu hiệu năng.

Lần chạy toàn kho khi Chromium còn bận phát sinh thêm `LD preload/stream/retry: dedup, tier 1`. Giữ nguyên `after-suite-contended.log`; hai lượt chạy riêng base/sau đều 21/21. Lượt toàn kho cuối chạy sau khi đóng Chromium có đúng 15 lỗi nền, không còn lỗi timing này; không sửa mã/test LD.

Fishing/LIFE2 hiện có được chạy nguyên bản. `js/life2.js` và mọi mã câu cá không đổi byte. **Không có `js/hobby/fish_mesh.js` hay fishing hold test trong cây nền này**: không thể tuyên bố đã chạy test không được cung cấp. Bộ test server cần PGlite, hộp không có server/node_modules; ghi lỗi thật trong `server-unavailable.log`, bàn giao host chạy lại.

<!-- J12BG_CHANGED_FILES -->
Tệp thay đổi (22):

- `KNOWLEDGE.md`
- `css/ui3/kite-hud.css`
- `docs/J12b_REPORT.md`
- `js/character.js`
- `js/hobby/kite_hud.js`
- `js/hobby/kite_mesh.js`
- `js/hobby/kite_pose.js`
- `js/hobby/kite_session.js`
- `js/hobby/kite_sim.js`
- `js/hobby/kite_spool.js`
- `js/hobby/kite_world.js`
- `js/n1_character.js`
- `js/player_hold.js`
- `tests/j12bF_camera.test.mjs`
- `tests/j12bF_hud.test.mjs`
- `tests/j12bF_materials.test.mjs`
- `tests/j12bG_camera.test.mjs`
- `tests/j12bG_hud.test.mjs`
- `tests/j12bG_look.test.mjs`
- `tests/j12bG_pose.test.mjs`
- `tests/j12bG_warning.test.mjs`
- `tests/j12b_kite_session.test.mjs`
<!-- /J12BG_CHANGED_FILES -->

### Tự phê bình và kiểm tra host

- Một phần khung hình là giới hạn biểu diễn: floor 30/32 px chỉ đạt khi không chạm cap 1,45; ở xa/landscape giấy có thể nhỏ hơn. Đuôi được scale cùng sail theo yêu cầu, nên chiều dài biểu diễn tới1.45×.
- Spool thêm một draw call, own lên 3 draw call kể cả TIER0; riêng spool vẫn<300tris, TIER0 tổng hình học vẫn dưới400. Chưa đo GPU timing.
- Một số góc camera chơi thật vẫn gặp mặt nước toàn cục ghi đè sân/người đã ghi ở J12b/J4. Bốn ảnh ban đêm bị che cả avatar: `after/pc-21-{reel,pay,right}.png` và `after/phone-21-flying.png` (`pose-image-diagnostic.json`). Ảnh đó không chứng minh được tư thế dù tọa độ chiếu hợp lệ; giữ nguyên để chủ dự án kiểm, bổ sung góc gần phía trước riêng cho tay/cuộn/hướng nhìn. Không che nước hoặc sửa world/terrain để làm ảnh đạt.
- N1 không có xương ngón: dùng grip morph chung để cuộn ngón; động tác kẹp dây là gợi tả, chưa tách riêng ngón cái/trỏ. Fallback là bàn tay kit đơn giản. Tư thế cần chủ dự án nhìn ảnh và xem chuyển động trên GPU thật, không chỉ số IK.
- Trước đây session trả đầu ngay khi kết thúc; nay falling đang hoạt động có đầu theo diều, nhưng khi chuyển sang thu hình sau endFlight, nhân vật trở về idle. Không giữ hold treo sau khi thoát.
- Chưa làm static hold/look cho avatar remote vì cần API production nối lease với rig. Không tạo thêm polling hay mở getter QA trong production.
- Claude cần kiểm TIER1/3 với GPU thật: tay/spool trước ngực, mép giấy/độ dài đuôi, core amber/bloom và chuyển động bước chân. Kiểm điện thoại thật dọc/ngang, native holds/cancel/rotation, toast khi loading bị giữ. Chạy fishing hold J12a nguyên bản sau ghép, server kite lease/LIFE2 khi có dependencies. Không dùng thời gian khung trong hộp để tối ưu.

STATUS: NO-GO: thiếu test fishing hold J12a trên cây được giao và PGlite cho test server; lỗi mặt nước nền còn che avatar ở một số góc, cần Claude kiểm trên GPU thật trước khi ghép.

## J12bH — camera liên tục, cuộn tre, tay kẹp và cây thật (01/11/2026)

Đã sửa đủ tám hạng mục trong phạm vi mã và kiểm chứng của hộp:
29 hồi quy mới đạt, 0 lỗi root mới, camera đúng cap, màu đèn đủ bốn TIER,
tay/cuộn đọc được và 0 vướng/3 phút ở cả ba seed opera. Vòng câu cá thực
vẫn bắt được cá và cast lại sau chuyển hệ. Nhánh sẵn sàng cho vòng kiểm
host được liệt kê ở cuối; giới hạn full asset/server được ghi riêng,
không coi là đã nghiệm thu trên GPU thật.

### Nền, phương pháp và phạm vi

Hộp nhận cây `095e332 base`, được giao là bản sao int/J12bG
(`a493d177`, đã ghép J12aF). Object `a493d177` không được mang vào hộp;
mọi số **trước** dưới đây chạy trên chính cây đầu vào `095e332`, không
suy từ ảnh hoặc số của một nhánh khác. `base.json` ghi việc này.
Baseline đã được lưu riêng ở `/work/j12bh-base`; các bài hồi quy mới
chạy lại trên nguồn đó. Không sửa `character.js`, `n1_character.js`,
nhánh fishing `poseHold`, main, renderer chung, cây cảnh hoặc nước.

Chỉ dùng gió sản xuất `kiteWind`, preset clear tự nhiên, đồng hồ thủ công
khi cần so từng khung. Ảnh ngày 10:00, đêm 21:00; không gọi QA wind,
không đổi tốc độ/hướng gió để lấy ảnh. Driver tạm dừng RAF, tiến session bằng đồng hồ thủ công rồi cho ba frame
native vẽ trạng thái đó; sau teleport phải snap cả target smoothing của
main và orbit driver trước khi đo launch. Không đổi geometry nước/cây
hoặc giấu asset để lấy ảnh. Bước mô phỏng 1/60 s không phải
thời gian dựng khung của SwiftShader. Không có phép đo hay kết luận FPS.
Các probe màu dùng chính shader diều và pipeline direct/HDR + bloom/FinalPass;
chúng tách màu vật liệu khỏi nền để lấy mẫu pixel có thể lặp lại.

Bằng chứng ngoài repo: `/work/evidence/j12bH/`. Các helper chạy được nằm
trong `tests/`; gói evidence chỉ chứa ảnh, JSON và log, khoảng **30.6 MB**
trước nén, dưới trần50 MB. `final-audit.json` ghi kiểm file và phạm vi.
Ảnh và suite được liệt kê bên dưới.

### Từng lỗi, thay đổi và hồi quy đỏ/xanh

| Mục | Nguyên nhân đã kiểm | Thay đổi | Trước → sau |
|---|---|---|---|
| 1. Landscape giật | Chọn hai slot theo projected.y trước correction, giao khoảng góc đổi nhánh | Một slot dưới strip: kymax=.42, kmin=.05; quaternion offset lưu qua khung, ease=1−exp(−6dt), cap tổng 6°; cap cả yaw boom | 600 khung tự nhiên: **30.483° → 1.126°** lớn nhất; 0 khung dưới HUD sau sửa |
| 2. Whip lúc phóng | Aim/framing ghi đè ngay quaternion trước launch | Giữ quaternion đã hiển thị trước launch, slerp cuối framing ≤15° (landscape ≤6°) | Sweep yaw ở 20/30/60 Hz: portrait **40.187° → 15°**, 0 khung mất avatar sau sửa |
| 3. Đi trong return/restore | relocation bị coi là đổi cảnh, cancel và restore(1); world xoá restorePending | relocation vẫn đi hết return/restore; chỉ teleport, mount, interior, photo, phone, activity, destroy dọn tức thì. Bước vị trí >3m phân biệt teleport với quãng đi bộ tích luỹ | W/A/S/D × return/restore × ba viewport × 20/30/60 Hz: **93–170° → ≤15°**, landscape ≤6° |
| 4. Lõi đèn trắng | Màu cộng sáng và exposure/bloom cao làm lõi HDR mất sắc | TIER2/3 trộn giấy tối với warm=(1,.55,.16)×.6, tỷ lệ .7; bù exposure, tint trước ACES, halo HDR .32. TIER0 sprite có tâm alpha ấm, TIER1 core ấm; clamp giấy đêm | Probe TIER2/3 **(254,251,242) → (205,138,60)**; cả bốn TIER đạt R≥G≥B, G/R≤.75 |
| 5. Cuộn như cốc trắng | Màu ngà, fill trắng chung; nắm ở giữa che band; gờ quá mảnh ở phone | Đúng palette gỗ/dây yêu cầu; vành tối trên side vertices; fill .085 nhân màu vertex; gờ rộng1cm; nắm đầu trục27cm, tâm cuộn cách palm11.5cm để lộ band | Palette/LOD/grip/fill đều đỏ ở nền, xanh sau sửa; 144/192/288/288 tam giác, một mesh; ảnh/crop phone ở dưới |
| 6. Tay trái sau đầu | Target ngắn, stance40°, Idle kéo vai về sau; sway lái thêm vào hướng tay kẹp | Vai thật +.45m dọc hướng dây, clamp x≤.40, y=1.55+.25sin(pitch), z≥.42 trước giới hạn giải phẫu; stance25°, torso nghỉ ổn định; tay trái chỉ theo dây | z local khoảng **.247m → ≥.39m** trên N1 ngắn; contact<5cm; ảnh rear PC và portrait thấy tay/dây cạnh đầu |
| 7a. Yaw cuối chuyến | Main lấy pState.yaw cũ sau khi bỏ pose | Gán pState.yaw=anchor.yaw mỗi frame và khi kết thúc; STATE mạng dùng cùng yaw | Test pState/anchor trước và sau endFlight: đỏ → xanh; không đổi protocol |
| 7b. Tung ngoài tầm với | Lift đẩy wrist/palm ngoài tổng hai đoạn tay | Clamp wrist vào sphere arm+forearm−2cm, bù offset palm; hạ lift trước khi rút tay về; xuất contact khả đạt trước solve; toss10cm/tiến2cm | N1 nữ launch lệch **8.151cm → <.00003cm** trong fixture; nam/nữ/fallback đều<5cm, không kéo dài xương |
| 8. Vướng cây opera | trunkNear(r3.5) biến mọi cây thành trụ rộng7m/cao9m, kể cả cây non; không phải lỗi bảng nhà/đường hoặc line collision | Query tán ellipsoid và thân từ kích thước cây runtime, grid dựng một lần khi launch; giữ nguy cơ với tán/thân thật và mái | Ba seed ×180s, session thật trên cả N1 nam/nữ: **9/7/2 → 0/0/0** |

`regressions-before-final.log`: **29 bài, 28 đỏ/1 xanh** trên cây đầu vào.
Bài launch portrait tại một yaw vốn đã dưới15°; sweep nhiều yaw mới tái hiện
regression của mục2. Fixture thuần không tái hiện mất chân 175–549ms mà
host ghi nhận; nó khóa thêm 0 khung mất avatar sau sửa, không nhận số host
làm số đo của hộp. Hồi quy N1 giữ kiểm<5cm và vòng fishing→kite→fishing
trực tiếp, không chèn setHold(null) để che lỗi chuyển hệ.

### Góc camera theo từng khung

Đơn vị °/khung; mỗi ô là **trước → sau**, lấy cực đại. Flight gồm 600 khung
liên tiếp sau30 khung launch, gió clear ở10h. Sweep launch dùng bảy yaw
từ−π tớiπ, bước20/30/60 Hz. Đi bộ thử cả W/A/S/D trong cả hai pha, tốc độ4m/s.
Dấu làm tròn6.000/15.000 không che vượt cap: dung sai số học1e−6°.

| Pha / tập đo | Portrait390×844 | Landscape844×390 | PC1280×720 |
|---|---:|---:|---:|
| Launch30, yaw ban đầu0 | 14.079 → 14.591 | 16.077 → 6.000 | 16.021 → 15.000 |
| Launch30, sweep yaw/bước | 40.187 → 15.000 | 41.630 → 6.000 | 41.551 → 15.000 |
| Flight600 | .776 → .821 | 30.483 → 1.126 | .833 → .833 |
| Return khi đi bộ | 168.672 → 10.911 | 169.763 → 6.000 | 169.941 → 15.000 |
| Restore khi đi bộ | 101.363 → 11.263 | 93.779 → 6.000 | 93.433 → 10.395 |

Nguồn: `regressions-before-final.log`, `regressions-after-final.log`, JSON từng khung
`camera-*.json`. Kiểm restore175° có thêm phép chiếu chân ở20/30/60 Hz:
0 khung ngoài viewport; landscape kéo dài smoothstep khi góc orbit lớn
để cap6° không làm hướng nhìn tụt sau vị trí camera.
Drag camera chủ động vẫn được nhường1.5s như trước; các cap trên dành
cho chuyển động tự động của diều, không khoá thao tác drag của người chơi.

Kiểm thêm trong game đã tải N1 lite, cây/footprints/HUD thật và nguyên
hàm updateCamera của main, bước1/60s. Mỗi viewport có30 khung launch,
600 khung bay,60 khung return; dịch chuyển pState4m/s từ0.2s sau khi thu
và tiếp tục qua restore để kích hoạt relocation. Đây là mô phỏng vị trí
đi bộ; kiểm đủ bốn hướng và hai thời điểm bắt đầu nằm trong hồi quy ở trên.

| Pha trong game | Portrait | Landscape | PC |
|---|---:|---:|---:|
| Launch30 | 13.889 | 6.000 | 15.000 |
| Flight600 | .839 | 1.132 | .849 |
| Return khi đi | 6.000 | 6.000 | 6.000 |
| Restore khi đi | 2.111 | 4.353 | 5.013 |

Cả ba viewport:0 khung mất avatar; landscape0 giao sail/HUD (kiểm cả
margin16 CSSpx quanh tâm diều với DOM rect của strip, exit và place).
DPR1 cho phép đo hình học trong game; bộ ảnh cuối dùng DPR3 đúng yêu cầu.
Nguồn từng khung `browser-camera-phone.json`, `browser-camera-landscape.json`,
`browser-camera-pc.json`; cả ba driver thoát0.

### Màu đèn, giấy và cuộn

Lấy pixel RGB8 qua WebGL thật, exposure4, HDR bloom strength.6,
threshold1.06/4; mẫu giấy kem cùng điều kiện. TIER0/1 direct,
TIER2/3 qua SceneAOPass/UnrealBloomPass/FinalPass.
Bảng này là phép đo material/pipeline ở tâm pixel, không lấy màu từ JPEG.

| TIER | Core trước | Core sau | G/R sau | Max giấy đêm sau /255 | Tam giác cuộn |
|---|---|---|---:|---:|---:|
| 0 | (255,255,207) | (255,140,41) | .549 | 186 | 144 |
| 1 | (255,158,56) | (255,140,41) | .549 | 186 | 192 |
| 2 | (254,251,242) | (205,138,60) | .673 | 186 | 288 |
| 3 | (254,251,242) | (205,138,60) | .673 | 186 | 288 |

Nguồn `before-lantern.json`, `after-lantern.json`, tám PNG tương ứng.
Bốn TIER đều R≥G≥B, G/R≤.75; giấy .729≤.8.
PNG crop từ cảnh đêm opera thật còn đo TIER1=(255,140,41),
TIER3=(201,132,55), G/R=.549/.657 ở pixel tâm(24,24); xem
`actual-night-core.json`. Cảnh TIER3 dùng avatar fallback vì thiếu full GLB,
nhưng shader diều, ánh sáng và chuỗi hậu kỳ là TIER3 sản xuất.
TIER0 vẫn chỉ một sprite, không thêm core quad; không Light mới.
HDR dùng cache shaderv4 theo TIER; remote truyền cùng TIER thật.

Cuộn dùng trục#8a5a2b, đĩa#a8743a, vành#6b4a2a, dây#e9dbc0,
hai gờ#6b5236. Vành dùng vertex hiện có, không cộng tam giác.
Khi quay cuộn, grip local(+.115,0,0) vẫn đúng palm; dây bắt đầu tại band,
sau đó qua tay trái. Không dời contact IK của tay phải để lấy ảnh.

Tự phê bình ở kích thước phone: cuộn nay đọc được là **gỗ + dây**:
hai đầu nâu, band kem và hai gờ tối tách nhau ngay trong crop pixel gốc
`spool-phone-day-crop.png`. Không còn khối ngà trơn giống cốc.
Mô hình vẫn giản lược; ở TIER1 không đọc được thớ tre hoặc từng vòng dây
mảnh, nên không tự nhận độ chi tiết như vật thật. Grip ở đầu trục là
thay đổi cần thiết: chỉ đổi palette mà để nắm giữa band vẫn che vật.

`pinch-phone-day-crop.png` và `pinch-pc-day-crop.png` cho thấy ngón/tay
trái nằm cạnh đường viền đầu, dây nối tiếp ra phía diều; dáng mặc định
đã giống đưa dây ra trước hơn là áp tay vào tai. N1 ngắn phải hạ lift
một chút để giữ chiều dài xương, đã ghi rõ số contact sau clamp.
Đèn HDR ấm và gọn hơn, không còn mảng bloom trắng; cảm giác độ nổi của
quầng trên GPU thật vẫn cần Claude đối chiếu. Các crop chỉ cắt pixel
từ PNG, không tô lại, không nâng độ phân giải; `crops.json` ghi vùng cắt.

### Chẩn đoán cây và bảng trước/sau

Generator `tools/gen_kite_spots.mjs`, exclusions và obstacle table đã được
đối chiếu với cây runtime. Thành phố hiện chỉ có **một** điểm opera:
`square(-6,91)`. Trong tất cả va chạm tự nhiên trước sửa, height từ bảng
nhà/đường và phép khảo sát footprint tại điểm va chạm đều0; tác nhân
là nhánh cây ground+9. Kit12/18 là cây non, tán nhỏ/cao4–8m, không phải
bức tường7m×9m. Model cũ kiểm vị trí diều, không kiểm dây qua cây.

`kite_trees.js` đọc treeSystem.recs/kits trong90m khi launch, tạo grid8m.
Cao/base dùng top/base+lift rồi sy; bán kính dùng rad×sxz×cs; tâm tán
theo offset/yaw/tilt. Tán ellipsoid thêm margin.45m ngang/.6m đứng,
thân dùng r0×sxz+.35m. Query dùng cả độ cao diều, nên diều cao hơn cây non
hoặc ngoài tán đi qua được. Test riêng vẫn vướng khi chạm thân thấp,
tán rộng/cao hoặc mái nhà. Camera giữ trunkNear3.5 riêng.

Protocol:180s/seed, clear tự nhiên, nhả tới30m rồi không lái, giữ cooldown5s
và thả lại khi được phép. Đo đủ mọi bãi opera được generator sinh.
Các seed là epoch milliseconds; không phải số gió nhân tạo.

| Bãi | Seed | Tangle trước: hand cố định (10h và21h) | Sau: hand cố định | Trước: session+N1 nam/nữ (10h) | Sau: session+N1 nam/nữ |
|---|---:|---:|---:|---:|---:|
| square | 1793481600000 | 8 | 0 | 9 / 9 | 0 / 0 |
| square | 1793481700000 | 11 | 0 | 7 / 7 | 0 / 0 |
| square | 1793481800000 | 3 | 0 | 2 / 2 | 0 / 0 |

Hai phép đo khác nhau vì session thật có palm/pose chuyển động, lùi chân
và thời gian thu/trả trước lần phóng tiếp; không trộn số của hai protocol.
Cả hai đều dưới mục tiêu≤1/3phút sau sửa. Nguồn:
`tangles-before.json`, `tangles-after.json`, `sessions-before.json`,
`sessions-after.json`, `runtime-trees.json` và log diagnose.
Fixture tối thiểu được browser probe sinh ở
`tests/fixtures/j12bH_square_trees.json`.

Không đổi vị trí bãi, exclusions, generator, mapdata hoặc output sinh.
Generator chạy hai lần byte-identical; dữ liệu đúng thì không dời bãi
để tránh lỗi collider. Rủi ro vướng khi người chơi chủ động lái vào
cây thật vẫn có; không tắt va chạm hoặc thêm miễn nhiễm cho quảng trường.

### Ảnh tự nhiên và kiểm câu cá

Bộ cuối có **80 ảnh cảnh**: mỗi hàng dưới đây gồm opera `square`
và `vuon_hoa_nguyen_du_1`, mỗi bãi ở10h/21h, mỗi giờ có đủ
`launch / flying / reeling / left / right`. Gió tại ảnh3.024–4.066m/s.
Tất cả80 ảnh có chân trong viewport; không ảnh nào là title/rotate gate.

| Nhóm | Viewport CSS | DPR | Pixel ảnh | Số ảnh | Avatar |
|---|---|---:|---|---:|---|
| phone-tier1 | 390×844 | 3 | 1170×2532 | 20 | N1 lite thật |
| landscape-tier1 | 844×390 | 3 | 2532×1170 | 20 | N1 lite thật |
| pc-tier1 | 1280×720 | 1 | 1280×720 | 20 | N1 lite thật |
| pc-tier3 | 1280×720 | 1 | 1280×720 | 20 | fallback do thiếu full GLB |

Danh sách đầy đủ80 filename, giờ, hành động, kích thước và rig ở
`captures/manifest.json`; lỗi thô và điều kiện chụp trong bốn JSON matrix,
tổng hợp `capture-summary.json`. Tên file theo đúng quy tắc
`<nhóm>-<spot>-<10|21>-<launch|flying|reeling|left|right>.jpg`.
Ảnh/crop tiêu biểu cần xem:

- `captures/phone-tier1-square-10-flying.jpg` và `-hands.png`: rear portrait, spool/tay kẹp.
- `spool-phone-day-crop.png`: crop gần cuộn tre, pixel gốc.
- `pinch-phone-day-crop.png`, `pinch-pc-day-crop.png`: silhouette tay/dây cạnh đầu.
- `captures/landscape-tier1-square-10-flying.jpg`: slot duy nhất dưới strip.
- `captures/pc-tier1-square-10-flying.jpg` và `-hands.png`: rear PC với N1 thật.
- `captures/phone-tier1-vuon_hoa_nguyen_du_1-10-launch.jpg`: tung ở vườn hoa.
- `captures/phone-tier1-vuon_hoa_nguyen_du_1-21-reeling.jpg`: thu dây đêm.
- `captures/landscape-tier1-vuon_hoa_nguyen_du_1-21-left.jpg`, `-21-right.jpg`: hai chiều lái.
- `captures/phone-tier1-square-21-flying.jpg`, `captures/pc-tier3-square-21-flying.jpg`: đêm TIER1/TIER3.
- Sáu `*-21-flying-lantern.png` là crop PNG để lấy mẫu màu không nén mất dữ liệu.
- `captures/fishing-caught.jpg`: receipt bắt cá trong vòng chuyển hệ.

Cả bốn matrix có0 pageerror. Landscape TIER1 có0 lỗi console/request/HTTP.
Phone/PC TIER1 có lần lượt một ERR_ABORTED của NPC/địa danh khi đổi vị trí,
0 HTTP lỗi và0 lỗi cuối trong assetFetchLog; N1 thật tải thành công.
TIER3 ghi16 console error,14 requestfailed,19 HTTP404 của full GLB,
audio/horizon không được gửi vào hộp; **không gọi đây là lượt asset sạch**.
Giữ nguyên lỗi thô, không thay full bằng lite qua route và không giấu fallback.

`base-smoke/` là lượt vào game bằng công cụ chuẩn `/opt/box/game-shot.mjs`
đã đạt trước khi viết driver riêng. Các thư mục có hậu tố
`diagnostic`, `spool-placement/` và ảnh `probe-tier1-*` lưu bước chẩn đoán,
không nằm trong80 ảnh nghiệm thu. Lỗi rotate gate/target sau teleport của
driver cũ đã được giữ riêng; không dùng chúng làm ảnh đạt.

Vòng browser dùng FishSession sản xuất, input Space/Escape và receipt LIFE2
solo thật: ready → casting/floating → hook/reel → **bắt cá rô phi** →
cất cần → thả diều → câu lại → cast lần2 → cất hết. Mồi20→19→18,
inventory fish_ca_ro_phi tăng0→1; không tự gán caught hoặc sửa kết quả lệnh.
Ở pha diều fish HUD tắt, spool hiện; ở pha câu spool tắt, kite inactive;
cuối vòng hai hệ đều inactive, không HUD/hold mắc lại.
Nguồn `captures/fishing-cycle.json`, `captures/fishing-caught.jpg`.
Regression rig còn kiểm trực tiếp contact casting/floating/reeling trước
và sau chuyển hệ: nam tối đa1.445cm, nữ1.644cm, fallback sai số số học.

### Suite, thay đổi và bàn giao

Kết quả cuối trên cùng Node24.21.0, không cài thêm dependency:

| Bộ kiểm | Trước | Sau |
|---|---|---|
| 29 hồi quy J12bH mới | 1 đạt / 28 trượt | **29 đạt / 0 trượt** |
| Kite + fishing + fishing hold + LIFE2 + Activities tập trung | đã chạy bộ nền tương ứng | **190 đạt / 0 trượt / 1 skip**, 191 ca |
| Toàn bộ root `tests/*.test.mjs` | 889 đạt / 8 trượt / 6 skip, 903 ca | **918 đạt / 8 trượt / 6 skip**, 932 ca |
| `node --test tests/` nguyên văn | MODULE_NOT_FOUND cho thư mục tests | Cùng lỗi đường dẫn của Node24 |

Skip tập trung là “N1 full male/female hold and release after clip update”,
vì chỉ có asset lite. Hồi quy mới chạy thật cả N1 lite nam/nữ và fallback,
không skip. Danh sách tám lỗi root trước/sau giống hệt theo file và tên test;
**không có lỗi mới**, không tăng số skip. `test-comparison.json` ghi phép so;
`base-root.log`, `root-final.log`, `targeted-final.log` giữ log đầy đủ.

Lệnh thay thế đúng cho Node24 của hộp:
`node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs`.
`final-suite-runs.json` lưu đầy đủ argv các lượt cuối. Generator hai lượt
và allocation/static frame guards đều đạt trong suite diều.

Tái chạy kiểm mới: `node --test tests/j12bH*.test.mjs`.
Driver ảnh: `node tests/j12bH_capture.mjs phone 1`, `landscape 1`,
`pc 1`, `pc 3`; đặt `J12BH_FISH=1` ở lượt PC1 để kiểm receipt/chuyển hệ.
Driver góc trong game: `node tests/j12bH_camera_browser.mjs landscape`
(hoặc `phone`, `pc`). Probe màu: `node tests/j12bH_material_probe.mjs after`.
Các driver browser dùng Chromium/Playwright có sẵn của hp-box, một Chrome
mỗi lúc, không cần npm/server dependencies.

Tám lỗi kế thừa từ cây đầu vào, giữ nguyên tên và nguyên nhân:

1. `tests/act_compact.test.mjs`: “activities retain actual state counts and every authored coach key” — hộp thiếu object git74050a34.
2. `tests/ld_invite.test.mjs`: “first page code transfer delta stays under 10 KiB and art references have provenance” — thiếu lịch sử/source4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481.
3. `tests/ld_queue_frontage.test.mjs` — thiếu package `ws` của server.
4. `tests/ld_queue_server.test.mjs` — thiếu package `ws` của server.
5. `tests/preship_fixset.test.mjs`: “rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice” — thiếu `@electric-sql/pglite`.
6. `tests/solo_public.test.mjs`: “release notebook preserves UTF-8 activity names and recent numeric ranges” — đoạn TRAFFIC-R4 có dấu? lỗi sẵn trong KNOWLEDGE; không sửa nội dung ngoài việc này.
7. `tests/tour_overlay_policy.test.mjs`: “save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock” — tool nền hardcode đường Chrome Windows.
8. `tests/ui3_brand.test.mjs` — thiếu `sharp`.

Server không có node_modules theo cấu hình hộp. Lần chạy bộ kite/LIFE2
server (`kite_lease`, `life2`, `life2_http`, `life2_spots`)
ghi rõ lỗi thiếu PGlite/ws ở `server-unavailable.log`; không cài
gói, không gọi đây là suite server đạt. Test client câu cá, fishing hold,
LIFE2 và Activities có kết quả riêng ở trên.

Danh sách 30 tệp thay đổi (hash nội dung trong `changed-files.json`):

- `KNOWLEDGE.md`
- `docs/J12b_REPORT.md`
- `js/hobby/kite_camera.js`
- `js/hobby/kite_mesh.js`
- `js/hobby/kite_pose.js`
- `js/hobby/kite_session.js`
- `js/hobby/kite_spool.js`
- `js/hobby/kite_trees.js`
- `js/hobby/kite_world.js`
- `js/player_hold.js`
- `tests/fixtures/j12bH_square_trees.json`
- `tests/helpers/j12bH_browser.mjs`
- `tests/helpers/j12bH_fishing.mjs`
- `tests/helpers/j12bH_png.py`
- `tests/j12bF_camera.test.mjs`
- `tests/j12bF_materials.test.mjs`
- `tests/j12bG_camera.test.mjs`
- `tests/j12bG_look.test.mjs`
- `tests/j12bG_pose.test.mjs`
- `tests/j12bH_camera.test.mjs`
- `tests/j12bH_camera_browser.mjs`
- `tests/j12bH_capture.mjs`
- `tests/j12bH_material_probe.mjs`
- `tests/j12bH_materials.test.mjs`
- `tests/j12bH_pose.test.mjs`
- `tests/j12bH_session_survey.mjs`
- `tests/j12bH_spool_probe.mjs`
- `tests/j12bH_tangle_survey.mjs`
- `tests/j12bH_tangles.test.mjs`
- `tests/j12bH_tree_probe.mjs`

Không có tệp asset/GLB/dependency, symlink, cấu hình bảo vệ, mapdata hoặc
output generator trong diff. Mã nguồn được chia nhóm camera, look, pose,
vướng cây; helper kiểm chứng và báo cáo ở commit cuối.

Claude cần kiểm trên host: GPU thật TIER1/3, điện thoại thật dọc/ngang
(DPR3), đủ asset full; flight tự nhiên600 khung + launch30 + W/A/S/D
trong return/restore; đối chiếu core sau bloom và cảm giác gỗ/dây ở
kích thước sử dụng; fishing cast/catch/chuyển hệ; hai người online để
thấy cùng yaw. Chạy lại suite server với dependencies đã cài và các
bài dựa vào lịch sử git đầy đủ. Không dùng SwiftShader để quyết định
hiệu năng hoặc tự nhận đã qua vòng nghiệm thu GPU của chủ dự án.

STATUS: GO


## J12bI — portrait launch, idle contrast, night lantern (03/11/2026)

Continuation of the interrupted run. The box supplies one flattened commit,
`dc51005` (`base`), containing the previous partial camera/HUD work and two
J12bI tests. Neither `bcbe03f9` nor `73ba45a1` is an available Git object;
there is no previous evidence directory and no J12bI report in that snapshot.
The existing work was retained and completed. Red/green comparisons below
refer to the supplied snapshot, not an unexecuted historical revision.
Evidence is under `/work/evidence/j12bI/`, images/JSON/logs only.

### 1. Phone portrait launch

`io.show` captures the quaternion currently displayed. The first orbit rebuild
no longer overwrites it. The launch aim follows an exact critically damped
angular spring (omega 14/s, zero initial velocity, 2.4% fixed-target error at
0.4 seconds). The orbit stays in place for the initial 0.4 seconds, then its
movement enters smoothly. A single final rotation cap is 8° during portrait
launch and 6° during portrait flight. Landscape and return/restore retain
their existing paths and bounds. Recent camera drag no longer bypasses
portrait launch safety for1.5s; the drag override remains for normal flight
and landscape. `recent-drag-red.log` and `camera-final.log` cover this edge.

Safety is checked after that rotation cap. If the current orientation cannot
fit the moving subjects, the camera retreats only as far as the projection
planes require, then releases that displacement smoothly. This adds no second
rotation correction. Both head and feet must fit x ±0.84, y −0.34…0.94; the
kite fits x ±0.84, y −0.48…0.56. Near/far projection bounds are also tested.

The inherited nominal 60-frame test was already green. Two stronger tests
fail on the supplied snapshot: retaining the displayed quaternion through
main's orbit rebuild, and easing into a critically damped 0.4-second response.
Both now pass (`camera-red.log`, `camera-green.log`). The full-bounds test also
checks all head/foot edges, rather than only the feet's bottom and head's top.

| Natural wind seed | Safe head/feet/kite | Max °/frame, Node | Yaw sign changes |
|---|---:|---:|---:|
| 1793481600000 | 60/60 | 1.9965 | 0 |
| 1793481700000 | 60/60 | 1.9852 | 0 |
| 1793481800000 | 60/60 | 1.0410 | 0 |

The sweep covers 6,867 launch frames at seven starting yaw angles and
20/30/60 Hz, all inside the safe frame, maximum 8.0000°/frame. The unchanged
J12bH return/walking fixtures still stay ≤15° (landscape ≤6°). The 600-frame
portrait continuation improves 7.8143° → 4.6560° maximum; landscape flight
remains 1.1159°, PC flight 0.8326°. The existing flight guard now checks ≤6°.

`camera-browser.json` executes the production orbit with actual N1 lite male,
real tree corridor and natural wind at opera square, 390×844 DPR1, TIER1.
Three seeds at 10:00 and 21:00 give **360/360 safe frames**, maximum **1.8829°**,
zero yaw reversals in every run. CPU rendering is only a functional proxy.
There are zero page/console/HTTP errors and one inherited-style ERR_ABORTED
for lechan.glb during teleport; the rig loads successfully without fallback.
`camera-phone-10.png` and `camera-phone-21.png` show the rendered launch view.
The standard `/opt/box/game-shot.mjs` smoke passed with zero JS/GLB failures.

Reproduce: `node --test tests/j12bI_camera.test.mjs tests/j12bH_camera.test.mjs`
and `node tests/j12bI_camera_browser.mjs`. Raw 180-frame projections and the
three 630-frame trajectories are saved alongside the logs.

### 2. Idle stats contrast

The interrupted run had already raised the group fade floor to opacity0.9.
That change is retained. The remaining small wind-direction text glyph used
teal and still fell below4.5:1 on bright scenes (4.0041:1 on white). It now
uses the readable secondary label color only while idle; active teal remains.
The strip still fades over600ms after the real six-second idle trigger.

Both the Node test (actual theme tokens, both themes against four light/dark
scene samples) and the browser computed-style test fail on that incoming
glyph and pass now. After the fade, all56 browser text/sample combinations
pass; minimum **4.9052:1**. The nighttime minimum is5.7500:1. The test uses the
production HUD, idle updates, computed opacity/background/text colors and
sRGB compositing before the WCAG luminance calculation, rather than assuming
that an opacity value by itself guarantees contrast.

Reproduce: `node --test tests/j12bI_hud.test.mjs` and
`node tests/j12bI_hud_browser.mjs`. Evidence: `hud-red.log`, `hud-green.log`,
`hud-before-computed.json`, `hud-after-computed.json` and browser logs.

### 3. Night lantern

The material scales the existing core billboard by1.6; TIER0 applies the
same factor to its sprite-only core radius. Geometry, triangle counts, halo
size, spool, string and the exposure-safe amber core colors stay unchanged.
The paper receives an amber transmission tint only after the night transition
begins; the shader cache is now v5. No new light, mesh, texture or asset.

The real WebGL probe runs all four tiers through the production tone mapping;
TIER2/3 also use SceneAOPass, bloom and FinalPass at exposure4. Night paper
changes from RGB(186,182,146) to **(187,142,58)**. The opaque core diameter is
**14 → 22 pixels** (1.571× after rasterization, material radius exactly1.6×).
Core colors remain **(255,140,41)** on TIER0/1 and **(204,137,60)** on TIER2/3;
all satisfy R≥G≥B and G/R≤0.75. There are zero white pixels in the measured
64×64 core/bloom region. Daytime RGBA buffers are byte-identical to the
incoming material on all four tiers.

`lantern-pixels.json` and the eight `lantern-before/after-tierN.png` files
preserve the samples and images. The final probe has zero page/console/network
errors. Two earlier probe attempts recorded an unrelated implicit favicon404;
the isolated probe now declares an empty favicon in its HTML. Their logs and
JSON remain under `first-*`/`second-*`; their material measurements agree.

The actual opera-square night views use natural wind3.5202m/s, 30m line,
390×844 DPR1, native game rendering (including TIER3 postprocessing). Crops
are64×64 source pixels, with no resizing or retouching:

| Crop | Actual core RGB | G/R | Rig/assets |
|---|---|---:|---|
| `night-core-tier1.png` | (255,140,41) | 0.5490 | N1 lite male, no fallback, zero JS/console/request/HTTP errors |
| `night-core-tier3.png` | (193,128,61) | 0.6632 | fallback because full N1 is absent; zero JS errors |

The full images are `night-phone-tier1.png` and `night-phone-tier3.png`;
`night-tierN.json` records rig, tier, GPU, state, wind, crop rectangle and raw
errors. TIER3 has9 console errors,7 failed requests and12 HTTP404 responses
for missing full GLBs/audio/horizon. **This is not a clean full-asset run.**
No assets were substituted or suppressed. The material-only HDR comparison
is independent of those absent world assets and passes all pixel checks.
At phone size the core is now a visibly broader orange point and the paper
reads amber; bloom does not whiten the core. Actual GPU appearance still
needs the normal host review; SwiftShader is only a functional/color proxy.

Reproduce: `node --test tests/j12bI_materials.test.mjs`,
`node tests/j12bI_lantern_probe.mjs`, and
`node tests/j12bI_night_capture.mjs 1` / `3`.
For the before/after probe, set `J12BI_MATERIAL_BASE` to the saved incoming
`kite_mesh.js`. All drivers write to `/work/evidence/j12bI/` by default.

### Final tests and handoff

| Suite | Supplied snapshot | Final |
|---|---|---|
| Final portrait camera regressions | 1 pass /4 fail | **5 pass /0 fail** |
| Expanded idle contrast | fail (direction glyph) | **pass**, computed minimum4.9052:1 |
| Core-radius material regression | fail | **pass** |
| Kite + j12a fishing + LIFE2 + Activities | root baseline includes these | **200 pass /1 inherited failure /1 skip**,202 tests |
| Root expanded suite |920 pass /8 fail /6 skip,934 tests | **925 pass /8 fail /6 skip**,939 tests |
| Literal `node --test tests/` | MODULE_NOT_FOUND | Same Node24 directory-resolution error |

`camera-final-tests-on-input.log` runs the final five tests against the saved
incoming camera sources (only module URLs in the external runner change).
The broader safe-frame sweep and recent-drag case are also red there, in
addition to the snapshot and damping tests. This confirms the continuation fixed a remaining safety
defect; it does not claim direct execution of unavailable73ba45a1.

All runnable kite, j12a fishing and LIFE2 checks pass, including N1 lite
male/female pose and fishing-hold transitions, fallback rig, tangle tuning,
allocation guards and generator checks. Activities has one inherited failure
because its historical Git reference is missing; it was not skipped or weakened.
The one targeted skip is the existing N1 full male/female hold test because
only lite assets are supplied. The root comparison keeps exactly the same
six skips and eight failing names, with **zero new failures**.

The eight inherited failures, unchanged in the before/after logs:

1. `act_compact.test.mjs` — “activities retain actual state counts and every authored coach key”: missing Git object74050a34.
2. `ld_invite.test.mjs` — “first page code transfer delta stays under 10 KiB and art references have provenance”: missing historical index.html at4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481.
3. `ld_queue_frontage.test.mjs` — missing server package `ws`.
4. `ld_queue_server.test.mjs` — missing server package `ws`.
5. `preship_fixset.test.mjs` — “rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice”: missing `@electric-sql/pglite`.
6. `solo_public.test.mjs` — “release notebook preserves UTF-8 activity names and recent numeric ranges”: existing corrupted TRAFFIC-R4 text in KNOWLEDGE, outside this change.
7. `tour_overlay_policy.test.mjs` — “save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock”: hardcoded Windows Chrome path in the inherited tool.
8. `ui3_brand.test.mjs` — missing `sharp`.

The server kite/LIFE2 suites were attempted separately and cannot run without
`ws`/PGlite (`server-unavailable.log`). No packages were installed. These are
environment limitations, not reported as passing server tests.

Exact root command:
`node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs`.
Targeted command:
`node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/j12b*.test.mjs tests/j12a*.test.mjs tests/life2.test.mjs tests/act*.test.mjs`.
`test-comparison.json` records counts, identical failure names and commands;
`incoming-root.log`, `root-final.log` and `targeted-final.log` are the raw logs.

Three separate item commits carry the requested Co-Authored-By trailer.
The camera commit also updates the J12b KNOWLEDGE subsection. Scope is limited
to camera framing, kite HUD CSS, lantern material, their tests and documentation.
`preserved-files.json` verifies ten pose/spool/tangle/simulation/rig files are
byte-for-byte identical to the supplied snapshot. No protected configuration,
asset/dependency, symlink, generated map data, push or deployment is included.
Evidence is approximately2.9MB, below30MB; `final-audit.json` inventories it.

The implementation and available box checks are complete. Host follow-up is
real-GPU/DPR3 visual review and rerunning the historical/full-asset/server
checks in an environment that actually supplies those inputs. No performance
conclusions are drawn from CPU Chromium.

STATUS: GO

## ACT1 - host camera follow-up (2026-11-04)

Real RTX 4060 through gpulock, real rAF, phone DPR3 TIER1 / PC TIER3.
The delayed orbit handoff is replaced with a t0 omega5 blend and framing spring;
portrait launch6 degrees, PC7.5, portrait restore6. Translation protects the
rendered subjects after simulation and during restore. Landscape/flight and
existing camera tests keep their original assertions. Four real dt fixtures and
3 seeds x7 yaws x20/30/60Hz fail on base and pass after the change.
Optional item3 stays unfinished: the safe retreat still shrinks the early avatar.

| Revision/device | Cap frames max | Rotation max | Safe launch frames | Kite abs x max | Settle ms max | Restore peak | Avatar ratio min |
| --- | --- | --- | --- | --- | --- | --- | --- |
| base/portrait | 14 | 8.000 | 1885/1983 | 0.852 | 6278.800 | 6.950 | 0.231 |
| base/landscape | 0 | 6.000 | 813/905 | 1.325 | 5354.500 | 6.000 | 1.035 |
| base/pc | 11 | 15.000 | 0/846 | 1.998 | 5764.700 | 10.602 | 1.030 |
| final/portrait | 0 | 6.000 | 1896/1896 | 0.820 | 6232.000 | 6.000 | 0.281 |
| final/landscape | 0 | 6.000 | 764/846 | 1.316 | 5543.600 | 6.000 | 1.025 |
| final/pc | 0 | 7.500 | 0/745 | 3.212 | 5701.400 | 10.600 | 0.932 |

Safety counts apply as a gate to portrait only. See the host report for every
seed/spot/hour comparison and strict settle failures, including the first
candidate's night run that drifted just beyond1 degree. Evidence:
act1-red-complete.log, act1-continuation-green.log, regressions-green.log;
quality/*-kite-* and quality/flight-* frame sheets. Full tables: C:/Users/Admin/hp-world-work/jobs-out/ACT1/ACT1_REPORT.md.
Current numeric audit: kite settle portrait/10/square/0.
