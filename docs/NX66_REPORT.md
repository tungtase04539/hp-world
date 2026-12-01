# NX66 / NXPc cooking HUD host resize

The HUD fix and its new tests pass. Final status is NO-GO because the separately required host runner has four additional failures that could not be reproduced on the exact base. They remain unresolved, rather than being relabeled base/env.

Immutable dispatch base: `ecdbef7d36c5d8f77ef90c174ec63075f58a217f`. Branch: `mac/NXPc`; initial worktree clean. Native macOS arm64, CPU lane. Evidence: `/Users/macstudio/hp-world-work/jobs-out/NXPc` (`OUT`); `INPUT=$OUT/input/NXPc-in`. Native archive safety checks and input validation passed, with 13 validated files. No evidence archive was unpacked.

Facts identify source `a4e24dac265285d2ceb3507b4b8fc94fd50a1465` and approach `644e388b3f4bf1904f9191feb35c60cfccfa2ab4`. Current cited sources were re-read. The dispatch HUD SHA-256 matches the facts exactly: `b512be79215a4f06167ad4733e830ba81ee9457d578fc13b6a3116d2af3997c9`. Baseline/status and source hashes are in `baseline.json`, `source-hashes.json` and `preserved-contracts.json`.

The old update gate compared only the planned work width. At 390x844 and 390x600 that width stays 366, leaving the layout and DOM at old positions after a height change. Stable updates also planned a layout, and changed updates measured the host twice.

`resize(bounds?)` now records the applied width, height, handedness and job before planning, including null layouts. Update measures the host once, compares that key and forwards measured bounds when needed. Finite changes use the existing 0.1 tolerance; unchanged non-finite values stay idle, and zero-to-positive validity changes recover even below that tolerance. State/window recomputation still positions new controls at unchanged dimensions. The window event is discarded before measuring. Stable updates keep exact layout identity and make zero style writes.

Only one existing production file changed: `js/jobs4/food/hud.js`. Public signatures, foodLayout/D5 rectangles, mode thresholds, normalization, state painting, controls, hit targets, held cancellation, CSS leases and presentation.js are preserved, with unchanged-span checksum evidence. No production observer, timer, animation callback, helper module or layout constant was added. No existing tests, authority, content, assets, CSS, packages, manifests, owner APIs or KNOWLEDGE were changed.

The regression was written and run before the production edit. `base_fail.txt` records its exact command, named assertion and exit 1: `NX66 height-only: layout must use 390x600 host bounds`. Stale work height is 410 instead of 291.4691943127962. `base-dom.json` also records positioned R1 y=672 instead of 477.7251184834123, without a window event. Those are CPU harness DOM measurements.

The final identical regression and copied harness were checked in an isolated exact-base worktree: 9 pass / 6 behavioral failures, exit 1 (`base-final.txt`). `base-overlay.txt` confirms the immutable Git-source failure. No missing test/import/dependency was used as red evidence. Final red/green files are byte-identical and import only repository inputs, never existing test modules. `green.txt` and post-restoration `green-final.txt`: 15 pass / 0 fail / 0 skip, exit 0. Unchanged G4b HUD/G4f stage tests: 11 pass / 0 fail / 0 skip, exit 0 (`focused.txt`).

Coverage includes fixed-width height and width changes, mode boundaries, all six jobs/both hands, collapsed/expanded/zero/tiny/invalid/non-finite hosts, recovery, tolerance, one measurement, and ten stable updates with exact identity/zero writes. State/window recomputation, newly added controls, retained focus/identity/handlers, cue/order/station/enable/blur/disposal cancellation and final stylesheet release pass.

The complete CPU browser probe used one lifetime: 3,234 checks, 66 live measurements and 64 stable probes, exit 0 (`browser.txt`, `browser-dom.json`). Stable probes made 640 host reads and zero style writes. Live positions match foodLayout, allowing existing CSS minimum hit sizes and content-height quality. Focus, mirroring, height-only changes without a window event, new controls and CSS lifetime pass. Page/request/HTTP errors are empty. Captured actual launch arguments include `--disable-gpu --use-angle=swiftshader`. The fixture uses the real HUD, V2 kit and merged look JSON, with no world, canvas, WebGL renderer or GPU lease. This is DOM evidence, with no GPU/performance/visual-parity claim. World/render geometry is unchanged; stock diag is not applicable.

An earlier setup-only browser launch failed before HUD import because the fixture lacked the transitive dependency import map; separate raw logs are retained as `browser-setup-browser.txt` and `browser-setup-browser-dom.json`. Both sequential attempts closed the browser/server with bounded cleanup: two launches including the failed setup, one completed measurement lifetime. An initial candidate test run was 14/1 because a loop expectation retained height 844 after changing the host to 600. The expectation was corrected without another production change, then final identical tests were checked red/base and green/candidate. That initial green log was superseded; the tool session retains the attempt.

Both selector JSON inspections exited 0: `full=false`, no top-level reason, 194/1294 files. No full suite or fallback ran. The input and host runners have identical hashes (`runner-identities.json`). Complete literal results:

```text
INPUT/primer/test_select.mjs --base ecdbef7d36c5d8f77ef90c174ec63075f58a217f --run
TEST_SELECT pass=2491 fail=19 files=194 ms=813631 skip=12
EXIT: 1

/Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base ecdbef7d36c5d8f77ef90c174ec63075f58a217f --run
TEST_SELECT pass=2489 fail=21 files=194 ms=595408 skip=12
EXIT: 1
```

All 19 first-run failures match exact-base evidence: E10's existing external-input declaration; SENS1's crane hash pin; four G17b SVG-use rectangle assertions plus their parent; I1e's missing `/proc`; eight NX76 startup cases; three build-plan assertions. `inherited-comparison.json` matches all 18 leaf names/errors and applicable diffs, accounting for the parent as failure 19. Raw logs: `base-root-failures.txt`, `base-g17b.txt`, `base-g17b-repeat.txt`, `candidate-g17b.txt`, `base-i1e.txt`, `base-i1e-reaped.txt`, `base-nx76.txt`, `base-pages.txt`. G17b's first base attempt passed; its repeat reproduced all five failures. I1e's initial base run hit deadline 124; the reaped run exited 1 with the exact `/proc` error. Matching base/env failures are not the reason for NO-GO.

The host run has 17 matching base/env failures and four unresolved additional names (`selected-host.txt`, `inherited-comparison-host.json`):

- `tests/pages/build_pages.test.mjs`: buildPages (repo git tạm): tệp nhị phân trong dist TRÙNG TỪNG BYTE blob git; tệp không UTF-8 với đuôi lạ → TỪ CHỐI
- `tests/pages/glb_parts.test.mjs`: buildPages với một repo git tạm: chia phần đúng byte, sha256 khớp, marker liệt kê phần
- `tests/pages/nx17_text_context.test.mjs`: NX17 selected commit A and B own catalogues; dirty source and catalogues cannot change either plan
- `tests/pages/nx17_text_context.test.mjs`: NX17 line hash exceptions stay exact, stale, scoped and shrink-only

Their errors reference an unavailable inherited external asset-tree path. Filtered base checks passed 4/4 in both the detached base and original worktree. Complete three-file execution at the original path also passed those four (52 pass / 3 known failures). The final exact-host-runner base probe selected 24 files, all within the original 194, and reproduced only E10 and the three known build failures. It did not reproduce the additional four. A suspected environment cause or source equality is not substituted for matching base failure evidence. No foreign build/test API was changed to force green.

Original-path probes temporarily used the exact base HUD while HEAD stayed at the dispatch base, asserted runtime equality and restored the candidate by checksum in finally. `base-original-path.json`, `base-original-path-full.json`, `base-selector-original-path.json` record restoration; corresponding raw logs and JSON scope are retained. A preliminary scope guard stopped before tests at 24 selected rather than three; all 24 were then verified within the original selection before the final probe.

Mandatory commands used native deadlines, true exits and pipefail/tee logs:

```sh
node "$INPUT/deadline.mjs" 180 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx66_food_host_resize.test.mjs
node "$INPUT/deadline.mjs" 300 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g4b_hud.test.mjs tests/v2/g4f_stage.test.mjs
node "$INPUT/deadline.mjs" 600 node tests/v2/fixtures/nx66/browser.mjs --out "$OUT"
node "$INPUT/deadline.mjs" 120 node "$INPUT/primer/test_select.mjs" --base "$BASE_SHA" --json
node "$INPUT/deadline.mjs" 1800 node "$INPUT/primer/test_select.mjs" --base "$BASE_SHA" --run
node "$INPUT/deadline.mjs" 120 node tools/ci_brand_grep.mjs
node "$INPUT/deadline.mjs" 60 node "$INPUT/check.mjs" "$BASE_SHA"
node "$INPUT/deadline.mjs" 30 git diff --stat "$BASE_SHA"
node "$INPUT/deadline.mjs" 30 git status --short
```

Runtime brand scan: exit 0, zero hits, 77 allowed, zero stale (`brand.txt`). Changed-file checks pass REQUIRES/Provides, all eight allowed paths and strict code scans; prose candidates are empty (`check-initial.txt`, `check-final.txt`, exit 0). Encoded-literal notices refer to unchanged files. The checker assigns the G4fF merge-log gate to host precheck; no receipt is invented. Diff/stat/status evidence is retained. Fixtures total 19,410 bytes, below 128 KiB.

Browser/server closure is recorded. Failed I1e descendants were reaped only after recorded failures, checking PID/parent/group ownership; final interval audit is empty (`owned-process-audit.jsonl`). The disposable base worktree was removed, exit 0 (`base-cleanup.txt`). No push, deployment, release, download, install, sudo, credential access or child agents. Guarded build tests used their existing stub. Code and this report are committed on `mac/NXPc`; resulting SHA: `OUT/commit.txt`.

Append-ready lessons: cache applied host inputs rather than derived work width; null layouts also need a key. Keep update gating separate from state-driven control positioning. Layout identity belongs to the camera contract. A foreign-path error/source equality alone does not establish inheritance; retain unmatched evidence and report the validation limit.

STATUS: NO-GO: four additional host-runner failures could not be reproduced on the exact base
