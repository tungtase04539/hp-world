# R2aR — 104 ô vành B Tây Bắc và nối bề mặt 6 km

Bản dữ liệu ngoại tuyến đã sinh đủ 104/104 ô qua RSURF, hai lượt độc lập có cùng inventory; 142/142 nghĩa vụ RSEAM đạt. Ring O0 vẫn OFF, `claim:"none"`; đây là dữ liệu đo và bàn giao R2e, không phải chứng nhận ngân sách thiết bị hoặc kích hoạt runtime. Trạng thái NO-GO do lượt selector đầu đã khởi Chromium trái ràng buộc no-browser; sự cố không thể xóa khỏi lịch sử thực thi. Đã dừng và chạy lại QA với browser environment tắt, không dùng kết quả render. Các kiểm tra dữ liệu được ghi đầy đủ để chủ dự án có thể xem lại artifact.

BASE: `65dff0bd11cff7f6359f2616220d66c8b9d2c407`. Commit triển khai/index: `0f2cb3f32b0688941302b4ce79cc7a3523441aea`; commit sau chỉ chốt báo cáo. Bắt đầu 2026-11-13 18:51:07 UTC. `git am -3 /work/attach/R2aR-in/fix-R2a.patch` áp dụng thành công, giữ commit `cbfac5d`; viết lại admission/reproducer thành generator và acceptance tests thật. Không sửa upstream, KNOWLEDGE.md, runtime, Pages manifest, asset, dependency hay cấu hình Git; không network/install/fetch, sub-agent, push hoặc deploy. Không có nghiệm thu browser/GPU; sự cố selector khởi browser ngoài ý muốn và cách dừng được ghi riêng bên dưới. Host tự kiểm log gates; không đọc queue/deps/log markers.

## A0–A2: nguồn, quyền sở hữu, đỏ rồi xanh

`requires.json` kiểm 21 điều kiện nguồn trên `git show BASE:path` (RegExp m), CSV và sidecar: tất cả đạt. `census.txt` giữ census trước sửa (123 dòng), `own.json` giữ 104 key: 73 in, 31 partial, rMin > 6000, không giao bất kỳ ring_a ownedKeys nào. 52 ô B-border vẫn thuộc R1. Có 20 ô chung cạnh R1a, trong đó 19 ô có tổng 142 port.

| Pin | SHA-256 |
|---|---|
| OWN, nối LF và LF cuối | `b2f3f3a585d9d53ac86bb069d797ff3e3b3b5299d1d1907138ec8dcb48fdab19` |
| CSV | `32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11` |
| CSV source sidecar | `65cee6816c4ea0af150d39551a7f5caeff7818bf3e9464589a37bcf3eb97c7c9` |
| sectors.json | `51797e4bac2b9b70ade5734266132fa9123eed85346a05c0507891e7174ed768` |
| surface.mjs | `b3e9032b954a1adb9d8ea824cb323b182ff6f8bccabb975ee7dfd8be5289ac34` |
| ring_seam/nw.json | `b794049a11af2fc10c8b50df24addfebfc2e3028afd7bfb6285ceaae14397bf0` |
| R1a seams.json | `2465403621b57488b17c2720b1cfbb841512512e60e8c314e22ea5d011ca19ca` |
| ring_b_nw.mjs | `314e2500409200ffa0c6447eafeeae90fa2793f6f81b35463b46497042da961c` |
| manifest, raw LF | `5c71f456d524b01b2dbf3e997c5c9db61fae9ce71ed956bb63d53ad6f7393f55` |
| inventory digest | `ab784bb28356c926e33c904b4f1e87724204447737bd38ae273bc85531d003a1` |

Failing-first `red.tap`: 4 pass / 5 fail / 0 skip, exit 1; lỗi đầu chính xác `R2a missing 104 of 104 owned keys`, seam test thiếu 142 obligations. Không đỏ bởi cú pháp, import hay skip. `green.tap`: 9 pass / 0 fail / 0 skip, exit 0; giữ nguyên test đầu, kiểm ownership/disjointness, nguồn/inventory, cost, reverse ports, shifted-y/missing/foreign rejection, smoke fixture RSURF ground+roads+deck, bad key SHA/CSV/row và không có runtime reference.

## Generator và payload

`buildRingBSector(options)` cùng CLI `--csv --out --check --resume --workers --keys` dùng `partitionRing` toàn vùng với halo 60 m, chỉ trong `withDarwinResourceAdapter({scaleDir})` dưới OUT/scratch; không gọi ring_scale.verifyInputs hoặc buildRingASector. Child partition kết thúc để nhả heap trước workers. Mỗi OWN gọi `ringTerrain`, `ringSurfaceCell` rồi `processRingCell` đúng RSURF.md; wrapper giữ processCell và shared buildCityxGfx/typing/XB2 LOD/cards/token fallback. Aggregate manifest đi qua owned-key region ring B. Chỉ ghép và đổi resource ID fallback theo hash ảnh đã sinh, cityxPacker giữ packing; không fork terrain/roadnet/kit/surface hoặc sửa typed geometry.

Checkpoint pin inputs + BASE + key, digest record và bytes/SHA payload; partition resume cũng xác minh rows/context inventory. Hai run có checkpoint riêng. Kiểm resume sau hai run: 104/104 `resumed:true`, 67.959 s, cùng inventory digest (`resume-validation.json`, `checkpoint-records.json.gz`). Check không chỉ so hash: deep schema, 104 unique OWN, ground/roads/decks, source graph/water/rows, costs và sampled packed ports đều được kiểm.

Payload ở `/work/evidence/ring_b/nw/`, không commit: 318 tệp inventory, 28,233,631 byte; tệp lớn nhất `-11_-16.json.gz`, 751,190 byte. Có bản sao sector index ngoài inventory để tránh self hash. Chỉ commit `sector.json` (391,977 byte), `seams.json` (69,084), `rows.proposed.json` (34,383) vào content/cityx/ring_b/nw: tổng 495,444 byte, dưới 4 MiB. Tên tệp ASCII; SHA inventory trên nội dung giải nén, CRLF → LF, bytes là byte tệp nén. Manifest `hp.gfx.cityx/1` không đổi schema.

A5 (`geometry.json`, validation-first/again.json, validation-published.json): 23,463 nhà nguồn/đã phát; ground 104 ô, roads 97 ô, 7 ô có emptyRoadReason nguồn; không ô hoàn toàn rỗng. Có 15 ô cầu, 19 unique bridge ways với deck thật, unsupported 0; roadOverWater 0. Giữ 1,932 graph edges/1,685 nodes, 5 water polygons với holes, 86 POI candidates có nguồn. Rows chỉ đề xuất, không ghi active content. Water giữ API/plane hiện có của RSURF, không phủ mesh nước mới lên đường.

31 ô partial-WORLD có 900 mẫu/ô từ RSURF, outsideWorldShare 0.666667–0.966667, ghi từng ô trong index/geometry.json; height chỉ từ ringTerrain. Năm ô `-16,-13`, `-16,-10`, `-16,-6`, `-16,-3`, `-16,-2` có fallback `supported-deck-strip` do RSURF, không sửa height hay tự chế road hit. Các fallback khác trên cả 104 ô giữ trong surfaces diagnostics.

Quét 318 tệp, 259,464,219 byte JSON/text giải nén: contextual brand hits 0, error 0. Có 36 regex trùng ngẫu nhiên trong literal base64 của typed buffers, tất cả nằm trong literal encoded dài theo rule `contextHits` CI sẵn có; raw findings giữ trong brand-payload.json, không thay buffer hoặc thêm allowlist. Brand CI cũng exit 0.

## A3–A4: thời gian và bộ nhớ

A3 chọn `-14,-6`, ô chung cạnh R1 đầu tiên theo (z,x) chứa bridge=yes: 85 nhà, ground/roads/deck, deep 0 errors, 3/3 ports. Cold partition+cell 119,521 ms; final verified partition resume+rebuilt cell 16,621 ms, cell 6,884 ms. Tất cả dưới dl 1500. Invocation đầu dùng /usr/bin/time vắng mặt exit 127; đã giữ log rồi chạy lại bằng Bash time, không che lỗi.

```text
RING_B_PRE: PASS -14,-6 16621
RING_B_DET: PASS ab784bb28356c926e33c904b4f1e87724204447737bd38ae273bc85531d003a1
RING_B_SEAM6K: PASS 142/142
```

RSURF_MS_PER_CELL = 18,003; plan dùng max(18,003, 6,884) = 18,003 ms. Một run 2 workers ước tính ceil(104/2)×18,003×1.3 = 20.283 phút. Chọn hai run độc lập đồng thời, mỗi run 1 worker (tổng 2), heap worker 1536 MiB, partition 2048 MiB; không vượt 4 worker. First 1,519,524 ms; again 1,516,816 ms, đều exit 0, xong khoảng T+47; không có generation mới sau T+125. Resume khoảng T+54, không sinh lại ô.

A3 cgroup peak 2,122,092,544 byte, native worker peak 576,556 KiB. Hai run sampled cgroup peak ~4.104 GiB; worker native peak first 1,146,052 KiB / again 1,159,216 KiB. Whole-session kernel memory.peak 4,990,189,568 byte (<5.25 GiB), /work peak 1,864,830,976 byte (<2.25 GiB). First mean cell 13,211.163 ms, p95 33,720.461 ms, mean surface 487.038 ms; again mean 13,219.135 ms, p95 32,362.349 ms. Đây là số đo CPU trong hộp, không đo GPU/FPS.

## A6: reverse obligations và R2e

RSEAM host = []; sidecar cite đúng R1 seams SHA và source surface pin. Giữ 142 seamId + edgeId, so OUR surface y với đúng side a/b có key OWN, không lấy R1 side thay thế. Packed cell được sample lại theo class và inward point 0.02 m upstream. Max |dy| 0.0004999942779542188 m; max dxz 0. Tolerance nguyên `RING_SEAM_TOLERANCE`: heightM 0.0309765625, endpointM 0.15000000000000002, cite surface SHA ở bảng trên. Không snap/nới tol/nhận terrain fallback. `seam6k.json`, seams.json và test shifted-y giữ bằng chứng.

R2e nhận 15 port có y thật (R2b 12, R2c 3), missing 0; không có sourced crossing tại 10 km. Ghi height để bàn giao, `claim:none`, không tuyên bố các quadrant tương lai đã nối. R2e là owner duy nhất aggregate/stream/activate rows.

## A7–A8: chi phí và XB1R

costs.json có 104×5 = 520 dòng hữu hạn, gồm surfaces. p95 gọi ring_budget.p95; ratio theo ring_options.json pin `f031eae0458e3c7689cdc98c4b66456bfe608ca5d31a279a42d4bb7ec7a9363a`. p95 FULL/LITE gzip: 583,607 / 570,636 byte; decode 243.214375 ms (gunzip+wire+buffers LITE+FULL), wall 33,720.46096 ms. Các timer giữ trong index/evidence, không vào deterministic payload inventory.

| Profile | Calls | Tris | Geometry byte | Ratio calls / tris / bytes | Far-cell over |
|---|---:|---:|---:|---|---:|
| T3 | 8 | 18483 | 3586947 | 1.600000 / 2.294600 / 1.200302 | 0 |
| T2 | 8 | 18483 | 3586947 | 1.600000 / 2.294600 / 1.200302 | 0 |
| T2M | 7 | 18483 | 3586947 | 1.750000 / 2.328420 / 1.224744 | 0 |
| T1 | 7 | 18483 | 3586947 | 1.750000 / 2.328420 / 1.224744 | 97 |
| T0 | 4 | 18429 | 3572573 | 4.000000 / 2.337816 / 1.246048 | 104 |

Các dòng `RING_B_COST_P95` đầy đủ trong first.log/again.log/resume.log; cost-validation.json kiểm độc lập cả 520 dòng và năm p95. Không dùng các tỷ lệ này làm gate thiết bị. `ring_budget --check` trên detached BASE và candidate đều exit 1 (thực tế BASE khác dự kiến exit 2), stdout cùng SHA `0e2ed7b476cfaf1e83b1e4474869d4579bf238de2b44353935e29ee5cc3ccd4d`, allFit:false. Stale fingerprints/incomplete upstream evidence đã có ở BASE; không sửa protected budget để biến thành fit.

CellMix chạy OWN với full halo: waived 0 nên không có target cần strictAudit; hard G1=G2=W1=W2SS=0. Có 60 non-waived over-cap trong HOST list, giữ đủ key/mix trong sector và cellmix.json; không coi là waiver hay bằng chứng admitted. Không có Variant space exhausted.

## Lệnh nghiệm thu và exit

OUT=/work/evidence, IN=/work/attach/R2aR-in, BASE như trên. GNU `dl() { timeout -k 5 "$@"; }` và pipefail; không cài dependency. Script lệnh được giữ tại OUT/commands/.

| Bước | Lệnh/kiểm tra | Exit / bằng chứng |
|---|---|---|
| A0/A1 | node OUT/commands/a0.mjs; git grep -n -e ring_b -e ring-b BASE -- js server tests tools index.html | 0; requires.json, own.json, census.txt |
| A2 | node --import ./tests/net/register.mjs --test --test-reporter=tap tests/ring_b_nw.test.mjs | đỏ 1, xanh 0; red.tap, green.tap |
| A3 | dl 1500 node --max-old-space-size=4096 tools/data/ring_b_nw.mjs --csv IN/overture/ov_ring.csv --out OUT/scratch/pre --keys '-14,-6' --resume | 0; pre.log, precondition/ |
| A4 first/again | dl [giây còn tới T+150] node --max-old-space-size=2048 tools/data/ring_b_nw.mjs --csv IN/overture/ov_ring.csv --out OUT/scratch/first hoặc again --workers 1 --resume | 0 / 0; first.log, again.log, time-plan.json, progress-first/again.json |
| A4 check | node tools/data/ring_b_nw.mjs --out OUT/scratch/first --check OUT/scratch/again | 0; determinism.log, inventory-first/again.json |
| A4 resume | timeout -k 5 900 node --max-old-space-size=2048 tools/data/ring_b_nw.mjs --csv IN/overture/ov_ring.csv --out OUT/scratch/first --workers 1 --resume | 0; resume-validation.json |
| A5/A6 | validateRingBSector + validateCityxGfx deep trong hai run/check, hash-copy inventory ra payload | 0 errors; validation-first/again.json, validation-published.json, payload-publication.json, seam6k.json |
| A7 | dl 300 node tools/gfx/ring_budget.mjs --check, BASE và candidate | 1 / 1, stdout SHA bằng nhau; budget-comparison.json |
| A8 | cellMix full readHalo; strictAudit chỉ khi waived | hard 0, HOST 60; cellmix.json |
| A9/A11 | node OUT/commands/final-static.mjs; git diff --check | 0 / 0; static-final.json, flagoff-final.diff, flagoff-final-shas.json |
| A9 CLI | timeout -k 5 600 node --max-old-space-size=2048 tools/build_pages.mjs --commit BASE hoặc HEAD --out OUT/scratch/pages-base hoặc pages-head --json | 1 / 1, cùng stderr SHA; selectFiles 2020/2020 bằng nhau, pages-comparison.json |
| A10 explicit | dl 1800 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 [30 tệp trong regression-files.json] | 1; 215 pass / 4 inherited fail / 2 ENV skip, regression.tap |
| A10 BASE | dl 600 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/cityx_data.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs | 1; cùng bốn tên lỗi, regression-comparison.json |
| A10 water | dl 600 node tools/waterbfs.mjs | 0, 5 tới được / 0 blocked/no-water; waterbfs.log, water-debug.png |
| A10 brand | dl 300 node tools/ci_brand_grep.mjs | 0; ci-brand.log |
| A10 select | dl 180 node /work/attach/primer/test_select.mjs --base BASE --json --no-cache | 0; 102/1732 tệp, full=false, selection.json |
| A10 run | env -u CHROME_PATH -u PW_PATH timeout -k 5 2400 node /work/attach/primer/test_select.mjs --base BASE --run --no-cache | 1; 1212 pass / 97 inherited fail / 28 ENV skip, selected.log |

Lượt selector đầu thừa hưởng CHROME_PATH/PW_PATH từ môi trường hộp và tự kéo `tests/v2/fixtures/nxjc/rendered.test.mjs` vào nhóm v2. Fixture này tự khởi Chromium; khi phát hiện đã dừng selector cùng toàn bộ descendants (exit 143), xác minh không còn browser, giữ `selector-browser-stop.json` và `selected-browser-aborted.log`. Không dùng ảnh/renderer/thời gian của lượt này làm bằng chứng. Chạy lại cùng 102 tệp với hai biến browser bỏ khỏi environment để các ENV gate sẵn có áp dụng; không sửa/skip thêm vào test. Post-commit checker cũng dùng environment này để tuân thủ no-browser.

`TEST_SELECT pass=1212 fail=97 files=102 ms=957306 skip=28`. 95 tên lỗi phân biệt trên 26 tệp đều có đối chứng cùng tên trong detached BASE, unmatched=[] (`selected-comparison.json`, exit 0). Các nhóm lỗi gồm pinned/source inventories, contract/port/migration fixtures và thiếu package sharp/PGlite/native transport; không cài gói hay sửa test ngoài scope. Raw BASE TAP giữ trong `baseline-*.tap`. Những skip đã có sẵn trong test environment gates, gồm hai native-browser cases khi gỡ CHROME_PATH/PW_PATH theo nhiệm vụ.

Không có tệp test bắt buộc nào vắng trên HEAD; không chạy toàn suite. Hai ENV skip thuộc ring_prep input opt-in có sẵn; test R2a không skip.

Bốn lỗi explicit tái hiện đúng tên trên detached BASE: `generated tiles match SHA, budgets, public schema and preserve the entire core roadnet` (148707 != 148693), `E10 every pinned Git, host or box input declares its environment contract`, `NX225 real E10 census passes every assertion with an empty missing list`, `NX225 real NX20 census passes by test name` (hai pinned Git inputs chưa khai báo trong census). Không sửa các tệp ngoài scope.

## A9/A11: inert và bàn giao

Protected diff với BASE (`js server lib assets index.html content/v2 content/gfx tools/gfx KNOWLEDGE.md`) exit 0. SHA js/mapdata.js và toàn bộ 133 tệp CITYX có sẵn không đổi (134/134). Không js/server reference ring_b. selectFiles default Pages: 2020 → 2020, added=[], removed=[], refused=[] ngay cả khi thêm ba index mới; pages-selection-final.json giữ danh sách kết quả.

Full `node --max-old-space-size=2048 tools/build_pages.mjs --commit BASE --out OUT/scratch/pages-base --json` exit 1: thiếu asset Git pin và 2,991 lỗi policy/link đã có trên BASE (tổng 2,992). Raw stderr giữ đầy đủ, không fetch hay đổi allowlist. CLI tại HEAD `0f2cb3f` cũng exit 1, cùng 2,992 lỗi và cùng toàn bộ stderr SHA `d064fe30911bde8ae8dc407505c2740e774619cf98fc7640cbcab52f6b828d0e`; stdout đều rỗng. `pages-comparison.json` equal=true. `pages-files.json.gz` giữ hai danh sách selectFiles đúng bằng nhau, 2020/2020; không tuyên bố Pages build đạt.

Changed + untracked chỉ bảy tệp trong WRITE_SET; cả bốn Provides match. Không incidental, không payload nén commit vào content. Detached BASE worktree và scratch đã dọn sau đối chiếu cuối (cleanup.json); giữ payload và mọi bằng chứng bên ngoài scratch. Kết quả chốt ở OUT/self_review.md và bản report byte-identical ngoài repo. Post-commit primer accept_check ghi riêng ở OUT/accept-check.log/json; kiểm tra cơ học không nâng trạng thái NO-GO.

Ràng buộc no-browser là FAIL lịch sử: lượt selector đầu thực sự đã tạo Chromium trước khi được dừng. Dù cleanup và lượt QA thay thế đã hoàn tất, không thể ghi GO theo quy tắc “unresolved required FAIL forbids GO”. Không đổ lỗi này cho RSURF/RSEAM và không dùng dữ liệu render làm chứng cứ.

## R2aR (2026-11-13)

Bài học: đếm 20 ô kề R1 và 19 ô có port riêng, xác minh 142 obligation theo đúng side key và bề mặt có class. Giữ halo toàn vùng, source pin và checkpoint digest, tách timer khỏi inventory để so hai run thật; giữ raw lỗi BASE và raw encoded-brand coincidences thay vì thay upstream hoặc tuyên bố ngân sách đạt. Phải gỡ CHROME_PATH/PW_PATH trước selector trong nhiệm vụ cấm browser, vì test dưới fixtures cũng được chọn. O0 OFF và quyền R2e không thay đổi.

STATUS: NO-GO: initial test_select launched Chromium despite no-browser fence
