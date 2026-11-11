# XB10bIFU — gate kiểm lại vẫn chặn (2026-11-11)

**PARTIAL: required owners chưa đóng nghiệm thu; dừng trước implementation.**
Đã đọc primer trước, rồi kiểm đúng bốn tệp trên checkout hiện tại theo lệnh
XB10bIFU. XB5bSL và GBFXa vẫn PARTIAL; XB2cHFU vẫn NO-GO; JSON street
handoff vẫn PARTIAL. Áp dụng stop rule của task, không hoàn tất phần việc
của các owner khác. Chưa tạo look.json, xb10_look.mjs, look.js,
look_data.js, material binding hoặc test implementation.

## Base và bằng chứng

`XB10_BASE=7f39fe0ba5dce4dc8d6bc33465608e84f5e9978c`; working tree sạch lúc bắt
đầu. Gate quyết định bằng **nội dung tệp**, không dùng lịch sử Git. Bằng chứng
lượt IFU ở `/work/evidence/xb10b/`: dependency-gate.json ghi dòng cuối, số dòng,
SHA-256 và owner; upstream/ giữ gzip của cả bốn báo cáo. previous-report.md,
previous-look.md và previous-knowledge-section.md giữ bản XB10bI trước sửa.
Kết quả cũ không được nhận thành phép đo mới.

## Blocker, owner và reproducer

| Tệp trên base hiện tại | Trạng thái cuối và owner |
| --- | --- |
| docs/XB5bSL_REPORT.md:114 | PARTIAL: default async admission reject cả 5 profile; mandatory timing timeout; immutable context source pin mới trượt. Owner XB5bSLb / street planner và owner pin. |
| docs/GBFXa_REPORT.md:111 | PARTIAL: A2 thiếu settle/mẫu; T3 depth churn thuộc shadow/cache; A4 flag-off SHA khác; A6 import-inert mới trượt. Owner GBFXa và shadow/cache. |
| docs/XB2cHFU_REPORT.md:579 | NO-GO: renderer DPR, settings/pair, LOD0 coverage và T3 21:00 appearance/owner-PNG ceiling chưa đóng. Owner XB2cHFU3cFU, renderer và appearance. |
| docs/gfx/XB5b_HANDOFF.md:12 | Không có dòng STATUS: riêng; JSON hp.gfx.street.handoff/1 có status PARTIAL, zero ON/baseline/drive. Owner XB5b acceptance. |

Các dòng trên đọc lại bằng `rg -n '^STATUS:' <tệp>` và lấy match cuối.
Riêng handoff, đọc JSON fenced ở dòng 9–12; không diễn giải thiếu STATUS:
thành GO. dependency-gate.json giữ cả finalStatusLine=null và handoffStatus.

**Đính chính trạng thái kit so với XB10bI:** follow-up ở cuối report đã phân
loại health là BASE-OWNED/intermittent (noibo FAIL, branch PASS), không còn
được mô tả là một FAIL mới của candidate. Selector owner mới nhất là
473 pass / 3 base-owned fail / 20 skip. STATUS vẫn NO-GO vì các gate owner
nêu trên; street admission và warm-up cũng độc lập chặn dispatch.

Reproducer bàn giao cho owner, **không chạy lại trong IFU**:

```sh
# Street: default async 300 ms, timing và source pin
node tools/gfx/street_oracle.mjs --mode async --profile T3,T2,T2M,T1,T0 --out /work/evidence/xb10b/owner-repro/street
timeout 1200s node --max-old-space-size=3072 tools/gfx/street_timing.mjs /work/evidence/xb10b/owner-repro/timing.json
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5b8_contract.test.mjs
# Warm-up: owner report nêu late create/release và import-inert
timeout 1800s node tools/qa/gfx/gbfxa_late.mjs --tree . --profiles T3 --scenarios drive,weather --out /work/evidence/xb10b/owner-repro/gbfxa
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb4a_static.test.mjs
# Kit: đọc STATUS và follow-up hiện tại; validator unit xanh không đóng host gates
rg -n '^STATUS:' docs/XB2cHFU_REPORT.md
node --test tests/gfx_xb2chfu_gateb.test.mjs
# Handoff: cần pristine base đã stage và owner acceptance run
node tools/qa/gfx/xb5b_accept.mjs --base /work/xb10-base --out /work/evidence/xb10b/owner-repro/street-acceptance
```

Tạo thư mục owner-repro trước khi chạy các lệnh xuất tệp. Owner raw logs/PNGs
không được cấp trong lượt này; các lỗi được trích báo cáo có hash, không
khẳng định vừa tái hiện các phép đo browser/planner trên checkout hiện tại.
Không thay budget, parity pins, flags, cache hoặc planner để mở gate.

## Kiểm offline mới

| Lệnh / kiểm tra | Kết quả IFU | Evidence |
| --- | --- | --- |
| node /work/attach/XB10b-in/check.mjs inputs | exit 0, 32/32 tệp | inputs.log |
| node /work/attach/XB10b-in/check.mjs requires | exit 0, 43/43 bundle contracts | requires.log, requires.json |
| node tools/gfx/build_actor_look.mjs --in /work/attach/XB7-in --check | exit 0, XB7 generated data matches | xb7-generated-check.log |
| XB7 MANIFEST / README | Đúng cả hai SHA task cấp | xb7-identity.json |
| Import parser thật, has() từng shipped key | gfx2=1 đủ 14/14, streetEnabled=true; XB10_ON=gfx2=1 | flag-membership.json |
| gfx2=1,street | Chỉ street/core và warning unknown 1; không dùng | flag-membership.json |
| node /work/attach/XB10b-in/check.mjs provides | exit 1, 1/5; bốn implementation Provides chưa có | provides.log, provides.json |

Hai lần actor generation byte-identical của XB10bI là kết quả lịch sử trong
previous-report.md. IFU chỉ chạy owner --check, không stage source/fixture hoặc
chạy hai mirror generations. Metadata XB7 vẫn phải cp byte-identical vào
tests/fixtures/gfx_xb10b/XB7/ khi gate mở; không đưa vào design_src/XB7 hoặc
XB10b-in, không viết lại manifest/key order.

## Acceptance 1–6

| Mục | Kết quả IFU | Evidence / giới hạn |
| --- | --- | --- |
| 1. Registry, red/green, override, binding, hai mirror generations | FAIL / NOT RUN | Dependency gate; chưa có implementation/test mới hoặc overlay --check. |
| 2. Một invocation parity,counts,combined | FAIL / NOT RUN | parity-not-run.json: mọi pixel/program SHA comparison null, không re-baseline. |
| 3. Counts 16 cell ×3 profile ×6 row | FAIL / UNMEASURED | counts-not-run.csv/json: 288 rows value=null, limit từ budgetFor thật, 0 PASS. |
| 4. Combined cùng invocation | FAIL / UNMEASURED | acceptance-not-run.json: journal events('ready'), programs/library/patch/EV/solar/splits đều null. |
| 5. lm_check, waterbfs, whole client base/final, diag | FAIL / NOT RUN | Dừng tại dependency gate; không chạy browser hoặc nhận landmark targets/full-assets đạt. |
| 6. Provides, final checker, scope, brand, whitespace, pin, docs | FAIL / PARTIAL | Provides thiếu; native final lỗi ENOBUFS. Các kiểm docs riêng ghi trong self_review.md. |

Không dùng evaluate với missing metrics để nhận PASS. Không có invocation
combined, nên journal events=null, không phải []. Lượt tiếp phải đọc actual
post-ready create/release events trong chính combined invocation và định danh
late programs. Không có defect/camera change; C2/C5 walk, C4 phone và C8 seams
giữ owner X0cF-FOLLOWUP/XH0a và XB8.

## Validation và bàn giao

Native `node /work/attach/XB10b-in/check.mjs final --base "$XB10_BASE"`
đã tái hiện exit 1: `spawnSync git ENOBUFS` khi đọc KNOWLEDGE lớn; log
final-pre-edit.log chứng minh có sẵn trước sửa. Không sửa checker hoặc dùng
adapter để nhận PASS. Checker còn yêu cầu một heading KNOWLEDGE mới, trong
khi IFU yêu cầu append vào mục 11/11 hiện có, không lặp heading; kiểm append
và số heading riêng theo chỉ dẫn IFU, không nhận native final đạt.

Kiểm docs cuối (selector, changed-file brand scan, scope/line bounds,
whitespace/parity pin, resource snapshot và commit) được ghi vào self_review.md
và validation.json. Đây là regression của ba tệp tài liệu, không phải nghiệm
thu whole-client base/final hoặc red/green implementation. Không có GPU timing,
render count, solar, program-flat hoặc host appearance measurement mới.

Kết quả IFU: `TEST_SELECT pass=254 fail=0 files=20 ms=638996 skip=11`, exit 0,
20/1381 file, full=false. Không có lỗi mới hoặc lỗi kế thừa cần replay; 11 skip
và 0 TODO giữ trong test-select.log/test-environment-notes.json. Brand scan cả
ba tệp thay đổi: 0 hit; diff --check, parity pin và product-source diff --quiet
đều exit 0. task-contracts.json kiểm đúng spec hiện tại: 49/49 đạt. KNOWLEDGE
giữ byte-prefix gốc, heading 11/11 vẫn đúng một; không có defect/generator hunk.
Primer accept_check sau commit đạt cho STATUS PARTIAL; không coi kết quả hành
chính đó là acceptance 1–6 hoặc GO. Resource snapshot cuối ở resources-final.json;
không dựng baseline/browser/server hoặc scratch mirror trong lượt gate-stop.

Chỉ đổi docs/XB10b_REPORT.md, docs/gfx/XB10_LOOK.md và append vào đúng mục
`## XB10b (2026-11-11)` trong KNOWLEDGE.md. Không tạo heading trùng ngày.
Các owner phải đóng street admission/handoff, GBFXa warm-up và kit gates trước
dispatch lại toàn bộ spec. Raw XB7 không còn là blocker nguồn.

no GPU timing, colour or Gate B claim

STATUS: PARTIAL
