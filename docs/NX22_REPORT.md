# NX22 — giới hạn checker theo CSS J11 sở hữu

Bản base của hộp: `747baeba593d157caacd80b1a0099335173d3a5a` (`git rev-list --max-parents=0 HEAD`). Đây là snapshot gốc của hộp, khác mã lịch sử `9e3d9735f3efd56f689c813ed0f0176a835cdd14` trong đề bài. Chỉ sửa test; không thay CSS, JS, asset hoặc giao diện game.

Checker gốc đạt 18/19 và trượt đúng `every J11 CSS rule excludes the desktop HUD`, với `css/phone.css: [data-pho-clock-well]`. Regression mới được thêm trước khi sửa consumer và đã chạy trên nguồn base bất biến qua `J11_ROOT`, trượt đúng lỗi đồng hồ này (không phải lỗi import/export). Bằng chứng: `/work/evidence/nx22/base-j11.tap`, `base-new-regression.tap`, cùng các tệp `.exit` bằng 1. Nguồn base tối thiểu được lấy bằng `git show`, lưu chỉ đọc trong `base-source/`; `requires-base.json` lưu cả sáu REQUIRES/REQUIRES_NOT đạt.

Checker sửa giữ nguyên 18 assertion ngoài phần kiểm tra phạm vi. Descriptor trong test xác định các run bằng comment hiện có, boundary cấu trúc và EOF tường minh; không dùng số dòng hoặc danh sách selector để loại quy tắc. Các số dòng dưới đây chỉ là vị trí kiểm kê trên base/final CSS không đổi.

| Tệp | Ranh giới sở hữu | Selector-list members |
| --- | --- | ---: |
| `css/map2.css` | Comment `J11 — portrait controls…` (273) tới comment `F1bFUFU review…` (287); khối F1bFUFU tới EOF | 12 + 3 |
| `css/phone.css` | Comment `J11 — leave a clear scroll end…` (297) tới quy tắc gốc `[data-pho-clock-well]` (303), không gồm quy tắc đồng hồ | 4 |
| `css/phone-quests.css` | Comment `J11 — keep the next stop's direction…` (94) tới EOF | 5 |
| `css/ui3/act-hobby.css` | Comment `J11 — a single scroll owner…` (219) tới EOF; đi vào khối media (220–237) | 16 |
| `css/ui3/apps4.css` | Comment `J11 — only the theme row…` (235) tới EOF | 4 |
| `css/ui3/outgame.css` | Comment `J11 — explain the required first choice…` (204) tới EOF | 1 |
| `css/ui3/touch-fit.css` | Toàn bộ stylesheet, gồm mọi media và từng thành viên của ba selector-list | 6 |

Tổng: 8 run, 48 quy tắc phần tử, 51 selector-list members. Danh sách selector và vị trí từng thành viên được consumer xuất dưới `J11_INVENTORY`, lưu trong `/work/evidence/nx22/ownership-inventory.json`. Sau boundary đồng hồ, checker phân loại từng thành viên: đích sở hữu được suy ra từ subject compound J11 phải qua guard; nhánh đồng hồ độc lập phải thực sự bị ràng buộc bởi thuộc tính clock; quy tắc khác báo `J11 ownership`. Không dựa vào sự có sẵn của guard để quyết định ownership.

Lexer giữ chuỗi/bình luận nguyên khối và kiểm tra ngoặc; selector parser tách comma bên ngoài ngoặc/hàm/chuỗi, kiểm tra từng compound và mọi lựa chọn `:is()`/`:where()`. Guard chỉ được chứng minh từ compound phone portrait đầy đủ hoặc `body.touch:not(.touch-pc)`, hoặc mọi lựa chọn dương tương ứng. Chuỗi con giống guard trong phủ định, `:has()`, giá trị thuộc tính hay bình luận không được tính. Sibling có thể thoát cây portrait nên checker từ chối bảo thủ nếu guard không được chứng minh lại sau combinator đó. Media/supports/container/layer được duyệt đệ quy; keyframe có phân loại và kiểm tra bước riêng, không coi `from`/`to`/phần trăm là selector phần tử. At-rule, selector function và cú pháp chưa hỗ trợ báo lỗi rõ; không cài dependency mới. Các parser PostCSS/css-tree/selector-parser không có trong dependency đã cài.

`tests/nx22_j11_scope.test.mjs` chạy file consumer thật trong tiến trình con, timeout 10 giây; mỗi ca có deadline 30 giây và luôn dọn bản sao tạm riêng. Tất cả 19 assertion gốc đều chạy ở mỗi input, không dùng checker thu nhỏ hay mock. Mutation phải có exit 1, đúng tập tên assertion và đúng diagnostic/rule trong trường lỗi của assertion thất bại; crash, timeout, skip, TODO hoặc lỗi không liên quan đều làm regression trượt. Mỗi input được chạy LF và CRLF, so sánh cùng phân loại.

Các controls bao gồm: clock hiện tại và khai báo clock độc lập dùng trên desktop; thêm J11 hợp lệ; nested media, comma hàm, thuộc tính có chuỗi và comment; các nhánh `:is`/`:where` đều có guard. Các negatives bỏ guard trong cả bảy stylesheet và khối map followup; thêm selector lạ rò desktop trong khối; selector-list lẫn guard/desktop; guard trong `:not`, `:has`, chuỗi, bình luận hoặc chỉ một nhánh hàm; guard sai compound; sibling thoát phone; `body.hud-pc`; ranh giới mất/đổi tên; mất khối followup hoặc inventory rỗng; đích J11 rò sau đồng hồ; quy tắc không phân loại, at-rule/hàm chưa hỗ trợ, selector thiếu đối số/thành viên, CSS/nesting/keyframe hỏng. Ba controls riêng vẫn kích hoạt assertion gốc khi đích đóng 44→43px, mất `scroll-padding-bottom`, hoặc min-height câu cá 140→139px.

Kết quả cuối: **68/68 đạt**, gồm 19 kiểm tra gốc và 49 controls (10 positives, 39 negatives). Có 98 lần chạy consumer thật, tương ứng 1.862 lần thực thi assertion gốc. Ma trận từng ca, exit LF/CRLF, tên assertion thất bại và diagnostic thực tế nằm trong `mutation-matrix.json` / `mutation-matrix.md`; `original-invariants.json` chứng minh phần trước/sau scope test và toàn bộ 19 tên test gốc giống hệt base. Lệnh kết hợp đã chạy:

```sh
timeout 180s node --test --test-concurrency=1 --test-reporter=tap tests/nx22_j11_scope.test.mjs tests/j11_phone_fit.test.mjs
```

Exit 0; bằng chứng `acceptance-tests.tap` / `.exit`. Với base: `timeout 180s env J11_ROOT=/work/evidence/nx22/base-source node --test --test-concurrency=1 --test-reporter=tap --test-name-pattern='NX22 J11 scope: present clock suffix' tests/nx22_j11_scope.test.mjs` có exit 1, chỉ vì lỗi clock thực tế trong consumer base. Marker Provides nằm trong các tiêu đề `NX22 J11 scope: …`; regression hiện tại và cả 49 ca đều thực thi.

Đã chạy `timeout 90s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --json` (exit 0), xác nhận `full === false`, chọn 25/1228 tệp; sau đó chạy `timeout 3600s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run` (exit 1). Dòng nguyên văn:

```text
TEST_SELECT_INFO base=747baeba593d157caacd80b1a0099335173d3a5a changed=7 selected=25/1228 full=no graph_ms=1119 parsed=3630 reparsed=0
TEST_SELECT_FAILED tests/e10_hermetic_census.test.mjs
TEST_SELECT pass=246 fail=1 files=25 ms=241259 skip=14
```

**Lỗi kế thừa duy nhất:** `E10 every pinned Git, host or box input declares its environment contract`. Cùng assertion chạy với `--import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap --test-name-pattern='E10 every pinned Git, host or box input declares its environment contract' tests/e10_hermetic_census.test.mjs` trên bản sao nguồn chỉ đọc lấy từ `git show "$BASE:…"`, index base riêng, có exit 1 và cùng đúng 11 đầu vào chưa khai báo. `base-e10.tap`, `base-e10-inputs.json` và `inherited-e10-comparison.json` lưu lệnh, hash từng đầu vào và đối chiếu 11/11. Không có lỗi mới; 14 skip là các cổng môi trường/asset đã có trong các test được chọn, không phải skip/TODO mới của NX22. Không sửa E10 hoặc thêm ngoại lệ.

`timeout 120s node tools/ci_brand_grep.mjs --json` có exit 0, `hits=[]`, `waiting=[]`, không có hit trên tệp đổi và không thêm exception. `git diff --exit-code "$BASE" -- css js assets content` và `git diff --check` đều exit 0. `requires-base.json`, `provides-final.json`, `scope-allowlist.json` và `self_review.md` lưu gates, phạm vi và tự kiểm cuối. Chỉ 7 tệp trong allowlist được thay đổi/thêm; append kiến thức chỉ có heading `## NX22 (2026-11-09)` và bài học mới, không sửa handbook chung.

Không chạy toàn suite, browser, screenshot, session, scene diag, đo GPU hoặc hiệu năng vì không có thay đổi world/render. Không cài dependency, tải mạng, push, deploy hay sửa lịch sử Git.

Giới hạn chủ ý: đây là parser bảo thủ trong test cho các cấu trúc đã nêu, không phải CSS rewriting framework hay bộ xác thực mọi giá trị property. Selector escape/namespace, hàm ngoài `is`/`where`/`not`/`has`, at-rule khác và CSS nesting báo lỗi để được review khi cần; không bị bỏ qua. Mốc EOF có nghĩa các addition cuối các stylesheet đó tiếp tục thuộc phạm vi kiểm tra. Khi thêm một khối độc lập mới, cần cập nhật descriptor có review và controls tương ứng.

STATUS: GO
