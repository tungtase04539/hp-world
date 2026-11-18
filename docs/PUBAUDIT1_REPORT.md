# PUBAUDIT1 — Kiểm chứng trước PUBLIC 19/11

Base và bản dựng được kiểm: `57cb59fe3c602c21d1eb1fe8c75a18487340520d` (LIVE HOTFIX LINE). Nhánh làm việc: `mac/PUBAUDIT1`. Ngày chạy: 18/11/2026 UTC. Chỉ kiểm chứng; không sửa mã sản phẩm, nội dung game hoặc test. Báo cáo này là tài liệu duy nhất đưa vào commit.

**Kết luận cho chủ dự án:** Chưa nên coi bản dựng này đã sẵn sàng PUBLIC: Điều khoản và Quyền riêng tư mà người mới phải đọc vẫn tự ghi là bản nháp cần chủ dự án duyệt; Điều khoản còn nói phải bổ sung thông tin trước phát hành công khai (B01). Đây là thiếu sót nội dung phát hành đã thấy trong trình duyệt, không phải kết luận pháp lý. Luồng khách mặc định và entry2 vào được phố trên Chrome/Metal và Safari thật; giao dịch, tem và các vòng nghề đã kiểm có dữ liệu phía máy chủ. Tuy vậy, đá cầu trên Safari có thể giữ lỗi từ lúc session chưa sẵn sàng (H02), lối “Thử nghề chụp ảnh” không nhận hợp đồng, chỉ đường tới Linh sai vị trí, và vài màn hiển thị tiến độ/số dư chậm có thể làm người mới tưởng mình không được thưởng. Bộ nhớ Safari tăng trong phép đo, nhưng tiến trình dùng chung và máy thử là Mac; chưa có bằng chứng crash trên iPhone. Các giới hạn kiểm chứng bên dưới cần được giữ nguyên khi quyết định mở cửa.

Gallery: [10 phát hiện ưu tiên + 6 ảnh hoạt động tốt](/Users/macstudio/hp-world-work/jobs-out/PUBAUDIT1/E/owner/index.html). Ảnh gốc từ Chrome dùng Metal hoặc Safari thật, không chỉnh ảnh. Bằng chứng máy đọc được đặt tại `/Users/macstudio/hp-world-work/jobs-out/PUBAUDIT1/E` (gọi tắt là `E/`).

## Phát hiện đã tái hiện

| ID / mức | Vị trí | Cách tái hiện và kết quả thực tế | Sửa tối thiểu đề nghị |
|---|---|---|---|
| **B01 · blocker** | `js/demo_content_online.js:11`, `:19`, `:24`, `:47`; `js/demo.js:148` | Từ landing không có `qa`, mở Điều khoản / Quyền riêng tư; đổi VI/EN. Cả hai hiện “Bản nháp…” / “Draft…”. Điều khoản nói chưa cấu hình liên kết nhóm và thông tin pháp nhân, “phải bổ sung trước phát hành công khai”. Footer **có** `hotro@phocang.app`. `E/terms-browser.json`, `privacy-browser.json`; ảnh 40–41. | Chủ dự án duyệt và hoàn thiện thông tin vận hành, kênh liên hệ và nội dung/version thông báo áp dụng cho bản public; sau đó thay bản nháp. Không chỉ ẩn dòng cảnh báo. |
| **H01 · high** | `js/discover.js:135`; `content/discover/spots.json:202` (`photo-job-opera`) | Đến Anh Phúc (-208,190), bấm E “Thử nghề chụp ảnh”, chụp và lưu ảnh, đóng máy ảnh, mở nghề Thợ ảnh. Hợp đồng vẫn `offered`, nút vẫn “Nhận việc”; không có yêu cầu accept/work và không có tiền nghề. Nội dung hứa “nhận góc chụp” và trả tiền máy chủ. `E/photo-work-gap.json`; ảnh 59. | Cho lối nghề gọi `openJobOffer('photographer')` hoặc truyền brief/hợp đồng hợp lệ vào chế độ ảnh; giữ lối máy ảnh tự do riêng trong app. |
| **H02 · high** | `js/shuttle/ext_c.js:42`; `js/shuttle/index.js:28`, `:32`; `server/src/game/gateway.js:98` | Safari TIER 1, vào bằng khách người lớn qua default entry không QA; tới sân đá cầu (-9,102), mở hoạt động. UI giữ “Chưa mở cho tài khoản này”. Reload → Vào phố lại vẫn lặp: request preload `/v1/shuttle` trả 403 tại 9.010 ms, trước world-started 9.359 ms; sau khi phiên active và `canPlay=true`, `getProgress()` vẫn trả 403 từ cache, không gửi request mới. Server xác nhận bậc 1 mở. `E/safari2-shuttle-fresh.json`, `safari2-shuttle-cached.json`, `safari2-shuttle-server-eligible.json`; ảnh 76–77. Regression đọc trạng thái thật FAIL trên base. | Đợi session gameplay active trước preload; không giữ vĩnh viễn lỗi do session chưa sẵn sàng. Cho phép kiểm lại sau mốc session-ready/reconnect, vẫn giữ kiểm tra tuổi/trạng thái tài khoản ở máy chủ. |
| **M01 · medium** | `content/discover/spots.json:250` (`guide-opera.x/z`); `js/npcs.js:158` | Đứng cạnh Linh thực tế ở (26,120), mở Nhiệm vụ → Trải nghiệm → chỉ đường tới “Thử hướng dẫn khách”. Đích là (10,14), cách Linh khoảng 107 m đường thẳng. `E/guide-stale.json`; ảnh 36. | Lấy tọa độ điểm trải nghiệm từ cùng anchor/NPC đã dựng; đồng bộ điểm chỉ đường và tương tác. |
| **M02 · medium** | `js/ui/hud-pc.js:142` | Mua Đồ dùng 1.000 đ rồi mở Ví: HUD vẫn 214.200 đ trong khi Ví là 213.200 đ. Máy chủ đã trừ đúng; HUD online chỉ đọc lại sau tối đa 60 giây. Tương tự sau nhận tiền nghề. `E/wallet-hud-lag.json`; ảnh 60. | Làm mới HUD khi giao dịch/nhận thưởng thành công bằng sự kiện số dư; giữ kiểm tra chủ tài khoản và polling dự phòng. |
| **M03 · medium** | `js/phone/quests.js:34` và `:37`; `js/tour/stamps.js:16` phát `hp3d:stamp-added` | Trong màn Nhiệm vụ, hoàn thành đóng tem Nhà hát. Thông báo và Sổ tem đã có 1 tem, nhưng thẻ chuyến đi giữ 0/7; đóng/mở lại mới thành 1/7. `E/stamp-stale.json`, `quest-finish.json`; ảnh 22–25. | Cập nhật thẻ khi nhận sự kiện thêm tem; tháo listener khi unmount để không nhân đôi request. |
| **M04 · medium** | `js/dot3q.js:393`–`:403`; `server/src/game/quest3_world.js:284` | Nhận nghề Nhạc công; nút chỉ ghi “Gõ nhịp (2 giây)”. Máy chủ cần 31 nhịp liên tiếp, khoảng cách 2–3 giây. Một khoảng 1.995 ms làm reset chuỗi; UI không có bộ đếm hoặc thông báo reset. Giao việc nhận “Nhiệm vụ tạm nghỉ”. Làm lại 31 nhịp cách khoảng 2,4 giây đã trả 35.200 đ. `E/music-rejected-ui.json`, `music-recovery.json`; ảnh 57–58. | Hiện `beats/31`, hướng dẫn khoảng nhịp, lý do reset và trạng thái hoàn thành; chỉ bật nộp khi đủ. Giữ kiểm tra thời gian phía máy chủ. |
| **M06 · medium** | `js/interior/index.js:215`, `:227`, `:228`, `:231` | Trên Safari, chọn English rồi vào Tạp Hoá. “Back to the street” và “Send” là EN, nhưng Nội thất cho nhà, Nguyên liệu quán, Đồ dùng, Túi sơ cứu và danh sách người chơi vẫn VI. `E/shop-english.json`; ảnh 45. | Chọn `good.en/vi` theo ngôn ngữ và bổ sung cặp dịch cho các nhãn/action còn viết cứng. |
| **M07 · medium** | `js/i18n.js:225`, `:457`; `server/src/social/trust.js:113` | Khách mới mở chat: UI hứa “trong ngày đầu, sau đó có thể gõ chữ”. Payload thực tế đang yêu cầu khoảng 3 ngày; probe `trustFor` với trust cap thật của khách, tuổi tài khoản 30 ngày và 100.000 giây chơi vẫn cho `freeSay=false` vì chưa liên kết. `E/chat-ui-guest.json`, `chat-trust-copy-probe.json`; ảnh 65. | Dùng lý do/thời gian từ trust payload và nói rõ điều kiện liên kết cùng mức tin cậy; không hứa mốc một ngày viết cứng, không nới cổng an toàn. |
| **M05 · low** | `js/entry.js:224` (tương tự `:241`) | Chrome Metal `pointer:coarse`, màn mặc định: chọn tên gợi ý, để trống năm sinh, bấm Chơi. `activeElement` chuyển thành INPUT năm sinh. Luồng entry2 cùng lỗi giữ focus ở nút Chơi. Regression scratch thất bại đúng ở guard này. **Đã xác nhận DOM focus; chưa xác nhận bàn phím iPhone thật tự bật.** `E/focus-regression.json`; ảnh `focus_default.png`, `focus_new.png`. | Áp dụng guard cảm ứng/tiện ích focus dùng chung cho nhánh lỗi, vẫn hiện lỗi và giữ khả năng truy cập bằng bàn phím. |
| **L01 · low** | `js/brand.js:27`–`:28` | Landing public mặc định vẫn ghi “Đang thử kín” / “Closed test”. `E/owner/01_pc_landing.png`, `30_safari_landing.png`. | Đổi cặp copy theo trạng thái mở cửa đã được chủ dự án quyết định. |
| **L02 · low** | `js/map2/index.js:232` | Chọn chỉ đường tới trải nghiệm hướng dẫn khách trong UI tiếng Việt; thẻ địa điểm hiện mã nội bộ `guide`. `E/guide-stale.json`; ảnh 36. | Dùng nhãn VI/EN của `EXPERIENCE_KINDS` thay vì render `destination.kind` thô. |

Không đưa suy đoán, mục campus đã biết hoặc `/status` trên play host vào bảng lỗi. Một lần đường đi tự động vướng cảnh vật được đi vòng bằng điều khiển thường; không đủ để gọi là lỗi kẹt người chơi.

## Môi trường và phạm vi kiểm chứng

- Chrome 157, WebGL 2, ANGLE Metal Renderer **Apple M5 Ultra**, TIER 3; viewport 1920×1080 và 1366×768. `E/gpu-proof.json`.
- Safari **27.2 thật trên macOS**, Apple GPU, TIER 1. Khung 932×430 và 430×932; override `maxTouchPoints=5`, `devicePixelRatio=3` cùng kiểu NQVERIFY2. Đây là proxy bố cục/cảm ứng, không phải thiết bị iOS: UA vẫn Mac, màn hình/hệ điều hành và bàn phím không phải iPhone.
- Mọi lượt GPU chạy qua `node tools/qa/gpulock.mjs run -- …`; không dùng SwiftShader/D3D11. Không chạy đồng thời hai phiên GPU của job.
- Trang chỉ phục vụ tại `127.0.0.1:51886`; game/API/WS tại `127.0.0.1:51888`. PGlite `memory`, `INVITE_REQUIRED=false`, NQ BOARD/LOOK/FLOWERS/CLASSPHOTO bật, NQ ID tắt. `E/local-config.json` ghi cấu hình thực tế. Client mặc định V2 tắt; không dùng `?v2=1` để tăng nội dung được coi là public.
- Luồng vào lần đầu, consent, tên/tuổi, coach và reload được thử không có `?qa=1`. Chỉ thêm QA khi cần tới vị trí hoạt động/shop để tiết kiệm di chuyển; đo đi bộ dùng input thật của game. Tua giờ ngày/đêm là thao tác QA, không phải chờ hết một ngày.
- CAPTCHA và nhà cung cấp danh tính được stub cục bộ; server game, giao dịch và WebSocket là mã thật của commit. Bootstrap/hook đo và helper nằm trong E, được fixture phục vụ riêng; không sửa các tệp sản phẩm đã dựng. Không xác nhận OAuth/CAPTCHA/CDN ngoài Internet. CSP và chặn request ngoài loopback ngăn truy cập production; không gửi request tới `play.phocang.app`.
- Không Docker, không vào các đường dẫn production, không push/deploy/release, không đọc auth home/credential. Không dùng child agent. Không kiểm sâu campus do năm job anh em đang xử lý.

## Kết quả theo luồng người chơi

| Luồng | Kết quả và bằng chứng |
|---|---|
| Landing → Vào phố → tên/tuổi → spawn | PASS cả default và entry2 trên PC, Safari. Consent và giới hạn từ 16 tuổi hiện ở màn vào. Bản dựng vẫn có nhãn thử kín (L01) và policy draft (B01). `pc-first-start.json`, `safari-entry2.json`, ảnh 01–07, 30–33, 42–43. Safari bổ sung năm sinh 2012 bị từ chối, 1998 vào được (`safari2-age-rejected.json`). |
| Coach, nhiệm vụ đầu, đi/chạy | Đã gặp Linh/Toàn, hoàn thành và nhận nhiệm vụ đầu; tem được lưu. Lỗi refresh màn chuyến đi là M03. `first-quest-progress.json`, `quest-finish.json`, ảnh 23–25. |
| VI/EN, reload/resume | Đổi được ngôn ngữ; reload tự nhận lại tài khoản và vị trí/tiến độ. Nội thất còn thiếu EN (M06). `pc-english-reconnect.json`, `reload-resume.json`. |
| Màn dọc, input | Sheet xoay máy hiện và “Vẫn chơi màn hình dọc” hoạt động. Mở các app không tự focus ô nhập. Mô phỏng viewport bị bàn phím chiếm chỗ: tên/năm sinh và tìm bản đồ vẫn trong vùng nhìn. Lượt bổ sung 430×400 quét 14 app/các tab đang có: 21 lượt kiểm tra input/textarea/select; 5 control Nhà nằm trong accordion đóng được mở bằng summary rồi kiểm lại, tất cả nằm trong visualViewport sau scroll. Không kiểm được bàn phím iOS thật; không suy rộng sang form chưa mở/flow bị khóa hoặc mọi máy. `safari2-inputs-expanded.json`. `safari-final-game.json`, ảnh 32, 37–38, 42. |
| Điện thoại | Mở/đóng 15 app: bản đồ, nhiệm vụ, tin nhắn, bạn bè, ví, sổ tem, thiên phú, hội, nhà, quán, hoạt động, ảnh, cài đặt, cẩm nang, tủ đồ. Safari 14 app trong vòng chính, app ảnh riêng có ảnh lưu. `pc-phone-apps.json`, `safari-phone-apps.json`, ảnh 39. |
| Bản đồ | Tìm, chọn kết quả, chỉ đường và phép thử “địa điểm vừa chọn thắng đích cũ” PASS. Linh dùng anchor cũ là M01, nhãn `guide` là L02. `fresh-destination.json`, `map-fresh-select.json`, ảnh 12. |
| Camera | 5 đường: Quang Trung, Nguyễn Đức Cảnh, Trần Phú, Đinh Tiên Hoàng, Phan Chu Trinh. 120 mẫu (8 góc × 3 khoảng × 5), không có tâm camera nằm dưới mái footprint tại mẫu đo. Đây là lấy mẫu, không chứng minh mọi góc phố. `camera-five-streets.json`. Safari wheel zoom chặn ở 3 và 90; Chrome ở 3 và 640 (`pc-zoom.json`). |
| Nội thất, mua đồ, NPC | Safari vào/ra 5 nơi: Bún, Trà chanh, Cà phê, Bánh đa cua, Tạp Hoá; mua bánh mì 2.500 đ và đồ dùng 1.000 đ, ví còn 146.500 đ. Đã nói chuyện Toàn, Linh, Bà Năm, Bác Tư xích lô, thuyền trưởng Hải. `safari-shops.json`, `safari-npcs-purchase.json`. |
| Xe máy | Gọi, lên xe, lái và xuống/đỗ thành công trên Safari; đoạn input 3 giây đi khoảng 10,1 m. `safari-bike.json`, ảnh 47. |
| Nghề và hoạt động | PC hoàn thành cả 5 nghề public Jobs3: Thợ ảnh 29.000 đ, Nhạc công 35.200 đ, Hướng dẫn viên 34.000 đ, Quán cóc 31.000 đ, Shipper 29.000 đ. Nghề chụp ảnh qua menu hoạt động được, nhưng lối Anh Phúc sai là H01. Thả/thu diều, câu được cá, mở quán → mua nguyên liệu → mini-game bánh đa cua → bán NPC (nhận 3.000 đ), đá cầu bậc 1 (5 chạm, 4 Chuẩn, 2 sao, +1.000 đ), cờ vua đi e2e4 → NPC đáp → xin thua. Cờ tướng qua giao diện 2D đi Tốt → NPC đáp → xin thua (`xiangqi-browser.json`); probe server thật bổ sung ván hai người, mua cần và bán cá; nghề port/crane chỉ có test tập trung vì V2 không bật ở entry mặc định. Safari bổ sung câu được cá qua HUD (`safari2-fishing.json`, ảnh 75); thao tác là DOM click/PointerEvent tự động trên Safari, không phải ngón tay iPhone. Đá cầu Safari không vào được vì H02; kết quả PC phía trên không thay cho PASS trên điện thoại. Xe ôm/Taxi/Ngư dân Đồ Sơn ghi Sắp mở; thể dục sáng giới hạn 05:00–07:00, chưa thử trọn vòng buổi sáng. Bằng chứng: `jobs-browser.jsonl`, `guide-browser-route.json`, `quancoc-browser.json`, `shipper-browser.json`, `stall-browser.json`, `fishing-browser.json`, `shuttle-browser.json`, `chess-browser.json`, `kite-browser.json`, `core-probe.json`. |
| Ngày/đêm, thời tiết | Ép giờ 12:00 → 20:24: giá trị night 0→1, đèn đường/cửa hàng hiện sáng. Weather state clear, precipitation=0, live=false; không thấy mưa. `day-night.json`, `safari-final-game.json`, ảnh 50–51 và 74 (Nhà hát sáng). |
| 2 client + 20 bot | Hai browser thấy nhau và 20 bot qua WS thật, mỗi phía thấy 21 peer; tên và avatar xuất hiện. `two-clients-20-bots.json`, ảnh 17, 20. |
| Chat, bạn bè, emote, trẻ vị thành niên | Khách chưa tin cậy không gửi được chat tự do; câu nhanh được nhận. Tạo/nhập mã bạn bè 200; emote tới peer. P2P trade tắt; lệnh GIVE của tài khoản vị thành niên bị từ chối. Rút giới hạn chỉ trên server local xuống 90 giây: có thông báo, đóng WS 4009, vào lại 403 `playtime_over`. `safety-results.json`. |
| Reconnect và hai tab | Ngắt WS rồi nối lại giữ vị trí; reload giữ vị trí/tiến độ; tab thứ hai cùng tài khoản thay phiên cũ, lệch vị trí khoảng 0,025 m. `pc-english-reconnect.json`, `two-tabs.json`. **Chưa kiểm restart toàn bộ process game với dữ liệu bền vững**: fixture được yêu cầu dùng PGlite memory. Spawn/rejoin được bổ sung bằng 5 test tập trung, không thay thế kết luận về restart production. |

## Số đo tải, khung hình và bộ nhớ

Cold cache Safari TIER 1 trên loopback, response body không nén, cache tắt:

| Chỉ số | Giá trị |
|---|---:|
| Từ navigation đến world started | 43.916 ms, gồm 34.595 ms thao tác/điền form |
| Từ bấm Chơi đến world started | **9.321 ms** |
| Static body tải đến world started | **33.361.190 byte = 31,82 MiB; 1.021 response** |
| Snapshot ngay sau đó | 35.966.013 byte = 34,30 MiB; 1.030 response |
| Render đầu tiên theo instrumentation game | 9 ms |

Đối chiếu thêm Chrome TIER 3, default entry 1366×768, context mới: bấm Chơi → world started **10.175 ms**, **45.189.888 byte = 43,10 MiB**, 999 static response (`pc-cold-1366.json`). Đây là số đo cùng lúc một client audit khác đang đi bộ, không phải benchmark máy rảnh.

Nguồn `cold-summary.json`, `safari-cold-transfer.json`, `safari-10min-browser.json`. Không gồm header HTTP, auth/API, nén CDN hoặc mạng Internet. Dist toàn bộ 1.368,8 MB không phải dung lượng tải ban đầu. Các body lớn đầu tiên: N1_Nam 4,46 MB, npc_index 2,03 MB, buildings_real 1,74 MB, Lê Chân 1,49 MB, plan_core_data 1,10 MB.

Phép đo bổ sung Safari TIER 1 theo **khung hình thực sự render**: lấy mẫu khi `renderer.info.render.frame` đổi, đo tổng thời gian CPU gọi `renderer.render` trong từng khoảng; 36,835 giây gồm hai đoạn đi bộ và thời gian chuyển vị trí. GPU Apple thật, 932×430, không có lỗi JS trong lượt này. Thời gian CPU dưới đây là thời gian gửi lệnh render, không phải thời gian thực thi GPU.

| Khu vực | Số khoảng render | Khoảng render p50 / p95 / p99 | Trung bình | CPU submit p50 / p95 / p99 | Khoảng >50 ms |
|---|---:|---:|---:|---:|---:|
| Quảng trường | 575 | **30 / 40 / 41 ms** | 33,37 ms (~30 fps) | 2 / 3 / 3 ms | 0,174% |
| Downtown | 465 | **30 / 41 / 42 ms** | 33,40 ms (~30 fps) | 2 / 3 / 4 ms | 0,215% |

Đỉnh khoảng render là 86 ms ở quảng trường, 75 ms downtown. Nguồn `safari2-render.json`, `safari2-render-summary.json`. Đây vẫn là Safari Mac, không phải benchmark iPhone.

Đo nhịp `requestAnimationFrame` trong lượt Safari 610 giây: **không phải GPU execution time và không phải FPS iPhone**.

| Khu vực TIER 1 | Mẫu | p50 / p95 / p99 | Trung bình | >33,33 ms |
|---|---:|---:|---:|---:|
| Downtown | 39.216 | 10 / 12 / 15 ms | 10,05 ms | 0,074% |
| Quảng trường (x -50..120; z 50..160) | 21.802 | 10 / 13 / 16 ms | 10,07 ms | 0,083% |
| Tổng | 61.018 | 10 / 13 / 16 ms | 10,06 ms | 0,077% |

Footprint Safari, 62 mẫu cách 10 giây từ t=0 đến 610 giây. Dùng `proc_pid_rusage` footprint và `/usr/bin/footprint` cùng phương pháp NQVERIFY2; mỗi loại chọn tiến trình footprint lớn nhất. PID WebContent 70863 và GPU 31179 ổn định trong lượt đo nhưng đã tồn tại trước khi tạo phiên. **Đây là footprint tiến trình WebKit có thể dùng chung trên host, không phải bộ nhớ riêng chắc chắn của tab game.** Lượt đi gồm downtown, quảng trường, Lê Chân và các lần quay lại/đi vòng khi gặp vật cản.

| Footprint (MiB) | Peak | Trung bình 60 s cuối (“steady”) | Slope 60 s cuối, MiB/phút | Slope từ giây 90, MiB/phút |
|---|---:|---:|---:|---:|
| WebContent | 3.112,87 | 3.059,84 | +130,79 | +134,96 |
| GPU | 919,30 | 886,24 | +3,24 | +8,03 |
| Tổng cùng thời điểm | 4.000,77 | 3.946,08 | +134,03 | +143,00 |

“Steady” ở bảng chỉ là cửa sổ trung bình cuối, **chưa đạt plateau**. Lượt phụ 300 giây sau khi dừng bộ ghi frame và xóa mảng mẫu, dùng app/ảnh/màn dọc: tổng 4.128,04→4.400,31 MiB; slope +45,69 MiB/phút (WebContent +40,82; GPU +4,86). Lượt phụ không cùng hành trình, không phải A/B để quy nguyên nhân. Không quan sát crash; chưa có file:line gây tăng nên không gán thành “memory leak” đã xác nhận. Cần đo tab riêng trên thiết bị iPhone thật trước khi quảng bá khả năng chịu tải điện thoại. Dữ liệu: `safari-process.csv`, `safari-footprint.log`, `safari-summary.json`, `safari-no-frame-collector.csv`, `safari-control-summary.json`.

## Lỗi runtime, HTTP và giới hạn phép thử

Không đạt tiêu chí tuyệt đối “mọi log bằng 0” nếu tính cả phản hồi API từ chối và fixture. **Không ghi nhận page error/unhandled rejection do mã sản phẩm trong các luồng đã hoàn thành**; không thấy static asset của bản dựng trả 4xx/5xx. Phân loại toàn bộ lỗi thu được trong `errors-summary.json`:

| Lỗi khác nhau | Số lần / tình huống | Phân loại |
|---|---|---|
| Console “Connecting … violates Content Security Policy” | 7 Chrome chính + 2 regression; worker trạng thái thử connect ra play host nhưng bị CSP chặn trước mạng | Fixture cô lập production; không gửi request tới đích bị cấm |
| Console “Fetch API cannot load … Refused to connect … CSP” | 7 + 2, cùng các lần trên | Thông báo thứ hai của cùng chặn kết nối |
| Console data audio bị CSP từ chối | 6 ở giai đoạn đầu | Header fixture thiếu `media-src data:`; đã bổ sung header cục bộ, không sửa game |
| Console `net::ERR_CONNECTION_REFUSED` | 1 khi thay fixture local lúc chuẩn bị | Harness; không phải lỗi production |
| HTTP 403 `/v1/jobs3/work` và `/v1/jobs3/finish`; console Forbidden | 2 work + 1 finish, tổng 3 console error, nghề nhạc sai khoảng nhịp | Từ chối hợp lệ phía máy chủ; UX cần sửa theo M04 |
| HTTP 409 `/v1/life`; console Conflict | 3 khi thử bàn cờ đang chờ/đổi chỗ trước khi có đối thủ | Thử bị từ chối; lượt cấu hình NPC sau đó đi được 2 ply và kết thúc đúng |
| Unhandled rejection `TypeError: Importing a module script failed.` | 1, Safari: scratch probe nhập nhầm `/js/phone/index.js` | Harness; module đúng là `registry.js`; không phải đường import của sản phẩm |
| HTTP 500 `/__eval` | 3 lỗi probe: bảng `wallets` không có; gọi nhầm `byNetId.get`; đọc `canPlay` khi session đang limbo lúc reload | Harness; sửa cách đọc trạng thái trong scratch, không sửa game |
| HTTP 403 `/v1/shuttle` | Lượt reload có ghi mạng: 1 request preload trước world-started; các lần gọi sau chỉ đọc 403 đã cache | Lỗi sản phẩm H02; số đếm này là lượt có instrument riêng, không phải tổng tuyệt đối mọi request Safari |
| Console `THREE.GLTFLoader: Couldn't load texture blob:…` | 3 blob khác nhau, cùng thời điểm reload Safari2 ở t=703.233 ms | Quan sát lúc rời trang; chưa ánh xạ được blob sang asset hoặc thấy texture hỏng. Lượt reload sạch sau đó không có lỗi JS; không gán nguyên nhân hay gọi là lỗi asset 404 |
| Unhandled rejection `null is not an object (evaluating s.getShuttle().getProgress)` | 1, probe chạy khi reload còn ở landing | Harness; lượt tái hiện H02 sau đó đợi world-started và không có rejection |

27 dòng console error trong controller Chrome, 4 trong regression, 3 dòng GLTFLoader trong hook Safari; các response_error là bản ghi HTTP tương ứng, không cộng thành lỗi console mới. Safari ghi JS `console.error`, error và rejection qua hook; không thu đầy đủ console nội bộ WebKit bằng safaridriver, nên không chứng nhận console engine Safari hoàn toàn trống. Lượt đo bộ nhớ 10 phút và lượt đo render bổ sung không phát sinh lỗi JS.

Mọi 404 đã ghi, gồm cả fixture:

| Path | Referrer đã ghi | Số lần / nguyên nhân |
|---|---|---|
| `/apple-touch-icon-precomposed.png` | Không có | 1, Safari dò icon của trang bọc `__host` |
| `/apple-touch-icon.png` | Không có | 1, cùng trang bọc |
| `/favicon.ico` | `http://127.0.0.1:51886/__host` | 1, trang bọc không khai báo icon |
| `/favicon.ico` | Không có | 1, dò icon mặc định |
| `/js/phone/index.js` | `http://127.0.0.1:51886/` | 1, import nhầm của probe kể trên |

Entry thật khai báo icon dưới `assets/brand/`; không quan sát 404 ở các icon được entry sử dụng. Không kiểm `/status` trên production và không đưa mục đã biết đó thành finding.


## Nội dung, thương hiệu và liên kết ngoài

- Đã đọc copy màn vào, coach/HUD, app điện thoại, nội thất và các nghề được thao tác. Lỗi EN tái hiện là M06, copy giai đoạn phát hành là B01/L01, mã nội bộ là L02 và lời hứa mở chat là M07. Không xác nhận thêm lỗi chính tả tiếng Việt đủ chắc để đưa vào bảng.
- Sweep có giới hạn trong `content/` (425 JSON; 27.637 object có cặp VI/EN) và module liên quan. TODO ở `content/schoolpacks/_template/` cùng metadata thiếu EN không được coi là text người mới nhìn thấy. Không thấy QA button/debug overlay trong các lượt vào không QA; ảnh QA dùng cho staging được ghi riêng.
- Theo yêu cầu liệt kê tên thương hiệu có thật, **có** các tên nhà cung cấp/nguồn sau trong UI: `Google` — `js/brand.js:59` (`brandIdpLabel`), `js/entry.js:194` (guest note); `Supabase`, `Google`, `Cloudflare`, `Turnstile` — `js/demo_content_online.js:23` (`COPY.vi.privacyBody[1]`, có cặp EN); `OpenStreetMap`, `Overture Maps Foundation` — `js/map2/index.js:336` (`map2Attribution`). Đây là các tên đã thấy ở màn đăng nhập/chính sách/attribution, không phải biển hiệu quán. Không thể báo PASS cho tiêu chí tuyệt đối “không có bất kỳ tên thương hiệu nào”; chủ dự án cần xác định ngoại lệ cho nhà cung cấp và ghi công, không xóa attribution một cách máy móc.
- `content/tour/facts.json` có `facts[*].source.label/url` VnExpress/Wikipedia; `js/tour/stamps.js:67` tạo link nguồn mở tab mới với `noopener noreferrer`. Inventory 12 link nguồn nằm trong `external-links.json`. Link ngoài khác: OAuth Google, trang trạng thái `status.phocang.app`, `mailto:hotro@phocang.app`. Không mở các đích ngoài để giữ kiểm thử local và tránh production.
- Không nhận thấy tên cửa hàng thương mại thật trên 5 đường/màn đã xem; phép quét text không thay thế OCR toàn bộ texture. Trang terms/privacy/download và cẩm nang truy cập được ở local; chỉ xác nhận khả năng mở và nội dung hiển thị, không đánh giá tuân thủ pháp luật.

## Lệnh, kiểm tra và bàn giao

Dựng đúng commit bằng lệnh được giao:

```sh
HPW_NO_DEPLOY=1 HPW_WRANGLER=false timeout 600 node tools/deploy_pages.mjs \
  --project phocang --commit HEAD --dry-run \
  --out /Users/macstudio/hp-world-work/jobs-out/PUBAUDIT1/E/dist
```

Dist dựng xong 4.594 tệp, 1.368,8 MB, commit 57cb59f. Toàn lệnh exit 2 ở bước kiểm tra Cloudflare qua executable `false` đã chủ động cấu hình; **không đăng nhập và không deploy**. `E/build.log` ghi cả bản dựng thành công và cảnh báo của dry-run.

```text
TEST_SELECT SKIPPED — ORCHESTRATOR 18/11 yêu cầu verification-only, cấm selector 53 phút và full suite.
```

Không chạy selector/full suite; chỉ chạy các test hiện có theo tên/path hẹp với timeout, concurrency=1, `--import ./tests/net/register.mjs`:

| Nhóm | Kết quả |
|---|---|
| Jobs4 food/service/port, pattern `real offer/accept/finish\|online all six offer\|online start requires` | 8/8 PASS, 4,31 s — `jobs-focused.tap` |
| Port, pattern `real log → per-round ledger\|live crane uses real` | 2/2 PASS, 3,93 s — `port-focused.tap` |
| Jobs3, pattern `D3-12: actual world bridge` | 1/1 PASS, 1,29 s; 5 nghề public, chống trả hai lần — `jobs3-focused.tap` |
| `nqqa2_campus_spawn.test.js` + `quest3_spawn.test.js` | 5/5 PASS, 1,86 s — `spawn-focused.tap` |

Tổng **16/16 test tập trung PASS**. Probe Node `core-probe.mjs` và `safety.mjs` dùng app/server thật với account giả, có timeout và exit 0; không phải full suite.

Regression mới yêu cầu fails-on-base đặt **chỉ trong E/**: `focus-regression.mjs`, chạy Chrome/Metal dưới gpulock. Base = HEAD của bản được thử. Nó kiểm default và entry2 trên pointer coarse, và cố ý FAIL ở `entry2=false` vì activeElement là INPUT thay vì giữ ngoài ô nhập. `focus-regression.json` giữ kết quả hai biến thể. Đây là bằng chứng lỗi M05 trên base, không sửa assertion để làm xanh. Không tạo/sửa test trong repository.

Regression bổ sung cho H02: `E/shuttle-readiness-regression.py`, chạy trong phiên Safari thật đang giữ gpulock. Điều kiện đầu vào PASS (`live=true`, `eligible=true`, `limited=false`); assertion yêu cầu client mở được bậc thang **FAIL** vì client trả `not_eligible` đã cache. `shuttle-readiness-regression.log/json` giữ kết quả. Lượt reload sạch ghi 403 trước world-started trong `safari2-shuttle-fresh.json`, không có lỗi JS; đây là lỗi runtime của base, không phải lỗi môi trường Mac.

## Test oracles updated

Không có. Không sửa assertion, fixture hoặc test ngoài WRITE_SET.

## Incidental

Không có. Không thay census/registry, package, config dùng chung hoặc KNOWLEDGE. Không phát sinh sửa mã để làm audit xanh.

## Bàn giao và dọn phiên

Thời gian làm việc khoảng 15:19–17:06 UTC ngày 18/11 (22:19 ngày 18/11 đến 00:06 ngày 19/11 giờ Việt Nam), khoảng 107 phút. Kết quả: **12 phát hiện — 1 blocker, 2 high, 6 medium, 3 low**. Gallery chứa đúng 10 phát hiện ưu tiên và 6 ảnh hoạt động tốt; kiểm lại trong Safari thật: 16 ảnh tải thành công, không tràn ngang (`gallery-check-native.json`). 48 liên kết/tệp cục bộ của gallery đều tồn tại.

Ba bản báo cáo có nội dung giống hệt:

- `docs/PUBAUDIT1_REPORT.md` trong worktree, là tệp duy nhất commit.
- `/Users/macstudio/hp-world-work/jobs-out/PUBAUDIT1/E/PUBAUDIT1_REPORT.md`.
- `/Users/macstudio/hp-world-work/jobs-out/PUBAUDIT1/PUBAUDIT1_REPORT.md`.

Đã đóng Chrome, Safari WebDriver và các server loopback của job; tiến trình controller/service hoàn tất. Chỉ safaridriver con do job tạo được terminate sau khi xác minh parent và cwd. Đã xóa thư mục tạm riêng `/Users/macstudio/hp-world-work/tmp/PUBAUDIT1`; giữ E làm bằng chứng, không đưa E vào Git. `cleanup.json` ghi kết quả. Không thay đổi mã game/test, không push/deploy/release.

STATUS: NO-GO: B01 — Điều khoản/Quyền riêng tư public vẫn là bản nháp và tự ghi thiếu thông tin phải hoàn thiện trước phát hành.
