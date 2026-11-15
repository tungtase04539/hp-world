# GFX2FIXbRFU — Mac follow-up, 15/11/2026

GFX2FIXb_FIX: FAIL

Đã sửa đồng hồ lamp/light-grid, cửa sổ chuyển mây và guard lịch âm thanh QA frozen. Gate GFX2FIXb trên Metal đạt 34/34, hồi quy đạt 85/85; cả sáu phép đo temporal C1/C2/C6 trên PC/phone đạt MAD ≤0,10. OFF đạt zero-new-request và resource/shader trong A/A, nhưng pixel vẫn vượt A/A. C3 vẫn washout; phần cộng màn sáng được cô lập ở bloom trước FinalPass, tại owner ngoài WRITE_SET. Vì item 1 và pixel parity của item 3 chưa đạt, không phát Provides PASS.

## Phạm vi và điều kiện đo hiện hành

- Worktree `/Users/macstudio/hp-world-work/macq/wt/GFX2FIXbRFU`, branch `mac/GFX2FIXbRFU`. BASE duy nhất của job này: `dec82937a61c8fe0d6b7a574c3f7214ac0497cd7`. Tiền điều kiện nội dung `gfx4a_cloudBaked`, `setWaterLevelAt` và test regional đều đạt; không dùng log/ancestry hoặc local noibo làm tiền điều kiện. [intake-and-blockers.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFU/intake-and-blockers.json).
- Chromium 157.0.8103.51, Apple M5 Ultra, ANGLE Metal; browser headless thật, qua repo gpulock, port 0. Giữ Date/performance/RAF native; chỉ seed Math.random=314159. Cùng pin asset local `9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e` ở BASE/final, không tải/cài/repin.
- PC: T3, 1280×720 DPR1. Phone: T1, viewport 390×844 DPR3, ảnh 1170×2532 và draw buffer 585×1266. Camera/date/hour/weather từ golden scenes và MAC_ATTACH; cloud fallback seed=1.
- Mỗi cảnh thử settle tối đa 15s, sau đó đúng 40 frame đã render. Ba ảnh C1/C2/C6 cách nhau 30 rendered frame; đo đủ ba cặp, không mask. Mọi lượt/failure được giữ. Chỉ đo lại ma trận final một lần sau thay đổi clock thực, có plan trước ở [final-off-plan.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFU/final-off-plan.json); không retry theo metric.
- Cả 10 cảnh ON cuối vẫn báo `streetReady=FAILED`, `settled=false`. Có 404 font/audio của asset pin; ON còn báo `Facade exceeds flat material rectangle limit` tại `js/gfx/materials/facade_card.js:440` (ngoài WRITE_SET). Lỗi và trạng thái scene được giữ trong [capture-warnings.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFU/capture-warnings.json). Không gọi các ảnh này là strict whole-scene/Gate B pass.
- Bảy boot `final-clock-*` có toàn bộ source hash quan sát được trùng mã cuối. [current-source-checks.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFU/current-source-checks.json). Inventory giữ 297 PNG, gồm frame gốc, bản copy owner và ảnh diff có nhãn; một identity-LUT trial RGB sai định dạng được đánh dấu invalid, loại khỏi kết luận. [frame-inventory.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFU/frame-inventory.json).
- Chỉ sửa bảy file JS thuộc WRITE_SET, một test và báo cáo này. 15 file bảo vệ byte-identical; Activities tabs, Board host v1, fishing/kite hold split và gfx2 default OFF giữ nguyên. [contracts.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFU/contracts.json). Không sửa generated data/flags/profile/budget/installer/post/street/assets hoặc các source-text tools.

## 1. C3 07:00 cloudy: đã cô lập nguyên nhân, chưa sửa look

Weber = `abs(Yfog−Yrail)/Yfog`, Y từ sRGB tuyến tính Rec.709. Cố định railing `(89,386,4,31)` và nền fog `(96,386,7,31)` trên PC T3 1280×720; không thay rectangle/mask/tolerance. BASE và final cho cùng số liệu:

| Đối chứng C3 | BASE Weber | Final Weber |
|---|---:|---:|
| Height OFF | 0.164593729 | 0.164593729 |
| Height OFF, exposure=1 | 0.311077085 | 0.311077085 |
| Height OFF, fog RGB ×0,25 | 0.164095923 | 0.164095923 |
| Height OFF, distance density=0 | 0.164169562 | 0.164169562 |
| Height OFF, identity LUT đúng định dạng | 0.161504301 | 0.161504301 |
| Height OFF, bloom contribution=0 | 0.791861957 | 0.791861957 |

Exposure hiện hành 1,925566083; bloom strength 0,250681668, threshold 0,519150797, radius 0,5. Readback scene-linear railing trước/sau bloom là `[0.041478,0.047436,0.035791]` → `[0.323441,0.334337,0.324128]`; nền fog `[0.244596,0.239174,0.209794]` → `[0.527891,0.527477,0.499587]`. Màn sáng đã xuất hiện trước tone map/sRGB/LUT. Đổi LUT/fog không giải thích được mức giảm contrast; bloom=0 trong ablation nâng Weber từ 0,164594 lên 0,791862.

Owner chính xác: `js/gfx/xb4_install.js:393` bật bloom cả ban ngày và chia threshold cho exposure; `lib/jsm/postprocessing/UnrealBloomPass.js:520` nhân 3 và cộng năm mip blur. Đây là chuỗi bị deny của job. `js/daynight.js:456` vẫn đặt adaptation, `:519` cập nhật horizon/FogExp2; `js/gfx/finalpass.js:39` xử lý đầu ra nhưng không phải nơi thêm màn sáng đã đo. Không sửa FinalPass vì điều kiện “root cause proven there” không đạt; không bù look bằng một knob khác để che bloom.

**Item 1 chưa giao được fix hoặc witness BASE-red → final-green cho C3.** Các ảnh bỏ bloom chỉ là diagnostic, không phải runtime final hoặc art approval. Dawn palette, exposure law, LUT và fog tint không đổi; giữ C4 final để owner xem mood. Số liệu đầy đủ: [c3-contrast.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFU/c3-contrast.json); manifest/readback: [final-clock-c3-pc/manifest.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFU/final-clock-c3-pc/manifest.json); gallery: [owner/index.html](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFU/owner/index.html).

## 2. Đồng hồ frozen và temporal

`light/index.js:18` chỉ cộng realSeconds khi không frozen; lamp stagger 90s và HPS warm-up 75s nhận đồng hồ đó. `lightgrid.js:277` dừng elapsed, giữ explicit source/camera edits có hiệu lực, không tích giờ pause để catch-up sau resume.

Lượt diagnostic đầu phát hiện thêm phone C2 MAD sky/facade `1,191683258 / 2,752588583`, C6 `0,921552204 / 0,145505962`. Light-grid stats đã đứng nhưng cloud mix vẫn chạy. `clouds.js:115` trước đó lấy phase trực tiếp từ native timestamp window; `weatherfx.js:123` còn giữ canonical window sau QA force tức thời. Nay authored cloud window giữ phase khi frozen và chỉ cộng active dt khi resume; một snapshot cửa sổ mới vẫn áp dụng được. `tod.js:58` tôn trọng rendered destination cloud endpoint, giữ ưu tiên explicit transitionT và interpolation native thông thường. Hai frame set thất bại được giữ ở `final-on-phone`, số liệu [temporal-initial.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFU/temporal-initial.json).

Ngưỡng 0,10 mean absolute RGB byte delta không đổi. PC sky `(0,0,1280,200)`, facade `(0,200,1280,300)`; phone sky `(0,0,1170,850)`, facade `(0,850,1170,1350)`. Bảng lấy maximum của ba cặp ảnh, không mask:

| Thiết bị/cảnh | BASE sky / facade | Final sky / facade | Kết quả |
|---|---:|---:|---|
| pc / C1 | 0.000000000 / 0.006485243 | 0.000000000 / 0.006485243 | PASS |
| pc / C2 | 0.000000000 / 0.000000000 | 0.000000000 / 0.000000000 | PASS |
| pc / C6 | 0.000000000 / 0.043649306 | 0.000000000 / 0.040377604 | PASS |
| phone / C1 | 0.000000000 / 0.000000000 | 0.000000000 / 0.000000000 | PASS |
| phone / C2 | 0.000000000 / 0.000000000 | 0.000000000 / 0.000000000 | PASS |
| phone / C6 | 0.000000000 / 0.008203651 | 0.000000000 / 0.000000000 | PASS |

BASE mới cũng đạt cả sáu phép đo; không dùng các ảnh này làm witness đỏ, không trình bày 1,44 của job trước thành mức giảm nhân quả của lượt mới. Witness clock là assertion red trên BASE: pause giữa warm-up, không dirty render khi đứng, resume đúng active dt; cửa sổ cloud thật cũng pause/resume. [temporal.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFU/temporal.json) chứa mọi cặp. Street settlement chưa đạt nên đây là bằng chứng clock/MAD tại các frame đã lưu, không chứng nhận toàn cảnh.

## 3. OFF: đủ hai cặp A/A mỗi thiết bị, còn FAIL pixel

Mỗi thiết bị có cặp BASE a1/a2 và cặp final-clock a1/a2: tổng hai A/A pair, bốn boot độc lập. Mỗi boot đủ 14 ảnh của tám cảnh. So BASE→final a1 và a2 với maximum A/A của **đúng frame**; không dùng maximum toàn ma trận để miễn một frame. Resource/shader dùng multiset delta với cùng A/A bound, gồm CPU buffers/textures/mips/canvas, instanceMatrix/instanceColor và linked GLSL. Render-target texels được kiểm bằng ảnh; không tuyên bố đã hash riêng mọi GPU-only buffer.

Guard ở `audio_files.js:52` chỉ giữ lịch automatic ambience khi `qaAllowed && qa=1 && timefreeze=1`; injected clock và native Web Audio clock giữ nguyên. `audio/weather_sfx.js:106` không phát cue tự động theo tuổi native của thời tiết khi QA frozen. Public/live playback vẫn dùng native clock, có test control. Không đổi ambient recipe hoặc RNG của NPC.

| Thiết bị / cặp | Max full-image MAD | Frame trong A/A | Path mới ở vế phải |
|---|---:|---:|---:|
| pc / BASE A/A | 0.551372251 | đối chứng | 1 |
| pc / final A/A | 0.554229601 | đối chứng | 0 |
| pc / BASE vs final a1 | 0.554049117 | 13/14 | 0 |
| pc / BASE vs final a2 | 0.556743707 | 12/14 | 0 |
| phone / BASE A/A | 0.331478443 | đối chứng | 0 |
| phone / final A/A | 0.272569796 | đối chứng | 0 |
| phone / BASE vs final a1 | 0.310890572 | 14/14 | 0 |
| phone / BASE vs final a2 | 0.353387973 | 13/14 | 0 |

Cả bốn BASE→final comparison đều **zero new paths**, resource/shader nằm trong A/A (14/14 mỗi comparison). Pixel vẫn FAIL:

- PC a1/C4: `0,000007595486` > A/A `0,000004701968`.
- PC a2/C4: `0,000005063657` > cùng A/A bound; PC a2/C5: `0,556743706597` > `0,554229600694`.
- Phone a2/C5: `0,353387972977` > `0,331478443445`. Phone a1 đạt 14/14; không dùng pair xanh này để miễn pair kia.

Trong tám boot OFF hiện hành, `hp_voice_074.ogg` không tái hiện ở cả BASE/final; `npc4_P3_l1_f0.glb` có mặt trong cả bốn boot phone. Gust có ở BASE PC a2 và BASE phone a1, không có trong bốn boot final. Không tuyên bố đã tái hiện voice/NPC anomaly của job trước.

Không nới bound dù C4 chỉ vài pixel. Diff C5 cho thấy vệt mưa đổi pha; owner pointer `js/weatherfx.js:147,153,193` cấp native milliseconds cho wet/rain `uTime` khi hour frozen. Shader `:16,19` dùng phase đó cho hạt/splash. File này ngoài WRITE_SET. Chưa có ablation riêng để quy mọi pixel cho mưa. CPU delta quan sát được là `aSignBorn`; instance delta là `traffic_signal_lamps` (clock `js/traffic_rules.js:2–4`, cập nhật `js/traffic_signals.js:209`). Không gán toàn bộ sai khác cho audio, NPC hoặc “capture noise”.

OFF vẫn fetch các module sky/fog qua static import, nhưng không install sky dome; không nói sai rằng OFF không load module. Bảy boot final hash đều khớp mã cuối. Ma trận trước sửa cloud clock cũng giữ nguyên, chỉ dùng làm lịch sử, không thay thế final bằng lượt đẹp hơn. [off-parity.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFU/off-parity.json), [off-parity-initial.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFU/off-parity-initial.json), [off-difference-locations.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFU/off-difference-locations.json).

## 4. Art note C1/C6

**BASE T1/C6 đã có fleck=0, không phải red witness.** Probe fallback shader sản xuất trên Metal cho BASE/final: T3 C1=50 mass, C6=37; T1 C1=14, C6=6; sub-10 CSS-px bright component=0 ở cả tám probe. Morphology/baked coverage không đổi trong follow-up; chỉ có clock plumbing. [cloud-owner.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFU/cloud-owner.json).

Đã xem ảnh C1 sunset tại 1280×720 và 390×844 DPR3: các khối mây sáng mềm còn hiện diện, không thấy chấm sáng cô lập dưới 10px theo metric đã chốt. Full game frame của mã cuối và C6 note được copy dưới [owner/index.html](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFU/owner/index.html); các cloud probe được ghi riêng, không giả làm whole-scene capture. Không thêm blur/noise/mask, không tắt mây.

## Kiểm thử và selector

- Test mới tự-register ở statement đầu, repo imports động sau đó. BASE: **1 pass / 8 assertion fail** trong chín ca, giống ở plain/preload; không import/setup/skip/timeout red. [red-followup-nine-plain.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFU/red-followup-nine-plain.log), [red-followup-nine-preload.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFU/red-followup-nine-preload.log).
- Final mới: 9/9 plain; nhóm clock + stability + TOD/cloud đạt 28/28 preload. [green-followup-cloud-plain.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFU/green-followup-cloud-plain.log), [green-clock-preload.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFU/green-clock-preload.log).
- Sau chỉnh sửa cuối: toàn bộ `gfx_gfx2fixb_*` chạy `GFX2FIXB_NATIVE=1` qua gpulock, **34/34, zero skip**, renderer Metal. [gfx2fixb-final-native.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFU/gfx2fixb-final-native.log). Toàn bộ `gfx_xb4a_*`, `gfx_xb4d_*`, `gfx_xb4h_patches`: **85/85, zero skip**. [regression-final.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFU/regression-final.log).

```text
HPW_MAC_GPU_SLOTS=1 GFX2FIXB_NATIVE=1 timeout 10800s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base dec82937a61c8fe0d6b7a574c3f7214ac0497cd7 --files-from E/regression-manifest.txt --run --no-cache --concurrency 1 --test-timeout 1500000
TEST_SELECT pass=1083 fail=18 files=93 ms=1543279 skip=18
```

`E` = `/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFU`. Manifest 24 seed test files; closure 94/1855, full=no; Darwin quarantine một file nên chạy 93. Đợi slot 76264ms là queue bình thường. Browser test có sẵn trong closure chạy headless như selector chọn. Không chạy full suite. Plan cuối vẫn đúng cùng 94 files: [selector-closure-check.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFU/selector-closure-check.json). Selector đã chạy trong lúc bổ sung cloud-clock; 34+85 gate sau đó xác nhận mã cuối, không gọi toàn bộ 93 file là lần chạy lại trên hash cuối.

18 fail đều tái hiện đúng lỗi/value trên pinned BASE và test source byte-identical: NX86 Linux prctl (4), NX07/NX75 Linux supervisor (6), build_pages source-text refusal (2), RGCLEAN3b (2), RGCLEAN3c (1), RGCLEAN3n (3). Các oracle census cũ/missing historical fixture là lỗi BASE, không chỉnh chúng. [base-env-comparison.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFU/base-env-comparison.json): 18/18 identical. Logs: [base-env-control.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFU/base-env-control.log), [base-pages-control.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFU/base-pages-control.log), [base-rgclean3n-control.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFU/base-rgclean3n-control.log), [test-select.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbRFU/test-select.log). `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là base/env. Đây không phải lý do NO-GO của deliverable.

Fixture deploy_pages chỉ stub/dry-run/refusal, không deploy hoặc đọc credential thật. Mọi long command có timeout; không push/deploy/download/install/paid API, không child agents, không đọc auth homes hoặc secrets, không signal/kill process của job khác hoặc dùng pkill/killall.

## Test oracles updated

Follow-up này không sửa assertion ngoài WRITE_SET. Tám witness assertion đỏ trên BASE được thêm trong test sở hữu; không xóa test hoặc nới assertion. Các oracle update của job GFX2FIXbR được giữ ở phần lịch sử, không tính là edit của RFU.

## Incidental

Không có census/registry incidental edit. Không sửa KNOWLEDGE vì WRITE_SET không cho phép; kiến thức mới và owner pointers được ghi tại báo cáo này.

## Bàn giao

Item 2 đạt clock/MAD gate tại các frame được lưu, item 4 được xác nhận và ghi đúng T1/C6. Item 1 cần owner bloom `xb4_install.js:393`/`UnrealBloomPass.js:520`; item 3 cần OFF pixel parity, trước hết xem native rain/wet clock `weatherfx.js:147,153,193` và controls đã giữ. Street/facade settlement vẫn chưa đạt; xem manifest trước khi dùng ảnh để art approval. Không đổi PASS marker khi chưa đủ ba điều kiện.

<details>
<summary>Bằng chứng GFX2FIXbR tiền nhiệm — giữ đầy đủ, các BASE/path/số liệu dưới đây chỉ thuộc job trước</summary>

# GFX2FIXbR — báo cáo Mac, 15/11/2026

GFX2FIXbR historical marker: FAIL

Đã sửa morphology của mây fallback, bind datum nước vùng, đồng bộ độ chói height fog lúc bình minh và đóng băng hai đồng hồ fog/cloud thuộc phạm vi. Kiểm thử ứng viên đạt 25/25 ở cả Node thường và preload; hồi quy XB4a/XB4d/XB4H đạt 85/85. Chưa đủ điều kiện Provides: C3 vẫn washout khi height pass tắt; light-grid C6 vẫn đổi khi frozen; OFF chưa đạt pixel/resource/request parity. Các lỗi kiểm thử tồn tại trên BASE được tách riêng, không phải lý do NO-GO này.

## Snapshot, phạm vi và cách đo

- Worktree `/Users/macstudio/hp-world-work/macq/wt/GFX2FIXbR`, branch `mac/GFX2FIXbR`; BASE duy nhất `a993c2e505a6f53b08ee9c1ca46e1e50d894486b`. Ba tiền điều kiện nội dung đều đạt: `setDistanceFog`, `gfx4a_skyLod`, và test geometry tồn tại. Không dùng log/ancestry để xác nhận snapshot; không so với local noibo.
- Node 24.22.2, Darwin arm64, Chrome 157.0.8103.51; renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. Browser headless thật, qua repo gpulock, `HPW_MAC_GPU_SLOTS=1`, listener port 0. Đây là bằng chứng Metal của Mac lane, không phải chứng nhận RTX/D3D11.
- Giữ Date/performance/requestAnimationFrame native; chỉ seed Math.random=314159 cho fixture. Cloud fallback seed=1. Không thêm noise theo frame, blur, gradient thay mây, tắt mây, đổi mask/tolerance hoặc retry cùng mã đến khi xanh.
- Giữ chính xác camera/date/hour/weather/wetness từ MAC_ATTACH. PC T3 1280×720 DPR1; phone T1 390×844 DPR3, buffer 585×1266, ảnh gốc 1170×2532. Mỗi cảnh thử settle tối đa 15 giây, rồi đúng 40 frame đã render; không đợi metric xanh. Tất cả 16 toàn cảnh ứng viên vẫn báo street settle FAILED. Không nâng các ảnh này thành strict whole-scene pass.
- Asset pin local `0120be106238e95d8db230ce960061a1defa15ec`, 2.798 file / 1.648.302.708 byte, chung BASE/ứng viên; không download, repin hoặc thay asset. Một số font/audio hiện hành không có trong pin này; 404 và lỗi facade/street được giữ trong từng manifest.
- Chỉ bốn file runtime thay đổi: clouds.js, sky2.js, fog2.js và plumbing XB4 fog có guard trong daynight.js. Flags/profile/budget/data/post/installer/street/assets, Activities tabs, Board v1 và fishing/kite hold split không đổi. gfx2 tiếp tục default OFF. [contracts.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/contracts.json)
- [Báo cáo trước follow-up](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/GFX2FIXb_REPORT.base.md) được giữ nguyên; số liệu hiện hành nằm trong báo cáo này. Commit, source hashes và trạng thái cuối ghi ở [part.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/part.json).

## 1. Mây và độ rõ bình minh

Nguyên nhân mây: octave 128-cell được tăng biên độ gấp bốn octave envelope 64-cell; ngưỡng clear-sky chỉ giữ đỉnh lattice nhỏ. Shader còn threshold raw noise sau mip averaging. Đó là nguồn fleck hồng/sáng, không chỉ là lựa chọn LOD.

Fallback mới dùng envelope tuần hoàn 8-cell, detail giảm nửa biên độ mỗi octave và domain warp tuần hoàn 4-cell từ cùng seed. Coverage được resolve trước khi tạo mip của sky array, nên pixel footprint lọc coverage thay vì threshold giá trị raw đã trộn. Texture/pass/resolution không tăng. Shadow pair và decoded/authored masks giữ hợp đồng raw-mask cũ; CPU sky mirror hiểu cờ baked coverage.

Probe shader sản xuất, coverage support ≥7/255, bright peak ≥26/255, component có cả hai cạnh dưới 10 CSS pixel là fleck. Đây là observer riêng; không dùng mask để bỏ pixel của ảnh full-color, temporal hoặc OFF. Các khối mây lớn phải còn hiện diện.

| Profile | C1 BASE → hiện tại | C2 | C6 | C7 |
|---|---:|---:|---:|---:|
| T3 | 102 → 0 | 117 → 0 | 109 → 0 | 100 → 0 |
| T1, DPR3 | 4 → 0 | 1 → 0 | 0 → 0 | 0 → 0 |

BASE T1/C7 còn thất bại vì mất khối mây lớn; ứng viên giữ khối mây ở cả tám probe. BASE T1/C6 đã đạt metric này, không được kể là một witness đỏ. [cloud-morphology.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/cloud-morphology.json) chứa component đầy đủ. `cloud-development-3` có đúng hash clouds/sky2/tod hiện tại; hash fog cũ không tham gia probe mây riêng này. Hai lượt toàn cảnh `on-radiance-*` có toàn bộ source hash hiện hành khớp. [current-source-checks.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/current-source-checks.json)

C4: palette sunrise cũ có luminance linear 0,723980 trong khi chân trời scene chỉ 0,117705 và exposure=4. `setDistanceFog(density,color)` nay giữ tỷ lệ màu authored, lấy độ chói từ FogExp2 của scene. Uniform mới `[0.14435936,0.11281031,0.08770907]`; core=0,06, amount=1, coreTop=4m và fadeTop=11m giữ nguyên. Không sửa global exposure hoặc density law.

Đo cùng hình chữ nhật cột lan can `(815,399,3,20)` và nền `(824,399,10,20)`, luminance sRGB tuyến tính: Weber contrast 0,138024 → 0,196844, tăng 42,6%; ảnh vẫn đọc là sương. ΔY tuyệt đối giảm 0,080630 → 0,046256 khi toàn cảnh tối đi; không dùng riêng số Weber để tuyên bố art approval. Đây là cải thiện diagnostic có witness BASE-red, chưa phải whole-scene certification. [c4-contrast.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/c4-contrast.json)

C3 vẫn washout khi tắt height pass. C3 07:00/cloudy có exposure=1,925566 và FogExp2 RGB `[0.67221899,0.69870367,0.71404026]`. Đối chứng height-off và height-off/exposure=1 giữ ở gallery; giảm exposure giúp nhưng không loại hết màn sáng. Owner cần xem `js/daynight.js:456–458` (adaptation, maxGain=4 ở dòng 64), `js/daynight.js:519–529` (horizon/FogExp2 colour) và `js/gfx/finalpass.js:39–45` (tone mapping → sRGB → LUT). Các đoạn đó nằm ngoài plumbing được phép; không sửa để ép ảnh đạt. Height pass không phải nguyên nhân duy nhất; nguyên nhân cuối cùng trong chuỗi look chưa được cô lập hoàn toàn.

[Gallery BASE/ứng viên PC và phone, kèm ablation](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/gallery.html). Khung chính: [PC C1](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/on-radiance-pc-ablation/C1-0.png), [phone C1](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/on-radiance-phone/C1-0.png), [PC C4](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/on-radiance-pc-ablation/C4-0.png), [PC C3 height-off](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/on-radiance-pc-ablation/C3-height-off.png).

## 2. Datum nước vùng

`terrain.waterLevelAt` được bind qua guard XB4 đến pass và patch T1. Alpha của extended-shore texture thuộc fog mã hóa min/span cao độ nước vùng; hai lượt raster lan surface gần nhất qua bờ khô. Shader integral, vị trí lấy light-grid và wisp cùng dùng datum; không đổi texture nước nguồn hay density law, không thêm GPU texture/pass.

C3 far ray: eye `[-1179.8,3.6,150.6]`, world `[-1041.723877,1.219112,19.793236]`, dài 190,213318m. Terrain=1,1m; shader BASE=0, hiện tại=1,100000024m. CPU midpoint độc lập 40.000 bước với tham số thực của draw cho integral 6,65746612549; shader mới 6,65746641159 (sai số 2,86e-7), BASE 6,60941410065 (sai số 0,0480520). Factor mới lệch CPU 3,81e-8. Near/mid là bờ khô: giá trị terrain=0 không phải datum nước được kéo sang bờ; dữ liệu thô vẫn giữ rõ điều này. [regional-c3.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/regional-c3.json)

Test GPU riêng dùng terrain API thật, shore all-water có nhãn rõ và FOG_GLSL thật ở T3/T1; so density reference, sai số datum <0,005m và factor <0,00002. Đây là fixture số học, không thay scene trong các ảnh acceptance. Cả witness regional và guard binding đỏ trên BASE, xanh trên ứng viên.

## 3. Temporal

Fog drift/evolve và forced cloud crossfade nay dừng theo `timefreeze`, resume không catch-up. Native clocks không bị thay thế. Ngưỡng giữ nguyên 0,10 mean-abs RGB byte delta; tất cả ba cặp của ba frame được đo, không mask. Vùng PC: sky `(0,0,1280,200)`, facade/bloom `(0,200,1280,300)`; phone: `(0,0,1170,850)` và `(0,850,1170,1350)`.

| PC, maximum MAD | BASE sky / facade | Hiện tại sky / facade |
|---|---:|---:|
| C1 | 0 / 0 | 0 / 0 |
| C2 | 0 / 0 | 0 / 0 |
| C6 | 0,329315 / 1,468176 | 0,320053 / 1,442927 — FAIL |

Phone hiện tại: C1/C2 bằng 0; C6 sky=0, facade=0,004772. Không lấy kết quả phone hoặc một lượt diagnostic xanh để miễn PC C6. Các lượt trước có C1 biến động và toàn bộ frame/log vẫn được giữ, có nhãn nguồn cũ. [temporal.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/temporal.json)

Observer sáu frame riêng trên BASE và ứng viên xác định thêm nguồn thay đổi: `js/gfx/light/index.js:18` cộng realSeconds bỏ qua timefreeze; dòng 22 chuyển nó vào lampActivity. `js/gfx/light/lamps.js:75,79` có stagger 90s và HPS warmup 75s; `js/gfx/light/lightgrid.js:280–289` refresh texture mỗi giây khi nguồn đổi. Khi frozen=true ở C6, staticRenders tăng 38→46, staticSplats 21→23 ở cả BASE và ứng viên. Ứng viên giữ nguyên mọi uniform số/vector của sky/fog, LUT, exposure, drift=0; grid samples/digests vẫn đổi. Đây là animation thật còn sống trong file bị deny, không đủ cơ sở gọi là lỗi screenshot. [temporal-cause.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/temporal-cause.json)

## 4. OFF và hai cặp A/A

Tám boot độc lập: BASE aa1/aa2 và ứng viên aa1/aa2 cho PC/phone. Mỗi boot PC đủ 14 tọa độ, phone 11; ba frame tại C1/C2/C6, giữ mọi frame. So decoded RGBA chính xác, shader/resource digest và tập request path. Không hợp nhất request giữa các lần chạy để che đường dẫn mới.

| Thiết bị / cặp | Ảnh exact | Shader exact | Resource exact | Request thêm ở vế phải |
|---|---:|---:|---:|---|
| PC BASE A/A | 1/14 | 14/14 | 0/14 | 0 |
| PC ứng viên A/A | 11/14 | 0/14 | 0/14 | voice/hp_voice_074.ogg |
| PC BASE→ứng viên aa1 | 1/14 | 0/14 | 0/14 | 0 |
| PC BASE→ứng viên aa2 | 11/14 | 0/14 | 0/14 | voice/hp_voice_074.ogg |
| Phone BASE A/A | 10/11 | 11/11 | 0/11 | assets_lite/npc4_P3_l1_f0.glb |
| Phone ứng viên A/A | 10/11 | 11/11 | 0/11 | 0 |
| Phone BASE→ứng viên aa1 | 10/11 | 11/11 | 0/11 | assets_lite/npc4_P3_l1_f0.glb |
| Phone BASE→ứng viên aa2 | 10/11 | 11/11 | 0/11 | 0 |

Không boot OFF nào load `/js/gfx/weather/fog2.js` hoặc `/js/gfx/sky/sky2.js` trong navigation ứng dụng. Request ứng dụng được ghi từ index.html, tách bootstrap numeric fixture trước navigation. Không có đường dẫn gust thêm ở đối chiếu hiện hành. Tuy nhiên zero-new-request vẫn FAIL do voice/NPC; A/A bất định và guard không đủ để chứng nhận toàn bộ khác biệt là capture noise. [off-parity.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/off-parity.json)

Owner pointers cho request bất định: `js/audio_files.js:46–47` dùng Math.random và performance.now, `js/ambience_layers.js:169–175` lập lịch/chọn voice; `js/audio/weather_sfx.js:6,23,55–56` dùng wind≥0,45, interval 40→12s và native weather age cho gust. Không sửa audio/NPC/streaming. Chưa cô lập hết resource/shader digest khác nhau. Digest hiện bao phủ CPU geometry/texture/mip/canvas và linked GLSL; không hash riêng instance matrices hoặc GPU-only texels, nên không tuyên bố proof hoàn chỉnh.

## Kiểm thử và selector

- Thêm 13 ca; trong tập 15 ca witness (gồm hai ca binding đã có), BASE có 3 pass / 12 assertion fail ở cả hai chế độ, không setup/import/skip/timeout red. T1/C6 đã đạt trên BASE; hai ca binding cũ tiếp tục đạt. [red-plain-latest.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/red-plain-latest.log), [red-preload-latest.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/red-preload-latest.log).
- Ứng viên: 25/25 plain và 25/25 preload, zero skip. Các test mới tự load register ở statement đầu, import repo động sau đó. [green-plain-final.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/green-plain-final.log), [green-preload-final.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/green-preload-final.log).
- Hồi quy được chỉ định: 85/85, zero skip. [regression-final.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/regression-final.log).

```text
HPW_MAC_GPU_SLOTS=1 python3 E/deadline.py 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base a993c2e505a6f53b08ee9c1ca46e1e50d894486b --files-from E/regression-manifest.txt --run --no-cache --concurrency 1 --test-timeout 1500000
TEST_SELECT pass=981 fail=14 files=81 ms=941975 skip=18
```

`E` trong command là `/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR`. Manifest 23 seed gfx tests chọn safe closure 82/1829, 81 file chạy sau Darwin skip. [test-select.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/test-select.log). Trong 14 fail, một regex XB4d ghim datum cũ được cập nhật theo item 2 và đã xanh ở hồi quy 85/85. 13 fail còn lại tái hiện trên BASE: E10 census 1, NX86 Linux libc 4, NX07/NX75 Linux supervisor 6, build_pages source-text refusals 2. So khớp giữ nguyên assertion/value, chỉ chuẩn hóa prefix đường dẫn checkout. [base-env-comparison.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/base-env-comparison.json). Lượt BASE đầu thiếu local PGlite tạo thêm một setup red; không dùng red đó làm đối chứng; sau khi symlink dependency local, control v2 đạt 3 pass / 6 fail đúng hiện tượng gốc. Không install.

SELECTOR_FULL_SKIPPED: graph mặc định chọn 1829/1829 vì fixture mới được 62 tests dùng (>40). Theo ngoại lệ SELECTOR FULL của task, không chạy full suite; dùng explicit manifest gồm các gfx2fixb mới và toàn bộ regression được chỉ định. [selector-plan.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/selector-plan.log), [selector-explicit.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/selector-explicit.json).

Selector bổ sung chỉ seed oracle vừa cập nhật, timeout vẫn 5400s; chờ slot 513468ms là trạng thái queue, không phải NO-GO. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` giữ nguyên phân loại base/env. Kết quả bổ sung: `TEST_SELECT pass=882 fail=13 files=59 ms=678897 skip=18` (59 file thực chạy; cả 13 fail là BASE/env, oracle XB4d đã xanh). [test-select-oracle.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/test-select-oracle.log)

Các browser test có sẵn do selector chọn được chạy headless. Fixture deploy_pages chỉ dry-run với stub_wrangler và guard refusal; không có deploy hoặc đăng nhập thật. Các gate mới dùng Node và Chromium/Metal qua fixture, không có dịch vụ ngoài hay paid API.

## Test oracles updated

Áp dụng ngoại lệ “TEST ORACLES OUTSIDE WRITE_SET” (orchestrator 14/11) trong yêu cầu. Không xóa test hoặc đổi assertion không liên quan.

| File:line | Trước → sau | Quyết định được viện dẫn |
|---|---|---|
| tests/gfx_xb4a_clouds.test.mjs:50,55 | Probe 600m (`-300…300`) → full tile 6000m (`-3000…3000`); đổi title cho đúng vùng. Giữ ≥5 component và area≥4 pixel. | Item 1 và art-director: soft coherent cloud shapes, không dot-grid/fleck; cửa sổ 600m cũ ghim tần số cao mà task buộc loại bỏ. |
| tests/gfx_xb4a_grain.test.mjs:23,29 | Bốn pedestrian views ở tâm → thêm offset 1/2km khắp cùng tile, cùng tia và vùng view. Giữ Laplacian, crossfade và ≥2 edge. | Cùng quyết định item 1: mây coherent có thể phủ toàn cửa sổ 600m cũ; vẫn phải có nhiều mass/edge trên tile, không fallback phẳng. |
| tests/gfx_xb4d_contract.test.mjs:60 | Regex `gfx4d_waterLevel+gfx4d_coreTop*0.5` → `gfx4d_waterLevelAt(gfx4d_world.xz)+gfx4d_coreTop*0.5`. Shared uniforms/mix và hệ số mid-height giữ nguyên. | Item 2 buộc regional water datum thay global 0; assertion cũ ghim đúng hành vi phải đổi. |

## Incidental

Không có census/registry incidental edit. Không sửa KNOWLEDGE vì ngoài WRITE_SET. Source-text tools và mọi file runtime bị deny đều không đổi.

## Bằng chứng, giới hạn và bàn giao

[frame-inventory.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/frame-inventory.json) có dimensions/byte size/SHA256 của toàn bộ 313 PNG đã giữ, gồm cả failed/superseded runs. Mỗi boot có manifest và log riêng; [matrix-ledger.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/matrix-ledger.json) giữ exit và wall time (bao gồm đợi GPU, không phải timing claim). Không dùng native GPU wait hoặc số frame dưới host load để tuyên bố performance.

Chưa giải quyết: C3 look/exposure/horizon washout; frozen clock của light-grid và temporal PC C6; OFF exact pixels/resources/zero-new-request; strict street/facade settlement. Các bảng đếm/probe xanh không miễn những gate này. Chủ file liên quan có vị trí/value và raw controls để tiếp tục. Provides vẫn FAIL; gfx2 default OFF; không push/deploy/release, không cài hay tải công cụ, không child agents, không đọc secrets, không dừng process của job khác.

GFX2FIXbR historical status: NO-GO: C3 vẫn washout; light-grid C6 ngoài WRITE_SET tiếp tục đổi khi frozen; OFF chưa đạt pixel/resource/request parity.

</details>

STATUS: NO-GO: C3 bloom washout ngoài WRITE_SET chưa sửa; OFF pixel vượt A/A trên PC C4/C5 và phone C5; street settlement chưa đạt.
