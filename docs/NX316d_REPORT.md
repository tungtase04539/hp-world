# NX316d — Giữ yêu cầu Quán khi envelope mạng sai kiểu

## Mốc mã và phạm vi

- BASE/HEAD lúc nhận việc: `30cb221a142417332048d15e1b4894a36ff16083` (root commit bất biến của hộp).
- Commit mã và test cuối: `cbf5bd40040d3196a54d704009c0bc0e32e19f51`; nhánh `nx316d-quan-envelope`. Commit báo cáo được ghi tiếp trên nhánh này; hash HEAD bàn giao và trạng thái sạch nằm trong `final_git_state.log` tại OUT.
- OUT: `/work/evidence/NX316d/`; bản báo cáo cuối tại đây phải giống từng byte với `docs/NX316d_REPORT.md`.
- Bắt đầu `2026-11-17T09:05:52Z`; mã/test đã commit `09:23:27Z`, trước feature stop `10:15:52Z`; hạn bàn giao `10:45:52Z`.
- Đúng ba đường trong WRITE_SET: `js/phone/quan_pending.js`, `server/test/nx316d_quan_envelope.test.js`, `docs/NX316d_REPORT.md`. Không có incidental ngoài WRITE_SET.
- SPECCHK: đủ export/const/test yêu cầu. Dependency attestation do task cung cấp: `final_gate.log:14911`, `NOIBO_MERGED NX277 f26fda818 01:30`, khớp REQUIRES_LOG. Log tích hợp thô không được mount; `dependency_attestation.txt` ghi rõ nguồn attestation, không giả làm log máy chủ.
- DEPS_OK: Node `v24.21.0`, npm `11.19.0`; server có PGlite `0.5.10`, pg `8.23.1`, ws `8.22.0`. Root node_modules không có; các lệnh bắt buộc vẫn chạy được. Không cài hoặc sửa phụ thuộc.

## Lỗi và cách sửa

BASE dùng truthiness của `result.ok`, nên `{ok:'true'}` giải phóng pending sai; null gây TypeError. Hàm hiện kiểm tra object không null/array, own `ok` boolean nguyên thuỷ, và own `error` string nguyên thuỷ khi `ok` false. Thành công bỏ qua metadata error không dùng. Thiếu error hoặc own error string chưa biết giữ nguyên object/payload và trạng thái chưa chắc chắn. Error kế thừa/sai kiểu, envelope sai kiểu hay phép đọc ném lỗi đều trở thành `{ok:false,error:'network'}`.

Chỉ send/kiểm tra envelope nằm trong try/catch. `clear()` nằm ngoài, nên lỗi gốc vẫn reject. Giữ nguyên 15 lỗi dứt khoát, signature/export và shape `{result,uncertain}`; mỗi lần gọi chỉ send một lần với chính body nhận vào. Không retry tự động, clone/mutate body, sửa UI/copy hay NX277 account lifetime/recovery.

## A1 — BASE-red rồi green, cùng nguyên test

Đã viết test mới trước runtime. `base_red_integrity.log` chứng minh runtime còn đúng blob BASE `8eb7488240c8116fffc3ee2a220828fa3670e743`. SHA-256 của test trước/sau sửa đều `ce8056b11609d7a876fd6243de50d0faba3162678884886d4aaaf918fa92b21e`; không sửa oracle sau red.

Các lệnh chạy từ `/work/repo`, bash với `set -o pipefail`:

```bash
# P1
 timeout -k 5s 180s node --test --test-concurrency=1 server/test/nx316d_quan_envelope.test.js
# P2
 timeout -k 5s 180s node --import ./tests/net/register.mjs --test --test-concurrency=1 server/test/nx316d_quan_envelope.test.js
```

| Lượt | Exit | Pass/fail/skip/TODO | Bằng chứng OUT |
| --- | ---: | --- | --- |
| P1 trên runtime BASE | 1 | 42/55/0/0 | `a1_base_plain.log` |
| P2 trên runtime BASE | 1 | 42/55/0/0 | `a1_base_preload.log` |
| P1 sau sửa | 0 | 97/0/0/0 | `a1_green_plain.log` |
| P2 sau sửa | 0 | 97/0/0/0 | `a1_green_preload.log` |

Primary đỏ đúng assertion `malformed ok must not clear pending intent`: actual clear=1, expected=0 tại test dòng 12, ở cả hai mode; không phải lỗi import/setup/timeout. 97 ca bao phủ null/undefined, primitives, array own ok, inherited/missing/nonboolean/boxed fields, getter/trap ném lỗi, cả 15 definitive errors, unknown/missing-error identity, null-prototype objects, success identity/metadata không dùng, send sync-throw/rejection, clear-throw giữ error gốc và retry cùng body/requestId với tổng clear=1. Đối chiếu từng ca và từng mode: `red_green_classification.tsv` (194 hàng); 55 ca BASE-red được sửa, 42 ca BASE-green vẫn đạt; NEW=0, ENV-unresolved=0 cho A1.

## A2 — Các oracle chỉ đọc bắt buộc

```bash
# /work/repo
 timeout -k 5s 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=180000 tests/net/quan_pending.test.mjs tests/v2/nx277_quan_account_lifetime.test.mjs
# /work/repo/server
 timeout -k 5s 900s node --test --test-concurrency=1 --test-timeout=180000 test/quan.test.js
```

Cả hai exit 0: client 60/60 (pending 2 + NX277 58), server 4/4; không fail/skip/TODO (`a2_client.log`, `a2_server.log`). Server chỉ dùng fixture PGlite memory hiện có, đóng DB/temp trong cleanup của oracle. Caller và tất cả fixture/oracle vẫn nguyên byte.

## A3 — Selector, preflight và fallback được giao

```bash
 timeout -k 5s 180s node /work/attach/primer/test_select.mjs --base 30cb221a142417332048d15e1b4894a36ff16083 --json --no-cache
 timeout -k 5s 180s node /work/attach/primer/test_select.mjs --files js/phone/quan_pending.js --json --no-cache
 timeout -k 5s 180s node /work/attach/primer/test_select.mjs --files server/test/nx316d_quan_envelope.test.js --json --no-cache
 timeout -k 5s 600s node /work/attach/primer/test_select.mjs --files server/test/nx316d_quan_envelope.test.js --run --no-cache
```

Ba preview exit 0: BASE 453/2031, source 451/2031, new test 89/2031; cả ba `full=false`. Không chạy full suite. Toàn bộ selected/reasons được lưu trong `selector_base.json`, `selector_pending.json`, `selector_newtest.json` và các TSV edges.

Preflight thấy fanout qua `tools/ci_brand_grep.mjs =>> js/phone/quan_pending.js` và quét Git/repo/docs; hai entrypoint `server/test/pg_boot.test.js`, `server/test/j2_hello_final_lock_pg.test.js` đòi PostgreSQL thật. Dùng đúng ngoại lệ scanner-only/live-service của A3: không chạy `--base --run` với fanout này. Các cạnh/tệp loại khỏi runtime được ghi từng hàng, nguyên lý do, trong `selector_excluded.tsv`; chỉ kiểm cú pháp/scanner an toàn. Không thay selector/config/registry hay oracle.

Selection 89 đã được preflight offline (fake adapters/PGlite/loopback; nhánh GPU chỉ bật bằng cờ riêng không đưa vào lệnh). Lệnh chính xác timeout600 exit124: nhóm root/net đã 197 pass/0 fail/1 skip (`R0_OV not set`); lượt dừng trong `tests/v2/nx21_port_isolation.test.mjs`. Không có assertion đỏ trước khi ngắt và **không có** dòng TEST_SELECT tổng kết cho lượt này. Giữ nguyên log `a3_selector_newtest_run.log`, không coi lượt timeout là đạt.

Fallback dùng graph view chỉ đọc để tìm đầy đủ 14 đường import/run, giữ nguyên `runTests/loadSerial` của selector (`selector_runtime_paths.json`, `runtime_selection.mjs`). Lệnh: `timeout -k 5s 1800s node /work/evidence/NX316d/runtime_selection.mjs`, per-test180000. Exit 0; 347 pass, 0 fail/skip/TODO trong đủ 14 tệp. Dòng tổng kết thực tế từ `a3_runtime_selection.log`:

```text
TEST_SELECT pass=347 fail=0 files=14 ms=667757
```

Bổ sung importer động RG4d và boot loader, không sửa file:

```bash
 timeout -k 5s 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=180000 tests/ld_load.test.mjs tests/pages/rg4d_ui_text.test.mjs
```

Exit 0, 46/46, không fail/skip/TODO (`a3_runtime_extra.log`). Toàn bộ phần còn lại của 453 selected: 438 scanner-only tests + 67 JS/MJS tools, tổng 505 tệp, kiểm syntax exit0 bằng `timeout -k 5s 600s node /work/evidence/NX316d/scanner_syntax.mjs`; từng lệnh/file/exit ghi trong `scanner_syntax_results.json`. Kiểm brand/i18n thực thi trên thay đổi cũng đạt. Coverage cuối từng selected file: `selector_coverage.tsv` (453 hàng, đủ 14 runtime + RG4d + 438 scanner-only; test server Quán còn được chạy riêng theo A2).

Lần chạy script syntax phụ đầu tiên exit1 do regex cắt nhầm `tests/tools/...` thành path không tồn tại; đã sửa script ngoài repo, lưu log lỗi và các lượt sửa. Lượt cuối 505/505 đạt; không phải lỗi runtime/oracle, không có thay đổi repo để né kiểm tra.

## A4 — Hợp đồng, ownership và kiểm tra tĩnh

- Hai lệnh `timeout -k 5s 60s node --input-type=module --check < js/phone/quan_pending.js` và tương tự cho `server/test/nx316d_quan_envelope.test.js`: exit0.
- `git diff --check BASE`: exit0; chốt lại sau report trong `a4_final_diff_check.log`. Changed + untracked đúng WRITE_SET, mọi tệp thường; không E/evidence/assets/node_modules hoặc đường denylist trong commit.
- `timeout -k 5s 180s node /work/evidence/NX316d/static_checks.mjs`: export/REQUIRES/Provides, definitive byte parity, test không skip/TODO và cùng SHA BASE-red, 12 readonly blobs, brand đều đạt; lượt cuối `a4_static_final.log` cũng exit0.
- Brand gọi đúng `validateAllowlist` + `scanBrandText` từ `tools/ci_brand_grep.mjs` cho cả ba file; 0 hit, allowlist nguyên byte (`brand_results.json`).
- `timeout -k 5s 180s node tools/check_i18n_js.mjs --ci --json` trước/sau: exit0/0; total9031→9031, own path count0→0, 0 new findings. `i18n_compare.json`, raw JSON `.log` và bản gzip giữ nguyên bằng chứng; không sửa baseline.
- Census dispatch và sau sửa cho `quan_pending|settleQuanRequest|envelopeUncertain` trong tests/server/test/tools: chỉ oracle cũ Read-only, baseline i18n Read-only, và test mới thuộc job. `consumer_census_base.log`, `consumer_census_final.log`; census caller bổ sung đều Read-only trong `caller_census_readonly.log`.
- `readonly_parity.json` xác minh caller `js/phone/quan.js`, NX277 oracle/ports, test pending/server, API/game Quán, protocol, brand allowlist, i18n baseline, CLAUDE/KNOWLEDGE không đổi. Không có route census mới được liệt kê; routes/opcodes không đổi theo blob parity API/protocol và command-shape regressions NX277/server. Không cập nhật lịch sử/line-number metadata.

## A5 — Tự kiểm và commit

- Đọc lại nguyên TASK/A1–A5 từ `/in/task.md`; ma trận từng yêu cầu và toàn bộ 97 ca kiểm soát nằm trong `self_review.md` tại OUT, kèm lệnh/exit/bằng chứng.
- Bản repo và OUT được so byte bằng `timeout -k 5s 60s cmp docs/NX316d_REPORT.md /work/evidence/NX316d/NX316d_REPORT.md` (exit0).
- Commit báo cáo cục bộ trên cùng nhánh, trailer đúng `Co-Authored-By: gpt-6.1-sol <noreply@openai.com>`; mọi thay đổi đã commit. `final_git_state.log` ghi đủ BASE/commit mã/HEAD cuối, diff/stat và trạng thái sạch.
- Chạy `timeout -k 5s 180s node /work/attach/primer/accept_check.mjs --tag NX316d --spec /in/task.md --no-tests --out /work/evidence/NX316d/accept_check.json` sau commit; kết quả ở `accept_check.log`/JSON. Cờ --no-tests ngăn lặp lại fanout/live-PG đã loại theo A3; coverage thay thế và literal TEST_SELECT ở trên, không bỏ consumer runtime.
- Kết quả accept-check: exit0, `ACCEPT_SUMMARY ok=1 status=GO fails=-`, uncommitted=0. Hai cảnh báo là `tests_skipped` do fallback A3 đã nêu và `provides_unverifiable` cho câu Provides dạng văn xuôi; regex export kiểm được đạt 1/1, còn shape/hành vi được chứng minh bằng 97 ca và kiểm tra tĩnh riêng.

## Giới hạn và bàn giao

Các kiểm tra này chứng minh hợp đồng callback/transport, identity và phục hồi NX277 bằng Node offline. Không đo hiệu năng hay chạy renderer/world/browser/GPU. Selection lớn 89 chưa hoàn tất trong giới hạn; coverage runtime và safe syntax/scanner được ghi riêng theo fallback A3. Không khẳng định full suite đạt. Không merge/push/deploy/release; orchestrator giữ runtime merge tới REL2_CUT.

## NX316d (2026-11-17)

Pending có requestId phải được giữ khi phản hồi transport chưa chứng minh ACK: chỉ chấp nhận own primitive boolean `ok`; khi false, error string own mới được tra trong tập lỗi dứt khoát hiện có. Inherited/wrong-type field và getter/trap ném lỗi trở thành network uncertainty; thiếu/unknown error hợp lệ giữ nguyên result identity/payload. Success bỏ qua error metadata không dùng. Đọc field một lần, giữ nguyên body/requestId cho retry tường minh, và để clear callback ngoài catch của send/inspection để lỗi lập trình vẫn reject nguyên gốc.

STATUS: GO
