# NQNAMENETFU

Dispatch base: `2ecbbb5b6d863938106776d277e146832371ee1a`. Branch: `mac/NQNAMENETFU`.
Evidence root E: `/Users/macstudio/hp-world-work/jobs-out/NQNAMENETFU`.

## Delivered

NQ identity tags are readable on phone and PC in daylight and at night, retain the cohort and self-declared notice, and disappear locally after a report. The existing nickname remains. School-year code now loads only after an identity row arrives, restoring the original NQ-OFF assertion.

Preconditions were checked before editing: `js/nq/netid/sync.js` and `server/src/api/nq_id.js` existed; `js/net/nametags.js` statically imported `../shared/school_year.js`.

## Defects reproduced and fixed

1. **Small text and cramped rows.** The old renderer squeezed the entire identity into one 12-to-8 px atlas line. At the fixture camera this was substantially below readable phone text size. Its baseline at y=51 hugged the rounded plate's bottom at y=54. With an outfit subtitle there was also insufficient space for all the rows. The fix gives the nickname, identity/grade, and complete cohort/declaration separate rows, measures accent ascent/descent, and imposes a screen-size floor. The NQ metadata occupies the outfit subtitle slot while visible. Fonts stay fixed; long names receive an ellipsis instead of shrinking. The student grade and complete cohort/declaration are preserved even when a given name is very long.
2. **Background-dependent contrast.** The old 0.62-alpha plate washed out over bright pavement and passing vehicles. A fails-on-base compositing witness is below 4.5:1. NQ cards now have an opaque dark plate, including the second identity fade level, and light text. The shader, texture dimensions, atlas allocation, and draw ownership stay the same.

The report capture also exposed a nameless role/cohort card remaining after a report. `remote_avatars.js` now clears the complete local NQ line and prevents polling or hide/unhide from resurrecting it. Leave/netId reuse clears that local suppression. Server reporting, name hashes, thresholds, and storage policy are unchanged.

The QA driver now supports `--visual-only`, phone/PC profiles, both lighting conditions, a valid long-name fixture, projected ink measurements, and screenshots from the actual atlas cell. It uses the visible portrait-entry control and closes the report dialog through its close button.

## Visual evidence

Final command, with a 90-minute outer timeout:

```sh
timeout 5400s node tools/qa/nq/nqnamenet_remote.mjs --visual-only --out /Users/macstudio/hp-world-work/jobs-out/NQNAMENETFU/remote
```

The frozen-source final run was initially written to `E/confirmed/remote` and then moved to `E/remote`. Earlier captures remain in `E/first-fix-remote` and `E/pre-final-remote`. `E/checks/final-source.json` pins all six changed code/test files; the hashes were rechecked against the final capture. The final driver JSON records the dispatch base directly; no measurement or PNG was altered.

Native Chromium/ANGLE Metal on **Apple M5 Ultra**, through `openGame`/gpulock, one browser at a time. No software renderer was used for these claims. HTTP, WS, and assets stayed local; missing outfit binaries use the original driver's documented, locally pinned clothing stand-ins. This is tag evidence, not outfit acceptance or an FPS certificate.

| Matrix | Result |
| --- | --- |
| Profiles | 390×844/DPR3 (1170×2532 PNG), 1280×720/DPR1 |
| Tiers and light | T1/T3 × day/night |
| Cases | student, full alumni, share-off, long-name ellipsis, reported |
| Coverage | 40 final frames plus 40 atlas crops, all reviewed |
| Lowest measured core-ink contrast | **6.4825:1**, above 4.5:1 |
| Smallest projected nickname discriminator | 12.0627 CSS px |
| Smallest projected cohort/declaration | **13.0679 CSS px** |
| Atlas draws | **1** for every case |
| Extra draws / textures / programs | **0 / 0 / 0** for every case |
| Atlas and material replacement | none |
| Reported NQ line | absent in all eight reported frames |

`E/checks/visual-verdict.json` checks all 40 combinations, PNG dimensions, Metal identity, projected sizes, bounds, ellipses, suppression, and resources. Core contrast samples the rendered glyph interior and plate within the projected text bounds; antialias transition pixels are not nominal foreground colors. Day/night atlas crops have identical SHA-256 per case. Actual day/night viewport pixels are separately captured.

Reproduction frames are in `E/before/remote` and `E/before/phone-remote`. All 42 sheets covering before, intermediate, and final captures were viewed; `E/review/manifest.json` maps every sheet to its source images. The initial phone attempt was blocked by the portrait-entry overlay, which was then handled through the real entry button.

Four unchanged final viewport images were copied into **both** `E/owner/` and `/Users/macstudio/hp-world-work/jobs-out/NQNAMENET/owner/`. Each was opened individually after copying:

| File | Source |
| --- | --- |
| `NQNAMENETFU-student.png` | `remote/t3-phone-day-student.png` |
| `NQNAMENETFU-alumni.png` | `remote/t3-pc-night-alumni.png` |
| `NQNAMENETFU-share-off.png` | `remote/t1-phone-day-share-off.png` |
| `NQNAMENETFU-reported.png` | `remote/t1-pc-night-reported.png` |

Copy hashes and destinations: `E/checks/owner-frames.json`.

## A5 cleanup

`setIdLine` lazily loads the registered roles table and `school_year.js` together. Pending rows are replayed after loading; cleared rows and disposed owners stay cleared. No `js/nq/**` change was needed. The unconditional NQ-OFF graph again excludes `school_year.js`, `person_name.js`, and the name policy, reaching only `js/nq/flag.js` under NQ. The original no-identity atlas-command hash remains unchanged.

## Tests

Each file passed separately as `node --test --test-reporter=tap <file>` and as `node --import ./tests/net/register.mjs --test --test-reporter=tap <file>`:

| File under `tests/nq/` | Plain | Preload | Fail/skip/todo |
| --- | --- | --- | --- |
| `nqnamenet.test.mjs` | 17/17 | 17/17 | 0/0/0 |
| `nqname_identity.test.mjs` | 7/7 | 7/7 | 0/0/0 |
| `nqod4_look.test.mjs` | 26/26 | 26/26 | 0/0/0 |
| `nqnamenet_visual.test.mjs` | 4/4 | 4/4 | 0/0/0 |

Final combined plain/preload runs also pass 54/54 each. Individual TAPs, combined TAPs, and `required-individual.json` are in `E/checks/`.

The new regression self-loads `../net/register.mjs` as its first statement and imports repo modules dynamically. All **four tests fail on the exact pinned base runtime blobs**, for projected text size, contrast, long-name fitting, and the NQ tag remaining after a report; all four pass on the candidate. `E/base-check` uses Git blobs for both changed runtime modules and unchanged worktree dependencies. Logs: `visual-regression-base.tap` and `visual-regression.tap`.

`node --check` passes on all six changed JS/MJS files. The unchanged `checkContent(file, releaseText(...).check, rules, source)` gate returns `errors: []` for both runtime files. `ci_brand_grep` exits 0: 0 hits, 77 allowed, 0 stale; shipped content has 0 hits in 36 files. No scanner, policy, or release checker was edited.

The selector caught a second occurrence of the pre-existing accent-measurement probe. Both measurement sites now reuse one constant, preserving the original glyph probe and pixels. The actual JS inventory test was rerun and passes 1/1; its baseline was not edited.

## Server on Mac

`node --test server/test/nqnamenet.test.js` passed, then the TAP reporter run confirmed:

```text
# tests 18
# suites 0
# pass 18
# fail 0
# cancelled 0
# skipped 0
# todo 0
```

Full TAP: `E/checks/server.tap`.

## Selected regressions

```sh
timeout 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 2ecbbb5b6d863938106776d277e146832371ee1a --run
```

```text
TEST_SELECT pass=4462 fail=19 files=455 ms=3740605 skip=21
```

The raw selector exits 1. Of its 19 failures, 18 are reproduced base/base-env failures and one is the now-fixed i18n probe duplication; the focused final rerun passes. This is a task-scoped GO, not a claim that the inherited release-wide gates are green.

Selection was 456/1805 with `full=no`; the Darwin quarantine excludes the existing watchdog fixture, leaving 455 files to run. `TEST_SELECT_WAIT 3 slot=1/6` records a 3 ms slot wait. The full suite was not run. No selected files were excluded for browser scope; their standard selector modes were retained. The required art driver used headless Metal. Evidence: `E/checks/test-select.log` and `test-selection.json`.

Failures already checked against the pinned base:

| Existing file | Selected failures | Classification and replay |
| --- | --- | --- |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | base/env: missing Linux `prctl`; pinned test/fixtures reproduce 4 failures (`base-nx86.tap`) |
| `tests/v2/i1e_activation.test.mjs` | 1 | base/env: missing `/proc`; pinned test reproduces the same `ENOENT` (`base-i1e.tap`) |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | base/env: NX75 explicitly requires Linux; same failures on pinned tests/fixtures |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | base/env: the same Linux supervisor guard and 35-second missing-start witness reproduce (`base-nx07-nx75.tap`, combined 3 pass/6 fail) |
| `tests/pages/build_pages.test.mjs` and `tests/pages/glb_parts.test.mjs` | 3 | base: replayed unchanged tests while HEAD was still exactly the dispatch base; the same 43 inherited text refusals plus missing sampler-budget build reference remain (`base-pages-head.tap/json`) |
| `server/test/i1a_economy.test.js` | 1 | base/env: `/work/i1a-restart-*` does not exist on Mac; pinned server snapshot reproduces it |
| `server/test/i1e_internal.test.js` | 1 | base/env: missing `/proc/self/task/<pid>/children`; pinned server snapshot reproduces it |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 2 | base/env: asynchronous minimized-replay verification fails on the pinned snapshot; seeded RSS guard is intermittent on base (initial full replay passes seeded; then dedicated repeats pass once/fail twice with `child-rss-ceiling`), and the candidate dedicated repeat also fails with that RSS condition |

Server replay source/data/scripts/tests were archived directly from the dispatch commit into `E/base-server`; unchanged dependencies are linked to this worktree. All passing and failing NX140 repetitions are retained (`base-server-replay.tap`, `base-nx140-seed-{1,2,3}.tap`, `head-nx140-seed.tap`). No server assertion or resource bound was changed. The raw selector also records the one candidate i18n inventory failure fixed above; its focused final rerun is green.

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is the runner's existing `/proc` quarantine, recorded as base/env and left for the Linux merge lane.

Final failure audit: all 10 reported failed files are accounted for above (nine base/base-env files, one corrected file). No unresolved deliverable regression remains. Machine-readable reconciliation: `E/checks/selector-classification.json`.

The selected I1e Linux cleanup fixture stalled after `/proc` failed. Its two still-live children were signalled individually only after verifying live ancestry to this session's launch root and cwd inside this worktree. The base replay used the same guarded cleanup. No group/name/port signals or signals to other jobs were used. Audit: `fixture-cleanup.json` and `base-i1e-cleanup.json`.

## Test oracles updated

All changes below are inside the supplied WRITE_SET; no outside test assertion was changed.

| File:line | Before → after | Authorization |
| --- | --- | --- |
| `tests/nq/nqnamenet.test.mjs:112` | Synchronous row setup and one adjacent identity line → await lazy setup and require exact NFC identity and cohort rows; steady repaint/resource assertions retained | Task 1 readable layout; task 3 lazy school-year load |
| `tests/nq/nqnamenet.test.mjs:142` | Ellipsis and cohort required in the same tiny line → ellipsis in the headline, complete cohort/declaration in its own row | Task 1 ellipsis with legible text |
| `tests/nq/nqname_identity.test.mjs:180` | Relaxed assertion requiring school-year code in the OFF graph → original assertion excluding it | Task 3 explicitly requests restoring the original assertion |

## Owner decision: common-name holds

Policy is unchanged. The hold queue is keyed by name hash. Three distinct reporters of a common given name such as **An** can therefore hold that name across accounts.

| Option | Effect and tradeoff |
| --- | --- |
| Keep **N=3** | Fast response to abuse; preserves the common-name collateral-hold risk |
| Raise **N** | Makes accidental or coordinated holds harder; also slows responses, and still shares a hold across accounts with the same name |
| Key by **accountId + nameHash** | Confines each hold to the reported account/name pair; requires a separate owner-approved server change and moderator-queue handling |

Changing the key is the option that directly addresses cross-account collateral holds. The threshold choice remains the owner's decision.

## Scope and incidental changes

Repo changes are confined to `js/net/nametags.js`, `js/net/remote_avatars.js`, the three allowed identity/nametag test files, `tools/qa/nq/nqnamenet_remote.mjs`, and this report. `css/nq.css` has zero added lines. `js/nq/**`, server production code, and `js/mapdata.js` are unchanged. Incidental edits: **none**.

No push, deployment, release, service restart, install, external network fetch, or child-agent delegation was performed. Results and replay fixtures are under E; only the four requested owner copies were written to the named NQNAMENET owner directory.

STATUS: GO
