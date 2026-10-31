# J14 — tái sinh mapdata đúng từng byte

Ngày: 2026-10-31 UTC / 2026-11-01 Việt Nam. Môi trường BOX, Node v24.21.0.
Base trong hộp: `bc6c50c48d7d618e86633ddb71692f013079da60` (snapshot `noibo`).

## Kết quả

Đã sửa generator; chạy `cd tools && node process_osm.mjs` tạo đúng **605.052 byte**
của `js/mapdata.js` đã commit. SHA-256 cả hai:

`d46ee4661d6eda89176df0f5f1d8015a1a04d9375938c6fe9b23c0d9d61d9fe0`

Kiểm thử mới thất bại trên generator base và đạt sau sửa. Không đổi byte nào của
`js/mapdata.js`, không sửa dữ liệu đường đã duyệt. Không thay tệp trong các phạm vi
CD9, A5/A6, LIFE2, câu cá/thả diều hoặc CITYX. Không cài gói, không push/deploy.

## Tái hiện và nguyên nhân

Đã chép 14 tệp `osm_*.json` và `ov_buildings.csv` từ `/work/attach/osm/` vào
`tools/`, kiểm gitignore và lưu kích thước/SHA-256 từng input. Tổng 34.793.986 byte;
không commit input. Chạy generator gốc đúng lệnh §7 KNOWLEDGE, không tải lại dữ liệu.

Output gốc có SHA-256
`9321e7e7220b05bf82ec8adecfbc9cba8739103eddc3a45788a296a16df299c4`, đúng kết quả J4.
Chỉ `ROADS_DT` khác; 22 export còn lại giữ từng byte, số đường vẫn 1.427. Có hai lỗi:

1. **Khuôn viên bị dùng như footprint nhà.** `process_osm` §3c truyền toàn bộ
   `Object.values(LM_POLY)` cho `capWidths`. Polygon `bvviettiep` là hợp khuôn viên
   Bệnh viện Việt Tiệp và bãi xe, không phải đường bao một tòa nhà. Bước kẹp theo
   địa danh tính khoảng cách tới ranh đó rồi thu hẹp đúng ba đường quanh bệnh viện.
   Probe áp từng polygon riêng lên mặt cắt đã commit xác nhận chỉ `bvviettiep`
   tạo ba sai lệch dưới đây. Builder bệnh viện đã lùi nhà/rào theo mặt cắt phố;
   ranh khu đất không phải lý do để sửa các mặt cắt đã duyệt.
2. **Thứ tự key khác giữa hai chế độ sinh.** Full generation ghi
   `id,name,traffic,c,pts,…`; bản đã commit có `c,pts,w?,sw?,sp?,id,name,traffic`,
   đúng cách D16 `--traffic-only` giữ hình học rồi nối metadata. Cả 1.427 object
   đổi thứ tự key dù chỉ ba object đổi giá trị. Đây là thứ tự chèn key tất định,
   không phải thứ tự Map ngẫu nhiên hay lỗi locale/rounding.

| OSM way / phố | Đã commit, giữ sau sửa (`w/sw`, m) | Generator base (`w/sw`, m) |
| --- | --- | --- |
| 174415363 — Nhà Thương | 9 / 2,9 | 7,7 / 2 |
| 242306171 — Trần Nguyên Hãn | 12,1 / 5,5 | 10 / 3,5 |
| 399882621 — Hai Bà Trưng (Cát Dài) | 13,4 / 6,5 | 13,4 / 3,5 |

Hai lượt chạy generator base độc lập (trực tiếp và trong test) cho cùng SHA lệch.
Đầu vào đính kèm tái hiện chính xác J4; không cần giả thuyết input OSM/Overture khác
để giải thích lỗi. Không có bằng chứng buộc phải kết luận ai đã sửa tay mapdata.

## Lịch sử và giới hạn truy vết

Đã dùng `git log --all` cho mapdata/generator/street_fit/landmark_polys,
`git log -S bvviettiep`, `git log -S traffic-only`, và `git blame` cho mapdata cùng
hai bước xử lý. Hộp chỉ có **một root commit** `bc6c50c`; không shallow, không remote,
`git fsck --no-reflogs --unreachable` không tìm được object lịch sử khác. Mọi blame
đều về snapshot này. Vì vậy **không thể nêu SHA commit gốc gây phân kỳ trong hộp**.

Nguồn lịch sử còn trong KNOWLEDGE: mục **2026-10-21 “BV Việt Tiệp ≠ Cung VH Việt
Tiệp”** ghi rõ thêm `LM_POLY.bvviettiep` 26 đỉnh/3,76 ha, giữ 19 khóa cũ, và
“KHÔNG sinh lại buildings_real/mapdata/landuse_data”. Mục **2026-10-25 D16** cùng
nhánh `--traffic-only` giải thích thứ tự metadata. Đây là mốc tài liệu và bằng chứng
code; không coi chúng là bằng chứng về một SHA lịch sử không có trong checkout.

## Thay đổi và quy tắc phòng tái diễn

- `tools/process_osm.mjs`: loại **riêng ranh khuôn viên `bvviettiep`** khỏi polygon
  dùng kẹp mặt cắt; giữ các bước đo Overture/khớp tim và ràng buộc địa danh cũ.
  Xuất thứ tự key hình học rồi metadata. Có chú thích J14/ngày/lý do; không dùng
  giá trị bề rộng hardcode hay đọc mapdata cũ để làm output.
- `tests/mapdata_repro.test.mjs`: chép generator thật, dependency và input vào cây
  tạm riêng; chạy lệnh thường từ `tools/` khi đủ input. Không chép mapdata vào cây
  sinh, nên không thể đạt bằng việc giữ lại output cũ. So sánh Buffer nguyên vẹn,
  báo offset/SHA khi lệch, dọn cây tạm cả khi lỗi. Thiếu bất kỳ input ngoài Git
  nào thì SKIP kèm danh sách; lỗi input hiện hữu/generator phải thất bại.
- `KNOWLEDGE.md` §7: ghi nguyên nhân và lệnh kiểm. Mỗi lần đổi generator, dependency
  hoặc input phải chạy kiểm tái sinh và duyệt diff có chủ đích. Thêm khuôn viên vào
  `LM_POLY` phải xét các consumer; không mặc nhiên dùng ranh khu đất làm tường nhà.
  SKIP do thiếu input không phải bằng chứng tái sinh đạt.

## Kiểm chứng

| Kiểm tra | Kết quả |
| --- | --- |
| Lệnh thường, generator base | Exit 0; output lệch đúng J4, SHA `9321e7e7…` |
| Test mới trên generator base chưa sửa | **FAIL như yêu cầu**, exit 1; lệch từ byte 183161 |
| `node --test --test-reporter=tap tests/mapdata_repro.test.mjs tests/j4_water.test.mjs` sau sửa | **7/7 PASS**, 0 fail/skip; mapdata nguồn giữ nguyên |
| Lệnh thường sau sửa, chạy trực tiếp trong `tools/` | Exit 0; đồng nhất từng byte; `git diff --exit-code -- js/mapdata.js` = 0 |
| Fixture thiếu toàn bộ / thiếu một phần input | Mỗi lượt exit 0, đúng 1 SKIP, nêu tệp thiếu |
| Fixture đủ tệp nhưng `osm_coast.json` hỏng | Exit 1, 0 SKIP, báo generator lỗi; mapdata nguồn giữ nguyên |
| `node --check` generator/test; `git diff --check` | Đạt |

Không chạy Chrome vì output/runtime giữ nguyên từng byte và không có kết luận
“bề rộng đã commit sai, generator base đúng” cần ảnh trước/sau. Không có thay đổi
server/SQL, nên không có kiểm tra PostgreSQL cần chuyển cho Claude.

## Bằng chứng

Tại `/work/evidence/J14/`, dữ liệu/log nén gzip, dưới giới hạn 50 MB:

- `inputs.json.gz`, `pipeline-base.json.gz`: định danh bộ input và dependency.
- `history.txt.gz`, `mapdata-blame.txt.gz`, `knowledge-provenance.txt.gz`: truy vết.
- `base-comparison.json.gz`, `base-diff-summary.json.gz`, `base.diff.gz`,
  `polygon-probe.json.gz`, `cap-recheck.json.gz`: sai khác và probe nguyên nhân.
  `cap-recheck` áp lại bước kẹp lên mặt cắt đã commit để chẩn đoán, không phải log
  của toàn bộ lượt sinh và không dùng số thống kê đó để đánh giá bản đồ mới.
- `mapdata.{committed,base-generated,fixed-generated}.js.gz`,
  `{base,fixed}-generator.log.gz`, `fixed-comparison.json.gz`: output/log thô.
- `test-*.tap.gz`, các `*-result.json.gz`, `test-input-skips.json.gz`: test base,
  sau sửa và nhánh thiếu/hỏng input. `final-checks.json.gz`: commit và kiểm cuối.

## Owner/Claude decision

Không đề nghị đổi bề rộng đường hoặc mapdata. Để điền **SHA lịch sử chính xác**,
Claude cần chạy các lệnh log/blame trên repo host còn đầy đủ lịch sử, tập trung vào
lần thêm `LM_POLY.bvviettiep` ngày 21/10 và D16 `--traffic-only`; hộp không cung cấp
được phần lịch sử đó.

Generator có cảnh báo đất/biển `vịnh (bắc Cát Bà): land=1 *** SAI ***` **cả trước
và sau sửa**. Đây là cảnh báo base ngoài J14; mask và mọi byte mapdata vẫn giữ
nguyên. Không tính exit 0 của generator là bằng chứng đã sửa cảnh báo địa hình.

STATUS: GO
