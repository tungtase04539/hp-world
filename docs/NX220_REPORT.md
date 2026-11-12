# NX220 mount/unmount soak

GO: the tool measured all six activity rows and control. Leak signals are findings. This is software-rendered host evidence; no visual, frame-rate, performance, or physical-phone approval is claimed.

Source SHA: `f0f47516e1ff2abe7b1259c07a04af97edda6f7e`. Branch: `mac/NX220`. Product inputs are byte-for-byte unchanged from this dispatch pin; the stale local integration ref was never a diff target. Native darwin/arm64, Apple M5 Ultra, Chrome 157.0.8103.51, tier 1. Mandatory row label: SwiftShader on Apple M5 host, not iPhone. Renderer: `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver)`. Tool SHA-256: `155349ca5a8ba359eaacb36d07d8707188a10670c1451c430dd79be1fe7c2cc6`. Main capture: 2026-11-12T10:05:24.312Z to 2026-11-12T10:17:21.422Z. No attachments, installs, GPU lease, headed browser, or external service was used.

## Capture and rule

One static loopback server and one headless browser per invocation; native animation frames remain running. The published asset pin is `0120be106238e95d8db230ce960061a1defa15ec`, served from the existing complete per-pin cache with source-tree assets taking precedence as in soak_mem. Missing-cache publication uses local git archive with a 900 s bound and atomic rename. Non-local requests are aborted; the main capture recorded 0 blocked requests, 0 HTTP failures, 0 failed requests, 0 console errors, and 0 unexpected page errors. Viewport 960x540. Query: `?qa=1&gfx2=core&qaTier=1&qaProfile=T1&quality=lite&v2=1&server=off&time=10:00&timefreeze=1&weather=clear`.

Before boot the ephemeral browser profile received `hp3d.life2.solo.v1` with rod=1, bait=200, and the selected kite=1. A recorded constant UTC offset of -4136018 ms starts V2 at game hour 10 because the rendered world-clock query does not freeze V2 shift eligibility. Native elapsed time, timers, animation frames, casts and cooldowns continue normally. No offer, rank or eligibility rule is changed. Onboarding used the existing Start/Close controls. Each activity enters through its real game adapter, proves a live board/cast/kite/task, leaves, and returns to one fixed anchor. Fishing waits for the real interaction prompt, observes HUD phase transitions without changing them, and requires consumed bait before accepting the cast proof. The observer is disconnected before leave and collection. Kite world creation occurs once through game.kite.open; later launches use that same provider world's QA hook. After endFlight(qa), the ordinary fixed-anchor relocation clears returning flight through the native session guard. Accepted job UIs are disposed after each mount. Recorded authorized solo job-store resets: 1, each with the prior task count and refusal reason; camera-dependent photo work was excluded.

Every sample settles 1.5 s after leave, runs two CDP collectGarbage calls, then reads renderer geometry/texture/program counters, CDP usedSize, a scene traversal count, and CDP window/document listener counts. CDP object handles are released after listener inspection. The first three valid cycles are warm-up. At least 11 valid cycles are required. Control post-warm-up first differences supply MAD = median(abs(d - median(d))), band = 3*MAD. OLS uses actual cycle indices. LEAK requires slope strictly greater than both band and floor: 1 count/cycle for geometry/texture/program, 262144 bytes/cycle for heap, and 0.25 count/cycle for scene/listeners. Invalid mounts retain a reason and never contribute zero.

Raw attempts and each metric's cycle/value/valid series, slope, band, floor, verdict, and mount proof are committed in docs/qa/mount_soak_mac.json, copied exactly from the main capture. Full raw sampling profiles and progress/events are under /Users/macstudio/hp-world-work/jobs-out/NX220/soak.

## Verdicts

| Row | Valid cycles | Verdict | Metrics with a leak signal |
| --- | ---: | --- | --- |
| control | 20/20 | LEAK | sceneNodes |
| chess | 20/20 | NO_LEAK | None |
| xiangqi | 20/20 | NO_LEAK | None |
| fishing | 20/20 | LEAK | heapBytes |
| kite | 20/20 | NO_LEAK | None |
| port | 20/20 | NO_LEAK | None |
| service | 20/20 | LEAK | sceneNodes |

| Row | Metric | Slope/cycle | Control band | Floor/cycle | Verdict |
| --- | --- | ---: | ---: | ---: | --- |
| control | geometries | 0.063725 | 0 | 1 | NO_LEAK |
| control | textures | 0.254902 | 0 | 1 | NO_LEAK |
| control | programs | 0.063725 | 0 | 1 | NO_LEAK |
| control | heapBytes | 87257.764706 | 174018 | 262144 | NO_LEAK |
| control | sceneNodes | 5.147059 | 0 | 0.25 | LEAK |
| control | windowListeners | 0 | 0 | 0.25 | NO_LEAK |
| control | documentListeners | 0 | 0 | 0.25 | NO_LEAK |
| chess | geometries | 0.036765 | 0 | 1 | NO_LEAK |
| chess | textures | 0 | 0 | 1 | NO_LEAK |
| chess | programs | 0 | 0 | 1 | NO_LEAK |
| chess | heapBytes | 91271.803922 | 174018 | 262144 | NO_LEAK |
| chess | sceneNodes | -4.892157 | 0 | 0.25 | NO_LEAK |
| chess | windowListeners | 0 | 0 | 0.25 | NO_LEAK |
| chess | documentListeners | 0 | 0 | 0.25 | NO_LEAK |
| xiangqi | geometries | 0.034314 | 0 | 1 | NO_LEAK |
| xiangqi | textures | -0.208333 | 0 | 1 | NO_LEAK |
| xiangqi | programs | 0 | 0 | 1 | NO_LEAK |
| xiangqi | heapBytes | 157377.607843 | 174018 | 262144 | NO_LEAK |
| xiangqi | sceneNodes | -0.098039 | 0 | 0.25 | NO_LEAK |
| xiangqi | windowListeners | 0 | 0 | 0.25 | NO_LEAK |
| xiangqi | documentListeners | 0 | 0 | 0.25 | NO_LEAK |
| fishing | geometries | 0.218137 | 0 | 1 | NO_LEAK |
| fishing | textures | 0.058824 | 0 | 1 | NO_LEAK |
| fishing | programs | 0.026961 | 0 | 1 | NO_LEAK |
| fishing | heapBytes | 323276.137255 | 174018 | 262144 | LEAK |
| fishing | sceneNodes | -4.046569 | 0 | 0.25 | NO_LEAK |
| fishing | windowListeners | 0 | 0 | 0.25 | NO_LEAK |
| fishing | documentListeners | 0 | 0 | 0.25 | NO_LEAK |
| kite | geometries | -0.02451 | 0 | 1 | NO_LEAK |
| kite | textures | -0.215686 | 0 | 1 | NO_LEAK |
| kite | programs | -0.002451 | 0 | 1 | NO_LEAK |
| kite | heapBytes | 242684.892157 | 174018 | 262144 | NO_LEAK |
| kite | sceneNodes | -2.080882 | 0 | 0.25 | NO_LEAK |
| kite | windowListeners | 0 | 0 | 0.25 | NO_LEAK |
| kite | documentListeners | 0 | 0 | 0.25 | NO_LEAK |
| port | geometries | 0.105392 | 0 | 1 | NO_LEAK |
| port | textures | 0.362745 | 0 | 1 | NO_LEAK |
| port | programs | 0.019608 | 0 | 1 | NO_LEAK |
| port | heapBytes | 31609.519608 | 174018 | 262144 | NO_LEAK |
| port | sceneNodes | -2.607843 | 0 | 0.25 | NO_LEAK |
| port | windowListeners | 0 | 0 | 0.25 | NO_LEAK |
| port | documentListeners | 0 | 0 | 0.25 | NO_LEAK |
| service | geometries | -0.10049 | 0 | 1 | NO_LEAK |
| service | textures | -0.10049 | 0 | 1 | NO_LEAK |
| service | programs | -0.04902 | 0 | 1 | NO_LEAK |
| service | heapBytes | -934.303922 | 174018 | 262144 | NO_LEAK |
| service | sceneNodes | 6.495098 | 0 | 0.25 | LEAK |
| service | windowListeners | 0 | 0 | 0.25 | NO_LEAK |
| service | documentListeners | 0 | 0 | 0.25 | NO_LEAK |

## Control repeat and noise

The separate control-only invocation retained 20 valid cycles. First control verdict: LEAK; repeat: LEAK; verdict stable. All bands not identical. This repeat is reported alongside the original; it does not replace or average away an observed signal.

| Metric | First band | Repeat band | Equal |
| --- | ---: | ---: | --- |
| geometries | 0 | 0 | yes |
| textures | 0 | 0 | yes |
| programs | 0 | 0 | yes |
| heapBytes | 174018 | 308484 | no |
| sceneNodes | 0 | 0 | yes |
| windowListeners | 0 | 0 | yes |
| documentListeners | 0 | 0 | yes |

Repeat evidence: control-repeat/mount_soak_mac.json and control-stability.json. Initial control scene-count changes occurred without an activity. Background scene residency and retained allocation samples are possible explanations to investigate; this capture does not establish causality or a hardware memory ceiling.

## Ranked findings

3 metric findings; each affected row received three additional diagnostic mount/leave cycles. Profiles retain URL/line call frames; scene UUID additions are grouped by type, name, and ancestor names; new listener records carry CDP scriptId plus mapped file/line. Allocation locations below are ranked suspects, not proof that the file owns the retained resource.

| Activity | Metric | Slope/cycle | Rank | Suspect file:line | Evidence |
| --- | --- | ---: | ---: | --- | --- |
| control | sceneNodes | 5.147059 | 1 | js/v2/solo/store.js:24 | 1573996 B sampled retained allocations; 3/3 diagnostic cycles; allocation attribution candidate |
| control | sceneNodes | 5.147059 | 2 | lib/three.core.js:11960 | 197868 B sampled retained allocations; 2/3 diagnostic cycles; allocation attribution candidate |
| control | sceneNodes | 5.147059 | 3 | lib/three.core.js:55203 | 98536 B sampled retained allocations; 2/3 diagnostic cycles; allocation attribution candidate |
| fishing | heapBytes | 323276.137255 | 1 | js/v2/solo/store.js:24 | 1574016 B sampled retained allocations; 3/3 diagnostic cycles; allocation attribution candidate |
| fishing | heapBytes | 323276.137255 | 2 | lib/three.core.js:11960 | 594876 B sampled retained allocations; 3/3 diagnostic cycles; allocation attribution candidate |
| fishing | heapBytes | 323276.137255 | 3 | lib/jsm/loaders/GLTFLoader.js:430 | 361564 B sampled retained allocations; 3/3 diagnostic cycles; allocation attribution candidate |
| service | sceneNodes | 6.495098 | 1 | js/v2/solo/store.js:24 | 1574016 B sampled retained allocations; 3/3 diagnostic cycles; allocation attribution candidate |
| service | sceneNodes | 6.495098 | 2 | lib/three.core.js:11960 | 98548 B sampled retained allocations; 2/3 diagnostic cycles; allocation attribution candidate |
| service | sceneNodes | 6.495098 | 3 | js/traffic_control.js:370 | 98472 B sampled retained allocations; 3/3 diagnostic cycles; allocation attribution candidate |

The complete ranking, allocation bytes and functions, listener details, UUID groups, and diagnostic errors are in the published JSON. Diagnostic errors: 0. No product fixes were made.

## Regression and selected validation

The test was written first. base-red.tap failed with ERR_MODULE_NOT_FOUND for the absent module, without setup/skip/TODO failure. The final test bytes were also replayed as a test overlay on the pinned base with the four candidate additions absent except the regression itself: base-red-final.tap has the same missing-module failure. final.tap passes all 11 new tests. Coverage includes hand-computed MAD=1/band=3 (difference median=2.5), +2 geometry growth, +/-1 jitter, heap +300/+100 KiB, first-use plateau, strict thresholds, insufficient/invalid cycles, actual cycle indices, import inertness, every Provides regex, and replay of the published measured artifact.

Selector: full=false, 45/1460 selected files. Literal result:

```text
TEST_SELECT pass=599 fail=14 files=45 ms=927524 skip=10
```

All 14 selected failures are base/env under the binding Mac rule: the exact final and pinned-base replays have identical failed names, assertion/error codes and group exit statuses (5 root/census, 7 V2, 2 pages). None is a new or changed-test failure.

| Existing file | Failed cases | Evidence/cause |
| --- | ---: | --- |
| tests/e10_hermetic_census.test.mjs | 1 | Existing nk1b host-path census row |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | Linux supervisor/process fixture on native Mac |
| tests/v2/i1e_activation.test.mjs | 1 | ENOENT reading /proc during descendant cleanup |
| tests/v2/nx07_migration_scope.test.mjs | 2 | Linux-only migration supervisor |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | Linux /proc/prctl process fixture |
| tests/pages/build_pages.test.mjs | 2 | Same pinned public-plan refusals and consequent stub-login dry-run exit assertion |

The already-failed I1e interval fixture held its worker open. Only the verified NX220-owned fixture tree was terminated on the selector and both exact replays; assertions and sources were untouched and failure results remain visible. See fixture-cleanup.jsonl. The first comparison setup incorrectly shared its index with scratch repositories; its extra inventory failure is retained as index-scope-first-* and excluded from the corrected comparison. The corrected native Git shim scopes the temporary index only to this source worktree.

The standalone E10 census has the same inherited tests/npc5/nk1b.test.mjs host-path failure on base and final; it never flags the new NX220 test. No census or allow row was changed. Exact base comparisons use a temporary index at the pin scoped only to the source worktree; fixture repositories keep their native indexes. They temporarily remove only the four new candidate files and restore them in finally; existing tracked source bytes are verified unchanged. See selected-base.tap, base-comparison.json, census-base.tap, and census-final.tap. No full suite was run.

Earlier non-acceptance captures remain separate from the published artifact. Each used the same bounded CLI, with its original log retained:

| Output directory | Exit | Why it is not acceptance evidence |
| --- | ---: | --- |
| smoke | 1 | One-cycle adapter check; service reset seam then corrected |
| soak-exploratory | 1 | Interrupted after a late cast-proof read exposed a race; progress retained |
| soak-timed-out | 1 | Cast polling and waiting for kite return before anchor relocation timed out |
| adapter-smoke | 1 | Eight valid fishing cycles; kite return wait still timed out |
| kite-smoke | 1 | Three valid kite cycles; intentionally below the 11-cycle statistical minimum |
| soak-shift-closed | 1 | Port offers closed on V2's separate UTC clock; working-hour setup then added |

| Command | Exit | Evidence |
| --- | ---: | --- |
| `node /Users/macstudio/hp-world-work/jobs-out/NX220/dl.mjs 300 node --test --test-reporter=tap tests/qa/nx220_mount_soak.test.mjs > /Users/macstudio/hp-world-work/jobs-out/NX220/base-red.tap` | 1 | base-red.tap |
| `node /Users/macstudio/hp-world-work/jobs-out/NX220/dl.mjs 300 node /Users/macstudio/hp-world-work/jobs-out/NX220/base_compare.mjs tests/qa/nx220_mount_soak.test.mjs` | 1 | base-red-final.tap |
| `node /Users/macstudio/hp-world-work/jobs-out/NX220/dl.mjs 300 node --test --test-reporter=tap tests/qa/nx220_mount_soak.test.mjs > /Users/macstudio/hp-world-work/jobs-out/NX220/final.tap` | 0 | final.tap |
| `node /Users/macstudio/hp-world-work/jobs-out/NX220/dl.mjs 6000 node tools/qa/mac/mount_soak.mjs --out /Users/macstudio/hp-world-work/jobs-out/NX220/soak --cycles 20` | 0 | soak.log |
| `node /Users/macstudio/hp-world-work/jobs-out/NX220/dl.mjs 6000 node tools/qa/mac/mount_soak.mjs --out /Users/macstudio/hp-world-work/jobs-out/NX220/control-repeat --cycles 20 --only control` | 0 | control-repeat.log |
| `node /Users/macstudio/hp-world-work/jobs-out/NX220/dl.mjs 120 node /Users/macstudio/hp-world-work/jobs-out/NX220/verify_capture.mjs /Users/macstudio/hp-world-work/jobs-out/NX220/soak` | 0 | soak/verification.json |
| `node /Users/macstudio/hp-world-work/jobs-out/NX220/dl.mjs 120 node /Users/macstudio/hp-world-work/jobs-out/NX220/verify_capture.mjs /Users/macstudio/hp-world-work/jobs-out/NX220/control-repeat` | 0 | control-repeat/verification.json |
| `node /Users/macstudio/hp-world-work/jobs-out/NX220/dl.mjs 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base f0f47516e1ff2abe7b1259c07a04af97edda6f7e --json --no-cache` | 0 | selector.json |
| `node /Users/macstudio/hp-world-work/jobs-out/NX220/dl.mjs 60 node --test --test-reporter=tap tests/e10_hermetic_census.test.mjs` | 1 | census-final.tap |
| `GIT_INDEX_FILE=/Users/macstudio/hp-world-work/jobs-out/NX220/base.index node /Users/macstudio/hp-world-work/jobs-out/NX220/dl.mjs 60 node --test --test-reporter=tap tests/e10_hermetic_census.test.mjs` | 1 | census-base.tap |
| `node /Users/macstudio/hp-world-work/jobs-out/NX220/dl.mjs 120 node /Users/macstudio/hp-world-work/jobs-out/NX220/contracts.mjs` | 0 | contracts.json |
| `node /Users/macstudio/hp-world-work/jobs-out/NX220/dl.mjs 120 node /Users/macstudio/hp-world-work/jobs-out/NX220/audit.mjs` | 0 | audit.json |
| `node /Users/macstudio/hp-world-work/jobs-out/NX220/dl.mjs 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base f0f47516e1ff2abe7b1259c07a04af97edda6f7e --run --no-cache` | 1 | selected.log |
| `node /Users/macstudio/hp-world-work/jobs-out/NX220/dl.mjs 1200 node /Users/macstudio/hp-world-work/jobs-out/NX220/final_compare.mjs tests/e10_hermetic_census.test.mjs tests/nx86_mackit_negative_fixture.test.mjs tests/pages/build_pages.test.mjs tests/v2/i1e_activation.test.mjs tests/v2/nx07_migration_scope.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 1 | selected-final-exact.tap |
| `node /Users/macstudio/hp-world-work/jobs-out/NX220/dl.mjs 1200 node /Users/macstudio/hp-world-work/jobs-out/NX220/base_compare.mjs tests/e10_hermetic_census.test.mjs tests/nx86_mackit_negative_fixture.test.mjs tests/pages/build_pages.test.mjs tests/v2/i1e_activation.test.mjs tests/v2/nx07_migration_scope.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 1 | selected-base.tap |

## Contracts, scope, and brands

All 14 REQUIRES symbols pass on the pin and current tree. The new module is absent on the pin. All five genuine dependency markers were read from the named final_gate.log, with their merge commits reachable from the pin; markers were never written or synthesized. See contracts.json and dependency-markers.txt.

| Provides | Result | Behavior evidence |
| --- | --- | --- |
| tools/qa/mac/mount_soak.mjs: `export const SOAK_SCHEMA\s*=\s*['"]mount-soak\/1['"]` | PASS | final.tap and main artifact replay |
| tools/qa/mac/mount_soak.mjs: `export function analyzeMountSoak\b` | PASS | final.tap and main artifact replay |
| tools/qa/mac/mount_soak.mjs: `export function madBand\b` | PASS | final.tap and main artifact replay |
| tools/qa/mac/mount_soak.mjs: `export function slopePerCycle\b` | PASS | final.tap and main artifact replay |
| docs/qa/mount_soak_mac.json: `"schema"\s*:\s*"mount-soak\/1"` | PASS | final.tap and main artifact replay |

Only the four WRITE_SET files are changed/staged. Product paths, other tools, knowledge, assets, generated fixtures, logs, and queues remain unchanged. Scope/status, allowlist validation, raw brandHits, and scanBrandText output are in audit.json. The literal hardware label and raw renderer identity necessarily retain the task-mandated platform names; technical matches are reported explicitly and no new allowlist entry or commercial text was added. Markdown prose is JSON-quoted only for the JavaScript scanner, with raw brandHits retained on the original text.

```text
docs/NX220_REPORT.md               |   203 +
 docs/qa/mount_soak_mac.json        | 64460 +++++++++++++++++++++++++++++++++++
 tests/qa/nx220_mount_soak.test.mjs |   209 +
 tools/qa/mac/mount_soak.mjs        |   611 +
 4 files changed, 65483 insertions(+)
```

## Gaps and limits

This is one 20-cycle software-rendered lifetime per row on one host and one control-only repeat. The strict detector can flag control/background residency; findings require causal investigation. Counts are not resource byte sizes, and CDP heap is not total process memory or hardware memory. No real-device, visual, performance, or release approval is inferred. Inherited test failures are listed as base/env under the dispatch rule and remain visible for Linux CI. Full command evidence and the mandatory final self-review are in /Users/macstudio/hp-world-work/jobs-out/NX220; the report copy there is byte-identical to this file.

## NX220 (2026-11-12)

- A mount/leave memory probe must prove that the board is playing, fishing has a cast, the installed kite session is active, or the runner has a task and UI before accepting a cycle. A refused mount is UNMEASURED, never a zero-valued sample.
- Discard warm-up before computing control differences; use three times their MAD and strict slope/floor comparisons. Preserve raw cycles and the independent control repeat, including any unstable control verdict.
- Solo job acceptance survives UI disposal. If the next acceptance is refused, reset only the authorized solo jobs key and record the reason. Kite relaunches must reuse the provider's first world and respect its cooldown.
- The rendered timefreeze query does not freeze V2 jobs UTC. Seed the ephemeral browser at working hours with a constant UTC offset, preserving native elapsed time and all eligibility rules. Record the offset and observed job hours.
- Release CDP listener handles after inspection. Sampling call frames and scene/listener diffs identify suspects, while software-rendered host evidence does not certify phone memory or frame rate.

STATUS: GO
