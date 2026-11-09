# X0eS — sửa bốn redraw và xuất bản qua gate tự động

08/11/2026. Base code `20e2a5bafcf4b821bc38bbbb288a273fef81c381`, nhánh `fix/X0eS`. Bằng chứng và các recipe chạy lại: `C:/Users/Admin/hp-world-work/jobs-out/X0eS/`. Nguồn đã sửa và hai ảnh kiểm tra mỗi hàng: `C:/Users/Admin/hp-world-work/gfx/design/xd2-f789/img_redraw_seamless/`. Không push/release.

**Cả 4/4 hàng qua gate texture, được lưu local và repin. Nghiệm thu runtime còn NO-GO:** catalogue hiện loại cả bốn UID; golden trước/sau đều GET KTX2 mới = 0 và có lỗi shader nền. Không sửa catalogue/runtime ngoài allowlist để tạo GET giả.

## Giữ hình và xử lý

`tools/gfx/make_seamless.mjs` thực hiện half-offset có đảo ngược đúng cả kích thước lẻ, feather cosine trong linear light và trả về tọa độ gốc. Chỉ số ΔE2000 dùng mọi pixel ngoài dải nối, Lab D65, kL=kC=kH=1; mean ≤2 và p95 ≤6. PNG opaque vẫn RGB8, không phát sinh alpha coverage.

Gạch đỏ chỉ thêm gain linear toàn cục 1,11. Xi măng đo autocorrelation RGB: chu kỳ U 409,655774/V 409,590632 pixel, snap thành 409,6 = 2048/5, không ghép hai pha lưới khác nhau. Rãnh chợ căn vị trí tối ở hai đầu V từ x=1403/1356 về 1379,5; warp chỉ nằm trong dải nối, không đổi phần giữa.

Nguồn đã nối vẫn bị pipeline cũ mở seam trở lại: de-light chạy sau sửa seam, nhưng nhánh sửa lần cuối chỉ được gọi khi ratio >1,5. Recipe riêng cho bốn hàng dùng tùy chọn có sẵn: `patchOctaves=0` để không thêm patch tiếp tuyến vào seam đã sửa, **siết** `seamRejectRatio` xuống 0,0001278568003835704 để sửa lại sau de-light. Xi măng giữ feather32; các hàng khác128. Không sửa `tex_rules.json`, encoder, verifier, runtime hoặc ngân sách; mọi quality threshold giữ nguyên. Options và hash của effective rules được ghi trong provenance từng hàng; root rulesHash vẫn chỉ policy mặc định không đổi.

Đá rửa: nguồn hạt nhỏ gây lỗi ETC1S ở L0 và L2; tăng compression1→5 giúp L0 nhưng chưa cứu L2. Thử các filter/effort riêng được giữ trong `study*`, `stone-*` và `options-study*`. Cầu nối upstream `setMipFilter` nhận **uint32**, không phải tên; chuỗi `lanczos3` đang thành index0 (box). Recipe đá dùng số0 rõ ràng, compression5, bộ Gaussian periodic linear-light của pipeline sigma1,4, mix55% **chỉ luminance**, giữ chromaticity và 45% chi tiết gốc. FULL vẫn1024, LITE512; không hạ độ phân giải, đổi reference hoặc sửa gate. FULL L0 **34,364138**, L2 **32,017646 dB**; biên L2 hẹp nhưng encode lặp byte-identical. Filter mạnh hơn bị loại nếu ΔE vượt giới hạn.

Verifier so decoded với **processed pixels sau resize ở cùng kích thước**, không so nguồn2048 với bản1024. Vì vậy lỗi gate là lượng tử hóa ETC1S trên chi tiết còn dày sau resize, không phải tính PSNR trực tiếp cho resize. Đối chứng cùng nguồn nối và processing (`patchOctaves=0`, giữ FULL1024): effort5 chưa antialias chỉ L0/L2=32,076160/31,261140; bản luma55% đạt34,364138/32,017646. Các thử đổi filter chuỗi cho byte-identical vì bị ép về0; thử index1/2/4/6/8/12 không cứu cả hai mip. Bản lọc RGB75% đạt PSNR nhưng **bị loại** vì ΔE mean2,918939/p957,564946; không nới giới hạn giữ hình để nhận nó.

## Gate từng hàng

Giới hạn seam là **exclusive** `<0,0001278568003835704`, exposure≤2; opaque albedo L0/L2≥32 dB ở cả FULL/LITE, NRAO theo verifier gốc, GPU RGBA≥45 dB. ΔE dưới đây so **nguồn sửa với ảnh chủ đã duyệt**, không phải miễn kiểm processed albedo.

| Hàng (`gfx_xd2_`) | Dải nối px | ΔE mean / p95 | Seam cuối | Exposure | Albedo min dB | GPU RGBA min dB | Quyết định |
|---|---:|---:|---:|---:|---:|---:|---|
| civ_brick_red_paver_yard | 256 | 1,928652 / 2,418429 | 0 | 1,990880 | 34,134863 | 52,255459 | Publish |
| civ_cement_tile_pattern | 32 | 0,095784 / 0,621973 | 0 | 1 | 38,978719 | 52,572468 | Publish |
| civ_washed_stone_beige | 256 | 1,933873 / 5,587348 | 0,00007282260414 | 1 | 32,017646 | 51,198572 | Publish |
| mkt_concrete_floor_stained | 256 | 0 / 0 | 0 | 1 | 37,170794 | 53,184584 | Publish |

`input-audit.json`, `publication-decisions.json` giữ hash nguồn trước/sau, options, mọi map/mip và lý do gate; không thay record QC nguồn gốc. `owner_seams_after.jpg` giữ layout năm hàng 990×2650 giống sheet cũ: ảnh chủ duyệt | half-offset sau sửa; ACP chỉ là hàng đối chiếu. Đã xem montage và contact xi măng/rãnh sau processing; ảnh kiểm PNG đầy đủ được giữ ngoài repo.

## Ingest và storage

Plan chạy entry gốc `ingest.mjs --plan`:648 rows,0 lỗi adapter; exit1 vì stress budget toàn catalogue, không dùng stress budget làm used-residency. API `runRow` của cùng `ingest.mjs` chạy tuần tự đúng bốn hàng với recipe đã ghi, `checkDeterminism:true`, `contacts:true`:4 ok,16 file, FULL/LITE encode độc lập. Không giả cache hoặc nhận hàng `quality_reject`.

Probe giữ HTML, transcoder, shader đọc RGBA và reviewer gốc; runner ngoài repo chỉ đổi đường dẫn host/port18262 và Chrome hệ thống. RTX4060/D3D11 qua gpulock,40 map/profile +2 array đạt,0 pageerror/request error; nhỏ nhất51,198572 dB. Raw readbacks gzip/hash và replay reviewer đạt trong `probe/`.

Storage **`8dd7e1cafe76aae518eef17e36fe73a5e3e167dc`**, parent chính tip lúc xuất bản **`15cb7bc35c8ab0fb89237a3a87c15d788163d91e`**. `merge-base --is-ancestor 50c4ff49 <tip>` đạt. Worktree mới detached/no-checkout tại tip, `read-tree HEAD` giữ toàn index; một commit, trailer `Co-Authored-By: gpt-6.1-sol <noreply@openai.com>`, advance ref bằng compare-and-swap; worktree đã remove. 12 addition +4 update của đá rửa đã có từ X0eRF; **2794 entry không liên quan giữ nguyên object**, không xóa file cũ. Không sửa checkout storage của job khác.

Manifest giữ nguyên165 hàng/470 file cũ, thêm4 hàng/16 file→169/486; chỉ đổi ASSETS_SHA trong `js/assets.js`. `gen_assetsizes` tái sinh915/290/290 MiB thay916/285/285 do các GLB đã ở tip storage, không phải texture làm tăng5 MiB lite. `check_assets` đạt:486 KTX2/169 rows/130.863.749 byte cùng GLB/audio/horizon.

## Kiểm chứng cuối

Test mới12/12 xanh; cùng hai test file copy vào worktree base20e2a5ba cho kết quả đỏ: tool chưa tồn tại và cả bốn row chưa được xuất bản. `waterbfs` đạt5/5 tuyến. Không chạy toàn suite, không gọi sub-agent.

Tái sinh độc lập cả bốn nguồn và hai ảnh kiểm tra mỗi nguồn: **12/12 PNG trùng SHA-256** (`source-determinism.json`). Không chỉ dựa vào kiểm byte encoder. Test synthetic8 ca phủ half-offset lẻ/chữ nhật, giữ pixel ngoài band, đóng hai trục, đo/snap period, một rãnh liên tục, regression de-light mở seam, kiểm ΔE từ chối đổi màu, luma/chromaticity và PNG RGB/determinism. Bốn test publication kiểm UID/source hash, toàn bộ twin và số gate.

### GPU runtime và budget

GPU tour giữ đúng8 camera C1–C8 main/walk trong `golden_scenes.json`, seed314159, virtual clock, settle≥6 frame,1280×720 DPR1, `?gfx2=1&cityx=1`, actual TIER3/TIER1 và qaProfile tương ứng. Asset server lấy đúng Git blob ở pin từng lượt, không thay FULL bằng LITE; observer acquire chỉ ghi stack, áp giống nhau trước/sau. Chrome hệ thống RTX4060/D3D11 qua gpulock. Có32 PNG gốc và16 PNG before|after trong output.

| Lượt | Poses settled | Pageerror | Console error | HTTP/request lỗi | KTX2 GET mới | Resident runtime MiB |
|---|---:|---:|---:|---:|---:|---:|
| Before T3 | 8/8 | 0 | 3 | 0 | 0 | 0,133728 |
| After T3 | 8/8 | 0 | 3 | 0 | 0 | 0,133728 |
| Before T1 | 8/8 | 0 | 4 | 0 | 0 | 0,128906 |
| After T1 | 8/8 | 0 | 4 | 0 | 0 | 0,128906 |

Mỗi UID mới có GET=0 ở cả hai tier. `content/gfx/materials.json` vẫn có cả bốn exclusion `VISUAL_CHECK_FAIL`, không có material row/consumer tương ứng. Không đổi catalogue, provenance/residency sidecars hay gọi acquire giả trong QA. Đây là ranh giới allowlist của task; cần một task nối catalogue/consumer riêng để nghiệm thu xuất hiện trong game.

Cả trước/sau tái hiện `gfx_kit_l2_T3/T1` và `gfx_kit_card_T3/T1`: fragment shader dùng hơn16 texture units, rồi runtime báo `kit program is not runnable`. T1 thêm `fabric_mat`: `gfx4h_opaque` redefinition. Hai `diag` gọi đúng entry gốc qua gpulock (`assetsrc=local`,gfx2=1,TIER3/full vàTIER1/lite) **exit1** vì console shader; thực thể/thuyền/nhiệm vụ/giao thông không vi phạm,132xe/18walker và74xe/10walker. Không biến console error thành pageerror=0 để nhận cả nghiệm thu là đạt.

16 cặp golden có7 cặp trùng pixel; các cặp còn lại không được miễn bằng tolerance, mean ΔE lớn nhất0,376594. Program keys T3 khác, T1 bằng trong tour; raw inventory giữ nguyên. Flag-off dùng default cityx (không ép cityx=0 trong URL),4 boot đều0pageerror/console/HTTP error và0manifest/KTX2 GET. C1 flag-off T3 exact share0,998690321/maxΔE1,193495; T1 share0,999918620/maxΔE3,480592; program keys đều khác. Không nhận đã chứng minh flag-off pixel/program identity tuyệt đối. Ngoài ASSETS_SHA, source runtime bằng base byte-for-byte.

Budget dùng cùng XB3R `selection:used`, `residencyOption:reduced`, landmark reserve publication-aware, lazy mask và library allocation model; không tăng cap, bỏ mip hoặc drop row để lấp lỗi. Tất cả10/10 đạt, before=after do bốn UID chưa được catalogue dùng. Đây là model allocation, không phải VRAM driver; MiB token-only trong tour không chứng minh cả bốn texture đã resident.

| TIER | Desktop model MiB | Phone model MiB | Owner cap MiB |
|---|---:|---:|---:|
| T3 | 164,297638 | 131,711220 | 384 |
| T2 | 105,628815 | 87,709114 | 256 |
| T2M | 41,110138 | 32,961220 | 96 |
| T1 | 16,177338 | 12,652138 | 48 |
| T0 | 5,700241 | 3,188622 | 16 |

### Selector

Selector chỉ chạy tập được chọn, không whole suite; base `noibo` đã advance độc lập từ20e2a5ba lênff29c3ae trong lúc job chạy. Không merge/rebase các thay đổi đó vào job.

```text
node C:/Users/Admin/hp-world-work/box-attach/primer/test_select.mjs --base noibo --run --test-timeout 120000
TEST_SELECT_INFO base=ff29c3ae0e4e8f2255cd8860e069dfe346a88d18 changed=9 selected=242/1191 full=no
TEST_SELECT pass=1499 fail=118 files=242 ms=1278951 skip=21
```

Wrapper có deadline2100s, lệnh ngoài2160s và theo dõi ownership cây Node. Lượt kết thúc exit1 sau1278,951s, **không global timeout**. Dừng đúng hai worker đã ghi FAIL nhưng còn giữ event loop: `fix2fu_watchdog.test.mjs` sau idle149s và `i1e_activation.test.mjs` sau idle142s; không xóa assertion, không chuyển lỗi thành skip/pass. Log ownership/CPU và PID được giữ trong `test-select-hung-worker.json`, `test-select-i1e-hung-worker.json`; wrapper cuối không còn descendant cần dọn.

| Nhóm selector | Pass | Fail | Skip |
|---|---:|---:|---:|
| root+net | 936 | 29 | 19 |
| v2 | 430 | 24 | 2 |
| pages+wave7+mapdata | 44 | 32 | 0 |
| other | 78 | 2 | 0 |
| server | 11 | 31 | 0 |

Chỉ replay các case lỗi trên worktree base20e2a5ba, không chạy suite base. Cả29 tên lỗi root tái hiện FAIL:6 case release guard/traffic generator/brand/hermetic census/Windows URL của gfx_ktx2,3 watchdog và20 case còn lại (`base-failures.json`, `base-root-rest.json`). Control watchdog cũng giữ event loop và bị dừng cây riêng sau35s.

Trong v2,18 tên case tái hiện FAIL trên base; riêng activation đã in đủ6 FAIL rồi control bị dừng sau60s vì leak. Bốn subcase viewport của g17b chưa đối chứng riêng: control đã lỗi ở parent do chờ DOM; proof dừng sau60s trước khi có kết quả assertion. Không gọi hai control timeout là pass và không kết luận toàn bộ118 lỗi là lỗi nền. Các lỗi Pages/other/server chưa replay base; log giữ nguyên, gồm thiếu esbuild và lỗi đường dẫn/symlink Windows. `selected-summary.json` đối chiếu từng tên và ghi các khoảng trống này. Hai test file mới đều xanh trong selector; nguồn runtime giữ nguyên ngoài ASSETS_SHA.

### Bàn giao

Tất cả gate texture và kiểm tra storage/manifest đã đạt;12 test mới đạt và12 ảnh nguồn/check tái sinh byte-identical. Chưa nghiệm thu game: cần task có quyền nối catalogue/consumer cho bốn UID, sửa shader/diag và xử lý các lỗi kiểm thử còn lại. Không thay code runtime ngoài allowlist hoặc nới gate để ghi GO. Báo cáo giữ cả bằng chứng thất bại; không push/release.

Worktree đối chứng đã gỡ đăng ký và xóa nội dung. Windows để lại thư mục rỗng `jobs-out/X0eS/noibo-baseline` (Permission denied); lệnh xóa thư mục rỗng bằng PowerShell bị bộ duyệt tự động từ chối với lý do `blocked by policy`. Không thử vòng qua lệnh bị chặn; phần dư ngoài repo không ảnh hưởng artifact hoặc commit.

STATUS: NO-GO: runtime còn loại bốn UID, GET mới=0; shader/diag nền lỗi; flag-off chưa có pixel/program identity tuyệt đối; selector 118 fail
