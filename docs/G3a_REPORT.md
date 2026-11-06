# G3a — Nền tảng nghề cảng, nhập thiết kế và khung dùng chung

2026-11-05. Dispatch/tag `g3-base`: `6828ad98169a2be0d11e269a96c3757ace56dc00`.
Commit nền đã kiểm: `2019826` — G3a: tạo nền nghề cảng và hợp đồng dùng chung;
`979a139` — G3a: kiểm chặt tên điều khiển pointer.
Gói nguồn ghim noibo `55d0685c9c60c5b69f74ec6dd662c11bfc76df56`; hộp chỉ có commit
base, không có lịch sử noibo. Đọc primer trước, rồi JOB/G3_RULES/BASE_FACTS/INPUTS,
APPROACH và lời hứa G14. SHA256SUMS và toàn bộ 9 REQUIRES đạt trước DEPS_OK.

Bằng chứng ngoài repo: `/work/evidence/g3a/`; không có khóa hay dữ liệu người chơi.
Không cài gói/tải ảnh/GLB, không gọi tác tử con, không push. Dùng server dependencies
đã cấp qua symlink node_modules bị ignore, không đưa dependency/symlink vào commit.

Bộ sinh `tools/v2/gen_g3_design.mjs` sinh JSON và ESM sâu bất biến, cùng dữ liệu,
đúng 4 nghề cảng + thiết kế vai xe_tai, ca_tau/tug_push/weld_pair và metadata cần thiết.
Giữ SHA256 bản giao/bản gốc, manifest hash, JSON pointer; D5 giữ nguyên và thắng trần
container D7. Tách quyết định chủ dự án, mặc định APPROACH và tuning kỹ thuật;
clean/corner chưa có grade trong D5 được ghi rõ là đề xuất kỹ thuật, không thêm ok band.
Không sao bảng kinh tế/rank/clock; không sửa jobs.json hay dựng hình tractor.
Hai lần sinh trùng byte; --check không ghi, đã kiểm cả mtime và SHA.

`common.js` có PRNG seed integer/string, recorder, fixedStep, gradeBeat,
qualityFromBeats, validatePortEvents và facade/kết quả bất biến. Một envelope bốn khóa;
axis0,25, pointer cm phân số, cue từ replay neo đầu segment và kiểm ±2ms.
Throttling1800, cap2000/256byte event,262144byte toàn submit; dự trữ slot/byte và
headroom timestamp cho mọi release. Overflow dừng/incomplete, không gửi log cắt.
Guard tên control tính cả pointer, kiểm ASCII/độ dài/không trùng và hold phải là phím
đã khai báo; common-pointer-before.log giữ test đỏ thật trước sửa guard.
fixedStep1/120s,30 bước/lượt, accumulator0,25s, timeline chờ được giữ; đúng biên vào
tick kế, submit chờ caughtUp AND queued===0. Test 8 phút, nhiều phím + axis giữ khi
overflow, biên UTF-8/per-event, giả mạo, thứ tự, quantization, grade D5/weight,
20/30/60fps và harness G0 thật. Không có plugin nghề hay settlement trong G3a.

Frame chỉ compose MiniGameFrame/ShiftTimer/QualityMeter từ kit.render; slots D5,
CSS lazy/refcount, safe-area/resize, input/camera leases, day/night/reduced motion,
ước tính→kết quả, release/cancel/dispose kể cả lease ném lỗi. Props chung chỉ ISO boxes,
8 casting sockets/box, quay/fenders. Sàn box trailer y=1,39m, deck1,33m; giữ spacing
ISO. Instancing/material-class sharing, original canvas128², không borrowed raster.
Vertex colour trắng tường minh tránh instance bị đen; dispose geometry/material/texture
và InstancedMesh đúng ownership, giữ external material. I1 có materialFactory seam.

Hợp đồng `docs/v2/G3_PORT_CONTRACTS.md` bắt đầu bằng `G3_PORT_CONTRACTS_V1`, một dòng
mỗi symbol/table và schema cue/segment/task từng vai, lifecycle/tuning/reducer ports.
G14 promise chưa định nghĩa prop keys: tài liệu ghi đúng ABI G3 sử dụng, strict
kit-port double kiểm props/slots/update và nút leave của kit. Browser dùng DOM thật;
không tuyên bố là kiểm real createV2Kit (G3h sở hữu dependency đó).

Kiểm chứng đã có: 27/27 test riêng, không skip; 174/174 toàn v2, không skip.
Năm behavioral files đều đỏ trên base do thiếu import implementation G3a, không do
loader/dependency; helper chỉ chép test/JSON fixture, không runtime.
Client root:1.991 test,1.888 đạt,2 lỗi,100 skip,1TODO; không có lỗi mới.
Hai lỗi đã chạy lại đúng file/loader/deps ở /work/base-G3a và khớp tên/assertion:
E10 every pinned Git, host or box input declares its environment contract
(tests/gfx_street_data.test.mjs chưa env-gate); E15 allowed shader statements are pinned;
interfaces and texture reads equal base (snapshot interface shader cũ). Log
base-client-e10.log/base-client-e15.log và inherited-failures.json giữ đối chứng.
TODO A16a facade-memory đã tái hiện trên base với cùng assertion (base-client-a16a-todo.log),
không tính PASS;100skip giữ nguyên
lý do ENV trong client-suite.log, không coi nội dung thiếu là đã kiểm.
Lượt stage cuối đã đủ14 ảnh (khung trống,12 cấu hình, remount), cộng ảnh disposed.
Đã kiểm điều khiển pointer/blur, estimate→kết quả, Esc và dispose:14/14 lease input,
14/14 camera được trả; CSS port về0 trước remount. DOM trace8 phút:1.621 raw input
→1.621 event,151.927 byte TOÀN body, replay bằng nhau ở57.601 tick. ui-trace.json.gz
giữ raw/stream/body/validation/live/replay. Lệnh shots cuối thoát0 lúc21:03:23UTC;
flag-off/summary.json PASS, game đã vào và ảnh đã xem. Có640 request quan sát được
trong reload mặc định,0 request module/CSS port;0 pageerror/console error/request hỏng
và0 GLB lỗi. visual-acceptance.json, shots-exit.json và visual-inspection.md giữ chứng cứ.
Client suite có test Chromium nội bộ: lượt nộp cuối được chạy tuần tự SAU phiên ảnh;
log lượt trước ở before-visual-client-suite.log, client-ordering.json giữ mốc thời gian.
Commands/log: requires.log, provides.log, input_hashes.log, base-red.json và
base-red-*.log, own-final.log, v2-suite.log, client-suite.log, generate-check.log,
generator-determinism-final.json, syntax-check.log, changed-brand-final.json.

Ngân sách toàn active scene dùng CHUNG với consumers, không cấp thêm quota:

| Profile | Calls/trần | Triangles/trần | Atlas MiB/trần | Particles/trần | Lights/trần |
|---|---:|---:|---:|---:|---:|
| T3 |4/60|252/300000|0,083333/32|0/400|0/4|
| T2 |4/48|252/220000|0,083333/24|0/240|0/2|
| T2M |4/26|188/120000|0,083333/12|0/120|0/1|
| T1 |4/18|156/70000|0,083333/6|0/60|0/0|
| T0 |4/10|124/25000|0,083333/3|0/0|0/0|

Fixture census:2 c20+1 c40, quay48m+4 fenders; budgets.json giữ số thô. Stage quay36m
+3 fenders:T1=132tri,T0=108tri,4calls. Một hemisphere fixture đại diện ambient
thế giới, nằm ngoài job delta; không đèn job. Renderer Three có thêm DFG LUT16²
RG half-float1024byte, không phải atlas thứ hai của port. Canvas buffer QA≤640×360,
DOM viewport vẫn đúng1280×720/390×844/844×390. Số CPU không là FPS/GPU acceptance.

Waterbfs chạy một lần đạt5/5, log+water_debug.png. Reuse browser checks của diag
trong cùng session (không mở browser diag thứ hai). `check_herokit.mjs` lỗi thiếu
audit/herokit_keep_v1.json trong HEAD, tái hiện giống trên base: diag-herokit{-base,}.log.
Standalone tools/diag.mjs KHÔNG CHẠY: nó sẽ mở một Chromium khác, trái luật một
phiên; không dùng nó để thay phiên đang chạy. Launcher có nhánh software, nhưng
prerequisite checkHerokit vẫn thiếu fixture ghim trong HEAD. Chỉ các kiểm tra trình
duyệt được tái dùng và đối chiếu đúng ngưỡng của diag; không gọi toàn bộ gate diag là
PASS. Không sửa fixture/world. Kết quả cùng phiên ở diag-live/evaluation; H1 nhận
phần GPU thật và integrator nhận fixture herokit.

Các lần QA lỗi và nguyên nhân được giữ ở qa-retry-notes.md và attempt-*/box-*.log:
old headless, CDP pipe/TCP, attach trước readiness, reload timeout, renderer remount
chậm; tạm dừng launcher từng làm static server dừng nên đã bỏ cách đó. Lần đủ stage
trước đạt DOM trace nhưng launcher không ghi summary cuối, không tính là command PASS.

Scope: đúng17 tệp mới allowlist + một EOF append `## G3a (2026-11-05)` trong
KNOWLEDGE.md; không sửa executable có sẵn, không live imports/wiring. Xem
scope-final.json, diff-{check,stat,name-status}.log và isolation test. Brand CLI
0hit/77allowed/0stale; scan toàn changed files và handbook append0hit, không ngoại lệ mới.

Các tệp mới chính xác:

```text
content/v2/jobs_port.json
css/v2/port.css
docs/G3a_REPORT.md
docs/v2/G3_PORT_CONTRACTS.md
js/jobs4/port/frame.js
js/jobs4/port/props.js
js/shared/v2/jobs/port/common.js
js/shared/v2/jobs/port/design.js
tests/v2/fixtures/g3a_trace.json
tests/v2/g3a_common.test.mjs
tests/v2/g3a_design.test.mjs
tests/v2/g3a_frame.test.mjs
tests/v2/g3a_isolation.test.mjs
tests/v2/g3a_props.test.mjs
tools/qa/g3a_shots.mjs
tools/qa/g3a_stage.html
tools/v2/gen_g3_design.mjs
```

Lệnh nghiệm thu (từ gốc repo; base-red tạo đúng một worktree riêng):

```sh
node /work/attach/G3a-in/verify_contracts.mjs --requires /work/attach/G3a-in/JOB.md
node /work/attach/G3a-in/run_base_red.mjs G3a /work/repo /work/evidence/g3a
node tools/v2/gen_g3_design.mjs --input /work/attach/G3a-in/design --check
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g3a_*.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/*.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs
node tools/waterbfs.mjs
node tools/ci_brand_grep.mjs
git diff --check g3-base
git diff --stat g3-base
git diff --name-status g3-base
node /work/attach/G3a-in/verify_contracts.mjs --provides /work/attach/G3a-in/JOB.md
node tools/qa/g3a_shots.mjs --out /work/evidence/g3a
```

syntax-check.log liệt kê từng lệnh node --check và script module nhúng; self_review.md
đối chiếu từng acceptance với lệnh/log. finalize_audit.mjs ở evidence kiểm allowlist,
EOF append, source hashes và brand trên toàn changed files, không thay mã runtime.

I1 nhận enabled wiring/anchor Hoàng Diệu-sông Cấm, device profile, camera/input leases,
XB3 materialFactory, full submit metadata, Pages manifest và G0 eventModifiers→G2 settle.
H1 kiểm GPU thật/appearance/contrast và tổng scene consumer sau khi trừ common allocation.
G3h kiểm G14/G2 online+solo thật; G3g giữ migration238/routes/mixed store.
G6g dùng envelope/scoring/time contract ở đây; chờ G3f planMixedSettlement và G3g mixed
tables lọc kind, không coi promise tương lai là export đã có.

Lượt client sau ảnh kết thúc21:13UTC với cùng1.888pass/2lỗi nền/100skip/1TODO;
đã đối chiếu lại cả2lỗi và TODO trên base. Chín tệp nguồn của lượt ảnh được ghim trước
launch và đối chiếu lại ở visual-source-equality.json. Evidence khoảng5,3MiB; không còn
Chromium, profile tạm hay tệp đặc biệt trong evidence (cleanup-final.json). Tính năng
chốt20:34UTC, trước mốc dừng21:30UTC; phần còn lại là kiểm chứng và báo cáo.

STATUS: PARTIAL: common/frame/props,27 test riêng,174 v2 và visual đạt; gate chẩn đoán đầy đủ thiếu audit/herokit_keep_v1.json trên base.


# G3aFU — đánh bóng sau G3a (2026-11-06)

Đọc `/work/attach/primer/PROJECT_PRIMER.md` trước khi khảo sát mã. Nền hộp là
`f0311fb9a0051eb231a8049bc49a8b778db97ba1` (snapshot noibo đã có G3a theo giao việc;
không có object lịch sử `4e631ff9` hoặc nhánh noibo trong hộp). Candidate tính năng:
`57ff43d`. Các kết quả G3a ở trên giữ nguyên như lịch sử; mục này là lượt theo sau.
Bằng chứng mới: `/work/evidence/g3afu/`; ảnh và số liệu gốc nằm ngoài repo.

Chỉ sửa trong allowlist G3a. Không thay chữ ký `createPortProps`, facade trả về hoặc
materialFactory; `frame.js`, các module shared/design, JSON sinh và
`docs/v2/G3_PORT_CONTRACTS.md` giữ byte nền. `api-identity.json`,
`contract-identity.json`, log REQUIRES/Provides và generator --check ghi bằng chứng.
Không tải/cài gói, không sửa asset hoặc file nền ngoài scope, không dùng tác tử con,
không push. KNOWLEDGE.md chỉ có một append ở EOF.

Atlas128² tự vẽ có sáu gợn/mét ở mặt bên, vùng riêng cho hai cánh cửa, bốn thanh khóa,
bản lề/tay nắm và casting, cùng đầu kín. UV khác nhau theo mặt và chiều dài ISO.
T3/T2/T2M dùng thêm normal DataTexture128² tuyến tính với sườn gợn hình thang; T1/T0
giữ albedo như D5. Cả hai map dùng chung giữa kích thước và được dự trù cả mipmap
trước khi cấp phát; normal dispose đúng một lần, external material giữ ownership.
Mỗi container vẫn12 tam giác; socket, kích thước ISO và sàn/deck xe giữ nguyên.
Fender giữ màu `port.fender_black`, Ø1×2m và bước12m. Tâm ra ngoài mặt cầu0,65m
để cao su hở mặt cầu0,15m; số tam giác/call không tăng. Khoảng hở này là chỉnh
hình ảnh kỹ thuật của FU, không bổ sung luật điều khiển hoặc kích thước ISO mới.
Toàn bộ raster được sinh bằng mã trong props.js, không có nguồn ảnh bên ngoài.

Ngân sách mẫu đúng stage (quay36×18m, hai c20 và một c40), cũng được census ở
Node với Three thật; số này là allocation, không phải phép đo hiệu năng:

| Profile | Calls | Tam giác | Texture MiB | Hạt | Đèn của props |
|---|---:|---:|---:|---:|---:|
| T3 | 4 | 204 | 0,166667 | 0 | 0 |
| T2 | 4 | 204 | 0,166667 | 0 | 0 |
| T2M | 4 | 156 | 0,166667 | 0 | 0 |
| T1 | 4 | 132 | 0,083333 | 0 | 0 |
| T0 | 4 | 108 | 0,083333 | 0 | 0 |

`budgets.json` lưu đủ remaining allowance; không vượt trần D5 hoặc shared scene.
Stage có hai đèn fixture đại diện sky/sun nằm ngoài props.root, không cấp thêm đèn
cho job. Renderer-wide memory có tài nguyên nội bộ ngoài map sở hữu bởi props;
không suy ra budget texture từ tổng renderer.memory.

Gắn tag cục bộ `g3-base` vào đúng snapshot đầu vào f0311fb. Isolation nhận
`HP_G3A_BASE` cho checkout host khác; thiếu base FAIL cả khi không bật strict,
không còn ENV SKIP. Danh sách ngoại lệ dormant gồm từng tệp G3a cụ thể, không miễn
cả thư mục; executable ngoài danh sách phải byte-identical so base.
Host cần pin noibo TRƯỚC G3aFU rồi chạy, vì tag trong hộp không đi theo patch:

```sh
HP_G3A_BASE=<commit-noibo-truoc-G3aFU> HP_TEST_STRICT=1 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g3a_*.test.mjs
```

Regression hint kiểm mount ở cả pc/port/land, resize qua lại, update không truyền
hint và update({hint}) rõ chữ (kể cả chính câu mặc định). Mặc định chỉ hiện khi
`data-layout=port`; hint truyền rõ vẫn hiện qua mọi resize. Đây là test cho bản
sửa đã có, không sửa frame runtime. Ba regression props đỏ trên implementation
nền và xanh trên candidate; `base-red.tap` ghi10 pass/3 fail, gồm hint đã xanh sẵn.
Strict baseline trước gắn tag fail vì thiếu g3-base; explicit base hợp lệ xanh,
base không tồn tại fail. Không gọi lỗi import/package là bằng chứng đỏ.

Stage dùng CSS canvas100%, ResizeObserver và camera aspect theo kích thước CSS
thực sau mount/resize, camera fit theo aspect. Góc nhìn thấy đầu cửa và mặt trước
cầu/fender. Sân thử vẫn ghi rõ G14 double. Shooter có chế độ portable --stage-only,
không cần world/GLB hoặc /opt/box; mặc định full-world trước đây vẫn là chế độ hộp.
Test browser kiểm1280×720 DPR1 và390×844 DPR3, resize PC1050×650 rồi về1280×720,
xoay điện thoại844×390 rồi về390×844, remount T1/T3 và dispose. Kiểm canvas lấp
đúng stage, camera.aspect bằng CSS aspect, cỡ PNG đúng1280×720/1170×2532,
button≥44px, census call/tri và lease/CSS cleanup.

Có8 ảnh overview trước/sau resize, containers và quay; đã mở xem PC containers,
PC quay và phone overview. Cửa/khóa/gợn nhìn rõ ở PC; cao su đen tách khỏi bê tông,
ba fender cách nhau thấy được; portrait giữ tỉ lệ. CPU drawing buffer≤640×360
ở cả DPR3, nên ảnh này chỉ chứng minh chức năng/framing, không nghiệm thu chất
lượng GPU hoặc perf. `stage-verified/stage.json` ghim source hash, GPU, profile,
viewport, canvas/CSS/camera, ảnh và lỗi.

Lệnh bổ sung để host lấy ảnh GPU thật, dưới cùng cơ chế khóa đã yêu cầu:

```sh
node tools/qa/gpulock.mjs run -- node tools/qa/g3a_shots.mjs --stage-only --gpu --out <evidence-gpu>
```

Chế độ --gpu tự lấy khóa con đúng gpulock, dùng native DPR/AA và từ chối software
hoặc renderer chưa xác định được là hardware. Lượt trong hộp đã giữ khóa nhưng
chỉ nhận ANGLE/SwiftShader; gate `real_gpu_required` fail, không tạo ảnh nào mang
nhãn GPU thật. Không có /dev/dri hoặc NVIDIA. Đây là giới hạn môi trường còn mở,
không thể hoàn thành mục ảnh GPU thật trong hộp này.

Lượt này không thay world/default boot/terrain. Diag/tour GPU không chạy trong hộp
vì phụ thuộc Chrome/GPU host; không dùng stage làm bằng chứng game/world.
Waterbfs đạt cả5 đích, lưu log và ảnh water_debug.png. Brand trên changed files
không có hit; whole-brand còn1 hit nền ở js/gfx/profile.js:4 (comment thiết bị),77 allowed,
cùng các cảnh báo encoded literal. So sánh multiset đầu ra với base xác nhận
cùng finding (`brand-comparison.json`), không thêm exception.

G3a với HP_TEST_STRICT=1 đạt32/32,0fail,0skip; cả unit, generator và browser.
Full v2 (175 tệp, loader net, concurrency1) có1291test:1276pass/4fail/11skip.
Ba lỗi kế thừa đã tái hiện đúng tên trong worktree base f0311fb, cùng loader và
server dependencies đã cấp (không sao/vendor dependency):

- G3c stage rectangles: `portrait-controls corner-1 clipped outside stage`;
  `g3c-layout-base.tap` ghi base fail cùng assertion.
- Hai migration220 public/game: `240 !== 232`, cùng ở candidate và
  `migration-base.tap`. Không sửa migration/test ngoài scope.

Một lỗi MỚI ở gate G3c `leaves dormant G3a files byte-identical to the delivered
baseline`: base2/2pass nhưng candidate đổi hash props theo yêu cầu FU. Gate này
còn ghim cả g3a_shots.mjs/g3a_stage.html. Public API và các tệp contract/shared
không đổi. Test G3c ở ngoài allowlist nên giữ nguyên lỗi, không bỏ/skip hoặc
đổi pin ngầm. `g3c-pin-handoff.patch` trong evidence đề xuất đúng3hash mới để
chủ G3c/I1 duyệt ở phạm vi của họ; patch chưa áp vào repo. Đây là gate tích hợp
cần cập nhật sau polish, không được báo là lỗi kế thừa.
`v2-failure-comparison.json` lưu phân loại từng tên test.

Full client gốc (355 tệp tests/*.test.mjs, loader net, concurrency1) có2228test:
2116pass/9fail/102skip/1TODO. Chạy lại đúng10tệp lỗi/TODO trên base với cùng loader,
server dependencies và lite assets liên kết chỉ trong worktree tạm:77pass/9fail/1TODO
trên87test. Cả10tên và nội dung assertion/error sau chuẩn hóa đường dẫn đều trùng
(`client-base-failures.tap`, `client-failure-comparison.json`); không có lỗi client mới.
Các tệp là a9_trees, d5_brand, e10_hermetic_census, e15_vehicle_lamps,
e3b_buildings, gfx_capture_gate, gfx_patch_audit, j11_phone_fit, j12b_spots và
TODO a16a_facade. Không sửa các gate hoặc dữ liệu bên ngoài scope.

Sau các bộ chung và baseline comparisons, chụp lại tuần tự trên source chốt:
GPU probe rồi G3a strict (32/32,0skip), lưu `serial-verification.json`,
`gpu-verified/stage.json`, `g3a-strict-verified.tap`, `stage-verified/`. Tám ảnh
ở stage-verified là bộ ảnh cuối, đã xem thêm PC containers và phone quay.
Không dùng lượt baseline G3c layout từng chồng ngắn với một lượt stage trước đó
làm chứng cứ perf; lượt chốt đã tách tuần tự. Các lần thử lỗi được giữ riêng.

Lệnh kiểm chính (TAP/command JSON tương ứng nằm trong evidence):

```sh
HP_TEST_STRICT=1 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g3a_*.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/*.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs
node tools/v2/gen_g3_design.mjs --input /work/attach/G3a-in/design --check
node /work/attach/G3a-in/verify_contracts.mjs --requires /work/attach/G3a-in/JOB.md
node /work/attach/G3a-in/verify_contracts.mjs --provides /work/attach/G3a-in/JOB.md
node tools/waterbfs.mjs
node tools/ci_brand_grep.mjs
git diff --check g3-base
```

Scope cuối đúng9tệp: props.js; g3a_frame/isolation/props/stage tests;
g3a_shots.mjs; g3a_stage.html; docs/G3a_REPORT.md; một append KNOWLEDGE.md.
`scope-audit.json`, `scope-stat.txt`, `knowledge-append.json` và `syntax.log`
kiểm allowlist/EOF/syntax; không có asset/GLB/dependency/symlink trong patch.
SHA256SUMS gói giao, REQUIRES9/9, Provides10/10 và generator --check đều đạt.
API/facade createPortProps và ba tệp contract/shared được đối chiếu byte/chữ ký.

I1/G3c nhận patch pin hash chưa áp; H1 nhận lệnh --stage-only --gpu và bộ ảnh
chức năng để chụp nghiệm thu trên GPU thật. Không có thay đổi cần G2/G14/G6g
điều chỉnh public port, task, envelope, scoring hoặc settlement. Self-review
đủ từng acceptance ở `/work/evidence/g3afu/self_review.md`; kết quả kiểm cuối
và commit được ghim ở `final.json`.

STATUS: PARTIAL: props và cả4mục kiểm chức năng đã xử lý,32/32 G3a strict không SKIP; còn ảnh GPU thật vì hộp chỉ có SwiftShader và gate pin G3c ngoài allowlist cần owner cập nhật.
