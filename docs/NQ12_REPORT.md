# NQ12 — nối khu trường với thế giới

Date: 2026-11-13. Branch: `mac/NQ12`.
BASE captured before edits: `026e8bd6c2edf72d2386e6338be7576a45e7be80` (the pinned NQ00 merge). The initial worktree was clean. No comparison uses the local noibo ref.

Evidence directory E: `/Users/macstudio/hp-world-work/jobs-out/NQ12/`. Helpers and logs are under E. A detached BASE checkout at E/base was used for comparisons and removed afterwards. Server comparisons reuse existing dependency directories through read-only symlinks (`base-dependency-links.json`); the initial missing-dependency probe is excluded from classification. All long commands use `node "$E/deadline.mjs" SECONDS ...`; the logging wrapper `run.mjs` invokes that same deadline. No GNU timeout, downloads, installs, push or deployment.

## Deliverable and NQ00 API

The package adds frozen campus anchors, four bilingual prompts, outdoor visit events and a seeded fictional crowd. The interaction factory and installer default to disabled. NQ13 owns query-flag wiring; this package imports no flag module and edits no shared integration file.

Real NQ00 exports used (`nq00_api.txt`):

- `SITE.gateWalkways`, `SITE.d1`, `SITE.flagpole`, `SITE.photo`, `SITE.yard`; `SITE.stalls` supplies the override fixture.
- `POLY`, `inSite`, `toWorld`, `toSide` for the campus boundary and rotated yard frame.
- `L`, `CELL_IDS.HANH_LANG`, `EVENT_TYPES.gate_enter`, `EVENT_TYPES.flag_visit`, `emit`.
- `kit.measure()` in tests and CPU evidence only. Runtime crowd construction lazily imports the existing `makeHumanoid`.

TASK 1: `world.json` contains original nonblank vi/en gate, D1, flower and photo labels. The optional paired `prefix` localizes the keyboard markup; callers supplying only `prompt` retain the specified keyboard prefix.

TASK 2: `anchorsFrom(site, overrides)` copies and freezes the coordinates, validates finite values and strict campus containment, and permits gate walkways up to 2 m outside the boundary. The fallback stall is exactly 3 m from the south walkway toward the yard centre. It is an entrance standing point inside the campus, not a prop placement in the maximal clear yard rectangle. NQ13 replaces it with NQ11's one or two stall points.

TASK 3: inclusive 4 m prompts; controller/flower/photo APIs are injected. Providers suppress riding, mounted, indoor and >150 m states. The flag emits on entering 6 m, rearms beyond 10 m and observes a 60 s cooldown. A polygon-boundary crossing within 6 m of a walkway emits a walk entry. Prompt and walk entry share a 30 s campus-entry cooldown. Only event candidates read the injected clock. Installation registers the real interaction and frame hooks and removes both once; stale actions become inert after disposal. The default event helper safely handles an absent window.

TASK 4: counts are 8/12/16/24 by tier. Bodies spawn only during a session within 150 m, remain idle in the 150–170 m hysteresis band, and despawn beyond 170 m or on session end. Gather interpolates seeded gate-side starts into rows facing the flagpole; other phases hold rows. Walking animation runs only within 80 m. Whole movement segments and pairwise relative segments are checked before allocating rigs, preserving every clearance throughout interpolation. T0/T1 hide blobs. Disposal releases per-rig geometry, skeleton resources and blob materials while retaining shared humanoid/depth materials. A late import cannot repopulate a disposed or inactive crowd.

TASK 5: no Vietnamese literal, interval or unseeded random call in the three runtime modules; no DOM or graphics import at module scope of entrances/interactions. Far updates perform only eligibility checks and required despawn bookkeeping.

## Anchor table

World metres; values below rounded to 0.001 m. Exact values and frozen yard data are in `anchors.json`. The built-in sign is at (-179.464, 246.750); all anchors are at least 13 m away, so its 9 m prompt cannot win against an NQ12 prompt within 4 m.

| Anchor | x | z | To sign | To flag |
| --- | ---: | ---: | ---: | ---: |
| gate_n | -198.762 | 270.079 | 30.276 | 48.488 |
| gate_s | -197.746 | 279.122 | 37.178 | 54.252 |
| D1 | -242.888 | 238.657 | 63.938 | 8.199 |
| flag | -241.235 | 246.688 | 61.771 | 0.000 |
| photo | -222.567 | 237.436 | 44.098 | 20.835 |
| fallback stall | -200.267 | 277.496 | 37.123 | 51.259 |
| centre | -232.659 | 256.613 | 54.102 | 13.117 |

Yard: side N, u=[19.75,52.25], v=[14.5,53]. Crowd centres maintain a 0.5 m yard margin, 1.5 m clearance from flag/D1/gates, an extra 0.5 m beyond avoid-circle radii, and 0.6 m pairwise clearance. Tests sample tPhase 0..1 at 0.05 increments with an avoid circle of radius 2.2 m.

## CPU crowd budget

`crowd_budget.json` uses real lazily loaded humanoid rigs and NQ00 visible-mesh measurement, not estimated constants.

| Tier | Count | Calls | Call limit | Tris | Far / no-session count |
| --- | ---: | ---: | ---: | ---: | ---: |
| T0 | 8 | 8 | 8 | 5904 | 0 / 0 |
| T1 | 12 | 12 | 12 | 8892 | 0 / 0 |
| T2 | 16 | 32 | 32 | 12104 | 0 / 0 |
| T3 | 24 | 48 | 48 | 18120 | 0 / 0 |

Far measurement is at 171 m. Every parent returns to its original child count; shared humanoid material disposal events: 0. `__hp.tier` and `__hp.gpu`: N/A, no renderer. No FPS, visual-quality or owner-approval claim.

## A0–A5 acceptance

| Gate | Result and evidence |
| --- | --- |
| A0 | 13/13 source REQUIRES/REQUIRES_NOT checks pass against `git show BASE:path` with multiline matching. `requires.json`; real exports in `nq00_api.txt`. The NOIBO_MERGED log gate is checked upstream as specified by dispatch; no local matching log was invented. |
| A1 | Pre-edit `git grep -n "js/nq/world\\|nq12\\|content/nq" BASE -- tests tools`: 12 matching rows, saved in `census.txt`. These name fixed content inputs, not an enumerator of new NQ12 files; no additional census test needs modification. |
| A2 | Test written first, then base-red exit 1 with `AssertionError: NQ12: createNqInteractions missing`, not an import crash. Final preloaded and plain Node runs each pass 13/13, zero fail/skip/todo. `base-red.tap`, `final.tap`, `final-plain.tap`, `a2-results.json`. |
| A3 | All tier counts/call caps, real rigs, 0 far/no-session meshes and resource cleanup pass. `crowd_budget.json`, `crowd-budget-final.result.json`, `anchors.json`. |
| A4 | WRITE_SET staged before census/regression. Required nine-file regression: 81 pass, 1 inherited failure, 0 skip/todo; exact detached BASE run also 81/1/0. Content CI exit 0; brand CLI exit 0. JS CI exit 1 matches BASE's same 20 ratchet findings, with zero findings in each new module. The bounded selector and selected continuation cover all 379 selected files; four provenance failures are resolved after commit, and every retained failure matches BASE. `a4-regression.log`, `base-a4.log`, `a4-base-compare.json`, `i18n-base-compare.json`, `i18n-content-final.result.json`, `brands-final.result.json`, `selector-coverage.json`. E10 and NX225 pass unchanged. |
| A5 | Exactly the six WRITE_SET paths; all three `node --check` calls pass; changed-file brand hits 0; i18n JS baseline byte-identical to BASE. `scope.json`, `scope.txt`. Additional source/released-content checks of all four runtime/content inputs report zero errors: `release-inputs.json`. |

Commands (each under the deadline helper, with exit codes above):

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nq/nq12_world.test.mjs
node --test tests/nq/nq12_world.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nq/nq00_contract.test.mjs tests/v2/g23_client.test.mjs tests/v2/g23_places.test.mjs tests/rel1_worker_imports.test.mjs tests/a11_lm_budget.test.mjs tests/i18n/nx131_js_scan.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/asset1_brand_grep.test.mjs
node tools/check_i18n_content.mjs --ci
node tools/check_i18n_js.mjs --ci
node tools/ci_brand_grep.mjs
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 026e8bd6c2edf72d2386e6338be7576a45e7be80 --run
node "$E/continue_selection.mjs"
```

The JS baseline SHA-256 remains `fdebb55f858fb88e9fbe306b4609ec385c348b28f5a4f04b83b8d428e638c31f`. Global strict finding total is 9149 on both trees; new owner rows each have count 0. No baseline or fixture allowance was changed.

## Selected regression and inherited failures

The exact pinned-base selector chose 379/1609 files (`full=no`). It reached its 3600 s bound during `server/test/v2_g0d_furniture_kind.test.js`, exit 124. The first four groups and the conservative server prefix before `ui3_theme` had completed (367 files). A continuation runs the 12-file tail starting at `ui3_theme`, plus all ten initially failed server files: 22 selected files, no full suite. This covers all 379 selected files; already completed tail files are deliberately repeated. Commands/manifests/exits: `test-select.result.json`, `selector-plan.json`, `selector-tail-files.json`, `selector-continuation-plan.json`, `selector-continuation.result.json`, `selector-coverage.json`.

Actual continuation summary (not presented as an aggregate of the original interrupted run):

```text
TEST_SELECT pass=119 fail=9 files=22 ms=594939
```

Four NX111/NX112 cases pass on the committed implementation. Before commit, provenance readers combined `git ls-files content` with `git show HEAD:path`; staged `content/nq/world.json` was not yet in HEAD. Those failures are resolved by committing the new content, without changing runtime or test code. Clean BASE also passes those four cases. The validated implementation is recorded in `validated-implementation.json`; the final amendment changes only this report, and `self_review.md` verifies identical runtime/content/test hashes.

All 34 retained failing cases across completed original groups and the committed continuation reproduce on detached BASE; there is no unclassified failure. `selector-base-compare.json` compares names, assertion values/diffs, source-context fingerprints and structured fixture issues, normalizing only worktree roots, timings, process IDs and the ephemeral NX140 evidence directory. `browser-base-compare.json` compares the two browser failures explicitly. T1/T3 cache tests ran headless using their CPU renderer: both retain the same missing horizon/ambience asset 404 failures on BASE. These are functional regression results, not GPU or NQ12 visual evidence.

Other inherited cases include Linux `/work`, `/proc` and `prctl` assumptions, the unchanged ridge geometry digest, SHA-256 manifest pin validation, the global i18n ratchet, Pages source-context/fixture barriers, the existing NX140 child RSS ceiling/fault observations and route-census expectation gaps. BASE commands/exits are in `base-*.result.json`; BASE server routes with proper dependencies pass the four corrected cases and retain the same NX140 failures. No assertion, fixture or baseline was altered to waive an error.

Linux-only watchdog and smoke fixtures left handles open after failing on macOS. Only this session's verified descendants were stopped, after checking their ancestor runner/shell and cwd inside this worktree or E's BASE checkout. PID/cwd proofs are in `watchdog-rescue.json` and the `*.rescue.json` records. No unrelated process was signalled or port freed.

## Scope, incidental edits and remaining integration

Exactly six new files: `js/nq/world/entrances.js`, `js/nq/world/interactions.js`, `js/nq/world/crowd.js`, `content/nq/world.json`, `tests/nq/nq12_world.test.mjs`, `docs/NQ12_REPORT.md`. No do-not-touch file changed. Incidental: none; E10/NX225 assertions and fixtures remain unchanged.

NQ11 stall overrides and NQ13 flag/controller/schedule/flower/photo wiring remain with their owners. Screenshots, diag and waterbfs are N/A for this unwired package. The delivered crowd has no student names, labels, logos, motto, anthem or branded props.

## NQ12 (2026-11-13)

- A nested Node test must self-load the register first and dynamically import repo modules; guarded missing imports give a useful base-red assertion.
- A provenance consumer that combines `git ls-files` with `git show HEAD:path` needs newly staged content committed first. Complete a bounded selector's explicit remaining manifest instead of repeating the full suite or claiming a partial aggregate.
- Use the real rotated yard frame and validate full movement segments, including relative pairwise motion, to preserve clearances between sampled frames.
- Preserve shared humanoid materials; dispose per-rig geometry, skeleton resources and blob materials, and cancel late population after disposal.
- Reproduce host-only failures on the pinned BASE before assigning them to a new deliverable. Keep source and fixture exceptions unchanged when the new test is hermetic.

STATUS: GO
