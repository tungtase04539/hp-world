# G4b — Bếp, suất ăn và HUD (2026-11-06)

G4b đã hoàn thành implementation và lượt polish chức năng bên dưới: 25 focused tests đạt, 66 ảnh kiểm tra cuối, đủ hợp đồng và ngân sách. Lượt gốc đạt B1–B4 (24 tests, 60 ảnh). So sánh server B5 thất bại duy nhất vì nhiễu thời gian p99 `safety_filter`: 1.097 so với 1.290 ms, cùng assertion và test/filter/corpus giống byte BASE. Đây là host-noise, không phải hồi quy G4b; kết luận hiện tại là GO-with-inherited-flake. Giữ nguyên kết quả comparator FAIL và ngưỡng 1 ms trong lịch sử.

Các mục trước “Ghi chú rà soát” dưới đây ghi lại lượt implementation gốc; BASE, nghiệm thu và phạm vi lượt polish nằm ở phần cuối.

- Dispatch BASE / SHA đã kiểm tra: `ca3fef6f361f64108037d44383f09aa2b4a16306`. Đây là root snapshot của hộp; không có ref `noibo`, không có remote và không đổi ref.
- Primer: `/work/attach/primer/PROJECT_PRIMER.md`, nguồn tham chiếu `65db57b33b75530bcdcc99b025c5d8d422e62c26`. Task thắng các khác biệt với primer. Các facts `9ada07ae431a` được kiểm lại bằng checker trên dispatch BASE.
- Đầu vào `/work/attach/G4b-in`: `verify_attach.mjs` đạt 82 hash. Evidence tại `/work/evidence/g4b/`; `entry.json`, `inspected-sources.json` và `unchanged-boundaries.json` ghi SHA/hash và mốc bắt đầu.
- Không sửa tệp có sẵn ngoài phần nối cuối KNOWLEDGE.md được cho phép; không cài gói, tải mạng, dùng tác tử con, đổi asset store, push hay deploy.

11 REQUIRES đạt trên cây và trên dispatch BASE; 4 Provides có đúng tên export (`contracts-requires.log`, `contracts-final.log`). D2 G16a có đủ 30 tham chiếu món dùng 27 symbol, kể cả các glyph dùng chung. G4b không import G4a, G2, G14 hay world trong mã production; kit được tiêm qua port.

17 tệp mới: sáu module `js/jobs4/food/{presentation,servings,kitchen_line,stages,camera,hud}.js`, `css/v2/food.css`, `content/v2/jobs_food_look.json`, `assets/v2/food/food-glyphs.svg`, generator, stage/shooter QA, bốn tệp `tests/v2/g4b_*.test.mjs` và báo cáo này. Đã nối đúng một mục G4b tại EOF của KNOWLEDGE.md.

| Nhóm | Đường dẫn thay đổi |
| --- | --- |
| API và hình học | `js/jobs4/food/presentation.js`, `js/jobs4/food/servings.js`, `js/jobs4/food/kitchen_line.js`, `js/jobs4/food/stages.js`, `js/jobs4/food/camera.js`, `js/jobs4/food/hud.js` |
| Dữ liệu và CSS | `content/v2/jobs_food_look.json`, `assets/v2/food/food-glyphs.svg`, `css/v2/food.css` |
| Công cụ cô lập | `tools/v2/gen_g4_look.mjs`, `tools/qa/g4b_stage.html`, `tools/qa/g4b_shots.mjs` |
| Kiểm thử | `tests/v2/g4b_data.test.mjs`, `tests/v2/g4b_geometry.test.mjs`, `tests/v2/g4b_hud.test.mjs`, `tests/v2/g4b_isolation.test.mjs` |
| Ghi chép | `docs/G4b_REPORT.md`; đúng một mục nối cuối `KNOWLEDGE.md` |


Generator lấy D5 kitchen/minigames/budgets, map 30 ID canonical, D1 counter excerpt, các anchor và lớp vật liệu D3. Hash từng nguồn nằm trong `jobs_food_look.json.source`. `source-manifest.json` còn ghi hash primer, CONTRACT, APPROACH, trích D1/D5, map/defaults và các module upstream đã đọc. Output JSON SHA256 `7d41e1f314f44c1c065d3492c67c62f63a3202c0fe2d8e2c173af824358ea211`; SVG `2fdbf892c7970b47117188fb64976cf53fea75802ae03a2002ee5bd329dcd084`. Sprite D2 bất biến `9eae7386ba0614dbdb0a058a83cecf451ff605cd5b67cd525f8419107b65ea59`. Chỉ ghép 10 glyph riêu/lửa/giọt/ánh sáng được cung cấp, giữ nguyên thân vector và tiền tố `fd-`; không chép sprite món. Hai lần `--check` đã giữ byte/hash, không ghi tệp. Tham chiếu màu gỗ của D5 được giải sang hex D3; danh mục `vessels` ở trạm ra món được chuẩn hóa thành hai tham chiếu vessel hiện có. Minigame trà đá không liệt kê camera.stations; lấy hai trạm `rot_tra/pha_tra` từ kitchen.json có cùng job, không tạo ID mới. Preset camera lấy từ JSON: thường 40°/−55°, trà đá 52°/−14°, nồi riêu dùng ghi chú −62°.

Mỗi suất có một mesh màu đỉnh, một geometry và một material matte theo D3; các phần tạm được giải phóng khi gộp. Bốn look là `tam_duoc/on/kheo/rat_kheo` ở mọi profile. Các trạng thái nấu cập nhật buffer đang sở hữu; phần ăn thừa giữ mức nước 20% và đũa. Màu/lớp bóng dùng màu đỉnh để giữ một batch matte; không thêm material nước hay pass. Riêu có năm raster tự vẽ 256 px (128 ở T1/T0), cross-fade trong cùng surface shader, bốn mảng riêu từ T2M trở lên. Phin chỉ có cut-away HTML/CSS. Hơi nóng là một batch điểm có giới hạn, không có texture; giảm chuyển động giữ tối đa tám điểm tĩnh và cắt camera.

Bếp là module D5 cục bộ 4,8 × 0,7 × 0,85 m, năm đoạn, vùng trước bếp sâu 1,2 m. Dressing không tạo shell, collider hoặc placement trong world. Camera lấy góc/padding D5, tính cả cạnh gần của mặt bàn; frustum lệch tâm đưa mặt làm việc vào T-WORK trong render hiện có. Disposer khôi phục pose/projection/view của camera host.

HUD dùng state/intent/clock revision 2. Snapshot thay thế hoàn toàn; gauge/control lạ bị bỏ. Kit MiniGameFrame tự tạo đúng một QualityMeter và ShiftTimer; G4b cập nhật cặp này bằng `value` và `remainingMs`, không tạo kit phụ. Callback `onAction` chỉ phát intent; bridge do host gắn đúng trên root. Presentation không thêm keyboard handler. Pointer cancel, blur, đổi cue và dispose kết thúc hold; hỗ trợ chạm để giữ, tay trái, focus và CSS nạp lười có lease.

Port revision 2 được pin trong `g4b_hud.test.mjs`: `quality` là số hoặc null, `remainingMs` là mili giây hoặc null; không giữ giá trị cũ khi snapshot mới bỏ trường. Gauge `{id,kind,value,min,max,target?,word}` và control `{id,kind,label,enabled}` chỉ nhận ID/kind của D5. Input nút là `{kind:'btn',cueId,orderId,stationId,value:'R1'}`; mặt bếp là `kind:'work', value:{phase:'start'|'move'|'end'|'cancel',x,y}` với tọa độ chuẩn hóa 0–1. Tab thường mang stationId làm value; bốn tab phin cùng trạm pha_phin mang index 0–3, snapshot chọn qua `detail.pha_phin.activePhin`. `detail[stationId]` nhận state/ramp/progress và hai tiến độ sides cho nướng. Không timestamp/score trong intent. Mount tạo timestamp bằng clock đã tiêm.

Giới hạn suất sống T3/T2/T2M/T1/T0 là 5/4/3/2/1, là lựa chọn trình bày, không đổi luật game. Mọi cấp phát được kiểm theo delta D5 và tổng ROOM_BUDGETS ở index 3/2/2/1/0. Phần static + food không được vượt mục tiêu 75% của D3; actor usage còn được cộng vào tổng. Host có thể truyền số đo base/actor qua `scene.userData.foodRoomBudget`; nếu không, renderer frame hiện có được xem bảo thủ là static. Không nới ngân sách.

Các bằng chứng hiện có:

| Mục | Kết quả / evidence |
| --- | --- |
| Đỏ trên BASE, trước implementation | Bốn tệp đều lỗi đúng module G4b còn thiếu; `red-base.log`: generator, servings, presentation (hai tệp). Không dùng lỗi thiếu tệp test. |
| Đỏ với toàn bộ test cuối | `red-late-base.log`, `red-late-verdict.json`, `red-final-base-manifest.json`: phủ đúng bốn test hiện tại lên 21 tệp BASE cần thiết; bốn ERR_MODULE_NOT_FOUND chỉ vào target G4b. Snapshot 4,7 MB đã xóa. |
| Focused cuối | `focused-final.log`: 24/24 đạt, 0 lỗi/skip; gồm raycast chống kệ che món ở cả ba viewport. |
| Trình duyệt | `browser-verified.log`: exit 0; `browser.json`: 60 captures, 0 JS/console/request lỗi. Helper `helper/g4b/summary.json` pass=true, đã đóng Chromium. |
| V2 BASE → cuối | 645 → 669 test; 633 → 657 đạt; cùng 3 lỗi, 9 skip, exit 1. `base-v2.log`, `final-v2.log`, `v2-comparison.json`: đúng 24 test G4b mới đều đạt, không mất test, không lỗi mới/đổi assertion. |
| Server BASE → cuối (lượt gốc) | Cùng 1515 test: 1497 đạt, 2 lỗi, 16 skip, exit 1. Không thêm/mất tên test hoặc đổi pass/skip; `base-server.log`, `final-server.log`, `suite-comparison.json`. `/probe` khớp hệt; chi tiết p99 đổi 1.097 → 1.290 ms. B5 comparator FAIL chỉ do nhiễu thời gian này, không phải hồi quy G4b. |
| Generator | `generator-final-1.log`, `generator-final-2.log`, exit 0, byte/hash/mtime giữ nguyên. |
| Hợp đồng | `contracts-final.log`: 11 REQUIRES@dispatch-base + 4 Provides@tree, exit 0. |
| Scope / changed-file brand | `scope-final.log`, `changed-final.log`, `changed-scan.json`: đủ 18 đường dẫn allowlist; không brand/emoji/SVG text/script/image ngoài/symlink. |
| Brand toàn repo | `brand-final.log` và `base-brand.log` cùng 1 hit `js/gfx/profile.js:4`, 77 allow, 0 stale; checker và nguồn đều không đổi. Không sửa upstream. |
| Ref noibo | `noibo-name-status.log`: exit 128 vì ref không tồn tại; dùng dispatch BASE cho diff tương đương. |

Ba lỗi V2 BASE: `G3c stage rectangles: portrait gauges, four bracket labels, predictor and controls never overlap` với `portrait-controls corner-1 clipped outside stage`; hai `migration 220: public/game, twice, prefix isolation, origins, constraints, cascade and RLS` cùng dư năm bảng v2. Ba tên và toàn bộ chi tiết assertion cuối đều khớp BASE; chỉ thời lượng test bị loại khỏi phép so sánh.

Hai lỗi server BASE: `/probe answers PING, closes on anything else, enforces the per-socket limits` (`ops_netprobe.test.js:62`, `1 !== 0`) và `speed: < 1 ms per message (p99), deterministic` (`safety_filter.test.js:42`, p99 1.097 ms). Lỗi `/probe` cuối khớp toàn bộ chi tiết BASE. Test p99 vẫn lỗi tại cùng assertion dòng 42, nhưng giá trị cuối 1.290 ms khác 1.097 ms nên comparator giữ FAIL, không bỏ qua số đo. `suite-comparison.log` exit 1 chỉ vì changedFailureDetails của test này; newFailures/new names/missing/statusRegressions đều rỗng.

Một helper boot G4b duy nhất, Chromium 156, CDP reuse cùng phiên qua ba vòng sửa ảnh; không mở phiên G4b thứ hai. Các full suite bắt buộc có test G9 dùng Chromium riêng do suite sở hữu, chạy tuần tự ngoài phiên G4b; không có hai Chrome chạy cùng lúc. Có 20 trang contact sheet (12 suất/trang/profile, đủ 120 tổ hợp T3 và 120 tổ hợp T1), bếp, năm mặt riêu, sáu phin, FRY/GRILL; sáu job ở 1280×720/390×844/844×390, các bản greyscale/reduced/left/T0, T2/T2M và night. Browser stage tiêm kit G14 thật; Node dùng double cùng render/update port. `shots/*.png` đi cùng JSON chứa bounding boxes, góc work/serving chiếu lên màn hình, ray visibility, contrast và intents. Minimum contrast quan sát 13,30:1. Các lần review bị từ chối và ảnh trước sửa còn trong `browser-failed-*.json`, `visual-review-*.json`, `qa-initial/`.

QA phát hiện và sửa kệ bày che món trên mặt 0,85 m; raycast test giữ hồi quy. Nền HUD đêm được đổi sang glass-solid trong CSS riêng để chữ đọc được. Riêu đang nấu không phủ thêm bát ăn lên mặt nồi trong sample. `visual-review.md` ghi tập ảnh đã xem. Cleanup 12 vòng trả renderer về baseline geometries=0/textures=1/programs=0; texture fallback của engine giữ nguyên ở trước/sau.

Gallery 120 suất độc lập chỉ là bằng chứng hình ảnh. Workload sống đo riêng 16 trạm × hai kịch bản (geometry nặng nhất, món nóng nặng nhất) × năm profile, bật đủ hơi nóng; frustum culling tắt để đếm bảo thủ. Mức cực đại:

| Profile | Suất sống tối đa | Calls | Triangles | Texture bytes | Particles | Delta D5 calls/tris | ROOM total calls/tris |
| --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| T3 | 5 | 10 | 7862 | 1310720 | 40 | 22 / 12000 | 90 / 50000 |
| T2 | 4 | 9 | 6620 | 1310720 | 24 | 18 / 9000 | 70 / 35000 |
| T2M | 3 | 8 | 5114 | 1310720 | 12 | 14 / 6500 | 70 / 35000 |
| T1 | 2 | 7 | 2728 | 327680 | 4 | 12 / 5000 | 55 / 20000 |
| T0 | 1 | 5 | 1378 | 327680 | 0 | 8 / 3000 | 40 / 12000 |

Mỗi sample còn kiểm base giả lập bảo thủ + toàn bộ actor reserve của D3, không tuyên bố đã đo phòng production. Không thêm light/pass; T0 không particles/overlay/wire meshes, props gộp theo lớp. T2M dùng ROOM index 2 với delta riêng chặt hơn. Đoán renderer không dùng thay profile: actual `__hp.tier=0`, GPU SwiftShader/Subzero; profile override ghi riêng trong mọi sample. Weather clear/time 21 được pin trong stage, không đổi weather/world. Thời gian/FPS SwiftShader không phải chứng nhận H1 GPU.

Kết quả đối chiếu đầy đủ theo tên và chi tiết nằm trong `suite-comparison.json`/`.log`: V2 PASS; server FAIL do số đo p99 đổi. Control riêng `cd server && node --test --test-concurrency=1 test/safety_filter.test.js` cho 7 đạt/1 lỗi, p99 1.235 ms (`safety-control.log`). `safety-source-identity.json` chứng minh 22 tệp test/helper/filter/corpus liên quan giữ nguyên byte so với BASE. Control giải thích giới hạn phép đo; không thay thế nghiệm thu full suite và không biến B5 thành PASS. Không nới ngưỡng 1 ms hoặc sửa S3 ngoài allowlist. Full server cuối mất 4155 s, không đủ thời gian chạy lại đủ bộ trong phần còn lại của trần 240 phút; mọi kết quả gốc được giữ lại.

Checkpoint `3ba7155fac5061dda3456d807b22de38a2787827` lúc 04:25 UTC, trước mốc 130 phút (04:46). Mã/test đã xác minh giữ nguyên sau checkpoint (`verified-code-sha256.json`); commit cuối chỉ chốt báo cáo và mục KNOWLEDGE được nối. `self_review.md` ghi B1–B5, lệnh, evidence và FAIL chưa đóng. Evidence dưới trần 50 MiB; không có video hay trace toàn frame.

I1/G4f: tạo presentation sau cờ v2 trong host, nạp look JSON bằng host rồi tiêm look/scene/camera/renderer/clock và kit G14; gọi setState với snapshot revision 2, setStation(stationId, anchor), setOrders và update trong vòng lặp host. Nối callback duy nhất `intent => root.dispatchEvent(new CustomEvent('food-action',{detail:intent}))`. Mount sở hữu listener và chuyển phím/intent thành event có thời gian từ clock/cue. I1 truyền anchor D3 (tọa độ tâm work surface, yaw radian), số đo phòng/actor qua scene.userData.foodRoomBudget={base:{calls,triangles},actors:{calls,triangles}} trước factory và lifecycle dispose. Các pair c/d/e chuyển detail theo station ID của chính job và tiêu thụ intent unchanged; không cần import G4a trong G4b. Không cần sửa tệp ngoài allowlist để hoàn thành phần presentation cô lập này. diag/waterbfs và game world boot: N/A theo task; isolation test và 170 hash upstream bất biến trong `unchanged-final.json` chứng minh không đổi world/render entrypoint. Không thêm số quyết định chủ dự án. Handoff B5 cho owner S3/CI: xác minh lại phép đo ở `server/test/safety_filter.test.js:42` và `js/shared/textfilter.js` trên host ổn định rồi chạy lại full server với BASE được ghim; giữ nguyên ngưỡng, đối chiếu đủ tên và failure body. Không có hunk sửa upstream nào được áp dụng. Các câu hỏi chức năng G4b không có blocker mới; mapping trà, generic vessels, cách batch matte và trần suất sống là lựa chọn triển khai đã ghi ở trên. Các owner khác giữ quyền world placement/authority/thu nhập/Sổ; G4b chỉ bàn giao presentation.

Kết luận lịch sử của lượt gốc: PARTIAL vì comparator B5 chưa khớp giá trị p99 (BASE 1.097 ms, cuối 1.290 ms); B1–B4 đạt. Phân loại lại nhiễu thừa hưởng trong lượt rà soát/polish này, không sửa log gốc hoặc biến comparator thành PASS.

## Ghi chú rà soát (06/11)
- Lỗi server `safety_filter` p99 (1,097 ms nền / 1,290 ms nhánh) là nhiễu thời gian thừa hưởng: test, bộ lọc và kho mẫu giống hệt nền, không do G4b. Kiểm lại khi máy rảnh.
- Đã chỉnh thẻ chất lượng (thẻ kem bo 12 px, thanh ngang), căn hàng đồng hồ dọc, dấu bước đang chạy ở tab điện thoại. Bày trí trạm phin được hoàn thành ở lượt polish dưới đây; các nhãn và vật liệu ngoài phạm vi lượt này giữ nguyên.

## Polish sau rà soát chức năng (2026-11-06)

BASE của lượt này: `25af99502e0bf7b961ec5a87054ccf7863735b4b` (bản `noibo` đã có G4b). Hai precondition đạt: export `createFoodPresentation` và `tools/qa/g4b_shots.mjs` có sẵn. Chỉ sửa bốn tệp trong `js/jobs4/food/`, CSS food, hai test G4b, hai công cụ QA G4b và báo cáo này; không sửa KNOWLEDGE/CLAUDE, dữ liệu sinh, kit, server hoặc entrypoint.

Thẻ “Ước tính” dùng chiều cao nội dung và grid rõ hàng, làm phẳng các wrapper heading/body của kit. PC giữ gauge ngang 8 px có fill; khổ điện thoại dùng chữ + hình trạng thái, ẩn gauge để không cắt thanh hoặc ép chữ dài. Ô chất lượng trong snapshot được pin lại có chủ đích: PC dự trữ 44 px thay vì 64 px; portrait chuyển y=54 → 56, tách đồng hồ bằng 8 px. Không đổi T-WORK hay vị trí nút. Hàng gauge portrait có chung các hàng chữ/thanh/biểu tượng; lửa nằm trọn trong panel.

| Ảnh cuối / số đo CSS px | BASE | Sau polish |
| --- | --- | --- |
| `hud-ca_phe-pc`, thẻ Ước tính `(x,y,w,h)` | `(1080,76,176,64)` | `(1080,76,176,39)`; gauge ngang, không có cột dọc |
| `hud-phu_bep-port`, thẻ Ước tính | `(266,54,112,44)` | `(266,56,112,40)`; đồng hồ kết thúc tại y=48, khoảng hở 8 px |
| `hud-phu_bep-port`, bốn thanh gauge | — | Cùng y=179; chữ cùng y=161, biểu tượng không bị cắt |

Trạm phin có khay thao tác dày 8 mm trong footprint 1.2 × 0.5 m, đáy khay đúng `surfaceH=0.95`; mặt trên nâng 8 mm để không đồng phẳng với counter của host. Dressing truyền độ nâng cho serving, giữ khoảng trống trung tâm. Chín đạo cụ có đáy, thành trong và vành đầy đủ, thêm vòi/quai ấm, nắp lon và khay đá. Nắp đặt trên thân, tránh hai mặt đồng phẳng nhấp nháy. Ly dưới phin trung tâm kín đủ vòng; đĩa phin tì lên vành ly, đáy ly ở mặt khay. Cut-away phin vẫn ở HUD. Giữ hai batch dressing, một batch mỗi serving, không thêm texture/light/pass hoặc room shell/collider. Test raycast xác nhận đáy khay chạm counter và đáy chín đạo cụ tiếp xúc mặt khay ở mọi profile và anchor xoay/tịnh tiến; kiểm thêm bốn phía thành ly và điểm tựa đĩa phin.

Lệnh nghiệm thu và kết quả:

- `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g4b_*.test.mjs`: BASE 24/24; cuối 25/25, 0 lỗi/skip (`tests-base.log`, `tests-final.log`). Bao gồm snapshot, input/lifecycle/isolation, generator, camera, ROOM_BUDGETS và delta D5.
- `node tools/qa/g4b_shots.mjs --out /work/evidence/g4b-polish/verified`: exit 0, 66 captures, 36 HUD layouts đạt, 0 page/console/HTTP/request lỗi; helper pass, cleanup về baseline. Gồm 1280×720, 390×844, 844×390, trái tay, reduced motion, T0–T3/T2M, night và chữ dài “Tạm được”/“Rất khéo”. Shooter lưu JSON trước assertion, đo thêm con của thẻ chất lượng và baseline/biểu tượng của từng gauge. `verified/shots/*.json` là bounding boxes mới, `layout-summary.json` tổng hợp kết quả và khoảng hở.
- Workload 16 trạm × hai kịch bản × năm profile đạt delta D5 và ROOM + actor reserve. Calls/tris cực đại T3 `10/8090`, T2 `9/6848`, T2M `8/5114`, T1 `7/2728`, T0 `5/1378`; không nới budget. Chromium 156/SwiftShader, tier thực 0: chỉ xác nhận chức năng/hình học, không kết luận hiệu năng GPU.
- `git diff --check` và scope allowlist đạt; source hash/phạm vi cuối lưu tại `scope.json`. Test `safety_filter` và `js/shared/textfilter.js` giống byte BASE lượt này (`safety-source-identity.json`). Không chạy lại full V2/server; các số full-suite và phép đối chiếu 22 tệp ở trên thuộc lượt gốc.

Evidence mới ở `/work/evidence/g4b-polish/`: `base/` 60 ảnh trước sửa; `final/` và `review-2/` giữ các ảnh review trung gian; `verified/` là 66 ảnh cuối và dữ liệu workloads/cleanup. Các lượt chạy tuần tự, mỗi lượt chỉ một Chromium và đã đóng. Đã xem ảnh PC/portrait phin, portrait phụ bếp và thẻ chất lượng dài; review trung gian phát hiện khe hở dưới phin/nắp đồng phẳng, đã sửa và chụp lại. Khay được đặt trên counter thay vì đồng phẳng với counter để giữ tiếp xúc đúng khi host tích hợp. Log test review thất bại được giữ trong `tests-review-2.log` (fixture đo nhầm màu thìa là đáy phin, đã giới hạn phép đo vào đĩa phin).

B5 server comparison failed only on `safety_filter` p99 timing noise: BASE **1.097 ms**, candidate **1.290 ms**, cùng assertion `server/test/safety_filter.test.js:42`, test/filter bytes identical to base. `/probe` và các lỗi V2 vốn có khớp BASE, không có tên test hoặc status regression mới. Phân loại: **host-noise, không phải G4b regression**; giữ ngưỡng và lịch sử FAIL, giao phép đo host ổn định cho S3/CI.

STATUS: GO-with-inherited-flake — polish G4b đạt; B5 chỉ khác số đo p99 safety_filter do nhiễu host thừa hưởng, không phải hồi quy G4b.
