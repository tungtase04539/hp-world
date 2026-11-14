# RGCLEAN2RG — vòng sửa thứ hai của RGCLEAN2R

**NO_CANDIDATE / REVERTED.** Trial xóa đúng **39/39 source-context refusals**, nhưng có regression text/runtime và A5 đỏ. Theo quyết định KEPT iff all pass của đặc tả, không giữ source/test/pin/manifest nào: **0/39 repairs được giao**. Diff cuối chỉ là báo cáo. MERGE_ADVICE: HOLD.

Hai câu trả lời orchestrator Q1/Q2 đã được áp dụng và chứng minh trong trial; chúng không còn là blocker. Blocker còn lại là adapter legacy-label, brand/i18n và fixture/regression. Không gọi các lỗi mới này là base/env. Yêu cầu thêm đúng hai content files đã được hỏi trong phiên nhưng chưa nhận chấp thuận; không áp dụng ngoài WRITE_SET.

## Base, SHA và phạm vi

- Base ghim: `897334416e5a119990a8d365082e4b02f1c7e7d1`; nhánh riêng `mac/RGCLEAN2RG`; Darwin arm64 / Node 24.22.2. Không diff local noibo.
- Tái dùng **patch phạm vi** từ trial Mac RGCLEAN2RF `e03f0019dd08ae90ee9c648b2752064d42d056ba` so với parent thử nghiệm `4c7460a296cdc080041a2ef8400ea7c9326e6a21`; `git apply --check` sạch. 18 source tại dispatch trùng byte parent `4c7460a…` của trial cũ. Không lấy tree của box hoặc ghi đè `docs/TRJAMDEN_REPORT.md`.
- Trial source commit tiếng Việt: `d237a8ca849ecfd9cc94c19ca8699b908f91ded8`. Oracle-only correction sau selector: `58b3f62301a9a53ab0cdbea3b656894ba3918146`. `E/evidence/trial.patch` và `trial-with-oracle.patch` giữ cả hai trạng thái với base ghim.
- RELEASE diễn tập: `a558199e2a7154e210aab8825b6cf326736f7185`, tree `d05bd98e4ef3c385fde9728e5f3b1a66960ee519`. Diff đúng bốn đường dẫn: NQ/SCHOOLS/v2 flags và pin một dòng `tests/v2/v2def_flag.test.mjs`; sync vẫn false. Không xuất release commit.
- Hoàn nguyên code: `7e180c5a1ad30b8b308811a7f8b17f348b110cef`, tree `7e0fa17bd213aeb6537931f84f428d014f14f90a`, bằng hệt base: `True`. SHA commit báo cáo cuối nằm ở `E/evidence/final-commit.txt` để tránh self-hash.
- E = `/Users/macstudio/hp-world-work/jobs-out/RGCLEAN2RG`. Không push, deploy, restart server có sẵn, dùng child agents, cài dependencies, fetch mạng hoặc đọc credential homes.

## Admission và asset closure

`admission.json`, `admission-extra.json`: 14/14 file contracts PASS; ownership input có đúng `NOIBO_MERGED NQNAME de5a85eb2 14:28`. Các mốc commit trong input cũ chỉ là provenance, không làm base dispatch.

`assets.json`: SHA `0120be106238e95d8db230ce960061a1defa15ec`, tree `c0a9e2c3996cea54c5028dd92120e601f9fa451e`, **2.798 entries**, 2544 distinct blobs, missing=0 và mọi size khớp. SHA256SUMS cho pack/index/rev/snapshot/verification đều đúng. Dùng object alternate từ attachment; không copy pack. Audio closure 2.483 objects được bỏ qua đúng Mac override; `js/assets.js` và audio manifest trùng byte base, ASSETS_SHA đúng REQUIRES.

`pin-census.json`: quét đủ **77 residency source rows**; 76 tệp có trong checkout khớp pin ở cả base/trial. `XB1/types_core.json.gz` là input ngoài checkout, giữ rõ là missing; không bỏ qua hàng sau lỗi đầu. **Không có stale SHA mới**. Facade/residency, GSAMP kits/RING/AO, checker/build/gate tools, SENS1 test/negative control, CIFIX78, traffic và `docs/TRJAMDEN_REPORT.md` giữ nguyên. Manifest chỉ có một include hẹp và bốn phrase được phép.

## A1 — multiset nguyên vẹn, không lọc

| Cây | phocang | haiphong3d | Kết quả gate |
|---|---:|---:|---|
| BASE | 44 = 43 source + sampler import | 44 = 43 source + sampler import | RED: 1 flag pass / 2 source assertions fail |
| Trial | 4 RG1 | 4 RG1 | 3/3 PASS |
| RELEASE | 4 RG1 | 4 RG1 | 3/3 PASS |

Clone E/rgclean2r_gate.test.mjs giữ flag assertions và so `assert.deepEqual([...plan.errors].sort(), expected.sort())`. Raw duplicate arrays nằm trong `evidence/{base,trial,release}/plan_{phocang,haiphong3d}.json`; không subset, waiver, manifest override hoặc error filter. Bốn full diagnostics chính xác:

```text
js/facade_atlas.js:417:16: source-context: Unresolved member t
js/facade_atlas.js:417:64: source-context: Unresolved member t
js/facade_atlas.js:1207:26: source-context: Unresolved member t
js/facade_atlas.js:1207:26: source-context: Unresolved member t
```

`oracle-controls.log`: **2/2 PASS**, thực thi chính callback gate với remove/duplicate/change/add, cả hai project đều từ chối. `row-proof.json`: khôi phục từng nguồn base dưới provider tương đương build trả lại đúng **39** refusals; nguồn trial đúng **[]** cho đủ 18 files, không lỗi thêm.

## Hai scope extensions và câu trả lời orchestrator

- SENS1: `rg tools/ SENS1_preservation` không có generator. Chỉ đổi đúng hai hash **sau** paint/geometry/RNG parity; mọi dòng khác và test/negative control giữ nguyên. Pilot `716fadd7785f051c43ffca907947e2b4bb45b5b3fce873ebfa029834eb816a26` → `03d4f6fa1750eba8200a1b42a9029afa2a919447808a4b262e7eb986a67e1d24`; props `43ef6e81224dbd8676eab4a09ea3490313dccea7a0584ba96d6048bdb7d2fb8f` → `ea239f0078b6d3acb852df768e70a716a469edf0bcd68c71f598a8eef9eb03dc`. Trial SENS1 **9/9 PASS**. Đã restore cùng code.
- Sampler: rename `docs/gfx/sampler_budget.json` → `js/gfx/sampler_budget.json`, **byte-identical**, blob `252b207f25e1d5a01797de9febd33a8383715599`, SHA-256 `4e27bb5a2a4661ffc844e3eb31ac0ea540d0ba0520f4fec5463e6f1b9473f874`. Cập nhật đúng caps importer và test reader. Search repo không có runtime reader thứ ba.
- Q1: thêm đúng include `js/gfx/sampler_budget.json`, không glob rộng. `sampler-proof.json` và `sampler-release-plan.json` chứng minh selectFiles chọn tệp, planBuild RELEASE ship đúng blob 132.718 bytes, emitted caps imports JSON tại đường mới. Fragment release được import thực tế bằng Node: card/T3/1/off trả vertex=2, fragment=6, combined=8. `releaseText.out === check`. Full Pages dist vẫn bị bốn RG1 từ chối, không giả là build sạch. Sampler tests **42/42 PASS** plain Node.
- Q2: thêm đúng “Lịch diễn”, “Đêm nhạc”, “Tạm đóng”, “Giai điệu phố cảng” vào **cùng** signTextAllowed manifest đang có hai phrase đầy đủ; không policy change khác. Cả bốn source phrase refusals của trial RF đã hết.

## Chứng cứ parity và controls

- Pilot: **27 cases**, 15 props (5 profiles × 3 vessels) + 12 map combinations; exact full paint text/style/coordinates/order, geometry/material state và RNG sequence bằng base. SHA case array `e1d03d8552fc8735a230da903e720e615665947bb221a89e52bdc9e2a7ac9605`. `pilot-{base,candidate}.json`, `pilot-parity.json`.
- LM: **16/16** cases, 8 builders × T1/T3, toàn bộ paint/style, buffer fields, metadata và RNG sequence khớp. Có school pairs, hospital uppercase và general-compound shared cache. `lm-{base,candidate}-t{1,3}.json`, `lm-parity.json`.
- Historical RG4d paint: **8.028 operations / 19 sections**, SHA `808a5705e8ecc8c8480e2c4a58551b7d19e46c1002b28be850f61cb49973fb13`; fixture/hash không đổi. Raw trial `paint-current.json`.
- E-only controls: `canvas-controls.log` **2/2**, actual cellsink receiver/rest/borrowed receiver/proxy/metadata/throw cleanup và unknown/brand rejection; `numeric-controls.log` **1/1**, actual fishing painter với 0/1/9/MAX_SAFE_INTEGER, âm/fraction/NaN/Infinity/string/coercion.
- RG4d/RG4e/CIFIX76/CIFIX78: `oracles-trial.log` **47 pass / 0 fail / 0 skip**, plain Node. Market/theatre/postcard/world-label source errors so exact []; CIFIX76 dùng unknown-text/brand/geometry mutations thật, không dropUnknown. Bốn CIFIX78 controls chạy, file CIFIX78 và OPSQ assertions giữ nguyên.
- New fails-on-base E `repair_regression.test.mjs`: tự nạp register trước, dynamic repo imports sau. BASE **0 pass / 18 fail** đúng source assertions; trial plain và preload đều **18/18 PASS**. Không phải import/export/syntax/asset failure hoặc skip.
- Syntax **28/28 PASS**, `git diff --check` sạch. Đây là Node paint/geometry evidence, không phải raster/font/GPU/perf approval.

## A2/A3 — năm FLAG-PIN tests

Citations: original owner `SPEC_RGCLEAN.md:13` (release NQ/SCHOOLS/v2 ON, sync OFF), `V2DEFRF.md:12` và `CUT_REL1711.md:77` (noibo OFF; v2 rehearsal pin). Product flags trong nhánh chính luôn false.

Literal off/on truth columns độc lập, không dùng resolver làm expected và không test-only env switch:

| File | Pin đã sửa trong trial |
|---|---|
| tests/net/nqod1_costume.test.mjs | default + saved on/hs = null hoặc nq_hs; OFF/saved-off/corrupt giữ nguyên |
| tests/nq/nq13_integration.test.mjs | default bootstrap theo bảng; nq=0 chỉ import flag; invalid/duplicate theo default; sync OFF |
| tests/nq/nqsyncoff.test.mjs | sync-only =1 theo NQ default; nq=0 tắt; invalid/missing/duplicate sync OFF; zero default requests |
| tests/schoolpack/sp_nq_drift.test.mjs | historical f.default=false riêng live default; param/storage/drift giữ nguyên |
| tests/schools/sc07_integration.test.mjs | missing/invalid/throwing theo default; explicit1/0, first duplicate, no-global-side-effect giữ nguyên |

Cùng lệnh `node --import ./tests/net/register.mjs --test --test-concurrency=1` với đúng năm files: candidate **52/52 PASS**, RELEASE **52/52 PASS**, không skip (`flags-candidate.log`, `flags-release.log`). Activities tabs “Đời sống phố / Câu cá & diều / Bàn cờ”, Board host API v1 và fishing/kite split không đổi.

## A4 — selected regression và BASE replays

**SELECTOR_FULL_SKIPPED:** SENS1 fixture được 62 tests dùng (>40); task cấm full suite. `select.mjs` dùng nguyên graph/reach/modesOf/stemHits của selector cho từng changed file, kiểm số lượng với selectedBeforeFull; hợp regression list bắt buộc = 778 seed tests. CLI reselect **809/1807, full=no**. Không sửa selector hay ngưỡng. Câu lệnh thật (timeout ≥90 phút):

```sh
HPW_NO_DEPLOY=1 TMPDIR=E/tmp timeout -k 5s 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 897334416e5a119990a8d365082e4b02f1c7e7d1 --files-from E/evidence/selected-tests.txt --run --no-cache --concurrency 4 --test-timeout 180000
```

```text
TEST_SELECT pass=9249 fail=54 files=809 ms=2423129 skip=35
```

Có `TEST_SELECT_WAIT 1 slot=1/6`; chờ slot là scheduling, không là lý do NO-GO. Không có TEST_SELECT_DARWIN_SKIP trong lượt này. Existing browser tests được chọn chạy headless qua harness có sẵn; own gates/tests mới Node-only, diag --software.

Đây là **development-trial selector**, không phải FINAL/RELEASE acceptance xanh: source bytes ổn định nhưng trial commit được tạo sau lúc bắt đầu selector; oracle-only Q2 correction diễn ra sau lượt đo, có rerun trực tiếp riêng. RELEASE --run riêng không chạy sau khi A5 đã bác trial. Không che gap này hoặc dùng source gate xanh để tuyên bố acceptance hoàn tất.

Đủ **27/27 selector-failed files** có BASE replay hoàn tất, không runner timeout. BASE replays giữ loader/concurrency=4 và per-test deadline 180000, chỉ failed files/cases, không full suite. Raw argv/cwd/exits ở `*-base-{start,result}.json`, diagnostics ở `*-base.tap`:

| Nhóm | pass | fail | skip | elapsed s | exit |
|---|---:|---:|---:|---:|---:|
| other | 32 | 2 | 0 | 24.710 | 1 |
| pages | 64 | 3 | 0 | 275.250 | 1 |
| root | 79 | 11 | 0 | 209.869 | 1 |
| server | 13 | 4 | 0 | 48.787 | 1 |
| v2 | 15 | 19 | 0 | 108.160 | 1 |

Tổng elapsed BASE replays đã ghi: 666.776s (giới hạn 1.800s). Root paired replay cùng files/loader/concurrency: base 79/11/0; trial 74/16/0. `root-comparison.json` đối chiếu assertion/error/expected/actual/location, chỉ chuẩn hóa checkout/temp path và /proc PID: **9 failure events có payload identical**, **5 new case titles**. Không gán inherited-by-filename waiver. GBRc golden deadline case retry cô lập trên cùng code xanh 1/1 cả base và trial; raw selection/control failure vẫn được giữ. Hai graphics-cache cases đều đỏ nhưng payload khác: **unwaived**, không gọi identical.

Failed files do selector báo (raw, không lọc):

- `server/test/i1a_economy.test.js`
- `server/test/i1e_internal.test.js`
- `server/test/nx140_gateway_seq_fuzz.test.js`
- `tests/a10_lm_night.test.mjs`
- `tests/a18_labels.test.mjs`
- `tests/gfx_xb10ardy_street.test.mjs`
- `tests/gfx_xb2c_health_world_t1.test.mjs`
- `tests/gfx_xb2c_health_world_t3.test.mjs`
- `tests/gfx_xb5bsl_slices.test.mjs`
- `tests/i18n/nx131_js_scan.test.mjs`
- `tests/j12aF_integration.test.mjs`
- `tests/lm/nx126_bvviettiep.test.mjs`
- `tests/nx20_hermetic_inputs.test.mjs`
- `tests/nx86_mackit_negative_fixture.test.mjs`
- `tests/pages/build_pages.test.mjs`
- `tests/pages/cifix70_nx83_inventory.test.mjs`
- `tests/pages/glb_parts.test.mjs`
- `tests/pages/nx83_release_fixture_lifetime.test.mjs`
- `tests/pages/rel2_release_blockers.test.mjs`
- `tests/tools/tsport_test_select.test.mjs`
- `tests/v2/fixtures/nxjc/rendered.test.mjs`
- `tests/v2/i1e_activation.test.mjs`
- `tests/v2/nx07_migration_scope.test.mjs`
- `tests/v2/nx08_phone_contract.test.mjs`
- `tests/v2/nx75_migration_fixture_lifetime.test.mjs`
- `tests/v2/nx76_phone_fixture_ownership.test.mjs`
- `tests/world1_ridge_dragons.test.mjs`

`BASE-RED` không tự thành PASS. Các lỗi Linux /proc hoặc ARM float chỉ nhận base/env khi có cùng case và payload; không dùng riêng chúng để bác deliverable. Các control chưa khép giữ rõ là chưa khép. Báo cáo NO-GO dựa vào regression của trial bên dưới, độc lập với lỗi môi trường.

## A5 — các lỗi mới, không được giữ trial

1. **Legacy/world-label API và boot.** `js/npcs.js:97` truyền “Thuyền trưởng Hải” / “Captain Hai”. `legacy-scope-proof.json` tìm 396 tracked content JSON, không có exact string. Moderator từ chối VI với school/flag; đưa hai literal vào finite sink cũng bị policy từ chối. Existing NPC31 có name/role khác; không ghép mảnh để giả provenance, không blank text hoặc miễn policy. Trial `world_labels.js:422` ném invalid_world_label: ba A18F cases đỏ, BASE xanh. Cần canonical registered authored label table ngoài WRITE_SET; Q2 chỉ duyệt bốn phrase khác. `E/SCOPE_PROPOSAL.md` và hai JSON ban đầu trong E/proposed là đề xuất, không phải code được áp dụng/chứng nhận.
2. **Brand.** `brand-trial.log` exit 1: JS header 0 hits/77 allowed/0 stale nhưng content **2 hits/39 files**, ở jobs_service `props/river_boat_ghe/parts/2/2` và `props/fish_basket/colour` (“bamboo”), do mới đăng ký whole table. BASE exit 0, **0/36**. Không sửa dữ liệu hoặc brand tools/allowlist để che finding.
3. **i18n.** BASE total 9.050, ratchet new=0/pass; trial total 9.468, **419 new findings**, ratchet FAIL. Tám source owners tăng: cellsink +361, interior kit +31, buudien +3 count (4 new fingerprints), hospital +1, general_compound +8, lm kit +11, school kit +2, ubnd +1. Không cập nhật baseline hoặc tạo fake translation/policy miễn kiểm.
4. **Fishing VM fixture.** `tests/j12aF_integration.test.mjs:9` bỏ imports trước new Function; F6 drawFishing thiếu contentTable/numericCopy binding. Trial 5/1, BASE cùng file xanh; count/assertions không được nới. Đây là fixture integration gap của thay đổi numeric, không lỗi Mac.
5. **Selected oracle/other cases.** REL2 giữ count 500 của global phrase array; Q2 làm nó thành 504, kéo theo hai consumer NX83/CIFIX70. Đã sửa đúng oracle theo host exception dưới đây sau lượt selector; rerun ba files và controls được ghi riêng, không sửa dòng TEST_SELECT thô hoặc gọi đây là acceptance sealed. NXJC rendered và graphics-cache payload differences còn unwaived; tsport BASE cũng đỏ hai cases, raw diagnostics giữ nguyên.
6. **Software diag.** `diag-trial.json` exit 1: không có __hp sau **300s**, tier/GPU undefined. Server trả **657/657 HTTP 200**, binary bytes giữ Buffer. Cùng server/asset pin/deps trên BASE exit 0, **0 JS errors**, tier 1 / SwiftShader; hpReady **19.935ms**, Start **36.984ms**. Đây là trial regression, không base/env. `waterbfs.log` exit 0. Không có claim GPU/performance từ software.

## Per-row evidence — 39 thử sửa, 4 deferred

Mỗi hàng dưới có original full diagnostic và restored-source control tại `evidence/row-proof.json`; cả 39 có current source errors=[] trong trial. Tất cả repair đã hoàn nguyên, không tính là 39 fixes được giao. Giữ nguyên hai hàng RG1 trùng nhau.

| # | Owner | BASE diagnostic | Trial repair / kết quả giao |
|---:|---|---|---|
| 1 | RG4d | `js/cellsink.js:163:128: source-context: Unresolved signage callee binding` | Finite painter; receiver/rest/proxy/metadata/cleanup giữ nguyên; từ lạ không paint. Trial cleared; REVERTED. |
| 2 | RG4d | `js/cellsink.js:163:134: source-context: Unresolved signage callee binding` | Finite painter; receiver/rest/proxy/metadata/cleanup giữ nguyên; từ lạ không paint. Trial cleared; REVERTED. |
| 3 | RG4d | `js/cellsink.js:163:137: source-context: Unresolved signage callee binding` | Finite painter; receiver/rest/proxy/metadata/cleanup giữ nguyên; từ lạ không paint. Trial cleared; REVERTED. |
| 4 | RG4d | `js/cellsink.js:164:57: source-context: Unresolved signage callee binding` | Finite painter; receiver/rest/proxy/metadata/cleanup giữ nguyên; từ lạ không paint. Trial cleared; REVERTED. |
| 5 | RG4d | `js/cellsink.js:164:63: source-context: Unresolved signage callee binding` | Finite painter; receiver/rest/proxy/metadata/cleanup giữ nguyên; từ lạ không paint. Trial cleared; REVERTED. |
| 6 | RG4d | `js/cellsink.js:164:85: source-context: Unresolved signage callee binding` | Finite painter; receiver/rest/proxy/metadata/cleanup giữ nguyên; từ lạ không paint. Trial cleared; REVERTED. |
| 7 | RG4d | `js/interior/special/chosat.js:118:151: source-context: Non-string sign input` | Tách geometry khỏi POINT_SIGN. Trial cleared; REVERTED. |
| 8 | RG4d | `js/interior/special/kit.js:80:42: source-context: Unresolved binding line` | Finite newline lines và uiSlice cho UiText. Trial cleared; REVERTED. |
| 9 | RG4d | `js/interior/special/nhahat.js:45:88: source-context: Non-string sign input` | Tách ROW_LETTERS/LOBBY_TEXT khỏi geometry/style. Trial cleared; REVERTED. |
| 10 | RG4d | `js/interior/special/nhahat.js:84:37: source-context: Branch-dependent sign text` | Tách ROW_LETTERS/LOBBY_TEXT khỏi geometry/style. Trial cleared; REVERTED. |
| 11 | RG4d | `js/interior/special/nhahat.js:84:72: source-context: Non-string sign input` | Tách ROW_LETTERS/LOBBY_TEXT khỏi geometry/style. Trial cleared; REVERTED. |
| 12 | RG4d | `js/interior/special/nhahat.js:84:86: source-context: Branch-dependent sign text` | Tách ROW_LETTERS/LOBBY_TEXT khỏi geometry/style. Trial cleared; REVERTED. |
| 13 | RG4d | `js/interior/special/nhahat.js:84:102: source-context: Non-string sign input` | Tách ROW_LETTERS/LOBBY_TEXT khỏi geometry/style. Trial cleared; REVERTED. |
| 14 | RG4d | `js/ui/tour-postcard.js:71:164: source-context: Unresolved scalar conversion` | Stamp numeric UiText và forwarded echo; moderation giữ nguyên. Trial cleared; REVERTED. |
| 15 | RG4d | `js/ui/tour-postcard.js:83:13: source-context: Unresolved scalar conversion` | Stamp numeric UiText và forwarded echo; moderation giữ nguyên. Trial cleared; REVERTED. |
| 1 | RG1 | `js/facade_atlas.js:417:16: source-context: Unresolved member t` | Deferred RG1, source byte-identical. |
| 2 | RG1 | `js/facade_atlas.js:417:64: source-context: Unresolved member t` | Deferred RG1, source byte-identical. |
| 3 | RG1 | `js/facade_atlas.js:1207:26: source-context: Unresolved member t` | Deferred RG1, source byte-identical. |
| 4 | RG1 | `js/facade_atlas.js:1207:26: source-context: Unresolved member t` | Deferred RG1, source byte-identical. |
| 1 | RG4a | `js/jobs4/port/pilot.js:215:82: source-context: Unresolved scalar conversion` | disc={d}; safe integer; drawMap forwarder. Trial cleared; REVERTED. |
| 2 | RG4a | `js/jobs4/port/pilot.js:289:84: source-context: Unresolved scalar conversion` | disc={d}; safe integer; drawMap forwarder. Trial cleared; REVERTED. |
| 3 | RG4a | `js/jobs4/port/pilot_props.js:223:163: source-context: Branch-dependent sign text` | N literal; numeric UiText stroke/fill. Trial cleared; REVERTED. |
| 4 | RG4a | `js/jobs4/port/pilot_props.js:223:244: source-context: Branch-dependent sign text` | N literal; numeric UiText stroke/fill. Trial cleared; REVERTED. |
| 5 | RG4a | `js/jobs4/transport/route_sheet.js:42:247: source-context: Unresolved scalar conversion` | Ordinal i+1 qua disc. Trial cleared; REVERTED. |
| 6 | RG4a | `js/life2.js:52:295: source-context: Unresolved scalar conversion` | Cluster count qua disc, đăng ký lazy trong painter. Trial cleared; REVERTED. |
| 1 | RG4b | `js/lm/buudien.js:93:52: source-context: Unresolved binding ch` | Frozen code points; giữ widths/arc. Trial cleared; REVERTED. |
| 2 | RG4b | `js/lm/buudien.js:94:41: source-context: Unresolved binding ch` | Frozen code points; giữ widths/arc. Trial cleared; REVERTED. |
| 3 | RG4b | `js/lm/bvviettiep.js:118:309: source-context: Unsupported call in text flow` | Literal uppercase NFC bằng kết quả cũ. Trial cleared; REVERTED. |
| 4 | RG4b | `js/lm/general_compound.js:158:69: source-context: Unresolved member text` | Finite scenery labels theo ID; giữ shared cache. Trial cleared; REVERTED. |
| 5 | RG4b | `js/lm/kit.js:298:16: source-context: Unresolved binding text` | Finite signMaterial/templeAtlas labels; sub rỗng giữ nguyên. Trial cleared; REVERTED. |
| 6 | RG4b | `js/lm/kit.js:299:71: source-context: Unresolved binding sub` | Finite signMaterial/templeAtlas labels; sub rỗng giữ nguyên. Trial cleared; REVERTED. |
| 7 | RG4b | `js/lm/kit.js:1347:16: source-context: Unresolved binding title` | Finite signMaterial/templeAtlas labels; sub rỗng giữ nguyên. Trial cleared; REVERTED. |
| 8 | RG4b | `js/lm/kit.js:1348:78: source-context: Unresolved binding sub` | Finite signMaterial/templeAtlas labels; sub rỗng giữ nguyên. Trial cleared; REVERTED. |
| 9 | RG4b | `js/lm/rap78.js:74:34: source-context: Non-string sign input` | Literal options; giữ night map. Trial cleared; REVERTED. |
| 10 | RG4b | `js/lm/rap78.js:76:40: source-context: Computed/spread/method object flow` | Literal options; giữ night map. Trial cleared; REVERTED. |
| 11 | RG4b | `js/lm/rap78.js:89:46: source-context: Non-string sign input` | Literal options; giữ night map. Trial cleared; REVERTED. |
| 12 | RG4b | `js/lm/school_kit.js:175:23: source-context: Unresolved member title` | Literal title/sub/style theo school ID. Trial cleared; REVERTED. |
| 13 | RG4b | `js/lm/school_kit.js:175:38: source-context: Non-string sign input` | Literal title/sub/style theo school ID. Trial cleared; REVERTED. |
| 14 | RG4b | `js/lm/ubnd.js:204:37: source-context: Non-string sign input` | Literal VI/EN title/sub/style. Trial cleared; REVERTED. |
| 1 | RG4e | `js/v2/street_events.js:119:60: source-context: Unresolved scalar conversion` | Count numeric UiText; giữ labelRef. Trial cleared; REVERTED. |
| 2 | RG4e | `js/v2/street_events.js:190:29: source-context: Unresolved scalar conversion` | Count numeric UiText; giữ labelRef. Trial cleared; REVERTED. |
| 3 | RG4e | `js/world_labels.js:276:16: source-context: Unresolved member displayText` | UiText entry/slice/repaint; legacy adapter còn regression. Trial cleared; REVERTED. |
| 4 | RG4e | `js/world_labels.js:379:15: source-context: Unresolved member displayText` | UiText entry/slice/repaint; legacy adapter còn regression. Trial cleared; REVERTED. |

## Test oracles updated

Có đúng một ngoại lệ ngoài WRITE_SET gốc, theo **TEST ORACLES OUTSIDE WRITE_SET (orchestrator 14/11)** và **Q2 ORCHESTRATOR ANSWERS 14/11 20:00** duyệt đúng bốn generic phrases:

- `tests/pages/rel2_release_blockers.test.mjs:98–99`: trước không có Q2 additions; sau thêm finite `approved = ['Lịch diễn', 'Đêm nhạc', 'Tạm đóng', 'Giai điệu phố cảng']` và assertion exact ordered subset (bắt thiếu/trùng/đổi/thứ tự sai).
- Cùng file, base line 100 → trial line 102: trước `510 - retired.length + generic.length` (=500); sau thêm `+ approved.length` (=504).
- Base line 101 → trial line 103: reconstruction trước chỉ loại hai SENS1 generic additions; sau loại thêm đúng bốn Q2 additions. **Historical SHA `d5d805f0b43d5bfee9b7b3364cf2b16b0eb62f9f8b5787963f996069f05e803f` và mọi assertion khác giữ nguyên**; mọi byte/order ngoài hai owner decisions vẫn được pin.

`oracle-exception.patch` có 4 insertions/2 deletions; không xóa test. `policy-oracle-controls.log` **2/2 PASS** gọi chính callback thật, từ chối missing/duplicate/changed/extra/reordered/resurrected words và sửa historical word. `oracle-correction.log`: rerun trực tiếp ba files REL2/CIFIX70/NX83 **23 pass / 0 fail / 0 skip**, exit 0. Toàn bộ correction cũng được restore khi NO_CANDIDATE; không có oracle change được giao cuối.

Trong trial, năm FLAG-PIN dùng hai literal truth columns; rg4d/rg4e residual assertions thành exact []; chỉ hai CIFIX76 interior tests đổi sang real unknown/brand/geometry controls. Đây là phần đã được Task 2/3 cho phép. Không xóa/skip/weaken unrelated assertions; SENS1 test và negative control, historical fixtures, OPSQ và CIFIX78 giữ nguyên. Tất cả trial test/pin changes được restore theo NO_CANDIDATE.

## Incidental

Không có incidental edit được giữ. Không sửa census/registry fixture. Một explicit oracle exception được liệt kê riêng ở trên, không giấu dưới Incidental. Giao chỉ `docs/RGCLEAN2R_REPORT.md`.

## Ownership, cleanup và self-review

Selector I1e activation case trên Mac đã thất bại vì Linux /proc nhưng để hai setInterval fixtures giữ runner mở. Chỉ SIGTERM bốn PID timer cụ thể trong cả trial và BASE replay, sau fresh start-identity + ancestry tới original own timeout command và Codex session + cwd inside worktree/E. `selector-ownership-before.json`, `v2-base-ownership-before.json`, `owned-signals.jsonl` và results giữ từng check. Dừng grandchild trước parent; không signal test runner, process của job khác, kill by name/port/SHA hoặc shared process group. Assertion failures được giữ. Không dùng git worktree prune. Các loopback server đóng bình thường, port cấp bằng 0; detached worktree riêng chỉ gỡ sau replay/ownership checks.

`E/self_review.md` rà TASK 0–3 và A1–A5, contracts/Provides/scope/checker hashes, command/exit/evidence. Provides: none. TRJAM N/A text-only; traffic/harness/oracles/inputs/RNG không đổi, không có traffic/perf claim. Nguồn không đủ acceptance được hoàn nguyên theo đúng quyết định gốc.

Bài học: source-context [] chưa đủ để chứng nhận text migration. Kiểm cả registered content brand scan, i18n inventory, legacy API/empty slots và VM fixture bindings; bảo toàn canonical authored text cần data scope trước khi chuyển sang UiText. Sampler move cần kiểm narrow include + committed release output import. Không đổi checker, baseline hoặc moderator để né dữ liệu chưa được cấp scope.

STATUS: NO-GO: legacy label/boot, brand/i18n and regression gaps; trial repairs reverted
