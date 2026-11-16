# LT4V4A — nền máy chủ Trận 4v4 Lạch Tray

Base ghim: `bfb6911158eaeba5b8701fcc5e3c05b6c55f5b10`. Nhánh làm việc: `mac/LT4V4A`. Mã triển khai: `d1d4d9a84`, `15d1c7fbf`, `4634468c4`, `805075b6f`, `411926f03`, `32fc42709`, `7275d354e`; commit bàn giao cuối ghi trong lịch sử nhánh. Máy: native arm64, Apple M5 Ultra, Node v24.22.2; TIER không áp dụng cho server bench.

**Chưa đạt cổng bàn giao:** PARTY bị allowlist cũ của `chat.handle` từ chối trước khi tới điều kiện preset được phép sửa. Cờ dịch vụ vẫn mặc định OFF. Báo cáo phân biệt lỗi này với lỗi đã có trên base/Mac; không coi lỗi môi trường là lý do NO-GO của mã mới.

## Phạm vi và quyết định đã áp dụng

- Đã thêm protocol/codec additive, các module thuần dùng chung, reducer lobby, Kéo Co, worker/host/runtime, judging/calibration/autotap, mời/queue/CALL, spectator, settlement/history/praise/erase, voice/SAY isolation, `net.match`, quick.json và load harness. Không có UI người chơi hoặc đồ sân mới.
- D2/R8 thắng yêu cầu tăng proto ban đầu: **PROTO_VERSION vẫn 1**. Không thêm PROTO_MIN, không sửa HELLO hoặc `/v1/join`, không sửa snapshot version. Các id chọn sau khi kiểm tra base: C2S `0x15`, S2C `0x8b`, CAPS `128`, ACTION `50`, EVENT `100`; DACAU2 giữ bit64/actions40–43/events90–94. C2S/S2C/CAPS/ACTION/EVENT mới không enumerable; OP_NAMES ghi tên rõ.
- Yêu cầu “SERVER FIRST rồi client” trong bản đầu đã được D2/R8 thay thế. Không còn ràng buộc thứ tự phát hành do proto; server OFF/old-server không phát proof nên client không hỗ trợ 4v4. Chưa có push/deploy/release hoặc bật cờ.
- `HPW_LT4V4=1` là opt-in; mặc định không worker/hook/route/content read/proof/output và bỏ MATCH_INPUT. `HPW_LT4V4_PENALTY=1` chỉ cho phép nạp mode penalty nếu có; thiếu/null thì unavailable và log, không throw. Không đổi `server/src/config.js`.
- Migration dùng số **248** được đặt trước. MIN_HUMANS là **2 người thật mỗi đội**, theo D3/R10; không dùng mặc định một người của bản đầu.

## A0, mặt bằng và B1

Đã thử đúng `git merge --no-ff fix/LT4V4A0`: ref Mac cũ trả already-up-to-date. Commit kết quả A0 thật `113ee8af89ea3c503e3b0c34e50678579b5cbde6` được merge bằng `54142af29`. Giữ nguyên `field.js` và công cụ B1 từ A0; không dựng lại gói ảnh đã được owner duyệt. Báo cáo A0 kế thừa mô tả gate hầm cũ; quyết định D4 và báo cáo này thay gate đó.

FIELD bằng nguồn `js/lm/lachtray_exterior.js:7–8`; mặt cỏ OSM242712123 thực vẽ qua `tools/gen_landuse.mjs:111–113,145–167` → raster `js/landuse.js:18` → `js/world.js:1001–1011`. Hai cạnh đo được 101,922467 × 66,380108 m, không lấy bounding box đường chạy. D4 chấp nhận đường vòng W: gate→8 ghế **211–217 m**, gate→điểm đọc bảng **229 m**, qua client collision và server Validator thật, landOk/stand-wall/clearance được kiểm tra. Không cắt tường/hầm.

Owner B1 17/11 01:05: đỏ u−23, xanh u+23; bảng bên phải u+7; phương án (b) đủ vạch sân, nét liền khi dựng; Kéo Co cả hai nửa. Dữ liệu A0 đã khớp các câu trả lời này. B2/B3 vẫn phải gửi owner trước bật cờ. Gate shortcut ACTION50 kiểm tra ≤3 m, WALK/RUN, không xe/ghế/trận; serverMove dùng cùng đường CORRECT của platformTeleport, target hữu hạn/landOk/ngoài stand walls. C dùng `net.match.enter()` cho prompt “Vào sân 4v4”. UI prompt thuộc C theo ranh giới không-UI của A. ACTGEAR2 `guide:true` chưa có trong checkout nên chưa có dotted minimap guide.

## Các giá trị [chốt] đã dùng

| Nhóm | Giá trị triển khai |
|---|---|
| Sân/slot | FIELD=(727,33;627,805), th=atan2(−67,03;76,78); halfLength=50,96123355 m; halfWidth=33,19005423 m; 2 slot/channel, u<0/u>0 |
| Cabin/bảng | 4 ghế/đội; global0–3 đỏ,4–7 xanh; ghế0/4 gần hầm là captain; cabin u±23,d44; bảng u7,d45,8,width3,2 m theo gói A0 được duyệt |
| Kéo Co hình học | tâm u∓26,d0; dây16 m; stand đầu3 m, cách1,3 m; vùng22×8 m; vạch±2 m |
| Penalty dự trữ B | goal u∓halfLength; miệng7,32×2,44 m, lưới2 m; area16,5×40,32; goal area5,5×18,32; mark11 m; arc9,15 m; rectangle area+3 m |
| Ghế/foot | ≤2 m từ ghế, cùng channel, on-foot, không vehicle/bench/match; two-way block cấm SEAT/QUEUE; queue random pairing theo age matrix hoặc mutual friend; minor cần ≥480 s playtime |
| Lobby | 1/channel; host đầu tiên và chuyển khi đứng; captain seat0/team; joining countdown tự ready; all-ready countdown10 s, newcomer15 s; cả2 slot bận thì READY/busy |
| AFK lobby | người cuối không-ready khi mọi người khác ready: cảnh báo30 s, đứng45 s, ở cả2/5/8 người |
| Room/invite/CALL | code1000–9999; đóng khi host đứng; mutual-friend/same-channel invite90 s,max3,cooldown10 s; CALL2–4 người cùng party/team,cooldown60 s,max200 gần sân, age/friend/block filter |
| Queue | FIFO≤16; giữ ghế20 s; kiểm lại age/block; on-foot/not-busy/playtime như ghế |
| Runtime | worker20 Hz; players10 Hz; lobby tối đa2 Hz khi đổi + heartbeat2 s; RESULT30 s; giữ slot tới CLOSED; rewards settle ngay RESULT |
| Presence/AFK | proxy ngay conn:close; một cửa sổ rejoin60 s; 59 s phục hồi,61 s left_early; no-input20 s hoặc tapped<30% beats/round → AFK/NPC/0 reward; không còn connected human10 s → abort/free |
| Tug rounds | best-of3; round75 s; rest10 s; marker step0,08 m; lines±2 m; near/hold còn1 m |
| Tug pace | Chậm/Vừa/Dồn=1200/900/700 ms; notice≥2 s, áp dụng ở boundary đầu tiên≥notice; cách đổi≥3 s; mỗi đội có schedule riêng; caller luân phiên human, đổi người khi mất kết nối, NPC nếu hết human |
| Judgement | abs(dt)≤80 ms Chuẩn=1; ≤180 ms Được=0,6; ngoài=0; first-received/player/beat; không còn gap650 ms theo R5; close=beat+580 ms theo R4 |
| Force/stamina | stamina100/round; drains1/3/6 theo pace; unity4 Chuẩn×1,5; exhausted force×0,5 tới≥30; marker±effectiveForce×0,08 |
| Brace | tại beat không kéo, hồi8; chặn mỗi người1/8 hoặc7/40 trong hold zone; max3 beats; beat4+ neither pull/defend tới một beat nhả BRACE; hai đội xử lý đối xứng |
| Tie | hết75 s: marker lean → nhiều Chuẩn → seeded coin |
| NPC | seeded/seat; Chuẩn15%,Được55%,Trượt30%; brace khi stamina<20 đến≥60, vẫn max3; caller Vừa, Dồn khi cách win≤0,8 m và stamina>50, Chậm khi<25 |
| Clock | claim unwrap/clamp[recv−400,recv+30]; sau6 mẫu outlier>120 ms dùng median; judge=recv−Lsmooth−calib; EWMA gain0,05, claim deviation±40 ms, estimate đổi tối đa2 ms/press |
| Calibration | 10 tap×900 ms, bắt đầu sau1 s ở countdown; nhận abs(offset)≤300 ms; median clamp±120 ms, tách touch/keys; cập nhật ngay ghế countdown và lag seed của trận hiện tại |
| Autotap | n≥24; stdev<7 ms hoặc Chuẩn≥90% và stdev<12 ms; clock-snap flag dùng claim variance so với jitter baseline và Chuẩn≥85%; penalty green≥80% là điểm nối B |
| Rate | 6 input/s, burst10; excess drop/count, sustained abuse ghi anticheat; accepted MATCH_INPUT cập nhật activity |
| Spectator | FIELD radius115 m AND bowl/stand footprint; cap150/match; START trước snapshot; 5 Hz, degradeL1+2 Hz; encode một lần/fanout cùng bytes; một AOI query/stream tick |
| Economy | win2000 đ/loss1000 đ; chung cap10000 đ/ngày Asia/Ho_Chi_Minh cho cả2 mode; ≥2 real/team; left_early/AFK/playtime/flagged/aborted0; không talent XP/modifier, không money-out |
| Praise/chat | praise RESULT30 s,≤3/giver,once/target,human/nonself,blocked không nhận; ten fixed quick phrases,3 praise kinds; SAY cả2 chiều/mic/calls tắt trong trận |
| Worker failure | abort/no-pay/persist/unlock; restart1/2/4/8 s capped; >5 failures/min disable; DB/socket ở main, settle async ngoài sim |

## Wire và API cho LT4V4C

`encodeMatchInput`: 16 B = u8 op,u8 kind>0,u16 seq,i32 a,i32 b,u32 tMs. `encodeMatchState`:17+4n B = u8 op,u8 kind>0,u32 matchRef,u16 seq,f64 serverMs,u8 n≤32,i32[n]. Codec là nơi duy nhất đọc/ghi byte; short/trailing/kind0/count>32/nonfinite state bị từ chối, hỗ trợ pooled objects. `wire.js` có pack/unpack cho đủ12 M4_OUT và low32 unwrap.

LOBBY14 vals; START13; TICK/SPECTATE≤24 (tug19); EVENT event+args; RESULT11; PRAISED1; INVITE3; CALL2; QUEUE_TURN2; REJOIN_OFFER3; CALIB_START3. Tug19 theo thứ tự: round,roundsR,roundsB,markerMm,roundEndLo32,paceR,paceB,nextPaceR,nextPaceB,nextAtR,nextAtB,segT0R,segT0B,segBeatR,segBeatB,staminaPacked,judgPacked,callerSeatR,callerSeatB. Reinterpret low clocks/masks unsigned sau i32 decode. RESULT reward−1 tới EVENT REWARD15.

```js
// Chỉ opt-in khi cờ client của C đang bật.
net.match.enable(); // hoặc createNet deps.match4v4=true
net.match.supported(); // proof EVENT.M4_CAPS, không phải chỉ CAPS ACK/WELCOME
net.match.send(kind, a = 0, b = 0, domEvent = null); // bool, truyền DOM event ở arg4
const off = net.match.on(msg => { /* {t:'match',kind,matchRef,seq,serverMs,vals} */ });
net.match.serverNow(); // epoch ms
net.match.rttMs();     // median RTT đã đo
net.match.enter();     // ACTION50, server validate tại cổng
off();
```

Client tự tăng seq/wrap16; tMs dùng event.timeStamp→performance.timeOrigin→server clock rồi low32, không chờ frame. `supported()` cần online/live và proof hiện tại; welcome/resume reset proof. Không tải UI/content/bit M4 ở default client; solo không thêm import net.

Mode interface cho B trong `modes/index.js`: `{id,modeId,inputs:Set,create({seed,seats,slot,startAt,rules})}` → `{input(seat,kind,a,b,tJudge,meta),tick(now),snapshot()->number[≤24],drainEvents()->[{to,vals}],phase(),result()->null|{winner,score,perSeat},toNpc(seat),toHuman(seat)}`. Mode không liệt kê input thì drop. `placement.js` cung cấp stand/exclusion rectangle ban đầu theo tug/penalty; B sở hữu order/role moves tiếp theo.

Settlement một db.tx/match: match/player receipt, account locks theo thứ tự ổn định, sum `wallet_ledger.source='match4v4'` theo `(created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date`, grant=min(result,10000−earned), idempotency `m4:<matchId>:<accountId>`, profile plays. Praise ghi riêng trong cửa sổ, CLOSED chỉ release. History auth như life, own last20; test21 trận + trận người khác xác nhận LIMIT/order/ownership. Erase bỏ profile/praise hai chiều và ẩn account/net của player row.

## Kiểm thử và bằng chứng

Mọi log bên dưới nằm trong `/Users/macstudio/hp-world-work/jobs-out/LT4V4A/`. Các test mới `tests/match4v4/a_*.test.mjs` tự nạp register ở câu lệnh đầu; repo imports sau đó là dynamic.

| Gate | Kết quả / log |
|---|---|
| Shared + proto mismatch/old-server/quickpanel, plain | 47/47 — `focus-plain.log` |
| Cùng nhóm với preload register | 47/47 — `focus-register.log` |
| Server m4, PGlite + gateway bytes | 10 đạt/1 lỗi PARTY guard — `server-final-natural.log` và `server-register.log` (plain/preload); tiến trình tự thoát, không `--test-force-exit` |
| A0 field/D4 | 9/9 — `final-field.log`; original tunnel cases2 lỗi ở `a0-before.log`, detour xanh ở `a0-after.log` |
| NX112 đối chứng nguồn cố định | 6/6 — `nx112-current.log`; hai lỗi selector là source-dirty trong lúc sửa, không phải base/env |
| Existing CAPS regression | 17/17 — `caps-final.log`; đã sửa opt-in client gây2 lỗi ở lượt selector ban đầu, không đổi oracle |
| NQ byte-pin oracle | 26/26 cả plain/preload — `oracle-nq-plain.log`, `oracle-nq-register.log` |
| Fails-on-base mới | `a_wire`3/3 assertions đỏ trên base: thiếu CAPS/encoder/wire; xanh trên code mới — `fails-on-base.log` |
| npm server test | 3984 tests:3971 đạt,5 lỗi base/env,8 skip,0 cancelled — `server-regression.log`; exit1; danh sách được chụp trước khi thêm m4 tests, đã chạy m4 riêng; không chạy full suite repo |
| Content/JS text/brand CI | cả3 exit0 — `i18n-content.log` (167 finding được baseline cho phép), `i18n-js.log` (9036 finding đã có), `brand.log` (0 content hit) |
| diag | TIER3, ANGLE Metal Apple M5 Ultra,0 JS/invariant error; hpReady9308 ms/start10790 ms — `diag-local.log`; localhost ephemeral, gpulock, không fetch mạng ngoài |
| waterbfs | pass — `waterbfs.log` |
| planBuild | default và phocang errors=[]; quick.json1102 bytes nằm trong cả hai plan — `plan-current.log` tại32fc42709; không tạo/deploy Pages |
| Worker/lifecycle | real worker busy/crash/restart,6 crashes→disable,16-match golden replay; RESULT→REWARD<2 s,START voice.leave đủ4 human; calibration/current match,caller handoff,RESULT slot locks và stop sau khi socket đóng/late receipt sau erasure có regressions |

Seeded gates: mixed(2good+2NPC vs4NPC),300 matches: median round23,2 s,timeout0%,win100%; good4 vsNPC4 win100%/300; good mirror2000 matches red50,3%; strategy vsalways-Vừa win93%/300. Step0,08/drains1,3,6 không tune. NPC mirror100 matches median75,62 s,timeout99,6% là **informational theo R7**; good mirror timeout97,16% cũng được ghi, không giấu. Human N(0,25 ms)0/10000 flagged; bot N(0,3)10000/10000 flagged. Clock snap perfect honest61,41%/snap61,14%; green-window gate cũng tăng<5%; transit150 ms+jitter40 ms trong2% zero-lag — `final-plain.log`.

Lệnh đã chạy (timeout 10800 s, lớn hơn mức 90 phút bắt buộc), exit1:
~~~sh
timeout 10800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base bfb6911158eaeba5b8701fcc5e3c05b6c55f5b10 --run
~~~

~~~text
TEST_SELECT pass=10532 fail=31 files=883 ms=5647692 skip=52
~~~

Selector báo full=no;44 files changed ở thời điểm chụp danh sách,884/1928 được chọn;883 file thực chạy sau1 DARWIN_SKIP. Đã chờ slot36098 ms. Không chạy full suite repo. Log nguyên vẹn: test-select.log / test-select.stderr. Các thay đổi/test thêm sau khi selector bắt đầu đã chạy focused trên nguồn hiện tại; không gọi lượt selector này là xanh.

Trong 16 tệp đỏ:

- Hai client CAPS tests (channel_ui/social_client) đã sửa opt-in giữ byte cũ, chạy lại17/17; không sửa oracle.
- NQOD4 byte pins cập nhật đúng D2/R8, chạy lại26/26 cả plain/preload; chi tiết ở Test oracles updated.
- NX112 có2 assertion “worktree sources must equal the tracked Git blobs”,35≠0, do chính job đang sửa settle.js trong lượt selector. Đây là nhiễu từ việc sửa nguồn cùng lúc, **không phải base/env**. Sau commit7275d354e, giữ nguyên nguồn và chạy lại nguyên file:6/6,84474 ms, nx112-current.log.
- m4_gateway còn lỗi PARTY như mô tả bên dưới. Worker leak của lượt cũ đã sửa; các assertions hiện tại chạy lại11 test server,10 đạt/1 lỗi PARTY, tự thoát cả plain/preload.
- 11 tệp còn lại có đối chứng base/env ở bảng dưới; không sửa assertion hay code của các feature đó.

## Phân loại các lỗi có sẵn

| Test/nhóm | Đối chứng base ghim |
|---|---|
| npc4_gpulock queue default250≠3000; NX86 | `base-env.log`: cùng default mismatch / thiếu Linux prctl |
| V2 G5b geometry snapshot | `base-env-g5b.log`: cùng sai khác dấu phẩy động ~2e−16 |
| I1e /proc cleanup | `base-env-i1e.log`, `base-env-server.log`: thiếu `/proc`; fixture có thể giữ con trên Mac |
| NX07/NX75 lifetime | `base-env-lifetime.log`: cùng thông báo Linux /proc+prctl hoặc startup boundary không đạt |
| NX76 | `base-env-nx76.log`: cùng thiếu `/opt/box/game-shot.mjs` trước khi mở browser |
| Pages CDE provenance | `base-art-oracle.log`: đọc chính blob base, portrait10650 bytes nhưng oracle/provenance42648; không sửa art/oracle không liên quan |
| Server I1a reopen | `base-env-server.log`: cùng thiếu `/work/i1a-restart-*` |
| Server NX140 (3 lỗi ở npm,1 ở selector) | `base-env-server.log`: cùng resource-baseline child-rss-ceiling / không tới marker, arm64 |

Không bỏ test browser do giới hạn gate Node của A: selector đã chạy nguyên nhóm hiện hữu; fixture browser phụ thuộc `/opt/box` được thử và thất bại như base trước launch. diag riêng chạy headless Metal thật. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là dòng base/env do selector chủ động bỏ test `/proc` không an toàn; laptop CI chạy lại trên Linux.

Hai fixture I1e của chính job giữ child trên Mac đã được thu hồi sau khi kiểm tra ancestry về shell của job và cwd worktree/jobs-out; bằng chứng `owned-fixture-cleanup.json`.

Lượt selector đầu bị giữ ở m4_gateway sau các assertion bởi lỗi stop hook của chính mã mới: app.stop đóng socket trước, abort cleanup gọi serverMove/CORRECT qua conn=null, exception bị app.stop ghi log rồi giữ worker. `stop-before.log` tái hiện lỗi; `32fc42709` chỉ move session còn active/conn, vẫn clear flags cho limbo, stop idempotent và terminate worker trong finally. `server-final-natural.log` kiểm tra app.stop thật không lỗi và host live=false; kết thúc tự nhiên sau khoảng12,3 s. Đã SIGTERM đúng ba tiến trình cũ của job (selector leaf67452, bench19720/54694) để bỏ worker chạy mã cũ; từng PID được kiểm lại start time, ancestry→38468 và cwd nằm trong worktree ngay trước signal; `owned-m4-cleanup.json`. Selector tiếp tục sau file cũ; không tính file bị signal là một lượt xanh. Không signal process của job khác, không free port hoặc xóa temp của job khác.

Đã sửa thêm race của chính mã mới trong `7275d354e`: receipt/calibration từ worker đến sau erasure có thể ghi lại account_id/net/profile. `erase-race-before.log` chứng minh cả3 dữ liệu được khôi phục sai; account FOR UPDATE + active check nay giữ player anonymous/net={} và bỏ late calibration. Ca PGlite trong `server-final-natural.log` đạt, cùng các gate reward/cap/erase/history cũ. Đây là sửa thuộc WRITE_SET, không phải lỗi base/env.

## Load bench

Harness PGlite memory, real gateway HELLO proto1 + CAPS128/proof + MATCH_INPUT bytes, worker thật; 1200 walker đều còn kết nối,300 spectator fixture/match,8 player/match,Dồn. Baseline giữ cùng6 nhóm crowd/player fixture để so incremental work. Fixture capacity được tăng riêng để chứa crowd;3 channels là tối đa cấu hình thực,6 matches là gate R13;8/16 chỉ headroom override4/8 channels. Mỗi case60 s; không GPU, TIER n/a. Không đo được mạng4G thật; lagMedian/lagP90/jitter lưu trong player.net cho owner play test.

Lượt cuối bench-shutdown.json / bench-shutdown.log, chạy trên 32fc42709, exit0 và tự dừng sạch:

| Trận | CCU | sim p95 ms | sim p99 ms | worker p99 ms | event-loop p99 ms | RSS MiB | tổng B/s | M4 B/s | Chuẩn/judged | degrade |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 0 | 3048 | 17.791 | 18.964 | 0.061 | 18.170 | 1520.9 | 4064318 | 2570 | n/a | 0 |
| 2 | 3048 | 17.658 | 18.871 | 0.147 | 17.924 | 1806.4 | 4078442 | 112159 | 1344/1344 | 0 |
| 6 | 3048 | 17.019 | 18.921 | 0.277 | 18.563 | 1930.8 | 4434307 | 370028 | 4080/4080 | 0 |
| 8 | 3664 | 20.240 | 22.975 | 0.324 | 18.711 | 2507.4 | 4026480 | 255748 | 5440/5440 | 1 |
| 16 | 6128 | 35.804 | 40.388 | 0.566 | 20.464 | 4349.6 | 3023012 | 514264 | 10752/10752 | 2 |

Gate tại6 trận: Δsim p95=-0.771458 ms (≤+1), Δp99=-0.042709 ms (≤+2); worker p99 mọi case<5 ms; mọi tap bot judged là Chuẩn. Tất cả4 gate trong JSON là true. Mức8/16 dùng channel override và đạt degradeL1/L2; đây là dư tải, không phải mức được phép bật trên cấu hình3 kênh.

Giữ giới hạn của phép đo trên Mac dùng chung: lượt trước bench-final.json có6 trận Δp95=+1,124959 ms, Δp99=+2,257375 ms (vượt), và2 trận1344/1360 Chuẩn (98,8235%). bench-confirm.json sau đó đạt tất cả gate; lượt cuối ở bảng trên cũng đạt và không còn worker leak. Chưa chứng minh được nguyên nhân dao động/lần chấm không-Chuẩn trước; không gọi đây là chứng nhận hiệu năng ổn định. Harness nay giữ nonPerfect diagnostics để điều tra nếu owner tái hiện. Không lấy các lần trước bị signal vì stop-hook leak làm bằng chứng shutdown xanh.

## Test oracles updated

| File:dòng hiện tại | Trước → sau | Căn cứ |
|---|---|---|
| `tests/lt4v4a0_field.test.mjs:207` (cũ181) | yêu cầu không có vật cản xuyên W/tunnel centreline → BFS gate→từng8 ghế theo đường vòng, mỗi bước qua client collision và server Validator, báo path length | D4 17/11 00:50 bỏ through-tunnel gate; không sửa hình học |
| `tests/lt4v4a0_field.test.mjs:211` (cũ187) | ray tunnel không được có back wall → BFS tới board approach, pin board u7/red−23/blue23 | D4 + owner B1 answers 17/11 01:05 |
| `tests/nq/nqod4_look.test.mjs:25` | protocol SHA `a987a37902f92f245d9190dee2d54165457ea6d1acc9712100b576e064dd1b63` → `dc06c585988380f8724ee801702d57689fb2c60f169f370a5f17680e98089151` | D2/R8 bắt buộc additive opcode/CAPS/proof; ngoại lệ TEST ORACLES OUTSIDE WRITE_SET 14/11 |
| `tests/nq/nqod4_look.test.mjs:26` | codec SHA `e4f884180170b07bb3f9f38b5bd347b6d698f3d25eb5f2826a5d48cde28ae68b` → `b5ae8660f9484946f2a55249e9828c8eed3f3adfab057ad1c575123f63e56541` | cùng quyết định; chỉ hai hash, roleplay pin và mọi assertion khác giữ nguyên |

## Incidental

Không có census/registry incidental edit ngoài WRITE_SET. `docs/LT4V4A0_REPORT.md`, field, B1 tool và A0 tests là nội dung prerequisite merge đã được chỉ định; không phải sửa stadium art. Hai regex subtraction pages và một include glob là thay đổi đã được task chỉ định. Không đổi ASSETS_SHA, global quickchat44 câu, mapdata hoặc tài năng.

## Chặn tích hợp và việc owner/C/B cần làm

Authorization của task chỉ cho sửa **một điều kiện preset ở chat/index.js:762**, đã sửa. Allowlist ở **chat/index.js:729** vẫn chỉ nhận SAY/BENCH/DM nên PARTY đã được route/validate vẫn nhận CHAT_REJECTED `[8,0]` (CHANNEL). Test end-to-end giữ đỏ, không skip; route/deliver component đã xác nhận u16 nhận đúng đội/caps/block/shadow. Patch guard một dòng cụ thể nằm `party-channel-guard.patch`, chưa áp dụng vì ngoài enumerated lines.

REPORT cũng cần integrator cho phép nối private PARTY context: `insider()` quanh224, target-null chatRef quanh853 và preset-report counting quanh886 chưa biết PARTY/ten match phrases. Chỉ nới guard một dòng chưa đủ hoàn thiện contract REPORT/privacy. Không lách bằng log sang SAY/BENCH hoặc bypass moderation. Đã nêu câu hỏi xin mở phạm vi; chưa có câu trả lời. Đây là phạm vi do task/CONTRACT quy định, không phải automatic approval-review rejection.

Owner/C/B checklist bàn giao: giữ≥2 real/team cho reward (xin owner xác nhận), talents OFF hay frozen giống club (hiện OFF/no XP; XP cũng cần owner trả lời), playtime kick hiện0 reward (xin chốt), B2/B3 đúng vị trí B1 trước bật cờ. C sửa guide “còn3 m”→“còn1 m”, dây mỗi nửa, brace phải nhả một beat, proxy khi disconnect, age matching, reward/AFK/flagged, result Block ACTION.BLOCK_PLAYER; tên en dùng “Rope Pull” theo R20 và kiểm name collision. C sở hữu UI prompt ở cổng, guide/HUD/chat bubbles/feed; B sở hữu penalty mode/goal/net/full solid markings.

STATUS: NO-GO: PARTY/chat REPORT integration exceeds the enumerated chat edit authorization
