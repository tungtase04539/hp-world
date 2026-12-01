# SC05FU — decoration text and plain rear face

Pinned base: `1aa0c2629f1b0c727f3f810a8ad5045aa57296ac`; branch: `mac/SC05FU`.
Worktree: `/Users/macstudio/hp-world-work/macq/wt/SC05FU`.
Evidence (E): `/Users/macstudio/hp-world-work/jobs-out/SC05FU`. Native darwin/arm64, Node v24.22.2.

The banner now uses the registered UI text contract and has a text-free red rear face in the existing instanced draw. The SC05 publication blocker is fixed. All owned checks and the prescribed eight-file regression pass. The selected regression completed all 365 files. Its 30 failures reproduce on the pinned base; all owned checks pass.

## Implementation and consumer contract

- Named imports from `js/shared/ui_text.js` route caller data through `contentText(table, 'banner', lang)`, `uiUpper`, `uiPlain` for measurement, and `drawUiText` for drawing. The font subset request also uses `uiPlain(contentText(..., 'vi'))`. Internal caption names avoid signage-callee classification.
- Register `content/schools/decor.json` at the importing/fetching caller with `contentTable` or `loadContentTable`, then pass the registered table by reference. The renderer neither fetches nor registers/clones/replaces the supplied table. Tests register JSON where read and exercise a distinct, frozen NFD VI/EN table, proving caller content, NFC uppercase output, one initial draw and exactly one font repaint.
- One FrontSide Lambert material renders both correctly wound quads in the same indexed geometry. Front UVs retain the original text. Rear UVs are constant at the centre of a texel in the red margin. There is no extra mesh, material group, texture, canvas draw or render call. Actual geometry counts drive stats.
- The banner height remains `clamp((w + .6) / 8, .6, 1)`. Font sizing, texture dimensions, `ready`/repaint/disposal behaviour, resident-resource reuse, and the typographic apostrophe are preserved.
- The five Provides contracts remain present: `schoolDecorOn`, `createDecorWindow`, `createDecorLayer`, `createFlagLayer`, and `schools.decor/1`. Public factory signatures/returned methods remain unchanged. `flags.js`, `window.js`, `decor.json`, UI text helpers, scanners, publication manifest and baselines match the pinned base byte for byte; see `api-and-protected.json`.

## Acceptance A0–A5

- A0 PASS: source preconditions match (`createDecorLayer` and `drawUiText` exports); five Provides checks pass. No attachment or auth home was read.
- A1 PASS: exact `checkContent(file, releaseText(file, source).check, rules, source)` returns zero errors for decor, flags and window. No scanner/manifest/baseline edit. `policy-comparison.json` records zero added global errors.
- A2 PASS: the new publication and reverse-face assertions fail on pinned base for the actual defects, with 11 pass / 2 fail / 0 skip / 0 TODO (`base-red.out`, `base-red-isolated.out`). Final tests remain 13/13 in three plain and three preloaded runs (`final-plain-{1,2,3}.out`, `final-preload-{1,2,3}.out`), zero skips/TODOs.
- A3 PASS for owned policy gates and the prescribed regression: 82 pass / 0 fail / 0 skip / 0 TODO (`regression.out`). The broader selector completed with 3,497 pass / 30 base/env fail / 16 skip across 365 files; details below.
- A4 PASS: CPU geometry/raycast/UV/resource tests and all 12 tier × N budget rows pass (`budgets.json`). Appearance, shader compilation and real GPU performance remain SC08 acceptance.
- A5 PASS: only `js/schools/decor.js`, `tests/schools/sc05_decor.test.mjs`, and this report change. `git diff --check` passes. KNOWLEDGE.md remains outside WRITE_SET; the integration notes below retain the relevant lesson.

## Checks and evidence

All long commands use the job-owned `deadline.mjs` watchdog. It records the command, exit, duration and any ancestry/cwd-verified signal in `*.result.json`. Job temporary files use `E/tmp`. No full suite is run.

| Check | Pinned base | Candidate | Evidence |
|---|---|---|---|
| New SC05FU regressions, plain Node | 11 pass / 2 expected fail | 13 pass × 3 | `base-red-isolated.out`, `final-plain-*.out` |
| SC05 tests with `--import ./tests/net/register.mjs` | — | 13 pass × 3 | `final-preload-*.out` |
| Prescribed eight-file regression | — | 82 pass, exit 0 | `regression.out` |
| `check_i18n_content.mjs --ci` | exit 0; 167 findings | identical stdout; exit 0 | `base-i18n-content.out`, `candidate-i18n-content.out` |
| `check_i18n_js.mjs --ci` | exit 0; 9,071 strict findings | identical stdout; exit 0 | `base-i18n-js.out`, `candidate-i18n-js.out` |
| `ci_brand_grep.mjs` | exit 0 | identical stdout; exit 0 | `base-brand.out`, `candidate-brand.out` |
| `nx131_js_scan.test.mjs` | 13 pass / 0 fail | all 13 pass in regression | `base-nx131.out`, `regression.out` |
| `pre_c2c_content.mjs` | exit 1; 801 errors | exit 1; 798 errors; zero new | `base-publication.out`, `candidate-publication.out` |
| Committed HEAD publication plan | 1,036 inherited refusals in base tests | 1,033 refusals; all three owned modules included and zero owned findings | `base-pages.out`, `committed-plan.json` |

The spec's 11 owned / 1,950 historical counts do not describe this pinned checkout's newer checker. Its actual base has three decor `Unsupported call in text flow` findings. Exactly those three disappear; the other 798 errors are unchanged. Decor, flags and window each have zero findings. The nonzero global exit is inherited publication debt, not an owned blocker.

Exact prescribed regression (600-second outer deadline, 180-second file deadline):

```text
node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 --test-timeout=180000 tests/schools/sc05_decor.test.mjs tests/nq/nq06_ceremony.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/a14_phone_icons.test.mjs tests/i18n/nx131_js_scan.test.mjs tests/rel1_worker_imports.test.mjs tests/a11_lm_budget.test.mjs
```

## Selected regression and base/env

The required selector completed within its 7,200-second outer deadline and 300,000 ms test deadline, exit 1 for inherited failures:

```text
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 1aa0c2629f1b0c727f3f810a8ad5045aa57296ac --run --test-timeout 300000
TEST_SELECT pass=3497 fail=30 files=365 ms=3045596 skip=16
```

Selection was `365/1633 full=no`: 40 root/net, 54 v2, 7 pages, 30 other and 234 server files. The final three-file diff selects the same 365 files as the initial two-file code/test diff (`selection-report.out`). Every planned file ran; no full suite and no selector continuation were needed. Existing skips remain skips; no assertion or skip was added to bypass an environment failure.

`selected-base-comparison.json` matches all 30 failures by file, test name, source location, error message and available scalar assertion values, plus NX83 issue witnesses. Normalization only removes checkout roots, `/proc` task PIDs and the randomized NX140 evidence directory. The SEVb historical Unicode check retains the exact same 25 offending lines and hash on both trees. Raw logs are retained.

| Selected file | Base/env failures | Reason / base evidence |
|---|---:|---|
| `tests/fix2fu_watchdog.test.mjs` | 3 | Linux `/proc` absent; `base-fix2fu.out` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | Darwin lacks Linux `prctl`; `base-nx86.out` |
| `tests/v2/i1e_activation.test.mjs` | 1 | Linux `/proc` absent; `base-i1e-activation.out` |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | NX75 supervisor requires Linux; `base-nx07.out` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | Same Linux supervisor/startup assertions; `base-nx75.out` |
| `tests/v2/sevb_shelter.test.mjs` | 1 | Historical Unicode diff already fails; `base-sevb.out` |
| `tests/pages/build_pages.test.mjs` | 2 | Existing publication refusals block plan/stub dry run; `base-pages.out` |
| `tests/pages/glb_parts.test.mjs` | 1 | Same publication refusals; `base-pages.out` |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 3 | Same fixture barrier/input-lifetime issues; `base-pages.out` |
| `server/test/i1a_economy.test.js` | 1 | Linux `/work` directory absent; `base-i1a-economy.out` |
| `server/test/i1e_internal.test.js` | 1 | Linux `/proc/self/task/<pid>/children` absent; `base-i1e-internal.out` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 | Intermittent handler observation and host RSS ceiling; `base-nx140.out`, `base-nx140-handlers.out` |
| `server/test/nx170_actor_gate.test.js` | 1 | Stale reviewed census assertion; `base-census.out` |
| `server/test/nx196_platform_gate.test.js` | 1 | Stale reviewed census assertion; `base-census.out` |
| `server/test/nx197_social_gate.test.js` | 1 | Stale reviewed census assertion; `base-census.out` |
| `server/test/nx203_safety_routes.test.js` | 1 | Stale exact-row census assertion; `base-census.out` |

The first NX140 base run passed the synchronous observer and failed the asynchronous observer and RSS case. The focused base repeat failed the synchronous observer and passed the asynchronous observer; the candidate repeat failed both with the same `false !== true` assertion. Thus each selected failure is reproduced on base; the retries also expose the intermittent observer behaviour. No result is relabelled as a pass.

Base comparisons used a detached worktree on the exact pinned SHA, the supplied preinstalled dependencies and the same Mac preload. The isolated base control ran the exact final SC05 test file. The base worktree was removed after comparisons.

The `/proc` watchdog failures retained session-owned fixtures. Their cleanup records (`*-cleanup.json`, `base-fix2fu.result.json`) verify fresh PID ancestry, identity and cwd before signals. FIX2FU required stopping its busy child and timer-retaining worker; I1e required stopping its own child/grandchild. The original assertion failures remain in the logs. No foreign process or port was signalled or freed.

The owned gates use Node and fake 2D canvases. The selector ran its existing planned tests without filtering browser-oriented cases; the deploy guard test uses its stub_wrangler dry run, not a Cloudflare account. No GPU appearance claim is made.

## CPU budgets and integration notes

| Tier | Banner tris | Bunting tris | Decor tris per school | Decor calls | Texture MiB, decor + flags | With mips MiB |
|---|---:|---:|---:|---:|---:|---:|
| T0 | 4 | 36 | 40 | 2 | 0.132813 | 0.177083 |
| T1 | 4 | 60 | 64 | 2 | 0.148438 | 0.197917 |
| T2 | 4 | 108 | 112 | 2 | 0.546875 | 0.729167 |
| T3 | 4 | 108 | 112 | 2 | 0.546875 | 0.729167 |

N=1/10/60 preserves two city-wide decoration calls, banner <=12 tris, and total <=120 tris per school. These are actual CPU geometry/canvas counts, not GPU measurements. Front/back raycasts verify culling, winding and UVs without claiming raster appearance.

SC06/SC07 must pass registered tables by reference. SC07 fetching/world wiring stays with that task. SC08 owns real-GPU font/shader appearance, rear-face appearance, bunting, flag wind and night legibility. No night/emissive change is justified by this Node-only lane; the fitted font size stays unchanged pending SC08.

Incidental: none. No push, deployment, server restart, install, external network fetch, owned GPU probe or child agent. The final report amendment preserves every tested source/test blob.

STATUS: GO
