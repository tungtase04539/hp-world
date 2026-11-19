# NQVERIFY3 — kiểm chứng độc lập bản công khai ngày 19/11/2026

Commit sản phẩm: `c0c52f76fb770513e0763d7b01dde7c29458314d`. Phạm vi soát mã: `327caf873..c0c52f76 -- js css content server`; đối chứng lỗi test: release-2 `9e86c4f06`. Chỉ kiểm chứng cục bộ, không sửa mã sản phẩm, không truy cập máy chủ production, không push/deploy.

## Phát hiện đã xác nhận

### B1 — BLOCKER: gói build nguyên trạng không khởi động được

`js/lm/thcsnq_materials.js:21` giả định URL font trong CSS luôn có dấu nháy; dòng 22 giả định `unicode-range` luôn kết thúc bằng dấu chấm phẩy. CSS hợp lệ sau minify của gói build không có hai dạng ký tự đó. Truy cập `[1]` trên kết quả regex `null` ném TypeError; top-level await dòng 27 truyền lỗi về boot. Hook mặc định mới tại `js/world.js:21522` gọi module này ở mọi tier, qua `js/schools/thcsnq_install.js`.

Tái hiện: build đúng commit bằng dry-run, phục vụ dist tại loopback, mở Safari thật với `?qa=1&quality=lite&qaTier=1&server=off`, thử cả mặc định và `sharp=1`. Cả hai dừng ở 68%, hiện “Chưa tải được phố”. Ảnh: `E/owner/plain_boot_failure.png`, `E/owner/sharp_boot_failure.png`; log: `E/webkit_plain/`, `E/webkit_sharp/`. Probe dùng chính thân hàm sản phẩm xác nhận CSS gốc tải ba face, CSS đã build ném lỗi; chỉ thêm dấu nháy URL vẫn chưa đủ vì còn regex dòng 22.

Hotfix làm đường lỗi mặc định có thể chạm tới: THCSNQ1 `2636544cc`. Đề xuất tối thiểu: đọc khai báo font bằng API/logic chấp nhận CSS hợp lệ sau minify, kiểm tra kết quả parse và cho boot tiếp tục với font dự phòng khi tải font lỗi; thêm gate khởi động trên dist đóng gói. Chưa áp dụng sửa trong nhiệm vụ verification-only.

### M1 — MEDIUM: một cụm tên thử thù địch được hiện cho người khác

`js/shared/person_name.js:230`, `js/shared/person_name.js:266` chấp nhận chuỗi gồm toàn âm tiết trong allowlist trừ các cụm đã liệt kê. Chính sách có “hạ” và “bộ” riêng lẻ (`content/nq/name_policy.json:948`, `:1397`) nhưng thiếu cụm “hạ bộ”. Trong 40 tên tự thiết kế gửi qua router thật với `NQ_ID_ENABLED=true`, 31 tên bị từ chối, 8 bị giữ duyệt, một tên `Lê Hạ Bộ` nhận HTTP 200, `pending:false`, có nguyên tên trên wire và thẻ tên ở client thứ hai.

Đây là một cách gọi bộ phận cơ thể lọt chính sách, không phải XSS. Tái hiện bằng vai cựu học sinh, chia sẻ tên bật, cả hai người trong sân trường. Bằng chứng: `E/hostile_router.json`, `E/network_retry/fbnqid-hostile-name-shown.png`. Sửa tối thiểu đề xuất: thêm cụm vào diện giữ duyệt, không cấm các âm tiết tên hợp lệ riêng lẻ.

### M2 — MEDIUM: bài ngoại tuyến chờ tới năm phút sau reconnect nếu GET đầu gặp mất mạng

`js/nq/board/sync.js:112` giữ lịch đọc lại 300.000 ms khi GET lỗi. Nhánh reconnect ở dòng 174 chỉ xóa `writeUntil`, không xóa lịch đọc `next`. Trong thời gian đó, dòng 100 trả cached success nhưng `enabled` vẫn `null`, nên dòng 192 không cho outbox POST. Đây là trường hợp chưa được bao phủ bởi test reconnect hiện có, vốn đã có GET thành công trước khi mất mạng.

Tái hiện trên hai client thật/local server: mở bảng lần đầu đúng lúc mạng rớt, gửi bài mẫu khi offline, nối lại tới trạng thái `live`. Bài có trong localStorage nhưng người xem chưa nhận, không có POST. Đã loại trừ ngày QA bằng lượt dùng ngày thực; chờ `nq.ready` hoàn tất vẫn tái hiện. Probe Node dùng nguyên `createNqSync` xác nhận không gửi ở 1/12/60/299 s, gửi tại 300.001 ms; đường đối chứng có GET đầu thành công gửi ngay sau reconnect. Log `E/network_board/`, `E/network_board_reconnect/`, `E/board_probe_plain.log`, `E/board_probe_import.log`.

Lượt trình duyệt chờ thật xác nhận GET/POST thành công sau **297,702/297,720 s tính từ reconnect**, được sampler 15 s nhìn thấy tại 304,432 s. Control đã có ACK ở lần kiểm đầu 0,033 s sau khi quan sát `live`; người xem cuối cùng nhận đủ hai bài. Không mất bài. `FBNQID_BROWSER PASS` của lượt này nghĩa là phép chẩn đoán tái hiện đúng độ trễ và hồi phục, không phải yêu cầu gửi ngay đã đạt. Chi tiết `E/board_reconnect_summary.json`.

Đường outbox mới từ NQBOARD3 `2e39946c6`. Sửa tối thiểu đề xuất: khi reconnect, cho retry ngay GET đã lỗi mạng, vẫn giữ backoff của server-disabled/quota và nhịp POST một giây; thêm test mất mạng ở GET đầu. Đây là chậm chia sẻ, không có bằng chứng mất bài vĩnh viễn.

### M3 — MEDIUM, có từ release-2: phụ đề lễ che giao diện gõ trống ở điện thoại ngang

`js/nq/glue/view.js:38` đặt phụ đề ở z-index 910 và bottom 100px; `js/nq/world/drum_ui.js:5` đặt giao diện trống ở z-index 145. Selector ẩn phụ đề tại `css/nq.css:25` chưa bao gồm `.nqDrum`. Ở 932×430 trong pha biểu diễn, phụ đề chồng lane và nhãn hai nút trống. `pointer-events:none` nên đây là che hình, không phải chặn click.

Safari thật tái hiện tại `E/owner/diagnostic_plain_full_drum.png`. Probe module/CSS thực trên HEAD và `9e86c4f06` đều xác nhận chồng lấn: HEAD 12.441 px² trên lane, 4.037,25 px² trên mỗi nút; control cũng lỗi. Đề xuất tối thiểu: ẩn phụ đề khi mở trống hoặc bố trí lớp/vùng riêng cho panel. Không quy thành regression mới.

## Phạm vi và cách kiểm chứng

Đọc `CLAUDE.md` và các phần `KNOWLEDGE.md` liên quan trước khi chạy. Soát diff cuối cùng gồm 96 file dưới js/css/content/server kể từ `327caf873`, đồng thời đọc caller của đường boot, camera, entry, render remote, danh tính, bảng tin, ảnh lớp, biển địa danh và công viên. Không rebase hoặc dùng ref noibo cục bộ làm đối chứng. Không sửa product/test/oracle. Các đề xuất sửa trong báo cáo chưa được áp dụng.

Build cục bộ bằng `HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false timeout 1200 node tools/deploy_pages.mjs --project phocang --commit c0c52f76fb770513e0763d7b01dde7c29458314d --dry-run --out E/dist`. Builder hoàn thành 4.605 file, 1.368,9 MiB; manifest ghi đúng SHA. CLI trả 2 do nhánh kiểm tra đăng nhập đã được chặn bằng `/usr/bin/false`, không phải lỗi build. Không gọi Wrangler thật, không đọc auth, không deploy. Lưu nguyên byte CSS/module gây lỗi cùng SHA-256 trong `E/packaged_repro/`; `E/build.log` và `E/dist.build.json` ghi quy trình.

Kiểm tra trình duyệt mạng dùng source HEAD cùng asset thiếu được phục vụ từ chính dist vừa build; hai browser context độc lập trên Chrome/ANGLE Metal, một máy desktop T3 và một máy touch 932×430, DPR2, T1. Máy chủ production-mode/PGlite hoàn toàn local, `NQ_ID_ENABLED=true`, board/classphoto bật, cổng do hệ điều hành cấp; chặn HTTP ngoài loopback. Bắt đầu bằng hai client thật + 10 bot; tăng lên hai client + 38 bot cho sân 40 người. Đây là đường chẩn đoán source, không thay thế gate dist đang lỗi B1.

### Danh tính, quyền riêng tư và tải sân trường

| Tình huống | Kết quả thực tế |
|---|---|
| Học sinh nhập “Trần Thị Bích Ngọc” | Client xem chỉ nhận `kind:s,given:Ngọc,khoa:2024–2027`; thẻ tên hiện tên gọi + lớp/khóa, không có họ và tên đệm trên wire. |
| Cựu học sinh bật chia sẻ | Hiện họ tên đầy đủ + khóa. |
| Cựu học sinh tắt chia sẻ | Chỉ vai và khóa, không có `name`/`given` trên payload của người xem. |
| Tên giữ duyệt | POST trả `pending:true`; người xem chỉ thấy vai/khóa. Chính người nhập có dòng chờ duyệt ở bảng chọn vai và hoạt động. Focus ở BUTTON, không tự bật ô nhập. Kiểm tra cho phép duyệt trên admin router local cũng đạt. |
| Người xem ở ngoài trường | Không còn thẻ tên NQ; không polling tên trong 14 s quan sát; server trả `self:null, ids:[]`. |
| Người mang tên ra ngoài, người xem ở trong | Người đó bị loại khỏi `ids`; thử hai phía cổng và quay lại trường, thẻ tên khôi phục. |
| 40 tên tự thiết kế qua router thật | 31 từ chối, 8 giữ duyệt, 1 SHOWN: M1. Không có trường account/token/email trong payload người xem. Không tuyên bố chính sách tên đã đạt yêu cầu “không tên thù địch nào được hiện”. |
| Sân 40 kết nối, đo 60 s | 190 GET từ bot + 9 GET từ hai client = 3,3167 yêu cầu/s; 190/190 phản hồi bot HTTP 200, tổng payload bot 444.430 byte. Bot dùng nhịp polling 12 s của client; đây không phải 40 renderer thật. |
| Vẽ trên T1 ở sân 40 người | 39 remote được vẽ, 39 vòng chân; tại mẫu đo 3 nhãn chữ hiện theo declutter, 8 rig (5 N1), 7 draw call cho tổng remote. Instrument trực tiếp mesh thẻ tên: 1 draw call/frame. Không nhầm bộ đếm atlas tích lũy với số draw call/frame. |
| Khởi động lại máy chủ local | Trước: 40 row, 1 pending; ngay sau: 0 row; sau 22,576 s: 2 row của hai client, 1 pending. Client A tự POST lại một lần; tên giữ duyệt vẫn chỉ hiện vai/khóa ở B. Bot đã đóng trước restart, không kỳ vọng tự đăng ký lại 38 bot. |

Bằng chứng: `E/network/fbnqid-browser-main.json`, `E/network_retry/fbnqid-browser-main.json`, `E/network_focused/fbnqid-browser-main.json`, `E/hostile_router.json`; ảnh sạch không bị dialog che trong owner package. Các lần harness đầu dùng nhầm QA facade thay cho game net, hoặc còn dialog chọn vai, được giữ log và đã chạy lại bằng API game thật lấy từ frame hook. Không tính những lỗi harness đó thành lỗi game.

### Vỗ tay, đứng nghiêm và ảnh lớp

Client A gửi clap qua API social với emote 3; B nhận `pose=2, poseW=1` và rig N1 `dressed:true`, có ảnh tư thế người xem. Salute đặt đúng intent gameplay; B nhận bit 8 khi bật và 0 khi tắt, vẫn dùng N1. Giá trị mixer `clip:Idle` là lớp animation nền, không phải bằng chứng overlay không chạy. Log và ảnh: `E/network_retry/`.

Hai client thật cùng vào phiên chụp, server ghi hai participant; cả A/B xuất được PNG 1600×900. Trong render capture của B, instrument đo thẻ tên `tagDraws=0, quads=0`. Nút “Chụp lại” hiện; thử quá sớm báo chờ 42 s, sau 62 s mở được phiên mới. Người mở hủy/rời phiên, B thấy “Bạn mở ảnh đã rời lượt chụp…” và server trả `session:null`. Ảnh chỉ lưu trên máy từng người. Solo capture cũng chạy trong Safari.

Bảng tin: đường đã có GET thành công trước khi mất mạng gửi lại được ngay; mất mạng ở GET đầu gây M2. Hai bài đều đến máy người xem sau khi hết backoff, không nhân đôi trong phép thử. Đã thử với ngày QA 20/11 và ngày thực 19/11; lỗi không do đồng hồ QA hay thiếu chờ `ready`.

### Biển, công viên, cổng trường và camera

Trong cả hai lượt Safari chẩn đoán: kiểm tra 10 địa danh — Nhà hát, Bảo tàng, Bưu điện, Nhà thờ, Ga Hải Phòng, tượng đài Lê Chân, Nhà Kèn, Đền Nghè, THCS Ngô Quyền, THPT Ngô Quyền. Có ảnh biển ban ngày/đêm; mở thẻ VI rồi đổi trực tiếp sang EN ở từng nơi. Nhà hát còn có ảnh thẻ tiếng Anh ở portrait. Sự kiện pointer touch kiểm tra trên canvas: kéo 30 px không mở thẻ, tap mở thẻ. Đây là input tổng hợp trên Safari thật, không phải ngón tay trên iPhone.

Đã đi bằng input qua hai cổng THCS, tới đích cách dưới 0,5 m; đi từ cửa công viên tới giao lối giữa công viên, đèn đêm hiện trong ảnh. Ảnh camera gồm cổng/sân, bốn hiên D7/D8 ở y=2,08 và y=6,13, hai cửa L1/L2, ba điểm cầu thang S2/S8/S9, tư thế ngồi và trống: hơn 10 vị trí. Vào/rời hai room cell, state trở lại ngoài trời; không ghi nhận kẹt/camera xuyên hình tại các điểm đã lấy mẫu. Một số đoạn đi hiên dừng theo ngân sách thời gian còn 4–6 m tới đích, nhưng đã di chuyển khoảng 24–30 m; không gọi đó là dead end.

Tour dùng teleport giữa các cụm và input trong từng đoạn. Không chứng nhận đường đi bộ liên tục từ phố lên phòng tầng hai, toàn bộ cầu thang hoặc mọi hướng camera. Va chạm tường tầng hai được đề bài xác nhận chưa nằm trong build; không liệt kê như regression mới. Hành trình public 15 phút trên dist nguyên trạng bị chặn ngay bởi B1, nên không có tuyên bố nghiệm thu luồng đó.

### Soát nội dung tiếng Việt / tiếng Anh

Đọc toàn bộ phần chuỗi đổi trong 10 file content kể từ `327caf873`: interior_labels, board_templates, classphoto, integration, name_policy, roles, teachers, wall_seed, places/info và places/info.sources. Tổng 2.102 string leaf thay đổi, 308 cặp VI/EN; gồm 1.220 leaf chính sách tên và 236 leaf nguồn địa danh. Không thấy lỗi NFC, ký tự thay thế, chuỗi rỗng, placeholder không khớp hoặc lỗi chính tả/giọng điệu đủ bằng chứng để thêm finding; ngoại lệ chính sách là M1. 33 địa danh có 33 mục nguồn. Đây là soát copy và cặp ngôn ngữ, chưa đối chiếu tính đúng lịch sử với nguồn bên ngoài. Chi tiết: `E/content_copy_review.json`, `E/content_pairs.txt`, `E/content_copy_summary.json`.

## Safari thật và chuỗi thời gian bộ nhớ

Safari 27.2 / Apple GPU trên macOS arm64, lấy GPU lease qua `node tools/qa/gpulock.mjs run --timeout-sec 1800 -- ...`. Runner gắn với shell, chỉ một lượt Safari tại một thời điểm. Dùng cách inject/log/sample của WEBKITMEM và override tương tự NQVERIFY2: `maxTouchPoints=5`, DPR khai báo 3, touch input, khung 932×430 và đổi sang 430×932; vẫn là Safari trên Mac, không phải phần cứng iPhone.

Hai lượt dist nguyên trạng đều lỗi B1 trước khi vào phố; mỗi lượt có một lỗi boot bị bắt lại để ghi stack. Không được diễn giải số `pageerror` thấp thành khởi động thành công. Để tiếp tục khảo sát, lượt **diagnostic** chỉ thay response `/css/ui3/fonts.css` bằng CSS gốc HEAD chưa minify. Không sửa dist trên đĩa hay mã sản phẩm. Toàn bộ kết quả tour sau đây có điều kiện vượt B1 này.

Lượt mặc định và `sharp=1` đều hoàn tất 480 s sau khi ready; mỗi chuỗi đo gồm 50 mẫu khoảng 10 s, tổng khoảng 490 s kể cả boot. Khoảng bốn phút đầu đi/tương tác qua các điểm, phần còn lại đứng yên tại công viên để đo ổn định. Mặc định thực tế DPR render 1, AA tắt, lý do `ios-opt-in`; sharp DPR 1,5, AA bật, `url-on`, không tự kill/downgrade trong lượt. **0 error/rejection/console_error/tour_error** trong mỗi tour chẩn đoán.

| Lượt | Đỉnh WebContent MiB | Đỉnh GPU MiB | Đỉnh tổng cùng mẫu MiB | TB tổng 60 s cuối MiB | Dốc tổng sau 90 s, MiB/phút |
|---|---:|---:|---:|---:|---:|
| NQVERIFY2 mặc định, mốc cũ | 1593,6 | 976,9 | 2570,5 | 2073,8 | -9,76 |
| NQVERIFY3 mặc định, diagnostic | 2542,5 | 973,0 | 3515,5 | 2830,7 | -42,48 |
| NQVERIFY2 sharp, mốc cũ | 1768,3 | 1014,9 | 2783,2 | 2221,0 | -2,57 |
| NQVERIFY3 sharp, diagnostic | 2497,7 | 1010,0 | 3507,7 | 2973,4 | -20,65 |

TB 60 s cuối tách tiến trình: mặc định WC 1970,2 / GPU 860,4 MiB; sharp WC 2117,5 / GPU 855,8 MiB. Dốc WC/GPU sau 90 s: mặc định -35,75/-6,73; sharp -2,66/-17,99 MiB/phút. Dốc tổng riêng cửa sổ 60 s cuối lần lượt +11,13 và +3,50 MiB/phút, nên không dùng một cửa sổ ngắn để khẳng định có/không leak.

Đỉnh tổng cao hơn NQVERIFY2 945,0 MiB (+36,8%) ở mặc định và 724,5 MiB (+26,0%) ở sharp. Mốc release-2 trong `WEBKITMEM/analysis.md` là 4497 MiB và lượt lặp 3518 MiB ở T1; chỉ tham khảo vì cấu hình/tuyến khác. Các con số hiện tại cho thấy áp lực bộ nhớ đáng theo dõi, chưa đủ gán nhân quả cho một hotfix hoặc kết luận iPhone sẽ jetsam.

Sampler dùng `proc_pid_rusage` cho physical footprint và ghi `footprint -p` không sudo tại mỗi mẫu. Theo phương pháp mốc cũ, lấy WebContent lớn nhất và GPU lớn nhất trong cùng mẫu; WebContent tăng theo navigation của lượt chạy, còn tiến trình GPU dùng chung nên không thể quy toàn bộ chi phí cho một tab. NQVERIFY2 đi tuyến khác; Mac này đồng thời có các job khác. Không phải phép A/B cô lập hoặc chứng nhận iOS thật.

Chuỗi đầy đủ và sự kiện: `E/webkit_diagnostic_plain_full/`, `E/webkit_diagnostic_sharp/`, `E/webkit_summary.json`. Lượt pilot mặc định bị timeout wrapper 300 s được giữ tại `E/webkit_diagnostic_plain/`, không tính là tour đủ tám phút. Đã chạy lại với timeout rõ ràng. Owner package có biểu đồ canvas và ảnh chú thích tiếng Việt, không dùng SVG text.

## Ma trận test và đối chứng

Đã chạy 442 file test hiện hữu, mỗi file cả `node --test <file>` và `node --import ./tests/net/register.mjs --test <file>`: **884 lượt file/mode, 814 PASS, 70 FAIL**. Gồm toàn bộ 104 file `.test.*` dưới `tests/nq/`, các file tham chiếu trực tiếp đường dẫn đổi, bổ sung test đổi trong hotfix, fixture executable và NQOC đọc gián tiếp `n1_character.js`. Cách chọn và lý do từng file lưu trong `E/setup_tests.py`, `E/test_reasons.json`, `E/test_extra_reasons.json`; bảng đủ 442 file ở `E/test_classification.csv`.

Mỗi lượt đỏ được chạy đúng mode trên **một control detached** tại `E/control_9e86`, commit `9e86c4f06`, tuần tự từng test; tổng 70 lượt đối chứng tương ứng, không chạy full suite. Các browser test hiện hữu được chạy headless khi được chọn. Phân loại theo file: 386 PASS; 6 pin-stale; 2 pin-stale có từ base; 47 base-env; 1 REGRESSION công cụ. `base-env` nghĩa là tái hiện cùng lỗi trên release-2 ở Mac này, không đủ bằng chứng quy cho hotfix; không coi mọi lỗi thiếu loader của plain Node là regression.

So sánh thông báo lỗi chuẩn hóa đường dẫn của 56 lượt thuộc base-env/pin cũ: 56/56 khớp control (`E/base_error_signatures.json`). Các lượt còn lại có control xanh và được phân loại pin-stale theo hotfix hoặc regression công cụ.

Các lượt `build_pages` ban đầu hết 240 s được chạy lại với 1200 s; `entry1_name_layout` ban đầu tranh GPU được chạy lại tuần tự. Những timeout hạ tầng đó không được tính là finding sản phẩm. Log ban đầu và log retry đều giữ lại. Dấu “—” ở control trong bảng nghĩa là mode HEAD đã xanh, không cần chạy lại control.

| File | HEAD plain / preload | Control plain / preload | Phân loại | Bằng chứng |
|---|---|---|---|---|
| `server/test/nx316c_prefame_gate.test.js` | FAIL / FAIL | PASS / PASS | pin-stale | Extractor đòi preFrame(dt) {; FBSALUTE b184e4ba7 đổi thành preFrame(dt, indoors=false). Guard corr.pending vẫn có tại net.js:2189. |
| `server/test/shared_constants_drift.test.js` | FAIL / FAIL | PASS / PASS | pin-stale | Regex đòi BUILD_RADIUS là literal; phone-I 5c9df2fa9/4a3675ec1 chuyển sang pickBuildRadius. |
| `tests/a10_lm_night.test.mjs` | FAIL / FAIL | FAIL / FAIL | base-env | :52 hash spire/roseWindow lệch cùng giá trị trên HEAD/control, counts giữ nguyên; không quy nguyên nhân cho hotfix hôm nay. |
| `tests/a11_lm_budget.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/a18_labels.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/centralstrip_integration.test.mjs` | FAIL / FAIL | PASS / PASS | pin-stale | :84 ngân sách toàn world trừ PARK bị tăng chủ yếu bởi GFX-N5 e3746651b/ffa6b6e70/7e310b725: lamp glow +30472 triangles ở T1. Census độc lập lưu scene_delta.json. |
| `tests/cvhflag1_runtime.test.mjs` | FAIL / FAIL | PASS / PASS | pin-stale | Ghim nguyên byte world.js ngoài marker CVH; GFX-N2 639dab939/0cec2a3c3 đổi texture Nhà hát. Diff đã chuẩn hóa nằm trong cvh_pin_diff.patch. |
| `tests/e3b_buildings.test.mjs` | FAIL / FAIL | FAIL / FAIL | base-env | Cùng ENOENT audit/herokit_keep_v1.json trên HEAD/control. |
| `tests/entry1_name_layout.test.mjs` | FAIL / FAIL | PASS / PASS | pin-stale | :91 chờ CAPTCHA nạp ngay; phone-D 28a1b96ad cố ý nạp lười ở TIER<=1. Chạy lại tuần tự sau timeout tranh GPU ban đầu. |
| `tests/gfx_gbfxa_late.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/gfx_x0dfu_off.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/gfx_xb10ardy_street.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/gfx_xb2c_runtime.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/gfx_xb5b8_contract.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/gfx_xb5bpln_injection.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/gfx_xb7_hooks.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/ld_queue_client.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/lean_hud_pc_tablet.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/lm/cifix105_oracles.test.mjs` | FAIL / FAIL | PASS / PASS | pin-stale | Chạy lại cùng oracle toàn-world của centralstrip_integration; cùng nguyên nhân GFX-N5, không phải THCS. |
| `tests/net/avatar_update_ranges.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/net/durtext.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/net/fixride.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/net/gamehooks.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/net/helmet_remote_relb.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/net/helmet_state_relb.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/net/helmets_n1.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/net/n1_preload.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/net/n1_remote.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/net/n1_rig.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/net/nametags.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/net/nqod1_standin.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/net/preship_fix-input.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/net/remote_avatars.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/net/remote_feel.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/net/remote_look.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/net/remote_pose.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/net/traffic_cd12r_b_dormant.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/nq/nqoe_cert.test.mjs` | FAIL / FAIL | FAIL / FAIL | pin-stale (base) | :124/CERTIFIED_ROWS:33 ghim SHA-256 15d0c407; asset thực 93a262d0, NQTAGPLAINB 76247b71; assets.js được repin tại 9e86c4f06. |
| `tests/nqo/nqoc_build.test.mjs` | FAIL / FAIL | PASS / PASS | REGRESSION (tooling) | :236 -> tools/char/nqo/runtime_motion.mjs:16 trích alignSoles nhưng thiếu remoteSoleMatrices sau 01bbc2aad; runtime game có closure đúng. |
| `tests/pages/build_pages.test.mjs` | FAIL / FAIL | FAIL / FAIL | pin-stale (base) | :263 ghim D_portrait_man_ga.webp 42648 byte; thực tế 10650. Asset đổi 530e31c67 trước release-2. Đã tăng timeout từ 240 lên 1200 giây. |
| `tests/pol1_ui.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/v2/g15c_runtime.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/v2/g4b_isolation.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/v2/g4c_isolation.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/v2/g5b_integration.test.mjs` | FAIL / FAIL | FAIL / FAIL | base-env | :166 snapshot float khớp lỗi control, ví dụ heaveVel 0.005699907018057703 so với 0.005699907018057714; plain còn thiếu loader. |
| `tests/v2/g5d_acceptance.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/v2/g5f_isolation.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/v2/i1a_offgraph.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/v2/i1e_activation.test.mjs` | FAIL / FAIL | FAIL / FAIL | base-env | :153 gọi cleanup tools/qa/i1_boot_smoke.mjs:284 dùng /proc; ENOENT trên Mac. Dọn riêng fixture sau khi xác minh PID, ancestry và cwd; giữ lỗi test nguyên trạng. |
| `tests/v2/nx181_unlock_notice.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/v2/nx25_transport_ports.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/v2/nx26_photo_host.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/v2/nx272_story_view_lifetime.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/v2/nx27_shop_geometry.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/v2/nx33_photo_prepare.test.mjs` | FAIL / PASS | FAIL / — | base-env | Node plain thiếu loader three/js hoặc DOM; cùng lỗi control, mode preload đạt. |
| `tests/world1_ridge_dragons.test.mjs` | FAIL / FAIL | FAIL / FAIL | base-env | :56 hash buffer Chùa Dư Hàng 170ccab5 thay vì c9644952 giống hệt control; plain thiếu loader. LMSIGN1 chỉ thêm metadata entrance, không đổi buffer. |

Oracle ngân sách centralstrip/cifix105 ghim toàn world, không chỉ công viên. Census độc lập ở T1: HEAD 31.034.763 triangles / 4.873 calls, control 31.003.846 / 4.870. Chênh tổng 30.917 triangles; phần lamp glow +30.472 và lamp pools +586 là tác nhân chính, thuộc GFX-N5. PARK thêm 9.593 triangles; THCS thay bớt hình học cũ, tắt THCS trong probe còn làm tổng tăng. Không quy nhầm lỗi pin này cho THCS/PARK. Chênh nhỏ về tổng không chứng minh không ảnh hưởng hiệu năng; chỉ giải thích assertion đã ghim một trạng thái cũ. Chi tiết `E/scene_delta.json`, `E/world_census_*`, `E/cvh_pin_diff.patch`.

Regression công cụ, mức LOW đối với việc kiểm chứng: `tests/nqo/nqoc_build.test.mjs:236` ném `remoteSoleMatrices is not defined` qua `tools/char/nqo/runtime_motion.mjs:16`. Tool trích thân `alignSoles` bằng `new Function` nhưng bỏ sót biến closure thêm trong `01bbc2aad`. HEAD đỏ, control xanh cả hai mode. Runtime game có biến thật tại `js/n1_character.js:538`; không suy thành crash người chơi. Sửa tối thiểu đề xuất là khai báo `remoteSoleMatrices=null` cho oracle local hoặc truyền đủ closure qua factory chung; không sửa test/product trong job này.

### Runner native ngoài .test

`tests/nq/nq13_native_smoke.mjs` là runner riêng, không phải file `.test.*`; đã chạy thêm hai mode trên HEAD và hai mode trên control, mỗi lượt gồm NQ ON/OFF ở T1/T3: **16 kịch bản**, không cộng vào 884 lượt ở trên. Wrapper `E/run_native.mjs` giữ nguyên assertion của runner, chọn Chrome thật với ANGLE Metal và chặn HTTP ngoài loopback. Mỗi lệnh có `timeout 2100`, đi qua `gpulock.mjs run --timeout-sec 1800`; mode preload thêm `--import ./tests/net/register.mjs`. Control được chọn bằng `NQV_ROOT=E/control_9e86` (đường tuyệt đối khi chạy).

| Kịch bản | HEAD plain / preload | Control plain / preload | Phân loại |
|---|---|---|---|
| NQ ON, T1 | FAIL / FAIL | FAIL / FAIL | base-env: cùng `30 indoor renders timed out` tại runner dòng 72. |
| NQ ON, T3 | FAIL / FAIL | FAIL / FAIL | base-env: cùng timeout lấy mẫu scene trong phòng. |
| NQ OFF, T1 | FAIL / FAIL | FAIL / FAIL | Pin cũ tại dòng 100: chỉ chấp nhận `flag.js`, thực tế cả hai commit còn tải `shared/ceremony.js` và `content/nq/ceremony.json`. |
| NQ OFF, T3 | FAIL / FAIL | FAIL / FAIL | Cùng pin danh sách request đã đỏ trên base. |

Cả 16 kịch bản đều qua bước ready, HEAD trong 6,720–7,672 s, control trong 7,799–8,725 s; renderer đều báo `ANGLE Metal Renderer: Apple M5 Ultra`. Runner phục vụ cây source trực tiếp, không có fallback asset đóng gói, nên còn các HTTP 404 giống nhau ở `/assets_lite/...` và `/assets/...`. Số lỗi 404 thay đổi theo tiến độ request; assertion gây dừng ở từng kịch bản khớp HEAD/control. Không coi những lượt này là acceptance PASS hoặc là bằng chứng regression của hotfix. Lượt HEAD plain đầu không lấy được GPU lease trong 180 s đã được thay bằng lượt thực sự chạy xong 93,41 s; giữ cả log để truy vết.

Bằng chứng cuối: `E/native_head_plain_final/boot.json`, `E/native_head_import/boot.json`, `E/native_base_plain/boot.json`, `E/native_base_import/boot.json`; lệnh và exit code trong `E/final_gpu.py`, `E/tests/gpu_retry_results.json`, `E/tests/gpu_final_results.json`. Không sửa assertion của runner. Các helper/fixture còn lại dưới `tests/nq/` đã được xét trong danh mục; fixture module executable cũng được chạy cả hai mode.

### Regression mới và probe tập trung

`E/review_regressions.test.mjs` chạy router sản phẩm với ba assertion mới: người xem ngoài trường không nhận danh tính; người mang tên ở ngoài bị loại; tên mới chưa duyệt chỉ trả vai/khóa. HEAD **3/3 PASS** ở cả plain/preload, release-2 `9e86c4f06` **3/3 FAIL** ở cả hai mode. File tự load register ở câu đầu, các repo import đều dynamic sau đó. Negative control được ghi bằng `NQV_ROOT` trỏ control, không thay mã sản phẩm.

Base bắt buộc cho selector là `c0c52f76`, trùng chính commit sản phẩm đang kiểm chứng. Trong nhiệm vụ không sửa mã, không thể vừa FAIL trên commit đó vừa PASS trên cùng mã HEAD. Vì vậy không giả vờ có “fails-on-c0c/pass-after”: dùng release-2 `9e86c4f06` cho negative control theo yêu cầu đối chứng; ghi rõ giới hạn này.

`E/packaged_font_probe.test.mjs`: 3/3 ở cả hai mode, **assert sự tồn tại lỗi B1**, không phải acceptance PASS của build. `E/board_reconnect_probe.test.mjs`: 2/2 ở cả hai mode, xác nhận hold 300 s sau GET lỗi và control gửi ngay sau GET thành công. Các probe chẩn đoán không được cộng vào 814 lượt PASS của repo. ESM syntax đã kiểm tra toàn bộ script JS/MJS mới bằng `node --input-type=module --check < file`; không có code tracked nào thay đổi.

### Selector bắt buộc

Chạy `HPW_NO_DEPLOY=1 timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base c0c52f76fb770513e0763d7b01dde7c29458314d --run`. Lượt đầu trước khi thêm report: `changed=0`, `TEST_SELECT pass=0 fail=0 files=0 ms=0`.

Sau khi stage đường dẫn report, selector đã chạy tập con sau (log `E/test_select_final.log`):

```text
TEST_SELECT_INFO base=c0c52f76fb770513e0763d7b01dde7c29458314d changed=17 selected=69/2154 full=no graph_ms=1629 parsed=5918 reparsed=5918
TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs
TEST_SELECT_FAILED tests/nqo/nqoc_build.test.mjs
TEST_SELECT_FAILED tests/pages/build_pages.test.mjs
TEST_SELECT pass=974 fail=2 files=68 ms=447952 skip=8
```

`changed=17` gồm report và 16 file tạm của hai fixture `rgclean3m-plans-*` do ma trận test đang chạy tạo rồi tự dọn; không phải 17 thay đổi sản phẩm. Tập được chạy rộng hơn tập riêng docs. Working tree cuối chỉ có report. `TEST_SELECT_DARWIN_SKIP` là quarantine `/proc` đã chỉ định trên Mac, base/env, Linux CI chạy lại. Selector có chờ slot, không coi chờ là NO-GO. Không chọn FULL nên không có `SELECTOR_FULL_SKIPPED`, không chạy full suite. Hai FAIL đã phân loại đầy đủ: NQOC là regression tooling; build_pages là pin-stale có từ base. Số pass/fail của selector là case, khác lượt file/mode trong ma trận.

## Ngoài WRITE_SET (cần thiết)

Không có thay đổi mã sản phẩm ngoài phạm vi. Chỉ thêm báo cáo được yêu cầu trong docs và script/evidence bỏ qua bởi Git dưới E.

## Test oracles updated

Không có. Không sửa hoặc nới assertion để làm xanh.

## Incidental

Không có chỉnh sửa census/registry/fixture được commit. Các test pages tự tạo rồi dọn thư mục fixture trong worktree; selector có bắt được một số file tạm trong lúc chạy, được ghi rõ ở phần selector. Mọi test temp do runner của job tạo trực tiếp nằm dưới `/Users/macstudio/hp-world-work/tmp/NQVERIFY3`.

Test I1e cũ gọi `/proc` trên Mac và không dọn được fixture detached sau assertion đỏ. Chỉ SIGTERM các PID fixture cụ thể do chính các runner HEAD/control của job sinh ra, sau khi kiểm tra lại chuỗi cha còn nối tới runner/timeout của lượt chạy và cwd nằm trong worktree/control. Không gửi tín hiệu theo tên, port hoặc SHA. Bằng chứng trước/sau: `E/i1e_process_audit.json`, `E/i1e_manual_cleanup.json`, `E/i1e_control_plain_audit.json`, `E/i1e_control_plain_cleanup.json`, `E/i1e_control_import_audit.json`, `E/i1e_control_import_cleanup.json`.

## Bàn giao và kết luận

Hoàn tất tổng hợp lúc 2026-11-19T07:19:04+07:00. Báo cáo tracked duy nhất: `docs/NQVERIFY3_REPORT.md`; bản giống từng byte tại `E/NQVERIFY3_REPORT.md` và `/Users/macstudio/hp-world-work/jobs-out/NQVERIFY3/NQVERIFY3_REPORT.md`. Những đường `E/...` trong báo cáo là evidence trong worktree; bản bàn giao giữ cùng cấu trúc dưới `/Users/macstudio/hp-world-work/jobs-out/NQVERIFY3/E/`.

Owner package: `E/owner/index.html`, ảnh GPU thật với chú thích tiếng Việt, biểu đồ canvas, `E/owner/tom_tat.txt` tám dòng. Bảng đủ 442 file: `E/test_classification.csv`; các lần thử lỗi harness/pilot được giữ và phân biệt rõ. Không commit E. Không push, deploy, Docker, restart production hoặc truy cập địa chỉ chơi thật. Chỉ dọn server/browser/fixture và thư mục tạm của chính lượt kiểm chứng.

Chưa thể nghiệm thu người chơi công khai trên gói build này vì B1 chặn boot. Sau khi chủ sửa B1, cần chạy lại gate dist nguyên trạng; ba vấn đề MEDIUM có repro và sửa tối thiểu ở phần phát hiện. Phép đo Safari hiện tại là chẩn đoán trên Mac, chưa chứng nhận bộ nhớ/iOS phần cứng thật.

STATUS: NO-GO: dist c0c52f76 lỗi parse CSS font THCS, chặn người chơi vào phố
