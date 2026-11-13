# CIFIX68 — NQ15 đã xanh trước dispatch

Base duy nhất cho diff và đối chứng hiện tại: `11122f1d4be9bf832e9c150bca0ff5c97d86fc29`.
Nhánh: `mac/CIFIX68`; Darwin arm64, Node v24.22.2.
E = `/Users/macstudio/hp-world-work/jobs-out/CIFIX68`.

## Kết quả và phạm vi

Đã xanh trên `11122f1d4be9bf832e9c150bca0ff5c97d86fc29`: đúng lệnh CI
`node --test --test-concurrency=1 tests/nq/nq15_sync.test.mjs` đạt **29/0/0**
(đạt/hỏng/skip), exit 0 trước chỉnh sửa (`base-nq15-sync.tap`). Theo bước 1
của CIFIX68, giữ nguyên test đích và runtime đã được NQ15FU sửa trước dispatch.
Nhóm NQ liên quan cộng ca mới đạt **116/0/0**, cả plain Node và preload.

Chỉ thêm `tests/nq/cifix68_sync_boot.test.mjs`, phần kiến thức đầu KNOWLEDGE.md
và báo cáo này. Không đổi asset/ASSETS_SHA, server, nội dung, tools/ai hoặc công
cụ kiểm chữ. Không cài đặt, tải mạng, dùng tác tử con, push, deploy hoặc restart
dịch vụ. Gate riêng và test mới dùng Node/DOM giả; không có tuyên bố GPU.

## Nguyên nhân gốc và bản sửa đã có

Đã đọc CLAUDE.md, phần nq2011 và hướng dẫn test liên quan trong KNOWLEDGE.md,
cùng orig_spec.md, failures.txt, ids.txt, culprit.diff và culprit_log.txt qua
MAC_ATTACH. Đặc tả NQ15 §7 yêu cầu gọi createNqSync, dùng cùng đối tượng cho
board/wall, POST sau board_post, pull khi vào trường/mở bề mặt và dispose khi
teardown. Các kỳ vọng CI là đúng; không cần ngoại lệ sửa test sai.

Trong diff thủ phạm `fcfceecdf2ff6e93d58dfa6e1137716461986da7`,
`js/nq/index.js:1` đổi loader null thành import('./board/sync.js') và
`js/nq/flag.js:2` bật NQ_SYNC_DEFAULT. Nhưng glue cũ tại dòng 181 chỉ gán
module namespace vào syncResource, không gọi factory; board_post tại dòng 116
chỉ refresh, wall vẫn nhận sync:null và không có pull khi vào trường. Vì thế
bốn assertion CI thấy 0 POST/GET. Lõi sync và net method không phải nguyên nhân.
Báo cáo NQ15 ban đầu cũng ghi rõ wiring chưa hoàn tất do phạm vi glue chỉ đọc.

Commit `77b5548c6bcbc464017e020a4bd3bee8e8a44cd8`, được merge bởi
`6462888a78e4f2336a371416ebb2d7610a226f81` (NQ15FU), đã sửa trước base dispatch:

- `js/nq/glue/install.js:206` tạo resource từ createNqSync, truyền request,
  storage, templates và quyền đọc; dòng 101/132 pull khi mở bề mặt/vào trường.
- Dòng 133 nối board_post vào facade dùng chung với wall; dòng 190/195 dọn
  queue/resource. Dòng 213 còn pull khi khởi động sẵn trong trường.
- `92f73703` và test follow-up `4b287b44` giữ mọi bài chờ loader theo local id.

`source-proof.json` xác nhận bản sửa là ancestor của base ghim; các byte runtime,
flag, loader, sync và test đích khớp base. Diff runtime và test đích rỗng.
Giữ NQ_DEFAULT=false, NQ_SYNC_DEFAULT=true và server flag mặc định tắt như base.

## Thay đổi và đối chứng regression

- `tests/nq/cifix68_sync_boot.test.mjs:1`: tự nạp register trước mọi dynamic
  import repo/three; chạy được plain và preload. Dòng 39 dùng installNq và
  default loader thật, với request giả và storage dùng chung qua hai game mới.
- Dòng 62 kiểm hai GET khi khởi động ngay trong trường, không phát gate_enter.
  Dòng 65/68 kiểm sự kiện lặp và hai lần cài đặt chỉ tạo một POST cho local id.
  Dòng 69/70 giữ nguyên entry cục bộ và kiểm acknowledgement đã lưu; dòng
  72/74/75 dispose resource, hook và scene mỗi lượt.
- `KNOWLEDGE.md:1`: ghi nguyên nhân lịch sử, bản sửa trước dispatch và cách
  phân biệt đối chứng lịch sử với base hiện tại.
- `docs/CIFIX68_REPORT.md:1`: báo cáo; bản E/CIFIX68_REPORT.md cùng nội dung.

Không đổi, xóa, skip, nới ngưỡng hoặc đổi kỳ vọng bất kỳ test có sẵn nào.
Không đổi tests/nq/nq15_sync.test.mjs; không dùng ngoại lệ “test sai”.

Điều kiện “new fails-on-base” không thể tái hiện trung thực cho lỗi đã được sửa
trên base dispatch. Ca mới đạt **1/0/0** trên base hiện tại, với runtime khớp
byte SHA ghim; không gọi đó là ca đỏ trên base. Theo yêu cầu giữ nguyên phần
đã xanh, đối chứng đỏ riêng dùng **glue thủ phạm lịch sử**, không thay base
diff/selector bằng commit cũ.

Hook Node trong E/historical-source.mjs chỉ thay nguồn của glue bằng đúng blob
fcfceec, giữ URL module và mọi dependency khác ở checkout hiện tại. Khi thay
thêm đúng blob test NQ15 tại fcfceec, tái hiện **21/4/0**, trùng bốn tên lỗi và
thông báo trong attachment. Đây là đối chứng hai nguồn, không phải tuyên bố
đã chạy nguyên cả cây lịch sử. Ca mới với cùng glue cũ đỏ **0/1/0** ở cả
plain và preload, đúng assertion GET [] thay vì board/wall.

Đối chứng độc lập E/ack-loss-source.mjs chỉ bỏ đọc acknowledgement đã lưu
trong nguồn nạp vào bộ nhớ: lượt cài đặt thứ hai POST lại cùng id; ca mới đỏ
**0/1/0**, actual hai id so với expected một. Không sửa mã hoặc fixture repo.
SHA-256 test mới: `57f44c099951713b66710e3a703642816baf564254bc4fc008bacde4d8b216f3`.

## Lệnh và số liệu trước/sau

Mọi lệnh dài có deadline. Lệnh dưới chạy từ gốc worktree; E như trên.

| Lệnh | Kết quả | Nhật ký E |
|---|---|---|
| `timeout 300 node --test --test-concurrency=1 tests/nq/nq15_sync.test.mjs` trước chỉnh sửa | 29/0/0, exit 0 | base-nq15-sync.tap |
| Cùng lệnh CI sau thay đổi | 29/0/0, exit 0 | final-nq15-sync.tap |
| `timeout 180 node --test --test-concurrency=1 tests/nq/nq15_sync.test.mjs tests/nq/cifix68_sync_boot.test.mjs tests/nq/nq13_*.test.mjs tests/nq/nq07_board.test.mjs tests/nq/nq20_wall.test.mjs` | 116/0/0, exit 0 | acceptance-plain.tap |
| Cùng lệnh nhóm NQ, thêm `--import ./tests/net/register.mjs` | 116/0/0, exit 0 | acceptance-preload.tap |
| `timeout 120 node --test tests/nq/cifix68_sync_boot.test.mjs` và cùng lệnh có preload register | Mỗi chế độ 1/0/0, exit 0 | regression-plain.tap; regression-preload.tap |
| `CIFIX68_ORIGINAL_TEST=1 timeout 180 node --import "$E/historical-source.mjs" --test --test-concurrency=1 tests/nq/nq15_sync.test.mjs` | 21/4/0, exit 1 dự kiến | historical-original-ci.tap |
| `timeout 120 node --import "$E/historical-source.mjs" --test tests/nq/cifix68_sync_boot.test.mjs` và cùng lệnh có preload register | Mỗi chế độ 0/1/0, exit 1 dự kiến | historical-new-regression.tap; historical-new-regression-preload.tap |
| `timeout 120 node --import "$E/ack-loss-source.mjs" --test tests/nq/cifix68_sync_boot.test.mjs` | 0/1/0, exit 1 dự kiến | ack-loss-control.tap |

Số lịch sử Linux trong attachment là 21/4/0 trên 25 ca. Base hiện tại có thêm
bốn ca NQ15FU, đã đạt 29/0/0 trước job; không gán chênh lệch đó cho CIFIX68.
Gate riêng và ca mới không skip/todo.

## Selector và đối chứng base

Lệnh bắt buộc đã hoàn tất qua helper deadline 2400 giây:

```sh
python3 "$E/run_owned.py" run 2400 selector-run node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 11122f1d4be9bf832e9c150bca0ff5c97d86fc29 --run --no-cache --test-timeout 300000
```

Plan selection.json: ba tệp thay đổi, **50/1694 tệp, full=false**.
Không chạy full suite. Exit thô 1; footer nguyên văn từ selector-run.log:

```text
TEST_SELECT pass=745 fail=16 files=50 ms=958860 skip=10
```

Đủ năm nhóm đã thực thi: root 164/7/2, V2 154/7/0, Pages 50/2/0,
other 349/0/8, server 28/0/0. Mười skip thuộc test có sẵn: R0_OV/R0_ATTACH
chưa bật (2), không có Python+Pillow (8). Ca mới đạt trong chính lượt selector.
Test E9 real-font atlas được selector chọn đã chạy headless qua harness sẵn có
và đạt; đây không phải bằng chứng GPU thật. Lane GPU opt-in khác không được bật.

Đối chứng chỉ chạy lại sáu tệp đỏ, qua
`python3 "$E/baseline_replay.py"` với deadline 1800 giây trong helper sở hữu.
Helper cất đúng ba thay đổi vào E, đưa toàn bộ tracked byte về HEAD/base ghim
và bỏ hai tệp mới khỏi cây trong thời gian kiểm; cuối cùng khôi phục đúng byte.
`base-clean-proof.json` xác nhận HEAD ghim và git status sạch; base-after-status.txt
cũng rỗng. candidate-restored-status.txt xác nhận chỉ ba tệp của job trở lại.
Lệnh Node chính xác theo từng nhóm có trong base-controls.mjs và base-replay.log:

| Nhóm / tiền tố Node | Các tệp (sau `--test --test-concurrency=1 --test-timeout=300000`) | Đạt/hỏng/skip |
|---|---|---|
| `node --import ./tests/net/register.mjs` | tests/fix2fu_watchdog.test.mjs; tests/nx86_mackit_negative_fixture.test.mjs | 2/7/0 |
| `node --import ./tests/net/register.mjs` | tests/v2/i1e_activation.test.mjs; tests/v2/nx07_migration_scope.test.mjs; tests/v2/nx75_migration_fixture_lifetime.test.mjs | 13/7/0 |
| `node` | tests/pages/build_pages.test.mjs | 32/2/0 |

Cả ba nhóm exit 1 như candidate. Phân loại đủ 16 lỗi:

| Tệp | Hỏng candidate → base | Phân loại / chẩn đoán giống nhau |
|---|---|---|
| tests/fix2fu_watchdog.test.mjs | 3 → 3 | base/env: ENOENT khi scandir /proc |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 → 4 | base/env: Python không tìm được symbol prctl trên Darwin |
| tests/v2/i1e_activation.test.mjs | 1 → 1 | base/env: ENOENT khi scandir /proc |
| tests/v2/nx07_migration_scope.test.mjs | 2 → 2 | base/env: NX75 supervisor yêu cầu Linux /proc/prctl, từ chối Darwin |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 → 4 | base/env: cùng assertion “real migration 220 startup must be held” và ba lần supervisor từ chối Darwin |
| tests/pages/build_pages.test.mjs | 2 → 2 | base/existing: cùng source-context/signage refusals và dry-run exit 1 thay vì 2, dùng stub Wrangler |

selected-comparison.json đối chiếu **16/16 tên, vị trí và chẩn đoán**;
0 lỗi mới hoặc chưa phân loại. Chỉ bỏ dòng trống và dòng stack frame Node khi
so sánh; giữ nguyên mọi thông báo, Python traceback, mã lỗi, assertion và findings
release. Không sửa tools/source_text_context.mjs, tools/pre_c2c_content.mjs hoặc
tools/build_pages.mjs để làm xanh lỗi có sẵn.

Watchdog và I1e giữ fixture/timer sau assertion thiếu /proc. Chỉ dọn PID của
phiên này sau khi assertion đã kết thúc, con trước cha; kiểm birth identity,
ancestry về launcher/shell sở hữu và cwd trong worktree/E trước từng signal.
Watchdog cần SIGKILL sau khi worker bỏ qua SIGTERM; các lỗi vẫn được giữ trong
số liệu thô. Receipt đầy đủ ở signals.jsonl, selector-run.state.json và
base-replay.state.json. Không signal theo tên, cổng hoặc command line.
final-process-audit.json kiểm lại từng PID đã quan sát theo birth identity:
**0 process còn sống**; không gửi signal trong audit cuối.

## Tự kiểm cuối

- Giữ đúng bước “đã xanh thì không đụng”: runtime và test đích bằng byte base.
- Test mới chỉ dùng Node, tự nạp register đầu tệp; NQ plain/preload đều 116/0/0.
- Đối chứng lịch sử và mất acknowledgement đều đỏ ở assertion hành vi;
  không biến ca đã xanh thành tuyên bố fails-on-base hiện tại.
- Selector chạy đủ 50 tệp, không full suite; mọi lỗi đỏ được replay trên base sạch.
- Chỉ ba tệp thay đổi; không có asset, server, nội dung, công cụ hoặc test cũ đổi.
- Hai bản báo cáo cùng byte, dòng cuối đúng STATUS: GO. Kiểm chứng máy ở
  final-audit.json; tự kiểm chi tiết ở self_review.md trong E.

Incidental: không có.

STATUS: GO
