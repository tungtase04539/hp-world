# XB1 — building typing, kit grammar, variants (2026-11-05)

Base trong hộp: `2a1d7f4679a990b838f1fa6419f270a6d45347bb` (tag local `noibo`, snapshot duy nhất; không có lịch sử host). Không push. Không runtime import mới; mọi file ngoài KNOWLEDGE là file mới trong allowlist.

Kết quả: lớp dữ liệu mới chạy được độc lập trong Node, golden f1–3, legacy parity, grammar và G1/G2 đạt. Chưa GO: trần 85% family trong CITYX không đạt theo chính luật E6; brand-grep toàn repo kế thừa lỗi nền. Không thay nhãn tube thành generation-family để lách gate. Các soft targets còn hụt được báo bên dưới.

## Đầu vào và tính toàn vẹn

Manifest kiểm 30/30 đầu vào: PASS. CSV SHA-256 `83afe6992b938fa3234c1dce61eabf1274d7e52792be242fc70cc5359b1a7d92`. Toàn bộ per-file hash/bytes nằm inputs.json; kit hash cũng kiểm trong index test. Không chạy gen_xd2.mjs hoặc ref_assemble.mjs.

| Input | SHA-256 | Bytes | Match |
| --- | --- | --- | --- |
| kits/civic.json | e77d2287e74e319bd1fdfbb19d6597ec048fc0890c0b1ac15b7d25b038276ad9 | 38922 | true |
| kits/collective_old.json | a27c39a20f1796d2f38f4f5e17ca5e7f2c284ac196be42e16dd05e03bda13bf9 | 33459 | true |
| kits/f10_suburban.json | 37d4255190412de395274d6f82b3fe464e9557b5b9b12f0c5eeafb003a5105b4 | 30112 | true |
| kits/f11_estate.json | 2854360a89313d4c240526bcd86e6665d214e014f7bd58e78612e5c1f8dcce07 | 37367 | true |
| kits/f12_roadside.json | 9d48764d0b27c745133a587fa9e2646b4912c9159f43174bfd5db1bf8937f2f4 | 36526 | true |
| kits/fr_shop.json | 875d5e5c3637d28f1abc431abc7d30d81e1aa38b82ee48d509f7e34b3bda0459 | 26323 | true |
| kits/fr_villa.json | aa8e1d04523e762e0e3c58c97eb5c3208c10429426a26c3e7ccb24507db1cda4 | 22534 | true |
| kits/highrise_new.json | 208f224bcd53ffa15a142eebe2ef9593abc870b1e7c0fcbd9f52100c6deeccdf | 19231 | true |
| kits/market.json | 6657208093d7becfa91262500989dfc917d811d3e9dec2789362dfd5fedc1146 | 19664 | true |
| kits/port_warehouse.json | 6bdd0ce0748a31bc512c393bd27c47c71b1acd83b545c5d78a45c8b5eaf894e2 | 20792 | true |
| kits/temple.json | f71847b152b35a1112fa79aeeacdf6ee6a977eff0d45a9b1b3713ec6f9288944 | 25981 | true |
| kits/tube_90s.json | ba29a6049bf78075e51dc963b0d0466690ec535d144acd829bac4f58c59a71fb | 28581 | true |
| kits/tube_new.json | ba61d61ac6fc06c75b5183ca6189fc3ef62900a636cbf364ddf9f47a66ed5bc0 | 22698 | true |
| kits/tube_old.json | aff42e75b68ac0fefd42b836bfd8b2fa0bbe4f6143e2471f6b2f877f097692f6 | 30074 | true |
| materials/f10_12_shared_materials.json | ad6b2733530ba93154cda0f0481bb7668c3129919ec45e19121c3847c32d20ad | 21710 | true |
| materials/f123_materials.json | fa3011f309f51557c80350bf192fea1de6bff1030d0bc14401aa98b2431e7032 | 58655 | true |
| materials/f456_materials.json | 531f8353061900a3e68d2726cd56336fbc4109e14ec5fd74b4140ae6642ba577 | 10426 | true |
| materials/f789_matextra.json | cab736e128f6a9146efabd67195d752558ab0a8b0650d41093044fa659f6f93f | 1077 | true |
| ref/f123/gen_xd2.mjs | 3d7550c1dd9dd3a0f391ebb1e60a53062aea3fe1a5be8cf16c82200313e88daf | 30757 | true |
| ref/f123/kits.mjs | d08921e51ad67c84b12e75a1bc1d00f54fba9b42548bfde6f0ad7b6925820a3c | 46059 | true |
| ref/f123/variant.mjs | 47cdc6f1e7012b95efeee53a9e40819179398c4abb1524c58e0ded7f25ad2606 | 4455 | true |
| ref/f456/ref_assemble.mjs | 1be4c11a6c92ebbfcc0beaa099de4495a6371f07df978711708cacab1a37c557 | 22846 | true |
| reports/f123_report.json | 9ecb0b5957c3295da19604c4cad42822a96e829d690270347d82bab56094889a | 1616 | true |
| reports/f456_ref_report.json | 9f4422f3c413cb89d6f5db79d84307eb94c0c6a77f04eecb02b36b3ee383138e | 7965 | true |
| spec/D3-K_shopfront_slot.json | 36920b0f209da3d01e82e4eb1d47d0ede8fceddab79718c772c34e6c8f4d93ed | 18354 | true |
| spec/XD2-F10-12.md | 8be272e1c604359a99b3da60cada526d0260ba98eacb37cd18964b40271c21cd | 19452 | true |
| spec/XD2-f123.md | 28237f7c9dc6f01eab64f7f638b1b584d7c9b5d996cb43406a4187505d36c899 | 16954 | true |
| spec/XD2-f456.md | 4a93c6358248fd34d92aad8be423e698ce0a3765d3474786cb5f2aa326ff6348 | 19128 | true |
| spec/XD2-f789.md | 4688b2d64a980b0a5df66e25c9acaec705e718b9beeeb546d4ec4cb132fbdc0e | 19813 | true |
| /work/attach/J9F-in/ov_cityx.csv | 83afe6992b938fa3234c1dce61eabf1274d7e52792be242fc70cc5359b1a7d92 | 17360845 | true |

## Chuẩn hoá dialect

| Kit | Dialect / RNG | Params | Signature keys | Unmapped (lý do) |
| --- | --- | --- | --- | --- |
| tube_old | XD2-f123 / seq | 29 | 26 | 0 |
| tube_90s | XD2-f123 / seq | 25 | 23 | 0 |
| tube_new | XD2-f123 / seq | 23 | 21 | 0 |
| fr_shop | XD2-f123 / seq | 25 | 23 | 0 |
| fr_villa | XD2-f123 / seq | 29 | 27 | 0 |
| collective_old | XD2-f456 / seq | 34 | 10 | params.decals: Derived decoration rates belong to XB2/XD5, not a building-level draw. |
| highrise_new | XD2-f456 / seq | 23 | 13 | dims.podiumSetback: Footprint-dependent assembler rule retained verbatim; XB2 applies it. |
| port_warehouse | XD2-f456 / seq | 33 | 12 | 0 |
| civic | XD2-f789 / salted | 54 | 12 | 0 |
| market | XD2-f789 / salted | 33 | 9 | 0 |
| temple | XD2-f789 / salted | 40 | 13 | 0 |
| f10_suburban | XD2-F10-12 / salted | 71 | 18 | 0 |
| f11_estate | XD2-F10-12 / salted | 61 | 16 | styles.indochine.roofMat: Retained as styleRoofMat; XB2 chooses it over general roofMat for indochine.; rowGrammar.rowDesign: A shared row design requires a multi-building row context; the current per-building API retains independent style/floor/colour draws.; rowGrammar.endCap: Corner-specific floor, tower and balcony overrides need row endpoint context; not sampled by this adapter.; params.balcony.perFloor: Per-floor occupancy prose remains an XB2 placement rule; balcony type/depth are sampled here. |
| f12_roadside | XD2-F10-12 / salted | 77 | 28 | subkits.temporary.age: Retained as subkitAge; XB2 uses this override for temporary buildings. |

f1–3 params/neighbour keys/minDistance giữ nguyên. f4–6 dist → choice/range/beta/bool/switch, linear pExpr parser, Poisson finite choices 0..48 (tail dồn cuối), flat grid có ground/upper, doorPattern vị trí D/W/O và yard stack hash. f7–9 switch theo style; f7–12 salted từng param theo spec. f10–12 archetype/subkit/style switch, int/norm/bag, context-only defaults; f11 chọn subset deviations condition ≥2. Các bảng paramSources/declaredAliases kiểm distribution leaves trong params/dims/styles/archetypes/subkits/programmes/age/roofParams; prose và row-wide assembly được ghi riêng. Sig bucket giữ từ note; mỗi signature/neighbour key có param.

Paint-only tables: 14 kit, 50 mục token chưa có albedo hex trong attach (có lặp giữa style). Không đặt màu thay thế giả. Phần này cần XB3; params literal paint hiện đều có palette dùng được cho RB. For Claude Design: D3-K slot frame centre khác note bottom-left trong f123; một số mái thật RB không có option thiết kế; indochine roofMat và temporary age là override được giữ riêng; body params f4 per-flat là template cho XB2. panel chưa có era hint. f11 rowDesign/endCap còn thiếu context hàng nên adapter ghi unmapped thay vì giả định đã lắp.

## Fidelity và parity

| Kit | Mẫu cơ sở | Marginals đo (gồm context) | Sai số discrete lớn nhất (pp) | Mean error/range lớn nhất | Remeasure branches | Unchecked |
| --- | --- | --- | --- | --- | --- | --- |
| tube_old | 20000 | 29 | 1.000000 | 0.002856 | 0 | 0 |
| tube_90s | 20000 | 25 | 0.825000 | 0.002713 | 0 | 0 |
| tube_new | 20000 | 23 | 0.900000 | 0.001983 | 0 | 0 |
| fr_shop | 20000 | 25 | 0.815000 | 0.002491 | 0 | 0 |
| fr_villa | 20000 | 29 | 0.750000 | 0.002491 | 0 | 0 |
| collective_old | 20000 | 37 | 1.060000 | 0.003790 | 0 | 0 |
| highrise_new | 20000 | 35 | 1.512319 | 0.011109 | 0 | 0 |
| port_warehouse | 20000 | 149 | 1.808479 | 0.016517 | 18 | 0 |
| civic | 20000 | 80 | 1.592200 | 0.008562 | 0 | 0 |
| market | 20000 | 39 | 1.475410 | 0.004736 | 0 | 0 |
| temple | 20000 | 63 | 1.773547 | 0.014691 | 0 | 0 |
| f10_suburban | 20000 | 110 | 1.872146 | 0.009845 | 1 | 0 |
| f11_estate | 20000 | 102 | 1.994728 | 0.010915 | 1 | 0 |
| f12_roadside | 20000 | 148 | 1.806785 | 0.017551 | 0 | 0 |

Giữ ngưỡng ±2 percentage points và mean ±2% source range. Branch ít mẫu có sai số >2pp được đo độc lập 20.000 mẫu với ctx pin selector; raw initial và remeasurement đều lưu. F12 petrol/temporary/site được đo riêng ngoài kiosk default. Không đổi seed để chọn kết quả. Constant fields được kiểm bằng phân bố một giá trị. F11 deviation marginal tính độc lập bằng Poisson-binomial condition ≥2. Independent grid reader kiểm ground/upper flat states (kể cả keep 0,35), door count, per-position share của dock/open rows và container kind/height/colour với luật re-roll/rust. Non-dock door rows được kiểm bằng absorbing-state probabilities độc lập cho luật reject-adjacent/max40 của reference; grammar prose vẫn mở. F1–3 canonical params byte-equal JSON serialization nguồn, 5×2.000 seeds×2 ctx×2 near golden deep-equal sampleOnce/signature/sample; hai module workers khớp.

## Phân loại và coverage

Core 44032 buildings, 6715 fingerprints; legacyRS so fpRenderStyle trích từ citygen text: 0 khác, no-fingerprint giữ STYLE. Không pin data count trong test. Rule order/provenance/record contract xem docs/gfx/XB1_TYPING.md.

| Rule | Family / sub | Core hits | CITYX hits | Source |
| --- | --- | --- | --- | --- |
| landmark | landmark | 137 | 0 | civic.json#typing.excluded |
| rb_civic | civic / civic.office | 249 | 12 | civic.json#typing.rb |
| ov_religious | temple | 0 | 6 | temple.json#typing.osm |
| ov_school | civic / civic.school | 0 | 20 | civic.json#typing.osm |
| ov_hospital | civic / civic.hospital | 0 | 2 | civic.json#typing.osm |
| ov_civic | civic / civic.office | 0 | 5 | civic.json#typing.osm |
| ov_market | market | 0 | 1 | market.json#typing.osm |
| cityx_mall | market / market.mall | 0 | 1 | market.json#styles.trade |
| ov_office_hotel | highrise_new / highrise_new.office | 0 | 27 | highrise_new.json#maps_from |
| ov_apartments_high | highrise_new / highrise_new.apartment | 0 | 1 | highrise_new.json#maps_from |
| ov_apartments | collective_old | 0 | 29 | collective_old.json#maps_from |
| osm_school | civic / civic.school | 0 | 0 | civic.json#typing.osm |
| osm_hospital | civic / civic.hospital | 0 | 0 | civic.json#typing.osm |
| osm_civic | civic / civic.office | 0 | 0 | civic.json#typing.osm |
| osm_market | market | 0 | 0 | market.json#typing.osm |
| osm_retail_market | market | 0 | 0 | market.json#typing.osm |
| osm_temple | temple | 0 | 0 | temple.json#typing.osm |
| osm_petrol | f12_roadside / f12_roadside.petrol | 0 | 0 | f12_roadside.json#footprintRule |
| osm_site | f12_roadside / f12_roadside.site | 0 | 0 | f12_roadside.json#footprintRule |
| osm_kiosk | f12_roadside / f12_roadside.kiosk | 0 | 0 | f12_roadside.json#footprintRule |
| osm_warehouse | port_warehouse | 0 | 1 | port_warehouse.json#maps_from |
| osm_temporary | f12_roadside / f12_roadside.temporary | 0 | 0 | f12_roadside.json#footprintRule |
| osm_highrise | highrise_new | 0 | 0 | highrise_new.json#maps_from |
| osm_suburban | f10_suburban | 0 | 0 | f10_suburban.json#footprintRule |
| ring_estate_tag | f11_estate | 0 | 0 | f11_estate.json#footprintRule |
| fp_tube_old | tube | 1713 | 0 | tube_old.json#rb |
| fp_colonial | fr_shop | 395 | 0 | fr_shop.json#rb |
| fp_neoclassical | fr_villa | 0 | 0 | fr_villa.json#rb |
| fp_villa | fr_villa | 30 | 0 | fr_villa.json#rb |
| fp_apartment | collective_old | 193 | 0 | collective_old.json#maps_from |
| fp_glass_narrow | tube | 63 | 0 | tube_new.json#rb |
| fp_glass_office | highrise_new | 8 | 0 | highrise_new.json#maps_from |
| fp_hotel_tower | highrise_new | 10 | 0 | highrise_new.json#maps_from |
| fp_civic | civic | 0 | 0 | civic.json#typing.rb |
| fp_temple | temple | 15 | 0 | temple.json#typing.rb |
| fp_market | market | 4 | 0 | market.json#typing.rb |
| fp_construction | f12_roadside / f12_roadside.site | 50 | 0 | f12_roadside.json#footprintRule |
| fp_shed | port_warehouse | 145 | 0 | port_warehouse.json#maps_from |
| fp_tube_modern | tube | 74 | 0 | tube_new.json#rb |
| fp_tube | tube | 3621 | 0 | tube_old.json#rb |
| hero_pagoda | temple | 1 | 0 | temple.json#typing.rb |
| hero_petrol | f12_roadside / f12_roadside.petrol | 4 | 0 | f12_roadside.json#footprintRule |
| hero_market | market | 2 | 0 | market.json#typing.rb |
| hero_school | civic / civic.school | 3 | 0 | civic.json#typing.rb |
| hero_site | f12_roadside / f12_roadside.site | 0 | 0 | f12_roadside.json#footprintRule |
| hero_tall | highrise_new | 0 | 0 | highrise_new.json#maps_from |
| hero_office | civic / civic.office | 23 | 0 | civic.json#typing.rb |
| rb_french_shop | fr_shop | 167 | 0 | fr_shop.json#rb.when |
| rb_old | tube | 5878 | 668 | tube_old.json#rb.when |
| rb_office | civic / civic.office | 6 | 2 | civic.json#typing.rb |
| rb_villa | fr_villa | 193 | 18 | fr_villa.json#rb |
| rb_ktt | collective_old | 30 | 6 | collective_old.json#maps_from |
| rb_glass | highrise_new | 5 | 0 | highrise_new.json#maps_from |
| rb_shed | port_warehouse | 237 | 44 | port_warehouse.json#maps_from |
| rb_tube | tube | 30776 | 3620 | tube_90s.json#rb.when |
| tiny_sidewalk | f12_roadside / f12_roadside.kiosk | 0 | 0 | f12_roadside.json#footprintRule |
| tiny_backyard | f12_roadside / f12_roadside.temporary | 0 | 0 | f12_roadside.json#footprintRule |
| suburban | f10_suburban | 0 | 0 | f10_suburban.json#footprintRule |
| estate_row | f11_estate | 0 | 0 | f11_estate.json#footprintRule |
| untagged_tall | highrise_new / highrise_new.apartment | 0 | 4 | highrise_new.json#maps_from |
| e6_tube | tube | 0 | 46072 | E6.md item 4 |
| e6_mid_office | highrise_new / highrise_new.office | 0 | 27 | E6.md item 4 |
| e6_mid_apartment | collective_old | 0 | 2125 | E6.md item 4 |
| e6_large_warehouse | port_warehouse | 0 | 130 | E6.md item 4 |
| e6_large_apartment | collective_old | 0 | 47 | E6.md item 4 |
| civic_guess | civic / civic.office | 0 | 0 | civic.json#typing.untagged |
| fallback | tube | 0 | 153 | tube_90s.json#rb.when |

Tube generation được chọn bằng bảng first-match tubeGenerations trong cùng JSON sau primary family rule; share/salt không hard-code trong classifier. Primary rule-hit counts ở trên, generation chỉ chọn kit. classify_rule_move.json đối chiếu hash mọi kết quả core/CITYX trước/sau lần chuyển logic sang JSON: không đổi.

| Generation rule | Predicate | Kit | Source |
| --- | --- | --- | --- |
| tube_gen_modern | {"eq":["legacyRSName","MODERN"]} | tube_new | tube_new.json#rb.when |
| tube_gen_tall | {"gte":["resolvedFloors",6]} | tube_new | tube_new.json#rb.when |
| tube_gen_mid_90s | {"and":[{"gte":["resolvedFloors",4]},{"share":{"p":0.75,"salt":"tube-generation"}}]} | tube_90s | tube_90s.json#rb.when |
| tube_gen_mid_new | {"gte":["resolvedFloors",4]} | tube_new | tube_new.json#rb.when |
| tube_gen_low_old | {"share":{"p":0.55,"salt":"tube-generation"}} | tube_old | tube_old.json#rb.when |
| tube_gen_low_90s | {} | tube_90s | tube_old.json#rb.when |

### Histogram core

| Family | Count |
| --- | --- |
| tube | 42125 |
| port_warehouse | 382 |
| fr_villa | 223 |
| collective_old | 223 |
| fr_shop | 562 |
| civic | 281 |
| f12_roadside | 54 |
| landmark | 137 |
| temple | 16 |
| market | 6 |
| highrise_new | 23 |

| Ring | Family | Count |
| --- | --- | --- |
| core | tube | 42125 |
| core | port_warehouse | 382 |
| core | fr_villa | 223 |
| core | collective_old | 223 |
| core | fr_shop | 562 |
| core | civic | 281 |
| core | f12_roadside | 54 |
| core | landmark | 137 |
| core | temple | 16 |
| core | market | 6 |
| core | highrise_new | 23 |

| District proxy (500m cell + LM gần tâm ô) | Family histogram |
| --- | --- |
| -1,-1:cathedral | {"tube":1343,"fr_shop":96,"fr_villa":14,"civic":7,"f12_roadside":8,"port_warehouse":8,"collective_old":12,"temple":1,"landmark":1,"market":1} |
| -1,-2:nhnn | {"tube":599,"port_warehouse":46,"fr_shop":78,"civic":25,"collective_old":19,"f12_roadside":5,"fr_villa":10,"landmark":27,"temple":2,"market":2} |
| -1,-3:bridge_hvt | {"tube":118,"fr_villa":1,"port_warehouse":1,"collective_old":1} |
| -1,-4:bridge_hvt | {"tube":123} |
| -1,0:thptnq | {"tube":1316,"collective_old":17,"fr_shop":32,"fr_villa":10,"port_warehouse":2,"civic":9,"landmark":16,"temple":4,"f12_roadside":3} |
| -1,1:dennghe | {"tube":1795,"collective_old":10,"civic":7,"fr_shop":15,"fr_villa":5,"f12_roadside":2,"port_warehouse":2} |
| -1,2:chuahang | {"tube":2105,"fr_villa":7,"collective_old":4,"fr_shop":1,"highrise_new":1,"civic":2} |
| -1,3:dinhhk | {"tube":713,"fr_villa":6} |
| -2,-1:market | {"tube":1355,"collective_old":17,"port_warehouse":19,"civic":14,"fr_shop":16,"fr_villa":6,"highrise_new":1,"f12_roadside":3,"temple":3} |
| -2,-2:nhnn | {"tube":447,"port_warehouse":56,"fr_shop":10,"civic":6,"fr_villa":1,"collective_old":1,"temple":1} |
| -2,-3:bridge_binh | {"tube":64,"port_warehouse":4} |
| -2,-4:bridge_binh | {"tube":13} |
| -2,0:thcstp | {"f12_roadside":2,"tube":1377,"collective_old":9,"fr_shop":37,"market":2,"fr_villa":13,"port_warehouse":6,"highrise_new":2,"civic":17,"landmark":12} |
| -2,1:chuahang | {"landmark":4,"civic":7,"tube":1865,"port_warehouse":3,"collective_old":4,"f12_roadside":3,"fr_villa":4,"fr_shop":7} |
| -2,2:chuahang | {"tube":1817,"fr_villa":4,"landmark":10,"collective_old":1} |
| -2,3:chuahang | {"tube":109,"fr_villa":1} |
| -3,-1:market | {"tube":1515,"fr_villa":6,"port_warehouse":5,"collective_old":6,"fr_shop":3,"f12_roadside":2,"civic":2} |
| -3,-2:bridge_binh | {"tube":354,"port_warehouse":84} |
| -3,-3:bridge_binh | {"tube":59,"port_warehouse":25} |
| -3,0:dentamky | {"tube":801,"landmark":19,"fr_villa":5,"port_warehouse":3,"fr_shop":5,"collective_old":4} |
| -3,1:dentamky | {"tube":1607,"landmark":32,"fr_villa":7,"collective_old":1,"civic":1} |
| -3,2:chuahang | {"tube":688,"fr_villa":4} |
| -4,-1:dentamky | {"tube":620,"civic":1,"collective_old":1} |
| -4,-2:bridge_binh | {"tube":88,"port_warehouse":27} |
| -4,0:dentamky | {"tube":379,"fr_villa":2} |
| -4,1:dentamky | {"tube":222,"fr_villa":1} |
| 0,-1:nhaken | {"tube":958,"fr_shop":103,"civic":24,"landmark":3,"fr_villa":28,"collective_old":19,"port_warehouse":12,"f12_roadside":10,"highrise_new":7,"temple":2} |
| 0,-2:ubnd | {"collective_old":19,"port_warehouse":9,"fr_shop":75,"tube":610,"civic":15,"landmark":2,"f12_roadside":3,"fr_villa":29,"highrise_new":1} |
| 0,-3:ubnd | {"port_warehouse":1,"tube":3,"fr_villa":1} |
| 0,-4:ubnd | {"tube":18,"port_warehouse":3} |
| 0,0:quanhoa | {"civic":7,"tube":1621,"fr_shop":13,"port_warehouse":2,"collective_old":9,"fr_villa":8,"highrise_new":3,"landmark":1,"f12_roadside":1} |
| 0,1:dinhhk | {"tube":1918,"civic":7,"fr_villa":2,"fr_shop":13,"collective_old":6,"f12_roadside":2} |
| 0,2:dinhhk | {"tube":1995,"fr_villa":6,"collective_old":6,"landmark":8,"civic":4} |
| 0,3:dinhhk | {"tube":732,"fr_villa":4} |
| 1,-1:nhaken | {"tube":1250,"fr_shop":44,"fr_villa":7,"collective_old":18,"port_warehouse":3,"civic":13,"temple":1,"f12_roadside":1,"highrise_new":5} |
| 1,-2:port | {"tube":667,"port_warehouse":17,"f12_roadside":5,"fr_shop":4,"collective_old":14,"civic":56,"fr_villa":6,"highrise_new":1} |
| 1,-3:port | {"port_warehouse":5,"tube":32} |
| 1,0:station | {"tube":1644,"fr_villa":3,"landmark":1,"port_warehouse":1,"civic":11,"collective_old":10,"fr_shop":3,"f12_roadside":1,"highrise_new":1,"temple":1} |
| 1,1:viettiep | {"tube":1057,"fr_villa":6,"civic":22,"highrise_new":1,"f12_roadside":2,"market":1,"fr_shop":5,"collective_old":3,"port_warehouse":4,"temple":1} |
| 1,2:viettiep | {"tube":1746,"civic":5,"fr_villa":3,"collective_old":1} |
| 1,3:dinhhk | {"tube":245} |
| 2,-1:station | {"tube":1515,"collective_old":2,"fr_villa":3,"fr_shop":2,"civic":1} |
| 2,-2:port | {"tube":1281,"port_warehouse":11,"civic":3,"collective_old":1,"fr_villa":2} |
| 2,-3:port | {"tube":62,"port_warehouse":11} |
| 2,0:station | {"tube":1666,"collective_old":2,"fr_villa":5,"f12_roadside":1,"port_warehouse":5} |
| 2,1:viettiep | {"tube":584,"civic":2,"fr_villa":2} |
| 2,2:viettiep | {"landmark":1,"tube":115,"civic":1,"collective_old":1} |
| 3,-1:port | {"tube":249,"civic":6,"port_warehouse":1} |
| 3,-2:port | {"tube":139,"civic":4,"collective_old":1} |
| 3,0:viettiep | {"tube":300,"collective_old":4,"port_warehouse":6,"civic":2,"fr_villa":1} |
| 3,1:viettiep | {"tube":226} |

Coverage core: unmapped 0; CIVIC misses 0; religious misses 0; market misses 0; untagged VILLA/COL 0.

### Histogram cityx

| Family | Count |
| --- | --- |
| tube | 50513 |
| collective_old | 2207 |
| port_warehouse | 175 |
| highrise_new | 59 |
| civic | 41 |
| temple | 6 |
| market | 2 |
| fr_villa | 18 |

| Ring | Family | Count |
| --- | --- | --- |
| cityx | tube | 46225 |
| cityx | collective_old | 2201 |
| cityx | port_warehouse | 131 |
| cityx | highrise_new | 59 |
| cityx | civic | 27 |
| cityx | temple | 6 |
| cityx | market | 2 |
| band | tube | 4288 |
| band | port_warehouse | 44 |
| band | civic | 14 |
| band | fr_villa | 18 |
| band | collective_old | 6 |

| District proxy (500m cell + LM gần tâm ô) | Family histogram |
| --- | --- |
| -1,3:dinhhk | {"tube":432,"fr_villa":3} |
| -2,2:chuahang | {"tube":196,"fr_villa":2,"collective_old":1} |
| -2,3:chuahang | {"tube":105,"fr_villa":1} |
| -3,-2:bridge_binh | {"tube":26,"port_warehouse":10} |
| -3,1:dentamky | {"tube":303,"collective_old":1,"fr_villa":1} |
| -3,2:chuahang | {"tube":449,"fr_villa":4} |
| -4,-1:dentamky | {"tube":327,"collective_old":1,"civic":1} |
| -4,-2:bridge_binh | {"tube":81,"port_warehouse":27} |
| -4,0:dentamky | {"tube":236,"fr_villa":1} |
| -4,1:dentamky | {"tube":213,"fr_villa":1} |
| 0,3:dinhhk | {"tube":463,"fr_villa":2} |
| 1,2:viettiep | {"tube":213,"fr_villa":1,"civic":1} |
| 1,3:dinhhk | {"tube":238} |
| 2,-2:port | {"tube":155,"civic":2} |
| 2,1:viettiep | {"tube":174,"fr_villa":1} |
| 2,2:viettiep | {"civic":1,"tube":48,"collective_old":1} |
| 3,-1:port | {"tube":171,"civic":3,"port_warehouse":1} |
| 3,-2:port | {"tube":138,"civic":4,"collective_old":1} |
| 3,0:viettiep | {"tube":109,"port_warehouse":6,"civic":2,"fr_villa":1,"collective_old":1} |
| 3,1:viettiep | {"tube":211} |
| CITYX | {"tube":46225,"collective_old":2201,"port_warehouse":131,"highrise_new":59,"civic":27,"temple":6,"market":2} |

Coverage cityx: unmapped 0; CIVIC misses 0; religious misses 0; market misses 0; untagged VILLA/COL 0.

CSV join 48631/48651 = 99.958891%; unmatched 20, multiple nearest candidates 2, maximum accepted distance 14.975759 m. 104 committed cells, 80994 CSV rows. Band radius candidates 4371, RB matches 4370. 1 Overture record crossed the 1750m boundary after clipping and has no RB same seed; it joins its CSV UUID instead. Source-only coverage: {"religious":{"total":15,"landmarks":2,"misses":0},"market":{"total":3,"landmarks":0,"misses":0}}.

| CSV class/subtype | Raw CSV count | Rules in committed CITYX |
| --- | --- | --- |
| (empty)/(empty) | 80164 | {"e6_tube":46023,"e6_mid_apartment":2075,"e6_large_warehouse":88,"fallback":153,"e6_large_apartment":40,"e6_mid_office":27,"untagged_tall":3,"cityx_mall":1,"ov_market":1} |
| (empty)/civic | 13 | {"ov_civic":4} |
| (empty)/commercial | 21 | {"e6_large_warehouse":1,"e6_mid_apartment":7,"untagged_tall":1,"e6_large_apartment":1,"e6_tube":2} |
| (empty)/entertainment | 7 | {"e6_large_warehouse":1} |
| (empty)/medical | 2 | {"ov_hospital":1} |
| (empty)/religious | 15 | {"ov_religious":6} |
| apartments/residential | 40 | {"ov_apartments":29,"ov_apartments_high":1} |
| carport/outbuilding | 1 | {} |
| commercial/commercial | 9 | {"ov_office_hotel":7} |
| dormitory/residential | 1 | {"e6_large_warehouse":1} |
| garage/residential | 2 | {"e6_mid_apartment":2} |
| garages/residential | 2 | {"e6_large_warehouse":1} |
| hospital/medical | 22 | {"ov_hospital":1} |
| hotel/commercial | 7 | {"ov_office_hotel":5} |
| house/residential | 529 | {"e6_tube":46,"e6_mid_apartment":13,"e6_large_warehouse":4} |
| industrial/industrial | 2 | {"osm_warehouse":1} |
| kindergarten/education | 2 | {"ov_school":1} |
| library/civic | 1 | {"ov_civic":1} |
| office/commercial | 21 | {"ov_office_hotel":15} |
| public/civic | 3 | {} |
| residential/residential | 9 | {"e6_mid_apartment":3,"e6_tube":1,"e6_large_warehouse":2,"e6_large_apartment":1} |
| retail/commercial | 2 | {} |
| roof/outbuilding | 1 | {} |
| school/education | 12 | {"ov_school":6} |
| shelter/civic | 3 | {} |
| stadium/entertainment | 4 | {} |
| terrace/residential | 85 | {"e6_large_warehouse":32,"e6_mid_apartment":25,"e6_large_apartment":5} |
| train_station/transportation | 1 | {} |
| university/education | 13 | {"ov_school":13} |

| Legacy field | Before | After |
| --- | --- | --- |
| cityxCode | {"0":50854,"1":668,"2":341,"3":41,"4":1032,"5":45,"6":39,"7":1} | {"0":50531,"2":2207,"3":59,"5":175,"6":47,"7":2} |
| rsName | {"TUBE":50854,"VILLA":1032,"KTT":341,"GLASS":41,"CIVIC":40,"SHED":45,"OLD":668} | {"OLD":16029,"TUBE":19128,"MODERN":15375,"TEN":1113,"KTT":1094,"SHED":175,"GLASS":17,"TOWER":6,"CIVIC":47,"HOTEL":19,"VILLA":18} |

Before rsName là nhãn STYLE của mã generator 0–6; mall code 7 không có RS shader riêng trong CITYX, được ghi CIVIC trong histogram tên. Đây là nhãn tương thích để so bảng; mesh mall cũ không đổi.

CITYX family cap: 91 cells with ≥60 buildings exceed 85%. Real small footprints satisfy E6 area≤250 OR width≤8; no authorised rule can move enough into unrelated civic/villa/warehouse. Keep as hard FAIL pending XD7/E6 policy reconciliation.

| Cell | Family | Count | Total | Share |
| --- | --- | --- | --- | --- |
| 8,6 | tube | 561 | 588 | 0.954082 |
| 1,6 | tube | 523 | 572 | 0.914336 |
| 5,-1 | tube | 712 | 749 | 0.950601 |
| 5,5 | tube | 576 | 615 | 0.936585 |
| 0,4 | tube | 997 | 1007 | 0.990070 |
| 3,3 | tube | 605 | 641 | 0.943838 |
| 0,5 | tube | 546 | 570 | 0.957895 |
| 3,1 | tube | 786 | 794 | 0.989924 |
| 3,-2 | tube | 683 | 706 | 0.967422 |
| 7,-1 | tube | 592 | 647 | 0.914992 |
| 8,2 | tube | 466 | 488 | 0.954918 |
| 2,6 | tube | 572 | 626 | 0.913738 |
| 8,3 | tube | 808 | 823 | 0.981774 |
| -5,5 | tube | 560 | 603 | 0.928690 |
| 4,-1 | tube | 811 | 845 | 0.959763 |
| 4,1 | tube | 749 | 768 | 0.975260 |
| -5,0 | tube | 486 | 509 | 0.954813 |
| -3,4 | tube | 859 | 908 | 0.946035 |
| 1,4 | tube | 716 | 752 | 0.952128 |
| 4,3 | tube | 796 | 820 | 0.970732 |
| -4,2 | tube | 877 | 900 | 0.974444 |
| 8,0 | tube | 714 | 725 | 0.984828 |
| -4,3 | tube | 905 | 929 | 0.974166 |
| 4,2 | tube | 929 | 950 | 0.977895 |
| -5,6 | tube | 395 | 435 | 0.908046 |
| 8,5 | tube | 318 | 337 | 0.943620 |
| -5,3 | tube | 499 | 543 | 0.918969 |
| -1,5 | tube | 629 | 669 | 0.940209 |
| 4,5 | tube | 589 | 644 | 0.914596 |
| -1,4 | tube | 1025 | 1050 | 0.976190 |
| 7,6 | tube | 912 | 937 | 0.973319 |
| 4,-2 | tube | 791 | 809 | 0.977750 |
| 5,4 | tube | 686 | 726 | 0.944904 |
| 3,2 | tube | 402 | 425 | 0.945882 |
| 8,4 | tube | 666 | 683 | 0.975110 |
| 6,0 | tube | 472 | 477 | 0.989518 |
| 5,1 | tube | 469 | 505 | 0.928713 |
| 8,1 | tube | 859 | 882 | 0.973923 |
| 6,-1 | tube | 620 | 652 | 0.950920 |
| -4,5 | tube | 126 | 145 | 0.868966 |
| 7,1 | tube | 667 | 679 | 0.982327 |
| -2,6 | tube | 438 | 468 | 0.935897 |
| -2,4 | tube | 804 | 827 | 0.972189 |
| 7,0 | tube | 822 | 841 | 0.977408 |
| -2,3 | tube | 619 | 631 | 0.980983 |
| 6,6 | tube | 669 | 706 | 0.947592 |
| -4,4 | tube | 598 | 641 | 0.932917 |
| 5,6 | tube | 806 | 836 | 0.964115 |
| -3,5 | tube | 663 | 702 | 0.944444 |
| 3,6 | tube | 328 | 352 | 0.931818 |
| 8,-2 | tube | 452 | 482 | 0.937759 |
| -1,6 | tube | 438 | 466 | 0.939914 |
| 5,0 | tube | 713 | 720 | 0.990278 |
| 5,3 | tube | 444 | 461 | 0.963124 |
| -5,-1 | tube | 536 | 570 | 0.940351 |
| 2,5 | tube | 419 | 471 | 0.889597 |
| 1,5 | tube | 431 | 473 | 0.911205 |
| 7,2 | tube | 477 | 504 | 0.946429 |
| -5,1 | tube | 521 | 550 | 0.947273 |
| -3,6 | tube | 367 | 397 | 0.924433 |
| 7,4 | tube | 338 | 369 | 0.915989 |
| 0,6 | tube | 228 | 251 | 0.908367 |
| 3,-1 | tube | 260 | 272 | 0.955882 |
| -5,2 | tube | 517 | 540 | 0.957407 |
| 8,-1 | tube | 583 | 618 | 0.943366 |
| 6,5 | tube | 591 | 613 | 0.964111 |
| 7,-2 | tube | 423 | 471 | 0.898089 |
| -5,4 | tube | 191 | 203 | 0.940887 |
| 3,5 | tube | 470 | 537 | 0.875233 |
| 4,4 | tube | 456 | 509 | 0.895874 |
| -2,5 | tube | 656 | 708 | 0.926554 |
| 2,3 | tube | 618 | 646 | 0.956656 |
| -3,3 | tube | 817 | 873 | 0.935853 |
| 4,6 | tube | 661 | 706 | 0.936261 |
| 7,3 | tube | 402 | 431 | 0.932715 |
| 7,5 | tube | 675 | 694 | 0.972622 |
| 3,4 | tube | 449 | 487 | 0.921971 |
| 5,-2 | tube | 488 | 513 | 0.951267 |
| 1,3 | tube | 703 | 711 | 0.988748 |
| -5,-2 | tube | 183 | 200 | 0.915000 |
| 6,1 | tube | 74 | 77 | 0.961039 |
| 2,4 | tube | 317 | 361 | 0.878116 |
| -1,3 | tube | 586 | 590 | 0.993220 |
| 6,-2 | tube | 363 | 411 | 0.883212 |
| -4,0 | tube | 368 | 372 | 0.989247 |
| -4,1 | tube | 711 | 729 | 0.975309 |
| 6,4 | tube | 292 | 329 | 0.887538 |
| 0,3 | tube | 598 | 602 | 0.993355 |
| -4,-1 | tube | 430 | 438 | 0.981735 |
| -3,2 | tube | 619 | 628 | 0.985669 |
| 2,2 | tube | 73 | 80 | 0.912500 |

## Repetition, entropy, grammar

core: G1=0, G2=0; street count 1090; entropy normalized H/log2(n), n≥5: min=1.000000, p5=1.000000, p50=1.

| Family | Buildings | Forced | Adjacent below min | Identical key tuple ≤60m | Unique key share |
| --- | --- | --- | --- | --- | --- |
| tube | 42125 | 0 | 20 | 0 | 0.979680 |
| port_warehouse | 382 | 0 | 0 | 0 | 0.968586 |
| fr_villa | 223 | 0 | 0 | 0 | 1 |
| collective_old | 223 | 0 | 1 | 0 | 0.950673 |
| fr_shop | 562 | 0 | 0 | 0 | 0.998221 |
| civic | 281 | 0 | 0 | 0 | 0.996441 |
| f12_roadside | 54 | 0 | 0 | 0 | 1 |
| temple | 16 | 0 | 0 | 0 | 1 |
| market | 6 | 0 | 0 | 0 | 1 |
| highrise_new | 23 | 0 | 0 | 0 | 0.956522 |

| Grammar invariant | Value |
| --- | --- |
| buildings | 43895 |
| baySumErrors | 0 |
| heightPinViolations | 0 |
| bayRangeErrors | 0 |
| partyBayErrors | 0 |
| shopSlots | 7714 |
| shopSlotErrors | 0 |
| shortEdgeCount | 5309 |

Danh sách mọi short edge: short_edges_core.json.gz, mỗi hàng id/edge/length/min/kit. Party có 0 bay; filler được khai báo; sum tolerance 0,01m, eave pin tolerance 0,25m, shop slot 3–6m / 3,6–4,2m. Các hộ pinned floors/paint/use/roof giảm tổ hợp visible keys; cross-street Hamming không bị pass 1 bắt buộc. Tuple share tính trong mỗi family (tube gộp ba generation), so với mục tiêu ≥0,997; forced/min-distance/key-tuple targets đều bằng 0. Đây là lý do soft targets không đạt, không phải lý do miễn G1/G2.

cityx: G1=0, G2=0; street count 3294; entropy normalized H/log2(n), n≥5: min=1.000000, p5=1.000000, p50=1.

| Family | Buildings | Forced | Adjacent below min | Identical key tuple ≤60m | Unique key share |
| --- | --- | --- | --- | --- | --- |
| tube | 50513 | 0 | 1 | 0 | 0.996001 |
| collective_old | 2207 | 0 | 1 | 0 | 0.764386 |
| port_warehouse | 175 | 0 | 0 | 0 | 1 |
| highrise_new | 59 | 0 | 0 | 0 | 1 |
| civic | 41 | 0 | 0 | 0 | 1 |
| temple | 6 | 0 | 0 | 0 | 1 |
| market | 2 | 0 | 0 | 0 | 1 |
| fr_villa | 18 | 0 | 0 | 0 | 1 |

| Grammar invariant | Value |
| --- | --- |
| buildings | 53021 |
| baySumErrors | 0 |
| heightPinViolations | 0 |
| bayRangeErrors | 0 |
| partyBayErrors | 0 |
| shopSlots | 22378 |
| shopSlotErrors | 0 |
| shortEdgeCount | 12833 |

Danh sách mọi short edge: short_edges_cityx.json.gz, mỗi hàng id/edge/length/min/kit. Party có 0 bay; filler được khai báo; sum tolerance 0,01m, eave pin tolerance 0,25m, shop slot 3–6m / 3,6–4,2m. Các hộ pinned floors/paint/use/roof giảm tổ hợp visible keys; cross-street Hamming không bị pass 1 bắt buộc. Tuple share tính trong mỗi family (tube gộp ba generation), so với mục tiêu ≥0,997; forced/min-distance/key-tuple targets đều bằng 0. Đây là lý do soft targets không đạt, không phải lý do miễn G1/G2.

XD2 simulation source numbers (không chạy lại generator; khác real pins và địa hình):

| Kit f1–3 | Buildings | Forced | G1 | Adjacent below min | Key tuple ≤60m | Unique key share | Entropy |
| --- | --- | --- | --- | --- | --- | --- | --- |
| tube_old | 2869 | 0 | 0 | 0 | 0 | 0.997 | 1 |
| tube_90s | 2607 | 0 | 0 | 0 | 0 | 1 | 1 |
| tube_new | 2303 | 0 | 0 | 0 | 0 | 0.999 | 1 |
| fr_shop | 1650 | 0 | 0 | 0 | 0 | 0.999 | 1 |
| fr_villa | 650 | 0 | 0 | 0 | 0 | 1 | 1 |

```json
{
  "f456_repetition": {
    "4": {
      "buildings": 400,
      "distinct": 400,
      "identicalWithin60m_beforeReroll": 0,
      "identicalAdjacent": 0,
      "adjacentPairsHammingLt3_beforeReroll": 17,
      "note": "XB1 re-roll removes the low-Hamming pairs; identical counts must be 0 after re-roll"
    },
    "5": {
      "buildings": 400,
      "distinct": 400,
      "identicalWithin60m_beforeReroll": 0,
      "identicalAdjacent": 0,
      "adjacentPairsHammingLt3_beforeReroll": 11,
      "note": "XB1 re-roll removes the low-Hamming pairs; identical counts must be 0 after re-roll"
    },
    "6": {
      "buildings": 400,
      "distinct": 400,
      "identicalWithin60m_beforeReroll": 0,
      "identicalAdjacent": 0,
      "adjacentPairsHammingLt3_beforeReroll": 14,
      "note": "XB1 re-roll removes the low-Hamming pairs; identical counts must be 0 after re-roll"
    }
  }
}
```

## Determinism và bench

| Run | Core SHA-256 raw JSON | CITYX SHA-256 raw JSON |
| --- | --- | --- |
| single_a | afc03cbc7302b1a3adb51e946e23b612d0a7e063b91167fd1c3bb736e6f523b1 | 6d31f2782f5289002602a523e33e6c385b5a957ed31f1e88effd90a9f2c459a6 |
| single_b | afc03cbc7302b1a3adb51e946e23b612d0a7e063b91167fd1c3bb736e6f523b1 | 6d31f2782f5289002602a523e33e6c385b5a957ed31f1e88effd90a9f2c459a6 |
| threaded | afc03cbc7302b1a3adb51e946e23b612d0a7e063b91167fd1c3bb736e6f523b1 | 6d31f2782f5289002602a523e33e6c385b5a957ed31f1e88effd90a9f2c459a6 |

Byte-identical across two single runs + two workers: true. Hash over decompressed UTF-8 including newline; output order id. Shuffled/chunked 2.000-building test also matches.

| Dataset | Buildings/s | Classify ms | Assign ms | Layout ms | 1.7M seconds |
| --- | --- | --- | --- | --- | --- |
| core | 2775.770428 | 2006.796831 | 10964.014333 | 2892.172158 | 612.442579 |
| cityx | 2415.398776 | 3120.404460 | 14771.904937 | 4058.931336 | 703.817530 |

Soft throughput floor 20.000/s không đạt. Bench single thread excludes I/O, histogram and audit; CPU only, không đo game FPS. Extrapolation tuyến tính chỉ là thông tin cho XB8c: dữ liệu ring và mật độ đường khác core/CITYX. CPU profile trước vòng sửa context/slot cuối, raw xb1.cpuprofile.gz và profile_summary.json: neighbour graph/candidate generation, GC, sampling dominate; compile predicate paths/regex once, reuse graph across two passes. Không diễn giải numbers này thành GPU optimisation.

## Tests, old-path allowlist, phụ trợ

```text
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/repo/tools/gfx/xb1_lib/data.mjs' imported from /work/repo/tests/gfx_xb1_gate.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/repo/tools/gfx/kits_normalize.mjs' imported from /work/repo/tests/gfx_xb1_kits.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/repo/js/gfx/kits/types.js' imported from /work/repo/tests/gfx_xb1_types.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/repo/js/gfx/kits/variant.js' imported from /work/repo/tests/gfx_xb1_variant.test.mjs
```

Các test đỏ được commit trước mọi module. Test host không đọc /work/attach; CITYX cases chỉ chạy khi XB1_CSV đặt. Raw logs xb1_final.txt / csv_tests_final.txt / tests_base.txt / tests_final.txt.

| Focused suite | Tests | Pass | Fail | Skip | Exit |
| --- | --- | --- | --- | --- | --- |
| xb1_final | 40 | 38 | 0 | 2 | 0 |
| csv_tests_final | 13 | 13 | 0 | 0 | 0 |

| Suite | Tests | Pass | Fail | Skip |
| --- | --- | --- | --- | --- |
| base | 1496 | 1463 | 18 | 15 |
| final | 1536 | 1501 | 18 | 17 |

New failures: []; base pass→final fail: []; missing base passes: [].

| Inherited failure |
| --- |
| tests/a12_n2_split.test.mjs |
| tests/a13_2d.test.mjs |
| tests/a16a_facade.test.mjs |
| resize uses premultiplied alpha and dilation does not grow cutout coverage |
| full/N1_Nam: design, bytes, masks, normals, size, deterministic export and 5 animation times |
| full/N1_Nu: design, bytes, masks, normals, size, deterministic export and 5 animation times |
| lite/N1_Nam: design, bytes, masks, normals, size, deterministic export and 5 animation times |
| lite/N1_Nu: design, bytes, masks, normals, size, deterministic export and 5 animation times |
| tests/a4_cde_art.test.mjs |
| tests/act1_chess_look.test.mjs |
| rendered guest reminder waits for its trigger and respects snooze |
| tests/j5_fidelity.test.mjs |
| first page code transfer delta stays under 10 KiB and art references have provenance |
| tests/ld_queue_frontage.test.mjs |
| tests/ld_queue_server.test.mjs |
| rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice |
| save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock |
| tests/ui3_brand.test.mjs |

Allowlist: true; changed paths 57; KNOWLEDGE append-only true; runtime gfx/kits imports: none. Git diff noibo...HEAD and exact commands are recorded in acceptance.json. tools/diag.mjs không cần vì không runtime path thay đổi.

waterbfs 5/5; raw waterbfs.txt. brand-grep exit 1 on base and final: 155/155 existing source lines; brand_base.json.gz and brand_final.json.gz compare equal: true. Tool scans js only, so kit copies were additionally passed through the exact same brandHits patterns. Hits are generic bamboo (tre), chicken_coop (chuồng gà) and mango (xoài); design bytes retained, no branded signage added. No baseline/denylist edit.

| Kit file | Line | Matched generic word | Context |
| --- | --- | --- | --- |
| f10_suburban.json | 719 | bamboo | "bamboo", |
| f10_suburban.json | 766 | coop | "chicken_coop": 0.1, |
| f11_estate.json | 1771 | bamboo | "f12.bamboo_mat": { |
| f11_estate.json | 1773 | bamboo | "img": "f12_temp_bamboo_mat", |
| f12_roadside.json | 401 | bamboo | "f12.bamboo_mat" |
| f12_roadside.json | 463 | bamboo | "posts": "bamboo Ø0.08 or steel pipe", |
| f12_roadside.json | 672 | bamboo | "bamboo", |
| f12_roadside.json | 1631 | bamboo | "f12.bamboo_mat": { |
| f12_roadside.json | 1633 | bamboo | "img": "f12_temp_bamboo_mat", |
| fr_villa.json | 378 | mango | "mango", |
| fr_villa.json | 428 | mango | "garden tag → XB6 vegetation (frangipani/mango/palms) and XD3 parking props", |

Evidence regular files 46899979 bytes, under 60MiB: true. JSON >1MB gzipped. Không cài npm/pip, truy cập mạng, chạy browser, đọc secret, push hoặc gọi subagent. Suite nền có test cố mở Chrome Windows và lỗi kế thừa; không dùng ảnh/FPS để nghiệm thu.

Một lượt CSV bị dừng khi nhiều tiến trình audit lớn chạy chồng; cgroup ghi một OOM kill. Log resource_interrupted và resource_limit.json được giữ, lượt cuối chạy lại; không miễn gate bằng lỗi tài nguyên. Bench cuối chạy một thread khi không còn tiến trình test/build khác; tốc độ vẫn chỉ đại diện CPU của hộp.

## Tự phê bình và bàn giao

Typing dễ sai nhất ở CITYX untagged: mái ảnh ML là mảnh footprint nhỏ, nhiều block ở thật bị chia thành nhà ống; commercial/office chưa có landuse đủ tốt. Core legacy STYLE/hero là proxy quan sát, không phải công năng hành chính. fr_shop mask 6 phố và port polygon 16 đỉnh bán kính 400m là placeholder XD7; panel era hint chưa có. f10/f11 không có coverage thực trong core/CITYX vì nguồn ring chưa có, chỉ fixtures; market/temple/highrise rất ít. civic_guess hầu như bị E6 trước nó tiêu thụ.

XB2 cần hook flag riêng, roof values ngoài design palette, slot/filler/footprint clipping và per-flat detail templates; XB3 bổ sung missing wall albedos; XB8b mới nối generator, XB8a/c cung cấp source HLOD/ring footprints; XD7 cần quyết định lại family mix/civic_guess và mask/port/estate hints. Grammar hiện chứng minh bay/height/party/slot invariants; chưa tái hiện đầy đủ symmetric end bays, podium/refuge floors, villa wings, row-wide estate design/end caps. Prose-only spatial styling chưa được tuyên bố tương đương reference look.

Không đề nghị GO khi còn hard gate đỏ. Phần đã commit có test chức năng xanh và không đổi đường cũ; đề nghị dùng làm nền review, khép CITYX mix + brand baseline và các phần grammar còn mở trước khi nghiệm thu XB1.

STATUS: PARTIAL: đã có ingestion 14 kit, normalizer, sampler/parity, classifier/legacy, assignment G1/G2, grammar invariants và tool; còn CITYX family cap 85%, brand-grep nền và grammar prose/estate row design.
