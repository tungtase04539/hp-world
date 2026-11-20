# YEAR1 — Ô năm sinh không còn bị nhầm với tuổi

Ngày: 20/11/2026. Nhánh: `mac/YEAR1`. Base duy nhất: `64498e7c743af6537978c7196cd4a4b5567064bb` (live hotfix line).

## Kết quả

- Form công khai `#outEntry`: trước là “Năm sinh · từ 16 tuổi”, input number không có ví dụ. Nay nhãn “Năm sinh” / “Birth year”, placeholder `2005`, dòng “Ví dụ: 2005” / “e.g. 2005”, input text với `inputmode=numeric`, `maxlength=4`, `pattern=[0-9]{4}`, `autocomplete=bday-year` và tên trợ năng “Năm sinh, bốn chữ số” / “Birth year, four digits”. Giữ tên trường `year`.
- Card `?entry2=1`: cùng thuộc tính và ví dụ, giữ `entryV2Year`/`year`; ví dụ không bị CSS mobile ẩn. Trên điện thoại, năm sinh và nút Chơi xếp thành hai hàng đầy chiều rộng. Không có tràn ngang ở 360 px.
- Bỏ 16+ khỏi nhãn/hint của ô năm. Form cũ có câu “Từ 16 tuổi. Bấm Chơi là bạn đồng ý Điều khoản và Quyền riêng tư.” dưới khối nút. Card hiển thị tiền tố 16+ trong câu đồng ý ở cả PC và phone; nhánh offline có câu 16+ riêng dưới nút.
- Giữ input theo phương án dự phòng được Task 1 cho phép. Select đề xuất 1930..(năm hiện tại−16) khác tập năm mà bộ kiểm tra hiện tại chấp nhận: tại base 2026 là 1915..2009, vì tuổi được tính thận trọng theo UTC−năm sinh−1. Danh sách đó sẽ bỏ một số năm hợp lệ và đưa 2010 lên đầu dù bị từ chối. Không thay age_rule hoặc giao thức để làm picker hoạt động khác.

## Guard và quyền riêng tư

`birthYearInputError` kiểm chuỗi thô trước khi đổi sang số: không đúng bốn chữ số hoặc giá trị dưới 1900 trả `birth_year_required`. Hai form hiện đúng hint VI/EN của spec, đánh dấu `aria-invalid`, focus ô năm sau lần gửi do người chơi thực hiện, giữ tên/giới tính/đồng ý và không đăng ký hay lấy captcha vì giá trị đó. Card xóa lỗi khi sửa ô; bấm lại Chơi với cùng giá trị sai vẫn trả focus, các lần cập nhật tiến trình không giật focus.

Đã kiểm 5, 16, 17, 25, 99, 999, 1899, 0017, `2e03` và rỗng; 2005 đi tiếp với `birthYear: 2005` dạng number, 2015 giữ đường `age_blocked` và câu thông báo cũ. Máy entry2 được kiểm ở online, solo, legacy và server-down.

Không đổi server, protocol, age_rule, dữ liệu lưu hay câu quyền riêng tư. Năm sinh không có trong snapshot/draft; payload và các khóa khai báo còn lại giữ nguyên. Không đổi `js/main.js` (1798 dòng), `js/nq/**`, `js/lm/**`, index hoặc hành vi ngoài màn vào phố. Copy mới ở bảng VI/EN `js/demo_content_online.js`, không có từ “game” trong phần tiếng Việt mới.

## Test oracles updated

Quyết định viện dẫn: YEAR1 Task 1 yêu cầu thuộc tính/nhãn/hint, chuyển câu 16+ và focus ô nhập sai; Task 3 cho phép mở rộng R1 bằng những khác biệt chính xác theo PLAYDATA1.

| File:line | Trước → sau, phạm vi cho phép |
| --- | --- |
| `tests/entry1_static.test.mjs:37` | Đọc nguyên `entry.js` → hoàn tác `beforeYEAR1(source, 'js/entry.js')` rồi chạy nguyên oracle PLAYDATA1/PUBFIX1/R1 cũ. |
| `tests/entry1_release.test.mjs:64` | So CSS trực tiếp với `phoneCss` → hoàn tác đúng block YEAR1 rồi so cùng `phoneCss`; mọi oracle auth khác giữ nguyên. |
| `tests/hfm_soft_focus.test.mjs:130` | Số focus trực tiếp được phép ở entry cũ 1 → 2, thêm duy nhất nhánh sửa tuổi sau submit. |
| `tests/hfm_soft_focus.test.mjs:131` | Entry2 không có ngoại lệ → đúng 1 focus trực tiếp cho lỗi nhập tuổi sau submit; giữ mọi guard HOTFIX-M khác. |

`tests/year1_allowed.json` liệt kê nguyên văn before/after của 5 hunk entry.js: hai import dùng chung; chọn copy theo ngôn ngữ; dòng markup ô năm/ví dụ; câu 16+ dưới nút; guard/hint/focus khi submit. CSS có đúng 1 hunk là block 7 dòng nối cuối. `tests/year1_oracle.mjs` từ chối hunk thiếu hoặc trùng; `tests/year1_pin.test.mjs` hoàn tác và so SHA-256 toàn tệp với base, đồng thời bắt drift ngoài hunk. Pin R1 lịch sử `811ae2d4` không bị thay bằng hash mới.

## Kiểm thử

- Hồi quy mới `tests/year1_birth_year.test.mjs`: **14/14 xanh** plain và preload; cùng test, cùng assertion với `YEAR1_SOURCE_REF=64498e7c743af6537978c7196cd4a4b5567064bb`: **0/14, đỏ 14/14** ở cả hai chế độ. Gồm markup/copy VI+EN, hai submit path, các trạng thái offline, privacy/payload và gửi lại lỗi cũ. Mỗi lượt dưới 1 giây.
- `tests/year1_pin.test.mjs`: **2/2 xanh** ở mỗi chế độ, dưới 1 giây.
- 34 tệp được task nêu hoặc tham chiếu trực tiếp chạy từng tệp plain + `--import ./tests/net/register.mjs`: 68 lượt, 57 xanh, 11 lượt đỏ/timeout có đối chứng base. Sau sửa focus lặp lại: chạy lại 13 tệp entry liên quan, **26/26 lượt xanh**. Danh sách/lệnh/log: `targeted-tests.txt`, `targeted-results.json`, `final-entry-tests.txt`, `final-entry-results.json` trong jobs-out/YEAR1.
- Các gate bắt buộc `entry1_static`, `entry1_machine`, `entry1_age_rule`, các entry1 còn lại ngoài hai ngoại lệ base bên dưới, `playdata1_default`, `legal1_pages`, `d5_brand`, `e10_hermetic_census`, `gfx_patch_audit` đều xanh cả hai chế độ.
- i18n `tools/check_i18n_js.mjs --ci --json`: kho có 108 finding vượt baseline trước YEAR1; base ghim cũng đúng 108 fingerprint đó. **0 finding mới do YEAR1**; không sửa scanner/baseline. Xem `i18n-final.json`, `i18n-base.json`, `i18n-comparison.json`.
- ESM check bằng `node --input-type=module --check < file` cho mọi JS/MJS đổi và `git diff --check` xanh.

### Selector

Không chạy full suite. `SELECTOR_FULL_SKIPPED`: graph ban đầu phân loại helper fixture là shared (>40 readers), trong khi task cấm full suite. Graph chung của thay đổi sau đó chọn 594 tệp; cũng không chạy lượt rộng này theo lệnh orchestrator cấm selector dài. Phạm vi thực thi là 34 test đích danh/tham chiếu trực tiếp, cộng những phụ thuộc mà selector chọn: 130 tệp, 129 được chạy và một Darwin quarantine.

```sh
TMPDIR=/Users/macstudio/hp-world-work/tmp/YEAR1 HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 64498e7c743af6537978c7196cd4a4b5567064bb --files-from /Users/macstudio/hp-world-work/jobs-out/YEAR1/targeted-tests.txt --run --concurrency 1 --test-timeout 230000
```

```text
TEST_SELECT pass=1628 fail=39 files=129 ms=1316576 skip=18
```

`--files-from` làm dòng INFO của selector ghi `base=files`; tập đầu vào được lập từ diff với SHA ghim, không dùng noibo. Có `TEST_SELECT_WAIT`; giữ timeout 90 phút. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là base/env theo danh sách của host. Existing browser test được chạy headless, không dừng vì hạn chế Node-only của test mới. Selector bắt đầu ở commit triển khai đầu; hai dòng sửa focus lặp lại sau đó được kiểm bằng 26 lượt entry và toàn bộ ảnh dist chốt.

### Đối chứng các bài đỏ

Cây base độc lập, detached tại đúng SHA ghim, được tạo riêng dưới tmp/YEAR1; không sửa base. 15/16 tệp đỏ của selector tái hiện cùng assertion trên base; tệp lấy mẫu tiến trình còn lại xanh khi chạy riêng trên cả hai cây. Chi tiết từng tên assertion và log đối chứng: `base-comparison.json`. Không thay oracle ngoài phạm vi để làm các bài cũ này xanh.

| Tệp | Kết quả đối chứng |
| --- | --- |
| `tests/entry1_name_layout.test.mjs` | base/env: cùng timeout chờ captcha trước Play trên TIER thấp; bản sửa được chụp riêng bằng dist thật. |
| `tests/entry1_release.test.mjs` | base/env: pin cũ của tools/build_pages.mjs; 5 assertion còn lại, gồm pin CSS đã hoàn tác YEAR1, xanh. |
| `tests/net/nx77_traffic_fixture_isolation.test.mjs` | Flaky lấy mẫu cây tiến trình: chạy riêng lại xanh 6/6 trên nhánh và base; không sửa fixture. |
| `tests/nqo/nqoc_build.test.mjs` | base/env: remoteSoleMatrices chưa có trong fixture CPU. |
| `tests/nx20_hermetic_inputs.test.mjs` | base/env: oracle hình học G5b cũ. |
| `tests/nx86_mackit_negative_fixture.test.mjs` | base/env: supervisor Linux/cơ chế thu hồi tiến trình. |
| `tests/pages/build_pages.test.mjs` | base/env: D_portrait_man_ga.webp 10650 byte, oracle cũ 42648; cùng lỗi khi chạy riêng HEAD-plan ở cả hai chế độ. |
| `tests/pages/cifix112_registered_school_oracles.test.mjs` | base/env: cùng hai assertion của school memory oracle. |
| `tests/pages/cifix116_cultural_sign_manifest.test.mjs` | base/env: các pin manifest/công cụ trước những hotfix đã có trong base. |
| `tests/pages/cifix127_entry_manifest.test.mjs` | base/env: 6 assertion giữ danh sách include cũ. |
| `tests/pages/rgclean3b_slice.test.mjs` | base/env: pin công cụ/manifest lịch sử. |
| `tests/rel2fix1_regression.test.mjs` | base/env: cùng hai oracle manifest/auth cũ. |
| `tests/shuttle/a_manifest.test.mjs` | base/env: cùng pin tools/build_pages.mjs cũ. |
| `tests/v2/nx07_migration_scope.test.mjs` | base/env: cùng hai assertion migration catch-up. |
| `tests/v2/nx08_phone_contract.test.mjs` | base/env: cùng bốn assertion hợp đồng/exports cũ. |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | base/env: cùng bốn assertion supervisor/lifetime trên Mac. |

Ngoài selector: `gfx_bench` ở chế độ plain có cùng hai lỗi trên base (`window` và guard môi trường bench); preload xanh. Hai lượt riêng toàn tệp `pages/build_pages` dừng ở trần 240 giây trên cả nhánh và base. Selector chạy tệp này tới các assertion, rồi đối chứng riêng HEAD-plan ở cả hai chế độ xác nhận cùng pin ảnh cũ 10650/42648 byte. Các gate mới và các lượt entry chốt không timeout, không skip/todo.

## Bản dựng và ảnh

Đã dựng dist từ base và từ commit chốt mã `71f0e92fc221ea64db407e053b80017f9ea84d13` bằng:

```sh
HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false timeout 1200 node tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run --out E/dist
```

4665 tệp, 1374.6 MB, không lỗi build. `/usr/bin/false` thay wrangler; chỉ dry-run. Lệnh trả exit 2 có chủ ý: tools/deploy_pages.mjs:116 trả 2 khi `whoami` của `/usr/bin/false` không đăng nhập, sau khi build đã thành công; không có lỗi dựng hoặc lần gọi wrangler thật. Log `build-before.log`, `build-final.log`. Byte hash của năm tệp runtime ở `dist-runtime-hashes.json`.

`tools/qa/year1/capture.mjs`, luôn chạy qua `node tools/qa/gpulock.mjs run -- ...`: Chromium headless trên **ANGLE Metal / Apple M5 Ultra**. Dùng tệp dist thật, HTTP localhost cổng tự cấp, identity/captcha trả bằng fixture tại chỗ; không liên lạc dịch vụ thật. Giữ main đang tải để kiểm màn vào phố. Nhánh V2 `server=off` được kiểm riêng bằng đúng module đóng gói và đi tiếp sau 2005.

- Trước và sau: cả legacy/V2 × VI/EN × 360×740, 430×932, 1280×720 = **24 trường hợp**, 0 page error. Mỗi trường hợp có ảnh mở form, nhập 17 và sau 2005; bản sau còn kiểm gửi lại 17 sau khi chuyển focus và kiểm 2015 không gửi.
- **80 JPG**, lớn nhất 164312 byte (<2 MB). Form legacy vẫn cuộn được trong dialog; ảnh `-consent` ghi rõ câu 16+ ở dưới các nút. Card mobile xếp ô năm và Chơi đầy chiều rộng.
- Tất cả ảnh ở `/Users/macstudio/hp-world-work/jobs-out/YEAR_SHARED/`. Ví dụ: `after-legacy-vi-360x740.jpg`, `after-legacy-vi-360x740-17.jpg`, `after-legacy-vi-360x740-consent.jpg`, `after-v2-en-360x740.jpg`, `after-v2-server-off-17.jpg`, `after-v2-server-off-2005.jpg`; ảnh trước có tiền tố `before-`.
- `before-receipts.json`, `after-receipts.json`, `server-off.json`, `capture-metadata.json`, `images.json` ghi renderer, hình học, payload, kết quả và hash từng JPG. Không dùng software renderer để nhận bằng chứng GPU.

## Incidental

`tests/e10_hermetic_census.test.mjs:16`: thêm đúng 1 dòng mô tả nguồn Git optional/bounded của test YEAR1 mới. Không thay assertion hay scanner. Không có incidental edit khác.

## Commits và bàn giao

- `7d467ccec`: làm rõ năm sinh, guard, copy, CSS, oracles, hồi quy và KNOWLEDGE.
- `71f0e92fc`: sửa focus khi gửi lại cùng tuổi sai, thêm hồi quy và công cụ chụp GPU.
- Commit hồ sơ cuối chứa báo cáo này; SHA bàn giao ghi trong `/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/YEAR_NOTE.txt`.

`docs/YEAR1_REPORT.md`, `E/YEAR1_REPORT.md` và `/Users/macstudio/hp-world-work/jobs-out/YEAR1/YEAR1_REPORT.md` có nội dung giống nhau. Không commit E, không push/deploy/release; không chạm production, không đọc thông tin xác thực, không dùng agent con. Thư mục test riêng và worktree base được dọn sau khi đối chứng xong.

## NOT DONE

Không còn hạng mục bắt buộc của bản sửa đang dở. Dùng fallback input thay native select như giải thích trên; không chạy full suite và không sửa các lỗi base/env ngoài phạm vi. Việc phát hành do orchestrator thực hiện.

STATUS: GO
