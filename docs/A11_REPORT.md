# A11 — ngân sách địa danh và dựng nền

Bản giao hộp được người giao xác định là `tonghop 3df64070`; lịch sử Git trong hộp chỉ có snapshot `397b04b`. Không có object `3df64070`, nên mọi phép A/B và `git diff` dùng snapshot bất biến `397b04b` này. Không sửa ảnh chân dung Nhà hát, `LM_REPLACES`, `kit.js`, `world.js` hay `main.js`.

## Ngân sách (tam giác / draw calls thực)

Checker đếm mọi mesh, kể cả vật liệu `flat`, không giảm số call bằng giả định sẽ merge. Băng rôn Nhà hát có 8 tam giác: trừ chúng khi áp trần riêng Nhà hát, vẫn cộng vào tổng 14 module. Đo bằng cùng checker hiện tại trên bản trước và sau.

| Module | TIER 3 trước | TIER 3 sau | TIER 1 trước | TIER 1 sau |
|---|---:|---:|---:|---:|
| baotang | 36,433 / 5 | 36,433 / 5 | 11,209 / 6 | 11,209 / 6 |
| dennghe | 17,146 / 7 | 17,146 / 7 | 8,546 / 7 | 8,546 / 7 |
| dentamky | 12,002 / 6 | 12,002 / 6 | 6,195 / 6 | 6,195 / 6 |
| dinhhk | 22,811 / 7 | 22,811 / 7 | 7,965 / 7 | 7,965 / 7 |
| lechan | 23,524 / 5 | 23,524 / 5 | 12,464 / 5 | 12,464 / 5 |
| quanhoa | 28,420 / 5 | 6,832 / 6 | 13,046 / 5 | 3,846 / 6 |
| thptnq | 41,525 / 6 | 15,583 / 6 | 16,675 / 6 | 8,950 / 6 |
| trienlam | 21,390 / 6 | 21,390 / 6 | 7,404 / 6 | 7,404 / 6 |
| nhatho | 33,509 / 7 | 33,509 / 7 | 13,577 / 7 | 13,577 / 7 |
| buudien | 13,870 / 6 | 13,870 / 6 | 7,029 / 6 | 7,029 / 6 |
| ga | 23,030 / 6 | 11,026 / 6 | 12,790 / 6 | 6,352 / 6 |
| chuahang | 59,204 / 6 | 59,204 / 6 | 17,179 / 6 | 17,179 / 6 |
| nhnn | 68,359 / 6 | 15,409 / 5 | 21,779 / 7 | 11,333 / 5 |
| nhahat | 22,646 / 8 | 11,162 / 9 | 15,098 / 8 | 7,006 / 9 |
| **Tổng** | **423.869 / 86 calls** | **299.901 / 87 calls** | **170.956 / 88 calls** | **129.055 / 88 calls** |

Trần tổng TIER 3/1: **300.000 / 130.000**. Trần riêng: NHNN **45.000 / 16.000, 5 calls**; THPT **25.000 / 9.000, 6 calls**; Quán Hoa **10.000 / 4.000, 6 calls**; Nhà hát **24.000 / 9.000, 9 calls**; Ga **24.000 / 13.000, 6 calls**. Nhà hát lite còn **6.998 tam giác** khi trừ 8 tam giác banner A10. Các module khác có trần **60.000 / 20.000, 7 calls**. Calls không giảm đồng loạt: Quán Hoa thêm vật liệu hoa và Nhà hát thêm cutout; cả hai được đếm thực, không giả định merge.

Cầu Hoàng Văn Thụ: **58.326 tam giác, 5 calls** ở cả hai tier, chỉ làm mốc đối chiếu, không tính vào tổng LM.

Bản nền không đạt trần NHNN, THPT, Quán Hoa, Opera lite và tổng. Bằng chứng: `a11/base-hard-budgets.json`, `a11/base-hard-budgets.log`; checker mới chạy với `--root /tmp/a11-base` (mã nguồn trích từ Git snapshot), exit 1. Bản sau: `a11/budget-pass.json`, `a11/budget-final-run.log`, exit 0.

## Hình học và vật liệu

- NHNN: atlas canvas cho con tiện, chớp, khung, răng phào, sắt và chữ; giữ cột, tay vịn và gờ chính nổi. Đúng 5 mesh ở cả hai tier.
- THPT: chớp trong bản nền đã là canvas; tối ưu card hai mặt, chi tiết áp tường và atlas cổng, không dựng lại từng lá chớp. Hai biển dùng chung atlas/material được nối buffer để giữ 6 calls.
- Quán Hoa: giữ năm quán, 16 ô, vị trí cây/hàng; cánh hoa canvas trên card chéo, mặt lát canvas, giảm phân đoạn mái. Giá gỗ mảnh nối vào buffer gỗ thân quán, giữ toàn bộ đỉnh và còn hiện khi quán ở xa.
- Nhà hát: giữ nguyên khối chân dung/material/URL; nguồn ảnh gốc được chú thích là ngoài repo. Giảm con tiện/phào nhỏ, không sửa banner của A10.
- Ga: biển canvas lite 1024×128 được giữ trong bộ nhớ module, không vẽ lại mỗi build. Tiện ích mặt đứng dùng chung đặt tại `ga.js` để không sửa `kit.js`.

## Dựng nền, cache và tương thích

Hai địa danh gần điểm vào thật được tessellate trong worker và xuất geometry trước khi world trả về. Metadata (va chạm, cây, biển, vị trí bệ tượng) của cả 14 module được cài sớm để giữ thứ tự dựng world. `layout` giữ metadata; `Object.keys(built)` chỉ đếm geometry đã xuất. Sau `hp3d:boot-ready`, các module còn lại dựng trong worker và xuất từng buffer/texture bằng idle scheduler 8 ms, có timeout chống starvation và `setTimeout` dự phòng. Mặc định dùng 6 ms và chừa 2 ms cho thao tác cuối. Mesh mới trong tầm camera hiện dần 220 ms theo cubic-bezier(.2,.8,.2,1); TIER 0/reduced-motion 120 ms opacity, không di chuyển/scaling. Mesh muộn được nối lại far-hide và đèn Lê Chân. Giữ depthWrite của vật liệu gốc trong khi fade để tường sau trong cùng mesh không che card mặt tiền; lỗi này được phát hiện qua ảnh giữa hiệu ứng và có hồi quy riêng.

Worker tạo ImageBitmap, áp đúng flipY/premultiply rồi chuyển quyền sở hữu; main thread chỉ gắn texture, không chép atlas lớn. Nếu API bitmap không dùng được, canvas khôi phục theo dải ≤64 KiB/lần. Worker nạp đúng ba subset Be Vietnam Pro 700 từ CSS hiện có trước khi vẽ banner; không sửa mã banner A10. Điều này sửa lỗi worker canvas tự dùng phông dự phòng ở bản thử đầu.

IndexedDB `hp3d-lmcache`, schema 1: hash SHA-256 của source/dependencies, codec, CSS/font bytes + TIER + ngữ cảnh đặt module. Manifest đổi xóa bản cũ trong một transaction. Cache hỏng/không quyền/hết quota dựng lại trong worker. Nếu môi trường không có Worker/OffscreenCanvas hoặc khởi tạo worker bị từ chối, đường dự phòng dựng đồng bộ và đánh dấu `lmProc.fallback=true`; đường này không bảo đảm latency worker.

## Kiểm chứng điều phối và cache

- Ba spawn trong test dùng dữ liệu thật: mặc định (15,80) → `quanhoa,nhahat`; Bưu điện (−13.7,−699.2) → `buudien,nhnn`; Ga (577.6,148.9) → `ga,nhahat`. Cả ba giữ đủ đúng 14 tên module gốc sau khi idle xong.
- Trong các matrix game TIER 1 và 3, `builtAtReady` chỉ có `quanhoa,nhahat`; cuối lượt đều `complete=true`, `pending=0`, 14 module, `fallback=false`, 0 pageerror. Lượt sửa font/bitmap xác minh toàn bộ module tại `a11/opera-final/summary.json`, max 0,8 / 4,8 ms (TIER 1/3), không vượt 8 ms. Lượt cuối sau sửa fade được lưu riêng ở `a11/fade-final/summary.json`.
- Các lượt trung gian giữ nguyên dấu vết lỗi: khôi phục atlas nguyên tấm từng vượt **9,2 ms**; chỉ chia dải canvas vẫn có lần vượt **65,4 ms / 61,4 ms** sau ready (TIER 1/3). Đó là lý do chuyển ImageBitmap trong worker. Không xóa/cắt số đo vượt; `slices.slow` ghi duration, bước lớn nhất và nhãn. Lượt cuối sau sửa fade dựng đủ 14 module ở mỗi tier: **31 lát/tier, max 2,7 ms ở TIER 1 và 2,4 ms ở TIER 3, 0 lát vượt 8 ms**, 0 pageerror, 0 worker/bitmap fallback (`a11/fade-final/summary.json`). Hai lượt phone cuối: max **6,5 / 1,7 ms**, 0 vượt; TIER 0/reduced-motion ở boot: max **2,0 ms**, 0 vượt. Đây là quan sát trong hộp, không phải bảo đảm wall-clock trên mọi thiết bị; fake-clock kiểm trần của chính bộ điều phối.
- Cache Chromium: cold **14 build / 0 hit**; warm **14/14 hit**, toàn bộ buffer hình học/pixel có SHA-256 bằng cold; thay source trong HTTP response làm clear manifest, đổi mọi khóa và dựng lại; IndexedDB bị từ chối vẫn dựng đủ **14/14**, ghi lỗi và không dùng fallback đồng bộ. Các lần đều nạp đủ ba font, 0 bitmap fallback. `a11/cache-browser.json` giữ kết quả; lỗi quota/corrupt còn được kiểm ở Node.
- So render WebGL của bitmap Opera với canvas gốc ở mẫu **32×16**: `maxDelta=0`, `meanDelta=0`; kiểm cả chiều ảnh và màu sau chuyển bitmap. Test Node kiểm byte-for-byte fallback canvas có hàng cuối lẻ, và bitmap được đóng khi bỏ bản trùng/dispose.
- Cache kiểm schema, source, cấu trúc/độ dài/index/pháp tuyến hữu hạn của buffer, vật liệu, sphere và tổng tam giác; cache rỗng/hỏng không được xuất thành công trình thiếu. Không dùng worker khi trình duyệt từ chối tạo worker; ghi rõ fallback đồng bộ.

## Kiểm thử và phạm vi

`node --test tests/a11_lm_budget.test.mjs`: **16/16 đạt** (ngân sách, ba spawn, fake clock ≤8 ms, timeout/timer fallback, source/TIER/context hash, IndexedDB lỗi, canvas ga, fade/material lifecycle, worker bị chặn, copy atlas từng dải, font thật và chuyển bitmap). Log trước sửa fade `a11/a11-tests.log`; lượt mã cuối ở `a11/a11-tests-final-run.log`.

`node tools/lm_check.mjs`: **đạt cả TIER 3/1**. TIER 0 cũng đạt 129.055 / 130.000. Tổng TIER 3 chỉ còn **99 tam giác dự phòng**; khi gộp A10 hoặc thay kit phải chạy lại checker, không tăng trần để che lỗi.

Bộ lệnh `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs`: bản nền **742 tests, 725 pass, 15 fail, 2 skip**; bản cuối **758 tests, 741 pass, 15 fail, 2 skip** (exit 1 ở cả hai). Hai tập tên lỗi bằng nhau, **0 lỗi mới**. Bằng chứng `a11/base-tests.log`, `a11/full-tests-final-run.log`, `a11/test-comparison.json`. Không cài thêm dependency trong hộp. Mỗi lỗi dưới đây hiện trong cả hai log:

| Test thất bại | Nguyên nhân có sẵn trên base |
|---|---|
| `activities retain actual state counts and every authored coach key` | Git snapshot thiếu object `74050a34` |
| `Esc and forced room/home closure release only dialogue ducking, cancel speech, and skip completion` | DOM fixture thiếu `dots.append` |
| `phone contact, call and quest labels have EN paths` | Assertion chuỗi quest EN cũ |
| `front door pictures and OG art match approved provenance` | Đường dẫn fixture `assets/brand/ui3-out/hero-` không tồn tại |
| `invitation uses the site mode and preserves legal, age, identity and boot hooks` | Regex không khớp entry hiện tại |
| `first page code transfer delta stays under 10 KiB and art references have provenance` | Thiếu object Git `4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481` |
| `tests/ld_queue_frontage.test.mjs` | Thiếu dependency `ws` ở server |
| `tests/ld_queue_server.test.mjs` | Thiếu dependency `ws` ở server |
| `dialogue adds a social line, keeps original story lines, language and completion action` | DOM fixture thiếu `dots.append` |
| `rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice` | Thiếu `@electric-sql/pglite` |
| `rollback executes recovery in order when cleanup succeeds (all production calls stubbed)` | Assertion subprocess status `null !== 0` trên fixture hiện có |
| `rollback executes recovery in order when cleanup fails (all production calls stubbed)` | Cùng lỗi subprocess fixture |
| `save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock` | Fixture cứng đường dẫn Chrome Windows |
| `tests/ui3_brand.test.mjs` | Thiếu `sharp` |
| `tests/wave7_atlas.test.mjs` | Canvas fixture trả `getImageData()` undefined |

`a11/scope-proof.json` xác minh chỉ 13 tệp trong danh sách được phép, hai bảng registry và khối chân dung/ảnh chân dung nguyên vẹn. `git diff --stat 3df64070` không chạy được vì hộp không có object đó (`a11/requested-base-ref.log`); diff với snapshot giao thực tế `397b04b` ở `a11/actual-base-diff.log`. Commit checkpoint `254540c` lúc 20:13 UTC, sớm hơn mốc 75 phút (20:38:51 UTC).

## Main thread trước ready (chỉ số tham khảo trong hộp)

Hồ sơ **390×844, isMobile=true, hasTouch=true, qaTier=1**, context mới cho mỗi lượt; thứ tự **ABBA**. `PerformanceObserver(longtask)` thu từ navigation; lấy hợp các khoảng `performance.measure` đồng bộ của `js/lm`, giao với long tasks trước sự kiện thật `hp3d:boot-ready` (không cộng trùng, không tính thời gian await worker). Baseline chỉ được chèn mark/measure ở `js/lm/index.js` trong HTTP response của harness, không sửa snapshot. Đo cả thời điểm `__hp`/hpReady và boot-ready; không lấy toàn bộ long task của thế giới gán cho LM.

| Lượt | LM đồng bộ (ms) | Giao LM × long task (ms) | hpReady (ms) | boot-ready (ms) |
|---|---:|---:|---:|---:|
| A1 base | 1.710,8 | 1.710,8 | 38.400,9 | 38.626,0 |
| B1 sau | 36,7 | 0,2 | 29.349,3 | 29.558,6 |
| B2 sau | 31,1 | 0,0 | 29.480,4 | 35.044,1 |
| A2 base | 1.666,4 | 1.666,4 | 37.382,0 | 37.649,3 |

Trung bình phần LM giao long task: **1.688,60 → 0,10 ms**, giảm **1.688,50 ms**. LM đồng bộ sau trung bình **33,9 ms**. B1/B2 chỉ xuất hai module trước ready, không worker fallback, không pageerror. `__hp.tier=1`; `__hp.gpu` trong cả bốn lượt: `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`. Bằng chứng: `a11/final-phone-timings.json`, các thư mục `final-phone-A1`, `final-phone-B1`, `final-phone-B2`, `final-phone-A2` và harness `a11/capture.mjs`.

Đây là số đo main thread chỉ định trong nhiệm vụ, **không phải chứng nhận đạt −1,2 s trên điện thoại thật**. CPU SwiftShader có tải render rất lớn; không diễn giải FPS/thời gian khung hay chênh tổng boot thành lợi ích GPU. A22 cần đo lại trên host/thiết bị thật. Source hash worker B1/B2: `1787eca096ab7b060b895e5db2f0f5a43bc2d2dbb3dc9c7a8faace231ed5e1a5` (cùng nguồn với `fade-final`, sau sửa depthWrite, tại cùng origin). Vòng ABBA trước sửa fade vẫn giữ ở `a11/phone-timings.json` (giảm 1.844,4 ms); không trộn hai phiên bản để chọn số đẹp hơn.

## Ảnh đối chiếu và giới hạn môi trường

Ảnh thô và JSON nằm trong `/work/evidence/a11/`; bảng cạnh nhau nằm trong `/work/evidence/quality/`. `quality/index.json` ghi từng nguồn và cách lấy mẫu; các ảnh steady của matrix giữ nguồn chụp trong JSON, Opera được thay bằng lượt font/bitmap cuối, fade có lượt riêng sau sửa depthWrite; không sửa pixel game để che lỗi. Viewport game 640×360, chặn service worker, chỉ một Chromium mỗi lúc.

| Bộ ảnh | Nội dung |
|---|---|
| `base-views/`, `final-views/` | Mỗi bộ 20 PNG: `t{1,3}_{day,night}__proc_lm_{nhnn,thptnq,quanhoa,opera,station_bldg}.png`; camera theo `shotList()` của audit |
| `base-close/`, `final-close/` | Mỗi bộ 24 PNG: năm địa danh trên và góc `thptnq_louvres`, hai tier × ngày/đêm |
| `quality/play_*.png` | 20 bảng 1440×296: trước / sau / audit tham chiếu chỉ đọc; mỗi cột lấy mẫu diện tích xuống 480×270 |
| `quality/close_*.png` | 24 bảng 1280×386: trước / sau ở góc cận, giữ 640×360 mỗi cột |
| `opera-final/` | Lượt cuối chụp lại Opera với font/bitmap chính xác; thay tám ảnh Opera trong hai bộ final, giữ provenance ở `replacements` |
| `fade-final/fade_t{1,3}_*.png`, `quality/fade_nhnn.png`, `quality/fade_depth_fix.png` | `publishLandmark` thật ở cả hai tier, RAF kiểm soát 0/110/220 ms: opacity 0 / 0,946 / 1; trả đúng material gốc, hết callback. Bảng riêng ghi lỗi tường phủ cửa trước/sau sửa depthWrite |
| `shots/final-t1-day/`, `shots/final-t1-night/` | `/opt/box/game-shot.mjs`: exit 0, vào game, 0 pageerror, 0 request JS/GLB hỏng |
| `shots/base-t3-day/`, `shots/final-t3-day/` | Cùng helper chính thức, cả hai exit 1 vì thiếu asset full; 0 pageerror, 0 request JS hỏng |

Helper chính thức được dùng để kiểm vào game; matrix camera audit và ảnh cận dùng `a11/capture.mjs` để tái lập đúng camera. TIER 3 chính thức ở cả nền và sau thiếu cùng ba GLB `/assets/lechan.glb`, `/assets/N1_Nam.glb`, `/assets/flowerbed_a.glb` (cùng lỗi âm thanh/horizon). Hộp chỉ được cấp bundle lite. Harness matrix ánh xạ **chỉ GLB full bị thiếu sang bản lite đã cấp**, ghi từng URL trong `assetFallbacks`; không sửa asset/repo. Vì vậy bằng chứng kiểm hình học procedural TIER 3, **không chứng minh asset GLB full**. `a11/official-shot-comparison.json` đối chiếu nguyên nhân thất bại. Ảnh fade là kiểm chức năng/khung trạng thái, không phải đo độ mượt SwiftShader.

Tự phê bình hình ảnh: nhịp cửa/con tiện NHNN, chớp THPT, mái/ô Quán Hoa, bậc/cột Nhà hát và biển Ga còn đọc được ở khoảng chơi; ảnh cận cho thấy gờ/tay vịn có thể tích quanh card. Hoa Quán Hoa có cụm cánh rõ hơn vòng đa giác cũ. Card mất parallax của chi tiết nhỏ khi nhìn sát/góc xiên; TIER thấp giảm phân đoạn cong. So với tham chiếu HVT, công trình cũ vẫn kém độ phong phú ánh sáng đêm, nhất là NHNN. Cây che THPT/Quán Hoa/Ga và lá cờ lớn che góc audit Opera có ở cả nền/tham chiếu, nên thêm góc cận. Một số mặt đường/đất trong hộp khác host ở cả nền và sau; không dùng chúng để kết luận thay đổi LM. Chân dung, tỷ lệ chính và chữ Opera giữ nguyên; không thêm ảnh nguồn ngoài.

Bằng chứng cuối: **46 bảng đối chiếu**, đủ **88 ảnh gốc** trong bốn matrix, ảnh fade và helper riêng; tổng khoảng **47,9 MB**, dưới trần **50.000.000 byte** trước nén. `a11/evidence-inventory.json` ghi đường dẫn, dung lượng và SHA-256, cùng hash tham chiếu chỉ đọc. Các bản PNG trùng được loại sau khi so byte/hash (`a11/evidence-cleanup.json`); mọi log lỗi và số đo trung gian được giữ. Thu nhỏ chỉ áp dụng bảng toàn cảnh, không áp dụng ảnh game gốc hay bảng cận. Kiểm cuối `a11/final-review.py` và phạm vi `a11/scope-proof.py` đều đạt.

STATUS: GO
