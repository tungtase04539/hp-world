# R2c — vành B phía Tây Nam, 2026-11-13

Base ghim `fcfceecdf2ff6e93d58dfa6e1137716461986da7`; nhánh `mac/R2c`;
native Darwin arm64, Node v24.22.2. OUT:
`/Users/macstudio/hp-world-work/jobs-out/R2c`.

TASK 1 dừng tại capability gate: shared builder không sinh full-square
ground/road/water/deck. R1c thiếu height/tolerance của seam. Chưa sinh hoặc
commit dữ liệu content; chưa có production driver. Chỉ bàn giao test tái hiện
và tài liệu, theo điều khoản thiếu upstream phải NO-GO, không fork generator.

## Nguồn và ownership

Đã đọc CLAUDE.md, KNOWLEDGE.md (CITYX, R0a/R0b, XB1R, §8e),
docs/ring/R0_DATA.md, R1_SW.md và docs/R1c_REPORT.md.
Không đọc/ghi queue, deps hoặc log markers. Recheck source bằng git show BASE:
16/16 đạt, gồm 14 positive source REQUIRES, sector B chưa tồn tại và CSV SHA.

| Nguồn | SHA-256 |
| --- | --- |
| CSV | `32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11` |
| R0 sectors | `51797e4bac2b9b70ade5734266132fa9123eed85346a05c0507891e7174ed768` |
| OWN, numeric (z,x), LF cuối | `33d68c42829fe8114bf9497afec0e357c0e53b0dc460d5336d010f1fbe160c9b` |

OWN đúng 183 key: 166 in +17 partial, disjoint cả bốn R1 quadrant.
OWN +13 sourceRing-B của R1c =196/196 SW in/partial B; 20 OWN cells kề R1c.
`requires.json`, `own.json`, `census.txt`, `protected-shas.json` lưu bằng chứng.

## Fixture upstream và seam

Lời gọi đầu tiên đúng TASK 1:
`buildRingASector({ownedKeys:['-14,10'],ring:'B',out})` bị từ chối:
`input, out and scratch required`. Fallback thực gọi
`resolveRingRegion({ring:'B'})` + owned-key extension + `measureCell`,
tức đường shared `buildCityxGfx` mà R1c đang dùng.

Fixture repo-only đưa source polyline thật của R0 bridge 425523898 vào
cell `-14,10`, với rows buildings rỗng để cô lập surface requirement.
Builder trả tile đúng key, deep schema 0 errors, nhưng `meshes=[]` và năm
profile đều 0 calls/tris/geometryBytes. Đây không phải full-square payload.
R1c docs/ring/R1_SW.md:147 cũng ghi chỉ buildings, ground/road/water/bridge
để owner khác quyết định; bridges rendered:false. Có 37 R0 bridge entries
giao OWN. Owner: XB8c1 (surface/deck path), R1c (sector adapter).

R1c có 116 cell ports hướng OWN, tất cả 116 không có height; seams.json không
có tolerance fields, SW docs/report không ghi numeric endpoint/height
tolerances. `seam.json` liệt kê mọi port ID/source way, from/to key và point;
không tự đặt tolerance hay dựng height. Owner: R1c. Không phát reverse
obligations hoặc claim seam pass; port R2a/R2d và mép 10 km chưa phát cho R2e.

## Test đỏ và kiểm chứng

Test được viết trước mọi production implementation. Detached BASE tạo trong
OUT/base. `red.tap`: exit 1, đúng
`R2c missing 183 of 183 owned keys`; 1 pass, 1 fail, 0 skip.
Sau khi thêm fixture, BASE và final plain/preload cùng 1 pass, 3 fail, 0 skip:
coverage thiếu 183; shared cell thiếu ground; 116 R1c ports thiếu height.
Không có SyntaxError, MODULE_NOT_FOUND, skip hoặc giả lập pass.
Đây là required deliverable FAIL, không phân loại base/env để nhận GO.

## Hồi quy, selector và fence

Bộ hồi quy A9 trên final và detached BASE đều: 181 tests, 173 pass,
6 fail, 2 skip; exit 1. `regression-compare.json` kiểm cùng tên, code và
error text cho đủ 6 failures, kết quả exactFailuresEqual:true.
Ba required R2c FAIL giữ nguyên. Ba occurrence cũ phân loại base/env:
hai lần `real deck-aware core, Float32 round trip and ordered extension retain upstream semantics`
sai Float64 26.710436557693374 so 26.71043655769337; một
`NX78 shipped consumer survives descriptor contention, partial initialization and cleanup faults before clean validation`
thiếu /usr/bin/prlimit (ENOENT). Không sửa test hoặc source các owner này.
Hai skip là của hồi quy cũ; test R2c 0 skip.

Selector MAC_ATTACH --json exit 0: changed=3, selected=46/1686,
full=false. Hai bản selector host/MAC_ATTACH cùng SHA-256
`db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`.
Lượt cuối dùng host path đúng yêu cầu:

```text
TEST_SELECT pass=709 fail=20 files=46 ms=598419 skip=10
TEST_SELECT pass=709 fail=20 files=46 ms=596953 skip=10  [BASE control]
```

Exit final/control đều 1. Control gọi runTests của selector nguyên bản với
cùng 46 file, cùng flags trên detached BASE; server/node_modules được nối tới
dependency đã cài sẵn của worktree, không install. Không chạy full suite;
SELECTOR_FULL_SKIPPED không áp dụng. `selector-compare.json` giữ từng tên,
location, error của 20 failure records đã tách:
20 trùng first error, 20 trùng cả phần error trước stack
sau chuẩn hóa root và tên scratch; unresolved=0,
base-only=0. Các container failures nằm trong tổng
selector; không gộp chúng thành test con riêng. Chỉ gọi base/env/inherited
khi control chứng minh cùng tên/lý do; các chi tiết khác được giữ để đọc lại.
R2c vẫn có ba required FAIL, không biến thành base/env để nhận GO.

| Existing selected file | Fail | Phân loại trên control |
| --- | ---: | --- |
| tests/fix2fu_watchdog.test.mjs | 3 | base/env: /proc không có |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | base/env: prctl không có trên Darwin |
| tests/v2/nx07_migration_scope.test.mjs | 2 | base/env: supervisor yêu cầu Linux |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | base/env: native fixture startup/LINUX supervisor |
| tests/net/nx79_road_scope_lifetime.test.mjs | 1 | inherited: cùng lifetime assertion |
| tests/nx87_overlap_fixture_contract.test.mjs | 1 | inherited: cùng reap assertion |
| tests/pages/build_pages.test.mjs | 2 | inherited: cùng 914 source/asset errors trong plan/refusal |

Hai Pages cases dùng read-only planning hoặc --dry-run với stub_wrangler của
repo; không gọi wrangler thật, không kiểm account thật hoặc deploy.

Lượt selector ban đầu dùng preload cleanup có lỗi: import node:test trong
CLI con tạo thêm test output vào stdout. Không dùng số 660/69 của lượt đó để
nghiệm thu; giữ `selector-invalid-harness.log` và control tương ứng.
Đã sửa preload chỉ đăng ký after hook ở test files, rồi chạy lại toàn bộ
selection/control. `guard-json-probe.txt` kiểm stdout đúng một dòng JSON.
Preload ngoài Git chỉ bảo vệ account-home, xác minh ancestry + cwd trước
signal, dọn child fixtures sau test và thêm --test-force-exit; assertions
không đổi. Các `test-guard-*.json` giữ bằng chứng signal/cwd; không kill theo
tên, port hay base SHA. Các PID cleanup bị race-to-exit đã kiểm không còn sống.
Không có browser/GPU run của job; browser fixtures của selection là stub.

waterbfs exit 0: đúng 5 TỚI ĐƯỢC, 0 blocked/no-water. ci_brand_grep exit 0;
changed text và JSON fixture sau giải nén: 0 brand hits.
ring_budget --check final/BASE cùng exit 1, stderr rỗng, stdout SHA-256
`0e2ed7b476cfaf1e83b1e4474869d4579bf238de2b44353935e29ee5cc3ccd4d`.
Stale source/geometry/upstream/environment/LOD evidence fingerprints đã có
trên BASE; budget không đổi, không claim fits.

Fence: protected git diff exit 0; SHA của 130 file được ghim
(129 pre-existing content/cityx files và js/mapdata.js) không đổi. Runtime census bằng BASE.
mapdata SHA-256 `d46ee4661d6eda89176df0f5f1d8015a1a04d9375938c6fe9b23c0d9d61d9fe0`.
Pages BASE CLI exit 1 do 914 source/asset errors; read-only planBuild có
3816 files, không ring B. Kiểm HEAD sau commit và kết quả file-list equality
được lưu trong `pages-compare.json`; CLI outputs ở pages-base/final.log.
Không build/deploy site hoạt động và không sửa tools/build_pages.mjs.

## Lệnh và exit

Mọi lệnh dài qua `node "$OUT/deadline.mjs" <seconds> ...`, tương đương
`dl(){ node "$OUT/deadline.mjs" "$@"; }`. Deadline tạo riêng process group,
xác minh PID ancestry/cwd trước signal; không có generation run bị timeout.

| Lệnh/gate | Exit | Evidence |
| --- | ---: | --- |
| dl 180 node OUT/preflight.mjs | 0 | requires.json, own.json, census.txt |
| detached BASE: dl 180 node --test tests/ring_b_sw.test.mjs (coverage first) | 1 | red.tap, red.exit |
| BASE / final plain / final --import: R2c fixture tests | 1 / 1 / 1 | base-fixtures.tap, final-plain.tap, final-preload.tap |
| dl 180 /usr/bin/time -l node --max-old-space-size=512 OUT/fixture.mjs | 0 (diagnostic records rejection) | upstream-fixture.json, .time |
| dl 1800 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/ring_b_sw.test.mjs tests/ring_prep_*.test.mjs tests/cityx*.test.mjs tests/nx207r_ring_options.test.mjs tests/nx78_cityx_fixture_isolation.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/asset1_brand_grep.test.mjs | 1 / BASE 1 | regression.tap, regression-base.tap, regression-compare.json |
| dl 600 node tools/waterbfs.mjs | 0 | water.log |
| dl 300 node tools/ci_brand_grep.mjs | 0 | brand.log |
| dl 300 node tools/gfx/ring_budget.mjs --check | 1 / BASE 1 | budget-compare.json |
| dl 180 node MAC_ATTACH/primer/test_select.mjs --base fcfceecdf2ff6e93d58dfa6e1137716461986da7 --json --no-cache | 0 | selection.json |
| dl 2400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base fcfceecdf2ff6e93d58dfa6e1137716461986da7 --run --no-cache --concurrency 1 --test-timeout 120000 | 1 | selector.log, selector.exit |
| dl 2400 node OUT/base-selection.mjs | 1 | selector-base.log, selector-base.exit |
| dl 180 node OUT/evidence.mjs; git diff --cached --check | 0 / 0 | fence.json, changed-brand.json |

## Resource và fingerprint

Fixture-only peak RSS 310368 KiB; thời gian
measureCell 34.58349999999996 ms. Diagnostic fixture có 4
files / 13574 bytes; lớn nhất manifest.json = 10652
bytes; main gzip 219 bytes. Không gọi các số này là payload hoàn chỉnh hay
chi phí của 183 ô. Sampled scratch peak trong lượt selector đã sửa:
610181120 bytes; `scratch-samples.json` ghi phạm vi lấy mẫu,
không suy peak của giai đoạn trước. Production peak/RSS/cost: chưa đo.
Scratch và detached BASE được xóa sau khi các child fixtures đã kết thúc;
`scratch_cleanup.json` lưu kiểm chứng cuối. Không có resumable payload.

| Shared source | SHA-256 |
| --- | --- |
| R1c adapter | `6002acec90b8aaee0df0ea66b9206969ce783fc5cb755ee367d386d8b594ac1c` |
| measureCell | `e835d635cc1f10223a21dd24ba22849eae5e9f369f187bfa460d1226334d96a2` |
| buildCityxGfx | `e774b5983b9158aa0036c6a67c3e7571906728c4d3f066dd80748cd5d2a9ce11` |
| R1c seams | `77e1c5a5aba34893f601af6fc6401a63f0a9a098ca9def8a8ecacf10fc179ef5` |
| CSV .source.json | `65cee6816c4ea0af150d39551a7f5caeff7818bf3e9464589a37bcf3eb97c7c9` |

## Tự rà cuối

Đã đọc lại TASK 1–7 và A0–A10. `OUT/self_review.md` ghi PASS/FAIL,
command, exit, evidence cho từng mục. Required FAIL còn mở: production
capability, payload/index, seam heights/tolerances, generation/determinism,
915 cost rows và XB1R. Provides: tool export FAIL, sector schema FAIL,
doc schema reference PASS (chỉ là tài liệu hợp đồng).

Changed + untracked chỉ gồm ba file mới trong WRITE_SET:
tests/ring_b_sw.test.mjs, docs/ring/R2_SW.md, docs/R2c_REPORT.md.
Incidental: none. Không sửa KNOWLEDGE.md hoặc bất kỳ file pre-existing nào.
Commit trên mac/R2c với thông điệp tiếng Việt và trailer đúng yêu cầu;
SHA cuối lưu trong OUT/commit.json. Không push/deploy/release.

## Phạm vi chưa thực hiện

Không chạy full generation sau khi precondition fail. 0/183 cells nghiệm thu;
không có sector.json hp.ring-b.sector/1, manifest tổng, inventory, rows,
determinism certificate, 183×5 cost rows hoặc XB1R strictAudit certificate.
Không có RING_B_DET/RING_B_SEAM6K PASS hay RING_B_COST_P95 lines.
Partial-WORLD samples/fallback và far-cell over list: chưa đo, không điền 0.
Payload bytes được chứng nhận: 0; không có largest production payload file.
Generation checkpoint không tồn tại; fixture không phải checkpoint resume.

## R2c (2026-11-13)

Deep schema thành công không chứng minh đủ surface: empty cell mesh vẫn hợp
lệ hp.gfx.cityx/1. Trước khi sinh cả quadrant phải kiểm một ô thật có bridge,
và kiểm explicit full-square ground riêng. Seam XY không đủ để chứng minh
height match; tolerance và height phải do owner R1c công bố.
KNOWLEDGE.md giữ read-only; bài học nằm trong báo cáo theo fence.

STATUS: NO-GO: missing shared full-square surfaces/decks (XB8c1) and R1c seam heights/tolerances
