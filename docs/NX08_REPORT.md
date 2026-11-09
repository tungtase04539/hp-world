# NX08 — kiểm thử điện thoại và catalogue VI/EN

STATUS tổng thể là PARTIAL: QA Fleet và scanner đã sửa; ba lỗi hiển thị cups thật vẫn làm acceptance thất bại. Không hạ ngưỡng 44 px / 4,5 và không sửa UI/CSS ngoài allowlist.

## Baseline và phạm vi

Dispatch base: `e18c20966952e85c8b7df24d622002941d4bd57b` (snapshot một commit). Primer, CLAUDE, các phần KNOWLEDGE liên quan và D1/browser recipe đã đọc; SHA256SUMS của attachment đạt. Bằng chứng: `/work/evidence/nx08/`. Mã production, dictionary, CSS, fixture G9 cũ và bộ chọn test giữ nguyên; 13 nguồn runtime/CSS được so hash trong `shipped-source-parity.json`.

Chỉ thay năm target được giao, regression mới, helper dưới `tests/v2/fixtures/nx08/` và báo cáo này. `scope-diff-names.txt`, `scope-new-names.txt`, `scope-diff-stat.txt`, `scope-and-brand.json` bao gồm cả staged/new files. KNOWLEDGE chỉ đọc; ghi chú chờ nối ở cuối báo cáo.

## Đỏ trên byte target nguyên bản

Bootstrap/CDP bridge và `nx08_phone_contract.test.mjs` có trước mọi sửa target. `source_hashes_base.txt`, `targets-unchanged-before-red.txt`, `targets-unchanged-after-red.txt` đều xác nhận năm target chưa đổi. Regression gọi trực tiếp các test hiện hữu; test Fleet vẫn gọi `runPhoneSmoke`, test D5 vẫn gọi `audit()`.

Lệnh (sau `. /work/evidence/nx08/session.env`):

```sh
timeout 1200s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx08_phone_contract.test.mjs
```

TAP ép reporter `tap` để child verdict đếm được test. `red.tap`, `red/{contract-cups,contract-fleet,contract-catalogues}.tap`: outer 3 fail; cups 2 pass / 6 fail, Fleet 2 pass / 2 fail, D5 5 pass / 1 fail; tất cả 0 skip/cancel. Lỗi cụ thể: đòi class `pc-btn`; timeout rewards; `textContent.startsWith(title)`; chờ `.pc-fleet`; 24 khoá Fleet bị báo thiếu sai. Đây là lỗi hành vi/assertion, không phải import/bootstrap lỗi.

Đã chép đúng regression/bootstrap đầu vào cây archive pristine `/work/nx08-dispatch` và replay: `red-replay.tap`, `red-replay/`, `pristine-target-hashes.txt`, `red-cases.json`. Source regression đỏ được lưu ở `regression-red-source.mjs`. Giữ các lần reporter/replay không hợp lệ với tên rõ `invalid` / `initial-reporter`; không dùng chúng làm bằng chứng đỏ.

## Sửa DOM và mount

Fleet runner chờ heading có tên cố định, state/render hoàn tất và hết skeleton; dùng role/name hoặc `data-i1-key`, `data-action`, `data-component`, `data-vehicle-id` hiện hành. Không còn phụ thuộc `.pc-fleet` / `.a4-fleet-*`. Nhãn expected viết cố định: `Đội xe` / `Fleet`, `Tải lại` / `Refresh`, `Mở 4 ô` / `Open 4 slots`, `Xếp vào ô` / `Assign to slot`, `Thu két` / `Collect`, `Két trống` / `Till empty`, `Nâng tầng` / `Upgrade tier`. Fixture mới mount Fleet và phone registry shell đã ship; createLocalSoloStore/createSoloWallet/createSoloFleet thực hiện giao dịch, giới hạn và replay. QA chỉ cấp danh tính, clock/funds xác định và mất phản hồi sau commit.

Cups chờ heading `Phần thưởng` / `Rewards` hoặc `Hội mạnh nhất` / `Strongest clubs` cùng trạng thái hết busy và stylesheet sẵn sàng. Các hành động dùng tên `Vào thi` / `Enter cup`, `Lập đội` / `Create team`, `Bắt đầu tiếp sức` / `Start relay`, `Vào đội của Lan`. Đếm hiệu ứng mới sau từng click, không chấp nhận lời gọi cũ. Vẫn kiểm flag-off lazy-load/parity trước/sau CSS, disabled, relay create/join/start, polling khi hiện/ẩn, solo gate và stale-account fetch.

Chẩn đoán rewards có bằng chứng trực tiếp `cups-mount-diagnosis/{summary.json,before.png,after.png}`: fixture cũ đặt namespace registry tích hợp vào game thiếu scene/camera/renderer, render ErrorChip `i1_input_missing:scene,camera,renderer`. Fixture mới dùng createV2Registry thật đã resolve cờ và gắn cùng net/account lên ctx.game; direct-caller lifecycle hoàn tất và rewards hiện. Flag tắt trong fixture Fleet cũ cũng làm màn hình trống (`base-capture/mount-diagnosis.json`). Không coi thiếu màn hình là success.

Fixture DOM nạp tokens/fonts/components CSS giống production; không bỏ stylesheet để đạt assertion. WeekStrip kiểm các cell `.v2k-week-cell`, data-state và viền today đang ship; bỏ giả định li/background lịch sử. Kiểm kích thước chữ thực so với ô ngày bổ sung từ ảnh đã xem; lỗi thật vẫn đỏ.

## Catalogue scanner

Giữ `audit()` / `checkPair()` tương thích. Thêm export thuần `checkSource(source,{file,modules})` và seam `audit({root,sources})`. Lexer chỉ đọc source, không eval/import source fixture; tách comment, string, regex và template expression. Resolve binding theo block/function/arrow/method/loop/catch; tham số, tên hàm, import và reassignment không được mượn catalogue ở scope khác. Paired TEXT[key][lang] của Fleet và helper `text(lang,key)` của Talent đi qua cùng checkPair (key/language, empty, Unicode, placeholders).

Binding global import phải resolve đến hàm t/tf thật; binding tham số và destructure `deps.i18n` chỉ được nhận global khi mọi caller thực truyền translator global đã chứng minh. Có lần theo import động trực tiếp/Promise.all của production; caller không rõ nguồn vẫn fail closed. Binding local/helper/import/wrapper/conditional không giải được bị từ chối. Global t/tf/data-i18n vẫn kiểm; không có whitelist path/key, không lọc/bớt lỗi Fleet trong test, không đổi dictionary/UI.

`catalogue-negative-final.json`: 55 ca, 41 ca âm bắt được; gồm thiếu EN, nhãn rỗng/hỏng, placeholder lệch, local key lạ, global ngoài scope, shadowing, comments/strings/regex/templates, function/method/arrow/loop/catch, import thiếu, wrapper/conditional và reassignment. Export checkSource được assertion tường minh trong regression và kiểm Provides. Lượt xác nhận riêng `catalogue-final-proof-2.tap`: 7 pass, 0 fail/skip/cancel; bộ mutation cuối còn được chạy trong owned/regression/selector cuối.

## Ma trận và ảnh

Nguồn chính: `g9-owned-final/summary.json`, `matrix-summary.json`, `cups-owned-final/dom-metrics.json`, `cups-matrix-summary.json`, `cups-actions-owned-final/actions.json`.

| Ma trận | Kết quả chức năng |
|---|---|
| Fleet 390/960 × VI/EN × day/night | 8/8; 968 mẫu contrast, min ngày 5,829 / đêm 5,616; target min 44 px |
| Desktop populated 960×720 | 4 slots; 8 cards (két + 3 xe sở hữu + 4 thẻ mua); screen 2270/638 px, scrollTop 1632; shell/header/document cố định, nút cuối hit-test đạt |
| Shell VI/EN × day/night × half/full | 8/8 dòng, 24/24 frame; tiêu đề một dòng, không overflow, target ≥44; contrast min ngày 5,231 / đêm 6,711 |
| Cups 390/1280 × day/night | 4 viewport/theme; VI và EN named primary actions đều click thật; 32 lần đo, không dừng các action sau lỗi accessibility |

Mỗi Fleet row mua giấy phép → mở 4 ô → mua/xếp xe → nâng tier → thuê lái → clock accrue → thu két. Till 10.000 về 0, ví 47.670.000 → 47.680.000; disabled `Két trống` vẫn kiểm. Replay VI/EN sau mất phản hồi, unmount/remount giữ requestId, tier 1 và ví 43.770.000, không thu tiền hai lần.

Ảnh cuối đã xem trực tiếp: `fleet-final-review.png` (16 frame trước/sau), `shell-final-review.png` (24 frame), `cups-final-review.png` (8 ảnh VI/EN ngày/đêm), `before-after-mount-review.png`, ảnh native desktop Cups đêm và Fleet populated. Ảnh chẩn đoán mount chỉ chứng minh lifecycle, không dùng để chứng nhận CSS. PNG gốc có nhãn theo width/lang/theme/state trong từng thư mục. `screenshot-review.json` ghi danh sách và nhận xét. Không suy FPS/performance/GPU từ software Chromium; không đổi world/render nên diag không áp dụng.

## Lỗi production còn mở (ngoài allowlist)

Chủ G17b/I1f cần sửa tích hợp style cups với I1 kit; các nguồn `css/v2/cups.css`, `css/ui3/apps3.css`, `js/v2/cups_tab.js`, `js/ui/v2kit.js` giữ nguyên.

1. `.v2-cups .pc-btn.primary` không áp vào button `u3-button ... i1-phone-button primary` hiện hành. `Vào thi` rộng 90,046875 px, card inner 300 px (390) / 590 px (1280); EN/relay cũng không phủ ngang thẻ. 28 leaf assertions fail.
2. Disabled primary text contrast 1,1847567 ngày / 1,4359702 đêm (<4,5). Target height 48 vẫn đạt; giữ 12 leaf failures và dữ liệu màu/opacity.
3. `.v2-cups-week` còn grid ngoài trong khi kit có grid lồng. Ô ngày chỉ 4,078125 px ở 390 / 4,734375 px ở 1280; chữ rộng 16–28 px chồng lên nhau. 4 leaf failures, thấy rõ trên ảnh.

Tổng cups: 44 leaf failures + 5 parent cascades = 49 fail. Các hành động, fetch/auth/solo/parity chạy tiếp và đạt; không che lỗi CSS bằng catch/skip hay đổi threshold.

## Kết quả lệnh acceptance

Tất cả lệnh browser/selector source session.env, kế thừa PW_PATH bridge; mỗi child có deadline, NODE_TEST_CONTEXT được xoá cho runner độc lập.

```sh
timeout 1200s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g9_phone.test.mjs tests/v2/g17b_cups_tab_dom.test.mjs tests/d5_brand.test.mjs
timeout 1200s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx08_phone_contract.test.mjs
timeout 1800s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run
```

Các lệnh test thêm `--test-reporter=tap` để lưu TAP. `owned-final.tap`: 107 test, 58 pass / 49 fail, 0 skip/cancel. Trong đó Fleet 4/4, D5 7/7, cups 47 pass / 49 fail. `regression-final.tap`: 4 test, 3 pass / 1 fail, 0 skip/cancel; child cups 47/49, Fleet 4/0, catalogue 7/0. Chỉ nhánh cups còn đỏ. `verification-final-status.json` lưu command, env, deadline và source hash trước/sau; selector cuối ở `selector-final.log`. Chỉ GO khi toàn acceptance đạt; hiện lỗi production giữ PARTIAL.

Plan bounded `selector-plan-production-css.json` được đọc và xác nhận trước --run, cùng root base: `full=false`, 47/1195 files; không dùng --full. Final selector: `TEST_SELECT pass=410 fail=53 files=47 ms=937487 skip=15` (`selector-final.log`). Final failures: inherited `server/test/fleet_running.test.js`, E10, X0aF plus owned Cups/G17b and NX08 regression; the 15 skips are inherited environment skips/TODO recorded in the base evidence.

Attribution ngoài cups/NX08: E10 thiếu khai báo 11 input của các test khác; X0aF thiếu base camera matrix; G9r ghim migrate chỉ có 240 nhưng repo đã có 241/242. Hai lỗi root tái hiện với cùng thông báo trong `base-attribution-root.tap`; G9r 7 pass / 1 fail trong `base-attribution-fleet-running.tap` (loader chỉ resolve deps cài sẵn, không chép/sửa thư viện). 14 skip môi trường và 1 TODO E15 từ base: R0_OV/R0_ATTACH (2), pinned Pages inputs (4), thiếu Pillow (8), E15 placement (TODO). `base-skip-root.tap`, `base-skip-pages-only.tap`, `base-skip-pano.tap` lưu đối chiếu; các ca không khớp name-pattern không được dùng làm pass.

Có một sự cố replay đã lưu `git-incident.json`: Git environment của base lan vào fixture Git tạm và sinh commit bootstrap `d258f11` (8 file đều allowlist), đồng thời đổi worktree/author metadata. Đã lưu working/index snapshot, phục hồi config gốc theo `/opt/box/run.sh`, giữ lịch sử không rewrite và loại `base-skip-pages.tap` khỏi chứng cứ attribution. Không có production/asset content mới trong commit đó.

## Một browser owner và teardown

Owner duy nhất do `/opt/box/game-shot.mjs` mở 17:03:55Z, Chromium PID 674, helper PID 654, CDP `127.0.0.1:35867`; inert owner page, không boot thế giới. `session.json`, `browser-owner.jsonl` lưu command, PID/start/exit và deadline 9600 s. `PW_REAL_PATH=file:///usr/local/lib/node_modules/playwright-core/index.mjs` lưu trước override `PW_PATH=.../fixtures/nx08/bridge.mjs`. Pipe adapter chỉ phục vụ game-shot; bridge đổi mọi chromium.launch (kể cả child/selector E9) thành connectOverCDP, cấm native/persistent/engine khác. Browser.close chỉ đóng context/disconnect client rồi kiểm owner còn sống.

Server no-store, fresh context/page, service workers blocked, route vô hiệu cache; source responses được băm ở `browser-clients.jsonl`, tổng hợp `served-source-hashes.json`. Red/pristine/final cùng PID. CHROME_PATH sai vẫn fail trước import Playwright và tạo 0 launch-request. Session start, launch/readiness, child và stop đều bounded. Teardown sau selector đã ghi `cleanup.json` và `browser-provenance.json`: FINISH sentinel, zero owned processes/listeners; controller required bounded SIGKILL after its SIGTERM deadline, then no crashpad/browser/server remained.

## Gate cuối và ghi chú nối KNOWLEDGE

REQUIRES 12/12 qua JS RegExp(m): `requires-final.json`. Provides runPhoneSmoke/audit/checkPair/regression và helper checkSource qua `timeout 10s rg`: `provides-final.txt`. Brand toàn cây có 2 hit thừa hưởng (horizon_data/profile); changed-file hits 0, không exemption: `brand-final-raw.json`, `scope-and-brand.json`. Hash base/final và served-source đã lưu; final source hashes unchanged after all three final runs. `self_review.md` ngoài repo ánh xạ từng acceptance → PASS/FAIL + command/evidence. Post-commit accept_check sẽ được ghi riêng.

## NX08 (2026-11-08)

Ghi chú chờ integrator nối EOF KNOWLEDGE: Fleet dùng mountI1Phone, heading có tên và shipped data-i1-key/data-component/data-action; status/skeleton có thể đứng trước nội dung. Direct phone QA phải dùng resolved v2 flag, SoloStore/wallet/Fleet thật và net/account cùng ctx.game. Namespace registry tích hợp thiếu scene/camera/renderer báo i1_input_missing, không phải rewards vắng hợp lệ. Scanner i18n resolve lexical translator + paired catalogue và giữ global/Talent checks. Lỗi cups còn mở thuộc G17b/I1f: selector CSS pc-btn lạc hậu làm primary hẹp/disabled contrast thấp; grid WeekStrip lồng làm chữ chồng nhau. Giữ các assertion 44px/4,5 và báo PARTIAL; software browser chỉ chứng minh chức năng.

STATUS: PARTIAL: cups production còn lỗi primary width, disabled contrast và WeekStrip; chưa đạt toàn bộ acceptance.
