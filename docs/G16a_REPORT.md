# G16a — dữ liệu và luật thuần Sổ Hải Phòng

G16a cung cấp sprite D2/D5, 173 SVG D6 nguyên byte, bảy bảng dữ liệu và sáu mô-đun luật thuần. Catalog có 362 ID, 27 khóa địa danh (24 hoạt động, 3 chờ mở), 60 khóa ảnh và quota 281. Không nối boot, HTTP, lưu trữ, thế giới hay UI. Đây là kết quả riêng G16a; aggregate G16 chỉ hoàn tất sau khi cả a/b/c/d được nhập.

## Nguồn và phạm vi

- Dispatch/base: `0f095d2218e6de2cf4a67377361905dc2dcc9da3` (noibo trong hộp). Mốc kiểm đọc của JOB/BASELINE: `5c52f6cc29cff6f8cf96bfaa4c4f88c8c0e6accc`; primer nêu `65db57b33b75530bcdcc99b025c5d8d422e62c26`; không coi hai mốc tham chiếu là dispatch.
- Art D6 khai báo nguồn noibo `e7838a4d`, ngày `2026-11-05`. D2/D5/D6 là vector tự làm do Design cung cấp; không vẽ lại, tải về hay dùng ảnh ngoài.
- Đã đọc primer đầu tiên, README, CONTRACT revision 3, APPROACH (kể cả final cross-check), D2 SPEC, D5 additions/kites, D6 §§3–12, các mục GDD/owner liên quan, CLAUDE và KNOWLEDGE §§1/3/8/8e/G0.
- `(cd /work/attach/G16a-in && sha256sum -c SHA256SUMS)` đạt toàn bộ; log `input_hashes.log`. SHA256 của chính SHA256SUMS: `011e6e50416176c400a56d343277caedd22a0d52bb3913d9d64decfb9eede445`.
- `anchors.log` kiểm lại exports, index 283, discovery 18m, check-in 12m, flower runtime. `art.json.provenance.repoAnchors` giữ SHA256 12 tệp nguồn hiện hành. `tests/v2/fixtures/g16a_sources.json` giữ nguồn JSON/SVG cần tái lập cùng hash của đầu vào, không cần `/work/attach` khi chạy test thông thường.
- Chỉ thêm tệp trong allowlist; KNOWLEDGE chỉ thêm một mục ở cuối. Không thay provider, so_index, package/lock, mã sinh bản đồ hay tệp của b/c/d. Không cài gói, gọi mạng, chạy browser/GPU, push hoặc dùng tác tử con.

## Hợp đồng đã ghim cho c/d và G6c

```js
const catalog = buildSoCatalog({
  index, rows16, overlay, missions, kites,
  art: { ...artJson, layout: layoutJson, frames: framesJson, rewards: rewardsJson }
});
// catalog = {rows, byId, places, pages}
// pages = {definitions: [...SO_PAGES], layout, frames, rewards}
const world = { target: resolveSoPlace(catalog, mission.id), hour, precipitation,
  rules: catalog.pages.layout.rules };
const verdict = scoreMissionShot(mission, shot, world);
const rewards = soRewards(progress, {entries: state.entries, evidence: state.evidence}, catalog);
validateSoRequest(action, body, catalog);
validateSoResponse(kind, value, catalog);
```

Hai tham số đầu của validator giữ đúng CONTRACT. Tham số thứ ba bổ sung catalog đã parse để đáp ứng kiểm membership và đọc policy được tiêm, không tạo catalog toàn cục hoặc sao chép hằng số. Thiếu context trả `{ok:false,code:'invalid_so_context'}`. Lựa chọn này được ghim trong `g16a_dtos.json` và test; c/d phải truyền cùng catalog. Wire DTO không thêm trường context. Validator trả `true` hoặc lỗi luật đóng băng; fixture ghim cả mã lỗi, HTTP status và envelope adapter để tránh bọc thành công hai lần.

`State` đầy đủ: entries/progress/rewards/toldStories/evidence; evidence có fishMaxG và missions. `Photo` luôn có id/capturedAtMs/hour/weather/landmarkId/missionId/frameId; ID chưa có dùng null. `Verdict` có pass/checks/reasons, tối đa hai lý do theo thứ tự cố định. Fixture có trạng thái rỗng, trạng thái xác nhận với cá/mission/công trình/food/story, ảnh đã qua đề và verdict thất bại. Trọng lượng/mission trong fixture chỉ là bằng chứng kiểm thử tường minh, không được suy ra từ alias cũ.

G6c nhập duy nhất `shotGeometry` từ `missions.js`: inverse quaternion chuẩn hóa, forward -Z, world-up +Y; độ và mét. Geometry không hợp lệ, chủ thể sau camera, horizon suy biến hoặc kết quả không hữu hạn trả `{ok:false,code:'invalid_shot_geometry'}`. Có sáu golden fixture số độc lập trong `g16a_geometry.json`. Scorer đọc policy từ world.rules, không lấy đồng hồ/thời tiết máy và không tự tính lời hẹn chờ theo thời gian thật.

Authored prose vẫn ở sáu sách `content/v2/so/*.json`. Catalog giữ `interimFile/interimId` và thêm `contentRef:{file,entryId}`; consumer đọc sách đó. Generator chỉ đọc metadata kind/legacy/zone cần thiết. Không viết lại sáu sách hoặc sao chép body vào bảng mới. Titles của b là lookup riêng.

Hoa phải được caller đo/kiểm tra rồi ghép vào bản sao `rows16.places` trước build. `src` là object có center/y/subjectRadiusM/visitRadiusM. Center hoa cần tiền tố `measured:`, radius6m; điểm thiếu/chưa đo không resolve được, không nhận visit. Test ghim cả có/không có injection. Không cần hoặc tạo `flowers.json` của d.

## Dữ liệu, art và phần thưởng

- `rows.json`: đúng 13 địa danh mới; `places.json.places` bằng nguyên cấu trúc `rows.json.places`. Waiting doson/hondau/catba giữ zone null và tọa độ nguồn hiện hữu, không tạo K-zone. Catalog/scorer/validator đóng đường xác nhận visit/mission mới cho waiting.
- Overlay chỉ đổi progressKey/countsTowardProgress: sáu tour hội tụ vào passport; breakfast và 38 title cũ không tính %. Giữ các ID/dấu/title cũ; 10 hoa cùng 30 rare chia cap30. 10 nhóm checkin/spot/mission chia venue key, thêm 50 mission key.
- 14 model diều và 10 feat đều hiện; sáu dkx không tính quota18, nhưng nhận được proof model. `kite-sao` (sáo) khác `kite-sao-cang` (sao cảng). Sáu glyph cá dự phòng còn trong sprite; không thêm loài cá biển.
- D2 159 symbol + D5 24 =183 symbol; manifest185 ID gồm hai alias. Mỗi file runtime là `assets/v2/d2-icons.svg#<symbol>`. Giữ nguyên subtree D2 và nội dung/thuộc tính trình bày gốc D5 khi chuyển svg→symbol; thông tin đường dẫn nguồn nằm ở sourceFile/sourceSrcFile và fixture.
- D6 173 SVG byte-for-byte, tất cả viewBox đúng; 174 SVG đầu ra (tính sprite) parse XML và không có text/tspan/image/script/href. Mỗi row catalog resolve đúng một art; 296 mapping D6 gốc cộng 66 mapping suy dẫn khi load. Giữ đủ nguồn/dims/src/crop/style/layout/D3 defaults, 12 khung 9-slice, 40 descriptor print có art/frameId/scaleBarM/dims. CSS border-image trỏ tới đường dẫn D6 đã nạp. ID nội bộ polaroid hiển thị nhãn chung “Ảnh lấy liền”.
- Generator xuất 182 tệp và `--check` so mọi byte, kể cả hai bản place map. Test dựng lại nguồn trong thư mục tạm từ fixture đã commit rồi gọi generate hai lần, so toàn bộ output; không cần attachments. Không chạy generator vẽ D6.
- Bốn khung miễn phí; tem chỉ từ evidence mission; tranh_cong_trinh từ công trình xác nhận đầu tiên, đồng thời print.ctNN riêng; ca_ky_luc từ catch có weight xác minh riêng. Đủ 12 frame descriptor vẫn được giữ.
- Milestone mặc định: danh_hieu12 địa danh hoạt động, go_cham10 công trình, hoa_phuong10 hoa, cang_dem3 mission đêm, la_bang30 mission; title ở 8/16/24 địa danh. Đếm khóa phân biệt, không đếm alias nhiều lần. Title cũ giữ nguyên ID legacy. Không cấp tiền/đồ, không giá, không ledger.
- G0 chuẩn hóa bỏ thuộc tính phụ của entry: fishMaxG/mission evidence luôn ở bundle riêng. Alias ảnh cũ không tạo tem hoặc mission đêm; cá không có cân xác minh không tạo ca_ky_luc. Snapshot local được ánh xạ thành ids/unmapped, không mutate/đổi seen thành confirmed, không lấy progress.food làm stamp; food Sổ cũ giữ timestamp tim/nem/hoc trong snapshot để adapter dùng đúng.

## Đề xuất kỹ thuật, không phải số chủ dự án mới

Mọi ngưỡng gameplay/validation nằm ở layout.rules; reward thresholds ở rewards.rules. Đã dùng các mặc định APPROACH/CONTRACT: framing .9 half-FOV; size .15–.35/.30–.60/.55–.90; roll1,5°; distance300m; day[6,18), night bù, golden[6,7)/[17,18); mua>.15; building visit25m; flower6m; capture[-90s,+2s], camera8m, session2500ms. Giữ cả nguồn và nhãn proposal trong JSON/report, không coi chúng là quyết định số mới của chủ dự án.

Giới hạn API nguồn CONTRACT: metadata16384B; image60000B/512px; tile8000B/160²; HTTP body107052B; album100; import400. Có test byte cap chính xác và body107053B bị từ chối. JPEG chỉ kiểm cấu trúc marker/SOF/SOS/EOI, kích thước và base64 chuẩn, không chứng thực pixel hoặc yaw vật lý.

Place ưu tiên LANDMARKS theo landmarkId D6, rồi LM, rồi điểm OSM được dẫn nguồn cụ thể. Site không có landmark dùng vertex giữa way được ghi ID: lkt_row174123362, nhathuong_row174415363, tambac_river236736628, tambac_bridge240456236, benbinh174121682, benbinh_ferry/cam_river174632239. Đây là ước tính frontage, không phải khảo sát chính xác. Y aim và subject radius lấy nửa chiều cao D6 trên mốc ground/water0, ghi rõ estimated và dims.src; bán kính chủ thể tách khỏi bán kính visit. Các giá trị vẫn là dữ liệu chỉnh được, cần đối chiếu ảnh/đo chính xác hơn ở bước tích hợp nếu cần. Không sinh tọa độ hoa.

## Kiểm chứng và bằng chứng

Gốc bằng chứng: `/work/evidence/g16a/`. `self_review.md` đối chiếu từng acceptance, lệnh và tệp evidence; `test_name_comparison.json` liệt kê từng tên.

| Lệnh / gate | Kết quả |
|---|---|
| check_contracts --phase requires | 15/15 PASS trước sửa |
| check_contracts --phase all | 32/32 PASS (15 REQUIRES +17 Provides) |
| Test mới trên base nguyên trạng, chỉ overlay tests/fixtures | 25/25 FAIL, 0 pass/skip; cùng tên với bản cuối |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g16a_*.test.mjs tests/v2/d6_art.test.mjs` | 25/25 PASS, không skip |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/*.test.mjs` | Base176/178; final201/203; hai lỗi cũ cùng tên/assertion, không hồi quy |
| `node tools/v2/gen_so16.mjs --input /work/attach/G16a-in/design --check` | CHECK182, 0 differences |
| `node tools/ci_brand_grep.mjs` | Base/final exit0; changed-file checker cũng PASS |
| `node tools/check_assets.mjs` | Base/final exit1 giống byte: thiếu Git object ASSETS_SHA6fc748d06e09e28d3bfd5fd3ca66cc2aaec644ae; không fetch/download |
| attached check_changed --base dispatch (transport preload) | PASS201 path/0 failures; mọi tệp đã stage, đúng allowlist |
| `git diff --check` / `git diff --cached --check` | PASS |
| Flag off | Mọi tệp runtime cũ giữ nguyên; không import G16/boot hook, không side effect khi import luật |
| tools/diag.mjs, tools/waterbfs.mjs, browser | N/A: không đổi world/render/boot; không có tuyên bố hiệu năng hoặc Safari/GPU |

Red: `red_initial.tap`, `red_legacy_rewards.tap`, `red_api.tap` ghi kiểm thử trước phần triển khai tương ứng. Chứng minh cuối `red_all_base.log` có 25 lỗi thật: `ENOENT ... assets/v2/d6/elev/benbinh.svg`, `ENOENT ... assets/v2/d2-icons.svg`, `ERR_MODULE_NOT_FOUND ... js/shared/v2/so16/catalog.js` và các provider khác. `red_base_manifest.json` ghi cách tạm cất toàn bộ output mới, xác minh tất cả tracked file cũ đúng base, rồi phục hồi trong finally; không dùng lỗi thiếu tệp test làm bằng chứng.

Checker nguyên bản gặp `spawnSync git ENOBUFS` khi `git show BASE:KNOWLEDGE.md` vượt bộ đệm1MiB (tệp base >2,2MB); `changed_gate_raw.log` giữ lỗi đó. Chạy lại chính checker không sửa bằng `node --import /work/evidence/g16a/checker_buffer.mjs /work/attach/G16a-in/check_changed.mjs --base <dispatch>` đạt201 path/0 failures. Preload chỉ nâng maxBuffer lên16MiB cho execFileSync; không đổi lệnh Git, brand/allowlist/append check hay mã thoát. Mã preload được mang theo evidence.

Green: `green_focused.log`. Theo tệp: API4, catalog6, geometry4, ingestion/purity2, legacy/rewards5, D6 art4 =25 tên; từng tên và trạng thái nằm ở test_name_comparison.json. Full suite: `base_v2.tap` và `final_v2.log`; hai lỗi cùng tên `migration 220: public, ...` / `migration 220: game, ...`, đều `tests/v2/migration_220.test.mjs:18`, assertion `231 !== 220`. Giữ test cũ nguyên trạng. Brand/asset có log base/final và mã thoát; `assets_baseline_cmp.exit=0`. Các lần đỏ/sửa trung gian được giữ, không dùng chúng làm pass cuối.

File list đầy đủ cùng status trong `changed_names.txt` / `diff_name_status.txt` (201 path: 200 mới +1 KNOWLEDGE append). Nhóm tệp: hai sprite/manifest; 173 SVG dưới assets/v2/d6; bảy JSON so16; sáu module so16; gen_so16.mjs; sáu tệp test (25 tên); bốn fixture JSON; báo cáo này; KNOWLEDGE. `diff_stat.txt`, `changed_gate.log`, `diff_check.log` và `flag_off.json` là bằng chứng phạm vi.

## Bàn giao có chủ sở hữu

- **Design** vẫn nợ đúng 13 hình rare do owner yêu cầu. art.iconGaps, art.rows[].fallbackIcon và catalog annotation giữ fallback trung thực; không tuyên bố đã vẽ xong. Các số mục: r07/r11/r12/r13/r14/r15/r16/r18/r19/r22/r23/r28/r30; xem mapping đầy đủ trong art.json. Không dùng art rare suy đoán lưu trữ cũ.
- **G0** sửa metadata SO_PAGES/index 23/4→24/3 trong phạm vi riêng; G16a giữ provider nguyên trạng. Hai test migration220 đang pin mốc220 trong khi base có231 cũng là lỗi baseline của chủ sở hữu khác.
- **G16b** chưa có ở dispatch: fixture cung cấp60 mission hợp lệ và6 extra kites, không tạo/sửa tệp b hoặc chờ b. Test tự kiểm thêm b khi các tệp thực có mặt. c/d đọc missions_src/kites_extra/titles từ b và composition/DTO đã ghim ở đây.
- **G16c/d** dùng API context, geometry, reward evidence và flower injection như trên. c chịu authority/receipt/album/legacy DB; d đo flower thật, dùng game camera và UI/solo. Không suy mission pass từ alias hay cân cá từ ownership.
- **I1** nối FEATURES/boot/Pages, public HTTP/identity port (net accessor hiện private), G4 find/taste/cook, G6 catch+weight, G17 collector, G7/G8 hanging và retire UI cũ. Rare/flight-feat producers cần owner riêng. G4b/G15c/G16d dùng cùng sprite; G6c dùng cùng shotGeometry. Không thêm serial dependency ngoài scheduler đã nêu.

STATUS: GO
