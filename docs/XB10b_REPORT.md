# XB10bF — kiểm lại dependency gate (2026-11-09)

**PARTIAL — hai precondition cũ đã đạt, nhưng subsystem street chưa được nghiệm thu.**
Trên dispatch này, XB5b công bố `status: "PARTIAL"` trong handoff và báo cáo cuối.
Task yêu cầu: `At dispatch read the upstream API docs/reports and stop if a required subsystem is PARTIAL/placeholder; do not finish another package's work.` Vì vậy
dừng triển khai registry, regeneration và material binding tại preflight; không
làm thay owner XB5b. Đây không phải dừng để xin duyệt.

`XB10_BASE=50efa0015b3b044e190852514e0ce657d50bb639` là commit gốc archive thực tế;
working tree sạch lúc bắt đầu. Đã đọc primer trước, CONTEXT/SOURCE_MAP, generator,
DESIGN inputs và các API/report liên quan. Bằng chứng mới nằm trong
`/work/evidence/xb10b/`; không mượn kết quả đo của lượt cũ làm kết quả lần này.

## Gate trên base hiện tại

| Kiểm | Kết quả thực | Bằng chứng / owner |
| --- | --- | --- |
| `check.mjs inputs` | PASS, 32 tệp đúng manifest | `inputs.log` |
| `check.mjs requires` của bundle | PASS, 43/43 | `requires.log`, `requires.json` |
| Toàn bộ REQUIRES trong task 08/11 | PASS, 48/48; REQUIRES_NOT 1/1 | `task-contracts.json`; hai REQUIRES_LOG thuộc depsd, không kiểm lại trong hộp |
| P1 — registry runtime | PASS, import thật đủ 1 poles, 2 wires, 3 facade, 4 kerb, 5 seating, 6 bikes, 7 clutter, 8 decals; mọi `run` là function | `preconditions.json`; không còn báo thiếu pass 3–8 |
| P2 — hook kits | PASS, import ở `js/world.js:85`, gọi `prepareKits` ở dòng 18138 | `preconditions.json`; không còn báo thiếu hook |
| P3 — báo cáo đầu lượt | PASS, dòng cuối `STATUS: PARTIAL` | `base-report.md` |
| API street acceptance | PASS, import thật `runStreetAcceptance` là function | `preconditions.log` |
| Hoàn tất subsystem street | **FAIL, handoff.status=PARTIAL** | `docs/gfx/XB5b_HANDOFF.md`, `docs/XB5b_REPORT.md:227`; owner XB5b acceptance và street renderer/composition/lettering |
| Membership kết hợp | PASS, `gfx2=1` đủ 14 key và `streetEnabled=true` | `flag-membership.json`; XB10_ON=`gfx2=1` |

Lệnh tái hiện gate, exit **1** đúng trạng thái chưa hoàn tất:

```sh
node --import ./tests/net/register.mjs /work/evidence/xb10b/preflight.mjs
```

Script chỉ đọc repo, import API và ghi bằng chứng; không khởi chạy browser hoặc
gọi street acceptance thay owner. Handoff được parse từ JSON thật, giữ trong
`upstream-street-handoff.json`; `upstream-report-statuses.json` ghim hash và dòng
STATUS của các report đã đối chiếu. Những report lịch sử khác có giới hạn mở;
không suy mọi giới hạn đó còn là lỗi runtime trên dispatch. Riêng handoff XB5b
hiện hành ghi PARTIAL đủ để kích hoạt stop rule.

## Handoff chưa khép và nguồn

Các số sau là **kết quả do XB5b công bố**, không phải phép đo lại của XB10bF:
34 ảnh OFF, 0 bộ so sánh hoàn chỉnh, 0 ô ON; 268 lỗi budget offline
(135 batch.kitCalls, 89 session2 calls, 44 callsStreetTotal); 9 glyph rejects;
diag exit 1. Handoff JSON ghi `worldBudget.complete=false`; đoạn prose báo cáo
ghi `complete=true` cho lần chạy Node. Giữ nguyên khác biệt này, không tự hợp
nhất thành PASS. Raw gzip của lượt XB5b được handoff tham chiếu nhưng không có
trong hộp hiện tại, nên không xác minh lại các số đó. Owner cần đóng gate bằng
bằng chứng hoàn chỉnh và bàn giao subsystem trước dispatch tiếp.

Inventory mới `source_inventory.json` có SHA của bảy generator, tám runtime
output, 12 nguồn canonical và năm DESIGN input liên quan; alias được kiểm với
SOURCE_MAP. Không chép DESIGN/image/asset vào repo. `XB10_LOOK.md` ghi nguồn,
argv/outputs đã đọc và trạng thái pointer allowlist chưa triển khai.

Có thêm khoảng trống provenance cần XB7/chủ bundle cung cấp: actor generator
đọc và kiểm **mọi** mục của `MANIFEST.json`, không chỉ ba nguồn tạo giá trị.
Output hiện tại ghim sáu mục, gồm `README.txt` SHA
`6dd040081c7ef2dd886d92ee0ccc40af113aa66321f1d1fff53c2fedb7f0637e`.
Bundle XB10b có năm nguồn còn lại đúng hash, nhưng không có README gốc hoặc
manifest XB7. Không dựng bytes giả hay xoá provenance để đạt byte identity.

## Acceptance 1–6

| Mục | Trạng thái lần này | Lệnh / bằng chứng |
| --- | --- | --- |
| 1 — red/green, hai generation, overrides, material binding | FAIL / NOT RUN sau dependency STALL; chưa có implementation hoặc test XB10b mới | `preconditions.log`, `source_inventory.json`; không có `tools/gfx/xb10_look.mjs`, nên generated `--check` chưa chạy |
| 2 — parity T1/T3 + combined/counts invocation | FAIL / NOT RUN | Chưa tạo `/work/xb10-base`; chưa gọi `xb10_probe.mjs --mode parity,counts,combined`; 0/48 std view/profile pairs |
| 3 — counts 16 ô × 3 profile × 6 row | FAIL / UNMEASURED, 0/288 được đo | `counts-unmeasured.csv`, `.json`: từng cell/profile/row có value=null, limit đọc từ `budgetFor`, không có PASS |
| 4 — combined 60 s, library/patch/exposure, solar | FAIL / NOT RUN | Không có runtime sample, không log pass suy đoán |
| 5 — lm/water/suite base-final/diag | FAIL / NOT RUN do gate; không đo lại target 272892/117923 hoặc suy calls | Chưa gọi `lm_check.mjs`, `waterbfs.mjs`, suite acceptance hay `diag.mjs`; selector có browser E9 riêng, không phải game probe |
| 6 — Provides/final/scope | FAIL tổng thể vì 4/5 Provides còn thiếu theo stop rule | `provides.log`, `provides.json`; scope/brand/append/whitespace/pin và hồi quy tài liệu được ghi riêng dưới đây |

`counts-unmeasured.csv` chỉ là bảng coverage chưa đo, không phải output probe.
Không có correlated subsystem split, shader/program-set parity, 60 s drive,
solar state, occlusion proof hoặc camera diff. Không có integration defect đã
vá. Giữ nguyên budget, flags, golden/parity pins, generators và mọi runtime.
Không nhận thành công full-assets/host/GPU hoặc dùng số CPU hộp làm hiệu năng.

## Kiểm thay đổi tài liệu và bàn giao

Chỉ sửa `docs/XB10b_REPORT.md`, `docs/gfx/XB10_LOOK.md` và nối đúng một mục
`## XB10b (2026-11-09)` vào cuối KNOWLEDGE. Bộ chọn chọn 14/1238 tệp, không fallback toàn suite:

```sh
node /work/attach/primer/test_select.mjs --base 50efa0015b3b044e190852514e0ce657d50bb639 --run
# TEST_SELECT pass=174 fail=0 files=14 ms=359311 skip=5
```

Exit0; raw `selector-final.log`. Năm skip là input R0_OV chưa bật và bốn gate
Pages thiếu Git asset/storage pins; không có TODO hoặc test failure để đối
chiếu tên trên base. Không chạy suite base/final acceptance sau dependency
stop. Không có test mới, nên không có tuyên bố red-base/green-final cho overlay.

`check.mjs final` nguyên bản exit1 do `spawnSync git ENOBUFS`: KNOWLEDGE lớn hơn
stdout buffer mặc định1MiB của `git show`. Adapter ngoài repo `git-buffer.mjs`
chỉ nâng buffer lên8MiB cho đúng `git show XB10_BASE:KNOWLEDGE.md`; mọi assertion
và scanner nguyên trạng. Một lỗi lexer do dấu nháy trong trích dẫn task của
bản nháp báo cáo cũng được giữ log; đã sửa cách trình bày trích dẫn. Chạy với
adapter sau sửa: PASS scope/append/brand3paths,0hit. Không sửa checker/scanner.
Lệnh bổ sung và raw log: `final-scope-buffer-recheck.log`.

Full `ci_brand_grep.mjs` trên cây nguồn base/final trùng byte (`git diff --quiet
XB10_BASE -- js tools content`): cả hai exit0,0hit,77allowed,0stale;
`brands-base.log`, `brands-final.log`. Changed-file scan bao gồm hai doc và
phần KNOWLEDGE mới,0hit. Diff whitespace/parity pin không đổi được kiểm riêng.
Selector E9 có một browser raster font nhỏ, được đóng cùng server trong finally;
không chạy probe, diag hoặc test khác song song với browser đó.

Tài nguyên lúc preflight: cgroup current 1102,91 MiB, peak 1177,26 MiB;
`/work` dùng 997,57/2560 MiB, evidence khoảng 0,10 MiB ở snapshot đầu.
Root `node_modules` không có; `server/node_modules`, lite assets, Chromium và
playwright được cấp. Không cài dependency, không push, không subagent. Snapshot
cuối và usage nằm trong `resources-*.json`; giới hạn peak là cgroup quan sát,
không phải peak riêng của một script. Self-review cuối: `/work/evidence/xb10b/self_review.md`.
Primer `accept_check.mjs --tag XB10b --spec /in/task.md` chạy sau commit;
`accept-check.log` giữ kết quả, không thay thế acceptance đồ hoạ còn thiếu.

Host tiếp tục sau khi owner khép XB5b và cung cấp provenance actor: kiểm lại
48 contract + trạng thái completion, dùng literal `gfx2=1`, rồi mới triển khai
overlay và chạy đủ acceptance. `gfx2=1,street` chỉ bật street/core, cảnh báo
unknown `1`; không dùng query đó. C2/C5 walk, C4 phone vẫn thuộc
X0cF-FOLLOWUP/XH0a; C8 seam vẫn thuộc XB8. Không có Gate B notes hoặc look value
tự đặt trong round 1.

## Lịch sử được giữ

Báo cáo vào lượt này ghi lần 08/11 dừng vì P1 chỉ `[1,2]`, P2 không có hook.
Bản nguyên văn giữ tại `base-report.md`; KNOWLEDGE mục XB10b 08/11 được giữ
nguyên, handoff lịch sử được lưu trong `base-look.md`. Lần 09/11 xác nhận hai chặn đó đã hết, nhưng
không coi việc có symbol/merge là chứng nhận subsystem đã hoàn tất.

no GPU timing, colour or Gate B claim

STATUS: PARTIAL
