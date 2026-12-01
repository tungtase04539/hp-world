# X0eS2 — ba hàng đạt gate nghiêm ngặt; rãnh giữ exclusion

08/11/2026. Base hộp `892403a`, bản snapshot phẳng được cấp cho nhiệm vụ `box/X0eSF (5dbe3155)`. Primer được đọc trước mọi thao tác. Ba tệp `phaseD/jobs/X0eS.md`, `X0eSF.md` và `X0eSF-REJECT.md` cùng ancestor laptop không có trong hộp; đã đọc báo cáo X0eS/X0eSF trong nhánh và dùng nguyên plan/ảnh owner-approved đính kèm. Không tự dựng lại tài liệu thiếu.

**3/4 hàng đạt mọi gate texture tự động trong hộp:** gạch đỏ, xi măng và đá. Catalogue/alias/provenance/manifest chỉ giữ ba hàng này. Rãnh ở đúng ORIGINAL x=355,5 trượt ΔE p95, giữ `VISUAL_CHECK_FAIL` và không còn reference runtime. GO của nhiệm vụ là gói bàn giao có ít nhất một hàng đạt; storage, repin và nghiệm thu GPU thật thuộc laptop, chưa release.

## Gate và xử lý

Không sửa `tex_rules.json`, `make_seamless.mjs`, verifier, decoder, runtime hay ASSETS_SHA. Seam phải **<0.0001278568003835704**, exposure≤2, ΔE2000 ngoài band mean≤2/p95≤6, Sobel năng lượng luma8 trong/ngoài band≥0,85 cho cả bốn hàng. Albedo FULL+LITE L0/L2≥32 dB; NRAO giữ gate normalMean≤3°, normalP99≤12°, rough/AO PSNR≥36 dB. RGBA readback≥45 dB. Mọi quyết định dùng số đầy đủ, không làm tròn để cho qua.

| Hàng | Seam | Exposure | ΔE mean / p95 | Sobel | Albedo min dB | RGBA min dB | Quyết định |
|---|---:|---:|---:|---:|---:|---:|---|
| civ_brick_red_paver_yard | 0 | 1.997727 | 1.962081 / 2.466931 | 0.972911 | 33.770249 | 52.238069 | PASS |
| civ_cement_tile_pattern | 0 | 1.000000 | 0.095784 / 0.621973 | 0.916153 | 39.051894 | 52.555501 | PASS |
| civ_washed_stone_beige | 1.063393706e-4 | 1.000000 | 1.976549 / 5.797929 | 0.980087 | 32.001005 | 51.129026 | PASS |
| mkt_concrete_floor_stained | 0 | 1.000000 | 1.695739 / 12.970274 | 0.865854 | 36.424515 | 52.846476 | REJECT: ΔE p95 |

| Hàng | FULL L0 / L2 dB | LITE L0 / L2 dB |
|---|---:|---:|
| civ_brick_red_paver_yard | 33.770249 / 34.701734 | 37.739798 / 38.819716 |
| civ_cement_tile_pattern | 40.123394 / 39.663437 | 41.821044 / 39.051894 |
| civ_washed_stone_beige | 34.013246 / 32.001005 | 34.696302 / 35.391002 |
| mkt_concrete_floor_stained | 36.424515 / 37.954836 | 40.397166 / 41.240361 |

Gạch giữ nguyên recipe X0eSF: quilt256, gain1,112. Xi măng snap hai chu kỳ đo409,655774/409,590632 thành409,6 rồi quilt32, cost ưu tiên vữa. Đá dùng quilt256/min-error trong hạt đá sau Gaussian periodic linear-light, chỉ luminance, sigma2/mix0,468. Đây là bộ lọc toàn ảnh có sẵn, **không dùng prefilterLumaBand**. Ingest cả ba dùng seamFeather1 để đóng seam sau de-light; patchOctaves0, seam trigger siết như X0eS. Không đổi FULL1024/LITE512, codec hoặc mip reference.

Đá FULL L2 **32.0010050762355 dB** có biên chỉ0,001005dB, nguồn ΔE mean1,976549/p955,797929. Encode hai lần trùng byte; nên reviewer giữ đúng source hash, recipe, phiên bản tool/encoder và không làm tròn gate. Sigma2/mix0,470 đạt31,998953 nhưng bị loại; tăng mix0,472/0,473 cũng trượt. Các thử feather16–128, RGB filter, mip index1/4/12 và effort2–4 đều giữ raw JSON/KTX2 trong evidence. Không hạ ngưỡng để nhận các thử này.

Sobel sau processing FULL1024 (report bổ sung) của gạch/xi măng/đá là0,974449/0,874791/0,982071, đều≥0,85. NRAO L0/L2 cả hai variant của ba hàng đều đạt. Chỉ ΔE trong band là report-only; audit dùng đúng source/donor indices, không tìm pixel tùy ý theo màu.

## Rãnh: hai hệ tọa độ không trùng số review

Nguồn strip x=1333,width120; dịch nguyên−1037 đưa tâm về**355,5 ở ảnh gốc**, tức**1379,5 ở half-offset**. Detector đo mọi y, deviation0,5px≤2, Sobel0,865854; ΔE mean1,695739 nhưng p9512,970274>6 nên loại. Giữ strip cứng, không warp/cross-fade.

Đối chứng dịch−13 cho ORIGINAL1379,5/half-offset355,5 tái hiện chính xác số reviewer: ΔE0,742273/4,860301, Sobel0,873741. Đây là vị trí trái với quyết định literal mới; ảnh/JSON chỉ ở evidence, không ship. Không tự đổi hệ tọa độ để nhận GO. Detector sau de-light của hàng rãnh cũng còn deviation22,5px ở FULL1024 (không dùng nó làm bằng chứng rãnh tốt); hàng đã bị loại.

## Bàn giao và tái tạo

`docs/X0eS2_out/` chứa **12 KTX2**, 4,612,844 byte, đúng cấu trúc `ktx2/assets/...` và `ktx2/assets_lite/...`, `SHA256SUMS`, subset manifest, publication decisions, storage handoff và `owner_seams_after.jpg`. Sheet990×2120 giữ cột ảnh owner-approved | half-offset sau sửa, đủ bốn hàng và số từng gate. Không có ảnh ACP đối chiếu trong attachment, nên không dựng lại hàng thứ năm cũ.

`tools/gfx/x0es2_rebuild.mjs --input /work/attach/X0eSF-in --out /work/evidence/x0es2/build --dest docs/X0eS2_out --phase sources|ingest|probe|publish`; bỏ `--phase` chạy toàn pipeline. `--only xd2-f789/gfx_xd2_civ_washed_stone_beige` cho sources/ingest chỉ chạy lại hàng thay đổi trong output đã có. Publication kiểm hash source/recipe, QC từng map/mip, deterministic, GPU byte hash, replay readback và đủ10case mỗi hàng; thiếu gate là reject. Chạy `sha256sum -c SHA256SUMS` từ thư mục gói.

Hai lần tạo nguồn độc lập:12/12 PNG/check trùng SHA. Bốn hàng ingest đạt,16/16 map encode lặp trùng byte; chỉ12file của ba hàng đạt được đưa vào docs. Raw nguồn/check, QC, gzip RGBA readbacks, index và mọi thử thất bại ở `/work/evidence/x0es2/`. Các montage study trùng lặp đã bỏ để giữ trần evidence; hash và script tái tạo của chúng ở `derived-study-images.json`. Final source/check vẫn đủ12file.

165 hàng/470 file ngoài bốn UID không đổi. Manifest169/486→168/482. `applyMaterialRepairs` nhận danh sách rejected, khôi phục exclusion, xóa material/provenance/alias cũ và không cho hàng vừa accepted vừa rejected. Overlay tái áp dụng idempotent. Chỉ thay catalogue metadata, không thêm geometry/consumer; giới hạn consumer cũ của paver/cement/ramp vẫn thuộc kiểm runtime laptop.

## RGBA, cards và residency

Chromium156/ANGLE Vulkan **SwiftShader**, một browser, service workers blocked.40 map/profile +2 array đều đạt,0pageerror/0request failure. Reviewer gốc `ktx2_probe_review.mjs` đọc lại gzip raw, kiểm SHA và tính lại mọi số. Đây là bằng chứng chức năng transcoder/upload/readback; không nhận là GPU hardware hoặc đo hiệu năng.

Card plan tái sinh bằng `bake_kit_cards.mjs --plan`,108set; semantic ngoài sources giữ nguyên. Gate atlas budget/density nền vẫn false và exit2 như base; không publish/rebake atlas hoặc nới ngân sách.

Residency dùng đầy đủ kit-use index,43919 công trình có kit/44056 record core,5profile,không sample. Các process từng profile đều jobs1, heap giới hạn768MiB; gom chỉ sau kiểm đúng từng [index,id,family], state và tất cả source hash. Không đổi cap/mip/headroom. Lượt2row ban đầu dừng vì stone đạt rồi catalogue đổi; log còn giữ, không nhận index dở.

Đang tái sinh đầy đủ kit-use index từng profile.

## Kiểm thử

Bộ tập trung cuối đạt **26 pass / 0 fail / 0 skip / 0 TODO**: 13 test seam/cut và 13 test publication/catalogue (gồm 5 test mới). Log: `/work/evidence/x0es2/focused-final.log`. Test mới exclusions chạy trên root base fail bằng assertion1!==0 (hàng bị từ chối vẫn còn), bản sửa pass. File publication mới trên base fail vì tool chưa tồn tại. Tests cũ không còn đòi ship cả hàng rejected; vẫn kiểm đủ exclusion, không reference và toàn bộ ngưỡng của hàng accepted.

`node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run --test-timeout 120000`, không whole suite:

```text
TEST_SELECT pass=1416 fail=13 files=211 ms=1093682 skip=32
```

Lượt selector đầu có 13 lỗi: 10 tên lỗi tái hiện trên root base (E10 input census, nametags allocation và DOM của G17b/G9), một pin số lượng catalogue đã sửa và hai pin residency chờ tái sinh. Giữ nguyên log đầu và đối chứng từng tên ở `/work/evidence/x0es2/base-failure-comparison.json`; không sửa lỗi nền ngoài phạm vi.

Laptop nhận12file theo SHA256SUMS, tạo một storage commit trên **pin noibo hiện hành** theo STORAGE RULE; không dùng chain15cb7bc3 hoặc pin hộp8dd7e1ca làm parent. Sau đó repin, chạy check_assets tại SHA thật và T3+T1 dưới gpulock, KTX2 GET>0,0pageerror. Không tạo storage commit/repin/push trong hộp. Thiếu ba spec lịch sử và GPU thật được ghi rõ; không suy diễn thành bằng chứng đã đạt.

STATUS: NO-GO: chờ residency và kiểm thử cuối
