# XB5bBFU — follow-up nghiệm thu street

**PARTIAL. Street giữ OFF mặc định.** Đã sửa runner/test và chạy mới từ đầu
bằng một tiến trình detached bình thường. Box dừng capture trước finalization:
273/360 pose OFF đã lưu, chưa chạy baseline, ON, warm-drive hoặc X8. Không
ghép lượt capture khác, không bịa số đo hoặc đổi các gate thiếu thành PASS.

Lưu ý (reviewer): SHA dưới đây là ảnh chụp 1 commit trong hộp; base thật của noibo/hàng đợi là `1fb2eb43`.

Base snapshot: `acd0345f7892191f7429808a3b377767ae25a3ab`, tree
`b77b0aea215c0a7a695eedc2981816f29753f1be`. Preconditions được kiểm bằng nội
dung: export `runStreetAcceptance` và `hp.gfx.street.handoff/1` đều có.
Runtime `js/`, registry, flags và `jobs/XB10b.md` giữ nguyên byte. Bằng chứng:
`/work/evidence/xb5bbfu/`; số đo cập nhật ở [XB5b_REPORT.md](XB5b_REPORT.md)
và [XB5b_HANDOFF.md](gfx/XB5b_HANDOFF.md).

Runner sở hữu launch guard và browser-parent audit, chặn launch thứ hai kể cả
khi browser đầu đã đóng; attempted launch làm gate FAIL. Bỏ resume/external
CDP attach của runner; regression kiểm reject trước I/O/launch và cleanup khi
diag mượn browser loopback gặp lỗi attach/newPage/navigation. API
`runStreetAcceptance(options)` và schema handoff/1 giữ nguyên. Thêm 240 baseline
native-clock cùng profile/pose/viewport, gồm T2/T2M/T0 và bike/high; baseline
vắng giữ programsOverBase FAIL kèm reason.

Lệnh capture duy nhất:

```sh
timeout 14400s node tools/qa/gfx/xb5b_accept.mjs --base /work/xb5bbfu-base --out /work/evidence/xb5bbfu/acceptance
```

Tiến trình được khởi động detached lúc 2026-11-09 18:40:46 UTC, không inspector,
resume hoặc handover. Runner SHA256 lúc capture và hiện tại đều
`c15ae7f8a428a14b0b2873950161d42713f184708435ba41b10d3d687370c7ea`.
Checkpoint cuối lúc 21:14:35 UTC; box dừng tiến trình trước khi ghi exit code,
handoff hoặc audit cuối. Không suy exit code 1/124 hay thời điểm kết thúc từ
checkpoint. Bản review ngoại tuyến kiểm hash 273 PNG và 1.029 tệp bảo vệ; nó
không phải runner resume/finalization.

| Mục | Kết quả thực |
| --- | --- |
| T1 OFF | 7/9 boot bắt đầu, 6 boot đủ 40 pose và đóng context; boot cuối 33/40; 273/360 ảnh |
| Identity/noise | 120 base-repeat pair; 33/120 triple đủ ảnh; 0 comparison hợp lệ về metadata, 0 PASS |
| ON và baseline | 0/240 ON; 0/240 baseline; mọi hàng còn FAIL/UNMEASURED kèm reason |
| C4, warm-drive, X8 | 30 hàng C4 null; 0/5 drive; 0/270 visibility category rows đo được |
| T2 browser | 1 launch, 1 parent PID1122, max concurrent 1, 0 blocked attempts; audit chưa finalize nên vẫn FAIL |
| T3 final runner | Fresh detached có bằng chứng argv/PID/hash; kiểm hoàn tất còn FAIL do bị dừng |
| T4 glyph | Ể/Ộ/Ỗ/Ữ có bounds và crop thật ở đủ 4 style; 50 raster PASS, 9 FAIL, 1 policy-disabled |

Browser đã được box dừng; kiểm `/proc` lúc 21:20:52 UTC thấy 0 browser parent
trước test. Audit gốc vẫn `allBrowsersClosed=false`, `status=FAIL`; quan sát
đóng sau đó không được dùng để làm audit xanh. Named test và selector chạy sau
quan sát này; browser của test E9 thuộc pha test sau capture.

Kiểm định:

- `node --test tests/gfx_xb5b_accept.test.mjs`: 11 pass, 0 fail, 0 skip/TODO.
- Regression trên pristine base: exit 1 đúng vì chưa có export
  `borrowDiagnosticGame`; không dùng lỗi dependency/môi trường làm red.
- `node /work/attach/primer/test_select.mjs --base <root> --run`:
  `TEST_SELECT pass=281 fail=1 files=27 ms=437078 skip=14`. E10 là failure duy
  nhất; candidate/base cùng báo `tests/npc5/nk1b.test.mjs: host path`.
  14 skip thuộc test có sẵn; không sửa chúng.
- `check.mjs inputs/requires/provides/scope`: exit 0 ở lần kiểm trước báo cáo;
  kiểm scope cũ XB5b được ghi riêng khi thêm báo cáo XB5bBFU mà lượt này yêu cầu.
- `check.mjs brands`: exit 1; control candidate/base cùng
  `KNOWLEDGE.md: Unterminated string at 2408657`. Lịch sử đề bài là 2407967;
  không sửa parser hoặc làm mất lỗi nền.

Inherited, chỉ báo cáo theo owner:

- Street renderer/composition: lịch sử 268 budget excess, exit 1. Lệnh đúng một
  lần trong capture hiện tại trả exit 0, complete/ok=true, 19.504 cell, 780 cost
  rows, 0 excess; không sửa budget/runtime trong follow-up này và không coi đây
  là bằng chứng đã sửa 268 lỗi lịch sử hoặc đã qua ON.
- Repository audit owner: diag exit 1, thiếu `audit/herokit_keep_v1.json`;
  assertions/output/exit được bảo toàn.
- Street lettering/sign-atlas owner: 9 raster rejects `Actual glyph bounds are
  required`; đủ 4 crop dấu không làm các rejects này thành PASS.
- Scanner owner: brands parser lỗi giống base như trên.
- Hermetic-test/E10 owner: historical 11 paths; snapshot hiện tại còn 1 path
  cùng lỗi trên base/candidate. Không sửa file inherited.
- Acceptance owner: đo lại đủ OFF/baseline/ON/C4/visibility/drive và xác nhận
  browser-close audit trong một lượt không bị dừng. GPU/Gate B cùng các mục
  downstream vẫn deferred; không sửa `jobs/XB10b.md`.

Box round1 chỉ fail `report_missing`; báo cáo này bổ sung đúng đường dẫn yêu
cầu. Kết quả acceptance checker sau commit được lưu ngoài repo trong
`/work/evidence/xb5bbfu/accept-check.log`.

STATUS: PARTIAL: capture bị dừng ở 273/360 OFF; thiếu baseline/ON/C4/drive/X8 và audit cuối; identity metadata, diag và 9 raster rejects vẫn FAIL.
