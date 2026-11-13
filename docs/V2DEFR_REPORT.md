# V2DEFR — báo cáo 13/11/2026

**NO-GO tại PRECONDITION bước 2.** Ref đầu tiên tồn tại, `fix/V2DEF`, trỏ tới sai commit và sai subject. Theo yêu cầu “first hit wins” và “any failure ⇒ NO-GO at once”, không chọn nguồn tiếp theo, không merge và không thực hiện TASK 1–6.

## Phiên bản và bằng chứng

| Mốc | Giá trị |
|---|---|
| Nhánh riêng | `mac/V2DEFR` |
| BASE ghim, cũng là HEAD code được kiểm tra | `1ef4eefdf9c991b07126d61dbf5ede1379a3a974` |
| SRC đầu tiên tồn tại | `fix/V2DEF` |
| SRC thực tế | `d05b30ab25d4f1cdb481c4381459d480289bbbba` |
| SRC bắt buộc | `01663db66adf581b914a361ff1de67a7dfdda510` |
| Subject SRC thực tế | `merge(SC07FU): sửa hành lang cổng trường + giữ nguồn chữ vào noibo` |
| Subject bắt buộc | Bắt đầu bằng `V2DEF:` |
| M | Không có; chưa merge |

`git status --porcelain` ban đầu rỗng. `git rev-parse --verify 'fix/V2DEF^{commit}'` thành công, nên đây là first hit; cả SHA và subject đều không đạt. Quan sát chỉ đọc cũng thấy `mac/V2DEF` trỏ tới SHA bắt buộc, nhưng không dùng ref này để vượt quy tắc ưu tiên. Không sửa ref chia sẻ, không fetch hoặc dùng mạng.

Bằng chứng ở `/Users/macstudio/hp-world-work/jobs-out/V2DEFR/precondition.log` và `precondition.json`. HEAD code trong bảng là mốc trước commit chỉ chứa báo cáo; SHA commit báo cáo được lưu riêng trong `commit.json`.

Đã đọc `CLAUDE.md` và các mục G0a/G0b, kiểm thử tự động của `KNOWLEDGE.md`. KNOWLEDGE.md giữ nguyên theo read-only của task.

## TASK 1–6 và A0–A6

| Gate | Kết quả | Bằng chứng / lý do |
|---|---|---|
| A0 PRECONDITION bước 1 | PASS | BASE đúng ghim; cây ban đầu sạch; nhánh riêng |
| A0 PRECONDITION bước 2 | FAIL | SRC đầu tiên sai SHA và subject; `precondition.log` |
| A0 bước 3–4, REQUIRES | NOT_RUN | Dừng ngay tại bước 2, không merge |
| A1 census delta | NOT_RUN | Precondition chưa đạt |
| A2 failing-first và test cuối | NOT_RUN | Chưa có cây M; không viết test hoặc sửa code |
| A3 packaging, ops_static, image probe | NOT_RUN | Precondition chưa đạt |
| A4 G-PUB | NOT_RUN | Chưa sửa manifest; không có kết quả public build mới |
| A5 regression, selector, flip | NOT_RUN | Precondition chưa đạt |
| A6 phạm vi báo cáo | PASS | Chỉ thêm `docs/V2DEFR_REPORT.md`; không tạo worktree tạm |
| A6 deliverable đầy đủ | FAIL | Chưa merge V2DEF; TASK 1–6 và gates chưa thực hiện |

`TEST_SELECT`: NOT_RUN do PRECONDITION FAIL; không có footer TEST_SELECT và không dựng số liệu. Không chạy full suite. Không có `base-red.tap`, patch lật mặc định, `inert.json`, `server_image.json` hoặc `public_v2.json` mới.

Packaging, 5 ca OFF, public rows, G-PUB table, flip totals và kiểm chứng V2DEFb đều chưa được thực hiện hoặc chứng nhận. Không phân loại lỗi đầu vào này là base/env của test. Không có incidental edit.

## V2DEFR (2026-11-13)

Ref đầu tiên tồn tại không đồng nghĩa đúng artifact được ghim. Quy tắc first hit cùng kiểm SHA/subject phải được áp dụng trước merge; nguồn thứ hai đúng SHA không tự cho phép bỏ qua lỗi ở nguồn thứ nhất. Cần sửa ánh xạ nguồn đầu vào hoặc thay đổi rõ quy tắc chọn nguồn trước khi chạy lại job.

Chỉ commit báo cáo trên nhánh riêng, với trailer được yêu cầu. Không push, deploy, Docker, cài đặt, tải xuống, khởi động dịch vụ, dùng GPU hoặc agent con. Self-review ở `/Users/macstudio/hp-world-work/jobs-out/V2DEFR/self_review.md` giữ FAIL bắt buộc và kết luận NO-GO.

STATUS: NO-GO: PRECONDITION bước 2 — first hit fix/V2DEF là d05b30ab25d4f1cdb481c4381459d480289bbbba, không phải 01663db66adf581b914a361ff1de67a7dfdda510; subject không bắt đầu V2DEF:.
