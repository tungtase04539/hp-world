# XB10bF — dependency gate trên dispatch 10/11/2026

**PARTIAL: chưa được bắt đầu overlay.** Street đã có tám callable pass và world
đã gọi prepareKits, nhưng nghiệm thu của subsystem bắt buộc vẫn chưa đạt.
Handoff XB5b giữ PARTIAL; báo cáo mới hơn GBG1/GBG1FU giữ NO-GO với street
0/240 ô đạt và lỗi kích hoạt planner. XB2cHFU vẫn NO-GO, ghi các bước xác minh
đang dở. Áp dụng đúng stop rule của TASK: `stop if a required subsystem is
PARTIAL/placeholder`. Đây là dependency gate, không phải yêu cầu duyệt lại.

## Base và preflight

`XB10_BASE=791735d5b4c9f6465ee2b5f8e9c826b2b03c98bb`, root snapshot được cấp,
working tree sạch lúc bắt đầu. Đã đọc primer trước, CONTEXT, SOURCE_MAP, DESIGN
và API/docs graphics liên quan. Báo cáo dispatch trước được giữ nguyên tại
`/work/evidence/xb10b/previous-report.md`. Không suy ancestry noibo từ root.
Có lite assets và server/node_modules; không có root node_modules. Không cài
phụ thuộc, dùng tác tử con hoặc push.

| Kiểm | Kết quả | Evidence trong /work/evidence/xb10b/ |
| --- | --- | --- |
| check.mjs inputs | PASS, exit 0, 32/32 file | inputs.log |
| check.mjs requires của bundle | PASS, exit 0, 43/43 | requires.log, requires.json |
| Contract tệp trong TASK mới | PASS, 48 REQUIRES + 1 REQUIRES_NOT | task-contracts.json |
| Registry street import thật | PASS, IDs 1–8, mọi run là function | preflight.log, dependency-gate.json |
| World/kit consumer | PASS, import dòng 85, await prepareKits dòng 18138 dưới _KITS | dependency-gate.json |
| Dependency acceptance | FAIL; dừng trước source registry | dependency-gate.json, upstream-review.json |

Hai REQUIRES_LOG là host precheck, không kiểm lại trong hộp. Reproducer hiện tại:

```sh
node /work/attach/XB10b-in/check.mjs inputs --evidence /work/evidence/xb10b
node /work/attach/XB10b-in/check.mjs requires --evidence /work/evidence/xb10b
node --import ./tests/net/register.mjs /work/evidence/xb10b/preflight.mjs
node /work/evidence/xb10b/upstream-review.mjs
```

Preflight exit 1 có chủ đích vì dependency gate FAIL; 49 contract tệp đều đạt.
Review dữ liệu upstream exit 0 chỉ xác nhận nguồn/chấm lại số đã lưu, không mở
browser hoặc nhận acceptance đạt.

## Blocker hiện tại và owner

| Nguồn hiện có | Kết quả / phần cần owner đóng |
| --- | --- |
| docs/gfx/XB5b_HANDOFF.md | status PARTIAL: checkpoint 273/360 OFF, chưa có ON/baseline/drive; handoff chưa được nghiệm thu |
| docs/XB5b_REPORT.md, STATUS cuối | NO-GO; dẫn GBG1 cho activation/planning và budget rows trượt |
| docs/GBG1_REPORT.md, GBG1FU | NO-GO; giữ lỗi kích hoạt, strict OFF, PID audit và các kiểm còn mở; owner street renderer/composition và acceptance |
| docs/XB2cHFU_REPORT.md:11, :105 | hardening chờ serial verification; T3/OFF/selector vẫn pending, STATUS NO-GO; owner XB2cH/XB2cHFU/XB2cHFUFU |

Các báo cáo dependency khác cũng chưa cho phép coi toàn bộ stack đã được nghiệm
thu: STATUS cuối XB4H_REPORT.md và XB9_REPORT.md vẫn PARTIAL; XB6FFU_REPORT.md
ghi PARTIAL / NO-GO phát hành. dispatch-report-statuses.json giữ status và SHA
trực tiếp từ 11 blob report trên XB10_BASE. Không đóng các gate này thay owner;
mọi dependency vẫn phải được kiểm lại khi dispatch kế tiếp.

Dữ liệu host GBG1 **đã có trong Git dispatch**, được đọc lại trực tiếp; không
phải phép đo của XB10bF. Cả 10 source pin trong capture-sources.json khớp
SHA-256 chuẩn hóa LF của checkout hiện tại. Mỗi profile có 48 hàng, 60 completed
frames/hàng, nhưng street_ready=false và status FAIL ở tất cả 240 hàng.
Counts khi fallback không chứng minh pass 3–8 đã chạy.

| Profile | Ô / ready / PASS / FAIL | Lỗi planner nguyên văn trong CSV upstream |
| --- | --- | --- |
| T3 | 48 / 0 / 0 / 48 | Street planning slice 67207.20ms exceeds 300ms |
| T2 | 48 / 0 / 0 / 48 | Street planning slice 66108.40ms exceeds 300ms |
| T2M | 48 / 0 / 0 / 48 | 23 hàng: 67292.20ms; 25 hàng: 68984.50ms, cùng lỗi exceeds 300ms |
| T1 | 48 / 0 / 0 / 48 | Street planning slice 65912.70ms exceeds 300ms |
| T0 | 48 / 0 / 0 / 48 | Street planning slice 65142.20ms exceeds 300ms |

T2M có hai giá trị lỗi trong CSV, không chỉ một giá trị trong bảng prose của
owner. Giữ cả hai tại upstream-gbg1-activation-errors.json. Không gán lỗi host
cho một pass cụ thể: GBG1FU nói chưa có trace step host. Không chạy lại hoặc sửa
planner để vượt gate. Handoff BFU hiện ghi offline budget exit 0, 0 excess;
268 excess của lượt cũ là lịch sử, không dùng làm số hiện tại.

CSV cell/budget, matrix JSON và capture pins upstream được giữ dạng gzip cùng
hash/provenance trong evidence. Raw của các lượt box XB5bBFU/XB2cHFUFU trước
không được cấp trong hộp này; chỉ xác nhận status/report bytes của chúng.

## Membership và source inventory

Import thật parseGfx2 với QA cho literal gfx2=1 có đủ 14/14 key: core, grade,
kits, materials, light, sky, weather, street, veg, water, surfaces, actors, lod,
diet; mọi has(key) true, không warning, streetEnabled=true.
**XB10_ON=gfx2=1**. Chuỗi gfx2=1,street chỉ trả street/core và warning unknown 1;
không dùng nó. flag-membership.json giữ sáu trường hợp import thực.

source-inventory.json ghim SHA của 16 text/DESIGN inputs, 12 canonical inputs,
bảy generator và tám generated module. DESIGN hashes khớp SOURCE_MAP; không
copy vào repo. Inventory chỉ phục vụ bàn giao, chưa chứng minh generator identity.
API và các output/CLI đã đọc ở docs/gfx/XB10_LOOK.md; chưa tạo pointer allowlist,
mirror, source option, runtime binding hoặc look values.

Actor có thêm thiếu đầu vào cần host/XB7 giải quyết trước lượt tiếp:
generator kiểm mọi file của MANIFEST trong layout XB7, và output hiện tại ghim
README.txt SHA-256 `6dd040081c7ef2dd886d92ee0ccc40af113aa66321f1d1fff53c2fedb7f0637e`.
Bundle được cấp không có byte này hoặc manifest layout XB7. Năm DESIGN source
khác trong actor provenance đều có hash khớp. Không dựng lại README từ hash,
không dùng MANIFEST của XB10 làm MANIFEST của XB7 hoặc xóa provenance để tạo
byte identity giả. actorInputCoverage trong inventory giữ từng alias/hash.

## Acceptance 1–6

| Mục | Kết quả của lượt này | Evidence / giới hạn |
| --- | --- | --- |
| 1. Overlay, red/green, generation, override, binding | FAIL / NOT RUN sau gate | Không có implementation/test mới hoặc generated --check; chưa có hai generation |
| 2. Một probe parity,counts,combined | FAIL / NOT RUN | 0/48 view-profile parity; pixels và program-source sets chưa đo |
| 3. Counts 16 cell ×3 profile ×6 row | FAIL / UNMEASURED | counts-not-run.csv/json: đủ 288 hàng value=null, limit thật từ budgetFor, không hàng PASS |
| 4. Combined cùng invocation | FAIL / UNMEASURED | Errors, 60s drive/programs, one library, actor patch, exposure và hai solar elevations đều null |
| 5. lm_check, waterbfs, whole client base/final, diag | FAIL / NOT RUN | Dừng trước acceptance; không xác nhận target landmark, inherited suite failures hoặc host full-assets |
| 6. Provides, scope, brand, whitespace, parity pin, docs | FAIL / PARTIAL | Provides 1/5; kiểm tài liệu ghi riêng bên dưới |

acceptance-not-run.json giữ trạng thái tường minh; không gọi evaluate với số
thiếu rồi coi pass tổng là đạt. Task yêu cầu whole client suite được ưu tiên hơn
quy tắc selector của primer ở acceptance 5, nhưng dependency gate dừng trước
bước đó. Selector bên dưới chỉ là hồi quy cho ba tệp tài liệu thực sự thay đổi.
Không thêm tests cho thay đổi tài liệu; không có red/green code để tuyên bố.

## Validation, tài nguyên và bàn giao

Kết quả lệnh cuối, selector, scope/brand và resource snapshot được ghi ở
`/work/evidence/xb10b/self_review.md`, command-results.json và các log cùng tên.

| Kiểm | Exit / kết quả | Evidence |
| --- | --- | --- |
| Selector cho ba tệp thay đổi | 1; TEST_SELECT pass=160 fail=14 files=14 ms=392042 skip=5 | test-select-final.log, selector-plan.json |
| Ba tệp selector lỗi, base rồi final tuần tự | 1 / 1; mỗi bên 37 pass, 14 fail, 0 skip/TODO; cùng tên lỗi và diagnostic chính | inherited-{base,final}.tap, inherited-comparison.json, inherited-commands.json |
| Runtime brand scan base/final | 0 / 0; cùng 852 tệp, 0 hit, 0 stale | brand-base.json, brand-final.json |
| Changed-file scan | 0; cả ba tệp 0 hit, KNOWLEDGE chỉ quét phần nối | changed-brand.json, scope_brand.json |
| Native check.mjs final | 1; spawnSync git ENOBUFS | final-scope.log |
| Cùng checker với maxBuffer 16 MiB | 0; scope/append/brand cho 3 path | final-scope-buffered.log, check-buffer.mjs |
| git diff --check / parity pin diff --quiet | 0 / 0 | diff-check.log, parity-pin.log |

Ba file đỏ là tests/v2/g3a_isolation.test.mjs, g3c_isolation.test.mjs và
nx21_port_isolation.test.mjs. Gốc lỗi probe giữ nguyên:
`NX21_CRANE_LAYOUT: 390x844 host rectangles predictor clipped outside stage`;
các positive controls và proof-matrix theo đó trượt. Đã chạy đúng cùng lệnh,
cùng deps trên detached worktree của XB10_BASE và final, so danh sách tên lỗi
(gồm nesting), summary và số lần diagnostic chính. Không sửa test/owner. Đây
chỉ là đối chứng lỗi selector, không phải whole client suite của acceptance 5.
Năm skip của selector giữ riêng, không tính PASS.

Native checker đọc blob KNOWLEDGE gốc 2.821.557 byte vượt buffer mặc định;
adapter ngoài repo chỉ tăng maxBuffer, không đổi assertion/scanner/allowlist.
E9 real-font trong selector dùng một Chromium rồi đóng; không chạy đồng thời
browser khác. Sau selector không còn process Chromium. Không có game/probe/diag
hoặc hình graphics mới từ việc này.

Snapshot sau đối chứng và cleanup: cgroup peak 3.692.994.560 B, trần
6.979.321.856 B; /work dùng 1.071.923.200 / 2.684.354.560 B, evidence 611.534 B
lúc chụp. Snapshot khi còn cả archive base và test worktree dùng 1.643.237.376 B.
resources-final.json và scratch-cleanup.json giữ bằng chứng; không dùng tài
nguyên CPU hộp làm kết luận GPU.

Phạm vi chỉ ba tệp: báo cáo này, docs/gfx/XB10_LOOK.md và một mục EOF
`## XB10b (2026-11-10)` trong KNOWLEDGE. Không có hunk runtime/generator/generated
output, defect fix hoặc camera diff. C2/C5 walk, C4 phone và C8 seam giữ owner
đã giao trong task. Không có ảnh game mới, probe, diag hoặc GPU process của lượt
XB10b này; browser mà selector có thể dùng được ghi riêng trong self-review.

Chờ owner street đóng activation/planner và handoff acceptance; owner kit đóng
các verification pending; host/XB7 cấp đủ raw actor sources. Sau đó dispatch
lại và bắt đầu registry/regeneration/one binding với overrides=[] trên base mới.
Full-assets/GPU và review Gate B vẫn thuộc host; không có Gate B notes cho round 1.
**no GPU timing, colour or Gate B claim**.

STATUS: PARTIAL
