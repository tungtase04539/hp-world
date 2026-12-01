# NQTAIL1 report

Base: `28d1dd9c163ec0b8cab08596e4ba75daa6816f19` (pinned live hotfix line).
Branch: `mac/NQTAIL1`.
Runtime commit: `caef1eb2f2f55a22d2e057e088a1be03428bb87a`.
Initial fixes: `98d3d285780bc61f1d95ae38198247a233a6e9a0`.
Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NQTAIL1`.

This is the partial delivery allowed by the task: items 2, 3 and 4 are fixed.
Item 1 is already walkable on the pinned base; item 5 could not be identified
on this base. Neither is represented as a new fix. Item 6 remains optional
and was not attempted because items 1-5 were not all completed.

## Delivered changes

| Item | Result | Implementation and proof |
| --- | --- | --- |
| 1. THCS gate B | NOT DONE: reported obstruction not reproduced | Both T1 and T3 have 41/41 clear centreline collision probes with player radius 0.42 m, from +4 to -4 m. Real W movement crosses from +4 m outside to more than -6 m inside on base. The existing divider is 1.35 m off the centreline. No THCS source, gate A, fence or collider was changed. |
| 2. Sign / vehicle priority | DONE | The existing E/hand selector compares camera-facing angle, then distance, when a registered sign is within 6 m. A sign ahead beats a nearer lateral bicycle; a vehicle ahead beats a sign behind. The selected prompt and action use the same candidates. Outside sign range, mounted actions, provider negative priorities and the separate touch ride button retain their previous rules. |
| 3. Ceremony captions | DONE | A marked CSS block docks touch landscape captions across the top safe area, and reserves the HUD band in touch portrait. The full safe width keeps the long flowers line above the applause button. Both 932x430 and 430x932 clear the projected skinned avatar and visible controls. Every ceremony caption is checked in VI/EN. PC caption geometry is unchanged. No camera code was changed. |
| 4. THPT sign post | DONE | The board centre moves from 2.00 m to 2.65 m off the main gate axis, placing the inner post at 1.64 m rather than 0.99 m. The board remains on the sidewalk, faces arrivals, and leaves the gate name visible. Other landmark placements and rejection predicates remain unchanged. |
| 5. Live Browse label | NOT DONE: target absent from the specified content tables | Scanned 431 content JSON files: zero exact English `Browse` values. The only matching UI literals in source belong to the hobby/shop module `js/life2.js`, whose existing language observer already rerenders that surface. The task's map/places or passport chip could not be located. An optional clarification was requested; no target was supplied. No speculative UI change was made. |
| 6. NQO extraction tool | NOT DONE: optional prerequisite unmet | The task permits this only after items 1-5. The known `remoteSoleMatrices` closure problem remains a base tool issue. |

`js/main.js` is the located prompt-arbitration owner permitted for item 2.
Only `nearestInteraction()` changes there; it remains exactly 1798 lines.
Bytes outside that function match base, SHA-256
`91801fbf526aed5bcbeacf6a3fb352161299f98cb51d9738d679b5b652ebd129`.
The comparator is a small marked addition to `js/gamehooks.js`.
`js/lm/place_signs.js` publishes target coordinates and changes only the THPT
placement offset. CSS is appended in a separate NQTAIL1 block. KNOWLEDGE.md
is append-only, with the complete original byte prefix preserved.

No changes were made to the sibling name-policy, board-sync or drum-panel
caption topics. No production, server, deployment or push operation occurred.

## New regressions

Each test self-loads the register before dynamic repository imports. Commands
run one file at a time, with both plain `node --test <file>` and
`node --import ./tests/net/register.mjs --test <file>`.
For the red run, `NQTAIL1_BASE=28d1dd9c163ec0b8cab08596e4ba75daa6816f19`
loads the relevant source/CSS from the pinned Git object, with unchanged
dependencies. The current branch is used for green runs.

| Test | Base, each mode | Branch, each mode |
| --- | --- | --- |
| `tests/nqtail1_interaction.test.mjs` | 6 fail / 1 pass | 7 pass |
| `tests/nqtail1_caption.test.mjs` | 2 fail / 2 pass | 4 pass |
| `tests/nqtail1_signpost.test.mjs` | 1 fail / 1 pass | 2 pass |

The caption test covers both touch sizes, both locales, all ceremony captions,
two camera distances, the real salute/applause renderer, visible menu buttons,
joystick and action buttons. Font loading completes before measurement.
Its CPU browser is a layout regression, not a GPU performance claim.
Real GPU proof is recorded separately below.

Receipts: `new-test-counts.json`, `base-*-{plain,preload}.log`,
`green-*-{plain,preload}.log`.

## Packaged dist and native screenshots

The runtime commit was packaged using the required command:

```sh
HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false \
TMPDIR=/Users/macstudio/hp-world-work/tmp/NQTAIL1 timeout 1800 \
node tools/deploy_pages.mjs --project phocang --commit HEAD \
--dry-run --out E/dist
```

It produced 4605 files / 1368.9 MB. Exit 2 is the deliberate false executable's
authentication probe result: packaging and dry-run output completed. No
Wrangler credentials or real deployment were used. The baseline package is
`E/base-dist`. Both were served only on ephemeral 127.0.0.1 ports.
The final report/test-only commit does not change packaged runtime bytes.

All real GPU runners acquired the lease through
`node tools/qa/gpulock.mjs run -- <command>`. Chrome reports
`ANGLE Metal Renderer: Apple M5 Ultra`; Safari 27.2 reports `Apple GPU`.
There is no software-renderer evidence used for visual claims.

Authoritative paired evidence (older exploratory screenshots are retained,
but the following files are the review set):

- `before-projected-capture.json` / `after-final-capture.json`: PC T3 1280x720
  and touch T1 932x430, plus portrait 430x932 in the final capture.
- `before-projected-t{1,3}-cathedral-prompt.png` / `after-final-t{1,3}-cathedral-prompt.png`
  and their `cathedral-action.png` pairs: base mounts the
  lateral bicycle; branch E / actual hand tap opens the cathedral card.
- `before-dist-t{1,3}-thpt-sign.png` / `after-final-t{1,3}-thpt-sign.png`:
  post movement, unchanged gate name visibility. The earlier base capture
  is used because the later base PC pass had a lingering school-info modal.
- `before-projected-t{1,3}-gate-b.png` / `after-final-t{1,3}-gate-b.png`
  and their `gate-b-walk.png` pairs: base and branch centreline
  walking, with no THCS edit.
- `before-captionclean-capture.json` / `after-final-capture.json`, matching
  `caption-932x430.png` / `caption-430x932.png`: landscape caption moves
  from y=286..330 to y=12..56; portrait moves from y=778..832 to y=160..214.
  `caption-comparison.json` records actual skinned-mesh screen bounds,
  projected head/feet and visible controls; branch overlaps are zero.
- `after-flowers-final-capture.json` and its PNGs check the long flowers line.
  The intermediate `after-flowers-capture.json` exposed wrapping into the
  applause button and wallet; the final wider top dock resolves this case.
- `before-touch-safari-932x430-caption.png` /
  `final-safari-touch-caption.png`: native Safari at the exact viewport,
  with touch capability enabled before boot. Caption clears avatar and touch
  controls. `final-safari-pc-boot.png` proves native PC city boot
  after the title-screen fade completes (`titleHidden: true`).
- Both Chrome tiers and both Safari modes boot the packaged city with zero
  page errors. Successful dedicated Safari session receipts are
  `before-touch-safari.json` and `release-safari.json` (which links the successful
  final touch/PC sessions and records the exact 932x430 / 1280x720 viewports).
  An earlier combined Safari session timed out on its second navigation;
  the dedicated fresh sessions passed and are the final proof. A later PC
  attempt found another WebDriver session busy; it was left alone. The final
  fresh touch and PC sessions both passed on the caef1eb package.

THCS budgets remain T1 754 triangles / 5 calls; T3 1058 / 5.
Place-sign budgets remain 8004 triangles / 1 draw call, with texture bytes
T1 838656 and T3 4409600. These values are identical before/after.
`diag.log`: all entities OK, zero JS errors and zero traffic invariant
violations on packaged T3/Metal. `waterbfs.log`: all five destinations reachable.
Those two diagnostics ran before the final CSS-only widening; world, collision
and interaction source bytes did not change afterward. Final native city and
caption captures use the caef1eb package.
Native runners are retained in evidence `qa/` for review.
`proof-manifest.json` records the size and SHA-256 of all 47 authoritative
screenshots, native measurements and supporting receipts named here.

## Existing regressions and selector

The mandatory host selector ran with a 7200-second outer timeout and
`--concurrency 1`:

```sh
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs \
  --base 28d1dd9c163ec0b8cab08596e4ba75daa6816f19 --run --concurrency 1
```

Selection: 933/2158 files, `full=no`; one Darwin-only skip leaves 932 files
to run. No full suite was run. Existing browser-driven selections ran
headless. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is the
host's documented /proc fixture exclusion (base/env; Linux CI reruns it).

The direct-reference matrix requires both plain and preload for 174 files.
Already successful serial selector invocations are reused only for the same
file/mode; JS is unchanged from those runs. The final CSS receives a separate
13-file, both-mode rerun, and all three new tests are checked in both modes.
Receipts record reused invocations explicitly instead of counting them as
additional executions.

```text
TEST_SELECT pass=10113 fail=40 files=932 ms=6668154 skip=30
```

The selector completed in about 111 minutes and reports 40 failed cases in
23 files. Final validation found no introduced failure in the delivered items.

- Direct-reference matrix: 174 files x 2 modes = 348 completed file/mode checks;
  321 pass and 27 base/env failures. This includes 281 direct invocations and
  67 successful serial-selector results reused in the same mode.
- Final caption CSS matrix: 13 files x 2 modes = 26/26 pass.
- New regressions: 13 cases per mode, all 26 green executions pass; the intended
  failing cases are red on the pinned base in both modes.
- Placement/interaction, THCS frontage/provenance/world, mounted rejoin, wheel,
  tutorial ride and phone-action gates pass in both modes (`key-gates.json`).
- Repository evidence hygiene passes in both modes.

All 23 files reported by the selector have confirmed failures on the pinned
base. Error causes were inspected, not inferred only from matching test names.
Two distinctions are retained explicitly: ENTRY1 hit the shared GPU lease
wait in the selector, while isolated branch/base runs both hit the existing
captcha locator timeout; NX140's selector-only RSS failure passed on isolated
branch and base. The NX140 sync-observer failure seen in that branch rerun also
reproduced in a targeted base run. These are environment/fixture results, not
new NQTAIL1 regressions.

The initial server-base attempts lacked the server dependency link. The base
fixture was linked to exactly the branch's dependency directory and all five
server files were rerun. The earlier `*.missing-deps.log` receipts are retained
but excluded from the conclusions below. No server source was edited.

| Selected file | Classification and inspected cause |
| --- | --- |
| `server/test/i1a_economy.test.js` | base/env: Linux-only /work scratch path is absent on this Mac. |
| `server/test/i1e_internal.test.js` | base/env: Linux-only /proc/self/task/.../children is absent. |
| `server/test/m4_settle.test.js` | base/env: Existing settlement expectation: actual 12000 versus expected 10000. |
| `server/test/nx140_gateway_seq_fuzz.test.js` | base/env: Async observer assertion reproduces on base. The selector RSS failure passes on isolated branch and base. A sync-observer failure in the full branch rerun also reproduces in targeted branch/base runs (false versus true); fixture behavior is intermittent on this host. |
| `server/test/shared_constants_drift.test.js` | base/env: Existing BUILD_RADIUS source-pattern assertion no longer matches world.js. |
| `tests/a10_lm_night.test.mjs` | base/env: Existing geometry-helper vertex/hash fixture drift. |
| `tests/centralstrip_integration.test.mjs` | base/env: Existing T1/T3 whole-scene triangle budgets. |
| `tests/cvhflag1_runtime.test.mjs` | base/env: Existing outside-CVH world.js byte pin. |
| `tests/entry1_name_layout.test.mjs` | base/env: Selector GPU lease wait timed out; isolated branch/base both time out on #entryV2 .u3-captcha > div in plain/preload. |
| `tests/gfx_xb2c_health_world_t1.test.mjs` | base/env: Existing software cache fixture: renderer reload deadline and missing local asset URLs; not native GPU proof. |
| `tests/gfx_xb2c_health_world_t3.test.mjs` | base/env: Existing software cache fixture: renderer reload deadline and missing local asset URLs; not native GPU proof. |
| `tests/gfx_xb5bsl_slices.test.mjs` | base/env: Existing world.js byte/hash fixture drift. |
| `tests/gfx_xb9_mapping.test.mjs` | base/env: Existing thptnq:thptnq:stucco authored-UV assertion. |
| `tests/lm/cifix105_oracles.test.mjs` | base/env: Existing T1/T3 whole-scene triangle oracle. |
| `tests/nq/nqoe_cert.test.mjs` | base/env: Existing nq_hs_female.glb certification hash pin (93a262... versus 15d0c4...). |
| `tests/nqo/nqoc_build.test.mjs` | base/env: Known optional item 6: remoteSoleMatrices missing from tool-extracted closure. |
| `tests/nx86_mackit_negative_fixture.test.mjs` | base/env: Linux prctl symbol is absent on Darwin. |
| `tests/pages/build_pages.test.mjs` | base/env: Existing D_portrait_man_ga.webp pin: actual 10650 bytes versus expected 42648; reproduced in both modes. |
| `tests/v2/g5b_integration.test.mjs` | base/env: Existing legacy world geometry/template deep-equality fixture. |
| `tests/v2/i1e_activation.test.mjs` | base/env: Linux /proc fixture; only this run's verified detached descendants were reaped after assertions. |
| `tests/v2/nx07_migration_scope.test.mjs` | base/env: Supervisor explicitly requires Linux /proc and prctl. |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | base/env: Linux supervisor unavailable; held-startup timeout and explicit platform refusal. |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | base/env: Linux fixture owner /opt/box/game-shot.mjs is absent. |

The additional direct plain-mode failures are existing loader/environment
contracts: 16 files cannot resolve `three`; `gfx_xb2c_runtime` has the same
plain-mode assertion/module-resolution failures; `net/audio_feel` has the same
zero engine/rpm/squeal fixture values; `net/preship_fix-input` and `net/ui3_touch`
require `window`. The remaining direct reds are the ENTRY1, Pages, G5b and I1e
cases listed above. All 27 direct failed file/mode checks reproduce on base.
The full normalized G5b failure block also matches byte-for-byte after removing
paths and elapsed time (SHA-256
`0d8d630b47fca276d90521e7566dbe1e6d967e21e29a92bac9b98bc8e51cec83`).

Receipts: `regression.json`, `css-final-regression.json`, `selector-baseline.json`,
`base-comparison.json`, `audit-results.log`, `selector-rerun.json`,
`nx140-observer-recheck.json`, `base-server-dependencies.json`, and their
per-file logs. The legacy software-rendered cache fixtures are not used as
native GPU evidence. Native evidence remains the Metal/Safari captures.


## Test oracles updated

- `tests/lmsign1_placement.test.mjs:32`: before, every board centre had maximum
  lateral offset `2.5`; after, `(id==='thptnq'?2.65:2.5)`. NQTAIL1 item 4
  explicitly requires the nearest post to clear 1.6 m. With two posts spaced
  2.02 m, the centre must exceed 2.61 m. The task-specific exception is 2.65 m,
  with a provenance comment at line 31. No other assertion was relaxed or
  removed; the new regression checks actual post offsets and all rejection
  predicates. Authorization: task item 4 and the host rule allowing minimal
  obsolete test-oracle updates outside WRITE_SET.

## Incidental

None. No census or registry fixture needed an incidental edit. No hash pin
was changed. Evidence and packaged assets remain ignored under E/ and are
not committed.

## Final checks

All changed JS/MJS files pass `node --input-type=module --check < file`.
`git diff --check` is clean. Main remains 1798 lines; its bytes outside
`nearestInteraction()` match the pinned base. The original KNOWLEDGE.md byte
prefix is intact. Current runtime files exactly match the packaged commit
`caef1eb2f`; `E/dist/version.json` records that SHA. No E/ file is tracked.
Receipt: `final-static-checks.json`.

The owned detached base worktree and `/Users/macstudio/hp-world-work/tmp/NQTAIL1`
were removed after all tests completed. Shared dependencies and native evidence
remain intact (`cleanup.json`). The eight I1e cleanup signals have recorded
ancestry and worktree-cwd checks in `test-owned-cleanup.jsonl`; no unrelated
process or port was stopped.

The 140-minute wall-clock target was exceeded while finishing the mandatory
111-minute selector and serial branch/base checks. No test was omitted to meet
that target. The final local test/report commit is recorded in `final-git.json`;
its runtime bytes remain those of the packaged caef1eb commit.

GO applies to the finished items 2, 3 and 4. Items 1, 5 and optional 6 retain the
NOT DONE reasons in the delivery table.

STATUS: GO
