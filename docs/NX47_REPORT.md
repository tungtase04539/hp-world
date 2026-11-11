# NX47 / NXNb — layout sheet là provenance nguồn

NXNb là alias dispatch của NX47 (PLAN_NEXT4), theo APPROACH_NXN. BASE hộp: `641f7638d911338b48789372ddcc4abe45d52cc5`; commit triển khai: `a2f8b7043a4db13072aac7a36a814f5798048832`. Không có object noibo `0ed513bc29` trong hộp một snapshot; admission và đầu vào đính kèm được kiểm lại trên BASE thực tế, log gates do host xử lý.

G3 bỏ `layoutSvg` khỏi năm job phát hành, giữ nguyên thứ tự các trường còn lại, thay từng whole-job pointer bằng pointer từng trường tại đúng vị trí cũ. `source.layoutSheets[id]` lưu đường dẫn `D5/`, SHA-256 raw byte, `shipping:false` và pointer trường nguồn. SVG đọc ngoài JSON helper/`source.files`; manifest thiếu, hash khác hoặc file thiếu đều bị từ chối. G6 spread `rest` sau khi tách `layoutSvg`, vẫn tạo `layout` từ `authored.layoutSvg`; D5 provenance, hash, reference PNG, thứ tự đọc, assetCopies và runtime projection giữ nguyên.

Phạm vi chạm đúng hai generator, ba output, ba hash literal được cho phép trong hai fixture, test mới và báo cáo này. Không đổi runtime/server, nguồn thiết kế/manifest, service ESM, fish_river, scanner/baseline/pin phát hành, assets, deps hoặc KNOWLEDGE. Không có art mới. Không checkout/reset/rebase/amend/push/deploy.

## Nguồn, consumer và bảo toàn

`verify-inputs-before.log` và `verify-inputs-after.log`: 96/96; requires BASE: 45/45. Dùng nguyên g3/design với SOURCE_MANIFEST cha; g6 là pack đầy đủ 66 tệp, SPEC/COMMON lịch sử chỉ là input hash, không chạy instruction/check script của pack. Không sửa manifest.

| Nguồn | SHA-256 |
|---|---|
| G3 SOURCE_MANIFEST | `0dfb0a2281e406d781be53ffebbe075671a7bba6e0bbb2eae8bcb4637964df6f` |
| G6 SOURCE_INDEX | `8c4828f1c54d8531ff6c3820970f0672a75a4a354da0cf67f8a7331a134d7edb` |
| G6 SHA256SUMS | `6f3f0dc710386d77f3cb5d39cfb0c98352b1bda49c86051a4fe8f223a5c5366e` |

Đọc 26 importer trực tiếp trong inventory và các importer nội bộ port/service, theo alias `D`, `design`, spread, destructuring, enumeration và truy cập động. `D.jobs.boc_xep.ranks`, camera/controls của bốc xếp/hàn và groupPlay tàu kéo là dữ liệu hoạt động; không thấy consumer tải hoặc dùng layout sheet. `designCheck` so với design hiện hành là version guard, không consumer sheet. Whole-design spread ở crane physics đi vào helper chỉ đọc tuning. Dynamic JSON loaders có danh sách tên tường minh, không chứa jobs_port/jobs_service. SERVICE_DESIGN đã là projection từng trường, provenance D5 trong sources giữ nguyên. Bằng chứng đọc: `consumer-review.md`, `design-imports.txt`, `consumer-accesses.txt`, `consumer-dynamic-audit.txt`, `consumer-remaining-reads.txt`, `dynamic-json-loaders.txt`. Không coi grep vắng literal là toàn bộ chứng minh.

`generator-base-roundtrip.json`: trước sửa, G3 2/2 và G6 32/32 tái tạo đúng BASE hai lần. `projection-and-roundtrip.json`: sau sửa sinh hai lần, so toàn bộ 31 output G6 khác với `git show BASE:<file>` trước ghi; chỉ ghi hai output G3 và jobs_service lấy từ G6 Map, không chạy CLI G6 write-all. `strict-projection.json`: cả JSON và decoded ESM bằng BASE sau khi chỉ bỏ jobs.*.layoutSvg, whole/per-field job pointers và source.layoutSheets; service chỉ bỏ rows[].layoutSvg. Mọi trường còn lại, top-level keys và thứ tự giữ nguyên; thứ tự 282 pointer đúng chèn tại vị trí cũ. Tất cả pointer resolve bằng dữ liệu nguồn. Controls, layout element coordinates, camera, tolerance, beats, số owner, budgets, props, vehicles, groups, ranks, bow-eye và clock không đổi.

`task-parity-comparison.json`: 76 task trên 10 plugin, seed số/chuỗi và mọi rank hợp lệ (nghệ sĩ chỉ hai rank), task hash và minDuration bằng BASE. Đây là kiểm tra logic Node, không phải render/performance.

| Tệp | BASE SHA-256 | HEAD SHA-256 | Byte |
|---|---|---|---|
| `tools/v2/gen_g3_design.mjs` | `e439fe7e346b859735151aaf9596631cb48e59be681df8d228f9a5bfd7859445` | `96e169cc748342b1ca2157a70adc036e279cb84df25218b72de45df878fafe48` | 13970 → 14694 |
| `tools/v2/gen_g6_design.mjs` | `9e0ad0624adade22843bd283bb9e96dd7461e22b263205530fbf165b8c7f317a` | `b256327d02840fe2ce8182a6e33985b73fab57249ccc8b4b9498d7afb798a24b` | 31892 → 31933 |
| `content/v2/jobs_port.json` | `153f2d0021df3cefc1435d6caa5e150ffc4bb0b74505e059d9cda17cdd856af5` | `251f3731ca292d38d01283560709c99bcbf4eabf1b76d02aef0379ac3c066466` | 174540 → 186579 |
| `js/shared/v2/jobs/port/design.js` | `a7fe5833de85c7223c17a5ecad751f4666fd7ff06667c211bdfed3ff33dd2b21` | `95ddf0feb43e6911e48525fab305ae8f377343f4d7de163bcffcce84ca681b86` | 174696 → 186735 |
| `content/v2/jobs_service.json` | `42106d16342d4ee59459d1d8e606b19b2d1c273b57c0e9c06dbbd1f9be57bc05` | `f96b65062fae0936fba3715488a59424c80b1a25365d0ac16ab44d82892cb0ae` | 230270 → 230013 |
| `js/shared/v2/jobs/service/design.js` | `b1246959630bca1c0a39e7a2dfed0d40d02b6a3420c569393802962cedb08ff1` | `b1246959630bca1c0a39e7a2dfed0d40d02b6a3420c569393802962cedb08ff1` | 88300 → 88300 |
| `content/v2/fish_river.json` | `322656b07b1bcd407ee10d34827a8dd37709acfc7387f31c70af77ec3d02f2a3` | `322656b07b1bcd407ee10d34827a8dd37709acfc7387f31c70af77ec3d02f2a3` | 45675 → 45675 |

Hash file dùng byte LF hiện tại. `repin-proof.json` và `final-pins-and-scope.json` xác nhận SHA-256 LF thực của jobs_port/port design bằng đúng ba literal mới, diff hai fixture chỉ thay đúng ba literal; helper historical giữ nguyên từng byte. Source SHA dưới đây dùng raw SVG, không chuẩn hoá newline.

| Owner | Sheet | SHA-256 raw |
|---|---|---|
| G3 | `boc_xep` | `bd7436ca95ce4201a2794e7c7565e6ad4c5465ca88c64dcddfc32ee1679465dc` |
| G3 | `lai_cau` | `5ad237f39e65410872847b5f9036007e4ba2ee6354259e3242567429ab439d13` |
| G3 | `hoa_tieu` | `8672fb934ea1bb036ecb87c05195fd31a78e4f47d396aafd6e81862bf1e83a81` |
| G3 | `tho_han` | `afde6dfb281a5b3def5eb9f9c3543e68aecd0ddf6c0d5765268b629c5f6cd4f7` |
| G3 | `xe_tai` | `d310408181ed10946bea28e2f094a811b2f2b04ff1ad10f5099ab87e8d185e2b` |
| G6 | `chup_anh` | `63739837f2cdd3eada87c15377f1c704b687b1dff99e9e95cf849b3bb03f50df` |
| G6 | `huong_dan` | `d5f43afd5a986b97d10498bd3606920b6da2c967d4d2949633f5c20f6702d968` |
| G6 | `sua_xe` | `a0101c35a0096806dcc22bbf4bc6a74e5864b71a51c13a2a3745789d8e1f4bb6` |
| G6 | `ban_hang_cho` | `ea5072067de1614859bb91ff0cac4a6300d6ae8025c52d48e37f860963c6a6d7` |
| G6 | `ngu_dan_song` | `6fc5940600bbaadf9651102747512999c5042af76dbda022abf69b0371912a0b` |

`sheet-mapping.json` giữ ánh xạ layoutSvg ban đầu, source D5, hash, shipping và sourcePointer/referencePng. Không chép sheet/reference vào cây phát hành.

## Hồi quy và tham chiếu

Thêm `tests/v2/nx47_layout_provenance.test.mjs` trước production. Bản sao evidence từ git archive của BASE, chỉ overlay test mới; không checkout/reset. Lượt đỏ `regression-base-copy.tap`: 1 đạt/5 assertion trượt, gồm checker phát hiện thật 15 sheet refs (5 port JSON + 5 port ESM + 5 service JSON), không phải lỗi import/môi trường. Ca âm runtime leaf vẫn đạt. `base-copy-proof.json` chứng minh byte BASE/pin nguyên và cùng test overlay. Bản sao không Git chạy filesystem-walk fallback; working tree dùng `git ls-files -z`.

Lượt HEAD `timeout 600s node --test --test-concurrency=1 tests/v2/nx47_layout_provenance.test.mjs`: 6/6, skip=0 (`regression-head.tap`). Test đọc public/I1 manifests trong working tree, compile include nối hai manifest, selectFiles trên tracked paths; text Map chỉ ba output, ESM qua `releaseText(...).check`, rồi gọi checker không đổi. `release-references.json`: BASE missing15 → HEAD0; xoá `assets/v2/d5/service/fresh-leaf.svg` thật khỏi selected paths thì vẫn có đúng một missing từ jobs_service. Test còn kiểm JSON/ESM, provenance D5, per-field pointers, service runtime projection, sinh G3 lặp và từ chối sheet thiếu/hash sai/manifest thiếu bằng input tổng hợp nhỏ. Test commit không đọc attachment, không pin byte job khác và không sao pack G6.

## Kiểm tra

Mọi bằng chứng nằm `/work/evidence/nxnb/`. Node v24.21.0 Linux x64/4 CPU; không HP_G3A_BASE/NX21_HISTORICAL_ROOT. Có server deps đã cấp; root node_modules không có, release helper dùng esbuild toàn cục sẵn. Không cài dependency.

| Lệnh (đều có timeout theo task) | Kết quả / bằng chứng |
|---|---|
| G3 generator `--input /work/attach/NXNb-in/g3/design --check` (300s) | PASS hai output; `g3-check.log` |
| G6 generator `--input /work/attach/NXNb-in/g6 --check` (300s) | PASS 32 output; `g6-check.log` |
| `G3A_DESIGN_INPUT=... timeout 300s node --test tests/v2/g3a_design.test.mjs` | PASS 3/3, skip0; `g3a-design.tap` |
| `timeout 300s node --test tests/v2/g6a_design.test.mjs tests/v2/g6e_catches.test.mjs` | PASS 18/18, skip0; `g6-design-catches.tap` |
| Bốn test isolation/preservation riêng BASE/HEAD (mỗi lệnh300s) | Cùng failing names và first failure; `failure-comparison.json` |
| `test_select.mjs --base <root> --json` (120s) | full:false, selected504/1261; `test-select-preview.json` |
| `G3A_DESIGN_INPUT=... timeout 1800s node /work/attach/primer/test_select.mjs --base <root> --run` | TIMEOUT exit124 ở NX21, chưa có literal; giữ `test-select-run.log/.exit`. Lặp nguyên selector/full:false với trần7200s để hoàn tất coverage: `TEST_SELECT pass=4174 fail=22 files=504 ms=7104356 skip=41` (exit1; toàn bộ lỗi kế thừa đã đối chiếu BASE) |
| I1 plans BASE/HEAD sau commit (mỗi lệnh1200s) | PASS so identity; `i1-refusal-comparison.json` |
| `timeout 180s node tools/ci_brand_grep.mjs --json` và changed-file scanBrandText | 0 hit mới; `brand-comparison.json` |
| verify inputs/requires/provides/scope | PASS; log tương ứng, requires dùng `--ref BASE` sau repin |
| `timeout 30s git diff --check` và `git diff --stat BASE` | PASS; có kiểm cả diff BASE, untracked theo final-pins-and-scope |
| diag/GPU/world | N/A: chỉ generator/provenance, không đổi thế giới/render |

Lượt bắt buộc bốn test chạy riêng trên cùng môi trường, không preload hay opt-in lịch sử. `g3a_isolation` và `g3c_isolation`: test boundary tương ứng trượt ở `NX21_CRANE_LAYOUT: 390x844 host rectangles predictor clipped outside stage`; NX21 suite giữ cùng 12 failing names (gồm parent/subtest, không phải 12 file). SENS1 chỉ trượt test “ports, cargo jobs, scenery, labels and generated footprints stay identical to the approved base”, first mismatch `js/jobs4/port/crane.js`. Không có failure NX21_DESIGN*, jobs_port.json hay port/design.js. `preservation-drift.json` đối chiếu toàn bộ pin SENS1 cho thấy cùng bảy port-producer hash drift trên BASE/HEAD, first crane.js; không chỉ dừng ở assertion đầu. Chỉ cập nhật literal thiết kế được cho phép để giữ lộ lỗi nền sau đó; không sửa inherited failures.

Ngoài bốn suite bắt buộc, các lỗi đã thấy trong selected run đều được tái hiện theo tên trên BASE: E10 “every pinned Git, host or box input declares its environment contract” vì `tests/npc5/nk1b.test.mjs` có external input chưa gate; XB2a “static isolation: only admitted kit clients, pure workers, brands and allowlist” tại `js/gfx/kits/ao_geometry.js -> js/gfx/kits/dialects.js`; j12b “two generator runs produce byte-identical checked-in outputs” có cùng cặp hash lệch. `selected-early-comparison.json` giữ tên/diagnostic/log hai phía. I1d “online queue: real G8 position and leave command use QueueCard and preserve the UUID” cũng tái hiện BASE tại `assert.ok(row)`, QueueCard null; `base-i1d-queue-same-deps.tap` là lượt có cùng PGlite deps. Lượt BASE đầu thiếu deps được giữ riêng và không dùng làm bằng chứng tương đương.

Selected v2 còn hai test NX34b pin lịch sử: “pinned-base legacy and active transport geometry, materials, handling and sockets are identical excluding UUIDs” và “render builders, legacy physics, street shader sharing and import graph stay byte-identical to pinned base”. Chạy đúng hai tên trên BASE, cùng register/dep/môi trường, tái hiện `Pinned source unavailable: js/v2/vehicle_kit.js` và `missing 60351fe1b63ffe550d243cd8e40ca925f8bc1599:js/vehicles.js`; `nx34b-base-comparison.json`/`base-nx34b-pins.tap`. Không dựng lại object hoặc thay pin. Cả sáu test NX47 cũng đạt trong selected group.

Selected server gặp NX11 “nx11_world_provider: production HTTP boots once, rejects a real duplicate and tears down”. Chạy cùng tên trên BASE với cùng deps tái hiện child G15b REAL HTTP tại `world_v2_http.test.js:118:14`, `2 !== 1`; `nx11-base-comparison.json` và `base-nx11-world-provider.tap`. Wrapper và first child diagnostic đều bằng HEAD, không thay world/runtime ngoài phạm vi.

Lượt bổ sung nguyên lệnh selector với trần7200s đã kết thúc sau7.104.356ms, exit1, full:false và cùng504/1261 tệp. Literal thực: `TEST_SELECT pass=4174 fail=22 files=504 ms=7104356 skip=41`. Không chạy toàn bộ suite. `test-select-complete-summary.json` giữ10 failed files; `selected-final-comparison.json` đối chiếu cả10 với BASE, `selected-all-names-comparison.json` chứng minh đủ20 tên assertion khác nhau đã tái hiện. Số fail22 bao gồm tên trùng ở các suite G3/NX21; không phải22 lỗi mới hoặc22 tệp. Không có tên chưa chứng minh kế thừa. `completed-group-counts.json` và sáu group log gzip giữ số đếm thô; server1178pass/1fail/12skip. Cả sáu test NX47 đạt trong selection. 41 skip là điều kiện test hiện hành, không phải pass đầu vào thiếu; không thêm skip/todo.

Tiêu chí4 vẫn FAIL vì invocation bắt buộc trần1800s đã exit124 trước khi có tổng kết; lượt bổ sung hoàn tất coverage nhưng không biến lần timeout thành PASS. Các assertion kế thừa được giữ nguyên, không sửa test/baseline để làm xanh.

## I1 refusal identity

Gọi nguyên `planI1InternalBuild({commit:BASE})` và `({commit:'HEAD'})` sau commit triển khai, không checkout hay waiver. RawErrors lưu gzip, ba owned shipped path được map qua nguyên `i1RefusalIdentity`. BASE raw4945, HEAD4930 (bao gồm lỗi ngoài việc); owned multiset16 →1, HEAD là subset, hiệu đúng15 reference refusals. Owned JSON không có tolerated baseline rows. Port ESM mất năm ref rows đã tolerated, giữ nguyên một sign row: `messageSha256=c22f3151173ef85faac1ca56d3e70efab0a26c29ecb90b99e2d58fd3e501f01c`. Cả class/path/message hash, số hit1 và token đầu của sign row không đổi. Không thay scanner/manifest/baseline. ASSETS_SHA không có object/fallback và các refusal ngoài ba path không được tuyên bố giải quyết; so raw identity theo phạm vi NX47.

## Ghi chú sổ tay và giới hạn

Layout sheet là chứng cứ thiết kế source-only, không URL runtime: lưu D5-prefixed source/hash/shipping:false và pointer chính xác; không đưa SVG vào G3 source.files JSON-only. Khi loại field nguồn, whole-object pointer không còn biểu diễn dữ liệu đúng nên phải chuyển sang retained-field pointers và giữ thứ tự. Sinh G6 bằng Map + compare-before-write khi chỉ sở hữu một output; không dùng CLI write-all.

`tests/helpers/nx21_port_isolation.mjs` HISTORICAL_DORMANT:137–147 chứa hash giao hàng G3a cũ; audit tại201–202 chỉ opt-in. Nó không đổi và sẽ diverge với bytes generator/design hiện tại theo chủ đích lịch sử; không dùng audit này làm current pin. Chỉ ba literal đã duyệt là current preservation exceptions.

Giữ Activities tabs, Board API v1, fishing/kite hold split, owner numbers và defaults; không chạm file của chúng. Không art, thương hiệu cửa hàng, chữ Việt trong SVG hay emoji mới. Nguồn là thiết kế tự làm đã được duyệt, không suy quyền từ ảnh tham khảo. Không mở game hoặc chạy world/GPU/diag riêng vì không đổi render; test_select tự chạy một số fixture UI bằng Chromium sẵn theo test hiện hành. Không dùng chúng để kết luận world/render/perf. Handbook ghi ở báo cáo thay KNOWLEDGE theo allowlist task.

Kiểm chốt bằng `node /work/evidence/nxnb/final-validation.mjs`: global brand và scanBrandText từng tệp đổi so BASE, provides5/5, scope9/9 kể cả báo cáo mới, inputs96/96, requires45/45 với `--ref BASE`, diff working tree và diff BASE, ba LF literal cùng phạm vi giữ nguyên. Bằng chứng `final-validation.json`, `final-*.log/.exit`, `final-brand-changed.json`, `final-pins-and-scope.json`. Diff/stat và danh sách untracked được lưu; báo cáo được commit riêng với trailer tác giả đúng yêu cầu. Không có phiên bản thiết kế hay runtime khác bị thay.

Lệnh nghiệm thu primer sau commit: `node /work/attach/primer/accept_check.mjs --tag NX47 --spec /in/task.md --report docs/NX47_REPORT.md`; output lưu `accept-check.log/.exit`. Với STATUS PARTIAL, công cụ tự bỏ phần kiểm dành riêng cho GO (gồm chạy lại selector); kết quả đó chỉ là kiểm hình thức báo cáo, không được dùng thay kết quả test hoặc bằng chứng phạm vi đã chạy độc lập. Bản sao BASE/metadata/link dependency dùng tạm cho tái hiện được dọn khỏi evidence sau khi lưu log/hash; chỉ giữ bằng chứng và script có thể kiểm lại từ BASE. `EVIDENCE_INDEX.md` dẫn tới số đo thô; `self_review.md` được ghi cuối cùng sau kiểm tra và commit.

Ma trận nghiệm thu:1 PASS (red thực/green6, refs/negative);2 PASS (hai CLI và21 test nguồn);3 PASS (failure identity và ba LF literal);4 FAIL (trần1800s, coverage bổ sung đủ và lỗi đều BASE);5 PASS (refusal multiset và sign hash);6 PASS (brand/contracts/scope/input/diff);7 hoàn tất bằng báo cáo/commit, nghiệm thu primer và self-review cuối. Không chứng nhận GPU/render hoặc lịch sử Git không có trong hộp.

STATUS: PARTIAL: lượt test_select bắt buộc timeout1800s; lượt bổ sung đủ504 tệp (4174pass/22fail/41skip), mọi lỗi tái hiện trên BASE; triển khai và kiểm trọng tâm đạt.
