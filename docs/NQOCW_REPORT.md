# NQOCW — 2 đồng phục mùa đông, full/lite

Đã bổ sung profile `nqocw`, dựng và đóng gói đúng 4 GLB; chưa đủ điều kiện GO. A3 có 34 lỗi bắt buộc, A6 tự kiểm FAIL. Bundle này chỉ để kiểm tra và bàn giao, chưa đủ điều kiện phát hành. Không có push, deploy, thay pin hoặc cập nhật assets-storage.

## A0 — nguồn và hợp đồng

Base trước sửa: `7b0a9ffce026`; nhánh riêng `mac/NQOCW`. Pin P và OLD: `0120be106238`. Đã đọc CLAUDE.md, phần Meshy/quyết định lossy 31/10 trong KNOWLEDGE.md, tools/char/nqo, docs/NQOC_REPORT.md, kế hoạch C1–C8 và các đầu vào qua MAC_ATTACH. Bài học của job ghi ở cuối báo cáo theo WRITE_SET.

REQUIRES/REQUIRES_NOT đo bằng git show/cat-file trên base: 14/14 PASS (requires.json). Manifest có đúng P7/P8, key nq_hsw, v0, rig 1,70/1,58 m; 8/8 tệp khớp SHA. Action IDs nam/nữ và rename map khớp prompts. Logo + gltfpack 1.3.0 JS/WASM khớp SHA yêu cầu. P có local commit và origin/assets-storage có sẵn; không fetch. Log: preflight.log, inputs.json, stage.json.

NQO_MESHY_WINTER_ALL entries=2 files=8 sha256=OK actionIds=OK rename=OK logo=OK gltfpack=OK

| Nguồn | SHA256 |
| --- | --- |
| MANIFEST đầu vào | `24da90b22fed7848fea0ba5f043bf3a218af486d7b8124337d26df89e202db22` |
| Prompts | `fd45a344ae647dbc4a64f27c8323cf9456f87840a55d8a4d0788878e706b0771` |
| Logo gốc | `172d6bdf39ce9dd97eaf9ea9acbbe59dd818d713ae930d5005a94a23741cf1ac` |
| Quyền logo | `ea4a63713f034008a04f6f23763de85ccdfcb407856447e9b295c8346c91dd5d` |
| Generator | `bb86eeaf7c33077375c45bc6844fddd261f6f94e6a7d9c3d832aab5fd40b74f3` |
| library.js | `fdeee2ee7b3828939fc6d346b4f6452201e0c9cd0994e0dd743f2a4d86704ee9` |
| library.wasm | `ddd1658ec64b95916dc2b8d5ecff906501c178b5aa2df2fbf22eb8ae5422a417` |

## Tệp bàn giao và số đo

Tar: nqocw_assets.tar, 29648384 bytes, SHA256 `454512668eb939b453d19870bbb3a67860a416a903ba46a0e6607a5dee27b56f`; đi kèm .sha256 đúng basename, NQOCW_MANIFEST.json, metrics.json, gates.json, texture_budget.json và preview/. GLB cuối nằm ở post/. Không commit GLB/PNG/tar/logo vào source.

| Path | Bytes | SHA256 đầy đủ cho NQOE | Tris | Base/normal/MR px | texGpuBytes | Height m | headTop / bunBack m |
| --- | ---: | --- | ---: | --- | ---: | ---: | --- |
| `assets_lite/n2/nq_hsw_female.glb` | 4423428 | `b715aa1e93bca025735e56d8b4acc2fc6599e48aa8ca1b073e4a9c87c0793185` | 14898 | 1024/1024/1024 | 16777212 | 1.580 | 1.580 / -0.171 |
| `assets_lite/n2/nq_hsw_male.glb` | 4451260 | `21c4c46776c3103010c457df7e52a327dc5266695baef079f45e88710316ca77` | 14898 | 1024/1024/1024 | 16777212 | 1.701 | 1.700 / -0.135 |
| `assets/n2/nq_hsw_female.glb` | 10373584 | `fea2c9530fabe2126b37733cd7dd31800db039dd9073d46fabf66e43352f9db0` | 29897 | 2048/2048/2048 | 67108860 | 1.580 | 1.580 / -0.171 |
| `assets/n2/nq_hsw_male.glb` | 10363512 | `afe8cf44caed671912f4b0bf2e86b83123eff159d79b58c9be02f475329d6a8a` | 29898 | 2048/2048/2048 | 67108860 | 1.700 | 1.700 / -0.133 |

Cả bốn: 24 joints đúng JOINTS và đúng tên tại P trong phuong_do_<gender>.glb; 8 clip; EXT_meshopt_compression. Base JPEG q90 4:4:4, normal/MR PNG lossless; full 2048 và lite 1024. Chiều cao trong ±2%; lite dưới 8 MiB. Không tệp full nào trên 25 MiB, nên không có OVERSIZE_NEEDED. asset.extras có nqo=NQOCW, đúng tag, rig/animation task IDs và provenance cho phép logo; extras_check.json xác nhận 4/4.

## A1, A2 — kiểm thử đỏ và xuất

Failing-first: base_red.log và lần chạy lại bản test cuối trên detached base trong base_red_final.log: 25 pass, 7 fail, 0 skip; exit 1. Test đầu chính xác “NQOCW profile lists the 4 winter paths” thất bại bằng AssertionError vì bundleProfile chưa có. Không lấy SyntaxError, timeout hay skip làm chứng cứ đỏ.

Sau sửa: plain node --test và --import ./tests/net/register.mjs đều 32 pass / 0 fail / 0 skip (final_tests.log, final_tests_preload.log). Test tự nạp register ở statement đầu; repo imports đều dynamic sau đó. Kiểm profile 4 tên; default NQOC 12 tên; vùng màu/sọc tổng hợp; logo-only; tar lặp byte-identical; tamper/inventory/12-path rejection; và CLI verify thực để bắt vòng import. Fixture tổng hợp dùng lại fixture có sẵn, không thêm bitmap/GLB fixture.

Hai Blender 5.2.3 chạy song song, --background --factory-startup --threads 4, CPU; export.py giữ UV/index để khôi phục PBR rig. P7 nguồn 31.185 tris → full 29.898/lite 14.898; P8 31.087 → full 29.897/lite 14.898. Reserve 2 tris; không cần quad sau đo mật độ. Lite theo đường N1 decimate giữ skin, không dùng lite_from_full. Export 30 Hz, NLA bắt đầu frame 0, giữ đúng duration nguồn. export_P7.log/export_P8.log và raw_motion.log lưu bằng chứng.

Post dùng các hàm NQOC build.mjs và các helper hiện có; orchestration riêng ở jobs-out/NQOCW/post.mjs. Freeze Walk/Run chỉ X/Z về mẫu đầu, mọi giá trị Y byte-equal với bản export (8/8 kiểm tra). Không b0 patch-out. rigIdentity kiểm sau thay ảnh, packGeometry chạy qua pack_worker có stack riêng, rồi kiểm identity lần nữa. raw_input_motion.json đối chiếu trực tiếp nguồn: sai khác Walk/Run slide dưới 0,002 mm và seam dưới 0,00003°, lỗi motion đã có trên input; chúng vẫn là lỗi bắt buộc của asset bàn giao.

## A3 — màu, chuyển động, vải và logo

Mask = dE76 ≤20 tới token AND height band, trừ skin/hair; vùng chồng nhau chọn token gần nhất. Jacket .50–.88, trousers .04–.56, sneakers 0–.08 của chiều cao bind. Mọi vùng ở cả bốn tệp có ≥2.000 texel, không skip. Shift L* theo median với clamp .75–1.35, dịch a*/b* theo mục tiêu, giữ chi tiết. Không áp ngoại lệ NQOCFU của P1–P4 sang P7/P8. Trắng đạt; navy/quần nguồn quá tối nên 8 vùng còn vượt |Δ|≤6/kênh sau JPEG.

| Path | Δ RGB jacket-white ; jacket-navy ; trousers ; sneakers | Vùng FAIL |
| --- | --- | --- |
| `assets/n2/nq_hsw_male.glb` | 0/1/0 ; 24/17/19 ; 25/23/22 ; 0/0/0 | jacket-navy, trousers |
| `assets_lite/n2/nq_hsw_male.glb` | 0/1/0 ; 24/17/19 ; 25/23/22 ; 0/1/0 | jacket-navy, trousers |
| `assets/n2/nq_hsw_female.glb` | 0/1/0 ; 9/7/8 ; 10/10/11 ; 0/1/0 | jacket-navy, trousers |
| `assets_lite/n2/nq_hsw_female.glb` | 0/1/0 ; 9/7/8 ; 11/10/11 ; 0/0/0 | jacket-navy, trousers |

Clip đều finite; Hips drift Walk/Run ≤2 cm; slide đều <30 mm. Loop gate Idle/Walk/Run/Sit/Phone ≤3° mỗi bone; bảng là max bone. Feet lấy min joint + foot surface. Còn 10 lỗi feet và 6 lỗi seam qua 4 tệp. Seam từng bone lưu gates.json. Vải: 4 clip Walk/Run/SitDown/Sit × 5 thời điểm, đo riêng hem và sleeves; edges bind >1 µm; xác minh bind skinning sai khác vị trí <2 µm. Hem theo Hips/Spine >.25, Arm <.25, Leg <.5, height .56–.63; sleeves Arm/ForeArm >.5, Hand <.25, height .45–.90. Cả bốn p99 >2 nên FAIL cứng; không đổi skin weights để che gate.

| Path | Walk / Run slide mm | Seams Idle / Walk / Run / Sit / Phone ° | Feet min mm | Jacket p99 max |
| --- | --- | --- | ---: | ---: |
| `assets/n2/nq_hsw_male.glb` | 17.185 / 19.219 | 0.007 / 5.364 / 14.809 / 0.188 / 0.364 | -27.335 | 2.872 |
| `assets_lite/n2/nq_hsw_male.glb` | 17.185 / 19.219 | 0.007 / 5.364 / 14.809 / 0.188 / 0.364 | -27.335 | 2.763 |
| `assets/n2/nq_hsw_female.glb` | 14.651 / 17.940 | 0.007 / 0.000 / 14.791 / 2.490 / 0.364 | -26.857 | 3.723 |
| `assets_lite/n2/nq_hsw_female.glb` | 14.651 / 17.940 | 0.007 / 0.000 / 14.791 / 2.490 / 0.364 | -26.857 | 3.690 |

Logo sạch 512×369 từ JPEG gốc: aspect error 0.0857%, opaque mean dE2000 0.9972≤3; median3 denoise, border flood-fill trắng→alpha, trắng kín được giữ; không vẽ lại chữ. Logo vật lý 7×5 cm, có padding để giữ aspect, chỉ RightArm-dominant, t=.40, normal·lateral>.5. Mật độ P7 93,4 px, P8 108,7 px tại 2048; đều ≥64 nên bake, không thêm primitive/tag. Không có white band ≥5,5 cm chứa trọn footprint với tâm trong t=.25–.55; chọn stripe area. Footprint P7: trắng 223/navy 6002 texel; P8: trắng 1818/navy 6614. Dilation 8 px chỉ quanh decal, occupied cloth ngoài footprint được phục hồi nguyên byte trước codec.

Trước codec: thay đổi ngoài footprint/left/chest/back bằng 0. Kiểm độc lập sau codec so với JPEG q90 4:4:4 của chính post-colour albedo phát hiện thay đổi nhỏ ở các đảo UV lân cận: 4/4 FAIL điều kiện 0 texel. Không gọi số đo raw là bằng chứng đạt sau JPEG. Stripe navy fraction đều trong ±3 điểm %; raw edges ≤2 px. Sau JPEG trước logo, hai tệp có biên >2 px: giữ FAIL. Khoảng cách biên UV đo đối xứng Chebyshev; “9” là không tìm được trong 8 px, không phải số dịch chính xác.

| Path | Navy source → post-colour JPEG % | Chênh tuyệt đối | Biên max px | Logo texel đổi trái/ngực/lưng |
| --- | --- | --- | ---: | --- |
| `assets/n2/nq_hsw_male.glb` | 55.0000 → 55.0031 | 0.0031 điểm % | 9 (>8) | 90/0/0 |
| `assets_lite/n2/nq_hsw_male.glb` | 54.9967 → 55.0166 | 0.0198 điểm % | 2 | 9/10/0 |
| `assets/n2/nq_hsw_female.glb` | 48.7664 → 48.7685 | 0.0021 điểm % | 1 | 324/0/0 |
| `assets_lite/n2/nq_hsw_female.glb` | 48.7024 → 48.7043 | 0.0019 điểm % | 4 | 244/0/0 |

A3 tổng 34 lỗi: 16 motion + 8 màu + 4 stretch + 2 encoded stripe + 4 logo isolation. audit.log exit 1; gates.json/metrics.json giữ tất cả FAIL, không nới ngưỡng.

## A4, A5 — gói xác định byte và bộ nhớ

pack --profile nqocw vào hai thư mục mới: tar SHA giống nhau 454512668eb939b453d19870bbb3a67860a416a903ba46a0e6607a5dee27b56f; verify exit 0, đúng 4 tên và manifest schema hp.nqocw-bundle/1. Ustar sorted, mtime=0, mode0644, uid/gid0, không extended header; manifest sinh lại facts/SHA/bytes và không chứa host path. Generator SHA trong manifest khớp lại với mã cuối. FileFacts tái dùng validator NQOC với alias phân loại nq_hs chỉ để nhận sleeve fallback contract; path trả về luôn là nq_hsw thật, bytes không đổi. Default pack/verify tiếp tục delegate nguyên API NQOC.

| Profile | Budget MiB | 2 winter full/lite MiB | Winter full/lite / budget | 8 outfit full/lite MiB | 8 full/lite / budget |
| --- | ---: | --- | --- | --- | --- |
| T1 | 300 | 128.00 / 32.00 | 42.67% / 10.67% | 512.33 / 128.33 | 170.78% / 42.78% |
| T2M | 450 | 128.00 / 32.00 | 28.44% / 7.11% | 512.33 / 128.33 | 113.85% / 28.52% |

Mỗi full 67108860 B ≈64 MiB; mỗi lite 16777212 B ≈16 MiB. Tổng 8 bộ cộng số từ docs/NQOC_REPORT.md: 6 full384,33 MiB + winter128; 6 lite96,33 MiB + winter32. Độ chính xác NQOC chỉ .01 MiB như báo cáo nguồn. Đây là texture RGBA8+mip, chưa gồm geometry/world/driver/render targets hay FPS. 8 full vượt T1 và T2M; NQOE cần chính sách nhiều người dùng lite và đo world.

## A6 — preview và tự kiểm

NQOC preview.mjs/preview.html chạy qua adapter trong OUT để chọn profile/tên P7/P8 và thêm góc phải/lưng; không sửa source preview. Một browser trong một acquireGpu lease, ANGLE Metal: ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version). Ngày10:00, tone mapping game, FOV60, 1280×720, 3 m. T1/lite và T3/full; 160 shots = 2 bộ×2 tier×10 mẫu×4 góc (front,45°,right−90°,back180°); đủ 8 clips, Walk/Run25/75%, Sit mid; 4 crop tay phải2 m. Served SHA khớp manifest, 0 lỗi browser/HTTP/WebGL. preview/index.json ghi renderer/tier/camera/SHA.

Đã xem 4 contact sheets và 4 crop2 m (visual_review.json). Tư thế tại mẫu tự nhiên, không thấy lỗ lớn/spike/tà rủ; sọc nối trước/sau, cổ/zip/gấu/cuffs navy, sneakers trắng, P8 có ponytail; không tag/chữ thêm. FAIL: T1 có lốm đốm đen ở áo trắng/ngực/nách; logo thấy được nhưng nhỏ/mờ, crop2 m chưa đủ chứng nhận logo rõ. Navy numeric cũng chưa đạt. Ảnh tĩnh không thay seam/feet/stretch gate. Đây là tự kiểm của job, không phải owner/visual approval; không chứng nhận iPhone hay FPS.

## A7 — dry publish

NQOC_NOT_YET_PUBLISHED: OLD chưa có 12 đường dẫn NQOC (0/12); giữ nguyên OLD. Private index read-tree OLD, hash-object 4 GLB, write-tree `f0139787dd69`, dangling commit-tree `a1541d08e521`; diff đúng 4 A. Detached temp worktree tại base `7b0a9ffce026`, chỉ tạm đổi ASSETS_SHA và append 2 full paths vào N2_FILES. dl600 check_assets exit0, 2/2 “OK … lite OK”; file pin đã phục hồi, refsUnchanged=true. Symlink node_modules do job tạo được rm và kiểm không tồn tại; worktree/index đã dọn (cleanup.json). Không commit/update assets-storage, không fetch/push.

## A0–A9 — exits và hồi quy

| Gate | Exit/kết quả | Bằng chứng |
| --- | --- | --- |
| A0 | 0, 14 contract + 8 input SHA PASS | requires.json, inputs.json, preflight.log |
| A1 base | 1, assertion red; 25 pass/7 fail/0 skip | base_red.log, base_red_final.log |
| A1 final plain/preload | 0, mỗi lượt32 pass/0 fail/0 skip | final_tests.log, final_tests_preload.log |
| A2 | 0, 2 CPU Blender + 4 post | export_P7.log, export_P8.log, post.log |
| A3 | 1, 34 lỗi bắt buộc | audit.log, gates.json, metrics.json |
| A4 | 0, tar identical + verify | pack.log, pack_twice.json |
| A5 | 0, định lượng texture | texture_budget.json |
| A6 | 0 capture, tự kiểm FAIL | preview/index.json, visual_review.json |
| A7 | 0, 2 full/lite OK | dry_check.log, dry.json, cleanup.json |
| A8 regressions | 0, 59 pass/0 fail/0 skip | regression.log |
| A8 brand | 0, 0 content hits | brand.log |
| A8 selector | 1, lỗi hiện có/base-env theo đối chiếu dưới | test_select_run.log, base_env_*.log |
| A9 | PASS scope, chỉ WRITE_SET; 2 dòng cũ thay | scope.json, diff_stat.txt |

TEST_SELECT pass=919 fail=15 files=66 ms=1260316 skip=11

Selector --base ghim, --json rồi --run --no-cache, timeout5400s mỗi lệnh. Selection cuối 67/1778 tệp, full=false; không chạy full suite. TEST_SELECT_WAIT được chờ bình thường. Darwin quarantine là base/env, Linux CI chạy lại. Các test browser hiện có do selector chọn đã chạy headless như đã chọn; own new tests/gates không thêm browser ngoài A6 bắt buộc.

Đối chiếu detached base cho 15/15 lỗi hiện có trong selector (7 tệp, base/env, không dùng làm lý do NO-GO của asset): E10 còn box-default path ở tests/nqo/nqoc_build.test.mjs; E3b thiếu audit/herokit_keep_v1.json; NX86 thiếu prctl trên macOS; I1e scandir /proc; NX07/NX75 yêu cầu Linux supervisor; hai lỗi Pages kế hoạch dựng/check-login cùng bị source-text refusals có sẵn trên base. base_env_summary.json giữ tên lỗi và log đối chiếu; không sửa tools/source_text_context.mjs, tools/pre_c2c_content.mjs hoặc tools/build_pages.mjs để làm chúng xanh.

I1e để lại hai fixture giữ Node sống sau lỗi /proc: chỉ SIGTERM các PID do lượt selector này tạo, có ancestry tới tiến trình wrapper sở hữu và cwd trong worktree. Khi tái hiện base cũng chỉ dọn hai PID con có ancestry tới runner riêng và cwd trong jobs-out/NQOCW. owned_fixture_cleanup.jsonl/base_owned_fixture_cleanup.jsonl lưu PID/chain/cwd trước signal. Không signal theo tên/cổng/SHA hoặc đụng tiến trình job khác.

## A9 — phạm vi và từng dòng cũ thay đổi

Chỉ 4 source paths: tests/nqo/nqocw_build.test.mjs, docs/NQOCW_REPORT.md, tools/char/nqo/build.mjs và file thêm mới tools/char/nqo/winter_profile.mjs. tests/nqo/nqoc_build.test.mjs nguyên byte và xanh. Không sửa js/assets.js, export.py, preview source, shared text/build tools hoặc file ngoài WRITE_SET. Incidental: không có. Fixture mới commit: 0 bytes.

Mọi dòng sửa trong file có sẵn (2 deleted lines ≤6):

1. tools/char/nqo/build.mjs:10 (base:10), before: `export { packBundle, verify, ustar, untar } from './bundle.mjs';`; after: `export { packBundle, verify, bundleProfile } from './winter_profile.mjs';`. Ustar/untar vẫn re-export từ bundle.mjs ở dòng12. Wrapper chỉ thêm profile nqocw, mặc định delegate NQOC.
2. tools/char/nqo/build.mjs:23 (base:12), before: `const {main}=await import('./pipeline.mjs');`; after: `const {main}=await import(process.argv[process.argv.indexOf('--profile')+1]==='nqocw'?'./winter_profile.mjs':'./pipeline.mjs');`. Chỉ --profile nqocw chọn CLI bổ sung; default main nguyên pipeline NQOC.

Dòng thêm build:11–21 chỉ import adapter, P7/P8 region rows, logo-only decal rows và hàm áp bảng. winter_profile.mjs là file mới: profile inventory/schema/manifest, validator/pack delegating NQOC và selector mask cho bảng mới; không thay thuật toán màu/motion/packer chung. Lệnh CLI và synthetic regression bắt lỗi vòng import; không gọi post NQOCFU vốn cần crops/reference khác hợp đồng NQOCW. Các script orchestration/evidence nằm trong OUT, giữ source core read-only.

## Vướng gì / tính gì / cần quyết gì

- Vướng: 34 lỗi A3 (màu navy/quần, feet/seam nguồn, stretch, biên/ngoài-footprint sau JPEG) và tự kiểm A6 chưa đạt. Không đủ điều kiện publish bundle này.
- Tính: giữ code/profile/test và gói xác định byte để tái hiện; sửa dữ liệu/skin/motion và xử lý codec UV trong vòng được cấp phạm vi phù hợp, rồi chạy lại đủ gates. Không đổi ngưỡng/clamp/định nghĩa texel để lấy GO.
- Cần quyết: điều phối cấp vòng sửa source motion/skin/atlas hoặc đầu vào đạt chuẩn. NQOE chỉ lấy SHA bàn giao sau khi các lỗi bắt buộc hết; không cần publish trong job này.

## NQOCW (2026-11-14)

Default NQOC phải được kiểm cùng profile mới: table/profile extension không được đổi bundle12 cũ. Test module import chưa bắt được CLI top-level-await cycle, nên cần round-trip CLI verify thực. Raw decal isolation bằng 0 chưa chứng minh JPEG isolation; atlas islands kề nhau có thể nhận sai khác DCT. Stripe fraction đúng chưa chứng minh mọi biên đúng. Clip nguồn và preview tĩnh đẹp chưa thay được seam, feet hay stretch p99; nguồn quá tối có thể không đạt palette trong clamp L* đã cho phép. Ghi FAIL đầy đủ là điều kiện bàn giao trung thực.

NQOCW_BUNDLE sha256=454512668eb939b453d19870bbb3a67860a416a903ba46a0e6607a5dee27b56f files=4 parent=0120be106238e95d8db230ce960061a1defa15ec
STATUS: NO-GO: 34 lỗi A3 bắt buộc và A6 visual FAIL.
