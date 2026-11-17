# NX314d — Giới hạn byte JSON trả về từ kho riêng tư

## Kết quả và nhận dạng

Trạng thái bàn giao là **NO-GO**: nghiệm thu mặc định của hộp mở rộng thành 275 tệp và timeout sau 2.070 giây, chưa có kết quả test cuối. Bộ kiểm thử tập trung được TASK cho phép đã đạt 205/205, không lỗi, hủy, skip hay TODO; kết quả đó không chứng nhận bộ mở rộng.

Đã giới hạn mỗi phản hồi REST JSON thành công, khác 204, ở **1.048.576 byte UTF-8, tính cả dấu JSON**. Đọc qua reader, đếm trước giải mã/phân tích, từ chối quá cỡ bằng thông báo chung và dọn reader. Vòng xử lý nghiệm thu chỉ cập nhật báo cáo; mã chạy và test giữ nguyên.

- BASE ghim trước mọi chỉnh sửa: `53a97e1fdf5b846916d761999f5caaf2567a3e42`.
- Commit final của mã chạy và kiểm thử: `0ccb5cde51417d5ebf4178e4cf7ee46cf07cd2ed` trên nhánh riêng `job/nx314d`. Các commit sau chỉ thêm/cập nhật báo cáo; hash HEAD bàn giao được ghi ngoài Git trong `final-identity.log` và `self_review.md` để tránh tự tham chiếu hash của chính báo cáo.
- SHA-256 nguồn final: `88598b0524d66f6a97c2e963a78814fa502c44ed7c6a1c596419f8e52d0155d3`.
- SHA-256 kiểm thử, giống hệt từ trước BASE-red đến final: `ef87aa8d3a69886acc0c1f07a073abad3c63aaea192921803347553bb0cbac29`.
- Bằng chứng: `/work/evidence/NX314d/`; bản sao báo cáo giống từng byte tại đó. Bắt đầu `2026-11-17T07:51:22Z`; mã/test đã commit trước T+110. Thời điểm chốt lại báo cáo được ghi trong `repair-completed.log`, trong timebox 140 phút.
- Node `v24.21.0`, npm `11.19.0` chỉ đọc phiên bản; dependency dựng sẵn: PGlite `0.5.10`, ws `8.22.0`, pg `8.23.1`, jose `6.2.12`. Không cài hay sửa dependency.

Đã đọc primer trước, sau đó CLAUDE.md và phần KNOWLEDGE.md liên quan đến fixture/cổng/dependency, anticheat và kho riêng tư. SPECCHK/DEPS_OK đạt; export, redirect và deadline NX260 có trên BASE. Dòng phụ thuộc do dispatch cung cấp: `final_gate.log:14365`, `NOIBO_MERGED NX260 c11103f26 22:57`; đây là bằng chứng từ điều phối, không giả nhận đã đọc log tích hợp không có trong hộp. Không chờ REL2_CUT để bắt đầu; việc merge runtime vẫn do điều phối giữ đến REL2_CUT.

## Vấn đề và bản sửa

BASE gọi `r.json()` sau khi nhận HTTP thành công, nên `Response.json(['x'.repeat(1048576)])` trả về mảng có dây JSON dài 1.048.580 byte mà không bị chặn. Chỉ kiểm tra kích thước sau lời gọi đó sẽ không giới hạn việc cấp phát.

`boundedJson` nhận chính AbortSignal 15.000 ms dùng khi fetch. Nó lấy reader, kiểm tra Content-Length nguyên thập phân hợp lệ để từ chối sớm nếu lớn hơn trần, rồi luôn cộng `Uint8Array.byteLength` thực nhận. Header thiếu, nhỏ hơn thực tế hoặc sai định dạng không miễn đếm byte. Giới hạn bao gồm BOM/dấu JSON và mọi byte của ký tự nhiều byte. TextDecoder streaming UTF-8 ở chế độ fatal giữ được ký tự bị cắt giữa chunk và từ chối mã hóa lỗi. Chỉ sau khi hết stream hợp lệ mới gọi JSON.parse một lần, rồi giữ quy tắc kết quả là object/array khác null.

Một listener abort theo dõi đúng một read đang chờ, không tích lũy Promise.race theo số chunk. Overflow, read lỗi, abort hoặc JSON không hợp lệ đều dừng đọc, thử cancel và nhả reader đã sở hữu đúng một lần. Cancel ném lỗi, reject hoặc không hoàn thành đều không chặn nhả reader hay làm lộ nguyên nhân. Reader bị khóa bởi bên khác không bị nhả. Mọi lỗi phản hồi thành công dùng đúng `Invalid private storage response`, không gắn cause hay dữ liệu provider.

Không thêm timeout/config/cache. Redirect vẫn là `error`; nhánh HTTP không thành công và 204 cùng hàm disposal cũ giữ nguyên. Các thao tác công khai, đọc snapshot khóa, kiểm URL ký, chính sách bucket riêng tư, MIME/upsert, định dạng request và TTL 60 giây không đổi; S3 không đổi.

## Ánh xạ TASK sang assertion có tên

Các tên T01–T17 là tiền tố nguyên văn trong `server/test/nx314d_storage_body.test.js`; mỗi assertion lỗi dùng chung `safeError` để kiểm thông báo, cause và các chuỗi nhạy cảm giả lập.

| TASK | Assertion và đối chứng |
| --- | --- |
| 1: trần bao gồm 1.048.576 byte | T01 PRIMARY BASE-red; T02 `1048576` chấp nhận và `1048577` từ chối trước JSON.parse; T03 kiểm header; T04 ký tự UTF-8 và hơn 8.000 chunk; T05 reader của Response thật. |
| 1: deadline/redirect và cleanup | T08 read ném/reject ở lần 1/2; T09 cancel ném/reject/pending; T12 getReader/header lỗi; T13 abort read đang chờ; T14 signal đã abort trước read; wrapper fetch luôn kiểm redirect. NX260 `REST redirect-policy observer requires redirect error and the existing 15 s deadline` giữ nguyên. |
| 2: lỗi chung và không lộ bí mật | T01–T17 qua `safeError`; đặc biệt T08/T09/T12/T13 tiêm lỗi có body, khóa, token, URL/query và nested cause giả lập; T15 giữ lỗi HTTP số và disposal. |
| 2: hợp đồng cũ | T17 cả chín thao tác REST; NX260 `every REST public operation reads config and key exactly once without caching`, `ensureBucket creation uses one snapshot across both requests and rereads next operation`, hai test snapshot chồng lấn/rotation, `signed PNG and nested named links preserve provider percent encoding and 60 s TTL`, `signed links reject missing, absolute, foreign-object and ambiguous provider paths`, `public buckets are refused without writes and configured creation policy is retained`; anticheat_log và f2_anticheat_port giữ nguyên byte. |
| 3: chỉ reader, không fallback cấp phát | T10 body thiếu/null/không hỗ trợ/getReader lỗi/getter lỗi/đang khóa; mock có json/text/arrayBuffer nhưng mọi số lần gọi đều bằng 0; T11 method/chunk hỏng; T12 chưa sở hữu reader thì không release. NX260 giữ malformed json-only/204/non-OK tương thích. |
| 3: UTF-8, parse một lần, schema, độc lập | T02/T03 theo dõi số lần JSON.parse provider; T04 chia từng byte bên trong mã điểm và nhiều chunk; T06 JSON rỗng/hỏng/null/số/boolean/string, đối chứng object/array hợp lệ; T07 UTF-8 sai hoặc thiếu đuôi; T16 hai phản hồi 600.000 byte đồng thời cùng một phản hồi quá cỡ, không chia sẻ budget/cache. |
| 4: ma trận Content-Length | T03: absent, zero, understated, boundary, word, suffix, exponent, negative, plus, fraction, list, empty; mỗi loại thử cả hai cỡ dây. Decimal quá cỡ thông thường, có số 0 đầu, khoảng trắng và 400 chữ số bị từ chối trước read đầu; header lớn hơn thân nhưng dưới trần vẫn chấp nhận. |
| 4: hiệu ứng từ chối và sandbox | `cleaned` kiểm số read dừng đúng chunk lỗi, cancel=1, release=1, bodyCancel=0 và không fallback; T05 kiểm upstream không pull lần 3; T09/T13 kiểm rejection trước setImmediate tiếp theo khi cancel/read còn chờ. T13 thay AbortSignal.timeout bằng controller, ghi `[15000]`, abort có điều khiển và tháo hết listener, không ngủ 15 giây. Fixture tạo config/key ở thư mục temp riêng, disableS3=true, cài fake fetch trước thao tác, phục hồi và xóa trong finally. |
| 5: chỉ consumer offline được cho phép | A2/A3 dùng đúng SEL bốn tệp dưới đây. Hai lệnh PARSE ONLY trong `syntax.log` kiểm `pre_c2b_live.mjs` và `pre_c2b_storage.mjs`; agent không thực thi hai entrypoint. Lượt tự động của hộp chạy tập mở rộng được khai riêng ở mục nghiệm thu; không coi toàn phiên là chỉ chạy SEL. |

## A1: đỏ trên BASE, xanh với cùng byte kiểm thử

Chạy từ `/work/repo`, bash với `set -o pipefail`; stdout/stderr, command và exit lưu riêng. Trước BASE-red, `git diff --exit-code "$BASE" -- server/src/api/private_storage.js` đạt 0, nguồn có SHA-256 `43b5e7f5e670bf8d152e8f9a49973ce65ef9a7c6f4a6e66956ffbebd6790aae5`.

```bash
timeout -k 5s 180s node --test --test-concurrency=1 server/test/nx314d_storage_body.test.js
```

| Lượt | Exit và kết quả thực | Bằng chứng |
| --- | --- | --- |
| BASE chưa sửa nguồn | 1; 102 test, 13 đạt/89 lỗi, 0 hủy/skip/TODO | `base-red.log`, `base-red.exit`, `base-source-unchanged.log`, `a1-source-test.sha256` |
| Sau sửa nguồn, cùng lệnh/cùng byte test | 0; 104 đạt/0 lỗi, 0 hủy/skip/TODO | `a1-green.log`, `a1-green.exit`, `a1-green-test.sha256` |

Primary T01 thất bại bằng `AssertionError: Missing expected rejection (safeError)`, không phải lỗi import, thiết lập hay timeout. T04 của BASE dừng ở control giải mã đầu tiên nên chưa đăng ký hai subtest kích thước phía sau; đó là lý do tổng số test khác nhau dù SHA-256 của tệp giống hệt. Không sửa hoặc giảm oracle sau BASE-red. Không dùng lỗi phụ của mock làm bằng chứng thay thế primary.

## A2/A3: hồi quy và fallback selector có giới hạn

Preview đã chạy nguyên selector:

```bash
timeout -k 5s 180s node /work/attach/primer/test_select.mjs --base "$BASE" --json --no-cache > "$OUT/selector-base.json"
```

Exit 0, full=false, chọn **274/2021 tệp**. Tập đó khác SEL, nên agent không chạy CLI `--run` mở rộng trong lượt tập trung. `selector-excluded.json` giữ nguyên mọi tên tệp/reason của 270 tệp bị loại, cùng phân loại: **96 source-scanner**, **174 shared-boot-or-registration**. Đây là phân loại cạnh đồ thị tĩnh, không tuyên bố các tệp bị loại đã đạt. `selector-classification.json` xác nhận không có consumer trực tiếp mới ngoài test của việc này; các nhánh qua anticheat/feedback_image/Auth/operations, fixture hay script backup là gián tiếp. Hai công cụ live vẫn chỉ parse. Lượt nghiệm thu tự động mở rộng sau đó được khai riêng bên dưới; không có bằng chứng hoàn tất cho lượt đó.

Preview sau khi thêm báo cáo (`selector-final.json`, exit 0) chọn 275 tệp, full=false: thêm duy nhất `tests/v2/nx48_asset_manifest.test.mjs` với cạnh `=> docs/NX314d_REPORT.md`. Đây là scanner tài liệu/manifest, không đọc hay gọi privateStorage. `selector-final-delta.json` và `selector-final-excluded.json` ghi đủ 271 tệp bị loại cuối cùng: 97 scanner, 174 boot/registration, 0 consumer hành vi trực tiếp mới. Phép so kỳ vọng hai preview giống hệt ban đầu thất bại vì cạnh mới này; kiểm tra delta/phân loại đã giải quyết, không chạy thêm runtime consumer.

A2 được chạy **đúng một lần** qua executor thật, với chính hợp bốn tệp được chỉ định:

```bash
SEL="server/test/anticheat_log.test.js,server/test/f2_anticheat_port.test.js,server/test/nx260_storage_snapshot.test.js,server/test/nx314d_storage_body.test.js"
timeout -k 5s 1800s node --input-type=module - "$SEL" <<'NODE'
import fs from 'node:fs';
import {runTests} from '/work/attach/primer/test_select.mjs';
const files=process.argv[2].split(',');
if(new Set(files).size!==files.length||files.some(p=>!/^server\/test\/[a-z0-9_]+\.test\.js$/.test(p)||!fs.existsSync(p)))throw Error('invalid focused test union');
process.exitCode=runTests(process.cwd(),files,{concurrency:1,testTimeout:240000});
NODE
```

Exit 0; Node ghi 205 đạt, 0 lỗi/hủy/skip/TODO. Dòng literal của selector:

```text
TEST_SELECT pass=205 fail=0 files=4 ms=39007
```

Bằng chứng: `selector-focused.command`, `selector-focused.log`, `selector-focused.exit`, `coverage-summary.log`. Không có failure hồi quy cần replay trên BASE: NEW=0, ENV-unresolved=0; BASE-red A1 là phép thử âm chủ đích. Không chạy thêm lệnh A2 trực tiếp để tạo lượt xanh lặp.

## A4: cú pháp, census và quyền sở hữu

```bash
timeout -k 5s 60s node --input-type=module --check < server/src/api/private_storage.js
timeout -k 5s 60s node --input-type=module --check < server/test/nx314d_storage_body.test.js
timeout -k 5s 60s node --input-type=module --check < tools/qa/pre_c2b_live.mjs
timeout -k 5s 60s node --input-type=module --check < tools/qa/pre_c2b_storage.mjs
timeout -k 5s 60s git diff --check "$BASE"
timeout -k 5s 60s node "$OUT/static-checks.mjs"
```

Các lệnh cú pháp exit 0; hai tệp công cụ được truyền qua stdin cho `--check`, không thực thi. Kiểm tra tĩnh/diff đạt: changed cộng untracked chỉ có `server/src/api/private_storage.js`, `server/test/nx314d_storage_body.test.js`, `docs/NX314d_REPORT.md`; không symlink hay thay đổi ngoài WRITE_SET. Nguồn S3, ba test cũ, hai công cụ parse-only, allowlist, KNOWLEDGE.md, protocol và route-census/gap fixture giữ nguyên byte. `static-checks.mjs` gọi đúng `scanBrandText`/`validateAllowlist` của `tools/ci_brand_grep.mjs` trên cả ba tệp thay đổi: 0 brand hit, không sửa allowlist.

REQUIRES/PROVIDES `export function privateStorage(config)` vẫn khớp; còn đúng một `AbortSignal.timeout(15000)`, redirect:error và không lời gọi r.json/text/arrayBuffer. Toàn bộ phần từ `runRequest` đến cuối module giống BASE, SHA-256 `398029822ce899ec1af1c7c6f8cca8cff4664079542e892d902f6783985462db`; các chữ ký, đường dẫn, kiểm ký và TTL do đó không đổi. Không thêm route/opcode/schema. Không có route-census runtime riêng trong danh sách consumer cho phép của việc này, nên chỉ đối chiếu byte nguồn/fixture và bề mặt API; không giả nhận kết quả quét route động hay cập nhật metadata dòng/gap lịch sử.

Census được lặp bằng `rg -n 'privateStorage|private_storage|Invalid private storage response' tests server/test tools`. Các hit cũ giữ nguyên cả nội dung và số dòng; hit mới chỉ thuộc test NX314d. Công cụ phân loại bằng chứng ban đầu so thứ tự đầu ra rg nên thất bại khi thứ tự giữa tệp đổi; đã lưu attempt1 và sửa so sánh bằng cách sắp thứ tự **nguyên dòng**, không bỏ assertion hay metadata. Kết quả so lại exit 0.

| Census | SHA-256 |
| --- | --- |
| BASE thô | `f17b36d21f8cbf3ba3e04e472e0c7a1c95623cd144bdf2140a65f33a787714ee` |
| Final thô, gồm test mới | `c8300027138ecdc6f6cc28b46485b3f82e05e74fb60596f1808bb38677d0fcf8` |
| BASE đã sắp thứ tự và final chỉ phần cũ | cùng `729a27456360010eb82ec7c63b167b1d01fb333a6a62162cd2c2a18d965d0e3f` |

Các kiểm tra commit/sạch cây được lưu trong `final-identity.log`, `final-status.log` và `self_review.md`. Lượt kiểm ban đầu ở `accept-check.log/json` dùng `--no-tests` để giữ phạm vi TASK; exit 0 đó chỉ là kiểm tĩnh và không hoàn thành yêu cầu nghiệm thu mặc định của primer. Báo cáo GO ban đầu vì vậy đã được rút lại. Bản báo cáo cũ và tự kiểm cũ được giữ dưới tiền tố `pre-accept-`; bản báo cáo hiện tại và bản ngoài Git giống hệt, không commit evidence.

## Nghiệm thu mặc định và quyết định NO-GO

Sau khi agent kết thúc lượt đầu, hộp chạy `node /work/attach/primer/accept_check.mjs` cho NX314d. Bản nguyên văn `/work/evidence/accept/round1.txt` được sao y thành `accept-round1.txt` trong OUT. Kết quả:

```text
ACCEPT_SUMMARY ok=0 status=GO fails=tests_timeout
ACCEPT_FAIL tests_timeout: test_select --run quá 2070s (đã giết cả nhóm tiến trình test)
```

JSON của hộp ghi `tests.exit/pass/fail/files=null`, `ms=2070003`, `full=false`; exit tiến trình accept_check không có trong bản log được cung cấp nên không suy đoán. Selector chọn 275/2021 tệp và đã bắt đầu các nhóm root+net, v2, pages+wave7+mapdata và other trước khi bị dừng. Không có dòng tổng TEST_SELECT hay assertion lỗi NX314d được xác định. Timeout này vẫn chưa được giải quyết; không phân loại nó là BASE-identical, không tuyên bố các tệp đã đạt chỉ từ các dòng xanh trong phần đuôi. `provides_unverifiable` là cảnh báo về câu văn trong spec, không phải lỗi; export dạng máy đã khớp.

Đối chiếu mã checker cho thấy trạng thái GO luôn gọi selector CLI mở rộng, không có tham số truyền đúng SEL. TASK A3 cấm chạy tập mở rộng và cho phép executor thật trên bốn tệp; không sửa selector/checker, legacy test, fixture, cấu trúc import hay nội dung để lách lựa chọn. Không có lỗi runtime cụ thể từ log để sửa có căn cứ. Vì gate mặc định chưa hoàn tất và không thể chứng nhận trung thực trong phạm vi này, báo cáo kết thúc NO-GO theo phương án người dùng cho phép khi nghiệm thu không sửa được.

Lệnh chạy lại nguyên checker sau khi commit báo cáo, có timeout ngoài theo yêu cầu chung:

```bash
timeout -k 5s 180s node /work/attach/primer/accept_check.mjs --tag NX314d
```

Đã chạy sau commit `6f34163` và thoát **0**; command, stdout/stderr và exit lưu riêng ở `accept-recheck.command/log/exit`:

```text
ACCEPT_SUMMARY ok=1 status=NO-GO fails=-
```

JSON ghi `tests=null`, `provides=null`: với NO-GO, checker xác nhận trạng thái báo cáo và không chạy hai phần đó. Exit 0 này không chứng nhận runtime hay thay thế lượt test mở rộng bị timeout. Sau commit báo cáo cuối, lệnh nguyên bản được kiểm lại trong `accept-final.command/log/exit`; HEAD và cây sạch được ghi ở `final-identity.log`/`final-status.log`. Bằng chứng A1/A2 và mọi oracle test được giữ nguyên, không chạy lặp A2 chỉ để có thêm lượt xanh.

Kiểm tra lại phạm vi/brand/hợp đồng/diff trong vòng sửa đều exit 0 (`repair-static-checks.log/exit`, `repair-diff-check.log/exit`, `repair-readonly.log`). Preview `selector-repair.json` exit 0, full=false; so sánh nguyên 275 đường dẫn và reason với `selector-final.json` giống hệt (`selector-repair-check.log/exit`, exit 0). Phân loại 271 exclusions cũ vẫn áp dụng, không thêm consumer hành vi trực tiếp. Mã chạy/test có SHA-256 như khi A2 đạt; không có thay đổi cần chạy lặp A2.

## Rủi ro và giới hạn

Provider trả danh sách hoặc metadata hợp lệ nhưng lớn hơn trần nay sẽ bị từ chối có chủ đích. Không xác minh với dịch vụ thật hay đo hiệu năng; bằng chứng chỉ là fixture offline/PGlite memory. Cancel chỉ là best effort và không chờ promise của provider bị treo; việc nhả reader và lỗi chung vẫn hoàn thành. Không đụng config/khóa thật, tài khoản, dữ liệu người chơi, package, migration, renderer hay thế giới. Các luật tuổi, chat tin cậy, 60 phút/ngày cho dưới 18 tuổi, cấm trao đổi người chơi và hợp đồng UI/gameplay nằm ngoài thay đổi.

Các commit cục bộ của NX314d đều có trailer `Co-Authored-By: gpt-6.1-sol <noreply@openai.com>`. Không push, deploy, merge/release hoặc gọi tác tử con. NO-GO không cho phép nhập runtime; điều phối tiếp tục giữ merge đến REL2_CUT và xử lý gate còn mở.

## NX314d (2026-11-17)

Phản hồi JSON của kho riêng tư phải được giới hạn theo byte UTF-8 thực nhận trước JSON.parse; Content-Length chỉ là chốt từ chối sớm và không thay việc đếm stream. Dùng TextDecoder streaming để không làm hỏng mã điểm bị chia chunk. Cùng signal 15 giây phải còn hiệu lực khi chờ read; một callback reject cho read hiện tại tránh tích lũy listener/promise theo số chunk. Khi lỗi, cancel best effort và nhả đúng reader mình sở hữu, không chờ cancel vô hạn và không đưa body/khóa/token/query/cause vào lỗi. Consumer live chỉ được parse nếu công việc yêu cầu kiểm offline; giữ preview selector và dùng executor trên đúng hợp test đã duyệt khi boot/scanner làm tập chọn phình ra.

Kiểm tĩnh bằng `accept_check --no-tests` không thay thế nghiệm thu mặc định. Khi checker mở rộng vượt hợp test đã được TASK cho phép, phải giữ nguyên log và khai NO-GO nếu chưa chứng nhận được gate; kết quả tập trung xanh không xóa timeout.

STATUS: NO-GO: accept_check mặc định timeout 2070 s ở tập 275 tệp; bộ tập trung đạt 205/205, gate mở rộng chưa hoàn tất.
