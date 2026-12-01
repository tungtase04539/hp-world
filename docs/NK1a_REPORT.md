# NK1a — D4 canonical data và source contract NPC5

Đã nhập nguồn D4 nguyên byte, tạo hợp đồng `npc5-source/1` và bộ kiểm tra thuần/CLI. 80 hàng nối được với NPC canonical; 69 prop đúng catalog được duyệt, không thêm thiết kế. Phần nguồn đạt các kiểm tra dưới đây. Chưa có bằng chứng hai build binary GLB/PNG/KTX thực hoặc đo GPU; không chứng nhận asset hoàn chỉnh.

Ngày chạy: 2026-11-08 UTC. BASE hộp: `db4c65342915a201f57719c45085fccb9be826f1`; noibo dispatch: `72d309a12bb1659b97dc8eb5e8b391a2a6115404`; assets pin chỉ tham chiếu: `50c4ff4912ca9628497000cc06d615891e62acff`. Commit triển khai đầu `d29ddee`, hardening `c2bbc45`, CLI tuyệt đối `ce218c4`, profile subset `ffc5c3d`, small-prop L1 `9ad6bed`, BASE pin `2483b18`; commit đóng báo cáo theo lịch sử Git cuối. Node v24.21.0, Python3.11.2, Git2.39.5, Linux4CPU. Dùng dependencies có sẵn; không cài gói, không gọi model phụ, không sửa pin.

Nguồn đọc từ attachment bất biến; giải nén bằng validator được cấp vào `/work/evidence/nk1a/source`. Chỉ chạy generator trong evidence. Primer, EXECUTION, facts, CLAUDE và các phần KNOWLEDGE/A12/NPC liên quan đã đọc. Các anchor Requires được tìm lại theo symbol trên BASE. Không có STALL contract.

Bảng hash đầu vào từ SHA256SUMS (đối chiếu đầu và cuối lượt; log `sha256sum-check.log`, `input-integrity-final.log`):

| Input | SHA-256 |
|---|---|
| `EXECUTION.md` | `4f669141690a77e43b158b7203219e61edefbf3dc70d0ed758156605ec8e88f3` |
| `MANIFEST.json` | `eb63e8f4baeda96eeaaaca16956f67cb504d4235711da6ddd61e27fed0d30f10` |
| `README.md` | `b19f730539fe3b1207686d125ac7a6191a59e496995aaa12bef4b8619939e7a3` |
| `check_contracts.mjs` | `5bf8bbdaf4d8616aca06d2ac6fa6563c892569a43a21e3512dd2456670b54e5b` |
| `contracts.json` | `4e41eeb3323b4efdd0adc4bdecbbb2defd1e243999d44e0e644efc84427b021c` |
| `facts.json` | `185f9aa4ef21f9f9b8fea4ed4c506e69461bcbd0e55eec5240d22779f0557d03` |
| `sources.tar` | `3e4e240d3f5f9c1d91abb717beab30cf5f02f4d3ef442df9ffa753e91e576e4c` |
| `unpack_sources.mjs` | `0b47d30cebb52e44d17fd9e43eae3026e59ebebb8fe33c83f9eaeace61a83bce` |

Tệp nhập giữ nguyên bytes của attachment, gồm CRLF của `craft_mark.svg` và `sockets.svg`. Cả working tree và23 Git blobs đã khớp; chứng cứ `ingestion-inventory.json`, `ingestion-git-blobs.json`. Bảng này cũng có trong `source_contract.ingestion` và fixture pins:

| Tệp trong repo | Byte | SHA-256 |
|---|---:|---|
| `assets/v2/D4/garment_flats.svg` | 54188 | `6648102eaa0d91ffb44bd080bcceeffa2cd58aec00c5978def69916a6289182a` |
| `assets/v2/D4/height_chart.svg` | 12933 | `636d83c92395329e4ad29ddeb509ef42ef40656e14643eee1c49f7023866e2f2` |
| `assets/v2/D4/icons/craft_mark.svg` | 854 | `87e24388e66376aa420658f37f194370480c68a1c893b31bbcfa9ab1054a2a63` |
| `assets/v2/D4/icons/origin_bamboo_rod.svg` | 392 | `6403a3793dda72cc0c1864693d779228bea21063bc45131b4d0eae23d5de7e5a` |
| `assets/v2/D4/icons/origin_bicycle.svg` | 425 | `1eb52aef308a88e08bf10cb68d765784b2ae015c9e335ec9840dcd51fac6ca1c` |
| `assets/v2/D4/icons/origin_camera_old.svg` | 389 | `68792ba3bdc2f5b8f4d19086db303c8fa7e1ba078505563cba37d18ee9a6ac9e` |
| `assets/v2/D4/icons/origin_hardhat_gloves.svg` | 435 | `bb561d12692edf452d2f12bf7d03e59e6afafd66f37342d7701046391101fcfc` |
| `assets/v2/D4/icons/origin_knife_roll.svg` | 395 | `485c60d6a5bd850fe1ba2c3d71d8e4b4cd93225ee7eb60541af6df1c1b72f84a` |
| `assets/v2/D4/icons/origin_rental_key.svg` | 444 | `b66789c273538ca2403ca8f33d6d8dc7074d208a5fdfdc7f55330a32240576b4` |
| `assets/v2/D4/lineups/lineup_K1.svg` | 38489 | `867ca379be38023cd9da7762f5b30801668856fa679a7daf7520ee2a8677e137` |
| `assets/v2/D4/lineups/lineup_K2.svg` | 39359 | `6e02bf9c313c8efddca66c6a399bf54763c425a5a51096f6bf6bcf22078f43d5` |
| `assets/v2/D4/lineups/lineup_K3.svg` | 38118 | `33d1e317d4b5724755b724bf0f2014673b52102847e0e0079190704afd26e7f9` |
| `assets/v2/D4/lineups/lineup_K4.svg` | 38515 | `33f5a23ecdf50cfe5a35da16a77b38a07b64347f8c62e3c9fa7c996e8345ceb1` |
| `assets/v2/D4/lineups/lineup_K5.svg` | 36877 | `0ae27362a0838bd62602dce396284a3142c3fca167f0fbb5ffb09fd77ad82460` |
| `assets/v2/D4/lineups/lineup_K6.svg` | 41155 | `dc6e7f8094a1d876b3572949947533b657fb1cce429252d70630b8a09a17b71e` |
| `assets/v2/D4/lineups/lineup_K7.svg` | 34869 | `9f5fb447243836e6d970af13180c4c3786a0a727272250be4e1336827ea3656c` |
| `assets/v2/D4/lineups/lineup_K8.svg` | 38243 | `fc98a28c7ec7ce8731563e34b192bcaec552afd9dd890ac60fe36ce28c93fa6d` |
| `assets/v2/D4/palette.svg` | 4720 | `5ccec7623691c947147b37d25aa22309dcfb8f8ac0e80ff53e378d6f30cc7a4c` |
| `assets/v2/D4/sockets.svg` | 2959 | `01125d941fae34382f00c5f2a349f2319a7224ee6aa360c061211900b082c597` |
| `content/v2/look_kit.json` | 54330 | `fc40de2057d57467e5ff21c4cd5898564948ba031894178fe0253f72741395cd` |
| `content/v2/npc_looks.json` | 90571 | `679944ba6a236390ae28fd307b71ce63862bc0d547344afe58b2fa421ad47a21` |
| `content/v2/player_outfits.json` | 12786 | `bed51c8e55bbc8efc83b84393830bd6306fcd0df359d5aec21c5623129c10ea8` |
| `docs/v2/design/D4/SPEC.md` | 76219 | `b821fd8c7f2ccbbeac1fb4eaf476de74b5921614fcfa00a383c19bf854675aff` |

Các output mới do NK1a viết:

| Tệp | SHA-256 |
|---|---|
| `content/v2/npc5/source_contract.json` | `c927007dcd66eba138f99e6461642b514c96796841b9b94c4dafed5a2a2041e1` |
| `tools/npc5/check_kit.mjs` | `5a20e89f2dd3c47ef9ae85ebe1bdcc89ec2a268b0852eb234251bad85053030d` |
| `tests/npc5/nk1a.test.mjs` | `069ceebef1fabef811134986252e9beed96573bf2cdef998cdf8a967fd5cf718` |
| `tests/npc5/fixtures/nk1a/source_pins.json` | `3ffdb97b8a96df3bd633049e01dde0fba9a035c935916c8a437034bbfe552986` |

Hash27 nguồn, hash LF của24 output generator và3 source modules nằm trong `source_contract.sources`/fixture; không lưu mã generator D4 như một bản sao production. Inventory cuối kể cả docs/KNOWLEDGE ở `output-inventory.json`.

Kết quả đo nguồn:

| Kiểm tra | Kết quả | Bằng chứng |
|---|---|---|
| SHA input/unpacker/Requires BASE | exit0,27regular sources;3/3Requires | `sha256sum-check.log`, `unpack.log`, `contracts-requires.log` |
| Generator trên source, hai lần | exit0/0,24/24 output khớp attachment sau CRLF→LF | `generator-replay.json`, `d4-build-1.log`, `d4-build-2.log` |
| Hai unpack/build sạch A/B | exit0/0;24 output khớp byte giữa hai run, LF khớp nguồn | `clean-replay.json`, `clean-A-build.log`, `clean-B-build.log` |
| Host direct replay | chạy lại generator, đọc bytes output ở cả A/B, khớp24/24 | `host-direct-replay.json`, `host-replay-A.log`, `host-replay-B.log` |
| Import SVG |19files,383759B tổng,54188B lớn nhất; whitelist/độ sâu/kích thước đạt | `source-check.json`, test SVG và pins |
| Join canonical |80/80,8vùng×10,sex/zone/legacyIds/legacyRefs/alias khớp | test `all 80 joins…`, source CLI |
| Catalog |32face/26hair/19garment/26overlay/9foot/16head/5faceAcc/69prop | `source_contract.catalogue`, source test |
| Sockets/morph/palette |12socket;11face+3build morph;16shader slots | test catalog/socket/morph/palette |
| Trạng thái |1446tổ hợp WORK/COMMUTE/OFF_SHIFT×cold/rain/riding/ceremony/night;5784 bản full/lite×L0/L1 | `bindings[].authoredStates`, test state matrix |
| Budgets |630row records,402numeric caps được test +1tri (gồm33prop nhỏ bị bỏ ở L1);13category caps và2assembled caps | test lower-kit/category/assembled matrix |
| Source CLI |exit0,0violation,`source-ingestion` | `source-check.json` |

Join chỉ dùng `looks.npcs.n = npc_index.rows.row`, sau đó kiểm canonical `npc.nNN_*`, gender/zone và aliases. Test đổi display name vẫn hợp lệ. Hàng1 `guide→npc.n01_linh` giữ hai alias ca sáng/tối; hàng40 `florist→npc.n40_ba_nam` giữ `39` kiểu voice_role. Không sửa converter/profile của G13a.

`validateKit`, `validateBundle`, `residentBytes` đều có test hành vi, import inert và injected bytes. Mode source kiểm ingestion; family/pilot/world chỉ trả subset; bundle đòi80looks, đủ catalog theo sex/LOD/twin và đủ69prop không lạ/trùng/thiếu. Bundle tổng hợp hợp lệ trong test chỉ chứng minh validator. Pure validator đo triangle/accessor/skin24joints/bind hash/weight sum/morph từ GLB; đo PNG/raw-mips/KTX2 nguyên bản, kiểm atlas overlap/gutter/mip, full/lite, paths và hash. Không nhận compressed-required GLB hoặc Basis/supercompressed KTX2 khi chưa có decoder adapter; đây là hạn chế định dạng cần owner kế tiếp xử lý.

Mỗi look/state cộng body+face, áo nền, class B, giày swap, tóc, mọi overlay, headwear+faceAcc và cả hai props; áp trần thấp nhất của row/category/assembled. L0≤8000/L1≤2000; footwear dùng garment, faceAcc dùng headwearFace, prop2 dùng props. Không bịa allowance khi D4 thiếu số riêng. Resident tính allocation identity, đủ mask/luma/pattern/mips/hero LRU/transition union; T0..3≤16/32/64/96MiB, payload đầu≤2097152B hoặc4194304B. Test +1byte mỗi tier/cap, missing mip, hero thứ5 trên T3, unmapped socket, skin/mask sum sai và missing/duplicate prop đều fail.

Cả năm rule §10 được test mutate: bốn uniqueness theo vùng; tuple identity toàn80; silhouette+colour authored30m/390px; luminance đêm tính lại từ token hoặc cue authored; outfit không sao chép NPC identity và gameplay_modifiers rỗng. Không dùng source assertions để chứng nhận nhận diện thị giác. G13a/G18/G2 nhận handoff tại `docs/v2/NPC5_CONTRACT.md`; khoảng lookId64..83/96..115 chỉ advisory, không allocation/economy/inventory/G0 edits.

Lệnh test hermetic cuối (exit0;450pass/0fail/1host skip,451total; không cần asset/network/attachment):

```sh
timeout 600s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/npc5/nk1a.test.mjs
```

Log `test-new-final.tap`, exit `test-new-final.exit`. Đúng một host-evidence subtest skip với `NPC5_HOST unset: host-only evidence`; không skip mới để giấu lỗi. Với `NPC5_HOST=1 NPC5_HOST_EVIDENCE=/work/evidence/nk1a`, cùng test đạt451/451,0skip (`test-host.log/.exit`). Host subtest đọc receipt, chạy generator có timeout và hash output thật; mọi IO host nằm sau gate.

BASE proof: detached `/work/base` đúng BASE, chỉ copy test/fixture cuối từ đường dẫn tuyệt đối, không copy implementation; register/loader/lock và dependencies cung cấp giống nhau. Exit1,1test/1fail/0skip tại assertion `FEATURE NK1a: D4 source contract and 80 canonical row/sex/id look bindings must exist`. Không loader/package/fixture error. Log `test-base-final.tap/.exit`, `baseline-copy-hashes.json`, `baseline-setup.txt`.

Lệnh A2 bắt buộc đã chạy, không `--full` và không suite glob:

```sh
timeout 1200s env CHROME_PATH=/work/evidence/nk1a/no-browser PW_PATH=/work/evidence/nk1a/no-playwright node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run
```

Đặt launcher browser không khả dụng để các test con không khởi động session ngoài adapter được phép. Kết quả browser thiếu được ghi là fail/skip; không gọi chúng là pass. Lệnh này exit124, chưa in summary cuối; literal plan: `TEST_SELECT_INFO base=db4c65342915a201f57719c45085fccb9be826f1 changed=27 selected=450/1185 full=no graph_ms=992 parsed=3485 reparsed=2`. `test-select.log/.exit` giữ nguyên. Các nhóm đã kết thúc: root341pass/2fail/4skip; v21568pass/5fail/6skip; pages54pass/0fail/5skip; other548pass/0fail/9skip. Server184file chưa xong trong lệnh đó; chỉ tiếp tục danh sách đã chọn, không mở rộng suite.

Hai lượt resume92serverfiles/lượt cũng exit124: lượt0 dừng ở `google.test.js`, lượt1 ở `so_v2.test.js`. Log `test-select-server-0.log/.exit`, `test-select-server-1.log/.exit`. Chưa có summary cuối cho hai lệnh này. Lượt nonserver cuối bị dừng chủ động exit143 khi đến I1e; dữ liệu nằm trong `test-select-nonserver-final.log/.exit`, không tính pass cho phần chưa chạy.

Selector trên phạm vi cuối chọn451/1185files, full=no (`test-select-final-plan.json`); thêm đúng `tests/solo_public.test.mjs` so danh sách450ban đầu. Lượt bổ sung có literal summary: `TEST_SELECT pass=10 fail=0 files=1 ms=476`, exit0 (`test-select-extra.log/.exit`). Các đoạn server còn thiếu chạy tuần tự theo danh sách đã lưu; summary cuối ghi ở `selected-server-70-92-final.log`, `selected-server-155-184-final.log`; không cộng lượt chạy trùng thành coverage mới. Đoạn70..91 đã kết thúc exit0 với literal `TEST_SELECT pass=100 fail=0 files=22 ms=453395`; đoạn155..183: exit1 với literal `TEST_SELECT pass=189 fail=1 files=29 ms=1049107 skip=6`. Sáu skip do thiếu uWebSockets;1fail G15b HTTP được tái hiện trên BASE bên dưới.

Thêm hai lỗi leaf trong resume server đều tái hiện trên BASE bằng đúng hai file `ops_netprobe.test.js`/`services_v2_engine.test.js`: `/probe answers PING, closes on anything else, enforces the per-socket limits` thất bại `1 !== 0` (open socket chưa giảm ngay); `G11FUFU ride uses earnedToday from shared ledger and persists only the capped wage` vi phạm `wallet_ledger_amount_check` với amount0. Parent G11 cũng báo fail vì subtest đó. Baseline replay exit1,26pass/3fail (gồm parent),0skip: `inherited-server.log/.exit`. Lần thử trước dùng sai filename và lần probe bị dừng đã tách thành `invalid-baseline-path.*`, `interrupted-baseline-probe.*`; chúng không được dùng làm bằng chứng kế thừa.

Lỗi đoạn cuối `G15b REAL HTTP + connected V2 clients: accepted derived area, identical state, one start/end; unrelated/stale/cleared/reconnect excluded` ở `server/test/world_v2_http.test.js` cũng tái hiện trên BASE: `Error: service worldV2 already provided`. Lệnh `timeout 180s node --test --test-concurrency=1 --test-reporter=spec test/world_v2_http.test.js` từ `/work/base/server` (cùng browser env không khả dụng) exit1,1pass/1fail/0skip; `inherited-world-http.log/.exit`. Không thấy lỗi NK1a mới trong các phần đã hoàn tất.

Bảy tên fail sau tái hiện trên BASE cùng môi trường (exit1,`inherited-base.log/.exit`); không sửa owner khác:

| Tên test | Lý do trên BASE |
|---|---|
| club polling preserves edited form after focus moves to submit and sends the original draft | launcher Playwright không khả dụng |
| E10 every pinned Git, host or box input declares its environment contract |11input contracts nền chưa khai báo môi trường |
| shared modules stay pure, frozen exports and no live imports | regex pure-module nền khớp tên biến `window` trong `js/shared/v2/collectibles/rare_items.js` |
| G9FU fleet phone entry mounts the real localized fleet app in the phone shell frame | assertion DOM nền `host.children[0].textContent.startsWith(title)` false |
| G9 real Chromium Fleet phone: widths, contrast, populated desktop scroll, shell detents and transaction replay | browser không khả dụng |
| migration 220: public, twice, prefix isolation, origins, constraints, cascade and RLS | pin nền current242≠232 |
| migration 220: game, twice, prefix isolation, origins, constraints, cascade and RLS | cùng migration pin nền |

A3 giữ lệnh và log generator120s mỗi lần cùng source CLI120s; source contract không tạo asset binary. A4 phần nguồn có seed `authored deterministic D4 tables; no random seed`, output order24paths, Node version và source/tool hashes trong `clean-replay.json`. GLB=[], PNG=[], KTX=[] trong cả hai build D4. Không có dữ liệu hợp lệ để so hash binary thực; không dùng buffer synthetic làm receipt sản xuất. Host asset build owners phải cung cấp hai clean exports trước bundle/publish; NK1o nhận diện trong game; NK1p đo resident/payload/regression thật.

Không có renderer/world change hoặc runtime consumer wiring, nên browser smoke/diag cùng-session không áp dụng cho lần nhập nguồn này; đã khởi động0Chromium. Không có số FPS/draw-call/VRAM hay kết luận hiệu năng CPU. Giữ Activities/Board v1/hold câu cá-diều; không tạo GLB hay binary mới trong repo, không động assets-storage/pin/lease, không push/deploy.

Brand CLI exit1 trên cả candidate và BASE, cùng hai hit nền ở horizon_data/profile; `brand-compare.json` ghi0new. Changed-file wrapper dùng đúng `scanBrandText`→`contextHits+brandHits`, không exemption:24runtime/content/SVGfiles,0newhits (`brand-changed.json`). Các check cuối, allowlist, EOF-only KNOWLEDGE, cleanup và input integrity được lưu trong `self_review.md` cùng `commands-final.json`; Provides4/4, RequiresBASE3/3, source CLI0violation, ingress bytes23/23 và zero new brand hits là các gate đã đối chiếu. Kiểm tra khác biệt mã giữ đúng30tệp allowlist; bản gốc KNOWLEDGE giữ nguyên, append2003B. Cả candidate và BASE dùng cùng dependency inventory (`deps-identity-final.json`). `git -c core.whitespace=cr-at-eol diff --check BASE` exit0; CRLF nguồn được giữ thay vì sửa generated art.

Meshy: 0 credits of 1,878 (resets 24/11). Reason: kit parts must share the N1 24-joint skin, the A12 garment topology/UVs and the PackedTint masks; Meshy returns unrigged meshes with arbitrary topology and baked colour, unusable for class A/B, hair or overlays; hats/props are simple D4-dimensioned solids built procedurally. Any later Meshy use needs a new approach with a per-part credit estimate.

STATUS: PARTIAL: thiếu hai build GLB/PNG/KTX thực của A4; lệnh A2 bắt buộc timeout124, chưa có một lượt A2 đầy đủ kết thúc.
