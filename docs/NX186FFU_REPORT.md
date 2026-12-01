NX186FFU — tính tương thích đường dẫn của kiểm thử startup

Base ghim: `4143ff6bf421781a48adf270fba642dfca507283`. Nhánh: `mac/NX186FFU`.
Môi trường: `darwin arm64`, Node `v24.22.2`. Bằng chứng nằm tại
`/Users/macstudio/hp-world-work/jobs-out/NX186FFU` (gọi là E).

Điều kiện đầu vào đạt: đúng một khai báo `export async function runRingEnvProbe`
và có nguyên tên ca kiểm thử startup được yêu cầu. Base thực tế đã chuẩn hóa
khóa lưu bằng `split(String.fromCharCode(92)).join('/')`; lệnh kiểm thử đích trên
base đạt 20/20. Vì vậy không ghi nhận lỗi Windows cũ còn tái hiện trên base ghim.

Thay đổi mã duy nhất ở `tests/qa/nx186_ring_env_probe.test.mjs`: tạo thư mục
`probe` và tra cứu cả hai khóa bằng `path.join`, giữ nguyên đường dẫn thật do
fake `save` nhận. Thay kiểm tiền tố bằng một assertion so sánh chính xác toàn bộ
danh sách tệp `T1-startup.json`, `T0-startup.json` trong `<out>/probe/`.
Các assertion về console, lỗi trang, request, GLB và snapshot vẫn được giữ.
Không thay đổi tool hoặc đầu ra chạy thật. Ngoài WRITE_SET chỉ thêm báo cáo này
theo yêu cầu; bản sao cùng nội dung được ghi vào E.

Kiểm chứng đã hoàn tất:

| Kiểm tra | Base ghim | Sau sửa |
| --- | --- | --- |
| `node --test --test-concurrency=1 tests/qa/nx186_ring_env_probe.test.mjs` | 20 đạt, 0 hỏng | 20 đạt, 0 hỏng |
| Hồi quy guard, cả `path.posix.join` và `path.win32.join` | 2 đạt, 2 hỏng | 4 đạt, 0 hỏng |
| `git diff --check` | — | Đạt |

Hồi quy mới là `E/startup_path_guard_regression.mjs`, lấy nguyên callback ca
startup từ tệp nguồn được chỉ định và chạy trong tiến trình CPU riêng. Mỗi kiểu
đường dẫn có một ca hợp lệ và một ca tiêm thêm `unexpected-startup.json` dưới
thư mục probe. Ca tiêm yêu cầu oracle từ chối tên tệp thừa. Base chấp nhận nên
hai ca hồi quy hỏng với `Missing expected rejection`; assertion mới bắt đúng
lỗi và cả bốn ca đạt. Đây là bằng chứng fails-on-base cho độ nhạy guard mới,
không phải tuyên bố lỗi phân cách cũ còn tồn tại trên base ghim.

Lệnh tái hiện hồi quy (chạy từ gốc worktree, mỗi lệnh có timeout 30 giây):

```sh
timeout 30s node /Users/macstudio/hp-world-work/jobs-out/NX186FFU/startup_path_guard_regression.mjs /Users/macstudio/hp-world-work/jobs-out/NX186FFU/base-nx186_ring_env_probe.test.mjs
timeout 30s node /Users/macstudio/hp-world-work/jobs-out/NX186FFU/startup_path_guard_regression.mjs tests/qa/nx186_ring_env_probe.test.mjs
```

Log: `E/base-targeted.log`, `E/targeted.log`, `E/regression-base.log`,
`E/regression-fixed.log`. Diff mã trước khi thêm báo cáo:
`E/source-diff-stat.txt`, `E/source.patch` — một tệp, thêm 6 dòng, bớt 4 dòng.
Không chạy trình duyệt hoặc GPU. Hai kiểu đường dẫn được kiểm bằng thư viện
đường dẫn; không tuyên bố đã chạy hệ điều hành Windows hoặc Linux thật.

Bộ chọn bắt buộc chạy đúng base ghim, chọn 38/1527 tệp sau khi có báo cáo,
`full=no`. Không chạy toàn bộ suite. TMPDIR được đặt dưới E để giữ cache và
tệp tạm trong phạm vi job. Lệnh thực tế, timeout 900 giây:

```sh
TMPDIR=/Users/macstudio/hp-world-work/jobs-out/NX186FFU/tmp timeout 900s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 4143ff6bf421781a48adf270fba642dfca507283 --run
```

```text
TEST_SELECT pass=599 fail=14 files=38 ms=480123 skip=10
```

Đã chạy lại đúng 14 ca hỏng trên tracked tree khớp hoàn toàn base ghim,
kiểm bằng `git diff --exit-code 4143ff6bf421781a48adf270fba642dfca507283`.
Cả 14 ca hỏng lại với nội dung thông báo lỗi trùng nhau, sau khi chuẩn hóa tên
thư mục tạm. Phân loại `base/env` theo quy tắc nghiệm thu của job:

| Tệp | Số ca base/env | Lỗi trên cả base và bản sửa |
| --- | --- | --- |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | Không có `prctl` trên host |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | Supervisor yêu cầu Linux, `/proc`, `prctl` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | Cùng supervisor Linux và chờ startup không đạt |
| `tests/v2/g16a_ingestion.test.mjs` | 1 | Byte sinh lại của `content/v2/so16/art.json` không khớp |
| `tests/v2/nx46_so_release_metadata.test.mjs` | 1 | Cùng byte đầu ra `content/v2/so16/art.json` không khớp |
| `tests/pages/build_pages.test.mjs` | 2 | Kế hoạch phát hành báo lỗi source-context; ca dry-run dùng stub trả mã 1 thay vì 2 |

Bằng chứng đối chiếu: `E/compare_selected_base.mjs`, `E/base-selected.log`,
`E/base-selected-0.log` đến `E/base-selected-2.log`,
`E/base-selected-results.json`, `E/base-failure-comparison.json` (14/14 trùng).
Log selector đầy đủ: `E/test-select.log`. Sau đối chiếu, tệp test và báo cáo
đã được khôi phục; lượt kiểm cuối đạt 20/20 và hồi quy đạt 4/4, không skip:
`E/targeted-final.log`, `E/regression-final.log`.

STATUS: GO
