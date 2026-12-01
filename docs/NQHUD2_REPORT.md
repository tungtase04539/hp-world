# NQHUD2 — HUD gọn lượt 2

A (hàng đợi thông báo), C (thông tin tự bung) và D (kiểm tra tương tác) hoàn thành. B (giới hạn nhãn 3D) NOT DONE; không đưa một bộ limiter chưa đủ tiêu chí vào bản này. Điều kiện GO của đề bài là A và D hoàn thành, không lấy lỗi base/env làm lỗi của deliverable.

Base cố định: `c56fea63b2c73df179fdf26025cb42eb161b53e4`. Nhánh: `mac/NQHUD2`. Runtime đóng gói cuối: `905c1b92e` tại `E/dist-certified`. Bộ burst/owner/D mở rộng dùng `0219eed69`; delta runtime sau đó chỉ thêm discovery thẻ online `.pc-save` và quan sát hidden/class của thẻ, được kiểm riêng trên dist-certified. Commit `e5fe02b3a` chỉ sửa công cụ đo/ghép ảnh. Các commit tài liệu sau runtime không đổi mã phát hành. Không push, deploy, release, sửa production, dùng Docker hay agent con.

## A — một hàng đợi toàn thành phố

- `js/ui/notice-state.js`: FIFO trong từng mức `critical=100 > activity=50 > info=20`; không có giới hạn tám mục gây rơi thông báo như base. Critical chen trước nhưng giữ thời gian còn lại của mục bị ngắt. Thời gian tab ẩn và thời gian đang đọc không bị trừ. Counter gồm accepted/delivered/merged/cancelled/outstanding; hành động đóng hoặc lời mời hết hạn là withdrawal rõ ràng.
- `js/ui/notice-center.js`: một owner cho toast/banner, node thông báo có action, thẻ cập nhật, trợ giúp GPU và nhắc lưu nhân vật online. Non-critical chờ native dialog, hoạt động, hội thoại, phone/chat/input/hub đóng. Critical có action được đưa vào native dialog đang mở trước khi showPopover, tránh inert; dialog bị gỡ thì surface trở về body.
- `js/ui.js`: giữ chữ ký `toast`, `banner`, `notice`, `enqueueNotice`; giữ các sink chuỗi legacy đã được duyệt, typed content đi qua UiText. `js/ui/game-hud.js` nhường các surface đã có owner cho queue mới. `js/nq/glue/install.js` chuyển thẳng notice trường vào cùng queue; fallback cũ còn dành cho host nhúng/mock thiếu API.
- Reward thuần xu/XP trong cửa sổ 400 ms được gộp, ví dụ `+50 xu · +20 XP`; không nuốt phần văn xuôi mô tả. Bảng mới `content/nq/calm_hud2.json` có VI/EN, qua contentTable/contentText/setUiText. Thông báo có nội dung/action đã render được chụp node, giữ callback gốc và không dựng lại chuỗi người chơi.
- `js/ui/port-kit.js` giữ hàm đóng, lỗi cần đóng chủ động, hover/focus pause. `js/ui/voice.js` đưa lời mời/lỗi vào queue, không tự bật panel thứ hai; nhận/kết thúc vẫn gọi owner cũ, lời mời hết hạn được rút đúng id.
- Adapter UI chụp từng shuttle/kite/street-event/phone/vase toast/caption và các lần thay chữ liên tiếp của match4v4 ngoài trận. Đếm ngược, calibration, điểm trong trận và bảng kết quả vẫn là trạng thái hoạt động. Cảnh báo HVT ghi trực tiếp lên toast được bắt qua mutation records; timer ẩn cũ không cắt lượt kế tiếp. Không sửa module world có băm ghim.
- Thẻ update/GPU/save-character có lượt 8 giây, nhắc lại sau 60 giây nếu chưa đóng, pause khi hover/focus/details mở. GPU chỉ bung nội dung khi người dùng mở details. CSS NQHUD2 nối cuối game-ui/touch giữ dải trên cùng trên touch và giữa phía trên trên PC, cả ngoài trường.

Inventory đầy đủ nằm ở phụ lục; dữ liệu máy đọc và callsite gốc tại `jobs-out/NQHUD2/notice-producer-inventory.json` và `notice-calls.txt`. Health reminder ở `js/net/net.js:1484` và cảnh báo ở dòng 1488 đi qua host queue info, bản sao chat vẫn là lịch sử chat. Nhắc lưu legacy được game-hud chuyển thành nút mở chủ động; thẻ online `.pc-save` có lượt queue và giữ snooze của owner. Không coi các callback dữ liệu, màn hình trước khi vào thành phố, điểm đang chơi hay bộ đếm bình hoa là thông báo thoáng qua.

## B — inventory nhãn, NOT DONE

| Producer | Base → branch | Phạm vi còn thiếu |
|---|---|---|
| `js/nq/world/door_signs.js` | Không đổi; signs/posts/mats dùng batch chung; plaque L1/L2 cũ đã bị base bỏ | Chưa có đăng ký label riêng để tắt/fade mà giữ phần kiến trúc |
| Số cửa NQWIN/NQEND | 47 biển kiến trúc → 47, không đổi | Không thuộc limiter được yêu cầu |
| Chân dung/caption trong phòng học, hành lang, phòng truyền thống | Texture/atlas mesh hiện có → giữ nguyên | Chưa tách visibility theo caption |
| Marker hoạt động và tour facts | Giữ provider/context và quy tắc NQHUD1 | Chưa có một quota chung với các loại nhãn khác |
| `js/net/nametags.js` | Mesh/record riêng của người chơi xa → giữ nguyên | Chưa nối vào API nhãn của campus |

Chưa có API register/unregister label theo position/priority/text, quota ≤3, cự ly ~12 m, fade, chống chồng lấp hoặc phép đếm nhãn 3D trước/sau tại sân/hành lang/phòng truyền thống. Số khối chữ DOM trong ảnh không được dùng thay cho số nhãn 3D. Các producer dùng cấu trúc mesh/atlas khác nhau; không thể chứng nhận tiêu chí này bằng cách chỉ ẩn một nhóm DOM. Không sửa hình học, vị trí cửa hay collision để làm một bản sửa dở.

## C — thông tin khi cần

`js/nq/ui/info-peek.js`, `calm.js`, `install-calm.js` và block cuối `css/nq.css` tự bung bản đọc ngắn 4 giây khi tiền, tiêu đề/bước mục tiêu hoặc phase sự kiện thay đổi. Không lấy giây đếm ngược/khoảng cách làm trigger. PC hover mở trong lúc trỏ; không đổi focus hoặc chuyển node live ra khỏi owner. Thay đổi khi hoạt động/hội thoại/chat/input/hub mở được giữ để hiện sau khi đóng. Bản sao node chữ đã render giữ provenance; phase dùng UiText. Không có chuyển động bắt buộc, có quy tắc reduced-motion.

Kiểm thử state/DOM: 4/4 mỗi chế độ; GPU ba viewport xác nhận thay đổi → mở → đóng, focus giữ nguyên, hoãn trong hub và hover trên PC. Replay nguồn calm của base đỏ ở cả hai chế độ. Bộ ảnh C dùng `E/dist-final` (`35a277160`); các tệp C trong runtime cuối giữ nguyên byte so với bản đó.

## D — tương tác NQHUD1 + NQENTER1 + NQEND1

Lỗi phát hiện nằm ở công cụ QA cửa: công cụ cũ chỉ tìm `#prompt`/`#ctxBtn` và báo thiếu prompt dù nút calm đang hiện. `tools/qa/nqhud/context-probe.mjs` và `tools/qa/nqenter/capture.mjs` ưu tiên `[data-nq-context]` đang thấy, giữ fallback legacy, rồi tap đúng selector đó. Không cần sửa runtime cửa.

Đã kiểm 6 cửa P6/P11/P24/P32/A2-1/D4-1 ở 430×932, 932×430 tier 1 touch và 1920×1080 tier 3: 18/18 prompt đúng nearest entry, vào đúng phòng và ra lại được. Kiểm thêm D4-4/5/6: 9/9. Đây là ba văn phòng tầng trên có neo vào cửa hiên trệt theo quyết định NQEND1 trên base; không tuyên bố đã dựng hay đi một cầu thang mới.

Luồng hoạt động đã kiểm bằng input trình duyệt thật: hub mở/đóng và các trang thông tin/lịch/phòng; role/đồng phục; trống bằng nút ngữ cảnh rồi phím hoặc touch; nhận hoa và tặng thầy cô; tường tri ân; chụp ảnh lớp; ra thành phố và gọi/đi xe với HUD phố trở lại. Bộ `NQHUD2-D-activities` đạt 24/24 (8 luồng ×3), 0 page errors. QA chỉ dùng teleport/đặt vị trí để tới điểm thử; thao tác Start/E/tap/Escape, chơi trống, nhập liệu, submit và chụp ảnh là input thật. Không gọi trực tiếp handler để giả một lượt vào cửa.

Lượt cuối `NQHUD2-D-final` chạy đúng 8 luồng ×3 trên `E/dist-certified` (905c1b92e): 24/24 xanh, 0 page errors. Đây là bộ D dùng để chứng nhận GO. Lượt core mở rộng trước đó không thay thế kết quả này.

## Bản đóng gói và ảnh GPU

Lệnh build (timeout 20 phút, mỗi output riêng):

```sh
HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false node tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run --out E/dist-certified
```

`build-certified.log`: dựng xong 4.665 tệp / 1.374,6 MB tại SHA `905c1b92e`; exit 2 ở check công cụ `/usr/bin/false` là cổng dry-run mong đợi, không phải build lỗi hay triển khai. Source-text gates trong build đạt. Không sửa scanner/baseline để qua cổng.

Mọi browser capture chạy headless dưới gpulock, local server port 0, chặn request ra ngoài; ANGLE Metal Apple M5 Ultra, actual tier 1/3 đúng cấu hình, không SwiftShader. Safe-area dùng CSSOM thay env() để mô phỏng 44/21 px dọc và 44/44/21 px ngang. Không coi mô phỏng này là Safari thiết bị thật.

Thư mục bằng chứng: `/Users/macstudio/hp-world-work/jobs-out/HUD_SHARED/`, tiền tố `NQHUD2-`. JSON giữ trạng thái queue, tọa độ, renderer, tier và lỗi trang; JPG chỉ resize cả ảnh/ghép khung, không sửa nội dung cảnh. Caption của contact sheet nằm ngoài ảnh.

| Bằng chứng | Kết quả |
|---|---|
| `NQHUD2-A-base` | 6 burst trước sửa đỏ đúng hành vi, 0 page errors |
| `NQHUD2-A-verified` | 6/6 city/school trên dist cuối của burst; mỗi burst +8 accepted, gộp xu/XP, critical trước, ordinary chờ; outstanding=0, 0 page errors |
| `NQHUD2-A-owners-verified` | 3/3 trên dist cuối; 13 notice thêm mỗi viewport, accepted 4→17, delivered=16, cancelled=1 do bấm action, outstanding=0, 0 page errors |
| `NQHUD2-A-cards-final` | 3/3: hoãn trong hub, GPU details/read pause, update focus/read/dismiss, 0 page errors |
| `NQHUD2-A-save-base` | Portrait base đỏ đúng việc không chờ hub; 0 page errors, lần chờ GPU timeout trước đó đã được retry |
| `NQHUD2-A-save-final` | 3/3 trên dist-certified: thẻ online chờ hub, focus giữ lượt đọc, Nhắc lại sau đóng bằng owner gốc; 0 page errors |
| `NQHUD2-A-voice-final` | 3/3: nút critical dùng được trong native dialog, lời mời chờ, nhận cuộc gọi đúng callback, 0 page errors |
| `NQHUD2-C-base` / `NQHUD2-C-after` | Base không tự bung; sau sửa 3/3 đạt, 0 page errors |
| `NQHUD2-D-doors/NQHUD2.json` | 18/18, 0 page/console errors |
| `NQHUD2-D-upper/NQHUD2-upper.json` | 9/9, 0 page/console errors |
| `NQHUD2-D-activities` | 24/24, 0 page errors |
| `NQHUD2-D-final` | 24/24 trên dist-certified, 0 page errors |

Strip A đầu tiên `NQHUD2-portrait-A-first-strip.jpg` được ghi shared note lúc `2026-11-20T05:05:26Z`, khoảng 18 phút sau khi bắt đầu, đạt hạn 40 phút. Counter lúc đó accepted=11, delivered=11, merged=1, lost=0.

`NQHUD2-sheets.json` liệt kê 52 contact sheet, lớn nhất 1,060,096 byte. Tất cả 715 JPG của job, kể cả lượt trước/diagnostic, đều ≤2 MB. `proof-final.json` gom các lượt đạt và số lỗi. Đã xem trực tiếp strip A dọc, C trước/sau, D ngang, cửa D4 và save-character; không dùng ảnh đã sửa nội dung cảnh.

Các lượt thử công cụ không dùng làm bằng chứng cuối: `NQHUD2-A-voice` có mock thiếu focus() lúc đóng trang (đã sửa mock, bản `voice-final` sạch); `A-owners-complete` trên PC còn mục chờ vì con trỏ vẫn hover sau bấm nút, đúng reading pause (công cụ nay rời con trỏ và kiểm lại); lượt D mở rộng `NQHUD2-D-verified` dừng ở mốc 300 giây/exit 124 trên PC, không dùng làm chứng nhận hoàn tất; QA C trước đây so outerHTML của focus thay vì identity (đã sửa phép đo, base vẫn đỏ vì thiếu tự bung).

## Kiểm thử và đối chiếu base

19 subtest mới mỗi mode; test mới tự import register ở câu lệnh đầu, sau đó dynamic import repo module. Mỗi tệp chạy riêng bằng `node --test <file>` và `node --import ./tests/net/register.mjs --test <file>`, timeout 180 giây; không tệp test mới nào gần giới hạn 4 phút.

| Tệp mới | Plain / preload | Negative control |
|---|---|---|
| `tests/nq/nqhud2_notices.test.mjs` | 12/12 mỗi mode | Replay `js/ui.js` của pinned base: đỏ cả hai mode; hai surface không chung queue, không hoãn/gộp theo owner mới |
| `tests/nq/nqhud2_info.test.mjs` | 4/4 mỗi mode | Replay calm source base: đỏ cả hai mode |
| `tests/nq/nqhud2_doors.test.mjs` | 2/2 mỗi mode | Replay capture source base: đỏ cả hai mode vì selector legacy |
| `tests/nq/nqhud2_voice.test.mjs` | 1/1 mỗi mode | Replay voice source base: đỏ cả hai mode vì tự bật panel, không queue invitation |

`final-checks.json` lưu lần chốt 8 tệp ×2: bốn test mới, `gfx_patch_audit`, `e10_hermetic_census`, `hud_pc`, `act_compact`; tất cả xanh. Sau khi thêm `.pc-save`, `save-final-tests.json` kiểm lại notices (12 test), hud_pc và d9_identity, 6/6 lượt xanh. Negative controls dùng chính nguồn lấy từ Git base, không chỉ kiểm module mới không tồn tại.

Direct references: `direct-node-final.json` 37 tệp ×2, 73/74 xanh; `net/touchmath` plain đỏ giống base. `direct-browser.json` 4 tệp ×2 dưới gpulock, 8/8 xanh. Bổ sung voice: `voice-direct.json` 5/6 xanh, `lean_hud_pc_tablet` plain đỏ giống base, preload xanh. `selector-extra.json` 30/30, `delivery-extra.json` 6/6 xanh. Rà lại direct references cuối có 43 tệp; bổ sung a14_phone_icons xanh cả hai mode, không còn tệp thiếu đối chiếu (`direct-final-coverage.json`). Danh sách tệp và log từng mode ở jobs-out/NQHUD2; không chạy full suite.

Quét `tools/check_i18n_js.mjs --ci --json`: base và branch cùng 9.093 findings, cùng 108 findings ratchet có sẵn; `i18n-certified-delta.json` có 0 fingerprint mới. Không cập nhật baseline. ESM check mọi JS/MJS đổi bằng `node --input-type=module --check < file` xanh; `git diff --check` sạch. CSS và KNOWLEDGE giữ nguyên byte-prefix base, chỉ append. `js/main.js` không đổi, đúng 1.798 dòng. Không sửa hash-pinned world file hoặc re-pin hash; không cần oracle undo NQHUD2 cho các tệp đó.

Selector bắt buộc chạy đúng pinned base với timeout 90 phút, không diff noibo:

```text
TEST_SELECT_INFO base=c56fea63b2c73df179fdf26025cb42eb161b53e4 changed=21 selected=823/2254 full=no graph_ms=792 parsed=6221 reparsed=10
TEST_SELECT pass=9099 fail=62 files=822 ms=4333429 skip=27
```

Chờ suất ban đầu: `TEST_SELECT_WAIT 2 slot=2/6`. Graph sạch cuối `test-select-clean-plan.json`: 27 tệp thay đổi, 833/2.255 test, full=false. Những tệp mới được chọn sau lượt --run ban đầu đã chạy bổ sung từng tệp ở cả hai mode; không có quyết định FULL nên không cần SELECTOR_FULL_SKIPPED. `selector-final-additions.json` xác nhận mọi test mới chọn so với plan đầu đều có lượt bổ sung, không còn uncovered. Lượt --run hoàn tất sau khoảng 72,2 phút (exit 1), 822 tệp thực chạy; 30 tệp có red trong log gốc, gồm base/env và hai trường hợp retry xanh đã ghi riêng.

Lỗi có trước trên Mac được đối chiếu từng subtest với checkout detached base trong `E/base`; không sửa assertion của tính năng ngoài nhiệm vụ. Log raw vẫn giữ các red/timeout, không đổi thành pass. `TEST_SELECT_DARWIN_SKIP` của watchdog là base/env. Lượt NXJc đầu hết thời gian chờ GPU đã chạy lại isolated dưới gpulock xanh cả hai mode; I1e proof cũng xanh cả hai mode khi chạy riêng. Fixture `/proc` bị kẹt chỉ được dọn sau khi xác minh PID là hậu duệ shell của phiên và cwd trong worktree; audit `owned-fixture-cleanup.json`/`base-i1e-fixture.json`.

| Test / nhóm | Đối chiếu trên pinned base, plain và preload |
|---|---|
| `tests/net/touchmath.test.mjs` plain | Cùng ReferenceError `window is not defined` trong js/device.js; preload xanh |
| `tests/lean_hud_pc_tablet.test.mjs` plain | Cùng lỗi resolve `three` khi không register; preload xanh |
| `tests/cityx_traffic_data.test.mjs` | Cùng source hash mismatch / provenance pin của dữ liệu traffic |
| `tests/entry1_release.test.mjs` | Cùng hash `tools/build_pages.mjs` lệch pin cũ |
| `tests/nx86_mackit_negative_fixture.test.mjs` | Cùng thiếu Linux prctl/subreaper trên Darwin |
| `tests/rel2fix1_regression.test.mjs` | Cùng manifest include pin không nhận các asset LANDING2 đã có ở base |
| `tests/ring_a_ne.test.mjs`, `tests/ring_a_sw.test.mjs` | Cùng pin `js/bridges.js` lệch |
| `tests/v2/i1e_activation.test.mjs` subtest smoke timeout | Cùng ENOENT `/proc/.../children`; đã kiểm subtest riêng và dọn đúng fixture của phiên |
| `tests/v2/nx07_migration_scope.test.mjs`, `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | Cùng yêu cầu Linux `/proc`, prctl, fixture startup/lifetime |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | Cùng thiếu `/opt/box/game-shot.mjs` và contract process của Linux |
| `tests/pages/build_pages.test.mjs:175` | Full-file base timeout 180 s; targeted đúng subtest sau đó đỏ giống branch ở cả mode: `D_portrait_man_ga.webp`, 10650 !== 42648 |
| `tests/pages/cifix112_registered_school_oracles.test.mjs` | Cùng hai oracle lịch sử RGCLEAN3dFU (protected-file/manifest) |
| `tests/pages/cifix116_cultural_sign_manifest.test.mjs`, `tests/pages/cifix127_entry_manifest.test.mjs` | Cùng 6/6 subtest đỏ mỗi tệp, pin manifest/build tool đã lệch trên base |
| `tests/pages/rgclean3b_slice.test.mjs`, `tests/pages/rgclean3d_slice.test.mjs` | Cùng hash protected `tools/build_pages.mjs` |
| `tests/i18n/nx131_js_scan.test.mjs` | Cùng ratchet baseline đỏ; 0 fingerprint phát sinh của NQHUD2 |
| `tests/lm/m2l2_baodai.test.mjs` | Cùng overlay thiếu content JSON cho module địa danh |
| `tests/nq/nqoe_cert.test.mjs` | Cùng pin asset `assets/n2/nq_hs_female.glb` |
| `tests/nqo/nqoc_build.test.mjs` | Cùng ReferenceError `remoteSoleMatrices` trong extracted CPU function |
| `tests/schoolpack/cifix88_uniform_storage.test.mjs`, `tests/schoolpack/sp_nq_pack.test.mjs`, `tests/schoolpack/sp_scaffold.test.mjs` | Cùng validation/moderator finding của pack, gồm `board_templates.json:/ui/kind/en` |
| `server/test/i1a_economy.test.js` durable reopen | Cùng ENOENT `/work/i1a-restart-*` |
| `server/test/i1e_internal.test.js` rejected options | Cùng ENOENT `/proc/self/task/.../children` |
| `server/test/m4_settle.test.js` rewards/cap | Cùng actual=12000, expected=10000; chạy lại base sau khi nối đúng dependency server (lượt đầu thiếu ws chỉ là lỗi setup base) |
| `server/test/nx140_gateway_seq_fuzz.test.js` | Hai negative-control minimizer cùng lỗi verified=false tại dòng 18/33 trên base và branch, dao động khi retry ở cả mode. Base plain còn một lần chạm child-rss-ceiling của clean sequence; không sửa harness ngoài phạm vi. |
| `server/test/srvimg_image.test.js` | Cùng thiếu ba đường dẫn HVT trong image coverage: content/traffic/hvt_turnaround.json, js/hvt_turnaround.js, js/lm/cau_hoang_van_thu_turnaround.js; 3 !== 0 ở cả mode. Chỉ kiểm source/Dockerfile, không chạy Docker. |

Các cặp log nằm trong `selector-red-initial.json`, `selector-v2-red.json`, `selector-base-more.json`, `selector-base-title-comparison.json`, `final-checks.json`, `base-m4-settle-resolved.json`, `base-nx140.json`, `nx140-retry.json` và `base-nx140-plain-targeted.log`, `base-srvimg-plain.log` và `base-srvimg-registered.log`. Bảng title-comparison đối chiếu đúng từng subtest pages/other, không chỉ exit code của cả tệp. Hai lần retry xanh được lưu trong `selector-nxj.json` và phần I1e proof của `selector-v2-red.json`.


## Test oracles updated

Theo quyết định NQHUD2 A yêu cầu thay owner toast/banner bằng một queue chung, chỉ adapter của `tests/hud_pc.test.mjs` đổi; không xóa hoặc nới assertion:

- Dòng 7: trước VM bỏ mọi import; sau import `createNoticeCenter` thật để chạy qua owner mới.
- Dòng 17: trước fixture hội thoại không có dependency queue; sau thêm noop `noticeCenter` cho fixture không có notice surface.
- Dòng 140: trước mọi getElementById trả cùng toast; sau chỉ id toast trả toast, owner khác trả null.
- Dòng 142: trước timer nằm trong source ui.js cũ; sau nối enqueueHudNotice vào center thật với cùng fake clock/timers.
- Dòng 148: trước gọi callback timeout mà không tăng đồng hồ; sau tăng đúng resumed.ms trước callback. Assertion thời gian còn lại 900 ms, thứ tự safety/ordinary, icon, text an toàn và hidden giữ nguyên.

## Incidental

Không có chỉnh census/registry/count fixture ngoài WRITE_SET. Không sửa main, world/geometry/collision, protocol hay server. Tệp tạm do selector sinh trong worktree không được commit; E là evidence bị ignore. Chỉ commit nhánh mac/NQHUD2. Đã bỏ checkout base trong E/base và thư mục test tạm NQHUD2-tests sau khi mọi lượt đối chiếu kết thúc; audit final-cleanup.json, không gửi thêm signal trong bước dọn cuối.

## Commit và SHIPPABLE

Các commit triển khai A, C, D tách riêng; các lần hoàn thiện A có dependency theo thứ tự. Không cherry-pick riêng commit A ban đầu rồi coi là đủ yêu cầu. C và D có commit riêng `17227e7b0` và `35a277160`; muốn nhận đầy đủ nghiệm thu dùng cả dải commit từ pinned base đến tip được ghi SHIPPABLE.

```text
385844499 NQHUD2 A: hợp nhất thông báo vào một hàng đợi ưu tiên
7528ecab5 NQHUD2 A: giữ cổng chữ đã duyệt cho các hàm UI cũ
dd1368a33 NQHUD2 A: giữ provenance UiText khi vẽ thông báo có kiểu
17227e7b0 NQHUD2 C: tự mở thông tin ngắn khi giá trị quan trọng đổi
35a277160 NQHUD2 D: kiểm cửa qua nút ngữ cảnh và ba kích thước màn hình
6b38f336d NQHUD2 A: nối thông báo ví, hoạt động và điện thoại vào FIFO chung
5ac63fa8e NQHUD2 A: ẩn thẻ đang chờ và giữ lượt khi đang đọc
868aefd5b NQHUD2 A: giữ thông báo khi ẩn trang và cho phép đóng cảnh báo
02b7129e9 NQHUD2 A: đưa cảnh báo cứu hộ ghi trực tiếp vào hàng đợi
617b666c1 NQHUD2: kiểm hồi quy HUD thật và các chủ thông báo
226738912 NQHUD2 A: xếp lời mời gọi thoại và lỗi vào làn thông báo
c868756b9 NQHUD2 A: giữ nút cảnh báo hoạt động trên hộp thoại native
800050f10 NQHUD2: kiểm vòng đời cảnh báo và ghép ảnh nghiệm thu
fbaa5bd5f NQHUD2 A: giữ đủ hai lời mừng bình hoa trong hàng đợi
4e4fcd76f NQHUD2 A: xếp thông báo mời hoạt động và giữ trạng thái đang chơi
0219eed69 NQHUD2: kiểm thông báo thay chữ liên tiếp và ghi chú vòng đời UI
e5fe02b3a NQHUD2: đo đủ surface thông báo và nhả hover sau thao tác QA
905c1b92e NQHUD2 A: đưa nhắc lưu nhân vật online vào hàng đợi chung
29f3b1e09 NQHUD2: bổ sung ảnh đối chiếu nhắc lưu nhân vật
bd5056942 NQHUD2: ghép đủ ảnh chơi trống, ảnh lớp và HUD xe
```

Mốc code/QA cộng dồn được chứng nhận: `SHIPPABLE bd505694276fa28c231e9163eb37004da5e278d9` (bao gồm runtime 905c1b92e và toàn bộ A/C/D). Đây là cả dải từ pinned base, không phải hướng dẫn cherry-pick riêng một patch phụ thuộc. Commit báo cáo tiếp theo chỉ thêm tài liệu. Shared note ghi tại `/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/HUD_NOTE.txt` sau khi chốt bằng chứng.

## NOT DONE và giới hạn

- B: toàn bộ limiter/API nhãn 3D và proof số nhãn tại ba vị trí chưa hoàn thành, như inventory đã nêu.
- iOS Safari trên thiết bị thật không thể thử ở host này; chỉ có Chromium Metal và mô phỏng viewport/safe-area.
- Capture local server=off; không chứng nhận backend production, crowd/network hay âm thanh microphone giữa người thật. Lời mời voice dùng owner UI thật với mock transport để kiểm queue/action; không tạo cuộc gọi ra ngoài.
- Giữ các lỗi base/env được ghi rõ; laptop CI cần chạy lại Linux sau khi orchestrator tích hợp.

## Phụ lục — notice producer → queue class

`host` nghĩa là toast/banner/notice công khai: info mặc định, reward thuần xu/XP là activity, safety tường minh hoặc heuristics cũ là critical. `phone` là mỗi nút notification đã render, info, vẫn giữ inbox. `state` không phải thông báo thoáng qua. Các callsite giữ nguyên source trừ những tệp UI được liệt kê ở phần A.

| Producer / callsite | Route và class |
|---|---|
| `js/act3d/board-boot.js:30` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/club_app.js:65` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/coach/runtime.js:21,52,85,111` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/demo_voice_evidence.js:58,60` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/discover.js:56,122` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/dot3q.js:66,192,369,419,497` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/gfx/veg/season.js:67,99` | state/event callback; not a HUD notice |
| `js/hobby/fish_world.js:36` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/hobby/gear_hint.js:109,110,117` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/hobby/kite_hud.js:11` | touch snapshot: info; PC host toast: info |
| `js/hobby/kite_install.js:51` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/home.js:121,128,160,167,176,224,277` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/interior/index.js:97,124,125,130,148,214,227,241,242,246,249,252,255` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/interior/special/index.js:37,39,115,116,125,225` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/interior/tour-breakfast.js:13,18,19,20,23` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/jobs4/port/pilot.js:41,60` | state/event callback; not a HUD notice |
| `js/jobs4/service/photo_host.js:82` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/life2.js:143,184` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/main.js:184,190,384,675,725,737,754,755,917,973,1141,1163,1471` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/map2/index.js:101,397` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/match4v4/client.js:56,60,72,74,96,108,114,115,116,118,120,125,142,150` | outside activity: snapshot activity, 4 s / actionable 15 s; live score/calibration remains activity state |
| `js/match4v4/view.js:104` | outside activity: snapshot activity, 4 s / actionable 15 s; live score/calibration remains activity state |
| `js/net/net.js:294,619,628,633,956,974,1002,1022,1077,1093,1103,1281,1282,1310,1357,1401,1412,1484,1488,1611,1621,1637,1639,2174,2241` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical; health reminder/warn at 1484/1488: info; chat copy remains chat history |
| `js/npc80/index.js:33,61,79,130,174,175` | state/event callback; not a HUD notice |
| `js/nq/board/ui.js:162` | campus adapter: activity (critical when explicitly marked) |
| `js/nq/classphoto/ui.js:14` | campus adapter: activity (critical when explicitly marked) |
| `js/nq/glue/install.js:81,129,224,233,244,252,292,297` | campus adapter: activity (critical when explicitly marked) |
| `js/nq/interior/controller.js:184` | campus adapter: activity (critical when explicitly marked) |
| `js/nq/visit/keepsake.js:113` | campus adapter: activity (critical when explicitly marked) |
| `js/nq/world/drum.js:53,143,150,154,172` | campus adapter: activity (critical when explicitly marked) |
| `js/nq/world/drum_ui.js:41` | campus adapter: activity (critical when explicitly marked) |
| `js/nq/yard/acts.js:128` | campus adapter: activity (critical when explicitly marked) |
| `js/phone/apps.js:114,117` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/phone/friends.js:71,104` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/phone/moto.js:4` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/phone/npc_contacts.js:40` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/phone/quan.js:106,113,114,121,122,164,166,167` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/phone/registry.js:142` | each rendered notification button: info (inbox history remains owned by phone) |
| `js/phone/wallet.js:123` | port-kit: info; sticky error: critical |
| `js/quests.js:102,114,116,128,140,142` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/ride.js:54,55,114,118,127,154,155` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/schools/signs.js:138,146,149,259,269` | state/event callback; not a HUD notice |
| `js/shared/font_guard.js:120,121` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/shuttle/controller.js:69,70,75,76,77` | rendered shuttle snapshot: activity |
| `js/shuttle/ext_b.js:31,46,54,55,57,129` | rendered shuttle snapshot: activity |
| `js/shuttle/ext_c.js:20` | rendered shuttle snapshot: activity |
| `js/shuttle/registry.js:19,37` | rendered shuttle snapshot: activity |
| `js/tour/stamps.js:58,61,62,70` | port-kit: info; sticky error: critical |
| `js/ui.js:26,32,34` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/ui/account.js:44,212,265,267,319,371,457` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical; legacy save reminder becomes an explicit HUD button via hp:save-due |
| `js/ui/appearance.js:114` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/ui/bench.js:79,159,160,174` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/ui/channel.js:41` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/ui/friends.js:68` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/ui/hud-pc.js:146` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/ui/platform.js:21` | port-kit: info; sticky error: critical |
| `js/ui/port-kit.js:8` | port-kit: info; sticky error: critical |
| `js/ui/share.js:20,107,338,348` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/ui/story3.js:160,235,264` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/ui/story30_breakfast.js:10` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/ui/tour_actions.js:14,23` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/ui/tutorial3_practice.js:92,95,100` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/ui/tutorial3_ride.js:17,18,117,138` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/ui/wheel.js:338` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/v2/npc_meet.js:91` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/v2/street_events.js:156` | street surface snapshot or phone notify: info |
| `js/v2/street_help_ui.js:146,214,249` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/v2/transit.js:210,244` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/v2/world.js:83,90` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/v2/world_objects.js:103,111` | host toast/notice or phone notify: info; pure reward: activity; explicit safety: critical |
| `js/voice/client.js:25,27,44,63,66,74,94,106,108,119,120,124,125,126,135` | state callback -> ui/voice: incoming invitation/error info; speaking/peers remain state |
| `js/ui3/update_notice.js` | persistent owner card: info; 8 s turn, 60 s retry, reading pause |
| `js/ui3/gpu_help_card.js` | persistent details owner: info; 8 s turn, 60 s retry, reading pause |
| `js/ui/voice.js` | invitation/error: info; original answer/end callbacks and explicit expiry withdrawal |
| `js/nq/vase/overlay.js` | milestone toast and caption snapshots: activity; hall/yard counts and confetti remain activity state |
| `js/lm/cau_hoang_van_thu_turnaround.js` | direct rescue status mutation snapshot: critical; original hide timer repaired |
| `js/economy.js` | owned transaction/detail panel state; wallet/action notices use host or port-kit |
| `js/brand.js` | boot recovery is pre-entry UI outside city notification scope |
| `js/entry.js` | linked-account pre-entry UI; original account/modal owner |
| `js/ui/save-character.js` | online save reminder: persistent info card, 8 s turn / 60 s retry, reading pause; original snooze/link actions |

STATUS: GO
