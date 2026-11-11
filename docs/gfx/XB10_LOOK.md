# XB10 round 1 — XB10bJ P3 stop (2026-11-11 UTC)

Base `24f359661f58b439b5de0490fec3f978458bd0c8`. Bảng P1–P6 mới được áp dụng; không dừng vì STATUS
lịch sử. Exact browser P3 có pass 3–8 đều 0 trước drive, planning=true,
ready=false, failure=null; owner XB5b. Registry/regeneration/runtime binding
chưa triển khai theo stop rule. Evidence p3-verdict.json và p3/summary.json
ở `/work/evidence/xb10b/`; docs/XB10b_REPORT.md ghi kết quả đầy đủ.

## Sections

Inventory CLI dưới đây đọc từ generator trên base hiện tại; **chưa phải
registered argv** của overlay. Pointer lists chưa định nghĩa: không có
prefix nào được cấp quyền override trong lượt dừng này. Không tạo copied
numeric values, bindings[] hoặc source override. Round 1 tiếp theo vẫn
phải overrides=[] và defects chỉ chứa reproducer/evidence.

| Section / owner | Source | CLI trên base | Runtime output |
| --- | --- | --- | --- |
| lut / X0dB | XD6 look JSON | tools/gfx/build_luts.mjs --in <file> --out js/gfx/lut_data.js | js/gfx/lut_data.js |
| sky / XB4a | XD6 look JSON | tools/gfx/xb4a_data.mjs --source <file> | js/gfx/sky/sky_data.js |
| light / XB4c | XD6 look JSON | tools/gfx/xb4c_data.mjs --input <file> | js/gfx/light/light_data.js |
| weather / XB4d | XD6 look JSON | tools/gfx/xb4d_data.mjs --input <file> | js/gfx/weather/weather_data.js |
| veg, surfaces / XB6 | Tám canonical source dưới đây | tools/gfx/xb6_data.mjs | js/gfx/veg/veg_data.js; js/gfx/surfaces/surface_data.js |
| street / XB5 | Ba canonical source dưới đây | tools/gfx/street_rules.mjs --in content/gfx | js/gfx/street/street_data.js |
| actors / XB7 | Raw manifest/README; XD1 lamps/tokens/SPEC; XD6 look/SPEC | tools/gfx/build_actor_look.mjs --in <XB7 layout> | js/gfx/actors/look_data.js |
| materials_render / XB3, XB10 | content/gfx/materials.json /render | runtime mode, chưa bind | js/gfx/look_data.js chưa có |

xb6_data đọc đủ tám canonical input và phát hai module cùng invocation.
street_rules còn phát ba normalized content file; khi triển khai phải giữ
chúng trong mirror. Tất cả shared physical source overlay phải áp trước
mọi generator; --section cần full shared-generator closure. Không có
behavioral proof cho các contract này trong lượt P3 stop.

## Source hashes

Hash mới của lượt J nằm trong source-inventory.json; attach-sources.json
đối chiếu SOURCE_MAP. Các đường dẫn DESIGN dưới đây là đích staging được
chỉ định, chưa được tạo trong repo.

| Repo source sau staging | Attach alias | SHA-256 |
| --- | --- | --- |
| content/gfx/design_src/XD1/data/lamps.json | XD1/data/lamps.json | 3c1fd2366e66a647105dd10d900aa855c40d6ba6f1ff7f940d50efcc034475d0 |
| content/gfx/design_src/XD1/data/materials_tokens.json | XD1/data/materials_tk.json | 825e24c0db660e4823eb4e814eb5a3c80125d9a29fbf5eb8cf718907d4757613 |
| content/gfx/design_src/XD1/SPEC.md | XD1/SPEC.md | ca12263165567511354fd2e6b0b1221fba09d9f476638f5cff6011e4ab64f527 |
| content/gfx/design_src/XD6/data/xd6_look.json | XD6/data/xd6_look.json | 6a4d4fe5e398b36c9faaf5f5b3a5bcaec44c343196a11aa6aac131d38add37b6 |
| content/gfx/design_src/XD6/SPEC.md | XD6/SPEC.md | c7b6e9bf5a162602d4411c1310b86b83324aa3e9d0dc14ba81b82258a2d942fa |

Raw XB7 `MANIFEST.json` SHA-256
`8681f47c82998da72b154cdfed2acf30a7e06e4eabd50420502f9f9b07cb4a13`,
README.txt `6dd040081c7ef2dd886d92ee0ccc40af113aa66321f1d1fff53c2fedb7f0637e`.
Actor generator --check exit 0, `XB7 generated data matches`; không nhận
đây là identity của toàn overlay hoặc hai independent generations.

Khi gate mở, cp đúng hai metadata vào tests/fixtures/gfx_xb10b/XB7/;
năm alias khác lấy từ DESIGN paths đúng SHA trên. Không rewrite manifest
hoặc đổi thứ tự key, không đặt metadata trong design_src/XB7 hoặc attach
XB10b-in. Actor parse tokens/SPEC/XD6 look, đồng thời đọc những file khác
để kiểm manifest/provenance; không bỏ shared XD6 khỏi source inventory.

Canonical sources giữ nguyên tại chỗ:

| Source | SHA-256 |
| --- | --- |
| content/gfx/veg/seasons.json | edfd3567dda7ffb63bc3657a363f1f9e6e432b26e6091a49a19392e3c4381f87 |
| content/gfx/veg/species.json | 3dc961106099fcce521d40f3ecc243555d639e870e07359ee48285ce1523e63b |
| content/gfx/veg/leaf_light.json | 62eb3d2205b1d44ece06beda0a240c817b286f887c8333aebddcd42cd6257c66 |
| content/gfx/veg/understory.json | 3d4d9e243655b0890e975520be2eea7f20eb7cb47f6c5b056b7973035c45386c |
| content/gfx/veg/atlas_layout.json | 4facc1b63232feaa165e647219eb229f64961dd09112b838b80a8d09722fd494 |
| content/gfx/surfaces/xd1_ground_water.json | 35cafa7999580d4b9fa1297c98bd1f40adb99f8d877208643287b8d72c688745 |
| content/gfx/surfaces/xd6_wet.json | 3fdc658a81fa32d13cec39853939bfd7cf242ff6b345b52ae0eaafeef6686564 |
| content/gfx/surfaces/xd5_ground.json | 496874bcd8cde58eca196c51e7b730856bf01bde5faba4f451a0813a03dd980e |
| content/gfx/street_kit.json | cd5197b6507ad2d82d4c01e5f180f60ac04a2f2b6a897aeb5e04509a1bc9e89d |
| content/gfx/street_rules.json | 60aa1afd8bee51e6d0d266ff7d96b85fc570a8a08bc8d2d81eede79c757411b7 |
| content/gfx/sign_system.json | 464335ead546a49da31475d35c1cb3c6bc54e055da1f0ca1223303317b582b8b |
| content/gfx/materials.json | 2ca5ba38c7fb27263f2addc3a5e8a5c19cc992db1a5223e8eac8f334e0564564 |

## Generator và output identity

Hash base mới; chưa regenerate (ngoại trừ owner actor --check chỉ so byte).
Không có thay đổi generator/output và không nhận identity toàn bộ đạt.

| File | SHA-256 |
| --- | --- |
| tools/gfx/build_luts.mjs | 5a69a995a3568d64512c2f1c01a983ee8574fef6b0f7e81182dd23de0a33bd31 |
| tools/gfx/xb4a_data.mjs | 1c59bac3033a1d29b0898015e908b21f172f43cd0d41ff5e7594658ebd0aabe5 |
| tools/gfx/xb4c_data.mjs | fb4bdee2ee67fb5e3000eedfc187d511c6be7bdaadf795c7d89e81520a481f84 |
| tools/gfx/xb4d_data.mjs | eb425a35d0d5eaeb843ec3e1e81044a7b8539d1dc2f74615c29815a94b5c3f82 |
| tools/gfx/xb6_data.mjs | 38eb70343d96e7dd6d93dd45b37976962be6ff5b9f2476c6675c4a56cf7c9172 |
| tools/gfx/street_rules.mjs | cf813c87705841250fd269999cc1ee119bda952af47e2a9f9bac0609b7652f9b |
| tools/gfx/build_actor_look.mjs | 1f3e3c9bb125e932b3b5cf2d8910f101e831f7daf59d5761d2f96af0d8126275 |
| js/gfx/lut_data.js | 91cec2c75c2aa08235fe1b5212951feff3ee5826db1d3f903ceff35735c601e7 |
| js/gfx/sky/sky_data.js | f1e87bc44fbe3aa477c42a8c8823cf12ce4e420ec7feea706700b6298b534d4a |
| js/gfx/light/light_data.js | 7716a9b54563c6251a10ca7615493f8cbde91250575bf902beecacebe1befe47 |
| js/gfx/weather/weather_data.js | be36ccd028cdf7760b30de9830d30409211e648a2cf0c50ae81179641e9cf019 |
| js/gfx/veg/veg_data.js | 5e424e585378b513d19247a1f814bfbf7c09ca06e6bf35aec119b5480ad5a499 |
| js/gfx/surfaces/surface_data.js | a2f82d56aa1b98a645647e49dd96e0dd1cc588bf0c7e28f7e0973a86c3d467d8 |
| js/gfx/street/street_data.js | 802cfb564b90b9576f1fb8957a7b824f8f45aad5df979ced6a9e5f43d692e693 |
| js/gfx/actors/look_data.js | d98069f56e479fc84789dc11cc5e3d228761a7784843e8cde576e9e43ee2be3a |

## Defects, camera và membership

Không sửa defect/camera, old/new diff rỗng. P3 đo lại admission pending trước
drive; không đổi thuật toán owner. Budget/flags/parity pins/date/hour/yaw/
pitch/FOV giữ byte base. C2/C5 walk, C4 phone chuyển X0cF-FOLLOWUP/XH0a;
C8 seams chuyển XB8.

Import thật parseGfx2 và has() từng key xác nhận gfx2=1 bật đủ 14/14:
core, grade, kits, materials, light, sky, weather, street, veg, water,
surfaces, actors, lod, diet. streetEnabled=true, không warning;
**XB10_ON=gfx2=1**. gfx2=1,street chỉ street/core, warning unknown 1,
không được dùng. flag-membership.json giữ mọi boolean thực.

## Host handoff

Owner XB5b: P3 snapshot trước drive có pass 3–8=0, planning=true,
needsInitialPlan=true, ready=false, builds=0, replans=2. Failure=null
không đủ để nhận admission đạt. Dùng nguyên reproducer trong report.
Owner XB10a/GBFXa: fixture programsFlat chỉ lấy events khoảng 62s và
warm-done, không đọc/đánh dấu ready; combined validator đòi thêm bốn check.
Drive events=[] là số đo thật, events('ready')=null là chưa đo; không
quy chúng về cùng mốc hoặc sửa probe frozen trong XB10b.

P1/P2/P4 historical status được nhận theo task; A6 mới 3/3 PASS. Pin cũ
landmark stale +404 triangles mỗi tier, owner NX123; không thay target.
Không tiếp tục regeneration/acceptance sau P3 fail. Lượt sau cần full
source/pointer/override/rejection/material tests rồi một invocation acceptance
2/4, đủ 288 count rows cùng control/split/catalog thật; host full assets,
GPU, kit DPR/coverage/appearance và Gate B vẫn mở.

no GPU timing, colour or Gate B claim
