# DACAU2A — Báo cáo bàn giao

Ngày 17/11/2026 (VN). BASE duy nhất: `811ae2d423b0199280664dc7951da234d2abab72`. Nhánh cục bộ: `mac/DACAU2A`.

Đã triển khai bộ luật dùng chung, replay/thưởng trên máy chủ, bậc 1–8, tâng tự do tại điểm sân, giao diện PC/điện thoại, camera/hoạt ảnh procedural và lớp phủ TIER 0. Bậc 9–10 và daily chưa khả dụng khi chưa có extension B. Các cổng mới và danh sách keep-green đạt; các lỗi BASE/env được đối chiếu riêng bên dưới. Phần đánh bóng chưa hoàn tất được ghi rõ theo R7, không đánh đồng với cổng luật/thưởng.

Các commit triển khai:

- `0f8d800e42548fe3b5a1825b0607c4f3fbbab7db` — Thêm đá cầu bậc thang, replay máy chủ và lớp phủ TIER 0.
- `39a96d01cebaec9147ff1d0ca7c45c2db152a29d` — Sửa mở bậc theo sao, giữ chuỗi chuyền và chốt nhịp gót.
- `a4bdeebfa109913a50f1f53b796a8d0c19fc2919` — Chốt nhịp trống, giao diện chạm và oracle manifest đá cầu.
- `50a1de834090e164835f4f048b73299cae1891ef` — Bổ sung kiểm kê xác thực cho API đá cầu.
- `f1fd1e5b04b415ae184602c3da10c3394639912a` — Ghi nhận điểm kiểm quyền trước giao dịch đá cầu (census row).

- `e4c7a98059504051b61b24c4b33261f80a95284e` — Giữ nhịp đá cầu khi khung hình tạm ngừng; khai báo input Git bắt buộc của oracle bảo toàn byte.

Không push/deploy/release, không đổi hoặc repin ASSETS_SHA, không cài gói/fetch, không dùng agent con. Tính năng đã đóng băng trước checkpoint T+170 phút để dành thời gian cho gates và gói owner. Sau khi đóng băng chỉ sửa cổng kiểm kê và lỗi đồng hồ R12 được hồi quy tái hiện; không thêm tính năng.

## Tệp thay đổi

54 tệp mã/test/metadata, cộng `docs/DACAU2A_REPORT.md` là 55 tệp trong Git. Bản báo cáo giống hệt được ghi tại E=`/Users/macstudio/hp-world-work/jobs-out/DACAU2A`. Danh sách đầy đủ:

- Luật: `js/shared/shuttle_flight.js`, `js/shared/shuttle_judge.js`, `js/shared/shuttle_levels.js`, `js/shared/shuttle_score.js`, `js/shared/shuttle_sim.js`, `js/shared/shuttle_rewards.js`; wrapper duy nhất trong `js/shared/life.js`.
- Client: `js/shuttle/registry.js`, `js/shuttle/controller.js`, `js/shuttle/solo_store.js`, `js/shuttle/index.js`, `js/shuttle/ext_b.js`, `js/shuttle/ext_c.js`; tích hợp ngoài mount trong `js/life.js`; đúng một getter trong `js/life_solo.js`.
- Hình ảnh/UI: `js/act3d/shuttle.js`, `js/act3d/shuttle_anim.js`, `js/ui3/shuttle-ladder.js`, `js/ui3/act-hud-shuttle.js`, `js/ui3/shuttle-stage2d.js`, `css/ui3/shuttle.css`, `content/shuttle/copy.json`; chỉ phương thức `playClip` trong `js/character.js`.
- Server: `server/src/game/shuttle2.js`, `server/src/game/shuttle2_ext_b.js`, `server/src/game/shuttle2_ext_c.js`, `server/src/api/shuttle.js`, `server/src/db/migrations/262_shuttle2.sql`; `server/src/main.js`, `server/src/admin/erase.js`, `server/src/game/talent/life-evidence.js`, `server/src/game/talent/core.js`, `server/src/api/talents.js` theo các hook hẹp đã duyệt.
- Test mới: `tests/shuttle/a_flight.test.mjs`, `a_judge.test.mjs`, `a_levels.test.mjs`, `a_replay.test.mjs`, `a_ui.test.mjs`, `a_anim.test.mjs`, `a_legacy.test.mjs`, `a_manifest.test.mjs` (cùng thư mục `tests/shuttle/`); `server/test/shuttle2.test.js`.
- Oracle cũ: sáu tệp liệt kê chính xác ở mục “Test oracles updated”.
- Incidental: `server/test/fixtures/nx102/routes.json`, `server/test/fixtures/nx102/adapters.json`, một dòng registry trong `server/test/nx168_authority_context.test.js`.
- Đóng gói/tài liệu: một mục trong `tools/pages_manifest.json`, `tools/qa/shuttle_capture.mjs`, mục DACAU2A cuối `KNOWLEDGE.md`, báo cáo này.

`scope-audit.json`: body `function mount(`…`function buildWorld(` của LIFE giống BASE từng byte; bỏ đúng phương thức `playClip` mới thì character trở về nguyên byte BASE. Server LIFE/API, emote data, N1 wrapper, protocol, assets/ASSETS_SHA giữ nguyên. Không sửa vùng ACTGEAR, net/gateway/social hay công cụ kiểm chữ/build. Hai client stub đúng nguyên mẫu; hai server stub chỉ export `extend(svc,app){}`.

## Luật, replay và thưởng

Vật lý render dùng τ=7/9.81, k(t)=τ(1−exp(−t/τ)), nghiệm launch nghịch đảo theo điểm đích/thời gian/gió; tiếp đất sai số <1 mm trong test. Wrapper circle giữ signature/endpoints và `due=at+1600`, đỉnh cầu mới sớm hơn giữa chuyến. Phép exp chỉ dùng render: quyết định mô phỏng dùng ms/mm nguyên, hash seed và phép toán lượng tử hóa; test chặn exp/pow/sin/cos trên đường quyết định.

Có 10 hàng bậc/4 chặng/30 sao theo DESIGN. A chơi L1–8; L9–10 là dữ liệu và cổng extension. Cửa sổ bao gồm biên, má ngoài ×0,85, gót ×0,75, nhịp hai đùi dùng hàng riêng. Talent chỉ nới Được, tối đa 25%; Căn nhịp giới hạn ±80 ms. Ba bit sao độc lập, hợp với bit lưu; hỗ trợ giữ tối đa hai bit thấp nhất. Bậc kế trong chặng mở khi bậc trước có bất kỳ sao nào; Chặng 2 vẫn cần bit qua Bậc 2, Chặng 3/4 cần 9/16 sao.

Đóng các lỗ R3/R5/R9/R11/R12: free kết thúc sau 3 cầu rơi; L1–2 không hết mạng nhưng finish thiếu mục tiêu không được sao; replay tối đa 600 input, 2.000 incoming và 30 phút sim. Đuôi replay hữu hạn có ngân sách chuyến còn lại để tái hiện đầy đủ các cầu mất. `assist`/`offset_ms` đóng băng lúc start, giá trị gửi lại lúc finish bị bỏ qua. Đổi ở Pause áp dụng lượt sau. Sim loại thời gian pause; real timeout riêng 2 giờ, không kết thúc nhanh hơn `sim_ms−1500`. Fact XP dùng `[finish−sim_ms,finish]`, chỉ phát khi sim ≥30 s; gap input dài nhất đi qua luật AFK sẵn có. Empty finish L1/free được test dưới 50 ms.

Migration **262** còn trống trên BASE (migration lớn nhất khi dispatch là 245). Sáu bảng: `shuttle_progress`, `shuttle_runs`, `shuttle_free`, `shuttle_stats`, `shuttle_daily`, `shuttle_duo_log`; FK/xóa dây chuyền, giới hạn JSON 1 KB/4 KB/512 B, CHECK range, một open run/account, RLS và thu hồi quyền PUBLIC. Có `offset_ms`, các tổng thống kê sai số, index daily `(day,best DESC)`, duo `(a,day)/(b,day)` và xóa duo tường minh cho account tombstone.

`POST /v1/shuttle`: Bearer auth, limiter account 4/s burst12, canPlay/daily-limit, body16.384 B; chỉ nhận input log, không nhận sao/điểm/tiền/XP. Mọi bước lock account, replay, ledger/XP, progress, receipt nằm trong một transaction. Start kiểm WALK/SIT và ≤8 m từ (-9,102) cho L1–8/free. Finish lặp trả receipt đã lưu; một lượt mới cũng không trả lại tiền của bit cũ.

| Thưởng | Số tiền / XP | Khóa và source |
|---|---:|---|
| Mỗi bit sao mới | 500 đ; tổng 30 sao là 15.000 đ | `shuttle:star:<account>:<level>:<bit>`, source `shuttle_star`, job `shuttle`, flow `income` |
| Qua lần đầu L1–5 | 180 giây bonus = **15 XP** | `life:shuttle_clear:<level>` |
| Qua lần đầu L6–10 | 300 giây bonus = **25 XP** | cùng mẫu clear |
| Daily (B gọi helper) | 1.500 đ; 120 giây = **10 XP** | source `shuttle_daily`; XP `life:shuttle_daily:YYYY-MM-DD` |
| Duo rally30 / net thắng / thua (B xét điều kiện) | 500 / 600 / 300 đ | source `shuttle_duo` |
| Cap lặp chung | 4.000 đ/ngày VN | tổng ledger daily+duo, key-idempotent, không cap sao |

Tỷ lệ talent lịch sử **1 XP/12 giây** được giữ. `_shuttleBonusUnits=bonusSeconds×20000` được cộng ở cả hai công thức recompute ordinary/group. Fact duplicate không thêm XP. Daily, 3 trận net/ngày và 2 trận/cặp là hằng số/hợp đồng cho B, chưa phải chế độ online do A xây.

Solo dùng `hp3d.shuttle.v2`, đọc/ghi localStorage trong try/catch, replay cùng engine. Getter đúng byte với ACTGEAR1: `export const soloLifeWalletRef=()=>soloLifeWallet;`. Credit `shuttle:star:<level>:<bit>`, 500, kind `solo_life`; `paidBits` được lưu vĩnh viễn riêng trước credit, không dựa vào receipt wallet có thể bị prune. Không wallet thì lưu sao và không hiện chip tiền. Solo không phát XP online. Free chỉ lưu kỷ lục, không tiền.

Precision là evidence-only: ≥200 kicks và ≥98% Chuẩn, hoặc ≥100 sai số có độ lệch chuẩn <12 ms → `shuttle_precision` một lần khi có session; không ban/giảm thưởng. Achievement A: `shuttle_l2`, `shuttle_s2`, `shuttle_s3`, `shuttle_l10`, `shuttle_30`; achievement circle `shuttle_ten` giữ nguyên.

## Registry contract cho B/C

Tham chiếu chính: comment đầu `js/shuttle/registry.js` và `KNOWLEDGE.md:28924`. Thứ tự init: tạo registry → bind progress → tab Bậc thang/Tự do của A → `ext_b.install(api)` → `ext_c.install(api)`. Server tạo/provide service → B.extend → C.extend, mỗi hook một lần.

| API client | Đối số/kết quả |
|---|---|
| `registerTab` | `{id,order,vi,en,mount(host,phone,api)→{destroy?}|void}`; sort order rồi id |
| `registerHeaderAction` | `{id,vi,en,icon,open(api)}` |
| `registerResultSlot` | `fn(result)→Element|null`; theo thứ tự đăng ký |
| `registerPlayMode` | `(mode,{where:{x,z,r,label},start(level,settings,api)})`; B sở hữu distance gate/lifecycle của net/daily |
| `registerSimMode` | `(mode,factory(level,opts)→{next,press,tick,result,finish,maxFlightMs})`; cùng registry pure engine |
| `registerSkinProvider` | `fn(tier)→{materials:{base,feathers},glow,css}|null`; provider cuối khác null thắng; css cho swatch TIER0 |
| `getProgress` | Promise `{levels:[{level,bits,stars,best,cleared,open}],totalStars,unlockedStages,free:{best,bestStreak},windowPct,achievements,unlockedKinds}` |
| `events` | EventTarget, CustomEvent detail: `run:start`, `run:end`, `progress` |
| `toast` | `{icon,title:UiText,sub:UiText}`, 3,2 s, tối đa hai |

Các đăng ký client trả hàm unregister. `ctx.shuttle` còn có `open`, `mountCard`, `start`, `command`, `settings`, `controller`, `soloStore`, `active`, `destroy`. Receipt có `starsBefore`, `starsAfter`, `stagesCleared[]`, `newBits`, `newStars`, `money`, `bonusXp`, `playXp`, `newRecord`, `unlockedStages[]`, `newAchievements[]`, `chips[]`. `ok` là boolean transport, số lần Được là `okCount`.

Server: `command`, `progress(q,id)`, `payRepeatable(q,id,key,source,amount)`, `grantBonusXp(q,id,sourceId,seconds)`, `registerAction(name,fn(q,id,body))`, `registerLevelSim(key,factory)`, `registerLevel(levelOrMode,{sim,beforeStart(q,id,body,pos)→{seed?},afterFinish(q,id,run,result)→{chips}})`, `erase(q,id)`. beforeStart sau unlock/on-foot và trước abandon/insert; afterFinish sau replay/progress/XP và trước ghi receipt. Hook chạy trong cùng transaction có account lock. Thiếu net/daily handler → `not_available`.

B chèn KNOWLEDGE trước `## 2026-11-16 CIFIX119 — oracle đèn sân sau tinh chỉnh cuối NQCAMPUS4M`; C trước `## 2026-11-15 NHAKEN2H — gộp đúng chủ và đọc chi tiết Nhà Kèn`. Hai anchor khác nhau, không dùng anchor ACTGEAR C9.

## Client, TIER và phần còn lại

PC bắt Space/click khi down, chống repeat/text input; chọn receiver bằng phím/hover; điện thoại dùng pointerdown, touch-action:none, swipe 90 ms, press timestamp ban đầu. Guard timestamp lệch performance >1 s; auto-pause hidden/pagehide/blur và gap frame >250 ms. Render và judge dùng cùng sim clock performance, loại pause. Gap frame đóng băng tại khung đã render trước đó; regression60giây trước sửa báo60200≠200ms, sau sửa200ms và không mất mạng (`frame-hitch-before.log`, `frame-hitch-after.log`). TIER quyết chất lượng, touch chỉ quyết UI/input. Âm kick/chime/drum tổng hợp, không recording/AI voice.

TIER≥1 pin pose, camera blend 0,6 s, FOV55/68, spring và collision kite, chị Mỹ/Tùng/Na makeHumanoid. Cầu đỏ/feather atlas procedural, ring/needle/receiver DOM và mesh không chữ. Có stance, inside/outside/thigh/heel/high/smash, miss/celebrate; clip engine cũ không đổi. Test rig thật kiểm contact +80 ms ±1 frame và foot penetration ≤2 cm; đo4ms/step trong `animation-kinematics.json` cho cả6kick clip đạt peak đúng80ms (sai số0), xuyên sàn lớn nhất0,016439m (gót); `kieu_da.jpg` có 16 góc trước/bên đánh dấu contact. Smash T0/T1 không nhảy.

Các khác biệt/giới hạn được ghi nhận:

1. TIER0 ở `js/ui3/shuttle-stage2d.js`, ngoài LIFE mount byte-identical theo WRITE_SET; cùng controller/engine và input aim.
2. Free có 3 cầu mất và replay hữu hạn thay vì chạy vô hạn; settings cố định từ start; cap sim30 phút/real2 giờ và interval XP trừ pause, theo R3/R5/R9.
3. Quyết định ms/mm nguyên; hệ số cửa sổ làm tròn ms nhất quán thay vì dựa số minh họa lẻ trong thiết kế, để replay không phụ thuộc exp của JavaScriptCore.
4. Tên chủ duyệt giữ nguyên. Copy class `name` VI22/EN28, tối đa hai dòng ở390px; notice/label/chip vẫn30/16/24 (EN37/20/30), theo R13. Tất cả copy JSON đi qua contentTable/contentText/setUiText; không text canvas/SVG text. UI không có free text.
5. E mở ladder bằng priority `dist×0,25` gần sân, kể cả fallback cache quest desk; regression dùng provider thật. Story đã join/tournament mở circle cũ và đếm hits thật (R4), không phá story. Tự do→Vòng phố vẫn mở view circle cũ.
6. Demo bậc là minh họa procedural hai người chung, chưa có clip dạy riêng hoàn chỉnh cho từng bậc. Render chuyền ra/đáp lại NPC được đơn giản hóa thành incoming flights; luật receiver/chest/chuỗi vẫn do simulator quyết. Đây là phần đánh bóng còn lại của A theo checkpoint R7.
7. Nameplate story rất lớn ở gần camera được tạm ẩn/khôi phục khi vào/ra 3D. NPC cư dân có sẵn vẫn hiện ở sân; chưa thiết kế lại các biển tên xa sân. Các giới hạn world này thấy trung thực trong ảnh TIER0/ladder.
8. B còn làm net9–10, daily, friends/Hội, duo, Vòng phố, CAPS/PROTO; C/ACTGEAR còn cosmetics/Cầu của tôi/sạp Chợ Sắt và route guidance ACTGEAR2. Solo ở mọi nơi và online2v2 giữ phase2. Không viết phần của B/C ngoài stub/hook được giao.

Meshy: 0 clip, 0 credit.

## Kiểm thử trước/sau BASE

Mọi test mới dưới `tests/shuttle/` và `server/test/shuttle2.test.js` tự import register ở statement đầu rồi mới import repo động, chạy được cả plain và preload.

| Kiểm | BASE | Bản giao |
|---|---|---|
| Keep-green bắt buộc: LIFE/server LIFE, phoneact, act_style_a, activity_input, tests/talent/**, club_tournaments | 278/278 plain; 278/278 preload | không sửa các tệp này; xanh trong bộ318 |
| Focused + toàn keep-green | chưa có module mới | **318/318 plain**, **318/318 preload**, không skip/cancel |
| Fails-on-base: a_legacy | đỏ1/1 cả hai cách: đỉnh parabola cũ đúng800ms | xanh: drag apex sớm hơn800ms, signature/endpoints giữ |
| Manifest oracle callbacks/wrappers | pin cũ không chấp nhận include bắt buộc | 18/18 cả hai cách; controls missing/duplicate/wildcard/reason/position/unrelated bytes đều bị từ chối |
| I1e off graph | 3/3 ở BASE | oracle bị tác động đã xanh cả hai cách; vẫn chặn js/main.js không được duyệt |
| Census API NX102 | production case1/1 | 16/16 plain và16/16 preload, cả kiểm âm tính |
| Census authority NX168 | 2/2 | 2/2 plain và2/2 preload sau thêm đúng registry row, giữ mọi negative control |

Lệnh bộ318 (timeout1200s, concurrency1), với/không `--import ./tests/net/register.mjs`:

```sh
node --test --test-concurrency=1 tests/shuttle/a_*.test.mjs server/test/shuttle2.test.js tests/life_rules.test.mjs tests/phoneact.test.mjs tests/act_style_a.test.mjs tests/activity_input.test.mjs tests/talent/**/*.test.mjs server/test/life.test.js server/test/club_tournaments.test.js
```

Bằng chứng E: `e10-ui-final-plain.log`, `e10-ui-final-preload.log`, `required-final-plain.log`, `required-final-preload.log`, `base-keep-plain.log`, `base-keep-preload.log`, `fails-on-base-plain.log`, `fails-on-base-preload.log`, `manifest-oracles-final-{plain,preload}.log`, `i1e-offgraph-final-{plain,preload}.log`, `nx102-census-final-{plain,preload}.log`. Server tests kiểm gates khoảng cách/stars/vehicle, too-fast, replay/ledger/XP idempotency, pause60 phút không thêm XP, bonus recompute/group, cap0/1500/3500/4000, erase duo và precision evidence. Input giả >600, aim/flags sai và thời gian đảo bị từ chối.

## Selector và phân loại hồi quy

Lệnh chính đã chạy đúng BASE, timeout5.400s, không full suite:

```sh
timeout 5400s node --import E/test_force_exit.mjs /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 811ae2d423b0199280664dc7951da234d2abab72 --test-timeout 180000 --run
```

Preload chỉ thêm `--test-force-exit` cho Node runner con theo ngoại lệ được cho phép; không sửa selector/test. Lượt không force-exit trước đó timeout với exit124, đã được thay bằng lượt chính có giới hạn riêng, không tín hiệu vào process job khác. Các browser test hiện hữu được chạy headless như selector chọn, không dừng vì scope Node-only của test mới. `TEST_SELECT_WAIT`/queue là chờ slot hợp lệ.

```text
TEST_SELECT pass=9401 fail=51 files=844 ms=4610740 skip=70
TEST_SELECT pass=974 fail=15 files=78 ms=574309 skip=14
```

Dòng đầu là lượt chính (`test-select-final.log`); dòng sau là lượt delta (`test-select-delta.log`). Đây là kết quả raw, bao gồm các lỗi có sẵn và oracle cần cập nhật; các cổng sửa lại được ghi bên dưới.

**SELECTOR_FULL_SKIPPED**: sau các dòng census incidental, plan cuối yêu cầu FULL vì `server/test/fixtures/nx102/adapters.json` được92test dùng (>40); routes.json được90test dùng. Không chạy1926test. Đã dùng API selector nguyên trạng để chọn riêng từng tệp đổi; với hai fixture, dùng chính reach/modesOf/stemHits của selector để lấy tập dependency/name trước ngưỡng FULL, và xác nhận số lượng khớp `selectedBeforeFull=92` ở từng tệp. Hợp tất cả là849test (trước Darwin quarantine), đúng `selectedBeforeFull` của plan chung. Bằng chứng `selector-per-file.json`, `selector-plan-census.json`; xác nhận cuối gồm cả báo cáo: `selector-per-file-final.json`, `selector-plan-final.json`, vẫn849 và missing=[]. Chạy thêm delta `tests/net/traffic_routes.test.mjs`, `tests/phone_routes.test.mjs`, `tests/shuttle/a_manifest.test.mjs` qua selector (79test được chọn, full=no); phần mở rộng `gfx_gbrhffu_handoff` đã xanh riêng trong `selector-delta.log`. Danh sách regression bắt buộc vẫn chạy đủ318cả hai cách. Không bỏ chọn test bằng sửa tool/cấu hình.

Các lỗi raw còn ghi ở thời điểm file cũ được selector nạp được chia như sau; mọi lỗi thuộc A đã sửa và kiểm lại file/wrapper tác động, không coi số đỏ của lượt cũ là kết quả xanh:

| Tệp/nhóm | Kết luận và bằng chứng |
|---|---|
| `tests/net/nx77_traffic_fixture_isolation.test.mjs:108` (1 trong delta) | **base/env, chập chờn**: snapshot ps của fixture nhanh chỉ thấy1owned thay vì≥3; exit0, không survivors. Đã tái hiện đúng assertion với test/helper BASE trong cùng cwd của lượt selector (`nx77-base-cwd-recheck-2.log`); nguồn test/probe/process-tree/proc_tree/register trùng hash pinned BASE (`nx77-source-parity.json`). Cả BASE/current cũng có lượt đạt (`nx77-{base,current}.log`), không sửa test/fixture. |
| `tests/nx86_mackit_negative_fixture.test.mjs` (4) | **base/env**: Python prctl không có trên Darwin, lỗi giống BASE; `base-env-force-exit.log`. |
| `tests/v2/i1e_activation.test.mjs` (1) | **base/env**: cleanup đọc `/proc` không tồn tại, cùng stack BASE; `base-env-force-exit.log`. |
| `tests/v2/i1e_proof.test.mjs` (1 ban đầu) | Oracle offgraph cần adapter R18; đã sửa hẹp và xanh cả hai cách. Không đổ cho BASE. |
| `tests/v2/nx07_migration_scope.test.mjs` (2) | **base/env**: supervisor yêu cầu Linux `/proc`/prctl; `nx07-current.log`, `nx07-base.log`. |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` (4) | **base/env**: cùng Darwin supervisor/setup hold lỗi; `base-nx75-nx76.log` và raw selector. |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` (8) | **base/env**: thiếu launcher Linux `/opt/box/game-shot.mjs`; BASE tái hiện8lỗi tương ứng; `base-nx75-nx76.log`. |
| `tests/pages/build_pages.test.mjs` (1) | **base/env**: `D_portrait_man_ga.webp` checkout10650B so với pin42648B, giống hệt BASE (`pages-head-final.log`, `pages-head-base.log`). Không sửa assets/pin. Hai build thực tế vẫn errors=[]/đủ19file. |
| `tests/pages/cifix112_registered_school_oracles.test.mjs` (2), `cifix116_cultural_sign_manifest.test.mjs` (6), `rgclean3d_slice.test.mjs` (1), `rgclean3dfu_oracles.test.mjs` (2) | Pin manifest cũ từ chối một row được Task6 cho phép. Hai oracle normalization đã cập nhật exact include; wrappers18/18 plain/preload. Không coi đây là lỗi môi trường. |
| `tests/pages/rgclean3g_slice.test.mjs` (2cancel) | **base/env**: VM dynamic import “Promise resolution is still pending but the event loop has already resolved”; identical BASE (`rgclean3g-current.log`, `rgclean3g-base.log`). |
| `tests/nq/nqname_identity.test.mjs` (2cancel) | **base/env**: cùng VM/pending-import trên BASE (`nqname-current.log`, `nqname-base.log`). |
| `server/test/i1a_economy.test.js` (1) | **base/env**: mkdtemp `/work/i1a-restart-*` không tồn tại; `server-env-current.log`, `server-env-base.log`. |
| `server/test/i1e_internal.test.js` (1) | **base/env**: đọc `/proc/self/task/<pid>/children`; cùng hai log server-env. |
| `server/test/nx102_route_census.test.js` (8 ban đầu) | Hai row registry/adapter incidental mới bắt buộc; sau sửa, cả16test + negative controls xanh plain/preload. BASE production case xanh1/1, không sửa assertion. |
| `server/test/nx168_authority_context.test.js` (1 ban đầu) | Registry kiểm kê chưa biết pre-transaction authority call của route mới; thêm đúng một row census, assertion/negative controls không đổi. 2/2 plain/preload (`nx168-context-final-{plain,preload}.log`); BASE2/2. |
| `server/test/nx140_gateway_seq_fuzz.test.js` (3) | **base/env**: negative replay `verified=false` tại18/33, seeded run lỗi `child-rss-ceiling` ở resource-baseline; tái hiện đúng BASE (`nx140-{current,base}.log`, `nx140-seeded-{current,base}.log`). Không đổi giới hạn RSS/test. |

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs`: quarantine do `/proc` và rủi ro detached watchdog trên Mac, **base/env** theo preamble; laptop CI chạy lại Linux. Giữ nguyên chính sách host, không cố chạy/kill fixture này.

Lượt delta còn phát hiện E10 yêu cầu khai báo input Git ở test mới. `a_ui` nay dùng helper `gitHas` và bắt buộc cả ba object BASE tồn tại, không skip. E10 cùng a_ui đạt16/16 plain và preload (`e10-ui-final-{plain,preload}.log`). Không sửa checker/allow-list E10.


## Các cổng nội dung, build và QA

- `node tools/check_i18n_content.mjs --ci`: exit0, 411 files/167 findings có sẵn được CI chấp nhận (`i18n-content-final.log`).
- `node tools/check_i18n_js.mjs --ci`: **exit0 ở cả BASE và bản giao**. CI ratchet pass=true, newFindings=[], growth=[]; 9.036 strict findings có sẵn được baseline chấp nhận, added=[]/removed=[] (`i18n-js-ci-{base,final}.json`, `i18n-js-ci-receipt.json`, `i18n-js-delta.json`). Không sửa/suppress công cụ hoặc baseline. Lượt kiểm cuối tại runtime HEAD còn trùng nguyên output với lượt trước (`i18n-js-runtime-final.log`).
- Gate provenance thật `checkContent(file,releaseText(file,s).check,rules,s).errors=[]` cho mọi module text mới/đụng đến (`text-gate.json`, a_ui). `node tools/ci_brand_grep.mjs`: exit0, content0hits; các dòng diagnostic encoded literal vốn có vẫn giữ (`brand-final.log`).
- planBuild/buildPages default và phocang tại runtime HEAD `e4c7a98059504051b61b24c4b33261f80a95284e`: **errors=[]**, đủ **19/19** JS/CSS/JSON mới trong hai dist. Cả hai đã được dựng lại sau bản sửa clock R12; sau HEAD này chỉ thêm báo cáo. Receipts: `build-final-default.json`, `build-final-phocang.json`; outputs `dist-final-default/`, `dist-final-phocang/`. Một lần thử nhiều scan trong cùng tiến trình vượt heap mặc định (`build-check.log`); chạy lại mỗi project một tiến trình timeout1200s/heap6GB đã đạt. Đây là build cục bộ, không deploy.
- `node tools/check_assets.mjs`: exit0/ĐỦ (`check-assets.log`), ASSETS_SHA không đổi; thông báo ref asset-storage khác pin có sẵn được ghi nhận, không repin. Test pages HEAD vẫn có asset-size mismatch BASE/env bên dưới.
- `tools/waterbfs.mjs`: exit0, các bến tới được (`waterbfs.log`, `water_debug.png`).
- `tools/diag.mjs`: TIER3/Metal, **0 lỗi JS**, tất cả thực thể OK (`diag-t3-assets.log`).
- `tools/tour.mjs`: TIER0,1,2,3 đều **27 ảnh + ảnh tại shuttle**, **0 lỗi JS**; grid đã xem. Logs `tour-t0-clean.log`, `tour-t1.log`, `tour-t2.log`, `tour-t3.log`; outputs `tour-clean-t0/`, `tour-current-t1/`, `tour-current-t2/`, `tour-current-t3/`, mỗi nơi có `metal.json`. Runner QA E dùng listen0, seed cố định, gpulock/Metal, chặn request bên ngoài và finally đóng server/Chrome. Thiếu asset checkout như lechan.glb được phục vụ từ dist cục bộ đã dựng thành công với cùng pin; không sửa asset/fetch. Các lần thử404/chờ lease trước lần sạch giữ trong E làm chẩn đoán.

## Hiệu năng và gói owner

GPU ở **mỗi hàng**: `__hp.gpu = ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`; TIER lấy từ `__hp.tier` thực, không suy từ touch. Bằng chứng `capture-metrics.json`.

| __hp.tier | Logic mean ms/frame | p95 | Max block chuẩn hóa | Extra draws (ngoài bodies) | Shuttle tris | Texture | Trail | NPC mới |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 0 | 0.001603 | 0.003125 | 0.014062 | 0 | 0 | — | 0 | 0 |
| 1 | 0.001562 | 0.003125 | 0.010937 | 6 | 18 | 256 | 8 | 1 |
| 2 | 0.001588 | 0.003125 | 0.010938 | 6 | 116 | 512 | 24 | 3 |
| 3 | 0.001588 | 0.003125 | 0.010938 | 6 | 116 | 512 | 24 | 3 |

Mỗi tier đo20.480 frames qua L1–8/197 kicks, block64frames, bỏ8block warmup; gồm tick/judge/result/flight render math. Đây là thời gian block chia frame (giảm nhiễu độ phân giải performance), không cam kết thời gian xấu nhất từng frame hay FPS toàn world. Cả max block chuẩn hóa cũng dưới0,3ms. Draw calls đo bằng renderer trên group sân, loại bodies, không chỉ lấy hằng số báo cáo. Không cộng draw của thế giới cũ vào feature; NPC mới tối đa3, thêm cư dân có sẵn vẫn dưới giới hạn5. T0 không thêm sân3D/camera. Chưa có tính năng mới ở BASE nên không gán số đo feature giả cho BASE.


Gói duy nhất `E/owner/`, đúng8tệp; `owner-gates.json` pass=true: Metal, không pageerror/overflow, control play ≥44px/nằm trong viewport/hit-test được, budgets đạt,9boards. Đã xem trực tiếp bảy ảnh JPEG cuối; không tạo gói owner thứ hai.

| Tệp | Nội dung |
|---|---|
| `so_sanh_bac_thang_pc_dem.jpg` | Ladder-PC gốc / game1440×900 đêm,12/30,L6 |
| `so_sanh_bac_thang_dt_ngay.jpg` | Ladder-Phone gốc / game390×844 ngày,5/30,L3 |
| `so_sanh_choi_pc_dem_bac7.jpg` | Play-PC / L7, gọi anh Tùng, vòng accent, coach |
| `so_sanh_choi_dt_ngay_bac2.jpg` | Play-Phone / L2, thumb hint và pause44px rõ |
| `so_sanh_ket_qua.jpg` | Result gốc / qua / chưa qua từ receipt solo / kỷ lục mới |
| `tier0_lop_phu.jpg` | TIER0 PC và điện thoại, cùng luật |
| `kieu_da.jpg` | 8 clip×2 góc trước/bên, đánh dấu +80ms |
| `tom_tat.txt` | 8 dòng tiếng Việt, tiền/XP và phần B/C |

Capture cuối đã chạy lại tại runtime HEAD `e4c7a98059504051b61b24c4b33261f80a95284e`. `tools/qa/shuttle_capture.mjs` dùng port0, gpulock, ANGLE Metal, chặn network và đóng Chrome/server trong finally. State12/30 và5/30 được seed ở key của solo store rồi đi qua API/store thật; kết quả không giả lập trả lời server. Không có wallet gắn thì ảnh kết quả đúng quy tắc không vẽ chip tiền/XP online.

Chín board **Main, Ladder-PC, Ladder-Phone, Play-PC, Play-Phone, Net-Phone, Result, Modes, System** đều được render từ file:// attachment ở artboard gốc. Attachment thiếu `support.js`/blob runtime, nên vài vùng giữ moustache template/hiện trống như Chrome thực sự render; ảnh giữ nguyên trạng, không dựng lại board giả. Raw board nằm `E/capture/board-*.png`, kích thước trong `capture-metrics.json`.

## Test oracles updated

Áp dụng ngoại lệ owner “TEST ORACLES OUTSIDE WRITE_SET” ngày14/11: assertion ghim đúng hành vi cũ mà Task/R18 bắt buộc thay được cập nhật tối thiểu. Không xóa test hoặc nới assertion tính năng khác.

| Tệp:line | Trước → sau | Quyết định bắt buộc và bảo vệ giữ lại |
|---|---|---|
| `tests/j13a_allocation.test.mjs:5` | Budget chess220KiB cộng mọi act3d JS → chỉ trừ đúng `shuttle.js`, `shuttle_anim.js` khỏi tổng byte | Task4/5 bắt buộc thêm hai module tại act3d. Mọi scan brand/frame và budget chess còn nguyên; a_anim đặt budget riêng shuttle≤20KiB. |
| `tests/nx39_board_payload.test.mjs:29` | Cùng phạm vi tổng act3d → cùng hai tên loại khỏi tổng chess | Task4/5; các payload/order/hash/budget chess khác giữ nguyên. |
| `tests/npcidle3.test.mjs:124` | Hash character BASE `a6b11fb20339b824df70a654964e6557f6fdd9310b885b62d4bc0b87a1bf797f` → `bb64e54d58476d2b14084f78fb6d3323c4aef6990d867bbf2251b2fbb25dc734` | Task5 bắt buộc một playClip. Bốn file còn lại vẫn hash BASE; a_ui bỏ đúng method rồi so nguyên byte character BASE. |
| `tests/v2/i1e_proof.test.mjs:28` | `checkOffIsolation(graph,changed)` → thêm allowed đúng `js/v2/integration/ports.js` cùng allow-list cũ | R18 chỉ định dùng authenticated adapter này. Không sửa ports; cạnh import từ A làm nó xuất hiện trong graph. Assertions unknown/missing/gated, allow-list gốc và control cấm js/main.js giữ nguyên. |
| `tests/pages/rgclean3b_slice.test.mjs:340` và `:343` | Normalize sáu include đã duyệt → thêm đúng một regex include `content/shuttle/copy.json`, exact reason và vị trí | Task6 cần copy JSON, WRITE_SET cho tối đa một manifest row. Không wildcard allowance, hash phần còn lại nguyên byte; a_manifest chạy callback thật và mọi negative mutation. |
| `tests/pages/rgclean3d_slice.test.mjs:226` và `:231` | Cùng mẫu normalize → cùng regex shuttle exact | Cùng quyết định Task6/manifest. CIFIX112/CIFIX116 wrappers và negative controls18/18 cả plain/preload. |

## Incidental

Đúng **3 dòng thêm**, không sửa assertion/logic: `server/test/fixtures/nx102/routes.json:148` khai báo route POST/v1/shuttle, auth player, cả off/on, source api/shuttle.js:15; `server/test/fixtures/nx102/adapters.json:119` thêm adapter state/read, Bearer và limiter account binding `limiter`. Lý do: endpoint mới Task2 làm discovery thấy route chưa phân loại, dừng mọi probe. Ngoại lệ “CENSUS INCIDENTAL” cho phép registry row≤10dòng. Sau thêm, test thật xác minh auth/u18/deleted/banned/burst và tất cả negative probes,16/16 mỗi cách; không thêm gap allowance.

Dòng thứ ba là `server/test/nx168_authority_context.test.js:41`: trước chưa có caller `api/shuttle.js`; sau thêm `['api/shuttle.js','claims.sub',1,'HTTP identity before service transaction']` vào dữ liệu census, theo đúng Task2 sao chép gate LIFE trước service transaction. Không sửa `audit`, assertions, danh sách transactional/adapters hoặc negative controls. 2/2 cả hai chế độ; mọi caller mới chưa review vẫn bị từ chối.

Không có incidental census/count khác được commit. Không sửa cơ chế deploy/text tools hoặc test của phần ngoài yêu cầu.

STATUS: GO
