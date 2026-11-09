# XB10bF — kiểm lại dependency gate (2026-11-09)

**PARTIAL: dừng ở preflight theo stop rule của nhiệm vụ.** Hai blocker triển khai
của lượt 08/11 đã hết: street có đủ tám callable pass và `world.js` đã gọi
`prepareKits`. Tuy nhiên, bàn giao nghiệm thu XB5b trên dispatch vẫn `PARTIAL`;
báo cáo XB2cH/XB2cHFU vẫn `NO-GO`, ghi rõ các bước xác minh đang dở. Chưa có
căn cứ chuyển các phụ thuộc này thành đã nghiệm thu để bắt đầu overlay.

Quy tắc áp dụng nằm ngay trong TASK, mục Contract gate:
`stop if a required subsystem is PARTIAL/placeholder`; task cũng cấm làm thay
package khác. Không yêu cầu chủ dự án duyệt lại; đây là kết quả của dependency
gate, không phải chờ quyền thao tác.

## Base, đầu vào và kết quả lượt trước

- `XB10_BASE=0b1403ba48abd4a4a5087792b1d152eb71c9b155`, root snapshot được cấp;
  working tree sạch khi bắt đầu. Không suy ancestry từ tên noibo trên host.
- Đã đọc `/work/attach/primer/PROJECT_PRIMER.md` trước các thao tác khác,
  CONTEXT, SOURCE_MAP, báo cáo lượt đầu và API/docs graphics liên quan. Task
  yêu cầu whole client suite nên được ưu tiên hơn quy tắc selector trong primer;
  nhưng gate dừng trước acceptance nên whole-suite base/final chưa chạy.
- Báo cáo cũ được giữ nguyên trong evidence `previous-report.md`. Hai lỗi cũ
  là chỉ có pass 1–2 và thiếu consumer kit; không dùng lại kết luận đó cho base mới.
- Bundle `/work/attach/XB10b-in/`: `check.mjs inputs` exit 0, **32/32** tệp;
  `check.mjs requires` exit 0, **43/43** điều kiện trong bundle. Task bổ sung
  các điều kiện mới: script độc lập kiểm **48 REQUIRES + 1 REQUIRES_NOT**, đạt
  **49/49**. Hai REQUIRES_LOG thuộc host precheck, không kiểm lại trong hộp.
- Có lite assets và `server/node_modules`; không có root `node_modules`.
  Không cài phụ thuộc, dùng tác tử con, push hoặc sửa tệp ngoài allowlist.

## Gate thực trên dispatch

| Điều kiện | Kết quả thực | Owner / nguồn |
| --- | --- | --- |
| Registry street | PASS: 1 poles, 2 wires, 3 facade, 4 kerb, 5 seating, 6 bikes, 7 clutter, 8 decals; cả tám `run` là function | `js/gfx/street/place.js:14` |
| Hook kit vào world | PASS: import tại dòng 85, gọi `await prepareKits(...)` tại dòng 18138 dưới `_KITS` | `js/world.js` / XB2cH |
| Street được nghiệm thu | FAIL: handoff có `status: PARTIAL`; 0/240 ON cell, chưa có comparison triples; offline budget ghi 268 excess | `docs/gfx/XB5b_HANDOFF.md:21`, `docs/XB5b_REPORT.md` / XB5b |
| Kit được nghiệm thu | FAIL: báo cáo hiện tại nói hardening đang chờ serial verification; T3/OFF/selector còn dở, kết thúc NO-GO | `docs/XB2cHFU_REPORT.md:11`, `:105`; `docs/XB2cH_REPORT.md:128` / XB2cH, XB2cHFU, XB2cHFUFU |

Các con số 268 và 0/240 ở trên là **kết quả owner ghi trong báo cáo dispatch**,
không phải phép đo lại của XB10bF. Breakdown owner: 135 `batch.kitCalls`,
89 `calls`, 44 `callsStreetTotal`. File raw upstream được handoff dẫn tới không
có trong hộp này; không xác nhận lại các số đó bằng raw capture.

Reproducer đọc/import đúng source hiện có và kiểm hash báo cáo:

```sh
node --import ./tests/net/register.mjs /work/evidence/xb10b/preflight.mjs
# exit 1: 49 contract PASS; old blockers PASS; dependency gate FAIL
```

`dependency-gate.json` giữ SHA-256, dòng STATUS và lý do của từng blocker;
`task-contracts.json` giữ regex, SHA và verdict của mọi điều kiện tệp. Merge
và sự hiện diện của symbol không thay cho status nghiệm thu được task yêu cầu.
Không sửa street, kit, cache, warm-up hoặc công cụ QA của owner để vượt gate.

## Membership và nguồn

Import thật `parseGfx2('?gfx2=1', {qa:true})` trả đủ **14/14** key:
`core, grade, kits, materials, light, sky, weather, street, veg, water,
surfaces, actors, lod, diet`; mọi `has(key)` là true, không warning và
`streetEnabled` là true. **XB10_ON=gfx2=1** cho lần chạy tiếp theo.
`?gfx2=1,street` chỉ trả `street,core` và warning unknown `1`; không dùng nó.
`flag-membership.json` giữ cả sáu trường hợp đã import, gồm kits/street/0/default.

`source-inventory.json` ghim 16 đầu vào text/DESIGN trong SOURCE_MAP, 12 nguồn
canonical đang có, bảy generator và tám generated module hiện tại. Inventory
chỉ là preflight; chưa tạo registry, pointer allowlist, thư mục alias hay copy
DESIGN vào repo. Chưa chạy generation hoặc khẳng định byte identity với generator.
Đáng lưu ý cho lần tiếp theo: actor generator đọc cả MANIFEST, và provenance
output hiện tại còn có `README.txt` cùng `xd6/XD6_SPEC.md`; cần kiểm toàn bộ
input bytes trước khi nhận reproducibility. Không dựng lại nội dung thiếu.

## Acceptance 1–6

| Mục | Kết quả lượt này | Bằng chứng / giới hạn |
| --- | --- | --- |
| 1. Red/green overlay, hai generation, overrides, binding | FAIL / NOT RUN sau dependency gate | Chưa tạo code/test/look.json; không có green hoặc `xb10_look --check` |
| 2. Probe parity,counts,combined chạy một lần | FAIL / NOT RUN sau dependency gate | 0/48 parity view-profile; chưa gọi probe |
| 3. Counts 16 cell ×3 profile ×6 row | FAIL / UNMEASURED | `counts-not-run.csv`: 288 hàng null, limit đọc từ budget owner; không hàng nào PASS |
| 4. Combined checks cùng invocation | FAIL / UNMEASURED | Chưa đo errors, program drive 60s, shared library, patch/exposure hoặc solar elevations |
| 5. lm_check, waterbfs, whole client base/final, diag | FAIL / NOT RUN sau dependency gate | Chưa chạy acceptance browser/probe/diag; không khẳng định landmark target hoặc full-assets đạt |
| 6. Provides, final scope/brand/whitespace/parity pin và docs | FAIL / PARTIAL | Provides đạt 1/5 (LOOK doc đã có), thiếu bốn artifact implementation; các kiểm tài liệu ghi bên dưới |

`acceptance-not-run.json` giữ trạng thái null/UNMEASURED tường minh. Mỗi limit
trong bảng counts lấy từ `budgetFor` và sáu key thật của XB10a; không đưa
null vào `evaluate` rồi coi verdict tổng là đạt. Không đổi budget/parity pin,
camera, flags, subsystem algorithms hoặc nguồn numeric; không thêm look values.

## Kiểm tài liệu và bàn giao

| Kiểm | Kết quả | Evidence |
| --- | --- | --- |
| Selector trên diff tài liệu | exit 0; `TEST_SELECT pass=174 fail=0 files=14 ms=360490 skip=5` | `test-select-final.log`, `selector-final-plan.json` |
| Full runtime brand scan, base/final | exit 0 cả hai; 849 tệp, 0 hit, 0 stale | `brand-base.json`, `brand-final.json` |
| Native `check.mjs final --base XB10_BASE` | exit 1, `spawnSync git ENOBUFS` | `final-scope.log` |
| Cùng checker, nâng buffer subprocess lên 8 MiB | exit 0, scope/append/brand cho 3 path; không sửa checker/assertion | `final-scope-buffered.log`, `check-buffer.mjs` |
| Whitespace / parity pin | exit 0 / 0 | `diff-check.log`, `parity-pin.log` |

Native checker đọc blob KNOWLEDGE gốc **2.815.359 byte** bằng execFileSync với
buffer mặc định không đủ. Đây là lỗi trên blob base, không phải scope rejection;
giữ nguyên exit 1 và reproducer riêng. Adapter ngoài repo chỉ đổi maxBuffer,
không đổi regex/allowlist/brand policy hoặc nội dung checker. Một lỗi lexical
ở cách trích dẫn trong bản nháp báo cáo đã được sửa; bản kiểm cuối có 0 hit.

Selector có chạy E9 real-font raster với một Chromium được đóng trong finally;
đây không phải game/probe/diag hoặc street acceptance. Không có inherited test
failure trong selection này; năm skip giữ nguyên, không tính PASS. Whole-client
base/final và các lỗi kế thừa của acceptance vẫn chưa được đánh giá lại.

Phạm vi chỉ gồm báo cáo này, cập nhật handoff `docs/gfx/XB10_LOOK.md` và một mục
EOF `## XB10b (2026-11-09)` trong KNOWLEDGE.
Không có existing `js/gfx` hunk, generator edit hoặc generated output thay đổi;
không có defect/camera diff cần regression. Không thêm test cho thay đổi tài liệu.

Owner XB5b cần đóng các gate box còn FAIL/UNMEASURED và cập nhật handoff;
owner XB2cH/XB2cHFU/XB2cHFUFU cần hoàn tất xác minh đang ghi pending và đưa ra
bàn giao cuối. Các mục GPU/full-assets/Gate B tiếp tục thuộc host; chúng không
được xem là PASS từ symbol check hoặc từ hộp CPU. Sau khi dependency gate đạt,
dispatch lại XB10b với raw đầu vào actor đầy đủ; bắt đầu registry/regeneration
trước khi dùng đúng probe XB10a cho ma trận bắt buộc.

Bằng chứng: `/work/evidence/xb10b/`; self-review bắt buộc tại `self_review.md`.
Snapshot sau selector: cgroup peak **3.114.930.176 B** (gồm process/tmpfs), trần
6.979.321.856 B; `/work` dùng **1.046.286.336 / 2.684.354.560 B** (39%), evidence
392 KiB lúc chụp, chưa tạo mirror/archive base. Resource và command results cuối
được giữ tại self-review. **no GPU timing, colour or Gate B claim**.

STATUS: PARTIAL
