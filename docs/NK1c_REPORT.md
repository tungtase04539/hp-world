# NK1c — Deterministic PackedTint class-A masks and face-layer baker

Ngày chạy: 2026-11-08, hộp Linux x64 / Node v24.21.0, giới hạn cgroup 4 CPU và 6.656 MiB. BASE thực là `42bee4f006e31c9813c5a17f39f1d3f3a8ee054b` (root snapshot noibo trong hộp); facts của gói nhập ghi noibo `72d309a12bb1659b97dc8eb5e8b391a2a6115404`, pin `50c4ff4912ca9628497000cc06d615891e62acff`. Không suy ra lịch sử Git bị lược khỏi hộp. Bằng chứng: `/work/evidence/nk1c/`.

Kết quả là hai module ngoại tuyến, test và kế hoạch chia atlas. Trạng thái **PARTIAL**: chức năng được kiểm đã đạt; màu HC5 chính xác và chi tiết màu cố định G18/F07 còn thiếu, swatch hair/overlay/prop còn chờ ánh xạ hình học của owner, selector có lỗi nền E10. Chưa chứng nhận kit hoàn chỉnh, nhận diện hoặc ngân sách thực.

## Đầu vào, hợp đồng và khả năng tái tạo

Đã đọc primer trước khi khảo sát mã, `EXECUTION.md`, facts, CLAUDE/KNOWLEDGE, toàn bộ 19 quy tắc garment và biến thể giới trong D4; định vị `readModel`, `rasterUV`, accessor và clothing split A12 bằng symbol trên BASE. Requires đều có thật. Nguồn tham chiếu là hợp đồng NK1a và N1 hiện tại; không lấy hình học đời cũ. `sources.tar` được mở bằng trình kiểm manifest/path/hash đi kèm, không giải nén evidence archive.

| Đầu vào | SHA-256 |
|---|---|
| Gói `SHA256SUMS` | `bb64bc0e72b2b42893ace36e03cf83c552312f46bfab5345010210ff405f266c` |
| Input `MANIFEST.json` | `6d7ec73a40cbfaa25c1149af6cfae957e2099019ce0e986dd7654c31f74d1441` |
| D4 SPEC | `b821fd8c7f2ccbbeac1fb4eaf476de74b5921614fcfa00a383c19bf854675aff` |
| D4 kit | `fc40de2057d57467e5ff21c4cd5898564948ba031894178fe0253f72741395cd` |
| D4 looks | `679944ba6a236390ae28fd307b71ce63862bc0d547344afe58b2fa421ad47a21` |
| N1 shared male | `b77c7ff2fb3088f6d49a93895fb385cd86e5811aa58870c565a5188c3160a082` |
| N1 shared female | `a7d606b256aaee7280dfca5963e5d0bb84a63d0909588d7d2268a465fa759cda` |
| `source_contract.json`, byte gốc | `c927007dcd66eba138f99e6461642b514c96796841b9b94c4dafed5a2a2041e1` |
| Hợp đồng canonical JSON dùng trong receipt | `a3703da669d410dc804ac56ed9551ff446f703d69b89d6bdfb18e54b284c06e4` |
| Baker cuối | `25706cb45737d1b0c222b78aa88619ebd85708b75a5cb0be78c444bfcf4895c1` |
| Face module cuối | `46890a77ffaa698432a4adabd5ff14cdeeceb3fce06ea349f991123ab1cfaec9` |

`versions.json` ghi Git/V8/zlib, hash tool/codec/upstream; số CPU/RAM host-visible tách khỏi cgroup. Catalogue ghi seed23, thứ tự sex M/F, garment D4, variant, footwear, face key, part; tool hash chuẩn hóa CRLF→LF, đường dẫn output tương đối, không timestamp/random/đường dẫn máy. PNG dùng fixed-Huffman DEFLATE tự định nghĩa cùng CRC/zlib framing chuẩn, tránh heuristic nén phụ thuộc phiên bản hệ điều hành. Chưa thực thi Windows CI; chỉ có bằng chứng hai clean build Linux cùng byte.

## Phần đã triển khai và đo

`tools/npc5/bake_masks.mjs` export `bakeMasks({sources,d4,out})`; sources nhận root N1 hoặc `{M,F}` bytes/path để dùng UV v2 thật khi có. `tools/npc5/face_layers.mjs` export `faceLayers(...)`. Import hai module không đọc/ghi tệp, không fetch hoặc khởi chạy tool. IO của baker inject được; meshopt decoder chỉ nạp khi geometry có extension. Chỉ giải mã geometry, không giải mã ảnh, không native module, không import wrapper `n2_split` nạp native.

Accessor xử lý little-endian, byteOffset, byteStride, normalized weights, U16 joints, meshopt; raster dùng pixel centre, glTF UV không lật, barycentric bind-space. Frame lấy joint origin mét từ inverse bind, thay vì nhầm translation của rig với mét. Trên pin thật: nam cao1,750000044m, nữ1,630000045m, mỗi sex24 joints. Fixture nhỏ nam/nữ có UV khác nhau và inverse binds ghim; thêm18 tam giác N1 thật mỗi sex trong JSON, giữ chỉ số nguồn/hash/POSITION/NORMAL/UV/JOINTS/WEIGHTS. Test tạo GLB trong RAM và sample hai phía sleeve/boot/shorts, không đọc blob ngoài repo.

Garment gồm G01–G19 theo sex hợp lệ; G04 untucked, G09 tied với under-tee G01 tới0,52H, G10 short, trousers rolled đang dùng; G06 nữ dài/nam ngắn; G14 nam shirt/waistcoat/slacks, nữ base skirt; class-B base paint G13/G14/G15/G19. Trim được kiểm quanh mép25mm cổ,30/35mm bo tay theo từng đoạn xương,22mm nẹp,8mm piping,35mm belt,50mm reflective và cúc bếp2×4. F01/F02/F08 giữ quai và da hở, các dòng giày/ủng theo0,035/0,07/0,16H. Các swatch không chứng minh hình học class-B đã tồn tại.

| Sản phẩm cuối | Số lượng/kích thước |
|---|---|
| Variant garment/sex | 42;9 footwear mỗi variant |
| Garment mask | 378 Hero1024² +378 lite512²; RGBA top/bottom/trim/foot |
| Luma garment | 42 Hero R8 +42 lite R8 +2 shared per-sex R8; Hero có seam/pocket/button detail thủ tục |
| Face | 36 tổ hợp preset/BR/AG/FH/MK dùng bởi80 hàng; mỗi tổ hợp512² PartTint +512² diagnostic BR/AG/FH/MK |
| Hair/overlay/prop | 52 hair gồm26 HC5;26 overlay;69 prop;512²/512²/256², miền UV swatch được ghi rõ |
| Pattern | 1 page512² gồm6 ô,4 mip phụ; PT0 bypass, PT6 chỉ đổi luma |
| Packed recipes | 14 generic per-sex +17 theo heightM cho19 hàng có hoa văn |
| Plan partition | 378 JSON.zlib +PROOF +ATLAS_PLAN |
| Tổng | 1.480 tệp,1.097 PNG,1.057 texture records;0 GLB,0 KTX |

Audit ảnh độc lập đọc CRC/inflate mọi PNG và hash1.477 sản phẩm có trong catalogue:495.452.160 pixel garment, tổng kênh tối đa255, skin byte nhỏ nhất0;36.438.016 pixel PartTint có RGB sum≤255. Có31.353.189 pixel alpha footwear khác0; luma PartTint78–204. Có91 ảnh R8 và1.006 RGBA; không sRGB/gAMA/iCCP hoặc JPEG. Garment alpha là trọng số giày, PartTint alpha là luma. Màu palette sRGB chuyển sang linear đúng một lần; mask/luma luôn linear. Luma0,5 trong công thức khôi phục token chính xác; R8 byte128 có sai số gain1/255, được ghi trong catalogue và test.

Face là thủ tục gốc: lip10/iris11/skin3, BR và FH đều slot4; F không có facial hair. Dùng đúng6 skin token và7 hair token. Tuổi áp cả tay; full build có hai tổ hợp AG4 nam,7.168 pixel tay có tuổi trong33.140 pixel tay. Full build không tạo combo nữ AG4 không dùng; test hermetic rasterize AG4 cho cả nam/nữ và so với AG0/AG1. Toàn bộ15 combo nữ có FH pixels=0. Hình xem trước CPU tại `previews/tint.png` chỉ kiểm căn UV/tay áo/mặt trên N1 v1, không là ảnh game v2 hay chứng nhận nhận diện.

Pattern pitch PT1–PT5 là18/12/25/20/8mm, dominant-axis object projection rồi áp root physicalScale; PT6 không dùng slot12. Mỗi ô128 interior+16 gutter, mip0–4 dựng độc lập và clamp trước khi gutter mất. Hai recipe PT2 thật M1,68m/F1,56m được oracle độc lập kiểm41.020/40.544 texel theo world pitch12mm (`pattern-pitch-audit.json`); generic preview không được dùng thay recipe height-specific. Test cũng kiểm PT0, PT6, root scale, gutters và linear reconstruction.

## Khả thi atlas và bàn giao NK1k

Hero giữ nguyên GarmentTint hai ảnh. `partitionTint` và `clipTriangleToRect` cung cấp partition có `aSlot` hằng, tối đa4 slot/phần, RGB weights+luma A. Fixture trộn top/bottom/trim/foot/skin/pattern trên các patch riêng; PartTint tái dựng cùng palette với sai số≤1e−12. Cell chưa tách có support>4 bị từ chối, không bỏ skin/alpha/pattern. UV clipping giữ barycentric để chuyển POSITION/NORMAL/JOINTS/WEIGHTS; test kiểm barycentric/rect. Các run descriptor ghi mỗi hàng texel và semantic part; owner phải cắt mọi tam giác giao rect, kể cả tam giác dưới kích thước texel, rồi refine classifier và nhân bản boundary vertices.

Mỗi garment/foot plan dùng fold/AO dùng chung, solid part lặp palette slot trong `aSlot`, top dùng0/12; `textureByLook` chọn recipe giữ đúng pitch theo height. Page A2048² có51/64 ô256² (224 interior+16 gutter), còn13 ô:19 recipe cư trú gồm2 solid+17 height-specific,26 overlay và6 **reservation** class-B. Full RGBA8 mip chain của page A là22.369.620 byte, không cấp thêm full-page luma. 14 generic source recipe là preview thiết kế, không cộng thêm vào cư trú cùng19 recipe thực. Capacity test dựng mip của các slot tới mức4 với gutter cuối1pixel.

Đây là plan texture capacity page A, chưa phải atlas L0/L1 thực. NK1k còn cắt/remap/pack source surfaces, dựng mip riêng từng slot và kiểm quantization/boundary/pattern ở mesh thật; class-B reservations cần texture/geometry của owner. Mixed page C T0/T1, tổng triangles/draw/resident/payload và cache/transition thuộc NK1k/NK1p; không lấy source PNG tổng làm bằng chứng ngân sách game.

## Lệnh, exit và lỗi nền

Mọi lệnh dài dùng timeout; build thực dùng900s mỗi lần, phân bổ hai lần sạch; selector1200s, test600s, audit120/180s. Không chạy toàn suite hoặc `--full`, không npm/pip install, không Meshy/network/sub-agent. Initial integrity/unpack/requires đều exit0 (`input-integrity.log`, `unpack.log`, `requires-initial.log`).

```sh
# A1, CI hermetic
 timeout 600s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/npc5/nk1c.test.mjs
# A2
 timeout 1200s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run
# A3/A4, hai out mới khác nhau
 timeout 900s node tools/npc5/bake_masks.mjs --sources /work/evidence/nk1c/source/n1 --d4 /work/evidence/nk1c/source/D4 --out /work/evidence/nk1c/bake
 timeout 900s node tools/npc5/bake_masks.mjs --sources /work/evidence/nk1c/source/n1 --d4 /work/evidence/nk1c/source/D4 --out /work/evidence/nk1c/bake-repeat
 timeout 120s node tools/npc5/check_kit.mjs --mode family --input /work/evidence/nk1c/bake/MANIFEST.json --out /work/evidence/nk1c/bake-check.json
```

| Kiểm tra | Kết quả/bằng chứng |
|---|---|
| A1 final | exit0;21 tests:20 pass,0 fail, đúng1 host skip (`test-final.log`) |
| A1 host bật rõ | exit0;21 pass,0 skip; pin thật+full products qua adapter (`test-host.log`, `host-audit.json`) |
| A1 untouched BASE | chỉ copy test cuối+5 JSON, bộ dependency cấp sẵn giống nhau (838 tệp server khớp byte); exit1,1 FEATURE assertion fail,0 skip; không loader/fixture error (`base-test.log`, input hashes/status, `base-deps-audit.json`) |
| Mutants | sleeve-end0,42→0,46 và sRGB-decode weights bị cùng oracle từ chối; nằm trong test final |
| A2 selector, gồm docs/KNOWLEDGE cuối | exit1: `TEST_SELECT pass=693 fail=1 files=22 ms=209895 skip=16` |
| A3/A4 hai clean build | exit0 cả hai;279s+273s;1.480/1.480 tệp cùng byte,156.834.345 byte/bản (`compare-final.json`) |
| A3 check trực tiếp gốc repo | exit1,15 MISSING_FILE; CLI cũ resolve receipt theo cwd (`check-direct.log`, `bake-check-direct.json`) |
| A3 check evidence mirror | exit0,0 lỗi,`family-subset`,34.602.993 declaredTextureBytes,profiles0 (`check-final.log`, `bake-check.json`) |
| Audit sản phẩm | exit0;all PNG/hash/source/face/partition; `image-audit.json`, `host-audit.json`, `product-metrics.json` |

Lỗi selector duy nhất: `E10 every pinned Git, host or box input declares its environment contract`, `tests/e10_hermetic_census.test.mjs`;11 đầu vào cũ giống hệt khi chạy trên BASE (`base-inherited-test.log`, `regression-compare.json`). Không sửa owner E10 hoặc thêm skip. Các fail phát triển trước sửa được giữ trong evidence, không dùng thay kết quả cuối.

Validator mirror ở `/work/evidence/nk1c/check-root` chứa nguyên byte `check_kit.mjs`, nguồn hợp đồng/tham chiếu và15 ảnh thực được manifest chọn. Hash validator khớp repo; chạy CLI nguyên bản từ cwd mirror, không sửa validator hoặc ghi ảnh vào repo. Manifest ghi rõ family-subset15 texture; catalogue và audit riêng kiểm toàn bộ1.097 PNG. Đây không phải receipt giả cho asset hoặc phần geometry còn thiếu.

Output hash bản cuối: `CATALOGUE.json` = `53a20ddc2702ec96e2a1553c3e2aa3125c303f8189b478183ab13922c8f81891`; `MANIFEST.json` = `41ea7777105099a2095e102b94171fb5ad12a62b7836603856ae819df4960ac1`; `SHA256SUMS` = `865477baae4e65b39fa511cc018f62f2d380c80bb4e22489a0dbce6b0306c841`. Hash từng sản phẩm, tool/order/seed nằm trong output và `compare-final.json`; bản trước sửa nằm riêng `previous-builds/`, `before-trim/`, `before-height/`.

## Giới hạn cần tiếp tục

1. HC5:45% sợi được đánh dấu chính xác117.965/262.144 pixel, nhưng màu đích `#9A9590` từ slot4 `#55504C` cần linear gain[3,5572;3,7465;3,8590], vượt1,6 và không chung tỷ lệ. Output clamp chỉ tới`#6A645F`, ghi `exactTargetReachable:false`; D4/shader owner cần quyết định biểu diễn. Không tự thêm palette slot hoặc thay shader ngoài allowlist.
2. G18 buckle c-steel và F07 sole trắng cố định chưa được bảo toàn bằng bốn garment weights/palette đã gán. Mask garment/foot có thật; chi tiết cố định còn thiếu, cần D4/geometry/shader owner giải quyết.
3. Hair/overlay/69 prop có swatch thủ tục và miền UV rõ, chưa có mesh owner để chứng minh surface mapping. Không coi source/placeholder receipt là asset đầy đủ. Không thêm thiết kế prop vượt69.
4. Windows CI chưa chạy; full-v2 body chưa có trong inputs nên kiểm pin N1 theo yêu cầu. Atlas remap/pack, all-tier resident/payload/regression và nhận diện còn thuộc NK1k/NK1o/NK1p. Không có kết luận FPS/GPU/recognition/ownerLook.
5. A2 có lỗi nền E10 và A3 cwd trực tiếp chưa đạt, đã tách bằng chứng/adapter ở trên. Các lỗi/giới hạn này ngăn GO.

Không thay render/world/runtime, không khởi động browser; điều kiện diag cùng browser không phát sinh. Activities, Board host API v1, fishing/kite hold split, N1/player và các owner khác không có diff. Binary/QA/log chỉ ở evidence; nguồn/test/JSON/report và phần NK1c nối EOF KNOWLEDGE được commit. Self-review cuối liệt kê từng Work/A1–A4 PASS/FAIL, Requires/Provides, brand scan BASE/final, allowlist/EOF, integrity và cleanup tại `self_review.md`. Không push/deploy.

Meshy: 0 credits of 1,878 (resets 24/11). Reason: kit parts must share the N1 24-joint skin, the A12 garment topology/UVs and the PackedTint masks; Meshy returns unrigged meshes with arbitrary topology and baked colour, unusable for class A/B, hair or overlays; hats/props are simple D4-dimensioned solids built procedurally. Any later Meshy use needs a new approach with a per-part credit estimate.

STATUS: PARTIAL: HC5 chính xác; màu cố định G18/F07; ánh xạ swatch lên mesh owner và đóng atlas; Windows/full-v2/nhận diện/ngân sách thực; lỗi nền E10 và cwd validator trực tiếp.
