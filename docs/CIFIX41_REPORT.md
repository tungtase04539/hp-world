# CIFIX41 — hồi quy census sau NX195

Snapshot bắt đầu `fc158a04d93acaae3a2816cba4c0c9f23364dd79`, cây sạch, Node `v24.21.0`. Đã đọc primer trước mọi thao tác repo, đặc tả NX195 và `culprit.diff`; không tìm hoặc dựng lại tổ tiên noibo. Tái hiện bằng đúng lệnh CI: **25 đạt / 1 hỏng / 0 skip**, exit 1. Không có tệp được giao nào đã xanh trên snapshot này.

NX195 đã được sửa trong phạm vi hẹp, nhưng **NX20 chưa xanh**: snapshot hiện tại có thêm finding độc lập của `tests/lm/nx142_wave3_register.test.mjs`, không xuất hiện trong nhật ký CI đính kèm. Giữ finding đó ngoài phạm vi; kết luận NO-GO cho mục tiêu toàn bộ tệp được giao phải xanh.

## Nguyên nhân gốc và bản sửa

NX195 thêm 11 chuỗi fixture R5 chứa đường dẫn Windows ở `tests/tools/script_hygiene.test.mjs:439` của bản gốc. Đây chỉ là đầu vào cho hàm thuần `bare_wsl_bash`, không được đọc hoặc thực thi như đường dẫn máy chủ. Census E10 tại `tests/e10_hermetic_census.test.mjs:12` quét source thô bằng mẫu drive hoặc `Program Files`, nên báo nhầm `tests/tools/script_hygiene.test.mjs: host path`. NX20 gọi assertion census thật rồi yêu cầu không có miss mới tại `tests/nx20_hermetic_inputs.test.mjs:46`.

Sửa cách tạo dữ liệu tại `tests/tools/script_hygiene.test.mjs:370`: ghép drive và các segment thành đường dẫn tổng hợp tại runtime. 11 fixture R5 tại dòng 445 dùng các chuỗi đó. Không thêm gate hoặc allowance vào census; không thay core rule, bộ quét repo, assertion hay kỳ vọng. Cập nhật bài học tại `KNOWLEDGE.md:2387` (§10) và `KNOWLEDGE.md:11588` (E10) trong cùng commit. Không có lỗi runtime game nào được bằng chứng chỉ ra.

Trên base có ba miss E10:

- `tests/tools/script_hygiene.test.mjs: host path`: hồi quy NX195 được giao; sau sửa đã hết.
- `tests/lm/nx142_wave3_register.test.mjs: pinned Git input`: có sẵn trên snapshot đầu lượt, ngoài diff NX195. Mã `gpuAcceptance()` tại dòng 315 dùng `git('show',base+':'+p)`. Census đọc cả hàm này dù test Node không gọi nó. Không sửa finding độc lập này.
- `tests/npc5/nk1b.test.mjs: host path`: có sẵn, đã nằm trong `BASE_MISSING` của NX20; không làm NX20 trượt riêng.

Sau sửa chỉ còn NX142 và NK1b. NX20 vẫn báo `no new E10 misses`, nhưng mảng actual chỉ còn NX142, không còn NX195. Các log trước/sau và hash tệp NX142 nguyên vẹn chứng minh đây không phải lỗi mới do bản sửa.

## Test thay đổi và bằng chứng bảo toàn

Chỉ thay cách tạo chuỗi trong `tests/tools/script_hygiene.test.mjs`, không đổi giá trị kỳ vọng nào. Đặc tả NX195 TASK 1 R5 yêu cầu phát hiện bare bash “unless the same file prepends Git usr\\bin to $env:PATH before the call”; TASK 2 yêu cầu “inline synthetic fixtures (strings in the test, no fixture files)” và “flag every bad and pass every good fixture”. Các chuỗi sau khi ghép vẫn nằm trong test, hoàn toàn tổng hợp, và giữ nguyên từng byte so với base.

Giá trị cũ → mới: **giống hệt** ở cả 75 fixture của bốn rule và bốn fixture cú pháp. R5 vẫn có 14 bad / 9 good; riêng 11 chuỗi được đổi biểu diễn đều so byte bằng nhau, kể cả đường dẫn có khoảng trắng, PATH thêm muộn/nối sau/sai thư mục, full executable và batch. Nhãn, extension, kết quả hit/line/text của mọi rule không đổi. Số lời gọi assertion **17 → 17**; toàn bộ core năm rule và đoạn từ vòng lặp kiểm fixture tới cuối tệp nguyên byte. Allowlist vẫn rỗng.

Đối chứng chạy bằng `node /work/evidence/cifix41/verify-fixtures.mjs`, exit 0; script đánh giá trực tiếp khai báo fixture và core rule trước/sau trong VM rồi deep-compare đầu vào và kết quả. `fixture-equivalence.json` lưu hash theo rule, hash tệp không đổi và các source hit E10: **18 → 0** trong NX195. Đối chứng cũng bắt được lỗi chuyển đổi ban đầu ở ca `same line PATH prefix` (lỡ dùng đường dẫn dài thay đường dẫn ngắn); đã sửa đúng byte gốc trước lượt test cuối. Log thử sai được giữ trong bằng chứng, không tính đạt.

11 ca R5 đổi biểu diễn (mỗi chuỗi trước/sau có SHA-256 bằng nhau trong `fixture-equivalence.json`):

| Ca | Kỳ vọng bad cũ → mới | Đầu vào sau khi đánh giá |
|---|---|---|
| `late PATH` | `true` → `true` | Nguyên byte |
| `appended PATH` | `true` → `true` | Nguyên byte |
| `Git directory is not first` | `true` → `true` | Nguyên byte |
| `wrong bin subdirectory` | `true` → `true` | Nguyên byte |
| `commented PATH prefix` | `true` → `true` | Nguyên byte |
| `full executable` | `false` → `false` | Nguyên byte |
| `full process path` | `false` → `false` | Nguyên byte |
| `PATH prefix` | `false` → `false` | Nguyên byte |
| `PATH concatenation` | `false` → `false` | Nguyên byte |
| `same line PATH prefix` | `false` → `false` | Nguyên byte |
| `batch PATH prefix` | `false` → `false` | Nguyên byte |

NX20, E10, NX142 và JSON allowlist giữ nguyên SHA-256 so với snapshot đầu lượt; `fixture-equivalence.json` xác nhận. Không có thay đổi ngưỡng, skip, TODO, kỳ vọng hoặc điều kiện bỏ qua.

## Lệnh và kết quả

Chạy từ gốc repo, giữ cùng môi trường và preload. Nhật ký đầy đủ trong `/work/evidence/cifix41/`.

| Lệnh | Trước: đạt / hỏng / skip (exit) | Sau: đạt / hỏng / skip (exit) | Log |
|---|---|---|---|
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx20_hermetic_inputs.test.mjs` | 25 / 1 / 0 (1) | **25 / 1 / 0 (1)**, chỉ còn NX142 | `nx20-before.tap`, `nx20-after.tap` |
| `node --test tests/tools/script_hygiene.test.mjs` | 87 / 0 / 0 (0) | **87 / 0 / 0 (0)** | `hygiene-before.tap`, `hygiene-after.tap` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs` | 2 / 1 / 0 (1), ba miss | 2 / 1 / 0 (1), còn NX142 + NK1b | `e10-before.tap`, `e10-after.tap` |

NX195 quét 1.756 script tracked, năm rule đều 0 hit, 0 allowance, 0 stale row; Bash `5.2.15(1)-release`, concurrency cú pháp 4 và timeout 20 giây/tệp giữ nguyên. Không chạy game hoặc đo hiệu năng vì thay đổi chỉ ở dữ liệu test.

Lệnh selector (base là đúng snapshot gốc của hộp):

```sh
node /work/attach/primer/test_select.mjs --base fc158a04d93acaae3a2816cba4c0c9f23364dd79 --json --no-cache
timeout 1200s node /work/attach/primer/test_select.mjs --base fc158a04d93acaae3a2816cba4c0c9f23364dd79 --run
```

Selector chọn **39/1.450 tệp, full=no**; exit 1. Dòng nguyên văn:

```text
TEST_SELECT pass=541 fail=6 files=39 ms=862516 skip=22
```

`selection.json`, `selected.log`, `selected-results.json` và `selected-summary.txt` lưu kế hoạch, log thô, tổng kết và từng tên skip. Sáu ca hỏng nằm trong hai tệp: E10 một ca vì NX142 + NK1b; NX153 năm ca liên quan Git object lịch sử `63f855fcbf65622f42e717c4e9eb816a7bc91f84` không có trong hộp. Giữ các lỗi ngoài phạm vi này nguyên trạng.

Đã chạy `node /work/evidence/cifix41/replay-selected-failures.mjs`, exit 0: script dùng `classifyFailures` của công cụ nghiệm thu để dựng worktree tạm **đúng snapshot đầu lượt fc158a0**, chạy lại chỉ hai tệp hỏng bằng runner/cờ/nhóm tương ứng của selector rồi dọn worktree. Kết quả: **0 tệp mới hỏng, 2 tệp hỏng có sẵn, 0 chưa phân loại**; `selected-failure-classification.json` và log cùng tên lưu kết quả. Không dựng tổ tiên noibo hoặc bổ sung Git object lịch sử. Phân loại này là theo tệp; log trực tiếp trước/sau ở bảng trên chứng minh riêng NX20/E10 loại được finding NX195.

22 skip của selector gồm: hai lượt mapdata thiếu bộ input OSM/Overture; hai gate R0_OV/R0_ATTACH không đặt; bốn gate Pages/REL1 thiếu asset/storage Git; tám ca thiếu python+Pillow; sáu ca native macOS không chạy trên Linux. NX195 và NX20 trực tiếp đều **0 skip**. Các skip này có sẵn, không do bản sửa thêm vào.

## Phạm vi và bàn giao

Code commit: `a98b93a`. Chỉ ba tệp thay đổi: `tests/tools/script_hygiene.test.mjs`, `KNOWLEDGE.md`, `docs/CIFIX41_REPORT.md`. `git diff --check` đạt; kiểm scope, sáu Provides gốc NX195 và brand của mã/prose thêm đạt (0 finding), bằng chứng ở `scope-brands.json`. Hash đầu vào và phiên bản môi trường trong `baseline.json`; báo cáo/nhật ký/đối chứng đầy đủ ở `/work/evidence/cifix41/`. Không chạy toàn bộ suite, không cài gói, không đổi asset/pin hoặc tools/ai, không push/deploy.

Nghiệm thu bắt buộc sau commit bằng `node /work/attach/primer/accept_check.mjs --tag CIFIX41 --out /work/evidence/cifix41/accept.json` đạt exit 0: **`ACCEPT_SUMMARY ok=1 status=NO-GO fails=-`**, cây sạch, không lỗi/cảnh báo (`accept.log`, `accept.json`). Với trạng thái NO-GO công cụ không chạy lại test; bằng chứng thực thi là các lệnh trực tiếp, selector và đối chiếu base đã hoàn tất ở trên. Commit cuối chỉ hoàn thiện báo cáo; kiểm lại nghiệm thu sau commit lưu ở `accept-final.log`, `accept-final.json`. Trạng thái NO-GO giữ nguyên vì yêu cầu toàn bộ tệp NX20 xanh chưa đạt; finding NX195 đã hết và finding NX142 độc lập cần việc sửa riêng.

STATUS: NO-GO: NX20 còn finding NX142 độc lập có sẵn trên base fc158a0; hồi quy NX195 đã được loại khỏi census.
