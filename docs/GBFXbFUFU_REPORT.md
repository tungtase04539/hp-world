# GBFXbFUFU — hoàn tất nghiệm thu GBFXbFU

Ngày 11/11/2026. Baseline hộp: `a099e6b84ddb140902acfaaa1d8aca3d4cd8f554` (`base`, noibo sau GBFXbFU). Primer đã đọc trước khi kiểm tra. Precondition đạt: `js/gfx/xb4_install.js:167` có guard `includes('uniform float gfx4h_opaque;')`, regression test có sẵn. Không phát hiện lỗi shader thực nên không sửa runtime, scanner, diag, vendor, asset hay test. Nhánh chỉ cập nhật báo cáo này, liên kết lịch sử ở `docs/GBFXbFU_REPORT.md` và nhật ký `KNOWLEDGE.md`.

Bằng chứng: `/work/evidence/GBFXbFUFU/`. `baseline.json`, `scratch.json`, `prefix-guard-revert.patch` và `runtime-identity.json` ghi pin/hash; scratch chỉ bỏ guard của fragment, bản trong repo giữ nguyên. Các adapter/script hỗ trợ nằm ngoài repo. Không cài dependency, push hoặc deploy.

Ma trận ON đã thoát 0:

```sh
timeout 5400s node tools/qa/gfx/gbfxb_shader_scan.mjs --tree . --profiles T1,T3,T2,T2M --flags gfx2=1 --out /work/evidence/GBFXbFUFU/final
```

T1 chạy trước theo yêu cầu. `scanVerdict(rows)`, `verdict` và `fullGateVerdict` đều **PASS**: 88/88 hàng, 0 shader errors, 0 runnable:false, 0 pageerror, 0 aborted; đủ 12 context và trình duyệt đóng sạch. Bằng chứng chính: `final/summary.json`, `final/rows.json`, `final.log`, `full-verdict.json`.

| Profile | Tier | Hàng | Programs mỗi hàng | Shader errors | runnable:false | pageerror |
|---|---:|---:|---:|---:|---:|---:|
| T1 | 1 | 22/22 | 119 | 0 | 0 | 0 |
| T3 | 3 | 22/22 | 185–194 | 0 | 0 | 0 |
| T2 | 2 | 22/22 | 185–194 | 0 | 0 | 0 |
| T2M | 1 | 22/22 | 148–151 | 0 | 0 | 0 |

T1 boot và C4/C7 walk main/variant đều compiled=true, 119 programs, 0 shader errors/runnable:false/pageerror; C4 high cũng sạch. Các verdict riêng T1/T3/T2 được giữ ở `t1-verdict.json`, `t3-verdict.json`, `t2-verdict.json`.

Đối chứng OFF thường dùng `--profiles T1,T3 --flags gfx2=0 --scenes C1,C4` cho cả `--tree . --out /work/evidence/GBFXbFUFU/off` và `--tree /work/gbfxbfufu-prefix --out /work/evidence/GBFXbFUFU/pre-fix-off` (scratch dùng `GIT_DIR=/work/repo/.git GIT_WORK_TREE=/work/gbfxbfufu-prefix` chỉ để đọc HEAD). Cả hai PASS 16/16 hàng, 0 shader errors/runnable:false/pageerror, 0 HTTP lỗi, đóng sạch. Tuy nhiên tập nguồn khác: T1 pre-fix/candidate=103/104 (1/2 nguồn riêng), T3=214/217 (1/4 nguồn riêng); số lịch sử base-off là 104/205. Có nguồn biển `lm_sign`/`lm_ga_sign` cùng cache key nhưng khác hash, cùng các program xuất hiện muộn. Không coi cặp này là bằng chứng parity; giữ nguyên `source-diff.json`, hai thư mục scan và `verification.log` exit1.

Parity cuối dùng chính `runScan` với cùng profile/scene/flag, qua adapter ngoài repo theo tiền lệ QA `tools/qa/gfx/xb4h_check.mjs --stable-start --exhaustive --freeze-dt`. Adapter cố định Date 2026-11-06T03:00Z, seed314159, tách RNG UUID của Three khỏi RNG game, đặt Clock/Timer dt=0, reduced motion, và bật contract QA exhaustive sẵn có để chờ landmark/asset trước Start. Hai cây nhận cùng điều kiện; chỉ response phục vụ Three được thêm preamble RNG cho cả page/worker và dt=0, không ghi file vendor hay thay GLSL. Protocol, hash source/response và toàn bộ nguồn GLSL liên kết được lưu trong mỗi thư mục (`protocol.json`, `linked-glsl.json.gz`).

```sh
GIT_DIR=/work/repo/.git GIT_WORK_TREE=/work/gbfxbfufu-prefix node /work/evidence/GBFXbFUFU/stable-off.mjs /work/gbfxbfufu-prefix parity-pre-fix-off
node /work/evidence/GBFXbFUFU/stable-off.mjs /work/repo parity-off
node /work/evidence/GBFXbFUFU/stable-verdict.mjs
```

| OFF parity cuối | Pre-fix | Candidate | Tập nguồn GLSL |
|---|---:|---:|---|
| T1 | 115 | 115 | Trùng toàn bộ hash |
| T3 | 157 | 157 | Trùng toàn bộ hash |

Cả hai scan parity PASS 16/16, 0 shader errors/runnable:false/pageerror, 0 HTTP lỗi, 0 cảnh báo worker fallback, đóng sạch. **16/16 hàng trùng tập nguồn**, hai hợp tập theo profile cũng trùng, không loại/chuẩn hóa tên shader, cache key hay GLSL. `stable-verdict.json`/`.log` xác nhận pass=true và exit0. Số nguồn khác lịch sử vì cặp cuối dùng QA warmup đầy đủ; không tuyên bố đã tái tạo tập hash lịch sử không được đính kèm. Đã giữ cả lần thử adapter lỗi trong `stable-pre-fix-off/`, `stable-off/`, `stable-attempt1-runs.json`: thiếu RNG trong worker làm fallback, phát hiện rồi dừng/sửa adapter; lần này không dùng làm bằng chứng nghiệm thu.

Selector là bản sao nguyên byte từ primer, chạy với ba tệp tài liệu thay đổi và tám tệp test nhắc `xb4_install`:

```sh
node /work/evidence/GBFXbFUFU/test_select.mjs --root /work/repo --files-from /work/evidence/GBFXbFUFU/selector-input.txt --run
```

Chọn 39/1.380 tệp, không chạy full suite. Kết quả: `TEST_SELECT pass=403 fail=1 files=39 ms=717063 skip=20`, 0 TODO. Nhóm root 153 pass/1 fail/2 skip; v2 154/0/0; Pages 48/0/4; nhóm khác 48/0/14. Mọi test graphics được chọn đều đạt, gồm ba regression GBFXbFU. Các skip là của test có sẵn; không đổi test để bỏ gate. Lần selector đầu được dừng khi phát hiện probe font mở Chromium trong lúc scan; giữ `selector-attempt1*`, kết quả trên là lượt chạy trọn tuần tự sau scan.

Lỗi duy nhất là `E10 every pinned Git, host or box input declares its environment contract`. Tái chạy đúng tệp trên candidate và baseline đều 2 pass/1 fail, cùng tên lỗi và hai host path chưa khai báo: `tests/npc5/nk1b.test.mjs`, `tests/v2/nx117_talk_lifecycle.test.mjs`. `names-candidate.json`, `names-baseline.json` và log giữ bằng chứng theo tên; không sửa lỗi có sẵn ngoài phạm vi.

Diag candidate/baseline chạy cùng lệnh:

```sh
node --import /work/evidence/GBFXbFUFU/diag-box.mjs tools/diag.mjs --software --quality lite --port 18279
```

Adapter Linux ngoài repo thêm `--no-sandbox`, viewport640×360, SW block, seed314159, chọn nam/“Chơi một mình” và chờ title ẩn trước phép đo. Hai lượt cuối đều vào game (`titleHidden=true`), tier1/SwiftShader, 0 lỗi JS, 74 xe/10 người đi bộ; wrongSide/offRoad/wrongWay/walkInBuilding/walkOnRoad/overlap/outside đều 0. Cả hai exit1 chỉ vì thiếu `audit/herokit_keep_v1.json` cả trên đĩa lẫn Git, cùng lỗi đã ghi ở GBFXbFU; không tái tạo input thiếu. `checks-comparison.json`/`.log` exit0 xác nhận **0 lỗi test/diag mới theo tên**. Hai lượt đầu chỉ tới title giữ riêng dưới `diag-*-title-attempt*`, không tính là kiểm trong game.

Môi trường: Chromium156.0.8078.73, ANGLE/Vulkan SwiftShader, scanner320×180/DPR1/MSAA0, seed314159, SW block, một browser mỗi lúc. Scan dùng một primitive/instance mỗi draw và giảm raster shadow storage theo công cụ có sẵn; compile/link vẫn kiểm GLSL thật. ON có 104 URL full fallback sang lite twins và 0 notFound; 1/84 lượt settle đạt, 83 timeout giữ nguyên. GO chỉ nghiệm thu GLSL và hồi quy GBFXbFU trong hộp, không chứng nhận ảnh/settle hoặc hiệu năng/GPU thật.

Sau commit chạy `node /work/attach/primer/accept_check.mjs --tag GBFXbFUFU --out /work/evidence/GBFXbFUFU/accept-check.json`; kết quả máy được lưu trong JSON/log tương ứng. Runtime/test/scanner/diag giữ hash baseline; `git diff --check` sạch.

STATUS: GO
