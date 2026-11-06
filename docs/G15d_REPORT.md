**G15d — xe buýt và đò Bến Bính theo lịch phố, 2026-11-06**

STATUS: PARTIAL. Cửa di chuyển thật từ chối hành khách công cộng; runtime giữ xe chạy theo lịch và khóa mua/lên xe trước mọi khoản trừ tiền. Lượt ảnh CPU bị màn chọn xuất thân che kín nên D4 cũng chưa đạt. Không có thay đổi server, gateway, protocol, ride, traffic, main, registry, map2 hoặc dữ liệu lịch.

Archive BASE là `e11e484df4c71e55ee635bacb04718fd51526126`, bản sao Git phẳng của dispatch mà đề bài xác nhận `4ab4609f`. Tag `base` giữ nguyên archive. Đã đọc primer trước, COMMON/CONTRACT/SOURCE_NOTES/OWNER_DEFAULTS, GFX_WORLD, D1 §§15–16, D7, transit/vehicles và báo cáo/handoff G15a/G5f. REQUIRES 28/28, input hashes và Provides 2/2 đạt. Bằng chứng ở `/work/evidence/g15d/`; không nhập attachment, dependency hoặc asset vào patch.

**Cửa di chuyển bắt buộc**

Đã chạy `node /work/evidence/g15d/movement_probe.mjs` ngay đầu việc, trước khi triển khai boarding. Thời gian thật 120.032 giây; 1.792 mẫu mỗi ca; nhập trực tiếp `Validator`, `vehicleAllowed`, `createVehicles` từ `server/src/game/validate.js`, không bật `MCF.SKIP_SURFACE`, không tạo claim/driver/session. Xe buýt đọc thời gian UTC thật; đò dùng fixture 05:00 tiến theo thời gian monotonic thật. Trace gzip và kết quả: `movement_trace.json.gz`, `movement_summary.json`, `movement_probe.log`.

`MODE.PILLION=7` bị `vehicleAllowed` từ chối 1.792/1.792 mẫu cho cả bus và ferry vì không có `session.ride.driver`. Gateway tại `onState` truyền đúng kết quả này vào validator. `server/src/social/ride.js` chỉ cấp ghế gắn với một tài xế/session thật. Chế độ BOAT không claim cũng bị từ chối. Ca RUN chẩn đoán đi theo bus có thể lọt giới hạn tốc độ ở đoạn đã lấy mẫu; đó không phải một quyền đi xe hợp lệ và không được dùng thay PILLION. Mặt nước giữa tuyến A không cho RUN/SIT/PILLION.

Lượt kiểm lại `movement_probe_repeat.mjs` kéo dài 120.036 giây, 1.771 mẫu mỗi ca, dùng mode của entity cuối được chấp nhận khi reset CORRECT, sát caller gateway hơn lượt đầu. Kết quả vẫn từ chối ownership 1.771/1.771 cho cả hai passenger và boat không claim. Giữ nguyên cả hai trace/log, không thay bằng chứng đầu. Đây là fixture phân loại bằng validator thật, tiếp tục lấy mẫu sau kết quả reject/kick; không phải phiên WebSocket online hay bằng chứng cấp ghế.

`gamehooks.addPose` được main áp dụng thành tư thế ngồi; nó không cấp quyền passenger trên máy chủ. `js/net/net.js` chọn PILLION chỉ khi `pState.ride` đã được cấp, còn `pState.sit` gửi SIT. `ctx.player.setRiding` là adapter cục bộ, không có mode transit mới. Không giả `pState.ride`, không mạo nhận một ref xe, không bỏ kiểm tra mặt nước hay nới validator. G15b và G15c không có trên archive này; không có trace b để đối chiếu.

Vì vậy `TRANSIT_RIDING` là cửa từ chối cố định; không có cờ ctx cho phép bỏ qua. Prompt vẫn giải thích tạm đóng, nhưng không gọi `ctx.buy`, `player.setPose`, `player.setRiding`, camera hoặc tracker. Chưa có người chơi lên xe/đò, camera ghế thật, xuống trạm/bến, khôi phục vị trí sau disconnect hoặc chứng minh thanh toán online. Không đặt người chơi xuống sông. Đây là phần bị chặn bởi tích hợp, không phải tính năng đã đạt.

**Phần đã triển khai**

`startTransit(ctx)` trả Promise của một hàm dispose. Gọi lại cùng ctx dùng cùng Promise/lifecycle; dispose gỡ frame hook, prompt, hai map layer, UI/CSS và các resource do d sở hữu; có thể khởi động lại. Debug chỉ thêm `window.__hp.v2transit` khi có QA host hợp lệ, gồm đúng `buses()` và `ferry()` trả snapshot. Không tạo hoặc thay `__hp`.

Tất cả 17 bus canonical được lấy từ G15a; TIER0/1 dựng 9 bus theo index 0/2/4, tier cao dựng đủ 17 theo split 5/6/6. Không đổi phase theo tier, không stream vị trí, không gọi traffic/avoidance và không đổi route. Mỗi frame làm tròn `ctx.nowMs()` rồi dùng `busStateAt`, `ferryStateAt`; `stopBoard` dùng `nextArrivals`, `quote`, còn prompt kiểm `purchaseEligibility`. Epoch và ngày 7.175 giây giữ nguyên G0; dwell 20 giây/ramp 4 giây thuộc lịch a. Tuyến 01 tier thấp hiển thị đúng khoảng trống 60/60/30 phút phố.

Lookup dùng 23 trạm đã vá, 25 vị trí transit và tên tuyến từ `transit_geo`; tuyến 03 ghi Sân Lạch Tray, không thêm Việt Tiệp. Thẻ chờ tách thời gian chờ thực khỏi giờ phố. Giá bus 7.000đ và ferry 5.000đ đọc từ bảng. UI dùng world_copy được inject nếu có, nếu thiếu dùng fallback VI/EN chỉ cho transit; không sửa hoặc tạo world_copy.

Đò giữ A với hai boat, boat0 nam/boat1 bắc lúc 05:00; crossing 87 giây, dock 45 giây, departure mỗi phía 132 giây, và moored/closed theo lịch a. Không dùng ghi chú D7 “~6 phút” làm lịch khác. Prompt chỉ ở pontoon; d không dựng pontoon/gangway/shed cố định. Sàn tạm trong shooter là fixture QA có nhãn, không phải runtime hay bằng chứng G15c đã gộp.

`transit_meshes.js` chỉ dùng `buildBusGeometry`, `buildFerryGeometry` và overlay/loader G5f. Bus có pool closed/open/far và một display batch; ferry có pool near/far và một eye batch chứa cả hai mắt mỗi boat. Trần tổng là 4 call bus +3 call ferry, gồm tất cả quad biển và mắt. Kích thước, cửa -X, sockets, frame mét, nội thất metadata và bán kính LOD lấy từ G5f. Nội thất không được bật thành một chuyến đi trong runtime bị chặn. Origin bus lấy road height, origin đò lấy waterLevelAt; không tự viết hình học xe. Material/template G5f là tài nguyên mượn; geometry và overlay lease thuộc caller. Late eye lease sau dispose được release. Không chép/sửa SVG mắt.

Hai layer `v2bus`/`v2ferry` bật mặc định qua API map2 hiện có; trạm vuông, số tuyến và kiểu nét giúp phân biệt ngoài màu, có polyline đường chạy và tên bến nguồn. Quota d là 25 marker, để c 35 slot còn lại trong tổng LITE 60. map2 không có API hit-test marker mở rộng; d không tự bịa click API. Tên được vẽ trên bản đồ lớn; hover/tap riêng với hit target 44px còn thuộc I1/map owner nếu cần.

`transit_ui.js` có dải 56px và nút xuống trạm ≥48px phục vụ review UI. Bộ lưu intent thanh toán tách riêng giữ đúng occurrence/reqId qua retry; replay chỉ ACK lần mua cũ, phản hồi muộn sau hủy/disconnect/dispose bị bỏ qua, missed dwell không biến thành chuyến tiếp, và không có kết quả nào cho phép boarding. Runtime không khởi tạo luồng mua này khi movement gate chưa đạt. Bộ toggle xuống trạm chỉ là trạng thái giao diện, chưa là adapter xuống xe.

**Handoff I1**

Điểm boot là `await import('./transit.js')` bên trong `startWorldV2`, sau khi guard v2 đã bật và ctx sẵn sàng; lưu hàm dispose trả về để gọi khi world/module dừng. Không import tĩnh c↔d. Khi không có c, shooter có thể gọi `startTransit` trực tiếp với CONTRACT ctx như đã ghi dưới đây.

| Port | Nguồn/giới hạn chính xác |
|---|---|
| `scene,camera,tier` | `gameCtx.scene/camera/tier`; QA có `__hp.scene/camera/tier`, không có `__hp.gameCtx`. |
| `nowMs()` | Online `Math.floor(gameCtx.net.weatherClock().now)` khi clock sẵn sàng; solo neo UTC một lần vào monotonic. Không dùng dayLength 1.440s legacy hoặc đồng hồ thời tiết thay GAME_DAY_S. |
| `player.pos/yaw` | Đọc `gameCtx.pState.pos/yaw`; QA đọc `__hp.pState`. |
| `player.setPose` | Adapter giữ pose provider qua `gamehooks.addPose`, main áp dụng tại `applyPose`; phải gỡ provider. Nó không cho phép vượt validator. |
| `player.setRiding` | Chưa có mode/driver/seat hợp lệ cho scheduled transit. Không gán mounted/ref/ride giả. Cần integration do owner server/ride phê duyệt và trace thật mới trước khi thay gate d. |
| `prompt.show/hide` | c/I1 quản lý một provider `gamehooks.addInteraction`; dùng `gameCtx.ui` và lifecycle hiện có. QA bridge dùng `ui.setPrompt` cùng provider thật. |
| `toast` | `gameCtx.ui.toast`; QA nhập `js/ui.js::toast`. |
| `map` | Có `registerLayer,setDestination`; d lấy `unregisterLayer` từ map2 hiện có khi ctx không inject named export đó. Không dựa vào giá trị registerLayer như một disposer. |
| `buy(kind,body)` | Cần authenticated I1 port POST `/v1/world/buy`; qFetch private trả `{ok,data,error,status}` phải normalize thành `{ok,code,balance,replay}`. Không có `net.qFetch/net.request` công khai. Solo phải dùng createSoloWorld và ví G20 chung. Hiện không gọi mua khi gate khóa. |
| `uiState()` | Optional I1 callback đọc thật `modal,dialogue,minigame,phoneOpen,mounted,sitting,riding`; d ẩn prompt/card khi một trường bật. Thiếu port không tạo quyền boarding. |
| `notify` | Optional thông báo lỗi asset có `{kind:'transit_asset_error',code}`. |
| camera/tracker | Camera có `gameCtx.camera` và hook thật `gamehooks.on('camera',(camera,mounted,dt)=>…)`, phát sau camera cơ sở ở main. I1 có thể giữ/gỡ hook theo lease và đọc sockets.seatCamera/cameraRide sau khi ride được cấp hợp lệ. Không tìm thấy public API ẩn tracker; `#minimap`/`#hud-map` chỉ được ẩn trong QA preview, không coi là host callback runtime. Cần optional I1 view port có restore; main/game-hud giữ read-only. Chưa gọi camera/tracker trong d vì riding gate fail. |

Ràng buộc purchase hiện có cũng cần giữ: chỉ success đầu tiên của đúng intent/occurrence, còn trong cùng dwell/dock và còn đủ điều kiện mới có thể bắt đầu một chuyến sau khi có quyền ride. Retry dùng key cũ để đối soát; replay/receipt cũ tuyệt đối không là pass. Sau latency qua departure hoặc sau cancel/dispose/disconnect phải ACK/hiển thị kết quả cũ, không lên service khác. Hiện scaffold luôn trả `allowBoarding:false`, kể cả success.

**Kiểm chứng**

New tests: 22/22 đạt, 0 skip/TODO. BASE chạy cùng sáu tệp test mới: 6 file failure với tên target module transit/transit_ui/transit_meshes hoặc shooter còn thiếu; không phải thiếu test file hay dependency. Upstream G15a/G5f đạt 34/34 cả trước và sau. Hai failure ở lần candidate đầu là test dùng sai tên socket G5f và tài nguyên test chưa dọn sau assertion đó; đã đọc lại builder, sửa sang `doors.boardPoint` thật và giữ log lỗi.

| Lệnh | Kết quả và bằng chứng |
|---|---|
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g15d_*.test.mjs` | Exit0, 22/22: `acceptance_tests.log`; cùng lệnh trên sparse BASE: exit1, 6 target-module failures, `acceptance_base.log`. Các lần trước: `tests_first.log`, `tests_second.log`, `tests_third.log`, `tests_final.log`. |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g15a_*.test.mjs tests/v2/g5f_*.test.mjs` | Exit0, 34/34 trước/sau: `upstream_base.log`, `upstream_final.log`. Không dùng test browser-launch fixture của G5f làm GPU proof. |
| `node tools/qa/g15d_shots.mjs --out /work/evidence/g15d` | Exit1: màn chọn xuất thân che ảnh và chặn nút phone. `shooter.log`, `shots_summary.json`, `browser_attempt_summary.json`, `game-shot.log`. Không mở helper CPU thứ hai. |
| `node tools/diag.mjs` | Exit1, `ERR_CONNECTION_REFUSED` tại 127.0.0.1:8177, `diag_base.log`; chưa hoàn tất stock diag. Lệnh này có thử launcher riêng trước lượt helper, không được tính là lượt GPU/CPU-world đạt. |
| `HPW_DEBUG_DIR=/work/evidence/g15d node tools/waterbfs.mjs` | Exit0, 5/5 tới được, không đổi terrain/deck: `water_base.log`, `water_final.log`, `water_debug.png`. Runtime d không thêm bề mặt đất. |
| `node /work/attach/G15d-in/checks.mjs inputs` / `requires /work/repo` / `provides /work/repo` | PASS; `inputs.log`, `requires_final.log` (28), `provides_final.log` (2). |
| `node tools/ci_brand_grep.mjs` | Exit1 kế thừa: `js/gfx/profile.js:4` token thiết bị, 1 hit/77 allowed/0 stale; `brand_base.log` và `brand_final.log` bằng byte. Không sửa file owner khác. |
| `node /work/attach/G15d-in/checks.mjs brand /work/repo base` | PASS, `brand_changed_final.log`; công cụ in git-show warning vì file mới không có trong base, rồi kiểm đúng nội dung mới. |
| `git diff --check` | PASS; kiểm lại staged/final trong `diff_check.log`. Allowlist/stat/status trong `allowlist.json`, `diff_stat.txt`, `git_status.txt`. |

Một helper Chromium156/SwiftShader đã vào game thật; `live_diag.json` ghi `__hp.diag()` =0 vấn đề, 74 xe/10 walker và mọi bộ đếm vi phạm traffic =0, 0 pageerror/console error/request hỏng trong phần đã quan sát. Đây là subset trong cùng phiên, không thay stock diag. Click prompt trả `riding_unavailable`; buy/pose/mode calls đều 0.

Bốn file đã chụp là `shots/01-s04-pc.png`, `02-s04-phone.png`, `03-onboard-preview-pc.png`, `04-onboard-preview-phone.png`. Đã mở ảnh kiểm bằng mắt: màn origin che canvas/UI, do đó cả bốn **không đạt ảnh chức năng**. Chưa có ảnh ferry nam, map bus/ferry và điều hướng flag-off. Không có flag-off navigation proof; test import không side effect chỉ là bằng chứng tĩnh riêng. Không ghi N/A cho mục này.

DOM đã đo strip 56px và nút 48px tại 960×540/390×844 nhưng không coi số đo dưới modal là đạt hiển thị. Shader/renderer vẫn chạy: cùng góc S04 PC baseline92→98 call, phone65→71; preview PC122→128, phone65→71. Delta cả bốn =6, gồm bus3+ferry3 (biển/mắt đã tính). Số thô ở `shots_summary.json`; chỉ chứng minh cấu trúc submit, không là ảnh đã nhìn thấy xe hay số hiệu năng.

Đã sửa shooter để bấm nút xác nhận origin thật và chờ modal đóng trước capture, không force-click/ẩn modal; thêm 2 test lỗi/thành công. Cũng sửa cleanup, render toggle preview vào UI còn hoạt động và phát hiện optional world_copy trước fetch để base thiếu copy không bị 404 giả. Mã sửa qua syntax/unit checks, **chưa chạy lại browser** do hạn mức ONE session. Cần lượt QA mới cho D4; không tuyên bố sửa này đã được xác minh bằng ảnh.

`profiles_structural.json`/`profile_probe.log` dùng builder thật và fixture Node; canvas/image giả chỉ cấp buffer, không rasterize hoặc chứng minh artwork. Cấu hình cố ý cho closed/open/far cùng hiện và boat near/far cùng hiện để kiểm trần; không là đường chạy hoặc physics thay thế.

| Profile | Bus pool | Calls bus/đò | Tris fixture | Owned geometry/instance bytes | Texture base / mip-estimate bytes | GFX §3a share call traffic+NPC+actors |
|---|---:|---:|---:|---:|---:|---:|
| T0 | 9 | 4/3 | 3.434 | 249.588 | 1.942.480 / 2.466.768 | Chưa có share |
| T1 | 9 | 4/3 | 3.434 | 249.588 | 1.942.480 / 2.466.768 | 27 |
| T2M | 17 | 4/3 | 6.102 | 412.380 | 1.942.480 / 2.466.768 | 39 |
| T2 | 17 | 4/3 | 6.230 | 423.132 | 1.942.480 / 2.466.768 | 75 |
| T3 | 17 | 4/3 | 6.230 | 423.132 | 1.942.480 / 2.466.768 | 97,5 |

Geometry gồm cả các source overlay G5f batch giữ nội bộ, không chỉ geometry gộp draw. Texture đếm atlas, shared eyes và palette một lần; có báo riêng ước lượng mip atlas. Không tính template/material cache upstream thành tài nguyên d sở hữu; đây không là đo resident GPU memory toàn game. Share là của tất cả traffic/NPC/actors, không riêng d. H1 còn phải đo trên thiết bị thật CPU/GPU/memory và kiểm visual tuyến/LOD/camera sau I1; không có tuyên bố 60fps.

Self-review đầy đủ từng Work/D1–D5, commands/evidence và giới hạn ở `/work/evidence/g15d/self_review.md`. Không push/deploy.

STATUS: PARTIAL: thiếu passenger authority hợp lệ; D4 ảnh và flag-off chưa đạt; stock diag và brand toàn repo chưa xanh.
