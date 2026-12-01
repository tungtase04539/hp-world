NX112 / NXZc — cohort dưới 18 và đối chứng người lớn

Bản gốc trước sửa, BASE và HEAD dispatch: `dd08dd8c0a75b659db96422c115b90821956bc77`. Hộp là snapshot Git đã làm phẳng, không có lịch sử noibo. Nguồn chủ sở hữu trong attachment được chốt tại `ad37da55eb9216e1214e1d3bed643e2f106bee81`; cả 20 digest trong facts.json khớp nguồn dispatch. Các checkpoint đã commit: `8fc92206829a90a6bef8922dbd6cd09f9c7d1e95`, `f27fededdf44affdb2542e5b95788457779d65db`. Commit triển khai cuối: `8322e9534500ca82042222f6a04304a9eea7b638`. Commit báo cáo sẽ được ghi riêng trong final-git.json bên ngoài repo để tránh tự tham chiếu SHA.

Chỉ thay đổi `server/bots/v2_u18.mjs`, `server/test/nx112_u18_cohort.test.js` và báo cáo này. Luật áp dụng theo TASK, binding APPROACH_NXZ, captureRecipe trong facts.json, owner-excerpts.md và primer. Quyết định Q5 ở OWNER_DECISIONS_GAMEPLAY.md / GDD §6.2 giữ 60 phút/ngày, +50 % XP trong 30 phút đầu và giữ nguyên tiền. plan-stub.md là nguồn lịch sử; không yêu cầu sửa harness đang hard-code u18:false. Không sửa production, rule/content, I1g, package/lock, queue/deps, asset hay KNOWLEDGE.md. Bài học nằm trong báo cáo sở hữu.

`runU18Cohort({seed=112, runId, out, signal})` là export duy nhất; import không mở server, timer hoặc tệp. CLI bắt buộc `--seed --run-id --out`, từ chối cờ lạ/trùng và output đã tồn tại; không append/resume. Controller dùng bootTestServer với v2:true trong opts.config, FEATURES nguyên bản, whenI1Ready và kiểm mọi I1_FEATURES.provides. Hai guest được xác thực ageBand `16-17` và `18+`, connectPlayer đưa cả hai vào READY trên cùng một server. Cả HTTP và actor đều chạy nối tiếp.

Planner mới của NX112 chỉ đọc offer.task đã phát thật cho nghe_si: mỗi stimulus tạo tap chứa beatId/lane tại targetAtMs, reactionMs lấy từ scheduledMs, cuối cùng complete. Seed/task được đối chiếu với task đã lưu bằng hash JSON canonical; score dùng musicianPlugin thật. Không import *.test.*, private intentPlan, dummy plugin hoặc thay authority/pay. Thời lượng lấy từ task thật là 240,5 giây; 32 tap và một complete cho mỗi ca. Các HTTP catalog/accept/finish/replay đều đi route thật. Seed CLI định danh kịch bản/capture; seed task do server phát, không tuyên bố điều khiển hay tái lập ngẫu nhiên của server.

Clock fakeClock là feature không stop hook, được đặt trước capture và FEATURES. Capture là chủ stop hook đầu tiên. Session và playtime bắt clock khi register; jobs4 đọc app.nowMs mỗi request. Controller giữ client sống, gửi STATE cách nhau tối thiểu 45 ms thật, CAPS/keepalive và PING; tiến các dịch vụ session/playtime thật bằng khoảng gắn socket tối đa 5000 ms. Mỗi bước kiểm usedTodayS server, mỗi mốc có tên flush sessions và đối chiếu playtime_daily. Summary giữ lịch tiến clock và kỳ vọng riêng cho từng actor.

Các miền clock được ghi tường minh: jobs/session/playtime và deadline HELLO/READY/resume dùng app.nowMs; JWT và join ticket dùng wall; bucket WS/JSONL monotonic dùng performance.now; idle và kick grace dùng timer thật; timestamp ledger dùng clock DB; JSONL timeVn dùng Date.now. JWT access 900 giây, ticket 60 giây, HELLO 10 giây, READY 180000 ms, resume 60 giây và grace 3000 ms được ghi trong summary. Clock ảo xuất phát lúc 23:00 ngày VN hiện tại. Sau kick, bước đặt lịch tới ngay trước nửa đêm kế tiếp chỉ nhận suspension cap 5 giây của adult, được đối chiếu với server; không tính khoảng nhảy lịch đó thành thời gian đã chơi.

Giữ cả WS PLAYTIME_MINOR_DAILY_S=3600 và economy.u18.dailyLimitMinutes=60, PLAYTIME_KICK_GRACE_MS=3000, firstMinutes=30, xpBonus=0.5. Options không nhận policy/config/economy override. Fixtures khởi tạo đồng đều: tiền mở đầu 150000 qua grantStartMoney trước capture baseline, tuổi tài khoản 96 giờ, origin null, solo groupSize1, rank hoc_viec. Các cặp có cùng chất lượng, thời lượng, giờ/thời tiết và modifiers; đối chiếu earnedToday/minutesWorkedToday tại lúc nhận việc lẫn lúc quyết toán. Daily money cap quan sát là3500000 cho cả hai. Vì ledger created_at dùng clock DB, earnedToday được đọc đúng theo ngày mà nguồn authority hỏi; không chuyển timestamp receipt sang ngày ảo và không tuyên bố đã stress/exhaust cash cap. Lịch sử quyết toán được đọc ngay trước HTTP finish và historyAtMs trùng finishedAtMs; qua nửa đêm, thời gian đã làm của ngày quyết toán là 0 dù acceptanceHistory có giá trị dương. Expected money dùng shiftPay với lịch sử quyết toán thật; không thêm cash multiplier.

Expected job XP dùng jobXp trên từng phần khoảng chơi rồi floor tổng một lần. Ca cắt boost bắt đầu phút27; ca qua nửa đêm chia 120 giây trước và 120,5 giây sau. HTTP talentXpMul thật được đối chiếu với rule talentXpMul; bonus nhóm 0/75/150 % cộng U18 cho kết quả 1.5/2/2, giữ trần +100 %. Đây là kiểm hệ số/cap, không tuyên bố chứng minh tích lũy talent G19 theo ngày ảo vì authority talent dùng Date.now.

Kết quả CLI A3 cuối, tiền nguyên theo cùng rank/chất lượng/thời lượng trong từng cặp:

| Ca | Tiền mỗi actor | Job XP minor/adult |
|---|---:|---:|
| Trước boost |16283|18 / 12|
| Cắt mốc 30 phút |18726|17 / 12|
| Sau boost |18726|12 / 12|
| Qua nửa đêm VN |16283|15 / 12|

Ở mốc limit, regression yêu cầu 3599 giây chưa OVER, đúng 3600 có OVER, sau grace thật nhận KICK_REASON.PLAYTIME / CLOSE.KICKED. Adult phải tiếp tục nối và đủ điều kiện. Job minor được nhận trước limit, finish và replay sau limit đều 403 not_eligible; số receipt, tiền và XP trước/sau phải bằng nhau, task vẫn accepted và receipt/wage/XP riêng bằng0. Adult hoàn thành ca tương ứng và có tiền dương. Join minor từ chối playtime_over, kể cả 1 ms trước nửa đêm, rồi cho vào lại với usedTodayS0 sau reset. Socket đóng vì auth expiry hoặc lý do khác đều làm cohort thất bại.

CLI cuối ghi 76649 byte JSONL và 87447 byte summary. Có 1450 bước clock, 2940 lần đối chiếu actor và 2938 STATE; spacing nhỏ nhất 45.969 ms thật. Cả 19 mốc có usedTodayS kỳ vọng bằng số server và DB. Grace quan sát 3085.434 ms thật; kick reason8, close4009. Minor: 4 receipt, net70018, opening150000, balance220018; adult: 5 receipt, net86301, balance236301; passive0, chuỗi balance và reconciliation độc lập đều đúng. Sau refusal/replay, minor giữ nguyên receipts5 (gồm opening), money220018, XP62; receipt/wage/XP riêng của job bị chặn đều0. Tất cả cleanup counters0, hai client và hai cổng đóng, capture đã close. Chi tiết đầy đủ: a3-final-proof.json và nx112_twin_summary.json.

| Digest SHA256 | Giá trị |
|---|---|
| Controller |`61021e40d09d6040811f96d853acbd12233d8c20b26dde32da883fc84811ddc3`|
| Regression cuối |`a85e63aeef61f3a6ad64a1f955438a3bb29abe822151f84d3e4b1a6aa9cf1efc`|
| Nguồn nxz_source_v1 |`5299789e2a5811671b01e626504e08efc4c44169d4019a4818dbd4d6d26d2cff`|
| Config nxz_config_v1 |`2601697adae8d381e1e07a8fabee6b09abfa7b51de3c029cd6c7fa97cd7abd60`|
| Harness I1g |`3e2ee5ab6391676b8dcb815b5d4c3fd4d225802aaf219f908c70796071094569`|
| u18.jsonl |`1dc7e16a30f74153dd8648f76dcbb7e305e3aa9fa5ba292d447090f895154bf8`|
| nx112_twin_summary.json |`475304edc8e874638733b376c52f19f2ab967480df754ef9b7019d71c9f34dab`|

Capture dùng createV2BotCapture, parseV2BotLine và V2_BOT_LOG_SCHEMA công khai của I1g. runId/seed/baseHash/sourceHash/configHash đầy đủ; NX112_BASE_HASH chỉ ghim metadata HEAD trước sửa qua các checkpoint, controller kiểm commit tồn tại và không đổi nguồn production. headHash ghi riêng HEAD lúc gọi. sourceHash dùng nxz_source_v1: 875 Git blob theo thứ tự path, đóng khung path + NUL + byteLength + NUL + bytes. configHash dùng nxz_config_v1: publicConfig canonical, bỏ secret/port, chuẩn hóa đường dẫn tạm và giữ khác biệt disk/memory. Harness hash mặc định do I1g cung cấp; controller có digest riêng. Regression kiểm digest nguồn độc lập bằng byte worktree sau khi Git xác nhận bằng HEAD.

Capture scan committed wallet_ledger/v2_passive_credit ngoài transaction producer, giữ v2_till là transfer. Chỉ dùng detail v1 và recordAction keys được cho phép; XP/clock/kick/cap ở summary riêng. Cohort age và metadata u18_active của job khác nhau: wallet minor sau boost được giữ nguyên u18:false. Không sửa JSONL. Mỗi dòng được parser thật kiểm, sequence liên tục, receipt không trùng; từng actor reconciliation riêng với opening balance và receipt đã commit. UUID/token/key không ghi ra, pseudonym HMAC và mapping chỉ ở RAM.

Giới hạn kỹ thuật: summary ≤262144 byte /1024 hàng cấu trúc, capture ≤4194304 byte /512 dòng, receipts128, boundaries64, shifts12, HTTP requests128, clock steps4000; schema I1g còn giới hạn mỗi dòng32768 byte. Tắt producer và đóng session do cohort sở hữu, capture.close trước DB; sau app.stop truyền lại finalFailure mà stop hook đã bắt. Lỗi i1g_reconciliation là NO-GO và giữ file. Regression kiểm abort giữ capture parse được, balance corruption bị reconciliation chặn và lỗi writer lúc close vẫn vượt qua app.stop error isolation. Cleanup kiểm timers/sessions/pending/resume/subscribers bằng0, đóng cả cổng và client.

Các lệnh bắt buộc chạy ở gốc repo với pipefail, stderr nhập stdout qua tee và lưu exit riêng; mọi tiến trình dài có deadline. Biến dùng trong các lượt cuối:

```bash
INPUT=/work/attach/NXZc-in
OUT=/work/evidence/nxzc
BASE=$(git rev-list --max-parents=0 HEAD)
export NX112_BASE_HASH="$BASE"
node "$INPUT/deadline.mjs" 60 node "$INPUT/check.mjs" inputs
node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" requires "$BASE"
node "$INPUT/deadline.mjs" 900 node --test --test-concurrency=1 server/test/nx112_u18_cohort.test.js
node "$INPUT/deadline.mjs" 900 node server/bots/v2_u18.mjs --seed 112 --run-id nx112_twin --out "$OUT/u18.jsonl"
node "$INPUT/deadline.mjs" 180 node /work/attach/primer/test_select.mjs --base "$BASE" --json --no-cache
node "$INPUT/deadline.mjs" 1800 node /work/attach/primer/test_select.mjs --base "$BASE" --run --no-cache
node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" final "$BASE"
```

| Gate | Trạng thái hiện tại | Bằng chứng trong OUT |
|---|---|---|
| A1 | PASS: MANIFEST6/6, source contracts28/28, facts20/20 |a1-inputs.log; a1-requires.log; a1-exits.txt; source-recheck.json|
| A2 BASE | PASS: regression viết trước module; lỗi duy nhất module sở hữu chưa tồn tại; cùng byte regression cuối lặp trên BASE riêng cũng red |base-red.tap/exit; base-red-final-v3.tap/exit; final-v3-base-test.sha256|
| A2 final | PASS: 6/6, 0 fail/skip/TODO, exit0 |a2-final-v3.tap/exit|
| A3 | PASS: CLI exit0, 82 dòng parse được, 9 receipt thật, 0 server errors |a3-final.log/exit; u18.jsonl; nx112_twin_summary.json|
| A4 | PASS: 253 pass, 0 fail, 11 skip môi trường; 21/1314 tệp, full=false, exit0 |test-selection-final.json/exit; test-select-final.log/exit|
| A5 | PASS: requires28/28, provides2/2, đúng3 tệp sở hữu, diff check và brands sạch |a5-final.log/exit; final-scope.json|

A1 REQUIRES_LOG I1g/I1aFU/G19FU được giao cho trusted precheck trước admission theo TASK. Hộp không có noibo log; attachment job.json không yêu cầu dựng lại chúng. Không chế log/dependency hay sửa live deps/queue. Các source contract được kiểm bằng symbol trên dispatch; không coi private sourceIdentity/comparisonConfig là API bị thiếu.

Giữ toàn bộ thất bại và lượt bị dừng trong OUT. Các lượt đầu sửa giả định duration240 thành240.5, cleanup session limbo và thứ tự key JSONB; iteration-notes.md giải thích. Lượt A2 settlement thất bại vì timeout thập phân trong helper digest, cohort thật đã GO; helper được sửa và kiểm lại. CLI đầu giữ nguyên ở superseded-context/ vì summary dùng lịch sử lúc nhận việc qua nửa đêm. test-select-run.log/exit bị dừng chủ động khi sửa lỗi này, exit124, không tính PASS; test-select-final.log/exit là lượt chạy lại nguyên bộ21 tệp và đạt. validation.jsonl trong regression/case-* là fixture cố ý có sẵn để kiểm không ghi đè, không phải capture I1g. Mọi capture phát sinh và abort vẫn được giữ.

Literal kết quả A4:

```text
TEST_SELECT pass=253 fail=0 files=21 ms=976011 skip=11
```

Không có test mới hay test kế thừa thất bại; không cần so sánh lỗi trên BASE. Selection được xem trước với full=false và giữ nguyên toàn bộ21 tệp; không chạy full suite, broad glob hoặc npm test. A2 riêng và A2 trong A4 đều6/6, không skip/TODO. Bằng chứng BASE riêng đã được lưu rồi gỡ worktree scratch để giải phóng dung lượng; không reset checkout chính.

Sau khi commit toàn bộ, nghiệm thu theo primer chạy ở gốc repo, giữ stdout/stderr/exit và JSON riêng:

```bash
node "$INPUT/deadline.mjs" 1800 node /work/attach/primer/accept_check.mjs --tag NXZc --spec /in/task.md --report docs/NX112_REPORT.md --out "$OUT/accept-check.json"
```

Kết quả hậu commit được ghi tại accept-check.json và accept-check.log/exit; self_review.md là đối chiếu cuối từng TASK, capture contract và A1–A5. final-git.json lưu SHA chốt, commit trailers và phạm vi đã commit. evidence-sha256.json lập index/hash bằng chứng sau cùng; capture-audit-final.json / identity-audit-final.json kiểm lại parse và định danh sau các lượt test. Báo cáo này và NXZc_REPORT.md cùng nội dung, cùng STATUS.

Bằng chứng thô ở `/work/evidence/nxzc/`, gồm captures, summaries, TAP/log/exit, lịch clock, source/hash và self_review.md đối chiếu từng TASK/A1–A5. Bản báo cáo bên ngoài là NXZc_REPORT.md; hash/index bằng chứng sẽ ghi sau lượt cuối. Không lưu DB thô trong Git. Hộp CPU/PGlite memory, hai actor chức năng nối tiếp; không chạy browser/load/CCU, đo FPS/tick SLA, PostgreSQL concurrency, GPU, deploy hoặc crash/restart disk. A4 có11 skip:1 R0_OV chưa bật,3 kiểm kế hoạch cần ASSETS_SHA,1 REL1 thiếu Git object game/audio đã ghim,6 kiểm shell/daemon của host khác. Chúng không phải skip mới trong regression NX112. Audit lịch sử G3a/G3c là opt-in và chưa được yêu cầu; chỉ invariant của nguồn hiện tại được kiểm. Không suy diễn các trường hợp thiếu input thành PASS.

Bài học để nối vào sổ dự án: lấy duration từ offer thật; canonical hóa JSON khi đối chiếu JSONB; gắn clock trước registration; tiến dịch vụ theo khoảng tối đa5 giây và kiểm RAM/DB; lấy lịch sử trả thưởng ở finish khi có nửa đêm; giữ timer grace thật; đóng session sở hữu, truyền lại lỗi capture bị app.stop bắt; verifier digest độc lập phải có timeout nguyên và không tạo hàng trăm subprocess.

STATUS: GO
