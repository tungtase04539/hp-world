# CIFIX62 — SC03 đã xanh trên base được giao

`tests/schools/sc03_build.test.mjs` **đã xanh trên `cfee833d5261d0e15e25cacf0dffcdc14bd92ee0`**: đúng lệnh CI đạt **24/0/0** (đạt/hỏng/skip), exit 0, trước mọi chỉnh sửa. Chế độ `--import ./tests/net/register.mjs` cũng đạt **24/0/0**. Theo mục 1 của nhiệm vụ, CIFIX62 giữ nguyên mã chạy và test đích; chỉ bổ sung báo cáo và kiến thức đã kiểm chứng.

Nhánh làm việc: `mac/CIFIX62`; cây sạch lúc bắt đầu. Base/diff target duy nhất của công việc và selector là SHA ghim trên, không dùng ref noibo cục bộ. Bằng chứng E: `/Users/macstudio/hp-world-work/jobs-out/CIFIX62`. Mac arm64, Node v24.22.2; không cài dependency, không tải mạng.

## Nguyên nhân lịch sử và bản sửa đã có

Đã đọc `CLAUDE.md`, phần kiểm thử liên quan trong `KNOWLEDGE.md`, `docs/SC02_REPORT.md`, `docs/SC03_REPORT.md` và các tư liệu MAC_ATTACH: `orig_spec.md`, `failures.txt`, `ids.txt`, `culprit.diff`, `culprit_log.txt`. Log CI được cấp có **21/3/0**, đúng ba lỗi sau.

SC03 TASK 2 quy định **“synth 2 ⇒ gate only”**; Context định nghĩa trường dạng đó có `poly:[] blocks:[]`, planner trả `yard|null`. Tuy nhiên test trong merge thủ phạm `d14ea1d2ebaad51e6d3f616858b11dcbfe00bd0f` lấy `SCHOOLS[0]` cho cả kiểm hàng rào và lỗ sân. Khi có `js/schools/data.js`, phần tử đầu là `n2481335127`, `synth:2`. Builder/planner đang làm đúng hợp đồng khi bỏ hàng rào và trả sân `null`.

| Ca CI hỏng | Giả định cũ và hệ quả | Bản sửa có sẵn, vì sao đúng |
| --- | --- | --- |
| T2 gate gap/post spacing | Tiêm fence vào trường chỉ có cổng; `d.trisNear = noPosts.trisNear = 0`, nên kiểm `>` hỏng | Chọn `POLYGON_SCHOOL` thay cho phần tử đầu. Vẫn giữ nguyên kiểm trụ `>`, trường `post:0` có near bằng 0, khoảng hở cổng và ca synth 2 chỉ có cổng |
| T3 gate gap/post spacing | Cùng lỗi dữ liệu như T2 | Cùng cách chọn trường có polygon; không đổi kỳ vọng hoặc budget |
| Yard holes/32-bit indices | Trường đầu không có sân; đọc `p.yard.area` gây TypeError | Chọn trường có `planned(s,3).yard?.holes.length`, rồi assert sân tồn tại và có lỗ. Giữ phép đo diện tích, kiểm tâm tam giác ngoài lỗ, chỉ số Uint32 và toàn bộ kiểm geometry |

Các sửa này đã được merge trong **SC03FU `01db99a5dfcdddf4d248ef2ca54670b0ca914450`** trước base CIFIX62. Commit `7a4e9dfcdc23dc0e3585eb205907806c3123a6ab` chọn polygon; `128961e7479616abbd0215985e0342e9d3ae9147` siết bộ chọn sân thành có lỗ thực sự. Vị trí hiện tại: `tests/schools/sc03_build.test.mjs:25`, `:198`, `:313`; contract runtime giữ synth 2 ở `js/schools/plan.js:373` và `js/schools/build.js:331`. Đây là mô tả thay đổi đã có trong base, không phải bản vá CIFIX62.

## Kiểm chứng lịch sử và regression mới

Để xác nhận nguyên nhân, E/historical-sc03 chứa nguyên byte bốn tệp ở merge thủ phạm: test SC03, build.js, tex.js và data.js, lấy bằng `git show <sha>:<path>`. Các dependency còn lại liên kết chỉ đọc tới worktree hiện tại; plan.js và fixture SC02 không đổi giữa merge thủ phạm và base ghim. Đây là đối chứng source có giới hạn, không tuyên bố đã checkout/chạy toàn bộ môi trường Linux lịch sử. Danh sách và SHA-256 ở `historical-source.json`.

Chạy toàn bộ test SC03 cũ trong đối chứng tái hiện **21/3/0**, cùng tên test và thông báo lỗi như MAC_ATTACH. Không sửa code trên worktree để tạo đối chứng. Đối chứng bổ sung dùng nguyên test cũ với runtime hiện tại vẫn hỏng đúng ba ca, xác nhận nguyên nhân ở cách chọn dữ liệu của test.

`fixture-proof.json` đo trực tiếp trên base hiện tại: trường đầu synth 2 cho near **0/0** (có post/post 0) ở cả T2/T3; trường polygon `n2495921972` cho **360/0** ở T2 và **456/0** ở T3. Trường polygon này có sân nhưng không có lỗ; bộ chọn lỗ sân chọn `r14484151`, hai lỗ, diện tích đo **3337.9895767604467 m²** so với plan **3337.99 m²**, sai lệch dưới 0.02 m² như assertion cũ. Không đổi giá trị kỳ vọng để hợp thức hóa dữ liệu sai.

Thêm harness bằng chứng `E/cifix62_regression.test.mjs`: ba test mới chạy riêng đúng ba ca lỗi, bắt buộc tiến trình con exit 0 và báo đúng 1 pass/0 fail/0 skip. Harness đỏ **0/3/0** trên source lịch sử, xanh **3/0/0** trên base ghim hiện tại. Nó tự nạp register ở câu lệnh đầu, chỉ dùng Node và giữ ngoài checkout vì test đích đã xanh. **Không có ca fails-on-base hiện tại để sửa**; yêu cầu đó được ghi N/A theo nhánh “đã xanh thì không đụng”, thay vì gọi source lịch sử là base ghim hoặc tạo lỗi không liên quan.

## Lệnh và kết quả

Các lệnh SC03/harness dưới đây có timeout 180 s; đường dẫn E là thư mục bằng chứng nêu trên. Không chạy full suite.

| Lệnh từ gốc worktree | Kết quả đạt/hỏng/skip; exit | Log trong E |
| --- | --- | --- |
| `node --test --test-concurrency=1 tests/schools/sc03_build.test.mjs` | Trước chỉnh sửa: **24/0/0; 0** | `base-original.tap` (reporter mặc định spec) |
| `node --test --test-concurrency=1 tests/schools/sc03_build.test.mjs` | Chạy lại cuối, không đổi mã/test: **24/0/0; 0** | `final-original.log` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/schools/sc03_build.test.mjs` | Sau công việc, mã/test nguyên byte: **24/0/0; 0** | `current-preload.log` |
| `node --test --test-concurrency=1 "$E/historical-sc03/tests/schools/sc03_build.test.mjs"` | Đối chứng lịch sử: **21/3/0; 1** dự kiến | `historical-original.log` |
| `CIFIX62_SC03_ROOT="$E/historical-sc03" node --test --test-concurrency=1 "$E/cifix62_regression.test.mjs"` | Regression mới trên source lịch sử: **0/3/0; 1** dự kiến | `regression-historical.log` |
| `CIFIX62_SC03_ROOT="$E/historical-test-current-code" node --test --test-concurrency=1 "$E/cifix62_regression.test.mjs"` | Test cũ/runtime hiện tại: **0/3/0; 1** dự kiến | `regression-old-test-current-runtime.log` |
| `node --test --test-concurrency=1 "$E/cifix62_regression.test.mjs"` | Regression mới trên base hiện tại: **3/0/0; 0** | `regression-current.log` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 "$E/cifix62_regression.test.mjs"` | Regression mới, preload: **3/0/0; 0** | `regression-current-preload.log` |

Mọi lượt trên có 0 ca hủy. Số trước/sau của tệp được giao là **24/0/0 → 24/0/0**; không gán sự cải thiện lịch sử 21/3/0 → 24/0/0 cho CIFIX62.

## Selector và phạm vi

Selector chọn đúng **31/1641 tệp, full=false**, do hai tệp tài liệu thay đổi; `selection.json` lưu danh sách và lý do từng tệp. Lệnh thực thi:

```sh
CIFIX62_NATIVE_CHROME="$CHROME_PATH" CHROME_PATH="$E/chrome_cpu.sh" \
TMPDIR="$E/tmp" OUT="$E/selector-artifacts" timeout 2400s \
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs \
  --base cfee833d5261d0e15e25cacf0dffcdc14bd92ee0 --run --no-cache --concurrency 1
```

Ca browser được selector chọn là `E9 real-font atlas keeps full-height ink inside .93R with contrast >=7.46`; đã chạy headless và đạt, không bị loại khỏi selection. `chrome_cpu.sh` thêm `--disable-gpu` cho phép raster canvas 2D này; không dùng kết quả để tuyên bố nghiệm thu GPU/perf. `browser-cpu.log` ghi invocation. Hai lượt bọc toàn selector bằng gpulock trước đó đều timeout khi ba khe Apple GPU bận, **chưa chạy test nào**; giữ nguyên ở `selector-lock-wait.log` và `selector-lock-wait-2.log`, không tính vào số test.

Selector hoàn tất đủ bốn nhóm, exit **1**; literal kết quả trong `TEST_SELECT.txt` và `selected-run.log`:

```text
TEST_SELECT pass=523 fail=6 files=31 ms=703182 skip=1
```

Một skip có sẵn: `attached inputs and recorded CSV hash, when explicitly enabled`, vì `R0_OV` không đặt. SC03 và harness mới không có skip. Không có SELECTOR_FULL_SKIPPED vì selection không yêu cầu full.

Chạy lại các ca đỏ trên worktree detached **cùng base ghim**, đặt trong E/base-cfee, liên kết dependency đã cấp, không cài đặt. Các lệnh dưới dùng cwd E/base-cfee và TMPDIR riêng trong E:

| Lệnh đối chiếu trên base | Kết quả đạt/hỏng/skip; exit | Bằng chứng và phân loại |
| --- | --- | --- |
| `timeout 90s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/fix2fu_watchdog.test.mjs` | **0/3/0**, thêm **1 file bị hủy** do deadline; **124** | `base-fix2fu.log`: cả ba lỗi named test khớp nguyên thông báo/stack sau chuẩn hóa root và thời gian; `ENOENT`, `scandir`, `/proc`; **base/env** |
| `timeout 180s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1e_activation.test.mjs` | **10/1/0; 1** | `base-i1e.log`: cùng ca smoke timeout, cùng `ENOENT scandir /proc`; **base/env** |
| Pages, lệnh chọn ca ngay dưới bảng | **2/2/0; 1**, 0 hủy | `base-pages-failures.log`: cùng hai ca đỏ của pages; toàn bộ payload lỗi khớp sau chuẩn hóa root, thời gian và bỏ stack nội bộ runner do chọn ít ca hơn; **base/env (lỗi base có sẵn)** |

```sh
timeout 480s node --test --test-concurrency=1 \
  --test-name-pattern='^(kế hoạch dựng từ HEAD:|deploy_pages:)' \
  tests/pages/build_pages.test.mjs
```

Hai lỗi pages đều bắt nguồn từ các finding source-context đã có trên base (ví dụ `js/act3d/textures.js:41:20`, `Mutated array/object text flow` / `Unresolved member vi`). Không sửa `tools/source_text_context.mjs`, `tools/pre_c2c_content.mjs`, `tools/build_pages.mjs`, nội dung hay kỳ vọng ngoài nhiệm vụ. Kiểm deploy của suite dùng fixture/stub và cổng từ chối; không phát hành thật.

`base-env-comparison.json` đối chiếu đủ **6/6 lỗi named test** và xác nhận ba tệp test khớp byte với base. `base-pages-normalized.diff` giữ phần khác biệt stack runner do chạy pattern. Không lấy lỗi base làm bằng chứng CIFIX62 gây hồi quy hoặc tự coi toàn selector là xanh. Worktree base và hai symlink dependency do job tạo đã được gỡ sau đối chiếu; giữ toàn bộ log/kết quả trong E.

Các fixture Linux lỗi `/proc` giữ tiến trình sống: dọn đúng helper/worker do các lượt này tạo, sau kiểm PID generation, nguồn gốc ancestry và cwd trong worktree/E; giữ kiểm tra ở `cleanup-verification.jsonl` cùng các snapshot `owned-*.json`. Một helper base bị reparent sau deadline được nhận diện bằng PID generation và ancestry đã ghi trước đó, rồi kiểm lại cwd trước dọn. Không tìm/kill theo tên, cổng hoặc SHA. Monitor selector kết thúc với `process-origins-final.json` **live:[]**; các PID đã dọn được kiểm lại trước khi hoàn tất.

`unchanged-code.json` xác nhận SHA-256 và byte của **19 tệp** schools/runtime/test/loader khớp base ghim. Thay đổi của CIFIX62:

- `KNOWLEDGE.md:1`: ghi kết quả đã xanh, lỗi giả định về trường synth 2 và cách chọn dữ liệu kiểm lỗ sân.
- `docs/CIFIX62_REPORT.md:1`: báo cáo này; bản E/CIFIX62_REPORT.md giống từng byte.

Không đổi test, assertion, ngưỡng, skip, runtime, asset/ASSETS_SHA, tools/ai hoặc bộ quét văn bản. Không áp dụng ngoại lệ sửa test trong commit CIFIX62; bảng trên giải thích bản sửa SC03FU đã có. Incidental: không có. Không tạo tác tử con, không push/deploy/release và không signal tiến trình của job khác.

STATUS: GO
