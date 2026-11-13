# CIFIX71 — sinh lại provenance AO sau RG1

Tệp CI đã chuyển từ 6/1/0 sang **7/0/0**; regression mới đỏ trên base và xanh ở cả plain/preload. Lượt selector còn 72 lỗi đã đối chứng trên base, không có assertion hỏng mới do CIFIX71.

Base ghim: `2c1d0ef11a86459125499f9d3d0bd9e04ff93685`; nhánh `mac/CIFIX71`, working tree sạch khi bắt đầu. Host macOS arm64, Node `v24.22.2`. Bằng chứng (E): `/Users/macstudio/hp-world-work/jobs-out/CIFIX71`. Đã đọc `CLAUDE.md`, mục kiểm thử/AO1a trong `KNOWLEDGE.md`, đặc tả RG1 và tư liệu qua MAC_ATTACH; không dùng ref noibo cục bộ làm base.

## Nguyên nhân gốc

Lệnh CI nguyên văn trên base cho **6 đạt / 1 hỏng / 0 skip**: `tests/gfx_ao1a_bake.test.mjs:183` hỏng với `Stale AO kitGeometry` tại `js/gfx/kits/ao_geometry.js:126` (`base-ao1a.tap`). Không có tệp được giao nào đã xanh sẵn.

RG1 yêu cầu bỏ mọi dòng số điện thoại trên biển, giữ các dòng chữ/bố cục còn lại. `culprit.diff:250` ghi thay đổi atlas đúng ý định; `culprit.diff:93` cập nhật hash atlas trong `content/gfx/material_residency.json` nhưng không sinh lại AO phụ thuộc vào JSON này. `js/gfx/kits/lod0.js:2` import residency; `aoSourceIdentity()` tại `tools/gfx/bake_kit_ao.mjs:124` băm closure import thật, nên pin nguồn gián tiếp cũng đổi `kitGeometry`.

`identity-before.json` chứng minh residency là **nguồn duy nhất** lệch hash trong cả `kitGeometryFiles` và `consumed`. `culprit-residency-hashes.json` đối chiếu lịch sử: hash trước merge RG1 bằng pin AO cũ; hash tại merge RG1 bằng file trên base ghim hiện tại. Đây là thiếu bước sinh dữ liệu phụ thuộc, không phải lỗi validator hay thay đổi hình học.

ABI `docs/gfx/AO1_ABI.md:76` yêu cầu pin closure/nguồn thực; `:99` yêu cầu từ chối nguồn/config/hình học cũ trước upload. Vì vậy cập nhật dữ liệu sinh, giữ nguyên validator và kỳ vọng test.

## Thay đổi

- `js/gfx/kits/ao_sample_data.js:2`: sinh lại bằng CLI hiện có, workers 1. Chỉ tám trường provenance đổi: `kitGeometry`, `sources.kitGeometry`, hai hash residency trong `sources`, ba `lookupKey`, `payloadSha256`.
- `tests/gfx_cifix71_ao_freshness.test.mjs:10`: regression mới chạy CLI thật với `--check`, workers 1/4. Nó so toàn bộ byte sinh hiện tại, bắt cả dữ liệu AO cũ dù metadata được sửa tay. Tự nạp register ở câu lệnh đầu; chạy được plain và preload. Trên base chưa sửa dữ liệu, cả hai chế độ đỏ **0/1/0**, đúng lỗi `AO output is stale`, không phải lỗi import/export/skip.
- `KNOWLEDGE.md:1`: ghi bẫy pin residency gián tiếp và lệnh kiểm hồi quy.
- `docs/CIFIX71_REPORT.md:1`: báo cáo này; bản ngoài repo tại E cùng nội dung.

| Trường | Trước → sau |
|---|---|
| Hash residency | `010136cabf7d6f2def04154951f675cd7cf1c004478c47c73c08bd8fa037e765` → `bec3b82d118d05a5844482b41ec735535d923edfda0eb11ac3466a78b9bc296a` |
| kitGeometry | `8f4cf07b148a73f5791f7f56f91d1e7f7866a1fcd50f1db671cde50ab68657e8` → `34fb1157bbc24970e45cb78e67751a23ba5b13221f5723b0a2a6bdb824c7d564` |
| payloadSha256 | `31489f594561f9790c6204565f11b479ef683958b9f8b5be276f5e78854fa13a` → `e96ef056ca530928ad97fac6693c2de9e493c299ccaaba9fd042df0708086233` |

`rebake-diff.json` xác nhận đối chiếu sâu: hình học, module keys/signatures, receivers, sampleInputs, config và atlas giữ nguyên. Atlas vẫn **73.984 byte**, SHA-256 `ca42869d436310354e9d3f3988f88ef9d2fe8a808fb68d14836eebfc7b0346b8`; mô-đun JS vẫn **153.920 byte**. Validator hiện có từ chối bản cũ và chấp nhận/freeze bản mới với đầy đủ kỳ vọng nguồn và hình học. Ý định RG1 được giữ, năm test RG1 đạt trước/sau.

## Kiểm thử

Các lệnh chạy từ gốc worktree. Lệnh dài có timeout; riêng mọi lệnh selector dùng `timeout 5400` (90 phút) theo quy tắc slot. Không chạy full suite, không cài đặt/fetch mạng. Kiểm riêng của job là Node-only. Selector đã chạy test font raster E9 bằng browser headless và đạt; đó là kiểm tra chức năng, không phải chứng nhận GPU/perf. Các nhánh GPU tùy chọn của NX125/NX142 không được yêu cầu bởi lệnh test thường.

```sh
timeout 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_ao1a_bake.test.mjs
timeout 300 node --test --test-concurrency=1 tests/gfx_cifix71_ao_freshness.test.mjs
timeout 300 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_cifix71_ao_freshness.test.mjs
timeout 300 node --test --test-concurrency=1 tests/pages/rg1_source_fixes.test.mjs
timeout 300 node tools/gfx/bake_kit_ao.mjs --sample-three --workers 1 --out js/gfx/kits/ao_sample_data.js
timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 2c1d0ef11a86459125499f9d3d0bd9e04ff93685 --json
timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 2c1d0ef11a86459125499f9d3d0bd9e04ff93685 --run
timeout 6000 node /Users/macstudio/hp-world-work/jobs-out/CIFIX71/recheck-base.mjs
timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --files-from /Users/macstudio/hp-world-work/jobs-out/CIFIX71/failed-files.txt --run
timeout 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_ao1a_bake.test.mjs tests/gfx_cifix71_ao_freshness.test.mjs
timeout 60 node --check js/gfx/kits/ao_sample_data.js
timeout 60 node --check tests/gfx_cifix71_ao_freshness.test.mjs
git diff --check 2c1d0ef11a86459125499f9d3d0bd9e04ff93685
```

| Gate (đạt / hỏng / skip) | Trước | Sau |
|---|---:|---:|
| AO1a, lệnh CI nguyên văn | 6 / 1 / 0 | 7 / 0 / 0 |
| Regression mới, plain | 0 / 1 / 0 | 1 / 0 / 0 |
| Regression mới, preload | 0 / 1 / 0 | 1 / 0 / 0 |
| RG1, plain | 5 / 0 / 0 | 5 / 0 / 0 |
| Selector chính, 411 tệp thực chạy | — | 4006 / 72 / 17 |
| AO1a + regression mới, kiểm cuối sau khôi phục candidate | — | 8 / 0 / 0 |

Nhật ký: `base-ao1a.tap`, `after-ao1a.tap`, `base-regression{,-preload}.tap`, `after-regression{,-preload}.tap`, `base-rg1.tap`, `after-rg1.tap`, `final-ao-regression.tap`, `rebake.log`, `selection.json`, `selector.log` trong E. Baker sinh file thoát 0; regression gọi `--check` workers 1/4 đều thoát 0 sau sửa. Syntax và whitespace checks thoát 0.

## Selector và đối chứng lỗi nền

Lượt bắt buộc dùng đúng base ghim, chọn **412/1738 tệp, full=no**. Công cụ loại riêng một tệp bằng `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` do watchdog đọc `/proc` và có nguy cơ để lại fixture detached trên Mac: **base/env**, CI laptop chạy lại trên Linux. Đây là quarantine của primer được cấp, không phải skip thêm vào test. 17 skip trong dòng tổng kết là skip bên trong 411 tệp thực chạy, không gồm tệp quarantine này.

```text
TEST_SELECT pass=4006 fail=72 files=411 ms=3761538 skip=17
```

`recheck-base.mjs` lưu bốn tệp candidate, đặt lại đúng hai tệp tracked từ SHA ghim và tạm bỏ hai tệp mới; xác nhận `git status --porcelain` rỗng trước khi chạy. Sau đó bộ điều khiển gọi selector với `failed-files.txt` chứa đủ 26 tệp đỏ. Selector mở rộng thành 96 tệp, `full=no`, thực chạy 95 tệp sau cùng quarantine. Kết thúc luôn khôi phục bốn tệp nguyên byte; `base-control.json` ghi `candidateRestored:true`. Đây là đối chứng các tệp đỏ và phụ thuộc, không phải chạy lại toàn bộ 411 tệp.

```text
TEST_SELECT pass=1129 fail=77 files=95 ms=1400605 skip=10
```

Cả 26 tệp đỏ của candidate đều đỏ lại trên base. Trong chúng, **69 assertion hỏng** đều có cùng nguyên nhân/giá trị; ba kết quả hỏng còn lại là ca cha của các ca con NX21, cũng tái hiện (nhóm V2 có cùng 50 lỗi). Hai phạm vi selector khác nhau nên không so trực tiếp tổng pass/skip. Năm lỗi thêm của lượt base thuộc hai tệp census được selector chọn thêm: `tests/nx20_hermetic_inputs.test.mjs`, `tests/nx225_hermetic_census.test.mjs`; chúng không có trong lượt chính.

`failure-comparison.json` đối chiếu tên/giá trị từng assertion: 66 nội dung giống nhau sau bỏ stack và số đo thời gian TAP. `reviewed-failure-diagnostics.json` kiểm ba trường hợp chẩn đoán còn lại: I1e chỉ khác PID trong `/proc/self/task/<pid>/children`; NX140 chỉ khác hậu tố thư mục evidence; NX83 chỉ khác PID, thư mục tạm, thời gian, RSS đo được và hash TAP chứa chẩn đoán. `nx83-stable-comparison.json` giữ nguyên inventory, issues, mọi giá trị assertion, kết quả cleanup, exit/signal và các trường chính sách; tất cả bằng nhau. Không chuẩn hóa hay nới ngưỡng trong bất kỳ test nào.

| Phân loại | Tệp/nhóm lỗi đã tái hiện | Dấu hiệu |
|---|---|---|
| base/env | `server/test/i1a_economy.test.js`, `server/test/i1e_internal.test.js` | ENOENT `/work` và `/proc/self/task/.../children`. |
| base/env | `tests/nx86_mackit_negative_fixture.test.mjs`, `tests/v2/nx75_migration_fixture_lifetime.test.mjs`, `tests/v2/i1e_activation.test.mjs` | `prctl`, `/proc`, supervisor yêu cầu Linux/không hỗ trợ darwin. |
| base/env | `server/test/nx140_gateway_seq_fuzz.test.js` | Hai control `false !== true`; ca seeded cùng `child-rss-ceiling`, cùng flags/giới hạn, chỉ khác thư mục evidence. |
| base | `tests/doson_flagoff.test.mjs`, `tests/ring_a_ne.test.mjs`, `tests/ring_a_sw.test.mjs` | Pin hash nguồn lệch đúng cùng actual/expected. |
| base | `tests/e10_hermetic_census.test.mjs`, `tests/lm/m2l2_baodai.test.mjs` | Hai input Git cũ chưa được gate; centroid hiện hữu khác kỳ vọng undefined. |
| base | `tests/net/nx79_road_scope_lifetime.test.mjs`, `tests/pages/nx83_release_fixture_lifetime.test.mjs` | Inventory consumer khác kỳ vọng, cùng danh sách/giá trị. |
| base | `tests/pages/build_pages.test.mjs`, `tests/pages/glb_parts.test.mjs`, `tests/pages/rg4d_ui_text.test.mjs`, `tests/pages/rg4e_ui_text.test.mjs` | Cùng các từ chối release và kỳ vọng source-context cũ. |
| base | `tests/v2/g{3a,3c,4a,4b,4c,4d,4e}_isolation.test.mjs`, `tests/v2/nx21_port_isolation.test.mjs`, `tests/v2/nx07_migration_scope.test.mjs` | Cùng guard graph/proof/migration; NX21 ghi `NX21_UNKNOWN_EDGE` từ import động của LM. |

I1e báo lỗi `/proc` rồi giữ tiến trình mở ở cả hai lượt. Sau khi case đã hỏng, chỉ hai tiến trình fixture của chính lượt đó được SIGTERM theo thứ tự con trước cha. Trước từng tín hiệu đã kiểm PID/start time, chuỗi cha tới shell selector của phiên này và cwd nằm trong worktree CIFIX71; không đổi kết quả hỏng, không tác động job khác. Bằng chứng: `owned-process-tree-before.json`, `owned-base-process-tree-before.json`, `process-cleanup.jsonl`. Cả hai cặp PID đã thoát.

Không có hồi quy mới trong các assertion được selector chọn. Các lỗi nền giữ nguyên để CI Linux kiểm lại; GO dưới đây áp dụng cho phần giao CIFIX71 và các gate mới/được giao đã xanh.

## Test cũ và phạm vi

**Không sửa test cũ**: không đổi assertion, kỳ vọng, ngưỡng hay skip. Chỉ thêm regression mới; không cần ngoại lệ đổi kỳ vọng. `unchanged-contracts.json` kiểm byte test AO1a, test RG1, baker, validator và facade với base. Không refactor, không đổi asset/ASSETS_SHA, catalogue/residency, tools/ai, công cụ gate, nguồn RG1 hoặc nối AO vào game. Không push/deploy/release, không tác tử con.

**Incidental:** không có.

STATUS: GO
