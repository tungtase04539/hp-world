# I1g — B1 authoritative bot capture và host soak interface

Ngày 07/11/2026, hộp Linux offline, Node 24.21.0; không Chromium/GPU, không
production DB, không cài dependency, không đổi producer/economy, không push.

BASE dispatch là `1a511e8a6d92e32dd4413056cb18bac15cafb0b1` (root snapshot của
hộp). SHA host được giao để đối chiếu là
`300f0e0f24be64a01473503cf4f086ef0e3829d7`; đây không phải I1_PRE. Commit đầu
`bc8d36b` lưu capture/runner/test. Mã harness cuối có SHA-256
`3e2ee5ab6391676b8dcb815b5d4c3fd4d225802aaf219f908c70796071094569`.
Evidence ngoài repo: `/work/evidence/i1g/`. Báo cáo giữ cả lượt lỗi, không đổi
attachment/gate để làm xanh.

## Hợp đồng và phạm vi

Đã đọc primer trước, COMMON/FACTS/UPSTREAM, các phần APPROACH được giao,
CLAUDE/KNOWLEDGE liên quan và ISOLATION. Binding R1/R2/R3 trong task thắng các
dòng cũ; I1g không sửa cap, world wrapper hoặc producer hooks. R3/V2GATE vẫn là
điều kiện public release riêng; không tuyên bố public page inertness từ bot test.

Requires có đủ cả năm export/section hiện hữu: I1_FEATURES, whenI1Ready,
createI1JobComposition, createI1JobWeather, I1_SERVER/I1b. Runtime dùng discovery
thật và await readiness, không chỉ regex. Provides có schema/capture exports và
marker riêng dòng `I1_B1_HANDOFF_V1` trong [I1_BOTS.md](v2/I1_BOTS.md).

Chỉ sáu path được phép: harness, hai test I1g, handoff docs, báo cáo này và một
section I1g nối cuối KNOWLEDGE. Không incoming production import vào producer
folder; không có isolation assertion cần sửa. Các main/registry/bus/gateway,
legacy bot/scenarios, API, shared rules, content và migrations giữ nguyên.

Gate inputs **FAIL**: chỉ checksum `PREFLIGHT_GAPS.md` không khớp SHA256SUMS;
file được giao có thêm binding Opus resolution nhưng manifest chưa cập nhật.
12 attachment khác PASS. Không coi binding resolution là lý do đổi checksum.
Requires/Provides/scope đã xanh ở checkpoint; final checks/self-review được lưu
riêng cùng evidence.

## Kết quả triển khai

Module chỉ import builtin, không IO/listener/timer/subscriber khi import.
Capture mặc định tắt; executable harness mới bật capture. Server con dùng nguyên
bootTestServer/testConfig, FEATURES, loopback/ephemeral ports và PGlite memory;
v2-on chờ whenI1Ready và kiểm toàn bộ I1_FEATURES.provides. Không phụ thuộc I1e.
Generated adult actors đi qua guest auth/join/WS thật. `--v2 0` dùng Bot và smoke
scenario nguyên bản của cây đích, không load v2 integration/features.

JSONL v1 whitelist fields, HMAC pseudonym với key chỉ RAM, VN +07:00 và
monotonic time, nguồn/config/harness hashes. Tiền đến từ wallet_ledger và
v2_passive_credit đã commit, không event/client response. Capture loại opening
receipts, dùng bounded exclusion sets để bắt late/backdated commit, giữ wallet
balance chain, đọc task/service metadata đã commit, xuất cost theo source thật.
Passive credit tách khỏi wallet transfer. Không có công thức cap mới; dữ liệu
không persist (thường là AFK, requested wage, mức cap động) ghi null.

Writer chờ callback/backpressure; page128, pending16, tổng receipt200000 mặc định;
vượt bound/disk error làm fail rõ. Stop ngừng bot sockets/timers, drain producers,
scan/aggregate đối soát cuối và flush trước DB close. Abort có stop aborted=true;
resume cần server/run-id/file mới, không append. Source/config/harness overhead
counters có trong stream/stdout. CPU process qua await có chồng production work,
không phải attribution độc lập hoặc chứng nhận performance.

CLI có đúng smoke/soak/CCU và các lựa chọn comparison: server-root, v2, seed,
run-id, warmup-seconds, minutes. Warmup loại khỏi ledger/tick/CPU measurement.
Tick samples lấy từ ring sim_tick_ms có sẵn, không reset; mất sample thì fail.
Bot seed không thay production random task seed, được ghi rõ trong run detail.

## G1 — test và BASE red

```sh
timeout 1200 bash -c 'cd server && node --test --test-concurrency=1 test/i1g_*.test.js'
```

Final: **12 PASS, 0 FAIL, 0 SKIP/TODO**, `G1.tap`. Gồm committed wallet/passive,
retry/refusal/rollback/concurrent replay; schema roundtrip và forged money/cost
rejection; backdated/zero-cap receipts; bounded slow writer/flush/disk failure;
disabled/import inertness; thật G2 wage metadata; thật G11 hai phía và passive;
own-server feature discovery/auth; v2-off loader trap; warmup/abort/output reuse.

Test G11 dùng provider fixture chỉ trong test để đi qua authority/transaction
G11 thật; executable không cài provider thay thế. Clock fixture của test G2
không được dùng trong runner, nơi controls chạy theo elapsed wall time thật.

Chỉ copy test mới vào BASE, không overlay implementation. Cùng command thất
bại vì thiếu `server/bots/v2_scenarios.mjs` ở cả hai test file, không phải thiếu
test. Bằng chứng `G1_BASE_red.tap`; lặp lại trên detached BASE worktree có Git
metadata: `G1_BASE_worktree_red.tap`. BASE chỉ có hai test mới untracked và links
tới dependency đã có; không sửa tracked source.

## G2 — smoke thật và receipt không rỗng

```sh
timeout 900 node server/bots/v2_scenarios.mjs --smoke --actors 8 --seconds 120 --out /work/evidence/i1g/bots.jsonl
```

Exit0; **8 connected, 21 discovered features, 81 HTTP actions, 8776 snapshots,
0 server/bot/decode/connect errors, 0 timers after stop**. JSONL112 dòng, tám
reconciliation PASS, final nonaborted stop. Smoke ngắn có0 wallet/passive receipts;
không suy B1 economy coverage từ số0. `G2.log`, `G2.analysis.json`,
`G2.validation.json` xác nhận schema, sums và hash harness khớp nguồn cuối.

Source projection SHA-256
`54b08cfcbcd184bc7cb8d38db0336ddb6c2a4efab992fe5c3aa04bd73b9537d9`, config
`fee8858f621dd54881e58c3c9162bade77e18700c1ee1a7a3332c474e49fb8b9`.
baseHash trong log là HEAD lúc chạy (`bc8d36b`); sourceHash/harnessHash ghi byte
thật cả khi có uncommitted implementation. Các commit docs sau không đổi nguồn.

Functional run8×310s trên đúng harness cuối: **8 committed wages, net120668đ,
8 replay responses, 191 HTTP actions, 24012 snapshots, 0 errors/timers**, tám
balance reconciliations PASS (`constructive_final.*`). Chỉ ledger được cộng tiền.
Run này trả lương thật cho nghe_si/sua_xe/tra_da/phu_bep, không tăng tốc clock.
Hai development run trước có7 wages (105196/105530đ); số khác nhau do production
task seeds/time thật, không coi là deterministic economy benchmark.

Lượt development310s đầu dừng ở~282s với `internal_failure`, stop aborted=true,
0 server errors và reconciliation PASS nhưng không có wage receipt. Giữ nguyên
`constructive_310s.*`; không xác định chắc nguyên nhân từ log cũ. Sau đó thêm
controller shape guards, bounded phase error codes, array validation và shutdown
ordering. Ba lượt310s tiếp theo hoàn tất; không gán nguyên nhân lỗi cũ cho một
producer hoặc tuyên bố host soak ổn định từ các lượt ngắn này.

## Off proof và diagnostics

V2 unset/0: hai BASE boot và final boot qua helper inventory thật. Mỗi flag khớp
**116 routes, 5 admin routes, 51 timers, 65 subscriber callbacks/19 event types**;
HTTP bodies và seeded legacy WS action bytes bằng nhau. Chỉ chuẩn hóa
PONG.serverTime byte5..12, vì đúng các byte đó khác giữa hai BASE runs; không
chuẩn hóa ngẫu nhiên khác. `off_base1/`, `off_base2/`, `off_final/`,
`off_baseline_differences.json`, `off_comparison.json`.

Ngoài loader trap, final harness đã chạy `--server-root /work/base-I1g --v2 0`
với1 actor/2s/warmup1s/tick-report trên detached BASE:0 HTTP v2,0 errors,
features=[], sạch timers/reconciliation (`off_base_local.*`). Đây là kiểm interface,
không phải I1_PRE thật hoặc 500-CCU perf measurement.

`timeout 120 node tools/waterbfs.mjs`:5/5 điểm tới được (`waterbfs.txt`). Không
chạy world diag/tour/browser vì job không đổi world, assets none và No browser.
Brand tool toàn repo có hai finding sẵn có tại horizon_data/profile; changed-file
findings0 (`brand_all.json`, `brand_changed.json`).

Hai full-suite commands bắt buộc đã chạy tuần tự:

```sh
timeout 2700 node /work/attach/I1g-in/suites.mjs /work/base-I1g /work/evidence/i1g/base
timeout 2700 node /work/attach/I1g-in/suites.mjs /work/repo /work/evidence/i1g/final
```

Cả hai FAIL trước test do depth guard tại
`tests/fixtures/gfx_xb3/design/XD1/data` (`base_suites.log`, `final_suites.log`).
Không có full-suite pass hoặc đầy đủ name parity. Supplemental recursive runner
ngoài repo có no-browser preload, không thay gate; server BASE/final đều hết
1200s. TAP outcome records (gồm nested parents) BASE434ok/1fail/3skip, final
432ok/2fail/3skip;437 tên chung, một BASE-only do interruption. G9r migration240
pin thất bại ở cả hai vì migrations241/242 đã tồn tại. Final còn một observed
failure mới ở core_session:122 (`active` thay vì `limbo`), không gọi là inherited;
cần giữ đỏ và kiểm targeted riêng. `server_name_comparison.json` giữ từng tên.
Client supplemental đang được thu tuần tự; kết quả cuối sẽ cập nhật trước commit
chốt. Lượt client khởi động sớm đã dừng để giữ serial diagnostics; log interruption
được giữ, không đếm là completed suite.

## Handoff, giới hạn và việc còn lại

Handoff docs có schema/sample/parser/B1 reconciliation, exact host commands và
ABBA≥5 blocks, dùng cùng final harness trên I1_PRE/final, warmup nhất quán và
run/file riêng. Không invented p99 threshold; so off regression với BASE spread.
200×2h, 500CCU envelope, ≥5ABBA pairs **NOT RUN trong hộp**; là I1soak HOST work.

Positive live coverage còn thiếu: port/transport geometry, mixed tour, fishing,
u18/group/ownership/passive/shop acquisition và G11 paid transactions. Harness
chỉ quote/refusal khi không có điều kiện thật. I1b gaps giữ nguyên: G4 foodProofs
và unpaid real-customer order seam; G5 potholeRadiusM/loadingDurationS và ride
quality1; G6 repair/photo/tour factories; catalog query budget+160. Không tự seed
wallet, tạo proof/provider hoặc chỉnh economy để lấy giao dịch.

Không có owner-number question mới. Orchestrator cần cập nhật manifest/runner
attachment đúng phạm vi, xử lý observed suite failure và upstream ports, log
`I1_PRE <sha>` tại first I1 merge, chạy
`jobs-out/SPECCHK_I1/refresh_dispatch.py` với outer timeout trước I1e dispatch và
release held I1soak sau I1g merge. H1/H3/B1 chờ I1e/g/h; B1 thêm host soak. Public
activation vẫn chờ V2GATE; không sửa BACKLOG/release checklist ngoài allowlist.

STATUS: PARTIAL: input checksum và full-suite gates FAIL; observed new supplemental failure và live B1 coverage/host soak chưa khép.
