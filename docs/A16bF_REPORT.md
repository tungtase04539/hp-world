# A16bF — sửa hồi quy chân trời HLOD

**Đã sửa hồi quy mask/sương và hoàn tất 40 ảnh trước/sau ngày/đêm TIER 1/3 trong hộp.** Checkpoint `086e7b6` sửa mask và art; ảnh/log được lưu liên tục tại `/work/evidence/`.

## Sửa đổi

`hf` lại dùng `length(vHorizonXZ)` quanh gốc BUILD_RADIUS; shader test kiểm chuỗi đã sinh cho cả terrain và nhà, cùng camera `(1300,60,0)`. Khoảng cách camera chỉ dùng cho tier fog. TIER 1 blend nhà sang `fogColor` của scene trong 1800–2400 m; không discard theo noise ở cut xa. Terrain giữ raster và đèn mái tới chân trời. Dither bàn giao ở 1598–1620/1680 m vẫn giữ.

Proxy cao ≥80 m được worker đánh dấu trước bù cao độ terrain (không nhầm đồi thành tháp), giữ nguyên cả tam giác tường/mái. Các ô ngoài cut chỉ gửi tam giác cao, dùng các slot còn dư trong cap 24, gộp về vòng 2; core/landmark dùng `aHorizonCore` 0/1 không normalized để không biến 1 thành 1/255. Chúng miễn tier fog, vẫn chịu sương scene. Đèn xa dùng mask `lamp` raster sẵn có; không thêm texture hoặc draw call.

Bốn vòng `[0,800,1600,2400,5200]`, tám sector/vòng, một atlas 4×1, một material. TIER 0 chỉ vòng 0; TIER 1 ba vòng; TIER 3 bốn vòng, trần 32 draw nhà. Thay nhóm nguyên tử, signature chống merge lại khi tập ô/sector không đổi; không làm crossfade tùy chọn. Mục night-windows mới không làm, giữ shader đèn hiện hữu.

## Kiểm thử

- `node --test tests/a16b_hlod.test.mjs tests/j10_hlod.test.mjs tests/cityx_handoff.test.mjs`: **23/23 đạt** (`logs/checkpoint-tests.tap`). J10/CITYX không đổi, hash ở `protected-tests.sha256`.
- Nhóm trên cùng `tests/horizon*.test.mjs` với net loader: **35/35 đạt** (`logs/horizon-regression.tap`).
- Full suite đúng lệnh yêu cầu: **1352 ca, 1329 đạt, 11 lỗi, 12 skip**, 0 cancel (`logs/full-after.tap`). Đã chạy riêng 11 tệp trên worktree snapshot gốc `33f2b04`; tất cả trượt cùng tên/nguyên nhân (`base-failures.json`, `logs/base-*.log`). Không cài npm/pip.

| Tệp lỗi | Nguyên nhân ở cả hai snapshot |
|---|---|
| a16a_facade, a2_npc4_textures, a4_cde_art, ui3_brand | Thiếu `sharp` |
| ld_queue_frontage, ld_queue_server | Thiếu `ws` |
| preship_fixset | Thiếu `@electric-sql/pglite` |
| a7_audio | Thiếu Git object `e5a50f2` |
| act_compact | Thiếu Git object `74050a34` |
| ld_invite | Thiếu cây gốc `4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481` |
| tour_overlay_policy | Test ghim Chrome Windows, không đọc Chromium Linux đã cài |

## Bằng chứng và bảng call

Harness ngoài repo: `scripts/capture.mjs`; timeout 180 s cho navigation/waitForFunction/screenshot, retry một lần khi timeout, viewport 640×360, chỉ một Chrome mỗi lúc. Thiếu bất kỳ ảnh yêu cầu nào hoặc có lỗi JS/console/request đều trả nonzero; ghi JSON theo từng bước. Dùng `/opt/box/game-shot.mjs` trước: smoke đã vào game, có ảnh, 0 lỗi.

Cameras giữ công thức của `/work/attach/A16-in/ref/world_shots.mjs`: horizon_SW/sea_NE cao 95 m, fov 70; hai phía Cầu Đất theo node giao thông gần `(326,606)`, cao 1,7 m, fov 62. Camera bổ sung `(1300,gh+60,0)` nhìn `(3500,gh,0)`, fov 60. Ghi tọa độ thực vào mỗi ảnh. Ép tick HLOD sau aim để chờ đúng residency (dt mô phỏng bị chặn .05 trên CPU); không sửa mã game để chụp.

Ảnh noibo được cung cấp sao nguyên hash vào `quality/supplied-noibo/`; ghép bên trái với after bên phải ở `quality/pairs/`, có trang `quality/index.html` và mapping `pairs.json`. Ảnh ref 1280×720 được giảm diện tích còn 640×360, không so pixel giữa GPU/CPU. Không có source noibo để rerender; ảnh snapshot A16b lỗi được ghi nhãn riêng `before-a16b`, tuyệt đối không gọi là noibo.

Draw-call lấy ở pass `renderer.render(__hp.scene,renderCamera)` trước postprocess TIER 3 reset info: trong cùng frame ẩn/hiện **horizon_hlod**, lấy ba cặp và trung vị delta. Terrain/cầu/cảng không thuộc phép trừ. Ghi `__hp.tier` và `__hp.gpu`. Đây là kiểm ngân sách cấu trúc, không đo hiệu năng CPU/GPU.

## Danh sách ảnh và nguồn

Mỗi tên dưới đây có đủ bốn biến thể `t1_day`, `t1_night`, `t3_day`, `t3_night` trong `quality/after/`, tổng 20 PNG:

| Tên ảnh (`<tier>_<day/night>__<góc>.png`) | Camera |
|---|---|
| edge_east | (1300,gh+60,0) → (3500,gh,0), fov 60 |
| horizon_SW | (0,gh+95,0), yaw atan2(-.9,-.4), nhìn thấp 35 m/500 m, fov 70 |
| horizon_sea_NE | (0,gh+95,0), yaw atan2(.93,.36), nhìn thấp 35 m/500 m, fov 70 |
| street_caudat_fwd | Node gần(326,606), cao 1,7 m, nhìn xuôi cạnh giao thông 60 m, fov 62 |
| street_caudat_back | Cùng node, đảo hướng cạnh, cao 1,7 m, fov 62 |

`quality/after/t1.json` và `t3.json` ghi camera thực, giờ, fog, source hash, toàn bộ ba cặp call và lỗi. `quality/before-a16b/` là snapshot lỗi 33f2b04 chạy cùng harness; **không phải noibo**. `quality/supplied-noibo/` là ảnh người duyệt gửi; có 16 ảnh bốn góc gốc × hai tier × ngày/đêm và một ảnh edge TIER 1/ngày, cộng ảnh art SW review. Không có ref noibo cho edge TIER 1/đêm hoặc edge TIER 3. `quality/pairs.json` và `quality/index.html` phân biệt hai loại đối chứng; `scripts/readme.md` có lệnh tái chạy.

## Bảng HLOD sau sửa (đã chụp đủ 20 ảnh)

| TIER | Giờ | Góc | Nhóm cư trú | Calls hiện | Calls ẩn | Δ HLOD (trung vị 3) |
|---|---|---|---:|---:|---:|---:|
| 1 | 10 | edge_east | 11 | 61 | 54 | 7 |
| 1 | 10 | horizon_SW | 9 | 419 | 414 | 5 |
| 1 | 10 | horizon_sea_NE | 9 | 329 | 325 | 4 |
| 1 | 10 | street_caudat_fwd | 12 | 150 | 143 | 7 |
| 1 | 10 | street_caudat_back | 12 | 611 | 608 | 3 |
| 1 | 21 | edge_east | 11 | 68 | 61 | 7 |
| 1 | 21 | horizon_SW | 9 | 421 | 416 | 5 |
| 1 | 21 | horizon_sea_NE | 9 | 332 | 328 | 4 |
| 1 | 21 | street_caudat_fwd | 12 | 156 | 149 | 7 |
| 1 | 21 | street_caudat_back | 12 | 616 | 613 | 3 |
| 3 | 10 | edge_east | 19 | 72 | 62 | 10 |
| 3 | 10 | horizon_SW | 16 | 359 | 351 | 8 |
| 3 | 10 | horizon_sea_NE | 16 | 304 | 296 | 8 |
| 3 | 10 | street_caudat_fwd | 20 | 177 | 167 | 10 |
| 3 | 10 | street_caudat_back | 20 | 500 | 494 | 6 |
| 3 | 21 | edge_east | 19 | 76 | 66 | 10 |
| 3 | 21 | horizon_SW | 16 | 366 | 358 | 8 |
| 3 | 21 | horizon_sea_NE | 16 | 306 | 298 | 8 |
| 3 | 21 | street_caudat_fwd | 20 | 183 | 173 | 10 |
| 3 | 21 | street_caudat_back | 20 | 502 | 496 | 6 |

GPU ghi nhận ở cả hai tier: `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`. Lượt sau sửa 20/20 ảnh, 0 pageerror/console error/HTTP error/request failure; TIER 3 ánh xạ 91 URL full thiếu sang lite. Chỉ nhóm nhà được ẩn/hiện; terrain và cầu/cảng vẫn vẽ.

## Tổng kết bằng chứng trong hộp

- `final-audit.json`/`logs/final-audit.log`: 40/40 ảnh chính đủ file, đúng giờ/tier, shader/source hash khớp mã đã kiểm thử, HLOD settled và 0 lỗi. 39 ảnh ghép: 20 cặp snapshot CPU trước/sau + 17 cặp ref noibo được gửi + 2 cặp art review SW. `quality/index.html` là trang xem nhanh. PNG không chỉnh màu/ẩn geometry; `pairs.json` ghi nguồn.
- Lượt `?cityx=1` tại edge_east TIER 1/ngày có bốn ô `3,-1`, `3,0`, `2,-2`, `2,1` cư trú, HLOD +7 calls; 0 pageerror/console error/HTTP error/request failure. Lưu `quality/after/t1_cityx.json` và `t1_day__edge_east_cityx.png`; shader CITYX/J10 giữ nguyên. Lượt đầu còn đang kết thúc handoff nên giữ ở `quality/cityx-initial/`; lượt chốt chờ `handoff.transitioning===0` rồi chụp. Tại mẫu cuối, loader đang tải thêm ô `3,-2` sau khi đã publish bốn ô; không coi pending streaming là lỗi và không khẳng định toàn CITYX đã tải xong. Audit chỉ yêu cầu ready, có ô thực, handoff ổn định và không lỗi.
- Harness timeout 180 s, retry đúng một lần khi timeout; đủ mọi ảnh mới trả 0. Audit thử khi còn thiếu ảnh đã trả 1 và liệt kê đúng từng ảnh thiếu (`logs/audit-incomplete.log`, `audit-progress.log`). Các capture chính hoàn tất không cần retry. Bằng chứng khoảng 43 MiB trước nén, dưới trần 300 MB.
- Lượt TIER 1 đầu có race camera/residency; đã giữ ở `after-initial-t1/`, loại khỏi bảng cuối và chụp lại đủ 10 ảnh. Runtime chỉ update mỗi 0,5 s mô phỏng; script chốt tick HLOD trực tiếp sau aim, chờ pending 0, không sửa game. Một lượt TIER1 mở nhầm lúc ảnh cuối TIER 3 chưa xong đã bị dừng ngay, ghi ở progress; sau đó có khóa một capture/Chrome. Không OOM/context loss; không dùng thời gian/frame để kết luận performance.

## Đối chiếu hình ảnh và thay đổi call

- Camera edge ngày/đêm ở cả TIER 1 và 3: snapshot trước tái hiện dải xám/tối trống và các chấm rời; sau sửa có lại raster đô thị cùng các khối nhà đến chân trời. Bốn cặp `snapshot_t{1,3}_{day,night}__edge_east.png` kiểm trực tiếp lỗi origin/camera; call không đổi (T1:+7,T3:+10) vì đây là lỗi discard fragment.
- Hướng SW TIER 1: bản trước mất tháp, bản sau có tháp và nền/đèn xa; +1 call trong hướng này (4→5), số nhóm cư trú 8→9 do proxy tháp thêm vào sector vòng 2. Các góc NE/CầuĐất vẫn cùng delta HLOD. Terrain không còn cắt tại 2400 m; không thấy dải xám/tối trống hoặc noise rời như review. Raster nguồn ở xa vẫn thô và đường chân trời địa hình vẫn phẳng ở độ phân giải 640×360.
- Các ảnh phố có mảng che nửa dưới ở cả snapshot trước/sau trên CPU. Phần phía trên giữ hình khối phố tương ứng; không chứng nhận phần bị che. Ảnh noibo GPU không có mảng này. Không thay shader nước/renderer hoặc ẩn vật thể để né vấn đề.
- TIER 3: các mẫu nhóm/call trước và sau khớp (19 / +10 ở edge,16 / +8 ở SW/NE,20 / +10 và +6 ở phố); chỉ có asset lite trong phép kiểm này. Đây không phải bằng chứng ngân sách/hình ảnh của toàn bộ asset full hoặc mọi camera.

`hlod-calls.csv`, `quality/{after,before-a16b}/t{1,3}.json` giữ 40 hàng và ba cặp thô/hàng. `source-budget.json` bổ sung kiểm kê buffer nguồn lite: TIER 0 tại tâm không có ô ring 0 chứa nhà ngoài BUILD_RADIUS, ở edge có 2 nhóm; mọi ô resident T0 thuộc ring 0. Không tăng dữ liệu/BUILD_RADIUS để làm đầy TIER 0.

## Giới hạn / tự phê bình

- Hộp chỉ có `33f2b04`; `rv/A16b`, `4c00246b`, `noibo`, `211a4018` đều không tồn tại (`history.json`). Các lỗi xác nhận trên **snapshot A16b đầu**, không thể khẳng định đã chạy trên noibo. Lệnh diff với rv/A16b cũng không chạy được; diff thay thế với snapshot cung cấp ở `logs/diff-supplied-snapshot.log`.
- Không có `phaseD/jobs/A16b.md` ở repo/attach. Phạm vi giới hạn ở tệp horizon hiện hữu, test A16b, KNOWLEDGE và hai báo cáo. Không sửa J10/CITYX, mapdata hay asset.
- TIER 3 dùng tài nguyên lite cho URL full thiếu (harness ánh xạ và ghi URL); không chứng nhận chất lượng asset full hoặc hiệu năng GPU thật. Ảnh gửi kèm của reviewer là GPU thật; ảnh mới trong lượt này là CPU. Không suy ra FPS hay chất lượng full trên AMD 890M.
- Landmark dựa vào chiều cao ≥80 m của nguồn có sẵn; không phải phân loại ngữ nghĩa đầy đủ. Cap nguồn vẫn 24; di chuyển có thể đổi các ô landmark được giữ. Không thêm culling/fog toàn scene để che cắt dữ liệu.
- Các góc phố trên CPU có mảng nền/nước che nửa dưới ảnh (đã được ghi ở KNOWLEDGE A16a); giữ ảnh nguyên trạng, không ẩn vật thể để làm ảnh đẹp. Đã xác nhận cùng mảng che ở ảnh Cầu Đất snapshot đầu TIER 1 và TIER 3; không phải hồi quy A16bF. Ảnh noibo GPU thật không có mảng này, nên không dùng ảnh phố CPU để chứng nhận chất lượng toàn khung.
- `geometryBytes` trong stats cũ chỉ tính 18 byte/đỉnh position/normal/color, chưa cộng UV 8 byte và cờ core 1 byte; không dùng con số đó để suy VRAM. `source-budget.json` ghi số đỉnh/nhóm thực từ bộ tile lite, không phải đo GPU memory.
- Đổi nhóm vẫn nguyên tử, có thể thấy đổi hình tại biên sector khi camera di chuyển; bỏ crossfade để giữ trần call. Shader windows tùy chọn chưa làm.

STATUS: NO-GO: thiếu source noibo 211a4018/spec gốc để hoàn tất đối chứng yêu cầu; chưa có ảnh GPU thật sau sửa và bộ asset full, ảnh phố CPU bị che như snapshot nền.
