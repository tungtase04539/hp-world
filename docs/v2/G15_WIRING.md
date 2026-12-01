# G15 — I1 wiring chưa áp dụng (06/11/2026)

Các diff dưới đây là đề xuất cho I1 trên snapshot dispatch, **chưa áp dụng**. G15b không sửa main, net, gateway, validator, ledger, G0/G2/G9/G10, client hay manifest. G15c/d chạy song song và chưa có trong snapshot này. `<G15c_ENTRY>` là placeholder đường dẫn: thay bằng module thực sự export `startWorldV2` sau khi merge c; không tạo module giả theo tài liệu này. Ranh giới nguồn là CONTRACT.md §Client ctx boundary / §Deferred integration và [G15_WORLD.md](G15_WORLD.md).

Online boarding đang bị khóa trong `server/src/game/transit.js` (`BOARDING_AVAILABLE=false`). Probe trước triển khai qua Validator thật: bus/SIT speed reject ở 11.333 s, ferry/SIT water reject ở 0.067 s; PILLION thiếu driver cũng reject. I1 phải giữ UI lên xe online unavailable cho đến khi owner movement cung cấp quyền hợp lệ và probe 120 s đạt. Receipt vé cũ chỉ trả balance/replay, không phải vé cho một departure mới. Không bật cờ né guard hoặc sửa protocol để dùng hunk này.

## 1. Server FEATURES: đúng vị trí sau game/v2

Context thực: `server/src/main.js`, import `v2registry` và hàng cuối FEATURES. Hunk tối thiểu này dùng port fuel mặc định unavailable; có thể merge độc lập phần đồ uống/scheduler.

```diff
--- a/server/src/main.js
+++ b/server/src/main.js
@@
 import * as v2registry from './game/v2/registry.js';
+import * as worldV2 from './api/world_v2.js';
@@
   ['game/v2', v2registry],
+  ['api/world_v2', worldV2],
 ]);
```

`register(app,opts={})` nhận `enabled`, `tables`, `fuel`. Tắt cờ trả về trước mọi app call/IO; chính API sở hữu start/stop scheduler và một timer `every(10000,'v2_street_events',fn)`. I1 không tạo scheduler thứ hai, không cập nhật DB từ STATE/frame. Migration runner tự phát hiện `230_events.sql`; không đổi số hay search_path. `tables` là `{transit,transit_geo,world_v2,objects,events,economy,needs}` đã parse.

Khi có adapter G9 **thật**, I1 thay riêng hàng trên bằng:

```js
['api/world_v2', { register: app => worldV2.register(app, { fuel: g9FuelPort }) }],
```

`g9FuelPort` là tên biến do I1 cung cấp, **không phải export có sẵn**. Signature bắt buộc `async(accountId,{vehicleClass,km,requestId})`. G15 đã kiểm session accepted/fresh, forecourt <=8 m và class bằng class từ accepted wire state; G9 phải tự kiểm quyền/tank và dùng requestId cho receipt bền vững. G15 nhả account lock trước khi gọi G9 để G9 tự mở giao dịch của nó. Giữ nguyên class/km/requestId, không quote/clamp km ở adapter, không debit/ledger/refill lần hai. Hiện `js/shared/v2/fleet.js::applyFleet` trả `not_available`/501 cho fuel/repair/report_use, chưa có backend mua xăng để nối; thiếu port trả 409 `fuel_unavailable`. Không gọi fleet fuel đang 501 như thể đã tích hợp xong. Accepted wire chỉ phân biệt motorbike/car; ba_gac/small_truck/container_tractor bị alias theo constants và cần owner G9/G5/I1 cung cấp class authority trước, không lấy class do client khai. Request container_tractor bị từ chối, nhưng G15 không thể chứng minh actual container đang mang wire car; G9 phải chặn việc khai car cho container bằng quyền xe thật. Port production mặc định vẫn unavailable cho mọi class; fake-port tests không thay thế proof actual class.

## 2. Network port xác thực, giữ nguyên reqId

`js/net/net.js::qFetch` là closure private, kết quả thô `{ok,data,error,status}`. `net.qFetch`/`net.request` và global token không tồn tại. `attach(g)` sao chép G trước khi main đặt `gameCtx.v2`, nên không gate bằng `G.v2` tưởng rằng nó tự cập nhật. I1 thêm public endpoint adapters sau; chỉ main v2 gate được bật chúng. Đây là hunk **chưa áp dụng** vào qFetch hiện tại, không đổi gate quest3/resident/tour khác.

```diff
--- a/js/net/net.js
+++ b/js/net/net.js
@@
   let qEnabled = false, qState = null, qRevision = -1, qRequest = 1, qSyncSeq = 0;
+  let worldV2Requested = false;
   async function qFetch(path, method = 'GET', body) {
-    if ((!qEnabled && !['/v1/resident','/v1/resident/cohort','/v1/tour/stamps'].includes(path)) || mode !== 'online' || conn !== 'live') return { ok: false, error: 'unsupported' };
+    const worldPath = path === '/v1/world/state' || path === '/v1/world/buy';
+    if ((worldPath && !worldV2Requested) || (!qEnabled && !worldPath && !['/v1/resident','/v1/resident/cohort','/v1/tour/stamps'].includes(path)) || mode !== 'online' || conn !== 'live') return { ok: false, error: 'unsupported' };
     const requestAccount=session.account?.id;
+    const requestEpoch=connEpoch;
     const access = await session.ensureAccess();
-    if((path.startsWith('/v1/resident')||path==='/v1/tour/stamps')&&session.account?.id!==requestAccount)return {ok:false,error:'account_changed'};
+    if((worldPath||path.startsWith('/v1/resident')||path==='/v1/tour/stamps')&&(session.account?.id!==requestAccount||connEpoch!==requestEpoch))return {ok:false,error:'account_changed'};
+    if(worldPath&&(!worldV2Requested||mode!=='online'||conn!=='live'))return {ok:false,error:'unsupported'};
@@
       const data = res.status === 304 ? null : await res.json().catch(() => null);
+      if(worldPath&&(session.account?.id!==requestAccount||connEpoch!==requestEpoch))return {ok:false,error:'account_changed'};
       return res.ok ? { ok: true, data } : { ok: false, status: res.status, error: data?.error ?? 'service_unavailable', revision: data?.revision };
@@
   const api = {
+    enableWorldV2(on) { worldV2Requested = on === true; },
+    async worldBuy(kind, body) {
+      const raw = await qFetch('/v1/world/buy', 'POST', { ...body, kind });
+      return raw.ok ? { ...raw.data, ok: true } : { ok: false, code: raw.error ?? 'service_unavailable', status: raw.status };
+    },
+    async worldState() {
+      const raw = await qFetch('/v1/world/state');
+      return raw.ok ? { ok: true, data: raw.data } : { ok: false, code: raw.error ?? 'service_unavailable', status: raw.status };
+    },
     identityMilestone() { identityReminder?.milestone(); },
```

Adapter không thêm account/position/time/price vào body; allowlist HTTP chỉ gồm `kind,objectId,reqId` cùng fields theo kind. `reqId` /^[a-z0-9_-]{8,80}$/ do c sinh **một lần cho một ý định**, giữ qua timeout/retry và không tái dùng cho boarding khác. Online response buy chuẩn `{ok,code?,balance?,replay?}`; raw.error phải thành code. Với `worldState`, c giải gói `.data` trước khi đọc events/epochMs/version. `account_changed` không được chuyển ý định cũ sang tài khoản mới. 409/404/503 phải hiển thị unavailable; không chuyển online thất bại sang ví solo. Không tự retry với reqId mới sau kết quả commit mơ hồ.

## 3. Client boot trong v2 gate và G20 dùng đúng một ví

Main thực ở callback `if (params.get('v2') === '1') import('./v2/registry.js')...`. `m.init(gameCtx)` trả instance registry; module namespace `m` chỉ export init/getV2Enabled, không có registerSolo/solo. Giữ instance đó, không khởi tạo registry hay wallet thứ hai. Hiện G20 `initSolo` chưa được gọi từ main và net.mode ban đầu là idle; chọn solo/online xảy ra sau lúc tạo gameCtx. Hunk dưới dùng hook frame có thật để đợi lựa chọn và dispose khi đổi mode. Tên ports `buy,solo,fuel,emit,uiState,notify` cần c xác nhận ở merge theo CONTRACT; field `solo` mang **chính** `{store,wallet}` do G20 trả về. Đây là source-spec của phần c chưa merge, không phải chứng nhận API c đã tồn tại.

```diff
--- a/js/main.js
+++ b/js/main.js
@@
 if (params.get('v2') === '1') import('./v2/registry.js').then(async m => {
-  m.init(gameCtx); gameCtx.v2=m; await installPhoneApps(m); const {ACTION,CAPS}=await import('./shared/protocol.js'); const advertise=()=>m.getV2Enabled()&&net?.social.action(ACTION.CAPS,0,CAPS.SOCIAL1|CAPS.SNAP2|CAPS.CHANNELS|CAPS.RIDE|(QUEST3_ON?CAPS.QUEST3:0)|CAPS.V2); net?.social.on('enabled',advertise); if(net?.social.enabled())advertise();
+  const registry=m.init(gameCtx); gameCtx.v2=m;
+  await installPhoneApps(m); const {ACTION,CAPS}=await import('./shared/protocol.js'); const advertise=()=>m.getV2Enabled()&&net?.social.action(ACTION.CAPS,0,CAPS.SOCIAL1|CAPS.SNAP2|CAPS.CHANNELS|CAPS.RIDE|(QUEST3_ON?CAPS.QUEST3:0)|CAPS.V2); net?.social.on('enabled',advertise); if(net?.social.enabled())advertise();
+  net?.enableWorldV2(true); // endpoint adapter from hunk 2
+  let selected=null, revision=0, soloBoot=null, disposeWorld=null, stopped=false;
+  const reconcileWorld=()=>{
+    const mode=net?.mode ?? 'solo';
+    const next=m.getV2Enabled()&&['solo','online'].includes(mode)?mode:null;
+    if(stopped||next===selected)return;
+    selected=next; const ticket=++revision;
+    disposeWorld?.(); disposeWorld=null;
+    if(!next)return;
+    void (async()=>{
+      const solo=next==='solo' ? await (soloBoot ??= import('./v2/solo/index.js').then(({initSolo})=>initSolo({registry}))) : null;
+      if(ticket!==revision||stopped)return;
+      if(next==='solo'&&(!solo?.ok||!solo.attached))throw Error('solo_wallet_unavailable');
+      gameCtx.worldV2Ports={...gameCtx.worldV2Ports,
+        solo:solo?{store:solo.store,wallet:solo.wallet}:null,
+        buy:next==='online'?(kind,body)=>net.worldBuy(kind,body):undefined};
+      const {startWorldV2}=await import('./v2/<G15c_ENTRY>.js');
+      if(ticket!==revision||stopped)return;
+      const dispose=await startWorldV2(gameCtx);
+      if(ticket!==revision||stopped)dispose?.(); else disposeWorld=dispose;
+    })().catch(e=>console.warn('[v2 world] unavailable',e));
+  };
+  const offWorldMode=gamehooks.on('frame',reconcileWorld);
+  reconcileWorld();
+  window.addEventListener('pagehide',()=>{stopped=true;++revision;offWorldMode();disposeWorld?.();net?.enableWorldV2(false);},{once:true});
 }).catch(e => console.warn('[v2] init failed', e));
```

I1 cần ghép disposer với lifecycle page restore của host (persisted pagehide/pageshow) trước public; đoạn pagehide ở đây kết thúc world session và không tự phục hồi bfcache. Không tạo event `net.onMode` không có trong dispatch. C phải trả disposer đồng bộ hoặc Promise<disposer> theo cùng lựa chọn đã ghép, xử lý scene/map/hooks/resources một lần; bỏ mode cũ trước khi khởi tạo mode mới. `startWorldV2(gameCtx)` chỉ dynamic import trong gate; flag-off không request module v2 mới.

Solo c gọi `createSoloWorld({tables,store:ports.solo.store,wallet:ports.solo.wallet,nowMs,player,fuel:ports.fuel,emit:ports.emit})`. C không tự gọi createSoloWallet/createLocalSoloStore/localStorage, không dùng accounts[].wallet G9 làm balance thứ hai. G20 outer store.tx là **đồng bộ**: typed refusal phải throw trong tx, translate ngoài; không await fuel trong tx. Receipt `v2.world.receipts` cùng store/tx với wallet debit, không ghi `v2.wallet` internals. I1 dùng cùng instance cho G2/G9/G10; đăng ký wallet đã có qua initSolo, không registerSolo lần hai. Clock online lấy `net.weatherClock().now` đã sync và Math.floor; solo neo monotonic, dùng epoch/GAME_DAY_S G0, không dùng legacy dayLength.

## 4. Fuel online + solo và G5e tank

Source-spec chưa merge: `world_objects.js::registerFuelTank(provider|null)` thuộc c, provider `{vehicleClass(),missingKm(),refill(km)}` do G5e cung cấp. I1 bind backend của provider.refill vào `ctx.buy('fuel',{objectId,vehicleClass,km,reqId})`, lấy đúng station đang chọn/gần nhất từ world objects, giữ reqId của activation qua retries. Pump gọi duy nhất `provider.refill(provider.missingKm())`. Không thêm một ctx.buy thứ hai rồi local refill; G5e chỉ reconcile tank từ reply G9. Khi unregister/dispose gọi registerFuelTank(null). Không có provider/backend thì ẩn/unavailable prompt.

Online buy đi qua hunk 2 -> G15 server -> injected G9 port. Solo `ports.fuel(accountId,{vehicleClass,km,requestId})` cũng là adapter G9 có receipt bền vững cùng store/wallet hiện hữu, chạy ngoài G15 synchronous tx. `accountId` solo là identity đã bind của owner; không lấy từ body. Cả hai adapter chưa có export thực tế trên dispatch, phải fail closed; không bịa công thức tiền/lít/dung tích/tank để hoàn thành giao diện. Container không mua xăng. Replay G9 chịu trách nhiệm không mua/fill lần nữa ngay cả khi response đầu bị mất.

## 5. G10: drink và bench chỉ một consumer

G15 emit sau awaited db.tx commit cho lần đầu tea/vending/tap đúng schema `v2.legacy.life.drink {accountId,pointId,itemId,amount,requestId}`; tea itemId='tea', amount=giá thực trả, tap=0. Paid replay/rollback không emit. Đây là best effort sau commit, **không** delivery transaction/outbox qua process crash. Không dùng receipt replay để bù hiệu ứng bị mất. Tap chỉ dedupe RAM trong process; sau restart cùng requestId phải đi tới consumer bền vững của G10.

Dispatch có `server/src/game/needs.js::subscribeNeedsDrinks`, gọi consumeTx bằng `event.itemId` và key `life:<accountId>:<requestId>`. `consumeNeeds` trong shared/v2/needs/daily_costs chỉ có drink tea; water/juice chưa có numeric rule, vending tea trùng identity tea cũng không được tự nhận hiệu ứng tea-stall. I1/G10 sửa **consumer duy nhất đó** để lookup pointId theo bảng world đã tin cậy và phân loại kind: tea_stall dùng tea, vending/public_tap hiện không numeric effect nhưng dedupe cùng requestId; legacy point giữ logic owner hiện hữu. Không đăng ký listener thứ hai chạy song song hoặc ép tap thành tea. G15 không sửa needs state/rule.

`server/src/api/needs.js::needsSessionSnapshot` đã đọc `!!s.bench`; `bench_rest` đã dùng `app.get('benches').seatOf(session)`. G10 sở hữu hồi Sức, G15 chỉ mở 82 sites khi strict enabled. Occupancy/channel/chat/ACK vẫn của social/bench; c dùng extension adapter cho indices16..81 qua SIT/STAND/ACK và shared geometry, không gọi legacy js/ui/bench.sitAt cho các index này.

## 6. G2: ghép modifier vào settle hiện hữu

G2 **đã merge**. Symbol thực là `server/src/game/jobs4/pay.js::payTask(engine,q,row,proof,context,at,options)` và `js/v2/solo/jobs4.js::finish(account,body,ctx)`, không phải API settlement giả. `settle` ở `js/shared/v2/jobs/host.js`; row.modifiers/task.modifiers đang giữ shiftModifiers. I1 phải cấp đủ world tables cho G2: loader server hiện chỉ economy/ranks/jobs, cần thêm transit/transit_geo/world_v2/objects/events; solo nhận cùng tables đã bind. Không import server vào shared/client.

Hunk server chưa áp dụng; sessionOf hiện đã được api/jobs4 bind từ social. Khi không có accepted position tươi hoặc zone ngoài core, thêm [] (không gọi streetEventsAt với null/error). Đây chỉ là modifier lúc settle, không trừ/ghi tiền bởi G15.

```diff
--- a/server/src/game/jobs4/pay.js
+++ b/server/src/game/jobs4/pay.js
@@
 import { seedLegacyXp } from './task.js';
+import { eventModifiers } from '../../../../js/shared/v2/events.js';
+import { streetEventsAt } from '../../../../js/shared/v2/world/street.js';
+import { zoneOf } from '../../../../js/shared/v2/world/objects.js';
+import { acceptedActor } from '../transit.js';
@@
   const evaluation = {...proof.evaluation, quality: proof.evaluation.valid ? quality : 0};
-  const paid = settle(engine.tables, {evaluation, rank: row.rank, jobId: row.job_id, modifiers: row.modifiers,
+  const tables=engine.tables, nowMs=Math.floor(at), jobId=row.job_id;
+  const p=acceptedActor(engine.authority.sessionOf?.(row.account_id),nowMs);
+  const x=p?.x,z=p?.z,area=p?zoneOf(tables,x,z):null;
+  const street=typeof area==='string'?eventModifiers(tables.events,streetEventsAt(tables,zoneOf(tables,x,z),nowMs),jobId):[];
+  const paid = settle(engine.tables, {evaluation, rank: row.rank, jobId: row.job_id, modifiers: [...(row.modifiers??[]),...street],
```

Hunk solo chưa áp dụng:

```diff
--- a/js/v2/solo/jobs4.js
+++ b/js/v2/solo/jobs4.js
@@
 import { isMinor } from '../../shared/safety.js';
+import { eventModifiers } from '../../shared/v2/events.js';
+import { streetEventsAt } from '../../shared/v2/world/street.js';
+import { zoneOf } from '../../shared/v2/world/objects.js';
@@
       const h = history(state, task.jobId, at), accountAgeMs = ageMs(ctx, at);
-      const paid = settle(tables, {evaluation, rank: task.rank, jobId: task.jobId, modifiers: task.modifiers, ...h,
+      const nowMs=Math.floor(at),jobId=task.jobId,p=ctx.position;
+      const x=p?.x,z=p?.z,area=Number.isFinite(x)&&Number.isFinite(z)?zoneOf(tables,x,z):null;
+      const street=typeof area==='string'?eventModifiers(tables.events,streetEventsAt(tables,zoneOf(tables,x,z),nowMs),jobId):[];
+      const paid = settle(tables, {evaluation, rank: task.rank, jobId: task.jobId, modifiers: [...(task.modifiers??[]),...street], ...h,
```

Hunk loader G2 chưa áp dụng (giữ nguyên opts.tables nếu I1 đã tiêm đủ bảng):

```diff
--- a/server/src/api/jobs4.js
+++ b/server/src/api/jobs4.js
@@
-  const tables = opts.tables ?? Object.fromEntries(['economy','ranks','jobs'].map(name =>
+  const tables = opts.tables ?? Object.fromEntries(['economy','ranks','jobs','events','transit','transit_geo','world_v2','objects'].map(name =>
```

I1 bind ctx.position từ player thật, không từ body/events/log; server dùng accepted entity. Group payout hiện có thể chậm hơn submit: G2 cần chốt lựa chọn vị trí/thời điểm tin cậy cho từng member trước khi áp dụng bonus, không lấy session của leader cho tất cả. Giữ shift modifiers cũ, modifierCap/decay/dailyCap/AFK, quality cap1.25 và luồng real-customer của G11; event không tăng quality hoặc award thêm một lần ngoài settle. OWNER_DEFAULTS chốt food20%/ride10% trên quality cap, nhưng dispatch `js/shared/v2/services.js::servicePay` vẫn đưa premium vào effectiveQuality rồi clamp qua shiftPay. Đây là chênh lệch upstream G11/G0 cần owner giải quyết, không được lén sửa trong G15 hoặc tuyên bố hunk event đã sửa nó.

## 7. Release và owner handoff

- REL2/I1 cập nhật `tools/pages_manifest.json`/release content list cho các module c/d thực tế, server feature, shared/v2/world/{geo,objects,schedule,street}.js và content/v2/{transit,transit_geo,world_v2,objects,events,world_copy,economy,needs}.json. Các table jobs/ranks và G20 solo modules cũng phải có nếu dùng hunk G2/G20. Chỉ file runtime thực tế sau merge; không thêm placeholder vào manifest. G5f shared ferry eye `assets/v2/d7/ferry_bow_eye.svg` phải có ở asset manifest/pin của release; không chép eye hay GLB sang G15. Lite/full asset URL được REL2 kiểm ở pin, không đổi ASSETS_SHA trong G15b.
- XB5/XB6 đọc **các positions G15a đã merge**:151 objects,55 fixedProps và25 transit positions; exclusion cho bench/tea/vending/fuel/tap/boards/fixed props cùng stopZone, ferry pontoon/access/light geometry trong transit_geo. Dùng x/z/yaw/dimensions thật, không mượn legacy SPAWNS hoặc suy tên. Các anchor P0 đã được upstream sửa: obj.bench.k6.02 và stop.k3.ho_tam_bac; không tạo lại stop route03 đã bỏ. Bàn giao read-only, không sửa placement/đường để né vật cản.
- Activities sở hữu playability/chess Board host API v1 và sân tập; G15 chess/court chỉ props/điểm đặt, không mở activity/pay hay thay hold split fishing/kite.
- G12/weather sở hữu mưa, NPC trú/n31 boatman; street start/end chỉ đưa fact, không tự thay weather hoặc animate n31 trong scheduler. G15 không phát job money/XP.
- c/d/host kiểm ảnh VI/EN, map/UI và diag/tour trên môi trường browser/GPU thích hợp. Hộp G15b server-only không có Chromium; không có ảnh hoặc số đo GPU/FPS. Waterbfs read-only được ghi riêng trong evidence; không thay thế diag hoặc movement probe120s.

Hai failure mới ở `tests/v2/migration_220.test.mjs` (public/game) xuất hiện vì inventory chưa biết table230. I1/owner test cập nhật đúng tên mới, giữ nguyên equality, RLS, prefix/cascade/origin assertions; G15b không được sửa test ngoài allowlist. Hunk chưa áp dụng:

```diff
--- a/tests/v2/migration_220.test.mjs
+++ b/tests/v2/migration_220.test.mjs
@@
- const v2Tables=schema==='game'?[...v2TablesBase,...homeTables].sort():v2TablesBase;
+ const v2Tables=[...v2TablesBase,'v2_street_events',...(schema==='game'?homeTables:[])].sort();
```

Game migration runner đã tự bảo vệ mọi table mới bằng FORCE RLS/server_only; migration230 không sửa security helper hay table cũ. Test G15b riêng kiểm runner/reapply và policy của table230. Cần chạy lại full v2 sau hunk inventory; không dùng test riêng thay kết quả full suite hiện còn đỏ.

STATUS: PARTIAL: wiring chưa áp dụng; online boarding bị movement authority chặn; G9 fuel và các port client c/d cần owner/I1 nối sau merge.
