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
