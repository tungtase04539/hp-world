# G3d — Hoa tiêu, tàu và đạo cụ luồng

Đã triển khai plugin `hoa_tieu`, hai vai `hoa_tieu/tau_keo`, vật lý/replay, đạo cụ thủ tục và mount dùng frame G3a. 40/40 kiểm thử riêng đạt; ảnh/tương tác và boot mặc định đạt trong một phiên Chromium. Các lỗi cổng chung đều đã tái hiện trên base; không có lỗi suite mới. Trạng thái toàn lượt là PARTIAL vì cổng chung/diag đầy đủ vẫn đỏ.

## Base, phạm vi và nguồn

Base dispatch/tag `g3-base`: `4056561c86f36a41d4116480e552a7b3e97f8f37`. `55d0685c9c60` trong BASE_FACTS là snapshot tham khảo, không phải base-red của lượt này. SHA256SUMS đầu vào đạt; **18/18 REQUIRES ⇒ DEPS_OK**, **3/3 Provides** đạt. Xem `/work/evidence/g3d/{base-head.txt,input-sha256.txt,requires.txt,provides.txt}`.

Đã đọc primer trước khi thăm mã; dùng JOB, G3_RULES, BASE_FACTS, INPUTS, APPROACH_G3, D5 và `G3_PORT_CONTRACTS_V1`. Chỉ tạo tệp trong allowlist và thêm một mục G3d cuối KNOWLEDGE. Không sửa G0/G2/G3a, world, shader sông, đồng hồ/thời tiết, loader, manifest, server, assets, package hoặc cấu hình. Không cài dependency, tải nội dung hay tạo tác tử con.

Vật lý lấy `PORT_DESIGN.tuning.pilot`, fixed step/recorder/beats từ G3a; kích thước và vật liệu lấy D5/XD1 trong PORT_DESIGN. Chu kỳ sóng 3,5 s và vòng tiếp xúc 1,5 m được chuyển từ chuỗi D5 đã giữ trong bảng. Trôi gió/dòng được giới hạn bằng tuning hiện hữu. Lực NPC cập êm suy ra từ giới hạn vận tốc perfect và đáp ứng lực có sẵn. Thời lượng vẫn 4–8 phút của G0, tăng trong khung đó khi quãng đường + quán tính + tiếp cận bằng tàu kéo không vừa ca ngắn; seed học việc 1/9 phao là hồi quy đã kiểm.

Tuyến thẳng có seed, mép luồng đa giác, độ sâu đào tạo, định danh/phía phao, bến và kích thước thân nằm trong task bất biến. Đây là **luồng cục bộ để tập, chưa khảo sát**. Không có khẳng định tuyến/vị trí thật tại Hoàng Diệu hoặc sông Cấm.

## Hành vi và giao diện bàn giao

`pilotPlugin` là plugin G0 bất biến, id `hoa_tieu`, group `port`, roles `hoa_tieu/tau_keo`. `makeTask(seed,rank,ctx)` đi qua `makePilotRoleTask(seed,role,ctx)`; `ctx.jobsTable` là **rows** G0, không phải `.jobs`. `ctx.rank` dùng cho lời gọi role trực tiếp. Task lỗi trả `{ok:false,code}`. Task và role được tái sinh để phát hiện thay thế. Task `ca_tau_round` bị từ chối với `group_round_task`; không có plugin trả lương ca_tau hay công thức tiền/XP mới.

Học việc đi cùng NPC và trả lời phao/bộ đàm, không được lái tàu. Thợ lái 60 m ban ngày; Thợ cả/Chủ đang làm lái 98/120 m, có đêm/sương mù. Fog bị khóa dưới Thợ cả kể cả dạng boolean/numeric; chỉ Học việc/Thợ có dự đoán 60 s. Chữ bộ đàm ngắn, nguyên bản tiếng Việt; không tên tàu thật, audio ngoài hoặc âm thanh tải mới.

`stepPilot(state,input,dtS,task)` dùng Nomoto bậc nhất, góc lệnh/thực tách biệt, slew 35°/3 s, năm nấc máy và quán tính, trôi gió/dòng, lực kéo bị chặn. Bàn phím dịch dải lệnh; cơ cấu bánh lái vẫn theo đúng slew. Replay dùng fixed step 1/120 s G3a và quy ước event/substep đã công bố, giữ event ngoài accumulator khi khựng và chặn submit đến khi bắt kịp. Bao quét thân tàu gồm tịnh tiến và sagitta quay; kiểm cả mép luồng, độ sâu và phao. Không chấp nhận chỉ tâm tàu trong luồng, đi tắt, bỏ/đảo phao, quay ngược tuyến, teleport hoặc metric cập bến gửi từ client.

Thang dùng sai số mục tiêu ±110 ms perfect, ±225 ms good. Cue dẫn 375 ms nên thời điểm good sớm nhất vẫn reaction 150 ms, qua sàn G0 120 ms. Lỡ nhịp chờ sóng sau, không ngã. Cập bến dùng vận tốc mặt đất thật ≤0,15 m/s/3° perfect, ≤0,30 m/s/6° good; khoảng phao perfect là 15 m tính từ toàn thân. Phải có gọi/hỗ trợ tàu kéo trước hoàn tất.

Vai tàu kéo điều khiển vị trí có quán tính và lực lượng tử hóa, phải đưa mũi vào vòng 1,5 m ở mạn và giữ lực được yêu cầu đủ thời gian. NPC giữ tàu tại bến hoặc host cấp `roleContext:{kind:'real',shipTrack:[{atMs,x,z,yawRad},...]}`; đây là dữ liệu **host đáng tin**, không nhận claim từ event. Vai hoa tiêu có thể nhận `tugContext:{kind:'real',track:[{atMs,force},...]}`. `replayPilot` xuất state với appliedForce/totalImpulse để I1 nối lực đã xác minh giữa hai vai. G2 vẫn sở hữu party, quyền task và trả lương cùng nghề. Tàu kéo nằm ngoài ca_tau bốn vai.

`mountPilot({enabled,task,root,kit,clock,input,camera,scene,profile,host,...})` ghép frame G3a hoặc nhận frame đã có. Điều khiển thật đi qua recorder rồi mới tác động mô phỏng; host nhận event/body/result/cancel và hook actor/audio/camera. CSS tải lười và có refcount; hủy/remount khôi phục camera/input/CSS, các hold được thả khi blur/pointercancel/Esc/disconnect. Có touch, bàn phím, portrait/landscape, reduced motion, chữ + hình, số lệnh/thực, timer và chất lượng có nhãn ước tính. Kết quả authoritative thay ước tính; needs chỉ truyền hệ số animation, không hạ chất lượng.

`createPilotProps` tạo xuồng hoa tiêu, tàu 60/98/120 m, tàu kéo, phao IALA A/cực Bắc, thang và đèn hàng hải từ D5; nhập quay/fender/container ISO chung. Bảng tên/IMO/mớn để trắng, không mắt mũi, SVG, logo hoặc art mượn. Có `materialFactory` cho I1, không dispose material ngoài. T0 bỏ dây/overlay mesh/tầng container thứ hai và ghép lớp vật liệu; không thêm pipeline phản chiếu/bóng hoặc sửa world fog.

## Kiểm chứng

Bằng chứng ngoài repo ở `/work/evidence/g3d/`. Helper base-red nguyên bản ban đầu dừng vì không có thư mục node_modules gốc (repo gốc không có package.json); server/node_modules đã được cấp. Chỉ tạo thư mục node_modules gốc rỗng, không cài/chép dependency. Lần helper cuối đạt: **cả hai tệp test đỏ vì thiếu chính module G3d ở base**, không dùng lỗi loader/dependency thay proof. Giữ `base-red-helper-first.log`, `base-red-helper-final.log`, `base-red.json` và từng log đỏ.

```sh
node /work/attach/G3d-in/verify_contracts.mjs --requires /work/attach/G3d-in/JOB.md
node /work/attach/G3d-in/run_base_red.mjs G3d /work/repo /work/evidence/g3d
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g3d_*.test.mjs
node tools/qa/g3d_shots.mjs --out /work/evidence/g3d
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/*.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs
node tools/waterbfs.mjs
node tools/ci_brand_grep.mjs
git diff --check g3-base
git diff --stat g3-base
git diff --name-status g3-base
node /work/attach/G3d-in/verify_contracts.mjs --provides /work/attach/G3d-in/JOB.md
```

`own-tests-final.log`: **40 pass, 0 fail/skip**. Kiểm seed số/chuỗi, mọi hull/rank kể cả log Chủ thật, weather/night gates, cùng stream/cùng tick 20/30/60 fps, động lực học và yaw bị chặn, sweep giữa hai pose không va chạm, tất cả biên timing/cập bến/khoảng phao, G0 bots/jitter/reaction forgery, duplicate/missing/early/fabrication/substitution/order, grounding/đảo luồng, điều khiển và contact của tàu kéo, backlog, lifecycle, profile và quyền sở hữu material.

13 trace thu bằng recorder thật, chạy replay riêng **và harness.replayLog G0 thật**; có đường `runTask` thật. Perfect 1,25; average hoa tiêu 1,00435/học việc 1,00714; sloppy hoa tiêu 0,82959/học việc 0,82955; tàu kéo 1,25/1,0/0,8. Tất cả trong dung sai ràng buộc ±0,03. Trace sloppy hoa tiêu thực sự lỡ nhiều nhịp thang (88 lần ở trace Thợ); không coi đó là dữ liệu hiệu chỉnh người chơi điển hình hoặc nới ngưỡng D5. Trace stress cuối **480.000 ms, kết thúc 479.900 ms, 1.929 event, body 198.411 B**, đi qua ngưỡng 1.800; không gọi trace 420.000 ms ban đầu là tám phút. Kiểm cả envelope ≤256 byte, ≤2.000 event, body submit UTF-8 đầy đủ ≤256 KiB và dự phòng thả hold khi đầy.

## Ảnh và ngân sách

`visual-summary.json`: một Chromium 156/SwiftShader, 8 ảnh stage + 1 boot mặc định, 0 pageerror/console error/request hỏng/request ngoài. Các size 1280×720, 390×844, 844×390; T1/T0, ngày/đêm/sương mù và reduced motion. Đã xem trực tiếp tất cả ảnh cuối. Actual canvas tối đa 640×360, giữ viewport UI đúng kích thước yêu cầu. 5 log chạy qua **điều khiển DOM thật** và score G0 (học việc, 60 m, 120 m, tàu kéo NPC/real context), từng event khớp fixture; mọi mục tiêu hiện ≥44 px, không chồng hoặc ra màn hình.

Ảnh `apprentice-cue.png`, `ladder.png`, `small-channel.png`, `large-fog-radar.png`, `berth.png`, `tug-point.png`, `night-radar-reduced.png`, `night-radar-land.png`. Lỗi hiển thị bánh lái/thang được sửa rồi lặp bằng chính browser đang mở; phần chờ xem ảnh của runner được kéo dài qua Node inspector, không mở browser thứ hai và không thay scorer/kit/runtime bằng mock. Giữ driver/resume và failed-attempt evidence; source cuối của stage/runtime/CSS được ghim trong `visual-sources.json`. G14 port double được ghi rõ trên sân thử theo hợp đồng G3a; proof kit G14/G2 thật thuộc G3h.

Ngân sách **toàn cảnh được cấp phát**, tính cả props chung và props đang ẩn, tối đa 9 phao; atlas chữ số và atlas common có mip. `budgets.json` ghi từng hull/profile và trần từng prop. Số renderer ảnh thấp hơn allocation vì culling/ẩn phase; ảnh không dùng để kết luận hiệu năng.

| Profile | Calls / trần | Tris / trần | Texture MiB / trần | Particles / trần | Lights / trần |
|---|---:|---:|---:|---:|---:|
| T3 | 16 / 60 | 3.672 / 300.000 | 0,167 / 32 | 0 / 400 | 0 / 4 |
| T2 | 16 / 48 | 3.672 / 220.000 | 0,167 / 24 | 0 / 240 | 0 / 2 |
| T2M | 16 / 26 | 2.440 / 120.000 | 0,167 / 12 | 0 / 120 | 0 / 1 |
| T1 | 16 / 18 | 2.184 / 70.000 | 0,167 / 6 | 0 / 60 | 0 / 0 |
| T0 | 10 / 10 | 1.468 / 25.000 | 0,167 / 3 | 0 / 0 | 0 / 0 |

Boot `/index.html?quality=lite&qa=1` thật, đã chọn nhân vật/vào game; 578 request, **0 request js/jobs4/port hoặc css/v2/port**, 0 lỗi JS/GLB và không có lần tải asset cuối lỗi. GPU/tier thật trong `flag-off.json`: SwiftShader, tier 1. Không ép kết luận GPU từ tier này. `scope-audit.json`: 480 tệp trong import graph mặc định giữ nguyên byte; executable base không đổi. Chỉ hai importer upstream có sẵn `js/jobs4/port/frame.js`, `js/jobs4/port/props.js`; không có consumer G5/G6 dormant khác trên dispatch này.

Các kiểm tra live `tools/diag.mjs` được dùng lại trong **cùng phiên**: diag/độ sâu xe thuyền/giao thông/NPC đều không báo lỗi (`diag-live.json`). Không chạy launcher diag lần hai vì nó mở browser riêng; checkHerokit chạy riêng ở candidate/base. Waterbfs và các kết quả chung được chốt ở phần sau.

## Bàn giao và giới hạn

I1 nối enabled/world/phone/manifest, cấp profile từ device, clock/weather/anchor đáng tin, metadata body thật, input/camera leases và XB3 materialFactory; cấp port event modifier qua G0→G2, không vào plugin. Nối force track giữa hai vai từ log role đã replay/xác minh; không nhận shipTrack/force do người chơi tự khai. Module dùng task-local metres, +Z hướng mũi, x task hướng phải; view chuyển dấu x/yaw về +X port của kit.

H1 xác nhận anchor, độ sâu, mép luồng, khoảng hở toàn thân và bến thật tại Hoàng Diệu/sông Cấm, appearance/contrast trên thiết bị và GPU thật. Không có chứng nhận FPS/GPU trong hộp CPU. G3h chứng minh mount với createV2Kit/G2 online+solo thật và sở hữu indexes/solo/lobby; G3g sở hữu migration238/server/docs. G6g tiếp tục theo envelope/scoring/time contract G3a và giao diện G3f/G3g đã xác minh, không lấy role tàu kéo này làm vai thứ năm của ca_tau hoặc một API G19.

## Kết quả cổng chung cuối

`shared-commands.json` ghi command/cwd/exit/timestamp thật. Các suite chạy **một lần, tuần tự sau khi đóng Chromium**; mỗi tệp có lỗi được chạy lại riêng trên `/work/base-G3d` bằng cùng net loader/dependency. Không sửa upstream để làm xanh.

| Cổng | Kết quả cuối | Bằng chứng |
|---|---|---|
| Own G3d | 40 pass / 0 fail / 0 skip | own-tests-final.log |
| Shared v2 | 305 test: 301 pass / 2 fail / 2 skip | shared-v2.log |
| Shared client | 2.083 test: 1.975 pass / 5 fail / 102 skip / 1 TODO | shared-client.log |
| Base comparison | 7/7 tên fail giống base; 1 TODO cũng tái hiện | inherited-comparison.json + inherited-base-*.log |
| Waterbfs (một lần) | PASS, 5 điểm tới được; PNG chuyển ra evidence | waterbfs.log, water_debug.png |
| Brand toàn repo | FAIL: 1 hit upstream tại js/gfx/profile.js:4; base giống hệt | brand.log, brand-base.log, inherited-brand.json |
| Brand phần thay đổi | PASS, 12 tệp/mục mới, 0 hit/exception | changed-brand.json |
| checkHerokit | FAIL candidate/base: thiếu audit/herokit_keep_v1.json cả trên disk lẫn blob HEAD | herokit-candidate.log, herokit-base.log |
| Diag live cùng browser | PASS, 0 problem; cổng diag đầy đủ vẫn FAIL bởi keep thiếu | diag-live.json |
| Contracts | 18 Requires + 3 Provides PASS | requires.txt, provides.txt |
| Syntax/scope/diff | PASS 7 JS/MJS + module nhúng, allowlist đúng, EOF duy nhất, diff --check sạch | syntax.json, scope-audit.json, diff-*.txt |

Tên lỗi và bằng chứng base chính xác (chạy `node --import ./tests/net/register.mjs --test --test-concurrency=1 <tệp>` ở `/work/base-G3d`):

- `tests/v2/migration_220.test.mjs`: **migration 220: public, twice, prefix isolation, origins, constraints, cascade and RLS**; **migration 220: game, twice, prefix isolation, origins, constraints, cascade and RLS**. Các bảng v2 đã mở rộng vượt danh sách ghim cũ. Log `inherited-base-tests_v2_migration_220.test.mjs.log`.
- `tests/d5_brand.test.mjs`: **all shipped VI/EN keys and text are complete and intact**; checker không tìm thấy 34 key trong `js/phone/fleet.js`. Log `inherited-base-tests_d5_brand.test.mjs.log`.
- `tests/e10_hermetic_census.test.mjs`: **E10 every pinned Git, host or box input declares its environment contract**; hai path `tests/gfx_street_data.test.mjs` và `tests/v2/g9_phone.test.mjs` chưa khai báo ENV. G3d không tạo thêm hit. Log `inherited-base-tests_e10_hermetic_census.test.mjs.log`.
- `tests/e15_vehicle_lamps.test.mjs`: **E15 allowed shader statements are pinned; interfaces and texture reads equal base**; uniform vendor mới lệch pin cũ. Log `inherited-base-tests_e15_vehicle_lamps.test.mjs.log`.
- `tests/gfx_capture_gate.test.mjs`: **X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures**; fixture thiếu matrix camera 16 phần tử. Log `inherited-base-tests_gfx_capture_gate.test.mjs.log`.
- `tests/j11_phone_fit.test.mjs`: **every J11 CSS rule excludes the desktop HUD**; selector có sẵn `[data-pho-clock-well]`. Log `inherited-base-tests_j11_phone_fit.test.mjs.log`.
- TODO không tính là pass: `tests/a16a_facade.test.mjs` — **facade texture memory acceptance: actual runtime TIER 2-3 must fit 22 MiB**, đo giấy runtime 46,667 MiB; tái hiện TODO trên base, log `inherited-base-tests_a16a_facade.test.mjs.log`. Không dùng con số này làm phép đo GPU trong hộp.

`checkHerokit` thiếu đầu vào đã có ở dispatch; không tái tạo ảnh/keep hoặc giả pass. Brand hit toàn repo cũng đã tái hiện nguyên tên/vị trí trên base; không thêm exception. Tất cả thay đổi G3d tự thân sạch brand. Scanner gốc chỉ quét js; audit bổ sung dùng chính `scanBrandText` cho từng tệp mới và phần KNOWLEDGE append (văn bản không phải JS bọc comment cho lexer, không miễn trừ token).

Scope cuối: **11 A + 1 M KNOWLEDGE**, 12 tệp; `diff-name-status.txt` và `scope-audit.json` đối chiếu exact allowlist, không nhận sở hữu cả thư mục. Tệp A: hai shared pilot, hai client pilot/props, CSS, hai behavioral tests, một JSON fixture, shooter/stage và report. KNOWLEDGE chỉ có một EOF `## G3d (2026-11-05)`; không đổi mục lịch sử. Ứng dụng mặc định giữ byte/import graph và feature off. Không có asset/GLB/SVG/dependency/config/symlink trong patch.

Mã tính năng cuối sửa 22:34 UTC, fixture stress cuối 22:35 UTC; trước mốc 210 phút (bắt đầu khoảng 21:31 UTC). Sau đó chỉ kiểm chứng/báo cáo. Phiên browser đã đóng, profile tạm được tự xóa; evidence khoảng 2 MiB, dưới 20 MiB. Self-review đối chiếu từng mục ở `/work/evidence/g3d/self_review.md`. Commit dùng tiền tố G3d, không push.

STATUS: PARTIAL: toàn bộ tính năng G3d, 40 test riêng, budgets, visual và flag-off đạt; các cổng shared/brand/diag đầy đủ còn lỗi nền đã tái hiện, cần chủ sở hữu xử lý; H1/I1/G3h tiếp nhận các bàn giao đã nêu.

## G3dFU (2026-11-05) — G3dFUFU trên snapshot hiện có

T1–T3 đã triển khai trên các tệp G3d có sẵn. Mọi byte của báo cáo noibo ở phía trên được giữ nguyên; phần này là kết quả follow-up mới, không thay thế kết quả lịch sử.

### Preflight và phạm vi

Lệnh đầu đọc `/work/attach/primer/PROJECT_PRIMER.md` và xác nhận `css/v2/port/pilot.css`, `js/jobs4/port/pilot.js`, hai `tests/v2/g3d_*.test.mjs`: GO. Lệnh yêu cầu chạy trước sửa đạt **40/40**, không fail/skip; lệnh tương tự sau sửa cũng đạt **40/40** (`baseline-tests.log`, `final-tests.log`).

Base hộp: `1afb5cf3885aaf89465a6d05885e345f375e248a` (một commit `base`). Ancestor `263834c6` không có trong object database nên không chứng nhận quan hệ Git; nội dung G3d và 40 kiểm thử đã được xác nhận trực tiếp. `jobs/G3d-FOLLOWUP.md` không có trong repo hoặc attachment. Dùng T1–T3 của yêu cầu trực tiếp và allowlist G3d trong `/work/attach/G3d-in/JOB.md`; không tự dựng nội dung các mục không được cung cấp. T4 hull silhouettes là tùy chọn và không thực hiện. Không đổi shared physics/scoring, dữ liệu thiết kế, frame G3a, world, boot, server, manifest, asset, dependency hoặc cấu hình.

### Kết quả T1–T3

- **T1, 844×390:** HUD dành riêng hàng readout phía trên và vùng dưới cho bánh lái/tay chuông/nút. Cue bộ đàm, phao, thang và vai tàu kéo có vùng riêng. Đổi vị trí feedback và bỏ chuyển động margin để feedback không đi qua readout. Shooter kiểm bounding box toàn HUD, text range thật, overflow, overlap và mục tiêu ≥44 px.
- **T2, 390×844:** readout đúng một dòng; chi tiết lệnh/thực vẫn có trong ARIA; bản đồ và ra-đa **96×96 px** ở trên phải. Tay chuông nằm ngang, có tên nấc. Nút `white-space:nowrap`; shortcut bàn phím ẩn trên mobile, số/phía phao vẫn hiện. Panel cao nhất **160/824 px = 19,42%**, dưới 28%; không giấu bản đồ/readout khi bộ đàm đang mở. Nút bản đồ đổi tầm trong cùng vùng 96 px.
- **T3:** batch atlas nhãn có dấu trụ đỏ, nón xanh, hai nón Bắc, số và viền trắng/đen. Mỗi nhãn quay theo camera, tối thiểu **24×36 CSS px**, qua hook scene trước khi Three upload geometry; trả hook khi hủy. Đèn phao từ **17h**, nhịp 4s; reduced motion sáng ổn định. Không tăng draw call của batch hay thay bán kính va chạm/kích thước vật lý. Tái dùng canvas/font sẵn có, không thêm asset.

40 test giữ nguyên số lượng, mở rộng assertion hiện hữu về kích thước nhãn khi chiếu xa, mọi profile/hull, pha đèn đêm/reduced motion và trả scene hook. Requires **18/18**, Provides **3/3** đạt (`checks/requires.log`, `checks/provides.log`).

### Ảnh, điều khiển và ngân sách

Chạy `node tools/qa/g3d_shots.mjs --out /work/evidence/G3dFU` bằng **một** Chromium 156/SwiftShader, actual canvas ≤640×360. Đã xem 15 PNG: tám cảnh cũ cùng portrait channel/radio/tug, landscape radio/apprentice/ladder và dusk buoys. Cả 15 qua audit cuối bằng đúng hàm audit trong source; `hud-audit.json` có số đo từng cảnh. Bao gồm T0/T1, 1280×720, 390×844, 844×390, ngày/đêm/sương mù và reduced motion. `expanded-map.json` kiểm toggle bản đồ thật. Năm trace từ input DOM thật khớp từng event fixture và đạt quality 1,25; năm lifecycle và cleanup đạt.

Giữ các lần thất bại trong `visual-failed-attempt-*.json`/`refresh-failed-*.json`; đã sửa timer ở kit double, nút xuống dòng, readout/map, overlap desktop/tug và animation feedback. Để giữ một Chromium, runner đang mở được nạp lại hàm stage/audit qua Node inspector; `refresh-runner.mjs` ghi cách làm, không thay kit/scorer/fixture. `visual-sources.json` ghim SHA256 source cuối; `hud-audit.json` chạy lại audit hiện tại trên 15 snapshot cuối. Shooter nguồn hiện tại có cùng 15 cảnh và vòng retry giữ browser khi kiểm thất bại.

Ngân sách **toàn cảnh cấp phát**, tối đa 9 phao bên + 1 phao Bắc; `budgets.json` ghi đủ 15 tổ hợp hull/profile. Không suy ra hiệu năng GPU từ SwiftShader.

| Profile | Calls / trần | Tris / trần | Texture MiB / trần | Particles / lights |
|---|---:|---:|---:|---:|
| T3 | 16 / 60 | 3.674 / 300.000 | 0,25 / 32 | 0 / 0 |
| T2 | 16 / 48 | 3.674 / 220.000 | 0,25 / 24 | 0 / 0 |
| T2M | 16 / 26 | 2.442 / 120.000 | 0,25 / 12 | 0 / 0 |
| T1 | 16 / 18 | 2.186 / 70.000 | 0,25 / 6 | 0 / 0 |
| T0 | 10 / 10 | 1.470 / 25.000 | 0,25 / 3 | 0 / 0 |

Default `/index.html?quality=lite&qa=1` đã chọn nhân vật/vào solo, **578 request, 0 request G3d, 0 lỗi JS/GLB**, không asset có lần tải cuối lỗi. Live diag dùng lại đúng browser: **0 vấn đề**. Bằng chứng `flag-off.json`, `flag-off.png`, `browser-network.json`, `diag-live.json`, `visual-summary.json`. Browser và máy chủ đã đóng. Kit trong sân thử vẫn là port double G14 được ghi nhãn; proof kit thật/G2 live, H1/GPU và route thật vẫn thuộc bàn giao cũ.

### Cổng chung và giới hạn follow-up

Waterbfs đạt cả năm đích (`checks/waterbfs.log`). Brand phần thay đổi: 0 hit; quét toàn repo có 1 hit có sẵn tại `js/gfx/profile.js:4`, cùng hit khi đọc blob base (`checks/brand.json`). Herokit candidate và base đều thất bại bởi thiếu `audit/herokit_keep_v1.json` trong disk/blob; 718/718 đối tượng vẫn khớp hash (`checks/herokit*.json`). Không tạo keep giả để đổi trạng thái diag đầy đủ.

Hai suite chung chạy một lần, tuần tự sau khi đóng Chromium; từng tệp lỗi/TODO chạy lại trên worktree base nguyên trạng `/work/base-G3dFU`, cùng loader/dependency. `shared-commands.json` lưu command/cwd/exit/thời điểm; `inherited-comparison.json` đối chiếu chính xác tên lỗi. Không có lỗi mới.

| Lệnh từ gốc repo | Kết quả | So sánh base |
|---|---|---|
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g3d_*.test.mjs` | Trước/sau: 40 pass, 0 fail/skip | Assertion mới cho phao/hook đỏ đúng 2 test trên base; candidate xanh |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/*.test.mjs` | 354 total: 345 pass, 2 fail, 7 skip | Cả 2 tên migration220 tái hiện |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs` | 2.108 total: 2.000 pass, 5 fail, 102 skip, 1 TODO | Cả 5 tên fail và TODO tái hiện |

Các tệp fail hiện tại là `tests/v2/migration_220.test.mjs` (hai mode public/game), `tests/d5_brand.test.mjs` (VI/EN keys), `tests/e10_hermetic_census.test.mjs` (ENV contract), `tests/e15_vehicle_lamps.test.mjs` (shader pin), `tests/gfx_capture_gate.test.mjs` (parity fixture), `tests/j11_phone_fit.test.mjs` (CSS selector). Tên đầy đủ nằm trong `inherited-comparison.json`; toàn bộ giữ cùng tên lịch sử đã ghi phía trên. TODO `tests/a16a_facade.test.mjs` cũng tái hiện, không tính là pass. Skip ENV không được coi như chứng nhận input thiếu đã đạt.

`checks/mount-base-red.log` chứng minh assertion mới bắt thiếu `updateView` và scene hook trên runtime base; sau đó khôi phục tệp test base đúng byte cũ. `checks/syntax.json` đạt bốn JS/MJS đã đổi cùng module nhúng stage; `git diff --check` sạch. Scope đúng **8 M**: CSS, client mount/props, test mount, shooter/stage, report và EOF handbook; `scope-audit.json` xác nhận không có tệp ngoài allowlist, báo cáo/handbook cũ nguyên byte. Brand cuối `checks/changed-brand-final.json`: tám tệp/phần append, 0 hit.

Bằng chứng đầy đủ trong `/work/evidence/G3dFU/` (~2,2 MiB), gồm ảnh/raw JSON, ghi chú tiến độ, lệnh và `self_review.md`. Tất cả phần bắt buộc được cung cấp trực tiếp đã xong; tài liệu FOLLOWUP/ancestor không có nên không thể chứng nhận các điều khoản đánh số chưa được giao. GPU thật, G14 thật và route khảo sát tiếp tục là bước bàn giao H1/I1/G3h, không đổi quyền G6g.

STATUS: PARTIAL: T1–T3, 40/40 trước/sau, 15 ảnh, flag-off và phạm vi đạt; không có lỗi suite mới. Cổng shared/brand/diag đầy đủ còn lỗi nền đã tái hiện; tài liệu FOLLOWUP/ancestor và bằng chứng G14/GPU/route thật không có trong hộp.


## G3dFUFUFU (2026-11-06) — polish F1–F5 sau merge noibo

Base hộp: `1d52819f` (commit `base`; SHA đầy đủ trong `scope-final.json`). Đọc primer trước khi khảo sát mã. Phạm vi cuối gồm sáu tệp: `css/v2/port/pilot.css`, `js/jobs4/port/pilot_props.js`, `tests/v2/g3d_mount.test.mjs`, hai công cụ `tools/qa/g3d_*` và phần append báo cáo này. Các mục lịch sử phía trên giữ nguyên byte. `mountPilot`, `pilotPlugin`, `stepPilot` và các tệp chứa chúng giữ nguyên byte so với base.

- **F1:** ô atlas sáng có quầng radial additive đường kính 22 đơn vị quanh dấu đỉnh rộng 10–12 đơn vị, kèm lõi trắng. Tái dùng atlas/batch hai tam giác hiện hữu. Cảm ứng tự nhận qua `maxTouchPoints` hoặc pointer coarse; nhãn xa tối thiểu **30×45 CSS px**. Giữ nhịp 4 giây, đèn từ 17h và reduced motion sáng liên tục. Kiểm thử mới so 17:30/12:00 qua pha bật/tắt, camera có zoom và cả T0/T1; allocation ngày/chạng vạng bằng nhau.
- **F2:** màu fill của nhãn đỏ `#F0443C`, xanh `#20C878`, giữ viền trắng/đen, hình trụ/nón và chữ số. Ảnh portrait 390×844 cho thấy cả hai bờ. Dùng góc máy QA cố định cho cặp phơi sáng; hai ảnh có cùng replay, pose, background, HUD, renderer counts và độ phân giải.
- **F3:** “Tay chuông” và “Dải bánh lái” portrait cùng **238×96 px**, nội dung căn giữa theo chiều dọc. Dịch nút gọi tàu kéo 16 px để giữ khoảng cách giữa các panel. Audit đo cả label/input và kiểm tràn/chồng lấn.
- **F4:** bộ đàm landscape dùng hai cột, mỗi nút có thể xuống tối đa hai dòng. Panel đo được **360×104 px**, chiếm **104/370 = 28,11%** chiều cao HUD 844×390; ba lựa chọn vẫn đủ chữ và mục tiêu ≥44 px.
- **F5/T4 tùy chọn:** phân biệt đường bao tàu 60 m, 98 m và feeder 120 m qua độ đầy mũi/vai và đuôi; giữ LOA/beam/draft, topology và ngân sách. Ba ảnh preview riêng trong `hull-*.png`. Sân thử bật antialias, ghi nhận MSAA 4 mẫu, dùng DPR renderer tối đa 2 và giới hạn framebuffer thật ≤960×540. Boot game thật kiểm ở **DPR trình duyệt 3**; quality lite tự chọn DPR renderer 1, canvas 640×360.

### Kiểm chứng

| Cổng | Kết quả | Bằng chứng dưới `/work/evidence/G3dFUFUFU/` |
|---|---|---|
| G3d trước sửa | **40/40**, 0 fail/skip | `baseline-tests.log`, `baseline-command.json` |
| Regression trên base | Test mới bắt nhãn touch chưa đạt 30 px | `dusk-red.log` |
| G3d cuối | **41/41**, 0 fail/skip; giữ đủ 40 tên cũ | `final-tests.log`, `final-command.json`, `test-name-comparison.json` |
| Ảnh/HUD/renderer | **20 cảnh** đạt; T0/T1, portrait/landscape/PC, sương mù/đêm/reduced motion; đã xem cả 20 ảnh | `visual/stage-results.json`, `visual/hud-polish.json`, `visual/visual-summary.json` |
| Pixel 12:00 → 17:30 | Mỗi dấu đỏ/xanh có **82–91 pixel đổi**, **47–75 pixel sáng hơn**, trên crop 340–357 pixel ở phần đỉnh | `visual/buoy-pixel-difference.json`, hai `visual/buoy-pixels-*.json` |
| DOM/replay/lifecycle | Năm trace input DOM khớp fixture từng event, quality 1,25; năm lifecycle/cleanup đạt | `visual/controls-*.json`, `visual/stage-cleanup.json`, `visual/stage-results.json` |
| Boot mặc định DPR3 | Đã chọn nhân vật/vào solo; **581 request**, **0 request G3d**, **0 lỗi JS/console/JS-GLB request/asset cuối** | `visual/flag-off.json`, `visual/flag-off.png`, `visual/browser-network.json` |
| Live diag cùng browser | **0 vấn đề** | `visual/diag-live.json` |
| Syntax, brand phần đổi, scope | Đạt; sáu tệp đúng allowlist, báo cáo append, exports nguyên byte | `source-checks.json`, `changed-brand.json`, `scope-final.json` |

Lệnh tái hiện từ gốc repo:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g3d_*.test.mjs
node tools/qa/g3d_shots.mjs --out /work/evidence/G3dFUFUFU/visual --dpr 3
```

So sánh pixel đọc framebuffer WebGL thật, lấy phần đỉnh của cùng phao trong hai ảnh và yêu cầu cả bờ đỏ/xanh có pixel đổi/sáng hơn; cùng canvas **256×540**, cùng tick **100183,524 ms**. Tấm phóng to `visual/buoy-topmarks-12-left-17-5-right.png` dùng chính các byte RGBA này (12h bên trái, 17:30 bên phải). Không dựa riêng vào UV hoặc đổi màu nền để kết luận đèn sáng. Nhãn nhỏ nhất nhìn thấy đo **30×45 CSS px**. Bộ props vẫn qua đủ 15 tổ hợp profile/hull, gồm tối đa chín phao bên và phao Bắc; halo và đổi silhouette không thêm draw call, tam giác, texture hay point light.

Giữ bằng chứng lỗi ban đầu: `visual-attempt-1/` bắt chữ bộ đàm tràn; `visual-attempt-2/` bắt góc portrait chỉ thấy bờ xanh; `visual/visual-failed-attempt-1.json` bắt selector fixture tàu 60 m dùng kind mặc định. Các lỗi QA đã sửa trước lượt xanh cuối; `visual/visual-summary.json` ghi hai lần chạy stage trong browser cuối. Mỗi thời điểm chỉ mở một Chromium, browser và máy chủ đã đóng trước bộ test cuối.

Đây là kiểm chứng chức năng/ảnh trên Chromium 156 + SwiftShader, không chứng nhận hiệu năng GPU hoặc thiết bị thật. Sân thử tiếp tục dùng port double G14 được ghi nhãn; G14/G2 live, H1/I1 và luồng khảo sát theo bàn giao cũ. Lượt polish này chỉ chạy cổng G3d và browser có liên quan; kết quả/lỗi shared suites lịch sử ở các mục trước vẫn giữ nguyên, không coi là đã chạy lại.

STATUS: PASS — hoàn tất F1–F5 trong scope G3dFUFUFU, 41/41 test, 20 cảnh và boot DPR3 đạt; các bàn giao tích hợp/GPU có sẵn tiếp tục được ghi rõ phía trên.
