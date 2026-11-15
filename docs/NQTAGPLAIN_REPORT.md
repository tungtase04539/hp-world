# NQTAGPLAIN — miếng ngực nữ xanh đen trơn

Ngày 15/11/2026, Mac arm64. Nhánh riêng `mac/NQTAGPLAIN`; base mã cố định `8870591ecdaf0713b3014f2e1ea01595e4980a78`; nguồn tài sản đã phát hành `9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e`. Trong báo cáo, **E** là `/Users/macstudio/hp-world-work/jobs-out/NQTAGPLAIN`.

Đã tạo hai GLB ứng viên bỏ toàn bộ chữ trên miếng ngực P2, giữ màu navy `#1F2A55`, viền và vị trí ngực trái. Đã chụp trước/sau trong game thật trên Metal và tạo `E/owner/P2_ngực_trơn.jpg`. Đây là gói để chủ dự án duyệt trước khi phát hành; chưa thay pin hay xuất bản.

## Quyết định và nguồn đối chiếu

Áp dụng quyết định chủ dự án 15/11: chọn A, “miếng xanh đen trơn, không chữ”, “Ok theo đề xuất của bạn”. Đã đọc `CLAUDE.md`, `KNOWLEDGE.md` §5.4/5.7 và phần NQ, primer kèm việc, `UNIFORM_FEMALE_REF.md` §5, `NQOCQ2F_REPORT.md`, `OWNER_APPROVAL.json` và ảnh `P2_name_tag.png` qua MAC_ATTACH.

`OWNER_APPROVAL.json` ngày 14/11 cho phép phát hành lần 1 với các lỗi cũ đã liệt kê; không phải phê duyệt ứng viên này. File `APPROACH_NQTAGPLAIN.md` được nhắc trong đề bài không có trong checkout hoặc bộ đính kèm; áp dụng trực tiếp yêu cầu trong đề bài: owner duyệt trước khi ship. Không dùng ảnh người thật hay dịch vụ sinh ảnh.

## A1 — mặt nạ, pixel và dữ liệu GLB

`tools/char/nqtag/nqtagplain.mjs` đọc đúng hai git object tại pin, kiểm SHA256 rồi lấy UV/skinning thật qua `texelAnatomy`. Nó dùng lại `poseDecalAnatomy` ở Idle@0 và `projectNameTag` 0,120 × 0,090 m như nhánh P2 của `tools/char/nqocq2/build.mjs`. Tâm của hình chiếu được khôi phục từ các texel navy gốc; các khoảng tâm hợp lệ bị chặn bởi texel vải lân cận. Mọi texel trong footprint được đối chiếu với phép pha artwork trắng/navy gốc trước khi sơn.

Màu thay thế là median theo từng kênh của viền ngoài 12% chưa có chữ: `[31,42,85]`. Artwork gốc phẳng màu ở đây; không có shading albedo cần làm mịn hay tạo mới. Nếp vải từ geometry/normal map giữ nguyên. Tất cả antialias của chữ, kể cả delta ≤6, được xóa. Gutter 8 px dùng phép lan tám hướng và quyền sở hữu chart gần nhất theo thứ tự hàng của công cụ cũ; không ghi vào chart khác.

| Chỉ số | Full / TIER 3 | Lite / TIER 1 |
| --- | ---: | ---: |
| Albedo | 2048² RGBA8 PNG | 1024² RGBA8 PNG |
| Core patch texels | 8.065 | 2.063 |
| Gutter 8 px trong mask | 3.275 | 1.090 |
| Texel chữ/antialias được xóa | 2.656 | 668 |
| Texel viền nguyên vẹn | 1.790 | 474 |
| Pixel thay đổi, gồm gutter | 5.931 | 1.758 |
| Pixel thay đổi ngoài mask | **0** | **0** |
| Texel chữ còn lại (>6 RGB) | **0** | **0** |
| Delta RGB tối đa trong mask sau sửa | **0** | **0** |
| Alpha thay đổi / viền thay đổi | **0 / 0** | **0 / 0** |

Chứng cứ độc lập theo UV/pixel nằm ở `E/build/pixels/T3/` và `T1/`: `core`, `patch`, `lettering`, `border`, `diff` có cả `.bin` và PNG; `before_albedo.png`, `after_albedo.png` và `audit.json`. `diff & ~patch = 0` trên cả hai ảnh. Mặt nạ lấy từ nguồn đã ghim, không suy từ màu ứng viên.

Ảnh PNG mới được đặt vào đúng allocation ảnh cũ bằng chunk ancillary riêng hợp lệ `npAd`. Byte dài GLB, JSON thô, offsets và mọi byte ngoài bufferView albedo đều giống nguồn. Cả **602 bufferView còn lại trên tổng 603** ở mỗi GLB đều có SHA256 so sánh; toàn bộ payload meshopt, normal/MR, geometry, index, skin, morph, animation, node name/extras và material JSON giữ nguyên byte. Toàn bộ JSON giống byte, bao gồm các key `asset`, `scene`, `scenes`, `nodes`, `animations`, `materials`, `meshes`, `textures`, `images`, `skins`, `accessors`, `bufferViews`, `samplers`, `buffers`, `extensionsUsed`, `extensionsRequired`.

Nén giữ lossless PNG RGBA8, nguyên IHDR/bit depth/colour type và zlib header `789c` (level 6); `EXT_meshopt_compression` vẫn là extension required/used duy nhất, payload nén nguyên byte. Không chạy encoder geometry, resize hoặc tái nén lossy.

| Tài sản | Byte nguồn = ứng viên | SHA256 nguồn | SHA256 ứng viên |
| --- | ---: | --- | --- |
| `assets/n2/nq_hs_female.glb` | 11.180.944 | `15d0c407efc803b43ef76003329eb279545100a702232a1d6b1bf77664d7a935` | `b3fcccf9b6f3925bf29ee28bf5924b755e8eaf6cb2902f889a0b4851535f665f` |
| `assets_lite/n2/nq_hs_female.glb` | 5.091.800 | `8af766c0d6c1da7fd0c825c7efe4d450f368c3d1367fc6ee7b5a4f8f2d871698` | `85def4383d2f5251aec1a7be0c880e184a366a9df9d50116bd856c2ef61264ae` |

## A2 — validate, chia phần và check_assets DRY

Build và regression gọi validator NQOCQ2F `facts16` trong `tools/char/nqocq2/bundle.mjs` trên cả hai ứng viên: **exit 0**. Full 29.897 tam giác, lite 13.409; mỗi bản một mesh/skin, 24 joint chuẩn, tám clip, ba PBR map đúng kích thước, animation hữu hạn/thời gian tăng, skin weights chuẩn và meshopt đúng cấu trúc. Đây là validator NQO dùng ở công việc trước, theo lựa chọn cho phép trong đề bài.

**Khác biệt mô tả OVERSIZE:** `git ls-tree` tại chính pin 9073cf7f cho thấy full là GLB nguyên 11.180.944 byte, không có `.part0`/`.part1`; `js/assets.js::OVERSIZE` cũng không chứa P2 này. `E/logs/shipped-layout.log` lưu chứng cứ. Vẫn tạo phần theo đúng `GLB_PART_BYTES = 24 MiB` của `js/glbparts.js`: một `E/build/parts/assets/n2/nq_hs_female.glb.part0`. `joinGlbParts` tái tạo đúng từng byte và SHA256 full `b3fccc…665f`. Candidate tree giữ cách lưu canonical thực tế của pin: hai GLB, không đổi loader/OVERSIZE.

`nqtagplain_dry.mjs` dùng private index tạo commit tài sản cục bộ không gắn ref `abcc7328746ae93d567582cba50dcbd34aefaa93`, parent chính xác 9073cf7f. Diff tree đúng **2 M** cho hai GLB; mọi blob không liên quan giống parent. `node tools/check_assets.mjs` chạy **DRY, exit 0**: hook trong E chỉ thay giá trị ASSETS_SHA khi đọc vào bộ nhớ. Mã checker và file `js/assets.js` trên đĩa không thay đổi. Kiểm GLB/lite, audio, horizon và KTX2 đều qua; chứng cứ `E/dry/dry.json`, `check_assets.log` và `E/logs/dry.log`.

HEAD mã và các ref assets-storage không bị đổi bởi DRY. Remote ref cục bộ `origin/assets-storage` đang cũ `0120be106…`; công cụ ghi nhận thông tin này và vẫn kiểm commit ứng viên có parent được ghim, không di chuyển ref.

Hai lần encode mới trong build cho SHA256 giống nhau; tar được unpack và so byte từng entry. `E/build/candidate.tar` chứa hai GLB và manifest, SHA256 **`148c2db0bb4754279467ff5ce9c0c7416d6c11b2f6084c44df37d706aabd2ec5`**. GLB ứng viên ở `E/build/candidate/`, manifest đầy đủ ở `E/build/manifest.json`.

## A3 — ngực trái và gói duyệt trong game

Miếng patch nguồn đã nằm ở **ngực trái người mặc**; không di chuyển. Bind-space LeftArm có X=+0,146569 m, RightArm X=−0,143163 m, giữa thân X=−0,002284 m. Mean X patch full=+0,044421 m, lite=+0,045586 m; 91,742%/92,244% core texels nằm phía trái giữa thân. Viền nguồn có dạng gãy theo vải và hơi vắt gần giữa thân; giữ nguyên hình đó đúng scope.

Ảnh chính diện 1280×720, gốc tọa độ ở góc trên trái; bên trái người mặc nằm bên phải ảnh. Tọa độ centroid mask ở 1 m:

| TIER / pose | Patch (x,y) | LeftArm x | RightArm x | Spine01 x |
| --- | --- | ---: | ---: | ---: |
| 3 Idle | (648,82; 283,92) | 733,98 | 564,48 | 646,56 |
| 3 Walk | (645,85; 275,79) | 714,94 | 536,86 | 627,84 |
| 1 Idle | (649,29; 283,58) | 733,98 | 564,48 | 646,56 |
| 1 Walk | (646,66; 275,88) | 714,94 | 536,86 | 627,84 |

Bản chứng cứ chính thức là `E/game/index.json`: **32 PNG gốc**, 16 mask và **16 cặp trước/sau** trong `E/game/native/`, `E/game/pairs/`. Đủ tích Descartes 2 TIER × 2 khoảng cách × 2 góc × 2 clip × 2 phiên bản. Walk và Idle ở 0,5 s, góc trái 45°, khoảng cách camera tới target 1/2 m, FOV60, daylight 10:00, DPR1. Các giá trị camera/world, clip/LOD/status và SHA256 từng PNG được lưu trong index.

Công cụ mở `/index.html`, chạy `js/main.js` thật, chọn solo/P2 qua `__hp.player`, dùng **`__hp.scene` và `__hp.renderer` canvas `scene`**, composer sản phẩm ở TIER3 và vật liệu rẻ thật ở TIER1. Candidate GLB được parse bằng GLTFLoader + MeshoptDecoder và kiểm SHA256 trong browser. Chỉ albedo được trao đổi giữa hai draw liên tiếp của cùng actor/pose; nguồn `Texture.Source` tách biệt, giữ sampler/material policy và emissive-map policy hiện có. Geometry/JSON đã chứng minh giống byte ở A1. Không dùng Blender cho bằng chứng này.

GPU: **ANGLE Metal Renderer: Apple M5 Ultra**. Mọi browser do việc này mở đều headless dưới `mac-kit/mac_gpulock.mjs`; port do `listen(0)` cấp, nguồn tài sản lấy từ git object cục bộ, chặn fetch ra mạng. Game capture cuối **0 page/server/asset errors**, không fallback. Browser/profile/server/lease đã đóng/xóa theo `index.cleanup`. Ảnh thế giới sống có thể đổi bóng/noise giữa draw; phép chứng minh pixel ngoài mặt nạ ở A1 dùng albedo giải mã, không suy từ ảnh màn hình.

Tờ chủ dự án: **`E/owner/P2_ngực_trơn.jpg`**, **1600×7864**, caption tiếng Việt vẽ HTML/canvas bằng Be Vietnam Pro cục bộ; không SVG `<text>`. SHA256 `43f9059e4df2c92ba69cc220c97733885f5fb23063fe55b850121f5f51c0bb14`. Đã xem đủ 16 cặp qua bốn chunk của sheet và các ảnh cận: trước còn chữ, sau trơn ở cả hai tier/pose; nếp/viền cũ giữ nguyên. `E/owner/review-audit.json` ghi inventory, hash nguồn renderer và cleanup. Bộ `E/render/` là ảnh bổ sung dùng cùng pipeline nhân vật/daylight trong cảnh riêng; sheet chủ dự án cuối dùng ảnh main game.

Lượt chụp thử gặp material không có map và lỗi dùng chung Texture.Source đã bị loại; nguồn/cặp cuối được kiểm lại sau sửa bộ chụp. Không dùng những lượt thử đó làm bằng chứng chấp nhận.

## A4 — regression và fails-on-base

Test mới có câu lệnh đầu tiên `await import('../net/register.mjs')`, sau đó chỉ dynamic-import module repo. Đây là test Node thuần, không browser. Test đọc GLB thật đã ghi ra khi đặt `NQTAG_CANDIDATE_ROOT=E/build/candidate`:

| Chạy | Kết quả |
| --- | --- |
| Plain `node --test tests/char/nqtagplain.test.mjs` | **7 pass / 0 fail / 0 skip** |
| Thêm `--import ./tests/net/register.mjs` | **7 pass / 0 fail / 0 skip** |
| Cùng test trên GLB đã phát hành, cwd base cố định, plain | **5 pass / 2 ERR_ASSERTION / 0 skip**, đúng hai tier còn chữ |
| Cùng negative control, có preload | **5 pass / 2 ERR_ASSERTION / 0 skip**, cùng lỗi chữ |

Bằng chứng đỏ là `lettering remains in candidate GLB`: full có 2.601 texel delta>6, lite 657. Không tính lỗi import/dependency là fails-on-base. Bộ test còn kiểm determinism, join phần thật, từ chối pixel ngoài mask, chữ được khôi phục, gutter bẩn, mutation payload geometry/JSON và quyền sở hữu gutter.

Log: `E/logs/test-plain.log`, `test-preload.log`, `base-red-plain.log`, `base-red-preload.log`. Nguồn/baseline asset là cùng các object 9073cf7f mà code tại base sử dụng.

Lệnh regression bắt buộc (deadline 6.000 s = 100 phút, concurrency1):

```sh
node E/deadline.mjs 6000 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 8870591ecdaf0713b3014f2e1ea01595e4980a78 --run --concurrency 1
```

```text
TEST_SELECT_INFO base=8870591ecdaf0713b3014f2e1ea01595e4980a78 changed=7 selected=87/1894 full=no graph_ms=584 parsed=5382 reparsed=0
TEST_SELECT pass=1118 fail=12 files=86 ms=2044473 skip=18
```

Selector chỉ chạy tập được chọn; không full suite. Có một lượt `TEST_SELECT_WAIT` cho slot. Plan cuối sau thay bộ chụp vẫn cùng 87 test files, không thêm/bớt selection (`E/logs/selector-final-plan.json`). Các test browser cũ được chạy headless khi selector chọn. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` được primer đánh dấu base/env vì `/proc`; laptop CI chạy lại trên Linux.

Selector kết thúc **exit 1**, gồm 12 lỗi có sẵn trên base; không có lỗi mới của deliverable. 87 file được chọn gồm một Darwin quarantine, nên summary chạy 86 file. 18 skip gồm một quarantine, hai gate R0 chưa bật, tám case thiếu Python/Pillow và bảy case NQ cũ thiếu gltfpack đính kèm; test mới không skip. `tests/v2/fixtures/nxjc/rendered.test.mjs` đã chạy headless: cả NXJc native Start và NXJcc native focus đều pass.

| File lỗi được chọn | Số lỗi | Đối chiếu đúng base 8870591ec trên Mac |
| --- | ---: | --- |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | **base/env**: cùng `AttributeError: dlsym(RTLD_DEFAULT, prctl): symbol not found`; `base-nx86.log` có 2 pass/4 fail. |
| `tests/v2/i1e_activation.test.mjs` | 1 | **base/env**: cùng `ENOENT scandir '/proc'`, cùng fixture interval không thoát sau assertion; `base-v2.log`. Lượt base bị deadline 600 s dừng, không được coi là một batch pass. |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | **base/env**: cùng supervisor yêu cầu Linux `/proc` + `prctl`, unsupported darwin; `base-nx07-nx75.log`. |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | **base/env**: ba lỗi supervisor Linux và cùng assertion `real migration 220 startup must be held` sau 35 s; lượt base ghép NX07/NX75 có 3 pass/6 fail. |
| `tests/pages/build_pages.test.mjs:263` | 1 | **base/env**: cùng asset cũ `assets/art/cde/D_portrait_man_ga.webp`, `10650 !== 42648`; `base-pages-plan.log`, đúng assertion và giá trị. |

Mac rule của việc này cho phép GO khi các lỗi được chứng minh giống base; laptop CI chạy lại trên Linux. Không dùng kết quả này để tuyên bố toàn suite xanh.

Không sửa assertion hoặc hạ gate để bỏ qua các lỗi này. Log đầy đủ ở `E/logs/test-select.log`; các so sánh base dùng checkout riêng E/base tại đúng 8870591ec, không dùng ref noibo cũ.

## Test oracles updated

Không có. Không thay assertion ngoài WRITE_SET.

## Incidental

Không có. Không cần sửa dòng census/registry/count/snapshot ngoài WRITE_SET.

## Scope, tái tạo và bàn giao

Chỉ thêm `tools/char/nqtag/**`, `tests/char/nqtagplain.test.mjs` và báo cáo này. Các ứng viên, tar, mask, ảnh và log nằm trong E. Không sửa runtime, `js/assets.js`, source-text checker hoặc file tài sản tracked của code. Không cập nhật ref/pin assets-storage, không push/deploy/release, không restart dịch vụ, không dùng agent con, không đọc credential/auth home.

Lệnh chính, luôn chạy từ worktree này và bọc deadline như trên:

```sh
node --import ./tests/net/register.mjs tools/char/nqtag/nqtagplain_build.mjs --out E/build
node --import ./tests/net/register.mjs tools/char/nqtag/nqtagplain_dry.mjs --build E/build --out E/dry --deadline E/deadline.mjs
node --import ./tests/net/register.mjs tools/char/nqtag/nqtagplain_capture.mjs --build E/build --out E/game --owner E/owner
```

Thay `E` bằng đường dẫn evidence tuyệt đối đã nêu. Gói này chỉ phục vụ review cục bộ. Chủ dự án cần duyệt ứng viên trước một công việc publish/repin riêng.

Cleanup hoàn tất (`E/cleanup.json`): checkout base riêng đã kiểm HEAD/status rồi gỡ, hai symlink dependency do việc này tạo đã gỡ; không còn browser profile riêng trong E/game hoặc E/render. Selector đã thoát và trả slot. Trong lượt selector, chỉ hai PID fixture interval **39263 → 39261** của chính lượt chạy được SIGTERM sau lỗi `/proc`; từng lần đều kiểm lại chuỗi cha về controller **20757** và cwd trong worktree. Lượt base timeout cũng chỉ dừng năm hậu duệ còn sống của controller **62333**, cwd trong E/base. Receipts ở `selector-fixture-cleanup.json` và `timeout-signals.json`; không signal PID theo tên/port hay process của việc khác.

A1, A2, A3, A4 đạt cho phạm vi ứng viên. Các lỗi trang phục đã phát hành khác vẫn nằm ngoài phạm vi sửa texture này. Việc duyệt hình ứng viên của chủ dự án còn chờ trước khi ship.

STATUS: GO
