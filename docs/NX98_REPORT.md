# NXXa / PLAN_NEXT6 NX98 — quan hệ từ việc phố solo đã nhận thưởng

Nguồn dispatch bất biến: `74be8b23680e30fe066f80c10e59a12039e90f57` (`BASE=$(git rev-list --max-parents=0 HEAD)`). Commit mã chính: `d8c7cd4d185b4984d20cc3cc66760997fd6f2db1`; mã cuối sau sửa cổng i18n: `5199b81eeafc9c6aa947281d3efb63763b495e6a`; commit regression đỏ: `40b3aca`. Audit đầu vào: `ad37da55eb9216e1214e1d3bed643e2f106bee81`, 11/11/2026. Primer được đọc trước mọi thao tác khác. Bằng chứng: `/work/evidence/nxxa/`; hash đầu vào trong `input_hashes.json`, so nguồn trong `source_hashes.json`, tiến độ trong `progress.md`. `input_hashes_final.json` xác nhận cả 16 đầu vào giữ nguyên.

Manifest đạt `MANIFEST PASS files=7` (exit 0). Đọc `source-facts.md`, `owner-excerpts.md`, KNOWLEDGE §8e/G20/G18b/G18c/G12c và các consumer liên quan. 14/15 tệp nguồn duy nhất khớp SHA audit; `server/src/game/quest3_engine.js` đã khác ngay tại dispatch (SHA thực trong `source_hashes.json`). NX90 đã có trên dispatch; fixture NX98 tự chuyển nội dung đã phát hành, dùng đúng quest/cycle/pay identity của twin, không import runtime/test NX90.

## Thay đổi

`origin.js` xếp một microtask chung khi claim, phục hồi từ attach và thử lại qua `state()`/`tick()` hiện hữu. Không tạo timer; tick của dot3q vẫn theo visibility. Guard ngăn re-entry và drain sớm trong khi microtask đang chờ. Mỗi drain đọc lại `api.getDurableState()` sau save, lấy lại wallet/origin/NPC adapters từ registry, kiểm cùng store/current/account và snapshot thuộc origin. Kiểm lại binding sau khi đọc snapshot NPC. Chỉ dùng records khi NPC `status==='ready'`; refresh adapter mượn một lần sau drain có grant mới, không dispose.

`npc_completions.js` coi durable claimed v2vp rows là outbox phục hồi. Pinned definition phải khớp quest/version, daily/G13c/task identity, pay.rel=10 và giver có canonical record. Claim lịch sử chủ ý backfill một lần, kể cả chưa chọn origin. Active/done/unclaimed, legacy, story-choice-only, save lỗi/memory-only và dữ liệu sai không cấp điểm. Effects từ choice/caller không có quyền đổi NPC hoặc mức cộng. Không ghi lại quest, earnings, wallet, XP hay story facts.

Một transaction G20 đồng bộ lưu state và `completionReceipts`; reducer G12 tạo `completions[key]='favour:'+npcId`. Receipt cũ trả nguyên kết quả; REPLAY/INTENT_CONFLICT không tạo gain/receipt thay thế. Giữ các maps/metadata khác và toàn bộ dedupe keys; không ghi request receipt.

## Red/green và các ca

Regression thật được commit trước production (`40b3aca`). Nó dùng `createQuest3Solo` frozen + `createSoloOrigin` + `createLocalSoloStore`, chuyển `content/v2/tasks/viec_pho_K3.json` thành `v2vp.vp_k3_01` (ID authored `vp_K3_01` được converter chuẩn hoá chữ thường), seed done progress hợp lệ rồi gọi claim.

```sh
timeout 600s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx98_claim_relationship.test.mjs > "$E/base_fail.txt" 2>&1
# exit 1: actual 0, expected 10, assertion "claimed street favour must durably grant its giver +10"

timeout 600s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx98_*.test.mjs > "$E/regression.txt" 2>&1
# exit 0: 38 pass, 0 fail, 0 skipped, 0 todo
```

`base_fail.exit`/`regression.exit` lưu exit. Không lỗi import/fixture ở lượt red, không nới assertion. Lượt green đầu chỉ A1 nằm trong `first_green.txt`; lượt mở rộng đầu trong `integration_checks.txt`.

| Nhóm | Kết quả kiểm |
|---|---|
| A1 claim thực và reload cả hai save | 0 trước commit/drain; 10 sau drain; reload/replay vẫn 10, quest save giữ nguyên |
| Hai claim cùng lượt và cycle kế | 1 microtask/tx/refresh cho hai claim, 20 điểm; cycle tiếp 30, không cấp lại |
| Historical/backfill/crash trước drain | Claim bền là nguồn phục hồi; không cần quest effect mới hay resave |
| Rollback quan hệ | Không state/receipt/refresh; claim đã lưu còn nguyên; state retry cấp đúng 10 |
| Save lỗi/memory-only rồi lưu thật | 0 khi chưa bền; lưu claimed save thật rồi tick/state cho đúng 10, không trả tiền lần nữa |
| Records pending; binding/store đổi | Không tx khi pending/mismatch; binding đúng trở lại mới cấp; store cũ giữ nguyên |
| Account/current/ownership | Wallet/origin/NPC foreign hoặc stale, host mismatch và copied snapshot đều giữ pending |
| Nguồn giả | Sai status/definition/version/id/task/source/kind/giver/rel/cycle; legacy/story choice; foreign row/snapshot đều 0 |
| Parity G12 trusted | So cả state và completionReceipts tại cùng now, replay/reload/cycle mới; loại đúng request receipt mà trusted cố ý ghi |
| Dedupe/preservation | Request receipts nguyên vẹn; giữ hơn 1.100 dedupe keys, maps ngày/NPC khác/metadata/wallet |
| Flag off | Không adapter/storage I/O; bật lại xử lý claim còn pending |
| Đồng bộ/clock | Snapshot lấy ngoài drain tx; callback async không được commit; một now sample mỗi grant mới |

## ABI bàn giao NX146 (đang held)

`SOLO_NPC_FACTS_VERSION='solo-npc-facts/1'`.

`createSoloNpcCompletions({store,accountId='solo',records,getDurableState,now})` không I/O khi tạo. Host phải có G20 get/set/tx, account token hợp lệ, records array và hai hàm đồng bộ. Host sai ném `INVALID_SOLO_NPC_FACTS_HOST`. `resolve(tx,accountId,{source,completionId})` đồng bộ, trả frozen `{kind:'favour',npcId,completionId}` hoặc null; tx phải là đúng store đã bind. Source của resolver là `quest3`, token hoàn thành là `${questId}:${cycle}:pay` giống NX90. `drain()` trả frozen `{ok:true,applied,results:[{source,completionId,result}]}`; `applied` chỉ đếm grant mới. Lỗi store/source ném ra để rollback và thử lại; origin bắt lỗi và giữ claim làm outbox.

`applySoloNpcFact(tx,accountId,fact,{source,record,at})` là transition tin cậy cho caller trong outer `store.tx`, không phải UI endpoint. Fact có đúng ba trường, kind chỉ `favour`; record/UTC-ms at do caller xác minh. Source dùng regex `^[a-z][a-z0-9_]{0,40}$`; completionId dùng `^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,159}$` như npc.js. Source namespace hợp lệ được nhận ở applier; resolver NX98 chỉ phát `quest3`. Không I/O/await ngoài get/set của transaction, không tự lấy clock. Kết quả thành công đúng `{ok:true,npcId,gained,points,level,unlocks}` của G12; từ chối là `{ok:false,code}`. Existing completion receipt được trả trước khi cần record/clock lại; không có requestId.

Ví dụ đầu tiên: source `quest3`, account `solo`, completionId `v2vp.vp_k3_01:2026-11-11:pay`, record.id `npc.n21_chi_yen`, record.interimId `n21_chi_yen`, at `Date.UTC(2026,10,11,3)`; state trống nhận gained=10, points=10, level=`la`. Key lưu là `quest3:v2vp.vp_k3_01:2026-11-11:pay`. Replay trả lại chính receipt gained=10 nhưng tổng điểm không đổi; cycle kế tạo key mới và thêm 10. Nếu chỉ còn reducer completion key mà mất receipt, trả REPLAY/INTENT_CONFLICT, không dựng lại gain. Các fixture thực thi nằm trong `tests/v2/nx98_npc_completions.test.mjs`; bàn giao arguments/results, envelope và các ca first/replay/next-cycle/foreign/forged/rollback/missing-receipt trong `/work/evidence/nxxa/nx146_fixtures.json`, tạo bằng `timeout 60s node /work/evidence/nxxa/nx146_fixtures.mjs` (exit 0).

`createSoloOrigin` giữ registry option hiện có; optional JSDoc `npcFacts:{accountId?:string,records:ReadonlyArray<object>}` cho record/account được host chỉ định rõ. Không cần tham số boot mới trong production. Mặc định dùng records từ snapshot NPC ready và account `solo`; ngay cả override cũng phải qua ready/store/current/ownership guards. Không enumerate npc80 keys hoặc suy đoán account.

## Kiểm tra tích hợp và phạm vi

Các lệnh sau chạy sau commit mã, với `E=/work/evidence/nxxa`, `IN=/work/attach/NXXa-in` và BASE như trên:

```sh
timeout 120s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --json --no-cache > "$E/selection.json"
timeout 60s node "$IN/audit.mjs" selection "$E/selection.json"
timeout 1800s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run --no-cache > "$E/selected.txt" 2>&1
timeout 60s node "$IN/audit.mjs" contracts "$BASE"
timeout 60s node "$IN/audit.mjs" scope "$BASE"
timeout 60s node "$IN/audit.mjs" brands "$BASE"
```

Selector JSON exit 0, `selected=87/1337`, `full=false`; audit selection exit 0 trước khi chạy `--run` (`selection_audit.txt`). Không chạy full suite. Contracts exit 0 (`contracts.txt`): 19 REQUIRES kiểm trên BASE và 4 Provides kiểm trên final; ba REQUIRES_LOG G20/G18c/G12c do dispatcher/depsd đảm nhiệm (`DISPATCH_LOG_GATE`), không phải lịch sử tự dựng trong box.

Provides đạt: `SOLO_NPC_FACTS_VERSION='solo-npc-facts/1'`, `createSoloNpcCompletions`, `applySoloNpcFact` trong `js/v2/solo/npc_completions.js` và `createSoloOrigin` trong `js/v2/solo/origin.js`. REQUIRES gồm hai brand helpers; origin/quest claim/durable API/G20; NPC envelope/trusted API; reducer/level/unlocks/canonical NPC; converter/shipped giver; registry/integration; gameTime/vnDay. Từng regex và kết quả nằm nguyên văn trong `contracts.txt`.

Scope và changed-file brands ban đầu đều exit 0 (`scope.txt`, `brands.txt`), đúng năm tệp, `outside=[]`, `hits=[]`; quét lại sau bản báo cáo cuối lưu `scope_final.txt`, `brands_final.txt`. Syntax và `git diff --check` đạt; không sửa source ngoài WRITE_SET.

Lượt `--run --no-cache` bắt buộc hết hạn 1.800s (exit 124, `selected.exit`), chưa sinh dòng `TEST_SELECT pass=…`. Không dựng tổng số giả từ log. Ba nhóm đã hoàn tất: root/net 220 pass / 2 fail / 2 skip; v2 1.025 pass / 8 fail / 1 skip; Pages 72 pass / 0 fail / 5 skip. Nhóm other bị ngắt tại `tests/voice_qa/host.test.mjs`; server chưa chạy ở lượt này. Chi tiết từng nhóm trong `selected_partial_summary.json`.

Ba tệp lỗi có sẵn đã đối chiếu đúng dispatch BASE, cùng dữ liệu bỏ qua Git/dependency gắn sẵn (1.399 asset files regular hardlink ngoài repo; `baseline_inputs.txt`):

| Tệp | Lỗi trên candidate và BASE | Bằng chứng / exit |
|---|---|---|
| `tests/e10_hermetic_census.test.mjs` | Hai host-path declarations có sẵn trong nk1b và nx117 | `base_compare_initial.txt`, exit 1 (cùng XB2a; 3 pass, 2 fail) |
| `tests/gfx_xb2a_provides.test.mjs` | Cạnh có sẵn ao_geometry → dialects | cùng log trên, exit 1 |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | NX08 session startup code=1 trước cả 8 ca | `base_compare_nx76.txt`, exit 1, 0 pass / 8 fail |

Lệnh so BASE: `timeout 600s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs tests/gfx_xb2a_provides.test.mjs` và cùng lệnh cho riêng `tests/v2/nx76_phone_fixture_ownership.test.mjs`, cwd `/work/nx98-baseline` tại SHA BASE, không sửa các tệp đó.

Lượt other tìm thấy một lỗi mới ở inventory NX131: candidate 12/13, BASE 13/13 (`candidate_i18n.txt`, `base_compare_i18n.txt`, hai lệnh `timeout 600s node --test tests/i18n/nx131_js_scan.test.mjs` trong đúng hai cwd). Nguyên nhân là bộ quét coi lời gọi transaction `store.tx(callback)` có chuỗi lỗi nằm trong callback là lời gọi translator `tx`; không phải text sản phẩm mới. Sửa trong module NX98 bằng callback có tên rồi truyền vào store.tx, giữ nguyên transaction và không sửa scanner/baseline/test. `i18n_changed_files.txt` không còn finding mới; lượt inventory cuối đạt 13/13, exit 0, không skip/todo (`i18n_final.txt`). 38 ca NX98 chạy lại sau sửa vẫn đạt, 0 skip/todo (`regression.txt`).

Các skip có sẵn không được tính là đạt: thiếu R0_OV/R0_ATTACH, G23 D3 input, các commit asset/audio của Pages; nhóm other còn thiếu Python+Pillow và các ca riêng macOS. Không tải/cài hoặc dựng lại đầu vào để che các khoảng trống này.

Primer acceptance chạy sau khi commit toàn bộ: `timeout 4800s node /work/attach/primer/accept_check.mjs --tag NXXa --report docs/NX98_REPORT.md --tests-timeout-sec 4200 --out "$E/accept_check.json" > "$E/accept_check.txt" 2>&1`. Exit 0, `ACCEPT_SUMMARY ok=1 status=GO fails=-`; Provides 4/4, evidence không rỗng, todo/skip mới 0, uncommitted 0. Công cụ chạy lại đủ đúng 87 tệp, `full=false`, không timeout, rồi tự dựng worktree BASE với cùng ignored inputs để đối chiếu. Literal từ lượt hoàn tất:

```text
TEST_SELECT pass=1445 fail=10 files=87 ms=1946489 skip=22
```

Selected runner exit 1 vì 10 ca lỗi thuộc đúng ba tệp có sẵn trong bảng trên; `classified.new=[]`, `unknown=[]`, `unattributed=[]`, `preexisting=3`. Hai server files ở selection cũng đã chạy, 11/11 đạt. 22 skip đều là các giới hạn đầu vào/nền tảng của test có sẵn, không được tính xanh; riêng 38 test NX98 và 13 test i18n cuối không skip. Bằng chứng `accept_check.json`, `accept_check.txt`, `TEST_SELECT.txt`; acceptance chỉ cảnh báo `tests_preexisting`.

Sau commit bổ sung kết quả vào báo cáo, chạy kiểm metadata `timeout 120s node /work/attach/primer/accept_check.mjs --tag NXXa --report docs/NX98_REPORT.md --no-tests --out "$E/accept_check_final.json" > "$E/accept_check_final.txt" 2>&1`; không lặp bộ test đã hoàn tất trên mã `5199b81`. Kết quả metadata cuối, diff/untracked và ánh xạ từng A/gate nằm trong `self_review.md`. Báo cáo được chép nguyên byte sang `/work/evidence/nxxa/NXXa_REPORT.md`.

WRITE_SET thực thi chỉ gồm hai module solo, hai test mới `tests/v2/nx98_*.test.mjs` và báo cáo này. Existing tests, quest files, npc/index/boot/integration/registry/content, economy và các miền Activities/chess/fishing/kite không sửa. Không sửa KNOWLEDGE; bài học append-ready ở dưới. Không tải/cài dependency, không tạo agent con, không push/deploy/public flag/art/asset mới.

## Giới hạn và bài học append-ready

NK1/NX146 follow-up: `js/npc80/index.js:23,53` chọn `hudIdentity().playerId ?? 'solo'`, trong khi `js/net/net.js:888-890,1804` giữ account đã đăng nhập sau `goSolo`; `js/v2/integration/boot.js:31` lại dùng `'solo'`. Origin không có game handle (`dot3q.js:93`). Vì vậy signed-in-then-solo có thể chia key NPC/account với boot; NX98 không nhận mode đó đã sửa, không viết NK1/boot files. Owner cần nối identity chung trong lượt follow-up.

G20 cố ý giữ transaction trong RAM và báo persistent=false khi localStorage từ chối ghi. Durable quest claim vẫn nguyên để một store persistent mới drain lại; fixture chứng minh reload phục hồi đúng 10. Không nhận đây là guarantee xuyên crash cho transaction chỉ ở RAM. Readiness đến sau microtask cần state/tick/attach hiện có; không thêm vòng timer.

Chỉ kiểm logic Node/DOM harness trên CPU. Không sở hữu world/render files nên diag/game-shot không cần cho thay đổi này; không có bằng chứng GPU/performance/visual parity. Các log dependency G20/G18c/G12c do depsd của dispatch kiểm, không tái tạo lịch sử merge trong repo một root.

Bài học append-ready: (1) Provider claimChanges chạy trước save, nên side effect chỉ đọc durable snapshot sau save, tuyệt đối không lấy memory status làm bằng chứng. (2) Durable immutable claim có thể làm outbox không cần sửa quest save; relationship completion và receipt phải cùng tx, mọi dedupe key giữ vĩnh viễn. (3) Mượn runtime NPC records qua registry ready/current/store/ownership; không dispose adapter hoặc đoán account. (4) So parity phải so cả state/completionReceipts và tách request receipt có chủ ý của trusted API. (5) Default solo và signed-in-then-solo identity split là hai boundary khác nhau, cần bàn giao NK1/NX146 rõ ràng.

STATUS: GO — nhận việc phố solo đã lưu cấp đúng +10 một lần; 38 regression và cổng nghiệm thu đạt, không lỗi mới; ba tệp lỗi BASE, 22 skip môi trường và follow-up NK1/NX146 được ghi rõ.
