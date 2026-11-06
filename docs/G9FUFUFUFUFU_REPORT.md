# G9FUFUFUFUFU — Fleet desktop, bằng chứng phone và T3

Ngày 2026-11-06, base `20a6afb57f4954c02be622add288cbf779508fa0` (`base`, bản noibo được gửi), checkout sạch. Đọc `/work/attach/primer/PROJECT_PRIMER.md` trước mọi thao tác. Phạm vi thay đổi: QA, test, tài liệu và summary; không cài dependency.

`tools/qa/g9_phone.mjs` thêm đúng một ảnh `960x720-vi-day-populated.png` vào journey VI/ngày đã mua giấy phép, mở 4 ô, mua/xếp xe, thuê lái và thu tiền. Runner mua thêm ô tô (xếp ô 2) và xe tải nhỏ (trong kho) qua control thật, kiểm đủ 8 card: két + 3 xe sở hữu + 4 loại mua. Ảnh và audit ở `/work/evidence/G9FUFUFUFUFU/final/phone/`, đã mở xem PNG populated.

Fixture desktop trong `tools/qa/g9_phone.html` có inset trên/dưới 16px, cao tối đa 844px, căn giữa ngang bằng `translateX(-50%)` và margin dọc tự động. Audit đo bounds đầu/cuối, header nằm trên screen và không dịch khi cuộn, document/shell không cuộn; card đầu và cuối đều nằm trong screen khi tới đầu/cuối, nút mua cuối được hit-test. Kết quả tại 960×720: shell x=285, y=16..704, cao688px; screen cao638px, nội dung1756px, cuộn trong screen đến1118px, document scroll0. Contrast populated min5,231093864655697.

Lệnh kiểm cuối (Chromium156.0.8078.73, DOM-only):

```sh
CHROME_PATH=/usr/bin/chromium G9_PHONE_OUT=/work/evidence/G9FUFUFUFUFU/final/phone node --test --test-reporter=tap tests/v2/g9_phone.test.mjs
```

Đạt 4/4 test, 0 fail/skip; 8 tổ hợp VI/EN × ngày/đêm ×390×540/960×540, 960 mẫu contrast qua 5 trạng thái mỗi tổ hợp. Min ngày5,231093864655697 / đêm5,615632711440831. Shell đạt8 tổ hợp VI/EN × ngày/đêm ×half/full, đủ24PNG và replay sau mất phản hồi; 0 lỗi JS/console/request. Tổng33PNG gồm32ảnh cũ và1ảnh populated mới. `validation.json` và `final/phone-test.tap` giữ số đo/TAP.

So byte trên toàn bộ28PNG 390px (4 journey +24shell) đạt, cả4PNG 960×540 cũ cũng giống nguyên byte. Lần baseline đầu có1shell frame `vi-day-half-vehicles.png` bị vùng nội dung che tạm thời; chạy lại runner/HTML lấy từ base tái hiện đúng byte của candidate. Hai nguồn baseline và mọi ảnh/so sánh lần đầu vẫn giữ trong bằng chứng, không thay ảnh để che khác biệt. `baseline-repeat/source-info.json` ghi SHA nguồn và việc chỉ đổi URL fixture tạm; tệp QA tạm đã xóa. `390-byte-parity.json` đối chiếu baseline lặp với lượt cuối, `390-byte-parity-first.json` và `390-baseline-repeat-comparison.json` giữ khác biệt ban đầu.

`jobs-out/G9FU/summary.json.phone.host` ghi đúng kết quả reviewer cung cấp trong giao việc:4/4pass, contrast min ngày5,231 / đêm5,616 và shell24frame. `source=reviewer-reported`, `executedBy=reviewer`, `executedInThisRun=false`; không có đường dẫn Chrome/log/ảnh host đính kèm để tự nhận đã chạy lại trên host. Kết quả này là suite của base; populated desktop mới được kiểm trong lượt hộp, dưới `phone.populatedDesktop`. Summary tách nguồn host và lượt Chromium Linux trong hộp. Tài liệu host cập nhật recorder để lần chạy tới ghi cả contrast,24shell frame và populated desktop vào `phone.host`.

T3/diag vẫn PARTIAL: preflight trực tiếp thiếu `/dev/dri`, `/dev/nvidia0`, `/dev/nvidiactl`, `assets/lechan.glb`, `assets_lite/lechan.glb` và `audit/herokit_keep_v1.json`; không có đường chạy host từ hộp. Không chạy driver/diag phần cứng hoặc bước REVIEW. Bốn PNG GPU mới và visual review chưa có; `hardwareProof=false`. Driver GPU và recorder phone trích từ `docs/G9FU_GPU.md` đều đạt `node --check`; đây chỉ là kiểm syntax. Lệnh host qua gpulock, cổng diag và bước xác nhận sau xem4ảnh vẫn ở tài liệu đó. Các record thất bại GPU/software cũ trong summary được giữ như lịch sử, bản summary trước lượt ở `baseline/jobs-out-summary.json` của bằng chứng.

Bằng chứng thô: `/work/evidence/G9FUFUFUFUFU/` (`environment.json`, `validation.json`, baseline/candidate/final phone, so byte, driver/recorder và syntax). `git diff --check` đạt. Không đổi `js/`, Activities tabs, chess Board host API v1 hoặc fishing/kite hold split.

STATUS: PARTIAL — phone polish/test/docs đạt; T3 GPU thật + diag còn thiếu GPU/GLB/herokit và quyền chạy host.
