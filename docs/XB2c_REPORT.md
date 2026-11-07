# XB2cF — kits đã nối game; báo cáo kiểm chứng (2026-11-07)

`?gfx2=kits` đã nối vào game. Citygen chỉ bỏ vertex/index của các nhà được kit chọn; dữ liệu va chạm vẫn đi qua builder cũ. World chuẩn bị trước fabric, tick trước throttle, attach sau freeze. Flag mặc định không đổi. M4 đã đạt64/64góc trên nguồn cuối và bộ test XB2c đạt25/25. Các cổng ON cònPARTIAL/FAIL như bảng bên dưới; đây chưa là nghiệm thu toàn bộ.

## Base và phạm vi

Base hộp là root `6a2701c`, tag local `noibo`; giữ nguyên mọi nội dung XB2c có trong base. Không push. Đã đọc primer `/work/attach/primer/PROJECT_PRIMER.md`, báo cáo cũ, Runtime contract và D3-K §7/8. `jobs/XB2c.md` không có trong repo hoặc attachment, nên không thể xác nhận allowlist gốc từng dòng; phạm vi thực tế dùng giao việc XB2cF và các tệp XB2c hiện hữu. Không tạo lại spec từ suy đoán.

Bằng chứng nằm ở `xb2cf/` trong evidence archive. Báo cáo XB2c gốc được giữ nguyên tại `xb2cf/XB2c_REPORT_before.md`. Các số của lượt trước không được gán cho bản cuối.

## Các thay đổi bắt buộc

| Mục | Kết quả hiện tại | Bằng chứng / giới hạn |
| --- | --- | --- |
| M1 citygen | +6/−0 | `1bb6556`; import runtime, gate một lần, guard emission và reset skip |
| M1 world | +5/−0 | `03473b4`; prepare/tick/attach; các dòng XB13 nguyên byte |
| M2 main | +1/−0 | commit riêng `da680fc`; timeout 20 s, catch import/readiness, OFF/core=false không tác động |
| M2 T3 readiness | Start 1 LOD0, 4 nhà, ready=true, error=null | `final-on-t3.json`; 15 kit layout representatives, source hash có trong log |
| M2 programs | Cầu Đất sau Start: `since(snapshot)=[]` | `final-on-t3.json` view `cau_dat`,261→261; C1–C4 cũng0, C5+1depth, C6–C8/night+2depth |
| M3 Provides | 25/25 pass, 0 skip, 0 TODO | `tests-final.txt`; cùng test trên base: 15 pass / 10 fail |
| M4 OFF | PASS64/64 final-source | T1 zero diff; T3 within noise,0unexcused; cấu trúc/collision/shader bằng base; initialFAIL được giữ |
| M5 drain fault | PASS unit | cache throw và generator throw qua createIdleScheduler thật đều resolve, ghi lỗi, giữ ON |

**Vị trí dòng main:** base đặt toàn bộ async step (`await _gfx.warm(...); return result;`) trên cùng một dòng. Chèn vật lý vào giữa mà không xóa dòng đó mâu thuẫn +1/−0. Dòng bổ sung ngay trước chain bọc `_gfx.warm`: chờ warm gốc rồi import/await kitsReady, sau đó mới trả về async step. Không có `lmProc.gfxReady` trên base; chỉ có `done/releaseIdle`. Đây là khác biệt cấu trúc so với ví dụ giao việc, dù thứ tự await tương đương. Không sửa thêm main. Test VM kiểm thứ tự, OFF, core=false, import lỗi và timeout.

## Runtime và robustness

Khởi động activation khi X0d profile đã có, đồng thời đăng ký factory đồng bộ theo API X0d. `kitsReady` luôn resolve, deadline nội bộ 19 s; wrapper main 20 s. Lỗi sau ON được ghi nhận, không dựng lại fabric đã bỏ. Readiness chỉ chứng minh packet spawn đầu tiên đã publish và warm xong; chưa chứng minh độ phủ toàn bộ các nhà đã chọn.

Warm giữ đại diện Mesh/InstancedMesh/BatchedMesh cho opaque/cut/emit/card/LOD2, kèm fade/depth/shadow. T3 có15 đại diện, T1/T0 bỏ cut. Warm bằng scene nhỏ mang lighting/fog/environment thật rồi compile scene thật. Chờ deferred landmarks/player và giữ đại diện NPC qua API warmupVariants có sẵn để xử lý shader tải muộn. Lượt cuối261→261 tại Cầu Đất; C5/C6 vẫn phát sinh2depth program mặc định, giữ nguyên trong số đo.

Cache persist LRU touch trước khi trả packet, đóng late-success connection sau blocked/timeout. Key gồm source/profile/code, LOD/cell, danh sách record chính xác và trạng thái shutter LOD0; packet4 nhà không được nhầm thành cả cell. Unit bao blocked/quota/open timeout/request timeout/eviction qua reopen. Lượt browser `on-final-t3` vẫn có timeout cache,0hit/9miss, vì vậy chưa nhận reuse90%.

Shop-hours thêm cohort seed8% shutter một phần trước giờ mở; khoảng trước mở30phút là provisional vì D3-K không định thời lượng. Cùng seed dùng cho12:00–13:30; có kiểm midnight wrap. Poll theo phút. Cần kiểm trạng thái emissive LOD1/2 và giờ jitter ở shader upstream; không suy từ shutter unit thành night PASS.

Context restore đánh dấu geometry/index/instance/material textures/fade để upload lại và chỉ ghi elapsed sau render thật. Far eviction hủy geometry/leases/owned materials, bỏ availableLOD và cho enqueue lại khi quay về. Unit25/25 gồm hai lifecycle này; chưa thay cổng browser2s.

## Flag-OFF identity (M4)

Protocol mới dùng clock/settle/camera từ XB10: RNG seed314159, Three dt=0, visual phase cố định; page-only cell-paint seed injection cùng SHA ở cả hai cây. Không sửa atlas runtime. Cùng Chromium/SwiftShader, MSAA0, viewport320×180, lite assets; 24 views_std (panorama/camera/aerial) +8 golden C1–C8. Mỗi view chờ8 render ổn định và hàng đợi atlas/stream rỗng. BaseA rồi BaseB rồi Final, T1 trước T3, chỉ một Chrome.

Comparator exact RGBA: pixel final khác base chỉ được giải thích khi **cùng vị trí pixel** đã thay đổi trong base–base. Không dùng tolerance màu, tỷ lệ pixel hay dilation. T1 đủ32view:0noise/0changed/0unexcused. T3 đủ32view:2949base–base noise,1831base–final changed,1749unexcused (C1=1349,C7=400): **FAIL initial protocol**. Các con số dưới đây giữ nguyên. Lượt `stable_base_a_t3` dùng20world-scene frames thấy C1–C3 đạt nhưng C4 trượt ở90001ms do helper core có trần90s; đã ngắt và giữ bằng chứng. Probe `e847189` giảm bước chuẩn bị core về6frames/3stable, vẫn giữ20scene frames thực ở lớp ngoài và240sdeadline. Matrix `stable2_*` đã hoàn tất cùng protocol ở cả3cây, kết quả bên dưới; bộ đếm cũ chỉ thấy pass hậu kỳ cuối1call/1triangle trênT3.

| View | T1 noise | T1 final | T1 unexcused | T3 noise | T3 final | T3 unexcused |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| pano_001_h270 | 0 | 0 | 0 | 0 | 0 | 0 |
| pano_001_h090 | 0 | 0 | 0 | 0 | 0 | 0 |
| pano_007_h090 | 0 | 0 | 0 | 0 | 0 | 0 |
| pano_014_h180 | 0 | 0 | 0 | 0 | 0 | 0 |
| pano_021_h270 | 0 | 0 | 0 | 0 | 0 | 0 |
| pano_055_h000 | 0 | 0 | 0 | 0 | 0 | 0 |
| pano_062_h090 | 0 | 0 | 0 | 0 | 0 | 0 |
| pano_085_h180 | 0 | 0 | 0 | 0 | 0 | 0 |
| pano_089_h270 | 0 | 0 | 0 | 0 | 0 | 0 |
| pano_092_h000 | 0 | 0 | 0 | 0 | 0 | 0 |
| pano_102_h090 | 0 | 0 | 0 | 0 | 0 | 0 |
| pano_141_h000 | 0 | 0 | 0 | 0 | 0 | 0 |
| pano_150_h090 | 0 | 0 | 0 | 0 | 0 | 0 |
| pano_190_h180 | 0 | 0 | 0 | 0 | 0 | 0 |
| pano_457_h270 | 0 | 0 | 0 | 0 | 0 | 0 |
| pano_071_h180 | 0 | 0 | 0 | 0 | 0 | 0 |
| cam_spawn | 0 | 0 | 0 | 0 | 0 | 0 |
| cam_high_center | 0 | 0 | 0 | 0 | 0 | 0 |
| cam_high_lake | 0 | 0 | 0 | 0 | 0 | 0 |
| cam_street_low | 0 | 0 | 0 | 0 | 0 | 0 |
| game_1 | 0 | 0 | 0 | 0 | 0 | 0 |
| game_3 | 0 | 0 | 0 | 0 | 0 | 0 |
| game_6 | 0 | 0 | 0 | 0 | 0 | 0 |
| game_8 | 0 | 0 | 0 | 0 | 0 | 0 |
| golden_C1 | 0 | 0 | 0 | 0 | 1349 | 1349 |
| golden_C2 | 0 | 0 | 0 | 12 | 0 | 0 |
| golden_C3 | 0 | 0 | 0 | 1624 | 0 | 0 |
| golden_C4 | 0 | 0 | 0 | 19 | 19 | 0 |
| golden_C5 | 0 | 0 | 0 | 63 | 63 | 0 |
| golden_C6 | 0 | 0 | 0 | 1231 | 0 | 0 |
| golden_C7 | 0 | 0 | 0 | 0 | 400 | 400 |
| golden_C8 | 0 | 0 | 0 | 0 | 0 | 0 |

Hai lượt OFF cũ640×360 (`base_a_t1`, `base_b_t1`) đủ32views,0pageerror nhưng còn nhiễu dt/asynchronous paint; không dùng chúng để làm xanh matrix mới. Freeze hash cả hai `c7689e35`/916objects; fragment shader fabric SHA `6b17ff5e0ddd4349e1251bfa8faa61e1d7984a97220f327e30632e2d3d9aac6c`; hook SHA `86e2be52ac4ad0f3dfdbfe4febf6547fbd9add5f9a5dd5e3c9b5fc096ed597ae`. Comparator cũ giữ ở `old-identity-comparison.json`. Lượt parity640 ngắt sau2views để chạy toàn bộ matrix320 đồng nhất, được giữ riêng.

### Golden T3 trên nguồn cuối — PASS theo noise floor

`stable2_base_a_t3`, `stable2_base_b_t3`, `stable2_final_t3`: đủ8view mỗi lượt,24/24settled,0pageerror. Base–base chạy trước final. Cùng seed314159/MSAA0/320×180; chuẩn bị core6frames/3stable rồi20frame scene thật liên tiếp,deadline240s. Comparator không nới tolerance hay vùng mask. Noise3384pixel; final thay1691pixel,0unexcused. Nguồn final khớp SHA production hiện tại. Các lần initial/corecap fail phía trên vẫn được giữ.

| View | Base–base noise | Base–final changed | Unexcused |
| --- | ---: | ---: | ---: |
| golden_C1 | 1 | 1 | 0 |
| golden_C2 | 0 | 0 | 0 |
| golden_C3 | 1693 | 0 | 0 |
| golden_C4 | 1 | 1 | 0 |
| golden_C5 | 0 | 0 | 0 |
| golden_C6 | 1275 | 1275 | 0 |
| golden_C7 | 414 | 414 | 0 |
| golden_C8 | 0 | 0 | 0 |

Freeze T3 cả3: `3d81bc87`/826objects. RB/grid/collision samples/front-edge hashes bằng nhau. Fabric fragment SHA cả3: `1c2830113336b04cf3d61e4f0294d0f47ec51ab14dbe3761feab6d1112924bee`; hook SHA `86e2be52ac4ad0f3dfdbfe4febf6547fbd9add5f9a5dd5e3c9b5fc096ed597ae`. `stable2-comparison.json` và `final-source-identity.json` giữ đối chiếu. `final_source_off_t1` đã hoàn tất616,125s/32view,0noise/0changed/0unexcused,32/32settled,0pageerror; sourceHashes khớp nguồn cuối. Freeze `c7689e35`/916objects, RB/grid/collision/front-edge bằng base, fabric fragment SHA `6b17ff5e0ddd4349e1251bfa8faa61e1d7984a97220f327e30632e2d3d9aac6c`. T3standard24view trên SHA cuối đã khép provenance ở bảng64view bên dưới.

### M4 final-source — PASS, đủ64view

`final-source-identity.json`: complete=true/pass=true. T1 dùng noise floor `parity320_base_a_t1`/`base_b_t1`, final `final_source_off_t1` (616,125s). T3standard dùng hai `parity320_base_*_t3`, final `final_source_off_std_t3` (756,566s). T3golden dùng cả3lượt `stable2_*` như trên. Mỗi nhóm giữ cùng protocol ở baseA/baseB/final; base–base được chụp trước final. Mọi sourceHashes final khớp production hiện tại,64/64view settled,0pageerror. Tổng0unexcused; các hash cấu trúc/RB/shader của cả3nhóm đều bằng nhau.

| View | T1 noise | T1 changed | T1 unexcused | T3 noise | T3 changed | T3 unexcused |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| pano_001_h270 | 0 | 0 | 0 | 0 | 0 | 0 |
| pano_001_h090 | 0 | 0 | 0 | 0 | 0 | 0 |
| pano_007_h090 | 0 | 0 | 0 | 0 | 0 | 0 |
| pano_014_h180 | 0 | 0 | 0 | 0 | 0 | 0 |
| pano_021_h270 | 0 | 0 | 0 | 0 | 0 | 0 |
| pano_055_h000 | 0 | 0 | 0 | 0 | 0 | 0 |
| pano_062_h090 | 0 | 0 | 0 | 0 | 0 | 0 |
| pano_085_h180 | 0 | 0 | 0 | 0 | 0 | 0 |
| pano_089_h270 | 0 | 0 | 0 | 0 | 0 | 0 |
| pano_092_h000 | 0 | 0 | 0 | 0 | 0 | 0 |
| pano_102_h090 | 0 | 0 | 0 | 0 | 0 | 0 |
| pano_141_h000 | 0 | 0 | 0 | 0 | 0 | 0 |
| pano_150_h090 | 0 | 0 | 0 | 0 | 0 | 0 |
| pano_190_h180 | 0 | 0 | 0 | 0 | 0 | 0 |
| pano_457_h270 | 0 | 0 | 0 | 0 | 0 | 0 |
| pano_071_h180 | 0 | 0 | 0 | 0 | 0 | 0 |
| cam_spawn | 0 | 0 | 0 | 0 | 0 | 0 |
| cam_high_center | 0 | 0 | 0 | 0 | 0 | 0 |
| cam_high_lake | 0 | 0 | 0 | 0 | 0 | 0 |
| cam_street_low | 0 | 0 | 0 | 0 | 0 | 0 |
| game_1 | 0 | 0 | 0 | 0 | 0 | 0 |
| game_3 | 0 | 0 | 0 | 0 | 0 | 0 |
| game_6 | 0 | 0 | 0 | 0 | 0 | 0 |
| game_8 | 0 | 0 | 0 | 0 | 0 | 0 |
| golden_C1 | 0 | 0 | 0 | 1 | 1 | 0 |
| golden_C2 | 0 | 0 | 0 | 0 | 0 | 0 |
| golden_C3 | 0 | 0 | 0 | 1693 | 0 | 0 |
| golden_C4 | 0 | 0 | 0 | 1 | 1 | 0 |
| golden_C5 | 0 | 0 | 0 | 0 | 0 | 0 |
| golden_C6 | 0 | 0 | 0 | 1275 | 1275 | 0 |
| golden_C7 | 0 | 0 | 0 | 414 | 414 | 0 |
| golden_C8 | 0 | 0 | 0 | 0 | 0 | 0 |

## Flag-ON và các cổng should

Lượt `on-final-t3.json` tại0,30:0pageerror; Start1LOD0/4nhà; cuối1LOD0/6LOD2, chưa đủ residency. Frame mask ở camera đầu0px và steady0px (camera nhìn về nhà hát), tỷ lệ không xác định; không gọi đó là coverage100%. Góc kế tiếp kit1maincall/5003tris; shadow5calls/13914tris. kitCost main khớp; shadow chưa có mô hình đối chứng độc lập. Slice p95 native **60,6ms >8ms**, fail; số này đo createIdleScheduler thật trên CPU hộp, không là hiệu năng GPU/điện thoại.

| Gate | Trạng thái | Giới hạn cụ thể |
| --- | --- | --- |
| S1 T3/T2M/T1/T0 golden | PARTIAL | Đủ8golden/profile,34view gồm spawn/night; main kitCost34/34khớp, resident set chưa đầy; mask spawn0/0 |
| S1 route60s | PARTIAL | T2M/T1/T0 đủ3route>60wall-s, T3 dài mất renderer ở aerial; T3ngắn đang kiểm; chương trình mới T3/T2M+2,T1+0,T0+1 |
| S2 night C2 19:30 | PARTIAL | 74/93bay=79,57% theo shader attributes; ảnh ON/OFF cùng camera đã kiểm; chưa chứng minh occlusion |
| S3 swap | PARTIAL/FAIL | Capture thật:717,6ms≤500+390,8ms/frame; mask52,18%; ΔE4,6511>3 |
| S4 cache | PARTIAL/FAIL | Fixed-origin second boot0hit/8miss=0%<90%; build-drop không kết luận; IDB-throws clean bootPASS; unit6/6 |
| S5 context | PARTIAL/FAIL | Unit lifecycle đạt; render rebuild9326,3ms>2000ms,25cells |
| S6 offsets | Đã đo | 651sign ghép,649 abs offset>0,15m,396không ghép; danh sách gzip đầy đủ |

S6 ở `on-final-t3.json.sign-offsets.json.gz`: dùng legacy signAnchor thực và plane từ shopfrontSlots cùng building; chọn slot gần nhất theo trục mặt tiền. Nhiều offset0,27m là khoảng nhô của biển cũ, vẫn liệt kê theo ngưỡng yêu cầu, không tự miễn. Không sửa sign/facade atlas. Abs offset median0,270m, p95=6,680m, max=23,192m;396unmatched đều do kit không có shopfront slot. Các bay của một layout chung mặt phẳng `lay.shopfront.edge`; số lớn không được tự miễn vì kit và legacy có thể chọn khác mặt tiền. `sign-offset-summary.json` liệt kê10trường hợp lớn nhất; file gzip giữ649trường hợp vượt ngưỡng.


Lượt `on-gates-t3.json` (runtime trước horizon warm) đã chụp9view,0pageerror; first actual frame455nhàLOD0+1384LOD2 (3cell), nhưng mask Cầu Đất ở0,30 nhìn nhà hát vẫn0px. C2-night:74/93bay shader-lit=79,57%,0PointLight. Tất cả9view main kitCost khớp. Full residency chưa đạt, nên các tỷ lệ share dưới đây chưa là worst hoàn chỉnh.

| View | Kit main calls/tris | Kit shadow calls/tris | Calls share % | Tris share % | Slice p95 ms | Mask % |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| golden_C1 | 8/31081 | 7/44026 | 6.59 | 3.58 | 11.50 | 2.74 |
| golden_C2 | 10/183827 | 6/114777 | 7.03 | 14.22 | 66.10 | 43.53 |
| golden_C3 | 16/223622 | 0/0 | 7.03 | 10.65 | 66.10 | 0.16 |
| golden_C4 | 26/373159 | 0/0 | 11.43 | 17.77 | 64.30 | 0.19 |
| golden_C5 | 5/30555 | 0/0 | 2.20 | 1.46 | 66.10 | 0.25 |
| golden_C6 | 1/3074 | 0/0 | 0.44 | 0.15 | 64.10 | 0.01 |
| golden_C7 | 9/70695 | 0/0 | 3.96 | 3.37 | 64.10 | 0.47 |
| golden_C8 | 17/79442 | 9/96925 | 11.43 | 8.40 | 9.40 | 4.73 |
| C2_night | 18/221143 | 10/168884 | 12.31 | 18.57 | 9.10 | 48.23 |

Swap real resident building3830:0→0,5872→1 trong717,6ms, frame lớn nhất390,8ms, trong500ms+1frame; min mask52,18%≥50%, meanΔE2000=4,6511>3 (**FAIL colour**). Raw `on-gates-t3.json.swap.json.gz`. Tất cả thuộc cùng building, camera cố định; chưa phải art sign-off full assets. Sau swap, page evaluate snapshot không trả về; ngắt ở1070s, giữ fatal và ảnh. Chưa tới context-loss, không ghi giả elapsed.

Drive của lượt này60,98/61,01/60,09wall-s nhưng simulation0s do golden clock còn budget0; walk0m/moto0,071m/aerial707,52m. **Không đạt route**; runner đã sửa begin(ms,Infinity) để lần kế tiếp tiến thời gian thật. Mỗi route quan sát+5program sau Start: horizon buildings,2Basic và2Depth, không phải kit key. Các lượt sau giữ owner audit và unfiltered deltas; kết quả Cầu Đất0program mới đã ghi ởM2.

Lượt `m2-recheck.json` với horizon warm đã hoàn tất ở388,57s,0pageerror. Start1LOD0/4nhà,ready=true/error=null,256programs; view Cầu Đất sau Start vẫn256. Ba route giữ phím/di chuyển thật60,99/60,81/60,32wall-s: walk2,600m/0,867simulation-s; motorbike2,292m/1,200simulation-s; aerial678,036m/1,300simulation-s. CPU chỉ render được ít bước, không quy thành60giây mô phỏng. Unfiltered `since` cuối tuyến vẫn+2 Basic programs do instanceColor cấp muộn; đã thêm warm clone layout; lượt cuối không còn2Basic này, còn2depth ởT3/T2M như bảng. Context restore thật:25cell reupload,fade texture phục hồi,rendered=true nhưng9326,3ms>2000ms (**FAIL**). Cuối cache0hit/30miss/timeout; worker fallback do timeout; slice p95=129,9ms>8ms (**FAIL**), giữ ON/error=null. Không dùng lần render sau context để che inventory shader trước context.

## T3 trên runtime cuối (1e4d194)

`final-on-t3.json` ghi10view,0pageerror; Cầu Đất/C1–C4 không có program mới, C5 thêm1 và từ C6 thêm tổng2default-depth program. Warm snapshot261. Đây là số unfiltered, không trừ program ngoài kits. Main kitCost khớp10/10, share quan sát dưới trần nhưng resident set chưa đầy đủ. Frame đầu455LOD0,0LOD2; mask spawn0px/steady0px nên coverage ratio không xác định.

| View | Main calls/tris | Shadow calls/tris | Dùng trần calls % | Dùng trần tris % | Mask % | Slice p95 ms | New programs |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| cau_dat | 1/5003 | 5/13914 | 2.64 | 0.90 | 0.000 | 8.30 | 0 |
| golden_C1 | 8/31081 | 7/44026 | 6.59 | 3.58 | 2.736 | 11.40 | 0 |
| golden_C2 | 10/183827 | 6/114777 | 7.03 | 14.22 | 43.533 | 56.80 | 0 |
| golden_C3 | 17/230715 | 0/0 | 7.47 | 10.99 | 0.160 | 56.80 | 0 |
| golden_C4 | 26/373159 | 0/0 | 11.43 | 17.77 | 0.194 | 56.80 | 0 |
| golden_C5 | 5/30555 | 0/0 | 2.20 | 1.46 | 0.250 | 60.10 | 1 |
| golden_C6 | 1/3074 | 0/0 | 0.44 | 0.15 | 0.009 | 59.00 | 2 |
| golden_C7 | 9/70695 | 0/0 | 3.96 | 3.37 | 0.469 | 58.40 | 2 |
| golden_C8 | 17/79479 | 9/96948 | 11.43 | 8.40 | 4.729 | 62.40 | 2 |
| C2_night | 22/224364 | 14/180814 | 15.82 | 19.29 | 48.229 | 63.40 | 2 |

Tuyến walk:61,094wall-s/0,833simulation-s/2,500m; motorbike:60,665wall-s/1,133simulation-s/2,061m (mọi sample mounted=motorbike). Cả hai giữ phím thật sau initial placement, không teleport dọc tuyến. Snapshot cuối moto:1LOD0/6LOD1/23LOD2,cache0hit/47miss,timeout,slice p95=103,60ms. Không biến wall time thành60giây mô phỏng.

Lượt bị kẹt ở bước clock.hold cuối route aerial; active renderer đã mất, GPU process ngừng tăng CPU. Cgroup ghi oom_kill=2 nhưng không có counter trước run để quy cả2cho lượt này. Đóng Chrome ở710,082s, giữ fatal `Target page, context or browser has been closed` và `final-on-t3-interruption.json`. Route aerial chưa serialize nên không gán số. Probe sau đó ghi crash và đóng context để matrix nối tiếp không kẹt.

Ảnh cuối Cầu Đất/day/night đã kiểm: kits thực xuất hiện nhưng vật liệu còn token. `final-off-night` hoàn tất142,213s/0pageerror; camera ON/OFF chính xác `[0,3.6,202]`,cùng quaternion/FOV62/near/far,19:30. Cả hai0PointLights. `night-comparison.json` giữ đối chiếu. C2-night74/93bay=79,57%; phương pháp chỉ đếm shader attributes trong camera frustum, chưa tính che khuất nên S2 vẫnPARTIAL.

## T2M trên runtime cuối

`final-on-t2m.json`: hoàn tất524,117s,0pageerror,Start ready=true/error=null,1LOD0/4nhà. First-frame4LOD0; mask0px/steady0px,ratio không xác định. Main kitCost8/8bằng; share quan sát dưới trần nhưng resident set chưa đầy đủ. Cuối1LOD0/12LOD1/13LOD2,cache0hit/41miss/timeout,slice p95=70,70ms>8ms. Shader delta unfiltered+2default-depth; không trừ khỏi gate.

| View | Main calls/tris | Shadow calls/tris | Dùng trần calls % | Dùng trần tris % | Mask % | Slice p95 ms | New programs |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| golden_C1 | 5/222316 | 6/222472 | 12.09 | 70.60 | 2.736 | 58.80 | 0 |
| golden_C2 | 10/253114 | 5/221919 | 16.48 | 75.40 | 43.476 | 70.70 | 0 |
| golden_C3 | 14/266399 | 0/0 | 15.38 | 42.29 | 0.151 | 70.80 | 0 |
| golden_C4 | 22/307927 | 4/5857 | 28.57 | 49.81 | 0.194 | 70.80 | 0 |
| golden_C5 | 3/17885 | 0/0 | 3.30 | 2.84 | 0.250 | 71.10 | 1 |
| golden_C6 | 0/0 | 0/0 | 0.00 | 0.00 | 0.009 | 71.30 | 2 |
| golden_C7 | 5/40674 | 5/222218 | 10.99 | 41.73 | 0.729 | 71.30 | 2 |
| golden_C8 | 14/272045 | 9/229281 | 25.27 | 79.58 | 4.946 | 71.30 | 2 |

| Route | Wall s | Simulation s | Distance m | New programs |
| --- | ---: | ---: | ---: | ---: |
| C2 walk | 60.103 | 0.900 | 2.700 | 2 |
| C5 motorbike | 60.427 | 1.367 | 2.920 | 2 |
| C8 aerial | 60.916 | 1.533 | 657.912 | 2 |

Đi bộ/motorbike giữ phím; sample motorbike đều mounted đúng loại. Aerial chuyển camera liên tục sau initial placement; không teleport dọc tuyến. Đây là60wall-s trên CPU hộp, không là60simulation-s hoặc phép đo GPU.

## T1 trên runtime cuối

`final-on-t1.json`: hoàn tất402,607s,0pageerror,Start ready=true/error=null,1LOD0/4nhà,202programs. First-frame mask0px/steady0px,ratio không xác định. Main kitCost8/8khớp; toàn bộ8golden và3route không sinh program mới (since=[]). Share quan sát dưới trần nhưng resident set chưa đầy đủ. Cuối1LOD0/19LOD1/10LOD2,cache0hit/46miss/timeout,slice p95=81,00ms>8ms.

| View | Main calls/tris | Shadow calls/tris | Dùng trần calls % | Dùng trần tris % | Mask % | Slice p95 ms | New programs |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| golden_C1 | 6/179298 | 0/0 | 9.52 | 51.23 | 2.736 | 5.30 | 0 |
| golden_C2 | 10/213971 | 0/0 | 15.87 | 61.13 | 43.714 | 18.30 | 0 |
| golden_C3 | 10/204711 | 0/0 | 15.87 | 58.49 | 0.151 | 59.00 | 0 |
| golden_C4 | 16/237606 | 0/0 | 25.40 | 67.89 | 0.175 | 62.30 | 0 |
| golden_C5 | 2/11447 | 0/0 | 3.17 | 3.27 | 0.250 | 62.30 | 0 |
| golden_C6 | 0/0 | 0/0 | 0.00 | 0.00 | 0.009 | 62.30 | 0 |
| golden_C7 | 4/32041 | 0/0 | 6.35 | 9.15 | 0.931 | 66.20 | 0 |
| golden_C8 | 11/208272 | 0/0 | 17.46 | 59.51 | 5.111 | 51.10 | 0 |

| Route | Wall s | Simulation s | Distance m | New programs |
| --- | ---: | ---: | ---: | ---: |
| C2 walk | 60.499 | 1.633 | 4.900 | 0 |
| C5 motorbike | 60.176 | 2.600 | 4.290 | 0 |
| C8 aerial | 60.701 | 4.000 | 714.132 | 0 |

Ảnh C2 T2M/T1 đã kiểm trực tiếp: cùng dãy nhà kit, vật liệu token còn thô; geometry resident chưa đủ là giới hạn thực. Không suy ngân sách worst-case từ các view này.

## T0 và IndexedDB-throws trên runtime cuối

`final-on-t0.json`: hoàn tất369,487s,0pageerror,Start ready=true/error=null dù IndexedDB.open ném `XB2c private mode probe`. Start0LOD0/1LOD1/1LOD2; first frame455LOD1,346fading. Mask0px/steady0px,ratio không xác định. Main kitCost8/8khớp. T0 không có SHARES gate; các tỷ lệ dưới đây là tỷ lệ **toàn budget**120calls/400000tris, không phải trần share được nới. Cuối0LOD0/8LOD1/41LOD2,cache0hit/72miss với lỗi injected,slice p95=70,90ms>8ms. Shader delta+1 `horizon-buildings-v1` từC3; không trừ khỏi gate.

| View | Main calls/tris | Shadow calls/tris | Budget calls % | Budget tris % | Mask % | Slice p95 ms | New programs |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| golden_C1 | 5/17189 | 0/0 | 4.17 | 4.30 | 9.828 | 0.80 | 0 |
| golden_C2 | 9/38780 | 0/0 | 7.50 | 9.70 | 9.141 | 1.10 | 0 |
| golden_C3 | 5/33240 | 0/0 | 4.17 | 8.31 | 0.594 | 2.10 | 1 |
| golden_C4 | 9/56808 | 0/0 | 7.50 | 14.20 | 0.651 | 2.80 | 1 |
| golden_C5 | 1/7635 | 0/0 | 0.83 | 1.91 | 0.280 | 3.50 | 1 |
| golden_C6 | 0/0 | 0/0 | 0.00 | 0.00 | 0.009 | 35.30 | 1 |
| golden_C7 | 3/23404 | 0/0 | 2.50 | 5.85 | 6.217 | 41.50 | 1 |
| golden_C8 | 6/30717 | 0/0 | 5.00 | 7.68 | 8.615 | 46.20 | 1 |

| Route | Wall s | Simulation s | Distance m | New programs |
| --- | ---: | ---: | ---: | ---: |
| C2 walk | 60.100 | 1.967 | 5.900 | 1 |
| C5 motorbike | 60.508 | 2.700 | 4.289 | 1 |
| C8 aerial | 60.310 | 4.133 | 711.360 | 1 |

S4 clean boot với IndexedDB ném lỗi:PASS theo thực nghiệm browser; reuse90%/build-drop là cổng khác.

## Cache hai boot cùng origin/profile

`cache_boot_a` và `cache_boot_b`: origin `http://127.0.0.1:18471`,persistent profile `/work/xb2cf-cache-profile`,T3,cùng sourceHashes và camera Cầu Đất. Cả2ready=true/error=null,0pageerror,view Cầu Đất0program mới. Cache đều timeout1500ms và disable; không sửa deadline để làm xanh.

| Boot | Start hits/misses | Start build ms | Final hits/misses | Total build ms | Final cells0/1/2 |
| --- | --- | ---: | --- | ---: | --- |
| A | 0/2 | 15604,30 | 0/9 | 47631,50 | 1/0/6 |
| B | 0/2 | 15319,40 | 0/8 | 42248,60 | 1/0/5 |

Second-boot hit=0%<90%:FAIL. Total build-ms khác nhưng sốpacket hoàn tất cũng khác9/8; không nhận build-drop do cache. `cache-comparison.json` giữ source/origin/packet-state đối chiếu. Các test blocked/quota/timeout/LRU reopen đạt6/6; T0 IndexedDB-throws clean boot đạt. S4 tổng vẫnPARTIAL.

## Kiểm thử và hồi quy

Lệnh targeted: `node --import ./tests/net/register.mjs --test tests/gfx_xb2c_*.test.mjs`. Final25pass/0fail/0skip/0TODO; base cùng test25:15pass/10fail/0skip/0TODO. Các lỗi base đúng hook/skip, LRU touch/late close, drain readiness, pre-opening, eviction/context và barrier. Loader chỉ expose private lifecycle trong URL test; không thêm export debug production.

Existing gfx suite (133file ngoài XB2c): lần đầu final741tests/721pass/10fail/10skip, base737/712pass/8fail/17skip. Hai suite đã chạy chồng cổng18270:6lỗi final EADDRINUSE; lần chạy riêng các file liên quan cùng main inventory đạt20/20 (`gfx-collision-recheck.txt`). Main inventory được sửa bằng destructure một dòng wrapper. Base có5lỗi phụ thuộc thiếu; chỉ nối supplied server/node_modules ngoài candidate rồi rerun đạt9pass/1ENVskip (`gfx-base-deps-recheck.txt`).

Ba lỗi thực cùng tên, cùng lý do ở base/final: `X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures`; `X0a all static shader targets exist`; `XB2a static isolation: no game consumer, pure workers, brands and allowlist` (cache.js đã tồn tại ở base ngoài allowlist test cũ). Không sửa test upstream để giấu lỗi. Tổng suite không xanh; sau đối chiếu/rerun không còn lỗi mới đã biết.

## Giới hạn và lịch sử được giữ

XB2c cũ rollback hooks vì OFF chưa có noise floor; Start0cell, programs231→236. Báo cáo gốc, các attempt fail/timeout, suite thô đều được giữ. Trong XB2cF các smoke1–4 lần lượt có readiness muộn/timeout, +2/+3/+1program; không xóa log khi sửa. `game-shot` chuẩn hộp đã dùng trước probe: vào game,0pageerror nhưng fail vì thiếu fullGLB/horizon. Probe dùng lite fallback chung cho base/final, không chứng nhận full-assets art hoặc hardware timing. Không chạy launch/perf cần GPU Windows.

L1 formatting riêng `cb40176` có kiểm normalized esbuild bằng nhau; probe hiện mọi dòng≤160 ký tự. Những bổ sung đo sau đó là thay đổi hành vi QA có chủ đích, commit riêng. Không sửa Activities/chess/fishing/kite/mapdata/atlas, không thêm dependency hoặc asset, không đổi budget/radii/default flag.

STATUS: PARTIAL — hooks, Provides, drain safety và M2 tại Cầu Đất đạt theo số đo; M4 đủ64view trên nguồn cuối đạt within-noise,0unexcused. S1 T3/T2M còn2depth,T0 thêm1horizon program và mọi profile slice>8ms, swap ΔE>3, context>2s, cache timeout. Các gate này không được đánh dấu xanh.
