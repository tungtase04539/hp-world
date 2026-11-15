# NQCLOCK — nhà đồng hồ đối diện cổng chính

Date: 15/11/2026. Branch: `mac/NQCLOCK`. Pinned BASE: `8870591ecdaf0713b3014f2e1ea01595e4980a78`.

Code commits: `bf7faf0d08393e0dfa3ef016c07b2c72e253e704` and `c2dd9a295` (Vietnamese commit messages). Evidence directory E: `/Users/macstudio/hp-world-work/jobs-out/NQCLOCK`.

The clock elevation is now on the WEST range facing the main Mê Linh gate. The authorized geometry and consumer changes are committed. The live acceptance remains **NO-GO**: two of six legacy courtyard trees installed separately by `js/world.js` obstruct the gate-to-clock view. A5's WRITE_SET excludes that file. A concrete two-line guard and native preview were prepared in E and scope approval was requested; no approval has been received. The guard is not applied or committed.

## Survey and frozen photo comparison

`E/survey2.json` was completed before geometry. It contains all 29 requested photographs: N030–N042, N062–N070, N104–N106, N116, N124, N083 and N135, with wing, viewing heading, observations, uncertainty and source hash. The owner's statement, “Đối diện cổng trường là tòa nhà có đồng hồ mà”, anchors the assignment. The gate walk sequence N030–N036, frontal clock view N037 and oblique N041 support the west clock block; its perpendicular right-hand arcade is north. The stair/drum remains on the north arcade. No photograph contradicts this assignment. Unsurveyed intrinsics and oblique/rear-view assignments remain explicitly uncertain in the survey.

`E/cameras2.json` records one calibration, frozen before geometry, 1600×1200/DPR1, clear weather and 10:00 lighting. Its poses are identical for BASE/final and T1/T3. N032's close gate pose includes the arch/bars; no candidate-specific camera adjustment was made.

Private comparisons, kept only in E:

- `comparison/N032-T1.jpg`, `N037-T1.jpg`, `N041-T1.jpg`, `N124-T1.jpg`, and the corresponding T3 rows: owner photo | BASE | final.
- `comparison/A4-T1.jpg`, `A4-T3.jpg`: complete four-row sheets.
- `comparison/walk-in-T1.jpg`, `walk-in-T3.jpg`: BASE/final gate walk-in view.
- Original render frames: `frames/{BASE,final}/T{1,3}/{N032,N037,N041,N124,walk-in}.png`.

No private photograph, contact sheet or screenshot is committed or shipped.

## Geometry and protected streets

The existing west two-storey range and its original red hip roof now carry the clock elevation, central raised gable and single round dial, wide central steps and two planters. Ochre/cream/green measured palette and atlas sizes are retained. North receives the two-storey arcade, white rails, green doors, stair and drum. Its independent three-storey Nguyễn Đức Cảnh street front and side gate retain their original triangles.

The court is 28×15 m along the corrected gate/clock axis. Beds and their six small trees move to the south yard edge; the corner and rear trees remain, for eight authored trees. The rear shed/wall and walkable routes clear the corrected central approach. Upper arch crowns stay below the eave; low-detail wall strips preserve the stair opening without overlapping per-bay fragments.

| Measurement | T1 | T3 |
| --- | ---: | ---: |
| School triangles | 7,788 | 14,966 |
| Authored installed trees | 8 | 8 |
| Tree triangles | 1,152 | 7,132 |
| School + authored trees | 8,940 / 9,000 | 22,098 / 25,000 |
| School draw calls | 6 | 6 |
| Walkable surfaces | 27 | 27 |
| Invalid data / bad normals | 0 / 0 | 0 / 0 |
| Protected BASE triangles matched | 6,028 / 6,028 | 10,148 / 10,148 |

`E/protected2-T{1,3}.json` checks every BASE triangle outside inventoried courtyard features, including all four street sides and the complete original west roof. Position quantization is 1 mm; material/band, normal, colour and UV are included. BASE and matched signatures are equal. `E/protected-multiset-T{1,3}.json` independently consumes signature counts and confirms the same complete match with triangle multiplicity preserved. No introduced exact duplicate triangles exist. `E/geometry-audit-T{1,3}.json` also records zero owned/unowned coplanar overlaps. The broader `E/all-coplanar.json` finds zero self-overlaps in either newly assigned inward elevation; remaining original overlap groups do not increase (T1 1,806→1,806 pairs; T3 3,040→3,032). Maximum step rise is 1/6 m; the existing access, support, palette, cap and six-call gates pass.

## Generated site, mirror and consumers

`js/nq/site.js` was regenerated using `tools/nq/dump_site.mjs --live --tier 1/3` and `--derive`, via `E/regenerate.mjs`. T1/T3 captures derive the same coordinates. The generated file was not edited by hand. The live capture distinguishes the unique r=0.4 pole from tree colliders and captures 193 actual wall/bed solids, excluding walkable terrace footprints from wall collision. D1 and the main wing derive from the west clock envelope; the retained north street bar is independent.

The pole is at world x/z `(-262.821, 285.114)`, h=11 m, r=0.4. It stands in front of the clock, slightly left when viewed from the yard. The clock centre is `(-268.956726, 12.6, 283.212437)` in world XYZ. The generated reserved yard centre is `(-257.264, 293.326)`; its narrow shape accounts for the six legacy colliders that remain in the live world. The painted physical yard and the reserved event rectangle have separate purposes.

Gate walkways, D1, stage, photo point, board, stalls, plant/tasks and wing faces all derive from live geometry. The generator reserves the gate/pole corridors and five stage-front sightlines; stalls stay at least 8.01 m apart so a player cannot receive duplicate four-metre prompts. The old ad hoc first-stall shift in `yardLayout` is removed. The existing flag, props, entrances, role tasks, visit tracker, ceremony and decorations already consume SITE; no unrelated consumer changes were needed.

No NQ mirror generator exists under `tools/schoolpack` (only scaffold and validator). `E/regenerate.mjs` copies the live SITE polygon, gate, pole and yard centre into the NQ pack and map centre. Historical `legacy.flag.default` and `syncDefault` remain false. The validator now validates those frozen historical values independently of release defaults, as task 6 explicitly requires.

## Clock regression and the live blocker

`tests/nqcampus_clock_opposite.test.mjs` self-registers as its first statement and loads repository modules dynamically. Both tiers check the emitted round dial, its normal and gate axis, actual campus/tree triangle intersections from the 1.65 m eye point, one clock, one pole/collider, pole front/left offset, paired planters, west D1 orientation and absence of coplanar self-overlaps in the two inward elevations.

The measured clock normal misses the gate by 3.675359° (limit 15°); its centre is 0.664182 m from the gate axis (limit 6 m). The actual emitted campus buffers and eight genuinely installed authored trees produce zero ray hits. `clock-final-plain.log` and `clock-final-preload.log` pass. On the unmodified pinned BASE, both modes and both tiers fail the new owner-fact test: the dial normal misses the gate by 37.530°. See `clock-base-plain.log` and `clock-base-preload.log`; this is the required negative control, not a historical substitute.

The full native world ray separately fails on both tiers: `trees_bang2` and `trees_phuong4` from the six legacy plantings in `js/world.js:21301` intersect the view. The builder-only regression is therefore not used to claim a clear live view. `E/proposed-legacy-tree-guard.patch` adds `lmActiveList` to the existing registry import and skips only that old six-tree loop while procedural NQ is active. An isolated local preview served this proposal without editing the checkout: `capture-proposal.json` and `frames/proposal/`. Both native tiers then have zero full-world ray hits while retaining the eight authored trees. These are proposal evidence, not acceptance evidence for the committed tree.

## A1 — required tests

The runner `E/run-a1.mjs` executes all `tests/nqcampus_*.test.mjs`, `tests/nq/*.test.mjs`, `tests/schoolpack/*.test.mjs`, `tests/nx142_lm_budget.test.mjs`, `tests/lm/nhaken2g_caps.test.mjs`, and `tests/pages/build_pages.test.mjs`, in plain Node and with `--import ./tests/net/register.mjs`. Candidate has 61 files; BASE has 60, with the new regression separately tested against BASE. No full suite was run.

| Tree / mode | Tests | Pass | Fail | Skip | Evidence |
| --- | ---: | ---: | ---: | ---: | --- |
| Candidate normal / plain | 790 | 779 | 1 BASE/env | 10 | `a1-final-clean-plain.log` |
| Candidate normal / preload | 790 | 779 | 1 BASE/env | 10 | `a1-final-clean-preload.log` |
| Candidate release / plain | 790 | 779 | 1 BASE/env | 10 | `a1-release-clean-plain.log` |
| Candidate release / preload | 790 | 779 | 1 BASE/env | 10 | `a1-release-clean-preload.log` |
| BASE normal / plain | 788 | 777 | 1 | 10 | `a1-base-git-plain.log` |
| BASE normal / preload | 788 | 777 | 1 | 10 | `a1-base-git-preload.log` |
| BASE release / plain | 788 | 773 | 5 | 10 | `a1-base-release-plain.log` |
| BASE release / preload | 788 | 773 | 5 | 10 | `a1-base-release-preload.log` |

All runs have zero cancelled tests. Candidate release uses only `NQ_DEFAULT=true`, `SCHOOLS_DEFAULT=true`, `NQ_SYNC_DEFAULT=false`, `V2_DEFAULT=false` in the detached evidence tree at the exact code HEAD. The final standalone clock regression also passes plain/preload after the coplanar assertion was added.

Every NQ, campus, schoolpack, nx142 and cap gate passes in the candidate. The unchanged pages test at `tests/pages/build_pages.test.mjs:175` passes its `p.errors == []` assertion, then rejects the size of `assets/art/cde/D_portrait_man_ga.webp`: actual 10,650 versus expected 42,648 bytes, identically on pinned BASE in both modes and flag trees. This asset is outside this task; its oracle is unchanged. Ten existing skips remain; none were added by this job.

The BASE release flag tree additionally has four schoolpack test failures because its validator incorrectly compares historical frozen flags to the enabled live defaults. Candidate resolves those through the task-6 validator correction without changing the frozen pack fields. BASE release evidence: `a1-base-release-{plain,preload}.log` (773 pass / 5 fail / 10 skip).

## A2–A4 — plans, native boot and text checks

`planBuild({repo, commit:'HEAD', targetProject:'phocang'})` and the default target return `errors: []`. `E/plan_phocang.json` and `plan_default.json` record the actual resolved HEAD, file metadata and content hashes; no build output is deployed.

`E/capture-final.json` records BASE/final T1/T3, and final source hashes are unchanged throughout the run. All four boots report the requested tier and `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`, with zero JavaScript page exceptions. The final run samples real player positions along gate→inner walkway→pole; visit progress marks gate and flag complete (2/7). The separate fresh-route `runtime.json` records the actual `gate_enter` followed by `flag_visit` events at both tiers. The 20/11 flag phase and all eight expected yard decoration kinds are active. Browser execution is headless under `tools/qa/gpulock.mjs`, using ephemeral loopback ports and no outbound fetches.

The asset-less local boot logs 7 console 404 messages / 12 HTTP misses on BASE. The longer final walkthrough logs 9 / 14, adding the missing pre-existing tile-footstep sound; these are asset 404s, not JavaScript exceptions. Missing files include the optional horizon, character/landmark GLBs and audio. No claim of a zero-console-error boot is made. A4 screenshots are the frozen rows listed above, including the obstructed actual walk-in view.

`node tools/ci_brand_grep.mjs`, `node tools/check_i18n_js.mjs --ci`, and `node tools/check_i18n_content.mjs --ci` all exit 0. Their output is byte-identical to BASE (`brand*.log`, `i18n-js*.log`, `i18n-content*.log`): content brand grep 0 hits / 48 files; JS ledger 9,039 findings / 1,044 owner files; content CI 167 findings / 405 files, OK. No new content/player UI text is introduced.

## Selected regression

Required invocation:

```text
timeout 6600 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 8870591ecdaf0713b3014f2e1ea01595e4980a78 --run --test-timeout 180000
TEST_SELECT pass=8506 fail=34 files=761 ms=4873446 skip=27
```

The initial selection is 762/1,894, `full=no`. The final selection including this report is 765/1,894, also `full=no` (`selector-with-report-plan.json`); adding the report selects no further tests. The three extra KNOWLEDGE readers are covered by the supplement below. Existing selected browser tests ran headless as selected. Software-renderer profiles in existing regression tests are not used for this job's native GPU claims. Mac-wide slot waits were allowed to complete.

```text
timeout 6600 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --files KNOWLEDGE.md --run --test-timeout 180000
TEST_SELECT pass=857 fail=2 files=63 ms=542263 skip=8
```

The supplement's failures are the same pages asset-size assertion and I1e Linux `/proc` cleanup failure already reproduced on BASE. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is base/env; laptop CI reruns it on Linux. No FULL selection occurred and no full suite was run.

All 34 selected failing subtests in 16 files have matching failures on pinned BASE. `E/failure-match.json` and `failure-match-summary.json` normalize the selector's server working-directory prefix, match location/title, and retain the error evidence. Errors were also compared directly, including the same NX140 assertion lines and `child-rss-ceiling` category. The selector includes existing headless browser tests as required.

| Existing failure file(s) | Candidate failures | Identical BASE cause / evidence |
| --- | ---: | --- |
| `tests/a10_lm_night.test.mjs` | 1 | Same helper float/hash pins on arm64; `selector-base-root-failures.log`. |
| `tests/centralstrip_integration.test.mjs` | 2 | Same outside-parcel tree hash, count 7,346; same BASE log. |
| `tests/gfx_xb2c_health_world_t1.test.mjs`, `..._t3.test.mjs` | 2 | Same missing horizon PNGs and unexpected 404 paths, with no page exceptions; same BASE log. |
| `tests/gfx_xb5bsl_slices.test.mjs` | 1 | Same unchanged source hash pin; same BASE log. |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | Linux `prctl` unavailable on Darwin; same BASE log. |
| `tests/world1_ridge_dragons.test.mjs` | 1 | Same Du Hang hash; same BASE log. |
| `tests/v2/i1e_activation.test.mjs` | 1 | Missing Linux `/proc`; `selector-base-i1e.log`. |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | Linux supervisor unsupported on Darwin; `selector-base-v2-failures.log`. |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | Same Linux migration/supervisor fixture failures; same BASE log. |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 8 | Missing Linux `/opt/box/game-shot.mjs`; same BASE log. |
| `tests/pages/build_pages.test.mjs` | 1 | Same WebP size 10,650 vs 42,648; `a1-base-git-plain.log`. |
| `tests/lm/cifix93_profile_budget.test.mjs` | 2 | Same unrelated Nhà hát public metadata fields (frontage 29, columnHeight 8.7, columns 4); `selector-base-cifix93.log`. Candidate ledger caps pass. |
| `server/test/i1a_economy.test.js` | 1 | Missing Linux `/work/i1a-restart-*`; `selector-base-server-failures.log`. |
| `server/test/i1e_internal.test.js` | 1 | Missing Linux `/proc/self/task/*/children`; same BASE log. |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 | Same replay-verification assertions (lines 18/33) and `child-rss-ceiling` (line 44), across `selector-base-nx140.log`, `selector-base-nx140-repeat.log` and `selector-base-nx140-server-cwd.log`. Results vary: the first BASE run fails 1/3, later runs fail 2/3 with different cases. The final BASE replay uses the selector's server cwd and reproduces the synchronous failure and RSS failure. `selector-candidate-nx140-replay.log` records the same variability; server code is unchanged. |

These are BASE/env findings and are not the reason for this deliverable's NO-GO. No unrelated assertion was changed. An initial server BASE replay lacked the existing server dependency symlink; `base-server-deps-missing.log` records that setup error. The corrected replay uses the worktree's preinstalled server dependencies without any install or network fetch.

I1e's already-failed Linux cleanup left its own interval fixtures alive. Only descendants of this job's known selector/runner, with cwd verified inside this worktree or E/base-git, were signalled by numeric PID. `owned-cleanup.json`, `owned-cleanup-knowledge.json` and `selector-base-i1e-cleanup.json` retain ancestry/cwd verification. No process belonging to another job was signalled. Failure results remain recorded.

## Test oracles updated

Authority for every row: the owner's 15/11 correction quoted above, NQCLOCK tasks 2–4 and task 7 (“Tests that pinned the old (wrong) north placement are CONVERTED … re-measure exact totals only for this geometry”), together with the host's 14/11 test-oracle exception. No test is deleted or skipped, no budget is raised and no unrelated feature assertion is weakened. `E/test-oracles.diff` contains the exact BASE→final hunks.

| File:final line | Before → after; retained intent |
| --- | --- |
| `tests/nqcampus_geometry.test.mjs:24`, `:28` | Clock elevation `north`, eave 7.7 → `west`, existing west eave 9.4; still exactly two floors with raised gable and pitched red hip roof. |
| `tests/nqcampus_geometry.test.mjs:72`, `:90`, `:94`, `:95`, `:97`, `:98` | Bed length on v and 15×28 court → bed length on u and 28×15 court; 1.2 m bed clearance, pole exclusion, yard containment and .05 m lines remain asserted on the rotated footprint. Line 84 only corrects its explanatory label; the height bound is unchanged. |
| `tests/nqcampus_access.test.mjs:26` | Block the former north central door → block the west central door in W coordinates; the mutation must still be rejected for clearance, then the unmutated routes must pass. |
| `tests/nqcampus_followup.test.mjs:44`, `tests/nqcampus_fufu.test.mjs:35` | Generic arcade set excludes `north` → excludes `west`; the restored north arcade now receives the existing soffit, ochre wall, cream return and opening assertions. |
| `tests/nq/nq00_contract.test.mjs:1`, `:21` | Register moved to first statement; obsolete north campus fixture → production campus plan, retaining all immutable nonprocedural world colliders. |
| `tests/nq/nq00_contract.test.mjs:98`, `:104`, `:105`, `:108` | One arbitrary procedural collider / north main h15 / north D1 → one r=.4 procedural pole / west main h9.4 / W D1 0.8 m beyond its envelope. Tree colliders no longer count as poles. |
| `tests/nq/nq00_contract.test.mjs:110`, `:111` | Actual wall distance bounded .79–.81 → minimum .79 for the newly open door; the independent main envelope still has the unchanged exact .79–.81 bound on line 112. The doorway does not need an opaque wall at its centre. |
| `tests/nq/nq11_yard.test.mjs:187` | Old north absolute cloth coordinates → same independently pinned direction, dimensions and heights relative to the actual unique pole collider. Rectangle enclosure, two sheets and shader ripple checks remain. |
| `tests/nq/nqflagfix.test.mjs:56` | T1/T3 exact triangles 7,848/14,766 → 7,788/14,966; six calls and trailing cloth ownership assertions remain. |
| `tests/nx142_lm_budget.test.mjs:108`, `:110`, `:111` | Prior total pins → measured NQ delta T1 −60, T3 +200. All other landmark rows, allocations, visibility matrix and global caps remain. |
| `tests/lm/nhaken2g_caps.test.mjs:25` | T3/T1 totals including queued flames 304,903/133,113 → 305,103/133,053. Pavilion inclusion, real inventory sum and 340,000/142,000 limits remain. |
| `tools/qa/nqcampus/probe.mjs:70`, `:71` | N-only bounds → optional frame with N default, permitting actual W geometry measurement. |
| `tools/qa/nqcampus/probe.mjs:93`, `:95` | Old reserved SITE rectangle / fixed 32.5×38.5 area → actual physical campus-plan rectangle / measured area; still one emitted surface, no tile meshes. |
| `tools/qa/nqcampus/probe.mjs:113`, `:114` | v-oriented beds/gap → u-oriented south beds/gap, keeping ≥4 m bed length and ≥1.2 m gap. |
| `tools/qa/nqcampus/probe.mjs:121`, `:126`, `:127` | North two-floor centred clock/steps → west two-floor centred clock/steps in W coordinates; width, centring tolerance and two-storey intent remain. |

The new clock-opposite regression adds owner-fact, actual-ray and coplanar-overlap gates; it replaces no existing test.

## Scope and incidental changes

Production changes are courtyard/campus code, generated SITE, positional yard decoration placement and the tool-derived NQ mirror. `tools/nq/dump_site.mjs` and `tools/schoolpack/validate.mjs` are explicitly named by task 6 and were corrected as required for live capture/derive and frozen history. The shared campus probe contains the minimally converted test assertions listed above under the host oracle exception. `KNOWLEDGE.md` gains one short paragraph in the NQ section.

Incidental: none. No census fixture outside the authorized changes was altered. The historical mirror flags remain unchanged. No credential/auth-home reads, installs, child agents, pushes, deployment, server restart or release action were performed. No dependency or asset was fetched; native capture blocks outbound requests. Source and deliverable edits are confined to this worktree and E; selected tools manage their own transient fixtures and host leases.

The remaining required action is the narrow legacy-tree guard in `js/world.js`, followed by a fresh live capture/derive, route validation and native ray/screenshots. It remains outside A5's authorized WRITE_SET, so the committed tree cannot be accepted as a clear walk-in sightline.

STATUS: NO-GO: legacy trees in js/world.js still block the required gate-to-clock sightline (outside WRITE_SET).
