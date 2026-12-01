G3_PORT_WIRE_V1

# G3f — ca tàu, planner thanh toán và adapter xe

Bản giao việc 06/11/2026; dispatch `6b19aa8` (`g3-base`). REQUIRES 33/33 đạt;
SHA256SUMS gói G3f-in đạt. Đây là module chưa nối boot. G3g sở hữu transaction,
xác thực, migration 238; G3h sở hữu solo/lobby/index; I1 sở hữu wiring; H1 sở hữu GPU.

**G3fFU (06/11/2026), baseline hộp `0ca7b99`:** đã bổ sung adapter chốt UNLOAD
trong G3f, chạy log nguyên bản qua replay G3b thật và harness G0; bài ghép bốn người
kết thúc `done`, đủ bốn vai valid. Điểm ra hiệu lấy chuyển động thực `[t−1500,t]`,
đã kiểm 1,25 / 1,025 / 0,8 (mức trung bình nằm trong 1,0 ±0,03). Camera truck/bay
đã fit theo aspect stage và chụp lại 1280×720; portrait giữ góc cao cũ.

Các số liệu G3f đầu tiên bên dưới là lịch sử, không phải kết quả chạy lại G3fFU.
Bằng chứng mới ở `/work/evidence/g3ffu/`; hợp đồng adapter/chấm điểm cụ thể và
kết quả follow-up nằm ngay sau danh sách symbol. Không sửa G3b, G0, G3c, Activities,
Board host API v1, timestamp của input hoặc milestone vật lý.

## Các promise downstream, mỗi dòng một symbol/table

- `makeShipShift(seed,ctx)` → private immutable state hoặc `{ok:false,code}`.
- `applyShipShiftAction(state,command,ctx)` → `{state,events,replay:boolean}` hoặc `{ok:false,code}`.
- `scoreShipShift({task,logsByRole,members})` → `{valid,quality,roles,flags}` frozen.
- `stepPortTruck(state,input,dtS,task,{stepTractorTrailer}?)` → frozen state hoặc `{ok:false,code}`; solver mặc định là G5b thật.
- `planShipSettlement({members,tables,modifiers?})` → planner chung với mapping bốn vai ca tàu.
- `planMixedSettlement({roleJobs,members,tables,modifiers?})` → generic planner G6g, không có tên vai ca tàu trong thuật toán chung.
- `mountShipShift(options)` → `{root,update,resize,dispose,submit,idle,snapshot}`; disabled không tạo gì.
- `publicShipState(privateState,accountId)` → public state bên dưới hoặc `{ok:false,code:'not_found'}`.
- `shipRolePlugin(role)` → private replay bridge cho harness G0; không đăng ký plugin/row `ca_tau`.
- `gradeShipSignal(track,{atMs,signal})` → `{correct,followed,expected,signaller,crane}`.
- `shipStevedoreReplayTask(roleTask)` → task G3b canonical dùng riêng cho chấm chốt trên nguồn; vai khác trả nguyên task. Không là task vật lý của cẩu.
- `SHIP_ROLE_JOBS` → `{lai_cau:'lai_cau',ra_hieu:'boc_xep',chang_buoc:'boc_xep',xe_tai:'xe_tai'}`.
- `SHIP_ROLES` → frozen array bốn key của mapping trên.
- `replayPortTruck(events,task,{fps?})` → `{valid,quality,flags,milestones,state}`; chỉ fps 20/30/60.
- `createPortTruckReplay(task)` → fixedStep G3a, input áp dụng vào tick chứa timestamp.
- `createPortTruckState(task)` → initial G5b pose + input/progress.
- `applyPortTruckEvent(state,event,task)` → intent reducer của park/depart/left/finish.
- `createShipTruck({profile})` → geometry G5b + `{root,update,stats,dispose}`; không tạo box ISO.
- `mountPortTruck(options)` → chỉ input/replay vai local trên frame được cấp.
- `createTruckProps({profile,bays,materialFactory?,design?})` → chỉ batch vạch ô/làn.
- `mixed tables` → không tạo trong G3f; G3g giữ `v2_jobs4_mixed_*`, mọi query phải lọc kind.

## G3fFU: hợp đồng UNLOAD và ra hiệu cho G3g/G3h

Task `chang_buoc` public giữ nguyên `craneTrack.track`, hai mốc vật lý `pickup`/`placed`
và `basis.craneTrack` gốc. G3f chỉ thêm `unloadPins:{version:1,support:'source'}`;
`corners`, `cues`, `minimumS` lấy từ reference chấm chốt trên nguồn. Cue cho container
đầu = cuối đoạn spreader đứng yên đầu tiên trước pickup, container sau = cuối đoạn
đứng yên đầu tiên sau lần đặt trước. Đây là cue sẵn sàng nguồn, được authority sinh
từ seed; không lấy cue/timestamp từ client.

`shipStevedoreReplayTask` tái tạo task G3b native bằng basis, tái tạo toàn projection
UNLOAD rồi so khớp toàn bộ task (kể cả metadata/cue/corners) để chống substitution.
Sau đó nó sinh một **reference chấm thao tác riêng**, dùng cùng track vị trí và các
mốc setup nguồn tại hai đầu đoạn đứng yên. G3b dùng tên trường `pickup`/`placed` cố
định cho precondition generic của reference này; chúng không được ghi vào
`task.craneTrack`, `actions`, public `milestones` hoặc đối chiếu cẩu. Đó là thao tác
container đã tựa trên **nguồn**, trước khi cẩu nhấc đi, không phải giả rằng cẩu đã đặt
container lên chassis. Mọi mốc vật lý và atMs được giữ nguyên. Không dịch, sort hoặc
sửa `reactionMs` của log khi chấm.

Luồng chuẩn: `scoreLog`/G0 → `shipRolePlugin('chang_buoc')` →
`scoreStevedoreRole(events,shipStevedoreReplayTask(roleTask))` của G3b thật. G3b vẫn
kiểm canonical task, reaction, bốn ID, thứ tự chốt, check/cancel/retry và completion.
G3f kiểm thêm chuỗi vật lý `truck_parked → corner1…4/lash_released → crane_locked →
crane_lifted → crane_placed → truck_left`, so milestone replay với action ±500ms,
đúng account/vai, AFK và presence. Reference không bao giờ được dùng làm bằng chứng
đặt hàng hay khóa cẩu. G3g/G3h phải gọi plugin/scorer G3f hoặc cùng helper khi gọi
G3b trực tiếp; gửi task UNLOAD thẳng vào G3b sẽ bị canonical guard từ chối.

Bài ghép dùng G3c replay cẩu và G5b replay xe thật, recorder thật cho cả bốn vai,
heartbeat từng người và bốn submit thật. Xe chờ placement thực; chốt cuối luôn trước
lock thực. G0 chấm từng log valid; reducer nhận round hoàn tất và trả `done` với bốn
`verifiedMinutes>0`. Missing operation, cue sớm, task giả và chốt sau lock bị từ chối.
Fixture cẩu/xe cũ được giữ nguyên; bài ghép có course mới, không sửa log đã thu.

Hợp đồng ra hiệu chốt theo APPROACH §3.6b:

- Với input tại `t`, nội suy vị trí replay cẩu tại `max(0,t−1500)` và `t`; chọn trục
  X/Y có độ dời lớn hơn (Y thắng chỉ khi lớn hơn X). Không có độ dời X/Y là `dung`;
  chuyển động Z không tạo hướng tay mới. Không dựa vào hướng cue seed để quyết định đúng.
- Đúng hướng quá khứ: signaller=1,25; sai hướng: signaller=0,8 và crane=null (không
  phạt cẩu vì tín hiệu sai). Nếu đúng, kiểm các đoạn track trong `[t,t+2000]`, gồm
  hai đầu: còn đi đúng hướng ít nhất một đoạn → crane=1,25; không làm theo → crane=0,8.
  Riêng `dung`, mọi điểm tương lai trong cửa sổ phải vẫn dừng theo X/Y.
- G3b vẫn replay log `ra_hieu` thật để kiểm control/ID/thứ tự/completion/reaction;
  grade cue dự báo G3b là diagnostic, không trộn vào grade quan sát G3f lần nữa.
  Chất lượng `ra_hieu` cuối = mean của các grade signaller; chất lượng `lai_cau` cuối
  = `(quality vật lý G3c + mean grade crane hữu hạn)/2`. Không có grade crane hữu hạn
  thì giữ quality G3c. Chỉ cập nhật vai đã valid; shared quality = mean các vai valid.
- Không có band good riêng trong D5 signal. Với sáu tín hiệu trọng số bằng nhau,
  6 đúng =1,25; 3 đúng/3 sai =1,025 (đạt1,0±0,03); 6 sai =0,8. Không lượng tử 1,025
  về1,0. Bài ghép cùng log cẩu thật chứng minh cả ba mức; trường hợp đúng nhưng cẩu
  đã dừng sau touchdown giữ signaller1,25 và giảm quality cẩu. Endpoint unit test
  giữ nguyên cửa sổ1500/2000ms inclusive. G3g phải dùng kết quả `scoreShipShift` cuối
  cho settlement, không dùng grade dự báo thô của plugin `boc_xep` thay thế.

## Reducer V1: authority inputs và private state

`seed`: integer hữu hạn hoặc string không rỗng theo `portRandom`. `ctx` lúc tạo:
`{tables,shiftId?,nowMs?,members,leaderId?,standardMinutes?,roundCount?,containersPerRound?,weather?,gameHour?,anchor?}`.
`tables` là kết quả G0 `loadTables` (ít nhất economy/jobs/ranks cho planner), không phải
mảng jobs tự chế. Mỗi thành viên tạo `{accountId,role,rank}` đã được host xác thực,
rank thuộc nghề của chính người đó; một account và một role duy nhất. Host đã kiểm
party/leader/eligibility trước khi gọi. `nowMs` là đồng hồ authoritative; mặc định 0
chỉ phục vụ host local được inject. `shiftId` do host cấp hoặc sinh từ seed.

Mặc định sáu round × hai container, duration là trung điểm giao các `shiftMinutes`
G0 của ba nghề (=6 phút/round, tổng36 phút). Có thể đổi `roundCount`; số container
hiện phải bằng `PORT_DESIGN.ownerDefaults.containersPerRound` vì G3b ghim giá trị đó.
Đổi default container count cần G3a/G3b phối hợp, không phải patch riêng G3f.
Cẩu cần `tho`; xe cần `tho_ca`; hai vai bốc xếp dùng own rank từ `hoc_viec`.

Private state, JSON-only, deeply frozen:

```js
{
  schemaVersion:1, kind:'ca_tau', shiftId, revision:0,
  status:'open', round:0, leaderId, createdAtMs,
  task:{schemaVersion:1,kind:'ca_tau',shiftId,roundCount,containersPerRound,totalContainers,
    rounds:[{schemaVersion:1,kind:'ca_tau_round',shiftId,round,durationMs,
      containers:[{id,size,from,to,bay:{x,z,heading,width},exitZ}],
      roleTasks:{lai_cau,ra_hieu,chang_buoc,xe_tai},npcScript,craneTrack,validation,afkLimitMs,basis}]},
  members:[{accountId,role,rank,npc:false,lastSeenMs,withdrawn:false,takenOver:false}],
  roundStartedAtMs:null,playUntilMs:null,deadlineMs:null,
  progress:[],actions:[],logsByRole:{},submitted:[],roundResults:[],receipts:[],
  lastAtByRole:{},signalCursor:0
}
```

Running `progress` có `{containerId,stage,corner,atMs}`. Stage là
`waiting → truck_parked → lash_released → crane_locked → crane_lifted → crane_placed → truck_left`.
Bốn action `corner` thứ tự1–4 tự tạo `lash_released`; không cho client tự gửi mốc này.
`actions` lưu nguyên milestone/signal intent được chấp nhận + `{accountId,npc}`;
NPC có accountId null, không bao giờ sinh human input log.
`roleTasks` dùng task G3b/G3c thật; G5b adapter chỉ thêm drive/steer/park/depart/left/finish.
`basis` là context được authority giữ để tái sinh/chống task substitution, không nhận từ client.

`command` là body wire thêm duy nhất field nội bộ `op`. Exact keys:

| op | Các key ngoài op |
|---|---|
| state | shiftId |
| join | shiftId,role,revision,reqId |
| leave/start/cancel | shiftId,revision,reqId |
| action | shiftId,round,revision,reqId,action |
| submit | shiftId,round,revision,reqId,events |
| finalize | shiftId |

Mỗi lần gọi inject `{accountId,nowMs,partyMember?,member?:{rank},authority?}`.
`nowMs` là thời gian authority không giảm; role action `atMs` tính từ round start.
`finalize` chỉ dùng nội bộ khi `authority===true`; không có route bổ sung.
Đọc state chỉ sau membership/access check. Join open cần `partyMember===true`, rank của
caller do host cấp; start/cancel leader-only, leave self-only. Create receipt thuộc
transaction host vì reducer chưa có state trước create.

Nested action exact keys cơ sở `{kind,role,containerId,atMs}`. kind hữu hạn:
`truck_parked,crane_locked,crane_lifted,crane_placed,truck_left`;
`corner` thêm duy nhất `corner` integer1–4; `signal` thêm duy nhất
`signal` trong năm tên D5 và `signalId` đúng id operation trong own task.
Role phải bằng role caller và role sở hữu kind. Container chỉ container hiện tại của
round. atMs là số hữu hạn không âm, tăng chặt theo role, không lùi so với dependency,
không vượt duration và không vượt authoritative elapsed+2000ms. Mốc cẩu/xe phải được
replay input log xác nhận trong ±500ms; claim mốc không tự chứng minh hoàn tất.

`events` dùng đúng G3a envelope `{atMs,reactionMs,kind,payload}`, các control/id từ
own task; tối đa2000,256B/event,262144B **toàn body**. Không sort trước kiểm tra.
Mỗi round thay mới log/counters/deadline. Receipt giữ qua round/terminal state:
key `(accountId,op,round-or-0,reqId)`, value canonical **toàn command kể cả revision**.
Match trước stale/terminal; cùng key khác body → idempotency_conflict. Replay trả public
state hiện tại + replay:true, không thêm action. Không lộ receipt/body ra public.

Lazily advance chạy trên mọi request hợp lệ, bao gồm read/retry/leave/start/action/submit.
Script seed/task + dependency timestamps quyết định NPC giống nhau ở hai instance.
Khoảng mất presence >60000ms chuyển NPC trước khi cập nhật presence của caller; poll không
đảo takeover, kể cả qua round tiếp theo của call. Poll không thêm input và không xóa idle gaps G0. Deadline là round start +
play duration +4 phút upload grace. Khi đủ duration, mọi container left và mọi human active
đã submit, hoặc khi deadline đến: chấm riêng round, thêm
`roundResults:[{round,finishedAtMs,result}]`, bắt đầu round kế tiếp hoặc done.
**Round result là evaluation, không phải chứng từ trả tiền:** G3g/G3h gọi planner bằng
account counters tin cậy và persist mỗi round cùng receipts trong transaction của mình.

Typed failures có `{ok:false,code}` và không thay state đầu vào. G3g chuyển ra
`{error:code}` với status theo PORT_WIRE; không trả snapshot trong error. Lỗi hành vi
cụ thể là reason nội bộ. Public HTTP mapping V1: `forbidden/ineligible_role/role_taken_over`
→403 `{error:"forbidden"}`; `not_found`→404; `stale_revision/idempotency_conflict`→409;
`payload_too_large`→413; mọi reason reducer còn lại→400 `{error:"bad_request"}`.
Host tự thêm401 khi thiếu auth và503 `{error:"service_unavailable"}` khi thiếu authority.
Không đưa reason nội bộ/snapshot vào lỗi HTTP.

## Public state và transport V1

Chỉ dùng `publicShipState` sau access check; không serialize private state:

```js
{
  schemaVersion:1,kind:'ca_tau',shiftId,revision,status,round,
  roundCount,totalContainers,containersPerRound,gameHour,
  containers:[{containerId,stage,corner,atMs}],
  members:[{role,accountId:null|publicAccountId,npc,withdrawn,submitted}],
  deadlines:{roundStartedAtMs,playUntilMs,deadlineMs},
  roundResults:[{round,quality,valid,finishedAtMs}],
  scene:null|{containers:[{id,size,from,to,bay,exitZ}],crane:{kind,pivotY},truck:{tractor,trailer}},
  milestones:[{kind,role,containerId,atMs,npc,corner?,signal?,signalId?}],
  qualityEstimate:1,task:null|callerOwnRoleTask
}
```

`scene` chỉ dữ liệu hình học công khai, không task/log người khác; NPC được vẽ bằng mốc,
không có physics authority thứ hai. Mỗi role seed trong own task chỉ là seed riêng của
bài thao tác; không lộ shift seed/basis/receipt/device hoặc task các role khác.
Terminal/withdrawn/takeover không trả own task để ngăn tiếp tục input. Public estimate
không là tiền hoặc quality được client khai. Shared final quality chỉ lấy mean valid real
roles; không eligible thì quality .8 hữu hạn, valid:false. NPC/invalid/AFK/withdrawn=0 reward.

Transport inject vào mount:
`{action(body),state({shiftId}),subscribe?(onResponse),submit(body),cancel(body)}`.
Methods async hoặc trả cùng envelope sync, success `{state,replay:boolean}`;
GET/subscription `{state}`. Error `{error:code}`, không throw required nhưng network
exception được giữ nguyên body+reqId để nút Thử lại gửi lại. Subscribe trả disposer.
Nếu không có subscribe, update loop chỉ cho một poll đang chạy, theo tuning1s; không timer.
Stale revision refetch rồi tạo request mới. Dispose bỏ reply cũ và thả input/camera/CSS.
`requestId()` do adapter inject (mặc định UUID của browser), không lấy identity/rank từ UI.
`clock.nowMs()` của mount là elapsed ms kể từ round start (không phải UTC); transport
tự giữ authoritative UTC và dùng `roundStartedAtMs` làm neo. Timer lấy duration từ
public deadlines, không lấy placeholder tail của G3b. Mount chỉ nhận running public state có own task; đổi round/terminal gọi host.onRound rồi
dispose, G3h remount round tiếp theo. Một frame/camera/input lease/recorder tại một thời điểm.

Mỗi route dưới đây có một JSON request/response đầy đủ, lấy từ reducer thật
(fixture `tests/v2/fixtures/g3f_wire.json`). Create chỉ minh họa phần tạo/public export;
auth, leader và durable create receipt thuộc G3g/G3h. Ví dụ submit là log ra hiệu thật,
không khẳng định đã hoàn tất/được trả tiền. `gameHour` được authority cấp.

```json
{"route":"POST /v1/jobs4/port/create","request":{"role":"ra_hieu","reqId":"create-a"},"response":{"state":{"schemaVersion":1,"kind":"ca_tau","shiftId":"ship-a","revision":0,"status":"open","round":0,"roundCount":6,"totalContainers":12,"containersPerRound":2,"gameHour":12,"containers":[],"members":[{"role":"lai_cau","accountId":null,"npc":true,"withdrawn":false,"submitted":false},{"role":"ra_hieu","accountId":"p1","npc":false,"withdrawn":false,"submitted":false},{"role":"chang_buoc","accountId":null,"npc":true,"withdrawn":false,"submitted":false},{"role":"xe_tai","accountId":null,"npc":true,"withdrawn":false,"submitted":false}],"deadlines":{"roundStartedAtMs":null,"playUntilMs":null,"deadlineMs":null},"roundResults":[],"scene":null,"milestones":[],"qualityEstimate":1,"task":null},"replay":false}}
```

```json
{"route":"POST /v1/jobs4/port/join","request":{"shiftId":"ship-a","revision":0,"reqId":"request-1","role":"xe_tai"},"response":{"state":{"schemaVersion":1,"kind":"ca_tau","shiftId":"ship-a","revision":1,"status":"open","round":0,"roundCount":6,"totalContainers":12,"containersPerRound":2,"gameHour":12,"containers":[],"members":[{"role":"lai_cau","accountId":null,"npc":true,"withdrawn":false,"submitted":false},{"role":"ra_hieu","accountId":"p1","npc":false,"withdrawn":false,"submitted":false},{"role":"chang_buoc","accountId":null,"npc":true,"withdrawn":false,"submitted":false},{"role":"xe_tai","accountId":"p2","npc":false,"withdrawn":false,"submitted":false}],"deadlines":{"roundStartedAtMs":null,"playUntilMs":null,"deadlineMs":null},"roundResults":[],"scene":null,"milestones":[],"qualityEstimate":1,"task":null},"replay":false}}
```

```json
{"route":"POST /v1/jobs4/port/leave","request":{"shiftId":"ship-a","revision":1,"reqId":"request-2"},"response":{"state":{"schemaVersion":1,"kind":"ca_tau","shiftId":"ship-a","revision":2,"status":"open","round":0,"roundCount":6,"totalContainers":12,"containersPerRound":2,"gameHour":12,"containers":[],"members":[{"role":"lai_cau","accountId":null,"npc":true,"withdrawn":false,"submitted":false},{"role":"ra_hieu","accountId":"p1","npc":false,"withdrawn":false,"submitted":false},{"role":"chang_buoc","accountId":null,"npc":true,"withdrawn":false,"submitted":false},{"role":"xe_tai","accountId":null,"npc":true,"withdrawn":true,"submitted":false}],"deadlines":{"roundStartedAtMs":null,"playUntilMs":null,"deadlineMs":null},"roundResults":[],"scene":null,"milestones":[],"qualityEstimate":1,"task":null},"replay":false}}
```

```json
{"route":"GET /v1/jobs4/port/state","query":{"shiftId":"ship-a"},"response":{"state":{"schemaVersion":1,"kind":"ca_tau","shiftId":"ship-a","revision":3,"status":"running","round":1,"roundCount":6,"totalContainers":12,"containersPerRound":2,"gameHour":12,"containers":[{"containerId":"r1_c1","stage":"waiting","corner":0,"atMs":0},{"containerId":"r1_c2","stage":"waiting","corner":0,"atMs":0}],"members":[{"role":"lai_cau","accountId":null,"npc":true,"withdrawn":false,"submitted":false},{"role":"ra_hieu","accountId":"p1","npc":false,"withdrawn":false,"submitted":false},{"role":"chang_buoc","accountId":null,"npc":true,"withdrawn":false,"submitted":false},{"role":"xe_tai","accountId":null,"npc":true,"withdrawn":true,"submitted":false}],"deadlines":{"roundStartedAtMs":0,"playUntilMs":360000,"deadlineMs":600000},"roundResults":[],"scene":{"containers":[{"id":"r1_c1","size":"c40","from":[-8,0,-5.35],"to":[0,1.39,-5.35],"bay":{"x":0,"z":0,"heading":0,"width":3.7},"exitZ":8},{"id":"r1_c2","size":"c40","from":[-8,0,15.15],"to":[0,1.39,15.15],"bay":{"x":0,"z":20.5,"heading":0,"width":3.7},"exitZ":28.5}],"crane":{"kind":"sts_crane","pivotY":34},"truck":{"tractor":{"x":0,"z":-6.5,"heading":0},"trailer":{"x":0,"z":-8,"heading":0}}},"milestones":[],"qualityEstimate":1,"task":{"version":1,"kind":"ca_tau_round","jobId":"boc_xep","id":"sx_ra_hieu_1_ixs83j","seed":3268012803,"rank":"hoc_viec","role":"ra_hieu","shiftId":"ship-a","round":1,"containerIds":["r1_c1","r1_c2"],"craneTrack":{"track":[{"atMs":0,"x":-8,"y":3.591,"z":-5.35},{"atMs":7105,"x":-8,"y":3.591,"z":-5.35},{"atMs":44457,"x":-8,"y":2.591,"z":-5.35},{"atMs":51997,"x":-8,"y":4.981,"z":-5.35},{"atMs":59817,"x":0,"y":4.981,"z":-5.35},{"atMs":66162,"x":0,"y":3.981,"z":-5.35},{"atMs":180000,"x":-8,"y":3.591,"z":15.15},{"atMs":187849,"x":-8,"y":3.591,"z":15.15},{"atMs":225487,"x":-8,"y":2.591,"z":15.15},{"atMs":233324,"x":-8,"y":4.981,"z":15.15},{"atMs":240414,"x":0,"y":4.981,"z":15.15},{"atMs":247606,"x":0,"y":3.981,"z":15.15}],"milestones":[{"kind":"pickup","containerId":"r1_c1","atMs":44457},{"kind":"placed","containerId":"r1_c1","atMs":66162},{"kind":"pickup","containerId":"r1_c2","atMs":225487},{"kind":"placed","containerId":"r1_c2","atMs":247606}]},"signals":[{"id":"r1_c1_1_nang","kind":"nang","containerId":"r1_c1","sequence":1,"cueAtMs":42957,"movementAtMs":44457,"endAtMs":51997},{"id":"r1_c1_2_sang_phai","kind":"sang_phai","containerId":"r1_c1","sequence":2,"cueAtMs":50497,"movementAtMs":51997,"endAtMs":59817},{"id":"r1_c1_3_ha","kind":"ha","containerId":"r1_c1","sequence":3,"cueAtMs":58317,"movementAtMs":59817,"endAtMs":66162},{"id":"r1_c2_1_nang","kind":"nang","containerId":"r1_c2","sequence":1,"cueAtMs":223987,"movementAtMs":225487,"endAtMs":233324},{"id":"r1_c2_2_sang_phai","kind":"sang_phai","containerId":"r1_c2","sequence":2,"cueAtMs":231824,"movementAtMs":233324,"endAtMs":240414},{"id":"r1_c2_3_ha","kind":"ha","containerId":"r1_c2","sequence":3,"cueAtMs":238914,"movementAtMs":240414,"endAtMs":247606}],"corners":[{"id":"r1_c1_pin_1","containerId":"r1_c1","index":1,"cueAtMs":66162},{"id":"r1_c1_pin_2","containerId":"r1_c1","index":2,"cueAtMs":66162},{"id":"r1_c1_pin_3","containerId":"r1_c1","index":3,"cueAtMs":66162},{"id":"r1_c1_pin_4","containerId":"r1_c1","index":4,"cueAtMs":66162},{"id":"r1_c2_pin_1","containerId":"r1_c2","index":1,"cueAtMs":247606},{"id":"r1_c2_pin_2","containerId":"r1_c2","index":2,"cueAtMs":247606},{"id":"r1_c2_pin_3","containerId":"r1_c2","index":3,"cueAtMs":247606},{"id":"r1_c2_pin_4","containerId":"r1_c2","index":4,"cueAtMs":247606}],"durationMs":367606,"minimumS":238.914,"requiredOperations":["r1_c1_1_nang","r1_c1_2_sang_phai","r1_c1_3_ha","r1_c2_1_nang","r1_c2_2_sang_phai","r1_c2_3_ha"],"basis":{"seed":3268012803,"role":"ra_hieu","rank":"hoc_viec","shiftId":"ship-a","round":1,"containerIds":["r1_c1","r1_c2"],"craneTrack":{"track":[{"atMs":0,"x":-8,"y":3.591,"z":-5.35},{"atMs":7105,"x":-8,"y":3.591,"z":-5.35},{"atMs":44457,"x":-8,"y":2.591,"z":-5.35},{"atMs":51997,"x":-8,"y":4.981,"z":-5.35},{"atMs":59817,"x":0,"y":4.981,"z":-5.35},{"atMs":66162,"x":0,"y":3.981,"z":-5.35},{"atMs":180000,"x":-8,"y":3.591,"z":15.15},{"atMs":187849,"x":-8,"y":3.591,"z":15.15},{"atMs":225487,"x":-8,"y":2.591,"z":15.15},{"atMs":233324,"x":-8,"y":4.981,"z":15.15},{"atMs":240414,"x":0,"y":4.981,"z":15.15},{"atMs":247606,"x":0,"y":3.981,"z":15.15}],"milestones":[{"kind":"pickup","containerId":"r1_c1","atMs":44457},{"kind":"placed","containerId":"r1_c1","atMs":66162},{"kind":"pickup","containerId":"r1_c2","atMs":225487},{"kind":"placed","containerId":"r1_c2","atMs":247606}]}},"controls":{"keys":[],"axes":[],"taps":{"nang":["r1_c1_1_nang","r1_c1_2_sang_phai","r1_c1_3_ha","r1_c2_1_nang","r1_c2_2_sang_phai","r1_c2_3_ha"],"ha":["r1_c1_1_nang","r1_c1_2_sang_phai","r1_c1_3_ha","r1_c2_1_nang","r1_c2_2_sang_phai","r1_c2_3_ha"],"dung":["r1_c1_1_nang","r1_c1_2_sang_phai","r1_c1_3_ha","r1_c2_1_nang","r1_c2_2_sang_phai","r1_c2_3_ha"],"sang_trai":["r1_c1_1_nang","r1_c1_2_sang_phai","r1_c1_3_ha","r1_c2_1_nang","r1_c2_2_sang_phai","r1_c2_3_ha"],"sang_phai":["r1_c1_1_nang","r1_c1_2_sang_phai","r1_c1_3_ha","r1_c2_1_nang","r1_c2_2_sang_phai","r1_c2_3_ha"]}},"cues":[{"atMs":42957,"c":"nang","id":"r1_c1_1_nang"},{"atMs":50497,"c":"sang_phai","id":"r1_c1_2_sang_phai"},{"atMs":58317,"c":"ha","id":"r1_c1_3_ha"},{"atMs":66162,"c":"corner","id":"r1_c1_pin_1"},{"atMs":66162,"c":"check","id":"r1_c1_pin_1"},{"atMs":66162,"c":"corner","id":"r1_c1_pin_2"},{"atMs":66162,"c":"check","id":"r1_c1_pin_2"},{"atMs":66162,"c":"corner","id":"r1_c1_pin_3"},{"atMs":66162,"c":"check","id":"r1_c1_pin_3"},{"atMs":66162,"c":"corner","id":"r1_c1_pin_4"},{"atMs":66162,"c":"check","id":"r1_c1_pin_4"},{"atMs":223987,"c":"nang","id":"r1_c2_1_nang"},{"atMs":231824,"c":"sang_phai","id":"r1_c2_2_sang_phai"},{"atMs":238914,"c":"ha","id":"r1_c2_3_ha"},{"atMs":247606,"c":"corner","id":"r1_c2_pin_1"},{"atMs":247606,"c":"check","id":"r1_c2_pin_1"},{"atMs":247606,"c":"corner","id":"r1_c2_pin_2"},{"atMs":247606,"c":"check","id":"r1_c2_pin_2"},{"atMs":247606,"c":"corner","id":"r1_c2_pin_3"},{"atMs":247606,"c":"check","id":"r1_c2_pin_3"},{"atMs":247606,"c":"corner","id":"r1_c2_pin_4"},{"atMs":247606,"c":"check","id":"r1_c2_pin_4"},{"atMs":66162,"c":"cancel","id":"r1_c1_pin_1"},{"atMs":66162,"c":"cancel","id":"r1_c1_pin_2"},{"atMs":66162,"c":"cancel","id":"r1_c1_pin_3"},{"atMs":66162,"c":"cancel","id":"r1_c1_pin_4"},{"atMs":247606,"c":"cancel","id":"r1_c2_pin_1"},{"atMs":247606,"c":"cancel","id":"r1_c2_pin_2"},{"atMs":247606,"c":"cancel","id":"r1_c2_pin_3"},{"atMs":247606,"c":"cancel","id":"r1_c2_pin_4"}]}}}}
```

```json
{"route":"POST /v1/jobs4/port/action","request":{"shiftId":"ship-a","revision":5,"reqId":"request-4","round":1,"action":{"kind":"signal","role":"ra_hieu","containerId":"r1_c1","atMs":43707,"signal":"nang","signalId":"r1_c1_1_nang"}},"response":{"state":{"schemaVersion":1,"kind":"ca_tau","shiftId":"ship-a","revision":6,"status":"running","round":1,"roundCount":6,"totalContainers":12,"containersPerRound":2,"gameHour":12,"containers":[{"containerId":"r1_c1","stage":"lash_released","corner":4,"atMs":36789},{"containerId":"r1_c2","stage":"waiting","corner":0,"atMs":0}],"members":[{"role":"lai_cau","accountId":null,"npc":true,"withdrawn":false,"submitted":false},{"role":"ra_hieu","accountId":"p1","npc":false,"withdrawn":false,"submitted":false},{"role":"chang_buoc","accountId":null,"npc":true,"withdrawn":false,"submitted":false},{"role":"xe_tai","accountId":null,"npc":true,"withdrawn":true,"submitted":false}],"deadlines":{"roundStartedAtMs":0,"playUntilMs":360000,"deadlineMs":600000},"roundResults":[],"scene":{"containers":[{"id":"r1_c1","size":"c40","from":[-8,0,-5.35],"to":[0,1.39,-5.35],"bay":{"x":0,"z":0,"heading":0,"width":3.7},"exitZ":8},{"id":"r1_c2","size":"c40","from":[-8,0,15.15],"to":[0,1.39,15.15],"bay":{"x":0,"z":20.5,"heading":0,"width":3.7},"exitZ":28.5}],"crane":{"kind":"sts_crane","pivotY":34},"truck":{"tractor":{"x":0,"z":-6.5,"heading":0},"trailer":{"x":0,"z":-8,"heading":0}}},"milestones":[{"kind":"truck_parked","role":"xe_tai","containerId":"r1_c1","atMs":7105,"npc":true},{"kind":"corner","role":"chang_buoc","containerId":"r1_c1","atMs":14763,"corner":1,"npc":true},{"kind":"corner","role":"chang_buoc","containerId":"r1_c1","atMs":22296,"corner":2,"npc":true},{"kind":"corner","role":"chang_buoc","containerId":"r1_c1","atMs":29344,"corner":3,"npc":true},{"kind":"corner","role":"chang_buoc","containerId":"r1_c1","atMs":36789,"corner":4,"npc":true},{"kind":"signal","role":"ra_hieu","containerId":"r1_c1","atMs":43707,"signal":"nang","signalId":"r1_c1_1_nang","npc":false}],"qualityEstimate":1,"task":{"version":1,"kind":"ca_tau_round","jobId":"boc_xep","id":"sx_ra_hieu_1_ixs83j","seed":3268012803,"rank":"hoc_viec","role":"ra_hieu","shiftId":"ship-a","round":1,"containerIds":["r1_c1","r1_c2"],"craneTrack":{"track":[{"atMs":0,"x":-8,"y":3.591,"z":-5.35},{"atMs":7105,"x":-8,"y":3.591,"z":-5.35},{"atMs":44457,"x":-8,"y":2.591,"z":-5.35},{"atMs":51997,"x":-8,"y":4.981,"z":-5.35},{"atMs":59817,"x":0,"y":4.981,"z":-5.35},{"atMs":66162,"x":0,"y":3.981,"z":-5.35},{"atMs":180000,"x":-8,"y":3.591,"z":15.15},{"atMs":187849,"x":-8,"y":3.591,"z":15.15},{"atMs":225487,"x":-8,"y":2.591,"z":15.15},{"atMs":233324,"x":-8,"y":4.981,"z":15.15},{"atMs":240414,"x":0,"y":4.981,"z":15.15},{"atMs":247606,"x":0,"y":3.981,"z":15.15}],"milestones":[{"kind":"pickup","containerId":"r1_c1","atMs":44457},{"kind":"placed","containerId":"r1_c1","atMs":66162},{"kind":"pickup","containerId":"r1_c2","atMs":225487},{"kind":"placed","containerId":"r1_c2","atMs":247606}]},"signals":[{"id":"r1_c1_1_nang","kind":"nang","containerId":"r1_c1","sequence":1,"cueAtMs":42957,"movementAtMs":44457,"endAtMs":51997},{"id":"r1_c1_2_sang_phai","kind":"sang_phai","containerId":"r1_c1","sequence":2,"cueAtMs":50497,"movementAtMs":51997,"endAtMs":59817},{"id":"r1_c1_3_ha","kind":"ha","containerId":"r1_c1","sequence":3,"cueAtMs":58317,"movementAtMs":59817,"endAtMs":66162},{"id":"r1_c2_1_nang","kind":"nang","containerId":"r1_c2","sequence":1,"cueAtMs":223987,"movementAtMs":225487,"endAtMs":233324},{"id":"r1_c2_2_sang_phai","kind":"sang_phai","containerId":"r1_c2","sequence":2,"cueAtMs":231824,"movementAtMs":233324,"endAtMs":240414},{"id":"r1_c2_3_ha","kind":"ha","containerId":"r1_c2","sequence":3,"cueAtMs":238914,"movementAtMs":240414,"endAtMs":247606}],"corners":[{"id":"r1_c1_pin_1","containerId":"r1_c1","index":1,"cueAtMs":66162},{"id":"r1_c1_pin_2","containerId":"r1_c1","index":2,"cueAtMs":66162},{"id":"r1_c1_pin_3","containerId":"r1_c1","index":3,"cueAtMs":66162},{"id":"r1_c1_pin_4","containerId":"r1_c1","index":4,"cueAtMs":66162},{"id":"r1_c2_pin_1","containerId":"r1_c2","index":1,"cueAtMs":247606},{"id":"r1_c2_pin_2","containerId":"r1_c2","index":2,"cueAtMs":247606},{"id":"r1_c2_pin_3","containerId":"r1_c2","index":3,"cueAtMs":247606},{"id":"r1_c2_pin_4","containerId":"r1_c2","index":4,"cueAtMs":247606}],"durationMs":367606,"minimumS":238.914,"requiredOperations":["r1_c1_1_nang","r1_c1_2_sang_phai","r1_c1_3_ha","r1_c2_1_nang","r1_c2_2_sang_phai","r1_c2_3_ha"],"basis":{"seed":3268012803,"role":"ra_hieu","rank":"hoc_viec","shiftId":"ship-a","round":1,"containerIds":["r1_c1","r1_c2"],"craneTrack":{"track":[{"atMs":0,"x":-8,"y":3.591,"z":-5.35},{"atMs":7105,"x":-8,"y":3.591,"z":-5.35},{"atMs":44457,"x":-8,"y":2.591,"z":-5.35},{"atMs":51997,"x":-8,"y":4.981,"z":-5.35},{"atMs":59817,"x":0,"y":4.981,"z":-5.35},{"atMs":66162,"x":0,"y":3.981,"z":-5.35},{"atMs":180000,"x":-8,"y":3.591,"z":15.15},{"atMs":187849,"x":-8,"y":3.591,"z":15.15},{"atMs":225487,"x":-8,"y":2.591,"z":15.15},{"atMs":233324,"x":-8,"y":4.981,"z":15.15},{"atMs":240414,"x":0,"y":4.981,"z":15.15},{"atMs":247606,"x":0,"y":3.981,"z":15.15}],"milestones":[{"kind":"pickup","containerId":"r1_c1","atMs":44457},{"kind":"placed","containerId":"r1_c1","atMs":66162},{"kind":"pickup","containerId":"r1_c2","atMs":225487},{"kind":"placed","containerId":"r1_c2","atMs":247606}]}},"controls":{"keys":[],"axes":[],"taps":{"nang":["r1_c1_1_nang","r1_c1_2_sang_phai","r1_c1_3_ha","r1_c2_1_nang","r1_c2_2_sang_phai","r1_c2_3_ha"],"ha":["r1_c1_1_nang","r1_c1_2_sang_phai","r1_c1_3_ha","r1_c2_1_nang","r1_c2_2_sang_phai","r1_c2_3_ha"],"dung":["r1_c1_1_nang","r1_c1_2_sang_phai","r1_c1_3_ha","r1_c2_1_nang","r1_c2_2_sang_phai","r1_c2_3_ha"],"sang_trai":["r1_c1_1_nang","r1_c1_2_sang_phai","r1_c1_3_ha","r1_c2_1_nang","r1_c2_2_sang_phai","r1_c2_3_ha"],"sang_phai":["r1_c1_1_nang","r1_c1_2_sang_phai","r1_c1_3_ha","r1_c2_1_nang","r1_c2_2_sang_phai","r1_c2_3_ha"]}},"cues":[{"atMs":42957,"c":"nang","id":"r1_c1_1_nang"},{"atMs":50497,"c":"sang_phai","id":"r1_c1_2_sang_phai"},{"atMs":58317,"c":"ha","id":"r1_c1_3_ha"},{"atMs":66162,"c":"corner","id":"r1_c1_pin_1"},{"atMs":66162,"c":"check","id":"r1_c1_pin_1"},{"atMs":66162,"c":"corner","id":"r1_c1_pin_2"},{"atMs":66162,"c":"check","id":"r1_c1_pin_2"},{"atMs":66162,"c":"corner","id":"r1_c1_pin_3"},{"atMs":66162,"c":"check","id":"r1_c1_pin_3"},{"atMs":66162,"c":"corner","id":"r1_c1_pin_4"},{"atMs":66162,"c":"check","id":"r1_c1_pin_4"},{"atMs":223987,"c":"nang","id":"r1_c2_1_nang"},{"atMs":231824,"c":"sang_phai","id":"r1_c2_2_sang_phai"},{"atMs":238914,"c":"ha","id":"r1_c2_3_ha"},{"atMs":247606,"c":"corner","id":"r1_c2_pin_1"},{"atMs":247606,"c":"check","id":"r1_c2_pin_1"},{"atMs":247606,"c":"corner","id":"r1_c2_pin_2"},{"atMs":247606,"c":"check","id":"r1_c2_pin_2"},{"atMs":247606,"c":"corner","id":"r1_c2_pin_3"},{"atMs":247606,"c":"check","id":"r1_c2_pin_3"},{"atMs":247606,"c":"corner","id":"r1_c2_pin_4"},{"atMs":247606,"c":"check","id":"r1_c2_pin_4"},{"atMs":66162,"c":"cancel","id":"r1_c1_pin_1"},{"atMs":66162,"c":"cancel","id":"r1_c1_pin_2"},{"atMs":66162,"c":"cancel","id":"r1_c1_pin_3"},{"atMs":66162,"c":"cancel","id":"r1_c1_pin_4"},{"atMs":247606,"c":"cancel","id":"r1_c2_pin_1"},{"atMs":247606,"c":"cancel","id":"r1_c2_pin_2"},{"atMs":247606,"c":"cancel","id":"r1_c2_pin_3"},{"atMs":247606,"c":"cancel","id":"r1_c2_pin_4"}]}},"replay":false}}
```

```json
{"route":"POST /v1/jobs4/port/submit","request":{"shiftId":"ship-a","revision":14,"reqId":"request-10","round":1,"events":[{"atMs":43707,"reactionMs":750,"kind":"tap","payload":{"c":"nang","id":"r1_c1_1_nang"}},{"atMs":51247,"reactionMs":750,"kind":"tap","payload":{"c":"sang_phai","id":"r1_c1_2_sang_phai"}},{"atMs":59067,"reactionMs":750,"kind":"tap","payload":{"c":"ha","id":"r1_c1_3_ha"}},{"atMs":224737,"reactionMs":750,"kind":"tap","payload":{"c":"nang","id":"r1_c2_1_nang"}},{"atMs":232574,"reactionMs":750,"kind":"tap","payload":{"c":"sang_phai","id":"r1_c2_2_sang_phai"}},{"atMs":239664,"reactionMs":750,"kind":"tap","payload":{"c":"ha","id":"r1_c2_3_ha"}}]},"response":{"state":{"schemaVersion":1,"kind":"ca_tau","shiftId":"ship-a","revision":15,"status":"running","round":1,"roundCount":6,"totalContainers":12,"containersPerRound":2,"gameHour":12,"containers":[{"containerId":"r1_c1","stage":"truck_left","corner":4,"atMs":73777},{"containerId":"r1_c2","stage":"crane_lifted","corner":4,"atMs":233324}],"members":[{"role":"lai_cau","accountId":null,"npc":true,"withdrawn":false,"submitted":false},{"role":"ra_hieu","accountId":"p1","npc":false,"withdrawn":false,"submitted":true},{"role":"chang_buoc","accountId":null,"npc":true,"withdrawn":false,"submitted":false},{"role":"xe_tai","accountId":null,"npc":true,"withdrawn":true,"submitted":false}],"deadlines":{"roundStartedAtMs":0,"playUntilMs":360000,"deadlineMs":600000},"roundResults":[],"scene":{"containers":[{"id":"r1_c1","size":"c40","from":[-8,0,-5.35],"to":[0,1.39,-5.35],"bay":{"x":0,"z":0,"heading":0,"width":3.7},"exitZ":8},{"id":"r1_c2","size":"c40","from":[-8,0,15.15],"to":[0,1.39,15.15],"bay":{"x":0,"z":20.5,"heading":0,"width":3.7},"exitZ":28.5}],"crane":{"kind":"sts_crane","pivotY":34},"truck":{"tractor":{"x":0,"z":-6.5,"heading":0},"trailer":{"x":0,"z":-8,"heading":0}}},"milestones":[{"kind":"truck_parked","role":"xe_tai","containerId":"r1_c1","atMs":7105,"npc":true},{"kind":"corner","role":"chang_buoc","containerId":"r1_c1","atMs":14763,"corner":1,"npc":true},{"kind":"corner","role":"chang_buoc","containerId":"r1_c1","atMs":22296,"corner":2,"npc":true},{"kind":"corner","role":"chang_buoc","containerId":"r1_c1","atMs":29344,"corner":3,"npc":true},{"kind":"corner","role":"chang_buoc","containerId":"r1_c1","atMs":36789,"corner":4,"npc":true},{"kind":"signal","role":"ra_hieu","containerId":"r1_c1","atMs":43707,"signal":"nang","signalId":"r1_c1_1_nang","npc":false},{"kind":"crane_locked","role":"lai_cau","containerId":"r1_c1","atMs":44457,"npc":true},{"kind":"signal","role":"ra_hieu","containerId":"r1_c1","atMs":51247,"signal":"sang_phai","signalId":"r1_c1_2_sang_phai","npc":false},{"kind":"crane_lifted","role":"lai_cau","containerId":"r1_c1","atMs":51997,"npc":true},{"kind":"signal","role":"ra_hieu","containerId":"r1_c1","atMs":59067,"signal":"ha","signalId":"r1_c1_3_ha","npc":false},{"kind":"crane_placed","role":"lai_cau","containerId":"r1_c1","atMs":66162,"npc":true},{"kind":"truck_left","role":"xe_tai","containerId":"r1_c1","atMs":73777,"npc":true},{"kind":"truck_parked","role":"xe_tai","containerId":"r1_c2","atMs":187849,"npc":true},{"kind":"corner","role":"chang_buoc","containerId":"r1_c2","atMs":195302,"corner":1,"npc":true},{"kind":"corner","role":"chang_buoc","containerId":"r1_c2","atMs":202877,"corner":2,"npc":true},{"kind":"corner","role":"chang_buoc","containerId":"r1_c2","atMs":210624,"corner":3,"npc":true},{"kind":"corner","role":"chang_buoc","containerId":"r1_c2","atMs":217683,"corner":4,"npc":true},{"kind":"signal","role":"ra_hieu","containerId":"r1_c2","atMs":224737,"signal":"nang","signalId":"r1_c2_1_nang","npc":false},{"kind":"crane_locked","role":"lai_cau","containerId":"r1_c2","atMs":225487,"npc":true},{"kind":"signal","role":"ra_hieu","containerId":"r1_c2","atMs":232574,"signal":"sang_phai","signalId":"r1_c2_2_sang_phai","npc":false},{"kind":"crane_lifted","role":"lai_cau","containerId":"r1_c2","atMs":233324,"npc":true},{"kind":"signal","role":"ra_hieu","containerId":"r1_c2","atMs":239664,"signal":"ha","signalId":"r1_c2_3_ha","npc":false}],"qualityEstimate":1,"task":{"version":1,"kind":"ca_tau_round","jobId":"boc_xep","id":"sx_ra_hieu_1_ixs83j","seed":3268012803,"rank":"hoc_viec","role":"ra_hieu","shiftId":"ship-a","round":1,"containerIds":["r1_c1","r1_c2"],"craneTrack":{"track":[{"atMs":0,"x":-8,"y":3.591,"z":-5.35},{"atMs":7105,"x":-8,"y":3.591,"z":-5.35},{"atMs":44457,"x":-8,"y":2.591,"z":-5.35},{"atMs":51997,"x":-8,"y":4.981,"z":-5.35},{"atMs":59817,"x":0,"y":4.981,"z":-5.35},{"atMs":66162,"x":0,"y":3.981,"z":-5.35},{"atMs":180000,"x":-8,"y":3.591,"z":15.15},{"atMs":187849,"x":-8,"y":3.591,"z":15.15},{"atMs":225487,"x":-8,"y":2.591,"z":15.15},{"atMs":233324,"x":-8,"y":4.981,"z":15.15},{"atMs":240414,"x":0,"y":4.981,"z":15.15},{"atMs":247606,"x":0,"y":3.981,"z":15.15}],"milestones":[{"kind":"pickup","containerId":"r1_c1","atMs":44457},{"kind":"placed","containerId":"r1_c1","atMs":66162},{"kind":"pickup","containerId":"r1_c2","atMs":225487},{"kind":"placed","containerId":"r1_c2","atMs":247606}]},"signals":[{"id":"r1_c1_1_nang","kind":"nang","containerId":"r1_c1","sequence":1,"cueAtMs":42957,"movementAtMs":44457,"endAtMs":51997},{"id":"r1_c1_2_sang_phai","kind":"sang_phai","containerId":"r1_c1","sequence":2,"cueAtMs":50497,"movementAtMs":51997,"endAtMs":59817},{"id":"r1_c1_3_ha","kind":"ha","containerId":"r1_c1","sequence":3,"cueAtMs":58317,"movementAtMs":59817,"endAtMs":66162},{"id":"r1_c2_1_nang","kind":"nang","containerId":"r1_c2","sequence":1,"cueAtMs":223987,"movementAtMs":225487,"endAtMs":233324},{"id":"r1_c2_2_sang_phai","kind":"sang_phai","containerId":"r1_c2","sequence":2,"cueAtMs":231824,"movementAtMs":233324,"endAtMs":240414},{"id":"r1_c2_3_ha","kind":"ha","containerId":"r1_c2","sequence":3,"cueAtMs":238914,"movementAtMs":240414,"endAtMs":247606}],"corners":[{"id":"r1_c1_pin_1","containerId":"r1_c1","index":1,"cueAtMs":66162},{"id":"r1_c1_pin_2","containerId":"r1_c1","index":2,"cueAtMs":66162},{"id":"r1_c1_pin_3","containerId":"r1_c1","index":3,"cueAtMs":66162},{"id":"r1_c1_pin_4","containerId":"r1_c1","index":4,"cueAtMs":66162},{"id":"r1_c2_pin_1","containerId":"r1_c2","index":1,"cueAtMs":247606},{"id":"r1_c2_pin_2","containerId":"r1_c2","index":2,"cueAtMs":247606},{"id":"r1_c2_pin_3","containerId":"r1_c2","index":3,"cueAtMs":247606},{"id":"r1_c2_pin_4","containerId":"r1_c2","index":4,"cueAtMs":247606}],"durationMs":367606,"minimumS":238.914,"requiredOperations":["r1_c1_1_nang","r1_c1_2_sang_phai","r1_c1_3_ha","r1_c2_1_nang","r1_c2_2_sang_phai","r1_c2_3_ha"],"basis":{"seed":3268012803,"role":"ra_hieu","rank":"hoc_viec","shiftId":"ship-a","round":1,"containerIds":["r1_c1","r1_c2"],"craneTrack":{"track":[{"atMs":0,"x":-8,"y":3.591,"z":-5.35},{"atMs":7105,"x":-8,"y":3.591,"z":-5.35},{"atMs":44457,"x":-8,"y":2.591,"z":-5.35},{"atMs":51997,"x":-8,"y":4.981,"z":-5.35},{"atMs":59817,"x":0,"y":4.981,"z":-5.35},{"atMs":66162,"x":0,"y":3.981,"z":-5.35},{"atMs":180000,"x":-8,"y":3.591,"z":15.15},{"atMs":187849,"x":-8,"y":3.591,"z":15.15},{"atMs":225487,"x":-8,"y":2.591,"z":15.15},{"atMs":233324,"x":-8,"y":4.981,"z":15.15},{"atMs":240414,"x":0,"y":4.981,"z":15.15},{"atMs":247606,"x":0,"y":3.981,"z":15.15}],"milestones":[{"kind":"pickup","containerId":"r1_c1","atMs":44457},{"kind":"placed","containerId":"r1_c1","atMs":66162},{"kind":"pickup","containerId":"r1_c2","atMs":225487},{"kind":"placed","containerId":"r1_c2","atMs":247606}]}},"controls":{"keys":[],"axes":[],"taps":{"nang":["r1_c1_1_nang","r1_c1_2_sang_phai","r1_c1_3_ha","r1_c2_1_nang","r1_c2_2_sang_phai","r1_c2_3_ha"],"ha":["r1_c1_1_nang","r1_c1_2_sang_phai","r1_c1_3_ha","r1_c2_1_nang","r1_c2_2_sang_phai","r1_c2_3_ha"],"dung":["r1_c1_1_nang","r1_c1_2_sang_phai","r1_c1_3_ha","r1_c2_1_nang","r1_c2_2_sang_phai","r1_c2_3_ha"],"sang_trai":["r1_c1_1_nang","r1_c1_2_sang_phai","r1_c1_3_ha","r1_c2_1_nang","r1_c2_2_sang_phai","r1_c2_3_ha"],"sang_phai":["r1_c1_1_nang","r1_c1_2_sang_phai","r1_c1_3_ha","r1_c2_1_nang","r1_c2_2_sang_phai","r1_c2_3_ha"]}},"cues":[{"atMs":42957,"c":"nang","id":"r1_c1_1_nang"},{"atMs":50497,"c":"sang_phai","id":"r1_c1_2_sang_phai"},{"atMs":58317,"c":"ha","id":"r1_c1_3_ha"},{"atMs":66162,"c":"corner","id":"r1_c1_pin_1"},{"atMs":66162,"c":"check","id":"r1_c1_pin_1"},{"atMs":66162,"c":"corner","id":"r1_c1_pin_2"},{"atMs":66162,"c":"check","id":"r1_c1_pin_2"},{"atMs":66162,"c":"corner","id":"r1_c1_pin_3"},{"atMs":66162,"c":"check","id":"r1_c1_pin_3"},{"atMs":66162,"c":"corner","id":"r1_c1_pin_4"},{"atMs":66162,"c":"check","id":"r1_c1_pin_4"},{"atMs":223987,"c":"nang","id":"r1_c2_1_nang"},{"atMs":231824,"c":"sang_phai","id":"r1_c2_2_sang_phai"},{"atMs":238914,"c":"ha","id":"r1_c2_3_ha"},{"atMs":247606,"c":"corner","id":"r1_c2_pin_1"},{"atMs":247606,"c":"check","id":"r1_c2_pin_1"},{"atMs":247606,"c":"corner","id":"r1_c2_pin_2"},{"atMs":247606,"c":"check","id":"r1_c2_pin_2"},{"atMs":247606,"c":"corner","id":"r1_c2_pin_3"},{"atMs":247606,"c":"check","id":"r1_c2_pin_3"},{"atMs":247606,"c":"corner","id":"r1_c2_pin_4"},{"atMs":247606,"c":"check","id":"r1_c2_pin_4"},{"atMs":66162,"c":"cancel","id":"r1_c1_pin_1"},{"atMs":66162,"c":"cancel","id":"r1_c1_pin_2"},{"atMs":66162,"c":"cancel","id":"r1_c1_pin_3"},{"atMs":66162,"c":"cancel","id":"r1_c1_pin_4"},{"atMs":247606,"c":"cancel","id":"r1_c2_pin_1"},{"atMs":247606,"c":"cancel","id":"r1_c2_pin_2"},{"atMs":247606,"c":"cancel","id":"r1_c2_pin_3"},{"atMs":247606,"c":"cancel","id":"r1_c2_pin_4"}]}},"replay":false}}
```

```json
{"route":"POST /v1/jobs4/port/start","request":{"shiftId":"ship-a","revision":2,"reqId":"request-3"},"response":{"state":{"schemaVersion":1,"kind":"ca_tau","shiftId":"ship-a","revision":3,"status":"running","round":1,"roundCount":6,"totalContainers":12,"containersPerRound":2,"gameHour":12,"containers":[{"containerId":"r1_c1","stage":"waiting","corner":0,"atMs":0},{"containerId":"r1_c2","stage":"waiting","corner":0,"atMs":0}],"members":[{"role":"lai_cau","accountId":null,"npc":true,"withdrawn":false,"submitted":false},{"role":"ra_hieu","accountId":"p1","npc":false,"withdrawn":false,"submitted":false},{"role":"chang_buoc","accountId":null,"npc":true,"withdrawn":false,"submitted":false},{"role":"xe_tai","accountId":null,"npc":true,"withdrawn":true,"submitted":false}],"deadlines":{"roundStartedAtMs":0,"playUntilMs":360000,"deadlineMs":600000},"roundResults":[],"scene":{"containers":[{"id":"r1_c1","size":"c40","from":[-8,0,-5.35],"to":[0,1.39,-5.35],"bay":{"x":0,"z":0,"heading":0,"width":3.7},"exitZ":8},{"id":"r1_c2","size":"c40","from":[-8,0,15.15],"to":[0,1.39,15.15],"bay":{"x":0,"z":20.5,"heading":0,"width":3.7},"exitZ":28.5}],"crane":{"kind":"sts_crane","pivotY":34},"truck":{"tractor":{"x":0,"z":-6.5,"heading":0},"trailer":{"x":0,"z":-8,"heading":0}}},"milestones":[],"qualityEstimate":1,"task":{"version":1,"kind":"ca_tau_round","jobId":"boc_xep","id":"sx_ra_hieu_1_ixs83j","seed":3268012803,"rank":"hoc_viec","role":"ra_hieu","shiftId":"ship-a","round":1,"containerIds":["r1_c1","r1_c2"],"craneTrack":{"track":[{"atMs":0,"x":-8,"y":3.591,"z":-5.35},{"atMs":7105,"x":-8,"y":3.591,"z":-5.35},{"atMs":44457,"x":-8,"y":2.591,"z":-5.35},{"atMs":51997,"x":-8,"y":4.981,"z":-5.35},{"atMs":59817,"x":0,"y":4.981,"z":-5.35},{"atMs":66162,"x":0,"y":3.981,"z":-5.35},{"atMs":180000,"x":-8,"y":3.591,"z":15.15},{"atMs":187849,"x":-8,"y":3.591,"z":15.15},{"atMs":225487,"x":-8,"y":2.591,"z":15.15},{"atMs":233324,"x":-8,"y":4.981,"z":15.15},{"atMs":240414,"x":0,"y":4.981,"z":15.15},{"atMs":247606,"x":0,"y":3.981,"z":15.15}],"milestones":[{"kind":"pickup","containerId":"r1_c1","atMs":44457},{"kind":"placed","containerId":"r1_c1","atMs":66162},{"kind":"pickup","containerId":"r1_c2","atMs":225487},{"kind":"placed","containerId":"r1_c2","atMs":247606}]},"signals":[{"id":"r1_c1_1_nang","kind":"nang","containerId":"r1_c1","sequence":1,"cueAtMs":42957,"movementAtMs":44457,"endAtMs":51997},{"id":"r1_c1_2_sang_phai","kind":"sang_phai","containerId":"r1_c1","sequence":2,"cueAtMs":50497,"movementAtMs":51997,"endAtMs":59817},{"id":"r1_c1_3_ha","kind":"ha","containerId":"r1_c1","sequence":3,"cueAtMs":58317,"movementAtMs":59817,"endAtMs":66162},{"id":"r1_c2_1_nang","kind":"nang","containerId":"r1_c2","sequence":1,"cueAtMs":223987,"movementAtMs":225487,"endAtMs":233324},{"id":"r1_c2_2_sang_phai","kind":"sang_phai","containerId":"r1_c2","sequence":2,"cueAtMs":231824,"movementAtMs":233324,"endAtMs":240414},{"id":"r1_c2_3_ha","kind":"ha","containerId":"r1_c2","sequence":3,"cueAtMs":238914,"movementAtMs":240414,"endAtMs":247606}],"corners":[{"id":"r1_c1_pin_1","containerId":"r1_c1","index":1,"cueAtMs":66162},{"id":"r1_c1_pin_2","containerId":"r1_c1","index":2,"cueAtMs":66162},{"id":"r1_c1_pin_3","containerId":"r1_c1","index":3,"cueAtMs":66162},{"id":"r1_c1_pin_4","containerId":"r1_c1","index":4,"cueAtMs":66162},{"id":"r1_c2_pin_1","containerId":"r1_c2","index":1,"cueAtMs":247606},{"id":"r1_c2_pin_2","containerId":"r1_c2","index":2,"cueAtMs":247606},{"id":"r1_c2_pin_3","containerId":"r1_c2","index":3,"cueAtMs":247606},{"id":"r1_c2_pin_4","containerId":"r1_c2","index":4,"cueAtMs":247606}],"durationMs":367606,"minimumS":238.914,"requiredOperations":["r1_c1_1_nang","r1_c1_2_sang_phai","r1_c1_3_ha","r1_c2_1_nang","r1_c2_2_sang_phai","r1_c2_3_ha"],"basis":{"seed":3268012803,"role":"ra_hieu","rank":"hoc_viec","shiftId":"ship-a","round":1,"containerIds":["r1_c1","r1_c2"],"craneTrack":{"track":[{"atMs":0,"x":-8,"y":3.591,"z":-5.35},{"atMs":7105,"x":-8,"y":3.591,"z":-5.35},{"atMs":44457,"x":-8,"y":2.591,"z":-5.35},{"atMs":51997,"x":-8,"y":4.981,"z":-5.35},{"atMs":59817,"x":0,"y":4.981,"z":-5.35},{"atMs":66162,"x":0,"y":3.981,"z":-5.35},{"atMs":180000,"x":-8,"y":3.591,"z":15.15},{"atMs":187849,"x":-8,"y":3.591,"z":15.15},{"atMs":225487,"x":-8,"y":2.591,"z":15.15},{"atMs":233324,"x":-8,"y":4.981,"z":15.15},{"atMs":240414,"x":0,"y":4.981,"z":15.15},{"atMs":247606,"x":0,"y":3.981,"z":15.15}],"milestones":[{"kind":"pickup","containerId":"r1_c1","atMs":44457},{"kind":"placed","containerId":"r1_c1","atMs":66162},{"kind":"pickup","containerId":"r1_c2","atMs":225487},{"kind":"placed","containerId":"r1_c2","atMs":247606}]}},"controls":{"keys":[],"axes":[],"taps":{"nang":["r1_c1_1_nang","r1_c1_2_sang_phai","r1_c1_3_ha","r1_c2_1_nang","r1_c2_2_sang_phai","r1_c2_3_ha"],"ha":["r1_c1_1_nang","r1_c1_2_sang_phai","r1_c1_3_ha","r1_c2_1_nang","r1_c2_2_sang_phai","r1_c2_3_ha"],"dung":["r1_c1_1_nang","r1_c1_2_sang_phai","r1_c1_3_ha","r1_c2_1_nang","r1_c2_2_sang_phai","r1_c2_3_ha"],"sang_trai":["r1_c1_1_nang","r1_c1_2_sang_phai","r1_c1_3_ha","r1_c2_1_nang","r1_c2_2_sang_phai","r1_c2_3_ha"],"sang_phai":["r1_c1_1_nang","r1_c1_2_sang_phai","r1_c1_3_ha","r1_c2_1_nang","r1_c2_2_sang_phai","r1_c2_3_ha"]}},"cues":[{"atMs":42957,"c":"nang","id":"r1_c1_1_nang"},{"atMs":50497,"c":"sang_phai","id":"r1_c1_2_sang_phai"},{"atMs":58317,"c":"ha","id":"r1_c1_3_ha"},{"atMs":66162,"c":"corner","id":"r1_c1_pin_1"},{"atMs":66162,"c":"check","id":"r1_c1_pin_1"},{"atMs":66162,"c":"corner","id":"r1_c1_pin_2"},{"atMs":66162,"c":"check","id":"r1_c1_pin_2"},{"atMs":66162,"c":"corner","id":"r1_c1_pin_3"},{"atMs":66162,"c":"check","id":"r1_c1_pin_3"},{"atMs":66162,"c":"corner","id":"r1_c1_pin_4"},{"atMs":66162,"c":"check","id":"r1_c1_pin_4"},{"atMs":223987,"c":"nang","id":"r1_c2_1_nang"},{"atMs":231824,"c":"sang_phai","id":"r1_c2_2_sang_phai"},{"atMs":238914,"c":"ha","id":"r1_c2_3_ha"},{"atMs":247606,"c":"corner","id":"r1_c2_pin_1"},{"atMs":247606,"c":"check","id":"r1_c2_pin_1"},{"atMs":247606,"c":"corner","id":"r1_c2_pin_2"},{"atMs":247606,"c":"check","id":"r1_c2_pin_2"},{"atMs":247606,"c":"corner","id":"r1_c2_pin_3"},{"atMs":247606,"c":"check","id":"r1_c2_pin_3"},{"atMs":247606,"c":"corner","id":"r1_c2_pin_4"},{"atMs":247606,"c":"check","id":"r1_c2_pin_4"},{"atMs":66162,"c":"cancel","id":"r1_c1_pin_1"},{"atMs":66162,"c":"cancel","id":"r1_c1_pin_2"},{"atMs":66162,"c":"cancel","id":"r1_c1_pin_3"},{"atMs":66162,"c":"cancel","id":"r1_c1_pin_4"},{"atMs":247606,"c":"cancel","id":"r1_c2_pin_1"},{"atMs":247606,"c":"cancel","id":"r1_c2_pin_2"},{"atMs":247606,"c":"cancel","id":"r1_c2_pin_3"},{"atMs":247606,"c":"cancel","id":"r1_c2_pin_4"}]}},"replay":false}}
```

```json
{"route":"POST /v1/jobs4/port/cancel","request":{"shiftId":"ship-a","revision":15,"reqId":"request-11"},"response":{"state":{"schemaVersion":1,"kind":"ca_tau","shiftId":"ship-a","revision":16,"status":"cancelled","round":1,"roundCount":6,"totalContainers":12,"containersPerRound":2,"gameHour":12,"containers":[{"containerId":"r1_c1","stage":"truck_left","corner":4,"atMs":73777},{"containerId":"r1_c2","stage":"crane_lifted","corner":4,"atMs":233324}],"members":[{"role":"lai_cau","accountId":null,"npc":true,"withdrawn":false,"submitted":false},{"role":"ra_hieu","accountId":"p1","npc":false,"withdrawn":false,"submitted":true},{"role":"chang_buoc","accountId":null,"npc":true,"withdrawn":false,"submitted":false},{"role":"xe_tai","accountId":null,"npc":true,"withdrawn":true,"submitted":false}],"deadlines":{"roundStartedAtMs":0,"playUntilMs":360000,"deadlineMs":600000},"roundResults":[],"scene":{"containers":[{"id":"r1_c1","size":"c40","from":[-8,0,-5.35],"to":[0,1.39,-5.35],"bay":{"x":0,"z":0,"heading":0,"width":3.7},"exitZ":8},{"id":"r1_c2","size":"c40","from":[-8,0,15.15],"to":[0,1.39,15.15],"bay":{"x":0,"z":20.5,"heading":0,"width":3.7},"exitZ":28.5}],"crane":{"kind":"sts_crane","pivotY":34},"truck":{"tractor":{"x":0,"z":-6.5,"heading":0},"trailer":{"x":0,"z":-8,"heading":0}}},"milestones":[{"kind":"truck_parked","role":"xe_tai","containerId":"r1_c1","atMs":7105,"npc":true},{"kind":"corner","role":"chang_buoc","containerId":"r1_c1","atMs":14763,"corner":1,"npc":true},{"kind":"corner","role":"chang_buoc","containerId":"r1_c1","atMs":22296,"corner":2,"npc":true},{"kind":"corner","role":"chang_buoc","containerId":"r1_c1","atMs":29344,"corner":3,"npc":true},{"kind":"corner","role":"chang_buoc","containerId":"r1_c1","atMs":36789,"corner":4,"npc":true},{"kind":"signal","role":"ra_hieu","containerId":"r1_c1","atMs":43707,"signal":"nang","signalId":"r1_c1_1_nang","npc":false},{"kind":"crane_locked","role":"lai_cau","containerId":"r1_c1","atMs":44457,"npc":true},{"kind":"signal","role":"ra_hieu","containerId":"r1_c1","atMs":51247,"signal":"sang_phai","signalId":"r1_c1_2_sang_phai","npc":false},{"kind":"crane_lifted","role":"lai_cau","containerId":"r1_c1","atMs":51997,"npc":true},{"kind":"signal","role":"ra_hieu","containerId":"r1_c1","atMs":59067,"signal":"ha","signalId":"r1_c1_3_ha","npc":false},{"kind":"crane_placed","role":"lai_cau","containerId":"r1_c1","atMs":66162,"npc":true},{"kind":"truck_left","role":"xe_tai","containerId":"r1_c1","atMs":73777,"npc":true},{"kind":"truck_parked","role":"xe_tai","containerId":"r1_c2","atMs":187849,"npc":true},{"kind":"corner","role":"chang_buoc","containerId":"r1_c2","atMs":195302,"corner":1,"npc":true},{"kind":"corner","role":"chang_buoc","containerId":"r1_c2","atMs":202877,"corner":2,"npc":true},{"kind":"corner","role":"chang_buoc","containerId":"r1_c2","atMs":210624,"corner":3,"npc":true},{"kind":"corner","role":"chang_buoc","containerId":"r1_c2","atMs":217683,"corner":4,"npc":true},{"kind":"signal","role":"ra_hieu","containerId":"r1_c2","atMs":224737,"signal":"nang","signalId":"r1_c2_1_nang","npc":false},{"kind":"crane_locked","role":"lai_cau","containerId":"r1_c2","atMs":225487,"npc":true},{"kind":"signal","role":"ra_hieu","containerId":"r1_c2","atMs":232574,"signal":"sang_phai","signalId":"r1_c2_2_sang_phai","npc":false},{"kind":"crane_lifted","role":"lai_cau","containerId":"r1_c2","atMs":233324,"npc":true},{"kind":"signal","role":"ra_hieu","containerId":"r1_c2","atMs":239664,"signal":"ha","signalId":"r1_c2_3_ha","npc":false}],"qualityEstimate":1,"task":null},"replay":false}}
```

## Exact member input/result cho G6g

`roleJobs` **caller supplied**, ví dụ `{photographer:'chup_anh',guide:'huong_dan'}` chỉ
khi những jobId đó có thực trong tables; không tự tạo job/tour. Generic planner không
suy role→job và không dùng tên ca tàu. `planShipSettlement` mới cấp mapping ca tàu.

Mỗi member: `{accountId,role,npc?,verified,evaluation:{valid,quality,verifiedMinutes,flags?},
xp,hasVenue?,deviceId,afkMs,afk?,withdrawn?,earnedToday,minutesWorkedToday,accountAgeMs,
playedMinutesToday,isMinor,modifiers?}`. Đây là dữ liệu **authority đã xác minh**, không
raw submit. AccountId unique; known nonempty device strings mới được G0 tính bonus.
Missing/unknown device vẫn có thể là người hợp lệ để mean/pay, nhưng riêng người đó
nhận groupRealPlayers=0. Trùng device không tăng n. NPC/invalid/AFK/withdrawn không tăng n.
N_i được tính riêng cho mỗi member và kiểm `economy.groupMoney[min(4,n_i)] === groupMoneyBonus`.
Solo known device n=1. Planner không copy formula và không DB/ledger/fuel debit.

Output frozen `{valid,quality,members,money,jobXp}`; mỗi member
`{accountId,role,jobId,rank,valid,flags,quality,verifiedMinutes,groupRealPlayers,groupBonus,
money,jobXp,talentXpMul,u18Active}`. Empty eligible trả valid:false,q=.8, tổng tiền/XP0.
Member invalid trả money/jobXp0, verifiedMinutes0, vẫn có finite shared quality.
Role key và real accountId trong planner khớp `[A-Za-z0-9_:-]{1,160}`; jobId phải có
trong `tables.jobs.rows`. Modifiers là mảng số hữu hạn không âm, G0 áp cap.
Trong reducer/wire, shiftId/accountId/reqId là chuỗi1–160 UTF-16 code units, không
C0/DEL; role thuộc bốn key cố định, container/signalId chỉ nhận id trong task.
`ctx.roundCount` nội bộ1–256; wire V1 dispatch này vẫn sáu round. Counts khác là
context authority, không nhận từ body create; host phải nâng version wire nếu vượt1–6.
Rank lấy `jobRankState(tables,{jobId,xp,hasVenue})`; `settle` nhận đúng
`evaluation,rank,jobId,modifiers,groupRealPlayers,minutesWorkedToday,earnedToday,
accountAgeMs,afkMs,playedMinutesToday,isMinor`. Share mặc định1.0; không truyền
accountAge/u18 alias, không role-share fraction hoặc multiplier signal vào tiền.

## Nguồn, tuning và giới hạn nghiệm thu

Chỉ dùng packet `G3f-in` đã kiểm SHA256, D5/D7 qua `PORT_DESIGN` trên dispatch,
G3a common/frame/props, private replay G3b/G3c, solver/mesh G5b và economy/rank/settle
G0/G2 thật. Không tải ảnh, âm thanh, thư viện hoặc asset; không chép mã phụ thuộc.
Năm hình tín hiệu là path từ sheet D5, chữ tiếng Việt nằm trong HTML. Bay/lane là
geometry thủ tục gốc; trailer/tractor giữ D7 (deck1,33m, twistlock1,39m) từ builder G5b.
`signalLookbackMs=1500`, `signalFollowMs=2000`, tolerance500ms, NPC7s+jitter<900ms,
takeover>60s, upload grace4phút đều lấy `PORT_DESIGN.tuning.shipShift`. G0 giữ AFK300s.
Quãng tiếp cận8m, cam preview, góc xoay tool/độ nâng diễn hoạt là bố trí task-local,
không phải khảo sát Hoàng Diệu. Cam preview còn tọa độ kỹ thuật cục bộ; I1/H1 phải
chốt với N1/world và D5 trước phát hành. Không đổi table tuning hoặc thông số chủ dự án.

Các điểm sau ghi nhận **G3f ban đầu**; hai lỗi replay đầu đã được G3fFU giải quyết
theo hợp đồng ở trên. Các giới hạn tích hợp/polish còn lại giữ nguyên:

- Lịch sử `chang_buoc`: G3b native bắt thao tác sau `placed`; UNLOAD trước `locked`
  từng bị từ chối/0. G3fFU đã thêm reference nguồn canonical và chứng minh toàn ca.
- `ra_hieu`: G3b chấm cue dự báo trước chuyển động. Với cẩu NPC, log1,25 riêng bị giảm
  khi so chuyển động thực trong `[t−1500,t]`; test riêng giữ bằng chứng này. Chưa chứng
  minh các mức trên ca ghép ở G3f ban đầu. G3fFU đã sửa grade quan sát và thêm bài
  ghép bốn vai đạt1,25/1,025/0,8, đúng cửa sổ quá khứ theo hợp đồng trên.
- Round count đổi được; `containersPerRound` hiện chỉ2, ghim bởi
  `PORT_DESIGN.ownerDefaults.containersPerRound` và guard G3b. Giá trị khác trả
  `unsupported_counts`. Đây là thiếu sót so yêu cầu đổi cả hai default, không phải quyền sửa task G3b.
- Remote crane có nội suy từ milestones. Remote truck/tools đổi pose theo milestones;
  chưa có chuỗi đi bộ/ra hiệu N1 đầy đủ. Host actor hooks và vật liệu được inject; các
  human/NPC body N1 chưa được render/budget trong stage này. Count bên dưới bao gồm
  toàn geometry hiện dựng, kể cả hai tool helper; không cấp quota mới cho N1 sau này.
- Polish G3h: chip D5 cần hình vuông36×36 bên trong target hit≥44px. Hiện chip36px
  cao nhưng rộng theo nhãn; G3fFU chỉ ghi nhận, không đổi glyph/nhãn hay kit chung.
- Camera preview có preset cục bộ; G3fFU blend target/FOV theo aspect stage
  (wide FOV36, portrait FOV48), không đổi dữ liệu G3a. Stripe0,1m/cao2mm, tool offset
  và lift diễn hoạt1m là đề xuất kỹ thuật cục bộ, chưa tập trung trong tuning G3a; không nhận đây là số owner.
  G3a/I1 phải nhận các preset này vào dữ liệu trước phát hành.
- Polish G3g/G3h/I1: shared estimate ban đầu1,00, sau đó dùng kết quả round trước;
  chưa là ước lượng liên tục từ mọi input đang chơi. Nó luôn ghi “Ước tính”, không được dùng để trả công.
- CPU stage dùng kit-port double được G3_RULES cho phép; real G14/G2 adapter, durable
  server, solo/lobby, world anchor và GPU thuộc G3h/G3g/I1/H1, chưa được chứng minh ở đây.

## Browser và ngân sách

Lệnh `node tools/qa/g3f_shots.mjs --out /work/evidence/g3f` dùng đúng installed
`/opt/box/game-shot.mjs`, một Chromium156/SwiftShader duy nhất, service workers bị chặn.
Default `/index.html?quality=lite` vào game, tier0,0 JS/GLB lỗi, không request module/CSS
G3 (`flag-off/summary.json`, `flag-off-network.jsonl`, `flag-off-proof.json`). Không đo FPS. Số đo df/du trước shot đã xem trong thao tác tool nhưng không lưu
thành tệp evidence riêng; chỉ còn số đo capacity cuối, ghi thiếu sót này ở self-review.

Lần chụp đầu exit1: crane portrait có target nhỏ/stage clipped, landscape stage clipped.
Đã sửa selector CSS có `data-ship-role`, chụp lại **mười case trong cùng session đang mở**:
`recapture.json` pass:true,0 errors/denied, đủ1280×720/390×844/844×390,T1/T0,ngày/đêm,
reduced motion, tương tác bốn vai và handoff. Ảnh `final-*.png` đã xem thực tế; session đã
đóng và trả đủ11/11 input/camera lease,0 CSS link/root còn sót. Giữ `shots.json`/`shooter.log`
và ảnh lỗi; không đổi exit của lệnh đầu thành pass. **Acceptance lệnh shooter vẫn FAIL**;
không mở Chromium custom thứ hai để che lần lỗi. Suite G3c/base có thể tự mở browser
nội bộ khi chạy kiểm thử như G3_RULES cho phép.

Sau recapture chỉ sửa rule/replay, timer dùng public round deadline, request-id fallback
và overflow safe stop. Không sửa geometry/CSS/camera nữa. Ảnh ra hiệu/chằng buộc vẫn
hiển thị placeholder timer G3b cũ (366s); timer360s cuối đã có regression Node, chưa
được chụp lại bằng browser. Đây là giới hạn ảnh cuối, không nhận pixel proof cho sửa này.

Count toàn procedural scene hiện dựng, **bao gồm common quay/cargo/crane/tractor/trailer,
bay paint và hai helper tools**; các vai cho cùng maxima (`budgets.json`). Stage dùng
hai đèn stand-in cho world illumination; G3f không tạo đèn job. H1 phải trừ actor N1
vào cùng quota, đặc biệt T0 đã dùng hết10 calls.

| Profile | Calls / cap | Tris / cap | Texture MiB / cap | Particles / cap | Job lights / cap |
|---|---:|---:|---:|---:|---:|
| T3 | 11/60 | 3576/300000 | 0,08334/32 | 0/400 | 0/4 |
| T2 | 11/48 | 3576/220000 | 0,08334/24 | 0/240 | 0/2 |
| T2M | 11/26 | 3088/120000 | 0,08334/12 | 0/120 | 0/1 |
| T1 | 11/18 | 2256/70000 | 0,08334/6 | 0/60 | 0/0 |
| T0 | 10/10 | 2066/25000 | 0,08334/3 | 0/0 | 0/0 |
| g | N/A, no renderer | N/A | N/A | N/A | N/A |

World probe được tái dùng trong cùng session: `diag-reuse.json` có `__hp.diag=[]`,
traffic lỗi0, xe/boat trên nền hợp lệ; kiểm các trường hỗ trợ đạt (`diag-supported.json`).
Stock `tools/diag.mjs` **NOT RUN**: launcher giành gpulock/GPU và không được mở browser
custom thứ hai; quest DOM chưa thu. Guard `node tools/check_herokit.mjs` exit1 do thiếu
committed `audit/herokit_keep_v1.json` trên base. Không chạy generator/sửa world để lách.
`node tools/waterbfs.mjs` chạy một lần, exit0, đủ năm đích tới được; log và PNG ở evidence.

## Kiểm chứng cuối

Bằng chứng ở `/work/evidence/g3f/`; `self_review.md` đối chiếu từng acceptance, không
bỏ cổng FAIL. Baseline đầy đủ `6b19aa831c60b5dada6b9da484059fd2c5184372` được ghim
trước feature; chỉ giữ một worktree `/work/base-G3f`. Attachment hashes và contract gate
đã đạt trước triển khai. Source cuối được ghim trong `final-runtime-sha256.json`.

| Lệnh | Kết quả | Bằng chứng |
|---|---|---|
| `sha256sum -c SHA256SUMS` trong `/work/attach/G3f-in` | PASS, toàn bộ input khớp | `attachment-sha256.log` |
| `node /work/attach/G3f-in/verify_contracts.mjs --requires /work/attach/G3f-in/JOB.md` | PASS 33/33, dùng provider thật | `requires.log` |
| `node /work/attach/G3f-in/run_base_red.mjs G3f /work/repo /work/evidence/g3f` | PASS proof: 6/6 file behavioral đỏ do thiếu module G3f | `base-red.json`, `base-red-verification.json`, `base-red-*.log` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g3f_*.test.mjs` | PASS 29/29, không skip | `focused-final.log` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/*.test.mjs` | FAIL: 937 test, 922 pass, 3 inherited fail, 12 skip | `full-v2.log`, `full-suites.json` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs` | FAIL: 2168 test, 2056 pass, 9 inherited fail, 102 skip, 1 inherited TODO | `full-root.log`, `full-suites.json` |
| `node /work/evidence/g3f/compare_suites.mjs` | PASS đối chiếu từng file/name trên base, 0 new failures | `suite-comparison.json`, `base-full-*.log` |
| `node tools/waterbfs.mjs` | PASS exit0, chạy đúng một lần, năm đích reachable | `waterbfs.log`, `water_debug.png` |
| `node tools/ci_brand_grep.mjs` | FAIL: 1 hit kế thừa ở `js/gfx/profile.js:4`, 77 allowed, 0 stale; base cùng kết quả | `brand-global.log`, `brand-base.log` |
| `node /work/evidence/g3f/brand_changed.mjs` | PASS: quét đủ 20 đường dẫn thay đổi, 0 hit, không thêm exception | `brand-changed.json`, `brand-changed.log` |
| `node /work/evidence/g3f/check_sources.mjs` | PASS `node --check` cho 13 JS/MJS | `node-check.json`, `node-check.log` |
| `git diff --check g3-base` | PASS, không lỗi whitespace | `diff-check.log` |
| `git diff --stat g3-base`; `git diff --name-status g3-base` | PASS phạm vi: 19 A + 1 M handbook, không delete | `diff-stat.txt`, `diff-name-status.txt` |
| `node /work/attach/G3f-in/verify_contracts.mjs --provides /work/attach/G3f-in/JOB.md` | PASS 8/8: 7 runtime exports và standalone marker | `provides.log` |
| `python3 /work/evidence/g3f/report_wire.py` | PASS: đủ request/response JSON cả 8 route khớp fixture/reducer | `report-wire-validation.json` |
| `node tools/qa/g3f_shots.mjs --out /work/evidence/g3f` | FAIL exit1 đầu; recapture cùng session PASS, giới hạn nêu ở trên | `shooter.log`, `shots.json`, `recapture.json` |

Suite v2 cuối chạy sau sửa takeover sticky xuyên round. Suite root chạy sau overflow
safe stop; sửa takeover cuối chỉ chạm module G3f mới chưa nối runtime, được focused và
v2 cuối kiểm. Những lần suite trước được giữ nguyên trong `full-*-first.log` và
`full-v2-before-presence.log`; lần chạy lại có lý do sửa mới trong metadata, không chọn
riêng kết quả xanh. Các skip/TODO không được tính là pass.

Base-red không dùng dependency lỗi làm bằng chứng: mỗi file thiếu chính module G3f;
helper chỉ copy test/JSON. Root node_modules dispatch vắng dù flags --deps both; tạo
thư mục ignored rỗng để helper nguyên bản liên kết, không install/copy/vendor thư viện.
Server deps được cài sẵn. Base rerun dùng cùng loader/deps; không copy runtime G3f vào base.

### Tên lỗi kế thừa chính xác

Mỗi dòng sau được tái hiện bằng cùng file/loader trong `/work/base-G3f`; log base và
log final đều còn nguyên. `suite-comparison.json` có `inherited:true` cho từng dòng,
`newFailures:[]` cho cả hai suite. Dòng cuối là TODO vốn đỏ, không phải failure mới.

| Suite | File | Tên test |
|---|---|---|
| full-v2 | `tests/v2/g3c_layout.test.mjs` | G3c stage rectangles: portrait gauges, four bracket labels, predictor and controls never overlap |
| full-v2 | `tests/v2/migration_220.test.mjs` | migration 220: public, twice, prefix isolation, origins, constraints, cascade and RLS |
| full-v2 | `tests/v2/migration_220.test.mjs` | migration 220: game, twice, prefix isolation, origins, constraints, cascade and RLS |
| full-root | `tests/a9_trees.test.mjs` | J5 corridor sites, all placement records and total TIER 1 triangles retain the base contract |
| full-root | `tests/d5_brand.test.mjs` | all shipped VI/EN keys and text are complete and intact |
| full-root | `tests/e10_hermetic_census.test.mjs` | E10 every pinned Git, host or box input declares its environment contract |
| full-root | `tests/e15_vehicle_lamps.test.mjs` | E15 allowed shader statements are pinned; interfaces and texture reads equal base |
| full-root | `tests/e3b_buildings.test.mjs` | E3b A: toàn bộ hero keep có số phận, không còn mất không giải thích |
| full-root | `tests/gfx_capture_gate.test.mjs` | X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures |
| full-root | `tests/gfx_patch_audit.test.mjs` | X0a all static shader targets exist |
| full-root | `tests/j11_phone_fit.test.mjs` | every J11 CSS rule excludes the desktop HUD |
| full-root | `tests/j12b_spots.test.mjs` | two generator runs produce byte-identical checked-in outputs |
| full-root TODO | `tests/a16a_facade.test.mjs` | facade texture memory acceptance: actual runtime TIER 2-3 must fit 22 MiB |

### Phạm vi và isolation

`static-scope.json` kiểm 2777 executable tồn tại ở base đều byte-identical; đồ thị
boot mặc định 509 node không đổi và không có consumer G3. Các consumer G3 từ base
được liệt kê từng path (17 source, cùng test/shooter/generator liên quan), không miễn
trừ cả parent folder; không có dormant consumer G5/G6 ngoài chúng trên dispatch này.
Flag-off boot thực tế không request port modules/CSS. Disabled constructors có test
zero side effects; không thêm loader, global hook, server, phone hay registry wiring.

Danh sách chính xác (`A` chỉ file mới, `M` chỉ append handbook):

- `M` `KNOWLEDGE.md`
- `A` `css/v2/port/ship_shift.css`
- `A` `docs/G3f_REPORT.md`
- `A` `js/jobs4/port/ship_shift.js`
- `A` `js/jobs4/port/truck.js`
- `A` `js/jobs4/port/truck_props.js`
- `A` `js/shared/v2/jobs/port/ship_settle.js`
- `A` `js/shared/v2/jobs/port/ship_shift.js`
- `A` `js/shared/v2/jobs/port/truck_physics.js`
- `A` `tests/v2/fixtures/g3f_crane.json`
- `A` `tests/v2/fixtures/g3f_truck.json`
- `A` `tests/v2/fixtures/g3f_wire.json`
- `A` `tests/v2/g3f_mount.test.mjs`
- `A` `tests/v2/g3f_replay.test.mjs`
- `A` `tests/v2/g3f_settle.test.mjs`
- `A` `tests/v2/g3f_shift.test.mjs`
- `A` `tests/v2/g3f_truck.test.mjs`
- `A` `tests/v2/g3f_wire.test.mjs`
- `A` `tools/qa/g3f_shots.mjs`
- `A` `tools/qa/g3f_stage.html`

`KNOWLEDGE.md` giữ nguyên toàn bộ bytes của base rồi thêm đúng 8 dòng EOF với một
heading `## G3f (2026-11-06)`, +8/-0. Không sửa dependency, asset, symlink, generated
file hoặc bất kỳ file upstream/denylist nào. Không subagent, install, push/deploy.
Evidence ghi dần, dưới20MiB, audit loại tệp/tên và capacity cuối ở
`evidence-manifest.json`/`disk-final.log`. Feature/bugfix dừng09:19UTC trước cutoff10:30;
phần sau chỉ đối chiếu kiểm thử, tài liệu và commit; hard deadline11:00UTC.

## Bàn giao bắt buộc

- I1: nối opt-in, material/scene/clock/needs/N1 actor/audio/camera/input, manifest và
  G15 eventModifiers qua G0/G2; tập trung các preset kỹ thuật vào G3a tuning. Không cấp
  thêm quota khi lắp N1; T0 hiện hết10 calls. Không dùng CPU frame-time làm kết luận GPU.
- G3g: auth/party + lock/transaction + kind-filtered mixed store, durable create/round
  receipts, rank/account/device context; planner/ledger/XP riêng mỗi round, không dùng
  G2 ordinary finish. Public schema/8route ở marker này; không serialize private state.
- G3h: real G14 port và real G2, solo cùng planner/wallet, lobby poll3s/1s; remount khi
  round đổi, đúng một frame/camera/input lease/recorder; xử lý envelope/retry ở trên.
- G6g: dùng `planMixedSettlement` với own `roleJobs`, member inputs/results chính xác
  ở mục riêng; dùng mixed store do G3g sở hữu, không suy tên vai ca tàu và không chia share.
- G3g/G3h: dùng helper/reference nguồn và grade past-motion G3fFU đã ghi trên;
  không gọi G3b native cho task UNLOAD. G3a/G3b sở hữu giới hạn số container thay đổi.
- G3h/G3g/I1: nối design-token styling và props material factory trong tích hợp;
  G3fFU chỉ ghi nhận, không thay token hay vật liệu chung. N1/remote body, chip D5,
  camera preset tập trung và estimate liên tục còn là polish, không nhận đã hoàn tất.
- H1: real-GPU, N1/appearance, D5 chip36×36, anchor/clearance/survey và phần stock
  diag/quest DOM chưa thu; xem toàn bộ FAIL trong self-review và ảnh gốc/recapture.

## Kiểm chứng G3fFU (follow-up, 06/11/2026)

Baseline hộp `0ca7b99` (nội dung precondition đúng), không có lịch sử merge noibo đầy đủ.
Baseline focused đạt30/30; log `baseline-g3f.tap`. Follow-up chỉ sửa tệp G3f được phép;
G3b byte-identical. Kết quả/bằng chứng mới được tách khỏi bảng G3f lịch sử ở trên.

- `G3F_EVIDENCE=/work/evidence/g3ffu node --import ./tests/net/register.mjs --test
  --test-reporter=tap --test-concurrency=1 tests/v2/g3f_*.test.mjs tests/v2/g3a_*.test.mjs
  tests/v2/g3b_*.test.mjs tests/v2/g3c_crane.test.mjs tests/v2/g3c_props.test.mjs
  tests/v2/g3c_mount.test.mjs`: **94 PASS / 0 FAIL / 3 SKIP** trên97test,
  `focused-final.tap`; riêng G3f33/33PASS,0skip. Ba skip là hai gate input
  `G3A_DESIGN_INPUT` và một gate snapshot `g3-base` chưa có trong hộp; không tính pass.
- `combined-unload.json` lưu nguyên action/log và kết quả round bốn người;
  `combined-signals.json` lưu ba mức và correct-but-ignored. `regression-red.tap` giữ
  lỗi thiếu helper ở baseline; `signals-ignored.tap` giữ lần fixture chọn sai thời
  điểm còn nâng, đã sửa bằng hậu touchdown và kiểm lại, không đổi runtime để lách.
- `verify_contracts.mjs --requires/--provides`:33/33 và8/8 PASS, `requires.log`/`provides.log`.
- `node --check` ba JS/MJS đã sửa, `git diff --check`, scope/protected-byte audit
  PASS. Brand toàn repo vẫn FAIL tại `js/gfx/profile.js:4` (`iPhone`), tệp giữ
  nguyên byte so baseline; không thêm exception (`brand.log`, `brand-inherited.txt`).
  Không chạy lại full root/server hay game-world/GPU: thay đổi chỉ nằm trong G3f
  opt-in và nhóm G3a/b/c/f liên quan đã chạy ở trên.
- Browser: thử `/opt/box/game-shot.mjs` trước; standalone stage không có `__hp`, helper
  exit1 sau5s,0pageerror (`helper-stage.log`, `/work/evidence/shots/g3ffu-stage-helper/`).
  Không giả hook `__hp`. Dùng driver stage `/work/evidence/g3ffu/capture-final.mjs`,
  Playwright installed, Chromium/SwiftShader, service workers block và cache tắt.
  Chỉ một Chrome mỗi lúc. Lượt after đầu dùng cache cũ được giữ ở `after-stale-*`;
  fresh context chụp lại source mới, `capture-final.log`/`after-stage.json`.
- Đã xem PNG trước/sau: truck1280×720 và390×844, crane390×844, signals1280×720.
  0pageerror/console error/request fail,0layout problem, mọi target≥44px, đủ input/
  camera lease được trả,0root/CSS sót (`capture-cleanup.json`). Cẩu portrait giữ
  pill notice dưới gauges; test CSS có sẵn vẫn được chạy.
- Desktop truck stage aspect3,094: FOV48→36, camera[24,22,36]→[16,13,18],
  target[-2,10,5]→[-1,2.5,-5]. Proxy diện tích hộp bao3D truck+active bay chiếu lên
  stage:2,04%→12,65%, toàn bộ ở trong frustum. Proxy này không phải pixel mask hay
  số8% của reviewer. Portrait và camera cẩu local giữ số đo cũ; preset bám bay active.
- **Ảnh `tools/qa/g3f_stage.html` không phải quality baseline:** pixelRatio1,
  không antialias, drawing buffer tối đa960×540, dù screenshot desktop1280×720.
  Kit G14 double, vật liệu preview, không N1/world/GPU thật. Ảnh chỉ chứng minh bố
  cục/framing/chức năng; không suy FPS, chất lượng khử răng cưa hay performance.

STATUS: PARTIAL toàn gói G3f; G3fFU đã xử lý replay UNLOAD bốn vai, grade ra hiệu ghép
và camera aspect. Còn containersPerRound=2, chip36×36, remote/N1, estimate liên tục,
material/token integration và nghiệm thu world/GPU thuộc G3h/G3g/I1/H1 như đã ghi.

## G3fFUFU: camera, occlusion và bằng chứng (06/11/2026)

Baseline hộp `8acb72e` (`base`, lịch sử đã làm phẳng). Đã kiểm đúng precondition:
camera có `blend(24, 20)` / `blend(-2, -3)`, shared export có
`shipStevedoreReplayTask`. Bằng chứng lượt này: `/work/evidence/g3ffufu/`.

- Wide dùng aspect **stage** ≥1,8, camera `[24,15,bay.z+22]`, target
  `[-4,3,bay.z-2]`, FOV32. Hai container nguồn, kể cả hộp xanh bên trái, nằm trọn
  trong frustum. Truck/bay chiếm8,81% AABB chiếu ở đầu vòng; không dùng diện tích
  AABB làm bằng chứng vật thể không bị che.
- Chỉ `xe_tai` / `chang_buoc` ở working view wide có cutaway support thấp của rail
  phía truck x=0 (chân, sill, bogie). G3c batch chúng trong `crane-frame`; G3f lọc
  tam giác vào prefix của **cùng index buffer sở hữu riêng**, đổi drawRange, giữ
  phần trên và rail còn lại. Không thêm mesh/material/draw call; budget vẫn đếm
  bảo thủ toàn geometry. Establishing view và portrait khôi phục index đầy đủ.
- `framing()` trong stage raycast truck/frame thật tại tâm từng pixel drawing
  buffer, kiểm cả tractor lẫn trailer và thứ tự depth; `checkFraming` trong
  `g3f_shots.mjs` làm capture FAIL khi frame che xe, thiếu xe, truck/bay ra ngoài
  khung hoặc container cắt mép. Thêm case `truck-desktop`, `chang-night-desktop`;
  các case parked/lift sẵn có cũng chạy assertion, để bắt gantry di chuyển.
- Portrait390×844 giữ overview FOV48 và support đầy đủ. Stage truck thực tế
  366×394, aspect0,929; nhánh gợi ý aspect<0,8 không áp dụng. Không thêm zoom
  portrait tùy chọn; ảnh đối chiếu giữ cùng framing6,85% cho truck,7,75% cho binding.
- `KNOWLEDGE.md` chỉ thêm kỹ thuật cutaway index có khôi phục và kiểm occlusion;
  không thay G3b, Activities, chess host v1, shared replay hoặc `G3_PORT_WIRE_V1`.

| Stage1280×720 | Baseline: điểm xe bị frame che (tractor / trailer) | Candidate |
|---|---|---|
| `truck-desktop` | 772 / 519; hộp xanh cắt trái/dưới | 0 / 0 trên3083 / 1638 điểm xe; container trọn khung |
| `chang-night-desktop` | 772 / 519; hộp xanh cắt trái/dưới | 0 / 0 trên3083 / 1638 điểm xe; container trọn khung |
| `truck-local-bay` / `bindings-handoff` | không chụp lại baseline hai case này | 0 / 0 cả hai case, kể cả khi gantry đã di chuyển |

Đã xem PNG trước/sau hai desktop trên, portrait và các góc camera thử. Giữ nguyên
hai lần candidate FAIL trong `attempt1/`, `attempt2/`: lần đầu còn far-leg che
trailer khi gantry chạy, lần sau còn118 điểm trailer bị che ở đầu vòng. Các probe
và `tune.log` giữ số đo thô; không bỏ ngưỡng occlusion để làm đạt.

| Kiểm chứng | Kết quả / log |
|---|---|
| `node --test --test-reporter=tap --test-concurrency=1 tests/v2/g3f_replay.test.mjs tests/v2/g3f_mount.test.mjs` | Base và candidate:9 PASS,1 file FAIL do dependency; `baseline-plain.tap`, `final-plain.tap` |
| Cùng hai file, thêm `--import ./tests/net/register.mjs` | Base và candidate:17 PASS /0 FAIL /0 SKIP; `baseline-loader.tap`, `final-loader.tap` |
| `node /work/evidence/g3ffufu/capture.mjs final` |12 stage PASS,0 layout/framing problem,0 pageerror/console error/request fail; `final.json`, `final-shots.log`, `final-*.png` |
| `node /work/evidence/g3ffufu/resize.mjs resize` |6/6 vòng wide→portrait→wide, hai vai ×T0/T1/T3; index portrait khớp từng phần tử với bản đầy đủ, cutaway áp lại,0 occlusion wide; `resize.json`, `resize.log` |

`tests/v2/g3f_mount.test.mjs` **cần `node_modules/three` khi chạy Node trực tiếp**.
Hộp này không có root node_modules; lỗi `ERR_MODULE_NOT_FOUND: Cannot find package
'three'` cũng xảy ra trên base, trước mọi sửa đổi. Không install dependency. Loader
test có sẵn ánh xạ Three sang `lib/` và stub world/device; kết quả17/17 không chứng
nhận scene thế giới. Replay thuần vẫn9/9 khi chạy trực tiếp.

Đã thử `/opt/box/game-shot.mjs` trước: stage standalone không tạo `__hp`, helper
exit1 sau5s,0pageerror (`stage-helper/summary.json`, `stage-helper.log`). Driver
stage dùng Playwright/Chromium cài sẵn, cache tắt, service workers block và chỉ một
Chrome mỗi lúc; import chính `checkLayout` / `checkFraming` từ shooter của repo.
Cleanup final trả13/13 lease input/camera,0root/CSS còn sót, scene chỉ còn hai đèn
preview. Đây là QA stage riêng, không chạy lại default-world boot hoặc suite rộng.

**CPU stage shots không phải quality baseline:** SwiftShader, pixelRatio1, không
AA, buffer≤960×540, G14 double và ánh sáng/vật liệu preview. Ảnh và raycast chỉ
chứng minh framing/chức năng ở các case đã ghi, không chứng minh chất lượng hình
hay performance. **G3h/G3g phải chụp lại trên GPU thật trong scene thế giới thật**,
với G14/material/ánh sáng tích hợp; H1 vẫn giữ nghiệm thu GPU/anchor/clearance.

STATUS: PASS phạm vi polish G3fFUFU; toàn gói G3f vẫn PARTIAL theo các bàn giao
G3h/G3g/I1/H1 ở trên. Portrait zoom tùy chọn giữ nguyên overview.
