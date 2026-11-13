# RG4dFU — verification of merged RG4d

Pinned merged snapshot: `d50043ab5e4e422eaeaf0c7d8864c3e6ef3b79c6`; branch `mac/RG4dFU`. Preconditions pass by file content: `js/net/nametags.js:35,164` uses `drawUiText`; `js/interior/place_text.js` and `tests/pages/rg4d_ui_text.test.mjs` exist. Read `CLAUDE.md` and relevant `KNOWLEDGE.md` sections 8/8e. Evidence directory (E): `/Users/macstudio/hp-world-work/jobs-out/RG4dFU`. Runtime: native darwin/arm64, Node v24.22.2 (`runtime.json`). No product JS/content edits, installs, network fetches, push, deployment, or child agents.

| Task | Met? | Evidence / result |
|---|---|---|
| 1. Merged-tree gates | Yes | RG4d **25 pass / 0 fail / 0 skip**; TXP2 finite set + CZP1 source context + NX17 text context **136 pass / 0 fail / 0 skip**. |
| 2. Cell pixel proof | **No** | Final archived candidate: **63/64 exact**, cell 31 exceeds measured nearest-cell BASE noise (details below). Stable earlier candidate passes; it does not override the final capture. |
| 3. Three Playwright cases in the two named files | Yes | Club edited-form case and both G17b DOM cases pass, with **97 pass / 0 fail / 0 skip** including nested/model checks. Headless, serial, under `gpulock`; DOM tests disable WebGL. |
| 4. §8e lesson | Yes | One lesson explains LRU slot order, per-cell comparison, and unmatched-name evidence. |

## Commands and exits

All commands ran from the worktree above with an outer `timeout --foreground`; Node gates had 180–300 seconds, the browser run 600 seconds, the completed selector 1,500 seconds, and the base replay 1,200 seconds. Exact argument arrays, timeouts, environment overrides, exits and log names are retained in `E/commands.json`.

| Command | Exit | Log / result |
|---|---:|---|
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/pages/rg4d_ui_text.test.mjs` | 0 | `merged-rg4d.tap`: 25/0/0 |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/pages/txp2_finite_set.test.mjs tests/pages/czp1_source_context.test.mjs tests/pages/nx17_text_context.test.mjs` | 0 | `merged-text-gates.tap`: 136/0/0 |
| `node tools/qa/gpulock.mjs run -- node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/club_form.test.mjs tests/v2/g17b_cups_tab_dom.test.mjs` | 0 | `browser-dom.tap`: 97/0/0 |
| `node --test tests/pages/fixtures/rg4d/compare_atlas.test.mjs` | 0 | `compare-regression-plain.tap`: 5/0/0 |
| `node --import ./tests/net/register.mjs --test tests/pages/fixtures/rg4d/compare_atlas.test.mjs` | 0 | `compare-regression-preload.tap`: 5/0/0 |
| `node tests/pages/fixtures/rg4d/compare_atlas.test.mjs --base1 <absolute BASE1 atlas> --base2 <absolute BASE2 atlas> --candidate <absolute final atlas> --candidate <absolute stable atlas> --output <E>/atlas-compare.json` | **1** | `atlas-compare.log`, `atlas-compare.json`: final cell 31 FAIL, stable PASS |
| `node --test /Users/macstudio/hp-world-work/jobs-out/RG4dFU/fails-on-base.test.mjs` | 0 | `new-regression-candidate.tap`: 1/0/0 |
| `RG4DFU_COMPARE_SUBJECT=base node --test /Users/macstudio/hp-world-work/jobs-out/RG4dFU/fails-on-base.test.mjs` | **1 (expected)** | `new-regression-base.tap`: 0/1/0, reproduces the old whole-PNG rejection |
| `CHROME_PATH=<E>/chrome-cpu node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d50043ab5e4e422eaeaf0c7d8864c3e6ef3b79c6 --run --concurrency 1 --test-timeout 90000` | 1 | `test-select-cpu.log`: 750 pass / 54 base/env fail / 10 skip, 51 files |
| `CHROME_PATH=<E>/chrome-cpu node <E>/replay-base.mjs` | 1 | `base-replay.log`: 67 pass / same 54 fail, 11 files; restores all three job files |
| `node <E>/compare-failures.mjs` | 0 | `failure-comparison.json`: all 54 failing case signatures match BASE |
| `git diff --check`; protected-source comparison against the pinned SHA | 0 | JS, content, tools and the three existing RG4d/browser test files remain byte-equal |

## Cell comparison and limits

The spec's `<OUT>/evidence/browser/` path is absent. Existing read-only RG4d captures are actually under `/Users/macstudio/hp-world-work/jobs-out/RG4d/browser/`; no BASE tree was created and no historical ref was inferred. Inputs used by absolute path:

- BASE1: `/Users/macstudio/hp-world-work/jobs-out/RG4d/browser/stable-base1/mp_c2_avatars/atlas.png`
- BASE2: `/Users/macstudio/hp-world-work/jobs-out/RG4d/browser/stable-base2/mp_c2_avatars/atlas.png`
- Final candidate from the original A4 report: `/Users/macstudio/hp-world-work/jobs-out/RG4d/browser/final-candidate/mp_c2_avatars/atlas.png`
- Earlier stable candidate (additional check): `/Users/macstudio/hp-world-work/jobs-out/RG4d/browser/stable-candidate/mp_c2_avatars/atlas.png`

The new compare helper decodes original PNGs into full RGBA, splits exactly 64 cells (256×64, 4 columns × 16 rows), and searches every cell in both BASEs for each candidate cell's minimum SAD. Noise uses the same nearest-cell search in both BASE1→BASE2 and BASE2→BASE1 directions, then the maximum of their 128 minima: directional maxima **248,202** and **1,240,466** respectively. Reference cells may be reused, as the requested comparison concerns an LRU cache rather than a bijective inventory. No rescaling, alpha normalization, masks, registration shifts or additive tolerance. The measured noise includes cache inventory differences; it is not proof of pure antialiasing noise. Per-cell coordinates, matching BASE indices, distances and input SHA-256 values are in `atlas-compare.json`.

| Capture | Exact cells | Maximum minimum SAD | Measured BASE noise | Result |
|---|---:|---:|---:|---|
| Final candidate | 63/64 | **1,326,593** | **1,240,466** | **FAIL** |
| Earlier stable candidate | 63/64 | 603,885 | 1,240,466 | PASS |

Failing final cell: **zero-based 31**, row **7**, column **3**, rectangle **x=768, y=448, width=256, height=64**. Its label is **`Lê Thị Ứng#6903`** (visual inspection, with the nickname source at `tools/qa/mp_c2_page.js:159,169,278`). Best available BASE is BASE1 cell **35**, row **8**, column **3**, rectangle **768,512,256,64**, label **`Vũ Đức Thắng#4642`**. SAD exceeds the unchanged calibrated limit by **86,127**. Review correction (14/11): BASE1 does hold the same name with a different discriminator (`Lê Thị Ứng#7691`, rectangle 768,512); the glyphs, pill and colours look identical and only the four `#NNNN` digits differ, so the excess is the random discriminator, not a glyph change. The candidate's exact `#6903` label has no same-name BASE cell; this is missing same-name pixel evidence, not a demonstrated font-rendering regression. The explicit task condition still requires NO-GO. No source fix or capture substitution was made. Focused evidence: `E/cell31-evidence.json` and the side-by-side original-image view `E/cell31-evidence.html`.

The original 23-PNG A4 inventory and its seven whole-PNG failures remain recorded in `docs/RG4d_REPORT.md` and `/Users/macstudio/hp-world-work/jobs-out/RG4d/browser-final-png-diff.json`. Cell matching addresses the atlas; it does not turn moving-traffic screenshots into a new deterministic pixel proof. No fresh scene captures or GPU/performance claims are made here. Existing atlas telemetry reports TIER 3 and `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`.

## Regression selector and base replay

The committed helper's five Node regressions cover a permutation of all 64 unchanged cells, a real glyph-byte mutation with cell coordinates, the inclusive measured threshold, alpha/transparent-RGB differences, and malformed/missing atlas data. Both plain Node and `--import ./tests/net/register.mjs` pass 5/0/0. It imports only Node modules and the pure PNG decoder; it has no three or product `js/**` imports.

The additional fails-on-base replay is retained as `E/fails-on-base.test.mjs`. With `RG4DFU_COMPARE_SUBJECT=base`, it obtains the PNG implementation from the exact pinned Git object with `git show d50043ab5e4e422eaeaf0c7d8864c3e6ef3b79c6:tools/qa/gfx/png.mjs` and applies the original A4 whole-PNG policy to the archived stable candidate. This fails (exit 1, 0/1/0): BASE noise changed=132,692 / SAD=29,431,742 / max=255; candidate-to-BASE1 changed=205,531 / SAD=37,562,565 / max=255 and candidate-to-BASE2 changed=232,689 / SAD=45,925,947 / max=255. The same acceptance regression using the new helper passes (exit 0, 1/0/0), with 63 exact cells and maximum minimum SAD 603,885 ≤ 1,240,466. The synthetic permutation regression additionally proves all 64 glyph cells are byte-identical despite a failing whole-PNG comparison. This validates the new verification method while product JS stays byte-equal to the pinned merged snapshot. No BASE checkout was needed.

Final selector preview: `TEST_SELECT_INFO base=d50043ab5e4e422eaeaf0c7d8864c3e6ef3b79c6 changed=3 selected=52/1715 full=no`. It ran 51 files after the selector's own Darwin quarantine excluded `tests/fix2fu_watchdog.test.mjs` (Linux `/proc` watchdog, WDMAC). The required named gates above were run separately as well. No full suite was run; `SELECTOR_FULL_SKIPPED` does not apply because selection was never FULL.

```text
TEST_SELECT pass=750 fail=54 files=51 ms=1093136 skip=10
```

The existing selected E9 browser check ran headless and passed: `E9 real-font atlas keeps full-height ink inside .93R with contrast >=7.46`. `E/chrome-cpu` executes the installed native Chrome with `--disable-gpu --disable-webgl`, matching the flags of the required DOM tests. This is Canvas 2D/font verification and makes no GPU claim. The three required Playwright cases had already passed under the prescribed gpulock CLI.

Two attempts to wrap the whole selector in the gpulock CLI ended at GPU admission (exit 1, no tests started; `test-select.log`, `test-select-retry.log`). A longer bounded waiter was stopped before admission, after verifying its recorded PID/parent/start time, worktree cwd and absence of children (`own-waiter-signal.json`); the selector then completed using CPU-only Chrome.

For BASE classification, `E/replay-base.mjs` saved the three allowed changed files in E, projected only those files back to their pinned contents/absence, and verified a completely clean worktree at the pinned SHA. It replayed only the 11 failing files using the same CPU browser environment. No separate BASE tree was created; no product JS/content was written. `base-replay-pristine.json`, `base-replay-restored.json` and the exit record preserve this proof. All three job files were restored byte-for-byte in `finally`.

```text
TEST_SELECT pass=67 fail=54 files=11 ms=477276
```

`failure-comparison.json` matches all **54/54** cases, assertion locations, error messages/categories and first repository stack sites, excluding timing differences. These are **base/env** under the Mac test rule. Their causes and representative file:line locations are:

| Existing file:line | Reproduced cause |
|---|---|
| `tests/e10_hermetic_census.test.mjs:79` | Existing ungated external inputs in its repository census. |
| `tests/net/nx79_road_scope_lifetime.test.mjs:88` | Original capture consumer does not return the required full named-test inventory on this host. |
| `tests/nx86_mackit_negative_fixture.test.mjs:8,34` | Existing supervisor exits with a Python traceback on Darwin. |
| `tests/v2/g3a_isolation.test.mjs:13`, `tests/v2/g3c_isolation.test.mjs:13` | `NX21_UNKNOWN_EDGE` for `js/lm/index.js -> import('./' + file)`, possible crane module target. |
| `tests/v2/g4d_isolation.test.mjs:36` | Existing flag-off incoming-edge graph differs from the assertion's expected graph. |
| `tests/v2/i1e_activation.test.mjs:153` | `ENOENT: scandir '/proc'`. |
| `tests/v2/nx07_migration_scope.test.mjs:12,17` | NX75 supervisor explicitly requires Linux `/proc` and `prctl`; Darwin is unsupported. |
| `tests/v2/nx21_port_isolation.test.mjs:38,95,109,164` | Existing unknown-edge failure propagates through consumer/mutation checks; source export also lacks `tools/js/mapdata.js`, and its proof matrix is incomplete. |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs:32,88,107,207` | Startup ownership cannot be proved with the Linux-only supervisor on this host. |
| `tests/pages/build_pages.test.mjs:175,449` | Existing public release-plan errors and dry-run refusal-output assertion. |

The I1e `/proc` failure left its detached fixture alive in both runs. Each run's fixture processes were individually SIGTERMed only after current ancestry back to this session's shell/recorded runner, PID start time, open fixture-log identity and worktree cwd were verified. The failing assertion was preserved, and the selector/replay then completed. Audits: `selector-process-ownership.json`, `selector-fixture-signals.jsonl`, `base-fixture-ownership.json`, `base-fixture-signals.jsonl`. No process was selected for a signal by name, command line, port or SHA.

The 54 reproduced failures remain classified base/env for Linux CI. The deliverable's NO-GO comes from the unmatched final atlas cell, as required by task 2.

## Scope

Only `docs/RG4dFU_REPORT.md`, one §8e lesson in `KNOWLEDGE.md`, and the new compare helper `tests/pages/fixtures/rg4d/compare_atlas.test.mjs` are repository changes. E contains raw logs/results, exact commands, ownership audits and the identical report copy. Incidental edits: **none**.

STATUS: NO-GO: final archived atlas cell 31 exceeds measured BASE1-vs-BASE2 nearest-cell noise
