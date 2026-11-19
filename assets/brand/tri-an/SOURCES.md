# Nguồn gốc tranh biểu tượng Hải Phòng — trang chủ Tri ân 20/11 (LANDING2, 19/11/2026)

Mười tệp WebP trong thư mục này là tranh minh hoạ GỐC, tạo ngày 19/11/2026 theo yêu cầu của chủ dự án
("Trang chủ … thiếu các biểu tượng của Hải Phòng — dùng gpt image 2.5 để tạo ảnh").

- Mô hình: `gpt-image-2.5-sunburst` (OpenAI Images API, `/v1/images/generations`), chất lượng `high`, nền `transparent`.
- Đầu vào CHỈ là câu lệnh chữ tự viết dưới đây: không ảnh tham chiếu, không ảnh bản đồ/Street View, không tên tác giả hay phong cách có bản quyền.
- Nội dung: công trình công cộng biểu tượng của thành phố (tên địa danh giữ nguyên), không chữ, không logo, không chân dung người thật.
- Sổ chi: `C:/Users/Admin/hp-world-work/openai/spend.jsonl`, nhãn `landing_symbols:<tên job>` (15 ảnh, khoảng 0,60 USD; 5 ảnh ứng viên không dùng).
- Hậu kỳ: `python tools/landing_symbols_pack.py <thư mục ảnh gốc>` (cắt theo vùng có hình, mờ dần mép, đổi cỡ, WebP có alpha).
- Ảnh gốc PNG + câu lệnh từng job: `C:/Users/Admin/hp-world-work/design/landing_symbols/raw/` và `prompts/` (ngoài repo).
- Nơi dùng: `js/landing_tri_an.js` (`TRI_AN_SKYLINE` vẽ vào canvas hero; `TRI_AN_SYMBOLS` dựng hàng huy hiệu vào ô `#triAnSymbols` của `index.html`); chỉ trong mùa Tri ân.
- Sổ nguồn gốc tranh trang chủ của dự án: `docs/brand/ui3-out-art.json` (10 mục, byte + sha256 được `tests/ld_invite.test.mjs` kiểm).

## `skyline-day.webp`

Dải chân trời, bố cục giữa (điện thoại + máy tính bảng), ngày.

- Tệp: 1640 × 295, 118310 byte, sha256 `c010dfe77cb63822be3503af2217c94ea799711192bfa2dbbd618aecd156c3db`
- Ảnh gốc: `sky_day_b_1795079575948.png` (2048 × 688), job `sky_day_b`

Câu lệnh (nguyên văn):

> A very wide panoramic skyline band of the port city of Hai Phong, Vietnam, seen as one harmonious horizon silhouette with three layers of depth, on a fully transparent background (no sky, nothing above the rooftops). Every element stands on one straight horizontal ground line near the bottom edge; the ground strip below that line is flat solid deep indigo navy running the full width. From left to right: (1) a small white-and-cream lighthouse on a low rounded hill in the far distance; (2) tall ship-to-shore container gantry cranes of the port with raised booms, a few stacked containers and one cargo ship with a funnel moored beside them; (3) a long red steel tied-arch road bridge: a single large graceful red arch rising above a flat deck with thin vertical hangers, spanning a river; (4) in the centre and largest, the Hai Phong opera house: a symmetrical two-storey French colonial neoclassical theatre with a row of tall arched doors on the ground floor, arched windows and a balcony above, a slightly projecting central bay, pale cream walls with gold trim and a dark slate mansard roof with a small central rounded gable; (5) a small octagonal bandstand pavilion with slender columns and a pointed tiled roof on a low stepped base; (6) a monument: the dark bronze silhouette of a standing woman general in long robes holding a sword point-down at her side, on a tall stone plinth; (7) several flamboyant trees (royal poinciana) with wide umbrella canopies full of red-orange blossoms spread between the landmarks and at both ends. Far layer in mid indigo blue silhouettes of low town roofs; main landmarks in cream and gold; red arch and red-orange blossoms as the only strong colour. Generous empty transparent space above the skyline. The composition fills the whole width edge to edge. Daytime version: cream facades, gold outlines, bright red-orange blossoms, clear and light. Flat paper-cut poster illustration made of layered cut-paper shapes with crisp clean edges and very subtle paper shadow between layers. Strictly limited palette: deep indigo navy, mid indigo blue, warm cream, soft gold line work, and red-orange flamboyant-flower accents. Elegant, calm, festive, hand-crafted look. Not photorealistic, no 3D render, no gradients except gentle paper shading. Absolutely no text, no letters, no numbers, no signs, no logos, no flags, no people. Strong simple shapes that stay readable when the image is shown small on a phone.

## `skyline-night.webp`

Dải chân trời, bố cục giữa (điện thoại + máy tính bảng), đêm.

- Tệp: 1640 × 283, 118588 byte, sha256 `6ce5095536b8193018337111794ee7323dee102bfffe0771e4f4db5580579a17`
- Ảnh gốc: `sky_night_a_1795079550979.png` (2048 × 688), job `sky_night_a`

Câu lệnh (nguyên văn):

> A very wide panoramic skyline band of the port city of Hai Phong, Vietnam, seen as one harmonious horizon silhouette with three layers of depth, on a fully transparent background (no sky, nothing above the rooftops). Every element stands on one straight horizontal ground line near the bottom edge; the ground strip below that line is flat solid deep indigo navy running the full width. From left to right: (1) a small white-and-cream lighthouse on a low rounded hill in the far distance; (2) tall ship-to-shore container gantry cranes of the port with raised booms, a few stacked containers and one cargo ship with a funnel moored beside them; (3) a long red steel tied-arch road bridge: a single large graceful red arch rising above a flat deck with thin vertical hangers, spanning a river; (4) in the centre and largest, the Hai Phong opera house: a symmetrical two-storey French colonial neoclassical theatre with a row of tall arched doors on the ground floor, arched windows and a balcony above, a slightly projecting central bay, pale cream walls with gold trim and a dark slate mansard roof with a small central rounded gable; (5) a small octagonal bandstand pavilion with slender columns and a pointed tiled roof on a low stepped base; (6) a monument: the dark bronze silhouette of a standing woman general in long robes holding a sword point-down at her side, on a tall stone plinth; (7) several flamboyant trees (royal poinciana) with wide umbrella canopies full of red-orange blossoms spread between the landmarks and at both ends. Far layer in mid indigo blue silhouettes of low town roofs; main landmarks in cream and gold; red arch and red-orange blossoms as the only strong colour. Generous empty transparent space above the skyline. The composition fills the whole width edge to edge. Night version: buildings are deep indigo and dusky blue silhouettes with thin gold outlines, many small warm amber lit windows, glowing street lamps with soft warm halos, the bridge arch outlined by a string of warm lights, crane lights glowing, blossoms in deep coral red; overall darker and deeper indigo than a day scene, with the warm lights as the brightest elements. Flat paper-cut poster illustration made of layered cut-paper shapes with crisp clean edges and very subtle paper shadow between layers. Strictly limited palette: deep indigo navy, mid indigo blue, warm cream, soft gold line work, and red-orange flamboyant-flower accents. Elegant, calm, festive, hand-crafted look. Not photorealistic, no 3D render, no gradients except gentle paper shading. Absolutely no text, no letters, no numbers, no signs, no logos, no flags, no people.

## `skyline-wide-day.webp`

Dải chân trời, hở giữa cho quyển sách (máy tính), ngày.

- Tệp: 1638 × 286, 115426 byte, sha256 `b0b285633e3036bcccac9304cf674c0eaa0eef5396a0b93eaa3c4ea80deb0f22`
- Ảnh gốc: `sky2_day_a_1795079651989.png` (2048 × 688), job `sky2_day_a`

Câu lệnh (nguyên văn):

> A very wide panoramic skyline band of the port city of Hai Phong, Vietnam, as one harmonious horizon silhouette with layered depth, on a fully transparent background (no sky, nothing above the rooftops). Every element stands on one straight horizontal ground line near the bottom edge; the ground strip below that line is flat solid deep indigo navy running the full width. The composition has two groups with an open gap in the exact centre: the middle fifth of the width shows only the low flat quay line and calm water, with no building, no tree and no object there. LEFT group, from the left edge towards the centre: a flamboyant tree with a wide umbrella canopy of red-orange blossoms; tall ship-to-shore container gantry cranes of the port with raised booms and a cargo ship with a funnel; then a long red steel tied-arch road bridge, a single large graceful red arch rising above a flat deck with thin vertical hangers. RIGHT group, from the centre towards the right edge: the Hai Phong opera house, a symmetrical two-storey French colonial neoclassical theatre with a row of tall arched doors on the ground floor, arched windows and a balcony above, a slightly projecting central bay, pale cream walls with gold trim and a dark slate mansard roof with a small central rounded gable; then a small octagonal bandstand pavilion with slender columns and a pointed tiled roof; then a monument, the dark bronze silhouette of a standing woman general in long robes holding a sword point-down at her side on a tall stone plinth; then a flamboyant tree with red-orange blossoms and, far away at the right edge, a small lighthouse on a low hill. Far layer in mid indigo blue silhouettes of low town roofs behind both groups; main landmarks in cream and gold; the red arch and the red-orange blossoms are the only strong colour. Generous empty transparent space above the skyline. The two groups are balanced in height and weight. Daytime version: cream facades, gold outlines, bright red-orange blossoms, clear and light. Flat paper-cut poster illustration made of layered cut-paper shapes with crisp clean edges and very subtle paper shadow between layers. Strictly limited palette: deep indigo navy, mid indigo blue, warm cream, soft gold line work, and red-orange flamboyant-flower accents. Elegant, calm, festive, hand-crafted look. Not photorealistic, no 3D render, no gradients except gentle paper shading. Absolutely no text, no letters, no numbers, no signs, no logos, no flags, no people.

## `skyline-wide-night.webp`

Dải chân trời, hở giữa cho quyển sách (máy tính), đêm.

- Tệp: 1638 × 268, 115386 byte, sha256 `c58a1ed460fd2f5e80e15d87be73f1f1fbf8de5abad0972ce3b425876ae04152`
- Ảnh gốc: `sky2_night_a_1795079653340.png` (2048 × 688), job `sky2_night_a`

Câu lệnh (nguyên văn):

> A very wide panoramic skyline band of the port city of Hai Phong, Vietnam, as one harmonious horizon silhouette with layered depth, on a fully transparent background (no sky, nothing above the rooftops). Every element stands on one straight horizontal ground line near the bottom edge; the ground strip below that line is flat solid deep indigo navy running the full width. The composition has two groups with an open gap in the exact centre: the middle fifth of the width shows only the low flat quay line and calm water, with no building, no tree and no object there. LEFT group, from the left edge towards the centre: a flamboyant tree with a wide umbrella canopy of red-orange blossoms; tall ship-to-shore container gantry cranes of the port with raised booms and a cargo ship with a funnel; then a long red steel tied-arch road bridge, a single large graceful red arch rising above a flat deck with thin vertical hangers. RIGHT group, from the centre towards the right edge: the Hai Phong opera house, a symmetrical two-storey French colonial neoclassical theatre with a row of tall arched doors on the ground floor, arched windows and a balcony above, a slightly projecting central bay, pale cream walls with gold trim and a dark slate mansard roof with a small central rounded gable; then a small octagonal bandstand pavilion with slender columns and a pointed tiled roof; then a monument, the dark bronze silhouette of a standing woman general in long robes holding a sword point-down at her side on a tall stone plinth; then a flamboyant tree with red-orange blossoms and, far away at the right edge, a small lighthouse on a low hill. Far layer in mid indigo blue silhouettes of low town roofs behind both groups; main landmarks in cream and gold; the red arch and the red-orange blossoms are the only strong colour. Generous empty transparent space above the skyline. The two groups are balanced in height and weight. Night version: buildings are deep indigo and dusky blue silhouettes with thin gold outlines, many small warm amber lit windows, glowing street lamps with soft warm halos, the bridge arch outlined by a string of warm lights, crane lights glowing, blossoms in deep coral red; overall darker and deeper indigo than a day scene, with the warm lights as the brightest elements. Flat paper-cut poster illustration made of layered cut-paper shapes with crisp clean edges and very subtle paper shadow between layers. Strictly limited palette: deep indigo navy, mid indigo blue, warm cream, soft gold line work, and red-orange flamboyant-flower accents. Elegant, calm, festive, hand-crafted look. Not photorealistic, no 3D render, no gradients except gentle paper shading. Absolutely no text, no letters, no numbers, no signs, no logos, no flags, no people.

## `sym-nhahat.webp`

Huy hiệu Nhà hát lớn.

- Tệp: 240 × 240, 21152 byte, sha256 `04712e7bcf9c9746a3567e161773760f1c0ed168d7e2ded5c7c18423b86b014c`
- Ảnh gốc: `v_nhahat_1795079574673.png` (1024 × 1024), job `v_nhahat`

Câu lệnh (nguyên văn):

> A single round medallion vignette, perfectly circular, centred, with a thin soft-gold rim; inside the circle a deep indigo navy field; everything outside the circle fully transparent. Inside the circle, one subject only: the Hai Phong opera house seen straight from the front: a symmetrical two-storey French colonial neoclassical theatre with a row of tall arched doors on the ground floor, arched windows and a balcony on the upper floor, a slightly projecting central bay, pale cream walls with gold trim, and a dark slate mansard roof with a small central rounded gable. The subject is centred, large and clearly readable at small size, with simple bold shapes and a few red-orange flamboyant blossoms as accent near the lower edge of the circle. Flat paper-cut poster illustration made of layered cut-paper shapes with crisp clean edges and very subtle paper shadow between layers. Strictly limited palette: deep indigo navy, mid indigo blue, warm cream, soft gold line work, and red-orange flamboyant-flower accents. Elegant, calm, festive, hand-crafted look. Not photorealistic, no 3D render, no gradients except gentle paper shading. Absolutely no text, no letters, no numbers, no signs, no logos, no flags, no people.

## `sym-cau.webp`

Huy hiệu cầu Hoàng Văn Thụ.

- Tệp: 240 × 240, 20194 byte, sha256 `7ad01e314617eb112059cbaafe9ec35341d5b6e78d74ddaf4ebc8e9c98740239`
- Ảnh gốc: `v_cau_1795079574848.png` (1024 × 1024), job `v_cau`

Câu lệnh (nguyên văn):

> A single round medallion vignette, perfectly circular, centred, with a thin soft-gold rim; inside the circle a deep indigo navy field; everything outside the circle fully transparent. Inside the circle, one subject only: a red steel tied-arch road bridge crossing a calm river: one single large graceful red arch rising above a flat deck, joined to it by thin vertical hangers, low piers at both ends, cream reflections on indigo water. The subject is centred, large and clearly readable at small size, with simple bold shapes and a few red-orange flamboyant blossoms as accent near the lower edge of the circle. Flat paper-cut poster illustration made of layered cut-paper shapes with crisp clean edges and very subtle paper shadow between layers. Strictly limited palette: deep indigo navy, mid indigo blue, warm cream, soft gold line work, and red-orange flamboyant-flower accents. Elegant, calm, festive, hand-crafted look. Not photorealistic, no 3D render, no gradients except gentle paper shading. Absolutely no text, no letters, no numbers, no signs, no logos, no flags, no people.

## `sym-cang.webp`

Huy hiệu cảng và cần cẩu.

- Tệp: 240 × 240, 20722 byte, sha256 `377b977a852ea71e0d5458bdbf6202bc8fdaf2b2c9243828d434c1aff6fdd8b1`
- Ảnh gốc: `v_cang_1795079600102.png` (1024 × 1024), job `v_cang`

Câu lệnh (nguyên văn):

> A single round medallion vignette, perfectly circular, centred, with a thin soft-gold rim; inside the circle a deep indigo navy field; everything outside the circle fully transparent. Inside the circle, one subject only: a container sea port: two tall ship-to-shore gantry cranes with raised booms in cream and gold, a cargo ship with a funnel loaded with a few container blocks in cream, gold and red-orange, calm indigo water. The subject is centred, large and clearly readable at small size, with simple bold shapes and a few red-orange flamboyant blossoms as accent near the lower edge of the circle. Flat paper-cut poster illustration made of layered cut-paper shapes with crisp clean edges and very subtle paper shadow between layers. Strictly limited palette: deep indigo navy, mid indigo blue, warm cream, soft gold line work, and red-orange flamboyant-flower accents. Elegant, calm, festive, hand-crafted look. Not photorealistic, no 3D render, no gradients except gentle paper shading. Absolutely no text, no letters, no numbers, no signs, no logos, no flags, no people.

## `sym-lechan.webp`

Huy hiệu tượng đài Nữ tướng Lê Chân.

- Tệp: 240 × 240, 18512 byte, sha256 `e69b404a53107a7a9ca821e20ddbeb9aa8f65f14d93eaab263b8f9f36d0f6a31`
- Ảnh gốc: `v_lechan_1795079617154.png` (1024 × 1024), job `v_lechan`

Câu lệnh (nguyên văn):

> A single round medallion vignette, perfectly circular, centred, with a thin soft-gold rim; inside the circle a deep indigo navy field; everything outside the circle fully transparent. Inside the circle, one subject only: a city monument: the bronze statue of a legendary woman general standing upright in long flowing robes and a traditional headdress, one hand holding a sword point-down at her side, shown as a simple dark-gold and cream silhouette without facial detail, on a tall cream stone plinth with steps. Exactly two arms, one sword. The subject is centred, large and clearly readable at small size, with simple bold shapes and a few red-orange flamboyant blossoms as accent near the lower edge of the circle. Flat paper-cut poster illustration made of layered cut-paper shapes with crisp clean edges and very subtle paper shadow between layers. Strictly limited palette: deep indigo navy, mid indigo blue, warm cream, soft gold line work, and red-orange flamboyant-flower accents. Elegant, calm, festive, hand-crafted look. Not photorealistic, no 3D render, no gradients except gentle paper shading. Absolutely no text, no letters, no numbers, no signs, no logos, no flags, no people.

## `sym-nhaken.webp`

Huy hiệu Nhà Kèn.

- Tệp: 240 × 240, 21742 byte, sha256 `1e2596866886032372adf611322183c4aec3933c73b431a4ee3666f1a7ce2d4c`
- Ảnh gốc: `v_nhaken2_1795079889153.png` (1024 × 1024), job `v_nhaken2`

Câu lệnh (nguyên văn):

> A single round medallion vignette, perfectly circular, centred, with a thin soft-gold rim; inside the circle a deep indigo navy field; everything outside the circle fully transparent. Inside the circle, one subject only: a small octagonal open bandstand pavilion in a park: eight slender cream columns, a low balustrade, a pointed eight-sided roof of terracotta red-orange tiles with a small gold finial, standing on a raised octagonal base with a few steps; walls and columns in cream and gold. The subject is centred, large and clearly readable at small size, with simple bold shapes and a few red-orange flamboyant blossoms as accent near the lower edge of the circle. Flat paper-cut poster illustration made of layered cut-paper shapes with crisp clean edges and very subtle paper shadow between layers. Strictly limited palette: deep indigo navy, mid indigo blue, warm cream, soft gold line work, and red-orange flamboyant-flower accents. Elegant, calm, festive, hand-crafted look. Not photorealistic, no 3D render, no gradients except gentle paper shading. Absolutely no text, no letters, no numbers, no signs, no logos, no flags, no people.

## `sym-phuong.webp`

Huy hiệu hoa phượng.

- Tệp: 240 × 240, 24924 byte, sha256 `958caa7d62b32c24d9c423620d1bd2539c16cbe590966db28391eba05549935c`
- Ảnh gốc: `v_phuong_1795079644753.png` (1024 × 1024), job `v_phuong`

Câu lệnh (nguyên văn):

> A single round medallion vignette, perfectly circular, centred, with a thin soft-gold rim; inside the circle a deep indigo navy field; everything outside the circle fully transparent. Inside the circle, one subject only: a branch of the flamboyant tree (royal poinciana): feathery fern-like green-gold leaves and generous clusters of five-petalled red-orange blossoms with cream-speckled upper petals, a few petals drifting. The branch fills the circle gracefully and is clearly readable at small size. Flat paper-cut poster illustration made of layered cut-paper shapes with crisp clean edges and very subtle paper shadow between layers. Strictly limited palette: deep indigo navy, mid indigo blue, warm cream, soft gold line work, and red-orange flamboyant-flower accents. Elegant, calm, festive, hand-crafted look. Not photorealistic, no 3D render, no gradients except gentle paper shading. Absolutely no text, no letters, no numbers, no signs, no logos, no flags, no people.
