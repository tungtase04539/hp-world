# NK1l — Dormant PackedTint NPC5 renderer with bounded streaming and LODs

Ngày chạy: 2026-11-08. Kết quả **PARTIAL**: đã có thư viện độc lập, API có tài liệu và kiểm thử hành vi bằng fixture nhỏ; chưa đủ chứng cứ shader pixels/same-session diag để nhận GO. Không nối game, không sửa player/NPC4/XB7/global prototype, không phát hành. Theo Work, BOX kiểm bằng fixture nhỏ và không đòi future host output; asset hoàn chỉnh/nhận diện/GPU vẫn thuộc lane sau.

BASE của hộp là `3a377ef3675d6c79ca0c75978a127d3a535fd22f` (snapshot `noibo`, commit gốc của hộp). Facts được cung cấp tham chiếu `72d309a12bb1659b97dc8eb5e8b391a2a6115404`; đã kiểm Requires trên BASE thực tế. Pin hiện hành trong `js/assets.js` đúng `50c4ff4912ca9628497000cc06d615891e62acff`. Node v24.21.0, Git 2.39.5; máy không có Blender/GPU/mạng để build host. Dependencies server có sẵn; không cài gói. Toàn bộ bằng chứng ở `/work/evidence/nk1l/` (gọi tắt E).

`js/npc5/{renderer,assets,packed_tint,lod,rig}.js` cung cấp bốn export yêu cầu. Runtime nhận URL/fetch/renderer qua injection, inert khi import; quản lý token generation, AbortSignal, refcount file/texture/geometry, pending+live reservations, Hero cap/LRU, neutral fallback và retry chủ động. Skeleton/root sống qua LOD; giữ joint names, bind/rest, morph và `aSlot` khi ghép GLB thật nhỏ. PackedTint dùng linear palette, hai định dạng D4 và material chung mỗi actor. Helmet ghép vào nhóm đang có, tóc co/ẩn có thể đảo ngược, W01 chuyển ra lưng, `grip_L` giữ được qua merge. API và phần mở rộng manifest được mô tả tại `docs/v2/NPC5_RUNTIME.md`.

| Lệnh/bằng chứng | Exit | Kết quả |
| --- | ---: | --- |
| `timeout 60s sha256sum -c SHA256SUMS` tại input | 0 | Ban đầu và cuối đều đúng tám mục; `input-integrity*.log`. |
| `timeout 120s node "$INPUT_DIR/unpack_sources.mjs" "$INPUT_DIR" "$SRC"` | 0 | `NK1_INPUTS regular=31 hashes=PASS`; `unpack.log`. |
| `timeout 180s node "$INPUT_DIR/check_contracts.mjs" requires "$BASE"` | 0 | 8/8 Requires có trên BASE; `requires-final.log`. |
| `timeout 180s node "$INPUT_DIR/check_contracts.mjs" provides` | 0 | 4/4 Provides; `provides-final.log`. |
| `timeout 600s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/npc5/nk1l.test.mjs` | 0 | **25 pass, 0 fail, 1 host skip**, 26 ca; `final-test.log`. |
| Cùng lệnh test, chỉ chép test/fixture cuối sang BASE detached | 1 dự kiến | Assertion **FEATURE** đỏ, không phải lỗi loader/package; `base-test.log`, `base-integrity.json`. |
| `timeout 1200s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run` | 1 | **`TEST_SELECT pass=869 fail=2 files=51 ms=298505 skip=18`**; chỉ lỗi kế thừa, xem dưới. |
| `timeout 180s node tools/npc5/check_kit.mjs --mode source --input content/v2/npc5/source_contract.json --out "$E/source-check.json"` | 0 | 80 binding/19 SVG, attestation **source-ingestion**, không chứng nhận asset. |
| `timeout 180s node "$E/run_mutants.mjs"` | 0 | 5/5 mutant bị bắt bởi assertion hành vi, không lỗi import; `mutants/summary.json`. |
| `timeout 60s node --import ./tests/net/register.mjs "$E/fixture_export.mjs" "$E/clean-fixture-final-{1,2}"` (hai lệnh riêng) | 0/0 | Hai thư mục sạch, 12 tệp GLB/PNG/KTX2/manifest byte-equal; **fixture thủ tục**, không build D4 thật. |
| `timeout 900s node "$E/npc5_smoke.mjs" --mode renderer --diag` | 0 ở attempt3 | **Không được nhận PASS yêu cầu A3**: harness bỏ qua hai flag, dùng ba browser boot và không chạy original diag; xem `browser-evidence-review.md`. |
| `timeout 180s node tools/ci_brand_grep.mjs --json` | 1 | Hai hit kế thừa giống BASE, không hit mới. |
| `timeout 180s node "$E/changed_scan.mjs"` | 0 | Scanner thật `scanBrands`/`scanBrandText`/`brandHits`, 0 hit runtime mới, allowlist đúng, KNOWLEDGE chỉ append EOF. |
| `git diff --check` | 0 | Không lỗi whitespace. Final self-review, cleanup và acceptance có file riêng trong E. |
| `timeout 1500s node /work/attach/primer/accept_check.mjs --tag NK1l --report docs/NK1l_REPORT.md --tests-timeout-sec 1200 --out "$E/accept-check.json"` (sau commit) | 0 | `ACCEPT_SUMMARY ok=1 status=PARTIAL fails=-`; checker chấp nhận báo cáo PARTIAL, không chạy lại tests/Provides cho trạng thái này. Các kiểm riêng ở trên vẫn là bằng chứng quyết định. |

Selector ban đầu là `TEST_SELECT pass=844 fail=3 files=51 ms=298340 skip=17`. Lỗi mới của test NK1l khi selector gọi trực tiếp không có loader đã sửa bằng import `../net/register.mjs`. Lượt tiếp theo `TEST_SELECT pass=860 fail=2 files=51 ms=299937 skip=18`. Lượt review `TEST_SELECT pass=869 fail=2 files=51 ms=306329 skip=18`. Lượt cuối trong bảng kiểm đúng source/test cuối, kể cả hủy pending khi quay về failed target; logs/exits cũ được giữ riêng. Không chạy full suite hoặc `--full`.

Hai tên lỗi kế thừa được chạy lại đúng tệp trên BASE, exit1, 3 pass/2 fail (`base-inherited-test.log`):

- `E10 every pinned Git, host or box input declares its environment contract`: cùng 12 input bị ungated, đều ngoài scope.
- `XB2a static isolation: only admitted kit clients, pure workers, brands and allowlist`: cùng cạnh `js/gfx/street/input.js -> js/gfx/kits/plan.js`.

Brand scan chính thức trên BASE/candidate đều còn `js/gfx/lod/horizon_data.js:1556` và `js/gfx/profile.js:4`, zero stale allowlist. Không sửa/quy định miễn trừ các tệp đó. `changed-scan.json` so sánh nguyên dòng và xác nhận zero new hits.

BASE proof dùng bản sao Git detached nguyên vẹn, ban đầu tại `/tmp/nk1l-base-zvDhyO/repo`, kiểm cuối tại `/work/base` theo EXECUTION (`base-test-final-location.log`, exit1); chỉ test mới và README fixture là untracked, `git diff HEAD` trống, không có `js/npc5`. Dependencies/vendored loader giống candidate; server/node_modules nằm ngoài patch. Test đầu tiên thất bại với `FEATURE: NPC5 must resolve D4 looks and produce PackedTint colours`; các ca phụ thuộc capability sau đó không chạy. Đây là một assertion fail xác định, không phải zero-test/skip-only proof. Candidate có đúng một host-evidence skip theo EXECUTION; nhánh `NPC5_HOST=1` hiện fail rõ và chưa triển khai audit adapter, không giả chứng nhận. Chi tiết chuyển thư mục BASE và kiểm toàn vẹn nằm trong `cleanup-input-integrity.json`.

Test hành vi bao gồm numeric D4 palette/cả16 slot, GarmentTint skin remainder/pattern và PartTint fixed prop colours, constants; raw/zlib KTX2 mips, hashes/bounds/DFD, missing buffers, padded atlas overlaps, PNG Hero; original24 skin remap/morph/no welding; L0 hai nhóm/L1 một nhóm/proxy4tris; Hero0/1/2/4, T0/T1 không A/B; reversed A/B/release/reacquire, quay về band cũ, double dispose, neutral404/no retry, boundary pending+live, actual hold before/apply, sockets .01-source normalization, BH grip và helmet/hair. Real sky/cloud-shadow, light-grid, weather fog transforms chạy qua XB4 installer sau khi XB7 control đã compile; NPC5 vẫn `isActorMaterial=false`, mỗi patch/key một lần, tint không mất. Đây là kiểm composition trong Node, **không phải GLSL compile/pixel**.

Mutants ngoài repo: bỏ content-hash comparison; cho resident quá1byte; từ chối resident đúng biên; cho payload quá1byte; bỏ cancel khi trở về LOD đang hiển thị. Cả năm exit1 vì test mục tiêu (không FEATURE/loader fail), source/mutant hashes và tên assertion có trong `mutants/summary.json`.

Các số dưới là fixture **năm actor bằng tam giác thủ tục**, không phải NPC hoàn chỉnh. MiB = 1,048,576 byte. `chargedBytes` gồm reserve Hero; `residentBytes` gồm atlas tiny và bone/morph textures. Không dùng SwiftShader để suy hiệu năng.

| Tier | Hero | Calls | Tris | Resident bytes | Charged bytes | Raw / delivered-body payload bytes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| T0 | 0 | 5 | 5 | 11,588 | 11,588 | 4,392 / 4,392 |
| T1 | 1 | 5 | 5 | 11,656 | 4,205,940 | 8,784 / 8,784 |
| T2 | 2 | 8 | 8 | 11,704 | 8,400,292 | 8,784 / 8,784 |
| T3 | 4 | 6 | 6 | 11,704 | 25,177,508 | 8,784 / 8,784 |

Biên T0: live+pending đúng16,777,216 byte được nhận; allocation tiếp20 byte bị từ chối, release trả0. Test riêng +1byte cũng bị từ chối. Hero grayscale PNG2×2 có5 source bytes ở mip metadata nhưng charge20 RGBA upload bytes. L0 fixture2tris/2groups, L1 1tri/1group, proxy4tris/1group; fixture Hero có1draw, không chứng minh mục tiêu Hero5–8draw. Helmet thật chi tiết572tris được nối vào nhóm cuối; budget triangle áp dụng cả helmet. Dữ liệu đầy đủ: `synthetic-metrics.json`, `final-test.log`.

Hai clean fixture exports có seed0, thứ tự full/lite rồi hero,l0,l1,proxy, xuất theo tên lexical; mỗi receipt lưu Node/zlib/tool/source hashes. Cả12output bằng nhau trong `fixture-build-comparison.json`. Hash tiêu biểu: skinned GLB `b4b247aa07b8d3d25e09c7d4b822c3bc6991e26f1bdf8c900c36958449b49770`; proxy GLB `fc45943b959469348277d4c001c14836a2fcebb3ac164d82abbe0287f5192fa9`; KTX2 `8e959cc94bf08988b10dedc6846aa85915fe09ba64e3cfdd1e9d100b459c09df`; RGBA PNG `0b530b129d4068616915d7439dc9b62508c93c201b8d7b639e290b3e705b9c94`; grayscale PNG `61792fd055799a0df9e7ad0d7464c28f15a152fcd02aaa337d62bbd61ae2110d`. Không có source/placeholder receipt nào được nâng thành chứng nhận complete assets. Đây là PASS lặp build cho fixture của thư viện. Build full pinned output thật chưa có trong lane này và không phải điều kiện BOX theo Work; A4 vẫn thiếu bằng chứng browser cho các claim shader.

Input SHA-256: `sources.tar=8142598d5740e6a649bc9cff1eaf075a10d57d6adeee56a8854c585d39698ee1`, `EXECUTION.md=4f669141690a77e43b158b7203219e61edefbf3dc70d0ed758156605ec8e88f3`, `facts.json=d56c36d6f3fa8404d1925b753237e8a77620ba97747030eaf3cde4f56b5fa979`, D4 SPEC `b821fd8c7f2ccbbeac1fb4eaf476de74b5921614fcfa00a383c19bf854675aff`; source contract `c927007dcd66eba138f99e6461642b514c96796841b9b94c4dafed5a2a2041e1`, body contract `55bb6dc7daf23f6ae314061b1fbff17f7d2b0b3f03d6a3a979aea1d48df03240`. Chi tiết size/hash/version ở `input-hashes.json` và receipts.

| Output | SHA-256 |
| --- | --- |
| `js/npc5/renderer.js` | `855ee3739597e71420ce3d8c56af966f592c0b27fbbd035c3b4953737d700895` |
| `js/npc5/assets.js` | `ee93ef1610d45e64f98d3f134f1e5ab1a27da5cbc12dbedf55f77821f3b1a937` |
| `js/npc5/packed_tint.js` | `cf19217184c65c3a0c744ef0dd38ad6c807995431c210a2162f3b09d53580a32` |
| `js/npc5/lod.js` | `b341fa84bc2815aee12ac124bed9ad78d697f1a9bc45f15b575a88f4da705779` |
| `js/npc5/rig.js` | `87e67b6b44c745011defbe88cc9a259122d415963a9ebac730302181550d8df6` |
| `tests/npc5/nk1l.test.mjs` | `2b9ffc6e025cca2ab102a9fca9acd1ae0072d5b43f39abfccfe252d85eec4862` |
| fixture README | `e1b54d224c552a03e0f5784cd500f570c3a867c8ea9a1279102ca9aab0f0bfe8` |
| `docs/v2/NPC5_RUNTIME.md` | `2d8f384539a838ce60d7b09c36f7f4946951c77bba4a388bc37f7451dfdb5760` |

Browser lane có vi phạm không thể sửa bằng cách mở thêm: trong lượt đã chạy ba game-shot tuần tự. Lần1 thiếu three.core.js, lần2 mock start bị hidden, lần3 dùng trang fixture giả readiness và chụp bốn plane; game-shot trả0 nhưng chưa có numeric pixel oracle/fake-light/diag. Hai summary đầu đã bị ghi đè; HTML và shader snapshots còn được giữ tại `browser-attempts/`, không dựng lại kết quả thất lạc. Lần3 Chromium156/SwiftShader640×360, 0pageerror, 1consoleerror favicon404, 0failed JS/GLB; ảnh đã xem nhưng không chứng minh code cuối. Không mở thêm Chromium. `tools/diag.mjs` đã đọc, **chưa chạy assertions trong cùng browser**; đây là FAIL theo yêu cầu renderer, không ghi N/A. Không suy FPS/draw-cost/VRAM từ các thông số ảnh. `/opt/box/game-shot.mjs` SHA `43f5bf908587d69a68256251fc03158fb9cd05668e11a49ecac800410ca73b35`; original diag SHA `dfe07784e85aee4fdb2e2a23f063eb3989142a5e02692505005fd2dd61ac9674`.

Giới hạn và người nhận tiếp:

- NK1l follow-up cần một phiên CPU browser mới theo đúng giao thức, kiểm final Lambert/Standard, hai định dạng, skinned/morph/helmet, nhiều nhóm chung material, màu slot/night/rain/fake-light bằng pixels và original diag cùng phiên. Refresh custom uniforms qua public render-target reset của r186 chưa được pixel-verify trên code cuối.
- NK1k/host cung cấp bundle có atlas/UV/page/proxy metadata thật, gồm hướng/frame proxy và signature carriers; source contract không thay thế output. Runtime không tự tạo nhận diện80người hoặc tự chọn8hướng/2frame từ asset chưa có. Hair/headwear fit, morph bounds/draws trên D4 thật chưa được chứng minh.
- NK1o nhận diện30m và owner look; NK1p đo resident/payload/transition/regression trên assets/GPU thật. Bộ đếm runtime không đo driver overhead, shadow passes, toàn-world resources hoặc compressed wire payload. Hero cache thực tế trên cả80look chưa có bằng chứng.
- Host audit adapter trong ca `NPC5_HOST=1` chưa triển khai; harness A3 cần sửa để thực sự kiểm flags, pixels và diag. All-state visual signatures trên asset thật thuộc lane host. Không có game hook/NK1-ON; Board API v1, Activities và fishing/kite split giữ nguyên byte ngoài scope. Chỉ69prop nguồn, không thêm thiết kế.

Meshy: 0 credits of 1,878 (resets 24/11). Reason: kit parts must share the N1 24-joint skin, the A12 garment topology/UVs and the PackedTint masks; Meshy returns unrigged meshes with arbitrary topology and baked colour, unusable for class A/B, hair or overlays; hats/props are simple D4-dimensioned solids built procedurally. Any later Meshy use needs a new approach with a per-part credit estimate.

Chỉ năm source, một test, một JSON fixture, hai docs và đoạn NK1l tại EOF KNOWLEDGE được commit. Binaries/HTML/logs chỉ ở E; không key/download/remote push/deploy/sub-agent. Input integrity cuối và cleanup được lưu cùng `self_review.md`; final acceptance log có sau commit.

STATUS: PARTIAL: vi phạm một browser session; thiếu final shader-pixel smoke, original diag cùng phiên và host evidence audit adapter
