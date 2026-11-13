# G0R receiving schema report

Ngày 2026-11-13, Mac arm64; nhánh riêng `mac/G0R`.
BASE trước sửa = base ghim `079a7d6b7b106f66647e370bc1d227f7f7a529a4`.
Commit mã: b85a0b45ff26d809e07e990ac0b5f02b2f88daaf. Commit báo cáo cuối được lưu riêng tại
`/Users/macstudio/hp-world-work/jobs-out/G0R/commit.txt` để tránh tự tham chiếu SHA.
E = `/Users/macstudio/hp-world-work/jobs-out/G0R`.

## Kết quả và hợp đồng

Thêm module thuần nhận `hp.v2.ring-lots/1`, kiểm tra toàn bộ batch và trả kết
quả đóng băng sâu. Hai phép chiếu xuất đúng hàng `{id,kind,zone}` của shops và
`hp.v2.ring-lots-geo/1`; merge từ chối trùng ID/source giữa batch và xung đột
chủ sở hữu theo sector. Counts trả số front/stall theo queueZone, không áp trần.
Module chỉ import econ/ids; không I/O, literal tiếng Việt hoặc importer runtime.

R1 nhận A và B-border có trong ownedKeys được cấp; B-border giữ sourceRing B.
R2 chỉ nhận zone B. Context sector/POI xác minh nguồn, ring và ô 450 m; pos dùng
ô nửa mở, door không xa hơn nửa đường chéo ô. Nhãn chợ dùng tên nguồn thật và
brand checker tiêm từ ngoài. Không ghi hàng runtime, không quyết hạn ngạch.

Schema, ví dụ, quy tắc thứ tự lỗi và đủ 39 mã ổn định ở
[G0R_RING_INTAKE.md](v2/G0R_RING_INTAKE.md). Các mã gồm:
`array_required`, `brand_check`, `brand_label`, `door_distance`,
`duplicate_existing`, `duplicate_id`, `duplicate_source`, `extra_key`,
`finite_number`, `frontage`, `generator_path`, `id_zone`, `invalid_context`,
`kind`, `label`, `lot_id`, `market_id`, `market_label`, `market_source`,
`missing_key`, `object_required`, `owner`, `owner_conflict`, `owner_zone`,
`position_tile`, `queue_zone`, `schema`, `sector_key`, `sector_ring`,
`source_id`, `source_ids`, `source_ring`, `source_ring_mismatch`,
`source_schema`, `source_sector`, `unknown_sector`, `unknown_source`,
`zone`, `zone_ring`. `E/code_audit.json` xác nhận không thiếu mã trong tài liệu.

## Fixture và failing-first

12 batch JSON thủ công, tổng 16 hàng: 3 R1, 2 R2 và 11 hàng trong đúng 10 batch
lỗi. Quy tắc và ID thật ở
[README fixture](../tests/v2/fixtures/g0r/README.md): sao chép x/z, sector/ring,
frontage; door = pos với yaw 0; provenance lấy buildingId hoặc src.osm/buildings.
Chỉ ca âm outside_tile chủ đích đặt một tọa độ vào biên trên bị loại của ô.
Không có vị trí được chấp nhận nằm ngoài ô nguồn. Fixture không phải cấp lô.

POI SHA-256 chuẩn hóa LF:
`81ebfa7971152cf8c29ef8057cac24aa0195bf3ff6d3dc0959845bfea35b19e3`.
placementSha256 = null; generator trỏ đến công thức thủ công trong README.

Test được viết trước module. Trên BASE: exit 1, 0 đạt / 23 hỏng / 0 skip;
ca đầu đúng `G0R ring batch not accepted: undefined`; cả 10 ca âm đều đỏ bằng
assertion. Bản cuối plain và preload đều 23 đạt / 0 hỏng / 0 skip.
Không SyntaxError, timeout hoặc skip trong test mới.
`base_red_replay.tap` chạy lại nguyên bản test/fixture cuối trên production
source BASE sạch: cũng 0/23/0, exit 1. SHA-256 test ở hai cây đều
`06ce7402461265a6d168eac49de3522413e541d150019cb0ae5511a93853c49e`;
metadata/copy-cleanup nằm ở `base_red_replay.json`. Giữ nguyên bằng chứng đỏ
ban đầu trong `base_red.tap`.

## A0–A5 và bằng chứng

| Gate | Lệnh/phạm vi | Exit và bằng chứng E |
| --- | --- | --- |
| A0 | Đọc CLAUDE/KNOWLEDGE và Wave 2; RegExp m trên git show BASE | 0; requires.json, toàn bộ 10 điều kiện đạt |
| A1 | git grep ring_lots / hp.v2.ring-lots trên BASE trong js/server/tests/tools/content | 1 đúng kỳ vọng, không hit; census.txt |
| A2 đỏ | dl 300 node --test --test-concurrency=1 tests/v2/g0r_ring_lots.test.mjs | 1; base_red.tap, base_red.exit |
| A2 cuối | Cùng test plain và --import ./tests/net/register.mjs, reporter TAP | 0 / 0; final.tap, final_preload.tap và các .exit |
| A3 | git diff --name-status BASE; hash mapdata/shops; importer census | 0; flagoff.txt, chỉ 17 A trong WRITE_SET, không importer js/server |
| A4 v2 | contracts, ids, g0c_shop_lots, sevd_shop_demand, g8_client, content_tables | 0; regression_v2.tap: 47/0/0 |
| A4 census | e10_hermetic_census, nx225_hermetic_census, asset1_brand_grep với preload | 0; regression_census.tap: 16/0/0 |
| A4 text | dl 300 node tools/check_i18n_js.mjs --ci; dl 300 node tools/ci_brand_grep.mjs | 0 / 0; i18n.log, brand.log và .exit; không phát hiện trong module mới |
| A4 selector | Bản MAC_ATTACH, base ghim, --json --no-cache; nhánh chạy giới hạn bên dưới | 0 khi chọn; run gốc 124, các continuation 0/1 do base/env; đủ 394/394 file, full=false; regression_exits.json, selector_coverage.json |
| A5 | Changed + untracked trong WRITE_SET; diff --check; Provides | 0; flagoff.txt, write_set.json, diff_stat.txt, toàn bộ Provides đạt |

Hash flag-off SHA-256:

- js/mapdata.js: `d46ee4661d6eda89176df0f5f1d8015a1a04d9375938c6fe9b23c0d9d61d9fe0`.
- content/v2/shops.json: `c296bf01ec43ca6c7bd176e88e9c6555775ab8c88d5663b74d0e9642f307c9f6`.

Hai hash bằng BASE. Mọi file có trước được giữ nguyên; không móc runtime nên
đường yêu cầu flag-off không đổi. Toàn bộ Provides khớp biểu thức được giao.

## Selector và đối chiếu base

`SELECTOR_FULL_SKIPPED`: selector gốc yêu cầu FULL vì README fixture được 42 test
đọc (>40). Theo MAC SELECTOR FULL, không chạy full suite. `selection.json`
giữ quyết định gốc; `per_file_selection.json` dùng chính reach/modesOf/stemHits
của selector để lấy hợp tuyển 370 test theo từng file, bằng selectedBeforeFull.
Chạy CLI --run với --files-from hợp tuyển đó chọn closure 394/1657, full=false,
concurrency=1, mỗi test timeout 120000 ms, watchdog ngoài 1800 s.
`bounded_selection.json`, `bounded_selection.log`, `selector_policy.txt` ghi rõ
phạm vi. Không sửa selector. Hai đường dẫn selector gốc/attachment cùng SHA-256
`db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`.

Lượt 1800 s đạt giới hạn khi đang chạy server, exit 124. Bốn nhóm trước đã
hoàn tất: 156 file riêng biệt, 1844 đạt / 23 hỏng kế thừa / 14 skip cũ;
`selector_completed_groups.json` giữ footer thật của từng nhóm. Bỏ kết quả
server dở dang, chạy lại đủ đúng 238 file server được chọn bằng chính
`runTests`/`loadSerial` của selector: một đợt 40 file, mười đợt 20 file (đợt
cuối 18), concurrency 1, watchdog 600 s/đợt. Không thêm file ngoài selection.
Các `server_chunk_*.json/.log/.exit` và `server_rest.log` giữ danh sách, mã
thoát và các dòng TEST_SELECT thật. `selector_coverage.json` kiểm đủ hợp tuyển
394 file, không bỏ sót hoặc chạy full suite.

Lượt đầu của đợt server số 5 cũng đạt giới hạn 600 s; giữ riêng
`server_chunk_5.initial.*`, chạy lại trọn 20 file với watchdog 1200 s sau khi
các đợt khác kết thúc. Có một lỗi quy trình staging đã sửa: module mới từng
được stage khi HEAD chưa có blob đó, khiến sourceDigest cũ (ls-files rồi
git show HEAD) của capture NX111/NX112 lỗi. Đưa riêng module về untracked trong
lúc kiểm trước commit, không sửa source hoặc test cũ; SHA-256 trước/sau đều
`a6f2b411060eb98fcab77e66c81225c77deb02b4c32d303d527b6c5fabc2dde0`.
`staging_resolution.json` và `server_chunk_5.retry.json` giữ bằng chứng. Module
được stage lại ngay trước commit; sau commit blob HEAD tồn tại đúng byte.
Lượt chạy lại hoàn tất: 223 đạt / 3 hỏng NX140 giống BASE / 0 skip, exit 1.
Các ca NX111/NX112 đã đạt. Không còn lỗi blob HEAD của file mới.

Tổng hợp chỉ các lượt hoàn tất; không cộng phần server bị ngắt hoặc đợt 5 ban đầu:

```text
TEST_SELECT pass=3811 fail=28 files=394 ms=4153118 skip=19
```

Các dòng TEST_SELECT gốc của từng continuation:

```text
TEST_SELECT pass=187 fail=0 files=40 ms=384845
TEST_SELECT pass=123 fail=0 files=20 ms=98045
TEST_SELECT pass=82 fail=1 files=20 ms=97615
TEST_SELECT pass=129 fail=1 files=20 ms=126037 skip=1
TEST_SELECT pass=218 fail=0 files=20 ms=142160
TEST_SELECT pass=223 fail=3 files=20 ms=950437
TEST_SELECT pass=295 fail=0 files=20 ms=208713 skip=1
TEST_SELECT pass=333 fail=0 files=20 ms=132812
TEST_SELECT pass=121 fail=0 files=20 ms=87164 skip=3
TEST_SELECT pass=166 fail=0 files=20 ms=105740
TEST_SELECT pass=90 fail=0 files=18 ms=91439
```

28 lỗi là các ca kế thừa trong 13 file, gồm một parent failure của NX20; 27 tên
ca trong footer đều khớp BASE. 19 skip thuộc test cũ. Không có lỗi hoặc skip
trong 23 ca mới; không coi toàn bộ regression là xanh.

| File được chọn | Kết quả đối chiếu BASE / lý do | Evidence E |
| --- | --- | --- |
| `tests/fix2fu_watchdog.test.mjs` | base/env: ENOENT /proc; retained timers/children; base timeout 124; owned cleanup evidence recorded | `base_fix2fu_watchdog.tap` |
| `tests/nx20_hermetic_inputs.test.mjs` | base/env: g5b exact floating-point snapshot drift on Apple Silicon, same values on base | `base_nx20_hermetic_inputs.tap` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | base/env: prctl symbol absent on Darwin | `base_nx86_mackit_negative_fixture.tap` |
| `tests/v2/i1e_activation.test.mjs` | base/env: ENOENT /proc; detached child cleanup recorded in both arms | `base_i1e_activation.tap` |
| `tests/v2/nx07_migration_scope.test.mjs` | base/env: NX75 supervisor unsupported platform darwin | `base_nx07_migration_scope.tap` |
| `tests/v2/nx81_authority_fixture_lifetime.test.mjs` | base/env: worker allocation barrier absent, same assertion on base | `base_nx81_authority_fixture_lifetime.tap` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | base/env: 4 identical failures: migration startup barrier, Linux /proc/prctl supervisor | `base_nx75_migration_fixture_lifetime.tap` |
| `tests/pages/build_pages.test.mjs` | base/env: 2 identical failures: existing source-context refusals on pinned HEAD; deploy check uses dry-run stub only | `base_pages_head.tap` |
| `tests/pages/glb_parts.test.mjs` | base/env: 1 identical failure: same pinned-HEAD source-context refusal array | `base_pages_head.tap` |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | base/env: 3 identical failures: append-barrier/input lifetime and interrupted child assertion | `base_nx83_release_fixture_lifetime.tap` |
| `server/test/i1a_economy.test.js` | base/env: ENOENT mkdtemp /work/i1a-restart-XXXXXX | `base_server_i1a_i1e.tap` |
| `server/test/i1e_internal.test.js` | base/env: ENOENT /proc/self/task/<pid>/children | `base_server_i1a_i1e.tap` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | base/env: 3 identical failures: minimizedReplay.verified false for throw/reject controls; clean fuzz child-rss-ceiling at resource-baseline on arm64 | `base_nx140_gateway_seq_fuzz.tap` |

`base_env.json` giữ source identity của đủ 13 file; `baseline_name_match.json`
xác nhận không còn tên lỗi chưa được đối chiếu. Theo MAC TEST RULE, các lỗi này
không làm NO-GO cho deliverable G0R. Source-context refusals ở Pages cũng đã có
trên BASE; không sửa công cụ hoặc assertion để bỏ qua chúng.

Các lỗi cũ được chạy lại trên detached worktree đúng BASE, dùng dependency có
sẵn; log `base_*.tap` giữ kết quả. Fixture /proc bị treo được dọn chỉ sau khi
kiểm PID còn thuộc cây shell của phiên và cwd thuộc worktree/E, ghi trước tín
hiệu tại `owned_fixture_*.json` và `owned_cleanup_*.json`. Không signal theo tên
lệnh/cổng hoặc đụng tiến trình ngoài cây sở hữu.

Đường browser tùy chọn trong hai file lm được chọn giữ headless=true
(`selected_browser_policy.json`); không bật host capture tùy chọn và không dùng
kết quả Node để tuyên bố GPU. Test mới hoàn toàn Node, không mở browser/server.
Detached BASE worktree đã được gỡ sau đối chiếu; base_removal.exit = 0,
base_removal_precheck.json xác nhận sạch và chỉ gỡ dependency symlink do job tạo.

## Hunk chưa áp dụng và câu hỏi chủ sở hữu

Danh sách UNAPPLIED file:line nằm trong
[G0R_RING_INTAKE.md](v2/G0R_RING_INTAKE.md#unapplied-post-freeze-hunk-list):
shops.json:198/row owner :26 (R1/R2 qua toShopLots), own.js:17, shop_sim.js:139,
shop_catalog.js:29-30 (core_counts vẫn core-only), contracts.test.mjs:33,
shop_lots_check.mjs:14-24, g0c_shop_lots.test.mjs:15 và lượt B1 queue sim sau
khi có supply/policy thật. Pin lots [] lịch sử đã được assertShopLots thay trên
base này, không dựng lại pin đó trong test mới.

Còn mở cho R1e/R2e/B1/XD7: độ hạt và ánh xạ front/stall của ring queue; hạn ngạch
front/stall; nguồn ownedKeys B-border và placement approval/hash cuối. Không
suy số chủ sở hữu từ frontCap/stallsEstimate và không tuyên bố được duyệt.
BUILD_PLAN ở đường design/gameplay-v2 được dẫn trong đề không có trong checkout;
Wave 2 attachment và toàn bộ hợp đồng source bắt buộc đã đọc/kiểm lại.

## Incidental

Không có chỉnh sửa incidental. Không cần đổi census/snapshot bên ngoài WRITE_SET.
Không sửa KNOWLEDGE.md; bài học được ghi tại đây theo phạm vi chỉ thêm file.

## G0R (2026-11-13)

Đóng băng schema hàng shops ba khóa không cản hợp đồng nhận geometry/provenance
riêng: chỉ chiếu sau kiểm tra, giữ input không đổi và giữ toàn bộ móc runtime
chưa áp dụng. B-border phải giữ sourceRing; estimates không trở thành quota.
Fixture mới có thể khiến selector FULL vì census đọc rộng: giữ nguyên quyết
định làm bằng chứng, chạy hợp tuyển theo file đúng chính sách host, đối chiếu
lỗi nền tảng trên BASE thay vì sửa assertion hoặc nới điều kiện.

STATUS: GO
