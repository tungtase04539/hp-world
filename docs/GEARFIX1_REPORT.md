# GEARFIX1 — thống nhất Ví solo và sửa scope CSS tab-fade

- Ngày: 17/11/2026. Nhánh: `mac/GEARFIX1`.
- Base duy nhất: `62515e60264292eb2f25796343ee10461f41ef8f`.
- Đã đọc CLAUDE.md, phần LIFE2/ACTGEAR/J11 của KNOWLEDGE.md, primer đính kèm và hai finding `group=gear` của AUDIT_1711.json qua MAC_ATTACH.

## Kết quả sản phẩm

LIFE2 solo khi V2 tắt dùng cùng số dư QUAN mà điện thoại đọc qua `readSoloFunds`, ghi qua `writeSoloFunds`. Khi khởi tạo LIFE2 cho lượt chơi mới, ví chung nhận 40.000 đ; mua cần sơn đỏ 15.000 đ làm cả hai Ví còn 25.000 đ. Tải lại giữ đúng số dư và cần đã mua. Số dư QUAN/nội thất đã lưu, kể cả 0, được giữ nguyên; không đổi mặc định hay công thức của adapter V2 hiện có.

Tiền LIFE2 cũ chưa ghép được chuyển một lần, kể cả save đã có gearV=2 hoặc coinsMerged=true nhưng còn tiền bán cá khi V2 tắt. Nếu chưa có số dư chung, migration bắt đầu từ 0 để không cộng thêm starter. Receipt và số dư được ghi cùng một bản QUAN; chỉ xoá coins sau khi mọi chunk thành công. Receipt được kiểm lại cả khi Ví V2 gắn muộn, tránh cộng trùng sau lỗi ghi LIFE2. Khi không thể khởi tạo storage, giữ coins chờ thử lại và không làm hỏng khởi tạo game.

Rule mask của tab Túi đồ/Xem hàng được chuyển lên trước comment J11. Hai gradient dùng `black` thay `#000`, cùng alpha và cùng độ dài fade 24 px. Không đổi giá, danh mục, quyền đồ mặc định, cờ V2 hoặc cổng phát hành sạp.

## Kiểm thử

| Kiểm tra | Kết quả |
| --- | --- |
| Regression mới `tests/gearfix1_wallet.test.mjs`, plain | 10/10 |
| Cùng regression với `--import ./tests/net/register.mjs` | 10/10 |
| Cùng byte regression với nguồn base, plain và preload | 0/10; đỏ cả lỗi Ví và CSS, không phải lỗi import |
| Mã cuối: Ví + interior + migration/bridge V2 + ACTGEAR1 + style + ba fixture J12 + regression | 77/77 |
| `act_style_b_hobby`, `j11_phone_fit`, `nx22_j11_scope` | 82/82 |
| Ba fixture J12 câu cá/diều | 24/24 |
| ESM syntax `node --input-type=module --check < file` | Đạt cho mọi JS/MJS thay đổi và runner ảnh |

Regression tự nạp register ở câu đầu. Đối chứng dùng `GEARFIX1_SOURCE_REF=62515e60264292eb2f25796343ee10461f41ef8f`: đọc đúng các nguồn production từ Git, giữ nguyên byte test, không đổi checkout đang chạy. Các ca bao gồm mua/bán, retry cùng requestId, reload, tiền cũ, số dư 0, lỗi ghi QUAN/LIFE2 và wallet gắn muộn.

## Test selector và phân loại đỏ

Lệnh bắt buộc, timeout 5.400 giây:

```sh
timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 62515e60264292eb2f25796343ee10461f41ef8f --run
```

Lượt cuối chọn 698/1981 tệp, `full=no`, với 13 tệp thay đổi; chạy 697 tệp sau Darwin skip. Kết quả chính thức:

```text
TEST_SELECT pass=7911 fail=44 files=697 ms=3630244 skip=24
```

44 lỗi còn lại thuộc 23 tệp, đã tái hiện trên base hoặc base/env theo bảng dưới; không còn lỗi của phần sửa GEARFIX1. Không chạy full suite. Các test trình duyệt mà selector chọn chạy headless theo selector; ảnh owner chạy riêng qua gpulock/Metal. Chỉnh cuối chỉ bổ sung khôi phục coins dương dưới cờ merged cũ; đã chạy lại nhóm runtime 77/77 và regression mới 10/10 ở cả hai chế độ.

Lượt sơ bộ chọn 678 tệp (677 tệp chạy sau Darwin skip), trước khi cập nhật các fixture bỏ import:

```text
TEST_SELECT pass=7724 fail=62 files=677 ms=3923096 skip=24
```

Lượt đó bắt các fixture hobby/J12 thiếu hai dependency ví mới và dòng census cho test mới; đã sửa và xác nhận lại trong lượt cuối. Không dùng số liệu sơ bộ làm kết quả cuối.

Các test trình duyệt được chọn đã chạy headless và đạt: club_form, ui3_integration, G17b cups DOM, G9 Fleet phone, NX276 glyphs và NXJDF talent consent. Log giữ nguyên kết quả và các skip của selector; không dùng các test DOM này làm bằng chứng GPU. Ảnh owner có kiểm tra Apple/Metal riêng.

Các lỗi sau đã tái hiện trên nguồn base độc lập trong E/base, HEAD đúng SHA ghim; chỉ chạy lại tệp đỏ, không chạy cả suite:

| Tệp / nhóm đỏ | Đối chiếu base và phân loại | Log |
| --- | --- | --- |
| CIFIX73, CIFIX84, CIFIX94, E10; NX20/NX225 bọc census | Cùng hai contract Git còn thiếu của tests/actgear2.test.mjs và tests/actgear2_rods.test.mjs; lỗi có sẵn trên base | base-root-reds.log, base-census-scope-final.log, base-e10-nx86-final.log |
| entry1_release | Cùng pin ENTRY1OR về manifest authentication; lỗi có sẵn trên base | base-root-reds.log |
| NX20 g5b | Cùng sai khác số thực ARM ở deepEqual; base/env | base-census-scope-final.log |
| NX86 | Cùng thiếu prctl trên Darwin; base/env | base-e10-nx86-final.log |
| I1e activation | Cùng scandir /proc trên Darwin và promise fixture không kết thúc; base/env | base-i1e-final.log |
| NX07 migration scope | Cùng yêu cầu Linux /proc + prctl; base/env | base-census-scope-final.log |
| NX75 fixture lifetime | Cùng timeout chờ migration và yêu cầu Linux /proc + prctl; base/env | base-nx75-nx76.log |
| NX76 phone fixture ownership | Cùng thiếu /opt/box/game-shot.mjs; base/env, 0/8 | base-nx76-final.log |
| pages/rgclean3d_slice | Cùng ba source-context finding ở js/nq/vase/overlay.js:52:20, 54:41, 55:41; base và candidate đều 10/11 | base-pages.log, pages-fixture.log |
| Pages build_pages, glb_parts, CIFIX111, RGCLEAN3b/c/e/n | Cùng ba finding vase ở trên làm đỏ 9 ca còn lại; lỗi có sẵn trên base. Ca dry-run dùng stub_wrangler, không truy cập tài khoản Cloudflare | base-pages-cascades.log; riêng 3e: base-pages-3e-verified.log |
| server/test/i1a_economy.test.js:50; server/test/i1e_internal.test.js:24 | Cùng ENOENT khi mkdtemp /work/i1a-restart-* và đọc /proc/self/task/*/children; base/env, mỗi đối chứng 0/1 | base-i1a-reopen.log, base-server-i1e.log |
| server/test/nx140_gateway_seq_fuzz.test.js:9,24,39 | Hai ca replay có minimizedReplay.verified=false; ca chuỗi hợp lệ báo child-rss-ceiling tại resource-baseline trên Mac ARM. Cả ba lỗi đã tái hiện trên base; ca throw đồng bộ có một lượt base xanh rồi đỏ, được ghi là không ổn định trên base | base-server-nx140.log, base-server-nx140-throw-replay.log, base-server-nx140-valid.log |

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` được selector ghi là base/env; laptop CI chạy lại trên Linux. Fixture I1e không tự dọn con trên Mac: đã xác minh lại ancestry về shell của lượt chạy và cwd trong worktree trước từng SIGTERM vào đúng hai PID fixture của mỗi selector; receipt ở owned-fixture-cleanup.json và final-owned-fixture-cleanup.json. Lượt đối chứng I1e bị timeout trước khi dọn; hai PID đã mất ancestry không bị signal theo quy tắc host. Không sửa production/test hạ tầng để che lỗi môi trường.

Log nằm trong E/ và bản bàn giao `/Users/macstudio/hp-world-work/jobs-out/GEARFIX1/logs/`; `base-identity.json` xác minh byte các test đối chứng bằng Git tại base ghim. Chỉ dùng lượt đối chứng đã đủ input: riêng RGCLEAN3e là base-pages-3e-verified.log sau khi bổ sung đúng text asset/manifest của base.

## Test oracles updated

Quyết định được viện dẫn: GEARFIX1 mục 1, yêu cầu chủ dự án giữ starter solo 40.000 đ và chỉ dùng một Ví; audit `group=gear`, finding `js/life2.js:37` xác nhận oracle ACTGEAR1 cũ bỏ sót V2-off.

- `tests/actgear1_solo.test.mjs:27`: ca fresh/late wallet trước chỉ ghim coins=0 và wallet 100.000; nay kiểm fallback chung 40.000 khi chưa gắn V2, giữ 100.000 khi V2 đã gắn và vẫn không phát thêm credit lúc gắn muộn. Ca thử lỗi migration tại dòng 31 cung cấp fallback credit thất bại rõ ràng; giữ nguyên mọi assertion chunk/key/rod migration.
- `tests/act_style_b_hobby.test.mjs:122`: assertion trước kiểm `life2.coins === 40000`; nay kiểm `quan.balance === 40000` và `life2.coins === 0`. Mọi assertion nút chuột, swipe, disabled, mồi và mua thật được giữ.
- Fixture bỏ import được truyền thêm hai dependency thật `createSoloFundsWallet` và `readSoloFunds`: `tests/act_style_b_hobby.test.mjs:8`, `tests/j12aF_integration.test.mjs:8`, `tests/j12aFF_directory.test.mjs:8`, `tests/j12a_kite_hook.test.mjs:8`, `tests/pages/rgclean3d_slice.test.mjs:9,167`. Không bỏ test hoặc nới assertion các tính năng khác. Tất cả đều trong WRITE_SET.

## Incidental

- `tests/e10_hermetic_census.test.mjs:27`: thêm đúng một dòng registry giải thích Git base là đối chứng opt-in của test mới; không đổi logic census hay các assertion. Hai finding ACTGEAR2 có sẵn được để nguyên và đối chiếu base.

## Ngoài WRITE_SET (cần thiết)

Không có sửa mã ngoài WRITE_SET. Chỉ ghi thêm gói kết quả tại đường dẫn jobs-out/GEARFIX1 mà task chỉ định.

## Gói owner và bằng chứng

- `E/owner/fresh_pair.png`: Túi đồ và Ví điện thoại cạnh nhau, cùng 40.000 đ.
- `E/owner/purchased_pair.png`: sau khi bấm mua cần 15.000 đ tại Chợ Sắt, cùng 25.000 đ.
- Ảnh gốc mỗi màn hình và HTML ghép được giữ riêng; caption tiếng Việt bằng HTML, không có SVG text và không sửa số tiền trong ảnh.
- `E/owner/frames.json`: game thật, GPU `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`, TIER 1, viewport 390×844 DPR3; V2 không gắn, reload còn 25.000 đ và 1 cần sơn đỏ; 0 lỗi JS/HTTP, 0 kết nối ngoài.
- Chụp bằng `HPW_NO_DEPLOY=1 timeout 1800 node tools/qa/gpulock.mjs run -- node E/gearfix1_capture.mjs`. Đã xem cả hai ảnh ghép.
- `E/owner/tom_tat.txt`: 7 dòng tiếng Việt. E không được đưa vào commit. Report ở docs, E và jobs-out có cùng nội dung.

Không push/deploy/release, không restart server dùng chung, không đọc thông tin xác thực, không gọi child agent. Commit tiếng Việt trên nhánh job hiện tại.

STATUS: GO
