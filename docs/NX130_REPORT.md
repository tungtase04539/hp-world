# NX130 — Nhãn trạng thái thời tiết Việt / Anh

Đã tách bản dịch thời tiết vào `js/i18n_weather.js`, với `WEATHER_LABELS` đóng băng cả bảng, từng ngôn ngữ và nhãn ngày/đêm; `weatherText(state, hour, language)` là hàm thuần. API `weatherLabel(state, hour)` giữ nguyên và đọc ngôn ngữ root tại mỗi lần gọi. Chỉ `en` chọn tiếng Anh; ngôn ngữ khác mặc định tiếng Việt, trạng thái không biết trả nguyên đầu vào.

`js/weather.js` có đúng **2 dòng thêm + 2 dòng xoá = 4 dòng thay đổi**, tính cả import: thêm import helper, thay hai dòng thân hàm bằng một lời gọi. Không sửa `weatherfx.js`, từ điển i18n tổng, thuật toán, trạng thái, cấu hình, seed/RNG, đồng hồ, uniform ướt, mưa, âm thanh hoặc GPU.

## Nguồn và đầu vào

- BASE được ghi trước khi sửa: `a3d2c117388413f34089c41f6311d79eb4d8850e` (`git rev-list --max-parents=0 HEAD`), cũng là HEAD dispatch của hộp.
- Source SHA triển khai: `e6d6a707cea6f9c08475195845f1cd367172d6ea` — `NX130: bổ sung nhãn thời tiết Việt và Anh`, có trailer đồng tác giả theo yêu cầu. Báo cáo được commit riêng sau khi chốt nghiệm thu; hash từng tệp mã ở `candidate-source-hashes.json`.
- Snapshot noibo do đầu vào xác nhận: `f3e0d216df5fc6c4c36ca5c6596bcb4787454600`. Cả ba tệp trong `BASE.json` đều khớp SHA-256 tại dispatch; bằng chứng: `/work/evidence/nybf/scope-and-inputs.json`.
- Đã đọc primer trước mọi thao tác khác, rồi README, BASE, CONTRACTS, MANIFEST, hướng dẫn repo và phần thời tiết/GBFXc liên quan trong KNOWLEDGE. Không sửa các tệp hướng dẫn hoặc đầu vào.
- Toàn bộ bằng chứng ngoài repo: `/work/evidence/nybf/`; danh sách hash đầy đủ: `input-hashes.json`. Năm mục của MANIFEST khớp cả số byte và SHA-256.

| Đầu vào | SHA-256 |
| --- | --- |
| NYBf-in/README.md | `3aa82ef1f8e9104577293a437b086492418d7ee2ab8d13ef3f3a236d30460055` |
| NYBf-in/BASE.json | `4b522f221758255a4385dd277508d35b1a2f03987b29a373e486430ed2de2a19` |
| NYBf-in/CONTRACTS.json | `706d7c86b6048e7bb0a160a935353c2da7228c426bbbabbbf40c1c9fcda6d88d` |
| NYBf-in/MANIFEST.json | `d3c5cc9623119973e4560bc3892a4761a9bdbbe5a89dfa39c9b9bd7ad3d933e5` |
| NYBf-in/assert_selection.mjs | `017b4dc1e959400417a4804a0a3d8d9d270eaf140788cb7f752e5dfdb7d82882` |
| NYBf-in/audit_job.mjs | `ba084df6df64f5af3820c9190d6b60f22c8397d1a2a92f9411ca4800800bb564` |
| primer/PROJECT_PRIMER.md | `0644e1c3e4ae8f77974e6aa46a1feb7dff6f6356fd810e53e394065f8db0fe2e` |
| primer/test_select.mjs | `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43` |
| primer/accept_check.mjs | `019b665a10e4219442628818c7dd23070c2ada12dbde2e453c243c571849a838` |
| /in/task.md | `c9ee1a9856aa0d96451cf1fc3388ff6ea65be026cd932e95d95d27588dde3dbb` |

## Phạm vi bản dịch và đường gọi thật

| Trạng thái | Tiếng Việt giữ nguyên | Tiếng Anh |
| --- | --- | --- |
| clear, ngày | Nắng | Sunny |
| clear, đêm | Trời quang | Clear skies |
| cloudy | Nhiều mây | Cloudy |
| overcast | Âm u | Overcast |
| drizzle | Mưa phùn / nồm | Drizzle / damp |
| showers | Mưa rào | Showers |
| thunderstorm | Dông | Thunderstorm |
| fog | Sương sớm | Morning mist |
| cold | Gió mùa lạnh | Cold monsoon wind |
| humid | Nóng oi | Hot and humid |

Ranh giới cũ được giữ nguyên: đêm khi `hour < 6 || hour >= 18`. Test kiểm cụ thể 5.999 / 6 / 17.999 / 18, tất cả chín giá trị STATES, nhãn EN không rỗng và chỉ chứa ASCII, VI khớp tuyệt đối, bảng đóng băng và fallback. Không thêm trạng thái hay chính sách thời tiết.

Test gọi `weatherLabel` có sẵn trước khi import module mới, gọi `createWeatherSchedule(...).sample(...)`, và dựng controller thật `createWeather` rồi gọi `force`/`update` để chạy chính dòng `w.label=weatherLabel(w.state,dayNight.hours)`. Cả schedule lẫn controller dùng cùng instance khi chuyển root `en -> vi -> en`. Bước weatherfx kiểm riêng giờ hiển thị tại bốn biên, current/rendered và mẫu truyền sang dayNight. Controller dùng Three thật trong Node, không dựng GPU.

Tiến trình con Node không preload DOM import được weather.js khi không có document/window/location và giữ đủ nhãn VI cũ. Test còn kiểm import lại khi getter document ném lỗi; helper thuần được gọi với getter document/window/storage ném lỗi. Không có listener, storage hoặc đọc DOM lúc khởi tạo module mới.

## Red / green và đối chứng bất biến

Lệnh yêu cầu được chạy trước khi sửa runtime:

```sh
timeout 120s node --import ./tests/net/register.mjs --test tests/i18n/nx130_weather.test.mjs
```

Base: **exit 1, 1 pass / 6 fail / 0 skip / 0 todo**; mọi lỗi là VI chưa được dịch ở root EN, không có `ERR_MODULE_NOT_FOUND`. `red-proof.json` xác nhận cả weather.js và weatherfx.js vẫn nguyên byte base khi chạy đỏ. Log nguyên lệnh: `red-required.log` / `red-required.exit`; TAP bổ sung cùng test với `--test-reporter=tap`: `red.tap` / `red.exit`.

Candidate: cùng lệnh **exit 0, 7 pass / 0 fail / 0 skip / 0 todo** (`green-required.log` / `green-required.exit`). Bản TAP: `green.tap` / `green.exit`.

Hồi quy trực tiếp từ danh sách selector: `timeout 120s node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/weather.test.mjs tests/ld_clock.test.mjs tests/v2/i1a_weather.test.mjs tests/v2/i1b_weather.test.mjs` — **exit 0, 17/17**, `targeted-weather.tap`. Thêm `timeout 120s node --test --test-concurrency=1 --test-reporter=tap server/test/g1_worldclock.test.js` — **exit 0, 2/2**, `targeted-server.tap`. Tất cả không skip/todo; `targeted-selected-coverage.json` xác nhận năm tệp đều thuộc selection bắt buộc.

Đối chứng giữ cố định 36 cấu hình: bốn mùa × ba chế độ giờ `fast/vietnam/pho` × ba seed `0/0x48505735/0xffffffff`; 612 sample có cả biên nội suy, tua ngược và lịch qua eviction; 14.605 event. Chụp base trước runtime edit, bỏ đúng thuộc tính `label`, rồi đối chiếu deep equality từng trường của toàn bộ sample/event và STATES/PRESETS/SEASONS/HOLDS/version/seed/epoch. Cả chín trạng thái xuất hiện. Corpus JSON không nhãn có SHA-256:

`86dc2822631d005f69593fca9b34f9e90b99bc0e0c41a4fa1d203902771d35e1`

Lệnh: `timeout 120s node /work/evidence/nybf/schedule_matrix.mjs candidate /work/evidence/nybf/candidate-schedule.json.gz`. **Exit 0**, deep equality và SHA-256 đều khớp base. Test hồi quy giữ digest base này và xác minh lại riêng bằng cả EN lẫn VI. Dữ liệu gốc: `base-schedule.json.gz`, `candidate-schedule.json.gz`; script và log đi kèm trong evidence.

## Selector, hợp đồng và tự kiểm

Không chạy full suite hoặc `--full`. JSON selector và script kiểm schema đều exit 0, `full=false`, chọn **560/1359 tệp**. Lệnh schema: `timeout 120s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --json --no-cache > /work/evidence/nybf/test-selection.json`, rồi `timeout 120s node /work/attach/NYBf-in/assert_selection.mjs /work/evidence/nybf/test-selection.json`; bằng chứng `test-selection.json`, `test-selection.exit`, `assert-selection.log`, `assert-selection.exit`.

Lệnh chạy bắt buộc `timeout 1800s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run --no-cache > /work/evidence/nybf/test-select.log 2>&1` **exit 124** ở `tests/ld_queue_frontage.test.mjs`, chưa in dòng tổng `TEST_SELECT pass=...`; giữ nguyên log/exit, không tự dựng tổng. Dòng TEST_SELECT nguyên văn đã in:

```text
TEST_SELECT_INFO base=a3d2c117388413f34089c41f6311d79eb4d8850e changed=4 selected=560/1359 full=no graph_ms=8585 parsed=4257 reparsed=4257
```

Test cache thế giới đã PASS trước timeout (ba test của `gfx_xb2c_health`, trong đó world cache chạy khoảng 19 phút trên CPU). Đây chỉ là thời gian thực thi để giải thích ngân sách kiểm thử; không dùng làm bằng chứng hiệu năng. `selector-cleanup.json` và các watcher `*-cleanup.json` ghi tiến trình con được theo dõi/dọn, có timeout cho cả subprocess tách nhóm.

Để kiểm phần chưa hoàn tất, dùng chính `planRuns`/`runTests` xuất từ selector nguyên bản, giữ cách chia nhóm và cờ Node. `timeout 1800s node /work/evidence/nybf/continue_selection.mjs --run` **exit 124** ở `tests/v2/i1e_proof.test.mjs`. `continuation-plan.json` chứng minh 103 tệp trước điểm ngắt + 457 tệp còn lại = đúng 560 tệp được chọn. Nhóm root tiếp tục hoàn tất: **659 pass / 0 fail / 11 skip**; nhóm kite generator: **3 pass / 1 fail / 0 skip**. Đây là skip từ test sẵn có; test NX130 không skip/todo.

Lượt kế tiếp: `timeout 1200s node /work/evidence/nybf/resume_selection.mjs /work/evidence/nybf/continuation-plan.json /work/evidence/nybf/test-select-continuation.log /work/evidence/nybf/test-select-continuation.exit /work/evidence/nybf/continuation2-plan.json --run` — **exit 124**, ngắt ở `tests/v2/nx50_food_interiors.test.mjs`. Kế hoạch chứng minh **288 tệp đã hoàn tất + 272 tệp còn lại = 560**, gồm lại tệp bị ngắt; có hai lỗi NX34b đã tái hiện trên base (bảng dưới).

Lượt cuối được giới hạn trước T+115: `timeout 640s node /work/evidence/nybf/resume_selection.mjs /work/evidence/nybf/continuation2-plan.json /work/evidence/nybf/test-select-continuation2.log /work/evidence/nybf/test-select-continuation2.exit /work/evidence/nybf/continuation3-plan.json --run`. Kế hoạch chứng minh **323 tệp đã hoàn tất + 237 tệp còn lại = 560**. Coverage cuối được ghi bằng `timeout 30s node /work/evidence/nybf/selection_coverage.mjs` trong `selection-coverage-final.json`; log/exit lượt cuối ở `test-select-continuation3.log` / `.exit`. Lượt cuối **exit 124**. Hoàn tất chắc chắn **347/560 tệp**, còn **213 tệp chưa xác minh**. Completion tính cả tệp test đã chạy xong nhưng lỗi có sẵn; các tệp bị ngắt không được tính hoàn tất. Không có dòng tổng TEST_SELECT cho một lượt đã timeout. Tệp đang chạy khi ngắt: `tests/voice_qa/host.test.mjs`.

Ghi nhận **23 tên test lỗi**, trong đó **22 đã tái hiện trên base**. Các tên chưa đủ thời gian đối chứng: `actual js inventory is byte deterministic, complete per-owner, and covered by version:1 baseline`. Đã tái hiện **22 tên test lỗi trong 10 tệp** trên cây base sạch bằng `baseRerun` nguyên bản của primer. `failure-classification-final.json` ghi từng tên, tệp và log base; script so sánh **exit 1** trong `failure-classification-final.exit` vì còn một tên lỗi chưa đối chứng, không coi nó là lỗi có sẵn. Không sửa test/shared file ngoài WRITE_SET để làm xanh:

| Tệp lỗi có sẵn | Assertion / lệnh đối chứng |
| --- | --- |
| `tests/e10_hermetic_census.test.mjs` | Census external-input contract; cùng lượt `base-reproduce-first` |
| `tests/gfx_patch_audit.test.mjs` | Hai assertion static shader targets / applied manifest; cùng lượt `base-reproduce-first` |
| `tests/gfx_xb2a_provides.test.mjs` | Static isolation; cùng lượt `base-reproduce-first` |
| `tests/gfx_xb5b8_contract.test.mjs` | Dispatch provenance/pass1/2; `base-reproduce-second` |
| `tests/j12b_spots.test.mjs` | Generator byte reproduction; `base-reproduce-third` |
| `tests/v2/fixtures/nxjc/rendered.test.mjs` | Hai assertion native origin/saving focus; `base-reproduce-corrected`, thực chất cùng lỗi chờ game sẵn sàng 300000ms |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | Tám test cùng lỗi before-hook: NX08 session startup failed, code 1; `base-reproduce-nx76` |
| `tests/v2/nx34b_vehicle_templates.test.mjs` | Hai assertion đối chiếu pinned-base geometry/render-import bytes; `base-reproduce-nx34b` |
| `tests/lm/nx122_ubnd.test.mjs` | Immutable source anchors / dispatch BASE; `base-reproduce-lm` |
| `tests/lm/nx123_rap78.test.mjs` | Ba assertion SHA legacy / Builder/site ở tier 3 và 1; `base-reproduce-lm` |

Các lệnh đối chứng chính xác:

```sh
timeout 900s node /work/evidence/nybf/reproduce_base.mjs /work/evidence/nybf/base-reproduce-first.json tests/e10_hermetic_census.test.mjs tests/gfx_patch_audit.test.mjs tests/gfx_xb2a_provides.test.mjs
timeout 900s node /work/evidence/nybf/reproduce_base.mjs /work/evidence/nybf/base-reproduce-second.json tests/gfx_xb5b8_contract.test.mjs
timeout 900s node /work/evidence/nybf/reproduce_base.mjs /work/evidence/nybf/base-reproduce-third.json tests/j12b_spots.test.mjs
timeout 900s node /work/evidence/nybf/reproduce_base.mjs /work/evidence/nybf/base-reproduce-corrected.json tests/v2/fixtures/nxjc/rendered.test.mjs
timeout 300s node /work/evidence/nybf/reproduce_base.mjs /work/evidence/nybf/base-reproduce-nx76.json tests/v2/nx76_phone_fixture_ownership.test.mjs
timeout 300s node /work/evidence/nybf/reproduce_base.mjs /work/evidence/nybf/base-reproduce-nx34b.json tests/v2/nx34b_vehicle_templates.test.mjs
timeout 75s node /work/evidence/nybf/reproduce_base.mjs /work/evidence/nybf/base-reproduce-lm.json tests/lm/nx122_ubnd.test.mjs tests/lm/nx123_rap78.test.mjs
```

Mỗi harness đối chứng **exit 0**, từng tệp test base **exit 1**, không signal/timeout ở cấp tiến trình, cây base tạm được dọn. Fixture trình duyệt tự báo readiness timeout, trước khi có dữ liệu UI. Lượt đối chứng ban đầu dùng symlink asset bị HTTP 403 nên **đã loại khỏi bằng chứng tương đương**, lưu rõ ở `invalid-base-nxjc/REJECTED.txt`. Lượt sửa dùng thư mục/tệp thường, byte asset khớp candidate (`asset-inputs/260a3409426d.json`), không HTTP 403, cùng hash fixture/probe/CSS và cùng readiness timeout; xem `nxjc-baseline-comparison.json`, `selector-nxjc/summary.json`, `base-nxjc-corrected/summary.json`. Không suy ra rằng UI của fixture này đã được xác minh. Dòng tổng nguyên văn của lượt base đã sửa (chỉ một tệp này):

```text
TEST_SELECT pass=0 fail=2 files=1 ms=315023
```

Audit cuối bằng script nguyên bản: **exit 1**, 7 REQUIRES + 2 export Provides đạt; hợp đồng báo cáo `^STATUS:\s*GO\s*$` chưa đạt do trạng thái PARTIAL. Đúng bốn tệp WRITE_SET; **0 ngoài allowlist, 0 brand hit mới**. Không giả đổi STATUS để làm xanh audit. Lệnh bắt buộc: `timeout 120s node /work/attach/NYBf-in/audit_job.mjs --base a3d2c117388413f34089c41f6311d79eb4d8850e --out /work/evidence/nybf/audit.json`, lưu `audit.json` / `audit.exit`; self-review từng acceptance ở `/work/evidence/nybf/self_review.md`.

REQUIRES_LOG `^NOIBO_MERGED GBFXc(?:c|F|B|FU)*\s` thuộc depsd/precheck phía host theo task. Git trong hộp chỉ có commit snapshot tổng hợp; không tự dựng hoặc chứng nhận một dòng host log. Các hợp đồng tệp hiện tại được kiểm bằng audit_job nguyên bản, độc lập với gate log này.

Không có generated output hoặc asset được sửa/sinh lại. `weatherfx.js` giữ SHA-256 `1eeb15d8fac89607427e860e3839373d287dd324d9291e08886b161e4fbed57f`. Không thay world/render algorithm nên task miễn diag. Không mở game-shot hoặc phiên game thủ công; selector có fixture Chromium chức năng worker/cache và health của bộ test sẵn có. Không đo GPU/perf, không đưa kết luận hiệu năng hoặc hình ảnh từ hộp CPU.

## Chốt phạm vi và giới hạn

Đã lưu `git diff --stat a3d2c117388413f34089c41f6311d79eb4d8850e` ở `diff-stat.txt` và `git diff --check` ở `diff-check.log` / `.exit`; thêm `git diff --check BASE` kiểm toàn bộ patch trong `base-diff-check.log` / `.exit`, đều exit 0. Bốn tệp thay đổi đúng WRITE_SET, không symlink/dependency/asset hoặc generated output. Feature dừng lúc **14:25:13 UTC**, khoảng T+6,3 phút; giờ kết thúc runs và commit được ghi ở `final-timing.json`, `continuation3-cleanup.json`, `report-commit.txt` và `final-log.txt`. Không có thay đổi feature sau T+85. Test selector và cleanup cuối kết thúc **16:12:08 UTC**, trước T+115; checker cấu trúc sau commit hoàn tất trước **16:14:08 UTC**, khoảng 10 giây sau mốc T+115. Ghi nhận ngoại lệ này ở self-review khi hiểu nghiêm giới hạn active run; checker không chạy test nào.

Evidence đo bằng `timeout 30s python3 /work/evidence/nybf/finalize_evidence.py` (exit 0), raw khoảng **2,5 MiB**, dưới trần 100 MiB; không symlink/tệp đặc biệt/tên quá dài. Hai corpus JSON đã gzip. Không cần hash generated output mới vì không tạo output nào trong repo.

Sau commit, chạy `timeout 120s node /work/attach/primer/accept_check.mjs --tag NX130 --spec /in/task.md --report docs/NX130_REPORT.md --no-tests --out /work/evidence/nybf/accept-check.json`; giữ kết quả và mã thoát ở `accept-check.log` / `.exit`. Không khởi động lại selector trong checker vì ngân sách kiểm thử đã hết; trạng thái PARTIAL cũng không chứng nhận các cổng chỉ áp dụng cho GO. Audit NX130 độc lập vẫn phản ánh regex báo cáo GO không đạt.

Mã nhãn và kiểm thử riêng đã đạt. Lỗi inventory `tests/i18n/nx131_js_scan.test.mjs` chưa được đối chứng base; kiểm tĩnh riêng hai tệp nhãn được lưu ở `nx131-owned-literal-findings.json`: cả `weather.js` và `i18n_weather.js` có 0 finding hiện tại (weather.js có 10 trong baseline). Kết quả hẹp này không thay thế toàn bộ inventory. Không sửa baseline/scanner vì ngoài WRITE_SET. Giới hạn còn lại là lượt selector bắt buộc timeout, một lỗi inventory chưa phân loại và phần selection chưa xác minh; không dùng kết quả hồi quy hẹp để thay thế toàn bộ selection, không tuyên bố GO.

## Ghi chú sẵn để nối KNOWLEDGE

- Nhãn thời tiết nằm riêng ở `js/i18n_weather.js`; weatherLabel giữ API cũ và đọc `document.documentElement.lang` lúc gọi. Không import từ điển i18n tổng vào lịch dùng chung với server.
- Schedule dùng giờ lịch, weatherfx gán lại nhãn bằng giờ hiển thị; cần kiểm cả hai đường thật và chuyển ngôn ngữ trên cùng instance. Ngày/đêm của nhãn vẫn dùng 06:00 và 18:00.
- Với thay đổi chỉ nhãn, giữ corpus base gồm mọi trường ngoài label và đối chiếu đủ seed/mùa/chế độ giờ; không suy tính bất biến chỉ từ một nhãn EN hoặc sample duy nhất.

STATUS: PARTIAL: selector bắt buộc exit 124; hoàn tất 347/560 tệp, còn 213 chưa xác minh; hợp đồng báo cáo GO chưa đạt; còn lỗi chưa đối chứng base
