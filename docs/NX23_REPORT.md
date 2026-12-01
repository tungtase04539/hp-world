# NX23 — vòng đời và kiểm đếm netprobe (2026-11-09)

Base của hộp: `e01a656575af81f62b241284709fc58591f3f100` (`git rev-list --max-parents=0 HEAD`). Manifest đầu vào ghi noibo `9e3d9735f3efd56f689c813ed0f0176a835cdd14`; đây là mốc nguồn của bản snapshot, không phải SHA commit gốc của hộp.

Kết luận đã kiểm: lỗi `1 !== 0` là giả định đồng bộ của test về thứ tự đóng client/server. Chưa thấy rò tài nguyên runtime trong các đường vòng đời được kiểm. `server/src/api/netprobe.js` giữ nguyên từng byte; các giới hạn PROBE, mã giao thức, stats `{open,perIpKeys}`, API và helper dùng chung không đổi.

## Bằng chứng đỏ và thứ tự sự kiện

- Đã đọc primer, CLAUDE.md và các bài học server/test J8/J15, port 0, PGlite/teardown trong KNOWLEDGE.md. Không sửa sổ tay dùng chung.
- SHA256 của attachment 4.900 byte khớp MANIFEST: `164c2ad41edb1c59fff3a7ae733e4cfb40423f984103728ca40b4a370ee0b140`, xác minh trước khi chạy. Tám điều kiện REQUIRES/REQUIRES_NOT được kiểm trên blob Git base bất biến.
- Probe đính kèm trên base: exit 1, `open=1`. Test ops thật trên base: 5 đạt/1 lỗi, đúng assertion open tại thân test `/probe answers PING…`.
- Đã thêm và chạy hồi quy mới trước khi sửa ops/runtime. Hồi quy thực thi chính thân test ops đang sở hữu, thay các helper I/O bằng lịch điều khiển, chạy route từ `register(app)` thật. Nó đỏ ở assertion `1 !== 0`, không phải lỗi thiếu module/marker. Bản test/fixture đỏ được lưu ngoài repo.
- Lịch cưỡng bức: client close socket 2 quan sát `{1,1}`; callback close server được giữ đến lượt `setImmediate` kế tiếp rồi mới về `{0,0}` và hủy lifetime timer đúng một lần. Lịch bình thường và lịch trì hoãn đều đạt sau sửa; cố tình bỏ cleanup bị barrier từ chối.
- Loopback thực dùng transport `ws`, game/admin port 0 và PGlite memory qua `bootTestServer`, không DB/tài khoản/mạng ngoài. Đã thấy server close trước client cho normal close; client close trước server cho policy 1008, burst 4006, terminate 1006 và shutdown 1001. Ở client close 1008/4006, stats còn `{1,1}`; sau callback server là `{0,0}`.

Raw logs và metadata lệnh/exit code: `/work/evidence/nx23/`. `new-regression-red.log`, `base-probe.log`, `base-ops.log`, `lifecycle-first-green.log` giữ riêng bằng chứng đỏ/xanh. Một lỗi đồng hồ tĩnh trong lần dựng harness đầu đã được sửa trước khi chấp nhận bằng chứng đỏ; log thử nghiệm vẫn giữ.

## Sửa đồng bộ và các kiểm soát

`waitProbeStats` chỉ dùng trong fixture NX23 và hai test ops được phép sửa. Barrier so cả hai trường với giá trị kỳ vọng tường minh, dùng `performance.now()` và nhường event loop bằng `setImmediate`; hết hạn báo kỳ vọng và stats cuối. Mặc định 2.000ms. Không dùng sleep để đoán cleanup. Khoảng nghỉ giữa các PING gốc vẫn phục vụ chính sách min-gap.

Protocol chờ `{open:0,perIpKeys:0}` sau từng close, giữ assertion mã đóng và open gốc. `waitClose` được đăng ký trước send policy/burst. Bỏ sleep reclaim 100ms; chờ `{7,1}` sau đóng một socket trong tám sibling cùng IP, rồi `{8,1}` sau mở lại. Các reason thật được kiểm riêng trong integration loopback; attachment cố ý trả reason lịch điều khiển.

| Kiểm soát | Kết quả hiện tại |
| --- | --- |
| Close hai lần | Không giảm đếm/hủy timer hai lần; không underflow |
| Sibling cùng IP, reuse slot | Guard 429 khi đủ; chưa giảm trước server close; 8→7→8, luôn một IP key |
| Lifetime 60.000ms | Gọi callback đã bắt, yêu cầu close 1000 `probe: done`; hủy khi hoàn tất |
| Callback timer đã xếp hàng sau close | Không close lại, không phục hồi state, kể cả close thường trước expiry |
| Tổng MAX_CONNS | 256 IP riêng trong harness, guard 503; không mở 256 socket thật; nhường/mở lại được |
| Per-socket | 64 PING đúng gap được trả; PING thứ 65 đóng 4006 `probe: limit` |
| Held cleanup | Deadline 30ms báo expected `{0,0}`, last `{1,1}`; thả callback thì đạt |
| Mutation no-decrement | Barrier từ chối last `{1,0}` |
| Mutation IP-key leak | Barrier từ chối last `{0,1}` dù open đã zero |
| Cố tình bỏ callback cleanup trong owned protocol | Barrier 2.000ms từ chối last `{1,1}` |
| Loopback | PING/PONG, policy/reason 1008, burst/reason 4006, normal/terminate, 429/reuse đều đạt |
| Stop khi còn tám socket | Close 1001 `shutdown`, stats chính xác `{0,0}`, transport connections 0, timers 0 |
| Stop/dispose lặp | app.stop trả cùng promise; bộ dọn listener của fixture gọi hai lần được |
| Sở hữu tài nguyên | Không còn conn trong tập route hoạt động, timer socket hay listener close của fixture; mỗi timer hủy một lần |
| Assertion thất bại khi socket còn mở | Cố tình ném assertion; finally vẫn đóng/terminate và stop có hạn chót, stats/timers/listeners về zero |

Mọi socket/app có finally và deadline dọn dẹp. Chỉ bắt reference/timer của route qua harness cục bộ, không dùng active-handle toàn process. Listener được đếm là observer close do fixture sở hữu; không tuyên bố thay đổi cơ chế listener nội bộ transport/bus. Mutation chỉ nằm trong module nạp trong bộ nhớ, không sửa source runtime trên đĩa.

## Kiểm thử và phạm vi

Lệnh cuối cho hai tệp: `timeout 180s node --test --test-concurrency=1 server/test/nx23_netprobe_lifecycle.test.js server/test/ops_netprobe.test.js` — exit 0, **18 đạt**, gồm 12 kiểm lifecycle, 0 lỗi/skip/todo (`lifecycle-final.json/log`). Lượt xanh đầu trước khi thêm kiểm assertion-failure là 17/17, được giữ riêng. `event_order_final.json` và `lifecycle_matrix_final.json` tách sự kiện và ma trận từ chính log cuối.

`timeout 30s node /work/attach/NX23-in/close_order_probe.mjs --root /work/repo` — exit 0 sau sửa (`probe-final.json/log`). Cùng lệnh thêm `--hold-cleanup` — **exit 1 mong đợi**, hết hạn 2.000ms với expected `{0,0}`, last `{1,1}` (`probe-held-negative.json/log`). Không dùng timeout của process làm kết quả âm.

| Bằng chứng đỏ trên base | Lệnh chính xác | Exit |
| --- | --- | --- |
| Probe đính kèm, open=1 | `timeout 30s node /work/attach/NX23-in/close_order_probe.mjs --root /work/repo` | 1 |
| Loopback ops gốc, 5 đạt/1 lỗi | `timeout 180s node --test --test-concurrency=1 server/test/ops_netprobe.test.js` | 1 |
| Hồi quy mới trước sửa, assertion open=1 trong thân ops thật | `timeout 30s node --test --test-concurrency=1 server/test/nx23_netprobe_lifecycle.test.js` | 1 |

Selector preview cuối mã: `timeout 90s node /work/attach/primer/test_select.mjs --base e01a656575af81f62b241284709fc58591f3f100 --json` — exit 0, `full === false`, 12/1228 tệp. Chỉ chạy lựa chọn sau khi kiểm full=false; không chạy full suite. Lượt chọn đầu đạt `TEST_SELECT pass=119 fail=0 files=12 ms=306633 skip=5`; sau khi thêm kiểm teardown khi assertion lỗi, lượt chọn mã cuối đạt exit 0 với đúng các dòng dưới đây (`selector-final-run.json/log`):

```text
TEST_SELECT_INFO base=e01a656575af81f62b241284709fc58591f3f100 changed=7 selected=12/1228 full=no graph_ms=1005 parsed=3633 reparsed=0
TEST_SELECT pass=120 fail=0 files=12 ms=307148 skip=5
```

Lệnh chạy: `timeout 3600s node /work/attach/primer/test_select.mjs --base e01a656575af81f62b241284709fc58591f3f100 --run`. Không có tên test được chọn bị lỗi nên điều kiện chạy lại tên lỗi trên base không phát sinh; không có lỗi kế thừa còn lại trong tập đã chọn. Lỗi `/probe` có sẵn trên base đã được đóng bằng sửa barrier.

Brand gate: `timeout 120s node tools/ci_brand_grep.mjs --json` — exit 0, 842 tệp runtime JS, 0 hit, 0 stale (`brand-final.json/log`). Quét bổ sung cả bảy tệp thay đổi bằng API cùng công cụ, không cấp ngoại lệ mới: 0 hit trên dòng thêm; ba vị trí tên hãng mạng trong ops là các dòng gốc giữ nguyên (`brand_changed_result.json`).

Định danh runtime: SHA256 base/final cùng `93e06262125b6830c469713f05f1b2bd4fe7a8f18355b3b8ee90730b08aa04b0`. `timeout 20s git diff --exit-code e01a656575af81f62b241284709fc58591f3f100 -- server/src/api/netprobe.js` — exit 0 (`runtime-unchanged.json/log`). Kiểm thêm helper dùng chung cũng không có diff. `contracts_base.json` chứa gate trên blob Git base; `contracts_final.json` chứa REQUIRES hiện hành và Provides khớp/đã chạy 12 kiểm, không skip.

Không có lỗi test được chọn cần chạy lại trên base ở cả hai lượt. Năm skip kế thừa: một kiểm attachment ring do thiếu `R0_OV`, ba kiểm kế hoạch Pages do thiếu Git object `ASSETS_SHA`, một kiểm deploy dùng stub do thiếu hai Git storage object game/audio ghim. Các cảnh báo Git object thiếu trong I1e/Pages không biến thành lỗi test; không khôi phục dữ liệu hay nới test ngoài phạm vi.

Phạm vi tự kiểm: đúng bảy tệp thường được phép (hai docs, ba fixture, test lifecycle mới và ops), không symlink hay ngoại lệ mới, không dependency/asset/generated data vào patch. Toàn bộ thay đổi ops chỉ thuộc hai test protocol/per-IP và dọn tài nguyên của chúng; POST/CIDR/admin test giữ nguyên. Bản diff/stat, lệnh/exit code, kiểm hợp đồng và tự kiểm từng acceptance được lưu dưới `/work/evidence/nx23/self_review.md` cùng các tệp JSON/log trong thư mục đó. Bằng chứng thô hiện dưới 1 MiB, thấp hơn trần 20 MB. Marker Provides có trong module đã thực thi, không có kiểm lifecycle bị bỏ qua. Tự kiểm là bước làm việc cuối trước commit; kiểm nghiệm thu sau commit theo primer được lưu riêng trong `accept_check.json/log`.

Không thay đổi world/render, Activities/chess Board API v1/fishing-kite split, POST/privacy/gateway/admin guard/rate-limit; không cần scene diag. Không cài dependency, không push/deploy. Chứng nhận loopback/harness không thay cho kiểm native uWS, mạng WAN hoặc hiệu năng GPU.

STATUS: GO
