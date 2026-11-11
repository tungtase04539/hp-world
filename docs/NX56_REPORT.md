# NX56 / NXKb — huy hiệu thứ hạng và bảng thi

BASE: `500363d0793c7b811cb7f4b104160e5e465c61b8` (bản sao `noibo` lúc giao việc). Implementation: `130ecaa`.
Đầu vào chỉ đọc: `/work/attach/primer/PROJECT_PRIMER.md`, `KNOWLEDGE.md` (gồm §8e), `docs/v2/I1_PHONE.md`, `/work/attach/NXKb-in/facts.json` và `D1_badges.md`.
Bằng chứng: `/work/evidence/nxkb/`; BASE được ghi trước khi sửa production.

## Thay đổi và hợp đồng

G14 có `OrdinalRankBadgeModel` / `CupDivisionBadgeModel` qua `makeModel`, descriptor D1 §9 / §10 không provisional, hai public renderer cùng `update`. Model và hàm model frozen; mọi state được yêu cầu hợp lệ đều được giữ. Badge không có nút hay hành động, root `section` nhận `role="img"`, tên truy cập từ `stateWord`, `title` HTML và giá trị hiển thị.

Ordinal chỉ nhận số nguyên an toàn từ 1 đến `Number.MAX_SAFE_INTEGER`. Giá trị không hợp lệ, gồm 0, thành `Chưa xếp hạng` / `Unranked`; số hợp lệ hiển thị chữ số nguyên không dấu chấm. Chỉ podium hạng 1 có glyph `d1-cup`, glyph ẩn với accessibility. Division nhận row do caller cấp, kiểm ID `^[a-z_]+$` và cả hai tiêu đề VI/EN không rỗng; row lỗi/null dùng `Bảng chưa rõ` / `Division unavailable`. Kit không đọc bảng bậc nghề hay import luật division.

Các consumer dùng `view.card` hiện hữu: podium, từng hàng và pinned có hạng của rep; badge bên trong `span.v2-cups-rank` của cả allTime/form; bảng hiện tại và bảng cờ tướng. `pinnedRank`, `current.divisionRow`, `chessDivisionRow` là dữ liệu view mới. `WEEKLY_CUPS.divisions` được resolve trong cups, ID lạ truyền null. Không tách hay viết lại câu từ chuỗi: pinned, current.position, lastWeek và các đơn vị giữ nguyên cho đầu vào giống nhau.

CSS dùng token hiện hữu và selector có `.v2k-*` ở compound cuối. Ordinal inline-flex, well 44px, chữ Saira 20 / podium 28, chip pinned nhỏ; well nở theo số dài. Chip division tự xuống dòng theo tiêu đề dài. Các giá trị hàng rep và cups căn về cạnh phải. `.v2-cups-chip` còn lại đều SPAN, không viền, dưới 44px; `p.v2-cups-position` vẫn 22px.

`RankBadge` vẫn chỉ biểu diễn bậc nghề. Fixture `preserved.json` lấy từ BASE trước khi sửa lưu toàn bộ export/descriptor cũ, 44 tổ hợp model bậc nghề và 10 kết quả `fmtMoney`; regression so sánh chính xác. Kit giữ nguyên hai import, không glyph mới, asset mới, animation mới hay ánh xạ nghề từ vị trí/array order. Bốn tệp production duy nhất được sửa là `js/ui/v2kit.js`, `css/v2/kit.css`, `js/phone/rep.js`, `js/v2/cups_tab.js`.

## Red / green và chức năng

Regression đầu tiên mount rep/cups thật qua lifecycle I1 và G14 thật, dùng `withTestDOM` I1 hiện hữu và DTO tường minh qua readiness/request port. Chạy trước sửa production: `base-red.tap`, exit 1, 0 pass / 4 fail / 0 skip. Cả bốn lỗi là thiếu role=img cho hạng 214 / bảng Tân binh ở VI/EN; không lỗi import export chưa tồn tại. Mã test nguyên lúc chạy đỏ được giữ trong `base-red-test.mjs`. Sau triển khai cùng bốn ca đạt 4/4 (`first-green.tap`).

Regression đầy đủ kiểm 1/2/3/4/214/số nguyên an toàn lớn nhất, null/NaN/0/âm/phân số/Infinity/string/object/unsafe integer; thứ tự DTO không theo hạng; ba division canonical và ID/row lỗi; deep freeze, state, render/update và listener; tên/role/title/value, glyph ẩn, không ánh xạ nghề; câu chữ nguyên vẹn; vote UUID/body, điều hướng, refresh, focus/scroll, đóng/đổi tài khoản, solo/flag-off và readiness trả muộn.

| Lệnh từ `/work/repo` | Kết quả / bằng chứng |
| --- | --- |
| `timeout 300s node --test --test-reporter=tap --test-concurrency=1 tests/v2/nx56_standings_badges.test.mjs` | exit 0, 16/16, 0 skip; `nx56-green.tap` |
| `timeout 300s node --test --test-reporter=tap --test-concurrency=1 tests/v2/g14_models.test.mjs tests/v2/g14_static.test.mjs tests/v2/g17a_client.test.mjs` | exit 0, 101/101, 0 skip; `compatibility-green.tap` |
| `timeout 480s node tests/v2/fixtures/nx56/viewport.mjs --out /work/evidence/nxkb/viewport` | exit 0, 18/18 cảnh, 0 lỗi; `viewport.log`, `viewport/summary.json`, `viewport-counts.json` và 18 PNG |
| `CHROME_PATH=/usr/bin/chromium timeout 480s node --test --test-reporter=tap --test-concurrency=1 tests/v2/g17b_cups_tab_dom.test.mjs` | exit 0, 96/96, 0 skip; `g17b-dom.tap`, `g17b-dom/` |
| `timeout 1800s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run` | hai lượt exit 124; lượt bổ sung 2400s hoàn tất exit 1, 2176 pass / 20 fail có sẵn / 30 skip; ba log selector được giữ |
| `timeout 60s node /work/attach/NXKb-in/check.mjs contracts --phase candidate --repo .` | exit 0, 12 REQUIRES + 4 Provides; `contracts-final.json` |
| `timeout 60s node /work/attach/NXKb-in/check.mjs scope --repo . --base "$BASE"` | exit 0, 9 tệp đúng WRITE_SET, 0 denied; `scope-final.json` |
| `timeout 120s node /work/attach/NXKb-in/check.mjs brands --repo . --base "$BASE"` | exit 0, 9 tệp, 0 hit thêm; `brands-final.json` |
| `timeout 30s git diff --check "$BASE"` | exit 0; `diff-final.log`, `diff-final.stat` |

Mọi lệnh browser dùng Chromium có thật `/usr/bin/chromium` 156 và `PW_PATH=/usr/local/lib/node_modules/playwright-core/index.mjs`; không download/cài phụ thuộc. G17b DOM đã thực thi, không skip. Nhánh thiếu Chromium cũng chạy thử: `CHROME_PATH=/work/evidence/nxkb/chromium-unavailable timeout 30s node tests/v2/fixtures/nx56/viewport.mjs --out /work/evidence/nxkb/viewport-missing-chromium`, exit 1 như mong đợi, `pass:false`, không mở browser; không có passing skip. Các phiên viewport, G17b và selector được đóng trước phiên browser kế tiếp; không chồng browser.

Viewport cuối dùng consumer và CSS thật với DTO cố định: rep/cups/ranking ở 390×844, 844×390, 1280×900; ngày VI/blur/full và đêm EN/solid/reduced-motion. Tổng 18 cảnh, 186 badge, 60 control, 18 PNG; 18/18 lookup Playwright `getByRole('img', {name, exact:true})` khớp tên của consumer thật. Không tràn ngang, cắt badge/chữ, lỗi page/console/request; giữ căn cạnh phải, chip SPAN dưới 44px và dòng vị trí 22px. Tiêu đề dài VI/EN và `9007199254740991` được đo cả bounds, scrollWidth và text rect. Đã xem ảnh nhỏ ở cả ba kích thước. Lượt đầu fixture báo sai căn phải khi dùng `elementFromPoint` với hàng ngoài viewport; sửa phép đo đọc padding trực tiếp từ chính hàng, giữ bằng chứng `viewport-first/`, rồi chạy lại toàn matrix xanh. Không sửa production để xử lý lỗi phép đo.

Selector không chọn `tests/uikit.test.mjs` hay `tests/ui3_integration.test.mjs` (`ui-regression-selection.json`); đã chạy bổ sung cả hai qua Chromium thật: `timeout 300s node --import /work/evidence/nxkb/chromium-box.mjs --test --test-reporter=tap --test-concurrency=1 tests/uikit.test.mjs tests/ui3_integration.test.mjs`, exit 0, 7/7, 0 skip (`uikit-ui3.tap`). Preload QA ngoài repo chỉ thêm `--no-sandbox` / `--disable-dev-shm-usage` cho hộp; không đổi assertion hay mã ứng dụng.

## Đối chiếu BASE và giới hạn

Selector chọn 203/1261 tệp (`full=no`), không chạy toàn suite. Lượt đầu `test-select.log` exit 124 sau 1800s khi đang chạy `test/kf1c_rare.test.js`, không có dòng TEST_SELECT tổng kết. Lượt này có chạy đối chiếu BASE đồng thời, làm tăng tranh chấp CPU. Lượt thứ hai chạy riêng đúng timeout yêu cầu vẫn exit 124 tại `test/kf1b_authority.test.js` (`test-select-final.log`), không có tổng kết. Lượt bổ sung dùng cùng `--base`/`--run`, Chromium, tập chọn và assertions, chỉ cho phép `timeout 2400s` để hoàn tất; không sửa selector hay giảm ca kiểm. Lượt bổ sung hoàn tất exit 1 sau khoảng 1990s (`test-select-complete.log`):

```text
TEST_SELECT pass=2176 fail=20 files=203 ms=1990150 skip=30
```

20 kết quả fail thuộc tám tệp, gồm ca cha/con và tên lặp từ consumer cũ; so sánh 18 tên riêng biệt (không suy từ số lần reporter in). `baseline-complete-comparison.json` xác nhận 18/18 trùng tên BASE, không lỗi mới chưa đối chiếu. 30 skip thuộc các test hiện hữu (thiếu nguồn OSM/Overture, Git asset pin, D3, audit, Pillow/host hoặc giả thuyết đã bỏ); nguyên dòng và lý do tại `test-select-skips.json`. NX56, G14/G17a, G17b DOM và uikit/UI3 đều không skip. Các skip này không phải chứng nhận đầu vào đang thiếu đã đạt.

18 tên lỗi riêng biệt đã tái hiện trên worktree đúng BASE (`baseline-comparison.json` và `baseline-complete-comparison.json`, 18/18 khớp, không tên chưa khớp). Các nhóm lỗi:

- `E10 every pinned Git, host or box input declares its environment contract`: host path ở `tests/npc5/nk1b.test.mjs`.
- `XB2a static isolation: only admitted kit clients, pure workers, brands and allowlist`: cạnh `ao_geometry.js -> dialects.js`.
- `SENS1: ports, cargo jobs, scenery, labels and generated footprints stay identical to the approved base`: Git đầu vào lịch sử không có trong snapshot hộp.
- `G3a current port integration boundary: default graph, flag, inert imports and contracts` và `G3c current port integration boundary: default graph, flag, inert imports and contracts`: `NX21_CRANE_LAYOUT`, predictor 390×844 ngoài stage.
- `I1d online queue: real G8 position and leave command use QueueCard and preserve the UUID`: `assert.ok(row)` tại `i1d_online.test.mjs:16`.
- NX21: `ordinary G3a/G3c consumers need no historical revision`, `mutations and positive controls execute through BOTH old consumers`, `source export has no Git, tags, ancestors or git executable`, `writes its complete executable proof matrix`; sáu ca con `guarded-enabled-only-import`, `innocuous-props-implementation`, `CRLF-text` × G3a/G3c đều lặp lỗi predictor nêu trên.
- NX34b: hai ca `pinned-base legacy and active transport geometry, materials, handling and sockets are identical excluding UUIDs` và `render builders, legacy physics, street shader sharing and import graph stay byte-identical to pinned base`; thiếu Git revision lịch sử trong snapshot.

Bằng chứng nguyên: `base-root-failures.tap` (exit 1, 11 pass / 3 fail), `base-port-failures.tap` (exit 1, 2 pass / 2 fail), `base-i1d-online.tap` (exit 1, 4 pass / 1 fail), `base-nx21-nx34.tap` (exit 1, 83 pass / 14 fail). Không sửa test/luật/đầu vào ngoài allowlist và không repin baseline.

15/15 hash nguồn trong `facts.json` khớp checkout trước sửa (`base-inputs.json`). Ba `REQUIRES_LOG` khớp mergeMarkers được attachment cung cấp (`requires-log.json`): G14 `a947fad3`, I1d `72705ff3`, G17bF `73879852`. Git hộp có một commit gốc nên không khẳng định lịch sử merge tồn tại tại chỗ; không dựng lại lịch sử.

Viewport chỉ chứng minh layout/chức năng trên CPU Chromium, không chứng nhận GPU/performance/visual parity. Không thay world/render nên world diag không áp dụng. Không sửa KNOWLEDGE, rule/shared, phone infrastructure/routes, Activities, Board API v1, split hold fishing/kite, server, token, sprite, asset, dependency hay nội dung bản đồ. Không push/deploy.

## Tự rà và nghiệm thu

Đã đọc lại acceptance 1–4; từng PASS/FAIL, lệnh/exit và đường dẫn bằng chứng được ghi tại `/work/evidence/nxkb/self_review.md`. Mã production đóng băng lúc 17:51 UTC (T+15), 4/4 hash giữ nguyên tới kiểm cuối (`implementation-freeze.json`, `write-set-final.json`). Phạm vi chốt là 9 tệp: bốn production, một regression, ba fixture và báo cáo. Audit bao gồm thay đổi đã commit, staged, unstaged, untracked; không đường dẫn cấm, symlink hay tệp không thường. `readonly-contracts.json` giữ 8/8 boundary bất biến.

Commit triển khai `130ecaa`; báo cáo tiến độ `cb883c7`; cập nhật cuối là commit tiếp theo, không rewrite lịch sử. Cổng sau commit sẽ chạy `timeout 3600s node /work/attach/primer/accept_check.mjs --tag NX56 --spec /in/task.md --report docs/NX56_REPORT.md --tests-timeout-sec 3300 --out /work/evidence/nxkb/accept-check.json`, với Chromium/PW_PATH nêu trên; nó chạy lại cùng selector và phân loại tệp lỗi trên worktree BASE. Kết quả gốc và kiểm sau commit được lưu trong `accept-check.log` / `accept-check.json` và self-review; nếu phát sinh lỗi mới, trạng thái phải hạ và ghi rõ.

## Ghi chú có thể nối vào KNOWLEDGE (tệp gốc chỉ đọc)

- NX56: G14 có OrdinalRankBadge (§9) cho vị trí 1..N và CupDivisionBadge (§10) cho division thi, tách khỏi RankBadge bậc nghề. Caller resolve division canonical rồi truyền `{id,title:{vi,en}}`; ID lạ truyền null. Kit không import luật cups hay suy bậc nghề.
- Rep/cups dùng badge thật qua I1 `view.card`; thêm pinnedRank/current.divisionRow/chessDivisionRow thay vì parse câu. Giữ nguyên pinned/current.position/lastWeek, slot span thứ hạng cups và hành động/lifecycle.
- Bằng chứng NX56 tại `/work/evidence/nxkb/`, báo cáo `docs/NX56_REPORT.md`; CPU gallery không thay chứng nhận world/GPU/public v2.

STATUS: GO
