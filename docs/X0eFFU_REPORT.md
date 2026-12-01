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

## X0eFFUFU — encoder, normal theo lớp và vòng kiểm probe (2026-11-06)

Đọc primer đầu tiên; ba tiền điều kiện **nội dung** đều đạt: báo cáo có “Kết luận nghệ thuật (duyệt X0eFFU)”, `tools/qa/gfx/ktx2_probe_review.mjs` và `tests/gfx_ktx2_probe.test.mjs` tồn tại. Giữ toàn bộ kết quả X0eFFU phía trên làm lịch sử. Không dùng lịch sử Git, mạng, cài gói, tác tử con, sửa asset hoặc phê duyệt thay host. Bằng chứng lượt này ở `/work/evidence/x0effufu/`; bằng chứng cũ `/work/evidence/x0effu/` không có trong hộp mới.

`reproduce.mjs` trong bằng chứng gọi ingest không đổi cho grille/trim: **2 rows / 8 files**, quality gate ingest đạt; Ba hash albedo gắn bảy ca lỗi (grille FULL/LITE, trim LITE) khớp các hash X0eFFU còn lưu trong probe review; hash trim FULL được ghi mới, không có hash cũ trong snapshot để đối chiếu. Cả bảy lỗi RGBA45 được tái lập đúng từng số đo; không thay gate hoặc tolerance. Stucco nay có PNG đính kèm tại `/work/attach/X0e-in/samples/XD5/gfx_xd5_wall_stucco_ochre_a.png`, SHA-256 `31affdc25207b39a2d5da52ebd3747dea09815f4e8122496964f048668375c65`; dùng texproc không đổi để lưu PNG nrao/albedo lossless, không xuất KTX2 stucco mới. `rows.json`, `source-plan.json`, `stucco-process.json`, manifest và log ghi nguồn/processing. Đây là dữ liệu dựng lại, không nhận là readback lịch sử được đính kèm.

### RGBA45 và nghiên cứu encoder cutout

**Khuyến nghị XB3/owner: giữ gate RGBA ≥45 dB.** Lỗi alpha là sai khác thật của ETC1S→BC7, không có cơ sở coi riêng lớp cutout mặc nhiên PASS. Có một hướng encoder vượt gate trong tập này, nhưng cần đổi hợp đồng và đánh giá chi phí trước khi dùng. Lượt này không đổi gate, runtime, encoder sản xuất, rules hay vendor.

[ktx2_encoder_research.mjs](/work/repo/tools/qa/gfx/ktx2_encoder_research.mjs) dùng đúng PNG/processing/size/wrapping/mip Lanczos3/sRGB và alpha không premultiply của baseline. Chỉ thử **ETC1S compression 4→5** hoặc **UASTC level 2, RDO off, Zstd, sRGB** cho albedo cutout; không threshold/binarize alpha hoặc bỏ mip mềm để đạt điểm. API thực từ vendor pin được lưu ở `encoder-api.json`: có `setForceAlpha`/`setCheckForAlpha`, không có setter quality alpha độc lập. Baseline đã quality **255**, endpoint/selector codebooks **16128**, cả hai RDO ETC1S **off**; tăng quality/codebook theo cùng cấu hình không còn là nút cứu alpha. `setForceAlpha` chỉ bắt giữ kênh, không cấp thêm mức nội suy alpha BC7.

Bảng dưới chấm **GPU BC7 RGBA8 so với RGBA32 direct từ cùng KTX2 của từng cấu hình**. Các cặp số là **RGBA / alpha PSNR, dB**; không dùng RGB thay RGBA. Baseline và level 5 đều có max alpha delta **39** ở cả bảy ca; UASTC giảm còn **5–6**.

| UID (XD5/) | Profile | Variant/L | Baseline ETC1S4 RGBA / A | ETC1S5 RGBA / A | UASTC2 no-RDO RGBA / A | UASTC max ΔA | UASTC coverage lệch % |
|---|---|---|---:|---:|---:|---:|---:|
| door_grille_folding_a | T3 | full/0 | 44.185 / 38.753 | 44.300 / 38.886 | 51.940 / 50.366 | 5 | 0.179577 |
| door_grille_folding_a | T2 | full/0 | 44.185 / 38.753 | 44.300 / 38.886 | 51.940 / 50.366 | 5 | 0.179577 |
| door_grille_folding_a | T2M | lite/0 | 44.646 / 39.491 | 44.373 / 39.160 | 51.181 / 49.425 | 5 | 0.037384 |
| door_grille_folding_a | T1 | lite/1 | 44.302 / 39.527 | 43.955 / 39.066 | 50.055 / 48.211 | 5 | 0.028992 |
| trim_civic | T1 | lite/1 | 43.796 / 38.341 | 43.931 / 38.496 | 52.123 / 51.101 | 6 | 0.052261 |
| door_grille_folding_a | T0 | lite/1 | 44.302 / 39.527 | 43.955 / 39.066 | 50.055 / 48.211 | 5 | 0.028992 |
| trim_civic | T0 | lite/2 | 42.152 / 36.650 | 42.305 / 36.827 | 51.576 / 49.836 | 6 | 0.009155 |

**ETC1S level 5: không khuyến nghị.** Vẫn **7 FAIL**, min **42.304939 dB**, có ca còn giảm điểm. Nó còn làm grille FULL sai coverage so với PNG đã xử lý **1.142216%**, vượt cổng nguồn **≤1%** (baseline **0.927830%**). Tệp này giữ `sourceQualityPass:false` trong bằng chứng; không phát hành dù luma **40.180872 dB** đủ tốt. Tăng effort không bảo đảm alpha tốt hơn.

**UASTC2 no-RDO: ứng viên để owner đánh giá.** Cả **10/10** ca albedo/profile UASTC và **2/2** array QA ETC1S cũ PASS trong probe BC7, min **50.054588 dB**; 0 pageerror/requestfailed, 22/22 fetch FileLoader hoàn tất, 5 workers / 12 transcodes / 0 WASM main thread. Cả **8/8 phép kiểm nguồn L0/L2** (4 file × 2 mức) đạt luma ≥32 dB và coverage ≤1%; `encoder-source-review.mjs`/`encoder/source-quality-review.json` kiểm lại **24** phép cho baseline/ETC1S5/UASTC, chỉ grille FULL L0 ETC1S5 trượt. Không gọi source-PSNR là gate GPU45, cũng không chỉ so giữa hai bản decode rồi bỏ chất lượng nguồn.

| File albedo | Baseline bytes | ETC1S5 bytes | UASTC2 no-RDO bytes | UASTC / baseline |
|---|---:|---:|---:|---:|
| grille FULL | 259394 | 259486 | 1200061 | 4.626× |
| grille LITE | 101244 | 100867 | 305197 | 3.014× |
| trim FULL | 575593 | 578216 | 4466897 | 7.761× |
| trim LITE | 208027 | 208075 | 1170215 | 5.625× |
| Tổng hai mẫu FULL+LITE | 1144258 | 1146644 | 7142370 | 6.242× |

Chỉ đo chi phí byte và chức năng; không kết luận tốc độ encode/GPU/FPS từ hộp. Trên BC7, format/kích thước/mip/byte resident khớp dự đoán; UASTC chủ yếu đổi byte tải của tập này. **Không phải thay encoder trực tiếp để publish:** hợp đồng hiện hành `verifyKtx2` đòi albedo ETC1S/BasisLZ (colorModel163/scheme1), còn UASTC là colorModel166/scheme2. UASTC còn có thứ tự chọn ASTC/ETC2/BC3 khác ETC1S; chủ sở hữu phải đồng bộ prediction/verify và đo đủ target/thiết bị cùng budget trước khi đổi chính sách riêng cho cutout. Không sửa các hợp đồng ấy ở đây. Giữ cả bảy baseline FAIL tới khi có giải pháp được owner chốt; không nới alpha/RGBA45 theo con số thấp nhất hiện có.

Bằng chứng từng ca và gzip buffers ở `encoder/etc1s-level5-probe/`, `encoder/uastc-level2-no-rdo-probe/`; offline review đều tái hiện score/verdict. Decoder alpha QA mode5 chỉ chạy khi DFD là ETC1S; không diễn giải block UASTC/BC7 bằng decoder mode5. Gate RGBA và kiểm hash GPU/RGBA32 của UASTC vẫn chạy đầy đủ. Toàn bộ KTX2/PNG/manifest thử nghiệm chỉ nằm ngoài repo; không đưa vào catalog phát hành.

### Std normal XY từ dữ liệu lưu

[ktx2_normal_review.mjs](/work/repo/tools/qa/gfx/ktx2_normal_review.mjs) đọc PNG nrao đã lưu và KTX2 đã lưu, không chạy lại height/Sobel trong phép đo. `normal-review.json` giữ hash tệp, kích thước, min/max/mean/std, số pixel và tokens có hiệu lực. Std là **population std**, tính độc lập R=X/G=Y trên toàn ảnh; đơn vị normal giải mã là `byte/127.5−1` nên std normal = std byte / 127.5. AO trong alpha là dữ liệu, không dùng để premultiply hay lọc pixel normal.

| Mẫu / lớp | PNG lưu FULL | Std X / Y (byte) | Std X / Y (normal −1..1) | Normal strength / height | Thấy dưới ánh sáng xiên? |
|---|---|---:|---:|---:|---|
| grille / door.shutter | 1024² | 3.419494 / 1.366605 | 0.026820 / 0.010718 | 0.8 / 0.8 | Có, nhẹ; chưa đủ độ nổi nghệ thuật |
| trim_civic / trim.sheet cutout | 2048² | 1.497040 / 2.053029 | 0.011741 / 0.016102 | 0.5 / 0.8 | Có, nhẹ ở crop 1:1 |
| wall_stucco_ochre_a / wall.stucco | 2048² | 0.915223 / 1.185701 | 0.007178 / 0.009300 | 0.7 / 0.5 | Có, rất nhẹ ở crop 1:1 |

Kiểm riêng pixel nhìn thấy (albedo alpha ≥128) của PNG FULL: grille **1.028.166** pixel, std X/Y **3.416189 / 1.367219 byte**; trim **3.799.644** pixel, **1.562305 / 2.140674 byte**. Kết quả yếu không do chỉ tính cả vùng thủng. Roughness PNG grille **86–108**, std **2.897339**; trim **179–211**, std **3.524112**; stucco **204–220**, std **1.574769** byte.

Sau giải KTX2 nrao bằng transcoder runtime → RGBA32, std X/Y toàn ảnh:

| Mẫu | FULL L0 | LITE L0 | LITE L1 | LITE L2 |
|---|---:|---:|---:|---:|
| grille | 3.177027 / 1.475698 (1024²) | 1.813434 / 1.104745 (512²) | 1.196922 / 1.056029 (256²) | 1.018600 / 0.988666 (128²) |
| trim_civic | 1.501356 / 1.869011 (2048²) | 1.216443 / 1.558466 (1024²) | 1.013060 / 1.143138 (512²) | 0.970438 / 1.013908 (256²) |

Stucco đo từ PNG lossless lưu, **chưa có KTX2 stucco** trong tập dựng lại này. Không gán số sau encode/mip giả cho stucco. Các mẫu trên không đại diện thống kê cho toàn bộ lớp.

Đã xem trực tiếp `normals/normal-grazing.png` và `normals/normal-grazing-native.png`: Lambert trung tính, đèn lệch **80°** so với pháp tuyến, không AO/albedo/roughness hay gain normal. Hàng lần lượt stucco → grille → trim. Overview có cột normal/flat/+X/+Y; crop giữa ảnh 256² có cột flat/+X/+Y, **1 pixel ảnh = 1 texel**, không phóng strength. Relief có ở crop native; khi thu cả texture xuống swatch 192² thì gần mất, nhất là stucco. Đây là kiểm tín hiệu normal bằng CPU, không nghiệm thu ánh sáng game/GPU hay độ nổi ở khoảng cách chơi. Kết luận nghệ thuật đã duyệt ở trên vẫn giữ.

**Handoff XB3:** tăng normal strength và mở rộng dải roughness cho `door.shutter` và trim cutout; A/B dưới ánh sáng xiên ở FULL lẫn các mip LITE thực dùng trước khi chốt. Kiểm precedence của `classTokens()`: XD1 primary overrides đứng sau `row.tokens`, khiến normal/rough hiệu lực của grille là **0.8 / 0.35–0.55**, trim **0.5 / 0.70–0.88**. Chỉ đổi token nguồn có thể bị override mất. Không phát hiện Sobel/height bị tắt; không sửa Sobel, strength hay `tex_rules.json` trong lượt này.

### Request FileLoader — đã khép trong QA

[ktx2_probe.mjs](/work/repo/tools/qa/gfx/ktx2_probe.mjs) chỉ trong trang QA chờ toàn bộ body của các fetch dùng `Request` (FileLoader), rồi mới giao Response có cùng bytes/headers/status cho stream wrapper của Three; lỗi/abort thật được đếm và ném tiếp. Chờ `networkidle` trước thu kết quả, yêu cầu started=completed và failed=0. Không lọc bỏ `requestfailed`, không sửa loader runtime/vendor.

Capture trước sửa trong lượt này có **4 KTX2 `net::ERR_ABORTED` / 0 pageerror** (số trace thay đổi so với 2 của lượt cũ); sau sửa **0 requestfailed / 0 pageerror**, **32/32 FileLoader fetch hoàn tất / 0 lỗi**, vẫn **20 map/profile + 2 array**, 8/8 files được phủ, 5 workers / 22 transcodes / 0 WASM main thread. `transport-comparison.json` xác nhận toàn bộ **22** bộ số đo/verdict và hash GPU/RGBA32/BC7 **giống hệt** trước/sau. `probe-before/` và `probe-after/` giữ đủ gzip buffers, hash, console, screenshot, probe và offline review. Bảy ca RGBA vẫn FAIL, 15 ca còn lại PASS. Exit 1 của probe/review phản ánh gate RGBA đang trượt, không phải thiếu ca tải.

### Host xd2-f789 — giữ chặn

Plan đọc lại vẫn có **88 `NO_VISUAL_CHECK`** của xd2-f789, không có `xd2-f789/qc/textcheck.json` trong đính kèm. Giữ nguyên trạng thái tới khi **host Claude** xem ảnh và ghi `{ "<id>": { "by": "<reviewer thật>", "at": "<ngày thật>", "result": "pass" } }`. Hộp không tạo record, không nhận `status:ok` của index làm duyệt và không xuất/publish nguồn bị chặn.

### Lệnh và tự kiểm X0eFFUFU

```sh
node /work/evidence/x0effufu/reproduce.mjs
node tools/qa/gfx/ktx2_encoder_research.mjs --rows /work/evidence/x0effufu/rows.json --baseline /work/evidence/x0effufu/out --evidence /work/evidence/x0effufu/encoder
node /work/evidence/x0effufu/encoder-source-review.mjs
node tools/qa/gfx/ktx2_normal_review.mjs --rows /work/evidence/x0effufu/rows.json --out /work/evidence/x0effufu/out --evidence /work/evidence/x0effufu/normals
node tools/qa/gfx/ktx2_probe.mjs --out /work/evidence/x0effufu/out --evidence /work/evidence/x0effufu/probe-after
node tools/qa/gfx/ktx2_probe.mjs --out /work/evidence/x0effufu/encoder/etc1s-level5 --evidence /work/evidence/x0effufu/encoder/etc1s-level5-probe
node tools/qa/gfx/ktx2_probe.mjs --out /work/evidence/x0effufu/encoder/uastc-level2-no-rdo --evidence /work/evidence/x0effufu/encoder/uastc-level2-no-rdo-probe
node tools/qa/gfx/ktx2_probe_review.mjs --probe /work/evidence/x0effufu/probe-after/probe.json --out /work/evidence/x0effufu/probe-after/review.json
node --test tests/gfx_ktx2*.test.mjs
```

Lệnh unit đúng yêu cầu đạt **18 PASS / 0 FAIL / 0 skip** (`tests-final.tap`). Ban đầu chạy trực tiếp thất bại vì bare import `three`; test nay tự đăng ký resolver có sẵn `tests/net/loader.mjs` trước dynamic import runtime, dùng đúng Three vendored, không cài package hay sửa runtime. Hai tool mới và probe qua `node --check`; `git diff --check` đạt. So hash **12 tệp frozen** với đầu lượt: không đổi `js/gfx/textures.js`, `js/gfx/tex_formats.js`, `tools/gfx/tex_rules.json` hoặc bất kỳ tệp nào trong `tools/vendor/basis/`. Prefix byte lịch sử của báo cáo giữ nguyên; tất cả nguồn PNG khớp SHA listing. `audit.json`, `transport-comparison.json` và các log nằm trong bằng chứng.

STATUS X0eFFUFU: PARTIAL — hoàn tất nghiên cứu/đo/report trong phạm vi, khép trace request của probe; giữ 7 baseline FAIL RGBA45 và 88 NO_VISUAL_CHECK cho owner/host. Hướng UASTC có bằng chứng BC7 tốt hơn nhưng chưa được nhập hợp đồng/publish; đề xuất nghệ thuật chuyển XB3.
