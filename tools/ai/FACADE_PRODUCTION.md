# Nhóm A sản xuất + nhóm B mẫu — 24/10/2026

Hiệu chỉnh màu sau sản xuất: xem [GATE.md](../../GATE.md). Thử S×1,6/V^0,75 cải thiện ba chỉ số màu trên đúng 200 góc, nhưng A/B nhanh khối nhà chưa đạt cổng không tụt; **giữ nguyên PNG 47ec943**. Công cụ offline `tools/qa/color_facades.py` đọc một thư mục nguồn bất biến và xuất hai RGB PNG sang thư mục khác (`--saturation 1.6 --gamma .75`, cần Pillow/numpy/zopfli), giữ mask và vị trí pixel, kiểm byte/lossless trước khi xuất. Không dùng đầu ra đã chỉnh làm nguồn lần tiếp theo; không áp dụng bản thử khi tái đóng gói atlas.

Tiếp nối pilot `3542400`, chủ dự án đã duyệt làm tiếp. Không push/phát hành.

## Ảnh và nguồn gốc

- A: Batch `batch_6adbadd164888190ab8af7cdf9bb8622`, 96/96 request thành công, 1024² medium. Duyệt đủ bốn tờ 24 ảnh: không thấy chữ lạ/logo/trục mặt đứng lệch. 12 cửa hàng có cổng đóng không đúng loại mở → loại, tạo lại bằng API thường với prompt mở cửa rõ ràng. **96 ảnh A được nhận**, tổng tạo A 108 ảnh.
- B: Batch `batch_6adbaddc470c81909a7e6d4e6998f07d`, 8/8 tờ 1536×1024 medium; mỗi tờ nam và nữ, mỗi người trước/nghiêng/sau. Hải Đăng bản đầu có sóng cuộn chưa đúng yêu cầu → thay bằng một tờ có nét sóng nhẹ. **8 tờ B được nhận**, tổng tạo B 9 tờ. Phượng Đỏ: chùm hoa đỏ, lá kép nhỏ; giày/đồ không dấu thương hiệu. Đây là concept, chưa tích hợp trang phục vào game.
- Tất cả là nội dung tự sáng tác từ chữ, không ảnh tham chiếu, không ảnh Google. Model đã duyệt `gpt-image-2.5-sunburst`; guardText/BANNED và sổ trần $40 dùng lại.
- **117 ảnh/tờ đã tạo, 104 nhận, 13 loại và thay**. Không có request tạo ảnh HTTP lỗi. Một tiến trình thay shop bị khóa ngân sách trước khi gọi API; chạy lại đúng ảnh thiếu, không nhân đôi request. Script thay shop bỏ qua ID đã có ảnh.

| Khoản | USD theo usage |
|---|---:|
| A Batch 96 | 0.671390 |
| B Batch 8 | 0.045075 |
| 12 shop và 1 Hải Đăng thay qua API thường | 0.180055 |
| Phiên này | **0.896520** |
| Cộng dồn sổ, gồm trước phiên | **1.147075** |

Giá dùng đúng sổ đã duyệt: Batch output $15/M, input $2.5/M; API thường $30/M và $5/M. Đây là tính từ usage, không phải hóa đơn đối soát. Hai reservation Batch đã kết toán; không gửi lại lô đang chờ.

Hồ sơ ngoài repo:

- `C:/Users/Admin/hp-world-work/imga/A_prompts.jsonl`, `batch-A/`, `replacements-A/`, `A_review.json`, `A_modules.json` (crop, mask counts, SHA256 nguồn); `final-A/` đủ 96 ảnh.
- `C:/Users/Admin/hp-world-work/imgb/B_prompts.jsonl`, `B_final_prompts.jsonl`, `B_review.json`, `batch-B/`, `replacements/`, `final/` đủ 8 tờ.
- Prompt/usage/USD thực gửi còn trong `C:/Users/Admin/hp-world-work/openai/spend.jsonl`.
- Bốn tờ xem: `imga/A_contact.jpg`, `imga/A_compare.jpg`, `imga/A_modules.jpg`, `imgb/B_contact.jpg` dưới thư mục `C:/Users/Admin/hp-world-work/`.

## Atlas dùng trong game

96 ảnh là quỹ tuyển offline. **29 ô tầng trên** phù hợp kiến trúc được chọn, không biến 96 ảnh thành 96 material. `select_facades.py` ghi tên ô/crop/khung kính duyệt; nhà hai tầng chỉ lấy riêng tầng trên. Những ô không có nguồn tương đương (đang xây, cây leo, kho, mái, chi tiết) giữ thủ tục. Các ô trệt/biển giữ thủ tục để chữ chung, SIGN_EXT và hình học lỗ cửa không lệch.

`pack_facades.py` xử lý tường sáng trung tính (M_WALL 255), màu cửa chớp/lan can giữ gốc (M_KEEP 128), kính chắc chắn trong vùng duyệt mới M_GLASS 191. Vùng tối/sắt/không chắc chắn giữ màu, tránh làm phát sáng. Tường giữ độ sáng trung bình ≥0,85 cả full/lite. Mép gutter 10 px full/5 px lite khớp RGB và mask; kiểm cả cột shader lấy mẫu x3/−4, không chỉ hai cột ngoài. Kính/tường không dùng alpha ảnh để vận chuyển: PNG RGB và PNG mask đều opaque, mask lưu giá trị trong kênh đỏ. Mỗi tile lật dọc một lần để khớp DataTexture; manifest `flipY:false`.

| TIER | Kích thước | RGB + mask + manifest tải thêm | RGBA GPU trước mip | Gồm mip WebGL2 |
|---|---|---:|---:|---:|
| 2–3/full | 2048×3584 | **2,285,946 B / 2,18 MiB** | 28 MiB | 37⅓ MiB |
| 0–1/lite | 1024×1792 | **701,933 B / 0,67 MiB** | 7 MiB | 9⅓ MiB |

Giữ **112 ô vật lý**, tên/chỉ số và một DataTexture/material hiện có; không thêm mesh/program/draw call. Chỉ atlas đã tuyển được phát hành, không ảnh gốc. `fabricAtlasInfo().cells` cũ đếm 115 tên vì có ba bí danh; số ô vật lý vẫn 8×14. WebGL1 giữ nhánh không mip sẵn có.

Worker và đường sync dùng cùng loader. Kiểm kích thước, index, mask, opacity và ô trùng trước khi sửa pixel; sai/tải lỗi/quá 10 giây thì trả nguyên atlas thủ tục. Decoder trả muộn không được sửa buffer đã chuyển cho main. `?facadeImages=off` là đối chứng và không gọi manifest. Pages chỉ thêm đúng năm tệp assets/facades trong allowlist.

## Tái lập và kiểm

`prepare_ab.py` sinh prompt UTF-8; `oa_image_batch.mjs` submit/poll như pilot. Không submit lại state cũ. `replace_shops.py` chỉ tạo ID thiếu; duyệt ảnh trước khi `select_facades.py` → `pack_facades.py`. Bản thay Hải Đăng dùng prompt UTF-8 riêng trong thư mục imgb. `serve_ab.py 9802` phục vụ worktree, mượn GLB đã duyệt ở pages/dist nếu worktree không có; không sửa GLB hay lấy asset ngoài nguồn đã ghim.

`verify_ab.py dgpu` và `verify_ab.py igpu`: mỗi slot lần lượt shoot 8 góc, diag, perf giao thông bật, probe atlas/tải HTTP/ngày đêm, tour. Mọi Chrome dùng gpulock. Cặp trước/sau cùng GPU/tier/camera; full RTX4060 TIER3, lite Radeon890M TIER1. Tệp log/JSON/PNG ngoài repo dưới imga. `contact_ab.py` ghép 8 hàng × 4 cột (hai GPU × trước/sau).

Kiểm mã: syntax Node/Python; **79/79** tests/pages + wave7 + Batch pass. Tests Pages nay kiểm chính cổng `HPW_NO_DEPLOY=1` (thoát 9) nếu được kế thừa; không xóa cổng để chạy stub đăng nhập. Water BFS và check_assets đạt. Hai lượt review độc lập tìm ra deadline loader và đường nối mask lite; đã sửa và kiểm lại.

Diag full TIER3/RTX4060 và lite TIER1/Radeon890M đều **0 lỗi JS, tất cả thực thể OK**. Tám góc phố trước/sau × hai GPU nằm trong A_compare. Tour **27 full + 27 lite**, cả hai NO JS ERRORS, đã xem contact và ảnh đêm; không thấy lỗi đường nối, chữ sinh từ ảnh hay vật nổi do atlas. Viền lan can trắng sáng ở góc đêm full đã có trong bản nền: chụp riêng `probe-before-dgpu.night.png` với `facadeImages=off` xác minh cùng hiện tượng, không phải mask mới.

Perf `tools/perf.mjs` (5 góc, giao thông bật, trung bình các góc, cùng GPU/tier):

| GPU/tier | FPS trước → sau | p95 khung trước → sau | hpReady trước → sau |
|---|---:|---:|---:|
| RTX4060/T3 full | 60,10 → 60,00 | 18,48 → 18,46 ms | 7,876 → 6,258 s |
| Radeon890M/T1 lite | 60,16 → 60,18 | 18,26 → 18,00 ms | 7,118 → 6,852 s |

FPS kẹp 60 Hz; chênh nhỏ là nhiễu, không kết luận tăng tốc. Không thêm đường vẽ theo cấu trúc (cùng geometry/material/shader/DataTexture). Counter full từng khung giảm ~82–111 call ở ba góc do khác nhịp shadow pass, không diễn giải là tối ưu geometry; lite lệch −2..+1 call do giao thông. Heap không ép GC: perf full 512→778 MB, lite 381→379 MB; lượt shoot full 513→574 MB, lite 389→380 MB. Đây là snapshot dao động, không suy ra bộ nhớ giữ lâu; decode RGB/mask có bộ đệm CPU tạm trong worker rồi worker bị terminate. VRAM atlas giữ nguyên theo kích thước, không thêm texture GPU.

Probe HTTP xác nhận 200 cho manifest và đúng hai PNG của từng tier; `fabricAtlasInfo().how` đều chứa `images`, không phải fallback. Full/lite worker ở lượt probe hoàn tất 6602/3769 ms trong điều kiện máy bận; deadline dự phòng là 10 s. Tải thêm đo bằng byte response thực: 2,285,946/701,933 B.
