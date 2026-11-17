# NX314a — Chặn endpoint push mơ hồ trước khi lưu

Ngày: 2026-11-17. Nhánh hộp riêng: `nx314a`. Bằng chứng ngoài Git: `/work/evidence/NX314a/`.

- BASE của lượt, ghim trước mọi chỉnh sửa: `306746369d335c06b27e0a3d138456194cd88f69`.
- Final mã thực thi và test đã qua bộ focused: `e3b47eb115b3ac6e59ac1a76658b3ab0cafa9a0e`. Nghiệm thu mặc định còn lỗi timeout, nêu riêng bên dưới. Các commit báo cáo chỉ bổ sung tài liệu; HEAD bàn giao cuối được ghi riêng trong `final-head.sha` và `self_review.md`, tránh tự tham chiếu hash của commit chứa báo cáo.
- BASE là snapshot dispatch tại hộp, không thay bằng hash noibo tham chiếu trong đề. Mọi diff và preview dùng BASE ghim trên.
- Đã đọc primer trước mọi thao tác khác, rồi CLAUDE.md và các mục KNOWLEDGE về push/transaction/census. KNOWLEDGE và các tệp chỉ dẫn giữ nguyên.
- NX196: đề điều phối cung cấp `final_gate.log:13866 NOIBO_MERGED NX196 eec0c7e31 19:04`; khớp REQUIRES_LOG. Hộp không có bản log máy chủ độc lập. Các anchor `register(app)`, `subscription_owned`, `permits refresh at cap` đều tồn tại và hồi quy NX196 đã chạy thành công.

## Lỗi và cách sửa

BASE lấy hostname từ URL đã phân tích và chỉ kiểm tiền tố HTTPS. Vì thế endpoint có credentials, userinfo rỗng, fragment, cổng khác mặc định hoặc ký tự bị parser sửa/bỏ vẫn có thể vào DB. Primary BASE-red gọi đúng `subscribe('a', {endpoint:'https://user:pass@fcm.googleapis.com/fcm/send/test', keys:{p256dh:'a'.repeat(80),auth:'b'.repeat(22)}})` qua service thật: resolve `{enabled:true}`, 5 lời gọi DB, 1 insert.

`subscribe` hiện lấy một chuỗi endpoint, kiểm kiểu primitive và giới hạn 2048 code unit trước parser; chặn ký tự điều khiển C0/C1, DEL, whitespace ECMAScript, backslash và dấu fragment thô ở mọi vị trí. Sau đó phân tích toàn bộ URL đúng một lần, kiểm HTTPS, authority khác rỗng, không có raw `@` trong authority, username/password rỗng, cổng mặc định và allowlist nhà cung cấp hiện có. Mọi input sai trả `httpError(400,'bad_subscription')` trước `db.tx`.

Cổng `:443` được chấp nhận vì parser coi là mặc định. Dấu `@` trong path/query và chuỗi percent-encoded vẫn hợp lệ. Endpoint gốc được dùng nguyên vẹn làm khóa lookup/insert: không trim, không ghi `url.href`, không đổi case, dot segment, thứ tự query hay cách viết percent encoding.

Allowlist provider và biểu thức kiểm key giữ nguyên. Transaction vẫn khóa tài khoản active, bảo vệ ownership, giới hạn năm endpoint, cho renewal ở cap và bật lại subscription. Unsubscribe, send, VAPID, các route, auth, actor gate và body limit không đổi. Không thêm provider, route, opcode, migration, content key hay entitlement.

## Bằng chứng đỏ/xanh và lệnh đã chạy

Môi trường: Linux x64; Node `v24.21.0`; npm `11.19.0`; dependency cài sẵn chỉ đọc: `web-push 3.6.7`, `@electric-sql/pglite 0.5.10`, `pg 8.23.1`, `ws 8.22.0`. Không cài gói. Thăm dò version ban đầu qua package exports bị chặn; đọc manifest trực tiếp và import module thật thành công (`deps_ok.log`, `deps_ok_verified.log`). Lỗi metadata này không được tính là BASE-red.

Các script shell bằng chứng dùng bash và `set -o pipefail`; mọi lệnh dài có `timeout -k 5s`. Các lệnh chạy từ `/work/repo` trừ khi ghi rõ.

| Kiểm tra | Lệnh / bằng chứng | Exit và kết quả |
|---|---|---|
| A1 BASE-red trên production chưa sửa | `timeout -k 5s 180s node --test --test-concurrency=1 server/test/nx314a_push_endpoint.test.js`; `base-red.command`, `base-red.log`, `base-red.exit` | 1; 164 test, 45 đạt, 119 lỗi; primary là lỗi assertion hành vi, không phải import/setup/timeout |
| A1 cùng test sau sửa | Cùng lệnh; `green.command`, `green.log`, `green.exit` | 0; 164 đạt, 0 lỗi, 0 skip/TODO; primary 400/bad_subscription, DB calls=0, insert=0 |
| A2 qua executor A3 đúng union | `bash /work/evidence/NX314a/run-focused.sh`; mã executor nguyên văn ở dưới; `focused.log`, `focused.exit` | 0; 190 đạt, 0 lỗi, 0 skip/TODO, đúng 5 tệp |
| Consumer HTTP trực tiếp bổ sung | `bash /work/evidence/NX314a/run-additional-http.sh`; `additional-http.log`, `additional-http.exit` | 0; 1 đạt, 0 lỗi/skip/TODO; real subscribe=1, unsubscribe=1 |
| Preview A3 | `timeout -k 5s 180s node /work/attach/primer/test_select.mjs --base "$BASE" --json --no-cache > "$OUT/selector-base.json"`; stderr/exit lưu riêng | 0; full=false, 264/2021 tệp |
| Syntax hai tệp JS thay đổi | Với mỗi tệp: `timeout -k 5s 60s node --input-type=module --check < file`; `syntax.log`, `syntax.exit` | 0 cho cả hai |
| Shell consumer chỉ parse | `timeout -k 5s 60s bash -n tools/qa/d11.sh`; `d11-parse.log`, `d11-parse.exit` | 0; không thực thi script |
| Provider/key/transaction/routes | `timeout -k 5s 60s node "$OUT/check-invariants.mjs"`; `invariants.log`, `invariants.exit` | 0; các phần ngoài validation giữ nguyên byte, trừ tham số dùng endpoint đã kiểm tra |
| Census hậu kiểm | `timeout -k 5s 60s node "$OUT/summarize-census.mjs"`; `census-summary.json`, `census-summary.exit` | 0; cùng ba route, methods, auth và hai flag mode |
| Brand trên đúng tệp thay đổi | `timeout -k 5s 60s node "$OUT/scan-brands.mjs" server/src/api/platform_push.js server/test/nx314a_push_endpoint.test.js docs/NX314a_REPORT.md`; `brand-final.json`, `brand-final.exit` | 0; scanBrandText, validateAllowlist dùng policy hiện có, không sửa allowlist |
| Byte test và tệp chỉ đọc | `sha256sum -c "$OUT/test-base-red.sha256"`; `sha256sum -c "$OUT/read-only-base.sha256"`; `sha256sum -c "$OUT/brand-policy.sha256"` | 0; `read-only-final.log` |
| Diff/scope/contracts cuối | `git diff --check "$BASE"`; `timeout -k 5s 60s node "$OUT/check-scope.mjs"` | 0; `diff-final-check.log`, `ownership.json`; đúng WRITE_SET |

Nội dung test cuối được chốt trước production edit và đối chiếu bằng `test-base-red.sha256`. Có một lần mở rộng thêm C1 controls và hai ca key trước khi sửa production; bản đó đã chạy BASE-red lại. Bản test đỏ cuối và xanh có cùng byte. Không sửa test/fixture cũ, không bỏ qua hoặc làm yếu oracle. Bộ focused A2 không có failure sau sửa, nên riêng bộ đó không cần replay lỗi trên BASE; không chạy lặp bộ A2 bằng lệnh trực tiếp. Lỗi của lượt nghiệm thu mở rộng chưa được phân loại, xem mục hậu kiểm. Scan báo cáo lần đầu gặp lỗi lexer do cách viết glob trong Markdown; đã đổi lời văn báo cáo, giữ nguyên scanner và source/test (`brand-report-initial.stderr`).

## A3 — selector và fallback có giới hạn

Preview thật nằm ở `selector-base.json`, stderr ở `selector-preview.stderr`. Vì preview không đúng SEL, lượt tác tử dùng executor focused được A3 cho phép và không gọi CLI `--run` mở rộng. Sau khi lượt trước dừng, hộp tự chạy expansion trong nghiệm thu mặc định; kết quả timeout được giữ ở mục hậu kiểm. Không chủ động chạy FULL, image/browser/live/release consumers. `selector-classified.json` giữ toàn bộ lựa chọn/lý do; `selector-excluded.json` giữ từng tệp ngoài union và lý do loại: 165 shared boot, 93 scanner/source reference, 1 consumer HTTP trực tiếp. Năm tệp focused chạy qua executor thật.

Grep dispatch phát hiện thêm `server/test/platform_http.test.js:43-47`: đây là consumer trực tiếp, được chạy riêng bằng Node test trên tệp nguyên byte. Preload ngoài repo `platform-http-offline.mjs` chỉ cung cấp giá trị tổng hợp cho public-key boundary, đồng thời cấm generate/set VAPID và push transport thật; subscribe/unsubscribe đăng ký từ module production vẫn chạy cùng DB memory và HTTP loopback. Đây là bằng chứng tương thích subscribe/unsubscribe; không dùng nó để chứng nhận hành vi public-key. Các hồi quy A2 không dùng preload này. Không đọc/generate VAPID thật hoặc gửi push trong consumer bổ sung; fixture NX314a không gọi publicKey/send.

Executor bắt buộc đã chạy nguyên văn, trong `timeout -k 5s 1800s`; `run-focused.sh` đặt OUT, TMPDIR và thư mục census thuộc lượt, tránh dữ liệu tạm trong fixture:

```bash
SEL="server/test/c2b_push.test.js,server/test/platform_erase.test.js,server/test/nx196_platform_gate.test.js,server/test/nx102_route_census.test.js,server/test/nx314a_push_endpoint.test.js"
timeout -k 5s 1800s node --input-type=module - "$SEL" <<'NODE'
import fs from 'node:fs';
import {runTests} from '/work/attach/primer/test_select.mjs';
const files=process.argv[2].split(',');
if(new Set(files).size!==files.length||files.some(p=>!/^server\/test\/[a-z0-9_]+\.test\.js$/.test(p)||!fs.existsSync(p)))throw Error('invalid focused test union');
process.exitCode=runTests(process.cwd(),files,{concurrency:1,testTimeout:240000});
NODE
```

Dòng kết quả nguyên văn, không tái tạo số đếm:

```text
TEST_SELECT pass=190 fail=0 files=5 ms=367954
```

## Ánh xạ TASK sang assertion có tên

Danh sách đủ 164 tên test và phân nhóm nằm trong `named-coverage.json`; kết quả từng tên nằm trong `green.log` và `focused.log`.

| TASK | Named assertions và biên được kiểm |
|---|---|
| 1 | `T1/T3 accepts ... preserves endpoint/key identity`: bốn provider, subdomain/nested subdomain, `:443`, percent encoding, raw `@` ở path/query, case/dot segment và 2048 code unit ASCII/astral. `T1 parses the complete valid endpoint exactly once before db.tx` kiểm toàn bộ đối số URL và thứ tự trước transaction. |
| 1, 3 — âm | 129 test `T1/T3 rejects ... with zero DB calls`: credentials/encoded credentials, userinfo rỗng/kèm colon/lặp `@`, cổng 444/80/0, fragment và bare `#`, ba vị trí backslash, toàn bộ C0/C1/DEL và whitespace ECMAScript, space đầu/cuối, TAB authority, CR/LF/Unicode whitespace query; HTTP/invalid/relative/empty URL; host lookalike và parent ngoài allowlist; 2049 code unit ASCII/astral; undefined/null/number/boolean/bigint/symbol/array/boxed string/URL/coercible và uncoercible object. Mỗi ca kiểm lỗi 400, code/message, không tx/read/write. Kiểu không phải string và overflow còn kiểm parser chưa được gọi. |
| 2 | 14 test `T2 retains key validation ... before DB` và hai test `T2 retains key boundary lengths 40/16`, `150/100`; `T2/T3 renewal at cap, ownership, unsubscribe and active-account lock remain intact`; `T2 route definitions, auth/actor gate forwarding and response vocabulary remain intact`. Hồi quy c2b_push, platform_erase, NX196 và census được chạy nguyên byte. |
| 3 — DB thật | `T3 PGlite memory roundtrip preserves raw endpoint identity and renewal/unsubscribe`: migrate DB memory, ghi/đọc chính xác endpoint có case/port/dot segment/query opaque, renewal bật lại với key mới không nhân bản row, unsubscribe xóa đúng row; đóng DB trong finally. |
| 3 — actor | Test route chuyển tiếp lỗi unauthorized/banned/playtime_over trước mọi DB call; giữ gate:false riêng cho unsubscribe. NX196 còn kiểm actor thật qua HTTP cho active adult, timed/status ban, minor hết giờ, deleted/missing và side effect. |
| 4 | `T4 primary credentials reject bad_subscription before any DB call or insert`: đúng account a, endpoint và key của đề; BASE resolve và insert, candidate từ chối với 0 DB call/insert. Import module thật, không gọi publicKey/send, không có fallback import khiến test đạt giả. |

## Census, consumer và ownership

NX102 production: inventory 344 hàng theo flag mode, 275 positive control, 1650 probe, coverageErrors=0, newGaps=0, resolvedGaps=0, currentGaps=111 theo ratchet hiện có. Các số này không có nghĩa toàn bộ gap lịch sử đã được sửa.

NX196 nguyên văn từ log:

```text
NX196_CENSUS {"baseline":50,"resolved":28,"intentional":22,"open":22,"newGaps":0,"coverageErrors":0}
```

Ba route push vẫn là GET key/public, POST subscribe/player-authenticated và POST unsubscribe/player-authenticated, cùng bodyLimit 4096 cho POST. So với fixture lịch sử có đúng sáu hàng off/on, cùng method/template/classification. 24 probe push giữ limiter `platformIp` và `platformWrite`; subscribe giữ actor gate, unsubscribe giữ gate:false. Không sửa metadata số dòng dù production dịch dòng. `census-summary.json`, `census/test-production-census.json` và `nx196-final-census.json` giữ số đo thô.

`consumer-census-base.txt` và `consumer-census-final.txt` lưu grep có phạm vi tests/server-test/tools. Phân loại Read-only: c2b_push, platform_erase, nx196_platform_gate, nx102_route_census là hồi quy runtime; platform_http là consumer bổ sung nêu trên; bốn JSON nx102 là dữ liệu/history chạy qua census; d11.sh chỉ kiểm cú pháp. Hit mới trong test NX314a là tệp thuộc WRITE_SET. Không có consumer hành vi trực tiếp mới nào chưa xử lý.

`read-only-base.sha256` và `read-only-final.log` chứng minh bốn test cũ, bốn JSON nx102, d11.sh và brand scanner giữ nguyên byte; `brand-policy.sha256` chứng minh policy/allowlist không đổi. `implementation-files.sha256`, `production.diff`, `final.diff`, `final-stat.txt`, `ownership.json` giữ bằng chứng source và phạm vi cuối. REQUIRES/PROVIDES `export async function register(app)` giữ nguyên; `subscription_owned` và anchor refresh tại cap vẫn có. Không sửa cây tests, runtime khác, dependency, assets, migration, cấu hình Git hoặc checkout tích hợp.

## Giới hạn và bàn giao

Đây là validation lúc đăng ký; các row xấu có sẵn không bị migrate hoặc xóa. PGlite memory chứng minh roundtrip, không chứng nhận khóa đồng thời PostgreSQL; câu khóa active FOR UPDATE hiện có được giữ nguyên. Không kiểm push delivery thật, không truy vấn DNS/provider, không truy cập account/DB/service/secret thật, không dùng browser/GPU hoặc đánh giá hiệu năng.

Các tài nguyên DB/server/timer/temp của fixture được thu dọn trong finally; dữ liệu census nằm ngoài fixture và bằng chứng không chứa VAPID key. Không có thay đổi cần thiết ngoài WRITE_SET. Không push, merge, deploy hay release; orchestrator tiếp tục HOLD_MERGE đến sau REL2_CUT.

Kiểm cấu trúc trước đó dùng `timeout -k 5s 180s node /work/attach/primer/accept_check.mjs --tag NX314a --spec /in/task.md --base "$BASE" --no-tests --out "$OUT/accept-check.json"`, exit 0. Kết quả này chỉ kiểm cấu trúc, không chứng nhận lệnh nghiệm thu mặc định. Bằng chứng runtime focused là executor thật trên đúng SEL đã ghi ở trên. Báo cáo trong repo và OUT giống byte; kiểm cuối và từng mục TASK/A1–A5 nằm ở `self_review.md`.

## Hậu kiểm nghiệm thu và đính chính trạng thái

Sau lượt trước, hộp chạy `node /work/attach/primer/accept_check.mjs --tag NX314a`. Kết quả trả về là `ACCEPT_SUMMARY ok=0 status=GO fails=tests_timeout`. Selector dùng đúng BASE ghim, nhưng chọn 265/2021 tệp, full=false; preview 264 tệp trước đó chưa gồm tác động scanner từ báo cáo. Test runner bị dừng sau 2.070.017 ms. Child exit, tổng pass/fail/files và phân loại NEW/BASE đều null; log nhận lại không ghi exit riêng của wrapper. Không có dòng tổng kết TEST_SELECT của lượt mở rộng để trích dẫn.

Log gốc ở `/work/evidence/accept/round1.txt`, bản sao nguyên byte ở `accept-round1.txt`; cả hai có SHA256 `d94720c92cd11d587b9aa7a674554115cf3263f229f30e96610fd396b0ff58a1`. Đuôi log có assertion `1 !== 0` tại `tests/tools/publish_bundle.test.mjs:368`; lỗi này chưa có replay BASE trong bằng chứng nhận lại, nên giữ là chưa phân loại, không kết luận BASE-identical và không sửa test đó. Cảnh báo provides_unverifiable không phải nguyên nhân trượt; contract thật đã kiểm trong scope/invariants và test.

Kết luận GO cũ chưa phản ánh lỗi nghiệm thu mặc định. Bộ focused 190/190 và test mới 164/164 vẫn là các bằng chứng hợp lệ, nhưng không thay thế kết quả còn thiếu của lượt mở rộng. A3 cấm chạy expansion hàng trăm tệp và chỉ cho executor trên đúng SEL; WRITE_SET không cho sửa selector, validator hoặc test legacy. Không có cách sửa lỗi timeout này trong phạm vi được giao mà vẫn giữ các ràng buộc đó. Vì vậy dùng phương án NO-GO được yêu cầu trong phản hồi nghiệm thu, giữ nguyên mã/test đã kiểm và không nhận sẵn sàng merge.

Lệnh chạy lại sau commit là `timeout -k 5s 180s node /work/attach/primer/accept_check.mjs --tag NX314a`, không dùng --no-tests, base khác hoặc runner thay thế. Lệnh thoát 0, trả nguyên văn `ACCEPT_SUMMARY ok=1 status=NO-GO fails=-`, tests=null; log và exit ở `accept-round2.log` / `accept-round2.exit`. Với báo cáo NO-GO, validator chấp nhận trạng thái khai báo; kết quả đó không phải chứng nhận bộ test mở rộng đã đạt. Lệnh mặc định được chạy lại sau commit ghi kết quả này, lưu riêng ở `accept-final.log` / `accept-final.exit`.

Lượt sửa nghiệm thu chỉ thay báo cáo. `run-post-fix-checks.sh` thoát 0: hash mã/test, test đỏ/xanh, fixture chỉ đọc, policy brand và số đo census đều khớp; invariants, brand ba tệp, phạm vi WRITE_SET và diff check đạt. Không chạy lặp bộ focused đã đạt. Bản GO và self-review cũ được giữ ở `before-accept-fix/` để không xóa lịch sử kết luận sai.

## NX314a (2026-11-17)

Bài học sẵn để nối vào KNOWLEDGE: kiểm kiểu primitive và độ dài endpoint trước URL parser; kiểm cú pháp thô vì parser có thể bỏ controls/whitespace, chuyển backslash và làm mất dấu userinfo/fragment rỗng. Dùng object URL đã parse đúng một lần để kiểm protocol/host/credentials/port, nhưng lưu chuỗi gốc làm identity. Cổng HTTPS mặc định có thể serialize thành rỗng; bare # và raw @ authority phải kiểm trực tiếp trên input. Mỗi ca từ chối ở boundary cần chứng minh không có cả transaction/read/write, kèm đối chứng hợp lệ và DB roundtrip thật. Census fixture lịch sử giữ nguyên byte; tránh cập nhật metadata chỉ vì số dòng production thay đổi.

STATUS: NO-GO: nghiệm thu mặc định tests_timeout sau 2070017 ms; lượt mở rộng 265 tệp chưa có tổng kết hoặc phân loại lỗi BASE.
