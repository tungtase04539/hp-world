# Bộ ảnh C–E — bàn giao để nối sau

Nhánh `imgc`, gốc `dot3` (`00fe12b`). Không thay mã chạy game, không push, không phát hành. Ảnh nặng được giữ tại `C:/Users/Admin/hp-world-work/imgc/final/`; manifest, toàn bộ câu lệnh và công cụ tái tạo nằm trong commit này. Không có ảnh tham chiếu bên ngoài gửi lên API. Các gương mặt, trang trí, thiết kế phương tiện và tình tiết minh họa được tự sáng tác; tên địa danh giữ nguyên.

## Phạm vi

| Nhóm | Nội dung | Số ảnh |
|---|---|---:|
| C | 8 biểu tượng nghề, 14 dấu hộ chiếu, 14 biểu tượng POI, 2 minh họa sổ/nhập môn, 3 khung UI | 41 |
| D | 11 chân dung NPC, 9 cảnh truyện, 8 thẻ nghề | 28 |
| E | 5 phương tiện × 4 tầng, 5 bảng vật liệu/đèn mỹ phẩm | 25 |

Nền trong suốt được yêu cầu trực tiếp trong API cho biểu tượng, dấu, khung và chân dung; công cụ đóng gói kiểm tra có pixel alpha bằng 0. Cảnh truyện dùng đồ vật và ghế trống để tránh lệch nhận diện NPC giữa ảnh. Tên NPC và tiêu đề được giữ trong dữ liệu, không in lên ảnh chân dung/thẻ.

## Nguồn chuẩn đã đối chiếu

- N1: `char/N1_SPEC.md`, `char/n1v3.md`, ảnh concept `char/concept/*sunburst*.png`: bán tả thực cách điệu, tỷ lệ và khuôn mặt tự nhiên, màu đỏ/kem/hải quân. Chân dung là diễn giải 2D theo hệ thẩm mỹ này, không phải ảnh render xác minh từ GLB N1.
- Đợt 3: `dot3q/story_wt/js/shared/quest3_catalog.js`, `content/dot3q/{npcs,main,passport,jobs}.json`, `docs/multiplayer/TRUYEN_3_CHUONG_v2.md` ở nhánh `dot3q-story`. Ảnh không tự bật nội dung reviewed thành live.
- Xe2: `xe2/wt/js/vehicles.js` (nhánh `xe2`): `motorbike`, `cyclo`, `boat`, `bike`, `car`; vật liệu màu/vertex color/thủ tục, chưa có hợp đồng UV skin. Vì vậy E gồm concept và mẫu vật liệu; không tạo texture giả có vẻ sẵn dùng nhưng không khớp UV.

## Đề xuất nối game

1. Đặt một registry ảnh chỉ đọc theo `kind` + `key` trong `CDE_manifest.json`. Giữ nguyên các ID nghề/NPC/địa danh đã lưu. Nạp chậm ảnh màn hình hiện tại, không preload cả 94 ảnh.
2. C: biểu tượng nghề gắn `JOB_IDS`; dấu gắn `PASSPORT_IDS`. Tên địa danh và tooltip VI/EN vẫn lấy từ dữ liệu game. Dấu chỉ hiển thị sau khi server xác nhận; ảnh không quyết định mở khóa. Icon POI gắn loại địa điểm, không suy vị trí từ hình. Khung nên dựng CSS từ concept hoặc xác định vùng 9-slice sau khi duyệt; không kéo méo nguyên ảnh vuông.
3. D: chân dung gắn `NPC_IDS`, giới hạn hiển thị `sau_bien3` theo cờ hiện có. Cảnh `1_1`…`3_3` gắn `story.1.1`…`story.3.3`, hiển thị trong sổ khi đạt bước đã xác thực. Giữ mô tả ảnh và chữ hội thoại bằng HTML để hỗ trợ đọc màn hình/dịch. Thẻ nghề có vùng trống để UI tự vẽ tên và điều kiện mở.
4. E: ánh xạ tầng `thuong/kha/vip/daigia` vào bảng màu + vật liệu mỹ phẩm, không đổi tốc độ, collider, chỗ ngồi hay mức kiểm máy chủ. Xe2 hiện dùng `kitMaterial`/màu đỉnh: cần API màu/phụ kiện riêng, không thay texture toàn atlas chung. Đèn điểm thật và clearcoat phụ thuộc TIER; dùng vùng emissive nhỏ cho máy yếu.
5. Chỉ tạo texture skin khi xe2 có UV ổn định và mặt nạ body/trim/lamp; lúc đó bake riêng albedo, roughness, metallic và emissive, có padding chống rò mip. Bảng `E_fx_*` là tham chiếu vật liệu, không phải UV atlas.
6. Trước khi nối: duyệt tên dấu ở kích thước sử dụng, khuôn mặt theo N1 cuối cùng, độ rõ icon 32/48 px và tương phản chữ. Chạy kiểm assets nếu đưa ảnh lên nhánh lưu tài sản, sau đó QA giao diện mobile/desktop. Việc này chưa nằm trong đợt tạo ảnh.

## Tái lập và chi phí

```powershell
python tools/art/prepare_cde.py
node tools/ai/oa_image_batch.mjs prepare --input docs/art/CDE_prompts.jsonl --out C:/Users/Admin/hp-world-work/imgc/batch-cde-new
# submit chỉ với thư mục mới: không gửi lại batch đã có để tránh tính tiền hai lần
node tools/ai/oa_image_batch.mjs submit --input docs/art/CDE_prompts.jsonl --out C:/Users/Admin/hp-world-work/imgc/batch-cde-new
node tools/ai/oa_image_batch.mjs poll --out C:/Users/Admin/hp-world-work/imgc/batch-cde
# Chạy riêng lượt tạo bù đã duyệt; bỏ qua ID có hồ sơ hoàn tất:
node tools/art/regenerate_cde.mjs
python tools/art/package_cde.py
```

`oa_image_batch.mjs` và `oa_image_budget.mjs` được lấy từ nhánh `imga` đang có sổ giữ chỗ an toàn. Bổ sung truyền `background` cho ảnh alpha; model dùng đúng cấu hình đang hoạt động của dự án `gpt-image-2.5-sunburst`, 1024² high. Không sử dụng công cụ bulk cũ vì cách cộng dòng reserve/settled không đúng. Sổ nguồn chung `openai/spend.jsonl`: reserve còn mở là nghĩa vụ chi, settled chỉ đóng giữ chỗ; chỉ dòng usage/image mới tính tiền thực. Trần chung công cụ 40 USD; tổng giữ chỗ C–E ban đầu 11,735 USD, không vượt trần riêng 25 USD.

Kết quả thực chi, SHA-256, kích thước, nền alpha và nguồn từng ảnh nằm trong `CDE_provenance.json` sau khi đóng gói; nhận xét duyệt ảnh và lần tạo bù nằm trong `CDE_review.json`. Các tờ `C_contact.jpg`, `D_contact.jpg`, `E_contact.jpg` nằm ngay thư mục `imgc/` ngoài worktree.

Không dùng GPU, Meshy, Blender hoặc Chrome trong quy trình ảnh này. Tờ xem nhanh được dựng bằng Pillow trên CPU. Không khởi động server hay trình duyệt.

## Kiểm duyệt

Kết quả chốt: **94 ảnh được giữ, 101 ảnh đã tạo gồm 7 ảnh thay thế; 50 ảnh alpha thật**. Chi thực **2,884750 USD** (Batch 2,512455 + lượt bù 0,372295). Sổ ảnh chung khi chốt là **4,464390 USD**, không còn reserve mở; đây là số cộng từ bản sổ hiện có, không dùng ước lượng ~5 USD trong đề bài. Trần riêng 25 USD và trần chung 40 USD đều được giữ. Ổ C còn trên 60 GB.

Duyệt thủ công cả ba tờ tổng, bốn tờ dấu phóng lớn và các tờ concept xe phóng lớn. Tạo bù có mục tiêu cho 7 ảnh: 4 icon bản đồ quá nhiều chi tiết, 1 cảnh ga lệch bối cảnh, 1 xích lô có bánh phụ sai và 1 thuyền có xe kéo/chữ nhỏ thừa. Bản loại nằm trong `imgc/rejected/`, nguồn tạo bù và lý do nằm trong `CDE_replacements.json`. Bốn icon thay thế đã kiểm ở 48/64/96 px (`C_icon_sizes.jpg`).

Các ảnh được duyệt ở cấp concept/UI art; không khẳng định là ảnh đo kiến trúc thật, thiết kế cơ khí để chế tạo hay texture UV đã thử trong game. Chữ trên thẻ/hội thoại luôn nên được UI vẽ bằng văn bản thật; dấu mực có tên địa danh trong ảnh, kèm tên HTML khi nối. Bố cục/silhouette xe giữa các concept có biến thể: chỉ lấy màu, hoa văn và chất liệu làm tham chiếu khi chuyển sang mô hình xe2 cố định.
