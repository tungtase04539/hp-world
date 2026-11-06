# XB6FFUFU — lỗi shader có sẵn, ngoài phần sửa

Snapshot noibo được cấp: `d4e3b4a` (06/11/2026). Lượt T3 không can thiệp shader đã tái hiện hai lỗi dưới đây trên Chromium 156 / SwiftShader. Hộp không có `/dev/dri`, nên **chưa xác minh GPU thật**. Không thay mã sản phẩm của hai tệp này trong XB6FFUFU.

- `js/gfx/veg/leaf_light.js`: lời gọi `getShadow` có năm đối số; chunk Three r186 yêu cầu sáu, gồm `shadowIntensity` trước `shadowBias`. Log: `getShadow: no matching overloaded function found`, material `MeshLambertMaterial`.
- `js/gfx/street/materials.js`: `totalEmissiveRadiance *= vColor` nhân vec3 với varying vec4 trên r186; cần xem lại hợp đồng vertex colour của material này. Log `cannot convert ... 4-component vector ... to ... 3-component vector`, material `MeshStandardMaterial`.

Bằng chứng nguyên trạng: `/work/evidence/xb6ffufu/visual/review.json`. Harness có tuỳ chọn **chẩn đoán** `--compat-preexisting`: chỉ thay response của hai module trên trong phiên QA (thêm shadowIntensity / chọn vColor.rgb), không ghi đè tệp sản phẩm. Ảnh trong `diagnostic/` ghi rõ `compatibilityOnly=true`, `hardwareProof=false`, không phải bằng chứng shader sản phẩm đã sạch hay nghiệm thu GPU. Trên máy có GPU, chạy harness không dùng tuỳ chọn này để xác minh hai lỗi.

Đã sửa trong FIX1 (06/11/2026): leaf truyền `shadowIntensity` ở vị trí thứ ba của sáu đối số `getShadow`; street chọn `vColor.rgb` cho emissive vec3. Guard Node `tests/gfx_r186_glsl.test.mjs` đối chiếu mọi overload vendored, lời gọi theo năm profile và chunk street sau `onBeforeCompile`. `--compat-preexisting` vẫn được nhận; trên nguồn đã sửa là no-op, ghi `qaShaderOverrides: []` và lời giải thích trong JSON. Bằng chứng red/green và browser cùng giới hạn GPU ở `docs/FIX1_REPORT.md`.
