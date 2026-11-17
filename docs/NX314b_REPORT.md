# NX314b — Kiểm tra thời hạn dọn netprobe

Bản sửa và toàn bộ 44 test mới đạt. Điều kiện nghiệm thu A2 không skip **chưa đạt**: 7 ca native uWS không chạy được vì binary cài sẵn đòi GLIBC_2.38, còn hộp có glibc 2.36. Không coi các skip là test đã đạt.

## Mốc, môi trường và phụ thuộc

- BASE ghim trước mọi sửa đổi: `9a1b0ac1f8550135d2189166480e480666a96bff`; bản sao riêng trên nhánh được giao `main`. BASE không được tính lại sau commit.
- Commit cuối của mã và test: `64bb5880edabef7fddba60bb364b37f358e487c7`. Báo cáo được commit tiếp; hash bàn giao chứa chính báo cáo được ghi sau commit tại `final-commit.txt` và `self_review.md` trong OUT.
- OUT: `/work/evidence/NX314b/`. Bản báo cáo trong OUT giống byte với tệp này. Hash, lệnh, stdout/stderr và exit được giữ ở đó; không đưa evidence vào Git.
- Node `v24.21.0`, npm `11.19.0`, PGlite `0.5.10`, ws `8.22.0`, pg `8.23.1`, glibc `2.36`. Phụ thuộc server có sẵn, không cài hoặc sửa gói. Xem `dispatch.log`, `native-uws.log`.
- SPECCHK đạt: chữ ký purge, RETENTION_DAYS 90, fixture cũ `purge(0) === 5` và đủ 7 tệp hồi quy bắt buộc. Bằng chứng NX258 do đề cung cấp là `final_gate.log:14167`, `NOIBO_MERGED NX258 5751c086c 21:10`; khớp REQUIRES_LOG. Log máy điều phối không được đính kèm hộp; không tự tạo log thay thế. Xem `spec_check.json`, exit 0.
- Primer, CLAUDE.md và các mục KNOWLEDGE.md liên quan netprobe, DB/PGlite đã được đọc. KNOWLEDGE.md giữ nguyên; bài học append-ready ở cuối báo cáo này.

## Lỗi và thay đổi

BASE truyền thẳng days vào DELETE. `purge(-1)` trả về thành công và xóa cả dòng mới một giờ vì điểm cắt bị đẩy sang ngày mai.

Production thêm đúng hai dòng trước mọi truy cập DB: sai kiểu number nguyên thủy gây TypeError; không phải số nguyên hoặc ngoài miền đóng 0–2147483647 gây RangeError. Thông báo cố định, không ép kiểu/chèn đầu vào và không có cause. Omitted/undefined vẫn dùng 90; 0 và -0 vẫn là thao tác giữ tức thời có chủ ý.

Bỏ đúng hai dòng validation khỏi source cuối thu lại nguyên byte BASE. Vì vậy SQL tham số hóa và rowCount, timer 6 giờ, summary/recent, validateResult, registration/lifecycle, `/probe`, `/v1/netprobe` đều giữ nguyên. Không dùng lại hoặc siết giới hạn tuổi/chat.

## TASK → assertion có tên

| TASK | Test/assertion và bằng chứng |
| --- | --- |
| 1 — kiểu, số nguyên, int4, thông báo, không ép kiểu/cause | `NX314b invalid retention: correct errors, zero DB entries, unchanged rows, no coercion`; 32 subtest dưới đây kiểm tra đúng prototype lỗi, thông báo cố định, không có cause, không gọi hook. |
| 1 — từ chối trước mọi entry DB | Mỗi subtest kiểm `zero query/one/tx/exec/ping entries and zero DELETEs`, `rejection preserves every seeded row`. Seed/read đối chứng đi qua backend riêng, không làm nhiễu spy của app.db. |
| 1 — mặc định, 0 và -0 | `NX314b valid retention: real PGlite rows on both sides of each cutoff`: `explicit zero`, `negative zero`, `one day`, `omitted defaults to 90`, `explicit undefined defaults to 90`, `explicit default 90`. |
| 2 — SQL, rowCount, timer, API cũ | Các control PGlite trả rowCount 2 rồi 0, giữ dòng tại cutoff và mới hơn; `assertDeleteCalls` kiểm nguyên SQL/đối số; `six-hour timer uses default 90 with the same cutoff`; `NX314b summary and recent retain their independent valid-input coercion and results`; A2 giữ các hồi quy API/WS/admin/NX258 và fixture zero cũ. Source trừ hai guard giống byte BASE. |
| 3 — service thật, dữ liệu cô lập, mọi biên | Harness gọi `register(app)` thật, lấy service từ provide và spy đủ các entry DB. Mỗi case reseed bảng PGlite memory; control cutoff chạy trong tx với q để now() cố định, có dòng -86400/-1/0/+1/+86400 giây so với cutoff. Tất cả DB đóng trong finally; không mở timer hoặc port thật trong test mới. |
| 3 — cận int4 tối đa | `NX314b maximum int4 is passed unchanged and returns rowCount without date construction`: truyền nguyên 2147483647, nhận rowCount 7 từ fake; không bắt PostgreSQL tạo ngày vượt miền. |
| 4 — BASE-red chính xác | `NX314b BASE-red: purge(-1) rejects before any DB entry and preserves seeded rows`, dòng assertion `await assert.rejects(service.purge(-1));`; BASE lỗi `Missing expected rejection`, diagnostic DELETE `[-1]`/rowCount 2, còn 1/3 dòng. Cùng test nguyên byte đạt sau sửa. |

Các control số gây RangeError có tên: `negative integer` (-1), `negative fraction` (-0.5), `negative tiny fraction` (-Number.MIN_VALUE), `NaN`, `positive infinity`, `negative infinity`, `positive fraction` (0.5), `fraction above one` (1.5), `positive tiny fraction` (Number.MIN_VALUE), `int4 overflow` (2147483648), `fraction above int4 maximum` (2147483647.5), `negative int4 overflow` (-2147483649), `maximum safe integer`, `maximum finite number`.

Các control sai kiểu gây TypeError có tên: `null`, `empty string`, `zero string`, `numeric string`, `untrusted string`, `true`, `false`, `bigint`, `symbol`, `function`, `empty array`, `numeric array`, `plain object`, `null-prototype object`, `boxed number`, `array with throwing coercion hooks`, `object with throwing coercion hooks`, `boxed number with throwing coercion hooks`. Ba case cuối gắn đủ Symbol.toPrimitive/valueOf/toString ném lỗi và kiểm số lần gọi bằng 0.

## A1 — Đỏ trên BASE trước sửa production

```bash
set -o pipefail
timeout -k 5s 180s node --test --test-concurrency=1 server/test/nx314b_probe_retention.test.js
```

Exit **1**: 44 test, 10 đạt, 34 lỗi, 0 skip/TODO/cancel. Các lỗi này là kỳ vọng đối với guard còn thiếu; lỗi chính là assertion từ chối ở trên, không phải import/setup/timeout. Diagnostic ghi một query DELETE với `[-1]`, rowCount 2, chỉ còn dòng tương lai. Mười control hợp lệ, gồm 0/-0/1/90, timer, max int4 và summary/recent, đạt trên BASE. Xem `base-red.command`, `base-red.log`, `base-red-primary.txt`, `base-red.exit`.

`production_before_red.diff` rỗng và exit 0. SHA-256 test trước đỏ và sau xanh cùng là `1925cc1c4ec2a51d9df29aa0bab5f85411fabd1e976425167c3e63a9a3b0f3d4`; không sửa hoặc hạ oracle. Sau sửa, chính 44 test này đạt trong A2; trích nguyên log tại `new-test-green.log`.

## A2/A3 — Hồi quy giới hạn bằng executor thật

Preview theo đúng lệnh sau, exit 0:

```bash
BASE="$(cat /work/evidence/NX314b/BASE)"
OUT=/work/evidence/NX314b
timeout -k 5s 180s node /work/attach/primer/test_select.mjs --base "$BASE" --json --no-cache > "$OUT/selector-base.json"
```

Preview đầu khi chỉ có mã/test chọn 263/2021 tệp; sau thêm báo cáo, preview chọn **264/2021, full=false**. Giữ cả hai bản thô: `selector-base.initial.json`, `selector-base.json`. Không bằng SEL 8 tệp nên dùng fallback được đề cho phép. `selector-decision.json` giữ từng tệp bị loại và lý do nguyên gốc: 162 qua shared boot, 94 qua đọc/quét nguồn, thư mục/Git hoặc công cụ bắc cầu; tổng 256 tệp. Census không tìm thấy consumer service trực tiếp mới ở tập loại. Không thực thi expansion/FULL, công cụ host/live/build/release hoặc browser.

A2 được chạy **một lần** bằng chính executor selector, nguyên lệnh tại `focused.command`:

```bash
set -o pipefail
SEL="server/test/ops_netprobe.test.js,server/test/nx23_netprobe_lifecycle.test.js,server/test/nx258_probe_admission.test.js,server/test/workers.test.js,server/test/boot.test.js,server/test/safety_admin.test.js,server/test/nx102_route_census.test.js,server/test/nx314b_probe_retention.test.js"
timeout -k 5s 1800s node --input-type=module - "$SEL" <<'NODE'
import fs from 'node:fs';
import {runTests} from '/work/attach/primer/test_select.mjs';
const files=process.argv[2].split(',');
if(new Set(files).size!==files.length||files.some(p=>!/^server\/test\/[a-z0-9_]+\.test\.js$/.test(p)||!fs.existsSync(p)))throw Error('invalid focused test union');
process.exitCode=runTests(process.cwd(),files,{concurrency:1,testTimeout:240000});
NODE
```

Exit **0**, 104 test: **97 đạt, 0 lỗi, 7 skip, 0 TODO/cancel**. Dòng nguyên văn của executor:

```text
TEST_SELECT pass=97 fail=0 files=8 ms=276118 skip=7
```

Xem `focused-green.log`, `focused-green.exit`. Cả 44 test mới đạt; không có test mới skip/TODO. Hồi quy cũ `ops_netprobe` đạt, gồm nguyên assertion `purge(0) === 5`. Route census read-only đạt: 344 route, 275 player route/control, 1650 probe, 11 exception, 0 coverageErrors, 111 gap có sẵn, **0 newGaps, 0 resolvedGaps**. Các negative oracle census về route không phân loại, adapter thiếu/trùng, positive control sai và fixture setup vẫn chạy; không sửa metadata/allowlist/history.

Không có assertion failure nên không có lỗi NEW để replay. Bảy skip được phân loại **ENV-unresolved, BASE-identical**: 1 boot uWS, 6 worker uWS. Loader phụ thuộc thật exit 1 với `GLIBC_2.38 not found`. Đối chứng trên source BASE ghim, cùng Node/deps/fixture, chạy:

```bash
(cd server && timeout -k 5s 1800s node --test --test-concurrency=1 --test-timeout=240000 test/boot.test.js test/workers.test.js)
```

Exit 0: 9 test, 2 đạt, 0 lỗi, đúng 7 skip, 0 TODO. Xem `base-env-control.command`, `base-env-control.log`, `base-env-control.exit`, `base-env-source.sha256`. Chỉ tạm khôi phục tệp production thuộc WRITE_SET để đối chứng; đã phục hồi bản cuối nguyên byte, có trap/finally và `restoration-check.log`. Đây là đối chứng môi trường, không dùng các skip làm bằng chứng đã đạt runtime native. Giữ nguyên test cũ và phụ thuộc; A2 không skip vẫn là **FAIL**, vì vậy verdict cuối NO-GO.

## A4 — Source, census, ownership và brand

Lệnh parse, mỗi tệp exit 0, stdout/stderr tại `syntax.log`:

```bash
timeout -k 5s 60s node --input-type=module --check < server/src/api/netprobe.js
timeout -k 5s 60s node --input-type=module --check < server/test/nx314b_probe_retention.test.js
timeout -k 5s 60s node --input-type=module --check < server/test/fixtures/nx23/harness.mjs
timeout -k 5s 60s node --input-type=module --check < server/test/fixtures/nx23/wait_stats.mjs
timeout -k 5s 60s node --input-type=module --check < server/test/fixtures/nx23/owned_protocol.mjs
```

`git diff --check "$BASE"` đạt, exit 0. Kiểm tra cuối được ghi bằng lệnh `timeout -k 5s 60s node /work/evidence/NX314b/verify_final.mjs`; stdout tại `final-verification.log`, cấu trúc tại `final-verification.json`. Các output riêng gồm `git-diff-check.log/.exit`, `final.diff`, `final.stat`, `changed-paths.txt`, `brand-final.json`.

Census grep chỉ đọc qua tests/, server/test/, tools/:

```bash
rg -n 'netprobe|netprobe_purge|RETENTION_DAYS|purge\(0\)|Retention days must be' tests server/test tools --glob '*.{js,mjs,json,sh}' --max-columns 500
```

Dispatch 70 hit, cuối 84; thêm đúng 14 hit trong test mới, không mất hoặc đổi hit cũ. `consumer_census_dispatch.txt`, `consumer_census_final.txt`, `census-classification.json` giữ kết quả. Các fixture/helper/runtime regression và lexical hit được đề liệt kê đều **Read-only**; công cụ/catalog không thực thi và không sửa. Không có incidental.

30 tệp read-only giữ nguyên SHA-256, gồm bảy hồi quy, ba fixture NX23, route census JSON, các consumer/catalog khớp grep, CLAUDE.md, KNOWLEDGE.md, công cụ brand và allowlist. Manifest `read_only_hashes_dispatch.json` và `read_only_hashes_final.json` có cùng SHA-256 `5c50a4c36e46b3e71e23f0d5e5cadfce3aa4c7583843aa1df1028243c16134a9`. Một số anchor:

| Tệp | SHA-256 không đổi |
| --- | --- |
| fixtures/nx102/routes.json | `a78af983d16fb46e76bf0e4b21575da780af59d091a661fb2ff5e302e4833eac` |
| fixtures/nx23/harness.mjs | `442ce85de5eec88f04153b01e3fce64adbc244e2cfbb8267299d75d85deea73c` |
| fixtures/nx23/wait_stats.mjs | `7936f12dfbc70b03c2b92f6c9feb3c0977284e7c3188fe164085c9a4120f5bd3` |
| fixtures/nx23/owned_protocol.mjs | `2d87490eb8a80f8420d5bc3a0a7667d2457a5f6200f1657534d9779b5226a5ea` |
| tools/data/brand_grep_allow.json | `8a8e56f11a646b4d92fb8a9fe1121a6d503fc95996fb3222b1edda58568fc244` |

Brand kiểm đủ ba tệp thay đổi bằng `scanBrandText`/`validateAllowlist`, giữ nguyên allowlist. Scan nguyên production có 1 dòng/4 token đã có ở BASE tại CARRIERS: raw scan exit 1 (`brand-code.log`). Scan vi sai xác nhận **0 hit mới**, test/báo cáo không có hit; không đổi carrier API để làm sạch cảnh báo lịch sử. Xem `brand-differential-code.log` exit 0, `brand-final.json`.

Source SHA-256: BASE `778ee408d9d0b5d1d3c8e8b07ff0c17bec00d74cf7e12062192f817b9278dd34`; cuối `2520a9a6c78e501ec58dd55be483a6ee77cd1177ba8332f569ff4a8d9831588e`. REQUIRES/Provides vẫn khớp chữ ký nguyên văn; default 90 và zero legacy giữ nguyên. Chỉ ba tệp WRITE_SET thay đổi, không sửa route/opcode/schema/census, migration, package, fixture, renderer/world, dữ liệu/asset, cấu hình Git hoặc tệp cấm. Không cần diag/GPU.

## Ngoài WRITE_SET (cần thiết)

Không có thay đổi trong repo ngoài WRITE_SET. Chỉ có log, bản source phục vụ đối chứng và script kiểm chứng riêng dưới OUT.

## A5 — Bàn giao, giới hạn và tự rà soát

Bản sửa/test được commit bằng thông điệp tiếng Việt, có trailer đúng `Co-Authored-By: gpt-6.1-sol <noreply@openai.com>`; báo cáo được commit tiếp cùng trailer. Mã/test dừng thay đổi sau commit nêu đầu báo cáo. `self_review.md` ghi từng TASK/A1–A5 → PASS/FAIL, lệnh, exit, evidence, hash census và negative control; `final-commit.txt`, `final-git.log` ghi hash bàn giao, diff/stat và trạng thái sạch sau commit.

Kiểm handoff sau commit dùng `timeout -k 5s 180s node /work/attach/primer/accept_check.mjs --tag NX314b --base "$BASE" --no-tests --out "$OUT/accept-check.json"`. `--no-tests` tránh tự chạy lại expansion 264 tệp bị đề cấm; A2 đã chạy bằng executor thật, không thay kết quả đó. Output/exit nằm tại `accept-check.log/.exit`; không coi kiểm handoff là thay thế gate runtime không skip.

Giới hạn còn lại là môi trường native uWS; cần hộp có glibc phù hợp để chạy đủ bảy ca bắt buộc trước verdict GO. PGlite chỉ chứng minh hành vi retention và SQL đã nêu; không tuyên bố đo hiệu năng hay kiểm DB thật. Không dùng tài khoản/dữ liệu người chơi/bí mật, không cài gói, không subagent, không sửa checkout tích hợp. Không merge/push/deploy/release; điều phối tiếp tục HOLD_MERGE tới sau REL2_CUT.

## NX314b (2026-11-17)

Với API dọn dữ liệu, kiểm tra kiểu nguyên thủy rồi Number.isInteger và miền int4 trước mọi entry DB. Không ép chuỗi hoặc dùng truthiness thay mặc định vì 0/-0 có chủ ý. Oracle phải bắt lời hứa từ chối, đếm cả query/one/tx và kiểm dữ liệu còn nguyên; SQL lỗi không đủ chứng minh guard chạy trước DB. Dùng transaction PGlite với q được truyền vào để cố định now() cho hai phía và đúng cutoff. Cận int4 tối đa dùng control đối số thay vì dựng ngày vượt miền PostgreSQL. Không đổi fixture zero hợp lệ hoặc che skip native để đạt gate.

STATUS: NO-GO: 7 ca hồi quy uWS bị skip do thiếu GLIBC_2.38; chưa đạt A2 không skip
