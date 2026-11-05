# X0aFFUFU — camera noise và bàn giao r160 thật (2026-11-05)

Đã đo **4/4 cặp noise lake r186/r186**, T1/T3 ×10h/21h, và **1 cặp noise phone 844×390/21h** với NPC ẩn trước capture. Noise đạt 5/5; xem bảng số gốc bên dưới. Đối chứng real r160/GPU vẫn **NOT RUN**, đã chuẩn bị tooling/handoff. Không nâng ma trận 96 cặp lịch sử thành PASS.

Phạm vi chỉ measurement/docs/QA. Toàn bộ runtime, hook, API, Activities tabs, Board host API v1, fishing/kite hold split, mapdata và vendor giữ byte. Đầu vào hộp `9c08ba44bb88d11aa1cc5f523c404fb566fa5fe1`, một commit gốc làm phẳng; 92 GLB lite, 0 GLB full. Đã đọc primer trước, rồi `docs/X0aF_REPORT.md`, CLAUDE và phần KNOWLEDGE liên quan. Không cài gói hoặc push.

## 1. First parent r160 thật — bàn giao host

Không có object merge X0a/first parent, ảnh r160 gốc hoặc evidence X0aFFU trong hộp; không đảo 91 hunk và không thay vendor pristine để giả ancestor. **0 cặp r160/candidate mới**, **0 cặp GPU thật** trong lượt này. Ma trận96 cặp cũ ở `docs/X0aF_REPORT.md` / `docs/gfx/X0aF_measurements.json` vẫn là r160 tái dựng/protocolX0aF-2,92/96 gate và các outlier/cameraFAIL lịch sử giữ nguyên.

Tool mới `tools/qa/gfx/x0a_pairs.mjs --merge <X0A_MERGE_SHA> --out <NEW_EXTERNAL_PLAN_DIR> --plan` đọc parent thật bằng Git, chọn `parents[0]`, kiểm r160/r186 và ancestry candidate. Thử trên HEAD hộp từ chối đúng (exit1 vì thiếu merge hai cha); đây là **NOT RUN**, không phải phép đo parity FAIL. Test dùng Git fixture tổng hợp chỉ kiểm chọn nguồn và từ chối input sai; không dùng fixture đó làm baseline hay số đo.

`--run` archive nguyên hai cây Git sang ngoài repo, giữ patch vendor lịch sử. Host chạy dưới gpulock trọn batch, T2/T3 ×24 view ×10h/21h,640×360/DPR1,seed game/engine 160,MSAA 0,weather/time/quality pin, cùng GPU và asset tree **exact**, không alias. Ghi tier/GPU/GL renderer, hash tool và asset đã phục vụ; tách colour/resource gate và giữ lỗi/abort. SwiftShader/renderer unknown bị từ chối. Chi tiết lệnh cho 4060/890M ở `docs/gfx/X0aFFUFU_HANDOFF.md`. Nhánh chạy GPU thật đã chuẩn bị, **chưa thực thi trong hộp**; không sửa launch/gpulock/hook/API.

## 2. cam_high_lake — nguyên nhân và khóa pose

`cam_high_lake=(-500,230,yaw2.4,pitch0.45,dist120)`. Tại đây `surfaceY=-3m`, còn teleport dùng `max(spawnY,0)` nên đặt chân ở Y=0. `updatePlayerOnFoot` tiếp tục trọng lực bằng dt khi perfstatic; `updateCamera` bám mục tiêu bằng `1-exp(-12dt)`. Perfstatic chỉ khóa game time/sceneDt, không dừng physics/camera. Số mẫu streaming bằng nhau không có nghĩa cùng số frame thực.

Bằng chứng mới trước khóa T1/21h: chân hai browser Y−0.65/−0.759424640111, vận tốc Y=−5.2/−5.699200000465; camera Y=53.968776845524/53.890380582016, lệch 0.078396263508m. Sau khóa cả hai về đúng camera Y= **54.39586409334763m**, tính từ pose teleport yêu cầu. Ở 10h chân đã chạm −3 nhưng camera vẫn đang hội tụ. `poseBeforeLock` và canonical đủ precision nằm trong boot/JSON, không dùng vị trí đoán từ ảnh.

Protocol QA mới **X0aFFUFU-3** giải dynamic import trước teleport, dừng RAF, teleport rồi lưu pose đồng bộ; sau streaming lại dừng RAF và khôi phục player/camera trước lighting/render. Near plane của `updateHorizon` phụ thuộc altitude, nên cũng tính lại bằng policy runtime tại pose cố định và khóa projection/inverse/near/far. Lake canonical near=0.34930576062231755,far 90000 trong cây hộp. Kiểm cả hai matrix không dịch trong capture; không sửa gravity/camera sản phẩm, đèn, exposure, shader hoặc API.

Lượt pilot `pilot-async-pose-t1/` bị **loại**: await dynamic import sau teleport cho RAF chạy trước khi lưu canonical (chân 10h đã xuống−0.161245760018). Giữ cả 2 PNG/boot/log trong evidence; không chọn ảnh pilot làm noise. Bốn boot lake chính đều mới hoàn toàn, cùng hash capture script; không resume hoặc retry riêng outlier.

## 3. Noise lake và phone — kết quả trực tiếp

Tất cả là **r186 so r186 fresh browser**, SwiftShader CPU; không phải r160/candidate hoặc GPU thật. CIEDE2000 Lab D65 trên sRGB canvas,mean<1 cho noise,không trừ noise. p95 ghi raw; metadata conditions phải rỗng. Lake dùng 640×360; phone có noise 844×390 riêng. Số trong manifest giữ full precision.

| Cảnh | Tier | Giờ | Viewport | Noise mean | Noise p95 | Max Δcamera | Max Δprojection | Noise gate |
|---|---|---|---|---:|---:|---:|---:|---|
| Lake | T1 | 10:00 | 640×360 | 0 | 0 | 0 | 0 | PASS |
| Lake | T1 | 21:00 | 640×360 | 0 | 0 | 0 | 0 | PASS |
| Lake | T3 | 10:00 | 640×360 | 0 | 0 | 0 | 0 | PASS |
| Lake | T3 | 21:00 | 640×360 | 0 | 0 | 0 | 0 | PASS |
| Phone | T1 | 21:00 | 844×390 | 0 | 0 | 0 | 0 | PASS |

Không có `camera differs`/`projection differs` trong 4 cặp lake mới. Comparator nay kiểm projection hữu hạn, protocol, capture hash, renderer/asset mode và cờ ẩn NPC ngoài các điều kiện cũ. Ảnh X0aF-2 không được trộn với X0aFFUFU-3.

Phone là `cam_spawn`, T1, 21h, 844×390/DPR1,touch/mobile,seed160,clear/timefreeze,MSAA 0. Cả hai boot có `npcVisibility.hidden=true`,root NPC4.visible=false; ẩn root `npc4_local`, hai batch `props_people*`, rig/nhãn/board của NPC có tên **sau khi dừng RAF, trước render**. Không gọi `npc4.setEnabled(false)` vì sẽ bật fallback; không sửa controller. Canvas dùng cho noise không chứa DOM HUD. Cả hai `phone-ui.png` được giữ: vẫn có coach hướng dẫn; không dùng chúng làm visual acceptance UI/tour. Đã xem ảnh thật, không nhận màn tiêu đề làm gameplay.

**Phone cũ vẫn RAW-ONLY**: mean 0.04368954658672531 / p95 0 là cặp r160 tái dựng/r186,X0aF-2 với NPC chưa ẩn, chưa có noise 844×390 tương thích. Noise r186/r186 mới có ẩn NPC không hợp thức hóa cặp cũ. Chưa có phone parity r160 thật/r186 mới; host cần noise r160 riêng cùng điều kiện trước khi gán gate.

## 4. Tải tài nguyên và giới hạn hộp

| Boot | PNG | Complete / compileClean | Pageerror | Console error | HTTP≥400 | GLB cuối lỗi trong assetFetch |
|---|---:|---|---:|---:|---:|---:|
| locked-a-t1 | 2 | True / True | 0 | 0 | 0 | 0 |
| locked-b-t1 | 2 | True / True | 0 | 0 | 0 | 0 |
| locked-a-t3 | 2 | True / True | 0 | 10 | 11 | 1 |
| locked-b-t3 | 2 | True / True | 0 | 10 | 11 | 1 |
| phone-a-t1 | 1 | True / True | 0 | 0 | 0 | 0 |
| phone-b-t1 | 1 | True / True | 0 | 0 | 0 | 0 |

Mọi boot chính có exit0 theo compile gate của capture tool; **không đồng nghĩa resource gate sạch**. Hai boot T3 thiếu body `assets/n2s/N1_body_male.glb` (HTTP 404, 1 lỗi cuối/boot),horizon `assets/horizon/land.png` và audio. Full URL/count/console/request abort còn nguyên trong boot, manifest và log. Nhánh full GLB có đúng file lite thì alias ngay từ request đầu, cùng policy cho hai browser; không dựng/đoán file body/horizon thiếu. Noise T3 này là scene có fallback/asset thiếu, không chứng nhận full asset hoặc GPU thật. `assetFetchLog` không bao phủ mọi loader nên đã kiểm riêng HTTP.

Smoke đầu bằng `/opt/box/game-shot.mjs`,T1/SwiftShader,exit0: đã vào game,0 pageerror/console error/HTTP error/GLB cuối lỗi;2 abort có retry giữ trong summary, không gọi thành 404. Ảnh/raw của công cụ hộp ở `/work/evidence/shots/x0affufu-entry/`. Không dùng FPS/thời gian khung/draw-call trong hộp để kết luận hiệu năng.

## 5. Diag/tour và secscan

**Diag exit1 do thiếu committed `audit/herokit_keep_v1.json` là lỗi có sẵn trước X0aF**: đã ghi ở baseline trong `docs/X0a_REPORT.md` và `docs/gfx/X0a_HANDOFF.md`. Không chạy lại diag trong lượt chỉ đổi QA/docs; giữ exit1 lịch sử, không gọi PASS hoặc quy thành regression X0aFFUFU.

Sáu tour view id chưa rõ: **market,port,thcsnq,thcstp,rap78,bvviettiep**. Tour cũ chỉ dùng làm smoke/coverage, không làm visual evidence về địa danh/parity trong lượt này nên không re-aim. Nếu host dùng tour làm visual acceptance, re-aim và xem lại sáu góc trước, giữ ảnh cũ/mới. Không đổi selector/camera tour.

Mục secscan là tùy chọn: không có implementation secscan trong cây được cấp nên không sửa allowlist host. Warning Chromium trỏ tới mục willReadFrequently của HTML specification vẫn được giữ nguyên trong manifest X0aF lịch sử; không xóa warning/số đo để che false positive.

## 6. Lệnh, kiểm chứng và bằng chứng

Lệnh đo được giữ nguyên argv/exit/hash theo boot trong `noise-runs.json` và `measurement-runs.json`; A_T1 đầu chạy riêng,5 boot còn lại tuần tự bằng runner ngoài repo. Một Chromium mỗi lúc:

```sh
node /opt/box/game-shot.mjs --name x0affufu-entry --path '/index.html?quality=lite&timefreeze=1&weather=clear&perfstatic=1&aq=0&labels=0' --time 21 --teleport '-500,230,2.4,0.45,120' --shots 1 --w 640 --h 360 --settle-s 5 --title-shot off
node tools/qa/gfx/x0a_shots.mjs --tree /work/repo --assets-tree /work/repo --tier 1 --views /work/evidence/x0affufu/lake-views.json --times 10,21 --seed 160 --w 640 --h 360 --port 8178 --out /work/evidence/x0affufu/locked-a-t1
python3 /work/evidence/x0affufu/run_noise.py
node /work/evidence/x0affufu/measure_noise.mjs
node --test --test-concurrency=1 tests/gfx_x0affufu_qa.test.mjs
```

QA **4/4 pass**,0 fail/skip: first-parent Git fixture/từ chối root và candidate không liên quan/không mở GPU khi thiếu gpulock; phát hiện lệch camera/projection/NaN/thiếu matrix; không trộn protocol/tier/adapter/ẩn NPC/hash; từ chối software T2, GPU lite-alias,resume/ghi đè trước khi launch. `node --check` hai runner và `git diff --check` đạt. Không chạy whole-suite/AI/waterbfs/diag/tour vì không đổi runtime hoặc thế giới; không nhận các gate đó là pass mới.

Bằng chứng `/work/evidence/x0affufu/`:10 PNG chính,sáu boot,ảnh UI phone,contact sheets,hai PNG pilot bị loại,log/argv/exit,`noise-measurements.json`,source fence và SHA-256 index; thêm smoke riêng của công cụ hộp. Manifest repo `docs/gfx/X0aFFUFU_measurements.json` liên kết số và giới hạn. Toàn bộ runtime/API/hook/vendor/Activities/chess/fishing/kite/mapdata/launcher/gpulock/24view/migration manifest giữ byte so đầu vào; KNOWLEDGE §8e/§10 ghi kỹ thuật mới.

**Giữ PARTIAL** vì real first-parent r160/GPU trên host chưa chạy; noise mới không đóng lại96 cặp parity lịch sử hoặc phone r160/candidate. Box đã đóng phần chẩn đoán/khóa camera và noise được phép, chuẩn bị đầy đủ công cụ/lệnh host, không làm thay bằng baseline tái dựng.

STATUS: PARTIAL
