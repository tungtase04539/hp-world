GBFXa: kết quả lịch sử PARTIAL — phần GBFXaFU ở cuối báo cáo ghi phép sửa/đo mới trên snapshot đã merge. Các bảng cũ dưới đây được giữ làm lịch sử, không phải số đo của follow-up.

Base/root `9ad8abb80e6c4c40ae127c7458d40d83704c109f` là snapshot phẳng dispatch. Task facts pin `8899bf78` (11/11) không có lịch sử riêng trong hộp; primer `65db57b3` chỉ làm bản đồ. Runtime final `b932b3b`; các commit báo cáo sau đó không đổi runtime. Chromium156/SwiftShader, Three r186.1, 4CPU, lite assets,320×180/DPR1, seed314159. Chỉ kết luận chức năng/count; không có kết luận hiệu năng/GPU/màu.

Đo base trước mọi sửa runtime: harness+red test `fe151e4`, diagnostic preservation `445dfc0`; `base_runtime_pins.json` và `base.exit.json` xác nhận js/lib còn byte base khi đo. Lượt đầu bị ngắt giữ trong `base_initial/`, không dùng làm baseline chính. Evidence gốc ở `/work/evidence/gbfxa/` (gọi là E dưới đây).

| Profile | Scenario | Base START→END | Base event (create/release) | Base mẫu/verdict | Final START→END | Final event (create/release) | Final mẫu/verdict |
|---|---|---:|---:|---|---:|---:|---|
| T3 | drive |191→192|1 (1/0)|58 / FAIL|188→188|0 (0/0)|17 / FAIL|
| T3 | weather |192→195|11 (7/4)|47 / FAIL|188→187|3 (1/2)|52 / FAIL|
| T3 | off |185→185|—|CAPTURED|179→179|—|SHA FAIL|
| T2M | drive |145→146|1 (1/0)|57 / FAIL|150→150|0 (0/0)|34 / FAIL|
| T2M | weather |146→150|4 (4/0)|52 / FAIL|150→150|0 (0/0)|55 / FAIL|
| T1 | drive |115→116|1 (1/0)|57 / FAIL|120→120|0 (0/0)|56 / FAIL|
| T1 | weather |116→120|4 (4/0)|50 / FAIL|120→120|0 (0/0)|47 / FAIL|
| T1 | off |99→99|—|CAPTURED|100→100*|—|SHA FAIL|

Primary final command hết3600s (exit124), giữ đủ sáu cửa sổ on; T1 off/0 bị đóng bởi timeout, lỗi điều khiển page/context được lưu nguyên. Sau khi browser chính đóng, chỉ hai context thiếu được chạy bổ sung (`final_supplement_T1_off/`, exit0); dấu * lấy từ lượt bổ sung, không thay mã thoát lượt chính. Tất cả dùng cùng runtime pin. `counts_off_final.json`, `comparison.json`, per-scenario JSON và `.sources.json.gz` là số đo thô.

Final drive window: T3 94.501s/3game frames, T2M61.334s/2frames, T1 60.375s/10frames. Weather T3 127.593s, T2M86.166s, T1 83.600s. Final cả ba on không đạt60 game rendered frames trong max240s settle; base T3/T2M cũng FAIL, base T1 PASS. Timer có mẫu bị gộp khi renderer chặn luồng; không tạo mẫu giả, không dùng renderer pass count thay game frame, không nới60mẫu/60000ms. Vì thế các cửa sổ diagnostic luôn FAIL dù event=0. WebGL create/link/delete journal và runtime push/pop journal đồng ý về toàn bộ event trong sáu cửa sổ final.

`c6f57c3` thêm journal singleton theo renderer, wrap push/pop của instance, SHA256 đồng bộ/cached, nhận đúng victim swap-pop; `warm-done` ngay sau warmAll. `028445b` làm nóng rig mounted thật qua warmPlayerVariant, Sprite/Line factory câu cá thật và clone icon waypoint thật có instanceColor. Giữ skinning/morph/custom attributes, không đổi pose/live icon hoặc gắn representative vào world. Entropy riêng chỉ cho các entry mới. `b932b3b` sửa đúng target của fish tier thấp: screen-only, tránh hai chương trình linear không dùng (`t1_extra_target_analysis.json`). Không alias key nào, không lọc event hoặc bỏ đối tượng.

Cả16 identity late của base đều đã được tạo trước cửa sổ drive final (`prewarm_key_coverage.json`);15 không tái xuất hiện, chỉ depth T3 còn tạo/nhả. Chi tiết từng identity:

| Profile/scenario | CacheKey SHA256 | Name / type | Owner | Fix |
|---|---|---|---|---|
| T3/drive | `39fcc9cd2b6689c1d1ad4154768d20cced9ad9f88ea05f7461e58493b354a521` | BakedMaterial.001 / MeshStandardMaterial | js/helmet.js:100 / js/n1_character.js:605 | 028445b |
| T3/weather | `209b46d86dd0f265edddcc2fd2e537fef9a81c47141f88e54ab7c016a77533c8` | (empty) / MeshDepthMaterial | js/gfx/shadow/cache.js:150,192,207 | denied; unresolved |
| T3/weather | `205ab01ba5967935a4acc3169ad3ecacdd67898b0e1f1e66e06ba5bf9f2a96e2` | (empty) / SpriteMaterial | js/hobby/fish_mesh.js:65 | 028445b + b932b3b |
| T3/weather | `5b38690a945442ded36089e2aeb3dd7f27953526ad5d4d2a4b8ee64871e9323e` | (empty) / LineBasicMaterial | js/hobby/fish_mesh.js:63 | 028445b + b932b3b |
| T3/weather | `1f13ac57da4ece5456ab1dc9ae9b8b63e7bc0ff0a6a1f374465b70eb32edf0f9` | (empty) / SpriteMaterial | js/hobby/fish_mesh.js:65 | 028445b + b932b3b |
| T3/weather | `8caf6765adae95b47c5705ce5de6533d805cccb6aa9579fd08f775f0bc105f41` | (empty) / LineBasicMaterial | js/hobby/fish_mesh.js:63 | 028445b + b932b3b |
| T2M/drive | `8263296c8d4109f3007ef8658d6dc3f5f8659074940c569f9fd5731cf75d7f52` | (empty) / MeshStandardMaterial | js/helmet.js:100 / js/n1_character.js:605 | 028445b |
| T2M/weather | `df7a437e83ea1c6a8e848725f763c47b01dff5ca38717cc2f0edfd1a44e84630` | (empty) / MeshBasicMaterial | js/discover.js:43,62 | 028445b |
| T2M/weather | `e4f86cd6de09cfb3d9cb2df4eefdd20c083351b47138ef21a0b09f7d611edeb6` | (empty) / MeshBasicMaterial | js/discover.js:43,62 | 028445b |
| T2M/weather | `205ab01ba5967935a4acc3169ad3ecacdd67898b0e1f1e66e06ba5bf9f2a96e2` | (empty) / SpriteMaterial | js/hobby/fish_mesh.js:65 | 028445b + b932b3b |
| T2M/weather | `5b38690a945442ded36089e2aeb3dd7f27953526ad5d4d2a4b8ee64871e9323e` | (empty) / LineBasicMaterial | js/hobby/fish_mesh.js:63 | 028445b + b932b3b |
| T1/drive | `f0010f6ecff7ec8360167410aefd117618798c2e9b9677e8d22ad64abceaeb85` | (empty) / MeshStandardMaterial | js/helmet.js:100 / js/n1_character.js:605 | 028445b |
| T1/weather | `c7adca8f78a3da667cd93bd8d1430e4f8893c51426cb3566e4862b93d3831edd` | (empty) / MeshBasicMaterial | js/discover.js:43,62 | 028445b |
| T1/weather | `ce7e3d65bd524ec597429abafcf25b0dcb447b42e79a7c1c01a963dc8c3fadd2` | (empty) / MeshBasicMaterial | js/discover.js:43,62 | 028445b |
| T1/weather | `9c81ce0729db3dbbc1534fd659ceb744855196a48a96d6dd053a6cd91635e634` | (empty) / SpriteMaterial | js/hobby/fish_mesh.js:65 | 028445b + b932b3b |
| T1/weather | `c009a3b0392cce531f2b638ce8ab9ab2a88f82b589c59841bf16992e428d10df` | (empty) / LineBasicMaterial | js/hobby/fish_mesh.js:63 | 028445b + b932b3b |


Depth còn lại: `gfx4b_depth_char1`, MeshDepthMaterial/SkinnedMesh, default onBeforeCompile; keySHA `209b46d86dd0f265edddcc2fd2e537fef9a81c47141f88e54ab7c016a77533c8`, sourceSHA `ee7d05300444ca2d5faada12f7aa5c9deb3836933433dabded05bafa378c90bc`. Key đầy đủ:

`depth,highp,srgb-linear,false,,uv,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,,false,false,0,,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,3201,8388608,8398880,srgb,onBeforeCompile( /* shaderobject, renderer */ ) {}`

Owner `js/gfx/shadow/cache.js:150` dispose material,`:192` tạo record/proxy,`:207` huỷ record khi caster rời scene. Record/material proxy là private; prewarm hiện có không ngăn owner release rồi tạo lại. Owner này ngoài WRITE_SET, nên giữ nguyên theo stop rule; không chặn dispose/release hoặc sửa renderer để che event. Reproducer: `timeout 1800s node tools/qa/gfx/gbfxa_late.mjs --tree . --profiles T3 --scenarios drive,weather --out /work/evidence/gbfxa/repro`. Đã có bằng chứng trong `final/T3-weather.json`, `.sources.json.gz`, `final_T3_remaining_events.json`; không cần dựa vào count để thấy create rồi release trong cùng cửa sổ.

| Profile | START base/final | END base/final | END≤base | programsOverBase limit | Off base/final | END−off base/final |
|---|---:|---:|---|---:|---:|---:|
| T3 |191/188|195/187|PASS|12|185/179|10/8|
| T2M |145/150|150/150|PASS|8|UNMEASURED|UNMEASURED|
| T1 |115/120|120/120|PASS|6|99/100*|21/20*|

T2M/T1 START tăng5, đúng năm identity cần warm từ drive+weather. T3 START giảm3 trong lượt chưa settle, nên chưa chứng nhận phần tăng chỉ do warm. Hàng program budget T1 đã vượt từ base, T3 không vượt ở số ghi nhận; T2M không có off context theo ma trận được giao. `budget_rows.json` giữ toàn bộ budgetFor(T3/T2M/T1); budget.js byte-identical với base, không đổi limit. Các hàng timing/calls/GPU/memory không có phép đo đủ điều kiện trong SwiftShader này; chưa khẳng định “không hàng budget nào mới vượt”. A5 toàn phần chưa đạt.

Off/inertness: T3 source set185→179,8SHA chỉ base và2SHA chỉ final; cả hai lượt T3 off đều settleFAIL. T1 source set99→100,0chỉ base/1chỉ final dù settlePASS; nguồn thêm `fe0cc242fd565a7db656598cdfdfb543425acb470f7c60d6a5fcdf9ce7df3e59`, keySHA `e4e3a8f989aabc633d388a0f39e85eb490abeb44c3ae9ffc0ac81a62b09132ac`, tail `horizon-terrain-v1`, owner `js/horizon_city.js:77` (không đổi). Không kết luận parity hoặc quy nguyên nhân chỉ từ khác biệt thời điểm tải/coverage. T1/T3 absent và0 đều journal undefined; test import graph xác nhận không binding programJournal eager/call trước off guard. `counts_off_final.json`, `T1_off_extra_owner.json`, `T3_off_comparison_progress.json` giữ SHA đầy đủ.

Sáu cửa sổ on và các context off hoàn tất:0pageerror,0console error. Timeout chính gây hai lỗi điều khiển context, được ghi trong summary, không đổi thành lỗi shader hoặc PASS. Đường `/assets/n2s/N1_body_male.glb` full thiếu; lite twin có sẵn và static server của harness phục vụ qua fallback, log5136516byte thành công. Không ghi là một shader event hay một404 đã quan sát trong ma trận (`known_N1_asset.json`). Request bị abort khi đóng context vẫn được giữ.

| Gate | Kết quả | Bằng chứng |
|---|---|---|
| A1 | PASS | Exact11ca trên runtime base:4PASS/7FAIL đều missing export programJournal,0skip/TODO (`tests_red_exact.log`,exit1); final42/42required tests,0skip/TODO,exit0. |
| A2 | FAIL | Ba drive0events/count phẳng nhưng samples<60/settleFAIL. Probe riêng programsFlat PASS,60061ms/14frames/noerror. |
| A3 | FAIL | T3 weather3events, hai profile khác0; cả ba thiếu mẫu/settle. |
| A4 | FAIL | OffSHA không bằng base cảT1/T3; inertness PASS. |
| A5 | FAIL / chưa chứng minh toàn phần | END≤base3/3, JS/console0; budget coverage chưa đủ. |
| A6 | FAIL | Selector có lỗi mới `XB4a all six sky modules import with browser globals guarded; import is inert`: base3/3PASS, final2/3PASS. 14tên lỗi còn lại kế thừa theo đối chứng base; diag không thêm lỗi. |

Node required: `timeout 600s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_gbfxa_late.test.mjs tests/gfx_xb4h_patches.test.mjs tests/perf1_warmup.test.mjs` →exit0,42PASS/0FAIL (`tests_acceptance.log`). Các lượt liên quan45/45 và49/49 cũng xanh, không dùng thay lệnh bắt buộc. New11case không skip/TODO. Whole-repo brand60s lần đầu exit124; retry cuối exit0,0hit/77allowed/0stale (`brand_final.log`). Changed6codefiles scan0hit/0error/exit0; diff check exit0.

Lệnh chính (đều có `NODE_OPTIONS=--max-old-space-size=1536`):

- `timeout 3600s node tools/qa/gfx/gbfxa_late.mjs --tree . --profiles T3,T2M,T1 --scenarios drive,weather,off --out E/base` →exit1, đủ7context; final cùng lệnh với `--out E/final` →exit124.
- `timeout 1800s node tools/qa/gfx/gbfxa_late.mjs --tree . --profiles T1 --scenarios off --out E/final_supplement_T1_off` →exit0,2context; parity vẫn phải so SHA riêng.
- `timeout 2400s node tools/qa/gfx/xb10_probe.mjs --mode combined --final . --profiles T1 --flags gfx2=1 --checks tests/fixtures/gbfxa/probe_checks.mjs --out E/probe` →exit1 do validation thiếu singleLibrary/patch/exposure/solar theo thiết kế. Check được giao `programsFlat` PASS:events=[],drive60061ms/14frames/noerror,0pageerror/console error. `events(warm-done)` có5create informational (3kit +2default); giữ đầy đủ trong `probe_judgement.json`, không dùng để đổi kết quả check.
- `timeout 2400s node /work/attach/primer/test_select.mjs --base 9ad8abb80e6c4c40ae127c7458d40d83704c109f --run` →exit124,235/1306selected,full=no. Root128file hoàn tất1033PASS/4FAIL/7skip; serialJ12b3PASS/1FAIL; ngắt tại v2g3c. `timeout 2400s node E/resume_selector.mjs` chạy đúng76file còn lại →exit1, `TEST_SELECT pass=1480 fail=10 files=76 ms=2306218 skip=19`. Coverage159file prefix +76suffix chính xác (`selector_coverage.json`); không gộp giả một summary của lượt timeout.
- `CHROME_PATH=/usr/bin/chromium timeout 900s node tools/diag.mjs --software --quality lite --port 18279` →base/final cùng exit1: chỉ thiếu committed `audit/herokit_keep_v1.json` (`diag_base.log`,`diag_final.log`,`diag_comparison.json`). Issue block byte-identical; không tạo generated audit ngoài phạm vi.
- `timeout 60s node tools/ci_brand_grep.mjs`, `timeout 30s git diff --check` →finalexit0/0 (`brand_final.exit.json`,`diff_check.exit.json`).

Contract:10REQUIRES khớp trên dispatch+final,2input REQUIRES_NOT đúng trên dispatch,3Provides grep đúng (`contracts_final_grep.json`,25/25). Import thật cả ba export programJournal/lateVerdict/probeChecks đều typeof function,exit0 (`provides_import.json`): `timeout 60s node --import ./tests/net/register.mjs E/verify_exports.mjs`. Runtime bounds: warmup28added≤40; index6changed≤10; fixtures489B≤64KiB. KNOWLEDGE byte-prefix của base giữ nguyên, chỉ nối8dòng EOF. Không đổi denied owner, assets, package, generated, UI Activities/chess/hold. Không subagent, install, push/deploy.

Lỗi A6 mới cần sửa trước khi coi candidate sẵn sàng nhập: `tests/gfx_xb4a_static.test.mjs`, assertion `XB4a all six sky modules import with browser globals guarded; import is inert`. Base chạy cùng register/TAP đạt3/3,exit0 (`failure_02_base.tap`); final trong selector đạt2/3,exit1. Chuỗi import mới: `gfx/sky/index.js → sky2.js → gfx/warmup.js:2 → warmup.js → n1_character.js → gfx/actors/look.js → weather.js → game_time.js:22,34`; đọc `location` bị test guard từ chối. Nguyên nhân là import đồng bộ `withWarmRandom` ở `js/gfx/warmup.js:2` (commit028445b), không phải lỗi nền. Hướng sửa tiếp: tách thao tác save/restore RNG đồng bộ khỏi dependency của warmer nhân vật; giữ API/entropy và chạy lại test import-inert + nghiệm thu. Phát hiện tại T+248 trong đối chiếu selector; giữ nguyên runtime theo §4 “edits stop at T+185”, không đổi code sau phép đo để né báo cáo lỗi. `new_xb4a_import_chain.json`, `failure_compare.json` giữ chứng cứ.

Đối chiếu các lỗi đã hoàn tất (cùng lệnh register/TAP trên root base; final dùng group selector đã hoàn tất, không lặp browser):

| Tệp | Tên assertion chính xác | Kết quả |
|---|---|---|
| `tests/e10_hermetic_census.test.mjs` | E10 every pinned Git, host or box input declares its environment contract | base/final cùng FAIL |
| `tests/gfx_xb2a_provides.test.mjs` | XB2a static isolation: only admitted kit clients, pure workers, brands and allowlist | base/final cùng FAIL |
| `tests/gfx_xb2c_health.test.mjs` | browser world cache: reload after streamed LOD0 has hits and no worker/cache/GL timeouts | base/final cùng FAIL |
| `tests/j12b_spots.test.mjs` | two generator runs produce byte-identical checked-in outputs | base/final cùng FAIL |
| `tests/v2/nx34b_vehicle_templates.test.mjs` | NX34b pinned-base legacy and active transport geometry, materials, handling and sockets are identical excluding UUIDs | base/final cùng FAIL |
| `tests/v2/nx34b_vehicle_templates.test.mjs` | NX34b render builders, legacy physics, street shader sharing and import graph stay byte-identical to pinned base | base/final cùng FAIL |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | NX76 runChild close waits for delayed descendant checks before releasing the borrowed owner | base/final cùng FAIL |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | NX76 runChild timeout reaps a TERM-resistant detached descendant | base/final cùng FAIL |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | NX76 real G8 QueueCard requires the captured readiness account and keeps leave receipt identity | base/final cùng FAIL |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | NX76 resource cleanup is awaited, idempotent and exposes every body/disposal failure | base/final cùng FAIL |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | NX76 real authority setup fault is asserted and all owned disposers run | base/final cùng FAIL |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | NX76 real authority dispose fault is asserted and all owned disposers run | base/final cùng FAIL |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | NX76 runChild cancellation awaits the resistant detached descendant without timing out | base/final cùng FAIL |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | NX76 runChild spawn error is bounded and leaves the borrowed owner available | base/final cùng FAIL |

Cache-world đã đối chiếu xong: `timeout 1800s node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/gfx_xb2c_health.test.mjs` trên base →exit1, cùng assertion world-cache trượt như final. Tổng14tên lỗi kế thừa +1tên lỗi mới XB4a; so theo tên, không coi khác biệt timing/detail là chứng minh cùng nguyên nhân. `failure_compare.json`, `inherited_failure_names.json` giữ lệnh/exit/tên; `failure_06_base.tap` là raw replay. Comparator process exit0 nghĩa là đối chiếu hoàn tất; trường pass=false vì lỗi mới, không phải A6PASS.

Tám tệp đổi: `js/gfx/warmup.js`, `js/gfx/index.js`, `js/gfx/late_warm.js`, `tools/qa/gfx/gbfxa_late.mjs`, `tests/gfx_gbfxa_late.test.mjs`, `tests/fixtures/gbfxa/probe_checks.mjs`, `docs/GBFXa_REPORT.md`, `KNOWLEDGE.md`. Final scope/diffstat/untracked/brand/no-Chromium/clean-commit và A1–A6 có trong `E/self_review.md`. Acceptance helper sau commit chỉ kiểm tính hợp lệ bàn giao PARTIAL, không thay các verdict A1–A6.

GBFXa original status: PARTIAL — A2 thiếu settle/mẫu; T3 depth owner bị cấm sửa; flag-off SHA không khớp; A6 lỗi import-inert mới.

## GBFXaFU — 2026-11-11

A2/A3 cuối đạt cả sáu cửa sổ drive/weather sau settle,0program events; lỗi import-inert đã sửa. A4 vẫn FAIL theo so sánh SHA chính xác dù cả bốn cặp đều settle. Task5 không thể xác nhận: `late_warm.js` vẫn được tải OFF qua static importer ngoài write set. A5 ngoài program để XB10b phán quyết; không có số đo hiệu năng SwiftShader.

Base mới là root snapshot `2d9b80b7025a7c4b717da4dfb53814ba355ce37a`; runtime cuối `f296cef` (factory `c5d704f`, defer import `4f0b402`, đúng NPC representative `f296cef`). Các commit sau đó chỉ ghi tài liệu. Hộp không có snapshot/raw evidence trước GBFXa để chạy lại số lịch sử ở trên. Evidence mới tại `/work/evidence/gbfxafu/` (`E`). Preconditions `programJournal` và `late_warm.js` đạt. `final-pins-before.json` bằng `final-pins-after.json`: cache `7980426e…`, late `fd1bb80f…`, warmup `1cb0875c…`, driver `2b97f2cf…`; fullSHA trong hai tệp pin.

`createDepthProxy` dùng chung packed-depth factory cho cache live và representative tách rời. Installer lấy đúng NPC4 qua `hp.npc4.warmupVariants({sync})`, giữ depth material tới teardown, rồi gọi hook giải phóng geometry idempotent của factory. Player warmer có thể chỉ chứa procedural fallback với custom key `|gfx4b:packed`, không đại diện được NPC4 char1 mặc định. Proxy không vào world, không giữ bóng cũ và không chặn dispose của live caster. `warmAll` compile depth với scene không đèn/fog giống cache; giữ skinning, skeleton, morph và attribute layout. Không alias cache key hoặc lọc journal.

Test factory sống qua live-caster removal và teardown đúng một lần đỏ trên base vì thiếu factory (`depth-base-red.log`). Test NPC-vs-fallback đỏ trên player-only runtime `4f0b402`, xanh trên final (`npc-depth-v1-red.log`, `npc-depth-tests.log`). Lượt WebGL player-only đã settle ở `final-depth-v1/` được giữ: drive190→190/0events/62samples/74139.90ms PASS, weather190→189/3events/63samples/205480.50ms FAIL. Release/create/release cùng key `209b46d86dd0f265edddcc2fd2e537fef9a81c47141f88e54ab7c016a77533c8`, source `ee7d05300444ca2d5faada12f7aa5c9deb3836933433dabded05bafa378c90bc`, owner `gfx4b_depth_char1`. Thất bại này bác player-only fix; không dùng nó cho runtime cuối.

Final T3 tạo key đó ở196239.20ms, trước drive1652618.20ms, owner `gfx4b_depth_char1`/SkinnedMesh. Cả drive và weather đều không còn create/release cho key đó. WebGL create/link/delete và runtime journal khớp cả sáu cửa sổ (`analysis.json`, `final/*-drive.json`, `final/*-weather.json`, `.sources.json.gz`).

`late_warm.js` chỉ static-import `gfx/warmup.js`; game warmer/fishing/depth factory import bên trong installer. Import không đọc browser globals hoặc tiêu RNG của caller. Ca late-import mới đỏ trên base tại `game_time.location`, xanh trên final (`late-import-base-red.log`, `inert-final-tests.log`). `gfx/warmup.js` vẫn chỉ import Three; XB4a import-inert và XB4b import boundary xanh trên runtime cuối. Không thay Activities tabs, chess Board host API hoặc fishing/kite hold split.

Driver giữ nguyên byte hàm `lateVerdict`: >=60 observation thật, coverage>=60000ms, count phẳng và0events. SHA-256 từ declaration tới dấu đóng, không newline cuối: `9b07e1bc0a1ba6585feeb99f47b19a1b457c006260914bfd333c875d7d9b074b` (`scope-check.json`). Page timer độc lập rendered hook; sau stall chỉ có một observation cho mỗi callback, không bù mẫu. Chờ thêm wall-clock để đủ mẫu. Settle giữ horizon ready/pending0, event index không đổi,>=10giây và>=60game rendered frames; không lấy renderer-pass count thay game frame. Mọi final context đạt đúng60quiet game frames; T3 ON settle1337.487s,T2M293.776s,T1177.997s. Số game frames trong cửa sổ dưới đây để minh bạch sampling, không phải số đo hiệu năng.

| Profile | Window | Settle | Programs | Create/release | Samples | Coverage (s) | Game frames | Verdict |
|---|---|---|---|---|---:|---:|---:|---|
| T3 | drive | PASS | 196→196 | 0/0 | 62 | 89.930 | 3 | PASS |
| T3 | weather | PASS | 196→196 | 0/0 | 62 | 108.885 | 4 | PASS |
| T2M | drive | PASS | 148→148 | 0/0 | 63 | 64.220 | 11 | PASS |
| T2M | weather | PASS | 148→148 | 0/0 | 63 | 86.812 | 12 | PASS |
| T1 | drive | PASS | 119→119 | 0/0 | 62 | 64.493 | 23 | PASS |
| T1 | weather | PASS | 119→119 | 0/0 | 62 | 75.918 | 20 | PASS |


Chromium156.0.8078.73/SwiftShader, Three r186.1,320×180/DPR1,seed314159,service workers block,context tuần tự. `__hp.tier` T3=3,T2M/T1=1; GPU ghi trong summary là ANGLE/Vulkan SwiftShader. Harness tắt MSAA RT như GBFXa; attached lite twins phục vụ các full URL thiếu qua alias server, không sửa asset. Baseline4context và final7context:0pageerror/console error,0HTTP>=400,không session error/fatal. Request abort vẫn giữ nguyên trong summary (base1/final6), không coi là pass request. Các URL trong asset-fetch log đều có last attempt thành công; không suy sang các loader không ghi log.

A4 so linked GLSL nguyên bản, không normalize tên hoặc loại chương trình boot. Cả bốn cặp base/final đều settle PASS và journal undefined khi OFF; comparator vẫn FAIL do source sets khác:

| Profile | gfx2 | Settle base/final | Linked SHA base/final | Base-only | Final-only | OFF inert | Late file fetched |
|---|---|---|---|---:|---:|---|---|
| T3 | absent | True/True | 180/178 | 2 | 0 | True | True |
| T3 | 0 | True/True | 178/199 | 3 | 24 | True | True |
| T1 | absent | True/True | 100/99 | 1 | 0 | True | True |
| T1 | 0 | True/True | 100/99 | 1 | 0 | True | True |


T3 absent: hai base-only là source `b044a98d7e89f22f0a771ae8e587590cdf9dbd7a373f800875c9187311ba8e4d` (`horizon-terrain-v1`) và `d682389fdf6f6ef9319c90b7acb2b0bf9a53d0951a28ac814372f0308fe6eeaa` (`landuse_ground`/`landuse-v6-a15-horizon-edge-v1`). Baseline absent tạo chúng ở frame25 (~74.9/76.8s page-time); baseline OFF0 không tạo chúng. Final absent178SHA bằng đúng baseline OFF0, cho thấy sai khác có ngay giữa hai baseline OFF. T1 cả absent/0 đều thiếu source `fe0cc242fd565a7db656598cdfdfb543425acb470f7c60d6a5fcdf9ce7df3e59`, key `e4e3a8f989aabc633d388a0f39e85eb490abeb44c3ae9ffc0ac81a62b09132ac`, horizon-terrain-v1; baseline tạo ở frame23, final không có. Đây là boot/load coverage thay đổi; settle muộn không xoá program được material giữ từ boot.

T3 OFF0:3base-only/24final-only. Hai cặp rawSHA cùng cacheKey chỉ khác dòng `#define SHADER_NAME`: `props_pole`→`props_car2`, tên rỗng→`qh_flat`; tên không nằm trong cacheKey nên vật liệu biên dịch trước quyết định tên chương trình. Base-only còn lại là `|lechan-warm-rim-v1-3`.22final-only còn lại gồm các biến thể `hpveg1`, `hpvegimp21`,night-parks,props/banner,kit props,flowerbeds và vật liệu thường; tất cả delta final được tạo ở frame25/50 trước settle. Không gộp/normalize chúng để đạt parity. FullSHA/key/owner/GLSL diff trong `analysis.json`, `off-causality.json`, `T3-zero-key-source-diff.json`, `base-off-horizon-history.json` và raw gzip. Không kết luận đã chứng minh mọi delta chỉ do timing; A4 strict parity còn mở.

Đường chạy OFF đã kiểm: `initGfx2` trả noop trước install/warmupAPI/late installer. `gfx/warmup.js` khi import chỉ định nghĩa hàm,empty registry/WeakMap; constructor/material/compile nằm trong lời gọi warm. Factory cache mới cũng không chạy ở import. Đường warm vẫn chạy OFF là **world warmer cũ** `js/main.js:1687`→`js/warmup.js:127,245`: snapshot scene để compile và chờ horizon theo deadline. Worker bất đồng bộ `js/horizon_city.js:163` tạo horizon_ground rồi patch ground_local, nên sự có mặt của chúng trong compile boot phụ thuộc load order. Main/game warmer/horizon/index đều byte-identical base/final (`off-path-pins.json`). Đã làm đường import late inert; không vô hiệu hóa world warmer hiện hữu để ép SHA bằng nhau.

Task5 **chưa đạt**: `js/gfx/index.js:15` static-import `late_warm.js` trước OFF guard; cả4baseline và4final OFF đều tải file. Import-inert và journal undefined không có nghĩa file chỉ tải khi `gfx2=1`. Chuyển import sang nhánh bật cần sửa index, ngoài write set. Index giữ SHA-256 `3bdf764411c1c994160a01ab7e3bcaf76a5514c878e60d46f4014c9ae457c395`. Patch cụ thể ở `E/index-flag-gate.patch` chưa áp dụng; cần chủ phạm vi nhận sửa importer để đóng task5.

A5: các hàng budget ngoài program (**timing,calls,GPU,memory**) **UNMEASURED trên SwiftShader**; **T2M off không chạy**. **XB10b** quyết định budget toàn phần. Không có baseline ON mới cùng snapshot, không suy chương trình-over-base từ bảng GBFXa lịch sử, không khẳng định không có hàng budget mới vượt. Runtime limits/budget không đổi.

Các lượt bị loại giữ nguyên: `final-oom/` OOM khi selector Node còn chạy; `final-settle-cap/` dừng trước cửa sổ đầu với27game frames/~19phút, cho thấy cap cũ không đủ; `final-overlap/` dừng trước cửa sổ đầu khi marker completion cũ đánh thức browser-test waiter sớm. Đã đóng cả hai browser, bỏ waiter tự động, chạy capture cuối riêng sau Node selector. Browser tests chỉ khởi chạy thủ công lúc17:49UTC sau `summary.closed=true`, pins khớp và0Chrome parent. `candidate-oom-note.json`, `final-settle-cap-note.json`, `overlap-restart-note.json` và raw logs/pins giữ lịch sử; không dùng các lượt này nhận PASS. Một Chromium tại một thời điểm trong final capture; không nhận gate đó cho toàn bộ các lượt bị loại.

Lệnh final (wrapper `E/continue.mjs` đặt `NODE_OPTIONS=--max-old-space-size=1536`): `node tools/qa/gfx/gbfxa_late.mjs --tree . --profiles T3,T2M,T1 --scenarios drive,weather,off --settleMs 5400000 --windowMs 5400000 --compareBase E/base-off --out E/final` →exit1 chỉ vì4off SHA mismatches, đủ7context và6window. Chạy16:40:14.890–17:48:58.817UTC. Baseline14:07:00.704–14:42:34.278UTC: `--tree /work/gbfxafu-base --profiles T3,T1 --scenarios off --out E/base-off` →exit0,4settle PASS. Baseline dùng git archive root+1399attached asset hardlinks, runtime bytes gốc; driver `c5d704f` SHA `914b32e6…`, final chỉ thêm phase/crash/cleanup logging (`driver-baseline-final.json`), không đổi giao thức mẫu/settle. Cap90phút là giới hạn chờ, không phải độ dài cố định mỗi window.

Selector chính thức chọn258tệp, chia240Node+18browser-capable, gọi export `runTests` với grouping/serial policy gốc để tránh browser overlap. Plan cuối260tệp, thêm `e9_xq_labels`/`solo_public` đã chạy riêng23/23PASS; plan sau NPC fix và tài liệu cuối đều không đổi (`selection-npc-coverage.json`, `selection-final-coverage.json`). Không chạy full suite.

- Node partition: `TEST_SELECT pass=2999 fail=14 files=240 ms=3212076 skip=27` (`selected-node.log`). Một import-boundary XB4b candidate trung gian đã sửa và rerun35/35PASS.13tên còn lại tái hiện trên base: XB2a allowlist1,XB5b8 hash1,NX34b historical revision2,NX76 fixtures8,NX131 inventory1 (`test-failure-comparison.json`, các `*-base.log`). Không sửa gate kế thừa.
- Runtime cuối: `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_gbfxa_late.test.mjs tests/gfx_xb4a_static.test.mjs tests/gfx_xb4b_contact.test.mjs tests/gfx_xb4b_cache.test.mjs tests/perf1_warmup.test.mjs` →45PASS/0FAIL/0skip/TODO,exit0 (`npc-depth-tests.log`). Test mới không skip/TODO; fail-on-base và fail-on-player-only giữ riêng.
- Browser partition hoàn tất: `TEST_SELECT pass=193 fail=3 files=18 ms=1042012`,0skip/TODO (`selected-browser.log`). World-cache T1/T3 reload PASS (`browser world cache: reload after streamed LOD0 has hits and no worker/cache/GL timeouts`,606156.30ms). Hai assertion NXJc/NXJcc chung probe timeout300000ms trước viewport đầu (0rows) đã tái hiện đúng tên trên base:0PASS/2FAIL/0skip/TODO, cùng `realPage:101` và fatal message. `nxjc-base.log`, `nxjc-base/summary.json`, `nxjc-final-summary.json.gz`, `nxjc-base-final-comparison.json` giữ raw/đối chiếu; replay chỉ mở sau khi candidate partition đóng. E10 base/final cùng ungated inputs `tests/npc5/nk1b.test.mjs`, `tests/v2/nx117_talk_lifecycle.test.mjs` (`e10-base.log`, `e10-final.log`, `e10-comparison.json`).
- Brand scan cuối0hit/77allowed/0stale,exit0 (`brand-final.log`); scope7/7allowed,KNOWLEDGE chỉ nối,lateVerdict nguyên byte,diff check0 (`scope-check.json`). Không đổi dependencies/assets/generated/config, không subagent/install/push.

Tất cả260tệp của plan cuối đã có kết quả ở hai partition+2extra; không gộp số trung gian thành một lần chạy selector trên final.17fail raw =13Node kế thừa+3browser kế thừa+1import-boundary đã sửa và rerun xanh. Cả16tên lỗi còn lại có đối chứng base; không sửa owner test/fixture/pin ngoài phạm vi. Focused runtime cuối45/45PASS; import-inert không còn lỗi mới. Scope cuối giữ7tệp cho phép,KNOWLEDGE byte-prefix nguyên vẹn,lateVerdict nguyên byte,index/main/game warmer/horizon nguyên byte,0Chromium parent và clean commit (`scope-check.json`).

Handoff validator sau commit: `node /work/attach/primer/accept_check.mjs --tag GBFXaFU --spec /in/task.md --report docs/GBFXa_REPORT.md`; output ở `E/accept_check.log`. Với STATUS PARTIAL, helper chỉ kiểm hợp lệ bàn giao, không thay các SHA verdict/budget hoặc chứng nhận full-suite GO.

STATUS: PARTIAL — A2/A3 đạt6/6; A4 SHA còn khác sau settle; task5 cần importer ngoài write set; budget ngoài program để XB10b
