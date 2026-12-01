# NPCQB — lưới FULL, ảnh LITE

Kết quả: công cụ và test đã commit để rà soát; chưa có gói được chấp nhận. Hai yêu cầu về MIME và bộ nhớ mâu thuẫn với 32 nguồn l1/l2 trên đúng pin được giao. Không nới cổng và không phát hành asset.

- Base: `194f5a7b33163f27693f21fbf68795b3a9a66194`; nhánh riêng `mac/NPCQB`.
- Source pin: `0120be106238e95d8db230ce960061a1defa15ec`. Pin thay thế `29f55cf8c9503df4a52d5a077bcf6a0fbc598787` có đủ 96 blob FULL/OLD giống byte.
- Generator SHA-256: `fcf493a1a364849c36516b39a458e77207287c0d71d0555bacc93364ac24a037`.
- gltfpack 1.3.0 library.js SHA-256: `fdeee2ee7b3828939fc6d346b4f6452201e0c9cd0994e0dd743f2a4d86704ee9`.
- gltfpack library.wasm SHA-256: `ddd1658ec64b95916dc2b8d5ecff906501c178b5aa2df2fbf22eb8ae5422a417`.
- sharp: `0.35.5`; Node 24.22.2, native arm64. Không cài thêm, không tải encoder.
- Bằng chứng: `/Users/macstudio/hp-world-work/jobs-out/NPCQB`; SHA commit lưu ở `commit.txt`. Báo cáo trong repo và jobs-out giống byte.

## Vướng gì / tính gì / cần quyết gì

**Vướng gì:** cả 32 biến thể l1/l2 dùng normal/MR JPEG 1024² trong FULL và JPEG 512² trong OLD. Chỉ 16 biến thể l0 có PNG 512² trong FULL, PNG 256² trong OLD. Base JPEG là 1024² → 512² ở mọi biến thể. Bằng chứng đủ 96 GLB: `source-maps.json`, `old-maps.json`, `source-audit.json`.

TASK 1 bắt buộc normal/MR PNG lossless, trong khi TASK 3 bắt MIME từng slot bằng FULL. Chuyển JPEG nguồn sang PNG vi phạm cổng MIME; giữ JPEG vi phạm PNG lossless. A4 đồng thời bắt textureBytes bằng OLD: đích 512/256/256 là 2.097.152 B/mẫu, còn OLD l1/l2 là 4.194.304 B/mẫu. Cả hai điều kiện không thể đồng thời đúng. Lỗi build nêu đúng file đầu tiên: `npc4_P1_l1_f0.glb: normal source MIME image/jpeg conflicts with mandatory image/png and FULL-MIME equality`.

**Tính gì:** giữ lưới/skin/UV/clip FULL; xuất base JPEG q90 4:4:4 và normal/MR PNG 256². Nếu được chốt ngoại lệ, tổng bộ nhớ texture của 48 template giảm từ 160 MiB xuống 96 MiB, giảm 64 MiB. Đây là phương án cần quyết định, chưa áp dụng cho 32 bản bị chặn.

**Cần quyết gì:** chốt (1) cho phép normal/MR nguồn JPEG đổi MIME sang PNG, và (2) cổng bộ nhớ mới ≤ OLD thay cho bằng tuyệt đối. Hai câu hỏi đã được gửi khi phát hiện; chưa có câu trả lời. Lý do cần chốt đến trực tiếp từ TASK 1/TASK 3/A4, không phải một quy trình xin phép thêm.

## Phương pháp và giới hạn

`buildVariant` kiểm MIME nguồn trước pack; dùng đúng `packGeometry` với `-c -noq -kv -kn -km -ke`, không simplify/quantize. Full maps được decode một lần và cache trong lượt dựng; Lanczos3 xuống 512/256/256; dilation 8-neighbor, radius 8/4/4, chỉ đổi texel trống. JPEG q90 4:4:4; PNG compression 9, không palette. Material/texture/sampler JSON giữ FULL. Không dùng Date, random, locale hoặc đường dẫn host để sinh byte asset/tar/manifest.

Verifier độc lập dùng MeshoptDecoder + sharp: so topology cùng tolerance, multiset bit của sáu thuộc tính mỗi góc, nodes/skins/IBM/clip, cả signed zero IBM, tên joint với OLD, extension meshopt, map format/dimensions, bilinear wrongShare và mean CIEDE2000 ≤2.0 trên texel phủ. Test tiến trình mới xác minh đủ 48 entry fixture dù GLTFPACK_MODULE trỏ tới đường dẫn không tồn tại.

Mesh components nối qua **đỉnh POSITION đã weld**, dùng đúng tolerance tương đối `topology() = 1e-5`; UV charts nối qua **cạnh** với cả POSITION và TEXCOORD_0 hai đầu bit-exact. Bảng đo lại FULL có 1–2 mảnh, OLD có 186–284 mảnh ở tolerance này; không dùng số xấp xỉ của chẩn đoán làm ngưỡng. Test hai tam giác chỉ chạm một đỉnh đã đỏ trước sửa phép đếm, xanh sau sửa (`components-red.tap`).

WrongShare: raster texel centre với epsilon biên 1e-7; texel chồng chart là nhãn xung đột. Dilation nhãn dùng cùng thứ tự hàng xóm/hàng với dilation ảnh. Mỗi tam giác có 16 điểm stratified, square→triangle bảo toàn diện tích; cân theo diện tích mặt 3D; kiểm đủ 2×2 footprint và sampler wrap thực tế, kể cả UV OLD vượt 0/1. Đơn vị manifest là share, bảng dưới là %. FULL@1024 + 2,0 điểm phần trăm được báo là target, không thay cổng mới ≤ FULL@512 undilated và mới < OLD.

Tar ustar có 48 tên chuẩn + manifest, sort ASCII, mtime 0, mode 0644, uid/gid 0, không extended header. Verifier từ chối byte sai, tên thêm/thiếu/xấu/trùng, header/padding sai và source blob sai. Hai build fixture và hai prefix thực cùng nguồn đều byte-identical. Prefix thực chỉ có 2/48 file/lượt, **không phải** gói 48 file.

Fixture gốc skinnedBox + ba map nhỏ được sinh trong bộ nhớ ngay trong test; 0 B fixture nhị phân commit, không GLB/PNG/tar trong Git. Inline fixture tránh việc census kéo helper mới vào hơn 40 test. `SELECTOR_FULL_SKIPPED`: lần chọn sơ bộ với helper riêng trả FULL (49 consumer); không chạy full suite, sau đó inline helper và chọn lại: final full=false, 55/1691 file.

## A0–A7 và test

| Gate | Exit/kết quả | Bằng chứng |
|---|---|---|
| A0 | 0; đủ 13 điều kiện, pin commit có trên Mac, 96 blob hai pin bằng nhau, hash WASM/JS đúng, sharp sẵn có | requires.json |
| A1 | 0; census trước chỉnh sửa, 22 dòng | census.txt |
| A2 base-red | 1; test đầu đúng `NPCQB tris lite=undefined full=192`; 9 assertion đỏ trước implementation; bản test cuối 14 fail, 0 skip trên detached base | base-red.tap; base-red-final.tap |
| A2 final | 0; **14 pass, 0 fail, 0 skip**, cả plain và --import register | final.tap; final-preload.tap |
| A3 run1 / run2 | 1 / 1; cùng chặn nguồn P1_l1_f0, 2 file prefix khớp SHA; không có hai tar hoàn chỉnh | run1.log; run2.log; run-hashes.json |
| A3 pack / verify | 1 / 1; manifest/tar chưa tồn tại vì build bị từ chối, không coi đây là kiểm chứng bundle | pack.log; verify.log |
| A4 | 16 per-file PASS; 32 SOURCE_CONTRACT_BLOCKED. Bảng nguồn đủ 48 file; equality texture thất bại cho 32 nguồn | metrics.json; source-components.json; source-metrics.json; l0-verified.log |
| A5 | 1 ở preflight; không có tar để chụp, 0 browser/0 ảnh từ contact tool, chưa tự duyệt crop | contact.log; contact/index.json |
| A6 fixed | 0; 47 pass, 0 fail, 5 ENV/output skip của test cũ | regression-fixed.tap |
| A6 brand / i18n | 0 / 0; brand 0 hit; i18n 9.071 strict finding kế thừa, log bằng byte base | brand.log; i18n.log; base-i18n.log |
| A6 selector | 1; raw 18 fail, đều tái hiện trên base; 0 lỗi mới của deliverable | selection.json; selection-run.log; base-*.tap; base-env.json |
| A7 | WRITE_SET và whitespace kiểm sạch; chỉ 5 file được commit trên nhánh riêng | write-set.json; diff-stat.txt; commit.txt |

Lệnh bắt buộc đã chạy với attachment selector và base ghim, không dùng ref noibo cục bộ:

`node <MAC_ATTACH>/box-attach/primer/test_select.mjs --base 194f5a7b33163f27693f21fbf68795b3a9a66194 --run --no-cache`

`TEST_SELECT pass=779 fail=18 files=55 ms=1280760 skip=10`

Fixed regression đúng 7 file được giao, với --import register, concurrency=1; brand và i18n chạy riêng. Sau các chỉnh sửa cuối, chạy lại toàn bộ test NPCQB plain + preload; syntax check cả hai công cụ và module script HTML.

| File hồi quy lỗi | Số lỗi | Đối chiếu base / phân loại |
|---|---:|---|
| tests/fix2fu_watchdog.test.mjs | 3 | base/env: ENOENT scandir /proc; cùng tên/cause trên base-watchdog.tap. Test cũ cài timer rồi ném lỗi; phải dọn riêng fixture/PID thuộc lượt này để selector chạy tiếp; base wrapper đạt timeout 124. |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | base/env: Darwin không có prctl; base-nx86.tap |
| tests/v2/fixtures/nxjc/rendered.test.mjs | 2 | base/env: cùng GPU lock timeout, 3 slots busy; base-nxjc.tap. Đã chạy đường headless Metal được selector chọn, nhưng không lấy được lease nên **không launch Chrome**, không có renderer/ảnh. Không sửa/reap khóa job khác. |
| tests/v2/i1e_activation.test.mjs | 1 | base/env: ENOENT scandir /proc; base-i1e.tap; fixture con của lượt này được dọn theo ancestry + cwd. |
| tests/v2/nx07_migration_scope.test.mjs | 2 | base/env: NX75 supervisor yêu cầu Linux /proc + prctl; base-nx07.tap |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | base/env: cùng assertion startup 220 và unsupported darwin; base-nx75.tap |
| tests/pages/build_pages.test.mjs | 2 | base/env/kế thừa: 619 source-context finding cùng nội dung/hash trên base; base-pages.tap; base-pages-compare.json. Test deploy dùng stub_wrangler và --dry-run; không tài khoản thật, không deploy. |

Danh sách 619 finding pages có SHA-256 `a092b59b6e0d3630c99ae39ac1dd83c96dd303248c1cb7ee598b7b6a7de53094`, bằng base. Log i18n bằng byte base. Các lỗi này không được dùng làm lý do NO-GO của NPCQB; lý do là hợp đồng asset chưa thể thỏa mãn.

Mọi signal thủ công chỉ tới PID fixture thuộc phiên này, sau kiểm cây cha và cwd trong worktree/jobs-out; bằng chứng `owned-watchdog-tree.json`, `owned-watchdog-cleanup.json`, `owned-i1e-tree.json`, `owned-i1e-cleanup.json`. Không kill theo tên/port/base SHA; không lấy cổng của job khác. Detached base được gỡ sau đối chiếu.

Incidental: không có. Không sửa census assertion/registry hay file ngoài WRITE_SET. Không thay js/**, content/**, tools/lib/** hoặc công cụ A2 cũ; không push/deploy/restart/repin assets-storage.

## Fit từng file

Tất cả đường dẫn dưới assets_lite/. Thứ tự số là NEW / OLD / FULL cho bytes; NEW / FULL / OLD cho tris, cạnh hở và mảnh. Dấu — là chưa sinh NEW vì bị chặn, không phải 0.

| File | Bytes NEW / OLD / FULL | Tris NEW / FULL / OLD | Open NEW / FULL / OLD | Components NEW / FULL / OLD |
|---|---:|---:|---:|---:|
| npc4_P1_l0_f0.glb | 1157120 / 734828 / 1962540 | 6746 / 6746 / 1850 | 17 / 17 / 3050 | 1 / 1 / 235 |
| npc4_P1_l0_f1.glb | 1157500 / 734964 / 1962540 | 6746 / 6746 / 1850 | 17 / 17 / 3052 | 1 / 1 / 235 |
| npc4_P1_l1_f0.glb | — / 557880 / 1345200 | — / 6746 / 1850 | — / 17 / 3050 | — / 1 / 235 |
| npc4_P1_l1_f1.glb | — / 558016 / 1345200 | — / 6746 / 1850 | — / 17 / 3052 | — / 1 / 235 |
| npc4_P1_l2_f0.glb | — / 573816 / 1418356 | — / 6746 / 1850 | — / 17 / 3050 | — / 1 / 235 |
| npc4_P1_l2_f1.glb | — / 573952 / 1418356 | — / 6746 / 1850 | — / 17 / 3052 | — / 1 / 235 |
| npc4_P2_l0_f0.glb | 1414956 / 1024052 / 2381684 | 6606 / 6606 / 1849 | 72 / 72 / 3145 | 1 / 1 / 240 |
| npc4_P2_l0_f1.glb | 1415736 / 1024052 / 2381684 | 6606 / 6606 / 1849 | 72 / 72 / 3143 | 1 / 1 / 241 |
| npc4_P2_l1_f0.glb | — / 805792 / 1610584 | — / 6606 / 1849 | — / 72 / 3145 | — / 1 / 240 |
| npc4_P2_l1_f1.glb | — / 805792 / 1610584 | — / 6606 / 1849 | — / 72 / 3143 | — / 1 / 241 |
| npc4_P2_l2_f0.glb | — / 817912 / 1664676 | — / 6606 / 1849 | — / 72 / 3145 | — / 1 / 240 |
| npc4_P2_l2_f1.glb | — / 817912 / 1664676 | — / 6606 / 1849 | — / 72 / 3143 | — / 1 / 241 |
| npc4_P3_l0_f0.glb | 1092000 / 797416 / 1961112 | 6778 / 6778 / 1849 | 4 / 4 / 3011 | 1 / 1 / 284 |
| npc4_P3_l0_f1.glb | 1092032 / 796464 / 1961112 | 6778 / 6778 / 1849 | 4 / 4 / 3005 | 1 / 1 / 282 |
| npc4_P3_l1_f0.glb | — / 603016 / 1276652 | — / 6778 / 1849 | — / 4 / 3011 | — / 1 / 284 |
| npc4_P3_l1_f1.glb | — / 602064 / 1276652 | — / 6778 / 1849 | — / 4 / 3005 | — / 1 / 282 |
| npc4_P3_l2_f0.glb | — / 608276 / 1298008 | — / 6778 / 1849 | — / 4 / 3011 | — / 1 / 284 |
| npc4_P3_l2_f1.glb | — / 607324 / 1298008 | — / 6778 / 1849 | — / 4 / 3005 | — / 1 / 282 |
| npc4_P4_l0_f0.glb | 1099056 / 734752 / 1876516 | 6700 / 6700 / 1850 | 8 / 8 / 3088 | 1 / 1 / 240 |
| npc4_P4_l0_f1.glb | 1099136 / 734616 / 1876516 | 6700 / 6700 / 1850 | 8 / 8 / 3090 | 1 / 1 / 240 |
| npc4_P4_l1_f0.glb | — / 570432 / 1294640 | — / 6700 / 1850 | — / 8 / 3088 | — / 1 / 240 |
| npc4_P4_l1_f1.glb | — / 570296 / 1294640 | — / 6700 / 1850 | — / 8 / 3090 | — / 1 / 240 |
| npc4_P4_l2_f0.glb | — / 583332 / 1356656 | — / 6700 / 1850 | — / 8 / 3088 | — / 1 / 240 |
| npc4_P4_l2_f1.glb | — / 583196 / 1356656 | — / 6700 / 1850 | — / 8 / 3090 | — / 1 / 240 |
| npc4_P5_l0_f0.glb | 1114940 / 756752 / 1869732 | 6750 / 6750 / 1850 | 11 / 11 / 2768 | 1 / 1 / 186 |
| npc4_P5_l0_f1.glb | 1115252 / 756276 / 1869732 | 6750 / 6750 / 1850 | 11 / 11 / 2768 | 1 / 1 / 186 |
| npc4_P5_l1_f0.glb | — / 583680 / 1308588 | — / 6750 / 1850 | — / 11 / 2768 | — / 1 / 186 |
| npc4_P5_l1_f1.glb | — / 583204 / 1308588 | — / 6750 / 1850 | — / 11 / 2768 | — / 1 / 186 |
| npc4_P5_l2_f0.glb | — / 600164 / 1372244 | — / 6750 / 1850 | — / 11 / 2768 | — / 1 / 186 |
| npc4_P5_l2_f1.glb | — / 599688 / 1372244 | — / 6750 / 1850 | — / 11 / 2768 | — / 1 / 186 |
| npc4_P6_l0_f0.glb | 1302372 / 877616 / 2155552 | 6742 / 6742 / 1850 | 12 / 12 / 3132 | 1 / 1 / 236 |
| npc4_P6_l0_f1.glb | 1302736 / 877480 / 2155552 | 6742 / 6742 / 1850 | 12 / 12 / 3142 | 1 / 1 / 239 |
| npc4_P6_l1_f0.glb | — / 714868 / 1605276 | — / 6742 / 1850 | — / 12 / 3132 | — / 1 / 236 |
| npc4_P6_l1_f1.glb | — / 714732 / 1605276 | — / 6742 / 1850 | — / 12 / 3142 | — / 1 / 239 |
| npc4_P6_l2_f0.glb | — / 699172 / 1549596 | — / 6742 / 1850 | — / 12 / 3132 | — / 1 / 236 |
| npc4_P6_l2_f1.glb | — / 699036 / 1549596 | — / 6742 / 1850 | — / 12 / 3142 | — / 1 / 239 |
| npc4_P7_l0_f0.glb | 1306944 / 913604 / 2286544 | 6629 / 6629 / 1850 | 92 / 92 / 3052 | 1 / 1 / 249 |
| npc4_P7_l0_f1.glb | 1307440 / 913472 / 2286544 | 6629 / 6629 / 1850 | 92 / 92 / 3066 | 1 / 1 / 254 |
| npc4_P7_l1_f0.glb | — / 728256 / 1602480 | — / 6629 / 1850 | — / 92 / 3052 | — / 1 / 249 |
| npc4_P7_l1_f1.glb | — / 728124 / 1602480 | — / 6629 / 1850 | — / 92 / 3066 | — / 1 / 254 |
| npc4_P7_l2_f0.glb | — / 723568 / 1602056 | — / 6629 / 1850 | — / 92 / 3052 | — / 1 / 249 |
| npc4_P7_l2_f1.glb | — / 723436 / 1602056 | — / 6629 / 1850 | — / 92 / 3066 | — / 1 / 254 |
| npc4_P8_l0_f0.glb | 1280040 / 908808 / 2223368 | 6496 / 6496 / 1850 | 160 / 160 / 2772 | 2 / 2 / 191 |
| npc4_P8_l0_f1.glb | 1280784 / 909760 / 2223368 | 6496 / 6496 / 1850 | 160 / 160 / 2782 | 2 / 2 / 197 |
| npc4_P8_l1_f0.glb | — / 716652 / 1548560 | — / 6496 / 1850 | — / 160 / 2772 | — / 2 / 191 |
| npc4_P8_l1_f1.glb | — / 717604 / 1548560 | — / 6496 / 1850 | — / 160 / 2782 | — / 2 / 197 |
| npc4_P8_l2_f0.glb | — / 694832 / 1476844 | — / 6496 / 1850 | — / 160 / 2772 | — / 2 / 191 |
| npc4_P8_l2_f1.glb | — / 695784 / 1476844 | — / 6496 / 1850 | — / 160 / 2782 | — / 2 / 197 |

Tổng FULL 80094928 B; OLD 34656720 B. NEW của 16 l0: 19538044 B; chưa có tổng NEW 48. Decoded geometry GPU FULL 37589412 B, OLD 12076884 B; NEW 16 l0 13928444 B. TextureBytes OLD 48 = 167772160 B; đích 48 = 100663296 B. Đúng equality cho 16 l0; không đúng equality cho 32 l1/l2.

## UV, màu và GPU từng file

WS là FULL@1024 / FULL@512 / OLD@512 / NEW@512+dilate / target (%). ΔE là so FULL downsample cùng cách / so OLD, đều chỉ texel phủ; ΔE so OLD chỉ báo cáo. GPU là byte buffer geometry đã decode, deduplicate bufferView dùng bởi thuộc tính/index, chưa driver/skeleton/world. Texture dùng đúng công thức templateBytes: ceil(Σ width×height×4×4/3), ba texture độc lập; cột đích không giả làm kết quả NEW khi chưa có file.

| File | WS F1024 / F512 / OLD / NEW / target (%) | Mean ΔE FULL / OLD | Geometry GPU NEW / OLD (B) | Texture đích / OLD (B) |
|---|---:|---:|---:|---:|
| npc4_P1_l0_f0.glb | 5.674 / 13.988 / 20.008 / 1.483 / 7.674 | 1.2872 / 1.2818 | 913564 / 254948 | 2097152 / 2097152 |
| npc4_P1_l0_f1.glb | 5.673 / 13.986 / 19.965 / 1.483 / 7.673 | 1.2872 / 1.2818 | 913564 / 255084 | 2097152 / 2097152 |
| npc4_P1_l1_f0.glb | 5.674 / 13.988 / 20.008 / — / 7.674 | — / — | — / 254948 | 2097152 / 4194304 |
| npc4_P1_l1_f1.glb | 5.673 / 13.986 / 19.965 / — / 7.673 | — / — | — / 255084 | 2097152 / 4194304 |
| npc4_P1_l2_f0.glb | 5.674 / 13.988 / 20.008 / — / 7.674 | — / — | — / 254948 | 2097152 / 4194304 |
| npc4_P1_l2_f1.glb | 5.673 / 13.986 / 19.965 / — / 7.673 | — / — | — / 255084 | 2097152 / 4194304 |
| npc4_P2_l0_f0.glb | 5.635 / 12.842 / 22.242 / 1.387 / 7.635 | 1.5289 / 1.6061 | 923592 / 264666 | 2097152 / 2097152 |
| npc4_P2_l0_f1.glb | 5.645 / 12.863 / 22.166 / 1.393 / 7.645 | 1.5289 / 1.6061 | 923592 / 264666 | 2097152 / 2097152 |
| npc4_P2_l1_f0.glb | 5.635 / 12.842 / 22.242 / — / 7.635 | — / — | — / 264666 | 2097152 / 4194304 |
| npc4_P2_l1_f1.glb | 5.645 / 12.863 / 22.166 / — / 7.645 | — / — | — / 264666 | 2097152 / 4194304 |
| npc4_P2_l2_f0.glb | 5.635 / 12.842 / 22.242 / — / 7.635 | — / — | — / 264666 | 2097152 / 4194304 |
| npc4_P2_l2_f1.glb | 5.645 / 12.863 / 22.166 / — / 7.645 | — / — | — / 264666 | 2097152 / 4194304 |
| npc4_P3_l0_f0.glb | 3.846 / 9.878 / 17.340 / 0.608 / 5.846 | 1.4169 / 1.4177 | 764188 / 240118 | 2097152 / 2097152 |
| npc4_P3_l0_f1.glb | 3.845 / 9.875 / 17.339 / 0.607 / 5.845 | 1.4169 / 1.4177 | 764188 / 239166 | 2097152 / 2097152 |
| npc4_P3_l1_f0.glb | 3.846 / 9.878 / 17.340 / — / 5.846 | — / — | — / 240118 | 2097152 / 4194304 |
| npc4_P3_l1_f1.glb | 3.845 / 9.875 / 17.339 / — / 5.845 | — / — | — / 239166 | 2097152 / 4194304 |
| npc4_P3_l2_f0.glb | 3.846 / 9.878 / 17.340 / — / 5.846 | — / — | — / 240118 | 2097152 / 4194304 |
| npc4_P3_l2_f1.glb | 3.845 / 9.875 / 17.339 / — / 5.845 | — / — | — / 239166 | 2097152 / 4194304 |
| npc4_P4_l0_f0.glb | 8.732 / 20.183 / 23.955 / 3.367 / 10.732 | 1.2154 / 1.2367 | 837212 / 253452 | 2097152 / 2097152 |
| npc4_P4_l0_f1.glb | 8.718 / 20.157 / 23.896 / 3.360 / 10.718 | 1.2154 / 1.2367 | 837212 / 253316 | 2097152 / 2097152 |
| npc4_P4_l1_f0.glb | 8.732 / 20.183 / 23.955 / — / 10.732 | — / — | — / 253452 | 2097152 / 4194304 |
| npc4_P4_l1_f1.glb | 8.718 / 20.157 / 23.896 / — / 10.718 | — / — | — / 253316 | 2097152 / 4194304 |
| npc4_P4_l2_f0.glb | 8.732 / 20.183 / 23.955 / — / 10.732 | — / — | — / 253452 | 2097152 / 4194304 |
| npc4_P4_l2_f1.glb | 8.718 / 20.157 / 23.896 / — / 10.718 | — / — | — / 253316 | 2097152 / 4194304 |
| npc4_P5_l0_f0.glb | 6.175 / 14.746 / 18.751 / 1.483 / 8.175 | 1.0488 / 1.1171 | 794192 / 232304 | 2097152 / 2097152 |
| npc4_P5_l0_f1.glb | 6.164 / 14.725 / 18.816 / 1.481 / 8.164 | 1.0488 / 1.1171 | 794192 / 231828 | 2097152 / 2097152 |
| npc4_P5_l1_f0.glb | 6.175 / 14.746 / 18.751 / — / 8.175 | — / — | — / 232304 | 2097152 / 4194304 |
| npc4_P5_l1_f1.glb | 6.164 / 14.725 / 18.816 / — / 8.164 | — / — | — / 231828 | 2097152 / 4194304 |
| npc4_P5_l2_f0.glb | 6.175 / 14.746 / 18.751 / — / 8.175 | — / — | — / 232304 | 2097152 / 4194304 |
| npc4_P5_l2_f1.glb | 6.164 / 14.725 / 18.816 / — / 8.164 | — / — | — / 231828 | 2097152 / 4194304 |
| npc4_P6_l0_f0.glb | 5.945 / 14.821 / 21.983 / 1.522 / 7.945 | 1.5388 / 1.6256 | 918480 / 259300 | 2097152 / 2097152 |
| npc4_P6_l0_f1.glb | 5.945 / 14.823 / 22.031 / 1.525 / 7.945 | 1.5388 / 1.6256 | 918480 / 259164 | 2097152 / 2097152 |
| npc4_P6_l1_f0.glb | 5.945 / 14.821 / 21.983 / — / 7.945 | — / — | — / 259300 | 2097152 / 4194304 |
| npc4_P6_l1_f1.glb | 5.945 / 14.823 / 22.031 / — / 7.945 | — / — | — / 259164 | 2097152 / 4194304 |
| npc4_P6_l2_f0.glb | 5.945 / 14.821 / 21.983 / — / 7.945 | — / — | — / 259300 | 2097152 / 4194304 |
| npc4_P6_l2_f1.glb | 5.945 / 14.823 / 22.031 / — / 7.945 | — / — | — / 259164 | 2097152 / 4194304 |
| npc4_P7_l0_f0.glb | 6.584 / 16.127 / 21.545 / 2.030 / 8.584 | 1.3811 / 1.3891 | 930722 / 264196 | 2097152 / 2097152 |
| npc4_P7_l0_f1.glb | 6.582 / 16.124 / 21.448 / 2.030 / 8.582 | 1.3811 / 1.3891 | 930722 / 264060 | 2097152 / 2097152 |
| npc4_P7_l1_f0.glb | 6.584 / 16.127 / 21.545 / — / 8.584 | — / — | — / 264196 | 2097152 / 4194304 |
| npc4_P7_l1_f1.glb | 6.582 / 16.124 / 21.448 / — / 8.582 | — / — | — / 264060 | 2097152 / 4194304 |
| npc4_P7_l2_f0.glb | 6.584 / 16.127 / 21.545 / — / 8.584 | — / — | — / 264196 | 2097152 / 4194304 |
| npc4_P7_l2_f1.glb | 6.582 / 16.124 / 21.448 / — / 8.582 | — / — | — / 264060 | 2097152 / 4194304 |
| npc4_P8_l0_f0.glb | 4.991 / 12.572 / 16.391 / 1.357 / 6.991 | 1.1279 / 1.1905 | 882272 / 244204 | 2097152 / 2097152 |
| npc4_P8_l0_f1.glb | 5.006 / 12.601 / 16.566 / 1.366 / 7.006 | 1.1279 / 1.1905 | 882272 / 245156 | 2097152 / 2097152 |
| npc4_P8_l1_f0.glb | 4.991 / 12.572 / 16.391 / — / 6.991 | — / — | — / 244204 | 2097152 / 4194304 |
| npc4_P8_l1_f1.glb | 5.006 / 12.601 / 16.566 / — / 7.006 | — / — | — / 245156 | 2097152 / 4194304 |
| npc4_P8_l2_f0.glb | 4.991 / 12.572 / 16.391 / — / 6.991 | — / — | — / 244204 | 2097152 / 4194304 |
| npc4_P8_l2_f1.glb | 5.006 / 12.601 / 16.566 / — / 7.006 | — / — | — / 245156 | 2097152 / 4194304 |

## Contact và khoảng trống

Studio đã có mã: lib/three + GLTFLoader/MeshoptDecoder, actorMaterial, createDayNight 10:00, installToneMapping, Idle frame 0, DPR1, 1280×720, qaTier=1&quality=lite, FOV **60°** đọc từ js/main.js:137, camera ngang ngực cách 3,0 m. T1 dùng antialias=false và không shadow như main.js. Ba root loopback /full /new /old; source SHA và browser SHA kiểm với manifest; một persistent browser/lease trong lượt A5; ANGLE Metal, từ chối renderer phần mềm. Crop 200% có thêm cả P3_l0_f0 và f1.

**FAIL / CHƯA CHỤP**: không có contact_T1_3m.png, không có renderer WebGL hay crop để tự duyệt. 32 ô review NEW (4 biến thể × 2 góc × face/hair/hem/shoes) đều chưa review; không ghi PASS hình ảnh. Không có owner/visual approval. Chưa đo FPS in-game: NPCQBpin phụ trách; iPhone thật do chủ dự án kiểm.

Không có `npcqb_lite.tar`, `npcqb_lite.tar.sha256` hoặc `NPCQB_MANIFEST.json` hợp lệ 48 file. Không ghi dòng NPCQB_BUNDLE giả. Manifest generator được test bằng fixture, không thay thế bằng chứng của 48 asset thật. Cổng Provides về bundle là FAIL; hai export buildVariant/wrongShare là PASS.

## NPCQB (2026-11-14)

Kiểm kê từng map của mọi biến thể trước khi suy từ P6 l0 ra cả bộ. Pin giống nhau không làm mô tả kích thước/MIME trở thành đúng. Lưới FULL vẫn có vài cạnh hở nguồn: giữ đúng topology, không tuyên bố nguồn kín tuyệt đối. Phân biệt component hình học qua đỉnh hàn với chart UV nối qua cạnh; giữ cùng tolerance cho FULL/NEW/OLD. Verifier/publisher phải hoạt động khi encoder hoàn toàn vắng. Khi hợp đồng nguồn mâu thuẫn, báo đúng file/cổng và giữ NO-GO; không đổi ngưỡng để có bundle.

STATUS: NO-GO: 32 nguồn l1/l2 mâu thuẫn cổng MIME PNG/FULL và textureBytes = OLD; chưa có bundle/contact 48 file
