# CIFIX54 — sửa nhịp di chuyển ride của NX111

Base hiện tại: `5e7903c3a512183fd255e4d310b20a7cb0a09786`. Đã đọc primer trước khi khảo sát mã, sau đó đọc `CLAUDE.md`, phần liên quan trong `KNOWLEDGE.md`, đặc tả NXZbR và patch/log đính kèm. Controller và test NX111 trên base khớp nguyên byte với phần thêm mới trong `culprit.diff`; bằng chứng `culprit-comparison.json`. Không dựng lại tổ tiên noibo.

Đúng lệnh CI tái hiện **2 đạt / 1 hỏng / 0 skip**, exit 1, 181,126 s. Hai ca import/CLI đạt; ca real-route hỏng ở `nx111_social.test.js:101`, ride trả `scenario_failure_Error`. Rental/eat, đối soát và shutdown của lượt đó đều đạt. Đây chưa phải tệp đã xanh trên base.

Nguyên nhân nằm trong `server/bots/v2_scen_social.mjs` do NXZbR thêm: `runRide` tính bước đi bằng `8 * (performance.now() - last) / 1000`, nhưng heartbeat 1 Hz ở `:198` vẫn gửi tọa độ cũ với timestamp STATE mới ở `:188`. Khi vòng di chuyển bị chậm, bước kế tiếp tiêu cả thời gian mà máy chủ vừa nhận là đứng yên. Timestamp và tọa độ vì vậy không còn mô tả cùng một chuyển động.

Trace chỉ đọc trên server thật ghi hành khách bị từ chối SPEED ở các bước 6,3838 m/50 ms, 8,3254 m/152 ms và 9,1392 m/254 ms. Bước thứ ba gây CORRECT; bot vẫn gửi epoch 0 nên sau đó bị kick 4009. Chờ PONG cuối chuyến mới báo `wait timeout`; `safeError` rút lỗi thành `scenario_failure_Error`, che nguyên nhân ở phía trước. `trace2.jsonl` và `diagnosis.json` giữ số thô, tọa độ, giới hạn và chuỗi lỗi. Đây là kiểm tra chức năng, không phải đo hiệu năng trong hộp.

Sửa tại `server/bots/v2_scen_social.mjs:1116`: giới hạn `dt` tối đa 0,1 s, đúng một nhịp sleep 100 ms, nên mỗi bước tối đa 0,8 m ở vận tốc mục tiêu 8 m/s. Khoảng chờ lâu làm chuyến đi lâu hơn, không biến thành cú nhảy sau heartbeat. Giữ nguyên đường đi, ghế do máy chủ cấp, cách gửi STATE, xác minh quãng đường/vị trí/freshness, ba chuyến cộng từ chối chuyến thứ tư, replay và tính tiền. Không sửa validator, provider, ngưỡng hoặc timeout để làm xanh.

Đặc tả gốc NXZbR TASK 6 yêu cầu “Actual seated WS passenger, speed-plausible travel >=max(150 m,0.6*planned), finish <=40 m from destination with fresh observations” và “STATE messages >=45 ms apart”. Bản sửa thực hiện đúng yêu cầu này; không cần đổi kỳ vọng.

Thêm `server/test/nx111_ride_cadence.test.js:7`: làm chậm đúng một nhịp `runRide` từ 100 ms thành 4 s, trong khi clock, interval heartbeat, HTTP, WebSocket, validator và dịch vụ thanh toán vẫn chạy thật. Ca kiểm tra xác nhận việc gây trễ thực sự xảy ra, đủ ba chuyến counted/seated, pair cap, 0 CORRECT/decode error, quãng đường/destination/freshness và đối soát/shutdown. Cùng byte test này đỏ trên controller gốc rồi xanh trên bản sửa; không có skip/TODO/env gate. File có timeout 285 s, hoàn tất sau sửa trong 154,643 s, dưới ngân sách 300 s/tệp của NXZbR.

Không sửa bất kỳ test có sẵn nào. SHA-256 `server/test/nx111_social.test.js` vẫn là `75f2f1982f20b17e360536f7b4e4a1b56eb5aa8762fbe51b0f671e396edb721d`, trùng patch thủ phạm. Không đổi giá trị cũ → mới hay áp dụng ngoại lệ sửa kỳ vọng tại mục 3 của CIFIX54.

`KNOWLEDGE.md:1` và nhật ký §10 ghi nguyên nhân, bẫy PONG che lỗi di chuyển và cách giới hạn bước. Tất cả thay đổi gồm controller, test mới, kiến thức và báo cáo này.

| Kiểm tra | Lệnh từ gốc repo | Đạt | Hỏng | Skip | Exit |
| --- | --- | ---: | ---: | ---: | ---: |
| Base, đúng lệnh CI | `cd server && node --test --test-concurrency=1 test/nx111_social.test.js` | 2 | 1 | 0 | 1 |
| Sau sửa, đúng lệnh CI | cùng lệnh CI | 3 | 0 | 0 | 0 |
| Ca gây trễ mới trên controller gốc | `cd server && OUT=/work/evidence/CIFIX54/cadence-before node --test --test-concurrency=1 test/nx111_ride_cadence.test.js` | 0 | 1 | 0 | 1 |
| Ca gây trễ mới trên bản sửa | `cd server && OUT=/work/evidence/CIFIX54/cadence-after node --test --test-concurrency=1 test/nx111_ride_cadence.test.js` | 1 | 0 | 0 | 0 |
| Capture/harness I1g liên quan | `cd server && node --test --test-concurrency=1 test/i1g_capture.test.js test/i1g_harness.test.js` | 12 | 0 | 0 | 0 |

Đúng lệnh CI sau sửa đạt **3/0/0**, exit 0, 235,017 s; tổng bốn tệp kiểm tra trên candidate là **16 đạt / 0 hỏng / 0 skip**. Các lượt trên đều cancelled=0, TODO=0. `test-results.json` giữ số đếm và SHA-256 của từng TAP. TAP lần lượt là `before.tap`, `after.tap`, `cadence-before.tap`, `cadence-after.tap`, `i1g-nearby.tap` dưới `/work/evidence/CIFIX54/`. I1g là kiểm tra vùng liên quan trên candidate, không có lượt đối chứng base riêng; không suy diễn số trước sửa cho hai tệp đó. Biến OUT của test mới chỉ chọn nơi giữ capture/summary.

Chẩn đoán thêm, không dùng làm thay thế lệnh CI:

- `cd server && node --import /work/evidence/CIFIX54/trace.mjs --test --test-concurrency=1 test/nx111_social.test.js`: 2/1/0, exit 1; `diagnostic.tap`, `trace.jsonl` ghi PONG timeout và socket đã bị kick.
- `node --import /work/evidence/CIFIX54/trace2.mjs server/bots/v2_scen_social.mjs --seed 111 --run-id cifix54_trace --only rental,ride --out /work/evidence/CIFIX54/trace-run.jsonl`: exit 1, NO-GO; `diagnostic2.log`, `trace2.jsonl` xác định các STATE bị SPEED/CORRECT trước timeout. Hook chỉ chèn chẩn đoán vào bản module nạp trong bộ nhớ và ghi log ngoài repo, không thay phản hồi/clock/luật.

Ca gây trễ sau sửa có đủ ba chuyến, mỗi chuyến đi được 180,7534 m so với kế hoạch 270,284–270,313 m, sai số đích dưới 0,025 m. Khoảng STATE tối thiểu trên từng chuyến trên 99 ms, tuổi observation lớn nhất dưới 132 ms; không CORRECT/decode error, không server error, đối soát và shutdown PASS. Capture nguyên bản có stop cuối, không chỉnh sửa JSONL.

Đã xem lựa chọn bằng `node /work/attach/primer/test_select.mjs --base 5e7903c3a512183fd255e4d310b20a7cb0a09786 --json`: `full=false`, 36/1511 tệp; `selection-code.json` giữ lý do. Chỉ chạy test đích, ca hồi quy mới và hai tệp I1g cùng vùng theo yêu cầu CIFIX54; không chạy các scanner Pages/render/release bị chọn lan truyền hoặc cả bộ. Không có dòng `TEST_SELECT pass=… fail=…` từ lượt `--run`, không coi các tệp chưa chạy là đạt. CI noibo chạy đầy đủ sau gộp.

Ca CI cuối cũng có ba chuyến counted/seated, pair_cap, 0 CORRECT/decode/server error và đối soát/shutdown PASS; `after-ride.jsonl.summary.json` giữ chi tiết. Controller đã kiểm có SHA-256 `80085b0174ff44991cd1c1eaed861dc21152ccb0edf58765a19bb37eca884cc0`; không đổi mã sau các lượt xanh.

Không đổi asset/ASSETS_SHA, dependency, package/lock, `tools/ai`, cấu hình vận hành hoặc các đường dẫn bị cấm. Không cài gói, push/deploy, mở trình duyệt hay dùng tác tử con. Nghiệm thu tĩnh sau commit: `node /work/attach/primer/accept_check.mjs --tag CIFIX54 --no-tests --out /work/evidence/CIFIX54/accept.json` đạt `ACCEPT_SUMMARY ok=1 status=GO fails=-`. Cảnh báo `tests_skipped` phản ánh lựa chọn `--no-tests`; các test chức năng đã chạy bằng các lệnh hẹp ở trên theo chỉ dẫn việc.

STATUS: GO
