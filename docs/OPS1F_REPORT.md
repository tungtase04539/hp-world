# OPS1F — vòng sửa và nghiệm thu OPS1, 06/11/2026

Máy chủ production giữ OFF. Phạm vi chỉ sửa kiểm thử CRLF, bảo vệ fixture và hoàn tất đối chiếu suite; không đổi client, `js/mapdata.js`, script backup legacy, catalog hay mã production. Không gọi Docker/PowerShell, mở tunnel, push/deploy hoặc ghi production. Các kiểm HTTP trong suite chỉ dùng server test cô lập trên loopback và DB tạm.

## Mốc đối chiếu và giới hạn đầu vào

- Yêu cầu ghi base `rv/OPS1` / `box/OPS1 9c972612`; hộp thực tế cấp một commit `be0acf61b8a3a8f23b2eebccd565af76dc7e092a` (`base`). Snapshot nguyên trạng được giữ ở `/work/ops1f-base`, dependencies có sẵn được dùng chung. Không tự tạo lịch sử thiếu.
- Đã đọc `/work/attach/primer/PROJECT_PRIMER.md`, `CLAUDE.md`, phần OPS1/CRLF trong `KNOWLEDGE.md` và `docs/OPS1_REPORT.md`. `jobs/OPS1.md`, object base OPS1 cũ `2e682c2` và raw log `/work/evidence/ops1/server_base.txt` không được cấp. Báo cáo cũ được giữ nguyên; số lịch sử bên dưới là số trích báo cáo, không phải log tái chạy được trong lượt này.
- OPS1 cũ ghi base hoàn tất **1.421 test: 1.403 pass, 2 fail, 16 skip**, còn final bị SIGTERM ở 764 test. OPS1F chạy lại toàn bộ snapshot đầu vào để có base trực tiếp trong cùng môi trường, gồm cả 45 test OPS1 đã nhập.
- Node `v24.21.0`, Linux, 4 CPU/5 GiB; `server/node_modules` có sẵn, `tools/qa/node_modules` thực tế vắng. Không cài dependency. Bằng chứng đặt tại `/work/evidence/ops1f/`.

## Sửa đổi CRLF

Commit sửa: `b3b16e8`.

1. Thêm đúng `server/test/fixtures/ops1/.gitattributes` với `* -text`, theo ngoại lệ được task OPS1F yêu cầu rõ. Không sửa attributes hay cấu hình Git khác.
2. Test byte-identical của legacy backup băm UTF-8 sau CRLF→LF, đối chiếu digest base đã ghim `814f2fcb8706cb318197e389c6e6d8099b413e5acb29280ddabfd06dbecf8ca7`. Không băm raw working-tree source. Test mới chấp nhận CRLF nhưng bắt sửa nội dung.
3. Readiness test sao chép fixture vào thư mục tạm và chuẩn hóa văn bản UTF-8 trước khi đưa vào verifier thật. Fixture chứa manifest và ảnh rollback giả dạng văn bản dù đuôi `.tar.gz`; cả hai cần chuẩn LF. Chỉ đổi CRLF, giữ BOM, không tính lại receipt/hash để khớp dữ liệu đã đổi. Binary có NUL/byte không hợp lệ UTF-8 được giữ nguyên.
4. Test CRLF readiness kiểm đủ sáu vùng ready, BOM, binary sentinel; verifier production vẫn từ chối manifest CRLF có hash byte khác, và audit vẫn stale nếu sửa manifest hoặc ảnh rollback. `server/ops/prod/**` không đổi: ciphertext/GCM và hash production vẫn chính xác theo byte.
5. `KNOWLEDGE.md` chỉ được nối thêm quy tắc CRLF/fixture có hash.

## Bằng chứng CRLF

`crlf-proof.py` sao chép cây server vào thư mục riêng, đổi **mọi fixture văn bản UTF-8** (gồm placeholder archive) và `server/scripts/supabase-backup.mjs` sang CRLF, rồi chạy `node --test server/test/ops1_*.test.js`. Không đổi hay xóa BOM. JSON kèm theo ghi từng tệp, số byte, số CRLF, bare LF, BOM và digest LF/CRLF.

| Cây / kiểm tra | Test | Pass | Fail | Kết quả |
| --- | ---: | ---: | ---: | --- |
| Base, toàn bộ text fixture + legacy chuyển CRLF | 45 | 43 | 2 | Tái hiện đúng lỗi legacy hash và readiness `offsiteBackup: stale` |
| Final LF | 47 | 47 | 0 | Đạt |
| Final, toàn bộ text fixture + legacy chuyển CRLF | 47 | 47 | 0 | Đạt; cả hai `release-state.json` giữ BOM |
| Checkout thật bằng `git -c core.autocrlf=true checkout-index` | 28 fixture | 28 | 0 | Byte-identical với blob trong index; legacy ngoài fixture thực sự đổi CRLF |

Log: `ops1_base_crlf.txt`, `ops1_final_lf.txt`, `ops1_final_crlf.txt`; manifest `ops1_base_crlf.json`, `ops1_final_crlf.json`, `autocrlf_checkout.json`. Không skip/cancel trong hai lượt final OPS1.

## Full suite — đã hoàn tất

Cả base và final đã chạy đủ **201/201 tệp trong 11/11 batch**, không lọc tên test, không timeout/SIGTERM/cancelled. Runner ngoài repo `run-suite.py` chạy từ `server/`, với `node --max-old-space-size=512 --test --test-concurrency=2`, timeout 900 giây mỗi batch; TAP và reporter tên test riêng. Base và final dùng cùng danh sách/cấu hình và có chồng thời gian. Kết quả ngưỡng tốc độ là dưới tải hộp, không phải chứng nhận hiệu năng.

| Lượt | Tổng test | Pass | Fail | Skip | Cancelled | Hoàn tất |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Base OPS1 cũ, trích báo cáo gốc | 1421 | 1403 | 2 | 16 | 0 | Có; raw log không được cấp lại |
| Base OPS1F nguyên trạng, `be0acf6` | 1466 | 1448 | 2 | 16 | 0 | 201 tệp / 11 batch |
| Final OPS1F, sửa `b3b16e8` | 1468 | 1450 | 2 | 16 | 0 | 201 tệp / 11 batch |

Đối chiếu **tên test đầy đủ + tệp + thứ tự khi trùng tên**: 0 lỗi mới, 0 test base bị thiếu ở final, 0 skip/todo mới. Hai test được thêm chính là hai hồi quy CRLF và đều pass. Bảng tất cả 1468 trường hợp nằm trong `suite_by_name.csv`; kết quả máy đọc và từng file/batch trong `suite_comparison.json`. Không dùng tổng đếm đơn thuần để kết luận không hồi quy.

| Tên test lỗi | Base OPS1 cũ | Base OPS1F | Final OPS1F | Đối chiếu |
| --- | --- | --- | --- | --- |
| `/probe answers PING, closes on anything else, enforces the per-socket limits` | fail | fail | fail | cùng tên trên base/final |
| `speed: < 1 ms per message (p99), deterministic` | fail | fail | fail | cùng tên trên base/final |

- `/probe answers PING, closes on anything else, enforces the per-socket limits`: base `Expected values to be strictly equal:  1 !== 0`, final `Expected values to be strictly equal:  1 !== 0`.
- `speed: < 1 ms per message (p99), deterministic`: base `p99 1.318 ms`, final `p99 1.439 ms`.

Chênh lệch tổng so với base OPS1 cũ là đúng 45 test OPS1 đã nhập, rồi thêm 2 hồi quy CRLF trong OPS1F. Cả 16 skip đều khớp tên giữa base và final; không được tính là pass. Không có lỗi thiếu `sharp` hoặc lỗi môi trường bổ sung. Danh sách từng test có trong CSV. Không đổi assertion/ngưỡng, không cài package để thay môi trường giữa hai lượt.

| Batch | Số tệp | Base: test / pass / fail / skip | Final: test / pass / fail / skip | Giây base / final | Exit base / final |
| --- | ---: | --- | --- | --- | --- |
| 1 | 13 | 76 / 74 / 1 / 1 | 78 / 76 / 1 / 1 | 38.3 / 72.0 | 1 / 1 |
| 2 | 20 | 101 / 101 / 0 / 0 | 101 / 101 / 0 / 0 | 333.9 / 452.3 | 0 / 0 |
| 3 | 20 | 116 / 114 / 0 / 2 | 116 / 114 / 0 / 2 | 376.4 / 383.3 | 0 / 0 |
| 4 | 20 | 92 / 92 / 0 / 0 | 92 / 92 / 0 / 0 | 328.1 / 315.1 | 0 / 0 |
| 5 | 20 | 87 / 87 / 0 / 0 | 87 / 87 / 0 / 0 | 541.4 / 632.5 | 0 / 0 |
| 6 | 20 | 115 / 114 / 0 / 1 | 115 / 114 / 0 / 1 | 608.6 / 410.2 | 0 / 0 |
| 7 | 20 | 64 / 60 / 1 / 3 | 64 / 60 / 1 / 3 | 264.3 / 255.9 | 1 / 1 |
| 8 | 20 | 110 / 109 / 0 / 1 | 110 / 109 / 0 / 1 | 184.3 / 237.2 | 0 / 0 |
| 9 | 20 | 582 / 582 / 0 / 0 | 582 / 582 / 0 / 0 | 91.6 / 80.7 | 0 / 0 |
| 10 | 20 | 78 / 77 / 0 / 1 | 78 / 77 / 0 / 1 | 381.9 / 250.1 | 0 / 0 |
| 11 | 8 | 45 / 38 / 0 / 7 | 45 / 38 / 0 / 7 | 31.6 / 26.7 | 0 / 0 |

Tổng thời gian các batch: base 53,01 phút; final 51,93 phút. Hai lượt chồng thời gian, không dùng chênh lệch này để kết luận hiệu năng.

Lệnh, danh sách tệp và checksum: `server_base_plan.json`, `server_final_plan.json`. Exit/timeouts/thời điểm: `server_base_runs.json`, `server_final_runs.json`. Raw log giữ nguyên ở `server_base_01.txt`…`server_base_11.txt` và `server_final_01.txt`…`server_final_11.txt`, kèm `.jsonl`/stderr. Reporter ghi đủ summary mỗi tệp và summary cuối mỗi batch; `compare-suites.py` yêu cầu tập tệp khớp đúng glob 201 tệp và đủ 11 summary cuối trước khi cho GO.

## Catalog consumers

Catalog giữ nguyên byte trong OPS1F. Test `ops1_catalog` đối chiếu mọi entry cũ và xác nhận đúng năm loại thêm: `docker_down`, `restore_drill`, `restore_drill_ok`, `watchdog_stale`, `rollback_missing`.

| Consumer | Base | Final | Bằng chứng |
| --- | --- | --- | --- |
| `alert_admin` | 10/10 pass | 10/10 pass | `server_*_01.txt`: toàn catalog qua journal/HTTP; privacy, restart, dedupe, spool, import, CSRF/audit |
| `alert_journal` | 1/1 pass | 1/1 pass | `catalog_consumers_*.txt`: import đủ năm loại vào PGlite; severity/text/suggestion đúng; journal mới import lại không tăng repeatCount |
| `ops_journal` | 1/1 pass | 1/1 pass | `catalog_consumers_*.txt`: năm loại giữ nguyên qua append/fsync/reread; loại không biết vẫn fallback `ops` |

Snapshot không có `alert_journal.test.js` hay `ops_journal.test.js` riêng. Hai kiểm trực tiếp nằm trong `catalog-consumers.test.mjs` ngoài repo, chạy trên cả base và final, tổng 2/2 mỗi cây, không skip/cancel. Chúng bổ sung cho coverage của `alert_admin`; không cộng vào tổng full suite ở trên.

## Phạm vi và kết luận

`scope.json` xác nhận đúng sáu tệp thay đổi, KNOWLEDGE append-only; legacy backup, catalog, hai journal, production ops, DB/migrations, Compose, phaseD/rel và client giữ nguyên. `monitor.jsonl` lưu tiến độ và bộ đếm OOM của hộp. Không có vòng sửa thứ hai vào mã production hay test ngoài OPS1.

GO ở đây nghiệm thu hai yêu cầu OPS1F và đóng cổng full-suite bị ngắt trong OPS1. Readiness sáu vùng ready vẫn là fixture giả; checklist host của OPS1 tiếp tục là việc riêng, máy chủ production giữ OFF.

STATUS: GO — CRLF LF/CRLF 47/47, full suite hoàn tất, 0 lỗi mới theo tên so với base.
