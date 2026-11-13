# CIFIX72 — sửa hồi quy test sau TRSIG

Base duy nhất: `2c1d0ef11a86459125499f9d3d0bd9e04ff93685`.
Nhánh `mac/CIFIX72`; Darwin arm64, Node v24.22.2.
E: `/Users/macstudio/hp-world-work/jobs-out/CIFIX72`.
Đã đọc CLAUDE.md, KNOWLEDGE.md phần traffic/CITYX/TRSIG và kiến thức schools;
đọc orig_spec.md, failures.txt, ids.txt, culprit.diff, culprit_log.txt qua MAC_ATTACH.

## Kết quả

Đã chạy riêng đủ 16 lệnh CI trên base ghim trước sửa. Tổng trước/sau:
**96/41/2/3 → 137/0/2/3** (đạt/hỏng/skip/TODO), 142 ca mỗi lượt.
Sau sửa cả 16 tiến trình đều exit 0; không thêm skip/TODO.

Ba tệp đã xanh trên `2c1d0ef11a86459125499f9d3d0bd9e04ff93685`:
`tests/cityx_traffic_data.test.mjs` (11/0/0/0),
`tests/nx78_cityx_fixture_isolation.test.mjs` (11/0/1/0),
`tests/ring_surface.test.mjs` (14/0/0/0). Giữ nguyên byte ba tệp test này.
Sidecar đang xanh chỉ sinh lại một hash provenance do generator của job đổi;
fixture RSURF chỉ cập nhật pin nguồn incidental, không đổi pin surface.

Regression mới plain Node và preload: base **1/1/0/0**, final **2/0/0/0**
ở cả hai chế độ. Đối chứng dùng detached worktree đúng base ghim, chép cùng
byte test mới vào rồi xóa sau khi chạy; lỗi thật là `29 !== 26`, không phải
lỗi nạp module, timeout hoặc skip. TRSIG intent gate: **9/0/0/0**.
Selector và đối chứng đã hoàn tất. 63 failure khớp base; hai refusal Git trước commit của NX112 đã hết sau kiểm trên HEAD sạch.

## Nguyên nhân và sửa mã

1. TRSIG gắn `OWNER_SIGNALS` vào `OSM_SIGNALS.owner` không enumerable.
   `roadDeps()` trả nguyên mảng này: gọi trực tiếp có 29 nút/148.707 tam giác;
   structured clone của sidecar làm mất `.owner`, giữ 26 nút/148.693 tam giác.
   Input hash JSON cũng không chứa thuộc tính này. `tools/gen_cityx.mjs:253`
   truyền rõ `OWNER_SIGNALS:[]`, giữ chính sách CITYX đóng băng cho cả hai
   đường; runtime vẫn kế thừa ba nút Opera. Không sửa tay manifest/cell hoặc
   tích hợp bằng chứng chưa hash. Căn cứ: docs/TRSIG_REPORT.md, mục “Explicit
   26/29 signal contract”: “the sidecar deliberately retains 26 core signal
   junctions and direct runtime has 29”; tích hợp owner cần data/hash mới.
2. Các proof E3/CD và route fixture ghim topology trước TRSIG nhưng nhận
   evidence live có thêm ba nút. Graph chia cạnh/nhãn ref và compound controls
   thay đổi, làm snapshot ngoài vùng bảy road index đỏ. Capture lịch sử
   `tools/qa/cd12c/base_tables.mjs:44` và fixture CD10 nay khai báo owner rỗng.
   Chạy builder/control hiện tại với đúng evidence của proof, giữ nguyên
   allowlist, primitive pin, ngưỡng, stop và route assertion. Không đổi
   roadnet/traffic/control/plan production hoặc tắt đèn Opera live.
3. Pin display E15/CD12 và source identity schools coi toàn bộ byte trước
   TRSIG là bất biến, trái với các sửa presentation/xóa đèn giả được giao.
   Chỉ cập nhật các kỳ vọng có bằng chứng riêng trong bảng ngoại lệ dưới.
4. Lỗi source-hash CITYX traffic/bridge trong tư liệu đã được các sửa trước
   dispatch xử lý. NE/SW hiện đỏ vì hash tools/source_text_context.mjs đổi
   bởi RG4a sau đó. Sinh lại map hash bằng chính hàm private `toolShas()` của
   producer NE/SW, gọi trong bộ nhớ; không sửa producer hoặc công cụ scan chữ.
   Mỗi sector vẫn đủ 106/106 pin. Cập nhật thêm hash gen_cityx mới của job;
   mọi byte khác trong sector, descriptor, inventory, số đo và cell giữ nguyên.

## Ngoại lệ test sai: chứng minh từng thay đổi

Spec TRSIG qua MAC_ATTACH yêu cầu §2 thêm đúng ba nút Opera và cột inbound;
§3 mirror cột/offset, basis det +1; §4 thêm hoods/fins; §1 xóa w4Traffic và
ba hộp Cầu Đất. Không thể giữ pin 76 cột/ma trận/world source cũ mà vẫn làm
đúng yêu cầu. Bằng chứng này không nhận duyệt hình ảnh/release của chủ dự án.

| Test/fixture đổi | Cũ → mới | Căn cứ và assertion giữ lại |
|---|---|---|
| traffic_cd5.test.mjs:55 | owner ngầm → `OWNER_SIGNALS:[]` | Ca tên approach 326 ghim route 844/1194 trước TRSIG; cố định evidence để vẫn kiểm chính route đó. Giữ route/lane/zero-delta/finite assertions. |
| traffic_cd9_ring.test.mjs:11 | owner ngầm → `OWNER_SIGNALS:[]` | Court 1344 và T 1343 thuộc topology lịch sử. Giữ cả ba ca, hai ref, closed-ring policy, return path và spawn assertions. |
| traffic_cd10_graph_fixture.mjs:9 | owner ngầm → `OWNER_SIGNALS:[]` | CD12 ref42 phải tương ứng baseline E3. Giữ nguyên byte test traffic_cd12c_ref42_stop và kỳ vọng stop hình học; nó xanh lại. |
| tools/qa/cd12c/base_tables.mjs:44 | owner ngầm → `OWNER_SIGNALS:[]` | E3 proof chỉ cho [104,406,407,590,591,592,593], không có Opera. traffic_cd12c_mapdata_scope/NX37/NX79 giữ nguyên byte. NX37 đủ 42 ca/0 skip, có đối chứng âm; pin ngoài 80 m/1.550 m giữ nguyên. |
| traffic_cd12r_c_ref42.test.mjs:44 | `f024d158…de826` → `820dd473…ecc16` (đo x64 Linux+Windows; pin Mac arm64 7b408fb4 sai nền CI) | Count vẫn 75, stop hash vẫn `e00b5a11…1256`. TRSIG đổi normals, thêm tx/tz/side. Đối chứng source roadnet trước TRSIG với deps hiện tại chứng minh đủ 76 line, 75 stripe và mọi trường pole khác giữ nguyên. Hash mới vẫn chứa mọi trường, không nới số thực. |
| e15_bridge_signal_mount.test.mjs:48 | 76 cột/2.888 slot → 83/3.154; `ac098b96…6773` → `0a05f0bf…fc24` | Ba nút yêu cầu thêm bảy cột inbound. Kiểm đúng 81 cột thường + 2 cột gương; hash cả hai batch và mọi matrix/color lamp tại đủ 200 thời điểm authority, 38 slot/cột. Hoods/yaw/mirror còn được kiểm bằng chín ca TRSIG thật, gồm Raycaster. TODO bridge cũ giữ nguyên. |
| schools/sc07_integration.test.mjs:210 | `1a81bb4f…9f9a` → `2216e6f1…4151` | SC07 chỉ yêu cầu source ngoài block không đổi trong SC07. Pin ban đầu đúng ở f90f58c^1; TRSIG §1 xóa đèn giả tạo pin `b9782bdf…027b`, OPSQFIXF/RG4a sau đó sửa quảng trường/finite text tables. Pin mới là toàn bộ world hiện tại sau cùng phép strip cũ. Giữ block list, scan chữ/brand và integration assertions. |
| schools/sc07r_legacy.test.mjs:468 | cùng pin world cũ → mới | Cùng phép strip/nguồn. Giữ thử loại lightbox theo world centre, mọi geometry/text/brand oracle và đủ 13 ca. |

Bằng chứng: E/intent-proof.json, E/world-trsig.diff,
E/world-intent-f90f58c.diff, E/audit.json; docs/SC07_REPORT.md (source identity
trong SC07), docs/OPSQFIXF_REPORT.md và docs/RG4a_REPORT.md (sửa sau TRSIG).
Đối chứng source roadnet lịch sử dùng deps hiện tại không phải chạy Linux
lịch sử: pin intermediate trên Mac là `60a63337…b8f6`; không gọi nó là pin
gốc `f024…` hoặc tuyên bố native x64. Không sửa/xóa/skip/nới assertion khác.
Baseline E3, outside_buffer_pin, outer_mesh và geometry giữ nguyên byte.

## Provenance và incidental

- `content/cityx/traffic.json.gz`: sinh bằng generator hiện có ra E, validate
  rồi so recursive JSON với base. Khác đúng `/provenance/sources/21/sha256`
  của tools/gen_cityx.mjs; graph/plan/junction/cell/audit payload giống hệt.
  Raw JSON cũng bằng byte sau đúng một thay thế hash; gzip portable OS=255.
  Bằng chứng: E/metadata-repair-proof.json.
- `content/cityx/ring_a/{ne,sw}/sector.json`: chỉ hai hash/sector.
  gen_cityx `f8f46a09…09c6` → `a14513e4…f525`; source_text_context
  `d10c0849…b5f3` → `0470be27…c713`. Map đủ 106 pin, ngoài pin không đổi.
- Incidental: `tests/fixtures/ring_surface/expected.json:2` đổi đúng một pin
  genCityxSha256 vì sửa generator; dimensions/surface pin không đổi.
  Test RSURF giữ nguyên byte và vẫn 14/0/0/0. Đây là đồng bộ nguồn cần thiết,
  không thay allowance hoặc logic assertion.
- `KNOWLEDGE.md:14166`: thêm mục CIFIX72, giữ nguyên mọi byte trước đó.
- `tests/cifix72_road_evidence.test.mjs:1`: self-register trước, import repo
  động; kiểm direct/clone/live, manifest triangles/input hash, owner không
  enumerable và identity mảng. Không dùng browser.

## Lệnh và kết quả trước/sau

P/F/S/T = đạt/hỏng/skip/TODO. Mỗi tệp chạy riêng từ gốc repo với đúng argv
ids.txt. 14 tệp đầu dùng
`node --import ./tests/net/register.mjs --test --test-concurrency=1 <file>`;
hai tệp schools dùng `node --test --test-concurrency=1 <file>`.
Mỗi tiến trình có deadline 300 s, controller timeout 3.600 s.
E/run_listed.mjs, before-/after-listed.json ghi command/exit/thời gian/log.

| Tệp | Base P/F/S/T | Final P/F/S/T |
|---|---|---|
| tests/cityx_data.test.mjs | 3/1/0/0 | 4/0/0/0 |
| tests/cityx_traffic_data.test.mjs | 11/0/0/0 | 11/0/0/0 |
| tests/net/e15_bridge_signal_mount.test.mjs | 0/1/0/1 | 1/0/0/1 |
| tests/net/nx37_road_scope.test.mjs | 14/28/0/0 | 42/0/0/0 |
| tests/net/nx79_road_scope_lifetime.test.mjs | 0/1/0/0 | 1/0/0/0 |
| tests/net/traffic_cd12c_mapdata_scope.test.mjs | 1/2/0/0 | 3/0/0/0 |
| tests/net/traffic_cd12c_ref42_stop.test.mjs | 0/1/0/2 | 1/0/0/2 |
| tests/net/traffic_cd12r_c_ref42.test.mjs | 1/1/1/0 | 2/0/1/0 |
| tests/net/traffic_cd5.test.mjs | 5/1/0/0 | 6/0/0/0 |
| tests/net/traffic_cd9_ring.test.mjs | 2/1/0/0 | 3/0/0/0 |
| tests/nx78_cityx_fixture_isolation.test.mjs | 11/0/1/0 | 11/0/1/0 |
| tests/ring_a_ne.test.mjs | 7/1/0/0 | 8/0/0/0 |
| tests/ring_a_sw.test.mjs | 8/1/0/0 | 9/0/0/0 |
| tests/ring_surface.test.mjs | 14/0/0/0 | 14/0/0/0 |
| tests/schools/sc07_integration.test.mjs | 7/1/0/0 | 8/0/0/0 |
| tests/schools/sc07r_legacy.test.mjs | 12/1/0/0 | 13/0/0/0 |

Skip cũ: CD12Rc thiếu R candidate; NX78 thiếu prlimit trên Mac. TODO cũ:
bridge E15 không có mount an toàn; hai stop 140,21 m đã bị revert từ trước.
Không bật/tắt hoặc sửa điều kiện skip/TODO nào.

Lệnh bổ sung đều timeout 180 s:

- `node --test tests/cifix72_road_evidence.test.mjs` và cùng lệnh thêm
  `--import ./tests/net/register.mjs`: final 2/0/0/0, base 1/1/0/0.
- `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/trsig_signals.test.mjs`:
  9/0/0/0, gồm geometry/visibility và Opera live.
- `node --import ./tests/net/register.mjs tools/gen_cityx_traffic.mjs --out "$E/traffic-generated.json.gz"`:
  validate thành công, ngoài provenance không đổi.
- `node --import ./tests/net/register.mjs "$E/verify_intent.mjs"`:
  line/stripe/stop và pole-field proof đạt.
- `git diff --check`: sạch.

## Selector

`timeout 6000s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 2c1d0ef11a86459125499f9d3d0bd9e04ff93685 --json --no-cache`
chọn FULL vì fixture RSURF được 55 test dùng (>40); selectedBeforeFull=180/1738.
**SELECTOR_FULL_SKIPPED** theo chỉ thị cấm full suite. Không chạy 1.738 tệp.

E/select_scope.mjs dùng chính exports buildGraph/reach/modesOf/stem của
selector cho từng tệp đổi; kiểm union đúng 180 selection trước FULL. Cộng
16 regression và năm gate traffic liên quan được 181 tệp (chỉ trsig_signals
là bổ sung). Giữ đúng applyDarwinQuarantine với tập tệp thực sự đổi, bỏ
watchdog fix2fu khỏi manifest explicit: còn 180 tệp. Selector vẫn chọn
202/1738 qua dependency, full=false, rồi cách ly một watchdog: thực thi
201 tệp. E/selection.json, E/selector-scope.json, E/scoped-selection.json,
E/quarantine-audit.json và E/scope-quarantine.log giữ bằng chứng.

Lệnh thực thi, TMPDIR riêng trong E, timeout 6.000 s (>=90 phút, gồm suất
chờ Mac tối đa 20 phút):

```sh
TMPDIR="$E/tmp" timeout 6000s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 2c1d0ef11a86459125499f9d3d0bd9e04ff93685 --files-from "$E/selected-files.txt" --run --no-cache --test-timeout 300000
```

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là chính sách Mac
có sẵn, base/env; CI Linux chạy lại. Không sửa test để thêm skip.

Lượt đầu E/selector-partial.log bị dừng có chủ đích (exit 143): manifest
explicit khiến watchdog bị coi là “changed”, bỏ qua quarantine của công cụ.
Không dùng lượt này làm kết quả hoàn tất. Nó đã chạy ba ca FIX2FU đạt;
lượt cuối vẫn giữ chính sách cách ly của host. Trước mọi signal đã xác minh
từng PID thuộc cây timeout của phiên, có ancestor Codex/shell của job và
cwd trong worktree/E; E/selector-owned-stop.json ghi đủ năm PID/ancestry/cwd.
Cả năm đã thoát, không signal theo tên/port hoặc vào cây job khác.

Đã replay cả 17 tệp đỏ trên candidate và detached base sạch. 16 tệp có
đúng 63 failure giống base về summary và error signature
(code/message/actual/expected/operator/cause). Chuẩn hóa root và TAP
duration_ms; riêng log lease TSPORT chuẩn hóa timestamp/PID/wait_ms/held_ms,
giữ nguyên job=CIFIX72, slot và regex đòi job=-. E/regression-comparison.json
và E/replays/ giữ dữ liệu thô cùng đối chiếu; không gọi lệch PID/thời gian
log là thay đổi kết quả assertion.

LTSTADaFU giữ pin payload cũ `476a195a…7b5`; cả base/candidate có đúng
`eb9a01e1…0a5c`, 3 đạt/1 hỏng. Không đổi test này hoặc payload để chữa lỗi
có sẵn ngoài job. NX86 có 4 failure giống base vì Darwin không có prctl;
I1e vì /proc. Fixture I1e đã báo lỗi trước khi thu hồi tiến trình bị giữ lại:
mọi PID đều được xác minh live ancestry và cwd trong worktree/E trước signal,
không đổi failure thành pass. E/i1e-owned-fixture-cleanup.json và
E/replays/*/tests_v2_i1e_activation.test.mjs.tap.cleanup.json ghi bằng chứng;
mọi PID đã ghi nhận được thu hồi.

Lượt cuối exit 1, chạy đủ năm nhóm (root/net thường + serial, v2, Pages,
other, server). Footer nguyên văn:

`TEST_SELECT pass=1973 fail=65 files=201 ms=1929552 skip=32`

17 tệp được báo TEST_SELECT_FAILED; một tệp server có hai ca hỏng.
Không tệp test mới/đổi của job có failure được selector tính. Gate browser
được chọn đã chạy headless: E9 real-font atlas đạt (112 raster rows), NXJc
origin Start và NXJcc saving focus đều đạt. Không bỏ chúng vì gate riêng
của job chỉ dùng Node; không nhận đây là nghiệm thu GPU/hiệu năng.

Hai ca `server/test/nx112_u18_cohort.test.js` là ngoại lệ trước commit,
không phải base/env: independentlyHashSources yêu cầu worktree content phải
trùng HEAD. Ba tệp metadata đang sửa tạo diff dài 102 byte; base sạch 6/0/0/0,
candidate chưa commit 4/2/0/0. Giữ nguyên test và commit cây mã đã kiểm, rồi
chạy lại trên HEAD sạch: 6/0/0/0. Không làm yếu điều kiện Git blobs.

## Đối chứng cuối và kiểm sau commit

Các hàng dưới đều giống base về P/F/S/T và error signature. Lỗi Linux-only
(/proc, prctl) và ngữ cảnh job Mac được ghi base/env; các pin/census cũ
là lỗi kế thừa. Không đổi test/asset để che các lỗi ngoài phạm vi này.

| Tệp | Candidate và base P/F/S/T | Kết quả |
|---|---|---|
| tests/e10_hermetic_census.test.mjs | 2/1/0/0 | giống base |
| tests/gfx_ao1a_bake.test.mjs | 6/1/0/0 | giống base |
| tests/ltstadafu_artifacts.test.mjs | 3/1/0/0 | giống base |
| tests/nx20_hermetic_inputs.test.mjs | 23/3/0/0 | giống base |
| tests/nx225_hermetic_census.test.mjs | 3/2/0/0 | giống base |
| tests/nx86_mackit_negative_fixture.test.mjs | 2/4/0/0 | giống base |
| tests/pages/build_pages.test.mjs | 32/2/0/0 | giống base |
| tests/pages/rg4e_ui_text.test.mjs | 11/1/0/0 | giống base |
| tests/tools/tsport_test_select.test.mjs | 14/2/0/0 | giống base |
| tests/v2/g3a_isolation.test.mjs | 1/1/0/0 | giống base |
| tests/v2/g3c_isolation.test.mjs | 1/1/0/0 | giống base |
| tests/v2/g4d_isolation.test.mjs | 5/1/0/0 | giống base |
| tests/v2/i1e_activation.test.mjs | 10/1/0/0 | giống base |
| tests/v2/nx07_migration_scope.test.mjs | 1/2/0/0 | giống base |
| tests/v2/nx21_port_isolation.test.mjs | 11/36/0/0 | giống base |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 2/4/0/0 | giống base |

NX112 sau commit mã `d30a15cc3bf0b53226ffce7a39a36bb9ad2e88c6`: **6/0/0/0**, exit 0;
hai lỗi trước commit đã hết. Lệnh từ thư mục server, timeout 600 s:

```sh
TMPDIR="$E/postcommit/tmp" timeout 600s node --test --test-concurrency=1 --test-timeout=300000 --test-reporter=tap --test-reporter-destination=stdout --test-reporter="$E/events_reporter.mjs" --test-reporter-destination="$E/postcommit/nx112.json" test/nx112_u18_cohort.test.js
```

E/nx112-postcommit.tap và E/postcommit/nx112.json giữ kết quả. Sau kiểm
chỉ hoàn thiện báo cáo; không đổi cây content/server/src/js/shared đã đo.
E/postcommit/source-trees.json và E/final-verification.json ghi OID để
đối chiếu khi amend báo cáo. Không chạy lại selector chỉ vì đổi văn bản:
16 test đích, regression mới và source tree đã được kiểm; hai refusal
NX112 được giải quyết bằng HEAD sạch, không sửa assertion.

Kết luận cho CIFIX72: 41 lỗi đích đã hết, không có lỗi mới còn mở;
63 failure còn lại của selector khớp base. Không nhận toàn noibo xanh.
Self-review: E/self-review.json kiểm đúng 16 tệp, 22 nguồn/test/baseline
bất biến, KNOWLEDGE append-only và diff không có lỗi whitespace.

Không đổi asset/ASSETS_SHA, js/world.js, js/roadnet.js, signal/traffic/plan
runtime, công cụ text guard, tools/ai hoặc dependency. Không install,
network fetch, push, deploy, release, restart hoặc tác tử con. Không nhận
nghiệm thu GPU/duyệt hình ảnh. Chỉ commit trên nhánh job.

STATUS: GO
