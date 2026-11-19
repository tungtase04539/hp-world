# NQHUD1 — báo cáo HUD trong trường

Chưa đủ điều kiện phát hành toàn bộ NQHUD1. Phần hub, nút ngữ cảnh, thu gọn DOM và ngân sách màn hình đã hoàn thành; giới hạn nhãn trong cảnh 3D, tự mở thông tin khi giá trị đổi và hợp nhất toàn bộ producer thông báo chưa hoàn thành. Không lấy các lỗi base/env làm lý do NO-GO.

Base cố định: `b30550e718fcbcaa138acf820134dfae95ef351f`. Nhánh: `mac/NQHUD1`. Runtime cuối: `cb5698486`. Luồng hoạt động được kiểm trên `c35d5a3cb`; commit sau chỉ thêm ba dòng CSS giữ joystick/minimap ở opacity 1 khi nghỉ, được đóng gói và kiểm riêng cùng bộ ảnh ngày/đêm cuối. Các thay đổi sau `cb5698486` chỉ là công cụ QA và tài liệu. Không push, triển khai, phát hành, sửa production, tạo container hay dùng agent con.

## Inventory và số đo trước/sau

Inventory được công bố trước khi sửa runtime trong commit `d62b04e3c`: [NQHUD1_INVENTORY.md](NQHUD1_INVENTORY.md). Bản đầy đủ liệt kê phần tử DOM, selector, owner, chữ, tọa độ và phần trăm diện tích cho 18 cảnh. JSON gốc có cờ actionable và kiểm tra điểm chạm; bản sau tại `jobs-out/HUD_SHARED/NQHUD1-verified-day/inventory.json` và `NQHUD1-verified-night/inventory.json`. Bộ ảnh 36 cảnh đầu ở `NQHUD1-release-day`/`NQHUD1-final-night` cũng được giữ để đối chiếu.

Phương pháp đếm: nút/anchor/input có thể tương tác; canvas minimap dưới nút map không tính hai lần nếu `pointer-events:none`. Không tính joystick/vùng nhìn vào ngân sách nút. Khối chữ là text leaf ngoài nút; chữ trên nút đã thuộc mục tiêu tương tác. Nhóm PC là surface HUD thực sự nhìn thấy. Cần phân biệt với inventory đầu tiên đếm cả canvas minimap trùng nút. Chữ trong texture/mesh 3D chưa được đo thành khối chữ DOM và không được coi là bằng không.

Số đo dưới đây giống nhau ở ngày và đêm; mỗi hàng được chụp riêng ở hai chế độ. Điện thoại có safe-area trên/dưới 44/21 px khi dọc; trái/phải/dưới 44/44/21 px khi ngang. Coach lần đầu vẫn hiện trong các ảnh, nên đã tính nút Đã hiểu vào ngân sách.

| Thiết bị | Tình huống | Nút trước → sau | Khối chữ trước → sau | Nhóm DOM trước → sau |
|---|---|---:|---:|---:|
| 430×932, tier 1, touch | Cổng | 9 → 6 | 3 → 2 | 5 → 7 |
| 430×932, tier 1, touch | Sân | 8 → 5 | 3 → 2 | 5 → 6 |
| 430×932, tier 1, touch | Hành lang | 6 → 6 | 3 → 2 | 1 → 7 |
| 430×932, tier 1, touch | Trống | 9 → 6 | 3 → 2 | 5 → 7 |
| 430×932, tier 1, touch | Thầy cô/quầy hoa | 9 → 6 | 3 → 2 | 5 → 7 |
| 430×932, tier 1, touch | Lớp học | 7 → 6 | 2 → 1 | 0 → 6 |
| 932×430, tier 1, touch | Cổng | 9 → 6 | 3 → 2 | 5 → 7 |
| 932×430, tier 1, touch | Sân | 8 → 5 | 3 → 2 | 5 → 6 |
| 932×430, tier 1, touch | Hành lang | 6 → 6 | 3 → 2 | 1 → 7 |
| 932×430, tier 1, touch | Trống | 9 → 6 | 3 → 2 | 5 → 7 |
| 932×430, tier 1, touch | Thầy cô/quầy hoa | 9 → 6 | 3 → 2 | 5 → 7 |
| 932×430, tier 1, touch | Lớp học | 7 → 6 | 2 → 1 | 0 → 6 |
| 1920×1080, tier 3, PC | Cổng | 12 → 4 | 4 → 1 | 8 → 5 |
| 1920×1080, tier 3, PC | Sân | 11 → 3 | 4 → 1 | 7 → 4 |
| 1920×1080, tier 3, PC | Hành lang | 6 → 4 | 3 → 1 | 1 → 5 |
| 1920×1080, tier 3, PC | Trống | 12 → 4 | 4 → 1 | 8 → 5 |
| 1920×1080, tier 3, PC | Thầy cô/quầy hoa | 12 → 4 | 4 → 1 | 8 → 5 |
| 1920×1080, tier 3, PC | Lớp học | 7 → 5 | 2 → 1 | 0 → 5 |

36/36 ảnh walking đạt ngân sách DOM. Không có mục tiêu cảm ứng nhỏ hơn 44 px, điểm chạm giữa nút bị che, nút vượt safe area, hoặc HUD đi vào vùng giữa 40% × 50% (trừ nút ngữ cảnh được phép). Nhóm DOM trên điện thoại không có giới hạn 5 nhóm; giới hạn đó chỉ áp dụng PC. Nhóm cũ của panel trong phòng không có trong bộ selector nhóm HUD, nên số 0/1 trước không có nghĩa là màn hình trống. Các nút và chữ của chúng vẫn được đếm.

Các trùng lặp đã xử lý: prompt cũ + nút touch + chip hoạt động nay dùng một nút ngữ cảnh; More/chip đồng phục/vai/lịch chuyển vào hub; tiền/mục tiêu/thời tiết/vị trí vào Thông tin; chat/xe/nhảy/câu nói nhanh vào hub. Caption và đồng hồ lễ không còn thường trực; vẫn đọc được ở lịch. Các owner và logic hoạt động giữ nguyên.

## Quy tắc và điểm nối

- `js/nq/ui/calm-state.js`: bảng 26 action, ưu tiên ngữ cảnh, mô hình ngân sách, cờ lần đầu và hàng đợi NQ. Ưu tiên: priority cao, khoảng cách gần, id ổn định; trạng thái unavailable/modal loại bỏ candidate. Exit trong cell nhường tương tác gần.
- `js/nq/ui/calm.js`: hub có role dialog, nhãn, focus trap, U/E/Escape, coach một lần, joystick trong phòng dùng input controller hiện có. Khi mở hoạt động, các control đi bộ ẩn. Một chip Thông tin mượn nguyên node live rồi trả lại parent/hidden khi đóng hoặc đổi ngôn ngữ.
- `js/nq/ui/install-calm.js`: adapter gọi public UI owner, hướng dẫn đường khi ở xa, đóng UI hoạt động khác. Chặn tour facts tự mở trong campus; giữ yêu cầu chủ động và phát lại thông tin đã hoãn khi rời campus. Chào cờ/vỗ tay từ hub đợi hai frame để owner khôi phục eligibility sau khi đóng modal, rồi kiểm lại pha. Chat gọi owner `net.chat().open()`; solo giữ fallback bảng cử chỉ.
- `js/nq/ui/notices.js` và `js/nq/glue/install.js`: typed notice/reward extension; reward chờ 400 ms để gộp, spacing 4 giây, không-critical đợi hoạt động đóng. Critical được ưu tiên. Đây là FIFO NQ, chưa phải thay thế mọi hàng đợi host.
- `js/ui/game-hud.js`: dùng bộ phân xử lane cũ để chỉ hiện một toast/banner trong campus, giữ safety notice; pause timer khi bị ẩn. `js/ui/lean-hud.js`: dùng `lean-idle` và `hp:hud-wake` cũ, 5 giây trong campus, pointer/key đánh thức. Không tạo lifecycle idle thứ hai.
- `css/nq.css`: chỉ nối các block có dấu NQHUD1, scope `body.nq-calm`, safe area và 44/48/56 px. Joystick/minimap giữ opacity 1 trong campus khi HUD cũ nghỉ. Phần TOAST-TOP trong `css/touch.css` giữ nguyên. `KNOWLEDGE.md` chỉ nối thêm.
- Tất cả nhãn mới VI/EN qua `content/nq/calm_hud.json`, `contentTable`, `contentText`, `setUiText`. Tên phòng đã được duyệt lấy từ bảng namesakes cũ. Không thêm sự kiện lịch sử.

Sibling có thể gửi `hp:nq-context` với `{id,label:UiText,d,priority,run}` hoặc `{id,remove:true}`; d phải hữu hạn và không âm. Notice dùng `hp:nq-notice` với `{id,text:UiText,critical}` hoặc `{id,reward:{coins,xp},critical}`. Adapter không loại bỏ hook cửa, update card hay GPU help khác.

## Action → nơi truy cập

| Action trong bảng dữ liệu | Nơi truy cập / owner |
|---|---|
| schedule | Hub → lịch/đếm giờ/lời dẫn của clock/captions hiện có |
| drum | Ngữ cảnh gần trống; hub làm ngay hoặc dẫn đường; owner drum |
| flowers, teacher | Ngữ cảnh quầy/thầy cô; hub làm ngay hoặc dẫn đường; owner flowers/talk |
| board, wall | Ngữ cảnh gần bảng/tường; hub làm ngay hoặc dẫn đường; owner board/wall |
| timeline | Ngữ cảnh thầy trong phòng truyền thống → timeline; hub trực tiếp khi ở phòng, dẫn đường khi ở xa |
| photo | Ngữ cảnh điểm chụp; hub làm ngay hoặc dẫn đường; owner classphoto |
| salute, clap | Ngữ cảnh theo pha lễ; hub theo trạng thái; phím N cũ giữ nguyên |
| uniform, identity | Hub → owner đồng phục và role/name/year |
| passport | Hub → hộ chiếu, nhiệm vụ vai, vật kỷ niệm qua view cũ |
| rooms | Hub → 5 nhóm phòng + 4 tên phòng đã duyệt; dẫn đường |
| info | Hub/chip → tiền, giờ, thời tiết, vị trí, một dòng mục tiêu |
| help | Hub → cẩm nang hiện có |
| phone, map | Launcher/minimap giữ lại trên điện thoại; hub gọi registry cũ; P/M trên PC giữ nguyên |
| quests, wallet, voice | Hub → ứng dụng nhiệm vụ/ví/cài đặt âm thanh trong điện thoại |
| chat, emotes | Hub → chat/câu nói nhanh của owner hiện có |
| vehicle, jump | Hub → game.callMoto/input.pressJump cũ |
| leave | Hub khi trong cell; cửa ra vẫn là candidate ngữ cảnh |
| Tương tác riêng từng phòng | Danh sách động trong hub và ngữ cảnh khi đến gần; không chép luật hoạt động |

Đây là mapping truy cập; không cam kết làm ngay một hoạt động từ xa. Row thể hiện Làm ngay/Dẫn đường/Chưa đến giờ/Bật/Tắt. Base chỉ có chào cờ/đứng nghiêm, không có entry point riêng cho một minigame cờ.

## Bằng chứng đóng gói và GPU

Lệnh build dùng `HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false node tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run --out E/dist-current` với timeout 20 phút; bản CSS cuối dùng cùng lệnh với `--out E/dist-idle`. Mỗi bản có 4.647 file, 1.374,4 MB; exit 2 là trạng thái không đăng nhập cố ý, dry-run vẫn hoàn tất dist/receipt. Không đăng nhập, không đọc auth home, không upload. `build-current.log`/`build-idle.log` và receipt khớp `c35d5a3cb`/`cb5698486` trước khi chạy capture. Một lần tái dùng đường dẫn build cũ bị publication journal từ chối sau khi xóa bản dựng đã nghỉ; đã dùng đường dẫn mới hoàn toàn, không sửa hoặc bỏ qua journal.

Tất cả capture phục vụ file dist qua loopback cổng ephemeral và chặn request ngoài loopback. Chrome headless dùng ANGLE/Metal trên Apple GPU qua `tools/qa/gpulock.mjs`; actual tier được kiểm tra và khóa 1/3, từ chối renderer phần mềm. Không dùng SwiftShader để làm bằng chứng. CDP của máy không hỗ trợ safe-area API; QA thay riêng `env(safe-area-inset-*)` bằng CSSOM trên cả before/after. Đây là mô phỏng safe area, không phải kiểm tra thiết bị iOS thật.

Vị trí cảnh dùng QA placement; start/nhấn nút/chọn vai/nhập tên/chọn niên khóa/giải hoạt động dùng input thật. Không gọi activity.run từ QA để tạo kết quả. Reward extension dùng event test có chủ đích; không coi đó là phần thưởng server thật.

Ảnh tại `/Users/macstudio/hp-world-work/jobs-out/HUD_SHARED/`:

- `NQHUD1-{portrait,landscape,pc}-{day,night}-before-after.jpg`: sáu cảnh, số nút/chữ/nhóm in trên sheet, mỗi JPG dưới 2 MB.
- `NQHUD1-{device}-{activity}-strip.jpg`: các bước hoạt động và đường vào hub/context.
- `NQHUD1-{device}-hub-strip.jpg`, `info-strip.jpg`, `rooms-strip.jpg`, `english-strip.jpg`: hub/thông tin/phòng/ngôn ngữ.
- `NQHUD1-first-yard.jpg`: ảnh sân dọc đầu tiên, công bố lúc 15:56 UTC, trong 30 phút đầu. Inventory công bố lúc 15:45:47 UTC. Các mốc đã ghi vào `jobs-out/PROMO_SHARED/HUD_NOTE.txt`.
- `NQHUD1-sheets.json`: tên, kích thước và byte của từng sheet. JSON gốc giữ toàn bộ vùng DOM/actionability/hit tests.

Đã tạo **98 sheet JPG**, lớn nhất **1.117.249 byte**, tất cả dưới 2 MB; đã xem trực tiếp sheet idle dọc và sheet sáu cảnh ngang sau khi ghép. Không sửa nội dung UI trong ảnh; chỉ ghép ảnh gốc, co kích thước và thêm nhãn/số đo ngoài vùng ảnh.

36 ảnh walking cuối có 0 page errors; `budgets-day.json` và `budgets-night.json` đều `complete=true, pass=true`. Các kiểm tra luồng cuối:

| Bằng chứng | Kết quả / điều đã kiểm |
|---|---|
| `NQHUD1-verified-{portrait,landscape,pc}` | 75/75: hub, info, lịch, 9 mục phòng; nhập Minh An/2018 và đổi đồng phục; trống, hoa/thầy cô, bảng, tường, timeline, ảnh lớp qua hub và context; hộ chiếu/help/chat/phone/map/voice/emotes; notice merge/deferral, idle/wake và hub English/night |
| `NQHUD1-verified-gift` | 6/6 trên thiết bị mới: nhận hoa và tặng thật qua context, kiểm state held 1→0/given. Không nhầm giới hạn một hoa/ngày thành lỗi đường vào thứ hai |
| `NQHUD1-verified-wall` | 6/6 trên thiết bị mới: nhập vai/niên khóa rồi viết tường qua context, xác nhận thông báo đã lưu. Core đã lưu qua hub; lượt context thứ hai của core đúng luật chỉ báo giới hạn một lần/ngày |
| `NQHUD1-verified-host` | 18/18: chat solo fallback, phone/map/voice/emotes; rời campus, HUD cũ phục hồi và lên xe bằng input thật |
| `NQHUD1-verified-flag`, `verified-clap-{hub,context}` | 13/13: chào cờ và vỗ tay từ hai đường; thêm phím N trên PC. Dùng bước đi thật để hạ tư thế trước lần bắt đầu mới |
| `NQHUD1-verified-phone-apps` | 6/6: ví và nhiệm vụ/sổ tay từ hub |
| `NQHUD1-verified-keyboard` | 1/1 kịch bản: U mở hub, Tab giữ focus, Escape đóng, P/M/B/G mở đúng owner; E đã kiểm ở các context PC |
| `NQHUD1-verified-walk` | 1/1: 60 giây, 30 giây sân + 30 giây hành lang, 12 frame; mỗi bước input di chuyển khoảng 6,87–7,36 m, không có HUD ở vùng giữa |
| `NQHUD1-verified-controls` | 3/3: sau 9 giây nghỉ, joystick/map/launcher/hub/context còn opacity 1; chip thông tin .4 và input đánh thức đã kiểm trong core |

Tổng **129/129 kiểm tra luồng**, 0 page errors trong các thư mục verified cuối. `tools/qa/nqhud/verify-proof.mjs` kiểm lại số case, renderer/tier, 36 cảnh before, 36 cảnh after, kết quả timeline 3/3, lưu board/wall, hai regression idle đỏ trên base và giới hạn byte của sheet; kết quả tổng hợp ở `proof-final.json`.

Các log lịch sử `final-runs.json`/`post-runs.json` còn ghi lượt QA giả định sai rằng mở modal sẽ hạ tư thế chào cờ; lượt cuối dùng bước đi thật và xanh trong `completion-runs.json`. Một capture walk cũ đã đóng browser/server nhưng còn timer touch/CDP; sau xác minh ancestry/cwd, chỉ PID của capture đó được dọn (`owned-capture-cleanup.json`). Công cụ nay thoát sau khi hoàn tất cleanup; lượt walk cuối exit 0. Không lấy capture bị gián đoạn hoặc lượt QA cũ làm bằng chứng xanh.

## Kiểm thử

- New regression: `tests/nq/nqhud1_calm.test.mjs`, tự import register ở câu đầu, import module động sau đó. 14 tests xanh ở plain Node và `--import ./tests/net/register.mjs`. Cùng file trên base đỏ ở cả hai chế độ do thiếu module calm-state. Không báo sai thành 14 assertion riêng đều đỏ trên base.
- Regression GPU idle chạy cùng kịch bản trên dist base và dist cuối: điện thoại dọc/ngang đỏ trên base vì launcher opacity .4 và minimap .6; bản cuối cả ba cấu hình xanh, các control opacity 1. Log `base-controls.log`, `verified-controls.log`; ảnh `NQHUD1-{portrait,landscape}-controls-before-after.jpg`.
- Test kiểm cả copy gate UiText thực, không thêm finding legacy i18n, data reachability, 18 state budgets, context priority, reward merge/deferral/VI+EN, first-visit/storage failure, DOM hub, focus/keys, dialog chung, borrow/restore live information, race chào cờ sau modal và chat online/solo routing.
- Direct references: 68 lượt Node, 66 xanh; hai plain-mode đỏ như base (lean_hud_pc_tablet thiếu three; preship_fix-input thiếu window). Các lượt có preload của chúng xanh. Không sửa assertion để che lỗi môi trường.
- Browser references: 5 file × 2 modes, 10/10 xanh; NQFIX3 bật `NQFIX3_GPU=1` với Metal. Những test cũ tự dùng renderer headless khác không được dùng làm bằng chứng GPU của NQHUD1.
- NXJ browser test do selector chọn đã được chạy lại dưới suất GPU riêng: 2/2 xanh sau lần đầu chờ GPU 180 giây.
- Syntax ESM, `git diff --check`, byte-prefix CSS/KNOWLEDGE và main.js đúng 1.798 dòng đã kiểm. Không chỉnh pin hình học/hash.

Selector được chạy bằng `timeout 95m node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base b30550e718fcbcaa138acf820134dfae95ef351f --run`, không chạy full suite. Chờ suất 984.856 ms không bị coi là lỗi. Graph cuối chọn 545/2.206 file, `full=no`; một file được bỏ qua theo `TEST_SELECT_DARWIN_SKIP`, nên thực chạy 544 file. Lượt chạy hoàn tất trước timeout, exit 1:

```text
TEST_SELECT pass=5525 fail=42 files=544 ms=4597693 skip=26
```

25 file có kết quả đỏ: 24 file đối chiếu cùng lỗi trên base; file browser NXJc có hai lỗi chờ GPU rồi chạy lại 2/2 xanh. Không có lỗi riêng của deliverable còn chưa phân loại. Các test mới và oracle CSS được chạy ở cả hai modes trên mã cuối; 14 test NQHUD1 cũng xanh trong chính log selector.

Các lỗi dưới đây được đối chiếu bằng cùng test hoặc đúng subtest trên checkout base `E/base`, cùng dependency của worktree. Log ở `/Users/macstudio/hp-world-work/jobs-out/NQHUD1/`; không sửa các test/logic ngoài phạm vi để làm xanh. Đây là lỗi có sẵn trên base hoặc giới hạn Mac, không phải lý do NO-GO của deliverable.

| Test / nhóm | Đối chiếu base và phân loại |
|---|---|
| `tests/nx86_mackit_negative_fixture.test.mjs` (4) | Python subreaper cần Linux `prctl`; `base-nx86_mackit_negative_fixture.tap` cùng lỗi |
| `tests/ring_a_ne.test.mjs`, `tests/ring_a_sw.test.mjs` | Pin `bridges.js` cũ; `base-ring_a_ne.tap`, `base-ring_a_sw.tap` cùng hash lệch |
| `tests/v2/fixtures/nxjc/rendered.test.mjs` (2) | Lượt selector hết 180 giây chờ GPU; chạy lại suất GPU riêng **2/2 xanh**, `nxjc-gpu-retry.tap` |
| `tests/v2/i1e_activation.test.mjs` | Đọc `/proc` trên Mac; `base-i1e-diagnostic.tap` cùng `ENOENT scandir /proc` |
| `tests/v2/nx07_migration_scope.test.mjs` (2), `nx75_migration_fixture_lifetime.test.mjs` (4) | Linux `/proc`/subreaper và hủy fixture; `base-nx07.tap`, `base-nx75.tap` cùng lỗi |
| `tests/pages/build_pages.test.mjs` | Asset `D_portrait_man_ga.webp` 10.650 khác 42.648 byte; `base-build-pages.tap` cùng lỗi |
| `tests/pages/cifix112_registered_school_oracles.test.mjs` (2) | Oracle byte guard cũ; `base-cifix112_registered_school_oracles.tap` cùng lỗi ở plain/preload |
| `tests/pages/cifix116_cultural_sign_manifest.test.mjs` (6), `rgclean3b_slice.test.mjs`, `rgclean3d_slice.test.mjs` | Manifest include/pin cũ, 0 khác 1; ba log `base-<tên file>.tap` cùng lỗi |
| `tests/i18n/nx131_js_scan.test.mjs` | Baseline toàn repo đã đỏ trên base. Alias `t` ban đầu của adapter từng thêm 10 finding; đã sửa thành `campusLabel`. `i18n-changed-delta.json` cuối có `added:[]` cho mọi JS đổi; gate mới xanh, NX131 cuối ở cả hai modes vẫn chỉ đỏ baseline cũ |
| `tests/lm/m2l2_baodai.test.mjs` | Overlay thiếu `content/lm/thptnq_signs.json`; `base-m2l2.tap` cùng lỗi |
| `tests/nq/nqoe_cert.test.mjs` | Pin `nq_hs_female.glb` cũ; `base-nq-nqoe_cert.tap` cùng hash lệch |
| `tests/nqo/nqoc_build.test.mjs` | `remoteSoleMatrices is not defined`; `base-nqo-nqoc_build.tap` cùng lỗi |
| `tests/schoolpack/cifix88_uniform_storage.test.mjs` (2), `sp_nq_drift.test.mjs`, `sp_nq_pack.test.mjs`, `sp_scaffold.test.mjs` | Pack/validator cũ lệch site/flagpole; bốn log `base-schoolpack-*.tap` cùng lỗi |
| `server/test/i1a_economy.test.js`, `i1e_internal.test.js` | `/work/i1a-restart-` và `/proc/self/task/.../children` không có trên Mac; `base-server-i1a_economy.tap`, `base-server-i1e_internal.tap` cùng lỗi |
| `server/test/m4_settle.test.js` | Fixture ngày 17/11 khác ngày DB hiện tại, cap 12.000 khác 10.000; `base-server-m4_settle.tap` cùng lỗi |
| `server/test/nx140_gateway_seq_fuzz.test.js` (3) | Hai minimized replay không verified; lượt valid sequences vượt `child-rss-ceiling`. `base-server-nx140.tap` cùng ba assertion trên Mac arm64 |
| `server/test/srvimg_image.test.js` | Image manifest thiếu ba file HVT turnaround: `content/traffic/hvt_turnaround.json`, `js/hvt_turnaround.js`, `js/lm/cau_hoang_van_thu_turnaround.js`; `base-server-srvimg_image.tap` cùng danh sách và 3 khác 0 |

Selector tự ghi `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` vì `/proc`; laptop CI chạy lại trên Linux. Các fixture I1e bị kẹt được dọn bằng đúng PID sau khi xác minh chuỗi cha thuộc shell phiên này và cwd thuộc worktree; audit `owned-fixture-cleanup.json` và `base-i1e-cleanup.json`. Không signal theo tên/port, không chạm tiến trình job khác.

## Test oracles updated

`tests/nq/nqv5fix_yardact_css.test.mjs:51` (trước ở dòng 49): trước yêu cầu `raw.slice(end).trim()` bằng đúng `/* End NQV5FIX. */`, nghĩa là block NQV5FIX bắt buộc ở cuối file. Sau lấy đoạn từ end tới `/* NQHUD1:` và vẫn yêu cầu đúng nguyên marker. Căn cứ: quyết định orchestrator trong spec NQHUD1 yêu cầu “append CSS at the end of css/nq.css in a marked block”. Mọi assertion vị trí portrait, PC, landscape, khoảng cách tới avatar và nội dung trước block NQV5FIX giữ nguyên. Không xóa test, không nới assertion của tính năng khác.

## Incidental

Không có chỉnh census/registry/snapshot ngoài WRITE_SET. Không đổi main.js, world/geometry/collision, server/protocol, landing page hoặc logic hoạt động.

Sau khi selector và toàn bộ đối chiếu kết thúc, đã xóa checkout base tạm `E/base` và đúng thư mục `/Users/macstudio/hp-world-work/tmp/NQHUD1`. Dist, ảnh, log và audit của job được giữ; không dọn dữ liệu job khác. `cleanup.json` ghi lại phạm vi dọn.

## Các commit

| Commit | Nội dung |
|---|---|
| d62b04e3c | Inventory và quy tắc trước runtime |
| 77db97a54 | Hub điện thoại ban đầu |
| d46ef42d1 | UiText và giữ nội dung HUD |
| 032a23c30 | Chat, notice, fact trong HUD điện thoại |
| 3359bcb35 | Hub/shortcut PC |
| e46f5d217 | Dialog chung và oracle CSS nối thêm |
| 6fdbd4630 | Tên phòng, objective ring và budget PC |
| 11fb735d1 | E gọi đúng owner ngữ cảnh ngoài sân |
| 1dc4f13cc | Live weather/location và phone badge trong info sheet |
| f038de9e3 | Chào cờ/vỗ tay đợi owner khôi phục sau khi hub đóng |
| c794d4563 | Chat owner trực tiếp và fallback cử chỉ khi solo |
| c35d5a3cb | Adapter UiText rõ nguồn; kiểm không phát sinh nợ i18n; bản kiểm luồng |
| cb5698486 | Giữ joystick/minimap khi HUD nghỉ; runtime cuối |
| 756484f42 | QA input thật, 129 kiểm tra luồng, audit bằng chứng và ghép 98 sheet; mặc định dùng dist CSS cuối |

Không khuyến nghị ship riêng mốc phone `032a23c30`: lỗi decorative ring trong bảng thông tin được sửa ở commit sau. Các commit ban đầu là bước phát triển có dependency, không phải từng gói độc lập đạt GO. Hiện không có commit được chứng nhận đáp ứng toàn bộ yêu cầu để ship phone riêng; bản runtime cuối chứa cả phone và PC và vẫn còn các mục NOT DONE bên dưới.

## NOT DONE

1. **World labels ≤3 / ~12 m / fade / tránh chồng / ẩn trong activity**: biển cửa và một số tên/phụ đề chân dung nằm trong atlas/mesh ghép với hình học. Chưa có API label độc lập; không sửa `js/nq/world/**`/geometry ngoài WRITE_SET hoặc ẩn cả cửa/phòng để làm đẹp số đếm. Full room names có trong hub, nhưng tiêu chí lọc nhãn 3D và inventory screen bounds của từng nhãn chưa đạt.
2. **Information auto-expand khi giá trị đổi, hover và tự đóng ~4 giây**: hiện mở đủ bằng tap/U và đóng chủ động. Các giá trị live vẫn do nhiều owner cập nhật; chưa có snapshot/timer chung được kiểm với việc đổi modal, locale và activity. Chưa triển khai tự mở, nên không đưa một cơ chế tự giành focus chưa được kiểm vào luồng lễ.
3. **Một queue cho mọi notice producer**: lane hiển thị chung và FIFO NQ hoạt động; hook reward mới gộp được. Entry point toast/banner gốc ở `js/ui.js` ngoài WRITE_SET và các producer cũ chưa cùng contract UiText/queue. Chưa chuyển hết chúng sang cùng FIFO nên chưa đảm bảo toàn cục không mất/thay thế notice; không sửa owner toàn cục ngoài phạm vi hoặc tuyên bố bridge NQ đã thay thế nó.
4. **End-to-end mạng/microphone và thiết bị thật**: chỉ kiểm UI truy cập trong dist offline, không gửi chat cho người khác hoặc kiểm voice truyền mạng. Chưa kiểm Safari/iOS thật hay screen reader bằng thiết bị trợ năng; có kiểm role/label/focus/keyboard trong DOM.

Các mục trên là giới hạn deliverable, không phải base/env. Cần owner world-label API và một lượt hoàn thiện UI/notice trước khi đổi trạng thái.

STATUS: NO-GO: chưa đạt giới hạn nhãn 3D, tự mở thông tin khi giá trị đổi và một hàng đợi cho mọi notice producer.
