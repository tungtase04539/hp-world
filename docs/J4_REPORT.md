# J4 — nước Tam Bạc, kênh cũ và biển Đồ Sơn

Ngày kiểm: **2026-10-31**. Base trong hộp: `bdad169` (bản sao runner của
`tonghop 3df64070`). Bằng chứng ngoài repo: `/work/evidence/j4/`; ảnh so sánh:
`/work/evidence/quality/` (đường dẫn TRONG hộp; trên máy chủ nằm ở
`C:/Users/Admin/hp-world-work/box/2026-10-31T13-29-17-674Z-J4/out/evidence.tar.gz`, mở bằng
`node tools/ai/box_codex.mjs --open-evidence <runDir>`, không `tar -x`). Không cài gói, không push/deploy, không dùng tác tử con.

## Kiểm trước khi sửa

Đã chụp đủ 17 ảnh base bằng Chromium CPU, 640×360, 10:00, quality=lite.
`base/j4-base-all/summary.json`: PASS, 0 pageerror, 0 lỗi JS/GLB cùng origin,
0 GLB tải thất bại. Dùng `/opt/box/game-shot.mjs` trước, sau đó batch dựa trên
công cụ này để dùng một Chrome cho tất cả điểm. Thời tiết QA được giữ trời quang.
Đây là bằng chứng chức năng/hình ảnh, **không phải đo hiệu năng**.

Ảnh cuối: `after/j4-final-all/summary.json` **18/18 PASS** và
`after/j4-final-local-ground/summary.json` **5/5 PASS**; cả hai không lỗi JS/GLB.
`after/j4-final-night/summary.json`: **FAIL** ở góc bên Đồ Sơn quá tối, 0 lỗi
JS/GLB; cùng hạn chế đã có trên base. Tổng hợp: `probes/final-screenshots.json`.
Ảnh render trong hộp xác minh ô lite 400 m; ô full 200 m được kiểm bằng Node
với gốc lưới, Float32 và đường chia tam giác giống `world.js`.

| Lỗi / phần kiểm | Trạng thái base | Bằng chứng base trong `/work/evidence/j4/` | Kết quả và ảnh cuối |
| --- | --- | --- | --- |
| 1. Nước tràn pano_200/004 | **GONE** | `base/j4-base-all/pano200-h{0,90,180,270}.png`, `pano004-h{0,90,180,270}.png`; `base/panos-contact.png` | Tám hướng đều khô: `gh=2`, mặt lưới 2,012/2,05 m. Không sửa runtime. Test J4-1 giữ chín điểm khô; đối chứng cùng tên trong `after/j4-final-all/`. |
| 2. Vệt đường giữa hồ | **GONE** | `base/j4-base-all/lake-centre.png`, `lake-wide.png`, `terrain-probe.json` | Top-down và tuyến `__hp.gh` đều là nước. Test J4-2 giữ 201 mẫu ngang/dọc và cầu Tam Kỳ thật. Không sửa runtime; ảnh cùng tên trong `after/j4-final-all/`. |
| 3a. Tường rêu, hình nhà bờ kênh cũ | **GONE** | `base/j4-base-bank-audit/old-bank-detail.png`, `terrain-probe.json` | Cell sink đã lọc tường và hình nhà trước J4. Giữ nguyên authoring tường; không báo nó là phần được sửa. |
| 3b. Bồn nước bốn chân và collider nhà cũ | **PRESENT** | `base/j4-base-bank-audit/old-bank-detail.png`, `terrain-probe.json`; thêm `base/j4-base-all/old-canal{,-wide}.png` | Đã gỡ 5 mesh còn hiện ở (-515,98,-632,41), collider bồn và collider nhà vô hình ở (-499,68,-611,94), cùng vùng giữ chỗ của nhà. Kho A4/TXP309/w1-07 giữ nguyên. Test J4-3 FAIL trên base, PASS sau sửa. Ảnh cuối: `after/j4-final-all/old-bank-detail.png`, `old-canal{,-wide}.png`. |
| 3c. Nước vòng blend Hạ Lý/Bạch Đằng | **PRESENT / NO-GO** | `base/j4-base-all/haly-ring.png`, `bach-dang-ring.png` | Chưa sửa: cần chỉnh nền/mask HLOD ngoài phạm vi tệp/asset J4. Đối chứng cùng tên trong `after/j4-final-all/`; số đo còn lỗi được giữ. |
| 3d. Polygon Kênh / mặt cầu 2,05 m | **PRESENT / NO-GO** | `base/j4-base-all/kenh.png`, `base/j4-base-local-ground/kenh.png` | Lưới nền che nước và kiểm tim đường ±8 m tạo mặt cầu ảo ngoài đường ngõ 3 m. Chưa sửa vì thay `gh` đơn lẻ không khắc phục nền HLOD. Ảnh cuối cùng tên trong `after/j4-final-all/`, `after/j4-final-local-ground/`. |
| 4. Chân biển Đồ Sơn trên ground thô | **PRESENT** | `base/j4-base-local-ground/doson{,-side}.png`; `base/j4-base-all/terrain-probe.json` | Đã raycast tam giác ground đang hiện, nâng chân +2 cm: 3,130975 m (ô 200 m) / 12,463116 m (ô 400 m). Bảng/icon/nhãn cùng dịch; hai regression FAIL base, PASS sau sửa. Ảnh cuối: `after/j4-final-local-ground/doson{,-side}.png`. Bãi HLOD mặc định còn NO-GO, ghi riêng dưới. |

Audit bờ cũ đọc scene ngay sau `cellSink.commit` trước khi gộp mesh; base được
phục vụ từ đúng nguồn `bdad169` đã lưu, chỉ thêm phép đọc hình học/collider để
xuất bằng chứng. `bankAuditInstrumentation` và SHA nguồn có trong summary.
Bồn và bốn chân còn thật trên base; tường có lý do lọc `bldg/thin-trim`.
`probes/final-bank-scope.json` đối chiếu 10 → 5 mesh, 4 → 2 collider trong hộp
kiểm; 5 mesh còn lại là tháp nước TXP309 phía kho, giữ nguyên. Test J4-3 chỉ
kiểm bồn/collider đã được xác nhận còn sót; không suy
trạng thái hiển thị từ block authoring. Xóa định nghĩa nhà cũ là cách gỡ collider
ma đồng thời tránh để lại nhà không va chạm ở chế độ tắt cell sink.

Các ảnh Đồ Sơn trong batch đầu chưa đủ làm đối chứng chân cột: HLOD đã ẩn
`ground`, còn người chơi bị kẹp về ranh giới trung tâm. Batch bổ sung dùng camera
nhắm vào mặt lưới đang hiển thị và đặt tâm culling tại biển. Giữ ảnh đầu làm nhật
ký, không dùng chúng để khẳng định biển đã được sửa.

## Pipeline OSM — NO-GO

Đã sao chép toàn bộ input đính kèm vào đường dẫn gitignored trong `tools/` và chạy
script **chưa sửa** bằng `cd tools && node process_osm.mjs` (script đọc input theo
cwd). Input SHA và log nằm ở `probes/osm-input-sha256.json`,
`logs/osm-reproduce.log.gz`, `probes/osm-reproducibility.json`.

- SHA-256 trước: `d46ee4661d6eda89176df0f5f1d8015a1a04d9375938c6fe9b23c0d9d61d9fe0`.
- SHA-256 sinh thử: `9321e7e7220b05bf82ec8adecfbc9cba8739103eddc3a45788a296a16df299c4`.
- Chỉ export `ROADS_DT` khác; vẫn **1427 → 1427** đường, ba object đổi giá trị
  ngoài khác thứ tự key JSON. Mọi export còn lại byte-identical.

| Way | Trước `w/sw` | Sinh thử `w/sw` |
| --- | --- | --- |
| 174415363 — Phố Nhà Thương | 9 / 2,9 | 7,7 / 2 |
| 242306171 — Phố Trần Nguyên Hãn | 12,1 / 5,5 | 10 / 3,5 |
| 399882621 — Phố Hai Bà Trưng (Cát Dài) | giữ w / 6,5 | giữ w / 3,5 |

**Đã phục hồi nguyên byte base; không tái sinh mapdata cho bản sửa.**
`probes/osm-roads-mismatch.json` ghi đủ ba sai khác. Không sửa script/input để
che chênh lệch, không commit input OSM hay asset.

## Phần chưa thể đóng

Trong vòng blend, hai polygon OSM ở phía tây-bắc còn cao độ khô: ví dụ
`(-1680,-870)`: `waterSD=-18,55`, `gh=0,9794`, lưới local 0,9887 m.
Tại Kênh `(1680,131)`: `waterSD=-4,73`, `gh=-3` nhưng lưới lite ở 2,012 m;
`groundHeight=2,05` do kiểm gần tim đường ±8 m dù đường ngõ chỉ rộng 3 m.
Số đo và fixture lưới thực nằm trong `probes/base-ground-{lite,full}.json`,
`probes/base-canal-samples.json`, `probes/base-ring-summary.json`.

Base hiện tải HLOD sau Start: nó ẩn `ground`, làm mờ `ground_local` hết ở r=1680 m,
và dùng alpha của `assets_lite/horizon/land.png` để cắt nước trên mặt đất chân
trời. Sửa riêng `gh` hoặc thêm lưới chìm dưới nó sẽ không sửa hình ảnh mặc định.
Sửa mask/đường chuyển tiếp đó cần asset hoặc tệp HLOD ngoài danh sách J4 được
phép sửa. Không tạo một bản vá chỉ thay va chạm nhưng vẫn để đất hiện trên nước.
Hai phần này giữ **PRESENT / NO-GO**, kèm chênh lệch pipeline OSM ở trên.

Đồ Sơn cũng có vấn đề mask độc lập với chân cột: raycast `horizon_ground` cho
16,617894 m nhưng texel tại chân biển là RGBA `[0,0,0,0]`, nên tam giác đó không
thực sự hiện. `probes/horizon-mask.json`: tâm texel đất gần nhất cách 160,96 m.
Bản sửa cột vì thế chỉ căn vào ground khi tấm đó đang hiện; khi HLOD ẩn nó,
bảng/cột/nhãn trả về vị trí base, không bị nâng lơ lửng trên lỗ alpha. Test giữ
đúng cả hai trạng thái và mọi biển khác. **Lỗi chôn cột trên ground thô được sửa;
bãi Đồ Sơn của HLOD mặc định chưa thể đóng.** Không tự dời địa danh 161 m.
Ảnh kiểm sửa cột dùng cùng camera với `hlod=0`, ảnh mặc định được báo riêng.

## Kiểm thử và chất lượng

Các lệnh yêu cầu đã chạy đầy đủ:

```sh
node --test tests/j4_water.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/*.test.mjs
node tools/waterbfs.mjs
```

| Bộ kiểm | Base | Sau sửa | Lỗi mới |
| --- | --- | --- | --- |
| J4 (cùng test cuối, nguồn authoring chính xác của base) | 3 pass / 3 fail | **6 pass / 0 fail** | 0 |
| `tests/*.test.mjs` | 725 pass / 15 fail / 2 skip (742) | 731 pass / 15 fail / 2 skip (748) | **0** |
| `tests/net/*.test.mjs` | 519 pass / 7 fail / 2 skip (528) | 520 pass / 6 fail / 2 skip (528) | **0** |
| waterbfs | 5/5 | **5/5** | 0 |

`logs/j4-final-base.log.gz` tái chạy test cuối với đúng `bdad169:js/world.js` và
`bdad169:js/landmarks.js` qua override đọc nguồn trong harness, không sửa checkout.
Terrain/mapdata vẫn là byte base. Đúng ba assertion trượt: bồn mắc cạn, cột trên ô
200 m và 400 m. `logs/final-j4-test.log.gz` là kết quả sáu assertion trên bản sửa.

Hai suite tổng còn đúng các lỗi đã có trên base. `probes/final-failure-proof.json`
ghi vị trí, lý do và cặp log từng lỗi; `probes/base-checks.json`, `probes/final-checks.json` ghi tổng.
Một test ngân sách dựng lưới ở `roadprobe` từ FAIL thành PASS do điều kiện CPU
trong hộp; **không coi đó là cải thiện hiệu năng**. Test ngân sách truy vấn còn
FAIL cả trước/sau. Không đổi ngưỡng hay sửa test ngoài J4 để làm xanh kết quả.
Các nhóm lỗi còn lại: thiếu commit lịch sử/asset, thiếu PGlite hoặc sharp,
`powershell.exe`/Chrome Windows không có, fixture UI và hồi quy N1 đã tồn tại.

| Test lỗi sau sửa | Vị trí | Bằng chứng |
| --- | --- | --- |
| activities retain actual state counts and every authored coach key | `tests/act_compact.test.mjs:49:1` | FAIL base và cuối trong `logs/{base,final}-root-tests.log.gz` |
| Esc and forced room/home closure release only dialogue ducking, cancel speech, and skip completion | `tests/audio_review.test.mjs:98:1` | FAIL base và cuối trong `logs/{base,final}-root-tests.log.gz` |
| phone contact, call and quest labels have EN paths | `tests/en_polish.test.mjs:25:1` | FAIL base và cuối trong `logs/{base,final}-root-tests.log.gz` |
| front door pictures and OG art match approved provenance | `tests/ld_invite.test.mjs:29:1` | FAIL base và cuối trong `logs/{base,final}-root-tests.log.gz` |
| invitation uses the site mode and preserves legal, age, identity and boot hooks | `tests/ld_invite.test.mjs:52:1` | FAIL base và cuối trong `logs/{base,final}-root-tests.log.gz` |
| first page code transfer delta stays under 10 KiB and art references have provenance | `tests/ld_invite.test.mjs:65:1` | FAIL base và cuối trong `logs/{base,final}-root-tests.log.gz` |
| /work/repo/tests/ld_queue_frontage.test.mjs | `tests/ld_queue_frontage.test.mjs:1:1` | FAIL base và cuối trong `logs/{base,final}-root-tests.log.gz` |
| /work/repo/tests/ld_queue_server.test.mjs | `tests/ld_queue_server.test.mjs:1:1` | FAIL base và cuối trong `logs/{base,final}-root-tests.log.gz` |
| dialogue adds a social line, keeps original story lines, language and completion action | `tests/npc_talk_runtime.test.mjs:21:1` | FAIL base và cuối trong `logs/{base,final}-root-tests.log.gz` |
| rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice | `tests/preship_fixset.test.mjs:117:1` | FAIL base và cuối trong `logs/{base,final}-root-tests.log.gz` |
| rollback executes recovery in order when cleanup succeeds (all production calls stubbed) | `tests/preship_fixset.test.mjs:133:43` | FAIL base và cuối trong `logs/{base,final}-root-tests.log.gz` |
| rollback executes recovery in order when cleanup fails (all production calls stubbed) | `tests/preship_fixset.test.mjs:133:43` | FAIL base và cuối trong `logs/{base,final}-root-tests.log.gz` |
| save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock | `tests/tour_overlay_policy.test.mjs:5:1` | FAIL base và cuối trong `logs/{base,final}-root-tests.log.gz` |
| /work/repo/tests/ui3_brand.test.mjs | `tests/ui3_brand.test.mjs:1:1` | FAIL base và cuối trong `logs/{base,final}-root-tests.log.gz` |
| /work/repo/tests/wave7_atlas.test.mjs | `tests/wave7_atlas.test.mjs:1:1` | FAIL base và cuối trong `logs/{base,final}-root-tests.log.gz` |
| all sixteen N2 full assets split below Pages limit; actor parser receives reassembled bytes, lite loads whole | `tests/net/economy_review.test.mjs:82:1` | FAIL base và cuối trong `logs/{base,final}-net-tests.log.gz` |
| shipped N1 normals stay bit-identical; cover owns only position, with no stale tangent | `tests/net/helmet_relb_regression.test.mjs:8:1` | FAIL base và cuối trong `logs/{base,final}-net-tests.log.gz` |
| shipped actor spawn timing sample (owned geometry, 30 fresh clones) | `tests/net/helmet_relb_regression.test.mjs:58:1` | FAIL base và cuối trong `logs/{base,final}-net-tests.log.gz` |
| local motorcycle passenger root is seat minus .86 and N1 uses the ride hip offset | `tests/net/helmet_remote_relb.test.mjs:11:1` | FAIL base và cuối trong `logs/{base,final}-net-tests.log.gz` |
| manifest and favicon reference exact approved F3 branded derivatives | `tests/net/icons.test.mjs:107:1` | FAIL base và cuối trong `logs/{base,final}-net-tests.log.gz` |
| ROADS_DT thật: truy vấn ≤ 2 µs trung bình; ổ gà có trên phố nhỏ thật | `tests/net/roadprobe.test.mjs:186:1` | FAIL base và cuối trong `logs/{base,final}-net-tests.log.gz` |

Kết quả `node tools/waterbfs.mjs` sau sửa:

```text
Cửa sông Cấm: TỚI ĐƯỢC ✓
Bến Nghiêng Đồ Sơn: TỚI ĐƯỢC ✓
Hòn Dấu: TỚI ĐƯỢC ✓
Bến Cát Bà: TỚI ĐƯỢC ✓
Vịnh Lan Hạ: TỚI ĐƯỢC ✓
```

Log: `logs/final-waterbfs.log.gz`; ảnh: `final-water_debug.png` và
`water_debug.png` trong evidence. PNG trước/sau byte-identical; không commit nó.
Mapdata cuối cũng byte-identical: **0/23 export thay đổi**, không có thay đổi dữ
liệu ở ngoài hay trong vùng J4 (`probes/mapdata-final-diff.json`).

Đối chứng trước/sau ở `/work/evidence/quality/j4-*.png`: **trái = base,
phải = cuối**, cùng camera, thời gian, thời tiết và 640×360. `j4-index.json`
liệt kê nguồn từng cặp. Tám ảnh pano và hai ảnh hồ là đối chứng phố lân cận;
`j4-old-bank-detail.png` soi riêng bồn đã gỡ. Các ảnh Kênh/blend/HLOD ghi rõ
NO-GO, không được dùng làm bằng chứng đã sửa.

Không có `/work/attach/activities3d/` hoặc canvas/reference thiết kế được đính kèm;
không coi ảnh tự tạo là Claude Design. Bản sửa giữ vật liệu/kiểu biển hiện có,
chỉ sửa vị trí và gỡ vật thể sai. Ngày nhìn rõ đủ chân cột sau sửa. **Ảnh đêm
21:00 chưa đạt gate ảnh không trống**: góc bên biển Đồ Sơn quá tối cả base và sau
sửa (độ lệch sáng khoảng 3, ngưỡng công cụ 4), dù không có lỗi JS/GLB. Không hạ
ngưỡng để đổi FAIL thành PASS. Cặp `j4-doson{,-side}-night.png` giữ nguyên chứng cứ.

Tự phê bình: nền xa thô, bờ nước thiếu chi tiết, biển có phong cách hình học đơn
giản của base và góc bên ban đêm thiếu ánh sáng dẫn đường. J4 sửa được tiếp đất
của cột nhưng chưa đạt chất lượng cảnh bãi dưới HLOD. Không mở rộng sang thiết kế
biển/ánh sáng/asset ngoài yêu cầu đặt chân biển. CPU chỉ dùng kiểm chức năng và
hình ảnh; không rút kết luận FPS, thời gian khung hay GPU.

**diag + check_assets pending on host**: `tools/diag.mjs` cần Windows Chrome/GPU
và asset host; `tools/check_assets.mjs` cần ref `origin/assets-storage`.

STATUS: NO-GO: pipeline OSM không byte-identical; nước blend/Kênh và bãi Đồ Sơn của HLOD còn sai, cần sửa ngoài phạm vi tệp/asset J4.
