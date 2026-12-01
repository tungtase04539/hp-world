# NQTAGPLAINB — một vạch bảng tên navy nhỏ trên áo nữ P2

Ngày 15/11/2026; Mac arm64, nhánh riêng `mac/NQTAGPLAINB`. Base mã cố định `f149054c69d00037de9f374526259c9c7db48eb6`; nguồn tài sản đã phát hành `9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e`. **E** = `/Users/macstudio/hp-world-work/jobs-out/NQTAGPLAINB`.

Đã tạo hai GLB ứng viên texture-only: xóa toàn bộ patch chữ lớn, khôi phục vải trắng và đặt **một vạch ngang navy nhỏ ở ngực trái người mặc**. T3 chính diện 1 m đo **8,475 × 2,203 cm**, aspect 3,846; chỉ một blob navy; chênh luminance tuyến tính vùng cũ/vành vải **1,186%**. Gói local và ảnh duyệt đã hoàn chỉnh; chưa publish, push, deploy hay repin.

## Nguồn và prerequisite

Đã đọc CLAUDE.md, các phần KNOWLEDGE.md về NQ, tọa độ, asset storage và renderer, primer trong MAC_ATTACH, UNIFORM_FEMALE_REF.md và NQOCQ2F_REPORT.md. Áp dụng quyết định owner 15/11: miếng ngực phải là một vạch mỏng như concept duyệt 14/11, thay quyết định giữ patch lớn ở vòng NQTAGPLAIN. Không sinh ảnh mới.

Nhánh local `fix/NQTAGPLAIN` đang cũ và merge trả already-up-to-date. Đã xác minh commit công cụ vòng trước thực tế là `bbc1cbc03` trên `mac/NQTAGPLAIN`, rồi merge vào nhánh riêng bằng commit `dfebc4974` trước khi sửa. Prerequisite đưa vào bảy file; vòng B chỉ bổ sung return anatomy/posed trong nqtagplain.mjs và thêm các file mới thuộc WRITE_SET, cộng hai dòng registry incidental bên dưới. Không diff theo noibo local.

## 1. Đo concept trước khi sơn

`E/concept_measure.json` được ghi lúc **2026-11-15T11:20:48.818Z**, trước khi build texture. Nguồn 1500×500: `P2_concept_approved_1411.jpg`, SHA256 `73a404b295afc56e4eea20561a55a42ae6711501a445c7e4d0cf1031ba6be1ca`; crop kiểm mốc `E/concept_measure_crop.png`. Đo trên ảnh gốc, không đo ảnh sheet đã resize.

- Đỉnh đầu y=44, đế chân y=455: 411 px = 158 cm → 0,384428 cm/px.
- Hai mốc vai trước (215,120)–(290,120): 75 px = 28,832 cm. Dùng mốc khớp/đường may vai, không dùng bề ngang cổ tay áo.
- Bar core bbox [262,140)–[280,145): **18×5 px**, tâm (271;142,5), sternum x=252, đầu ve trái (276,131). Tỉ lệ rộng/vai=0,240; cao/vai=0,066667; lệch tâm/vai=0,253333; khoảng dưới ve/vai=0,120.
- Suy ra core **6,920×1,922 cm**, aspect 3,6, tâm trái **7,304 cm**, mép trên dưới ve **3,460 cm**. Ước lượng owner 8–9 cm là ước lượng; các số trên là phép đo lại thực tế. JPEG nhỏ có sai số mép ±0,5 px; khoảng rộng 6,535–7,304 cm.
- Target ghi trước sơn: **7,20×1,95 cm**, tâm trái 7,30 cm, dưới ve 3,50 cm, nằm trong sai số ảnh và dải A1. Khi đo ảnh native 1 m, nâng bar thêm **3 mm** để khoảng dưới ve còn 3,742 cm; target chiếu cuối `belowLapelM=.032`. Không sửa phép đo concept để khớp ảnh sau.

Tọa độ trái là trái người mặc, tức bên phải ảnh chính diện. Frame duy nhất lấy từ full Idle@0,5 rồi dùng nguyên cho lite.

## 2. Xóa patch và sơn vạch trên vải

`nqtagbar.mjs` dùng lại `locatePatch` vòng trước để khôi phục footprint thực của nguồn, CPU skinning `poseDecalAnatomy` ở Idle@0,5, `chestBand` và `projectDecal`. Không đoán UV bằng hình chữ nhật trong atlas.

Xóa core cũ, mọi texel navy/fringe thuộc patch trong vùng lân cận và halo 2 texel; full **9.578** texel vải, lite **2.604**, gồm thêm **1.513/541** texel ngoài core cũ. Mỗi texel phục hồi từ 12 mẫu blouse trắng gần nhất trong không gian 3D đã pose, tiếp tục shading bằng 160 lượt harmonic trên vải được mask. Full có residual cân sáng tối đa **6 mức sRGB**, trung bình **4,956** mức, feather smoothstep về 0 trong 8 mm giáp vải thật; hiệu chỉnh bằng ảnh daylight/luminance tuyến tính. Lite đã khớp và residual bằng 0. Alpha nguyên vẹn. Gutter 8 px thuộc chart gần nhất; không ghi sang chart không liên quan.

Vạch dùng RGB median thực của collar-band texel **[70,72,98]** ở cả hai tier, không dùng navy patch cũ. Chiếu hình chữ nhật theo trục X/Y ở front Idle, AA **1,5 texel**, không có chữ. Lookup normal của phép chiếu chỉ trong ngực được đặt hướng trước để tránh cosine rejection làm một vệt trắng cắt bar ở nếp vải; đây là dữ liệu lookup tạm thời. Geometry, normals, material và mọi payload thật không thay đổi.

`E/build/pixels/T3` và `T1` lưu albedo trước/sau/clean, mask core/support/coverage/old/ghost/blouse/collar/patch/diff, cùng audit. **Không còn texel navy trong old repair mask ngoài support bar; 0 pixel đổi ngoài mask; 0 alpha đổi.** Tổng pixel đổi gồm padding: full 14.815, lite 3.934; core vạch 1.466/351 texel.

## A1 — đo ảnh game native và kiểm ghost

Bằng chứng chính thức là **`E/final-native`**, không dùng các thư mục chụp thử trước đó để chấp nhận. Ảnh PNG native 1280×720, DPR1, Idle@0,5, daylight 10:00, trời trong, camera FOV60 tại 1/2 m, góc 0/45°. `index.html` / `js/main.js`, actor thật của `__hp.player`, scene và canvas `scene`, composer sản phẩm T3 và material T1 thật. Candidate GLB được kiểm hash trong browser, chỉ trao đổi albedo giữa hai draw; texture source trước/sau tách riêng. Runtime nguồn cũng được xác nhận đúng hash GLB shipped.

GPU thật **ANGLE Metal Renderer: Apple M5 Ultra**, qua `mac-kit/mac_gpulock.mjs`. Không dùng SwiftShader/D3D11 cho claim này. Tổng **16 PNG**, tám cặp trước/sau; 0 page/server/asset error và không fallback. Native camera/pose, anchors, applied actor translation và hash ảnh có trong `E/final-native/index.json`.

Đo ở ảnh chính diện 1 m: navy pixel có giới hạn sáng + tỉ lệ B/R, B/G; đếm mọi connected component 8 hướng trong vùng ngực nguồn mở rộng, loại collar/ve bằng stencil độc lập, không closing hoặc lọc blob nhỏ. Độ dài quy đổi bằng khoảng hai vai world **28,728010 cm** / khoảng vai ảnh **169,496158 px** = **0,169491 cm/px**; không đo JPEG sheet.

| Tier | Rộng × cao (cm) | Aspect | Tâm trái sternum (cm) | Trên bar dưới ve (cm) | Navy pixel / blob | Mép stencil trên/dưới |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| T3 | 8.475 × 2.203 | 3.846 | 8.470 | 3.742 | 600 / 1 | 1/1 px |
| T1 | 8.644 × 2.712 | 3.188 | 8.509 | 3.408 | 641 / 1 | 1/2 px |

Tất cả trong dải A1 (7–10; 1,5–2,8; 3–5,5; 4–9; 0,5–4). Mép chiếu 50%-coverage có sai lệch tối đa 1 px ở full, 2 px ở lite. Màu shaded quanh nếp vải có biến thiên mép đến 3 px, được giữ trong audit; không sửa normals để che điều này.

Full/lite dùng cùng frame và cùng world Hips [15;2,9;80]. Chỉ bù phép tịnh tiến toàn actor do production sole alignment khác nhau, ghi trong từng shot; không di chuyển mesh tương đối rig. Tâm bar world chênh **0.025511 mm**, dưới ngưỡng 2 mm. Pixel bao màu khác nhau do sampling/normal/lite đã phát hành; vị trí world khớp.

Ghost mask lấy từ patch nguồn, loại support vạch mới. Vành so sánh lấy dilation mask nguồn giao với blouse mask độc lập; không chọn pixel theo độ sáng ứng viên. Chuẩn chính là vành 12 px (khoảng 2 cm), đồng thời giữ độ nhạy 8/16 px. Luminance đúng tuyến tính dùng inverse sRGB rồi Y=0,2126R+0,7152G+0,0722B; kiểm thêm luma trên sRGB encoded. **Cả hai cách đo đều ≤3% ở cả ba vành.**

| Tier | Vành | Pixel vùng cũ/vành | Mean Y cũ/vành (linear) | Chênh linear | Chênh encoded sRGB |
| --- | ---: | ---: | ---: | ---: | ---: |
| T3 | 8 px | 4015/1963 | 0.437383/0.435220 | 0.497% | 0.185% |
| T3 | 12 px (chính) | 4015/2981 | 0.437383/0.432258 | 1.186% | 0.516% |
| T3 | 16 px | 4015/4102 | 0.437383/0.429040 | 1.945% | 0.901% |
| T1 | 8 px | 4322/1999 | 0.266350/0.266221 | 0.048% | 0.017% |
| T1 | 12 px (chính) | 4322/3040 | 0.266350/0.264762 | 0.600% | 0.263% |
| T1 | 16 px | 4322/4146 | 0.266350/0.263009 | 1.270% | 0.541% |

Đã xem crop **2× nearest-neighbour** `E/final-native/audit/T3_candidate_old_patch_2x.png` và bản T1: không thấy đường viền chữ nhật của patch cũ; các nếp/diện vải từ geometry/normal vẫn giữ. Crop shipped cùng camera lưu cạnh đó. Chi tiết đo, mask navy và các gate boolean: `E/final-native/audit/render_audit.json`.

## A2 — byte identity, validate, parts và DRY

Mọi byte ngoài bufferView albedo bằng nguồn: **602/603 bufferView** mỗi GLB có SHA256 audit; JSON thô, từng JSON key và các khoảng BIN khác giống byte, gồm geometry/meshopt, index, skin, morph, animation, normal/MR, node/extras, material, sampler và offsets. PNG mới đặt đúng allocation cũ bằng chunk ancillary `npAd` hợp lệ. Mỗi GLB giữ nguyên tổng byte.

Nén giữ **lossless PNG RGBA8**, IHDR giống nguyên byte, zlib header `789c` (level 6), geometry meshopt nguyên payload. Không resize hoặc tái nén geometry/lossy. Encoder chạy lặp cho bytes giống hệt; tar unpack so từng entry.

| Tài sản | Byte nguồn = ứng viên | SHA256 nguồn | SHA256 ứng viên |
| --- | ---: | --- | --- |
| assets/n2/nq_hs_female.glb | 11,180,944 | `15d0c407efc803b43ef76003329eb279545100a702232a1d6b1bf77664d7a935` | `93a262d01b18c246519427abae199d4e9f3df42c80bb32ce0c6668ad3cf6744b` |
| assets_lite/n2/nq_hs_female.glb | 5,091,800 | `8af766c0d6c1da7fd0c825c7efe4d450f368c3d1367fc6ee7b5a4f8f2d871698` | `542451836894583009a154f109a92c0d6f66de8c5536f18fd6985e98d9bf22a0` |

Validator dự án `facts16` / `inspectGLB` chạy trên cả hai ứng viên, exit 0: full **29.897** tam giác, lite **13.409**, một mesh/skin, 24 joints chuẩn, tám clip, ba PBR map đúng kích thước, thời gian animation tăng/hữu hạn, weights chuẩn và meshopt hợp lệ. Audit JSON đầy đủ ở `E/build/pixels/T*/audit.json` và manifest.

**Khác biệt layout trong đề bài:** tại chính pin 9073cf7f, `git ls-tree` cho thấy full canonical **11.180.944 byte**, không có `.partN`, cũng không nằm trong OVERSIZE. Chứng cứ `E/logs/shipped-layout.log`. Vẫn rebuild theo đúng `GLB_PART_BYTES=24 MiB` và gọi `joinGlbParts`: một `E/build/parts/assets/n2/nq_hs_female.glb.part0`, join tái tạo đúng SHA256 **93a262d01b18c246519427abae199d4e9f3df42c80bb32ce0c6668ad3cf6744b**. Candidate storage tree giữ layout thực của pin: hai GLB canonical; không sửa loader hay OVERSIZE.

`E/final-dry/dry.json`: commit tài sản local không gắn ref **`76247b71f3fe1efbebd1c60a36cace698ab9333a`**, parent đúng 9073cf7f; diff-tree đúng **2 M**, mọi blob khác giống parent. `node tools/check_assets.mjs` chạy **DRY exit 0**; preload trong E chỉ thay giá trị ASSETS_SHA khi đọc vào bộ nhớ để checker kiểm commit candidate. File checker, pin trên đĩa, code HEAD và refs assets-storage giữ nguyên. Log kiểm GLB/lite, audio, horizon, KTX2 tại `E/final-dry/check_assets.log`.

Gói bàn giao **`E/build/candidate.tar`**, SHA256 **`ddc63b816be144d4c1bcdc96399c81576d1e0f2c7ec457e21adf0b396ab49af9`**; hai GLB ở `E/build/candidate`, manifest và toàn bộ byte proof ở `E/build/manifest.json`. Không thay tài sản production hay ref assets-storage.

## Owner sheet

**`E/owner/P2_vach_nguc.jpg` — 1600×1000**, SHA256 **`ab9d719dfdee7b9a8b2456421286a0f4210960ee832cc39e69424d07b87a387f`**. Hàng 1: concept crop | AFTER T3 1 m front | AFTER T3 1 m 3/4-left. Hàng 2: SHIPPED còn chữ | AFTER T3 2 m front | AFTER T1 lite 1 m front. Có số đo cm dưới các ảnh AFTER; nhãn nói rõ đo ở ảnh 1 m. Ảnh 2 m được crop phóng để review, PNG 2 m gốc vẫn lưu đầy đủ. Caption tiếng Việt vẽ bằng HTML/canvas và Be Vietnam Pro local, không SVG text. Đã xem toàn sheet và các crop sau cùng.

## A3 — regression Node và fails-on-base

`tests/char/nqtagbar.test.mjs` self-load register là **câu lệnh đầu tiên**, sau đó dynamic-import repo module. Sáu test Node thuần, không browser/skip: đo mask UV chiếu theo pose; một bar trong dải kích thước/tâm/gap; 0 navy cũ; ngoài-mask/alpha; immutable JSON/BIN; determinism/part join; mutation pixel ngoài mask, thêm navy, mất vạch, geometry/JSON bị bắt.

| Chạy chính xác cùng test cuối | Kết quả |
| --- | --- |
| Candidate đã ghi ra, plain node --test | **6 pass / 0 fail / 0 skip** |
| Candidate đã ghi ra, thêm --import ./tests/net/register.mjs | **6 pass / 0 fail / 0 skip** |
| Shipped 9073, cwd detached base f149054c6, plain | **4 pass / 2 ERR_ASSERTION / 0 skip** |
| Cùng shipped/base, có preload | **4 pass / 2 ERR_ASSERTION / 0 skip** |
| NQTAGPLAIN large plain candidate, plain | **4 pass / 2 ERR_ASSERTION / 0 skip** |
| Cùng NQTAGPLAIN candidate, có preload | **4 pass / 2 ERR_ASSERTION / 0 skip** |

Hai assertion đỏ đúng hai GLB: **old navy patch remains outside the new bar**. Không tính lỗi import/dependency là red. Đây là thay đổi asset-only: cùng acceptance harness mới được overlay lên checkout mã base f149054c6, chọn rõ shipped asset bytes tại pin mà base dùng bằng `NQTAGBAR_CANDIDATE_ROOT=E/build/before`; không tuyên bố lệnh mặc định tự sinh bar mới là red. Hash mọi file harness overlay bằng đúng file cuối tại `E/logs/final-base-harness-hashes.json`; tracked base giữ nguyên.

Log cuối: `focused-final-{plain,preload}.log`, `base-final-red-{plain,preload}.log`, `plain-final-red.log`, `plain-final-red-preload.log` trong E/logs. Test mặc định sinh lại candidate xác định từ nguồn pin; các lượt chấp nhận phía trên đọc chính GLB bàn giao bằng biến candidate root.

## Regression selector

Lệnh bắt buộc, timeout **6.000 s (100 phút, ≥90 phút)**, concurrency theo Mac mặc định 1, temp chỉ trong E:

~~~sh
node E/deadline.mjs 6000 node E/selector-final-monitor.mjs /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base f149054c69d00037de9f374526259c9c7db48eb6 --run
~~~

~~~text
TEST_SELECT_INFO base=f149054c69d00037de9f374526259c9c7db48eb6 changed=16 selected=103/1896 full=no graph_ms=610 parsed=5391 reparsed=6
TEST_SELECT pass=1262 fail=16 files=102 ms=666172 skip=18
~~~

Lượt cuối kết thúc exit 1: **1.262 pass, 16 fail trùng base/env, 102 file đã chạy, 18 skip**. Một trong 103 file được chọn bị Darwin quarantine, nên summary chạy 102 file. Không có lỗi mới của deliverable; không chạy full suite. Plan cuối 16 file đổi, 103/1896 test files, full=no; thêm hai dòng registry làm selector chọn thêm các test census consumer. Không cần SELECTOR_FULL_SKIPPED. Có TEST_SELECT_WAIT cho slot; TEST_SELECT_DARWIN_SKIP của fix2fu_watchdog là base/env theo primer. Các browser test cũ được chọn đã chạy headless: **NXJc native origin Start** và **NXJcc native saving focus** đều pass; log có NXJ_ORIGIN phase=after pass=true, rows=15. Các test mới của việc này vẫn Node-only. Log nguyên `E/logs/test-select-final.log`.

Bảng đối chiếu đủ 16 lỗi cuối với **đúng base f149054c6** trên Mac (không dùng noibo stale):

| File | Số assertion lỗi cuối | Base/env và chứng cứ |
| --- | ---: | --- |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | Cùng Python prctl: dlsym symbol not found; base-env-nx86.log. |
| tests/v2/nx07_migration_scope.test.mjs | 2 | Supervisor Linux /proc + prctl không hỗ trợ darwin; base-env-nx07-nx75.log. |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | Ba lỗi supervisor Linux và cùng assertion startup real migration 220 sau 35 s; cùng log base. |
| tests/v2/i1e_activation.test.mjs | 1 | Cùng ENOENT scandir /proc ở callback timeout; base-env-i1e.log. |
| tests/pages/build_pages.test.mjs:263 | 1 | Cùng portrait cũ 10650 !== 42648, base-env-pages.log. |
| tests/tools/tsport_test_select.test.mjs:154,171 | 2 | Cùng TMPDIR=E/tmp làm jobId=NQTAGPLAINB thay '-', và c.slot null; base-env-tsport-matching-tmp.log. Chạy base ở temp hệ điều hành không tái hiện, nên đã chạy lại đúng temp của selector để xác nhận. |
| tests/nx20_hermetic_inputs.test.mjs:145 | 2 (g5b + parent) | Cùng deepEqual float native arm64 -0.7253087079993067 / -0.7253087079993069 trong legacy vehicle snapshot; base-env-nx20.log: 24 pass/2 fail. |

Tập đúng 16 tên assertion lỗi cuối bằng nguyên tập tên lỗi trên base, đã so tự động và lưu hash log tại E/logs/base-env-comparison.json; chi tiết lỗi và giá trị đã đối chiếu như bảng. Không sửa các assertion này. Lượt selector đầu trước registry: TEST_SELECT pass=1121 fail=15 files=87 ms=1353010 skip=18; một lỗi E10 do file mới đã được sửa bằng registry incidental và focused census **3/0**. Không dùng lượt đầu làm kết quả cuối. Theo Mac task rule, lỗi trùng base/env được ghi nhận và CI laptop sẽ chạy lại Linux; không tuyên bố toàn suite xanh.

## Test oracles updated

Không có. Không đổi assertion ngoài WRITE_SET; không xóa test hoặc nới logic.

## Incidental

**Hai dòng registry**, tổng 2 dòng ngoài WRITE_SET trong `tests/e10_hermetic_census.test.mjs:21–22`: trước không có entry; sau thêm đúng `tests/char/nqtagplain.test.mjs` và `tests/char/nqtagbar.test.mjs` vào CENSUS_ALLOW, nêu hợp đồng immutable pin 9073cf7f, Git read bounded, thiếu nguồn fail và không skip. Lý do: hai file mới tồn tại cần đọc asset gốc bắt buộc để chứng minh red; scanner chỉ nhận static env_gate import trong khi nested test bắt buộc self-load register trước rồi dynamic import. Đây là incidental registry được user cho phép ≤10 dòng; mọi rule và assertion E10 giữ nguyên. Focused E10 3 pass/0 fail; các census consumer được selector chạy lại.

## Scope, tái tạo và cleanup

Các công cụ mới: `tools/char/nqtag/nqtagbar{,_measure,_build,_capture,_render_audit,_dry}.mjs`; thêm test nqtagbar và báo cáo này. `nqtagplain.mjs` chỉ expose anatomy/posed từ locatePatch cho tool mới, không đổi kết quả vòng trước. Không đổi runtime/js, pin, source-text checker, asset tracked trong code hoặc package. Knowledge kỹ thuật mới được ghi trong báo cáo thuộc WRITE_SET. Commit cuối tiếng Việt trên nhánh riêng; không child agent, installs, network fetch, push/deploy/release/restart hay đọc credential/auth home.

Tái tạo từ worktree; thay E bằng đường dẫn tuyệt đối đầu báo cáo, bọc mọi lệnh dài bằng deadline như trên:

~~~sh
node --import ./tests/net/register.mjs tools/char/nqtag/nqtagbar_build.mjs --out E/build
NQTAGBAR_CANDIDATE_ROOT=E/build/candidate node --test tests/char/nqtagbar.test.mjs
node --import ./tests/net/register.mjs tools/char/nqtag/nqtagbar_dry.mjs --build E/build --out E/new-dry --deadline E/deadline.mjs
node --import ./tests/net/register.mjs tools/char/nqtag/nqtagbar_capture.mjs --build E/build --out E/new-native --owner E/owner --concept <MAC_ATTACH/NQTAGBAR/P2_concept_chest_crop.jpg>
~~~

Capture cuối đã đóng browser, server cổng 0, GPU lease và xóa profile riêng theo index.cleanup. Selector/base fixture cleanup chỉ dùng PID đã ghi của chính session, kiểm lại ancestry về controller và cwd thuộc worktree/E trước mỗi signal. Lượt selector cuối: fixture 68126 → 68124, ancestry về controller 59374, receipts `selector-final-live-tree.json` và `selector-final-fixture-cleanup-manual.json`. Lượt đầu và đối chiếu base có receipts riêng trong E/logs; không signal theo tên/port hoặc process việc khác. Checkout base đã kiểm HEAD/status: không đổi tracked file; gỡ đúng hai symlink dependency của session (giữ target), rồi remove worktree riêng. Selector đã thoát và trả slot. Không còn profile browser riêng; E/cleanup.json lưu biên bản cuối. PID cũ 84742 không còn tồn tại khi kiểm tra cuối và không được signal.

Ứng viên này đáp ứng A1/A2/A3 và phạm vi A4; việc ship/repin là công việc riêng sau review owner. Các thử nghiệm trung gian trong E được giữ để truy vết, chỉ build, final-native, final-dry và owner sheet nêu trên là bộ bàn giao.

STATUS: GO
