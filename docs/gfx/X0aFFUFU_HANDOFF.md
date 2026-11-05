# X0aFFUFU — first parent r160 và GPU host

Chưa có số GPU thật hoặc first-parent r160 trong hộp. Đọc `docs/X0aFFUFU_REPORT.md` cho noise CPU; `docs/X0aF_REPORT.md` giữ ma trận 96 cặp **r160 tái dựng** lịch sử. Không chuyển số cũ thành baseline thật.

## Chọn đúng nguồn

Trên repo host có history đầy đủ, xác định merge **X0a ban đầu**, không phải merge X0aF/X0aFFU:

```sh
git log --first-parent --merges --format="%H %s" HEAD --grep=X0a
git show --no-patch --format="%H%n%P%n%s" <X0A_MERGE_SHA>
node tools/qa/gfx/x0a_pairs.mjs --merge <X0A_MERGE_SHA> --candidate HEAD --assets-tree <SHARED_ASSETS_TREE> --out <NEW_EXTERNAL_PLAN_DIR> --plan
```

Đối chiếu `plan.json`: `baseline = parents[0]`, revision first parent160, second parent186, candidate186 và candidate là descendant merge. Hai tree id là nguồn Git thật. Không tự tìm baseline bằng đảo hunk, không thay vendor pristine: bản vá compileAsync r160 lịch sử nếu có được giữ nguyên trong archive. Hộp chỉ có commit gốc `9c08ba4…`, nên phép chọn nguồn tại đây từ chối đúng vì thiếu merge hai cha.

`--plan` chỉ đọc Git, không chạy Chrome. Thư mục đầu ra phải mới/rỗng, nằm ngoài repo/asset tree; thư mục chạy thật cũng phải mới. Hai cây chạy được trích nguyên từ `git archive`, không overlay riêng main/post/vendor của cây hiện tại lên baseline. Chỉ `--run` tạo archive; `tar -xf` trong runner chỉ mở **Git archive do chính runner vừa tạo**, không mở evidence.tar.gz của hộp.

## Hai GPU là hai bộ kết quả độc lập

Đặt `CHROME_PATH` trỏ Chrome thật và `PW_PATH` nếu launcher không tìm được playwright-core đã cài. Không cài npm. Host cần đủ asset full/lite tại pin đã duyệt; cùng `SHARED_ASSETS_TREE` cho cả hai cây. Chỉ một browser mỗi lúc; giữ gpulock ngoài cho toàn bộ sáu boot, đặt `HPW_GPU_SLOTS=1` trong môi trường phiên đo.

```sh
node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/qa/gfx/x0a_pairs.mjs --merge <X0A_MERGE_SHA> --candidate HEAD --assets-tree <SHARED_ASSETS_TREE> --out <NEW_EXTERNAL_4060_DIR> --run
node tools/qa/gpulock.mjs run --gpu igpu -- node tools/qa/gfx/x0a_pairs.mjs --merge <X0A_MERGE_SHA> --candidate HEAD --assets-tree <SHARED_ASSETS_TREE> --out <NEW_EXTERNAL_890M_DIR> --run
```

Trong mỗi tier2/3: base r160 → fresh reboot r160 noise → candidate r186, 48 ảnh/boot; tổng288 PNG và96 cặp/GPU. Dùng đúng24view của `tools/qa/views_std.json`,10h/21h, seed game/engine160,640×360/DPR1, MSAA0 trước compile, clear/timefreeze/perfstatic, exposure daynight. `--renderer gpu` dùng `gpuChromeArgs()` và `acquireGpu()` hiện có, giữ khóa con tới khi browser đóng, từ chối SwiftShader/llvmpipe/software/unknown. Không đổi launch.mjs/gpulock/hook/API.

Asset mode **exact** không alias full→lite. Runner lưu tên GPU/tier/GL renderer/vendor từng boot, từ chối đổi adapter trong batch, hash những asset thực phục vụ và từ chối asset đổi byte. Noise và candidate đều phải dùng cùng script capture/protocol. Không dùng noise640×360 cho phone844×390 hoặc mượn noise giữa các tier/GPU.

Protocol `X0aFFUFU-3` giữ pose ngay sau teleport khi RAF đang dừng, tính near/far bằng chính policy horizon tại pose này rồi khôi phục pose/projection trước lighting/render. Giữ `beforeLock`, canonical và max error trong mỗi snapshot; comparator kiểm cả projection, renderer/asset mode, ẩn NPC và hash capture script. `--hide-npcs` chỉ ẩn object sau khi dừng RAF: root NPC4, batch props people và rig/nhãn/board của NPC có tên; không tắt controller.

`parity.json` giữ raw mean≤1/p95≤3; noise riêng cùng tier phải mean<1, không trừ noise. `plan.json` giữ source/hashes/lệnh/exit, số cặp thật, `colourPass` và `resourcePass` riêng. Resource gate bảo thủ giữ cả request abort để host xem retry/final log; abort không bị đổi tên thành HTTP404. Console/HTTP/GLB thiếu không được gọi là scene full đủ asset dù màu đạt. Nếu ngắt/fail, giữ nguyên cả thư mục và chạy batch mới, không resume/chọn lại riêng outlier.

## Phần hình ảnh và báo cáo host

Không dùng tour lịch sử làm parity. Nếu dùng tour làm visual acceptance, re-aim và xem lại sáu id **market, port, thcsnq, thcstp, rap78, bvviettiep**; giữ ảnh cũ và ảnh mới. Diag thiếu `audit/herokit_keep_v1.json` là lỗi baseline có sẵn (X0a đã ghi), vẫn exit1, không gọi gate PASS.

Phone: dùng pose `cam_spawn`,T1,21h,844×390/DPR1,`--phone --hide-npcs` với hai fresh boot baseline r160 cùng GPU/renderer để có noise riêng; thêm candidate mới nếu cần parity. Chưa có noise đúng điều kiện thì chỉ ghi raw-only. Công cụ `--renderer gpu` hiện dành cho matrix T2/T3; phone T1 trên GPU thật cần host adapter đã được kiểm chứng, không đổi tier2 thành tier1 bằng cách sửa label. Noise phone trong hộp chỉ là r186/r186 SwiftShader, không thay baseline phone r160.

Sau chạy, cập nhật báo cáo bằng đủ96hàng/GPU, mọi fail/missing, nguồn first parent, asset coverage và giới hạn. Không kết luận hiệu năng từ các lệnh này.

STATUS: NOT RUN — host GPU/real ancestor required
