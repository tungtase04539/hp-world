# LTSTADROOF — local W-stand roof fade

Ngày 2026-11-14; nhánh `mac/LTSTADROOF`; native Darwin arm64. BASE ghim duy nhất: `2e6d367af19ee48d01a52abe4758492ed0f072f9`. Không dùng ref noibo cục bộ. E = `/Users/macstudio/hp-world-work/jobs-out/LTSTADROOF`. Báo cáo trong repo và E có cùng byte ở bản cuối.

Không phát hành runtime fade: gate A4 thất bại 8/8. Camera của các view bắt buộc nằm **ngoài ring mái 3.22–4.64 m**, nên hợp đồng UNDER bắt buộc giữ mái nguyên. Đồng thời, dưới protocol ray FUF, bỏ toàn bộ shell mái cũng **không tăng một mẫu pitch nào**. Điều kiện pitchFrac >= 2 × BASE không thể đạt bằng roof-only fade với các camera này.

Đã dựng candidate và regression thật, chứng minh đỏ trên BASE rồi xanh 10/10 plain và 27/27 preload cùng camera/seating cũ. Theo stop rule “Verified changes only; rejected patch external, no red tests”, candidate runtime/test được lưu ngoài repo ở `E/rejected/` và `E/rejected-candidate.patch`, sau đó phục hồi `stand_seat.js` nguyên byte BASE. Commit giao nộp chỉ có ba script QA và báo cáo. Feature/Provides runtime không được sản xuất; NO-GO không được gọi là hoàn tất feature.

## Quyết định A4 và bằng chứng hình học

Đã áp dụng ngưỡng 14/11 10:20 thay cho .20 cũ: mỗi view phải có pitchFrac >= max(.9 × A0 ceiling, 2 × BASE), roofFrac <= .05. Ceiling chỉ là QA/diagnostic; không được dùng để dừng trước candidate hoặc làm assertion runtime/test. Đã đi tiếp từ A0 qua candidate và native A4, rồi compare exit 1 đúng gate.

Mái chỉ có 12 tam giác shell: hai top, tám side và hai underside. Classifier độc lập kiểm **cả ba đỉnh**, plane y0/y1 hoặc cạnh ring và hình học thật; 0 column/truss/mast/seat/rail được đánh dấu. T3 có năm mesh: concrete 7,887 tri, flat 284 tri (12 shell), rail 224, seats 6,480, lamps 24. Mask đầy đủ nằm trong từng JSON view.

Camera y=15.79, shell y=[16.14,16.36], pitch y=2. Tia có giao pitch ở phía trước phải có dy<0. Tia đó không thể đi từ y=15.79 lên bất kỳ shell point nào có y>=16.14. Vì vậy skip riêng shell không thể mở thêm pitch. `E/roof-proof.json` kiểm đủ tám view: **0 pitch ray có roof blocker**; pitch opaque = ceiling khi bỏ cả mái = ceiling khi bỏ patch cho phép. Giữ nguyên tất cả blocker khác; không dùng opacity một phần hay ablation để nghiệm thu.

Số ceiling được cung cấp (.102/.171 T3, .144/.179 T1) không tái lập dưới full-hit-stack protocol bắt buộc. Không thay chúng bằng một oracle lỏng hơn hoặc bỏ blocker khác. Bảng dưới ghi số thực đo, không tính ceiling là bằng chứng fade đạt.

| View | BASE pitch | A0 roof-only ceiling | Pitch bắt buộc | Candidate pitch | Candidate roof | Native ID cells lệch | A4 |
|---|---:|---:|---:|---:|---:|---:|---|
| T3 pc centre | 0.049479 | 0.049479 | 0.098958 | 0.049479 | 0.107639 | 1 | FAIL |
| T3 pc column | 0.055122 | 0.055122 | 0.110243 | 0.055122 | 0.114583 | 0 | FAIL |
| T3 phone centre | 0.094618 | 0.094618 | 0.189236 | 0.094618 | 0.111111 | 4 | FAIL |
| T3 phone column | 0.090278 | 0.090278 | 0.180556 | 0.090278 | 0.114149 | 2 | FAIL |
| T1 pc centre | 0.092014 | 0.092014 | 0.184028 | 0.092014 | 0.107639 | 0 | FAIL |
| T1 pc column | 0.063802 | 0.063802 | 0.127604 | 0.063802 | 0.115017 | 0 | FAIL |
| T1 phone centre | 0.132812 | 0.132812 | 0.265625 | 0.132812 | 0.111111 | 2 | FAIL |
| T1 phone column | 0.105035 | 0.105035 | 0.210069 | 0.105035 | 0.114149 | 2 | FAIL |

Camera world/projection matrices BASE/candidate bằng byte ở cả 8/8 view. Center camera cách ring 4.6331–4.6357 m; column camera cách 3.2216 m, vượt xa hysteresis tối đa .15 m. Không nới ring, không đổi pose/y, camera, frustum, dist13, pitch.34 hay blocker khác để kích hoạt fade.

## Native protocol và giới hạn

Một browser giữ gpulock; own loopback static + game server dùng cổng 0; bốn context tuần tự T3/T1 × PC/phone. Renderer thật: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`, có `__hp.tier`, `__hp.gpu`, viewport và DPR trong từng JSON. PC1920×1080; phone390×844/DPR3/touch/mobile UA, PNG1170×2532. Không suy tier từ touch.

Chỉ teleport tới (626.5,739.7), sau đó đi/climb bằng input và production physics, ngồi bằng interaction thật, kéo pointer hướng vào pitch. Seed 0x5a17, weather clear, time .4, traffic off, perfstatic; lượt cuối cố định dt1/30 và freeze clock **sau** input. Không sửa pose/frustum cho số đo. Lượt bootstrap đầu thiếu link dependency `ws` của baseline (exit1; base-qa-initial-deps.log); chỉ thêm symlink tới dependency đã cài sẵn rồi chạy lại, không fetch/install. A0 đầy đủ đầu tiên hoàn tất trước runtime edits. A0 preliminary không cố định dt được giữ riêng ở `base-preliminary*`; bảng quyết định dùng `base/` và `base.json`. Cả BASE và candidate boot đủ bốn profile, mỗi view dùng 64×36 NDC cell-centre rays, tổng2304, actual sorted stadium+avatar hits và pitch way242712123.

`base/T*-*.json` và `head/T*-*.json` lưu hit stack, face/mask, threshold/coverage/discarded, pose, matrices, hashes, PNG. Mọi marked/discarded sample native candidate đều bằng 0 vì camera ngoài ring. `head.json.ok=true` chỉ chứng minh runner hoàn tất; `head.json.accepted=false` và `compare.json.ok=false` mới là kết quả gate. Không gọi inactive screenshot là native proof của shader fade.

Native depth/ID pass 64×36 giữ nguyên camera/projection, solid blocker protocol và production roof discard. Có các lệch cell 0–4/view như bảng; raw IDs và từng cell giữ trong JSON. **Chưa chứng nhận exact native depth/ID parity**, không có tolerance waiver; BASE depth/ID counterpart chưa chạy. Các PNG SHA BASE/candidate đều khác; không chứng nhận RGBA0 hay dùng chúng làm A5 pass. `native-image-comparison.json` giữ kết quả hash; chưa có matched BASE/BASE control.

Node A1 được kiểm bằng camera thật loại PerspectiveCamera đặt **trong** ring fixture, khác camera ngoài ring của route A2; không tráo hai điều kiện này. Native cutout khi UNDER thật, shadow day/night/T0, A5 ngoài sân/secondary client và A6 chưa được nghiệm thu.

## Candidate không giao nộp

Factory có private shell attribute, geometry/material/depth/distance views, stable world Bayer4×4 dither, core8m/rim8..12m, tuyến fade/reversal .30s, exact endpoints. `stand_seat.init` cấp row/slot thật và hook camera, giữ pose/y. Hard exits restore originals; standing ease; private resources chỉ cache theo publication và không traverse/clone/recompile ở warm update. Source không được sửa ngoài WRITE_SET.

Plain10/0/0 kiểm core<=.01 sau .35s, ngoài12m opaque, 30/60/120Hz/irregular/nonfinite dt, reversal, T0–T3, ring/height/solid-band edges, lower/E/NW/SE/bench/standing/mount/drone/occlude-off/interior/teleport/respawn/module loss, late slabs, worker/cache hydration và local fallback, whole-face mask/exclusion, byte/index order/count, restoration, camera/world isolation, warm identities và20 init/dispose. Đây là Node checks, không phải GPU/performance chứng nhận.

BASE named test nhập **existing stand_seat**, không import factory bị thiếu. `base-red.log`: exit1, tests1/pass0/fail1/skip0, đúng assertion `LTSTADROOF core coverage expected <=0.01, got 1`; không import/syntax/timeout red. `final-plain.log`:10/0/0; `final-preload.log`:27/0/0; existing BASE camera/seating control17/0/0 (`base-existing.log`). Regression/candidate cuối đã được lưu ngoài repo, không để test đỏ trong delivery.

SHA-256 candidate cuối:

- `js/ui/stand_seat.js`: `e08ae7edc7b1e3a54e042ab2a29bb4986618666b3bdff1d26a9e543d127f916b`.
- `js/ui/stand_roof_fade.js`: `0761cad5312ad03619bdd73bc416c76ac24bdb658692cc1d7ddd87047ee57c88`.
- `tests/ltstadroof_fade.test.mjs`: `69997a8a89f679cd1a4041b051d877147933a40e1834c414d89d8fb2ec130850`.

Patch SHA-256: `7874ffdb2cbe06cfdb3491cdc6382f79bb28c991e4d87a83f8eb57d9a70acfb7`. Apply trên BASE sẽ khôi phục đúng candidate và regression để review. Không giữ draft làm source acceptance. Không có commit runtime chưa nghiệm thu. Trước lượt native có ba vòng Node verify→correct (hai sửa scaffold fixture, một sửa import DOM-less); giới hạn hai vòng nếu tính mọi Node iteration không đạt. Không tiếp tục sửa runtime sau native gate FAIL; self-review ghi hạn chế này, không miễn trừ để GO.

## Lệnh và gate

Mọi lệnh dài dùng `node E/deadline.mjs <seconds> ...`, kẹp deadline toàn job; test_select luôn timeout>=5400s. Các lệnh thực tế (đường dẫn đầy đủ và stdout ở E):

| Gate/lệnh | Exit/kết quả | Evidence |
|---|---|---|
| `run.mjs --phase base --repo E/baseline-tree --out E` (900s) | 0; contracts11/11, view8/8 | base.json, base-qa.log, source-census.txt |
| BASE named `node --test --test-concurrency=1 --test-name-pattern '^LTSTADROOF seated W roof core becomes clear$' tests/ltstadroof_fade.test.mjs` (300s) | 1 intended, 1/0/1/0 | base-red.log |
| `node --test --test-concurrency=1 tests/ltstadroof_fade.test.mjs` (300s) | 0,10/0/0 | final-plain.log |
| preload new+ltstadbfu_cam+ltstadb_seat (480s) | 0,27/0/0 | final-preload.log |
| preload old camera+seat on BASE (480s) | 0,17/0/0 | base-existing.log |
| `run.mjs --phase head --repo . --out E` (2400s) | 0 collection, acceptance false0/8 | head.json, head-qa.log |
| `run.mjs --phase compare --base 2e6d367... --out E` (180s) | **1**, A4 failed8/8 | compare.json, compare.log |
| `run.mjs --phase diag --repo . --out E` (600s), after runtime rollback | 0; full0/lite0, Metal,0 JS errors | diag.json, diag-run.log, diag-{full,lite}.log, diag-launch.jsonl |
| `HPW_DEBUG_DIR=E node tools/waterbfs.mjs` (300s) | 0,5 destinations | waterbfs.log, water_debug.png |
| `node tools/ci_brand_grep.mjs` (300s) | 0 | brand.log |
| syntax each retained/changed JS/MJS (60s each), diff-check (180s) | 0;3 scripts + diff-check | syntax.log, diff-check.log |
| selected regression pinned BASE, full suite never run | 1;881 pass,5 base/env fail,0 new fail | selection.json, test-select.log |

REQUIRES source11/11 trên BASE; attached review confirms FUF merged and prior owner decision. `REQUIRES_LOG` is dispatcher-owned: không đọc/tự tạo final_gate.log. `CLAUDE.md`, phần KNOWLEDGE liên quan, LTSTADa/b/bFU reports và toàn bộ FUF inputs đã đọc; SHA input và source contracts lưu ở base.json. Hai primer selector cùng SHA-256 `b787c706c256b349470c836de819baa09b98d29c7464513dee1170555298c01a`. Pinned asset source lấy từ js/assets.js hiện tại; static fallback chỉ đọc Git blobs cục bộ với GIT_NO_LAZY_FETCH=1, không tải về. Asset bytes/hash ghi `asset-cache.jsonl`.

A0 native/data PASS; A1 Node candidate PASS nhưng rejected; A2/A4 required framing FAIL; Native active-fade lifecycle/shadows NOT RUN; A5 matched outside RGBA0/BASE-BASE/second-client/moto/quantized network gates NOT RUN; A6 paired600-frame timing/calls/tris/shadow/memory/program gates NOT RUN. Dừng candidate sau gate FAIL; không tính Node lifecycle20 lần thành GPU memory proof, không averaging/threshold waiver và không báo performance GO.

## Selected regression

Candidate selection trước rollback: full=false,431 paths (`selection-candidate.json`); không gọi đó là final delivery run. Final selection chỉ ba QA script + report. Không chạy full suite, không dùng handpicked substitute. Final selection full=false,71/1775 paths; một file Darwin quarantine không chạy nên footer files=70. Thời gian wrapper5400s, có chờ1ms lấy test slot; slot wait không là lý do NO-GO. Các skip7 là existing tests; regression mới candidate không skip. Existing selected browser harness chạy headless như selector chọn.

```text
TEST_SELECT pass=881 fail=5 files=70 ms=823266 skip=7
TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs (tools/qa/gfx/xb10_watchdog.mjs đọc /proc (macOS không có) ⇒ không giết con 'node -e while(true) {}' detached; 6 bản làm load Mac 115 lúc 22:50 13/11 (§8e #111), fixed by WDMAC) — base/env, laptop CI chạy lại trên Linux
```

Năm case fail đều tái lập trên pinned BASE,0 new failures; `failure-comparison.json` ghim đúng case/site/error và source-context finding sets. Không sửa test/pin/tool read-only.

| File/site | Fail | BASE evidence | Classification |
|---|---:|---|---|
| tests/v2/i1e_activation.test.mjs:153 | 1 | base-env-i1e.log, exit1; same ENOENT scandir /proc at i1_boot_smoke.mjs:285 | base/env |
| tests/pages/build_pages.test.mjs:175,449 | 2 | base-env-selected.log, exit1; same45 source-context findings in each failing case | base/env |
| tests/tools/tsport_test_select.test.mjs:136,157 | 2 | base-env-selected.log, exit1; same job-id regex mismatch and null.slot site | base/env |

I1e Linux cleanup fixture treo sau lỗi /proc. Đã xác minh ancestry tới own shell61493, PID generation/start/cwd, rồi dừng **chỉ hai detached interval descendant**79467/79466. Test/selector parents tự kết thúc/tiếp tục; không dừng selector hay bỏ test. Refuse PID78487 khi không còn live cwd. BASE replay dùng cùng cleanup hữu hạn sau đúng case FAIL, cũng exit1 và chỉ dừng hai own fixture descendants. Logs `owned-process-census.json`, `selected-fixture-cleanup.json`, `base-env-i1e-cleanup.json` giữ proof. Những PID này không được chọn theo tên/command/port/base SHA.

Hai Pages case dùng dry-run và `tests/pages/stub_wrangler.mjs`, không dùng tài khoản Cloudflare, không gọi Wrangler thật/deploy. Các câu nhắc login trong failure text là fixture output, không phải việc agent đăng nhập hay yêu cầu credentials.


## Scope, cleanup và Provides

Chỉ ba file `tools/qa/ltstadroof/{run,browser,static}.mjs` và báo cáo được giữ để commit; `stand_seat.js` phải bằng byte BASE. Không có incidental ngoài WRITE_SET; KNOWLEDGE/main/footprints/lm/shared/net/server/assets/existing tests/pins giữ nguyên. Activities tabs, Board host API v1, fishing/kite split giữ nguyên. Ownership rule do dispatch cấp: LTSTADROOF chỉ stand_seat/factory, LINHSEATFU main/bench; không chạm overlap, không chạy agent con.

Provides runtime/factory và named test: **NOT PRODUCED in delivery**, intentional rollback after A4 FAIL. Chỉ candidate external từng có đủ ba Provides; không gọi QA-only delivery là GO.

Browser/static/game servers do runner own, finally đóng; `owned-processes-live.json` ghi9 PID/start/cwd descendant của own runner, tất cả trong worktree/E. Baseline worktree và hai dependency symlink đã gỡ (baseline-remove.log exit0, baseline-cleanup.json); cleanup-final.json xác nhận không còn own QA/test/server/browser process,9 tracked native PID đã kết thúc. Không đụng các agent/tool control process có trước dispatch. Không kill theo tên/port, không giải phóng cổng hay xóa temp của job khác.

Lượt waterbfs đầu ghi mặc định shared tmp của tool, một lỗi cấu hình output ban đầu ngoài E; không xóa/đụng lại artifact chia sẻ đó. Lượt quyết định đã ghi E qua HPW_DEBUG_DIR, và wrapper cuối kẹp TMPDIR=E/tmp cùng HPW_DEBUG_DIR=E cho mọi child. Không sửa tool read-only để chuyển output.

Source freeze cuối: `E/final-source-hashes.json`; reports được so byte sau mọi cập nhật. Không push/deploy/release/install/download/paid API; không sudo, secrets/auth homes hoặc child agents. Commit chỉ nhánh riêng với trailer yêu cầu; SHA delivery cuối ở `E/commits.json`.

## LTSTADROOF (2026-11-14)

Khi camera thấp hơn mái nhưng cao hơn mặt sân, roof-only fade chỉ mở phần tia nhìn lên, không thể tăng pitch y=2 theo ray protocol này. Luôn đo full hit stacks và membership camera vào ring trước khi biến ceiling thành gate; y15.79 riêng lẻ không chứng minh UNDER. Hợp đồng “camera inside ring” và view mặc định phải cùng khả thi; không dùng bỏ whole flat bucket hoặc retune camera để che xung đột. Lesson đặt trong report vì KNOWLEDGE.md read-only.

STATUS: NO-GO: A4 failed8/8; required cameras outside roof ring and shell-only removal cannot double BASE pitchFrac
