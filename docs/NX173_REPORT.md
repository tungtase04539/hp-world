NX173F — Landmark night/fade warming before Start

Source base: `da45091a4f46c84cb0105f6360cdc0172d5e1f99`. Tested runtime commit: `5b16bbb36e0c7d50a14eabfc3be591f64767cb64` on `mac/NX173F`. The original NX173 implementation was cherry-picked as `b2526eeb`; integration fixes are `a281680f` and `5b16bbb3`. All code commits have the requested Vietnamese message and co-author trailer. Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX173F`. Required trace copies and four owner frames also live under `/Users/macstudio/hp-world-work/jobs-out/NX173`.

The default boot path now awaits `warmAll`. The existing core warmer still runs once with its original arguments. If deferred landmarks remain, the same boot hunk releases their existing idle gate, awaits `lmProc.done`, rejects a hydration error and drains their retained owners before `boot.finish()`. Hydration also retains detached original/night/fade owners and awaits the renderer's compile promise before returning meshes to publication. Nearest-first order, original look, worker protocol and cache identity are preserved.

Only the five approved paths change: `js/lm/idle_build.js`, `js/main.js` (boot-drain hunk), `tools/qa/i1_offgraph.mjs` (one pin), `tests/nx173_lm_night_warm.test.mjs`, and this report. The pin was recomputed as SHA-256 `13857635227aa9bdb1f627aeaaf89bd621847e0ff56496515f62a0b478da2064`; both frozen computed imports and all other inventory rules are unchanged.

Validation commands are recorded exactly in [commands.txt](/Users/macstudio/hp-world-work/jobs-out/NX173F/commands.txt). Long commands use timeouts. No full suite, install, child agent, push, deployment, release, shared-server restart, credential access or write to KNOWLEDGE was performed.

| Check | Exit / result | Evidence |
| --- | --- | --- |
| A1 source contracts via `git show $BASE:<path>` | 0; 13/13 OK | [contracts-base.txt](/Users/macstudio/hp-world-work/jobs-out/NX173F/contracts-base.txt) |
| A2 exact new-test command, before runtime edits | 1; five intended failures, one RNG control pass; no setup failure/skip | [base-red.tap](/Users/macstudio/hp-world-work/jobs-out/NX173F/base-red.tap) |
| Final seven-test file against pinned source inputs | 1; six intended missing-warming/readiness failures, one control pass | [base-red-final-test.tap](/Users/macstudio/hp-world-work/jobs-out/NX173F/base-red-final-test.tap), [base-input-proof.txt](/Users/macstudio/hp-world-work/jobs-out/NX173F/base-input-proof.txt) |
| Pending-hydration regression on `a281680f` | 1; fails “Start must wait for deferred hydration” | [pending-red.tap](/Users/macstudio/hp-world-work/jobs-out/NX173F/pending-red.tap) |
| `node --test --test-concurrency=1 --test-timeout=600000 tests/nx173_lm_night_warm.test.mjs` | 0; 7/7, no skips | [final.tap](/Users/macstudio/hp-world-work/jobs-out/NX173F/final.tap) |
| PERF1, all selected LM files, I1c QA, G4a–e isolation, I1e proof | 1; 114/117; only A10 and two NX142 assertions fail identically on base | [targeted-final.tap](/Users/macstudio/hp-world-work/jobs-out/NX173F/targeted-final.tap) |
| I1e activation | 10 assertions pass; one base/env `/proc` failure; timer cleanup cap 124 on both source views | [i1e-activation-final.tap](/Users/macstudio/hp-world-work/jobs-out/NX173F/i1e-activation-final.tap), [i1e-activation-base-env.tap](/Users/macstudio/hp-world-work/jobs-out/NX173F/i1e-activation-base-env.tap) |
| Native GPU preflight; primary base/final traces | 0 / 0 / 0; Metal, actual tiers 1/2 | [gpu-preflight.json](/Users/macstudio/hp-world-work/jobs-out/NX173F/gpu-preflight.json), [gpu-acceptance.json](/Users/macstudio/hp-world-work/jobs-out/NX173F/gpu-acceptance.json) |
| Plain `gfx2=1` native GPU traces | 0; no current or transient landmark links after Start in final T1/T2 | [gpu-full-acceptance.json](/Users/macstudio/hp-world-work/jobs-out/NX173F/gpu-full-acceptance.json) |
| Owner frames and visual inspection | 0; four final + four base frames reviewed | [owner-frames.json](/Users/macstudio/hp-world-work/jobs-out/NX173F/owner-frames.json), [visual-review.md](/Users/macstudio/hp-world-work/jobs-out/NX173F/visual-review.md) |
| `node tools/diag.mjs --port <owned-loopback-port>` | 0; TIER 3, Metal, all entities OK, zero JS errors | [diag-final.log](/Users/macstudio/hp-world-work/jobs-out/NX173F/diag-final.log) |
| Selector JSON, pinned base, `--json --no-cache` | 0; `full=false`, 542/1431 selected | [selector.json](/Users/macstudio/hp-world-work/jobs-out/NX173F/selector.json) |
| Selector, pinned base, `--run --no-cache` | 1; literal result below | [selector-run.log](/Users/macstudio/hp-world-work/jobs-out/NX173F/selector-run.log) |
| Provides, frozen lines, scope, syntax, diff and brands | 0; all five Provides; no widened graph exception; brand-grep 0 hits, 77 allowed, 0 stale | [provides-and-scope.txt](/Users/macstudio/hp-world-work/jobs-out/NX173F/provides-and-scope.txt), [brands-final.txt](/Users/macstudio/hp-world-work/jobs-out/NX173F/brands-final.txt) |

```text
TEST_SELECT pass=5657 fail=119 files=542 ms=4005731 skip=22
```

All 28 failed selector files have completed pinned-base controls, with no new failing selected assertion names. The 119 failures and 22 existing skips remain visible in the literal summary; they are not counted as passes. The G17 failure includes a child viewport label in its stdout, not an independent selector assertion. See [selector-classification.json](/Users/macstudio/hp-world-work/jobs-out/NX173F/selector-classification.json).

The required dependency-log expressions were searched and recorded as locally unavailable. The task delegates admission against `final_gate.log` to trusted depsd; neither log is present in the permitted worktree. No merge markers were synthesized. All 13 source REQUIRES and all five Provides were checked directly. CACHE_VERSION=2, createLandmarkWorker and the full cacheKey line are byte-identical to base. Export declarations and the complete worker parser/protocol/serialization tail also compare byte-identically. The graph retains four frozen closures, zero unknown/missing edges and zero failed guards. See [provides-and-scope.txt](/Users/macstudio/hp-world-work/jobs-out/NX173F/provides-and-scope.txt).

GPU evidence uses `tools/qa/gpulock.mjs`, ANGLE Metal and one browser lifetime per tier per capture arm; actual `__hp.tier` and `__hp.gpu` are stored in every trace. Renderer: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. Reservation wait is 1,200,000 ms; preflight acquired immediately, so a retry was unnecessary. Each primary trace snapshots the real warmup API at Start, then records `since(snap)` and the create/release journal at 18.5 h and 21 h after 10 seconds each. The gfx2-off page attaches the existing warmupAPI for observation only.

| Tier | Arm | gfx2 | New landmark program names | Frame max ms | Frames | Pending at Start |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | base | off | lm_museum_zinc, lm_sign | 32.9 | 1228 | 12 |
| 1 | base | on | lm_museum_zinc, lm_sign | 33.2 | 1229 | 12 |
| 1 | final | off | none | 27.8 | 1229 | 0 |
| 1 | final | on | none | 29.8 | 1231 | 0 |
| 2 | base | off | lm_museum_zinc, lm_sign | 47.1 | 1227 | 12 |
| 2 | base | on | lm_museum_zinc, lm_sign | 36.0 | 1229 | 12 |
| 2 | final | off | none | 40.2 | 1232 | 0 |
| 2 | final | on | none | 41.1 | 1229 | 0 |

The four required files are [trace-t1-base.json](/Users/macstudio/hp-world-work/jobs-out/NX173F/trace-t1-base.json), [trace-t1-final.json](/Users/macstudio/hp-world-work/jobs-out/NX173F/trace-t1-final.json), [trace-t2-base.json](/Users/macstudio/hp-world-work/jobs-out/NX173F/trace-t2-base.json) and [trace-t2-final.json](/Users/macstudio/hp-world-work/jobs-out/NX173F/trace-t2-final.json). Each retains raw names/cache keys and individual frame samples. All final primary captures have zero landmark creates in the journal, complete hydration and zero pending/undrained owners at Start. TIER 2 also links unnamed non-landmark programs; no claim of zero programs overall is made.

**Night-specific laptop hitch: not reproduced on Mac.** Every base capture has zero `lm_*_night` links; the primary base captures instead show `lm_museum_zinc` and `lm_sign` after Start. This is measured non-reproduction, not an empty failed capture. Final night/fade readiness is supported by the real-GPU zero-landmark-link traces and the red-on-base key-counting regression. These measurements are not Gate B, whole-pipeline graphics certification, or owner performance approval.

Plain `gfx2=1` supplemental captures use the same pinned base source inputs and exact pinned assets:

| Tier | Arm | New/current landmark keys / transient creates | Frame max ms | Frames | Pending at Start |
| --- | --- | --- | --- | --- | --- |
| 1 | base | 0 / 4 | 196.5 | 741 | 9 |
| 2 | base | 0 / 1 | 174.2 | 629 | 10 |
| 1 | final | 0 / 0 | 57.1 | 742 | 0 |
| 2 | final | 0 / 0 | 75.8 | 642 | 0 |

The full-feature traces retain factory-only registry metadata for 38 (T1) / 14 (T2) final landmark rows. `listWarm` exposes `entry.material`, not the retained `entry.object.material`: hydration sets that object's material from its factory and awaits compileAsync directly. These rows are not pending hydration; both final captures have `complete=true`, `pending=0`, and zero current/transient landmark links after Start. Full-feature kit card/LOD2 shaders exceed Metal's 16 texture-unit limit on both base and final; this unrelated existing error is retained in the raw captures and is not a landmark or whole-pipeline approval.

The original CDN attempt and the first insufficient boot drain are preserved in `cdn-attempt/` and `pending-attempt/`. The accepted primary base traces were captured before runtime edits; [base-runtime-before-capture.diff](/Users/macstudio/hp-world-work/jobs-out/NX173F/base-runtime-before-capture.diff) is empty. Both primary arms serve exact existing pinned GLBs but retain the same three missing horizon-image requests. Owner frames and supplemental full-feature captures also serve the exact pinned horizon image. No product asset is changed. Probe source hashes are in [probe-hashes.json](/Users/macstudio/hp-world-work/jobs-out/NX173F/probe-hashes.json).

Owner frames: phone 390×844, DPR3, touch, TIER 1; PC 1280×720, DPR1, TIER 2; 10:00 and 21:00. The four final PNGs are in `/Users/macstudio/hp-world-work/jobs-out/NX173/owner/` and copied to `/Users/macstudio/hp-world-work/jobs-out/NX173F/owner/`. All eight base/final images were opened and inspected. No material, lighting, geometry or surface-appearance change was observed. Live wind, traffic, waypoint and character animation differ in phase; no pixel-identity or golden-update claim is made.

Known base/env failures and exact reproductions are retained in [base-env-failures.json](/Users/macstudio/hp-world-work/jobs-out/NX173F/base-env-failures.json) and their TAP files. They include A10 geometry/ARM snapshot, Cityx Float32 oracle, E10 environment census, X0a target/manifest audit, NX142 existing flame budgets, World1 ridge hash, NX78/NX86 Mac/Linux fixture assumptions, G17 DOM and G5b legacy-fixture parity, existing Pages source-context/deploy-guard fixtures (stub CLI only), localization inventory, and server TOUR/I1/NX140/NX143/NX144/NX145/NX90 fixtures, plus Linux `/proc` watchdogs. The unmodified assertions remain intact. Pinned input overlays replace only the three changed pre-existing source files; the rest of the runtime is byte-identical to base. The loader proof and manifest are retained. Owned watchdog fixtures were cleaned only after their assertions completed; PID birth, ancestry and cwd checks are recorded in the cleanup JSONs. The software world-cache browser test also fails identically on base/final: T1 reloads pass, then T3 times out after 900000 ms at xb2chfu_health.mjs:136 with kits not ready, only the init request, and no cache work. See [gfx-health-base-comparison.json](/Users/macstudio/hp-world-work/jobs-out/NX173F/gfx-health-base-comparison.json). Any remaining selector failures are classified in the final self-review.

Activities tabs “Đời sống phố / Câu cá & diều / Bàn cờ”, Board host API v1, fishing/kite split, assets and Gate B goldens are outside the diff and unchanged. KNOWLEDGE is read-only; the following lesson is append-ready.

## NX173 (2026-11-12)

- Registering a compile owner does not prove readiness. Default boot must drain the registry; deferred hydration must either await its own renderer compile promise before publication or complete before Start.
- Keep the existing core warmer invocation. Release the landmark idle gate and await its existing completion promise before boot.finish when work remains, then drain the new retained owners. Preserve nearest-first order and fail a rejected hydration rather than display it unready.
- Original/night owners need the real shader hooks, geometry layout, shadow state, lighting and render target. Fade owners must match the real transparent clone and retain its program across later fades.
- A factory-only row in listWarm is not a reliable pending-hydration flag when a retained object was compiled directly. Use the completion promise and actual program journal as evidence.
- Re-pin the whole-worker isolation hash only after proving the frozen computed imports, cache key, exports and worker protocol stayed byte-identical. Mac `/proc` fixture failures require a pinned-base control and cleanup of only verified owned processes.

STATUS: GO
