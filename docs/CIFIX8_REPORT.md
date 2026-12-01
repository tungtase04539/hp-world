# CIFIX8 — sửa hồi quy NX08 trên CI noibo

Base hiện tại: `38ecdb342b20e710123bfe6943e7ee965e7f10ef`, worktree sạch trước khi làm. Đọc primer trước; dùng `culprit.diff`, `orig_spec.md`, nhật ký CI và báo cáo NX08 để đối chiếu, không tìm/dựng lịch sử noibo.

## Nguyên nhân và cách sửa

1. NX08 thêm assertion `NX08_SESSION` ở `tests/v2/nx08_phone_contract.test.mjs:12` nhưng chỉ hướng dẫn khởi động `session.mjs` và source `session.env` thủ công (`docs/NX08_REPORT.md:15`). Lệnh CI chạy riêng tệp không có bước này: cả cups/Fleet/catalogue dừng trước khi chạy child. `culprit.diff:789` xác nhận đây là test mới của NX08.
2. Sau bootstrap, cups còn 49 lỗi (44 leaf, 5 parent) đúng như NX08 đã ghi ở `docs/NX08_REPORT.md:58`: CSS `.pc-btn` bỏ sót nút `i1-phone-button`, và wrapper WeekStrip áp grid bảy cột lên grid bảy cột của G14. Đây là lỗi production đã biết mà test mới làm lộ ra, không phải lý do để sửa kỳ vọng.

Sửa hẹp:

- `tests/v2/fixtures/nx08/child.mjs:4`: hook before/after chuẩn bị phiên trước assertion và dọn sau các test, kể cả khi child hỏng.
- `tests/v2/fixtures/nx08/bootstrap.mjs:8`: tái dùng phiên do caller cung cấp; nếu chưa có thì gọi owner `session.mjs` hiện hữu qua `/opt/box/game-shot.mjs`, đợi READY, lưu module Playwright thật trước khi truyền bridge cho child. Thư mục riêng mỗi lần chạy tránh sentinel cũ; bỏ `NODE_TEST_CONTEXT`; startup/teardown có deadline và trả môi trường về trạng thái cũ. Chỉ đóng phiên tự tạo.
- `css/v2/cups.css:13`: mở rộng selector tới `i1-phone-button` cho kích thước, primary, disabled/hover và nút vào đội; giữ token màu, disabled state và phạm vi cups. `:20` để wrapper WeekStrip dạng block, grid con của G14 quản lý bảy ngày.
- `KNOWLEDGE.md`: ghi bẫy CI/session, selector nút hiện hành, specificity disabled và grid lồng; thêm nhật ký §10 cùng commit.

Không đổi tệp assertion nào, không thêm/xoá/skip/nới test hay kỳ vọng. `assertion-source-proof.json` đối chiếu SHA-256 với base cho regression NX08, cups, Fleet và D5; cả bốn nguyên byte. Vì không đổi kỳ vọng nên không có trường hợp cần ngoại lệ theo mục 3 của đề bài. Giữ ý định NX08: UI thật, SoloStore/wallet thật, VI/EN, hành động/replay, parity khi cờ tắt, 44px và contrast ≥4,5.

## Kiểm thử trước/sau

Từ gốc repo, chạy chính xác lệnh CI, không source session.env hay đặt thêm biến session:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx08_phone_contract.test.mjs
```

| Lượt | Đạt | Hỏng | Skip | Exit |
|---|---:|---:|---:|---:|
| Base `38ecdb3` | 1 | 3 | 0 | 1 |
| Chỉ bootstrap, CSS nguyên bản | 3 | 1 | 0 | 1 |
| Sau sửa bootstrap + CSS | 4 | 0 | 0 | 0 |

Các child được regression gọi bằng đúng `node --import ./tests/net/register.mjs --test --test-concurrency=1 <tệp>`; helper chỉ thêm reporter TAP để đếm được ca thực thi:

| Child | Trước sửa CSS (đạt/hỏng/skip) | Sau sửa (đạt/hỏng/skip) |
|---|---:|---:|
| `tests/v2/g17b_cups_tab_dom.test.mjs` | 47/49/0 | 96/0/0 |
| `tests/v2/g9_phone.test.mjs` | 4/0/0 | 4/0/0 |
| `tests/d5_brand.test.mjs` | 7/0/0 | 7/0/0 |

Trên base không bootstrap, ba child chưa được gọi; không tính chúng là đạt. Không có tệp yêu cầu nào đã xanh trên base. Tổng child sau sửa: 107 đạt, 0 hỏng, 0 skip; outer regression 4/0/0 tính riêng. Tất cả 0 cancelled/TODO. Catalogue mutation vẫn chạy trong D5 và ca thứ tư của regression.

Selector lập kế hoạch giới hạn: `full=false`, 31/1.213 tệp liên quan theo import/đọc file/scan/tên cups (28 trước khi thêm báo cáo/KNOWLEDGE). Chạy từ gốc repo, qua cùng một browser bridge và phiên do caller quản lý:

```sh
node /work/attach/primer/test_select.mjs --base 38ecdb342b20e710123bfe6943e7ee965e7f10ef --run
```

Kết quả nguyên văn: `TEST_SELECT pass=369 fail=2 files=31 ms=417839 skip=14` (exit 1). Cups trực tiếp và regression NX08 đều xanh trong lượt này. Hai tệp lỗi ngoài phạm vi đã được `classifyFailures` của `/work/attach/primer/accept_check.mjs` chạy lại riêng trên base `38ecdb3`: cả hai tiếp tục hỏng, `new=[]`, `unknown=[]` (`base-failure-attribution.json`). Đây là đối chiếu snapshot base được cấp, không dựng lịch sử noibo:

- `tests/e10_hermetic_census.test.mjs`: 10 input cũ chưa khai báo env gate (danh sách trong `selector.log`), không có tệp CIFIX8 trong danh sách lỗi.
- `tests/j11_phone_fit.test.mjs`: selector `[data-pho-clock-well]` trong `css/phone.css` thiếu điều kiện portrait; CIFIX8 không sửa nguồn đó.

14 skip do môi trường: 2 ca thiếu R0_OV/R0_ATTACH, 4 ca Pages thiếu các commit storage đã ghim, 8 ca thiếu Python/Pillow. Không đổi các gate hay biến môi trường để lược test; toàn bộ ca NX08/cups/Fleet/catalogue vẫn 0 skip. Không chạy toàn bộ suite.

Kiểm tra sau commit dùng `node /work/attach/primer/accept_check.mjs --tag CIFIX8 --out /work/evidence/cifix8/accept.json`; nhật ký và kết quả máy đọc được lưu riêng ở `accept.log`/`accept.json`. Script `/work/evidence/cifix8/verify-session.mjs` giữ một owner cho selector và acceptance, chứng minh gọi stop của phiên mượn vẫn giữ owner sống, rồi dọn owner và kiểm môi trường được khôi phục (`selector-lifecycle.json`).

Ma trận cups sau sửa: 32 lần đo trên 390/1280 × ngày/đêm và hành động VI/EN; nút primary phủ chính xác 300/590px bề ngang thẻ. Contrast disabled ở dòng weekly từ 1,185/1,436 thành 13,580/10,436 ngày/đêm; ô ngày từ khoảng 4px thành tối thiểu 44/48,563px. Không có pageerror, console error hay request hỏng. Đã xem ảnh phone ngày trước/sau: lịch hết chồng chữ, nút phủ ngang và chữ disabled rõ. Các phép kiểm flag-off, relay, auth, polling, Fleet 8 dòng, shell 24 frame, scroll/replay và 55 ca catalogue vẫn chạy nguyên bản.

## Bằng chứng và giới hạn

- `/work/evidence/cifix8/before.tap`, `before-result.json`: tái hiện lệnh CI và base.
- `/work/evidence/cifix8/bootstrap-only-result.json`, `/work/evidence/nx08/contract-Lz4nDY/contract-*.tap`: lỗi cups thật sau khi đã chuẩn bị phiên; Fleet/catalogue xanh.
- `/work/evidence/cifix8/after.tap`, `after-result.json`, `/work/evidence/nx08/contract-RML6uv/`: lần chạy lệnh CI cuối, TAP child, ma trận, ảnh, source hash theo response và nhật ký owner/client/teardown.
- `/work/evidence/cifix8/assertion-source-proof.json`, `selector-plan-final.log`, `progress.md`: tính nguyên vẹn assertion, lựa chọn test và tiến độ.
- `/work/evidence/cifix8/cups-comparison.json`, `visual-review.md`: màu/kích thước trước-sau và ghi nhận xem ảnh.
- `/work/evidence/cifix8/served-css-proof.json`: hash CSS nhận thật trong browser bằng hash base ở lượt bootstrap-only và bằng hash candidate ở lượt cuối.
- `/work/evidence/cifix8/selector.log`, `selector-result.json`, `base-failure-attribution.json`, `selector-session.json`, `selector-lifecycle.json`, `accept.json`: nhóm test ảnh hưởng, lỗi kế thừa và vòng đời phiên ngoài.

Mỗi lần gọi regression chỉ có một Chromium owner, các child dùng CDP bridge. Dữ liệu CPU Chromium chứng minh chức năng/layout, không chứng nhận hiệu năng GPU. Không sửa world/render, asset/ASSETS_SHA, tools/ai hoặc cấu hình repo; không push/deploy.

STATUS: GO
