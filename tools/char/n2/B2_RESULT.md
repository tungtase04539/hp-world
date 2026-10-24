# B2 — 8 bộ N2, cách B

Chủ dự án chốt **cách B ngày 24/10/2026**, thay lựa chọn C của A3. Đã làm đủ Phượng Đỏ, Hải Đăng, Long Vân, Ánh Trăng Biển, Phố Cảng, Công Sở, Tết, Trung Thu; mỗi bộ có nam/nữ và full/lite. Phượng Đỏ B là bản chính, dựng lại từ texture đã mua ở A3. Không dựng lớp áo rời.

## Dữ liệu và chất lượng

- **32 GLB: validator 0 lỗi / 0 cảnh báo**. Mỗi nhân vật giữ **29.900 tam giác, một skin 24 xương, 10 clip riêng giới** của snapshot A3; lite chỉ giảm texture xuống tối đa 1024, không giảm hình học hoặc cắt clip.
- Retexture chỉ cung cấp PBR. Kiểm multiset tam giác UV trước khi chuyển vật liệu; tọa độ, normal, UV, joint/weight, node/skin và mọi mảng thời gian/giá trị animation được đối chiếu chính xác với N1. Không dùng mesh/rig trả về từ API.
- Dùng lại quy tắc A3: bảo vệ đầu/cổ/bàn tay có tổng trọng số xương danh tính **>0,30** ở bất kỳ đỉnh nào của tam giác. Các tam giác đó giữ material/texture N1. Full giữ nguyên byte ảnh PBR gốc; lite dùng bản PNG giảm độ phân giải của chính ảnh đó.
- Đóng gói lại bufferView để bỏ ảnh cũ không còn dùng, không xuất lại rig/clip qua Blender. Full **39.470.040–48.437.336 byte**, tổng **703.673.392 byte**; lite **10.727.840–13.010.348 byte**, tổng **189.294.128 byte**.

Giữ nguyên dáng N1 là ràng buộc chủ dự án đã chọn. Phượng Đỏ và Tết dùng đỏ/hoa văn khác nhau; Hải Đăng ngà/xanh hải quân; Long Vân ngọc-ngà/vàng nhạt; Ánh Trăng Biển xanh bạc; Phố Cảng đỏ gạch/than; Công Sở be/xanh ghi; Trung Thu vàng/xanh đêm. Hoạ tiết Long Vân/Hải Đăng khá nhẹ và lưng một số bộ đơn giản hơn concept. Mép cổ N1 được giữ cùng vùng đầu/cổ, nên có thể còn mảng đỏ/xanh cổ áo nền. Không có tà/choàng/phụ kiện theo silhouette concept. Đề xuất thay dáng đã ghi riêng, **chưa làm**.

## Bàn giao

- `C:/Users/Admin/hp-world-work/char/n2_all_contact.jpg`: 8 hàng × nam/nữ × chính diện, 3/4, bên, sau, cận mặt; 80 ô, bản full.
- `C:/Users/Admin/hp-world-work/char/n2_all_contact_lite.jpg`: 80 ô bản lite trên Radeon 890M.
- `C:/Users/Admin/hp-world-work/char/n2_<key>_dong_tac.mp4`: 8 video, mỗi video nam/nữ cạnh nhau, **Walk / Run / Wave**, 6 giây, 960×720, 12 fps. Đây là khung từ animation thực, không phải slideshow. Mọi clip đầy đủ vẫn nằm trong GLB.
- Asset và báo cáo chi tiết: `C:/Users/Admin/hp-world-work/char/n2_b2/` (`assets/n2/`, `assets_lite/n2/`, `validation.json`, `build_audit.json`, `review/`, `QA_SUMMARY.json`). Archive API, task receipt, URL ký và ledger chỉ nằm ngoài Git.
- [wardrobe.json](wardrobe.json): ID/chủ đề, hai giới/hai tier, SHA asset local, ràng buộc chỉ mỹ phẩm/tiền trong game. Độ hiếm, giá, trọng số quay để `null` vì chưa có đặc tả N3; không tự đặt kinh tế. [B2_INTEGRATION.md](B2_INTEGRATION.md) ghi đề xuất nối B1/N3 và các khác biệt dáng.
- Asset nặng chỉ được commit ở nhánh **assets-storage local**, SHA `5394109978bc780cf04b5a8e79acee4865b9ae86`. Nhánh mã giữ công cụ/catalog/báo cáo, không chứa GLB hoặc MP4. Không đổi `ASSETS_SHA` game, không bật production/UI, không push/phát hành.

## Chi phí

**140 credit mới** = 14 retexture thành công ×10. Phượng Đỏ dùng texture A3 đã trả tiền, không mua lại. **163/300 credit kể cả pilot 23**, còn 137 credit; ảnh mới **0/4 USD**. Không mua rig/animation mới. Tối đa ba task của B2 đồng thời; không có reservation bất định.

## Kiểm thử và tự soi

`node --check` cho toàn bộ JS mới và script nội tuyến preview; **36/36 test B2**, không skip. Pages + wave7: **70/70 pass, 0 fail, 0 skip** sau khi khôi phục tệp dữ liệu audit từ HEAD. `node tools/check_assets.mjs` đạt cho asset game đang ghim; test B2 kiểm riêng đủ 32 blob đúng SHA catalog trên assets-storage local.

Đã xem ảnh full trên **RTX 4060/TIER 3** và lite trên **Radeon 890M/TIER 1**, đủ 8 bộ mỗi adapter, 0 lỗi preview JS. Cảnh cặp nhân vật khoảng **16,7 ms/khung** trong phép đo requestAnimationFrame giới hạn nhịp hiển thị. Diag game **full/TIER 3 và lite/TIER 1 đều 0 lỗi JS, exit 0**; cả hai lượt diag cuối dùng Radeon 890M (full ép chất lượng bằng `b2_diag.sh full-igpu`) để sử dụng GPU đang trống. Không gọi số đo iGPU là RTX và không suy ra FPS tối đa từ phép đo này.

Đã tự soi một lượt và sửa một lượt: bỏ skip khi thiếu artifact bắt buộc; sửa bộ xem để kiểm clip riêng giới mà không đòi clip đó ở giới kia; sửa luồng sinh catalog để giữ Unicode tiếng Việt; khôi phục tệp audit herokit từ chính HEAD của worktree trước khi chạy lại diag. Không thay world/gameplay để xử lý lỗi QA.

Điểm giới hạn: clip/skeleton kế thừa N1 gồm các chuyển động ngồi/điện thoại không kèm đạo cụ; không chỉnh ground contact hoặc va chạm nguồn. Chỉ số validator không chứng minh chất lượng thẩm mỹ hoặc loại bỏ các lỗi có sẵn ở N1. Perf của trang cặp nhân vật là cảnh riêng, không phải FPS của cả game hoặc thử tải nhiều người.

Số đo full/lite, adapter thật, hash và kết quả teardown cuối cùng nằm trong [B2_EVIDENCE.json](B2_EVIDENCE.json); mọi Chrome/server do B2 mở được đóng trước khi bàn giao. GPU/Chrome chỉ chạy từ `.sh` qua `tools/qa/gpulock.mjs`, cổng 9588/9589.

## Tái lập

1. `python tools/char/n2/b2_references.py`; `node tools/char/n2/b2_api.mjs` (tái dùng handle/receipt, không lặp POST bất định).
2. `python tools/char/n2/b2_build.py`; `python tools/char/n2/b2_catalog.py`; `node tools/char/n2/b2_validate.mjs`.
3. `bash tools/char/n2/b2_qa.sh full` và `lite`; `python tools/char/n2/b2_contact.py full` và `lite`.
4. `node tools/char/n2/b2_game_qa.mjs --prepare`; `bash tools/char/n2/b2_diag.sh full` (hoặc `full-igpu` khi iGPU trống) và `lite`.
5. `node tools/char/n2/b2_archive.mjs` chỉ khi cần lưu asset mới; kiểm test B2 sau khi SHA catalog đã có.
6. `python tools/char/n2/b2_report.py` kiểm video, ảnh, log, teardown và sinh bằng chứng cuối.
