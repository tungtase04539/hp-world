# NX07 — migration tests theo phạm vi sở hữu

Base hộp / DISPATCH_BASE: `3d0d202e889f617b9cc04c45165168f74346a9c3` (root commit `base`). Mốc kiểm trên host trong đề: `cb226077e55c5bffcbf6931bd55fbacf8d1c63ab`; hộp chỉ có snapshot riêng, không suy lịch sử host từ snapshot. Ngày thực hiện: 2026-11-08.

Bằng chứng được ghi dần tại `/work/evidence/nx07/`. `base.json` lưu SHA256 trước chỉnh sửa của hai target, harness, runner, DB và SQL 220/240. Đã đọc primer, CLAUDE.md và các phần KNOWLEDGE về DB/game schema, migration 220, G9r, PGlite/fixture. KNOWLEDGE.md giữ chỉ đọc; ghi chú để integrator nối cuối file ở bên dưới.

## Phạm vi và hành vi

220 chỉ sở hữu `v2_account` và `v2_day`. 240 mở rộng `v2_fleet_vehicles` bằng odometer/wear/used_at và `v2_fleet` bằng free_repair_day; RLS của bốn bảng fleet có từ 224. Hai test đã chia proof chỉ tới migration sở hữu và catch-up theo `listMigrations()` production; không ghim version mới nhất hay inventory/policy của feature khác. Catch-up SELECT chỉ lọc tên bảng/policy sở hữu; đọc toàn inventory chỉ dùng cho phép trừ bảng trước/sau trong fixture isolated 220.

Fixture dùng SQL production và runner/PGlite thật, lưu snapshot đã đóng trước migration sở hữu rồi sao chép thành DB/history độc lập cho từng chặng/mutation. Mỗi lần reopen đều RESET ROLE, đặt lại search_path và db.schema. Chỉ xóa thư mục tạm do helper tạo, kiểm real parent/prefix/type, đóng DB bằng finally/t.after. Fleet gameplay DB khởi tạo khi fixture gameplay đầu tiên dùng, để selector migration không dựng DB gameplay dư.

220 giữ defaults, mọi origin được duyệt và unknown rejection, JSON object CHECK, hai integer CHECK, duplicate ngày VN, isolation economy/talent, FK CASCADE, RLS/FORCE và server_only với role hp_game, owner bypass ở public. Truy vấn schema còn lại chỉ nhìn hai bảng sở hữu. 240 giữ partial-DDL odometer, 12 witness (4 kind × fuel0/odo0, fuel17/odo0, fuel0/odo1), defaults, repeated runner/direct SQL, wear/NaN/Infinity/negative odometer, fuel vượt bình và RLS. Bảy test gameplay/economic fleet cũ giữ nguyên assertions.

## Regression đỏ và kết quả đã có

Chỉ thêm entry NX07 và helper child trước khi sửa target. Target bytes lúc đỏ khớp `base.json`: 220 `0cd664017b4633f0ca51f35462a3e814042d90cc60ae64ac99aac8a3ec28fd71`; fleet `cd5f320967d884083ab86259e5719dd2055990d39d04dca0cb120fad006c9abf`.

- `base-red.tap`, `red/target-220.tap`: child 220 chạy 2 test, cả public/game trượt `242 !== 232`.
- `red/target-240.tap`: child chỉ chọn `^G9r migration 240`, chạy 1 test, actual applied có 240/241/242 thay vì chỉ 240.
- Tất cả child verdict có test thực thi, không skipped/cancelled/todo; xóa NODE_TEST_CONTEXT khi spawn và timeout hữu hạn. Không tính lỗi import/bootstrap là đỏ.
- Đã tạo pristine dispatch tree bằng git archive, chép riêng test/helper mới và deps có sẵn; `pristine.json` lưu provenance. Replay không restore bất kỳ byte base nào lên working tree. `pristine-red.tap` xác nhận exit 1 với cùng lỗi hành vi.
- Lượt development 220: 6/6; fleet: 10/10 (bao gồm 7 gameplay test gốc). `220-dev.tap`, `240-dev.tap`.
- Mutation development: 2 positive + 7 negative đạt, SQL/history thực. `mutation-dev/mutations.json`, `mutations-dev.tap` lưu index DDL, constraint definitions và actual wrong rows.

## Mutation và forward tolerance

Migration phụ dùng số `max(listMigrations().version)+1`, CREATE INDEX trên accounts(locale), không tạo bảng lạ. Cả applied/history, second-run-empty và catalog index phải đúng, rồi owned proofs phải xanh. Có thêm game-mode forward proof trong target 220 để runner bảo vệ schema thật. Lượt này số phụ thực tế là243 (chỉ quan sát, không ghim); catalog xác nhận index accounts(locale) tồn tại. Hai public forward case PASS, game catch-up+forward PASS. Mutation JSON đầy đủ ở `final-scoped/mutations.json`, bảng actual wrong rows rút gọn ở `mutation-summary.json`.

| Biến thể | Kết quả thực (đều DETECTED) |
| --- | --- |
| Bỏ 220 | history = null, ownedPresent = [] |
| Bỏ 240 | history = null, runningColumns = [], 12 xe fixture còn nguyên |
| Nới played_s >= -1 | UPDATE chấp nhận actual `{played_s:-1}`; assertion SQLSTATE23514 trượt |
| Nới wear_carry < 2 | UPDATE chấp nhận wear_carry = 1; assertion SQLSTATE23514 trượt |
| Bỏ odometer predicate | Xe3/6/9/12 fuel0+odo1 nhận sai120/120/300/300, expected0 |
| Bỏ fuel predicate | Xe2/5/8/11 fuel17+odo0 nhận sai120/120/300/300, expected17 |
| Sai tank car 299 | Xe7 (car mới) actual299, expected300 |

Canonical SQL không chỉnh sửa. Mỗi variant áp dụng vào DB/history mới trước owner; không dựa đổi checksum trên migration đã applied. Syntax/bootstrap errors không được coi là phát hiện mutation.

## Lệnh và kiểm cuối

Các entry point chạy bằng đúng lệnh acceptance, tuần tự để tránh tranh CPU/PGlite. Log chi tiết và exit ở `final-exits.json`:

```sh
timeout 180s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx07_migration_scope.test.mjs
timeout 180s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/migration_220.test.mjs
timeout 180s node --test --test-concurrency=1 server/test/fleet_running.test.js
timeout 120s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --json
timeout 1800s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run
timeout 120s node tools/ci_brand_grep.mjs --json
node /work/attach/primer/accept_check.mjs --tag NX07
```

Lượt trước bootstrap Wasm, sau khi lọc SELECT catch-up theo owned names: entry NX07 3/3, 105.6 s, không skip/cancel/TODO (`final-scoped-nx07.tap`, `final-scoped/target-220.tap`, `final-scoped/target-240.tap`, `final-scoped/mutations.json`). Lượt exact trước tinh chỉnh query cũng 3/3, 117.8 s (`final-exact-nx07.tap`). Migration220 standalone cuối: 6/6, public/game owned và catch-up,48.0s (`final-scoped-220.tap`). Fleet standalone cuối:10/10, gồm bảy gameplay/economic cases gốc,25.7s (`final-scoped-240.tap`). Full package TAP cuối:3/3,100.0s (`final-scoped-nx07-current.tap`, `final-target-batch.json`). Schema public: owned và catch-up đều xanh, RLS=true/FORCE=false/policies=[] và owner bypass. Schema game220: owned/catch-up/forward đều xanh, RLS=true/FORCE=true, đúng server_only/hp_game trên hai bảng. Fleet240 public giữ RLS ở bốn bảng fleet, không thêm policy hoặc trần fuel.

Replay trước bootstrap trong pristine dispatch (`pristine-scoped.tap`, `pristine-scoped-exit.json`) giữ target hash gốc: 220 chạy 2 test, cả hai lỗi 242 ≠ 232; 240 chạy đúng 1 migration test, lỗi applied-list có 241/242. Zero skip/cancel/TODO. Hai forward và bảy mutation vẫn đạt trong chính replay đó; lỗi import/bootstrap không được tính. `pristine-final.json` ghi hash mọi helper cuối.

Selector plan cuối trên commit306cb85: `full=false`, 25/1195 (`selector-plan-committed.json`, cùng root base); không chạy --full. Lượt selector đầu giữ nguyên bằng chứng:

```text
TEST_SELECT pass=213 fail=2 files=25 ms=618887 skip=14
```

E10 census có 11 external-input references chưa khai báo, trượt cả pristine base (`base-classification.json`). I1g smoke trượt catalog ở lượt đầu và đạt lần base classifier; không tự gán là inherited. Rerun đúng cwd server, timeout180s, candidate5/5 và dispatch git-worktree5/5 (`i1g-candidate-server-1.tap`, `i1g-base-worktree.tap`, `i1g-investigation.json`). Đồng hồ đo trong harness chạy trước discovery, còn smoke chỉ có 2s; đây là nghi vấn timing, chưa chứng minh nguyên nhân. Hai thử sai môi trường (cwd root; archive thiếu Git identity) được ghi rõ loại khỏi đối chứng. Không sửa file I1g ngoài allowlist. Lượt selector cuối (`selector-final-run.log`) exit1 chỉ vì E10 inherited; I1g5/5 và toàn nhóm server15/15 đạt. Dòng chính xác:

```text
TEST_SELECT pass=214 fail=1 files=25 ms=499576 skip=14
```

14 skip là ENV/test có sẵn trong các file không chỉnh; zero skip/TODO/cancel ở ba entry point NX07. Lỗi selector đầu vẫn giữ nguyên trong log, không thay bằng kết quả rerun. `base-classification.json` xác nhận E10 trượt base; I1g ban đầu mismatch đã được giải quyết bằng cả đối chứng isolated và selector cuối xanh.

Lượt checker đầu trên a868cde (`accept-check.json`, `accept-check.log`) FAIL vì entry NX07; E10 được xác nhận inherited và I1g đạt. Checker chỉ lưu tail nên không còn assertion NX07; không coi đây là bằng chứng lỗi CHECK/backfill hoặc tự gán nguyên nhân. Replay độc lập ngay sau đó3/3,112.3s (`accept-repro.tap`, `accept-repro/`). Có một fixture220 còn sót sau child thoát bất thường, OOM counter=0. Áp dụng bootstrap Wasm chỉ cho test theo KNOWLEDGE M-OV5/OV9-C (serial/eager, giữ code tới process exit), không bỏ assertion/retry; parent tạo TMPDIR riêng và dọn root đã xác minh sau child đóng để xử lý cả native exit. Nguyên nhân cụ thể lượt đầu chưa xác nhận; giữ nguyên FAIL trong bằng chứng. Lượt checker kế tiếp có NX07_EVIDENCE_DIR để lưu từng child.

Sau bootstrap/cleanup (ae2d414), exact entry NX07 đạt3/3,103.1s (`stable-nx07.tap`, `stable/mutations.json`), standalone220 đạt6/6,47.8s (`stable-220.tap`), fleet đạt10/10,28.6s (`stable-240.tap`). Package TAP cuối đạt3/3,107.3s (`stable-nx07-current.tap`, `stable-batch.json`). Base replay với chính helper/bootstrap cuối vẫn lỗi đúng242≠232 và applied-list241/242, zero skip/cancel/TODO, hai forward và bảy mutation đạt (`stable-base.tap`, `stable-base-exit.json`). Orphan cũ đã được xác minh bằng parent/prefix/type, SQL bytes và không open FD trước khi dọn (`leftover-cleanup.json`).

Plan sau bootstrap: `stable-selector-plan.json`, cùng root base,9 path thay đổi,25/1195,full=false. Gate cuối trên cây sạch: `NX07_EVIDENCE_DIR=/work/evidence/nx07/accept-round2 timeout 1800s node /work/attach/primer/accept_check.mjs --tag NX07 --out /work/evidence/nx07/accept-round2.json`; kết quả toàn phần ở `accept-round2.log`, JSON và child TAP tại `accept-round2/`. Không dùng --no-tests, retry assertion hoặc đổi selector. Lượt checker đầu FAIL và nghi vấn nguyên nhân vẫn giữ trong báo cáo/evidence; chỉ gate đầy đủ tiếp theo mới quyết định trạng thái cuối.

REQUIRES9/9 bằng JS `RegExp(m)` và Provides3/3 bằng từng `timeout 10s rg -n '<regex>' <path>`: `contracts.json`. Scope proof dùng cả `git diff --name-only "$DISPATCH_BASE"`, `git ls-files --others --exclude-standard`, `git diff --stat "$DISPATCH_BASE"`: `diff-paths.txt`, `untracked-paths.txt`, `diff-stat.txt`, `allowlist.json`; chín đường dẫn đều thuộc allowlist. `production-unchanged.json` và `gameplay-retention.json` chứng minh production/knowledge không đổi và bảy gameplay test suffix giữ nguyên byte.

Brand command timeout120s exit1 vì đúng hai hit ở `js/gfx/lod/horizon_data.js:1556` và `js/gfx/profile.js:4`; cả hai byte-identical base, ngoài diff. Scan bằng chính exported `scanBrandText` trên tám code file thay đổi: zero hit, zero stale (`brand.json`, `brand-changed.json`). `git diff --check` đạt. Self-review cuối ở `/work/evidence/nx07/self_review.md`.

Không world/render edits; diag không áp dụng. Chỉ chứng minh runner/schema/constraints bằng PGlite; không có kết luận về PostgreSQL concurrent row locks hay GPU. Không cài dependencies, không fetch mạng, không sửa production/config/security/registry/economy, không push.

## NX07 (2026-11-08)

Ghi chú append-ready cho KNOWLEDGE.md: migration test 220 cần tách fixture <220→220 (chỉ v2_account/v2_day) với catch-up production; migration 240 tương tự <240→240 và catch-up. Không ghim tail hay inventory/policies feature khác. Entry `tests/v2/nx07_migration_scope.test.mjs` chạy target child với NODE_TEST_CONTEXT đã xóa, migration index phụ chọn trên max thực và mutation CHECK/backfill với DB/history mới; reopen PGlite phải RESET ROLE, search_path và db.schema. Các witness/command cuối xem docs/NX07_REPORT.md và evidence/nx07.

STATUS: GO
