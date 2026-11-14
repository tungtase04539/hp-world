# RGCLEAN2RF — vòng sửa RGCLEAN2R

NO_CANDIDATE / REVERTED. Không có sửa nguồn nào được giữ: **0/39**. Trial loại đúng 39 source-context refusals, nhưng không đạt A1–A5; đã hoàn nguyên toàn bộ code, test và hai pin. Diff giao chỉ là báo cáo này. MERGE_ADVICE: HOLD.

BASE ghim: `4c7460a296cdc080041a2ef8400ea7c9326e6a21`. Nhánh riêng: `mac/RGCLEAN2RF`. Darwin arm64, Node 24.22.2. E: `/Users/macstudio/hp-world-work/jobs-out/RGCLEAN2RF`. Không dùng local noibo làm diff target hoặc lấy tree của box cũ. `docs/TRJAMDEN_REPORT.md` giữ nguyên.

## SHA và kết quả giao

- Trial đầu: `0ca8e2020534115099045069430cf951b1097524`; sửa cache general compound: `0fc076299`; trial cuối: `e03f0019dd08ae90ee9c648b2752064d42d056ba`.
- RELEASE diễn tập: `06ac43afed8fee5994ef153bb68a4fe614878ca2`, tree `e9839125ddf9a45e38e7eb5386688c5b3d5494d5`; chỉ bốn đường dẫn được yêu cầu, không xuất hoặc triển khai. Xem `release.json`, `release.patch`.
- Hoàn nguyên: `c056601114324728bf94ee26aa4c9ee2db4597ae`. Tree bằng hệt BASE: `61d266bff35423588c8f087018078bc418965c1c`. Commit báo cáo cuối được ghi riêng trong E/final-commit.txt để tránh self-hash trong báo cáo.
- Bản trial đầy đủ giữ ở E/trial.patch và các commit cục bộ; đây không phải patch được chấp nhận để merge.

## Blocker scope được chứng minh

1. **Di chuyển sampler theo đúng extension 2 vẫn không ship JSON.** `tools/pages_manifest.json:325` chỉ include `js/**/*.js`; `selectFiles(['js/gfx/sampler_budget.json'], rules).files` là `[]`. Blob trước/sau git mv cùng `252b207f25e1d5a01797de9febd33a8383715599`; hai importer đã đổi đúng trong trial, không có reader thứ ba theo rg toàn repo. Planner vẫn báo `js/gfx/caps.js → ./sampler_budget.json (js/gfx/sampler_budget.json) không có trong bản dựng`. Task cấm sửa manifest; không thêm include lén hoặc lọc lỗi. Đề nghị chính xác: E/proposed-manifest.patch, một include cho đúng file JSON.
2. **Tách dòng literal làm phát sinh policy refusals.** Hai phrase đầy đủ được duyệt trong manifest là `Lịch diễn Nhà hát lớn` và `Đêm nhạc Giai điệu phố cảng`; painter dòng hữu hạn tạo thêm `Lịch diễn`, `Đêm nhạc`, `Giai điệu phố cảng`, cùng `Tạm đóng`. Không đổi policy/checker/baseline để hợp thức hóa chúng. Đề nghị copy nội dung gốc qua một JSON chuyên biệt: E/proposed-scene-labels.json. File content này ngoài WRITE_SET và chưa được áp dụng.
3. **Trial còn lỗi chức năng và i18n của chính nó.** Đăng ký bảng landmarks rộng kéo hai leaf `bamboo` vào brand scan. Legacy atlas dùng moderator cho chuỗi authored không đáp ứng phương án finite legacy; captain/long raw label bị từ chối và software boot không hoàn tất. Uppercase bệnh viện thêm `unpaired-vietnamese`; inventory i18n đỏ. VM map F6 bỏ imports nên thiếu binding UiText mới. Không sửa assertion/baseline để che các lỗi này.

Hai câu hỏi mở rộng content/manifest chưa có trả lời; thời gian chờ không được coi là phê duyệt. Không có file mới ngoài scope hoặc patch manifest nào được áp dụng.

## A0 — đầu vào và bảo vệ

Đã đọc CLAUDE.md, KNOWLEDGE.md phần testing/release/text, primer, TEXT_RULE qua MAC_ATTACH, inputs.json, RGBUILD report/review và các báo cáo RG1/RG4a/RG4b/RG4d/RG4e/TXP2b/TXP2c. Historical RG4b-FOLLOWUP được đọc; các thay đổi school/uppercase được đối chiếu thật bằng LM trace bên dưới. Điều kiện admission dùng nội dung file; không giả lập merge-log/history box.

- 14/14 REQUIRES PASS trước sửa: E/requires.json. Các cờ noibo vẫn false; sync false. ASSETS_SHA vẫn đúng `0120be106238e95d8db230ce960061a1defa15ec`.
- SHA256SUMS của pack/idx/rev/snapshot/verification PASS; pin/tree đúng; **2.798 entries**, toàn bộ blob/type/size có mặt. E/assets-verified.json, assets-verify.log. Chỉ dùng alternate object database được chỉ định, không chép pack.
- Audio closure 2.483 object **SKIPPED theo chỉ dẫn Mac**, vì không có RGCLEAN-audio. Audio/asset pins và content giữ nguyên so với BASE.
- 2.901 protected file hashes không đổi trong trial và sau revert. Checker/build tools, manifest, rules, flags, assets, KNOWLEDGE, facade, residency, RING/AO và traffic/harness không được sửa. E/protected-base.json, pin-census.json.
- Full audit không short-circuit: **626 file/SHA-256 pairs mỗi cây**, 28 stale trên BASE và 28 trên trial, **new stale = 0**. Đủ **76 residency source pins**, tất cả khớp. E/full-pin-audit.json có từng entry, kể cả stale sẵn; không dùng một lỗi mapdata để bỏ qua pin còn lại. Derived aggregate scalar hashes không bị giả làm individual-file pins.

## A1 — planner thật, giữ duplicate và toàn bộ lỗi

Clone attachment vào E/rgclean2r_gate.test.mjs; chỉ thay oracle plan bằng deepEqual của toàn mảng sorted với đúng bốn diagnostics RG1. Flag assertions giữ nguyên. E/gate-oracle-controls.log: clean multiset PASS, 13 mutation remove/duplicate/change/add đều bị từ chối.

| Cây | phocang errors/source-context | haiphong3d errors/source-context | Gate |
|---|---:|---:|---|
| BASE | 44 / 43 | 44 / 43 | RED đúng source assertions; flags PASS |
| Trial `e03f0019d` | 6 / 4 | 6 / 4 | RED; flags PASS |
| RELEASE `06ac43afe` | 6 / 4 | 6 / 4 | RED; flags PASS |

BASE thêm đúng sampler import ngoài 43 rows. Trial/release còn nguyên bốn facade rows, thêm một aggregate policy finding và một sampler import finding. Raw multiset: removed 40, added 2; riêng source-context removed 39, added 0. Hai project bằng nhau từng raw duplicate; trial và release cũng bằng nhau.

```json
[
  "js/facade_atlas.js:417:16: source-context: Unresolved member t",
  "js/facade_atlas.js:417:64: source-context: Unresolved member t",
  "js/facade_atlas.js:1207:26: source-context: Unresolved member t",
  "js/facade_atlas.js:1207:26: source-context: Unresolved member t",
  "js/interior/special/kit.js: 4 chữ MỚI giống chữ biển hiệu nhưng KHÔNG phải từ chung: 'Lịch diễn' | 'Đêm nhạc' | 'Tạm đóng' | 'Giai điệu phố cảng' — biển hiệu chỉ dùng TỪ CHUNG theo loại (tools/pano_loop/sign_generic.mjs), không tên cửa hàng/người thật. Nếu là từ chung/khẩu hiệu/địa danh công cộng: thêm vào tools/pages_manifest.json \"signTextAllowed\".",
  "js/gfx/caps.js → ./sampler_budget.json (js/gfx/sampler_budget.json) không có trong bản dựng"
]
```

Raw arrays: E/base/plan_*.json, final-trial/plan_*.json, release/plan_*.json. `trial/` là lượt gọi HEAD trước khi commit thành công, SHA vẫn BASE; không dùng làm candidate evidence. `candidate-committed/` là checkpoint 0ca8, không phải trial cuối.

## 43-row census — 39 thử sửa, 4 hoãn

“Cleared” dưới đây chỉ nói diagnostic source-context trong **trial bị bác**; không phải sửa giữ lại. E/per-row-evidence.json giữ đầy đủ diagnostic, occurrence, SHA-256 nguồn, owner và errors; duplicate không bị gộp.

| # | Owner | BASE line:column | Trial / kết luận |
|---|---|---|---|
| 1 | RG4d | `js/cellsink.js:163:128` | Tập 391 chuỗi đầy đủ; painter hữu hạn, receiver/rest và cleanup; số letterless qua UiText. Source-context cleared trong trial; không giữ. |
| 2 | RG4d | `js/cellsink.js:163:134` | Tập 391 chuỗi đầy đủ; painter hữu hạn, receiver/rest và cleanup; số letterless qua UiText. Source-context cleared trong trial; không giữ. |
| 3 | RG4d | `js/cellsink.js:163:137` | Tập 391 chuỗi đầy đủ; painter hữu hạn, receiver/rest và cleanup; số letterless qua UiText. Source-context cleared trong trial; không giữ. |
| 4 | RG4d | `js/cellsink.js:164:57` | Tập 391 chuỗi đầy đủ; painter hữu hạn, receiver/rest và cleanup; số letterless qua UiText. Source-context cleared trong trial; không giữ. |
| 5 | RG4d | `js/cellsink.js:164:63` | Tập 391 chuỗi đầy đủ; painter hữu hạn, receiver/rest và cleanup; số letterless qua UiText. Source-context cleared trong trial; không giữ. |
| 6 | RG4d | `js/cellsink.js:164:85` | Tập 391 chuỗi đầy đủ; painter hữu hạn, receiver/rest và cleanup; số letterless qua UiText. Source-context cleared trong trial; không giữ. |
| 7 | RG4d | `js/interior/special/chosat.js:118:151` | Tách label/UV khỏi hình học, giữ công thức chiều rộng. Source-context cleared trong trial; không giữ. |
| 8 | RG4d | `js/interior/special/kit.js:80:42` | Dòng literal hữu hạn / uiSlice cho UiText; còn finding policy mới. Source-context cleared trong trial; không giữ. |
| 9 | RG4d | `js/interior/special/nhahat.js:45:88` | Tách ROW_LETTERS/LOBBY_TEXT khỏi hình học và style. Source-context cleared trong trial; không giữ. |
| 10 | RG4d | `js/interior/special/nhahat.js:84:37` | Tách ROW_LETTERS/LOBBY_TEXT khỏi hình học và style. Source-context cleared trong trial; không giữ. |
| 11 | RG4d | `js/interior/special/nhahat.js:84:72` | Tách ROW_LETTERS/LOBBY_TEXT khỏi hình học và style. Source-context cleared trong trial; không giữ. |
| 12 | RG4d | `js/interior/special/nhahat.js:84:86` | Tách ROW_LETTERS/LOBBY_TEXT khỏi hình học và style. Source-context cleared trong trial; không giữ. |
| 13 | RG4d | `js/interior/special/nhahat.js:84:102` | Tách ROW_LETTERS/LOBBY_TEXT khỏi hình học và style. Source-context cleared trong trial; không giữ. |
| 14 | RG4d | `js/ui/tour-postcard.js:71:164` | Stamp UiText giữ số thập phân hợp lệ; moderation/caption không đổi. Source-context cleared trong trial; không giữ. |
| 15 | RG4d | `js/ui/tour-postcard.js:83:13` | Stamp UiText giữ số thập phân hợp lệ; moderation/caption không đổi. Source-context cleared trong trial; không giữ. |
| 16 | RG1 | `js/facade_atlas.js:417:16` | Hoãn RG1; byte-identical. |
| 17 | RG1 | `js/facade_atlas.js:417:64` | Hoãn RG1; byte-identical. |
| 18 | RG1 | `js/facade_atlas.js:1207:26` | Hoãn RG1; byte-identical. |
| 19 | RG1 | `js/facade_atlas.js:1207:26` | Hoãn RG1; byte-identical. |
| 20 | RG4a | `js/jobs4/port/pilot.js:215:82` | disc={d}, số nguyên an toàn, drawMap giữ nguyên hình học. Source-context cleared trong trial; không giữ. |
| 21 | RG4a | `js/jobs4/port/pilot.js:289:84` | disc={d}, số nguyên an toàn, drawMap giữ nguyên hình học. Source-context cleared trong trial; không giữ. |
| 22 | RG4a | `js/jobs4/port/pilot_props.js:223:163` | N literal; số UiText cho stroke và fill. Source-context cleared trong trial; không giữ. |
| 23 | RG4a | `js/jobs4/port/pilot_props.js:223:244` | N literal; số UiText cho stroke và fill. Source-context cleared trong trial; không giữ. |
| 24 | RG4a | `js/jobs4/transport/route_sheet.js:42:247` | Ordinal i+1 qua mẫu disc và UiText. Source-context cleared trong trial; không giữ. |
| 25 | RG4a | `js/life2.js:52:295` | Count qua disc; đăng ký khi painter thực sự chạy. Source-context cleared trong trial; không giữ. |
| 26 | RG4b | `js/lm/buudien.js:93:52` | Code point literal frozen; advances/arc không đổi. Source-context cleared trong trial; không giữ. |
| 27 | RG4b | `js/lm/buudien.js:94:41` | Code point literal frozen; advances/arc không đổi. Source-context cleared trong trial; không giữ. |
| 28 | RG4b | `js/lm/bvviettiep.js:118:309` | Literal uppercase NFC bằng kết quả cũ; còn debt i18n mới. Source-context cleared trong trial; không giữ. |
| 29 | RG4b | `js/lm/general_compound.js:158:69` | Ba literal scenery, giữ cache vật liệu dùng chung và mapping ID. Source-context cleared trong trial; không giữ. |
| 30 | RG4b | `js/lm/kit.js:298:16` | Các literal signMaterial/templeAtlas hữu hạn, sub rỗng giữ nguyên. Source-context cleared trong trial; không giữ. |
| 31 | RG4b | `js/lm/kit.js:299:71` | Các literal signMaterial/templeAtlas hữu hạn, sub rỗng giữ nguyên. Source-context cleared trong trial; không giữ. |
| 32 | RG4b | `js/lm/kit.js:1347:16` | Các literal signMaterial/templeAtlas hữu hạn, sub rỗng giữ nguyên. Source-context cleared trong trial; không giữ. |
| 33 | RG4b | `js/lm/kit.js:1348:78` | Các literal signMaterial/templeAtlas hữu hạn, sub rỗng giữ nguyên. Source-context cleared trong trial; không giữ. |
| 34 | RG4b | `js/lm/rap78.js:74:34` | Options literal ngày/đêm, giữ map emissive. Source-context cleared trong trial; không giữ. |
| 35 | RG4b | `js/lm/rap78.js:76:40` | Options literal ngày/đêm, giữ map emissive. Source-context cleared trong trial; không giữ. |
| 36 | RG4b | `js/lm/rap78.js:89:46` | Options literal ngày/đêm, giữ map emissive. Source-context cleared trong trial; không giữ. |
| 37 | RG4b | `js/lm/school_kit.js:175:23` | Hai cặp tên/subtitle và style literal theo school ID. Source-context cleared trong trial; không giữ. |
| 38 | RG4b | `js/lm/school_kit.js:175:38` | Hai cặp tên/subtitle và style literal theo school ID. Source-context cleared trong trial; không giữ. |
| 39 | RG4b | `js/lm/ubnd.js:204:37` | Title/subtitle VI/EN và style literal. Source-context cleared trong trial; không giữ. |
| 40 | RG4e | `js/v2/street_events.js:119:60` | Count UiText; labelRef không đổi. Source-context cleared trong trial; không giữ. |
| 41 | RG4e | `js/v2/street_events.js:190:29` | Count UiText; labelRef không đổi. Source-context cleared trong trial; không giữ. |
| 42 | RG4e | `js/world_labels.js:276:16` | UiText entry/slice/repaint; thử nghiệm legacy bị bác vì boot/API và provenance. Source-context cleared trong trial; không giữ. |
| 43 | RG4e | `js/world_labels.js:379:15` | UiText entry/slice/repaint; thử nghiệm legacy bị bác vì boot/API và provenance. Source-context cleared trong trial; không giữ. |

## Chứng cứ parity và negative controls

- **SENS1:** không có generator qua rg tools/ (`sens-generator-search.json`, exit 1/no hits). Chỉ cập nhật đúng hai SHA trong trial, sau khi có **28 pilot cases** khớp toàn bộ text/style/paint trace, geometry trước/sau và RNG draw order. E/pilot-parity.json, pilot-base.json, pilot-candidate.json; case-array SHA `52bffbc67eb54b5cae778fe30d7708bbbf821b8a75f2b495ef8ea2d8c278ec6d`.
- pilot.js: `716fadd7785f051c43ffca907947e2b4bb45b5b3fce873ebfa029834eb816a26` → `03d4f6fa1750eba8200a1b42a9029afa2a919447808a4b262e7eb986a67e1d24`; pilot_props.js: `43ef6e81224dbd8676eab4a09ea3490313dccea7a0584ba96d6048bdb7d2fb8f` → `ea239f0078b6d3acb852df768e70a716a469edf0bcd68c71f598a8eef9eb03dc`. Mọi dòng fixture khác, test SENS1 và negative control giữ nguyên. SENS1 cuối trial **9/9 PASS**; hai SHA đã được restore cùng code.
- **LM:** tám builder × T1/T3, **16/16** so sánh exact paint/style, toàn bộ buffer fields, metadata và RNG sequence khớp BASE. Bao gồm school pair và hospital uppercase bị revert ở RG4b. E/lm-parity.json và lm-{base,candidate}-t{1,3}.json. Không kết luận GPU/perf từ dữ liệu này.
- **RG4d historical paint:** full 8.028 operations / 19 sections khớp fixture bất biến, SHA `808a5705e8ecc8c8480e2c4a58551b7d19e46c1002b28be850f61cb49973fb13`. Lỗi collapse newline của trial đầu đã sửa; không đổi fixture/hash. E/paint-fixture-current.log.
- **E-only controls:** canvas-controls-final2.log **3/3 PASS**: 0/1/9/MAX_SAFE_INTEGER, NaN/Infinity/fraction/coercion, actual cellsink borrowed receiver/rest, proxy recorder, metadata, cleanup on throw, unknown/brand không được paint nguyên bản. Actual source functions được lấy từ AST, không dùng painter giả để thay sản phẩm.
- **RG/CIFIX:** final trial plain Node **46 pass / 1 fail**, không skip; case hỏng là strict eighteen-source gate do policy mới. Các CIFIX76 unknown-text/brand/geometry controls và bốn CIFIX78 controls chạy; OPSQ và CIFIX78 file nguyên byte. E/oracles-final-trial.log. Giữ discovery prefix/globals của CIFIX78, không có dropUnknown/error exception filter.
- **New fails-on-base:** E/repair_regression.test.mjs tự nạp register đầu tiên, cùng build-equivalent provider và public-place sources. BASE **0 pass / 18 fail**, đúng assertion source errors; trial **17 pass / 1 fail**, đúng policy. Không phải thiếu module/export/syntax hay skip. Existing rg4d test cũng có regression all-eighteen trong trial; không xuất test đỏ sau revert.

## A2/A3 — flag rehearsal

Owner citations của original spec: SPEC_RGCLEAN:13 (release bật NQ/SCHOOLS/v2, sync tắt); V2DEFRF:12 và CUT_REL1711:77 (noibo defaults tắt, v2 pin diễn tập). Không tạo test-only environment switch.

Năm test dùng literal truth columns độc lập cho off/on; không lấy resolver làm expected. Costume default+saved hs theo bảng null/nq_hs; NQ bootstrap giữ exact import/install/sync OFF; sync-only =1 theo NQ default; historical schoolpack default=false riêng live; SCHOOLS missing/invalid/throwing theo default, giữ first-duplicate và no-global-side-effect.

| Cây | Lệnh A3 (register, concurrency 1, 900s) | Kết quả |
|---|---|---|
| Candidate default-off | năm file FLAG-PIN trong spec | 52 pass / 0 fail / 0 skip |
| Detached RELEASE on/on/on, sync off | cùng năm file, không test env switch | 52 pass / 0 fail / 0 skip |

E/flags-candidate.log, flags-release.log. Diff RELEASE-candidate đúng `js/nq/flag.js`, `js/schools/flag.js`, `js/v2/flag.js`, `tests/v2/v2def_flag.test.mjs`; bốn dòng, không export. API Board v1, Activities tabs và fishing/kite split không bị rename hoặc thay gameplay trong trial; toàn bộ sản phẩm hiện đã restore BASE.

## A4 — selected regression và BASE replays

SELECTOR_FULL_SKIPPED: fixture SENS1 được **62 tests** đọc (>40); spec cấm full suite. Dùng selector graph gốc cho từng changed file, reach/modes cho fixture kích hoạt FULL, hợp regression list được yêu cầu: 743 seed test files. CLI --files-from reselect thành **775/1806**, full=no; không ép full hoặc xóa test khỏi tập. E/selection-preview.json, selection-reduced.json, selected-tests.txt và selector-candidate.log.

Lệnh thực:

```sh
HPW_NO_DEPLOY=1 timeout -k 5s 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 4c7460a296cdc080041a2ef8400ea7c9326e6a21 --files-from /Users/macstudio/hp-world-work/jobs-out/RGCLEAN2RF/selected-tests.txt --run --no-cache --concurrency 4 --test-timeout 180000
```

```text
TEST_SELECT pass=8881 fail=83 files=775 ms=2369661 skip=34
```

Selector đã chờ slot rồi chạy; chờ slot không được tính là lỗi. Không có TEST_SELECT_DARWIN_SKIP trong lượt này. Browser tests đã có được chọn vẫn chạy headless theo runner. Đây là **development-trial run**, không phải acceptance xanh đã seal: sửa life2 đăng ký lazy diễn ra sau nhóm root; rerun bốn fixture cho **37/38 PASS**, còn F6 thiếu binding. Không che post-measure edit hoặc dùng số selector để tuyên bố FINAL PASS.

| Nhóm | pass | fail | skip |
|---|---:|---:|---:|
| root/net + serial | 1900 | 51 | 14 |
| v2 | 3267 | 22 | 2 |
| pages/plain | 407 | 4 | 1 |
| other | 1213 | 2 | 12 |
| server | 2094 | 4 | 5 |

29 failed files, từng kết luận không miễn theo filename:

| File | Đối chứng / phân loại |
|---|---|
| `server/test/i1a_economy.test.js` | BASE cùng ENOENT /work; base/env. |
| `server/test/i1e_internal.test.js` | BASE cùng /proc/self/task/<PID>/children; base/env. |
| `server/test/nx140_gateway_seq_fuzz.test.js` | BASE cũng hỏng canary/RSS; BASE còn thêm một case. Không quy toàn bộ payload là identical. |
| `tests/a10_lm_night.test.mjs` | Frozen geometry hash hỏng giống BASE; LM differential riêng khớp. |
| `tests/a18_labels.test.mjs` | Mới: legacy captain và long raw input bị từ chối; BASE xanh. |
| `tests/act_style_b_hobby.test.mjs` | Lỗi đăng ký global trong trial; đã sửa, 14/14 đạt riêng. |
| `tests/gfx_xb10ardy_street.test.mjs` | Selected EADDRINUSE ở port fixture cố định 18270; BASE replay xanh. Không có identical waiver. |
| `tests/gfx_xb2c_health_world_t1.test.mjs` | BASE cũng đỏ với asset/health; payload khác, chưa khép comparison. |
| `tests/gfx_xb2c_health_world_t3.test.mjs` | BASE cũng đỏ với asset/health; payload khác, chưa khép comparison. |
| `tests/gfx_xb5bsl_slices.test.mjs` | Frozen dispatch tape SHA cùng BASE. |
| `tests/i18n/nx131_js_scan.test.mjs` | Mới: inventory/baseline i18n; BASE xanh. |
| `tests/j12aFF_directory.test.mjs` | Các lỗi global binding được sửa; nằm trong rerun 38/37. |
| `tests/j12aF_integration.test.mjs` | Còn F6: VM bỏ imports và thiếu contentTable; không sửa fixture ngoài scope. |
| `tests/j12a_kite_hook.test.mjs` | Các lỗi global binding được sửa; nằm trong rerun 38/37. |
| `tests/lm/nx126_bvviettiep.test.mjs` | Mới: uppercase literal unpaired-vietnamese; BASE xanh. |
| `tests/net/nx77_traffic_fixture_isolation.test.mjs` | NX188 ps sampling: selected đỏ, BASE replay xanh; không nhận identical waiver. |
| `tests/nx20_hermetic_inputs.test.mjs` | G5b sai số arm64 1 ULP tái hiện BASE. |
| `tests/nx86_mackit_negative_fixture.test.mjs` | Supervisor Linux /proc/prctl tái hiện BASE. |
| `tests/pages/build_pages.test.mjs` | BASE đã đỏ hai public-plan assertions; raw arrays 44 và 6 khác nhau, không waive lỗi mới. |
| `tests/pages/glb_parts.test.mjs` | BASE đã đỏ public-plan assertion; raw arrays khác, không waive lỗi mới. |
| `tests/pages/rg4d_ui_text.test.mjs` | Test mới strict [] hỏng ở bốn policy word; trial chịu trách nhiệm. |
| `tests/v2/fixtures/nxjc/rendered.test.mjs` | BASE replay không hỏng cùng case; chưa có identical waiver. |
| `tests/v2/i1e_activation.test.mjs` | /proc tái hiện BASE; xem ghi chú cleanup/replay chưa khép đầy đủ. |
| `tests/v2/i1e_proof.test.mjs` | BASE replay không hỏng cùng case; chưa có identical waiver. |
| `tests/v2/nx07_migration_scope.test.mjs` | Linux supervisor tái hiện BASE; giữ transcript/assertions. |
| `tests/v2/nx08_phone_contract.test.mjs` | Linux fixture/bootstrap tái hiện BASE; giữ transcript/assertions. |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | Linux lifetime/supervisor tái hiện BASE; không miễn theo filename. |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | Linux fixture/ownership tái hiện BASE; không miễn theo filename. |
| `tests/world1_ridge_dragons.test.mjs` | Frozen Chùa buffer hash cùng BASE. |

BASE replays hoàn tất các nhóm dưới, cùng loader/concurrency và per-test deadline, chỉ các file/case hỏng; không chạy full suite:

| Evidence | tests | pass | fail | skip | giây |
|---|---:|---:|---:|---:|---:|
| root-base.log | 128 | 117 | 11 | 0 | 130.337 |
| v2-base.log | 26 | 8 | 18 | 0 | 264.916 |
| i1e-base.log | 11 | 10 | 1 | 0 | 25.328 |
| pages-base.log | 44 | 41 | 3 | 0 | 282.649 |
| other-base.log | 18 | 18 | 0 | 0 | 28.095 |
| server-base.log | 17 | 12 | 5 | 0 | 50.252 |

Tổng elapsed các replay này 781.577s < 1.800s. Chỉ chuẩn hóa đường dẫn checkout/temp, timing và PID khi so payload; giữ actual/expected/hash. Root comparison thận trọng: 50 located candidate failures, 10 có cùng tên hỏng trên BASE, 6 payload khớp dưới normalizer hiện có (root-failure-comparison.json). Các comparison khác chưa khép giữ rõ là chưa khép; không lấy “BASE cũng đỏ” để bỏ lỗi mới. Thất bại của deliverable không dựa riêng vào base/env.

I1e Linux /proc fixture làm Node không thoát. Hai timer PID của selector được dừng riêng sau khi recheck start identity, ancestry tới own deadline/shell và cwd; E/owned-signals.jsonl. Replay BASE thêm owned-temp preload và cleanup sau timeout của test, giữ nguyên assertions. Controller candidate bỏ lỡ PID file đã bị t.after xóa rồi timeout; lượt replay đó không hoàn tất và không dùng làm PASS/equality claim. Bốn PID reparented 2194/2217/4883/4905 sau đó không còn tồn tại khi kiểm bằng ps, **không gửi thêm signal**; E/unclosed-owned-replay.json là `[]`. Không nhận phê duyệt ngầm từ câu hỏi cleanup đã hết cần.

A4 RELEASE --run không thực hiện lại sau khi A1/A5 đã bác candidate; chỉ A3 RELEASE và gate RELEASE được chạy. Đây là gap rõ ràng, không thể GO.

## A5/A6 — brand, diagnostic, scope và cleanup

- Brand candidate: CLI header 0 hit/77 allowed/0 stale nhưng content **2 hits/39 files** ở jobs_service JSON vừa đăng ký; exit 1. BASE: content **0/36**, exit 0. Không sửa ci_brand_grep hoặc content để giảm finding. E/brand.log, brand-base.log.
- waterbfs: exit 0. E/waterbfs.log.
- Loopback server riêng, port 0/ephemeral, assets từ Git pin và checkout, không network fetch. `node tools/diag.mjs --port <allocated> --software --quality lite`: candidate (corrected binary server) exit 1 vì 300s không có __hp; BASE exit 0, **0 JS errors**, tier 1 / SwiftShader, hpReady 19253ms, Start 35573ms. Đây là regression trial, không gọi base/env. Server đầu đọc binary thiếu encoding:null không dùng làm valid evidence; runner được sửa, rerun vẫn đỏ. E/diag-candidate-corrected.log, diag-base.log, diag-result-base.json. Không có claim GPU/perf từ software.
- Syntax **28/28 PASS**, diff --check sạch tại trial; source scope đúng WRITE_SET + hai extension, không generated hand edits hoặc oracle ngoài scope. Toàn bộ trial đã revert, không ship code/test đỏ hoặc cờ release. Không đổi cảnh/traffic/RNG nhằm qua gate. TRJAM: N/A text-only; docs/TRJAMDEN và traffic/harness/input bytes nguyên vẹn.
- Temporary detached worktree đã gỡ sau khi các BASE replay kết thúc và lsof không thấy cwd process trong nó/server. Các diag server riêng đóng; không free port hoặc signal process job khác theo tên/port/SHA.

### Sự cố cleanup cần ghi nhận

Sau khi gỡ worktree riêng, tôi đã chạy `git worktree prune --expire now` từ checkout. Lệnh này rộng hơn quy tắc chỉ cleanup job của chủ máy vì thao tác metadata ở Git common directory. Nó không in output; không có snapshot trước/sau để xác minh tác động lên stale metadata của job khác. Không khẳng định shared metadata không đổi. Đây là lỗi thao tác của lượt này, không che dưới Incidental.

## Test oracles updated

Không có oracle ngoài WRITE_SET nào được sửa, và không có test/oracle change nào được giữ sau revert. Trong trial, năm FLAG-PIN được đổi từ fixed-off expectations sang literal off/on truth tables; rg4d residual counts 1/5/2 thành exact []; rg4e exceptions thành exact []; CIFIX76 dropUnknown được thay bằng unknown-text/brand/geometry mutations thật. Tất cả thuộc WRITE_SET gốc, theo Task 2/3; historical fixtures, SENS1 test/negative control, OPSQ và CIFIX78 giữ nguyên. Không dùng ngoại lệ của host để nới i18n, manifest hay VM assertions.

## Incidental

Không có incidental source/count/registry edits. Thay fixture SENS1 đúng hai giá trị chỉ có trong trial được phép; cả hai đã restore. Giao chỉ docs/RGCLEAN2R_REPORT.md; không sửa KNOWLEDGE. Không push, deploy, restart server có sẵn, cài dependencies, tải mạng, đọc/copy credential homes hoặc dùng child agents.

## Self-review và bài học

E/self_review.md đối chiếu A0–A5, contracts/Provides/scope và các log. Provides: none. A0 và parity/pin controls đạt; A1/A3 affected witnesses/A4 seal/A5 không đạt. Admission không có candidate hợp lệ nên thực hiện đúng REVERTED / NO_CANDIDATE.

- Di chuyển JSON phải kiểm cả HARD_DENY và include globs bằng selectFiles/planBuild commit thật.
- Policy cho phrase đầy đủ không tự cấp phép từng dòng; content migration cần scope nguồn dữ liệu, không moderator cho authored literals.
- UiText numeric imports cần fixture VM binding tương ứng; tránh chữa bằng test-only runtime switch hoặc xóa assertion.
- Ghi ownership/PID từ lúc spawn, giữ watchdog sống tới cleanup; không dùng shared worktree prune cho cleanup một job.

STATUS: NO-GO: sampler JSON vẫn ngoài manifest chỉ đọc; text/legacy/fixture gates chưa đạt; trial đã hoàn nguyên
