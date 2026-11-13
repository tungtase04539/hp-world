# LTSTADbFU — camera dưới mái W và tham chiếu y lượng tử hóa

Ngày: 2026-11-14. Nhánh: mac/LTSTADbFU. Base ghim: 15df11cd63ca135e9ad62ee2d762f714ae8429dd.
Code commit: c68d6ab7e7dde7d8a1f2abfb6b0d3f1c6aa0c164. Bằng chứng E: /Users/macstudio/hp-world-work/jobs-out/LTSTADbFU. Commit tài liệu cuối ghi trong E/commits.json; runtime/test hashes ở E/source-frozen.json. Không có owner approval được xác nhận.

Đã thêm mô tả mái camera dạng JSON vào module sân, đăng ký qua installPlan main thread và đọc trực tiếp world.camSlabs ở mỗi truy vấn. boom cũ và toàn bộ build() giữ nguyên byte; không sửa geometry/material/protocol. main.js chỉ thay hai dòng trong updateCamera, index.js thêm một dòng. Hai guard phương thức giữ tương thích với harness camera cũ chỉ cung cấp boom; footprintIndex thật luôn có đủ hai phương thức mới.

## Quy tắc và dữ liệu

camSlabs chỉ có W_roof. Theo build(): back=rows.at(-1).d1, top=rows.at(-1).y+3.1=16.70; roofZ=back-depth*.36; half=depth*.73/2; box ở top-.45, cao .22, underside quad ở top-.56. Vậy u=±length/2, d=[back-.725*depth,back+.005*depth], y0=16.14, y1=16.36. Ring được biến đổi theo t.frame, không làm tròn. Test probe hai mặt roof/soffit thực từ vertex buffer ở cả T3/T1, độc lập export mới, so với descriptor ±.02 m.

slabBoom kiểm bbox rồi cắt khoảng y vào [y0-.3,y1+.3], xử lý dy=0, clip chính xác các nửa mặt phẳng của ring lồi. Điểm mục tiêu không bị bỏ qua. Điểm gặp s đầu tiên cho max(.6,s-.6); không gặp trả maxD. slabCap trả y0-.35 khi x/z trong ring và y0-4 < yRef < y1; ngoài trả Infinity. Không cấp phát theo lần gọi; không slab trả ngay sau kiểm length. Camera giữ gate occlude/dist≤40; rút min của hai boom, cap trước ground clamp, ground clamp cuối.

Census phân loại tại E/census-classified.md. main.js:307 nhận world từ buildWorld; world.js:21452 truyền cùng object vào buildProcLandmarks; installPlan tại index.js:284 sửa object đó; main.js:373 đưa nó cho footprintIndex. Worker/cache/fallback đều qua installPlan. Không có đường unload landmark trong index.js. traffic.js:829/916 và jobs4/transport/camera_port.js:186/246 giữ boom cũ.

## Kết quả Node

- A0: 13/13 source REQUIRES trên pinned BASE; REQUIRES_LOG thuộc dispatcher, không đọc hay tạo final_gate.log. E/requires.json.
- Base-red: đúng assertion `LTSTADbFU W top-row camera ray crosses the roof: allow 13.00`, 0 skip, không lỗi import/syntax/timeout. E/base-red.tap.
- Tia mặc định sau sửa: allow .839336 m; không xuyên mái thật. E/final.tap.
- Sweep 5,928 W slot × 2 pose × 4 pitch × 8 yaw = 379,392: 0 đoạn camera xuyên band, min allow .6. Có 5,906 corner trong 938,575 corner có x/z trong ring không nằm dưới underside; yêu cầu near-plane toàn bộ chưa đạt. Test giữ assertion đỏ. Plain và preload cùng 8 đạt/1 hỏng/0 skip. Có thêm test thực thi nguyên updateCamera BASE/HEAD cho drone, occlusion off, phố, moto, slab absent và adapter boom-only: pose/quaternion/cur bitwise giống nhau trong60 frame mỗi ca.
- Witness đầu: W tread5.2, ngồi, pitch1.25, yaw5.497787; target=(646.303977,6.96,626.540428), camera=(643.405411,19.296800,629.438993), corner=(643.138343,18.957489,629.270597), underside16.14. Tia centre đi vòng cạnh trước khi lên trên mái nên slabBoom đúng hợp đồng trả13; yRef6.96 ngoài covered-row band nên slabCap đúng hợp đồng trả Infinity. Yêu cầu corner phải dưới mái ở mọi W row vì vậy mạnh hơn quy tắc được chỉ định.
- Drift, rule table, late registration, 5,000 ray so boom với bản BASE verbatim, 5,000 ray xa bbox và mọi E/NW/SE slot, worker/IDB/rejected/local/off/absent cả T3/T1, A4 và perf đều đạt. Fixture footprints BASE chỉ sửa import paths; camera_base.json lưu nguyên body updateCamera. Cả hai được tạo từ git show của BASE ghim và test kiểm SHA-256 cố định; chạy test không cần lịch sử Git. E/fixture-provenance.json, hermetic-test-review.json và e10-staged-comparison.json xác nhận không thêm external input.
- A4 Node: 14,244 slot / bốn stand, decodeC2S(encodeState()).y === dqY(qY(ySent)); max raw .11 m, quantized error0, real footSurfaceY error0 (đo độc lập E/node-a4-measured.json); không đổi protocol.
- Perf median xa mái: slabBoom 0.058 µs, boom1.339 µs (E/final.tap; không phải số GPU).
- Named + footprint/transport regressions: HEAD95/0/0, detached BASE95/0/0. Camera bổ sung: HEAD93/0/0, BASE93/0/0. Worker/brand13/0/0; waterbfs exit0.

## Native và selector

Đã hoàn thành BASE/HEAD T3/T1 qua gpulock, ANGLE Metal Apple M5 Ultra, cổng loopback ephemeral và game server từ checkout (server bytes không đổi giữa BASE/HEAD). Cả bốn lượt đi từ gate bằng input/physics thật, climb, tương tác ngồi/đứng; không đặt pose ghế/camera cưỡng bức. Gate teleport là (626.5,739.7,0,.34,13); yaw hướng pitch qua synthetic pointer drag, giữ dist13/pitch.34 ở mọi shot. `__hp.tier` và `__hp.gpu` ở E/live.json. 64×36 NDC ray grid dùng THREE.Raycaster trên các mesh lmp_svd_lachtray thật và local avatar; pitch là plane y2 trong way242712123 từ fixture OSM. E/ray-grid.json và native-acceptance.json giữ đủ ray/grid/camera positions.

| Tier / shot | BASE roofFrac | HEAD roofFrac | BASE pitchFrac | HEAD pitchFrac | BASE cam.cur | HEAD cam.cur |
|---|---:|---:|---:|---:|---:|---:|
| T3 W-top-centre | 0.188368 | 0.161892 | 0.000000 | 0.155382 | 12.969527 | 0.839294 |
| T3 W-top-column | 0.226128 | 0.161892 | 0.000000 | 0.052951 | 13.000000 | 0.839294 |
| T3 W-mid-standing | 0.038628 | 0.038194 | 0.142795 | 0.142795 | 12.999999 | 12.999918 |
| T3 E-top | 0.000000 | 0.000000 | 0.152344 | 0.152344 | 13.000000 | 13.000000 |
| T1 W-top-centre | 0.193576 | 0.166667 | 0.000000 | 0.155382 | 12.968140 | 0.839294 |
| T1 W-top-column | 0.235243 | 0.167535 | 0.000000 | 0.095486 | 13.000000 | 0.839294 |
| T1 W-mid-standing | 0.038194 | 0.038628 | 0.142795 | 0.142795 | 12.999999 | 12.999918 |
| T1 E-top | 0.000000 | 0.000000 | 0.152344 | 0.152344 | 13.000000 | 13.000000 |

**A4 camera FAIL:** cả bốn W-top mẫu đạt roofFrac≤.25 nhưng pitchFrac chỉ .052951–.155382 <.20; roof còn71.2–86.1% BASE, cao hơn yêu cầu≤50%. E-top đạt: roofFrac0, ΔpitchFrac0, Δcam.cur≤1.8e-15, camera pose chênh tối đa khoảng1.2e-13 m. W-mid đứng chỉ ghi nhận, không thay gate. Không sửa/fade geometry/material để chữa các ngưỡng này; roof fade hoặc quy tắc camera/frustum rộng hơn là quyết định khác của owner.

**A4 quantized reference PASS:** toàn bộ20 sample BASE/HEAD T3/T1, hai client/lượt: yRec−dqY(qY(ySent))=0; raw max.11≤.135; chân vẽ lệch tread/pos.y=0. E/a4-two-client.json giữ dữ liệu trên dây/observer, E/a4-quantized.json tính lại yq bằng qY/dqY production. Cả tám client có0 console error; mọi A có0 CORRECT và0 violation.

| Cảnh (cùng ở T3/T1, BASE/HEAD) | ySent | yq = yRec | yDraw / tread | raw error |
|---|---:|---:|---:|---:|
| W top đi |13.60|13.50|13.60 /13.60|.10|
| W top ngồi centre/column |13.16|13.25|13.60 /13.60|.09|
| E top ngồi |10.36|10.25|10.80 /10.80|.11|
| Đi trên sân |2.00|2.00|2.00 /2.00|0|

PNG cặp BASE/HEAD cho bốn shot mỗi tier ở E/{BASE,HEAD}/; owner T3 PC1920×1080 và phone390×844 ở E/owner/. Đã xem27 ảnh tour và16 ảnh sân qua contact sheet, cùng owner PC/viewport phone ở full size; E/visual-review.md. Phone touch native đã đạt ở BASE/HEAD:390×844/DPR1, isTouch=true, T3/Metal, cùng slotWtop(681.324505,13.16,681.115269), sit=true, dist13/pitch.34; cả hai0 console error. E/owner-phone.json; phone PNG cuối ở E/owner/{BASE,HEAD}/. Bản viewport-only ban đầu được giữ riêng tại E/owner/viewport-only/.

### Unchanged situations (live)

| Tier / cảnh | Δcamera HEAD–BASE, m | Giới hạn .01 m |
|---|---:|---|
| T3 street-RB-cut | 0.002340787 | PASS |
| T3 moto-W-base | 0.314362729 | FAIL |
| T3 drone | 0.000000000 | PASS |
| T3 lmproc-off-W-walk | 0.000638931 | PASS |
| T1 street-RB-cut | 0.002597338 | PASS |
| T1 moto-W-base | 0.365581454 | FAIL |
| T1 drone | 0.000000000 | PASS |
| T1 lmproc-off-W-walk | 0.000363011 | PASS |

Street có RB boom cut thật, cam.cur9.3; drone teleport đúng(727,628,0,1.2,140); lmproc=off không có camSlabs. Cả tám context (hai context mỗi version/tier) có0 console error. Raw moto parity **chưa được chứng nhận**: input theo wall clock làm cam.yaw BASE/HEAD khác nhau .026467 rad ở T3 và .030183 rad ở T1, khiến camera lệch .314/.366 m. Position root cũng lệch khoảng.014/.006 m. Không gọi đây là PASS cho gate. Test Node thực thi nguyên camera BASE/HEAD trên cùng state vẫn bitwise giống nhau trong mọi60 frame của case moto; slab methods không có tác dụng ở target mặt đất này. E/unchanged.json giữ pose, yaw, đường đi và ảnh. Attempt1 của harness dùng arrival.002 m dưới dead zone input, đã lưu unchanged-attempt1.*; final dùng.009 m, chỉ sửa runner bằng chứng.

CLAUDE GPU gates: diag HEAD exit0, diag detached BASE exit0, tour exit0/27 ảnh/NO JS ERRORS; E/gpu-gates.json và các log. Worker/brand13/0/0; waterbfs exit0. Không cài/download asset: server QA riêng đọc blob Git ghim đã có tại ASSETS_SHA0120be106238e95d8db230ce960061a1defa15ec, với GIT_NO_LAZY_FETCH=1, vào E/asset-cache; E/asset-cache.jsonl ghi bytes/hash. Không sửa asset repo.



Selector gốc chọn FULL vì fixture mới được 56 census test dùng (>40). SELECTOR_FULL_SKIPPED: task cấm full suite; E/selector-bounded.mjs dùng nguyên exported reach/modes/stem/runTests của primer để hợp các test theo từng file và named regressions. Tập có719/1739 file sau Darwin quarantine, full=false. Đã chờ20 phút slot rồi primer chạy theo fail-open policy; chờ slot không là lý do NO-GO. Command đầu có timeout6600s (≥90 phút), exit124 khi đang ở server/test/report_escalation.test.js, không phát footer tổng. Đã hoàn thành480 file ở các nhóm trước và ít nhất187 server file trước checkpoint. Continuation chạy từ checkpoint đang active server/test/playtime.test.js đến hết52 server file còn lại, kèm ba file server đã fail để giữ error block đầy đủ:55 file, exit1. E/selection-coverage.json chứng minh union480+187+52=719 file được phủ; có overlap bảo thủ, không bỏ file. E/test-select.log và test-select-resume.log giữ nguyên stdout/stderr; không dựng footer tổng từ kết quả partial.

Footer continuation nguyên văn:

```text
TEST_SELECT pass=381 fail=4 files=55 ms=324460
```

TEST_SELECT_DARWIN_SKIP chỉ áp cho watchdog/proc đã được host quarantine, là base/env. Existing browser tests được chạy headless như selector chọn; một số fixture cũ chọn SwiftShader, không dùng các fixture đó cho GPU/perf claims. Toàn bộ native evidence riêng của job dùng Metal/gpulock. E/selection-reconciled.json xác nhận thêm report/fixture cuối không đổi719-file union; full=false ở selection-bounded.json và selection-coverage.json.

### New selector finding

E/failure-comparison.json tách case BASE/HEAD. Ngoài test near-plane mới, `tests/gfx_patch_audit.test.mjs:33` là HEAD-only: assertion provenance ghim activation main.js:946, trong khi dòng cap camera mới đẩy initLife(gameCtx) sang:947. BASE đạt case này, HEAD không đạt; không phân loại base/env hay bỏ qua. Test ngoài WRITE_SET; ngoại lệ incidental chỉ cho snapshot do file mới tồn tại, còn đây là source-line dịch bởi runtime line mới. Giữ file read-only; E/X0a-line-reference.patch là đề xuất một literal data row946→947, chưa áp dụng. Không có shader target mất; failure là pin activation line. Một HEAD-only data pin nữa: tests/lm/m2l5_ben_nghieng.test.mjs:197 ghim SHA-256 cũ của js/lm/index.js; đăng ký slab làm source hash thay đổi. BASE đạt case, HEAD không đạt. E/M2L5-index-reference.patch chỉ đề xuất cập nhật một hash row, chưa áp dụng vì test ngoài WRITE_SET và hash thay do runtime edit, không do file mới tồn tại. Không đổi logic/assertion của các test read-only.

Hai case rendered NXJc/NXJcc trong selector ban đầu timeout admission GPU; BASE đạt và focused HEAD rerun đạt2/0/0 (E/head-focused-rerun.tap). Giữ nguyên failure gốc trong footer. Các case BASE/HEAD trùng nhau tiếp tục ghi E/failure-comparison.json; không gán các HEAD-only data pin thành base/env. Đối chứng cuối trong E/failure-comparison.json:92 failure case có full error block (dedup theo file/line/name),87 case có cùng test/line trên detached BASE, hai GPU-admission case focused HEAD pass, hai HEAD-only reference pin và một near-plane failure mới. Raw errors và error-headline equality được giữ nguyên để phân biệt dữ liệu động như port/resource values; không giấu các HEAD-only failure. BASE server I1a/I1e đạt12/2, NX140 đạt0/3; continuation HEAD có4 failure ở các file đó (NX140 một case khác đã pass khi chạy lại). Các lỗi /proc, Python prctl, /work fixture, missing assets và pin/graph cũ được ghi theo test/line, không phải lỗi được sửa trong job này.

Linux-only I1e client cleanup để lại hai interval fixture trên mỗi tree. Chỉ bốn PID của chính phiên được SIGTERM sau khi kiểm current PID ancestry, start time và cwd trong worktree/E; E/owned-i1e-cleanup.json và owned-i1e-cleanup-base-exact.json. Watcher baseline cũ được dừng khi idle để chuyển sang primer mode chính xác; E/owned-watcher-stop.json. Không signal theo tên/port/base SHA, không signal process của job khác. Các audit loop kết thúc qua stop file; E/owned-process-final.json có0 process còn sống trong các cây đã theo dõi. Detached BASE đã được gỡ (base-remove.log, exit0).

## Gaps

- Gate near-plane phổ quát chưa đạt với quy tắc được chỉ định; không đổi geometry/material hay làm mờ mái để che kết quả.
- Jump trên hàng trên cùng có thể đưa đầu sát/xuyên underside; job chỉ xử lý camera, không sửa va chạm đầu.
- Occupancy ghế vẫn local; remote có thể dùng cùng slot.

## A0–A6 / kiểm cuối

| Gate | Kết quả | Bằng chứng |
|---|---|---|
| A0/A1 | PASS source/census | requires.json13/13, census.txt và census-classified.md; dispatcher log không được đọc/tạo ở Mac |
| A2 | PASS base-red; FAIL final | base-red.tap allow13.00; final/plain8 pass/1 fail/0 skip |
| A3 | PASS | HEAD/BASE95 named+footprint/transport và93 camera, đều0 fail/skip |
| A4 | FAIL view + moto parity; PASS heights/console/owner frames | native-acceptance.json, unchanged.json, a4-quantized.json, owner-phone.json, PNG pairs |
| A5 | Completed selected coverage; FAIL own/reference gates |719 unique files, full=false effective, continuation footer above; all CLAUDE/worker/brand/water gates0 |
| A6 | PASS source/scope/Provides |9 files inside WRITE_SET; main+2/-1 only updateCamera, index+1; svd additions/default only; boom/build byte-equal; six Provides pass; git diff --check0 |

Source/test freeze20:51:49Z trước feature stop21:42:17Z, không mismatch sau toàn bộ checks. E/self_review.md reread TASK1–5/A0–A6, ghi từng PASS/FAIL, command và evidence; required FAIL chưa giải quyết cấm GO. Code commit chỉ8 runtime/test files; report commit chỉ docs/LTSTADbFU_REPORT.md, đều trên mac/LTSTADbFU với Vietnamese message và trailer yêu cầu. Không push/deploy/install/download/paid API; không sửa protocol, server, traffic/jobs4, KNOWLEDGE hay source-text checkers.

## Incidental

Không có sửa ngoài WRITE_SET.

## LTSTADbFU (2026-11-14)

Mái nằm trên người cần occluder có khoảng cao độ riêng; footprint cột/mass 2D không đủ, nhất là mass chứa target bị boom bỏ qua. Dữ liệu camera phải đăng ký ở main-thread installPlan và truy vấn live để worker/cache/idle cùng thấy. Kiểm centre ray và near plane độc lập: centre không xuyên vẫn có thể để corner ở trên mái khi đi vòng mép. So y mạng với y sau lượng tử hóa, đồng thời giữ giới hạn sai số raw và mặt chân vẽ. KNOWLEDGE.md là read-only nên lesson đặt tại đây.

STATUS: NO-GO: W view thresholds and 5906 near-plane checks fail; live moto parity and the X0a/M2L5 reference regressions remain unresolved
