# XB10 round 1 — preflight bị chặn

XB10bF base `791735d5b4c9f6465ee2b5f8e9c826b2b03c98bb`, ngày 2026-11-10. Đây là tài liệu handoff preflight; source registry, override pointer allowlist, mirror regeneration và material binding chưa được tạo vì dependency gate nghiệm thu thất bại. Street pass 1–8 và hook world/kit đã có, nhưng handoff XB5b vẫn PARTIAL; acceptance mới hơn GBG1/GBG1FU và XB2cHFU vẫn NO-GO. Không có giá trị look mới hoặc override được áp dụng.

## Sections

Các nguồn/CLI dưới đây đọc trực tiếp từ generator của dispatch, chưa phải argv đăng ký cho overlay; chưa chạy regeneration. Hash đầu vào attach, canonical content, generator và output hiện tại: `/work/evidence/xb10b/source-inventory.json`. Không đưa canonical content hoặc số look vào tài liệu làm nguồn thay thế. Tất cả section chờ bàn giao nghiệm thu cuối của XB5b và XB2cH/XB2cHFU/XB2cHFUFU.

| Section / owner | Input hiện có | CLI của generator trên base | Runtime output |
| --- | --- | --- | --- |
| lut / X0dB | XD6 `data/xd6_look.json` | `node tools/gfx/build_luts.mjs --in <file> --out <file>` | `js/gfx/lut_data.js` |
| sky / XB4a | Cùng XD6 | `node tools/gfx/xb4a_data.mjs --source <file>` | `js/gfx/sky/sky_data.js` |
| light / XB4c | Cùng XD6 | `node tools/gfx/xb4c_data.mjs --input <file>` | `js/gfx/light/light_data.js` |
| weather / XB4d | Cùng XD6 | `node tools/gfx/xb4d_data.mjs --input <file>` | `js/gfx/weather/weather_data.js` |
| veg / XB6 | `content/gfx/veg/{seasons,species,leaf_light,understory,atlas_layout}.json` | `node tools/gfx/xb6_data.mjs` | `js/gfx/veg/veg_data.js` |
| surfaces / XB6 | `content/gfx/surfaces/{xd1_ground_water,xd6_wet,xd5_ground}.json` | Cùng invocation xb6_data | `js/gfx/surfaces/surface_data.js` |
| street / XB5 | `content/gfx/{street_kit,street_rules,sign_system}.json` | `node tools/gfx/street_rules.mjs --in content/gfx` | `js/gfx/street/street_data.js` |
| actors / XB7 | XD1 tokens + SPEC, XD6 look; manifest của layout input XB7 | `node tools/gfx/build_actor_look.mjs --in <dir>` | `js/gfx/actors/look_data.js` |
| materials_render / XB3, XB10 | `content/gfx/materials.json`, `/render` | Runtime mode; chưa bind | Chưa có `js/gfx/look_data.js` |

xb6_data đọc cả tám input trong cùng invocation và phát cả hai output; veg/surfaces không phải hai invocation độc lập. street_rules còn khai báo ba output normalized content; lượt 08/11 đã kiểm chúng, lượt này chưa chạy generation trên base mới. Khi có overlay, chúng phải nằm lại mirror, không ghi đè canonical content.

Các SHA attachment đã xác nhận qua SOURCE_MAP và inputs gate:

| Identity gốc | SHA-256 |
| --- | --- |
| XD6/data/xd6_look.json | `6a4d4fe5e398b36c9faaf5f5b3a5bcaec44c343196a11aa6aac131d38add37b6` |
| XD1/data/materials_tokens.json (attach alias materials_tk.json) | `825e24c0db660e4823eb4e814eb5a3c80125d9a29fbf5eb8cf718907d4757613` |
| XD1/SPEC.md | `ca12263165567511354fd2e6b0b1221fba09d9f476638f5cff6011e4ab64f527` |

Actor generator đọc alias `xd1/materials_tk.json`, `xd1/XD1_SPEC.md`, `xd6/xd6_look.json` và kiểm bytes của mọi file trong MANIFEST.json của input layout. Provenance output hiện tại còn có `README.txt`, `xd1/lamps.json` và `xd6/XD6_SPEC.md`. Năm DESIGN input đều có hash khớp; riêng README.txt với SHA-256 `6dd040081c7ef2dd886d92ee0ccc40af113aa66321f1d1fff53c2fedb7f0637e` không có trong bundle, manifest layout XB7 cũng chưa được cấp. Đây là đầu vào cần host/XB7 cung cấp trước reproducibility; không dựng lại hoặc bỏ provenance. Numeric lamp data của light/actor lấy từ XD6; manifest actor vẫn đọc bytes lamps riêng. Chưa dựng layout tạm do stop rule; không lấy alias làm nguồn độc lập. Chưa copy DESIGN bytes nào vào repo.

Pointer lists: chưa tạo hoặc xác nhận; overlay chưa triển khai. `/render/...` là miền runtime dự kiến theo task, không phải allowlist đang chạy. Không thêm bindings[] hoặc numeric tunable copy. Hai lần generation độc lập, override fixture từng section, old/hash/drift/output rejection và shallow-merge material uniform đều chưa được kiểm.

## Chặn và diff

Hai chặn triển khai của lượt 08/11 đã hết: import thực cho đủ tám callable pass, `world.js` import và gọi prepareKits. Gate vẫn FAIL: `docs/gfx/XB5b_HANDOFF.md` giữ PARTIAL (checkpoint 273/360 OFF, chưa có ON/baseline/drive); STATUS cuối `docs/XB5b_REPORT.md` và `docs/GBG1_REPORT.md` là NO-GO. CSV host đã cấp có đủ 240 hàng nhưng 0 ready/0 PASS, lỗi kích hoạt planner ở mọi profile. Cả 10 capture source pin khớp checkout; T2M có hai lỗi 67292.20ms/68984.50ms trong CSV. Đây là dữ liệu upstream, không phải phép đo hộp này. BFU hiện có offline budget exit 0/0 excess; 268 excess là lịch sử. `docs/XB2cHFU_REPORT.md` vẫn kết thúc NO-GO, ghi hardening/T3/OFF/selector chờ xác minh. Hash và reproducer tại `dependency-gate.json`, `preflight.mjs`, `upstream-review.json` trong evidence; raw CSV/budget/matrix/pins upstream được giữ gzip cùng provenance. Theo TASK phải dừng khi required subsystem còn PARTIAL; không nhận merge/symbol presence thay cho nghiệm thu. Xem `docs/XB10b_REPORT.md` cho từng owner. Không có integration defect được sửa, không có camera diff; không đo occlusion mới. Không hấp thụ C8 seam, C2/C5 walk hay C4 phone.

## Flag membership và host handoff

Đã gọi parser và `has()` cho mọi shipped key: literal `gfx2=1` có đủ 14, street cũng được streetEnabled bật. Chọn XB10_ON=`gfx2=1`. Danh sách `gfx2=1,street` chỉ có `street,core` và warning unknown `1`; không dùng fallback đó. Evidence giữ từng member tại `/work/evidence/xb10b/flag-membership.json`.

Sau khi owner khép gate nghiệm thu và giải phóng subsystem, chạy lại preflight trên base mới rồi làm registry/mirror/one binding. Probe XB10a giữ nguyên; chưa chạy parity/counts/combined hoặc host shots trong lượt này. `counts-not-run.csv` giữ đầy đủ 288 hàng cell/profile/row, value null, limit thật và status UNMEASURED. Full-assets/GPU acceptance và Gate B thuộc host; không có note hoặc look value tự tạo trong round 1. no GPU timing, colour or Gate B claim.
