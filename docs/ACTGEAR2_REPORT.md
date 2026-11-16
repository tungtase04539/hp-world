# ACTGEAR2 — cần câu, diều và lớp chỉ đường

Base cố định: `811ae2d423b0199280664dc7951da234d2abab72`. Nhánh làm việc: `mac/ACTGEAR2`. Máy native arm64 macOS; không push, deploy, cài gói, tải mạng hay gọi child agent. Phần ACTGEAR2 chạy độc lập với ACTGEAR1; API dùng chung giữ đúng C1–C10.

## Kết quả triển khai

- `setDestination({x,z,label,id,kind,guide:true})` bật chip DOM tối đa 2 Hz, khoảng cách/ETA theo phương tiện, vạch chấm Canvas2D, beacon một mesh và mũi tên mép màn hình có nhãn khoảng cách DOM. Huỷ, mở Maps, các trạng thái ẩn và arrival <12 m hoạt động. `map:destination`/`map:arrive` mang `{id,kind}`; identity được giữ trước khi clear. Đích không có `guide:true` giữ cách hiển thị cũ.
- Ngoài LIMIT=1588, chỉ nhận guide destination trong `CITYX_BOUNDS` khi `world.cityx` bật; route=null, khoảng cách thẳng, không thử đồ thị lại mỗi hai giây. Đây là API dùng lại cho mọi caller, không chỉ gearshop. `main.js` chỉ thêm `scene` vào dòng gọi `initMinimap` hiện có.
- Bốn finish cần mới dùng painter 64×256 và fittings gộp vertex colour thành tối đa một mesh phụ. `setRod` an toàn trước/sau start, cache lười, id lạ/vắng trở về tre mộc. Fittings biến dạng cùng hàm u² với thân cần; không phải phụ kiện cứng bỏ qua độ cong. T0 chỉ texture. Các map mới không mipmap để tránh đốm khảm bị kéo thành vệt trên thân rất mảnh; map tre gốc giữ nguyên.
- Remote rods giữ một InstancedMesh, atlas năm dải theo thứ tự C1, `rodLook` đọc `row.rod_id`, shader key ổn định theo độ phân giải. Không fittings từ xa; API/return shape cũ giữ nguyên.
- Sáu `KITE_DESIGNS` mới dùng outline D2 và painter thủ tục import động, không bitmap mới. dk07 có HAI đuôi ngắn, thêm đúng 34 vertices, dùng cùng physics. dk06 nâng nhẹ chóp lá. Sáu mẫu mới dùng tint `remote`; ba mẫu gốc tiếp tục màu GEAR. T0 giữ LOD quad/cutout có sẵn, T1+ triangulate outline.
- GEAR, ASSETS_SHA, asset files, ba skin/buffer diều gốc, hình học/texture cần mặc định, bambooTexture/floatTexture/floatGeometry, provenance dòng 4 và biểu thức URL PNG đều giữ nguyên. `kite_sim`, `kite_session`, server, catalog, wallet và shop không đổi.

## Sổ diều là brief bắt buộc

| Id | Cụm VI trong Sổ được thực hiện | Silhouette tham chiếu / tint từ xa |
|---|---|---|
| dk04 | “Những dải xanh nhạt uốn qua mặt giấy như dòng nước”; “hai góc cánh cong” | `kite-nep-song`; nền #1b7a80, dải xanh nhạt; remote #1b7a80 |
| dk05 | “Mặt diều đỏ đất, điểm vài cánh hoa nhỏ vẽ tay”; “Đuôi vải mảnh” | `kite-canh-hoa`; #cf2b1b, cánh hoa nhỏ và đuôi hẹp; remote #cf2b1b |
| dk06 | “chiếc lá rộng, đường gân vẽ bằng nét nâu”; “phần chóp khẽ chao” | `kite-la-bang`; #2f7d5b, gân nâu, chóp nhấc; remote #2f7d5b |
| dk07 | “dài theo chiều ngang, mặt giấy màu kem có nét xanh nhạt”; “Đôi đuôi ngắn” | `kite-may-ngang`; #F4E9CF, nét #a6d8e8, hai đuôi; remote #F4E9CF |
| dk08 | “Những nếp gấp vẽ trên mặt diều gợi một chiếc thuyền giấy”; “Khung viền chắc và dải đuôi xanh” | `kite-thuyen-giay`; khung kim cương của symbol giao sẵn, thuyền/nếp gấp bên trong, đuôi #3986ba; remote #e8dfca |
| giay | C3: giấy kem #F4E9CF, hai nan tre bắt chéo, đuôi đỏ dài #C8321E | Kim cương tự dựng; remote #F4E9CF |

Sai khác tài liệu: symbol D2 dk05 có viền đa giác cánh hoa, dk08 có viền kim cương chứa hình thuyền, không phải outer outline hình thân thuyền như một câu prose trong D3. Bản thực hiện theo outer silhouette thực tế của D2 và giữ màu/nếp gấp/đuôi trong Sổ. Comments ghi rõ symbol nguồn. Không dùng hình tham chiếu làm texture.

## Kiểm thử và gate

| Gate | Kết quả / bằng chứng dưới E |
|---|---|
| 18 test ACTGEAR2 mới | Pass plain và preload; ba primary assertions FAIL trên BASE ở cả hai cách chạy (`fails-on-base-plain.log`, `fails-on-base-preload.log`) |
| Gate cuối trên code cuối: ACTGEAR2 + rod visual/remote/budget + NX171 | **43/43 pass**, plain và preload (`final-owned-plain.log`, `final-owned-preload.log`) |
| Focused regression theo glob yêu cầu | Preload: 494 pass, 0 fail, 4 skip (`regression-preload-final.log`). Plain mở rộng: 559 pass, 2 lỗi base/env, 4 skip (`regression-plain-final.log`) |
| J11/nx22 và HUD/layout bổ sung | Preload mở rộng 562 pass, 0 fail, 4 skip; kiểm lại CSS cuối 120 pass. Không sửa các test ngoài C10 |
| Pages: build_pages, REL2, RGCLEAN3b/3d | 65 pass, 1 lỗi asset byte-count giống BASE (`pages-regression.log`, `base-pages-build.log`) |
| Source TEXT gate | Tất cả JS đổi/thêm có `checkContent(f,releaseText(f,s).check,rules,s).errors=[]`; bốn module mới có i18n findings=[] (`source-gates.json`, `gates-certified-final.log`) |
| planBuild default / phocang | Cả hai errors=[], mỗi plan 4463 entries (`plan-build.json`) |
| i18n content / JS --ci | Exit 0. Content 167 findings có sẵn; JS 9036, bằng BASE 9036; không phát sinh finding mới (`i18n-content.log`, `i18n-js-final.log`, `base-i18n-js.log`) |
| ci_brand_grep / check_assets | Exit 0; không asset change hay repin (`brand.log`, `assets.log`) |
| diag / waterbfs | Exit 0; diag T3/Metal, tất cả thực thể OK, 0 lỗi JS; các bến waterbfs tới được (`diag.log`, `waterbfs.log`) |
| HUD trên ảnh thật | 14 cặp bounding box không giao nhau, đủ 1600×900 / 1280×720 / 390×844 (`route-bbox-check.json`). Các quickbar/ridebar đang ẩn bởi lean HUD được ghi là ẩn, không dùng box giả |
| Scope / whitespace | `git diff --check` pass; chỉ WRITE_SET và các pin C10 nêu dưới đây |

### Regression selector

Lệnh đã chạy với timeout **5400 giây**:

```sh
node --import /Users/macstudio/hp-world-work/jobs-out/ACTGEAR2/force_test_exit.mjs /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 811ae2d423b0199280664dc7951da234d2abab72 --run
```

Wrapper ngoài repo chỉ thêm `--test-force-exit` vào các lệnh con `node --test`; không sửa selector/test runner trong repo. Lượt đầu bị giữ handle tại fixture Linux I1e: chỉ dừng cây tiến trình do chính phiên này tạo sau khi kiểm ancestry/cwd (`selector-owned-stop.json`); lượt cuối dùng force-exit. Đã chờ slot 216719 ms. Các test browser mà selector chọn vẫn chạy headless theo yêu cầu. Các test SwiftShader cũ chỉ là functional gates, không dùng để đưa ra claim GPU/perf.

```text
TEST_SELECT_INFO base=811ae2d423b0199280664dc7951da234d2abab72 changed=19 selected=818/1921 full=no graph_ms=757 parsed=5460 reparsed=6
TEST_SELECT pass=9215 fail=48 files=817 ms=4573183 skip=24
```

Selector exit 1 vì **28 fail + 20 cancelled = 48** thuộc **16 file**, tất cả đã tái hiện trên BASE như bảng dưới; **0 lỗi mới ACTGEAR2**. `selector-classification.json` ánh xạ đủ 16/16 đường dẫn `TEST_SELECT_FAILED` tới log BASE. 818 file được chọn, 817 file chạy sau quarantine watchdog trên Darwin. Không chạy full suite. Selector không chọn FULL; không có trường hợp SELECTOR_FULL_SKIPPED.

Sau khi nhóm root của selector đã chạy, kiểm ảnh phát hiện nhãn mép dưới có thể chạm vùng điều khiển. Bản cuối chừa đủ toàn bộ mũi tên 17px và nhãn DOM 30px khỏi dải trên120/dưới140px. Đã chạy lại gate ACTGEAR2+map/HUD trên code cuối: preload **76/76**, plain **75 pass/1 lỗi loader giống BASE** (`edge-final-preload.log`, `edge-final-plain.log`); gate 43/43 cả hai mode cũng đã chạy lại. Ảnh mép được chụp lại qua gpulock/Metal; box nhãn y691–721 tại900px, không chạm controls. Source TEXT và planBuild cuối đều errors=[].

Kiểm lại selection sau khi thêm chính báo cáo này (`--json`, timeout 5400s): `TEST_SELECT_INFO base=811ae2d423b0199280664dc7951da234d2abab72 changed=20 selected=818/1921 full=no graph_ms=698 parsed=5460 reparsed=2`. Danh sách vẫn 818; dữ liệu đầy đủ ở `test-select-plan-final.json`.

### Lỗi base/env đã đối chiếu

Tất cả dòng sau tái hiện trên snapshot BASE cùng máy, không sửa assertion ngoài C10:

| Test | Lỗi giống BASE / bằng chứng |
|---|---|
| `coach_world`, `lean_hud_pc_tablet:113` khi plain | Loader không resolve package `three`; preload xanh (`base-plain-env.log`) |
| `pages/build_pages:175` | `D_portrait_man_ga.webp` checkout 10650 bytes thay vì pin 42648 (`base-pages-build.log`) |
| `gfx_xb2c_health_world_t1`, `_t3` | Functional browser world-cache fail vì local `assets/horizon/land.png` 404 (`base-world-health.log`) |
| `gfx_xb5bsl_slices:105` | Dispatch tape hash có sẵn c665cb47… khác fixture 8344fb6b…; 206449 bytes (`base-selected-node.log`) |
| `nx86_mackit_negative_fixture` (4 assertions) | Linux `prctl`/subreaper không có trên macOS (`base-selected-node.log`) |
| `v2/g5b_integration:162` | Geometry fixture cũ khác BASE hiện tại (`base-g5b-preload.log`) |
| `v2/i1e_activation:153` | ENOENT scandir `/proc`; fixture giữ handles, chạy với force-exit (`base-i1e-force.log`) |
| `v2/nx07_migration_scope` (2 assertions) | Supervisor chủ động từ chối darwin, cần Linux `/proc` và prctl (`base-nx07-nx147.log`) |
| `v2/nx147_street_help_policy` (16 cancelled) | Promise pending / event loop đã kết thúc, giống BASE (`base-nx07-nx147.log`) |
| `v2/nx75_migration_fixture_lifetime` (4 assertions) | Startup hold thất bại / supervisor chỉ hỗ trợ Linux (`base-nx75-nx76.log`) |
| `v2/nx76_phone_fixture_ownership` (8 assertions) | Fixture owner `/opt/box/game-shot.mjs` không tồn tại trên Mac (`base-nx75-nx76.log`) |
| `pages/rgclean3g_slice` (2 cancelled) | Promise pending / event loop đã kết thúc, giống BASE (`base-rgclean3g.log`) |
| `nq/nqname_identity:151,176` (2 cancelled) | Promise pending / event loop đã kết thúc, giống BASE: 5 pass, 2 cancelled (`base-nqname.log`); static OFF graph chạy riêng đạt 1/1 trên bản sửa (`nqname-off-final.log`) |
| `server/test/i1a_economy:50` | ENOENT mkdtemp `/work/i1a-restart-*`, đường dẫn fixture Linux không có trên Mac; server không đổi (`base-i1a-economy.log`) |
| `server/test/i1e_internal:24` | ENOENT đọc `/proc/self/task/<pid>/children`, giống BASE; server không đổi (`base-i1e-internal.log`) |
| `server/test/nx140_gateway_seq_fuzz:18,44` | Negative-control minimizedReplay.verified=false giống BASE; ca seeded fuzz chạm `child-rss-ceiling` tại `resource-baseline`, tái hiện y hệt khi chạy riêng trên BASE với native arm64 (`base-nx140.log`, `base-nx140-seeded.log`, `nx140-seeded-final.log`). Server/helper không đổi |
| `fix2fu_watchdog` | `TEST_SELECT_DARWIN_SKIP`; selector ghi rõ base/env, laptop CI chạy lại Linux |

## Số đo render trước → sau

Nguồn: `metrics-T0.json`, `metrics-T3.json`. Mọi số dùng **__hp.tier 0 hoặc 3**, **__hp.gpu = ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)**; Chrome giữ lease `tools/qa/gpulock.mjs`. Đo draw/triangles của prop bằng direct render pass, không shadow pass; guidance off/on trong cùng scene/camera. Không dùng counter của final postprocessing pass và không suy ra FPS trên shared host. “Trước” của rod là default BASE có geometry/painter được pin byte-identical; atlas không đổi geometry. Texture bytes là RGBA8 level 0, không tính mipmaps.

| Hạng mục | TIER | Draw calls trước → sau | Triangles trước → sau | Texture bytes trước → sau |
|---|---:|---|---|---|
| Local mặc định | 0 | 1 → 1 | 96 → 96 | 65536 → 65536 |
| Local sơn / mun / sợi / khảm | 0 | 1 → 1 cho cả bốn | 96 → 96 | 65536 → 65536 mỗi look |
| Local mặc định | 3 | 1 → 1 | 192 → 192 | 65536 → 65536 |
| Local sơn đỏ | 3 | 1 → 2 | 192 → 264 | 65536 → 65536 |
| Local mun | 3 | 1 → 2 | 192 → 480 | 65536 → 65536 |
| Local sợi có máy | 3 | 1 → 2 | 192 → 732 | 65536 → 65536 |
| Local khảm | 3 | 1 → 2 | 192 → 480 | 65536 → 65536 |
| Remote cần, một instance đang vẽ | 0 | 1 → 1 | 96 → 96 | 65536 → 81920 (160×128 atlas) |
| Remote cần, một instance đang vẽ | 3 | 1 → 1 | 192 → 192 | 65536 → 327680 (320×256 atlas) |
| Guidance off → on, beacon trong khung | 0 | 267 → 268 | 901911 → 901927 | 0 → 256 (alpha map beacon) |
| Guidance off → on, beacon trong khung | 3 | 254 → 255 | 1763957 → 1763989 | 0 → 256 (alpha map beacon) |

Texture trong bảng là map của look đang dùng. Tổng cache local resident: BASE 65536 → 131072 bytes level 0 khi mở look mua đầu tiên → tối đa năm maps 327680 bytes; xây lười, dispose một lần. Các map mới không mipmaps; default vẫn mipmaps BASE. Phao/dây remote không đổi, ngoài phép đếm riêng cần trong bảng. T0≤400 / T1≤900 / T2–3≤2000 triangles và ≤2 calls được kiểm trên cả bốn tier. Dot/edge Canvas2D thêm **0 WebGL draw calls**. Beacon ẩn thêm 0 calls, hiện thêm đúng một call / 16 hoặc 32 triangles; material forceSinglePass, additive, depthWrite=false. Geometry/material/texture và InstancedMesh đều dispose idempotent; @frame mới không `new`, map/slice/clone.

Thời gian tạo tuyến trên shared host (cold / warm / warm): T0 **23,5 / 1,0 / 1,6 ms**, T3 **23,8 / 1,0 / 0,8 ms**. TIER/GPU như trên; đây là quan sát, không phải cam kết latency trên mọi máy.

## Test oracles updated

Chỉ các test được C10 dành cho ACTGEAR2. Lý do cho từng dòng: **owner 16/11 + ACTGEAR2**, D3/C6/C10 yêu cầu thay star recolour bằng outline/painter/tail/tint riêng. Không đổi tên test, không sửa các block ACTGEAR1 hay pin “three original kites…”.

| File:line sau sửa | Trước → sau |
|---|---|
| `tests/v2/nx171_kites.test.mjs:161` | `[item.color, cream]` → palette `KITE_DESIGNS[item.id].colors` |
| `tests/v2/nx171_kites.test.mjs:163` | 34 tail vertices → 68 cho dk07 hai đuôi, các mẫu khác vẫn 34 |
| `tests/v2/nx171_kites.test.mjs:166` | Tail đổi màu seller/cream theo nửa đuôi → màu đuôi riêng đã thiết kế |
| `tests/v2/nx171_kites.test.mjs:231` | So mọi dk04–08 với star → so geometry riêng của từng design; test ACTGEAR2 bổ sung outline/simple polygon/area và op hashes độc lập |
| `tests/v2/nx171_kites.test.mjs:236` | Sail tint = seller colour → sail tint = palette design |
| `tests/v2/nx171_kites.test.mjs:259` | Closure ports không có KITE_DESIGNS → thêm KITE_DESIGNS để thử nhánh remote tint thật |
| `tests/v2/nx171_kites.test.mjs:264` | Toàn bộ remote dùng catalog tint → mẫu mới dùng remote, ba gốc và unknown giữ như cũ |
| `tests/pages/rel2_release_blockers.test.mjs:175` | Chỉ sao procedural không cần PNG → designs có `paint` cũng không cần PNG; tất cả designs PNG khác kiểm y nguyên |

Không có incidental edit ngoài WRITE_SET. Không sửa tools để làm gate pass.

## Chuỗi mới

| Vai trò | VI | EN |
|---|---|---|
| Chip không có route | Đi theo mũi tên | Follow the arrow |
| Chip thuyền không có route đất | Lên bờ rồi đi tiếp | Go ashore, then continue |
| Aria nút huỷ | Huỷ chỉ đường | Cancel directions |
| Aria mở app, nối với label đã kiểm duyệt | Mở bản đồ: {label} | Open map: {label} |
| Label dự phòng | Điểm đến | Destination |
| Đơn vị ETA | phút | min |
| Dòng khoảng cách/ETA | {d} · {n} phút | {d} · {n} min |
| Dòng khoảng cách/không route | {d} · Đi theo mũi tên | {d} · Follow the arrow |
| Đơn vị/điều khiển không ngôn ngữ | m, km, dấu ·, nút ✕, dấu … | Như VI |

NFC, chip VI24/EN30 và notice VI30/EN37 có assertion riêng; không đổi `act_compact_copy.json`. Label player/runtime qua `userText(checkBoardText(raw,{freeSay,schoolNames}))`, `setUiText`; text đường là DOM. Không vẽ bất kỳ chữ nào trong painter, texture, dotted line hay edge arrow. Next-turn/arrival dùng copy có sẵn.

## Gói duyệt và sai khác khi chụp

Đúng một gói: **E/owner/**, gồm 35 JPEG q85, `capture.json` và `tom_tat.txt` tám dòng. `tong_hop.jpg` rộng **3840 px**. T3/T0 chụp 1600×900; điện thoại là game thật 390×844 CSS, DPR2, TIER1. Mỗi camera, player state, giờ, tier/GPU, staging và SHA256 ảnh nằm trong capture.json. Đã mở tất cả ảnh cuối bằng view_image; đánh giá theo từng ảnh ở **E/visual-self-check.json**. Metadata lượt chụp gốc ở E/capture-history/.

- ACTGEAR1 chưa merge nên các cần gọi `setRod` trực tiếp; save solo được seed đúng rod/bait và dk04–08 owned. Diều giấy bay qua `createKiteWorld` trực tiếp; ảnh cầm dùng `createKiteMesh`, spool, pose và palm thật (tâm diều cao hơn palm 0,48 m). Ảnh sáu diều là sáu mesh ở flight pose trong scene thật, không giả sáu session.
- **D10 đã bỏ**: không thêm dk09/Sổ/model/feat. Guard bỏ `featObserver.begin` cho `life2_kite_giay` thuộc `kite_install` của ACTGEAR1; ACTGEAR2 không sửa file denied đó. Đường chụp giấy trực tiếp không khởi tạo observer. Một job sau mới bổ sung Sổ.
- Hai điểm câu Tam Bạc thật cách nhau khoảng162 m; ảnh panorama cũ không thấy rõ cần. `can_nguoi_khac_T3.jpg` là ảnh ghép hai góc chụp thật, ghi rõ ngay caption, hai rows vẫn cùng active trong một remote renderer. Hai nguồn gốc cũng nằm trong gói, không scale hình học cần.
- Cần giữ đúng đường kính BASE, nên khảm/reel rất nhỏ ở góc thường. Có bốn ảnh cận thật để duyệt chi tiết. Không phóng lớn thân hay phụ kiện để làm ảnh đẹp giả.
- Camera giữa tuyến/gần đích nâng lên qua mái hiên; camera mép quay ngược đích và nâng qua tán cây; vị trí player vẫn ở fraction 0 / 0,5 / còn≈15m của tuyến thật. Arrival dùng thông báo thật trong Home của điện thoại, nên ảnh mở Home để đọc được. Subtitle giao thông “Suýt nữa!” và notice địa danh BASE có thể còn trong khung, không chồng chip.
- Thiếu một số asset trong checkout Mac: server chụp/diag đọc đúng blob từ **ASSETS_SHA đã ghim, có sẵn trong local Git**, không tải mạng, không sửa asset. Các lỗi asset của selector trên server test gốc vẫn được giữ và đối chiếu BASE.
- Stalls mới, purchase card, catalog và giao dịch thuộc ACTGEAR1; không tạo cityx stall. Sạp mới chỉ hiện sau duyệt bên ACTGEAR1. NAVROUTE không phải job riêng; lớp dẫn đường ở ACTGEAR2. Quyết định R23 đã áp dụng đúng vị trí lời gọi initMinimap nhiều dòng.

KNOWLEDGE chỉ thêm mục sau FIRST P-APPS1 section theo C9; phần ngoài section được giữ byte-identical. Không có feature ACTGEAR2 còn dang dở. Gates của deliverable đạt; lỗi selector kế thừa đã đối chiếu BASE, không đổi oracle ngoài phạm vi.

STATUS: GO
