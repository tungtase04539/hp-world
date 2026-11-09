# X0eSF — sửa nối ảnh, kiểm gate và nối catalogue

2026-11-08. Base trong hộp: `9f5e8ef263ebd0f17bddf73e2a6ce002ebbe4070` (snapshot nhiệm vụ ghi `rv/X0eS = fix/X0eS 2bb08dd0`; các ancestor laptop không có trong hộp). Primer đọc trước mọi thao tác. Không push, release, gọi agent con, cài phụ thuộc hoặc đổi ASSETS_SHA.

**NO-GO cho bộ bốn ảnh theo toàn bộ gate đã yêu cầu.** 4/4 hàng qua ingest/encode, 16 KTX2 trùng byte khi encode lặp; nhưng chỉ gạch qua đầy đủ gate ảnh mới. Giữ xi măng nguyên bản theo chỉ dẫn khiến gate Sobel mới trượt. Hai thử nghiệm đá theo dải tần trượt PSNR FULL, nên giữ đá X0eS theo phương án dự phòng được phép; đá này cũng trượt Sobel. Dải rãnh cứng đạt đúng x=1379,5 trong ảnh half-offset và thẳng ≤2px, nhưng chuyển vị trí này làm ΔE p95 ngoài dải vượt 6. Không đổi ngưỡng hay dải đo để nhận GO.

Các row/file trong repo là **ứng viên để review**, publication của hàng không đạt ghi `box-rejected`; `releaseAllowed:false` trong quyết định và storage handoff. Không nhận đã xuất hiện trong game: **laptop GPU check pending**. Các GPU RGBA≥45dB và runtime T3/T1 KTX2 GET>0 chưa được chạy cho ứng viên mới.

## Artifact và lệnh chạy lại

- `/work/out/img_redraw_seamless/`: đúng 4 tên nguồn, 4 `_halfoffset`, 4 `_tile2x2`.
- `/work/out/owner_seams_after.jpg`: X0eS | X0eSF, bốn hàng; các file `*_before_after_1to1.png` là crop gạch/rãnh không resize.
- `/work/out/ktx2/`: 16 FULL/LITE albedo/NRAO, QC, processed PNG và contacts. Danh sách duy nhất để storage: `/work/out/ktx2-paths.txt`.
- `/work/out/{plan,input-audit,ingest-results,publication-decisions,subset_manifest,merged_manifest,storage-handoff}.json` giữ nguồn, recipe, số đo và trạng thái.
- Bằng chứng bền vững: `/work/evidence/x0esf/`; bản sao output nằm trong `/work/evidence/x0esf/output/`. Source đã duyệt vẫn ở attach read-only.

`node tools/gfx/x0esf_rebuild.mjs --input /work/attach/X0eSF-in --out /work/out --phase sources|ingest|publication`; bỏ `--phase` chạy cả ba. Publication exit 1 là kết quả đúng khi gate ảnh đỏ. Script dùng đúng bốn record của plan X0eS (giữ kích thước, class, tileM, token, encoder policy), cập nhật hash nguồn, gọi cùng `ingest.mjs::runRow` với `checkDeterminism:true`, `contacts:true`. Các script Windows được giữ nguyên ở `upstream/` trong evidence; runner trong repo chuyển đường dẫn và tách GPU pending rõ ràng. Không có bộ design metadata đầy đủ 648 hàng trong attach, nên không tuyên bố đã tái tạo toàn bộ plan 648 hàng từ nguồn thiết kế.

## Cắt ảnh và định nghĩa gate

`quiltSeams` tìm donor bằng dịch chuyển nguyên, rồi dynamic programming hai đường cắt minimum-error cho mỗi trục. Cost gồm sai số RGB và phạt cắt qua mặt gạch sáng để ưu tiên vữa. Pixel được chọn cứng từ đúng một source crop; feather=0, không quay/lật/resample pha gạch. Gain gạch=1,112; hai mẫu wrap kề nhau dùng hard copy 1px để đóng chỉ số seam. Recipe ingest giảm seamFeather xuống1 cho gạch/rãnh, tránh pipeline trộn lại dải128 sau de-light; patchOctaves=0 và seamRejectRatio vẫn siết như X0eS. Xi măng32 và đá128 giữ nguyên recipe cũ.

Gate ghosting cho **mỗi hàng texture**: luma8 Rec.709, Sobel 3×3, năng lượng trung bình `(Gx²+Gy²)/64` trong cross của half-offset / ngoài cross, ≥0,85. Dải thực tế32px ở xi măng,256px ở ba hàng khác, không mở dải xi măng để nâng tỷ số. Đây là năng lượng bình phương, khác số norm-gradient trong review chủ; công thức và số thô giữ ở audit. Gate rãnh dò đồng thời hai rail bằng gradient có dấu, box dọc bán kính32 để không bắt nhầm từng khe/vết bẩn, search±48; đo mọi y, đòi detected và max deviation≤2px. Ảnh không có rãnh bị reject. CLI `--method drain` bắt buộc tâm/chiều rộng để không bỏ qua gate, từ chối `--channel`, snap pattern và prefilter vì chúng có thể warp/lọc strip trước khi cắt. Bộ synthetic chứng minh old cross-fade trượt, cut/rigid strip đạt.

ΔE ngoài dải dùng mọi pixel, vẫn mean≤2/p95≤6. ΔE trong dải là report-only: so với crop gốc và donor thực tế đã chọn, lấy crop gần nhất (không tìm pixel tùy ý theo màu). Với baseline/các ảnh giữ nguyên, reference xét bốn crop hình học mà feather dùng (identity, phản chiếu U/V/UV trong band); không duyệt ảnh chỉ vì một pixel có màu tương tự. Crop này chưa mô phỏng subpixel snap xi măng hoặc warp rãnh cũ, là giới hạn của số report-only trước sửa. Không dùng metric trong dải để miễn gate ngoài dải.

## Số từng hàng

Seam exclusive `<0.0001278568003835704`; exposure≤2; FULL/LITE albedo L0/L2≥32dB. NRAO dùng nguyên verifier gốc.

| Hàng | Seam cuối | Exposure | ΔE ngoài mean / p95 | Albedo min dB | Sobel ratio | Box ảnh |
|---|---:|---:|---:|---:|---:|---|
| civ_brick_red_paver_yard | 0 | 1.997727 | 1.962081 / 2.466931 | 33.770249 | 0.972911 | box-ok (đạt) |
| civ_cement_tile_pattern | 0 | 1.000000 | 0.095784 / 0.621973 | 38.978719 | 0.541265 | box-rejected (ghosting) |
| civ_washed_stone_beige | 7.282260414e-5 | 1.000000 | 1.933873 / 5.587348 | 32.017646 | 0.672646 | box-rejected (ghosting) |
| mkt_concrete_floor_stained | 0 | 1.000000 | 1.695739 / 12.970274 | 36.424515 | 0.865854 | box-rejected (owner_source_deltaE) |

| Hàng | FULL L0 / L2 dB | LITE L0 / L2 dB |
|---|---:|---:|
| civ_brick_red_paver_yard | 33.770249 / 34.701734 | 37.739798 / 38.819716 |
| civ_cement_tile_pattern | 40.252791 / 39.723357 | 41.806665 / 38.978719 |
| civ_washed_stone_beige | 34.364138 / 32.017646 | 34.773805 / 35.726616 |
| mkt_concrete_floor_stained | 36.424515 / 37.954836 | 40.397166 / 41.240361 |

| Hàng | Sobel trong / ngoài trước | Sobel trong / ngoài sau | Ratio trước → sau | ΔE trong mean/p95 trước → sau |
|---|---:|---:|---:|---|
| civ_brick_red_paver_yard | 55.133691 / 87.336365 | 85.100089 / 87.469551 | 0.631280 → 0.972911 | 2.495895 / 5.778303 → 1.951806 / 2.464791 |
| civ_cement_tile_pattern | 18.614437 / 34.390621 | 18.614437 / 34.390621 | 0.541265 → 0.541265 | 1.166938 / 4.635046 → 1.166938 / 4.635046 |
| civ_washed_stone_beige | 76.165045 / 113.231954 | 76.165045 / 113.231954 | 0.672646 → 0.672646 | 3.308198 / 8.795848 → 3.308198 / 8.795848 |
| mkt_concrete_floor_stained | 36.137676 / 69.697991 | 63.086141 / 72.860039 | 0.518489 → 0.865854 | 2.588387 / 6.774402 → 0.000000 / 0.000000 |

Rãnh: deviation trước 41.500000px → sau 0.500000px. Source strip x=1333,width=120; dịch x=−1037 nguyên, không warp/cross-fade. Một hàng pixel wrap được hard-copy từ cuối strip; mọi hàng còn lại giữ nguyên RGB source. Centreline half-offset=1379,5; trong ảnh gốc=355,5. Đã xem crop1:1: rail thẳng, không thêm khe kép của cross-fade; một số khe không đều có sẵn trong source đã duyệt.

**Xung đột tọa độ rãnh:** target1379,5 được report X0eS cũ đo trong ảnh gốc, không phải frame half-offset cả U/V. Thử dịch13px đưa tâm về1379,5 trong ảnh gốc (half-offset355,5) đạt ΔE0,742273/4,860301, Sobel0,873740 và deviation0,5px. Nhiệm vụ mới ghi rõ half-offset, nên output chính dùng đúng1379,5 ở frame đó và **giữ lỗi ΔE12,970274**, không tự diễn giải lại tọa độ để nhận GO. Thử strip82px tại cùng target vẫn p9510,298139; không nhận nó để giảm diện tích sửa. Các thử nghiệm và ảnh ở `drain-*-study*`, `drain-rigid*`, `drain-exact-target*`.

**Đá:** `prefilterLumaBand` lọc high-pass luminance và trả phần rò tần thấp để giữ shading rộng. Cutoff8px, mix55%: sigma0,8 có FULL L0/L2=32,807743/31,392104; sigma1,4=33,912443/31,791014. Cả hai trượt32dB L2 dù ghosting đạt0,978764/0,984413 và ΔE ngoài đạt. Theo chỉ dẫn, giữ current stone. Xi măng và đá PNG nguồn **trùng byte attachment**, cả8 KTX2 cũng trùng SHA X0eS; không nhận việc giữ nguyên này là qua gate Sobel mới.

## Catalogue, consumer, pin và budget

`material_repairs.json` giữ bốn hàng metadata, provenance text-check của nguồn owner-approved và alias; `build_materials.mjs --repairs content/gfx/material_repairs.json` áp overlay xác định, idempotent, gỡ đúng bốn VISUAL_CHECK_FAIL, giữ ACP bị loại. Catalogue f78983→87; tileM lần lượt2/1,2/1,5/3m. Các token `civ.floor.cementtile`, `civ.stone.washed`, `mkt.floor.concrete` trong module đang có đi qua lookup alias ở `dialects.js`. Alias `civ.paver.brick` resolve đúng hàng2m; chưa có module sân civic hiện tại dùng token này, không tự thêm geometry/đổi bề mặt khác thành gạch. Kiểm kê đầy đủ cả T3/T2/T2M/T1/T0 thấy đá ở281 công trình LOD xa và0 LOD gần; ba UID còn lại0 gần/xa. Cụ thể module sàn arcade civic và ramp market được authored nhưng chưa được assembler gọi; civic chưa có geometry sân dùng paver. Việc chỉ lookup alias không tự tạo consumer. Đây là giới hạn thực của D, cần nối bề mặt đúng trong pipeline trước laptop camera/GET check; không remap tường khác hoặc gọi acquire giả để nhận runtime GO.

`cards_data.js` được tái sinh bằng `bake_kit_cards.mjs --plan`. 108 set và toàn bộ nội dung semantic ngoài `sources` bằng trước; proof giữ từng source hash thay đổi (kể cả stale pin kế thừa). Gate card atlas density/budget nền vẫn false như trước; không publish/bake GPU và không thay atlas. Pin materials mới giúp runtime preparation test đạt14/14; không bỏ kiểm hash trong runtime.

Residency đã tái sinh bằng toàn bộ `kitUseIndex`: **43.919 công trình có kit ×5 profile**, kiểm từng `[index,id,family]` với canonical plan (44.056 record core), không mẫu/giảm bán kính/mip/cap. Mỗi process dùng jobs1. Lượt đầu đã chạy nhiều profile process đồng thời và T3 bị OOM ở33.500 record (exit137, log giữ nguyên); chạy lại toàn T3 đạt43.919, không nhận index dở. Nguồn card trong index cũ chỉ đổi hash sau proof mọi semantic ngoài sources bằng nhau; cả77 source sau gom khớp file cuối. Bộ đo gồm118cell,202block,39view chuẩn+8golden.

`node tools/gfx/material_budget.mjs --types /work/evidence/x0esf/typing/types_core.json.gz --selection used --residency reduced --out content/gfx --evidence /work/evidence/x0esf/residency --index-cache /work/evidence/x0esf/index-cache --jobs 1` đạt10/10 cấu hình. `--check` với cùng typing/cache exit0: `XB3 residency is current`. Headroom1,25, extraMipSkip1 (T0=0), cap256 và giới hạn owner giữ nguyên.

| Profile | Desktop byte | Phone byte | Limit byte | Fits |
|---|---:|---:|---:|---|
| T3 | 178,091,136 | 142,424,832 | 402,653,184 | pass |
| T2 | 113,076,736 | 93,663,648 | 268,435,456 | pass |
| T2M | 44,577,920 | 35,658,496 | 100,663,296 | pass |
| T1 | 16,859,200 | 13,181,600 | 50,331,648 | pass |
| T0 | 5,943,424 | 3,328,640 | 16,777,216 | pass |

Đá thêm1layer ở albedo/NRAO: T3 512²50→51, T2 512²70→71, T2M256²50→51, T1256²55→56. Chỉ T2 tăng capacity88→92, desktop110.279.296→113.076.736byte và phone91.565.312→93.663.648byte. T0 giữ toàn bộ pool/capacity/bytes. Không cần sửa numeric pin trong test budget; các pin nguồn được generator cập nhật. `residency-summary.json`, `index-combination.json` và raw gzip giữ bằng chứng.

## Kiểm chứng

- 12/12 PNG trùng SHA giữa hai lần dựng độc lập và không đổi sau guard CLI;16/16 KTX2 encode lặp byte-identical. Sáu output publication lặp byte-identical, exit1 đúng với gate ảnh đỏ; `deliverable-verification.json` đối chiếu SHA nguồn được duyệt, PNG, tool và cả16file trong repo/output. 4/4 ingest ok; số mip/codec/PSNR gốc giữ nguyên. So165 hàng/470 file không thuộc bốn UID trước/sau: bằng nhau.
- Bộ tập trung cuối:19pass/0fail/0skip (gồm test CLI không cho bỏ gate hoặc warp/lọc strip). Catalogue builder và alias consumer:4/4; runtime sau pin card:14/14.
- Selector chính thức `--base 9f5e8ef --json` ban đầu chọn208/1193, sau khi commit/ghim đủ tệp chọn212/1193. Task cấm network: ban đầu lọc100 file integration/network/browser; chạy100 file offline bằng đúng exported `runTests` của selector;8 test material/residency được chạy riêng sau tái sinh. Có một số test mạng giả/local-file bị loại bảo thủ, không nhận là đã test chúng.
- Lượt đầu: `TEST_SELECT pass=648 fail=2 files=100 ms=545471 skip=20`. Lỗi runtime catalogue pin đã sửa và chạy lại14/14 đạt. Lỗi E10 external-input census tái hiện trên base (11 tên ngoài phạm vi), không sửa nó. Các skip kế thừa giữ nguyên trong log; không thêm skip/TODO cho test mới.

Bổ sung kiểm sau ingest ở processed FULL1024: Sobel gạch0,755459→0,974449; rãnh0,620501→0,886254; xi măng0,590085 và đá0,754659 giữ nguyên/trượt. Detector rail processed rãnh deviation20,25→22,25px, không đạt: de-light/clamp giảm tương phản và khiến detector bắt vào vết bẩn; crop1:1 giữ trong `drain-processed-crop.png`, không nhận đây là GPU/visual pass.

Material Node runtime/decoder/mip/pool:15/15 đạt, không network thực; catalogue/deferrals/pure9/9. Test synthetic mới copy vào base fail do thiếu export mới, test hiện tại cũng chạy trực tiếp old cross-fade như đối chứng fail. Selector additions31pass/0fail/5skip ở3file. Sau khi đọc lại các test bị loại bảo thủ, thêm15file offline (fetch giả hoặc đọc file, không mở mạng) đạt84pass/0fail/1skip; skip do thiếu attachment D3 của G23, giữ nguyên điều kiện nền. Thêm3file graphics static/pure bị bộ lọc bảo thủ loại nhầm:25pass/0fail/0skip; baker API vẫn không chạy vì có HTTP/Chromium. Base budget/pin12pass/1fail: pin nguồn cục bộ stale đã có trên snapshot; lần tái sinh đầy đủ cuối đã sửa và test pin đạt.

Bộ material cuối8file:31pass/0fail/1skip. Sau khi thay residency, runtime kit/pool chạy lại19pass/0fail/0skip. Skip kế thừa là CITYX LOD1 roof chưa có consumer; không phải gate core bị bỏ. Tất cả test mới có0skip/TODO. Test publication xác minh đúng trạng thái reject/pending và ngưỡng; test đạt không biến ảnh bị reject thành đạt. Kiểm pin nguồn và `material_budget --check` đều đạt; đây là kiểm dữ liệu/Node, không phải GPU. Nghiệm thu sau commit: `node /work/attach/primer/accept_check.mjs --tag X0eSF --spec /work/evidence/x0esf/task.md --out /work/evidence/x0esf/accept.json` → `ACCEPT_SUMMARY ok=1 status=NO-GO fails=-`. Checker không chạy lại suite ở STATUS NO-GO; các kết quả test thật ở log nêu trên, không coi nghiệm thu cấu trúc này là gate ảnh/GPU xanh.

## Storage và laptop

16 KTX2 đã ghi ở các đường dẫn ignored trong repo để review, **không commit asset binary vào nhánh code**; bản giao nằm trong /work/out/ktx2. Manifest merge169row/486file thay đúng4row/16file. ASSETS_SHA vẫn `8dd7e1cafe76aae518eef17e36fe73a5e3e167dc` của base hộp. Không tạo storage commit trong hộp.

Nếu giải quyết được các gate đỏ và owner nhận ảnh, Claude trên laptop tạo storage commit parent **50c4ff4912ca9628497000cc06d615891e62acff**, chỉ16path trong ktx2-paths.txt, tuyệt đối không dùng15cb7bc3 chain. Sau đó repin, check_assets, probe RGBA≥45dB, GPU T3+T1 dưới gpulock với golden poses có các vật liệu (KTX2 GET>0,0pageerror), rồi mới quyết định merge. Hộp không chứng minh pin storage, GPU, runtime GO hoặc performance.

STATUS: NO-GO — gate ảnh mới còn đỏ; laptop GPU check pending
