# NK1l — Dormant PackedTint NPC5 renderer

Ngày chạy: 08/11/2026. Kết quả PARTIAL: thư viện độc lập và test hermetic đã có; diag kế thừa chưa đạt, và thay đổi loader/rig/shader cuối chưa được chạy lại trong phiên Chromium đã đóng. Không nối NPC5 vào game.

BASE thực tế của hộp: `ed72d8b11115be84ba1eb30a39b7a66e2c62818c` (root snapshot). FACTS tham chiếu noibo `72d309a12bb1659b97dc8eb5e8b391a2a6115404`; pin N1 `50c4ff4912ca9628497000cc06d615891e62acff`. Bắt đầu `2026-11-08T18:12:28Z`, hạn 300 phút. Node `v24.21.0`, Git `2.39.5`, Chromium `156.0.8078.73`; không Blender/GPU, không cài gói, không network/download/API spend/sub-agent/push. Các nguồn luật được đọc: primer, EXECUTION, FACTS, CLAUDE/KNOWLEDGE, D4 §6–9, source/body contracts và các export được Requires.

Bằng chứng ngoài repo ở `/work/evidence/nk1l/` (gọi tắt `$E`). [NPC5_RUNTIME.md](v2/NPC5_RUNTIME.md) mô tả API và metadata producer cần xuất. Commit triển khai: `b741e27`; commit sửa runtime/test/API: `7809c0e`; commit báo cáo và append KNOWLEDGE cuối được lưu trong Git log/receipt của lượt.

## Phạm vi đã làm

- Năm module mới `js/npc5/{renderer,assets,packed_tint,lod,rig}.js`; import không IO, worker, prototype edit hoặc game hook. URL/fetch/lifetime/scene/WebGLRenderer được tiêm; không import `js/assets.js`, XB7 applySkinned hoặc N1 adapter. API `bind/update/release/info/dispose` giữ root/skeleton/mixer khi đổi LOD, dùng generation + AbortController, nhả response cũ và tài nguyên share theo ref. 404/budget lỗi giữ visual trung tính hoặc visual trước hợp lệ, latch lỗi qua hide/show; chỉ retry rõ hoặc bind mới mới tải lại.
- PackedTint GarmentTint và PartTint, 16 slot tuyến tính + triplet riêng cho prop2; skin remainder, pattern ink, luma A/R8, roughness/metalness, trumpet .25, T≥2 reflective `.25*uNight`, cone flashlight bằng emission, không tạo light. T≤1 Lambert, T2 Standard, T3 Physical cho sheen. Một material theo actor/format; palette/look không sinh define/program. L0 ghép hai group cùng instance, L1/proxy một material. Header màu/format không bị chuyển sRGB hai lần.
- Material NPC5 để ngoài actor registry; `isActorMaterial` false để XB4 installer hiện hữu áp patch lit. Giữ hook/key ban đầu; smoke kiểm sky/light/weather/actors mỗi patch đúng một lần, tint còn nguyên và late actor registration bị từ chối. Không sửa `gfx/actors` hay prototype toàn cục.
- Đọc GLB envelope/bufferView và SHA-256 trước GLTF parse; RGBA8 KTX2 raw/zlib bằng native `DecompressionStream('deflate')`, kiểm layout/DFD/mip/bounds/size/hash và trần inflate. Hero nhận lossless 8-bit grayscale/RGBA PNG bufferView, kiểm CRC/content/decoded hash và mip. Meshopt/GLTFLoader vendored chỉ lazy import; loader không được fetch texture ngoài. Encoding/extension chưa hỗ trợ bị từ chối.
- Merge nối attribute/index, remap palette 24 joint theo tên/rest/inverse bind, giữ UV và union morph position/normal; không weld. Rigid L0/L1 chuyển vào bind space và joint socket để giữ 2/1 call. Rig sample clip rồi age offsets/build/height và hold `before/apply` thật; 12 socket, BH `grip_L`, helmet helper được tiêm và hair compression có thể đảo. Lỗi hold adapter dọn skeleton/clone và reservation. Hero rigid giữ đủ transform scene/node cho geometry và grip, không clone lặp mesh con.
- Wrapper gọi `chooseLOD` NPC4 với hysteresis 4 m; Hero ≤7 m/dialogue và cap T3/T2/T1/T0=4/2/1/0. T≤1 near dùng L1/C, cấm L0/A/B, Hero T1 lite≤512, T0 không Hero. Cap loss nhả cả reservation đang chờ trước acquire mới, thử cả hai thứ tự slot; lease visual sống vẫn giữ ref trong khi stream. Proxy kiểm đúng bốn tam giác; producer phải giữ silhouette/signature khi bỏ part.
- Trần texture live+pending+transition T0–3=16/32/64/96 MiB, Hero LRU=0/4/8/24 MiB, cold payload=2/2/4/4 MiB. Tính cả bone RGBA32F/morph texture, shared atlas một lần; geometry và file pending có trần riêng. `info()` trả allocation/ref/pending/peak/raw/transfer, calls/tris thực của visual. Transfer thiếu số đo adapter được đánh dấu estimated, không gọi là wire/gzip measurement.

## Inputs và hashes

`timeout 60s sha256sum -c SHA256SUMS` tại input dir: 8/8 PASS; unpack dùng validator được giao, không giải evidence archive. Requires trên BASE: 8/8 PASS. Receipt: `input-integrity.log`, `unpack.log`, `requires-initial.log`; self-review cuối kiểm lại input và contracts.

| Input | SHA-256 |
|---|---|
| `sources.tar` | `8142598d5740e6a649bc9cff1eaf075a10d57d6adeee56a8854c585d39698ee1` |
| `facts.json` | `d56c36d6f3fa8404d1925b753237e8a77620ba97747030eaf3cde4f56b5fa979` |
| `contracts.json` | `752817f4ed18d1bfab7aad9010d9c8837ca7e038043a82b5cf70731fa322a155` |
| `EXECUTION.md` | `4f669141690a77e43b158b7203219e61edefbf3dc70d0ed758156605ec8e88f3` |
| D4 frozen SPEC | `b821fd8c7f2ccbbeac1fb4eaf476de74b5921614fcfa00a383c19bf854675aff` |
| `tests/npc5/fixtures/nk1l/recipe.json` | `a4d626a3367fb208d6bd71dc7fc8b19f44bada5ea5afda4ad0fbb911c83b97d8` |

Runtime/test/fixture output hashes đầy đủ nằm trong `$E/output-hashes.json`; hai clean export có source/tool hashes trong `clean-compare.json`. Không có output nhị phân nào trong patch.

## A1 — Test mới, BASE và mutants

Lệnh cuối: `timeout 600s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/npc5/nk1l.test.mjs` → **exit 0, 33 pass / 0 fail / 0 skip / 0 TODO**, `tests-final.log/.exit`. Test chạy chỉ với JSON committed và buffers GLB/KTX/PNG tự dựng trong RAM; không đọc attachments/jobs-out/assets-storage/network/Chromium. Bốn Provides được dùng trực tiếp qua behavior: canonical D4 lookup/palette, acquisition/decode/ref/budget, renderer lifecycle/merge/rig và policy/caps.

Test phủ đủ 80 canonical binding; hai công thức màu; merge skinned GLB thực rất nhỏ; remap joint, UV/morph; L0/L1/proxy; biên/hysteresis/cap; reversed A/B và rapid release/reacquire; pending Hero cap loss; thiếu buffer/hash/KTX/PNG lỗi; 404/retry; union transition; dispose hai lần và thứ tự asset-before-actor; header transfer; BH/prop2/socket/helmet/hold lỗi, prop có transform khác identity payload look thứ hai và BH đo grip sau right-hold. Đây là dữ liệu tổng hợp, không chứng nhận kit đầy đủ.

Detached `/work/base` ở đúng BASE, deps cùng bản. Chỉ chép **test cuối và fixture JSON**; không chép implementation. Cùng lệnh → **exit 1, 1 assertion FEATURE, 0 skip**, `base-feature.log/.exit`:

```text
FEATURE NK1l: renderer must resolve a D4 look and produce PackedTint colours
AssertionError [ERR_ASSERTION] (actual false, expected true)
```

Không dùng lỗi import/loader/fixture làm bằng chứng. `base-proof.json` lưu HEAD, test/fixture hash và xác nhận không có `js/npc5` trên BASE.

`timeout 120s node "$E/mutation_check.mjs"` → **exit 0**, cả 4 mutant bị test đánh đỏ (mỗi mutant exit 1): resident `+1`, resident dùng `<` thay `<=`, payload `+1`, bỏ kiểm file hash. Mutant cuối có GLB hợp cấu trúc chỉ đổi byte vertex. `mutation-check.json`, `mutant-*.log/.exit` lưu assertion và hash, xác nhận restore nguồn gốc.

## A2 — Test chọn lọc

Lệnh: `timeout 1200s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run`. Không chạy toàn suite/`--full`.

Lượt trước hoàn tất: **exit 1**, `TEST_SELECT pass=859 fail=2 files=51 ms=327794 skip=17` (`test-select.log/.exit`). Lượt cuối sau code/test/docs/append KNOWLEDGE: **exit 1**, `TEST_SELECT pass=881 fail=2 files=52 ms=302117 skip=17` (`test-select-final.log/.exit`).

Hai failure kế thừa đã tái hiện cùng tên/nguyên nhân trên detached BASE (`base-inherited.log/.exit`, exit 1):

1. `E10 every pinned Git, host or box input declares its environment contract` (`tests/e10_hermetic_census.test.mjs`).
2. `XB2a static isolation: only admitted kit clients, pure workers, brands and allowlist` (`tests/gfx_xb2a_provides.test.mjs`): `js/gfx/street/input.js -> js/gfx/kits/plan.js`.

Không sửa phần của owner khác. So tên failure cuối được ghi ở `selector-comparison.json`; không tính lỗi kế thừa thành test xanh.

## A3 — Source check, browser và diag

`timeout 180s node tools/npc5/check_kit.mjs --mode source --input content/v2/npc5/source_contract.json --out "$E/source-check.json"` → **exit 0**, 80 bindings/19 SVG, attestation **source-ingestion**; không phải chứng nhận bundle/asset sản xuất.

Chỉ **một process Chromium, một context/page**, qua evidence copy của `/opt/box/game-shot.mjs`, dùng lại cho world, synthetic shader và diag. Adapter/source hash/diff ở `game-shot-adapter-receipt.json`, `diag-adapter-receipt.json`. Ảnh `synthetic-final.png` là quad màu thủ tục; `world-final.png` đã vào game và đã được xem. Game-shot exit 0: 0 pageerror, 0 same-origin JS/GLB failure cuối, 0 GLB lỗi lần cuối, ảnh không rỗng; có 1 console404 favicon và các request bị abort chủ động được giữ nguyên trong summary. Không nhận là zero console error.

`timeout 900s node "$E/npc5_smoke.mjs" --mode renderer --diag` → **exit 1 do diag**, phần shader `ok:true`, 9 capture cases. Lambert/Standard/Physical × hai format compile và đọc pixel thật; slot đổi làm pixel đổi, pattern ink, rain/fake light ảnh hưởng màu và T2 reflective night cho `[64,64,64,255]` so với T1 `[0,0,0,255]`. Mỗi sky/light/weather/actors hook đúng một lần, hook/cache key trước đó còn nguyên, `isActorMaterial:false`; late registerActorPatch ném lỗi như hợp đồng. Test riêng trong cùng phiên có hai material khác nhau share **1 program** (`program-sharing.json`). Fixture renderer trong phiên cho L0=2 call/4 tris, L1=1/2, proxy=1/4.

`timeout 180s node` chạy nguyên assertions của `tools/diag.mjs` qua launch-boundary-only adapter, mượn đúng page/context → **exit 1**: `audit/herokit_keep_v1.json` vắng ở working tree và cả Git BASE. Không dựng keep hash thay thế. World/traffic assertions còn lại không báo lỗi trong log; nguyên diag vẫn FAIL. Evidence `diag.log/.exit`, `diag-world.json`, `diag-adapter-receipt.json`.

GPU được báo thật: `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`, world `__hp.tier=1`; synthetic `device tier=0`, chủ động thử material tier1/2/3. CPU này chỉ chứng nhận chức năng, không FPS/frame time/perf/VRAM/GPU hay phong cách cuối.

Sau khi browser đóng, loader/ref accounting/rig/default surface, cap cancellation cả hai thứ tự slot, cold payload look sau, BH sau right-hold và shader cone emission-only được sửa thêm. Lần gọi lại smoke exit 1/ECONNREFUSED (`renderer-check-repeat.log/.exit`); không mở browser thứ hai. **Không có final runtime browser pass.** `timeout 120s node --import ./tests/net/register.mjs "$E/shader_equivalence.mjs"` → **exit 1**: 6/6 vertex và 2/6 fragment (Lambert) còn byte-identical với pixel evidence trước. Bốn fragment T2/T3 chỉ khác nhánh chọn emission thay tổng PBR cho cone, để loại specular khỏi emissive-only flashlight; `expectedDeltaOnly:true` qua XB4 installer thật (`shader-equivalence.json`). Nhánh shader cuối này chưa compile/đọc pixel trong Chromium. Không dùng so sánh sinh shader thay runtime replay cuối.

## A4 — Hai export sạch và số đo tổng hợp

`timeout 120s node "$E/prepare_smoke.mjs"` → exit 0, hai thư mục export mới `clean1/clean2`; seed 17, order variant full/lite → LOD l0/l1/hero/proxy → body/head, Node v24.21.0. Sáu GLB/KTX2/PNG đầu ra trùng byte giữa hai lần; source/tool hashes và tất cả digest ở `clean-compare.json`.

| Output thủ tục rất nhỏ | SHA-256 (cả hai run) |
|---|---|
| `fixture.glb` / `fixture/envelope.glb` | `4ef5bc608b88caf486183d3b6a179db9e430c5f11c0e43e24682d05e996cae46` |
| `fixture.ktx2` | `85f95d05fcbc918ab5f9d13b9b1833910c2f32ad832405b191e9006148c004a2` |
| `fixture.png` | `ac308cdc947fb054538666cfd4a0c92c3fab0d5dd51083c0e8eae204aed8c645` |
| `fixture/head.glb` | `9ee046907c513ec80d09a57304ed132b942f672aa0d189ba5ecc282831cfb191` |
| `fixture/proxy.glb` | `4d3cd71006d4d3fc78648165b8b19f26c2555a705728e33857f82fdbf97b1fc3` |

`timeout 120s node --import ./tests/net/register.mjs "$E/measure_fixture.mjs"` → exit 0, `fixture-metrics.json`:

| Tier | Payload đầu (raw bytes) | Peak texture allocated/reserved | Hero cao nhất | Dispose cuối |
|---|---:|---:|---:|---|
| 0 | 10,792 | 5,012 | 0 | resident/geometry/pending=0; scene children=0 |
| 1 | 5,568 | 5,908 | 1,792 bytes | như trên |
| 2 | 5,568 | 5,908 | 1,792 bytes | như trên |
| 3 | 5,568 | 5,908 | 1,792 bytes | như trên |

Texture mask chỉ 20 bytes; bảng có cả bone/morph reservations và transition. L0 2 call/4 synthetic tris, L1 1/2, proxy 1/4, Hero mẫu 2/4 (không phải topology 5–8 call sản xuất). Transfer của fixture bằng body size, `transferPayloadEstimated:true`. Đây là số đo allocation/functional topology của fixture; không ngoại suy thành resident/payload thế giới hoặc nhận diện silhouette ở 30 m.

## Gate cuối và bàn giao

Self-review liệt kê từng Work/A1–A4 tại `$E/self_review.md`; requires/provides, brand scanner toàn repo so BASE, scanner changed-file dùng export thật không exemption, allowlist/EOF/input/cleanup và acceptance receipt được lưu cạnh nó. Provides 4/4 và Requires 8/8 exit 0; input8/8 nguyên vẹn. Brand CLI exit1 ở cả BASE/candidate: đúng2hit kế thừa,0stale,0hit mới; changed-file scanner dùng export thật exit0, không exemption. Scope audit exit0: đúng10tệp, prefix KNOWLEDGE2.762.601byte nguyên vẹn, chỉ thêm mục NK1l ở EOF,0browser process còn chạy. Acceptance sau commit được lưu ở `accept-check.log/.exit/.json`; PARTIAL không có nghĩa các gate thiếu đã đạt. Chỉ 5 source production + test/JSON + 2 docs + append KNOWLEDGE; không binary/code-branch asset, sửa pin, shared tool, gfx/actors, N1/npc4/player/server/world hay API Activities/Board/fishing/kite.

Owner gate kế thừa cần cung cấp immutable herokit keep và chữa census/isolation trong scope riêng. Các atlas proxy hướng/khung và signature 30m phải được producer/follow-up chứng minh trên output thật; fixture chỉ có body/head quad, chưa chứng minh chọn hướng/khung impostor sản xuất. NK1l follow-up cần giữ cùng browser tới sau thay đổi cuối và replay loader/rig/lifecycle cùng shader cone emission-only trên code cuối. NK1k/producer cần bundle thực (hero/proxy/packed PartTint metadata, signature giữ khi drop); không yêu cầu output tương lai tồn tại để chạy thư viện/test này. NK1o sở hữu nhận diện 80 look trên điện thoại; NK1p đo resident/payload/regression và GPU thật. Các source/body receipts không thay thế asset acceptance; các vấn đề hair/UV/material upstream được giữ theo báo cáo owner. Chưa mở NPC5 runtime/game flag hoặc cổng NK1-ON.

Meshy: 0 credits of 1,878 (resets 24/11). Reason: kit parts must share the N1 24-joint skin, the A12 garment topology/UVs and the PackedTint masks; Meshy returns unrigged meshes with arbitrary topology and baked colour, unusable for class A/B, hair or overlays; hats/props are simple D4-dimensioned solids built procedurally. Any later Meshy use needs a new approach with a per-part credit estimate.

STATUS: PARTIAL: diag thiếu herokit keep kế thừa; selector còn lỗi nền; runtime loader/rig và shader emission cuối chưa được replay/compile trong phiên Chromium duy nhất.
