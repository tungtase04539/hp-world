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
