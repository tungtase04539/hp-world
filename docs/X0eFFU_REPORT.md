# X0eFFU — kiểm lại KTX2 một lượt (2026-11-06)

Đã xác định nguyên nhân của cả 7 ca RGBA lỗi và ghi tolerance alpha riêng theo hash/mip vào probe, giữ gate 45 dB. Không thay encoder, rules, API runtime, asset hay bản ghi duyệt nguồn. Hai mục chặn xd2-f789/sharp đã có trong snapshot được kiểm lại và bổ sung ràng buộc/test. Không dùng lịch sử Git, mạng, cài dependency, tác tử con hay push.

## Base và bằng chứng

Ba tiền điều kiện nội dung đều có: `VENDOR.json` ghi `v1_50_0_2`, `textures.js` xuất `createTextureSystem`, adapter có `NO_VISUAL_CHECK`. Bản primer được đọc đầu tiên. API `textures.js`/`tex_formats.js`, toàn bộ `tex_rules.json` và vendor được giữ nguyên.

`/work/attach/` chỉ có primer và X0e-in (indexes/listings, encoder, 11 PNG mẫu). Không có `probe.json`, readback hay contacts gốc X0eF. Không suy dựng dữ liệu thô từ các số làm tròn trong báo cáo. Script [reproduce.mjs](/work/evidence/x0effu/reproduce.mjs) dùng hai PNG grille/trim đính kèm, kiểm hash qua ingest, cùng công cụ/rules của snapshot, tạo lại 2 rows / 8 KTX2 đã qua quality gate. [provenance.json](/work/evidence/x0effu/provenance.json) lưu rows/tokens, 88 refusals và số liệu package; [reproduce.log](/work/evidence/x0effu/reproduce.log) lưu kết quả.

Báo cáo base `docs/X0e_REPORT.md` ghi đã chạy Chromium/SwiftShader, đáp ứng điều kiện cho phép chạy lại. Probe mới chạy cùng 5 profile cho hai rows: 20 ca map/profile và 2 ca array, không phải chạy lại toàn bộ 100 ca X0eF. Chỉ một Chromium mỗi lần, không đo hiệu năng. Capture đầu tại `/work/evidence/x0effu/probe.json` và `readbacks/`; bản code cuối tại `/work/evidence/x0effu/final/`.

## RGBA và nguyên nhân alpha

[ktx2_probe_review.mjs](/work/repo/tools/qa/gfx/ktx2_probe_review.mjs) đọc buffer gzip đã lưu, kiểm SHA-256, tính lại RGB/alpha/RGBA, coverage, kiểm kết quả lưu và giải riêng alpha BC7 mode 5. Decoder QA tự viết chỉ hỗ trợ mode 5 không rotation, từ chối định dạng khác; test kiểm endpoint/interpolation, anchor và block không đủ 4×4. Nó không thay decoder/runtime của game.

GPU alpha khớp **từng byte** với alpha giải từ block BC7 trong cả 7 ca lỗi (max delta 0, số pixel lệch 0). So với direct RGBA32, max alpha delta là 39 ở từng ca. **100%** tổng bình phương sai số alpha của từng ca nằm trong block 4×4 có alpha mềm hoặc trộn nhiều giá trị; block hằng toàn 0/toàn 255 không góp sai số. Nguyên nhân là phép xấp xỉ palette alpha khi ETC1S chuyển sang BC7, gồm pixel alpha mềm và pixel alpha cứng lân cận trong block. Không phải premultiply lúc readback: FBO dùng `NoBlending`, alpha association không thay alpha; giả thuyết nhân RGB bằng alpha còn cho RGB PSNR thấp hơn nhiều (13.52–26.20 dB so với RGB thực 49.08–51.91 dB ở các ca lỗi). Không unpremultiply hay đổi phép chấm để che lỗi.

| UID (XD5/) | Profile | Variant/L | RGB dB | Alpha dB | RGBA dB | Coverage lệch % | Gate 45 dB |
|---|---|---|---:|---:|---:|---:|---|
| door_grille_folding_a | T3 | full/0 | 51.905 | 38.753 | 44.185 | 0.317001 | FAIL |
| door_grille_folding_a | T2 | full/0 | 51.905 | 38.753 | 44.185 | 0.317001 | FAIL |
| door_grille_folding_a | T2M | lite/0 | 50.828 | 39.491 | 44.646 | 0.130463 | FAIL |
| door_grille_folding_a | T1 | lite/1 | 49.084 | 39.527 | 44.302 | 0.057983 | FAIL |
| trim_civic | T1 | lite/1 | 51.681 | 38.341 | 43.796 | 0.168991 | FAIL |
| door_grille_folding_a | T0 | lite/1 | 49.084 | 39.527 | 44.302 | 0.057983 | FAIL |
| trim_civic | T0 | lite/2 | 50.387 | 36.650 | 42.152 | 0.119019 | FAIL |

Các số RGBA tái lập đúng X0eF; không gọi các ca này PASS vì RGB tốt. [probe_review.json](/work/evidence/x0effu/probe_review.json) và log của script liệt kê PASS/FAIL cho từng ca, gồm 13 ca map/profile còn lại và 2 array PASS. [probe.annotated.json](/work/evidence/x0effu/probe.annotated.json) giữ kết quả capture đầu, thêm phân tích và `alphaTolerance` có lý do cho từng ca đã đo. Capture cuối tự ghi cùng metadata vào `nodeComparisons`.

Ma trận từng ca map/profile (các UID đều thuộc XD5):

| Profile | grille albedo | grille nrao | trim_civic albedo | trim_civic nrao |
|---|---|---|---|---|
| T3 | FAIL | PASS | PASS | PASS |
| T2 | FAIL | PASS | PASS | PASS |
| T2M | FAIL | PASS | PASS | PASS |
| T1 | FAIL | PASS | FAIL | PASS |
| T0 | FAIL | PASS | FAIL | PASS |

Hai ca T2 array `probe/layer_0` và `probe/layer_1`: **PASS / PASS**. [final/review.json](/work/evidence/x0effu/final/review.json) ghi đủ số đo của 22 ca. [final_summary.json](/work/evidence/x0effu/final_summary.json) xác nhận score/verdict của cả 22 ca không đổi giữa hai capture.

Tolerance chỉ là mô tả có giới hạn, `diagnosticOnly:true`, `waivesRgbaGate:false`, gắn 3 hash KTX2 và 5 cặp variant/mip đã đo (ứng với 7 profile cases). Các giới hạn alpha PSNR/coverage cụ thể ở `docs/gfx/X0e_PIPELINE.md`; mỗi ca còn đòi RGB ≥45 dB, max alpha delta ≤39 và GPU/BC7 alpha bằng nhau. Không áp chung cho lớp cutout hay input mới; `withinBounds` không tham gia `pass`. Cả 7 ca nằm trong bounds đã ghi, vẫn FAIL RGBA45.

## Provenance xd2-f789

Đo từ index/listing đính kèm: **88/102** dòng bị `NO_VISUAL_CHECK`, **14** dòng bị loại thông thường; toàn catalog 560 accepted / 736 PNGs. Thiếu `<design>/xd2-f789/qc/textcheck.json`; index không có trường visual text check, `status:ok` không đủ. Không tạo approval.

Host Claude phải xem 88 PNG và viết `{ "<id>": { "by": "Claude Design", "at": "YYYY-MM-DD", "result": "pass" } }` bằng reviewer/ngày/kết quả thật, đúng shape `visualRecord()` đọc; sau đó chạy lại plan/ingest. Pipeline có mục `Blocked: xd2-f789`. Test dùng array index giống nguồn, chứng minh cùng một row bị từ chối khi thiếu record và được nhận khi có record đúng ID/pass; record sai ID/fail/thiếu by/thiếu at vẫn bị từ chối.

## Normal/roughness grille

Không có rule làm phẳng cutout. Grille là `kind:mat`, `class:door.shutter`, `alphaFromDark:true`, height strength 0.8, normal strength 0.8, roughness range 0.35–0.55. Nó đi qua high-pass height → Sobel normal → AO → roughness như material thường.

Ảnh contact tái lập đã được xem trực tiếp: relief của normal/roughness có nhưng quá yếu để đọc được (swatch normal gần như xanh phẳng, roughness xám phẳng); đạo hàm đúng, không lỗi. [grille_channels.json](/work/evidence/x0effu/grille_channels.json) đo FULL 1024²: normal X **111–145 (35 giá trị)**, Y **114–142 (29)**, roughness **86–108 (23)**, AO **160–255 (96)**. Chỉ **18.5439%** normal XY đúng (128,128); 75.5069% nằm trong ±1 byte quanh (128,128). Kết quả không xác nhận giả thiết đồng nhất (128,128,255)/roughness phẳng; không tìm thấy lỗi height derivation. Không sửa texproc hoặc rules. Contact: [grille](/work/evidence/x0effu/out/contacts/xd5_door_grille_folding_a.png).

## sharp và kiểm thử

Host có sharp **0.35.5** qua `server/package.json`/lock và dependency setup của server. Texproc tìm root node_modules trước, rồi server/node_modules. Không cài gì trong hộp; server/node_modules/sharp đã có sẵn trong lượt này.

Test chỉ bắt `MODULE_NOT_FOUND` ghi đúng module `sharp` khi nhập texproc; import các tool còn lại nằm ngoài catch, tránh bỏ qua lỗi khác. Sáu ca image/ingest skip với thông báo rõ nếu thiếu sharp; static, adapter, storage, encoder/vendor và offline probe review vẫn chạy. Mô phỏng thiếu sharp bằng CJS preload ngoài repo, không đổi/xoá dependency.

```sh
node --import ./tests/net/register.mjs --test tests/gfx_ktx2*.test.mjs
NODE_OPTIONS='--require /work/evidence/x0effu/without-sharp.cjs' node --import ./tests/net/register.mjs --test tests/gfx_ktx2*.test.mjs
node tools/qa/gfx/ktx2_probe.mjs --out /work/evidence/x0effu/out --evidence /work/evidence/x0effu/final
node tools/qa/gfx/ktx2_probe_review.mjs --probe /work/evidence/x0effu/probe.json --out /work/evidence/x0effu/probe_review.json --annotated-probe /work/evidence/x0effu/probe.annotated.json
```

Base: 14 PASS / 0 FAIL / 0 skip. Mã cuối với sharp: **18 PASS / 0 FAIL / 0 skip**, log `tests-final.tap`. Script review/probe thoát 1 khi giữ 7 lỗi gate; đây không phải test unit đỏ. Probe còn ghi CDP `ERR_ABORTED` như base, không xoá trace hay coi là đã khép cổng request. Không kết luận GPU/perf.

Mã cuối khi mô phỏng thiếu sharp: **12 PASS / 0 FAIL / 6 skip**, log `tests-without-sharp-final.tap`; 6 skip đều nêu dependency. Probe cuối: **0 pageerror, 2 requestfailed `net::ERR_ABORTED`**, 20/20 ca đúng format/size/mip/bytes, phủ đủ 8 file; 5 workers / 22 transcodes / 0 WASM main thread. Hai trace cuối đều là KTX2; toàn bộ ca vẫn nạp và so sánh đủ. Capture đầu có 3 ERR_ABORTED (hai KTX2, một JS transcoder), giữ nguyên trong bằng chứng.

Kiểm phạm vi/API: **PROVIDES X0eF 14/14**, [provides.txt](/work/evidence/x0effu/provides.txt). [audit.json](/work/evidence/x0effu/audit.json) kiểm hash runtime/rules/vendor pin không đổi, KNOWLEDGE giữ toàn bộ prefix gốc và chỉ nối một mục `## X0eFFU`, 20/20 ca đúng format/size/mip/bytes. Diff chỉ có **8 tệp** thuộc allowlist (QA, hai test, hai docs, KNOWLEDGE); không đổi ingest adapter vì hợp đồng đã đúng. `git diff --check` đạt; diff stat được lưu ngoài repo trong `diff-stat.txt`. Không sửa/xuất asset, không thêm dependency hay symlink.

STATUS: PARTIAL — hoàn tất phân tích/tolerance và kiểm thử trong phạm vi; 7 gate RGBA45 vẫn FAIL, 88 visual-check nguồn và trace request cần host xử lý trước nghiệm thu/publish.

**Kết luận nghệ thuật (duyệt X0eFFU):** đạo hàm đúng, nhưng độ nổi quá yếu ở strength 0.8 cho `door.shutter`. Việc nâng strength normal và dải roughness cho `door.shutter` và trim cutout chuyển cho XB3 (không sửa `tex_rules.json` ở đây). Chưa đo std normal theo lớp cho `trim_civic`/stucco (thiếu PNG stucco trong tệp đính kèm) — giao X0eFFUFU.
