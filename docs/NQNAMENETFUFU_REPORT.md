# NQNAMENETFUFU — name-tag polish and owner frames

Pinned base: `fec393558b93238d90de2753292c60c30711d38f`. Branch: `mac/NQNAMENETFUFU`.
Evidence E: `/Users/macstudio/hp-world-work/jobs-out/NQNAMENETFUFU`.
Precondition verified: `js/net/nametags.js` contains `drawIdTag`.

## Delivered

The existing 64 px atlas cell retains a 62 px identity plate. Measured row layout now reserves six pixels below the text block and uses a one-pixel inter-row gap. The final phone captures gain **3 atlas px of bottom clearance** over the pre-fix captures for student, alumni, share-off and long-name cases. Stacked accents and descenders remain inside the outline. The identity headline stays at **14 px**, the cohort/declaration at **13 px**; wide text receives an ellipsis instead of a smaller font.

The opaque background and one-pixel border are retained. Radius is now half the plate height (**31 px**), matching the pill silhouette. All text continues through the existing registered `UiText`/moderator/`drawUiText` path.

The size floor applies only at **distLevel 0**. The pre-cap native phone distance probe showed two visible NQ tags out of four (`E/crowd-distance-before/remote.json`). Final near and distance fixtures show four, with zero overlaps or clipped plates. Distance level 1 uses the ordinary distance scale; the near floor still keeps the cohort above 13 CSS px.

The two-player harness places #0001/#0002 six world metres apart. Its final PC student frame has **351.8445 CSS px** between the projected plates. Crowd spacing also accounts for the PC viewport's shorter height. The probe identifies the primary plate by its discriminator and records every projected plate, rather than accepting whichever quad happened to be last.

The QA texture observer now distinguishes CPU canvas upload wrappers from allocated WebGL textures. It checks `renderer.properties.has()` before `get()`: calling `get()` on an uninitialized source creates an entry and changes Three's next copy to its framebuffer path. The new Node regression verifies both observer neutrality and the actual GPU texture count. Earlier diagnostic captures are retained under E; acceptance uses the frozen final capture below.

## Native GPU verification

Commands, each with a 90-minute timeout:

```sh
timeout 5400s node tools/qa/nq/nqnamenet_remote.mjs --visual-only --out /Users/macstudio/hp-world-work/jobs-out/NQNAMENETFUFU/remote-verified
timeout 5400s node tools/qa/nq/nqnamenet_remote.mjs --enabled-only --tiers 3 --out /Users/macstudio/hp-world-work/jobs-out/NQNAMENETFUFU/two-player-verified
```

Headless native Chromium, **ANGLE Metal / Apple M5 Ultra**, through `openGame`/gpulock, one browser at a time. The static host binds an available port in **18220–18239**; temporary HTTP/WS fixtures use ephemeral backend ports. No port was freed or displaced. Network requests stayed local. The inherited pinned clothing stand-ins are recorded in the asset manifest; these frames certify tags, not outfit assets or FPS.

| Check | Final result |
| --- | --- |
| Viewports | 390×844 DPR3 (1170×2532 PNG), 1280×720 DPR1 |
| Tiers and lighting | T1/T3 × day/night |
| Cases | student, alumni, share-off, long-name ellipsis, `ẤỆ` accents, reported |
| Case frames | 48, all matrix combinations present |
| Four-player crowd frames | 16; four NQ plates each, zero overlap/clipping |
| Lowest measured near text / cohort | 12.0627 / 13.0679 CSS px |
| Lowest measured core-ink contrast | 8.0789:1 |
| Minimum ink top / bottom clearance | 3.6904 px from cell top / 6.1904 px above inner bottom outline |
| Atlas draws | **1** in every case and crowd frame |
| Added atlas draws / GPU textures / programs | **0 / 0 / 0** |
| Atlas/material replacement | none |
| Reported NQ identity | absent in all eight reported frames; ordinary nickname retained |
| PC two-player plates | both visible, no collisions in all six captured stages |

Evidence: `E/remote-verified/remote.json`, `E/two-player-verified/remote.json`, `E/checks/visual-verdict.json`, and `E/checks/visual-verification.log`. The final runtime, harness and test hashes match `E/checks/capture-source.json`. PNG dimensions and source/copy hashes were checked without modifying the images. Sixteen T3 case viewports and all eight copied owner PNGs were opened and inspected; `E/checks/visual-review.json` records the review.

Eight new PNGs are in both `E/owner/` and the requested **`/Users/macstudio/hp-world-work/jobs-out/NQNAMENETFU/owner/`**. Their prefix is `NQNAMENETFUFU-`; the four pre-fix frames remain intact.

| Suffix | Final source |
| --- | --- |
| `student.png` | `remote-verified/t3-phone-day-student.png` |
| `alumni.png` | `remote-verified/t3-pc-night-alumni.png` |
| `share-off.png` | `remote-verified/t1-phone-night-share-off.png` |
| `reported.png` | `remote-verified/t1-pc-day-reported.png` |
| `accents.png` | `remote-verified/t3-phone-day-accents.png` |
| `phone-crowd.png` | `remote-verified/t3-phone-day-crowd-near.png` |
| `phone-crowd-distance.png` | `remote-verified/t3-phone-night-crowd-distance.png` |
| `pc-spacing.png` | `two-player-verified/t3-student.png` |

Copy manifest: `E/checks/owner-frames.json`. All eight requested-directory copies were viewed individually after copying.

## Required tests

Each file passed separately as plain `node --test --test-reporter=tap <file>` and with `--import ./tests/net/register.mjs`:

| File under `tests/nq/` | Plain | Preload | Fail / skip / todo |
| --- | --- | --- | --- |
| `nqnamenet.test.mjs` | 17/17 | 17/17 | 0 / 0 / 0 |
| `nqnamenet_visual.test.mjs` | 4/4 | 4/4 | 0 / 0 / 0 |
| `nqnamenet_polish.test.mjs` | 4/4 | 4/4 | 0 / 0 / 0 |
| `nqname_identity.test.mjs` | 7/7 | 7/7 | 0 / 0 / 0 |
| **Total** | **32/32** | **32/32** | **0 / 0 / 0** |

The new test self-loads `../net/register.mjs` as its first statement and dynamically imports repo modules afterward. All **four new tests fail on the exact pinned base nametag/harness blobs**, in both modes: bottom padding, wide-row overflow, the distance crowd, and counting CPU wrappers as GPU textures. All four pass on the candidate. Base controls use Git blobs in `E/base-check` and unchanged dependencies. TAPs and exit/count records: `E/checks/polish-base-{plain,preload}.tap` and `E/checks/required-individual.json`.

`node --check` passes for all four changed JS/MJS files; `git diff --check` is clean. The unchanged release-text gate returns `errors: []` for `js/net/nametags.js` (`E/checks/text-rule.json`); `ci_brand_grep` exits 0 (`E/checks/brand-grep.log` and `.exit`). No scanner, moderator, release rule, or loader was edited. The existing no-identity atlas-command hash and NQ-OFF isolation assertions pass unchanged.

## Selected regressions

```sh
timeout 10800s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base fec393558b93238d90de2753292c60c30711d38f --run
```

```text
TEST_SELECT pass=4450 fail=18 files=454 ms=3398743 skip=21
```

Raw selector exit: **1**. All 18 failures below are reproduced base/base-env failures; **zero new deliverable failures** remain. The final selection including all five changed files is unchanged at 455 tests (`test-selection-final.json`); 454 run after quarantine. The 21 skips are inherited; required/new tests have zero skips. This is a task-scoped GO. Reconciliation: `E/checks/selector-classification.json`.

The selector selected 455/1808 files with `full=no`; its Darwin quarantine removes the unchanged watchdog fixture. The Mac-wide slot wait reached 1,200,011 ms and the runner then admitted the job through its existing fail-open policy. This wait was allowed to complete. No full suite was run.

No selected file was excluded for containing browser support. Browser-capable files retained their selector CLI modes; their opt-in GPU branches were not separately enabled. The required visual driver used headless Metal. Selection/mode evidence: `E/checks/test-selection.json` and `E/checks/selected-browser-files.json`.

| Existing failed file(s) | Failures | Pinned-base evidence |
| --- | --- | --- |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | base/env: absent Linux `prctl`; pinned test/fixtures reproduce 2 pass / 4 fail in `base-nx86.tap` |
| `tests/v2/i1e_activation.test.mjs` | 1 | base/env: missing `/proc`; pinned test/helper reproduce the same failure in `base-i1e.tap` |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | base/env: NX75 Linux supervisor requirement; pinned tests/fixtures replayed |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | base/env: same supervisor guard and missing-start witness; combined base replay 3 pass / 6 fail in `base-nx07-nx75.tap` |
| `tests/pages/build_pages.test.mjs`, `tests/pages/glb_parts.test.mjs` | 3 | base: same inherited release-text refusals and reference error; all three focused cases replayed while HEAD was exactly the dispatch base (`pages-base-head.txt`, `base-pages-head.tap`) |
| `server/test/i1a_economy.test.js` | 1 | base/env: missing Linux `/work/i1a-restart-*`; pinned server snapshot reproduces the same ENOENT in `base-server-env.tap` |
| `server/test/i1e_internal.test.js` | 1 | base/env: absent `/proc/self/task/<pid>/children`; the same pinned replay reproduces it |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 2 | base/env: async minimized replay remains unverified at line 33; seeded run hits `child-rss-ceiling` / `resource-baseline` at line 44. Both match the pinned snapshot (`base-nx140.tap`). |

The full pinned NX140 replay also fails its synchronous minimized-replay check, which passed in the selector. That additional base-only variation is retained in the raw 0-pass / 3-fail control; no threshold or assertion was changed. Server source/JS/content/tools were archived directly from the dispatch commit; source/dependency provenance is in `E/checks/base-server-source.json`.

The pages plan assertions read Git HEAD blobs; their replay HEAD was the pinned base. The login case uses a stub Wrangler and dry-run mode with the no-deploy guard enabled. No production account or deployment was used.

The selected I1e Linux cleanup fixture left two interval processes alive after `/proc` failed. Each was signalled by its exact PID only after a fresh live-ancestry check to this session's launch shell and a cwd check inside this worktree. The pinned-base replay used the same checks inside E. Audits: `E/checks/i1e-cleanup-inspection.json`, `i1e-cleanup.json`, `base-i1e-root.json`, and `base-i1e-cleanup.json`. No name, port or process-group signals were used.

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is the runner's existing base/env quarantine; the Linux merge lane owns that replay.

## Test oracles updated

All test edits are inside the supplied WRITE_SET. No outside assertion was changed.

| File:line | Before → after | Cited decision |
| --- | --- | --- |
| `tests/nq/nqnamenet_visual.test.mjs:55` | Enforce the near 12/13 CSS px floor at 7, 17 **and 19 m** → enforce it at 7 and 17 m; retain NFC, ink bounds and row separation at all three distances | This task §5: if the phone crowd is crowded, cap the floor to **distLevel 0 only**. Native pre-cap distance evidence showed two of four tags; the new regression requires four separated distance plates at ordinary scale. |

## Scope and Incidental

Repo edits are confined to `js/net/nametags.js`, `tools/qa/nq/nqnamenet_remote.mjs`, the two allowed `tests/nq/nqnamenet*.test.mjs` files, and this report. `js/nq/**`, server code, mapdata and CSS are unchanged. **Incidental edits: none.**

Code edits are in the named worktree; saved evidence is in E plus the requested owner directory. Only temporary localhost test fixtures were started. No push, deployment, production restart, install, external fetch or child agents were used. No host credentials or auth homes were accessed.

## KNOWLEDGE

- Identity layout measures stacked Vietnamese accents, keeps fixed font floors and fits through `UiText` ellipsis. Its near size floor stops at distance level 0 so a phone crowd can retain more visible plates.
- A QA observer must not call Three's `properties.get()` for an uninitialized CPU canvas upload wrapper. `get()` creates an entry; Three's copy implementation uses entry presence to choose a framebuffer copy. Check `has()` first and record CPU upload sources separately from allocated GPU textures.

STATUS: GO
