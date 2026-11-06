# E9b — ổn định thời gian self-play cờ vua

Pump đã kết thúc trước khi enqueue một lát còn ngân sách quá ít; elapsed thật, API và mọi bound giữ nguyên. Test đối kháng RED→GREEN: 53,05→13,05 ms với cap14. Các gate chưa đạt được liệt kê rõ ở cuối; không gọi quiet pass hay so sánh base là bảo đảm wall time khi OS dừng luồng.

Base: `748f4e455860ad7507ed0be49cdf940db057e8e7`. Final runtime/test và tool capture đã commit trước khi test: `652711ff0263095a4faac10417529202d5e7161d`; kiểm lại byte sau toàn bộ lượt chạy tại `tested-head.json`. Fix pass sau test chỉ sửa tool phân loại trace và báo cáo/ghi chú; AI, self-play, test mới, burner/stress giữ nguyên byte đã đo. SHA bàn giao nằm ở `final-head.json` trong bằng chứng.

Node 24.21.0, Linux x64, kernel `5.15.0-1033-kvm`; nproc=8, cgroup v2 `cpu.max=400000 100000` (quota 4 CPU), RAM `5368709120` B. Không cài gói, không dùng mạng/trình duyệt/GPU hay tác tử con. Snapshot Git chỉ gồm js/lib/css/tests/tools, 60 MiB, tại `/work/tmp/e9b-base`; không thay working file hoặc dùng ESM load hook cho trace/stress.

**Trace và quyết định clock.** `trace-base/{01..05}.jsonl.gz` giữ 3.000 search; `trace-final/01.jsonl.gz` giữ 600 search. Mỗi search lưu start, cap, gap>4 ms có vị trí inter-pump/in-slice và CPU advance, từng enqueue/remaining, slice/pump duration, elapsed thật và cpu.stat trước/sau. Các summary có root/source/tool hash, runtime, cgroup, CPU share và cleanup. Raw summary giữ nhãn tạm ban đầu BASE C=2/FINAL C=1, đã rút lại trong fix pass. Replay đọc chính raw cho BASE P=0/S=0/C=0, chưa phân loại 2; FINAL P=0/S=0/C=0, chưa phân loại 1. Cả ba là near-miss +8…+16, không traced search nào vượt +16. `reclassified-base/summary.json` và `reclassified-final/summary.json` lưu hash input/original labels; CLI exit 2/PARTIAL vì thiếu bằng chứng, không chạy search hay burner mới.

| Phase | Run | L | Ply | Nhãn cuối (null=thiếu proof) | Over ms | Gap trội ms | CPU ms | Gap qua hạn ms | CPU ms | Remaining enqueue cuối ms |
|---|---|---|---|---|---|---|---|---|---|---|
| trace-base | 2 | 3 | 191 | null | 10.286 | 20.095 | 4.013 | 10.405 | 4.008 | 0.589 |
| trace-base | 3 | 3 | 185 | null | 8.536 | 20.199 | 4.015 | 12.048 | 4.017 | 6.341 |
| trace-final | 1 | 3 | 33 | null | 9.977 | 24.088 | 4.008 | 12.121 | 4.002 | 3.411 |

Bộ phân loại ban đầu đã dùng C làm phần dư khi gap in-slice có CPU advance≥2 ms; fix pass đã loại bỏ cách gán đó. Cách gán này rộng hơn định nghĩa C của brief: cả ba có gap lớn đủ 75% overshoot, nên chưa chứng minh được điều kiện “không gap nào giải thích ≥75%”. `trace-contract.json`/`.log` ghi FAIL, không giấu thành kết quả C đã được định vị. Không đủ bằng chứng S `<2 ms`, cũng chưa định vị được nguyên nhân code ở generator hoặc pump. Không sửa generator/yields và không tuyên bố mọi đường C đã được sửa. Đây là gate chưa đạt. Tool cuối chọn gap theo phần giao deadline→finish, C chỉ khi không gap giải thích≥75%; gap hỗn hợp còn thiếu bằng chứng trả kind=null cùng reason và trạng thái PARTIAL. CLI `--reclassify <trace-dir> --root <source-root> --out <new-dir>` đọc gzip sang thư mục mới; `trace-input-unchanged.exit=0` chứng minh mọi raw/summary gốc nguyên hash. `classifier-check.exit=0` kiểm P/S/C/missingCPU/mixedCPU/earlygap/near-miss guard, `probe-check.exit=0` kiểm missing/non-finite/no-step/coarse/fine. Không chạy lại stress hoặc đổi AI/test trong fix pass.

Quyết định trước stress cuối ở `clock-decision.json`: **wall-fifo** cho riêng self-play. Probe một lần ở đầu file, loop dừng theo 5 wall ms, kiểm API/finite/positive step/≤0,05 ms; probe độc lập trên đúng helper đã commit cho minStep=0.889000 ms, available=False, reason=`coarse clock` (`cpu-probe.json`, có helper hash). Không dùng CPU clock hoặc đổi clock theo kết quả. Probe độc lập đo cả compile/OS chờ ở wall tổng; không coi wall tổng đó là CPU spin. Nhánh đã chốt luôn dùng wall/FIFO dù probe ra sao. Sau khi rút nhãn C, tiền đề “chỉ P/C quan sát được” chưa đủ chứng minh; giữ đây là thiếu sót của gate trace/decision, không lấy lỗi final làm lý do đổi clock. Probe coarse cũng không cho phép dùng CPU clock trên platform này.

Quota có thể dừng main thread trong khi wall time vẫn tiến. CPU accounting thô không cho phép đổi nhãn mixed gap thành S; một số near-miss có nr_throttled/throttled_usec delta bằng 0, nên không gán mọi gap cho quota. CPU advance của các gap trội khoảng 4 ms, không phải chứng minh code đã chạy liên tục suốt gap. Giữ cả gap trội toàn search và gap qua deadline trong bảng, không dùng khoảng sớm hơn để khẳng định nguyên nhân vượt hạn.

**Production hunk duy nhất** trong pump, sau kiểm done/cancel/node/deadline và trước schedule:

```js
// Avoid another scheduling gap when less than one slice remains.
if(timeCap-(now()-start)<sliceMs) { finish(); return; }
```

`elapsedMs=now()-start`, now mặc định `()=>performance.now()`, schedule mặc định `scheduleTask`, timeCap/nodeCap/sliceMs và return shape không đổi. Scope script bỏ đúng hai dòng chèn rồi so toàn file với base (chỉ chuẩn hóa CRLF→LF). Một enqueue gốc còn 0,589 ms cho thấy cơ hội pump thừa; đây không phải chứng minh mọi near-miss là pump gap.

**Test mới.** Cùng test cuối được chép vào snapshot, giữ nguyên AI và self-play gốc. `new-on-base-corrected.log` exit 1 có đúng một lỗi tên “E9b: a redundant pump below one remaining slice must not overshoot elapsed cap+16”: enqueue còn 1,20 ms gây gap giả 40 ms, elapsed 53,05>30, 5 pump. `new-final.log` exit 0: 13,05 ms, 4 pump, không enqueue đó, vẫn pumps>1. Hai ca hủy tại slice kế và nodeLimit 61 xanh trên cả hai bản; nước hợp lệ, FEN+zobrist không đổi, promise settle, FIFO không đệ quy và có guard hữu hạn. Log authoring ban đầu `new-on-base.log` có thêm assertion pumps>1 dư thừa ở nodeLimit, đã bỏ; log không bị xóa và không dùng làm bằng chứng RED cuối.

**Stress theo tên.** Một Node test child mỗi lượt, nguyên file, không name-pattern; 4 burner cùng implementation/CLI/CPU quota, bắt đầu trước block. Giới hạn 300 s/lượt, 3300 s/block +20 s cleanup ngoài. Không bỏ hoặc rerun attempt; exit 1 là lỗi assertion, không được coi wrapper exit 0 là pass. BASE và FINAL đều đủ 20 lượt; raw TAP/stderr/JSON từng lượt trong `stress-base/` và `stress-final/`.

| Tên test | BASE lỗi/20 | FINAL lỗi/20 | Gate |
|---|---|---|---|
| formula evaluation is symmetric at the start and material favours the owner | 0 | 0 | PASS |
| same game seed and deterministic time budget give identical choices at all levels | 0 | 0 | PASS |
| all levels take mate in one, even the relaxed level | 0 | 0 | PASS |
| L3 chooses a brute-force-proven mate in two in three constructed positions | 0 | 0 | PASS |
| 200 legal self-play plies per level from varied legal positions | 2 | 1 | FAIL |
| fake clock respects time/node caps; cancellation is observed at the next slice | 0 | 0 | PASS |
| 20 L3 middlegame searches: slice p95 <=8ms and max <=16ms | 19 | 20 | FAIL |
| review: one AI reuses its search position (no ~0.8 MB of buffers per elder move) | 0 | 0 | PASS |
| review: a failing search still settles (never hangs) and the AI keeps working | 0 | 0 | PASS |
| draw offer thresholds, including depth-2 analysis | 0 | 0 | PASS |
| review: a slow device that cannot finish depth 1 still plays the best one-ply move, not the first generated one | 0 | 0 | PASS |

Đối chiếu JSON selfplayLevel1/2/3 ×plies200, selfplayClock=wall-fifo và 1–3 slice attempts ở `comparison.json`: 19 lượt final hoàn tất cả 3 mức; run05 trượt bound ở L3 nên chỉ có 2 log mức hoàn tất. Không bịa log còn thiếu hoặc chạy bù; gate workload completion vì thế FAIL, dù source loop/seed/plies giữ nguyên. Không đổi seed 123+level, middles seed 13013, assertion +16/+6, p95≤8/max≤16 hay ba attempt; các block cũ ngoài options/log self-play và helper đầu file byte-identical.

**Quiet và focused.**

| Quiet lượt | Exit | Giây |
|---|---|---|
| 1 | 0 | 44.473 |
| 2 | 0 | 46.375 |
| 3 | 0 | 46.277 |

Focused gốc 220 test; final 223 test gồm 3 test mới. Exit BASE=0, FINAL=0. Bảng đầy đủ từng tên/ordinal tại `comparison.json` (220 tên gốc), không so số đếm đơn thuần.

| Gate focused bắt buộc | BASE | FINAL |
|---|---|---|
| F23 a wrong perft expectation must fail the process, never become TODO | PASS | PASS |
| published xiangqi perft 1 | PASS | PASS |
| published xiangqi perft 2 | PASS | PASS |
| published xiangqi perft 3 | PASS | PASS |
| API v1 shape, fixed coordinates for both orientations, stable starting ids and labels | PASS | PASS |
| same game seed and deterministic time budget give identical choices at all levels | PASS | PASS |
| all levels take mate in one, even the relaxed level | PASS | PASS |
| L3 chooses a brute-force-proven mate in two in three constructed positions | PASS | PASS |
| fake clock respects time/node caps; cancellation is observed at the next slice | PASS | PASS |
| review: a slow device that cannot finish depth 1 still plays the best one-ply move, not the first generated one | PASS | PASS |
| perft: start | PASS | PASS |
| perft: Kiwipete | PASS | PASS |
| perft: rook endgame | PASS | PASS |
| perft: promotions and castles | PASS | PASS |
| perft: underpromotions | PASS | PASS |
| perft batch is below 30 s | PASS | PASS |
| SAN/UCI round-trip every legal move at depths one and two of five perft positions | PASS | PASS |

Command quiet focused: `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/j13*.test.mjs tests/e9_ai_timing.test.mjs`. Test rules/Perft/Board v1 không sửa; chúng nằm trong tập tên gốc được đối chiếu.

**Cleanup và tài nguyên.**

| Block | Runs | Giây | Burner PIDs | Gone | Escalation |
|---|---|---|---|---|---|
| trace-base | 5 | 304.301 | 790,797,804,811 | True | False |
| stress-base | 20 | 1411.144 | 1265,1272,1279,1286 | True | False |
| trace-final | 1 | 55.452 | 3465,3472,3479,3486 | True | False |
| stress-final | 20 | 1455.518 | 3633,3640,3647,3654 | True | False |
| quiet-final | 3 | 137.192 | 0 burner | True | False |

Các test PID đã exit được kiểm `pidGone` từng lượt. Các block kế tiếp chỉ bắt đầu sau kiểm allGone. Kiểm bổ sung SIGTERM/SIGINT/per-run-timeout trên fixture native riêng giữa hai block, mỗi ca 6 PID (4 burner+runner+worker) đều gone, không SIGKILL; `lifecycle-*-check.json` và `lifecycle-verification.json`. PARTIAL/outer 124 ở ca tín hiệu và exit 2 ở ca timeout là kết quả cố ý của control, không phải attempt bị bỏ khỏi 20-run. CPU share PID/cpu.stat delta, cpu.max và nproc lưu từng run; unavailable là null kèm reason.

Max cgroup memory **sampled** 710.82 MiB/5120 MiB; max RSS của runner 135.61 MiB. `memory.peak` không có trong namespace, không báo sample là peak thật. Snapshot 60 MiB; raw evidence gọn, tài nguyên theo `resources.jsonl` và summary từng block. Đến lúc viết báo cáo: 71.65 phút từ mốc đã lưu 2026-11-06T18:12:25.993596+00:00; trong giới hạn 220 phút implementation/240 phút lượt.

**Contracts, scope và brand.** REQUIRES/Provides exit 0, bốn literal test đúng một lần; export createAI/scheduleTask/default injection giữ nguyên. Scope kiểm full AI, prefix/suffix test (mate/deterministic/+6/slice/depth0), helper/options/log cho phép, EOF-only một mục E9b trong KNOWLEDGE, allowlist/regular files/untracked. Không sửa luật, Board API, E9a, visual/HUD/kite/CSS/assets/server/package/release manifest hay đường dẫn bị cấm.

```text
M	KNOWLEDGE.md
A	docs/E9b_REPORT.md
M	js/act3d/chess-ai.js
A	tests/e9_ai_timing.test.mjs
M	tests/j13b_ai.test.mjs
A	tools/qa/e9_ai/burner.mjs
A	tools/qa/e9_ai/stress.mjs
A	tools/qa/e9_ai/trace.mjs
```

Brand toàn nguồn BASE exit1/FINAL exit1: 1→1 hit, cùng hit kế thừa ngoài phạm vi tại `js/gfx/profile.js:4`; token gốc giữ trong raw log. File thay đổi: 0 token mới. Không sửa ngoại lệ hay file ngoài scope để làm xanh scanner. `diff-check.exit`=0; `diff-stat.log`, `name-status.log`, `scope.json` và `untracked.log` giữ bằng chứng. Self-review duy nhất và fix pass: `/work/evidence/e9b/self_review.md`.

**BACKLOG.** Slice stress kế thừa giữ nguyên assert và chính sách 3 attempt; xem số đếm BASE/FINAL trong bảng. Nếu FINAL nhiều lỗi hơn BASE, đó là gate FAIL cần giữ, không gọi là đã qua vì tên lỗi có sẵn. Không dùng số đo trong hộp để kết luận performance. Trace cuối báo chưa phân loại thay cho C bảo thủ không đủ hợp đồng; không tuyên bố đã định vị/sửa mọi C hoặc đưa ra quyết định owner.

| Gate | Kết quả |
|---|---|
| traceClassification | FAIL |
| base20 | PASS |
| final20 | PASS |
| selfplay0of20 | FAIL |
| otherNamesNoWorse | FAIL |
| quiet3 | PASS |
| focusedNoNew | PASS |
| deterministicRedGreen | PASS |
| workloadsAndAttempts | FAIL |
| cleanup | PASS |
| committedBytesSame | PASS |
| contracts | PASS |
| scope | PASS |
| brandsNoNew | PASS |
| diffCheck | PASS |

Mọi lệnh và exit tại `<tên>.command/.log/.exit`; runner summary giữ command/root/source hash. Baseline run failures, trace near-miss, control bị ngắt có chủ đích và mọi attempt đều giữ. Không push/deploy.

STATUS: PARTIAL: traceClassification, selfplay0of20, otherNamesNoWorse, workloadsAndAttempts
