# XB2aFUFU — polish sau review XB2aFU

Base: snapshot một commit `744571b3c284a2415abd968a31628e1a79685817`, đã có XB2aFU. Đọc `/work/attach/primer/PROJECT_PRIMER.md` trước khi làm; ba tiền điều kiện nội dung đều đạt. Chỉ sửa kit, emit material, QA/test và tài liệu trong allowlist; không nối game, sửa JSON DESIGN, budget/share/radius hay thêm asset. Source commit `ca546f5`. Giữ nguyên 67 chữ ký hàm export đã có; `nightColourHex` là helper bổ sung.

Evidence: `/work/evidence/xb2afufu/`. Node 24.21.0, Chromium 156, Playwright-core 1.48.2, SwiftShader CPU. Ảnh/count dùng để kiểm chức năng; không suy ra FPS, frame-time, màu đèn quang học hoặc hiệu năng GPU.

## Openings và biển hiệu

Mảng đen ở tube_old/tube_90s là các plane cut/glass của railing trong `balcony_slab`/`balcony_full`, không phải mặt bê tông slab. Cùng đường token này còn ảnh hưởng tube_new, French shop và estate. Chúng nay tái sử dụng chính geometry cũ qua shader interior trung tính, occupancy=0; không nhân paint/curtain và không thêm mặt emit trùng.

Ở warehouse, phần đen thực đo là plane `$cladMat` của `WALL_BAY`, token tôn `f6_tole_trapezoid`. Door atlas `f6.trim.doors` trong fixture này vốn sáng hơn ngưỡng, không xác nhận nhận xét “mọi bay đều đen”. Cả door và panel nay cùng tông interior. Các mặt preview phải tham gia phép trừ coplanar trước khi chuyển sang emit: nếu chuyển thẳng, tường đặc trùng mặt phẳng thắng depth tie và che tông xám. Đường catalogue vẫn có qua `budget.tokenFallbacks=false`; `budget.windowTokens=false` giữ đường art của ban công trên các tier cao, T1 giữ card nhìn thấy như hợp đồng cũ.

Tông chung đổi từ `#7B7C7D` (~0,201 albedo tuyến tính) sang `#808182` (~0,219), để có khoảng cách với floor 0,03 trên PNG thực lưu. `xb2a_regions.mjs` dựng mask từ geometry thật, dùng depth của scene, trừ đúng trim/occluder rồi erode 1 pixel. Gate kiểm **mọi pixel foreground còn lại**, không dùng percentile để giấu vùng đen; synthetic regression có một pixel đen giữa vùng sáng vẫn trượt. Giá trị dưới đây là luminance sRGB-decoded của byte PNG; `rawMinimum` trong JSON giữ cả giá trị trước decode. Gate tương phản percentile 2–98 của toàn elevation cũ vẫn giữ riêng.

Đo trước bằng source nguyên snapshot với cùng QA mới (`--baseline`, exit 1 đúng kỳ vọng); đo sau bằng `final/probe-complete/` (exit 0). Mỗi ô là minimum trên các vùng opening nhìn thấy của family/profile, floor **0,03**.

| Family | T3 trước | T3 sau | T1 trước | T1 sau |
| --- | ---: | ---: | ---: | ---: |
| tube_old | 0,002777 | 0,039360 | 0,002777 | 0,039360 |
| tube_90s | 0,002777 | 0,039360 | 0,002777 | 0,039360 |
| tube_new | 0,002777 | 0,039360 | 0,002777 | 0,039360 |
| fr_shop | 0,002777 | 0,039360 | 0,002777 | 0,039360 |
| fr_villa | 0,033194 | 0,039360 | 0,033194 | 0,039360 |
| collective_old | 0,033194 | 0,039360 | 0,033194 | 0,039360 |
| highrise_new | 0,033194 | 0,039360 | 0,033194 | 0,039360 |
| port_warehouse | 0,006085 | 0,039360 | 0,005986 | 0,039360 |
| civic | 0,033194 | 0,039360 | 0,033194 | 0,039360 |
| market | 0,033194 | 0,039360 | 0,033194 | 0,039360 |
| temple | 0,033194 | 0,039360 | 0,033194 | 0,039360 |
| f10_suburban | 0,033194 | 0,039360 | 0,033194 | 0,039360 |
| f11_estate | 0,002777 | 0,039360 | 0,002777 | 0,039360 |
| f12_roadside | 0,038806 | 0,038806 | 0,038708 | 0,038708 |

Sau: **28/28 elevation**, 50 nhóm vùng, **404.796 pixel foreground**, **0 pixel dưới floor**; minimum toàn sheet 0,038708. Slab quá mỏng/edge-on hoặc bị che có 0 sample và ghi rõ null trong JSON, không nhận là đã đo bề mặt khuất. JSON `final/luminance-comparison.json` và `probe-complete/probe.json` giữ số chưa làm tròn, số pixel và keys từng part. Đã xem trực tiếp kit sheet trước/sau.

French sign đúng là mất mặt màu: tại tâm hai sign face T3/T1, trước đều RGB **[6,10,10]**, sau đỏ **[145,6,4]** và teal **[3,50,55]**. Nguyên nhân gồm railing che lintel band và emit shader dùng interior grey khi tắt. Sign clearance nay lấy từ depth ban công authored; sign face giữ scheme tint ban ngày/khi tắt, bỏ attenuation curtain của cửa sổ, giữ lịch/gain backlit. Probe chọn đúng `sign_*` / `$scheme`, đo pixel thật để bắt cả che khuất lẫn mất tint. Biển vẫn trống, không tên kinh doanh.

Bảng tương phản mặt biển (N/A chữ): mặt biển trống, không có chữ nên không áp tỉ lệ 4,5:1 cho văn bản; chỉ đo nhận diện màu — đỏ tâm [145,6,4] (trước [6,10,10]), teal tâm [3,50,55] (trước [6,10,10]) ở cả T3 và T1, đều khác rõ so với viền/lintel tối. Khi có chữ in thật, đo tương phản chữ/nền ≥ 4,5:1 sẽ thêm ở đợt art.

## Placement trong ngân sách cũ

- Warehouse: container ISO theo mix/stack đã authored, tối đa 32 cột, chỉ đặt khi có `rec.yardFootprint` hoặc `rec.parcelFootprint`. Kiểm đỉnh và giao cạnh để không bắc qua parcel lõm hoặc xuyên nhà. Cổng, lane, floodmast và toàn bộ auxiliary yard lighting còn mở.
- Civic French: pavilion giữa có bay cửa nhô, tường cắt lỗ và pediment/attic balustrade. So với assembly không pavilion, chỉ đặt khi cap cũ có conservative headroom; không nới trần. Segmental crown hiện là token tam giác có ghi decision; corner pavilion còn mở.
- Market: một wet counter và một dry platform trong footprint, chừa aisle giữa; cap có thể prune detail. Ảnh QA có cutaway bỏ mái để thấy quầy; geometry đầy đủ vẫn được tính riêng. Dressing chợ ngoài đường thuộc XB5.
- Villa: boundary/gate từ polygon parcel được cung cấp, T2/T3; `parcelFrontEdge` là override tùy chọn. T1/T2M dành sức chứa cho facade nên còn mở. Không suy parcel từ footprint nhà. Boundary/yard không lặp trên upper stepped mass; part keys riêng cho từng span và segment.

Không đưa source module dressing mới vào tổng allowance của low tier. Những phần thêm phải chi từ cap hiện hữu và tuân tier nesting. Regression kiểm cap, keys, containment và parcel có notch cắt qua nhà dù mọi đỉnh nhà vẫn ở trong polygon.

**Cả 44.056 core records đều thiếu parcel/yard polygon** (`final/core-land-context.json`); vì vậy yard và boundary mới là khả năng của assembler khi caller có dữ liệu đất, chưa phải yard/rào của toàn thành phố. Có 6 market core, không market nào rear-step. Guard giao cạnh/ground-mass thêm cuối chỉ tác động nhánh context tùy chọn, không đổi counts của audit core.

Ảnh trước/sau và counts từ `node tools/qa/gfx/xb2a_placement.mjs` ở `final/placements-complete/`; ảnh đều 512×512, một Chromium, 0 page/request/shader error. Đã xem ảnh villa/yard/civic và cutaway market. Bảng T3 sau đây tính **đầy đủ cả mái**, không lấy counts của cutaway để qua cap.

| Fixture có context | Total tris trước → sau | Cap tris trước → sau | Cap giữ nguyên | Scope |
| --- | ---: | ---: | ---: | --- |
| Villa + parcel | 1.868 → 3.050 | 1.208 → 2.390 | 6.000 | modules |
| Warehouse + yard | 528 → 786 | 528 → 786 | 27.000 | building |
| Civic French + pavilion | 3.262 → 3.398 | 3.262 → 3.398 | 10.800 | building |
| Market | 766 → 802 | 766 → 802 | 8.400 | building |

Yard fixture giữ 9 cột/24 container sau clipping; villa có 135 boundary/gate parts, market 4 parts cho 2 quầy. Tests kiểm thêm các profile thấp, cap và nesting. Mọi art/atlas còn thiếu vẫn là token, không nhận visual sign-off.

## Night

Old tube ground mở dùng probability 0,8 trong 18–22; ground đóng dùng leak probability 0,1 ban đêm, gain 0,15 và khe shutter hẹp. Tube_90s có một subset seed ổn định 25% nhận bulb nhỏ ở cửa, cap-prunable và chỉ mass tầng trệt. Không cấp PointLight hoặc nối light-grid runtime.

F4 có đúng 4% altar-red share từ source, lấy từ phần warm, không đổi occupancy/curtain identity. RGB per-family/hour-band được lưu cùng shared night table: F4 2700/6000 K; F5 apartment cool 5000 K, office 4000 K, hotel warm 2700 K; hospital cool 5000 K. Đây là token xấp xỉ. Dữ liệu nguồn không có schedule drift nhiệt độ theo giờ riêng; không tự bịa schedule. Caller có thể cấp `colourBands` theo biên nửa giờ trong material rule rows.

Hai bộ shader thật, **240.000 case/bộ**, đều **0 state/colour/curtain/RGB mismatch**. Test Monte Carlo giữ `windowLit` trong **±1,5 điểm phần trăm** ở mọi hour band của các case kiểm. Bảng bổ sung 7 family/unit ×24 giờ ×10.000 identity có sai số lớn nhất **0,78 pp** (`final/night-bands.json`); đây không phải thay đổi lịch xác suất. Night close T3/T1 eyeR=12 m đều thấy cửa sổ lit, raw luma 8-bit emit bật 179,4046 / tắt 55,8596, delta 123,5450.

## Audit cap toàn lõi

Mẫu số 44.056, kitted 43.919. Cột trước lấy từ bảng XB2aFU đã commit trong snapshot (`docs/XB2aFU_REPORT.md`), không nhận là một audit BASE mới. Cột sau là lần chạy mới `kit_cost.mjs --core-caps`, actual clipping/triangulation như upload. F123 vẫn modules-only (`capTris=moduleTris`), các family khác toàn nhà; scene luôn tính tổng shell+module. Không sửa cap/share/radius/program headroom.

| Profile | XB2aFU trước | Trước % | XB2aFUFU sau | Sau % | Nesting lỗi | ≤0,5% |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| T3 | 20/44.056 | 0,04540 | 20/44.056 | 0,04540 | 0 | Đạt |
| T2 | 23/44.056 | 0,05221 | 23/44.056 | 0,05221 | 0 | Đạt |
| T2M | 110/44.056 | 0,24968 | 107/44.056 | 0,24287 | 0 | Đạt |
| T1 | 79/44.056 | 0,17932 | 82/44.056 | 0,18613 | 0 | Đạt |

T0 không dựng LOD0: 0 triangle, không có nhà over-cap. Audit bốn profile có geometry exit 0; cả ba cặp tier giữ nesting trên 43.919 nhà. Tổng 232 ngoại lệ theo profile, đầy đủ trong `final/core-exceptions.csv` và `final/core-caps-verified.json`.

Đối chiếu thêm source BASE thật cho các civic mới vượt trần (`before/civic-delta.json`, `final/civic-delta.json`): pavilion làm 3 nhà T1 và 1 nhà T2M chuyển sang over-cap. Guard headroom dùng estimate trước clipping; actual geometry vẫn là số quyết định trong audit. Không che các ngoại lệ này bằng estimate và không nâng cap. Chúng vẫn thuộc danh sách cần xử lý trước nghiệm thu từng công trình; tỷ lệ profile phải tiếp tục ≤0,5%.

| Index / ID civic | Profile | Tris BASE → sau | Cap không đổi |
| --- | --- | ---: | ---: |
| 4586 / `rb:58082:4388:1705` | T1 | 1.354 → 1.556 | 1.509,672151 |
| 21772 / `rb:65142:4122:-65` | T1 | 2.882 → 3.024 | 3.021,375833 |
| 26605 / `rb:2377:-9253:3687` | T1 | 773 → 803 | 783,252891 |
| 4586 / `rb:58082:4388:1705` | T2M | 2.854 → 3.351 | 3.019,344303 |

T2M đồng thời bỏ được 4 ngoại lệ tube_90s tại index 2267/26831/30913/41441 sau các lựa chọn optional part trong cap cũ; đây không phải tăng trần. Không dùng tỷ lệ đạt toàn tập để nhận từng ngoại lệ là đạt. Danh sách mọi over-cap, family/ID/index, actual tris/shell/module/cap và nesting nằm trong `final/core-caps-verified.json`; delta so XB2aFU nằm trong `final/core-cap-delta.json`, danh sách phẳng trong `final/core-exceptions.csv`.

## Ngân sách 47 góc nhìn

`kit_cost.mjs --all` exit 0, cả năm profile đạt. Worst calls và triangles có thể thuộc view khác nhau; bytes là max view, không phải resident toàn thành phố. Shadows là analytic accounting, chưa là GPU shadow pass; LOD1/2 chưa tính.

| Profile | Worst calls / limit | Worst tris / limit | Max bytes/view |
| --- | ---: | ---: | ---: |
| T3 | 50 / 227,5 | 384.152 / 2.100.000 | 17.803.179 |
| T2 | 39 / 175 | 239.090 / 1.400.000 | 10.993.866 |
| T2M | 21 / 91 | 52.730 / 630.000 | 4.345.413 |
| T1 | 9 / 63 | 11.064 / 350.000 | 1.795.287 |
| T0 | 0 / 120 | 0 / 400.000 | 0 |

## Kiểm chứng và tái lập

- Baseline suite **45/45**; final suite `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb2a_*.test.mjs`: **52/52**, 0 fail/skip/cancel. Bảy test polish kiểm black-patch gate, neutral geometry, sign scheme/clearance, parcel/yard, pavilion/stalls, altar/hour bands và leak/bulb identity.
- `node tools/gfx/kit_plan.mjs --core --out <plan-run{1,2}.js>`: mỗi lượt checked=44.056, mismatch=0; hai tệp byte-equal và giống `plan_core_data.js`. SHA-256 **a7ed51270058d1d3427bd6824cc8829aac0266dfe23889f648309e483106c243**, 1.101.193 byte. Đây là hash thực của snapshot này, không lặp hash khác trong report lịch sử.
- `node tools/gfx/kit_hashes.mjs --out <hash-complete{1,2}.json>`: hai lượt byte-equal và bằng fixture đã sinh lại; SHA-256 **dd937e3443a9c24e9d4f701da011027091e4fcb0bdeb0aa476cbcd0a6f2b5b1a**. Không sửa hash bằng tay.
- `node tools/qa/gfx/xb2a_probe.mjs --sheet --baseline --out /work/evidence/xb2afufu/before/probe-final-gates`: source snapshot, exit 1 vì gate mới bắt đúng lỗi; 0 page/request/shader error. Không dùng failure này như kết quả candidate.
- `node tools/qa/gfx/xb2a_probe.mjs --sheet --out /work/evidence/xb2afufu/final/probe-complete`: exit 0; batched/merged max pixel diff=0, count parity đạt; programs T3/T2/T2M/T1/T0 = **8/8/8/5/4**, delta sau warm=0. Sheet/cận cảnh/parity như trên.
- `node tools/gfx/kit_cost.mjs --all --out /work/evidence/xb2afufu/final/cost-verified.json`: exit 0. `--core-caps --out /work/evidence/xb2afufu/final/core-caps-verified.json`: exit 0, bảng trên là kết quả cuối.
- Static: pure modules không eval/new Function/Math.random/Date/three import, không importer game mới, giữ 67 chữ ký hàm export cũ, không dòng source mới >1.000 ký tự; KNOWLEDGE append-only, diff chỉ allowlist. Manifest/chữ ký/checks ở evidence `final/`.

Các log/vòng sửa trung gian được giữ nguyên trong evidence và không phải kết quả cuối. Cost JSON lớn được gzip lossless; manifest nén ghi SHA-256/kích thước bản thô. Không cài dependency, thêm asset hoặc dùng tác tử con.

## Còn mở

- Các civic over-cap riêng lẻ nêu trong audit, dữ liệu parcel/yard thật và boundary villa tier thấp; toàn bộ yard lanes/gate/masts/lighting, ngoài các container đã làm.
- Corner/curved civic pavilion, full market dressing và outdoor rows; compound temple nhiều hall/helper roof/stupa.
- French retrofit/projecting wings, đầy đủ subtype crown, scaffold/crane/net/yard/foundation/sag F12; phân bố decal/clutter, row-wide F11/end-cap và numeric-p DESIGN recovery còn nguyên.
- Schedule nhiệt độ theo giờ chưa có nguồn; lamp spectra, warehouse auxiliary lights, F10 porch/F11 facade-gate-curtain/full F12 hours chưa đầy đủ. Ingestion/propagation light-grid thuộc XB4c.
- Hip reflex wavefront split events, art/atlas chưa ingest và kiểm GPU thật. Token preview và hộp CPU không thay thế các cổng đó.

STATUS: PASS — các cổng kỹ thuật XB2aFUFU đạt; phần placement/art/dữ liệu và ngoại lệ từng nhà còn mở được liệt kê ở trên.
