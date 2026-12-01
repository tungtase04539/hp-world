# I1cF — vòng sửa I1c (06/11/2026)

**PARTIAL; chưa đủ điều kiện GO.** F1, F2, F3, F5 và F7 đã xử lý; F6 được ghi thành BLOCKER. F4 đã đo đủ hai tour BASE và một tour ứng viên nhưng **chưa chứng minh được tương đương trong dải nhiễu**. Không bật v2 public. Phần I1c cũ bên dưới được giữ làm lịch sử; các kết quả I1cF ở đây thay thế kết luận cũ về running/idle, offgraph, ngân sách chương trình và browser trên nguồn cuối, không xóa các cổng còn mở.

BASE được cấp là `457532e14be2b4a676f194c87546a7bf7dcb4802` (root snapshot đã chứa I1c). Runtime cuối ở `92bf15c`; sau đó chỉ sửa QA/tài liệu. Hộp không có Git ancestor trước I1c, các SHA lịch sử trong báo cáo cũ hoặc bộ bằng chứng I1c cũ; không dựng lại chúng và không nhận phép so I1cF là cumulative I1 parity. Không tìm thấy `I1c.md` trong repo/attachments. Đã dùng yêu cầu I1cF cùng primer, APPROACH_I1.md và allowlist được cấp, không sửa spec/approach.

Bằng chứng mới: `/work/evidence/i1cf/`. `browser-final-source-proof.json` đối chiếu SHA response của boot/solo/world/registry với file cuối, tất cả bằng nhau. `immutable-producers.json` chứng minh main/npcs/dot3q/world/so_boot/vehicles/vehspots và Hoạt động không đổi so BASE. Tab “Đời sống phố / Câu cá & diều / Bàn cờ”, Board host API v1 và split fishing/kite giữ nguyên. Không thêm dependency, asset, subagent hoặc push.

## Kết quả F1–F7

**F1 — PASS.** `integration/solo.js` lấy bản sao tọa độ x/z giữa hai lần needs đọc state, suy m/s bằng chênh lệch thời gian; `lastActiveMs` cập nhật khi vị trí đổi hoặc có keydown/keyup/pointerdown/pointermove/wheel. Cùng context đưa cả hai vào G10. Di chuyển trên xe không tính là chạy bộ. Giữ mẫu nếu cùng timestamp; tọa độ không hợp lệ/đồng hồ lùi đặt lại mẫu. Lấy mẫu qua refresh 1 Hz có sẵn; không thêm timer, rAF hoặc frame callback. Dispose tháo input listeners. Hai test dùng needs/G20 thật chứng minh hao sức khi chạy, đứng yên chuyển idle, input đánh thức và teardown; cùng hai test đỏ trên BASE (`tests-red-base.log`), xanh trên nguồn cuối.

**F2 — PASS cho ngân sách chương trình khởi đầu TIER0/1.** `programOwners` của browser xác định phần tăng thuộc G15 street và bus/display; G23 lazy interior không tạo chương trình khởi đầu. Qua seam `loadModules` của world, TIER0/1 dùng chung compiled program cho concrete/metal/soft/glass có cùng shader `aSurface`; sign/emit dùng chung chương trình atlas, sign giữ emissive đen nên vẫn không phát sáng. Material/uniform/ownership vẫn riêng. Sự kiện Three `childadded` áp dụng cho cell được stream trước render; dispose tháo listener. Không bỏ đối tượng, không giảm bus/NPC, không sửa graphics producer. Test gọi onBeforeCompile của material thật để so nguồn shader, kiểm cells stream, uniforms và dispose.

| TIER | Programs off → on | Delta / allowance | Bus / NPC records | HTTP lỗi off / on |
|---|---:|---:|---:|---:|
| 0 | 98 → 101 | **+3 / 4** | 9 / 80 | 0 / 0 |
| 1 | 99 → 103 | **+4 / 6** | 9 / 80 | 0 / 0 |
| 2 | 170 → 176 | +6 / 12 | 17 / 80 | 19 / 15 |
| 3 | 169 → 176 | +7 / 12 | 17 / 80 | 19 / 15 |

T1 đủ 27 warm viewpoints: 4 điểm delta4, 17 điểm delta3, 6 điểm delta2; không điểm nào vượt6 (`t1-view-programs.json`). Mỗi mode v2 thành công tải173 JSON, mỗi URL đúng1 lần. TIER2/3 thiếu full assets; không gọi các lượt đó resource-clean. Số calls/triangles của hai tier cao là pass postprocess cuối (1/1), không đại diện toàn scene. T1 initial vẫn459 calls/1.248.121 triangles, vượt BUDGET tổng180/1.000.000; T0 là425/1.209.133. Đây là inventory, không phải kết luận hiệu năng CPU/GPU. Chưa có phân bổ calls/triangles từng SHARES subsystem; H1/I1h phải đo trên GPU thật. Bảng và raw owners ở `tier-results-final.json`, `browser-final/*/result.json`.

**F3 — PASS trong snapshot được cấp.** Bộ chứng minh AST nhận guard ngoài async IIFE gọi ngay, early return và helper home chỉ khi mọi tham chiếu đều là call được guard. Callback deferred/helper thoát ra ngoài vẫn bị từ chối. 15 literal guards được chứng minh. Bốn computed imports có ngoại lệ hữu hạn, frozen với SHA file và dependency xác định tập target: phone app module; landmark `./file`; worker moduleURL; Three worker URL. Nguồn/biểu thức đổi hoặc import opaque mới làm graph fail closed, không dùng whitelist cả thư mục. Graph cuối518 file,1524 edges,0 unknown,0 guard chưa chứng minh,0 missing; tất cả518 file giữ byte BASE. Registry vẫn reachable qua static import của home; dòng CDP ghi rõ nó phải hiện diện thay vì đòi target biến mất. Cả Playwright và CDP của mọi mode off xác nhận các target chỉ-v2 khác vắng. `OFF_GRAPH_ALLOWED_EDITS` không được mở rộng. Bằng chứng: `offgraph-final.json`, `off-source-proof.json`, `off-js-response-proof.json`, các `gates`/`cdpGates` trong result.

**F4 — FAIL còn mở.** Hai BASE tour (`base-off`, `base-off-control`) và ứng viên (`final-off`) cùng27 điểm, cùng camera/time/weather/profile, chạy trong cùng Chromium. Gate strict vẫn giữ; phép đối chiếu thêm dùng đúng mỗi trường/mỗi điểm: `abs(candidate-base1) <= abs(base2-base1)`. Không cộng epsilon và không đổi số thô. Chỉ UUID của URL blob được phân loại riêng sau khi hai BASE xác nhận chúng đổi; không bỏ HTTP URL. Raw heap vẫn chỉ để tham khảo.

| Phép đo | BASE1 / BASE2 / ứng viên | Kết quả |
|---|---|---|
| Initial projection, live | rAF3/2; ứng viên trong dải | Trong dải |
| Fetched count Playwright, live | 640 / 635 / 639 | Trong dải5 |
| Fetched count CDP, live | 725 / 730 / 718 | Ngoài dải5 |
| Live tour projections | 27/27 điểm có ít nhất một trường ngoài dải | FAIL |
| Fetched count Playwright, `perfstatic=1` | 632 / 638 / 640 | Ngoài dải6 |
| Fetched count CDP, `perfstatic=1` | 665 / 663 / 664 | Trong dải2 |
| Static tour projections | 19/27 điểm có trường ngoài dải | FAIL |

rAF stacks là `main.animate`, probe refresh rate lúc đầu và rAF một lần từ HUD `MutationObserver.queueOccluders`; không có rAF integration. Tất cả ba lượt live có cùng432 URL JS và cùng bytes; các HTTP response chung có hash đều không đổi. Solo0 POST/0 WS không chứng minh wire online. Live vẫn thiếu hai font URL và thêm voice004 ngoài tập BASE; static thiếu một/thêm ba horizon tiles. Static initial triangles1249621/1249625/1249635 cũng ngoài dải4. Các sai khác scene/memory/programs/calls/triangles/timer tại tour và CDP body-read errors được giữ trong dữ liệu. Không suy source off giống byte thành gate browser đạt. Đối chứng `perfstatic` dùng flag host có sẵn, không patch producer; không chạy lại chọn mẫu may mắn. Chi tiết: `off-analysis.json`, `off-static-analysis.json` và các snapshot viewpoint.

Public-like `?v2=1` không content/v2: BASE/ứng viên cùng cố tải **21 URL đúng1 lần** (17 preflight tables + npc index/anchors/paths + story_files). Cùng readiness reject `i1_content_unavailable:content/v2/economy.json:HTTP 404`, đúng một `[v2] unavailable`, cùng `NPC80_CONTENT_UNAVAILABLE`. Có9/8 HTTP404: request `ranks.json` đều được CDP ghi nhận và đều `ERR_ABORTED`; BASE nhận header404 trước abort, ứng viên chưa nhận header. `public-request-proof.json` giữ initiator từ ports.preflight và failure theo requestId. Đây là phần dò nội dung khi khởi động, không phải9 world objects hay loop retry. Giữ cơ chế abort; không sửa số404 bằng cách xóa lỗi khỏi capture.

Public census/window/HP keys/storage/DOM/scene/memory597 geometries,179 textures/programs99 đều bằng nhau. Render triangles lệch16 (1249453 →1249469), nên vẫn không nhận full R3 parity. Thiếu pre-I1c source/evidence khiến chưa thể chứng minh hay sửa chính xác chênh lệch lịch sử “thêm9” so nền trước I1c. V2GATE synchronous content gate vẫn là việc release của orchestrator/I1e; public activation tiếp tục bị chặn.

**F5 — PASS theo phép thay GPU bằng Chromium hộp mà yêu cầu cho phép.** Một Chromium156 PID1451 cho toàn lượt I1cF, CPU SwiftShader,640×360, service workers blocked. Hai handoff nối lại cùng PID,0 launch mới; browser đã đóng trước lệnh test cuối. Pilot ghi khi landmark/GLB chưa upload xong được giữ riêng ở `browser/`; lượt cuối chờ `lmProc.complete && !assetsBusy()` cho cả BASE/candidate. Không nhận số pilot87/105 là tier budget cuối.

Ảnh `browser-final/final-v2-solo/hud-final.png` trên nguồn cuối đã xem: HUD “Bụng no / Sức” y128,h84.16; khung nhiệm vụ y76,h44, khoảng hở8px, overlap=false. `boot.js` đặt HUD theo đáy khung nhiệm vụ tại refresh/resize có sẵn. `hud-final.json` và `browser-final-source-proof.json` lưu bounds/SHA. Start/Đóng xuất thân được bấm qua UI thật, không ẩn overlay để làm ảnh đạt. Bảy tour exit0, mỗi tour27 ảnh đã xem qua21 contact sheets; không còn picker che tour v2. Cây, biển và container vẫn che một số góc có sẵn; camera selector/cleanUI của tour không sửa. Ảnh CPU không chứng nhận chất lượng hay hiệu năng GPU.

**Xe đạp trước Nhà hát không bị I1cF chủ ý xóa, và không tái hiện mất xe.** Xe ref4610 tại x32,z10.8 vẫn `visible=true`, `inScene=true`, mesh children visible trong27/27 điểm final-off và27/27 điểm final-v2-solo; mỗi lượt có10 xe đạp. Census không bảo đảm từng xe nhìn thấy rõ trong pixel ảnh; góc tour/occlusion vẫn ảnh hưởng khung hình. `bike-final-proof.json` lưu census từng điểm. Integration chỉ thu hồi xe do chính nó spawn; vehicles/vehspots giữ byte. Không có bằng chứng để kết luận ảnh lịch sử thiếu xe là lỗi xóa xe của I1c.

**F6 — BLOCKER I1d, không sửa mã.** Host chưa công bố `game.shop4Geometry`; fallback hiện là `sidewalk=false`, `frontDoors=[]`. Fixture shop accrual/placement không chứng nhận luồng đặt/mở cửa hàng trên host. **Chủ G8/I1d/I1e phải công bố provider hình học thật trước khi nhận luồng cửa hàng I1d đạt.** Ghi cùng giới hạn trong `docs/v2/I1_CLIENT.md`; không giấu bằng default permissive hoặc dữ liệu giả.

**F7 — PASS.** Vẫn dùng `process.binding('natives')` để lấy Acorn tích hợp; lỗi ngay, nêu rõ Node24 cần dùng và version hiện tại khi major khác24. Không cài hay vendor parser.

## Kiểm tra và bàn giao I1cF

```sh
timeout 1200 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1c_*.test.mjs
node tools/qa/i1_offgraph.mjs /work/repo
node /work/evidence/i1cf/off-analysis.mjs
node /work/evidence/i1cf/off-static-analysis.mjs
timeout 120 node tools/waterbfs.mjs
timeout 2700 node /work/attach/I1c-in/suites.mjs /work/base-I1cf /work/evidence/i1cf/suites-base
timeout 2700 node /work/attach/I1c-in/suites.mjs /work/repo /work/evidence/i1cf/suites
```

- Test bắt buộc cuối **27/27 PASS**,0 fail/skip/cancel (21 cũ +6 mới), `tests-final-source.log`; trước sửa21/21, hai test F1 đỏ BASE0/2. Ba test hành vi mới còn lại cũng đỏ BASE (guard assertion/thiếu implementation); test an toàn fail-closed đã xanh trên BASE, không nhận cả6 test đều đỏ (`tests-red-base-remaining.log`). Producer G10/G15c **39/39 ở cả BASE/final**, cùng tên, `producers-base.log`/`producers.log`. Waterbfs **5/5**. Không chạy suite cùng browser.
- Full runner đính kèm lỗi trước inventory ở **cả BASE/final**: `test directory exceeds authorized depth: tests/fixtures/gfx_xb3/design/XD1/data`. Không sửa attachment; không có full-suite PASS trong I1cF. Các số full suite ở phần lịch sử không được tái sử dụng làm chứng cứ lượt này.
- Diag/tour thật qua CDP adapter, không sửa script/selector. Cả7 tour exit0; cả7 diag exit1 do thiếu committed `audit/herokit_keep_v1.json` ở cả hai cây. Logs ở `browser-final/<mode>/diag.log`, `tour.log`; thiếu keep blob phải do owner bổ sung.
- Requires/Provides/scope đạt; changed-file brand scan sạch. Brand toàn cây exit1 vì một hit không đổi ở `js/gfx/profile.js`, không nằm trong diff. Inputs vẫn FAIL duy nhất checksum PREFLIGHT_GAPS (attachment được append nhưng index SHA cũ); không sửa nguồn đầu vào. `final-gates.json`, `brands-changed.json`, `self_review.md` lưu lệnh/exit và cổng còn mở.
- `createSession` thiếu disposer/cancellation công khai, registry template xe thiếu unregister, G23 occupancy của chủ khác và G15 movement boarding chưa có authority là các gap lịch sử chưa đổi. Online boot/reconnect/soak vẫn cần I1e/host, không có chứng cứ online giả.

Bằng chứng giữ cả lần lỗi, logs, raw fetched/CDP, projection, ảnh và SHA; JSON lớn có thể nằm dạng `.json.gz` theo `compression.json` để giữ giới hạn100MiB của attachment. Giải nén riêng bằng `gzip -dk <file>.gz` trước khi chạy lại script phân tích nếu cần. Không coi phân tích chạy exit0 là parity PASS; xem trường `ok`/`pass` trong kết quả. I1d dùng readiness/solo đã công bố nhưng bị chặn ở geometry; I1e/orchestrator cần khép F4/R3 trên baseline lịch sử thật và cập nhật input/keep blob; H1/I1h đo GPU/SHARES đầy đủ.

## Hồ sơ I1c trước vòng sửa (giữ nguyên, không phải kết quả I1cF)

<details>
<summary>Báo cáo I1c lịch sử</summary>

# I1c — client v2 nội bộ

Đã ghép phần lõi registry vào boot thật, một G20 store/wallet và các producer/ports v2. **Chưa đủ điều kiện GO**: host shop geometry, context running/idle, lifecycle và các cổng strict off/graph/R3, full suites, browser, inputs, budget chưa hoàn tất. Không cho phép bật v2 trên bản public.

BASE hộp: `73f8fb6a8903cc097365ca590e5ec4869b924c5f`; host đã kiểm tra: `300f0e0f24be64a01473503cf4f086ef0e3829d7`. Bằng chứng ngoài repo: `/work/evidence/i1c/`. Runtime checkpoints: `36cdb26`, `33f3710`, `36bfff1`, `31b4b62`, bench fix `7cd013f`; test assertion commit `15174fe`. Commit tài liệu cuối nằm trong lịch sử Git. R1–R3 do user đưa là ràng buộc thắng các dòng cũ trong approach/PREFLIGHT.

## Phần đã ghép

- Factory registry giữ nguyên tính thuần và exports cũ. Singleton trả đồng bộ, chỉ import boot khi enabled và có scene/camera Three thật cùng renderer; WeakMap giữ một promise/context. Công bố NPC options đồng bộ trước import để không thua first-render race; lỗi/dispose trả descriptor cũ. `solo(name)` trả facade đã đăng ký, `whenV2Ready(game)` tách readiness khỏi hội thoại xuất thân.
- Preflight kiểm tables G0/G9, bus/ferry G15, NPC80 geometry/schedule, catalog Sổ và story converter trước khi I1 tạo wallet/world/DOM. Một promise/JSON/phiên, kể cả lỗi; producer fetch/fetchJson/loadTables dùng cùng cache. Catalog có thời hạn30s sau các lỗi thực tế tại hạn5s; request lệnh/token vẫn5s. Không patch global fetch.
- `createI1ClientPorts` dùng createSession/resolveServer theo origin, lấy token mới từng request, giữ account, abort/discard reply cũ và trả đúng `{ok,data,error,status}`. Không gọi private net.qFetch hoặc tạo STATS frame.
- Một G20 instance được giữ cả khi storage bị chặn. Frozen feature names: wallet/home/fleet/shop4/passive/needs/npc/origin/world; Sổ đăng ký `so` vào cùng registry. Shop/fleet dùng cùng G11 passive; credit đổi sang G20 `credit(key,amount,'till_collect')`, kiểm tra kết quả và throw trong tx đồng bộ để rollback. Home dùng cost source thật của G7F. Pending-wallet/migration bridge được giữ. Không có jobs/tour stub hoặc legacy till fold.
- Fleet chỉ thêm optional passive port; đường không port được đối chiếu hành vi với BASE. Save có till/earnedPassive cũ khác0 bị từ chối; cách thử bằng hồ sơ mới được mô tả trong `docs/v2/I1_CLIENT.md`, không tự xóa tiến độ.
- World dùng R2: published `createWorldBootstrap({loadTables})`, wrapper tương đương world.js:188–189, không sửa world.js. Ports đúng G15: buy/solo:{store,wallet}/fuel/emit/uiState/notify/view. Fuel G5e dùng station/current vehicle thật và G9 reply đầy đủ, stable request ID; không fill lạc quan hoặc debit lần hai. Kit qua registerVehicleTemplate/spawnApproved thật, giữ bump/disposal hooks. G15 sở hữu transit.
- NPC80 và origin dùng lifecycle có sẵn; không gọi startNpc80/startFirstHour lần hai. Sổ nhận store/content/http/signal hiện có và một photo event path. G23 nhận lot states thật, station events đi qua public subscriber. Needs HUD nhận solo state hoặc HTTP thật; glue polling1Hz, có chống overlap và dispose. Touch không quyết định quality.

`js/main.js`, `js/npcs.js`, `js/dot3q.js`, `js/v2/world.js`, `js/v2/so_boot.js` byte-identical với BASE (`immutable-producers.json`). Incoming isolation assertions hiện không bị I1c chạm theo ISOLATION.md; không xóa/skip/sửa producer assertion.

## Kiểm thử

Lệnh bắt buộc:

```sh
timeout 1200 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1c_*.test.mjs
timeout 2700 node /work/attach/I1c-in/suites.mjs /work/base-I1c /work/evidence/i1c/base
timeout 2700 node /work/attach/I1c-in/suites.mjs /work/repo /work/evidence/i1c/final
timeout 120 node tools/waterbfs.mjs
```

Sau khi browser/owner thoát lúc20:04:03 UTC, lệnh I1c bắt buộc đạt20/20. Rà soát cuối sửa một dòng needs đọc đúng `pState.sit` (:main.js:405) và thêm ca hồi sức bench thật; lệnh bắt buộc chạy lại đạt **21/21**,0 fail/skip/cancel (`green-final.tap`, `focused-final-results.json`). Cùng lệnh ở proper BASE chỉ được chép4 file test mới, trượt trực tiếp assertion `enabled registry must publish the real first-render NPC bootstrap seam synchronously`, rồi thiếu các module implementation (`red-base-current.tap`). Các red cũ `red-base.tap`, `red-base-qa.tap` và first-render race `early-npc-red.tap` vẫn giữ. Các case dùng real G20 store/wallet, G11 settlement, G7 home cost, G9 fuel và G16 confirm/reload; không thay wallet/settlement bằng mock trên đường acceptance. Log exact command dùng reporter mặc định Node; đuôi `.tap` của hai log mới không biến output spec thành TAP.

Producer54/54 PASS ở cả proper BASE worktree và candidate, giống theo tên (`producer-base-worktree.tap`, `producer-final.tap`). Lượt BASE archive cũ53/54 thiếu Git metadata được giữ, không dùng làm chứng cứ inherited. No-port fleet:19 hành động/replay cho cùng state, wallet history và rank callback counts (`fleet-default-parity.*`). Waterbfs PASS (`waterbfs.log`).

Runner suite đính kèm dừng trước inventory vì depth>4 tại fixture hiện có. Không sửa attachment; giữ lỗi gốc. `suites_depthfix.mjs` ngoài repo chỉ bỏ giới hạn depth, giữ nguyên arguments/timeouts. Bốn process client/server BASE/candidate đều chạm1200s; **không có full-suite pass**. Các bản ghi TAP đã thu:

| Lượt | Pass | Skip | Fail | TODO |
|---|---:|---:|---:|---:|
| Client BASE archive |2090|161|14|2|
| Client candidate trước browser |2109|149|9|2|
| Server BASE |349|3|0|0|
| Server candidate |388|3|0|0|

Đây là bản ghi TAP đã parse trước timeout, không phải inventory hoàn tất. Có2264 tên client và352 tên server chung; server không đổi status ở các tên chung. `suite-comparison.json` lưu cả tên/reason skips/TODO và những phần chỉ có một bên. Đã đối chiếu đủ9 tên failure candidate trên proper BASE:8 file chạy thật và assertion A9 được chọn riêng bằng `--test-name-pattern` để không mở browser; tên/status/reason khớp (`failure-inheritance-final.json`, `a9-pinned-failure-*.tap`). Đây không phải chứng nhận cả file A9 hoặc toàn inventory.

Lệnh bổ sung `timeout 1800 python3 /work/evidence/i1c/paired_inventory.py 1793997240.0` dừng đúng hạn20:34 UTC:274/399 cặp file được ghi,271 cặp không timeout,1767 tên chung không khác status/reason và không có tên chỉ xuất hiện một bên. Tổng bản ghi mỗi bên là1728 PASS/22 SKIP/13 FAIL/6 TODO, gồm cả TAP chưa hoàn tất; không được cộng với bảng full-suite để tính coverage. `g3d_pilot` và `interior_lifecycle` chạm60s mỗi bên; `traffic_jam_metrics` bị cắt khi chạm hạn cuối. Còn125 file eligible chưa chạy và6 file tự mở browser được ghi NOT RUN riêng. `paired/summary-final.json` lưu danh sách/commands/logs; subset này không thay thế full suites.

## Browser và off proof

Lệnh gốc: `timeout 3600 node tools/qa/i1c_boot.mjs --base /work/base-I1c --out /work/evidence/i1c/browser`.

**Các mode QA game dùng chung một Chromium**, PID22281, Chromium156/CPU SwiftShader, viewport640×360, service workers blocked. Khi sửa lỗi QA, ownership được chuyển bằng `--attach`/`--resume` tới đúng PID đó; bằng chứng `browser-handoff*.json` ghi0 launch mới. Không suite nào chạy cùng browser game. Tuy nhiên, rà TAP full-suite cũ phát hiện `a9_trees` và `club_form` đã tự mở browser riêng ở cả BASE và candidate trước QA game: **ít nhất5 launch toàn lượt**, nên ràng buộc ONE Chromium toàn lượt FAIL. Phát biểu checkpoint trước đó về tổng số launch là sai; `browser-launch-audit.json` đính chính bằng tên test, duration và dòng launch. Inventory bổ sung ghi riêng các file tự launch browser là NOT RUN, không sửa test hoặc tạo TAP skip để che việc thiếu kiểm chứng.

Lượt đầu `browser/` được giữ: BASE25 ảnh rồi timeout screenshot30s, final403 do root trailing slash. Đã sửa root normalization/child Page timeout; corrected evidence ở `browser-fixed/`, các log `browser-fixed-run.log`, `browser-resume-run.log`, `browser-world-run.log`.

BASE-off và final-off corrected tour đều exit0,27 ảnh mỗi bên đã xem thực tế, gồm night/aerial;0 recorded JS hoặc HTTP4xx/5xx. Một số góc bị cây/công trình che vẫn giữ nguyên camera selectors. Diag không sửa, exit1 vì thiếu committed `audit/herokit_keep_v1.json`, kể cả BASE; không bỏ assertion.

Solo T1 đầu tiên: readiness=true, NPC/Sổ cùng store,80 NPC records,9 bus rendered,173 v2 JSON mỗi URL đúng1 lần; dispose làm readiness reject. `before-later.png` chứng minh readiness đạt khi picker xuất thân vẫn mở. Xem ảnh phát hiện27 ảnh tour đều bị picker che dù exit0; bộ này **không được tính là ảnh world hợp lệ**. Lượt sau bấm Start thật nhưng selector story ban đầu sai class/ID, giữ lại ảnh và kết quả lỗi. Adapter hiện bấm Start và Đóng thật, lưu before/after; không hide origin layer hoặc gọi thẳng authority. Một lượt solo T0 và lượt tour tiếp theo đã fail closed do content timeout5s; giữ nguyên bằng chứng và thử context mới với hạn catalog30s.

Fresh `final-v2-world-valid`: readiness=true trước chọn xuất thân, sameStore=true,9 bus/80 NPC,173 JSON v2 mỗi URL1 lần,0 JS/HTTP errors. Start và Đóng qua UI thật; ảnh before-origin/after-origin-story/after-origin-world cùng `origin-ui.json` giữ đầy đủ. Unchanged tour exit0,27 ảnh đã xem qua3 contact pages, gồm night/aerial; không còn picker/cảnh truyện. HUD nhu cầu và một số thông báo street vẫn che một phần ảnh vì original cleanUI giữ nguyên. Diag exit1 do cùng keep blob thiếu. Các góc bị cây/tường/container và rail-first framing được ghi trong `visual_review.md`, không thay camera selectors để làm đẹp bằng chứng.

Browser đã đóng trước sửa một dòng bench kể trên. `post-browser-fix.json` đối chiếu SHA response module với bản trước sửa; test21/21 kiểm bản cuối. **Chưa có browser run trên đúng source cuối**; không mở thêm Chromium để che giới hạn này. Off response proof vẫn áp dụng vì module solo không được fetch off; không suy nó thành browser proof cho nhánh ngồi ghế.

Các kết quả off hiện có:

- Cả hai bên tải cùng432 URL JS; chỉ `/js/v2/registry.js` đổi response byte. Mọi HTTP response chung khác giữ byte (`off-http-js-proof.json`).
- Toàn bộ raw fetched set633 vs642; HTTP-only592 vs601 vẫn khác. Streaming horizon/audio và blob-worker UUID khác nhau. Capture còn có CDP body-read errors và request bị hủy; chúng được giữ riêng với HTTP/GLB failures. Không gọi tất cả các lỗi capture là asset hỏng, cũng không bỏ chúng để làm gate đạt.
- Solo probe có0 POST/0 WS frames; đây không phải chứng cứ online seeded-wire parity. Raw GET sequence khác.
- Initial projection khớp keys/storage/DOM/scene/memory/programs/camera/weather/CDP listeners, chỉ rAF3 vs2. BASE control cũng khác rAF/render. Tại tour viewpoints có khác scene/memory/programs/calls/triangles; không normalize, không gọi các sai khác tour là inherited khi thiếu một tour BASE lặp tương ứng.
- Native CDP getter đã đối chiếu đủ1239 target/303 target có listener với DOMDebugger (`cdp-listener-check.json`); không bỏ target. Heap thô chỉ là thông tin.
- Static graph fail closed:4 unknown dynamic expressions và4 guards chưa chứng minh theo cùng-function rule (home helper và3 async dot3q imports). Unknowns vẫn reachable; không loại thư mục v2 hoặc static shop_sim chain. Literal target registry đã được fetch off qua home static import, nên yêu cầu mọi gated target đều vắng cũng chưa đạt. `OFF_GRAPH_ALLOWED_EDITS` giữ đúng hai path của R1, không thêm cap.

Public-like missing-content: readiness reject nêu economy.json, đúng một `[v2] unavailable`. Scene/DOM/memory/program inventory khớp BASE; cả hai NPC80 unavailable. Census/render và lý do diagnostic/404 attempts vẫn khác (`public-r3-progress.json`), nên chưa tuyên bố đầy đủ behavior equality theo R3. Npcs/main producer bytes giữ nguyên; baseline producer effects không bị gọi nhầm là I1 world mutation.

## TIER và giới hạn

Matrix TIER0..3 hoàn tất, mỗi mode thành công đều readiness=true và sameStore=true. Kết quả thô ở `browser-fixed/summary.json`; `tier-results-final.json`/`viewpoint-resources-final.json` chọn mode thành công mới nhất, giữ cả lần thử lỗi gốc trong summary.

| TIER | Bus / NPC records | Initial programs on−off / allowance | HTTP4xx/5xx off / on |
|---|---:|---:|---:|
|0 (retry)|9 /80|+7 /4 — FAIL|0 /0|
|1 (fresh world)|9 /80|+7 /6 — FAIL|0 /0|
|2|17 /80|+7 /12|17 /15|
|3|17 /80|+7 /12|15 /15|

Mỗi successful session tải173 JSON v2 đúng1 lần. T1 fresh initial programs106 vs99; trong27 warm viewpoints,9 điểm delta7,11 điểm delta6,7 điểm delta5; allowance6 bị vượt ở9 điểm. Bộ ảnh picker cũ được giữ riêng, không dùng thay fresh world evidence. TIER2/3 thiếu asset full do hộp chỉ có lite; các404 được giữ riêng, không gọi hai lượt đó JS/resource-clean. Không sửa material/graphics để ép đạt; H1/I1h cần xem số gốc cùng điều kiện capture. SHARES allocations chưa có đủ phép đo. Counts/render/memory là inventory; không kết luận FPS/GPU/performance từ hộp CPU.

Các thiếu seam còn thật: createSession có anonymous storage listener không có disposer và refresh không có public cancellation; template registry xe không có unregister; G23 thiếu feed occupancy của chủ khác; bus/ferry chưa có movement mode được authority nhận. Không thêm unsupported options hoặc patch globals để che chúng. Đổi account/mode cần reload context; context cũ từ chối readiness.

Phần needs còn thiếu ở chính I1c: glue đọc đúng bench/sit và state/home costs, nhưng main không công bố `pState.speed` hoặc `lastActiveMs`; running/idle chưa được nối bằng quan sát hợp lệ. Đây là việc còn lại của `integration/solo.js`, không phải thiếu quyền hay một seam producer đã được chứng minh bất khả thi. Không coi test bench/home cost là kiểm chứng đủ mọi mode G10. Live reconnect và full online lifecycle cũng chưa được thực thi trong hộp.

Shop geometry cũng chưa có nguồn được công bố trên host: G8 view có sẵn consumer `game.shop4Geometry`, I1 dùng cùng seam đó, nhưng main/producer hiện không gán provider. Vì vậy fallback là sidewalk=false/frontDoors=[]; test real shop accrual/cap với geometry fixture không chứng nhận flow đặt/mở cửa hàng trên host. Cần owner G8/I1c cung cấp hoặc nối nguồn geometry thật; không coi một optional read là đã hoàn tất port.

| Owner / seam | Việc còn lại |
|---|---|
| Nền mạng noibo — `js/net/session.js:createSession` (:300–301, :425) | Public disposer cho storage listener và cancellation của token refresh; I1 chỉ dừng request/glue đang sở hữu. |
| G5b / nền xe — `js/vehicles.js:registerVehicleTemplate` (:301) | Public unregister hoặc lifecycle registry cho template; không xóa private registry từ I1. |
| G8/G23 — `installSpecialPlaces().setLotStates` | Feed occupancy có authority cho chủ khác; hiện chỉ có own shop state và public updater của I1. |
| G15d — `js/v2/transit.js` (:14–16, :217) | Producer trả `riding_unavailable` cho tới khi có movement authority; không nhận fare hay giả boarding. |
| QA/producer input — `audit/herokit_keep_v1.json` | Khôi phục committed keep blob qua owner trước khi unchanged diag có thể đạt. |

I1a không có trong BASE. Online fuel I1c là isolated production HTTP-port contract bridge tới real solo G9 authority, gồm mất reply/retry chỉ một debit. Full online boot được deferred rõ cho I1e theo acceptance, không có online screenshot giả.

## Bàn giao và cổng cuối

I1d lấy adapters sau `whenV2Ready`; I1f nối jobs qua cùng instances và station subscriber; I1h xử lý materials theo scope riêng. I1e phải kiểm full online, missing-content producer behavior và cumulative off graph trên input được refresh. Orchestrator ghi `I1_PRE <sha>` tại merge I1 đầu, chạy `refresh_dispatch.py` với outer timeout trước I1e, mở I1soak sau I1g. V2GATE phải ở BACKLOG/release checklist trước mọi public activation; I1c không có quyền sửa những file đó.

Requires ở cả BASE/candidate, Provides và scope đạt ở lượt cuối (`final-gates.json`, `*-final.txt`); changed-file brand scan0 hits/0 waiting (`brands-changed.json`), all-tree hit duy nhất ở file ngoài diff. Inputs FAIL duy nhất PREFLIGHT_GAPS: SHA thực `91cf4626…`, SHA attachment index `280bdae8…`, sau phần Opus appended resolution. Attachment không đổi. `diff-stat-final.txt`, `final-source-manifest.json` và `self_review.md` lưu diff17 file, SHA source/commit cuối và PASS/FAIL từng acceptance. Chỉ tài liệu được hoàn tất sau implementation stop; không có browser hoặc runtime patch mới để làm yếu các cổng còn FAIL.

STATUS: NO-GO: host shop geometry/needs observations/lifecycle còn thiếu; strict off/graph/R3, full suites, ONE Chromium toàn lượt, exact final-source browser, inputs checksum và program budget chưa đạt.

</details>

STATUS: PARTIAL: F4 off-parity/R3 chưa đạt; full suites, diag/input còn bị chặn; F6 shop geometry là BLOCKER cho I1d.
