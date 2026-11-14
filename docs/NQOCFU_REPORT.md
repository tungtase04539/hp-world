# NQOCFU — kết quả sửa gate NQOC (14/11/2026)

Kết quả: còn **4 gate bắt buộc signed-Y Walk** ở P3/P5, hai tier. Seam tương đối với N1, 32 vùng màu theo concept, cấu trúc/đóng gói, test riêng, dry asset check và capture Metal đều đạt. Sáu DRAPE_FAIL được giữ cho NQOE/F body-only, không phải lý do NO-GO. Bundle mới vẫn chưa được phép host-publish.

Bằng chứng `E=/Users/macstudio/hp-world-work/jobs-out/NQOCFU`. Code commit `5793f3ae2651` trên `mac/NQOCFU`; base validation `ca9592025cf5`. Không push, deploy, release, thay pin game hay cập nhật ref assets-storage. Không cài đặt, tải đầu vào mới hoặc gọi API trả phí; không dùng child agents.

## A0 — precondition, nguồn và hợp đồng

Bốn precondition đạt trên base ghim: build.mjs có clipRole, export.py tồn tại, báo cáo NQOC có dòng bundle SHA, test nqoc_build tồn tại (`evidence/requires.json`). Đã đọc CLAUDE.md, KNOWLEDGE.md phần tọa độ/N1/Meshy/texture, kế hoạch C1–C8, mô tả áo nữ, ghi chú Meshy và quyền logo. Đường bằng chứng cũ thực tế là `jobs-out/NQOC/`, không có lớp `mac/evidence`.

Input manifest `f4c33d0be768`, prompts `fd45a344ae64`, logo `172d6bdf39ce`, permission `ea4a63713f03`; 24 input SHA đều đúng, P2 dùng `_r1`, sáu approved front crop đều ghim SHA. Blender 5.2.3 LTS native arm64, tối đa hai tiến trình × hai CPU threads; dùng BLENDER_PATH thật vì symlink mặc định không tìm được Python. gltfpack 1.3.0 `fdeee2ee7b38` / WASM `ddd1658ec64b`. Generator `42e28533998d`.

Giữ đúng 12 đường GLB, NQOC_MANIFEST.json, schema `hp.nqoc-bundle/1`, clipRole/verify exports và base provenance lịch sử `d156b2031efd` của contract NQOC. Validation/diff và dry worktree dùng base ghim `ca9592025cf5`, không dùng ref noibo cục bộ. Asset parent/reference `0120be106238`. Mọi thay đổi code trong WRITE_SET; Incidental: **không có**. KNOWLEDGE.md ngoài WRITE_SET nên kiến thức mới nằm trong README của nqo và báo cáo này.

## TASK 1–2 / O-M — đo đủ 96 clip, cả absolute và runtime

`motion_reference.json`, `motion_before.json`, `metrics.json`, `gates.json` và `evidence/motion_96.csv` lưu tất cả 8 clip × 12 tệp: min feet joint/surface, seam từng bone, slide, drift, duration và đối chiếu N1. Joint/raw đo 30 Hz; raw foot surface 12 Hz; runtime surface 30 Hz, có hai đầu clip. Audit đọc lại đúng GLB đã hash và đo lại raw/runtime độc lập.

Runtime measurement chạy nguyên văn các hàm production soleSamples, alignSoles, change của js/n1_character.js trên CPU skinning thật; fade 0,22 s đã ổn định, root reset như poseRider, Sit/SitDown bỏ alignSoles như game. Seam lấy endpoint LoopOnce để không che mất bước nhảy bằng wrap LoopRepeat. Không dùng browser cho các phép đo/gate mới.

Có một khác biệt nguồn quan trọng: N1 shipped đang dùng một số clip prime (GENDER_V2.md/WALK_V3.md), không phải mọi role đều mang action catalog mà addendum liệt kê. Vì vậy đã đo cả **shipped clips nguyên trạng** và một control **cùng action ID trên rig/mesh N1 shipped**, dùng world-rest swing-twist compensation có sẵn của repo; nguồn action là P1/P2 đã kiểm SHA. Hai nhóm số được giữ riêng trong CSV/JSON, không coi tên role là bằng chứng action ID.

Action IDs nam: 0,566,14,28,50,57,33,53; nữ: 0,1,14,290,50,58,32,52. Ví dụ Walk nam shipped có seam 61,082°, control action 566 có 5,575°. N1 full SHA nam `5d9990dce1c5`, nữ `09249d7d3b5a`; pin và mọi donor/control SHA trong receipt.

| Phép đo | Absolute hiện tại | Gate O-M hiện tại |
| --- | --- | --- |
| Feet ≥ −20 mm | 38 clip chưa đạt | 4 signed-Y fail; 92/96 clip đạt |
| Seam Idle/Walk/Run/Sit/Phone ≤3° | 14 clip chưa đạt | 0 fail; worst bone excess 0.722° ≤1° |
| Walk/Run footSlide <30 mm | max 29.091 mm | 24/24 đạt |
| Walk/Run Hips drift ≤20 mm | max làm tròn 0,000 mm | 24/24 đạt |
| Finite / giữ duration nguồn | 96/96 / 96/96 | đạt, tolerance duration 10⁻⁵ s |

Chỉ P3 Walk và P4 Run tệ hơn control N1 ở một số bone. Đã dùng tail slerp deterministic **2 frame**, smoothstep về frame 0, trên cả hai tier; không cắt key time/duration hay sửa Hips bounce. Seam sau sửa xấp xỉ 0°, các trial và slide/drift nằm trong motionTransforms của manifest. Max slide toàn bộ sau sửa 29,091 mm, còn biên 0,909 mm. Các clip khác giữ nguyên rotation.

**Bốn gate còn lại**, đơn vị mm; N1 là same-action runtime control. Δ nâng là mức tăng min-Y tối thiểu theo phép trừ signed-Y, chưa phải cam kết đủ sau việc runtime hấp thụ offset vào alignSoles. Không áp dụng lift nào.

| Tệp / Walk | min raw | min runtime | N1 min | kém N1 | Δ nâng tối thiểu | max chân thấp sau nâng |
| --- | --- | --- | --- | --- | --- | --- |
| full/nq_cn_male.glb | -3.997 | -0.742 | 13.025 | 13.767 | 3.767 | 59.403 |
| full/nq_le_male.glb | -34.107 | -1.625 | 13.025 | 14.650 | 4.650 | 40.811 |
| lite/nq_cn_male.glb | -3.255 | -0.653 | 13.599 | 14.252 | 4.252 | 59.888 |
| lite/nq_le_male.glb | -34.126 | -2.616 | 13.599 | 16.215 | 6.215 | 42.145 |

N1 control Walk nam thấp nhất +13,025/+13,599 mm, trong khi các candidate gần mặt đất. Phép trừ signed-Y vẫn báo vượt dung sai 10 mm. Offset dương bị O-M chặn: lower foot đã có khung cao 35,930–55,636 mm; nâng thêm sẽ vượt 20 mm. Helper lift chỉ thêm hằng số Hips-Y, xử lý scale cha, tách accessor dùng chung; freeze X/Z và test “Y otherwise kept” cũ vẫn xanh. Không scaling, trimming hoặc tự đổi sang cách tính độ xuyên nền. P4 lite/Phone raw đã trở về trên −20 mm sau dựng lại lite từ source có bảo vệ UV.

Đã hỏi chủ dự án chốt signed-Y hay độ xuyên nền (`max(0,-Y)`). Chưa có trả lời. Nếu được chốt theo độ xuyên nền, bốn chênh lệch chỉ 0,653–2,616 mm; hiện **chưa áp dụng** cách đó vào gate.

## TASK 3 / O-C — màu theo approved concept

Target lấy từ các patch vải bên trong crop `routeM/crops/<TAG>/1_front.png`, tọa độ cố định trong concept.mjs, có count/SHA; loại nền/da/cạnh và lọc dE76 ≤20 quanh token gốc. Vùng output dùng mask anatomy/source colour của NQOC. CSV `evidence/colour_32.csv` ghi cả median encoded, concept RGB, palette RGB, dE76/dE2000 và L* ratio.

32/32 vùng đạt **dE76 ≤6**, max **3.114** sau JPEG/resize. Mười region từng fail đều qua. Chỉ P1/trousers, P2/navy, P2/trousers, P3/gown, P4/gown được upper L* ratio 4 thay cho 1,35; lower 0,75 và vùng khác 0,75–1,35 giữ nguyên. Manifest có authorization từng vùng và note đầu vào. P2 navy tiếp tục bị chặn ngoài collar/cuffs/patch; vai/lưng navy=0.

Ngoài mask Lab, phép đổi màu giữ byte trước codec; da/tóc được phục hồi từ mask nguồn, 12/12 receipt có changedProtectedRaw=0. Gutter chỉ lấp UV trống; normal/MR vẫn PNG. Palette hex lưu để đối chiếu, không dùng thay authority O-C: 32 median hiện khác palette >6/channel vì target đã chuyển sang concept được duyệt.

## TASK 4 / 8 — drape, cổ tay và mặt lite

Đã export/post lại cả ba bộ bounded cho P3/P4/P6. Set 3: capsule radius 0,050×height, Hips ≥0,92, UpLeg ≤0,08, Leg=0, ba smoothing pass. So worst normalized violation qua hai tier vẫn chọn set 1 cho cả ba outfit.

Tìm được lỗi gốc ở cổ tay: A-pose có bàn tay thấp hơn Hips nên mask theo height/capsule nhận nhầm vào tà/vạt. Nay Arm/Hand source weight sum >0,25 được bảo vệ, gồm toàn bộ welded group, giữ trọng số nguồn. Measurement cũng loại các đỉnh này khỏi vùng drape. Regression low-hand đã đỏ trước sửa rồi xanh.

| Outfit | Source corners Arm/Hand đối chiếu | Bị đổi ở NQOC | Bị đổi sau vá (tol 10⁻⁴) |
| --- | --- | --- | --- |
| P3 | 9923 | 3874 | 0 |
| P4 | 13540 | 3991 | 0 |
| P6 | 8547 | 2395 | 0 |

`evidence/limb_weights.json` đối chiếu vị trí+UV và trọng số nguồn độc lập. P6 Run 25/75%: số cạnh nghi vấn chịu Arm/Hand >0,5 từ 201/170 full và 128/101 lite xuống **0/0 ở cả hai tier**. Các shard còn lại là garment quanh/dưới hông, không phải các đỉnh cổ tay bị reweight nhầm. Không áp cap displacement cho toàn bộ tà: phần này tiếp tục body-only. Vì mask đo nay loại tay, p99 không được so trực tiếp với population lỗi cũ.

| Tệp | Set giữ / thử | Stretch p99 | Stretch max | Inverted % |
| --- | --- | --- | --- | --- |
| full/nq_cn_female.glb | 1 / 1,2,3 | 1.756 | 13.399 | 0.792 |
| full/nq_cn_male.glb | 1 / 1,2,3 | 2.968 | 57.046 | 1.482 |
| full/nq_le_female.glb | 1 / 1,2,3 | 7.195 | 117.246 | 6.012 |
| lite/nq_cn_female.glb | 1 / 1,2,3 | 1.521 | 13.399 | 1.543 |
| lite/nq_cn_male.glb | 1 / 1,2,3 | 3.707 | 54.481 | 2.007 |
| lite/nq_le_female.glb | 1 / 1,2,3 | 5.520 | 115.187 | 6.889 |

```text
DRAPE_FAIL NQO_P3_nq_cn_m {"tier":"full","sets":3,"selected":1,"p99":2.967677880046321,"max":57.04569487463915,"invertedPct":1.4824120603015076}
DRAPE_FAIL NQO_P3_nq_cn_m {"tier":"lite","sets":3,"selected":1,"p99":3.706624183376461,"max":54.481424098788544,"invertedPct":2.0073956682514527}
DRAPE_FAIL NQO_P4_nq_cn_f {"tier":"full","sets":3,"selected":1,"p99":1.755814908521125,"max":13.398769314391407,"invertedPct":0.7922535211267606}
DRAPE_FAIL NQO_P4_nq_cn_f {"tier":"lite","sets":3,"selected":1,"p99":1.520595948143149,"max":13.398769314391407,"invertedPct":1.5429122468659595}
DRAPE_FAIL NQO_P6_nq_le_f {"tier":"full","sets":3,"selected":1,"p99":7.1953177501382894,"max":117.2457304818238,"invertedPct":6.012051492741715}
DRAPE_FAIL NQO_P6_nq_le_f {"tier":"lite","sets":3,"selected":1,"p99":5.5204123641040646,"max":115.18652433619866,"invertedPct":6.889297922692611}
```

P3/P4 lite giữ tam giác nguồn vùng mũi/má, khóa biên UV và source position/UV pairs. Hai source witness có 1.337/2.092 tam giác; NQOC lite thiếu 1.117/1.558, bản mới thiếu **0/0** (`evidence/face_witness.json`). Lite đạt 14.038/14.853 tris; topology không thêm non-manifold/degenerate và kiểm rigIdentity. Da/hair source giữ nguyên trước encode, thêm skin gutters vào UV trống. Crop P4 1 m cho thấy mũi/má cải thiện rõ; còn đường UV/đa giác ở cổ và tóc trong cận cảnh, không chứng nhận parity toàn mặt. Gown flat/fold và xuyên quanh chân vẫn DRAPE_FAIL.

## TASK 5–7 / A6 — logo, bảng tên và preview

Logo quad tay phải tăng đúng ×1,5 từ 0,070×0,050 m thành 0,105×0,075 m; dùng màu authored unlit của logo sạch để tăng độ tương phản nhìn thấy. Hai tier/P1/P2 dùng image riêng 256² theo contract verifier; P2 thay footprint bake khoảng 89/45 px bằng 256 px, P1 giữ image 256² và tăng cỡ hiển thị. Master 512×369 giữ cleaning fidelity; không tự đổi palette logo. P2 có gap trên cuff ≥5 mm. P1 ngực trắng, không name tag; P2 vai/lưng trắng.

Đã chụp lại 12 contact sheet = 240 pose/view + 14 detail = **254 ảnh**. Một GPU lease/browser ở lượt cuối, renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`, T1/T3, 10:00, FOV/lighting/tone mapping của game, viewport 1280×720; 0 browser/HTTP/WebGL error. Mọi shot/crop được đối chiếu SHA file trong bundle. `preview/index.json` bind tar SHA và camera.

Đã xem đủ 20 khung mỗi outfit/tier trên 12 contact sheet, cùng crop logo, P3/P4 mặt và P6 hem. P1/P2/P5 không thấy lỗ/spike thân mới ở các mẫu; P3/P4/P6 giữ lỗi garment đã nêu. P2 có thêm `P2_T1_name_1m*.png` và `P2_T3_name_1m*.png`; master PNG + font checks Ô/Ề/ink-band đều đạt. Chữ atlas vẫn nhỏ/biến dạng trong crop, không chứng nhận từng dấu bằng mắt. Không chứng nhận FPS/iPhone hay chuyển động liên tục chỉ từ ảnh tĩnh.

## A2–A5 — 12 tệp bàn giao

| Đường canonical | SHA (12) | Bytes | Tris | Height m | Max concept dE76 |
| --- | --- | --- | --- | --- | --- |
| assets/n2/nq_cn_female.glb | 0ed920fd5856 | 14220468 | 29257 | 1.58000 | 2.913 |
| assets/n2/nq_cn_male.glb | 8bb0eda22ef5 | 11358632 | 29900 | 1.70000 | 2.172 |
| assets/n2/nq_hs_female.glb | ba46dd062e63 | 12443352 | 29899 | 1.58000 | 1.787 |
| assets/n2/nq_hs_male.glb | 41ee66e55a31 | 10965468 | 29900 | 1.70007 | 0.914 |
| assets/n2/nq_le_female.glb | a248fa033cc2 | 12396052 | 29900 | 1.60000 | 0.559 |
| assets/n2/nq_le_male.glb | 0b172fa1b320 | 10165284 | 29900 | 1.71000 | 0.813 |
| assets_lite/n2/nq_cn_female.glb | 782c2e055a55 | 5673196 | 14853 | 1.57888 | 3.114 |
| assets_lite/n2/nq_cn_male.glb | f708cdd41509 | 4522156 | 14038 | 1.70000 | 1.215 |
| assets_lite/n2/nq_hs_female.glb | ccb179e78cd8 | 5267236 | 14900 | 1.58220 | 1.787 |
| assets_lite/n2/nq_hs_male.glb | 624976d63d60 | 4769680 | 14900 | 1.70014 | 0.000 |
| assets_lite/n2/nq_le_female.glb | 84218874f46b | 5179592 | 14900 | 1.60176 | 0.559 |
| assets_lite/n2/nq_le_male.glb | 2b59987557cf | 4277732 | 14900 | 1.71006 | 0.813 |

Mỗi tệp có 24 JOINTS canonical, tám clip, ba PBR map 2048/full hoặc 1024/lite; thêm đúng một logo quad ở P1/P2. Tất cả height ±2%, full 25.000–29.900, lite 12.000–14.900 tris, lite <8 MiB. Sáu full texture RGBA8+mip 384.67 MiB; sáu lite 96.67 MiB. Đây là số tính từ ảnh, không phải VRAM toàn cảnh/FPS; NQOE còn phần đo world và body-only.

## A4 / A7 — pack, verify và dry check

Hai pack byte-identical: 101763584 bytes, SHA `0213e176279e`. Manifest sinh từ 12 file; verify exit 0, không cần image encoder/gltfpack. Preview và audit khớp hash bundle cuối. Contract không đổi, tar giữ basename lịch sử `nqoc_assets.tar`; dòng NQOCFU_BUNDLE dưới đây là identity bàn giao. Không dùng tar NQOC cũ `ae76df9bda8a` để phát hành.

Dry check_assets exit 0, **6/6 OK với lite OK**. Tree `b052c42a19cf`, dangling dry commit `044b5d099c14`, parent `0120be106238`, worktree thực tế `ca9592025cf5`. Delta đúng 12 A, ref assets-storage trước/sau không đổi. Private index, dependency symlink và dry/base verification worktree do job tạo đã được gỡ đúng phạm vi. Không commit/update assets-storage.

## A1 / A8 — test và hồi quy

| Gate | Kết quả | Bằng chứng dưới E |
| --- | --- | --- |
| Base-red | 14 pass / 7 assertion fail / 0 skip; sau đó gutter và low-hand cũng đỏ trước sửa | logs/red_base.log, red_skin_gutter.log, red_limb_drape.log |
| Test bắt buộc plain | 25 pass / 0 fail / 0 skip, GLTFPACK_MODULE trên Mac | logs/tests_final_plain.log |
| Test preload | 25 pass / 0 fail / 0 skip | logs/tests_final_preload.log |
| Export/post | 6 outfit full/lite, ba drape set; Blender ≤2 song song | evidence/export*.json, logs/exports_final_set*.log, post_final.log |
| A3 audit | exit 1: đúng 4 signed-Y Walk; 6 DRAPE_FAIL cho body-only | logs/audit_final.log, gates.json |
| Pack / verify / dry | 0 / 0 / 0, hai tar giống byte, 6 OK | logs/pack_twice_final.log, verify_final.log, dry_final.log |
| A6 | 0 error; một lease Metal của lượt cuối | logs/preview_final.log, preview/index.json |
| Regressions NPC4/clipbank/export | 34 pass / 0 fail / 0 skip | logs/regression_final.log |
| Selector | hai lượt selected, full=no; lỗi lặp base/env | logs/test_select_run.log, test_select_additional.log |
| Scope / whitespace | chỉ WRITE_SET; git diff --check 0; Incidental: không có | evidence/scope.json |

TEST_SELECT pass=966 fail=17 files=80 ms=1002216 skip=16

TEST_SELECT pass=815 fail=13 files=53 ms=501675 skip=11

Đã chạy đúng primer `--base ca9592025cf532b6c1e228c4626a0852fd8f1e44 --run --no-cache`, mọi lệnh test_select có timeout 5.400 s. Lượt đầu 80 tệp + 1 DARWIN quarantine. Closure cuối 82 tệp; bổ sung NX48 qua selector chọn 53 tệp + cùng quarantine, union phủ **82/82**, không chạy full suite. Lượt bổ sung đã chờ slot Mac, không coi thời gian chờ là NO-GO. TEST_SELECT_DARWIN_SKIP watchdog là base/env. Existing browser tests được chạy headless như selector chọn.

Sau sửa an toàn cổ tay cuối, closure vẫn 82, không có test mới được chọn; đã chạy lại test riêng 25/0/0 cả plain/preload, ba regression 34/0/0, toàn bộ export/post ba set, 96 raw/runtime clip audit, pack/verify/dry và preview. `evidence/selector_coverage.json` ghi rõ thứ tự này.

Đối chứng detached base ghim tái hiện đủ 17/17 lỗi lượt đầu và 13/13 lỗi bổ sung, không có failure mới chưa quy được (`evidence/base_env_comparison.json`):

| Tệp/nhóm | Số lỗi lượt đầu | Base/env |
| --- | --- | --- |
| e10_hermetic_census | 1 | default box path của NQOC cũ chưa được census chấp nhận |
| e3b_buildings | 1 | thiếu audit/herokit_keep_v1.json |
| gfx_patch_audit | 2 | shader anchor water g0/provenance đã lỗi trên base |
| nx86_mackit_negative_fixture | 4 | prctl không có trên Darwin |
| v2/i1e_activation | 1 | /proc không có |
| v2/nx07_migration_scope | 2 | supervisor Linux |
| v2/nx75_migration_fixture_lifetime | 4 | supervisor/startup lifetime Linux |
| pages/build_pages | 1 | source-context refusal sẵn trên base |
| pages/deploy_pages | 1 | build fixture bị cùng refusal; không có deployment thật |

I1e để lại hai fixture ở lượt selected đầu và hai ở đối chứng base. Chỉ signal các PID của invocation này sau khi kiểm chuỗi cha hiện tại và cwd trong worktree/E; chứng cứ `evidence/owned_fixture_cleanup.json`, `base_owned_fixture_cleanup.json`. Không kill theo tên/cổng/SHA, không signal job khác. Lượt bổ sung không có leak. Các lỗi base/env không dùng làm lý do NO-GO cho deliverable.

## Vướng gì / tính gì / cần quyết gì

- **Vướng gì:** chỉ còn bốn signed-Y Walk P3/P5 trong bảng O-M. Nâng root bị điều kiện float >2 cm chặn; source control cùng action lại có min-Y dương. Tà/vạt vẫn không đạt, chuyển body-only theo chỉ đạo đã có.
- **Tính gì:** bàn giao code đã commit, tar xác định byte, toàn bộ số absolute/runtime/N1 và ảnh Metal; giữ strict signed-Y, không tự hạ gate hoặc host-publish bundle NO-GO. Lỗi tay thấp và UV mũi/má đã có bằng chứng trước/sau.
- **Cần quyết gì:** chủ dự án chốt “không tệ hơn về feet” là phép trừ signed-Y hiện tại hay độ xuyên nền, nơi Y dương bằng 0 lỗi. Câu hỏi đã gửi, chưa có trả lời; chỉ đổi authority khi được chốt. NQOE/F dùng body-only cho P3/P4/P6, không cần quyết thêm cho drape trong job này.

NQOCFU_BUNDLE sha256=0213e176279e8496dfc111c103749e6af429d13632baf0a81f17355c34171b2d files=12 parent=0120be106238e95d8db230ce960061a1defa15ec
STATUS: NO-GO: 4 gate Walk signed-Y còn vượt N1 >1 cm; lift bị chặn bởi float >2 cm.
