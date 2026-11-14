# NQOCFUFU — review follow-up 14/11/2026

Hoàn thành acceptance của follow-up: audit phân biệt signed-Y/penetration, test Mac 0 fail/0 skip, texture và bảng tên đã sửa, bundle dựng lại và capture 1 m bằng Metal. **GO cho follow-up theo acceptance cho phép giữ đúng remaining list khi owner chưa xác nhận.** Audit sản phẩm vẫn exit 1 với bốn signed-Y Walk; penetration chỉ là chẩn đoán. Không suy diễn “review verdict: merge” thành quyền đổi gate chân.

Base validation/diff duy nhất: `7b0a9ffce026c19d9e98711dca8bd7bd0aedf922`; nhánh `mac/NQOCFUFU`. Evidence `E=/Users/macstudio/hp-world-work/jobs-out/NQOCFUFU`. Precondition đạt: `docs/NQOCFU_REPORT.md` chứa `NQOCFU_BUNDLE sha256=`. Đã đọc CLAUDE.md, KNOWLEDGE.md phần tọa độ/N1/texture, README nqo và báo cáo NQOCFU, ghi chú Meshy/quyền logo đính kèm. KNOWLEDGE.md ngoài write set; ghi chú kỹ thuật mới được giữ trong báo cáo này.

## 1–3. Authority và audit trên tar đã giao

Không tìm thấy owner answer trong NQOCFU hoặc kết quả Decision desk hiện truy cập được. Báo cáo NQOCFU còn ghi “Chưa có trả lời”; tìm kiếm Decision desk chỉ trả page hướng dẫn không liên quan. Bằng chứng giới hạn tìm kiếm: `evidence/owner-search.json`. Giữ `signed-y` mặc định. Đổi sang `--feet-metric penetration` bắt buộc `--owner-confirmation <record.json>` với schema `hp.nqoc-feet-decision/1`, `confirmedBy: owner`, metric, source và nguyên văn answer; boolean/cờ không đủ. Không tạo record owner giả trong evidence; approval fixture chỉ nằm trong unit test.

Audit đọc GLB trực tiếp từ tar qua verifier, bind SHA/bytes và các receipt màu/runtime/decal/timing/action vào manifest, rồi đo lại đủ 96 clip raw/runtime. `--tar` cho phép audit tar chỉ định; mặc định là `<out>/nqoc_assets.tar`. Đã audit tar NQOCFU và tar mới; cùng đúng bốn failure, raw/runtime không đổi. Đường fixture Mac thực tế là `jobs-out/NQOCFU/gates.json` + `metrics.json`, không có lớp `mac/evidence`; bốn số fixture được chép chính xác vào regression trước sửa.

N1 đã có sửa adapter không liên quan sau lần giao trước: source SHA `30516d004c49e7877ac921e2cbf8c0606752b3b06e74b604f5174fee774d7bb8` → `bad366887071f3c112dbd747556f19a470d3db1ff90e43fa5afbdd0a293cc5db`. Byte ba hàm thực thi soleSamples/alignSoles/change cùng SHA `bdb50475a9028bebeee593d78a67936308f55f15de955519f9cd2517523b7cb2` và **mọi** setting đo vẫn trùng. Audit giữ cả provenance cũ/mới, chỉ cho phép khác hash toàn tệp; đổi function/fade/Hz/seated bypass đều bị regression từ chối.

Signed-Y delta = N1 minimum − candidate minimum; gate tương đối ≤10 mm. Penetration = max(0,−minimum); delta penetration = candidate depth − N1 depth, cùng tolerance 10 mm. Absolute 20 mm vẫn được báo riêng, kể cả các clip ngồi bypass; không tự thêm gate absolute mới vào O-M. Bốn Walk có penetration 0,653–2,616 mm, dưới 20 mm. Cả 96 clip đạt so sánh penetration, `gate=false`.

Đơn vị bảng: **mm**. “Raw” là min foot surface chưa qua runtime sole alignment; “runtime” là min joint/surface sau policy production, dùng so N1 cùng action. Do đó raw P5 có −34 mm nhưng runtime còn khoảng −2 mm.

| Walk | Raw surface | Runtime min | N1 min | Signed delta | Penetration | Signed gate |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| assets/n2/nq_cn_female.glb | 21.352 | 21.352 | 8.267 | -13.086 | 0.000 | PASS |
| assets/n2/nq_cn_male.glb | -3.997 | -0.742 | 13.025 | 13.767 | 0.742 | FAIL |
| assets/n2/nq_hs_female.glb | 21.159 | 21.159 | 8.267 | -12.892 | 0.000 | PASS |
| assets/n2/nq_hs_male.glb | 26.104 | 25.932 | 13.025 | -12.907 | 0.000 | PASS |
| assets/n2/nq_le_female.glb | 21.953 | 21.608 | 8.267 | -13.341 | 0.000 | PASS |
| assets/n2/nq_le_male.glb | -34.107 | -1.625 | 13.025 | 14.650 | 1.625 | FAIL |
| assets_lite/n2/nq_cn_female.glb | 28.625 | 27.910 | 9.285 | -18.626 | 0.000 | PASS |
| assets_lite/n2/nq_cn_male.glb | -3.255 | -0.653 | 13.599 | 14.252 | 0.653 | FAIL |
| assets_lite/n2/nq_hs_female.glb | 21.159 | 21.159 | 9.285 | -11.874 | 0.000 | PASS |
| assets_lite/n2/nq_hs_male.glb | 27.119 | 26.332 | 13.599 | -12.733 | 0.000 | PASS |
| assets_lite/n2/nq_le_female.glb | 22.317 | 21.842 | 9.285 | -12.557 | 0.000 | PASS |
| assets_lite/n2/nq_le_male.glb | -34.126 | -2.616 | 13.599 | 16.215 | 2.616 | FAIL |

CSV số đầy đủ: `evidence/walk_12.csv`; audit cuối: `gates.json`, `logs/audit_final.log`; đối chứng tar cũ: `audit_parent/gates.json`, `logs/audit_parent.log`.

Remaining list chính xác (exit 1 được yêu cầu khi chưa có owner confirmation):

```text
NQOCFUFU_REMAINING assets/n2/nq_cn_male.glb Walk: feet worse than N1 by >1 cm
NQOCFUFU_REMAINING assets/n2/nq_le_male.glb Walk: feet worse than N1 by >1 cm
NQOCFUFU_REMAINING assets_lite/n2/nq_cn_male.glb Walk: feet worse than N1 by >1 cm
NQOCFUFU_REMAINING assets_lite/n2/nq_le_male.glb Walk: feet worse than N1 by >1 cm
NQOCFUFU_PENETRATION status=PASS failures=0 gate=false absoluteDiagnosticLimitMm=20 relativeToleranceMm=10
NQOC_A3 files=12 failures=4 drapeFailures=6 status=FAIL
```

## 4. Trouser/hair speckle và UV gutter

Thêm `repairRegionTexels`: median theo mask, loại outlier trong Lab trước L* remap, cập nhật tuần tự để tránh hai texel cạnh UV đổi qua lại; dùng mean lân cận cho residual chưa hội tụ, fail-closed nếu sau 64 pass còn vượt ngưỡng. Garment source dùng bound 3 L* trước remap vì ratio có thể lên 4; sau remap kiểm lại bound 12 L*. Mask từ anatomy tách skin, median không lấy mẫu da/đảo khác. Dilation 8 px full/4 px lite chỉ ghi UV trống, dùng màu garment/hair. Source màu trước remap có thể bỏ sót fleck trắng/hồng; helper đóng lỗ nhỏ có ≥5 láng giềng cùng region. Vùng dưới 2.000 texel vẫn skip và giữ nguyên byte.

Khi đọc bundle phải loại logo quad khỏi anatomy: UV 0–1 của quad phủ atlas thân nếu dùng nguyên hai primitive. Recipe dùng primitive thân để tạo mask; giữ nguyên tất cả primitive trong GLB. Đã sửa đúng sáu albedo P1/P2/P4 hai tier; PNG giữ byte pixel sau encode, không tái tạo noise JPEG. Normal/MR, logo và mọi geometry/skin/clip giữ nguyên byte giải mã. Hair P4 đổi texel tóc theo task 4, protected skin thay đổi **0**; không gọi đó là bảo toàn tóc nguồn.

Neighbourhood là 8 láng giềng hợp lệ trong region, bỏ tâm; thống kê trên pixel của PNG cuối, không lấy median toàn ảnh thay kiểm cục bộ:

| File / region | Texel dL*>12 trước | Sau | Max dL* sau | Gutter pixels |
| --- | ---: | ---: | ---: | ---: |
| assets/n2/nq_cn_female.glb / hair | 372 | 0 | 11.996 | 679022 |
| assets/n2/nq_hs_female.glb / trousers | 1342 | 0 | 3.502 | 290685 |
| assets/n2/nq_hs_male.glb / trousers | 187 | 0 | 3.139 | 455393 |
| assets_lite/n2/nq_cn_female.glb / hair | 238 | 0 | 11.961 | 164090 |
| assets_lite/n2/nq_hs_female.glb / trousers | 958 | 0 | 3.534 | 72916 |
| assets_lite/n2/nq_hs_male.glb / trousers | 1175 | 0 | 3.018 | 113656 |

O-C **32/32 dE76≤6**, max **3.114**. Target/SHA approved concept giữ nguyên. `evidence/texture_repairs.json` lưu mask count, before/after, codec, remap và median từng vùng; `logs/rebuild.log` là receipt dựng lại. Crop P1/P2 1 m trước/sau ở `before/` và `after/`; đã xem hai tier: các vệt trắng/hồng lớn trên quần biến mất, giữ nếp vải. Tóc P4 giảm speckle; không chứng nhận sửa toàn bộ đường UV/đa giác mặt. Drape P3/P4/P6 không làm thêm, sáu DRAPE_FAIL vẫn để NQOE/F body-only.

## 5. Bảng tên P2 tại 1 m

Nguyên nhân warp chính: bake chữ trong A-pose, nhưng ngực biến dạng trong Idle. `poseDecalAnatomy` inverse-bake tọa độ tra texture qua skinning CPU của Idle t=0; rig/mesh/UV/clip không bị sửa. `projectNameTag` lấy mẫu artwork bilinear, giữ chính chữ `THPT NGÔ QUYỀN`, chia ba dòng ngắn để tránh mép phải vùng ngực; master 640×480, font Be Vietnam Pro 700 132 px, outline 12 px. Footprint cuối 0,100×0,075 m; tâm chuyển xuống 55 mm và ngang 25 mm trong bind frame để tránh lapel; tâm cuối được đổi qua pose Idle. Xóa phần bảng cũ bằng mẫu blouse cùng mask trước đặt bảng mới. Vẫn dùng albedo hiện có, **0 image/0 primitive thêm**, logo sleeve 256² giữ nguyên.

Đã nhìn crop cuối đủ tên trường. Trên PNG gốc **1280×720, DPR1, 1 m, FOV60°**, đo 12 thân nét chủ đạo/tier, mỗi glyph một mẫu, ngưỡng RGB>130; không đo trên ảnh phóng. Minimum **T1=3 px, T3=3 px ≥2 px**. Probe loại tip dấu/AA cap khỏi phép đo độ dày thân nét; không tuyên bố mọi pixel AA đều rộng 2 px. Tọa độ, run trái/phải, SHA PNG: `evidence/name_tag_strokes.json`; crop nguyên pixel ×8: `evidence/P2_T1_native_strokes_8x.png`, `P2_T3_native_strokes_8x.png`. Font checks Ô/Ề đạt; master `evidence/name_tag.png`. Phép giảm warp được kiểm ở Idle/crop 1 m theo yêu cầu; các clip khác giữ dữ liệu cũ và chưa chứng nhận độ đọc từng glyph ở mọi pose.

Capture 8 ảnh trước +8 ảnh sau, hai tier: P1 trousers, P2 trousers/name, P4 face/hair. **GPU=1**, ANGLE Metal Apple M5 Ultra, một gpulock lease mỗi lượt; final `after/index.json` bind đúng tar SHA và từng GLB SHA, 0 browser/HTTP/WebGL error. Camera/day/tone mapping dùng source preview hiện có; runner evidence chỉ thêm crop trousers 1 m trong HTML phục vụ từ bộ nhớ. Không đổi preview repo. Không có claim FPS/VRAM đo thực hay iPhone.

## Bundle và phạm vi

Tar mới **114993664 bytes**, hai pack giống byte; standalone verify exit 0. Giữ 12 path canonical, `hp.nqoc-bundle/1`, provenance base lịch sử của contract, clipRole/verify exports. `evidence/final_integrity.json` kiểm 12 file, đúng 6 file đổi albedo, 6 file còn lại byte-identical; mọi accessor geometry/skin/index, animation, normal/MR và logo đối chiếu bằng dữ liệu giải mã. Lite lớn nhất **6.942 MB <8 MiB**; số tris/height/map dimensions không đổi. Parent bundle là `0213e176279e8496dfc111c103749e6af429d13632baf0a81f17355c34171b2d`; parent trong dòng bàn giao là asset parent lịch sử.

Recipe hoàn chỉnh chỉ đọc tar NQOCFU và đầu vào MAC_ATTACH, không export lại geometry: `E/capture.mjs` → `rebuild.mjs` → `finalize.mjs` → audit → capture → `integrity.mjs`/`strokes.mjs`. Code helpers ở đúng write set. Build.mjs/export.py/pack/verify/preview và GLB trong repo không sửa. Không thay pin game/ref assets-storage, không push/deploy/release, host không tải dependency/cài đặt hoặc gọi API sinh asset, không child agent. Chỉ cleanup hai detached fixture của mỗi lượt I1e sau khi ghi nhận ancestry hiện tại + cwd thuộc invocation; không signal theo tên/cổng/SHA. Detached base worktree và dependency symlink do job tạo trong E đã được gỡ. **Incidental: không có.**

## Kiểm thử và regression selector

| Check | Kết quả | Evidence |
| --- | --- | --- |
| Red trước sửa | 25 pass / 3 regression mới fail / 0 skip | logs/red_base.log |
| Red trên base ghim, 32 test | 25 pass / 7 regression mới fail / 0 skip | logs/red_pinned_base.log |
| Acceptance plain | **32 pass / 0 fail / 0 skip** | logs/tests_plain.log |
| Acceptance preload register | **32 pass / 0 fail / 0 skip** | logs/tests_preload.log |
| Không có GLTFPACK_MODULE | đúng 4 skip có path/WASM/hint rõ; không dùng làm acceptance | logs/tests_no_gltfpack.log |
| Pack ×2 / standalone verify / integrity | 0 / 0 / 0 | logs/pack_verify.log, verify_final.log, integrity.log |
| Audit tar cũ/mới | exit 1, đúng 4 signed-Y Walk; penetration diagnostic 0 fail | logs/audit_parent.log, audit_final.log |
| 1 m Metal / nét chữ | GPU=1, 16 ảnh, 0 error; 3 px cả hai tier | before/index.json, after/index.json, logs/strokes.log |
| Whitespace/scope | diff --check 0; đúng write set | evidence/scope.json |

Các test mới tự load register ở statement đầu và chỉ import repo động sau đó. Gate/test mới dùng Node CPU; GPU được dùng cho capture art theo yêu cầu. Bốn test pack đã chạy đủ với `GLTFPACK_MODULE=/Users/macstudio/hp-world-work/macq/jobs/NQOCFUFU/incoming/inputs/box-attach/A2G-in/gltfpack/library.js`; skip ngoài môi trường đó nêu rõ `library.js`, sibling WASM và MAC_ATTACH_DIR.

Đã chạy đúng primer `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 7b0a9ffce026c19d9e98711dca8bd7bd0aedf922 --run`, timeout **5.400 s**; có TEST_SELECT_WAIT trước lấy slot. 73 selected, full=no, chạy 72 file và 1 Darwin quarantine; không chạy full suite. Thêm báo cáo làm closure cuối thành 74 file: phát sinh đúng tests/v2/nx48_asset_manifest.test.mjs; đã chạy trực tiếp ca được selector chọn này, 54 pass / 0 fail / 0 skip (logs/selector_delta_nx48.log). Union phủ 74/74 file gồm quarantine; các regression riêng được chạy lại sau sửa cuối. Existing browser test `tests/v2/fixtures/nxjc/rendered.test.mjs` chạy headless qua harness/gpulock Metal như selector chọn, không dừng do Node-only của gate mới.

```text
TEST_SELECT pass=895 fail=18 files=72 ms=872256 skip=16
```

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là base/env và sẽ chạy Linux CI. Đối chứng detached base ghim tái hiện **16 assertion failure bền vững**:

| File | Failure | Base/env |
| --- | ---: | --- |
| e10_hermetic_census | 1 | default box path NQOC đã bị từ chối trên base |
| gfx_patch_audit | 2 | shader target/provenance đã lỗi trên base |
| nx86_mackit_negative_fixture | 4 | supervisor/prctl Linux |
| v2/i1e_activation | 1 | /proc/descendant cleanup trên Darwin |
| v2/nx07_migration_scope | 2 | supervisor Linux |
| v2/nx75_migration_fixture_lifetime | 4 | startup/lifetime supervisor Linux |
| pages/build_pages | 2 | source-context refusal sẵn trên base; deploy test dùng fixture, không deploy thật |

Hai failure đếm còn lại là parent/subtest NX265 `negative estimate` bị child spawnSync ETIMEDOUT ở 20 s trong lượt selector. Full-file retry trên cả base và HEAD cũng có cùng lỗi ETIMEDOUT 20 s nhưng ở các case khác; source test/reporter không đổi. Chạy lại **đúng parent/case đã hỏng của selector** riêng đạt **11/0/0**, `logs/nx265_selected_case_retry.log`. Không gọi các full-file retry đó là xanh hoặc là cùng assertion deterministic. Chi tiết: `logs/base_*.log`, `evidence/base_results.json`, `base_env_names.json`, `selector_owned_cleanup.json`, `base_owned_cleanup.json`.

## Vướng gì / tính gì / cần quyết gì

- **Vướng gì:** bốn signed-Y Walk P3/P5 vẫn kém N1 13,767–16,215 mm vì control N1 có Y dương; độ xuyên nền thực sau runtime chỉ 0,653–2,616 mm. Gate giữ nguyên khi chưa có owner answer. Sáu drape failure giữ body-only theo phạm vi đã duyệt.
- **Tính gì:** merge code follow-up và bàn giao tar/receipt/crop mới theo contract; audit exit 1 và remaining list là trạng thái được acceptance yêu cầu trong nhánh chưa xác nhận owner. Bộ test mới 32/0/0, màu 32/32, texel outlier 0, thân nét chữ ≥3 px. Publication gate signed-Y vẫn còn; không lấy trạng thái GO của follow-up để coi bundle đã qua gate sản phẩm.
- **Cần quyết gì:** owner chốt signed-Y hiện tại hay penetration `max(0,-Y)` cho feet metric. Khi có answer có nguồn, chạy lại audit bằng record owner để đổi authority; hiện chưa áp dụng. Không cần quyết thêm về drape trong job này.

NQOCFUFU_BUNDLE sha256=5a207e647092e2242edc3285630512107ce7a7cffdcec336f11e82092fbb4122 files=12 parent=0120be106238e95d8db230ce960061a1defa15ec
STATUS: GO
