# LOAD-TEST — máy chủ cục bộ, 26/10/2026

## Phạm vi và kết luận

**Khuyến nghị tối nay: CAPACITY=50 cho beta kín có người giám sát; chưa đủ bằng chứng mở công khai đầy đủ gameplay.** 100 CCU là bậc cao nhất qua mọi ngưỡng harness; trần beta không quá một nửa mức này. 200 CCU trượt: event-loop p99 (max)=163.58 (< 20 ms); RTT p95/p99=44.75/91.28ms. Giữ nguyên ngưỡng, không nhận an toàn chỉ vì tick thấp. 400 bị hủy sau58.2s, không tính là bài5phút. Các bậc còn lại không chạy sau khi dừng. Đây không phải chứng minh giới hạn phần cứng: workload, scheduler và tải nền cùng ảnh hưởng.

Chưa chứng nhận CCU production cho toàn bộ gameplay yêu cầu. Bảng dưới đo được sức tải WS + HTTP có nhịp nghỉ; nghề chỉ nhận hợp đồng, Hội/Nhóm chủ yếu đọc trạng thái, nhiệm vụ nhóm còn bị authority từ chối và nội thất chỉ thử vào khi bot thực sự đi ngang cửa. Không có hoàn thành nghề/Nhóm, không seed XP/quỹ/identity hoặc giả mạo hành động để biến request bị từ chối thành tải thành công. Vì vậy không suy từ kết quả này ra 1000+ người chơi thật hay production Supabase/Cloudflare.

Chạy 2026-10-26T04:58:30.082Z → 2026-10-26T05:19:36.877Z; base d6a1be2ad9035811e77888d41bc8b274126ea0a7; image sha256:f0447a603a345043b3daa310c4bf0b26837620b85ef89995fca6546c535701e8. Máy AMD Ryzen AI 9 HX 370 w/ Radeon 890M, 24 logical CPU, 31.1GiB RAM.

## Môi trường và cách đo

Compose hiện có, production/uWS/NET_WORKERS=0/SNAP_DELTA=true; game4CPU/2GiB, PG17 2CPU/1GiB/max_connections40/shared_buffers128MB; pool runtime10. DB disposable local, schema public với các bảng game do migration tạo; không phải role/TLS/session-pooler/schema game của Supabase. Chỉ portal publish127.0.0.1:11180–11181, không tunnel/backup profile, không production credential. CAPACITY=1000 để đo tới800. Auth guest thật, invite tắt riêng môi trường thử; không đo Google/Turnstile/Auth WAN, voice, upload/Storage hoặc Auth deletion worker.

Mỗi bậc hoàn tất370s: ramp45s, bỏ70s đầu, giữ300s theo đồng hồ harness (thời gian tiến trình ngoài có thêm khởi động/kết thúc). Bot đi/chạy/xe máy trên đồ thị đường thật, STATE/PING/READY/CHAT thật; chat30–120s, HTTP8–25s, không tạo rớt mạng chủ động. Bot đầu vào không đồng nghĩa CCU: CCU live được đọc riêng. Giữa bậc chỉ restart game thử để bỏ60s limbo; DB giữ dữ liệu tổng hợp. Dừng tăng nếu thiếu>5%CCU, tick p99>40ms hoặc degrade>=2 trong>10% mẫu steady, hay gate harness lỗi. Runner ban đầu chỉ tự xét tick/degrade/CCU và lỡ bắt đầu400 trước khi đọc gate event-loop200; đã hủy400 bằng PID con sở hữu, finally dọn sạch. Runner bàn giao còn kiểm mọi acceptance FAIL trước bậc kế tiếp. Không sửa dữ liệu thô200/400 để che lần này.

Tick/DB/flush là **giá trị lớn nhất của phân vị rolling** trong steady; không phải phân vị gộp mọi tick. Ring histogram2048 mẫu. RTT là histogram gộp PING của bot trong toàn lượt, gồm ramp. Process CPU tính theo1core; Docker CPU cũng theo1core; host CPU tính theo toàn24CPU. CPU là trung bình process/host và đỉnh container; RAM là đỉnh. WS bandwidth là delta byte counter/steady, không gồm HTTP/TCP/TLS; NetIO container lưu thô riêng, có cả DB và traffic proxy nội bộ nên không cộng các container để suy WAN.

Tải nền trước bot (6 mẫu): CPU host trung bình63.7%, đỉnh78.9%; RAM host đỉnh30.3GiB. Máy đang chạy các QA khác; không dừng tiến trình ngoài sở hữu.

RAM nền đỉnh 30.3/31.1 GiB. Không xác định được phần stall do scheduler/paging/tải QA từ riêng metric game. Giới hạn beta50 cần đi kèm giảm tải nền và kiểm RAM còn trống trước mở; không tự dừng việc khác hoặc coi giảm CCU là cách chữa thiếu RAM toàn máy. Chưa chứng nhận50 người chơi khi vẫn giữ nguyên áp lực RAM này.

## Số đo từng bậc

![Tick p99 theo bậc](LOAD_TEST_TICK.svg)

| Bot | CCU live min–max | Tick p50/p95/p99 ms | RTT p50/p95/p99 ms | WS vào/ra KiB/s | Queue max | Degrade max | Kết quả |
|---:|---:|---:|---:|---:|---:|---:|---|
| 50 | 50–50 | 0.67/1.81/3.60 | 3.34/10.13/25.20 | 10.0/27.9 | 0 | 0 | Đạt tải giới hạn đã nêu |
| 100 | 100–100 | 1.43/3.75/7.29 | 4.50/14.19/35.99 | 20.5/85.3 | 0 | 0 | Đạt tải giới hạn đã nêu |
| 200 | 200–200 | 3.45/9.05/19.52 | 9.00/44.75/91.28 | 42.2/292.1 | 0 | 0 | Dừng tăng |
| 400 | — | — | — | — | — | — | Hủy sau58.2s; không dùng để kết luận |
| 800 | — | — | — | — | — | — | Không chạy |

| Bot | Host CPU TB % / RAM đỉnh GiB | Process CPU TB % / RSS MiB | Game CPU đỉnh % / RAM MiB | PG CPU đỉnh % / RAM MiB | Portal CPU đỉnh % / RAM MiB | DB query p99 / flush p99 ms | DB lỗi |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 50 | 50.1/29.7 | 14.0/204.4 | 19.9/153.3 | 14.9/78.1 | 25.9/21.2 | 3.96/15.43 | 0 |
| 100 | 43.0/30.2 | 17.9/209.3 | 36.6/159.1 | 18.4/81.5 | 19.5/37.2 | 5.66/22.87 | 0 |
| 200 | 49.2/30.5 | 30.9/218.0 | 42.5/168.4 | 21.7/85.3 | 28.9/43.0 | 15.48/25.80 | 0 |

| Bot | Outbox pending max: Talent/Auth/Storage | Độ trễ xử lý outbox |
|---:|---:|---|
| 50 | 0/0/0 | Chưa có mẫu fact/job hoàn tất |
| 100 | 0/0/0 | Chưa có mẫu fact/job hoàn tất |
| 200 | 0/0/0 | Chưa có mẫu fact/job hoàn tất |

## Lỗi, nghiệp vụ, ghi bền và hàng chờ

- **Event-loop 50 CCU:** phân phối các mẫu p99 steady: trung vị 1.32 ms, p95 2.20 ms, cao nhất 2.68 ms; acceptance FAIL=[].
- **Event-loop 100 CCU:** phân phối các mẫu p99 steady: trung vị 2.19 ms, p95 3.42 ms, cao nhất 4.00 ms; acceptance FAIL=[].
- **Event-loop 200 CCU:** phân phối các mẫu p99 steady: trung vị 5.88 ms, p95 71.94 ms, cao nhất 163.58 ms; acceptance FAIL=[{"name":"event-loop p99 (max)","value":163.58,"limit":"< 20 ms","result":"FAIL"}].

- **50 bot:** connectFail=0; close={"1000":50}; decode=0; corrections=0; chat gửi/nhận/từ chối=211/0/211. HTTP theo status/code: xem summary.json (không gộp403/422 vào thành công). Lỗi transport/harness: {}.
- **100 bot:** connectFail=0; close={"1000":100}; decode=0; corrections=0; chat gửi/nhận/từ chối=439/0/439. HTTP theo status/code: xem summary.json (không gộp403/422 vào thành công). Lỗi transport/harness: {}.
- **200 bot:** connectFail=0; close={"1000":200}; decode=0; corrections=0; chat gửi/nhận/từ chối=847/0/847. HTTP theo status/code: xem summary.json (không gộp403/422 vào thành công). Lỗi transport/harness: {}.

Close1000 khi harness kết thúc là đóng chủ động; không tính thành lỗi/ngắt bất thường. ChatPRESET_ONLY ở đây là bot mới gửi câu tự do dù chỉ có quyền preset: đó là thiếu sót của workload, không phải mất gói hoặc lỗi capacity. Không có bài phát chat preset thành công hoặc tài khoản trust cao trong ladder này.

Write-behind vị trí gom2s và flush khi ngắt; flush metric là thời gian thực thi batch, không phải tuổi dirty→durable. Trần thiết kế độ trễ gồm chờ2s cộng thời gian flush; chưa đo crash-loss/SIGKILL trong lượt này. Outbox pending Auth/Storage/Talent được lấy mỗi mẫu trong samples.jsonl; nếu tất cả bằng0 và không phát sinh fact thì **không có mẫu để kết luận độ trễ outbox**. Không chạy worker Auth/Storage ngoài game, không dùng tài khoản thật. Queue0 dướiCAPACITY1000 không chứng minh FIFO/ETA/giải phóng dưới nghẽn; hồi quy queue hiện có không thay cho đo tải chờ.

## CCU tối nay và cấu hình đề xuất

**CCU được chứng nhận cho toàn bộ gameplay production: chưa có. Không khuyên mở1000+CCU dựa vào lượt này.** Nếu tổ chức beta kín sau các gate chức năng: CAPACITY=50 (trần live+limbo+reservation), hàng chờ tự động bật, không cho người chờ giữ WS/game slot; giữ vé60s, poll lease30s và client retry theo server. Đây là trần không quá một nửa bậc100 qua gate, chỉ là biên vận hành thử cho workload giới hạn, không bảo đảm cho nhóm/nghề/voice/upload chưa đo. Chưa mở công khai chỉ dựa vào báo cáo này. Cần tải lại bằng người/bot có tiến trình và identity hợp lệ, hoàn thành nghề/nội thất/Hội/Nhóm, và đo đường Auth/DB thực trước khi gọi là an toàn production.

Giữ automatic degrade và hysteresis hiện có (L1 25ms, L2 35ms, L3 45ms, L4 50ms; quyết địnhp90 tick/lateness, không phải p99). Không tăng ngưỡng để che tải. Giữ NET_WORKERS=0 và SNAP_DELTA=true; bật queue theo capacity, vé60s/poll lease30s. Pool local10 đã đo; nếu dùng Supabase giữ mặc định12+2 background trong pooler15 đã ghi ởKNOWLEDGE, không sao chép10 hoặc tăng24 khi chưa đo pooler thực. PG max_connections40 ở đây chỉ dành DB disposable.

Cấu hình ứng viên cho beta local (chỉ đề xuất, chưa áp vào production):

```dotenv
CAPACITY=50
NET_WORKERS=0
SNAP_DELTA=true
DB_POOL_MAX=10
```

Compose local đang ghim DB_POOL_MAX=10 trong environment; nếu đổi pool phải sửa override tương ứng, chỉ sửa env_file sẽ bị environment ghi đè. Giữ pool nhỏ đã đo, không tăng để che stall event-loop. Không có khóa riêng bật queue; CAPACITY và L4 điều khiển admission.

## Tái lập, thay đổi và dọn dẹp

`$env:HP_LOAD_OUT="C:/Users/Admin/hp-world-work/phaseD/rel/loadtest-new"; node tools/qa/server_loadtest.mjs` (dùng thư mục mới, cổng11180–11181 rảnh; script tạo secret thử ngoàiGit, giữ khóa QA, build/up chỉdb/game/portal vàfinally down-v). Sau đó `node tools/qa/server_loadtest_report.mjs` cùngHP_LOAD_OUT. Không tái sử dụng thư mục bằng chứng cũ vì NetIO/volume/counter cần nguồn gốc rõ.

`npm ci` gốc thất bại vì HEAD không có package.json/package-lock; server npm ci đạt, 0 vulnerability. Hồi quy bot + p95:8/8; hồi quy p95 + stop-gate cuối:3/3 (tổng10 bài khác nhau). Sửa bot bỏ loadTest:true để dùng Auth thường trong production; giữ nguyên server guard403. Thêm optional --gameplay và p95 histogram; không sửa gameplay authority/capacity production/migration. Source runtime tương ứng gói337aa398 trên base ghi bên trên; source-manifest.json chụp trước sửa stop-gate cuối. Lượt launcher lỗi Node path có dấu cách, lượt403 load_test_disabled và lượt chờ khóa bị hủy đều lưu ngoài Git, không tính vào bảng.

Bằng chứng thô: C:/Users/Admin/hp-world-work/phaseD/rel/loadtest-run/ (drill.json, samples.jsonl, metrics.prom.log, <bậc>/report.json, timeseries.json, bots.log). Cleanup: finally đã chạy down-v; cần đối chiếu kiểm cuối trong bàn giao. Không push/deploy.

Kiểm cuối final-verification.json: container0, volume0, listener11180–11199=0, file secret thử còn lại0. Bot con đã thoát hoặc bị hủy đúng PID sở hữu. Không xóa image local để còn đối chiếu digest.
