# NX03 — Cổng material trước render cho props cảng chung

Ngày 2026-11-08; BASE snapshot riêng: `70dbe40608acc561b066d1bc690550efd29d37ca`.
Đã đọc `/work/attach/primer/PROJECT_PRIMER.md` trước tiên, CLAUDE, phần KNOWLEDGE
G3a/G3aFU/XB3/I1, design exports và `docs/gfx/XB3_MATERIALS.md`.
Bằng chứng thô: `/work/evidence/nx03/`. Hộp queue-vps CPU SwiftShader;
không cài gói, mạng, sub-agent, push/deploy hoặc sửa tập tin ngoài allowlist.

## API và phạm vi

Chỉ sửa `js/jobs4/port/props.js`; tạo adapter `material_port.js`, test NX03,
fixtures/probes riêng trong `tests/v2/fixtures/nx03/`, hợp đồng
`docs/v2/NX03_PORT_MATERIAL.md` và báo cáo này. KNOWLEDGE giữ read-only.

`PORT_MATERIAL_PORT_VERSION = 1`,
`async createPortMaterialPort({library,profile,materialIds,signal})` chuẩn bị đúng
một lease UID duy nhất sau resolve/check row và fixed states. Constructor nhận
`materialPort` đã ready, vẫn đồng bộ; loại trừ materialFactory non-null.
`bind(mesh,{id,profile,token,instances,map,normalMap})` nhận geometry/transform
đã xong trước insertion; parameters/offset bất biến. Return
`{material,route,release}`, route converted/local, release riêng và idempotent.

ISO/fender/quay thật dùng prepare/setInstance, gfxLayer/gfxTint/gfxAux đúng số
instance/vertex; quay có48 parameter rows và giữ24 vertex strip riêng.
Không tạo instanceColor trên converted path. Local route được đếm riêng.
ISO clone giữ gfx hook/userData/onBeforeRender, key feature ổn định không UUID,
map wear128px và normal T2+ do constructor sở hữu, chain source hook và kiểm
anchor. Thay canonical normal hook bằng normal atlas D5, không cộng đôi normal.
Fender/quay mượn material theo đúng pool/kind; residual per-vertex tách paint/AO
khỏi dry base nên không tint hai lần. Program registry và shared uniforms bất biến.

Mapping do caller cấp, không alias/layer số/token mới. Fixture dùng:

| Source ID | Canonical XB3 UID |
|---|---|
| prop.container_paint | XD2-F10-12/f12_kiosk_container_neutral |
| veh.rubber | XD5/road_concrete_slab_a |
| ground.concrete_yard | XD5/road_concrete_slab_a |

Catalogue hiện không có row veh.rubber/prop.container_paint. Đây là mapping kiểm
thành phần tường minh, không phải token rubber mới hoặc quyết định art cho I1.
Fender giữ màu runtime BASE port.ctr_grey; underlying numeric texture/wet/PBR
là row được caller chọn. ISO giữ PBR D5 cùng atlas; cả ba giữ wet uniform XB3.
Library texture pools là ngân sách chia sẻ của caller; không tính thành atlas mới.

Constructor chỉ sở hữu releases/bản local/geometries/meshes/atlases, không dispose
port/library/material mượn. Port dispose với user còn sống đóng bind mới, hoãn
release lease tới binding cuối; A dispose không ảnh hưởng B. Release khôi phục
material/attributes trước bind cho rebind an toàn; owner phải bỏ mesh khỏi render
trước release. Bind chung một geometry đồng thời bị reject. Abort lúc ready/acquire
hoặc sau ready có cleanup xác định. Lỗi mesh thứ hai rollback cả lần dựng quay,
không thay stats/root/tài nguyên của nhóm trước. Cleanup tiếp tục khi release lỗi.

## Đỏ/xanh và kiểm thử chọn lọc

Đỏ trước adapter trên detached BASE, không copy production candidate:

`NODE_OPTIONS=--max-old-space-size=1536 timeout 480s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx03_port_material.test.mjs`

`base-red.tap` exit1: assertion `missing materialPort.bind calls`, `0 !== 4`.
Không có unresolved import trong bằng chứng đỏ đầu tiên.
Final focused cùng lệnh, thêm `NX03_EVIDENCE=/work/evidence/nx03`: `final-green.tap`,
exit0,17pass/0fail/0skip/0TODO. Lượt final trên detached BASE (`base-final.tap`)
vẫn đỏ ở assertion missing-binding đầu tiên; legacy golden năm profile vẫn xanh.
Covers five profiles, legacy byte snapshots, thực library/catalog/constructors,
layer/paint/divisor/finite/UV/normal, factory owned flag, local vs converted,
sharing/refs, abort/reject/overflow/recovery, budgets, malformed/async protocol,
release lỗi và rebind. Shader CPU chứng minh clone còn gfxLayer/gfxTint.
`legacy-base.json` sinh trực tiếp từ detached BASE bằng private snapshot;
fixture hash đã commit dưới allowlist. Snapshot geometry/UV/normal/index/matrices,
colors/materials/atlas commands/bounds/sockets/truckSlot/caps bằng nhau năm profile.
Guard XB3 độc lập cùng focused:14/14 ở bước đầu (`adapter-boundary.tap`).

Preflight `timeout 120s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --json`:173/1206 tệp, full:false.
Lệnh chính:

`NODE_OPTIONS=--max-old-space-size=1536 timeout 1800s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run --concurrency 1`

`TEST_SELECT pass=1277 fail=55 files=173 ms=1327744 skip=17`

Exit1; NX03 trong lượt này17/17. Giữ nguyên17skip có sẵn; không thêm skip/TODO,
không chạy whole suite/--full, không nới pin/test cũ. Bảy tệp báo lỗi được replay
riêng trên detached BASE, cùng loader/deps/concurrency1; commands, tên assertion,
exit và TAP ở `base-inherited/summary.json` + từng TAP:

| Tệp | Candidate lượt dài | BASE replay | Đối chiếu |
|---|---:|---:|---|
| e10_hermetic_census | 1 lỗi | 1 lỗi | Cùng12 đường dẫn cũ thiếu env gate |
| gfx_patch_audit | 1 lỗi | 1 lỗi | Cùng8 target shader cũ thiếu |
| gfx_xb2a_provides | 1 lỗi | 1 lỗi | Cùng cạnh street/input→kits/plan ngoài guard |
| g17b_cups_tab_dom | 49 lỗi | 49 lỗi | Cùng width/contrast/one-line assertions |
| g3a_isolation | 1 lỗi | 1 lỗi | Cùng thiếu revision g3-base trong hộp |
| g3c_isolation | 1 lỗi | 1 lỗi | Pin props cũ e92f… đã lệch BASE7d6f…; candidate77e8… |
| net/nametags | 1 lỗi allocation | 7/7 đạt | Lượt candidate chạy riêng cũng7/7 đạt |

Nametags lấy mẫu heap: lượt dài334,8B/frame vượt64; replay candidate31,1B/frame
đạt (`nametags-candidate-replay.log`, exit0); BASE replay cũng đạt. BASE replay đầu chưa tái hiện nametags; lượt acceptance sau commit đã tái hiện
lỗi này trên BASE của checker. Vì vậy giữ rõ cả lượt pass riêng và các lượt fail;
không thay test/threshold hoặc mã nametags/remote_avatars (trùng byte BASE).


## Số đo Node và chi phí geometry

Fixture Node:2c20+1c40, quay48m+4fenders. Calls/triangles/atlas bằng BASE và không
đổi trần D5/remainingBudget; không thêm đèn/particles. lib keys là inventory XB3,
actual keys là2 material feature keys (borrowed + ISO clone), không phải FPS.

| Profile | Calls | Triangles | Atlases / MiB | Converted/local | Lib keys / actual keys | Live clones |
|---|---:|---:|---:|---:|---:|---:|
| T0 | 4 | 124 | 1 / 0.083333 | 4/0 | 3 / 2 | 2 |
| T1 | 4 | 156 | 1 / 0.083333 | 4/0 | 4 / 2 | 2 |
| T2M | 4 | 188 | 2 / 0.166667 | 4/0 | 7 / 2 | 2 |
| T2 | 4 | 252 | 2 / 0.166667 | 4/0 | 7 / 2 | 2 |
| T3 | 4 | 252 | 2 / 0.166667 | 4/0 | 7 / 2 | 2 |

Mỗi port1 lease,2 UID duy nhất, các constructor chia sẻ. Sau users+port dispose,
active rows trở về0; test còn kiểm một external lease giữ nguyên trước/sau.
Mỗi constructor4 bindings,2 ISO clones; không dispose borrowed material/library.
`node-composition.json` giữ pool/program/counters thô.

Build Node chỉ đo construction CPU, không có threshold. Mỗi route4 build; bao gồm
48 lần setInstance/merged quay/build (192 lần qua4 build). Dữ liệu mới nhất ở
`node-timing.json`; số đơn vị ms:

| Profile | Route | Build đầu | Ba rebuild | Quay setInstance tổng |
|---|---|---:|---|---:|
| T0 | legacy | 1.609 | 1.468, 1.439, 1.456 | 0 |
| T0 | port | 3.467 | 4.717, 3.187, 3.073 | 192 |
| T1 | legacy | 1.662 | 1.434, 1.475, 1.471 | 0 |
| T1 | port | 3.327 | 3.203, 5.977, 3.210 | 192 |
| T2M | legacy | 2.713 | 2.401, 2.375, 2.455 | 0 |
| T2M | port | 4.268 | 5.385, 5.929, 5.410 | 192 |
| T2 | legacy | 3.210 | 3.074, 3.448, 2.395 | 0 |
| T2 | port | 5.348 | 3.825, 3.492, 3.493 | 192 |
| T3 | legacy | 1.969 | 1.904, 1.858, 1.893 | 0 |
| T3 | port | 4.541 | 4.818, 4.733, 4.556 | 192 |

## Probe ảnh, chương trình và diag

`NODE_OPTIONS=--max-old-space-size=1536 timeout 900s node tests/v2/fixtures/nx03/probe.mjs`:
exit0, đạt36 ảnh640×360, T1/T3 ngày/đêm × BASE/legacy/port × overview/ISO/fenders,
0JS/0shader/0request.12 legacy frames bằng BASE từng byte. Programs port3 ở cả
hai profile; rebuild cùng keys và resource counts. Draw calls4; scene probe108tri
T1/156tri T3 (quay30m+2fenders; khác fixture Node48m). A/B sharing vẫn render4calls
sau A dispose và port close; cuối leasefalse, clones0, active rows0. Cleanup
0geometry/0program;1 texture LUT nội bộ Three. `probe/summary.json`,
`compiled.json.gz`, RGBA gzip/PNG và6contact sheets giữ bằng chứng.
Đã xem đủ6sheet (36ảnh): rõ cửa/thanh khóa, đầu kín khác cửa, gợn, ba màu,
fender grey và mép quay. Port day MAD toàn byte0,000258–0,043266/255;
night0,961813–2,271633 vì wet XB3 bật0,65 (legacy không có shared wet).
`image-review.md` ghi nhận từng điểm kiểm. Không kết luận GPU/FPS/frame time.
Probe dùng catalog thật với token fallback của library, không tải canonical art
chưa phát hành; ISO dùng canvas thật và DataTexture normal D5.
Lần fixture đầu HTTP403 do trailing slash server-root được giữ ở
`probe-attempt-01/`; không phải production error. Lượt trước sửa normal hook được giữ ở `probe-before-normal-fix/`; lượt cuối
đã đạt sau sửa normal/rebind, hoàn tất20:56:30UTC.

Diag nguyên bản chạy tuần tự sau probe; lặp lại trên runtime cuối cho cả hai bên,
mỗi bên một Chromium, private loader chỉ
thêm no-sandbox/viewport/serviceWorker block/entry và seed; không lọc findings:

`CHROME_PATH=/usr/bin/chromium timeout 600s node tools/diag.mjs --software --quality lite`

Local server8177 phục vụ đúng checkout; BASE mượn ignored lite assets cùng nguồn.
`diag-candidate-final/`, `diag-base-final/`: đều vào game tier1,0JS; giao thông74vehicles/
10walkers, mọi invariant0. Cả hai exit1, problem lists giống từng dòng: thiếu
`audit/herokit_keep_v1.json` trong HEAD. `diag-final-diff.json`:0 vấn đề mới (BASE kết thúc21:27:40UTC, candidate21:25:28UTC); dùng đúng
ngoại lệ Acceptance3, không tạo/sửa keep hay asset. Không hai browsers đồng thời.

## Tự kiểm và bàn giao NX18/NX19

`self_review.md` ngoài repo liệt kê từng acceptance→PASS/FAIL với command/evidence.
Scope/brand/symbols:17path đều allowlist,0brand hit qua
`scanBrandText(file,text,allowlist)`,13regex REQUIRES/Provides đạt với JS RegExp(m).
`git diff --stat "$BASE"`, `git diff --check` và untracked audit được lưu cùng
`scope-brand-symbols.json`; tất cả là regular file. Commit implementation:
`ecca4eaa4186b23db4168844e3f276b5b352b1c3`, subject tiếng Việt, coauthor đúng yêu cầu;
commit kiểm thử/báo cáo `00482234443d12d0accb4b1da93f189ad9e9e4fb`;
commit tổng kết nghiệm thu chỉ đổi báo cáo theo sau. Không amend/rebase/push.

Acceptance sau commit dùng đúng checker đính kèm:

`NODE_OPTIONS=--max-old-space-size=1536 timeout 2700s node /work/attach/primer/accept_check.mjs --tag NX03 --test-select /work/evidence/nx03/serial_test_select.mjs --tests-timeout-sec 2400 --out /work/evidence/nx03/accept-check.json`

Wrapper ngoài repo chỉ truyền `concurrency:1` vào selector gốc để giữ luật một
test/browser process; export lại nguyên selection, runTests, grouping và BASE
replay. Không thay asserts/chọn tệp, không --no-tests/--no-base-rerun. Kết quả máy
cuối, tổng test và phân loại lỗi được giữ trong `accept-check.json` và log/exit
cùng tên; self-review ghi nhận kết quả.

Lượt đầy đủ sau commit0048223: exit0, `ACCEPT_SUMMARY ok=1 status=GO fails=-`.
Selector trong checker ghi đúng:

`TEST_SELECT pass=1277 fail=55 files=173 ms=1315740 skip=17`

`new:[]`, `preexisting:7`, `unknown:[]`, `unattributed:[]`; cả bảy tệp lỗi đều fail
trên checkout BASE của checker, gồm nametags. Không timeout/full fallback,
0todo_skip/0uncommitted/0Provides missing. Cảnh báo `provides_unverifiable` là
một câu văn giải thích sau bốn dòng Provides; cả bốn regex máy và13check thủ
công đều đạt. Không lờ cảnh báo test:55fail là lỗi nền, không gọi suite xanh.
Sau commit tổng kết031e79a chỉ đổi tài liệu, checker đầy đủ chạy lại tuần tự
cùng lệnh, đổi output sang `accept-check-final.json` (log/exit cùng tên). Lượt
mới **exit1**: `ACCEPT_SUMMARY ok=0 status=GO fails=tests_failed`;
`new:[tests/net/nametags.test.mjs]`, `preexisting:6`. BASE replay của lượt này đạt
nametags, khác lượt trước; sáu lỗi nền còn lại vẫn fail BASE. Dòng chính xác:

`TEST_SELECT pass=1277 fail=55 files=173 ms=1363321 skip=17`

Đây là kết quả gate cuối được dùng để hạ báo cáo thành PARTIAL, không lấy lượt
checker đạt trước đó để che lỗi. Runtime và focused test trùng byte các lượt
đã kiểm; không đổi pin/threshold/skip hoặc môi trường V8 để ép gate.

Chẩn đoán bổ sung ngoài repo theo chuỗi8lượt đã định trước
BASE/candidate/candidate/BASE/candidate/BASE/BASE/candidate:
`NODE_OPTIONS=--max-old-space-size=1536 timeout 180s node /work/evidence/nx03/nametags_abba.mjs`.
BASE4/4đạt (~30,0–31,7B/frame); candidate3/4đạt (~30,0–31,3B/frame), một lượt
335,4B/frame, trong đó markRange303B/frame. `nametags-abba/summary.json` và8TAP
lưu toàn bộ kết quả, không retry-to-pass. Đây là số đo Node của test có sẵn,
không phải phép đo GPU của NX03.

`NODE_OPTIONS=--max-old-space-size=1536 timeout 300s node /work/evidence/nx03/module_trace_run.mjs`
truy vết ESM chỉ đọc cho riêng phép chẩn đoán:76module thật trùng SHA từng byte
BASE/candidate; props.js/material_port.js của NX03 không được tải trong test này.
`nametags-trace/comparison.json`: mismatch[], nx03Loaded[]. Truy vết này không
thay kết quả lệnh chuẩn. Nguyên nhân dao động JIT/heap sampler chưa được kết
luận; phần nametags/helper/perf gate nằm ngoài allowlist NX03. Integrator cần
ổn định/review gate đó rồi chạy lại selector/checker trước GO. Không mở rộng
scope sửa nametags trong lượt này.

Sau commit trạng thái PARTIAL, chạy lại checker chuẩn để kiểm báo cáo/clean tree;
nhánh PARTIAL của công cụ tự không chạy tests. Bằng chứng hai lượt đầy đủ ở trên
vẫn giữ nguyên; lượt xác nhận trạng thái này không được coi là suite đạt.

NX18 phải gate đúng exports/version1/option và marker NX03_PORT_MATERIAL_V1,
không gate prose về port tương lai. NX19 dùng cùng descriptor/lifetime/route counts;
await port trước createPortProps và drain pendingUploads theo loading barrier XB3.
Caller tự chọn canonical mappings/capacities và dispose port sau user. Không đổi
D5/transport/economy/shared/gfx/content/I1; không claim I1 hoặc job khác đã converted.

## NX03 (2026-11-08)

Ghi chú append-ready cho integrator (KNOWLEDGE read-only trong hộp):

- Common port props có optional synchronous materialPort V1, loại trừ materialFactory;
  descriptor bất biến bind completed meshes trước insertion, releases riêng và route
  counts thật. Legacy bytes/atlas/caps/sockets giữ nguyên.
- createPortMaterialPort async resolve canonical mapping+acquire một lease; ISO clone
  giữ XB3 hooks và atlas128px/normal T2+, fender/quay mượn pool+kind đúng, paint/AO
  factorized một lần. Không instanceColor trên converted path, không sửa global shader.
- Creator dispose sau users; dispose sớm đóng bind mới nhưng hoãn lease đến binding cuối.
  Constructor không dispose supplied port/library; fail build rollback, abort/rebind sạch.
- NX18/NX19 dùng marker NX03_PORT_MATERIAL_V1 + exports/version exact; I1/job khác chưa nối.
  Chi tiết API/mapping/bằng chứng/giới hạn ở docs/NX03_REPORT.md và hợp đồng NX03.

STATUS: PARTIAL: gate nametags không ổn định; accept_check cuối phân loại lỗi mới
