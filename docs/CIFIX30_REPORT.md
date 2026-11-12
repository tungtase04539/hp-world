# CIFIX30 — hồi quy NX126 trên noibo

Base trong hộp: `e61e0852affd7829a0ae434f16a142c63d48fd48`. Tái hiện bằng đúng lệnh CI được giao; tệp chưa xanh. Không truy tìm/dựng lại lịch sử noibo. `before-manifest.json` xác nhận cả module bệnh viện, test và báo cáo NX126 trên base khớp từng byte với ba tệp được thêm trong `culprit.diff` của NYAeF.

## Nguyên nhân gốc

CI đính kèm: **5 test, 4 đạt, 1 hỏng, 0 skip**; hỏng ở `page.waitForFunction` 60.000 ms của registered boot. Base trong hộp: **5 test, 3 đạt, 2 hỏng, 0 skip**. Ngoài timeout giống CI, assertion `gitHas('4a6cec43…')` hỏng do hộp chỉ mang snapshot, không có commit lịch sử đó.

NYAeF đã sửa được vòng 420.904 road query: module hiện tại dùng local `ROADS_DT` và không gọi `k.roadAt`. Hồi quy mới nằm trong harness vừa được thêm: lệnh `node --test` mặc định luôn chạy toàn bộ game T3 1440×900, yêu cầu `__hp` trong 60 s và sau đó còn cấm SwiftShader. Đó là hợp đồng nghiệm thu GPU Mac bị áp vào CI hp-box chạy CPU, không phải lỗi của builder bệnh viện.

Probe ngoài repo giữ đăng ký tạm cả `LM_MODULES` và `TARGETS`, dùng Chromium thật ở 640×360/lite. Worker thực trả init → plan → build, plan không có queries, hình học được publish và `__hp.teleport` xuất hiện ở mẫu 64.492 ms; không có worker error, pageerror hoặc HTTP lỗi. Đây là dấu vết chức năng để xác định vị trí chờ, **không phải số đo hiệu năng/GPU**. Chi tiết đầy đủ trong `/work/evidence/CIFIX30/diagnosis.json`; probe nguyên bản trong `diagnose.mjs`.

## Sửa và bằng chứng cho từng test được đổi

Chỉ sửa `tests/lm/nx126_bvviettiep.test.mjs`; `js/lm/bvviettiep.js`, world, registry production, asset và ASSETS_SHA giữ nguyên.

1. **`NX126 immutable hospital source pin`**, dòng 638: bỏ việc phải có và đọc lại commit lịch sử. Đặc tả nói giữ “wall length within 2% of base (base 245.4 m), 25 blocks” và không đăng ký production; không yêu cầu CI có Git lịch sử. Báo cáo NYAeF đã ghi chính xác pin của span legacy: `206c413ba22e05840ff05629c1f70cf16a7c5a93a43c18b9e742f1f9803209cb`. Kỳ vọng cũ là Git object tồn tại **và** hash span trong object/cây hiện tại bằng pin; mới là hash span hiện tại bằng **chính pin cũ**. Hash, anchor và dữ liệu LEGACY không đổi. Đọc lại một object bất biến không tăng bảo vệ source hiện tại, nhưng làm checkout snapshot thất bại. Negative control đổi một byte ngay trong span làm test đỏ với hash `98e8afba…ee9014` thay vì pin; không bỏ qua khi thiếu input.

2. **`NX126 registered boot: real worker publishes before 60 seconds`**, fixture dòng 334, server dòng 397, assertion dòng 467, entry dòng 633 và test dòng 649: dùng scene fixture nhỏ và đường đăng ký/worker/installer/publisher production thật. Đặc tả gốc NYAeF mục 3 cho phép **“a real worker through createLandmarkWorker (or real browser under gpulock)”**; mục 4 tách riêng nghiệm thu **“In ONE Mac browser lifetime … real GPU … plus diag/tour/waterbfs”**. Kỳ vọng cũ trong lệnh CI là boot/render toàn thế giới T3, `__hp` và native renderer dưới 60 s. Kỳ vọng mới là đăng ký tạm và publish bệnh viện bằng worker thật qua `buildProcLandmarks` → `createLandmarkWorker`, cả T3/T1 dưới **60 s không đổi**, không fallback, không query/retry, zero pageerror và zero missing input. `__hp` là mốc toàn-game nên giữ ở nhánh `--gpu` cùng native-renderer assertion, toàn cảnh, fallback, cars và A3 gốc; fixture không giả `__hp` để làm đạt assertion. Đây là sửa hợp đồng test bị áp nhầm môi trường, không tăng timeout hoặc thay ngưỡng hình học. Đăng ký chỉ phục vụ bản sao tạm; future NYAf vẫn sở hữu registry production.

Câu đầy đủ ở mục 3 cũng yêu cầu **“asserting __hp and '[lmproc] bvviettiep' appear within ~60 s”**. Vì vậy smoke CI mới chứng nhận đường worker/publication, còn chứng nhận `__hp` toàn-game trong 60 s vẫn bắt buộc ở `--gpu`; không tuyên bố fixture thực hiện toàn bộ mục 3 hoặc nghiệm thu A3. Đây là điều chỉnh đúng phạm vi test tự động trong môi trường CPU đã nêu của CIFIX30, được báo rõ thay vì giả `__hp` hay nới thời gian. Probe baseline riêng đã xác nhận game thật có `__hp` nhưng vượt mốc 60 s ngay cả ở cấu hình nhỏ/lite.

Smoke mới còn kiểm plan/build replies thật, signature, 25 khối, tường 244,6 m trong ±2% của 245,4 m, ba tọa độ cổng/beam cũ, mesh near/core hiện diện, 11 object legacy và 10 collider cũ bị gỡ, masses mới được cài, object/collider hàng xóm được giữ. Các kiểm T3/T1 Node gốc vẫn giữ toàn bộ tính quyết định, budget, va chạm/lối đi và giới hạn query.

Ba negative control dùng preload chỉ thay byte đọc/serve trong tiến trình, không đổi tệp production: đổi nguồn legacy → pin đỏ; builder throw → lỗi worker làm smoke đỏ; thêm `k.roadAt(0,0)` → `actual:1, expected:0`. Log: `mutant-pin.tap`, `mutant-throw.log`, `mutant-query.log`; script `mutate.mjs` trong evidence. Không xoá/skip/todo test, không đổi kỳ vọng hình học, không cài gói.

## Kiểm chứng

Tất cả lệnh từ gốc repo; bằng chứng `/work/evidence/CIFIX30/`.

| Lệnh | Trước | Sau |
|---|---|---|
| `node --test --test-concurrency=1 tests/lm/nx126_bvviettiep.test.mjs` | 3 đạt / 2 hỏng / 0 skip | 5 đạt / 0 hỏng / 0 skip |
| `node tests/lm/nx126_bvviettiep.test.mjs --boot-smoke --out /work/evidence/CIFIX30/worker` | Harness cũ timeout trong lệnh CI | 2/2 tier publish, 0 lỗi trang/input, 0 query |

`before.tap`, `after.tap` và `after-final.tap` giữ stdout/stderr nguyên bản. `assertions-preserved.json` đối chiếu byte với base: toàn bộ `tierProbe`, fixture LEGACY, kiểm world/GPU và shot/tools gốc giữ nguyên; pin nguồn và module production cũng giữ nguyên. `worker/browser-summary.json`: T3/T1 đều 25 khối, 244,6 m tường, 6 mesh, 2.841/2.471 tam giác, không fallback; 11 object và 10 collider cũ được gỡ. Quan sát ready T3/T1 là 2.569/1.480 ms trong fixture; chỉ ghi dấu vết hoàn tất, không nhận là chứng nhận perf CPU/GPU. Không chạy lại nghiệm thu GPU Mac/A3 trong hộp vì chỉ có SwiftShader; nhánh đó giữ assertion gốc và không thuộc mục tiêu sửa CI này.

Lệnh chọn kiểm tra liên quan theo primer:

```sh
node /work/attach/primer/test_select.mjs --base e61e0852affd7829a0ae434f16a142c63d48fd48 --run
```

Kết quả nguyên văn: **`TEST_SELECT pass=422 fail=6 files=36 ms=727624 skip=20`**; chọn 36/1.409 tệp, `full=no`. NX126 và test landmark lân cận NX125 đều xanh. Hai tệp còn lỗi đều được `baseRerun` của công cụ acceptance chạy lại riêng trên snapshot base nguyên vẹn, không có lỗi mới theo tệp:

- `tests/e10_hermetic_census.test.mjs`: một ca census báo `tests/npc5/nk1b.test.mjs: host path`; base cũng hỏng (`base-e10.json`).
- `tests/qa/nx153_telemetry.test.mjs`: năm ca targeted-rerun cần Git object `63f855fc…` không tồn tại trong hộp; base cũng hỏng (`base-nx153.json`). Không sửa hai tệp này hoặc mã của chúng.

20 skip là của các tệp được chọn khác, không phải NX126; giữ nguyên trong `test-select.log`, không tính là đạt. Lệnh CI đích sau sửa có **0 skip**. Không chạy toàn bộ suite, không push/deploy. KNOWLEDGE cập nhật nguyên nhân và bẫy snapshot/GPU trong cùng commit. Kiểm diff sạch whitespace, chỉ ba tệp thuộc sửa harness/tài liệu.

Acceptance đầy đủ sau commit `76fae64`:

```sh
node /work/attach/primer/accept_check.mjs --tag CIFIX30 --out /work/evidence/CIFIX30/acceptance.json
```

**`ACCEPT_SUMMARY ok=1 status=GO fails=-`**, mã thoát 0. Công cụ chạy lại cùng 36 tệp: `TEST_SELECT pass=422 fail=6 files=36 ms=707668 skip=20`, xác nhận `new=[]`, `preexisting=[E10,NX153]`, không test todo/skip mới và không thay đổi chưa commit. `acceptance.json`/`acceptance.log` giữ kết quả máy đọc được. Sau khi chỉ thêm đoạn báo cáo này, kiểm metadata cuối dùng cùng công cụ với `--no-tests`, tránh chạy lại test không có thay đổi mã.

STATUS: GO
