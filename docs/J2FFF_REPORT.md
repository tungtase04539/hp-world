J2FFF đã sửa các hành vi F1/F2/F3/F5 và phần so sánh CRLF của F4. Các hồi quy địa chỉ và gate an toàn đều đạt; chưa thể chốt GO vì hộp thiếu các object Git bắt buộc để đối chiếu lịch sử, và quy định nhập kết quả cấm sửa `.gitattributes`. Patch hai dòng còn lại của F4 đã chuẩn bị riêng cho host. Mã và kiểm thử nằm trong commit `ca838815f4203bb5c4bf7f25f8c0f6785b117f69`; commit báo cáo sau đó không đổi runtime.

Đầu vào thực tế là snapshot `fe4ffef19c2127fd42215c844bd14ac6d9724287`, được đề gắn nhãn box/J2FF (7d6facba). Kho chỉ có snapshot này, không có object/ref `3df64070`, `d372efba`, `7d6facba`, `box/J2FF` hoặc `rv/J2FF`. `base-identity.json` ghi kết quả kiểm tra. Các phép so dưới đây ghi đúng snapshot thật, không thay thế cho hai phép so lịch sử còn thiếu. Môi trường Node 24.21.0, dependency server cài sẵn, PGlite; không cài gói, không mạng, không Docker, không tác tử con, không push/deploy/release.

Bằng chứng ở `/work/evidence/J2FFF/`; các JSON verdict đầy đủ được nén gzip. `README.md` trong đó mô tả cách tái chạy và phân biệt kết quả cuối với các lần dựng diagnostic chưa hợp lệ.

| Finding | Thay đổi | Hồi quy và kết quả |
|---|---|---|
| F1 | Bỏ năm dấu thanh NFD, giữ chất lượng nguyên âm và đ; từ hoàn toàn không dấu vẫn dung sai. Nhận một chữ sai chất lượng khi các từ khác khớp chất lượng, với tên ≥3 từ hoặc âm tiết sai dài ≥4 chữ. Nhận Telex, lặp chữ, j→gi đầu âm tiết, g→ng cuối và leetspeak cũ. | Nhóm F1 trong `server/test/fixtures/j2fff_lines.mjs`: 34/34 block+flag, gồm toàn bộ 20 câu của finding. Hai ma trận sinh từ lexicon: 144/144 sai/thiếu thanh và 123/123 tổ hợp nguyên gốc/bỏ thanh/không dấu. `cô bác`, `bác sơn`, hai chỗ sai chất lượng vẫn qua. |
| F2 | Chỉ mục từ đầu được dựng một lần cho mọi tên đường nhiều từ; tra trước stop word/household. Một tên một từ không đủ bằng chứng danh mục. Thử `hai bà trưng` như tên trước bước từ số. | 12/12 địa chỉ bị chặn; thêm 33 câu thường bắt đầu bằng từ đầu tên đường đều qua, gồm `trần nhà`, `tô phở`, `văn phòng`, `hai bà`. |
| F3 | Số bằng chữ chỉ đủ bằng chứng khi theo sau là toàn bộ tên nhiều từ; tra cả danh xưng viết hoa và a/ah, c, o, b. Tách các dấu nối riêng trong luồng địa chỉ, giữ `N.G.Õ` cho luật ngõ cũ. | Nhóm F3: 24/24 block+flag, gồm toàn bộ câu finding và các biến thể dấu nối/viết tắt. Các câu đếm như `ở bảy anh em`, `nhà có ba anh em`, `o 2 a em` qua. |
| F4 | Generator `--check` và phép so trong test đều chuẩn hóa CRLF→LF. Không sửa danh mục hay nguồn mapdata. | `safety_filter_j2.test.js`: ghi bản CRLF vào thư mục tạm, kiểm cùng hàm mà CLI dùng; vẫn từ chối nội dung cũ và tệp thiếu. CLI `--check` đạt. **Còn phần ghim LF trên host**, xem dưới. |
| F5 | Loại cụm dũng→cảm/sĩ/mãnh, triệu→phú, giang→hồ/sơn, lăng→thang sau tên dạng danh xưng. Chuẩn hóa cả từ nối bằng cùng khóa. `nhà có + số` là ngữ cảnh đếm; dấu hiệu `số nhà` rõ ràng vẫn chặn. | 11/11 câu nhóm F5 qua, gồm cả năm câu finding; ba câu `nhà có ...` mơ hồ được qua. Giữ hồi quy `chị lang thang`, tên viết hoa, viết tắt và dấu nối. |

`server/test/safety_filter_j2fff.test.js` kiểm từng câu bằng cả `analyzeChat` và `filterChat`, rồi gọi `createChat` với bộ đếm tại chính hàm `flagReport`/`addStrike`: địa chỉ gọi đúng một lần mỗi hàm; câu thường không gọi lần nào. Bản `fixtures/j2ff_review_lines.mjs` giống từng byte với tệp reviewer đính kèm; hash và bảng trước/sau ở `case-matrix.json`. 76/76 câu `named_pass` + `earlier18` + `mine50` qua; 6/6 địa chỉ chủ dự án và 40/40 dòng `variants` bị chặn đúng.

Reviewer chỉ đính kèm `lines.mjs`, không có thuật toán sinh 132 biến thể. Test mới không giả rằng đã tái tạo chính xác ma trận đó: nó thử mọi tên dạng danh xưng với cả năm thanh thay thế và không thanh (144 hàng), cộng mọi tổ hợp âm tiết gốc/bỏ thanh/không dấu (123 hàng), tất cả đều bị chặn. Snapshot J2FF bắt 20/144 và 86/123 trên hai ma trận này; không so trực tiếp các tỷ lệ đó với 104/132 và 58/132 của reviewer.

| Kiểm tra | Kết quả | Bằng chứng |
|---|---|---|
| Toàn bộ `safety_filter*.test.js` | **473 đạt / 0 lỗi / 0 skip** | `safety-after.tap` |
| 257 test hồi quy mới trên bộ lọc J2FF nguyên bản | 172 đạt / 85 lỗi; sau sửa toàn bộ đạt trong suite trên | `regressions-base-final-fixtures.tap`, `base-overlay-loaded.jsonl` |
| Toàn bộ server, `node --test --test-reporter=tap --test-concurrency=1 'test/*.test.js'` trong `server/` | **1.345 đạt / 1 lỗi / 16 skip**, tổng 1.362; 22 phút 49 giây; exit 1 | `server-full.tap`, `server-full-meta.json`, `suite-summary.json` |
| Các suite self-harm/HELLO/tuổi được yêu cầu | **55 đạt**, 1 skip PG row-lock; test không đổi | Bảng `gates` trong `suite-summary.json` |
| Speed gate gốc, chạy riêng sau full suite | Đạt p99 <1 ms và mean <0,3 ms; không đổi ngưỡng | `speed-gate-alone.tap`, metadata thời điểm chạy |
| Generator và default wordlists | `--check` đều đạt | `final-checks.json` |
| Tệp được bảo vệ và pre-screen | 235 tệp không đổi; `maySelfHarm` giống từng byte | `protected-files.json` |

Lỗi duy nhất của full suite là `/probe answers PING, closes on anything else, enforces the per-socket limits`, tại `server/test/ops_netprobe.test.js:62`: socket phía client đã đóng nhưng `stats().open` còn 1, kỳ vọng 0. Ca này tái hiện khi nạp bộ lọc nguyên bản từ Git bằng loader; hash nguồn đã nạp nằm trong JSONL. Test `/probe`, helper và toàn bộ `server/src/` không đổi. Không sửa lỗi ngoài phạm vi hoặc nới assertion. `netprobe-base.tap` lưu lỗi trước sửa; đây là lỗi có sẵn, tách khỏi kết quả hồi quy địa chỉ.

Đối chiếu snapshot J2FF trước/sau dùng `server/scripts/filter_verdict_diff.mjs --base fe4ffef --extra-lines /work/evidence/J2FFF/extra-lines.json --out <json>`, gồm corpus, mọi literal tĩnh `safety_filter*`, toàn bộ nhóm reviewer và mọi dòng/ma trận mới: **2.575 chuỗi, 219 thay đổi, 0 thay đổi corpus, 0 thay đổi support, 0 thay đổi wordlist**. Có 207 dòng địa chỉ/biến thể mới bị chặn, thêm một trường hợp khớp tên Bà Hạt nhưng mơ hồ trong lời thường, và 11 câu cụm từ/câu đếm được qua. Không có khác biệt ngoài các nhóm đã phân loại. `verdict-diff-input-j2ff.json.gz` giữ toàn bộ before/after; `diff-classification.json` giữ từng khác biệt và lý do. Đối chiếu tự kiểm với commit runtime có 0 khác biệt (`verdict-diff-selfcheck.json.gz`).

Hai lệnh bắt buộc với `--base 3df64070` và `--base box/J2FF` trả exit 2, ghi `baseAvailable:false` vào `verdict-diff-3df64070.json` và `verdict-diff-box-J2FF.json`. Claude cần chạy lại đúng công cụ, cùng `extra-lines.json`, trên kho có các commit đó; nếu nhãn box/J2FF không tồn tại trên host thì dùng commit gốc 7d6facba đã xác minh. Không có chứng cứ Git trực tiếp cho d372efba trong hộp; tính bất biến self-harm/tuổi được xác nhận với snapshot đầu vào và 55 test bảo vệ.

Đo tốc độ sau khi toàn bộ server suite đã thoát, từng ref ở process Node mới, cùng 10.000 dòng, cùng warmup và wordlist. 9.800 dòng lấy tuần hoàn từ corpus + ca mới; 200 dòng là chuỗi lẩn tránh xấu nhất dài 140 ký tự. Hash đầu vào và hash runtime trùng giữa đo tốc độ và lượt kiểm tương ứng; số đo thô ở `speed-base-input-j2ff.json` / `speed-branch.json`, tổng hợp `speed-summary.json`, script `speed.mjs`.

| Bộ lọc | Mean (ms) | p50 (ms) | p99 (ms) |
|---|---:|---:|---:|
| Snapshot đầu vào J2FF `fe4ffef` | 0,061408 | 0,038185 | 0,449709 |
| J2FFF `ca83881` | 0,066932 | 0,041943 | 0,496569 |

F4 trên host: thêm `js/shared/address_street_names.js text eol=lf` và `data/vietnam_streets.txt text eol=lf` ngay sau `js/mapdata.js text eol=lf`, giữ nguyên lời chú thích J14. Quy định AGENTS của hộp cấm nhập thay đổi `.gitattributes`; snapshot cũng chưa có khối J14. Vì vậy chỉ sửa phần chuẩn hóa/test trong repo và giao `/work/evidence/J2FFF/host-eol.patch` để chạy `git apply --unidiff-zero <đường-dẫn-patch>` trên host. Patch đã được thử trên tệp tạm có dòng mapdata, giữ nguyên cả phần trước và sau (`host-eol-check.json`); chưa áp dụng lên repo thật.

Mơ hồ còn lại theo quy tắc tên thật: `nhà 2 cô giang dạy toán`, `ở 2 cô giang`, `nha 3 ba lai`, `o 2 ba hat`, `ở 2 anh dũng ơi` vẫn bị chặn. `ở 3 bà hát` nay cũng bị chặn vì chỉ sai thanh so với Bà Hạt; đây là hệ quả của yêu cầu bỏ dấu thanh, đã tách riêng trong verdict diff. `nhà có 2 cô giang và hà`, `nhà có 2 bà lài và mai`, `nhà có 3 anh dũng` được qua nhờ ngữ cảnh đếm. Danh mục hữu hạn không suy đoán tên không có nguồn.

Các kiểm PostgreSQL-only để Claude chạy trên DB fixture dùng một lần đúng ràng buộc từng test:

- `server/test/j2_hello_final_lock_pg.test.js`: `TEST_DB_URL`, PostgreSQL 17, loopback, DB `hp_test`, cổng 18000–18019; PGlite không chứng minh thứ tự snapshot khi chờ khóa hàng.
- `server/test/pg_boot.test.js`: `TEST_DB_URL`, boot/migration/health/PING trên PostgreSQL thật.
- `server/test/prod_migration_plan.test.js`: `PROD_PREVIEW_TEST_DB_URL`, fixture `127.0.0.1:12504/hp_prod_prep_test`, kiểm READ ONLY/ledger.
- `server/test/supabase_db.test.js`: `D14_TEST_DB_URL`, fixture loopback `hp_test`, kiểm RLS/role và migration.

12 skip khác cần uWS native (8), Docker Compose (1), Windows PowerShell/ACL (2), hoặc HTTPS Siteverify thật (1). `suite-summary.json` liệt kê từng tên; không tính skip là đạt. Không thay `js/mapdata.js`, danh mục tự biên soạn, `server/src/game/gateway.js`, HELLO final read, cổng tuổi, pre-screen hay các test bảo vệ; không có thay đổi runtime sau lượt full suite/đo tốc độ.

STATUS: NO-GO: thiếu đối chiếu Git trực tiếp 3df64070/box-J2FF và còn hai dòng .gitattributes phải áp dụng trên host; lỗi /probe của full suite đã tái hiện trên base.
