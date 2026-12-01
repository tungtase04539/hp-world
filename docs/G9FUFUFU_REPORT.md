# G9FUFUFU — kiểm chứng host và smoke điện thoại

Ngày 2026-11-05. Base được gửi: `4f3400c13e426a620382d892b8b2a51e0201b618` (`base`), checkout sạch. Đọc primer trước các thao tác khác. Tệp `tests/v2/g9_phone.test.mjs` của base chỉ có hai test DOM, chưa có browser smoke hoặc runner G9 trong `tools/qa/`; lượt này bổ sung phần QA đó. Không cài gói, không sửa mã game, migration hay các hợp đồng bị loại khỏi phạm vi.

## T3 và diag: PARTIAL

Kiểm trực tiếp cho thấy không có `/dev/dri`, `/dev/nvidia0`, `/dev/nvidiactl`, `assets/lechan.glb`, `assets_lite/lechan.glb` và `audit/herokit_keep_v1.json`. Không chạy launcher GPU của host trong hộp, không tạo PNG SwiftShader để nhận là bằng chứng phần cứng. `jobs-out/G9FU/summary.json` ghi `hardwareProof=false`, không có record/frame GPU và diag `NOT_RUN`.

`docs/G9FU_GPU.md` có lệnh host cụ thể: kiểm input, trích driver, chạy bốn qaTier0/2 × v2 off/on qua `gpulock.mjs run --gpu dgpu -- ...`, mở server tĩnh cổng8177 và chạy `tools/diag.mjs --quality full` qua lock, giữ log/exit code. Bốn PNG và log/metadata đi vào `jobs-out/G9FU/gpu/`. Driver dùng shirt11 trắng, so draw calls toàn scene/pixel hai nửa, từ chối renderer phần mềm, lưu trạng thái chờ xem ảnh. Chỉ sau kiểm áo trắng/màu xe của cả bốn ảnh và diag exit0 mới chốt `hardwareProof=true` theo lệnh cuối tài liệu. Đã trích driver và `node --check` đạt; chưa xác nhận shader/hình ảnh trên phần cứng.

## Điện thoại: PASS

Runner `tools/qa/g9_phone.mjs` yêu cầu `CHROME_PATH` trước khi nạp Playwright hoặc tạo server; thiếu/rỗng/sai đường dẫn trả exit1. Test thường không có Chrome ghi ENV skip rõ; entry QA bắt buộc không có nhánh skip. Fixture cô lập dùng app Fleet, CSS và production local SoloStore/wallet/fleet reducer, không boot world hay giả lập kết nối online.

Lệnh cuối đã chạy:

```sh
CHROME_PATH=/usr/bin/chromium G9_PHONE_OUT=/work/evidence/G9FUFUFU/phone node --test --test-reporter=tap --test-concurrency=1 tests/v2/g9_phone.test.mjs
```

Chromium thật `156.0.8078.73`: **4/4 test, 0 fail, 0 skip; 8/8 tổ hợp**. Mỗi tổ hợp chạy mua giấy phép → mở4ô → mua xe → xếp ô → nâng tier → thuê lái → tăng đồng hồ12h → thu tiền, kiểm số dư và store persistent, rồi unmount. Audit năm trạng thái gồm text trong phần cuộn, nút disabled và select; 101 mẫu/tổ hợp, tổng808. Không hạ ngưỡng4,5.

| Viewport | Ngôn ngữ | Ngày: min contrast | Đêm: min contrast |
|---|---|---:|---:|
| 390×540 | VI | 5,829445 | 5,615632 |
| 390×540 | EN | 5,829445 | 5,615632 |
| 960×540 | VI | 5,829445 | 5,615632 |
| 960×540 | EN | 5,829445 | 5,615632 |

Tất cả tám lượt có 0 pageerror, 0 console error, 0 request lỗi. Đã mở và xem đủ tám PNG: đúng Fleet VI/EN, ngày/đêm; không có màn tiêu đề thay cho app. Đây là smoke DOM, không phải phép đo GPU/FPS. Hai lượt dựng fixture đầu trượt vì seed thiếu `inputs` và CSS căn giữa đè media query; đã sửa fixture, giữ TAP/summary trượt bên cạnh lượt đạt, không thay mã sản phẩm để che lỗi.

## Bằng chứng

- `jobs-out/G9FU/summary.json`: trạng thái từng phần, số đo rút gọn, revision và SHA-256 các nguồn QA.
- `/work/evidence/G9FUFUFU/environment.json`, `required-inputs.json`: input/thiết bị có và thiếu.
- `/work/evidence/G9FUFUFU/phone/summary.json`, tám PNG và `phone-test-pass.tap`: số đo thô và lượt đạt cuối.
- `/work/evidence/G9FUFUFU/phone-test.tap`, `phone-test-final.tap`, `phone-first-failure.json`, `phone-second-failure.json`: các lỗi fixture trước khi sửa.
- `/work/evidence/G9FUFUFU/gpu-driver.mjs`: driver trích từ tài liệu để kiểm cú pháp, chưa chạy GPU.
- `/work/evidence/G9FUFUFU/runner-negative.json`: runner trả lỗi khi thiếu/rỗng/sai `CHROME_PATH`.

STATUS: PARTIAL — phone và runner đạt; T3 GPU thật cùng diag full còn cần host có đủ GPU/assets/fixture.
