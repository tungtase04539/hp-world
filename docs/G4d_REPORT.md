# G4d — Bánh đa cua và bánh mì que

Hai plugin và hai mount đã có cơ chế thật, fixture và 28 kiểm thử riêng đạt. Chưa đạt cổng tích hợp: full v2 có thêm lỗi ranh giới isolation G4a; full server có crash V8/Wasm ở lượt trước; phiên Chromium duy nhất trượt ảnh cuối của helper và chụp trước các chỉnh sửa cuối. Không dùng kết quả này để cho phép GO.

## Mốc và phạm vi

- Bắt đầu: 2026-11-06 06:11:57 UTC. Dispatch BASE thực: `81332f83a6a5a541d0fdcee693041a3ce5acdd92`.
- SHA được bên giao kiểm trước: `9ada07ae431a775481af2debd8bf51500db2b18b`. Đây không phải HEAD trong hộp; đã kiểm lại 21 REQUIRES trước khi viết.
- Primer đã đọc trước khám phá mã. `verify_attach.mjs`: 78 hash đạt; CONTRACT revision 2, APPROACH §3/§4.3/§5/§7.3 và hai card D5 là nguồn.
- Không có ref `noibo` trong bản Git rút gọn. Lệnh yêu cầu `git diff --name-status noibo` trả 128; dùng BASE đã lưu để kiểm scope, không tạo ref thay thế.
- Bằng chứng: `/work/evidence/g4d/`. `entry.log`, `BASE`, `contracts.log` lưu cổng vào. Kết quả và mã thoát của các lệnh có trong các cặp `.log`/`.exit`.
- Dừng phát triển tính năng khi phát hiện cần sửa test G4a ngoài allowlist; tiếp tục kiểm tra, ghi báo cáo và commit phần trong phạm vi. Không sửa upstream để làm xanh.

Tệp mới: `js/shared/v2/jobs/food/{banh_da_cua,banh_mi_que}.js`, `js/jobs4/food/{banh_da_cua,banh_mi_que}.js`, bốn `tests/v2/g4d_*.test.mjs`, ba `tests/v2/fixtures/g4d_*.json`, `tools/qa/g4d_shots.mjs`, báo cáo này. Chỉ thêm một mục G4d cuối `KNOWLEDGE.md`; không thêm CSS. G4a/G4b, G0, harness, test cũ, entrypoint, server, asset và tooling có sẵn giữ nguyên.

## Hợp đồng và cơ chế

`check_contracts ... all BASE`: 21 REQUIRES trên dispatch BASE và bốn Provides trên output đều PASS. Các export công khai là `createBanhDaCuaPlugin`, `createBanhMiQuePlugin`, `mountBanhDaCua`, `mountBanhMiQue`. Factory nhận toàn bộ `{tables,catalog,tuning}`; task lưu cấu hình đã resolve và replay dùng đúng task đó.

Bánh đa: 8–16 nhát giã có cue riêng, lọc vòng bằng mẫu hữu hạn rồi nghiêng rây, đun qua năm giai đoạn riêu, hạ lửa, vớt riêu, nhúng/nhấc một rổ tại một thời điểm, từng topping, giữ/thả chan, phục vụ từng bát. Vai `gia` và `nau` chỉ làm phần việc của mình, `completeRecipe=false`; học việc bưng/lọc. Thợ cả đủ 12 bát với rổ tuần tự. Lesson luôn một công thức đầy đủ và `role=null`.

Bánh mì: tích phân nhiệt riêng từng mặt, theo vùng than/gió và quạt hữu hạn; dời que thay đổi nhiệt thật. Lật/nhấc rồi rạch, quét pa-tê bằng một nét có tọa độ, thêm tương ớt, gói và đưa khách. 4/6/8 que ở ba bậc đầu; chủ dùng biến thể quầy tám que, không thực hiện sở hữu xe/quán. Que cháy phải bỏ; thử lại giữ nguyên ticket và các điểm miss trước đó, không tạo ticket mới hoặc thu tiền phạt.

Cửa sổ riêu 6000/4000 ms, trụng perfect 10–15 s/good 8–18 s, giã ±80/160 ms, GRILL .75–.92/good .6–1.0, cháy >1.1 và pa-tê ≥90% đọc từ tuning D5/G4a. Đây là tuning/default có thể sửa, không phải số kinh tế do chủ mới quyết định. Shift lấy `jobs.shiftMinutes` thành 240/320/400/480 s; slack 20 s, lesson 120 s và không tiền/XP theo defaults. Nhịp đun/nướng được giải từ workload và chiều dài ca; thao tác cuối thật vượt minimum, không có event kết thúc giả.

Các biến thể bánh đa không có `bowlsPerBatch` dùng giá trị nhỏ đã có trong cấu hình D5; thợ cả/chủ dùng 12. Không thêm trường/số vào bảng dùng chung. Giờ/thời tiết được giữ trong task làm dữ liệu môi trường; không áp dụng modifier tiền. Toàn bộ wage, XP, modifier, group share, NPC không lương và cap thuộc G2/G0; venue/counter economy thuộc G8/I1.

Mọi cue/order đã phát đều có trong mẫu số. Per-order grade chỉ dùng cue/order tương ứng. Attempt giữ grade tệ nhất; bỏ cue không xóa miss. Event lồng exact keys, kiểm station/order, monotonic, reaction đo từ `visibleAtMs`, thứ tự vật lý, hold/release và phục vụ lặp. Lead ít nhất 600 ms giữ được sai số giã ±80/160 ms mà vẫn vượt G0 reaction 120 ms. Checksum task chỉ phát hiện thay đổi nội dung đã lưu, không phải xác thực task của client; G2 phải giữ task đáng tin và kiểm elapsed.

Rà soát cuối phát hiện checksum cũ dùng thứ tự khóa `JSON.stringify`: task JSON giữ nguyên nội dung nhưng đổi thứ tự khóa bị `invalid_food_task`. `task_serialization_before.log` và `task_serialization_red.log` giữ bằng chứng. Bản sửa dùng chữ ký `c1:` với khóa object được sắp xếp đệ quy, giữ thứ tự array và nhánh đọc chữ ký cũ. `task_serialization_green.log`, `task_serialization_after.log` chứng minh minimum/replay không đổi khi đảo khóa, input giữ nguyên, sửa target vẫn bị từ chối. Tám task/log từ browser cũ vẫn replay deep-equal (`browser_final_replay.json`). Task cũ chưa chuyển đổi vẫn cần giữ thứ tự khóa ban đầu; host nên phát task mới để dùng c1. Không kiểm được G2 persistence thật vì module G2 production không có trong dispatch; không nhận là đã kiểm JSONB.

Mount nhận original task/presentation/clock/emit; không HTTP, fetch, local storage, RAF hoặc side effect khi import. Bridge `food-action` đúng revision 2. Keyboard và work gesture cùng sinh log chuẩn; có mirror, tap-to-hold, focus, blur/cancel/release, dispose lặp. Gauge/state/grade lấy từ pure replay và task. Feedback đi qua model G4b và sink hiện có; lỗi sink không đổi scoring.

## Kiểm thử quy tắc và mount

Test được viết trước implementation. `red_base.log` chứng minh cả bốn tệp test mới đỏ do thiếu target module/assertion. Các ca thêm muộn được chạy lại trên snapshot BASE giới hạn với chỉ tests/fixtures overlay: `red_base_late.log`, `red_base_checksum.log`, `base_snapshot_manifest.json`. Snapshot chứa 432 tệp nguồn/content/lib cần thiết, 17,141,595 byte; không copy asset store/node_modules và không reset/checkout cây làm việc. Lỗi là target module/assertion, không phải thiếu tệp test.

Focused sau sửa serialization đạt 28/28 (`focused_checksum.log`, exit 0); lượt full v2 trước sửa chạy 27 ca G4d đều đạt. Full server rồi full v2 đã được chạy lại tuần tự trên nguồn cuối; kết quả cuối được ghi ở phần bổ sung bên dưới. `late_mounts_red.log`, `late_mounts_green.log` giữ red/green hai ca mới: nhịp giã bị lỡ vẫn miss nhưng chơi tiếp được, và thao tác work thông thường bỏ que cháy rồi đặt lại được. Full server, full v2 cuối và focused cuối chạy tuần tự; nguồn giữ nguyên trong các lượt này.

Ma trận kiểm integer/text seed, bốn rank, ba mode và mọi role hợp lệ; reject tổ hợp sai; frozen exports; toàn recipe lesson; vai cặp; đủ 12 bát; hardest 8 que. Test biên gồm đủ năm stage riêu, vỡ tảng, các đầu mút trụng, ±80/160 ms, sai số chan đúng ±8%, giữ/thả thật, nhiệt hai mặt/vùng/gió/quạt, pa-tê đúng 90%, lệch nét và thứ tự sauce/wrap. Malformed envelope, forged reaction, target, station/order, oversized, release thiếu hold, repeated serve, future/nonmonotonic, zero jitter và kéo dài event cuối đều bị từ chối. Log vụng/cháy hợp lý vẫn valid tại sàn.

Fixture qua G0 `scoreLog` và harness `runTask/replayLog`, deep-equal khi replay và không sửa input (`metrics.json`):

| Job | Perfect | Average | Sloppy | Bot |
|---|---:|---:|---:|---|
| banh_da_cua | 1.25 | 0.995 | 0.80 | invalid |
| banh_mi_que | 1.25 | 1.005 | 0.80 | invalid |

Không dùng seed fixture để chọn grade. Năm seed hardest/job khác fixture đều có lời giải constructive. Cực đại nguồn cuối trong `metrics.json`:

| Job | Orders | Events | UTF-8/event | Finish body với ID escape tối đa | Minimum / thao tác cuối |
|---|---:|---:|---:|---:|---|
| banh_da_cua | 12 | 129 | 155 B | 17,489 B | 380 s / serve 381.2 s |
| banh_mi_que | 8 | 81 | 154 B | 12,064 B | 380 s / serve 381.212–382.350 s |

Các giới hạn giữ nguyên 2000 events, 256 B/event và 262144 B toàn body. Gesture là start/sample/end hữu hạn, không ghi raw pointermove. Lesson nguyên công thức không đạt `completeRecipe` bằng mảnh học việc/vai phụ.

## Full suites và regression

Lệnh v2: `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/*.test.mjs`.

| Lượt | Total | Pass | Fail | Skip | Exit |
|---|---:|---:|---:|---:|---:|
| BASE v2 | 884 | 868 | 3 | 13 | 1 |
| Output v2 cuối | 912 | 895 | 4 | 13 | 1 |
| BASE server | 1600 | 1582 | 2 | 16 | 1 |
| Output server cuối | 1600 | 1581 | 3 | 16 | 1 |

Ba lỗi v2 kế thừa có cùng tên và cùng toàn bộ failure detail sau khi bỏ thời lượng (`v2_comparison.json`):

- `G3c stage rectangles: portrait gauges, four bracket labels, predictor and controls never overlap`.
- `migration 220: public, twice, prefix isolation, origins, constraints, cascade and RLS`.
- `migration 220: game, twice, prefix isolation, origins, constraints, cascade and RLS`.

**Lỗi mới, chặn GO:** `G4a flag-off has no imports from existing client/server/entry paths`, tại `tests/v2/g4a_isolation.test.mjs:13`. Test duyệt mọi tệp JS, gồm mount G4d mới, rồi từ chối import `shared/v2/jobs/food/…` của mount. Hai mount là consumer tường minh được contract yêu cầu; không entrypoint nào import chúng, được `g4d_isolation.test.mjs` kiểm riêng. Không làm mờ đường import hoặc sửa test có sẵn. Hunk bàn giao I1/G4a, chưa áp dụng: `/work/evidence/g4d/I1_G4a_boundary.patch`.

Server dùng `(cd server && npm test)`; BASE có hai lỗi: `F2: OPS1 catalog stays byte-identical and unknown kinds fold to ops` và `/probe answers PING, closes on anything else, enforces the per-socket limits`. Hai lỗi này khớp toàn bộ failure detail output sau khi bỏ thời lượng (`server_comparison.json`; lịch sử trước sửa ở `pre_checksum_server_comparison.json`).

**Lỗi server ở lượt trước sửa checksum, không gán là kế thừa:** tiến trình `test/age_band.test.js` crash native V8/Wasm: `Check failed: jit_page_->allocations_.erase(addr) == 1`, stack `ThreadIsolation::UnregisterWasmAllocation`. Crash trong `pre_checksum_final_server.log` làm sáu test không chạy hết so với BASE; `pre_checksum_server_comparison.json` liệt kê đúng tên:

- `guest: only the band is stored; returned by guest/refresh/recover; the JWT carries no age`.
- `POST /v1/account/age: lower OK, raise denied, bad band 400, bad token 401, banned 403; u12 stored + 403 + join refused`.
- `legacy NULL band: may join, may declare once, then only lower`.
- `two racing lowerings from 16-17: the final band is never higher than the lowest successful one`.
- `/v1/account/age is limited per account: 5 per hour, the 6th call → 429`.
- `live session: a lowering applies at once, a first declaration from NULL does not; u12 kicks with existing codes`.

`unmatched_failure_sources.json` chứng minh test, DB source, package và lock đều nguyên byte; không có đường import G4d trong server. Lượt kiểm riêng `cd server && node --test --test-concurrency=1 test/age_band.test.js` đạt 7/7, exit0 (`age_band_followup.log`), gồm đủ sáu tên thiếu. Đây là dấu hiệu crash môi trường đã được primer nhắc, chưa phải bằng chứng cho phép coi full suite PASS. Giữ nguyên bằng chứng crash; đối chiếu kết quả full suite cuối ở phần bổ sung bên dưới. P6 vẫn chưa đạt vì G4a isolation.

## Chromium, layout và ngân sách

Đã chạy `node tools/qa/g4d_shots.mjs --out /work/evidence/g4d --helper /opt/box/game-shot.mjs`, đọc helper contract trước khi dùng, kết nối CDP vào đúng một Chromium do helper mở. Stage G4b không đổi; trang biến thể chỉ nằm trong evidence. Một lần thử lệnh xóa bằng chứng/mở lại trình duyệt bị auto-review từ chối trước thực thi; không có phiên thứ hai và không xóa bằng chứng.

Chromium 156.0.8078.73, `__hp.tier=0`, WebGL2 SwiftShader thực; profile được ghim riêng, thời tiết clear/21h. Renderer đầy đủ nằm trong `browser.json` và helper summary. Không đo/khẳng định FPS, frame time hoặc GPU performance trong hộp.

`shots/` có hai job × 1280×720, 390×844, 844×390; sáu task→UI intent→canonical log→G0 score đều 1.25, task nguyên vẹn. Hai lượt keyboard/grey/left/reduced valid, quality 1.235/1.25. Không pageerror, console error, JS/GLB/request hỏng trong scene cô lập. `cleanup.ok=true`: 12 vòng trả resource count về baseline.

Đã xem cả tám ảnh gốc. `contact-banh_da_cua.png`, `contact-banh_mi_que.png`, `contact-sheets.json`, `visual_review.md` và `d5-layout-comparison.json` giữ ảnh/nhận xét/rect. T-WORK portrait `(12,254,366,410)` và landscape `(150,84,544,238)` khớp SVG D5; desktop dùng vùng G4b `(220,130,800,450)` vì sheet D5 PC không có work rectangle riêng. Rail/gauge/controls không chồng vùng work; hit target ≥44 px; contrast đo ≥4.5. Portrait bánh mì có gauge strip rộng 434 px trong 364 px client, cần cuộn để thấy coverage; không nhận là tất cả gauge đồng thời đọc được. G4b sở hữu bố cục này, không chỉnh ngoài phạm vi.

Hardest workload trong phiên cũ, delta calls/tris thực qua `renderer.info`:

| Profile | Bánh đa | Bánh mì | D5 limit calls / tris |
|---|---|---|---|
| T3 | 4 / 1104 | 8 / 1008 | 22 / 12000 |
| T2 | 4 / 1104 | 7 / 840 | 18 / 9000 |
| T2M | 4 / 1004 | 6 / 660 | 14 / 6500 |
| T1 | 4 / 696 | 5 / 464 | 12 / 5000 |
| T0 | 3 / 462 | 3 / 274 | 8 / 3000 |

Mười kiểm budget đều đạt cả phần food và room/actor reserve theo G4b. Texture/particle/light từng profile giữ trong `browser.json`. Đây là số lượng tài nguyên, không chứng nhận timing GPU.

**P5 chưa đạt:** helper chụp sau cleanup nên ảnh cuối chỉ có bốn màu lượng tử, `summary.pass=false`, exit 1; driver cũng `phase=failed`. Shooter hiện giữ một scene có nội dung trước publish, nhưng bản sửa này chưa chạy Chromium. Các điều chỉnh schedule, sauce và gesture cuối xảy ra sau ảnh; `browser_source_hashes.json` khác `source_hashes.json`. Tám task/log cũ vẫn replay deep-equal bằng scorer cuối (`browser_final_replay.json`); không suy ra ảnh nguồn cuối đã được kiểm. Không mở lại browser vượt quy định một phiên. Cần lượt QA tiếp theo trên nguồn cuối.

## Kiểm lại sau sửa chữ ký

Lượt cuối sau sửa chữ ký chạy tuần tự: `(cd server && npm test)`, full v2 rồi focused. Server 1600 tests: 1581 đạt/3 lỗi/16 skip; v2 912 tests: 895 đạt/4 lỗi/13 skip. Focused 28/28 đạt, exit0. `final_server.log`, `final_v2.log`, `focused_stable.log` và hai comparison JSON là kết quả trên nguồn cuối. Bản ghi trước sửa được giữ dưới `pre_checksum_*`, gồm crash age_band.

So sánh test name và toàn failure detail sau bỏ thời lượng: server newFailures=["speed: < 1 ms per message (p99), deterministic"], sameFailureDetails={"F2: OPS1 catalog stays byte-identical and unknown kinds fold to ops": true, "/probe answers PING, closes on anything else, enforces the per-socket limits": true}; v2 newFailures=["G4a flag-off has no imports from existing client/server/entry paths"], sameFailureDetails={"migration 220: game, twice, prefix isolation, origins, constraints, cascade and RLS": true, "G3c stage rectangles: portrait gauges, four bracket labels, predictor and controls never overlap": true, "migration 220: public, twice, prefix isolation, origins, constraints, cascade and RLS": true}. Danh sách tên thiếu/thêm được giữ đầy đủ trong `server_comparison.json` và `v2_comparison.json`.

Commit sửa lỗi: `3ae65adf4c5c3483cbfb1cc7b6665ff7e438be7f`. Không thay đổi nguồn/test sau commit này; chỉ hoàn tất báo cáo và mục KNOWLEDGE.

## Kiểm scope, nguồn và bàn giao

`scope.log`: PASS, gồm untracked. `changed_scan.json`: không brand/emoji/SVG text trong tệp thêm và mục KNOWLEDGE thêm; 120 hash ghim nguyên byte (gồm mọi test v2 cũ, G0/harness, main, G4b stage/presentation). `git diff --check` đạt. Lệnh brand toàn repo exit 1 với một hit có sẵn tại `js/gfx/profile.js:4`; SHA tệp ở BASE/output đều `8247a919e7261dbef29d9cf40f126b3184111acd2baa9fd72cddb9f05a01e5c2`. Không sửa brand tooling hoặc tệp đó.

SHA256 nguồn cuối; manifest đầy đủ cả dependency tại `/work/evidence/g4d/source_hashes.json`:

| Tệp | SHA256 |
|---|---|
| shared banh_da_cua.js | `1e50de2595d7e850d97b3a01f085a725b4f9854f251f849e46068f96dcc9d542` |
| shared banh_mi_que.js | `71b9c6b6932c0aa72f491516dc797be867b47fef09300090fdb8de2019487d6b` |
| mount banh_da_cua.js | `fd3cd17c7148949561b8c1f3d7c510409847115ff6c692683e17e059d1e6ade7` |
| mount banh_mi_que.js | `00e7999205c2b6bbd6aa3cc524906c5fb089413f6b49ddbd60ec78d3ec8485ed` |
| g4d_shots.mjs | `7d040a3907d8f884229a80dcafd33cac4606fd724e510697830e4733d4dbe656` |

I1/G4a cần duyệt ranh giới test để cho phép hai mount mới mà vẫn kiểm entrypoint flag-off. Hunk tối thiểu, **không áp dụng trong lượt này**:

```diff
 test('G4a flag-off has no imports from existing client/server/entry paths',()=>{
+ const isolatedFoodMounts=new Set(['js/jobs4/food/banh_da_cua.js','js/jobs4/food/banh_mi_que.js']);
  for(const p of [...files('js/'),...files('server/src/'),'index.html']){
-  if(p.startsWith(g4)||!/\.(?:js|mjs|html)$/.test(p))continue;
+  if(p.startsWith(g4)||isolatedFoodMounts.has(p)||!/\.(?:js|mjs|html)$/.test(p))continue;
```

I1/G4b QA cần kiểm lại strip portrait và cùng nguồn cuối trong một lượt browser mới được giao riêng. G4f/I1 tiếp tục sở hữu runner/authority/teacher proofs/elapsed/Sổ và production wiring. Không có câu hỏi mới về tiền, XP, số chủ quyết định hoặc dependency cài thêm. `diag.mjs`/`waterbfs.mjs` là N/A theo đề vì không sửa world/render entrypoint; isolation/pin kiểm điều đó.

Checkpoint `d848b697565c9a3b28d08c7317a72268beb11df9` được tạo 08:00:38 UTC, khoảng phút109, trước hạn130 phút. Sau checkpoint có một sửa lỗi trong scope: chữ ký task ổn định theo nội dung JSON. Không thêm tính năng hoặc sửa upstream. Bản sửa có test đỏ trước sửa, 28/28 focused xanh, BASE overlay đỏ cập nhật; hai full suite được chạy lại tuần tự. `/work/evidence/g4d/self_review.md` đối chiếu từng mục P1–P6 với lệnh và bằng chứng, gồm FAIL còn lại. Evidence khoảng20MiB trước đóng gói, không video hoặc trace; snapshot BASE giới hạn vẫn dưới trần50MiB.

STATUS: PARTIAL: lỗi ranh giới isolation G4a; full server còn lỗi mới; P5 helper và kiểm ảnh nguồn cuối chưa đạt.
