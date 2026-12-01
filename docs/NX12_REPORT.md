# NX12 — kiểm purity theo lexical binding

Ngày 2026-11-08. BASE đã lưu trước mọi sửa đổi:
`c0c0900fb51e4a1dc431cc71775edf9cfe88ba9e` (commit gốc của hộp, snapshot noibo).
Final SHA của mã/test đã kiểm:
`025bac49602a4fbae5fee410ecdd72c8ee7cdbd4`.
Commit báo cáo kế tiếp chỉ thêm tài liệu; SHA giao cuối được lưu sau commit ở
`/work/evidence/nx12/final-sha.txt`. Không giả dựng lịch sử host bị flatten.

Đã thay regex purity trong `tests/v2/contracts.test.mjs` bằng
`checkPurity({entries,readSource})` từ `tools/v2/purity_check.mjs`. Biến cục bộ
`const window = rareOccurrenceWindow(e)` trong `rare_items.js:84` được giữ nguyên.
Mọi assertion nội dung, kinh tế và frozen exports ngoài phần purity giữ nguyên byte.

## Chính sách binding và dependency

- Dựng scope trước khi kiểm reference: parameters/defaults, hoisting `var`/function,
  lexical block/loop/switch/catch, class và function name, import, destructuring/rest.
  Không coi declaration, key không computed, label, comment hoặc chuỗi thường là
  reference. Shorthand, computed key và template expression vẫn được kiểm.
- Cho phép shadowing cục bộ của tên ambient. Theo alias/destructuring, khóa hằng
  và optional chain của ambient roots; khóa không xác định, alias ambient bị ghi
  lại hoặc thoát ra ngoài bị từ chối. Object cục bộ không bị đánh dấu chỉ vì tên key.
- Từ chối browser/network/storage roots, timers, `performance.now`, `Date.now`,
  `Math.random`, ambient `eval`/`Function`/`require`/`process` và ambient khác ngoài
  tập intrinsic xác định. Cho phép `Date.UTC`, `Date.parse`, `new Date(value)`;
  mọi `Date(...)` và constructor thiếu giá trị (kể cả spread chưa chứng minh có
  phần tử) đều bị từ chối. Cho phép các phép toán Math xác định. Không có danh sách
  ngoại lệ theo file/export hoặc tên helper dự án.
- Resolve static relative import/re-export trong `js/`, cache theo path chuẩn hóa
  và xử lý chu kỳ. Cho phép đích `.js`/`.mjs` tường minh hoặc extension/index duy
  nhất. Từ chối bare/URL/`node:`, dynamic import, đường dẫn ra ngoài `js/`, percent
  encoding/query/hash, target thiếu/mơ hồ, export thiếu/mơ hồ, lỗi đọc và parse.
  Không bỏ qua dependency lỗi.
- Mọi file v2 là entry; mọi thân hàm của entry được kiểm. Với module ngoài entry,
  luôn kiểm khởi tạo/eager effects, sau đó mở closure của export được tiêu thụ và
  binding local/imported liên quan. Đọc giá trị cũng là tiêu thụ. Deferred body và
  default parameter của helper legacy không được tiêu thụ không tự thành root.
- Theo phép ghi vào export được tiêu thụ, cả alias, callback/call, computed method,
  destructuring, re-export và namespace. Namespace có key tĩnh chọn export; key
  chưa xác định hoặc namespace thoát ra ngoài mở rộng bảo thủ toàn export. Tên
  export literal `"*"` được tách khỏi thao tác mở rộng namespace bằng Symbol.
- Kết quả `{ok,violations}` chứa file, line/column bắt đầu từ 1, rule, message và
  chain entry → module/export → binding. Không có IO khi import checker, không
  import/thực thi mã được kiểm, không eval hoặc gọi mạng. `readSource` đồng bộ do
  test cung cấp. Dùng `parse`/`walk` của `tools/gfx/patch_audit.mjs` nguyên trạng;
  dependency proposal `[]`, không cài thêm gói.

Đồ thị được tính lại trên BASE: **95 entry, 115 module, 338 cạnh**, gồm 20 module
ngoài v2. Candidate kiểm lại đủ 115 module và đạt. Đây là số quan sát trong bằng
chứng, không phải quota hoặc ngoại lệ. `life2.KITE_FIELDS` được tiêu thụ mà default
`Date.now` trong helper `life2Now` chưa được tiêu thụ không thành root. Đưa helper
vào import/re-export/call hoặc chuyển clock sang eager initializer đều bị bắt trong
fixture tự viết.

## Red, green và mutation

`NX12 base purity regression` khởi chạy contracts với
`--test-name-pattern=shared modules stay pure`, timeout 60 giây, xóa
`NODE_TEST_CONTEXT` và xác nhận có test thật chạy. Import checker mới chỉ nằm
trong callback của các test cần nó.

- BASE bất biến được materialize từ Git; chỉ overlay test NX12 mới và fixtures.
  Cùng test cuối thất bại exit **1**, vì child contracts exit **1** tại
  `js/shared/v2/collectibles/rare_items.js`, regex bắt nhầm `window` cục bộ.
  Không có lỗi thiếu import checker. `base-red.tap`, `base-red.exit.json`,
  `base-contract-purity.tap`, `base-overlay.json` lưu TAP, exit và hash overlay.
- Candidate: cùng named case đạt exit **0** (`candidate-green.tap` và exit JSON).
- Hai test được sở hữu, chạy bằng lệnh nghiệm thu bên dưới: **135 pass, 0 fail,
  0 skip, 0 TODO**. Có 50 snippet ambient/parse âm, kiểm đúng rule và file/position;
  thêm các ca dependency/closure, eager effects, cycles và export mutation.
- Mutation bỏ declaration `window` khỏi fixture dương bị từ chối tại line 3,
  column 10, rule `ambient-reference`. Mutation thay dependency dữ liệu an toàn
  bằng `document.title` cũng bị bắt ở dependency với chain từ entry.
  `diagnostics.json` lưu diagnostics thô của cả hai mutation, 50 snippet âm và
  đồ thị thật. Các fixture là nguồn tổng hợp tự viết; không chép mã dependency.
- Tự rà đã phát hiện và sửa cạnh mutation qua namespace; test red ban đầu được
  giữ ở `fourth-acceptance.tap`. Lỗi sentinel tên export literal cũng có red/green
  riêng ở `star-name-before.tap` / `star-name-after.tap`.

Lệnh đã chạy, exit **0**:

```sh
timeout 300s node --test --test-concurrency=1 tests/v2/nx12_purity.test.mjs tests/v2/contracts.test.mjs
```

`acceptance.log` và `acceptance.exit.json` ghi lệnh chính xác. Lượt cùng tập test
có `--test-reporter=tap` lưu ở `final-acceptance.tap` và exit JSON, cũng 135/135.
Test import checker pre-load parser hiện hữu, sau đó chặn source IO/eval/network
và kiểm rằng chuỗi nguồn có `throw` không bị thực thi.

## Selector và lỗi kế thừa

Đã preview selector bằng `--json` trước `--run`; kế hoạch chọn **27/1201** file,
`full=false`. Không chạy full suite. Kết quả giao cuối, exit **1** do lỗi kế thừa:
`TEST_SELECT pass=354 fail=1 files=27 ms=322662 skip=14`.
Kế hoạch và log: `selector-delivery-preview.json`,
`selector-delivery-preview.stderr`, `selector-delivery-run.log` và exit JSON.
Các preview/log trước đó cũng được giữ trong evidence.

```sh
timeout 1200s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run
```

Lỗi duy nhất của lượt giao cuối: `tests/e10_hermetic_census.test.mjs`, case
`E10 every pinned Git, host or box input declares its environment contract`.
Đã chạy lại file test nguyên bản trên worktree BASE bất biến: **2 pass, 1 fail**,
exit **1**, đúng cùng 12 chẩn đoán ungated inputs. Chi tiết trong `base-e10.tap`,
`base-e10.exit.json`, `e10-baseline-comparison.json`. Không sửa test ngoài phạm vi.
Các skip của selector thuộc test kế thừa về input/pin hoặc môi trường chưa có;
test NX12 và contracts không có skip.

## Hợp đồng, phạm vi và tự rà

REQUIRES được assert trên saved BASE trước sửa; `requires-base.json` lưu source
match và vị trí:

| BASE path | Regex/anchor | Kết quả |
| --- | --- | --- |
| `tools/gfx/patch_audit.mjs:10` | `export const parse=\(source\)=>parser\.parse\(source,` | PASS |
| `tools/gfx/patch_audit.mjs:11` | `export function walk\(node,fn,parent=null\)` | PASS |
| `tests/v2/contracts.test.mjs:36` | `shared modules stay pure, frozen exports and no live imports` | PASS |
| `js/shared/v2/collectibles/rare_items.js:84` | `const window = rareOccurrenceWindow\(e\)` | PASS |

Provides `tools/v2/purity_check.mjs :: export function checkPurity\(` khớp nguồn.
API được thực thi bởi `NX12 local binding mutation exposes ambient window` và
các test graph/diagnostic; kết quả PASS trong `final-acceptance.tap`.
`provides.json` lưu assertion nguồn và liên kết behavior. Không thêm version constant.

Phạm vi đúng 11 file: checker mới, test NX12, 7 fixture dưới
`tests/v2/fixtures/nx12/`, phần purity/imports của contracts và báo cáo này.
Không sửa parser NX14, runtime `js/**`, content, harness, loader, package, assets,
pins, CI hoặc W orchestration. Scope check gồm diff so BASE, staged, unstaged,
untracked và kiểu file thường; không chỉ xem stat. `scope.json` cũng assert nguyên
byte assertions contracts ngoài purity và nguyên byte parser. `diff-check` / stat
so BASE được chạy với timeout 30 giây và lưu trong evidence.

`timeout 120s node tools/ci_brand_grep.mjs --json` exit **1** vì **hai hit kế thừa**
tại `js/gfx/lod/horizon_data.js:1556` và `js/gfx/profile.js:4`; cả hai file nguyên
byte so BASE. Scan từng file thay đổi bằng `brandHits` đòi **0 hit mới so BASE**.
`brand-global.json`, `brand-global.exit.json` và `brand-changed.json` lưu đối chứng.
Không đưa tên thương hiệu của hit kế thừa vào nguồn mới.

Tự rà nghiệm thu 1–4, lệnh/exit/evidence, scope và brand được ghi ở
`/work/evidence/nx12/self_review.md`. Diag/screenshots không áp dụng vì không đổi
world/render; không chạy browser. Không tải mạng, cài dependency, push/deploy,
gọi model khác hoặc dùng sub-agent.

Sau commit báo cáo, chạy `accept_check.mjs --tag NX12` theo primer với bản task
đã lưu nguyên văn ở `task-spec.md`; kết quả được lưu ở `accept-check.log` và
`accept-check.json`. Lệnh bị giới hạn 1200 giây cho phần test, không dùng
`--no-tests`. Bằng chứng tự rà được cập nhật thêm kết quả này trước khi giao.

## Giới hạn còn lại

Đây là gate phân tích nguồn bảo thủ, không phải chứng minh tổng quát mọi hành vi
JavaScript. Call/getter/iterator, alias có thể bị ghi và namespace chưa rõ được mở
rộng bảo thủ; chương trình thuần phức tạp có thể cần thêm khả năng phân tích kèm
fixture, không thêm ngoại lệ theo file. Cú pháp/dependency chưa hỗ trợ trả violation.
Caller cung cấp snapshot nguồn đồng bộ trong repository; checker không tự đọc FS.
Full suite còn thuộc CI noibo; lỗi E10 và brand kế thừa được giữ nguyên và khai rõ.

## NX12 (2026-11-08)

Ghi chú append-ready cho integrator thêm **chỉ tại EOF** của `KNOWLEDGE.md`:

- Purity shared v2 dùng `tools/v2/purity_check.mjs` với API đồng bộ
  `checkPurity({entries,readSource})`. Gate resolve lexical binding thay regex;
  giữ biến cục bộ `window`, cho phép Date xác định, chặn ambient clock/random/IO,
  alias thoát hoặc không xác định. Parser `tools/gfx/patch_audit.mjs` chỉ đọc.
- Mọi file shared v2 là root; dependency repo ngoài v2 đóng góp eager effects rồi
  export/binding được tiêu thụ và các phép ghi liên quan. Namespace không rõ mở
  rộng bảo thủ, chu kỳ/import/re-export có cache. Không whitelist module/export.
- BASE hộp có 95 entry → 115 module; số này chỉ là quan sát. Test NX12 + contracts
  đạt 135/135, không skip/TODO; regression đỏ trên BASE do local `window`, cả hai
  mutation bị bắt. Xem `docs/NX12_REPORT.md` và `/work/evidence/nx12/` để biết lệnh,
  lỗi môi trường kế thừa, selector, scope và tự rà. Hộp không sửa KNOWLEDGE.md.

STATUS: GO
