# NQ05FU — Chỉnh câu lịch sử và kiểm tra sổ nguồn

Baseline: `05f4154261bde435cab7aa402e7ed420ece39f17`. Kiểm tra tiền điều kiện bằng nội dung tệp: đủ `history.json`, `plaques.json`, `captions.json` và `nq05_content.test.mjs`; schema lần lượt là `nq.history/1`, `nq.plaques/1`, `nq.captions/1`, test có kiểm tra `nq.history/1`. Có 15 mốc lịch sử. Bản nhận vào đã dùng câu “được ghi nhận trong giai đoạn 1985–1990”, không còn cụm “niên đại còn cần đối chiếu” nêu trong đề.

Candidate chỉ sửa bốn tệp trong WRITE_SET:

- `content/nq/history.json`: câu VI của `m1985_labour_second` là “Huân chương Lao động hạng nhì ghi dấu những năm 1985 và 1990 của nhà trường.” (76 ký tự, giới hạn 160); EN tương ứng: “The Second Class Labour Order marks the years 1985 and 1990 in the school's history.” Giữ cặp `{vi,en}`, `conf: M`, `year: 1985`, `yearEnd: 1990`, `ownerOk: 2026-11-12`, `ownerQ: 5.1a` và toàn bộ trường khác.
- `docs/nq/SOURCES.md`: thêm dòng xác nhận không mốc nào dựa vào URL chết trong `sources`, H03/H04/H06 chỉ dùng cho fixture, H04 đã được ghi nhận báo không tìm thấy. Đồng bộ ghi chú nội bộ về cách trình bày hai năm.
- `tests/nq/nq05_content.test.mjs`: mỗi mốc phải có ít nhất một nguồn có URL nằm trong bảng SOURCES; giữ kiểm tra mọi URL nguồn của mốc và nhân vật đều được đăng ký. So khớp URL đầy đủ trong bảng thay cho tìm chuỗi con.
- `docs/NQ05FU_REPORT.md`: báo cáo này.

| Kiểm tra | Baseline | Candidate |
| --- | --- | --- |
| `node --test --test-concurrency=1 tests/nq/nq05_content.test.mjs` | 12 đạt, 0 hỏng, 0 skip/todo | 12 đạt, 0 hỏng, 0 skip/todo; gồm chống chép chín từ |
| `node tools/check_i18n_content.mjs --ci` | Exit 0; 322 tệp, 167 findings, OK | Exit 0; 322 tệp, 167 findings, OK; đầu ra giống baseline |

Đối chứng riêng ca kiểm tra nguồn: dữ liệu nguyên vẹn đạt; khi xóa toàn bộ nguồn của một mốc trong bộ nhớ, ca cũ trên baseline vẫn đạt còn ca mới từ chối đúng mốc đó. Cả ba kết quả đúng kỳ vọng, không sửa dữ liệu trong repo; xem `source-assertion-controls.json` và các log đối chứng.

Kiểm tra mở rộng theo primer: `node /work/attach/primer/test_select.mjs --base 05f4154261bde435cab7aa402e7ed420ece39f17 --run`, chọn 59/1591 tệp. Kết quả thực tế (exit 1):

```text
TEST_SELECT pass=800 fail=14 files=59 ms=1698024 skip=20
```

Năm tệp hỏng cũng hỏng khi chạy lại trên baseline: `tests/v2/g16a_ingestion.test.mjs`, `tests/v2/nx46_so_release_metadata.test.mjs`, `tests/v2/nx48_asset_manifest.test.mjs`, `tests/qa/nx153_telemetry.test.mjs`, `server/test/nx152_workers.test.js`. Đối chiếu bằng `classifyFailures` của `/work/attach/primer/accept_check.mjs`: 0 tệp lỗi mới, 5 tệp lỗi có sẵn, 0 chưa phân loại; xem `baseline-failure-summary.json`. 20 skip thuộc các test có sẵn; test NQ05 sửa trong lượt này không có skip/todo.

Đối chiếu cấu trúc JSON xác nhận chỉ hai câu VI/EN của mốc được sửa. Cả 15 mốc đều có nguồn đăng ký; không mốc nào dùng H03/H04/H06 trong `sources`. Không truy cập mạng ngoài, không cập nhật fixture; trạng thái URL là ghi nhận đã có trong sổ nguồn, không phải kiểm tra truy cập mới. 167 findings i18n có sẵn ngoài phạm vi NQ05FU.

Nghiệm thu sau commit: `node /work/attach/primer/accept_check.mjs --tag NQ05FU --no-tests --out /work/evidence/nq05fu/accept-check.json`. Dùng cờ `--no-tests` vì nhóm 59 tệp đã chạy trên cùng nội dung mã và cả năm tệp hỏng đã được đối chiếu với base; bước cuối chỉ kiểm tra báo cáo và trạng thái commit. Danh sách test được chọn sau khi thêm báo cáo vẫn đúng 59 tệp đã chạy; phạm vi bốn tệp được kiểm tra riêng trong `scope-check.json`. Log và JSON nghiệm thu nằm trong thư mục bằng chứng.

Bằng chứng lưu tại `/work/evidence/nq05fu/`: bản nội dung gốc, `precondition.json`, `baseline-content.tap`, `candidate-content.tap`, `baseline-i18n.log`, `candidate-i18n.log`, `content-invariants.json` và nhật ký kiểm tra theo primer.

STATUS: GO
