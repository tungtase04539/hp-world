A21 — ambience nhiều lớp, thực hiện 03/11/2026 trên snapshot `27cf481` của noibo.

Đã triển khai và commit checkpoint `d0ff10d` lúc 20:12 UTC, trước mốc 60 phút: scheduler, hai deck crossfade, recipe, dữ liệu câu rao, test và KNOWLEDGE. Bản hoàn thiện sửa vùng cảng trong policy audio và giữ tương thích việc nghỉ deck khi vào nội thất. Bản preview 22 blob đạt các phép đo audio bên dưới; mã chạy được với catalog hiện tại và tự bỏ qua ID chưa có. Chưa đủ điều kiện chốt toàn bộ A21 vì input không có bản thu CC0 hải âu/xe máy; host còn phải nhập blob và mở rộng công cụ sync đang chỉ hỗ trợ SFX.

`noibo` không tồn tại như ref trong hộp; chỉ có base `27cf481ed4721822e3302b997cd30f8f7420b88b`. `a21/noibo-ref.log` ghi lỗi lệnh yêu cầu, `a21/scope-stat.txt` dùng SHA snapshot để kiểm phạm vi. Không tạo lịch sử giả cho các test cần commit cũ.

`js/ambience_layers.js` dựng hai AudioBufferSource không loop, dùng chung buffer đã qua loader A7. Độ dài 9–18 s, crossfade 2,5 s; điểm vào thay đổi theo lần phát. Hai đường cong sin/cos được đặt trên AudioContext, tổng công suất g₁²+g₂²≈1; không cộng biên độ để kết luận sai +3 dB. Khi một deck kết thúc, deck tiếp theo đã được hẹn; callback chỉ bổ sung lượt sau. Bộ chọn thử tối đa 48 offset ngẫu nhiên, so năng lượng cửa sổ 200 ms sau EQ để tránh bước mức. Không giữ một bản PCM nền thứ hai. Nền 18 s mới là texture từ trung vị phổ/pha ngẫu nhiên của bed CC0 cũ, loại nhịp bước chân/cụm và tick đã in vào bản gốc; đây là âm dựng, chưa phải bản thu thực địa Hải Phòng.

`js/audio_files.js` giữ probe Opus, URL có SHA, kiểm bytes/hash, cache và ngân sách A7. Nhạc vẫn OFF, mọi entry/blob nhạc và giọng giữ nguyên byte. Khi sau này bật nhạc theo quyết định riêng, hai media element đã unlock dùng `loop=false`, cùng đường cong equal-power và điểm nối ngẫu nhiên; chuyển bài chờ fade-in xong để không chồng automation. Nghỉ deck theo audio clock, giữ trường retirement cũ cho caller hiện hữu. Không tải/đo/mã hóa nhạc trong QA A21.

Recipe nằm ở `content/audio/ambience_layers.json`. Các khoảng dưới là giây trung bình ban ngày, đã cộng minGap=3; mỗi lượt lấy mẫu shifted exponential, không dùng bộ đếm tuần hoàn.

| Khu | Bed / EQ HP–LP | Bù gain | Event và khoảng trung bình |
|---|---|---:|---|
| Cảng | `ambience-harbour`, 45–420 Hz | +1.379 dB | water 19 s, gulls 31 s, horn 78 s, crane 48 s |
| Chợ | `ambience-market`, 550–3200 Hz | -1.672 dB | calls 35 s, bicycle 38 s, scooter 23 s |
| Ga | `ambience-station`, 160–900 Hz | +0.155 dB | bicycle 38 s, calls 68 s, crane 48 s |
| Phố | `ambience-street`, 220–2100 Hz | +0.946 dB | scooter 23 s, bicycle 38 s, calls 58 s |
| Công viên/hồ | `ambience-park`, 90–800 Hz | +0.302 dB | water 31 s, bicycle 68 s, gulls 78 s |

Park dùng bed harbour làm fallback trước khi ID mới vào catalog. Mưa dùng ambience-rain hiện hữu, không xuất lại rain/thunder. Khu phố có `green` chọn park. Vùng cảng thật lấy `LM.port=[1163,-1050]`, bán kính180m trong recipe, có test đối chiếu mapdata. Snapshot có neo mô hình `world.portAnchor=[1163,4643]` ngoài PLAY_RADIUS; teleport tới đó bị kéo về vòng chơi và main chỉ gửi street. Policy audio nay nhận vùng cảng trong phạm vi chơi mà không sửa world/main; không tuyên bố đã sửa vị trí mô hình cảng.

Scheduler giữ tối đa 1/2/3/4 event theo TIER 0/1/2/3, tính cả lượt đang chờ decode; giới hạn source/PCM tổng của A7 vẫn áp dụng. Không chọn clip vừa phát, kể cả đổi khu; nếu chỉ còn đúng clip đó thì nghỉ. Missing ID không đi tới loader, không phát request 404. Gain ngẫu nhiên ±3 dB, pitch ±4%; chuyển động Doppler cũng bị chặn trong dải này. Góc quanh hướng nhìn ±175°, khoảng cách theo recipe; panner equalpower dưới TIER2, HRTF từ TIER2, inverse attenuation với refDistance8m. Hide/mute/interior/dispose dừng layer; generation ngăn event từ decode đã hủy bật lại. Giọng rao nằm trên ambience bus nhưng theo volume/kill switch voice, phát phụ đề hiện có và nhường hội thoại/mic ducking ngay; kết thúc/hủy clip xóa phụ đề của chính clip đó. Volume ambience=0 giữ loop SFX xe chạy trên bus riêng.

Mưa lớn giảm gain gull còn15%; đêm giảm tần suất rao còn20% và gain còn50%, tăng tần suất còi cảng gấp đôi. Lớp gull hiện chờ nguồn, nên kiểm thời tiết bằng scheduler giả; không tuyên bố đã nghe gull trong game. Bốn câu dùng hiện tại là hp_voice_069/070 (V07), hp_voice_073/074 (V08). Các ID rao mới chỉ đủ điều kiện khi có entry đã duyệt, role V07/V08, situation street_call trong catalog.

Các event xuất ra đều mono Opus CBR48 kbps full /40 kbps lite, qua WebCodecs Chromium156 và encoder/mux Ogg A7. Nguồn do hộp cung cấp, giấy phép CC0-1.0; source SHA và ghi chú biến đổi trong MANIFEST/provenance kèm theo.

| ID | Độ dài | Nguồn CC0, tác giả | Biến đổi |
|---|---:|---|---|
| ambience-water-01 | 3,500 s | `sfx100v2_loop_water_01.ogg`, rubberduck, [100 CC0 SFX #2](https://opengameart.org/content/100-cc0-sfx-2) | Cắt, fade60ms, cân mức |
| ambience-water-02 | 3,500 s | `sfx100v2_loop_water_02.ogg`, rubberduck, cùng trang | Cắt từ0,3s, fade60ms, cân mức |
| ambience-crane-01 | 0,384 s | `impactMetal_medium_000.ogg`, Kenney, [Impact Sounds](https://kenney.nl/assets/impact-sounds) | Tốc độ70%, LP1800Hz; kim loại dựng thành clank xa |
| ambience-crane-02 | 0,829 s | `sfx100v2_metal_01.ogg`, rubberduck, 100 CC0 SFX #2 | Tốc độ70%, LP1800Hz |
| ambience-bicycle-bell | 1,345 s | `rotating_bicycle_bell-1.wav`, AntumDeluge, [Bicycle sounds](https://opengameart.org/content/bicycle-sounds) | Cắt và fade |
| ambience-horn-far | 3,377 s | `car2.wav`, Yaroslav_Novikov, [Car signal](https://opengameart.org/content/car-signal) | Tốc độ40%, HP60/LP550Hz; còi tàu xa dựng từ còi xe, không phải bản thu tàu |

Bốn tác giả event đã có trong Cẩm nang (`js/guide.js`, mục Audio credits). Nền mới kế thừa nguồn CC0 của bed A7: SketchMan3 (wind), rubberduck (water/highway/machine), Kenney (impact/RPG), AntumDeluge (bicycle), Yaroslav_Novikov (horn), IgnasD (road). `research-notes.json` chỉ rõ wind dùng upstream JaggedStone; provenance mới giữ credit này, và `a21/credits-upstream.patch` bổ sung vào Cẩm nang trên host. Tệp guide nằm ngoài phạm vi được sửa của A21 nên patch chỉ ở evidence.

Không có file gull/scooter trong input đã quét. `ambience-gull-01/02`, `ambience-scooter-pass-01/02` là ID chờ, không có blob, hash hay ghi công bịa đặt. Không lấy tiếng chó/ô tô làm bản thu hải âu/xe máy. Âm sắc phố trong bed mới đã bỏ tình huống xe ngoại nhận ra được bằng texture phổ; vẫn cần bản thu địa phương sau này.

Phép đo nằm trong `a21/render.mjs`, `dsp.mjs`, `measurement-summary.json`, `measurements.json` và feature JSON gzip. Reference là bed full gốc lặp180s; park dùng harbour làm đối chứng vì base chưa có bed park. Output OfflineAudioContext stereo48kHz, seed21021, ngày14h, khô, bus ambience/voice=1. Bản staged cuối giải mã lite24kHz như TIER1; bốn câu rao cũ và các event mới đi qua FileAudio/scheduler production, hai deck/filters/panner thực. Harness cấp buffer đã kiểm SHA vào loader để tách phép đo tín hiệu khỏi HTTP; không đổi catalog trên đĩa. Có thêm lượt48kHz cho đối chiếu và lượt với blob cũ để nhận rõ giới hạn trước nhập asset.

LUFS dùng K-weighting BS.1770, stereo energy sum, cửa sổ400ms/hop100ms, gate−70 LUFS rồi−10 LU tương đối. ACF dùng envelope RMS40ms và waveform low-pass800Hz/2kHz; tìm peak cục bộ từ0,75 tới<30s, ngưỡng phát hiện nhịp nổi bật rho≥0,20. Không diễn giải tương quan tức thời dưới0,75s của âm hữu sắc là một vòng lặp. Unit test timeline event thử ba seed, mỗi seed12giờ, lag1–29s, ngưỡng0,06. Đây là bằng chứng hữu hạn có seed, không phải chứng minh cảm nhận thính giác cho mọi bản thu tương lai.

Cosine phổ dùng96 dải log25–12000Hz, biên độ RMS phổ từ600 cửa sổ Hann2048 mỗi bản. Đối chứng tự đo khác cách audit31/10 (0,92); cùng phương pháp của lượt này: 0.819 → 0.590, đạt <0,8.

| Khu | Trước LUFS | Staged LUFS | ΔLU | Seam giữa ±200ms, max | Trước/sau toàn crossfade ±200ms, max | Peak ACF envelope / waveform |
|---|---:|---:|---:|---:|---:|---|
| Cảng | -18.901 | -18.868 | +0.033 | 0.257 dB | 0.261 dB | 0.083 / 0.071 |
| Chợ | -20.821 | -20.879 | -0.057 | 0.234 dB | 0.208 dB | 0.075 / 0.068 |
| Ga | -18.920 | -18.858 | +0.061 | 0.266 dB | 0.445 dB | 0.124 / 0.068 |
| Phố | -19.663 | -19.667 | -0.004 | 0.221 dB | 0.209 dB | 0.099 / 0.071 |
| Công viên/hồ | -18.901 | -18.923 | -0.022 | 0.245 dB | 0.222 dB | 0.071 / 0.054 |

Cả năm bản staged có0 cửa sổ im lặng bất thường, |ΔLU|<1 và hai phép so seam<0,5dB. `a21/spectrograms/` có15 PNG before/current/staged, ghi trục thời gian/tần số; `a21/mixes/` có5 bản staged180s `.ogg.gz` để nghe đối chiếu. Không đưa các bản đo trộn giọng này vào catalog/asset production. Lượt đầu chỉ equal-power còn lệch1–1,6dB do năng lượng tín hiệu; số cũ ở iteration-1-summary.json. Sau đó mới thêm chọn offset có mức tương hợp và đo lại, không thay ngưỡng.

Code với blob cũ vẫn giữ các cluster/tick đã in trong audio: peak waveform ga khoảng0,763; seam chợ/phố còn vượt0,5dB. Đạt mức gain toán học không đủ để gọi bản cũ hết lặp. Vì vậy số đo staged chỉ áp dụng khi host thay đúng blob theo bảng; không dùng preview để chứng nhận catalog đang chạy blob cũ.

Dữ liệu A23 trong `content/audio/street_calls.json` có10 câu, tất cả `status: "chờ thu (A23)"`. Không tạo clip giọng, không dùng khóa ai33. Test chạy `isBrand` và `brandWatchHit` của js/brands.js vì hộp không có tools/ci_brand_grep.mjs.

| ID (tiền tố street-call-) | VI | EN |
|---|---|---|
| banh-mi | Bánh mì nóng giòn đây, ai ăn bánh mì nào! | Hot, crusty bánh mì! Who would like one? |
| xoi | Xôi nóng đây, xôi lạc, xôi đỗ đây! | Hot sticky rice! Peanuts or mung beans! |
| nuoc-mia | Nước mía mát đây, ghé làm cốc cho đỡ khát nào! | Cool sugarcane juice! Stop for a cup and quench your thirst! |
| sua-xe | Bơm xe, vá săm đây! Xe non hơi ghé vào nhá! | Tyres pumped and tubes patched! Stop here if yours is flat! |
| do-cu | Ai có đồ cũ, nồi chậu hỏng bán đi nào! | Any old goods, broken pots or basins to sell? |
| banh-da | Bánh đa cua nóng đây, mời cô bác ăn sáng nào! | Hot crab noodle soup! Come have breakfast! |
| ngo | Ngô luộc nóng đây, vừa vớt ra đây! | Hot boiled corn, fresh out of the pot! |
| tao-pho | Tào phớ mát đây, thêm tí nước đường nhá! | Cool silky tofu pudding, with a little sweet syrup! |
| rau | Rau tươi đây cô bác ơi, chọn mớ rau nào! | Fresh greens! Come pick a bunch! |
| che | Chè đỗ đen mát đây, ai ăn chè nào! | Cool black bean sweet soup! Who would like a bowl? |

Out-assets có22 `.ogg.gz` cho11 ID: bốn bed thay thế, một bed park mới, sáu event mới. MANIFEST ghi bytes/SHA256 của dữ liệu sau giải gzip, nguồn CC0/author/license, encoder và notes; `catalog-apply.json` mang cặp full/lite cùng provenance, `provenance-pending.jsonl` giữ từng hồ sơ. Provenance của ID mới đặt cùng blob staging để ledger live không chứa ID ngoài catalog; checker A7 từ chối ID lạ. Catalog, ledger live, approval và mọi voice/music entry trên nhánh code vẫn trùng byte base; integrity.json kiểm điều này.

| Byte chưa gzip | Full | Lite |
|---|---:|---:|
| Toàn bộ ambience trước | 1,112,635 | 1,112,635 |
| 11 output A21 | 628,237 | 525,097 |
| Rain + thunder giữ lại | 248,173 | 248,173 |
| Tổng ambience sẽ dùng | 876,410 | 773,270 |

Tổng full giảm21,23%, dưới1.112.635byte cũ. Các source bị thay thế có thể giữ lịch sử ở storage; runtime chỉ tải metadata hiện hành. Evidence A21 dưới50MB, out-assets dưới20MB; số byte chính xác trong integrity.json. 22 output đã giải gzip và kiểm lại hash/size/source hash/licence. Nhạc không xuất trong out-assets.

Kiểm chức năng: `/opt/box/game-shot.mjs` solo lite640×360 đạt, ảnh không trống,0 pageerror/console.error/JS-GLB request lỗi (`a21/shots/a21-solo/summary.json`). `a21/game-walk.mjs` dùng native phím W trong từng khu, teleport giữa các khu; lần cuối đi cảng→chợ→ga→phố, bus ambience≈0,6 và hai deck ở từng điểm,0 pageerror,0 console.error,0 requestfailed/HTTP lỗi,0 request music-* trong10 request audio. Giọng rao cũ đã phát ở chợ/ga. Hai lượt đầu chẩn đoán neo cảng ngoài vòng chơi được lưu riêng, không tính là lượt đạt. Không đo hay kết luận FPS/draw-call trên SwiftShader.

Các lệnh cuối và đối chứng:

| Lệnh | Kết quả |
|---|---|
| `node --test tests/a21_ambience.test.mjs tests/a7_audio.test.mjs` | 24 test:23 đạt,1 lỗi A7 lịch sử đã có trên base; toàn bộ13 A21 đạt |
| `node tools/audio/check_ledger.mjs` | 211/211 ID, status/SHA khớp, music OFF |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs` | 1.174 test:1.160 đạt,8 lỗi,6 skip; base1.161/1.147/8/6, không lỗi mới |
| `node a21/sync-preview-test.mjs` (trong hộp) | Bản vá sync nhập218 ID, giữ nguyên voice/music/SFX; bắt nguồn/path/hash sai trước ghi;14 test audio với catalog đã nhập đều đạt |

`base-tests.tap`, `final-tests.tap`, `target-exact.log`, `ledger.log`, `test-comparison.json` giữ đầy đủ chứng cứ. Một lỗi tương thích retirement với fixture nội thất tìm được trong lượt rà soát đã sửa; regression mới kiểm audio clock khi suspend và metadata legacy. Không sửa các test ngoài phạm vi.

Tám lỗi đều có cùng tên trên base:

| Test | Lý do trên base và bản cuối |
|---|---|
| A7 serializer is byte-identical to the supplied base package output | Thiếu object e5a50f2 (cũng không có3df64070) |
| activities retain actual state counts and every authored coach key | Thiếu object74050a34 |
| first page code transfer delta stays under 10 KiB and art references have provenance | Thiếu index.html ở ref4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481 |
| tests/ld_queue_frontage.test.mjs | Không có package ws |
| tests/ld_queue_server.test.mjs | Không có package ws |
| rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice | Không có @electric-sql/pglite |
| save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock | Harness cứng đường Chrome Windows không có trong hộp |
| tests/ui3_brand.test.mjs | Không có sharp |

Không cài dependency, tạo alias lịch sử hay nới assertion để làm xanh các lỗi môi trường. Files thay đổi chỉ gồm KNOWLEDGE, js/audio_files, js/ambience_layers, hai JSON recipe/câu rao, tests/a21_ambience và báo cáo này. Không có OGG/GLB, node_modules hay tệp bị cấm trong diff.

Các bước host cho Claude:

1. Mở evidence bằng `node tools/ai/box_codex.mjs --open-evidence <thư mục lượt>` theo quy trình hp-box. Nhận commit code; giữ recipe/gain đã hiệu chỉnh trong commit.
2. Trong worktree assets-storage, giải gzip22 tệp theo `out-assets/MANIFEST.json` về path bỏ `.gz`, kiểm bytes/SHA256 chưa nén. Commit blob storage rồi lấy SHA40hex mới. Rain/thunder/voice/music giữ các byte hiện hành.
3. Áp `a21/audio_catalog_sync.patch` vào tools/audio_catalog_sync.mjs và `a21/credits-upstream.patch` vào js/guide.js trên host, nơi có phạm vi tích hợp hai tệp đó. A7 nguyên bản chỉ nhận SFX cũ; chạy bảng A21 với công cụ chưa mở rộng sẽ lỗi Invalid/duplicate SFX id. Bản vá đã được thực thi trên thư mục fixture, không áp vào repo của hộp. Nó chỉ thêm/sửa ambience CC0 hoặc SFX được phép, kiểm provenance và giữ các kind khác nguyên byte.
4. Chạy công cụ A7 đã mở rộng để sinh manifest/catalog/ledger đồng bộ, bằng chính bảng giao kèm:

```sh
node tools/audio_catalog_sync.mjs --apply <evidence>/out-assets/catalog-apply.json --storage <sha40-storage-moi>
node tools/audio/check_ledger.mjs
node --test tests/a21_ambience.test.mjs tests/a7_audio.test.mjs
node tools/check_assets.mjs
```

5. Áp `a21/catalog-count-after-import.patch` cùng metadata mới: test audio hiện khóa tổng211 entry, sau thêm park +6 event phải là218. Bản vá chỉ đổi đúng số đếm, đã chạy14 test audio trên fixture sau sync (`host-import-audio-tests.tap`); không áp riêng vào catalog211 hiện tại. Commit metadata sinh từ sync cùng ledger/credit/test số đếm. Công cụ build Pages đã có glob content/audio/*.json và js/**/*.js, nên recipe đi vào bản build. Chạy lại game QA trên build lấy đúng pin storage; mục tiêu13 test A21 xanh, tất cả waveform/seam staged như bảng, bus ambience hoạt động và không tải nhạc. Hộp chỉ kiểm source tree với asset lite được cấp, chưa chạy bản Pages chứa pin storage mới chưa tồn tại.
6. Bổ sung nguồn CC0 hải âu và scooter có licence/author/hash, cắt clip vào các ID chờ, đưa qua cùng quy trình đo/sync. A23 thu10 câu đã soạn bằng quy trình ai33 được giao riêng, cấp entry/subtitle đúng ID/role/situation rồi cập nhật trạng thái. Sau này thay texture bằng bản thu của chủ dự án và đo lại LU/seam; không giả định mọi bản thu tương lai tự qua ngưỡng0,5dB.

Tái lập phép đo trong hộp dùng các script a21/encode-assets.mjs → finalize-assets.py → prepare-host-sync.py; render.mjs chạy bộ48kHz trước, `render.mjs --runtime-lite` kiểm staged24kHz. Các script import encoder/BS.1770 A7 từ repo và chỉ dùng Chromium/Node/Python có sẵn. Không tải thêm nguồn, gọi model âm thanh, push hay deploy.

STATUS: NO-GO: thiếu nguồn CC0 hải âu/xe máy; cần host nhập blob, áp bản vá sync/credit và kiểm bản build với pin mới trước khi chốt A21.
