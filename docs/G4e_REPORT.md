# G4eFU — Nem cua bể và cà phê

T1–T3 đã sửa và đo: **69/69 test G4e** (42 cũ giữ nguyên + 27 mới); **14/14 lượt browser replay quality 1.25**, **14/14 ảnh/layout**, **10/10 mẫu profile budget**. P5 của G4e đã hoàn tất trong **một phiên Chromium**. Đối chứng đầy đủ hai suite và native abort được ghi bên dưới.

BASE của lượt follow-up: `9868e4466d21076bf6ce246a46744092fc5822a7` — snapshot một commit sau G4e merge. Preconditions kiểm bằng nội dung: mountNemCuaBe, createCaPhePlugin và g4e_shots.mjs đều có. Không phụ thuộc ancestor/ref noibo cũ. Đã đọc `/work/attach/primer/PROJECT_PRIMER.md` trước mọi thao tác repo. Evidence của lượt này ở `/work/evidence/g4efu/`; các log G4e cũ trong báo cáo trước không được tính là kết quả mới.

## T1 — Lịch thao tác qua mount

`buildCoffee` dành chung một lịch đầu vào cho mọi tap và toàn bộ hold tamp/bloom/second/foam. Chỉ các bước kế tiếp của chính đơn bị dời theo độ trễ; chờ nở và chiết vẫn thụ động, các phin cùng nở/chiết. Collect→serve của từng ly đi liền mạch vì nút R1 vừa đổi phin vừa đưa ly theo ngữ cảnh. Thời gian chiết chừa chỗ cho phần hoàn thiện của cả sáu phin; chỉ tăng số giọt của ly cuối để đạt min duration, nên không đè vào hold của wave khác. Không đổi public exports, schema keys, G0, reaction floor, jitter hay kinh tế.

Test mới `tests/v2/g4e_single_pointer.test.mjs` tái hiện BASE đỏ: collect c43 nằm trong foam c35. Sau sửa, kiểm bất biến không có action khác trong hold, rồi dùng **keyboard thật của mount** hoặc **work intents start/end của touch**, chọn trạm/phin, chỉnh slider, giữ/thả; phin5/6 chỉ đi qua tab4 + nút R1 có thật, R1 điều hướng vẫn bật trong chờ thụ động; không bơm canonical events để vượt lựa chọn UI. Matrix: ba đồ uống × 1/6 phin × thợ cả shift/chủ counter × keyboard/touch; 40 nem/hai chảo đi cùng đường. Một phin ở hai hạng dùng tuning phin band hiện có, không thêm ctx/task key. Tất cả qua G0 scoreLog ≥1.22, đủ completeRecipe, serve cuối đạt min.

42 tests cũ không sửa. Fixture cà phê chỉ sinh lại timestamps/reaction theo lịch mới bằng helper fixture hiện có; các dải perfect/average/sloppy/bot vẫn đạt test cũ. `schema-compatibility.json` đối chiếu toàn bộ key shapes trên bốn hạng; task/log lưu từ BASE vẫn replay bằng plugin mới qua G0 quality1.25, không regenerate stored task. Mẫu cuối 240 task từ40seed qua bốn hạng và đơn muối giữ quality≥1.22, min duration và cửa sổ bloom perfect (`final-schedule-sample.json`); regression suite là bằng chứng chính.

| Task browser | Events | Max UTF-8 bytes/event | Max body bytes | Serve cuối / min (ms) |
| --- | ---: | ---: | ---: | ---: |
| 40 nem / 2 chảo | 1000 | 144 | 129490 | 380600 / 380000 |
| 18 ly hỗn hợp / 6 phin | 282 | 141 | 36871 | 381932 / 380000 |
| Counter 24 ly muối / 6 phin | 408 | 141 | 52248 | 461341 / 460000 |

Mọi body gồm hai ID 160 ký tự null để dành đủ escaped bytes. Trần giữ 2000 events / 256 bytes mỗi event / 262144 bytes body. Không thêm end/idle/heartbeat; serve thật là event cuối. Nem không có pointer hold overlap; giữ/rán trên chảo là hai loại thao tác khác nhau. Driver touch bắt đầu nét vuốt lên ở 75% chiều cao để đủ120px trong work238px, nên landscape đạt1.25 thay vì nét bị kẹp119px của review1.2346.

## T2/T3 — Browser và layout đã đo

CLI tự phục vụ repo trên localhost, mở/đóng Chromium qua CDP, chặn service worker; không cần `/opt/box/game-shot.mjs`, browser giữ lại hay sửa g4b_stage.html. Ngoài hộp cần Node24, Chromium và Playwright đã có; đường dẫn truyền bằng --chrome/CHROME_PATH và --playwright/PW_PATH. Nếu không có attachment, CLI dùng các rectangle/hash D5 đã ghim; --d5-root xác minh trực tiếp hai SVG. Lượt đo này đã đọc và xác minh SVG gốc.

Chromium `156.0.8078.73`, WebGL2; `__hp.tier=0`, `__hp.gpu=ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`. Profile T3/T2/T2M/T1/T0 là preset hình/ngân sách, độc lập với tier phần cứng0. Đây là kiểm chức năng và số tài nguyên, không phải FPS/frame-time hay hiệu năng GPU thật.

| Task | Viewport | Keyboard quality | Touch quality | task→actions→log→G0 + harness |
| --- | --- | ---: | ---: | --- |
| Cà phê, thợ cả / 6 phin / 18 ly | 1280×720 | 1.25 | 1.25 | PASS |
| Cà phê, thợ cả / 6 phin / 18 ly | 390×844 | 1.25 | 1.25 | PASS |
| Cà phê, thợ cả / 6 phin / 18 ly | 844×390 | 1.25 | 1.25 | PASS |
| Nem, thợ cả / 40 cuốn / 2 chảo | 1280×720 | 1.25 | 1.25 | PASS |
| Nem, thợ cả / 40 cuốn / 2 chảo | 390×844 | 1.25 | 1.25 | PASS |
| Nem, thợ cả / 40 cuốn / 2 chảo | 844×390 | 1.25 | 1.25 | PASS |

Thêm counter chủ24 ly muối ở1280×720, keyboard/touch đều1.25. Mỗi lượt dùng original task → mount/HUD → canonical log → G0 scoreLog → plugin order details, rồi replayLog/runTask phía Node đối chiếu exact task/score. **0 pageerror, 0 console error, 0 request hỏng.** Dispose hai lần:0 DOM children,0 owned geometries, camera restored; renderer giữ1 texture nội bộ dùng chung cho đến khi đóng browser, job texture bytes0.

Đã xem trực tiếp bốn contact sheets và các ảnh riêng. Mỗi nghề có ba ảnh chuẩn, một greyscale/left-handed T0, một motion-on landscape, hai max-gauge snapshots (portrait/landscape); reduced motion còn được kiểm qua media query + frame.dataset. Nem có đủ bốn gauge, nhãn Gấp lên/trái/phải thay raw direction; cà phê có đủ sáu stage và ba gauge. CSS gói gọn mobile, cho nhãn xuống dòng, giữ kim target trong thanh cả ở100%; không đổi hình chữ nhật work.

Work exact: portrait `[12,254,366,410]`, landscape `[150,84,544,238]` khớp D5 SVG và tuning; PC `[220,130,800,450]` là input rectangle G4b không đổi (SVG PC vẽ G3 projection). `assertG4eLayout` kiểm từng gauge/word có scrollWidth≤clientWidth; text/strip/panel không tràn chiều cao và nhãn nằm trong row/panel. Giữ cả kiểm contrast≥4.5, target≥44px, không overlap của G4b. Marker/drop trang trí có thể vượt row nhưng không được che/cắt nhãn hoặc ra khỏi panel.

| Nghề | Profile | Calls actual/cap | Tris actual/cap | Texture bytes actual/cap | Particles actual/cap | Job lights actual/cap |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| ca_phe | T3 | 3/22 | 2428/12000 | 0/8388608 | 0/160 | 0/1 |
| ca_phe | T2 | 3/18 | 2428/9000 | 0/6291456 | 0/100 | 0/1 |
| ca_phe | T2M | 3/14 | 1896/6500 | 0/4194304 | 0/60 | 0/0 |
| ca_phe | T1 | 3/12 | 1316/5000 | 0/2097152 | 0/30 | 0/0 |
| ca_phe | T0 | 3/8 | 1026/3000 | 0/1048576 | 0/0 | 0/0 |
| nem_cua_be | T3 | 3/22 | 744/12000 | 0/8388608 | 8/160 | 0/1 |
| nem_cua_be | T2 | 3/18 | 744/9000 | 0/6291456 | 6/100 | 0/1 |
| nem_cua_be | T2M | 3/14 | 660/6500 | 0/4194304 | 4/60 | 0/0 |
| nem_cua_be | T1 | 3/12 | 552/5000 | 0/2097152 | 2/30 | 0/0 |
| nem_cua_be | T0 | 2/8 | 404/3000 | 0/1048576 | 0/0 | 0/0 |

Mẫu được render thực tại collect của cà phê và high của nem; resource traversal đối chiếu cùng budget.delta. Sân khấu độc lập có base-room/actor0 và hai host lights, tách rõ khỏi delta job lights0. Không coi đây là tối đa cả thế giới/room có người chơi. `browser/browser.json`, từng PNG+rectangle JSON, raw task/log `.json.gz`, `browser.result.json` (exit0) và `browser-cli.log` giữ toàn bộ số đo. Các attempt thất bại được giữ nguyên: đo CSS khi đang fade, overflow icon trang trí, line-height mobile, kim ở100%, và R1 điều hướng bị tắt trong chờ. browser-before-controls giữ lần PASS cũ dùng intent tabs trực tiếp nhưng đã bị thay bằng lượt cuối click nút thật; không tính bằng chứng cũ thành PASS cho đường điều hướng mới. physical-tabs-first.log giữ hai regression đỏ ở ca muối trước sửa lịch collect→serve. Lượt cuối chạy cả hai nghề trong một session, tự cleanup/thoát.

## Full suites và phạm vi

| Suite (cùng command/Node24) | BASE | Candidate | Exit BASE→candidate |
| --- | --- | --- | --- |
| full tests/v2 | 968 total; 938 pass / 19 fail / 11 skip | 995 total; 965 pass / 19 fail / 11 skip | 1→1 |
| full server | 1722 total; 1704 pass / 2 fail / 16 skip | 1721 total; 1702 pass / 3 fail / 16 skip | 1→1 |

Full server: 2 failure blocks trùng BASE sau khi chỉ bỏ thời lượng; lỗi mới/đổi: ["test/channels.test.js"]. Các lỗi candidate: test/channels.test.js; F2: OPS1 catalog stays byte-identical and unknown kinds fold to ops; /probe answers PING, closes on anything else, enforces the per-socket limits. Raw logs và assertion giữ trong comparison-server.json. Lỗi file channels là native V8/PGlite JIT teardown (ThreadIsolation::UnregisterWasmAllocation), không có assertion đỏ trước abort; hai test cuối file chưa chạy nên tổng full candidate thấp hơn BASE một test dù thêm một failure file. Toàn bộ server source/test giữ nguyên so BASE (server-source-invariance.json). Rerun riêng, cùng command không thêm Wasm flag: exit0, 11 total; 11 pass / 0 fail / 0 skip; raw log server-channels-rerun.log. Không xoá abort khỏi kết quả full suite hay ghi full server là xanh.

Full v2 không lỗi mới/đổi;19 failure blocks trùng nguyên assertion sau khi chỉ bỏ thời lượng:18 module-file failures vì không có bare package `three` ở gốc, và G3c portrait-controls corner-1 clipped outside stage. Không cài npm/pip, không vendor/copy dependency. Server dùng node_modules có sẵn. BASE v2 chạy trước sửa; full BASE server có chồng thời gian với focused/browser/v2 candidate (ghi trong progress.md), còn full candidate server đợi BASE và Chromium thoát, chạy riêng. Không dùng các lượt này làm benchmark.

`comparison-v2.json`, `comparison-server.json` và các `.command/.log/.result.json` giữ tên lỗi/count/exit. Input hashes, scope/hash audit và schema compatibility ở cùng evidence. Chỉ sửa file G4e, thêm một regression test theo pattern G4e và đúng một `## G4eFU` tại EOF KNOWLEDGE.md; các test có sẵn, G0/G4a/G4b/g4b_stage và boot/wiring giữ nguyên.

**I1/GFX sở hữu brand-comment patch tại `js/gfx/profile.js:4`; không áp dụng trong lượt này.** Whole-repo brand gate vẫn có1 finding BASE,77 allowed,0 stale; comment đó giữ nguyên byte. Brand diff của các file sửa sạch. Điều này là gate upstream, không ghi thành brand scan toàn repo đã xanh. Không push/deploy.

```sh
node --test --test-concurrency=1 'tests/v2/g4e_*.test.mjs'
node --test --test-concurrency=1 'tests/v2/*.test.mjs'
(cd server && node --test --test-concurrency=1 'test/*.test.js')
node tools/qa/g4e_shots.mjs --out /work/evidence/g4efu/browser --chrome /usr/bin/chromium --playwright /usr/local/lib/node_modules/playwright-core/index.mjs --d5-root /work/attach/G4e-in/D5/assets/layouts
```

STATUS: PASS (G4eFU T1–T4 và P5): toàn bộ kiểm tra G4e đạt; full suites còn lỗi BASE và full server candidate thêm một native V8 abort, rerun file đó đạt như ghi trên. Brand-comment thuộc I1/GFX.

## G4eFUFU — vòng đời hold khi đổi phin (06/11/2026)

BASE của lượt này: `06399f6ff25c3efc203ff1465669ebb6481f8d0f`, snapshot một commit sau merge G4eFU. Ba precondition nội dung đều đạt; evidence mới ở `/work/evidence/g4efufu/`. Các kết quả browser/full suites phía trên thuộc G4eFU, không phải lượt đo lại của G4eFUFU.

**T1 — sửa mount.** G4eFU đã loại overlap khỏi lịch nominal trong `buildCoffee`; việc đó chưa bảo đảm vòng đời hold khi người chơi tự đổi phin. Mount gọi `cancel()` khi đổi bằng Q/E, tab hoặc R1, nhưng xóa `pointer`/`heldKeys`/`downKeys` ngay cả khi `canonical()` từ chối cancel. Tái hiện cụ thể: đổi phin trong khoảng cách event tối thiểu 6 ms sau start; key-up hoặc touch release sau đó không còn giữ cue để đóng hold.

`js/jobs4/food/nem_cua_be.js` nay giữ cancel bị từ chối trong `pendingCancels`, theo cueId. Cancel hợp lệ vẫn ghi ngay lúc đổi phin; cancel quá sát start được thử lại trước input tiếp theo và trong update, dùng đúng `clock.now()` thực do host tiêm. Chỉ bỏ khỏi hàng chờ khi đã ghi cancel hoặc cue không còn held. Nhả lần nữa, đổi nhiều lần và dispose sau khi đã đóng không sinh terminal trùng. Không nới reaction/rate guard, không tạo timestamp giả, không sửa public exports/task schema keys, lịch shared cà phê hay fixture đã merge.

Nếu không có update giữa switch và action mới, cancel chờ được ưu tiên tại timestamp input đó; action cùng timestamp vẫn chịu khoảng cách event 6 ms và cần thử lại sau gap. Regression riêng kiểm key-up/touch release là thông báo đầu tiên sau switch, không cần update xen giữa. Không dùng dispose để che orphan trong assertion.

**Test mới:** `tests/v2/g4e_hold_switch.test.mjs` có 12 test, tổng 196 lượt mount. Matrix gồm tamp/bloom/second/foam × keyboard/touch × sáu đường chuyển phin (E→2, Q→6, tab2, R1→2, tab4+R1→5, tab4+R1+R1→6) × bốn thời điểm (0/5/6 ms và giữa hold). Thêm immediate release, repeated switches và cancel tái nhập từ presentation khi đổi cue touch. Mỗi lượt assert đúng một start và đúng một end-or-cancel cho cue được thử, tất cả start trong log đều đã đóng trước dispose, và G0 `scoreLog` nhận log valid. Phin1 được chủ động để chưa hoàn thành sau cancel; năm phin còn lại làm recipe thật qua mount tới serve đủ min duration. Không tuyên bố các lượt cố ý cancel đạt quality hoàn hảo.

Hai lượt regression keyboard/touch dùng **plan tổng hợp kiểu BASE cũ**: grounds của phin2 nằm giữa tamp hold của phin1. Plan được tạo/seal bằng factory hiện có và pure solution qua G0 trước khi chạy mount; đây không phải task lịch sử lấy từ ancestor không có trong snapshot. Driver cho update chạy giữa switch và action chồng hold; vì thế cancel và action đều có timestamp thật, đủ gap. Lượt driver đầu bỏ update này đạt 10/12, hai tap bị rate guard chặn sau deferred cancel; giữ nguyên `hold-switch-fixed.log`, không tính là lượt PASS.

| Kiểm tra lượt G4eFUFU | Kết quả |
| --- | --- |
| BASE, 69 test G4e có sẵn | 69 pass / 0 fail / 0 skip |
| 12 test mới cuối cùng với mount BASE nạp qua loader evidence | 0 pass / 12 fail; đều thiếu end-or-cancel |
| Candidate, toàn bộ G4e | 81 pass / 0 fail / 0 skip |
| Cú pháp hai tệp JS mới/sửa, `git diff --check` | PASS |

Lệnh chính: `node --test --test-concurrency=1 'tests/v2/g4e_*.test.mjs'`. Log/count/exit: `g4e-base.*`, `g4e-final.*`, `hold-switch-final-base-verified.*`; loader và nguyên bản mount BASE nằm cùng evidence, không sửa working tree để đối chứng. `hold-switch-base.*` giữ lần đỏ đầu; `hold-switch-final-base.log` là lần loader chưa được tạo vì lỗi setup Python, không tính là proof regression. Hash/scope audit giữ trong `scope-audit.json`. Không chạy lại full v2/server trong lượt sửa mount này.

**T2 — giới hạn browser/GPU.** G4eFUFU không chụp browser mới và **không đo FPS, frame time hoặc hiệu năng GPU**. Bằng chứng G4eFU vẫn ghi `__hp.tier=0`, `__hp.gpu=ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`. Đây là SwiftShader CPU; profile/budget T3/T2/T2M/T1/T0 không phải GPU thật. Bằng chứng real GPU vẫn chưa có; không suy ra cải thiện hiệu năng từ test Node hay ảnh cũ. T3 hoàn thành bằng phần bổ sung này, phân biệt rõ sửa lịch G4eFU và sửa lifecycle mount G4eFUFU.

STATUS: PASS (G4eFUFU T1/T3 và ghi rõ giới hạn T2; không chứng nhận real GPU).
