# NQCAMPUS3FUFU — arcade and stair follow-up

Base: `b9559a1b82d7cb07579b59cf7b0bfe38bc91ebed`. Branch: `mac/NQCAMPUS3FUFU`.
Evidence directory E: `/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3FUFU`.

The upper arcade now uses sampled shaded ochre rear walls and cream returns. The stair has a tall rear/far enclosure, a ceiling, landing returns, slab undersides and perimeter faces. Functional gates pass with the original school/global caps. The requested frozen-camera A4 re-score remains incomplete because its camera file was not supplied.

## Scope and review items

| Review item | Result |
|---|---|
| 1. Merged pins | Verified the pinned base contains the merged `291416/125988` NX142 and `301175/131851` nhaken2g literals. Re-measured and updated only exact totals for this job's geometry. All six focused files plus the new regression pass plain/preloaded. |
| 2. Frozen A4 | Not re-scored. Exact inherited cameras and annotations are absent from this checkout and MAC_ATTACH. The prior 10–14/20 and 0/26 accepted rows are historical review results, not a measurement of this candidate. |
| 3. N124 upper arcade | Rear walls use `#d1b989`, the RGB median [209,185,137] of the original N124 upper-wall patches. T3 has cream arch returns through the veranda depth. Cream ceilings sit below the retained dark roof underside. Bay instances, floor support and arcade collisions retain their layout. |
| 4. Night stair | Closed the rear and far walls, both landing returns, ceiling, bridge/balcony undersides and slab perimeter. The ground corridor retains 2 m headroom; the upper far wall stops before the landing turn. Actual triangle rays, support/clearance and native W-input climbs pass at both tiers. Supplementary night captures show the closed enclosure; the frozen N081/N086/N087 re-score is still outstanding. |
| 5. Mac selection | Required selector launched with a 6,600 s timeout. Selected failures were compared with the actual pinned sources. No full suite was run. Final selector counts and comparisons are recorded below. |

`js/lm/thptnq.js` is unchanged. No photos, brands or new sign strings enter the game. No camera, content, cap, shared lighting or source-text checker file was edited.

## Functional gates and budgets

Final commands, each bounded by `timeout 300`:

```sh
node --test tests/nqcampus_geometry.test.mjs tests/nqcampus_access.test.mjs tests/nqcampus_followup.test.mjs tests/nx142_lm_budget.test.mjs tests/nq/nqflagfix.test.mjs tests/lm/nhaken2g_caps.test.mjs tests/nqcampus_fufu.test.mjs
node --import ./tests/net/register.mjs --test tests/nqcampus_geometry.test.mjs tests/nqcampus_access.test.mjs tests/nqcampus_followup.test.mjs tests/nx142_lm_budget.test.mjs tests/nq/nqflagfix.test.mjs tests/lm/nhaken2g_caps.test.mjs tests/nqcampus_fufu.test.mjs
```

Both pass **22/22 parent tests, no skips**: E/focused-plain-final.log and E/focused-preload-final.log. This includes A1 and the six requested focused files. The new test's first statement self-loads the register and all repository imports follow dynamically. It tests actual emitted wall/ceiling colours and normals, rays through the stair enclosure and slab faces, supported routes, all eight installed trees and the original six-call/whole-school caps.

The same final regression fails on the actual archived pinned production sources in both invocation modes on the absent N124 shade and missing far stair wall, with no setup/import failures: E/new-regression-base-{plain,preload}-final.log. Each tier passes its independent geometry/support/cap subtest on that base.

| Measurement | T1 | T3 |
|---|---:|---:|
| School triangles | 7,848 | 14,766 |
| Actual installed eight-tree triangles | 1,152 | 7,132 |
| Installed school / original cap | **9,000 / 9,000** | **21,898 / 25,000** |
| School calls / original cap | **6 / 6** | **6 / 6** |
| All-module geometry | 130,747 | 299,915 |
| Queued flame triangles | 1,124 | 2,112 |
| Complete ledger / global cap | **131,871 / 142,000** | **302,027 / 340,000** |
| Geometry delta from pinned base | +20 | +852 |
| Invalid vertices / bad normals | 0 / 0 | 0 / 0 |

`ci_brand_grep` is clean: `brand-grep: 0 hits, 77 allowed, 0 stale`; content: `0 hits in 47 files` (E/brand-final.log).

`lm_check` passes all builders: E/lm-all-final.json and E/lm-all-final.log. T1 has **zero triangle headroom**; no cap was increased. Minimum route clearance remains .50 m, maximum sampled support rise is 1/6 m, and 27 support surfaces remain. E/acceptance-functional.json and E/geometry-audit-T{1,3}.json record the measurements.

## Native inspection and preservation

E/inspection-final-T{1,3}/native-preview.json records real headless ANGLE Metal on Apple M5 Ultra through gpulock, with `sourceFrozen=true` and source hashes matching E/source-freeze.json. Both live night W-input walks climb 2 m, move more than 5.3 m and reach within .30 m of the landing. No page or shader exceptions occur. Inherited asset HTTP/console errors remain: E/boot404-base-files.json verifies the 20 unique observed missing resource paths are absent from both pinned Git and the worktree. Capture completion does not certify performance, long soak or A4 acceptance.

The diagnostic camera file explicitly has `frozen:false`. Its three poses inspect the arcade, stair and clock; it is not a replacement for the 13 frozen A4 poses. Final diagnostic images are under E/inspection-final-T{1,3}/preview/development-preview, with night-stair-T{1,3}.png beside them. They show brighter arch returns and enclosed landing walls. Coarse tier detail and dark received shadows remain visible; no ordinal photo scores are assigned to these views.

Final geometry audits retain all **1,627 T1 / 2,795 T3** protected triangle attributes at 1 mm quantization, including every protected roof triangle with **0 m drift**. There are zero missing protected triangles, exact old/new duplicates or positive-area old/new coplanar overlaps. All eight trees remain installed. Native canvas evidence E/atlas-pixels.json records zero changed original-street RGBA bytes for both tiers and both main-thread/worker authoring paths. Geometry-only changes after that atlas check do not alter its material source.

## Frozen A4 and palette input gap

The tracked survey pins the camera bytes to SHA256 `a3b055d4944b7b6205d55193316328a8f93b33f8de48c8827b823ef80cf1d476` and requires the inherited camera file to remain byte-identical. That file and the prior correspondence annotations are absent from MAC_ATTACH and the worktree. The permitted attachments contain the rejection/report and owner photos, not those two evidence files.

A request to read only the prior job's cameras.json and scores.annotations.json is pending. The binding MAC rule permits work only in this worktree and task-named paths, so the unlisted prior-job directory was not read. No frozen pose, correspondence, score threshold or reference coordinate was invented or moved.

The earlier 7/7 palette result belongs to the previous job. This candidate uses the original N124 patch median for its new shaded wall colour, but the frozen-view palette audit cannot be repeated without the exact cameras. This report does not certify current 7/7 palette or improved A4 scores. Worst rows N081, N042, N041, N083, N124 and N086/N087 still require review in the inherited views.

## Selected regression run

```sh
timeout 6600 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base b9559a1b82d7cb07579b59cf7b0bfe38bc91ebed --run --test-timeout 180000
```

`TEST_SELECT_INFO base=b9559a1b82d7cb07579b59cf7b0bfe38bc91ebed changed=6 selected=462/1858 full=no graph_ms=603 parsed=5324 reparsed=6`

`TEST_SELECT pass=4531 fail=46 files=461 ms=3954295 skip=24`, exit 1 (E/test-select-run.log and E/test-select-exit.txt). The 18 failed files are all classified in E/regression-classification.json; no failed file is unclassified. Six intermediate pin failures were corrected and pass the final plain/preloaded gates. The remaining selected failures have actual pinned-base replay or equivalent pinned-input evidence below. E/test-select-final-summary.json records the reconciliation. The 461 executed files exclude the one supplied Darwin quarantine from the 462-file selection; 24 existing subtests are skipped.

Final selection: `TEST_SELECT_INFO base=b9559a1b82d7cb07579b59cf7b0bfe38bc91ebed changed=7 selected=462/1858 full=no graph_ms=792 parsed=5324 reparsed=5`. E/test-select-reconciliation.json verifies the final seven-file change selects exactly the same 462 tests as launch: no added/removed selections and no FULL decision.

The initial Mac-wide slot wait was 202,678 ms. Waiting is not a failure. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is the supplied base/env quarantine. Existing selected browser tests run headlessly as selected. The full suite is never run.

Modelling continued while this long selection ran. Pin assertions were loaded while the final +2-triangle return wall was being added; transient 7848≠7846, 14766≠14764, 292268≠292266 and matching aggregate-pin failures are owned intermediate-state failures, corrected by the final literals and the 22/22 plain/preloaded final runs. They are not classified as base/env. CIFIX93 reaches its unrelated pre-existing public-metadata assertion on both final branch and base after the final ledger passes.

| Failed selection family | Pinned-base comparison |
|---|---|
| centralstrip_integration | Same two outside-tree snapshot hashes on branch and actual base; E/base-centralstrip.log, E/retry-centralstrip.log. Base/pre-existing. |
| nx86_mackit_negative_fixture | Same four Linux prctl fixture failures; E/base-nx86-prepared.log and E/retry-nx86.log. Base/env. |
| v2/i1e_activation | Same /proc ENOENT in branch/base targeted replays; E/{base,retry}-i1e-final.log and controller records. Base/env. |
| v2/nx07_migration_scope, nx75_migration_fixture_lifetime | Same six failures: Linux-only supervisor rejection and 35 s startup acquisition assertion. E/{base,retry}-mac-fixtures-final.log. Base/env. |
| pages/build_pages, glb_parts | Same six unrelated source-context findings in facade_atlas.js and school_kit.js; three assertions fail on actual pinned base too. E/base-pages-final.log. The deploy preflight test uses dry-run/stub inputs; no deployment occurs. Base/pre-existing. |
| pages/rgclean3b, 3c, 3d, 3n | Same stale diagnostic/catalogue assertions on base: 6≠33, 6≠36, the same removed-row multiset and 390≠391. E/base-rgclean-complete.log and E/retry-rgclean-final.log. The 3b historical protection blob is absent in its old c189e81 commit on both trees; E/base-rgclean-protection-proof.json records unchanged inputs. Base/pre-existing. |
| lm/cifix93_profile_budget | Initial measurement-pin race fixed. Final retry and base reach the same nhahat public dimensions/metadata mismatch after the complete ledger passes; E/{base,retry}-ledger-registry-final.log. Base/pre-existing. |
| lm/nx142_wave3_register | Same 15 stale activation-array assertions, with additional hoanbien on actual pinned base and final branch. E/{base,retry}-ledger-registry-final.log. Base/pre-existing. |

Server I1a/I1e targeted replays reproduce the same `/work/i1a-restart-*` mkdtemp and `/proc/self/task/*/children` ENOENT failures on actual pinned base and branch: E/{base,retry}-server-env-final.log. These are base/env.

Server NX140 selection has one pass/two failures. The actual base replay has zero passes/three failures; the final branch replay has one pass/two failures, with the seeded case passing this time. Both replays fail the asynchronous rejection minimized-replay verification. The seeded child RSS ceiling at `resource-baseline` fails in the selection and on base, but passes on branch retry. This Mac variability is base/env, not a campus/server code regression. E/{base,retry}-nx140-final.log retains every outcome; no assertion or resource ceiling was changed. All selected server files completed; no additional failed file remains unclassified.

Incomplete archive setup attempts are superseded by the prepared/complete evidence named above. The base archive retains the pinned production/test bytes and uses the same host dependencies. Existing environment/pre-existing failures are not reasons for the deliverable decision below.

The Linux-only I1e fixture left timers running. Only session-owned descendants were signalled after fresh PID ancestry, start-time and cwd verification. E/selector-fixture-cleanup.json, E/selector-file-cleanup.json and replay controller records retain that proof. No foreign process was signalled.

## Test oracles updated

Authority: this job's item 1 explicitly names the three pin files and requires pins to match its own geometry changes. Items 3–4 mandate arcade returns and stair closure while preserving school/global caps. The user also permits minimal old-behaviour oracle updates. Only exact totals changed; no cap/invariant was loosened and no test was deleted.

| File:line | Before | After | Reason |
|---|---|---|---|
| tests/nx142_lm_budget.test.mjs:100 | T3 291416 / T1 125988 | T3 292268 / T1 126008 | Actual upstream subtotal +852 / +20. |
| tests/nx142_lm_budget.test.mjs:101 | T3 291416 / T1 125988 plus HOANBIEN_COUNTS | T3 292268 / T1 126008 plus the unchanged HOANBIEN_COUNTS | Same complete-inventory delta. |
| tests/nq/nqflagfix.test.mjs:56 | T1 7828 / T3 13914 | T1 7848 / T3 14766 | Actual school geometry; calls remain six. |
| tests/lm/nhaken2g_caps.test.mjs:25 | T3 301175 / T1 131851 | T3 302027 / T1 131871 | Complete measured geometry plus unchanged queued flames. |

The merged base literals were correct and passed the inherited focused run before edits; the older nhaken2g staleness described in the review is already resolved in this pinned base. No further test oracles outside these named files were edited.

## Incidental

None. The seven changed/new files are the two campus modules, the new nqcampus_fufu test, the three named pin tests and this report. No census or registry fixture was adjusted. Private captures and reference evidence remain under E and are not committed.

## Acceptance decision

A1, all six focused files and the new regression pass plain/preloaded; school/global caps, six calls, installed trees, support, protected street geometry and clean brand gates hold. The frozen-camera A4 re-score and current-view palette verification remain incomplete. This job did not push, deploy, release, restart a host service, access credentials or spawn agents.

STATUS: NO-GO: exact frozen cameras were not supplied; A4 re-score and current frozen-view palette acceptance remain unverified.
