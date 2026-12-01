# Nhóm A: mặt tiền — pilot 24/10/2026

- 12 ảnh tự sáng tác, không ảnh tham chiếu. Prompt: `tools/ai/prompts/facades-pilot.jsonl`; bản làm việc `C:/Users/Admin/hp-world-work/imga/prompts.jsonl`.
- Ảnh gốc: `C:/Users/Admin/hp-world-work/imga/samples/`; contact: `../samples-contact.jpg`; A/B: `../compare.jpg`.
- Mẫu dùng API thường qua `oa_image.mjs`, sunburst, medium, 1024²: 439 token ảnh/ảnh; tổng **$0.166325**. Sổ cộng dồn kể cả hai ảnh trước: **$0.250555**. Đây là tính từ usage và bảng giá, không phải hóa đơn đối soát.
- Có đủ 8 loại nhà (nhà ống 2–5 tầng có 4 biến thể; cửa hàng 2 biến thể). Lỗi pipeline PowerShell→Python làm dấu biển thành `?` trước khi gửi API; không quy lỗi này cho mô hình. Danh mục đã sửa UTF-8, prompt thực gửi giữ trong sổ và `imga/prompts-used-pilot.jsonl`. Vài ảnh tự thêm chậu cây, khoảng trắng, bóng ban công. Chưa đạt làm texture nguyên ảnh. Không sinh lại để tiết kiệm; cắt/loại vùng cây, vẽ biển chung bằng canvas hiện có, bỏ toàn bộ chữ/nhãn sinh từ mô hình.

## Công cụ Batch

```powershell
node tools/ai/oa_image_batch.mjs prepare --input C:/Users/Admin/hp-world-work/imga/prompts.jsonl --out C:/Users/Admin/hp-world-work/imga/batch-pilot
# Chỉ chạy submit sau bước mẫu, KHÔNG submit trong phiên này:
node tools/ai/oa_image_batch.mjs submit --input prompts.jsonl --out batch-run-01
node tools/ai/oa_image_batch.mjs poll --out batch-run-01 --wait
```

`prepare` không gọi API. `submit` upload `/v1/files` purpose=batch rồi `/v1/batches`, endpoint `/v1/images/generations`, 24h. State giữ batch ID; poll tải output/error JSONL và ảnh, ghi full prompt + usage + USD vào sổ nguồn gốc. Không tự retry submit khi mạng mơ hồ: dùng reservation metadata để đối soát trước. Nếu khóa ngân sách còn sau crash, kiểm PID và đối soát API trước khi gỡ khóa. Trạng thái reservation chưa rõ vẫn tính vào trần.

`oa_image_budget.mjs` dùng chung với API thường: khóa độc quyền trước giữ chỗ, cộng sổ cũ và mọi lô chưa kết toán; chặn >$40. Giá Batch output $15/M, input text $2.5/M; thường $30/M và $5/M. Giữ chỗ bảo thủ 8192 output token/megapixel + tối đa một token/byte prompt; chỉ sunburst với size cụ thể, low/medium/high. Usage thật giải phóng phần giữ chỗ thừa. Không đoán chi phí của dòng sổ lỗi/không có usage. Đây là ước lượng bảo thủ trước gọi API; phải đối soát nếu nhà cung cấp đổi tokenization/giá. Không hỗ trợ image input trong công cụ này.

Nguồn chính thức kiểm tra: https://developers.openai.com/api/docs/guides/batch và https://developers.openai.com/api/docs/models/gpt-image-2.5-sunburst . Không có lô trả phí nào được gửi trong pilot; đường submit/poll chưa được kiểm thử live.

## Thử atlas và tái lập

`python tools/ai/facade_pilot.py` cắt 3 ảnh tube2/3/4 thành tầng trên 256², blend 16 px ở hai mép về cùng giá trị, xuất RGBA lật dọc + ảnh lặp 3 lần, manifest crop ngoài repo. Đây là thử kỹ thuật; blend có thể tạo nhòe mép, chưa thay cho duyệt seam thủ công.

```powershell
git apply tools/ai/facade_pilot.patch
python tools/ai/facade_pilot_serve.py
# terminal khác; shoot tự lấy gpulock:
node tools/qa/shoot.mjs --port 9801 --views C:/Users/Admin/hp-world-work/imga/views.json --out C:/Users/Admin/hp-world-work/imga/after --traffic off --settle 3000 --qs '&facadePilot=imga'
# sau khi chụp:
git apply -R tools/ai/facade_pilot.patch
```

Patch chỉ dùng local, không bật mặc định. Thay U_SHUT0/U_BALC0/U_SLIDE0 ngay trong texture atlas; không thêm mesh/material/draw call. Chụp trước :9800, sau :9801; 4 view đầu views_std, TIER3/ANGLE Radeon890M, full, traffic off, cùng gpulock. Cả hai có sẵn lỗi thiếu flowerbed_a.glb và lechan.glb. Có tải đủ 3 module (HTTP200); khác biệt phố nhỏ vì chỉ thay 3/112 ô. Không kết luận cải thiện chất lượng toàn phố/performance từ 4 góc này. Mask thử M_KEEP=128 toàn ô giữ màu; chưa có sáng kính đêm hay nhân màu tường. Runtime đã trả về bản gốc sau chụp.

## Đề xuất hàng loạt (chưa chạy)

Nhóm A **96 ảnh gốc** = 8 kiểu ×12 biến thể (phân bổ nhà ống theo 2–5 tầng, shop theo biển chung). Tính 12 mẫu hiện có là nghiên cứu nên dự trù tối đa 96 ảnh mới, chia 3 lô 32; ở usage medium đo được **$0.6653**, cộng 20% dự phòng = **$0.80**. Nếu tái dùng đủ 12 mẫu chỉ cần 84 ảnh mới ~$0.5821. Mức **850 ảnh cùng cấu hình** toàn dự án ~$5.8907 (20% dự phòng ~$7.07); không ngoại suy mức này sang high, ảnh lớn hoặc sửa ảnh. Chất lượng sản xuất phải duyệt từng lô; chưa có lý do tiêu hết trần $40.

Tích hợp: cắt thành bay 4 m × tầng 3.3/3.9 m, bỏ mái/chân/biển/cây khỏi module tầng; cân sáng diffuse, loại bóng baked, vẽ mask tường255/kính191/giữ128/biển64/chữ0 và kiểm ngày/đêm. Giữ ổn định tên/chỉ số 112 ô, chọn module theo kiểu nhà và bằng chứng hiện có; không đưa 96 ảnh toàn nhà vào 96 material. Chỉ nạp ảnh atlas đã tuyển, không nạp ảnh gốc trong game.

TIER 2–3 giữ 2048×3584 RGBA (28 MiB, ~37.33 MiB gồm mip); TIER 0–1 giữ 1024×1792 (7 MiB, ~9.33 MiB có mip; GL1 bỏ mip). Trần tải mục tiêu atlas PNG <=8 MiB full / <=2 MiB lite, phải đo sau đóng gói vì ảnh nhiễu nén kém. Một atlas/một material dùng lại, không tăng draw call. Nếu cần thêm biến thể ngoài 112 ô: chọn lại offline hoặc thiết kế texture array cùng shader rồi đo riêng, không tự mở rộng atlas trong bước mẫu.

Kiểm tra: node --test tests/ai/oa_image_batch.test.mjs tests/wave7_atlas.test.mjs (6 pass); syntax CLI; prepare 12 dòng; 12 request thường thành công; 4 cặp ảnh game; kiểm contact và atlas thủ công. Không push/phát hành.
