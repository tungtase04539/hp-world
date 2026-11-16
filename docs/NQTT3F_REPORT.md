# NQTT3F — sửa ảnh lớp 20/11, vòng B duy nhất

- Base ghim: `b249d32f9a39ce084eb869e27f59741d93951887`; nhánh riêng `mac/NQTT3F`.
- Đã thử đúng `git merge --no-ff fix/NQTT3`: ref này vẫn ở `5e0a5302`, là tổ tiên của base nên báo Already up to date và chưa có tính năng. Dùng nhánh hoàn tất `mac/NQTT3` tại `220b16bf7` để merge no-ff sạch, commit `3e4e54c90`; không sửa ref của job khác. Commit sửa mã: `589fc96c9fc4d8b9999148ee3bfb2c74885125de`.
- Không push/deploy/release, khởi động lại server, cài dependency, tải mạng, sửa mapdata hoặc dùng child agent. Không đổi Activities, Board host API v1 hay split fishing/kite.

## Năm finding

1. Thêm đúng một dòng/hunk `NQ_CLASSPHOTO_ENABLED: 'true'` vào env bootTestServer tại `server/scripts/route_census.mjs:528`. Default runtime vẫn false; không đổi assertion hoặc chấp nhận 503. Đủ **7 file, 84/84 test pass**, 0 skip: cifix60_actor_census, nx102_route_census, nx170_actor_gate, nx196_platform_gate, nx197_social_gate, nx203_safety_routes, nx226_fleet_limits (`census-seven.log`).
2. Khi countdown, ẩn bảng đồng ý lớn và hiện thanh sát đáy có số aria-live, số người và nút Hủy/Rời ảnh cao 48 px. Phone 390×844 DPR3 đo thanh tại `(12,766)`, `366×66` CSS px: 7,8% chiều cao. Đóng bảng trước countdown vẫn có thanh và nút Hủy. Test kiểm hủy không tải ảnh và dispose dọn DOM.
3. Giữ nguyên 12 slot, 2 hàng, spacing/collider, NPC theo TIER và target **1600×900 16:9**. Camera gần hơn từ 7 → **5,2 m**, nhìn cao từ 1,05 → **1,3 m**; nhóm lớn hơn khoảng 35%, chân xuống phần dưới khung, mọi bounding box vai/tay/chân còn đủ biên. Camera preview tiếp tục theo aspect; ảnh PC và phone dùng cùng target.
4. Ảnh dùng scene và exposure đang chạy; stage không tạo một studio sáng cố định. QA cũ chỉ thay nền/đèn giả và bỏ installToneMapping. Bản chụp mới dùng **installToneMapping + attachSkyRenderer + createDayNight thật**, cố định **10:00 / 21:00**. Đêm: night=1, sun=0,112, exposure=4; ngày: night=0, sun≈3,664, exposure≈1,063. Luma sRGB trung bình phần cảnh (bỏ thanh khung): **158,70 → 59,56**, đêm/ngày **0,3753**; đêm tối rõ rệt và giữ được dáng người (`image-metrics.json`). Không đổi preset dùng chung.
5. Khung dùng token Phố Cảng: nền `#0E1B2A`, accent `#FFB347`, chữ `#FFF6E6` từ design/v3/ds/tokens.json; thêm viền accent và hai hình thoi thủ tục. Không brand hoặc asset mới. Chữ vẫn contentTable/contentText/uiFormat/drawUiText sau barrier font.

## Bảo toàn acceptance NQTT3

Giữ opt-in qua nút riêng (E chỉ mở bảng), max 12, privacy/block hai chiều, kick, vị trí/kênh server truth, rate limit/TTL, hidden/nonparticipant/name tags, không ô nhập/chat/name, không upload PNG hoặc hp-photo-shot. Giữ lock ceremony/mounted/indoor/photo-busy; SOLO khi sync/offline; polling/backoff, emote peak, own rig chỉ staging visual trong frame và hoàn nguyên rendered. NPC chỉ sống từ countdown tới capture; T0/T1/T2–3 4/8/11 và không vượt số slot trống. Target/FinalPass/canvas/download/event/dispose giữ đúng contract. API/staging/client tests đều chạy từng file plain và preload.

## Kiểm thử và đối chứng

| Cổng | Kết quả | Log trong E |
|---|---:|---|
| Client classphoto + regression mới, từng file plain/preload | 18 + 1 pass mỗi chế độ | focused-tests_nq_* |
| Remote stage, plain/preload | 3/3 mỗi chế độ | focused-tests_net_nqtt3_stage* |
| Server classphoto, plain/preload | 11/11 mỗi chế độ | focused-server_test_nq_classphoto* |
| Toàn tests/nq/*.test.mjs plain | 724 pass, 10 skip, 0 fail / 734 | nq-plain.log |
| Toàn tests/nq/*.test.mjs preload | 724 pass, 10 skip, 0 fail / 734 | nq-register.log |
| tests/nq*.test.mjs plain/preload | 24/24 mỗi chế độ | nqRoot-* |
| NQ13 integration thật | 20/20 | integration.log |
| Remote/net preload | 166/166 | net-register.log |
| Remote/net plain | 104 pass, 12 fail | cùng 12 file thiếu three trên base (101 pass, 12 fail); base-net-plain.log |
| photo4 regression preload | 153/153 | photo4-register.log |
| photo4 plain | 91 pass, 2 fail | nx26/nx33 thiếu three giống base; base-photo4-plain.log |
| Server classphoto/look/core/ops/srvmac/nqnamenet | 82 pass, 2 skip, 0 fail | server-regression.log |
| Census 7 file | 84/84 | census-seven.log |
| check_i18n_content --ci | PASS; 167 finding nền | i18n-content.log |
| check_i18n_js --ci | PASS, ratchet.pass=true, newFindings=[] | i18n-js-ci.json |
| TXP1 releaseText/checkContent | PASS, errors=[] cho 4 module | assertion trong client test |
| ci_brand_grep | PASS, 0 hit/0 stale | brand.log |
| waterbfs | PASS; output nằm riêng trong E/water | waterbfs.log |
| planBuild default + phocang | PASS, cả hai errors=[] tại 589fc96c9 | plan-build-current.json |
| diag Metal T3 | 0 lỗi invariant; 7 console 404 đều là đường thiếu đã có trên base | diag-local.log, diag-base.log, diag-comparison.json |
| srvmac image-check | base/env: Docker daemon socket không có | image-check.log; static Docker import walk/migration xanh trong API tests |

Regression `tests/nq/nqtt3f_classphoto.test.mjs` tự nạp register ở statement đầu và import động module repo. Cùng byte đỏ trên pinned base ở cả plain/preload do classphoto chưa tồn tại (base-red.log, base-red-register.log). Quan trọng hơn, trên **mã NQTT3 đã merge trước sửa**, test chiếu camera đỏ đúng assertion nhóm phải chiếm hơn nửa chiều cao (pre-fix-red.log); mã sửa xanh 1/1 mỗi chế độ. Assertion countdown mới xanh ở hai trạng thái bảng mở/đóng.

Các lượt bổ sung có --test-force-exit cho toàn NQ ghi 714 pass, 10 skip và 2 canceled (726 tổng): đúng hai ca VM của nqname_identity chưa resolve Promise khi event loop kết thúc. Đã tái hiện cả plain/preload trên pinned base bằng cùng --test-force-exit (base-nqname-force-plain.log, base-nqname-force-register.log). Hai lượt bắt buộc không force-exit bên trên vẫn hoàn tất 724 pass/10 skip/0 fail; không nhận các ca canceled thành pass.

## Gói ảnh chủ

Một gói E/owner/index.html: fake-net hai người tham gia có kịch bản, campus/yard/rig/remote_avatars/UI/stage và daynight thật. Một người đứng gần netId=3 không đồng ý: capture keep=[2], own=1, 10 NPC; người 3 không có trong PNG. Không tuyên bố hai client server thật.

GPU=1 qua tools/qa/gpulock.mjs / Mac preload, Chromium headless Metal; **__hp.tier=3**, **__hp.gpu=ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)**. Phone **390×844 DPR3**, screenshot **1170×2532**; PC **1280×720 DPR1**; mọi PNG ảnh lớp **1600×900**. owner-proof.json có nguồn SHA-256 khớp commit sửa cuối, lighting, viewport, consent keep và request JSON.

Đã chụp lại anh_lop_ngay.png, anh_lop_dem.png, anh_lop_dt.png, dem_nguoc_dt.jpg; đã xem trực tiếp ảnh ngày, đêm và countdown phone. Copy đúng bốn ảnh này vào **jobs-out/NQTT3/owner/** và **E/**; gói đầy đủ mới nằm trong E/owner/. Captions tiếng Việt HTML, không SVG text. Bản copy có cùng bytes; source harness/metrics ở E. final-artifact-check.json xác nhận lại bốn nguồn runtime và cả 12 bản ảnh đều khớp hash sau khi mã đã commit.

## TEST_SELECT

SELECTOR_FULL_SKIPPED: selector quyết định FULL vì server/test/fixtures/nx102/adapters.json dùng bởi 92 test (>40), nhưng task cấm full suite. Không chạy 1936 file. Dùng nguyên graph/reach/modes/stem của selector, lấy hợp từng file thay đổi từ pinned base (25 path kể cả hai report): **564 test**, selector mở rộng reader thành **606 file**, cộng các regression bắt buộc chạy riêng bên trên. Không sửa selector hoặc checker.

Lệnh (timeout 150 phút; chờ slot không tính NO-GO):

```sh
timeout 9000 node --import E/selector-force-exit.mjs /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base b249d32f9a39ce084eb869e27f59741d93951887 --run --files-from E/selector-related-tests-final.txt --concurrency 1 --test-timeout 180000
```

E là /Users/macstudio/hp-world-work/jobs-out/NQTT3F. Preload chỉ thêm --test-force-exit cho Node child theo spec NQTT3; không đổi test/assertion. Selection graph sau commit sửa không đổi hợp 564 file. TEST_SELECT_WAIT 2 ms slot=4/6. Các browser test sẵn có do selector chọn chạy headless theo task; regression mới chỉ Node.

```text
TEST_SELECT_INFO base=files changed=564 selected=606/1936 full=no graph_ms=572 parsed=5498 reparsed=0
TEST_SELECT pass=6829 fail=43 files=606 ms=4812830 skip=26
```

Selector kết thúc bình thường, exit 1, **không timeout**, sau khoảng 80 phút 13 giây. `base=files` là cách selector in khi dùng `--files-from`; hợp từng file được tính từ base ghim nêu trong lệnh, không dùng ref noibo cục bộ. **20 file lỗi đều là base/env**, đã chạy lại trên detached base ghim với cùng preload/cwd và đối chiếu: 20/20 cùng tên test; **42/42 thông báo chẩn đoán giống nhau** sau khi chuẩn hóa đường dẫn repo, tên thư mục fixture tạm, timestamp và PID. Không chuẩn hóa assertion hoặc giá trị actual/expected. Không còn file lỗi chưa phân loại hoặc lỗi mới. Reporter `fail=43` có cả subtest cha và test bị hủy, không phải 43 lỗi tính năng độc lập. Không có dòng TEST_SELECT_DARWIN_SKIP.

| File lỗi sẵn có (base/env) | Nguyên nhân tái hiện trên base | Log trong E |
|---|---|---|
| tests/cifix73_hermetic_fixtures, cifix84_nqoc_env_gate, cifix94_nqocq3_input_contract, e10_hermetic_census | Hai input Git ACTGEAR2 đã có nhưng thiếu khai báo E10 | base-selector-early.log |
| tests/nx20_hermetic_inputs, nx225_hermetic_census | Cùng input ACTGEAR2; NX20 thêm sai khác float ARM | base-selector-root.log |
| tests/gfx_patch_audit | Anchor shader xb4, actor_material WebGL2 và provenance cũ | base-selector-early.log |
| tests/gpu_slots | Fixture đòi hai lease; Mac dùng một Apple GPU lease | base-selector-root.log |
| tests/nx86_mackit_negative_fixture | Thiếu Linux prctl | base-selector-root.log |
| tests/v2/g5b_integration | So sánh float tuyệt đối trên ARM | base-selector-tests_v2_g5b_integration.test.mjs.log |
| tests/v2/i1e_activation, nx07_migration_scope, nx75_migration_fixture_lifetime | Fixture Linux /proc/prctl | base-selector-tests_v2_*.log tương ứng |
| tests/v2/nx76_phone_fixture_ownership | Thiếu /opt/box/game-shot.mjs trên Mac | base-selector-tests_v2_nx76_phone_fixture_ownership.test.mjs.log |
| tests/pages/build_pages | Asset D_portrait_man_ga.webp 10650 byte, pin cũ 42648 byte, giống base | base-selector-tests_pages_build_pages.test.mjs.log |
| tests/pages/rgclean3g_slice; tests/nq/nqname_identity | Mỗi file hai Promise VM bị hủy khi event loop kết thúc với force-exit | base-selector-tests_pages_rgclean3g_slice.test.mjs.log; base-selector-tests_nq_nqname_identity.test.mjs.log |
| server/test/i1a_economy | Fixture cần /work/i1a-restart-XXXXXX | base-selector-server_test_i1a_economy.test.js.log |
| server/test/i1e_internal | Đọc /proc/self/task/<pid>/children | base-selector-server_test_i1e_internal.test.js.log |
| server/test/nx140_gateway_seq_fuzz | Hai minimizedReplay.verified=false; một child-rss-ceiling trên ARM | base-selector-server_test_nx140_gateway_seq_fuzz.test.js.log |

Danh sách đủ tên file, tên test, nguyên nhân và log: **selector-summary-final.json**, **base-env-classification.json**, **failure-comparison.json**, **failure-message-comparison.json**. Các test NQTT3 được selector chạy lại đều xanh **33/33**. Bảy file census đã sửa không nằm trong danh sách lỗi.

## Test oracles updated

Không sửa oracle ngoài write set; không nhận 503 thay positive control, không đổi default để chữa census.

## Incidental

Không có incidental edit. Ngoài phạm vi fix client/census chỉ có các file do merge NQTT3 đã được task yêu cầu, hai report và đúng một dòng KNOWLEDGE về ảnh day/night thật.

STATUS: GO
