# NQ01FU — interior HUD panel polish

Base: `55d9df88f55790f7ab57b5f421b84182815708bb`. Branch: `mac/NQ01FU`.
Evidence directory (E): `/Users/macstudio/hp-world-work/jobs-out/NQ01FU`.

## Delivered

- At max-width:600px, anchor `.nqOverflow` to the full `.nqCommandBar` by making `.nqActions` static. Retain the requested right alignment, `left:auto` and safe-area-aware `calc(100vw - 192px - env(safe-area-inset-left,0px) - env(safe-area-inset-right,0px))` width. Explicit `box-sizing:border-box` keeps padding/borders within that width, including when only the panel stylesheet is loaded. Desktop positioning is unchanged.
- Use `font-family:inherit` for `.nqTitle`. Grep confirmed that `--pc-font-body:1rem` and `--pc-font-display:2.25rem` in `css/uikit-tokens.css` are font-size tokens.
- Preserve the parts already present on the pinned base: 13px command labels at narrow widths; 44px targets; `moreShort` with VI `Thêm` / EN `More`; the full `more` string as the accessible label; inherited panel font; stretched command buttons.
- Add six regression cases in `tests/nq/nq01_panel.test.mjs`: mobile overflow positioning and containing block, desktop positioning, command font/target floors, valid font-family inheritance, stretched buttons, and VI/EN short visible/full accessible More labels with working overflow.

Only `css/nq.css`, `tests/nq/nq01_panel.test.mjs` and this report change. `panel.js`, `controller.js`, `layout.js`, `camera.js` and `content/nq/interior.json` remain byte-identical to the pinned base; all required class names and signatures are preserved.

## Regression and required checks

| Check | Result | Evidence in E |
| --- | --- | --- |
| Final new panel tests copied into an isolated pinned-base checkout | 14 pass, 2 fail, 0 skip; exit 1 | `base-panel-regression.log`, `baseline-identity.json` |
| `node --test --test-concurrency=1 tests/nq/nq01_*.test.mjs` | 46 pass, 0 fail, 0 skip | `nq01-plain.log` |
| Same NQ01 command with `--import ./tests/net/register.mjs` | 46 pass, 0 fail, 0 skip | `nq01-preload.log` |
| `node tools/check_i18n_content.mjs --files content/nq/interior.json` | Strict: 1 file, 0 findings, OK | `check-i18n-interior.log` |
| `node tools/check_i18n_content.mjs --ci --json` | OK: 330 files, 0 errors/new findings; 167 existing allowlisted findings | `check-i18n-content.json` |
| `node --test --test-concurrency=1 tests/j11_phone_fit.test.mjs` | 19 pass, 0 fail, 0 skip, including the CSS walk | `j11-phone-fit.log` |

The two base failures are the new phone overflow and font-family tests. The same tests pass after the fix. The test file starts with `await import('../net/register.mjs')` and imports repository modules dynamically, so both required loader modes work. The original font-only red run is retained in `base-panel-regression-font.log`.

## Headless layout verification

The panel-only harness uses an ephemeral local port and headless Chrome with GPU/WebGL disabled. At 320×844, 390×844 and 600×844, DPR3, both VI and EN previously overlapped the movement buttons. After the fix, overflow starts at x=180 while the d-pad ends at x=168: a 12px gap in all six phone cases. Buttons use 13px text, overflow items are at least 44px tall, and Leave matches primary/More height. The same phone checks pass without the UI kit stylesheet. At 1280×720 DPR1, the d-pad and overflow rectangles match the pre-fix desktop rectangles.

Evidence: `hud-geometry.mjs`, `hud-geometry-before.json`, `hud-geometry-after.json`, `hud-geometry-bare.json`, and the two `*-verification.json` files. These are CSS layout checks; no real-GPU or pixel/performance claim is made. The three browser tests selected from `tests/ui3_integration.test.mjs` also run headless with GPU/WebGL disabled.

## Selected regressions and base/env controls

Command: `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 55d9df88f55790f7ab57b5f421b84182815708bb --run`.

The final selector chooses 48/1621 files (`full=no`), including the manifest test selected by the added report. The full suite is not run. `owned-run.py` bounds the selector and cleans up only its own abandoned FIX2FU fixture/test after verifying PID ancestry and cwd; proofs are in `test-select.log.cleanup.json`. Test temporary data stays under E, and every long command has an explicit timeout.

`TEST_SELECT pass=778 fail=16 files=48 ms=475644 skip=10`

Result: all required NQ01/J11/content checks pass; the 16 selected failures are inherited base/env failures, with no new failure. The three selected headless browser tests pass.

All observed failures are reproduced on the pinned base and classified **base/env** under the host rule:

| Existing test file | Failures | Same failure on pinned base |
| --- | ---: | --- |
| `tests/fix2fu_watchdog.test.mjs` | 3 | Missing Linux `/proc`; same ENOENT errors. Own fixture/timer cleanup is recorded for candidate and base. |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | Python supervisor cannot find Linux `prctl` on macOS. |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | Linux-only NX75 supervisor rejects darwin. |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | Same Linux supervisor guard/startup-hold assertion. |
| `tests/v2/nx48_asset_manifest.test.mjs` | 1 | Same SHA-256 fixture rejection, `i1_manifest_pin_invalid`. |
| `tests/pages/build_pages.test.mjs` | 2 | Same inherited source-context build rejections; diagnostic sets match the pinned base. The deploy-named case uses the existing dry-run/stub fixture. |

Base controls: `base-env-process.log` (5 pass/13 fail), `base-env-pages.log` (1 pass/2 fail), `base-env-nx48.log` (0 pass/1 fail), and `base-env-comparison.json`. Production base hashes and the exact new-test hash are retained in `baseline-identity.json`. None of these existing fixtures or assertions is changed.

## Incidental

None.

STATUS: GO
