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
