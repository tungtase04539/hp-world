# CIFIX128 — kiểm chứng hồi quy NQTT2F đã được sửa trước dispatch

Base ghim: `d5d3464759205afd2d73020cf5d58c1bb8a2a3fa`. Nhánh riêng: `mac/CIFIX128`.
Evidence (E): `/Users/macstudio/hp-world-work/jobs-out/CIFIX128`.

Kết quả deliverable: **GO**. Test CI đã xanh 18/18 trước job và vẫn xanh sau thêm control; regression mới đạt 2/2 ở plain/preload. Selector đạt 1.088, hỏng 12; đủ 12 lỗi có đối chứng cùng lỗi trên base ghim, không có lỗi thuộc thay đổi CIFIX128.

## Kết quả trên base hiện tại

**Đã xanh trên `d5d3464759205afd2d73020cf5d58c1bb8a2a3fa`.** Trước mọi chỉnh sửa, đúng lệnh CI `node --test --test-concurrency=1 tests/nq/nqtt2_vase.test.mjs` đạt **18 pass / 0 fail / 0 skip**, exit 0 (`E/base_nqtt2_plain.tap`). Theo bước 1 của task, giữ nguyên runtime và test đích.

Đã đọc `CLAUDE.md`, các mục CIFIX123/NQTT2/F và kiểm thử trong `KNOWLEDGE.md`, `orig_spec.md`, `failures.txt`, `ids.txt`, `culprit.diff`, `culprit_log.txt` qua MAC_ATTACH. Không dùng ref noibo cục bộ làm base.

## Nguyên nhân và bản sửa đã có

- Attachment ghi merge `5752f63d352e6b6c742f708f76ebcfd2ff694b67` làm test mới đạt 17, hỏng 1, skip 0. Ca content/text gate hỏng vì ba diagnostic `js/nq/vase/overlay.js:52:20`, `:54:41`, `:55:41`, cùng lý do `source-context: UI text sink: source text`.
- `culprit.diff` thêm `showChip` với `setUiText(chip,typeof text==='string'?text.replace(/(\d) (bông)/g,'$1 $2'):text)`. Nhánh `.replace()` đưa chuỗi thô vào sink yêu cầu UiText. Checker kiểm cả nhánh và ghi witness ở sink cùng hai caller hall/yard; caller hợp lệ vốn truyền UiText nên nhánh thay khoảng trắng cũng không chạy với chúng.
- Đặc tả NQTT2F mục 1 yêu cầu chip sân dùng “same module, same inert-unless-sync rules, text through js/shared/ui_text.js userText/setUiText” và “Show only inside the NQ yard zone; hide elsewhere.” Bản sửa giữ đường UiText đáp ứng ý định này; không cần sửa checker, copy, layout hay oracle.
- Commit `77cd25f49a69d8c978f20452731b734e9f276f5e` (CIFIX123), đã là ancestor của base ghim, đổi đúng sink sang `setUiText(chip,text)` tại `js/nq/vase/overlay.js:52`. CIFIX128 giữ nguyên byte runtime, test NQTT2 và regression CIFIX123.

## Thay đổi CIFIX128

- `tests/nq/cifix128_vase_gate.test.mjs:1`: tự register ở statement đầu, import repo động; `:13` kiểm cùng release text gate với test CI, `:17` khôi phục riêng sink lịch sử trong bộ nhớ để yêu cầu đủ ba diagnostic nguyên bản. Không ghi đè source đang xanh, không phụ thuộc Git history hoặc attachment khi chạy test.
- `KNOWLEDGE.md:1`: ghi việc bản sửa sibling đã có trước dispatch và cách phân biệt đối chứng lịch sử với base ghim.
- Báo cáo này và bản đồng nhất tại `E/CIFIX128_REPORT.md`.

## Test oracles updated

Không có. Không sửa kỳ vọng, ngưỡng hoặc skip của test cũ.

## Kiểm thử

Máy: macOS arm64, Node v24.22.2, preload tương thích của Mac lane. Các lệnh sau chạy từ worktree CIFIX128; kết quả là pass/fail/skip, đều không cancelled hoặc TODO.

| Lệnh | Timeout | Kết quả | Exit | Log E |
| --- | ---: | --- | ---: | --- |
| `node --test --test-concurrency=1 tests/nq/nqtt2_vase.test.mjs`, trước thay đổi | 600 s | 18/0/0 | 0 | `base_nqtt2_plain.tap` |
| Cùng lệnh CI gốc, sau thêm control | 600 s | 18/0/0 | 0 | `after_nqtt2_plain.tap` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nq/nqtt2_vase.test.mjs tests/nq/cifix123_vase_text.test.mjs` | 600 s | 21/0/0 | 0 | `base_nqtt2_preload.tap` |
| `node --test --test-concurrency=1 tests/nq/cifix128_vase_gate.test.mjs tests/nq/cifix123_vase_text.test.mjs` | 600 s | 5/0/0 | 0 | `regressions_plain.tap` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nq/cifix128_vase_gate.test.mjs` | 600 s | 2/0/0 | 0 | `regression_preload.tap` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs`, sau stage | 180 s | 3/0/0 | 0 | `staged_e10.tap` |

Mọi lệnh đều có `timeout` bên ngoài với thời hạn ghi trong bảng. Không thêm browser gate; các assertion NQTT2F về count, yard/hall, sync off, reduced motion và cleanup giữ nguyên và chạy đủ.

### Đối chứng lịch sử và yêu cầu fails-on-base

`timeout 600s python3 /Users/macstudio/hp-world-work/jobs-out/CIFIX128/history_controls.py` lấy đúng blob `js/nq/vase/overlay.js` từ Git ở source thủ phạm và base ghim, rồi chạy cùng byte regression mới với `--import E/source-overlay.mjs` (mỗi child timeout 120 s). Overlay chỉ thay kết quả đọc đúng source này trong tiến trình con; runtime đang xanh không bị ghi đè. Mỗi nguồn được kiểm cả plain lẫn thêm `--import ./tests/net/register.mjs`:

| Nguồn đưa vào gate | Plain | Preload | Exit | Evidence |
| --- | --- | --- | ---: | --- |
| Merge thủ phạm `5752f63d352e6b6c742f708f76ebcfd2ff694b67` | 1/1/0 | 1/1/0 | 1 | `culprit_plain.tap`, `culprit_preload.tap` |
| Base ghim `d5d3464759205afd2d73020cf5d58c1bb8a2a3fa` | 2/0/0 | 2/0/0 | 0 | `pinned_plain.tap`, `pinned_preload.tap` |

Ca chấp nhận source phát hành hỏng đúng ba witness trên source thủ phạm; ca khôi phục sink làm đối chứng âm vẫn đạt. `E/history_controls.json` lưu argv, cwd, timeout, exit và SHA-256 từng input. `E/scope.json` xác nhận tám tệp runtime/content/test cũ/checker nguyên byte so với base ghim và ancestry của bản sửa CIFIX123.

Đây là regression đỏ trên **source thủ phạm**, không phải fails-on-base dispatch. Base ghim đã chứa bản sửa và xanh trước job; yêu cầu “đã xanh ⇒ không đụng” ở bước 1 được giữ. Không có bằng chứng regression đỏ trên `d5d34647`, và báo cáo không tuyên bố điều đó.

## Selector và đối chiếu base

Preview: `timeout 6600s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d5d3464759205afd2d73020cf5d58c1bb8a2a3fa --json` (`E/selection.json`, `.stderr`). Chọn 82/1991 tệp, `full=false`, đúng ba tệp thay đổi.

Lệnh bắt buộc: `timeout 6600s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d5d3464759205afd2d73020cf5d58c1bb8a2a3fa --run` (`E/test_select.log`). Hoàn tất tự nhiên, exit 1; không chạm timeout và không chạy full suite. Dòng kết quả nguyên văn:

```text
TEST_SELECT_INFO base=d5d3464759205afd2d73020cf5d58c1bb8a2a3fa changed=3 selected=82/1991 full=no graph_ms=553 parsed=5668 reparsed=0
TEST_SELECT pass=1088 fail=12 files=81 ms=745663 skip=18
```

| Nhóm | Tệp | Pass | Fail | Skip | TODO |
| --- | ---: | ---: | ---: | ---: | ---: |
| root + net | 19 | 179 | 4 | 2 | 1 |
| v2 | 13 | 154 | 7 | 0 | 0 |
| Pages + wave7 + mapdata | 22 | 237 | 1 | 0 | 0 |
| other | 26 | 490 | 0 | 15 | 0 |
| server | 1 | 28 | 0 | 0 | 0 |
| Tổng | 81 | 1088 | 12 | 17 | 1 |

Không cancelled. Selector gộp 17 skip và 1 TODO thành `skip=18`. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là quarantine base/env do đọc `/proc`; CI laptop chạy lại trên Linux. Slot chung có `TEST_SELECT_WAIT 1 slot=2/6`; không bỏ lượt chạy vì đợi slot.

Regression mới đạt 2/2 trong selector. Test browser có sẵn `tests/e9_xq_labels.test.mjs` đã chạy Chromium headless theo selection và đạt ca real-font atlas; không dùng kết quả này để chứng nhận GPU/perf. Các test deploy/SRVMAC dùng stub hoặc injected runner, không triển khai hay restart dịch vụ thật.

Đối chứng lỗi được chạy trên checkout detached riêng `E/pinned-base`, HEAD đúng SHA ghim và status sạch trước test; cùng sparse pattern loại audit, chỉ liên kết dependency đã cài sẵn. Không commit ở checkout đối chứng.

| Lệnh đối chứng trên base | Timeout | Kết quả | Log E |
| --- | ---: | --- | --- |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/nx86_mackit_negative_fixture.test.mjs tests/v2/nx07_migration_scope.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 600 s | 5/10/0, exit 1 | `base_platform.tap` |
| `python3 E/base_i1e.py`: cùng Node/register runner, chỉ ca `^I1e smoke timeout cleans a real detached grandchild before returning$` của `tests/v2/i1e_activation.test.mjs` | 360 s ngoài / 300 s child | 0/1/0, child exit 1 | `base_i1e.tap`, `base_i1e_command.json` |
| `node --test --test-concurrency=1 --test-reporter=tap --test-name-pattern='^kế hoạch dựng từ HEAD: không lỗi,' tests/pages/build_pages.test.mjs` | 600 s | 0/1/0, exit 1 | `base_build_plan.tap` |

| Tệp đỏ trong selector | Fail | Phân loại và cùng lỗi trên base |
| --- | ---: | --- |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | base/env: `AttributeError: dlsym(RTLD_DEFAULT, prctl): symbol not found` |
| `tests/v2/i1e_activation.test.mjs` | 1 | base/env: `ENOENT`, `scandir '/proc'` |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | base/env: supervisor yêu cầu Linux, `/proc`, `prctl`; host darwin |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | base/env: ba ca từ chối darwin, một ca `real migration 220 startup must be held` |
| `tests/pages/build_pages.test.mjs` | 1 | base/pre-existing: `:263:14`, `D_portrait_man_ga.webp`, actual 10650 / expected 42648, `strictEqual` |

`timeout 30s python3 /Users/macstudio/hp-world-work/jobs-out/CIFIX128/verify_results.py` đạt: so đủ 12 title, vị trí test và error signature trên hai cây; riêng asset so cả actual/expected/operator và vị trí assertion. `E/verified_results.json` giữ từng ca và tổng số. Không gọi stack thô là byte-identical: prefix worktree và async runner tail khác nhau. Asset/ledger mismatch tồn tại ngay trên base, giữ nguyên asset, pin, ledger và oracle; không thuộc sửa chip hoa.

NX86 thiếu symbol Linux `prctl`; NX07/NX75 từ chối darwin hoặc không đạt startup barrier; I1e đọc `/proc` trả ENOENT. Các lỗi này có trên base, không sửa oracle hoặc thêm skip. I1e để lại hai fixture ở mỗi lượt do cleanup Linux không chạy; đã gửi SIGTERM riêng từng PID của selector và đối chứng sau khi kiểm start time, chain về root tiến trình do phiên này tạo và cwd trong worktree/E. Audit trước signal: `E/selector_cleanup.json`, `E/base_i1e_cleanup.json`; không signal theo tên, command line, port, SHA hoặc process group. Sau selector, không còn PID sống trong 218 tiến trình đã ghi nhận thuộc lượt này (`E/selector_remaining_processes.json`).

## Phạm vi

Không refactor, không đổi asset/ASSETS_SHA, flags, content, checker, tools/ai hoặc runtime. Không full suite, push/deploy/release, restart dịch vụ, sudo, fetch/install, đọc secrets/auth home hoặc child agent. Các gate mới chỉ chạy Node.

Incidental: không có. Commit chỉ gồm regression mới, KNOWLEDGE và báo cáo; `git diff --check` đạt. GO áp dụng cho deliverable CIFIX128, không tuyên bố toàn nhánh xanh.

STATUS: GO
