# Kiểm kê nguồn tài sản PRE-C2C — 25/10/2026

Đây là sổ đối chiếu nguồn hiện có, **không phải chứng nhận đã đủ quyền phát hành**. Duyệt nội bộ hay cho phép dùng công cụ sinh ảnh không thay thế giấy phép đầu vào. Không lấy đường dẫn Commons trong README cũ làm bằng chứng ảnh thực sự đã được dùng.

| Nhóm / tài sản | Hồ sơ nguồn, giấy phép và ghi công | Kết luận kiểm sớm |
|---|---|---|
| Đường, sông, địa danh, dữ liệu OSM | `tools/process_osm.mjs`, `js/mapdata.js`; © OpenStreetMap contributors, ODbL 1.0; https://www.openstreetmap.org/copyright | Ghi công trong Trợ giúp VI/EN và README; dữ liệu sinh không sửa tay |
| Nhà thật | `js/buildings_real.js`, `js/buildings_data.js`, `tools/process_buildings.mjs`; Overture Maps Foundation, OpenStreetMap ODbL, Microsoft ML Buildings ODbL, Google Open Buildings CC BY 4.0 / ODbL | Trợ giúp VI/EN giữ tên nhà cung cấp bắt buộc; tên nguồn dữ liệu không phải biển quảng cáo |
| Toàn cảnh xa | `content/horizon/LICENSE.txt`, `manifest.json`; ESA WorldCover 2021 v200, Zanaga et al. (2022), DOI 10.5281/zenodo.7254221, CC BY 4.0; dữ liệu địa lý OSM/Overture ODbL | Có thông báo biến đổi: đổi màu, lấy mẫu, chồng nhà/đường; Trợ giúp và README ghi công. Đã thêm liên kết giấy phép từ Trợ giúp |
| Nhà phố, mặt tiền, biển, đạo cụ, nội thất | Mã dựng thủ tục `js/lm/`, `js/interior/`, atlas trong `js/facade_atlas*`, `js/models_kit.js`; `assets/facades/manifest.json` | Nội dung dự án; bộ lọc biển từ chung và scanner kiểm phát hành. Dữ liệu quan sát không phải quyền sao chép ảnh pano; không phát hành ảnh/ghi chú kiểm nội bộ |
| GLB địa danh cũ đã gỡ vì nguồn không rõ | `js/assets.js` IP_REMOVED; release plan ghi các URL bị loại | Không phục hồi để đủ hình; GLB bị thay thủ tục không đồng nghĩa có hồ sơ giấy phép sạch |
| **`assets/lechan.glb` và bản lite** | Ngoại lệ chủ dự án trong KNOWLEDGE; còn dùng tượng Meshy từ đầu vào không rõ nguồn | **THIẾU** nguồn chính xác, tác giả, giấy phép ảnh đầu vào và quyền tái tạo tác phẩm điêu khắc. README cũ gán CC BY-SA theo ảnh Commons chưa chứng minh là đầu vào: đã bỏ khẳng định đó. Cần thay bằng tài sản có quyền hoặc hoàn tất hồ sơ trước phát hành |
| **`assets/nhahat_portrait.jpg`** (nguồn `img_bacho.jpg` đã chuyển ra ngoài repo: `hp-world-work/phaseD/art-source/img_bacho.jpg`; A1 giữ nguyên ảnh chân dung phát hành) | Manifest ghi chủ dự án chấp nhận rủi ro; dùng trong `js/lm/nhahat.js` | **THIẾU** nguồn/tác giả/giấy phép ảnh; là chân dung nhân vật lịch sử, không nhầm với NPC hư cấu. Chấp thuận nội bộ không cấp quyền ảnh. Giữ hiện trạng theo luật địa danh; chưa xác nhận sạch bản quyền |
| Nhân vật N1, trang phục N2, NPC | `js/n1_assets.js`, `js/assets.js` N1/N2_FILES; quy trình Meshy/nhân vật trong `tools/char/`, `tools/npc4/`; ảnh chọn N1 được tham chiếu ở hồ sơ D7 | **CẦN BỔ SUNG** hồ sơ đầu vào, điều khoản/quyền thương mại theo tài khoản dịch vụ và chứng cứ lưu tại thời điểm sinh. Việc dùng Meshy không tự chứng minh toàn bộ chuỗi quyền |
| Nhận diện, ảnh trang đầu, ảnh quảng bá | `docs/brand/provenance.json` (D7, hash, tham chiếu N1, model), `d7b-provenance.json` (mở rộng nền); ảnh game lấy từ dự án | Có dấu vết sinh và hash; cần chủ dự án lưu điều khoản dịch vụ/quyền tài khoản. Kiểm ảnh thu nhỏ không thấy logo trò khác hay thương hiệu kinh doanh |
| Tranh nhiệm vụ, chân dung NPC, dấu địa danh | `docs/art/CDE_provenance.json`, `CDE_prompts.jsonl`, `CDE_manifest.json`, `CDE_review.json`, `CDE_runtime.json` | Có sổ sinh/thay ảnh. NPC là nhân vật hư cấu theo nội dung dự án; không chứng minh nhận dạng khuôn mặt chỉ bằng nhìn ảnh. Cần duyệt truyện/giọng và điều khoản dịch vụ |
| Biểu tượng và UI kit | `assets/uikit/LICENSE.txt`, `docs/uikit/provenance.json`; vector tự soạn, tranh sinh theo hồ sơ | Có thông báo nguồn; “Project license applies” chưa là giấy phép công khai cho bên thứ ba. Không tự cấp giấy phép mở thay chủ dự án |
| Phông Be Vietnam Pro (WOFF2 và đường nét logo) | `assets/fonts/OFL.txt`, `assets/brand/OFL.txt`; Copyright 2021 The Be Vietnam Pro Project Authors; SIL OFL 1.1; https://github.com/bettergui/BeVietnamPro | Thông báo đi kèm bản phát hành theo manifest; không gọi phông ngoài |
| Âm mặc định | `js/audio.js`: tổng hợp WebAudio cho còi xe và các âm dự phòng | Còi procedural là đường chính; nhạc thủ tục và nhạc tệp đều im khi music OFF |
| Âm tệp production | `content/audio/manifest.json` (`production:true`, `enabledKinds: voice,sfx,ambience`), `provenance.jsonl`; 106 hồ sơ gốc CC0 tại `sfx_provenance_cc0.jsonl`, ghi công trong Cẩm nang | SFX/ambience bật theo chủ dự án 27/10. Nhạc **OFF** theo quyết định 31/10 vì chưa có bằng chứng quyền Suno; giữ file và approvedKinds. Status phản ánh bật/tắt, không tự nâng rights từ pilot thành commercial |
| Giọng NPC | 150 clip AI, đủ V05–V08/V13/V14 trong catalog; chủ dự án duyệt toàn bộ 31/10/2026 | Sáu vai bật; giữ nguyên entry/blob. Quyền nguồn giữ đúng từng dòng; cờ ASR chỉ tham khảo, không thay quyết định nghe duyệt |
| Thư viện | `lib/three.module.js` và thư viện kèm giữ chú thích license khi build; `lib/supabase/LICENSE.txt` MIT | Cổng release giữ legal comments của lib; cần giữ notices khi cập nhật thư viện |

## Phạm vi lọc tên

Biển kinh doanh dùng từ chung. `js/brands.js` là danh sách **chặn**, không phải nội dung được vẽ. Tên địa danh, nhân vật lịch sử gắn với địa danh được giữ theo CLAUDE/KNOWLEDGE. Tên nhà cung cấp trong xác thực, hướng dẫn thiết bị và ghi công giấy phép là mô tả chức năng/nguồn, không đổi thành tên giả làm sai chính sách dữ liệu.

Quét máy không OCR ảnh/texture GLB và không nhận diện người thật. Contact sheet PRE-C2C chỉ hỗ trợ quan sát ảnh đã có tại worktree; còn cần C2-C kiểm ảnh trong thế giới cuối và tài sản ở SHA ghim. Không sửa bảng băm biển hoặc mở rộng allowlist để che lỗi.

## Hồ sơ chủ dự án cần bổ sung

Với mỗi mục thiếu: đường dẫn/hash tài sản phát hành, URL hoặc ảnh gốc tự chụp, tác giả/chủ quyền, bản sao giấy phép/điều khoản kèm ngày lấy, biến đổi đã làm, chuỗi quyền ảnh → mô hình, dòng ghi công chính xác. Không đưa khoá/tài khoản/hoá đơn có dữ liệu cá nhân vào repo. Nguồn chưa rõ phải giữ là chưa rõ; ngoại lệ rủi ro không được đánh dấu “đã đủ giấy phép”.
