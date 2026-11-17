# CIFIX127 — sửa oracle manifest ENTRY1OR sau merge

Ngày 17/11/2026; macOS arm64. Nhánh `mac/CIFIX127`, base duy nhất `d5d3464759205afd2d73020cf5d58c1bb8a2a3fa`. E = `/Users/macstudio/hp-world-work/jobs-out/CIFIX127`.

## Nguyên nhân gốc

Đúng lệnh CI trên base ghim còn đỏ: `tests/entry1_release.test.mjs` có **5 pass / 1 fail / 0 skip**. Ca thứ ba so manifest hiện tại với dispatch ENTRY1OR bất biến `bd85b535998e413a082c9355950ed7ecb3432d6c`, chỉ trừ riêng include `copy_c.json` đã được DACAU2COR xử lý. Snapshot cũ chưa có include đá cầu A và 4v4; hai include đã duyệt này làm `deepStrictEqual(..., 'include')` thất bại. Cả năm ca còn lại, gồm guard release thật và adapter OAuth, đã xanh trước sửa.

Attachment `culprit.diff` cho thấy ENTRY1OR thêm phép so mọi key ngoài xác thực với dispatch cũ. Đối chiếu lịch sử trong `E/merge-provenance.json` chứng minh:

- Merge thủ phạm `befc3031e` thực tế chỉ đổi `authenticationAllowed` và `_authenticationAllowedDoc`, không thêm/bớt include. `content/shuttle/copy.json` đã có ngay ở parent thứ nhất của merge đó.
- Merge LT4V4AOR `f88fc05fb8ab` thêm đúng row `content/match4v4/*.json`.
- Merge DACAU2COR `d89a30d9b` thêm đúng row `content/shuttle/copy_c.json`.

`E/manifest-provenance.json` chứng minh manifest base hiện tại chỉ khác dispatch ở ba key: `include`, `authenticationAllowed` và `_authenticationAllowedDoc`; phần include có đúng ba row thêm, không có row bị xóa. Đây là lỗi phạm vi của oracle, không phải runtime đổi sai ý định ENTRY1OR. Gỡ các JSON đã được dùng khỏi manifest sẽ làm sai việc đóng gói nội dung đã duyệt.

## Sửa gì

- `tests/entry1_release.test.mjs:64`: dựng expected include từ dispatch bằng đúng ba row sibling đã duyệt, nguyên `glob`, `why`, số lượng và vị trí trước anchor cũ; sau đó so nguyên mảng include và mọi key cũ ngoài hai key xác thực. Không thay dispatch pin. Mọi assertion tên IdP, copy VI/EN, default OFF, path duy nhất, cụm xác thực đầy đủ, `maxHits` đo từ release và adapter SDK giữ nguyên.
- `tests/pages/cifix127_entry_manifest.test.mjs:1`: hồi quy Node tự nạp register ở câu đầu, rồi import repo động. Replay callback manifest thật bằng AST, đọc source entry thật và dispatch thật; kiểm Pages vẫn chọn ba JSON đã duyệt. Có 28 mutation âm: thiếu/trùng/mở rộng/đổi lý do/thêm field/dịch vị trí từng row; include khác, policy khác, path xác thực trùng, doc chưa duyệt, phrase sai, bound tăng hoặc giảm.
- `KNOWLEDGE.md:1`: ghi nguyên nhân và cách giữ oracle lịch sử khi có include sibling đã duyệt.

## Test oracles updated

Chỉ sửa một test có sẵn: `tests/entry1_release.test.mjs:64` (hunk cũ dòng 64–67). Ngoại lệ ở mục 3 của CIFIX127 cho phép sửa chính test sai khi có chứng minh. Không sửa assertion của tính năng khác.

ENTRY1OR Work §3 yêu cầu: **“Nothing else in the manifest changes (prove with a JSON diff limited to these keys).”** Đây là giới hạn thay đổi do ENTRY1OR tạo ra; phép diff parent→merge ở trên xác nhận giới hạn vẫn đúng. Nó không yêu cầu xóa các include do những việc được duyệt khác tạo ra trước hoặc sau merge.

| Kỳ vọng cũ → mới | Căn cứ đã có trong repo/base |
|---|---|
| `content/shuttle/copy.json`: không có trong dispatch → đúng một row có `why = DACAU2A: bilingual ladder, HUD and result copy registered by shuttle-ladder.`, ngay trước `content/nq/**/*.json` | `docs/DACAU2A_REPORT.md:221`: **“Task6 cần copy JSON, WRITE_SET cho tối đa một manifest row”**; guard 3b/3d đã ghim exact reason và vị trí. Row còn có ngay trước merge ENTRY1OR. |
| `content/match4v4/*.json`: không có trong dispatch → đúng một row có `why = LT4V4 shared fixed team phrases and praise; original bilingual content.`, ngay trước `content/dot3q/*.json` | `docs/LT4V4AOR_REPORT.md:14`: **“giữ cả const shuttleInclude và match4v4Include; for-list là union đúng R3”**; dòng 17 ghi manifest merge sạch, giữ cả hai phía. `docs/LT4V4A_REPORT.md:170`: **“Hai regex subtraction pages và một include glob là thay đổi đã được task chỉ định.”** |
| `content/shuttle/copy_c.json`: đúng một row, được lọc trước khi so mảng → vẫn đúng row ấy, nay còn ghim ngay trước `copy.json` | `docs/DACAU2COR_REPORT.md:134`: **“DACAU2C Task3 bắt buộc đưa JSON vào release, DACAU2COR mục 5 và quyền Test Oracles cho phép sửa assertion pin hành vi cũ.”** Nội dung row và quyền đã có từ base, không mở thêm allowance. |

Không bỏ so `include`, không thay expected bằng manifest hiện tại, không nới wildcard hay bound, không xóa/skip test. So nguyên mảng còn phát hiện việc di chuyển cả row C mà phép lọc cũ không kiểm.

## Kiểm thử trước/sau

Lệnh chạy từ gốc worktree, mỗi lệnh có timeout 600 giây:

```text
timeout 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/entry1_release.test.mjs
timeout 600 node --test tests/pages/cifix127_entry_manifest.test.mjs
timeout 600 node --import ./tests/net/register.mjs --test tests/pages/cifix127_entry_manifest.test.mjs
```

| Kiểm tra | Trước/base (pass/fail/skip) | Sau (pass/fail/skip) | Log trong E |
|---|---:|---:|---|
| Tệp CI, đúng lệnh | 5/1/0 | **6/0/0** | `before-entry1-release.log`, `after-entry1-release.log` |
| Hồi quy mới, plain | 0/6/0 | **6/0/0** | `regression-base-plain.log`, `regression-after-plain.log` |
| Hồi quy mới, preload | 0/6/0 | **6/0/0** | `regression-base-preload.log`, `regression-after-preload.log` |
| Hồi quy mới trên checkout base riêng, plain | 0/6/0 | — | `pinned-base-regression-plain.log` |
| Hồi quy mới trên checkout base riêng, preload | 0/6/0 | — | `pinned-base-regression-preload.log` |

Hồi quy chạy lần đầu khi HEAD còn đúng base và chưa sửa file tracked. Đối chứng bổ sung dùng worktree detached `E/base` tại đúng base, sparse chỉ bỏ assets; các module, manifest và source test cũ giữ nguyên blob Git. Chỉ chép nguyên byte test mới, chạy hai mode rồi xóa đúng overlay ấy; checkout sạch sau đó. Ba JSON mà test mới đọc đều có trong checkout. SHA-256 test ở cả hai phía: `9b0734df63696bb8cb3476ad3f16e57e758f17abc63210c6a1b8423b2b558326`. Chứng cứ: `E/pinned-base-regression-proof.json`. Sáu ca trên base cùng dừng ở điều kiện đầu tiên phải chấp nhận manifest hợp lệ (`ERR_ASSERTION: include`); mutation âm chạy đầy đủ sau sửa.

Sau khi stage test mới để `git ls-files` đưa nó vào census, chạy thêm `timeout 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs`: **3/0/0**, log `staged-e10-census.log`. Hợp đồng đầu vào Git của test mới cũng được kiểm.

## Selector

```text
timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d5d3464759205afd2d73020cf5d58c1bb8a2a3fa --run
```

```text
TEST_SELECT_INFO base=d5d3464759205afd2d73020cf5d58c1bb8a2a3fa changed=3 selected=84/1991 full=no graph_ms=601 parsed=5668 reparsed=0
TEST_SELECT pass=1052 fail=12 files=83 ms=654068 skip=18
```

Lượt chạy kết thúc exit 1: 12 assertion đỏ trong 5 tệp đều có đối chứng lặp trên base; **0 lỗi mới thuộc deliverable**. Không viết lại kết quả thô thành một lượt xanh. Log đầy đủ: `E/test-select.log`; bảng đối chiếu đủ 12 ca và kiểm bytes của cả 5 tệp lỗi không đổi so base: `E/all-base-comparisons.json`.

Plan đầu: 84/1991 tệp, `full=no`; `TEST_SELECT_WAIT 2 slot=4/6`. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là base/env theo quy tắc Mac; CI Linux chạy lại. Giữ cách chạy hiện có của các test do selector chọn. Không chạy full suite.

Sau khi thêm báo cáo, query lại với `--base d5d3464759205afd2d73020cf5d58c1bb8a2a3fa --json` (timeout 5400 giây): changed=4, selected=85/1991, full=no. Có thêm đúng một tệp do cạnh đọc báo cáo: `tests/v2/nx48_asset_manifest.test.mjs`; không bỏ tệp nào. Đã chạy bù đúng mode v2 của selector:

```text
timeout 600 node --test --test-concurrency=1 tests/v2/nx48_asset_manifest.test.mjs
```

Kết quả **54/0/0**, log `final-selection-nx48.log`. Toàn bộ plan cuối đã được bao phủ (ngoại trừ Darwin quarantine nêu trên). Chứng cứ: `selection-final.json`, `selection-coverage.json`. Mã test cuối cùng không đổi so với lượt đã chạy.

## Đối chứng base/env

Các lệnh dưới đây chạy trong `E/base` tại base ghim, timeout 600 giây; không đổi assertions:

```text
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx86_mackit_negative_fixture.test.mjs
node --test --test-concurrency=1 tests/v2/nx07_migration_scope.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs
node --test --test-concurrency=1 tests/v2/i1e_activation.test.mjs
```

| Đối chứng | Base pass/fail/skip | Lỗi lặp trong selector | Chứng cứ |
|---|---:|---|---|
| NX86 | 2/4/0 | 4 lỗi Python `prctl`: symbol not found | `base-nx86.log` |
| NX07 + NX75 | 3/6/0 | 2 + 4 lỗi supervisor chỉ hỗ trợ Linux; startup thiếu witness | `base-v2-linux.log` |
| I1e | 10/1/0 | `ENOENT scandir '/proc'` | `base-i1e.log` |

Tên của cả 11 assertion lỗi lặp trong selector: `base-linux-comparison.json`. I1e trên Mac để lại hai fixture interval; chỉ dọn đúng hai PID do mỗi lượt của job này sinh ra, sau khi kiểm ancestry về launcher của chính lượt đó và cwd trong worktree/E. Audit trước signal: `selector-process-audit.json`, `selector-owned-cleanup.json`, `base-i1e-owned-cleanup.json`. Không signal tiến trình job khác.

Đối chứng artifact CDE chạy thêm, cùng cwd base:

```text
timeout 600 node --test --test-concurrency=1 tests/pages/build_pages.test.mjs
timeout 600 node --test --test-concurrency=1 '--test-name-pattern=^(REL2 approved activity PNGs|URL phông tập trung)' tests/pages/build_pages.test.mjs
```

Lượt toàn tệp trên checkout sparse: **31/3/0**, log `base-build-pages.log`. Một lỗi khớp selector hoàn toàn: `tests/pages/build_pages.test.mjs:263`, `assets/art/cde/D_portrait_man_ga.webp`, **10650 !== 42648**. Hai lỗi thêm chỉ vì checkout đối chứng ban đầu không lấy `assets/uikit/activities/PROVENANCE.md`, PNG hoạt động và phông WOFF2. Sau khi nạp đúng các blob HEAD tại base cho hai nhóm này, chạy lại riêng hai controls: **2/0/0**, log `base-build-pages-hydrated-controls.log`; không đổi code/assertion. Không gọi hai lỗi do sparse là lỗi của selector.

`cde-base-provenance.json` còn kiểm trực tiếp blob và ledger ngay tại SHA base: đúng 10.650 byte so với 42.648 byte. Đây là lỗi dữ liệu đã có trên base, không quy cho Darwin. Tất cả 12 lỗi được ghi **base/env** theo MAC TEST RULE; CI Linux chạy lại sau merge. Không sửa asset/ledger hay các test nền. Checkout base sạch sau đối chứng.

## Phạm vi và Incidental

Không có incidental edit. Không sửa runtime, manifest production, checker, tools/ai, asset, ASSETS_SHA hoặc package. `git diff --check` đạt và diff các đường production trên với base rỗng. Không push, deploy, release, cài gói, tải mạng hoặc dùng child agent. Hai bản báo cáo tại `docs/CIFIX127_REPORT.md` và `E/CIFIX127_REPORT.md` có cùng nội dung.

STATUS: GO
