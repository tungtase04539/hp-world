# G9FUFUFUFUFUFU — nút Thu tiền desktop và cổng bằng chứng host

Ngày 2026-11-06, bản sao noibo base `51a0aac84144db714254747e044a62f3bebb06bb`, checkout ban đầu sạch. Đọc `/work/attach/primer/PROJECT_PRIMER.md` trước thao tác. Bằng chứng của lượt: `/work/evidence/G9FUFUFUFUFUFU/`; summary trước lượt được giữ ở `baseline/jobs-out-summary.json`.

`css/ui3/apps4.css` thêm đúng một rule trong media query `min-width:601px`, giới hạn vào `.u3-apps4-fleet .a4-fleet-till .a4-primary:disabled`: viền dùng token `--line`, `box-shadow:none`. Chỉ áp dụng desktop để giữ hợp đồng ảnh390px. Không sửa `js/`, runner/fixture/test, Activities tabs, chess Board host API v1 hoặc fishing/kite hold split.

Chạy cùng bộ phone ở base trước khi sửa CSS và candidate sau khi sửa, mỗi lượt một Chrome Chromium156.0.8078.73 trong hộp:

```sh
CHROME_PATH=/usr/bin/chromium G9_PHONE_OUT=/work/evidence/G9FUFUFUFUFUFU/baseline/phone node --test --test-reporter=tap tests/v2/g9_phone.test.mjs
CHROME_PATH=/usr/bin/chromium G9_PHONE_OUT=/work/evidence/G9FUFUFUFUFUFU/candidate/phone node --test --test-reporter=tap tests/v2/g9_phone.test.mjs
node --test --test-reporter=tap tests/ui3_apps4.test.mjs
```

Phone đạt4/4 ở cả hai lượt, UI3apps4 đạt3/3; không fail/skip. Candidate có8 tổ hợp VI/EN × ngày/đêm ×390×540/960×540,960 mẫu contrast, min ngày5,231093864655697 / đêm5,615632711440831; shell8 tổ hợp,24PNG và replay đạt, không lỗi JS/console/request. Tổng33PNG mỗi lượt.

Đã mở xem baseline390px, baseline populated và candidate `candidate/phone/960x720-vi-day-populated.png`. Ảnh mới thể hiện két0đ, nút Thu tiền viền trung tính không glow, nút nâng tầng còn màu primary. Populated đủ8card,4ô; shell vẫn x285/y16..704, screen cao638px, cuộn nội bộ1118px, header/shell cố định, document scroll0, hit-test nút mua cuối đạt. So byte đạt28/28PNG390px (4journey +24shell). Năm ảnh desktop thay đổi gồm4ảnh960×540 và populated960×720; từng SHA-256 nằm trong `390-byte-parity.json`.

Đã trích nguyên đoạn INPUTS từ `docs/G9FU_GPU.md`, chạy kiểm đầu vào qua khóa:

```sh
node tools/qa/gpulock.mjs run --gpu dgpu -- node /work/evidence/G9FUFUFUFUFUFU/gpu/host-inputs.mjs
```

Exit1 tại `Missing host input: assets/lechan.glb`. Kiểm kê xác nhận thiếu cả `assets/lechan.glb`, `assets_lite/lechan.glb`, `audit/herokit_keep_v1.json`, `/dev/dri`, `/dev/nvidia0`, `/dev/nvidiactl`. Driver trích từ tài liệu đạt `node --check`; driver chụp4ảnh và diag chưa chạy, chưa có ảnh GPU để xem. Summary giữ `hardwareProof=false`, `gpu.status=PARTIAL`; không sinh ảnh thay thế. Log và mã trích ở `gpu/` trong bằng chứng.

Không có đường chạy host từ hp-box. Lệnh phone trên host chưa thực hiện; `phone.host` chuyển kết quả hiện tại thành `status: NOT_RUN`, `source: 'not-run'`, `executed: false`, không giữ PASS từ lời reviewer như một kết quả mới. Báo cáo reviewer cũ vẫn có trong snapshot summary trước lượt. Kết quả local thực tế được ghi `phone.source: 'box-run'`, Chrome/log/ảnh đầy đủ. Recorder trong `docs/G9FU_GPU.md` vẫn sẵn cho lượt host thật để ghi `source: 'host-run'`; chỉ sau GPU4ảnh + xem ảnh + diag đạt mới được bật hardwareProof.

TAP, exit code, audit browser, so byte và kiểm input được ghi dần vào bằng chứng. `validation.json` tổng hợp kết quả; `jobs-out/G9FU/summary.json` trỏ tới tệp thô tương ứng. Không cài dependency hoặc thêm asset. `git diff --check` đạt.

STATUS: PARTIAL — polish desktop, ảnh mới và test trong hộp đạt; GPU4ảnh/diag còn thiếu GPU/GLB/herokit, phone host chưa chạy vì host không truy cập được.
