# CIFIX116 — sửa oracle phát hành sau CVHKHU2 và Release-1

Base ghim: `8918d13a78b72236dfc75e01c774a026a4e5dd3e`; nhánh riêng `mac/CIFIX116`.
Evidence (E): `/Users/macstudio/hp-world-work/jobs-out/CIFIX116`.
Đã đọc `CLAUDE.md`, các mục liên quan trong `KNOWLEDGE.md` và toàn bộ `MAC_ATTACH/orig_spec.md`.
Không dùng ref noibo cục bộ làm base.

## Nguyên nhân gốc

Merge `e389a58e4107` đưa vào mục phát hành `content/lm/cvhkhu2_signs.json` từ owner commit
`3edab3624d52dfc4215fee5240aa327c59a0f557`. Đây là sửa packaging có chủ đích: module
`js/lm/viettiep.js` import bảng này và đăng ký bằng `contentTable`. Bỏ include sẽ làm mất dependency
của bản phát hành, trái đặc tả CVHKHU2 mục 2.

Hai guard bảo vệ 3b/3d vẫn chỉ trừ include trường học trước khi so manifest với dispatch
`c189e81ceb28a6e4f6498526b72524ed6d7530d2`. Vì thế chúng báo hash
`1b0d9adf11075aceca64ca7e0124aad4ffe39d6ac762f79c1b24aa2a4da1d4ea`
khác hash lịch sử `3a7f4dbfc1d03d4af6ccfcaf70e0b7944fa4be2b9ec03e454fc0be1068a7f260`.
RGCLEAN3dFU replay callback 3d này; CIFIX104 và CIFIX112 chạy dFU trong child heap 256 MiB,
nên cả năm tệp lỗi có cùng chuỗi nguyên nhân. Đây không phải lỗi heap hay glyph/runtime.

Sửa manifest oracle xong mới lộ pin cờ mặc định cũ. Merge sau thủ phạm, `bd485478a` HOTFIXEDGES,
đã mang quyết định Release-1 `1995c3693357c4a0be49280f285cede645695caf`:
`NQ_DEFAULT=false → true` và `SCHOOLS_DEFAULT=false → true`. Hai guard còn ghim OFF.
Đối chiếu riêng chứng minh toàn bộ hai tệp hiện tại bằng blob owner, và chỉ khác dispatch ở đúng hai dòng ấy.
Log `after-initial-rgclean3dfu.log` ghi lỗi cờ bị che bởi lỗi manifest trong lần chạy đầu.

## Test oracles updated

Áp dụng đúng ngoại lệ mục 3 của CIFIX116: test ghim hành vi cũ đã được owner đổi có chủ đích.
Chỉ sửa hai callback dưới đây; không sửa checker/runtime hoặc hoàn tác hành vi đã duyệt.

| Tệp:dòng | Kỳ vọng cũ → mới | Bằng chứng/giới hạn |
| --- | --- | --- |
| `tests/pages/rgclean3b_slice.test.mjs:335`, `:338` | Manifest chỉ được thêm include trường → bắt buộc đủ một include trường và một block văn hóa chính xác, đúng vị trí owner; trừ hai block rồi so cùng hash dispatch cũ. | MAC_ATTACH `orig_spec.md:69`: “Literal contentTable/contentText/drawUiText + signs JSON”; write-set ở `:52` có `content/lm/cvhkhu2_signs.json`. Owner `3edab3624` thêm đúng bốn dòng manifest, merge `e389a58` nhận chúng. |
| `tests/pages/rgclean3d_slice.test.mjs:221`, `:224` | Cùng thay đổi manifest như 3b; hash lịch sử vẫn là `3a7f4dbf…`. | Cùng yêu cầu/commit trên. Regex cố định cả glob, why, định dạng và vị trí trước `assets/facades/manifest.json`; thêm/trùng/sửa/dịch block đều hỏng. |
| `tests/pages/rgclean3b_slice.test.mjs:344` | NQ/Schools/default khác đều OFF và nguyên dispatch → NQ/Schools ON; NQ sync/V2 OFF; chỉ trừ đúng hai flip ON trước khi so toàn bộ byte dispatch. | Commit owner `1995c3693` có thông điệp “Phát hành 1 (15/11): bật NQ_DEFAULT + SCHOOLS_DEFAULT”, được HOTFIXEDGES `bd485478a` gộp vào base; không phải thay đổi flag do CIFIX116 tự quyết định. |
| `tests/pages/rgclean3d_slice.test.mjs:230` | Hash hai tệp flag cũ OFF → bắt buộc hai declaration ON, trừ chính xác hai flip rồi so cùng hash dispatch cũ. | `release-default-evidence.json` chứng minh byte hiện tại bằng toàn blob `1995c3693`, và phần còn lại bằng dispatch; sync/V2 vẫn được bảo vệ nguyên vẹn. |

Bằng chứng Git độc lập lưu ở E/`owner-cultural-include.patch`, `owner-release-defaults.patch`,
`merge-release-defaults.patch`, `release-default-evidence.json` và `source-audit.json`.
Không lấy hash candidate làm expected. Sau khi trừ hai block, manifest bằng từng byte dispatch.
Giữ nguyên test count, mọi census/multiset/duplicate control, policy, authority, baseline, SENS1,
heap 256 MiB, timeout 120 giây, maxBuffer 2 MiB và yêu cầu zero fail/cancel/skip của child.

## Tái hiện và kết quả sau sửa

Chạy đúng từng lệnh CI dưới đây ở repo root, trước/sau cùng checkout base; mỗi lệnh bọc `timeout 1200`.
Tất cả exit trước 1, sau 0. Không có tệp nào đã xanh sẵn trên base.

~~~sh
node --test --test-concurrency=1 tests/pages/cifix104_rgclean3dfu_memory.test.mjs
node --test --test-concurrency=1 tests/pages/cifix112_registered_school_oracles.test.mjs
node --test --test-concurrency=1 tests/pages/rgclean3b_slice.test.mjs
node --test --test-concurrency=1 tests/pages/rgclean3d_slice.test.mjs
node --test --test-concurrency=1 tests/pages/rgclean3dfu_oracles.test.mjs
~~~

| Tệp trong `tests/pages/` | Trước đạt/hỏng/skip | Sau đạt/hỏng/skip |
| --- | --- | --- |
| `cifix104_rgclean3dfu_memory.test.mjs` | 0/2/0 | 2/0/0 |
| `cifix112_registered_school_oracles.test.mjs` | 2/2/0 | 4/0/0 |
| `rgclean3b_slice.test.mjs` | 10/1/0 | 11/0/0 |
| `rgclean3d_slice.test.mjs` | 10/1/0 | 11/0/0 |
| `rgclean3dfu_oracles.test.mjs` | 4/2/0 | 6/0/0 |
| **Tổng** | **26/8/0** | **34/0/0** |

E/`before-<tên tệp>.log` và `after-<tên tệp>.log` giữ log nguyên bản;
`test-summary.json` ghi số liệu máy đọc được. Ba tệp bao ngoài CIFIX104/CIFIX112/dFU giữ nguyên byte.

## Regression mới và kiểm tra liên quan

`tests/pages/cifix116_cultural_sign_manifest.test.mjs:1` tự nạp register ở statement đầu,
chỉ import repo động sau đó. Regression trích nguyên callback bảo vệ của 3b/3d,
đọc filesystem và Git/blob thật, cache riêng các Git read bất biến để tránh chạy checker toàn cây.

Bảy ca kiểm include thực sự được `selectFiles/compileRules` đưa vào bản phát hành;
không chấp nhận JSON khác. Với mỗi callback, kiểm positive trước rồi bắt các mutation thiếu/trùng,
đổi tên/glob rộng/why/format, dịch trong include hoặc ra ngoài JSON, newline/policy ngoài scope;
đồng thời bắt drift checker/UiText/baseline/ba tệp flag và sai cả bốn default.
Việc dịch block ra ngoài JSON đã làm lộ lỗ hổng của cách trừ block không cố định vị trí;
regex cuối cùng ghim đúng vị trí owner để từ chối cả hai cách dịch.

| Lượt | Đạt/hỏng/skip | Exit / log |
| --- | --- | --- |
| Cùng byte regression trên hai oracle base, plain | 1/6/0 | 1 / `regression-base-plain.log` |
| Cùng byte regression trên hai oracle base, preload | 1/6/0 | 1 / `regression-base-preload.log` |
| Candidate plain | 7/0/0 | 0 / `regression-after-plain.log` |
| Candidate preload | 7/0/0 | 0 / `regression-after-preload.log` |

~~~sh
node --test --test-concurrency=1 tests/pages/cifix116_cultural_sign_manifest.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/pages/cifix116_cultural_sign_manifest.test.mjs
~~~

Các lệnh regression có timeout 300 giây. Lượt base cuối khôi phục riêng hai oracle từ blob
`8918d13…`, giữ nguyên runtime base, chạy đúng cùng byte test cuối, rồi finally phục hồi candidate
và đối chiếu byte/hash. `regression-base-state.json` ghi guard diff rỗng và SHA-256 test khớp lượt xanh;
đỏ là assertion manifest, không phải lỗi setup/loader.

Kiểm thêm khu vực liên quan, timeout 600 giây, exit 0, **12/0/0**, E/`related.log`:

~~~sh
node --test --test-concurrency=1 tests/pages/cifix114_rgclean3dfu_gate.test.mjs tests/pages/rgclean2bfu_oracles.test.mjs tests/pages/rgfixthcs_release.test.mjs
~~~

## Regression selector

Preview `--json` có timeout 5400 giây: `selection.json`, `selection.stderr`.
Chọn 84/1901 tệp, `full=no`. Lệnh chạy có timeout 6000 giây, đủ chờ slot Mac:

~~~sh
timeout 6000 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 8918d13a78b72236dfc75e01c774a026a4e5dd3e --run --concurrency 1 --test-timeout 360000
~~~

~~~text
TEST_SELECT_INFO base=8918d13a78b72236dfc75e01c774a026a4e5dd3e changed=5 selected=84/1901 full=no graph_ms=512 parsed=5406 reparsed=0
TEST_SELECT pass=1110 fail=17 files=83 ms=1182110 skip=18
~~~

Exit selector 1; log nguyên bản ở E/`test-select.log` và `test-select.stderr`.
Nhận slot sau 1 ms. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là quarantine
/proc của primer (WDMAC), base/env; laptop CI chạy lại trên Linux. Do đó 84 tệp chọn thành 83 tệp chạy.
18 skip/todo thuộc test hiện hữu, không thêm skip. E9 real-font atlas đã chạy headless và đạt.
Own regression/gates chỉ Node, GPU=0. Không chạy full suite; không có SELECTOR_FULL_SKIPPED vì `full=no`.

## Đối chiếu toàn bộ lỗi selector với base

Sau selector, lưu đúng năm tệp candidate vào E/`base-recheck-backup/`, khôi phục blob base
cho các tệp tracked và tạm bỏ đúng hai tệp mới của job. Xác nhận HEAD vẫn là base ghim và
`git status --short` rỗng rồi chạy riêng bảy tệp đỏ. Finally khôi phục cả năm tệp,
đối chiếu byte/hash: `base-recheck-state.json` có `base_status=""`, `restored=true`.

Mỗi tệp chạy lệnh bên dưới, preload cho root/net/v2, plain cho Pages, cùng
`HPW_TEST_SEM_HELD=1` như môi trường child selector. Outer timeout 3600 giây,
mỗi file có `--test-timeout=360000`; toàn bộ lệnh đầy đủ ghi trong `base-recheck.log` và state.

~~~sh
node [--import ./tests/net/register.mjs] --test --test-concurrency=1 --test-timeout=360000 --test-reporter=spec <tệp>
~~~

| Tệp | Base đạt/hỏng/skip | Lỗi candidate trùng base | Phân loại |
| --- | --- | --- | --- |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 2/4/0 | 4 | base/env: Darwin thiếu symbol `prctl`. |
| `tests/v2/i1e_activation.test.mjs` | 10/1/0 | 1 | base/env: `ENOENT scandir /proc` tại ca `:153`. |
| `tests/v2/nx07_migration_scope.test.mjs` | 1/2/0 | 2 | base/env: NX75 supervisor từ chối Darwin. |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 2/4/0 | 4 | base/env: startup barrier không tới và supervisor yêu cầu Linux /proc/prctl. |
| `tests/pages/build_pages.test.mjs` | 33/1/0 | 1 | base/data: ledger `assets/art/cde/D_portrait_man_ga.webp`, `10650 !== 42648` tại `:263`; không đổi asset. |
| `tests/pages/rgclean3h_slice.test.mjs` | 6/1/0 | 1 | base/oracle: ca `:181` còn ghim NQ_DEFAULT=false trước Release-1. |
| `tests/pages/rgclean3m_slice.test.mjs` | 6/4/0 | 4 | base/oracle: bốn plan còn so NQ_DEFAULT với OFF lịch sử tại `:247`. |

Cả bảy tệp exit 1 trên base. `base-comparison.json` xác nhận **17/17 trùng**, không có lỗi mới
của deliverable. Phép so giữ tên ca/vị trí khai báo, toàn thông báo trước stack (gồm diff giá trị)
và frame repo đầu tiên; chỉ chuẩn hóa số đo ms, không dùng timing hay stack nội bộ Node làm oracle.
Các lỗi base/data và base/oracle được giữ riêng, không gọi là lỗi Linux hay che bằng skip.
Không sửa ba tệp Pages ngoài năm tệp đích chỉ để làm selector xanh.
Các lượt target đạt và regression mới cũng đều xanh trong chính selector; CIFIX104 đã đạt ở lệnh CI riêng.

## Phạm vi và kiểm soát host

Chỉ đổi hai test oracle, thêm regression mới, thêm mục KNOWLEDGE.md:1 và báo cáo này.
`source-audit.json` xác nhận 19 đường dẫn bảo vệ không đổi và toàn phần KNOWLEDGE cũ giữ byte.
Giữ nguyên runtime, flags, manifest, content, assets/ASSETS_SHA, tools/ai và ba test bao ngoài.
Không làm yếu/xóa/skip test hay nới ngưỡng. File CRLF cũ giữ EOL; kiểm diff bằng
`git -c core.whitespace=cr-at-eol diff --check`.

Own gates/regression chỉ Node, GPU=0. Không cài dependency, tải mạng, push, deploy/release,
restart server, sửa shared Git config hoặc dùng child agent. Lượt selector gặp hai fixture I1e
setInterval bị rò sau lỗi /proc; chỉ gửi SIGTERM tới PID 83299 rồi 83298 sau khi xác minh lại
từng PID có ancestry tới shell do phiên này tạo (76412) và cwd đúng worktree CIFIX116.
Không signal test runner/selector hoặc tiến trình job khác; giữ nguyên lỗi gốc trong log.
E/`owned-selector-processes.json` và `selector-owned-fixture-cleanup.json` lưu chứng cứ.
Lượt base cũng dọn đúng hai fixture I1e (85662 rồi 85661), từng PID được xác minh ancestry
về shell riêng 84615 và cwd worktree trước SIGTERM; chứng cứ ở `base-recheck-state.json`.

## Incidental

Không có incidental edit ngoài phạm vi.

STATUS: GO
