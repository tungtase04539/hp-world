# QA3 — phone UI and HUD sweep (checkpoint)

Date: 2026-11-07 UTC. Actual base: `923054049a1b831ea929a0e08a7c5c8a4037991f` (single archive root; local `noibo` tag). The task's host reference `14c5a5b5` and primer reference `65db57b3` are provenance, not available Git ancestors. Chromium package: `156.0.8078.73-1~deb12u1`; binary `/usr/bin/chromium`. Seed: `314159`. Evidence: `/work/evidence/qa3/`.

Only this report is changed. No game defect is fixed. Scripts live in `/work/qa/` and their final copies in `/work/evidence/qa3/scripts/`. This is an early checkpoint; the final commit will replace incomplete coverage and boot counts with measured results.

Smoke boot: **PASS**, exit 0, entered through real character selection and Start. Zero pageerrors, console errors, HTTP errors or failed same-origin JS/GLB loads; one canceled GLB fetch recovered. Evidence: `shots/smoke/summary.json`, `title.png`, `01.png`, `fontcheck.png`. Game uses TIER1 because the explicit URL selects lite; touch does not select quality. CPU SwiftShader is used only for functional/DOM checks.

Brand command: `node tools/ci_brand_grep.mjs`, exit **1**. Output: `js/gfx/profile.js:4: iPhone`; `brand-grep: 1 hits, 77 allowed, 0 stale`, followed by encoded-literal diagnostics. Full output: `logs/brand.log`. This is not yet classified as player-facing copy.

The sweep is running with `tools/qa/launch.mjs` software mode, blocked service workers, DPR1, and the required time/weather/quality query. A separate launcher will be used for tablets to retain `hasTouch:true` with `isMobile:false`; the seeded LCG is copied from the repo launcher. No repo tool is edited.

Coverage pending: seven VI/EN layouts; legacy app bodies, settings, map, v2 apps, contrast/targets/names/keyboard, known-item rechecks, and fresh-browser confirmation. No finding is yet claimed CONFIRMED. Online-only screens require the unavailable game server and will be identified as blocked.

Known-item sources read: `docs/POL1_REPORT.md`, `docs/J11_REPORT.md` (including J11F/ACT1), `docs/A14_REPORT.md`, `docs/G2cFUFU_REPORT.md`, and the requested KNOWLEDGE sections. V2GATE is a release item and will not be treated as a UI defect.

## Checkpoint at 08:47 UTC (T+55)

PC1280×720 completed45 recorded states in the corrected run (`pc720-vi-all-retry/run.json`, exit0). Phone390×844 is still running; real joystick movement after each closed canonical app measured0.475–0.570m so far. No pageerror, console.error or failed same-origin request has been recorded in these runs. The initial PC attempt timed out because the driver passed the Playwright timeout as an argument; its final diagnostic PNG shows the game running. This is a harness failure, not a game soft-lock.

Default boot registry/DOM have **zero** of the nine v2 app IDs. Solo canonical launcher IDs measured: maps, quests, messages, friends, wallet, tour-stamps, talents, home, quan, activities, photo, settings, guide, wardrobe. Club is registered but online-only; community, calls, resident-social and groups reject solo navigation as expected.

Known regression tests: `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/pol1_ui.test.mjs tests/pol1_contrast.test.mjs` exited0 with4 passed (only pol1_ui actually contributed tests; no pol1_contrast file exists). `node --test tests/v2/g3f_css.test.mjs` exited0 with3 passed, including disabled ship contrast. Logs: `logs/pol1.tap`, `logs/ship-css.tap`. These are not live ship/browser acceptance.

Candidates retained for final classification: software-renderer warning text at1.019:1 (fresh PC reproduction; known blank yellow box in J11); absent PC phone-launcher focus ring (seen once); map controls overlapping near the bottom of the short PC phone frame (seen once). Camera filter contrast computed against the body background was invalidated after image review: transparent camera chrome paints the scene/gradient. Nine actual PNG sample points are retained in `camera-samples.json`, including the glyph-contamination limitation. No camera contrast defect is claimed from that false positive. Vertical line-box overflow on visually intact phone headings is also excluded.

Nonzero physical safe-area emulation is unavailable: Chromium rejects `Emulation.setSafeAreaInsets`; computed CSS env insets are0px. No notch-safety pass is claimed.

## Findings recorded so far (09:05 UTC)

All evidence paths below are relative to `/work/evidence/qa3/`. U0 is `http://127.0.0.1:8177/index.html?quality=lite&qa=1&aq=0&timefreeze=1&time=10&weather=clear`; every sweep uses seed314159.

| ID | Sev | Status | Title | Repro (URL + seed + viewport + screen/steps) | Evidence | file:line hypothesis | Fix size | Owner | Known? |
|---|---|---|---|---|---|---|---|---|---|---|
| QA3-01 | S2 | CONFIRMED | Software-renderer warning is almost invisible in day theme | U0; seed314159;1280×720 mouse; fresh VI title, wait for ready, read yellow warning | `pc720-vi-all-first/title.{json,png}`; `pc720-vi-all-retry/title.{json,png}` | `css/style.css:53` uses pale `#fff3c4` over a light translucent yellow background; the light title card makes both nearly equal | XS | free | known: `docs/J11_REPORT.md:336` already notes the blank yellow title block |
| QA3-02 | S3 | seen-once | PC phone launcher has no distinct keyboard focus ring | U0; seed314159;1280×720 mouse; enter, blur focus, Tab to `#phoneLauncher` | `pc720-vi-all-retry/run.json` keyboard-tabs; `hud-focus.png` | `css/phone.css:129` removes outline; the stronger launcher rule at `css/lean-hud.css:171` replaces the focus shadow with its ordinary glow | XS | free | new |
| QA3-03 | S3 | seen-once | Hint close button keeps VI accessible name after switching to EN | U0; seed314159;1024×768 touch,not mobile; enter VI, Settings→English, close phone; inspect `.lean-coach-close` | `tabL-vi-hud-first/hud-en.json`, `run.json` language-switch | `js/coach/index.js:16` sets aria-label only when the button is created; language changes do not update it | XS | free | new |

QA3-01: expected small text≥4.5:1; actual13px `rgb(255,243,196)` over composited`rgb(255,239.68,199.92)` gives**1.019321735:1**. Two fresh browsers at the same URL,seed,viewport reproduce it. Suggested fix: use a dark text token appropriate to the day warning surface. Not applied.

QA3-02: `:focus-visible` is true and Tab reaches the44×44px launcher, but computed outline is`none 3px` and the shadow remains the ordinary red glow. Other HUD controls have solid3px outlines. Suggested fix: add an explicit launcher focus rule with sufficient specificity. Second fresh same-viewport confirmation remains pending; severity staysS3.

QA3-03: visible44×44px dismiss control has English document/HUD, but accessible name is still`Đóng gợi ý`; expected`Dismiss hint`. Suggested fix: refresh aria-label on language change. A second fresh same-viewport confirmation remains pending; severity staysS3.

STATUS: NO-GO: checkpoint; seven-layout coverage incomplete
