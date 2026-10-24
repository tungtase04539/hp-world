# ENV5 — SFX ai33, 24/10/2026

**Kiểm lại lúc 06:51 UTC:** thêm hai probe còi nguồn 0,5s, yêu cầu lần lượt `eleven_text_to_sound_v2` và `eleven_text_to_sound_v3`. Cả hai đều kết thúc `error_message=sound_effect_error`, `audio_url=null`, phí 50 credit/task. ID: `4631c41f-c8db-43a9-8826-b9aece33c450`, `a3dcda8e-c4fe-44f7-b683-9be8322d0690`. Gross kiểm lại 100; cộng ba SFX cũ là **250/30.000, còn 29.750**. Sáu nền lỗi ở pilot cũ giữ riêng trong sổ chung, không cộng nhầm thành phí mới. Hai probe đã terminal, không còn reservation của chúng; không có worker nền. Chưa tạo được **0/47 SFX, 0/6 nền**, thiếu cả hai reel và không có đầu vào để hậu kỳ. Không gửi lại cả bộ khi hai probe vẫn lỗi; bỏ STT ai33. `sfx/recheck-results.json` giữ response; spend/provenance ghi qua client. Do lượt thoại khác chạy đồng thời, không quy biến động số dư thành refund SFX. Bảng dưới là kế hoạch, chưa phải asset đã sinh.

Lịch sử lượt trước:

Chưa hoàn tất: **0/47 tệp SFX, chưa có reel_sfx.mp3**. Lần đầu POST bị429 active_task_limit10/10. Sau đó danh sách task trả rỗng và API nhận3 yêu cầu còi xe máy0,5/0,7/0,8s; cả3 model `eleven_text_to_sound_v2` kết thúc `error_message=sound_effect_error`, không có audio_url. Dừng gửi44mục còn lại, không tạo lại task lỗi, không có tiến trình nền. API ghi50credit/task, tổng **150 credit**, còn trần bảo thủ **29.850/30.000**. Số dư trước3request977.700, sau thu977.550, cuối977.700: số dư phục hồi150 (net quan sát0); API không trả refund event và task credit_cost vẫn50, nên giữ nguyên sổ gross150 và ghi reconciliation riêng. Chênh+100 so lượt casting trước chưa giải thích, không quy cho SFX. Đây là phí quan sát cho task thất bại, chưa chứng minh giá SFX thành công hay công thức dài hơn1s.

## Thay tệp / giữ thủ tục

- Nên thay âm rời có chất liệu khó tổng hợp: `horn()`/`sfx('horn')` và còi môi trường trong `updateAudio`; `tryHorn()` còi tàu; `sfx('quest')`, `sfx('fanfare')`, tiền dùng `sfx('pickup')`. Nút `sfx('click')` là thay tùy chọn. Phanh gấp thêm transient tệp, vẫn giữ `mkSq()` liên tục theo slip.
- Giữ `engOsc/engOsc2/engFilter` theo RPM/gear, `windGain` theo tốc độ, `humGain/buzzGain` theo mật độ xe, sóng biển, dế và `birdCall()` ngẫu nhiên. Giữ `thud()` ổ gà 0,125s và các bíp talk/error/discover/mount rẻ, đáp ứng tức thì. Tệp nổ/tắt máy chỉ chèn vào chuyển trạng thái, không thay tiếng máy liên tục.
- Va chạm người/xe, bước chân, nghề, sổ và bản đồ là hook đề xuất mới; không khẳng định audio.js đã có crash/footstep/weather. Mưa mái/ô, quạt, lốp ướt là lớp vật liệu cục bộ; dùng một lớp phù hợp, tránh cộng hai lớp mưa mái và ô cùng lúc. Theo ENV5_SPEC D giữ fallback, giới hạn nguồn và fade nền; đợt này chỉ là vi hiệu ứng 0,3–3s, không thay bộ bed 30s của đặc tả.

## Sản xuất và hậu kỳ đã chuẩn bị

Manifest ngoài Git: `C:/Users/Admin/hp-world-work/ai33/pilot/sfx/manifest.json`; mỗi dòng có prompt tiếng Anh gốc, duration_seconds, nhóm loudness, codec, sự kiện và chính sách phát. Không tên thương hiệu/game. `resume.mjs` dùng đúng tools/ai/ai33.mjs, nối lại task theo assetId, dừng khi có lỗi/chi vượt trần; không có worker nền. Client giữ log spend/provenance/download SHA256. Request mất phản hồi giữ reservation, cần recover task trước khi chạy lại. Key chỉ client đọc từ C:/Users/Admin/.ai33/key.

Khi API có chỗ: từ worktree chạy `node C:/Users/Admin/hp-world-work/ai33/pilot/sfx/resume.mjs`, rồi `python C:/Users/Admin/hp-world-work/ai33/pilot/sfx/master.py`. Đã thử3task sau khi queue mở; cả3 lỗi, dừng tạo tiếp vì lỗi dịch vụ. Script nối lại task lỗi sẽ dừng, không tự tạo lại; cần phục hồi dịch vụ và đối chiếu task trước đợt thử mới. Khi có kết quả thành công cần cập nhật status.json/LISTEN và nghe chọn; các tài liệu hiện tại là trạng thái bị chặn, không tự coi thành hoàn tất.

master.py: ffmpeg decode mono48k; cắt lặng hai đầu -55dB với đệm10ms, giữ khoảng nghỉ bên trong; shot fade8ms, loop cyclic crossfade theo postprocess.py và nghe hai vòng trong reel. Loudnorm đo tham chiếu rồi gain tuyến tính có giới hạn peak: UI−20, traffic−18, người/phố/thời tiết−22 LUFS. Shot <400ms đo bằng bản lặp liên tiếp 3s (ghi rõ phương pháp), không giả LUFS tích hợp hữu hạn cho shot ngắn. Opus OGG48/64k + MP3 nghe128k; giải mã kiểm im lặng/NaN, đo peak sau nén ≤−1,5dBTP, hash và thống kê seam. Loop không fade về im lặng mỗi vòng; crossfade là chống click thay fade của shot. Cần nghe vì seam/crossfade và 3s sấm có thể còn gấp; không tự đánh đạt bằng máy. Reel đích `pilot/reel_sfx.mp3`, nghỉ650ms, loop nghe2vòng; **chưa tồn tại reel thật**.

Jingle theo hướng acoustic/pluck/flute, D major pentatonic. Nhạc thí điểm hiện đã có `reel_music.mp3`; khi SFX sinh thành công cần A/B với music-complete và music-quest. Chưa có SFX để đánh giá độ hợp nhạc, chất lượng hoặc nghe duyệt.

Danh mục **47** SFX, tổng **52.55s**, giữ đủ biến thể yêu cầu. Giá tài liệu max(50,50×giây) từng request: **3.280 credit**, chỉ dự toán. Tổng reservation theo client **7.385**, sau khi nâng nguồn ngắn lên tối thiểu 0,5s; chưa có giá tệp thành công. SFX có trần riêng 30.000; client vẫn giữ trần chung pilot 100.000. Không dùng `--budget 30000` với sổ chung đã chi hơn 30.000, vì sẽ chặn cả khi phần SFX còn ngân sách. Runner cũ chỉ nối lại task lỗi rồi dừng; không chạy nó như một lệnh retry toàn bộ.

## Sự kiện → tệp (đề xuất, chưa cài)

Tên sự kiện dưới đây là hợp đồng đề xuất, không phải API đang có. Khoảng cách là mét thật: 0 = UI không định vị, giá trị khác là cutoff nghe; refDistance 2m, inverse rolloff1, lowpass khi khuất. Mỗi nguồn/loại có cooldown riêng, cộng gate horn toàn cục450ms và tối đa2horn cùng lúc. Trigger bước chân theo tiếp đất quãng đường di chuyển, không theo mỗi frame; cooldown chỉ là chặn trùng. Các va chạm gắn ID vật lý, không phát mỗi frame tiếp xúc.

| Tệp / tên | Sự kiện → dùng khi | Thời lượng | Loop | Thay thủ tục | ±bán âm | Hồi chiêu s | Nghe m | TIER tối thiểu |
|---|---|---:|---|---|---:|---:|---:|---:|
| `sfx-moto-horn-01.ogg` — Còi xe máy 1 | `vehicle.horn:motorcycle` | 0.5s | Không | horn(); sfx(horn); updateAudio env.honk | 3 | 0.45 | 45 | 1 |
| `sfx-moto-horn-02.ogg` — Còi xe máy 2 | `vehicle.horn:motorcycle` | 0.7s | Không | horn(); sfx(horn); updateAudio env.honk | 3 | 0.45 | 45 | 1 |
| `sfx-moto-horn-03.ogg` — Còi xe máy 3 | `vehicle.horn:motorcycle` | 0.8s | Không | horn(); sfx(horn); updateAudio env.honk | 3 | 0.45 | 45 | 1 |
| `sfx-car-horn.ogg` — Còi ô tô | `vehicle.horn:car` | 0.7s | Không | Mới; chưa có hook | 3 | 0.8 | 60 | 1 |
| `sfx-bus-horn.ogg` — Còi buýt | `vehicle.horn:bus` | 1s | Không | Mới; chưa có hook | 3 | 1.5 | 90 | 1 |
| `sfx-brake.ogg` — Phanh gấp | `vehicle.brake` | 1.1s | Không | Bổ sung transient; giữ mkSq/slip liên tục | 3 | 0.8 | 35 | 1 |
| `sfx-impact-car.ogg` — Va chạm xe nhẹ | `collision.vehicle` | 0.7s | Không | Thêm sự kiện collision (audio.js chưa có crash); giữ thud ổ gà | 3 | 0.5 | 25 | 1 |
| `sfx-impact-person.ogg` — Xe chạm người nhẹ | `collision.pedestrian` | 0.5s | Không | Thêm sự kiện collision (audio.js chưa có crash) theo loại va chạm | 3 | 0.7 | 12 | 1 |
| `sfx-engine-start.ogg` — Nổ máy xe máy | `vehicle.mount:start` | 1.6s | Không | Mới; không thay engine RPM liên tục | 3 | 2 | 20 | 1 |
| `sfx-engine-stop.ogg` — Tắt máy xe máy | `vehicle.dismount:stop` | 0.8s | Không | Mới; không thay engine RPM liên tục | 3 | 2 | 18 | 1 |
| `sfx-cyclo.ogg` — Xích lô lạch cạch | `vehicle.cyclo:moving` | 2s | Có | Mới; chưa có hook | 0 | 0 | 15 | 1 |
| `sfx-bicycle-bell.ogg` — Chuông xe đạp | `vehicle.horn:bicycle` | 0.7s | Không | Mới; chưa có hook | 3 | 0.7 | 25 | 1 |
| `sfx-wet-tires.ogg` — Lốp đường ướt | `vehicle.wet:moving` | 3s | Có | Mới; chưa có hook | 0 | 0 | 18 | 1 |
| `sfx-foot-tile-01.ogg` — Bước chân gạch 1 | `player.footstep:tile` | 0.45s | Không | Mới; chưa có hook | 1.5 | 0.18 | 12 | 1 |
| `sfx-foot-tile-02.ogg` — Bước chân gạch 2 | `player.footstep:tile` | 0.45s | Không | Mới; chưa có hook | 1.5 | 0.18 | 12 | 1 |
| `sfx-foot-tile-03.ogg` — Bước chân gạch 3 | `player.footstep:tile` | 0.45s | Không | Mới; chưa có hook | 1.5 | 0.18 | 12 | 1 |
| `sfx-foot-stone-01.ogg` — Bước chân đá 1 | `player.footstep:stone` | 0.45s | Không | Mới; chưa có hook | 1.5 | 0.18 | 12 | 1 |
| `sfx-foot-stone-02.ogg` — Bước chân đá 2 | `player.footstep:stone` | 0.45s | Không | Mới; chưa có hook | 1.5 | 0.18 | 12 | 1 |
| `sfx-foot-stone-03.ogg` — Bước chân đá 3 | `player.footstep:stone` | 0.45s | Không | Mới; chưa có hook | 1.5 | 0.18 | 12 | 1 |
| `sfx-foot-puddle-01.ogg` — Bước chân nước đọng 1 | `player.footstep:puddle` | 0.6s | Không | Mới; chưa có hook | 1.5 | 0.18 | 12 | 1 |
| `sfx-foot-puddle-02.ogg` — Bước chân nước đọng 2 | `player.footstep:puddle` | 0.6s | Không | Mới; chưa có hook | 1.5 | 0.18 | 12 | 1 |
| `sfx-foot-puddle-03.ogg` — Bước chân nước đọng 3 | `player.footstep:puddle` | 0.6s | Không | Mới; chưa có hook | 1.5 | 0.18 | 12 | 1 |
| `sfx-jump-land.ogg` — Nhảy đáp đất | `player.land` | 0.65s | Không | Mới; chưa có hook | 1.5 | 0.3 | 15 | 1 |
| `sfx-book-open.ogg` — Mở sổ nhiệm vụ | `ui.quest.open` | 0.5s | Không | Mới; chưa có hook | 0 | 0.12 | 0 | 1 |
| `sfx-book-close.ogg` — Đóng sổ nhiệm vụ | `ui.quest.close` | 0.4s | Không | Mới; chưa có hook | 0 | 0.12 | 0 | 1 |
| `sfx-page.ogg` — Lật trang sổ | `ui.quest.page` | 0.4s | Không | Mới; chưa có hook | 0 | 0.12 | 0 | 1 |
| `sfx-accept.ogg` — Nhận việc | `quest.accept` | 0.8s | Không | sfx(quest) cần tách accept/complete | 0 | 0.12 | 0 | 1 |
| `sfx-complete.ogg` — Hoàn thành việc | `quest.complete` | 1.6s | Không | sfx(quest) cần tách accept/complete | 0 | 0.12 | 0 | 1 |
| `sfx-money.ogg` — Nhận tiền | `wallet.credit` | 0.6s | Không | sfx(pickup) khi tiền tăng; giữ pickup khác | 0 | 0.12 | 0 | 1 |
| `sfx-level.ogg` — Lên cấp | `player.levelup` | 1.8s | Không | sfx(fanfare) khi lên cấp; không thay discover | 0 | 0.12 | 0 | 1 |
| `sfx-notify.ogg` — Thông báo | `ui.notify` | 0.4s | Không | Mới; chưa có hook | 0 | 0.12 | 0 | 1 |
| `sfx-button.ogg` — Nút bấm | `ui.button` | 0.3s | Không | sfx(click) tùy chọn; giữ procedural mặc định TIER 0 | 0 | 0.12 | 0 | 1 |
| `sfx-map.ogg` — Mở bản đồ | `ui.map.open` | 0.65s | Không | Mới; chưa có hook | 0 | 0.12 | 0 | 1 |
| `sfx-marker.ogg` — Đặt điểm đánh dấu | `ui.map.marker` | 0.35s | Không | Mới; chưa có hook | 0 | 0.12 | 0 | 1 |
| `sfx-tea.ogg` — Rót trà đá | `job.tea.pour` | 2s | Không | Mới; chưa có hook | 2 | 0.5 | 8 | 1 |
| `sfx-camera.ogg` — Màn trập máy ảnh | `job.photo.shutter` | 0.3s | Không | Mới; chưa có hook | 2 | 0.5 | 5 | 1 |
| `sfx-delivery-bag.ogg` — Túi giao hàng | `job.delivery.pickup` | 0.7s | Không | Mới; chưa có hook | 2 | 0.5 | 5 | 1 |
| `sfx-knock.ogg` — Gõ cửa | `job.delivery.knock` | 1s | Không | Mới; chưa có hook | 2 | 0.5 | 15 | 1 |
| `sfx-shop-bell.ogg` — Chuông cửa hàng | `shop.enter` | 1.2s | Không | Mới; chưa có hook | 2 | 0.5 | 15 | 1 |
| `sfx-shutter.ogg` — Kéo cửa cuốn | `shop.open` | 2.2s | Không | Mới; chưa có hook | 2 | 0.5 | 25 | 1 |
| `sfx-fan.ogg` — Quạt máy | `shop.fan` | 3s | Có | Mới; chưa có hook | 0 | 0 | 8 | 2 |
| `sfx-rain-tin.ogg` — Mưa trên mái tôn | `weather.rain:tin` | 3s | Có | Bổ sung theo ENV5_SPEC D; chưa có hook | 0 | 0 | 18 | 2 |
| `sfx-rain-umbrella.ogg` — Mưa trên ô | `weather.rain:umbrella` | 3s | Có | Bổ sung theo ENV5_SPEC D; chưa có hook | 0 | 0 | 3 | 2 |
| `sfx-thunder.ogg` — Sấm gần | `weather.lightning` | 3s | Không | Bổ sung theo ENV5_SPEC D; chưa có hook | 2 | 20 | 250 | 2 |
| `sfx-gust.ogg` — Gió giật | `weather.gust` | 2s | Không | Bổ sung theo ENV5_SPEC D; chưa có hook | 2 | 0.5 | 35 | 2 |
| `sfx-ship-horn.ogg` — Còi tàu gần cảng | `port.horn` | 2.7s | Không | tryHorn() | 2 | 60 | 180 | 2 |
| `sfx-dog.ogg` — Chó sủa xa | `district.dog` | 1.4s | Không | Bổ sung theo ENV5_SPEC D; chưa có hook | 2 | 12 | 60 | 2 |

Biến thể xe máy 01–03 và bước chân theo từng bề mặt 01–03: shuffle bag, không lặp liền; pitch chọn đều trong biên bảng và gain ±1dB. UI/jingle không đổi pitch. Loops không đổi pitch; lốp ướt/cyclo điều khiển gain theo vận tốc, crossfade100–250ms khi bật/tắt; fan fade300ms; mưa đổi shelter fade1–2s, nền thời tiết lớn vẫn5–15s theo spec. Còi tàu cooldown60s, jitter60–180s khi ở cảng, thay lịch tryHorn34s; sấm theo event sét, cooldown20s, trễ distance/343 (không phát event trùng). Dog12–30s ngẫu nhiên trong vùng, không tick liên tục.

## Tải theo TIER

Chỉ tải OGG hoặc codec fallback được chọn, không cả OGG và MP3. MP3/reel chỉ để nghe duyệt, không gộp vào gói game. Preload sau gesture cho UI nhỏ, tải theo vùng/nghề cho phần còn lại; cache có version/hash, hỏng/mất tệp trở về thủ tục. Dự toán bên dưới chỉ payload duration×bitrate/8, chưa có dung lượng file thực và overhead container. PCM mono48k float32 cộng riêng bộ nhớ decode.

| TIER | SFX tải tối đa | Payload ước tính | PCM toàn bộ tập | Nguồn file đồng thời (gồm voice) |
|---|---:|---:|---:|---:|
| 0 | 0 | 0.0 kB | 0.00 MiB | 4 |
| 1 | 40 | 234.9 kB | 6.31 MiB | 6 |
| 2 | 47 | 361.5 kB | 9.62 MiB | 8 |
| 3 | 47 | 361.5 kB | 9.62 MiB | 10 |

TIER0 giữ thủ tục sẵn có. TIER1 gồm UI/footstep/giao thông/nghề one-shot; TIER2 thêm weather và loop theo vùng; TIER3 cùng asset pool, chỉ tăng polyphony, không tự tăng bitrate. TIER thấp có thể nghe ít biến thể hơn nhờ tải lười; ưu tiên voice/UI, hạn chế panner; steal nguồn xa và nhỏ nhất, không cắt xác nhận nhiệm vụ. Đo byte thực, peak/LUFS, seam và nghe trên loa điện thoại/tai nghe sau khi có tệp rồi mới chốt tích hợp.

## Sáu nền bổ sung (2b)

Theo production-plan.json: ambience-rain 30s, ambience-thunder 6s, ambience-harbour 30s, ambience-market 30s, ambience-station 30s, ambience-street 30s; tổng 156s. Năm bed loop, sấm xa là one-shot 6s đúng plan. Đích `pilot/ambience/` và `reel_ambience.mp3`. Dự phòng 8.400 credit theo client (giá task lỗi cũ 7.800, chưa phải giá thành công). Manifest sao lưu `sfx/ambience-plan.json`. Chỉ gửi sau khi probe trả audio thật; không tạo lại sáu task lỗi hàng loạt. Bỏ STT ai33 theo yêu cầu.

Upstream xác nhận duration 0,5–30s và model v2/v3: [tài liệu ElevenLabs](https://elevenlabs.io/docs/api-reference/text-to-sound-effects/convert), kiểm 24/10/2026. Shot thành phẩm 0,3–0,45s tạo nguồn 0,5s rồi trim; manifest đã sửa thời lượng nguồn và estimate. Ai33 nhận model trong metadata chưa chứng minh routing thành công. Bằng chứng thực lưu tại `ai33/responses/`.
