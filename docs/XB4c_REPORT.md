# XB4c — báo cáo trong hộp (2026-11-06)

Base archive `775de4a91ac4ad8bb76b238ede3dec03b7232a85` (root duy nhất, tag local `noibo`); runtime candidate `a7989abb0c8c9a9701773b12b820bb793b854f83`. Không nối vào game; XB4H sở hữu integration sau G1. Không push. Tài liệu API: [XB4c_LIGHT.md](gfx/XB4c_LIGHT.md). Bằng chứng raw và script phân tích ở `/work/evidence/xb4c/`.

Kết quả kỹ thuật: đạt. Toàn bộ 184 phép đo thuộc 10 loại có target đạt ±15%; max |E error| 9.5940%, max node/GPU 0.2084%. Smoke/compose không có shader/page/GL/request error, không có program mới sau warm. Lịch sử có một sai lệch metadata commit, ghi riêng ở cuối.

## 1. Gate đầu vào và base đỏ

Primer đã đọc trước mọi thao tác. Tag base tạo từ `git rev-list --max-parents=0 HEAD`. Three r186; X0d/XB3, slot `light_end` và các REQUIRES có mặt. Manifest thật nằm ở `/work/attach/XB4-in/MANIFEST.json`, chứa 6 tệp; tất cả byte count/SHA-256 khớp. Không sửa đầu vào.

| Đầu vào | SHA-256 | Đạt |
| --- | --- | --- |
| XD6/data/seam_check.json | ae769db46040a2e57091ce383855a3530efa14fc9a8ea385ca0cd7488b36350c | True |
| XD6/data/xd6_look.json | 6a4d4fe5e398b36c9faaf5f5b3a5bcaec44c343196a11aa6aac131d38add37b6 | True |
| XD6/index.json | b6caa2384e5bb08d2933d1872d23f9d8bd88705d3aeb0861a148e5352db6a95a | True |
| XD6/SPEC.md | c7b6e9bf5a162602d4411c1310b86b83324aa3e9d0dc14ba81b82258a2d942fa | True |
| XD6/tools/build_xd6.mjs | 2fdcb78956db5fc92990df3b2c46e2ae9c22de725fea7f9f55f88e85d1088bdd | True |
| XD6/tools/skymodel_noibo.mjs | cda17131d0e8e04948c7cc1e80f8e0560411bc12ec9eb10d6eaa3f21d10fad91 | True |

Lệnh đỏ chạy trong `/work/base` trên chính base, với các test mới được copy vào; module tính năng chưa tồn tại. Lần chạy lại với test cuối vẫn đỏ cùng ba file (`tests_red_final_base.txt`):

```text
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/gfx/light/lightgrid.js' imported from /work/base/tests/gfx_xb4c_grid.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/gfx/light/headlights.js' imported from /work/base/tests/gfx_xb4c_headlights.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/gfx/light/lamps.js' imported from /work/base/tests/gfx_xb4c_sources.test.mjs
ℹ fail 3
```

```sh
node --import ./tests/net/register.mjs --test tests/gfx_xb4c_*.test.mjs
```

Bản cuối: 16/16 test riêng đạt, 0.512s (<90s), 0 lỗi. Có independent transcription phân bố/derived E từ `build_xd6.mjs`, generated reproducibility, imports không DOM, nguồn/chain/share/activity/index/spill, patch và seed aOpt. Fixture `9548` bytes.

## 2. Caps, format và chương trình

| Profile | Static | Dyn | Format | EXT float | EXT half | EXT blend | 1px blend | Ép fallback | Texture B | Buffer B | Tổng B |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T3 | 512 | 256 | RGBA16F | True | True | True | 0.5 | RGBA8 | 5242880 | 2400 | 5245280 |
| T2 | 512 | 256 | RGBA16F | True | True | True | 0.5 | RGBA8 | 5242880 | 2400 | 5245280 |
| T2M | 512 | 128 | RGBA16F | True | True | True | 0.5 | RGBA8 | 4456448 | 2400 | 4458848 |
| T1 | 256 | 0 | RGBA16F | True | True | True | 0.5 | RGBA8 | 1048580 | 1200 | 1049780 |

RGBA16F/8 đều có hai attachment cùng MRT, một instanced draw. Không blend 32F. Caps là đo trên SwiftShader, không suy ra mọi GPU. T0 install null, không tạo grid/dynamic. Fallback có exposure chung (target đơn đèn dùng 2), không đổi shader/define khi exposure đổi.

| Profile | Lit trước patch | Lit sau patch | Splat programs | Warm (smoke) | Program mới |
| --- | --- | --- | --- | --- | --- |
| T3 | 7 | 7 | 1 | 8 | 0 |
| T2 | 7 | 7 | 1 | 8 | 0 |
| T2M | 7 | 7 | 1 | 8 | 0 |
| T1 | 7 | 7 | 1 | 8 | 0 |
| T0 | 7 | 7 | 0 | 7 | 0 |

Smoke trước commit 3 (`109414bdc03479dd39a23ec61deff7fca4eeb896`) lưu ở `smoke.json`, pass=True. Smoke cuối ở `smoke_verified/smoke.json`. Có Lambert, Phong, Standard, Physical, XB3 token fallback qua frag_pars/light_end, instanced và skinned Standard. Full probe warm 9 programs/profile: 7 lit, 1 splat chung, 1 linear-float query của QA. Mỗi checkpoint targets/street/stand/walk/drive/dusk có 0 chương trình mới. Không PointLight. Renderer: `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`.

## 3. Nguồn, chain, tỷ lệ

Bảng lamp là **fixture tổng hợp**, không phải tổng số đèn toàn thành phố: raw input `source_fixture.json`. Hộp không asset/game integration nên không tuyên bố đã kiểm kê city live. Nguồn shipped thực được kiểm riêng cho shop.

| Nguồn fixture | Type | Số |
| --- | --- | --- |
| cobraI | L_LED_COBRA | 350 |
| cobraI | L_HPS_COBRA | 650 |
| poleLampI | L_POLE_ARM | 600 |
| ornI | L_HERITAGE_GLOBE | 1 |
| weatherHeads | L_HERITAGE_GLOBE | 1 |
| nightParks | L_PARK_POST | 1 |
| extra | L_PORT_MAST | 1 |

Tổng 1604 emitter; 100 chain cobra. HPS 650/1000 = 65.00%, LED 350/1000; một chain chỉ một type. Xác suất seed XD6 là 70/30; fixture hữu hạn cho tỷ lệ thực tế trên. Pole HPS 223/600 = 37.17%. Weather head trùng trong 5m bị bỏ. Mast extra có alternate LED theo share .2. CITYX40/60 chưa thuộc job.

SHOP_SIGNS: 1154 rows → 787 vị trí; loại 91 vị trí civic → 696 shop boxes. 125 vị trí chỉ có từ quán ăn/café luôn warm; 99 vị trí có cả từ quán ăn và bán lẻ được xếp có seed để đạt quota. Tại 21h có 401 shop mở theo threshold.

| Type | Box | Share |
| --- | --- | --- |
| S_SHOP_LED_NEUTRAL | 174 | 25.00% |
| S_SHOP_TUBE | 348 | 50.00% |
| S_SHOP_WARM | 174 | 25.00% |

Từ warm: CÀ PHÊ, QUÁN ĂN, PHỞ, CƠM, TRÀ, TRÀ SỮA, BIA RƯỢU, BIA HƠI, BÁNH MÌ, BÁNH ĐA CUA, BÚN, CHÁO, CHÈ, GIẢI KHÁT, HẢI SẢN, KEM, LẨU, QUÁN NƯỚNG, TIỆM BÁNH.

Prefix loại: `UBND`, `ỦY BAN`, `SỞ `, `CƠ QUAN`, `VĂN PHÒNG CÔNG TY`, `ĐIỆN LỰC`, `TRƯỜNG`, `TRUNG TÂM NGOẠI NGỮ`, `BỆNH VIỆN`, `TRẠM Y TẾ`, `CHÙA`, `ĐỀN`, `ĐÌNH`, `NHÀ THỜ`, `GA `, `BẾN `, `CẢNG`, `CHỢ`, `BƯU ĐIỆN`, `CẤM ĐỖ XE`. Có prefix civic dài được gom trước khi phân loại; không phát sinh spill cho các nhóm này.

Từ bị loại thực có trong dữ liệu: BƯU ĐIỆN, BƯU ĐIỆN TRUNG TÂM, BỆNH VIỆN, BỆNH VIỆN PHỤ SẢN HẢI PHÒNG, CHÙA, CHÙA PHỔ NHI, CHỢ, CHỢ TAM BẠC, CƠ QUAN, CẢNG HẢI PHÒNG, CẢNG VỤ HÀNG HẢI HẢI PHÒNG, CẤM ĐỖ XE, GA HẢI PHÒNG, SỞ GIÁO DỤC & ĐÀO TẠO HẢI PHÒNG, SỞ TƯ PHÁP, TRUNG TÂM NGOẠI NGỮ, TRƯỜNG MẦM NON, TRƯỜNG TIỂU HỌC, TRẠM Y TẾ, UBND QUẬN NGÔ QUYỀN, UBND TP HẢI PHÒNG, VĂN PHÒNG CÔNG TY, ĐIỆN LỰC, ỦY BAN NHÂN DÂN QUẬN HỒNG BÀNG, ỦY BAN NHÂN DÂN QUẬN LÊ CHÂN.

| Head class | Emissive XD6 (chỉ báo cáo) |
| --- | --- |
| L_HPS_COBRA | 2 |
| L_LED_COBRA | 2.5 |
| L_POLE_ARM | 1.8 |
| L_HERITAGE_GLOBE | 1.2 |
| L_PARK_POST | 1.2 |
| L_PORT_MAST | 3 |
| L_BRIDGE_ARCH | 0 |

Scene probe có 7 cobra, 1 chain, type `L_HPS_COBRA`, 4 box và actor capsule1.8m + hai facade. Không dựng đầu đèn emissive, chỉ pole/fixture lit. Contact PNG `T3_contact.png, T2_contact.png, T2M_contact.png, T1_contact.png` đều 512², không chữ; đã xem ảnh. Chỉ dùng để xác nhận composition.

Headlight class trên 256 seed: 154 halogen /102 LED, frozen/deterministic. Module đọc floor(aOpt/8192)&255 và instance/world matrices, không sửa. Dynamic samples bổ sung 18 trường hợp; max channel mirror error 0.0889%.

## 4. Target E: node và GPU

Mỗi query là một emitter độc lập, material patched xuất **irradiance được thêm** qua debug uniform vào float RT1px; không lấy màu PNG hoặc suy E từ display. Node mirror được runner tính riêng bằng cùng API, không lấy kết quả browser làm node. E là kênh G tuyến tính của XD6. Không thêm ambient vào E; XD6 assumed ambient wall/ground vẫn được giữ trong dữ liệu. Arch surface chưa có khoảng cách receiver/I0 trong XD6: dùng receiver6m phía trên (provisional, xem decisions). Window/lightbox/head/tail không có E target trong catalogue.

### T3 / T2 / T2M (512², raw outputs giống nhau)

| Type | Điểm | XD6 E | Node16F | GPU16F | E error16F | Node8 | GPU8 | E error8 | Max node/GPU |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| L_HPS_COBRA | road | 0.638700 | 0.636719 | 0.636719 | -0.310% | 0.635294 | 0.635294 | -0.533% | 0.000% |
| L_HPS_COBRA | wall3m | 0.301800 | 0.299438 | 0.299561 | -0.742% | 0.301961 | 0.301961 | +0.053% | 0.041% |
| L_HPS_COBRA | ground6m | 0.449000 | 0.448364 | 0.448364 | -0.142% | 0.450980 | 0.450980 | +0.441% | 0.000% |
| L_LED_COBRA | road | 0.699100 | 0.696777 | 0.697266 | -0.262% | 0.698039 | 0.698039 | -0.152% | 0.070% |
| L_LED_COBRA | wall3m | 0.330300 | 0.327759 | 0.327881 | -0.732% | 0.329412 | 0.329412 | -0.269% | 0.037% |
| L_LED_COBRA | ground6m | 0.491400 | 0.490601 | 0.490722 | -0.138% | 0.490196 | 0.490196 | -0.245% | 0.025% |
| L_POLE_ARM | road | 0.546900 | 0.544434 | 0.544434 | -0.451% | 0.541176 | 0.541176 | -1.047% | 0.000% |
| L_POLE_ARM | wall3m | 0.321300 | 0.317871 | 0.317993 | -1.029% | 0.317647 | 0.317647 | -1.137% | 0.038% |
| L_POLE_ARM | ground6m | 0.336800 | 0.336304 | 0.336426 | -0.111% | 0.337255 | 0.337255 | +0.135% | 0.036% |
| L_HERITAGE_GLOBE | ground1m | 0.496400 | 0.488118 | 0.488118 | -1.668% | 0.486275 | 0.486274 | -2.040% | 0.000% |
| L_HERITAGE_GLOBE | wall3m | 0.434000 | 0.426758 | 0.426880 | -1.641% | 0.427451 | 0.427451 | -1.509% | 0.029% |
| L_HERITAGE_GLOBE | ground6m | 0.101700 | 0.102173 | 0.102234 | +0.525% | 0.101961 | 0.101961 | +0.256% | 0.060% |
| L_PARK_POST | ground1m | 0.448800 | 0.440267 | 0.440307 | -1.892% | 0.440523 | 0.440522 | -1.844% | 0.009% |
| L_PARK_POST | wall3m | 0.397900 | 0.392822 | 0.392944 | -1.245% | 0.392157 | 0.392157 | -1.443% | 0.031% |
| L_PARK_POST | ground6m | 0.076000 | 0.076508 | 0.076569 | +0.748% | 0.074510 | 0.074510 | -1.961% | 0.080% |
| L_PORT_MAST | underMast | 0.763900 | 0.763184 | 0.763672 | -0.030% | 0.760784 | 0.760785 | -0.408% | 0.064% |
| L_PORT_MAST | wall3m | 0.095400 | 0.095337 | 0.095367 | -0.034% | 0.098039 | 0.098039 | +2.766% | 0.032% |
| L_PORT_MAST | ground30m | 0.320500 | 0.320435 | 0.320435 | -0.020% | 0.321569 | 0.321568 | +0.333% | 0.000% |
| L_PORT_MAST | ground6m | 0.733000 | 0.732422 | 0.732666 | -0.046% | 0.733333 | 0.733333 | +0.045% | 0.033% |
| L_BRIDGE_ARCH | surface | 0.546900 | 0.540218 | 0.540218 | -1.222% | 0.494431 | 0.494431 | -9.594% | 0.000% |
| S_SHOP_TUBE | sidewalk1m5 | 0.619500 | 0.619141 | 0.619629 | +0.021% | 0.619608 | 0.619608 | +0.017% | 0.079% |
| S_SHOP_LED_NEUTRAL | sidewalk1m5 | 0.658400 | 0.658203 | 0.658203 | -0.030% | 0.658824 | 0.658824 | +0.064% | 0.000% |
| S_SHOP_WARM | sidewalk1m5 | 0.529700 | 0.529297 | 0.529785 | +0.016% | 0.533333 | 0.533333 | +0.686% | 0.092% |

### T1 (256²)

| Type | Điểm | XD6 E | Node16F | GPU16F | E error16F | Node8 | GPU8 | E error8 | Max node/GPU |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| L_HPS_COBRA | road | 0.638700 | 0.631348 | 0.631347 | -1.151% | 0.635294 | 0.635294 | -0.533% | 0.000% |
| L_HPS_COBRA | wall3m | 0.301800 | 0.293030 | 0.293091 | -2.886% | 0.290196 | 0.290196 | -3.845% | 0.021% |
| L_HPS_COBRA | ground6m | 0.449000 | 0.446533 | 0.446655 | -0.522% | 0.447059 | 0.447059 | -0.432% | 0.027% |
| L_LED_COBRA | road | 0.699100 | 0.690918 | 0.690918 | -1.170% | 0.690196 | 0.690196 | -1.274% | 0.000% |
| L_LED_COBRA | wall3m | 0.330300 | 0.320679 | 0.320801 | -2.876% | 0.321569 | 0.321569 | -2.643% | 0.038% |
| L_LED_COBRA | ground6m | 0.491400 | 0.488525 | 0.488892 | -0.510% | 0.486275 | 0.486274 | -1.043% | 0.075% |
| L_POLE_ARM | road | 0.546900 | 0.537598 | 0.538086 | -1.612% | 0.541176 | 0.541176 | -1.047% | 0.091% |
| L_POLE_ARM | wall3m | 0.321300 | 0.308105 | 0.308350 | -4.031% | 0.309804 | 0.309804 | -3.578% | 0.079% |
| L_POLE_ARM | ground6m | 0.336800 | 0.335083 | 0.335327 | -0.437% | 0.333333 | 0.333333 | -1.029% | 0.073% |
| L_HERITAGE_GLOBE | ground1m | 0.496400 | 0.468628 | 0.468871 | -5.546% | 0.470588 | 0.470588 | -5.200% | 0.052% |
| L_HERITAGE_GLOBE | wall3m | 0.434000 | 0.404175 | 0.404297 | -6.844% | 0.403922 | 0.403922 | -6.931% | 0.030% |
| L_HERITAGE_GLOBE | ground6m | 0.101700 | 0.103668 | 0.103729 | +1.995% | 0.101961 | 0.101961 | +0.256% | 0.059% |
| L_PARK_POST | ground1m | 0.448800 | 0.420166 | 0.420206 | -6.371% | 0.423529 | 0.423529 | -5.631% | 0.010% |
| L_PARK_POST | wall3m | 0.397900 | 0.374878 | 0.374878 | -5.786% | 0.376471 | 0.376471 | -5.386% | 0.000% |
| L_PARK_POST | ground6m | 0.076000 | 0.077942 | 0.077942 | +2.555% | 0.078431 | 0.078431 | +3.199% | 0.000% |
| L_PORT_MAST | underMast | 0.763900 | 0.762695 | 0.762695 | -0.158% | 0.760784 | 0.760785 | -0.408% | 0.000% |
| L_PORT_MAST | wall3m | 0.095400 | 0.095123 | 0.095184 | -0.226% | 0.094118 | 0.094118 | -1.344% | 0.064% |
| L_PORT_MAST | ground30m | 0.320500 | 0.320312 | 0.320557 | +0.018% | 0.317647 | 0.317647 | -0.890% | 0.076% |
| L_PORT_MAST | ground6m | 0.733000 | 0.731689 | 0.732178 | -0.112% | 0.729412 | 0.729412 | -0.490% | 0.067% |
| L_BRIDGE_ARCH | surface | 0.546900 | 0.521761 | 0.520674 | -4.795% | 0.509782 | 0.509782 | -6.787% | 0.208% |
| S_SHOP_TUBE | sidewalk1m5 | 0.619500 | 0.619141 | 0.619629 | +0.021% | 0.619608 | 0.619608 | +0.017% | 0.079% |
| S_SHOP_LED_NEUTRAL | sidewalk1m5 | 0.658400 | 0.658203 | 0.658203 | -0.030% | 0.658824 | 0.658824 | +0.064% | 0.000% |
| S_SHOP_WARM | sidewalk1m5 | 0.529700 | 0.529297 | 0.529785 | +0.016% | 0.533333 | 0.533333 | +0.686% | 0.092% |

## 5. Refresh, draws, chương trình sau warm

| Profile | Stand10s static | Walk30m static | Drive300m static | Dusk45s static | Gap dusk min s | Dynamic frames stand/walk/drive/dusk | Draw/refresh static | Draw/frame dyn (có xe) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T3 | 0 | 1 | 17 | 24 | 1 | 100/30/100/90 | 1 | 1 |
| T2 | 0 | 1 | 17 | 24 | 1 | 100/30/100/90 | 1 | 1 |
| T2M | 0 | 1 | 17 | 24 | 1 | 100/30/100/90 | 1 | 1 |
| T1 | 0 | 1 | 17 | 24 | 1 | 0/0/0/0 | 1 | 0 |

Drive đi 30→180→30m trên cùng phố, tổng300m, xấp xỉ distance/16. Xe fixture di chuyển cùng player trong đường thử; runtime chỉ đọc matrices. Dynamic renders bằng frames trên T3/T2/T2M, 0 trên T1. Một draw instanced mỗi refresh nonempty và mỗi frame có xe; vùng rỗng chỉ clear. Dusk17:30→18:15 ở60× dùng clock tổng45s, ghi timeline90ticks, không phải thời gian chạy Chromium.

Lượt đầu `probe_initial/` trượt gate draw vì đường lái đi hẳn ra ngoài phố200m và xa xe fixture: empty layers chỉ clear. Đã giữ raw, đổi đường thử quay lại và cho xe QA đi cùng; không thêm draw rỗng để làm đẹp counter. Các lượt `final_probe/`, `probe_debug/`, `probe_dither/`, `probe_precision/` giữ lỗi extra dynamic mirror: world position nội suy quad bị lệch bởi raster precision. Bản cuối lấy texel centres từ gl_FragCoord; không nới tolerance. `probe.json` là kết quả cuối đang báo cáo.

## 6. Regression, static gates và phạm vi

| Lệnh/suite | Pass | Fail | Skip | Giây |
| --- | --- | --- | --- | --- |
| Base root --test-concurrency=1 | 2044 | 18 | 38 | 586.760 |
| Final root --test-concurrency=1 | 2060 | 18 | 38 | 592.479 |
| XB4c riêng | 16 | 0 | 0 | 0.512 |

So theo test name (cùng concurrency1): 0 lỗi mới, 0 lỗi base biến mất. Raw `tests_base.txt`, `tests_final.txt`, comparator `suite_comparison.json`. 38 skip là môi trường/đầu vào thiếu, không coi là pass. Không cài npm/pip; các lỗi nền dưới đây giữ nguyên:

- tests/a12_n2_split.test.mjs
- tests/a13_2d.test.mjs
- tests/a16a_facade.test.mjs
- resize uses premultiplied alpha and dilation does not grow cutout coverage
- tests/a4_cde_art.test.mjs
- J5 corridor sites, all placement records and total TIER 1 triangles retain the base contract
- all shipped VI/EN keys and text are complete and intact
- E10 every pinned Git, host or box input declares its environment contract
- E15 allowed shader statements are pinned; interfaces and texture reads equal base
- E3b A: toàn bộ hero keep có số phận, không còn mất không giải thích
- X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures
- X0a all static shader targets exist
- every J11 CSS rule excludes the desktop HUD
- two generator runs produce byte-identical checked-in outputs
- tests/ld_queue_frontage.test.mjs
- tests/ld_queue_server.test.mjs
- rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice
- tests/ui3_brand.test.mjs

`node tools/waterbfs.mjs`: base 5/5, final 5/5. `tools/diag.mjs` không chạy theo scope XB4H. Không dùng game assets hoặc server game.

Full patch_audit có 7 target thiếu kế thừa, base cũng 7; không sửa module ngoài scope. Riêng hai target XB4c có mặt đúng một lần trong cả bốn ShaderLib lit, 0 target thiếu (`static_checks.json`, node tests). PROVIDED regex: 11/11 match bằng new RegExp(re,'m'), raw spec lines trong `spec_provides.txt`, kết quả `provides.txt`.

Import bare Node không DOM cho cả sáu module đạt. Runtime imports chỉ Three, gfx modules và shopsigns; không network API, WebGL1, game hook hoặc existing consumer mới. Scope và KNOWLEDGE prefix được script kiểm; chỉ append một section ở cuối. Fixture dưới64KiB, evidence dưới100MB.

### git diff --stat noibo

```text
KNOWLEDGE.md                       |  14 +
 docs/XB4c_REPORT.md                | 264 ++++++++++++++++++
 docs/gfx/XB4c_LIGHT.md             | 197 ++++++++++++++
 js/gfx/light/headlights.js         |  43 +++
 js/gfx/light/index.js              |  28 ++
 js/gfx/light/lamps.js              |  83 ++++++
 js/gfx/light/light_data.js         | 529 +++++++++++++++++++++++++++++++++++++
 js/gfx/light/lightgrid.js          | 298 +++++++++++++++++++++
 js/gfx/light/spill.js              |  25 ++
 tests/fixtures/gfx_xb4c/xd6.json   | 493 ++++++++++++++++++++++++++++++++++
 tests/gfx_xb4c_grid.test.mjs       |  51 ++++
 tests/gfx_xb4c_headlights.test.mjs |  12 +
 tests/gfx_xb4c_sources.test.mjs    |  80 ++++++
 tools/gfx/xb4c_data.mjs            |  25 ++
 tools/qa/gfx/xb4c_probe.html       | 137 ++++++++++
 tools/qa/gfx/xb4c_probe.mjs        |  26 ++
 16 files changed, 2305 insertions(+)
```

## 7. Decisions taken (mọi provisional)

Các lựa chọn chưa có số ràng buộc trong XD6 được đánh dấu `// PROVISIONAL (XB10/XH1)` trong nguồn và mô tả API:

- MRT thứ hai giữ bốn cardinal wall irradiance ở1.5m; không thêm draw. RGB/G dùng chromaticity chung cho wall, A green-weighted height có bias32/scale64. Khi chồng nhiều nguồn đây là moment approximation.
- Chiều cao ngoài plane chuẩn: inverse-cube footprint3m, tối đa×4, top fade3m. Arch chưa có receiver/I0: receiver quay xuống6m trên đầu, I0=E×36; height âm + exp fade3m. Extra caller/XB9 phải thay bằng placement duyệt.
- Soft radial cutoff outer20%; shop edge .5m ngang, .25m facade, .75m cuối, wall hướng về opening; beam quadratic range fade. Không thay I0/bat/cone/target của lamp catalogue. Omni downBias không nhân lần nữa vì build_xd6 không dùng khi suy E.
- T3 spec là isotropic GGX/Schlick từ bốn nearest, lấy specularColorBlended của PhysicalMaterial r186; chưa có tuning/look riêng.
- RGBA8 exposure power-of-two min2, peak estimate tại nguồn/shop opening với headroom1.05. Có khả năng clip peak chồng/động ngoài các điểm estimate; không claim fallback hết banding.
- WeatherHeads height classifier Y tuyệt đối ≥18/8.5/6m; thiếu foot elevations. Props thiếu y dùng world.groundHeight+.25m; deep-night join sunEl<-12 dùng age165s. Caller có dữ liệu chân phải cấp chính xác.
- Opening width3.5m vì SHOP_SIGNS không có width. Vị trí lẫn từ ăn/uống và retail được chọn có seed để đủ quota25% warm; chỉ-food luôn warm, civic thắng khi trùng. Mọi quota/màu còn lại lấy XD6.
- Dynamic sizes256/256/128, vehicle caps96/64/32, radius120m (giới hạn task). Offsethead/tail ±1m/.65m, head amplitude1 và tail radius2m/I0.12 chưa có photometry XD6. Inner beam=.7 outer là fallback dùng trong generator XD6.
- Một emitter aggregate mỗi ornate post. Park lấy head thực trên mesh thấp hiện có, không nâng mesh tới catalogue3.8m. Window spill là cut được phép vì thiếu registry facade/window cheap; không cố giải mã procedural window pixels.

## 8. Self-critique, handoff và still open

Lưới .75m đã blocky, T1 1.5m và headlight T2M3m rõ hơn; không có occlusion nên sáng xuyên tường. Height/cardinal/chromaticity moments không giải được mọi giao thoa/normal chéo. RGBA8 có banding/height rounding và khả năng clipping peak động. Thiếu window spill. Không so look hoặc timing bằng SwiftShader, không tuyên bố60FPS; XH1/XB10 cần GPU thật/Gate B.

XB4H phải hide đúng POOL_MESH_NAMES, cấp unculled propsLists/cao độ, order cloud→grid→puddles, warm patched scene/actors và splat trước Start, nối update/dispose theo cờ. Không hide lechan_pools/halos: đèn tượng chưa collect. Bẫy buildLampPools đọc culled props_lamp_pools.count/matrices chỉ được ghi nhận, không sửa ngoài scope. XB4d/XB4H dùng helper cho rain brightness×(1+3×grid) theo XD6§5.3 và fog lamp RGB. XB7 dùng frozen headlightClassFor/aOpt/classFor cùng patch cho instanced/skinned Standard.

Còn ngoài scope: CITYX40/60, nguồn mast/bridge arch/monument được duyệt, façade ground-floor windows, hiệu chỉnh vertical/spec/dynamic photometry provisional và real GPU. Actual city source counts chờ XB4H feed registry thật; fixture counts ở trên không thay thế kiểm kê đó.

## 9. Commit và sai lệch quy trình

| Commit | Nội dung | Footer |
| --- | --- | --- |
| 4ffb483 | XB4c: test lưới ánh sáng đêm (đỏ trên base) | đạt |
| 98a828b | XB4c: dữ liệu đèn XD6 sinh tự động + phân loại đèn theo phố, giờ bật/tắt, đèn cửa hàng (lamps.js, spill.js) | đạt |
| 109414b | XB4c: lưới ánh sáng thế giới quanh người chơi + vá shader cộng ánh đèn (lightgrid.js, installLightGrid) | đạt |
| eb4b84a | XB4c: lớp đèn pha xe động (headlights.js) | đạt |
| a7989ab | XB4c: đầu dò SwiftShader (công cụ QA) | THIẾU |

Commit QA `a7989ab` được tạo thiếu footer `Co-Authored-By: gpt-6.1-sol <noreply@openai.com>`. Đây là sai sót metadata; giữ nguyên lịch sử theo lệnh không squash/amend/rewrite. Commit tài liệu dùng đúng footer; không có tính năng/QA còn dang dở. Do sai lệch metadata chưa thể sửa trong ràng buộc này, trạng thái hành chính giữ PARTIAL dù các gate kỹ thuật của XB4c đạt.

STATUS: PARTIAL: 1–6 code/QA/tài liệu hoàn tất; còn footer Co-Authored-By thiếu ở commit5 a7989ab, không sửa lịch sử theo yêu cầu.
