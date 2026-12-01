# CIFIX27 — NX131 sau khi thêm builder UBND

**Kết luận sau vòng sửa nghiệm thu: NO-GO.** NX131 đã đạt 13/13, nhưng nghiệm thu mặc định quá giờ cả ở hộp lẫn lượt chạy lại; chưa xác minh xong plan 444 tệp.

Snapshot đầu lượt: `7ee07af6e973388f034372b4c5dd6b7b7f24166e`, cây sạch, Node `v24.21.0`. Đọc primer trước, rồi CLAUDE/KNOWLEDGE và tư liệu CIFIX27. Chỉ dùng `culprit.diff` để đối chiếu NYAa; không tìm hoặc dựng lại tổ tiên noibo.

Chạy đúng lệnh CI trên snapshot hiện tại: **12 đạt / 1 hỏng / 0 skip**, exit 1. Tệp được giao chưa xanh. Ca hỏng là `actual js inventory is byte deterministic, complete per-owner, and covered by version:1 baseline`, tại `tests/i18n/nx131_js_scan.test.mjs:238`: `compareBaseline(...).pass` trả `false`. Sau sửa, chính lệnh đó đạt **13/13**, exit 0, không skip/todo.

Log CI đính kèm ghi `SIGKILL` sau khoảng 58 giây; lượt tái hiện ở đây chạy tới assertion sau khoảng 81 giây. **Không tái hiện hoặc chứng minh được nguyên nhân SIGKILL**, nên không quy tín hiệu đó cho literal hay tuyên bố đã sửa lỗi bộ nhớ. Đã sửa và kiểm chứng lỗi inventory hiện hữu trên base được giao.

## Nguyên nhân và phạm vi sửa

`culprit.diff:337` thêm trực tiếp `k.sign('ỦY BAN NHÂN DÂN THÀNH PHỐ HẢI PHÒNG', ...)`. Quét riêng source UBND trả đúng một `unpaired-vietnamese`, fingerprint `c48379fab839c0f56b1edff50adae9a8834b5a7cc08a92ed843867757fb97fc4`. Baseline NX131 chỉ duyệt tên chính xác `UBND thành phố Hải Phòng`; không miễn mọi kiểu viết hoa hoặc tên dài cùng cơ quan. Ratchet chặn fingerprint mới theo từng tệp.

Inventory đầy đủ trên snapshot hiện tại còn có 25 finding mới ở năm tệp khác. Chỉ sửa UBND sẽ vẫn để test được giao đỏ. Bản sửa xử lý đúng các hit này trong mã chạy, không sửa scanner, baseline, allowlist hay test:

| Tệp:dòng | Finding mới trước → sau | Bản sửa |
|---|---:|---|
| `js/lm/ubnd.js:203` | 1 → 0 | Khai báo tên VI/EN; giữ nguyên tên Việt ở dòng chính và vẽ `HAI PHONG CITY PEOPLE’S COMMITTEE` qua tùy chọn `sub` có sẵn của kit. |
| `js/lm/thcsnq.js:6`, `js/lm/thcstp.js:6` | 2 → 0 | Tên Việt giữ nguyên; thêm tên Anh của đúng hai trường. `js/lm/school_kit.js:175` truyền subtitle tới kit để cả hai bản được sử dụng thật. |
| `js/phone/npc_contacts.js:23`, `:70`, `:79` | 21 → 0 | Các câu đã có đủ hai ngôn ngữ nhưng nằm trong ternary rời; dùng helper bất biến `tr(vi,en)` với điều kiện `lang==='en'` mà scanner chứng minh được. Giữ nguyên mọi nhãn, câu, điều kiện dữ liệu và cấu trúc thẻ. |
| `js/phone/settings4.js:183` | 1 → 0 | Hint giảm chớp sáng đã dịch nhưng helper đóng trên boolean `en` không được scanner chứng minh; khai báo cặp literal giống cách nhãn toggle hiện dùng, chọn bằng cùng boolean. |
| `js/v2/solo/needs.js:134` | 1 → 0 | Scanner nhầm `store.tx(callback)` với translator `tx` và lấy literal `state` bên trong callback. Truyền callback có tên; giữ nguyên thân callback, handle `q`, thứ tự và tính đồng bộ của giao dịch đóng trang. |

Hai mươi lăm hit ngoài UBND là các lỗi tích hợp khác đang cùng chặn **chính tệp test được giao**, không được quy cho NYAa. Không sửa nợ dịch cũ: Contacts còn 13 finding, Settings 93, Solo Needs 3, đúng baseline. Inventory 887 tệp giảm từ 9.683 xuống 9.657 finding; `newFindings=[]`, `growth=[]`. Mười finding Weather đã giảm từ trước lượt này, không phải công của CIFIX27. Bằng chứng: `before-inventory.json.gz`, `before-ratchet.json`, `after-owned-ratchet.json` trong `/work/evidence/cifix27/`.

## Bảo toàn ý định NYAa và test

Đặc tả gốc TASK 2 yêu cầu “Preserve the colonial facade, SLATE mansard, lawn and fence” và “Plain flags only, no state-emblem recreation; keep official landmark lettering only”. Dòng Việt trên biển giữ nguyên từng ký tự; dòng Anh chỉ dịch tên cơ quan, dùng chung mặt biển và vật liệu có sẵn. Hai trường cũng giữ nguyên tên Việt. Không đăng ký builder, đổi footprint, mái, cờ, cây hay suppression.

`preservation.mjs` / `preservation.json` đối chiếu snapshot đầu lượt với cây sửa:

- Hash geometry/material classes/transforms/solids và toàn bộ metadata UBND trùng trước/sau ở T3/T1; T3 vẫn 5.355 tam giác, 6 mesh/draw, 11 solid, 12 collider; T1 vẫn 3.961 tam giác, cùng số mesh/collision. Hash lệnh canvas đổi vì thực sự vẽ thêm dòng Anh.
- Toàn bộ kết quả probe hai trường trùng trước/sau ở cả hai tier, gồm geometry, ledger cây, suppression và giới hạn footprint. Test vẫn kiểm `signText` bằng tên Việt cũ và kiểm canvas thực ghi tên đó.
- Multiset literal của Contacts giữ nguyên, trừ token chọn locale `en`: 21 điều kiện chuyển vào một helper. Mọi literal của Settings và Solo Needs trùng trước/sau; thân giao dịch đóng trang trùng nguyên văn.
- NX131, NX122, NX125, hai scanner i18n, baseline, `js/world.js`, `js/assets.js` có SHA-256 giữ nguyên. Không tệp test nào được thêm/sửa/xóa; không đổi kỳ vọng, ngưỡng, skip/todo hoặc env gate.

Không có test đổi nên không áp dụng ngoại lệ đổi kỳ vọng. Trường hợp NX131 là lỗi biểu diễn nội dung ở runtime, không phải kỳ vọng sai.

## Lệnh và kết quả

Mọi lệnh chạy từ `/work/repo`. `Đ/H/S` = đạt / hỏng / skip. Nhật ký đầy đủ và tổng hợp số đếm ở `/work/evidence/cifix27/`, `test-summary.json`.

| Lệnh | Trước Đ/H/S (exit) | Sau Đ/H/S (exit) | Log trước / sau |
|---|---|---|---|
| `node --test --test-concurrency=1 tests/i18n/nx131_js_scan.test.mjs` | 12/1/0 (1) | **13/0/0 (0)** | `before-nx131.tap` / `after-nx131.tap` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/lm/nx122_ubnd.test.mjs` | 4/1/0 (1) | 4/1/0 (1), cùng lỗi nền | `before-nx122.tap` / `after-nx122.tap` |
| `node --test --test-concurrency=1 tests/lm/nx125_schools.test.mjs` | 5/0/0 (0) | 5/0/0 (0) | `before-nx125.tap` / `after-nx125.tap` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx116_contact_cards.test.mjs tests/v2/nx45_contact_detail.test.mjs tests/v2/g10_daily_costs.test.mjs tests/v2/g10_owner10.test.mjs` | 47/0/0 (0) | 47/0/0 (0) | `before-ui-needs.tap` / `after-ui-needs.tap` |
| `node --test --test-concurrency=1 tests/a11y/nx135_reduced_flash.test.mjs` | 12/0/0 (0) | 12/0/0 (0) | `before-flash.tap` / `after-flash.tap` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/f1_a11y_settings.test.mjs tests/ui3_apps4.test.mjs tests/v2/g10_hud.test.mjs tests/v2/nx64_needs_hud_owner.test.mjs` | Không chạy trước | 20/0/0 (0) | `after-additional-area.tap` |

Sau sửa, tổng **101 đạt / 1 hỏng có sẵn / 0 skip** qua 12 tệp. Test Contacts kiểm cả VI/EN, giá trị chưa biết/0/đủ quota, mở khóa Sở thích, focus, listener và chuyển tài khoản; tests nhu cầu kiểm đóng/mở lại và ranh giới ngày. Không có lỗi mới ở các khu vực sửa.

Lỗi NX122 có sẵn là `NX122 immutable source anchors use LF and the dispatch BASE`: hash span `function buildUBND(x, z, rot)` trong `js/world.js` thực là `7e85614de7a552799c1f59e0f2bb1975af0e975d3e80dc0439d02b1355b4d9be`, test ghim `4d43c6335ce27e5b092798a76c2ef8163c513a9cc41fdef22707a1422f24fc05`. Cùng lỗi, cùng giá trị đã có trước mọi sửa; world và test giữ nguyên byte. Bốn ca còn lại, gồm real Builder T3/T1, vẫn đạt. Không cập nhật pin lịch sử hoặc sửa world để che lỗi ngoài phạm vi.

Chẩn đoán thêm: `node tools/check_i18n_js.mjs --ci --json` trước sửa exit 1, dữ liệu lớn được gzip; `node /work/evidence/cifix27/probe-scan.mjs` xác nhận một hit UBND; probe tối giản nested-loop trả rỗng, loại giả thuyết vòng lặp gây treo. Rescan bảy tệp thay đổi ghép vào inventory trước để ghi delta; kiểm inventory đầy đủ hai lượt byte-identical do test NX131 thực hiện và đã đạt sau sửa.

Đã lập plan bằng `node /work/attach/primer/test_select.mjs --base 7ee07af6e973388f034372b4c5dd6b7b7f24166e --json --no-cache`: **444/1.404 tệp, full=no**, lưu `selection-final.json`. Graph chọn cả 205 tệp server qua chuỗi phụ thuộc tới brand scanner quét thư mục `js`; ví dụ cụ thể lưu trong `accept-selection-reasons.json`. Ban đầu chỉ chạy trực tiếp 12 tệp ở bảng theo mục 4 của CIFIX27. Sau khi hộp báo nghiệm thu trượt, yêu cầu bổ sung đã chỉ định chạy nghiệm thu mặc định; kết quả lượt này được ghi bên dưới. Base so sánh vẫn là snapshot đầu lượt.

## Canvas, bằng chứng và nghiệm thu

`timeout --signal=TERM --kill-after=5s 90s node /work/evidence/cifix27/sign-canvas.mjs` đạt exit 0. Một Chromium/SwiftShader, hai context tuần tự `qaTier=3/1`, chặn service worker; chỉ mở trang kiểm canvas độc lập, dùng makeCtx/Builder/signMaterial thật, không khởi động game hoặc nạp asset. `sign-canvas.json` ghi đúng sáu cặp tên, kích thước full 2.048 px / lite 1.024 px, alpha đục và 0 pageerror/requestfailed. Đã xem `signs-t3.png`, `signs-t1.png`: chữ Việt có dấu và dòng Anh đọc được trong bản canvas; không chứng nhận khoảng cách đọc trong thế giới 3D, native GPU hay hiệu năng. `sign-canvas.mjs` là adapter bằng chứng, không được đưa vào repo.

`node /work/evidence/cifix27/preservation.mjs` đạt; `brands.json` có 0 hit trước/sau ở bảy tệp runtime; `git diff --check` đạt. `input-hashes.json` ghim primer, spec, culprit.diff và log đầu vào. KNOWLEDGE cập nhật cùng commit tại `KNOWLEDGE.md:2366`.

Commit mã/báo cáo ban đầu: `f56bf89`; tài liệu chốt lần đầu: `f9c9c13`. Hai lượt dùng `--no-tests` (`accept.log/json`, `accept-final.log/json`) chỉ đạt kiểm tra tĩnh, có cảnh báo `tests_skipped`. **Chúng không chứng minh nghiệm thu mặc định đạt; kết luận GO ban đầu được rút lại.**

Hộp chạy nghiệm thu mặc định sau lượt đầu và trả exit 1, `ACCEPT_SUMMARY ok=0 status=GO fails=tests_timeout`: 444 tệp được chọn, full=false, bị giết sau **2.069.938 ms** (hạn ghi trong lỗi là 2.070 giây). Không có dòng `TEST_SELECT pass=…`; tổng đạt/hỏng/skip của lượt này chưa biết. Nhật ký: `/work/evidence/accept/round1.txt`.

Chạy lại nguyên lệnh `node /work/attach/primer/accept_check.mjs --tag CIFIX27` trên cây sạch `f9c9c13`, không ghi đè thời hạn, cách chọn test hay concurrency. Kết quả exit 1, `ACCEPT_SUMMARY ok=0 status=GO fails=tests_timeout`, bị giết sau **2.099.915 ms** (hạn 2.100 giây). Công cụ mới tới nhóm `other`, chưa vào nhóm server; vẫn không có dòng tổng `TEST_SELECT pass=…`. Log: `accept-default-retry.log`; quan sát tiến trình chỉ đọc: `accept-monitor.jsonl`, tổng hợp `accept-monitor-summary.json`. Các lượt quá giờ không chứng minh có hoặc không có test mới hỏng trong phần chưa hoàn tất.

Kiểm riêng tệp cuối xuất hiện trong đuôi log hộp: từ `server/`, chạy `timeout --signal=TERM --kill-after=5s 150s node --test --test-concurrency=1 test/age_band.test.js`: **7 đạt / 0 hỏng / 0 skip / 0 todo**, exit 0, 28.750,974 ms (`accept-age-band-current.tap`). Tệp này không treo khi chạy riêng. Đây là chẩn đoán điểm dừng nghiệm thu, tách khỏi tổng 101/1/0 của 12 tệp kiểm trực tiếp vùng sửa.

Plan mặc định chạy root/v2/server tuần tự, còn chứa fixture Chromium và các lượt dựng kế hoạch Pages/quét source. Chưa có bằng chứng về lỗi mã thuộc phạm vi CIFIX27 gây quá giờ. Primer chỉ cho tăng concurrency sau hai lượt FULL song song đạt trên noibo; điều kiện đó không có ở hộp. Không sửa test, scanner, đồ thị chọn test, baseline, timeout hoặc cấu hình concurrency để tạo GO. Vì chưa qua nghiệm thu mặc định, báo cáo chốt **NO-GO** theo yêu cầu bổ sung. Bản sửa chức năng và bằng chứng đỏ/xanh được giữ để chủ dự án đánh giá; không tuyên bố 444 tệp đã đạt.

Sau commit đính chính `94b9afa`, chạy lại đúng `node /work/attach/primer/accept_check.mjs --tag CIFIX27`: exit 0, **`ACCEPT_SUMMARY ok=1 status=NO-GO fails=-`** (`accept-no-go.log`). Công cụ chấp nhận hồ sơ NO-GO và không chạy test khi trạng thái là NO-GO (`tests=null`); kết quả này không chứng nhận plan 444 tệp. Kiểm lại sau commit tài liệu cuối lưu ở `accept-no-go-final.log`.

Phạm vi: bảy tệp runtime, KNOWLEDGE và báo cáo này. Không đổi asset/ASSETS_SHA, dependency, tools/ai hoặc tệp cấu hình bị cấm; không push/deploy.

STATUS: NO-GO: nghiệm thu mặc định quá giờ; chưa xác minh xong plan 444 tệp.
