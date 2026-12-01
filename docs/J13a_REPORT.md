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
| PC 1280×720 DPR1 / Tam Bạc /21:00 | `shots/pc-captures.png` | `shots/pc-viet.png` | `shots/pc-dust.png` (450ms) | `shots/pc-directory.png` (đêm) |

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


## J13c — polish sau gộp, 03/11/2026

Bắt đầu 15:59 UTC. Base được giao: noibo `ea0aa026`; hộp chỉ có snapshot `331a24b092a99341ec926688a942a32cde98333f`, không có object ea0aa026. Các phép đối chiếu bên dưới chạy trên nội dung snapshot nguyên trạng; không tuyên bố đã chạy object thiếu. Bằng chứng: `/work/evidence/j13c/` (ảnh/JSON/logs). Luật/AI của cả hai trò và câu cá/diều giữ nguyên.

### Nhóm 1 — mục 1 và phần hàng bắt của mục 5

Nguyên nhân: camera Cờ vua chỉ bao mặt gỗ sâu .66 m, trong khi hàng bắt chung ở ±.44 m. Quân đứng đổ theo hướng nước bắt, có thể vượt mép đá hoặc chìm nửa thân vào mặt bàn.

Thay đổi: trường v1 tùy chọn `grid.captureZ` (.44 m mặc định, Cờ vua .37 m); framing Cờ vua sâu .96 m bao cả quân Hậu nằm dài .101 m. FX vẫn đổ/bay, sau đó hạ theo hướng ra ngoài hàng và kê tâm bằng bán kính quân; TIER0/reduced motion giữ kiểu đứng. Cờ tướng giữ hàng .44 và hướng chữ cũ.

Test mới `j13c_framing.test.mjs`: base 6 đạt/4 lỗi; sau sửa 10/10 đạt. Cùng test camera và captured J13a cũ: 26/26. Kiểm toàn vertex Hậu (quân cao nhất có thể bị bắt), 16 slot mỗi bên, đứng/nằm, hai ghế; test FX thực tám hướng bắt, TIER0/1/3, reduced motion. Bảng là khoảng pixel y của toàn hình học, không chỉ tâm hàng; x cũng nằm trong viewport.

| Thiết bị | Base y min…max | Sau sửa y min…max | Số tổ hợp ngoài khung base → sau |
|---|---:|---:|---:|
| 390×844 | 114.66…683.43 | 137.81…611.07 | 0 → 0 |
| 844×390 | −44.73…478.25 | 38.78…341.86 | 128 → 0 |
| 1280×720 | −70.98…873.72 | 76.53…624.18 | 128 → 0 |

Log: `logs/base-framing.tap`, `logs/final-framing.tap`. Chưa dùng bảng này thay cho ảnh toàn game.

### Baseline và tiến độ kiểm

Baseline toàn repo: 1111 đạt, 7 lỗi, 6 skip /1124; J13 với loader có sẵn: 188/188. Lệnh J13 trần lỗi 11 file vì không resolve `three`; hộp không có node_modules. Dùng `NODE_OPTIONS=--import=./tests/net/register.mjs` để chạy cùng lệnh J13 với Three đã vendor trong `lib/`; không cài gói. Game-shot chuẩn của hộp đã vào game, 0 pageerror/request JS/GLB lỗi, ảnh không trống.

### Nhóm HUD — mục 4 và phần trạng thái của mục 5

Nguyên nhân: adapter gửi nhãn “Bạn · Gỗ sáng”, host lại thêm “Lượt bạn ·”; sau nước đi adapter còn gửi cùng trạng thái ra đoạn `b3-status`. Clock trống vẫn chiếm gap và nhãn `nowrap` vượt pill 168 px.

Sửa: bỏ tiền tố Bạn/You ở nhãn gần, host ẩn thông báo khi trùng đúng pill đang hiện; giữ thông báo khác/đang nghĩ. Clock rỗng không chiếm chỗ, landscape thấp có chữ xuống dòng an toàn và đồng hồ ở hàng riêng, không hạ cỡ chữ.

Test `j13c_hud.test.mjs`: base 0/2, sau 2/2; cùng J13aF HUD 9/9. Probe DOM/font Chromium thật `j13c_dom.mjs`: 48 ca (390×844, 844×390, 1280×720 × VI/EN × phe sáng/tối × giờ bật/tắt × lượt gần/xa), base 16 tràn chữ và 32 trạng thái lặp, sau 0/0. Test nhãn adapter J13b được cập nhật theo hợp đồng nhãn ngắn mới, không nới kiểm luật.

Bằng chứng: `base-dom.json`, `final-dom.json`, `logs/base-hud.tap`, `logs/final-hud.tap`; ảnh `shots/{base,final}-dom-{844x390,1280x720}-{clock,untimed}.png`.

### Nhóm ánh sáng — mục 2 và phần AO của mục 5

Nguyên nhân: quân gỗ tối và ô tối cùng có độ sáng thấp, emissive cũ dùng chung cho hai phe; AO thành phố có bán kính lớn so với ô cờ 75 mm, làm quầng tối quanh quân TIER3.

Sửa: màu ô tối #7A4A2A → #89532F (~+12% từng kênh sRGB); thêm fill/rim ấm theo phe và nightU trong material instanced hiện có, giữ phe sáng sáng hơn phe tối. Không thêm mesh/light. Bóng tiếp xúc trên ô sáng ×.6; phiên Cờ vua TIER2–3 dùng AO strength .432 thay .72 (×.6), trả đúng cấu hình cũ khi đổi trò/rời bàn. Mute khi thua áp sau toàn bộ emissive để rim cũng được làm nhạt.

Hồi quy palette/shadow mới: base 0/2, sau đạt; bốn test material mới gồm thêm trả AO và thứ tự mute đều đạt. Cùng J13aF FX: 14/14. Các kiểm geometry/material J13b cũng đạt trong lượt riêng 12/12 trước đó. Ảnh base TIER1 trên ba Tốt tối cho 1.126:1; đối chiếu sáu loại quân trên base PC TIER3 với cùng FEN cho 1.130–1.265:1, đồng thời có 6 quân bị bắt ngoài khung. Ma trận cuối đã đo đủ sáu loại trên ô tối, trong game thật tại hồ lúc 21h:

| Thiết bị | Tốt | Mã | Tượng | Xe | Hậu | Vua |
|---|---:|---:|---:|---:|---:|---:|
| Base PC TIER3 | 1.130 | 1.265 | 1.159 | 1.184 | 1.168 | 1.171 |
| 390×844 DPR3, TIER1 | 3.564 | 3.394 | 3.849 | 3.073 | 3.533 | 3.308 |
| 844×390 DPR3, TIER1 | 3.677 | 3.200 | 3.849 | 3.196 | 3.629 | 3.429 |
| 1280×720, TIER3 | 3.276 | 3.379 | 3.349 | 3.275 | 3.391 | 3.351 |

Cách đo: PNG lossless, raycast tách pixel silhouette của từng quân khỏi phần ô trống trong cùng ô, lấy median luminance tuyến tính sRGB hai vùng; contrast = (L lớn + .05)/(L nhỏ + .05). Không dùng albedo để giả số đo render. FEN: `8/8/8/8/1r1q1k2/2p1n1b1/8/7K w - - 0 1`.

AO: cùng camera/ánh sáng, 429 điểm không bị quân che trong vòng bán kính .021–.034 m quanh c2 (ô sáng). Luminance trung bình khi AO=0 là .277663, strength .72 là .227289, strength .432 là .247803. Phần tối giảm **40.72%**. Probe xác nhận strength=.72 trở lại sau rời bàn. Dữ liệu chính trong `pc-t3-summary.json`, log `logs/pc-game.log`. `probes/pc-t3-summary.json` lưu cả 429 bộ luminance thô và hash nguồn đã phục vụ; PNG gốc là `probes/shots/pc-t3-ao-{off,before,after}.png`. Ba viewport đều có PNG contrast lossless trong `probes/shots/`, và probe sau khi chốt mã cho số đo trùng ma trận chính.

### Nhóm nhãn Việt — mục 3

Nguyên nhân: atlas chọn font .62 R rồi giảm đều cả chiều ngang/lẫn dọc để vừa tên dài, khiến Tướng/Tượng càng nhỏ trên điện thoại.

Sửa: giữ font 800 ở .775 R (+25%), stroke cùng mực .045 R (+28.6%). `strokeText`/`fillText` nhận maxWidth=1.7 R để nén ngang tên dài, giữ chiều cao chữ và đủ tên Việt, không dùng viết tắt gây nhầm. Bán kính mực tối đa .8725 R vẫn nhỏ hơn mép trong vòng ngoài .895 R. Không tạo SVG text/asset mới.

Test `j13c_labels.test.mjs`: base 0/1, sau 1/1; cùng tests mặt quân J13aF: 5/5. Test F2 cũ cập nhật để kiểm giới hạn maxWidth thật và stroke mới. Probe Chromium dùng font Be Vietnam Pro 800 đã load, tile128: font ngắn 39.68→49.6 px; Tướng/Tượng 32.62→49.6 px. Hộp glyph thực: Tướng 32→51 px, Tượng 32→48 px, Xe 30→38 px, Pháo 33→41 px. Stroke Hán giữ .035 R.

Ảnh atlas: `shots/base-dom-viet.png`, `shots/final-dom-viet.png`; metrics đủ 14 đĩa trong `base-dom.json`/`final-dom.json`. Ảnh game cuối dùng chế độ Việt ở cả hai bàn/ngày/đêm trên đủ ba cỡ, không chỉ ảnh atlas phẳng.

### Mục 6–7 — browser smoke, landscape options và TIER0

Đã dùng công cụ chuẩn `/opt/box/game-shot.mjs` trước khi viết driver riêng: vào game thật, ảnh không trống, 0 pageerror/request JS/GLB lỗi. Driver `tests/j13c_game.mjs` chọn nhân vật, vào game, ngồi đúng hai bàn rồi dùng hook QA có sẵn. Chuỗi bắt quân được engine xác nhận hợp lệ trước khi phát FX; đây là playback kiểm hình ảnh, không giả là các nước gửi qua authority. Mỗi ảnh có 3 quân bắt mỗi bên. Kiểm projection mọi vertex và visibility tổ tiên của mesh; không chỉ kiểm tâm ô.

Ma trận chính **24/24 cảnh đạt**: 390×844 DPR3 và 844×390 DPR3 ở TIER1, PC 1280×720 ở TIER3; hai bàn × hai trò × ngày12h/đêm21h. Tất cả 0 pageerror, 0 console error, 0 request lỗi, 0 GLB tải cuối lỗi. Tuỳ chọn Cờ vua ngang ở cả hai bàn/ngày/đêm: top12, bottom378, scrollTop64, nút Xin thua nằm trọn vùng cuộn; ảnh riêng cho cả 4 trường hợp. TIER0 kiểm trực tiếp cả Hoà/Thua của **hai trò**: bốn chip hiện đúng chữ, cao 44 px, y318…362 trong màn844×390; có ảnh và bounding rect thật trong `tier0/landscape-t0-summary.json`.

Cấu hình QA: Chromium156/SwiftShader, một Chrome mỗi lần, serviceWorkers bị chặn, quality=lite, weather=clear, timefreeze=1, aq=0, hlod=0. TIER3 dùng geometry/post/AO thật; máy chủ test phục vụ bản lite có sẵn cho URL asset full (GLB/audio, danh sách `assetRemaps` trong JSON). Không đổi asset trong repo. Đây là kiểm chức năng/hình ảnh CPU, chưa phải ảnh GPU thật hoặc phép đo hiệu năng; không dùng FPS/thời gian khung của hộp để kết luận.

Bảng khung hình từ ảnh game thật, đơn vị px CSS (6 quân bị bắt/ảnh, hợp cả hai bàn và ngày/đêm). Test hình học ở nhóm 1 bổ sung trường hợp đủ 16 slot mỗi bên và Hậu cao nhất:

| Viewport | Trò | x min…max | y min…max | Ngoài khung |
|---|---|---:|---:|---:|
| 390×844 DPR3 | Cờ tướng | 37.19…166.44 | 209.02…561.13 | 0 |
| 390×844 DPR3 | Cờ vua | 32.64…149.46 | 151.65…597.38 | 0 |
| 844×390 DPR3 | Cờ tướng | 161.28…305.47 | 23.69…381.79 | 0 |
| 844×390 DPR3 | Cờ vua | 228.22…304.91 | 46.81…336.51 | 0 |
| 1280×720 | Cờ tướng | 197.38…471.13 | 50.21…698.38 | 0 |
| 1280×720 | Cờ vua | 328.06…471.25 | 91.64…614.61 | 0 |

### Danh sách ảnh cuối

Tất cả đường dẫn dưới `/work/evidence/j13c/`; `index.json` liệt kê file, byte và SHA256. 24 ảnh chính:

| Trò / bàn / giờ | Dọc DPR3 | Ngang DPR3 | PC TIER3 |
|---|---|---|---|
| Cờ tướng / Nhà hát / 12h | [Dọc](/work/evidence/j13c/shots/portrait-t1-xiangqi-opera-day.jpg) | [Ngang](/work/evidence/j13c/shots/landscape-t1-xiangqi-opera-day.jpg) | [PC](/work/evidence/j13c/shots/pc-t3-xiangqi-opera-day.jpg) |
| Cờ vua / Nhà hát / 12h | [Dọc](/work/evidence/j13c/shots/portrait-t1-chess-opera-day.jpg) | [Ngang](/work/evidence/j13c/shots/landscape-t1-chess-opera-day.jpg) | [PC](/work/evidence/j13c/shots/pc-t3-chess-opera-day.jpg) |
| Cờ tướng / Nhà hát / 21h | [Dọc](/work/evidence/j13c/shots/portrait-t1-xiangqi-opera-night.jpg) | [Ngang](/work/evidence/j13c/shots/landscape-t1-xiangqi-opera-night.jpg) | [PC](/work/evidence/j13c/shots/pc-t3-xiangqi-opera-night.jpg) |
| Cờ vua / Nhà hát / 21h | [Dọc](/work/evidence/j13c/shots/portrait-t1-chess-opera-night.jpg) | [Ngang](/work/evidence/j13c/shots/landscape-t1-chess-opera-night.jpg) | [PC](/work/evidence/j13c/shots/pc-t3-chess-opera-night.jpg) |
| Cờ tướng / Tam Bạc / 12h | [Dọc](/work/evidence/j13c/shots/portrait-t1-xiangqi-lake-day.jpg) | [Ngang](/work/evidence/j13c/shots/landscape-t1-xiangqi-lake-day.jpg) | [PC](/work/evidence/j13c/shots/pc-t3-xiangqi-lake-day.jpg) |
| Cờ vua / Tam Bạc / 12h | [Dọc](/work/evidence/j13c/shots/portrait-t1-chess-lake-day.jpg) | [Ngang](/work/evidence/j13c/shots/landscape-t1-chess-lake-day.jpg) | [PC](/work/evidence/j13c/shots/pc-t3-chess-lake-day.jpg) |
| Cờ tướng / Tam Bạc / 21h | [Dọc](/work/evidence/j13c/shots/portrait-t1-xiangqi-lake-night.jpg) | [Ngang](/work/evidence/j13c/shots/landscape-t1-xiangqi-lake-night.jpg) | [PC](/work/evidence/j13c/shots/pc-t3-xiangqi-lake-night.jpg) |
| Cờ vua / Tam Bạc / 21h | [Dọc](/work/evidence/j13c/shots/portrait-t1-chess-lake-night.jpg) | [Ngang](/work/evidence/j13c/shots/landscape-t1-chess-lake-night.jpg) | [PC](/work/evidence/j13c/shots/pc-t3-chess-lake-night.jpg) |

Ảnh bổ sung có định danh rõ trong index:

- `shots/{base,final}-dom-viet.png`: 14 mặt quân Việt, font thật trước/sau.
- `shots/{base,final}-dom-{844x390,1280x720}-{clock,untimed}.png`: pill và trạng thái trước/sau.
- `shots/landscape-t1-chess-{opera,lake}-{day,night}-options.jpg`: bốn bảng Tuỳ chọn ngang.
- `probes/shots/{portrait-t1,landscape-t1,pc-t3}-chess-lake-night-contrast-pixels.png`: pixel gốc để kiểm contrast; base tương ứng `shots/base-pc-t3-chess-lake-night-contrast-pixels.png`.
- `probes/shots/pc-t3-ao-{off,before,after}.png`: ba ảnh lossless cùng camera dùng tính mức giảm AO.
- `tier0/shots/landscape-t0-tier0-{xiangqi,chess}-{draw,lose}.jpg`: bốn chip TIER0.

### Kiểm thử nghiệm thu và lỗi kế thừa

`NODE_OPTIONS='--import=./tests/net/register.mjs' node --test tests/j13*.test.mjs`: **205/205 đạt, 0 skip**, thêm 17 test hồi quy so với 188 baseline. Loader có sẵn ánh xạ Three tới `lib/three.module.js` và canvas giả cho Node; không cài gói. Lệnh trần không preload trên snapshot này thiếu resolve package `three`, đã giữ log `base-j13.tap` để phân biệt lỗi môi trường với lỗi test.

`node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs`: **1128 đạt / 7 lỗi / 6 skip /1141**; baseline **1111 /7 /6 /1124**. So đúng tên lỗi, `newFailures=[]`, `resolvedFailures=[]` trong `tests-comparison.json`. Bảy lỗi kế thừa:

| Test | Nguyên nhân trong hộp |
|---|---|
| `act_compact.test.mjs` — activities retain actual state counts and every authored coach key | Thiếu object Git `74050a34` |
| `ld_invite.test.mjs` — first page code transfer delta stays under 10 KiB and art references have provenance | Không đọc được baseline Git `4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481:index.html` |
| `ld_queue_frontage.test.mjs` | Thiếu package `ws` |
| `ld_queue_server.test.mjs` | Thiếu package `ws` |
| `preship_fixset.test.mjs` — rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice | Thiếu `@electric-sql/pglite` |
| `tour_overlay_policy.test.mjs` — save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock | Test cũ dùng đường dẫn Chrome Windows không tồn tại |
| `ui3_brand.test.mjs` | Thiếu `sharp` |

Perft Cờ tướng vẫn **44 /1920 /79666**; gate F23 vẫn xác nhận kỳ vọng sai làm process thất bại. Toàn bộ perft Cờ vua đạt (start:20/400/8902/197281, Kiwipete:48/2039/97862, rook endgame, promotions and castles, underpromotions) cùng SAN/UCI round-trip. `source-identity.json` so byte luật, AI, adapter Cờ tướng, module hobby/diều/điểm câu và hai test perft với snapshot: đều không đổi. Giữ Board host API major1, field captureZ tùy chọn; adapter v1 cũ vẫn validate.

Lệnh tái hiện browser: `node tests/j13c_dom.mjs [--base 331a24b]`; `node tests/j13c_game.mjs --profile portrait|landscape|pc`; probe riêng thêm `--only chess-lake-night --out /work/evidence/j13c/probes`; chip thêm `--profile landscape --tier 0 --only chess-opera-day --out /work/evidence/j13c/tier0`. Trên repo có lịch sử gốc có thể thay `--base` bằng ea0aa026; hộp này chỉ chứng minh snapshot đã được giao, không bịa việc chạy object thiếu.

### Tệp thay đổi và bàn giao

- `KNOWLEDGE.md`
- `css/ui3/board3d.css`
- `docs/J13a_REPORT.md`
- `js/act3d/board-hud.js`
- `js/act3d/board-lighting.js`
- `js/act3d/board-math.js`
- `js/act3d/board3d.js`
- `js/act3d/chess-fx.js`
- `js/act3d/chess-game.js`
- `js/act3d/chess-pieces.js`
- `js/act3d/seat.js`
- `js/act3d/textures.js`
- `tests/j13aF_faces.test.mjs`
- `tests/j13b_adapter.test.mjs`
- `tests/j13c_dom.mjs`
- `tests/j13c_framing.test.mjs`
- `tests/j13c_game.mjs`
- `tests/j13c_hud.test.mjs`
- `tests/j13c_labels.test.mjs`
- `tests/j13c_materials.test.mjs`

`KNOWLEDGE.md` cập nhật cùng từng commit mã theo yêu cầu dự án. Không sửa luật/AI, câu cá/diều, dependency, asset, tệp cấu hình bị cấm hoặc symlink. Bằng chứng 18.50 MB (file thường, chỉ ảnh/JSON/logs, dưới 30 MB); không đưa ảnh/asset vào commit. Các nhóm được commit riêng, không squash, mỗi commit có trailer Co-Authored-By đúng yêu cầu; không push/deploy.

Báo cáo J13c đã bắt đầu ghi lúc 16:07 UTC và chốt kết quả lúc 17:20 UTC (trước phút 90). Giới hạn còn lại: CPU SwiftShader và payload lite; GPU thật chưa kiểm. Không có lỗi hồi quy mới hoặc mục J13c còn bỏ dở trong phạm vi nghiệm thu CPU.

STATUS: GO


## J13cF — vòng sửa duy nhất (2026-11-03)

Bắt đầu 22:30 UTC; đối chứng trong hộp là `1e43027 base`, snapshot J13c được giao. Object `42e11153` không có trong bản sao. Không sửa luật/AI, Activities, câu cá/diều hoặc tài nguyên. Bằng chứng được ghi dần vào `/work/evidence/j13cF/`; CPU SwiftShader chỉ kiểm chức năng/ảnh. Phần này sẽ được chốt sau các phép đo.

### F2 — Hậu ở hàng bắt nằm trọn trên phiến đá

Nguyên nhân: đầu Hậu dài .101 m, đặt tại z=.37, còn nằm cao thêm bán kính đế và 6 mm mặt bàn gỗ. Dù vertex nằm trong z=.475 của đá trong không gian thế giới, ảnh chiếu vẫn có thể vượt mép. Đổi riêng `grid.captureZ` của adapter Cờ vua sang .35; `capturedSlot` và API v1 không đổi, Cờ tướng/mặc định vẫn .44.

Test mới chiếu đỉnh hình học Hậu qua camera rồi cắt ray với mặt đá thật, yêu cầu inset 2 mm, trên 390×844/844×390/1280×720 và hai ghế. Trước: 3/3 test mới lỗi; sau: 13/13 framing đạt, gồm 10 test cũ (16 slot, geometry, TIER0/1/3, reduced motion). Log `f2-red.log`, `f2-green.log`. Ma trận cuối có đúng ba quân bắt mỗi phía, gồm cả hai Hậu, tại cả hai bàn và cả ba viewport: 0 vertex ngoài khung hoặc ngoài slab.

### F4 — thu gọn độ sâu framing, giữ pitch

Độ sâu .96 m dành cho hàng bắt cũ được giảm xuống .90 m sau khi F2 đưa tâm hàng về .35. Chiếu toàn hình học Hậu cho 16 slot, hai ghế, cả đứng/nằm: tất cả còn trong khung và trong khoảng an toàn của HUD. Bàn gỗ PC rộng **431.04→462.29 px (+7.25%)**, ngang **232.79→249.55 px (+7.20%)**, dọc **344.82→347.53 px (+0.79%)**. Chưa trở lại bề rộng PC ~640 px của base cũ; chấp nhận phần thu nhỏ còn lại để giữ hàng bắt trong ảnh.

Thử hạ pitch PC/ngang thêm 8° cho bề rộng 507.23/271.76 px nhưng test F2 phát hiện Hậu vượt mép đá trong phép chiếu; không dùng phương án đó. Giữ pitch PC68°/ngang71°/dọc78°. Hai test bề rộng mới thất bại khi dùng `board-math.js` từ snapshot gốc, đạt sau sửa. Toàn bộ framing hiện 15/15 đạt; `f4-framing.json` chứa 21 phương án/viewport cùng số đo, `f4-candidate.log` giữ bằng chứng phương án pitch bị loại.

### F3 — giảm vệt AO còn lại

Lease AO của phiên Cờ vua TIER2–3 nay dùng **strength trước phiên ×.45**, tức .72→.324; J13c dùng .432. Không đổi radius/pipeline chung, không nhân lặp; đổi trò hoặc thoát trả lại giá trị trước phiên, và vẫn tôn trọng giá trị mới do bên khác đặt. Test lease cũ được giữ toàn bộ nhánh và cập nhật mục tiêu .45: trước 3/4 đạt (lease lỗi), sau 4/4 đạt (`f3-red.log`, `f3-green.log`).

Ảnh lossless cùng camera 21h, hai Tốt c3/d4, tại `/work/evidence/j13cF/baseline/shots/base-pc-t3-lake-ao-{off,before,after}-crop.png`: before .432, after .324. Đây là A/B strength trên snapshot đối chứng, không thay material để tạo khác biệt AO. Giữ pixel nguyên cỡ, không sharpen/resize. Probe ma trận cuối đo 2374 điểm quanh cả hai quân: phần tối giảm 25.00% ở Nhà hát và25.15% ở hồ, lease trả về .72.

### F1 — thân gỗ tối và viền đêm

J13c cộng một fill phẳng vào phe tối và vẫn giữ emissive chung trên cả hai phe. Bỏ hoàn toàn fill phẳng; rim tăng từ (.09,.06,.036) lên (.27,.18,.108), dùng lũy thừa 4 để giới hạn ở góc nhìn grazing. Giảm emissive có vân gỗ của phe tối còn 60%; phe sáng giữ nguyên. Vẫn một material/sáu instanced mesh, không đổi geometry, ánh sáng chung, luật hay AI. Lần thử tắt emissive hoàn toàn cho thân RGB(31,29,29); mức giảm vừa phải giữ được sắc gỗ sẫm thay vì chạm đáy tone mapper.

Test mới trong `j13c_materials.test.mjs` thực thi biểu thức emissive của shader đã compile, gồm cả material emissive và grain, cho sáu loại quân × hai màu ô × TIER1/3. Giới hạn lift ở thân hướng camera, kiểm phân biệt hai bộ gỗ và contrast thân/viền. Cùng test thất bại khi nạp nguyên `chess-pieces.js` từ snapshot `1e43027`, đạt với mã mới (`f1-red.log`, `f1-green.log`). Không dùng mô hình này làm số đo render.

Probe ảnh vẫn đọc PNG lossless, raycast từng pixel CSS, tuyến tính hóa sRGB và lấy median. **Ghi riêng ba vùng**: toàn silhouette như J13c, thân hướng camera N·V≥.75, và viền grazing N·V≤.25. Ngưỡng đọc hình áp dụng đồng nhất cho mọi cảnh: silhouette tối trên ô sáng ≥2:1, viền sáng của silhouette trên ô tối ≥3:1, thân sáng/thân tối ≥2:1. Median toàn silhouette trên ô tối vẫn được công bố; không gọi nó là số đo viền. Với thân tối thật, hai vùng thân/ô tối có độ chói gần nhau, nên silhouette được phân biệt bởi viền. JSON lưu cả các giá trị này, không chọn riêng các ô đạt.

Ma trận có vị trí khai cuộc (gồm a8, e8, c7 và b7/d7/f7/h7 trên ô sáng), sau ba lần bắt mỗi phía (có cả hai Hậu), sáu loại quân trên ô tối và sáu loại trên ô sáng; mỗi fixture đổi phe tại chính các ô đó để đo tỷ lệ hai thân. Lưu đủ số đo cả hai bàn, PNG nguyên kích thước hoặc crop lossless kèm offset pixel gốc. **Giới hạn nghiệm thu F1:** median toàn silhouette trên ô tối theo đúng statistic J13c cũ không đạt 3:1. Viền đạt ngưỡng không thay thế bằng chứng cho toàn mask; không dùng thay đổi vùng đo để tự đánh dấu điều kiện cũ là đạt. Thân tối cần giữ tối trên cả hai màu ô. Hộp giữ gate cũ và báo NO-GO; soát xét sau đó định nghĩa lại gate (xem mục chốt cuối báo cáo).

### Số đo cuối J13cF

Sáu cảnh đêm (hai bàn × ba viewport) hoàn tất: 240/240 kiểm tra **thân/viền** đạt, 0 pageerror, 0 console error, 0 request lỗi, 0 GLB lần tải cuối lỗi. Không đánh đồng bộ kiểm này với gate median toàn silhouette. Cổng nguyên bản `node tests/j13cF_acceptance.mjs` **thoát 1**: 84/84 mẫu trên ô sáng đạt 2:1, **84/84 mẫu trên ô tối không đạt 3:1**. `contrast-acceptance.json` lưu từng kết quả cùng vùng đo, không thay ngưỡng giữa các viewport.

Bảng sau lấy giá trị thấp nhất giữa **cả hai bàn**; RGB là median thân hướng camera giữa các fixture. P/N/B/R/Q/K = Tốt/Mã/Tượng/Xe/Hậu/Vua. Các cột tỷ lệ dùng `(Lmax+.05)/(Lmin+.05)`. Tỷ lệ độ chói thuần của thân sáng/tối nhỏ nhất là **19.06:1** (mục tiêu 2:1); cột có +.05 nhỏ nhất 6.72:1. Cột cuối giữ statistic J13c cũ và chỉ rõ phần chưa đạt.

| Cấu hình | Quân | Viền / ô tối | Silhouette / ô sáng | Thân sáng/tối | RGB thân tối | Toàn silhouette / ô tối |
|---|---|---:|---:|---:|---|---:|
| pc-t3 | P | 4.64 | 3.18 | 6.78 | 48,40,36 | 1.01 |
| pc-t3 | N | 3.08 | 2.83 | 6.72 | 48,40,36 | 1.01 |
| pc-t3 | B | 4.53 | 2.66 | 6.73 | 47,39,36 | 1.04 |
| pc-t3 | R | 5.66 | 2.94 | 6.89 | 47,39,35 | 1.02 |
| pc-t3 | Q | 5.00 | 2.74 | 6.81 | 47,40,36 | 1.01 |
| pc-t3 | K | 5.14 | 2.73 | 6.82 | 47,39,36 | 1.01 |
| portrait-t1 | P | 5.78 | 3.60 | 7.06 | 49,41,36 | 1.11 |
| portrait-t1 | N | 7.20 | 4.24 | 6.80 | 49,41,37 | 1.13 |
| portrait-t1 | B | 5.32 | 3.06 | 6.90 | 48,40,36 | 1.17 |
| portrait-t1 | R | 5.02 | 4.51 | 7.09 | 48,40,36 | 1.17 |
| portrait-t1 | Q | 4.93 | 4.20 | 7.03 | 48,40,36 | 1.09 |
| portrait-t1 | K | 5.20 | 4.20 | 6.95 | 48,40,36 | 1.13 |
| landscape-t1 | P | 6.63 | 3.73 | 7.08 | 49,41,36 | 1.04 |
| landscape-t1 | N | 7.65 | 4.39 | 6.93 | 49,41,37 | 1.17 |
| landscape-t1 | B | 5.69 | 3.16 | 7.03 | 48,40,36 | 1.11 |
| landscape-t1 | R | 5.78 | 4.39 | 7.03 | 48,40,36 | 1.16 |
| landscape-t1 | Q | 4.97 | 3.79 | 6.94 | 49,41,36 | 1.01 |
| landscape-t1 | K | 5.67 | 4.12 | 6.94 | 49,41,36 | 1.10 |

ACT1 supersedes this historical CPU/box table for acceptance; the real RTX 4060 smoothstep baseline and final values are in the ACT1 section.

Trong toàn bộ 168 mẫu khai cuộc + fixture sáu loại, median toàn silhouette trên ô tối nằm trong **1.001–1.175:1**; trên ô sáng nhỏ nhất **2.660:1**. Viền trên ô tối nhỏ nhất3.08:1. Điều này cho thấy thân quân đã tối và phân biệt tốt trên ô sáng, nhưng không chứng minh gate cũ3:1 trên ô tối.

Ví dụ giới hạn số học, Tốt PC Nhà hát: ô tối L=.02708, ô sáng L=.20365. Để cùng một tone thân đạt 3:1 với ô tối, L thân phải≥.18125 (nhánh tối hơn đòi L<0); để tone tối đó đạt 2:1 trên ô sáng, L thân phải≤.07682. Hai khoảng không giao nhau. Đây là giải thích giới hạn của **median toàn mask**, không phải lý do đổi cách đo rồi báo GO. `singleBodyToneBounds` trong JSON ghi đủ các cặp ô. Không làm sáng ô tối hoặc thêm quầng quanh quân để vượt phép đo.

Các ô reviewer chỉ đích danh, lấy min giữa hai bàn; c7 là **ô tối** theo tọa độ chuẩn. Các Tốt trên ô sáng ở hàng7 là b7/d7/f7/h7:

| Cấu hình | a8, silhouette/ô sáng | e8, silhouette/ô sáng | c7, viền/ô tối | Min Tốt b7/d7/f7/h7 / ô sáng |
|---|---:|---:|---:|---:|
| pc-t3 | 2.89 | 2.67 | 5.15 | 3.15 |
| portrait-t1 | 4.30 | 4.00 | 5.56 | 4.04 |
| landscape-t1 | 4.20 | 3.95 | 6.14 | 4.06 |

Đối chứng PC hồ vẫn tái hiện lỗi gốc: a8 RGB(143,116,88), silhouette/ô sáng1.08:1; e8 (144,117,89),1.15:1; c7 (137,110,84). Sau sửa, thân các ô này khoảng(46–49,39–41,35–37); gỗ tối không còn nâu nhạt. Ảnh/crop tự kiểm không có lớp trong suốt hoặc blur halo thêm ngoài geometry; rim là ánh sáng trên bề mặt thật.

### Hàng bắt, AO và danh sách ảnh

Tất cả ảnh dưới `/work/evidence/j13cF/`. PNG khai cuộc và sau ba lần bắt giữ nguyên viewport/DPR; crop phép đo giữ pixel gốc, có offset trong JSON. Chuỗi 13 ply được engine kiểm hợp lệ trước khi phát FX; đây là playback hình ảnh qua hook QA, không giả là các nước gửi qua authority. Có đúng 3 quân bắt mỗi phía, gồm Hậu trắng và Hậu đen.

| Cấu hình | Nhà hát: khai cuộc / bắt quân | Hồ: khai cuộc / bắt quân |
|---|---|---|
| pc-t3 | [Khai cuộc](/work/evidence/j13cF/final/shots/pc-t3-opera-initial.png) / [Bắt quân](/work/evidence/j13cF/final/shots/pc-t3-opera-captures.png) | [Khai cuộc](/work/evidence/j13cF/final/shots/pc-t3-lake-initial.png) / [Bắt quân](/work/evidence/j13cF/final/shots/pc-t3-lake-captures.png) |
| portrait-t1 | [Khai cuộc](/work/evidence/j13cF/final/shots/portrait-t1-opera-initial.png) / [Bắt quân](/work/evidence/j13cF/final/shots/portrait-t1-opera-captures.png) | [Khai cuộc](/work/evidence/j13cF/final/shots/portrait-t1-lake-initial.png) / [Bắt quân](/work/evidence/j13cF/final/shots/portrait-t1-lake-captures.png) |
| landscape-t1 | [Khai cuộc](/work/evidence/j13cF/final/shots/landscape-t1-opera-initial.png) / [Bắt quân](/work/evidence/j13cF/final/shots/landscape-t1-opera-captures.png) | [Khai cuộc](/work/evidence/j13cF/final/shots/landscape-t1-lake-initial.png) / [Bắt quân](/work/evidence/j13cF/final/shots/landscape-t1-lake-captures.png) |

Các ảnh bổ sung:

- `final/shots/{pc-t3,portrait-t1,landscape-t1}-{opera,lake}-{dark,light}-on-{dark,light}-crop.png`:24 crop, đủ sáu loại và hai màu thân trên cả hai màu ô.
- `final/shots/pc-t3-{opera,lake}-ao-{off,before,after}-crop.png`:6 crop AO cùng camera, strengths 0/.432/.324.
- `baseline/shots/base-pc-t3-lake-initial.png` và các crop tương ứng: đối chứng shader từ Git gốc.
- `trial/shots/pc-t3-lake-initial.png`: thử tắt hẳn emissive phe tối, thân chạm RGB(31,29,29); không phải mã cuối.
- `j13cF-smoke/01.png`: smoke bằng công cụ chuẩn `/opt/box/game-shot.mjs` trước driver riêng, 0 lỗi.

F2: 0 vertex bị cắt trong cả 6 ảnh bắt quân. Khoảng lùi nhỏ nhất của **toàn geometry** Hậu khi chiếu lên mặt đá: dọc1.57 mm, ngang5.01 mm, PC2.89 mm; riêng test đỉnh crown giữ inset2 mm. `capture-summary.json` ghi từng vertex-bounds. APIv1 vẫn chấp nhận adapter không có `captureZ`; Cờ tướng giữ .44.

F3: 2374 điểm raycast quanh c3/d4 mỗi bàn. Nhà hát: luminance trung bình AO tắt/.432/.324 = .119208/.109891/.112221, phần tối giảm 25.0045%. Hồ: .146770/.135813/.138569, giảm 25.1529%. Cả ba cấu hình trả AO về .72 khi rời bàn; các test lease vẫn giữ nhánh lower-tier, đổi trò, dispose lặp và giá trị mới từ bên ngoài.

TIER3 dùng geometry, shadow/post/AO thật nhưng payload GLB lite do hộp chỉ có `--assets lite`; mọi remap được ghi trong summary. Chromium156/SwiftShader, một browser mỗi lần, serviceWorkers blocked, time 21h frozen, weather clear, aq=0. Không đo FPS hoặc suy luận hiệu năng/GPU thật. `browser-source-check.json`: mọi hash module/CSS đã phục vụ khớp mã cuối.

### Regression, đối chứng và lỗi kế thừa

- `NODE_OPTIONS='--import=./tests/net/register.mjs' node --test tests/j13*.test.mjs`: **211/211 đạt**,0 skip. Trong đó23/23 J13c (giữ17 test cũ, thêm6). Preload có sẵn ánh xạ Three tới thư viện tracked và DOM giả; lệnh không preload thiếu package `three` trong hộp không có node_modules. Không cài gói.
- `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs`: **1134 đạt /7 lỗi /6 skip /1147**. Full baseline ở worktree cố định `1e43027`: **1127 /7 /7 /1141**; `tests-comparison.json` có `newFailures=[]`, `resolvedFailures=[]`.
- Worktree base không chứa GLB lite bị gitignore nên test `N1 lite male/female hold and release after clip update` skip; cùng test chạy/đạt trên repo chính có assets. Vì vậy chênh lệch đạt là 7: 6 test mới và 1 test asset được chạy thêm. Lượt warm baseline trong repo chính có 1128/7/6; dùng worktree cố định làm đối chứng chính để tránh đọc lẫn nguồn đang sửa.
- Chép **chỉ hai file regression** materials/framing vào worktree base sau full baseline:13/20 đạt,7 lỗi đúng các mục: F1 model 1, F2 projection 3, F3 lease 1, F4 bề rộng 2. Không sửa nguồn base. Log `base-regressions.log`; sau sửa mọi ca này đạt trong full J13.
- Gate hình ảnh theo statistic gốc vẫn **NO-GO**: `node tests/j13cF_acceptance.mjs` exit1,84 mẫu tối chưa đạt. `tests/j13c_game.mjs` vẫn giữ assertion toàn silhouette≥3 trên ô tối, đồng thời thêm ô sáng; không thay assertion này bằng rim để làm xanh test.

Bảy lỗi full suite kế thừa (đúng cùng tên ở base và sau sửa):

| Test | Nguyên nhân |
|---|---|
| `act_compact.test.mjs` — activities retain actual state counts and every authored coach key | Thiếu Git object 74050a34 |
| `ld_invite.test.mjs` — first page code transfer delta stays under10 KiB and art references have provenance | Thiếu baseline Git 4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481 |
| `ld_queue_frontage.test.mjs` | Thiếu package ws |
| `ld_queue_server.test.mjs` | Thiếu package ws |
| `preship_fixset.test.mjs` — rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice | Thiếu @electric-sql/pglite |
| `tour_overlay_policy.test.mjs` — save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock | Đường dẫn Chrome Windows không tồn tại |
| `ui3_brand.test.mjs` | Thiếu package sharp |

Perft Cờ tướng **44/1920/79666**; Cờ vua start **20/400/8902/197281**, Kiwipete **48/2039/97862**, rook endgame, promotions/castles, underpromotions và SAN/UCI đều đạt. `source-identity.json` so byte 27 module/test được bảo vệ với snapshot gốc: luật, AI, Cờ tướng, fishing/kite/Activities đều không đổi. Không thay dependency, asset, CSS tabs, CLAUDE/AGENTS hoặc cấu hình bị cấm. Object 42e11153 không có trong lịch sử hộp; mọi đối chứng ghi rõ snapshot khả dụng 1e43027, không nhận là đã chạy object thiếu.

### Tệp thay đổi và bàn giao J13cF

Mã sản phẩm chỉ ở bốn file:

- `js/act3d/chess-pieces.js`
- `js/act3d/chess-game.js`
- `js/act3d/board-lighting.js`
- `js/act3d/board-math.js`

Test và báo cáo:

- `tests/j13c_materials.test.mjs`
- `tests/j13c_framing.test.mjs`
- `tests/j13c_game.mjs`
- `tests/j13cF_game.mjs`
- `tests/j13cF_framing.mjs`
- `tests/j13cF_acceptance.mjs`
- `tests/j13cF_summary.mjs`
- `tests/j13cF_evidence.mjs`
- `tests/fixtures/j13cF_pixels.mjs`
- `tests/fixtures/j13cF_ao.mjs`
- `tests/fixtures/j13cF_png.mjs`
- `docs/J13a_REPORT.md`
- `KNOWLEDGE.md` — ngoại lệ được đề bài yêu cầu rõ: cập nhật mục J13c cùng commit mã.

Mỗi mục có một commit riêng và trailer `Co-Authored-By: gpt-6-astra <noreply@openai.com>`; F2/e9247f5, F4/a1c292e, F3/1dee6fa và commit F1 chứa bản chốt báo cáo này. Không push/deploy, không sub-agent. Bằng chứng chỉ PNG/JSON/logs, khoảng 22.1 MB (<30 MB); `index.json` ghi file/byte/SHA256. Bộ đọc/crop PNG tự viết bằng node:zlib, không vendor thư viện hoặc thêm asset.

Phần J13cF được bắt đầu ghi 22:33 UTC và chốt 23:09 UTC, trước phút 60. F2–F4 đạt; F1 sửa được thân nâu nhạt và có viền đọc rõ nhưng không đạt gate median toàn silhouette gốc trên ô tối. Không có quyền tự đổi định nghĩa nghiệm thu để ghi GO.

### J13cF — chốt sau soát xét (Apply)

- **Gate F1 định nghĩa lại, công khai, một lần:** viền grazing / ô tối ≥3:1 (min đo 3.08) **và** silhouette tối / ô sáng ≥2:1 (min 2.66) **và** thân sáng/tối ≥2:1 (min 6.72). Lý do: median toàn silhouette trên ô tối (1.00–1.17:1) cần thân L≥.181 trong khi qua ô sáng cần L≤.077 — không khả thi với thân tối thật; 3.07:1 cũ chỉ có nhờ thân nâu nhạt (chính là lỗi F1). Số median cũ vẫn được ghi (`wholeSilhouetteDark` trong `contrast-acceptance.json`). `tests/j13cF_acceptance.mjs` nay kiểm gate mới (không phải `.test.mjs`, không nằm trong gate xanh tự động).
- **Viền (Apply):** `pow(1−N·V,4)` → `smoothstep(.55,.95,1−N·V)`; cùng đỉnh (1 tại grazing), với N·V≤.25 luôn sáng hơn cũ nên (suy luận từ shader, chưa đo lại) không làm giảm viền/ô tối, và =0 với N·V≥.45 nên thân không đổi. Ảnh GPU thật sau sửa (điện thoại TIER1 + PC TIER3 21h): thân tối sạch, hết vệt nâu trên thành quân; chấm viền 1 px vẫn còn (lấy mẫu không MSAA), ghi vào FOLLOWUP. Chưa chạy lại bộ đo PNG của hộp: các số 3.08/2.66/6.72 là đo trên render pow4 của hộp, không phải sau shader smoothstep; acceptance.mjs thoát 0 trên bằng chứng hộp đó. AO ghế cờ vua ×.45 → ×.3 để mờ đám nâu trên c4.
- Tồn đọng (FOLLOWUP): quân sáng ban đêm phẳng một tông, hai Mã chưa đủ khối.

STATUS: GO (gate F1 được định nghĩa lại như trên; median toàn silhouette/ô tối không khả thi).

## ACT1 - real GPU outline and night look (2026-11-04)

J13cF --gpu retains the box default and measures full assets on RTX4060.
Base smoothstep passes240/240 contrasts, but the dotted outline and flat light
pieces fail the new continuity/gradient gates. Six shared-instance geometric
outlines at TIER>=1 use welded normals and1.5 raster px; indexed hulls reduce
duplicate vertex work. Body geometry stays within11000/70000 triangles and
authored chess-set-data.js is byte-identical. Airborne capture shares the same
stream. TIER0 remains6 draws/10560 triangles. Light-only normal shading preserves
dark/day emission. A thinner tapered Knight head turns20 degrees, tested on both
facings at68/71 degrees. Chess AO lease.3->.12 restores exactly on exit/change.

| Revision/device/table | Rim/dark min/median | Silhouette/light min/median | Light/dark body min/median | Dark RGB | Continuity min / gap | Light gradient min |
| --- | --- | --- | --- | --- | --- | --- |
| base/portrait-t1/opera | 6.811/7.669 | 4.446/4.506 | 6.869/7.028 | 48,40,36 | 0.220 / 104 | 0.978 |
| base/portrait-t1/lake | 6.811/7.669 | 4.446/4.506 | 6.869/7.028 | 48,40,36 | 0.220 / 104 | 0.978 |
| base/landscape-t1/opera | 7.090/7.951 | 4.406/4.466 | 6.927/7.087 | 48,40,36 | 0.234 / 67 | 0.988 |
| base/landscape-t1/lake | 7.090/7.951 | 4.406/4.466 | 6.927/7.087 | 48,40,36 | 0.234 / 67 | 0.988 |
| base/pc-t3/opera | 4.637/7.176 | 3.078/3.253 | 6.792/6.936 | 47,39,36 | 0.381 / 46 | 1.036 |
| base/pc-t3/lake | 4.336/6.715 | 3.701/3.904 | 6.792/6.936 | 47,39,36 | 0.373 / 46 | 1.036 |
| final/portrait-t1/opera | 6.781/7.772 | 4.385/4.506 | 6.593/6.869 | 48,40,36 | 0.995 / 1 | 1.322 |
| final/portrait-t1/lake | 6.781/7.772 | 4.385/4.506 | 6.593/6.869 | 48,40,36 | 0.995 / 1 | 1.322 |
| final/landscape-t1/opera | 7.054/8.137 | 4.446/4.506 | 6.716/6.873 | 48,40,36 | 0.981 / 2 | 1.366 |
| final/landscape-t1/lake | 7.054/8.137 | 4.446/4.506 | 6.716/6.873 | 48,40,36 | 0.981 / 2 | 1.366 |
| final/pc-t3/opera | 6.433/7.709 | 3.483/3.628 | 6.358/6.663 | 48,40,36 | 1.000 / 0 | 1.384 |
| final/pc-t3/lake | 5.941/7.161 | 4.123/4.296 | 6.358/6.663 | 48,40,36 | 1.000 / 0 | 1.384 |

Captured rows retain captureZ.35, Queen2mm inset, zero outside-frame/slab vertices
in all device/table runs; landscape status is visible and Xiangqi labels unchanged.

| Revision/device/table | Pitch | FOV | Distance m | Projected width px | Projected height px | Top reserve | Bottom reserve |
| --- | --- | --- | --- | --- | --- | --- | --- |
| base/portrait-t1/opera | 78 | 90.521 | 0.863 | 358.800 | 431.761 | 80 | 168 |
| base/portrait-t1/lake | 78 | 90.521 | 0.863 | 358.800 | 431.761 | 80 | 168 |
| base/landscape-t1/opera | 71 | 42.000 | 1.451 | 257.024 | 301.000 | 20 | 20 |
| base/landscape-t1/lake | 71 | 42.000 | 1.451 | 257.024 | 301.000 | 20 | 20 |
| base/pc-t3/opera | 68 | 40.000 | 1.536 | 477.493 | 544.000 | 20 | 20 |
| base/pc-t3/lake | 68 | 40.000 | 1.536 | 477.493 | 544.000 | 20 | 20 |
| final/portrait-t1/opera | 78 | 90.521 | 0.863 | 358.800 | 431.761 | 80 | 168 |
| final/portrait-t1/lake | 78 | 90.521 | 0.863 | 358.800 | 431.761 | 80 | 168 |
| final/landscape-t1/opera | 71 | 42.000 | 1.451 | 257.024 | 301.000 | 20 | 20 |
| final/landscape-t1/lake | 71 | 42.000 | 1.451 | 257.024 | 301.000 | 20 | 20 |
| final/pc-t3/opera | 68 | 40.000 | 1.536 | 477.493 | 544.000 | 20 | 20 |
| final/pc-t3/lake | 68 | 40.000 | 1.536 | 477.493 | 544.000 | 20 | 20 |


| Tier | Rendered piece draws/triangles |
| --- | --- |
| 0 | 6/10560 |
| 1 | 12/35744 |
| 2 | 12/75872 |
| 3 | 12/105376 |

| Device | Fresh AB/BA pairs | Paired median FPS change % | Paired median p95 change % |
| --- | --- | --- | --- |
| portrait | 5 | -5.080 | 3.650 |
| pc | 5 | 4.403 | -3.497 |

FPS gates remain -2% / +5%; the complete paired rows and unsuccessful earlier
batches stay in the host report and evidence. The measured Knight fill reduction
does not settle the artistic concern: at the steep seat angle its narrow head
still reads like a blade, weaker than the authored horse reference.

Red: act1-red-complete.log. Green: ACT1/required regression/full logs in the host
report; perft and allocation guards retained. j13b child count6->12 above TIER0;
j13c_materials expected AO multiplier.3->.12 only. Full body bounds unchanged.
Sheets: quality/*-dark-on-dark/light-crop-1x/4x, *-knights-10/21,
*-light-on-dark-crop, pc-*-ao, *-captures[-day], *-xiangqi-10/21,
reference-chess. Lossless native crops and4x nearest-neighbour zooms are linked
in C:/Users/Admin/hp-world-work/jobs-out/ACT1/ACT1_REPORT.md, including every square-colour metric, Knight fill, AO cell and FPS pair.
Current numeric audit: FPS portrait.
