# J13a — bàn cờ đá 3D

Ngày thực hiện: 31/10–01/11/2026. Bằng chứng: `/work/evidence/j13a/`.

## Phạm vi và base

Bản sao trong hộp bắt đầu ở `0e00339` (`base`), không có object `3df64070` nêu trong đề. So sánh trước/sau, kiểm tra phạm vi và thử nghiệm base dùng `0e00339`; không khẳng định đã kiểm được một object không có trong hộp. Không sửa engine Cờ tướng, server, main, post, audio, input hay các tệp của J13b/J12.

Các tệp thay đổi:

- 16 mô-đun trong `js/act3d/`: boot, tables, seat-state, board-math, fx-data, fx-timeline, seat, board3d, textures, xq-pieces, xq-game, chess-fx, board-sound, board-hud, board-copy, và placeholder chess-game (không có adapter Cờ vua sản phẩm).
- `css/ui3/board3d.css`; bốn SVG `assets/uikit/activities/ic-co-{tuong,vua}-{24,48}.svg`, giữ path của Claude Design và thêm provenance.
- `js/life.js`: import/init, API, pose delegate, loại chess khỏi prompt cũ, hành động hai hàng danh bạ, bàn ambient. `js/life_solo.js`: chỉ thêm ba phương thức kho boards vào object trả về. `js/phone/activities.js`: chỉ dòng đặt text tab, giữ nguyên hai nhánh nhãn cũ.
- Các `tests/j13a_*.test.mjs`, hai fixture `tests/fixtures/j13a_*.mjs`, đầu §10 `KNOWLEDGE.md`, báo cáo này.

Không thêm localStorage key, asset GLB, dependency, symlink hay nội dung trong thư mục cấu hình bị cấm. Các script trình duyệt và ảnh chỉ nằm trong evidence.

## Host API v1

Host, session, adapter, PieceSet, grid, snapshot, kết quả và store công khai dùng `apiVersion: 1`. `validateAdapter` từ chối major khác 1, thiếu phương thức hoặc PieceSet dưới 32 slot. Giữ đủ phương thức hợp đồng: `setPieces`, `animateMove`, `result`, `pickPromotion`, `status`, `announce`, `thinking`, `error`, clock/audio/store/record. Adapter không biết DOM/camera; host không gọi luật để chọn nước.

Tọa độ: +z về ghế 0; file 0 bên trái ghế 0, rank 0 gần ghế 0. Grid Cờ tướng đổi hàng engine bằng `9-floor(cell/9)`. Camera ở phía ghế thực; board yaw đặt nearSide trước người ngồi. Ghế 1 nhìn quân đen gần mình. Cờ vua luôn ghế 0; lựa chọn quân tối quay board π. Trường hợp nhớ Cờ vua nhưng phòng online có người khác giữ Cờ tướng tự mở Cờ tướng và khóa Cờ vua.

Mở rộng tương thích, không bắt J13b triển khai: `xq-game.leave()` ghi receipt cuối trước dispose; `xq-pieces.setOpacity(slot,u)` hỗ trợ fade giảm chuyển động; QA `project(cell)` hỗ trợ chạm canvas bằng tọa độ màn hình. `chess-game.js` chỉ giữ placeholder đúng đề, J13b thay toàn bộ. Fixture 16 hình trụ chỉ nạp khi QA yêu cầu `game:'fixture'`, dùng kiểm mặt bàn gấp, bắt quân đứng và chọn/hủy phong cấp; không phải bộ quân sản phẩm.

Xiangqi giữ nguyên authority LIFE1, options npc/level/clock, request/idempotency và optimistic prediction hiện có. Chênh lệch moveLog liên tục được phát từng ply; mất đoạn thì reconcile toàn bộ. Đáp án NPC có tối thiểu 450 ms trạng thái đang nghĩ sau nước của người chơi. Thành tích chỉ ghi kết quả authority, khóa `point|ply|reason|board`; QA position không ghi thành tích.

## Ghế, camera, input và cleanup

Nhấn E hoặc nút ngữ cảnh trong 3,5 m: poll, chọn ghế, focus LIFE1, đặt pose, rồi tải session. Hai người online đã chiếm bàn mở overlay xem ván. Pose y dùng `footSurfaceY-.44`, z ±1 m như base. Chuyển động không nhấc người khỏi ghế. Pointer capture ở window đứng trước joystick và camera drag; một ray cắt mặt bàn, không raycast quân. Phím mũi tên và Enter/Space dùng cùng đường tap.

Mọi `end(reason)` thu hồi session, input, pose, HUD, camera và FX; không gửi LIFE1. Rời bàn tường minh khi đang chơi Cờ tướng yêu cầu xác nhận và gửi đúng một `leave`. Phone chỉ ẩn HUD; overlay 2D tạm dừng input 3D; clock vẫn dựa trên authority. Các session Cờ vua được lưu qua snapshot/store và adapter resume.

Camera giải theo tỷ lệ chiếm chỗ trong dải trống, clamp 0,6–1,8 m; near giữ 0,3 m. Portrait dùng FOV ngang 50°, FOV dọc đổi theo aspect. PC/landscape dịch hình bàn sang trái. Camera vào ghế ease lift 800 ms; FX không rung camera. `vehfx` chạy trước và trả FOV về nền mỗi frame; host viết FOV sau nó, nên hai cập nhật projection được chấp nhận, không gọi nếu không đổi FOV/offset.

| Viewport | Game | Pitch | FOV dọc | Cự ly m | Fill | Offset X px |
|---|---|---:|---:|---:|---:|---:|
| 390×844 | Xiangqi | 62° | 90,521° | 1,05495 | 92% chiều rộng | 0 |
| 390×844 | Chess | 78° | 90,521° | 0,83784 | 92% chiều rộng | 0 |
| 844×390 | Xiangqi | 55° | 42° | 1,18047 | 86% chiều cao | 86 |
| 844×390 | Chess | 71° | 42° | 1,06403 | 86% chiều cao | 86 |
| 1280×720 | Xiangqi | 52° | 40° | 1,22679 | 80% chiều cao | 112 |
| 1280×720 | Chess | 68° | 40° | 1,12619 | 80% chiều cao | 112 |

Số thô: `camera.json`; test chiếu lại các góc bàn trong cả hai hướng. Khi rời: khôi phục cam yaw/pitch/dist, FOV nền đọc trước lần viết đầu, xóa view offset, clear pose và lớp CSS.

## Vật liệu, dấu, hiệu ứng và âm thanh

Bàn đá dùng pitch 80 mm, panel 740×820 mm, sông trống. Bàn gỗ 660×660×6 mm, ô 75 mm; hai nửa mở 400 ms và gấp 300 ms trong mép bàn đá. Quân tướng Ø68×22 mm, Tướng cao 26 mm; body và decal face mỗi loại một InstancedMesh. Atlas Hán/Việt dùng font OFL đi kèm, chờ font trước khi vẽ, vẽ lại khi font tải xong. Dấu và bóng tiếp xúc dùng chung một atlas/mesh; selection overlay riêng cho quân đứng. Vật liệu đêm emissive tối đa .18; bảng dấu đổi sang màu đêm.

FX_DATA giữ nguyên schema/giá trị effects.json và có fixture so sánh sâu. Capture/check/win/lose/draw dài 900/1100/2600/2400/900 ms. Dust/paper/line dùng buffer đã cấp; clock FX chung có freeze. PieceSet setPose thuộc host trong animation. Capture hỗ trợ `capture.cell` khác đích (en passant), secondary moves và promotion. Giấy chạm bàn, nghỉ 4 s rồi fade 600 ms. Chữ Baloo 2 800 skew −.12 và banner quay về camera. TIER0 dùng chip/banner/12 mảnh giấy DOM, không thêm draw call FX; reduced motion dùng fade, không lift/slide/pulse/fall, giữ âm thanh và grade.

Thua TIER2–3: `#scene` filter `saturate(.35) brightness(.9)` với transition 900 ms; HUD DOM giữ màu. Không gọi FinalPass.setGrade vì nó dựng lại material. TIER1 chỉ đổi màu vật liệu; TIER0 vignette. Ván nữa/rời bàn trả màu trong 600 ms.

Các synth tự viết, không sample:

| Cue | Công thức |
|---|---|
| Clack | 3 biến thể, noise bandpass 1,8–2,6 kHz Q6 trong 6 ms + partial khoảng 1,9/3,1 kHz, lệch pitch ±4% |
| Slide | 2 biến thể noise lowpass 1–1,2 kHz, 150–200 ms |
| Topple | Knock trầm, nảy +140 ms −8 dB, +250 ms −14 dB |
| Chiếu | Một trống sine 70→52 Hz, noise thump, 0,9 s |
| Gong | Partial ×1/1,47/2,09/2,56/3,18 của 180 Hz, beating chậm, decay 2,5 s; duck nguồn board-gong |
| Paper | Puff highpass 60 ms, các hạt sột soạt 20 ms trong 0,35 s |
| Lose | Sáu nốt ngũ cung êm, đi xuống, khoảng 6 s |
| Draw / fold | Hai nốt nhẹ / tiếng đặt gỗ mềm |

AudioContext dùng chung và tạo lười; resume trước play. Gain SFX = .5×master×sfx, music = master×music; muted/kênh 0 không tạo node. Mọi node disconnect khi ended. `setCue(id,fn|null)` thay synth để gắn bản thu sau này; override gong vẫn duck 2,5 s.

## Kho và tab

`state.boards` nằm trong `hp3d.life.solo.v1`, version vẫn 1, không chạm rooms/progress/awards/receipts. `get/set` clone JSON, tối đa 16 KiB/key; `record` đếm W/L/D từng game và vòng 64 khóa chống trùng. Online chỉ lưu thành tích hiển thị cục bộ, không gửi server.

Tab Bàn cờ đứng thứ ba sau LIFE2, có bàn gần nhất, đường đi, ngồi khi gần và thành tích. Nhãn LIFE2 giữ nguyên vì việc đổi thành “Câu cá & diều” thuộc J12a; dòng dự phòng trong phone/activities.js không bị sửa.

## Kiểm thử và ngân sách

Perft engine nguyên trạng: depth 1 **44**, depth 2 **1.920**, depth 3 **79.666**. Các luật chân ngựa/mắt tượng/sông/cung/pháo/lộ mặt tướng, chiếu bí, bí nước và snapshot lặp đều đạt.

| Lệnh kiểm tra | Base | Sau J13a | Bằng chứng |
|---|---|---|---|
| `node --import ./tests/net/register.mjs --test tests/j13a_*.test.mjs` | Chưa có | 80/80 đạt | `logs/j13a-final.log` |
| Nhóm 9 suite cũ trong đề | 39 đạt / 1 lỗi | 39 đạt / cùng 1 lỗi | `logs/base-targeted.log`, `logs/targeted-final.log` |
| Toàn bộ `tests/*.test.mjs`, loader và concurrency=1 | 725 đạt / 15 lỗi / 2 skip (742) | 805 đạt / cùng 15 lỗi / 2 skip (822) | `logs/base-exact-full.log`, `logs/full-final.log` |
| 10.000 bước board/FX thật trong Node có GC | — | −6.560 byte retained, dưới 64 KiB | diagnostic trong `j13a-final.log` |

`tests-comparison.json` xác nhận danh sách lỗi base và cuối giống hệt, không có lỗi mới. Những lỗi được giữ nguyên:

- `act_compact`: thiếu git object `74050a34`.
- `audio_review`, `npc_talk_runtime`: DOM mock thiếu `dots.append`.
- `en_polish`: assertion nhãn quest tiếng Anh cũ.
- Ba bài `ld_invite`: đường ảnh front-door/provenance, assertion PUBLIC_SOLO cũ và thiếu lịch sử `4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481`.
- `ld_queue_frontage`, `ld_queue_server`: thiếu `ws`.
- Ba bài rollback `preship_fixset`: thiếu PGlite và `powershell.exe`.
- `tour_overlay_policy`: đường Chrome Windows không tồn tại.
- `ui3_brand`: thiếu `sharp`; `wave7_atlas`: canvas mock không có image data cần thiết.

Số thô và lỗi đầy đủ nằm trong các log nêu trên; không sửa/skipping test cũ để làm xanh. CPU SwiftShader chỉ dùng kiểm chức năng và cấu trúc draw calls/triangles, không kết luận FPS hay thời gian khung. Các số đo cấu trúc hiện có (median ba frame cho bàn thường; FX chụp tại mốc đã nêu):

| TIER | Game / trạng thái | Calls | Triangles | Giới hạn |
|---:|---|---:|---:|---|
| 0 | Xiangqi, sau hai lượt người/NPC | 4 | 5.062 | ≤5 / ≤6.000 |
| 3 | Xiangqi, sau hai lượt người/NPC | 4 | 10.054 | ≤6 / ≤16.000 |
| 3 | Capture 350 ms | 5 | 10.084 | FX +1 call |
| 3 | Check 400 ms | 6 | 10.054 | FX +2 calls |
| 3 | Win 1.200 ms | 7 | 10.388 | FX +3 calls, trần +4 |
| 3 | Lose 1.300 ms | 4 | 10.050 | FX +0 |
| 3 | Draw 300 ms | 5 | 10.056 | FX +1 |
| 0 | Cả năm FX | 4 | 5.058–5.062 | FX +0 |
| 3 | Fixture quân đứng, bàn gấp đã mở | 4 | 826 | Chỉ kiểm host, không phải bộ quân J13b |
| 3 | Fixture quân đứng, capture | 5 | 860 | Không phải ngân sách bộ quân J13b |
| 0/3 | Cờ vua đầy đủ | — | — | Claude đo sau gộp J13b |

Các mức triangles khác nhau vì dấu nước trước/chiếu/impact và contact shadow; budget tính group phiên hiện/ẩn bằng hai lượt renderer.render của scene cùng camera, không chạy lại composer/post và không so hai lượt world khác nhau. Bàn gấp thêm một InstancedMesh/draw call. Không có shadow caster ở quân/FX.

Phone portrait: HUD chơi 15,57%; TIER0 check 17,60%, win 24,45%, draw 17,22%; sheet kết quả 24,69%. PC: HUD chơi 4,17%; TIER0 win 11,15%, các FX còn lại dưới 5%. Không ô chơi nào bị HUD che trong tám ảnh gameplay. Kiểm tra thêm 844×390: 30 quân thấy được, không ô ngoài màn hình/che bởi HUD.

Trước sit chỉ có `/js/act3d/board-boot.js` (8.153 byte tại lượt matrix; bản cuối 8.141 byte), không CSS/mô-đun session. First-sit đo 131.964–132.460 byte thô, dưới 220 KiB; số chính xác mỗi profile trong JSON. Không đo thời gian tải bằng CPU.

Ảnh gameplay bắt buộc (điện thoại 390×844, DPR3; PC 1280×720):

| Bàn | Ngày | Đêm |
|---|---|---|
| Nhà hát, PC | `xq-chess-opera-day-pc.png` | `xq-chess-opera-night-pc.png` |
| Nhà hát, phone | `xq-chess-opera-day-phone.png` | `xq-chess-opera-night-phone.png` |
| Tam Bạc, PC | `xq-chess-lake-day-pc.png` | `xq-chess-lake-night-pc.png` |
| Tam Bạc, phone | `xq-chess-lake-day-phone.png` | `xq-chess-lake-night-phone.png` |

Các bộ ảnh còn lại:

- `fx-{capture,check,win,lose,draw}-t{0,3}-{phone,pc}.png`: 20 ảnh tại 350/400/1200/1300/300 ms.
- `fx-capture-reduced-{phone,pc}.png`, `fold-unfold-{phone,pc}.png` tại 200 ms, `fx-standing-capture-{phone,pc}.png`.
- `marks-selected-pc.png`, `tab-ban-co-{phone,pc}.png`, `xq-chess-opera-day-landscape.png`, `result-lose-{phone,pc}.png`, `fallback-2d-pc.png`, `labels-viet-pc.png`, `promotion-pc.png`.

Ảnh bổ sung tab/result/landscape trên phone được đưa về CSS pixels; bốn ảnh PC bổ sung tab, fallback, nhãn Việt và dấu chọn được giảm còn 960×540 để giữ gói dưới 50 MB. Tám ảnh gameplay, toàn bộ ảnh hiệu ứng/bàn gấp/quân đứng, ảnh phong cấp và kết quả PC giữ nguyên kích thước. `pack-png.mjs` chỉ nén lại IDAT không mất dữ liệu, lưu hash byte đã giải nén trong bằng chứng.

`browser-summary.json` đạt (`pass:true`, `issues:[]`). Cả hai bàn dùng E/nút ngữ cảnh thật, Bắt đầu và chạm canvas `64→1`, chờ NPC rồi `88→71`; mỗi lượt đạt ít nhất bốn ply. Tám ảnh gameplay có 30–31 quân trong khung, không ô chơi bị che hoặc ngoài viewport. Không mở panel toàn màn hình trong lúc chơi/FX. Các ảnh FX có đủ TIER0/TIER3, phone/PC, giảm chuyển động, bàn gấp 200 ms và quân đứng.

Cleanup bằng Rời bàn, teleport, máy ảnh, lên xe và hoạt động khác đều trả FOV 60°, tắt view offset, xóa filter/lớp board3d, bỏ pose và scene phiên, hiện lại bàn ambient/ông cụ. Phone chuyển `hidden` rồi trở lại; fallback 2D chuyển `paused` rồi trở lại. Hủy Rời bàn gửi 0 lệnh; đồng ý gửi đúng 1 `leave`; rời khi chưa vào ván không gửi thêm. Xin thua ghi một kết quả authority; Ván nữa phục hồi màu. Picker phong cấp có bốn nút 44 px, hủy không đi quân, chọn Mã đổi đúng slot.

Bốn profile và các lượt chốt có 0 pageerror/console.error, 0 lỗi HTTP hoặc request thực sự hỏng. Hủy stream `ERR_ABORTED` được ghi riêng, theo quy tắc của `/opt/box/game-shot.mjs`; các lượt chốt còn kiểm `assetFetchLog`, không có URL mà lần tải cuối bị lỗi. Không có request font mới sau khi ngồi. Bản tổng hợp giữ nguyên việc lượt PC cũ dừng do harness bấm lại nút máy ảnh tự mở, và một lượt UI bị SIGTERM; `ui-final-pc3.json` cùng `promotion-final-pc3.json` chứng minh phần kiểm tiếp nối, không sửa raw thành pass. Chi tiết tái lập ở `RUNS.md`.

Kiểm phạm vi trong `scope.json`: 38 tệp hợp lệ, không symlink, engine Cờ tướng và thân lệnh solo byte-for-byte như base; diff LIFE1/phone nằm đúng các vùng được phép. `scoped-existing.diff` và `commit-audit.json` đi kèm. Bằng chứng khoảng 49,7 MB trước đóng gói, dưới 50 MB; log toàn suite cũ được gzip và liệt kê trong `compressed-logs.json`, các log cuối/base chính giữ dạng văn bản.

## Giới hạn và phát hiện trên base

- Solo `leave` của base chỉ đặt joined=false, không kết thúc game; server `leave` trả draw/left. Câu xác nhận có sẵn nói “ván dở tính là thua”. Giữ authority và copy theo đề; không tự ghi một trận thua giả. Cần một việc riêng thống nhất chính sách/copy.
- Không có server node_modules/PGlite. `server/test/life.test.js`, `life_http.test.js`, `life2.test.js`, `life2_http.test.js`: **run by Claude on the host**. Server không thay đổi.
- TIER3 chuyển đường asset sang assets đầy đủ, hộp chỉ có lite. Máy chủ QA ánh xạ những URL thiếu sang đúng tệp assets_lite đã cấp và ghi `aliases` trong JSON; không chép asset vào repo. Không chứng nhận hình học world bản full hay multiplayer thật bằng lượt này.
- Cờ vua local sẽ do J13b cung cấp. Người online khác không thấy ván Cờ vua cục bộ; không xây Western chess PvP.
- Target ≤1,5 s first sit trên điện thoại thật chưa đo bằng CPU Chromium; cần kiểm trên máy thật. Không dùng thời gian SwiftShader để điều chỉnh perf.

## Tự đánh giá thị giác / design gaps

Geometry, texture, từ ngữ và synth tự làm theo reference; SVG có provenance Claude Design, Phố Cảng, self-made. River được xóa theo quyết định chủ dự án dù ảnh reference cũ có chữ. Các PNG so cạnh reference và trước/sau ambient nằm trong `quality/`: `stone-reference.png`, `faces-reference.png`, `words-reference.png`, `fold-reference.png`, `ambient-before-after.png`, `phone-day-night.png`.

Bàn đá và mặt quân đọc rõ hơn ambient cũ; viền Tướng và glyph giữ được độ đọc trên điện thoại. Vân đá khi nhìn sát còn đều hơn mẫu thiết kế, và thân gỗ chưa có sắc độ phong phú như ảnh tham chiếu mặt quân. Ánh sáng đêm cố ý giữ bàn sáng hơn môi trường nhưng vẫn cần art review trên GPU thật. Ông cụ là mô hình sẵn có của base, còn góc cạnh; không thay nhân vật trong phạm vi này. Chưa thể đánh giá silhouette Cờ vua qua fixture hình trụ: đó là phạm vi J13b. Canvas export dùng tài nguyên hỗ trợ/blob không kèm đủ; đối chiếu định lượng bằng JSON/runtime và đối chiếu hình bằng PNG có sẵn, không tự tạo phong cách khác.

STATUS: GO

## J13aF

Ngày 01/11/2026. Một lượt sửa theo F1–F24; bằng chứng riêng tại `/work/evidence/j13aF/`. Bản sao hộp chỉ có commit gốc `6a5bdcd` (`base`), không có ref `box/J13a` hoặc object `5f119fb7`. Bản đối chứng bất biến nằm ngoài repo ở `/work/base`; mọi so sánh mã dùng `6a5bdcd`. Không sửa engine, server, post, package, mapdata hoặc placeholder Cờ vua; không push/deploy, không cài phụ thuộc.

Host, game và PieceSet vẫn `apiVersion:1`. Trường host mới duy nhất là **tùy chọn** `maxAnisotropy:number=1`; session lấy khả năng renderer, cap 16. Adapter fixture v1 không biết trường này vẫn validate, chạy bắt quân và giữ đúng `instanceColor` khi bay. Danh bạ được truyền qua hunk `initBoardBoot` sẵn có của `life.js`; `board-boot.js` còn 6.285 byte, không nạp thêm act3d/CSS trước sit.

### Thay đổi và hồi quy

| Finding | Nguyên nhân và thay đổi | Hồi quy trước → sau |
|---|---|---|
| F1 | Glyph bị minify; atlas 1024 ở TIER1–3, chỉ TIER0 512. Stroke mực .035R trước fill; trilinear + anisotropy cả khi đổi nhãn/đêm. | `j13aF_faces`: stroke/order, atlas, map anisotropy trượt base → đạt. |
| F2 | Nhãn Việt nhỏ và bị vòng trong bó hẹp; bỏ vòng .8R, font 800, fs tối đa .62R, rộng tối đa 1.7R, cùng stroke. | Fake measureText: “Tướng” ≥1.4R, mọi từ ≤1.7R, không vòng trong; trượt → đạt. |
| F3 | Quad cũ để vòng dưới đĩa; ô có quân dùng tối thiểu `2*(radius+.009)/.9`. Nét XQ 9% quad; thêm giới hạn `(radius+.006)/(.45-.045)` để mép trong thật sự cách quân ≥6 mm. Quad đĩa R34 =98.765 mm, vòng trong 40 mm, ngoài 48.889 mm. Chấm ô trống vẫn 76.8 mm. | `j13aF_marks`: kích thước và nét atlas trượt → đạt. |
| F4 | Quân bay, chữ và banner ghi depth gây AO. Clone material một lần/bind, depthWrite=false, transparent; tối đa 2 slot mỗi phần geometry, order 6; thân/mặt XQ thêm 2 calls. Ẩn slot chính khi bay, trả khi chạm bàn, stop ẩn bản bay. Chữ/banner order8, alphaTest .02, không depth; layer30 vẽ riêng qua hook `rendered` sau post. Điều này còn ngăn AO của quân phía sau in lên giấy; không sửa post/main. Hook chỉ render root FX, không render lúc idle, luôn trả mask/autoClear/autoReset, cleanup gỡ hook. | Vật liệu/order/capacity/ẩn slot/stop và màu instance của adapter cũ trượt → đạt; test lớp sau post/restore cả khi renderer ném lỗi trượt → đạt. WebGL không GL error; GPU AO của quân bay cần host. |
| F5 | Avatar local lọt vào tia đáy portrait; nhớ mask từng mesh ở sit, đặt layer1, camera tắt layer1; cleanup khôi phục mask chính xác. Không đổi pose/network avatar. | Bảy end reason trong `j13aF_seat` trượt → đạt. |
| F6 | Host thiếu khả năng lọc texture; thêm trường tùy chọn nêu trên. | Host mặc định 1, adapter cũ validate và map nhận 8, kể cả redraw; trượt → đạt. |
| F7 | Max-height 40dvh cắt nút result ngang; rộng300, padding12/14, bỏ cap, title18/22, elder tối đa2 dòng, nút44. | Static CSS trượt → đạt; sheet ngang 300×168,69 px, cao43,25% /diện tích15,37%, hai nút131×44 nằm trọn trong sheet, không cuộn. |
| F8 | npc4 ghi `.visible` trong frame; ghế dùng layer cho các mesh actor, root cache, tối đa một scan/250ms; vùng xz 1.8m quanh bàn hoặc .9m quanh camera. Mảng64×128 cố định, vector/callback cấp sẵn; phục hồi actor ra khỏi vùng/scene và cleanup. | Actor di chuyển, mesh tải muộn, scan gate, bảy lý do kết thúc: trượt → đạt. CPU: mỗi bàn 202 mẫu/80s, không mẫu <1m; min Nhà hát3.082m/Tam Bạc9.298m. Kiểm lại TIER3 GPU thật ở host. |
| F9 | Vignette chung body::after có opacity0 và xung đột interior; chuyển thành phần tử data-hud riêng, class is-on, opacity600ms; rời bàn xóa cùng root. Probe phát hiện token bg-deep ngày là kem làm ảnh sáng +6.8%; chỉ lớp vignette được grayscale/brightness .02 để đạt tối trung tính, không filter cảnh. | Selector/DOM toggle trượt → đạt; phone TIER0 opacity1 ở1300ms, luminance ngoài HUD giảm18,09% so với draw; cleanup xóa vignette. PC TIER0 opacity1, giảm19,67%; luminance tuyến tính giảm31,58%/35,32% tương ứng phone/PC. |
| F10 | TIER1 chỉ đổi màu trắng của vật liệu nên texture vẫn rực; shader giảm diffuse/emissive (kể cả đêm) 65% về luminance×.9 trong900ms; body màu đặc cùng công thức; stop trả màu. Tất cả tier giữ “Thua” từ300 đến1600ms. | Mốc0/450/900, restore, phiếu thua300–1600 trượt → đạt; saturation chờ chốt. |
| F11 | Draw chỉ đổi viền; dùng giấy #E9E1D2, mực #4A4038, viền teal #1B7A80, cả DOM và texture. | Ghi các màu canvas thực tế trượt → đạt. |
| F12 | Chữ qua tone mapping/fog, vị trí phía Tướng bị cắt; tắt toneMapped/fog, đưa chữ chiếu về sông z=0. | Cờ vật liệu và z=0 trượt → đạt. Browser phát hiện bù phơi sáng HP_UNLIT_K vẫn làm giấy tối khi tắt tone mapping; shader chữ/banner bỏ riêng phép nhân này ở mọi tier vì giấy được vẽ sau post, thêm test trượt base → đạt. Probe WebGL độc lập RGB198/195/183 →255/246/230, đúng #FFF6E6, thêm đúng1 call. Tọa độ và ΔE cuối chờ chốt. |
| F13 | Bụi và ring nhạt trên đá; ~70% hạt gỗ #8A6A44 (làm tròn theo số hạt từng tier), 10–18mm, alpha .75→0; impact bán kính ban đầu1.4R, accent alpha .6. | Tỷ lệ màu, size, opacity, radius trượt → đạt. |
| F14 | Hàng quân bắt bắt đầu quá xa trái; hai hàng8, x−.315…+.315 cách90mm, z±.405/±.455. | Đủ16 vị trí mỗi bên trượt → đạt; assertion cũ đổi đúng z .43→.405, giữ nguyên độ chặt. Phép chiếu chờ chốt. |
| F15 | Giấy reduced-motion cùng cao độ; 14 mảnh, 5 cao độ84–128px qua --y, xoay i×47°. | Số lượng/biến y/CSS trượt → đạt; browser TIER0 reduced-motion có14 mảnh ở84/95/106/117/128px. |
| F16 | Hover dính trên touch; cả hai selector hover nằm trong hover:hover + pointer:fine, active .97/100ms. | Parser kiểm scope mọi hover trượt → đạt. |
| F17 | Chữ phone/rail dưới minimum; portrait người/nút16/600, status/segment14, nhãn13; rail ≥13, status12. | CSS minimum trượt → đạt; computed portrait16/14/13px; PC/landscape13/14/13px, status phụ12px. HUD chơi15.57%/4.17%/8.40%; 0 ô chơi bị che. |
| F18 | Padding0 và overflow cắt Esc; keycap Saira30×24, padding6/14, gap8. | CSS keycap/padding trượt → đạt; PC pill139.109×44px, keycap30×24px; inset trái keycap7px, chữ cách mép phải15px. Crop `quality/f18-pc-day.png`. |
| F19 | Danh bạ chưa theo P7; gần≤3.5m chỉ có primary Ngồi, hàng icon40/name16/sub14/distance data/pill teal; records hai tile, wins28/32 tabular, caption local. DOM textContent và path tĩnh. | Test DOM thật của builder trượt → đạt, gồm primary/row/tile/caption; ảnh trước/sau chờ chốt. |
| F20 | `minimizeActivity()` ở `js/ui3/activity-overlay.js:74` tạo `#activityMinimized`, icon activities trông như lịch và tên ván. Thêm selector vào hide list khi ngồi. | Static hide selector trượt → đạt; gọi minimizeActivity thật khi ngồi, chip có visibility:hidden và pointer-events:none. |
| F21 | Ống đỏ trơn; map canvas body #C8321F, band vàng6mm ở70%, rim kem; cylinder openEnded R11×H60mm, đĩa kem lùi3mm ghép cùng draw. | Map/dimensions/open wall/floor trượt → đạt; ảnh win1200ms chờ chốt. |
| F22 | Nâng cố định18mm xuyên quân chắn; tính chiều cao lớn nhất trên đường +6mm một lần khi chạy nước, tối thiểu18mm, nâng hết trong60ms, hạ ở impact. | Pháo qua bình phong ở60/120/200/299ms trượt → đạt. |
| F23 | `t.todo` che lỗi perft; xóa nhánh đó, giữ diagnostic/assert.equal. | Mutate kỳ vọng44→45: base exit0 (TODO), sau sửa exit1; test gate trượt → đạt. Perft thật44/1920/79666 đạt. |
| F24 | Tránh tên evidence trùng/case collision; bằng chứng dùng tên thường riêng, checkpoint đánh số, không tự đóng archive. | Audit danh sách/hash cuối chờ chốt. |

### Kiểm thử đang chốt

34 regression mới đều trượt trên base và đạt trên nhánh sửa (`logs/regressions-base-overlay-final.log`: 0/34; `logs/j13af-overlay-final.log`: 114/114 gồm 80 test J13a). Test cũ đổi tọa độ quân bắt cũng được chạy riêng trên base: 6 đạt /1 trượt, đúng assertion z mới. Perft được kiểm bằng mutation kỳ vọng44→45, không chỉ bằng engine đang đúng. Không thêm skip/todo hoặc nới assertion.

Ba lệnh bắt buộc đã chạy: J13a/J13aF **114 đạt /0 lỗi**; chín suite cũ **39 đạt /1 lỗi** (base39/1); toàn repo **839 đạt /15 lỗi /2 skip cũ** (base805/15/2). `test-comparison-overlay-final.json` xác nhận danh sách lỗi giống hệt ở cả hai nhóm. Các lỗi base gồm lịch sử git thiếu, mock DOM `dots.append`, assertion nhãn EN/provenance cũ, thiếu ws/PGlite/sharp/PowerShell/Chrome Windows, canvas mock thiếu image data; raw ở `logs/base-full.log`, `logs/targeted-base-context.log` và `logs/{j13af,targeted,full}-overlay-final.log`.

Allocation guard 10.000 frame dưới `node --expose-gc` cùng static `// @frame` đạt; retained −6.880 byte, dưới ngưỡng 64 KiB. Shader preview kiểm GL error0 ở capture/check/win/lose; một request favicon của trang preview độc lập bị404, không coi là chứng nhận network game. Chỉ kiểm chức năng, cấu trúc calls/triangles trên SwiftShader, không dùng FPS/thời gian khung để kết luận hiệu năng.

### Đối chiếu thiết kế và host checks

Đã mở Main/P3/P7 dưới dạng HTML trong Chromium và lưu cả bản export thô lẫn bản render đã nối `sc-for`/blob bằng chính dữ liệu và asset đính kèm. Không sửa attachment, không lấy hình/font ngoài. Bản thiết kế cũ có chữ sông và tab gộp; sản phẩm giữ quyết định chủ dự án: sông trống, ba tab, hai trò trên cùng bàn. Ảnh thô/resolved nằm trong `quality/p{1,3,7}-{artboard,resolved}.png`.

Host checks còn cần Claude: AO của quân bay/chữ/banner trên GPU thật TIER2–3; độ sắc glyph/nhãn khi anisotropy≥8 trên điện thoại/PC thật; NPC exclusion ở TIER3 thật; hình học world full và first-sit ≤1.5s trên máy thật. Hộp chỉ có asset lite, URL full thiếu được server QA ánh xạ sang đúng lite và ghi lại, không thay asset trong repo.

STATUS: NO-GO: đang hoàn tất ảnh và số đo trình duyệt J13aF.


## J13aG

Ngày 01/11/2026. Bắt đầu 08:08 UTC; báo cáo được viết và commit trước lượt chụp cuối, lúc khoảng 08:16 UTC (trước hạn phút 90). Bằng chứng `/work/evidence/j13aG/`, tối đa 40 MB, không chứa script chạy. Hộp có commit nền `eef4934` (flattened `base`), không có object `96ba55ca`; đối chứng dùng đúng nội dung này. Không push/deploy/cài gói, không tác tử con. Attachment P7 chỉ đọc.

### Các mục và kiểm tra trước/sau

| Mục | Nguyên nhân và bản sửa | Test trên nền → sau sửa |
|---|---|---|
| 1 | F14 đặt hàng bắt z=.405, đĩa R34 chồng hàng nhà 23 mm. Một hàng z=±.44, pitch80, x=±.28; quân 9–16 chồng y=.022. FX giữ y khi bay/đáp và captureEnd giữ y nghỉ. | `g1-before.log`: 5 lỗi (F14, clearance, hai landing thường/reduced, visual-state); `g1-after.log`: 14/14. Kiểm tất cả slot hai bên, toàn vành/đỉnh hai hướng ghế nằm trong portrait; clearance12 mm. |
| 2 | baseYaw đen luôn π và host cache yaw. Việt dùng 0 cho hai bên; Hán giữ π/0. setLabels gọi setKind mọi slot; host đọc yaw hiện hành mỗi pose, giữ vị trí/ghost/quân bắt. | `g2-before.log`: 0/2; `g2-after.log`: 17/17 gồm suite tương quan. Ma trận mặt quân đen đang chơi/đã bắt đổi và phục hồi Hán. |
| 3 | Bụi r=.028 mọc dưới R=.034. r=R+.006+u×.05, y=.006+u×.03; alpha=.75×(1−clamp01((t−380)/480)); 70% nâu #8A6A44, 30% #A47A4B. Reduced motion không bụi. | G3 test vị trí/màu và alpha300/350/380/620/859/860 trượt nền, đạt sửa; reduced-motion vẫn đạt. |
| 4 | Pill chữ chiếm ngang và teal trên teal-soft chỉ4.156:1. P7 icon44×32, teal trên bg; aria-label đầy đủ, distance700 18px/22px font-data, tên/subline nowrap+ellipsis. Builder export module riêng, bỏ Function/eval trong test F19. | Import module mới trượt trước extraction; đối chứng bổ sung export-only wrapper của **nguyên thân builder nền**, không sửa hành vi: cả DOM và contrast đều trượt. Sau sửa3/3. Chromium: tên22px/sub20px, mỗi phần đúng1 dòng, nút44×32, không tràn ngang. |
| 5 | Sheet ngang bị cap45dvh, cắt dưới Đồng hồ. Trong landscape≤500px: top12/max-height calc(100dvh − 24px)/overflow-y auto, option grid76px 1fr. Rule options đứng **sau** sheet để thắng cascade. | Test CSS trượt→đạt8/8 cùng F HUD. Chromium bắt thêm lỗi cascade175.5px (`layout-before`); sửa đạt366px, scrollTop20, Xin thua315–359px nằm trong sheet12–378px; click gọi callback thật. Ảnh game ở đáy đã chốt dưới đây. Solo có2 nhóm, toàn bộ nội dung vừa sheet nên scrollTop=0; biến thể3 nhóm trong DOM có scrollTop=20 và click Xin thua hoạt động. |
| 6 | Phiếu Chiếu cao che hàng tốt; chip không-check dùng alert; run giữ grade thua. Hạ phiếu về y=.07 và scale.9, chỉ check có alert, chuyển lose sang FX khác trả grade/mute/vignette. | Cùng nhóm3: `g36-before.log` 7 lỗi/1 đạt, `g36-after.log`29/29. Timeline lose→check/draw/win ở TIER0/1/3 và DOM chip đều kiểm. |

Đối chứng đầy đủ `regressions-base-overlay.log`: 28 test, 18 lỗi/10 đạt trên mã nền; các test bảo toàn projection/reduced motion và hành vi F cũ vốn đúng vẫn đạt. Không đổi engine, FX_DATA, host/adapter/PieceSet `apiVersion:1`, không thêm yêu cầu cho J13b. `captureEnd` nội bộ chỉ thêm tham số y cuối có mặc định0; mọi lời gọi v1 cũ giữ nguyên.

### Tọa độ quân bị bắt

n là số thứ tự bắt từ0; red là phía người bắt đỏ (+z), black là phía người bắt đen (−z); light/dark dùng cùng dấu. Clearance là |z|−.36−2×.034. Tất cả32 slot đạt12 mm, cao hơn ngưỡng6 mm. Phép chiếu kiểm64 điểm quanh vành ở đáy/đỉnh từng slot, cả hai hướng ghế, 0 slot ngoài390×844. Số thô `slots.json`.

| Bên | n (0-based) | x (m) | y (m) | z (m) | Hở hàng nhà (mm) |
|---|---:|---:|---:|---:|---:|
| red | 0 | -0.280 | 0.000 | 0.440 | 12 |
| red | 1 | -0.200 | 0.000 | 0.440 | 12 |
| red | 2 | -0.120 | 0.000 | 0.440 | 12 |
| red | 3 | -0.040 | 0.000 | 0.440 | 12 |
| red | 4 | 0.040 | 0.000 | 0.440 | 12 |
| red | 5 | 0.120 | 0.000 | 0.440 | 12 |
| red | 6 | 0.200 | 0.000 | 0.440 | 12 |
| red | 7 | 0.280 | 0.000 | 0.440 | 12 |
| red | 8 | -0.280 | 0.022 | 0.440 | 12 |
| red | 9 | -0.200 | 0.022 | 0.440 | 12 |
| red | 10 | -0.120 | 0.022 | 0.440 | 12 |
| red | 11 | -0.040 | 0.022 | 0.440 | 12 |
| red | 12 | 0.040 | 0.022 | 0.440 | 12 |
| red | 13 | 0.120 | 0.022 | 0.440 | 12 |
| red | 14 | 0.200 | 0.022 | 0.440 | 12 |
| red | 15 | 0.280 | 0.022 | 0.440 | 12 |
| black | 0 | -0.280 | 0.000 | -0.440 | 12 |
| black | 1 | -0.200 | 0.000 | -0.440 | 12 |
| black | 2 | -0.120 | 0.000 | -0.440 | 12 |
| black | 3 | -0.040 | 0.000 | -0.440 | 12 |
| black | 4 | 0.040 | 0.000 | -0.440 | 12 |
| black | 5 | 0.120 | 0.000 | -0.440 | 12 |
| black | 6 | 0.200 | 0.000 | -0.440 | 12 |
| black | 7 | 0.280 | 0.000 | -0.440 | 12 |
| black | 8 | -0.280 | 0.022 | -0.440 | 12 |
| black | 9 | -0.200 | 0.022 | -0.440 | 12 |
| black | 10 | -0.120 | 0.022 | -0.440 | 12 |
| black | 11 | -0.040 | 0.022 | -0.440 | 12 |
| black | 12 | 0.040 | 0.022 | -0.440 | 12 |
| black | 13 | 0.120 | 0.022 | -0.440 | 12 |
| black | 14 | 0.200 | 0.022 | -0.440 | 12 |
| black | 15 | 0.280 | 0.022 | -0.440 | 12 |

### Tương phản

| Cặp | Tỉ lệ WCAG sRGB |
|---|---:|
| Cũ #1B7A80 / #D7EDEC | 4.155921:1 (trượt4.5) |
| P7 ngày #1B7A80 / #FFF6E6 | 4.726311:1 |
| P7 đêm #3DD6C6 / #0E1B2A | 9.622543:1 |

`contrast.json` chứa số chưa làm tròn. Không sửa token màu. Nút mới dùng đúng nền bg trong attachment P7.

### Kiểm thử chung

`NODE_OPTIONS='--import=./tests/net/register.mjs' node --test tests/j13a*.test.mjs tests/j13aF*.test.mjs`: **131/131 đạt**. Dùng loader có sẵn để resolve `three` và DOM mock, không cài node_modules. Perft giữ **44 / 1920 / 79666**.

`node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs`: nền **839 đạt/15 lỗi/2 skip**, sửa **856 đạt/15 lỗi/2 skip**; `tests-comparison.json` xác nhận cùng15 lỗi, không lỗi mới. Sau chỉnh cascade đã chạy lại toàn bộ đúng lệnh trên: vẫn856 đạt/15 lỗi/2 skip, cùng danh sách lỗi nền. Kiểm host/allocation riêng7/7; 10.000 frame retained−6.880 byte, dưới64 KiB (chỉ kiểm allocation, không suy luận hiệu năng GPU).

15 lỗi kế thừa (vị trí/tên đầy đủ trong JSON và log):

1. `act_compact:49`: thiếu git object74050a34, coach keys/counts.
2. `audio_review:98`: DOM mock thiếu dots.append, đóng dialogue.
3. `en_polish:25`: assertion nhãn contact/call/quest EN cũ.
4. `ld_invite:29`: front-door/OG provenance cũ.
5. `ld_invite:52`: assertion PUBLIC_SOLO/site mode cũ.
6. `ld_invite:65`: thiếu object4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481.
7. `ld_queue_frontage`: thiếu ws.
8. `ld_queue_server`: thiếu ws.
9. `npc_talk_runtime:21`: DOM mock thiếu dots.append.
10. `preship_fixset:117`: thiếu PGlite.
11. `preship_fixset:133` cleanup succeeds: thiếu powershell.exe.
12. `preship_fixset:133` cleanup fails: thiếu powershell.exe.
13. `tour_overlay_policy:5`: đường Chrome Windows không tồn tại.
14. `ui3_brand`: thiếu sharp.
15. `wave7_atlas`: canvas mock thiếu image data.

### Ảnh và kiểm tra host

Smoke bằng `/opt/box/game-shot.mjs` đã đạt: game vào được,0 pageerror/console error/request JS hoặc GLB lỗi; `smoke/j13ag-baseline-smoke/01.png`. Chỉ kiểm chức năng, không suy luận FPS/thời gian khung/draw-call từ CPU.

Đã chốt và xem trực tiếp **12 ảnh**. Cả ba summary `portrait-summary.json`, `landscape-summary.json`, `pc-summary.json` có pass=true,0 pageerror/console.error/request hỏng/GLB cuối lỗi. Chạy TIER1 với asset lite thật trên SwiftShader; renderer ratio1 là chính sách TIER1 hiện có, DPR của context vẫn đúng3 cho phone. PC không giả nhận đã kiểm TIER3.

| Profile / bàn / giờ | Hàng bắt3 mỗi bên | Nhãn Việt | Giữa nước bắt | UI |
|---|---|---|---|---|
| Portrait390×844 DPR3 / Nhà hát /12:00 | `shots/portrait-captures.png` | `shots/portrait-viet.png` | `shots/portrait-dust.png` (450ms) | `shots/portrait-directory.png` (nấc Đầy, cả hai hàng hiện) |
| Landscape844×390 DPR3 / Nhà hát /12:00 | `shots/landscape-captures.png` | `shots/landscape-viet.png` | `shots/landscape-dust.png` (380ms) | `shots/landscape-options-bottom.png` |
| PC1280×720 DPR1 / Tam Bạc /21:00 | `shots/pc-captures.png` | `shots/pc-viet.png` | `shots/pc-dust.png` (450ms) | `shots/pc-directory.png` (đêm) |

PNG tương ứng1170×2532 /2532×1170 /1280×720, không giảm ảnh chốt. `browser-summary.json` và `manifest.json` ghi kích thước, byte và SHA-256. Game đo đúng6 quân ở hàng bắt (3 mỗi bên), clearance11.999998 mm do float32; yêu cầu≥6 mm. Nhãn Việt của quân đen đang chơi đọc từ ghế người chơi; quân bị bắt giữ góc nghỉ/spin F đã có, không đổi quỹ đạo Hán. Tên hàng và subline cao22/20px, từng phần1 dòng; button44×32, khoảng cách700/18px. Sheet ngang top12/bottom378, Xin thua y283–327 nằm trọn và enabled. Đã đặt scrollTop=scrollHeight: trong solo, nội dung vừa nên scrollTop=0; DOM3 nhóm chứng minh overflow và scroll thật20px.

Ảnh bàn dùng QA FX phát lại **11 nước hợp lệ đã được engine kiểm**, kết thúc đúng3 bắt mỗi bên (`capture-sequence.json`). Đây là fixture thị giác: không gửi nước tới authority, HUD/authority còn vị trí mở đầu. Bụi portrait/PC dùng nước hợp lệ kế tiếp58→62, freeze450ms; landscape dùng1→82, freeze380ms. Không dùng các lượt này để khẳng định gameplay authority hay thành tích.

Bằng chứng bụi bổ sung: `shots/portrait-dust-detail.png`, `shots/portrait-dust-hidden-detail.png`, `shots/portrait-dust-diff.png`. Giữ nguyên cảnh/freeze450ms, chỉ đổi layer của dust để đối chiếu rồi phục hồi: **1.406 pixel** khác trên crop192×201, ΔRGB tối đa47; cả5 vị trí hạt có pixel thật (192/411/321/394/88), **0 pixel thay đổi ngoài vùng quanh hạt**. `dust-pixel-proof.json` có tọa độ chiếu và màu trước/sau. Bụi mềm/nhỏ theo kích thước F đã duyệt; các quân gần đó vẫn có thể che một phần hạt, không tắt depth test để ép bụi nổi lên.

Harness được sửa thứ tự chờ QA sau Start và bấm nút tiếp tục portrait thật; hai lượt dừng do harness giữ trong `portrait-attempt1.json`, `portrait-attempt2.json` và ảnh orientation, không tính đạt. Lượt portrait đầu có ảnh danh bạ ở nấc Nửa chưa thấy hàng; giữ nguyên tại `portrait-first/`, rồi chụp lại nấc Đầy và kiểm button trong viewport. Không sửa/hide UI sản phẩm để qua ảnh. Script tái lập nằm ở `tests/j13aG_browser.mjs` và `tests/j13aG_game.mjs` trong repo; evidence chỉ chứa PNG/JSON/log/txt, khoảng19.7 MB trước nén (<40 MB).

Claude kiểm tiếp trên GPU thật TIER1/3 và điện thoại: độ đọc glyph/nhãn ở hai bàn ngày/đêm; bụi trên đá ở mốc300–620ms; toàn vành quân bắt và tầng thứ2 trong khung; options/Xin thua trên máy ngang có safe area; bảo toàn vòng dấu, AO, avatar/hand/hair và NPC exclusion của J13aF. Hộp chỉ có lite; không đánh giá hiệu năng hay ngân sách GPU.

### Danh sách tệp thay đổi

20 tệp, chi tiết/hash phạm vi ở `scope.json`:

- `js/act3d/board-math.js`
- `js/act3d/board3d.js`
- `js/act3d/xq-pieces.js`
- `js/act3d/chess-fx.js`
- `js/act3d/board-hud.js`
- `js/life.js`
- `js/ui3/board-directory.js` (mới, extraction theo mục4)
- `css/ui3/board3d.css`
- `tests/j13aF_marks.test.mjs`
- `tests/j13a_visual_state.test.mjs`
- `tests/j13aF_directory.test.mjs`
- `tests/j13aG_captured.test.mjs`
- `tests/j13aG_labels.test.mjs`
- `tests/j13aG_fx.test.mjs`
- `tests/j13aG_directory.test.mjs`
- `tests/j13aG_options.test.mjs`
- `tests/j13aG_browser.mjs`
- `tests/j13aG_game.mjs`
- `KNOWLEDGE.md`
- `docs/J13a_REPORT.md`

`seat.js`, `seat-state.js`, `board-boot.js`, `xq-game.js`, `fx-data.js`, placeholder `chess-game.js`, engine `shared/xiangqi.js` và `mapdata.js` giống từng byte với nền. Không đổi server/asset/config/symlink. Board host API v1 giữ nguyên. Tất cả commit công việc có trailer Co-Authored-By theo đề, không squash.

STATUS: GO
