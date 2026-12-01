NX70 / dispatch NXQb — bounded frozen-shot thumbnails

The real thumbnail helper now returns unavailable when decoding, either JPEG callback, or either byte read exceeds one operation budget. The unchanged so_boot caller receives the 15000 ms default. Successful output retains the frozen Blob, white compositing, centered square crop, full-image aspect ratio/no upscale, and qualities [.82,.72,.62,.5]. Limits are read from the existing layout rules (512 long edge, 160×160 tile, 60000/8000 bytes); content and consumers were not edited.

Source facts: noibo 4086f6d160fbf68dad3c782334b84e17abaf2f8b; specification revalidation a4e24dac265285d2ceb3507b4b8fc94fd50a1465. Dispatch/base SHA: ecdbef7d36c5d8f77ef90c174ec63075f58a217f. Result code commit: 82274089b1e1a12b42bfb0d6a5cf2a56367d82aa. Result production Git blob SHA: 28d5af1616d1db9286eb1dd29a493872697a3585; SHA-256: 56d26f9841deb54fe5715f9b8e7178a58e348263fe5600bb7234c8b6bd190f49. The code commit pins production, the owned regression and probe; this report is committed separately. Final delivery commit metadata is recorded in the external NXQb report.

Started 2026-11-11 01:51:23 UTC. Feature changes were frozen by 02:03:14 UTC (minute 12); subsequent source swaps were isolated base comparisons with byte-for-byte restoration. Report generated 2026-11-11T02:41:20.088Z. The 210-minute feature limit and 240-minute hard limit were respected; focused verification and reports followed the feature freeze. Selected tests used concurrency 1 (below the four-worker limit).

Input SHA-256 9468f0215a9cc852171266ee9ad744ebaf6857b657b7c1bf73b020fc9cdcd3d5 matches the supplied sidecar and archive. Safe tar-name validation and all six manifest hashes passed. CLAUDE.md, relevant KNOWLEDGE.md (including 8e and G16d), FACTS.md, PLAN_SCOPE.md, the consumer and loaded policy were read. The host admitted dependency G16c; contracts-before.log records the host-verified NOIBO_MERGED G16c admission gate and all eleven source contracts. Source presence was not used to infer admission.

The exported SO_THUMB_TIMEOUT_MS is 15000. Non-finite/non-positive values use that default; finite positive values clamp at 120000. One timer and sentinel cover decode, every toBlob and base64 arrayBuffer read. Current-state checks guard work and awaited results; finally clears the timer. An owned controller is passed to decode and aborted at settlement. A shared WeakSet closes successful, failing and late decoded objects once, isolates close errors, and retains arrivals during race settlement. Image fallback release clears src, revokes once and removes its abort listener. Invalid empty JPEG callbacks terminate without unnecessary retries.

Only js/v2/so_thumb.js changed in existing production code. Added tests/v2/nx70_thumbnail_deadline.test.mjs, three files under tests/v2/fixtures/nx70/, and this report. Existing G16d tests, so_boot, views, integrations, other production targets, shared tools, policy/content, assets, CSS, package files and KNOWLEDGE.md stayed unchanged. Lessons are recorded here.

Acceptance verdicts:

| Item | Verdict | Evidence |
| --- | --- | --- |
| A1 substantive untouched-base red, then green | PASS | base-red.log: exit 1, two real 30 ms deadline cases each reach the real 2100 ms sentinel guard on base. regression-restored.log: exit 0, 59/59. No import/infrastructure error was counted as red. |
| A2 lifecycle, compatibility and state | PASS | 59 owned cases cover late resolve/reject/callback, full/tile/byte-read expiry, no later encoding, stale state, null/MIME/size failures, throwing decode/context/close, normalization/clamping and timer cleanup. Native counters balance. No owned regression/native unhandled rejection. Both unchanged G16d thumbnail tests pass in test-select.log. |
| A3 mandatory native acceptance | PASS | native-final.log exit 0; native/safari.json, native/chrome.json, native/summary.json and cleanup JSON. Normal native bitmap and forced Image passes both complete. |
| A4 impacted selection and failure attribution | PASS with base/env failures | full=false, 171/1294 files. Selector exit 1 retains 16 inherited failures, each selected assertion reproduced on pristine base. Raw same-command base/candidate outputs and comparison.json retained. |
| A5 final review, inputs, scope, brand and Provides | PASS | self_review.md, input-integrity.json, environment.json, brand.json, allowlist.json, diff-stat.txt, provides.log and complete commands.jsonl. |

The native page imports the real module over an ephemeral 127.0.0.1 Node server. Each probe invocation runs one Safari session followed by one installed Chrome session, under gpulock and the inherited Mac lease. The page creates opaque/transparent landscape and portrait PNGs plus small portrait boundaries. Both decoding modes verify native image/jpeg callbacks and JPEG bytes, decoded dimensions/caps, centered crop markers, white transparent corners and no full-image upscale. Native wrappers count real bitmap create/close and URL create/revoke calls. Forced fallback sets window.createImageBitmap=undefined at decode time, then restores it.

| Engine | Final native outputs | Bitmap mode | Image fallback URLs | Full JPEG bytes | Tile JPEG bytes |
| --- | --- | --- | --- | --- | --- |
| Safari 27.2 | 12/12 PASS | 6/6 closed | 6/6 revoked | 2124–8083 | 1249–2305 |
| Chrome 157.0.8103.51 | 12/12 PASS | 6/6 closed | 6/6 revoked | 1440–4266 | 935–1613 |

Each engine produced 160×160 square tiles and 512×341 / 341×512 full images for large inputs; small full images remained 80×120. Safari session deletion, driver termination, owned Chrome close, server close and lease release passed. native/source-sha256.json pins final source/probe bytes. Initial native evidence is retained in native-initial/ and native.log; final verification followed the probe claim-text/format cleanup. The 2D probe makes no GPU-speed or physical phone-memory claim. tools/diag.mjs is N/A because no world rendering, GPU performance or game asset change is part of this task.

Literal selected-test result:

```text
TEST_SELECT pass=2456 fail=16 files=171 ms=873791 skip=11
```

All selected failures below are base/env under the Mac dispatch rule; they remain failures in raw output and were not changed or masked. G17b's parent “G17bF DOM: 390/1280 px, readable controls, named relay teams and flag-off parity” is also counted by the selector (the selected child is listed below), accounting for the selector's 16 versus 15 leaf assertions. The selected 1280 px day diagnostic matches base including its assertion data; comparison only normalizes the loopback port, temporary fixture directory and internal scheduling stack frames. Focused G17b runs vary between viewport/theme children; all raw outcomes, including extra 390 px day / 1280 px night failures, are retained. This UI instability is outside the thumbnail write set.

| Exact selected failing test | Classification | Raw base / candidate evidence |
| --- | --- | --- |
| E10 every pinned Git, host or box input declares its environment contract | base/env | base-repro-e10.log / candidate-repro-e10.log |
| SENS1: ports, cargo jobs, scenery, labels and generated footprints stay identical to the approved base | base/env | base-repro-sens1.log / candidate-repro-sens1.log |
| 1280 px day | base/env | base-repro-g17b.log / test-select.log (selected candidate) |
| I1e smoke timeout cleans a real detached grandchild before returning | base/env | base-repro-i1e.log / candidate-repro-i1e.log |
| NX76 runChild close waits for delayed descendant checks before releasing the borrowed owner | base/env | base-repro-nx76.log / candidate-repro-nx76.log |
| NX76 runChild timeout reaps a TERM-resistant detached descendant | base/env | base-repro-nx76.log / candidate-repro-nx76.log |
| NX76 real G8 QueueCard requires the captured readiness account and keeps leave receipt identity | base/env | base-repro-nx76.log / candidate-repro-nx76.log |
| NX76 resource cleanup is awaited, idempotent and exposes every body/disposal failure | base/env | base-repro-nx76.log / candidate-repro-nx76.log |
| NX76 real authority setup fault is asserted and all owned disposers run | base/env | base-repro-nx76.log / candidate-repro-nx76.log |
| NX76 real authority dispose fault is asserted and all owned disposers run | base/env | base-repro-nx76.log / candidate-repro-nx76.log |
| NX76 runChild cancellation awaits the resistant detached descendant without timing out | base/env | base-repro-nx76.log / candidate-repro-nx76.log |
| NX76 runChild spawn error is bounded and leaves the borrowed owner available | base/env | base-repro-nx76.log / candidate-repro-nx76.log |
| kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD | base/env | base-repro-pages-build.log / candidate-repro-pages-build.log |
| deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản | base/env | base-repro-pages-build.log / candidate-repro-pages-build.log |
| kế hoạch dựng từ HEAD: bản gốc OVERSIZE được phát hành = các phần (không còn tệp nguyên), lite nguyên tệp, mọi tệp ≤ 25 MiB | base/env | base-repro-pages-glb.log / candidate-repro-pages-glb.log |

Additional outcomes from focused comparisons (outside the 16 selected failures) are retained separately:

| Exact failing test / variant | Classification or resolution | Evidence |
| --- | --- | --- |
| 390 px day | base/env | base-repro-g17b-fixed-1.log / candidate-repro-g17b-fixed-1.log |
| 390 px night | base/env | base-repro-g17b-fixed-1.log / candidate-repro-g17b-fixed-1.log |
| 1280 px night | base/env | base-repro-g17b-fixed-1.log / candidate-repro-g17b-fixed-1.log |
| buildPages (repo git tạm): tệp nhị phân trong dist TRÙNG TỪNG BYTE blob git; tệp không UTF-8 với đuôi lạ → TỪ CHỐI | transient inherited external input; paired focused PASS | candidate-repro-pages-build.log; base-repro-pages-fixture-build.log / candidate-repro-pages-fixture-build.log |
| buildPages với một repo git tạm: chia phần đúng byte, sha256 khớp, marker liệt kê phần | transient inherited external input; paired focused PASS | candidate-repro-pages-glb.log; base-repro-pages-fixture-glb.log / candidate-repro-pages-fixture-glb.log |

The fixed three-round G17b series had 4/3/4 failing viewport children on base and 4/4/3 on candidate; g17b-variation.json records every outcome. All four viewport/theme variants occur on both sources. Two candidate whole-file Pages fixture cases additionally reported an unavailable inherited asset-repository path belonging to another dispatch. No foreign path was inspected or changed. Identical focused commands subsequently passed those exact cases on both pristine base and candidate (one test each, zero skips); the transient failures remain in the original logs. Ambient-input changes also occurred during the focused release-guard comparison. They are not silently counted as passing original runs.

E10 flags tests/npc5/nk1b.test.mjs's inherited host literal. SENS1's existing crane pin differs (actual 9f95d248… versus expected 1464f6d5…). I1e reads missing /proc and emits inherited asynchronous uncaught exceptions; its failed detached fixture children were reaped by an external owner/PID/start-time audit, without modifying the test or shared tool. NX76's eight cases fail the same NX08 startup hook. The Pages head-plan and stubbed release-guard assertions fail identically on base. The release guard uses its existing stub, not a live publishing operation. No push, deployment, release, dependency download, credential access, or child-agent delegation was performed.

For every failed file the base and candidate used the same command, preload mode and timeout. Base source was verified pristine (no diff or untracked files); candidate source was restored byte for byte. Each reproduction has a 300-second process guard and unchanged --test-timeout=120000. The initial host-primer selector was stopped with exit 124 after its existing I1e cleanup left detached fixtures waiting; the completed run uses the byte-identical staged primer and retains those failures. The staged selector SHA-256 is db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43.

| Failed file | Base exit | Candidate exit | Evidence suffix |
| --- | --- | --- | --- |
| tests/e10_hermetic_census.test.mjs | 1 | 1 | e10 |
| tests/sensitive_sites.test.mjs | 1 | 1 | sens1 |
| tests/v2/g17b_cups_tab_dom.test.mjs | 1 | 1 | g17b |
| tests/v2/i1e_activation.test.mjs | 1 | 1 | i1e |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | 1 | 1 | nx76 |
| tests/pages/build_pages.test.mjs | 1 | 1 | pages-build |
| tests/pages/glb_parts.test.mjs | 1 | 1 | pages-glb |

Commands ran from /Users/macstudio/hp-world-work/macq/wt/NXQb. Below, every displayed command includes the explicit deadline. Full exit records, including fourteen reproductions, initial diagnostic failures and any fixed G17b characterization, are in /Users/macstudio/hp-world-work/jobs-out/NXQb/commands.jsonl. Raw outputs were retained. The first owned full regression was 57/59 because empty JPEG callbacks still iterated; the production empty-result guard resolved it with both assertions intact. Initial changed-file brand scan flagged a device-name phrase in probe text; the neutral “phone-memory” claim resolved it. Final brand scan has zero new hits and no prose/data matches; the unchanged allowlist was used and manual review found no new product/shop text.

| Check | Exit | Guard | Exact command | Raw output |
| --- | --- | --- | --- | --- |
| inputs | 0 | 30s | node '/Users/macstudio/hp-world-work/jobs-out/NXQb/inputs/deadline.mjs' 30 'node' '/Users/macstudio/hp-world-work/jobs-out/NXQb/inputs/check.mjs' 'inputs' | inputs.log |
| contracts-before | 0 | 60s | node '/Users/macstudio/hp-world-work/jobs-out/NXQb/inputs/deadline.mjs' 60 'node' '/Users/macstudio/hp-world-work/jobs-out/NXQb/inputs/check.mjs' 'contracts' 'ecdbef7d36c5d8f77ef90c174ec63075f58a217f' | contracts-before.log |
| base-red | 1 | 60s | node '/Users/macstudio/hp-world-work/jobs-out/NXQb/inputs/deadline.mjs' 60 'node' '--import' './tests/net/register.mjs' '--test' '--test-name-pattern' '^NX70 base-red:' 'tests/v2/nx70_thumbnail_deadline.test.mjs' | base-red.log |
| regression-restored | 0 | 300s | node '/Users/macstudio/hp-world-work/jobs-out/NXQb/inputs/deadline.mjs' 300 'node' '--import' './tests/net/register.mjs' '--test' 'tests/v2/nx70_thumbnail_deadline.test.mjs' | regression-restored.log |
| native-final | 0 | 2400s | node '/Users/macstudio/hp-world-work/jobs-out/NXQb/inputs/deadline.mjs' 2400 'node' 'tests/v2/fixtures/nx70/native_probe.mjs' '--out' '/Users/macstudio/hp-world-work/jobs-out/NXQb/native' | native-final.log |
| selection | 0 | 120s | node '/Users/macstudio/hp-world-work/jobs-out/NXQb/inputs/deadline.mjs' 120 '/bin/zsh' '-c' 'exec node /Users/macstudio/hp-world-work/jobs-out/NXQb/inputs/test_select.mjs --base ecdbef7d36c5d8f77ef90c174ec63075f58a217f --json > /Users/macstudio/hp-world-work/jobs-out/NXQb/selection.json' | selection.log |
| selection-check | 0 | 30s | node '/Users/macstudio/hp-world-work/jobs-out/NXQb/inputs/deadline.mjs' 30 'node' '/Users/macstudio/hp-world-work/jobs-out/NXQb/inputs/check.mjs' 'selection' '/Users/macstudio/hp-world-work/jobs-out/NXQb/selection.json' | selection-check.log |
| test-select | 1 | 1800s | node '/Users/macstudio/hp-world-work/jobs-out/NXQb/inputs/deadline.mjs' 1800 'node' '/Users/macstudio/hp-world-work/jobs-out/NXQb/inputs/test_select.mjs' '--base' 'ecdbef7d36c5d8f77ef90c174ec63075f58a217f' '--run' '--concurrency' '1' '--test-timeout' '120000' | test-select.log |
| brand-final | 0 | 60s | node '/Users/macstudio/hp-world-work/jobs-out/NXQb/inputs/deadline.mjs' 60 '/bin/zsh' '-c' 'exec node /Users/macstudio/hp-world-work/jobs-out/NXQb/inputs/check.mjs brand ecdbef7d36c5d8f77ef90c174ec63075f58a217f > /Users/macstudio/hp-world-work/jobs-out/NXQb/brand.json' | brand-final.log |
| scope-final | 0 | 60s | node '/Users/macstudio/hp-world-work/jobs-out/NXQb/inputs/deadline.mjs' 60 '/bin/zsh' '-c' 'exec node /Users/macstudio/hp-world-work/jobs-out/NXQb/inputs/check.mjs scope ecdbef7d36c5d8f77ef90c174ec63075f58a217f > /Users/macstudio/hp-world-work/jobs-out/NXQb/allowlist.json' | scope-final.log |
| provides | 0 | 60s | node '/Users/macstudio/hp-world-work/jobs-out/NXQb/inputs/deadline.mjs' 60 'node' '/Users/macstudio/hp-world-work/jobs-out/NXQb/inputs/check.mjs' 'provides' | provides.log |
| diff-stat | 0 | 30s | node '/Users/macstudio/hp-world-work/jobs-out/NXQb/inputs/deadline.mjs' 30 '/bin/zsh' '-c' 'exec git diff --stat ecdbef7d36c5d8f77ef90c174ec63075f58a217f > /Users/macstudio/hp-world-work/jobs-out/NXQb/diff-stat.txt' | diff-stat.log |
| diff-check-final | 0 | 30s | node '/Users/macstudio/hp-world-work/jobs-out/NXQb/inputs/deadline.mjs' 30 'git' 'diff' '--check' | diff-check-final.log |

Lessons: bound the byte-read stage as well as decoder/callback waits; share one budget across full and tile work. Observe decoder arrivals independently of the race winner and keep exactly-once cleanup shared with finally. Abort pending fallback decode work and release its listener/URL, while allowing late native bitmap resolution only to close the object. Preserve baseline failure evidence and native resource counters independently of selected-suite totals.

STATUS: GO
