G8KHO1 — mốc `noibo d3c5d36784496212f403b83d2b726b9516199765`, mã và fixture `8dad040014562c781b251392b1d14467e2039fb8`, `OUT=jobs-out/G8KHO1`, `V2_DEFAULT=false`.
Xe mẫu nấu 1 phần từ 3 thô/2 phần còn 2 thô/3 phần, ví vẫn 150.000 đ sau khi gửi lại, tải lại solo và kết nối lại HTTP/PGlite. Ba trong tám món có thực đơn khớp, năm món còn lại giữ kho. Hợp đồng ghi/đọc cho G21KHO1 ở `docs/v2/G8_RAW_INGREDIENTS.md`. G21KHO1 phụ trách chuyển và chứng nhận dữ liệu.
Trên noibo, lệnh nấu trả `bad_request`. Sáu tệp chạy nối tiếp bằng `node [--import ./tests/net/register.mjs] --test --test-concurrency=1 <tệp>` đạt 74/74 trong 12 lượt. Hai chủ, hủy, thiếu nguyên liệu, hoàn tác và phát lại đều đạt. Chrome VI/EN đạt 2/2, hồi quy G21 đạt 34/34.
`node tools/ci/test_select.mjs --base noibo --json --no-cache` chọn cùng 677/2069 tệp. Lượt `--run --concurrency 1 --test-timeout 225000` chạy 676 tệp, cách ly 1 trên Mac. Trong 31 ca đỏ ban đầu, 13 đạt khi chạy lại và 18 thuộc base hoặc môi trường. Đối chiếu từng tệp ở `OUT/continuation/selector-triage.tsv`.
## Test oracles updated

- `tests/v2/i1a_offgraph.test.mjs:22` đổi SHA-256 `a65c6bffeb3cbfb239882025ea3d5cc623b98ba27c3a6806711a0b778b8ef3d6` → `eb1b39d4c317d9a18bd0bb5b24c220f2ed05b567646fb1b2b9a42ba2d1cffd73` theo G8KHO1 mục 2, bộ luật G8 nhận lệnh nấu và trả kho cho chủ.
- `server/test/v2_migrate.test.js:124` đổi `cart.ingredients` từ `undefined` → `0` theo G8KHO1 mục 1, holder cũ thiếu trường đọc số dư 0. Bộ kiểm G21 vẫn ghim `no_target:ingredients`.

STATUS: GO
