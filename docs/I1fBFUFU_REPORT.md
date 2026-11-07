# I1fBFUFU — follow-up review function lens (08/11)

Base hộp `3742d30152858e730801ee1d26c22daefec368cd` là snapshot một commit noibo đã có I1fBFU, không cần lịch sử trước đó. Primer đã đọc trước; preconditions `createSoloPortMixed`, `afterCommit`, `export function soloJobHistory`, `.food-ticket::before` đều có. Bằng chứng ngoài repo: `/work/evidence/i1fbfufu/`. Một tác tử, không cài gói, không push; chỉ sửa allowlist. T3 ship/T7 hit-area của I1fBFU được giữ nguyên.

## Lệnh và kết quả tập trung F

```sh
node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/i1f_followup.test.mjs tests/v2/i1f_cap.test.mjs
```

`focused-01.tap`, exit0:

```text
# tests 18
# suites 0
# pass 18
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 37825.624285
```

## T1 — DONE: optional host work-slot reader

`createI1ClientJobs` nhận synchronous `options.talentWorkSlot()` hoặc `game.talentWorkSlot()`; options ưu tiên nếu là function. Active slot làm solo offerContext/accept từ chối `work_slot_conflict` trước policy/lease khác; null cho phép nhận việc. Reader vắng mặc định, không persisted, không tạo authority/engine hoặc suy từ primaryRole. Không gọi SQL/server bridge trong SoloStore.tx. Boot đã chuyển deps.jobs vào options và giữ game context nên không cần sửa boot.

Command F, output `ok - I1fBFUFU optional host talent slot rejects offers and accept with work_slot_conflict, null permits accept`. Test cả hai nguồn game/options, assertion rejection chỉ kiểm code. `I1f honest job settlement uses counter and talent wages; rolled-back G20 collection retries exactly once` vẫn `ok`.

Command `python3 /work/evidence/i1fbfufu/source-proof.py` → `checks:8, exits:[0,0,0,1,0,0,0,0]`. Riêng `rg -n -i 'work.?slot|active.?role|workSlots' js/talent` exit1/output rỗng; owner `js/talent/ui/model.js::createSoloAdapter` chưa có active roles, chỉ async UI state/command. Handoff đã ghi trong I1_CLIENT; reader là optional host input.

## T2 — DONE: crash window, concurrent finish và wage retry

Command F, output:

```text
ok - I1fBFUFU crash after real G16 commit before integration receipt re-confirms once and preserves stamps and max mass
ok - I1fBFUFU concurrent finish for one task shares one real G16 confirm sequence
ok - I1fBFUFU real G16 confirm failure retries without a second wage
```

Test dùng `createSoloSo` I1c/G16 thật. Wrapper confirm chỉ đếm/kiểm outer G2 đã commit rồi gọi API thật; không thay kết quả confirm, ledger hay score. Fault injection ném lỗi ở `store.set(v2.i1.jobs.confirm.<taskId>)`, sau G16 commit, trước receipt; cả food/fish dựng lại jobs host trên state đã lưu. Replay gọi thêm đúng một confirm cho entry bị ngắt; G16 giữ nguyên stamp/thời điểm/max mass. Replay tiếp theo không gọi lại. Hai finish chồng nhau cùng task chỉ có một confirm sequence qua `confirming` map. G16 `isCurrent=false` trả unavailable thật; retry không tăng balance hay wage receipt. Các test xanh ngay với afterCommit cũ: chỉ thêm test, không sửa phần confirm/receipt trong jobs.js.

**NOT DONE (producer gaps giữ nguyên):** full learning `proofs.find/taste/teacherNear` và sync so.read/write; solo fishing cup recorder/registration/entitlement. Tem tim/nem trong test là setup qua G16 thật, không chứng nhận full learning flow hoặc cup authority. I1_CLIENT giữ đúng owners/chữ ký.

## T3 — DONE: một soft-cap factor ở khoản thứ ba

Command F; output `ok` cho test `I1fBFU job then real G4 counter and counter then job share one daily soft-cap threshold` và `I1fBFU tour settlement reads G20 counter wages through the same daily history`.

Cả job→counter→job và counter→job→counter dùng G2/G4/G20 thật. Prior talent-wage receipt đặt khoản đầu chạm đúng dailyCap; khoản thứ hai và thứ ba đều bằng khoản tương ứng chưa capped ×0.5 (sai số làm tròn ≤1đ), không ×0.25. Earned-today bằng tổng actual wage receipts và balance bằng số đầu cộng tất cả credit/debit receipts. Tour settle giữ assertion một ×0.5 và replay không tăng ví. CONTRACTS.md:41: “The cap is soft, never a zero-pay cutoff.” `docs/I1fBFU_REPORT.md` T4 đã đổi sang DONE theo contract; không có công thức cap mới.

## T4 — DONE: chạy một lần và giữ trạng thái gate thật

Đã chạy command dưới đúng một lần sau acceptance, với một CPU Chromium và timestamps; không chạy diag/tour vì snapshot exclude audit. Cờ `--skip-diag-tour` mới giữ mặc định cũ, ghi từng stage `skipped:true,code:null,reason:skip-diag-tour`; không biến skip thành pass. Signal cleanup gốc giữ nguyên.

```sh
node tools/qa/i1f_jobs.mjs --skip-diag-tour --out /work/evidence/i1fbfufu/browser
```

`browser.log`, exit1 tổng, helper exit0:

```json
{"shot":{"code":0,"signal":null},"pass":false,"out":"/work/evidence/i1fbfufu/browser"}
```

`browser-audit.json`: boot sameJobs/sameStore/sameWallet=true,20plugins; hoa_tieu16983đ/phu_bep16430đ/nghe_si16283đ valid. Phone phu_bep46517đ valid, prep/cook pass, pointer5/5/Enter đạt, cleanup nodes0/foodRoots0. Flag-off `pass:true,urls:[],count:0,errors:[]`. World helper `pass:true,pageerrors:[],sameOriginFailed.js:[],sameOriginFailed.glb:[],assetFetch.failedCount:0,fatal:null`. Một audio fetch ambience-street bị ERR_ABORTED lúc unload; không gọi là 404. Tier1/WebGL2/SwiftShader; không đo perf.

**Gate tổng NOT DONE:** `xe_om` vẫn `started:false,finished:false,ok:false,offer.available:false,gap:initial_observation_required,sceneAcquire:false` (`transport.json`). Host chưa xuất observation/scene/control/camera/geometry ports như I1_CLIENT; không thay bằng route/geometry/telemetry giả. Diag/tour là skipped, không là pass. Có audio404 nên không nhận resource-clean.

Timestamps UTC07/11/2026 (`browser-command.json`, root/phone `lifecycle.jsonl`):

| Stage | Bắt đầu | Kết thúc |
|---|---|---|
| Command | 20:18:18.988 | 20:23:06.846 |
| Chromium PID/group1189 | 20:18:19.758 | 20:23:05.823 |
| Diag/tour skipped | 20:21:05.785 / 20:21:05.829 | Không chạy |
| Unload enabled world | 20:21:05.947 | 20:21:12.932 |
| Mounts | 20:21:12.934 | 20:21:23.247 |
| Phone390×844 | 20:21:23.249 | 20:21:27.919 |
| Flag-off | 20:21:27.920 | 20:22:58.171 |
| Child group clean | — | 20:23:05.858 |

Census độc lập287mẫu, launches1, groups[1189], maxGroups1, mẫu cuối20:23:06.846Z groups[]/rows[]; command remainingChromium[]. Cleanup SIGTERM/SIGINT forwarding/process-group escalation giữ nguyên byte so với base (`qa-preserved.json`); wrapper evidence cũng forward hai signal tới command. Không có browser tiếp theo. Đã xem ảnh initial world/origin story/phone cook/flag-off, nhận xét ở `visual-review.md`; ảnh đầu còn origin picker, keyboard path thực đã đóng nó. Không chứng nhận art parity/GPU.

### Audio404: tên và tồn tại trong snapshot

Báo cáo I1fBFU T6 ghi **22 request404**, gộp ba tên bicycle-bell/park/water-01; đây là tổng lịch sử, không phải22tệp riêng. `audio-snapshot.json` đối chiếu tên với manifest hiện tại và stat từng file trong assets/. Chỉ liệt kê basename, bỏ host/query:

| Tên | Có trong assets/ snapshot? | Có trong assets_lite/? | 404 lượt mới |
|---|---|---|---|
| ambience-bicycle-bell.ogg | Không | Không | 2 |
| ambience-park.ogg | Không | Không | Không quan sát |
| ambience-water-01.ogg | Không | Không | Không quan sát |

Command `python3 /work/evidence/i1fbfufu/browser-audit.py` → `audio404Count:2`, một tên `ambience-bicycle-bell.ogg,count:2,existsInAssets:false,existsAtRequestedPath:false`; `python3 /work/evidence/i1fbfufu/audio-snapshot.py` đọc `content/audio/manifest.json` + `Path.is_file()` cho ba tên → cả6đường dẫn full/lite false (`audio-snapshot.json`). Lượt mới bỏ diag/tour/điểm tour nên không tái tạo tổng22; không sửa asset hoặc chạy lại Chromium để đạt một số lỗi định trước. Raw logs của lượt22không được cấp trong snapshot; không suy số request từng tên của lượt cũ.

## Acceptance và flag-off

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1f_*.test.mjs tests/v2/g4*_isolation.test.mjs tests/v2/i1c_qa.test.mjs tests/v2/g3d_pilot.test.mjs tests/v2/g6g_solo.test.mjs tests/v2/g8_solo.test.mjs
```

`acceptance.tap`, exit0, output:

```text
ℹ tests 114
ℹ suites 0
ℹ pass 114
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 164102.113179
```

Command `node /work/evidence/i1fbfufu/final-check.mjs` → `pass:true,files:8,outsideAllowlist:[],restrictedChanges:[],offGraph:{ok:true,files:578,sameGraph:true,offGraphFilesChanged:[],unknown:[],unverifiedGuards:[],missing:[]},symlinks:[],whitespace:true`. Cả578file reachable của flag-off và1009file restricted giữ nguyên SHA256 so với snapshot base. `tools/qa/i1_offgraph.mjs` và assertions diag/tour không đổi; không chạy diag/tour. `after-commit-unchanged.json` xác nhận nguyên phần confirming/afterCommit byte-equal base; `qa-preserved.json` xác nhận cleanup, transport, mounts, hit-area cũng byte-equal. Pattern scan added diff lines cho private/API key →0finding (`secret-patterns.json`), không phải chứng nhận security toàn repo.

Candidate gồm `35cf983` (implementation/test/docs), `b9bbaaf` (acceptance/progress) và commit chốt báo cáo. Không đổi registry/shared/jobs4 producer/talent/server/CSS/offGraph helper, activities/chess/hold split; không tạo asset/dependency/config/symlink.

STATUS: DONE — I1fBFUFU T1–T4 đã thực hiện và báo cáo; acceptance114/114,flag-off/scope đạt. Gate trình duyệt tổng vẫn NOT DONE do host transport thiếu, audio404 và diag/tour đã skip; full learning/fishing cup tiếp tục NOT DONE theo producer handoff.
