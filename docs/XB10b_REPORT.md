# XB10bJ — P3 street admission FAIL (2026-11-11 UTC)

**PARTIAL: dừng tại P3 mới, owner XB5b.** Đã áp dụng bảng P1–P6 của
XB10bJ; các STATUS lịch sử được chấp nhận đúng chỉ dẫn, không dùng làm gate.
Lệnh browser P3 đã chạy trên base hiện tại, nhưng pass 3–8 đều bằng 0 ở
snapshot trước cửa sổ drive 60 giây. Không tạo registry/overlay/binding hoặc
sửa subsystem sau khi điều kiện dừng này xảy ra.

`XB10_BASE=24f359661f58b439b5de0490fec3f978458bd0c8`. Working tree sạch lúc bắt đầu; quyết định
bằng nội dung tệp, không suy từ lịch sử. Primer được đọc trước mọi lệnh khác.
Evidence mới: `/work/evidence/xb10b/`; report cũ lưu ở previous-report.md,
look doc cũ ở previous-look.md. Không nhận kết quả cũ thành phép đo mới.
Container cấp 8 CPU qua cpu.max (nproc của máy chủ là 24), memory.max
6.5 GiB, work tmpfs 2560 MiB; resource snapshots ghi số byte thực.

## Gate P1–P6

| Gate | Kết quả mới / quyết định |
| --- | --- |
| P1 | ACCEPTED theo task: XB5bSLFU chứng minh cả năm profile async/sync byte/SHA bằng nhau; T2M max 291.945 ms dưới 300 ms. XB5bSL/handoff PARTIAL là lịch sử được nhận; không chặn vì STATUS. |
| P2 | PASS A6: `node --import ./tests/net/register.mjs --test tests/gfx_xb4a_static.test.mjs`, 3/3, exit 0; a6.log. Drive evidence lịch sử được nhận đúng phạm vi. |
| P3 | FAIL mới trên browser: passCounts 3–8 đều 0 trước drive; planning=true, ready=false, failure=null. Owner XB5b. p3/summary.json và p3-verdict.json. |
| P4 | ACCEPTED: kit NO-GO chứa host/owner checklist; không dùng làm stop. Không chạy hoặc đóng các host gate đó. |
| P5 | Pin cũ 272892/117923 stale; docs/NX123_REPORT.md:94 ghi 273296/118327. Drift +404 T3/+404 T1, owner NX123; không sửa target hoặc landmark. Base/final lm_check chưa chạy vì P3 stop. |
| P6 | Checker maxBuffer mới có hiệu lực; final chạy trực tiếp sau append một heading KNOWLEDGE mới. Kết quả validation ở self_review.md; không dùng adapter. |

## P3 reproducer và bằng chứng

```sh
node tools/qa/gfx/xb10_probe.mjs --mode combined --final . --profiles T1 --flags gfx2=1 --checks tests/fixtures/gbfxa/probe_checks.mjs --out /work/evidence/xb10b/p3
```

Đã chạy đúng invocation với `NODE_OPTIONS=--max-old-space-size=1536` và
watchdog 2700 s; không chạm watchdog. Exit 1 sau khoảng 139 s, một
Chromium 156 SwiftShader, 320×180/DPR1, tier=1/profile=T1, native clock,
traffic giữ bật. GPU string nguyên văn và asset fallback nằm trong summary.
0 pageerror, 0 console error, 0 HTTP lỗi và 0 requestfailed. Browser/server
đã đóng (`closed=true`); không còn tiến trình Chromium do lượt này sở hữu.

Probe đọc `__hp.gfx.street.stats()` tại boot() ngay trước configureSession và
combined(). Snapshot được giữ trong sessions[0].street. `readyAt` của probe
là 18:28:38.170Z, drive bắt đầu 18:28:38.228Z; readyAt đó không phải street
ready. Snapshot street thực tế:

| Pass | Số lượng trước drive | P3 |
| --- | ---: | --- |
| 1 | 3068 | Đã có legacy poles |
| 2 | 17181 | Đã có legacy wires |
| 3 | 0 | FAIL |
| 4 | 0 | FAIL |
| 5 | 0 | FAIL |
| 6 | 0 | FAIL |
| 7 | 0 | FAIL |
| 8 | 0 | FAIL |

`street.frame`: failure=null, planning=true, needsInitialPlan=true,
ready=false, builds=0, replans=2; legacyPlacement pending=true,
queued=10870, replayed=0. Đây là admission chưa hoàn tất trước drive,
**không phải** bằng chứng planner ném slice error hoặc mọi pass chưa được
implement. Registry runtime vẫn có đủ tám callable pass; task-contracts.json
xác nhận. Không suy tiến độ cuối drive từ snapshot đầu drive.

Drive có 37 rendered frames trong 60025 ms. Fixture programsFlat trả PASS:
`events({sinceMs:76600.90000009537})=[]` tại performance.now
138600.90000009537. Nó cũng giữ events('warm-done') với bốn create xảy ra
trước drive, gồm gfx_kit_emit_T1, gfx_kit_card_T1, gfx_kit_l2_T1 và một
program tên rỗng; id/cacheKey SHA đầy đủ trong p3-verdict.json. Không kết
luận chúng là event sau ready hoặc lỗi warm-up từ riêng mốc warm-done.

**events('ready') chưa đo (null).** Fixture được task chỉ định đọc khoảng
62 giây và warm-done; nó không đánh dấu/đọc ready, probe/configureSession
cũng không đánh dấu đó. Không biến [] của khoảng drive thành [] của mốc
ready. Giới hạn fixture/probe chuyển owner XB10a/GBFXa, không sửa công cụ
frozen. Ngoài street FAIL độc lập, combined validator báo thiếu bốn check
singleLibrary, patch, exposure, solar vì fixture GBFXa chỉ trả programsFlat;
đó là lý do combined.pass=false/exit 1 của tool. Không gọi đây là bốn lỗi
runtime vừa tái hiện.

P3 yêu cầu pass 3–8 >0 **trước** cửa sổ 60 giây, nên snapshot đủ chứng minh
không đạt. Dừng regeneration theo đúng P3; không tự chờ sau cửa sổ, chỉnh
planner/readiness, thêm pass log hoặc chạy lại để thay kết quả này.

## Preflight, membership và source inventory

Inputs 32/32 và bundle REQUIRES 43/43 exit 0; task-file REQUIRES 48/48
đạt, đủ tám callable street pass, world có prepareKits. REQUIRES_LOG là
host precheck do task miễn kiểm lại trong hộp. inputs.log, requires.log,
requires.json và task-contracts.json giữ kết quả. Raw XB7 --check exit 0,
in `XB7 generated data matches`; hai metadata SHA khớp task.

Parser thật `parseGfx2('?gfx2=1', {qa:true})` bật đủ 14/14 shipped keys:
core, grade, kits, materials, light, sky, weather, street, veg, water,
surfaces, actors, lod, diet. streetEnabled=true, không warning;
**XB10_ON=gfx2=1**. `gfx2=1,street` chỉ street/core, warning unknown 1;
không dùng fallback. flag-membership.json ghi has() từng key.

source-inventory.json hash lại đủ bảy generator, tám upstream runtime
output, 12 canonical sources và bảy raw XB7 files; attach-sources.json kiểm
SHA của mọi DESIGN JSON/SPEC được đọc trong attach. Không stage DESIGN,
metadata XB7 hoặc numeric value vào repo sau gate fail. docs/gfx/XB10_LOOK.md
có inventory hiện tại, CLI/outputs và host handoff. Pointer allowlist và
registered argv chưa được tạo; không nhận inventory là implementation.

## Acceptance 1–6

| Mục | PASS/FAIL | Lệnh / evidence / giới hạn |
| --- | --- | --- |
| 1 | FAIL — NOT RUN | P3 stop trước red test, source registry, xb10_look --check, hai temp generation, override/rejection và material/uniform tests. Không có test mới hoặc generator identity toàn bộ. |
| 2 | FAIL — NOT RUN | Không gọi acceptance parity,counts,combined; parity-not-run.json giữ 48 comparison null, không re-baseline. |
| 3 | FAIL — UNMEASURED | counts-not-run.csv/json: đủ 288 expected rows, 0 measured, 0 PASS; value/control/split/class=null, limit lấy budgetFor thật. Không tạo allocation catalog giả. |
| 4 | FAIL — NOT RUN | P3 là preflight riêng, không thay SAME invocation của acceptance 2. Ready journal/library/actor patch/exposure/solar chưa được nghiệm thu. |
| 5 | FAIL — NOT RUN | lm_check/waterbfs base-final, whole client base-final, diag không chạy sau P3 stop; không nhận pin mới đã đo. |
| 6 | FAIL — PARTIAL | Provides 1/5, thiếu bốn implementation Provides. Native final/scope/brand/append/pin/whitespace được kiểm cho hồ sơ dừng; chi tiết self_review.md. |

Không có measured budget row để phân loại INHERITED/GFX2. Mọi row vượt
budget sau này phải giữ same-cell same-profile gfx2=0 control và correlated
subsystem split; không cộng p95 rời, không nới budget.js. Các count xuất
hiện trong street snapshot không phải count-window p95 của acceptance 3.

## Validation và bàn giao

Chỉ đổi docs/XB10b_REPORT.md, docs/gfx/XB10_LOOK.md và append **một**
`## XB10b (2026-11-11)` tại EOF KNOWLEDGE.md; giữ nguyên mọi section cũ.
Không có integration defect hunk, generator/output/library binding hay
camera diff. C2/C5 walk và C4 phone giữ owner X0cF-FOLLOWUP/XH0a; C8 seams
thuộc XB8. Budget, flags, parity pins, canonical source và toàn bộ product
code giữ byte base. Product-source diff --quiet được kiểm riêng.

Regression selector sau khi đóng browser đã hoàn tất, exit 0:
`TEST_SELECT pass=254 fail=0 files=20 ms=500774 skip=11`.
20/1389 tệp, full=false, 0 TODO; test-select.log và test-select-plan.json.
Không có failure cần replay trên base; 11 skip giữ nguyên tên/lý do ENV
trong log. A6 riêng đạt 3/3. Đây là regression của ba docs; không thay
whole-client base/final hoặc behavioral red/green của implementation.

Native final đạt `PASS scope/append/brand 3 paths`, 0 brand hit; whitespace,
parity-pin và product-source diff --quiet đều exit 0. KNOWLEDGE giữ nguyên
byte-prefix cũ, append đúng một heading mới. Primer accept_check sau
commit 4abcee4 exit 0 với STATUS PARTIAL; kiểm hành chính này không đóng
acceptance 1–6 hoặc tạo Provides còn thiếu. self_review.md giữ exact
commands, line bounds, resources, 288 null rows và kiểm sau commit cuối.
Không chạy suite toàn client vì P3 stop; nhiệm vụ vẫn yêu cầu so base/final
khi được mở lại.

Owner XB5b cần bảo đảm admission pass 3–8 đã hoàn tất trước drive với đúng
reproducer/base trên. Owner XB10a/GBFXa cần thống nhất fixture/checker và
mốc journal ready trước dispatch lại. Kit host checklist P4 và drift P5
không phải blocker mới. Sau khi P3 được chứng minh đạt, dispatch lại toàn
spec, giữ round 1 overrides=[] và kiểm byte upstream qua mirror; metadata
XB7 phải cp byte-identical theo layout task, không viết lại manifest.

no GPU timing, colour or Gate B claim

GATEB_ENTRY: NO-GO: P3 street admission failed; acceptance 1,2,4,5,6 incomplete and 0/288 count rows measured
STATUS: PARTIAL
