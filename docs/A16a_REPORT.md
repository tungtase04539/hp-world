# A16a — Đóng gói ảnh mặt tiền và ghi nhận provenance

Ngày 01/11/2026. Bản hộp: `18a8742` (snapshot được giao của tonghop `3df64070`). Object Git `3df64070` không có trong hộp; dùng tree ban đầu và PNG gốc đã lưu làm đối chứng. Không push/deploy.

## Kết quả và giới hạn bắt buộc

Đã đóng gói lossless 29 ô full/lite, thêm rect loader tương thích manifest cũ và block provenance theo yêu cầu. Đây là phần có thể tích hợp để giảm ảnh giải mã tạm; **chưa đạt A16a toàn phần**, vì ngân sách GPU và gutter ngoài không đồng thời phù hợp với các ràng buộc được giao.

1. Texture và shader thực tế nằm ở `js/citygen.js`, ngoài allowlist. `facade_atlas.js`/worker chỉ trả RGBA; đổi dữ liệu ở đó thành RGB565 sẽ làm hỏng consumer hiện tại. Không đổi file ngoài phạm vi hoặc monkey-patch renderer.
2. Three **r160** đi kèm không export `RGBFormat` hay `UnsignedShort565Type`; phép kiểm module thực tế trả `undefined` cho cả hai. Nhánh an toàn hiện hữu vẫn là RGBA8 sRGB (`SRGB8_ALPHA8`) với mask trong alpha; glass membership là R8 đầy đủ ở WebGL2. Không có giảm GPU memory được khai khống.
3. Ở 2048×3584, ngay cả RGB565 + mask R8 + membership R8 nửa mỗi chiều vẫn là **30,333 MiB**, không phải ≤22 MiB. Cần thống nhất lại ngân sách/định dạng/độ phân giải và phạm vi consumer trước phần runtime.
4. 29 ô nguyên 256×256, mỗi ô thêm gutter ngoài 2–4 px, không thể nằm trong 2048×1024: mỗi chiều chỉ chứa 7×3 = **21 ô**. Không cắt/resample pixel để che mâu thuẫn này. Bản 2048×1024 đã commit ghi `gutter:0`; ảnh chỉ được decode rồi chép nguyên ô, không được GPU lấy mẫu trực tiếp. Inset/biên/mip của atlas runtime vẫn như nền.

`/work/evidence/a16a/constraints.json` ghi phép tính, khả năng API và hash/byte của các ảnh gốc/mới; `layout.png` minh họa diện tích vận chuyển trước/sau. Cổng test ≤22 MiB được giữ nguyên và báo trượt. Không coi RGBA8 fallback là đã đạt ngân sách.

## Layout và tính tương thích

`tools/facade_repack.mjs` dùng sharp đã có trong repo/server, không tải/cài phụ thuộc. Chạy `node tools/facade_repack.mjs`; có `--source DIR --out DIR` để tái lập từ bộ gốc hoặc bộ đã repack. Đầu ra lặp lại byte-identical với cùng phiên bản sharp.

- Full: 2048×1024, 8 cột × 4 hàng, 29 rect 256×256, 3 ô cuối trống; lite: 1024×512, 29 rect 128×128. 90,625% diện tích hữu ích, trước 25,893%.
- `cells` giữ nguyên thứ tự; `tiers.full.rects` và `tiers.lite.rects` ánh xạ từng tên sang `{x,y,w,h}`. Tọa độ rect theo hàng PNG; `flipY:false` giữ chiều của từng ô gốc. Mọi chỉ số module, alias và export của atlas giữ nguyên.
- Loader kiểm rect trong ảnh, không chồng lấn, không thiếu, đúng kích thước ô, alpha opaque và mã mask hợp lệ trước khi sửa bất kỳ pixel fallback nào. Manifest không có rect dùng lưới 8×14 cũ. Deadline/abort/decoder muộn giữ hành vi cũ.
- 58 hash ô độc lập được ghi **trước** repack, gồm toàn bộ RGBA màu và RGBA mask, cả các pixel mép. Test so chính xác từng hash; kiểm độc lập trực tiếp 116 mặt phẳng RGB/mask cho **19.005.440 byte giống tuyệt đối, 0 byte khác** (`lossless-proof.json`). Không resample full sang lite hay đổi mask kính.
- Tool hỗ trợ lựa chọn gutter thật `--gutter 4 --full-height 1536`: full 2048×1536 (4 px), lite 1024×768 (2 px), kéo dài mép/corner. Test xác minh mọi pixel gutter bằng mép nguồn. Đây là phương án để xem xét, **không** phải ảnh đã commit. `--gutter 2|4` ở kích thước yêu cầu từ chối trước khi ghi file.

## Byte và bộ nhớ

| Ảnh | Trước (byte) | Sau (byte) |
|---|---:|---:|
| full RGB | 2.157.176 | 2.091.104 |
| full mask | 127.978 | 77.833 |
| lite RGB | 657.650 | 638.628 |
| lite mask | 43.491 | 27.185 |
| Tổng PNG | **2.986.295** | **2.834.750** |
| Manifest | 743 | 7.394 |
| Tổng ảnh + manifest | **2.987.038** | **2.842.144** |

PNG giảm **151.545 byte (5,075%)**. Phần đen vốn nén rất tốt, nên giảm diện tích 71,429% không đồng nghĩa giảm tương ứng byte mạng. Manifest tăng do 58 rect; tính cả manifest, tổng giảm 144.894 byte (4,851%).

Hai buffer RGBA giải mã ảnh vận chuyển (RGB + mask): full **56 → 16 MiB**, lite **14 → 4 MiB**. Các số này không cộng atlas thủ tục, canvas/bitmap, hoặc heap toàn trình duyệt; không phải phép đo peak RAM.

Bộ nhớ texture theo công thức yêu cầu `w × h × bytes/texel × 4/3` (WebGL2, gồm mip):

| TIER | Runtime | Trước GPU MiB | Sau GPU MiB | RGB565+R8+membership nửa mỗi chiều, nếu hỗ trợ |
|---|---|---:|---:|---:|
| 0 | 1024×1792 | 11,667 | 11,667 | 7,583 |
| 1 | 1024×1792 | 11,667 | 11,667 | 7,583 |
| 2 | 2048×3584 | 46,667 | 46,667 | 30,333 |
| 3 | 2048×3584 | 46,667 | 46,667 | 30,333 |

Full giả định RGB565: màu 18,667 + mask 9,333 + membership 2,333 = 30,333 MiB. Riêng màu + mask đã là **28 MiB**, vượt trần 22 trước khi tính bất kỳ membership nào. Hiện tại màu/mask chung RGBA8 là 37,333 và membership R8 là 9,333 MiB. WebGL1 giữ Luminance membership và tắt mip NPOT như nền: 8,75/35 MiB. Không thay lọc tuyến tính/mipmap của kính bằng nearest nửa cỡ khi chưa được phép sửa consumer và kiểm chất lượng đêm.

## Provenance cần chủ dự án trả lời

Manifest có đúng các trường `tool:null`, `terms:null`, `inputs:null`, `googleInputs:null`, `status:"chờ chủ dự án ghi nguồn (31/10)"`. Không suy diễn các giá trị từ ghi chú cũ. Repacker bảo toàn bản khai khi chủ dự án điền sau; test kiểm các trường tồn tại, không khóa chúng ở `null` vĩnh viễn.

Chủ dự án cần cung cấp: tên/phiên bản công cụ tạo ảnh; điều khoản/quyền phát hành áp dụng (URL/ngày); toàn bộ đầu vào (chữ, ảnh tự chụp hoặc ảnh tham chiếu); xác nhận có ảnh Google Street View/Earth/Images làm đầu vào hay không. Nếu có, tái tạo tile từ chữ hoặc ảnh tự chụp trong việc riêng trước phát hành.

## Kiểm thử và bằng chứng hình ảnh

Đã xong **8 lượt chụp, 24 PNG, 12/12 cặp trước/sau**. Cả 12 vùng mặt tiền có sai khác RGB **0,000%**, 0 pixel thay đổi; các pixel sáng trong cả 6 vùng ban đêm cũng 0,000%. Tất cả lượt vào game thành công, xác nhận atlas đã áp dụng `images`, 0 pageerror/console error, 0 JS/GLB lỗi cuối cùng. Request bị hủy trong quá trình tải vẫn được giữ trong log; không coi chúng là asset tải cuối thất bại. `capture-validation.json` tổng hợp cả 8 lượt.

| TIER / giờ | `street_caudat_fwd` | `street_caudat_back` | `street_central_fwd` |
|---|---:|---:|---:|
| 1 / 10:00 (`t1_day`) | 0,000% | 0,000% | 0,000% |
| 1 / 21:00 (`t1_night`) | 0,000% | 0,000% | 0,000% |
| 3 / 10:00 (`t3_day`) | 0,000% | 0,000% | 0,000% |
| 3 / 21:00 (`t3_night`) | 0,000% | 0,000% | 0,000% |

Phép đo là trung bình sai khác tuyệt đối RGB/255 trong polygon cố định chọn từ ảnh trước, có cả lá/biển che mặt tiền; không phải phân đoạn semantic. Nhóm pixel đêm sáng dùng trung bình RGB ≥64, gồm cả cửa sổ và biển hiệu. Sai khác toàn khung lớn nhất 0,001637% nằm ngoài các vùng mặt tiền. Không lấy ảnh audit khác thời điểm/độ phân giải làm chuẩn số học trước/sau.

Bằng chứng ở `/work/evidence/a16a/` và `/work/evidence/quality/`, không nằm trong patch. Camera lấy đúng `shotList()` của `ref/world_shots.mjs`; viewport 640×360, `qaTier=1|3`, giờ 10/21, `aq=0`, thời tiết trong, seed 314159. Script `capture/audit-game-shot.mjs` mở rộng công cụ hộp `/opt/box/game-shot.mjs` để dùng camera audit và chụp ba hướng trong một lượt, giữ các kiểm tra lỗi/tải/ảnh của công cụ gốc. Chế độ trước phục vụ PNG, manifest và loader nguyên bản đã lưu; atlas/worker/consumer/Three giống nền, kiểm hash tại `runtime-unchanged.json`.

- `quality/contact-before-after.png` và `quality/contact-reference-after.png`: bảng ghép đủ 12 hướng/giờ/TIER, đã xem trực tiếp.
- Mỗi tiền tố `<t1_day|t1_night|t3_day|t3_night>__<tên camera>` có `__before-after.png`, `__reference-after.png`, `__crop200.png`, `__facade-region.png`, `__diff10x.png`.
- `a16a/comparison.json` giữ số đo, polygon và crop; `a16a/matrix/<before|after>-t<TIER>-<day|night>/summary.json` giữ camera, lỗi tải, format texture thực tế và toàn bộ thay thế asset.

- `node --test tests/a16a_facade.test.mjs`: **6 qua / 1 trượt**, duy nhất cổng GPU 22 MiB. `node --test tests/wave7_atlas.test.mjs tests/wave7_facade_images.test.mjs` đạt **13/13** khi chạy đúng môi trường Node thuần của chúng. Cổng tương đương trên constructor nguyên bản cũng trượt (`base-memory.log`); không làm yếu assertion để lấy kết quả xanh.
- `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs`: trên nền và sau sửa đều có lỗi sẵn, rồi giữ tiến trình tại lỗi PGlite ở `tests/ld_queue_frontage.test.mjs`; đã lưu log và dừng tiến trình của lượt. Chạy thêm `--test-force-exit --test-timeout=30000 --test-reporter=tap` để hoàn tất, không sửa assertion: **nền 748 test = 732 qua / 14 trượt / 2 skip; sau 755 = 738 qua / 15 trượt / 2 skip**. 14 tên lỗi cũ trùng hoàn toàn; lỗi thêm duy nhất là cổng memory mới, đã chứng minh trên constructor nền. `test-comparison.json`, `failure-details.json`, `base-complete.tap`, `after-complete.tap` ghi đầy đủ. Baseline bổ sung là Git archive của `18a8742`, dùng cùng node_modules đã cấp; lịch sử Git cũ không được giả lập.
- `node tools/check_assets.mjs` (theo CLAUDE.md): exit 1 giống nhau trên nền và sau vì không đọc được `2a4e1d3905dfa22c0ab415e413c5ffbee2bf737e:assets/audio/music/music-dawn.ogg` trong snapshot; không fetch/cài gói. Hai log `check-assets-base.log`/`check-assets-after.log` lưu nguyên lỗi.
- `/opt/box/game-shot.mjs` smoke TIER1 ngày đạt, 0 pageerror/JS/GLB lỗi. TIER3 asset full không có trong hộp (`--assets lite`), smoke nguyên bản ghi các 404. Bộ ảnh so sánh dùng cùng asset lite cho trước/sau, ghi mọi thay thế full→lite (75–80 đường dẫn riêng biệt mỗi lượt TIER3; TIER1 không cần thay thế). Facade full vẫn dùng đúng PNG full và atlas 2048×3584 ở TIER3. CPU SwiftShader chỉ kiểm chức năng, không đo/kết luận perf.
- Hai vòng ảnh thử đã bị loại khỏi đánh giá cuối: (1) mặt nước toàn thế giới che nửa dưới ngay trên nền; (2) lá/cành đổi vị trí do `trees.js` ghi `uTime` từ đồng hồ thật, dù `perfstatic=1`. Giữ ảnh và heatmap trong `a16a/invalid/`. Vòng cuối dùng cùng fixture trước/sau: ẩn duy nhất plane nước toàn thế giới tại ba camera trên đất khô, cố định `treeSystem().uniforms.uTime.value=0`. Thêm kiểm độ biến thiên nửa dưới ảnh để không nhận nhầm ảnh khuyết. Không sửa product; không tuyên bố ảnh fixture đạt kiểm cảnh nguyên trạng.

14 lỗi nền có bằng chứng ở cả hai log TAP (giữ nguyên tên để tra cứu):

| Vị trí | Test trượt trên cả nền và sau |
|---|---|
| `tests/act_compact.test.mjs:49:1` | activities retain actual state counts and every authored coach key |
| `tests/audio_review.test.mjs:98:1` | Esc and forced room/home closure release only dialogue ducking, cancel speech, and skip completion |
| `tests/en_polish.test.mjs:25:1` | phone contact, call and quest labels have EN paths |
| `tests/ld_invite.test.mjs:29:1` | front door pictures and OG art match approved provenance |
| `tests/ld_invite.test.mjs:52:1` | invitation uses the site mode and preserves legal, age, identity and boot hooks |
| `tests/ld_invite.test.mjs:65:1` | first page code transfer delta stays under 10 KiB and art references have provenance |
| `tests/ld_queue_frontage.test.mjs:9:1` | mandatory content has no frontage requirement, and all leased fronts leave story/jobs/party APIs usable |
| `tests/ld_queue_server.test.mjs:7:1` | disposable capacity 2: burst and two tabs preserve cap, reconnect preserves session and durable balance/progress |
| `tests/npc_talk_runtime.test.mjs:21:1` | dialogue adds a social line, keeps original story lines, language and completion action |
| `tests/preship_fixset.test.mjs:117:1` | rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice |
| `tests/preship_fixset.test.mjs:133:43` | rollback executes recovery in order when cleanup succeeds (all production calls stubbed) |
| `tests/preship_fixset.test.mjs:133:43` | rollback executes recovery in order when cleanup fails (all production calls stubbed) |
| `tests/tour_overlay_policy.test.mjs:5:1` | save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock |
| `tests/wave7_atlas.test.mjs:1:1` | tests/wave7_atlas.test.mjs |

Nguyên nhân gồm thiếu object lịch sử trong snapshot; DOM stub thiếu `dots.append`; giả định nội dung/UI cũ; PGlite khởi tạo lỗi `substring`; PowerShell/Chrome đường dẫn Windows không có trong hộp; test atlas dùng canvas stub không có ImageData. Không sửa các tệp ngoài phạm vi để che lỗi nền.

## Tự đánh giá hình ảnh và phạm vi bàn giao

Đã xem hai bảng ghép và crop 200%, gồm tường sáng ban ngày, khung cửa/ban công và biển/cửa sổ ban đêm. Trước/sau giữ màu, bề mặt tường, đường viền và ánh sáng cửa sổ; không thấy banding hoặc bleed mới. Kết quả phù hợp với bằng chứng pixel nguồn và vùng ảnh giống tuyệt đối. Đây là kiểm repack với RGBA8 hiện hữu, **không** phải xác nhận chất lượng RGB565 hoặc membership nửa cỡ chưa triển khai.

So với ảnh tham chiếu 1280×720, ảnh hộp 640×360 có cạnh cửa, lan can và chữ biển răng cưa hơn. Nội dung biển, phương tiện và một số cây khác ảnh audit nhưng đã khác trên bản trước; không chỉnh biển/A6 hoặc traffic để ép khớp tham chiếu. Ánh sáng đêm giữ nguyên độ sáng cửa hàng và vùng tối phía trên, song crop phóng lớn vẫn bộc lộ giới hạn độ phân giải sẵn có. Gió cố định, plane nước ẩn và asset lite thay full làm giảm phạm vi chứng nhận: còn thiếu kiểm cảnh nguyên trạng với bộ asset full và GPU thật; ảnh tĩnh không chứng minh được shimmer khi di chuyển. Không dùng các giới hạn đó để kết luận có cải thiện chất lượng hoặc perf.

`git diff --stat 3df64070` không chạy được vì object không có trong bản hộp; lỗi lưu tại `a16a/diff-requested.txt`. So với base thực tế `18a8742`, chỉ có **10 tệp trong allowlist**: KNOWLEDGE, report, loader, repacker, test, manifest và bốn PNG facade. `a16a/allowlist.json` và `a16a/diff-actual.txt` ghi kiểm tra. Không có thay đổi asset nặng, dependency, fingerprint, citygen, sign block, atlas/worker hay file cấu hình bảo vệ. Có commit checkpoint phút 45 `12a4311`; không push/deploy.

STATUS: NO-GO: chưa đạt ≤22 MiB GPU; gutter ngoài không vừa kích thước yêu cầu; phần consumer nằm ngoài allowlist.
