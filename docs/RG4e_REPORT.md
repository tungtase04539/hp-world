# RG4e — chữ nội dung canvas

Base ghim: `35f7005f8ab3305ea7126ab2e4c3a51d706ba183`. Nhánh: `mac/RG4e`.
Commit triển khai: `3cf27d9ce84b738436bd3714ec9a20f82aa6212f`; siết spy lệnh rỗng: `bd3ee880dcdd83ae64c5bc1a4abe4c72af1ca9e9`; sửa phép đo content cuối: `16a7c62a414921fbacdd4e6f34768f726b720741`. Host macOS arm64, Node 24.22.2.
E: `/Users/macstudio/hp-world-work/jobs-out/RG4e`.

## Kết quả giao việc

33 finding sản phẩm RG4e đã được gỡ. Plan toàn cây từ 784 → 751 lỗi; ADDED = 0, REMOVED = 33; toàn bộ finding từ biển hiệu giữ nguyên. Các lỗi còn lại ngoài chủ sở hữu không được sửa. `plan_compare.json` đối chiếu multiset theo tệp + thông điệp, bỏ số dòng/cột; provider và plan đọc đúng commit, ngày cố định 2026-11-13.

| Tệp | Hàng trên base | Trước → sau |
|---|---|---:|
| js/v2/transit.js | 105:67; 112:41 ×2; 125:27; 126:36; 141:36 | 6 → 0 |
| js/v2/vehicle_kit_transit.js | 495:75; 497:16; 500:16; 507:81 ×3; 553:104 ×3; 556:20 ×3 | 12 → 0 |
| js/v2/world_meshes.js | 141:18; 142:87; 221:25 ×2 | 4 → 0 |
| js/v2/street_events.js | 105:45; 166:29 (Branch-dependent) | 2 → 0 |
| js/jobs4/service/fishing.js | 294:199 | 1 → 0 |
| js/opera_banners.js | 99:69; 126:37 | 2 → 0 |
| js/shopsign_atlas.js | 146:16 | 1 → 0 |
| js/life.js | 57:3; 388:39; 390:284; 409:537; 410:109 | 5 → 0 |

`js/v2/world_objects.js` không có finding trước/sau; caller map chuyển sang `labelRef`. 17/17 REQUIRES ở base đạt (`requires.json`); không sửa classifier, manifest, sign_generic, worker, shared, baseline i18n hoặc world_labels.

## Thay đổi

1. Transit đăng ký JSON tại module nhập; tìm chỉ số stop/pier bằng id; UiText tên được mint ở painter. Route ids được mint rồi uiJoin; đo qua uiPlain; ký hiệu ↔ giữ fillText literal. Tên thiếu trong bảng chuẩn được bỏ và tăng stats.unknownNames.
2. makeAtlas đăng ký cùng transit table; mint ids và tên tại slot, bỏ fallback tên = id. Kiểm mọi bus_stop có name.vi và route coverage. words{} nguyên vẹn, thuộc RG2.
3. Display đăng ký transit_geo. Entry giữ r/d/key; destination chuẩn hoá NFC/trim, tên ngoài bảng ném TypeError, rỗng giữ d=-1 và không vẽ tên. update giữ chỉ số mặc định; guard capacity còn nguyên. Tất cả 3 × 4 = 12 key chuẩn cùng vừa atlas. uiUpper bằng toUpperCase của base trên đủ ba tên.
4. Marker state mang labelRef gồm table/key; painter mint từ ba bảng đăng ký. eventPresentation và objectLabel giữ nguyên thân hàm để các DOM user hiện có không đổi. Test kiểm đủ lead/title, fallback và object title ở vi/en không có dấu ngoặc mẫu; producer thật không mang label string.
5. Fishing chỉ đổi band → powerWindow, powerBand → perfectPower; không đổi biểu thức hay hành vi.
6. Hai mảng opera trái/phải có đúng 5/6 dòng NFC của base. UiText-only uiLine chỉ nhận giá trị mint theo chỉ số; MAIN/PLAQUE giữ helper literal có bảng hữu hạn. Mọi phép đo content trong fit/block cũng dùng uiPlain(contentText(...)); helper literal chỉ còn MAIN/PLAQUE. Font, scale, thứ tự và mẫu nạp font giữ nguyên.
7. Shop words là đúng 95 chuỗi phân biệt đã sort từ 1.154 row SHOP_SIGNS; strict gate của shopsigns vẫn xanh. prepareShopSigns giữ lọc isBrand/brandWatchHit, thêm word index, bỏ từ lạ và đếm unknownWords; worker nhận bản clone chỉ số. Font cache theo word, đo uiPlain; worker không đổi.
8. world_labels chỉ census/design ở mục riêng dưới.
9. Life alias initialBoard → initialPosition. Probe alias/direct imported GLYPHS vẫn từ chối do graph import động mở (`life-shapes.json`). Bảng glyph literal và key cục bộ được freeze, chỉ đọc theo shape TXP2, khớp chính xác 14 glyph/key của engine và base. Mẫu fonts.load không đổi; regression kiểm cả chuỗi và thứ tự.
10. Test mới tự nạp register đầu tệp; import repo động. 12 ca Node kiểm gate thật với working-tree provider, op-log, dữ liệu base/coverage, route validation, marker refs, clone worker, từ lạ và CLI brand mutation. Không thêm allowlist hoặc miễn kiểm text.

## Đối chứng op-log và chi phí đăng ký

BASE được checkout detached trong E/base trước sửa code, capture từ source thật rồi lưu `tests/pages/fixtures/rg4e/oplog_base.json`. Recording Proxy lưu lệnh, đối số và toàn bộ style state; measureText = 41 × [...s].length. Chỉ bỏ fillText('') rỗng ở cả hai phía, đúng thay đổi d=-1 được đặc tả cho phép. Hai helper private makeAtlas/drawAtlas được expose trong module data URL của harness, không sửa source runtime. Raw ops trong E/oplog-base và E/oplog-current. Cả 18 case khớp hash và số lệnh. Đây là đối chứng lệnh canvas, không phải bằng chứng raster/font/GPU hoặc duyệt hình ảnh.

| Case | SHA-256 base = candidate | Ops / fillText |
|---|---|---:|
| transit-vi-small | 6ca9061a2f4941a95af0323f8a94444b688a4dc0a89b867c59d3bafcdef5fc82 | 399 / 25 |
| transit-vi-large | 88e6f962ada6cb8c2a05224f11e3fed7d2cd46607086536c944be71b8127f1e9 | 474 / 50 |
| transit-en-small | 6ca9061a2f4941a95af0323f8a94444b688a4dc0a89b867c59d3bafcdef5fc82 | 399 / 25 |
| transit-en-large | 37664da40f03e4714781281651e1f0885408ada5fc924ff604454edbfa63d65b | 474 / 50 |
| world-atlas-T1 | f381d837ce6c2d12de153f004065dc77492071980cfe583ca475dee115e547a4 | 306 / 50 |
| world-atlas-T3 | 64747406e3c80dccbedfd67cf20865e3850a37e34834b621afbcb5b77926d6a9 | 306 / 50 |
| bus-T0 | 1986436fee0dc2b41d55bf59a5a44be69801a69b8ffe324977fef6734a6c34a3 | 400 / 94 |
| bus-T1 | 1986436fee0dc2b41d55bf59a5a44be69801a69b8ffe324977fef6734a6c34a3 | 400 / 94 |
| bus-T2 | 1986436fee0dc2b41d55bf59a5a44be69801a69b8ffe324977fef6734a6c34a3 | 400 / 94 |
| bus-T3 | 1986436fee0dc2b41d55bf59a5a44be69801a69b8ffe324977fef6734a6c34a3 | 400 / 94 |
| bus-far | 4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945 | 0 / 0 |
| markers-events-vi | cc0d0f1d0c5bcd197f09864008432eab293acf184fe82cb7e9c22b921c223cce | 782 / 60 |
| markers-objects-vi | 9d80826f1158d100195137ab19d958d0b9f5d874db03831e1de38e4629104b37 | 62 / 10 |
| markers-events-en | c76376a2fd1bf2f8eb2ca378976f07b809f103c110cd078b0bbff24487db4df7 | 782 / 60 |
| markers-objects-en | f6a1933bdaf26d3437be346a82f8626da942ea93a60ace3ce8eed66f00208621 | 62 / 10 |
| opera | 73cb4aa746c563f5a7dccaccfa65cac20537a8f00ad8806f634a78a81b75e026 | 13681 / 15 |
| shopsigns-T1 | 4744ce90c3adb32e64bd1d3eab9dea21bc5c50231e7ac0876c4153bf584a0160 | 7019 / 1154 |
| shopsigns-T3 | e7bc649b3ab57d9fbe092ab4669ec3648265301fdc002a720cf202728c2ea1e1 | 7019 / 1154 |

5 process mới cho import JSON + contentTable: 8.449, 7.404, 5.763, 7.217, 6.545 ms; median **7.217 ms**. Đo riêng import toàn vehicle module gồm dependency/register: median 62.754 ms (62.754, 62.714, 58.476, 66.663, 67.589). Loader nạp trước timer; không GPU.

## Residual theo chủ sở hữu

- RG4a: street_events.js base 98:60 và 166:29, đều Unresolved scalar conversion; HEAD 119:60 và 190:29. Không thay đổi logic số đếm cluster.
- RG2: world_meshes.js words{}, đúng hai finding NƯỚC MÁT và VÉ ĐÒ; giữ nguyên. Không sửa manifest hoặc sign_generic.
- World labels: world_labels.js 276:16 và 379:15, Unresolved member displayText; file nguyên byte base.

## TASK 8 — census makeTextSprite và thiết kế tiếp nối

Census đầy đủ trước sửa: E/census.txt (148 dòng). Chín caller sản phẩm:

| Caller trên base | Nguồn chữ |
|---|---|
| cityx.js:141 | t('cityxMallLabel') từ dictionaries trong js/i18n.js; onLangChange dựng lại closure |
| landmarks.js:443 | tx(lm.name), catalogue LANDMARKS nội tuyến cùng module |
| landmarks.js:462 | tx(s.lm.name), cùng catalogue khi đổi ngôn ngữ |
| npc80/index.js:121 | candidate.record.name.vi, fromInterim(profile, npc_index row); profile lấy từ interimFile của content/v2/npc_index.json |
| npc80/index.js:169 | literal nhãn notice-board song ngữ trong module |
| npcs.js:160 | tx(d.name), NPC_DATA nội tuyến hoặc questEntries từ catalogue content/dot3q/npcs.json do tích hợp cung cấp; v2 có slot trống bị ẩn |
| npcs.js:170 | tx(d.boardName), template từ giờ mở cửa hours/hourRanges và nhãn song ngữ tại module |
| npcs.js:209 | tx(n.data.name), cùng nguồn tại lượt đổi ngôn ngữ |
| npcs.js:219 | tx(n.data.boardName), cùng template giờ mở cửa tại lượt đổi ngôn ngữ |

Bảng follow-up dự kiến theo caller (đề xuất, chưa tạo tệp):

| Caller | Bảng / key dự kiến |
|---|---|
| cityx.js:141 | content/v2/ui/city_labels.json, cityxMallLabel |
| landmarks.js:443/462 | content/v2/ui/landmark_labels.json, id/name |
| npc80/index.js:121 | profile interimFile đã đăng ký tại fetch, key name theo id ổn định |
| npc80/index.js:169 | content/v2/ui/npc_labels.json, notice |
| npcs.js:160/209 | content/v2/ui/legacy_npc_labels.json cho NPC_DATA; content/dot3q/npcs.json đã đăng ký cho questEntries |
| npcs.js:170/219 | content/v2/ui/npc_labels.json, hours template + uiFormat giờ letterless |

Thiết kế follow-up: mỗi caller sở hữu bảng nội dung đã đăng ký và id/key, không đưa plain name vào atlas. Chuyển catalogue nội tuyến cityx/landmarks/NPC_DATA và notice copy sang bảng riêng do đúng owner quản lý; NPC80 đăng ký profile tại fetch và giữ tham chiếu qua convert; nhãn giờ mở cửa dùng uiFormat với giờ letterless. Public world.makeTextSprite và atlas acquire trở thành API chỉ nhận UiText, measure qua uiPlain, draw qua drawUiText. Painter giữ closure mint lại contentText theo id + ngôn ngữ hiện tại ở cả repaint khi font/theme thay đổi; không lưu plain displayText hoặc thành viên object giả định đã proven. Caller cập nhật locale/record phải thay key/closure và release lease cũ theo hợp đồng atlas hiện có. Giữ riêng placeholder literal letterless và slot NPC rỗng ẩn. Cần owner của world.js/world_labels.js và các caller thực hiện đồng bộ; RG4e không sửa các tệp này.

## Kiểm chứng A0–A6

`dl N ...` = `node E/deadline.mjs N ...`; E/run.mjs giữ stdout/stderr và command/cwd/exit/ms trong tệp .meta.json. Những lệnh dài đều có timeout. Ngày plan cố định 2026-11-13; BASE luôn là SHA ghim ở đầu báo cáo.

| Cổng | Lệnh / bằng chứng | Exit và kết quả |
|---|---|---|
| A0 | dl 30 node E/setup.mjs; requires.json; đọc CLAUDE.md, KNOWLEDGE phần J7/kiểm thử/GPU, TEXT_RULE, docs/TXP2c_REPORT.md | 0; 17/17 contract đạt |
| A1 | git grep -n -E 'drawWorldMarkers\|createSignPainter\|prepareShopSigns\|createDisplay\|makeAtlas\|createTransitLayers\|opera_banners\|makeTextSprite\|initialBoard' BASE -- tests tools js | 0; census.txt, 148 dòng, trước sửa |
| A2 BASE | dl 600 node E/rg4e_probe.mjs BASE E/plan_base.json; detached E/base capture; base-red.tap | Probe 0; 784 lỗi toàn cây; test 1 đúng assertion RG4e unproven sinks, 0 skip, không SyntaxError |
| A2 cuối ×3 | dl 900 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/pages/rg4e_ui_text.test.mjs | 0 cả ba; mỗi lượt 12 pass / 0 fail / 0 skip; a2-final1–3.log |
| A2 plain | Cùng lệnh bỏ --import | 0; 12/0/0; a2-plain.log; register là câu đầu test |
| A3 | dl 600 node E/rg4e_probe.mjs HEAD E/plan_head.json; dl 30 node E/compare_plan.mjs | 0/0; HEAD 16a7c62a414921fbacdd4e6f34768f726b720741; 784 → 751, 33 removed, 0 added, sign words unchanged |
| A4 runtime | Lệnh đầy đủ dưới; a4-runtime-final.log | 1; 231 pass / 1 fail / 0 skip; duy nhất A10, trùng base cùng hash/expected |
| A4 pages | Lệnh đầy đủ dưới; a4-pages-final.log | 1; 265 pass / 2 fail / 0 skip; BASE a4-base-pages.log cũng 265/2/0, cùng public-plan và guard assertions. Plan_compare chứng minh 33 lỗi bớt, không thêm lỗi |
| A4 brand | dl 300 node tools/ci_brand_grep.mjs | 0; 0 hits, 77 allowed cũ, 0 stale; content 0 hits / 29 tệp; a4-brand-final.log |
| A4 JS i18n | dl 300 node tools/check_i18n_js.mjs --ci --json | 0; ratchet new=0, growth=0; a4-i18n-js-final.log |
| A4 content | dl 300 node tools/check_i18n_content.mjs --ci | 0; 360 tệp, 167 finding có sẵn, OK; a4-i18n-content-final.log |
| A5 chọn | dl 180 node MAC_ATTACH/test_select.mjs --base BASE --json --no-cache | 0; selection.json; FULL do fixture được 46 test census đọc. selectedBeforeFull=640 |
| A5 chạy | dl 2700 node E/selected_regression.mjs 0/1/2/3/4; sau checkpoint: action tail | Hoàn tất hợp 640 tệp; không chạy full suite; số thô và đối chứng ở dưới |
| A5 CLI thật | dl 2700 node MAC_ATTACH/test_select.mjs --base BASE --files tests/pages/rg4e_ui_text.test.mjs --run --no-cache --concurrency 1 --test-timeout 180000 | 1 vì các lỗi base/env/inherited; 46 tệp là tập con đã chọn, full=no; selector-cli-focused.log |
| A6 | dl 120 node E/a6_review.mjs; node --check 9 JS; git diff --check; Provides | 0; 25/25 static checks; a6.json. Chỉ WRITE_SET và hai incidental test API/fixture được cho phép |

Hai lệnh A4 đầy đủ, chạy lại trên code cuối:

```sh
node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/g15c_events_meshes.test.mjs tests/v2/g15c_runtime.test.mjs tests/v2/g15d_transit.test.mjs tests/v2/g15d_isolation.test.mjs tests/v2/g15d_movement.test.mjs tests/v2/g15r_stop_ext.test.mjs tests/v2/g5f_geometry.test.mjs tests/v2/g5f_isolation.test.mjs tests/v2/g5f_resources.test.mjs tests/v2/g6e_mount.test.mjs tests/v2/nx240_fishing_lang.test.mjs tests/v2/i1c_world.test.mjs tests/v2/nx73_transit_dom_stability.test.mjs tests/a6_shopsign_atlas.test.mjs tests/a18_labels.test.mjs tests/a10_lm_night.test.mjs tests/life_rules.test.mjs tests/life_review.test.mjs tests/rel1_worker_imports.test.mjs
node --test --test-reporter=tap --test-concurrency=1 tests/pages/nx17_text_context.test.mjs tests/pages/czp1_source_context.test.mjs tests/pages/txp1_ui_text.test.mjs tests/pages/txp2_finite_set.test.mjs tests/pages/txp2c_modules.test.mjs tests/pages/build_pages.test.mjs
```

## Regression đã chọn và đối chứng BASE

SELECTOR_FULL_SKIPPED: fixture RG4e (gồm .gitignore) được 46 test dùng, vượt ngưỡng helper 40. Đặc tả cấm full suite. Giữ nguyên selector đọc từ MAC_ATTACH, dùng selectTests/reach/modesOf/stemHits theo từng changed file, kiểm hợp bằng đúng selectedBeforeFull=640. Không sửa selector hoặc ngưỡng. Lệnh --run không có --files sẽ chạy FULL 1.713 tệp nên được thay bằng hợp lựa chọn theo ngoại lệ MAC RULES; CLI --run có --files ở bảng trên cũng đã chạy thật.

selection-reduced.json lưu từng lựa chọn và nhóm; selection-coverage.json xác nhận source/report cuối không thêm hoặc mất test. regression-normalization.json xác nhận **640 selected = 640 completed, missing=0, extra=0, newFailures=[]**. Giữ các dòng do runTests nguyên bản phát ra, không tạo TEST_SELECT tổng hợp:

```text
TEST_SELECT pass=1197 fail=16 files=141 ms=1144991 skip=8
TEST_SELECT pass=3029 fail=59 files=191 ms=1425606 skip=2
TEST_SELECT pass=225 fail=6 files=13 ms=934798
TEST_SELECT pass=819 fail=1 files=50 ms=349981 skip=8
TEST_SELECT pass=1009 fail=0 files=93 ms=616571 skip=3
TEST_SELECT pass=643 fail=57 files=46 ms=1236684 skip=10
```

Theo thứ tự: root/net; v2; pages; other; server tail; CLI bổ sung 46 tệp. Wave7 được selector chạy cả register/plain, nên tổng số file ở các dòng không phải số file phân biệt.

Server lượt đầu được chốt có chủ đích trước giới hạn 2.700 giây: 153 tệp đầu hoàn tất; tệp đang chạy server/test/nx203_safety_routes.test.js được chạy lại đầy đủ cùng 92 tệp sau, tổng tail 93. server-split.json và selector-server-progress.json giữ PID worker/cwd/ancestry, prefix và tail; hai tập phủ đúng 246 tệp server. Exit 1 của selector-server là checkpoint, không được dùng làm kết luận test. Tail đạt 1009/0/3. Mọi signal cleanup/checkpoint chỉ phát sau kiểm ancestry và cwd trong worktree/E; sáu PID đã thoát/không còn chứng minh được bị bỏ qua, không signal. owned-signals.jsonl giữ toàn bộ kiểm tra.

| Nhóm lỗi thô | Đối chứng / phân loại |
|---|---|
| A10 hash hình học; M1c pin boot; XB5b dispatch tape; ring NE/SW bridge pin và surface fingerprint | Tái hiện trên BASE; a4-base-a10.tap, base-root-extra.log, base-ring.log. A10 và hai root-extra errors khớp sau chuẩn hoá đường dẫn. Không sửa pin hoặc source ngoài WRITE_SET |
| E10 declaration TXP2c; G3a/G3c và G4a–e off-graph; M2L2 centroid | Cùng BASE; base-isolation.log; chín error body khớp chính xác sau chuẩn hoá root; failure-comparisons.json |
| FIX2FU; I1e detached child | base/env: /proc ENOENT trên Mac, base-watchdog.log, base-i1e-activation.log. Cả base/candidate cần dọn đúng con của lượt chạy, có audit |
| NX79 / NX86 | base/env: fixture Linux/prlimit/prctl; base-nx79-nx86.log, cùng năm ca lỗi |
| NX07 | base/env: hai Linux supervisor errors và control 115s bị huỷ ở cả BASE/candidate standalone; base-nx07-final.log và base-nx07-parity.log (meta cwd ghi rõ candidate). Bản BASE đầu chưa có PGlite không được dùng làm đối chứng cuối |
| NX21 / NX75 / NX76 / NX81 | base-v2-tail.log: 17 pass / 49 fail, cùng cascade unknown-edge/source-export, Linux/prctl, owner /opt/box thiếu và allocation barrier. Cộng 10 lỗi các nhóm v2 trước đúng 59 lỗi thô |
| Build Pages / GLB public-plan | Cùng failing assertions trên BASE; a4-base-pages.log, base-glb-parts.log. Mảng lỗi candidate giảm đúng 33, không có lỗi mới; plan_compare.json |
| NX83 | base/env: cùng ba ca consumer/lifetime, base-nx83.log |
| Server I1a / I1e prefix | Cùng BASE, base-server-prefix.log |
| NX140 | base/env: ba error standalone khớp sau thay scratch path; child-rss-ceiling/resource-baseline. base-nx140.log, candidate-nx140.log, failure-comparisons.json |
| A14 census | Lượt song song gặp EISDIR khi fixture Git còn tồn tại; rerun sạch a14-final.log 9/0/0, không đổi assertion hoặc thêm exemption |

BASE control dùng worktree detached ở E/base; liên kết đúng server/node_modules và tools/qa/node_modules hiện có để giữ dependency parity, không cài hay tải gì. Worktree BASE đã được gỡ (remove-base.meta.json exit 0). Các fixture browser do selector chọn chạy theo harness headless hiện có, gồm skip có sẵn; selected-browser-candidates.json ghi census. Gate mới hoàn toàn Node; không có claim GPU/font raster/visual approval.

Checkpoint để lại bảy PNG fixture NX102 dưới server/test/fixtures/nx102/tmp-qApj9f; đã xác minh tạo sau lúc bắt đầu job, không có trên BASE, đúng worktree này rồi xoá riêng thư mục đó. tmp-cleanup.json giữ chứng cứ; không commit tệp fixture tạm hoặc sửa assertion để qua census.

self_review.md trong E rà TASK 1–10 và A0–A6 từng mục với command/evidence. Chỉ công nhận GO sau khi mọi mục PASS.


## Incidental

- tests/v2/g15c_events_meshes.test.mjs: chỉ đổi fake label string sang labelRef chuẩn; assertion clustering/quota giữ nghĩa.
- tests/v2/g5f_resources.test.mjs: destination fixtures dùng route vi names và kỳ vọng uppercase của các tên đó. Capacity theo ngoại lệ TASK 3 kiểm đủ 12 key cùng vừa và update/share độc lập; guard runtime giữ nguyên.

## RG4e (2026-11-13)

State/entry/postMessage nên giữ id hoặc index. Mint contentText sát sink để chứng cứ không phụ thuộc thành viên của object/parameter. Font fitting đo uiPlain và mọi transform chữ qua UiText. Khi graph import của TXP2c mở, không nới classifier: dùng tập literal hữu hạn cục bộ chỉ đọc với regression khớp nguồn engine. Census fixture mới có thể làm selector yêu cầu FULL; giữ nguyên chính sách và chạy hợp các lựa chọn theo tệp đúng ngoại lệ chủ máy, có kiểm parity và coverage.

STATUS: GO
