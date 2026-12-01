# A17 — xe gần v2

## Phạm vi và mốc

Chỉ đổi các builder xe/helper riêng trong `js/models_kit.js`, thêm `tests/a17_vehicles.test.mjs`, cập nhật `KNOWLEDGE.md` và báo cáo này. Không đổi chữ ký export, CARS/RIDE, điểm tiếp xúc/IK, người/NPC, shader/vật liệu, giao thông CD9, roadnet, tín hiệu, thế giới, bản đồ hay server. Hình dáng, cụm đèn và lưới gió chung, không nhãn hiệu hoặc dấu hiệu nhận diện của hãng.

Mốc được điều phối giao là snapshot noibo ở commit **3991e95a32930fdb59e2a111dfa3f54e2056569d**. Hộp chỉ có `main`, không có ref `noibo` hoặc lịch sử gốc. `git diff --stat noibo` lỗi 128, lưu trong `base/requested-noibo-diff.log`; phép so tương đương dùng `git diff --stat 3991e95`. Commit checkpoint hình học `1fb552c` lúc 21:45 UTC, trước mốc 60 phút (bắt đầu 21:33).

## Hình học và ngân sách

Kim loại được mã hóa đúng hai mức 0/1 của shader kit (kính phi kim, r=0,09; gương/mâm kim loại), không dùng metalness phân số. Vai thân ô tô giữ cao độ độc lập với hốc bánh; vè và lòng hốc theo đường cắt thật. Kính lùi sau gioăng, có chuyển màu nhẹ và độ nhám/kim loại riêng trên thuộc tính đỉnh. Nẹp sườn, gương và đèn vát góc thay các mặt phẳng/khối đèn nhô. Xe máy có yếm cong ngang và dọc, yên/thân sau phồng, vỏ máy bo, vành rỗng có nan, lốp bo vai, gương có mặt phản xạ. Ca-bin xe tải khoét vỏ trước khi lắp kính; bánh sau có hông lốp.

| Loại | Tam giác mốc | A17 | Trần |
|---|---:|---:|---:|
| sedan | 1844 | 2044 | 2500 |
| hatch | 1868 | 2100 | 2500 |
| suv | 1864 | 2080 | 2500 |
| mpv | 1912 | 2128 | 2500 |
| van | 1912 | 2128 | 2500 |
| truck | 1014 | 998 | 1014 |
| scooter, det=2, xe đỗ | 836 | 1072 | 1200 |
| underbone, det=2, xe đỗ | 952 | 1196 | 1200 |
| bigscooter, det=2, xe đỗ | 884 | 1120 | 1200 |

Số trên tính cả phụ kiện có cổng (dù instance có thể ẩn chúng). Người lái/ngồi sau của kit giữ đúng **832** tam giác tổng cộng; thân xe chạy có hàng chở, trừ đúng người:

| Loại xe chạy | Thân mốc | Thân A17 | Tổng A17 gồm người |
|---|---:|---:|---:|
| scooter | 676 | 1020 | 1852 |
| underbone | 752 | 1120 | 1952 |
| bigscooter | 688 | 1032 | 1864 |

Mọi builder giữ **0 geometry groups, 1 vật liệu kit cho mỗi mesh**, cùng bốn thuộc tính `position/normal/color/aKit`; không thêm mesh hoặc texture sản phẩm. Ghi-đông tách của xe người chơi 108→144 tam giác, vẫn mesh/vật liệu cũ. Sai lệch lớn nhất của cạnh bounding box và kích thước: **1.8469%** (trần 3%). `userData.len` và bóng tiếp đất không đổi.

Far LOD xe máy (có/không người, có/không mũ), carFar/carFar2 và tất cả near `lo:true` giống từng byte của index/position/normal/color/aKit, groups và metadata. Hình rút gọn và lịch/hysteresis chuyển LOD giữ nguyên. 2.570 tổ hợp `riderContacts` (5 tên kiểu kể cả bike/fallback × 2 chỗ ngồi × 257 giá trị lái) giống mốc. Test ray xác nhận hốc bánh không có mặt sơn chắn ngang; không dùng đĩa đen giả hốc.

Bằng chứng số: `geometry-comparison.json`, `base/geometries.json`, `current-geometries.json`; hash 21 tệp runtime được bảo vệ nằm trong `geometry-comparison.json`, manifest nguồn CD9 mốc ở `base/source-manifest.json`.

## Giao thông CD9

`node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*traffic*.test.mjs tests/net/*traffic*.test.mjs tests/net/*signal*.test.mjs`: **111/111 đạt trước và sau**, gồm các ca ring/court/short-road/signals/stopbar CD9, signal plan và mô phỏng D16. Log: `base/traffic-tests.log`, `after/traffic-tests.log`; lượt cuối ở `after/traffic-final.log`.

Observer có sẵn `tools/qa/traffic_cd9_motion.mjs`, seed loader CD8 mà CD9 dùng, chạy seed **314159**, tâm **53,-459**, TIER 1/3, **120 giây mô phỏng**, bước 0,05 s. JSON kết quả giống hoàn toàn: 1.094/1.921 sự kiện được observer ghi ở T1/T3, mọi count/event/pose giữ nguyên (các sự kiện này đã có ở mốc; không diễn giải chúng là lỗi A17). `motion-comparison.json` và các tệp gzip `base/motion-t*.json.gz`, `after/motion-t*.json.gz`.

Bản observer ngoài repo thêm SHA-256 của các trường pose của **mọi agent ở mỗi bước**, gồm walker: 2.400 bước/tier. Nguồn base riêng đã so từng tệp JS với blob Git mốc. Chỉ bỏ trường đường dẫn nguồn khi so JSON; digest:

| Tier | Digest pose trước = sau |
|---|---|
| 1 | `398fe6251c49f7e9b4d4de527d61c9013aec709d34f16ce53c46a58049d931e4` |
| 3 | `8310b6639032d2f17920dd384e52484d2f202f8794568b0fe937fd2969a33ee1` |

`state-observer.mjs`, `state-comparison-final.json`, `base/state-t*.json.gz`, `after/state-final-t*.json.gz` lưu được cả công cụ và dữ liệu thô. Không đo hay suy ra hiệu năng từ thời gian chạy hộp.

## Ảnh và draw call

Đã chạy `/opt/box/game-shot.mjs` nguyên bản trên mốc (`game/base-t1-day/summary.json`). Ma trận dùng bản mở rộng **ngoài repo** `audit-shot.mjs`, giữ luồng vào game, chọn giới tính, kiểm pageerror/request/GLB và ảnh không trống của game-shot. Camera lấy từ `ref/world_shots.mjs`: teleport 53,-459, chọn xe thực gần nhất; mọi xe được chụp cuối đều nằm trong khoảng 10–130 m của script kiểm toán (`searchRadius` và `selectionDistance` của T3 ghi trong metadata); theo xe với back=6, side=3,2, eye=2,2, look=0,9, FOV=50. Phố dùng node gần 53,-459, eye=1,7, look=2,4, FOV=62; chọn trong hai hướng fwd/back của script kiểm toán theo số xe thực đang nhìn thấy (score lưu trong metadata). Metadata lưu vị trí, hướng và loại xe thực.

Để so đúng cùng trạng thái: dừng rAF trong trang QA sau khi cập nhật LOD, giữ camera/ánh sáng/instance matrices/culling bounds; thay riêng buffer 21 mesh xe gần (traffic và props) giữa blob mốc và A17. Giữ vật liệu và thuộc tính instance. Đếm ba lần render và lấy trung vị; T3 gồm cả đường hậu kỳ. Bộ phố đông cuối và T3 chụp lại lấy mẫu trước/sau trong cùng một lượt JavaScript; xác nhận dấu cấu trúc scene không đổi quanh cả hai PNG, tự thử lại nếu asset nền vừa thêm mesh (lưu `attempts` và `sceneStamp`). Đây là số lệnh của cảnh đối chứng, **không phải phép đo hiệu năng GPU**.

**Giới hạn và xử lý của hộp:** mặt nước toàn cục `scene.water` che đường khô trong công cụ chụp của hộp, cả mốc và A17; ray thấy đường y=2,126 ở phía trước nước y≈0,04. `debug-now.png`/`debug-water-off.png`, `cdp-probe.json` và hai lượt `audit/t1-day*` giữ bằng chứng. Ảnh đối chiếu cuối ẩn riêng mesh nước ở cả hai phía; không sửa nguồn nước/thế giới, không dùng ảnh bị che để chấm xe. Hộp chỉ có lite GLB; T3 giữ shader/đèn/post thật của T3, đọc file lite tương ứng cho URL full thiếu (GLB, âm thanh, horizon PNG/bin.gz), danh sách trong `boxLiteAssets` của từng summary. Không có bản sao asset trong patch.

Lượt T3 thử ban đầu có 12 request lỗi audio/horizon full vì hộp chỉ cấp lite; log được giữ ở lượt trước sửa công cụ. Bản mở rộng tiếp theo còn bỏ sót bin.gz của worker horizon; summary/ảnh gốc nằm ở `audit-without-horizon-map/t3-day/`. Bản cuối ánh xạ mọi URL full thiếu sang đúng tệp lite có sẵn, gồm cả tile gzip; không thay nội dung asset. Lượt T3 đêm đầu tiên sau khi bổ sung horizon chưa có xe trong khoảng camera vì chờ cố định theo thời gian CPU; công cụ cuối chờ agent thực xuất hiện qua rAF trước khi chọn xe, log lỗi cũ giữ ở `audit-before-ready-wait/`. Lượt phố đông đầu còn dùng số ảnh kỳ vọng của ma trận ba góc (6 thay vì 2), và có cặp draw call 426→435 khi chưa xác nhận cấu trúc scene ổn định; không dùng chúng làm kết quả cuối. `busy-before-stable-pair/` giữ dữ liệu gốc, công cụ cuối sửa số ảnh kỳ vọng và kiểm tra cấu trúc quanh cặp PNG. Một lượt hàng đợi bị kết thúc với mã 143 trước khi chụp xong, đã được chạy lại; dữ liệu dở nằm trong `audit-before-last-retry/`. Chỉ `audit-final/` và `busy-final/` là kết quả cuối.

Ảnh bổ sung `busy-final/` chọn camera sau cụm xe thực đang chạy trong bán kính 230 m quanh 53,-459, ưu tiên nhiều xe trong 30 m trước ống kính. Không dịch chuyển, thêm hoặc sửa agent; metadata lưu lựa chọn và danh sách agent. Cả ảnh kiểm toán và ảnh phố đông dùng cùng cách đối chiếu buffer ở một trạng thái cảnh.

| Cảnh phố kiểm toán | Trung vị mốc (3 khung) | A17 (3 khung) | Lỗi JS / JS-GLB cùng origin |
|---|---:|---:|---|
| T1 day | 241 | 241 | 0 |
| T1 night | 248 | 248 | 0 |
| T3 day | 263 | 263 | 0 |
| T3 night | 280 | 280 | 0 |

| Cảnh phố đông bổ sung | Trung vị mốc (3 khung) | A17 (3 khung) | Lỗi JS / JS-GLB cùng origin |
|---|---:|---:|---|
| T1 day | 438 | 438 | 0 |
| T1 night | 442 | 442 | 0 |
| T3 day | 320 | 320 | 0 |
| T3 night | 311 | 311 | 0 |

Hash SHA-256 của `js/models_kit.js` được ghi vào mọi summary cuối và kết quả suite: `b2912bbaa0ab4763c0623c0ee64c57eec86e4740054e5e64a574eb693a2354ea`. `test-comparison-final.json` ghi 7 tên test lỗi và mã thoát của cả hai nguồn; `state-comparison-final.json` xác nhận lại digest CD9 trên cùng mã cuối.

Danh sách ảnh cuối (mọi đường dẫn dưới `/work/evidence/a17/`):

- `audit-final/t{1,3}-{day,night}/veh_car-{before,after}.png` — 8 ảnh ô tô.
- `audit-final/t{1,3}-{day,night}/veh_bike-{before,after}.png` — 8 ảnh xe máy.
- `audit-final/t{1,3}-{day,night}/street_busy-{before,after}.png` — 8 ảnh phố.
- `busy-final/t{1,3}-{day,night}/street_busy-{before,after}.png` — 8 ảnh phố đông bổ sung.
- `/work/evidence/quality/busy-t{1,3}-{day,night}-before-after.png` — 4 tấm đối chiếu phố đông.
- `turntables-final/{before,after}-t3-{day,night}-{sedan,hatch,suv,mpv,van,truck,scooter,underbone,bigscooter}.png` — 36 tấm, mỗi tấm bốn hướng; trang Three.js riêng dùng chính kitMaterial và thuộc tính kit, ánh sáng sân khấu thủ tục, không texture bên ngoài.
- `/work/evidence/quality/t{1,3}-{day,night}-{veh_car,veh_bike}-reference.png` — 8 tấm cạnh tham chiếu kiểm toán 31/10.
- `/work/evidence/quality/t{1,3}-{day,night}-{veh_car,veh_bike,street_busy}-before-after.png` — 12 tấm cùng cảnh trước/sau.
- `/work/evidence/quality/turntable-{day,night}-{type}.png` — 18 tấm bàn xoay trước/sau.

`turntable.mjs` chứa HTML/Three.js nguyên bản của trang kiểm tra; `compare-images.mjs` ghép ảnh và nhãn, không chỉnh màu hay sửa nội dung xe. PNG tham chiếu chỉ dùng đối chiếu nội bộ trong evidence. Các tấm ghép được nén lại zlib không mất mát để giữ trần bằng chứng; `png-lossless.json` xác nhận dữ liệu scanline giải nén giống từng byte, không chỉnh màu hoặc nội dung ảnh.

## Kiểm thử tổng và lỗi mốc

Các lệnh bắt buộc:

```sh
node --test tests/a17_vehicles.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs
```

A17: **41/41 đạt**. Lượt tổng mốc ban đầu: 834 test, 821 đạt, 7 lỗi, 6 skip. Các lỗi môi trường/tài liệu đã có trước sửa:

| Test | Lý do có bằng chứng trên mốc |
|---|---|
| act_compact:55 | Không có object Git `74050a34` |
| ld_invite:111 | Không có blob lịch sử `4c29ddead…:index.html` |
| ld_queue_frontage | Thiếu gói server `ws` |
| ld_queue_server | Thiếu gói server `ws` |
| preship_fixset:127 | Thiếu `@electric-sql/pglite` |
| tour_overlay_policy:5 | Test ghim Chrome Windows `C:/Program Files/Google/Chrome/Application/chrome.exe` |
| ui3_brand | Thiếu `sharp` |

Lượt đầu (`after/full-tests-initial.log`) có bốn lỗi mới trong assertion normal: test đã kiểm cả đỉnh không được index tham chiếu, gồm cực sphere của người mốc và đỉnh vỏ ca-bin bị khoét. Đã sửa test để chỉ kiểm đỉnh thực sự được vẽ, vẫn kiểm finite trên mọi buffer; 41/41 sau sửa. Log nguyên văn: `base/full-tests.log`, tóm tắt `base/full-summary.json`. Không cài gói, không đổi hoặc skip assertion của các test có sẵn, không sửa ngoài allowlist.

Một lượt tổng chạy cùng Chromium/mô phỏng còn gặp `ld_load` dedup T1: đợi cố định 40 ms, thấy placement 1 thay vì 2. Test/fixture/assets.js/device.js giống từng byte mốc và đường test này không import models_kit. Chạy riêng cả mốc và A17 đều đạt 21/21; 12 lượt case base đạt. Lưu lỗi thật trong `after/full-tests.log`, đối chứng trong `ld-load-source-proof.json`, `base/ld-load-rerun.log`, `after/ld-load-rerun.log`, `base/dedup-repeat.json`. Không kết luận đã tái hiện lỗi này trên base chỉ từ source identity. Hai lượt tổng cuối được chạy nối tiếp sau khi đóng Chromium:

| Nguồn | Test | Đạt | Lỗi | Skip |
|---|---:|---:|---:|---:|
| base | 875 | 862 | 7 | 6 |
| after | 875 | 862 | 7 | 6 |

Base cuối dùng preload ngoài repo `repro-base-register.mjs` để nạp literal blob models_kit mốc; mọi module sản phẩm khác không đổi. Test A17 cũng chạy trên mốc để kiểm hợp đồng. Lượt A17 cuối dùng đúng lệnh bắt buộc, không preload đặc biệt. `base/full-final.log` và `after/full-final.log` giữ đầy đủ lỗi, skip và mã thoát.

## Tự đánh giá hình ảnh

Xe gần đọc rõ phần sơn/kính/cao su và có mép khối hơn ảnh kiểm toán. Bàn xoay cho thấy yên, yếm và vỏ máy bớt phẳng; mâm có khoảng rỗng, ca-bin có cửa kính lùi. Các cụm đèn dùng kênh sáng đêm sẵn có và xe đỗ vẫn theo bit PARKED cũ.

Điểm còn yếu: mảng cửa ô tô vẫn khá phẳng ở ảnh phóng lớn, ngân sách được ưu tiên cho vè/kính/bánh; mâm 12 cạnh và vè xe tải vẫn thấy góc ở ảnh phóng lớn; bạt thùng chưa có nếp vải vì giữ ngân sách 1.014 tam giác. TIER 1 dùng Lambert nên kính chủ yếu đọc bằng độ lùi và chuyển màu, phản xạ ít hơn TIER 3. Ảnh phố 640×360 ít chi tiết hơn tham chiếu 1280×720; người lái/NPC4 hiện tại có thể che thân xe, vì vậy phải xem cùng bàn xoay không người. Không thay dáng người hay hành vi để làm ảnh đẹp hơn. Chưa đánh giá chuyển động/hiệu năng trên GPU thật; hợp đồng LOD xa/rút gọn, kích thước, contact và CD9 đã được kiểm riêng.

## Tệp và kết luận

`git diff --stat 3991e95` chỉ có bốn tệp được phép. Mọi hunk models_kit nằm trong builder xe hoặc helper riêng; các vùng chung/pose/far/material được test SHA-256. Không push, deploy, asset nhị phân hoặc thư viện phụ thuộc trong commit. Bằng chứng `/work/evidence/a17/` và `/work/evidence/quality/`; `final-audit.json` chốt hash nguồn, số mẫu render, lỗi mốc, đủ ảnh đối chiếu, phạm vi tệp và tổng dung lượng ≤50 MB. Kết quả cuối gồm **44 tấm đối chiếu, khoảng 42,5 MB bằng chứng**.

STATUS: GO
