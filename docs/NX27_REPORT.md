# NX27 — Một provider hình học đặt xe dùng chung

I1 solo và phone Shop4 đã dùng cùng provider D7 v1; lệnh mua/đặt xe mặc định thành công trên vỉa hè hiện tại, không inject geometry. Các gate tự động tập trung đạt; chưa chứng nhận xe 3D vì renderer hiện chỉ đọc trạng thái Quán cũ. Trạng thái bàn giao cuối nằm ở cuối báo cáo.

Base hộp: `bb7a03a28f853e2e5d592fd2f658c45766b1b385` (snapshot noibo; facts do điều phối ghim tại `9e3d9735f3efd56f689c813ed0f0176a835cdd14`). D7 nguồn: `44e739d9`. Không có sửa tọa độ, đường/địa hình, luật G8/G20, giá, tiền đầu, content/v2/{shops,places}.json, CSS hoặc asset. APPROACH_NXD không bổ sung hiệu chỉnh.

## Đầu vào và sinh dữ liệu

| Tệp được duyệt | Byte | SHA-256 |
|---|---:|---|
| fronts.json | 156306 | `d5ac03ca8f5b6981283e3633aa313c25d228217272465fbcb424b520320ffcb7` |
| cart_hotspots.json | 21548 | `881a379fffb2a6a4168d61bf76c0944e03cc23c57b851f686196a9b308a7bacd` |
| design_excerpt.md | 6586 | `ce4b84cf8557a71b8826d202946e335a0742f8144f39303b10bf947379d25018` |

Manifest SHA-256: `f17fef63e50ee949bf1623b8a8c52b637f4047b2ce515abd9dfa124d20539300`. Đã kiểm hash trước khi dùng; bản byte làm fixture ở `tests/v2/fixtures/nx27/input/`. Không cần cây nguồn thiết kế hoặc tải attachment lúc chạy game.

`tools/v2/gen_shop_geometry.mjs` là nơi duy nhất ghi `js/v2/shop_geometry_data.js`. Sinh 120 fronts (15/khu), 586 doorRects, 40 hotspots (5/khu), giữ nguyên ID/toạ độ/frame/rect/radius=25/limit=3. Validator thuần cũng được sinh vào module dữ liệu để generator và runtime dùng chung một boundary. Kiểm ID chính xác/duy nhất, phiên bản=1, provenance, frame mét, normal/u đơn vị (sai số làm tròn D7), bounds dương và coverage từng slice của toàn doorZone. Không timestamp máy hoặc thứ tự phụ thuộc locale.

```sh
node tools/v2/gen_shop_geometry.mjs --input /work/attach/NX27-in
timeout 120s node tools/v2/gen_shop_geometry.mjs --input /work/attach/NX27-in --out /work/evidence/nx27/a.js
timeout 120s node tools/v2/gen_shop_geometry.mjs --input /work/attach/NX27-in --out /work/evidence/nx27/b.js
cmp /work/evidence/nx27/a.js /work/evidence/nx27/b.js
node tools/v2/gen_shop_geometry.mjs --input /work/attach/NX27-in --check
```

Hai output khớp byte; SHA-256 `c9a4db651f5e4b48c824d53d01a38df2f29a1915e66cece48bea033ca5cd2cc5`. `--check` không ghi lại tệp. Test đối chiếu từng trường hình học với byte nguồn đã ghim và từ chối nguồn bị thay hash.

## Hợp đồng provider và bề mặt thật

`createShopGeometry(game, options)` nhận **game context**, có `game.world.roadNet`. API đóng băng: `{version:1, sidewalk(x,z), frontDoors(), hotspots(), inspect(x,z), diagnostics, dispose()}`. X/Z là mét, +X đông, +Z nam, gốc Nhà hát lớn. `roadNet.surfaceAt(x,z)` được gọi với receiver roadNet và trả **offset so với nền**, không phải cao độ Y thế giới. Chỉ `SIDEWALK_TOP` (0,25 m) là bằng chứng lớp vỉa hè; lòng/nút bo/khe nhựa dương nhỏ hơn không đạt. Dải đường tương ứng dùng `roadHW(way)`/`sidewalkW(way)` thật; không suy từ loại mặc định hoặc hotspot. Kiểm ground/no-deck, nước, ELEVATED_RI và biên thế giới; chỉ nhận lõi render bán kính 1600 m của world. Không có buffer bán kính xe hoặc luật va chạm mới.

Không có world/building renderer import; chỉ terrain/map, xsection, rbData/decode helper thuần. Grid đường và giải mã RB được dùng lại; query không ghi log, thay map hay giải mã lại. Mỗi provider có diagnostics hữu hạn: 120 rematches + 120 door+1*n + 40 hotspot. Dữ liệu cửa hỏng/thiếu/truncated/reversed làm toàn provider thất bại; port gửi rectangle không hợp lệ khi provider unavailable để G0 từ chối. Provider được caller cấp cần version=1, đủ ba callable và đủ coverage D7/40 hotspot; được borrow, giữ receiver và không bị dispose bởi host.

Fixture real_roads đọc chính LAND_H/BUILD_RADIUS, các statement thuần và object construction options của world.js rồi chạy buildRoadNet với dependencies thật (trimRoadEnds, makeDeckIndex, deckRoads, terrain, marks, sidewalks, parks). Không import world stub của tests/net. SHA construction: `37089c86a6b39e1be5b75ea477a08105f2d109a7bc0da183434d0177bf998647`. Mã world/read-only được hash riêng trong `base_facts_hashes.json`.

| Điểm đo | x | z | road index / hw / sw | offset | ground / noDeck | Quyết định |
|---|---:|---:|---|---:|---|---|
| sidewalk | -6.000000000 | 57.500000000 | 378 / 7 / 3.5 | 0.25 | 2 / 2 | true |
| roundedJunction | -30.182209015 | 63.776812236 | 219 / 5 / 3.5 | 0.126000002027 | 2 / 2 | not_sidewalk_surface |
| gap | -634.029988607 | 2.110277732 | 221 / 3.05 / 2.4 | 0.121500000358 | 2 / 2 | not_sidewalk_surface |
| centreline | -631.500000000 | 200.500000000 | 0 / 5 / 3.5 | 0.126000002027 | 2 / 2 | not_sidewalk_surface |
| water | -1284.500000000 | -480.500000000 | 52 / 8.2 / 5.5 | 0.129999995232 | 2.05 / -3 | water_or_deck |
| zeroSidewalk | -711.000000000 | -307.000000000 | 608 / 1.5 / 0 | 0.109999999404 | 2 / 2 | not_sidewalk_surface |
| elevated | -48.350000000 | -1315.200000000 | 242 / 5 / 3.5 | 0 | 2 / 2 | not_sidewalk_surface |
| outside | 48001.000000000 | 24801.000000000 | 56 / 4 / 3 | 0 | -0.09102143966561549 / -0.09102143966561549 | outside_rendered_core |

Bốn điểm thật trong `hs.k1.quan_hoa` là `(-59,130)`, `(-56.5,145)`, `(-46.5,157.5)`, `(-39,117.5)`; tất cả offset=0,25, nền/noDeck=2 và từng cặp cách ≥15 m. G8 shared command reducer mua xe cho bốn owner có funds từ wallet G20 thật, cho xe thứ ba đặt khi occupancy=2, từ chối xe thứ tư khi occupancy=3; đóng một xe cho phép đặt lại. Không đổi holding limit hai xe/owner của solo. `hotspot_witnesses.json` lưu road index/widths/distance của từng điểm.

Witness chính `(-6,57.5)` cách tim 7,658572968 m trên way 378 (hw=7, sw=3,5), offset=0,25, nền=2, không nước. Trước sửa: ví thật ban đầu 150.000, mua xe 300.000 bị insufficient_funds; fixture credit hợp lệ 300.000 qua `wallet.credit`, `buy_cart` thành công và trừ đúng 300.000; `place_cart` thất bại `place_invalid`. Cùng test/fixture trên checkout base độc lập vẫn đỏ đúng lỗi đó, không phải thiếu import module mới. Sau sửa default I1 thành công, không inject shop4Geometry.

Đã phát hiện thêm khi thử trình duyệt: G8 lấy thời gian lệnh trước khi gọi position; đọc Date.now lần sau làm vị trí mang timestamp tương lai. Hai consumer giờ giữ một mốc đồng hồ trong đúng lệnh đồng bộ và dùng mốc đó cho position mặc định/G8. Test đồng hồ tăng mỗi lần đọc đỏ trước sửa rồi xanh; cổng position tường minh vẫn giữ timestamp của caller nên stale >2500 ms và future bị G8 từ chối như cũ.

## D7 re-match và sai khác live

120/120 FRONT khớp lại bằng midpoint ≤1,5 m, hướng trục ≤10°. hintIndex chỉ ghi đối chiếu; test đổi mọi hintIndex thành 0 vẫn tìm đúng. Unmatched hiện tại: **0**. Test mất building data giữ nguyên toàn bộ vùng cửa và ghi rõ từng ID; không snap/dời front/hotspot. 105/120 door+1*n đạt lớp sidewalk; 25/40 tâm hotspot đạt. Nhãn plaza có một tâm trùng sidewalk thật (`hs.k8.thanh_nien`); 15 tâm còn lại không được nhãn thiết kế cấp quyền.

| Front ID | hint | building / edge live | midpoint m | góc độ |
|---|---:|---|---:|---:|
| lot.k1.f01 | 21705 | 21705 / 103043 | 0.006239 | 0.003509 |
| lot.k1.f02 | 3827 | 3827 / 20759 | 0.000001 | 0.021460 |
| lot.k1.f03 | 20807 | 20807 / 99454 | 0.004272 | 0.007133 |
| lot.k1.f04 | 3482 | 3482 / 18883 | 0.000001 | 0.017562 |
| lot.k1.f05 | 21744 | 21744 / 103199 | 0.001970 | 0.000705 |
| lot.k1.f06 | 21741 | 21741 / 103189 | 0.002453 | 0.014195 |
| lot.k1.f07 | 4850 | 4850 / 26275 | 0.000005 | 0.003037 |
| lot.k1.f08 | 27817 | 27817 / 127492 | 0.004933 | 0.015486 |
| lot.k1.f09 | 5418 | 5418 / 29484 | 0.000003 | 0.027857 |
| lot.k1.f10 | 5409 | 5409 / 29437 | 0.000006 | 0.024191 |
| lot.k1.f11 | 25165 | 25165 / 116883 | 0.005131 | 0.019262 |
| lot.k1.f12 | 25175 | 25175 / 116923 | 0.005052 | 0.019369 |
| lot.k1.f13 | 4822 | 4822 / 26103 | 0.000002 | 0.024593 |
| lot.k1.f14 | 4199 | 4199 / 22745 | 0.000003 | 0.028505 |
| lot.k1.f15 | 21733 | 21733 / 103158 | 0.005466 | 0.005833 |
| lot.k2.f01 | 594 | 594 / 3189 | 0.000008 | 0.018900 |
| lot.k2.f02 | 14528 | 14542 / 74393 | 0.004371 | 0.024269 |
| lot.k2.f03 | 1130 | 1130 / 6229 | 0.000012 | 0.028505 |
| lot.k2.f04 | 1485 | 1485 / 8127 | 0.000003 | 0.013886 |
| lot.k2.f05 | 1496 | 1496 / 8182 | 0.000000 | 0.002011 |
| lot.k2.f06 | 1143 | 1143 / 6307 | 0.000002 | 0.007829 |
| lot.k2.f07 | 15565 | 15579 / 78541 | 0.005306 | 0.009324 |
| lot.k2.f08 | 16319 | 16333 / 81557 | 0.003842 | 0.004003 |
| lot.k2.f09 | 16312 | 16326 / 81527 | 0.005140 | 0.019673 |
| lot.k2.f10 | 18314 | 18314 / 89479 | 0.001701 | 0.017525 |
| lot.k2.f11 | 2467 | 2467 / 13361 | 0.000003 | 0.022392 |
| lot.k2.f12 | 17346 | 17357 / 85651 | 0.002797 | 0.016851 |
| lot.k2.f13 | 2448 | 2448 / 13281 | 0.000000 | 0.013198 |
| lot.k2.f14 | 19212 | 19212 / 93071 | 0.000001 | 0.000000 |
| lot.k2.f15 | 18290 | 18290 / 89385 | 0.004976 | 0.011205 |
| lot.k3.f01 | 22405 | 22405 / 105843 | 0.002738 | 0.003318 |
| lot.k3.f02 | 22409 | 22409 / 105861 | 0.003546 | 0.006964 |
| lot.k3.f03 | 24302 | 24302 / 113431 | 0.002157 | 0.003044 |
| lot.k3.f04 | 24403 | 24403 / 113837 | 0.003853 | 0.006253 |
| lot.k3.f05 | 24384 | 24384 / 113762 | 0.002409 | 0.031265 |
| lot.k3.f06 | 24287 | 24287 / 113371 | 0.001486 | 0.004424 |
| lot.k3.f07 | 25106 | 25106 / 116647 | 0.003959 | 0.014330 |
| lot.k3.f08 | 5359 | 5359 / 29117 | 0.000017 | 0.021950 |
| lot.k3.f09 | 25873 | 25873 / 119718 | 0.004238 | 0.004898 |
| lot.k3.f10 | 5362 | 5362 / 29133 | 0.000009 | 0.019774 |
| lot.k3.f11 | 25801 | 25801 / 119428 | 0.003017 | 0.007918 |
| lot.k3.f12 | 25083 | 25083 / 116557 | 0.004911 | 0.006257 |
| lot.k3.f13 | 5347 | 5347 / 29051 | 0.000006 | 0.006116 |
| lot.k3.f14 | 25086 | 25086 / 116568 | 0.003404 | 0.020851 |
| lot.k3.f15 | 25080 | 25080 / 116545 | 0.002021 | 0.017765 |
| lot.k4.f01 | 11646 | 11660 / 62863 | 0.001136 | 0.015381 |
| lot.k4.f02 | 12220 | 12234 / 65161 | 0.001287 | 0.019134 |
| lot.k4.f03 | 12726 | 12740 / 67185 | 0.003667 | 0.017389 |
| lot.k4.f04 | 12184 | 12198 / 65017 | 0.003255 | 0.025184 |
| lot.k4.f05 | 15468 | 15482 / 78154 | 0.002938 | 0.022175 |
| lot.k4.f06 | 450 | 450 / 2404 | 0.000006 | 0.015078 |
| lot.k4.f07 | 12698 | 12712 / 67071 | 0.004646 | 0.014925 |
| lot.k4.f08 | 1724 | 1724 / 9324 | 0.000006 | 0.016284 |
| lot.k4.f09 | 15286 | 15300 / 77426 | 0.004566 | 0.022891 |
| lot.k4.f10 | 1336 | 1336 / 7361 | 0.000003 | 0.017824 |
| lot.k4.f11 | 11615 | 11629 / 62739 | 0.004831 | 0.013864 |
| lot.k4.f12 | 1334 | 1334 / 7353 | 0.000014 | 0.000000 |
| lot.k4.f13 | 1091 | 1091 / 6035 | 0.000019 | 0.015537 |
| lot.k4.f14 | 14382 | 14396 / 73808 | 0.004738 | 0.007325 |
| lot.k4.f15 | 208 | 208 / 1146 | 0.000011 | 0.000915 |
| lot.k5.f01 | 21773 | 21773 / 103317 | 0.006173 | 0.036330 |
| lot.k5.f02 | 22825 | 22825 / 107523 | 0.003989 | 0.003300 |
| lot.k5.f03 | 4249 | 4249 / 23036 | 0.000012 | 0.011165 |
| lot.k5.f04 | 21788 | 21788 / 103375 | 0.003895 | 0.007610 |
| lot.k5.f05 | 19319 | 19319 / 93499 | 0.005365 | 0.023098 |
| lot.k5.f06 | 2134 | 2134 / 11543 | 0.000015 | 0.000070 |
| lot.k5.f07 | 4253 | 4253 / 23050 | 0.000012 | 0.010418 |
| lot.k5.f08 | 21870 | 21870 / 103706 | 0.003411 | 0.002642 |
| lot.k5.f09 | 21883 | 21883 / 103756 | 0.001029 | 0.015219 |
| lot.k5.f10 | 3522 | 3522 / 19120 | 0.000007 | 0.007462 |
| lot.k5.f11 | 21962 | 21962 / 104073 | 0.001907 | 0.031840 |
| lot.k5.f12 | 23901 | 23901 / 111827 | 0.003748 | 0.029653 |
| lot.k5.f13 | 4969 | 4969 / 26910 | 0.000000 | 0.019757 |
| lot.k5.f14 | 24657 | 24657 / 114852 | 0.005325 | 0.004873 |
| lot.k5.f15 | 4933 | 4933 / 26693 | 0.000004 | 0.027075 |
| lot.k6.f01 | 233 | 233 / 1281 | 0.000012 | 0.000000 |
| lot.k6.f02 | 134 | 134 / 798 | 0.000019 | 0.021416 |
| lot.k6.f03 | 512 | 512 / 2765 | 0.000012 | 0.023883 |
| lot.k6.f04 | 12957 | 12971 / 68107 | 0.003509 | 0.021092 |
| lot.k6.f05 | 13580 | 13594 / 70601 | 0.002644 | 0.022413 |
| lot.k6.f06 | 996 | 996 / 5524 | 0.000049 | 0.012711 |
| lot.k6.f07 | 12360 | 12374 / 65720 | 0.004448 | 0.024192 |
| lot.k6.f08 | 14088 | 14102 / 72634 | 0.003370 | 0.011645 |
| lot.k6.f09 | 375 | 375 / 2030 | 0.000022 | 0.009833 |
| lot.k6.f10 | 367 | 367 / 1993 | 0.000027 | 0.006009 |
| lot.k6.f11 | 13413 | 13427 / 69934 | 0.004987 | 0.027540 |
| lot.k6.f12 | 629 | 629 / 3419 | 0.000006 | 0.006130 |
| lot.k6.f13 | 481 | 481 / 2575 | 0.000012 | 0.026672 |
| lot.k6.f14 | 11762 | 11776 / 63328 | 0.006026 | 0.000196 |
| lot.k6.f15 | 342 | 342 / 1879 | 0.000009 | 0.004334 |
| lot.k7.f01 | 9130 | 9130 / 50353 | 0.000037 | 0.016948 |
| lot.k7.f02 | 36879 | 36879 / 163739 | 0.004033 | 0.028739 |
| lot.k7.f03 | 35961 | 35961 / 160068 | 0.003283 | 0.001108 |
| lot.k7.f04 | 35964 | 35964 / 160082 | 0.004695 | 0.016019 |
| lot.k7.f05 | 8720 | 8720 / 48061 | 0.000013 | 0.003459 |
| lot.k7.f06 | 8704 | 8704 / 47991 | 0.000038 | 0.022460 |
| lot.k7.f07 | 36059 | 36059 / 160462 | 0.004338 | 0.006615 |
| lot.k7.f08 | 8478 | 8478 / 46655 | 0.000003 | 0.004258 |
| lot.k7.f09 | 33482 | 33482 / 150153 | 0.004604 | 0.022372 |
| lot.k7.f10 | 7611 | 7611 / 41796 | 0.000006 | 0.024035 |
| lot.k7.f11 | 30811 | 30811 / 139469 | 0.004637 | 0.027244 |
| lot.k7.f12 | 33619 | 33619 / 150700 | 0.003946 | 0.016362 |
| lot.k7.f13 | 34531 | 34531 / 154349 | 0.002147 | 0.012902 |
| lot.k7.f14 | 35406 | 35406 / 157848 | 0.005610 | 0.012707 |
| lot.k7.f15 | 35417 | 35417 / 157891 | 0.003990 | 0.012625 |
| lot.k8.f01 | 33761 | 33761 / 151269 | 0.004517 | 0.029644 |
| lot.k8.f02 | 32895 | 32895 / 147803 | 0.005789 | 0.021962 |
| lot.k8.f03 | 29966 | 29966 / 136090 | 0.002465 | 0.008444 |
| lot.k8.f04 | 29124 | 29124 / 132719 | 0.003903 | 0.019543 |
| lot.k8.f05 | 6783 | 6783 / 37023 | 0.000017 | 0.020790 |
| lot.k8.f06 | 28136 | 28136 / 128767 | 0.001020 | 0.018843 |
| lot.k8.f07 | 30987 | 30987 / 140171 | 0.005877 | 0.002681 |
| lot.k8.f08 | 5593 | 5593 / 30521 | 0.000025 | 0.001417 |
| lot.k8.f09 | 6220 | 6220 / 33927 | 0.000049 | 0.006083 |
| lot.k8.f10 | 6532 | 6532 / 35626 | 0.000025 | 0.014601 |
| lot.k8.f11 | 30072 | 30072 / 136513 | 0.004246 | 0.006472 |
| lot.k8.f12 | 31046 | 31046 / 140409 | 0.004743 | 0.033980 |
| lot.k8.f13 | 32003 | 32003 / 144237 | 0.002299 | 0.005641 |
| lot.k8.f14 | 9057 | 9057 / 49928 | 0.000000 | 0.006720 |
| lot.k8.f15 | 36606 | 36606 / 162647 | 0.003732 | 0.027181 |

| Điểm D7 chưa dùng được | x | z | offset | Lý do |
|---|---:|---:|---:|---|
| lot.k1.f04 | 46.703000 | -62.323000 | 0 | not_sidewalk_surface |
| lot.k1.f08 | -88.670000 | 457.200000 | 0 | not_sidewalk_surface |
| lot.k2.f09 | -55.520000 | -350.786000 | 0 | not_sidewalk_surface |
| lot.k3.f05 | -768.536000 | 200.156000 | 0 | not_sidewalk_surface |
| lot.k4.f01 | -200.608000 | -807.278000 | 0 | not_sidewalk_surface |
| lot.k4.f02 | -190.755000 | -750.308000 | 0 | not_sidewalk_surface |
| lot.k4.f04 | -233.967000 | -773.640000 | 0 | not_sidewalk_surface |
| lot.k4.f14 | -955.056000 | -488.062000 | 0 | not_sidewalk_surface |
| lot.k5.f02 | 518.592000 | 97.490000 | 0 | not_sidewalk_surface |
| lot.k5.f03 | 494.382000 | 68.069000 | 0 | not_sidewalk_surface |
| lot.k5.f08 | 625.001000 | 26.938000 | 0 | not_sidewalk_surface |
| lot.k6.f03 | 1175.831000 | -780.845000 | 0 | not_sidewalk_surface |
| lot.k6.f15 | 414.517000 | -816.097000 | 0 | not_sidewalk_surface |
| lot.k8.f03 | 449.711000 | 579.936000 | 0 | not_sidewalk_surface |
| lot.k8.f12 | 1287.258000 | 661.424000 | 0 | not_sidewalk_surface |
| hs.k1.den_nghe | -126.000000 | 332.000000 | 0 | not_sidewalk_surface |
| hs.k1.rap_thang_tam | 62.000000 | -18.500000 | 0 | not_sidewalk_surface |
| hs.k1.tuong_le_chan | -234.000000 | 196.000000 | 0 | not_sidewalk_surface |
| hs.k2.bao_tang | 91.000000 | -469.500000 | 0 | not_sidewalk_surface |
| hs.k2.nha_tho_lon | -105.000000 | -322.000000 | 0 | not_sidewalk_surface |
| hs.k3.cho_sat_cong_bac | -1142.500000 | 112.500000 | 0 | not_sidewalk_surface |
| hs.k3.den_tam_ky | -1280.000000 | 330.000000 | 0 | not_sidewalk_surface |
| hs.k4.ben_binh | -235.000000 | -948.500000 | 0 | not_sidewalk_surface |
| hs.k4.tam_bac_ben_song | -468.500000 | -815.500000 | 0 | not_sidewalk_surface |
| hs.k5.ga_hai_phong | 600.000000 | 130.000000 | 0 | not_sidewalk_surface |
| hs.k5.nha_ken | 470.000000 | -120.000000 | 0 | not_sidewalk_surface |
| hs.k6.cong_cang | 690.000000 | -870.000000 | 0 | not_sidewalk_surface |
| hs.k7.chua_du_hang | -560.000000 | 1060.000000 | 0 | not_sidewalk_surface |
| hs.k7.dinh_hang_kenh | 250.000000 | 1219.500000 | 0 | not_sidewalk_surface |
| hs.k8.viet_tiep_phia_san | 990.000000 | 960.000000 | 0 | not_sidewalk_surface |

Chi tiết toàn bộ điểm và khung match nằm trong `/work/evidence/nx27/d7_diagnostics.json`; số đo thô đối chứng nằm ở `witnesses.json`. Đây là sai khác dữ liệu/live, không phải lý do giảm kiểm tra cửa hoặc sửa vị trí.

## Acquire/dispose của hai consumer

createI1Solo chỉ dynamic-import/acquire khi registry v2 bật và solo. I1 giữ một lease trong session; lỗi setup, abort, dispose hoặc current/account đổi đều release. prepareShop4 có cùng producer: integrated mount borrow registry shop4; direct solo khởi tạo lười, dùng registry wallet/store/passive/shop4 đã có. Thứ tự direct→I1 và I1→phone đều chia sẻ provider/adapter; phone đóng không dispose provider I1. Hai phone có signal giữ hai lease, một phone abort không phá phone kia, kể cả lúc setup đang pending. Caller direct cũ không signal vẫn nhận cùng retained handle tới khi gọi dispose.

Last release chỉ dispose provider do module tạo và khôi phục **own property descriptor** trước đó nếu property vẫn trỏ đúng instance module cài. Nếu caller thay property, không phục hồi giá trị cũ. Provider caller cấp không bị ghi đè/dispose. Mỗi view đăng ký cleanup ngay sau await; session readiness signal cũng được nối vào lease. Online chỉ gửi intent G8 cũ, không gửi sidewalk boolean từ máy khách.

Cổng `options.position` có trước được giữ cho caller/fixture tường minh: đây là bằng chứng vị trí caller cấp, không phải kết quả classifier. Cổng này luôn dùng đủ exclusion/hotspot D7 đã validate, kể cả fixture cũ có provider unversioned/empty; provider fixture đó vẫn unavailable trong luồng mặc định. Không có đường dùng [] để cấp quyền. Adapter do phone dựng trước vẫn đọc weather và fleet capSource động của cùng game/registry; I1 đến sau giữ đúng các input kinh tế của I1. Ca parity mưa claim/menu/restock/open dùng G8/G20 thật đã đỏ trước sửa (till 131 thay vì 91), xanh sau sửa, không đổi công thức hoặc hệ số. Quyết định OFF tường minh của registry ưu tiên hơn query trang, kể cả `?v2=1`; cờ OFF không import module geometry/data, fetch bảng, đụng game hook/property, dựng store/wallet hoặc đổi byte lưu; subprocess loader và poisoned getters kiểm điều này.

## Kiểm chứng và giới hạn hiện tại

Đã chạy đúng lệnh nghiệm thu focused:

```sh
timeout 300s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx27_shop_geometry.test.mjs
```

Kết quả focused cuối: **25 pass, 0 fail, 0 skip, 0 TODO**, log `acceptance_focused_final.log`. Sau đó probe OFF bổ sung trường hợp URL bật nhưng registry đã tắt; NX27 + G8 client ở checkpoint OFF đạt **35/35**, log `flag_and_g8_regression.log`. Sau bổ sung parity thứ tự khởi tạo, NX27 + I1c solo + G8 client đạt **46/46**, log `final_order_regression.log`. G8/G20 thật, 586 vùng cửa, spacing dưới/đúng 15 m, occupancy 2/3, closed/self/cart-circle boundaries, stale/future, malformed data/provider, receiver, lifetime/order/failure/abort/off/online và Provides/REQUIRES đều được kiểm. Hồi quy sau sửa clock: NX27 + I1d apps/followup/swap + G8 solo/sim + G20 wallet đạt **72/72**, log `regression_after_clock.tap`. Hướng FRONT được kiểm có dấu (không coi hướng ngược 180° là cùng hướng); ca đảo hướng vẫn giữ đủ 586 exclusions.

TEST_SELECT: plan đầu được lưu bằng đúng `timeout 180s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --json --no-cache`; plan gốc và final đều `full=false`, 162/1228 tệp (`test_select_plan.json`, `test_select_plan_last.json`). Đã chạy đúng `timeout 1800s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run --no-cache`; hết 1800s (exit 124) ở tests/v2/i1e_proof.test.mjs, chưa phát ra dòng tổng TEST_SELECT (`test_select_run.log`). Các lỗi I1d trong lượt đầu thuộc cổng position cũ đã được sửa và kiểm lại xanh. Lượt bổ sung `--test-timeout 180000` cũng bị giới hạn tổng1800s ngắt ở i1e_proof; Node không ngắt được planner đồng bộ trước giới hạn tổng. Base i1e_proof độc lập đạt **3/3**, tổng1350s, riêng public planner1333s (`base_i1e_proof.tap`). LD dedup tier1 từng chập chờn trong lượt bổ sung: base thất bại đúng tên, candidate chạy riêng đạt (`base_ld_dedup.tap`, `candidate_ld_dedup.tap`).

Lượt cuối hoàn tất bằng `timeout 3600s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run --no-cache --concurrency 2`; chỉ chạy đúng162 tệp đã chọn, không chạy full suite. Dòng **nguyên văn** trong `test_select_final_run.log`:

```text
TEST_SELECT pass=1376 fail=3 files=162 ms=1902324 skip=17
```

Exit=1 và 17 skip được giữ nguyên, không gọi cả lượt là xanh. Phân loại ba lỗi:

| Tên test chính xác | Đối chứng / kết luận |
|---|---|
| E10 every pinned Git, host or box input declares its environment contract | Base đỏ cùng11 dòng external input, không có NX27; `base_inherited_failures.tap`. |
| XB2a static isolation: only admitted kit clients, pure workers, brands and allowlist | Base đỏ cùng cạnh `js/gfx/kits/ao_geometry.js -> js/gfx/kits/dialects.js`; cùng log base (3 pass / 2 fail). |
| I1e public planner is deterministic on this tree and tolerance accepts only pinned identities | Hai plan đã đọc hai HEAD khác nhau vì commit7296a9a→8aadd78 trong lượt chạy; raw failure và `selector_unstable_head_excerpt.txt` giữ nguyên. Đây là lỗi cách chạy kiểm chứng, không gán thành lỗi base. |

Đã chạy lại I1e riêng bằng `timeout 1800s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/i1e_proof.test.mjs`: **3/3**, 0 skip/TODO, exit0, tổng565,8s. Wrapper xác nhận HEAD trước/sau đều `8040fba79b5b6b458695a396daa274368004844f` (`candidate_i1e_stable.tap`, `candidate_i1e_stable_run.json`); không sửa/commit trong suốt lượt này. Không còn lỗi candidate chưa giải thích ở các test đã chạy. Lượt selector đọc NX27 trước ca parity cuối; focused25/25 và hồi quy46/46 riêng kiểm đúng byte test cuối. Gate brand/syntax/18REQUIRES/3Provides/WRITE_SET/generator được rà lại bởi `node /work/evidence/nx27/final_audit.mjs`; bản tự rà soát bắt buộc là `/work/evidence/nx27/self_review.md`.

Đã chụp và **xem trực tiếp** ảnh ngày 390×844 từ `/opt/box/game-shot.mjs`. Lượt cuối `day-visible-final/summary.json` **pass=true**, Chromium 156, TIER 1, SwiftShader, WebGL2, 0 pageerror, 0 console error, 0 request JS/GLB hỏng, 0 GLB có lần tải cuối lỗi. Helper chỉ attach vào Chrome đã có sau khi game-shot báo settle; chọn origin và đóng màn truyện qua nút thật. `browser_placement.json` ghi vị trí **(-6,56.2)**, surface offset **0,25**, ví ban đầu150.000 → credit hợp lệ300.000 → buy_cart trừ300.000 → ví150.000; place_cart ok/open=true. Không chép cart mua sẵn hoặc inject geometry/mesh. Ảnh `phone-placed.png` hiện Cửa hàng, Ví150.000đ, Xe đẩy mở (nút Đóng cửa); `day-visible-final/01.png` hiện nhân vật trên vỉa hè Nhà hát lớn sau khi đóng phone.

**Mục visual xe chưa đạt:** ảnh thế giới không có xe G8. `newSceneObjects=[]` ngay sau lệnh đặt; renderer hiện ở `js/phone/quan.js` chỉ đọc `hp3d.quan.solo.v1`/legacy net quan, không có bridge render holder G8. Vì không có xe thật trong ảnh, không thể xác nhận float/sink/kerb clip. Không thêm renderer hoặc marker giả ngoài WRITE_SET. Đây là lý do PARTIAL dù trạng thái mua/đặt và geometry đã đúng. Các lượt cũ có origin/story che, lỗi timestamp trước sửa, và một lần CDP treo được giữ nguyên trong evidence; không dùng chúng làm ảnh đạt. SwiftShader chỉ chứng minh chức năng; không kết luận FPS hoặc look GPU.

Bằng chứng: `/work/evidence/nx27/`. Brand scan changed-file hiện 0 hit; read-only hash check toàn bộ anchor/data/luật và giá khớp base. Chỉ 5 tệp ngoài test/doc: generator, generated data, provider, I1 solo, phone shop4. `git diff --check <base>` chỉ báo6 trailing spaces có sẵn ở fixture `input/design_excerpt.md` sao nguyên byte đã duyệt; không chuẩn hóa làm đổi SHA. Kiểm lại với pathspec loại đúng fixture này đạt0, không có lỗi khoảng trắng trong mã/báo cáo (`diff_check_final.json`). Không push/deploy.

## NX27 (2026-11-09)

- Geometry shop4 v1 được dựng lười/chia sẻ theo game, leases của I1 và phone; OFF không tải data/khởi tạo provider hoặc G20. Consumer online giữ authority server.
- surfaceAt là offset; chỉ SIDEWALK_TOP kết hợp per-way xsection/terrain trong lõi 1600 m là bằng chứng sidewalk. D7 plaza chỉ là gợi ý. Không tăng buffer xe hoặc đổi quy tắc tâm 15 m / 3 live cart.
- D7 44e739d9 được đưa vào generated JS bằng gen_shop_geometry.mjs, 120 fronts/586 rects/40 hotspots, pin byte SHA, validate cùng boundary và không dời geometry. Hiện 120 FRONT match, 15 door+1*n và 15 tâm hotspot thiếu proof sidewalk; giữ nguyên toàn bộ exclusion.
- Quyết định OFF của registry ưu tiên hơn query trang; không dùng URL bật để bỏ qua OFF đã công bố.
- Lệnh shop solo phải giữ cùng mốc thời gian cho G8 và position mặc định; nếu Date.now đọc sau timestamp lệnh sẽ bị từ chối future. Explicit position port vẫn giữ freshness của caller và đủ cửa D7.
- Thứ tự phone trước I1 giữ các cổng weather/fleet động; không bỏ input kinh tế khi reuse adapter.
- TEST_SELECT đã có dòng tổng; hai lỗi kế thừa base và lỗi HEAD thay đổi trong I1e được ghi rõ, I1e chạy lại HEAD cố định đạt3/3. Gate còn thiếu là visual xe G8 thật; xem docs/NX27_REPORT.md và evidence nx27 trước khi công bố GO.

STATUS: PARTIAL: chưa có renderer xe G8 để chứng nhận float/sink/kerb
