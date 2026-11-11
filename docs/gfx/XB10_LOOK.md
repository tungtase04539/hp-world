# XB10 round 1 — dependency gate chưa đạt

XB10bF dispatch root `7908444773bde38c2eb4d6dfad2b5a4eca453611`, 2026-11-10.
Đây là handoff preflight. Registry, pointer allowlist, mirror regeneration và
material binding chưa được tạo vì stop rule của task. Tám callable street
pass và world/kit hook đã có; XB5b handoff vẫn PARTIAL, GBG3FU và XB2cHFU vẫn
NO-GO. Không có look value hoặc override mới.

## Sections

Nguồn/CLI dưới đây đọc từ generator trên dispatch; chưa phải registered argv
của overlay. Mọi source/output SHA hiện có nằm ở
`/work/evidence/xb10b/source-inventory.json`. Chưa chạy regeneration hoặc xác
nhận pointer list; không lấy bảng này làm nguồn số thay canonical inputs.

| Section / owner | Input hiện có | CLI trên base | Runtime output |
| --- | --- | --- | --- |
| lut / X0dB | XD6 data/xd6_look.json | `node tools/gfx/build_luts.mjs --in <file> --out <file>` | js/gfx/lut_data.js |
| sky / XB4a | Cùng XD6 | `node tools/gfx/xb4a_data.mjs --source <file>` | js/gfx/sky/sky_data.js |
| light / XB4c | Cùng XD6 | `node tools/gfx/xb4c_data.mjs --input <file>` | js/gfx/light/light_data.js |
| weather / XB4d | Cùng XD6 | `node tools/gfx/xb4d_data.mjs --input <file>` | js/gfx/weather/weather_data.js |
| veg / XB6 | content/gfx/veg/{seasons,species,leaf_light,understory,atlas_layout}.json | `node tools/gfx/xb6_data.mjs` | js/gfx/veg/veg_data.js |
| surfaces / XB6 | content/gfx/surfaces/{xd1_ground_water,xd6_wet,xd5_ground}.json | Cùng invocation xb6_data | js/gfx/surfaces/surface_data.js |
| street / XB5 | content/gfx/{street_kit,street_rules,sign_system}.json | `node tools/gfx/street_rules.mjs --in content/gfx` | js/gfx/street/street_data.js |
| actors / XB7 | XD1 tokens + SPEC, XD6 look; toàn bộ XB7 MANIFEST layout | `node tools/gfx/build_actor_look.mjs --in <dir>` | js/gfx/actors/look_data.js |
| materials_render / XB3, XB10 | content/gfx/materials.json /render | Runtime mode, chưa bind | Chưa có js/gfx/look_data.js |

xb6_data đọc tám input và phát hai output trong một invocation. street_rules
còn khai báo ba normalized content output; khi có mirror chúng phải ở lại
mirror, không ghi đè canonical content. Shared XD6 cần overlay trước mọi
generator liên quan. Chưa áp dụng hoặc kiểm nghiệm các behavior này ở lượt bị
chặn; --section closure, atomic outputs và nested runtime merge đều chưa có.

| DESIGN identity gốc | SHA-256 đã kiểm |
| --- | --- |
| XD6/data/xd6_look.json | 6a4d4fe5e398b36c9faaf5f5b3a5bcaec44c343196a11aa6aac131d38add37b6 |
| XD1/data/materials_tokens.json (attach alias materials_tk.json) | 825e24c0db660e4823eb4e814eb5a3c80125d9a29fbf5eb8cf718907d4757613 |
| XD1/data/lamps.json | 3c1fd2366e66a647105dd10d900aa855c40d6ba6f1ff7f940d50efcc034475d0 |
| XD1/SPEC.md | ca12263165567511354fd2e6b0b1221fba09d9f476638f5cff6011e4ab64f527 |

Actor generator kiểm mọi file của MANIFEST rồi đọc xd1/materials_tk.json,
xd1/XD1_SPEC.md và xd6/xd6_look.json. Output còn ghi xd1/lamps.json,
xd6/XD6_SPEC.md và README.txt. Năm DESIGN input alias có bytes/hash khớp;
README.txt SHA 6dd040081c7ef2dd886d92ee0ccc40af113aa66321f1d1fff53c2fedb7f0637e
và XB7 MANIFEST layout chưa được cấp. Không thay README của primer, dựng bytes
từ hash hoặc bỏ provenance. Numeric lamps của light/actor lấy từ XD6; lamps
riêng vẫn được actor manifest đọc bytes. Không copy source/image vào repo.

Pointer lists và registered argv: chưa tạo vì gate. /render/... chỉ là miền
runtime được task cho phép; chưa có runtime data. Không có bindings[] hoặc
numeric tunable copy. Source hash/old/drift/undeclared output rejection và hai
generation độc lập đều chưa được kiểm.

## Blocker, defects và camera

Import thật có đủ tám callable pass; world import prepareKits dòng 87 và gọi
dưới _KITS dòng 17806. Gate còn FAIL: handoff XB5b giữ PARTIAL, STATUS cuối
XB5b/GBG3FU là NO-GO. GBG3FU ghi native async rejection và ready=false,
builds=0, pass 3–8 count 0; CPU hotspot kerb/market chưa được sửa. XB2cHFU
giữ hardening/T3/OFF/selector pending. Xem docs/XB10b_REPORT.md và
/work/evidence/xb10b/dependency-gate.json cho owner/reproducer.

Raw GBG3/GBG3FU không được cấp; report SHA và trích dẫn được giữ riêng. GBG1
matrix/GBG2 planner raw có trong Git, đã lưu gzip nhưng là dữ liệu lịch sử.
Chỉ 7/10 capture pin GBG1 khớp checkout hiện tại; place.js còn khớp original
GBG2 pin, QA acceptance đã đổi. Không dùng chúng chứng nhận source hiện tại.
Không có integration defect fix, camera diff hoặc occlusion check mới. C8
seams, C2/C5 walk và C4 phone giữ owner gốc theo task.

## Flag membership và host handoff

Đã import parseGfx2 và gọi has() cho mọi shipped key với QA: gfx2=1 có đủ 14/14,
streetEnabled=true, không warning. **XB10_ON=gfx2=1**. gfx2=1,street chỉ có
street/core và warning unknown 1; không dùng. Sáu trường hợp đầy đủ ở
/work/evidence/xb10b/flag-membership.json. flags.js không đổi.

Sau khi owner đóng gate và cấp nguồn actor, chạy preflight lại trên base mới
rồi triển khai source registry + regenerated modules + đúng một binding ở
material library. Reuse XB10a probe nguyên byte. Lượt này chưa chạy parity,
counts/combined, diag hay host shots; 288 count rows giữ null/UNMEASURED và
limit thật từ budgetFor. Full-assets, GPU và Gate B vẫn thuộc host; round 1
chưa có notes/targets. no GPU timing, colour or Gate B claim.
