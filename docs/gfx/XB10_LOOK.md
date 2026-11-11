# XB10 round 1 — IFU kiểm gate, vẫn PARTIAL (2026-11-11)

XB10bIFU base `7f39fe0ba5dce4dc8d6bc33465608e84f5e9978c`: đọc nội dung bốn báo cáo
trước implementation; XB5bSL:114 và GBFXa:111 vẫn PARTIAL, XB2cHFU:579 vẫn
NO-GO. Street handoff không có dòng STATUS: riêng, JSON dòng 12 có status
PARTIAL. Stop rule vẫn áp dụng. Kit follow-up hiện phân loại health là
base-owned/intermittent (noibo FAIL, branch PASS); DPR, coverage và 21:00
appearance còn chờ owner, không giữ chẩn đoán candidate health FAIL cũ.

Raw XB7 --check được chạy lại, in `XB7 generated data matches`; hai metadata
pins khớp. Registry, pointer allowlist, mirror regeneration, look_data.js và
material binding chưa triển khai. Các bảng source/hash/CLI bên dưới là
inventory giữ từ XB10bI (`28798630eba87ac5afd385baac94d4250dd88cc0`), **không phải
inventory vừa đo lại trong IFU**. Chi tiết gate/owner/reproducer mới ở
docs/XB10b_REPORT.md và `/work/evidence/xb10b/dependency-gate.json`.

## Sections

Bảng này là inventory CLI trên base, **chưa phải registered argv của overlay**.
Pointer lists chưa tạo vì dependency gate; không nhận /render/... hoặc tên
field dưới đây làm allowlist thực thi. Không có numeric copy, overrides,
bindings[] hoặc nguồn look mới.

| Section / owner | Source | Generator argv trên base | Runtime output |
| --- | --- | --- | --- |
| lut / X0dB | XD6/data/xd6_look.json | node tools/gfx/build_luts.mjs --in <XD6 file> --out js/gfx/lut_data.js | js/gfx/lut_data.js |
| sky / XB4a | Cùng XD6 | node tools/gfx/xb4a_data.mjs --source <XD6 file> | js/gfx/sky/sky_data.js |
| light / XB4c | Cùng XD6 | node tools/gfx/xb4c_data.mjs --input <XD6 file> | js/gfx/light/light_data.js |
| weather / XB4d | Cùng XD6 | node tools/gfx/xb4d_data.mjs --input <XD6 file> | js/gfx/weather/weather_data.js |
| veg, surfaces / XB6 | Tám canonical input bên dưới | node tools/gfx/xb6_data.mjs | js/gfx/veg/veg_data.js; js/gfx/surfaces/surface_data.js |
| street / XB5 | Ba canonical input bên dưới | node tools/gfx/street_rules.mjs --in content/gfx | js/gfx/street/street_data.js |
| actors / XB7 | Raw MANIFEST layout, XD1 tokens/SPEC, XD6 look | node tools/gfx/build_actor_look.mjs --in <XB7 layout> | js/gfx/actors/look_data.js |
| materials_render / XB3, XB10 | content/gfx/materials.json /render | runtime mode; chưa bind | Chưa có look_data.js overlay |

xb6_data đọc đủ tám canonical input, sinh veg/surfaces trong cùng invocation.
street_rules còn phát ba normalized content output; overlay sau này giữ chúng
ở mirror. Tất cả source-mode override cần áp trước mọi generator, kể cả shared
XD6; --section cần shared-generator closure. Những behavior này chưa được
kiểm ở lượt gate chặn. Không có sha/old/drift/undeclared-output rejection,
nested runtime merge hoặc material/uniform override test để nhận PASS.

## Source hashes

XB10bI đã hash source byte trong source-inventory.json; tệp evidence lịch sử đó
không được cấp lại trong IFU. DESIGN chỉ copy sau
khi gate mở, giữ đúng SOURCE_MAP alias; không copy palette, geometry, ảnh hoặc
asset. Actor thực sự parse tokens, XD1 SPEC và XD6 look; lamps/XD6 SPEC/README
vẫn được đọc để kiểm manifest và ghi provenance. Shared actor XD6 không được
bỏ khỏi inventory.

| DESIGN source repo-relative sau staging | Attach alias | SHA-256 |
| --- | --- | --- |
| content/gfx/design_src/XD1/data/lamps.json | XD1/data/lamps.json | 3c1fd2366e66a647105dd10d900aa855c40d6ba6f1ff7f940d50efcc034475d0 |
| content/gfx/design_src/XD1/data/materials_tokens.json | XD1/data/materials_tk.json | 825e24c0db660e4823eb4e814eb5a3c80125d9a29fbf5eb8cf718907d4757613 |
| content/gfx/design_src/XD1/SPEC.md | XD1/SPEC.md | ca12263165567511354fd2e6b0b1221fba09d9f476638f5cff6011e4ab64f527 |
| content/gfx/design_src/XD6/data/xd6_look.json | XD6/data/xd6_look.json | 6a4d4fe5e398b36c9faaf5f5b3a5bcaec44c343196a11aa6aac131d38add37b6 |
| content/gfx/design_src/XD6/SPEC.md | XD6/SPEC.md | c7b6e9bf5a162602d4411c1310b86b83324aa3e9d0dc14ba81b82258a2d942fa |

| Raw XB7 metadata | SHA-256 |
| --- | --- |
| MANIFEST.json | 8681f47c82998da72b154cdfed2acf30a7e06e4eabd50420502f9f9b07cb4a13 |
| README.txt | 6dd040081c7ef2dd886d92ee0ccc40af113aa66321f1d1fff53c2fedb7f0637e |

`node tools/gfx/build_actor_look.mjs --in /work/attach/XB7-in --check` exit 0,
in đúng `XB7 generated data matches`. Hai process generate độc lập của XB10bI đã ra evidence
actor-a.js và actor-b.js byte-equal với upstream, SHA-256
d98069f56e479fc84789dc11cc5e3d228761a7784843e8cde576e9e43ee2be3a. Đây chỉ là actor upstream identity,
không phải identity cho toàn bộ overlay hoặc bảy generator.

Khi tạo repo-only layout, dùng cp metadata gốc vào
`tests/fixtures/gfx_xb10b/XB7/{MANIFEST.json,README.txt}`. Năm alias khác lấy từ
các design_src XD1/XD6 đúng bảng trên; không duplicate thành nguồn độc lập.
Không rewrite MANIFEST hoặc đổi key order; không đặt metadata XB7 trong
content/gfx/design_src/XB7/ hay trong /work/attach/XB10b-in/ (schema khác).
Lượt này không tạo fixture/layout repo vì stop rule.

Canonical XB5/XB6/materials ở nguyên vị trí, không sửa hay copy giá trị:

| Canonical source | SHA-256 |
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

SHA của bảy generator và tám output base nằm ở source-inventory.json. Ngoài
actor, chưa regenerate những output này; byte không đổi không tự chứng minh
generator identity. Source paths/provenance và canonical sources giữ nguyên.

## Defects, camera và flag membership

Không sửa integration defect hoặc camera. Mọi giá trị pose, date, hour, yaw,
pitch, FOV và parity pin giữ nguyên; C2/C5 walk/C4 phone và C8 seams giữ owner
gốc. Các lỗi admission/health được trích report owner, không nhận là reproducer
mới để xin sửa file gfx trong XB10b.

Import parser thật và kiểm has() từng key: gfx2=1 có đủ 14/14 shipped keys,
streetEnabled=true, không warning. **XB10_ON=gfx2=1**. gfx2=1,street chỉ bật
street/core và warning unknown 1. Evidence: flag-membership.json ngoài repo.

## Host handoff

Đóng owner gates street async admission + handoff, kit DPR/coverage/appearance
và GBFXa warm-up; sau đó
mới tạo registry/regeneration và một binding catalog.render. Round 1 overrides
phải giữ []; không có Gate B notes. Đọc journal events('ready') trong đúng
combined invocation; hiện chưa có invocation, journal events=null và mọi
combined/parity/count row đều UNMEASURED. Không suy zero-create từ program
count tại hai đầu. Planned commands và 288 expected count rows ở evidence.

Không có host full-assets, real-GPU hoặc Gate B success của lượt này.
no GPU timing, colour or Gate B claim
