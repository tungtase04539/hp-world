# XB10PFRFU — chẩn đoán self-parity cam_high_center trên Mac

Không đủ điều kiện PASS. Đã xác nhận lỗi trạng thái upload texture trong sản phẩm và còn pixel đổi giữa các frame/boot dù đã thử giữ drawing buffer và đồng bộ GPU. Theo nhánh “Product cause → STOP”, chuyển **XB10a/GBFXa**; không sửa sản phẩm và không nâng chứng chỉ cho XB10bKM.

BASE/diff: `508f54d8ee77221f091d39ef16c12dbdbccbe218`. Nhánh: `mac/XB10PFRFU`. Mac arm64, Node 24.22.2, Chromium 157.0.8103.79, SwiftShader CPU, GPU=0; không có kết luận hiệu năng GPU. OUT: `/Users/macstudio/hp-world-work/jobs-out/XB10PFRFU`.

## Điều kiện đầu vào và provision

Đã đọc CLAUDE.md, phần KNOWLEDGE liên quan, ba đầu vào MAC_ATTACH và “Chẩn đoán” của docs/XB10PFR_REPORT.md cùng diagnostics/PNG lượt trước. Hai điều kiện nội dung ban đầu đều đúng: `PARITY_PREFLIGHT: FAIL` và fixture `tests/fixtures/gfx_xb10pf/parity_cert.json` tồn tại.

`ASSETS_SHA=9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e`. Cache cục bộ có `.complete` đúng SHA; tái sử dụng, không fetch. Hard-link 2.810 tệp chưa có, giữ nguyên 4 tệp đã có. Danh sách miễn trừ scope là `OUT/staged-assets.json`; không git-add các runtime input này. `provisioning.log`: exit 0. Builder chạy ở HEAD ban đầu, đúng BASE ghim, exit 0 trong 13,462 s; `base-tree.log`, `base-tree/`. Hai land.png full/lite khớp blob của SHA ghim (`asset-land-verification.json`).

## Năm lượt base/control/final cho mỗi profile

`camera-before` chạy cùng module xb10_probe nguyên bản đã nạp trước bản thử nghiệm. Loader bằng chứng chỉ chọn `cam_high_center`, giữ index gốc **17**, cách settle, screenshot và so sánh PNG. Không đổi camera, crop, mask, pixel, ngưỡng, enterSolo timeout hay baseline. SHA/provenance: `reproduction-source.json`. Mỗi lượt có sáu boot độc lập; tổng cộng **30 boot/PNG**, năm lần cho từng T1/T3 × base/control/final.

BF = base/final; CF = control/final; BC = base/control. Mỗi vector ghi số pixel khác tại **y=0,1,2,3,4,5**, đúng thứ tự. Hai cột tổng tính toàn ảnh, kể cả các pixel ngoài sáu hàng đầu.

| Lượt | Profile | Tổng BF | Tổng CF | Hàng 0–5 BF | Hàng 0–5 CF | Hàng 0–5 BC |
| --- | --- | ---: | ---: | --- | --- | --- |
| 1 | T1 | 1 | 1 | 0 / 0 / 0 / 1 / 0 / 0 | 0 / 0 / 0 / 1 / 0 / 0 | 0 / 0 / 0 / 2 / 0 / 0 |
| 1 | T3 | 3 | 1986 | 0 / 0 / 0 / 3 / 0 / 0 | 230 / 224 / 260 / 234 / 132 / 58 | 230 / 224 / 260 / 232 / 132 / 58 |
| 2 | T1 | 0 | 1 | 0 / 0 / 0 / 0 / 0 / 0 | 0 / 0 / 0 / 1 / 0 / 0 | 0 / 0 / 0 / 1 / 0 / 0 |
| 2 | T3 | 3 | 2 | 0 / 0 / 0 / 3 / 0 / 0 | 0 / 0 / 0 / 2 / 0 / 0 | 0 / 0 / 0 / 1 / 0 / 0 |
| 3 | T1 | 2 | 2 | 0 / 0 / 0 / 2 / 0 / 0 | 0 / 0 / 0 / 2 / 0 / 0 | 0 / 0 / 0 / 1 / 0 / 0 |
| 3 | T3 | 1 | 2 | 0 / 0 / 0 / 1 / 0 / 0 | 0 / 0 / 0 / 2 / 0 / 0 | 0 / 0 / 0 / 3 / 0 / 0 |
| 4 | T1 | 0 | 1 | 0 / 0 / 0 / 0 / 0 / 0 | 0 / 0 / 0 / 1 / 0 / 0 | 0 / 0 / 0 / 1 / 0 / 0 |
| 4 | T3 | 2 | 2 | 0 / 0 / 0 / 2 / 0 / 0 | 0 / 0 / 0 / 2 / 0 / 0 | 0 / 0 / 0 / 0 / 0 / 0 |
| 5 | T1 | 0 | 0 | 0 / 0 / 0 / 0 / 0 / 0 | 0 / 0 / 0 / 0 / 0 / 0 | 0 / 0 / 0 / 0 / 0 / 0 |
| 5 | T3 | 1985 | 1 | 230 / 224 / 260 / 233 / 132 / 58 | 0 / 0 / 0 / 1 / 0 / 0 | 230 / 224 / 260 / 233 / 132 / 58 |

Không bỏ kết quả T3 lượt 1 có CF=1.986 pixel hoặc lượt 5 có BF=1.985 pixel toàn ảnh. Cả 10 so sánh BF/CF đều có program SHA sets bằng nhau và cả 30 capture đều settled. Từng RGBA/coordinate và ba ảnh nằm trong `camera-before-diffs.json`, `camera-before/run-{1..5}/parity/`; `camera-manifest.json` ghi SHA của đủ 30 PNG; kiểm giải mã xác nhận 30/30 RGBA hash khớp summary gốc (`verify-captures.log`). Đây là chẩn đoán hai camera/profile, không phải nghiệm thu 48 view.

## Nguyên nhân sản phẩm đã chứng minh

`js/assets.js:542–548`, hàm `stepSplit()`, gọi raw `gl.pixelStorei`, gồm đặt `UNPACK_FLIP_Y_WEBGL=false`. Three r186 lại cache pixel-store ở `lib/three.module.js:10785`; `uploadTexture()` yêu cầu trạng thái qua cache tại dòng 11944. Sau upload chia dải, cache có thể vẫn true trong khi GL thực false, nên yêu cầu true tiếp theo bị bỏ qua.

Bằng chứng độc lập:

- Chạy nguyên hàm `stepSplit()` và nguyên hàm cache Three trong VM: trước `true/true`, sau split `cache=true/GL=false`, yêu cầu upload true tiếp theo vẫn GL=false. `unpack-cache-repro.json`, `unpack-cache-repro.log`.
- Browser ghi đúng mismatch `expected=true, before=false, after=false`, stack raw cuối từ `stepSplit → pumpAssetUploads → warmup`; stack yêu cầu từ `uploadTexture`. Dấu vết upload thực của `assets/horizon/land.png?v=9073…` ghi `actualFlipY=false`, trong khi material audit ghi `texture.flipY=true`. `state-camera-2/parity/*-T3-state.json`.
- Lượt tái hiện T3 đầu có level-0 GPU hash ở base/final đúng **RGBA chưa đảo hàng**, còn control đúng **RGBA đảo hàng** của cùng PNG ghim. T1 cả ba đều đúng RGBA đảo hàng. `decoded-land.json`, `draw-comparison-T3.json`, các `*-draws.json.gz`.

| Dữ liệu T3 land.png | SHA-256 RGBA |
| --- | --- |
| PNG giải mã, chưa đảo hàng; GPU base/final lượt 1 | `c8a43edb90f23f961d1eae3545265e5f4176dd52f90766830ca19d71da5b3814` |
| PNG giải mã, đảo hàng; GPU control lượt 1 | `76f0a6d9d13a6ab022687fc1256e142b7bda5a3293ce533d7cb9c6297fa78a59` |

Đây là lỗi sản phẩm cần owner sửa quản lý trạng thái upload, không phải thiếu asset. Không dùng harness để re-upload texture, sửa GL state sản phẩm hoặc ép lịch nạp cho ảnh giống nhau.

**Giới hạn:** chưa quy toàn bộ sai lệch 1–3 pixel hàng y=3 vào lỗi unpack. Khi texture/geometry/uniforms cùng hash, vẫn có pixel đổi. Trong cùng context T3, sau capture gốc, năm frame `step(0)` với `gl.finish()` giữ `ms`, `visualPhase` và RNG; pixel (135,3) vẫn đổi `[131,152,141,255] → [106,145,116,255] → [131,152,141,255]`. Timestamp rAF vẫn tiến theo clock của harness. `state-camera-2/parity/base-T3-held.json` giữ từng mẫu và GPU bytes/read-error=0. Không kết luận chắc chắn driver hay một shader cụ thể; owner phải xử lý phần còn mở này.

## Thử nghiệm harness và quyết định giữ FAIL

| Thử nghiệm cam_high_center | BF | CF | Kết luận |
| --- | ---: | ---: | --- |
| preserveDrawingBuffer, T1 | 0 | 0 | Một lượt, chưa đủ chứng minh ổn định |
| preserveDrawingBuffer, T3 | 3 | 3 | Không sửa được lỗi |
| preserveDrawingBuffer + finish mỗi rendered frame, T3 | 2 | 1 | Không sửa được lỗi |
| Observer chỉ đọc trạng thái, T3 | 0 | 0 | Vẫn ghi lỗi unpack; một view, không phải fix hay gate 48 view |

`buffer-camera/`, `buffer-t3-camera/`, `finish-camera/` giữ summary/PNG; các lệnh wrapper exit 0 vì script chẩn đoán chỉ coi fatal là lỗi, verdict pixel ở bảng vẫn FAIL. Trace T1 xác định `horizon_ground` là draw cuối làm đổi các pixel quan sát; chưa có bằng chứng quy lỗi cho sky/cloud.

Bản thử 7 dòng và test đời sống context đã được commit tạm `cda830b5f97584dd585f8329b58bae49e260085a`, rồi **rút khỏi cây bàn giao**. Ngoài việc không sửa T3, preserveDrawingBuffer không thể tắt lại trên context hiện hữu khi probe chuyển sang counts. Patch và test thử vẫn ở `rejected-preserve-buffer.patch`, `rejected-capture-regression.test.mjs`; red BASE plain/preload, green candidate plain/preload có log `capture-{base,final}-{plain,preload}.log`. Tools cuối cùng trùng byte BASE.

Không có fix harness hợp lệ nên không chạy bước nghiệm thu đầy đủ 48 view/2700 s. Giữ nguyên fixture của lượt XB10PFR: views=48, exact=47, programShaSetsEqual=true, selfControl=false; số boot trong fixture vẫn là **lượt cũ**. Chỉ bổ sung chẩn đoán vào dòng `PARITY_PREFLIGHT: FAIL` của docs/XB10PF_REPORT.md; hai machine line còn lại và certificate không đổi. Không rebaseline, không exclusion hay normalization. XB10bKM vẫn bị cổng FAIL chặn đúng yêu cầu.

## Regression mới và A1/A3

Regression Node mới cho owner: `OUT/product-unpack-regression.test.mjs`. Nó chạy đúng hai hàm nguồn hiện có, kiểm rằng upload true tiếp theo phải khôi phục GL=true. **BASE và final đều fail đúng `false !== true`**, exit 1, vì sản phẩm giữ nguyên: `product-regression-base.log`, `product-regression-final.log`. Đây là regression thất bại trên base được bàn giao cùng bằng chứng; không đưa test đỏ vào suite khi WRITE_SET không cho sửa nguyên nhân sản phẩm.

| Gate của repo | BASE | Cây bàn giao | Bằng chứng |
| --- | --- | --- | --- |
| A3 lệnh bắt buộc | 87 pass / 0 fail | 87 pass / 0 fail | a3-base-detached.log; a3-final-staged.log |
| XB10PF plain node --test | — | 16 pass / 0 fail | a1-final-plain-restored.log |
| XB10PF preload ×3 | — | 16 pass / 0 fail mỗi lượt | a1-final-preload-{1,2,3}.log |
| Certificate, census, evidence và script hygiene sau khi stage báo cáo | — | 93 pass / 0 fail | focused-final.log |

Lệnh A3: `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb10pf_*.test.mjs tests/gfx_xb10a_*.test.mjs tests/gfx_golden_tools.test.mjs tests/e10_hermetic_census.test.mjs`.

Lượt A3 ban đầu dùng archive không có Git bị census từ chối, sau đó đã chạy detached BASE có Git. Lượt sau rút test thử nhưng chưa stage deletion bị census ENOENT; stage đúng deletion rồi chạy lại xanh 87/87. Không tính hai lượt thiết lập đó là gate xanh hoặc base/env. Lượt observer đầu `state-camera` lỗi readback chẩn đoán và exit 1; đã lưu nguyên log, sửa observer bằng chứng và chạy `state-camera-2` thành công, không dùng lượt lỗi làm dữ liệu parity.

## Selector và đối chiếu base/env

TEST_SELECT pass=1810 fail=53 files=172 ms=2784391 skip=20

Lệnh thực chạy: `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 508f54d8ee77221f091d39ef16c12dbdbccbe218 --run --files-from OUT/affected-tests.txt --concurrency 1`, bound **5400 s**. Các lệnh selector do job gọi trực tiếp, kể cả plan, đều bound 5400 s; slot chờ 2 s, không coi slot là NO-GO.

`SELECTOR_FULL_SKIPPED`: kế hoạch gồm certificate dự kiến kích FULL vì fixture được 79 test dùng (>40); không chạy full suite theo yêu cầu. Đã giữ đủ 108 affected tests trước FULL, cộng regression list thành 117 input; closure runner chọn 172/2020, full=no. Phạm vi cuối chỉ ba tài liệu; kế hoạch cuối chọn **67/2019, full=no**, toàn bộ nằm trong 117 input đã chạy (`final-selector-coverage.json`). Không cần lặp lại toàn selector cho thay đổi chỉ rút bản thử.

Đối chiếu đủ **53 failure events**, kể cả hai parent `subtestsFailed` mà spec reporter không lặp trong summary: tất cả base/env, **0 mới/chưa phân loại**. Hai tên G3a/G3c xuất hiện ở cả test riêng và khi NX21 nạp consumer; giữ đủ occurrence trong `selector-names.json`. Tệp này giữ từng tên, file:line, thông báo và replay BASE.

| Replay BASE | Số failure events đối chiếu | Chữ ký giống nhau |
| --- | ---: | --- |
| selector-base-g3a.log | 2 | NX21_UNKNOWN_EDGE: js/lm/index.js dynamic import, possible js/jobs4/port/crane.js |
| selector-base-nx07-nx75.log | 6 | Linux supervisor unavailable; startup cancellation assertion/host rejection identical |
| selector-base-nx20.log | 2 | G5b arm64 deepEqual: -0.7253087079993067 vs -0.7253087079993069 |
| selector-base-nx21.log | 34 | Same dynamic import unknown edge and derived mutation/export/proof-matrix failures |
| selector-base-nx86.log | 4 | Darwin lacks prctl; identical supervisor AttributeError |
| selector-base-pages.log | 1 | Same assets/art/cde/D_portrait_man_ga.webp byte assertion: 10650 !== 42648 |
| selector-base-v2.log | 4 | G3c/G4d: cùng NX21_UNKNOWN_EDGE; I1e: cùng ENOENT scandir /proc trên Darwin |

Các lỗi graph NX21 và assertion asset là lỗi đã có trên BASE; các lỗi prctl, /proc và số thực G5b là base/env của Mac. Chúng không phải lý do NO-GO của deliverable parity này.

Các `TEST_SELECT_DARWIN_SKIP` là base/env theo host rule; giữ nguyên trong selector-run.log. E9 real-font/atlas được selector chạy headless theo harness hiện có; không dùng regression thay nghiệm thu parity. I1e lỗi /proc ở cả hai cây giữ bốn fixture interval: chỉ SIGTERM sau khi kiểm lại ancestry về launcher riêng, birth/command identity và cwd trong worktree/OUT trước từng PID. `owned-i1e-processes.json`, `owned-i1e-cleanup.json`: không còn PID fixture; không signal tiến trình job khác.

## A4 và phạm vi bàn giao

`git diff --check BASE` và scope check cuối PASS (`scope-final.log`, `scope.json`). Diff bàn giao chỉ `docs/XB10PFRFU_REPORT.md`, một machine line của `docs/XB10PF_REPORT.md`, và 5 dòng nối cuối KNOWLEDGE.md. Tools thay đổi **0 dòng** so với BASE, product giữ nguyên. Brand scan trên phần văn bản mới: **0 hit** (`brand-final.json`). Scope giữa lượt selector từng thấy thư mục Git scratch rgclean3m đang hoạt động; không dùng snapshot đang chạy đó làm gate cuối.

Không sửa `js/**`, `css/**`, index.html, content, asset đã theo dõi hoặc js/mapdata.js. Không commit runtime hard-link hay E/evidence. Không fetch, push, deploy, release, sudo, credential/auth-home hoặc tác tử con. Detached BASE phụ dùng để replay đã được gỡ sau khi đối chiếu; thư mục temp riêng đã dọn, bản base-tree được yêu cầu và bằng chứng giữ ở OUT. Kiến thức thêm đúng 5 dòng; đã nói rõ 58,221 s là probe T1 riêng, 58,755 s là boot T1 lớn nhất của lượt parity trước.

## Incidental

Không có.

## Test oracles updated

Không có.

## Lệnh và bằng chứng để chạy lại

Các lệnh có bound, exit, elapsed, cwd và peak load được ghi đầy đủ trong `OUT/commands.jsonl` và từng `*.command.json`. Các lệnh chính:

```text
node tools/qa/gfx/xb10_base_tree.mjs --sha 508f54d8ee77221f091d39ef16c12dbdbccbe218 --like . --out OUT/base-tree
node OUT/repeat-camera.mjs
node --test OUT/product-unpack-regression.test.mjs
node OUT/state-camera.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb10pf_*.test.mjs tests/gfx_xb10a_*.test.mjs tests/gfx_golden_tools.test.mjs tests/e10_hermetic_census.test.mjs
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 508f54d8ee77221f091d39ef16c12dbdbccbe218 --run --files-from OUT/affected-tests.txt --concurrency 1
```

Owner XB10a/GBFXa cần sửa cache unpack ở đường split upload và điều tra pixel hàng 3 còn đổi trong cùng context; chạy lại regression đỏ, năm lượt hai profile và đủ 48/48 exact + program sets bằng nhau + selfControl mới được cập nhật certificate/PASS. `OUT/self_review.md` ghi tự duyệt; `OUT/final-git.json` ghi commit bàn giao. Bản báo cáo OUT và docs có cùng nội dung.

STATUS: NO-GO: PARTIAL: lỗi sản phẩm unpack-cache; cam_high_center vẫn lệch pixel; owner XB10a/GBFXa
