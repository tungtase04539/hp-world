# NX137 — 30/60/120 fps and battery frame pacing

NYDdc reruns the NYDd tooling against pinned dispatch `d6907c0f8c7302489bfb5d95f3998767e18681ac` on branch `mac/NYDdc`. Hardware acceptance remains incomplete: the awake display reports 100 Hz, and the headed foreground probe observes 100.001 Hz. This is outside the task’s >=119 Hz lane and its explicit 60 Hz exception. No system setting was changed. The capture stops at that gate; 0/10 game cases and 0/2 load cases were measured. No game cadence, adaptation, phone performance, or 120 Hz claim is made.

Changes stay within the three owned paths. The CLI now runs its display preflight and headed capture process under `caffeinate -du --`, preserves NODE_OPTIONS and the inherited GPU lease, uses this dispatch SHA for input checks and metadata, and keeps temporary browser state under this job’s external output. A new pure regression rejects a claimed ten-second foreground probe whose intervals span fifty seconds. It fails on the unchanged pinned implementation (27 pass / 1 fail), then passes with the fix (28/28). The attached regression already passes 3/3 on this rerun’s base because the previous implementation is present; its historical missing-module failure is not represented as a new base-red result.

Evidence: `/Users/macstudio/hp-world-work/jobs-out/NYDdc/evidence/`. Attachment SHA-256 is `c37667f6add4943f6d57fec76ffdffd6abc6a3ed90d31afc3081fb16b545e6ac`; all seven extracted hashes match. Of 25 distinct FACTS sources, 23 still match; the changed KNOWLEDGE and Mac GPU adapter were re-read. Runtime inputs remain at dispatch. Both permitted assets-storage refs resolve locally to pinned `0120be106238e95d8db230ce960061a1defa15ec`, ancestry passes, and the existing cache’s matching `.complete` and full/lite directories are verified. No fetch, download, install, asset substitution, push, deployment, release, or child agent was used.

`analyzePacing` remains pure and is used by the CLI. The engineering thresholds distinguish cadence; they are not an owner budget: mean fps within 5% of the effective cap, p50 within 10% of the target interval plus 0.25 ms, and p95 no greater than 1.25 target intervals plus 0.5 ms. Histogram bins are 0.5 ms, `[lo, hi)`, with a >=100 ms overflow bin retaining stalls. Results include count, valid count, summed duration, observed fps, p50/p95, min/max, and reasons. Empty/nonfinite traces fail. Stable 30/60/120, battery/fps=30, and requested120/effective60 controls pass; 40/45 at 60 fail. A cap change requires a fresh preceding/same-time settings event. T2M->T1 requires at least ten continuous seconds over budget at floor with known cpuBound=false; unknown state or gaps over 1.5 seconds cannot prove it.

The preserved capture plan uses one headed Metal Chromium lifetime for the foreground probe and ten fresh deterministic contexts, with 30 seconds warm-up plus 120 seconds measurement each. Settings go through saveGraphicsSettings/hp-graphics-change. Actual appearance/Start, hidden title, frame-hook context and enabled-v2 readiness precede t=0. Fixed viewport 1280x720, DPR 1, seed 0x4e583137, clear weather, frozen 10:00 and C1-C7 walk coordinates/dwells resolve into configuration IDs. Frame timing uses performance.now in gamehooks.on('frame') after the limiter. Existing stats start with an explicit pipeline cap callback; independent foreground rAF and per-second describe/dynres/governor state remain separate. Requested fps, effective policy cap and display limit remain distinct. A hardware-unmeasured row cannot pass a 120 cadence assertion.

The second sequential headed load launch remains implemented with AutomationControlled disabled, asserted webdriver=false, actual Start, no aq/dynres parameters and no quality pin. Its native CDP resize plans 45 seconds, a 50 second restoration watchdog and finally restoration checked within 60 seconds. This run never reaches that launch. T1/T3 governor demotion is N/A by policy; adaptation is UNMEASURED here. A completed load with no scale movement would be NOT_EXERCISED, neither PASS nor FAIL. The public CPU-bound counter is not fabricated into a current boolean.

The display preflight at 2026-11-11T13:12:37Z launches headed Chrome 157.0.8103.51 with gpuChromeArgs Metal flags and the three launch.mjs anti-throttle flags. No frame-limit disabling or timer emulation is used. system_profiler exits 0 within 60 seconds, showing one online main 1920x1080 @100 Hz display and no asleep marker. The foreground rAF probe runs 10007.3 ms, retains 1000 intervals spanning 9999.9 ms, p50=10 ms, p95=12.4 ms and observed fps=100.001. Preflight completes in 10.75 seconds. `capture/foreground-raf-probe.json` retains raw timestamps, histogram and read-only sibling GPU observations. Both sibling slots are busy at all ten observations, with pids/lease tokens retained in evidence; the own inherited slot is excluded. This is a contended display probe, not an uncontended game case. The tool does not wait for contention after the independent display gate has already failed. Missing/unreadable leases remain UNKNOWN, never idle.

`capture/summary.json` records one owned browser lifetime closed at 13:12:48Z, no game URL requests, zero HTTP errors, and no game/load attempts. Its loopback server, browser, observers, temporary browser directory and own nested/parent leases are closed. The shared complete asset cache is retained. Foreign leases and jobs are untouched.

| Acceptance | Result | Evidence |
| --- | --- | --- |
| A1: analyzer controls and new fails-on-base regression | PASS | `attached-base.log`, `new-regression-base-red.log`, `owned-tests-green.log` |
| A2: ten uncontended cases / qualified active display | FAIL / UNMEASURED | `capture/system-profiler-active.json`, `capture/foreground-raf-probe.json`, `capture/summary.json`; active 100 Hz is outside the task lanes, 0/10 cases |
| A3: separate webdriver=false load / resize / per-second state | FAIL / UNMEASURED | `capture/summary.json`; 0/2 load attempts; no resize, restoration or adaptation claim; demotion N/A by T1/T3 policy |

All commands below ran from the worktree root. IN=/Users/macstudio/hp-world-work/jobs-out/NYDdc/NYDd-in, OUT=/Users/macstudio/hp-world-work/jobs-out/NYDdc and BASE_SHA=d6907c0f8c7302489bfb5d95f3998767e18681ac. The attached portable timeout wrapper bounds every long command. NODE_OPTIONS is preserved; capture adds only the worktree Mac compatibility preload. Capture is parent-leased through mac-kit/mac_gpulock.mjs, and its CLI re-execs as caffeinate -du -- node before any display work. Test scratch is external under OUT/tmp.

| Command | Exit | Evidence |
| --- | --- | --- |
| node "$IN/timeout.mjs" 60 node --test "$IN/regression.test.mjs" on untouched dispatch | 0; 3/3 already implemented on this base | attached-base.log |
| node "$IN/timeout.mjs" 60 node --test tests/qa/nx137_pacing.test.mjs with the new regression and unchanged base implementation | 1; 27 pass / 1 new regression fails | new-regression-base-red.log; pristine replay in new-regression-base-replay.log |
| node "$IN/timeout.mjs" 60 node --check tools/qa/mac/frame_pacing.mjs | 0 | syntax-final.log |
| node "$IN/timeout.mjs" 60 node --test tests/qa/nx137_pacing.test.mjs on the restored final candidate | 0; 28/28 | owned-tests-final.log |
| node "$IN/timeout.mjs" 5400 node tools/qa/mac/frame_pacing.mjs --out "$OUT/evidence/capture" under an inherited Mac GPU lease/preload | 1; display gate | capture-command.log; capture/summary.json |
| node "$IN/timeout.mjs" 120 node "$IN/test_select.mjs" --base "$BASE_SHA" --json | 0; full=false, 37/1346 | test-select-preview.json |
| node "$IN/timeout.mjs" 1800 node "$IN/test_select.mjs" --base "$BASE_SHA" --run --test-timeout 120000 | 1; 15 existing assertions | attached-selector.log; attached-selector.json |
| node "$IN/timeout.mjs" 120 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE_SHA" --json | 0; full=false, 37/1346 | host-test-select-preview.json |
| node "$IN/timeout.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE_SHA" --run --test-timeout 120000 | 1; same 15 assertions | host-selector.log; host-selector.json |
| node "$IN/timeout.mjs" 1200 node "$OUT/evidence/repro_base.mjs" with an external owned-process guard | 1; all 15 reproduced on pristine pinned base | base-repro.log; pristine-base-state.json; candidate-restored.json |
| node "$IN/timeout.mjs" 60 node --test "$IN/regression.test.mjs" after implementation/restoration | 0; 3/3 | attached-regression-green.log |
| node "$IN/timeout.mjs" 120 node "$IN/audit.mjs" "$BASE_SHA" "$OUT/evidence/self-audit.json" | final receipt retained | self-audit.json; self_review.md |

Both selector previews are full=false before their runs. No full suite ran. The attached and host selector sources have the same SHA-256 db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43.

Attached selector, exit 1:

```text
TEST_SELECT pass=378 fail=15 files=37 ms=786966 skip=10
```

Host primer selector, exit 1:

```text
TEST_SELECT pass=378 fail=15 files=37 ms=686599 skip=10
```

Targeted pristine-base reproduction (six existing failed files), exit 1:

```text
TEST_SELECT pass=49 fail=15 files=6 ms=503620
```

All 15 failure diagnostics match across the attached selector, host selector and pristine pinned base. The comparison preserves assertion text, expected/actual values, error codes and Python tracebacks; it excludes reporter timing, stack frames and unique deploy-fixture directory suffixes. Exact diagnostics and hashes are in base-failure-comparison.json. No test, assertion, source pin, release guard or scanner was relaxed.

| Existing failed file | Assertions | Classification |
| --- | --- | --- |
| tests/e10_hermetic_census.test.mjs | 1 | base/inherited: unchanged nk1b host-path census entry is ungated |
| tests/pages/build_pages.test.mjs | 2 | base/inherited: same existing plan refusals and stubbed dry-run assertion |
| tests/nx87_overlap_fixture_contract.test.mjs | 5 | base/env: macOS lacks Linux prctl |
| tests/v2/i1e_activation.test.mjs | 1 | base/env: unchanged cleanup helper reads Linux /proc |
| tests/v2/nx07_migration_scope.test.mjs | 2 | base/env: supervisor explicitly requires Linux |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | base/env: Linux process supervisor/startup controls cannot run on darwin |

The twelve base/env failures are environment-only, are not this deliverable’s defects, and do not cause this NO-GO. The other three inherited failures also match base. Laptop CI re-runs on Linux after merge. The NO-GO is for missing task-qualified hardware evidence in A2/A3.

The unchanged I1e /proc helper leaves its detached fixture tree running after its assertion fails. For each run, an external guard verifies the job-specific child.pid path, exact fixture command, worktree cwd, ancestry and PID/start identity; after at least 120 seconds it stops only that owned tree. The assertion stays failed. reap-attached-selector.json, reap-host-selector.json and reap-base-repro.json retain those checks and zero remaining fixture processes. All three run receipts show no remaining owned descendants.

The candidate’s three files were preserved externally before restoring base. pristine-base-state.json proves pinned HEAD and clean porcelain status; new-regression-replay-state.json proves the new test alone against the base implementation, with its one failure. candidate-restored.json verifies byte-for-byte restoration, and the restored suite passes 28/28. Final scope/contracts/unchanged scanBrandText results and git diff --stat are in self-audit.json and self_review.md. Diagnostic hardware labels were reviewed as evidence, not product content.

The only tool edit after the retained probe extends the outer wrapper’s cleanup allowance from 5 to 45 seconds after the 5350-second inner abort, still under the 5400-second command bound. cleanup-grace-comparison.json verifies the captured tool hash by reversing only that deadline/comment edit. Display classification, frame analysis and all game inputs are unchanged; the final candidate’s pure tests are green.

| Profile | Requested fps | Battery | Expected policy cap (unmeasured) | Actual cap / game trace |
| --- | --- | --- | --- | --- |
| T1 | auto | false | 60 | null; no game run |
| T1 | 30 | false | 30 | null; no game run |
| T1 | 60 | false | 60 | null; no game run |
| T1 | 120 | false | 60 | null; display120:UNMEASURED_HARDWARE |
| T1 | 60 | true | 30 | null; no game run |
| T3 | auto | false | 60 | null; no game run |
| T3 | 30 | false | 30 | null; no game run |
| T3 | 60 | false | 60 | null; no game run |
| T3 | 120 | false | 120 | null; display120:UNMEASURED_HARDWARE |
| T3 | 60 | true | 30 | null; no game run |

Actual __hp.tier, __hp.gpu and effective game profile are null/unmeasured because no game context was launched. The standalone probe’s machine/browser and raw timing are retained; they cannot replace those game fields. Open evidence is ten uncontended 30-second-warm/120-second game traces, resolved route records/stats/state samples and two sequential webdriver=false load runs with verified bounded resize/restoration. A qualified 60 Hz or >=119 Hz display is needed without changing system settings in this job. A 120 Hz capture remains open. No runtime defect was observed, so no fabricated owner demotion, cap change or active red defect test was added.

Lesson: wake the display before reading system_profiler; online alone is insufficient. A 100 Hz descriptor confirmed by foreground rAF cannot be relabelled 60 Hz to use the task’s exception. A retained display probe cannot replace ten uncontended game traces. KNOWLEDGE stays read-only under this task’s exact allowlist.

STATUS: NO-GO: active 100 Hz display is outside the permitted hardware lanes; A2/A3 evidence incomplete.
