# NX315d — Giữ bằng chứng quá tải khi số đo không hợp lệ

## Phạm vi và mốc kiểm chứng

- BASE dispatch: `c3c1da3f17c7bfd8b1a56a361f9876853462ce2f` (snapshot gốc của hộp); nhánh riêng `nx315d`.
- Commit mã/test cuối: `5173505f790d6333486ea4e5ecc61ee9e4e1f4c4`; hash commit báo cáo/xuất được ghi trong `self_review.md` và `final-git.txt` của evidence.
- Bắt đầu: 2026-11-17 08:12:48 UTC. Bằng chứng: `/work/evidence/NX315d/`.
- Đọc primer trước tiên, sau đó `CLAUDE.md`, các phần kiểm thử liên quan của `KNOWLEDGE.md`, hợp đồng server và các anchor đích. Không sửa các tài liệu/hợp đồng dùng chung.
- SPECCHK và DEPS_OK đạt; các anchor được tìm lại trên dispatch BASE. Không có phụ thuộc mới: `NX315d: []`.
- Node `v24.21.0`, npm `11.19.0`, Git `2.39.5`; gói có sẵn trong `server/node_modules`: PGlite `0.5.10`, ws `8.22.0`, pg `8.23.1`. Không cài hoặc sửa dependency.
- Chỉ sửa `server/src/game/degrade.js`, thêm `server/test/nx315d_degrade_observations.test.js` và báo cáo này. Không có thay đổi ngoài WRITE_SET.

## Thay đổi và hợp đồng

`observe` và `observeLate` trả về ngay khi mẫu không phải primitive number, không hữu hạn hoặc âm. Kiểm tra nằm trước mọi phép ghi vòng đệm, tăng cursor và count. Mẫu không hợp lệ không ép kiểu, không thay bằng số 0 và không xóa mẫu cũ; `0`, `-0`, số dương rất nhỏ và `Number.MAX_VALUE` vẫn được giữ nguyên.

Đối chiếu nguồn với BASE cho thấy phần ghi mẫu hợp lệ giữ nguyên, mọi byte còn lại ngoài hai hàm và chú thích mới đều giữ nguyên. Điều kiện mới không tạo array/object, closure, view hay buffer cho mỗi lần observe. Không thay scheduler, admission hoặc tích hợp L4.

- `LADDER` nguyên byte, SHA-256 `e89525ea39794ccdfe00521974daa38c18f83bb6929f2b8749ff1adf56362775`.
- Toàn bộ `js/shared/constants.js`, bao gồm `DEGRADE`, nguyên byte, SHA-256 `e566965e6d01a318d309c475aa3d4742ca0af09459863cda73b8264373f098cd`.
- Giữ Q=0.9, WINDOW=100, UP_HOLD=2, DOWN_HOLD=10, DOWN_FRAC=0.7, MAX=4, LATE_BASE_MS=16 và toàn bộ ngưỡng DEGRADE.
- SHA-256 production cuối: `48bb8eae8c0c4ec7867c56f0957c4e322c0889edf2d40ca5924cef1931ec1df9`; hash test cuối trùng BASE-red/GREEN bên dưới.
- Giữ nearest-rank p90 cho quyết định, p99 tick cho báo cáo, phép trừ floor lateness, API export, force và việc thả `force(-1)` cùng các counter cũ.
- REQUIRES/PROVIDES `server/src/game/degrade.js :: export class DegradeLadder` đạt; các anchor Q/UP_HOLD và export DEGRADE đạt.

## A1 — BASE-red rồi GREEN với cùng test

Viết test trước khi sửa production. `git diff --exit-code "$BASE" -- server/src/game/degrade.js js/shared/constants.js server/test/core_aoi.test.js server/test/fix1_regress.test.js` trả 0 trước BASE-red; hash nguồn và test được lưu trong `base-red-sha256.txt`.

Hai primary witness độc lập ghi một mẫu 60 ms (`observe`) hoặc `LADDER.LATE_BASE_MS + 60` (`observeLate`), tiếp theo đúng WINDOW NaN, rồi đúng UP_HOLD lần đánh giá. Cả hai đỏ trên BASE tại assertion `finite overload evidence must survive a WINDOW of NaNs`, actual 0, expected 1; không phải lỗi import/setup/timeout.

Tệp test giữ nguyên SHA-256 `bcdca929d7e45cbc2a6be9dcd0a41a5cd33af5d97e11a8185b403b745967666a` giữa BASE-red và GREEN. BASE-red có 11 đạt/11 lỗi hành vi, GREEN có 22 đạt/0 lỗi; cả hai 0 skip, 0 TODO, 0 cancelled.

## G1–G3 và đối chứng âm

| Gate | Kiểm tra đặt tên/assert trực tiếp trong test mới | Kết quả |
| --- | --- | --- |
| G1 primary | Từng kênh giữ mẫu quá tải sau WINDOW NaN; lên L1 sau UP_HOLD; quantile hữu hạn, cursor/count còn 1 | PASS |
| G1 invalid matrix | NaN, +/-Infinity, -1, '10', null, undefined, true, {}, 1n, Symbol; thêm boxed number và object ném lỗi nếu ép kiểu. Mỗi kênh ở trạng thái rỗng và đã có mẫu, không throw; so toàn bộ state, byte của cả hai ring/scratch và identity sau từng lệnh | PASS |
| G1 valid controls | Giữ chính xác 0, -0, Number.MIN_VALUE, Number.MAX_VALUE; không ghi sang kênh còn lại; thiếu đối số là no-op | PASS |
| G2 parity | Mỗi kênh có 4.000 mẫu hợp lệ, chèn hai mẫu lỗi quanh mỗi mẫu; so mọi evaluate result, counter, quantile, level và storage với ladder chỉ nhận mẫu hợp lệ; hai chu kỳ lên L4 rồi về L0 | PASS |
| G2 wraparound | Mẫu hợp lệ đi qua vòng hai lần; một burst lỗi dài WINDOW+3 không chiếm vị trí hoặc loại mẫu đã giữ; kiểm từng ô còn lại | PASS |
| G2 jitter | Đúng 5/100 mẫu chậm trong mỗi cửa sổ ở từng kênh; L0, p90=12; p99 tick=70 vẫn chỉ dùng báo cáo | PASS |
| G2 overload/recovery | L0→L1→L2→L3→L4 sau từng UP_HOLD; phục hồi từng cấp phải chờ đủ DOWN_HOLD; kiểm counter và event ở mọi bước cho cả hai kênh | PASS |
| G2 quantile/floor/hysteresis | Oracle p90=89, p99=98 và lateness đã chỉnh floor=178; floor thông thường không tăng cấp; ngưỡng bằng nhau không tính hold; ngắt quãng reset hold | PASS |
| G2 forced mode | Force có hiệu lực ngay, vẫn cập nhật quantile, giữ counter; mẫu lỗi không sửa state; force(-1) tiếp tục counter đã giữ và down-hold đúng cũ; force(0) giữ L0 khi quá tải | PASS |
| G2 constants | Assert đầy đủ giá trị/freeze trong test; so byte nguồn LADDER và toàn tệp constants với BASE ở A2 | PASS |
| G3 bounded state | Đúng 1200*WINDOW=120.000 mẫu cho mỗi ring; count/cursor và mẫu vừa ghi được assert ở từng bước; cả ba typed array/backing buffer giữ identity/capacity; 6.000 lần đánh giá có oracle nearest-rank và toàn bộ state/storage hữu hạn | PASS |
| G3 hot path/regression | Duyệt nguồn: không thêm cấp phát mỗi observe; hai tệp core_aoi/fix1_regress nguyên byte và đạt 28/28 | PASS |

Không có gate dựa trên thời gian chạy hoặc RSS. Không đo FPS/GPU hoặc đưa ra tuyên bố hiệu năng. Test mới thuần đồng bộ, không mở DB/port/timer hoặc tạo thư mục tạm; hồi quy cũ dùng fixture tổng hợp PGlite/in-process và tự đóng trong finally.

## Lệnh, exit và bằng chứng

Mọi lệnh chạy ở `/work/repo`, bash với `set -o pipefail`; wrapper ngoài repo `bash /work/evidence/NX315d/run.sh <tên> <giới-hạn> <lệnh...>` lưu stdout/stderr, lệnh chính xác, giờ bắt đầu/kết thúc và exit vào `<tên>.log/.meta/.exit`. Không dùng preload client cho test mới.

| Lệnh chính xác | Exit / số lượng | Evidence |
| --- | --- | --- |
| `timeout -k 5s 60s node /work/evidence/NX315d/specchk.mjs` | 0; REQUIRES và deps đạt | `specchk-fixed.*`, `dispatch.txt` |
| `timeout -k 5s 180s node --test --test-concurrency=1 server/test/nx315d_degrade_observations.test.js` trên BASE | 1; 11 pass/11 fail; primary 0!==1 | `base-red.*`, `base-runtime-unchanged.txt`, `base-red-sha256.txt` |
| Cùng lệnh trên sau sửa | 0; 22 pass/0 fail/0 skip/0 TODO | `green.*`, `green-sha256.txt` |
| `timeout -k 5s 600s node --test --test-concurrency=1 server/test/core_aoi.test.js server/test/fix1_regress.test.js` | 0; 28 pass/0 fail/0 skip/0 TODO | `regressions.*` |
| `timeout -k 5s 60s node /work/evidence/NX315d/source-audit.mjs` | 0; so byte, guard, hợp đồng, cùng test | `source-audit.*` |
| `timeout -k 5s 60s node /work/evidence/NX315d/brand-audit.mjs` | 0; 0 hit trong hai tệp mã | `brand-code.*` |
| `timeout -k 5s 60s bash -c 'set -e -o pipefail; for file in server/src/game/degrade.js server/test/nx315d_degrade_observations.test.js server/test/core_aoi.test.js server/test/fix1_regress.test.js; do node --check "$file"; printf "syntax PASS %s\n" "$file"; done'` | 0; bốn tệp syntax PASS | `syntax.*` |
| `timeout -k 5s 180s node /work/attach/primer/test_select.mjs --base c3c1da3f17c7bfd8b1a56a361f9876853462ce2f --json` | 0; chọn 264/2021 tệp, full=no | `selection.*`, `selected-files.txt` |
| `timeout -k 5s 2700s node /work/attach/primer/test_select.mjs --base c3c1da3f17c7bfd8b1a56a361f9876853462ce2f --run` (lượt mở rộng ban đầu) | 143; dừng chủ động trước 1800s để áp dụng phân loại scanner/runtime A3; không coi là PASS | `test-select.*`, `test-select-stop-reason.txt` |
| `timeout -k 5s 1800s node --test --test-concurrency=1 --test-timeout=900000 test/core_aoi.test.js test/fix1_regress.test.js test/nx315d_degrade_observations.test.js`, cwd `/work/repo/server` | 0; đúng hợp A2, 50 pass/0 fail/0 skip/0 TODO | `a2-required.*` |
| `timeout -k 5s 180s node /work/attach/primer/test_select.mjs --base c3c1da3f17c7bfd8b1a56a361f9876853462ce2f --json --no-cache` | 0; 265/2021, full=false sau khi có báo cáo | `selection-final.*` |
| `timeout -k 5s 180s node /work/attach/primer/test_select.mjs --files server/test/nx315d_degrade_observations.test.js --json --no-cache` | 0; 89/2021, full=false | `selection-source.*` |
| `timeout -k 5s 600s node /work/attach/primer/test_select.mjs --files server/test/nx315d_degrade_observations.test.js --run --no-cache` | 124; hết giới hạn ở fanout scanner v2; không coi là PASS, dùng fallback A3 bên dưới | `a3-source-run.*` |
| `timeout -k 5s 600s node /work/evidence/NX315d/a3-source-safe.mjs` | 0; 22 pass/0 fail/0 skip/0 TODO; API runTests nguyên bản của primer | `a3-source-safe.*` |
| `timeout -k 5s 1800s node /work/evidence/NX315d/runtime-consumers.mjs` | 143; chuyển sang nhóm tách rời; 8 tệp non-server đã hoàn tất 40 pass/0 fail/2 ENV skip, nhóm server chưa được coi PASS | `a3-offline-runtime.*`, `runtime-consumer-edges.json` |
| `timeout -k 5s 1800s node /work/evidence/NX315d/runtime-server-split.mjs a` (và b, c) | Mỗi nhóm 124 sau 1800s; không coi batch dở dang là PASS; chạy nối tiếp đúng phần cuối bên dưới | `runtime-a.*`, `runtime-b.*`, `runtime-c.*` |
| `timeout -k 5s 1800s node /work/evidence/NX315d/runtime-server-split.mjs exclusive` | Chưa chạy; 10 tệp có cổng cố định hoặc phép đo chạy sau ba nhóm trên | `runtime-server-split.json` |
| `timeout -k 5s 180s node /work/evidence/NX315d/scanner-syntax.mjs` | 0; 152 tệp scanner/helper cú pháp đạt | `scanner-syntax.*`, `scanner-syntax-results.json` |
| `timeout -k 5s 60s node --input-type=module --check < server/src/game/degrade.js` và cùng lệnh cho test mới | Mỗi lệnh 0 | `syntax-module-source.*`, `syntax-module-test.*` |

Lần SPECCHK đầu chỉ lỗi cách đọc package.json qua exports của PGlite (exit 1, `specchk.*`); đã sửa helper bằng đọc manifest trực tiếp và kiểm resolve module, lần sau đạt. Không sửa mã dependency hoặc test để né lỗi.

## A3 — Preview, consumer runtime và fallback scanner

Preview với `--no-cache` là non-FULL. Graph sau khi có báo cáo chọn 265 tệp: 162 consumer qua import runtime và 103 tệp qua đọc nguồn/glob/git hoặc introspection subprocess. Đúng ba consumer đích đã chạy trong A2; 159 consumer runtime còn lại chạy riêng bằng API `runTests` và `loadSerial` nguyên bản của primer, cùng phân nhóm/cwd/concurrency và test-timeout. Danh sách đầy đủ tên tệp/cạnh ở `runtime-consumer-edges.json`, `runtime-consumer-files.json`; không có consumer runtime offline nào bị bỏ khỏi kế hoạch.

Lựa chọn riêng test mới vẫn kéo vào 88 scanner/harness ngoài test đích, không có cạnh import runtime vào test mới. Từng tệp/cạnh được ghi trong `a3-scanner-fanout.json/.tsv`. Lệnh CLI A3 đúng như task vẫn được chạy với giới hạn 600s; fallback an toàn dùng preview đó để chỉ chạy consumer trực tiếp qua cùng API `runTests`, cộng đúng A2. Với các scanner bị loại khỏi fallback, `scanner-excluded-edges.json` ghi đầy đủ 103 cạnh của preview tổng và `scanner-syntax-results.json` ghi đúng lệnh/exit/stdout/stderr của 152 tệp scanner/helper được kiểm tra syntax qua stdin. Không sửa selector, oracle, allowlist hoặc fixture.

Lượt mở rộng đầu tiên dừng chủ động (exit 143), không có footer tổng và không được trình bày là bộ đã đạt. Sáu tệp lỗi xuất hiện trong lượt đó đã được `classifyFailures` nguyên bản của `accept_check.mjs` chạy lại trên worktree BASE tạm, cùng dependency/fixture; cả sáu lỗi có sẵn, NEW=0 và unknown=0 trong nhóm đã replay (`classify-known.*`). Đây là các tệp `tests/v2/g3a_isolation.test.mjs`, `g3c_isolation.test.mjs`, `g4a_isolation.test.mjs`, `g4b_isolation.test.mjs`, `g4c_isolation.test.mjs`, `g4d_isolation.test.mjs`; không sửa chúng. Các kết quả khác của lượt chưa hoàn tất không thay thế gate A2 hoặc consumer runtime.

Footer TEST_SELECT của fallback và consumer runtime sẽ được chép nguyên văn khi kết thúc. Không chạy lệnh toàn thư mục hoặc full suite.

Footer thực của lựa chọn tệp mới sau khi loại fanout chỉ có scanner:

```text
TEST_SELECT pass=22 fail=0 files=1 ms=1862
```

Lựa chọn fallback dùng chính `runTests`/`loadSerial` của primer và giữ nguyên tệp test đã BASE-red. `a3-scanner-fanout.json/.tsv` liệt kê đúng 88 đường dẫn/edge bị loại khỏi lượt tệp mới. `scanner-excluded-edges.json` liệt kê đầy đủ 103 edge scanner của preview tổng; `runtime-consumer-edges.json` giữ tất cả 162 consumer runtime, không loại consumer runtime nào. `scanner-syntax-results.json` giữ lệnh/exit/output kiểm tra cú pháp của 152 tệp scanner/helper liên quan. Không chạy FULL hoặc cả thư mục.

Sáu lỗi kiểm tra cô lập v2 trong lượt mở rộng đầu đã chạy lại trên đúng BASE bằng `classifyFailures` nguyên bản: `tests/v2/g3a_isolation.test.mjs`, `g3c_isolation`, `g4a_isolation`, `g4b_isolation`, `g4c_isolation`, `g4d_isolation`. Runner phân loại cả sáu hỏng ở BASE ở cấp tệp, không có NEW/unknown trong nhóm này; không dùng nhãn này để suy ra assertion-identical của các tệp khác (`classify-known.*`, exit 0). Không sửa oracle/job khác.

## Các lượt bổ sung và lỗi môi trường được giữ nguyên

Ba batch runtime đầu đều chạm giới hạn 1800s, exit 124 (`runtime-a.*`, `runtime-b.*`, `runtime-c.*`). Quan sát tiến trình Node concurrency=1 trước giới hạn cho thấy A/B ở tệp42/47, C ở tệp36/47. `runtime-resume-plan.json` giữ prefix đã hoàn tất và danh sách chạy lại cả tệp đang chạy lẫn đuôi; hợp từng cặp đúng bằng batch ban đầu. `runtime-resume-snapshot.json` ghi lại snapshot và việc các nhóm cũ đã kết thúc. Prefix không được gán footer TEST_SELECT tự tạo.

Lệnh chạy nối tiếp dùng `timeout -k 5s 600s node /work/evidence/NX315d/runtime-resume.mjs a` (và b, c), giữ nguyên Node concurrency=1, test-timeout=900000 và toàn bộ oracle. Nhóm10 tệp riêng dùng `timeout -k 5s 600s node /work/evidence/NX315d/runtime-server-split.mjs exclusive`. Kết quả chạy nối tiếp đã hoàn tất: A exit0,30 pass/0 fail/0 skip,6 tệp; B exit0,52 pass/0 fail/6 ENV skip,6 tệp; C exit0,61 pass/0 fail/0 skip,12 tệp. Các skip đều nằm ngoài A2 và không được tính pass. Nhóm10 tệp riêng còn đang chạy. Footer thực:

```text
TEST_SELECT pass=30 fail=0 files=6 ms=158045
TEST_SELECT pass=52 fail=0 files=6 ms=498108 skip=6
TEST_SELECT pass=61 fail=0 files=12 ms=480203
```

`runtime-resume-plan.json` chứng minh hợp prefix với phần chạy lại đúng toàn bộ141 tệp regular. Không gán số pass tổng cho prefix không có footer; đọc assertion đã chạy trong log gốc. Bằng chứng và exit của phần nối tiếp: `resume-a.*`, `resume-b.*`, `resume-c.*`.

`classify-nx102.*` trả exit0 và nhãn preexisting cấp tệp. Kiểm tra sâu hơn có raw stdout/stderr ở `nx102-base-assertions.log` cho thấy worker BASE chỉ chạy3 ca rồi lỗi cấp tệp, không có assertion stack; helper ghi raw chủ động trả exit1 thay vì chấp nhận thiếu bằng chứng (`nx102-base-raw.*`). Không gán lỗi candidate là BASE-identical từ nhãn cấp tệp đó. `resource-failure-context.txt` ghi counter OOM; chưa xác định được từng tiến trình từ counter này. Không sửa NX102, fixture, ratchet hoặc oracle.

## Census và ownership

Lặp scoped `git grep -n -E 'DegradeLadder|degrade\.js|LADDER|observeLate' -- tests server/test tools` tại dispatch và export. `consumer-dispatch*.txt`, `consumer-export.txt`, `consumer-classification.txt` giữ từng hit và phân loại:

- `server/test/core_aoi.test.js`: Read-only; đủ 7 test chạy nguyên trạng.
- `server/test/fix1_regress.test.js`: Read-only; đủ 21 test chạy nguyên trạng.
- `server/test/safety_chat.test.js`: Read-only; hit `POLICY.LADDER` là chính sách chat khác, không dùng DegradeLadder.
- `server/test/nx315d_degrade_observations.test.js`: tệp mới thuộc WRITE_SET, consumer mới duy nhất. Không có tool/helper/data JS/MJS mới trong census cần syntax riêng.

Kiểm tra ownership cục bộ: bản sao riêng `/work/repo`, ban đầu sạch, nhánh `nx315d`, không dùng checkout tích hợp/core.worktree. Không có manifest open-job được cung cấp trong attachment hoặc các tên metadata tracked đã kiểm tra; dùng WRITE_SET được giao làm quyền sở hữu. Không thay đường dẫn reserved/denylist. Orchestrator giữ runtime merge đến REL2_CUT; không merge, push, deploy hoặc release từ hộp.

## Rủi ro và giới hạn

Khi số đo liên tục lỗi, bằng chứng hợp lệ cuối tiếp tục được dùng cho đến khi mẫu hợp lệ mới thay thế. Đây là hành vi giữ bằng chứng được yêu cầu; cửa sổ vẫn đếm mẫu hợp lệ và không có timeout/zero-fill mới. Chưa có kết luận cho hành vi runtime ngoài ladder hoặc hiệu năng máy thật. Lượt scanner mở rộng không phải gate đạt; fallback tệp mới và 159 consumer runtime offline cùng kiểm tra xuất cuối còn đang thực hiện.

## NX315d (2026-11-17)

Bài học để append vào KNOWLEDGE: ở cửa sổ thống kê điều khiển quá tải, mẫu sai phải bị loại trước cả phép ghi, cursor và count. Chỉ kiểm tra hữu hạn ở bước quantile hoặc điền 0 sẽ làm mất bằng chứng quá tải đã có. Dùng primitive number hữu hạn không âm, giữ 0 và số hữu hạn lớn; chứng minh bằng một mẫu quá tải theo sau WINDOW NaN cho từng kênh và parity với luồng chỉ có mẫu hợp lệ. Giữ kiểm thử dung lượng/identity tách khỏi mọi ngưỡng thời gian/RSS.

STATUS: NO-GO: A3 còn ENV-unresolved ở NX102; nhóm consumer riêng đang kiểm chứng
