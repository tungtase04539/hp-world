# XB10bF — dependency gate, dispatch 10/11/2026

**PARTIAL: overlay chưa được bắt đầu.** Hai blocker triển khai ban đầu đã hết:
street có tám callable pass và world gọi prepareKits. Gate nghiệm thu vẫn chưa
đạt trên dispatch hiện tại: XB5b_HANDOFF giữ PARTIAL, XB5b/GBG3FU và XB2cHFU
giữ NO-GO. Task yêu cầu `stop if a required subsystem is PARTIAL/placeholder`;
không sửa planner hoặc hoàn tất verification thay owner.

## Base và preflight

`XB10_BASE=7908444773bde38c2eb4d6dfad2b5a4eca453611`, root snapshot được cấp,
working tree sạch lúc bắt đầu. Đã đọc primer trước, báo cáo lần trước, CONTEXT,
SOURCE_MAP và phần nguồn/API graphics liên quan. Báo cáo cũ được giữ nguyên ở
`/work/evidence/xb10b/previous-report.md`; không dùng SHA base cũ làm base lượt này.
Không suy ancestry noibo từ archive root. Có lite assets và server/node_modules;
không cài phụ thuộc, gọi tác tử con hoặc push.

| Kiểm | Kết quả | Evidence dưới /work/evidence/xb10b/ |
| --- | --- | --- |
| check.mjs inputs | PASS, exit 0, 32/32 file | inputs.log |
| check.mjs requires của bundle | PASS, exit 0, 43/43 | requires.log, requires.json |
| Contracts tệp của TASK | PASS, 48 REQUIRES + 1 REQUIRES_NOT | task-contracts.json |
| Street registry import thật | PASS, IDs 1–8, mọi run là function | preflight.log, dependency-gate.json |
| World/kit consumer | PASS, import dòng 87, await dưới _KITS dòng 17806 | dependency-gate.json |
| Required subsystem acceptance | FAIL; dừng trước registry/regeneration | dependency-gate.json, dispatch-report-statuses.json |

Hai REQUIRES_LOG là host precheck; không kiểm lại trong hộp. Reproducer:

```sh
node /work/attach/XB10b-in/check.mjs inputs --evidence /work/evidence/xb10b
node /work/attach/XB10b-in/check.mjs requires --evidence /work/evidence/xb10b
node --import ./tests/net/register.mjs /work/evidence/xb10b/preflight.mjs
node /work/evidence/xb10b/upstream-review.mjs
```

Preflight exit 1 vì dependency acceptance FAIL; không phải thiếu symbol.
upstream-review exit 0 chỉ đọc/chấm lại dữ liệu đã cấp, không chạy browser hay
chứng nhận acceptance. Script, SHA nguồn và bản gzip report gốc được giữ ngoài repo.

## Blocker hiện tại và owner

| Nguồn trên XB10_BASE | Kết quả / owner cần đóng |
| --- | --- |
| docs/gfx/XB5b_HANDOFF.md | status PARTIAL; checkpoint 273/360 OFF, thiếu ON/baseline/drive; owner XB5b acceptance |
| docs/XB5b_REPORT.md:280 | NO-GO, dẫn GBG3FU: native ON admission, owner gates và calibration chưa đạt |
| docs/GBG3_REPORT.md:139–154, :202 | Planner CPU hotspot đã định danh; async admission vẫn reject, ready=false, needsInitialPlan=true, builds=0, pass 3–8 count 0; owner street planner/composition |
| docs/XB2cHFU_REPORT.md:11, :105 | Hardening chờ serial verification; T3/OFF/selector còn pending, NO-GO; owner XB2cH/XB2cHFUFU |
| tools/gfx/build_actor_look.mjs:8–11 | Cần toàn bộ raw MANIFEST layout XB7, gồm README.txt chưa được cấp; owner XB7/host input provider |

GBG3FU mới hơn báo cáo XB10b trước; kết luận vẫn không mở gate. Owner ghi lỗi
software async `Street planning slice 972.00ms exceeds 300ms`, game-page giữ
735.60/966.50ms và chỉ seed pole/wire còn tồn tại. Đây là trích dẫn chẩn đoán
upstream, **không phải số đo của lượt XB10b này**. Smoke vào game không chứng
minh dressing đã ready. Không sửa subsystem algorithms hoặc nới 300ms/budget.

Raw GBG3/GBG3FU không có trong checkout/bundle; chỉ xác minh bytes/report SHA.
Raw GBG1/GBG2 có trong Git, đã giữ gzip cùng provenance và đọc lại riêng:

| Raw lịch sử | Kết quả được đọc lại |
| --- | --- |
| GBG1 matrix | 240 hàng, 0 PASS; mỗi profile T3/T2/T2M/T1/T0 có 48 FAIL |
| GBG2 planner T3 uncapped / vsync | ready=false, builds=0, pass 3–8=0; max slice 95172.00 / 91107.80ms |
| GBG2 planner T1 uncapped / vsync | ready=false, builds=0, pass 3–8=0; max slice 90246.00 / 89904.50ms |
| GBG1 capture-source identity hiện tại | 7/10 pin LF-normalized khớp; QA acceptance/comparator và world đã đổi |

place.js vẫn khớp original pin của GBG2; QA acceptance đã đổi. Không coi raw
lịch sử là phép chạy trên toàn bộ source hiện tại hoặc nhận count fallback
làm kết quả pass 3–8. upstream-review.json ghi từng pin khớp/khác và giới hạn.
Các report required khác cũng còn PARTIAL: XB4H, XB6FFU, XB7FUFU, XB9 và XB10a
follow-up. dispatch-report-statuses.json ghim 17 report và STATUS cuối trực tiếp;
không tự đóng gate thuộc các owner này.

## Membership và source inventory

Import thật parseGfx2('?gfx2=1', {qa:true}) và has() có đủ 14/14 key: core,
grade, kits, materials, light, sky, weather, street, veg, water, surfaces,
actors, lod, diet. streetEnabled=true, không warning. **XB10_ON=gfx2=1**.
gfx2=1,street chỉ bật street/core và warning unknown 1; không dùng chuỗi đó.
Sáu trường hợp parser nằm trong flag-membership.json; flags.js không đổi.

source-inventory.json ghi 24 SOURCE_MAP entries (16 text/DESIGN và 8 ảnh tham
chiếu), 12 canonical inputs, 7 generator và 8 generated module. Mọi attachment
hash khớp SOURCE_MAP. Không copy ảnh hoặc DESIGN bytes vào repo; inventory
chưa chứng minh generator identity. CLI/output và source SHA đọc trên base ở
docs/gfx/XB10_LOOK.md; pointer lists/argv registry chưa được triển khai.

Actor output vẫn ghim README.txt SHA-256
`6dd040081c7ef2dd886d92ee0ccc40af113aa66321f1d1fff53c2fedb7f0637e`.
Bundle không có bytes này hoặc MANIFEST layout XB7. Năm DESIGN alias còn lại
đều khớp hash. README của primer có hash khác; không dùng thay README XB7,
không tự tạo MANIFEST khác để xóa provenance và giả byte identity.

## Acceptance 1–6

| Mục | Kết quả lượt này | Evidence / giới hạn |
| --- | --- | --- |
| 1. Overlay, red/green, generation, override, binding | FAIL / NOT RUN sau gate | Không có implementation/test mới, hai generation hoặc generated --check |
| 2. Probe parity,counts,combined đúng một invocation | FAIL / NOT RUN | 0/48 view-profile parity; pixels/program-source sets chưa đo |
| 3. Counts 16 cell ×3 profile ×6 row | FAIL / UNMEASURED | counts-not-run.csv/json có đủ 288 hàng value=null, limit từ budgetFor, 0 PASS |
| 4. Combined cùng invocation | FAIL / UNMEASURED | Errors, 60s programs, one library, actor patch, exposure, solar elevations đều null |
| 5. lm_check, waterbfs, whole client base/final, diag | FAIL / NOT RUN | Dependency gate dừng trước acceptance; không xác nhận target landmark hay host full-assets |
| 6. Provides, scope, brand, whitespace, parity pin, docs | FAIL / PARTIAL | Provides 1/5; các kiểm tài liệu/phạm vi có log riêng |

acceptance-not-run.json giữ trạng thái thiếu tường minh; không dùng evaluate
với missing metrics để nhận PASS. Whole client suite theo task chỉ tới ở bước
5 đã bị chặn; selector riêng cho ba tệp tài liệu được chạy để kiểm hồi quy.
Không có red/green code hoặc integration defect/camera fix để tuyên bố.

## Validation và bàn giao

| Kiểm của lượt hiện tại | Kết quả | Evidence |
| --- | --- | --- |
| Selector, 17/1279 file, full=false | exit 1; TEST_SELECT pass=226 fail=14 files=17 ms=429485 skip=11 | test-select-final.log, selector-plan.json, test-select-result.json |
| Ba tệp đỏ, base rồi final cùng lệnh | exit 1/1; mỗi bên 37 pass, 14 fail, 0 skip/TODO; cùng 14 tên lỗi và diagnostic chính xuất hiện 20 lần | inherited-{base,final}.tap, inherited-comparison.json, inherited-commands.json |
| Runtime brand scan base/final | exit 0/0, cùng 865 file, 0 hit/0 stale, output giống nhau | brand-base.json, brand-final.json |
| Changed-file scope/brand | PASS, ba path đúng allowlist, 0 hit; KNOWLEDGE append-only đúng một mục | scope_brand.json, final-scope-buffered.log |
| Native check.mjs final | exit 1, spawnSync git ENOBUFS | final-scope.log |
| Nguyên checker, external buffer 16 MiB | exit 0; không đổi assertion/scanner/allowlist | check-buffer.mjs, final-scope-buffered.log |
| git diff --check / parity pin diff --quiet | exit 0/0 | diff-check.log, parity-pin.log |

Ba file lỗi là tests/v2/g3a_isolation.test.mjs, g3c_isolation.test.mjs và
nx21_port_isolation.test.mjs; diagnostic chính giữ nguyên
`NX21_CRANE_LAYOUT: 390x844 host rectangles predictor clipped outside stage`.
Parser đối chứng bỏ YAML diagnostic chứa TAP của subprocess trước khi so tên,
giữ cả tên lồng nhau; không chỉ so tổng lỗi. Test/helper bytes khớp SHA trên
hai cây. Đây là lỗi kế thừa trên XB10_BASE, không phải chứng minh whole-client
suite hoặc lịch sử trước dispatch. 11 skip giữ theo tên: một R0 input, bốn
storage-object/asset/audio và sáu môi trường Mac; không tính PASS.

Native checker vượt buffer mặc định khi đọc KNOWLEDGE gốc; adapter ngoài repo
chỉ tăng execFileSync maxBuffer lên 16 MiB. Generated --check được thử và exit
1 MODULE_NOT_FOUND vì overlay chưa tồn tại (generated-check.log); không nhận
8/8 output giữ nguyên byte làm independent generator identity. Không có
browser game/probe/diag của XB10b. E9 trong selector dùng browser kiểm font;
sau tests và cleanup không còn Chromium. Không có phép đo GPU hoặc FPS.

Tài nguyên và trạng thái kết thúc ở resources-final.json, scratch-cleanup.json,
finalization.json và self_review.md trong `/work/evidence/xb10b/`. Snapshot có
baseline dùng /work 1.457.606.656 / 2.684.354.560 B; cgroup peak
3.644.268.544 B, trần 6.979.321.856 B. Archive baseline có Git index riêng chỉ
để đối chứng, dùng lại server deps qua link ngoài patch, đã dọn sau kiểm tra.
Evidence nguyên bản không được giải nén từ evidence.tar.gz. Kết quả lượt trước
không được nhận làm phép đo mới.

Phạm vi đúng ba tệp tài liệu: báo cáo này, docs/gfx/XB10_LOOK.md và một mục EOF
KNOWLEDGE. Không có thay đổi runtime/generator/output hoặc golden camera/pins.
C2/C5 walk và C4 phone vẫn thuộc X0cF-FOLLOWUP/XH0a, C8 seams thuộc XB8.

Host cần owner street đóng native planner/activation và handoff acceptance,
owner kit kết thúc verification, XB7 cấp đủ raw source bytes; sau đó dispatch
lại trên base mới. Registry + regeneration + one material-library binding vẫn
là phần việc chưa thực hiện. Full-assets/GPU và Gate B còn thuộc host; round 1
không có Gate B notes hoặc numeric look mới. **no GPU timing, colour or Gate B claim**.

STATUS: PARTIAL
