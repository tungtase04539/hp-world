# NXXe / NX117 — Tin phố trong hội thoại NPC Quen

NPC ở mức Quen trở lên hiển thị tiêu đề VI/EN của sự kiện phố sắp bắt đầu trong khu của NPC. View hiện có nhận ngữ cảnh từ frame hook thật; caller `npc80/index.js` không đổi. Sự kiện đang diễn ra hoặc đã hết bị loại; lịch ngày kế tiếp dùng `startHour + 24`.

## Nguồn và phạm vi

- Dispatch BASE bất biến: `a500924d974c981b13f876d769376fa89a70b994`.
- Nguồn noibo đã audit: `ad37da55eb9216e1214e1d3bed643e2f106bee81`. SHA-256 của cả 11 tệp nguồn duy nhất trong packet khớp BASE; xem `/work/evidence/nxxe/source_manifest_check.txt`.
- Commit mã: `b74f513f686b7175fa7d4ca046e6b8f21d2103c4`.
- Đã đọc primer, source-facts, owner-excerpts, CLAUDE và KNOWLEDGE, gồm §8e. Manifest chạy trước khi dùng packet: `timeout 60s node /work/attach/NXXe-in/audit.mjs manifest`, exit 0, 6/6. Hash đầu vào: `/work/evidence/nxxe/input_hashes.txt`.
- Chỉ hai tệp sản phẩm `js/npc80/{talk_ui,street_news}.js`, các test/fixture NX117 mới và báo cáo này thuộc WRITE_SET. Không sửa test cũ, data, index, boot, clock, hook hay cờ công khai. Không cài gói, tải xuống, tạo tác tử con, push hoặc deploy.

## Thay đổi

`nextStreetNews` chỉ import shared rules, dùng `unlocks(level).tinPho`, shared clock và scheduler G15 hiện có. Hàm chọn thời điểm bắt đầu tương lai sớm nhất trong hôm nay/ngày kế, phân xử bằng ID theo thứ tự chuỗi, trả bản sao frozen của đúng `events.rows[].title.vi/.en`. Thiếu thời gian hợp lệ, khu, lịch hoặc tiêu đề trả `null`. Không dùng variant lead/tail/benefit và không thêm lời thoại hay bản dịch.

`createNpcTalkView` sở hữu một listener `frame` từ khi tạo root tới khi đóng. Frame đầu cung cấp context; cả `v2.getV2Enabled() === true` và `i1Client.current() === true` là bắt buộc. Tables lấy từ `i1Client.content.tables`, thời gian từ `Math.floor(npcInstant(gameCtx))`, kiểm hữu hạn trước shared clock. Online mất sync không rơi về đồng hồ máy.

View cập nhật một dòng text, cache occurrence/day/level/zone/text, giữ nguyên nút Next/Gift/Close và focus khi frame cập nhật. Đổi NPC hoặc show mới xóa tin ngay, dùng level của show cuối; flag/client/time không hợp lệ xóa dòng. Account/mode/client đổi làm binding cũ mất hiệu lực tới khi đóng/mở lại, nên Next không khôi phục level của tài khoản trước. Close/dispose gỡ listener dù gọi lặp. `overflow-wrap:anywhere` giữ chuỗi dài trong hộp thoại.

## Kiểm thử đỏ và xanh

Trước mọi sửa mã sản phẩm:

```sh
timeout 600s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx117_street_news.test.mjs > /work/evidence/nxxe/base_fail.txt 2>&1
```

Exit **1**: 2 pass, 3 assertion fail đúng hành vi, 0 import/fixture error, 0 skip. Caller thật `startNpc80 → interactions → openTalk → talk.show` với NPC `npc.n21_chi_yen`, K3, game day 2 lúc 18:00; scheduler G15 có `k3.2.1` bắt đầu 20:00. Mức 0/59 không có tin; 60/140/260 có actual `null`, expected **`Xe chết máy giữa đường`**. Test đỏ nguyên bản và hash được giữ ở `base_regression.mjs`, `base_regression.sha256`.

Sau triển khai:

```sh
timeout 600s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx117_*.test.mjs > /work/evidence/nxxe/regression.txt 2>&1
```

Exit **0**, **76/76 pass**, 0 fail/cancel/skip/TODO. Một lượt mở rộng trước đó có fixture `current()` dùng toán tử `&&` ép giá trị thử `1` thành boolean; đã sửa fixture giữ giá trị nguyên để kiểm đúng strict gate. Log lỗi được giữ tại `regression_attempt1.txt.gz`; không nới assertion sản phẩm.

| Nhóm | Ca và kết quả | Bằng chứng |
|---|---|---|
| Caller thật | 0/59 ẩn; 60/140/260 hiện tiêu đề VI/EN, sự kiện cách đúng 2 giờ GAME; 5/5 | `base_fail.txt`, `regression.txt`, `nx117_street_news.test.mjs` |
| Shared rules | 56/56: ngưỡng 59/60/cao hơn, tương lai sớm nhất, exact start, active/ended, qua ngày +24, khu sai, rỗng/lỗi, thời gian NaN/thiếu/vô hạn, title lỗi, tie ID, frozen output | `regression.txt`, `nx117_rules.test.mjs` |
| View/lifecycle | 15/15: frame thật, listener 0→1→0, dispose lặp, reopen, level show cuối, đổi NPC, sync phân số floored, solo/online, plain text, focus/nút, rapid Next/Close/Escape, account/client switch, không timer/fetch | `regression.txt`, `nx117_talk_lifecycle.test.mjs` |

Ca bình thường và consumer dùng scheduler G15 sản phẩm. Chỉ các shape bất khả đạt với generator hiện tại (tie cùng giờ, occurrence hỏng, mảng rỗng) dùng module-loader fixture riêng. Probe listener chỉ nối inspector đọc Map vào mã hook trong bộ nhớ; `on/emit` vẫn chạy mã thật, không thay file hook trên đĩa.

## Chromium DOM

```sh
timeout 660s node tests/v2/fixtures/nx117/browser.mjs > /work/evidence/nxxe/browser.txt 2>&1
```

Exit **0**, **101/101 assertions**, một phiên `/opt/box/game-shot.mjs` duy nhất, child bounded 600s, `connectOverCDP`, `setViewportSize`, đóng trong `finally`. Không `.test.mjs` nào import/gọi runner hộp. Kết quả/boxes/errors/hashes: `/work/evidence/nxxe/browser/results.json`; ảnh trong cùng thư mục. Đã xem cả 18 ảnh CDP và ảnh stock `01.png`; nhận xét tại `visual_review.md`.

| Viewport CSS | VI/EN dài | Next / Close | Overflow / focus |
|---|---|---|---|
| 390×844 | Cả hai document settings, lời thoại/tiêu đề dài và từ liền | 332×48 px, cuộn thường tới được, hit-test đạt | Không tràn ngang; cùng controls/focus qua frame |
| 844×390 | Như trên | 526×48 px, cuộn thường tới được, hit-test đạt | Như trên |
| 1280×800 | Như trên | 526×48 px, cuộn thường tới được, hit-test đạt | Như trên |

Sáu ca focus ghi 0 DOM mutations ở frame không đổi và 0 lời gọi `focus()` qua frame không đổi/title đổi/occurrence đổi. Nội dung ngắn lại làm trình duyệt tự clamp scroll; không nhận scroll invariance khi chiều cao nội dung giảm. Dấu và chữ VI/EN hiển thị rõ, không thấy glyph hỏng, tràn hoặc nút không tới được.

Giống fixture NX45, stock shooter được giữ tại ảnh thứ hai để CDP dùng lại trang, rồi dừng process group sau đóng browser. Vì vậy stock summary là snapshot chưa hoàn tất (`pass=false`, phase shot 2), không phải cổng game/world đã đạt; mảng lỗi tải đầu của stock và CDP đều rỗng. Runner NX117 mới là kết quả 101 assertions ở trên. Đây chỉ là bằng chứng chức năng/bố cục DOM CPU, không chứng nhận world, GPU, hiệu năng hoặc visual parity. Không chạy diag vì không sở hữu world/render.

## Selector và cổng cuối

Sau commit mã đã chạy:

```sh
timeout 120s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --json --no-cache > /work/evidence/nxxe/selection.json
timeout 60s node /work/attach/NXXe-in/audit.mjs selection /work/evidence/nxxe/selection.json
timeout 1800s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run --no-cache > /work/evidence/nxxe/selected.txt 2>&1
```

Selection và audit exit 0, **185/1317 tệp, full=false**. JSON lần đầu sau commit mã và `selection_final.json` sau checkpoint báo cáo chọn đúng cùng 185 tệp. Không chạy full suite.

Lượt `--run` bắt buộc đã **timeout, exit 124** tại 1800 s, không tạo dòng tổng `TEST_SELECT`. Không suy diễn hoặc tự tạo dòng tổng cho lượt đó. Nó hoàn tất 70 tệp root/net (579 pass, 12 fail, 2 cancel, 3 skip) và 97 tệp v2 (1791 pass, 10 fail, 0 cancel, 1 skip), rồi bị ngắt trong nhóm pages. Log nguyên bản: `selected.txt`, `selected.exit`. Một process group NX83 tách rời còn sống sau timeout đã được dọn đúng PID sở hữu; xem `selector_timeout_cleanup.json`.

Để hoàn tất phần chưa có kết quả mà không lặp 167 tệp đã xong, đã gọi hàm `runTests` hiện có của chính primer selector với đúng 18 đường dẫn còn lại, từ `remaining_selected.json`, cùng nhóm/cwd/loader mặc định:

```sh
timeout 1800s node --input-type=module - <<'JS' > /work/evidence/nxxe/selected_remaining.txt 2>&1
import {readFileSync} from 'node:fs';
import {runTests} from '/work/attach/primer/test_select.mjs';
const files=JSON.parse(readFileSync('/work/evidence/nxxe/remaining_selected.json','utf8'));
process.exitCode=runTests(process.cwd(),files);
JS
```

Exit **1**, nguyên dòng tổng của riêng lượt tiếp 18 tệp (không phải tổng 185 tệp):

```text
TEST_SELECT pass=210 fail=1 files=18 ms=1104853 skip=19
```

`selected_remaining.txt` và `test_select_literal.txt` giữ dòng trên. Toàn bộ 185 tệp được chọn đã có kết quả qua hai lượt, nhưng lượt bắt buộc không hoàn tất trong deadline. Không tạo dòng tổng giả và không gọi bộ chọn là xanh.

| Lượt / nhóm | Tệp | Pass | Fail | Cancel | Skip |
|---|---:|---:|---:|---:|---:|
| Gốc root/net | 70 | 579 | 12 | 2 | 3 |
| Gốc v2 | 97 | 1791 | 10 | 0 | 1 |
| Tiếp pages | 6 | 76 | 0 | 0 | 5 |
| Tiếp other | 8 | 77 | 0 | 0 | 14 |
| Tiếp server | 4 | 57 | 1 | 0 | 0 |

Đối chiếu lỗi đã quan sát với worktree tách rời đúng BASE, cùng loader và input:

| Tệp | Lượt chọn candidate | Dispatch BASE / chạy riêng candidate |
|---|---|---|
| `tests/e10_hermetic_census.test.mjs` | Host path `tests/npc5/nk1b.test.mjs` chưa được admit | Cùng assertion trên BASE; `base_initial_failures.txt`, exit 1 |
| `tests/gfx_xb2a_provides.test.mjs` | Import `ao_geometry.js → dialects.js` chưa được admit | Cùng assertion trên BASE; cùng log trên, tổng 3 pass / 2 fail |
| `tests/nx87_overlap_fixture_contract.test.mjs` | Parent mutation chạm deadline 100000 ms, các child còn lại bị cancel | Cả BASE và candidate chạy riêng đều **39/39**, exit 0, không sửa assertion/deadline; `base_nx87.txt`, `candidate_nx87.txt` |
| `tests/v2/nx34b_vehicle_templates.test.mjs` | Hai assertion cần source ở commit lịch sử `60351fe1b63ffe550d243cd8e40ca925f8bc1599` | BASE cũng thiếu đúng source ghim, **48 pass / 2 fail**; `base_nx34b.txt`, exit 1 |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 8 lỗi `NX08 session startup failed` trước test body | BASE **0 pass / 8 fail**, cùng lỗi startup; `base_nx76.txt`, exit 1; log launch cho thấy `chrome-pipe.sh EACCES` dưới `/tmp` noexec |
| `server/test/i1g_harness.test.js` | Lượt tiếp thiếu action `catalog` trong cửa sổ bot 2 s | Chạy riêng nguyên tệp: BASE **5/5**, candidate **5/5**, exit 0; `base_i1g.txt`, `candidate_i1g.txt`; không gọi lỗi lượt tiếp là lỗi BASE đã tái hiện |

Hai tệp đầu chạy trên BASE bằng `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs tests/gfx_xb2a_provides.test.mjs`. NX87 dùng cùng lệnh `timeout 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx87_overlap_fixture_contract.test.mjs` ở cả hai cây. Parent NX87 mất 86.8 s trên BASE, 87.8 s trên candidate; tổng tương ứng 98.1 s và 100.9 s. Đây là dấu hiệu timeout theo tải hộp; vẫn giữ kết quả lượt chọn bị lỗi, không gọi toàn bộ selector là xanh. NX34b/NX76 dùng cùng loader/concurrency, `timeout 600s` và đúng từng tệp trên BASE. I1g dùng `timeout 900s node --test --test-concurrency=1 test/i1g_harness.test.js` trong `server/` ở cả hai cây, cùng dependency đã cài sẵn; không cài gói. I1g chạy riêng đạt cả hai cây là dấu hiệu nhạy tải/timing, chưa chứng minh nguyên nhân của lần thiếu catalog. Hash test/harness/parser giống nhau trong `base_failure_inputs.json`; chi tiết ở `dispatch_comparison.md`. NX76 không mở thêm phiên Chromium hoạt động; wrapper launch đã bị EACCES. Không sửa lỗi ngoài scope và không lặp các kiểm tra đã đạt không liên quan.

23 skip có sẵn gồm dữ liệu actor RELB, hai bộ input R0, G23 D3, storage commit ghim của Pages, Python/Pillow và các kiểm tra host/mac không có môi trường phù hợp. Không tính chúng là pass, không tải/cài thêm hoặc sửa gate. 76 ca NX117 mới không có skip/cancel/TODO.

Contracts exit 0: **17 REQUIRES trên BASE, 2 Provides trên final**. Hai log gate G12c/G15b do dispatcher/depsd thẩm định; hộp không có lịch sử integration để tái chứng nhận log ngoài packet. `contracts.txt` giữ đầy đủ từng regex.

Provides:

```text
js/npc80/street_news.js :: export function nextStreetNews\b
js/npc80/talk_ui.js :: export function createNpcTalkView\b
```

Scope/brands sau checkpoint báo cáo exit 0, **12 tệp**, không ngoài WRITE_SET, không brand hit; log `scope.txt`, `brands.txt` (bản code-only ở `scope_code.txt`, `brands_code.txt`). Kết quả kiểm cuối sau báo cáo ở `scope_final.txt`, `brands_final.txt`; tự rà soát A1–A5 và từng gate ở `/work/evidence/nxxe/self_review.md`. Thông báo `git cat-file` không có đường dẫn test/fixture trên BASE là phép kiểm new-only dự kiến, audit vẫn exit 0.

Primer acceptance checker chạy sau commit với `timeout 120s node /work/attach/primer/accept_check.mjs --tag NX117 --spec /in/task.md --report docs/NX117_REPORT.md --no-tests --out /work/evidence/nxxe/accept_check.json`. `--no-tests` tránh chạy lại các tệp đã hoàn tất; không thay kết quả selector timeout/lỗi/skip kể trên. Đây chỉ là kiểm cấu trúc hồ sơ, không chứng nhận bộ test xanh. Báo cáo được sao nguyên byte thành `/work/evidence/nxxe/NXXe_REPORT.md`.

## Bài học sẵn để nối KNOWLEDGE

- Tin phố tương lai phải sao tiêu đề authored; variant lead của street event dùng thời gian còn lại của sự kiện active, không dùng làm lời báo trước.
- Dùng shared game clock 7175 giây/ngày, cộng 24 vào giờ ngày kế và floor synchronized instant trước shared rules. Online không sync thì không có tin.
- View không được truyền context từ caller có thể dùng frame hook hiện có, sở hữu listener theo root; cache dữ liệu hiển thị để frame không chạm controls/focus.
- Binding account/client phải theo vòng đời hội thoại; client mới current không đủ để dùng lại level show của tài khoản cũ.
- Fixture DOM nhỏ có thể kiểm layout VI/EN/touch/focus qua một phiên stock shooter và CDP. Summary shooter đang chờ ảnh sau không phải chứng nhận world/GPU.

STATUS: PARTIAL — A1–A5 đạt; selector bắt buộc timeout ở 1800 s. Phần kiểm tiếp đã hoàn tất, còn lỗi BASE/môi trường và hai lỗi timing không tái hiện khi chạy riêng; chưa có bộ chọn xanh trọn lượt.
