# N1 bản 2 — tài sản bên ngoài đã dùng (24/10/2026)

Công cụ (KHÔNG nhúng vào glb/repo): MPFB 2.0.18 (extension Blender, GPL-3, extensions.blender.org, `vendor/add-on-mpfb-v2.0.18.zip`) —
chỉ dùng để dựng; lưới gốc + target + khung xương "mixamo" + trọng số là dữ liệu MakeHuman phát hành CC0 kèm MPFB.

Tài sản `vendor/makehuman_system_assets_cc0.zip` (packs/makehuman_system_assets.json: `"license": "CC0"`; đầu mỗi .mhclo/.mhmat ghi
"explicitly released as CC0 in september 2020", Data Collection AB / Joel Palmius / Jonas Hauquier):

| loại | tài sản | lớp dùng |
|---|---|---|
| lưới người + target macro/mặt + rig `mixamo` + weights | MPFB data (MakeHuman CC0) | tất cả |
| da | young/middleage/old_asian_male, young/middleage/old_asian_female | theo tuổi |
| mắt | eyes/high-poly + materials/brown (tròng làm sẫm bằng script) | tất cả |
| mày | eyebrow002, 003, 004, 005, 007, 008, 009, 010, 011, 012 | theo lớp |
| mi | eyelashes01 (nam), eyelashes02 (nữ) | |
| tóc | short01–04, long01, ponytail01, bob01, bob02, braid01 (texture khử màu rồi nhuộm) | theo lớp |
| áo quần | male_casualsuit06 (bỏ logo MakeHuman, nhuộm áo/quần bằng script), male_casualsuit01/03/05, male_worksuit01, female_elegantsuit01, female_sportsuit01 | theo lớp |
| giày | shoes01–06 | theo lớp |

Không dùng: tài sản không ghi CC0 (không có trong gói), ảnh concept chỉ làm tham chiếu mắt nhìn (không texture).

## Bản 3 — dữ liệu mới (2026-10-24)

- Giữ lưới, target, rig, mắt, mày/mi, áo/quần và giày MakeHuman CC0 của bản 2. Tóc cũ được thay bằng scalp + hair cards tự dựng bằng script.
- `tools/char/v3/face.py`, `hair.py`, `skin.py`: hình học và phép chiếu nguyên gốc của dự án. Dữ liệu hình học/texture đầu ra của bản 3 được dự án dành theo CC0 theo yêu cầu chủ dự án; không đổi giấy phép mã công cụ MPFB.
- Texture mới: `char/v3_textures/male.png`, `female.png`, `hair.png`; tạo trực tiếp bằng GPT Image qua CLI `oa_image.mjs` đã được chủ dự án chỉ định, model `gpt-image-2.5-sunburst`, medium, 1024×1024. Không dùng ảnh người thật hoặc ảnh tải ngoài. Không dùng pixel concept làm texture.
- Prompt nguyên văn lưu tại `tools/char/v3/prompt_{male,female,hair}.txt`; không tên người, game hoặc thương hiệu. Hai portrait sheet chứa chính diện + nghiêng; hair có alpha thật, crop một clump giữ alpha. UV da giữ cổ/thân từ texture CC0; vùng mặt đăng ký theo landmark.
- Usage: male 222 input/439 output tokens; female 226/439; hair 149/439. Chi phí theo bộ tính giá trong CLI dự án: **0,042495 USD** tổng 3 ảnh. Sổ dùng chung: `C:/Users/Admin/hp-world-work/openai/spend.jsonl` (không commit). Không phát sinh thêm ảnh cho lượt sửa hình học/UV.
- Concept `*sunburst*.png` chỉ tham chiếu phong cách và ghép cột đối chiếu duyệt; ảnh đầu ra, GLB, blend và texture lưu ngoài Git.
