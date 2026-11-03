Báo cáo A7 — âm thanh, quyết định chủ dự án 31/10/2026; thực hiện 01/11/2026.
Đã hoàn tất phần mã, cờ bật/tắt, pipeline SFX và provenance trong phạm vi cho phép. Chưa đạt cổng phát hành: bộ asset của hộp mang sai byte cả 70 clip V13/V14; ba assertion cũ yêu cầu nhạc ON trái quyết định A7 và nằm ngoài danh sách tệp được sửa. Giữ kiểm tra toàn vẹn, không thay entry/file giọng để làm xanh phép thử. Bằng chứng là phép đo tự động; không thay thế nghe duyệt SFX của con người.

Repo của hộp có commit import `e5a50f2` (base), không có đối tượng `3df64070`. Vì vậy dùng `git diff --stat e5a50f2` cho phạm vi, không tuyên bố đã truy xuất được commit gốc trên host. Catalog base có SHA256 `509b0da186c1804669c10ab1f75704572a449c767bba7433e4224e2bb01067ea`. Test chạy chính `sync()` trên manifest/approval lấy từ base trong thư mục tạm và đối chiếu từng byte. Khi host có `3df64070`, test ưu tiên đúng ref đó. `integrity.json`, các bản base JSON gzip và TAP giữ chứng cứ.

Các tệp thay đổi:

- `KNOWLEDGE.md`
- `cam-nang/index.html`
- `content/audio/manifest.json`
- `content/audio/provenance.jsonl`
- `content/audio/sfx_provenance_cc0.jsonl`
- `docs/A7_REPORT.md`
- `docs/SOURCES_PRE_C2C.md`
- `js/audio.js`
- `js/audio_catalog.js`
- `js/audio_files.js`
- `tests/a7_audio.test.mjs`
- `tools/audio/browser.mjs`
- `tools/audio/check_ledger.mjs`
- `tools/audio/encode_host.sh`
- `tools/audio/encode_pcm.mjs`
- `tools/audio/encode_sfx.mjs`
- `tools/audio/measure.mjs`
- `tools/audio/ogg_opus_mux.mjs`
- `tools/audio_catalog_sync.mjs`

Nhạc tắt bằng `enabledKinds: ["voice","sfx","ambience"]`. Giữ `production:true`, `approvedKinds` có music, đủ tám entry nhạc và toàn bộ blob. Music bus, stream, warm-up và stinger đều không phát/tải nhạc trong trạng thái này. Hoàn tác một dòng sau khi chủ dự án có bằng chứng quyền/new music:

```sh
node tools/audio_catalog_sync.mjs --enable-kind music
```

Công cụ cập nhật manifest, catalog sinh tự động và status ledger; không nâng rights. Tắt lại bằng `--disable-kind music`. `js/audio_catalog.js` chỉ được sinh bằng công cụ; header và JSON giữ đúng format `package_audio`, chứa nguyên `JSON.stringify(manifest)` để qua build guard.

Đã chạy `node tools/voice_production_toggle.mjs --enable-role=V13` rồi `--enable-role=V14`. Công cụ chỉ đổi cờ vai, đồng thời tự format lại approval; đã phục hồi đúng byte ban đầu của `production_approval.json` ngay sau khi chạy. Không có diff tài liệu owner, không sửa 150 entry/file giọng. Sáu vai V05–V08/V13/V14 đều enabled, production gate chấp nhận. Mỗi dòng voice ledger ghi “chủ dự án duyệt toàn bộ 31/10/2026”; ASR không được dùng để giữ vai hay thu lại clip.

Loader dùng HTTP cache mặc định, thêm `?v=<sha256>` vì đường dẫn runtime trên snapshot thực tế chưa có storage SHA. Vẫn kiểm kích thước và SHA trước decode. Chỉ probe `canPlayType('audio/ogg; codecs=opus')` + decode một mẫu im lặng Ogg tự tạo một lần/document; không hỗ trợ thì không request asset audio, còn các đường WebAudio thủ tục và phụ đề. TIER<2 chọn equalpower, TIER≥2 HRTF. Footstep/horn/impact file: playbackRate ±5%, gain ±1,5dB; không áp lên voice/music/loop. Khi bật lại nhạc, hai media element được warm-up trong gesture bằng WAV im lặng tự tạo 5ms, không cần HTTP trước kết quả probe. Sấm `weather.lightning` chỉ chọn `ambience-thunder`, theo bus/volume ambience; khoá cả pending và source đang phát. `sfx-thunder` vẫn nằm trong catalog nhưng không được chọn cho event này. Bản ambience mưa gốc có thể vốn chứa sấm xa; không chỉnh bản thu đó.

Còi event `vehicle.horn:motorcycle|car|bus`, `port.horn`, còi người chơi và còi môi trường dùng `synthesizeHorn()` ngay; file còi được giữ để đối chiếu, không phải đường chính. Xe máy square+saw 420/505Hz, detune ±3 cent, high-pass300/low-pass3000Hz; độ dài120/300/700ms, attack4ms, release60ms. Ô tô400/500Hz, gain×1,36; bus160/205Hz, 600/900/1300ms; tàu87/110Hz, 1,8/2,1/2,4s. Pitch mỗi lần ±4%, gain ±1,5dB, panner theo tier; kết thúc thì disconnect node. Còi traffic vừa phát chặn còi aggregate cùng khung; không đổi tên event hay tệp traffic.

Đo đúng graph production bằng OfflineAudioContext48kHz: cả36 trường hợp (4 loại×3 độ dài×3 mức pitch) có onset dải420–520Hz ở10,67ms, dưới30ms; car−motorbike=2,643–2,709LU khi cùng gain/độ dài/pitch. Clip cũ: moto01/02/03 lần lượt438,17/365,67/495,67ms; car595,67ms; ship1158,17ms. Phương pháp onset: Hann1024, hop2,5ms, tổng năng lượng các bin421,875/468,75/515,625Hz; hai frame liên tiếp vượt max(−55dBFS, peak−20dB), ghi thời điểm tâm cửa sổ. LUFS có K-weight/gate BS.1770, clip<400ms pad tới một block. Đây là độ trễ tín hiệu tính từ lúc lên lịch, không phải đo FPS hay độ trễ GPU. Script `a7/horns.mjs`, số đo `horn-measurements.json`, 18 PNG trước/sau trong `spectrograms/`; phép so LU dùng gain random=.5, thử pitch .96/1/1.04.

47 bản full gốc SFX đều khớp SHA trong manifest. Pipeline dùng Chromium156 WebCodecs AudioEncoder Opus CBR48/32kbps, mono48kHz; mux Ogg tự viết theo RFC3533/7845, CRC-32/Ogg, lacing/continuation, OpusHead pre-skip312, granule và EOS trim. Mỗi output được decodeAudioData lại, đo và hiệu chỉnh gain. Giữ seam cyclic của loop; các one-shot cắt đuôi dưới−55dBFS với10ms đệm và fade8ms; complete/level giữ attack, fade60ms. Không mã hoá voice, music hay ambience. Fallback `encode_host.sh` có lệnh libopus48/32k chính xác, nhưng không dùng vì WebCodecs hỗ trợ. Unit test có vector CRC chuẩn và packet qua biên255/65025byte.

Chuẩn loudness: BS.1770 mono K-weight48kHz, block400ms/hop100ms, absolute gate−70LUFS rồi relative−10LU; clip ngắn hơn400ms zero-pad một block ở cả trước/sau. Không gọi RMS là LUFS. Toàn bộ94 output: mono; |ΔLU|≤0,300; đuôi dưới−55dBFS tối đa43,625ms; sample peak lớn nhất−0,870dBFS. Codec payload CBR đúng48/32kbps; bitrate cả container cao hơn ở clip ngắn do header, packet padding và Ogg, chi tiết `payloadKbps`/`containerKbps` ở JSON. `sfx-complete`504,229ms và `sfx-level`590ms, đều≤600ms.

Bảng dưới dùng bytes chưa gzip; “trước” là bản full gốc, “lite cũ” lấy metadata hiện hành. LUFS và thời lượng sau ghi full/lite; tất cả đo từ output giải mã, không đo master thay cho output.

| ID | Byte full cũ → mới | Byte lite cũ → mới | LUFS trước → full / lite | Giây trước → full / lite | Đuôi ms full / lite |
|---|---:|---:|---:|---:|---:|
| sfx-accept | 5011 → 3528 | 5011 → 2408 | -20.05 → -20.11 / -20.04 | 0.800 → 0.537 / 0.537 | 14.83 / 15.04 |
| sfx-bicycle-bell | 7335 → 4496 | 7335 → 3056 | -17.96 → -18.01 / -17.96 | 0.700 → 0.700 / 0.700 | 1.29 / 0.33 |
| sfx-book-close | 2606 → 1713 | 2606 → 1193 | -25.16 → -25.21 / -24.97 | 0.400 → 0.241 / 0.241 | 10.04 / 10.04 |
| sfx-book-open | 3663 → 1229 | 3663 → 869 | -27.96 → -27.81 / -27.94 | 0.500 → 0.154 / 0.154 | 6.33 / 1.33 |
| sfx-brake | 7587 → 3165 | 7587 → 2165 | -17.98 → -18.05 / -18.21 | 1.100 → 0.474 / 0.474 | 10.06 / 10.06 |
| sfx-bus-horn | 7307 → 6338 | 7307 → 4298 | -19.00 → -19.04 / -18.73 | 1.000 → 1.000 / 1.000 | 3.33 / 2.25 |
| sfx-button | 1331 → 1471 | 1331 → 1031 | -30.17 → -30.18 / -30.07 | 0.300 → 0.194 / 0.194 | 0.00 / 0.00 |
| sfx-camera | 2035 → 2076 | 2035 → 1436 | -23.84 → -23.86 / -23.79 | 0.300 → 0.300 / 0.300 | 0.00 / 0.00 |
| sfx-car-horn | 5309 → 4496 | 5309 → 3056 | -25.60 → -25.62 / -25.60 | 0.700 → 0.700 / 0.700 | 0.00 / 0.56 |
| sfx-complete | 7234 → 3286 | 7234 → 2246 | -20.06 → -20.11 / -20.11 | 1.600 → 0.504 / 0.504 | 22.67 / 24.17 |
| sfx-cyclo | 24287 → 12415 | 24287 → 8375 | -22.56 → -22.56 / -22.60 | 2.000 → 2.000 / 2.000 | 0.00 / 0.00 |
| sfx-delivery-bag | 5359 → 3770 | 5359 → 2570 | -27.25 → -27.29 / -27.21 | 0.700 → 0.579 / 0.579 | 10.02 / 10.04 |
| sfx-dog | 7367 → 2681 | 7367 → 1841 | -22.97 → -22.98 / -22.97 | 1.400 → 0.396 / 0.396 | 0.00 / 0.00 |
| sfx-engine-start | 15502 → 8395 | 15502 → 5675 | -18.58 → -18.66 / -18.63 | 1.600 → 1.341 / 1.341 | 6.04 / 5.29 |
| sfx-engine-stop | 7396 → 4375 | 7396 → 2975 | -17.93 → -17.99 / -17.91 | 0.800 → 0.684 / 0.684 | 7.21 / 5.52 |
| sfx-fan | 21646 → 18492 | 21646 → 12452 | -21.91 → -21.91 / -21.94 | 3.000 → 3.000 / 3.000 | 0.00 / 0.00 |
| sfx-foot-puddle-01 | 5293 → 1713 | 5293 → 1193 | -25.48 → -25.54 / -25.51 | 0.600 → 0.245 / 0.245 | 11.65 / 11.08 |
| sfx-foot-puddle-02 | 3180 → 2439 | 3180 → 1679 | -23.39 → -23.42 / -23.28 | 0.600 → 0.358 / 0.358 | 15.44 / 15.42 |
| sfx-foot-puddle-03 | 5587 → 2318 | 5587 → 1598 | -25.21 → -25.34 / -25.17 | 0.600 → 0.345 / 0.345 | 10.10 / 10.10 |
| sfx-foot-stone-01 | 2999 → 1955 | 2999 → 1355 | -25.02 → -24.94 / -25.00 | 0.450 → 0.286 / 0.286 | 0.00 / 0.00 |
| sfx-foot-stone-02 | 3027 → 1955 | 3027 → 1355 | -25.21 → -25.21 / -25.44 | 0.450 → 0.283 / 0.283 | 0.00 / 0.00 |
| sfx-foot-stone-03 | 3184 → 1955 | 3184 → 1355 | -24.87 → -24.86 / -25.17 | 0.450 → 0.280 / 0.280 | 0.00 / 0.00 |
| sfx-foot-tile-01 | 2412 → 745 | 2412 → 545 | -23.64 → -23.71 / -23.63 | 0.450 → 0.075 / 0.075 | 10.00 / 9.35 |
| sfx-foot-tile-02 | 2478 → 745 | 2478 → 545 | -23.95 → -24.00 / -24.18 | 0.450 → 0.082 / 0.082 | 9.40 / 9.50 |
| sfx-foot-tile-03 | 2627 → 745 | 2627 → 545 | -23.40 → -23.42 / -23.46 | 0.450 → 0.084 / 0.084 | 9.83 / 9.94 |
| sfx-gust | 11266 → 12415 | 11266 → 8375 | -22.04 → -22.05 / -22.03 | 2.000 → 2.000 / 2.000 | 1.31 / 0.60 |
| sfx-impact-car | 7892 → 3649 | 7892 → 2489 | -23.60 → -23.62 / -23.60 | 0.700 → 0.563 / 0.563 | 43.02 / 43.19 |
| sfx-impact-person | 8394 → 1834 | 8394 → 1274 | -22.43 → -22.42 / -22.47 | 0.500 → 0.256 / 0.256 | 0.00 / 0.00 |
| sfx-jump-land | 4897 → 4133 | 4897 → 2813 | -22.97 → -23.01 / -22.98 | 0.650 → 0.636 / 0.636 | 43.50 / 43.62 |
| sfx-knock | 6376 → 6190 | 6376 → 4190 | -21.95 → -21.99 / -21.98 | 1.000 → 0.990 / 0.990 | 41.35 / 41.69 |
| sfx-level | 10946 → 3770 | 10946 → 2570 | -20.00 → -20.06 / -20.05 | 1.800 → 0.590 / 0.590 | 4.69 / 4.73 |
| sfx-map | 2782 → 1350 | 2782 → 950 | -20.64 → -20.60 / -20.72 | 0.650 → 0.186 / 0.186 | 14.38 / 10.00 |
| sfx-marker | 3436 → 866 | 3436 → 626 | -24.36 → -24.27 / -24.30 | 0.350 → 0.110 / 0.110 | 9.90 / 10.06 |
| sfx-money | 4143 → 3770 | 4143 → 2570 | -26.73 → -26.66 / -26.80 | 0.600 → 0.576 / 0.576 | 21.65 / 17.60 |
| sfx-moto-horn-01 | 4074 → 3286 | 4074 → 2246 | -23.57 → -23.62 / -23.62 | 0.500 → 0.500 / 0.500 | 0.21 / 0.00 |
| sfx-moto-horn-02 | 5676 → 4496 | 5676 → 3056 | -21.71 → -21.79 / -21.57 | 0.700 → 0.700 / 0.700 | 0.50 / 0.27 |
| sfx-moto-horn-03 | 6185 → 5101 | 6185 → 3461 | -21.48 → -21.55 / -21.45 | 0.800 → 0.800 / 0.800 | 1.02 / 0.33 |
| sfx-notify | 2360 → 1955 | 2360 → 1355 | -19.95 → -19.92 / -19.92 | 0.400 → 0.281 / 0.281 | 10.06 / 10.06 |
| sfx-page | 2681 → 2681 | 2681 → 1841 | -21.77 → -21.74 / -21.70 | 0.400 → 0.400 / 0.400 | 0.00 / 0.02 |
| sfx-rain-tin | 23378 → 18492 | 23378 → 12452 | -22.85 → -22.80 / -22.84 | 3.000 → 3.000 / 3.000 | 0.00 / 0.00 |
| sfx-rain-umbrella | 23315 → 18492 | 23315 → 12452 | -21.99 → -22.00 / -21.93 | 3.000 → 3.000 / 3.000 | 0.00 / 0.00 |
| sfx-ship-horn | 14885 → 16650 | 14885 → 11210 | -22.10 → -22.08 / -22.13 | 2.700 → 2.700 / 2.700 | 3.60 / 3.60 |
| sfx-shop-bell | 9259 → 7548 | 9259 → 5108 | -24.30 → -24.32 / -24.27 | 1.200 → 1.200 / 1.200 | 9.56 / 9.88 |
| sfx-shutter | 12306 → 11904 | 12306 → 8024 | -23.08 → -23.01 / -23.12 | 2.200 → 1.920 / 1.920 | 14.85 / 10.83 |
| sfx-tea | 12105 → 12415 | 12105 → 8375 | -23.16 → -23.13 / -23.21 | 2.000 → 2.000 / 2.000 | 0.00 / 0.00 |
| sfx-thunder | 17060 → 18492 | 17060 → 12452 | -21.97 → -22.00 / -22.02 | 3.000 → 3.000 / 3.000 | 3.83 / 3.81 |
| sfx-wet-tires | 24082 → 18492 | 24082 → 12452 | -17.87 → -17.86 / -17.84 | 3.000 → 3.000 / 3.000 | 0.00 / 0.00 |

Full gốc tổng379,260byte; mới full274,477, lite186,157. `/work/evidence/out-assets/` có94 `.ogg.gz`, tổng gzip454,643byte, payload chưa nén460,634byte; `MANIFEST.json` có id/path/bytes/SHA256(uncompressed)/source/encoder/notes, `catalog-apply.json` có47 cặp. Đã giải gzip và kiểm lại toàn bộ94 hash/size. Catalog commit hiện tại giữ nguyên toàn bộ211 entry và storage SHA2a4e1d39; không ghi metadata output mới trước khi host có blob. Không có OGG, WAV, GLB hay asset nặng trong patch.

Ledger có211 dòng/id, status và SHA full khớp catalog. Sửa9 dòng CC0 nhầm ElevenLabs thành provider/model null; giữ nguyên mọi quyền, tác giả, URL, hash và biến đổi. 80 voice còn rights pilot, 70 voice giữ rights commercial đã có từ base; bật production không được coi là chứng từ nâng quyền. Nhạc giữ quyền cũ và status `disabled (owner 31/10: no rights evidence)`. Nhập đủ106 hồ sơ CC0 OGG/MP3 từ attachment, giảm đường dẫn máy Windows thành basename; giữ note/audition lịch sử trong hồ sơ nguồn. Cẩm nang ghi10 tác giả/15 trang nguồn CC0; cập nhật ba dòng audio trong SOURCES_PRE_C2C. `check_ledger` fail khi thiếu/trùng ID, status hoặc SHA lệch, CC0 còn provider AI.

Kiểm tra lệnh:

- `node --test tests/a7_audio.test.mjs`: 11/11 pass (`a7-tests.tap`), gồm sync base trùng byte, một dòng revert, apply SFX/ledger, rollback trước ghi khi input hỏng, sáu vai/nhạc OFF, codec fallback/cache/panner/variation/thunder/CRC.
- `node tools/audio/check_ledger.mjs`: pass211/211 (`ledger.log`).
- `node --test tests/pages/audio_production.test.mjs tests/voice_production_gate.test.mjs`: 5/5 pass (`production-tests.tap`); Pages ở đây là fixture Git nhỏ có kiểm byte/SHA và approval, không phải bản release đầy đủ.
- `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs`: {'tests': 753, 'pass': 733, 'fail': 18, 'skipped': 2} (`final-tests.tap`). Base:742 tests,725 pass,15 fail,2 skip (`base-tests.tap`). Ba lỗi tăng thêm là test cũ đòi music ON, không được đổi production để chiều test.
- `node tools/check_assets.mjs`: không chạy qua được trong hộp; thiếu Git object/storage đầy đủ, lỗi đầu ở `assets/audio/music/music-dawn.ogg` (`check-assets.log`). Pin/entry này không đổi so base.

Ba assertion ngoài phạm vi cần cập nhật trên host theo chính sách mới:

- `tests/audio.test.mjs:25`: “production origins cannot enable internal pilot” đòi `productionEnabled(music)===true`.
- `tests/audio.test.mjs:47`: “mic ducking without NPC speech is safe and preserves per-bus volume” đòi music gain0,28/0,8 trong trạng thái music OFF.
- `tests/audio_review.test.mjs:115`: “queued completion resumes once dialogue ducking clears” đòi tải music-complete.

15 lỗi đã có trên base, giữ nguyên tên để đối chiếu `base-tests.tap` và `test-comparison.json`:

- activities retain actual state counts and every authored coach key
- Esc and forced room/home closure release only dialogue ducking, cancel speech, and skip completion
- phone contact, call and quest labels have EN paths
- front door pictures and OG art match approved provenance
- invitation uses the site mode and preserves legal, age, identity and boot hooks
- first page code transfer delta stays under 10 KiB and art references have provenance
- tests/ld_queue_frontage.test.mjs
- tests/ld_queue_server.test.mjs
- dialogue adds a social line, keeps original story lines, language and completion action
- rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice
- rollback executes recovery in order when cleanup succeeds (all production calls stubbed)
- rollback executes recovery in order when cleanup fails (all production calls stubbed)
- save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock
- tests/ui3_brand.test.mjs
- tests/wave7_atlas.test.mjs

Nhóm lỗi base gồm thiếu Git history cũ, DOM/canvas mock thiếu `append`/`getImageData`, kỳ vọng UI/EN/provenance cũ, thiếu PGlite/ws/sharp và PowerShell, Chrome test hard-code đường Windows. Không cài dependency, không sửa các tệp ngoài phạm vi, không bỏ assertion. Các log runner bị ngắt ở lượt rà soát chỉ để chẩn đoán, không được dùng làm kết quả cuối.

Kiểm game bằng `/opt/box/game-shot.mjs`: solo lite640×360 đã vào game, ảnh không trống, 0 pageerror, 0 console.error, 0 HTTP/request/GLB lỗi; `shots/a7-solo/summary.json`, `title.png`, `01.png`. Playwright riêng `game-qa.mjs` dùng cache HTTP immutable và CDP, service workers bị chặn. Vì hộp thiếu storage Git/full assets, đây là kiểm chức năng trên cây nguồn, không chứng nhận bản Pages phát hành đầy đủ của OV7-C; không đo perf trên SwiftShader.

Playwright đã chơi120.0s, hoàn thành quest nấu bánh đa cua bằng nút nguyên liệu/Nấu (mở UI qua export hiện có; DOM click vì viewport nhỏ cắt panel gốc), không chèn completion/reward. Reload2 lần cùng browser context: sfx-button chỉ có1 lần transfer từ HTTP server; CDP báo cache ở lần sau. Các URL audio lặp lại đều không có transfer lần hai (11 transfer,4 response cache). Toàn bộ15 response audio không có music-* hay file còi; 0 pageerror, 0 console.error, 0 requestfailed. `game-qa.json` có functionalPass=true nhưng pass=false vì giọng V13/V14 chưa được nghe phát đúng byte; `validate-game-result.mjs` thoát1, ghi `game-gate.log`.

OV7-C về vai: đo audio thread bằng AudioWorklet trên captureStream, tách voice/master khỏi SFX/ambience/music. V05–V08 có speech.audible=true và peak>0. V13/V14 enabled và còn phụ đề VI/EN, nhưng FileAudio từ chối byte sai: hp_voice_001 mong4023byte/SHA586d… nhưng được cấp6159byte/SHA64cb…; hp_voice_003 mong4620byte/SHA7373… nhưng được cấp3444byte/SHA4f33…. Quét211 lite file:141 khớp,30 V13+40 V14 không khớp; entry giọng và pin hoàn toàn giống base. `input-assets-audit.json`, `held-role-probe.json`, `game-qa-attempt1.json` giữ bằng chứng. Không dùng peak dư từ giọng trước để kết luận một clip load-failed là audible. Hộp không có70 tệp đúng pin, không có mạng để lấy; giữ nguyên file/entry theo yêu cầu.

Các bước Claude cần thực hiện trên host:

1. Khôi phục đúng 70 file giọng V13/V14 từ storage pin2a4e1d3905dfa22c0ab415e413c5ffbee2bf737e và kiểm cảfull/lite. Không lấy những file lệch trong hộp làm nguồn mới. Chạy QA bằng context mới để tránh cache byte sai của thử nghiệm.
2. Mở evidence bằng công cụ hp-box của dự án (không dùng tar -x). Giải gzip từng `out-assets/assets/audio/sfx/*.ogg.gz` và `out-assets/assets_lite/audio/sfx/*.ogg.gz` vào **worktree nhánh assets-storage**, bỏ hậu tố `.gz`; kiểm bytes/SHA256 theo MANIFEST trước commit. Giữ tất cả voice/music/ambience và phần asset khác của storage. Commit94 blob ở nhánh storage rồi lấy SHA40hex mới. Không đưa blob vào nhánh code.
3. Trong worktree code đã nhận A7, chạy:

```sh
node tools/audio_catalog_sync.mjs --apply <evidence>/out-assets/catalog-apply.json --storage <sha40-moi>
node tools/audio/check_ledger.mjs
node --test tests/a7_audio.test.mjs
node tools/check_assets.mjs
```

4. Commit manifest/catalog/ledger được sync cùng nhau. `audio_catalog_sync` cập nhật size/hash/duration/channels của47 SFX và hash ledger; voice/music entries giữ nguyên. `check_assets` phải qua đủ byte của storage, không bỏ kiểm tra.
5. Cập nhật ba expectation music cũ trong phạm vi công việc được phép, rồi chạy lại full suite. Chạy OV7-C trên bản Pages mới: đủ6 vai audible + request đúng byte, ambience ON, music OFF/no fetch, cache qua2 reload và quest completion. Harness OV7-C cũ còn chờ stream nhạc và yêu cầu V13/V14 bị hold, cần chuyển tiêu chí theo quyết định31/10; không bật nhạc để làm harness cũ qua.

Chỉ commit cục bộ, không push/deploy. Các commit mã theo từng bước và có Co-Authored-By yêu cầu; music+loader+horns đã checkpoint trước mốc75phút. Bằng chứng nằm trong a7 (<50MB) và out-assets (<30MB); xem integrity.json/sfx-summary.json để kiểm lại số đếm. Giới hạn còn lại là byte giọng được cấp sai, test chính sách cũ và phép dựng release đầy đủ trên host.

STATUS: NO-GO: 70 tệp giọng V13/V14 không khớp pin; 3 test cũ đòi music ON chưa được phép sửa; cần check_assets và OV7-C trên bản release host.
