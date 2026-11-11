# NXTeF / NX88 — sửa ghi nối bài học

NXTeF triển khai sửa production còn thiếu của NXTe. Ngoại lệ **APPROACH_NXT.md §5 (điều phối, 11/11/2026 02:05)** đã cho phép sửa `tools/ai/logbook.mjs`, theo chỉ thị FIX TASK NXTeF. Nội dung HOLD / chưa có ngoại lệ của NXTe và báo cáo vòng trước đã hết hiệu lực. Không tạo marker cấp quyền. Hộp này không có NXTe.md/APPROACH_NXT.md trong attachment hoặc lịch sử Git; dùng Work 1–3 được chép nguyên ý trong đề và quyền cấp trực tiếp của lượt sửa.

Base hộp: `2e455c2ebdb1b965fa7b310559019f558f466a5e` (snapshot NXTe); không có ref `rv/NXTe`. Dùng `BASE="$(git rev-parse --verify rv/NXTe 2>/dev/null || git rev-list --max-parents=0 HEAD)"`: thêm `--verify` để ref vắng không in tên ref vào biến BASE. Node `v24.21.0`, Linux CPU. Bằng chứng lượt này: `/work/evidence/nxtef/`. WRITE_SET chỉ gồm module trên và báo cáo này; test NX88 cùng sáu fixture giữ nguyên.

Vòng NXTe trước chỉ thêm test/fixture/report: regression 32 ca = **12 đạt / 20 lỗi**, lặp **0/20 lượt xanh**. Mốc dispatch vòng đó là `31efd2cebb703a07a847eea098917d2321030372`; bằng chứng vòng đó được báo cáo tại `/work/evidence/nxte/`, không được giả nhận là bằng chứng mới của hộp này. Đối chứng thực sự chạy lại trước sửa trong NXTeF cũng có 12 đạt / 20 lỗi, exit 1 (`base-red.tap`, `base-red.exit`). Lỗi NX88-01 là ghi lại snapshot cũ sau khi peer đã append, mất bài peer; trim còn làm đổi CRLF/khoảng trắng cuối prefix.

`appendLessons(task, from, lessons, { file = LOGBOOK } = {})` vẫn đồng bộ và trả số nguyên; lời gọi ba đối số cùng hằng `LOGBOOK` giữ nguyên. `lessonsFromText` và `tools/ai/ds_cc.mjs` không đổi. Normalize whitespace, tối đa tám bài và 400 ký tự/bài giữ nguyên. Input rỗng không IO; tệp vắng không được tạo; không có heading thì trả 0. CLI `size`, `inbox`, `add` nhận `--file "đường dẫn có khoảng trắng"` trước/sau payload; báo lỗi thiếu giá trị, thiếu/thừa payload hoặc option lạ trước IO đích. Header module ghi rõ API và CLI.

Đích chỉ mở bằng `openSync(file, 'a')`; Buffer UTF-8 được ghi bằng vòng `writeSync` có offset byte, tiếp tục đúng phần chưa ghi khi short write. Prefix không trim/truncate/rewrite/reorder; chỉ thêm LF phân cách khi byte cuối chưa là LF. Kiểm heading và chọn separator trong khóa. Chỉ trả count khi cả payload ghi xong và handle đã đóng; lỗi truyền ra, không retry toàn payload sau lỗi ghi dở. Zero-byte write báo `EIO` để không lặp vô hạn.

Khóa độc quyền `<file>.lock` nằm cạnh đích đã chọn, mở `wx`, dùng deadline monotonic 5 giây và chờ đồng bộ theo nhịp tối đa 20 ms. Không đọc tuổi/PID để chiếm khóa, không xóa khóa của người khác; timeout báo `ETIMEDOUT` kèm đường dẫn. `finally` đóng descriptor đích; `finally` ngoài đóng descriptor khóa rồi xóa khóa kể cả khi đường đọc/ghi/heading thoát sớm. Khóa bảo vệ nguyên payload nhiều dòng qua tất cả short write. Sau crash có thể còn khóa; không tự thu hồi. Phạm vi là các writer hợp tác trên cùng đích hệ thống tệp cục bộ, không chứng nhận alias symlink/hardlink, writer ngoài giao thức, fsync/durability, hệ thống phân tán hoặc caller retry mù sau lỗi IO.

Các lệnh nghiệm thu từ `/work/repo`, mọi exit lưu riêng, không qua pipe. Bộ NX88 gọi consumer thật với destination tạm; mặc định ba đối số được fixture chuyển vào scratch. Không truy cập sổ thật. Selected-test safety dùng consumer từ chối đầu vào trước đọc key/gọi provider; không áp dụng preload chặn cả CLI như vòng NXTe.

| Kiểm | Lệnh | Kết quả / evidence |
| --- | --- | --- |
| Base-red | `timeout -k 10s 120s node --test --test-concurrency=1 --test-reporter=tap tests/ai/nx88_logbook_append.test.mjs` | Exit 1; 12 đạt/20 lỗi; `base-red.tap`, `base-red.exit` |
| Hồi quy cuối | Cùng lệnh base-red | Exit 0; 32/32 đạt, 0 fail/cancelled/skip/todo; `regression.tap`, `regression.exit`, `regression-children/` |
| Lặp độc lập | `timeout -k 10s 2400s node tests/ai/fixtures/nx88/repeat.mjs --runs 20 --out /work/evidence/nxtef/repeats.json` | Exit 0; **20/20 xanh**, 640/640 ca; `repeats.json`, `repeats.log`, `repeats.exit`, `repeat-details/` |
| Chọn test | `timeout -k 10s 120s node /work/attach/primer/test_select.mjs --base "$BASE" --json` | Exit 0; 26/1275 tệp, `full=false`; `selection.json`, `selection.exit` |
| Selected | `timeout -k 10s 1800s node /work/attach/primer/test_select.mjs --base "$BASE" --run` | Exit 1; 252 đạt/14 lỗi kế thừa/20 skip, 26 tệp; `test_select.log`, `test_select.exit` |

Dòng selected nguyên văn:

`TEST_SELECT pass=252 fail=14 files=26 ms=413260 skip=20`

Chỉ ba tệp G3a/G3c/NX21 bên dưới thất bại, không có lỗi mới. 20 skip thuộc test có sẵn và đầu vào môi trường/storage thiếu; NX88 không có skip. `ds_safety` đã đạt với các lời gọi thật chỉ đi đến nhánh từ chối input, trước đọc key hoặc gọi provider; không có lỗi do preload như vòng NXTe. Không chạy full suite/GPU/browser, không cài dependency.

20 lượt độc lập giữ đủ inventory 32 tên mỗi lượt; tất cả 640 ca đạt, không cancelled/skip/todo. 740 child khác PID có 640 exit 0 và 100 exit 1 chủ ý ở các kiểm CLI báo lỗi; 0 signal/timeout/spawn error. Cleanup từng ca và scratch từng lượt đạt. `repeat-summary.json` ghi tổng hợp; thời lượng 153,535 giây là thời gian chạy chức năng, không dùng suy hiệu năng hệ thống.

Đối chiếu ba tệp `tests/v2/g3a_isolation.test.mjs`, `tests/v2/g3c_isolation.test.mjs`, `tests/v2/nx21_port_isolation.test.mjs` đã hoàn tất bằng cùng argv ở cây base sạch và cây sửa:

```sh
timeout -k 10s 600s node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/v2/g3a_isolation.test.mjs tests/v2/g3c_isolation.test.mjs tests/v2/nx21_port_isolation.test.mjs
python3 /work/evidence/nxtef/compare-inherited.py
```

Cả hai lượt test exit 1, **51 ca = 37 đạt / 14 lỗi / 0 skip**, tên/thứ tự/kết quả khớp hoàn toàn. Bộ so sánh exit 0, mọi diagnostic lỗi cũng trùng sau chỉ chuẩn hóa đường dẫn và thời gian. Bằng chứng: `inherited-base.tap`, `inherited-final.tap`, các `.exit`, `inherited-comparison.json`. Base worktree `/work/nxtef-base` đã kiểm sạch và xóa sau chạy (`base-tree-cleanup.txt`), không thay tệp việc khác.

14 lỗi được giữ nguyên tên: `G3a current port integration boundary: default graph, flag, inert imports and contracts` (hai lần, vì NX21 import consumer), tên tương ứng `G3c current port integration boundary: default graph, flag, inert imports and contracts` (hai lần); `NX21 ordinary G3a/G3c consumers need no historical revision`; sáu ca `guarded-enabled-only-import / G3a`, `guarded-enabled-only-import / G3c`, `innocuous-props-implementation / G3a`, `innocuous-props-implementation / G3c`, `CRLF-text / G3a`, `CRLF-text / G3c`; ca cha `NX21 mutations and positive controls execute through BOTH old consumers`; `NX21 source export has no Git, tags, ancestors or git executable`; `NX21 writes its complete executable proof matrix`. Gốc lỗi là `NX21_CRANE_LAYOUT: 390x844 host rectangles predictor clipped outside stage`; các assertion phụ thuộc và tổng hợp thất bại theo. Không sửa các ca ngoài WRITE_SET.

Kiểm bổ sung `node /work/evidence/nxtef/edge-probes.mjs` exit 0 (4/4): zero-byte write báo EIO, lỗi open EACCES giải phóng khóa, payload tiếng Việt/emoji nguyên byte qua write một byte, khóa đích khác không chặn. `node /work/evidence/nxtef/contract-audit.mjs` và `node --check tools/ai/logbook.mjs` exit 0: 4 REQUIRES đủ, 8 tệp đóng băng khớp hash, thân parser/default giữ nguyên, diff chỉ hai đường dẫn. Self-review đầy đủ tại `/work/evidence/nxtef/self_review.md`.

`git diff --check` và `git diff --stat "$BASE"` được lưu kèm exit (`diff-check.log`, `diff-stat.log`): chỉ hai WRITE_SET, không sửa test/fixture/caller/config/package/asset. Commit production tiếng Việt: `8bb50fa` (`NXTeF: sửa ghi nối bài học và cách ly tệp đích`); báo cáo được chốt bằng commit tiếp theo, không push. Sau commit, chạy `node /work/attach/primer/accept_check.mjs --tag NXTeF --report docs/NX88_REPORT.md --out /work/evidence/nxtef/accept-check.json`; kết quả và exit lưu ngoài repo. Cổng này chỉ kiểm hình thức khi báo cáo PARTIAL, không thay thế test evidence ở trên.

Append-ready lessons:

- Ghi nối phải giữ nguyên prefix theo byte; giữ CRLF và whitespace cũ, chỉ chọn newline cho phần thêm.
- Khóa cạnh đích phải bao cả kiểm heading, separator và vòng short write; deadline monotonic, không chiếm khóa theo tuổi.
- Lỗi sau ghi dở phải truyền ra; không replay nguyên payload và không hứa idempotency cho caller retry mù.
- Kiểm consumer thật với đích tạm, barrier writer và fault IO; trả count thành công không tự chứng minh dữ liệu peer còn nguyên.

STATUS: PARTIAL: NX88 đạt 32/32 và 20/20 lượt; selected còn 14 lỗi G3a/G3c/NX21 giống hệt base, không có lỗi mới.
