# NQTT3 — ảnh lớp 20/11

## Cập nhật NQTT3F — 17/11/2026

Vòng sửa B đã xử lý đủ năm finding. Chi tiết hiện hành và log nằm trong [NQTT3F_REPORT.md](NQTT3F_REPORT.md); phần hồ sơ bên dưới giữ nguyên kết quả của lần giao NQTT3 trước sửa để đối chiếu.

- Base hiện hành: `b249d32f9a39ce084eb869e27f59741d93951887`; nhánh `mac/NQTT3F`. Merge NQTT3: `3e4e54c90`; commit sửa mã: `589fc96c9fc4d8b9999148ee3bfb2c74885125de`.
- Đã áp dụng ngoại lệ đúng một dòng bật classphoto riêng cho bootTestServer trong route_census. Default runtime vẫn false, positive control vẫn yêu cầu thành công. Bảy file census pass **84/84**, không skip.
- Bảng đồng ý ẩn trong countdown; thanh đáy **366×66 CSS px** trên phone **390×844 DPR3** giữ nút Hủy/Rời ảnh 48 px. Camera chụp gần hơn **5,2 m**, nhìn cao **1,3 m**, nhóm lớn hơn khoảng 35%; giữ 12 slot, NPC theo TIER và target **1600×900**.
- Chụp lại 10:00/21:00 bằng daynight/tone mapping thật; luma phần cảnh đêm/ngày = **0,3753**. Khung thêm accent hổ phách và hai hình thoi theo token Phố Cảng.
- Gói ảnh mới: `/Users/macstudio/hp-world-work/jobs-out/NQTT3F/owner/index.html`; bốn ảnh `anh_lop_ngay.png`, `anh_lop_dem.png`, `anh_lop_dt.png`, `dem_nguoc_dt.jpg` cũng đã cập nhật byte-identical vào jobs-out/NQTT3/owner và E. Chromium Metal T3 qua gpulock; consent keep=[2], người đứng gần chưa tham gia không xuất hiện trong ảnh.
- Client + regression mới + stage + API: **33/33** mỗi chế độ plain/preload. Toàn tests/nq: **724 pass, 10 skip, 0 fail** mỗi chế độ. Regression camera đỏ trên mã NQTT3 trước sửa và trên base ghim.
- `TEST_SELECT pass=6829 fail=43 files=606 ms=4812830 skip=26`; 20 file lỗi đều tái hiện trên base ghim, không có lỗi mới. `SELECTOR_FULL_SKIPPED`: chỉ chạy hợp từng file, không chạy full suite.
- Không push/deploy/release, cài dependency hoặc đổi mapdata/Activities/chess/fishing-kite. Chi tiết base/env và giới hạn Docker nằm trong báo cáo vòng sửa.

## Hồ sơ NQTT3 trước vòng sửa

Các số liệu, commit, cổng chưa đạt và kết luận trong phần này là lịch sử của NQTT3; ngoại lệ census đã được cấp và xử lý trong NQTT3F ở trên.

- Nhánh: `mac/NQTT3`. Base ghim: `5e0a5302f2735328ba269df72c8c4bc7554b2af2`; không dùng ref noibo cục bộ.
- Mã nguồn đã commit: `9c7563a95`, `ffaa767fa`, `b38d7cc443962ebbd8e56537b13dbb79caf8c348`, `a25ceca51`, `597964101c5546c61b93757d4e4f1545770e645f`, `18402c433`. Báo cáo được commit riêng sau các cổng.
- Kết quả: tính năng và gói ảnh chủ đã hoàn tất; 31 kiểm thử mới xanh ở cả plain và preload. Route census còn lỗi mới do harness không bật cờ classphoto mặc định tắt theo R7.
- Không push, deploy, release, sửa production, cài dependency, đổi ASSETS_SHA hoặc dùng child agent.

## Phần đã làm

Server có `GET/POST /v1/nq/classphoto`, bearer → keyed limiter → gateActor, vị trí/kênh từ session server, tối đa 500 phiên và 12 người/phiên. Cửa sổ tham gia 20 giây, đếm ngược 5 giây, quét lười và TTL; start/join/leave/shoot/kick có schema chặt. Kiểm block hai chiều khi tham gia và khi chụp tự động/thủ công; người vào sau bị loại. Những thay đổi bất đồng bộ được tuần tự hóa để hai join không vượt kiểm block.

Client có bảng đồng ý riêng, chọn vẫy tay/vỗ tay, số người và aria-live đếm ngược. E chỉ mở bảng tại vị trí lệch khỏi prompt ảnh cũ; nút Vào ảnh mới tham gia. Mọi hình chụp chỉ có người đã đồng ý trừ người bị chặn; thẻ tên bị ẩn. NPC thủ tục chỉ tồn tại trong giai đoạn chụp, trần T0/T1/T2–3 là 4/8/11 và không vượt 12 trừ số người.

`remote_avatars.stage(spec|null)` giữ nguyên tập hidden/block, ẩn người ngoài keep và toàn bộ nhãn/vòng sáng, đặt vị trí/yaw/emote, khôi phục khi kết thúc; không thêm draw call so với trước staging. Own rig chỉ đổi visual trong hook frame và hoàn nguyên ở rendered; pState/vị trí mạng giữ nguyên. Dáng bắt đầu ở giây 1, chờ ít nhất 0,79 giây trước khi chụp. Lock được kiểm lại cả sau frame để nghi lễ vừa bắt đầu không lọt ảnh. Nếu một photo mode khác chen vào giữa frame/rendered, rig và staging được trả lại ngay, giữ nguyên mode của bên kia và không tạo ảnh.

R10 (phương án đầu): ảnh từ render target cố định **1600×900**, camera **16:9 riêng**, không phụ thuộc viewport. Render cảnh vào target tuyến tính, dùng **FinalPass đã được phát hành của js/post.js** để giữ tone mapping/sRGB, đọc target RGBA rồi lật hàng pixel sang canvas. Target, quad và material được giải phóng; target trước đó được khôi phục trong finally. Font Be Vietnam Pro được load trước khung UiText; PNG chỉ qua Blob → preview → download. Camera xem trước theo aspect màn hình; không đổi kích thước renderer. Poll theo khoảng cách, backoff 10 phút khi server tắt; sync tắt/offline chạy SOLO. Không dùng lease photo4 vì release 2 mặc định không bật v2.

## Công tắc phát hành và image

Áp dụng phương án đầu R7: `NQ_CLASSPHOTO_ENABLED=false` trong code và env mẫu. Runbook O7 tại `docs/multiplayer/MAC_SERVER.md` có bốn dòng bật rõ ràng cho board/look/flowers/classphoto, lệnh smoke với bốn `--env` và GET enabled:true; chỉ thực hiện khi chủ nói “phát hành”. Hook smoke loopback dùng tài khoản thử nằm tại E/check-nq.mjs; chưa chạy trên image.

R1: Dockerfile COPY và dockerignore whitelist `js/nq/site.js` theo đúng dòng yêu cầu. Kiểm thử image-import walk xanh; kiểm tra listMigrations không trùng version xanh. `srvmac image-check` đã thử nhưng Docker daemon/OrbStack socket không có trên Mac này; không khởi động daemon hoặc tải image. Xem `image-check.log`.

## Kiểm thử mới và BASE red

| Bộ | Plain | Với register | Nội dung chính |
|---|---:|---:|---|
| Server nq_classphoto | 11/11 | 11/11 | auth/off/schema, vị trí/kênh, 12 người, race/block/kick, shoot/TTL, limiter, phản hồi không account/name, Docker/migration |
| Remote staging | 3/3 | 3/3 | consent trừ block, placement/yaw/pose, tags/rings/rigs, khôi phục, draw calls |
| Client classphoto | 17/17 | 17/17 | slot/camera, UiText, privacy/network, one download/event, lock/offline, polling, dispose |
| Tổng | **31/31** | **31/31** | 0 fail, 0 skip |

Lệnh chính plain: `node --test server/test/nq_classphoto.test.js tests/net/nqtt3_stage.test.mjs tests/nq/nqtt3_classphoto.test.mjs`; lặp lại với `--import ./tests/net/register.mjs`. Hai log: `new-tests-release.log`, `new-tests-release-register.log`. Test mới trong tests/nq tự import register ở statement đầu và chỉ import module repo động sau đó. Rà soát cuối đã sửa aria-live để mỗi số 5→1 chỉ được ghi một lần, có assertion theo dõi DOM mutation trong cả ba nhánh SOLO. R10 có assertion ảnh từ client 390×844 vẫn 1600×900, camera chụp 16:9, không dùng drawImage màn hình, lật hàng pixel, giải phóng hai target và khôi phục renderer. Đã chạy lại đủ 31/31 ở hai chế độ sau bản FinalPass cuối.

Đã chép đúng ba file test mới vào detached worktree E/base tại BASE ghim rồi chạy: 15 thất bại (11 API chưa có/404, 3 stage chưa có, 1 file client thiếu module). Log bắt buộc `base-red.log` chứa red ban đầu và red bản giao; `base-red-delivery.log` là red riêng của bản giao; `base-red-release.log` là red đầy đủ của ba file test sau bản FinalPass cuối, cũng được nối vào base-red.log. Đây là hồi quy fails-on-base, không chỉ kiểm cú pháp.

## Hồi quy đối chiếu BASE

| Cổng | Kết quả bản giao | Đối chiếu / bằng chứng |
|---|---|---|
| tests/nq/*.test.mjs plain | 707 pass, 10 skip, 0 fail / 717 | nq-plain-finalpass.log |
| tests/nq/*.test.mjs + register | 707 pass, 10 skip, 0 fail / 717 | nq-register-finalpass.log |
| tests/nq*.test.mjs | 24/24 | nq-root.log |
| Remote avatars/net, 32 file + register | 166/166 | net-register-delivery.log |
| Remote avatars/net plain | 104 pass, 12 fail / 116 | 12 file cũ đều thiếu three nếu không loader, giống BASE; base-net-plain.log |
| Các test được git grep photo4 chọn + register | 153/153, file cũ không sửa | photo4-register.log |
| Photo4 plain | 91 pass, 2 fail / 93 | nx26_photo_host và nx33_photo_prepare thiếu three giống BASE; base-photo4-plain.log |
| Server API + look + core + ops_static + srvmac + nqnamenet | 82 pass, 2 skip, 0 fail / 84 | server-final.log |
| Server gồm nx102/nx170 và R17 | 100 pass, 6 fail, 2 skip / 108 | server-delivery-regression.log; census BASE 24/24 |
| check_i18n_content --ci | PASS | 411 file, 167 finding nền đã biết; i18n-content.log |
| check_i18n_js --ci | PASS | ratchet.pass=true, 0 finding mới; i18n-js-release-ci.json |
| TXP1 releaseText/checkContent của 4 module | PASS, errors=[] | assertion trong client test; đăng ký JSON tại module |
| ci_brand_grep | PASS | 0 hit, 0 stale; brand-release.log |
| waterbfs | PASS | waterbfs.log, đầu ra cuối trong E/water |
| planBuild default + phocang | PASS, cả hai errors=[] | plan-build-current.json tại 18402c433 |
| diag trên Metal T3 | 0 lỗi invariant; 7 console 404 | giống BASE: thiếu asset local; diag-local.log, base-diag.log, base-diag-missing.json |
| srvmac image-check | base/env: Docker daemon không có | image-check.log; static image-import walk xanh |
| test_select từng file | 6818 pass, 48 fail, 26 skip/todo; 602 file; exit 1 | xem phần tiếp theo |

Node 24 không nhận nguyên dạng `node --test tests/nq/` (ERR_UNSUPPORTED_DIR_IMPORT) ở cả bản giao và BASE, plain lẫn preload. Đã lưu các log và chạy mở rộng file như bảng trên. Các fail thiếu three ở những test cũ khi plain được giữ nguyên; cùng file đều xanh với register.

## TEST_SELECT

SELECTOR_FULL_SKIPPED: selector gốc quyết định FULL do `server/test/fixtures/nx102/adapters.json` được 92 test dùng (>40). Theo quy tắc 13/11 và lệnh “never the full suite”, không chạy toàn bộ 1921 file. Dùng chính graph/reach/name selection export của selector để hợp theo từng file thay đổi, cộng bộ hồi quy bắt buộc; không sửa selector. `selector-union.mjs`, `selector-per-file-final.json`, `selector-related-tests-final.txt` lưu cách chọn 560 file; selector bổ sung reader thành 602.

Lệnh chạy (timeout 90 phút):

```sh
timeout 5400s node --import /Users/macstudio/hp-world-work/jobs-out/NQTT3/selector-force-exit.mjs /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5e0a5302f2735328ba269df72c8c4bc7554b2af2 --run --files-from /Users/macstudio/hp-world-work/jobs-out/NQTT3/selector-related-tests-final.txt --concurrency 1 --test-timeout 180000
```

Preload ở E chỉ thêm `--test-force-exit` vào Node test child của selector (được task cho phép khi fixture treo), không đổi assertion hoặc file công cụ. Lượt đầu không force-exit kẹt handle của fixture I1e; đã kết thúc bằng timeout 124; lần chạy giao bên dưới dùng force-exit. Lượt giao chờ slot 80 262 ms (khoảng 80 giây) rồi chạy, không coi chờ slot là lỗi. Những kiểm thử mới 31/31 chạy độc lập không force-exit.

```text
TEST_SELECT pass=6818 fail=48 files=602 ms=4829444 skip=26
```

Selector kết thúc bình thường sau khoảng 80 phút 29 giây, exit 1; không timeout. Có 21 file lỗi: **14 base/env đã tái hiện trên BASE**, **7 file lỗi tích hợp census mới**. Số fail của reporter có cả subtest cha và test bị hủy; không diễn giải 48 thành 48 lỗi tính năng độc lập. Không có TEST_SELECT_DARWIN_SKIP trong lượt này. Danh sách chính xác và đối chiếu từng file: E/selector-summary-final.json.

| Phân loại | File hoặc nhóm file lỗi | Bằng chứng BASE |
|---|---|---|
| base/env (3 file) | tests/gpu_slots, tests/nx20_hermetic_inputs, tests/nx86_mackit_negative_fixture | base-selector-root.log |
| base/env (5 file) | tests/v2/g5b_integration, i1e_activation, nx07_migration_scope, nx75_migration_fixture_lifetime, nx76_phone_fixture_ownership | base-selector-g5b-register.log, base-selector-v2-force.log, base-selector-nx07.log, base-selector-nx75-nx76.log |
| base/env (2 file) | tests/pages/build_pages, rgclean3g_slice | base-selector-pages-head.log, base-selector-rgclean3g.log |
| base/env (1 file) | tests/nq/nqname_identity | base-selector-nqname.log; NQ plain/preload riêng xanh |
| base/env (3 file) | server/test/i1a_economy, i1e_internal, nx140_gateway_seq_fuzz | base-selector-i1-server.log, base-selector-nx140.log |
| Mới, cùng nguyên nhân (7 file) | server/test/cifix60_actor_census, nx102_route_census, nx170_actor_gate, nx196_platform_gate, nx197_social_gate, nx203_safety_routes, nx226_fleet_limits | BASE: nx102/nx170 24/24; CIFIX60 chạy callback thật của NX170/196/197/203 4/4; NX226 đúng ca census 4/4 |

Selector ban đầu: `TEST_SELECT_INFO base=5e0a5302f2735328ba269df72c8c4bc7554b2af2 changed=19 selected=1921/1921 full="server/test/fixtures/nx102/adapters.json được 92 test dùng (> 40)"`; lần này chỉ lập danh sách, không chạy FULL.

Selector chạy trên workingtree trong lúc hoàn thiện các sửa cuối. Các phần đổi cuối đã được kiểm lại riêng trên mã giao như mô tả dưới đây; không coi mọi case selector là đo cùng một commit. Đã dựng lại graph sau commit 597964101: vẫn 22 path, đúng 560 file trong hợp từng file, **không thêm/bớt file** (selector-union-finalpass.log). Các bộ 31 test, NQ plain/preload, hai planBuild và ảnh chủ được chạy lại sau sửa render target/FinalPass. Commit 18402c433 chỉ thêm hoàn nguyên khi photo mode khác chen vào; bộ 31 và planBuild được chạy lại cho thay đổi này. NQ 717 mỗi chế độ được đo tại 597964101.

Các lỗi selector đã xác nhận base/env: GPU-slot fixture đòi hai lease trong khi Mac dùng một; NX20/g5b sai khác float khoảng 2e-16 trên ARM; NX86/NX07/NX75 cần Linux /proc và prctl; NX76 thiếu fixture /opt/box/game-shot.mjs; I1e đọc /proc không có trên macOS và để handle mở; RGCLEAN3g và NQNAME mỗi file hủy hai test do Promise của VM dynamic import chưa hoàn tất khi event loop kết thúc; server I1a/I1e thiếu đường Linux /work và /proc; NX140 có hai minimizedReplay.verified=false và một child-rss-ceiling giống BASE (base-selector-nx140.log); build_pages kiểm cỡ asset có cùng lệch `assets/art/cde/D_portrait_man_ga.webp`: 10650 so với 42648 byte ở cả bản giao và BASE. Log BASE: `base-selector-root.log`, `base-selector-g5b-register.log`, `base-selector-v2-force.log`, `base-selector-nx07.log`, `base-selector-nx75-nx76.log`, `base-selector-rgclean3g.log`, `base-selector-nqname.log`, `base-selector-pages-head.log`, `base-selector-i1-server.log`. Danh sách đầy đủ từng file và log đối chiếu tại E/base-env-classification.json. Browser test do selector chọn được chạy headless theo quy tắc; các gate mới của job chỉ Node.

## Cổng chưa đạt: route census

R7 buộc mặc định classphoto false. Harness `server/scripts/route_census.mjs:528` chỉ bật board/look/id, nên POST classphoto positive control trả 503 `nq_classphoto_off`; làm các assertion census thất bại. Đây là lỗi mới của tích hợp, không phải base/env: BASE có nx102/nx170 24/24 xanh; bốn policy consumer CIFIX60 cũng 4/4 xanh trên BASE nhưng đỏ cùng positive control 503 ở bản giao (base-selector-cifix60.log). NX226 có cùng lỗi mới; đối chứng BASE chạy đúng ca census này đạt 4/4 (base-selector-nx226.log).

Đề bài đồng thời cấm sửa `server/scripts/route_census.mjs`. Đã chuẩn bị đúng patch một dòng tại E/census-harness.patch: thêm `NQ_CLASSPHOTO_ENABLED:'true'` vào bootTestServer của harness, không đổi assertion. Đã hỏi xin ngoại lệ cho file bị cấm nhưng chưa nhận xác nhận; không áp dụng patch. Không đổi default thành true hoặc chấp nhận 503 để lách gate.

Đã kiểm chứng riêng patch đề xuất bằng load hook chỉ đổi đúng chuỗi boot config trong bộ nhớ: `census-proposed-patch.log` có **24/24 pass**, 0 coverage error/new gap. `proposed-census-preload.mjs` nằm ở E, không đổi tracked file và không dùng cho selector/cổng bản giao. Đây là bằng chứng patch có thể duyệt, không thay thế sáu lỗi census trong bộ hồi quy bắt buộc hoặc các consumer census bị ảnh hưởng của mã hiện tại.

## Test oracles updated

Không sửa assertion có sẵn ngoài WRITE_SET; không làm yếu oracle. routes.json và adapters.json chỉ thêm hai route classphoto ngay trước nq/look. actor_gate_history không cần thêm dòng vì gate đúng và không phát sinh gap lịch sử. Không có incidental edit tracked ngoài phạm vi.

## Hình học và chụp trên điện thoại

Hệ tọa độ theo SITE.photo; yaw inward **4.906940832104498 rad**. Mỗi hàng 6 slot, cột cách **0,65 m**, hai hàng cách **0,70 m**, hàng sau cao **0,35 m**. Hàng trước/sau cách prop theo hướng trong sân **2,10 / 1,40 m**, tâm **1,75 m** (chỉnh từ khoảng 1,3 m để cách collider thật ≥0,30 m).

- Slot 0: `(-211.0435384, 2.00, 257.8906430)`.
- Slot 6: `(-210.3567443, 2.35, 257.7553142)`.
- Camera PC: `(-217.2539261, 3.60, 260.7706100)`, nhìn tâm `(-210.3859852, 3.05, 259.4173220)`; fov 50°, cách 7 m.
- Camera chụp từ client 390×844: **cùng camera 16:9 cách 7 m**, PNG 1600×900 như PC; camera xem trước được tính riêng theo viewport.

Áp dụng phương án đầu của R10: fixed render target 16:9. Kiểm thử chiếu đủ 12 bounding box vai/tay (±0,65 m ngang, ±0,45 m sâu, cao 1,95 m) trong khung ở aspect 0,46 / 1 / 1,78, có dư biên; pose thật ở 0,8 giây được đo: wave vươn ngang từ tâm xa nhất 0,614408 m, clap sâu nhất 0,432222 m, cao nhất 1,832689 m. Các slot ở POLY, cách mọi collider thật ít nhất 0,3 m, khoảng cách tối thiểu 0,65 m, ray camera tránh tường.

## Gói chủ và bằng chứng riêng tư

Chỉ một gói `E/owner/`, mở `index.html`: đủ 6 ảnh UI PC/điện thoại, ảnh ngày/đêm và ảnh chụp từ điện thoại (`anh_lop_dt.png`, PNG 1600×900), tom_tat.txt đúng 8 dòng tiếng Việt. Không dùng SVG text. Dựng bằng QA fake-net hai người tham gia có kịch bản, khuôn viên/yard/UI/stage/remote_avatars thật. Bản điện thoại dùng viewport headless 390×844 trên cùng Mac. Không tuyên bố thử hai server client trực tiếp.

GPU qua tools/qa/gpulock.mjs: **__hp.tier=3**; **__hp.gpu=ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)**. `owner-proof.json` ghi commit 18402c433 và từng viewport; `owner-render.mjs`, `qa.html`, `qa.js` tái tạo bằng local ephemeral server, chặn request ngoài loopback.

Proof từng ảnh: own netId=1, remote đã đồng ý=2, người đứng gần chưa tham gia=3; nearby=[2,3], **keep=[2]**, không có 3. Mười NPC lấp chỗ tại T3. Stage kiểm hidden lần nữa ngay frame chụp; test có block phát sinh trong capture frame. Font/frame đi qua contentTable/contentText/uiFormat/drawUiText; khóa chỉ dùng tại máy.

Fetch log chỉ GET/POST JSON `/v1/nq/classphoto` với op/uuid/pose/netId, không có bytes ảnh, accountId, tên, input/chat; không hp-photo-shot, không net.platform('photos'). Mỗi ảnh có đúng một download link tự bấm và một `photo_taken {spot:'nq_class_photo'}`. Các kiểm thử đối chiếu bộ keep, khôi phục rig, bộ hidden, listener và dispose.

## Sai khác và giới hạn đã ghi

- R7 default false + runbook thắng dòng default true trong phần cũ; đây là nguyên nhân cần ngoại lệ harness census.
- R10 dùng đúng phương án đầu: WebGLRenderTarget cố định 1600×900, camera chụp 16:9 riêng; cả ảnh từ client điện thoại cũng đã dựng và xem. FinalPass được tái sử dụng để không sửa manifest đóng gói trong tools/.
- R11 thêm kick, E chỉ mở panel và giữ block; R12 chuyển own rig trong frame, emote ở đỉnh.
- Follow anchor theo nội dung trên BASE ghim khi số dòng khác; install.js đúng hai dòng thêm, net.js đúng hai method, không sửa photo4/flag/shared/visit/world.
- R1 image-check bị thiếu Docker; static import walk/migration xanh. Chưa chạy smoke phát hành bốn tính năng vì không có daemon và NQTT2 flowers chưa nằm trong nhánh này.
- waterbfs lần đầu dùng đường dẫn debug mặc định của công cụ tại /tmp/water_debug.png; không xóa file chung. Đã chạy lại với HPW_DEBUG_DIR trỏ E/water.
- Tính năng đã đóng băng trước các cổng cuối; gói chủ đủ ảnh. Không còn hạng mục ảnh thiếu.

Kết luận lịch sử của NQTT3: **NO-GO** vì route census chưa bật classphoto trong harness khi ngoại lệ một dòng chưa được cấp. Finding này đã được sửa trong NQTT3F.

STATUS: GO
