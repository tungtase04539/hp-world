# NQ01 — động cơ nội thất nq2011

Base ghim: `026e8bd6c2edf72d2386e6338be7576a45e7be80`. Nhánh: `mac/NQ01`.
Bằng chứng E: `/Users/macstudio/hp-world-work/jobs-out/NQ01/`.
Commit mã: `38bd8a33601f8caf47574bd369970320c57b0be0`. Commit giao nhận cuối: `E/commit.txt`.

## Kết quả và phạm vi

Đã dựng walk grid, controller, camera cutaway và HUD độc lập trong `js/nq/interior/`, cùng `css/nq.css` và bảng chữ `content/nq/interior.json`. Không thêm wiring hoặc thay flag mặc định. Phòng thật, cửa D1 và handler hoạt động do NQ02–04/12/13 tiêm vào. Không sửa NQ00, special, main, character, i18n baseline hoặc KNOWLEDGE.md.

Grid dùng bước 0,25 m, bán kính 0,3 m, khoảng cách đến footprint sau xoay và kiểm đoạn chuyển động. `zone`/`decor` không chặn; platform và steps cho cao độ, bậc đi giới hạn chênh 0,3 m. Apron cao 0,8 m không leo trực tiếp được. BFS và kiểm link không nhập special.

Mỗi lần vào dựng scene, đèn, phòng và actor riêng trong transition. Controller nhận adapter của interior host, xử lý WASD/mũi tên/E/Escape, trượt theo trục và chặn dt ở 0,05 s. Epoch vô hiệu hóa import/build/fade hoàn tất sau khi đã rời. Phòng cũ được dispose khi đổi ô; rời phòng tháo adapter, panel, listener, camera, phòng, actor rồi đặt lại người chơi ở cửa ra. Không tạo timer hoặc vòng rAF.

Camera dùng FOV 43°, pitch 42°, yaw 35°, khoảng cách clamp 8–18 m, nhân 1,2 khi portrait. Target cách biên ít nhất 1,5 m; ngồi chuyển sang mắt cao hơn mặt ghế 1,15 m, FOV 55°. Chỉ mesh gắn `nqCutaway`/`nqFade` nằm trên đoạn nhìn bị mờ 0,25. Clone vật liệu riêng cho mesh bị che, giữ nguyên vật liệu dùng chung, khôi phục và dispose clone khi hết che hoặc rời phòng.

HUD có chip tên, bốn nút hướng, hành động chính, menu hành động phụ và nút rời. Pointer up/cancel/lost capture/blur/dispose đều nhả nút đang giữ. Link CSS chỉ chèn một lần; data-touch chỉ đổi UI. CSS giới hạn selector `.nq*` ngoài quy tắc ẩn controls được yêu cầu, safe-area, nút tối thiểu 44 px, chữ có thể xuống dòng; không thêm font hoặc URL ngoài.

## API cho NQ02–04/12/13

`createNqInterior(game, options)` trả object đóng băng. `enter(id)`, `changeCell(id, via?)`, `leave()`, `act(id?)` và `dispose()` trả Promise; vào/đổi/hành động trả boolean. `leave()` đồng quy vào một Promise, `dispose()` idempotent và đóng hẳn controller; `leave()` cho phép vào lại. Getter `cell` là id hoặc null; `snapshot` là bản sao đóng băng `{cell, player:{x,z,y,yaw}, seated:seatId|null, showState}`, hoặc null.

`rooms` là object hoặc Map id → module. Module cung cấp `cellData()` hợp lệ theo `assertCell`, và `buildCell({ ...roomOpts[id], tier:game.tier })` trả `{group, stats(), dispose(), setShowState?}`. Có thể trả Promise. Không cache instance phòng. Khi không có module được tiêm, `loadRoom(id)` nạp lười một trong bốn module `../rooms/{hanh_lang,truyen_thong,lop_hoc,hoi_truong}.js`. `strings` nhận bảng interior; khi thiếu sẽ nạp lười JSON nội bộ. `makeActor` nhận thay thế cho humanoid lười; actor có `group`, tùy chọn animate/khớp chân/blob/dispose. Nếu có dispose, actor tự chịu trách nhiệm tài nguyên; nếu thiếu controller giải phóng geometry, material, depth material và skeleton riêng. Humanoid mặc định clone material dùng chung của street trước khi nhận quyền sở hữu.

`setShowState('idle'|'preshow'|'show')` chuyển tiếp và áp lại khi dựng ô mới; giá trị khác ném TypeError. `setPosition({x,z,yaw?})` chỉ nhận chỗ đứng đi được, tự tính y. `step(dt)` đi 1,6 m/s và giới hạn dt. Rendering được host gọi qua adapter, không có scheduler riêng.

`actions()` trả danh sách gần trước: `{id, act, text, point, d, seatId?}`. Panel và `act` chỉ dùng hành động trong 1,2 m. `act()` chọn gần nhất; `act(id)` chọn id cụ thể. Id point được giữ nguyên; ghế dùng `sit:<seat.id>`, đứng dùng `stand`. `cell_link` dùng `point.o.to`, đổi phòng qua transition; `exit`/`leave` rời phòng. Act khác chỉ xuất hiện nếu có function own-property `handlers[act]` và `point.o.label` song ngữ. Handler được gọi `(point, {game,cell,player,snapshot,changeCell,leave,setShowState})`. Text luôn qua `L`.

Ghế: `{id,x,z,y?,yaw,o?:{approach?:{x,z},occupied?,free?}}`. `y` là mặt ghế; `o.y` là fallback. Approach thiếu thì lấy 0,6 m phía trước theo yaw; có hỗ trợ alias `seat.approach`. `occupied:true` hoặc `o.free:false` không cho ngồi. Approach phải đi được, nằm trong 1,2 m và thuộc vùng BFS từ người chơi. Ngồi phát đúng một `emit('seat',{cell,seatId})` qua contract mặc định hoặc emit được tiêm. Đứng trở về approach. NQ18 nghe bus `hp3d:nq`, detail gồm `type:'seat'`, `cell`, `seatId`.

Mọi yaw/rotation trong cell và SITE tính bằng độ, +x sang phải, +z vào phòng. Reciprocal entry tìm link trở lại `via`/ô trước, fallback exit, lùi 0,6 m vào trong và tìm chỗ đi được. Hướng cửa quay ra ngoài vẫn được sửa offset vào trong. `validateLinks(cells)` nhận array hoặc object, trả mảng lỗi unknown/missing reciprocal/unreachable/seat approach.

NQ12 gọi `await controller.enter('nq_hanh_lang')`. `exitTo` mặc định SITE.d1. Host thật có `game.place(x,z,yawRadians)`: controller chuyển độ sang radian. Nếu chỉ có adapter `game.teleport`, gọi `(x,z,yawDegrees)`; host tối giản thiếu cả hai thì cập nhật pState. Không gọi API teleport QA trong main.

## Kiểm thử và bằng chứng

Fixture `tests/nq/fixtures/nq01/rooms.test.mjs` gộp hai cell hư cấu, room fake dùng NQ00 buildCellGroup, bộ đếm và host Target/Element. Chạy trực tiếp kiểm schema, tài nguyên và event/pointer của fake; khi import chỉ cung cấp fixture. Gộp thành module có contract test trực tiếp để selector không coi các helper mới là thư viện dùng chung bởi hơn 40 bộ quét repo. Không sửa selector hoặc bỏ file thay đổi khỏi lựa chọn. Cả test chính và fixture đều self-load register ở câu đầu, trước mọi import repo động.

| Cổng | Kết quả | Bằng chứng E |
|---|---|---|
| A0 | 15/15 source REQUIRES/REQUIRES_NOT trên base; NQ00 đã có | requires.json |
| A1 | 12 dòng census sẵn có, không có consumer của engine/CSS mới cần sửa | census.txt |
| A2 base-red | 1 pass / 39 fail / 0 skip; assert đầu actual [] khác transition/dismount/release/adopt; bản test cuối replay trên detached base | base-red.tap, base_red_final.json |
| A2 final plain / preload | 40/40 và 41/41; 0 fail / 0 skip / 0 cancelled; fixture chạy plain riêng cũng đạt | final.tap, final_preload.log, fixture_plain.log |
| A3 | 50 vòng enter → đổi ô ×2 → sit/stand → leave; 150 builds = disposes, 50 actor, 50 seat, 0 lịch/timer, listener/body về baseline | soak.json |
| A4 contract/G23/JS scan | 44 pass / 1 lỗi inventory giống hệt base; G23 xanh | a4_contract.log, base_a4_contract.log |
| A4 static | 113 pass / 0 fail / 0 skip; kiểm lại trên bản cuối | final_static.log |
| A4 i18n content / brand | exit 0 / 0 | a4_content.json, a4_brand.json |
| A4 JS CI | exit 1 cả hai; cùng 9149 finding, cùng 20 fingerprint mới kế thừa / 3 owner tăng; bốn file NQ01 đều 0 | i18n_comparison.json |
| A4 selector | full=false; đủ 389 file qua hai phần: gốc exit 124, continuation exit 1; 29 lỗi base/env, 3 lỗi index đã kiểm lại xanh | selection-final.json, selected.log, resume_plan.json, selected_resume.log, regression_exits.json |
| A5 | 11 file đúng WRITE_SET; 7/7 Provides; diff check sạch, JS mới 0 finding | a5.json, diff_stat.txt, source_hashes.json, self_review.md |

Đã đối chiếu các lỗi trên detached base. Lệnh gốc hoàn tất 157 file ngoài server; tại thời điểm hết hạn đã quan sát worker server thứ 126 với concurrency=1. Tiếp tục từ file thứ 125 để chạy lặp một file trước ranh giới: 124 file server đầu + 108 file tiếp tục = 232 file server, hợp với 157 file trước thành đúng 389 file, không chọn thêm test. Continuation gọi `runTests` export của cùng selector, SHA-256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`; bảng coverage nằm trong `resume_plan.json`.

NX111 đọc danh sách content từ index rồi đọc byte ở HEAD, nên file JSON mới đã stage nhưng chưa commit làm test lỗi. Để JSON chưa stage trong lúc kiểm trước commit khắc phục vấn đề, không đổi byte hoặc danh sách 389 file. Kiểm lại NX111 đạt 3/3, NX112 đạt 6/6; cả ba assertion lỗi liên quan index đều xanh. File được stage lại ngay khi commit. Không đổi logic test hoặc bỏ file ra khỏi selector.

Dòng thực của selector cho phần tiếp tục (108 file đã chọn):

```text
TEST_SELECT pass=1129 fail=10 files=108 ms=1060122 skip=3
```

Mười lỗi trong dòng này gồm bảy lỗi base/env và ba lỗi index đã kiểm lại xanh. Bản test NQ01 cuối được chạy riêng lại sau thay đổi cuối, cả plain và preload đều xanh. Toàn bộ kết quả/exit lệnh ở `regression_exits.json`; không tổng hợp giả một footer cho lượt gốc đã hết hạn.

| Base/env | Assertion | Bằng chứng E |
|---|---:|---|
| FIX2FU watchdog gọi `/proc` trên Mac | 3 | base_watchdog.log/json; normal-completion replay trực tiếp, hai nhánh còn lại cùng admission và source bất biến |
| NX86 supervisor dùng Linux prctl | 4 | base_nx86.log |
| I1e cleanup dùng `/proc` | 1 | base_i1e.log |
| NX07/NX75 cần supervisor Linux, startup không được giữ | 6 | base_v2_failures.log |
| NX48 Git SHA-256 pin | 1 | base_v2_failures.log |
| Pages source-context/dry-run bằng stub và lifetime fixture NX83 | 6 | base_pages_failures.log |
| Inventory i18n baseline | 1 | base_a4_contract.log, i18n_comparison.json |
| NX140 fuzz và census policy NX170/196/197/203 | 7 | base_server_failures.log |

Tổng 29 assertion base/env; tên assertion, SHA source giống base, thông báo và phương pháp đối chiếu nằm trong `base_env_comparison.json`. Không có lỗi bắt buộc nào còn chưa giải quyết trong deliverable.

Đã chạy ba test browser được selector chọn trong `ui3_integration` ở headless; cả ba đạt. Các gate mới của NQ01 chỉ chạy Node, không có đo GPU, ảnh hoặc FPS; kiểm thị giác 375 px và phòng thật thuộc NQ14.

## Incidental và giới hạn

Incidental: không có. Không chỉnh assertion/allowlist/census ngoài WRITE_SET. Không push, deploy, restart server, cài gói hoặc tải asset. Không dùng child agent.

`SCOUT_intr.md` không có trong checkout hoặc hai MAC_ATTACH được giao. Đã đọc DESIGN §1–§3, CLAUDE, KNOWLEDGE phần tọa độ/host/testing, NQ00 contract/site/kit/report và recheck các symbol của special/interior/main/character trực tiếp trên base. Module phòng thật chưa có trong gói; chỉ dùng fixture hợp lệ, không import tĩnh các phòng.

Hai test môi trường cũ dùng `/proc` đã để lại handle con bị kẹt. Chỉ dừng PID đã kiểm chuỗi cha tới runner của job và cwd trong worktree/E; bằng chứng `owned_*_cleanup.json` và bản base tương ứng. Selector tiếp tục chạy, không đổi logic test cũ.

## NQ01 (2026-11-13)

Host game thật dùng `placePlayer` qua `game.place`, yaw radian, trong khi SITE/cell dùng độ; adapter cửa ra phải chuyển đơn vị. Material của makeHumanoid được dùng chung với street, nên clone trước khi dispose interior. Epoch phải bao trùm cả import, build và transition đang đợi; hủy trước adopt vẫn phải dispose tài nguyên được tạo muộn. Cleanup của entry cũ không được xóa phím của entry mới. Show state cần áp ngay trước adopt, sau khi actor tải xong. Test ở `tests/nq` và fixture test chạy trực tiếp phải self-load register ngay câu đầu. Khi test dùng `ls-files` + `git show HEAD:path`, để content mới chưa stage tới lúc kiểm trước commit xong; selector vẫn phải thấy file untracked.

STATUS: GO
