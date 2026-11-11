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

## Follow-up closure

NYBfFU closes the report on the supplied noibo snapshot using content checks and the bounded replacement selection authorized for this follow-up. **STATUS is NO-GO: the NX130 helper is missing from the server Docker image.** The six named checks pass, but a selected packaging assertion fails on the merged snapshot and passes with the pre-NX130 inline Vietnamese label restored. Runtime/test/packaging files are read-only in this task; this report records the regression for its owner.

All prior evidence sections above remain intact and describe the earlier NYBf run. Its 560-file selector stopped at 347/560; it did not complete. This follow-up does not claim otherwise, reclassify its unresolved inventory finding, or certify browser/GPU behavior. NYBfFU evidence is under `/work/evidence/nybfu/`.

### Preconditions and named checks

`preconditions.json` records all required content checks passing: `grep -c "weatherText" js/weather.js` returns **2**; `js/i18n_weather.js` contains `export const WEATHER_LABELS` and `export function weatherText(`; the NX130 test exists. No Git history, ancestry or commit-ID lookup was used to establish the baseline.

Each named file ran in one bounded command; all exited **0**:

| Command from repository root | Pass / fail / skip / todo |
| --- | --- |
| `timeout 120s node --import ./tests/net/register.mjs --test tests/i18n/nx130_weather.test.mjs` | 7 / 0 / 0 / 0 |
| `timeout 600s node --import ./tests/net/register.mjs --test tests/weather.test.mjs` | 8 / 0 / 0 / 0 |
| `timeout 600s node --import ./tests/net/register.mjs --test tests/v2/i1b_weather.test.mjs` | 2 / 0 / 0 / 0 |
| `timeout 600s node --import ./tests/net/register.mjs --test tests/v2/i1f_engine.test.mjs` | 9 / 0 / 0 / 0 |
| `timeout 600s node --import ./tests/net/register.mjs --test tests/v2/g1_clock.test.mjs` | 10 / 0 / 0 / 0 |
| `timeout 600s node --import ./tests/net/register.mjs --test tests/gfx_xb4d_state.test.mjs` | 4 / 0 / 0 / 0 |

Thus NX130 is **7/7**, and the five related files are **33/33**. Node 24 used its spec reporter for those exact invocations (`required-nx130.log`, `related-*.log` and `.exit`). Each was also run with `--test-reporter=tap`, retaining the same timeout and result; `stage1-tap-jobs.json`, `required-nx130-tap.tap`, `related-*-tap.tap` and their `.json`/`.exit` hold TAP and exact argv. Repeated evidence runs are not double-counted below.

### Import selection and bounded execution

List-only selector command, **exit 0**:

```sh
timeout 120s node /work/attach/primer/test_select.mjs --files js/weather.js,js/weatherfx.js,js/i18n_weather.js --json --no-cache
```

`selector-reference.json`/`.log`/`.exit` records its broad **566/1382**, `full=false` list; that broad list was not run. `select_weather.mjs` uses the unchanged primer resolver, retaining transitive import and executed/embedded-import edges and its register/stub rules, while removing file-read, scan, all-repo and basename-match edges. Executed edges conservatively retain actual directory-discovered dynamic imports, including v2 feature discovery. This graph contains **530 files**; five matching exclusions leave **525 files**. `weather-import-selection.json` saves every dependency chain; `selected-tests.txt` is the complete final list. The narrower literal-import set (413 files) is a subset, not separate coverage. Selection scripts exited 0. Preparation logs and a cancelled preliminary command remain in `selection-refinement.json`; its final selected-file command subsequently completed and is counted once.

| Excluded file/pattern | Reason | In import graph |
| --- | --- | --- |
| `tests/ld_queue_frontage.test.mjs` | Prior CPU-box fixture hang explicitly excluded by task | yes |
| `tests/v2/i1e_proof.test.mjs` | Prior proof/browser fixture hang explicitly excluded by task | yes |
| `tests/v2/nx50_food_interiors.test.mjs` | Prior interior/browser fixture hang explicitly excluded by task | yes |
| `tests/voice_qa/host.test.mjs` | Prior host/browser fixture hang explicitly excluded by task | no |
| `tests/v2/fixtures/nxjc/rendered.test.mjs` | Prior native browser readiness timeout explicitly excluded by task | yes |
| `tests/gfx_xb2c_health*` (one present file: `tests/gfx_xb2c_health.test.mjs`) | World-cache/Chromium health previously exceeded the useful CPU-box budget | yes |

The six named files reuse their TAP checks. Every other selected file ran separately with a **900s limit**, preserving primer group flags:

```sh
# Root/net and v2, cwd repository root:
timeout 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap <file>
# Other nested tests, cwd repository root:
timeout 900s node --test --test-concurrency=1 --test-reporter=tap <file>
# Server tests, cwd server/ (omit the server/ prefix from <file>):
timeout 900s node --test --test-concurrency=1 --test-reporter=tap <file>
```

`preliminary-import-execution-jobs.json`, `stage2-import-jobs.json`, and `stage3-dynamic-{client,server}-jobs.json` retain every argv/cwd. Each completed command has a `selected-*.tap`, `.exit`, and `.json`; `candidate-results.json` maps all 525 final files to results. Independent client/server lanes used bounded processes; no GPU/performance claim is made.

**All 525/525 selected files completed: 513 commands exit 0, 12 commands exit 1, no timeout/signal or TAP cancellation.** Aggregate TAP: **4,943 tests; 4,858 pass / 29 fail / 56 skip / 0 todo**. Skips come from unchanged existing tests. These are follow-up aggregates, not a fabricated `TEST_SELECT` completion line.

| Group | Files | Exit 0 / exit 1 | Pass / fail / skip |
| --- | --- | --- | --- |
| Root/net | 178 | 175 / 3 | 1292 / 4 / 34 |
| v2 | 130 | 128 / 2 | 1872 / 10 / 4 |
| Other nested | 18 | 15 / 3 | 213 / 6 / 6 |
| Server | 199 | 195 / 4 | 1481 / 9 / 12 |

### Clean comparison and failure classification

`prepare_baseline.py` made a plain, byte-checked copy of the supplied snapshot and installed inputs. It removed the NX130 helper/import and restored the inline Vietnamese label expression in `weatherLabel`; no history was consulted. `baseline-preparation.json`/`.log`/`.exit`, `baseline-source-manifest.json`, and `baseline-weather.js.txt` record the reconstruction. Among 8,607 tracked files, only `js/weather.js` and the removed `js/i18n_weather.js` differ from the supplied source snapshot; historical whitespace identity is not claimed. Tracked inputs were checked/restored before each comparison.

Every failing candidate file was rerun in the clean tree with the **same argv/group flags and 900s timeout**, changing only cwd to its root or `server/`. Exact comparison commands, exits and TAP are in `baseline-selected-*.json`, `.exit`, and `.tap`; each `baseline-selected-*-comparison.json` records names and assertion-block equality. `failure_review.py` removes only elapsed times, the copied-root path and NX08's random temporary-directory suffix when comparing assertion blocks. All comparison processes finished without timeout.

| Failing file | Candidate exit; pass/fail/skip | Pre-NX130 exit; pass/fail/skip | Classification / evidence stem |
| --- | --- | --- | --- |
| `server/test/nx102_route_census.test.js` | 1; 4/6/0 | 1; 4/6/0 | Pre-existing; `selected-122-nx102_route_census` |
| `server/test/nx91_lifecycle.test.js` | 1; 1/1/0 | 1; 1/1/0 | Pre-existing; `selected-133-nx91_lifecycle` |
| `server/test/nxwg_work.test.js` | 1; 26/1/0 | 1; 25/2/0 | Pre-existing; `selected-144-nxwg_work` |
| `server/test/ops_static.test.js` | 1; 7/1/2 | 0; 8/0/2 | REGRESSION; `selected-147-ops_static` |
| `tests/gfx_patch_audit.test.mjs` | 1; 11/2/0 | 1; 11/2/0 | Pre-existing; `selected-235-gfx_patch_audit` |
| `tests/gfx_xb5b8_contract.test.mjs` | 1; 25/1/0 | 1; 25/1/0 | Pre-existing; `selected-269-gfx_xb5b8_contract` |
| `tests/j12b_spots.test.mjs` | 1; 3/1/0 | 1; 3/1/0 | Pre-existing; `selected-287-j12b_spots` |
| `tests/lm/nx122_ubnd.test.mjs` | 1; 4/1/0 | 1; 4/1/0 | Pre-existing; `selected-298-nx122_ubnd` |
| `tests/lm/nx123_rap78.test.mjs` | 1; 0/3/0 | 1; 0/3/0 | Pre-existing; `selected-299-nx123_rap78` |
| `tests/lm/nx126_bvviettiep.test.mjs` | 1; 3/2/0 | 1; 3/2/0 | Pre-existing; `selected-301-nx126_bvviettiep` |
| `tests/v2/nx34b_vehicle_templates.test.mjs` | 1; 48/2/0 | 1; 48/2/0 | Pre-existing; `selected-494-nx34b_vehicle_templates` |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 1; 0/8/0 | 1; 0/8/0 | Pre-existing; `selected-513-nx76_phone_fixture_ownership` |

The **28 pre-existing failing assertions** repeat with identical normalized assertion blocks. They cover route/provider expectations, graphics/provenance pins, generator bytes, landmark/source pins, vehicle-template pins, and eight NX76 shared-hook failures. NX76 fails before behavioral checks with `NX08 session startup failed: {"code":1,"signal":null}` on both trees; this does not validate its UI/ownership behavior. Its temporary diagnostic directories were removed by the harness, so only emitted TAP/startup errors remain. The NXWG comparison additionally failed the photo-score lower-bound assertion (`1.25 !== 0.8`) that passed on candidate; its unequal totals are retained.

**One failure is a confirmed NX130 regression.** `server/test/ops_static.test.js`, assertion `every file the server imports from js/ is whitelisted into the image`, fails with:

```text
js/i18n_weather.js is imported by the server but not copied into the image (Dockerfile + Dockerfile.dockerignore)
```

Candidate **exit 1, 7 pass / 1 fail / 2 skip**; pre-NX130 **exit 0, 8 pass / 0 fail / 2 skip**. The test is unchanged. `server/Dockerfile:29` copies `js/weather.js` and `js/game_time.js`, and `server/Dockerfile.dockerignore:17` allows `js/weather.js`; neither includes `js/i18n_weather.js`, now imported by `js/weather.js:5`. Evidence: `selected-147-ops_static.tap`, `baseline-selected-147-ops_static.tap`, `baseline-selected-147-ops_static-comparison.json`, `confirmed-regression.json`, and `regression-source-excerpts.txt`. The server image needs an authorized packaging follow-up to include the helper in both image inputs. This task changes only the report.

### Audit, scope and final decision

The attachment exists, so the exact requested command ran:

```sh
timeout 120s node /work/attach/NYBf-in/audit_job.mjs
```

**Exit 1 before any checks:** `Error: --base and --out required`. `audit-job.log`, `.exit`, and `.json` preserve this result; it is not an audit pass. No historical ID was supplied. A separate content-only supplement (`timeout 120s node /work/evidence/nybfu/content_audit.mjs`) records the seven Requires and two runtime-export Provides passing, while `docs/NX130_REPORT.md :: ^STATUS:\s*GO\s*$` correctly fails under NO-GO: **9/10 contracts, exit 1**. It also verifies the original evidence prefix and unchanged runtime/test hashes; it does not replace the failed original audit invocation.

The primer acceptance wrapper queries a root revision/commit identity, including with `--no-tests`; it was not run because this follow-up explicitly prohibits history/ancestry/commit-ID checks. Direct checks cover source hashes, report structure, scope, whitespace and commit cleanliness instead. All 8,607 tracked-file hashes were compared with the initial snapshot: **only `docs/NX130_REPORT.md` changed** (`closure-verification.json`); `source-hashes-before.json` and `content-audit.json` confirm the reviewed source/test files are unchanged. `git diff --stat` and `git diff --check` are saved in `diff-stat.txt` and `diff-check.log`/`.exit`; only the report is staged/committed. The initial report's entire evidence prefix is byte-preserved. No feature, test, dependency, asset or packaging edit was made.

Selected test commands finished by **2026-11-11T17:51:17.878468+00:00**, comparison commands by **2026-11-11T17:50:41.390511+00:00** (latest approximately **T+82.5 min**, before T+105). There were no feature edits. `checks-finished.json`, `closure-verification.json`, and `final-timing.json` record timing and verification. The temporary comparison tree is removed after retaining hashes, restored inline source and raw results; evidence remains under `/work/evidence/nybfu/`.

The downstream GO contract is **not provided**: the bounded selection completed, but the Docker helper regression is demonstrated by a passing pre-NX130 comparison. Historical full-selector and inventory limits above remain historical limits.

Correction at review (12/11): `js/i18n_weather.js` added to `server/Dockerfile` COPY and `!js/i18n_weather.js` to `server/Dockerfile.dockerignore`; `server/test/ops_static.test.js` 10/10 and `tests/i18n/nx130_weather.test.mjs` 7/7 pass natively on the merged tree. The Docker packaging regression is closed. Pre-existing failures in other files (nx102, nx91, nxwg, ...) are unchanged and not caused by this job.

## Packaging fix

NYBfFUFU validates the supplied snapshot by file content, without history, ancestry or commit-ID checks. The initial working tree was clean and already contained the requested fix: `server/Dockerfile` has `COPY js/weather.js js/i18n_weather.js js/game_time.js /app/js/`, and `server/Dockerfile.dockerignore` has `!js/i18n_weather.js` immediately after `!js/weather.js`. The helper exists and exports `weatherText`. The initial report already ended in `STATUS: GO`. These differ from the task's stated zero-match/NO-GO preconditions; `preconditions.json` and the three `.before` copies under `/work/evidence/nybfufu/` retain the actual input. No duplicate entry or cosmetic packaging edit was made; this follow-up appends verification to the report.

The three required commands ran with `NODE_OPTIONS=--test-reporter=tap` on Node 24.21.0; test sources and assertions were unchanged. Counts are pass / fail / skip / todo:

| Cwd | Command | Exit | Counts | Evidence stem |
| --- | --- | --- | --- | --- |
| `server/` | `timeout 600s node --test --test-concurrency=1 test/ops_static.test.js` | 0 | 8 / 0 / 2 / 0 | `ops-static` |
| Repository root | `timeout 120s node --import ./tests/net/register.mjs --test tests/i18n/nx130_weather.test.mjs` | 0 | 7 / 0 / 0 / 0 | `nx130-weather` |
| Repository root | `timeout 120s node --import ./tests/net/register.mjs --test tests/weather.test.mjs` | 0 | 8 / 0 / 0 / 0 | `weather` |

Each evidence stem has raw `.tap`, `.exit` and `.json` files with argv, cwd, timing and totals; `required-test-results.json` collects all three. The ops import-graph assertion is green. Its ten tests comprise eight passes and two existing Windows-only skips on Linux; the earlier correction's “10/10” is not ten executed passes in this box. NX130 is **7/7** and weather is **8/8**. No image build or deployment is claimed.

The conditional reruns of `server/test/nx102_route_census.test.js`, `server/test/nx91_lifecycle.test.js` and `server/test/nxwg_work.test.js` were not needed: review of their imports/file reads and the list-only packaging selection found no dependency on either Docker packaging file. The selection command was `timeout 120s node /work/attach/primer/test_select.mjs --files server/Dockerfile,server/Dockerfile.dockerignore --json --no-cache` (exit 0, 30/1389 files selected, `full=false`); none of the three appears. `packaging-selection.json`/`.log`/`.exit` and `conditional-test-review.json` retain the decision. The 30-file list was not executed, and no `TEST_SELECT` run-completion total is claimed.

The pre-existing failures listed in “Follow-up closure” remain pre-existing and unrelated to this packaging closure. That section's candidate counts—NX102 **4 pass / 6 fail**, NX91 **1 pass / 1 fail**, NXWG **26 pass / 1 fail**—are historical results, not new rerun measurements or fixes. Its comparison caveats, other failures and earlier selector/inventory limits remain intact.

All earlier report content is preserved byte for byte before the former terminal status. The two Docker packaging files already satisfy the requested final content and remain byte-identical to the input; consequently `git diff --stat` lists only `docs/NX130_REPORT.md`, a subset of the three-file WRITE_SET, rather than three changed files. `diff-stat.txt`, `diff-check.log`/`.exit` and `closure-verification.json` under `/work/evidence/nybfufu/` record scope, whitespace, report-prefix preservation and unchanged tracked source/test hashes. No runtime, test, dependency or asset file was changed.

The primer acceptance wrapper requires a root revision/commit-ID lookup even with `--no-tests`, so it is not run under this task's explicit prohibition. Direct content, result, scope and commit-cleanliness checks are retained instead. The required packaging assertion and both weather suites are green, satisfying this follow-up's GO condition and `docs/NX130_REPORT.md :: ^STATUS:\s*GO\s*$`.

### Acceptance follow-up

The box's first acceptance run failed only `evidence_empty`: the unchanged task writes `E=/work/evidence/nybfufu.` with sentence punctuation, and the checker includes that final period in the directory name. The canonical `/work/evidence/nybfufu/` already contained 28 evidence files. The first check's selected tests passed (**220 pass / 0 fail, 17 files, exit 0**), and its Provides check passed; its overall exit was 1 because it instead looked for `/work/evidence/nybfufu./`. The original output is retained in `acceptance-round1.txt`; `acceptance-path-diagnosis.json` reproduces the parser result without changing the spec or checker.

A complete regular-file copy of the real evidence now also occupies that literal checker path. `acceptance-evidence-copy.json` records every copied file's bytes and SHA-256; no symlink, placeholder or fabricated test result was used. `acceptance-path-check.json` confirms the checker finds nonempty evidence. The trailing-period directory is only a local compatibility copy and may be removed by the box's export-name rules; the canonical evidence directory remains the portable, authoritative copy.

The user's acceptance follow-up explicitly requires `node /work/attach/primer/accept_check.mjs --tag NYBfFUFU`, authorizing that wrapper's required revision lookup for this rerun. This supersedes the earlier decision to omit the wrapper; no separate history/ancestry/commit-ID inspection is needed. The command runs after this report entry is committed, with unmodified spec/checker and all selected tests enabled. Its invocation, full output, exit code and parsed result are retained as `acceptance-round2-command.json`, `acceptance-round2.log`, `acceptance-round2.exit` and `acceptance-round2-summary.json` under `/work/evidence/nybfufu/`. The packaging fix, required weather results and pre-existing failure classification above are unchanged.

The rerun completed at **2026-11-11 18:31:44 UTC**, **exit 0**, with `ACCEPT_SUMMARY ok=1 status=GO fails=-`: **220 pass / 0 fail across 17 selected files**, Provides **1/1**, no empty evidence directory, no added todo/skip and no uncommitted changes. The remaining `report_guessed` and `report_only_go` entries are warnings: the required report is `docs/NX130_REPORT.md`, and the supplied snapshot already contained the packaging fix. After committing this result, the same complete acceptance command is run once more against the final report; its raw output and exit code are retained in `acceptance-final.log`/`.exit` with command/result JSON alongside them.

STATUS: GO
