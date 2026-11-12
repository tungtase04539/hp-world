# I1CAT — giao_hang và lỗi gốc của harness

Ngày 2026-11-13, native Apple Silicon macOS; GPU=0. Nhánh `mac/I1CAT`.

- BASE ghim: `f834b6a15c7fbc7eaadc3244f4fbf4fa853581d2`.
- Commit mã đã kiểm: `25e4044106b7cf16c7bf0695e37f8c9424d269f7`. Báo cáo được commit riêng sau commit này.
- Source SHA-256: `c2d8939616049b0285111d18d8ef88ded8acaa0856817db1d96ef6a0b8152550`.
- Harness SHA-256: `55011f45c6449e874dee8f1633866c4faf507e9f3568f1463b409b9d318147a0`.
- Bằng chứng: `/Users/macstudio/hp-world-work/jobs-out/I1CAT`. `final_source_audit.json` xác nhận cả ba lượt nghiệm thu dùng đúng source/harness hiện tại, trường JSONL `baseHash` là HEAD của cây đích lúc chạy; các lượt cuối là commit mã, corpus BASE luôn dùng SHA ghim riêng.

## Nguyên nhân và thay đổi

BASE `js/shared/v2/jobs/transport/giao_hang.js:181-190` gọi `planRoute` cho từng front rồi từng cửa sổ O(N²). Mỗi lần dựng lại network trong `route.js:11`; `server/src/game/jobs4/offers.js:45` chạy các makeTask đồng bộ trong transaction. Khi không có cửa sổ hợp ca, không lưu offer nên các catalog tiếp theo lặp lại toàn bộ chi phí. Repro thực vẫn là `no_route_in_shift`.

`giao_hang.js:182` nay tạo một oracle khoảng cách cho mỗi makeTask: một network với start và toàn bộ front đủ điều kiện; Dijkstra một-đến-tất-cả theo nguồn, tối đa 95 nguồn. Không cache qua lời gọi, deadline sản phẩm, randomness mới hay mã từ chối mới. Ranking, nearest-neighbour, tổng chiều dài, ETA/minimum giữ phép so sánh gốc. So sánh sát nhau tương đối 1e-9 quay về planner gốc. Mỗi access được kiểm lại với epsilon của số anchor gốc (2 hoặc count+1); graph null/bất đồng quay về đường gốc. Các split có thể tạo junction mới cũng quay về đường gốc. Bound thẳng theo tam giác chỉ bỏ cửa sổ khi chắc chắn bất khả thi; test khẳng định routeEta đơn điệu.

`giao_hang.js:230` vẫn gọi planner gốc cho cửa sổ có thể phát hành; route/legs/points, thứ tự, chiều dài, ETA/minimum, parcel/rack và task công bố được dựng bằng kết quả gốc. Hàm planRoute, score và validate không đổi. Không sửa `server/src/**`, `js/v2/solo/**`, content hay i18n baseline.

## Corpus, ngân sách và tương đương

`tools/i1cat/giao_hang_golden.mjs --root <tree> --out <json> [--jobs 4]` dùng child processes. Lượt BASE `--jobs 8`, `dl 1200`, detached worktree/EXIT trap, exit 0. Các nhóm được nêu trong đề cộng thành 65 vị trí; bổ sung 7 control xác định (gồm (126,119), sáu access +4 m) để đủ 72. Có 12 access chính xác theo sorted-id stride, 3 điểm lệch 1–3 m và grid 7×7 snap qua nearestTransportAccess, lệch ≤4 m. 72 × 4 rank/carrier × 2 seed = 576 ca. Fixture chỉ giữ inputs/hash/code; timings ở E.

| Đo makeTask (ms) | BASE | Cuối |
|---|---:|---:|
| Repro (-870.23,119.39), walk/hoc_viec, seed 1 | 18749.346 | 23.001 |
| Max 576 ca | 21951.132 | 30.629 |

576/576 hash SHA-256 của JSON.stringify(result) và codes bằng BASE. Golden ở `tests/v2/fixtures/i1cat/giao_hang_golden.json`; dữ liệu thô `corpus_base.json`, `corpus_final.json`, `corpus_summary.json`. Budget worker_thread có watchdog 5000 ms, kiểm `no_route_in_shift` và ≤1500 ms, cộng ba ca BASE chậm nhất khác repro. Các test còn kiểm epsilon, no-path có hướng, duplicate accesses, junction và ETA đơn điệu. Cả plain Node lẫn register đều đạt.

Sweep dựng đúng 20 ordinary plugin như composition I1, không boot server; mọi rank/kind hợp lệ, cùng vị trí và hai seed. BASE tái sử dụng 576 timing giao_hang từ A1. 11.088/11.088 hash/codes bằng nhau; mỗi job max ≤250 ms. `sweep_base_hashed.json`, `sweep_final.json`, `sweep_summary.json` giữ đầy đủ case/position.

| Job | Ca | BASE max / p99 ms | Cuối max / p99 ms |
|---|---:|---:|---:|
| ban_hang_cho | 576 | 1.577 / 0.577 | 0.890 / 0.311 |
| banh_da_cua | 576 | 2.538 / 2.087 | 1.704 / 1.277 |
| banh_mi_que | 576 | 6.301 / 3.915 | 3.412 / 2.886 |
| boc_xep | 576 | 1.090 / 0.303 | 0.602 / 0.127 |
| ca_phe | 576 | 5.749 / 5.138 | 4.641 / 4.288 |
| chup_anh | 576 | 1.234 / 0.382 | 1.083 / 0.327 |
| giao_hang | 576 | 21951.132 / 21221.273 | 30.629 / 26.466 |
| hoa_tieu | 576 | 0.893 / 0.307 | 0.780 / 0.219 |
| huong_dan | 576 | 1.837 / 0.545 | 1.055 / 0.381 |
| lai_cau | 576 | 0.594 / 0.494 | 0.563 / 0.153 |
| nem_cua_be | 576 | 5.156 / 3.689 | 3.036 / 2.790 |
| nghe_si | 576 | 0.725 / 0.362 | 0.650 / 0.214 |
| ngu_dan_song | 576 | 3.658 / 0.885 | 2.414 / 0.537 |
| phu_bep | 576 | 1.792 / 1.495 | 1.894 / 1.357 |
| sua_xe | 576 | 0.570 / 0.451 | 0.556 / 0.226 |
| taxi | 432 | 0.311 / 0.178 | 0.105 / 0.101 |
| tho_han | 576 | 0.631 / 0.176 | 0.451 / 0.086 |
| tra_da | 576 | 0.878 / 0.580 | 0.552 / 0.315 |
| xe_om | 432 | 0.745 / 0.564 | 0.653 / 0.221 |
| xe_tai | 432 | 0.483 / 0.382 | 0.303 / 0.117 |

## Harness và capture proof

`server/bots/v2_scenarios.mjs:643-680,786-817` giữ codes `i1g_*`, thêm `.detail`; CLI ghi `{ok:false,error,detail}` và `<out>.error.json` qua `wx`, mode 0600 sau admission. Tham số/output bị từ chối trước khi run bắt đầu vẫn có .detail và không tạo file, theo contract NX152. Detail có `phase`, `origin` (harness/server_worker), `name`, `code` (kể cả cause.code), `message` ≤160 ký tự, `route` chỉ path, `method`, `status` (null khi chưa có response), `requestSeq`, `elapsedMs`, `workerCommand`; trường chưa biết là null. UUID, hex ≥16, JWT/base64url ≥20, Bearer, URL/host:port và absolute paths được che. Không spread request/response/exception, không log body/ID/token; JSON parse errors không chép body vào message. Worker IPC dùng cùng sanitizer. Lỗi đầu luôn thắng, lỗi dọn dẹp nằm ở `detail.cleanup`. `input.fetch` chỉ dành cho API programmatic; mặc định globalThis.fetch. Schema/parser, CLI flags, timeout 15 s giữ nguyên.

`server/test/i1cat_harness_error.test.js` có 7 ca: admission không tạo file khi bị từ chối; 2 actor thật với TimeoutError giả chứa JWT/UUID/URL; CLI shape; sanitizer; lỗi cleanup sau lỗi chính; body JSON lỗi; worker IPC/CLI thật, kể cả message giống token. Đều đạt plain Node và với --import; register tự nạp ở statement đầu, các module repo chỉ được import động sau đó. `docs/v2/I1_BOTS.md` giữ marker `I1_B1_HANDOFF_V1` và thêm sidecar contract.

A5 sao chép server/js/content vào cây tạm, symlink node_modules, chỉ thêm await 20 s một dòng ở GET /v1/jobs4 trong bản sao. FINAL CLI exit 1, `internal_catalog`, `TimeoutError`, GET `/v1/jobs4`, status null, sidecar có mode 0600 và secret scan sạch. `capture_proof/check.exit=0`; không sửa route của W.

## Functional gate và đối soát

Mỗi dòng ở ba lượt sau đã qua parseV2BotLine. Tất cả exit 0, ok=true, aborted=false, serverErrors/botErrors/decodeErrors/connectFailures=0, đủ actor kết nối, reconciliation.ok=true, timersAfterStop=0, không có bất kỳ HTTP 5xx. Tick là phép đo chức năng trên host chia sẻ, không yêu cầu host yên.

| Run | Actor / seed | Dòng parse | Catalog / accept / finish / quote | giao_hang available; refusals | Tick max ms |
|---|---:|---:|---:|---|---:|
| rep100_release | 100 / 101 | 409 | 100 / 100 / 0 / 60 | 53; initial_context_required=47 | 0.000 |
| gate200_release | 200 / 101 | 3483 | 600 / 600 / 800 / 240 | 361; initial_context_required=226, no_route_in_shift=13 | 14.870 |
| gate200b_release | 200 / 202 | 3475 | 600 / 600 / 800 / 240 | 360; initial_context_required=227, no_route_in_shift=13 | 18.022 |

Các run rep100/gate200/gate200b và *_final trước rà soát cũng được giữ trong intermediate_evidence.tar.gz hoặc các file gốc, cùng kết quả chức năng đạt. `priority.txt`: I1CAT có trong crit_ids, nice 0 trước A1 và A6; chỉ đọc, không renice. Không push, deploy, restart máy chủ có sẵn, install, download hay API trả phí. Regression deploy_pages dùng --dry-run/stub_wrangler, không tài khoản Cloudflare.

## A0–A8 và regression

| Gate | Kết quả / exit | Bằng chứng |
|---|---|---|
| A0 | PASS, 9 kiểm source/absence trên BASE | requires.json; CLAUDE.md và phần KNOWLEDGE liên quan đã đọc; không đọc/sinh final_gate.log |
| A1 | PASS, 0; repro BASE ≥5000 ms, no_route_in_shift | golden_base.exit; corpus_base.json |
| A2 đỏ | PASS theo kỳ vọng, exit 1 | base_red_budget.tap: đúng thông điệp watchdog; base_red_harness.tap: Missing expected rejection. base_red_latest_* xác nhận lại, không SyntaxError/skip làm nguyên nhân đỏ |
| A2 cuối | PASS, 0 | final_delivery.tap (4/4), final_delivery_registered.tap (4/4), final_harness_release_plain.tap và final_harness_release_registered.tap (7/7 mỗi cách) |
| A3 | PASS, 0; hash/code bằng, ngân sách đạt | corpus_summary.json; sweep_summary.json |
| A4 | PASS, 0 | rep100_release.* và .summary.json |
| A5 | PASS; CLI 1 dự kiến, check 0 | capture_proof/ |
| A6 | PASS, cả hai 0 | gate200_release.*, gate200b_release.*, final_source_audit.json |
| A7 focused | PASS phần sở hữu; server 146/146, client có register 87 pass +1 inherited skip | regression_server.tap; regression_client_registered.tap |
| A7 plain client | base/env: cùng 20 lỗi thiếu bare three trên BASE/cuối; register xanh hai cây | client_env_comparison.json; base_client_*.tap |
| A7 i18n | 0 finding do I1CAT; raw exit 1 ở cả BASE/cuối với cùng 20 finding cũ | i18n_comparison.json; baseline giữ nguyên |
| A7 selector | toàn bộ 524 file, full=false; raw exit 1; lỗi BASE đã đối chiếu; native V8 có replay riêng | selection_final.json; selection_failure_comparison.json; test_select_final.* |
| A8 | PASS; WRITE_SET + incidental; Provides đủ; source scan NX118 sạch | scope_audit.json; diff_stat.txt; self_review.md |

Lượt selector serial đầu chạm outer deadline 2700 s trước khi hoàn tất. Log được giữ ở `test_select.stdout/stderr`; không gọi đó là một lượt hoàn chỉnh. Các lượt hoàn chỉnh chạy lại **cùng 524 file**, thêm `--concurrency 2`, vẫn trong deadline 2700 s và giữ serialOnly của primer; không chạy full suite. Fixture I1e /proc bị đỏ xong nhưng giữ detached child sống trên Mac: chỉ dọn đúng PID thuộc lượt chạy, kiểm lineage/cwd trong W, giữ nguyên assertion đỏ. Audit ở `selector_fixture_cleanup.json`, `selector_serial_stop.json`, `selector_serial_stopped.json`, `test_select_final_metadata.json`. BASE fixture được đặt trong W trước khi signal; không signal process của job khác.

```text
TEST_SELECT pass=5961 fail=40 files=524 ms=2019129 skip=18
```

Theo MAC TEST RULE, các failure khớp BASE dưới đây là base/env. Một abort native V8/Wasm được ghi riêng, không gọi đó là lỗi đã tái hiện trên BASE. Root/v2 replay có 194 test, 170 pass/24 fail; pages+i18n 61 test, 54 pass/7 fail; server replay 14 test, 12 pass/2 fail; replay bổ sung 9 test (6 pass/3 fail) và census 52 test (48 pass/4 fail). DOM snapshot có cùng assertion flag-off nhưng viewport thất bại thay đổi giữa các lượt BASE; giữ cả hai replay. Mọi failure JavaScript còn lại có đối chứng BASE. Riêng NX101: batch có Check failed: end > addr.; toàn bộ 16/16 assertion đạt khi chạy lại tuần tự trên candidate, bốn lượt BASE đều 16/16. Abort native không tái hiện trên BASE, nên không được mô tả là BASE-identical. Log native và replay được giữ. NX106 quan sát scratch của job khác trong os.tmpdir: controlled BASE dùng duy nhất scratch của I1CAT trong TMPDIR riêng tái hiện đúng assertion; test candidate không đổi đạt khi cô lập TMPDIR. Không đọc/xóa scratch của job khác. Không sửa/skip test cũ hoặc cập nhật baseline để làm xanh. `nx101_native_replay_summary.json`, `nx101_baseline_replays.tar.gz`, `nx106_race_summary.json` giữ cách phân loại và các counterexample.

- `server/test/i1a_economy.test.js` — base/env.
- `server/test/i1e_internal.test.js` — base/env.
- `server/test/nx101_revocation.test.js` — native V8 abort; candidate 16/16 and four BASE replays 16/16; crash not reproduced on BASE.
- `server/test/nx140_gateway_seq_fuzz.test.js` — base/env.
- `server/test/nx170_actor_gate.test.js` — base/env.
- `server/test/nx196_platform_gate.test.js` — base/env.
- `server/test/nx197_social_gate.test.js` — base/env.
- `server/test/nx203_safety_routes.test.js` — base/env.
- `tests/i18n/nx131_js_scan.test.mjs` — base/env.
- `tests/nx86_mackit_negative_fixture.test.mjs` — base/env.
- `tests/pages/build_pages.test.mjs` — shared-scratch race: isolated BASE control reproduces the assertion; unchanged final test passes with private TMPDIR.
- `tests/pages/glb_parts.test.mjs` — base/env.
- `tests/pages/nx83_release_fixture_lifetime.test.mjs` — base/env.
- `tests/v2/g16a_ingestion.test.mjs` — base/env.
- `tests/v2/i1e_activation.test.mjs` — base/env.
- `tests/v2/nx07_migration_scope.test.mjs` — base/env.
- `tests/v2/nx46_so_release_metadata.test.mjs` — base/env.
- `tests/v2/nx48_asset_manifest.test.mjs` — base/env.
- `tests/v2/nx75_migration_fixture_lifetime.test.mjs` — base/env.
- `tests/v2/nx76_phone_fixture_ownership.test.mjs` — base/env.

NX152 từng bắt được sidecar được tạo quá sớm khi tham số worker bị từ chối. `admission_before_fix.tap` giữ red; admission boundary đã được sửa và `final_admission_regression.tap` đạt 22/22. Lượt selector trước checkpoint còn có hai lỗi NX112 yêu cầu source khớp HEAD; không sửa test. `nx112_clean_checkpoint.tap` đạt 6/6 sau commit mã, và selector cuối chạy trên HEAD sạch. Các diagnostic trung gian được giữ nguyên hoặc lưu trong `intermediate_evidence.tar.gz`.

## Giới hạn còn lại

makeTask vẫn đồng bộ trong transaction. Chi phí tổng của 20 plugin theo CCU, SQL và những nhánh bắt buộc quay về planner gốc vẫn cần theo dõi trong I1soakM2. Corpus và hai soak chứng minh chức năng/ngân sách trên Mac này; không suy thành benchmark production PostgreSQL hay chứng nhận toàn bộ workflow tiền/nhóm/under-18. Controller giao_hang chưa có chuỗi handover constructive; availability/refusal được ghi từ catalog thật.

## I1CAT (2026-11-13)

Đừng lặp lại dựng network và tìm đường cho mọi phương án trong một phép chọn đồng bộ. Tách metric dùng một đồ thị theo lời gọi, giữ đường gốc làm nguồn task công bố và fallback ở biên số học/anchor. Giữ lỗi đầu cùng ngữ cảnh request trước cleanup; sanitize bằng allowlist trước IPC/file để việc đo tải không che mất nguyên nhân. KNOWLEDGE.md theo yêu cầu là read-only; bài học được lưu tại đây.

STATUS: GO
