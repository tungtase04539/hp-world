# WALLETFIX1 — Giữ số dư đã thấy ở bản 1

## Kết quả

Đã dùng chung seed cho `readSoloFunds()` và `createSoloFundsWallet()`. Khi QUAN chưa có số dư, người cũ nhận `interior.balance ?? 150000`; tiền LIFE2 cũ chuyển vào đúng một lần bằng receipts hiện hữu. Người mới chỉ nhận 40000; lần đọc HUD trước khi LIFE2 khởi tạo cũng là 40000. QUAN đã lưu, kể cả số dư 0, được giữ nguyên cùng metadata.

| Ca | Bối cảnh trước boot bản 2 | Số dư sau boot 1 / 2 / 3 |
|---|---|---|
| A | LIFE2 cũ 40000; QUAN chưa ghi | 190000 / 190000 / 190000 |
| B | LIFE2 cũ 40000; QUAN 150000 | 190000 / 190000 / 190000 |
| C | Có dấu vết bản 1; không LIFE2, không QUAN | 150000 / 150000 / 150000 |
| D | QUAN 150000; không LIFE2 | 150000 / 150000 / 150000 |
| Mới | Không dấu vết trước boot | 40000 / 40000 / 40000 |

Đã mua cần 15000 rồi ghế 18000 từ ví A: còn 157000, gửi lại giao dịch và hai lần tải lại không trừ/cộng thêm. Giữ fallback nội thất 9000 và 0, QUAN 0, food/earned, retry sau lỗi lưu, và khả năng đọc HUD khi storage bị chặn. Online/server và implementation bridge V2 không đổi; `V2_DEFAULT = false` vẫn giữ.

## Base và quyết định

- Nhánh công việc: `mac/WALLETFIX1`; base duy nhất `03218dd528e88f30a4d509e901e70c6fb5858b0f`.
- Quyết định WALLETFIX1 của orchestrator theo quyền owner, 17/11: giữ toàn bộ tiền bản 1 từng hiển thị, bao gồm 150000 QUAN chưa ghi và coins LIFE2; starter người mới vẫn 40000. Vì vậy B=190000 là đúng, A/C là các ca mất tiến độ trước sửa.
- Đã đọc `CLAUDE.md`, phần GEARFIX1 của `KNOWLEDGE.md`, primer MAC_ATTACH và finding `fixes/js/interior/solo-shop.js` trong `AUDIT_1711B.json`. Không dùng local noibo làm diff target.

## Chụp trạng thái trước boot

`soloFundsSeed()` chạy ngay khi module nạp, trước initializer ứng dụng; snapshot gắn với đối tượng Storage bằng WeakMap. Hai đường đọc gọi chung `seededSoloFunds()`. Khởi tạo ví ghi `soloSeed = {version:1, returning, balance}` cùng balance trong một lần ghi QUAN. Read-only HUD không ghi storage. Khóa bản 2 ghi sau snapshot không đổi quyết định. Nếu QUAN đã có balance thì không seed lại; seed đã lưu còn dùng được nếu balance thiếu. Không quét toàn bộ localStorage.

Danh sách chính xác gồm LIFE2 legacy (`coinsMerged !== true`) và 10 khóa dưới đây. Các writer đã đối chiếu bằng `git show 6f01789e7:<file>`; trích dẫn đầy đủ ở `E/release1-key-writers.txt`.

| Khóa | Writer trong release 1 `6f01789e7` |
|---|---|
| `hp3d.life2.solo.v1` | `js/life2.js:17,19,71` |
| `hp3d.quan.solo.v1` | `js/interior/solo-shop.js:24` |
| `hp3d.interior.solo.v1` | `js/interior/index.js:217` |
| `hp3d.economy.solo.v1` | `js/interior/solo-shop.js:9,22` |
| `hp3d.home.solo.v1` | `js/interior/solo-shop.js:17`; `js/home.js:118` |
| `hp3d.life.solo.v1` | `js/life_solo.js:16,23,61` |
| `hp3d.progress.v1` | `js/quests.js:29,34` |
| `hp3d.quest3.v1` | `js/quest3_solo_tutorial.js:6,62` |
| `hp3d.interior.phone.solo.v1` | `js/interior/index.js:231` |
| `hp3d.lastPos` | `js/main.js:981` |
| `hp3d.phone.met.v1` | `js/main.js:878` |

Không thêm khóa settings chưa xác minh. Test độc lập kiểm từng khóa trên, và cố tình ghi cả 10 khóa sau lúc import để chứng minh boot bản 2 không tự biến người mới thành người cũ. Nếu không còn bất kỳ dấu vết lưu nào thì không thể phân biệt lịch sử đã chơi; theo định nghĩa task, đó là ca fresh.

## Kiểm thử

- Syntax: mọi JS/MJS đổi đều kiểm bằng `node --input-type=module --check < file`; `git diff --check` sạch.
- `node --test tests/walletfix1_returning.test.mjs tests/gearfix1_wallet.test.mjs`: 22 pass, 0 fail. Cùng lệnh có `--import ./tests/net/register.mjs`: 22 pass, 0 fail.
- Cùng byte hồi quy mới, dùng `WALLETFIX1_SOURCE_REF=03218dd528e88f30a4d509e901e70c6fb5858b0f` đọc immutable production source qua Git: cả plain và preload đều 4 pass, 8 fail. Đỏ ở A, C, HUD fresh, khóa returning, boot writes, retry seed, storage bị chặn và chi tiêu sau migration; B/D/interior/V2 vẫn xanh.
- GEARFIX1 đã đổi oracle chạy trên base qua `GEARFIX1_SOURCE_REF`: 7 pass, 3 fail ở các ca legacy thiếu QUAN, đúng hành vi phải đổi.
- G20 sau cập nhật oracle: 20 pass, 0 fail. Implementation migration/bridge V2 không đổi. NX212: bản gốc trên base 15 pass/0 fail; candidate plain và preload đều 15 pass/0 fail; chỉ chuẩn hóa chính xác một chuỗi số tiền sau khi assert 40000, giữ bốn hash DOM cũ.
- Tìm import/source reference chỉ trong repo; `E/wallet-importers.json` lưu 8 test import trực tiếp và 25 test import/đọc source. Cả 25 có trong selection. 8 tệp import trực tiếp: bản gốc trên base 71 pass/0 fail; candidate 71 pass/0 fail, cộng census E10 3 pass/0 fail.

Tám tệp: `tests/act_style_b_hobby.test.mjs`, `tests/j12aFF_directory.test.mjs`, `tests/j12aF_integration.test.mjs`, `tests/j12a_kite_hook.test.mjs`, `tests/net/interior_fixes.test.mjs`, `tests/pages/rgclean3d_slice.test.mjs`, `tests/v2/g20_legacy.test.mjs`, `tests/v2/g20_migrate.test.mjs`. Hai test ví dùng source evaluation có gate riêng nêu trên.

Selector chính (mọi lệnh selector bọc `timeout 90m`, `HPW_NO_DEPLOY=1`, TMPDIR riêng):

```text
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 03218dd528e88f30a4d509e901e70c6fb5858b0f --run
TEST_SELECT pass=7803 fail=31 files=694 ms=3274742 skip=24
```

Lượt bổ sung chạy lại các oracle/census sau khi sửa và 15 tệp phát sinh từ dependency census:

```text
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --files tests/act_style_b_hobby.test.mjs,tests/e10_hermetic_census.test.mjs,tests/v2/nx212_street_news.test.mjs --run
TEST_SELECT pass=1206 fail=13 files=97 ms=538729 skip=18
```

Selection ban đầu 695/2062, selection cuối 710/2062, đều `full=no`; hợp hai lượt phủ đủ 710 tệp (trừ một Darwin quarantine ghi bên dưới). Lượt chính đã đọc act_style, E10 và NX212 trước lúc sửa oracle; cả ba đã xanh trong lượt bổ sung, ngoài gate riêng. Hồi quy ví cuối cùng có 12 ca thay vì 11 ca lúc selector chính đọc tệp: gate cuối plain/preload đã chạy đủ 12 ca cùng 10 ca GEARFIX1, đều 22/22. Không cộng hai lượt selector thành tổng test vì có tệp trùng. Log nguyên bản: `E/test-select-run.log`, `E/test-select-followup.log`; phân loại từng tệp đỏ: `E/selector-base-classification.json`.

Sau khi thêm báo cáo, selector `--json` vẫn chọn 710 tệp, `full=false`, không phát sinh test chưa chạy; receipt `E/selector-coverage.json`.

Cả hai selector trả mã 1. Trong 31 fail thô của lượt chính: 26 trùng base (24 base/env và 2 nền có sẵn), 3 oracle/census đã sửa và xanh ở lượt bổ sung, 2 event fail thuộc timeout NX265 (child + parent) đã chạy lại xanh trên cả base và candidate. Cả 13 fail của lượt bổ sung đều trùng base. Không còn tệp đỏ chưa phân loại; đối chiếu cuối ở `E/selector-final-audit.json`.

Đối chứng lỗi nền đã hoàn tất:

| Tệp / nhóm | Base trên Mac | Phân loại / nguyên nhân |
|---|---|---|
| `tests/nx86_mackit_negative_fixture.test.mjs` | 2 pass, 4 fail | base/env: `prctl` không có trên macOS |
| `tests/v2/i1e_activation.test.mjs`, chỉ smoke timeout | 0 pass, 1 fail | base/env: `ENOENT scandir /proc`; test/helper đọc nguyên byte từ Git base, các dependency đổi của job cũng được map về base |
| `server/test/i1e_internal.test.js`, chỉ rejected options/startup timeout | Base và candidate đều 0 pass, 1 fail | base/env: đọc `/proc/self/task/<pid>/children` tại dòng 31 trả `ENOENT`, trước khi spawn fixture timeout; log `E/i1e-internal-{base,candidate}.log` |
| `server/test/i1a_economy.test.js`, chỉ durable reopen | Base và candidate đều 0 pass, 1 fail | base/env: fixture ghim `mkdtemp /work/i1a-restart-XXXXXX` tại dòng 51, `ENOENT` trên Mac; log `E/i1a-reopen-{base,candidate}.log` |
| `server/test/fix_auth_refresh_growth_own.test.js`, chỉ rotation chains | Base và candidate đều 0 pass, 1 fail | base/nền có sẵn: assertion limiter tại dòng 69 nhận false thay vì true; không đổi auth/limiter; log `E/refresh-growth-{base,candidate}.log` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 0 pass, 3 fail | base/env: hai ca `minimizedReplay.verified=false` tại dòng 18/33; clean sequence trả `child-rss-ceiling/resource-baseline` trên Node 24 arm64. Giữ trần RSS 1 GiB và toàn bộ assertion; log `E/nx140-base.log` |
| `tests/v2/nx07_migration_scope.test.mjs` | 1 pass, 2 fail | base/env: supervisor yêu cầu Linux `/proc` và subreaper |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` + `nx76_phone_fixture_ownership.test.mjs` | 2 pass, 12 fail | base/env: cùng 4 lỗi NX75 và 8 lỗi NX76 trên base |
| `tests/nx20_hermetic_inputs.test.mjs` | 24 pass, 2 fail | base/env: snapshot hình học G5b lệch bit cuối float trên arm64, ví dụ −0.7253087079993067 so với −0.7253087079993069 |
| `tests/qa/nx265_d13_evidence.test.mjs`, lọc incompatible | Base 15/15, candidate 15/15 khi chạy lại | Transient timeout: child của ca weather mismatch chạm đúng giới hạn 20000 ms trong selector; không nới timeout/assertion |
| Build HEAD | 1 pass, 1 fail (lọc ca HEAD) | base/nền có sẵn: `assets/art/cde/D_portrait_man_ga.webp` thực tế 10650 byte, ledger ghim 42648; asset/ledger không đổi trong job |

I1e giữ child/grandchild sống sau lỗi `/proc`. Đã xác minh từng PID còn là hậu duệ shell của phiên này và cwd trong worktree, dừng từ lá lên bằng SIGTERM; worker tự thoát sau khi child đóng, không signal worker. Đối chứng base cũng dùng cùng quy trình; receipts `E/i1e-owned-cleanup*.json`, `E/i1e-base-cleanup.json`, không đụng PID công việc khác. Selector tiếp tục đến các nhóm sau; không sửa test/helper Linux để làm xanh trên Mac.

Darwin quarantine: `tests/fix2fu_watchdog.test.mjs` được primer in `TEST_SELECT_DARWIN_SKIP` vì `/proc` và fixture detached; ghi nhận base/env, Linux CI chạy lại. Không dùng FULL; không có SELECTOR_FULL_SKIPPED vì cả hai selection đều `full=no`. Các browser test có sẵn vẫn chạy headless theo selector, gồm G9 Chromium phone đã pass; không suy thành bằng chứng GPU cho WALLETFIX1.

## Test oracles updated

Mọi thay đổi dưới đây viện dẫn quyết định WALLETFIX1 ngày 17/11: returning phải giữ `interior.balance ?? 150000`, fresh chỉ 40000, seed phải lưu cùng quyết định trước boot. Không xóa test hay nới assertion khác.

| Tệp:dòng sau sửa | Trước → Sau | Lý do |
|---|---|---|
| `tests/gearfix1_wallet.test.mjs:59,62,63,64` | 40000 → 190000; 41800 → 191800 | Save bán cá là LIFE2 legacy, phải giữ thêm QUAN 150000 trước bán; replay/quantity/daily vẫn kiểm nguyên |
| `tests/gearfix1_wallet.test.mjs:68` | `[{},17000,17000]` → `[{},17000,167000]` | Legacy thiếu QUAN phải giữ 150000 |
| `tests/gearfix1_wallet.test.mjs:111` | retry 17000 → 167000 | Retry seed không được làm mất 150000 |
| `tests/act_style_b_hobby.test.mjs:122` | balance 40000 → 190000 | Fixture đã có LIFE2 40000 từ trước boot; right/middle/disabled/swipe và mua cần giữ nguyên |
| `tests/v2/g20_migrate.test.mjs:68-71` | Fresh flag-off reader bằng V2 historical default 150000 → kiểm riêng fresh 40000 và giữ V2 default 150000 | Hai hợp đồng khác nhau theo quyết định starter; các ca QUAN/interior đã lưu vẫn phải khớp |
| `tests/v2/g20_migrate.test.mjs:150` | Regex fallback QUAN cũ → regex seed chung nhánh returning 150000/fresh 40000 | Vẫn ghim default trừ của V2 bằng 150000, không thay migration |
| `tests/v2/nx212_street_news.test.mjs:178-182` | Hash trực tiếp DOM có 150000 → assert đúng một giá trị 40000, chỉ thay giá trị đó về 150000 khi so bốn hash cũ | Đổi duy nhất số dư fresh theo quyết định; pin toàn bộ DOM, VI/EN và native/desktop giữ nguyên |
| `tests/v2/g20_legacy.test.mjs:225,229,235` | Golden funds/QUAN chỉ có balance → thêm đúng `soloSeed:{version:1,returning:true,balance:900000}` | Bắt buộc lưu quyết định cùng seed; toàn bộ balance 300000 và chuỗi storage khác vẫn ghim nguyên |

## Ngoài WRITE_SET (cần thiết)

- `tests/v2/g20_migrate.test.mjs`, `tests/v2/g20_legacy.test.mjs`, `tests/act_style_b_hobby.test.mjs`, `tests/v2/nx212_street_news.test.mjs`: các oracle chặn đúng hành vi cũ bắt buộc đổi, chi tiết before/after ở trên; áp dụng quyền cập nhật oracle ngoài scope ngày 14/11.
- `KNOWLEDGE.md`: thêm 6 dòng ghi quyết định migration và supersede seed-0 GEARFIX1, theo yêu cầu `CLAUDE.md`.
- `docs/WALLETFIX1_REPORT.md`: báo cáo task, bằng byte với `E/WALLETFIX1_REPORT.md` và báo cáo trong jobs-out.

## Incidental

`tests/e10_hermetic_census.test.mjs:29`: thêm đúng 1 dòng registry cho `WALLETFIX1_SOURCE_REF`, khai báo Git input là opt-in, bounded, fail nếu thiếu pin. Chỉ cần vì test mới xuất hiện; không đổi assertion hay logic census.

## Bằng chứng và giới hạn

`E/owner/tom_tat.txt` có 7 dòng tiếng Việt. Theo SPEED RULE, không chụp GPU; đây là bằng chứng Node về số dư/receipts và luồng mua thật, không phải chứng nhận hình ảnh GPU. Không sửa DOM/canvas text; không cần đường UiText mới. Evidence E không nằm trong commit. Không push, deploy, release, restart server hay sửa config `core.worktree`; không đọc auth home/credentials. Đã dọn worktree base tạm và toàn bộ TMPDIR riêng dưới `~/hp-world-work/tmp`; receipt `E/temp-cleanup.json`. Không gửi signal trong lần dọn cuối.

STATUS: GO
