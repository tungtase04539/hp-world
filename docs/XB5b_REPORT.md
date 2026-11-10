# XB5b — Golden street acceptance và bàn giao

<!-- GBG3 evidence -->
## GBG3 — calibrated real-GPU follow-up

GBG3 attempted three 240-row BASE matrices and one 240-row candidate native ON matrix. Complete 60-frame observations by run: 239/240/240/240. Hardware A/A calibration is invalid; 0/240 overall cells pass. Owner readiness/activation/budget failures remain binding. See [GBG3_REPORT.md](GBG3_REPORT.md) and [native summary](../jobs-out/GBG3/street-summary.json).

GBG3FU identifies the synchronous kerb/market/envelope pole-scan hotspot with fresh CDP CPU stacks. Native admission still fails the unchanged 300 ms gate; box functional entry is not street activation. Historical pre-GBG3 attribution/test comparison is limited by the one-commit export. See the GBG3FU section of [GBG3_REPORT.md](GBG3_REPORT.md).
<!-- /GBG3 evidence -->

## GBG2 host measurement (2026-11-10)

The GBG1FUFU fixed-final experiment ran three real RTX4060/D3D11 BASE boots at each of T3 and T1. T3 strict A/A pixel comparisons fail; T1 pixels are exact but its capture audits fail. The recipe blocks candidate progression. Native-clock planner diagnostics retain the 300 ms gate and still reject synchronous work; their tracing overhead is explicitly separate from acceptance timing. No runtime or threshold changes, and no new 240-cell PASS claim. Tables, raw clocks/pixels/PID evidence, planner traces and current validation are in [GBG2_REPORT.md](GBG2_REPORT.md) and `jobs-out/GBG2/`. GBG1's historical 0/240 PASS remains unchanged.

## GBG1 host follow-up (2026-11-10)

Real RTX4060/D3D11 measurement: 240/240 cells have calls/triangles/frame time, 0/240 pass all gates. URL gfx2=street is ON; rejected planning and fallback are explicitly recorded, never counted as active dressing.

| Profile | Rows / 48 | Measured calls/tris/frame | Active street | PASS | FAIL | Max calls | Max tris | Max frame p95 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| T3 | 48 | 48 | 0 | 0 | 48 | 900 | 5,015,493 | 34.5 |
| T2 | 48 | 48 | 0 | 0 | 48 | 729 | 3,209,318 | 35 |
| T2M | 48 | 48 | 0 | 0 | 48 | 557 | 1,244,417 | 32.1 |
| T1 | 48 | 48 | 0 | 0 | 48 | 555 | 1,230,951 | 32.3 |
| T0 | 48 | 48 | 0 | 0 | 48 | 400 | 981,422 | 32.2 |

Evidence: jobs-out/GBG1/street-cells.csv, street/matrix.json and street/boots/*.json.gz. Strict OFF and the complete host report are in [GBG1_REPORT.md](GBG1_REPORT.md).

Historical box measurements below remain unchanged.

**PARTIAL. Chưa nghiệm thu golden street; street giữ OFF mặc định.** Runner và
handoff đã có, nhưng ma trận browser thiếu sau lỗi điều phối của lượt XB5b.
Ngân sách offline, diag và raster factory cũng có lỗi đo được. Không có chứng
nhận GPU hoặc Gate B; các báo cáo XB5b8/9 trước đây chỉ là snapshot tiến độ.

## Base, phạm vi và nguồn

- `BASE=$(git rev-list --max-parents=0 HEAD)` = `ef5d41dc775cb3bce202da8d2f535fe3d4acd4ab`;
  tree `8c4ff2d867b698bdff3d94103a97e45a716797b6`. Archive pristine ở `/work/base-red`.
- FACTS tham chiếu noibo `e0509617455658afc03999eab206c68284b02186`, không thay
  dispatch root bằng pin lịch sử này. Đọc primer trước khám phá mã; đọc COMMON,
  XD3_SPEC, FINAL_ACCEPTANCE, FACTS, CONTRACTS, CLAUDE và KNOWLEDGE liên quan.
- SHA256SUMS: 6/6 hợp lệ; manifest SHA256
  `e3828843906677ccc9e4b888496c5e6ce8f169e75463a2b9226e7f40330aa5ba`.
  Requires 9/9 có trên dispatch trước chỉnh sửa (`requires-before.log`). Một
  lần check từ cwd attach sai được giữ ở `requires-wrong-cwd.log`, không dùng làm gate.
- `provenance.json` ghim 1.022 tệp bảo vệ, source-set SHA256
  `6f7766dd30ad0463e10edce481219d78c9bc1c09c4ea4ef5048b7c63aa70d036`.
  Mọi blob base được đối chiếu. Tám `.cmd` do `git archive` áp dụng `eol=crlf`
  được xác nhận lại bằng Git clean và ghi `archiveFilters`; runtime so byte nguyên.
- Chỉ đổi runner, test mới, fixture mới, ba docs XB5b và nối một mục EOF
  `## XB5b (2026-11-08)` trong KNOWLEDGE. Không sửa js/runtime, registry, flags,
  camera nguồn, generator, assets/fonts, scanner hoặc tệp XB10b. Không cài gói,
  push, deploy, subagent hoặc tạo nội dung kinh doanh.

Bằng chứng ngoài repo: `/work/evidence/xb5b/`. Handoff đầy đủ có schema
`hp.gfx.street.handoff/1` tại `acceptance/review-handoff.json.gz`; bản docs
[XB5b_HANDOFF.md](gfx/XB5b_HANDOFF.md) giữ các số chính và SHA của JSON đầy đủ.
[XB5b_API.md](gfx/XB5b_API.md) mô tả API, CLI và giới hạn chưa kiểm browser.

## 1. Runner và ma trận actual-world

Runner xuất `async runStreetAcceptance(options)`. Lệnh capture chính xác có
`timeout 14400s`, `NODE_OPTIONS=--max-old-space-size=1536`, `--base /work/base-red`
và `--out /work/evidence/xb5b/acceptance`. Import module không khởi động browser.
Các helper thật được dùng cho folding, noise, visibility và diag; không có
registry triển khai riêng. Plan giữ đủ 9 OFF boot ×40 pose và 5 ON boot ×48 pose.

Capture dùng Chromium156/SwiftShader PID2073; **toàn lượt có2browser process,
vi phạm giới hạn1**: selector E9 đã mở thêm một browser rồi đóng. Log
`selector-final.log` và `browser-audit.json` ghi bằng chứng. E9 không được dùng
làm chứng nhận street. Đây là lỗi điều phối/test của XB5b. Diag dùng loader/CDP
adapter tạm trong evidence để mượn browser, không đổi assertion/output/exit.
Các trang/context chạy tuần tự; chặn service worker. PC640×360, phone195×422
(0,5× nguồn390×844, DPR1); override yaw/fov được áp dụng trước resolveCamera.
Capture cuối dùng MSAA0 thống nhất theo chế độ software; không dùng thời gian
frame hay draw calls SwiftShader để kết luận hiệu năng GPU.

| Nhóm | Yêu cầu | Bằng chứng thực | Kết quả |
| --- | --- | --- | --- |
| OFF | 9 boot, 360 capture, 120 bộ ba cùng pose/profile | 1 boot cuối được thử; 34 ảnh, 6 lỗi; không base-repeat/final | FAIL |
| ON street | 5 profile ×48 cell | 0 boot ON, 0/240 cell đo | FAIL/UNMEASURED |
| C4 submitted/shadow, toàn world budget.js | 6 pose/profile, counts/triangles/programs/textures | 30 hàng C4 null; chưa có cửa sổ đếm ON | FAIL/UNMEASURED |
| Warm drive | warm mọi path rồi 60 s/profile, 0 program growth | 0/5 drive | FAIL/UNMEASURED |
| X8 visibility C2/C3/C5/C8 | eligible có rendered count; closed/policy tách riêng | chưa có count ON | FAIL/UNMEASURED |
| OFF allocation | zero street/GPU/atlas | 34 pose đã lưu có cả ba số bằng0 | Chỉ chứng cứ cục bộ, chưa đóng gate |
| Flag parser | absent/0/unknown=false; street/1=true; defaultOFF | import thật trong trang glyph | PASS |

Lần đầu giữ 6 pose MSAA4 trong `attempt-msaa4/`, không trộn với matrix MSAA0.
Một lần nối CDP bị stall khi pipe owner đang pause (`resume-attempts/`). Bộ điều
phối gốc sau đó được giữ sống để phục vụ pipe, runner nối tiếp được 34 ảnh.
Khi chuyển điều phối ở 16:09UTC, thao tác inspector dùng dynamic import trong
VM không có callback, gây `ERR_VM_DYNAMIC_IMPORT_CALLBACK_MISSING`; tiến trình
sở hữu pipe thoát và đóng browser. **Đây là lỗi điều phối XB5b, không phải lỗi
runtime upstream.** Runner ghi6lỗi capture và exit1. Capture không mở lại; browser thứ hai sau đó
đến từ test E9 trong selector, nên gate one-browser vẫn FAIL.
Có các lần thử boot dở ngoài matrix dự kiến; không tuyên bố tuân thủ đủ đúng
9+5 boot. Các log và trạng thái đã được giữ, không xóa lỗi để làm xanh.

Bản runner cuối có đọc lại dữ liệu bằng `XB5B_REPLAY=…/summary.json`, kiểm SHA
source/base/input/plan/PNG/glyph/diag và nguyên stdout budget; exit1 PARTIAL,
0 browser launch; audit toàn lượt ghi2browser/FAIL. Nó chấm đủ120 hàng OFF thiếu dữ liệu và ghi240 hàng ON null.
Hash runner lúc capture và lúc replay tách riêng trong handoff. Phép import
positive đầu phát hiện alias checkpoint xóa worldBudget.data khỏi object trả
về (bản gzip vẫn đủ); assertion lớn gây exit137. Đã copy object checkpoint
trước khi xóa, proof chạy lại exit0 và JSON trả về hash-khớp stdout gốc;
`provides-first.*` giữ lần lỗi, không chạy lại budget/planner/browser. Các cải tiến
resume checkpoint, policy closed và đối chiếu draw main/shadow sau capture
chỉ được soát mã/test/replay; **chưa có browser replay trên bản runner cuối**.

OFF lưu program-source SHA sets từ linked GLSL, scene/collider/draw hashes,
pixel PNG đã decode, camera/projection/conditions và nguồn pose. Thiếu cặp
repeat/final nên raw/noise/excess của120 comparison là null, không gọi ảnh
pixel-identical. Helper chỉ trừ nhiễu cùng pixel/cùng pose/profile sau kiểm
metadata; nhiễu ảnh khác không miễn lỗi. C2 ngày/đêm, C3 sáng/mưa và glyph crop
đã xem (`visual-review.md`, `C2-C3-off-contact.png`); ảnh OFF không chứng minh
X8 ON. Lite thiếu horizon land.png và một số audio; có3 đường GLB full được
serve cùng lite asset và ghi rõ substitution. Không chứng nhận full art.

Count path giữ dynamics gốc, dùng6 completed frames và literal caps; chỉ phase
screenshot dừng RAF. Whole-world evaluator nhập nguyên budget.js. Tuy nhiên
OFF chỉ T3/T1 walk/std, nên baseline programsOverBase cho T2/T2M/T0 và bike/high
chưa có; runner giữ FAIL thay vì vay baseline khác profile/pose. Đây là giới
hạn công cụ cần chủ acceptance giải quyết trước lần đo đủ tiếp theo.

## 2. Ngân sách, tĩnh không, glyph và vòng đời

`tools/gfx/street_budget.mjs --profile all --json` chạy **đúng một lần**, exit1,
complete=true, ok=false. Stdout SHA256
`a585a61beac35e89cc3d6db0c4e5ab56a11c1f6f0f04aa1cba6a82019459ab88`;
nguyên JSON ở `acceptance/world-budget.json.gz` và `worldBudget.data` trong
handoff gzip. Đủ19.504ô, 19.348empty, 156active×5=780 cost rows, 0 missing cost.
240golden và correlated world rows của Node ghi N/A có lý do, không phải đạt.

| Profile | Session2 calls max/cap | Whole street max/cap | Submitted max session2/street | Lỗi |
| --- | --- | --- | --- | --- |
| T3 | 25/29 | 31/57 | 4.970/42.840 | 37 batch |
| T2 | 25/24 | 31/48 | 4.580/33.798 | 38 batch +1 session2 |
| T2M | 10/14 | 15/27 | 3.452/16.866 | 0 trong mô hình Node |
| T1 | 47/11 | 51/21 | 1.566/9.216 | 53 batch +50 session2 +34 total |
| T0 | 17/6 | 20/12 | 474/17.070 | 7 batch +38 session2 +10 total |

Tổng268 excess =135 kit batch,89 session2 calls,44 whole-street calls. Ví dụ
ô `-1:-1`, T3 batch.kitCalls23>13. Inventory khớp snapshot XB5b8F nhưng các lỗi
vẫn FAIL tuyệt đối, không được miễn vì kế thừa. Shadow0 ở đây là topology với
shadowPasses0, không phải số đo bóng runtime. Session2 triangles cap là
420k/280k/126k/70k/null; street900k/600k/270k/150k/null; T0 dùng whole-world400k.
Các giới hạn lấy DRESSING_LIMITS thật, không nâng trần hoặc giấu nội dung.

`clearance-summary.json` tính từ toàn780 row đã đo, không chạy lại planner:

| Hạng mục | Min thực / limit (m) | Ô có min |
| --- | --- | --- |
| Đáy mái | 2,6001000148 /2,6 | -2:-3 T3 |
| Dây | 2,6506278496 /2,65 | 3:1 T3 |
| Dây ngang | 5,5656942734 /5,5 | 2:3 T3 |
| Chân cột | +0,0306798904 /0 | 1:4 T3 |

Không có offender trong mô hình này. Model giữ44.056 building RB/core plan,
2.668side,9.111frontage,11.998bay;1.062pole,465lamp,150trafo,1.333span. Events
và park-gates không có được ghi omission; không bịa lịch/vị trí. Model không
có landmark/tree collider runtime và không chứng minh occupancy giữa các cell
độc lập. Handoff giữ nguyên input diagnostics/rejections; legacy coverage,
profile subsets/LOD trong actual world và vòng đời ON còn UNMEASURED.

Glyph dùng factory/canvas/WebGL thật trong chính browser đó, không recording
canvas thay cho raster. 60 yêu cầu =52type ở band +8frame còn lại:50PASS,
9FAIL,1policy-disabled (`sap_cho`, authored no-sign). Fail: band của pho,
quan_an,che,cua_hang,xe_may,spa,tiem_anh,bia_billiard và pho/lightbox; factory
throw `Actual glyph bounds are required`. Diagnostics native có descent âm
hợp lệ với dấu gạch; giữ nguyên lỗi factory, không sửa runtime. Cả9frame được
thử, lightbox bị từ chối nên không tuyên bố9frame raster đạt.

`glyphs/bounds.json.gz`, `signs.json.gz`, crop PNG và summary giữ layout/glyph
bounds thật. Ể/Ộ/Ỗ/Ữ được factory inspect và raster đủ4font style, có crop xem
được. Be Vietnam Pro800 tổng hợp từ700 đóng gói. Atlas trước dispose có4page,
5canvas,67.108.864texture bytes và68.161.536CPU bytes; sau dispose các số này,
fontFaces/pins/records đều0. Đây là vòng đời atlas riêng, không chứng nhận toàn
street context-loss/restore hoặc residency của cả5profile.

Diag nguyên bản đã vào game, exit1 do thiếu `audit/herokit_keep_v1.json` kế thừa.
Nguồn SHA256 `dfe07784e85aee4fdb2e2a23f063eb3989142a5e02692505005fd2dd61ac9674`;
stdout/stderr `acceptance/diag/output.log` được hash và giữ nguyên. Test truyền
exit1 dù status bị đặt PASS vẫn không thể fold thành GO.

## 3. Red/green, selector và hợp đồng

Test mới được viết/commit trước runner (`0a181ab`), chỉ test và fixture nhỏ được
chép vào archive base. `red.tap`, exit1, lỗi đúng thiếu `xb5b_accept.mjs`,
không dùng lỗi dependency/môi trường làm red. Fixture pixel và metadata lấy từ
C1 OFF thực ở `attempt-msaa4`; policy rows là boundary scenarios theo authored
rules, không giả làm visibility thế giới. Test import helper thật, kiểm missing,
camera/projection mismatch, noise khácpose/profile, excess dương, eligible vắng,
diag failure, reasons closed/cap0/T1-decal và không mutate caller.

Named green hiện7/7,0skip/TODO (`green-final.log`, exit0); handoff JSON được parse
và schema kiểm thật, runStreetAcceptance được gọi trên missing-base và trên dữ
liệu capture qua replay. Selector JSON preflight cuối full=false,26tệp (thêm E9/solo_public sau nối KNOWLEDGE); không fallback
full suite. Kết quả: `TEST_SELECT pass=246 fail=1 files=26 ms=385657 skip=14`, exit1.
14skip thuộc test có sẵn, không phải test mới. Lần selector này phát hiện thêm
một dòng E10 cho output path thừa của test XB5b; đã bỏ tham số không sử dụng.
Focused E10 sau sửa và BASE cùng exit1, cùng tên lỗi và cùng11path kế thừa
(`e10-comparison.json`, candidateAddedRows=[]). Không chạy lại selector để tránh
E9 tự mở thêm browser; giữ nguyên số tổng của lần đã chạy, không sửa thành xanh.
Named test cuối7/7 sau sửa; thêm kiểm repeat plan và phone fov nguồn.

Các lệnh cuối đều có timeout theo đề bài; exact command/exit/log trong
`commands.json` và `self_review.md`. REQUIRES/Provides dùng check.mjs không sửa;
source scanner/brand allowlist cũng nguyên byte. Trước nối KNOWLEDGE, brands
exit1 với hai hit của chuỗi thiết bị bắt buộc trong deferredToGateB (runner và
handoff); không che chữ, sửa scanner hoặc bỏ gate thiết bị để làm xanh. Sau nối KNOWLEDGE,
check brands vẫn exit1 do `Unterminated string at 2407967`, y hệt BASE.
`brand-review.json` dùng scanBrandText không đổi xác nhận phần append không hit;
hai hit QA device string vẫn còn. SVG/network/emoji guard áp nguyên regex của
check.mjs: không có tệp js/gfx/street nào thay đổi,0construct mới trong phạm vi này.

## 4. Chủ xử lý và Gate B

- Chủ acceptance XB5b: sửa điều phối, đo lại đủ OFF/ON trong một browser sống,
  giải quyết baseline program còn thiếu, thử resume/failure cleanup và đối chiếu
  chi phí/bóng/visibility/legacy/lifecycle bằng actual world. Lượt này không đủ
  dữ liệu nhận PASS và không suy runtime ON failure từ báo cáo cũ.
- Chủ street renderer/composition và lettering: xử lý268 excess,9 raster rejects;
  giữ caps/nguồn không đổi. Chủ repository audit cung cấp herokit keep hợp lệ.
  Chủ scanner xử lý xung đột QA device string/Markdown bằng quy trình của họ.
- Orchestrator: XB10b phải REQUIRES STREET_PASS_IDS + runStreetAcceptance +
  hp.gfx.street.handoff/1; đợi NOIBO_MERGED XB5b và XB2cH, thêm cả hai dependency.
  XB10b files hoàn toàn không được sửa trong lượt này.

`deferredToGateB` trong handoff giữ đủ8mục: real-GPU frame time/VRAM; colour/night
sign emissive look; GPU tangle_1–3/C2 wire shots; GPU T3+T1 flag-off identity;
combined gfx2=1 qua XB10b+XB2cH;8scene trên4060+890M phone; bench thiết bị di động
được chỉ định với OLED Care off; owner review trong24h sau link. Không mục nào
được gọi box PASS. Street luôn OFF mặc định.

## Kết quả kiểm cuối

| Kiểm | Exit / kết quả | Bằng chứng |
| --- | --- | --- |
| inputs / requires / provides / scope | 0 / 6,9,2,7 checks | `*-final.log`, `contract-commands.json` |
| imported callable + parsed handoff | 0; trả PARTIAL đúng dữ liệu, giữ world JSON nguyên | `provides-behavior.log`, `.json` |
| named test | 0;7pass,0fail,0skip/TODO | `green-final.log` |
| red trên pristine | 1; thiếu tool đúng dự kiến | `red.tap` |
| selector | 1;246pass,1fail,26file,14skip | `selector-final.log` |
| E10 sau sửa vs BASE | cùng exit1/tên lỗi/11input,0dòng mới | `e10-comparison.json` |
| brands | 1; parser nền +2hit QA bắt buộc khi quét riêng | `brands-final.log`, `brand-review.json` |
| whitespace | 0 | `diff-check.log` |
| browser capture / đọc lại CLI | 1 /1 PARTIAL | `acceptance-command.log`, `resumed-final-command.log`, `replay-command.log` |

Self-review cuối ở `/work/evidence/xb5b/self_review.md`. Bằng chứng khoảng30MiB,
scratch archive250MiB cùng tmp dưới10MiB; không quá80MiB evidence/1GiB scratch.
Tất cả browser đã đóng. Không có tuyên bố perf theo CPU hộp. Final acceptance
checker chỉ xác nhận hình thức báo cáo PARTIAL, không biến các gate FAIL thành PASS.

Historical status (superseded by GBG1): STATUS: PARTIAL: thiếu ma trận và vi phạm một-browser do điều phối XB5b; offline budget, raster và diag trượt; ON/identity/Gate B chưa được nghiệm thu.

## XB5bBFU follow-up — fresh capture (2026-11-09)

This follow-up started the final runner from scratch as one detached command. The box stopped it during `final_T3_absent` before the runner could finalize. The checkpoint has 7 started OFF boots: six complete 40-pose boots and 33/40 final poses, for **273/360** saved images. It has no baseline, ON, warm-drive or X8 browser row. The original audit therefore remains FAIL (`launchAttempts=1`, `observedBrowserProcesses=1`, `maxConcurrent=1`, `allBrowsersClosed=false`); an external check later found zero browser parents but does not replace the runner-owned audit.

| Gate | Measured result |
| --- | --- |
| OFF identity | 33/120 triples have all three PNGs; 0 metadata-valid comparisons; 0 PASS. The remaining 87 triples are incomplete. |
| ON / baseline | 0/240 ON windows and 0/240 native-clock baselines. Every missing baseline keeps `programsOverBase` FAIL with reason: no completed baseline for the exact profile/pose/viewport. |
| C4 / drive / X8 | 30 C4 rows are UNMEASURED; 0/5 60-second drives; 0/270 C2/C3/C5/C8 visibility rows. |
| Glyph evidence | 50 PASS, 9 FAIL, 1 policy-disabled. Bounds and crops for `Ể/Ộ/Ỗ/Ữ` exist for modern, friendly, condensed and painted styles. |
| Offline budget | Current invocation exit 0, complete/ok true, 19,504 cells, 780 cost rows, 0 failures/0 excess. The inherited 268 excess remains a renderer/composition owner item. |
| Diag | Exit 1 because `audit/herokit_keep_v1.json` is missing; assertions and output are preserved. |

The raw checkpoint, PNGs, glyph bounds/crops, visibility missing-row inventory and compact schema/1 handoff are under `/work/evidence/xb5bbfu/acceptance/`. The full reviewed handoff is `acceptance/review-handoff.json.gz`; it retains the budget JSON and every missing expected row. The four glyph crop files are `glyphs/marks_modern.png`, `marks_friendly.png`, `marks_condensed.png` and `marks_painted.png`. Visibility evidence records C2/C3/C5/C8 expected categories with `planned/eligible/rendered/closed/policyDisabled` unmeasured and FAIL-closed.

Post-capture checks ran only after `/proc` showed no Chromium parent. The named runner test passed 11/11 with no skip/TODO. The selected suite reported `TEST_SELECT pass=281 fail=1 files=27 ms=437078 skip=14`; the sole failure is inherited E10 and also fails on the base (`tests/npc5/nk1b.test.mjs: host path`). The new regression test is red on the pristine base because `borrowDiagnosticGame` is intentionally absent there. The brands control reports the same `Unterminated string at 2408657` parser error on base and candidate; this is the base-equivalent inherited scanner issue.

Owners: acceptance owner must complete the matrix and close the runner audit; street renderer/composition owns the historical 268 excess; lettering/sign-atlas owns the nine raster rejects; repository audit owns missing herokit evidence; E10/scanner owners own inherited test/parser findings. GPU timing/VRAM, full-art and Gate B remain deferred.

Historical status (superseded by GBG1): STATUS: PARTIAL: capture stopped at 273/360 OFF; ON, baselines, C4, drive and visibility are unmeasured; identity, audit, diag and glyph gates remain incomplete.

Historical status (superseded by GBG3): STATUS: NO-GO: GBG2 native planner still rejects the 300 ms gate; BASE A/A fails and blocks candidate capture; street activation/budget rows remain uncleared; see docs/GBG2_REPORT.md

STATUS: NO-GO: GBG3FU diagnoses kerb/market CPU stall; native ON admission/owner gates and calibration remain failed or incomplete; see docs/GBG3_REPORT.md
