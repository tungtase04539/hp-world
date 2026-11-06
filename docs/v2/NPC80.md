# NPC80 engine (G12c)

NPC80 converts the 80 immutable G13a profiles into G0 records, resolves their semantic places through generated lookup tables, and evaluates positions and relationships with shared pure rules. The production server entry is only `server/src/game/v2/features/npc80.js` (owner G12c), discovered by G0c when enabled. G0cT is required. The original BUILD_PLAN extension authorizes the two new pure files `npc80/convert.js` and `npc80/rel.js`, plus this drop-in adapter. D4 assets, XB7 materials, G14/D1 visual styling and G18 scene playback remain separate packages.

## Conversion boundary

`fromInterim(profile,indexRow)` returns a deeply frozen record or `{error:{field,value,reason}}`. It requires both matching rows 1–80 and `npcId(profile.id) === indexRow.id`, delegates job conversion to `fromInterimNpc`, and accepts only `validateNpc(record) === true`. Malformed knows arrays, NPC references and bilingual labels fail before G0 can retain nested rule-error values. Inputs remain unchanged. Runtime records omit `lines`, `relLines`, and `giftLines`; `record.text.file` and `record.text.lineIds` identify the immutable author text. No dialogue is copied to generated content.

| Author/index field | Runtime mapping |
| --- | --- |
| `row`, `id` | Exact joined row and `npc.nNN_slug`; never `npc.slug` |
| Index `legacyIds`, `legacyRefs` | Index wins over prose `legacyHint`; `voice_role` refs never become NPC entity aliases |
| `jobLink` | G0 `INTERIM_JOB_IDS`; null stays null; unknown mapping fails |
| `schedule` | Sorted 0–24 intervals; split midnight; reject overlap; nearest authored home fills genuine gaps and records every fill |
| `place`, home/work | G0 semantic anchors stay intact, with `pos:null`; generated `anchors.npcs[id]` is a separate coordinate lookup |
| `voiceRole`, accent, ageBand, gender | Retained author values; no voice assets or new audio |
| `likes`, `dislikes` | Retain tags, VI/EN labels and `giftKind`; server never trusts client classifications |
| `lookKitId` | `null`, existing neutral humanoid placeholder |
| authored text | Source path plus stable authored line IDs, used by H2 later |

All 80 profiles convert cleanly; no author exception and no schedule gap fill. No shift-rotation rule ships upstream, so none is invented. n34, n45, n46, n52, n54, n60 and n72 retain their authored night/alternate windows. `gameDay mod k` remains a possible future proposal only for genuinely alternate shifts.

The complete job mapping used by this content is below. Identity rows share the same spelling; the two upstream aliases are `huong_dan_vien → huong_dan` and `xe_tai_cang → xe_tai`.

| Canonical NPC ID | Interim jobLink | G0 jobLink |
| --- | --- | --- |
| `npc.n01_linh` | `huong_dan_vien` | `huong_dan` |
| `npc.n02_chi_thao` | `null` | `null` |
| `npc.n03_bac_truc` | `null` | `null` |
| `npc.n04_chi_mai` | `nghe_si` | `nghe_si` |
| `npc.n05_co_ba` | `null` | `null` |
| `npc.n06_anh_phuc` | `chup_anh` | `chup_anh` |
| `npc.n07_bac_toan` | `null` | `null` |
| `npc.n08_minh` | `huong_dan_vien` | `huong_dan` |
| `npc.n09_co_nu` | `banh_da_cua` | `banh_da_cua` |
| `npc.n10_bac_tu` | `null` | `null` |
| `npc.n11_bac_nghiem` | `giao_hang` | `giao_hang` |
| `npc.n12_chi_hong` | `ca_phe` | `ca_phe` |
| `npc.n13_anh_quang` | `null` | `null` |
| `npc.n14_co_dieu` | `huong_dan_vien` | `huong_dan` |
| `npc.n15_ong_son` | `null` | `null` |
| `npc.n16_hieu` | `giao_hang` | `giao_hang` |
| `npc.n17_chi_lan` | `null` | `null` |
| `npc.n18_chu_tam` | `xe_om` | `xe_om` |
| `npc.n19_vy` | `chup_anh` | `chup_anh` |
| `npc.n20_ba_quynh` | `null` | `null` |
| `npc.n21_chi_yen` | `tra_da` | `tra_da` |
| `npc.n22_chu_loc` | `ngu_dan_song` | `ngu_dan_song` |
| `npc.n23_co_thoa` | `ban_hang_cho` | `ban_hang_cho` |
| `npc.n24_co_ngan` | `ban_hang_cho` | `ban_hang_cho` |
| `npc.n25_bao` | `null` | `null` |
| `npc.n26_di_hanh` | `null` | `null` |
| `npc.n27_chu_dung` | `sua_xe` | `sua_xe` |
| `npc.n28_chi_nga` | `banh_mi_que` | `banh_mi_que` |
| `npc.n29_ong_mui` | `null` | `null` |
| `npc.n30_thu` | `null` | `null` |
| `npc.n31_bac_hai` | `null` | `null` |
| `npc.n32_anh_cuong` | `null` | `null` |
| `npc.n33_co_hoa` | `ngu_dan_song` | `ngu_dan_song` |
| `npc.n34_tien` | `ngu_dan_song` | `ngu_dan_song` |
| `npc.n35_ba_lieu` | `phu_bep` | `phu_bep` |
| `npc.n36_chu_phong` | `null` | `null` |
| `npc.n37_ong_khai` | `null` | `null` |
| `npc.n38_ngoc` | `chup_anh` | `chup_anh` |
| `npc.n39_chu_tho` | `boc_xep` | `boc_xep` |
| `npc.n40_ba_nam` | `null` | `null` |
| `npc.n41_co_man` | `null` | `null` |
| `npc.n42_anh_hien` | `null` | `null` |
| `npc.n43_chi_binh` | `giao_hang` | `giao_hang` |
| `npc.n44_chu_lam` | `xe_om` | `xe_om` |
| `npc.n45_anh_dat` | `taxi` | `taxi` |
| `npc.n46_chi_hue` | `null` | `null` |
| `npc.n47_kien` | `nghe_si` | `nghe_si` |
| `npc.n48_co_oanh` | `ca_phe` | `ca_phe` |
| `npc.n49_ong_luan` | `sua_xe` | `sua_xe` |
| `npc.n50_xuan` | `null` | `null` |
| `npc.n51_chu_thang` | `boc_xep` | `boc_xep` |
| `npc.n52_bac_bay` | `null` | `null` |
| `npc.n53_anh_manh` | `lai_cau` | `lai_cau` |
| `npc.n54_chi_trang` | `hoa_tieu` | `hoa_tieu` |
| `npc.n55_anh_vinh` | `tho_han` | `tho_han` |
| `npc.n56_chi_duyen` | `phu_bep` | `phu_bep` |
| `npc.n57_tung` | `xe_tai_cang` | `xe_tai` |
| `npc.n58_co_bich` | `null` | `null` |
| `npc.n59_ong_long` | `null` | `null` |
| `npc.n60_sang` | `boc_xep` | `boc_xep` |
| `npc.n61_co_kim` | `nem_cua_be` | `nem_cua_be` |
| `npc.n62_ong_nam_dinh` | `null` | `null` |
| `npc.n63_ha` | `null` | `null` |
| `npc.n64_bac_bang` | `null` | `null` |
| `npc.n65_my` | `null` | `null` |
| `npc.n66_anh_quoc` | `sua_xe` | `sua_xe` |
| `npc.n67_chi_tra` | `null` | `null` |
| `npc.n68_hung` | `null` | `null` |
| `npc.n69_ba_sen` | `null` | `null` |
| `npc.n70_cu_thinh` | `null` | `null` |
| `npc.n71_chi_phuong` | `phu_bep` | `phu_bep` |
| `npc.n72_hoang` | `null` | `null` |
| `npc.n73_ong_trung` | `null` | `null` |
| `npc.n74_hau` | `null` | `null` |
| `npc.n75_co_dao` | `null` | `null` |
| `npc.n76_khang` | `null` | `null` |
| `npc.n77_chi_loan` | `null` | `null` |
| `npc.n78_tri` | `null` | `null` |
| `npc.n79_ong_bon` | `null` | `null` |
| `npc.n80_khoa` | `null` | `null` |

## Generation and schedules

Run `node tools/npc80_paths.mjs` twice and hash both outputs. Only `content/v2/npc80/anchors.json` and `paths.json` are generated, never hand edited. Envelopes contain `version:1`, `owner:"G12"`, and `generator:"tools/npc80_paths.mjs"`; G12c is the run/adapter tag. Sorted author/index order, deterministic ID hashing, stable graph iteration and four-decimal coordinate rounding produce identical bytes without timestamps or machine paths.

The usable disc is `BUILD_RADIUS - 12 = 1588 m`. Resolution prefers a usable G0 place position, then a safe footway/kerb within 60 m of the named zone landmark, then a deterministic connected safe fallback seeded by NPC ID. Homes choose a separate building-edge point near a zone landmark; this is a grey-box residential proxy, not an authored parcel certification. Compact connected components may use 1.5 m rather than 8 m home/work separation. Fallbacks and the missing authored residential parcels must be reviewed by D7/G15; semantic labels are never rewritten to claim measured homes.

K1 uses opera/quanhoa/lechan/dennghe/rap78/thptnq; K2 cathedral/museum/nhnn/postoffice/ubnd/bridge_hvt; K3 market/lake/dentamky/thcstp; K4 bridge_binh; K5 station/nhaken; K6 port; K7 dinhhk/chuahang; K8 viettiep. A real dry/wet lookup is generated for each block. Shelter/indoors uses a reachable safe building-edge point within 12 m; home rain uses that NPC's home; same rain keeps the point. A building edge is a shelter proxy, not a new interior scene.

Current output: 221 distinct main places plus 120 rain shelters = 341 points; 546 cached routes; paths 153,776 bytes. Rule 1/2/3 counts are 0/121/100. There are no unresolved safe routes/shelters and no routes requiring more than twice proposed walking speed. `anchors.findings` lists every rule-3 anchor, distance, landmark and reason, and all 89 dry block transitions without explicit authored commute. The evidence copy `generated_findings.json` expands those lists for review.

The walking navigation graph derives from `buildRoadGraph(ROADS_DT,{radius:1588,margin:0,includeFootways:true})`. It samples real footways and both kerbs at at most 2 m intervals; every connection is checked for terrain, building/landmark footprint, railway/carriageway clearance. It uses waterbfs's terrain depth threshold (`groundHeightNoDeck >= -0.8`) plus conservative `waterSD >= 1.2`, and a 0.25 m segment sampling step. Dijkstra finds the shortest route on this certified walking subgraph. Douglas–Peucker simplification at 1 m rechecks every shortcut for safety. Routes retain cumulative lengths and source road-edge IDs; unsafe disconnections throw instead of drawing a straight line. Decoded raw RB footprints are deliberately conservative (including some runtime-cleared footprints), so fallback points may be farther from a landmark than its rendered courtyard; this is reported as placement uncertainty for D7 rather than weakening clearance checks.

`npcStateAt(record,anchors,paths,time,{raining:false})` returns `{blockIndex,activity,anchorId,x,z,face,moving,talkable,atWork,offHours,nextOpenGameHour}`, or `{ok:false,code:"NPC_STATE_UNAVAILABLE"}` for invalid input. `npcsNear(records,anchors,paths,time,x,z,r,opts)` returns frozen distance-sorted `{id,distance,state}` rows. Neither samples time, weather or randomness.

The time input is exactly `{...gameTime(instantMs),hourFloat:gameHourFloat(instantMs)}`. `gameTime.phase` is a string, not movement progress. The day is 7,175 real seconds. Every adapter uses this formula; online uses synchronized `net.weatherClock().now`, solo uses injected UTC milliseconds. Within each client update/frame all evaluated actors share one instant. Explicit commute interpolates from the preceding block's endpoint across the entire commute block, arriving at its end. For 89 transitions lacking commute, a deterministic access leg begins inside the destination block at proposed speed, without moving its authored work/sleep boundary. Sleep is never talkable even during that access leg; work windows and server quest hours are unchanged. This access-leg policy is a G12 proposal, recorded rather than silently modifying content.

Walking speed 1.3 m/s and transport-role speed 6 m/s are proposals. Fixed-weather paths meet continuously at all boundaries and day wrap. Weather selects dry/wet data directly; there is no animated weather transition or per-client transition memory. A future animation must carry a shared injected transition instant. Client rain reads `weather.current.precipitation > .15`; server weather is injected and the existing production worldclock currently reports clear. I1/G15 must provide one authoritative weather snapshot before claiming online visual rain parity.

## Relationship rules and receipts

`applyRelEvent(state,{kind,npcId,gameDay,vnDay,giftTag?,completionId?},record)` returns frozen `{state,gained,reason}`. Invalid input returns the original state with zero gain and a reason. It delegates G0 gains/thresholds/caps; `buy` maps to G0 `purchase`, `event` to G0 `help`. Favour/event require durable completion identity; buy may carry one. State retains all `talkDays`, `purchaseDays`, `giftDays` and completion identities, with no absence decay. The server/solo adapters add request receipts rather than relying on only the latest-day SQL columns.

| Action | Owner gain | Cap / proof |
| --- | --- | --- |
| talk | +2 | Once per game day and NPC; authoritative talkable proximity |
| buy | +1 | Three per game day and NPC; trusted durable purchase/NPC attribution |
| favour | +10 | Once per durable completion |
| liked gift | +6 | One consumed owned shop item, once per VN calendar day/NPC |
| street help | +8 | Once per durable help completion |
| neutral gift | +1 proposal | Same VN-day slot; pure extension only |
| disliked gift | 0 proposal wording; G0 consumes slot | Same VN-day slot; never a second liked gift that day |

`relLevel(points)` retains Lạ 0 / Biết mặt 20 / Quen 60 / Thân 140 / Tri kỷ 260. `discountPct(level)` returns 5 from Quen. `unlocks(level)` returns `{usesName,tinPho,favours,story,phone,title,helper,meetings,personalItemOrDish}`. Biết mặt enables name/last-job context when the host supplies them. Quen enables news/favours/discount; Thân enables story/meetings/messages; Tri kỷ enables title/item-or-dish/helper eligibility. These are flags, not G8 hiring or G18 scene execution. No unsupported absence decay or point decrement exists.

`227_npc_rel.sql` owns only `v2_npc_rel` and `v2_npc_rel_receipts`, with accounts CASCADE FKs, nonnegative points, buy count 0–3, PK/unique receipts, JSON object constraints and RLS. The existing runner installs FORCE RLS and server-only policies in game schema and applies missing 227 even when 231 is already installed. It does not ALTER legacy tables or renumber migrations. PostgreSQL account `FOR UPDATE` serializes all changes; every query inside a transaction uses its supplied `q`. Durable `(account_id,request_id)` fingerprints return the original DTO on identical replay and `INTENT_CONFLICT` on changed intent. Durable completion uniqueness prevents two requests/services from granting twice. PGlite tests demonstrate service/receipt behavior, not multi-process PostgreSQL row-lock proof.

All historical day/completion/request keys persist indefinitely to preserve ancient replay protection across both calendar boundaries and service reconstruction. Account deletion cascades server rows/receipts. Solo retains the same history in the existing account-keyed SoloStore; host storage/account reset owns its deletion. No G12 background retention timer runs.

## Server and HTTP contracts

`createNpcRel({db,records,anchors,paths,now,authority,weather,bus,completions})` exposes `state(accountId)`, `talk(accountId,intent)`, `gift(accountId,intent)`, `trustedCompletion(accountId,intent)`, `npcState(npcId,instantMs?,raining?)`, `stop()`. `authority(accountId)` supplies `{sessionId,canPlay,age,position,dailyLimitReached?}` from `quest3Authority.context`; no client position/time/points/level/gift classification is accepted. Talk requires an active eligible session, finite authoritative player position, and distance ≤4 m from a talkable state at authoritative now or now−2 s. Sleep is refused. Wet shelter candidates exist only for the corresponding active rain policy. Existing quest3 talk distance/hours validation stays unchanged.

`register(app,opts={})` returns before app calls/IO unless `(opts.enabled ?? app.config?.v2?.enabled ?? parseBool(process.env.V2_ENABLED)) === true`. It resolves services and reads content only in authenticated handlers. The adapter forwards `{enabled:true,bus:ctx.bus}` and never binds a second bus. API authentication/limiting follows `server/src/api/needs.js`: Bearer verification through `auth.verifyAccess`, UUID account ID, active account lookup, keyed token bucket (G12 route limits: rate 4/s, burst 12, max 20,000 keys), and router `httpError`. The limiter has no timer. Registration and partial failure register idempotent stop through `app.onStop`; no G12 subscriptions or timers are created.

| Endpoint | Exact request | Success DTO |
| --- | --- | --- |
| `GET /v1/npc` | Bearer header, no body | `{ok:true,state:{npcs,completions},rows:[{npcId,points,level,unlocks}],giftAvailable:false}` |
| `POST /v1/npc/talk` | `{requestId:UUID,npcId:"npc.nNN_slug"}` only | `{ok:true,npcId,gained,points,level,unlocks}` |
| `POST /v1/npc/gift` | `{requestId:UUID,npcId,itemId:nonemptyString<=100}` only | Currently `503 GIFT_UNAVAILABLE`; no relationship/item/day-slot change |

UUID syntax follows the existing server `isUuid` contract (8-4-4-4-12 hex); clients generate `crypto.randomUUID()`. POST body limit is 1,024 bytes. Unknown fields, unknown NPCs, spoofed time/position/points/classification fail `400 BAD_REQUEST`. Unauthenticated/inactive accounts get 401; limiter exhaustion 429; no session/eligibility 403; asleep/too far/intent conflict 409; missing host/storage services 503. Errors use the existing router `{error:code}` DTO. An identical valid receipt returns its original result even after day resets. Invalid shape is rejected before receipts. Failed valid intentions can be durably replayed; retry a genuinely new attempt with a new UUID.

Only successful committed positive gains emit `v2.relationship.gain` with exactly `{accountId,npcId,gained,points,level}`. Replays, zero caps, failures and rollback never emit. No current bus kinds are consumed: purchase/shop sale omit NPC identity, street start/end is not help completion, and relationship.gain is output invalidation. Production NPC80 does not import jobs4/shop4; all six adapter orders and real default discovery are tested.

The future internal completion entry accepts `{requestId,source,completionId}` only. `source` matches `/^[a-z][a-z0-9_]{0,40}$/`; completion ID is 1–160 characters matching `/^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,159}$/`. Inject `completions.resolve(q,accountId,{source,completionId})` to look up a durable committed/consumed fact and return `{kind:"buy"|"favour"|"event",npcId}`. Missing attribution returns `COMPLETION_UNAVAILABLE`. G8/G15/G18 must own these fact sources; clients cannot submit a fact or grant points. No grant endpoint or invented bus kind exists.

There is no documented general owned-item consumption contract on this base. Gifts therefore return `GIFT_UNAVAILABLE`, leave counters/items unchanged and are hidden in UI. A future adapter must atomically prove shop purchase/ownership and consume one item inside the same supplied transaction before invoking the gift reducer; it must preserve receipts and daily-slot semantics. G12 does not build inventory.

## Solo, client and UI

`createNpcSolo({store,records,anchors,paths,now,position,weather,accountId?,completions?})` exposes `state()`, `talk(intent)`, `gift(intent)`, `trustedCompletion(intent)`, `npcState(...)`. It uses `assertSoloStore` and the established `get/set/tx` interface, writing state and receipts atomically under `npc80:<accountId>`. The synchronous completion resolver receives `(tx,accountId,key)` and cannot return a promise. Live solo uses G20 `initSolo`, not a parallel wallet or localStorage scheme. Shared reducer/scheduler scripts, caps and ancient retries match online.

The actual `buildNPCs` boundary preserves synchronous return shapes and stable npcs references. Flag-off retains BASE NPC_DATA, old talk exports, quest APIs and visuals and creates no NPC80 hooks/fetches/timers. Flag-requested boot creates only tier near+mid neutral pool slots (8/24/48/80), registers lightweight hooks before worldReady, and waits for first rendered frame plus saved enabled decision before lazy importing/fetching NPC80. The frame context handles asynchronous initialization that missed worldReady. Content failure yields unavailable status while free play remains. The 80 records update at most 4 Hz; the visible pool follows continuous pure schedule paths each frame without network. Far named NPCs remain data only.

NPC4 keeps its anonymous crowd and fixed named references. The reserved slots are marked `storySceneHidden` in those references to avoid duplicate named GLBs; G12 reserves its current near/mid/total share in NPC4's exposed budget and checks actual anonymous near/mid counts before showing slots. Combined actor ceilings remain T0 24, T1 56, T2 112, T3 176, with original LOD ceilings. Humanoid mesh/draw counts are distinct from actor counts. X0b counters and profile-pinned CPU Chromium evidence are a handoff to H1, not a phone/GPU performance pass; the combined traffic/NPC/actors share is never assigned wholly to G12.

`game.npc80.snapshot()` exposes loading/ready/unavailable, relationshipStatus, records/profiles/states/relationship, contacts and actor/CPU counters. It is reached by normal startup. `subscribe`, `refresh`, `resolveLegacy`, `dispose` support the views. Account changes abort pending requests, clear recent lines/views/state and rebind; teardown removes gamehooks/provider/views, aborts fetches and disposes pool/notice sprites. The upstream i18n listener API has no unsubscribe; the flag-on branch avoids adding its legacy permanent label listener. Account binding includes both account ID and online/solo mode. Talk rechecks the binding before invoking a backend and ignores stale responses. A missing online HTTP port stays unavailable, including transitions with the same account ID.

Online client transport needs an authorized host `game.npc80Options.http` or `game.npc80Http` with `request({method,path,body?,signal,expectedAccount})`, returning the endpoint DTO or `{ok,data}` envelope. It may alternatively inject `{state,talk,gift}` as `npc80Options.api`. Current net exposes only route-specific authenticated methods and supplies no generic NPC port; absent port reports relationship unavailable and does not fall back to solo. I1/net owner must wire a token-private, abortable account-checked NPC port in `js/net/net.js` and attach it to game context. Name/job context similarly uses the existing identity plus optional `npc80Options.lastJob()`/`game.lastJob`; no guessed completed job is fabricated.

`selectNpc80Line(profile,ctx)` is additive to all old talk exports. It selects immutable authored lines/relLines/giftLines by kind, period, weather, after/event and relationship, using injected seed/random and per-NPC last-three IDs. A depleted pool tries an eligible authored smalltalk/greet/tip fallback; `fallbackReason` reports fallback/exhaustion. No text is fabricated. Proposed periods: 04–06 sang_som, 06–11 sang, 11–13 trua, 13–18 chieu, 18–22 toi, 22–04 dem. Stable `line.id` remains available for H2 without new audio. DOM views use text nodes for both Vietnamese and English subtitles and player strings.

The phone declaration already points `npc-contacts` to `js/phone/npc_contacts.js`. Its named/default mount returns an unmount disposer, uses existing phone styles, supports loading/error/retry/empty, lists Biết mặt+, shows Thân `relLines.than` messages and closes/reopens normally. `contacts.js` links the 40 available `s_nNN_slug` side-story file IDs; the other 40 profiles have no supplied personal side file and are reported rather than fabricated. G18 owns 3–5-scene playback. Discount, personal item/dish, meetings, messages, title and helper remain integration flags for G8/G15/G18/G16.

## Legacy targets

Only removed NPC entities are mapped: `fisherman → npc.n22_chu_loc` (K3 in-disc river fisherman, compatible fishing role); `catba → npc.n59_ong_long` (K6 retired port worker and pier angler, the nearest generated in-disc candidate among compatible waterfront/fishing residents). n33 is a net mender/casting teacher, also a compatible fisherman candidate; its generated anchor is farther from both legacy seeds than n22 for fisherman and n59 for catba. This is a role-and-distance substitute, not a claim that n33 is a ferry worker or that n59 lives on Cát Bà. The 1600 m disc excludes the old coast actors. Kept aliases are guide→n01, coba→n05, xichlo→n10, captain→n31 and florist→n02; other aliases resolve only from index NPC-kind references.

`legacyNpcId` is an entity-only lookup. The real landmark/place `catba`, terrain, world geometry, authored voice exports and So reward metadata remain unchanged. Fixed legacy quest positions are retained as notice interactions/boards, and emit only the old questTalk observation at the original target; the server still owns eligibility, hours, distance and completed rewards. A renderer's new location never moves a quest target. The full js/content/server scan classifies every match in evidence `legacy_scan.json` plus compressed raw rg output; no active fisherman/catba server quest target exists on BASE. No completed reward or legacy storage row is migrated.
