# G15c — đồ vật phố, tin biến cố và chế độ solo

**G15cF (06/11/2026): C4 FAIL, C5 FAIL.** Đã đủ 15 ảnh sạch overlay và bảng render calls; còn lỗi hình nguồn/N1 và diag thiếu keep đã cam kết. Xem phần tiếp nối cuối báo cáo cho bằng chứng của snapshot `0ac31a8`. Phần G15c bên dưới giữ nguyên lịch sử và giới hạn của lượt trước.

Ngày 06/11/2026. Đã triển khai các module thuộc phạm vi c, kiểm thử mới đạt 19/19 và giữ 56/56 kiểm thử G15a/G20/ghế cũ. Bàn giao **PARTIAL** vì bộ ảnh C4 chưa hoàn tất, lệnh diag chưa chạy trọn, còn giới hạn cờ tắt kế thừa và xung đột bố trí bên trong bộ trà nguồn. Không có chứng nhận hiệu năng GPU hoặc 60 fps.

Base trong hộp là snapshot `0f421ec` (tag `base`); mã dispatch do đề bài xác nhận là noibo `4ab4609f`. Commit checkpoint `00a0aef` lưu triển khai trước bước rà soát. Chỉ sửa các tệp trong allowlist và nối mục G15c ở cuối KNOWLEDGE. Không sửa main/net/map2/shared/data/controller ghế cũ, G20, G16a, G15b hoặc G15d. Không push/deploy. Inputs, COMMON/CONTRACT, SOURCE_NOTES, OWNER_DEFAULTS, D1 §§14–16, D7/GFX, kit/XD3/D2 và hợp đồng G15_WORLD đã được đọc; inputs và đủ 37 REQUIRES đạt trước triển khai và được kiểm lại. Bằng chứng nằm tại `/work/evidence/g15c/`; `evidence-summary.json` tổng hợp từ log thô, `self_review.md` là tự kiểm cuối.

`world.js` chỉ có tác dụng khi gọi rõ `startWorldV2(gameCtx)` sau cờ v2. Gate chạy trước tải bảng, CSS và hooks; import riêng các module không tạo DOM/fetch/timer/tương tác. Bootstrap gộp các lần khởi động cùng scene, bật 82 site ghế bằng lease và phục hồi trạng thái trước đó khi dispose. Nó quản lý layer, prompt, modal, pose/chat, icon image, CSS, geometry/material/texture và hooks. Import G15d là động: thiếu đúng `./transit.js` chỉ cảnh báo một lần; thiếu dependency bên trong, export sai và lỗi startTransit có mã lỗi riêng. Dispose trước/sau import hoặc trong lượt microtask cài instance đều giải phóng transit đến muộn. Khi mode online/solo thay đổi, buy cũ fail closed ngay và frame kế tiếp dispose context cũ để I1 gắn lại đúng ví/phiên; không cho adapter solo trước join mua sau khi đã online. Không có dòng boot mới trong legacy.

Ctx giữ đúng lõi hợp đồng, cộng ba cổng tùy chọn:

```js
{
  scene, camera, tier, solo, nowMs,
  player: { pos, yaw, setPose, setRiding },
  prompt: { show, hide }, toast,
  map: { registerLayer, setDestination }, tables, buy, icons,
  uiState, notify, view
}
```

Các handle lấy từ gameCtx thật tạo tại `js/main.js:877`: pState, place, scene/camera, surfaceY, ui và net. Online dùng `net.weatherClock().now`, làm tròn xuống; solo neo UTC một lần rồi tiến bằng performance.now đơn điệu. Lịch dùng epoch/GAME_DAY_S chung, không dùng dayLength thời tiết để tạo ngày phố khác. `setPose` gọi place thật. Không có mode hành khách bus/đò được authority chấp nhận ở dispatch này; `setRiding(non-null)` trả false. G15d/I1 phải giải quyết mode trước khi nhận khả năng vận chuyển online.

`world_meshes.js` dựng 174 placement từ transit_geo: 111 object mới, phần seller tại tám bàn trà cũ và 55 prop cố định. Có 44 ghế đá mới, 22 site trà mới, 20 máy nước, bốn trạm xăng, mười vòi, tám bảng, hai bàn cờ và một sân; giữ nguyên toàn bộ 16 mesh site cũ, không dựng lại bàn/ghế công cộng tại tám site trà cũ. Prop gồm đủ 23 nhà chờ/cột, 23 vạch bay, hai pontoon/shed/gangway, lối đi bờ Bắc và hai đèn đường trên lối đó; đèn gắn trên pontoon theo renderSockets nguồn cũng được dựng. Không tạo Activities/playability, terrain hay physics mask.

Part dùng kích thước/token màu và lớp vật liệu D7/XD3 có sẵn, gộp thành tối đa sáu material mesh trong cell 300 m. Primitive được dùng lại và giải phóng; mỗi model có kiểm trần tam giác và bán kính D7. TIER0/1 dùng T1, TIER2/3 dùng T3, không suy profile từ touch và không tạo T2M khi device không xuất khả năng đó. T1 giản lược topology; T3 giữ hình học nguồn trong trần. Chữ 3D nằm trên atlas canvas; UI là HTML. Dùng sprite G16a và alias D2, không thêm art hoặc mắt mũi đò. Mesh sở hữu mang `userData.gfxSys='street'`.

Lớp emit chỉ sáng ban đêm theo giờ chung. Sau phiên ảnh đã sửa phần display máy nước và pylon xăng để giữ cờ sáng nguồn qua bước gộp atlas; vẫn dùng bucket emit chung, không thêm material thứ bảy. Shader màu dùng `vColor.rgb` để tương thích bản Three của base có thể mở rộng màu thành vec4. Các sửa cuối về màu ghế người bán, mặt bàn trà cũ cao .60 m, panel tuyến bên hông, consumer jobs4 và lightbox có kiểm Node; chưa có lượt ảnh sau các sửa cuối này vì giới hạn một phiên Chromium.

**Xung đột nguồn cần owner xử lý:** `kit.models.tea_stall.parts.tea_box` có tâm `[-.85,.4,-.45]`, kích thước `[.7,.8,.42]`; shared TEA seat0 ở `[-.62,-.62]`. Footprint ghế đẩu T1 .27 m giao tủ .255 × .175 m = .044625 m²; tâm ghế cũ cũng nằm trong footprint tủ. Cả 30 site trà chịu xung đột này. `source-kit-conflict.json` liệt kê chính xác ID và phép tính. Giữ nguyên tọa độ nguồn và offsets ghế, không tự dời/xóa object để che lỗi. D7/G15a/I1 cần chốt bố trí seller/seat trước nghiệm thu hình ảnh trà; phạm vi này chưa được nhận clearance hoàn chỉnh.

Bàn giao loại trừ cho XB5/XB6 là `objects.positions` cùng `transit_geo.objects[].footprint`, các footprint/endpoints `fixedProps` (bao gồm bờ Bắc) và ferry deck/access. `streetPlacementPlan(tables)` xuất đúng kế hoạch nguồn để đối chiếu. Consumer loại trừ cần dùng các hình này khi đặt mới cây/prop; c không xóa cây/đồ vật không liên quan. Chưa chứng nhận exclusion consumer của XB5/XB6 đã được I1 nối trong sản phẩm.

`world_objects.js` mở rộng riêng indices16–81 bằng activeBenches/benchSeatWorld và addInteraction/addPose. Nó gọi standUp cũ trước khi chuyển chỗ, gửi đúng `social.action(ACTION.SIT,index+1,seat)` / STAND và nghe kênh bench cũ. Chỉ ACK OK/SEATED mới tạo pose, không tự giữ occupancy. Pose dùng seatY D7 .44 m / XD3 .28 m và offset shared. LEFT/STAND, đi bộ, mount, mất kết nối và dispose xóa pose/chat. Có handoff online/solo với legacy0–15 và kiểm payload codec thật; chat sender được gộp có phạm vi trong lần gửi đồng bộ vì legacy giữ subscriber sau đứng lên, rồi phục hồi đúng method/kênh khi rời ghế. Server hiện vẫn đọc BENCHES16, nên fixture protocol không là chứng nhận online seats16–81.

Tea/vending/tap chỉ gọi ctx.buy, giữ reqId khi retry và gộp lần bấm đang chạy; không gọi đường life legacy để thu thêm tiền. Tea/bảng hiển thị active/today theo zone, copy world_copy và nút chỉ đường đến positions thật. Link dùng app có sẵn `jobs4` và `so`; thiếu consumer hiển thị unavailable. Ảnh bảng cũ chụp trước khi sửa ID jobs → jobs4 nên còn dòng unavailable; assertion cuối kiểm ID đúng. Không thêm trang điện thoại hay hiệu ứng nhu cầu số tự đặt.

Fuel không có provider thì không có prompt. `registerFuelTank(null|{vehicleClass,missingKm,refill})` là cổng G5e. Một activation gọi `refill(missingKm())` một lần, không gọi thêm buy hoặc debit bên cạnh. Thiếu backend trả unavailable. Trạm và class vẫn do shared eligibility kiểm khi backend đi qua ctx.buy; G5e/G9 giữ authority tank/reconciliation và giá. Main hiện ưu tiên dismount cho người đang mount (mục này không có d, provider không thể thắng so sánh `it.d < best.d`), nên việc đưa pump action lên HUD khi còn ngồi trên xe là hunk I1, chưa được nhận qua fixture gọi thẳng provider.

`street_events.js` gọi thẳng streetEventsAt với seed chung `v2-street-events`, không đổi occurrence/type/zone/day. world_copy.variants được overlay khi events.variants rỗng; source positions giữ nguyên. Adjacency là biên Voronoi xác định từ cùng seed D7 trong đĩa chơi; phân zone người chơi chỉ dùng zoneOf shared. Toast chỉ cho current/adjacent zone hoặc active-job relevance, tối đa một/120 giây thật, sống sáu giây; mini-game/dialogue đều mute và queue, kết thúc im lặng. Thiếu uiState thì suppress an toàn. Thông báo còn lại gọi notifier tiêm nếu có. Không đổi weather/NPC/pay/XP/reward.

Map đăng ký `v2events` bật và `v2objects` tắt, gỡ bằng unregisterLayer thật. Event là diamond28, object circle20, cluster32 khi hơn sáu điểm trong48px; nhãn từ cùng copy, có icon D2 khi có biểu tượng đúng. LITE không pulse; reduced motion cũng tắt pulse ở tier cao. Control CSS tối thiểu44px. Hợp đồng quota triển khai cho c/d: dành `transit.positions.length=25` marker cho d; c có35, ưu tiên active events rồi objects đã cluster; tổng marker c ≤35 dù một layer tắt. D cần giữ toàn bộ bus/ferry marker, kể cả vehicle marker nếu có, trong25 slot; polyline tuyến không tính marker và luôn giữ. Không có layer-click API ở map2; các nút directions/actions nằm trong HTML G15. Hit target44px cho marker bản đồ tương tác vẫn cần API/hunk I1 nếu muốn thêm click trực tiếp.

`solo/world.js` chỉ nhận G20 store/wallet. First attempt dùng purchaseEligibility và quote shared cho đúng HTTP keys, thời gian và khoảng cách. Trong một outer store.tx đồng bộ, nó đọc `v2.world.receipts` trước vị trí/giờ/giá/tiền, so intent bất biến, debit rồi lưu receipt cùng giao dịch. Bus ghi route/index và departure đầu tiên, replay muộn bám receipt cũ. Receipt G15 không bị FIFO1000 của ví xóa; không chạm v2.wallet. Refusal có kiểu nội bộ được throw để rollback, dịch thành kết quả bên ngoài; không trả ok:false trong tx rồi nhận rollback giả. Tap không debit. Fuel await nằm ngoài tx, dùng idempotency G9; thiếu cổng là fuel_unavailable. Tea/vending/tap thành công đầu tiên emit một `v2.legacy.life.drink` đúng schema cho sink G10; replay/failure không emit. Số dư không được lưu lặp ở receipt ngoài snapshot kết quả replay, không có ví hay localStorage thứ hai.

**Bindings I1 cụ thể, chỉ là đề xuất, chưa sửa các tệp owner khác:**

1. Trong nhánh `?v2=1` hiện có tại `js/main.js:907`, sau `m.init(gameCtx); gameCtx.v2=m` và cài phone apps, I1 chuẩn bị worldV2Ports cho mode đã chọn rồi gọi `const worldV2 = await import('./v2/world.js').then(m => m.startWorldV2(gameCtx));`. Chỉ start sau khi biết mode solo hoặc online/live; nếu dựng sớm trước join thì frame guard sẽ dispose và I1 phải gọi lại với ports của mode mới. Dùng gamehooks.on(frame) hiện có để theo dõi đổi `gameCtx.net?.online===true`, dispose instance cũ, tạo ports mới rồi gọi lại startWorldV2; gate/idempotence vẫn do c giữ. Gắn `worldV2.dispose()` vào teardown của composition I1. Không dùng `__hp.gameCtx`; runtime base không có global này. QA dùng gamehooks.on('frame',(_dt,_time,ctx)=>...) để lấy đúng ctx đã tạo sẵn, rồi gọi thủ công.
2. Transport có sẵn là private `qFetch(path,method='GET',body)` ở `js/net/net.js:230`: dùng session.ensureAccess, cfg.http, bearer header và trạng thái online/live. Không tồn tại `net.qFetch` hoặc `net.request`. qFetch còn chặn bởi qEnabled của quest; I1 cần facade **mới** chuyên world (ví dụ tên đề xuất `worldBuy(kind,body)`) trong closure net, dùng cùng session/cfg/auth/account-change checks, POST `${cfg.http}/v1/world/buy` với JSON `{kind,...body}` sau gate v2, đọc `{ok,data,error,status}`. Không buộc world vào capability quest. Khi facade mới được I1 thêm, bind `worldV2Ports.buy=(kind,body)=>net.worldBuy(kind,body)`; c đã normalize về `{ok,code,balance,replay}`. Chưa có facade mới thì online trả world_unavailable.
3. Solo: gọi duy nhất G20 `initSolo()` sau explicit v2/solo, kiểm `.ok`, truyền chính `{store:shared.store,wallet:shared.wallet}` vào `worldV2Ports.solo`. G20 tự cache và gắn legacy wallet; không khởi tạo ví khác. C không tự init G20 để tránh hai host cạnh tranh. `worldV2Ports.fuel` là function G9 được I1 scope vào tài khoản, nhận `{vehicleClass,km,requestId}`; c không import owner G9.
4. `worldV2Ports.emit(name,payload)` nối vào sink solo G10 tương ứng; `uiState()` trả `{minigame:isMinigameOpen(), dialogue:ui.isDialogueOpen(), currentJob}`. Hai getter UI có thật; minigame phải OR thêm trạng thái plugin/job G2 để không chỉ bao phủ food legacy, active job cần G2/I1 xuất jobId (chuỗi hoặc `{jobId}`), không đoán từ DOM/quest. C tự coi panel G15 đang mở là dialogue. `notify:notice=>phone.notify(notice)` dùng export hiện có `js/phone/registry.js:140`; thiếu binding thì no-op và không tạo notifier riêng. `view` giữ nguyên các callback camera/tracker đã thống nhất giữa I1/d; c chỉ chuyển tiếp, không tạo global camera API.
5. G5e gọi registerFuelTank với provider thật và I1 giữ disposer của registration để gỡ khi đổi mode/teardown. Trong refill(km), I1 chọn trạm hiện tại từ objects.positions bằng vị trí thật, lấy vehicleClass thật, giữ reqId ổn định cho retry và gọi **một** `worldV2.ctx.buy('fuel',{objectId,vehicleClass,km,reqId})`; G5e reconcile reply. Không gọi buy ở cả pump lẫn provider. I1 cần thêm secondary fuel action/HUD tại nearestInteraction/handleInteract nếu muốn dùng khi mounted, giữ đường dismount hiện có.
6. I1 bật tập ghế82 phía `server/src/social/bench.js` theo cờ v2 bằng shared activeBenches/flag, giữ legacy16 khi tắt và giữ nguyên protocol/occupancy service; hiện server controller còn BENCHES cố định. I1/d giải quyết accepted passenger movement mode trước khi chạy transit boarding. G15d vắng trong snapshot là nhánh warn-only đã được thử; các lỗi khởi tạo transit khác không được coi như thiếu module.
7. Dùng layer API thật và quota25/35 trên; nếu muốn marker click, owner map2 cần thêm hit-test44px tại draw/pointer dispatch. C đã có directions từ toast/bảng nên không giả API này. I1/XB5/XB6 nối footprint exclusions ở bước đặt prop. D7/G15a chỉnh seller-kit/seat overlap trong nguồn trước nghiệm thu trà.

Các phép đếm dưới đây chỉ là bằng chứng chức năng CPU. `geometry-audit.mjs` (ngoài repo) chạy bản cuối tại cả174 anchor, mặt phẳng giả chỉ để đếm topology, không chứng nhận clearance địa hình hay mọi camera liên tục. Peak ở các cột có thể thuộc anchor khác nhau; pool là mức sau khi đã thăm tất cả anchor. Texture là atlas RGBA không mip, không gồm backing canvas, driver/RT hay texture thành phố. Tham chiếu GFX §3a là share **toàn street**, không phải ngân sách riêng được cấp trọn cho G15c.

| Geometry profile / tiers | Max calls/cell | Peak owned calls | Peak triangles | Peak merged geometry B | Pool B | Atlas B | Tham chiếu street calls |
|---|---:|---:|---:|---:|---:|---:|---|
| T1 /0,1 |6|12|450|70.200|56.640|2.097.152|T1:180×15%=27; T0:120×10%=12 theo XD3|
| T3 /2,3 |6|15|1.590|248.040|104.832|8.388.608|T2:500×15%=75; T3:650×15%=97,5|

Bốn cặp renderer.info.render của cùng scene/camera đã được chụp trong phiên duy nhất, root G15 ẩn/hiện bằng hai render đồng bộ. Đây là main pass trực tiếp, không phải ABBA GPU/full pipeline. Actual tier1 / SwiftShader /960×540 ở cả bốn; hàng T3 chỉ đổi geometry, không biến máy thành thiết bị T3. Counter này có trước sửa emit-lightbox và các chi tiết cuối, nên không gắn nhãn số đo renderer bản cuối.

| Cảnh / geometry | Baseline → có G15 calls | Δ triangles | Owned calls / cells | Merged B / pool B / atlas B |
|---|---:|---:|---|---|
| K3 ghế /T1 |148→149|24|11/3|25.272 /24.000 /2.097.152|
| K3 trà /T1 |240→244|194|4/1|30.264 /27.456 /2.097.152|
| K3 trà /T3 |240→244|784|10/2|156.000 /51.072 /8.388.608|
| K3 vending /T1 |178→180|74|9/2|40.872 /35.712 /2.097.152|

Cảnh trà baseline240 đã vượt mục tiêu180 toàn T1; thêm4 không chứng minh toàn street nằm trong share27. H1 phải đo CPU/GPU/bytes và tổng street trên thiết bị thật. Không tối ưu/rút mật độ hoặc sửa trần GFX theo thời gian khung CPU trong hộp.

| Kiểm tra / lệnh | Kết quả thực tế | Bằng chứng dưới `/work/evidence/g15c/` |
|---|---|---|
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g15c_*.test.mjs` |19/19 final; cùng19 tên trên base đều đỏ do đúng module G15c chưa tồn tại|`tests-final.log`, `base-tests-final.log`|
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g15a_*.test.mjs tests/v2/g20_*.test.mjs tests/net/bench_ui.test.mjs` |56/56 cả base/final; warning DOM giả của fixture bench cũ xuất hiện cùng bên base|`neighbors-base.log`, `neighbors-final.log`|
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/contracts.test.mjs tests/v2/g16a_*.test.mjs` |32/32 cả base/final; kiểm root contracts và unchanged G16a import graph|`contracts-sprite-base.log`, `contracts-sprite-final.log`|
| `node /work/attach/G15c-in/checks.mjs inputs` / `requires /work/repo` / `provides /work/repo` |PASS inputs,37 REQUIRES,3 Provides|`inputs.log`, `requires-final.log`, `provides-final.log`|
| `node tools/qa/g15_shots.mjs --out /work/evidence/g15c --hold` |PARTIAL; reuse installed harness SHA256 trong provenance, một launch Chromium PID3877; các script CDP review/final dùng cùng browser|`harness-provenance.json`, `shooter.log`, `browser/*/summary.json`|
| `node tools/diag.mjs` |Chưa hoàn tất: runner tự mở browser khác; đã thử bằng guard PW_PATH ném G15C_ONE_BROWSER_LIMIT trước launch, không nhận là PASS|`diag-command.log`, `no_second_browser.mjs`|
| `node tools/waterbfs.mjs` |PASS5/5 cả base/final, giữ PNG|`waterbfs-base.log`, `waterbfs-final.log`, `water_debug.png`|
| `node tools/ci_brand_grep.mjs` |FAIL kế thừa: output base/final giống byte; một hit tại js/gfx/profile.js:4 cùng encoded literals có sẵn|`brand-base.log`, `brand-final.log`|
| `node /work/attach/G15c-in/checks.mjs brand /work/repo base` |PASS phần thêm/sửa, gồm file mới|`brand-changed-final.log`|
| `node --import ./tests/net/register.mjs /work/evidence/g15c/geometry-audit.mjs` |PASS cell≤6, model caps, disposal;174 anchor mỗi profile|`geometry-audit.json`, `geometry-audit.log`|
| `node --check tools/qa/g15_shots.mjs`; `git diff --check`; diffstat/status/allowlist/prefix audit |PASS bản cuối, chi tiết trong self-review|`scope-audit.json`, `git-diff-stat.txt`, `git-status.txt`, `diff-check.log`|

C1 bao phủ seat16/81, ACK/refusal/LEFT→late OK, walk/mount/disconnect/stand/dispose, full handoff legacy, chat một tin, prompt removal, gate/import/off/lifecycle, buy routing, exact ctx, sync/monotonic time và late transit. C2 bao phủ shared schedule qua bốn ngày, overlay/positions, adjacency, current-job relevance,120s/6s/mute queue/silent-end, cluster/quota và LITE/reduced-motion không pulse. C3 kiểm caps/radii/tier, legacy duplicate và resource cleanup. Solo kiểm cùng vectors G15a/online contract fake, shared G20 thật, reload,1001 giao dịch ví, replay xa/khác giá/khác tiền, intent conflict bus route/index/departure và rollback sau debit/receipt failure. G15b không có nên không chạy live HTTP path; không thêm serial dependency.

Phiên Chromium thực tế đã vào solo và manual start từ ctx frame thật, dùng initSolo cache G20, recording sink cho needs, fake G9 (không authority tiền/tank online). Đã ngồi index16, gọi trà150.000→147.000 và máy nước147.000→139.000, mỗi lần một sink event. Bảng đọc được và các control mobile390×844 đo332×44px. Review cùng phiên đã gọi map layer, event/directions, cleanup về16 ghế/0root/0panel/0CSS, __hp.diag/traffic/NPC, và điều hướng cờ tắt final rồi base; các ảnh event/map/bench ở review bị origin picker che nên không được tính nghiệm thu.

Chỉ ba ảnh đã xem và dùng được: `browser/final/pc-ward-board.png`, `browser/final/mobile-tea.png`, `browser/final/mobile-ward-board.png`. Ba ảnh PC ghế/trà/vending ở final bị story panel bất đồng bộ che; bốn ảnh bench/event/map ở review bị origin picker. Không dùng ảnh đó làm world proof. Fuel case báo `approved_motorbike_spawn_unavailable`, event case sau đó báo `no_active_seed_event`; shooter đã sửa tìm xe hiện có trước và ghi fixture-time từ occurrence G0 thật khi không có event đang chạy, nhưng hai nhánh sửa này chưa được chạy lại. Không có đủ bộ K3 bench+tea/vending/fuel/event+toast/objects layer ở PC và mobile, cũng chưa có grayscale proof. Sau các crash trong cùng session, tab phục hồi không tạo được WebGL/WebGL2; `session-end-state.json` ghi gl=disabled và GPU processCrashCount3. `memory-events.txt` ghi oom_kill11 nhưng không có số mốc đầu nên không quy toàn bộ11 cho lượt này. Đã đóng browser; không mở phiên thứ hai để đổi bằng chứng.

Live snapshot `browser/review/diag-live.json` có diag rỗng,39 xe/10 walker, các violation giao thông bằng0 và NPC4 không invalid/overCap; đây chỉ là các API đã chạy. Nó không thay thế toàn bộ checkHerokit/quest/boat/CLI của tools/diag.mjs. Guard cụ thể đã dùng: `PW_PATH=/work/evidence/g15c/no_second_browser.mjs node tools/diag.mjs`; lệnh dừng trước launch và giữ log thất bại trung thực.

Flag-off dùng cùng browser, không gọi/import G15c trên hai trang đó. Cả base và final request đúng một `/js/v2/registry.js`; không request module G15c mới, delta rỗng. `flag-off-proof.json` ghi strictZeroV2Pass=false, newG15cRequestsPass=true. Đây là FAIL kế thừa của yêu cầu “zero js/v2 requests”, không phải PASS tuyệt đối; source main/map2/phone/net/shared đều không có thay đổi mới. Owner I1 cần xử lý boot/import cũ nếu muốn đóng gate tuyệt đối.

Trạng thái lịch sử G15c: PARTIAL — C4 và diag CLI chưa hoàn tất trong một phiên CPU; cờ tắt còn request registry kế thừa; bố trí trà nguồn cần D7/G15a xử lý; boot/auth/fuel/needs/expanded server seats/passenger mode thuộc I1 và H1 chưa được nghiệm thu.


## G15cF — tiếp nối bằng chứng ngày 06/11/2026

Base hộp `0ac31a8df8fc92db8d4504fe720e7d4d19baa554`, đề bài xác nhận rv/G15c. `jobs/G15c.md` và `APPROACH_G15.md` không có trong cây hoặc gói đính kèm; đã đọc primer và `/work/attach/G15c-in/{CONTRACT,COMMON,INPUTS}.md`, cùng báo cáo/KNOWLEDGE liên quan. Bằng chứng mới ở `/work/evidence/g15cf/`; các đường dẫn `/work/evidence/g15c/` phía trên thuộc lượt lịch sử, không phải kết quả chạy lại này.

Sửa production chỉ ở phần hình ảnh G15c: atlas giấy thông báo của bảng phường từng nằm sau hộp đặc: z=.050 m ở T1 và .0545 m ở T3, trong khi mặt hộp ở .060 m. `world_meshes.js` đưa mặt giấy tới .062 m, vẫn dưới mặt kính .070 m. Không đổi placement, số tam giác hoặc số material; bổ sung assertion hình học vào test C3 hiện có. Ảnh trước sửa: `before-decal-fix/pc-ward-board-world.png`; phép tính và SHA ở `decal-fix.json`. Ảnh sau sửa đã thấy đủ sáu tờ giấy. Toast mobile được đưa xuống dưới minimap (top212px); nhãn marker dùng lead ngắn, giới hạn tâm chữ trong canvas để không cắt ở mép. Thời hạn toast, lịch, quota và giao dịch không đổi.

Shooter dùng runner `/opt/box/game-shot.mjs`, chờ readiness thật, chọn xuất thân và đóng “Máy ảnh cũ” bằng các nút thật, kiểm tra overlay cả trước lẫn sau screenshot. Không xóa/ẩn DOM để làm sạch ảnh. Có ảnh thế giới riêng và ảnh menu riêng, PC1280×720/mobile390×844. Fuel lấy xe máy có sẵn hoặc `spawnApproved` ở anchor xe cạn hợp lệ rồi mount thật; boundary G9 chỉ ghi nhận request, không chứng nhận ví/tank online. Event lấy occurrence thật từ seed `v2-street-events`, chọn thời điểm giữa start/end bằng epoch/GAME_DAY_S, xác nhận occurrence nằm trong `streetEventsAt`, rồi tiêm đồng hồ vào riêng presentation. Đồng hồ toast được giữ để chụp trên CPU; quy tắc6s/120s vẫn do test C2 kiểm.

Lượt thử đầu có lỗi shooter gọi `dismountNow` khi đang đi bộ, đã sửa guard. Runner cũ hết cửa sổ review20phút và tự đóng ở wall1450s; giữ toàn bộ log/ảnh dở. Bộ ảnh cuối chạy lại trong **một phiên Chromium khác**, không chạy hai browser đồng thời. Vì vậy **không nhận đã đạt điều kiện duy nhất một launch cho toàn bộ lượt G15cF**. Helper review tiến hoạt ảnh Stand/SitDown bằng API thật `tickN1(.05)` tối đa120 bước mỗi lượt kiểm, rồi kiểm lại clip ở lượt kế tiếp; shooter cuối cho phép240 bước. Không thay pose/trạng thái gameplay. Phương pháp và log nằm ở `avatar-settle-method.json`; không dùng thời gian khung CPU làm số đo hiệu năng.

Kết luận nút **Việc làm**: dòng “Nội dung tạm chưa có” trong ảnh G15c cũ thuộc lỗi consumer `jobs` sai ID đã được sửa thành `jobs4` trước lượt này. Bản hiện tại hiển thị nút bật “Việc làm”; bấm thật từ `mobile-tea` mở `.v2-jobs4`, màn ghi “Việc làm chưa mở trong phiên này.” Runtime xác nhận `game.jobs4` và `game.v2.solo('jobs4')` đều vắng; đây là fallback đúng của module nghề G2 khi I1 chưa tiêm adapter/tables, không phải nội dung của một nghề khác. Không sửa phone, registry, main hay shared. Bằng chứng: `final-session/browser/mobile-tea.png`, `mobile-jobs-destination.png` và case `mobile tea` trong `g15.json`.

Các lỗi nguồn còn mở: `obj.fuel.k3.01` vướng công trình/cây cũ (world.isFree tâm/bán kính4m=false); cùng phép thử ở K6/K5/K4=true. Ảnh nghiệm thu trạm dùng `obj.fuel.k6.01`, giữ nguyên tọa độ dữ liệu. Trà mới K3.01 bị xe đỗ cũ che; ảnh chọn dùng `obj.tambac-tea` hiện hữu để thấy bàn .60m. Xung đột tủ/seat0 của kit trà được báo ở G15c vẫn còn. Nhân vật N1 đã hết clip SitDown nhưng vẫn chìm vào ghế: offset hông .86m dùng chung với controller ghế cũ chưa khớp clip Sit; ảnh ngồi lỗi giữ nguyên, ảnh đồ vật bổ sung ở tư thế đứng. Đây là các hunk nguồn/nhân vật/exclusion của D7/G15a/N1/XB5/I1; không đổi C1 protocol/pose contract để né ảnh.

Bộ chọn cuối có **15 ảnh** dưới `/work/evidence/g15cf/`, mỗi ảnh được mở xem; `accepted-evidence.json` lưu SHA256, kích thước và kiểm pixel. Bộ đầy đủ của shooter còn có ảnh menu và nút nghề, trong `final-session/browser/`. Không tính ảnh xăng mobile bị tán cây che hoặc ảnh đặt nhân vật ở tâm bàn/bảng làm ảnh thế giới đạt.

| Cảnh | PC1280×720 | Mobile390×844 |
|---|---|---|
| Ghế K3 | `review/pc-bench-clear.png` | `review/mobile-bench-clear.png` |
| Bàn trà K3 cũ | `review/pc-tea_stall-clear.png` | `review/mobile-tea_stall-clear.png` |
| Máy bán hàng | `review/pc-vending-clear.png` | `review/mobile-vending-clear.png` |
| Trạm xăng K6 | `review/pc-fuel-clear.png` | `review/mobile-fuel-clear.png` |
| Bảng phường | `review/pc-ward_board-clear.png` | `review/mobile-ward_board-clear.png` |
| Marker + toast | `events-final/pc-event-toast.png` | `events-final/mobile-event-toast.png` |
| Lớp đồ vật + chỉ đường | `events-final/pc-objects-layer.png` | `events-final/mobile-objects-layer.png` |

Ảnh đêm: `night-final/pc-night-vending.png`, đồng hồ HUD, bầu trời và clock G15 đều21:00; display phát sáng, emitIntensity=1. Các fixture/log gốc ở `review/summary.json`, `events-final/summary.json`, `night-final/summary.json`. Seed event bộ chính là `k3.57.0/cho_phien`; khi chụp lại sau sửa nhãn đã sang ngày58, chọn occurrence thật `k3.58.0/ca_ve_ben` ở giữa03:00–04:00. Cả hai đều được shared `streetEventsAt` xác nhận active. Ảnh event cuối đứng tại vị trí bảng K3 cùng zone để không đặt camera trong công trình ở marker; không đổi vị trí event.

`contrast-audit.json` kiểm màu CSS của text/control G15, compositing nền kính trên hai cực đen/trắng; thấp nhất4,574:1, không có tràn ngang hoặc active button dưới44px ở các panel đã chụp. Đây không phải chứng nhận toàn HUD/map2 hoặc tương phản mọi pixel của thành phố. Toast mobile cuối có box y=212, không giao box minimap. Nhãn event ngắn hiện đầy đủ trên bản đồ. Mobile là viewport responsive trong cùng context desktop, không phải thiết bị cảm ứng/GPU thật.

Số render sau các sửa muộn (seller, bàn .60m, route side panel, jobs4, lightbox/display/pylon, shader vColor.rgb) và sửa mặt giấy: mỗi hàng ẩn/hiện đúng root G15, hai `renderer.render` đồng bộ, giữ scene/camera. Root chứa cả các prop G15 thấy được trong góc đó. Actual device tier1/SwiftShader ở mọi hàng; T3 chỉ là geometry profile tiêm vào cùng renderer. Các số này không xác nhận FPS, GPU hay ngân sách toàn street.

| Cảnh / viewport / geometry | Baseline → G15 calls | Δ calls | Δ triangles |
|---|---:|---:|---:|
|pc bench|256→257|1|24|
|pc tea_stall|232→237|5|188|
|pc ward_board|378→384|6|216|
|pc vending|302→309|7|258|
|pc fuel|165→168|3|170|
|mobile bench|146→147|1|24|
|mobile tea_stall|135→139|4|164|
|mobile ward_board|181→187|6|216|
|mobile vending|160→163|3|76|
|mobile fuel|70→73|3|170|
|pc tea T3 (góc bộ chính)|228→233|5|428|
|pc fuel T3 (góc bộ chính)|205→208|3|172|
|PC night vending|309→316|7|258|

Các hàng T3 giữ góc riêng của bộ chính, không so trực tiếp tổng calls với góc `review`. Peak toàn frame ở đây vẫn vượt mục tiêu T1 của nguồn; không sửa mật độ hoặc kết luận hiệu năng theo CPU. Raw row có tọa độ, quaternion, viewport và triangles; `render-calls.md` chỉ tổng hợp.

Sau review, đã đóng Chromium chụp ảnh rồi chạy tuần tự diagnostic thật:

```sh
PW_PATH=/work/evidence/g15cf/pw-diag.mjs CHROME_PATH=/usr/bin/chromium node tools/diag.mjs --port 8177 --quality lite --software
```

**Diag FAIL, exit1:** `audit/herokit_keep_v1.json` không có cả trong cây lẫn `HEAD`; `git show HEAD:audit/herokit_keep_v1.json` thất bại. Không dựng lại keep từ suy đoán hoặc bỏ check. Wrapper ngoài repo chỉ thêm cờ Chromium Linux, chặn service worker và dùng viewport640×360; không thay kiểm tra của diag. Lệnh đã đến kết quả cuối, có74 xe/10 walker và tất cả bất biến giao thông bằng0, không lỗi JS hoặc lỗi boat/land khác trong kết quả. Không gặp `G15C_ONE_BROWSER_LIMIT` hay OOM; `memory.events` giữ các bộ đếm oom/oom_kill bằng0. Browser diag và máy chủ tĩnh đã đóng.

| Kiểm tra | Kết quả cuối | Bằng chứng dưới `/work/evidence/g15cf/` |
|---|---|---|
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g15c_*.test.mjs tests/net/bench_ui.test.mjs` | **PASS24/24**, exit0; baseline cũng24/24. Giữ C1–C3, thêm assertion giấy bảng không nằm sau hộp | `tests-baseline.log`, `tests-final.log`, `tests-final-exit.txt` |
| Shooter cuối và các review cùng Chromium |16/16 ca đạt,24 ảnh bộ chính; chọn15 ảnh đủ cảnh/viewport và đêm, không origin/story overlay, không mất WebGL | `final-session/browser/summary.json`, `accepted-evidence.json`, `review/summary.json`, `events-final/summary.json`, `night-final/summary.json` |
| Lỗi trình duyệt bộ chính |0 pageerror,0 GLB hỏng; một404 `/js/v2/transit.js` đúng nhánh G15d tùy chọn đang vắng, giữ log thô | `final-session/browser/summary.json` |
| Cleanup shooter |16 ghế gốc,0 root G15,0 panel; summary `phase=done,pass=true`. Exec wrapper trả143 sau finish JSON, **không nhận exit0** | `final-session.log`, `final-session-process.json` |
| `node tools/diag.mjs …` như trên |**FAIL exit1**, thiếu keep đã cam kết | `diag.log`, `diag-exit.txt`, `pw-diag.mjs` |
| Inputs / requires / provides |PASS inputs,37 REQUIRES,3 Provides | `inputs.log`, `requires.log`, `provides.log` |
| Brand phần thay đổi / toàn repo |PASS phần thay đổi; toàn repo FAIL kế thừa tại `js/gfx/profile.js:4` cùng encoded literals có sẵn, không sửa các tệp đó | `brand-changed.log`, `brand-final.log` |
| Syntax / `git diff --check` / phạm vi |PASS; đúng7 tệp, KNOWLEDGE chỉ nối thêm, không sửa đường dẫn cấm | `final-checks.json`, `scope-audit.json`, `self_review.md` |

Lượt gọi thừa không có `--import ./tests/net/register.mjs` trả17pass/2fail vì Node không resolve được `three`; giữ `tests-final2.log` và exit1 để phân biệt lỗi lệnh với bộ kiểm đúng24/24. Không cài thêm dependency. Warning DOM giả của fixture bench cũng có trong lệnh baseline, không là lỗi mới của C1.

Provenance phân biệt SHA shooter lúc launch (`final-session/harness-provenance.json`), SHA tại lúc chọn ảnh (`accepted-evidence.json`) và SHA mã cuối (`scope-audit.json`). Các chỉnh QA cuối về vị trí camera, chờ clip và đồng hồ đêm đã được thực hiện qua helper CDP trong cùng phiên; **không chạy lại toàn shooter sau lần sửa QA cuối**. Mã production đã sửa được reload và chụp lại đúng cảnh; render được đếm lại sau sửa mặt giấy. CSS toast/nhãn map không thêm WebGL geometry. Hai client review từng chồng thời gian đã dừng; ảnh đang chụp khi chồng không được chọn, các review còn lại chạy tuần tự (log `progress.md`).

| Cổng nghiệm thu G15cF | Kết luận |
|---|---|
| C1–C3 | **PASS** bộ kiểm tập trung24/24; giữ nguyên hành vi ghế/giao dịch/lịch/quota |
| C4 | **FAIL** nghiệm thu hình đầy đủ: bộ15 ảnh và bảng render đạt yêu cầu bằng chứng, nhưng còn chìm nhân vật N1, tủ/seat0 và placement K3 nêu trên. Bộ cuối cùng một Chromium; toàn lượt có hai launch chụp ảnh tuần tự nên không nhận strict-one-launch cho toàn lượt |
| C5 | **FAIL**: diag đã chạy trọn nhưng thiếu `audit/herokit_keep_v1.json` trong base; không thay bằng live snapshot hay bỏ kiểm |

Handoff: owner nguồn D7/G15a/XB5 xử lý các điểm giao đồ vật; N1/I1 xử lý clip/offset ngồi và các binding cũ; owner herokit cung cấp keep đã cam kết để chạy lại diag. Chỉ sửa shooter, ba tệp hình ảnh G15c, một test hiện hữu, báo cáo và nối KNOWLEDGE; không đổi Activities/Board/fishing/kite/main/map2/phone/shared. Không push/deploy.

STATUS: PARTIAL: đã bổ sung bằng chứng Chromium và kết quả diag thật; C4 FAIL do lỗi hình nguồn/N1 và giới hạn hai launch, C5 FAIL do keep vắng; C1–C3 và24/24 kiểm tập trung vẫn đạt.

## Duyệt G15cF (06/11/2026, vòng sửa duy nhất)

- **C5**: FAIL của box là do snapshot `0ac31a8` thiếu `audit/herokit_keep_v1.json`; file này CÓ trong base thật `0e7b1988` và trong noibo. Kết quả diag thật xem dòng "Diag thật" ở cuối mục này (chạy sau khi gộp vào noibo).
- **C4**: 15 ảnh sạch + bảng 13 dòng render calls đã đủ; phần FAIL còn lại thuộc dữ liệu nguồn của D7/G15a/N1/I1 (ngồi chìm, hộp trà chồng ghế, xăng/trà bị đồ cũ chặn) — chuyển cho các việc đó.
- **Chưa kiểm chứng (để lại G15cF-FOLLOWUP)**: ảnh đêm trạm xăng (độ sáng trụ giá) và ảnh đêm điện thoại 390x844; khung `mobile-fuel` chỉ thấy tán lá (chụp lại với camera lùi, tắt occlusion); khung K3 trà/bảng phường có avatar đứng trên bàn/đè bảng (lùi avatar 1,5–2 m); chữ trụ giá "XĂNG DẦU" chưa canh giữa/phông chuẩn; đồng hồ HUD điện thoại 10:00 tối trên nền tối (có thể có sẵn từ trước, ngoài phạm vi).
- Độ tương phản dòng phụ của toast: nền `--glass` .97 + `--ink-2` #52615d trên kem ≈ 6:1, đạt; không đổi.
