# NQOC — 6 bộ trang phục full/lite

Kết quả: đã dựng, đóng gói và chụp đủ 12 GLB; chưa đủ điều kiện GO. A3 còn 67 vi phạm bắt buộc: 57 lỗi chuyển động và 10 vùng màu. Sáu lỗi tà/vạt được ghi riêng để NQOE/F áp dụng quy tắc body-only; các lỗi này không được dùng làm lý do duy nhất cho NO-GO.

Bằng chứng nằm tại `$OUT=/Users/macstudio/hp-world-work/jobs-out/NQOC`. Bundle là bản bàn giao kiểm tra, chưa được chứng nhận để phát hành. Không có push, deploy, cài đặt, tải xuống hay gọi API trả phí; không thay đổi ref assets-storage hoặc pin game.

## A0 — hợp đồng và nguồn

Đã đọc CLAUDE.md, KNOWLEDGE.md §5 và quyết định lossy 31/10, kế hoạch C1–C8, mô tả đồng phục nữ, ghi chú rig/PBR, script patch-out và quyền logo. C5 thuộc NQOD5; pin thuộc NQOE/F. Không đọc final_gate.log.

- Base: d156b2031efd; pin tham chiếu và parent hiện có: 0120be106238; nhánh làm việc: mac/NQOC.
- Manifest đầu vào: f4c33d0be768; prompts: fd45a344ae64; logo: 172d6bdf39ce; quyền logo: 1b5a025b373f.
- Generator: 4e671e60fa11. gltfpack 1.3.0: library.js=fdeee2ee7b38, library.wasm=ddd1658ec64b; tham số `-c -noq -kv -kn -km -ke`.
- Tất cả REQUIRES/REQUIRES_NOT trên base đạt: requires.json. Có object pin và origin/assets-storage trên Mac; không fetch.

`NQO_MESHY_ALL files=24 sha256=OK P2=_r1 actionIds=OK logo=OK gltfpack=OK`

| Tag | Nguồn | rig SHA | anim SHA | front SHA | back SHA |
| --- | --- | --- | --- | --- | --- |
| P1 | v0 | 608adfa230d3 | c55f4306795d | 5885262996b7 | 4b5401856df4 |
| P2 | _r1 | 62d124752322 | 79d9fe543f77 | e1a8a741807d | feb9b098c59f |
| P3 | v0 | f63b7ff4f931 | ecfba78c97f6 | 1b022447d425 | 7cd59c9010b8 |
| P4 | v0 | 963526ac7da1 | 71a6701865d2 | 4f55d1b39d3d | ab3c7ac0d63c |
| P5 | v0 | 60182527f5dd | 7b11da353bb0 | 6ddcac92b9de | 0baa0bee2ba4 |
| P6 | v0 | 9dc2fec76487 | 5b918054cec7 | d41e8c9f7619 | ca5557eacd29 |

Action IDs nam = 0,566,14,28,50,57,33,53; nữ = 0,1,14,290,50,58,32,52. Đã đối chiếu đúng thứ tự với prompts. Mọi tệp được xác minh SHA trước khi dùng; P2 dùng _r1.

## TASK 1–4 — công cụ và sản phẩm

export.py tham số hoá đường dẫn, so ordered UV/index trước khi khôi phục cả ba map từ rig, đổi NLA bằng tiền tố key có phân biệt hoa thường, từ chối clip thiếu/lạ và giữ đúng tám vai. Giữ lưới 30 Hz và zero-start NLA để không thêm frame hold; post có gate duration so nguồn. Full/lite theo đường decimate của N1, giữ armature, bốn trọng số chuẩn hoá và tangent. P1 chừa hai tam giác cho quad. Tà/vạt xử lý trước decimate, ba lượt smoothing dùng chung láng giềng ở seam, thử tối đa hai bộ tham số.

build.mjs cung cấp stage/post/pack/verify/dry. Post giữ Y và toàn bộ chuyển động khác khi cố định X/Z của Hips; sửa albedo theo mask Lab/chiều cao và hạt giống da ở mặt/tay/đầu. Normal/MR giữ PNG. Base JPEG q90 4:4:4; lite lấy từ donor full đã sửa và resize 1024, không tái nén từ JPEG đã giải mã. Geometry pack và splice ảnh đều được kiểm rigIdentity. Worker stack riêng tránh giới hạn spread của packer dùng chung mà không sửa file read-only.

Verify đọc bundle độc lập, không khởi tạo sharp hoặc nạp encoder. Nó kiểm ustar chuẩn, danh sách chính xác, SHA/bytes, glTF, meshopt, tên khớp, clip, map và đo lại facts. Không có đường dẫn host trong manifest. Source task IDs nằm trong asset.extras; provenance logo chỉ gắn P1/P2.

Bộ test dùng fixture tự sinh, dưới 200 KB mã nguồn. Test đầu tiên đỏ đúng assertion NQOC rename trên base; toàn bộ 14 ca đỏ bằng assertion, không timeout/SyntaxError/skip. Final: 14 pass, 0 fail, 0 skip, cả plain Node lẫn --import register. Có ca sai key, freeze Y, màu/texel ngoài mask, alpha logo, footprint/gutter, giữ rig khi splice, hai tar giống byte và từ chối tamper/missing/extra/misname/header sai.

## A2–A5 — bảng 12 tệp

Mọi tệp có 24 khớp trùng JOINTS và tên tại pin, tám clip, ba map PBR (2048 full/1024 lite). P1 có thêm duy nhất một ảnh logo 256² cho quad RightArm. Mọi full nằm trong 25.000–29.900 tris, lite 12.000–14.900; chiều cao trong ±2%; lite dưới 8 MiB. Không có OVERSIZE_NEEDED.

| Tệp | SHA (12) | Bytes | Tris | Height m | texGpuBytes | headTop m | bunBack m | Δ RGB max |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `assets/n2/nq_cn_female.glb` | f7d99166ac10 | 14091900 | 29257 | 1.58000 | 67108860 | 1.58000 | -0.15186 | 9 |
| `assets/n2/nq_cn_male.glb` | 62928192f9e8 | 11308384 | 29900 | 1.70000 | 67108860 | 1.70000 | -0.14059 | 7 |
| `assets/n2/nq_hs_female.glb` | 66b46c2da84b | 12223960 | 29899 | 1.58000 | 67108860 | 1.58000 | -0.16262 | 28 |
| `assets/n2/nq_hs_male.glb` | 763c955436e1 | 10827876 | 29900 | 1.70007 | 67458384 | 1.70007 | -0.14353 | 14 |
| `assets/n2/nq_le_female.glb` | 6c18f3be3d60 | 12331684 | 29900 | 1.60000 | 67108860 | 1.60000 | -0.13239 | 2 |
| `assets/n2/nq_le_male.glb` | 100a13864d62 | 10132836 | 29900 | 1.71000 | 67108860 | 1.71000 | -0.13670 | 1 |
| `assets_lite/n2/nq_cn_female.glb` | f2c6bd35f755 | 5694872 | 14900 | 1.58519 | 16777212 | 1.58050 | -0.15246 | 9 |
| `assets_lite/n2/nq_cn_male.glb` | 047165d7cb03 | 4730804 | 14900 | 1.70318 | 16777212 | 1.70318 | -0.14101 | 8 |
| `assets_lite/n2/nq_hs_female.glb` | ec41fbf28bd3 | 5117040 | 14900 | 1.58220 | 16777212 | 1.58188 | -0.16278 | 28 |
| `assets_lite/n2/nq_hs_male.glb` | e35db9b00500 | 4716496 | 14900 | 1.70014 | 17126736 | 1.70019 | -0.14321 | 14 |
| `assets_lite/n2/nq_le_female.glb` | 02690f157fad | 5158400 | 14900 | 1.60176 | 16777212 | 1.60000 | -0.13237 | 2 |
| `assets_lite/n2/nq_le_male.glb` | c3b8fb07b1b8 | 4255868 | 14900 | 1.71006 | 16777212 | 1.71038 | -0.13723 | 1 |

headTop/bunBack là max Y và min Z của bind vertices chịu Head/head_end/headfront trên 0,5; đơn vị mét. texGpuBytes = RGBA8 cùng toàn bộ mip, bao gồm ảnh quad nếu có.

| Profile | Ngân sách MiB | 6 full texture MiB | 6 lite texture MiB | Full / budget | Lite / budget |
| --- | --- | --- | --- | --- | --- |
| T1 | 300 | 384.33 | 96.33 | 128.11% | 32.11% |
| T2M | 450 | 384.33 | 96.33 | 85.41% | 21.41% |

Full vượt ngân sách T1 chỉ với texture; T2M còn khoảng 65,67 MiB cho phần khác. Đây không phải tổng bộ nhớ cảnh, VRAM đo thực hay kết quả FPS; NQOE vẫn phải đo sáu người trong world. Chi tiết: texture_budget.json.

## A3 — các gate chưa đạt

Tất cả clip đã lấy mẫu khớp 30 Hz, kiểm finite; feet surface 12 Hz gồm hai đầu. Hips Walk/Run không có drift ngang đáng kể và đều ≤2 cm. Bản cuối bake 30 Hz và đưa đầu NLA từ frame 1 về frame 0, bỏ padding do importer tạo. Cả tám duration khớp anim.glb trong 10⁻⁵ s; Walk/Run khớp phép đo raw trong 0,1 mm/0,01°. Không cắt source clip hoặc đổi Y để che lỗi nguồn. Còn 39 lỗi feet height và 18 lỗi seam. Các số dưới đây đo trên full; lite có cùng skeleton/clip và lỗi tương ứng trong gates.json.

| Tag | Walk slide mm | Run slide mm | Walk seam ° | Run seam ° | Feet min m |
| --- | --- | --- | --- | --- | --- |
| P1 | 17.804 | 19.414 | 5.575 | 14.773 | -0.02595 |
| P2 | 15.188 | 17.695 | 0.000 | 14.829 | -0.02634 |
| P3 | 18.015 | 7.045 | 8.890 | 15.321 | -0.03116 |
| P4 | 11.390 | 17.512 | 0.001 | 13.679 | -0.02740 |
| P5 | 22.599 | 18.585 | 5.353 | 14.544 | -0.03411 |
| P6 | 13.917 | 17.867 | 0.000 | 14.595 | -0.03172 |

Giới hạn là slide <30 mm; seam Idle/Walk/Run/Sit/Phone ≤3° mỗi bone; feet ≥−0,02 m. Còn 57 lỗi chuyển động qua 12 tệp. raw_input_motion.json lưu phép đo trực tiếp trên input sau rename/freeze, trước Blender; timing_comparison.json đối chiếu với cả 12 output. Tất cả Walk/Run đã đạt footSlide <30 mm; các lỗi motion còn lại là seam và feet height. raw_input_motion_all.json xác nhận các seam và phần lớn ground-contact đã có trong raw. Một lỗi xuất hiện thêm ở P4 lite/Phone: min feet −21,17 mm, raw −18,13 mm; cần sửa ảnh hưởng decimate/weights, không quy lỗi này cho nguồn.

Chuyển L* dùng đúng tỷ lệ median với clamp 0,75–1,35, a*/b* dịch theo target−median. Một số nguồn quá tối để đạt mục tiêu trong phép biến đổi này; không nới clamp hoặc làm phẳng vải để ép gate. 10 vùng sau vẫn vượt 6 mỗi kênh sau encode:

| Tệp | Vùng | Median RGB | Target RGB | Δ RGB tuyệt đối |
| --- | --- | --- | --- | --- |
| `assets/n2/nq_cn_female.glb` | gown | 22/34/77 | 31/42/85 | 9/8/8 |
| `assets/n2/nq_cn_male.glb` | gown | 27/38/78 | 31/42/85 | 4/4/7 |
| `assets/n2/nq_hs_female.glb` | navy | 3/22/61 | 31/42/85 | 28/20/24 |
| `assets/n2/nq_hs_female.glb` | trousers | 15/21/35 | 30/36/51 | 15/15/16 |
| `assets/n2/nq_hs_male.glb` | trousers | 16/22/37 | 30/36/51 | 14/14/14 |
| `assets_lite/n2/nq_cn_female.glb` | gown | 22/34/76 | 31/42/85 | 9/8/9 |
| `assets_lite/n2/nq_cn_male.glb` | gown | 27/38/77 | 31/42/85 | 4/4/8 |
| `assets_lite/n2/nq_hs_female.glb` | navy | 3/21/61 | 31/42/85 | 28/21/24 |
| `assets_lite/n2/nq_hs_female.glb` | trousers | 15/21/35 | 30/36/51 | 15/15/16 |
| `assets_lite/n2/nq_hs_male.glb` | trousers | 16/22/37 | 30/36/51 | 14/14/14 |

Tà/vạt: đã đo cả bộ 1 và 2, chọn bộ 1 cho cả P3/P4/P6 vì giảm sai lệch chuẩn hoá xấu nhất trên hai tier. Ngưỡng p99 ≤1,5; max ≤2; đảo tam giác ≤0,5%. Edges có chiều dài bind trên 1 µm; loại tam giác diện tích số học bằng không. Chi tiết 20 mẫu mỗi bộ tham số (4 clip × 5 thời điểm) và lựa chọn: metrics.json/drapeSelection.

| Tệp | Bộ giữ | Stretch p99 | Stretch max | Inverted % |
| --- | --- | --- | --- | --- |
| `assets/n2/nq_cn_female.glb` | 1 | 1.497 | 13.399 | 1.641 |
| `assets/n2/nq_cn_male.glb` | 1 | 1.762 | 57.046 | 1.578 |
| `assets/n2/nq_le_female.glb` | 1 | 6.119 | 117.246 | 4.943 |
| `assets_lite/n2/nq_cn_female.glb` | 1 | 1.495 | 28.918 | 1.622 |
| `assets_lite/n2/nq_cn_male.glb` | 1 | 2.087 | 45.645 | 1.566 |
| `assets_lite/n2/nq_le_female.glb` | 1 | 4.664 | 115.187 | 5.577 |

DRAPE_FAIL NQO_P3_nq_cn_m {"tier":"full","sets":2,"selected":1,"p99":1.7617194585323765,"max":57.04569487463915,"invertedPct":1.5778582514226591}
DRAPE_FAIL NQO_P3_nq_cn_m {"tier":"lite","sets":2,"selected":1,"p99":2.086775227439365,"max":45.64470450200695,"invertedPct":1.5661707126076743}
DRAPE_FAIL NQO_P4_nq_cn_f {"tier":"full","sets":2,"selected":1,"p99":1.4969417329688386,"max":13.398769314391407,"invertedPct":1.6413062061890922}
DRAPE_FAIL NQO_P4_nq_cn_f {"tier":"lite","sets":2,"selected":1,"p99":1.4954036663283052,"max":28.917656411480014,"invertedPct":1.6223231667748215}
DRAPE_FAIL NQO_P6_nq_le_f {"tier":"full","sets":2,"selected":1,"p99":6.118633383688106,"max":117.2457304818238,"invertedPct":4.942580499887413}
DRAPE_FAIL NQO_P6_nq_le_f {"tier":"lite","sets":2,"selected":1,"p99":4.66429480256711,"max":115.18652433619866,"invertedPct":5.576841209025117}

## Logo, patch-out và A6

Logo sạch 512×369; sai tỉ lệ 0.0857%; mean ΔE2000 opaque so nguồn cùng kích thước 0.9972 ≤3. Flood-fill chỉ nền trắng nối border, giữ trắng kín bên trong. P1 density 53.6 px <64 nên dùng quad skinned RightArm 256², một primitive bổ sung; P2 bake 89.2 px. P2 có khoảng cách hình học tối thiểu 1.20 cm trên dải navy.

P1 đã xoá 1692 texel xanh tối; mask sau hai dilation 7×7 là 3087 texel. Có supplement hẹp cho miếng nguồn tối dưới ngưỡng b0 và vùng chịu trọng số vai. Sau JPEG: 0 navy trong chest band ở full và lite; kiểm fringe sau codec vẫn lấy lại từ donor raw. 20 render front P1 (T1/T3) có 0 navy trên 32.953 pixel ngực nhìn thấy theo raster depth/perspective của Spine01/02; render_chest_check.json và log ghi mask SHA/camera/source SHA. Pocket edge energy ratio full 1.082, lite 1.266; cạnh túi nhìn thấy trong crop. P1 không có bảng tên/chữ trên ngực. P2 shoulders/back band còn 0 navy ở cả hai tier.

Bảng tên P2 dùng Canvas2D trong Chrome CPU, font Be Vietnam Pro 700 latin/latin-ext/vietnamese của repo. Check Ô/Ề đều true; ink-band khác O/E là 408/721 pixel. Nguồn font và master PNG có SHA trong decals/name_tag.json. Dilation 8 px chỉ đệm gutter ngoài đảo UV, không làm logo/bảng tên lan trên vải.

A6: một browser trong một lease của lượt chụp cuối, ANGLE Metal trên Apple M5 Ultra; T1/lite và T3/full. Ngày 10:00, tone mapping và FOV 60 của game, 1280×720, 3 m. 240 ảnh gốc = 6 bộ × 2 tier × 10 thời điểm × front/3⁄4; Walk/Run 25/75%, Sit giữa clip. Có sáu ảnh 2 m cho logo/bảng tên và crop phóng nearest, 12 contact sheets. 246 lượt chụp đối chiếu served SHA với manifest; 0 lỗi browser/HTTP/WebGL. preview/index.json ghi renderer, tier, camera và SHA.

| Bộ | T1/T3 tự kiểm | Kết luận hình ảnh |
| --- | --- | --- |
| P1 | Đã xem đủ 20 khung mỗi tier + crop | Ngực trắng, cạnh túi còn, không tag; logo tay phải. Không thấy lỗ/spike thân tại các mẫu. |
| P2 | Đã xem đủ 20 khung mỗi tier + crop | Vai/lưng trắng theo mask; logo trên viền tay, bảng tên ngực trái. Master có dấu đúng; chữ ở crop 2 m quá nhỏ để chứng nhận khả năng đọc từng dấu. |
| P3 | Đã xem đủ 20 khung mỗi tier | Vạt/gấu méo khi Run/Sit: DRAPE_FAIL. |
| P4 | Đã xem đủ 20 khung mỗi tier | Vạt đổi hình và xuyên/đè quanh chân khi Sit: DRAPE_FAIL. |
| P5 | Đã xem đủ 20 khung mỗi tier | Không thấy lỗ/spike thân tại mẫu; màu vest/cà vạt/áo đạt median. |
| P6 | Đã xem đủ 20 khung mỗi tier | Tà nhọn/gấp và đè chân ở Run/Sit: DRAPE_FAIL; màu ngà đạt. |

Các tư thế tĩnh không chứng minh loop mượt hoặc foot-slide đạt; A3 vẫn FAIL. Đây là tự kiểm của job, không phải duyệt hình ảnh của chủ dự án. Không chứng nhận iPhone/FPS. C5 và fallback body-only do NQOD5/NQOE/F tiếp tục theo kế hoạch.

## A4, A7 — bundle và dry publish

Hai pack vào thư mục mới giống nhau từng byte: 100755968 bytes. Manifest được sinh lại từ 12 tệp; verify exit 0. Final generator và SHA GLB khớp index preview. File giữ để bàn giao: post/ (12 GLB cuối), nqoc_assets.tar, nqoc_assets.tar.sha256, NQOC_MANIFEST.json, metrics.json, gates.json, texture_budget.json, preview/ và các log. Export/probe/candidate, các tar lặp và profile browser đã dọn; log/JSON của cả hai bộ export còn trong logs/.

Dry index riêng read-tree parent hiện có; đúng 12 đường dẫn A. Tree 6fd03c595e9e, dangling dry commit f016a507756a; 6/6 dòng nq có lite OK trong dry_check.log, exit 0. Ref trước/sau không đổi. Worktree detached ở base, pin/N2_FILES chỉ sửa tạm; symlink node_modules gỡ bằng rm rồi kiểm không tồn tại, worktree đã gỡ. Không commit/update assets-storage.

## A0–A9 — exits và hồi quy

| Gate | Exit/kết quả | Bằng chứng |
| --- | --- | --- |
| A0 | 0 | preflight.log, requires.json, inputs.json, stage.log |
| A1 base-red | 1: 14 fail / 0 skip | base_red_complete.log; assertion NQOC rename đầu tiên |
| A1 final | 0: 14/0/0 cả plain và preload | final_tests.log, final_tests_preload.log |
| A2 | 0: sáu Blender, cả full+lite | exports_30.log; bản cuối hai Blender × hai thread CPU, đủ cả hai bộ drape |
| A3 | 1: 67 lỗi bắt buộc + 6 DRAPE_FAIL được phép | audit.log, gates.json, metrics.json |
| A4 | 0: byte-identical + verify | pack_twice.json, verify.log; tests tamper/inventory/header |
| A5 | 0: đo texture budget | texture_budget.json; chưa đo toàn cảnh |
| A6 | 0 capture, visual có DRAPE_FAIL và giới hạn chữ 2 m | preview/index.json, 12 sheets + 6 crops |
| A7 | 0 | dry_check.log, dry.json; 6 full/lite OK |
| A8 regressions | 0: 34 pass / 0 fail / 0 skip | regression.log; a2g_npc4_geom, clipbank, export |
| A8 brand | 0 | brand.log; 0 content hits |
| A8 selector | TEST_SELECT pass=1480 fail=18 files=132 ms=1819999 skip=22 | test_select_run.log; 18 lỗi trùng base/env |
| A8 bổ sung | TEST_SELECT pass=121 fail=0 files=12 ms=66427 | test_select_additional.log; exit 0; coverage tổng 144/144 tệp |
| A9 | PASS phạm vi | scope.json, diff_stat.txt; chỉ WRITE_SET; Incidental: không có |

TEST_SELECT pass=1480 fail=18 files=132 ms=1819999 skip=22

TEST_SELECT pass=121 fail=0 files=12 ms=66427

SELECTOR_FULL_SKIPPED: helper fixture mới bị 56 test census đọc (>40), selector yêu cầu FULL; spec cấm full suite. related_tests.json ghi selection từng tệp, khôi phục đúng selectedBeforeFull bằng reach/modes/stem rồi hợp với ba regression bắt buộc. CLI --files-from tập test liên quan chạy --run --no-cache, full=no; timeout của mọi test_select là 5.400 giây. Chờ slot được giữ nguyên, không coi là NO-GO. Lượt đầu 132 tệp; công cụ audit và báo cáo thêm 12 tệp trong closure cuối, đã chạy qua cùng API runner với slot/serial/quarantine của selector. Tổng 144/144 tệp, full=false; selector_coverage.json đối chiếu hai tập, test_select_expanded.json lưu selection cuối. Cả 121 ca bổ sung xanh. Helper slot có thể trả null sau thời gian chờ; wrapper dùng release tùy chọn và lượt cuối exit 0.

Các lỗi kế thừa được đối chiếu trên detached base, ghi base/env, không dùng chúng làm lý do NO-GO cho deliverable:

| Tệp test | Nguyên nhân trùng base | Log base |
| --- | --- | --- |
| e3b_buildings | Thiếu audit/herokit_keep_v1.json | base_env_root.log |
| nx77_traffic_fixture_isolation | Memory evidence unavailable-on-darwin | base_env_root.log |
| nx20_hermetic_inputs | g5b sai số float khoảng 2e-16 | base_env_root.log |
| nx86_mackit_negative_fixture | prctl không có trên macOS | base_env_root.log |
| v2/i1e_activation | scandir /proc không tồn tại | base_env_i1e.log |
| v2/nx07_migration_scope | NX75 supervisor chỉ hỗ trợ Linux | base_env_nx07.log |
| v2/nx75_migration_fixture_lifetime | Linux supervisor; startup không được giữ | base_env_nx75.log |
| pages/build_pages | Các source-context refusal có sẵn | base_env_pages.log |
| pages/rg4e_ui_text | Oracle residual cũ cho world labels | base_env_pages.log |

I1e để lại hai fixture detached sau lỗi /proc: chỉ dọn PID do lượt này tạo, đã xác minh ancestry tới shell sở hữu và cwd trong worktree. owned_fixture_cleanup.jsonl và base_owned_fixture_cleanup.json lưu PID/chuỗi cha/cwd trước SIGTERM. Không signal theo tên, cổng hoặc SHA. Các browser của công cụ đều headless; selector chạy test hiện có như đã chọn, không từ chối chỉ vì browser.

## Vướng gì / tính gì / cần quyết gì

- Vướng: A3 còn 57 lỗi motion (39 feet, 18 seam) và 10 vùng màu; bounded lightness correction chưa kéo được nguồn tối về palette. Tà/vạt cả hai bộ tham số không đạt; crop bảng tên 2 m không đủ rõ để xác nhận từng dấu bằng mắt.
- Tính: bàn giao code, tar xác định byte và toàn bộ bằng chứng NO-GO; giữ transform đã quy định, không nới gate. Cần sửa loop/ground contact, gồm P4 lite/Phone, trên dữ liệu đã có hoặc nhận clip nguồn đạt gate; cần nguồn màu phù hợp phép correction giới hạn rồi kiểm lại.
- Cần quyết: điều phối chốt cách sửa motion/màu trước vòng nghiệm thu mới. NQOE/F xử lý body-only theo quy tắc đã có; không cần publish trong job này.

## NQOC (2026-11-14)

Meshy key prefix và PBR rig cần kiểm độc lập với preview. Mask xương không đủ cho áo: miếng ngực P1 chủ yếu chịu vai và quá tối so b0; supplement phải giới hạn hình học và giữ cạnh túi. Dilation decal cần đệm gutter, không mở rộng mực trên vải. Gate 0 navy phải đo lại sau JPEG/resize từ donor raw. Clamp L* có thể làm palette không đạt dù thuật toán đúng, nên phải giữ FAIL thay vì nới ngưỡng. Phải so trực tiếp raw anim.glb: bake 24 fps và một frame hold đầu NLA làm sai stance dù key names đúng. Bản cuối 30 Hz/zero-start có gate duration và đối chiếu raw. Một preview tĩnh đẹp không thay được seam/stance measurements; texture budget không thay được đo toàn cảnh.

NQOC_BUNDLE sha256=ae76df9bda8ae78ff2f7830e7df57772b14e16666053b553eb3c5fe368202d4c files=12 parent=0120be106238e95d8db230ce960061a1defa15ec
STATUS: NO-GO: A3 còn 57 lỗi chuyển động và 10 vùng màu vượt ngưỡng.
