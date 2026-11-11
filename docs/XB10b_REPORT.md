# XB10bI — raw XB7 đã xác minh, dependency gate vẫn chặn (2026-11-11)

**PARTIAL: chưa bắt đầu source registry, regeneration overlay hoặc material binding.**
Raw XB7 mới cấp đã gỡ blocker nguồn actor của lượt trước: check chính chủ đạt,
hai lần sinh actor độc lập bằng byte với nhau và với module upstream. Required
street vẫn PARTIAL sau XB5bSL; kit worker/cache health vẫn FAIL sau XB2cHFU3.
Task yêu cầu `stop if a required subsystem is PARTIAL/placeholder`; dừng phần
implementation tại gate, không hoàn tất công việc của owner khác.

## Base và bằng chứng mới

`XB10_BASE=28798630eba87ac5afd385baac94d4250dd88cc0`, archive-root duy nhất; working tree sạch
lúc bắt đầu. Đọc primer trước mọi thao tác, rồi báo cáo XB10b cũ, CONTEXT,
SOURCE_MAP, DESIGN và các API/report liên quan. Báo cáo cũ được giữ ở
`/work/evidence/xb10b/previous-report.md`, không coi số đo cũ là kết quả mới.
Bằng chứng lượt này nằm dưới `/work/evidence/xb10b/`; raw measurements của
XB5bSL/XB2cHFU3/GBFXa không được cấp trong attach hoặc jobs-out cùng tên.
Bản gzip report upstream và SHA giữ trong `upstream/`
và `dispatch-report-statuses.json`.

| Preflight | Kết quả mới | Evidence |
| --- | --- | --- |
| Raw XB7 owner check | exit 0, `XB7 generated data matches` | xb7-generated-check.log, xb7-check-replay.log |
| MANIFEST / README pins | PASS, đúng cả hai SHA task cấp | xb7-identity.json |
| Raw XB7 / DESIGN aliases | 6/6 manifest files và 5/5 DESIGN aliases byte-identical | xb7-identity.json |
| Hai generation actor độc lập | PASS, cùng byte với upstream look_data.js | actor-a.js, actor-b.js, xb7-identity.json |
| check.mjs inputs / requires | exit 0/0, 32/32 file và 43/43 contracts | inputs.log, requires.log, requires.json |
| Contracts của TASK | 48 REQUIRES + 1 REQUIRES_NOT đạt | task-contracts.json |
| Street registry import thật | IDs 1–8, mọi run là function | dependency-gate.json |
| World/kit hook | Có import và lời gọi prepareKits | dependency-gate.json |
| Required subsystem acceptance | FAIL, dừng trước overlay | dependency-gate.json |

Hai REQUIRES_LOG thuộc precheck host, không kiểm lại trong hộp. Reproducer:

```sh
node tools/gfx/build_actor_look.mjs --in /work/attach/XB7-in --check
node /work/attach/XB10b-in/check.mjs inputs --evidence /work/evidence/xb10b
node /work/attach/XB10b-in/check.mjs requires --evidence /work/evidence/xb10b
node --import ./tests/net/register.mjs /work/evidence/xb10b/preflight.mjs
```

Preflight exit **1** đúng vì acceptance gate FAIL; nguồn, symbol và import đều
đạt. Exact argv/exit nằm ở preflight-exit.json và preflight-commands.json.
Generation actor là kiểm upstream riêng, không thay thế acceptance 1 của overlay.

## Blocker trên dispatch và owner

| Nguồn | Gate còn mở / owner |
| --- | --- |
| docs/XB5bSL_REPORT.md:114 | PARTIAL; cả 5 default async profiles reject trước khi phát plan, slice wires; mandatory timing không hoàn tất. Owner XB5bSLb / street planner. |
| docs/gfx/XB5b_HANDOFF.md:14 | status PARTIAL, chưa có nghiệm thu ON/baseline/drive. Owner XB5b acceptance. |
| docs/XB5b_REPORT.md:280 | NO-GO; báo cáo gốc trỏ GBG3FU, được đọc cùng follow-up XB5bSL mới hơn. |
| docs/XB2cHFU_REPORT.md:14 | A4 worker/cache health FAIL, A5 focused verification FAIL; STATUS cuối NO-GO. Owner kit health / XB2cHFU follow-up. |
| docs/GBFXa_REPORT.md:111 | PARTIAL; zero-late warm-up acceptance chưa đóng. Owner GBFXa và shadow/cache follow-up. |

Đây là trạng thái và kết quả **do owner báo cáo**, không phải chạy lại planner,
cache health hoặc browser trong XB10b. Raw upstream evidence không được cấp;
không khẳng định cùng lỗi đã tái hiện trên toàn bộ checkout hiện tại. Gate B
host chưa đạt không phải lý do duy nhất để dừng: street native admission và
kit A4 vẫn chưa được owner đóng. Không nới 300 ms, sửa planner hoặc nhận sync
oracle của XB5bSL làm admission async PASS. Những report required khác còn
PARTIAL được ghim đầy đủ trong dispatch-report-statuses.json.

## Membership và source inventory

Import parseGfx2 thật, gọi has() cho từng shipped key: `?gfx2=1` đủ **14/14**,
streetEnabled=true, không warning. **XB10_ON=gfx2=1**. `gfx2=1,street` chỉ bật
street/core, warning unknown 1; không dùng chuỗi đó. Sáu trường hợp có trong
flag-membership.json; flags.js giữ nguyên.

source-inventory.json ghi 24 SOURCE_MAP entries (16 text và 8 ảnh tham chiếu),
12 canonical inputs, 7 generator, 8 upstream generated modules và mọi raw
XB7 manifest input. Tất cả hash DESIGN khớp; actor XD6 là cùng bytes với XD6
của LUT/sky/light/weather. Năm DESIGN alias, metadata XB7 và argv/output được
ghi ở docs/gfx/XB10_LOOK.md. Không copy source/ảnh/asset hoặc fixture vào repo
vì gate chưa mở. Khi làm overlay, chỉ cp MANIFEST.json và README.txt XB7 vào
`tests/fixtures/gfx_xb10b/XB7/`; không đưa metadata này vào design_src hoặc
XB10b-in, không viết lại manifest/key order.

## Acceptance 1–6

| Mục | Kết quả lượt này | Evidence / giới hạn |
| --- | --- | --- |
| 1. Registry, red/green, overrides, binding, hai mirror generation | FAIL / NOT RUN sau gate | Actor upstream riêng đạt; không có overlay/test mới hoặc --check overlay |
| 2. Probe parity,counts,combined một invocation | FAIL / NOT RUN | parity-not-run.json: 0/48 view-profile đo, pixels và program SHA sets null |
| 3. Counts 16 cell ×3 profile ×6 row | FAIL / UNMEASURED | counts-not-run.csv/json: 288 rows value=null, limit lấy budgetFor thật, 0 PASS |
| 4. Combined cùng invocation | FAIL / UNMEASURED | acceptance-not-run.json: lỗi, 60s programs, library/patch/EV, solar và correlated split đều null |
| 5. lm_check, waterbfs, whole client base/final, diag | FAIL / NOT RUN | Gate dừng trước acceptance; không xác nhận landmark targets hoặc full-assets |
| 6. Provides, final scope, brand, whitespace, pin, docs | PARTIAL | Chỉ 1/5 Provides; kết quả kiểm handoff cuối ở self_review.md |

Không dùng evaluate với missing metrics để nhận PASS. Journal chương trình
đã có ở warmup.js; vì không có combined invocation, `events('ready')` chưa
đọc và phải giữ null, không phải []. Lượt tiếp phải ghi actual post-ready
create/release events trong chính invocation combined và định danh mọi late
program. Không có integration defect fix, camera change hoặc golden occlusion
check mới. C2/C5 walk và C4 phone vẫn thuộc X0cF-FOLLOWUP/XH0a, C8 seams thuộc XB8.

## Validation và bàn giao

Docs-only regression dùng primer test_select, không coi là whole-client
acceptance base/final. Kết quả thực: `TEST_SELECT pass=254 fail=0 files=20 ms=688897 skip=11` (exit 0, 20/1380 file, full=false).
Không có test lỗi mới/cũ cần replay base; skips được giữ theo tên trong selector log.
Brand scan base/final giống hệt: 883 file, 0 hit, 0 stale allowlist. Native
check.mjs final exit 1 vì spawnSync git ENOBUFS khi đọc KNOWLEDGE lớn; cùng
checker qua adapter ngoài repo chỉ tăng maxBuffer lên 16 MiB đạt exit 0,
scope/append/brand 3 path. Không sửa assertion/scanner. Diff --check và parity
pin diff --quiet đều exit 0. Chi tiết ở self_review.md và validation.json. Không có
red/green implementation test khi implementation bị gate chặn.

Mandatory self-review giữ từng acceptance FAIL/NOT RUN, commands và 288-row
cell/profile/row/value/limit/status table. resources-final.json ghi /work và
cgroup memory; chỉ export JS base tạm để quét brand rồi dọn, không dựng
baseline browser hoặc chạy game/probe/diag. Snapshot sau selector: /work dùng
1.145.561.088 / 2.684.354.560 B; cgroup peak 3.339.636.736 / 6.979.321.856 B.
Evidence lúc snapshot khoảng 693 KB. Repo
chỉ đổi báo cáo này, docs/gfx/XB10_LOOK.md và đúng một append ## XB10b vào
KNOWLEDGE. Tất cả thay đổi được commit, không push.

Host cần owner street đóng async admission và handoff, owner kit đóng A4/A5,
owner warm-up đóng acceptance trước dispatch lại. Raw XB7 đã đủ, không còn
đòi cấp lại nguồn actor. Full-assets/GPU và Gate B vẫn là gate host;
round 1 không có numeric override hoặc look mới.

no GPU timing, colour or Gate B claim

STATUS: PARTIAL
