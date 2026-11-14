# LTSTADFP2 — first-person stand camera

BASE ghim: `efcdc6b6ad5201ea861eec36a984c4438bb143a7`; nhánh `mac/LTSTADFP2`; Darwin arm64. E = `/Users/macstudio/hp-world-work/jobs-out/LTSTADFP2`.

`LTSTADFP2_DECIDED: REVERTED`, `MERGE_ADVICE: HOLD`. Không giao runtime camera chưa được nghiệm thu. Candidate và regression đã lưu tại `E/rejected/` và `E/rejected-candidate.patch`; `stand_seat.js` được phục hồi nguyên byte BASE, factory/test được gỡ khỏi delivery. Chỉ ba script QA và báo cáo nằm trong commit.

Gate bắt buộc thất bại vì bốn asset N1 nam/nữ full/lite không có sẵn trong checkout hoặc baseline: `assets/N1_Nam.glb`, `assets/N1_Nu.glb`, `assets_lite/N1_Nam.glb`, `assets_lite/N1_Nu.glb`. Pin hiện tại `ASSETS_SHA=0120be106238e95d8db230ce960061a1defa15ec`. Task cấm fetch/extraction/install/download. Không dùng nhánh asset, cache của job khác, mạng hay procedural-only để giả warm assets/anatomy/native proof. Đây là thiếu đầu vào của deliverable bắt buộc, **không** áp ngoại lệ base/env của selected tests để gọi GO.

## Candidate và regression

Tái dùng patch được cung cấp; đổi tên regression sang LTSTADFP2 và chỉ đọc asset local trong bài anatomy. Controller nhận row/slot sau pose được áp dụng; FP riêng yaw ±75°, pitch ±30°, near .08; hook `rendered` phục hồi near/projection trước chase evaluation tiếp theo. Head pivot cộng metric .15 m lên/.08 m trước, chuẩn hóa scale xương N1 .01; procedural reference độc lập từ ellipsoid đầu. Hide whole local group vì skin/hair/headwear gộp, giữ visibility của từng node và trạng thái pre-hidden. Đây là mô tả candidate bị loại, không phải tính năng đã giao.

`base-red.log`: overlay chỉ regression mới lên detached BASE, production `stand_seat.init`, interaction/pose, production `applyPose`/`updateCamera`, W top built descriptors. Exit1 đúng `LTSTADFP2 eye distance 7.629969`; tests1/pass0/fail1/skip0. Không missing import/factory, syntax hoặc timeout red. Cùng named test xanh ở candidate.

`final-plain.log`: **12 pass / 1 fail / 0 skip**; `final-preload.log` cùng existing seat/camera: **29 pass / 1 fail / 0 skip**. Một lỗi mới là assertion rõ ràng `LTSTADFP2 missing preinstalled anatomical input assets/N1_Nam.glb; no fetch/extraction permitted`. Không bỏ/skip/đổi ngưỡng assertion để làm xanh.

12 bài Node xanh gồm 14,244 slots (W5928/E4294/NW2020/SE2002), exact pose y/yaw, independent procedural eye, initial centre aim, near/projection restore trước mọi chase và first TP frame, eligibility/context isolation, exits, photo/cine/aerial/drone suspension, private look/input guards, vi/en button và20 init/dispose, late rows/rig và warm traversal guard, real remapped KeyC priority. Chưa chứng nhận anatomy N1 full/lite, native appearance, GPU memory hay CPU budget.

Candidate patch SHA-256: `7adfce6a0832d0fcbe4cf8a845b1345f1782a504c9019d1e2d0fcd3816b19dda`. Hash từng source/test trong `candidate-sha256.json`. Patch có thể áp lại trên BASE để review; không merge runtime chưa đủ gate.

## QA và acceptance

Ba script `tools/qa/ltstadfp/{run,static,browser}.mjs` nhận repo/out/phase/base, đọc pin asset hiện tại; local static/game server cổng0, gpulock/Metal khi đủ inputs, không fetch/extraction. Giữ walk/ground-route/climb/slot selection FUF. Sampler frame trước render dùng64×36 NDC cell-centre rays, far1000, actual stadium+local avatar, full hit stacks; chỉ bỏ self đã production-hidden, giữ mọi stadium blocker. Ghi clear/potential, pitchFrac/2304 và aimDeg theo quyết định mới .95 + pitch≥.05 + aim≤1°. Phone cấu hình390×844/DPR3/touch/mobile UA và kiểm PNG1170×2532. Các đường native này **chưa chạy**, không gọi scaffold là bằng chứng GPU.

Runner preflight BASE và HEAD đều exit1 `MISSING_PREINSTALLED_N1_ASSETS`. Không mở browser/GPU lease khi biết thiếu warm inputs. Compare exit1; accepted=false. Các nhánh thu thập A2/A3 ban đầu đã chuyển từ FUF; toàn bộ look-range swept clearance, hidden-self GPU cross-check, modes/night/contrast, matched RGBA BASE/BASE và ba paired performance repetitions chưa thực hiện/chưa hoàn chỉnh trong runner. Không dùng QA thiếu coverage để chứng nhận tính năng.

| Gate | Kết quả | Evidence |
|---|---|---|
| A0 pin/native/source contracts/ownership/hash/census | PASS phần source; FAIL warm assets; chưa có native freeze trước edits | setup.json, audit-base.json, census.txt, base.json |
| A1 intended base red | PASS, exit1 đúng assertion | base-red.log, base-red-exit.json |
| A1 final plain/preload0 fail/skip | FAIL vì anatomy input;12/1/0,29/1/0 | final-plain.log, final-preload.log |
| A2 tám native views/modes/night/contrast | NOT RUN | base.json, head.json |
| A3 per-view .95 clear/potential + .05 pitch + aim/clearance | NOT RUN; ngưỡng .20 cũ không dùng | compare.json |
| A4 matched camera/state/RGBA0, BASE/BASE, seated TP/return | NOT RUN native; Node first-return parity xanh | final-plain.log |
| A5 Metal3 paired120+600/noise/counters/resources20cycles | NOT RUN | self_review.md |
| Existing seating/quantized-height/camera after rollback | 17 pass /0 fail /0 skip | retained-existing.log |
| Selector, syntax, brand, diff/scope, diag | Selector917 pass/5 base-env fail/7 skip; syntax/brand/scope/diff xanh; diag NOT RUN | test-select.log, failure-comparison.json, syntax.json, brand.log, scope.json, diag.json |

Không có số native pitchFrac/clear-potential, PNG, GPU renderer, frame/camera CPU, p50/p95 hoặc resource/call/tris được đo ở job này. Không mượn số historical FUF/ROOF để lấp gate. k/12/oracles/dormancy/traffic CPU = **NOT RUN**.

## Scope và traffic

18/18 REQUIRES/REQUIRES_NOT source trên BASE và final đều đúng. Không đọc/tự tạo dispatcher logs. Ownership supplied audit:5 queues,disjoint=true,failures0; không sửa scope/queue/deps/log. Inputs SHA trong `audit-base.json`. CWD/platform/arch/BASE được assert trong setup; `MAC_ATTACH_DIR` ban đầu unset, dùng đúng path task cung cấp. Không diff against stale local noibo.

Pre-edit traffic freeze98 files: SHA-256 `0c6c4690239f76737ec97d66e8adb14f306e20b28e57a668da97fcff7257fde4`. Kiểm đầy đủ thêm bare-three/addons qua import map và literal worker/fetch/URL:103 files, SHA-256 BASE=final `ec67f4b7740e048aa4576cf203b2bd096465a069500087afcfa8ddf11b9cdb8b` (`traffic-freeze.json`). `TRAFFIC_GATE: UNCHANGED`. main/character/n1_character/gamehooks/input/i18n/dot1/footprints/lm/index/stadium/OSM source hashes bằng byte BASE. Activities/Board APIv1/fishing-kite không đổi.

Production Node stadium rebuild sau rollback khớp BASE/final: T1 buffers/material hash `453990e9d0a588c7ea4a2c63654742b7e70dd5a93a732f264a514c95f99e5732`, T3 `cc45ba328f98e26e55005c6123d41ac0e20c726f5de97e1624364200442b8639`; rounded descriptor hash `b7c8f53d6137681130e995a6d685acf16662a7dc448027632e284defac55c569`. Đây là Node rebuild, thực hiện sau candidate, không gọi nó là pre-edit native freeze/raster proof.

Provides trong delivery: factory `createStandFirstPerson`, integration call và named regression **NOT PRODUCED sau rollback**. Candidate external có cả ba, không claim Provides đã giao. Incidental: không có. Test oracles updated: không có.

## Selected regression và BASE đối chứng

Lệnh: `node E/deadline.mjs 5400 node A/box-attach/primer/test_select.mjs --base efcdc6b6ad5201ea861eec36a984c4438bb143a7 --run --no-cache`. JSON selection cũng dùng wrapper5400s. `full=false`,72/1799 paths; bỏ một Darwin quarantine nên footer71 files. Không full suite, không handpicked substitute; existing harness chạy đúng selector, không thêm no-browser filter. Bảy skip là existing tests, không phải regression camera mới. Top-level slot wait1ms; slot wait không dùng làm lý do NO-GO.

```text
TEST_SELECT pass=917 fail=5 files=71 ms=672194 skip=7
TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs (tools/qa/gfx/xb10_watchdog.mjs đọc /proc (macOS không có) ⇒ không giết con 'node -e while(true) {}' detached; 6 bản làm load Mac 115 lúc 22:50 13/11 (§8e #111), fixed by WDMAC) — base/env, laptop CI chạy lại trên Linux
```

Selector exit1; **5/5 failures giống pinned BASE,0 new selected failures**. `failure-comparison.json` giữ exact per-case comparison. BASE replay Pages+slot exit1,50 tests/46 pass/4 fail/0 skip; BASE named I1e exit1,1/0/1/0. Không gắn nhãn base/env chỉ vì cùng tên test: hai Pages case có đúng43 findings mỗi case, cùng sequence và duplicate; hai slot case giữ cùng expected regex/job-id mismatch và null.slot site; I1e cùng ENOENT và source stack285:13.

| File/site | Fail | BASE detail / evidence |
|---|---:|---|
| tests/pages/build_pages.test.mjs:175,449 |2| cùng43 source-context findings; dry-run actual1/expected2; base-env-selected.log |
| tests/tools/tsport_test_select.test.mjs:136,157 |2| job=LTSTADFP2 trong fixture đòi job=-; null.slot tại171:20; base-env-selected.log |
| tests/v2/i1e_activation.test.mjs:153 |1| ENOENT scandir /proc tại tools/qa/i1_boot_smoke.mjs:285; base-env-i1e.log |

Hai case Pages dùng `--dry-run` và `tests/pages/stub_wrangler.mjs`; không gọi Wrangler thật/deploy, không đọc tài khoản hoặc auth home. Lời nhắc login là chuỗi output fixture, không phải thao tác hay yêu cầu đăng nhập của job.

Hai selector fixture descendants51618/51617 và hai BASE fixture descendants80837/80836 được SIGTERM sau khi kiểm PID generation/start,cwd,ancestry tới own shell/runner; test/selector parents giữ nguyên và tự kết thúc. Proof: selector-owned-tree.json, selector-fixture-signals.json, base-env-i1e-processes.json. Không kill theo tên/command/port/base SHA. Một PID đã thoát được live check từ chối, không signal PID cũ. Không sửa Linux-only test để che lỗi.

## Verification cuối và cleanup

`syntax.json`: ba retained QA scripts đều `node --check` exit0 (60s mỗi lệnh). `brand.log`: `node tools/ci_brand_grep.mjs` exit0 (300s),0 hits/77 allowed/0 stale. `git diff --check BASE` exit0;4 paths thuộc WRITE_SET,3 QA scripts,0 incidental,0 test oracle edits. Source audit final18/18; main/pose/geometry/material/traffic source giữ nguyên. `archive-apply-check.json`: rejected patch áp được trên BASE (check-only exit0), overlay regression đã gỡ trước BASE-env replay.

Diag command attempt `run.mjs --phase diag --repo . --out E` exit1 ở preflight, `tools/diag.mjs --port ... --quality full/lite` **NOT RUN**, không claim exit0 hoặc Metal chứng nhận. Không tạo native browser/server/gpulock lease của acceptance khi thiếu inputs. Không có native timing/PNG/perf proof; required gates FAIL/NOT RUN còn nguyên trong `self_review.md`.

Đã gỡ4 dependency symlink do session tạo, kiểm clean baseline đúng BASE rồi `git worktree remove E/baseline-tree` exit0. `cleanup-final.json`: baseline absent,4 links absent,4 signalled fixture PIDs không còn cùng generation,remaining0. Giữ scratch/log/raw evidence của chính job trong E; không xóa cache/temp/job của người khác. Không push/deploy/release/sudo/install/download/paid API/auth-home access/child agents. Commit trên nhánh riêng với title tiếng Việt và trailer yêu cầu; SHA receipt ở `E/commits.json`.

Một vòng chỉnh scaffold anatomy để hiện rõ missing-input; không retune runtime sau gate FAIL. Sau selector không đổi code của ba QA scripts; chỉ hoàn thiện báo cáo/receipts. Bản docs và E report cùng byte ở cuối.

## LTSTADFP2 (2026-11-14)

Preflight phải kiểm cả N1 full/lite trước native và anatomy: asset pin trong source không có nghĩa file đã cài sẵn. Không dùng loader fallback làm chứng cứ anatomy. Sample projection tại frame trước render vì near được phục hồi ở rendered. Khi contract cấm extraction/download và thiếu đầu vào bắt buộc, giữ patch/tests để review và phục hồi runtime; không waive proof để gọi GO.

STATUS: NO-GO: missing preinstalled N1 full/lite assets; A1 anatomy and required native/parity/performance proofs unavailable
