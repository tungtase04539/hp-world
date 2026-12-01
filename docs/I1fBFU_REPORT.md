# I1fBFU — follow-up I1fB, review 08/11

Kết quả: **PARTIAL**. T3/T4/T7 đạt (T4 được chốt theo soft-cap contract ở I1fBFUFU); T1/T2/T5 còn gap producer nêu bên dưới và follow-up ở `docs/I1fBFUFU_REPORT.md`. T6 đã chạy một Chromium tuần tự và isolation xanh, nhưng gate trình duyệt tổng chưa xanh. Không chứng nhận toàn bộ F1–F3, fishing cup hoặc transport host đã hoàn tất.

## Nền, phạm vi và preconditions

- BASE `7ff5a697d1a282661d2451217a70923fcb73e75c` (bản sao noibo có I1fB). Candidate gồm các commit `158444c`, `5cb61cd`, `8716458`, `f834ad8` và commit chốt báo cáo tiếp theo. Bằng chứng ngoài repo: `/work/evidence/i1fbfu/`.
- Đã đọc primer trước; dùng `docs/I1f_REPORT.md` mục “Các điểm nguồn cần hoàn thành”, I1_CLIENT và jobs/boot để kiểm từng seam. Một tác tử; không cài gói, không push, không thay producer/server ngoài allowlist.
- `preconditions.json`: `jobs_factory:true`, `jobs_async_factory_literal:false`, `ship_refusal:true`, `offgraph_pin:true`, `shop_local_cap_read:true`, `pilot_phone:true`. BASE có `export function createI1ClientJobs` trả Promise được cache, không có literal `export async function createI1ClientJobs`; giữ contract thực tế. Chỉ sai literal này, không phải thiếu factory. Pin `cc566e6071eb233cae95e59eee7d5b5292fb111b072740ac00043238df6c638a` đã có: helper offGraph và pilot CSS giữ nguyên.
- BASE acceptance `acceptance-base.tap`:86/86,0fail/skip; candidate97/97. Không lấy hiệu tổng làm số cải thiện: candidate thêm test và import fixture suites. Lượt lỗi/checkpoint trong evidence được giữ nguyên.

## Lệnh acceptance chung A

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1f_*.test.mjs tests/v2/g4*_isolation.test.mjs tests/v2/i1c_qa.test.mjs tests/v2/g3d_pilot.test.mjs
```

Output nguyên dòng tổng kết (`acceptance-final-02.tap`, exit0):

```text
ℹ tests 97
ℹ suites 0
ℹ pass 97
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 143638.445387
```

Lệnh A chạy trên implementation cuối và CSS hit-area cuối; sau đó chỉ bổ sung assertion pointer/bàn phím của QA và tài liệu. HTTP parity trong suite dùng router, G2/G20/ledger thật; các proof/clock fixture được nêu trong test, không thay settlement/confirm/score.

## T1 — NOT DONE: G19 work-slot/talent exclusion solo

Không có synchronous solo work-slot seam. Không suy active role từ `primaryRole` (chỉ là lựa chọn UI). Online vẫn trả `work_slot_conflict`; chưa thể kiểm parity khi active talent thật.

Commands và output:

```sh
rg -n -i 'work.?slot|active.?role|workSlots' js/talent
```

Output rỗng, exit1. Kiểm hẹp owner:

```sh
rg -n 'export function createSoloAdapter|state:async|set_primary' js/talent/ui/model.js
rg -n 'async function reserve|async function settle|async function release|workSlots:' server/src/game/talent/bridge.js
rg -n 'work_slot_conflict|talent_work_slots' server/src/game/v2/integration/jobs.js
```

Output chỉ ra `model.js:31 createSoloAdapter(storage,catalog,initial=newSolo())`, `:35 state/command async`, `:40 primaryRole`; bridge `:27/:36/:37 reserve/settle/release async`, online `:62/:63` đọc `talent_work_slots` và `fail('work_slot_conflict')`. Command/exit/stdout nguyên văn giữ trong `producer-source-proof.json`; chữ ký đầy đủ ở bảng producer handoff của `docs/v2/I1_CLIENT.md`.

Lệnh A: output PASS `I1f honest job settlement uses counter and talent wages; rolled-back G20 collection retries exactly once`. Talent-wage cap test cũ vẫn xanh; đó không phải test active-role exclusion.

## T2 — NOT DONE: có G16 food/catch, chưa có toàn bộ learning/cup

Đã nối async I1c `so.api.confirm(entryId,proof)` sau outer G2 commit. `SoloStore.tx` giữ đồng bộ. Full recipe thật có `served && completeRecipe` chỉ được ghi hoc khi tim/nem hợp lệ đã tồn tại; không bịa find/taste/teacher evidence. Catch dùng `rollCatches({task,quality})` G6 thật, giữ maximum từng species trong G16. Fish wind và W lấy cùng sample của weather schedule.

Receipt tích hợp theo task/entry chỉ ghi sau confirm thành công; replay/reload không gọi confirm lần hai với receipt đã lưu. Retry G16 thất bại không trả wage lần hai. Nếu crash sau G16 commit nhưng trước receipt tích hợp, callback có thể gọi lại; G16 giữ tem/max mass idempotent. Không nhận atomic transaction xuyên hai owner async hoặc exactly-once callback qua crash.

Command: lệnh A nguyên văn ở trên, exit0,97/97. Output các test:

```text
✔ I1fBFU full food recipe confirms G16 cook once after commit, replay and reload keep its stamp
✔ I1fBFU seen-only, apprentice prep and invalid food logs do not learn a recipe
✔ I1fBFU full recipe after a seen-only import cannot bypass finding and tasting
✔ I1fBFU failed post-commit confirmation retries without a second job wage
✔ I1fBFU fish uses the same schedule wind, actual G6 catch and G16 evidence; replay preserves mass
```

NOT DONE vì `createSoloFood({store,tables,catalog,plugins,rng,now,so})` cần sync read/write và proofs.find/taste/teacherNear mà I1c chưa có. G6 `repair(account,state)` / `taskView(offer)` bị đóng trong wrapper luôn tạo engine; không có standalone recorder/cup port. G17 cups online-only: test `fishScore` thật xác minh masses, **không** chứng minh đã ghi cup registration/entitlement. Owner/chữ ký chính xác đã ghi ở I1_CLIENT; không thêm authority thay thế.

## T3 — DONE: solo ship dùng engine/store và active slot G2 chung

Thêm `createSoloPortMixed({engine,store,tables,now,rng,onEvent})` trong `js/v2/solo/port.js`; không tạo engine. Factory family cũ gọi cùng implementation, giữ API. I1 solo lobby dùng export này và các reservations G2 hiện có; HTTP giữ đường cũ.

Command: lệnh A nguyên văn ở trên, exit0,97/97. Output:

```text
✔ I1fBFU solo ship and ordinary work reserve the same G2 active slot in both directions
```

Test cả ordinary→ship và ship→ordinary; cancel ship giải phóng cùng slot, ordinary có thể nhận tiếp. Không dựng jobs engine thứ hai để lấy lobby.

## T4 — DONE theo soft-cap contract (I1fBFUFU T3)

Jobs, shop earned-today và tour settle đều đọc `soloJobHistory` qua `jobEarnedToday` có sẵn. Hợp receipt G20 với G2 done task còn pending, không cộng lại aggregate/solo_pending/job4_wage cùng task. Không đổi `shop_sim.js` hoặc công thức cap.

Command: lệnh A nguyên văn ở trên, exit0,97/97. Output:

```text
✔ I1fBFU job then real G4 counter and counter then job share one daily soft-cap threshold
✔ I1fBFU tour settlement reads G20 counter wages through the same daily history
✔ I1f honest job settlement uses counter and talent wages; rolled-back G20 collection retries exactly once
```

Hai chiều jobs/counter dùng menu, heartbeat, G4 score, G20 wallet thật và replay thực. Test chạm đúng cùng `dailyCap` sau việc đầu, việc sau nhận đúng một hệ số×0.5; tour đọc receipt counter và không cộng wage lại khi replay. Fixture cấp previous wages để đặt ngưỡng; không thay ledger/score.

```sh
rg -n 'jobWage|earnedToday >= dailyCap' js/shared/jobs3.js
sed -n '41p' docs/v2/CONTRACTS.md
```

Output owner `jobWage({base,minutesWorked=0,earnedToday=0,dailyCap=1500000,...})`, `if (earnedToday >= dailyCap) factor *= 0.5`; contract: “The cap is soft, never a zero-pay cutoff.” Follow-up I1fBFUFU xác nhận đây là acceptance: khoản đầu chạm đúng ngưỡng, khoản sau và khoản thứ ba chỉ nhân ×0.5, không chồng thành ×0.25; cả hai thứ tự job/counter và tour settle giữ cùng history. Ledger total bằng tổng wage receipt thật. Không đổi công thức cap. Flag-off shop source/graph giữ nguyên.

Command bổ sung I1fBFUFU:

```sh
node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/i1f_followup.test.mjs tests/v2/i1f_cap.test.mjs
```

Output `/work/evidence/i1fbfufu/focused-01.tap`, exit0: `tests18 pass18 fail0 cancelled0 skipped0 todo0 duration_ms37825.624285`. Hai test soft-cap job/counter và tour settle ở trên đều `ok`; khoản thứ ba và receipt sum đã được assertion trong test job/counter.

## T5 — NOT DONE: host transport chưa có scene/geometry/observation ports

Đã thêm browser assertion cho `xe_om` thật. Nó chỉ đạt khi actual offer/start và actual runner finish valid; không dùng route/geometry/telemetry hoặc score giả. `boot.js` giữ nguyên vì host không xuất các cổng cần thiết.

```sh
node tools/qa/i1f_jobs.mjs --out /work/evidence/i1fbfu/browser-last
```

Output cuối được ghi ở mục T6; `transport.json` ghi `started:false, finished:false, ok:false, offer.available:false, reason/gap:initial_observation_required, sceneAcquire:false`. Không nhận HTTP/fixture xe_om trong suite là host transport đã chơi được.

Owner/chữ ký: `js/main.js::gameCtx`, `js/vehicles.js::createVehicles(scene,groundHeight,waterHeight,spawns,resolveCollisions,opts={})`, `js/jobs4/transport/index.js::mountTransportJob(host,ports)`. Thiếu scene.acquire/update/dispose, controls.claimContextActions, camera.acquire/apply/release, vehicle.observe canonical và geometry `potholeRadiusM`/`loadingDurationS`. Bảng I1_CLIENT ghi đầy đủ; không đổi Three.Scene thành no-op lease hay dùng .6/8 của fixture làm geometry host.

## T6 — NOT DONE cho gate QA tổng; một-browser/isolation/off đạt

```sh
node tools/qa/i1f_jobs.mjs --out /work/evidence/i1fbfu/browser-last
```

Output exact command (`browser-last.log`, exit1 tổng; helper exit0):

```json
{"shot":{"code":0,"signal":null},"pass":false,"out":"/work/evidence/i1fbfu/browser-last"}
```

`browser-last/review-summary.json`: boot sameJobs/sameStore/sameWallet=true,20plugins; actual mounts hoa_tieu16983đ/phu_bep16430đ/nghe_si16283đ đều valid và cleanup0nodes/foodRoots. Phone prep/cook đạt, pointer5/5 và Enter đạt. `flag-off.json`: `pass:true,urls:[],count:0,errors:[]`. Helper world `pass:true,pageerrors:[],sameOriginFailed.js:[],sameOriginFailed.glb:[],assetFetch.failedCount:0,fatal:null`;22audio404 tổng (bicycle-bell/park/water-01), nên không nhận resource-clean. Diag exit1 vì thiếu committed keep herokit; traffic invariants quan sát đều0. Tour exit1 với16console404 và27PNG. Đã xem thêm opera/quanhoa/night_opera/aerial_center, ảnh phone và flag-off cuối: world không còn origin overlay; needs HUD còn trong tour theo producer hiện có. Không chứng nhận art parity hoặc GPU.

Chỉ **một browser PID10222** từ đầu tới cuối, không launch browser ở bước hand-over. Timestamps UTC07/11 từ root và phone lifecycle:

| Stage | Bắt đầu | Kết thúc |
|---|---|---|
| Browser | 19:02:45.731 | 19:18:22.421 |
| Diag | 19:05:38.339 | 19:05:45.664 |
| Tour | 19:05:45.665 | 19:16:30.040 |
| Unload enabled world | 19:16:30.277 | 19:16:33.026 |
| Mounts | 19:16:33.036 | 19:16:43.901 |
| Phone390×844 | 19:16:43.902 | 19:16:48.523 |
| Flag-off | 19:16:48.524 | 19:18:16.971 |
| Child group clean | — | 19:18:22.457 |

`lifecycle.jsonl` ở mỗi hand-over giữ main PID10222; `phone-390/lifecycle.jsonl` giữ cùng PID. Census bổ sung419mẫu (bắt đầu sau launch), max_groups1,violations[], mẫu cuối19:18:24.158Z groups[]/live0. Child cleanup ghi `remaining:[]`, browser cuối `chromium:[]`; jobsRemoved/clientRemoved=true. Không bỏ assertions diag/tour. Child timeout/SIGTERM/SIGINT được forward tới nhóm con, gồm Chromium detached group, và dọn xong trước stage tiếp. Gate tổng vẫn **NOT DONE** vì T5/diag/tour chưa xanh.

```sh
node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/g4*_isolation.test.mjs tests/v2/i1c_qa.test.mjs
```

Lượt **sau browser-last**: `isolation-after-last-browser.tap`, exit0,34/34,0fail/cancelled/skip/todo,47377.701452ms. Lượt trước sau browser-serial (`isolation-after-browser.tap`) cũng34/34,0fail/skip,47616.474456ms. Không chạy các suite này chồng browser.

```sh
node /work/evidence/i1fbfu/cleanup-smoke.mjs
```

`cleanup/results.json`: timeout6028ms/SIGTERM6073ms/SIGINT6024ms đều `alive:[],pass:true`; listener counts trở về ban đầu. Đây là smoke hàm cleanup lấy từ source với child cố ý không thoát SIGTERM, không phải browser thay thế.

Lượt browser-serial trước sửa hit-area: exit1 tổng, helper exit0; một PID5794 suốt18:23:00.335Z–18:38:29.807Z,464 census samples, max_groups1,violations[], cuối live0. Boot sameJobs/sameStore/sameWallet=true,20plugins. Transport missing; diag exit1 thiếu committed `audit/herokit_keep_v1.json`; tour exit1 với18console404. Phone khi đó FAIL vì ticket chưa hit được: giữ evidence này, không công bố nó là pass. Những lỗi input/asset ngoài allowlist được ghi nhận, không sửa assertion hoặc tạo audit giả.

## T7 — DONE: hit-area ticket phụ bếp 44px, giữ geometry rail

`g4b_hud.test.mjs` pin rail/work geometry và `--food-heat-y`; dùng phương án `::before inset:-4px` theo task. Chỉ `food_phu_bep.css` thay đổi: clip hai cạnh ngang giữ ticket liền kề không chồng hit-area; `pointer-events:auto` nhận delegated click qua frame cha. Visual ticket vẫn38px; vùng hit sau border/clipping44px. Không thay food.css hoặc heat offset.

```sh
node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/g4*_*.test.mjs
```

Output `food-layout-hitarea.tap`, exit0: `tests251 pass251 fail0 cancelled0 skipped0 todo0 duration_ms95608.444644`.

```sh
node /work/evidence/i1fbfu/t7-pointer.mjs
```

Output `t7-pointer-final/result.json`, exit0: `pass:true, errors:[], cleanup:{nodes:0,foodRoots:0}`; prep/cook390×844 đều `small:[],overlaps:[],pass:true`. Cả5ticket visual38/hit44 và hit-test tâm/trên/dưới/trái/phải=true. Nhấp strip trong suốt trên mỗi ticket chọn đúng o1–o5, trả focus về root; Enter chọn ticket cũng đạt. Đã xem hai ảnh `phu_bep.png`/`phu_bep-cook.png`; chữ và hàng nút không chồng nhau. Không chứng nhận chất lượng art/world/GPU từ fixture này. T7 chạy lại trong exact full runner cuối ở T6: `browser-last/phone-390/mounts.json` cũng pass, geometry38/hit44,0small/overlaps/unhittable, pointero1–o5 đúng và keyboard=true; đã xem ảnh cook cuối.

## Flag-off và phạm vi

```sh
node /work/evidence/i1fbfu/offgraph-check.mjs
```

Output `offgraph-last.log/json`: `{"ok":true,"offending":[],"unknown":[],"unverifiedGuards":[],"changed":12}`; dùng exports thật offGraph/checkOffIsolation so với BASE. Intersection changed/offGraph rỗng. Helper/pin không bị sửa. Browser flag-off cuối `count:0,urls:[],errors:[],pass:true` (`browser-last/flag-off.json` và `flag-off.png`).

`unchanged.json` giữ SHA256 so với BASE cho registry/shop_sim/main/world/mapdata/offgraph/pilot CSS. Kiểm scope bằng `python3 /work/evidence/i1fbfu/scope-final.py` → `pass:true,outsideAllowlist:[],untracked:[],symlinkChanges:[]`,12file thay đổi; restricted hashes đều unchanged=true. Không thay jobs4/**, talent/**, server/**, diag/tour/assertions, activities tabs, chess host hay fishing/kite split; không có assets, dependency, symlink/config hoặc file ngoài allowlist trong patch.

## Lượt lỗi và giới hạn giữ lại

- `browser-01` được SIGTERM để sửa G4 learning order/cleanup; không nhận hoàn tất E2E. `browser-final` được SIGINT sau bị kẹt chuyển flag-off; cleanup sạch lúc18:13:21Z. Các log/ảnh giữ nguyên.
- Một acceptance attempt cũ exit143 bị ngắt; dùng97/97 của `acceptance-final-02.tap`, không dùng attempt đó làm bằng chứng pass.
- Chỉ CPU Chromium/SwiftShader, lite assets. Không dùng FPS/frame/draw-call làm số perf. Thiếu committed herokit và audio404 không được chữa ngoài scope. G19 active-role producer, đầy đủ G4 learning proofs, solo fishing cup và G5 host còn mở; I1fBFUFU đã thêm optional work-slot hook và chốt T4 theo soft-cap contract, chữ ký producer ở I1_CLIENT.

STATUS: PARTIAL — T3/T4/T7 DONE; T1/T2/T5/T6 giữ giới hạn producer/gate đã nêu; trạng thái follow-up xem `docs/I1fBFUFU_REPORT.md`.
