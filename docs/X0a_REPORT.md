# X0a — báo cáo phiên 1 (2026-11-05)

Chốt bằng chứng lúc 2026-11-05 09:29:00 UTC. **PARTIAL**: nền r186.1 đã chuyển, chưa đủ điều kiện GO. Không suy hiệu năng từ SwiftShader. Mọi số dưới đây sinh từ raw logs/JSON bằng `x0a/final_report.py`, `summarize.py`, `report_numbers.json`; không có số đo ước lượng.

## Đầu vào và base

SHA256 theo MANIFEST: 627 tệp, 0 mismatch, 0 thiếu (`input_check.json`). 14 addon cũ pristine; build r160 chỉ khác hunk compileAsync đã nêu trong attach.

Kho được làm phẳng tại `4b71b373fe959889c6d2b0e5e2a3195b19636719`; object `1f397967` và `ead0c88e` không tồn tại. `/work/base` là worktree snapshot được cấp. Không thể chứng minh lịch sử pin bằng git; source diff r160 và KNOWLEDGE là bằng chứng khả dụng. Không sửa protected files, không push.

## Ma trận phiên bản

| Bản | Missing | API dùng bị bỏ | Chunk keys mất | BatchedMesh multi-draw | KTX2 + CompressedArrayTexture | isWebGL2 | Tuổi dispatch |
|---|---:|---|---|---|---|---|---|
| r185.1 | 0 | LuminanceFormat | lightmap_fragment, distanceRGBA_vert, distanceRGBA_frag | có | có | có | không có timestamp |
| r186.1 | 0 | LuminanceFormat | lightmap_fragment, distanceRGBA_vert, distanceRGBA_frag | có | có | có | không có timestamp |
| r187.0 | 0 | LuminanceFormat | cube_uv_reflection_fragment, lightmap_fragment, distanceRGBA_vert, distanceRGBA_frag | có | có | có | không có timestamp |

AST namespace + named imports tìm 111 export đang dùng; `version_matrix.json` lưu toàn bộ ShaderLib trước/sau. Chọn **0.186.1 / REVISION 186**, hòa missing + removed export, ưu tiên bản patch mới nhất. Không xác minh được điều kiện r187.0 dưới ba tuần vì thiếu ngày phát hành: host phải xác nhận quyết định này. Ma trận export không phát hiện đổi chữ ký method; `copyTextureToTexture` chỉ được phát hiện qua boot, là thiếu sót của audit API ban đầu.

## Audit tái hiện

| Cây | Found | Missing | Dynamic | Self |
|---|---:|---:|---:|---:|
| audit_r160.json | 187 | 0 | 5 | 5 |
| audit_r185.1.json | 187 | 0 | 5 | 5 |
| audit_r186.1.json | 187 | 0 | 5 | 5 |
| audit_r187.0.json | 187 | 0 | 5 | 5 |
| audit_final.json | 180 | 0 | 5 | 4 |

Test mới trước vendor thất bại đúng các cổng sau (`gfx_test_base.txt`):

```text
✖ X0a target revision (393.043525ms)
✖ X0a WebGL2 only, deferred owner text is explicit (4201.470433ms)
✖ X0a KTX2 transitive imports and basis license are shipped (4.545113ms)
✖ X0a applied manifest agrees with current tree (0.61476ms)
```

Test X0a cuối: 12/12 pass, 0 fail. Apply CLI: 90 hunks, 0 conflicts. Fixture literal/regex/self/dynamic và clean/missing/ambiguous anchors có kiểm. Test worker thật Node chứng minh đường idle_build → lib/three.module.js → three.core.js tải được; browser worker có revision/vector trong boot.json.

Static audit chỉ xác nhận target tồn tại, không kiểm kiểu GLSL. Runtime audit gọi clone và khôi phục userData/captured shader arrays; chỉ bao phủ material sống trong scene ở các điểm đã chụp. Các assignment dynamic của post đã chạy trước audit; static guard và console hỗ trợ kiểm chúng, không khẳng định replay toàn bộ mutation global.

## API, vendor và WebGL1

Chi tiết từng thay đổi, hunk và rủi ro: [X0a_API_CHANGES.md](gfx/X0a_API_CHANGES.md). Build tách module/core, toàn bộ addon thay bằng cùng release, thêm KTX2Loader/WorkerPool/ktx-parse/zstd/basis JS+WASM và Apache LICENSE cạnh transcoder. Không nối KTX2 runtime. Importmap giữ nguyên. SW cache asset nặng, không cache lib JS/WASM nên **không bump CACHE**.

compileAsync r186 đã có `program === undefined || program.isReady()`: xử lý material bị dispose khi polling, như ghi chú KNOWLEDGE của patch cũ. Không mang thêm patch. SPLIT_OK_REV=186 sau so WebGLTextures: ImageBitmap RGBA8 vẫn texStorage2D rồi state.texSubImage2D. Host phải kiểm hitch. `_updateRange` chuyển updateRanges công khai, cùng một range object tái dùng mỗi attribute/buffer.

Ba patch vendor giữ pin geometry r160: SphereGeometry dùng sin(theta), ExtrudeGeometry xóa điểm cuối trùng, Earcut inclusive point-in-triangle. A17/ACT1F/ridge qua lại; không nới geometry pin. SkeletonUtils được thêm vì mọi GLTFLoader được cấp import trực tiếp: **ngoại lệ với yêu cầu không thêm**, chỉ dependency, không usage npc4; host cần review.

Xóa WebGL1: citygen mảng→hàm/lookup fabric_gmod_gl1, NPOT/luminance và các shader ES1; roadtex lake fallback; landuse vertex-color fallback; extensions.derivatives ở cellfacade/streetlife/trees; skinGL1 ở character/n1_character. Sửa comment sai. Giữ device.js và traffic nguyên trạng; device hunk 071 deferred F4F là exemption duy nhất.

Silent traps: occlusion luôn WebGL2, split upload không đọc isWebGL2, A2C trees theo samples. Clock→Timer; PCFSoftShadowMap→PCFShadowMap; vColor vec4 (kể cả tint fabric); copyTextureToTexture đổi thứ tự, nguồn mip0 và destination mip riêng.

Không có WebGL2: heading `Trình duyệt không hỗ trợ WebGL2`; đoạn Việt trước `Browser does not support WebGL2. Please update your browser or enable hardware acceleration.` Không emoji; giữ temporary canvas và loseContext.

## Hunks và assertion

| Owner | Applied | Deferred | Dòng anchor before/after | Tệp |
|---|---:|---:|---|---|
| free | 39 | 0 | 141/73 | js/cellfacade.js, js/character.js, js/interior/scene.js, js/n1_character.js, js/net/nametags.js, js/net/remote_avatars.js, js/occlusion_cull.js, js/post.js, js/props.js, js/roadtex.js, js/shopsign_atlas.js, js/streetlife.js, js/trees.js, lib/three.core.js, tests/a17_vehicles.test.mjs |
| PERF1F | 13 | 0 | 15/17 | js/assets.js, js/main.js |
| E3b+E15 | 1 | 0 | 1/1 | js/world.js |
| E15+ASSET1F | 1 | 0 | 9/9 | js/models_kit.js |
| E8 | 5 | 0 | 7/5 | js/landuse.js |
| E7 | 34 | 0 | 107/38 | js/citygen.js, js/facade_atlas.js |
| F4F | 0 | 1 | 2/1 | js/device.js |

Tổng 93 applied (90 ngoài lib), 1 deferred. CLI bỏ qua lib hunks vì before là vendor r186 pristine; chuyển vendor commits trước. Coverage script tái dựng toàn bộ tệp có sẵn từ base bằng manifest (`scope_check.json`). LM/E6/ACT/G1 không có hunk ứng dụng.

Không xóa assertion WebGL1 nào. Chỉ đổi literal source SHA256 trong `A17 far LOD buffers, metadata and groups remain byte-for-byte identical`, base `tests/a17_vehicles.test.mjs:78`, hunk 088: shader vColor bắt buộc đổi. Buffer/metadata/groups vẫn pin. Không sửa REL1 hoặc A6 assertions.

## Boot, compile và lệch thủ tục

| Boot | Ảnh | Rev | Programs | hpReady ms (chỉ tham khảo) | JS errors | Shader errors | Chunk warns | Deprecated | Runtime misses/errors |
|---|---:|---|---:|---:|---:|---:|---:|---:|---|
| base-t1 | 48 | 160 | 91 | 197163 | 0 | 0 | 0 | 0 | chưa chạy/chưa chạy |
| base-t3 | 48 | 160 | 194 | 73835 | 0 | 0 | 0 | 0 | chưa chạy/chưa chạy |
| base-noise-t1 | 48 | 160 | 91 | 116487 | 0 | 0 | 0 | 0 | chưa chạy/chưa chạy |
| candidate-t1 | 5 | 186 | 91 | 110536 | 0 | 0 | 0 | 0 | 0/0 |
| candidate-t3 | 1 | 186 | 181 | 157120 | 0 | 0 | 0 | 0 | 0/0 |

Console nguyên văn trong boot.json. Noise base cũng có: `THREE.BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed.`, KHR_parallel_shader_compile unavailable, NPC texture budget và SW bị Playwright chặn. Các warning này không phải deprecated/removal. Request 404 audio/full asset có trong base; raw URL/count được giữ, không gộp thành compile error.

Tour đầu candidate lỗi fabric vColor dimension mismatch (đã sửa 089). Tour kế tiếp bị copyTextureToTexture abort beforeRender, chụp đen (đã sửa 090/091). Log invalidated giữ trong `candidate-t1-failed-boot.json`, `candidate-t1-copy-api-failed-boot.json`; các PNG sai được thay/loại khỏi inventory, không dùng parity. Tour cuối chỉ đo các cặp trong bảng.

Đã chạy đúng một game-shot smoke. Chuỗi thực tế bị gián đoạn nhiều lần do API/coordinator: base T3 và noise T1 có resumeHistory; không còn đúng điều kiện năm boot liên tục. T3 dùng MSAA sceneRT=4 dù canvas AA=false, không đúng yêu cầu MSAA off. T3 yêu cầu full assets dù quality lite; server alias sang lite sau ảnh đầu, base T3 resume có alias từ boot. Noise T1 lớn do state/streaming/animation khác. Cần đo lại đồng điều kiện trong X0aF; không coi việc trừ noise là chứng minh look-neutral.

## Parity và crops

Đã đo 6/96 cặp hợp lệ; 5 vượt gate, 90 chưa đo. CIEDE2000 sRGB→Lab D65 bằng sharp, kiểm năm cặp chuẩn và ảnh đồng nhất (`compare_validation.json`). Canvas không chứa DOM HUD nên full/masked giống nhau. Gate dùng max(0, mean/p95 candidate−base trừ mean/p95 base reboot), ngưỡng 1/3; T1 noise dùng cho T3, chưa có noise T3 độc lập. Raw + excess đều giữ trong parity.json.

Các cặp T1 hiện thấy candidate sáng hơn trên diện rộng. Giả thuyết ưu tiên: thời gian/phơi sáng hoặc thứ tự render/capture, rồi tonemapping/colour management và Lambert/envmap chunks; chưa có ablation chứng minh. T3 thêm PCF depth/shadow và DFG. Không chỉnh ánh sáng theo cảm giác để ép pass.

| View | T1 10h mean/p95 | T1 21h mean/p95 | T3 10h mean/p95 | T3 21h mean/p95 | Noise T1 10h / 21h mean,p95 |
|---|---|---|---|---|---|
| pano_001_h270 | 32.992/47.885 | chưa đo | 9.191/17.720 | chưa đo | 16.936,28.953 / 1.116,2.348 |
| pano_001_h090 | 29.300/46.598 | chưa đo | chưa đo | chưa đo | 14.541,28.523 / 2.080,11.002 |
| pano_007_h090 | 29.772/48.228 | chưa đo | chưa đo | chưa đo | 15.247,27.956 / 2.428,10.970 |
| pano_014_h180 | 17.581/25.875 | chưa đo | chưa đo | chưa đo | 3.692,7.232 / 2.036,11.645 |
| pano_021_h270 | 15.561/21.979 | chưa đo | chưa đo | chưa đo | 11.249,17.544 / 1.646,5.218 |
| pano_055_h000 | chưa đo | chưa đo | chưa đo | chưa đo | 11.837,17.007 / 2.877,12.256 |
| pano_062_h090 | chưa đo | chưa đo | chưa đo | chưa đo | 11.334,16.613 / 2.070,10.336 |
| pano_085_h180 | chưa đo | chưa đo | chưa đo | chưa đo | 6.490,16.009 / 1.458,9.424 |
| pano_089_h270 | chưa đo | chưa đo | chưa đo | chưa đo | 10.142,14.714 / 2.247,10.809 |
| pano_092_h000 | chưa đo | chưa đo | chưa đo | chưa đo | 10.138,16.786 / 2.051,11.374 |
| pano_102_h090 | chưa đo | chưa đo | chưa đo | chưa đo | 11.694,26.216 / 0.698,1.489 |
| pano_141_h000 | chưa đo | chưa đo | chưa đo | chưa đo | 21.989,32.303 / 1.385,2.875 |
| pano_150_h090 | chưa đo | chưa đo | chưa đo | chưa đo | 10.588,22.430 / 0.937,1.715 |
| pano_190_h180 | chưa đo | chưa đo | chưa đo | chưa đo | 0.739,1.201 / 1.614,5.507 |
| pano_457_h270 | chưa đo | chưa đo | chưa đo | chưa đo | 0.191,0.850 / 2.698,11.585 |
| pano_071_h180 | chưa đo | chưa đo | chưa đo | chưa đo | 0.666,1.991 / 1.067,6.969 |
| cam_spawn | chưa đo | chưa đo | chưa đo | chưa đo | 0.477,0.904 / 0.189,0.980 |
| cam_high_center | chưa đo | chưa đo | chưa đo | chưa đo | 1.142,3.963 / 0.084,0.000 |
| cam_high_lake | chưa đo | chưa đo | chưa đo | chưa đo | 10.226,25.550 / 1.219,5.535 |
| cam_street_low | chưa đo | chưa đo | chưa đo | chưa đo | 16.688,31.650 / 0.356,1.130 |
| game_1 | chưa đo | chưa đo | chưa đo | chưa đo | 12.966,22.524 / 0.003,0.000 |
| game_3 | chưa đo | chưa đo | chưa đo | chưa đo | 13.275,22.573 / 0.481,1.191 |
| game_6 | chưa đo | chưa đo | chưa đo | chưa đo | 13.672,24.201 / 1.536,3.327 |
| game_8 | chưa đo | chưa đo | chưa đo | chưa đo | 12.859,20.346 / 2.028,3.974 |

Crops 200% nearest-neighbour, base | candidate | diff ×8; vùng quanh pixel ΔE lớn nhất, không phải toàn cảnh:

- T1 10h pano_001_h270: `/work/evidence/quality/x0a/t1-h10-pano_001_h270.png`; excess 16.056/18.932. Giả thuyết và bước ablation trong handoff.
- T1 10h pano_001_h090: `/work/evidence/quality/x0a/t1-h10-pano_001_h090.png`; excess 14.759/18.075. Giả thuyết và bước ablation trong handoff.
- T1 10h pano_007_h090: `/work/evidence/quality/x0a/t1-h10-pano_007_h090.png`; excess 14.525/20.271. Giả thuyết và bước ablation trong handoff.
- T1 10h pano_014_h180: `/work/evidence/quality/x0a/t1-h10-pano_014_h180.png`; excess 13.889/18.643. Giả thuyết và bước ablation trong handoff.
- T1 10h pano_021_h270: `/work/evidence/quality/x0a/t1-h10-pano_021_h270.png`; excess 4.311/4.436. Giả thuyết và bước ablation trong handoff.

## Test toàn bộ, activities, water và diag

Lệnh chuẩn whole-suite chạy base rồi cây sau migration: base {"tests": "1630", "suites": "0", "pass": "1529", "fail": "88", "cancelled": "0", "skipped": "12", "todo": "1"}; final log {"tests": "1642", "suites": "0", "pass": "1541", "fail": "88", "cancelled": "0", "skipped": "12", "todo": "1"}. Theo tên: 87 inherited, 1 mới: `REL1 worker moduleURL rewrites transitive Three.js addon imports`. Base-only: `200 legal self-play plies per level from varied legal positions`. Không coi base-only pass là tối ưu; self-play có tính thời gian/ngẫu nhiên.

Lưu ý final whole-suite kết thúc trước hunk copyTexture 090/091. Sau đó chạy lại A6 và ranges: A6 file fail vì mock còn chữ ký r160 (dst thành null); raw `a6_copy_api_final.txt`, không đổi test ngoài quyền cho phép. Ranges tests qua (`ranges_after_copy.txt`). Vì vậy **cây cuối chưa có whole-suite hoàn chỉnh**, và có thêm blocker A6 cần owner port mock không nới semantic assertions. REL1 cần hiểu import relative trong module HTTP, không đổi worker production để chiều mock.

Các child ld_queue_frontage/server treo sau failure được SIGTERM sau 180s, cả base/final, ghi suite_hangs.jsonl. Watcher có một lần lỗi rồi được phục hồi. Không sửa assertion. Các ACT/chess/xiangqi/kite/fishing node tests chạy nguyên trạng trong suite; hai browser material/lantern probe exit0.

waterbfs: base 5/5, final 5/5. Base diag chạy thật, exit 1: thiếu tệp committed audit/herokit_keep_v1.json, không lỗi JS, traffic invariants bằng 0 trong raw log. Final diag **bỏ qua** theo hạn ít hơn 25 phút sau tour; không tuyên bố cả hai không chạy được hay parity diag đạt.

Các failure inherited (theo tên, raw test_comparison.json):

- 20 L3 middlegame searches: slice p95 <=8ms and max <=16ms
- A13: deterministic encodes use pinned originals and reject untrusted source bytes
- A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds
- A13F: desktop and phone each fit 2,400,000 bytes; on-disk total is informational
- CPU visibility gate detects an accidentally restored covered body
- Design repaints encode once; A12F trung_thu changes only forearms and preserves all hem accents
- a reordered garment joint palette binds by name, as required after host gltfpack
- all 32 clothing GLBs: budgets, no identity meshes/maps, all clips, five poses and 12 CPU depth orbits
- assets/art/cde/D_portrait_binh_giao.webp
- assets/art/cde/D_portrait_hien_lai.webp
- assets/art/cde/D_portrait_loc_ho.webp
- assets/art/cde/D_portrait_mai_nhac.webp
- assets/art/cde/D_portrait_man_ga.webp
- assets/art/cde/D_portrait_nghiem_buu.webp
- assets/art/cde/D_portrait_phuc_anh.webp
- assets/art/cde/D_portrait_sau_bien3.webp
- assets/art/cde/D_portrait_thao_hoa.webp
- assets/art/cde/D_portrait_truc_so.webp
- assets/art/cde/D_portrait_yen_tra.webp
- assets/brand/ui3-out/entry-female.webp
- assets/brand/ui3-out/entry-male.webp
- assets/brand/ui3-out/hero-day.webp
- assets/brand/ui3-out/hero-night.webp
- assets/brand/ui3-out/wall-day.webp
- assets/brand/ui3-out/wall-night.webp
- assets/uikit/art/C_map_station-128.png
- assets/uikit/art/C_map_station-128.webp
- assets/uikit/art/C_map_station-256.png
- assets/uikit/art/C_map_station-256.webp
- assets/uikit/art/C_map_station-64.png
- assets/uikit/art/C_map_station-64.webp
- assets/uikit/art/achievement-128.png
- assets/uikit/art/achievement-128.webp
- assets/uikit/art/achievement-256.png
- assets/uikit/art/achievement-256.webp
- assets/uikit/art/achievement-64.png
- assets/uikit/art/achievement-64.webp
- assets/uikit/art/club-flag-128.png
- assets/uikit/art/club-flag-128.webp
- assets/uikit/art/club-flag-256.png
- assets/uikit/art/club-flag-256.webp
- assets/uikit/art/club-flag-64.png
- assets/uikit/art/club-flag-64.webp
- assets/uikit/art/club-frame-128.png
- assets/uikit/art/club-frame-128.webp
- assets/uikit/art/club-frame-256.png
- assets/uikit/art/club-frame-256.webp
- assets/uikit/art/club-frame-64.png
- assets/uikit/art/club-frame-64.webp
- assets/uikit/art/club-shirt-128.png
- assets/uikit/art/club-shirt-128.webp
- assets/uikit/art/club-shirt-256.png
- assets/uikit/art/club-shirt-256.webp
- assets/uikit/art/club-shirt-64.png
- assets/uikit/art/club-shirt-64.webp
- assets/uikit/art/map-club-128.webp
- assets/uikit/art/map-club-256.webp
- assets/uikit/art/map-club-64.webp
- assets/uikit/art/title-badge-128.png
- assets/uikit/art/title-badge-128.webp
- assets/uikit/art/title-badge-256.png
- assets/uikit/art/title-badge-256.webp
- assets/uikit/art/title-badge-64.png
- assets/uikit/art/title-badge-64.webp
- bare lite keeps legacy body; wearing and removing clothes swaps surfaces on the live rig
- both shared body profiles preserve every N1 geometry/skin/clip accessor and adds no second lossy image encode
- disposable capacity 2: burst and two tabs preserve cap, reconnect preserves session and durable balance/progress
- failed base acquire releases its reservation without disposing the remaining wearer
- first page code transfer delta stays under 10 KiB and art references have provenance
- full/N1_Nam: design, bytes, masks, normals, size, deterministic export and 5 animation times
- full/N1_Nu: design, bytes, masks, normals, size, deterministic export and 5 animation times
- invalid outfit leaves the previously visible actor intact
- lite/N1_Nam: design, bytes, masks, normals, size, deterministic export and 5 animation times
- lite/N1_Nu: design, bytes, masks, normals, size, deterministic export and 5 animation times
- mandatory content has no frontage requirement, and all leased fronts leave story/jobs/party APIs usable
- partial lite publication falls back atomically when its shared body has not arrived
- pending outfit keeps body/mixer/hold, rapid selection is atomic, and 404 uses old actor
- rendered guest reminder waits for its trigger and respects snooze
- rig B reserves a resolved outfit before rig A releases during its base await
- rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice
- same input gives identical GLB bytes in both tiers and supplied repaints are the texture source
- save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock
- tests/act1_chess_look.test.mjs
- tests/j5_fidelity.test.mjs
- the same selected outfit can be retried after a failed attachment
- two actors share outfit resources, retain independent bones and release only after the last wearer
- whole worn actor stays below 64 MiB at TIER 2, including retained base buffers and grip textures

## Tự phản biện và còn mở

Không đạt look-neutral: brightness gap lớn, noise baseline lớn, tour candidate thiếu. API export/chunk audit bỏ sót đổi chữ ký method và kiểu vColor, nên phải audit thêm WebGLRenderer method trước host. Geometry compatibility patches làm diverge upstream và cần test contours mới. A2C/MSAA/shadow/IBL có rủi ro khác trên GPU thật. Không có kết luận timing/calls/triangles từ CPU renderer.

Danh sách mở khớp [X0a_HANDOFF.md](gfx/X0a_HANDOFF.md): các cặp parity vượt/missing; compile/audit đủ tour và cảnh hoạt động; REL1/A6 và full suite sau copy fix; final diag; device deferred F4F; REL2 WASM/license; scope SkeletonUtils; tuổi r187; XH0b GPU.

Evidence hiện có 150 game PNG, 62887217 byte (59.97 MiB), dưới trần 160 MB; không nhân đôi shot base. JSON lớn được gzip cuối lượt. Smoke riêng được chuyển vào x0a. Số kiểm cuối xem evidence_inventory.json.

## Diff ngoài lib

```text
10	0	KNOWLEDGE.md
277	0	docs/X0a_REPORT.md
38	0	docs/gfx/X0a_API_CHANGES.md
164	0	docs/gfx/X0a_HANDOFF.md
1218	0	docs/gfx/X0a_migration.json
4	4	js/assets.js
0	1	js/cellfacade.js
5	30	js/character.js
26	95	js/citygen.js
1	1	js/facade_atlas.js
2	2	js/interior/scene.js
3	5	js/landuse.js
10	8	js/main.js
1	1	js/models_kit.js
2	18	js/n1_character.js
6	6	js/net/nametags.js
5	6	js/net/remote_avatars.js
1	1	js/occlusion_cull.js
1	1	js/post.js
4	2	js/props.js
0	20	js/roadtex.js
1	1	js/shopsign_atlas.js
4	6	js/streetlife.js
2	7	js/trees.js
1	1	js/world.js
1	1	tests/a17_vehicles.test.mjs
6	0	tests/fixtures/gfx_patch_audit/edits.js
73	0	tests/gfx_patch_audit.test.mjs
25	0	tools/gfx/apply_migration.mjs
74	0	tools/gfx/patch_audit.mjs
28	0	tools/gfx/patch_audit_runtime.mjs
38	0	tools/qa/gfx/x0a_compare.mjs
81	0	tools/qa/gfx/x0a_shots.mjs
```

STATUS: PARTIAL: vendor r186.1 và migration đã commit; parity chưa đạt/thiếu views, REL1 và mock A6 còn lỗi, chưa đóng compile-clean đủ tour và diag cuối
