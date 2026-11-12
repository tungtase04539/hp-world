# GBRaFU — native Mac readiness follow-up

Date: 2026-11-12. Pinned base / original HEAD: `7233e9b9b5bb8c72f06c7a283f2f4ffe73175974`; branch `mac/GBRaFU`; native darwin/arm64, Node v24.22.2. Evidence: `/Users/macstudio/hp-world-work/jobs-out/GBRaFU/`. No push, deploy, release, existing-server restart, dependency installation or child agent.

## Glyph metrics and readiness

GBRd is already merged. Its report explicitly skipped the live check, so GBRaFU runs one native Mac attempt. `sign_atlas.js` remains byte-identical to the pinned base: all five actual metric fields must be finite, advance width must be nonnegative, and ascent + descent must be nonnegative. Signed ascent/descent locate ink relative to the baseline; a glyph wholly above the baseline can have negative descent. Font loading is already gated on the nine bundled FontFaces, FontFaceSet readiness, and explicit load/check calls. This follow-up does not substitute guessed metrics or change font/layout formulas.

`gfx_xb5brdy_metrics.test.mjs` connects real `buildStreetSigns` owners and their real atlas promises to `buildStreetDressing` through the visual factory seam. Fake canvas metrics include negative ascent, negative descent and zero ink for spaces. Held font and upload promises prove that `whenSettled` waits for both; valid metrics then reach first readiness. Nonfinite ascent and negative total ink height reject activation, keep readiness false, and leave `firstReadyAtMs=null`. These are renderer-free lifecycle/geometry checks, not raster or GPU measurements. They pass on the pinned base that already includes GBRd.

## Yield cadence

`yield.js` permits at most 256 slices when the current task's `performance.now()` has advanced. It retains the 8 ms bound and a 64-slice bound when elapsed time is zero or negative. Progress is checked in each task, so a clock held after an earlier advancing task returns to 64. MessageChannel ownership, timer fallback, cancellation and disposal are unchanged; no planner or checkpoint implementation changes.

New A1 b regressions cover both MessageChannel and timer fallback. For 1,024 slices advancing by 0.001 ms, the pinned base yields 15 times and fails the expected 3; the candidate yields 3 times with a maximum chain of 256. Forcing an 8 ms boundary and then holding the clock restores a maximum chain of 64. The existing 0.25 ms witness additionally asserts a maximum of 32 slices, proving that the 8 ms limit still wins. Constant-clock e tests remain green.

The cheap A1 b measurement performs 512 actual Node MessageChannel yields without a timing assertion. The final focused measurements are 11.501666 ms total / 0.022464 ms per yield on base and 11.904167 ms / 0.023250 ms per yield on candidate (`base-new-final.tap`, `final-new.tap`); A1 and selector observations are also retained. This measures Node messaging overhead only. It does not measure browser yield cost or establish a browser speedup; no TTR is inferred from yield counts.

## Verification

Every long command has a TERM timeout and kill-after bound. A1 is the requested command plus the TAP reporter, bounded at 600 seconds:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5brdy_*.test.mjs tests/gfx_xb5b8_contract.test.mjs tests/gfx_xb5b8ffu.test.mjs tests/gfx_street_flag.test.mjs
```

Final A1, including the 32-slice assertion and corrected fake-clock cleanup: **65 pass, 0 fail, 0 skip/cancel/TODO** (`A1-final.tap`, 30.554 seconds, exit 0). The initial green run is retained separately in `A1.tap`. Sign-atlas checks (`gfx_gbrd_glyph_bounds`, `gfx_xb5b7_contract`, `gfx_xb5b2_contract`, `a6_shopsign_atlas`) are **88 pass, 0 fail, 0 skip/cancel/TODO** (`sign-atlas.tap`, 19.936 seconds, exit 0), including GBRd's base layout/draw digests.

The exact new-test red replay uses `base-yield.mjs`, a read-only Node load hook for the pinned base's `yield.js`. It substitutes the only changed production file; all other production files equal the pinned base. Final focused tests: base 5 pass / 2 expected assertion failures (`15 !== 3`), candidate 7 pass / 0 fail (`base-new-final.tap`, `final-new.tap`). The earlier development log `base-new-regressions.tap` also contains a fixture ABI error corrected before the final red replay; it is not counted as a product regression. No fixture/import/setup failure is used as red evidence.

Historical cases named by this task were run unchanged on both sides:

| File / exact test name | This Mac |
| --- | --- |
| `gfx_xb5bsl_slices.test.mjs` — `XB5bSLFU timing measures slow JSON saves outside every planner phase` | Passes on base and candidate; the historical failure is not reproduced here. |
| `gfx_xb5b8_contract.test.mjs` — `budget CLI exits zero only for complete measured fixture and one for actual caps x2 fixture` | Passes on base and candidate; the historical failure is not reproduced here. |
| `gfx_xb5bsl_slices.test.mjs` — `XB5bSLFU pass1 and pass2 yield inside gradual callbacks with exact dispatch tapes` | **base/env**: identical bytes 206449, actual SHA `c665cb47c205572930d387a320c5e9a9a064ec6ffb96184ceaf8b66763c229cf`, expected `8344fb6b45b96faf6addf70ac0c416ae0d37608c49e689a7a3df4b51681c8c5d`. |

Evidence: `base-inherited.tap`, `final-inherited.tap`, `inherited-comparison.json`. None of these tests or their pins changed.

## Live evidence and measurement limits

The sole live attempt **failed**: `whenSettled({timeoutMs:900000})` rejected `Street settlement timeout` while the coalesced refresh was still planning. Its script and raw evidence are `live-readiness.mjs`, `live-readiness.log`, `live-progress.jsonl`, and `live-readiness.json`. No retry was performed. `docs/XB5bRDY_REPORT.md` has an appended follow-up section and keeps a final NO-GO; it is not flipped to GO.

| Observation | Measured value |
| --- | --- |
| Runtime | Chromium 157.0.8103.51; TIER 1 / T1; native darwin/arm64 Node v24.22.2 |
| Actual GPU | `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`; lease acquired through `tools/qa/gpulock.mjs` |
| Readiness viewport | 1280×720, DPR 1; local assets; clear weather; fixed 17:20 game time; real performance clock; traffic enabled |
| Accepted initial plan | All eight passes: `[3068,17181,7155,1781,21,17,320,3216]` |
| At timeout | `ready=false`, `planning=true`, `needsInitialPlan=false`, `firstReadyAtMs=null`, `failure=null` |
| Replans / builds / cancellations / coalesced refreshes | 2 / 0 / 0 / 1 |
| Current refresh slices / macrotask yields | 2,713,800 / 10,780; last-plan elapsed remains null because that plan had not completed |
| Browser errors | 0 page errors, 86 completed HTTP errors, 85 console errors, 0 failed requests; raw URLs retained |
| Cleanup | Browser closed, owned loopback server closed, GPU lease released |

The observed timeout is not a glyph-metrics rejection and is not waived as base/env. This attempt did not reach activation, so actual browser glyph metrics were not captured and the merged fix has no completed browser activation proof from this job. The script's readiness wait lasts 900 seconds; the job's overall process times are not a successful TTR.

The Apple GPU lane was available. The planned real-GPU PC 1280×720 and phone 390×844 day/night frame phase was gated on successful settlement and was not reached. **No owner frames were captured** under `/Users/macstudio/hp-world-work/jobs-out/GBRa/owner/`; no fallback or unfinished scene is presented as ready evidence.

The orchestrator's complete A3 timing/certification run remains separate. A functional settlement timestamp alone does not establish its normalized box estimate, required after-ready frame p95, full profile matrix, real phone performance or Gate B. Those measurements are not manufactured by this report. Owner frames, if captured, are desktop Chrome viewport emulation at 1280×720 and 390×844, not a physical-phone benchmark.

## Selected tests and scope

The required selector uses the pinned SHA, never the stale local `noibo` ref:

```sh
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 7233e9b9b5bb8c72f06c7a283f2f4ffe73175974 --run
```

Initial code-only plan: 439/1437 files; with the report/knowledge files it is 441/1437, `full=false`. The run and exact `TEST_SELECT` footer will be recorded here after completion. No full suite is run.

Only `yield.js`, `gfx_xb5brdy_*.test.mjs`, the two permitted reports, and an EOF `## GBRaFU (2026-11-12)` knowledge section change. `index.js`, `sign_atlas.js`, `place.js`, and the other street source files remain byte-identical to the pinned base. Source identity and write-set checks are in `unchanged-sources.json` / `scope.json`; A1 retains the existing plan-byte, profile, lifecycle and flag contracts. Activities tabs, chess Board API v1, and fishing/kite hold split remain untouched.

STATUS: NO-GO: native Metal whenSettled timed out after 900000 ms; first readiness and owner frames unmeasured
