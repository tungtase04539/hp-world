J2FF đã thực hiện phương án (b): bỏ toàn bộ `TITLE_COUNT_*`, chỉ nhận tên đường đầy đủ trong nhánh danh xưng viết thường sau ngữ cảnh địa chỉ và số nhà. Mã chính đã commit tại `34fc43d`; công cụ đối chiếu lịch sử được bổ sung tại `a885b2e`. Chưa đủ bằng chứng để chốt nghiệm thu vì BOX không có commit `3df64070`; kiểm tranh khóa PostgreSQL 17 được để lại cho Claude theo đúng lane cuối.

Đầu vào thực tế là snapshot BOX `7aab166b6c22af09de98448d5539baf6d8a6df9d` trên nhánh `main`, không có object `fecb0e4d`, `d372efba` hoặc `3df64070`. Node 24, dependency server có sẵn, PGlite. Không cài gói, không tải dữ liệu ngoài, không Docker, không tác tử con, không push/deploy. Bằng chứng tại `/work/evidence/J2FF/`; nhận diện đầu vào ở `base-identity.json`.

Danh mục gồm toàn bộ 202 tên phân biệt của `STREETS.n`/`ROADS_DT.name`/`ROADS_REGION.name` trong mapdata hiện có và 546 tên đường Việt Nam tự biên soạn trong `data/vietnam_streets.txt`. `tools/gen_filter_streets.mjs` sinh module dùng chung 34.484 byte, 819 khóa bỏ dấu/viết thường, tính cả dạng có/bỏ tiền tố đường–phố và bí danh trong ngoặc. Header ghi nguồn; không sao chép bộ dữ liệu bên thứ ba. Mã chat chỉ nạp danh mục nhỏ, không nạp hình học mapdata.

Tra cứu khớp toàn bộ token của tên, chấp nhận không dấu và teencode như `o 12 ba trjeu`, `o 12 b4 trj3u`. Bản có dấu được giữ để không coi `cô bác` là `Cô Bắc`, hoặc `bác sơn tường` là `Bắc Sơn`. Tên viết hoa và các dấu hiệu địa chỉ độc lập như ngõ/số nhà giữ quy tắc cũ. Danh mục hữu hạn không bao phủ mọi phố quốc gia; lời nói trùng nguyên tên đường vẫn có thể mơ hồ.

Hai điểm của đề cũ cần diễn giải theo quyết định (b): `Anh Dũng` không có trong snapshot đường trung tâm hiện tại, nên danh mục bổ sung ghi rõ nguồn là tên đường chủ dự án nêu đích danh. `Anh Bình/Linh/Thu/Cảnh/Phú` không có nguồn tên đường trong hai danh mục; năm câu thường tương ứng nay được qua. Không thêm tên đường giả để giữ kỳ vọng heuristic cũ. Các địa chỉ thật bắt buộc, gồm `ở 7 anh dũng`, `ở 15 chu văn an`, `nhà tớ ở 7 anh dũng`, `o 12 ba trieu`, `ở 45 ông ích khiêm`, `số 3 lê lợi`, đều block + flag.

| Kiểm tra | Kết quả | Bằng chứng |
|---|---|---|
| 8 câu còn lỗi + 56 câu thường mới | Base 26 đạt/38 lỗi; sau sửa 64/64 đạt | `new-regressions-before.tap`, `j2ff-first.tap` |
| Toàn bộ `safety_filter_j2.test.js` | 164/164 đạt; quan sát lời gọi thật `flagReport` và `addStrike` | `j2ff-first.tap` |
| Toàn bộ `safety_filter*.test.js`, nối tiếp | Base 146/146; sau sửa 215/215 | `safety-before.tap`, `safety-after.tap` |
| Speed gate gốc | Đạt p99 <1 ms, mean <0,3 ms; không sửa ngưỡng | `safety-after.tap` |
| F2 pre-screen | 36 chuỗi support/2.110 chuỗi, 0 miss; reload/biến thể/giới hạn độ dài đạt | `safety-after.tap` |
| F2 gateway, HELLO final read, cổng tuổi | 26/26 đạt trên PGlite: 5 + 17 + 4 ca; thêm 1 ca tranh khóa PG17 skip đúng môi trường | `j2-integration-summary.json`, `server-full.tap` |
| Corpus | Không đổi verdict: 830/832 câu thường qua, bắt 657/668 câu xấu | `diff-classification.json`, `safety-after.tap` |
| Generator và default filter lists | `--check` đạt | `gen_filter_streets.mjs`, `filter_sync.mjs` |
| Đóng gói module mới | Manifest chọn cả hai module; kiểm nội dung đạt; Docker đã COPY cả `js/shared/` | `new-module-packaging.json` |
| Suite đóng gói hiện có | 26 đạt/1 lỗi/3 skip; lỗi dry-run thiếu ASSETS_SHA/âm thanh, tái hiện trên base | `pages-packaging.tap`, `pages-base-meta.json`, `pages-base-dry-run.log` |
| Toàn bộ server/PGlite | **1.087 đạt / 1 lỗi / 16 skip**, tổng 1.104 test; 29 phút 20 giây, exit 1 | `server-full.tap`, `server-full-meta.json`, `suite-summary.json` |

Lượt server đã gặp lỗi `/probe` tại `server/test/ops_netprobe.test.js:62`: socket phía client đã đóng nhưng `stats().open` còn 1, kỳ vọng 0. Chạy lại ca này với bộ lọc nguyên bản `7aab166` cho đúng lỗi đó. Test, mã netprobe và helper server không đổi; loader chỉ phủ module bộ lọc bằng nguồn Git cũ, có log hash chứng minh đã nạp. Bằng chứng: `netprobe-base.tap`, `netprobe-comparison.json`, `baseline-overlay-loaded.jsonl`. Không sửa lỗi ngoài phạm vi hoặc nới assertion.

Đối chiếu thực với **base BOX `7aab166`**, corpus + mọi literal tĩnh `safety_filter*` + các câu mới: 2.110 chuỗi, 49 khác biệt. Có 48 chuyển block+flag sang pass: 8 câu còn lỗi, 30 câu mới, 5 tên không có nguồn, 4 tên thiếu/hậu tố sai và 1 phân biệt dấu. Câu `o 12 co bac` vốn đã block+flag do luật scam; nay thêm lý do address. Không có đổi verdict trong corpus, không có đổi `support`, không đổi wordlist. JSON nén `filter-diff-box-base.json.gz` lưu đủ before/after cho cả chuỗi không đổi; bản `filter-diff-box-base-summary.json` giữ mọi khác biệt và hash. `diff-classification.json` phân loại từng thay đổi. Tự đối chiếu công cụ với commit đã sửa cho 0 khác biệt (`filter-diff-tool-selfcheck-summary.json`, bảng đầy đủ trong `.json.gz`).

`filter-diff-3df64070.json` ghi `baseAvailable:false`, exit 2. Không dùng projection hoặc base BOX thay cho phép so lịch sử được yêu cầu. Trên kho có object gốc, Claude cần chạy `node server/scripts/filter_verdict_diff.mjs --base 3df64070 --out <results>/filter-diff-3df64070.json` và kiểm mọi khác biệt. Công cụ nạp mã, dependency JS và wordlist của chính commit cũ trong process riêng; không checkout hoặc sửa cây làm việc.

`js/mapdata.js`, `server/src/game/gateway.js`, kiểm PG lock, kiểm HELLO final read, cổng 16+, F2 gateway và pre-screen test đều byte-identical với base BOX (`protected-files.json`). Hàm `maySelfHarm` và wordlist cũng không đổi (`selfharm-preserved.json`). Không thay tx HELLO `BEGIN / SELECT accounts FOR UPDATE / SELECT sanctions / COMMIT`. Claude cần chạy `server/test/j2_hello_final_lock_pg.test.js` trên PostgreSQL 17 thật, với `TEST_DB_URL` trỏ fixture `hp_test` ở loopback cổng 18000–18019; PGlite không chứng minh được thứ tự snapshot khi chờ khóa.

Các kiểm PostgreSQL-only bị skip trong full run để Claude chạy ngoài BOX: `j2_hello_final_lock_pg.test.js` và `pg_boot.test.js` dùng `TEST_DB_URL`; `prod_migration_plan.test.js` dùng `PROD_PREVIEW_TEST_DB_URL`; `supabase_db.test.js` dùng `D14_TEST_DB_URL`. Chỉ dùng fixture dùng một lần theo ràng buộc trong từng test. 12 skip còn lại cần uWS native (8), Docker Compose (1), Windows PowerShell/ACL (2), hoặc HTTPS thật của Siteverify (1). Danh sách tên đầy đủ nằm trong `suite-summary.json`; không tính skip là đạt.

Kết quả cuối đã kiểm lại generator, đồng bộ default wordlist, `git diff --check` và sự bất biến của các tệp được bảo vệ. Runtime không đổi kể từ commit đã chạy test; các commit sau chỉ hoàn thiện công cụ đối chiếu và báo cáo. Không cần chạy game/đo GPU cho thay đổi bộ lọc thuần ESM này.

STATUS: NO-GO: chưa có đối chiếu trực tiếp 3df64070 và kiểm khóa PostgreSQL 17; full server còn lỗi /probe đã tái hiện trên base.
