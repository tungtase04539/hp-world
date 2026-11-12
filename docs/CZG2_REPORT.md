# CZG2 — khôi phục pin nguồn dây đã duyệt

BASE: `e092100d21650587f5c579c56f63705391dc8421`; nhánh `mac/CZG2`.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/CZG2`.

Quyết định class O: XB5b9 (`cb226077e`) chủ động thay nguồn dây pass 1/2;
XB5b9FU (`09b7dd8ae`, triển khai `8908afb70`) hoàn thiện target theo đầu trên
dải authored và loại riêng dây `restored` khi trim T1/T0. BASE vẫn giữ nguyên
blob đó, như `docs/XB5b9FU_REPORT.md` và pin hợp đồng XB5b8 đã ghi.
Chỉ cập nhật pin `wires.js` của XB5b5 và thêm hai dòng provenance; bốn pin authored,
mọi assertion, tên test, fixture, threshold và mã production giữ nguyên.

| Git object | SHA-256 của `git show <commit>:js/gfx/street/wires.js` |
|---|---|
| XB5F `e3e23119b` | `95aa1c4525d85b35102cc42763d0baa6e462835c7f5b8366da150e12bc0e081c` |
| XB5b9 merge `cb226077e` | `010f8a84528734201248aed80ec94fda1ff0b03cce8651bb0ec523c7c963477b` |
| XB5b9FU `8908afb70` | `e9aaadcac3def8ef2735de6a03ea44b7896d758c8d4818bfdfd87a6f0654c453` |
| XB5b9FU merge `09b7dd8ae` | `e9aaadcac3def8ef2735de6a03ea44b7896d758c8d4818bfdfd87a6f0654c453` |
| BASE `e092100d2` | `e9aaadcac3def8ef2735de6a03ea44b7896d758c8d4818bfdfd87a6f0654c453` |

Đủ cả năm object, không fetch. Lịch sử `e3e23119b..BASE -- js/gfx/street/wires.js`
chỉ liệt kê `2ecd5ca4f` (XB5b9) và `8908afb70` (XB5b9FU).
`provenance.json` lưu hash từ byte Git, quan hệ ancestor và lịch sử nguyên bản.

A0: đã đọc CLAUDE và các mục KNOWLEDGE XB5b5/XB5b8/XB5b9/XB5b9FU;
bốn source REQUIRES trên BASE đạt, exit 0 (`requires.json`). REQUIRES_LOG thuộc
log điều phối remote; Mac chỉ kiểm source theo chỉ dẫn, không đọc hoặc tạo
`final_gate.log`. Git objects xác minh độc lập hai merge được nêu.

A1: census Git BASE dưới tests/tools exit 0 (`census.txt`). Các dòng nx167
`run40289c8.json:515–524`, `run74072bc.json:572–581` là failure captures;
nx89 `witness.json:53,1356–1360` là inventory/witness data. Không sửa các JSON.

A2: đúng lệnh CI trên test/production chưa sửa exit 1, chỉ một failure
`js/gfx/street/wires.js`: actual `e9aaadca…`, expected `95aa1c45…`
(`base-red.tap`). Checkout BASE có 25 test: 24 pass/1 fail/0 skip/TODO,
khác số 16/1 của mô tả CI cũ; giữ nguyên cả 25 test.
Provenance exit 0. Hồi quy độc lập trong evidence so hai contract với blob merge
và cả năm pin: trên Git BASE exit 1 đúng lỗi lệch pin (`new-regression-base.tap`).

A3: ba lần liên tiếp nguyên lệnh CI đều exit 0, mỗi lần 25/25 pass,
0 fail/cancelled/skip/TODO (`final-{1,2,3}.tap`). BASE có 25 test nguyên trạng,
vì vậy đây là đủ toàn bộ contract thay cho số 17/17 của mô tả cũ; không bỏ test
để khớp số cũ. Hash kế hoạch main/worker 1/2/4 giữ nguyên so với base-red.
Hồi quy độc lập cuối 1/1, exit 0, cả plain Node và preload register.

A4: nhóm XB5b8/XB5b8FFU/E10/NX225 exit 0, 46/46 pass/0 skip/TODO
(`regression.tap`); `node tools/ci_brand_grep.mjs` exit 0 (`brand.log`).
Selector JSON exit 0, `full=false`, chọn 39/1592 tệp theo BASE ghim;
`--run --no-cache` exit 1 với dòng tổng nguyên văn:

```text
TEST_SELECT pass=628 fail=16 files=39 ms=514177 skip=10
```

Cả 16 failure đều tái hiện trên detached BASE; không sửa ngoài phạm vi.
Replay nhóm register: 66 pass/13 fail/0 skip; replay pages: 49 pass/3 fail/0 skip,
cả hai exit 1. Mười lỗi Linux supervisor là `base/env`; các mismatch nguồn
kế thừa được ghi riêng. Từng tên, diagnostic và actual/expected lưu trong
`baseline-comparison.json`, cùng raw `base-replay-register.tap` và
`base-replay-pages.tap`.

| Tệp | Số lỗi | Phân loại và nguyên nhân tái hiện trên BASE |
|---|---:|---|
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | base/env: `prctl` không có trên Darwin |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | base/env: supervisor yêu cầu Linux `/proc`/`prctl` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | base/env: supervisor Linux/startup không được giữ |
| `tests/v2/g16a_ingestion.test.mjs` | 1 | base/inherited: byte `content/v2/so16/art.json` |
| `tests/v2/nx46_so_release_metadata.test.mjs` | 1 | base/inherited: cùng byte `content/v2/so16/art.json` |
| `tests/v2/nx48_asset_manifest.test.mjs` | 1 | base/inherited: `i1_manifest_pin_invalid` ở Git SHA-256 |
| `tests/pages/build_pages.test.mjs` | 2 | base/inherited: cùng danh sách source-context refusals |
| `tests/pages/build_pages.test.mjs` | 1 | base/env: census scratch thấy tên thư mục foreign thay đổi |

Mười lăm diagnostic khớp sau chuẩn hóa path/nonce/PID. Riêng NX106 cùng assertion
và vị trí: chỉ tập tên `hp-pages-catalog-foreign-*` biến động, mọi tên scratch
không phải foreign giữ nguyên trong mỗi run; số/tên foreign có thể khác trên host
chung. Không xoá bất kỳ thư mục foreign nào. Replay dùng symlink dependency sẵn có,
không cài/download; lượt sơ bộ thiếu dependency không dùng làm chứng cứ phân loại.
Detached BASE và symlink do job tạo đã được gỡ (`base-replay-cleanup.json`).

A5: `scope_checks.mjs` exit 0; `contract.diff` đúng một giá trị pin và hai dòng
comment. Changed + untracked chỉ có hai tệp WRITE_SET. Bốn pin còn lại, toàn bộ
assertion/tên test, production, authored data, các fixture và KNOWLEDGE nguyên byte;
`git diff --check BASE` exit 0. `census-review.json` giữ SHA-256 của ba JSON lịch sử.

Tổng hợp exit và số test: `regression-exits.json`, `validation-summary.json`.
Tự duyệt TASK 1–2/A0–A5: `self_review.md`; không có required FAIL chưa giải quyết.
GO cho bản sửa pin; 16 failure hồi quy trên BASE được giữ nguyên trong bàn giao.

## CZG2 (2026-11-13)

A source-byte pin in one contract must be re-pinned by the merge that changes the source.
Đối với pin byte nguồn, cập nhật trong chính merge thay nguồn;
đối chiếu chuỗi Git và các contract liên quan trước khi chuyển pin. Giữ archive
CI lịch sử nguyên byte. KNOWLEDGE.md chỉ đọc theo phạm vi nhiệm vụ.

STATUS: GO
