# X0aFFUFUFU — host RTX 4060

**NOT RUN trong hộp:** real first-parent r160 GPU pairs, plan trên lịch sử thật, phone noise và host secscan. Kiểm khô ở [REPORT](../X0aFFUFUFU_REPORT.md) không thay cho nghiệm thu host.

## Đầu vào phải có trên host

Checkout hộp chỉ có `f7d488f` (`base`). Hai tài liệu X0aFFUFU và `tools/qa/gfx/x0a_pairs.mjs` không được cấp. Host dùng lại runner/tài liệu gốc và lịch sử Git có merge X0a; không lấy base phẳng hoặc r160 tái dựng làm first-parent thật. Kiểm `merge^1` thực sự dùng revision160, candidate là cây noibo có sửa X0aF, và ghi SHA của cả hai trong plan.

`x0a_capture.mjs` đã được gắn vào `x0a_shots.mjs` hiện có, **chưa được xác nhận tích hợp vào runner `x0a_pairs.mjs` gốc**. Khi có lại runner, kiểm capture path của nó dùng cùng guard và lưu projection; chạy lại fixture sau tích hợp. Probe mới chỉ kiểm khả năng updateHorizon, không gọi hàm đó hoặc thay thế policy horizon trong capture gốc. Không tự nhận phần này là đã chạy r160 thật.

## Cặp GPU first-parent thật

Trên host có đủ đầu vào, chạy theo đúng thứ tự:

```sh
node tools/qa/gfx/x0a_pairs.mjs --merge 5fc85b08 --plan
node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/qa/gfx/x0a_pairs.mjs --merge 5fc85b08 --run
```

`5fc85b08` là merge X0aFFUFU thật trên noibo (runner `x0a_pairs.mjs` đã có sau merge). Đây là lệnh bàn giao, không phải lệnh đã chạy trong hộp. Giữ khóa tới khi mọi browser của lượt đóng; chụp tuần tự. Dùng cây asset **FULL**, chế độ **exact**, tuyệt đối không alias full→lite. Xem lựa chọn asset/exact trong runner gốc/plan; hộp không bịa thêm cờ CLI cho runner chưa có.

Plan cần ghi RTX 4060 thật (`__hp.gpu` và renderer), T2/T3, toàn bộ24id từ `tools/qa/views_std.json`, cả10h/21h: **96 cặp raw**, noise r160 fresh reboot độc lập cho mỗi tier/giờ/view. Cùng camera/projection, seed game160/engine160, clear weather, timefreeze, viewport640×360/DPR1, MSAA0, bộ asset và trạng thái NPC giữa các vế. Giữ raw mean≤1/p95≤3, noise mean<1; không trừ noise. Camera và projection phải khớp trong `1e-6`; ghi riêng nguyên nhân `projection differs`, không quy cho shader.

Lưu plan, SHA, thông số, boot/snapshot, cảnh báo degraded, HTTP/requestfailed/assetFetch cuối cùng, PNG và ΔE từng cặp. Capture degraded hoặc thiếu projection không được pass. Exact không được có asset cần thiết 404; thiếu GLB/horizon/audio là lượt thiếu đầu vào. Không coi `complete`/`compileClean` riêng lẻ là asset đầy đủ. `x0a_shots.mjs` vẫn ép SwiftShader và chỉ nhận tier1/3: không chạy nó nguyên trạng trên host để nhận là GPU T2/T3.

## Dòng kế hoạch phone bổ sung

**Phone noise r160 A→r160 B: NOT RUN; hai browser mới tuần tự, cùng RTX4060/gpulock, full assets exact, viewport844×390/DPR1, touch/mobile, tier1,21h, `cam_spawn` nguyên tọa độ trong views_std, clear/timefreeze, seed game160/engine160, MSAA0; ẩn player, traffic walkers và mọi NPC (NPC4, NPC cũ, người tĩnh) trước mỗi capture, kiểm không còn người hiện; ghi ảnh canvas và UI riêng, raw mean/p95 và noise mean<1, cùng camera/projection `1e-6`.** Đây là cấu hình dự kiến theo phone X0aF có sẵn; đối chiếu lại điều kiện phone trong X0aFFUFU gốc khi có tài liệu đó, ghi rõ cấu hình chốt trước khi đo.

Hai boot phải cùng mọi điều kiện nêu trên. Không dùng noise desktop hoặc tier khác; không chỉ ẩn player/traffic rồi nhận là đã ẩn NPC4. Ghi số node/root đã ẩn và kiểm ảnh thật. Hai ảnh phone X0aF cũ có NPC khác vị trí, không được đổi tên thành phone noise đạt. Không có lệnh phone cụ thể trong bàn giao này vì CLI runner gốc chưa được cấp.

## Tour / ảnh cũ / tùy chọn secscan

**Không dùng box T3 screenshots làm aesthetics evidence.** Chúng thiếu body N1 (`assets/n2s/N1_body_male.glb`), `assets/horizon/land.png`, audio, và dùng alias full→lite; chỉ giữ làm chẩn đoán lịch sử. Lượt này không chụp ảnh game hoặc dùng tour làm visual evidence. Nếu host chọn dùng tour, re-aim và kiểm trực tiếp sáu id **market, port, thcsnq, thcstp, rap78, bvviettiep** rồi mới dùng ảnh để nghiệm thu; không sửa góc chỉ để làm đẹp số ΔE.

Tùy chọn host secscan: chỉ xem xét allowlist URL nguyên văn `https://html.spec.whatwg.org/multipage/canvas.html#concept-canvas-will-read-frequently` trong cảnh báo Canvas2D `willReadFrequently`. Không whitelist toàn miền hoặc bỏ kiểm request lỗi/console khác. Không sửa cấu hình host trong hộp này.

STATUS: PARTIAL
