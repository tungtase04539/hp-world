GBFXa: PARTIAL — A2 chưa đạt; chưa cung cấp đủ bằng chứng chương trình phẳng cho XB10b acceptance 4. Drive có 0 event trên cả ba profile nhưng thiếu mẫu/settle; T3 weather còn churn depth ở owner bị cấm sửa, A4 flag-off SHA không khớp, và A6 có lỗi import-inert mới do thay đổi GBFXa.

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

STATUS: PARTIAL: A2 thiếu settle/mẫu; T3 depth owner bị cấm sửa; flag-off SHA không khớp; A6 lỗi import-inert mới
