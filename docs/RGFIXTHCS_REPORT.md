# RGFIXTHCS — giữ tên trường và dọn ba lỗi chữ phát hành

Base ghim: `cf6d5494b5ad0805f24078601221c9657f64b6ae`. Nhánh riêng: `mac/RGFIXTHCS`.
E: `/Users/macstudio/hp-world-work/jobs-out/RGFIXTHCS`.

## Thay đổi

Tên chính thức `TRƯỜNG TRUNG HỌC CƠ SỞ NGÔ QUYỀN` được giữ nguyên theo quy tắc địa danh của `CLAUDE.md`.
`thcsnq_materials.js` đã đăng ký JSON bằng `contentTable`; biển tiếp tục đi qua `contentText` → `drawUiText`.
Metadata `thcsnq.js:118` nay dùng `SIGN_TEXT = uiPlain(contentText(COPY, 'full'))` từ chính bảng đó, thay literal riêng.

Thêm đúng một tên trường công cộng vào `LANDMARK_SIGNS` trong `tools/pano_loop/sign_generic.mjs`.
Đây là registry địa danh hiện có mà `publicPlacesFromSources` đọc, cùng cơ chế với các trường/công trình công cộng khác.
Không thay rule nhận diện, không thêm waiver, baseline, filter hoặc mục `signTextAllowed`.

Thêm đúng một include `content/lm/thcsnq_signs.json` có `why` trong `tools/pages_manifest.json`.
Chọn include đích danh để phát hành bảng đang dùng; không chuyển hoặc sửa nội dung bảng.
`content/v2/ui/landmark_labels.json`, JSON biển, font, kích thước atlas, vật liệu và mã vẽ đều giữ nguyên.

WRITE_SET thực tế: `js/lm/thcsnq.js`, `js/lm/thcsnq_materials.js`, `tools/pages_manifest.json`,
`tools/pano_loop/sign_generic.mjs`, `tests/pages/rgfixthcs_release.test.mjs`, báo cáo này.

## A1 — đối chiếu toàn bộ planBuild

Lệnh probe dùng `planBuild({repo, commit:'HEAD', targetProject})`, lần lượt `phocang` và `null`,
trên checkout BASE và candidate; không dựng/publish site.

| Project | BASE | Candidate | Hàng mới |
| --- | ---: | ---: | ---: |
| phocang | 7 | 4 | 0 |
| default/null | 7 | 4 | 0 |

Ba occurrence bị bỏ đúng như yêu cầu: một literal metadata và hai tham chiếu thiếu JSON.
Bốn hàng còn lại giữ nguyên thứ tự và occurrence trùng:

```text
js/facade_atlas.js:417:16: source-context: Unresolved member t
js/facade_atlas.js:417:64: source-context: Unresolved member t
js/facade_atlas.js:1207:26: source-context: Unresolved member t
js/facade_atlas.js:1207:26: source-context: Unresolved member t
```

Mảng thô: E/`plan_base_phocang.json`, `plan_base_default.json`, `plan_cand_phocang.json`, `plan_cand_default.json`.
`deliverable-audit.json` kiểm toàn mảng, bao gồm số lần trùng; `plan_*_info.json` ghi SHA và mục JSON thực sự được chọn.
`facade_atlas.js` có SHA-256 trùng BASE.

## Giữ nguyên biển trong cả hai ngôn ngữ

Hai test THCSNQ2 hiện có chạy đủ T0/T1/T2/T3; kiểm hình học thực, lối đi, tên biển, logo,
ngân sách, material serializer/hydrator, cache lạnh/ấm và metadata của worker.

Probe độc lập nhập runtime BASE/candidate trong từng tiến trình, bật VI hoặc EN, rồi so mọi lệnh vẽ,
thuộc tính canvas, font/cỡ chữ, buffer hình học, metadata, solids/colliders và thuộc tính vật liệu.
Kết quả: **8/8 cặp bằng nhau**. E/`school-parity.json`, `school-parity.log`, `base-school-t*-*.json`, `cand-school-t*-*.json`.
Biển vẫn vẽ ba dòng/cụm tiếng Việt chính thức trong cả phiên VI và EN, đúng hành vi BASE.
Đây là bằng chứng Node về lệnh vẽ và dữ liệu, không phải phép đo raster/GPU; GPU=0, timing không dùng làm gate.

## A2 — test plain và preload

Lệnh trong từng checkout, có timeout, chạy:

```sh
node --test --test-concurrency=1 tests/lm/thcsnq2_photos.test.mjs tests/lm/thcsnq2_integration.test.mjs tests/pages/build_pages.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/lm/thcsnq2_photos.test.mjs tests/lm/thcsnq2_integration.test.mjs tests/pages/build_pages.test.mjs
```

Candidate còn chạy `tests/pages/rgfixthcs_release.test.mjs` trong cả hai lượt.
Không có tệp THCS nào khác trong các glob mà đề bài nêu.

| Gate | Plain | Preload |
| --- | --- | --- |
| BASE, 42 ca hiện có | 40 pass / 2 fail | 40 pass / 2 fail |
| Candidate, 42 ca + 4 ca mới | 44 pass / 2 fail | 44 pass / 2 fail |
| Regression mới trên BASE | 1 pass / 3 fail, exit 1 | 1 pass / 3 fail, exit 1 |
| Regression mới trên candidate, chạy riêng | 4 pass / 0 fail, exit 0 | 4 pass / 0 fail, exit 0 |

Hai lỗi hiện có ở `tests/pages/build_pages.test.mjs:178` và `:472`:
ca toàn bản dựng đòi `errors=[]`; ca deploy stub đòi exit 2 nhưng build gate trả exit 1.
BASE thất bại cùng hai assertion. Candidate chỉ còn đúng bốn diagnostic facade có sẵn ở BASE;
chênh lệch thông báo là ba hàng THCS mà nhiệm vụ bắt buộc loại bỏ. Ca thứ hai giữ nguyên actual=1, expected=2.
Không nới assertion hay sửa facade để làm xanh hai ca này. Test deploy chỉ dùng stub và dry-run, không deploy thật.

Log đầy đủ: E/`base-a2-{plain,preload}.log`, `cand-a2-{plain,preload}.log`,
`base-regression-{plain,preload}.log`, `cand-regression-{plain,preload}.log` và các `*-summary.json`.
`a2-comparison.json` đối chiếu từng chế độ, tên ca hỏng, vị trí assertion, tám ca THCS và toàn bộ diagnostic trước/sau.
Test mới tự nạp register ở statement đầu tiên và chỉ import động module repo sau đó.
Nó kiểm release reference thật, checker thật, registry địa danh và metadata/chữ đã vẽ;
không ghim diagnostic của phần facade do job khác sở hữu vào regression lâu dài.

## A3 — brand, i18n và phạm vi

| Lệnh | BASE | Candidate |
| --- | --- | --- |
| `node tools/ci_brand_grep.mjs` | exit 0 | exit 0 |
| `node tools/check_i18n_js.mjs --ci` | exit 1 | exit 0 |
| `node tools/check_i18n_content.mjs --ci` | exit 0 | exit 0 |

BASE có đúng một finding i18n mới ở `thcsnq.js:118`; candidate bỏ đúng finding ấy, 9040 → 9039,
không thêm fingerprint. Audit content giữ nguyên output từng byte: 405 file, 167 nợ đã ghi nhận, CI OK.
Bằng chứng: E/`base-policy-*`, `cand-policy-*`, `base-i18n-js.json`, `cand-i18n-js.json`, `policy-comparison.json`.
`deliverable-audit.json` xác nhận 15 tệp bảo vệ không đổi, manifest chỉ thêm một include và registry chỉ thêm một tên.
Syntax và `git diff --check` đều qua.

## Regression selector

Đã gọi đúng primer với base ghim và timeout 5400 giây:

```sh
timeout 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base cf6d5494b5ad0805f24078601221c9657f64b6ae --run
```

Selection: 755/1872 tệp, `full=no`; không chạy full suite.
Thêm đường dẫn báo cáo chọn 58 tệp đều đã nằm trong 755 tệp đó.
E/`selection*.json`, `test-select.log`, `test-select.stderr` giữ lựa chọn và log thô.
Hiện đang chờ suất Mac; sẽ điền dòng TEST_SELECT và đối chiếu lỗi BASE sau khi chạy xong.

## Incidental

Chưa có sửa incidental ngoài WRITE_SET.

## Test oracles updated

Không sửa test oracle hiện có ngoài WRITE_SET; giữ nguyên mọi assertion ở `build_pages.test.mjs`.

STATUS: NO-GO: Đang hoàn tất kiểm tra đã yêu cầu
