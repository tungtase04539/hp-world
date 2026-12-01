# NX43 / NXJa — Giữ trạng thái picker xuất thân (2026-11-10)

NXJa sửa trạng thái DOM của picker khi đổi layout: lựa chọn, ý định xác nhận legacy, trạng thái lưu và thông báo thử lại thuộc một `viewState` ngoài `render()`. Callback bất đồng bộ cập nhật state và render cây hiện hành; không giữ nút/notice từ cây đã thay thế. Phần nghiệm thu dưới đây chỉ thuộc job CPU NXJa.

Viewport/visual acceptance: PENDING NXJc (Mac)

## Nguồn và phạm vi

- Exported base: `1b7fe797a89a3f8f5a7d77df0155930229d86969`, chốt trước sửa trong `/work/evidence/nxja/base.txt`.
- Commit production: `7fd649188300dd7a6f5613549a702945a26056b5`.
- Input `SOURCES.json` tham chiếu noibo `0ed513bc29fc3bdec6c5f07badfd125d2079e228`; cả 17 hash nguồn đều khớp exported base. Xem `source-verification.json`, `input-sha256.txt`, `contracts-inputs.log` trong `/work/evidence/nxja/`.
- Primer, `FACTS.md`, `D1-origin.md`, `CLAUDE.md` và phần KNOWLEDGE liên quan G18b/I1d đã được đọc. Theo WRITE_SET, ghi chú sổ tay nằm cuối báo cáo này; không append vào KNOWLEDGE.

Diff thực tế (so với exported base):

| Tệp | Thay đổi |
| --- | --- |
| `js/phone/origin.js` | Một state `{selected, phase, notice, focus}`; phase điều khiển Start/accept/review và confirmation. Khóa ý định khi đang xác nhận/lưu, giữ focus theo control logic, giữ focus bên ngoài khi resize/dispose. Guard `alive`/`view.current()` bao quanh kết quả lưu và Continue. |
| `tests/v2/nx43_origin_viewports.test.mjs` | 33 ca hành vi qua mount thật, adapter solo đăng ký và readiness thật. |
| `tests/v2/fixtures/nx43/copy.json` | Snapshot copy VI/EN của cả hai nhánh fresh/legacy, lấy từ base trước sửa. |
| `tests/v2/fixtures/nx43/dom.mjs` | Theo dõi ghi vào các control cũ; chỉ phát resize/phím. Không giả hình học hoặc sửa selector Tab. |
| `tests/v2/fixtures/nx43/base_origin.mjs` | Loader tùy chọn để chạy lại test mở rộng với đúng byte `origin.js` của base, giữ nguyên URL/import tương đối. |
| `docs/NX43_REPORT.md` | Kết quả, giới hạn, bàn giao và ghi chú append-ready. |

Chỉ `origin.js` là runtime thay đổi. `pickerLayout`, `pickerModel` và toàn bộ prefix copy của module giữ nguyên byte; CSS giữ nguyên. Không thêm adapter, client, save, API, timer hoặc nguồn authority. Các chữ ký Provides vẫn là `pickerLayout(viewport)`, `pickerModel(...)`, `mount(host, ctx, params)`.

## A1 — Đỏ trước sửa, xanh sau sửa

Lệnh ở `/work/repo`:

```sh
timeout 240s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/nx43_origin_viewports.test.mjs
```

Đỏ hợp lệ trước sửa production: `/work/evidence/nxja/a1-red.tap`, test commit `76b770b`. Test **pending origin commit stays disabled across layout resize** chọn `tho_cang`, trì hoãn `choose` trên facade của `f.game.v2.solo('origin')`, resize fake window 390×844 → 640×360 rồi query lại control đang gắn. Assertion nhận `{disabled:false, notice:''}` thay cho `{disabled:true, notice:'Đang lưu…'}`. Lúc đó diff production rỗng; xem `production-unchanged-before-red.log`. Call-count=1 chỉ là regression chống gọi lặp, không phải lập luận đỏ.

Xanh: `/work/evidence/nxja/a1-green.tap`, 34 pass / 0 fail / 0 skip / 0 todo (33 subtest + parent). Ba ca bổ sung sau lần đỏ đầu kiểm resolve không ghi control cũ, callback bị đóng khi đang await và Continue sau đổi tài khoản. Lần replay mở rộng bằng loader với source base hash `a46b826932f535f93d5d283db0b386a5479333435863ec9d7cfab6e5171df643` cho 9 subtest đỏ: `a1-base-replay.tap`.

Các thử harness chưa hợp lệ được phân biệt trong `test-evidence-index.json`: có lượt SIGKILL khi assertion cố định dạng cả cây fake DOM; có lượt refactor trả closure mà chưa chạy. Chúng đã được sửa trước production và không được dùng làm bằng chứng pass. Assertion so identity hiện ghi boolean gọn; fixture producer dùng chung nối tiếp, seed quest chỉ reset giữa các ca độc lập. Facade được hoàn nguyên và fixture dispose trong `finally`.

## A2 — Các chuyển trạng thái đã kiểm

PASS qua đường `loadI1dPrepared` → `createI1dFixture` → `withTestDOM` → `mount(host,{game:f.game,solo:true},{legacy:false,preloaded:true})` → `await disposer.ready`:

- Đủ sáu ID, mỗi ID ở cả VI và EN: copy, rows, `data-origin`, aria radio, lựa chọn, nút Start, chỉ một lần commit, số dư không đổi, read-only và reopen.
- Adapter solo thắng `params.origin`; readiness được gọi. ArrowLeft/Right/Up/Down, Home/End, roving tabIndex và focus control ở ba layout family; Space/Enter tại choices không tự commit.
- Resize trước xác nhận, khi xác nhận legacy và khi lưu chờ; review rồi accept; giữ lựa chọn và confirmation intent; gọi lặp Start/accept khi chờ vẫn chỉ một lệnh adapter. Start/accept/review giữ disabled và notice đang lưu ở cây LIVE.
- Rejection và `{ok:false}` sau resize: cây LIVE có thông báo thử lại, Start được bật lại, lựa chọn còn nguyên, retry commit đúng ID. Theo dõi control cũ xác nhận không ghi vào cây bị thay sau resize.
- Resolve/read-only/Continue, conflict hiển thị lựa chọn lưu thật và chỉ Continue mới gọi callback ở nhánh conflict. Giữ focus logic cho Start, card, accept/review, dot chuyển về card và Continue; resize/dispose không lấy focus bên ngoài.
- Close/đổi account trước resolve hoặc reject; callback `onChosen` đang await rồi close; zero callback tiếp sau và zero ghi DOM tiếp sau cleanup. Disposer đồng bộ trước/sau ready, tháo resize listener và reopen sạch.

Đây là kiểm trạng thái bằng fake DOM, không phải kiểm viewport. Fake DOM không có `getClientRects`, không mô phỏng đúng `:not(:disabled)`/selector tabIndex hoặc focus native của nút disabled. Không thực thi hay chứng nhận Tab containment, click/touch reachability, kích thước, overflow hoặc hình ảnh.

## A3 — Contracts và hồi quy bắt buộc

```sh
timeout 120s node /work/attach/NXJa-in/check.mjs inputs
timeout 120s node /work/attach/NXJa-in/check.mjs requires "$BASE"
timeout 120s node /work/attach/NXJa-in/check.mjs final "$BASE"
timeout 240s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/g18b_picker.test.mjs tests/v2/i1d_apps.test.mjs tests/v2/i1d_followup.test.mjs
```

Input hashes PASS (5 input manifest entries); REQUIRES PASS (16 file contracts); log gates G18b/I1d thuộc host precheck như checker công bố, không dựng lại lịch sử noibo từ root export. Provides 3/3 được gọi trong focused test. Ba tệp bắt buộc: 20 pass / 0 fail / 0 skip / 0 todo, bằng chứng `a3-mandatory.tap`.

Final scope/brand/parse check PASS: 6 tệp đúng WRITE_SET, 3/3 Provides, zero brand hits/new hits; `contracts-final.log`, `changed-file-brand-scan.json`, `scope-check.json`. QA DOM contract giữ `.v2-origin-footer > button`, `.v2-origin-card[aria-checked]`, `data-origin`, `.v2-origin-button`, `Bắt đầu với …`.

## A4 — Test selector và lỗi kế thừa

```sh
timeout 180s node /work/attach/primer/test_select.mjs --base "$BASE" --json --no-cache
export CHROME_PATH=/work/evidence/nxja/browser-not-permitted
timeout 1800s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run --no-cache
```

Plan `test-select-plan.json`: `full=false`, chọn 71/1261 tệp. A1 chạy riêng. `CHROME_PATH` được cố ý trỏ tới executable không tồn tại để tuân thủ yêu cầu **không chạy browser**; hai ca G17 dùng ENV gate sẵn có và không được tính là nghiệm thu render. Chromium có thể tồn tại trong image; đây không phải tuyên bố thiếu công cụ. Xem `selected-environment.txt`.

Kết quả literal (exit 1 vì lỗi kế thừa):

```text
TEST_SELECT pass=755 fail=17 files=71 ms=1235735 skip=24
```

Có 17 kết quả fail, 15 tên khác nhau ở 6 tệp; tất cả đã tái hiện theo tên trên pristine base. `failure-name-comparison.json` không có tên chưa đối chiếu. Các skip gồm input lịch sử/asset không có trong export và hai ca G17 bị chặn browser theo nhiệm vụ; không coi là đã đo. Bằng chứng toàn lượt: `test-select-run.log`; plan có thêm báo cáo vẫn chọn đúng cùng 71 tệp (`plan-selection-comparison.json`). Năm lỗi đầu đã tái hiện theo tên trên worktree base sạch `1b7fe797…`, không sửa assertion hay tệp ngoài phạm vi:

| Tên test | Nguyên nhân cùng có trên base | Bằng chứng |
| --- | --- | --- |
| E10 every pinned Git, host or box input declares its environment contract | Host path chưa gate trong `tests/npc5/nk1b.test.mjs` | `pristine-known-failures.tap` |
| XB2a static isolation: only admitted kit clients, pure workers, brands and allowlist | Edge `ao_geometry.js` → `dialects.js` ngoài danh sách cũ | Cùng tệp TAP |
| SENS1: ports, cargo jobs, scenery, labels and generated footprints stay identical to the approved base | Hash `js/jobs4/port/crane.js` khác pin SENS1 | Cùng tệp TAP |
| G3a current port integration boundary: default graph, flag, inert imports and contracts | `NX21_CRANE_LAYOUT` ở 390×844 | Cùng tệp TAP |
| G3c current port integration boundary: default graph, flag, inert imports and contracts | `NX21_CRANE_LAYOUT` ở 390×844 | Cùng tệp TAP |

Các lỗi NX21 tiếp theo cũng tái hiện trên pristine base: `NX21 ordinary G3a/G3c consumers need no historical revision`; `guarded-enabled-only-import / G3a` và `/ G3c`; `innocuous-props-implementation / G3a` và `/ G3c`; `CRLF-text / G3a` và `/ G3c`; parent `NX21 mutations and positive controls execute through BOTH old consumers`; `NX21 source export has no Git, tags, ancestors or git executable`; `NX21 writes its complete executable proof matrix`. Chúng cùng bắt nguồn từ crane layout hoặc matrix thiếu dòng khi consumer đã lỗi. Xem `pristine-nx21.tap` và `failure-name-comparison.json`: 15 tên lỗi phân biệt của candidate đều có tên đỏ tương ứng trên base.

Lệnh đối chiếu, cwd `/work/nxja-pristine` (HEAD đúng exported base, status sạch trước/sau):

```sh
timeout 240s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/e10_hermetic_census.test.mjs tests/gfx_xb2a_provides.test.mjs tests/sensitive_sites.test.mjs tests/v2/g3a_isolation.test.mjs tests/v2/g3c_isolation.test.mjs
timeout 300s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/nx21_port_isolation.test.mjs
```

## A5 — Bàn giao NXJc / Mac

NXJc nhận các export hiện hữu và CSS thực sau merge marker của host. Các trường hợp sau **chưa đo** và phải kiểm bằng render thật: 640×360, 390×844, 1280×800; zoom 200%; safe area khác zero; resize khi đã chọn card, đang mở confirmation legacy và đang chờ save; phím mũi tên/Home/End, focus native kể cả control disabled, vòng Tab/Shift+Tab, review/accept, retry sau lỗi. Kiểm Start/notice/confirmation còn thấy và thao tác được, overflow và vị trí footer theo D1/CSS của NXJc.

Không có browser/GPU/world boot, ảnh hoặc kết luận reachability/performance từ job này. Không chạy `tools/diag.mjs` vì đây là sửa DOM state theo phạm vi được giao.

## NX43 (2026-11-10)

- Picker có render thay cây phải giữ selection/phase/notice/focus ở state ngoài render; Promise lưu không giữ control DOM cũ.
- `saving` khóa ý định cùng Start/accept/review; `confirming` giữ card đang review qua đổi layout; lỗi đưa về retry trên cây hiện hành.
- Chỉ phục hồi focus của control logic khi focus đang thuộc picker; dot biến mất ở grid/dialog chuyển về card cùng ID. Cleanup vẫn đồng bộ và giữ guard account/current trước callback.
- Test origin qua fixture I1d phải bọc adapter đã đăng ký trên `game.v2.solo`, vì adapter đó thắng `params.origin`; await `.ready` của disposer.
- Fake DOM chứng minh state/call/cleanup; không chứng minh hình học viewport, Tab containment hoặc hành vi focus native. Nghiệm thu render thuộc NXJc/Mac.

CPU NXJa: A1–A5 đạt trong phạm vi state fix; không có failure mới thuộc job. Bằng chứng tự kiểm A1–A5, diff/brand/hash và lệnh nghiệm thu cuối nằm ở `/work/evidence/nxja/self_review.md`. Giữ gate viewport/visual cho NXJc/Mac như bàn giao trên.

STATUS: GO
