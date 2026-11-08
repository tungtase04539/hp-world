# X0eRF — ACP đã hiển thị; chưa đạt tích hợp catalogue

Ngày 08/11/2026. Base `rv/X0eR` = `5de66598269c3c49a0c44fcb01b97b3b5c3fd046`. Bằng chứng tại `C:/Users/Admin/hp-world-work/jobs-out/X0eRF/` (gọi tắt `OUT`). Đã đọc báo cáo/quyết định X0eR, CLAUDE và KNOWLEDGE. Không push, release, gọi API, dùng tác tử con hoặc sửa gate.

ACP hiện thật trên mặt dựng trong golden C2 ở T3/T1: mỗi tier có hai GET KTX2 thành công, zero pageerror, ảnh khác rõ vùng panel, resident dưới cap và boot tắt cờ giữ request/byte. Tuy nhiên, catalogue nhận thêm hai row làm mất đồng bộ các dữ liệu phụ thuộc chưa có trong allowlist JSON: provenance và residency. `cards_data.js` cũng còn SHA catalogue cũ, khiến guard của kit từ chối chuẩn bị. Đây là lỗi mới, không được gộp vào 105 lỗi nền X0eR. Vì vậy kết quả toàn nhánh là **NO-GO** dù các gate hiển thị ACP đạt.

## Consumer và catalogue

Đường dẫn library thực tế là `js/gfx/materials/library.js`. `facadeCladdingRows` chỉ chọn UID `xd2-f789/gfx_xd2_civ_acp_panel_silver` khi URL có đúng `gfx2=1`, catalogue đã nhận row `wall.cladding`/`metal`, và manifest có đủ albedo/NRAO FULL/LITE. `materials/shared.js` dự trữ một slot bằng cơ chế landmark capacity hiện có; `lm/index.js` acquire/upload rồi gắn vào `fabricMaterial()` qua `MOD.U_ACP` (cell **71**).

Consumer dùng mặt dựng sẵn có trong `fabric_mat`, chỉ thay phần wall membership `wW/sum`. Cửa kính, khung, biển hiệu, hình học và lựa chọn atlas cell giữ nguyên. UV theo mét tác giả `vec2(q.x*4.0,hh)/tileM`, lấy albedo và AO của NRAO. Shader Lambert hiện tại vẫn là shader chủ; đây không phải chuyển toàn bộ facade sang PBR. Uniform tham chiếu texture hiện hành của pool; dispose khôi phục hook/cache key gốc.

Catalogue được sinh qua `buildMaterials` → `ingest_adapters`, từ metadata có visual check thực của source/contact/half-offset, không đổi tay `VISUAL_CHECK_FAIL` thành pass. Chỉ ACP và washed stone được nhận; 511 material row cũ và các cấu trúc token/decal/class/render giữ nguyên. Record provenance do builder sinh được giữ inline trên hai row và bản đầy đủ tại `OUT/catalog-final/provenance.json`. File provenance committed chưa được cập nhật, là một blocker bên dưới.

T1 dùng KTX2 `assets_lite` và pool 256² theo reduced residency hiện hành; T3 dùng FULL KTX2 và pool 512². Không tăng cap, đổi mip policy hay dùng FULL trên T1.

## Xử lý ảnh và gate

Tool mới `tools/gfx/redraw_derive.mjs` chạy offline, đọc PNG owner-approved 2048² RGB từ `gfx/design/xd2-f789/img_redraw/`. Không repaint. Output là `OUT/derived/*.derived.png`, `*.halfoffset.png`, bảng `derivation.json` có hash source/output/tool, phiên bản sharp và thông số. Chạy lặp cho hash giống hệt cả bốn derived, half-offset và contact (`derivation-determinism.json`).

```text
timeout 180s node tools/gfx/redraw_derive.mjs --source C:/Users/Admin/hp-world-work/gfx/design/xd2-f789 --out <OUT>
timeout 120s node tools/gfx/ingest.mjs --plan --design <OUT>/design --measurements C:/Users/Admin/hp-world-work/gfx/x0e-evidence/samples_table.json --out <OUT>/plan.json
timeout 1800s node tools/gfx/ingest.mjs --run --catalog <OUT>/plan.json --src-root <OUT>/design --out <OUT>/ktx2 --jobs 1 --contacts --check-determinism --only <năm ID, cách nhau bằng dấu cách>
```

Plan 648 row, zero adapter error. Exit 1 ở plan phản ánh stress budget toàn catalogue, không phải used-residency của consumer. Encode 5 row/20 file hoàn tất, deterministic; ACP lần encode đầu khớp chính xác bốn blob đã có ở storage X0eR, lần resume được SKIP đúng cache. Publication tiếp tục áp dụng gate nghiêm của PUB, không coi encode thành công là được publish.

- Concrete/cement: cross-fade cosine đối xứng hai cạnh trong linear light, band256 px, tương đương xử lý đường nối giữa ảnh half-offset; giữ mean từng kênh, không dịch tiếp tuyến. Kết quả cuối sau pipeline vẫn trượt seam. Cement còn bóng đôi đường lưới ở biên, bị loại cả visual gate.
- Brick: đo mean Lab của ảnh material profile gốc, khớp chroma và cấm tăng L; sau đó cùng cross-fade cạnh. Không tự tăng exposure nguồn. Pipeline gốc vẫn cho exposure2,1995 và seam quá cao, nên bị loại.
- Washed stone: low-pass Gaussian tuần hoàn sigma1,6 px trong linear light, rồi cross-fade cạnh. Hạt tần số cao giảm nhẹ; FULL/LITE đều đạt PSNR. Đây là row mới duy nhất được publish.
- ACP giữ nguyên PNG owner-approved; không qua derive.

Giữ nguyên seam **<0,0001278568003835704**, exposure **≤2**, opaque albedo L0/L2 **≥32 dB**, NRAO normal mean≤3°/p99≤12°, roughness/AO≥36 dB, GPU RGBA **≥45 dB**. ΔE2000 là số báo cáo source→processed, không tự dựng hoặc nới ngưỡng mới.

| ID (tiền tố `gfx_xd2_`) | Seam cuối | Exposure | ΔE mean | Albedo PSNR min | GPU RGBA min | Quyết định |
|---|---:|---:|---:|---:|---:|---|
| civ_acp_panel_silver | 0 | 1 | 1,5086 | 44,5739 dB | 54,0011 dB | Nhận catalogue; dùng blob X0eR |
| mkt_concrete_floor_stained | 0,178736531693 | 1 | 1,3505 | 37,0255 dB | 53,0411 dB | Loại: seam |
| civ_cement_tile_pattern | 0,000846040334 | 1 | 0,5678 | 39,3137 dB | 52,5361 dB | Loại: seam + bóng đôi grid |
| civ_brick_red_paver_yard | 0,024789452717 | 2,1995235913 | 17,0711 | 33,9665 dB | 52,2580 dB | Loại: seam + exposure |
| civ_washed_stone_beige | 0,000119284157 | 1 | 0,6934 | 32,3460 dB | 51,2431 dB | Publish |

Stone FULL L0/L2: **36,3329141 /32,3460141 dB**; LITE: **35,0977570 /35,9355780 dB**. `publication-decisions.json` giữ metric/map/mip và lý do từng row. `albedo-audit.json` giữ ΔE mean/p95/max. Contact ở root OUT: `gfx_xd2_<ID>.source-derived.png`, ba cột **source / derived / half-offset**; đã xem trực tiếp cả bốn. `OUT/ktx2/contacts/` giữ bản processed/decoded. Những ảnh derived của row trượt chỉ là evidence, không vào storage/manifest.

Probe dùng runtime transcoder, shader và reviewer gốc trên RTX4060/D3D11 qua `gpulock`: **50 map/profile case +2 array case**, zero pageerror/request error, thấp nhất51,2430515 dB. Probe chỉ raw readback, không tạo screenshot. Replay `tools/qa/gfx/ktx2_probe_review.mjs` exit0, **52 pass/0 fail** (`probe/review.json`, `probe-review.log`). Đây là chứng cứ GPU desktop thực, không phải chứng nhận phần cứng điện thoại.

## Bộ nhớ và bốn ảnh GPU

Budget đo bằng `createMaterialLibrary` thật, dùng XB3R `selection:used`, `residencyOption:reduced`, landmark reserve hiện hành, lazy mask và một ACP row mới. Là allocation model của library, không phải số VRAM riêng từ driver. `budget.json` ghi trước/sau cho capability desktop/phone.

| Profile/capability | Trước MiB | Sau MiB | Cap MiB |
|---|---:|---:|---:|
| T3 desktop | 164,297638 | 164,964478 | 384 |
| T3 phone | 131,711220 | 132,211380 | 384 |
| T1 desktop | 16,177338 | 16,344177 | 48 |
| T1 phone | 12,652138 | 12,777298 | 48 |

Đúng **4 screenshot tổng cộng**, before/after ở T3 và T1, golden **C2 main/walk**, 1280×720 DPR1, seed314159, virtual clock và settle, `gfx2=1`, **cityx=1**. GPU thật `NVIDIA GeForce RTX 4060 Laptop GPU`, ANGLE D3D11; camera/condition khớp từng cặp. Server lấy blob thật từ pin local. Before chạy module/catalogue base, after chạy consumer mới; không có fake acquire trong harness.

| Lượt | ACP GET200 | Page/console/HTTP/request lỗi | Runtime resident MiB | Cap |
|---|---:|---:|---:|---:|
| Before T3 | 0 | 0/0/0/0 | 162,628998 | 384 |
| After T3 | 2 | 0/0/0/0 | 163,295837 | 384 |
| Before T1 | 0 | 0/0/0/0 | 15,758698 | 48 |
| After T1 | 2 | 0/0/0/0 | 15,925537 | 48 |

T3 tăng0,666840 MiB; T1 tăng0,166840 MiB. Ảnh T3 đổi17.085 pixel,12.965 pixel có delta≥5, max38; T1 đổi18.758 pixel,15.648 pixel có delta≥5, max39. Đã xem ảnh toàn khung và crop panel: mảng mặt dựng phía trái thay màu/khe panel rõ, cửa/biển giữ nguyên. `gpu-comparison.json` giữ camera, actual tier/profile, errors, số đo và URL; `pixel-comparison.json` giữ bbox/delta. Hai ảnh tốt nhất:

- `OUT/owner/ACP-T3-C2.png`
- `OUT/owner/ACP-T1-C2.png`

Gallery `OUT/index.html`; cặp `T3.before-after.png`, `T1.before-after.png` và crop `*.panel-before-after.png` ghép từ bốn ảnh trên, không phải shot bổ sung.

Các GET được ghi thật ở browser và server, status200:

```text
http://127.0.0.1:18240/assets/gfx/tex/xd2-f789/gfx_xd2_civ_acp_panel_silver.albedo.ktx2?sha256=15d9924a032768eae4c05883ffd331d6dd158ef35659696aa2a379535278b861
http://127.0.0.1:18240/assets/gfx/tex/xd2-f789/gfx_xd2_civ_acp_panel_silver.nrao.ktx2?sha256=0a94f823e5ae03538bd43229abf3627933ec50038db313da3e27e1c72555f5fe
http://127.0.0.1:18240/assets_lite/gfx/tex/xd2-f789/gfx_xd2_civ_acp_panel_silver.albedo.ktx2?sha256=395de53030dbf0c2ce2e314700ac21b21b3342e3219ea44a5af9853d673a87f8
http://127.0.0.1:18240/assets_lite/gfx/tex/xd2-f789/gfx_xd2_civ_acp_panel_silver.nrao.ktx2?sha256=3f9b8afaf14cb406bab115ba569cb62f86640151c4ce84706d1b2cf20fa8e5d6
```

T1 `fabric_mat/gfx4h_opaque` của X0eR **không tái hiện ở C2 của cả before và after lần này**. Không nhận là đã sửa: `js/citygen.js` và `js/gfx/xb4_install.js` byte-identical với base. Không dùng bốn shot giới hạn để suy trạng thái mọi pose; source lỗi nền giữ nguyên.

## Boot tắt cờ và kiểm tra bắt buộc

Tắt gfx2, cityx mặc định0, before/after T3/T1 với pin được chuẩn hóa để chỉ so phần code/request. HTTP URL gồm query và multiset đều khớp: **747/747** request T3 (662 path riêng), **704/704** T1 (621 path riêng). **554 text resource mỗi tier** giống byte, ngoại trừ đúng ASSETS_SHA trong assets.js; zero catalogue/KTX2 fetch, zero page/console/HTTP/request error (`flagoff.json`, allPass=true). Raw blob UUID khác giữa boot được giữ riêng vì browser tự sinh; không che khác biệt HTTP. Không chụp flag-off vì bốn shot đã dùng cho ACP; gate task này là request/byte, không tuyên bố pixel identity chưa đo.

`node tools/check_assets.mjs` exit0: KTX2 **478 file/167 row**, GLB/audio/horizon đạt. `node tools/diag.mjs` chạy entry gốc qua gpulock, local asset server, gfx2=1 ở T3 và T1: exit0, zero JS, zero traffic violation; T3 132xe/18walker, T1 74xe/10walker. `node tools/waterbfs.mjs` exit0, năm tuyến đạt. Các log nằm OUT. GPU process/server đóng sau từng lượt.

Test mới `tests/gfx_x0erf_cladding.test.mjs`: **3 pass/0 fail**, kiểm catalogue thật, exact flag, complete twins, acquire albedo/NRAO, reserve T3/T1, shader patch qua accessor XB4 và restore khi dispose. Với `X0ERF_BASE_REF=rv/X0eR`, **3/3 đỏ** vì catalogue base không có ACP (`new-test-base.log`). Biến này thay input catalogue/manifest/residency/mapping bằng blob Git base; không giả rằng đã chạy toàn source base. Sau bốn capture có chỉnh getter uniform để luôn đọc texture pool hiện hành; focused test cuối và diag chạy trên source cuối, shader/camera/texture của capture không đổi.

Chỉ chạy selector, không full suite. Lệnh và dòng tổng kết nguyên văn:

```text
node C:/Users/Admin/hp-world-work/box-attach/primer/test_select.mjs --base rv/X0eR --run --test-timeout 120000
TEST_SELECT_INFO base=5de66598269c3c49a0c44fcb01b97b3b5c3fd046 changed=8 selected=250/1184 full=no graph_ms=2656 parsed=3484 reparsed=3484
TEST_SELECT pass=1631 fail=117 files=250 ms=2028829 skip=23
```

Exit1, không global timeout; `skip=23` gồm21 skip +2 TODO. Selector chạy trên tám path code/tool/test, trước khi thêm report/KNOWLEDGE; source runtime cuối đã được focused-test lại. Các nhóm: root158file **920pass/32fail/19skip/2TODO**; v265file **430/20/2skip**; Pages7file **44/32**; other8file **122/2**; server12file **115/31**.

`failure-comparison.json` so tên/vị trí với **đúng archive X0eR**, không chạy lại suite hoặc replay105 ca nền. 117 lỗi gồm **105 khớp lỗi nền đã ghi nhận**, **6 khớp lỗi X0eR còn chưa đối chứng**, **3 lỗi tích hợp catalogue mới** ở bảng blocker, và **3 lỗi bổ sung chưa có đối chứng base**: `gfx_xb2b_cards.test.mjs:25` thiếu plan.json sau CLI; `gfx_xb3_ktx2.test.mjs:97` và `gfx_xb3_ktx2.test.mjs:126` lỗi module-origin dưới file URL Windows. Không gọi ba lỗi bổ sung đó là lỗi nền đã chứng minh, không cài dependency hay sửa test ngoài phạm vi. Sáu lỗi Pages chưa đối chứng giữ nguyên trạng thái cũ.

Wrapper đặt deadline2100s, timeout120s mỗi test file. Watchdog Linux `/proc` và I1e timer để handle sống trên Windows: chỉ terminate worker/descendant có chuỗi PID xác minh thuộc selector, giữ assertion FAIL; không biến kill thành PASS. Evidence `test-select-hung-worker.json`, `test-select-i1e-hung-worker.json`. `test-select-result.json` xác nhận exit1/globalTimeout=false, process sở hữu của job đã đóng.

## Storage và phạm vi

Tip local storage trước ghi là **`0ab506840641adc81d9c8de74599dc3da35cb5d9`**, đã chứa ancestor yêu cầu. Tạo worktree mới detached ngay tip đó, commit một lần, CAS fast-forward nhánh local rồi remove worktree. Storage commit **`15cb7bc35c8ab0fb89237a3a87c15d788163d91e`**, trailer `Co-Authored-By: gpt-6-astra <noreply@openai.com>`.

Chỉ thêm bốn stone KTX2 dưới `assets/gfx/tex/xd2-f789/` và `assets_lite/gfx/tex/xd2-f789/`: FULL albedo256.632B/NRAO1.036.204B; LITE albedo95.213B/NRAO254.385B; tổng **1.642.434B**. 2.794 entry cũ giữ nguyên object/byte. `storage.json` giữ từng hash. ACP không được commit lại; ba row trượt không vào storage.

Manifest giữ toàn bộ166 row/474 file cũ, thêm stone thành167/478; ASSETS_SHA trỏ storage commit trên. `tools/gen_assetsizes.mjs` đã chạy, output **915/290/290 MiB** không đổi byte nên không có diff. Storage worktree cũ của job khác không bị sửa; trước lần ghi storage tiếp theo phải đồng bộ nó với tip mới để tránh commit từ index cũ.

Chỉ sửa catalogue/manifest/pin, ba module consumer/resolver cần thiết, tool derive, test mới, report và KNOWLEDGE. `js/mapdata.js`, Activities “Đời sống phố / Câu cá & diều / Bàn cờ”, chess Board host API v1 và split fishing/kite không thay đổi. Không sửa budget, texproc/encoder/verifier, kit runtime SHA guard, T1 shader gốc hoặc các assertion gate cũ.

**Release reminder:** trước bất kỳ noibo deploy nào, nhánh `assets-storage` phải được push với `0ab50684` là ancestor của tip. Task này không push và không release.

## Blocker tích hợp catalogue

`dependency-audit.json` chứng minh trực tiếp bằng blob base, không replay 105 lỗi nền:

| Phụ thuộc | Base | Candidate | Tác động |
|---|---|---|---|
| `content/gfx/provenance.json` | Đủ641 UID | Catalogue643 UID, thiếu ACP +stone trong sidecar | `gfx_xb3_catalog.test.mjs:9` lỗi mới; provenance inline không thay được hợp đồng sidecar |
| `content/gfx/material_residency.json` | Source SHA khớp catalogue | Còn SHA base `b1a78e92…`, catalogue mới `95391216…` | `gfx_xb3r_selection.test.mjs:121` lỗi mới; phép đo budget OUT không sửa chứng thư committed |
| `js/gfx/kits/cards_data.js` | `sources.materials` khớp base | Còn SHA base | `prepareKits` từ chối tại source-SHA guard; `gfx_xb2c_runtime.test.mjs:67` FAIL |

Hai JSON phụ thuộc không có trong allowlist; không đổi chúng hoặc nới kiểm tra để nhận GO. `cards_data.js` thuộc resolver nhưng chỉ cập nhật riêng nó vẫn để provenance/residency sai, nên giữ cả bộ hiện trạng và báo rõ. Bản provenance hoàn chỉnh do builder sinh sẵn trong OUT; chưa có bản residency mới được chứng nhận. Test catalogue cũ còn kỳ vọng năm refusal/83 f789 row, cũng cần cập nhật đúng acceptance mới khi đồng bộ bộ dữ liệu, không xóa kiểm tra provenance.

Consumer ACP dùng legacy fabric nên hiện được trong ảnh dù kit chuẩn bị fail-closed. Game hooks kit vốn chưa nối trên base, không dùng sự vắng hook đó để tuyên bố bộ dữ liệu mới hợp lệ.

STATUS: NO-GO: ACP đạt gate hiển thị nhưng catalogue chưa đồng bộ provenance/residency và SHA kit; không được coi các lỗi mới này là lỗi nền
