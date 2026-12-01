# G19 — lớp thiên phú v2

Base thực trong hộp: `8880a5c7d6ac1f633f83d151460ef9e5885bb8da` (`base`, archive-root). Không có ref noibo hoặc lịch sử `2d566f62` để xác minh ancestry; mọi đối chứng dùng snapshot này ở `/work/base`. Có G0a/G0a2/G0b/G0c/G0d, G2 và mã G18a trong cây. Không suy diễn gói đã gộp chỉ từ lịch sử đã làm phẳng.

Đã triển khai items 1–7 trong allowlist: lớp hiệu ứng 40 nút, mở nhánh theo chương cũ hoặc mới, XP ca jobs4 và thưởng nhóm/dưới 18, trả công vai, nhả slot, một lần đổi miễn phí và nối API chỉ khi bật v2. Catalog `talent-1`, IDs, chi phí, minLevel, requires, milestones cũ, 17.200 XP, mastery và phí trả tiền 30.000 đ giữ nguyên.

Đã đọc primer đầu tiên; CLAUDE.md, KNOWLEDGE/TAL, hợp đồng đầy đủ và báo cáo G0/G2/G18a, GDD các mục được giao, BUILD_PLAN G19, OWNER_DECISIONS và TALENT_DECISIONS trước triển khai. Bằng chứng nằm tại `/work/evidence/g19/`; không cài phụ thuộc, không dùng mạng ngoài, tác tử con, push hoặc deploy.

## Contracts used

- `js/shared/v2/econ.js`: `freezeData`, `talentXpMul`, `u18Boost`, `shiftPay`, `dailyCap`, `rankOf`; giữ nguyên quality clamp và mọi luật tiền/XP G0.
- `js/shared/v2/clock.js`: `vnDay`; tiền và played time dùng ngày Việt Nam.
- `js/shared/v2/ids.js`: `LEGACY_MAPS.jobs` (qua seed G2): drive→xe_om, river→ngu_dan_song, heritage→huong_dan là đề xuất G19 từ GDD §4.4/4.5.
- `js/shared/v2/jobs/{host,rank,score_util}.js`: host truyền `ctx` vào `makeTask`; rank/seed/tiền dùng G2, không sao công thức.
- `server/src/game/jobs4/index.js`: `seedLegacyXpSql`; `server/src/game/jobs4/pay.js`: `history` cho phút cùng nghề và các nguồn trần ngày G0 hiện hành.
- `server/src/game/v2/registry.js`: `parseBool`; biểu thức quyết định cờ đúng như registry, kiểm `=== true`. Registry đăng ký sau talents; lấy bus ở `start`.
- `server/src/game/v2/bus.js`: bus `.on` đồng bộ, chỉ bắt throw đồng bộ; callback của G19 phải tự `.catch`.
- `js/shared/v2/bus_events.js`: `v2.shift.done` chỉ có `accountId, shiftId, jobId, quality, valid, amount`; `shiftId` là `task_id` của G2. Validator thực tế **từ chối** khóa thừa, không loại bỏ khóa rồi nhận.
- Migration 221: `v2_jobs4_task` có `account_id,task_id,job_id,status,valid,accepted_at,finished_at,revision,flags,group_id,role,played_minutes_start`; nhóm có `v2_jobs4_group.roles` và `v2_jobs4_group_member` (chỉ người thật; NPC ở metadata roles). XP ở `v2_job_xp`.
- `js/shared/v2/story/side_arcs.js`: `chapterClaims`; G18a hiện diện trong snapshot dù `git log` chỉ có archive-root. 12 claim cuối chương khớp bảng G19 trong `docs/G18a_REPORT.md` (6 ch0 + ch1–6).
- Thiên phú: `lockAccount`, `snapshot` gốc, `groupBonusPct`, `v2ChapterMilestone`, `roleDefinitions`, `createGroupClubs().membership`; catalog `talent-1`, 40 nút, các giá/điều kiện giữ nguyên.
- `js/shared/safety.js`: `isMinor`; `server/src/game/quest3_store.js`: `ledger`; `quest3Authority.context` lấy lười, không gọi playtime RAM trong transaction.
- Test: `definePlugin` G0, host/`settle` G2, harness `loadTables`, PGlite `createDb`/`migrate`, HTTP `bootTestServer`/`guest`/`connectPlayer`/`post`. Danh sách import chính xác được liệt kê dưới đây và trong imports.json.

### Import chính xác của lớp mới

Các import sản xuất thêm vào hoặc nằm trong hai module mới:

| Tệp | Nguồn → ký hiệu |
|---|---|
| shared/talent/v2.js | shared/v2/econ.js → `freezeData` |
| game/talent/v2.js | `node:fs` → `fs`; `node:crypto` → `createHash` |
| game/talent/v2.js | game/v2/registry.js → `parseBool`; shared/v2/econ.js → `talentXpMul,u18Boost,freezeData,shiftPay,dailyCap,rankOf`; shared/v2/clock.js → `vnDay` |
| game/talent/v2.js | shared/safety.js → `isMinor`; shared/talent/core.js → `groupBonusPct,uuid`; shared/v2/story/side_arcs.js → `chapterClaims` |
| game/talent/v2.js | talent/group/clubs.js → `createGroupClubs`; talent/store.js → `lockAccount`; jobs4/index.js → `seedLegacyXpSql`; jobs4/pay.js → `history`; talent/roles/definitions.js → `roleDefinitions`; talent/core.js → `fail` |
| game/talent/bridge.js | shared/talent/core.js → `v2ChapterMilestone` |
| game/talent/core.js | shared/talent/v2.js → `V2_EFFECTS` |
| api/talents.js | game/talent/v2.js → `v2Enabled,loadTalentV2Config,createTalentV2,createRoleWage,subscribeJobs4`; shared/talent/v2.js → `talentParams` |

Không có quy tắc G0/G2 nào bị sao chép hoặc chỉnh sửa. `history` ở base hiện còn tính `shop4_counter` và quest có key `quest:<accountId>:v2vp.%`; trả công vai dùng nguyên reader đó rồi cộng riêng nguồn `talent_role_wage`, thay vì bỏ các nguồn đã được G0c chốt.

### Import của sáu tệp kiểm mới

`imports.json` ghi nguyên văn từng dòng import cùng tên tệp. Toàn bộ nguồn/ký hiệu dùng trong các tệp kiểm:

| Nguồn | Ký hiệu |
|---|---|
| node:test; node:assert/strict; node:fs; node:crypto | `test,before,after`; `assert`; `fs`; `randomUUID,createHash` |
| shared/talent/{v2,branches-a,branches-b,core,text}.js | `* as v2,V2_EFFECTS`; `nodesA,nodesB`; `BRANCHES,STORY_BRANCHES,unlocked,validateAllocation,v2ChapterMilestone,chapterDone,groupBonusPct`; `branchDefinitions` |
| shared/v2/{jobs_api,econ}.js; shared/v2/jobs/host.js; tests/v2/harness.mjs | `definePlugin`; `dailyCap,shiftPay,rankOf`; `createJobHost,settle`; `loadTables` |
| server db/{db,migrate}.js | `createDb`; `migrate,listMigrations` |
| server game/talent/{core,bridge,v2}.js | `createTalents`; `createTalentBridge`; `createTalentV2,subscribeJobs4,loadTalentV2Config,u18SourceId,createRoleWage,ROLE_JOBS,v2Enabled` |
| server game/talent/roles/definitions.js; game/v2/bus.js; game/quest3_store.js | `roleDefinitions`; `createV2Bus`; `ledger` |
| server/test/helpers/client.mjs; server/test/core_util.mjs | `bootTestServer,getJson`; `guest,connectPlayer,post` |

## Contract gaps

- Không có accessor cờ export dùng chung. Fallback: một helper dùng chính xác `app.config?.v2?.enabled ?? parseBool(process.env.V2_ENABLED)`, không đọc env ở nơi khác.
- Không có reader XP/rank q-local của G2 export. Fallback: đọc `v2_job_xp` + G0 `rankOf`; chưa có hàng thì gọi `seedLegacyXpSql` có sẵn dưới khóa tài khoản.
- `v2_day.played_s` chưa được runtime duy trì. Fallback: reader dùng **q của caller** đọc `playtime_daily.seconds` cho ngày VN hiện tại; có thể chậm RAM một lần flush. Không gọi `usedTodayS` trong transaction (PGlite deadlock).
- Có completion event, nhóm thật và G18a: không cần fallback mất các hợp đồng này. Reconcile tối đa 50 ca trong hai ngày VN, không đoán u18 nên truyền false.

## V2_EFFECTS và số đo

Lớp thuần ESM không DOM, fetch, clock hay random. Dữ liệu và hàm export đóng băng; đầu vào lỗi trả object rỗng đóng băng. `talentParams` nhận IDs sở hữu và đúng một target, gộp nhân rồi clamp các hệ số trong [0,7;1,3], counts lấy max. `withTalent` làm tròn capacity xuống và thêm ít nhất một suất. Tham số không có là trung tính. Các consumer v1 cho life/life2/vai vẫn dùng khóa v1.

Số đo mỗi nút dùng `withTalent(1000,key,params)` cho hệ số; counts dùng mốc0. Dữ liệu thô: `effects_measured.json`. Các nút giữ v1/vai được kiểm qua import catalog/roleDefinitions thật, không suy từ literal trong source.

| Nút | Khóa = giá trị | Nghề v2 | Hệ thống | Đo |
|---|---|---|---|---|
| trade.t1 | previewCount = 8 | ban_hang_cho | shop4.manager | 0 → 8 |
| trade.t2 | actionTimeMul = 0.8 | tra_da, ban_hang_cho | shop4.counter | 1000 → 800 (-20%) |
| trade.t3 | toleranceMul = 1.25 | ban_hang_cho | — | 1000 → 1250 (+25%) |
| trade.t4 | patienceMul = 1.25 | tra_da, ca_phe, ban_hang_cho | shop4.counter | 1000 → 1250 (+25%) |
| trade.t5 | role.trade = trade | — | talent.roles | mở vai trade |
| drive.t1 | previewCount = 3 | xe_om, giao_hang, taxi, xe_tai | — | 0 → 3 |
| drive.t2 | toleranceMul = 1.25 | xe_om, giao_hang, taxi, xe_tai | — | 1000 → 1250 (+25%) |
| drive.t3 | stabilityMul = 0.8 | xe_om, taxi, lai_cau | — | 1000 → 800 (-20%) |
| drive.t4 | stabilityMul = 0.8 | giao_hang, xe_tai | — | 1000 → 800 (-20%) |
| drive.t5 | role.drive = drive | — | talent.roles | mở vai drive |
| craft.t1 | previewCount = 3 | phu_bep, banh_da_cua, nem_cua_be, banh_mi_que, sua_xe | — | 0 → 3 |
| craft.t2 | timingWindowMul = 1.2 | phu_bep, banh_da_cua, banh_mi_que, ca_phe, sua_xe | — | 1000 → 1200 (+20%) |
| craft.t3 | toleranceMul = 1.25 | nem_cua_be, tho_han | — | 1000 → 1250 (+25%) |
| craft.t4 | capacityMul = 1.25 | phu_bep, banh_da_cua, nem_cua_be, banh_mi_que | — | 1000 → 1250 (+25%) |
| craft.t5 | role.craft = craft | — | talent.roles | mở vai craft |
| social.t1 | previewCount = 4 | — | npc.contacts | 0 → 4 |
| social.t2 | choiceTimeMul = 1.25 | tra_da, huong_dan, ban_hang_cho | npc.dialogue | 1000 → 1250 (+25%) |
| social.t3 | patienceMul = 1.25 | chup_anh, xe_om, taxi | — | 1000 → 1250 (+25%) |
| social.t4 | retryCount = 1 | tra_da, huong_dan | npc.dialogue | 0 → 1 |
| social.t5 | role.social = social | — | talent.roles | mở vai social |
| river.t1 | previewCount = 6 | ngu_dan_song, ngu_dan_bien | — | 0 → 6 |
| river.t2 | timingWindowMul = 1.25 | ngu_dan_song, ngu_dan_bien | life2.fishing | 1000 → 1250 (+25%) |
| river.t3 | actionTimeMul = 0.8 | ngu_dan_song, ngu_dan_bien | — | 1000 → 800 (-20%) |
| river.t4 | stabilityMul = 0.75 | hoa_tieu, ngu_dan_song | — | 1000 → 750 (-25%) |
| river.t5 | role.river = river | — | talent.roles | mở vai river |
| heritage.t1 | previewCount = 4 | huong_dan | — | 0 → 4 |
| heritage.t2 | toleranceMul = 1.25 | — | so.photo_mission | 1000 → 1250 (+25%) |
| heritage.t3 | patienceMul = 1.25 | huong_dan | — | 1000 → 1250 (+25%) |
| heritage.t4 | stabilityMul = 0.8 | huong_dan | — | 1000 → 800 (-20%) |
| heritage.t5 | role.heritage = heritage | — | talent.roles | mở vai heritage |
| sport.t1 | timingWindowMul = 1.2 | boc_xep | life.exercise | 1000 → 1200 (+20%) |
| sport.t2 | stabilityMul = 0.8 | boc_xep | life.shuttle | 1000 → 800 (-20%) |
| sport.t3 | sport.clock_pct = 20 | — | life.chess | +20% giờ cờ v1 |
| sport.t4 | sport.replay_count = 10 | — | life.chess | 10 bản ván v1 |
| sport.t5 | role.sport = sport | — | talent.roles | mở vai sport |
| arts.t1 | previewCount = 4 | nghe_si | — | 0 → 4 |
| arts.t2 | timingWindowMul = 1.25 | nghe_si | — | 1000 → 1250 (+25%) |
| arts.t3 | toleranceMul = 1.25 | chup_anh | — | 1000 → 1250 (+25%) |
| arts.t4 | actionTimeMul = 0.8 | nghe_si | — | 1000 → 800 (-20%) |
| arts.t5 | role.arts = arts | — | talent.roles | mở vai arts |

Đủ 21 nghề có ID thật trong jobs.json. Chín khóa JOB_PARAMS chỉ thay timing/tolerance/patience/choice/capacity/stability/action/preview/retry; không có tiền, giá, XP, caps, thu nhập thụ động hoặc quality clamp. Consumer proof dùng plugin `phu_bep` tự viết với `definePlugin`, đi qua host G2 thật: cùng log lệch115ms cho quality0,8 khi cửa100ms và1,2 khi cửa120ms từ craft.t2. Với quality bằng nhau, toàn bộ kết quả `settle` giống hệt khi thêm talent.

## Chương cũ HOẶC chương mới

`chapterDone` nhận story.N.3.claimed hoặc v2.chapter.N.done; nhánh và tier gate cũ giữ đúng chương. Kiểm 64 tổ hợp old-only và 64 bộ mixed, cùng literal kết quả nhánh/chi phí/tier của base. Tên nhánh trong ch1..6 được ánh xạ bằng text.js thật sang STORY_BRANCHES.

G18a hiện diện: `chapterClaims` có chapter string ch0_<origin>/ch1..6, nên bridge trích số chương (không Number(chapter)). Sáu origin cuối .s03 cùng chương0, chương1 cuối .s04, chương2..6 cuối .s05. `questClaimed` trong claim transaction và GET reconcile đều ghi milestone mới, ON CONFLICT không tăng revision lần nữa, không XP. Path story.N.3 cũ giữ nguyên. Trial chọn nhánh theo chapter0 chỉ khi v2 bật; test HTTP off422 story_required/on200.

## XP jobs4, nhóm và dưới 18

Event chỉ cung cấp accountId/shiftId để đọc task. Task phải done+valid, revision/time hợp lệ; fact chính có `jobs4:<taskId>:1`, work/shift, accepted→finished, revision bằng hàng G2. Đã có interval hoặc hàng sai thì trả null trước append. AFK G2 ≥300000ms tạo interval0 XP. Khóa tài khoản và source duy nhất chặn event lặp/reconcile cộng lại.

Nhóm đọc thành viên thật có done+valid task, loại NPC, dùng membership Hội tại đầu ca và vai thực của nhóm cho `groupBonusPct`. `talentXpMul` gộp u18 vào cùng trần100%; bản ghi group_bonus chỉ sinh khi pct>0. Với ca240s, XP nền20:

| Người thật | Hội trước ca | Đủ 4 vai | Nhóm | Nhóm + u18 | XP thường / u18 |
|---|---|---|---|---|---|
| 1 | — | — | 0% | 50% | 20 / 30 |
| 2 | không | không | 20% | 70% | 24 / 34 |
| 3 | không | không | 35% | 85% | 27 / 37 |
| 4 | không | không | 50% | 100% | 30 / 40 |
| 2 | có | không | 45% | 95% | 29 / 39 |
| 3 | có | không | 60% | 100% | 32 / 40 |
| 4 | không | có | 75% | 100% | 35 / 40 |
| 4 | có | có | 100% | 100% | 40 / 40 |

`bonus_measured.json` lưu bảng đo qua helper G0; PGlite kiểm các case nhóm thường/Hội/đủ vai/NPC/invalid/cap. Adult dù caller truyền u18Active cũng không nhận phần dưới18. Event path dùng isMinor + u18Boost với played time q-local trừ khoảng ca để suy số phút đầu ca; số lưu có thể chậm một flush. Không tin u18/group từ payload bus. Reconcile chỉ hai ngày VN gần nhất, tối đa50 hàng/lần, truyền u18Active:false vì thiếu sự kiện thời gian thật.

afterAppend được tiêm ở đúng một chỗ và chỉ khi v2 bật. Thành công, không duplicate/group_bonus/jobs4, activeSeconds>0, minor, còn trong30 phút đầu → fact talent_v2:u18:<source>, băm SHA256 source nếu vượt160 ký tự. Verify cần interval/outbox nguồn cùng account và minor. Zero/AFK/late không thưởng. Nhóm v1 và u18 kết hợp theo MAX của thuật toán overlap hiện có, không cộng; jobs4 gộp cả hai pct trước khi tạo một fact. Đây là giới hạn có chủ đích theo spec.

Subscriber gắn trong start khi v2bus đã tồn tại; luôn kết thúc bằng catch(log), kể cả throw async của jobs4Finished. onStop gỡ callback. Không thêm timer. Reserve chặn accepted+unexpired jobs4 chỉ khi bật. Dữ liệu roles nhóm hỏng trả groupPct0, không làm GET đối soát lỗi.

## Tiền công vai và nhả slot

Đọc role bằng talent_instances.definition_id/kind=role của slot, không từ chuỗi source. Đề xuất ánh xạ GDD §4.4/4.5: drive→xe_om, river→ngu_dan_song, heritage→huong_dan. Ba vai10 phút bị giới hạn480s theo jobs.json như host G2; không áp dụng talent vào lương.

Rank đọc v2_job_xp + G0 rankOf, thiếu thì seedLegacyXpSql G2 dưới khóa account. Reader history G2 cho phút cùng nghề/tiền trong ngày VN; cộng tất cả talent_role_wage. Tuổi tài khoản đọc qua q để gọi dailyCap. shiftPay nhận quality1, modifiers[], groupRealPlayers1, afkMs=context.jobIdleMs. Chỉ money>0 mới ledger với key talent_role:<slotId>, source talent_role_wage, job mapping/income; không XP nghề hay talent từ đường wage này.

| Trường hợp | Kết quả |
|---|---|
| level1 /4 /7 /10, không venue | 26.000 /34.000 /42.666 /42.666 đ, bằng shiftPay cho480s |
| lặp settle cùng source | cùng wage/ledgerId, một wallet row |
| đã kiếm1.500.000đ từ job_wage/job4_wage/talent_role_wage, nghề150phút | 9.100đ, đúng decay/soft-cap G0 |
| shop4_counter + quest v2vp đã1.500.000đ | 13.000đ, giữ chung trần theo history G0c |
| null session /canPlay false /minor dailyLimitReached /AFK | 0đ, slot vẫn settled; retry không trả thêm |
| trade/craft/social/sport/arts | 0đ |
| release | không tiền, idempotent, tài khoản khác bị not_eligible, reserve slot mới được |

Bridge không payWork vẫn service_unavailable như base; `server/test/talent_core_hooks.test.js` không sửa. Production role adapters còn thiếu nên đây là sửa đường settle, không phải nghiệm thu vai chơi đầy đủ.

## Một lần đổi miễn phí

Migration232 tạo đúng game.v2_talent_free_respec(account_id PK/CASCADE,req_id,used_at,old_nodes,new_nodes,primary_role). Không seed, ALTER, policy hay grant; runner bảo vệ RLS/FORCE/server_only trong game schema và từ chối anon/authenticated. Checksum được đối chiếu từ SQL, migrate lần2 không áp lại.

Không có hàng = còn quà, cho mọi account; G21 không cần seed. Kiểm active/spentPoints/allocation/primaryRole giống base trước dùng quà. Lần1 fee0/free:true, không debit và không ghi talent_respecs có CHECK30000; lần2 debit đúng30000 qua path base. Lỗi/không đủ tiền sau quà không thay nhật ký quà, reqId replay trả nguyên response. Snapshot chỉ bật v2 thêm freeRespecAvailable và tính used_at vào respec.lastAppliedAt; respec.fee giữ30000 để UI xử lý bằng cờ quà.

## Kiểm đỏ trên base

Đã ghi đỏ trước mã triển khai; sau khi chốt kiểm, chép nguyên sáu tệp kiểm cuối vào base (chỉ tệp kiểm tạm, xóa sau chạy). Không đổi source/migration base. SHA256 của từng tệp và exit1 nằm trong base_new_tests.json. Dòng lỗi nguyên văn tiêu biểu:

```text
g19_effects.test.mjs:
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/shared/talent/v2.js' imported from /work/base/tests/v2/g19_effects.test.mjs

g19_story.test.mjs:
SyntaxError: The requested module '../../js/shared/talent/core.js' does not provide an export named 'chapterDone'

talent_v2_jobs4.test.js:
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/server/src/game/talent/v2.js' imported from /work/base/server/test/talent_v2_jobs4.test.js

talent_v2_wage.test.js:
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/server/src/game/talent/v2.js' imported from /work/base/server/test/talent_v2_wage.test.js

talent_v2_respec.test.js:
TypeError: Cannot read properties of undefined (reading 'name')
AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
+ undefined
- true
error: relation "game.v2_talent_free_respec" does not exist

talent_v2_flag.test.js:
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/server/src/game/talent/v2.js' imported from /work/base/server/test/talent_v2_flag.test.js
```

## Suite results

| Lệnh/phạm vi | Kết quả | Bằng chứng |
|---|---|---|
| hai kiểm G19 thuần | 8/8 đạt | effects_story_final.txt |
| server talent_v2_*.test.js | 21/21 đạt | talent_v2_final.txt |
| legacy tests/talent qua net loader | 146/146 đạt trên cả base/final, 15 tệp không sửa | legacy_client_final.txt |
| server talent_*.test.js + hud_v2_bonus + jobs3 | 65/65 đạt (44 cũ +21 G19), hai lượt cùng đạt; base44/44 | legacy_server_final.txt |
| node --test tests/v2/*.test.mjs | 778 đạt /22 lỗi /7 skip,807 tổng; tất cả21tệp lỗi tái hiện trên base | v2_final.txt; inherited_v2_results.json |
| client toàn bộ qua net loader, nền sớm + rerun mã chốt | 2.053 đạt /9 lỗi /105 skip /1TODO,2.168 tổng | tests_final.txt; inherited_client_results.json |
| server npm test, nền từ07:49UTC | 1.624 đạt /3 lỗi /16 skip,1.643 tổng | server_final.txt |
| node tools/economy_sim_v2.mjs | base0/final0, hai output hash bằng nhau, không đổi tệp tracked | economy_results.json |

Lượt whole client/server khởi động sớm trong một supervisor chờ cả hai. Root suite được chạy lại sau chốt mã4fdab26 (lượt sớm giữ tests_early.txt), kết quả/tên lỗi không đổi. Hai lượt kiểm G19 và các lượt legacy đều đạt. Server whole suite nạp các tệp serial; các tệp talent nằm sau khi mã G19 đã chốt. Supervisor chờ trọn cả client/server trong cùng một tiến trình, exit được lưu; không dừng suite giữa chừng.

Lệnh tái lập đúng phạm vi đã chạy:

```sh
node --test tests/v2/*.test.mjs
cd server && node --test --test-concurrency=1 test/talent_v2_*.test.js
node --import ./tests/net/register.mjs --test --test-concurrency=1 $(find tests/talent -name '*.test.mjs' | sort)
cd server && node --test --test-concurrency=1 test/talent_*.test.js test/hud_v2_bonus.test.js test/jobs3.test.js
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs
cd server && npm test
node tools/economy_sim_v2.mjs
```

Mỗi dòng cd bắt đầu từ gốc repo trong shell riêng. PGlite dùng dependencies có sẵn, không npm install/ci. Ba bộ toàn suite đều có0tên lỗi mới qua đối chứng base; migration220 thay vị trí assertion như ghi dưới đây. Tổng có skip/TODO là giới hạn của suite, không nhận là kiểm đã đạt.

### Client toàn bộ: lỗi kế thừa

Từng tệp dưới đây đã chạy riêng trên base với cùng net loader và đều exit1; tên lỗi giữ nguyên:

| Tệp | Tên lỗi |
|---|---|
| tests/a9_trees.test.mjs | J5 corridor sites, all placement records and total TIER 1 triangles retain the base contract |
| tests/d5_brand.test.mjs | all shipped VI/EN keys and text are complete and intact |
| tests/e10_hermetic_census.test.mjs | E10 every pinned Git, host or box input declares its environment contract |
| tests/e15_vehicle_lamps.test.mjs | E15 allowed shader statements are pinned; interfaces and texture reads equal base |
| tests/e3b_buildings.test.mjs | E3b A: toàn bộ hero keep có số phận, không còn mất không giải thích |
| tests/gfx_capture_gate.test.mjs | X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures |
| tests/gfx_patch_audit.test.mjs | X0a all static shader targets exist |
| tests/j11_phone_fit.test.mjs | every J11 CSS rule excludes the desktop HUD |
| tests/j12b_spots.test.mjs | two generator runs produce byte-identical checked-in outputs |

Facade memory acceptance (a16a_facade) được giữ là TODO trên cả base/final, exit0 riêng; không tính vào9lỗi. Không có test legacy nào bị đổi để che lỗi.

### Toàn bộ v2: lỗi kế thừa và pin migration

| Tệp lỗi trên final và base | Lý do |
|---|---|
| tests/v2/g16a_catalog.test.mjs | Thiếu package three khi chạy lệnh không net loader |
| tests/v2/g16b_content.test.mjs | Thiếu package three khi chạy lệnh không net loader |
| tests/v2/g1_clock.test.mjs | Thiếu package three khi chạy lệnh không net loader |
| tests/v2/g3a_props.test.mjs | Thiếu package three khi chạy lệnh không net loader |
| tests/v2/g3b_mount.test.mjs | Thiếu package three khi chạy lệnh không net loader |
| tests/v2/g3b_props.test.mjs | Thiếu package three khi chạy lệnh không net loader |
| tests/v2/g3c_layout.test.mjs | portrait-controls corner-1 clipped outside stage |
| tests/v2/g3d_mount.test.mjs | Thiếu package three khi chạy lệnh không net loader |
| tests/v2/g3e_mount.test.mjs | Thiếu package three khi chạy lệnh không net loader |
| tests/v2/g4b_geometry.test.mjs | Thiếu package three khi chạy lệnh không net loader |
| tests/v2/g4b_hud.test.mjs | Thiếu package three khi chạy lệnh không net loader |
| tests/v2/g4b_isolation.test.mjs | Thiếu package three khi chạy lệnh không net loader |
| tests/v2/g5a_frame.test.mjs | Thiếu package three khi chạy lệnh không net loader |
| tests/v2/g5b_geometry.test.mjs | Thiếu package three khi chạy lệnh không net loader |
| tests/v2/g5b_integration.test.mjs | Thiếu package three khi chạy lệnh không net loader |
| tests/v2/g5b_trailer.test.mjs | Thiếu package three khi chạy lệnh không net loader |
| tests/v2/g5c_ride.test.mjs | Thiếu package three khi chạy lệnh không net loader |
| tests/v2/g5f_geometry.test.mjs | Thiếu package three khi chạy lệnh không net loader |
| tests/v2/g5f_isolation.test.mjs | Thiếu package three khi chạy lệnh không net loader |
| tests/v2/g5f_resources.test.mjs | Thiếu package three khi chạy lệnh không net loader |
| tests/v2/migration_220.test.mjs | 2 schema: base đã fail bảng v2; final fail sớm hơn tại pin version231 vì migration232 bắt buộc |

Không có tệp mới pass trên base rồi fail trên final. Riêng migration220 có thay đổi vị trí assertion đỏ: base vượt current231 rồi trượt bảng cũ; final trượt 232!==231 trước. Không sửa test hoặc hạ migration để lách. RLS/cascade/checksum mới được kiểm riêng bằng talent_v2_respec, còn test G0 giữ nguyên byte. Cổng toàn-v2 vì vậy chưa xanh dù G0/G2 logic không bị sửa.

### Server toàn bộ

Lượt toàn bộ kết thúc exit1:1.624đạt/3lỗi/16skip/0TODO,1.643tổng. Cả21kiểm G19 đạt; không test cũ bị sửa. Ba tên lỗi:

| Tệp | Tên lỗi | Đối chứng |
|---|---|---|
| test/f2_anticheat_port.test.js | F2: OPS1 catalog stays byte-identical and unknown kinds fold to ops | base exit1, cùng hash catalog |
| test/ops_netprobe.test.js | /probe answers PING, closes on anything else, enforces the per-socket limits | base exit1,1!==0 ở dòng62 |
| test/v2_features.test.js | G0c shipped feature directory adds no routes to the full enabled server | base exit1, cùng danh sách route jobs4 ngoài pin rỗng |

inherited_server_results.json và các log tương ứng lưu nguyên lỗi base; suite_comparison.json đối chiếu từng tên lỗi,0tên mới. Cả3tệp server đỏ trên base. Legacy server riêng final65/65 (gồm21G19) so base44/44;0lỗi mới trên bộ thiên phú/jobs3/HUD.

## Phạm vi và đối chiếu spec

`git diff --name-status <base>` (sau thêm đúng một mục KNOWLEDGE, không có tệp ngoài allowlist):

```text
M	KNOWLEDGE.md
A	docs/G19_REPORT.md
M	js/shared/talent/core.js
A	js/shared/talent/v2.js
M	server/src/api/talents.js
A	server/src/db/migrations/232_talent_v2.sql
M	server/src/game/talent/bridge.js
M	server/src/game/talent/core.js
A	server/src/game/talent/v2.js
A	server/test/talent_v2_flag.test.js
A	server/test/talent_v2_jobs4.test.js
A	server/test/talent_v2_respec.test.js
A	server/test/talent_v2_wage.test.js
A	tests/v2/g19_effects.test.mjs
A	tests/v2/g19_story.test.mjs
```

Các tệp G0/G2, catalog branches-a/branches-b/text, store/effects/life-evidence, roles/group, content, main và migration cũ không đổi. Không sửa test talent cũ. consumer_scan.json: rg toàn js có0 import talent/v2, quét G3–G6 có0 lần đọc ctx.talent hoặc các khóa JOB_PARAMS. economy JSON/Markdown không đổi, git diff --check đạt. Cây Git sạch sau commit và sau chạy economy_sim; bằng chứng scope_final.txt/source_manifest.json/economy_clean.txt. Không world/asset/geometry nên tools/diag.mjs và tools/waterbfs.mjs không áp dụng.

Bằng chứng grep (exit1 là không có kết quả, không phải lỗi đọc tệp):

```sh
rg -n '(?:shared/)?talent/v2(?:\.js)?' js --glob '*.js'
# exit1, 0 kết quả
rg -n 'ctx\??\.talent|timingWindowMul|toleranceMul|patienceMul|choiceTimeMul|capacityMul|stabilityMul|actionTimeMul|previewCount|retryCount' js/shared/v2/jobs js/jobs4
# exit1, 0 kết quả
```

Bất đồng/điều chỉnh theo thứ tự ưu tiên task:

- BUILD_PLAN ghi sửa catalog A/B; G19 yêu cầu lớp độc lập: catalog files not edited. Text v1/UI chưa đổi.
- GDD đặt mức ảnh hưởng khoảng20–30%; giữ đúng bảng G19, counts là số thông tin/lượt, t5 là quyền vai, sport.t3/t4 giữ consumer v1; không biến thành hệ số tiền/XP.
- Tài liệu talent cũ nói giới hạn respec168giờ/nhánh khác hoặc gate craft cũ; luật server base và task G19 thắng. Không thêm cooldown, không thay STORY_BRANCHES.
- Facts gốc nói bus bỏ extra keys; validator thực tế reject chúng. Dùng đúng6keys và đọc task_id từ shiftId.
- Primer cũ nói chưa có jobs4 và reserved migrations sau220; base thực có G2/G18a/các feature khác. Dùng schema/export thật, không dựng engine khác.
- git log không có G18 vì snapshot làm phẳng; source chapterClaims và report có sẵn nên tích hợp G18a, không giả coi thiếu chỉ vì log.
- G2 thêm durable start counter/verified columns; spec G19 chỉ định accepted/finished cho talent và q-local played reader. Theo spec này, không dùng salary/jobXP/talentXpMul đã lưu để cấp thưởng lần nữa.
- CONTRACTS/G0c hiện có thêm shop4_counter/quest vào earnedToday. Dùng G2 history nguyên bản rồi cộng talent_role_wage, giữ đủ các nguồn thay vì tự sao SQL G0.
- Môi trường thực thiếu root node_modules/three dù dispatch nói --deps both; PGlite/ws phía server dùng được. Không cài gói; lệnh v2 không loader đỏ cùng base. Không mở game/browser thủ công; bài G3c cũ trong lệnh v2 bắt buộc có tự chạy kiểm layout, chỉ ghi lỗi chức năng, không kết luận hiệu năng.

## Left for later

- I1 truyền talentV2.params thành ctx.talent trong offers G2, quầy G8, dialogue G12, photo mission G16. G3–G6 đọc ctx.talent; base hiện chưa plugin nào đọc (không sửa file owner khác).
- G18a đã nối questClaimed và reconcile; không còn handoff chapterDone trống. G18 server nội dung vẫn cần đi qua hook quest3 này.
- G2 accept/start phải từ chối talent_work_slot còn làm; hiện G19 chỉ chặn chiều reserve→jobs4. G2 history phải cộng talent_role_wage để cùng trần ngày cả hai chiều.
- HUD groupXpBonusPct trong store.js hiện phản ánh cả bonus dưới18; G14/I1 cần nhãn phù hợp. UI chuyển sang v2 text và freeRespecAvailable cũng thuộc G14/I1.
- Production role policy rolePlan/prepareRole/activateRole/verifyRoleAction/closeRole, seats/routes/photos/inventory/completeRole còn thiếu. Route vai tiếp tục fail503 khi thiếu capability, không tuyên bố vai đã chơi trọn.
- Solo không có lớp thiên phú. Không dùng fixture để nhận nghiệm thu gameplay/browser/GPU. PGlite không chứng minh serialization row-lock trên PostgreSQL thật.
- Các gate suite cũ: G0 pin migration/bảng; thiếu root Three; G3c layout; lỗi client/server kế thừa cần owner riêng xử lý. Không nới kiểm của họ trong G19.

STATUS: PARTIAL: G19 items 1–7, 29 kiểm mới và legacy parity hoàn tất / gate toàn suite kế thừa còn đỏ; nối consumer I1 và role adapters ngoài phạm vi
