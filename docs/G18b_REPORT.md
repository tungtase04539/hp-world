# G18b — xuất thân, giờ đầu, sổ truyện và bản solo (2026-11-05)

Base thực tế của hộp: `d06eb179a34b5ab82354a60ee7b16632566d6614` (`base`, snapshot riêng). Đã đọc primer trước, CLAUDE.md, phần KNOWLEDGE liên quan, các đầu vào GDD/BUILD_PLAN/OWNER_DECISIONS và D1 §11. G18a có đủ nội dung, bộ chuyển đổi và quy tắc dùng chung; báo cáo kết thúc `STATUS: GO`. G0b đã có hook. G18c, G20 và G2 chưa có trong snapshot; công việc không phụ thuộc vào phiên server song song.

Lịch sử hộp chỉ chứa một commit snapshot, nên `git log -p` cho quest3 cho thấy toàn bộ tệp ban đầu, không có các commit G18a gốc. Đã đối chiếu tên/export và báo cáo với mã thực tế; bản chụp lịch sử ở `quest3_history.txt`, `base_quest_diff.txt`. Worktree so sánh là `/work/base`, cùng base SHA. Không sửa các tệp G0/G13/G18a/G18c, nội dung truyện, main, phone launcher hay test cũ.

## Contracts used

| Nơi dùng | Hợp đồng đã dùng nguyên bản |
|---|---|
| Loader | Manifest `content/v2/origin/story_files.json`; `convertChapter`, `convertSide`, `convertTasks`; URL tương đối và `AbortSignal.timeout(5000)` |
| Xuất thân solo/picker | `originRow`, `bonusGroups`, `originBonusActive`, `starterItems`; metadata origins và cân bằng từ economy/jobs |
| Facts/điều kiện | `LEGACY_MAPS.jobs`, `rankOf`, `chapterGates`, `stateEventForStep`, `busEventForStep`; trường chưa có dữ kiện là `null` |
| Cờ truyện | `setV2StoryFlag`, `v2StoryFlags`; không thay quy tắc cờ story2 cũ |
| Lương việc phố | `taskPay` gọi `shiftPay`/`dailyCap`, ngày `vnDay`; không chép công thức lương |
| Sổ và hành động | `LEGACY_SIDE_ARC`, `chapterQuestId`, `sideQuestId`, `GROUP_IDS`; `eligible`, `advance`, `storyIntent`, `pinStoryDialogues`, `createStoryPresence`, `questNpcPublicPoints` |
| Phone G0b | Export chính xác `mount(host, ctx, params)`; trả disposer. Không thay declaration `origin`/icon `guide` |
| HTTP | `GET /v1/origin`; `POST /v1/origin/choose` với đúng `{origin, reqId}`; Bearer, u16 mới mỗi thao tác; 409 đọc lại lựa chọn đã lưu; 404 không mở picker và chỉ log một lần, kể cả body không phải JSON |

Loader có một promise cho mỗi đối tượng content, chống gọi đồng thời và trùng ID. Đọc 66 JSON: manifest, 5 bảng quy tắc, 12 chương, 40 truyện phụ, 8 tệp việc phố. Chuyển đủ 227 quest và 635 đoạn thoại; giữ 2.460 dòng gốc theo converter G18a. Trong dot3q, nạp các container legacy còn thiếu trước khi nối v2. Solo dùng catalog đã nối; online vẫn dùng catalog/progress của server, chỉ dùng nội dung công khai cho nhãn/điều kiện/thoại, không tự cấp tiến độ.

Solo lưu trong đúng key `hp3d.quest3.v1`, chỉ thêm nhánh `v2` khi chọn: origin, chosenAt, items, playedS, legacy; khi nhận việc phố thêm các receipt `v2.earnings`. Không có key localStorage mới; pack/unpack nguyên byte mã base. Nạp và xuất lại save hiện hành không có v2 giữ nguyên chuỗi; chỉ tiêm provider cũng không ghi save. Chọn không đổi ví; mọi onboarding chưa xong đều qua `act({type:'skipAll'})`, dùng cơ chế bốn starter item cũ đúng một lần.

Played time dùng clock tiêm vào, chỉ cộng khoảng visible + running liên tục, mỗi khoảng không quá 30 giây; bỏ toàn bộ khoảng treo dài hơn 30 giây. Flush khi đủ 30 giây, ẩn tab, pagehide hoặc destroy; cửa sổ 10 giờ gọi nguyên `originBonusActive`.

## Follow-ups for G18a/G18c/G0

| Khoảng trống thực tế | Fallback trong G18b / việc chủ sở hữu cần nối |
|---|---|
| **Nguồn cờ** | Một helper `clientV2Enabled(ctx)` trong dot3q: ưu tiên giá trị đồng bộ `ctx.v2.getV2Enabled()`; nếu hook import chưa xong thì dùng đúng `params.get('v2') === '1'` của main, cộng `ctx.v2.buildFlag === true` theo CONTRACTS. Quyết định được chốt trong `start()`. Helper không import v2. Main hiện chỉ kích hoạt hook bằng query; build bật sẵn cần G0 nối boot tương ứng. |
| **Registry instance** | Main đặt module namespace `m` vào `gameCtx.v2`, không đặt instance trả từ `m.init(gameCtx)`. Namespace không export `registerSolo`/`solo`. G18b đăng ký nếu phương thức có sẵn và luôn công khai adapter tại `ctx.v2Origin` cùng `ctx.v2StoryData`; không tạo registry rời hoặc gọi init lại. G0 cần công khai instance để G2 đọc `solo('origin')`. |
| **G20 chưa có** | Không có `js/v2/solo/wallet.js`; nhận tiền qua trường wallet hiện hành, cap ví cũ và cùng transaction save với receipt/claim. G20 cần nối API ví thống nhất; không tự đoán chữ ký API chưa tồn tại. |
| **Ledger/ngày đầu solo** | Base có XP/level jobs3 nhưng không có sổ lương job theo ngày/ca hay first-play timestamp chuẩn. Chỉ cộng receipt việc phố đã lưu trong ngày; dùng `firstPlayedAt` nếu có, nếu thiếu lấy `v2.chosenAt` cho cap giai đoạn đầu. `minutesWorkedToday=0` vì không có bộ đếm ca. T10 chỉ ghi paid/completedAt, không ghi receipt số tiền trong sổ lương; các ví life/quest legacy cũng không có sổ nguồn lương chung. Không suy tiền từ số dư. G2/G20 cần cung cấp các nguồn này trước khi khẳng định parity ledger đầy đủ. |
| **Facts khác rank** | Chưa có adapter solo về sở hữu, quan hệ, chất lượng, danh tiếng, shop; giữ null và đóng điều kiện. Không có XP key G2 để đọc. `observeBus` là điểm nối receipt solo đã commit của adapter sau này; không coi click/chụp ảnh là bằng chứng. |
| **NPC/địa điểm** | G18a đã ghi 61 NPC không có điểm legacy và 14/25 near chưa ánh xạ. Giữ nguyên target/cổng đóng. Chú Thắng **đã** ánh xạ hợp lệ sang `sau_bien3` ở `port` qua converter; ở vị trí spawn hiện tại nút bắt đầu bị khóa do chưa tới chỗ hẹn. Bước goto tiếp theo `cổng cảng` vẫn là `v2.unmapped.ch0_tho_cang.s01.step1`; không thay Cảng Hoàng Diệu bằng Cảng Hải Phòng hoặc đặt tọa độ giả. G12/world và G18a phải cung cấp các neo còn thiếu. |
| **UI story3 không hiểu v2** | Tệp ngoài allowlist lọc loại bước và kiểm eligible thiếu v2Origin/v2Gate. `createV2StoryView` trong module sổ là lớp DOM mỏng cho v2; mọi hành động vẫn gọi quest3 solo/qnet hiện hành, giữ definition/version/claim và pin toàn bộ đoạn thoại. 18 cảnh Linh vẫn gọi openStory/UI cũ. Không tạo reducer hay engine mới. |
| **Auth phone** | G0b không đưa session/request generic lên context. Tái dùng `createSession` + `resolveServer`, cơ chế storage/refresh-lock sẵn có, kiểm account trước/sau await; không tạo account hay key auth mới. G0 có thể công khai helper dùng chung để bỏ việc tạo facade session thứ hai. |
| **G18c/route shape** | G18c chưa merge, vì vậy không có khác biệt route thực tế để đối chiếu. Fake-fetch kiểm đúng contract trong giao việc. Online gate dùng `data.v2Gates` nếu server cung cấp; thiếu thì đóng. I1/G18c cần xác nhận shape snapshot/gates và live auth/catalog/claim. Không dùng v2Gates do client gửi làm authority. |
| **G0 test purity** | Scanner không đệ quy, đọc thư mục story như tệp và ném EISDIR. Giữ nguyên test; G0 cần sửa scanner trong phần việc của mình. |

## First-hour truth table

`justChosen` là trạng thái chuyển tiếp trong bộ điều khiển, không phải trường gửi HTTP hay save.

| Cờ/tình huống | `firstHourStep` | Hành vi |
|---|---|---|
| v2 tắt, mọi trạng thái | none | Giữ coach/onboarding/story30/phone như base; người mới tự mở story.1.1 |
| v2 bật, người mới chưa chọn | picker | Sau xác nhận ngoại hình, copy người mới |
| Người mới vừa chọn một trong sáu origin | ch0 | `openStory(v2story.ch0_<origin>.s01, true)` |
| Legacy chưa chọn, lần vào v2 đầu | picker | Copy người cũ + xác nhận một lần; chọn xong không tự mở truyện |
| Picker đã được đánh dấu hiển thị trong state điều khiển | none | Không tự mở lại |
| Đã có origin từ save/server | none | Không tự mở ch0 lại, onboarding cũ bị ẩn |
| Online chưa đọc được state / route 404 | none | Không mở picker; 404 log một lần |
| POST 409 | none | Đọc lại và hiển thị origin đã lưu, không chạy ch0 |

Đã kiểm đủ sáu ID ch0, online/solo, legacy/returning, chọn cũ, xung đột và 404. Trường hợp người quay lại chưa có save quest dùng `spawnAtStation === false` của onboarding base để giữ copy/xác nhận người cũ. Coach không sửa: runtime storyMode chỉ đưa bài học khi `ctx.storyChapter === 1`; picker mới không bị trỏ tới Linh/T10. Runtime không nhận catalog thay thế nên việc đổi bài coach thuộc phiên sau. Riêng trường hợp getter localStorage bị chặn và đã phục hồi dưới v2, không khởi tạo resident coach vì constructor ngoài allowlist cũng đọc getter không có try/catch; picker/solo vẫn tiếp tục trong memory.

## Solo/server parity results

Test đưa cùng facts vào adapter và G18a `chapterGates`, cùng event vào `advance`; so toàn bộ progress, step/status/eventIds. Có receipt legacy job chuẩn hóa qua `busEventForStep`, cửa sổ bonus đủ mọi job tại trước/đúng/sau 10 giờ, cờ lựa chọn loại trừ qua setter G18a. Việc phố so số tiền với `shiftPay` cho cùng rank, payMinutes×60, quality=1, earnedToday, cap/age; kiểm replay không trả tiền lần hai và giảm sau cap ngày. Đây là parity quy tắc thuần; chưa phải chứng minh ledger server thật khi G18c/G2/G20 chưa có.

Hai đường không provider và có provider nhưng chạy quest legacy cho story.1.1/daily cho digest giống base: `eb9ad947eab30b281f1134a06a2b839068bb45d06e07b5b310d2b26f355b7350`. Capture thực từ `/work/base` nằm ở `legacy_base_observations.json` và script `capture_legacy.mjs`. Có kiểm storage get/set bị chặn và cả getter localStorage ném lỗi: dot3q chỉ cho phép fallback qua cùng helper cờ v2, rồi provider giữ tiến độ trong memory. Không opt-in vẫn ném đúng exception base; nhánh không provider giữ kết quả quota cũ.

## Base failure lines

Bốn tệp mới đã được chạy trong worktree base, không mang production mới sang. Các dòng nguyên văn (`new_red_base.txt`):

```text
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/v2/story_book.js' imported from /work/base/tests/v2/g18b_book.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/v2/origin.js' imported from /work/base/tests/v2/g18b_flow.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/phone/origin.js' imported from /work/base/tests/v2/g18b_picker.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/v2/story_content.js' imported from /work/base/tests/v2/g18b_solo.test.mjs
```

Lỗi kế thừa, giữ nguyên assertion và test:

```text
✖ shared modules stay pure, frozen exports and no live imports
Error: EISDIR: illegal operation on a directory, read
✖ E10 every pinned Git, host or box input declares its environment contract
AssertionError [ERR_ASSERTION]: Ungated external inputs:
tests/gfx_street_data.test.mjs: box default path
✖ E15 allowed shader statements are pinned; interfaces and texture reads equal base
+ 'uniform float dispersion;'
+ 'uniform float retroreflectivity;'
```

## Suite results

| Lệnh / bằng chứng | Kết quả |
|---|---|
| Base `node --test tests/v2/*.test.mjs` — v2_base.txt | 113 test: 112 đạt, 1 lỗi G0 EISDIR |
| Final cùng lệnh — v2_final.txt | 137 test: 136 đạt, đúng 1 lỗi G0 EISDIR |
| Bốn tệp G18b — targeted_final.txt | 24/24 đạt |
| Final G18b + quest3_contract/onboarding3_adapter/story2_fixes/coach* với net preload — targeted_final.txt | 54/54 đạt, gồm 30 test legacy |
| Whole client root/net — tests_final.txt | 2.634 test: 2.509 đạt, 2 lỗi, 115 skip, 8 TODO; không lỗi mới |
| Hai tệp lỗi client chạy lại ở base, cùng preload — client_failures_base.txt | 19 test: 17 đạt, đúng hai lỗi E10/E15 giống final |
| Bốn tệp mới chạy base — new_red_base.txt | 0/4 file đạt, đều thiếu module mới như trên |

Whole client chạy nền đúng một lần sau commit nhóm 1–2, bằng `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs tests/net/*.test.mjs > /work/evidence/g18b/tests_final.txt`. Các test quest3_http, story3_schedule, ov8a_completed_story nằm trong lượt này và đạt. Sau các sửa nhỏ vòng đời/layout/returning/storage-denied, chạy lại nhóm bị ảnh hưởng 54/54; không chạy lại toàn bộ để tiết kiệm theo yêu cầu. Có một lệnh targeted ban đầu thiếu net preload nên coach_world không resolve được three; giữ log `targeted_without_loader.txt`, lệnh đúng phía trên đạt. Không cài gói. Không chạy server suite vì không sửa server.

## Smoke results + screenshot list

**Đạt**, 17:58:10–18:03:43 UTC: đúng một Chromium 156.0.8078.73, hai game navigation, profile/context mới cho mỗi lượt, chặn service worker. Script `/work/evidence/g18b/smoke.mjs` dùng cờ launch/ready/appearance/solo của game-shot: `/usr/bin/chromium`, `--no-sandbox --disable-dev-shm-usage --use-angle=swiftshader --enable-unsafe-swiftshader`, `?quality=lite&qa=1&server=off`. Phiên smoke chạy trên runtime commit `c4d7827`. Sau smoke bổ sung nhánh khôi phục riêng khi browser từ chối getter localStorage, có test property-denied và đối chứng exception base; bộ điều khiển cũng chấp nhận picker tiêm vào không trả disposer, được kiểm riêng; không thêm game load. Nhánh storage thông thường đã được smoke trước đó.

| Lượt | Bằng chứng |
|---|---|
| Không v2, 640×360 | Đã vào solo; `story3-panel.dataset.questId=story.1.1`, coach cũ nhắc đi quanh quảng trường. Không request `js/v2/`, `js/shared/v2/`, `js/phone/origin.js`, `content/v2/`; 0 pageerror/console error/request JS-GLB hỏng. Story ở compact mode như base, ảnh thấy coach/world. |
| v2, profile mới 390×844 | Title đúng người mới, carousel có 6 card 300×420, nút 56px, document width=390. Sau resize PC: dialog 920×640, 6 card 172×236, detail 312. ArrowRight đồng thời chọn/focus Dân chài. Landscape 844×390: card 200×150, document width=844. Quay về portrait rồi chọn Thợ cảng thành công. |
| Sau chọn | Mở `v2story.ch0_tho_cang.s01` / “Trước cổng cảng”; save origin tho_cang, wallet 150000, onboarding finished, đúng 4 starter entitlements. Đây là mở cảnh, chưa hoàn thành cảnh; không bấm được start từ spawn xa NPC. |
| Sổ ở 1280×800 | DOM có Chương / Truyện phụ / Việc phố hôm nay, đúng ch0_tho_cang + ch1…ch6, đúng 18 cảnh Linh; width=1280, không cuộn ngang trang. |

`smoke.json` ghi 0 pageerror, 0 console error, 0 HTTP lỗi, 0 JS/GLB request hỏng ngoài hủy tải và 0 URL GLB có lần fetch cuối lỗi cho cả hai lượt. Raw failed của lượt đầu có một `ERR_ABORTED` cho lechan.glb ở teardown context; giữ nguyên trong log, không tính là asset lỗi khi đang chạy. Số radio trong phép đếm toàn document là 9 vì gồm 3 radio ngoại hình còn trong DOM; mảng card của picker có đúng 6. Đã xem cả 5 PNG, ảnh không trống:

- `01-off-story.png` — flow/coach cũ, 640×360.
- `02-on-picker-mobile.png` — picker mới, 390×844.
- `05-on-picker-pc.png` — grid/detail và lựa chọn bằng phím, 1280×800.
- `03-on-ch0-mobile.png` — ch0 Thợ cảng, 390×844.
- `04-on-book-pc.png` — sổ truyện/điều kiện mở chương, 1280×800.

Cả hai lượt và từng ảnh ghi `__hp.tier=1`, `__hp.gpu=ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`. Chỉ là bằng chứng chức năng; thời gian ready không dùng đánh giá hiệu năng.

Phần assertion `tools/diag.mjs` được tái dùng nguyên body trên trang smoke đầu, gọi thật `checkHerokit`, thay close bằng no-op và exit bằng trả kết quả để không thêm Chrome/load. `diag_reused.txt`: không lỗi entity/traffic/JS, chỉ thiếu file đã có sẵn ở base `audit/herokit_keep_v1.json`; 718/718 hero khớp, hash 7883dcf1. Đây là probe cùng body, **không** tuyên bố launcher `node tools/diag.mjs` standalone đã đạt. Giữ gate host có đầy đủ audit input/GPU thật.

`node tools/waterbfs.mjs` đã chạy: 5/5 đích tới được, `water_final.txt`. Ảnh debug của tool nằm ngoài repo, không đưa vào patch. Gate diag standalone/GPU thật vẫn thuộc host merge gate.

## GDD/D1/spec disagreements

- D1 đề xuất family glyph + O1–O6; giao việc xác nhận chưa có và yêu cầu panel bg-deep trống, không vẽ art/icon/emoji. Đã theo giao việc.
- D1 bảng cũ ghi nhóm đơn cho văn phòng và nhắc `bonusGroup`; G0 economy + giao việc là nguồn đúng, dùng `bonusGroups`: **Dịch vụ và Ẩm thực**. Tỷ lệ, giờ bonus và tiền đầu đều đọc bảng.
- D1 đặt card sau chọn trong Cài đặt › Hồ sơ nhân vật và không đặt app trên grid. Launcher/settings ngoài allowlist: giữ declaration G0b, app origin hiện card chỉ đọc đúng câu; còn phải chuyển placement sau.
- D1 landscape vừa yêu cầu card 200×150 theo grid 3×2 vừa chia 55/45 ở màn 844px. Không đủ rộng để cả 3 cột + detail hiện trọn cùng lúc; giữ kích thước card/grid, cho scroll trong vùng chọn; không nới chiều ngang trang.
- GDD giờ đầu thay T0–T13, trong khi UI story3 hiện không hiểu v2 và NPC ch0 thiếu neo. Đã thay luồng vào/panel, mở cảnh v2 qua lớp DOM mỏng và đóng tương tác thiếu neo theo G18a; không đổi definition/ID hoặc bịa điểm để vượt cổng.
- Không đo hay suy hiệu năng từ Chromium CPU. Tất cả ảnh/số tier-gpu trong hộp chỉ làm bằng chứng chức năng.

## git diff --name-status base

`git diff --name-status d06eb179a34b5ab82354a60ee7b16632566d6614` (bao gồm báo cáo/KNOWLEDGE ở commit cuối):

```text
M	KNOWLEDGE.md
A	css/v2/origin.css
A	docs/G18b_REPORT.md
M	js/dot3q.js
A	js/phone/origin.js
M	js/quest3_solo.js
M	js/quest3_solo_tutorial.js
A	js/v2/origin.js
A	js/v2/solo/origin.js
A	js/v2/story_book.js
A	js/v2/story_content.js
A	tests/v2/g18b_book.test.mjs
A	tests/v2/g18b_flow.test.mjs
A	tests/v2/g18b_picker.test.mjs
A	tests/v2/g18b_solo.test.mjs
```

Chỉ A trong allowlist và M đúng các tệp được phép. Không có dependency, asset, generated data, symlink hay tệp cấu hình bị cấm trong patch. Các commit nhóm triển khai: `110d7cd`, `9344c74`, `39ebaf8`; sửa rà soát trước smoke `c4d7827`. Mọi commit có trailer tác giả yêu cầu; không squash/amend/push. Toàn bộ bằng chứng nằm ở `/work/evidence/g18b/`, dưới 20 MB; không đưa ảnh/log lớn vào repo.

## Left for later

G14/D1 visuals và minh họa O1–O6; G2/G5/G6/G9/G16 tiêu thụ item xuất thân; registry instance và ví G20/ledger solo; neo NPC/world và facts đã nêu; coach v2 khi runtime nhận cấu hình; card chỉ đọc trong settings; I1 online end-to-end, gates snapshot và auth server thật; host diag với đủ audit input và review GPU thật. Các điểm này không được tự mở khóa bằng dữ kiện giả.

STATUS: PARTIAL: loader, solo, picker, first-hour routing, notebook, test và smoke đã xong / còn registry G0, ví/ledger G20-G2, neo world/facts và I1 online ngoài allowlist
