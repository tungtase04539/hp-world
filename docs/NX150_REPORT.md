# NX150 / NYEd — Việc giúp sửa xe và tương tác trực tiếp

Ngày kiểm chứng: 12/11/2026 (Mac Studio arm64). Nhánh `mac/NYEd`.
BASE cố định: `888b95ac119b2e17bd2dddbadded9a2f1035e952`; HEAD ban đầu bằng BASE. Không dùng ref noibo cũ. SHA triển khai: `826b01124bd2a2935a21fad7be87789500ade625` (các commit source: `9ede5273`, `072f51a5`, `826b0112`).

Đầu vào NYEd-in.tar đã khớp tệp .sha256. Đã liệt kê, từ chối link/traversal và giải nén ngoài repo trong hạn 60 giây; SHA256SUMS đạt 13/13. Không giải nén evidence.tar.gz. Primer gắn ngoài và bản trong gói cùng SHA-256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`.

## Thay đổi

Chỉ ba tệp production: `js/v2/solo/street_help.js`, `js/v2/street_help_ui.js`, `js/v2/world.js`. Producer đồng bộ dùng đúng store/account/current của NPC; UI đối chiếu ví, I1, mode và lease qua mọi điểm chờ và callback lấy ngữ cảnh. Không có store/account dự phòng, ví mới, tiền, XP hoặc điểm quan hệ.

Start giữ một helpId/task/seed cho mỗi occurrence. Submit dùng task đã giữ, thời gian từ world clock và bộ chấm NYEa. Fact, chỉ mục và biên nhận yêu cầu ghi trong cùng transaction G20; lỗi callback rollback. Hash task/proof dùng SHA-256 đồng bộ NYEa; submit kiểm tra seed đã giữ vẫn trùng seed trong task. Retry cùng yêu cầu và UUID mới có cùng proof trả fact gốc; proof/intent xung đột bị từ chối. Không cắt lịch sử success, task hay replay receipt.

Reader chỉ đọc key của account được yêu cầu, giữ lead đã ghi, không đọc request/task hay tính lại policy. Danh sách theo helpId tăng dần, mặc định và trần 128; giới hạn không nguyên/dương bị từ chối. Fact sai account, pending hoặc thiếu trường trả null; lỗi đọc storage được truyền ra.

Bootstrap không chờ I1. Prompt dùng occurrence sáu trường và snapshot NPC80 ready tại vị trí lịch thật, kiểm tra zone, khoảng cách và trạng thái bận. Lần bấm đầu mới đọc jobs/ranks/policy/anchors/paths; không mở rộng world tableNames. UI dùng mechanic, kit, điều khiển bàn phím/chạm hiện hữu, modal/focus và cleanup. Modal khác xuất hiện trong lúc chờ/chơi huỷ help và giữ focus của modal mới; cả dialog aria-modal độc lập cũng được chặn. Hai lifetime flag hobby-active/kite-active và guard mountServiceJob hiện hữu được tôn trọng. Online mượn đúng ready.ports.request, expectedAccount, signal và result.data; route chưa có hiển thị chưa dùng được.

## A1–A6 và Provides

| Mục | Kết quả hiện tại | Bằng chứng |
| --- | --- | --- |
| A1 | PASS | `red.log`: assertion thiếu live action trên BASE; `nx150_committed_help.test.mjs` xanh, default registry, cached A, store chung, input mechanic thật |
| A2 | PASS | Producer/lease/exact intents/replay/proof/context; `nx150_solo_help.test.mjs`, `nx150_help_ui.test.mjs` |
| A3 | PASS | Transaction/rollback/readers/SHA-256; 130 success thật còn đủ lịch sử và danh sách giới hạn 128 |
| A4 | PASS | Lazy readiness/content, input bàn phím/chạm, account/mode/flag/late result, cleanup; native E và mechanic |
| A5 | PASS phần bàn giao; lỗi cũ base/env | 47/47 NX150, không skip/TODO; selector 460 tệp kết thúc, 18/18 tệp lỗi đã đối chiếu BASE |
| A6 | PASS chức năng | `browser-probe.json`, `help-mechanic.png`, `diag.log`, `base-browser.json`, `base-diag.log`; một Chrome/lease mỗi lượt, Metal |
| Provides | PASS | Audit đủ 6 biểu thức export/wiring |

A1 đỏ trước khi sửa production tại assertion `NX150 requires the live help action at the scheduled NPC before any new module import`; không có lỗi import chưa tồn tại. Bản đầu xanh 1/1. Bộ cuối 47/47, 0 fail/skip/TODO (`unit-final.log`); native input thật và source SHA khớp commit (`source-provenance.json`). Các regression modal/hobby/seed cũng có assertion đỏ lưu riêng ở `modal-red.log`, `hobby-red.log`, `seed-red.log`.

## Ma trận lưu trữ và account

| Tình huống | Kết quả |
| --- | --- |
| Account mới `solo`, cached A | Success thật nằm trong store I1/NPC/ví chung; không rơi về account khác |
| Account A/B chung store | Hai key độc lập; B không đọc/submit help của A; callback A mất lease không ghi |
| G20 persistent=true, dựng lại store | Fact, task và replay khôi phục; pending/expired không thành success |
| setItem ném lỗi | G20 giữ fact trong bộ nhớ, persistent=false; UI ghi rõ chỉ lưu tạm trong phiên; dựng lại không nhận success chưa bền |
| Callback transaction lỗi hoặc lease mất trước/trong set | Toàn bộ task/fact/index/request rollback |
| Đổi policy sau success | Replay/read vẫn trả fact và lead gốc |
| Reader/storage lỗi | Không ghi; lỗi đọc truyền ra, incomplete/foreign/pending trả null |

## Lệnh và kết quả

Các lệnh chạy tại worktree, có `INPUT=/Users/macstudio/hp-world-work/jobs-out/NYEd/inputs/NYEd-in`, `E=/Users/macstudio/hp-world-work/jobs-out/NYEd`, BASE như trên.

```sh
node "$INPUT/run-deadline.mjs" 60 node "$INPUT/audit.mjs" manifest
node "$INPUT/run-deadline.mjs" 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx150_*.test.mjs
node "$INPUT/run-deadline.mjs" 120 node "$INPUT/primer/test_select.mjs" --base "$BASE" --json --no-cache
node "$INPUT/run-deadline.mjs" 60 node "$INPUT/audit.mjs" selection "$E/selection.json"
node "$INPUT/run-deadline.mjs" 1800 node "$E/run-selected-final.mjs"
node "$INPUT/run-deadline.mjs" 60 node "$INPUT/audit.mjs" contracts "$BASE"
node "$INPUT/run-deadline.mjs" 60 node "$INPUT/audit.mjs" scope "$BASE"
node "$INPUT/run-deadline.mjs" 900 node --import ./tests/v2/fixtures/nx150/diag_help.mjs tools/diag.mjs --port 8177 --quality lite
```

`run-selected-final.mjs` gọi primer gắn ngoài với `--base 888b95ac119b2e17bd2dddbadded9a2f1035e952 --run --no-cache --serial "$E/selected-serial.json"`. Bộ chọn là 460/1400 tệp, full=false. File cấu hình chỉ đặt server=2, other=1; root/v2 vẫn concurrency=1, nhóm build Pages giữ lịch mặc định và không mở Chrome. Đây là điều chỉnh riêng cho validation Mac trong hạn 1800 giây, không sửa cấu hình CI hay assertion và không chạy full suite.

Supervisor chỉ theo dõi/thu hồi process con có PID/birth-time khớp. Preload test đặt hạn 45 giây cho riêng `i1e_activation.test.mjs`: mã cũ đọc `/proc` trên Mac rồi để process sống sau khi mọi assertion đã chạy. Cùng lỗi và treo tái hiện trên BASE; không bỏ hoặc sửa assertion. Lượt ban đầu chưa có hạn riêng ở `selected.log`, `selected-unbounded-stop.json`; lượt serial đủ 1800 giây ở `selected-serial-bounded.log` kết thúc bởi deadline trong nhóm server và chưa có footer. Lượt cuối trên SHA đã commit lưu `selected-bounded.log`.

Footer nguyên văn của lượt cuối (exit 1, giữ nguyên lỗi và skip):

```text
TEST_SELECT pass=4916 fail=42 files=460 ms=1412364 skip=16
```

42 lần fail gồm 41 assertion lá và một test cha G17, ở 18 tệp; tất cả đã tái hiện trên BASE với cùng lỗi và actual/expected. Các test NX150 đều xanh; bộ chọn không toàn xanh. `base-env-matrix.json` ghi tên case, dòng log, actual/expected và log BASE tương ứng; `selected-summary.json` giữ số đếm gốc. G17/NX140 có lỗi xen kẽ, không nhận số đếm của mọi lượt giống nhau. NX140 đã tái hiện cả ba case cùng tệp NX144 kề trong bộ chọn, concurrency=2 giữ nguyên. Theo MAC TEST RULE, các lỗi này là base/env, không phải lỗi của phần bàn giao.

Các đối chiếu BASE chỉ chạy lại tệp lỗi, không full suite:

- `base-selected-early.log`: E10, NX86, NX87, ridge buffers, G17 DOM; `base-g17-repeat.log` hoàn tất đối chiếu cả bốn trường hợp layout có lỗi xen kẽ.
- `base-i1e.log`, `base-i1e-bounded.log`: /proc và process còn sống, cùng deadline test 45 giây; tất cả assertion gốc vẫn được lưu.
- `base-selected-v2.log`: NX07/NX75 thiếu supervisor Linux, NX76 không khởi tạo được fixture NX08.
- `base-selected-pages.log`: build Pages/glb_parts/NX83 và i18n ratchet. Danh sách 1.534 source-context của public build khớp BASE (`pages-base-comparison.json`). Inventory i18n cả hai phía cùng 9.682 finding và cùng fingerprint/growth (`i18n-baseline-comparison.json`); riêng ba tệp production mới/sửa có 0 finding (`i18n-changed.json`). Không sửa baseline/fixture ngoài scope để làm xanh.
- `base-selected-server.log`: /work của I1a, /proc của I1e, HTTP409 của life2, danh sách provider NX91 và một case NX140 tái hiện trên BASE. `base-fuzz-repeat.log` tái hiện cả ba case NX140, gồm child-rss-ceiling, cùng tệp NX144 kề. Không sửa assertion hoặc ngưỡng.

`base-checkout-provenance.json` xác nhận HEAD BASE và SHA-256 không đổi của 34 tệp test/dependency được đối chiếu. Checkout tạm tạo từ archive 2,2 GB đã được dọn sau kiểm chứng; raw log, hash và bảng sparse parity được giữ. Ba tệp production, 3 tệp test NX150, 12 fixture và báo cáo là toàn bộ 19 đường dẫn thay đổi, đều thuộc WRITE_SET. `scope.log`, `brands.log`, `diff-stat.txt`, `changed-files.txt`, `untracked.txt` giữ kiểm tra scope/brand và inventory; không có untracked ngoài scope. `git diff --check` đạt.


## Native và giới hạn

GPU: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`, TIER 1. Probe native dùng readiness I1 thật, cached constructor A và NPC facade mặc định thật; một bootstrap bổ sung mượn các scene owner I1 đã có để không dựng thêm mesh/transit. Fixture cached A có returning=true; lựa chọn xuất thân đi qua UI/producer gốc trước khi lấy baseline. Clock fixture là ngày phố 2 lúc 08:00 + 1000 ms; NPC80 dùng lịch khô theo options.raining=false, producer vẫn lấy weather hiện hữu. Vị trí người chơi cách NPC80 thật khoảng 1 m. Native E, cancel/Esc/focus, lazy 5 tệp, modal takeover, các bước mechanic thật, success/read, flag-off, account switch và cleanup được ghi. Ví/XP/quan hệ giữ nguyên; không localStorage riêng cho feature.

Diagnostic gốc chạy và đóng cùng game/Page. Không lọc lỗi JS. Có HTTP404 do asset cục bộ chưa có; lượt BASE cùng Metal cũng tái hiện thiếu asset. Cả 11 đường dẫn asset lỗi đều không có ở hai checkout (`diag-base-env.json`); có 0 pageerror ở probe/base. Không nhận diagnostic toàn xanh hoặc chứng nhận full assets, hiệu năng, hình thức, FPS, VRAM hay Gate B. Một lần thử E quá sớm được giữ ở `native-e-first/`. Ảnh phát hiện picker mở đè được giữ tại `native-before-modal-fix/` và đánh dấu superseded; bản cuối chờ origin/prompt thật, có regression và kiểm native modal takeover. Các lượt trước seed/hobby guard được giữ riêng; source và probe cuối khớp SHA triển khai. Chrome không được restart trong probe; khôi phục được kiểm bằng store G20 mới trên backing storage đã ghi, và chỉ nhận persistence khi status().persistent===true. Server 8177 đã đóng sau trap (`static-server-cleanup.json`).

Online được kiểm với I1 HTTP port thật và endpoint fixture trả kết quả từ producer thật; không phải chứng minh NYEc/server end to end. Route thiếu trả unavailable rõ ràng, không fallback solo. Orchestrator kiểm online end to end sau khi NYEc/NYEd cùng merge. Merge-log gates do dispatch sở hữu; audit chỉ phát DISPATCH_LOG_GATE, không tự nhận đã đọc live queues/logs.

Không push, deploy, release, cài/download dependency hoặc chạy child agent. KNOWLEDGE và mọi tệp ngoài WRITE_SET giữ nguyên.

STATUS: GO
