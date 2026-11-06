# G23 — Chợ Sắt và Nhà hát lớn

Ngày 06/11/2026. Base thực trong hộp: `2c90d0f7ff914a95c8d2a0a3e5ef56b21add8565` (`noibo`, snapshot nhập thành một commit `base`). Mã G23 hoàn tất theo allowlist; bộ test riêng và ảnh đạt. Root suite cuối đạt 2.056/2.168 test, còn 9 lỗi đều kế thừa base; v2 plain còn 22 lỗi trong 21 tệp đều kế thừa; brand gate cũng lỗi giống base, nên báo cáo chốt `NO-GO` theo cổng tổng. Không push/deploy. Bằng chứng gốc ở `/work/evidence/g23/`.

## Phạm vi đã dựng

Sáu khu Chợ Sắt, mỗi khu 25 sạp; sảnh và khán phòng Nhà hát; dữ liệu D3 sinh bằng script; luật thuần dùng chung; cảnh theo TIER; controller dùng `game.interior.transition` + `adopt`; CSS riêng và bốn tệp test mới. Controller không tự cài vào boot: I1 gọi phía sau cờ v2. Import controller không tạo DOM/timer/provider; chỉ khi được bật mới đăng ký hai cửa, và chỉ lần vào đầu mới nạp layout/dữ liệu/Three/cảnh. Không thay mã sống, app G8, authority, server, phụ thuộc hay asset nhị phân.

Đọc primer trước thăm dò; dùng JSON D3 khi khác sheet. `sha256sum -c /work/attach/G23-in/SHA256SUMS` trong thư mục đầu vào: mọi dòng OK (`source_sha256.txt`). Các SVG/plans chỉ tham khảo, không đưa vào repo. Git ancestry của merge G8 không có trong snapshot; `g8_available_history.txt` lưu `git log -p noibo` khả dụng, không giả lập lịch sử merge.

## Contracts used — item 0.3 (a–e)

`/work/evidence/g23/contracts_used.txt` chứa file:line cho toàn bộ 150 lot và các API. Tóm tắt:

| Mục | Contract thật được dùng | Hệ quả |
|---|---|---|
| (a) | `content/v2/shops.json:200` … `:945`: `lot.k3.chosat_001` … `lot.k3.chosat_150`, kind `stall`, zone `cho_sat`, đủ 150 | Natural sort ↔ đúng thứ tự D3; không chế ID |
| (b) | `js/interior/index.js:20`: có `transition`, `adopt`; không client loader special. `server/src/game/interiors.js:22` và `server/src/api/interiors.js:14`: `specialPlace(q,location)` gọi service `v2SpecialPlaces.resolve(q,location)` | Không cần alias G23; I1 đăng ký service resolve, G23 không sửa server |
| (c) | `js/v2/solo/shop4.js:45` `state()` ghi trạng thái/settle income; online `server/src/game/shop4.js:216` `state(id)` cũng accrue/settle | Không phải plain READ; không poll. Nhận `lotStates`/`setLotStates()` |
| (d) | `js/phone/shop4.js:19,56`: dùng `params.api`, `params.screen`; chưa đọc `lotId/kind/from` | G23 gửi payload đúng contract; I1/G8 thêm focus lot |
| (e) | `js/shared/interior.js:42`: `v2InteriorPlaces(...,{holders,lotDoor=()=>null})`; `server/src/game/shop4.js:22`: `lotDoor=()=>null` | Không có toạ độ cửa riêng cho stall trong base; I1 phải tiếp tục loại stall khỏi cửa đường phố khi cung cấp geometry |

Trích nguyên phần kết luận và anchor của bản kiểm item 0:

```text
(b) No client special loader/import/export hook in js/interior/index.js. Server service v2SpecialPlaces.resolve(q,location) is injected as specialPlace(q,location) -> place|null; server wiring belongs to I1, no server files allowed.
(c) No PLAIN read accessor: solo adapter state() advances income and writes SHOP4_STORE_KEY (js/v2/solo/shop4.js:44-46); prepareShop4(ctx,params={}) exposes state() but online GET /v1/shop4 -> shop.state(id) also advances settlement. Do not poll either in G23. setLotStates/lotStates input only; public occupancy feed needed.
(d) mount(host,ctx,params={}) uses params.screen and params.api; prepareShop4 uses params.api. No use of params.lotId/kind/from: G23 forwards the required exact payload; I1 must implement focus.
(e) No stall world doors with coordinates. lotDoor defaults null, injected game.shop4Geometry/authority can supply it. v2InteriorPlaces can create shop4:<id> for holders only when a supplied door exists. I1 must exclude these 150 stalls from street door generation.
js/interior/index.js:20:  const api={get active(){return !!room||!!external;},get snapshot(){return room;},places,render,enter,leave,setShop4Places(next=[]){if(!getV2Enabled())return;for(let i=places.length-1;i>=0;i--)if(places[i].id.startsWith('shop4:'))places.splice(i,1);for(const p of next)if(p?.kind==='shop4'&&p.id?.startsWith('shop4:'))places.push(p);},transition:fade,setQuanPlaces(stalls){for(let i=places.length-1;i>=0;i--)if(places[i].id.startsWith('quan:'))places.splice(i,1);for(const st of stalls){const base=placeById(st.facade);if(base&&st.open!==false&&st.mode!=='cart')places.push({...base,id:'quan:'+(st.account_id||'solo'),kind:'quan',label:st.name,owner:st.account_id||'solo'});}},setClubPlaces(clubPlaces=[]){for(let i=places.length-1;i>=0;i--)if(places[i].id.startsWith('club:'))places.splice(i,1);for(const p of clubPlaces)if(p?.id?.startsWith('club:'))places.push(p);entrances.setClubPlaces?.(clubPlaces);},get stats(){return {enterMs:api.enterMs,budget:view?.budget,prefetched:!!cache};},adopt(adapter){if(adapter)game.ui.closeDialogue?.();external=adapter;if(adapter&&cache){cache.view.dispose();cache=null;}game.audio?.setInterior?.(!!adapter);document.body.classList.toggle('interiorInside',!!adapter);},prefetch};game.interior=api;
js/shared/interior.js:42: export function v2InteriorPlaces(tables,{holders=[],lotDoor=()=>null}={}){
server/src/game/interiors.js:10: export function createInteriors({db,position,now=Date.now,roll=()=>randomInt(100),clubPlace,blocked,v2Enabled=parseBool(process.env.V2_ENABLED),lotDoor=()=>null,specialPlace=async()=>null}={}){
server/src/game/interiors.js:22:    // G23 extension: inject specialPlace(q,location) -> place|null; existing namespaces keep precedence.
server/src/game/interiors.js:23:    if(!location.startsWith('club:')&&!location.startsWith('quan:')&&!location.startsWith('rb-')){const special=await specialPlace(q,location);if(special)return special;}
server/src/api/interiors.js:14:  const rooms=createInteriors({db:app.db,v2Enabled:(app.config?.v2?.enabled??parseBool(process.env.V2_ENABLED))===true,lotDoor:id=>app.has('shop4')?app.get('shop4').lotDoor(id):null,specialPlace:(q,id)=>app.has('v2SpecialPlaces')?app.get('v2SpecialPlaces').resolve(q,id):null,clubPlace:id=>fronts.get(id)||null,blocked:async(q,a,b)=>!!(b&&app.has('social')&&app.get('social').blocked(a,b)),position:async id=>{const s=session(id),t=app.nowMs();if(!s?.entity||s.state!=='active'||s.v?.pending||!Number.isFinite(s.lastAcceptT))return null;return {x:s.entity.x,z:s.entity.z,at:Date.now()-(t-s.lastAcceptT)};}});app.provide('interiors',rooms);
js/phone/shop4.js:19:  const game=ctx.game??ctx;if(params.api)return params.api;
js/phone/shop4.js:31:    return {tables,adapter,account:'solo',current:()=>!game.net?.online,state:()=>adapter.state(),command:b=>adapter.command(b)};
js/phone/shop4.js:46:   return {tables,account,current,state:()=>request(),command:request};
js/phone/shop4.js:56:  const content=node(root,'div');let alive=true,busy=false,api,state,queueOff=null,screen=params.screen??'own',limit=8,pending=null,poll=null,heartbeat=null;
js/v2/solo/shop4.js:45:  const state=()=>tx(()=>{
js/v2/solo/shop4.js:100:  const adapterObject=Object.freeze({store,state,command,transact:command,passive});
server/src/game/shop4.js:22:  lotDoor=()=>null,frontDoors=()=>[],hotspots=()=>tables.places?.cartHotspots??[],weather=()=> 'clear',
server/src/game/shop4.js:216:  async function state(id){return locked([id],async(q,emits)=>{await flush(q,id);const s=await accrue(q,id,await read(q,id),Math.floor(now()),emits);return {...shopView(tables,s,id,now()),pending:(await rows(q,'SELECT ledger_key,amount,source FROM v2_shop4_settlements WHERE account_id=$1 AND NOT paid',[id]))};});}
```

## BUILD_PLAN G23 → bằng chứng

| Dòng nghiệm thu | Test / bằng chứng | Kết quả |
|---|---|---|
| enter/leave via the existing interior fade | `g23_client`: world prompts/fade/adopt/dismount/re-entry/teardown; `special_shots` ảnh 03–08 | PASS |
| ~150 rentable market stalls, one holder each, usable for the market-seller job | `g23_places`: 150 slots, G8 lot bijection, trạng thái chủ không thành NPC, 150 stations; `g23_client`: thuê/manage/station | PASS tại biên G23; độc quyền holder/tiền thuê thuộc G8, phone focus và feed chờ I1 |
| stage usable for musician nights | `g23_places`: 5 marks + 30 ngày × 2 seed; `g23_client`: `nghe_si` event; `g23_scene`: showStates/curtain/cadence; ảnh 09–12 | PASS |
| TIER budgets | `g23_scene`: 8 cell × T0–T3, tĩnh ≤75%, light/cylinder limits, disposal | PASS |

## Ánh xạ sạp ↔ lot và điểm việc

150 lot ứng viên; 150 map; 0 null slots; 0 extras; 0 duplicate. Theo thứ tự khu `1A,1B,1C,2A,2B,2C`, mỗi khu 25: `cs-1A-01` ↔ `lot.k3.chosat_001`, `cs-1A-25` ↔ `_025`, `cs-1B-01` ↔ `_026`, …, `cs-2C-25` ↔ `_150`. Bảng trả Map đọc, đóng băng; bỏ HQ/ring/front/cart và zone khác. Fixture 120 lot trả 30 null, phần null chỉ trang trí; >150 trả extras, không dùng lại lot.

`stationPoints('ban_hang_cho',{shopsTable})` trả 150 owner points; `nghe_si` trả mark1…mark5, y=1.1, cell `nhahat_khan_phong`; `chup_anh` trả một điểm lobby; job khác `[]`. `hp3d:v2:station` là thông báo client, không phải bằng chứng trả lương:

```js
{place:'cho_sat_hall', station:'ban_hang_cho', slotId, lotId}
{place:'nha_hat_stage', station:'nghe_si', markId, showState, eventId}
{place:'nha_hat_lobby', station:'chup_anh'}
```

`eventId` chỉ có khi show/interval, còn lại null. `openPhone('shop4',{lotId,kind:'stall',from:'cho_sat_hall'})` cho thuê; quản lý `{lotId}`; xem hàng chỉ hiển thị. G23 không gọi API tiền, ledger, claim hay thanh toán.

Owner/customer points đã kiểm nằm trong cell, ngoài stall khác, BFS tới được từ cửa. Grid 0.25 m xét quầy/kệ/shell/hàng ghế/counters/đồ sân khấu và cao độ bậc; không bước xuyên mép sân khấu 1.1 m. 216 ghế được giữ nguyên D3; chọn ghế qua đầu hàng, không vượt người đang ngồi; đi sẽ đứng dậy. Có thêm 16 ghế food court và ghế băng lobby theo D3.

## Cửa — dẫn xuất và kiểm đặt trong thế giới

| Cửa | x | z | yaw (radian) | Ngoài mép polygon | Kiểm thế giới |
|---|---:|---:|---:|---:|---|
| Chợ Sắt | -1077.070879230 | 214.769372103 | -1.348198274 | 1.500000 m | dịch 0.000 m sau 1s; có prompt |
| Nhà hát (sảnh và sân khấu dùng chung) | 0.332153972 | 29.479963023 | 3.143892654 | 4.681349 m | dịch 0.000 m sau 1s; có prompt |

Chợ: chiếu điểm biển công cộng `LM.market + (85,0)` lên cạnh gần nhất của `LM_POLY.market`, đẩy 1.5 m về phía biển; quay vào polygon. Nhà hát: frame `LM_CENTROID.opera+(0.1,15.5)`, theta .0023; trục facade tại local z=`9.7+6*.38+2`, hướng -z. Không đặt toạ độ phố mới. Test tái tính độc lập, kiểm ≥1 m/≤8 m và `inPlayDisc && landOk`. Browser teleport thật, cùng instance `gamehooks.interactions(__hp.pState.pos)`, kiểm ≤.3 m: cả hai đạt; `shots/summary.json` có dữ liệu gốc.

## Dữ liệu sinh

Lệnh: `node tools/v2/gen_special_g23.mjs /work/attach/G23-in/D3/data`.

| Tệp | Byte |
|---|---:|
| `data_chosat.js` | 82,870 |
| `data_nhahat.js` | 35,635 |
| Tổng | 118,505 (≤160 KB) |

Giữ nguyên giá trị/số thứ tự D3; bỏ `points_`, giữ `pointsOut`; chỉ lấy part lists/seat groups tham chiếu và material dùng. Header và ba hash nguồn có trong mỗi file. Generator chỉ đọc thư mục argv và chỉ ghi hai data files; test chạy hai lần ở thư mục tạm, so byte với nhau và với bản commit.

```text
a6a329fcb94ba94c253245b5364117845793faefa5d83ac7ed62615a5929b15b  js/interior/special/data_chosat.js
46dc443fbeeeab7d92a7384e9f5ad01be217a9a1d0fe8e7b5362f9d882254787  js/interior/special/data_nhahat.js
```

Generator đã chạy lặp sau commit mã, hai tệp giữ nguyên byte/hash và không làm bẩn data. Cổng cuối chạy lại hai lần sau commit báo cáo, kiểm `git status --porcelain` rỗng (`regen_clean_final.txt`).

## Ngân sách cảnh

Cách đếm như `tests/net/interior_scene.test.mjs`: traverseVisible, geometry triangles × instance count. Worst market = cả 25 sạp held/open L3, hàng hoá, player + dự phòng 25 NPC ba hộp (900 tris/1 call) dù stall có chủ không hiện NPC. Hall ở show, đủ 216 ghế và props; lobby đủ props. Mỗi lần chỉ có một nhóm cell; instancing theo primitive × material; T0/1 goods ≤6 hộp; cylinder 6/8/10/12; PointLight 0/0/2/4, không shadow. Test dispose hai lần, tài nguyên hiện hành đều được giải phóng.

| TIER | Khu | Worst calls / tris | Trần calls / tris | Tĩnh calls / tris | % tĩnh (calls / tris) | ≤75% |
|---|---|---:|---:|---:|---:|---|
| T0 | chosat_1A | 16 / 10081 | 45 / 16000 | 12 / 8438 | 26.7% / 52.7% | PASS |
| T0 | chosat_1B | 16 / 9613 | 45 / 16000 | 12 / 7970 | 26.7% / 49.8% | PASS |
| T0 | chosat_1C | 16 / 10043 | 45 / 16000 | 12 / 8400 | 26.7% / 52.5% | PASS |
| T0 | chosat_2A | 16 / 10057 | 45 / 16000 | 12 / 8414 | 26.7% / 52.6% | PASS |
| T0 | chosat_2B | 16 / 9613 | 45 / 16000 | 12 / 7970 | 26.7% / 49.8% | PASS |
| T0 | chosat_2C | 16 / 9611 | 45 / 16000 | 12 / 7968 | 26.7% / 49.8% | PASS |
| T0 | nhahat_sanh | 16 / 3149 | 45 / 16000 | 13 / 2406 | 28.9% / 15.0% | PASS |
| T0 | nhahat_khan_phong | 20 / 7443 | 45 / 16000 | 17 / 6700 | 37.8% / 41.9% | PASS |
| T1 | chosat_1A | 16 / 10089 | 60 / 26000 | 12 / 8446 | 20.0% / 32.5% | PASS |
| T1 | chosat_1B | 16 / 9621 | 60 / 26000 | 12 / 7978 | 20.0% / 30.7% | PASS |
| T1 | chosat_1C | 16 / 10051 | 60 / 26000 | 12 / 8408 | 20.0% / 32.3% | PASS |
| T1 | chosat_2A | 16 / 10065 | 60 / 26000 | 12 / 8422 | 20.0% / 32.4% | PASS |
| T1 | chosat_2B | 16 / 9621 | 60 / 26000 | 12 / 7978 | 20.0% / 30.7% | PASS |
| T1 | chosat_2C | 16 / 9619 | 60 / 26000 | 12 / 7976 | 20.0% / 30.7% | PASS |
| T1 | nhahat_sanh | 16 / 3485 | 60 / 28000 | 13 / 2742 | 21.7% / 9.8% | PASS |
| T1 | nhahat_khan_phong | 20 / 7691 | 60 / 28000 | 17 / 6948 | 28.3% / 24.8% | PASS |
| T2 | chosat_1A | 17 / 15201 | 80 / 45000 | 13 / 13558 | 16.2% / 30.1% | PASS |
| T2 | chosat_1B | 17 / 13637 | 80 / 45000 | 13 / 11994 | 16.2% / 26.7% | PASS |
| T2 | chosat_1C | 17 / 10463 | 80 / 45000 | 13 / 8820 | 16.2% / 19.6% | PASS |
| T2 | chosat_2A | 19 / 30577 | 80 / 45000 | 15 / 28934 | 18.8% / 64.3% | PASS |
| T2 | chosat_2B | 17 / 12525 | 80 / 45000 | 13 / 10882 | 16.2% / 24.2% | PASS |
| T2 | chosat_2C | 17 / 17123 | 80 / 45000 | 13 / 15480 | 16.2% / 34.4% | PASS |
| T2 | nhahat_sanh | 16 / 3845 | 80 / 50000 | 13 / 3102 | 16.2% / 6.2% | PASS |
| T2 | nhahat_khan_phong | 20 / 10531 | 80 / 50000 | 17 / 9788 | 21.2% / 19.6% | PASS |
| T3 | chosat_1A | 17 / 15809 | 100 / 70000 | 13 / 14166 | 13.0% / 20.2% | PASS |
| T3 | chosat_1B | 17 / 13853 | 100 / 70000 | 13 / 12210 | 13.0% / 17.4% | PASS |
| T3 | chosat_1C | 17 / 10671 | 100 / 70000 | 13 / 9028 | 13.0% / 12.9% | PASS |
| T3 | chosat_2A | 19 / 34985 | 100 / 70000 | 15 / 33342 | 15.0% / 47.6% | PASS |
| T3 | chosat_2B | 17 / 12845 | 100 / 70000 | 13 / 11202 | 13.0% / 16.0% | PASS |
| T3 | chosat_2C | 17 / 18219 | 100 / 70000 | 13 / 16576 | 13.0% / 23.7% | PASS |
| T3 | nhahat_sanh | 16 / 4181 | 100 / 80000 | 13 / 3438 | 13.0% / 4.3% | PASS |
| T3 | nhahat_khan_phong | 20 / 13371 | 100 / 80000 | 17 / 12628 | 17.0% / 15.8% | PASS |

32/32 dưới trần và mục tiêu 75%. Số trên là đếm hình học Node, không phải GPU perf. Renderer browser có thêm vòng tương tác và culling nên không nhất thiết trùng bảng worst-case. Phân loại tĩnh market còn tính các fixtures/goods L3, trừ thân NPC.

## Lịch Nhà hát và giờ chợ

`marketHoursState`: 04–06 early (bóng sớm), 06–22 open, 22–04 closed (một tube trong ba, NPC stall hiện đóng). FNV-1a 32-bit trên char codes của slot ID, `%10<6`: 89/150 =59.3% có NPC mặc định; held stall luôn loại NPC.

`showStateAt(eventsTable, integerNowMs, seed)` dùng G0 `zoneEventsForDay`/`activeEvents`, chỉ K1 `dem_nhac`, xét hôm trước/hôm nay/hôm sau. Show trong [start,end); preshow trong 10 phút game trước start; show ≥2h có interval 10 phút bắt đầu tại trung điểm; show/interval thắng preshow chồng nhau; ngoài ra idle. Seed tạm `v2-street-events`. Controller floor clock, cập nhật mỗi game minute (7175s/1440); cùng table/seed/clock cho mọi nơi dùng luật.

Ví dụ seed mặc định, game day 6 có show04–06: preshow03:50–04, show04–05, interval05–05:10, show05:10–06. Game day1 show10–11 không có interval. Test chạy30ngày×2seed, kiểm lưới 5 phút và biên nguyên ms, xác định event khác không thành show. Rèm đi2.5s; house/stage theo đúng `showStates`; batten đổi giữa bốn token, tối đa1lần/8s (test120s), không nháy. Không có bảng events thì lazy fetch cùng origin đúng một lần, lỗi→idle, không toast. Lịch diễn liệt kê hôm nay/ngày mai, không bán vé.

## G23 proposals

- FNV-1a cho NPC; tốc độ đi1.6m/s; grid.25m/radius.3m; chia bước di chuyển tối đa.08m.
- Interval10phút game tại giữa show≥2h; seed tạm `v2-street-events`; tick mỗi game minute.
- Chọn ghế từ đầu hàng cách.75m, sai lệch dọc hàng≤.45m; điểm tiếp cận ghế băng.8m, kiểm BFS.
- `Lịch diễn` thay `Mua vé`: không có giá vé trong bảng v2; không tạo số tiền.
- Theo mục tiêu75%, NPC dùng ba hộp instanced; camera cắt mái/mặt trước/phải để thấy bên trong, kerb gần camera opacity25%.
- Nạp bảng shops bằng native JSON module ở lần vào đầu, dùng đúng150 ID G8; không có plain READ thì không tự tạo polling15s hay lén gọi API settle.
- QA methods `snapshot/setCell/setPosition/actions/act/step`, override show; cache tag module `d3=20261105-g23-r2` phục vụ đối chiếu cùng phiên.
- Tham số trình bày G23: dùng lại FOV43° của D3 camera.fixed cho camera follow, near.1/far120; ACES exposure.92; actor mặc áo xanh cảng. PointLight1.2/range7/decay2 là số D3 `lights.points.rule`; house/stage multipliers, vị trí và token màu giữ nguyên dữ liệu.

## Owner to confirm

D3 §12 #1: NPC ở sạp trống mặc định bật; đổi bằng `npcFill:false`. D3 §12 #4: 216 ghế tầng trệt, balcony chỉ decor; đổi bằng `seating:false`. Quầy `Lịch diễn` không bán vé chờ owner xác nhận. Những lựa chọn này không thay ID, giá thuê, quyền holder hay lương.

## Tests — base đỏ trước, G23 xanh sau

Bốn test mới (phiên bản cuối) đã chạy với bản copy test trong worktree base; sau đó xoá các bản copy, `/work/base` sạch. Lệnh tương ứng `node --test tests/v2/g23_<name>.test.mjs`. Dòng lỗi gốc:

```text
g23_gen.test.mjs:
Error: Cannot find module '/work/base/tools/v2/gen_special_g23.mjs'
✖ G23 generator exists even without the external D3 attachment (14.038029ms)
✖ D3 generation is deterministic, pinned, compact and matches committed files (100.959507ms)
✖ failing tests:
g23_places.test.mjs:
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/interior/special/places.js' imported from /work/base/tests/v2/g23_places.test.mjs
✖ tests/v2/g23_places.test.mjs (118.023439ms)
✖ failing tests:
g23_scene.test.mjs:
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/interior/special/chosat.js' imported from /work/base/tests/v2/g23_scene.test.mjs
✖ tests/v2/g23_scene.test.mjs (222.13938ms)
✖ failing tests:
g23_client.test.mjs:
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/interior/special/index.js' imported from /work/base/tests/v2/g23_client.test.mjs
✖ tests/v2/g23_client.test.mjs (224.578682ms)
✖ failing tests:
```

Trên nhánh G23:

```text
node --test tests/v2/g23_*.test.mjs tests/v2/content_tables.test.mjs
ℹ tests 21
ℹ pass 21
ℹ fail 0
ℹ skipped 0
ℹ todo 0

node --import ./tests/net/register.mjs --test tests/v2/g23_*.test.mjs
ℹ tests 19
ℹ pass 19
ℹ fail 0
ℹ skipped 0
ℹ todo 0
```

`g23_final.txt`, `g23_preload_final.txt`, mã thoát0. Test G0 `content_tables` không sửa. Các test scene/client tự nạp register trước dynamic import Three nên plain command chạy được. Kiểm vòng đời vật liệu sau rà soát cuối9/9 lưu riêng `material_lifecycle_final.txt`; giữ vật liệu bóng giả vốn có để giải phóng chính instance đó. Không đổi hình học/ảnh. Test lịch có thêm biên nguyên ms: show00h ngày23, end24h ngày43 và fixture hai show10–12/12–14, preshow không che show đang chạy.

## Suite toàn bộ và đối chứng base

Các lệnh nghiệm thu nguyên văn:

```sh
node --test tests/v2/*.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs > /work/evidence/g23/tests_final.txt
```

Lượt cuối trên cây G23: root `2168 tests / 2056 pass / 9 fail / 102 skipped / 1 TODO`; v2 `837 tests / 808 pass / 22 fail / 7 skipped`; mọi lỗi mới là `0`. Mỗi failure được chạy lại từng tệp trên `/work/base` với cùng loader/options (`root_final_base_comparison.json`, `v2_final_base_comparison.json`, `base_root_*`, `base_v2_*`). Root có 9/9 lỗi kế thừa và v2 có đúng 21 tệp lỗi trên base. `suite_summary_final.json` ghi cả hai tổng và server không bị ảnh hưởng.

```text
$ node --test tests/v2/*.test.mjs
ℹ tests 837
ℹ pass 808
ℹ fail 22
ℹ skipped 7
ℹ todo 0
exit 1

$ node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs > /work/evidence/g23/tests_final.txt
ℹ tests 2168
ℹ pass 2056
ℹ fail 9
ℹ skipped 102
ℹ todo 1
exit 1

$ python3 /work/evidence/g23/compare_final_suites.py
newFailures: 0
root: 9/9 inherited, same assertion payload
v2: 21/21 failing files also fail on base
```


### Các lỗi root đã đối chứng từng tệp

| Tệp | Assertion lỗi trên nhánh và base | Đối chứng |
|---|---|---|
| `tests/a9_trees.test.mjs` | J5 corridor sites, all placement records and total TIER 1 triangles retain the base contract | FAIL trên base |
| `tests/d5_brand.test.mjs` | all shipped VI/EN keys and text are complete and intact | FAIL trên base |
| `tests/e10_hermetic_census.test.mjs` | E10 every pinned Git, host or box input declares its environment contract | FAIL trên base |
| `tests/e15_vehicle_lamps.test.mjs` | E15 allowed shader statements are pinned; interfaces and texture reads equal base | FAIL trên base |
| `tests/e3b_buildings.test.mjs` | E3b A: toàn bộ hero keep có số phận, không còn mất không giải thích | FAIL trên base |
| `tests/gfx_capture_gate.test.mjs` | X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures | FAIL trên base |
| `tests/gfx_patch_audit.test.mjs` | X0a all static shader targets exist | FAIL trên base |
| `tests/j11_phone_fit.test.mjs` | every J11 CSS rule excludes the desktop HUD | FAIL trên base |
| `tests/j12b_spots.test.mjs` | two generator runs produce byte-identical checked-in outputs | FAIL trên base |

Chín failure ổn định đã so exception/đoạn assertion diff sau chuẩn hoá đường dẫn/thời gian: 9/9 giống base (`root_assertion_payload_comparison.json`). Riêng E10 đã so cả danh sách input sau sửa: đúng bốn dòng base, không thêm G23. A16a là TODO (không tính trong 9fail); bộ so tên bỏ TODO và `gfx_street_data` chỉ là dòng stack. `root_pre_final_name_comparison.json` và payload logs giữ đối chiếu trước lượt khóa cuối.

### Các lỗi v2 đã đối chứng từng tệp

| Tệp | Lỗi trên base (cùng plain node command) |
|---|---|
| `tests/v2/g16a_catalog.test.mjs` | ERR_MODULE_NOT_FOUND: bare package three dưới plain node (cùng lỗi trên base). |
| `tests/v2/g16b_content.test.mjs` | ERR_MODULE_NOT_FOUND: bare package three dưới plain node (cùng lỗi trên base). |
| `tests/v2/g1_clock.test.mjs` | ERR_MODULE_NOT_FOUND: bare package three từ js/daynight.js dưới plain node (cùng lỗi trên base). |
| `tests/v2/g3a_props.test.mjs` | ERR_MODULE_NOT_FOUND: bare package three dưới plain node (cùng lỗi trên base). |
| `tests/v2/g3b_mount.test.mjs` | ERR_MODULE_NOT_FOUND: bare package three dưới plain node (cùng lỗi trên base). |
| `tests/v2/g3b_props.test.mjs` | ERR_MODULE_NOT_FOUND: bare package three dưới plain node (cùng lỗi trên base). |
| `tests/v2/g3c_layout.test.mjs` | G3c stage rectangles portrait: gauges/bracket/predictor/controls overlap. |
| `tests/v2/g3d_mount.test.mjs` | ERR_MODULE_NOT_FOUND: bare package three dưới plain node (cùng lỗi trên base). |
| `tests/v2/g3e_mount.test.mjs` | ERR_MODULE_NOT_FOUND: bare package three dưới plain node (cùng lỗi trên base). |
| `tests/v2/g4b_geometry.test.mjs` | ERR_MODULE_NOT_FOUND: bare package three dưới plain node (cùng lỗi trên base). |
| `tests/v2/g4b_hud.test.mjs` | ERR_MODULE_NOT_FOUND: bare package three dưới plain node (cùng lỗi trên base). |
| `tests/v2/g4b_isolation.test.mjs` | ERR_MODULE_NOT_FOUND: bare package three dưới plain node (cùng lỗi trên base). |
| `tests/v2/g5a_frame.test.mjs` | ERR_MODULE_NOT_FOUND: bare package three dưới plain node (cùng lỗi trên base). |
| `tests/v2/g5b_geometry.test.mjs` | ERR_MODULE_NOT_FOUND: bare package three dưới plain node (cùng lỗi trên base). |
| `tests/v2/g5b_integration.test.mjs` | ERR_MODULE_NOT_FOUND: bare package three dưới plain node (cùng lỗi trên base). |
| `tests/v2/g5b_trailer.test.mjs` | ERR_MODULE_NOT_FOUND: bare package three dưới plain node (cùng lỗi trên base). |
| `tests/v2/g5c_ride.test.mjs` | ERR_MODULE_NOT_FOUND: bare package three dưới plain node (cùng lỗi trên base). |
| `tests/v2/g5f_geometry.test.mjs` | ERR_MODULE_NOT_FOUND: bare package three dưới plain node (cùng lỗi trên base). |
| `tests/v2/g5f_isolation.test.mjs` | ERR_MODULE_NOT_FOUND: bare package three dưới plain node (cùng lỗi trên base). |
| `tests/v2/g5f_resources.test.mjs` | ERR_MODULE_NOT_FOUND: bare package three dưới plain node (cùng lỗi trên base). |
| `tests/v2/migration_220.test.mjs` | Hai assertion danh sách bảng migration (public/game); các bảng G2/G8/G11/G16 đã merge làm pin cũ lệch. |

22fail trong21tệp (migration có2assertion). `v2_final_base_comparison.json` lưu danh sách; raw base logs có nguyên exception/payload. Không quy lỗi missing-package hay mismatch pin thành PASS, và không sửa các tệp owner khác.

Một lượt root chạy đồng thời với v2 trước đó có outlier ngưỡng bộ nhớ ở `tests/j13b_allocation.test.mjs`: `frame heap growth 249640` (>65536), lưu nguyên `tests_allocation_outlier.txt` (2055pass/10fail). Kiểm soát riêng của tệp này đạt 2/2 trên base và nhánh, rồi 10 lượt cân bằng mỗi cây đều 2/2 (`allocation_control/summary.json`, 20 raw logs). Không đổi mã chess/test/fixtures/loader; lượt root cuối chạy đơn độc không còn failure này và kết quả chính là `tests_final.txt`.

server suite: not affected (no server/ change)

```text
$ git diff --name-only noibo -- server
(no output)
```

Không chạy server suite vì không đổi server. Không sửa test cũ để che lỗi. `a16a_facade` có TODO kế thừa: đối chứng với dependencies đã cung cấp đạt6/không lỗi/1TODO (`base_root_a16a_facade_with_deps.txt`); lượt ban đầu thiếu sharp vẫn được giữ để truy vết. `gfx_street_data` chỉ xuất hiện trong stack, không phải failure, đối chứng3/3pass. Rà payload E10 từng dòng đã phát hiện test G23 gen chưa khai báo env_gate; đã sửa trong tệp mới để dùng helper có sẵn. `e10_final.txt` sau sửa chỉ còn đúng bốn input thiếu gate của base, không còn dòng G23. Các log trước sửa được giữ để truy vết.

## Brand, water và host

```text
$ node tools/ci_brand_grep.mjs
js/gfx/profile.js:4: iPhone
brand-grep: 1 hits, 77 allowed, 0 stale; common words: shell, sharp, seven, canon, bamboo, citizen, apple, cola
[thêm 68 dòng encoded literal từ dữ liệu base; nguyên văn trong brand_final.txt/brand_base.txt]
exit 1, byte-identical output on noibo

G23 runtime scan: 0 hits / 8 files

$ node tools/waterbfs.mjs
Cửa sông Cấm: TỚI ĐƯỢC ✓
Bến Nghiêng Đồ Sơn: TỚI ĐƯỢC ✓
Hòn Dấu: TỚI ĐƯỢC ✓
Bến Cát Bà: TỚI ĐƯỢC ✓
Vịnh Lan Hạ: TỚI ĐƯỢC ✓
đã ghi water_debug.png 1373 x 790
exit 0
```

Một hit có sẵn ở `js/gfx/profile.js:4` và các diagnostic encoded literal đều giống base, ngoài allowlist; giữ nguyên scanner/token D3, không né chuỗi để làm xanh. Bằng chứng `brand_base.txt`, `brand_final.txt`, `brand_g23.txt`; water đã kiểm5/5. Tệp ảnh debug của tool không đưa vào patch.

diag.mjs: run on host by Claude after merge

## Flag-off, allowlist và diff places

```text
$ git grep -n "interior/special" noibo -- js server tools
(no output)
$ git grep -n "interior/special" HEAD -- js server tools
HEAD:tools/qa/g23/special_shots.mjs:45:    const hp=window.__hp;window.__g23?.dispose();const mod=await import('/js/interior/special/index.js?g23qa=final6');
HEAD:tools/v2/gen_special_g23.mjs:36:  const dir = path.resolve('js/interior/special');
```

Chỉ hai tham chiếu trong script mới của G23. Không tệp mã cũ nào import G23; flag-off giữ byte mã sống. Tệp existing khác ngoài `places.json` và phần append KNOWLEDGE không thay đổi.

Diff đầy đủ `git diff --name-status noibo` (18 đường dẫn; `allowlist_final.txt` kiểm status/path và byte dữ liệu cũ):

```text
M	KNOWLEDGE.md
M	content/v2/places.json
A	css/v2/special.css
A	docs/G23_REPORT.md
A	js/interior/special/chosat.js
A	js/interior/special/data_chosat.js
A	js/interior/special/data_nhahat.js
A	js/interior/special/index.js
A	js/interior/special/kit.js
A	js/interior/special/layout.js
A	js/interior/special/nhahat.js
A	js/interior/special/places.js
A	tests/v2/g23_client.test.mjs
A	tests/v2/g23_gen.test.mjs
A	tests/v2/g23_places.test.mjs
A	tests/v2/g23_scene.test.mjs
A	tools/qa/g23/special_shots.mjs
A	tools/v2/gen_special_g23.mjs
```

Diff duy nhất của dữ liệu chung:

```diff
diff --git a/content/v2/places.json b/content/v2/places.json
index 08ecdc8..3f9e02a 100644
--- a/content/v2/places.json
+++ b/content/v2/places.json
@@ -90,6 +90,9 @@
       "stallTarget": 150,
       "approximate": true,
       "pos": null,
+      "module": "chosat",
+      "zone": "K3",
+      "cell": "chosat_1A",
       "owner": "G23"
     },
     {
@@ -99,6 +102,9 @@
         "en": "Theatre lobby"
       },
       "pos": null,
+      "module": "nhahat",
+      "zone": "K1",
+      "cell": "nhahat_sanh",
       "owner": "G23"
     },
     {
@@ -108,6 +114,9 @@
         "en": "Theatre stage"
       },
       "pos": null,
+      "module": "nhahat",
+      "zone": "K1",
+      "cell": "nhahat_khan_phong",
       "owner": "G23"
     }
   ],
```

Không đổi `pos:null`, owner/name/approximate/stallTarget; interiors/cartHotspots vẫn[]; đúng9khóa thêm.

## Provides

```text
PASS js/interior/special/index.js :: installSpecialPlaces
PASS js/interior/special/index.js :: hp3d:v2:station
PASS js/interior/special/places.js :: specialPlaceById
PASS js/interior/special/places.js :: specialPlaces
PASS js/interior/special/places.js :: showStateAt
PASS js/interior/special/layout.js :: stallSlots
PASS js/interior/special/layout.js :: stallLotMap
PASS js/interior/special/layout.js :: stationPoints
PASS js/interior/special/layout.js :: stallVisualState
PASS js/interior/special/layout.js :: nearestFreeSeat
PASS js/interior/special/chosat.js :: createChosatScene
PASS js/interior/special/nhahat.js :: createNhahatScene
PASS content/v2/places.json :: chosat
Provides: 13/13 PASS
```

## Một phiên ảnh thật trong hộp

`node tools/qa/g23/special_shots.mjs` dùng playwright-core có sẵn, Chromium156, flags/serve/ready wait của `/opt/box/game-shot.mjs`; một boot solo, viewport640×360, `?quality=lite&v2=1&qa=1&qaTier=1`. Các lần sửa QA nối CDP cùng browser, không boot lại; script có `--resume --from-interiors`. Hoàn tất origin picker/story/menu trước chụp, chờ tín hiệu render cell thật; ảnh sớm vướng origin picker đã được thay bằng bộ cuối. Không suy ra FPS/thời gian GPU từ CPU Chromium.

¹ Mọi ảnh: `__hp.tier=1`, `__hp.gpu=ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`. Mỗi hàng sau có cả metadata tier/gpu trong `shots/summary.json` và `log.json`.

| PNG | TIER | GPU | Calls / triangles | Quan sát |
|---|---:|---|---:|---|
| 01_street_chosat.png | 1 | SwiftShader¹ | 835 / 1992011 | Cửa chợ; lời nhắc hiện đúng sau teleport. |
| 02_street_nhahat.png | 1 | SwiftShader¹ | 354 / 1247512 | Bậc trước Nhà hát; lời nhắc hiện đúng. |
| 03_chosat_1A_npc.png | 1 | SwiftShader¹ | 17 / 8587 | Giàn thép xanh, mái bạt, hàng hoá, NPC đứng sau quầy. |
| 04_chosat_1C_foodcourt.png | 1 | SwiftShader¹ | 17 / 8647 | Bàn ăn và ghế băng ở 1C; vùng tương tác giữ lối đi. |
| 05_chosat_2B.png | 1 | SwiftShader¹ | 17 / 8399 | Khu vải/quần áo trên tầng 2, biển khu tiếng Việt. |
| 06_chosat_open_held.png | 1 | SwiftShader¹ | 15 / 8507 | Sạp 1A-01 mang tên giả Anh Nam, trạng thái open; không có NPC thay chủ. |
| 07_street_after_chosat.png | 1 | SwiftShader¹ | 858 / 2007814 | Rời bằng fade, trở lại đúng cửa chợ. |
| 08_nhahat_lobby.png | 1 | SwiftShader¹ | 18 / 3581 | Ba cửa đỏ, sàn caro, thảm, cầu thang, quầy vé, áp phích chung. |
| 09_nhahat_hall_idle.png | 1 | SwiftShader¹ | 20 / 7741 | Rèm đóng; khán phòng và dãy ghế đọc được. |
| 10_nhahat_hall_show.png | 1 | SwiftShader¹ | 20 / 7741 | Rèm mở, nền cảng tự vẽ; đèn nhà giảm, sân khấu sáng. |
| 11_nhahat_hall_seated.png | 1 | SwiftShader¹ | 20 / 7775 | Nhân vật ngồi đúng hàng ghế; nút Đứng dậy. |
| 12_nhahat_hall_portrait.png | 1 | SwiftShader¹ | 18 / 7753 | 390×844, camera xa 22 m và bảng điều khiển ở chân màn hình. |

12 PNG, bằng chứng `/work/evidence/g23/shots/`; xem ảnh: dấu tiếng Việt ở bảng điều khiển/biển lớn nguyên vẹn, không emoji, poster nghệ thuật chung, không tên show/nhãn hàng thật. Biển số/tên sạp nhỏ ở640px; chuỗi atlas và lọc tên được kiểm thêm bằng scene test/metadata. UI PC thấp có vùng cuộn cho hàng hành động, không tràn khung; portrait đổi vị trí panel, phím chạm48px. Sạp thể hiện kit tiết kiệm T1; show tối hơn idle đúng D3, rèm/nền cảng phân biệt được. Camera portrait nhìn phần cánh sân khấu và dãy ghế, không phải toàn bộ khán phòng. 0 pageerrors và0 consoleErrors mới. Ngoại cảnh tính cả thế giới nên không so ngân sách visible-cell; mọi ảnh nội cảnh dưới trầnT1. Ảnh sát cửa chợ01/07 có mảng xám lớn che phần ngoại cảnh và ảnh Nhà hát02 nhìn ra quảng trường: xác nhận vật lý/prompt, không chứng nhận vẻ đẹp facade. G23 không sửa hình học ngoài trời; host kiểm camera/facade khi nối I1.

## Ma trận các cổng nghiệm thu cuối

| Acceptance | Kết quả | Bằng chứng |
|---|---|---|
| 1. G23 plain/preload + content_tables nguyên bản | PASS: 21/21 và19/19 | g23_final.txt, g23_preload_final.txt; bốn test cuối đỏ trên base |
| 1. Toàn bộ v2 plain node | FAIL kế thừa:808pass/22fail/7skip | v2_final.txt,21tệp đối chứng base |
| 2. Client root suite cuối | FAIL kế thừa:2056pass/9fail/102skip/1TODO | tests_final.txt, root_final_base_comparison.json; 9/9 lỗi giống base |
| 2. Server không đổi | PASS | server_diff.txt rỗng |
| 3. Flag-off không có import mã cũ | PASS | flag_off_base.txt/flag_off_final.txt |
| 4/4b. Allowlist + chỉ9khóa metadata places | PASS | allowlist_final.txt, name_status.txt, places_diff.txt |
| 5. Sinh hai lần/hash/tree sạch | PASS | data_hash.txt, regen_clean_checkpoint.txt, regen_clean_final.txt |
| 6. Brand CLI | FAIL giống base,0hit G23 | brand_base.txt/brand_final.txt byte giống nhau, brand_g23.txt |
| 6. Water BFS | PASS5/5 | waterbfs_final.txt |
| 6. diag | HOST | Claude chạy sau merge |
| 7. Provides + ảnh | PASS13/13 +12PNG,0lỗi JS mới | provides.txt, shots/summary.json |

## Wiring for G8/I1

- Boot: gọi `installSpecialPlaces(gameCtx)` chỉ sau guard v2. Thêm modules/CSS/tables vào Pages manifest nếu REL2 yêu cầu (đặc biệt native JSON shops và events lazy fetch); game boot/controller mới hiện được QA cài qua import riêng.
- Server: cung cấp `v2SpecialPlaces.resolve(q,location)` bằng `specialPlaceById` và adapter contract interiors của G8; dùng cùng luật layout, không đưa scene/Three vào server.
- G8: thêm xử lý `openPhone` params `lotId/kind/from` để chọn đúng sạp; nối pure/public occupancy feed cho holder/name/open/tempClosed/level. Không dùng `state()` có settle làm read-only feed.
- Khi cung cấp geometry, không tạo cửa phố riêng `shop4:<lotId>` cho150 stall trong hall; thêm hai cửa special vào vùng tránh cửa cho xe hàng.
- G15: thay placeholder seed bằng seed/bảng/clock chung và schedule persistence/broadcast; G23 không tự giữ lịch authority.
- G6/G2: nhận `hp3d:v2:station`, xác thực holder/venue/mark và mở job runner; thông báo client không trả thưởng. Feed seats người khác nếu cần multiplayer occupancy.
- Owner xác nhận NPC/216 ghế/quầy lịch; host chạy diag/realGPU khi tích hợp.

Báo cáo đã chốt sau lượt root đơn độc và đối chiếu base. G23 riêng đạt đầy đủ, nhưng acceptance toàn bộ vẫn bị chặn bởi các failure kế thừa ở v2/root và brand gate; không sửa tệp owner để che lỗi nền.

STATUS: NO-GO: inherited base failures in v2/client/brand gates
