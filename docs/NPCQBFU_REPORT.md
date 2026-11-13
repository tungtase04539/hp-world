# NPCQBFU — hoàn tất gói NPCQB lite

GO cho công cụ, gói 48 GLB và rà soát studio của agent. Quyết định follow-up đã được áp dụng: MIME lấy từ FULL theo từng material slot; kích thước lấy từ OLD. Hai lần build thật đủ 48 file giống byte, verify exit 0, crop Metal đạt. NPCQBpin tiếp nhận gói để đo FPS và repin sau duyệt; chủ dự án kiểm iPhone thật.

- Base ghim: `ac061e783a4d5312752110f5becdc7765e256364`; nhánh riêng `mac/NPCQBFU`. Không dùng ref noibo của Mac để diff. SHA commit cuối lưu tại `E/commit.txt`.
- Source pin: `0120be106238e95d8db230ce960061a1defa15ec`. Cả 96 blob FULL/OLD bằng blob ở pin thay thế `29f55cf8c9503df4a52d5a077bcf6a0fbc598787`.
- Generator SHA-256: `d0cfcd91a09f3fa0461bc39a8fc566ffafa248c6bd67959d4849c4f02b00329d`.
- gltfpack 1.3.0: library.js `fdeee2ee7b3828939fc6d346b4f6452201e0c9cd0994e0dd743f2a4d86704ee9`; library.wasm `ddd1658ec64b95916dc2b8d5ecff906501c178b5aa2df2fbf22eb8ae5422a417` (attachment chỉ đọc).
- sharp 0.35.5; Node v24.22.2, darwin arm64; dependency có sẵn, không cài/tải thêm.
- E = `/Users/macstudio/hp-world-work/jobs-out/NPCQBFU`. Báo cáo này và `E/NPCQBFU_REPORT.md` giống byte.

## Cách sửa và hợp đồng

`mapPlan` đối chiếu slot base/normal/MR qua material và texture reference, đọc MIME FULL và chiều OLD thật. PNG giữ PNG compression 9, không palette; JPEG giữ JPEG q90 4:4:4. Tất cả ảnh từ FULL, decode một lần, Lanczos3 rồi dilation chỉ trên texel rỗng, radius size/64. Không encode lại ảnh OLD làm nguồn.

Kết quả 48 mẫu: base JPEG 1024→512 ở mọi file; 16 mẫu l0 giữ normal/MR PNG 512→256; 32 mẫu l1/l2 giữ normal/MR JPEG 1024→512. `verifyVariant` kiểm cả kích thước và MIME/format từng slot, chroma JPEG 4:4:4, PNG không palette, cùng tổng textureBytes OLD. Khi API không có OLD, `opts.sizes`/kích thước mặc định vẫn dành cho fixture; build và verify CLI luôn đọc OLD tại source pin.

`buildVariants` chạy tuần tự theo giới hạn shared WASM runtime, gom mọi lỗi đọc nguồn, build, hoặc ghi từng file, giữ các file đạt phía sau. CLI ghi manifest/metrics với danh sách `blocked`, in mọi `NPCQB_BLOCKED` và tổng kết, chỉ đặt exit 1 sau khi duyệt hết. Probe nguồn không có asset trên base đã ghi đủ 48 blocker và exit 1 ở cuối (`batch-blocked.log`, `batch-blocked/metrics.json`); unit còn kiểm lỗi xen giữa hai thành công và lỗi ghi.

Lưới, skin, UV, joint, clip và material/texture/sampler JSON vẫn theo FULL; chỉ pack meshopt `-c -noq -kv -kn -km -ke`. Mỗi file đạt topology, decoded corner multiset bit-exact, rig/IBM/clip bits, tên joint OLD và meshopt required/used. Ngưỡng wrongShare và ΔE giữ nguyên. Bản FULL vốn có 1–2 component và cạnh hở; gói giữ chính xác các số FULL, không nhận đã làm nguồn kín tuyệt đối. Runtime, nội dung, ASSETS_SHA và các helper chỉ đọc có hash bằng base (`readonly-shas.json`).

## Build, fit và hình ảnh

Hai tar SHA-256 đều `38e86c1e9c21ad4846aafba172a7a0f0fbf079d86948c3b5faca38be7cd47da7`; manifest SHA-256 `3b2048e0162f4fa6b287a282c073bdea5fa232d7dc1fd1bfa87643b02239d2c6`; metrics SHA-256 `b031d3d3f1325febd8562a2e07c082735b04671ee1d20623c95b31f7c5997181`. Cả 48 SHA file và metrics hai lượt đều khớp (`run-hashes.json`). Tar ustar chỉ có 48 GLB + NPCQB_MANIFEST.json, metadata cố định; manifest không có đường dẫn host/tên người dùng. Verifier chạy không cần packer; test publisher còn chạy tiến trình mới với GLTFPACK_MODULE trỏ tới packer không tồn tại.

Tổng GLB NEW 54755068 B, OLD 34656720 B, FULL 80094928 B. Geometry GPU decoded NEW 41785332 B / OLD 12076884 B (tăng 28.332 MiB cho toàn bộ 48 template). Texture NEW = OLD 167772160 B = 160 MiB, bằng chính xác ở từng file; không đổi memoryLimits. Mean base ΔE2000 tối đa 1.538838 ≤ 2.0. WrongShare NEW 0.607–3.367%, OLD 16.391–23.955%; mỗi file NEW < OLD và ≤ FULL@512 undilated.

Bảng dưới: tris/open/component là NEW = FULL; wrongShare là diện tích có bilinear footprint chạm chart khác/texel rỗng; ΔE so FULL downsample và OLD. `fit-table.csv` có kích thước/MIME từng slot cùng FULL@1024 và target riêng; `metrics.json` giữ mọi số chưa làm tròn.

| File | NEW B | OLD B | FULL B | tris | open | comp | wrong FULL512/OLD/NEW % | FULL1024 + 2 pp % | ΔE / OLD ΔE | GPU NEW/OLD B | texture NEW=OLD B |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| npc4_P1_l0_f0.glb | 1157120 | 734828 | 1962540 | 6746 | 17 | 1 | 13.988 / 20.008 / 1.483 | 7.674 | 1.2872 / 1.2818 | 913564 / 254948 | 2097152 |
| npc4_P1_l0_f1.glb | 1157500 | 734964 | 1962540 | 6746 | 17 | 1 | 13.986 / 19.965 / 1.483 | 7.673 | 1.2872 / 1.2818 | 913564 / 255084 | 2097152 |
| npc4_P1_l1_f0.glb | 1027024 | 557880 | 1345200 | 6746 | 17 | 1 | 13.988 / 20.008 / 1.483 | 7.674 | 0.9218 / 0.9554 | 913564 / 254948 | 4194304 |
| npc4_P1_l1_f1.glb | 1027404 | 558016 | 1345200 | 6746 | 17 | 1 | 13.986 / 19.965 / 1.483 | 7.673 | 0.9218 / 0.9554 | 913564 / 255084 | 4194304 |
| npc4_P1_l2_f0.glb | 1037632 | 573816 | 1418356 | 6746 | 17 | 1 | 13.988 / 20.008 / 1.483 | 7.674 | 1.2748 / 1.3426 | 913564 / 254948 | 4194304 |
| npc4_P1_l2_f1.glb | 1038012 | 573952 | 1418356 | 6746 | 17 | 1 | 13.986 / 19.965 / 1.483 | 7.673 | 1.2748 / 1.3426 | 913564 / 255084 | 4194304 |
| npc4_P2_l0_f0.glb | 1414956 | 1024052 | 2381684 | 6606 | 72 | 1 | 12.842 / 22.242 / 1.387 | 7.635 | 1.5289 / 1.6061 | 923592 / 264666 | 2097152 |
| npc4_P2_l0_f1.glb | 1415736 | 1024052 | 2381684 | 6606 | 72 | 1 | 12.863 / 22.166 / 1.393 | 7.645 | 1.5289 / 1.6061 | 923592 / 264666 | 2097152 |
| npc4_P2_l1_f0.glb | 1269192 | 805792 | 1610584 | 6606 | 72 | 1 | 12.842 / 22.242 / 1.387 | 7.635 | 1.0181 / 1.0426 | 923592 / 264666 | 4194304 |
| npc4_P2_l1_f1.glb | 1269972 | 805792 | 1610584 | 6606 | 72 | 1 | 12.863 / 22.166 / 1.393 | 7.645 | 1.0181 / 1.0426 | 923592 / 264666 | 4194304 |
| npc4_P2_l2_f0.glb | 1282224 | 817912 | 1664676 | 6606 | 72 | 1 | 12.842 / 22.242 / 1.387 | 7.635 | 1.3283 / 1.4063 | 923592 / 264666 | 4194304 |
| npc4_P2_l2_f1.glb | 1283004 | 817912 | 1664676 | 6606 | 72 | 1 | 12.863 / 22.166 / 1.393 | 7.645 | 1.3283 / 1.4063 | 923592 / 264666 | 4194304 |
| npc4_P3_l0_f0.glb | 1092000 | 797416 | 1961112 | 6778 | 4 | 1 | 9.878 / 17.340 / 0.608 | 5.846 | 1.4169 / 1.4177 | 764188 / 240118 | 2097152 |
| npc4_P3_l0_f1.glb | 1092032 | 796464 | 1961112 | 6778 | 4 | 1 | 9.875 / 17.339 / 0.607 | 5.845 | 1.4169 / 1.4177 | 764188 / 239166 | 2097152 |
| npc4_P3_l1_f0.glb | 966576 | 603016 | 1276652 | 6778 | 4 | 1 | 9.878 / 17.340 / 0.608 | 5.846 | 0.8332 / 0.8482 | 764188 / 240118 | 4194304 |
| npc4_P3_l1_f1.glb | 966608 | 602064 | 1276652 | 6778 | 4 | 1 | 9.875 / 17.339 / 0.607 | 5.845 | 0.8332 / 0.8482 | 764188 / 239166 | 4194304 |
| npc4_P3_l2_f0.glb | 971880 | 608276 | 1298008 | 6778 | 4 | 1 | 9.878 / 17.340 / 0.608 | 5.846 | 1.0679 / 1.1375 | 764188 / 240118 | 4194304 |
| npc4_P3_l2_f1.glb | 971912 | 607324 | 1298008 | 6778 | 4 | 1 | 9.875 / 17.339 / 0.607 | 5.845 | 1.0679 / 1.1375 | 764188 / 239166 | 4194304 |
| npc4_P4_l0_f0.glb | 1099056 | 734752 | 1876516 | 6700 | 8 | 1 | 20.183 / 23.955 / 3.367 | 10.732 | 1.2154 / 1.2367 | 837212 / 253452 | 2097152 |
| npc4_P4_l0_f1.glb | 1099136 | 734616 | 1876516 | 6700 | 8 | 1 | 20.157 / 23.896 / 3.360 | 10.718 | 1.2154 / 1.2367 | 837212 / 253316 | 2097152 |
| npc4_P4_l1_f0.glb | 977664 | 570432 | 1294640 | 6700 | 8 | 1 | 20.183 / 23.955 / 3.367 | 10.732 | 1.0264 / 1.0926 | 837212 / 253452 | 4194304 |
| npc4_P4_l1_f1.glb | 977744 | 570296 | 1294640 | 6700 | 8 | 1 | 20.157 / 23.896 / 3.360 | 10.718 | 1.0264 / 1.0926 | 837212 / 253316 | 4194304 |
| npc4_P4_l2_f0.glb | 992512 | 583332 | 1356656 | 6700 | 8 | 1 | 20.183 / 23.955 / 3.367 | 10.732 | 1.3352 / 1.3543 | 837212 / 253452 | 4194304 |
| npc4_P4_l2_f1.glb | 992592 | 583196 | 1356656 | 6700 | 8 | 1 | 20.157 / 23.896 / 3.360 | 10.718 | 1.3352 / 1.3543 | 837212 / 253316 | 4194304 |
| npc4_P5_l0_f0.glb | 1114940 | 756752 | 1869732 | 6750 | 11 | 1 | 14.746 / 18.751 / 1.483 | 8.175 | 1.0488 / 1.1171 | 794192 / 232304 | 2097152 |
| npc4_P5_l0_f1.glb | 1115252 | 756276 | 1869732 | 6750 | 11 | 1 | 14.725 / 18.816 / 1.481 | 8.164 | 1.0488 / 1.1171 | 794192 / 231828 | 2097152 |
| npc4_P5_l1_f0.glb | 984712 | 583680 | 1308588 | 6750 | 11 | 1 | 14.746 / 18.751 / 1.483 | 8.175 | 1.0174 / 1.0682 | 794192 / 232304 | 4194304 |
| npc4_P5_l1_f1.glb | 985024 | 583204 | 1308588 | 6750 | 11 | 1 | 14.725 / 18.816 / 1.481 | 8.164 | 1.0174 / 1.0682 | 794192 / 231828 | 4194304 |
| npc4_P5_l2_f0.glb | 1009028 | 600164 | 1372244 | 6750 | 11 | 1 | 14.746 / 18.751 / 1.483 | 8.175 | 1.1681 / 1.1822 | 794192 / 232304 | 4194304 |
| npc4_P5_l2_f1.glb | 1009340 | 599688 | 1372244 | 6750 | 11 | 1 | 14.725 / 18.816 / 1.481 | 8.164 | 1.1681 / 1.1822 | 794192 / 231828 | 4194304 |
| npc4_P6_l0_f0.glb | 1302372 | 877616 | 2155552 | 6742 | 12 | 1 | 14.821 / 21.983 / 1.522 | 7.945 | 1.5388 / 1.6256 | 918480 / 259300 | 2097152 |
| npc4_P6_l0_f1.glb | 1302736 | 877480 | 2155552 | 6742 | 12 | 1 | 14.823 / 22.031 / 1.525 | 7.945 | 1.5388 / 1.6256 | 918480 / 259164 | 2097152 |
| npc4_P6_l1_f0.glb | 1191280 | 714868 | 1605276 | 6742 | 12 | 1 | 14.821 / 21.983 / 1.522 | 7.945 | 1.4232 / 1.4879 | 918480 / 259300 | 4194304 |
| npc4_P6_l1_f1.glb | 1191644 | 714732 | 1605276 | 6742 | 12 | 1 | 14.823 / 22.031 / 1.525 | 7.945 | 1.4232 / 1.4879 | 918480 / 259164 | 4194304 |
| npc4_P6_l2_f0.glb | 1175128 | 699172 | 1549596 | 6742 | 12 | 1 | 14.821 / 21.983 / 1.522 | 7.945 | 1.4095 / 1.4674 | 918480 / 259300 | 4194304 |
| npc4_P6_l2_f1.glb | 1175492 | 699036 | 1549596 | 6742 | 12 | 1 | 14.823 / 22.031 / 1.525 | 7.945 | 1.4095 / 1.4674 | 918480 / 259164 | 4194304 |
| npc4_P7_l0_f0.glb | 1306944 | 913604 | 2286544 | 6629 | 92 | 1 | 16.127 / 21.545 / 2.030 | 8.584 | 1.3811 / 1.3891 | 930722 / 264196 | 2097152 |
| npc4_P7_l0_f1.glb | 1307440 | 913472 | 2286544 | 6629 | 92 | 1 | 16.124 / 21.448 / 2.030 | 8.582 | 1.3811 / 1.3891 | 930722 / 264060 | 2097152 |
| npc4_P7_l1_f0.glb | 1205196 | 728256 | 1602480 | 6629 | 92 | 1 | 16.127 / 21.545 / 2.030 | 8.584 | 1.1407 / 1.2086 | 930722 / 264196 | 4194304 |
| npc4_P7_l1_f1.glb | 1205692 | 728124 | 1602480 | 6629 | 92 | 1 | 16.124 / 21.448 / 2.030 | 8.582 | 1.1407 / 1.2086 | 930722 / 264060 | 4194304 |
| npc4_P7_l2_f0.glb | 1203504 | 723568 | 1602056 | 6629 | 92 | 1 | 16.127 / 21.545 / 2.030 | 8.584 | 1.3089 / 1.3332 | 930722 / 264196 | 4194304 |
| npc4_P7_l2_f1.glb | 1204000 | 723436 | 1602056 | 6629 | 92 | 1 | 16.124 / 21.448 / 2.030 | 8.582 | 1.3089 / 1.3332 | 930722 / 264060 | 4194304 |
| npc4_P8_l0_f0.glb | 1280040 | 908808 | 2223368 | 6496 | 160 | 2 | 12.572 / 16.391 / 1.357 | 6.991 | 1.1279 / 1.1905 | 882272 / 244204 | 2097152 |
| npc4_P8_l0_f1.glb | 1280784 | 909760 | 2223368 | 6496 | 160 | 2 | 12.601 / 16.566 / 1.366 | 7.006 | 1.1279 / 1.1905 | 882272 / 245156 | 2097152 |
| npc4_P8_l1_f0.glb | 1175780 | 716652 | 1548560 | 6496 | 160 | 2 | 12.572 / 16.391 / 1.357 | 6.991 | 1.0574 / 1.1137 | 882272 / 244204 | 4194304 |
| npc4_P8_l1_f1.glb | 1176524 | 717604 | 1548560 | 6496 | 160 | 2 | 12.601 / 16.566 / 1.366 | 7.006 | 1.0574 / 1.1137 | 882272 / 245156 | 4194304 |
| npc4_P8_l2_f0.glb | 1135992 | 694832 | 1476844 | 6496 | 160 | 2 | 12.572 / 16.391 / 1.357 | 6.991 | 0.8839 / 0.9275 | 882272 / 244204 | 4194304 |
| npc4_P8_l2_f1.glb | 1136736 | 695784 | 1476844 | 6496 | 160 | 2 | 12.601 / 16.566 / 1.366 | 7.006 | 0.8839 / 0.9275 | 882272 / 245156 | 4194304 |
| TOTAL | 54755068 | 34656720 | 80094928 | 320682 | 2256 | 54 | ranges in summary.json | per file above | max 1.5388 | 41785332 / 12076884 | 167772160 |

A5 chạy qua `node tools/qa/gpulock.mjs run -- node tools/npc4/lite_contact.mjs --tar E/npcqb_lite.tar --src-ref 0120be106238e95d8db230ce960061a1defa15ec --out D`, có deadline. Lượt cuối exit 0: `contact-wait-1.log`, argv/exit trong `commands.jsonl`, `contact-attempts.jsonl`. Thư mục output được đổi tên về `E/contact` sau khi child đóng sạch. Đúng một Chrome/context ở lượt cuối, ANGLE Metal Apple M5 Ultra, TIER 1; 1280×720 DPR1 và 390×844 DPR3 (drawing buffer 1170×2532), 10:00, FOV 60° lấy từ js/main.js, chest height, 3 m, front/45°. Idle frame 0; riêng P4 dùng Rest frame 0, là idle fallback của npc4.js. 120 frame / 192 crop, 0 console/page/HTTP/GL error; SHA served FULL/NEW/OLD khớp manifest.

Studio giữ lại fog object cho day/night update rồi bỏ fog lúc render; phục vụ đúng blob lechan prefetch ở cùng pin qua loopback (không render); xuất PNG từ WebGL drawing buffer để DPR3 không bị page screenshot chuẩn hóa về DPR1. Ba lượt chẩn đoán bị loại đã ghi lỗi fog, thiếu tên Idle ở P4, và kích thước screenshot phone; lượt cuối chụp lại đủ cả hai viewport. Các lần chờ khoá timeout trước khi mở Chrome được giữ trong log. Không sửa module game hoặc GPULOCK để vượt lỗi.

Đã mở cả 16 sheet crop face/hair/hem/shoes (64 nhóm × 3 cột) và hai overview bằng view_image. PASS ở P6_l0_f0, P6_l2_f0, P3_l0_f0 và P3_l0_f1, cả hai góc/cả hai viewport: NEW theo FULL, không thêm shard/gap/spike hoặc cross-island smear; OLD còn rách rõ. Facet/đốm màu có sẵn trong FULL và độ mềm do ảnh nhỏ vẫn còn. Chi tiết từng vùng/hash: `visual-review.json`, `visual-review.md`. Bốn frame gốc đã chép vào `owner/` cùng `frames.json`; đây là review agent, chưa phải duyệt của chủ dự án.

## A0–A7 và kiểm thử

| Gate | Kết quả / exit | Bằng chứng trong E |
|---|---|---|
| A0 | PASS, 12 REQUIRES nguồn còn áp dụng; pin và 96 blob bằng nhau; encoder hash đúng, sharp sẵn | requires.json, source-maps.json, platform.json |
| A1 | PASS; census trên pinned base trước khi sửa | census.txt |
| A2 base-red | exit 1 đúng hai ca NPCQBFU mới, 0 pass/2 fail/0 skip: JPEG bị chặn, batch API chưa có; không phải lỗi import/syntax/timeout | base-red.tap, base-builder.mjs |
| A2 final | exit 0, 16 pass/0 fail/0 skip; plain Node, và 16 ca cũng xanh dưới register trong selector | final-lite.tap, test-select.log |
| A3 | build1/pack1/build2/pack2/verify đều exit 0, 48/48, blocked 0, tar + 48 file SHA giống byte | run1-build.log, run2-build.log, run1-pack.log, run2-pack.log, run-hashes.json, verify.log |
| A4 | PASS 48 dòng, từng textureBytes = OLD; mọi gate geometry/rig/maps/wrongShare/ΔE đạt | fit-table.md/csv, metrics.json, summary.json |
| A5 | exit 0, native Metal, 120 frame/192 crop, agent review PASS 16 sheet, 4 frame owner | contact/, contact-wait-1.log, contact-success.json, visual-review.*, owner/ |
| A6 named regression | exit 0, 47 pass/0 fail/5 ENV skips của A2 integration thiếu gói texture96 cũ; các packer test có encoder thật | regression.tap |
| A6 static | ci_brand_grep và check_i18n_js --ci đều exit 0; i18n log toàn repo có 9071 finding, không phải kiểm toàn repo đã sạch | brand.log, i18n.log |
| A6 selector | exit 1, full=false, 56/1706 file; 18 fail đều base/env như bảng dưới | selection.json, selection-final.json, test-select.log, base-env-comparison.json |
| A7 | PASS; chỉ 4 nguồn/test được phép và docs/NPCQBFU_REPORT.md; không fixture nhị phân hoặc GLB/PNG/tar trong Git; run1/run2 và base riêng đã dọn | scope.json, diff-stat.txt, readonly-shas.json, cleanup.json |

Lệnh A2 dùng GLTFPACK_MODULE từ MAC_ATTACH, `node --test --test-concurrency=1 tests/npc4_npcqb_lite.test.mjs`; ca mới được chạy trước khi sửa tool trên đúng source base (hash base-builder đối chiếu Git). A6 named chạy đúng bảy tệp original spec dưới `--import ./tests/net/register.mjs`; không dùng bundle geometry48 thay đầu vào A2 texture96. Hai script static chạy với deadline 300 s. Selector chạy đúng `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base ac061e783a4d5312752110f5becdc7765e256364 --run --no-cache`, deadline 2400 s. Bộ chọn cuối vẫn đúng cùng 56 file sau chỉnh contact. Không chạy full suite.

TEST_SELECT pass=800 fail=18 files=56 ms=1366613 skip=10

| Tệp | Fail | Base/env khớp |
|---|---:|---|
| tests/fix2fu_watchdog.test.mjs | 3 | ENOENT scandir /proc |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | Linux prctl symbol absent trên Darwin |
| tests/v2/fixtures/nxjc/rendered.test.mjs | 2 | GPU lock timeout 180 s, 3 khe host bận; cùng lỗi trên base |
| tests/v2/i1e_activation.test.mjs | 1 | ENOENT scandir /proc ở cleanup con tách group |
| tests/v2/nx07_migration_scope.test.mjs | 2 | Supervisor yêu cầu Linux/proc/prctl, unsupported darwin |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | Cùng startup-held timeout + ba Linux supervisor refusal |
| tests/pages/build_pages.test.mjs | 2 | Hai assertion diff về các release/source-text refusal có sẵn bằng byte trên base |

Cả 18 tên/cause và SHA nguồn bảy tệp được đối chiếu trên detached worktree của đúng base; raw replay là `base-*.tap/log`, assertion diff hash ở `base-env-comparison.json`. Các test browser hiện hữu được selector gọi đúng nhánh headless/Metal + gpulock; hai NXJc dừng ở acquireGpu trước khi mở browser, được giữ là fail base/env, không đổi thành skip. Test Pages dùng stub_wrangler, không đăng nhập hay deploy thật. Không sửa guard nguồn, thresholds, census hoặc fixture kế thừa để ép xanh.

Linux cleanup lỗi để lại fixture con trong lượt selector. Chỉ tín hiệu từng PID đã kiểm lại ancestry về exec riêng và cwd trong worktree/E; bằng chứng trước tín hiệu ở `owned-fixture-cleanup.jsonl`, `deadline-signals.jsonl`. Hai replay /proc dùng wrapper hữu hạn để dọn con sau khi đã ghi đúng TAP failure. Không đụng PID hoặc khoá của job khác. Theo MAC TEST RULE, các lỗi giống base không làm NO-GO cho deliverable này.

Incidental: không có. WRITE_SET chỉ gồm `tools/npc4/lite_from_full.mjs`, `tools/npc4/lite_contact.mjs`, `tools/npc4/lite_contact.html`, `tests/npc4_npcqb_lite.test.mjs`, `docs/NPCQBFU_REPORT.md`. Không sửa docs/NPCQB_REPORT.md lịch sử. Không thêm binary/fixture, không repin ASSETS_SHA, push, deploy hoặc release.

## Vướng gì / tính gì / cần quyết gì

**Vướng gì:** mâu thuẫn PNG/MIME/bộ nhớ đã được quyết định follow-up và sửa đúng per-slot; 48 file không còn blocker. Lỗi selector kế thừa đã đối chứng base; giới hạn shared GPU có log, lượt A5 cuối đủ và sạch.

**Tính gì:** giữ texture memory 160 MiB toàn bộ template, tăng decoded geometry 28.332 MiB để bỏ lưới OLD rách; số này là accounting toàn bộ 48 mẫu, không phải residency đo trong game. Chuyển gói đã verify cho NPCQBpin đo FPS/crowd và quyết định repin sau review.

**Cần quyết gì:** không cần hỏi lại MIME/kích thước. Duyệt hình của chủ dự án, FPS trong game của NPCQBpin và iPhone thật còn ở bước kế tiếp, không được nhận là đã đo trong studio.

## NPCQB (2026-11-14)

Bài học hoàn tất ở follow-up NPCQBFU: đọc metadata theo material slot từ FULL/OLD thật; không suy format/kích thước của cả họ asset từ l0 hoặc một ví dụ. Lỗi từng biến thể phải gom đến cuối để có đủ chẩn đoán, còn manifest/tar vẫn từ chối tập không đủ. QA phải dùng tên idle/rest thật và kiểm cả viewport, DPR lẫn drawing-buffer PNG. Giữ rig/UV/geometry và các ngưỡng fidelity; ghi rõ facet nguồn so với shard do bản lite. KNOWLEDGE.md chỉ đọc theo WRITE_SET, nên bài học nằm trong báo cáo này.

NPCQB_BUNDLE sha256=38e86c1e9c21ad4846aafba172a7a0f0fbf079d86948c3b5faca38be7cd47da7 files=48 source_pin=0120be106238e95d8db230ce960061a1defa15ec
STATUS: GO
