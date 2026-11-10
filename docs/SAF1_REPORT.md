# SAF1 — native Safari rendering and Apple GPU classification

Date: 2026-11-10. Base: `f11ab9d8682093194d476e0c9ff1a71741706f3b` (noibo). Branch: `mac/SAF1c`.

Native Safari 27.2 now renders the game at Lite and automatic/default quality. The fix preserves the initialized landmark-worker handler when WebKit evaluates the worker entry a second time. Safari's generic `Apple GPU` now selects TIER 3 in Auto; iPhone/iPad still default to TIER 1. Chrome's controlled worker pixels match the base. Overall integration is **NO-GO** because selected Mac validation remains red, including confirmed baseline failures and unavailable test inputs.

## Failure and smallest fix

The unchanged base was observed for 125 seconds through system `safaridriver`. It stalled at **“Cây xanh, vườn hoa… 68%”**, displayed the recoverable load-failure dialog, and never published `window.__hp`. Three WebGL2 contexts were successfully created, including the actual game canvas with `powerPreference: high-performance`. No shader had been compiled or linked. This was a JavaScript worker-bootstrap failure, not an observed shader/context-allocation failure or tab memory kill.

WebDriver `execute/sync` installed `window.onerror`, `unhandledrejection`, console error/warning capture, WebGL context/compile/link inspection, and worker-error capture immediately after navigation. Only the dynamic `bootguard.js` response was held until installation, to avoid losing early diagnostics. Polls and screenshots are preserved. Re-awaiting the already-failed `main.js` import exposed its caught rejection; the production boot dialog had swallowed that error.

Safari's `Error.stack` omitted the message. A diagnostic-only response substitution preserved `String(error)` and traced entry into `workerMain()`. The same module URL entered twice, first with `__LM_WORKER=false`, then with it already true. The second entry replaced `globalThis.onmessage` with a new closure. The first closure finished `init`; the following `plan` was dispatched to the second closure, where `state` was undefined:

```text
TypeError: undefined is not an object (evaluating 'state.signature')
plan@…/js/lm/idle_build.js:458:35
```

Chrome/ANGLE Metal entered once. The production change adds the existing worker-global marker to the bootstrap condition. No builders, shaders, texture codecs, rendering flags, or quality settings are changed by this guard. Existing Worker/OffscreenCanvas feature checks and the local fallback remain in place. Worker error replies now include both `String(error)` and the stack so WebKit errors remain diagnosable. The existing source hash automatically invalidates cached packets after this source change.

The reviewed computed-import audit also pins this worker's source. Its pin was refreshed after comparing parsed import edges with the base: all three expressions/targets are identical. The final graph retains four frozen exceptions, zero unknown or missing edges, and all verified guards. [Audit comparison](/Users/macstudio/hp-world-work/jobs-out/SAF1c/offgraph-final.json). This fixes the isolation failures caused by the stale pin in the first selected run without widening the graph's allowed imports.

Evidence: [base screenshot](/Users/macstudio/hp-world-work/jobs-out/SAF1c/before-safari-lite.png), [125-second base log](/Users/macstudio/hp-world-work/jobs-out/SAF1c/before-safari-lite.json), [double-entry trace and complete error](/Users/macstudio/hp-world-work/jobs-out/SAF1c/diagnostic-safari-reentry.json).

The first collector counted two deliberately released temporary capability-probe contexts as lost contexts. The diagnostic and final collectors distinguish those probes from the game canvas. Those two expected probe releases are not evidence of a game context loss.

## Native browser evidence

Hardware independently reports **Apple M5 Ultra, 30 CPU cores, 103,079,215,104 bytes (96 GiB) RAM**. Safari exposes only eight logical CPUs and no `navigator.deviceMemory`; hardware quality is not inferred from those limited browser hints. Browsers were sequential, under `mac_gpulock.mjs run --timeout-sec …`; no software renderer, D3D11, push, deployment, release, or server restart was used.

| Run | Automatic/explicit TIER | WebGL2 | Last renderer calls | Main scene calls / triangles | Shader compile / link failures | Page / rejection / console errors |
| --- | --- | --- | --- | --- | --- | --- |
| Safari base, explicit Lite | 1 from device log | Contexts created; no game readiness | No `__hp` | Not reached | 0 / 0; zero attempts | Caught worker failure above |
| Safari fixed, explicit Lite | 1 | true | 409 | 409 / 1,148,008 | 0 / 0 (184 compiles, 92 links) | 0 / 0 / 0 |
| Safari fixed, default Auto | 3 | true | 1 | 356 / 2,150,819 | 0 / 0 (368 compiles, 184 links) | 0 / 0 / 0 |
| Chrome base, default Auto | 3 | true | 1 | Baseline classification smoke | 0 / 0 | 0 / 0 / 0 |
| Chrome fixed, default Auto | 3 | true | 1 | 359 / 2,194,991 | 0 / 0 (368 compiles, 184 links) | 0 / 0 / 0 |

The default renderer's final call is the post-processing screen pass; the collector separately observes the actual main-scene render. Both final Safari captures select a character through the real UI, hide the title screen, and show the game. All procedural landmarks finish with `fallback=false`, `pending=0`, `complete=true`, `error=null`. Each run continues for five seconds after visible entry before its final error sample and screenshot. These short functional checks are not a performance or long-duration memory certification.

[Lite game screenshot](/Users/macstudio/hp-world-work/jobs-out/SAF1c/final-safari-lite.png) · [Lite raw evidence](/Users/macstudio/hp-world-work/jobs-out/SAF1c/final-safari-lite.json) · [default game screenshot](/Users/macstudio/hp-world-work/jobs-out/SAF1c/final-safari-default.png) · [default raw evidence](/Users/macstudio/hp-world-work/jobs-out/SAF1c/final-safari-default.json).

[Chrome final game screenshot](/Users/macstudio/hp-world-work/jobs-out/SAF1c/final-chrome-default.png) · [Chrome final raw evidence](/Users/macstudio/hp-world-work/jobs-out/SAF1c/final-chrome-default.json). Chrome also enters visible play with Auto TIER 3 and no page errors; four non-initial landmarks were still queued at its short final sample. Completion of all fourteen outputs is covered separately by the controlled fixture below.

The onboarding Chrome URL was `?quality=lite&qa=1`; TIER 1 was the intended explicit override. On the unchanged base, an automatic run reports `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)` and already selects TIER 3. Safari instead reports `Apple GPU`, which the base placed at TIER 2. The renderer-family regex now recognizes that generic Apple name alongside `Apple M…`. The existing iOS safety check and explicit settings run first. Ordinary desktop touch and UA strings do not demote quality; the synthetic Android-UA/Apple-GPU table case now also follows the GPU. Real Android Adreno/Mali/unknown defaults, software detection, iPhone/iPad safeguards, and explicit Lite/Medium/High choices retain their behavior.

## APIs, assets and memory limits

Safari provides Worker, OffscreenCanvas, createImageBitmap, WebAssembly, lookbehind, regex indices, Unicode properties and Unicode sets. `SharedArrayBuffer` is unavailable and `crossOriginIsolated=false` on this ordinary loopback origin. Those conditions are unchanged in the successful runs. ASTC/ETC/S3TC compressed-texture extensions and `KHR_parallel_shader_compile` are present. No missing regex or WebGL API was observed to cause this failure; successful worker initialization and later rendering demonstrate that the default startup does not require WASM threads here.

Safari provides no `performance.memory`, so its page heap is recorded as unavailable. Renderer geometry/texture counts and separate process-RSS snapshots are preserved in JSON. RSS includes shared browser/WebKit processes and is not page heap or GPU memory. No claim is made about peak VRAM, physical iPhone behavior, or the previously reported iPhone memory kills.

Final renderer inventories: Safari Lite 1,332 geometries / 199 textures; Safari Auto 509 / 171; Chrome Auto 517 / 169. Chrome's final `usedJSHeapSize` is 545,610,137 bytes; it is a point-in-time browser estimate, not a peak or a Safari comparison.

This source worktree lacks pinned GLB, horizon and audio assets. The raw HTTP logs retain all 404s, including N1, some NPC LODs, Lê Chân GLB, horizon and audio. Existing fallbacks render the character/world without page exceptions; missing assets are not suppressed or replaced by invented fixtures. This is source-runtime compatibility evidence, not a complete packaged-asset release certification. The unchanged Chrome/base run also records missing assets.

## Regression and selected tests

The new `tests/saf1_webkit.test.mjs` was first run while product sources still matched the requested base. It failed on both intended bugs: re-evaluation replaced the worker handler, and generic Apple GPU returned TIER 2 instead of 3. The phone/override check passed. The fixed version passes all three tests. The re-entry test executes the real worker source in separate module-like scopes sharing a worker global, and asserts handler/document identity across evaluation. The classification table covers named M-series GPUs, ANGLE Metal, generic Apple GPU, touch desktops, iPhone/iPad, Android, software and explicit overrides.

[Fails-on-base log](/Users/macstudio/hp-world-work/jobs-out/SAF1c/regression-base.log) · [focused final log](/Users/macstudio/hp-world-work/jobs-out/SAF1c/regression-final.log).

The required selector command was run against the supplied SHA, without `--full`, with serial concurrency and an external command deadline:

```text
node /Users/macstudio/hp-world-work/mac-kit/mac_gpulock.mjs run --timeout-sec 1200 -- node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base f11ab9d8682093194d476e0c9ff1a71741706f3b --run --concurrency 1 --test-timeout 180000
```

Initial selection: **204 / 1,245 files, full=no**. The command completed with exit 1 and printed exactly:

```text
TEST_SELECT pass=1700 fail=106 files=204 ms=1197989 skip=25
```

This first run includes the stale worker-source-pin failures identified during validation; it is not claimed to be a green final-source run. The new SAF1 regression passed within it. The final selector plan covers 206 files after the pin and documentation updates. The two newly selected files (`gfx_ao1a_bake`, `solo_public`) are included in the follow-up checks. No full suite has been run.

After refreshing the reviewed pin, **16 focused files: 92 pass, 2 fail, 0 skip**. Worker re-entry, Apple/phone classification, A11 budgets/fallback/cache, REL1 source/release import rewriting, the new selections, all G4 graph isolation tests, I1c guard/frozen-import mutation checks, and I1e graph/planner checks pass. The only remaining focused failures are G3a/G3c's existing `NX21_CRANE_LAYOUT: 390x844 host rectangles predictor clipped outside stage` fixture assertion.

Those two layout failures, plus the selected A10 and WORLD1 strict geometry-hash failures, were reproduced with all three changed executable files restored temporarily to the requested base (`device.js`, `idle_build.js`, `i1_offgraph.mjs`): **7 pass / 4 fail**. Final bytes were restored in `finally` and their hashes verified. This confirms those four failures predate SAF1; it does not assert that every initial failure has been baselined. Other unresolved selected failures include missing `@electric-sql/pglite`, missing asset/fixture inputs, stale shader audit expectations, and strict platform-sensitive numeric snapshots. They remain integration blockers in this environment.

[Full selector log](/Users/macstudio/hp-world-work/jobs-out/SAF1c/test-select.log) · [30 failed-file names](/Users/macstudio/hp-world-work/jobs-out/SAF1c/selected-failed-files.json) · [final focused checks](/Users/macstudio/hp-world-work/jobs-out/SAF1c/focused-final.log) · [confirmed baseline failures](/Users/macstudio/hp-world-work/jobs-out/SAF1c/inherited-base-failures.log) · [base/restoration record](/Users/macstudio/hp-world-work/jobs-out/SAF1c/inherited-base-result.json).

The FIX2FU watchdog tests assume Linux `/proc` on non-Windows platforms, fail on macOS, and leave their own detached children behind. Only those exact owned PIDs were stopped; cleanup is recorded in `test-watchdog-cleanup.json`. The kit world-cache test overrides the CLI deadline with a 40-minute subtest timeout and did not finish within the intended three-minute file budget; its owned process and Chrome descendants were stopped after 194 seconds, recorded in `test-health-timeout.json`. Neither interrupted file is counted as passing. The I1e smoke cleanup test also failed on `/proc`; its exact owned fixture children were stopped, recorded in `test-i1e-cleanup.json`. That test file then exited itself. Other selected fixture/audit failures are preserved in the raw selector log.

## Chrome parity and reproducibility

Controlled Chrome comparison **passes 28/28 landmark/profile pairs**, including a final/final control: all fourteen worker packets at TIER 1 and 3, `gfx2=0`, rendered on native ANGLE Metal / Apple M5 Ultra. All six sequential contexts have WebGL2 and zero page/console errors. Geometry typed-array bytes, texture pixel bytes, material properties (excluding generated UUIDs), triangle/call counts, and raw 640×480 RGBA pixels match the base exactly. All 84 native PNG captures are retained.

The fixture serves base bytes of the two changed runtime modules from `git show` and final bytes from the worktree; all remaining runtime sources are unchanged between those revisions. Both variants receive the same deterministic worker RNG initialization. It builds real worker packets, hydrates their real materials/geometry, and uses an actual WebGL2 renderer. Its scope is isolated landmark output, not a claim of deterministic whole-world screenshots or measured FPS. [Parity metrics and hashes](/Users/macstudio/hp-world-work/jobs-out/SAF1c/parity/report.json) · [example base Opera](/Users/macstudio/hp-world-work/jobs-out/SAF1c/parity/base-t3-nhahat.png) · [identical final Opera](/Users/macstudio/hp-world-work/jobs-out/SAF1c/parity/final-t3-nhahat.png).

The complete raw evidence and executable host probes are under `/Users/macstudio/hp-world-work/jobs-out/SAF1c/`: `saf1_probe.mjs`, `saf1_parity.mjs`, JSON/PNG captures, selector and regression logs, and `evidence-summary.json`. The probes use ephemeral loopback servers and close their owned WebDriver/browser sessions in `finally` blocks. Product code is committed only on `mac/SAF1c`; no push or deployment is authorized or performed.

STATUS: NO-GO: Safari/Apple compatibility checks pass, but selected Mac integration tests remain red (baseline fixtures, missing dependencies/assets, and /proc-only tooling)
