# XB5b4FUFU — fit thân xe chung cho mọi LOD

Baseline: `e24b5a82d69de64eb0ce87349b0210b2ed13fbb6`. Commit triển khai: `764d571bfc44ad83287a2e7bdf7628d35b645910`. Hai precondition về nội dung `parked_render.js` đều có ở baseline; cây làm việc sạch trước khi sửa, xem `/work/evidence/xb5b4fufu/baseline.json`.

Phần triển khai chỉ sửa bốn tệp được giao: `js/gfx/street/parked_render.js`, `tests/gfx_xb5b4_contract.test.mjs`, `docs/gfx/XB5b4_API.md` và `KNOWLEDGE.md`. Hai tệp tài liệu mỗi tệp thay đúng một dòng. Theo yêu cầu sửa lỗi nghiệm thu round 1, lượt bổ sung này thêm chính báo cáo `docs/XB5b4FUFU_REPORT.md`; không sửa thêm mã hay test. Activities tabs, chess Board host API v1 và fishing/kite hold split không đổi.

Quy tắc: **fit on body only, one factor for all LODs**. `Box3` lấy các đỉnh được index tham chiếu của thân nguồn LOD0 sau lean, bỏ `CH.HELM` và đỉnh gương theo bounds/tag roughness–metal của kit, trước khi ghép accessories. Cache `type+':fit'` giữ một hệ số không vượt 1 cho near, mid, T0 và far-card baking. Căn theo thân giữ thân trong `PARKED_ENVELOPE`; chỉ gương/mũ được nhô ra bằng extent của chúng. `measurements[key].fitScale` tiếp tục là `[fit,fit,fit]`. Cleanup và resource accounting phân biệt geometry với hệ số scalar trong cache.

Regression mới kiểm scooter/underbone ở T1 near-first, T3 bake-first và T0 mid-only, với ba tổ hợp extras: không phụ kiện; hai mũ; hai mũ kèm raincoat/cover. Test đo thân trong buffer đã realize, bỏ gương/mũ và phụ kiện. Các kiểm tra envelope, tỉ lệ đều ba trục, chi tiết mũ, ownership và disposal vẫn chạy.

| Loại xe | Fit chung LOD0/LOD1 | Cao thân LOD0 (m) | Cao thân LOD1 (m) | Chênh lệch |
| --- | ---: | ---: | ---: | ---: |
| scooter | 0.9174465589805683 | 1.0279693603515625 | 1.025384664523703 | 0.251437% |
| underbone | 0.8921823767424952 | 0.9922452569007876 | 0.9971480965499379 | 0.494116% |

Các trục fit của hai LOD trùng nhau trong `1e-6`; chênh lệch chiều cao thân đều dưới 2%. Số đo thô: `/work/evidence/xb5b4fufu/measurements.json`.

Kiểm thử đã hoàn tất ở commit triển khai:

- Contract gốc ở baseline: 17 pass, 0 fail, 0 skip/TODO (`base-contract.tap`).
- Regression mới chạy với implementation baseline: fail tại so sánh fit near/mid của scooter (`regression-base.tap`), chứng minh bắt được lỗi cũ.
- `node --test tests/gfx_xb5b4_contract.test.mjs`: 18 pass, 0 fail, 0 skip/TODO (`contract-candidate.tap`).
- `node --check js/gfx/street/parked_render.js`, `node --check tests/gfx_xb5b4_contract.test.mjs` và `git diff --check`: đạt.
- `node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run`: `TEST_SELECT pass=434 fail=3 files=51 ms=587450 skip=17`, full=no (`test-select.log`, `test-select-summary.json`). Không chạy toàn bộ suite.

Ba file test rộng hơn bị lỗi cũng lỗi ở base, do accept_check chạy lại từng file xác nhận; không sửa ngoài scope:

- `tests/e10_hermetic_census.test.mjs`: ungated external inputs.
- `tests/gfx_xb2a_provides.test.mjs`: static isolation `ao_geometry.js -> dialects.js`.
- `tests/gfx_xb5b5_contract.test.mjs`: wire provenance pin đã lệch ở baseline.

Browser fixture chức năng đã đạt trên Chromium 156.0.8078.73 / SwiftShader / tier 1, 640×360: đủ năm profile, 54 tile bake không rỗng (ít nhất 556 opaque pixels), không có page/console/request/HTTP errors; resource sở hữu trở về 0 khi dispose, renderer memory về baseline prime 0 geometry/1 texture DFG_LUT. Bằng chứng: `browser-smoke.json`, `browser-smoke.log`, `near.png` trong `/work/evidence/xb5b4fufu/`; ảnh đã được xem ở lượt triển khai. Không suy ra hiệu năng GPU hay art approval trên AMD Radeon 890M từ SwiftShader; browser context restore, world budget và look/GPU gates rộng hơn chưa được chứng nhận bởi lượt polish này.

Lịch sử nghiệm thu được giữ nguyên:

- Lượt trước dùng `node /work/attach/primer/accept_check.mjs --tag XB5b4FUFU --report ../evidence/xb5b4fufu/REPORT.md --out /work/evidence/xb5b4fufu/accept-check.json`: exit 0, `ACCEPT_SUMMARY ok=1 status=GO fails=-`; 434 pass, 3 fail được phân loại preexisting, 0 lỗi mới, 0 skip/TODO trong test sửa, 0 uncommitted. Đây là kết quả với báo cáo ngoài repo, không thay cho lệnh mặc định.
- Sau khi dừng, box chạy lệnh mặc định và fail `report_missing`: thiếu `docs/XB5b4FUFU_REPORT.md`. Đầu ra gốc ở `/work/evidence/accept/round1.txt`; không bỏ qua thất bại này.
- Cách sửa round 1 là bổ sung báo cáo tại đúng đường dẫn mặc định theo yêu cầu người dùng và commit trước nghiệm thu. Lệnh kiểm tra lại là `node /work/attach/primer/accept_check.mjs --tag XB5b4FUFU`, không override report hay tắt test. Đầu ra của lượt kiểm tra sau commit được lưu tại `/work/evidence/xb5b4fufu/accept-default-round2.log`.

Toàn bộ log, số đo và kết quả trung gian giữ ở `/work/evidence/xb5b4fufu/`. `raw-body-probe.json` là probe ban đầu có mask loại nhầm mid grips; `body-source-probe.json` dùng mask gương near đã sửa. Các kết quả và số đo trong báo cáo dùng mask đã sửa, không dùng probe sai. Báo cáo ngoài repo cũ được giữ làm lịch sử; báo cáo trong repo này là báo cáo mặc định của XB5b4FUFU.

STATUS: GO fit on body only, one factor for all LODs; contract 18/18 và browser fixture đạt; đã bổ sung báo cáo mặc định; 3 lỗi test rộng hơn được xác nhận có ở base
