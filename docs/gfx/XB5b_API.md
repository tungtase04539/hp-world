# XB5b — API nghiệm thu phố

`tools/qa/gfx/xb5b_accept.mjs` xuất `async runStreetAcceptance(options)`.
Module import không mở trình duyệt. `options.base` bắt buộc là thư mục archive
của root commit dispatch; `options.out` nằm ngoài repo. `inputDir` mặc định
`/work/attach/XB5b-in`. Thiếu base hoặc sai provenance làm promise reject trước
khi mở trình duyệt. Kết quả hoàn tất có schema `hp.gfx.street.handoff/1` và
`status: GO | PARTIAL`; CLI thoát 0 chỉ với GO, 1 với PARTIAL/lỗi.

`options.replay` (hoặc `XB5B_REPLAY`) chỉ đọc lại `summary.json` đã đo trong
`out`. Nó kiểm source/base/input/plan, PNG, glyph và diag hashes, nạp đúng JSON
ngân sách đã chạy một lần rồi xuất `review-handoff.json.gz`,
`review-summary.json`, `review-manifest.json` và 120 verdict OFF. Nó không
mở browser, chạy lại budget/diag hoặc điền số đo vắng. CLI vẫn thoát 1 khi
PARTIAL. Đây là đường được gọi trên bằng chứng thật để kiểm bản runner cuối;
không phải chạy lại ma trận browser.

```sh
NODE_OPTIONS=--max-old-space-size=1536 timeout 14400s node tools/qa/gfx/xb5b_accept.mjs --base /work/base-red --out /work/evidence/xb5b/acceptance
```

Runner kiểm byte archive bằng Git blob; trường hợp thuộc tính `eol=crlf` được
Git clean xác nhận và ghi riêng. Runtime, dữ liệu nguồn, camera và projection
không được thay nguồn để phục vụ nghiệm thu. Các module golden/probe là dependency
đọc; `runProbe` không được gọi vì nó tự mở browser. Hàm camera/conditions và
standard-view được dùng trực tiếp từ nguồn đã ghim.

XB5bBFU chạy mới từ đầu, không inspector/resume/handover. OFF có 9 boot độc lập: base/base-repeat/final × T3 absent/T3 zero/T1 absent.
Mỗi boot đi qua 16 golden walk và 24 standard views. ON có 5 boot, mỗi profile
48 source cells. PC 640×360; phone 195×422, giữ đúng tỷ lệ 390×844 và override
yaw/fov của nguồn. Mỗi context chặn service worker và đóng trước context sau.
Thêm 5 boot baseline OFF native-clock, mỗi profile đủ48 pose gồm bike/high, trước ON tương ứng. Baseline lấy programs từ completed count window cùng profile/pose/viewport; không lấy số linked GLSL thay cho programs của budget.
Một Chromium SwiftShader duy nhất; diag nguyên bản mượn qua adapter loader/CDP
tạm trong evidence. `openBorrowedGame` không có launcher và yêu cầu endpoint
`XB5B_CDP`. Không thay assertion, stdout/stderr hay exit của diag.

Các helper thuần được dùng bởi runner và test:

| API | Quy tắc |
| --- | --- |
| `acceptancePlan()` | Trả inventory đầy đủ; không mutate source JSON. |
| `foldVerdicts(rows, required)` | Thiếu, trùng hoặc không PASS đều PARTIAL. |
| `excessOverNoise(base, repeat, final)` | Xác minh cùng pose/profile/viewport/camera/projection/conditions/hide policy và identity trước khi trừ nhiễu RGBA từng channel/từng pixel. Không chuyển nhiễu từ pixel khác; excess phải 0. |
| `visibilityPolicy(row)` | Category eligible phải có rendered count dương. Đóng cửa, cap 0, T1 ground-decal chỉ được miễn với reason/source và bộ đếm riêng. |
| `diagVerdict(record)` | Exit khác 0, thiếu exit hoặc thiếu bằng chứng bảo toàn assertion đều FAIL. |
| `validateHandoff(value)` | Kiểm schema, profile coverage, hash sections và hợp đồng chờ downstream. |

Count windows giữ clock/dynamics gốc, lấy 6 completed frames và ghi từng frame
cùng p95, shadow và resource estimate; draw observer ON đối chiếu main/shadow
thực với số liệu owner. Screenshot mới tạm dừng lịch frame;
không dùng thời gian CPU hộp làm gate GPU. Sau khi đủ 48 đường đã warm,
drive 60 giây phải không thêm program-source hash. Thiếu baseline cùng profile/pose/viewport giữ programsOverBase FAIL với reason rõ trong mỗi hàng; không mượn profile hoặc pose khác. `programBaselines` giữ240 hàng (null + reason khi vắng). T0 không có triangle share. Khi owner readiness lỗi, runner vẫn thử đủ48 pose và60s drive mỗi profile, ghi readinessError/cost/visibility FAIL; một owner không có plan không thể được coi là empty-world PASS.

`visibility.json.gz` gom X8 C2/C3/C5/C8 và giữ planned/eligible/rendered/closed/policyDisabled, lý do và nguồn authored. Glyph bounds/crops ở glyphs/bounds.json.gz và glyphs/marks_{modern,friendly,condensed,painted}.png.

`world-budget.json.gz` giữ nguyên stdout JSON của đúng một lần gọi
`street_budget.mjs --profile all --json`; nội dung được chép vào handoff JSON
(bản gzip đầy đủ cũng giữ nội dung này).
Checkpoint `boots/*.json.gz`, linked GLSL gzip, ảnh, glyph bounds/crops và
manifest SHA256 nằm cùng evidence. Deadline nội bộ 230 phút để còn thời gian
ghi kết quả PARTIAL trước timeout lệnh 240 phút. Mọi ô chưa đo phải được nhận
diện bằng expected/measured và boot error, không được coi như số 0 đạt chuẩn.

Runner tự bọc mọi Playwright launch/launchPersistentContext/launchServer để chặn lần mở thứ hai, theo dõi PID browser parent qua /proc (không đếm renderer/GPU subprocess), ghi browser-audit.json và chấm one-browser kể cả khi caller nuốt lỗi launch. Audit capture kết thúc sau browser.close; chỉ sau đó mới chạy selector/tests. Replay chỉ chấp nhận audit đúng hash do runner đã ghi, không thay số đếm từ audit ngoài.

Atlas evidence là trang riêng trong cùng browser, dùng factory thật và upload
WebGL thật. 51 type có biển + policy không biển của `sap_cho` bao phủ 52 type;
chín frame và bốn dấu dùng actual glyph metrics, kèm raster. `Ể`/`Ỗ` chỉ là
probe glyph, không thêm từ/sign/spawn vào thế giới. Be Vietnam Pro800 được
tổng hợp từ font700 đã có. Kết quả này không duyệt màu/emissive ban đêm.

`docs/gfx/XB5b_HANDOFF.md` chỉ dẫn bản JSON đầy đủ cùng evidence. XB10b phải
đợi `NOIBO_MERGED XB5b` và XB2cH, thêm REQUIRES `STREET_PASS_IDS`,
`runStreetAcceptance`, `hp.gfx.street.handoff/1`. Không sửa file XB10b.

`options.resume`/`XB5B_RESUME` và runner attach CDP từ bên ngoài đã bỏ; dùng chúng sẽ reject trước khi ghi evidence hoặc mở browser. Diag vẫn mượn đúng browser loopback của capture bằng `borrowDiagnosticGame`; không có launcher/fallback. Regression kiểm attach/navigation/newPage thất bại đóng context, không đóng browser parent, endpoint ngoài loopback bị từ chối và lỗi được truyền nguyên. Capture được chạy detached dưới timeout, không nối lại tiến trình đã chết.

`runStreetAcceptance(options)` và schema `hp.gfx.street.handoff/1` giữ tương thích; `base`, `out`, `inputDir`, replay vẫn có. `options.browserAudit`/`XB5B_BROWSER_AUDIT` trong replay chỉ có thể chỉ tới audit khớp hash runner đã lưu.
