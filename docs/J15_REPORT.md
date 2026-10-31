# J15 — bỏ cổng TCP cố định trong test

Đã commit phần sửa tại `eb2cce6`. Baseline đã tái hiện ba va chạm cổng giữa hai lượt chạy. Cặp full sau sửa đầu tiên không còn lỗi bind/409/FK, nhưng toàn suite còn lỗi ngoài phạm vi cổng nên chưa đạt tiêu chí 0 lỗi. Đã kết thúc thu thập theo hạn 90 phút; số vòng đủ và dở được ghi rõ bên dưới.

Base thực tế là `ad7248d` (snapshot noibo do hộp cung cấp; Git không có object `6b956ca8`). Node 24.21.0, Linux, quota 6 CPU, RAM 4 GiB; server dependencies cài sẵn, không cài thêm. `loadUws()` không nạp được binary vì thiếu `GLIBC_2.38`, nên các ca auto dùng `ws`.

Thay đổi đã làm:

- 15 chỗ boot trong 14 file server: platform_http, c1b_resume, economy_http, homes_http, resident_http (hai chỗ), gate_multi, talent_core_http, g5_group_native, alert_admin, ui3_theme và bốn file J2. Bỏ override cổng; helper J8 mặc định game/admin đều 0, URL đọc từ `app.ports` sau listen. Giữ logger của J2 và mọi assertion nghiệp vụ.
- Ba fixture trong `tests/`: ov9a và club_form dùng `server.address().port`; fin_assets_static yêu cầu cổng 0 và đọc cổng thật từ dòng ready hoàn chỉnh của process con, đối chiếu với JSON khi đóng.
- `tests/talent/a/ports-loader.mjs` giữ entrypoint cũ nhưng chỉ chuyển tiếp, không ép helper/bot/core/storage về dải cố định.
- Ba runner PG dùng publish 0 và project mặc định riêng từng lượt; `pg-compose.yml`, fix_server_pg_drill và operations_docker đọc publication thực sau startup. Ops chỉ truyền cổng thực cho guard/watchdog, lọc env kế thừa trước startup. Giữ các override môi trường có chủ đích của J8/PG; giữ kiểm DB disposable của probe J2F.
- Hook duy nhất ngoài thư mục test: `tools/qa/fin_assets_static.mjs` cho phép 0 và xuất cổng socket thực qua stdout/JSON. Không sửa `server/src/`, `js/`, life2/fishing/kite, CITYX, gateway hay chat filter; không đổi timeout/assertion/skip của test để làm xanh.

Các số cổng còn thấy trong test config, mock fetch, Host parser, URL fixtures và cổng nội bộ container không mở listener cố định trên host. Chi tiết phân loại trong `scope-audit.json`, `bind-sites-before.txt`, `bind-sites-after.txt`.

Phép chạy full: mỗi vòng mở đồng thời hai process ở hai bản `cp -r` riêng, cùng network namespace; mỗi process chạy từ `server/`:

```sh
node --test --test-concurrency=1 --test-reporter=tap 'test/*.test.js'
```

Đây là cùng danh sách file và concurrency như `npm test`, thêm TAP reporter. Hai bản base có SHA-256 mọi file tracked giống nhau; hai bản sau sửa cũng giống nhau. Manifest trước/sau và diff 28 file nằm trong evidence. Full server suite sau sửa kiểm mã của `eb2cce6`. Sau đó rà soát fixture ngoài server phát hiện cần chờ ký tự xuống dòng của ready stdout để tránh đọc thiếu chữ số khi pipe chia chunk; chỉ `tests/fin_assets_static.test.mjs` được chỉnh thêm và kiểm riêng, mọi source server giữ nguyên.

| Lượt | Đạt | Lỗi | Skip | Tổng | Bind collision | 409 bất ngờ | FK 23503 | Exit |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| base-r1-a | 1013 | 6 | 16 | 1035 | 3 | 0 | 0 | 1 |
| base-r1-b | 1009 | 4 | 16 | 1029 | 0 | 0 | 0 | 1 |
| after-r1-a | 1018 | 1 | 16 | 1035 | 0 | 0 | 0 | 1 |
| after-r1-b | 1016 | 3 | 16 | 1035 | 0 | 0 | 0 | 1 |

Mỗi baseline mất khoảng 27,3 phút. Để ưu tiên ba vòng sau sửa trong ngân sách 90 phút, chỉ hoàn tất một cặp full baseline; không tuyên bố đã chạy ba cặp baseline. Driver dừng việc lên lịch base vòng 2 sau khi cả hai process vòng 1 đã exit; các log mở dở mang nhãn `budget-not-started-*`, không tính là full run. Đã hoàn tất 1/3 cặp sau sửa; không tuyên bố đã chạy đủ ba vòng. Thời lượng cặp sau sửa đầu tiên là 1858,778 / 1855,665 giây (khoảng 31 phút), nên baseline cộng ba cặp tương tự vượt ngân sách 90 phút.

Đến hạn 90 phút chỉ hoàn tất **1/3 cặp full sau sửa**. Bộ thu thập dừng các tiến trình kiểm chứng còn chạy lúc `2026-10-31T22:26:35.000266+00:00` để chốt báo cáo/commit. Những lượt dở không được đổi thành pass hoặc coi là full run:

- `after-r2-a`: đã xuất 873 kết quả TAP cấp ngoài, 2 dòng `not ok`, 0 chẩn đoán EADDRINUSE; log `partial-after-r2-a.tap.gz`. Không có tổng cuối/exit Node được công nhận.
- `after-r2-b`: đã xuất 873 kết quả TAP cấp ngoài, 2 dòng `not ok`, 0 chẩn đoán EADDRINUSE; log `partial-after-r2-b.tap.gz`. Không có tổng cuối/exit Node được công nhận.
- Vòng chưa khởi chạy: 3.

Chẩn đoán baseline:

- Bản A: ba bind lỗi ở alert_admin `12280`, c1b_resume `9743`, j2_hello_public_band `18000`; parent alert_admin cũng fail vì subtest nên tổng Node đếm thêm một lỗi. Đây là va chạm thật giữa các lượt (concurrency trong từng suite bằng 1).
- Cả hai: `ops_netprobe.test.js:62` nhận open=1 thay vì 0; `safety_filter.test.js:42` vượt ngưỡng p99 (A 1,218 ms, B 1,171 ms). Hai loại lỗi đã có trong ghi chú J8; giữ nguyên file/ngưỡng.
- Bản B: `bench.test.js` SIGABRT (`corrupted size vs. prev_size`) làm tổng ca ít hơn; `quest3_cache.test.js:152` báo child thoát trước ACK. Hộp ghi thêm một OOM kill trong cùng giai đoạn, chưa xác nhận PID/nguyên nhân riêng của lỗi child.
- Không thấy 409 bất ngờ hoặc FK 23503. Backend ws báo EADDRINUSE, nên bằng chứng này không phải tái hiện HTTP 409/FK trên uWS native.

Cặp sau sửa vòng 1 đã chạy trọn 1035 test mỗi lượt: A 1018/1/16; B 1016/3/16 (đạt/lỗi/skip), cả hai exit 1. 14 chỗ boot đã sửa thuộc các test chạy thật đều qua kiểm tra; probe J2F PostgreSQL (chỗ thứ 15) bị skip; chẩn đoán bind/409 bất ngờ/FK 23503 đều bằng 0. Lỗi A là `/probe`; B thêm `quest3_cache` child trước ACK và p99 lọc chat. Bộ đếm OOM tăng thêm một trong vòng này dù đã giảm RAM bản sao; không quy các khác biệt đó cho việc đổi cổng. Xem `summary.json` cho vị trí và chẩn đoán chính xác.

Harness ngoài có guard chờ 30 phút; đã cho controller ghi log chờ hai Node hoàn tất lượt đầu qua `finish-active-pair.py` thay vì cắt lượt đang tiến triển. Các process Node không bị pause, lệnh và mọi deadline/assertion test giữ nguyên; thời gian test lấy từ tổng TAP của Node. Chỉ các lượt có tổng cuối/exit Node mới tính full suite.

Kiểm bổ sung đã đạt: HTTP ov9a + fin_assets_static 2/2; club_form 1/1 trên Chromium hộp (adapter ngoài repo chỉ thêm cờ container); hai lượt song song core + HTTP qua loader talent, mỗi lượt 9 đạt / 0 lỗi / 1 skip uWS. Sáu hợp đồng runner PG và hai hợp đồng ops startup kiểm bằng stub child_process đạt; không khởi chạy Docker/PostgreSQL thật. JS/MJS đã sửa đều qua `node --check`, `git diff --check` đạt. Rà soát cuối gia cố ready stdout của fin_assets_static: kiểm riêng bằng adapter cố ý chia chunk ngay sau chữ số đầu của port đạt 1/1 (`fin-assets-split-ready.tap.gz`); test chỉ đọc port khi nhận newline.

Giới hạn môi trường và bằng chứng:

- Hai lần thiết lập đầu đã huỷ: `/tmp` noexec chặn sharp; bốn bản sao tmpfs còn cùng lúc gây thiếu RAM. Log `noexec-aborted-*`/`oom-aborted-*` không tính baseline.
- Trong baseline chính thức có thêm một OOM kill. Sau đó so từng byte và hardlink chỉ 838 file dependency giống hệt ở mỗi bản sao với dependency đã cài, giảm 303.642.198 byte dữ liệu lặp. Áp dụng tương tự cho cả hai bản sau sửa trước khi test. Không sửa byte dependency, không cài gói, không chia sẻ source/data/DB, không sửa Git object. Vì điều kiện RAM thay đổi giữa baseline, không quy mọi khác biệt tổng lỗi cho bản sửa cổng.
- Evidence tại `/work/evidence/J15/`, TAP nén gzip; `run-pairs.py`, `prioritize-after.py`, `share-deps.py`, `summarize.py`, `summary.json`, các manifest SHA-256 và nhật ký OOM đủ để kiểm lại. Các ca 409 mong đợi trong test không tính là lỗi cross-run.

Claude cần kiểm trên môi trường có uWS nạp thật và PostgreSQL disposable: ba cặp full suite native; `node test/pg_run.mjs`, `node test/core_pg.mjs`, `node test/safety_pg_run.mjs` (từ server); `PG_TEST_D14=1 PG_TEST_PREVIEW=1 node test/pg_run.mjs`; J2F row-lock với TEST_DB_URL local `/hp_test` theo guard hiện có; hai drill `node server/test/fix_server_pg_drill.mjs` và `node server/test/operations_docker.mjs` từ gốc. Docker/PG thật, PowerShell/HTTPS và các ca uWS bị skip ở hộp không được tính là đạt.

Kết thúc: cgroup ghi thêm 4 OOM kill trong toàn giai đoạn sau sửa (từ 7 lên 11); source server/runtime giữ nguyên sau commit full suite được kiểm `eb2cce6`; fixture fin_assets_static ngoài server được gia cố chờ đủ dòng và kiểm riêng sau đó. Không có kết luận uWS native hoặc PostgreSQL thật từ hộp này.

Không push, không deploy.

STATUS: NO-GO: full suite còn lỗi ngoài phạm vi cổng; mới hoàn tất 1/3 vòng song song sau sửa trong 90 phút
