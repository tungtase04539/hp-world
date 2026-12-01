# NXTc / NX86 — sửa tiền điều kiện fixture khóa

Dispatch HEAD và BASE hộp: `9d48f63db438d288d2350b174aad2b57074a341a`.
Nguồn đối chiếu đầu vào: `befe55662fe198a2a87de5d15e347495db5896dc`.
Node `v24.21.0`; hộp CPU, không cần thiết bị đồ họa.
Bằng chứng nằm tại `/work/evidence/nxtc/`; `dispatch.json` được ghi trước khi sửa.
MANIFEST đạt 10/10, source pins đạt 23/23 (`manifest-check.json`, `source-pin-check.json`).
`upstream.json` giữ nguyên dấu `NOIBO_MERGED MIG2 7e040edaa4 21:56`; host còn đối chiếu admission theo quy trình của host.

Giả thuyết đầu vào là fixture âm chưa chiếm hết pool. Đo trực tiếp xác nhận:
consumer gốc chạy đủ 24 test, 21 đạt và ba lỗi `Missing expected rejection` ở cả mặc định và cấu hình ba slot:

- `a live GPU holder cannot be stolen just because mtime is old`;
- `dead GPU owner is recovered; forged inheritance cannot bypass a live owner`;
- `GPU lock cannot be reclaimed while a recorded child process is still alive`.

Cả ba contender nhận slot thứ hai, trong khi owner tại slot đầu vẫn tồn tại.
`base-diagnosis.json` giữ lệnh thật, exit 1/signal null, dữ liệu owner/inode/mtime,
slot thực nhận, thời gian sống và RSS lấy mẫu. Explicit ba slot sống 5.445 giây, đỉnh RSS cây lấy mẫu 221568 KiB;
mặc định sống 5.382 giây, exit 1/signal null. Bản gốc bỏ sót ba release handle và không khôi phục môi trường.
Đây là bằng chứng tiền điều kiện sai; dữ liệu này không chứng minh lỗi chiếm khóa của owner đang sống.
Log CI đính kèm chỉ là lịch sử; đỉnh bộ nhớ và toàn bộ vòng đời con của lịch sử vẫn chưa biết.

Trước khi sửa tệp hiện có, đã thêm regression gọi nguyên consumer và lưu `base-red.tap`, `base-red.exit` (1).
Regression trượt tại consumer thật với đúng ba tên trên; hai kiểm tra pool độc lập đạt.
Lần thử harness đầu bị marker nội bộ của test runner ngăn chạy consumer, được lưu riêng
ở `harness-attempt1.*` và không tính làm bằng chứng đỏ. Harness bỏ marker đó cho CLI con mới;
không thay kết quả hoặc hàm cấp khóa.

Bản sửa đặt `HPW_WORK`, `HPW_REPO`, `HPW_MAC_LOCK_ROOT` vào scratch trước import kit/env.
Root chung chuyển từ trong kit sang con trực tiếp có prefix riêng của thư mục tạm;
kiểm containment, ngoài cây repo và không phải liên kết trước khi xóa.
Bốn fixture khóa dùng một slot trước acquisition, giữ mọi release được fulfill qua `.then(keep)`,
dọn theo thứ tự ngược và khôi phục chính xác cả trạng thái biến chưa tồn tại qua `t.after`.
Assertion từ chối vẫn gọi `acquireGpu` thật với regex và timeout cũ.
Owner giả có child sống được xóa riêng sau assertion; không đọc marker server thật.

Hai ca mới trong consumer và các ca tương ứng trong regression kiểm pool một/ba slot:
slot trống được cấp riêng, pool đầy phải từ chối, inode/mtime/nội dung owner đang sống giữ nguyên.
Control dùng acquisition thật vào slot trống để chứng minh assertion âm có thể trượt,
giữ handle trước lỗi assertion rồi release trong `finally`.
Supervisor CPU dùng `/proc`, deadline tối đa 120 giây, subreaper và wait để dọn cả con tách nhóm.
Control lỗi/abort/deadline xác nhận dọn lease, repo và con do fixture sở hữu.

Consumer cuối đạt 26/26; regression mở rộng đạt 6/6, không skip/todo, exit 0/signal null.
`original-1.tap`, `original-final.tap`, `regression.tap` và các tệp `.exit` giữ lệnh nghiệm thu.
Batch 20 lượt hoàn tất trong 447.898 giây, exit 0 (`repeats.json`, `repeats.log`, `repeat-summary.json`):

| Tệp | Lượt đạt | Môi trường ngoài 1 / 3 | Case mỗi lượt | Khoảng thời gian | Đỉnh RSS cây lấy mẫu |
| --- | --- | --- | --- | --- | --- |
| Consumer gốc | 20/20 | 10 / 10 | 26 | 8.445–12.410 giây | 228148 KiB |
| Regression | 20/20 | 10 / 10 | 6 | 12.406–16.631 giây | 343824 KiB |

Từng lượt đều kiểm khôi phục môi trường, hàng xóm hợp lệ và pool đầy từ chối.
Mọi process đạt exit 0/signal null; không skip/todo, không con/lease/repo tạm/release handle còn lại.
Regression gọi thêm 20 consumer đủ 26 ca trong môi trường ngoài ba slot và 60 control lifecycle.
`repeats.json` giữ đủ stdout/stderr, lệnh, tên/count, mode/iteration, thời gian, các PID và cleanup;
consumer diagnostic dùng base64 có bản giải mã trong trường `consumers`.
Một batch harness ban đầu dừng sau hai cặp: consumer đạt hai lượt, hai process regression đều đạt 6/6,
nhưng parser diagnostic TAP lỗi escape nên bộ lặp báo FAIL. Giữ toàn bộ ở `repeats-attempt1.*`;
payload diagnostic hiện dùng base64, không bỏ hoặc thử lại riêng một lượt lỗi.

`assertion-inventory.json` so sánh BASE với tree sửa: giữ đủ 24 tên theo thứ tự,
74 assertion nghiệp vụ tương đương sau bỏ whitespace và wrapper giữ giá trị `.then(keep)`.
Assertion còn lại là containment cleanup được thay bằng các điều kiện chặt hơn cho root mới.
Consumer hiện có 80 lời gọi assert trực tiếp so với 75 ở BASE; hai test mới thêm cuối.
Giữ các ca: owner mtime cũ; token giả; parent không xóa lease con; child đang sống;
sibling loại trừ và descendant lồng; recovery owner chết; timeout dừng heartbeat con;
digest/path/report; branch conflict/worktree; lost ACK; retry transfer; không phát DONE sớm;
routing/parser, attachment, hook, translation, môi trường và selfcheck.

Lệnh nghiệm thu chạy từ repo, không pipe che exit; mỗi lệnh có tệp `.exit` cạnh log:

```sh
timeout -k 10s 120s node --test --test-concurrency=1 --test-reporter=tap tests/nx86_mackit_negative_fixture.test.mjs
timeout -k 10s 120s node --test --test-concurrency=1 --test-reporter=tap mac-kit/tests/mackit.test.mjs
timeout -k 10s 2400s node tests/fixtures/nx86/repeat.mjs --runs 20 --out /work/evidence/nxtc/repeats.json
timeout -k 10s 120s node /work/attach/primer/test_select.mjs --base 9d48f63db438d288d2350b174aad2b57074a341a --json
timeout -k 10s 1800s node /work/attach/primer/test_select.mjs --base 9d48f63db438d288d2350b174aad2b57074a341a --run
timeout -k 10s 60s node /work/attach/NXTc-in/audit.mjs 9d48f63db438d288d2350b174aad2b57074a341a
```

Selection đầu và sau khi thêm báo cáo đều `full=false`, cùng chọn 34/1275 tệp, không có tệp mới cần chạy thêm;
`selection-after-report.json` giữ đối chứng danh sách. Toàn bộ suite không chạy.
Lỗi E10 `E10 every pinned Git, host or box input declares its environment contract` báo
`tests/npc5/nk1b.test.mjs: host path` có cả ở BASE và tree sửa:
`e10-base.tap`/`.exit`/`.json` và `e10-current.tap`/`.exit`, mỗi lượt 2 pass/1 fail, exit 1.
Đối chứng BASE dùng đúng blob `tests/` và index Git dùng một lần ngoài repo, đã dọn.
J12b cũng trượt `two generator runs produce byte-identical checked-in outputs` trên BASE:
3 pass/1 fail, exit 1/signal null (`j12b-base.tap`, `selection-base-fixture.json`), cùng hash obstacle sinh khác bản committed.
G3a/G3c BASE đạt 2/4, hai lỗi current integration cùng `NX21_CRANE_LAYOUT: 390x844 host rectangles predictor clipped outside stage`
như tree cuối (`g3ac-base.tap`, `g3ac-base.exit`). NX21 kéo theo các control dương và proof matrix trượt;
đối chứng đủ tệp NX21 đạt 35/47, fail 12, exit 1/signal null, 146.121 giây
(`nx21-base.tap`, `nx21-base.exit`, `nx21-base-fixture.json`); root đối chứng đã dọn.
`inherited-source-check.json` xác nhận nguồn liên quan nguyên byte BASE.

| Tệp selector trượt | BASE pass / fail | Bằng chứng |
| --- | --- | --- |
| `tests/e10_hermetic_census.test.mjs` | 2 / 1 | `e10-base.tap`, `e10-current.tap` |
| `tests/j12b_spots.test.mjs` | 3 / 1 | `j12b-base.tap`, `test_select.log` |
| `tests/v2/g3a_isolation.test.mjs` | 1 / 1 | `g3ac-base.tap`, `test_select.log` |
| `tests/v2/g3c_isolation.test.mjs` | 1 / 1 | `g3ac-base.tap`, `test_select.log` |
| `tests/v2/nx21_port_isolation.test.mjs` | 35 / 12 | `nx21-base.tap`, `test_select.log` |

Trong NX21, các tên trượt là hai ca `G3a/G3c current port integration boundary: default graph, flag, inert imports and contracts`,
`NX21 ordinary G3a/G3c consumers need no historical revision`,
`NX21 mutations and positive controls execute through BOTH old consumers`,
`guarded-enabled-only-import / G3a` và `/ G3c`, `innocuous-props-implementation / G3a` và `/ G3c`,
`CRLF-text / G3a` và `/ G3c`, `NX21 source export has no Git, tags, ancestors or git executable`,
`NX21 writes its complete executable proof matrix`. Các negative control khác vẫn chạy; không bỏ ca.

Selector exit 1, dòng nguyên văn trong `test_select.log`:

```text
TEST_SELECT pass=421 fail=16 files=34 ms=892570 skip=20
```

Hai ca NX86 riêng và ba control lifecycle trong regression đều được selector gọi và đạt;
tổng regression được selector gọi đủ sáu ca. Hai mươi skip là của các tệp kế thừa trong selection,
không thuộc consumer/regression NX86 (cả hai luôn skip/todo 0).
Không sửa test, producer hoặc policy ngoài quyền sở hữu. Cần chủ sở hữu E10/J12b/NX21 xử lý lỗi
và chạy lại selection xanh để đạt GO; `inherited-proposal.md` ngoài Git giữ đề xuất chính xác.

REQUIRES gồm ba export scanner, category allowlist, hai anchor consumer,
export/slot expression của bộ cấp khóa và default ba slot. Audit đạt cả chín trên BASE,
Provides dòng STATUS trên tree sửa, WRITE_SET và đủ mười tệp thay đổi/chưa tracked (`audit.json`).
Scan bằng `scanBrandText` cùng `validateAllowlist`, và `brandHits` cho văn bản, có 0 hit/lexer error.
Lần quét prose đầu bắt tên kỹ thuật của slot; báo cáo dùng số thứ tự slot, chi tiết tên thật giữ trong evidence.
Không sửa scanner/allowlist. Phạm vi chỉ consumer, regression, fixture dưới `tests/fixtures/nx86/`, báo cáo này.
Không sửa producer; không dùng SSH, kit thật hoặc bundle kết quả thật.
`diff-check.txt`, `diff-stat.txt`, `changed.txt`, `status.txt` giữ kiểm tra Git/allowlist, mỗi lệnh exit 0.
Chỉ một tệp có sẵn được sửa, chín tệp được thêm đúng WRITE_SET; không có đường dẫn ngoài quyền sở hữu.
`self_review.md` ngoài Git đối chiếu từng yêu cầu nghiệm thu; `accept-check.json` giữ kiểm tra bàn giao.

Bài học có thể nối vào sổ kiến thức: assertion loại trừ một holder cần pool một slot,
còn assertion pool đầy cần giữ mọi slot; slot trống riêng là ca hợp lệ cần giữ.
Root marker được chốt lúc import phải được cô lập trước import đầu; slot count được đọc lại không thay điều đó.
Giữ release handle ngay khi promise fulfill để assertion thất bại vẫn dọn được.
CLI test lồng phải bỏ marker runner thừa kế; diagnostic TAP có escape nên payload máy đọc cần encoding rõ.
RSS lấy mẫu không phải đỉnh chính xác, có thể đếm lặp trang chia sẻ và bỏ sót con sống ngắn;
vòng đời chỉ là khoảng quan sát. Kết quả này chứng minh protocol filesystem/RPC trên CPU.
Supervisor đo dùng Python3/Linux; bằng chứng thực thi regression/repeat trong báo cáo thuộc môi trường hộp này.

STATUS: PARTIAL: 16 lỗi kế thừa trong 5 tệp của selection ngoài WRITE_SET; cần chủ sở hữu xử lý để selection xanh
