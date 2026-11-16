# NQCLASS1 — lớp 11 THPT Ngô Quyền

Base ghim: `ac3306670e2030e52d5383dc571fad8dd8ba0525`. Nhánh: `mac/NQCLASS1`. E: `/Users/macstudio/hp-world-work/jobs-out/NQCLASS1`. Ngày 16/11/2026.

Đã dựng lại phòng theo survey đã hiệu chỉnh và sáu design sheet chủ dự án trả lời: phòng 7,4 × 7,6 × 3,4 m, 12 bàn dài + 12 băng / 48 chỗ, bục, tường bảng, cửa vòm/cửa đôi, quạt/đèn và các tương tác. Regression mới có 11 ca; toàn nhóm NQ chạy thường và preload đều 694 đạt / 0 lỗi / 10 bỏ qua. Chi tiết selector và giới hạn môi trường ở dưới.

## Kết quả và phạm vi

- Shell: tường vàng, dải trắng, chân tường, nền và trần chia ô 0,6 m; bục walkable 7,4 × 1 × 0,15 m; bảng 3,8 × 1,25 m, đáy 0,8 m. Bàn cô màu teal/mặt gỗ, ghế gấp, TV, loa bánh xe/mic, bình nước, hộp trắng, hai khẩu hiệu, đồng hồ vuông và quạt tường. NPC giáo viên ở y=0,15 m.
- Bàn gỗ dài 2,3 × 0,45 × 0,8 m theo sáu hàng × hai; sáu bàn đầu cửa sổ có đầu cánh bướm và thanh Ø25 mm. Băng riêng 2,3 × 0,28 × 0,43 m, chân V/eo/khe tay và stencil P-11. T2/T3 dùng Standard roughness 0,22; T0/T1 Lambert. Số ghế đi từ lối ngoài vào, assignedSeat giữ cùng kiểu chọn xác định.
- Hai cửa sổ vòm 4 cột cánh, chớp ngoài xanh và kính/song giữa; hai AC; cửa chính hai cánh có ô kính, turquoise trim, ba ô transom và số 11; cửa vòm thứ hai. Sáu quạt ba cánh Ø1,2 m, mười bộ đèn đôi thả 0,45 m; gallery có mười khung sepia tự vẽ (năm motif lặp), đồng hồ tròn.
- Ảnh Bác tái dùng nguyên `assets/nhahat_portrait.jpg`; khung gỗ sáng và mat trắng/caption serif đen vẽ trong atlas. Browser Image vẽ vào canvasTexture được tracker sở hữu, có guard disposed, không nối tải ảnh vào ready. Không dùng TextureLoader; không chỉnh khuôn mặt hay ghi thêm ảnh asset.
- Hành lang chỉ thêm plaque cạnh link lớp 11 và hộp chữa cháy đỏ. Huy hiệu tự vẽ vòng tròn + “100” + “năm”; không sao chép huy hiệu chi tiết, ảnh/cert/poster. Permission: MAC_ATTACH `refs/ngoquyen/LOGO_PERMISSION.md`, scope `corridor_plaque_room11`.
- Chữ vi/en nằm trong content JSON, mint qua contentText; tên hiển thị qua userText(checkBoardText(...)); năm khóa đã kiểm định chỉ chứa chữ số/dấu nối. Mọi canvas/DOM của thay đổi đi qua drawUiText/setUiText. Không sửa checker, ASSETS_SHA, manifest asset hay file asset.

## Tương tác và đường đi

| Nhóm | Hành vi |
|---|---|
| Giữ và làm rõ | Ngồi/đứng; viết tri ân; lau bảng kèm duster trong tay; trò chuyện giáo viên; hai điểm view_exhibit có entriesFor |
| Bục | Bước lên bục bằng grid/heightAt, camera nhìn về lớp, tự rời chế độ khi đi xa |
| Công tắc | Quạt quay/dừng, wind SFX từ clip đã duyệt; đèn đổi màu emissive và mức sáng phòng |
| Cửa | Hai cửa sổ mở/đóng chớp và đổi daylight; cửa chính hai lá xoay ra ngoài, SFX đã có |
| TV/đồng hồ | TV chiếu thẻ từ content/nq/history.json; bấm lại/Esc dừng; hai đồng hồ theo effective in-game time |
| Mic/nước/ngăn bàn | Chuông trường sẵn có, cooldown 30 s; cốc trong tay khi uống; thẻ kỷ niệm tự vẽ một lần/ngày Việt Nam qua localStorage |
| Điểm danh | Ngồi đúng assignedSeat thì cô gọi display name + khóa từ identity; dialog cục bộ, không thêm event mạng |

48 approach ở x=0,6 / 6,7 và z=băng+0,14 đều tới được từ cửa. Khe giữa 0,2 m không đi qua; sit được đưa vào overflow theo C4. Quét grid 0,025 m xác nhận tối đa ba non-sit prompt trong RANGE=1,2 m. Điểm xem tranh ở hai đầu lối sau.

Link lớp→hành lang đã dời sang cửa chính tại (6,875; 2,1), yaw 90; entry grid gần (6,375; 2,125). Sai khác với gợi ý x=7,1 của C4: bước 0,25 làm 7,1 snap thành 7,125, nằm trong biên radius 0,3 m của W=7,4 nên bị chặn. Điểm mới vẫn ở vùng cửa và reciprocal link hoạt động. validateCell hai phòng xanh; validateLinks không có lỗi classroom/corridor. Toàn registry còn đúng lỗi có sẵn `nq_hoi_truong:mc_spot: unreachable point`; `links-base.log` xác nhận trên base, phòng đó ngoài phạm vi.

Controller chỉ thêm hook tick ngay trước renderer.render theo C5. Room tick giữ light baselines bằng WeakMap, dùng object/matrix/typed-array tái sử dụng; chỉ animate khi được render và bật/đang chuyển động. Escape của TV được bắt trước listener rời phòng. Trần ẩn khi camera cao hơn phòng; mặt tranh gallery đặt trước backing gỗ, regression raycast kiểm ink là hit đầu tiên. Hai cánh cửa dùng pivot giữa bề dày và quay đối xứng, scale dương; ca regression kiểm determinant và tâm cả hai lá mở ra hành lang. `door-winding-red.log` đỏ trước sửa, `door-winding-green.log` xanh sau sửa.

## Ngân sách native GPU

GPU trong bằng chứng: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`; mọi browser GPU qua `tools/qa/gpulock.mjs`, ANGLE Metal. `native_cell.mjs`, `before-budgets.json`, `after-budgets.json` lưu tier/GPU và renderer.info.

| TIER | Calls trước → sau (kit) | Tris trước → sau (kit) | Calls/tris GPU sau | Texture bytes trước → sau | Hard gate calls/tris |
|---|---:|---:|---:|---:|---:|
| T0 | 16 → 21 | 5,380 → 8,574 | 21 / 8,574 | 3,211,264 → 7,405,568 | 28 / 9,600 |
| T1 | 16 → 21 | 5,412 → 9,958 | 21 / 9,958 | 3,211,264 → 7,405,568 | 43 / 16,000 |
| T2 | 16 → 22 | 5,684 → 12,350 | 23 / 12,906 | 9,502,768 → 29,425,712 | 58 / 28,000 |
| T3 | 16 → 22 | 5,716 → 12,870 | 23 / 13,434 | 9,502,768 → 29,425,712 | 78 / 40,000 |

Texture bytes là ước tính RGBA base level, không phải process/GPU memory đã đo. Pass trong suốt hai mặt làm T2/T3 có thêm một GPU draw; bảng ghi cả kit và renderer thật. Toàn bộ hard gates C3 giữ nguyên. Atlas ngoài bảng chỉ một texture/draw; desk/desk_bow/bench, fan blades, louvres, door leaves dùng instancing; grilles/rods/ticks/slots lọc minTier trước khi đưa vào kit.

Capture controller thật có giáo viên + procedural player, 30 frame/cảnh:

| Variant lớp | Calls | Triangles | Frame p50/p95 ms | Shadow draws |
|---|---:|---:|---:|---:|
| t1 / __hp.tier=1 | 24 | 11,216 | 16.40 / 22.38 | 0 |
| t2 / __hp.tier=2 | 26 | 14,164 | 16.60 / 21.50 | 0 |
| t3 / __hp.tier=3 | 26 | 14,692 | 15.50 / 19.56 | 0 |
| m1 / __hp.tier=1 | 24 | 11,216 | 16.90 / 20.72 | 0 |

Các frame là khoảng cách render thực tế của capture 30 frame trên máy đang dùng chung, không suy ra GPU duration. Probe standalone có CPU submission ấm khoảng 0,1–0,4 ms; shader compile frame đầu lớn hơn.

## Kiểm thử và gate

| Lệnh / bằng chứng E | Kết quả |
|---|---|
| `node --test --test-concurrency=1 tests/nq/*.test.mjs tests/nq*.test.mjs` / nq-plain-delivery.log | 704 tổng, 694 đạt, 0 lỗi, 10 skip |
| Cùng tập với `--import ./tests/net/register.mjs` / nq-preload-delivery.log | 704 tổng, 694 đạt, 0 lỗi, 10 skip |
| `tests/nq/nqclass1.test.mjs` / golden-regression-delivery-preload.log | 11 đạt; first statement tự nạp register; plain cũng đạt trong nhóm trên |
| Ba ca primary của test mới chép nguyên sang checkout base trong E / regression-base-checkout-primary.log + preload | 3/3 FAIL ở cả hai chế độ trên production/content base: kích thước 9/7,5/4,2; 40 ghế; 2 quạt. Không chép module candidate |
| `readability-emitted.log`, readability-emitted-preload.log | 19 đạt / 0 lỗi ở mỗi chế độ sau chỉnh phép đo bounds atlas thật |
| `node tools/check_i18n_content.mjs --ci` | Exit 0; 167 historical findings trong baseline |
| `node tools/check_i18n_js.mjs --ci` | Exit 0; 9036 historical strict findings, không có finding file mới |
| `node tools/ci_brand_grep.mjs` | Exit 0; content 0 hit / 49 files |
| `planBuild` default + phocang / planbuild-delivery.log | Hai target errors=[] trên code đã commit |
| `node tools/waterbfs.mjs` / waterbfs.log | Exit 0, mọi đích tới được |
| `tools/diag.mjs`, port 0/Metal / diag-native.log + diag-base-native.log | Cả HEAD/base: bất biến gameplay/giao thông sạch; exit 1 vì cùng 7 lỗi 404 asset ngoài checkout |
| NQ14 golden integrity + regression mới / golden-regression-delivery-plain.log + preload.log | 23 đạt, 0 lỗi mỗi chế độ sau capture cuối; NQ14 có 12 ca, đủ 48 ảnh manifest, tám ảnh thay mới đúng byte |
| E10 census / census-committed-final.log | 3 đạt sau thêm đúng một registry row incidental |

Đối chứng đỏ cuối chép duy nhất test mới sang checkout đúng base ghim trong E, chạy plain và preload với ba primary assertions; cả ba đỏ vì dữ liệu cũ, production/content base giữ nguyên. `base-regression-copy.json` ghi đường dẫn và SHA-256; `git status` base chỉ có test mới untracked. `regression-base-primary.log` giữ thêm phép đọc Git blob lịch sử trước đó. Các ca runtime/cleanup/actions xanh chạy builder và installation hiện tại. Body floors trên phone 390 px vẫn ≥8,5 px T<2 / ≥5,5 px T≥2; font body canvas ≥37 /48 px, canvas 1536×512 /3072×1024, grid 6/12 thẻ với fallback 3/8.

## Selector và đối chiếu base/env

Lệnh yêu cầu được chạy với timeout 95 phút và base ghim. Lượt nguyên gốc bị fixture `/proc` trên Mac giữ sống; đã dừng có kiểm PID và thay bằng wrapper E `selector_force_exit.mjs`, chỉ thêm `--test-force-exit` cho child Node test như spec cho phép, không sửa checker. Lượt đầu kết thúc 143 và được thay thế, không cộng vào kết quả sau.

```text
TEST_SELECT_INFO base=ac3306670e2030e52d5383dc571fad8dd8ba0525 changed=18 selected=475/1907 full=no graph_ms=610 parsed=5432 reparsed=4
TEST_SELECT pass=4653 fail=23 files=474 ms=3488659 skip=22
```

Log: `test-select-force-exit.log`; exit 1. Một tệp được loại bằng `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` đúng chính sách Mac. Không chạy full suite. 23 kết quả lỗi được phân loại đủ dưới đây; lỗi được chọn không bị bỏ chỉ vì là test browser, các test hiện có chạy headless theo selector.

| Tệp / số kết quả lỗi | Phân loại và bằng chứng |
|---|---|
| `tests/nx86_mackit_negative_fixture.test.mjs` / 4 | base/env: Linux `/proc`, prctl/subreaper; `base-env-selected.log` tái hiện |
| `tests/v2/i1e_activation.test.mjs` / 1 | base/env: `/proc`; cùng log base ở trên |
| `tests/v2/nx07_migration_scope.test.mjs` / 2; `nx75_migration_fixture_lifetime.test.mjs` / 4 | base/env: supervisor chỉ hỗ trợ Linux; `base-env-linux-final.log` tái hiện đủ 6 |
| `tests/pages/build_pages.test.mjs` / 1 | base/env: asset ngoài phạm vi `assets/art/cde/D_portrait_man_ga.webp` có 10650 thay vì 42648 bytes ở cả hai checkout; `base-env-more.log` |
| `tests/pages/rgclean3g_slice.test.mjs` / 2; `tests/nq/nqname_identity.test.mjs` / 2 | base/env runner: cùng bốn cancellation “Promise resolution is still pending but the event loop has already resolved” ở `transient-base.log`/`transient-current.log`; preload hiện tại 13/0 trong `transient-preload-current.log` |
| `server/test/i1a_economy.test.js` / 1; `server/test/i1e_internal.test.js` / 1 | base/env: `/work` mkdtemp và `/proc/self/task/.../children`; `base-env-server.log` tái hiện đủ 2 |
| `server/test/nx140_gateway_seq_fuzz.test.js` / 3 | base/env: hai assertion minimizedReplay.verified và child-rss-ceiling tái hiện đủ 3 trong `nx140-base.log`; lượt hiện tại riêng còn 2 lỗi, một ca timed/resource dao động, `nx140-current.log`. Không đổi server |
| `tests/e10_hermetic_census.test.mjs` / 1 | Đã sửa: snapshot selector chạy trước registry row incidental; gate hiện tại `census-committed-final.log` 3/0; assertion logic giữ nguyên |
| `tests/pages/rg4b_renames.test.mjs` / 1 | Worker giữ sống sau 7 assertion đã đạt, được SIGTERM sau audit PID; isolated base và current đều 7/0 (`rg4b-base.log`, `rg4b-current.log`) |

Vì golden và registry được chốt sau snapshot selector, đã tính lại đồ thị trên diff sạch: 28 tệp mã/test/knowledge, 489/1907 được chọn, full=no (`selector-delivery.json`). Sau thêm báo cáo là 29 tệp, vẫn 489/1907, không có test mới (`selector-with-report.json`). Chạy bổ sung 17 tệp có trong đồ thị cuối mà không có trong plan 472 tệp trước lượt chạy; đây là delta bảo thủ, có thể trùng ba tệp trong lượt 475. Dùng chính exported runTests và semaphore của selector, giữ nhóm/preload, concurrency 1, force-exit và timeout 95 phút (`selector_delta_run.mjs`).

```text
TEST_SELECT_DELTA added=17 source=final-diff-minus-original-plan no-full-suite
TEST_SELECT pass=153 fail=2 files=17 ms=25097
```

Hai lỗi delta là subtest G5b và assertion cha trong `tests/nx20_hermetic_inputs.test.mjs`: số thực arm64 khác khoảng 2e-16 (`-0.7253087079993067` / `-0.7253087079993069`). Base chạy lại cùng tệp có 24 đạt / 2 lỗi giống hệt (`nx20-base-delivery.log`), phân loại base/env. Không sửa tolerance hay module ngoài WRITE_SET. Mọi NQ/new/changed test đã chạy lại sau code cuối ở cả plain/preload; golden+regression cuối đạt 23/0 mỗi chế độ. Tất cả lỗi deliverable đã sửa; các lỗi còn lại nêu trên thuộc base/env hoặc fixture runner đã đối chứng. Không phát sinh SELECTOR_FULL nên không cần ngoại lệ FULL_SKIPPED.

## Bộ ảnh cho chủ dự án

`E/owner/C_N048.jpg`, `C_N049.jpg`, `C_N050.jpg`, `C_N051.jpg`, `C_N047.jpg`, `C_N052.jpg`: mỗi tấm 2172×650, ba cột ảnh chủ dự án | game T3 | game T1. Hai cột game có raw 1448×1086. Ảnh lớp bật đèn để đối chiếu điều kiện ảnh chủ dự án; hành lang dùng ánh sáng cũ. Caption Việt bằng HTML/canvas, không SVG text. Camera pinhole bảy tham số, fit mốc, eye 1,4–1,9 m, không warp ảnh. Chi tiết projection từng tie trong `owner/capture.json`.

| Ảnh | Ties | RMS px (1448×1086) | Eye m |
|---|---:|---:|---:|
| N048 | 4 | 21.11 | 1.400 |
| N049 | 8 | 39.66 | 1.400 |
| N050 | 4 | 4.22 | 1.409 |
| N051 | 6 | 26.63 | 1.839 |
| N047 | 4 | 55.49 | 1.400 |
| N052 | 4 | 15.09 | 1.400 |

Đã mở trực tiếp đủ sáu sheet và so từng cột game với ảnh kèm. N047 có residual lớn nhất; số 11 ở trên crop, không che giấu sai khác. N052 chỉ fit bounds dedication tương ứng; shell hành lang cũ được giữ theo WRITE_SET, không đại diện dựng lại cửa vòm ngoài hành lang. Vật liệu/phần đầu cánh bướm/vòm là kit thủ tục cách điệu, không tuyên bố giống ảnh từng pixel.

`E/owner/C_tuong_tac/00000.jpg` … `00389.jpg`: 390 frame liên tiếp, 15 fps, 1280×720, JPEG q85, 26 giây cho laptop ghép MP4. Chuỗi controller thật: hành lang→cửa11→ngồi assignedSeat/điểm danh→đứng→quạt→đèn→chớp→gửi lời tri ân→TV→uống→thẻ ngăn bàn. Host dùng createInstallation và proceduralActor fallback sẵn có. Chín action trong ledger đều ok; stand được gọi riêng và kiểm true. Không page error. Prop cốc gắn đúng actor. Đoạn uống (frame 00320–00354) dùng riêng camera bằng chứng ở mắt 1,6 m, FOV 55, nhìn người chơi từ phía bình nước; frame 00330 thấy rõ cốc. Chỉ góc quay được đổi, action/controller/actor/prop giữ thật; metadata trong capture.json. Camera mặc định vẫn dùng cho các đoạn khác. props-regression-plain.log/preload.log xác nhận cốc và duster đều visible và thuộc cây nq-player, mỗi lượt 11/0; toàn NQ cuối cũng kiểm lại.

`owner-integrity.json` giải mã 408 JPEG (390 frame + 6 sheet + 12 raw tier), đúng kích thước, không thiếu số frame. `owner/interaction-contact.jpg` và các frame đại diện 00080/00245/00330 đã mở; các frame 00160/00375 cũng đã xem trong lượt trước. Contact và frame 00330 đã mở lại sau góc quay uống cuối. Đây là kiểm video lấy mẫu, không tuyên bố đã xem tay mọi frame. `visual-self-check.json` ghi rõ từng ảnh, RMS, khác biệt và phạm vi host; `owner/C_tom_tat.txt` có đúng 12 dòng tiếng Việt.

## Golden và giới hạn capture

Đã chạy nguyên gốc `tools/qa/nq/tour_nq.mjs --record`: bốn boot không vào được room vì local thiếu N1_Nam.glb và các GLB/clip bên ngoài (`goldens.log`, `goldens/boots.json`). Lượt adapter điều hướng full-city vẫn cùng nguyên nhân (`goldens-direct`). Không sửa source tool hay thêm asset thay thế.

Bản adapter trong E (`tour_scoped_capture.mjs`, nguồn được ghi lại) giữ shot/crop/UI/font/budget/performance audit của tour gốc, chỉ thay host/bootstrap và điều hướng vào installation/controller thật với proceduralActor. Native Metal qua gpulock: `goldens-scoped-delivery/summary.json` pass=true, 8/8 shot, bốn boots, findings=[]. Đây là bằng chứng scoped room, không nhận là full-city/N1 tour đã đạt.

Tám ảnh thay mới dưới tests/nq/goldens gồm lớp và hành lang ở t1/t2/t3/m1. Manifest chỉ đổi sha256/bytes của tám dòng. Theo C6 và nq14_tour:26, mọi metadata assetsSha vẫn ghim lịch sử `0120be106238e95d8db230ce960061a1defa15ec`; ASSETS_SHA live giữ nguyên `9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e`, ghi riêng trong capture. Metadata ghim không được dùng để nhận capture hiện tại chạy bộ asset lịch sử.

Âm thanh được nối đến các ID đã duyệt (`sfx-fan`, `sfx-shutter`, `sfx-tea`, `sfx-book-open`, `sfx-button`) và chuông NQ hiện có; chưa chứng nhận nghe được clip trong checkout thiếu binary. Giới hạn full-city/audio không phải lỗi mới do deliverable; diag đối chứng base có cùng lỗi 404. Không có feature còn dựng dở; raise hand/multiplayer seating được hoãn đúng yêu cầu.

## Test oracles updated

Mọi thay đổi dưới đây phục vụ quyết định owner 16/11/2026 + CLASS_SURVEY §2–3, và các correction C1/C3/C4/C6 nêu tại từng dòng. Không xóa test, không hạ phone floors/hard budgets hay đổi assertion feature ngoài lớp/plaque. Vị trí là dòng ở tree cuối.

| File:line | Trước | Sau | Quyết định |
|---|---|---|---|
| `tests/nq/nq02_rooms.test.mjs:29` | Grid thử coi mọi collider là tường | Grid thật, radius 0,3 / bước 0,25, hỗ trợ platform/heightAt | C4 + bục owner 16/11 |
| `tests/nq/nq02_rooms.test.mjs:53` | 40 chỗ tới được | 48 chỗ tới được | owner 16/11, C4/C6 |
| `tests/nq/nq02_rooms.test.mjs:71` | 9 × 7,5 × 4,2 | 7,4 × 7,6 × 3,4 | survey §2–3, owner 16/11, C6 |
| `tests/nq/nq02_rooms.test.mjs:84` | 20 bàn / 40 ghế rời | 12 bàn / 12 băng | BanGhe + owner 16/11, C6 |
| `tests/nq/nq02_rooms.test.mjs:86` | Khoảng giảng dạy ≥ 0,9 m | ≥ 0,8 m | MatBang + owner 16/11, C6 |
| `tests/nq/nq02_rooms.test.mjs:87` | Lối sau ghế ≥ 0,9 m | Sau băng ≥ 0,6 m; tiếp cận qua hai đầu | owner 16/11, C4/C6 |
| `tests/nq/nq02_rooms.test.mjs:88` | seat_01…seat_40 | seat_01…seat_48 | owner 16/11, C6 |
| `tests/nq/nq02_rooms.test.mjs:89` | 40 ID duy nhất | 48 ID duy nhất | owner 16/11, C6 |
| `tests/nq/nq02_rooms.test.mjs:90` | 5 hàng × 4 bàn đôi | 6 hàng × 2 bàn dài | MatBang/BanGhe + owner 16/11, C6 |
| `tests/nq/nq02_rooms.test.mjs:93` | Hai lối ngoài ≥ 0,9 m | Lối cửa sổ 1,2 m / phía cửa 1,4 m | survey + owner 16/11, C4/C6 |
| `tests/nq/nq02_rooms.test.mjs:94` | Mọi khoảng giữa bàn ≥ 0,9 m | Khe giữa đúng 0,2 m, không đi qua | owner 16/11, C4/C6 |
| `tests/nq/nq02_rooms.test.mjs:96` | 2 chỗ/bàn, số tăng theo x | 4 chỗ/băng, số từ lối ngoài vào | owner 16/11, C4/C6 |
| `tests/nq/nq02_rooms.test.mjs:98` | Seat y > 0, ghế rời | y = 0,43; approach x=0,6 / 6,7; yaw 180 giữ nguyên | owner 16/11, C4/C6 |
| `tests/nq/nq02_rooms.test.mjs:150` | Instance 20 / 40 | Instance 6 / 12 | owner 16/11, C3/C6 |
| `tests/nq/nq02_blackboard.test.mjs:62` | 1024×512 / 2048×1024 | 1536×512 / 3072×1024 | owner 16/11, C1 |
| `tests/nq/nq02_readability.test.mjs:63` | 6–12 / 12 thẻ | 3 hoặc 6 / 8 hoặc 12 khi cần fallback | owner 16/11, C1 |
| `tests/nq/nq02_readability.test.mjs:86` | Canvas góc học tập riêng | Tile logic 512×512 trong atlas chung, font 76/80 và copy đầy đủ giữ nguyên | owner 16/11, C3 |
| `tests/nq/nq02_readability.test.mjs:97` | Tìm canvas giấy riêng | Tìm tile classroom, giữ hai giấy hành lang | owner 16/11, C3 |
| `tests/nq/nq02_readability.test.mjs:110` | Camera đọc ở cửa phòng cũ | Camera ở điểm gallery phía sau theo thiết kế; sàn 9 px giữ nguyên | owner 16/11, C4 |
| `tests/nq/nq02_readability.test.mjs:111` | Bounds canvas face riêng | Bounds đo từ tam giác atlas/UV thật, không dùng hằng bounds | owner 16/11, C3/C4 |
| `tests/nq/nq02_readability.test.mjs:156` | Hành lang: 15 calls; lớp: 16 calls, 5380…5716 tris | Hành lang: 18 calls, 3370/3482/5862/5974 tris; lớp: 21/21/22/22 calls, 8574/9958/12350/12870 tris | plaque + furniture owner 16/11, C3/C6; hard budget giữ nguyên |
| `tests/nq/nq02_readability.test.mjs:201` | Canvas 512 riêng cho góc học tập | Tile từ atlas; căn giữa, font 76 px và fits giữ nguyên | owner 16/11, C3 |
| `tests/nq/nq02_readability.test.mjs:224` | Tìm canvas bảng 2:1, 1024/2048 | Canvas bảng 3:1, 1536/3072; sàn 8,5 / 5,5 px giữ nguyên | owner 16/11, C1 |
| `tests/nq/nquifix_ui.test.mjs:137` | Fixture tâm bảng (3,95; 0,3) | (4,5; 0,25), vẫn kiểm hysteresis 120–135° | BucGiang + owner 16/11, C6 |
| `tests/nq/nquifix_ui.test.mjs:267` | Spawn cũ đo orbit ngay | Spawn cửa mới ở gần bảng; nhìn về lớp để đo orbit không focus | owner 16/11, C4/C6 |
| `tests/nq/nquifix_ui.test.mjs:268` | Clamp x/z = 7,5 / 6 | 5,9 / 6,1 = W−1,5 / D−1,5 | owner 16/11, C6 |
| `tests/nq/nquifix_ui.test.mjs:269` | Orbit 12,42 | 10,488 = 1,15 × 7,6 × 1,2 | owner 16/11, C6 |
| `tests/nq/nquifix_ui.test.mjs:280` | Quay xa bảng bằng yaw 0 | yaw −90 do bảng/cửa đã dời; mọi assertion HUD/fov giữ nguyên | owner 16/11, C4/C6 |
| `tests/nq/goldens/manifest.json:19` + `tests/nq/goldens/m1/nq_hanh_lang.png` | 16136 bytes / hash cũ | 16770 bytes / hash native mới; dimensions/assetsSha giữ nguyên | owner 16/11, C6 (8 ảnh) |
| `tests/nq/goldens/manifest.json:41` + `tests/nq/goldens/m1/nq_lop_hoc.png` | 28571 bytes / hash cũ | 25716 bytes / hash native mới; dimensions/assetsSha giữ nguyên | owner 16/11, C6 (8 ảnh) |
| `tests/nq/goldens/manifest.json:151` + `tests/nq/goldens/t1/nq_hanh_lang.png` | 16985 bytes / hash cũ | 18273 bytes / hash native mới; dimensions/assetsSha giữ nguyên | owner 16/11, C6 (8 ảnh) |
| `tests/nq/goldens/manifest.json:173` + `tests/nq/goldens/t1/nq_lop_hoc.png` | 33657 bytes / hash cũ | 28566 bytes / hash native mới; dimensions/assetsSha giữ nguyên | owner 16/11, C6 (8 ảnh) |
| `tests/nq/goldens/manifest.json:283` + `tests/nq/goldens/t2/nq_hanh_lang.png` | 16362 bytes / hash cũ | 18127 bytes / hash native mới; dimensions/assetsSha giữ nguyên | owner 16/11, C6 (8 ảnh) |
| `tests/nq/goldens/manifest.json:305` + `tests/nq/goldens/t2/nq_lop_hoc.png` | 34280 bytes / hash cũ | 29139 bytes / hash native mới; dimensions/assetsSha giữ nguyên | owner 16/11, C6 (8 ảnh) |
| `tests/nq/goldens/manifest.json:415` + `tests/nq/goldens/t3/nq_hanh_lang.png` | 16370 bytes / hash cũ | 18125 bytes / hash native mới; dimensions/assetsSha giữ nguyên | owner 16/11, C6 (8 ảnh) |
| `tests/nq/goldens/manifest.json:437` + `tests/nq/goldens/t3/nq_lop_hoc.png` | 34280 bytes / hash cũ | 29126 bytes / hash native mới; dimensions/assetsSha giữ nguyên | owner 16/11, C6 (8 ảnh) |

## Incidental

`tests/e10_hermetic_census.test.mjs:28`: thêm một CENSUS_ALLOW registry row cho test mới đọc Git blob lịch sử khi NQCLASS1_BASE=1. Lý do: census input mới do file mới tồn tại. Một dòng, không đổi assertion logic; được phép theo CENSUS INCIDENTAL của job. Gate census chạy lại 3/0.

## Commit và kiểm phạm vi

- `db8df8a9d` — Dựng lại lớp 11 theo ảnh và thêm tương tác nội thất.
- `ab9f35daf` — Sửa cắt trần, mặt tranh và hiển thị thẻ kỷ niệm lớp 11.
- `a32bbc18c` — Cập nhật tám ảnh chuẩn lớp 11 và hành lang bằng GPU Metal.
- `762a9bac6` — Đo độ đọc chữ từ mặt atlas thực của góc học tập.
- `d53d0e9c0` — Kiểm chứng cốc nước và khăn lau gắn theo người chơi.
- `a631cfc10` — Sửa hai cánh cửa dùng phép quay dương khi mở ra hành lang.
- `d5f29cac1` — Chốt ảnh chuẩn native sau sửa chiều mở cửa lớp 11.

Code chỉ chạm WRITE_SET, cộng registry census một dòng đã nêu. kit/contract/event types không cần sửa. controller đúng một dòng tick. KNOWLEDGE có mẫu kit/atlas/interaction/camera mới. Bằng chứng/script/camera fit và base comparison worktree nằm trong E. Thư mục mkdtemp tổng hợp của riêng lượt test đã dừng (`jobs-out/rgclean3m-plans-Hdm3Un`) được chuyển nguyên vào E/fixture-leftovers, có provenance/hashes; không xóa temp của job khác. Chốt xong trước checkpoint T+170, không còn hạng mục đang dựng. Các lệnh dài có timeout; selector có timeout 95 phút. Không cài/fetch, push/deploy/release, đổi ASSETS_SHA hay tạo ảnh/GLB trong assets. Không dùng child agents. Mọi tín hiệu thủ công (SIGSTOP/SIGTERM/SIGCONT) chỉ nhắm PID đã kiểm ancestry về session shell exec-replaced-by-timeout và cwd trong worktree, có `owned-stop-audit.json` và `owned-original-stop-audit.json`; không dùng tín hiệu theo tên/port/base, không đụng job khác.

STATUS: GO
