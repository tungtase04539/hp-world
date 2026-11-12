# NQ07FU — Board modal polish

Pinned base: `77c12e390596f1facc813cfc05c4aa290bcac6fa`. Branch: `mac/NQ07FU`.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/NQ07FU` (E).

The Board modal now uses a class stylesheet in `js/nq/board/style.js`, injected on first open, reused across opens and instances in one document, and removed after the last owner is disposed. The UI uses existing UI3 theme, font, spacing, radius, focus and dialog-layer tokens. There are no inline styles or obsolete `--panel`/`--text` fallbacks. Close sits immediately to the right of the title in one sticky header. Safe-area padding, constrained scrolling, wrapped messages and 44px minimum controls support the 390px panel.

Visible text goes through `setUiText`. Existing FreeSay gating, submit validation, one event per successful post, focus restoration and listener cleanup are retained. `rules.js`, `store.js`, public exports/signatures and `content/nq/board_templates.json` are unchanged. No CSS files were added.

Validation completed:

- `node --test tests/nq/nq07_board.test.mjs`: 38 pass, 0 fail, 0 skip (`E/board-plain.log`).
- `node --import ./tests/net/register.mjs --test tests/nq/nq07_board.test.mjs`: 38 pass, 0 fail, 0 skip (`E/board-register.log`). The first statement self-loads the register, before dynamic repo imports.
- The eight new NQ07FU regressions run against a 28-file snapshot of the pinned base: 0 pass, 8 fail; on the candidate: 8 pass. The snapshot contains real base runtime/catalogue bytes and the candidate test. See `E/base-board-manifest.json` and `E/board-base-regression.log`.
- Contrast is computed from `css/ui3/tokens.css` and the actual injected declarations, including alpha compositing. Sixteen text/background pairs per theme all meet 4.5:1: minimum day 5.231:1, minimum night 6.218:1.
- `node tools/ci_brand_grep.mjs`: exit 0 (`E/brand-grep.log`).
- `node tools/check_i18n_content.mjs --ci`: exit 0, 328 files, 167 existing accepted findings (`E/i18n-content.log`).
- Release source-context analysis reports zero errors for both changed Board modules, matching the base UI (`E/board-source-context.json`). The polite status region remains present from open, including while empty.
- Native arm64 headless Chromium, CPU-only, with `--disable-gpu --disable-webgl`, viewport 390×844, DPR 1; real repo modules, fonts and all existing index stylesheets. Day/night × template/FreeSay modes pass horizontal bounds, 44px targets, hint visibility, keyboard focus ring, sticky header after scroll, Close and stylesheet cleanup; 0 page/console/HTTP errors. See `E/board-browser.json` and `E/capture-board.mjs`.

Screenshots: `E/board-390x844-day-tpl.png`, `E/board-390x844-day-free.png`, `E/board-390x844-night-tpl.png`, `E/board-390x844-night-free.png`, `E/board-390x844-night-sticky-close.png`. These certify DOM/CSS layout only; no GPU or performance claim.

Regression selector: completed the required `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 77c12e390596f1facc813cfc05c4aa290bcac6fa --run`; 365/1616 files selected, full=no. Adding the report selects no additional tests (`E/test-select-final-plan.json`). The full suite was not run. The exact primary result is:

```text
TEST_SELECT pass=3183 fail=26 files=365 ms=3387518 skip=14
```

The primary line includes one interrupted-root-process failure. The existing FIX2FU watchdog failed on `/proc` and left its first group alive. That group was interrupted; all other 42 selected root files were rerun with the same register and serial execution: 317 pass, 4 fail, 2 existing skips (`E/selected-root-recovery.log`). The watchdog was run separately on candidate and pinned base: the same three ENOENT failures on each. All selected root files are therefore covered. V2: 624 pass, 9 fail, 2 existing skips. Pages: 90 pass, 6 fail. Other: 539 pass, 1 fail, 8 existing skips, including all 38 Board tests passing. Server: 1930 pass, 9 fail, 4 existing skips.

Counting the completed root recovery in place of its interrupted process result gives **3500 pass, 32 base/env failures, 16 existing skips across all 365 selected files**. No selected files were omitted. `E/regression-base-audit.json` maps every one of the 32 unique failing cases to a pinned-base reproduction, with zero unverified failures. The seven gateway/census assertions additionally have identical actual/expected/operator diagnostics (`E/server-base-diagnostic-parity.json`).

Every existing regression failure reproduces on the pinned base on this Mac and is classified **base/env** under the host rule. The deliverable and its new/changed tests pass. No existing assertion was weakened. Base comparisons use a detached sparse source checkout at `E/base-env` with the same preinstalled dependency paths, plus the small base Board snapshot described above. No installs or network fetches were performed.

| Selected existing failure | Count | Identical pinned-base result / evidence |
| --- | ---: | --- |
| FIX2FU watchdog | 3 | Missing `/proc`; `E/watchdog-base-comparison.json`, `E/watchdog-base.tap` |
| NX86 supervisor | 4 | Linux `prctl` symbol absent; `E/nx86-base.log` |
| I1e smoke timeout | 1 | Missing `/proc`; `E/i1e-base-comparison.json`, `E/i1e-base.tap` |
| NX07 migration scope | 2 | Supervisor explicitly requires Linux; `E/nx07-migration-base.log` |
| NX48 SHA-256 fixture | 1 | Same `i1_manifest_pin_invalid`; `E/nx48-base.log` |
| NX75 fixture lifetime | 4 | Same missing startup hold / Linux supervisor refusal; `E/nx75-base.log` |
| SEVb historical diff | 1 | Same non-ASCII assertion against its historical diff; `E/sevb-base.log` |
| Pages build / refusal guard | 2 | Same existing release source-context errors; `E/pages-build-base.log` |
| GLB parts release plan | 1 | Same existing release source-context errors; `E/glb-parts-base.log` |
| NX83 fixture lifetime | 3 | Same append-barrier / missing-helper / interruption assertions; `E/nx83-base.log` |
| NX131 JS inventory | 1 | Same baseline comparison failure; `E/nx131-base.log`. Current findings are 20 unrelated literals in five unchanged files, zero in Board modules (`E/i18n-js-comparison.json`). |
| I1a durable reopen | 1 | Same absent Linux `/work` temporary root; `E/i1a-server-base.log` |
| I1e internal startup | 1 | Same missing `/proc/self/task/.../children`; `E/i1e-server-base.log` |
| NX140 gateway fuzz | 3 | Same handler-observation assertions and `child-rss-ceiling` result; `E/nx140-base.log` |
| NX170 / NX196 / NX197 / NX203 route census | 4 | Same existing baseline-gap and policy-count assertions; `E/route-census-base.log`. These also fail without the new style file, so no incidental fixture edit is needed. |

The two stalled `/proc` fixtures were bounded after their failures. Live process ancestry and worktree cwd were verified before signalling; adopted leftovers additionally had their recorded ownership and PID start time checked. Audits are `E/selector-stall-cleanup.json`, `E/selector-i1e-stall-cleanup.json`, `E/orphaned-own-fixtures-cleanup.json` and the per-control cleanup JSON files. The original 2400-second shell timer was replaced by a bounded watcher of the same selected run, after verifying its shell ancestry and cwd; no additional group was interrupted (`E/selector-supervision.json`, `E/selector-supervision-result.json`). Chromium and the capture's ephemeral HTTP listener were closed normally. Board capture used GPU=0. No deployment, push, release or child agents were used.

Incidental: none.

STATUS: GO
