# ENTRYFIX1FUFU — V2 phone Play label and stray glyph

Base: `ad621551c66cfdbea9533d3de968ea32e7a6183c`. Branch: `mac/ENTRYFIX1FUFU`. Code commit: `c9da57309`. Evidence E: `/Users/macstudio/hp-world-work/jobs-out/ENTRYFIX1FUFU`.

## Result

All four required files pass, 84/84. The loading label fits the pill in VI/EN, day/night, for all five error reasons at 390×844 DPR3, Lite TIER 1. The anonymous checkmark is hidden on phone; labelled captcha states and embedded challenge geometry remain visible. The focused “other” error clears the name input by 4px.

Task 1 and Task 3 were already implemented in the pinned base: its mobile Play rule is `height:auto;min-height:56px;padding-block:8px;font-size:20px;line-height:24px`, and NameError already has `margin-top:4px`. Native baseline measurements show scrollHeight=clientHeight=56 for both loading labels. Retained these working rules. The older ART observation of 22px/28px and overflow does not reproduce on this pinned source. See `baseline-measurements.json` and `baseline-probe.log`.

Task 2 source: `tools/qa/entry1_browser.mjs:46` emits the bare ✓ in its offline Turnstile fixture. Production `captchaWidget` mounts the provider in `.u3-captcha` (`js/net/supabase.js:38`); the V2 renderer has no literal checkmark. Added two mobile-only CSS rules: zero the mount's inherited text size/line height, then restore UI font 14/20 for descendants with role=status, role=alert or aria-label. This hides unlabelled fallback text without hiding the provider mount or iframe. The fixture/tool and verification logic remain unchanged.

Preconditions on base: entry-play occurs on 2 lines; max-inline-size:28ch occurs on 1 line. `source-receipt.json` records counts and hashes. `protection-receipt.json` confirms all 11 protected JS/flag/auth/manifest/text-checker files and the desktop CSS prefix are byte-identical to base. No copy or colour token changed; ENTRY_V2 remains default OFF.

## Regression and required checks

`tests/entry1_name_layout.test.mjs` self-loads register as its first statement. It opens the real V2 card through the brand Play action, holds main.js while the city builds, and holds each real identity exchange while measuring aria-busy=true. It checks scrollHeight<=clientHeight, horizontal overflow and actual text Range bounds inside the pill, then releases taken/length/chars/forbidden/other responses. Existing wrapping/clipping/contrast/card checks remain. Added unlabelled/labelled captcha controls, a visible 300×65 embedded iframe control, and the 4px error gap with keyboard focus for “other”.

| Gate | Result | E evidence |
|---|---|---|
| Required fix/release/resume/name_layout with register | 84/84 PASS, 0 skip/cancel | required-tests-final.log |
| Updated regression, plain | 45/45 PASS, 0 skip/cancel | layout-candidate-plain.log |
| Same test bytes on pinned BASE, plain | 40 pass / 5 fail: four anonymous-glyph cases plus parent | layout-base-plain.log |
| Same test bytes on pinned BASE, with register | Same 40 pass / 5 fail | layout-base-preload.log |
| Final report selection delta (NX48) | 54/54 PASS, 0 skip/cancel | selector-final-delta.log |
| Native phone review | 20 busy + 20 error measurements, four original shots | owner/phone-layout.json, owner/visual-review.json |

The busy-label and error-gap checks already pass on base; the new fails-on-base regression exposes the remaining anonymous glyph. `source-receipt.json` records identical regression bytes for both base runs. Other baseline comparisons restore that test afterward.

Commands (all bounded; no full suite):

```text
TMPDIR=<own tmp> timeout 900 node --import ./tests/net/register.mjs --test tests/entry1_fix.test.mjs tests/entry1_release.test.mjs tests/entry1_resume.test.mjs tests/entry1_name_layout.test.mjs
TMPDIR=<own tmp> timeout 900 node --test tests/entry1_name_layout.test.mjs
```

Base runs use the detached pinned checkout under `<own tmp>/base-wt`, the same updated test and the existing preinstalled dependencies. No installs or network fetches.

## GPU and owner review

Native `tools/qa/gpulock.mjs` lease; headless Chrome renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`, Lite TIER=1. All 20 busy measurements have clientHeight=scrollHeight=56; all 20 error gaps are 4px. Real Baloo 2 / Be Vietnam Pro fonts, all cards and labels unclipped, no card scroll, existing error contrast >=4.5:1.

Exactly four screenshots, each 1170×2532 pixels (390×844 CSS px, DPR3), saved and visually inspected: `owner/phone-vi-day.png`, `phone-en-day.png`, `phone-vi-night.png`, `phone-en-night.png`. They show the “other” error with keyboard focus and the retained loading label after its response. The separate held-response measurements cover actual busy=true. `owner/index.html` opens originals; `owner/visual-review.json` records SHA-256 and observations. Captures use local identity/captcha fixtures and a held city build; they certify this card layout, not a live provider or physical iPhone keyboard.

## Selector

Ran exactly:

```text
TMPDIR=<own tmp> timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base ad621551c66cfdbea9533d3de968ea32e7a6183c --run
```

Selected 93/2018, full=no; one existing Darwin quarantine leaves 92 executed files. Selected browser checks ran headless. Mac-wide slot waiting was allowed and the run proceeded normally. Full log: `test-select.log`.

```text
TEST_SELECT pass=1225 fail=52 files=92 ms=744798 skip=18
```

After the report changed, a final `--json` selection became 94/2018, full=no: it additionally selects `tests/v2/nx48_asset_manifest.test.mjs` because that test references docs. Ran that sole delta with `timeout 600 node --import ./tests/net/register.mjs --test tests/v2/nx48_asset_manifest.test.mjs`: 54/54 PASS. All 93 unique executable files in the final selection are covered, plus the one Darwin quarantine. See `selection-final-comparison.json` and `selector-final-delta.log`. The TEST_SELECT footer above remains the original 92-file run, not a synthesized total.

The selector is not green. Its failures are base/env, with no failure attributable to this deliverable. Baseline conditions, distinguished below, are preserved instead of changing unrelated tests:

| Files | Base/env classification and proof |
|---|---|
| tests/nx86_mackit_negative_fixture.test.mjs | Four identical failures: Darwin lacks prctl. Full baseline file run in base-environment.log. |
| tests/v2/g3a_isolation.test.mjs, g3c_isolation.test.mjs, g4d_isolation.test.mjs, nx21_port_isolation.test.mjs | Existing graph refusal NX21_UNKNOWN_EDGE: js/lm/index.js dynamic import may target js/jobs4/port/crane.js. Same named assertions and error signatures on base; base-environment.log and base-nx21.log (including aggregate matrix failure). These are baseline graph failures, not OS-only claims. |
| tests/v2/nx07_migration_scope.test.mjs, nx75_migration_fixture_lifetime.test.mjs | Six identical Linux-supervisor/prctl/startup failures. Full baseline file runs in base-environment.log. |
| tests/v2/i1e_activation.test.mjs | Existing ENOENT scandir /proc with async follow-on activity. Test and producer bytes match base. base-i1e-proof.json invokes the unchanged BASE producer with an immediately exiting child and records the same ENOENT/syscall/path, avoiding a second leaking detached fixture. This is a producer probe, not a claimed second full-file baseline run. |
| tests/pages/build_pages.test.mjs | Existing asset-byte oracle: D_portrait_man_ga.webp actual 10650 vs expected 42648. Same failure in base-pages.log; asset/ledger untouched. |
| tests/pages/cifix127_entry_manifest.test.mjs | Existing AST callback-count oracle 0 !== 1 at module initialization. Same failure in base-pages.log; test untouched. |

`base-failure-comparison.json` compares printed failing test names and unchanged test sources; `base-error-signatures.json` compares normalized error signatures. Baseline logs keep original Node aggregate counts. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is existing base/env per primer; Linux CI reruns it. The new/changed entry checks have zero skips.

## Test oracles updated

- `tests/entry1_release.test.mjs:60`: before, expected the historical CSS plus the already-approved phone NameError/Play rules; after, compares that same complete CSS plus exactly the three new lines (comment + two captcha rules). Decision: ENTRYFIX1FUFU Task 2 requires hiding an unlabelled stray glyph while retaining meaningful states. Full-byte comparison, provider phrases, default OFF, auth bounds and mutation guards remain active. This file is inside WRITE_SET.
- No assertion outside WRITE_SET changed.

## Incidental

None. Changed files are css/ui3/entry_v2.css, tests/entry1_name_layout.test.mjs, tests/entry1_release.test.mjs, KNOWLEDGE.md and docs/ENTRYFIX1_REPORT.md.

## Cleanup and handoff

The selected I1e test left two own detached fixture processes after its /proc error. SIGTERM only PIDs 6496 and 6484, leaf first, after verifying current ancestry to this session's recorded selector launch, unchanged PID generation and cwd inside this worktree immediately before each signal. Both were confirmed gone; `owned-i1e-cleanup.json` preserves proof. No process group or unrelated process was signalled.

Own temporary checkout and test directories were removed; `temp-cleanup.json` records cleanup. All evidence remains in E. Committed only on mac/ENTRYFIX1FUFU; final commit receipt is E/commit.json. No child agents, push, deploy or release. This report is byte-identical at docs/ENTRYFIX1_REPORT.md, E/ENTRYFIX1_REPORT.md and E/ENTRYFIX1FUFU_REPORT.md.

STATUS: GO
