# CIFIX38 — fixture catalog trước overlay chạy được trên snapshot

Base: `4ff81314ae93cd7eb38c7880e59cdf4499358bb7`; Node `v24.21.0`, Linux hp-box. Bằng chứng: `/work/evidence/CIFIX38/`. Làm việc một tác tử, không cài phụ thuộc, dựng lại tổ tiên, sửa asset, push hoặc deploy.

## Nguyên nhân và phạm vi

Chạy nguyên lệnh CI trên base hiện tại cho **17 đạt / 1 hỏng / 0 skip**, exit 1. Lỗi thực tế là assertion `the pinned pre-overlay loader is a required fixture`: test mới của NYFc dùng `gitHas` rồi `git show 8db5bb98801a6ac7d067bc9efbf7c885d53b531c:js/v2/integration/ports.js`. Object này không có trong checkout một snapshot. Sáu ca cùng khu vực `nyfcfu_saved_state.test.mjs` cũng hỏng ngay ở fixture đó (**0 đạt / 6 hỏng / 0 skip**).

`culprit.diff` cho thấy NYFc chỉ sửa production bằng import composer, marker phiên bản, fetch `shop_world.json` và dùng collection được compose. Bảng `shops.json` không đổi. Defect runtime save cũ không nhập catalog đã được NYFcFU sửa trước base hiện tại: `js/v2/solo/shop4.js:18` bổ sung các ID còn thiếu bằng `createOwnershipState`, giữ hàng đã lưu và transaction. `docs/NYFcFU_REPORT.md:24` đã ghi cả ca NX154 từng xanh sau sửa đó. Vì vậy không hoàn nguyên overlay hoặc sửa lại runtime đã có.

Log CI đính kèm có 1 ca đạt rồi process nhận SIGKILL, chưa tới fixture save cuối tệp. Lượt tái hiện hiện tại chạy qua authority/PGlite và tới assertion thiếu Git object. Không tái hiện SIGKILL; bộ đếm cgroup `oom=0`, `oom_kill=0` ở lượt này không chứng minh nguyên nhân tín hiệu ở CI cũ. Không tuyên bố đã giải thích hay sửa được tín hiệu lịch sử.

## Ngoại lệ test sai: bằng chứng từng ca

Theo mục 3 của CIFIX38, chỉ sửa fixture phụ thuộc môi trường sai; mọi kỳ vọng nghiệp vụ và timeout giữ nguyên. Căn cứ từ đặc tả NYFc `/work/attach/CIFIX38-in/orig_spec.md`:

- TASK 1: “Keep raw cached inputs immutable; use the returned object” và “shop_world is a separate overlay”.
- TASK 2: “120 core-front IDs plus 150 existing stalls”, “No edited shops.json”, “No ... account reset”, “No ... fixture-injected catalog”. Fixture raw bảng cũ chỉ tạo đầu vào save nâng cấp; luồng current được nghiệm thu vẫn đi qua normal `createI1Content` → `createI1Solo` → registry, không có catalog override.
- TASK 3: “use actual catalog data and actual solo registry/adapters” và kiểm replay/reload với ví/biên nhận ổn định.

Đặc tả không yêu cầu test thường phải có commit Git lịch sử. Đó là phụ thuộc do test tự thêm. `docs/NX154_REPORT.md:95` ghi SHA-256 raw shops `c296bf01ec43ca6c7bd176e88e9c6555775ab8c88d5663b74d0e9642f307c9f6`; byte hiện tại khớp đúng giá trị này. Trong diff NYFc, duy nhất thay đổi table collection là composer thay `shops` bằng bản thêm overlay; những bảng còn lại vẫn đọc nguyên input. Do đó raw shops có sẵn là catalog trước overlay, không cần mã tổ tiên hay catalog tự tạo.

| Ca test thay fixture | Giá trị/điều kiện cũ → mới | Kiểm chứng vẫn bắt buộc |
| --- | --- | --- |
| NX154 `pre-overlay solo saves admit core fronts ...` | Commit loader `8db5bb988…` + SHA loader `3f38cb72…` → raw shops đã ghi trong báo cáo NYFc, SHA đầy đủ bên trên, đọc qua `createI1Content.json` | 150 sạp trước nâng cấp; 270 hàng catalog và 120 mặt tiền sau mở lại; sạp/xe đẩy đã sở hữu, ví, biên nhận và replay giữ nguyên; claim mặt tiền thành công qua registry thật và real-road fixture |
| NYFcFU `old-loader save admits 120 core fronts ...` | Cùng thay đổi nguồn fixture | Đủ 120 mặt tiền và default ownership; mọi trường cũ, unknown fields, ví/biên nhận/shifts giữ nguyên byte; replay không đổi document |
| NYFcFU `reconciliation is byte-idempotent ...` | Cùng thay đổi nguồn fixture | Đọc lần hai và reload giữ nguyên byte và số lần ghi |
| NYFcFU `catalog-removed lots are retained ...` | Cùng thay đổi nguồn fixture | Hàng bị gỡ khỏi catalog vẫn được giữ và hiển thị đúng sở hữu/available |
| NYFcFU `saved rows win over changed catalog definitions ...` | Cùng thay đổi nguồn fixture | Metadata/holder đã lưu thắng catalog mới; bổ sung mọi lot thiếu, gồm stall và front ngoài core |
| NYFcFU `command before polling can claim ...` | Cùng thay đổi nguồn fixture | Claim trước polling nhập catalog thật; 119 mặt tiền còn available; replay không ghi/thu tiền lần hai |
| NYFcFU `a rejected command keeps the old document intact ...` | Cùng thay đổi nguồn fixture | Lệnh bị từ chối rollback toàn document; state thành công sau đó nhập đủ 120 mặt tiền |

Đối chiếu máy trong `assertion-preservation.json`: giữ nguyên 110 dòng assertion nghiệp vụ của NX154 và 32 dòng của NYFcFU; toàn bộ sáu ca NYFcFU cùng storage helper nguyên byte. Số 150/120/270, ID/field comparison với server, SHA của dữ liệu gốc, transaction/replay/ownership, timeout/deadline/abort và các negative overlay case đều giữ nguyên. Không thêm skip, TODO, fallback hoặc điều kiện chấp nhận nhiều pin. Pin raw input thất bại trực tiếp nếu dữ liệu đổi; chuẩn hóa CRLF→LF chỉ để Git checkout trên hệ điều hành khác không đổi nội dung logic.

## Thay đổi

- `tests/v2/fixtures/pre_overlay_shop_catalog.mjs:8`: fixture dùng raw shops ghim hash từ báo cáo gốc, xác nhận 150 stall, lấy các bảng còn lại từ preflight/cache thật; kết quả bất biến.
- `tests/v2/nx154_front_catalog.test.mjs:337`: tạo save cũ bằng bảng gốc trên, giữ toàn bộ normal current content → registry/solo/authority paths và assertions; evidence ghi SHA input thay SHA loader không được dùng nữa.
- `tests/v2/nyfcfu_saved_state.test.mjs:14`: dùng chung fixture cho cả sáu ca saved-state cùng khu vực, giữ nguyên các assertion nghiệp vụ.
- `KNOWLEDGE.md`, mục 10: ghi bẫy Git lịch sử, raw overlay và giới hạn bằng chứng SIGKILL.

## Kiểm thử

Chạy từ gốc repo; chỉ tệp CI yêu cầu, sáu ca saved-state cùng khu vực và tập do selector chọn, không chạy cả bộ.

| Lệnh | Trước (đạt/hỏng/skip) | Sau (đạt/hỏng/skip) | Log |
| --- | --- | --- | --- |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx154_front_catalog.test.mjs` | 17/1/0, exit 1 | 18/0/0, exit 0 | `before.tap`, `after.tap` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nyfcfu_saved_state.test.mjs` | 0/6/0, exit 1 | 6/0/0, exit 0 | `saved-state-before.tap`, `saved-state-after.tap` |

Đối chứng âm, không chỉnh source trên đĩa:

```sh
node --import ./tests/net/register.mjs --import /work/evidence/CIFIX38/without-reconciliation.mjs --test --test-concurrency=1 tests/v2/nx154_front_catalog.test.mjs tests/v2/nyfcfu_saved_state.test.mjs
```

Hook chỉ bỏ block reconciliation hiện hành trong bộ nhớ, không dựng lại ancestor: **17 đạt / 7 hỏng / 0 skip**, exit 1. Ca NX154 và năm ca NYFcFU bắt `0 !== 120`; ca command-before-polling bắt `unavailable`. Các ca còn lại đạt. `negative-reconciliation.tap`, `negative-source.json` chứng minh fixture mới vẫn bắt defect runtime đã sửa. Control input cache khác raw file cũng bị assertion từ chối trước preflight (`negative-input.json`).

Probe save với `OUT=/work/evidence/CIFIX38 NX154_EVIDENCE_TAG=current node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-name-pattern='pre-overlay solo saves' tests/v2/nx154_front_catalog.test.mjs` đạt 1/1, giữ nguyên tất cả checks của ca đã chọn. `current-evidence.json` ghi 150→270 hàng catalog, 120 mặt tiền available, 271 hàng save gồm xe đẩy runtime; ví, biên nhận và replay không đổi, claim thành công. `runtime-unchanged.json` khớp hashes ban đầu của loader, solo adapter và raw shops.

Selector chọn **40/1421 tệp, full=false**; không chạy cả bộ. Lệnh đã chạy:

```sh
node /work/attach/primer/test_select.mjs --base 4ff81314ae93cd7eb38c7880e59cdf4499358bb7 --run --no-cache --test-timeout 120000
```

Census E10 chọn theo scanner vẫn hỏng 2 đạt/1 hỏng trên candidate và trên worktree sạch của đúng snapshot base (không tìm/dựng merge tổ tiên): `tests/npc5/nk1b.test.mjs` và `tests/tools/script_hygiene.test.mjs` chứa host path chưa gate. Assertion body giống hệt (`e10-comparison.json`, `e10-base.tap`, `e10-candidate.tap`); không sửa ngoài phạm vi. Lệnh đối chiếu ở mỗi worktree: `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs`.

Nhóm v2 trong selector hoàn tất **180 đạt / 0 hỏng / 0 skip**, bao gồm cả hai tệp catalog/save. Nhóm Pages đạt **48/0/4 skip** do thiếu input có gate từ trước. Literal kết quả (`selector-run.log`, `TEST_SELECT.txt`), exit 1:

```text
TEST_SELECT pass=548 fail=6 files=40 ms=904759 skip=20
```

Sáu lỗi chỉ nằm trong hai tệp E10 và NX153; không có lỗi mới. NX153 có 12 đạt/5 hỏng/0 skip ở cả candidate và worktree sạch base; cùng năm tên ca hỏng và cùng lỗi thiếu revision `63f855fcbf65622f42e717c4e9eb816a7bc91f84^{commit}`. Lệnh ở mỗi worktree: `node --test tests/qa/nx153_telemetry.test.mjs`. `nx153-{candidate,base}.tap`, `nx153-comparison.json` giữ bằng chứng; không khẳng định mọi byte diagnostic giống nhau vì PID, scratch và đường dẫn checkout khác. E10 và NX153 không bị sửa. Hai mươi skip thuộc test có sẵn, không thuộc hai tệp catalog/save; không thêm hoặc đổi skip.

Chỉ hai tệp scanner đỏ mới được đối chiếu trên đúng snapshot dispatch; không tìm merge hoặc dựng tổ tiên noibo. Các worktree tạm đã gỡ. So với snapshot dispatch: lỗi được giao 17/1/0 → 18/0/0; khu vực saved-state 0/6/0 → 6/0/0; scanner đỏ giữ nguyên tổng 14 đạt/6 hỏng/0 skip ở cả hai phía.

## Nghiệm thu và bàn giao

`git diff --check`, kiểm syntax fixture và brand scan theo `scanBrandText`/`validateAllowlist` đạt; `todoSkipHits` trả rỗng. Thay đổi gồm đúng fixture chung, hai tệp test, báo cáo này và KNOWLEDGE. Runtime, dữ liệu/overlay, asset pin, dependencies và tools/ai nguyên byte.

Sau commit chạy `node /work/attach/primer/accept_check.mjs --tag CIFIX38`; kết quả được lưu tại `/work/evidence/CIFIX38/acceptance.log` và `/work/evidence/CIFIX38/acceptance.json`.

STATUS: GO
