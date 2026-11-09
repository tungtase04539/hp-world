# XB10 round 1 — handoff preflight XB10bF (2026-11-09)

Base `50efa0015b3b044e190852514e0ce657d50bb639`. **PARTIAL tại dependency gate**:
registry street đã đủ tám pass và hook kits đã có, nhưng handoff XB5b hiện hành
vẫn `status: "PARTIAL"`. Task yêu cầu dừng khi required subsystem PARTIAL;
source registry, mirror regeneration, look runtime và material binding chưa
được triển khai. Báo cáo chi tiết: [XB10b_REPORT.md](../XB10b_REPORT.md).

## Sections

Bảng này ghi CLI và nguồn đọc trực tiếp từ bảy generator của dispatch, **không
phải registry đang chạy**. `source_inventory.json` ở `/work/evidence/xb10b/`
ghim SHA từng input/generator/output. Không copy giá trị numeric hoặc tạo bảng
bindings. Round 1 chưa có override nào; không có Gate B notes.

Trong bảng, `XD6` là source identity `XD6/data/xd6_look.json`; `ACTOR_INPUT` là
layout XB7 gốc cần được cung cấp, chưa dựng. Các argv được liệt kê để bàn giao,
chưa thực thi generation sau stop rule. Output mặc định lấy từ mã generator.

| Section / mode / owner | Nguồn | Generator argv (sau `node`) | Runtime outputs |
| --- | --- | --- | --- |
| lut / source / X0dB | XD6 | `tools/gfx/build_luts.mjs --in XD6 --out js/gfx/lut_data.js` | `js/gfx/lut_data.js` |
| sky / source / XB4a | XD6; code `js/skymodel.js` | `tools/gfx/xb4a_data.mjs --source XD6` | `js/gfx/sky/sky_data.js` |
| light / source / XB4c | XD6 | `tools/gfx/xb4c_data.mjs --input XD6` | `js/gfx/light/light_data.js` |
| weather / source / XB4d | XD6 | `tools/gfx/xb4d_data.mjs --input XD6` | `js/gfx/weather/weather_data.js` |
| veg / source / XB6 | `content/gfx/veg/{seasons,species,leaf_light,understory,atlas_layout}.json` | `tools/gfx/xb6_data.mjs` | `js/gfx/veg/veg_data.js` |
| surfaces / source / XB6 | `content/gfx/surfaces/{xd1_ground_water,xd6_wet,xd5_ground}.json` | cùng invocation xb6_data | `js/gfx/surfaces/surface_data.js` |
| street / source / XB5 | `content/gfx/{street_kit,street_rules,sign_system}.json` | `tools/gfx/street_rules.mjs --in content/gfx` | `js/gfx/street/street_data.js` |
| actors / source / XB7 | XD1 tokens/SPEC, XD6 look và toàn bộ file của manifest XB7 | `tools/gfx/build_actor_look.mjs --in ACTOR_INPUT` | `js/gfx/actors/look_data.js` |
| materials_render / runtime / XB3,XB10 | `content/gfx/materials.json`, `/render` | chưa có overlay generator/binding | chưa tạo `js/gfx/look_data.js` |

xb6_data đọc cả tám input và phát **cả hai** output trong một invocation.
street_rules còn phát ba normalized content file cùng tên input; khi triển
khai overlay phải giữ chúng trong mirror, không ghi về canonical repo. Sky
còn phụ thuộc `js/skymodel.js`; street_rules dùng scanner hiện hữu. Không sửa
source, generator, output hoặc runtime trong lượt này.

**Pointer lists: chưa triển khai/kiểm chứng cho cả chín section.** `/render/...`
là miền runtime do task quy định, chưa là allowlist trong sản phẩm. Không cấp
quyền override từ bảng inventory; không cho phép geometry, palette hoặc density
rules. Hai generation độc lập, shared-source accumulation, numeric override
fixture, old/hash/drift/undeclared-output rejection và material uniform merge
đều NOT RUN sau dependency STALL.

## Source hashes

Đây là SHA bytes thực, không phải bản sao giá trị DESIGN. Chưa copy source nào
vào `content/gfx/design_src/`. Các alias attach được xác minh với SOURCE_MAP.

| Nguồn attach / identity | SHA-256 |
| --- | --- |
| `XD6/data/xd6_look.json` → `XD6/data/xd6_look.json` | `6a4d4fe5e398b36c9faaf5f5b3a5bcaec44c343196a11aa6aac131d38add37b6` |
| `XD1/data/materials_tk.json` → `XD1/data/materials_tokens.json` | `825e24c0db660e4823eb4e814eb5a3c80125d9a29fbf5eb8cf718907d4757613` |
| `XD1/SPEC.md` → `XD1/SPEC.md` | `ca12263165567511354fd2e6b0b1221fba09d9f476638f5cff6011e4ab64f527` |
| `XD1/data/lamps.json` → `XD1/data/lamps.json` | `3c1fd2366e66a647105dd10d900aa855c40d6ba6f1ff7f940d50efcc034475d0` |
| `XD6/SPEC.md` → `XD6/SPEC.md` | `c7b6e9bf5a162602d4411c1310b86b83324aa3e9d0dc14ba81b82258a2d942fa` |

Canonical nguồn XB5/XB6/materials được tham chiếu tại chỗ:

| Nguồn repo | SHA-256 |
| --- | --- |
| `content/gfx/veg/seasons.json` | `edfd3567dda7ffb63bc3657a363f1f9e6e432b26e6091a49a19392e3c4381f87` |
| `content/gfx/veg/species.json` | `3dc961106099fcce521d40f3ecc243555d639e870e07359ee48285ce1523e63b` |
| `content/gfx/veg/leaf_light.json` | `62eb3d2205b1d44ece06beda0a240c817b286f887c8333aebddcd42cd6257c66` |
| `content/gfx/veg/understory.json` | `3d4d9e243655b0890e975520be2eea7f20eb7cb47f6c5b056b7973035c45386c` |
| `content/gfx/veg/atlas_layout.json` | `4facc1b63232feaa165e647219eb229f64961dd09112b838b80a8d09722fd494` |
| `content/gfx/surfaces/xd1_ground_water.json` | `35cafa7999580d4b9fa1297c98bd1f40adb99f8d877208643287b8d72c688745` |
| `content/gfx/surfaces/xd6_wet.json` | `3fdc658a81fa32d13cec39853939bfd7cf242ff6b345b52ae0eaafeef6686564` |
| `content/gfx/surfaces/xd5_ground.json` | `496874bcd8cde58eca196c51e7b730856bf01bde5faba4f451a0813a03dd980e` |
| `content/gfx/street_kit.json` | `cd5197b6507ad2d82d4c01e5f180f60ac04a2f2b6a897aeb5e04509a1bc9e89d` |
| `content/gfx/street_rules.json` | `60aa1afd8bee51e6d0d266ff7d96b85fc570a8a08bc8d2d81eede79c757411b7` |
| `content/gfx/sign_system.json` | `464335ead546a49da31475d35c1cb3c6bc54e055da1f0ca1223303317b582b8b` |
| `content/gfx/materials.json` | `2ca5ba38c7fb27263f2addc3a5e8a5c19cc992db1a5223e8eac8f334e0564564` |

Actor `generate(input)` kiểm bytes của **mọi** `manifest.files` entry rồi đưa
hash vào `ACTOR_LOOK.sources`. Ngoài tokens/SPEC/xd6_look, output hiện có còn ghim
`xd1/lamps.json`, `xd6/XD6_SPEC.md` và `README.txt`. Năm nguồn DESIGN có trong
bundle, đúng SHA output; README SHA
`6dd040081c7ef2dd886d92ee0ccc40af113aa66321f1d1fff53c2fedb7f0637e`
và MANIFEST XB7 gốc chưa được cấp. Cần XB7/chủ bundle cung cấp provenance này;
không xoá entry hoặc dựng README giả để thay đổi output upstream. Sửa lại nhận
định preflight 08/11: lamps không tạo numeric look trực tiếp nhưng **vẫn được
đọc qua manifest**; không được bỏ khỏi inventory.

## Generator identity

| Generator | SHA-256 |
| --- | --- |
| `tools/gfx/build_luts.mjs` | `5a69a995a3568d64512c2f1c01a983ee8574fef6b0f7e81182dd23de0a33bd31` |
| `tools/gfx/xb4a_data.mjs` | `1c59bac3033a1d29b0898015e908b21f172f43cd0d41ff5e7594658ebd0aabe5` |
| `tools/gfx/xb4c_data.mjs` | `fb4bdee2ee67fb5e3000eedfc187d511c6be7bdaadf795c7d89e81520a481f84` |
| `tools/gfx/xb4d_data.mjs` | `eb425a35d0d5eaeb843ec3e1e81044a7b8539d1dc2f74615c29815a94b5c3f82` |
| `tools/gfx/xb6_data.mjs` | `38eb70343d96e7dd6d93dd45b37976962be6ff5b9f2476c6675c4a56cf7c9172` |
| `tools/gfx/street_rules.mjs` | `cf813c87705841250fd269999cc1ee119bda952af47e2a9f9bac0609b7652f9b` |
| `tools/gfx/build_actor_look.mjs` | `1f3e3c9bb125e932b3b5cf2d8910f101e831f7daf59d5761d2f96af0d8126275` |

Tám output hiện tại có SHA trong `source_inventory.json`; đó là snapshot base,
không phải chứng nhận reproducibility. Generated `xb10_look --check` chưa tồn
tại/chưa chạy. Các byte upstream được giữ nguyên bằng việc không sửa chúng.

## Defects và camera diffs

Không sửa integration defect. Không có camera dx/dz/yaw/pitch/FOV/hour/date
diff hoặc occlusion measurement. Các lỗi budget/raster và thiếu ma trận do
XB5b báo được giữ nguyên attribution trong báo cáo, không gọi là phép đo lại.
C2/C5 walk, C4 phone thuộc X0cF-FOLLOWUP/XH0a; C8 seam thuộc XB8. Không hấp thụ
phần việc của các owner hoặc thay parity pins.

## Flag membership và host handoff

Đã gọi parser thật với `{qa:true}` và `has()` từng shipped key. `gfx2=1` có đủ:
`core,grade,kits,materials,light,sky,weather,street,veg,water,surfaces,actors,lod,diet`;
`streetEnabled('?gfx2=1')` trả true. **XB10_ON=`gfx2=1`**. Không cần fallback.
`gfx2=1,street` chỉ có `street,core` và warning unknown `1`; không dùng query đó.
Không có cờ hoặc `gfx2=0` không bật subsystem. Evidence: `flag-membership.json`.

Host chỉ tiếp tục sau completion handoff XB5b và nguồn actor đầy đủ, rồi kiểm
lại base/ownership/contracts trước triển khai source registry + regenerated
modules + một binding library. Literal all đúng membership không thay thế
completion gate. Probe XB10a giữ nguyên và chưa gọi trong lượt này; parity,
counts, combined, diag, full-assets/GPU, phone và Gate B vẫn chưa nghiệm thu.
`counts-unmeasured.csv` ghi đủ288cell/profile/row có value=null/UNMEASURED và
limit đọc từ budget.js, không phải output đo. Không có chương trình/budget/pin
nào được nới hoặc baseline mới.

no GPU timing, colour or Gate B claim
