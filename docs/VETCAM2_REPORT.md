# VETCAM2 — UV repack/bake cho ba model nặng nhất

Ngày 17/11/2026 · nhánh `mac/VETCAM2` · base duy nhất `aaf1e4182d3a1972cdac279ffc6feb238c4797bf`.

**NO-GO cho asset mới.** Đã xếp hạng đủ 184 GLB, tạo sáu GLB thử và đo đủ cự ly/ngày đêm trên Apple Metal. Ứng viên không giữ được mật độ texel và không giảm speckle ≥80% ở mọi ca. Không thay pin game. LOD clamp 1,5 của VETCAM1 giữ nguyên.

Báo cáo này đồng byte ở `docs/VETCAM2_REPORT.md`, `E/VETCAM2_REPORT.md` và `/Users/macstudio/hp-world-work/jobs-out/VETCAM2/VETCAM2_REPORT.md`. E là bằng chứng không commit.

## Chọn đúng ba model

Nguồn là toàn bộ N1, n2, n2s và 48 biến thể NPC4 tại pin `9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e`: 92 đường dẫn model × full/lite = 184 GLB. Dùng DIAG đính kèm, bind pose, camera 3/4, unlit, trilinear clamp 1,5 so với mip-zero supersample 6×; chỉ đếm pixel phủ kín có sai khác max kênh >48/255. 150 px/m tương ứng focal 1200 px ở 8 m, cao 720 px. Chỉ thay I/O ảnh Windows bằng Sharp và thêm đọc `EXT_texture_webp`; sampler, mip tuyến tính và ngưỡng DIAG giữ nguyên.

Ba file đầu bảng là `assets_lite/npc4_P5_l0_f1.glb` 1,84%, `assets_lite/N1_Nu.glb` 1,80%, `assets_lite/npc4_P5_l0_f0.glb` 1,74%. Chọn ba model tương ứng cùng bản full, không lấy ba file full rồi bỏ qua lite. Nam sinh NQ/Anh Hiển của DIAG là ví dụ chẩn đoán, không phải ba hạng đầu hiện tại. `E/ranking.json` giữ thứ tự đầy đủ 184 file; bảng cuối báo cáo ghi riêng hạng và điểm của từng full/lite.

## Repack, bake và dữ liệu giữ nguyên

Blender 5.2.3 LTS tại executable được giao, headless qua gpulock; Cycles bake CPU bốn thread. Proxy bake weld vị trí+UV để không coi hard-normal fan là chart riêng; asset cuối không dùng geometry/rig Blender xuất lại. Chỉ tịnh tiến và scale đồng đều chart, không xoay. Mọi baseColor, normal và ORM của cả sáu GLB được bake từ UV cũ; không có emissive/occlusion texture độc lập trong các nguồn này, ORM vẫn chuyển cả ba kênh. Bake 2048, margin tham số 8 px (P5 f1 lite thử 16 px), `bake.margin=16`, EXTEND.

Thử giữ mật độ (`scale=False`) cho N1 Nữ làm atlas vượt 0–1; nguồn full có 1.492 thành phần UV theo weld vị trí+UV. Các thử smart/anatomical unwrap cũng không tạo được layout giữ mật độ đạt cổng, không dùng các thử đó làm asset cuối. Bản thử cuối dùng `--fit`, ghi rõ mật độ mất bên dưới. Cần một unwrap ít chart hơn được nghiệm thu; không coi auto-fit là đáp ứng yêu cầu giữ mật độ.

Đã sửa hai lỗi công cụ phát hiện khi thử: RNA UV layer mất hiệu lực sau edit-mode round trip; Blender V tăng từ dưới lên còn glTF tăng từ trên xuống, nên đổi `1-v` cả khi nạp và khi xuất UV. Các ảnh/lượt lỗi, trial không vừa UV và JPEG trước WebP còn trong E, không trộn vào kết quả cuối.

GLB cuối phục hồi source nodes/skins/scenes/animations/materials/samplers và byte semantic POSITION/NORMAL/TANGENT/JOINTS/WEIGHTS/morph theo từng corner, chỉ thay UV/ảnh và sắp lại buffer. Meshoptimizer 1.3.0 nén lossless, không lượng tử; package MIT tải từ npm công khai, không đọc auth, không vendor vào Git. SHA512 tarball: `2oZqMAcEEiCtXWUjIGtZ71oPx1B0ZxYGTqIKsXB1wzWFhleNsCFxQuUJzgCV706bRcwPWtMGf1odmQvAcqKkIw==`. BaseColor WebP q88 2048 full/1024 lite, khai báo `EXT_texture_webp`; normal/ORM PNG giữ kích thước tối đa cũ. Không dùng Meshy: 0 credit.

| GLB | Byte cũ → mới | Δ dung lượng | Median ΔE2000 (20 patch) | Mật độ UV còn lại | Khoảng trống raster albedo |
|---|---:|---:|---:|---:|---:|
| assets/npc4_P5_l0_f1.glb | 1869732 → 1696980 | -9.24% | 0.744 | 60.87% | 11 px @2048 (±1) |
| assets_lite/npc4_P5_l0_f1.glb | 756276 → 773680 | 2.30% | 0.975 | 49.30% | 12 px @1024 (±1) |
| assets/N1_Nu.glb | 12200652 → 8170880 | -33.03% | 1.251 | 50.39% | 14 px @2048 (±1) |
| assets_lite/N1_Nu.glb | 5354016 → 5224552 | -2.42% | 1.570 | 31.95% | 8 px @1024 (±1) |
| assets/npc4_P5_l0_f0.glb | 1869732 → 1694688 | -9.36% | 0.744 | 60.87% | 11 px @2048 (±1) |
| assets_lite/npc4_P5_l0_f0.glb | 756752 → 792320 | 4.70% | 0.932 | 65.35% | 6 px @1024 (±1) |

Mật độ UV là tỉ số chiều dài cạnh UV mới/cũ; P5 màu tăng resolution ×2 nên mật độ albedo ×2 con số này, nhưng normal/ORM giữ resolution cũ và vẫn mất mật độ. N1 full/lite mất mật độ ngay cả trên albedo. Tất cả kích thước mới ≤+10%; 20 patch là 10 dải chiều cao × hai nửa trước/sau theo trung vị z cục bộ, lấy bốn mẫu barycentric cho mỗi tam giác, không chọn theo ảnh sau. Median ΔE2000 <2 ở cả sáu file; raw từng patch nằm trong `E/asset-audit-webp.json`.

Raster kiểm không có overlap giữa chart; khoảng trống albedo đạt ngưỡng 8 px @2048 / tương đương ở 1024, trong sai số một texel. Đây không phải chứng nhận dilation thực tế ≥16 px trên mọi map cuối: gutters hẹp hơn hai vòng dilation 16, và resize normal/ORM xuống 512/256 làm giảm padding. Vì vậy gate gutter/dilation đầy đủ vẫn chưa đạt, dù thiết lập Blender là 16. Không có nguồn 4096 trong sáu GLB này.

Cả sáu kiểm identity đều xanh: 24 xương, toàn bộ clip list/source sampler/inverse-bind bytes giữ nguyên, checksum theo corner JOINTS/WEIGHTS/POSITION/NORMAL/TANGENT khớp tuyệt đối. Không model nguồn nào có morph; unit tự chứa kiểm cả sparse morph và mutation. Các checksum dài và clip list đầy đủ nằm trong `E/asset-audit-webp.json`. GPU sample ba clip Idle/Walk/Wave tại năm thời điểm/clip cho từng full/lite: 90 so sánh pose, max delta ma trận xương = 0.

## Speckle trước/sau

Bảng DIAG CPU dưới đây dùng chính trạng thái VETCAM1 làm TRƯỚC. Phần trăm giảm tính từ số pixel, không từ số phần trăm đã làm tròn. Đây là albedo unlit bind pose; không gọi nó là phép đo ánh sáng ngày/đêm.

| GLB | Cự ly | TRƯỚC % | SAU % | Giảm | ≥80% |
|---|---:|---:|---:|---:|---|
| assets/npc4_P5_l0_f1.glb | 6 m | 0.79 | 0.17 | 78.06% | không |
| assets/npc4_P5_l0_f1.glb | 8 m | 0.79 | 0.19 | 75.58% | không |
| assets/npc4_P5_l0_f1.glb | 20 m | 1.57 | 0.94 | 40.00% | không |
| assets_lite/npc4_P5_l0_f1.glb | 6 m | 1.27 | 0.63 | 50.42% | không |
| assets_lite/npc4_P5_l0_f1.glb | 8 m | 1.84 | 0.80 | 56.54% | không |
| assets_lite/npc4_P5_l0_f1.glb | 20 m | 3.77 | 1.75 | 53.57% | không |
| assets/N1_Nu.glb | 6 m | 0.79 | 0.56 | 29.33% | không |
| assets/N1_Nu.glb | 8 m | 1.19 | 0.55 | 53.97% | không |
| assets/N1_Nu.glb | 20 m | 5.32 | 3.27 | 38.55% | không |
| assets_lite/N1_Nu.glb | 6 m | 1.72 | 1.14 | 33.54% | không |
| assets_lite/N1_Nu.glb | 8 m | 1.80 | 1.27 | 29.03% | không |
| assets_lite/N1_Nu.glb | 20 m | 4.03 | 2.58 | 36.07% | không |
| assets/npc4_P5_l0_f0.glb | 6 m | 0.79 | 0.15 | 80.52% | đạt |
| assets/npc4_P5_l0_f0.glb | 8 m | 0.81 | 0.19 | 76.14% | không |
| assets/npc4_P5_l0_f0.glb | 20 m | 1.44 | 0.94 | 34.78% | không |
| assets_lite/npc4_P5_l0_f0.glb | 6 m | 1.18 | 0.66 | 44.39% | không |
| assets_lite/npc4_P5_l0_f0.glb | 8 m | 1.74 | 0.84 | 51.67% | không |
| assets_lite/npc4_P5_l0_f0.glb | 20 m | 3.63 | 1.55 | 57.41% | không |

Phép đo native riêng dùng shader actor thật, TIER production thật (`qa=1&qaTier=…` và assert TIER), Idle t=0,5, camera perspective cùng focal/cự ly, so ảnh hiện tại với mip-zero render 6×, loại pixel biên bằng mask phủ kín và dùng cùng ngưỡng 48. Có tone map/ánh sáng/normal/pose nên không so trực tiếp trị tuyệt đối với DIAG. Bảng đủ 36 cặp ngày/đêm bên dưới là dữ liệu Metal cuối, không dùng software.

| Model | TIER | Cự ly | Ánh sáng | TRƯỚC % | SAU % | Giảm |
|---|---:|---:|---|---:|---:|---:|
| npc4_P5_l0_f1.glb | 3 | 8 m | ngày | 0.576 | 0.516 | 10.42% |
| npc4_P5_l0_f1.glb | 3 | 6 m | đêm | 0.073 | 0.053 | 27.27% |
| npc4_P5_l0_f1.glb | 3 | 6 m | ngày | 0.443 | 0.317 | 28.36% |
| npc4_P5_l0_f1.glb | 3 | 8 m | đêm | 0.048 | 0.036 | 25.00% |
| npc4_P5_l0_f1.glb | 3 | 20 m | ngày | 0.902 | 0.656 | 27.27% |
| npc4_P5_l0_f1.glb | 3 | 20 m | đêm | 0.164 | 0.164 | 0.00% |
| npc4_P5_l0_f1.glb | 1 | 8 m | ngày | 2.031 | 1.665 | 18.01% |
| npc4_P5_l0_f1.glb | 1 | 6 m | đêm | 0.373 | 0.353 | 5.56% |
| npc4_P5_l0_f1.glb | 1 | 6 m | ngày | 1.624 | 1.403 | 13.62% |
| npc4_P5_l0_f1.glb | 1 | 8 m | đêm | 0.290 | 0.214 | 26.09% |
| npc4_P5_l0_f1.glb | 1 | 20 m | ngày | 4.189 | 3.298 | 21.28% |
| npc4_P5_l0_f1.glb | 1 | 20 m | đêm | 0.535 | 0.535 | 0.00% |
| N1_Nu.glb | 3 | 8 m | ngày | 1.687 | 1.371 | 18.75% |
| N1_Nu.glb | 3 | 6 m | đêm | 0.490 | 0.411 | 16.00% |
| N1_Nu.glb | 3 | 6 m | ngày | 1.241 | 1.032 | 16.84% |
| N1_Nu.glb | 3 | 8 m | đêm | 0.457 | 0.340 | 25.64% |
| N1_Nu.glb | 3 | 20 m | ngày | 6.641 | 4.324 | 34.88% |
| N1_Nu.glb | 3 | 20 m | đêm | 2.239 | 1.699 | 24.14% |
| N1_Nu.glb | 1 | 8 m | ngày | 2.775 | 2.382 | 14.16% |
| N1_Nu.glb | 1 | 6 m | đêm | 0.689 | 0.696 | -0.96% |
| N1_Nu.glb | 1 | 6 m | ngày | 2.173 | 1.835 | 15.55% |
| N1_Nu.glb | 1 | 8 m | đêm | 1.001 | 1.024 | -2.38% |
| N1_Nu.glb | 1 | 20 m | ngày | 6.003 | 5.371 | 10.53% |
| N1_Nu.glb | 1 | 20 m | đêm | 2.528 | 2.212 | 12.50% |
| npc4_P5_l0_f0.glb | 3 | 8 m | ngày | 0.627 | 0.543 | 13.46% |
| npc4_P5_l0_f0.glb | 3 | 6 m | đêm | 0.066 | 0.053 | 20.00% |
| npc4_P5_l0_f0.glb | 3 | 6 m | ngày | 0.425 | 0.325 | 23.44% |
| npc4_P5_l0_f0.glb | 3 | 8 m | đêm | 0.060 | 0.036 | 40.00% |
| npc4_P5_l0_f0.glb | 3 | 20 m | ngày | 0.988 | 0.824 | 16.67% |
| npc4_P5_l0_f0.glb | 3 | 20 m | đêm | 0.165 | 0.165 | 0.00% |
| npc4_P5_l0_f0.glb | 1 | 8 m | ngày | 1.938 | 1.584 | 18.30% |
| npc4_P5_l0_f0.glb | 1 | 6 m | đêm | 0.347 | 0.312 | 10.00% |
| npc4_P5_l0_f0.glb | 1 | 6 m | ngày | 1.597 | 1.354 | 15.22% |
| npc4_P5_l0_f0.glb | 1 | 8 m | đêm | 0.342 | 0.266 | 22.22% |
| npc4_P5_l0_f0.glb | 1 | 20 m | ngày | 4.032 | 3.226 | 20.00% |
| npc4_P5_l0_f0.glb | 1 | 20 m | đêm | 0.538 | 0.358 | 33.33% |

Không model nào đạt giảm ≥80% ở toàn bộ cự ly/ngày đêm và cả hai tier. Có ca N1 lite đêm tăng nhẹ; không bỏ ca này hoặc thay ngưỡng để nhận ứng viên. Giữ VETCAM1 clamp.

## GPU, chuyển động và owner

Một lease GPU, `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`, HTTP loopback port 0, chặn mạng ngoài. Lượt cuối: `errors=[]`, `httpErrors=[]`, đủ sáu model/tier. Ảnh 1440×780 có caption tiếng Việt bằng HTML; clip có caption canvas, không SVG text. Tất cả dùng cùng asset source/hash đã kiểm.

Perf: ba ABBA/model/tier, 320 frame/arm, batch 32 tránh độ phân giải performance.now 0,1 ms; timer `EXT_disjoint_timer_query_webgl2`, chỉ lấy query không disjoint. Bảng là trung vị sáu median GPU theo mỗi phía. Hai draw/scene (actor + sàn), số tam giác gồm hai tam giác sàn giữ nguyên. Studio kiểm asset, chưa phải phép đo toàn thế giới trên thiết bị chủ dự án.

| Model | TIER | GPU ms trước → sau | Tỉ số | Calls | Tam giác |
|---|---:|---:|---:|---:|---:|
| npc4_P5_l0_f1.glb | 3 | 0.316 → 0.238 | 0.752 | 2 | 6752 |
| npc4_P5_l0_f1.glb | 1 | 0.062 → 0.061 | 0.988 | 2 | 1852 |
| N1_Nu.glb | 3 | 0.452 → 0.456 | 1.010 | 2 | 29902 |
| N1_Nu.glb | 1 | 0.233 → 0.207 | 0.887 | 2 | 14902 |
| npc4_P5_l0_f0.glb | 3 | 0.314 → 0.246 | 0.785 | 2 | 6752 |
| npc4_P5_l0_f0.glb | 1 | 0.062 → 0.061 | 0.981 | 2 | 1852 |

Không thấy tăng GPU median đáng kể trong fixture (mức tăng cao nhất khoảng 1%); không dùng số cũ bị lượng tử thành 0 ms làm chứng nhận. Raw tất cả arm/pair ở `E/native.json`. Các lượt đầu thiếu favicon, chưa assert TIER và perf cũ được giữ ở `native-attempt*`/`native-perf*`; kết quả cuối chạy lại với TIER được assert và không có lỗi.

`E/owner/` và bản sao tại `/Users/macstudio/hp-world-work/jobs-out/VETCAM2/owner/` có 42 ảnh: mỗi model/tier đủ studio 2 m, 8 m ngày, 6 m đêm, cùng 6/8/20 m ngày đêm; ba clip đi bộ 6 s ở 8 m, trước/sau cùng thời gian. `tom_tat.txt` bảy dòng tiếng Việt ghi rõ chưa đạt. Đã xem trực tiếp ảnh cận P5/N1 và ảnh đêm/lite; không thấy seam lớn mới ở các ảnh đã xem, nhưng không lấy quan sát đó thay gate mật độ/dilation/80%. Ảnh cận P5 T1 còn faceting rõ có sẵn ở cả hai phía; repack không sửa geometry đó.
- N1_Nu_di_bo_6s.mp4: 6.030 s, 1012198 B; duration từ MP4 mvhd, không dựa tên file.
- npc4_P5_l0_f0_di_bo_6s.mp4: 6.038 s, 847892 B; duration từ MP4 mvhd, không dựa tên file.
- npc4_P5_l0_f1_di_bo_6s.mp4: 6.029 s, 848778 B; duration từ MP4 mvhd, không dựa tên file.

## Kho asset và kiểm tra

Local asset commit `c328167dc8a6462f38282792157ebfae763b8198`, nhánh riêng `mac/VETCAM2-assets`, parent `9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e`. Diff đúng sáu GLB của ba model, không đổi file khác. Commit ghi rõ ứng viên bị từ chối, `accepted:false`, `pinned:false`; tuyệt đối không dùng làm phê duyệt phát hành. Không cập nhật nhánh assets-storage dùng chung, không push.

`node tools/check_assets.mjs` và `node tools/check_assets.mjs --release --out E/candidate` xanh trên pin game cũ. Đã kiểm thêm candidate pin trong checkout cô lập `E/base-code` bằng cùng hai lệnh (out `../candidate`), đều `==> ĐỦ`; sau đó khôi phục `js/assets.js` của checkout base trước so test. `--release` ở đây chỉ kiểm read-only sáu file trong thư mục chẩn đoán và kho pin; không dựng/phát hành một site đầy đủ. Không sửa ASSETS_SHA/asset size pin game khi gate asset thất bại.

Regression Node mới `tests/vetcam2.test.mjs`: 7/7 plain, 7/7 với `--import ./tests/net/register.mjs`, không skip. Kiểm bảo toàn sparse morph, trọng số, animation, bind, node transform và từ chối thiếu gate/thiếu cự ly/duplicate/không đạt 80%; thiếu chứng nhận margin/dilation cũng phải từ chối. Cùng test đỏ ở base ghim cả hai mode vì chưa có module VETCAM2 (`ERR_MODULE_NOT_FOUND`); đây là test công cụ mới, không phải chứng nhận asset đã đạt 80%. Log `new-{plain,register,base-plain,base-register}.log`. ESM syntax check theo `node --input-type=module --check` cho mọi mjs mới + inline HTML module; Python compile và `tests/repo_hygiene_evidence.test.mjs` xanh.

Selector cuối: `TEST_SELECT pass=1347 fail=25 files=113 ms=791910 skip=19`.
Lệnh bắt buộc: `timeout 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base aaf1e4182d3a1972cdac279ffc6feb238c4797bf --run`. Mỗi lượt selector có timeout ≥90 phút, chờ suất Mac-wide không phải lý do NO-GO. Không chạy full suite. Browser-driven regression cũ do selector chọn được chạy headless như selector; Darwin quarantine ghi base/env và để laptop Linux chạy lại.
Đối chứng chỉ dùng checkout base ghim trong `E/base-code`; không dùng ref `noibo` cũ. Các file nguồn/test cũ không bị sửa. Lượt đầu (chưa đủ file mới): `TEST_SELECT pass=1022 fail=9 files=81 ms=688973 skip=9`; lượt cuối bao phủ đủ 16 file là kết quả chính.

| Test đỏ | Phân loại | Chứng cứ base cùng lỗi |
|---|---|---|
| `tests/e10_hermetic_census.test.mjs:98` (1 ca) | base | Cùng hai input `actgear2.test.mjs`, `actgear2_rods.test.mjs`; `E/e10-{current,base}.log`, mỗi lượt 2 pass/1 fail. |
| `tests/gfx_patch_audit.test.mjs:15,35,109` (3 ca) | base | Cùng anchor `col *= uGain;` ở xb4, `isWebGL2` của VETCAM1, và NX227 1≠0; `E/gfx-patch-base.log`: 24 pass/3 fail. |
| `tests/nx86_mackit_negative_fixture.test.mjs:8,34` (4 ca) | base/env | macOS thiếu `prctl`; `E/nx86-base.log`: 2 pass/4 fail, cùng `dlsym(RTLD_DEFAULT, prctl): symbol not found`. |
| `tests/v2/i1e_activation.test.mjs:153` (1 ca) | base/env | Cùng ENOENT `scandir '/proc'`, cùng stack `processRows:285`/`collect:300`; chạy đúng ca đỏ, `E/base-i1e.log`: 0 pass/1 fail. |
| `tests/v2/nx07_migration_scope.test.mjs:12,17` (2 ca) | base/env | Cùng NX75 yêu cầu Linux `/proc`/`prctl`, từ chối `unsupported platform: darwin`; `E/nx07-base.log`. |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs:32,88,107,207` (4 ca) | base/env | Cùng fixture NX75 chỉ hỗ trợ Linux: chờ marker startup hết 35 s và các ca còn lại từ chối Darwin; `E/nx75-base.log`. |
| `tests/pages/build_pages.test.mjs:175,451` (2 ca) | base | Cùng ba source-text findings ở `js/nq/vase/overlay.js:52,54,55`; dry-run dùng `stub_wrangler`, không dùng tài khoản Cloudflare. `E/pages-base.log`. |
| `tests/pages/cifix111_rgclean3c_integration.test.mjs:50`, `rgclean3b_slice.test.mjs:136`, `rgclean3c_slice.test.mjs:251`, `rgclean3e_slice.test.mjs:392`, `rgclean3n_slice.test.mjs:237` (6 ca) | base | Cùng ba findings vase overlay, cùng 3≠0 hoặc unexpected diagnostic row. `E/pages-base.log`: tổng hai hàng Pages 1 pass/8 fail, chỉ chọn các tên ca đỏ để đối chứng. |
| `tests/qa/nx265_d13_evidence.test.mjs:282` — reversed quantiles và test cha (2 fail trong tổng Node) | timeout chưa tái hiện, không xác nhận base/env | Selector gặp `spawnSync ... node ETIMEDOUT` ở deadline 20 s. Chạy lại toàn bộ file: base 64/64, hiện tại 64/64; `E/nx265-{base,current}.log`. Nguồn test/probe/D13 reporter không đổi so base. Giữ nguyên lượt selector đỏ, không đổi timeout hay assertion. |

Tổng selector là 25 fail: 23 ca có nội dung lỗi khớp base, cộng hai fail Node của NX265 (test con + test cha). `E/selector-base-comparison.json` so đúng tên ca và toàn bộ nội dung lỗi trước stack: 23/24 bản ghi chi tiết khớp base, một bản ghi timeout chưa tái hiện. Không quy timeout này thành lỗi base đã chứng minh; NO-GO asset dựa trên các gate mật độ/dilation/speckle độc lập.

NX07 base thử đầu thiếu package PGlite trong checkout cô lập, lưu nguyên ở `E/nx07-base-first.log`; sau khi nối `server/node_modules` tới dependency có sẵn của chính worktree thì chạy lại. Không cài package hay sửa source để làm xanh.

I1e cũ làm rò hai fixture detached trên mỗi lượt Mac. Đã chụp cây PID số, kiểm ancestry tới launcher của chính session và `cwd` trong worktree ngay trước từng SIGTERM; chỉ dừng sáu fixture do ba lượt của job này tạo. Biên nhận ở `E/owned-cleanup.jsonl`, `E/process-owner-snapshot.json`, `E/process-owner-final-snapshot.json`, `E/base-i1e-run.json`. Không signal process khác. Sau cleanup, giữ nguyên kết quả lỗi `/proc`, không biến thành skip/pass.

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là quarantine base/env do selector cung cấp; laptop CI chạy lại Linux. Không dùng lỗi base/env làm lý do NO-GO asset và không sửa assertion để che lỗi.

## Ngoài WRITE_SET (cần thiết)

Không sửa file ngoài WRITE_SET trong nhánh code. Checkout base, index kho asset và mọi dữ liệu thử đều trong E; kết quả sao ra đúng jobs-out được giao.

## Test oracles updated

Không đổi oracle cũ.

## Incidental

Không có incidental edit.

## Bảng xếp hạng đầy đủ

Một hàng/model, sắp theo max(full,lite). Hai cột ghi **hạng file trong 184 GLB / speckle %**, nên cả 184 file đều có hạng riêng. Ba model được chọn in đậm. Ties theo path như `E/ranking.json`.

| Hạng model | GLB tương đối | Full: hạng / % | Lite: hạng / % |
|---:|---|---:|---:|
| 1 | **npc4_P5_l0_f1.glb** | 62 / 0.79 | 1 / 1.84 |
| 2 | **N1_Nu.glb** | 23 / 1.19 | 2 / 1.80 |
| 3 | **npc4_P5_l0_f0.glb** | 56 / 0.81 | 3 / 1.74 |
| 4 | n2/tet_female.glb | 4 / 1.69 | 59 / 0.79 |
| 5 | n2/hai_dang_female.glb | 5 / 1.64 | 68 / 0.73 |
| 6 | n2/tet_male.glb | 6 / 1.55 | 51 / 0.83 |
| 7 | npc4_P6_l1_f1.glb | 78 / 0.63 | 7 / 1.52 |
| 8 | npc4_P8_l0_f1.glb | 85 / 0.60 | 8 / 1.51 |
| 9 | npc4_P6_l1_f0.glb | 88 / 0.59 | 9 / 1.49 |
| 10 | n2/phuong_do_female.glb | 10 / 1.48 | 57 / 0.80 |
| 11 | npc4_P8_l0_f0.glb | 79 / 0.63 | 11 / 1.39 |
| 12 | npc4_P3_l2_f1.glb | 164 / 0.23 | 12 / 1.37 |
| 13 | npc4_P5_l1_f1.glb | 94 / 0.55 | 13 / 1.37 |
| 14 | npc4_P3_l2_f0.glb | 163 / 0.23 | 14 / 1.36 |
| 15 | npc4_P5_l1_f0.glb | 92 / 0.56 | 15 / 1.29 |
| 16 | n2/trung_thu_female.glb | 16 / 1.28 | 52 / 0.83 |
| 17 | npc4_P2_l1_f1.glb | 100 / 0.54 | 17 / 1.27 |
| 18 | n2/nq_hsw_female.glb | 69 / 0.72 | 18 / 1.25 |
| 19 | n2s/N1_body_female.glb | 24 / 1.19 | 19 / 1.24 |
| 20 | npc4_P4_l1_f0.glb | 84 / 0.60 | 20 / 1.24 |
| 21 | n2/nq_cn_female.glb | 90 / 0.57 | 21 / 1.23 |
| 22 | N1_Nam.glb | 65 / 0.75 | 22 / 1.22 |
| 23 | npc4_P3_l0_f1.glb | 162 / 0.23 | 25 / 1.18 |
| 24 | npc4_P3_l0_f0.glb | 161 / 0.23 | 26 / 1.17 |
| 25 | npc4_P7_l1_f0.glb | 45 / 0.89 | 27 / 1.17 |
| 26 | npc4_P7_l1_f1.glb | 46 / 0.89 | 28 / 1.17 |
| 27 | npc4_P4_l1_f1.glb | 82 / 0.61 | 29 / 1.16 |
| 28 | npc4_P8_l1_f1.glb | 105 / 0.50 | 30 / 1.15 |
| 29 | npc4_P2_l1_f0.glb | 101 / 0.52 | 31 / 1.11 |
| 30 | n2/nq_hs_female.glb | 73 / 0.67 | 32 / 1.10 |
| 31 | n2/nq_hsw_male.glb | 81 / 0.62 | 33 / 1.07 |
| 32 | n2s/hai_dang_male.glb | 74 / 0.67 | 34 / 1.06 |
| 33 | npc4_P8_l1_f0.glb | 108 / 0.49 | 35 / 1.05 |
| 34 | npc4_P2_l0_f1.glb | 115 / 0.44 | 36 / 1.04 |
| 35 | npc4_P8_l2_f1.glb | 116 / 0.44 | 37 / 1.04 |
| 36 | npc4_P2_l0_f0.glb | 114 / 0.44 | 38 / 1.00 |
| 37 | npc4_P3_l1_f0.glb | 133 / 0.37 | 39 / 0.97 |
| 38 | npc4_P3_l1_f1.glb | 135 / 0.36 | 40 / 0.96 |
| 39 | npc4_P6_l0_f1.glb | 124 / 0.41 | 41 / 0.94 |
| 40 | n2/hai_dang_male.glb | 54 / 0.81 | 42 / 0.90 |
| 41 | n2s/tet_male.glb | 43 / 0.90 | 44 / 0.89 |
| 42 | npc4_P1_l1_f1.glb | 130 / 0.38 | 47 / 0.88 |
| 43 | npc4_P6_l0_f0.glb | 123 / 0.41 | 48 / 0.88 |
| 44 | npc4_P8_l2_f0.glb | 120 / 0.42 | 49 / 0.87 |
| 45 | n2/nq_cn_male.glb | 111 / 0.47 | 50 / 0.83 |
| 46 | n2/pho_cang_female.glb | 53 / 0.83 | 72 / 0.67 |
| 47 | n2s/tet_female.glb | 55 / 0.81 | 75 / 0.66 |
| 48 | npc4_P5_l2_f1.glb | 142 / 0.34 | 58 / 0.80 |
| 49 | n2s/N1_body_male.glb | 66 / 0.75 | 60 / 0.79 |
| 50 | npc4_P1_l1_f0.glb | 126 / 0.40 | 61 / 0.79 |
| 51 | n2/anh_trang_bien_female.glb | 64 / 0.76 | 118 / 0.42 |
| 52 | npc4_P5_l2_f0.glb | 136 / 0.36 | 63 / 0.76 |
| 53 | npc4_P6_l2_f1.glb | 147 / 0.32 | 67 / 0.74 |
| 54 | n2/anh_trang_bien_male.glb | 70 / 0.71 | 151 / 0.27 |
| 55 | npc4_P6_l2_f0.glb | 148 / 0.31 | 71 / 0.68 |
| 56 | n2/phuong_do_male.glb | 77 / 0.63 | 117 / 0.43 |
| 57 | npc4_P1_l0_f1.glb | 178 / 0.15 | 76 / 0.63 |
| 58 | n2/cong_so_female.glb | 80 / 0.62 | 112 / 0.46 |
| 59 | npc4_P4_l2_f0.glb | 171 / 0.19 | 83 / 0.60 |
| 60 | n2/nq_hs_male.glb | 129 / 0.39 | 86 / 0.59 |
| 61 | n2s/trung_thu_female.glb | 87 / 0.59 | 97 / 0.54 |
| 62 | n2s/cong_so_male.glb | 89 / 0.58 | 127 / 0.39 |
| 63 | n2/trung_thu_male.glb | 91 / 0.57 | 121 / 0.41 |
| 64 | n2s/hai_dang_female.glb | 93 / 0.55 | 138 / 0.35 |
| 65 | npc4_P7_l2_f0.glb | 95 / 0.55 | 106 / 0.49 |
| 66 | npc4_P7_l2_f1.glb | 96 / 0.55 | 107 / 0.49 |
| 67 | npc4_P1_l0_f0.glb | 176 / 0.16 | 98 / 0.54 |
| 68 | npc4_P4_l2_f1.glb | 170 / 0.20 | 99 / 0.54 |
| 69 | n2/long_van_female.glb | 102 / 0.51 | 131 / 0.37 |
| 70 | n2s/phuong_do_female.glb | 103 / 0.51 | 143 / 0.33 |
| 71 | npc4_P1_l2_f0.glb | 166 / 0.22 | 104 / 0.50 |
| 72 | npc4_P1_l2_f1.glb | 167 / 0.22 | 109 / 0.47 |
| 73 | npc4_P2_l2_f1.glb | 157 / 0.25 | 110 / 0.47 |
| 74 | n2/nq_le_male.glb | 144 / 0.33 | 113 / 0.46 |
| 75 | n2s/phuong_do_male.glb | 134 / 0.36 | 119 / 0.42 |
| 76 | n2/cong_so_male.glb | 122 / 0.41 | 137 / 0.35 |
| 77 | n2/nq_le_female.glb | 173 / 0.18 | 125 / 0.40 |
| 78 | npc4_P2_l2_f0.glb | 153 / 0.26 | 128 / 0.39 |
| 79 | n2s/trung_thu_male.glb | 139 / 0.35 | 132 / 0.37 |
| 80 | npc4_P7_l0_f0.glb | 168 / 0.22 | 140 / 0.34 |
| 81 | npc4_P7_l0_f1.glb | 165 / 0.23 | 141 / 0.34 |
| 82 | n2s/anh_trang_bien_male.glb | 145 / 0.33 | 154 / 0.25 |
| 83 | n2/pho_cang_male.glb | 146 / 0.32 | 150 / 0.28 |
| 84 | n2s/pho_cang_male.glb | 152 / 0.26 | 149 / 0.29 |
| 85 | npc4_P4_l0_f0.glb | 158 / 0.25 | 155 / 0.25 |
| 86 | npc4_P4_l0_f1.glb | 159 / 0.25 | 156 / 0.25 |
| 87 | n2s/pho_cang_female.glb | 174 / 0.18 | 160 / 0.23 |
| 88 | n2/long_van_male.glb | 169 / 0.20 | 180 / 0.08 |
| 89 | n2s/cong_so_female.glb | 175 / 0.17 | 172 / 0.18 |
| 90 | n2s/anh_trang_bien_female.glb | 177 / 0.15 | 179 / 0.11 |
| 91 | n2s/long_van_male.glb | 181 / 0.08 | 184 / 0.03 |
| 92 | n2s/long_van_female.glb | 182 / 0.04 | 183 / 0.03 |

Không push/deploy/release/restart, không sudo, không child agent, không đọc credential/auth home, không dọn port/temp hay signal process khác.

STATUS: NO-GO: mật độ texel/gutter chưa đạt và speckle không giảm đủ 80% trên mọi cự ly/ngày đêm; sáu GLB chỉ là ứng viên thử, chưa ghim game.
