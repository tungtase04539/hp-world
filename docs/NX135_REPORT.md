# NYCc / PLAN_NEXT6 NX135 — tuỳ chọn giảm chớp sáng

Nguồn facts: `ad37da55eb9216e1214e1d3bed643e2f106bee81` (11/11/2026). Snapshot thực tế của hộp và BASE_SHA: `98f8d8d55a541b1168393ad196c819ddc2f31beb`. Primer, `facts.md` và `XD6-lightning.md` đã được đọc trước khi sửa; REQUIRES khớp snapshot. Bằng chứng: `/work/evidence/nycc/`.

Đã thêm API đọc giá trị hiệu lực và công tắc song ngữ `Giảm chớp sáng` / `Reduce flashes`. Chỉ settings4 ghi lựa chọn rõ ràng; các lần lưu đồ hoạ khác giữ boolean hiện có trong storage và bỏ trường flash của đối tượng truyền vào. Renderer consumer vẫn chờ một package riêng; gói này chưa nối hiệu ứng sét, renderer hoặc âm thanh.

## Hợp đồng và bảng chân trị

Gọi E là boolean `hp3d.graphics.v1.reducedFlash`, L là trường own `hp3d.ui3.display.reduceMotion`, A là `pcMotion === 'reduce'`, O là media query `(prefers-reduced-motion: reduce)` có `matches === true`. Khi E không phải boolean, kết quả là `(có L ? L === true : A) || O`. E boolean luôn thắng, kể cả `false` khi OS yêu cầu giảm chuyển động.

| E | L | A | O=false | O=true |
| --- | --- | --- | --- | --- |
| không có | không có | normal | false | true |
| không có | không có | reduce | true | true |
| không có | false | normal hoặc reduce | false | true |
| không có | true | normal hoặc reduce | true | true |
| false | mọi L | mọi A | false | false |
| true | mọi L | mọi A | true | true |

Kiểm thử duyệt đủ 36 tổ hợp E×L×A×O cho getter thật, load thật và UI mounted ở cả solo/online. Bảng 36 dòng nằm trong diagnostic `PARITY` của `final-green.log`. `MOTION` ghi thêm 24 lần đổi chuyển động, gồm những lần đặt lại cùng giá trị.

Provides:

```text
js/graphics_settings.js :: export function getReducedFlash\b
js/graphics_settings.js :: export function loadGraphicsSettings\b
js/graphics_settings.js :: export function saveGraphicsSettings\b
js/graphics_settings.js :: hp-graphics-change
```

`getReducedFlash()` trả boolean hiện tại; `loadGraphicsSettings().reducedFlash` đồng nhất. Consumer tương lai MUST đọc lại `getReducedFlash()` khi nhận thông báo, không tin `GRAPHICS.reducedFlash` hoặc event detail: `js/gfx/bench.js` có thể phát lại snapshot cũ mà không lưu. Kiểm thử dùng `withBenchFps` thật chứng minh detail=false nhưng getter=true sau khi bench khôi phục snapshot.

settings4 là nơi duy nhất tạo/đổi override flash. Mỗi lần đổi công tắc ghi một lần bằng getItem/setItem và phát đúng một `hp-graphics-change` với partial detail `{reducedFlash}`. Khi đổi reduce motion, chỉ phát nếu giá trị flash kế thừa thay đổi; override rõ ràng và OS đang bật chặn các sự kiện thừa. Mount/reload/remount không ghi và không phát sự kiện đồ hoạ. Không thêm listener, timer hoặc import sản phẩm.

## A1 — kiểm thử đỏ/xanh và tương thích

Lệnh hồi quy: `timeout 180s node --test tests/a11y/nx135_reduced_flash.test.mjs`.

- `base-red.log`, exit 1: 0 pass / 10 fail trên hai tệp sản phẩm chưa sửa. Hai assertion chính thất bại đúng lý do: `undefined` thay vì `true`, và thiếu công tắc flash. `base-red-production.txt` ghi diff sản phẩm trống; test được commit trước ở `a92bb9b`.
- `final-base-red.log`, exit 1: bản cuối gồm 12 kiểm thử cũng đỏ trên worktree sạch của BASE_SHA, với cùng hai lỗi cốt lõi; chỉ chép tệp kiểm thử mới vào worktree, không sửa module base. Triển khai chính ở `415950723f63f33045946b168859cd789d03b223`; cặp nhãn literal VI/EN hoàn thiện ở `dc3d92c`.
- `final-green.log`, exit 0: 12 pass / 0 fail / 0 skip / 0 todo; hai kiểm thử bổ sung kiểm tra account và bench. Module sản phẩm được import trực tiếp; không thay getter/load/save/UI bằng hàm giả. Fixture cung cấp DOM, EventTarget, storage, media và Worker chuẩn bị; không decode asset hay khởi chạy game/browser. Hai lần thử fixture Worker trước bằng chứng đỏ được giữ trong `base-fixture-worker*.log`.
- Sáu lần flash toggle VI/EN: mỗi lần 1 write vào graphics và 1 event partial; mount/reload 0 write / 0 event; ba vòng unmount/remount không thêm flash listener hoặc nhân đôi event.
- Đã kiểm false sau reload, strict boolean, JSON hỏng, storage/media bị từ chối hoặc thiếu, document/documentElement/dataset thiếu, các khoá đồ hoạ khác còn nguyên, snapshot device/dialog cũ, và default kế thừa không trở thành override sau các lần save không liên quan.

Lệnh cũ bắt buộc:

```sh
timeout 300s node --import ./tests/net/register.mjs --test tests/f1_a11y_settings.test.mjs tests/ui3_apps4.test.mjs tests/ui3_q_phone_c.test.mjs tests/j11_phone_fit.test.mjs tests/gfx_framecap.test.mjs tests/v2/g1_clock.test.mjs
timeout 300s node --import ./tests/net/register.mjs --test tests/a18_labels.test.mjs
```

`existing-six.log`: 45 pass / 0 fail / 0 skip / 0 todo. `existing-a18.log`: 7 pass / 0 fail / 0 skip / 0 todo. Các tệp kiểm thử cũ không sửa. OPTIONS byte-identical (gồm LF), SHA256 `cc8de99c3d779b2a354219f0ef11dd569f1d895c6630df3f7c956de726acaec0`; chứng cứ `options.json`.

## A2 — kiểm thử được chọn

```sh
BASE_SHA=$(git rev-list --max-parents=0 HEAD)
INPUT=/work/attach/NYCc-in
OUT=/work/evidence/nycc
timeout 120s node /work/attach/primer/test_select.mjs --base "$BASE_SHA" --json > "$OUT/selection.json"
timeout 1800s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run > "$OUT/selected.log" 2>&1
```

`selection.json`: full=false, 191/1336 tệp, gồm đủ bốn đường dẫn đã đổi. Lượt JSON cuối sau sửa nhãn cũng giữ nguyên 191 tệp, không thêm/bớt (`selection-final.json`, `selection-final-delta.json`); chỉ chọn 191/1336, không chạy toàn suite. Lệnh `--run` bắt buộc hết hạn sau 1800 giây, exit 124 (`selected.exit`), khi nhóm đầu đang chạy NX38; không có dòng tổng kết `TEST_SELECT pass=… fail=…`. A2 chưa đạt; không dựng lại dòng tổng kết cho lượt bị ngắt.

Lỗi E10 (hai host path trong các tệp ngoài phạm vi) và XB2a (cạnh `ao_geometry → dialects`) lặp lại trên BASE_SHA với cùng assertion; xem `current-two-failures.log` và `base-two-failures.log`, cùng lệnh `timeout 120s node --import ./tests/net/register.mjs --test tests/e10_hermetic_census.test.mjs tests/gfx_xb2a_provides.test.mjs`. Không sửa/miễn assertion cũ.

Đối chiếu thêm trên worktree sạch BASE_SHA:

- `timeout 2400s node --import ./tests/net/register.mjs --test tests/gfx_xb2c_health.test.mjs`: 2 pass / 1 fail, exit 1 (`base-world.log`). T1 tải hai lần đều đạt, T3 lần đầu đạt rồi lần reload quá hạn 300000 ms chờ màn tiêu đề ẩn và target crashed; raw JSON đã gzip trong `base-world/world/health.json.gz`, tóm tắt `base-world-summary.json`. Candidate và base cùng hỏng test world/cache; assertion chi tiết của candidate không được spec reporter in trước timeout, nên chưa chứng minh cùng nguyên nhân cụ thể.
- `timeout 180s node --import ./tests/net/register.mjs --test tests/j12b_spots.test.mjs`: 3 pass / 1 fail, exit 1 (`base-j12b.log`), lệch hash dữ liệu sinh giống candidate trong `resume-node.log`.
- `timeout 180s node --import ./tests/net/register.mjs --test tests/nx87_overlap_fixture_contract.test.mjs`: base 39 pass, exit 0 (`base-nx87.log`); candidate chạy lại riêng cũng 39 pass, exit 0 (`final-nx87.log`). Timeout 100000 ms và thiếu stdout cleanup probe trong lượt bổ sung không lặp lại; giữ nguyên log lỗi ban đầu, không sửa code hoặc assertion NX87.

NX131 i18n ban đầu hỏng trên candidate trong khi base đạt. Scanner không chứng minh được hàm `tr` đóng trên biến boolean `en` đang có, nên thêm hai finding `unresolved-translator` cho nhãn mới (`current-nx131.log`, `i18n-owned-full-modules.json`). Đã sửa riêng nhãn mới thành bảng literal `{vi, en}`, dùng cùng chuỗi đã chọn cho toggle và accessible name; không sửa scanner hoặc baseline. Quét thử đối chiếu trở về 93 finding cũ, không thêm fingerprint (`i18n-label-proposal.json`). Lệnh `timeout 360s node --test tests/i18n/nx131_js_scan.test.mjs` đạt 13/13 trên base (`base-nx131.log`) và trên candidate sau sửa (`final-nx131.log`). Đã chạy lại A1 sau sửa nhãn, vẫn 12 mới + 52 cũ xanh.

Chạy bổ sung phần bị ngắt và các nhóm còn lại bằng `runTests`/`planRuns` nguyên bản của selector, giữ register/concurrency. Script `/work/evidence/nycc/resume_selected.mjs` chia thành 35 tệp còn lại ngoài v2 (bắt đầu lại NX38), hai tệp v2 DOM và 108 tệp v2 khác. Nhóm 108 tệp cũng có công cụ mở Chromium qua phụ thuộc; nhóm hai tệp đã đóng Chromium trước khi công cụ đó mở. Hai danh sách v2 hợp lại đủ 110 tệp v2 được chọn; không giấu tệp thay đổi. Danh sách tệp nằm trong `resume-*-files.json`. Chỉ một Chromium chạy mỗi lúc.

Lệnh `timeout 600s node /work/evidence/nycc/resume_selected.mjs v2-browser > /work/evidence/nycc/resume-v2-browser.log 2>&1` hoàn tất exit 0, 105 pass, 0 fail/skip/todo. Dòng tổng kết nguyên văn cho riêng hai tệp này:

```text
TEST_SELECT pass=105 fail=0 files=2 ms=86276
```

Lượt 35 tệp cũng hết hạn 1800 giây, exit 124, khi đang chạy `tests/voice_qa/host.test.mjs`; chưa tới nhóm server. Giữ `resume-node.log` và `resume-node.exit`; không có dòng tổng kết cho lượt bị ngắt. Nhóm server chạy riêng bằng `timeout 600s node /work/evidence/nycc/resume_selected.mjs server > /work/evidence/nycc/resume-server.log 2>&1`, exit 0:

```text
TEST_SELECT pass=64 fail=0 files=4 ms=186629 skip=2
```

Hai skip là của kiểm thử server hiện có, không phải bằng chứng đã đạt các điều kiện bị skip. Nhóm Pages trong lượt bổ sung có 72 pass / 0 fail / 5 skip; các skip thiếu đầu vào cũng không được tính là đạt. Voice QA chạy riêng bằng `timeout 600s node --test tests/voice_qa/host.test.mjs`, 23 pass / 0 fail/skip/todo, exit 0 (`final-voice-host.log`).

Nhóm 108 tệp chạy bằng `timeout 1800s node /work/evidence/nycc/resume_selected.mjs v2-node > /work/evidence/nycc/resume-v2-node.log 2>&1` cũng exit 124, bị ngắt ở NX21 và không có TEST_SELECT tổng kết. Lượt này ghi một lỗi I1e public planner. Chạy lại nguyên `tests/v2/i1e_proof.test.mjs` bằng `timeout 1200s node --import ./tests/net/register.mjs --test tests/v2/i1e_proof.test.mjs` trên hai worktree cố định SHA cho 3 pass / 0 fail ở cả BASE_SHA và candidate `1328fe8ec6759980df3add663025fdb0c830dadb` (`i1e-fixed-base.log`, `i1e-fixed-candidate.log`, exit 0). HEAD của lượt dài từng thay đổi do commit báo cáo; assertion chi tiết của lượt dài không được in trước timeout nên không khẳng định nguyên nhân cụ thể. Mã tính năng không đổi sau commit `dc3d92c`.

Lượt sau I1e chạy bằng `timeout 1200s node /work/evidence/nycc/resume_selected.mjs v2-tail > /work/evidence/nycc/resume-v2-tail.log 2>&1`, exit 1. Danh sách thực tế có 44 tệp (gồm một tệp DOM đã chạy trong nhóm hai tệp), không phải 43; không cộng các lượt chồng nhau thành một tổng giả. Dòng nguyên văn:

```text
TEST_SELECT pass=1406 fail=11 files=44 ms=735406
```

Hai lỗi NX34b do thiếu source đã ghim ở `60351fe1b63ffe550d243cd8e40ca925f8bc1599`, tái hiện đúng hai assertion trên base: `timeout 180s node --import ./tests/net/register.mjs --test tests/v2/nx34b_vehicle_templates.test.mjs` cho 48 pass / 2 fail (`base-nx34.log`). Một lần tạo worktree phụ bị thiếu chỗ trên `/tmp` (`base-nx34-setup.log`); lượt kiểm thử đối chứng sau dùng worktree base đã có và hoàn tất, không tính lần tạo lỗi là test đã chạy.

Chín lỗi còn lại ở NX75/NX76. Lệnh đối chiếu `timeout 480s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx75_migration_fixture_lifetime.test.mjs tests/v2/nx76_phone_fixture_ownership.test.mjs` trên base và candidate chạy lại riêng đều cho 6 pass / 8 fail (`base-lifetime.log`, `final-lifetime.log`): toàn bộ NX75 đạt, tám lỗi NX76 đều là NX08 session startup. Lỗi NX75 trong lượt 44 tệp không lặp lại; giữ log gốc. Worktree base ngoài repo dùng symlink tới server/node_modules cài sẵn để giữ cùng phụ thuộc, không cài/chép gói.

Không lượt bổ sung nào thay thế kết quả timeout của lệnh bắt buộc. Giữ nguyên các assertion, tệp kiểm thử cũ và log lỗi; không miễn test để đạt GO.

## A3 — REQUIRES, Provides, phạm vi và tên thương mại

```sh
timeout 30s node "$INPUT/check.mjs" inputs
timeout 30s node "$INPUT/check.mjs" requires "$BASE_SHA"
timeout 30s node "$INPUT/check.mjs" provides
timeout 30s node "$INPUT/check.mjs" scope "$BASE_SHA"
timeout 120s node "$INPUT/check.mjs" brands "$BASE_SHA"
timeout 30s git diff --stat "$BASE_SHA"
```

Đầu vào 4/4 và REQUIRES 10/10 đạt (`inputs.log`, `requires.log`). Provides 4/4 đạt (`provides.log`). Scope và changed-file brand scan đạt cho cả bốn tệp (`scope.log`, `brands.log`). `python3 /work/evidence/nycc/audit_scope.py` xác nhận allowlist_only, denied_unchanged, old_tests_unchanged, settings4_scope_only, OPTIONS_byte_identical và graphics_mount_unchanged đều true (`allowlist_audit.json`). Vì chỉ bốn đường dẫn allowlist thay đổi, các tệp render/audio/weather/world/assets, dữ liệu sinh, routing/lifecycle và control plane đều giữ nguyên. Script `bash /work/evidence/nycc/final_checks.sh` chạy lại toàn bộ A3 cùng `git diff --check`; log/exit từng lệnh nằm trong evidence.

## A4 — giới hạn, bàn giao và bài học

Chỉ chứng minh producer lưu trữ/API/UI bằng kiểm thử Node DOM; không chạy browser hoặc ảnh chụp riêng cho feature, không kết luận hiệu năng hoặc chứng nhận hiệu ứng sét. Lệnh selector bắt buộc tự kéo vào kiểm thử Chromium cũ `gfx_xb2c_health` về world/cache, được ghi riêng trong log nghiệm thu. Renderer consumer đang chờ package riêng do NXMbF sở hữu đường lắp hiệu ứng. Nếu môi trường từ chối lưu, thao tác không ném lỗi nhưng không có bảo đảm persistence; getter tiếp tục đọc nguồn hiệu lực hiện có.

Bài học có thể nối vào tài liệu chung: lựa chọn trợ năng kế thừa phải được phân biệt với override đã lưu. Writer lưu đối tượng chụp trước đó cần loại trường kế thừa và giữ override hiện tại từ storage. Thông báo sự kiện chỉ báo có thay đổi; consumer phải đọc lại getter khi các công cụ QA có thể phát snapshot cũ. Duy trì bảng parity giữa adapter cục bộ và API để bảo vệ ưu tiên local false/account/OS. Với nhãn mới trong màn hình dùng translator đóng trên boolean, bảng literal `{vi, en}` giữ được cặp ngôn ngữ cho static inventory mà không nới scanner/baseline.

Feature kết thúc lúc 13:33:12 UTC (bắt đầu ghi giờ 12:17:23 UTC), trước mốc 90 phút. Các lượt sau chỉ kiểm thử, đối chiếu và hoàn thiện báo cáo.

Nghiệm thu sau commit: `node /work/attach/primer/accept_check.mjs --tag NYCc --report docs/NX135_REPORT.md --out /work/evidence/nycc/accept_check.json`, stdout trong `accept_check.log`. Với STATUS PARTIAL, checker không chạy lại selector; không dùng kết quả checker để tuyên bố toàn bộ selected tests đạt. Tự kiểm cuối `/work/evidence/nycc/self_review.md` ghi PASS/FAIL, SHA cuối, lệnh và bằng chứng của từng mục A1–A4. Không có push/deploy, tải/cài gói hoặc tác tử con; toàn bộ thay đổi chỉ gồm bốn tệp allowlist.

STATUS: PARTIAL: lệnh selector bắt buộc timeout, chưa chứng minh toàn bộ tập kiểm thử được chọn đạt
