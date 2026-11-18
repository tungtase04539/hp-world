# NQVERIFY1 — Soát độc lập khuôn viên THPT Ngô Quyền

Ngày kiểm tra: 18/11/2026, macOS arm64. Phạm vi: xác minh cho sự kiện 20/11; không sửa mã sản phẩm, không sửa test được theo dõi, không push/deploy và không truy cập production.

## Kết luận

Không tìm thấy blocker hoặc lỗi mức high trong phạm vi đã kiểm tra. Có **hai lỗi mức medium còn tồn tại**, đều tái hiện được và đã có trước loạt hotfix. Camera ở khoảng nhìn mặc định, đi hiên hai tầng, vào/rời hai phòng, trống và ảnh lớp solo chạy được trên Safari thật. Kết luận không phải chứng nhận iPhone thật hoặc tải đông người trực tuyến.

## Bản mã và cách kiểm tra

- Candidate: `9d4bf7a7c1cbdb1c24f7a7627ee76c750f84395c`, nhánh công việc `mac/NQVERIFY1`. Không rebase; không dùng ref noibo.
- Diff review: `git diff 9e86c4f06..9d4bf7a7c1 --` các đường dẫn được giao: camera/footprints/main; interactions/door_signs; night_glow/daynight/props; weather_flag; remote_avatars; soft_focus; gpu_free/gpu_evict/tex_cap; map2.
- Đối chứng test đỏ: một worktree detached tại `9e86c4f06`, cùng máy và bộ thư viện Node. Chỉ chạy lại những file đỏ ở candidate, tuần tự từng file.
- Selector dùng đúng base ghim `9d4bf7a7c1cbdb1c24f7a7627ee76c750f84395c`, timeout 5400 giây. Candidate bằng base ghim và không đổi sản phẩm nên selector không chọn test. Ngoài selector đã chạy thủ công tập 248 file liên quan, không chạy full suite 2081 file.
- Đã đọc `CLAUDE.md` và các mục liên quan trong `KNOWLEDGE.md` (camera NQ, phòng/cửa, ánh sáng và bộ nhớ điện thoại).
- Scratch script chỉ trong `E/`; E bị bỏ qua bởi Git. Chỉ báo cáo trong `docs/` được commit.

## Phát hiện xếp hạng

### M1 — Medium: đổi địa điểm trên bản đồ nhưng nút Chỉ đường vẫn dùng đích cũ

**Vị trí:** `js/map2/index.js:339` (điều kiện `!state.destination`), `js/map2/index.js:283` (thẻ mới chỉ đổi `state.place`).

**Tái hiện thật:** mở bản đồ → tìm Nhà hát → chọn Nhà hát lớn Hải Phòng → bấm Chỉ đường trong thẻ → tìm Ngô Quyền → chọn **Trường THPT Ngô Quyền** → bấm nút **Chỉ đường** chính. Điện thoại đóng nhưng `destination` vẫn là `opera`, `(40,54)`; `state.place` đã là `thptnq`, `(-183.1595,248.2807)`. Người chơi có thể đi nhầm địa điểm trước sự kiện.

**Bằng chứng:** `map_check/webkit_page.jsonl`, sự kiện `selected_new` và `after_primary_go`; ảnh `owner/map_destination.png`. Probe Node `map_destination.test.mjs` thất bại cả plain/import ở candidate và release 2 vì đích không đổi. Đây là lỗi tồn tại từ trước; hotfix `8cabdd040` chỉ xử lý trường hợp chưa có tuyến.

**Sửa tối thiểu đề xuất:** khi nút chính được bấm, ưu tiên địa điểm đang được chọn dù đã có `state.destination`; thống nhất trạng thái chọn địa điểm/thẻ trải nghiệm để tránh dùng `state.place` cũ. Giữ tuyến hiện tại chỉ khi chưa có lựa chọn mới. Workaround: dùng nút Chỉ đường ngay trong thẻ địa điểm hoặc xóa tuyến cũ.

### M2 — Medium: zoom quá 40 m bỏ bảo vệ mái của camera tầng 2

**Vị trí:** `js/main.js:510`, `:531`, `:536`; trần zoom điện thoại vẫn cho tới 90 m tại `js/main.js:471`.

**Tái hiện thật:** đứng trên hiên D8 tầng 2 tại `(-225.9843,6.13,308.8061)`, xoay hướng camera yaw 0, pitch 0,8 rồi zoom từ 13 lên 45 m. Ở 13 m, camera y=7,8038, dưới mái y=9,33; ở 45 m camera y=40,6110, mái che hoàn toàn nhân vật. Cuộn chuột/pinch bình thường có thể đạt khoảng này; không cần tắt `cam.occlude`.

**Bằng chứng:** `owner/zoom_13.png`, `owner/zoom_45.png`, hai sự kiện `zoom_probe` trong `webkit_page.jsonl`; probe dùng thân `updateCamera` thật và hình học D8 thật cho cùng tọa độ. Không phải crash hay kẹt di chuyển; zoom trở lại gần khôi phục tầm nhìn.

**Nguồn gốc:** ngưỡng bỏ occlusion khi zoom xa đã có trong release 2. Hotfix tầng 2 `07e2d56af` đặt bảo vệ mái mới bên trong cùng ngưỡng này; `c69c286cf` chỉ giảm trần zoom điện thoại xuống 90 m. Chú thích tại dòng 468–469 giữ góc drone QA 120–160 m, nhưng input người chơi cũng vượt được ngưỡng 40 m. Vì vậy đây là phần chưa được khắc phục, không phải hồi quy mới.

**Sửa tối thiểu đề xuất:** giữ kiểm tra trần/boom khi nhân vật đang dưới mái NQ, kể cả `cam.dist > 40`; có thể kẹp chiều dài boom hiệu dụng dưới mái. Nếu cần chế độ ngắm toàn cảnh, tách nó khỏi chế độ theo nhân vật bằng thao tác rõ ràng.

## Những nghi vấn đã loại

- Rời L1/L2 về điểm D1: hành vi đã được thiết kế và ghim từ trước, không phải sai trạng thái mới. Safari xác nhận sau mỗi lượt `indoor=false`, `cell=null`, điểm ra `(-263.43,2.8,287.443)`; tiếp tục đánh trống/chụp ảnh được.
- Camera tầng 2 mặc định: đi dọc hiên D8 cả hai chiều, cả hai tầng không vọt lên mái. Trần camera tương ứng y=5,43 và 8,93 trong lượt đi.
- Tự vào phòng: cả L1/L2 tự mở sau bước chân qua cửa, không dùng fallback prompt. Vào được `nq_lop_van_cao` và `nq_lop_hoc` rồi rời được.
- Probe đổi yaw khi đứng yên có thể kích hoạt walk-in trong state nhân tạo; caller thực tế đổi hướng nhân vật cùng input di chuyển. Chưa có tái hiện người chơi hợp lệ nên không tính thành phát hiện.
- Giới hạn rig người chơi khác 32/TIER≤1 và 24/iOS là quyết định hotfix, không tự coi là hồi quy. Các test remote với preload được chạy; tour `server=off` không kiểm chứng đám đông online.
- gpuFree/gpuEvict: không ghi nhận upload muộn hoặc lỗi WebGL; `lateUploads=0`, 110 texture CPU được nhả, 108.036.096 byte ảnh và 51.530.424 byte attribute. Bộ evict thu hồi 691 geometry/88 texture xa, khoảng 27,1/13,1 MiB theo bộ đếm riêng. Các số này không phải tổng footprint tiến trình.
- Tiếng Việt hiển thị được ở biển phòng, trống, ảnh lớp và chú thích; không thấy lỗi font/chuỗi trong tuyến. Các test nội dung NQ được đưa vào tập chạy.

## Safari thật và bộ nhớ

Dựng tại worktree bằng:

```sh
HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false node tools/deploy_pages.mjs \
  --project phocang --commit HEAD --dry-run --out "$PWD/E/dist"
```

`dist` dựng thành công: 4587 file, 1368,7 MB, đúng candidate SHA. Tool vẫn gọi bước `whoami` dù dry-run; đã thay executable Wrangler bằng `/usr/bin/false` để không đọc auth hoặc gọi dịch vụ. Vì thế lệnh tổng kết thúc mã 2 ở `whoami`, sau khi dist đã hoàn tất. Không gọi Wrangler thật, không deploy. `build.log` lưu toàn bộ kết quả.

Serve riêng `127.0.0.1`, cổng do hệ điều hành cấp. Safari 27.2 (`safaridriver`, macOS build 26B118), WebGL báo **Apple GPU**, viewport 800×600, DPR 1. URL: `?qa=1&quality=lite&qaTier=1&server=off`. Runner luôn đi qua `node tools/qa/gpulock.mjs run -- …`, gắn với shell, không chạy Safari đồng thời trong job.

Tour chính: boot 8,58 giây; 270 giây gameplay, hoàn tất ở giây 278,58; sau đó thêm hai probe zoom, kết thúc trang ở giây 284,32, runner đóng ở mẫu 290 giây. Dịch chuyển giữa các chặng được chỉ định; dọc cổng/sân/hiên dùng input di chuyển thật, xử lý va chạm thật. Chuyển phòng con/thoát phòng dùng QA API; ảnh lớp dùng offer thật và nút chụp thật.

| Chặng | Kết quả |
|---|---|
| Cổng → sân | Đến đích, sai số dừng <0,45 m |
| Hiên D8 tầng 1 và 2, hai chiều | Cả bốn lượt tới đích; còn thấy nhân vật |
| Cửa L2 → phòng Văn Cao → rời | Thành công, state indoor/cell được dọn |
| Cửa L1 → lớp học → rời | Thành công, state indoor/cell được dọn |
| Trống trường | Mở menu, chọn nhịp, đánh thử, dừng |
| Ảnh lớp solo | Preview xuất hiện; PNG 1600×900 lưu được |
| Đêm ở sân | Đèn sáng, không lỗi shader/JavaScript |

Lấy mẫu mỗi 10 giây, 30 mẫu tổng. Có raw `footprint -p PID --noCategories` không sudo và CSV `proc_pid_rusage`; số báo cáo là phys_footprint MiB. Lấy giá trị lớn nhất mỗi loại WebContent/GPU, cùng quy tắc trong `WEBKITMEM/analyze.mjs`. Không cộng RSS. GPU của Safari là tiến trình dùng chung; PID nền và lifetime peak được ghi lại, không cưỡng ép đóng ứng dụng khác.

| Chỉ số tour (đến giây 278,58) | WebContent | GPU | Tổng cùng mẫu |
|---|---:|---:|---:|
| Đỉnh mẫu, MiB | 1879,6 | 988,1 | 2867,7 |
| Lifetime peak, MiB | 2411,5 | 1041,4 | Không cộng hai đỉnh khác thời điểm |
| Trung bình 60 giây cuối, MiB | 1438,4 | 883,6 | 2322,0 |
| Mẫu cuối tour (270 giây), MiB | 1440,3 | 883,8 | 2324,1 |
| Dốc OLS sau 90 giây, MiB/phút | −22,7 | +30,1 | +7,5 |
| Dốc OLS 60 giây cuối, MiB/phút | −6,4 | −0,2 | −6,6 |

Dốc GPU sau 90 giây chịu ảnh hưởng của một đáy ngắn lúc chụp ảnh (mẫu 130 giây khoảng 278 MiB), sau đó quay về khoảng 884 MiB; đoạn ổn định cuối không tăng. Không có bằng chứng leak tăng đều trong cửa sổ ngắn này. Peak đo theo mẫu có thể bỏ lỡ đỉnh giữa hai mẫu; lifetime peak bổ sung giới hạn đó.

**Lỗi trang:** 0 `error`, 0 unhandled rejection, 0 `console.error`, 0 lỗi harness ở tour chính. Có 64 cảnh báo giống nhau: `BufferGeometry is already non-indexed`; không làm dừng game. Raw `webkit_page.jsonl` chứa mọi sự kiện. Một số lần đọc trực tiếp canvas chỉ trả về nền trống; không dùng các ảnh đó làm bằng chứng hiển thị. Gallery ghi rõ ba ảnh thay bằng lượt pilot cùng mã; phòng Văn Cao và tiết mục 20/11 có ảnh cửa sổ WebDriver bổ sung, xác nhận cảnh vẫn hiển thị. Ảnh gốc và log vẫn được giữ. Lượt pilot trước đó kết thúc mã 124 ở khoảng 300 giây và đặt sai điểm đứng ảnh lớp; được giữ riêng `pilot/`, không dùng để tuyên bố hoàn tất tour. Lượt chính đã sửa điểm đứng, hoàn tất và đóng sạch.

So với `WEBKITMEM/analysis.md` (release 2):

| Lượt lịch sử | Peak WebContent | Lifetime WebContent | Peak GPU | Peak tổng | Dốc WebContent sau 90 giây |
|---|---:|---:|---:|---:|---:|
| r2_t1 | 3496 | 3790 | 1010 | 4497 | −17,2 |
| r2_t1b | 2488 | 3705 | 1042 | 3518 | −21,0 |
| NQVERIFY1 | 1879,6 | 2411,5 | 988,1 | 2867,7 | −22,7 |

Để tránh chọn riêng lượt có cache thuận lợi, các lượt bổ sung cũng được lưu: pilot peak WebContent/GPU/tổng = 2608,4/1025,8/3634,2 MiB; map-đường = 2881,7/970,8/3852,5; map-THPT = 1939,8/1016,0/2955,8; nghi lễ QA = 2610,1/991,5/3601,6; phòng Văn Cao = 2618,7/991,6/3610,3. Lifetime WebContent cao nhất trong các lượt bổ sung là 3375,8 MiB. Các lượt 20–30 giây này chỉ là tái hiện/bổ sung ảnh, không dùng suy ra dốc ổn định. `webkit_aux_summary.json` chứa đầy đủ số liệu.

Đơn vị bộ nhớ MiB, dốc MiB/phút. Đỉnh mẫu của tour chính thấp hơn hai lượt lịch sử; các lượt phụ có đỉnh cao hơn tour chính. Tuyến di chuyển, cache và GC khác nhau; **không diễn giải thành tỷ lệ cải thiện A/B**. Safari Mac với qaTier=1 không bật mọi nhánh `IS_IOS`; không thay thế kiểm tra jetsam trên iPhone. Ngày máy là 18/11 (`decorOn=true`, `ceremonyDay=false`); các nhánh lịch ngày 20/11 được kiểm bằng test Node. Một lượt Safari bổ sung dùng override QA `nq2011date=2026-11-20T19:30&nq2011ceremony=show`: state đúng ngày 20/11, session `qa`, phase `show`, 12 NPC/12 calls/8856 triangles, `lateUploads=0`, không lỗi JavaScript. Ảnh `owner/ceremony_20_11.png`. Đây là mô phỏng QA ngoại tuyến, không phải phiên nghi lễ trực tuyến thực tế. Lượt bổ sung không trộn vào bảng bộ nhớ của tour chính.

## Regression độc lập

`E/camera_regression.test.mjs` nạp register ở câu lệnh đầu, rồi mới import module động. Probe dùng hình học hiên D8 từ builder và thân `updateCamera` thật; oracle độc lập yêu cầu camera dưới mái y=9,33 ở tầng 2, pitch 0,8, khoảng nhìn 13 m.

| Bản | Plain `node --test` | Có `--import ./tests/net/register.mjs` | Camera y |
|---|---|---|---:|
| Release 2 `9e86c4f06` | FAIL oracle mái (1/2 case pass) | FAIL oracle mái (1/2 case pass) | 17,6556 |
| Candidate ghim `9d4bf7a7c1` | PASS 2/2 | PASS 2/2 | 7,8038 |

Case thứ hai chỉ ghi chẩn đoán zoom 45 m và kiểm tra số hữu hạn; **không coi nó là test chứng minh đã sửa M2**. M2 còn tồn tại, có ảnh thật. Probe bản đồ cố ý đỏ ở cả hai bản, là tái hiện M1 chưa sửa.

Yêu cầu “fails-on-base” chung không thể đồng thời đỏ rồi xanh trên cùng mã `9d4bf7a7c1` khi nhiệm vụ được chốt **verification only**. Không tạo thay đổi sản phẩm hoặc assertion giả để đạt điều đó. Đã dùng release 2 `9e86c4f06` là đối chứng trước hotfix đúng theo mục DO.2; selector vẫn dùng base ghim `9d4bf7a7c1` đúng chỉ định.

## Kết quả test và phân loại

Tập bắt buộc có **248 file**: toàn bộ **72 file `tests/nq/`** và 188 file tham chiếu các đường dẫn được giao, trùng 12 file. Đã hoàn tất **496 lượt file/chế độ**: **433 PASS, 63 đỏ đã đối chiếu**. “PASS” là trạng thái file; các subtest tự skip được liệt kê riêng bên dưới. Không chạy full suite. `nqfix1f_host.mjs` là helper được test import; `nq13_native_smoke.mjs` là CLI nghiệm thu riêng có tham số evidence, không thuộc lane `node --test`; nghiệm thu GPU của nhiệm vụ này là tour Safari riêng bên dưới.

| Chế độ candidate | PASS | Đỏ |
|---|---:|---:|
| plain | 197 | 51 |
| import | 236 | 12 |

| Phân loại theo file | Số file |
|---|---:|
| PASS cả hai chế độ | 197 |
| base-env: loader/DOM, /proc Linux hoặc snapshot số thực, cùng lỗi ở release 2 | 41 |
| pin-stale: assertion cũ, gồm pin đã đỏ ngay ở release 2 | 10 |
| REGRESSION chức năng được xác nhận từ tập test | 0 |

Riêng NQ: **71/72 file đạt cả hai chế độ**, file còn lại là `nqoe_cert.test.mjs` với cùng hash cũ sai ở release 2. Đã có kết quả cuối cho 102 lượt đối chứng (104 lượt thực thi kể cả hai lượt PGlite chạy lại); chỉ đối chứng các file đỏ, một file mỗi lần trên một worktree detached. Hai lỗi gameplay M1/M2 được ghi riêng vì tồn tại cả trước hotfix. Nhãn base-env gồm cả thiếu preload/DOM khi bắt buộc chạy plain và lỗi nền tảng Mac; không suy diễn mọi lỗi loader là riêng macOS.

Lệnh từng file dùng `node --test <file>` và `node --import ./tests/net/register.mjs --test <file>`, với `HPW_NO_DEPLOY=1`, `TMPDIR=/Users/macstudio/hp-world-work/tmp/NQVERIFY1`. Timeout ban đầu 180 giây chưa đủ cho `tests/pages/build_pages.test.mjs` và `tests/pages/rgclean3m_slice.test.mjs`; cả hai chế độ đã chạy lại với timeout 900 giây. Log timeout được giữ, bảng dưới lấy kết quả hoàn tất. Riêng `i1e_activation` plain kết thúc timeout sau lỗi `/proc`; import và cả hai đối chứng đều tái hiện đúng lỗi `ENOENT /proc` ở cùng subtest. Đã dừng các fixture còn có cây cha xác minh được theo PID riêng, kiểm tra ancestry và cwd trước mỗi signal; audit ở `i1e_own_fixture_cleanup.json`. Không chạy lại vô ích fixture Linux này với timeout dài hơn. `rgclean3m` đạt; `build_pages` chỉ đỏ ở pin ảnh CDE có sẵn trên base.

Đối chứng `preship_fixset` ban đầu thiếu dependency PGlite ở worktree phụ; đã liên kết cùng dependency server của candidate và chạy lại cả hai chế độ. Lỗi palette của candidate là fixture VM chưa đưa `clearTiles` vào scope, không phải helper bị thiếu trong module thật. `g5b_integration` có sai số khoảng 2e-16; phần lỗi sau chuẩn hóa đường dẫn/thời gian giống hoàn toàn release 2.

Các test trình duyệt có sẵn đã chạy headless: `tests/entry1_name_layout.test.mjs` (captcha pin cũ) và `tests/nq/nqgate1.test.mjs` (pixel biển cổng 512/1024 đạt), qua lease GPU của repo. `cifix66_fonts` và các fixture thiếu trình duyệt là test harness riêng, không được trình bày như lượt Safari thật.

Selector chạy trên candidate trước khi ghi báo cáo, với timeout 5400 giây:

```text
TEST_SELECT_INFO base=9d4bf7a7c1cbdb1c24f7a7627ee76c750f84395c changed=0 selected=0/2081 full=no graph_ms=1601 parsed=5822 reparsed=5822
TEST_SELECT_SERIAL mặc định trong mã (1 mẫu serialOnly)
TEST_SELECT pass=0 fail=0 files=0 ms=0
```

Selector không chọn FULL; `changed=0` vì candidate trùng base ghim, còn tập review hotfix được chạy thủ công như trên.

Bảng mọi file đỏ; dấu `—` chỉ áp dụng cho file xanh trong CSV đầy đủ, không dùng thay cho một lượt đối chứng bị thiếu:

| File | Candidate plain / import | Base release 2 plain / import | Phân loại | Lý do |
|---|---|---|---|---|
| `tests/entry1_name_layout.test.mjs:91` | FAIL(1) / FAIL(1) | PASS / PASS | pin-stale | Chờ captcha dựng sẵn; phone-D 28a1b96ad chuyển TIER≤1 sang dựng khi bấm Chơi. |
| `tests/gfx_gbfxa_late.test.mjs` | FAIL(1) / PASS | FAIL(1) / PASS | base-env | Thiếu loader three ở chế độ plain |
| `tests/gfx_patch_audit.test.mjs:33` | FAIL(1) / FAIL(1) | PASS / PASS | pin-stale | Pin main.js:947; HFF 07e2d56af dời initLife sang dòng 958, producer vẫn dòng 125. |
| `tests/gfx_x0dfu_off.test.mjs` | FAIL(1) / PASS | FAIL(1) / PASS | base-env | Thiếu loader three ở chế độ plain |
| `tests/gfx_xb10ardy_street.test.mjs` | FAIL(1) / PASS | FAIL(1) / PASS | base-env | Thiếu loader three ở chế độ plain |
| `tests/gfx_xb2c_runtime.test.mjs` | FAIL(1) / PASS | FAIL(1) / PASS | base-env | Thiếu loader three ở chế độ plain |
| `tests/gfx_xb4b_contact.test.mjs` | FAIL(1) / PASS | FAIL(1) / PASS | base-env | Thiếu loader three ở chế độ plain |
| `tests/gfx_xb4d_contract.test.mjs` | FAIL(1) / PASS | FAIL(1) / PASS | base-env | Thiếu loader three ở chế độ plain |
| `tests/gfx_xb5b8_contract.test.mjs` | FAIL(1) / PASS | FAIL(1) / PASS | base-env | Thiếu loader three ở chế độ plain |
| `tests/gfx_xb5b8ffu.test.mjs` | FAIL(1) / PASS | FAIL(1) / PASS | base-env | Thiếu loader three ở chế độ plain |
| `tests/ltstadfp3_camera.test.mjs:84` | FAIL(1) / FAIL(1) | PASS / PASS | pin-stale | Fixture Function thiếu TIER; c69c286cf thêm TIER vào CAM_MAX. Probe bổ sung biến đạt 18/18. |
| `tests/net/avatar_update_ranges.test.mjs` | FAIL(1) / PASS | FAIL(1) / PASS | base-env | Thiếu loader three ở chế độ plain |
| `tests/net/emote_anim.test.mjs` | FAIL(1) / PASS | FAIL(1) / PASS | base-env | Thiếu loader three ở chế độ plain |
| `tests/net/gamehooks.test.mjs` | FAIL(1) / PASS | FAIL(1) / PASS | base-env | Thiếu loader three ở chế độ plain |
| `tests/net/helmet_remote_relb.test.mjs` | FAIL(1) / PASS | FAIL(1) / PASS | base-env | Thiếu loader three ở chế độ plain |
| `tests/net/helmets_n1.test.mjs` | FAIL(1) / PASS | FAIL(1) / PASS | base-env | Thiếu loader three ở chế độ plain |
| `tests/net/n1_preload.test.mjs` | FAIL(1) / PASS | FAIL(1) / PASS | base-env | Thiếu loader three ở chế độ plain |
| `tests/net/n1_remote.test.mjs` | FAIL(1) / PASS | FAIL(1) / PASS | base-env | Thiếu loader three ở chế độ plain |
| `tests/net/nametags.test.mjs` | FAIL(1) / PASS | FAIL(1) / PASS | base-env | Thiếu loader three ở chế độ plain |
| `tests/net/preship_fix-input.test.mjs` | FAIL(1) / PASS | FAIL(1) / PASS | base-env | Thiếu DOM window ở chế độ plain |
| `tests/net/remote_avatars.test.mjs` | FAIL(1) / PASS | FAIL(1) / PASS | base-env | Thiếu loader three ở chế độ plain |
| `tests/net/remote_feel.test.mjs` | FAIL(1) / PASS | FAIL(1) / PASS | base-env | Thiếu loader three ở chế độ plain |
| `tests/net/remote_look.test.mjs` | FAIL(1) / PASS | FAIL(1) / PASS | base-env | Thiếu loader three ở chế độ plain |
| `tests/net/remote_pose.test.mjs` | FAIL(1) / PASS | FAIL(1) / PASS | base-env | Thiếu loader three ở chế độ plain |
| `tests/net/roleplay_wardrobe.test.mjs` | FAIL(1) / PASS | FAIL(1) / PASS | base-env | Thiếu loader three ở chế độ plain |
| `tests/net/story3_schedule.test.mjs` | FAIL(1) / PASS | FAIL(1) / PASS | base-env | Thiếu loader three ở chế độ plain |
| `tests/net/vehicles_feel.test.mjs` | FAIL(1) / PASS | FAIL(1) / PASS | base-env | Thiếu loader three ở chế độ plain |
| `tests/nq/nqoe_cert.test.mjs:124` | FAIL(1) / FAIL(1) | FAIL(1) / FAIL(1) | pin-stale (có ở base) | Pin sha256 15d0c407… khác 93a262d0…; release 2 9e86c4f06 ghim ASSETS_SHA=76247b71 (NQTAGPLAINB). |
| `tests/pages/build_pages.test.mjs:263` | FAIL(1) / FAIL(1) | FAIL(1) / FAIL(1) | pin-stale (có ở base) | Sổ docs/art/CDE_runtime.json pin 42648 byte; ảnh thực 10650 byte đã có ở base (530e31c67), không do hotfix campus. |
| `tests/pages/rg2_release_policy.test.mjs:204` | FAIL(1) / FAIL(1) | PASS / PASS | pin-stale | Pin biển world.js:358 lệch sau phone-I 5c9df2fa9 (+3 dòng); chuỗi LÊ HỒNG PHONG vẫn còn nguyên. |
| `tests/pages/rgclean3b_slice.test.mjs:383` | FAIL(1) / FAIL(1) | PASS / PASS | pin-stale | SENS1 pin citygen cf3df035…; phone-J 47cd9b055/9fa5ed670 đổi nguồn thành 744eecfb… nhưng pin không đổi. |
| `tests/pages/rgclean3j_slice.test.mjs:263` | FAIL(1) / FAIL(1) | PASS / PASS | pin-stale | Pin js/lm/kit.js 4fe5734e…; HFF 07e2d56af thêm metadata camera, hash hiện b3384002…. |
| `tests/preship_fixset.test.mjs:101` | FAIL(1) / FAIL(1) | PASS / PASS | pin-stale | Fixture VM chỉ trích refreshPalette, thiếu clearTiles; phone-K c0004a455 thêm helper ở render.js:33. Module thực có helper; đối chứng sau đồng bộ dependency đạt. |
| `tests/sensitive_sites.test.mjs:180` | FAIL(1) / FAIL(1) | PASS / PASS | pin-stale | SENS1 pin citygen cf3df035…; phone-J 47cd9b055/9fa5ed670 đổi nguồn thành 744eecfb…, cùng pin cũ như rgclean3b. |
| `tests/v2/g15c_runtime.test.mjs` | FAIL(1) / PASS | FAIL(1) / PASS | base-env | Thiếu loader three ở chế độ plain |
| `tests/v2/g1_clock.test.mjs` | FAIL(1) / PASS | FAIL(1) / PASS | base-env | Thiếu loader three ở chế độ plain |
| `tests/v2/g3a_props.test.mjs` | FAIL(1) / PASS | FAIL(1) / PASS | base-env | Thiếu loader three ở chế độ plain |
| `tests/v2/g3b_props.test.mjs` | FAIL(1) / PASS | FAIL(1) / PASS | base-env | Thiếu loader three ở chế độ plain |
| `tests/v2/g3d_mount.test.mjs` | FAIL(1) / PASS | FAIL(1) / PASS | base-env | Thiếu loader three ở chế độ plain |
| `tests/v2/g3e_mount.test.mjs` | FAIL(1) / PASS | FAIL(1) / PASS | base-env | Thiếu loader three ở chế độ plain |
| `tests/v2/g4b_isolation.test.mjs` | FAIL(1) / PASS | FAIL(1) / PASS | base-env | Thiếu loader three ở chế độ plain |
| `tests/v2/g4c_isolation.test.mjs` | FAIL(1) / PASS | FAIL(1) / PASS | base-env | Thiếu loader three ở chế độ plain |
| `tests/v2/g5b_integration.test.mjs` | FAIL(1) / FAIL(1) | FAIL(1) / FAIL(1) | base-env | Thiếu loader three ở chế độ plain; Snapshot số thực so sánh tuyệt đối: sai khác ~2e-16; toàn bộ lỗi trùng base sau chuẩn hóa thời gian/đường dẫn |
| `tests/v2/g5d_acceptance.test.mjs` | FAIL(1) / PASS | FAIL(1) / PASS | base-env | Thiếu loader three ở chế độ plain |
| `tests/v2/g5f_isolation.test.mjs` | FAIL(1) / PASS | FAIL(1) / PASS | base-env | Thiếu loader three ở chế độ plain |
| `tests/v2/i1e_activation.test.mjs` | FAIL(124) / FAIL(1) | FAIL(1) / FAIL(1) | base-env | Fixture Linux truy cập /proc trên macOS; cleanup con bị lỗi, cần dọn đúng PID thuộc runner |
| `tests/v2/i1h_constructors.test.mjs` | FAIL(1) / PASS | FAIL(1) / PASS | base-env | Thiếu loader three ở chế độ plain |
| `tests/v2/nx03_port_material.test.mjs` | FAIL(1) / PASS | FAIL(1) / PASS | base-env | Thiếu loader three ở chế độ plain |
| `tests/v2/nx181_unlock_notice.test.mjs` | FAIL(1) / PASS | FAIL(1) / PASS | base-env | Thiếu loader three ở chế độ plain |
| `tests/v2/nx18_port_consumers.test.mjs` | FAIL(1) / PASS | FAIL(1) / PASS | base-env | Thiếu loader three ở chế độ plain |
| `tests/v2/nx25_transport_ports.test.mjs` | FAIL(1) / PASS | FAIL(1) / PASS | base-env | Thiếu loader three ở chế độ plain |

Các case tự skip do thiếu đầu vào hoặc công cụ đối chứng (không suy diễn thành đạt):

- `tests/a8_lechan.test.mjs`: 3 case/chế độ — Generate A8 assets first; set A8_ASSET_ROOT and A8_SOURCE for host validation.
- `tests/nq/nqod5_extras.test.mjs`: 2 case/chế độ — NQOD5_MESHY unset: staged Meshy bodies required.
- `tests/nq/nqod5_ride.test.mjs`: 8 case/chế độ — NQOD5_MESHY unset: staged Meshy bodies required.
- `tests/preship_fixset.test.mjs`: 2 case/chế độ — PowerShell (pwsh) is unavailable; run the stubbed recovery checks on a host with PowerShell.
- `tests/v2/g5a_frame.test.mjs`: 1 case/chế độ — inputs absent (set HPW_G5A_BASE).
- `tests/v2/g5c_transport.test.mjs`: 2 case/chế độ — ENV G5c base parity: missing /work/base — Provide the dispatch archive root via HPW_G5C_BASE (owner I1; HP_TEST_STRICT=1 runs it anyway); ENV G5c D5 source SVG: missing /work/attach/G5c-in — Provide the SHA256-verified task attachment via HPW_G5C_ATTACH (owner G5c; HP_TEST_STRICT=1 runs it anyway).
- `tests/v2/g5g_contracts.test.mjs`: 1 case/chế độ — ENV: supply G5G_BASE dispatch checkout for source parity.

`NQOD5_MESHY` là bộ rig/animation chưa export cùng MANIFEST riêng; không thay nó bằng GLB phát hành để làm mất ý nghĩa oracle. Các body case sinh động từ manifest đó cũng chưa được đăng ký khi thiếu bộ đầu vào. Các kiểm tra còn lại trong file vẫn chạy.

## Thay đổi và bàn giao

- Chỉ thêm `docs/NQVERIFY1_REPORT.md`; nội dung giống `E/NQVERIFY1_REPORT.md` và bản báo cáo trong thư mục kết quả.
- Không thay đổi mã sản phẩm, asset, cấu hình phát hành hoặc test được theo dõi. Không có incidental edit.
- Không chạy full suite. Các test trình duyệt có sẵn trong tập đã chọn chạy headless, dùng cơ chế GPU lease của repo; tour Safari thật cũng dùng gpulock.
- Không truy cập server production, Docker hoặc đường dẫn production. Không push/deploy/release. Không dùng sudo, không dừng tiến trình job khác.
- Runner Safari đóng session/cửa sổ do mình mở; kiểm tra lại các cổng localhost đã ghi nhận đều đóng. Một số runner bổ sung ghi `invalid session id` ở bước DELETE session thứ hai vì đóng cửa sổ cuối đã kết thúc session; đây là cleanup, không phải lỗi JavaScript của trang.
- Kiểm tra cú pháp các scratch `.js`/`.mjs` bằng `node --input-type=module --check < file`; Python được parse AST, tất cả đạt.
- Đã gỡ worktree đối chứng detached, xóa TMPDIR riêng và hai thư mục fixture RGCLEAN3m còn lại sau timeout trong worktree này.
- Dist tạm được xóa sau khi giữ `dist_version.json`, `dist_manifest.json`, log và ảnh, để không lưu lại thêm 1,37 GB không cần thiết.

## Ngoài WRITE_SET (cần thiết)

Không sửa file sản phẩm/test ngoài phạm vi. Các công cụ tái hiện, bảng dữ liệu và ảnh nằm trong `E/` theo ngoại lệ verification-only; báo cáo `docs/NQVERIFY1_REPORT.md` là đầu ra được yêu cầu.

## Test oracles updated

Không cập nhật oracle nào. Các pin cũ được ghi rõ trong bảng phân loại, giữ nguyên để chủ sở hữu xử lý riêng.

## Gói bằng chứng

Thư mục kết quả: `/Users/macstudio/hp-world-work/jobs-out/NQVERIFY1`.

- `NQVERIFY1_REPORT.md`: báo cáo này; `tom_tat.txt`: tóm tắt 8 dòng tiếng Việt.
- `owner/index.html`: gallery ảnh GPU thật có chú thích nguồn từng lượt và biểu đồ footprint tương tác bằng canvas; không dùng chữ SVG.
- `evidence/test_files.txt`, `evidence/test_classification.csv`, `evidence/test_summary.json`: tập chạy và kết quả từng file/chế độ.
- `evidence/tests/`: log candidate, đối chứng release 2 và các lần chạy lại timeout; không xóa dấu vết test đỏ.
- `evidence/test_select.log`: dòng selector chính xác; `evidence/build.log`, `dist_version.json`, `dist_manifest.json`: chứng minh dist của candidate.
- `evidence/webkit_process.csv`, `webkit_footprint.log`, `webkit_page.jsonl`, `webkit_summary.json`, `webkit_aux_summary.json`: dữ liệu gốc và số tổng hợp.
- `evidence/pilot/`, `map_road/`, `map_check/`, `ceremony_check/`, `room_check/`: các lượt phụ, tách khỏi số liệu tour chính.
- Các script `.py`, `.mjs`, `.js` trong evidence cho phép dựng lại phép kiểm; bước serve cần dựng lại `E/dist` từ candidate trước.

STATUS: GO
