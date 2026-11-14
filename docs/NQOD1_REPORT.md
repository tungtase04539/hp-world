## NQOD1

N1 now supports an NQ whole-body costume override independent of the ordinary wardrobe. Overrides bypass the split-clothing probe; repeated wardrobe/override calls retain the same root and request. Missing NQ assets return once to the current wardrobe without setting the session fallback. Shared look tokens, normalized storage and the D5 extras registry are available to D2–D5 and the server.

### Provenance and scope

- Base: `fb9d6384e1df197d7d25c4a4a08d702c31a2bd65`; branch: `mac/NQOD1`.
- Asset pin: `0120be106238e95d8db230ce960061a1defa15ec`; all 12 required source blobs were available locally; no fetch, download or install was needed.
- Stand-in manifest SHA-256: `4ec70e9ae2ff19ef0b6d93b2cb35b8e63c20a8ec7df5bd687579db00f4614b45`. File hashes/bytes: `/Users/macstudio/hp-world-work/jobs-out/NQOD1/standin.json`.
- Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NQOD1`. The eventual commit is recorded in `commit.json` there.
- Exactly the six WRITE_SET files changed; no incidental edits. main.js changes three lines (3 additions + 3 deletions), confined to imports and boot preloading. Its original line layout is retained for existing shader provenance assertions.
- js/assets.js, js/n1_assets.js, js/net, js/nq and server remain identical to the pinned base. N2_FILES and OVERSIZE remain 16; NQ URLs remain template-built.
- Read CLAUDE.md, KNOWLEDGE.md (N1/N2, A12, BẪY A/B), Route M §D and the research attachment. All 17 base contracts passed. All 109 census hits have decisions in census_decisions.json.

| Runtime file | Git blob SHA |
|---|---|
| js/n1_character.js | 69d6543c45791ea7e502c1b9a50739b3631ba161 |
| js/shared/nq_looks.js | 0e1ecd9cf3cc3a8196893cdafcea825ec0196791 |
| js/main.js | fcf82b458befec4a6bc5ca36142151319b0e00ed |

### Public API and state

| API | Behavior |
|---|---|
| makeN1Player({ costumeOverride, ...scheme }) | Valid override selects the whole actor before the first request; no base fetch. |
| rig.setCostumeOverride(key \| null) → boolean | Only NQ_COSTUME_KEYS or null; invalid values leave state unchanged. Same key returns immediately. Changed key clears the rig’s override error and replaces ready. |
| rig.costumeOverride() → key \| null | Requested key remains visible to callers after failure. |
| preloadN1({ gender, lite, costume, override }) | Valid override uses only the whole-body path; the parsed template is shared with rigs at the same gender/LOD. |
| rig.n1Status().override | { key, active, error }; active means the selected override has not failed, including a pending request. error is null or a message until the key changes. |
| rig.setNqExtras(list) → boolean | No factory: false, no change. With factory: dispose prior controller, call factory(rig, list), catch failure and return false. |
| setNqExtrasFactory(fn \| null), getNqExtrasFactory() | D5 registers (rig, list) → { update(dt), dispose() }. The same saved list is reapplied after LOD/gender/override root swaps; updates run each valid tickN1, including between mixer intervals. Disposal is idempotent. |

NQ_LOOKS is frozen in the fixed order none, hs, hs_bow, hsw, cn, le. NQ_COSTUME_KEYS is frozen as nq_hs, nq_hsw, nq_cn, nq_le. nqCostumeKey maps hs/hs_bow → nq_hs, hsw → nq_hsw, cn → nq_cn, le → nq_le, otherwise null; male hs_bow equals hs. readSavedNqLook(storage = localStorage) returns exactly { on, look }, defaults to { on: true, look: none }, ignores extra keys and catches bad JSON/storage access, including a throwing localStorage getter. The storage key is hp3d.nq.uniform.v1; there is no bow field. nqLookExtras returns shared frozen arrays: cn → [cap], female hs_bow → [bow], otherwise [], including hsw.

A live override suppresses procedural-outfit compatibility and club materials. Props and non-Wave emotes still use the procedural rig. Clearing restores the current ordinary outfit and its existing n2s probe, and reapplies the club badge. Bone names drive the existing eight clips, rider IK, grip morph, hold controller, palms, helmet, soles, LOD and shadows. The legacy rig.sit(on) API remains. No js/nq import was added to the character adapter.

404/ENOENT NQ URLs enter a module-level missing set shared by preloads and rigs. Other load errors disable the override only for that rig, and another rig can retry transient errors. Per-frame setOutfit cannot overwrite a live override or retry a failed one. The setOutfit(same), setCostumeOverride(same), animate and added tickN1 hooks introduce no hot-loop allocations; controller/list creation occurs on explicit changes or root swaps.

Boot preload reads saved on/look inside a guard and requires nqEnabled(location.search) plus on. Flag off yields a null override and no NQ fetch. NQ storage is independent of corrupt hp3d.rp wardrobe JSON.

### CPU stand-in measurements

assets{,_lite}/n2/nq_<key>_<gender>.glb resolves to the same-LOD cong_so_<gender>.glb in the test fixture only. Original binaries are copied from the pinned Git objects into the evidence directory; geometry/joints/clips are preserved, while embedded image references are removed only in memory for CPU parsing. Each source has 24 N1-named joints and the eight required clips (plus legacy clips). Every required clip is sampled for 1.2 s at dt=1/30 with cloneN1/AnimationMixer. Runtime input transitions and swaps are also checked with a 24-joint/eight-clip loader fixture.

The table gives authored Hips Y and maximum X/Z displacement from the first sample. Soles are runtime Idle measurements; palms are the maximum runtime scooter/bike error against the same-gender/LOD N1, using identical contacts. These apply to the Idle rider pose, not the other authored clips. Triangle counts cover the actor asset; attached helmets/extras are separate. TIER=3 uses distance to select both LODs. These are CPU correctness checks, with no GPU performance or final outfit appearance claim.

| Gender | LOD | Clip | Hips Y (m) | Max X/Z (cm) | Thigh Δ (°) | Idle sole Y (cm) | Rider palm Δ (cm) | Tris |
|---|---|---|---:|---:|---:|---:|---:|---:|
| male | full | Idle | 0.940905 | 1.780768 | 0.530 | 0.000000 | 0.000008 | 29900 |
| male | full | Walk | 0.946688 | 0.000001 | 38.202 | — | — | 29900 |
| male | full | Run | 0.877296 | 0.000001 | 61.132 | — | — | 29900 |
| male | full | Wave | 0.953957 | 9.993101 | 40.714 | — | — | 29900 |
| male | full | Phone | 0.940109 | 5.936069 | 3.637 | — | — | 29900 |
| male | full | SitDown | 0.941486 | 6.879173 | 12.998 | — | — | 29900 |
| male | full | Sit | 0.606636 | 0.203326 | 3.664 | — | — | 29900 |
| male | full | Stand | 0.628413 | 0.505735 | 6.244 | — | — | 29900 |
| male | lite | Idle | 0.940905 | 1.780768 | 0.530 | 0.000000 | 0.000000 | 29900 |
| male | lite | Walk | 0.946688 | 0.000001 | 38.202 | — | — | 29900 |
| male | lite | Run | 0.877296 | 0.000001 | 61.132 | — | — | 29900 |
| male | lite | Wave | 0.953957 | 9.993101 | 40.714 | — | — | 29900 |
| male | lite | Phone | 0.940109 | 5.936069 | 3.637 | — | — | 29900 |
| male | lite | SitDown | 0.941486 | 6.879173 | 12.998 | — | — | 29900 |
| male | lite | Sit | 0.606636 | 0.203326 | 3.664 | — | — | 29900 |
| male | lite | Stand | 0.628413 | 0.505735 | 6.244 | — | — | 29900 |
| female | full | Idle | 0.921338 | 1.057611 | 2.924 | -0.041914 | 0.000010 | 29900 |
| female | full | Walk | 0.941650 | 0.000000 | 33.411 | — | — | 29900 |
| female | full | Run | 0.867881 | 0.000000 | 27.094 | — | — | 29900 |
| female | full | Wave | 0.909983 | 1.075563 | 3.221 | — | — | 29900 |
| female | full | Phone | 0.913183 | 0.924923 | 2.742 | — | — | 29900 |
| female | full | SitDown | 0.653651 | 17.553422 | 76.781 | — | — | 29900 |
| female | full | Sit | 0.687439 | 0.083540 | 0.915 | — | — | 29900 |
| female | full | Stand | 0.680885 | 0.139374 | 0.941 | — | — | 29900 |
| female | lite | Idle | 0.921338 | 1.057611 | 2.924 | -0.041855 | 0.000000 | 29900 |
| female | lite | Walk | 0.941650 | 0.000000 | 33.411 | — | — | 29900 |
| female | lite | Run | 0.867881 | 0.000000 | 27.094 | — | — | 29900 |
| female | lite | Wave | 0.909983 | 1.075563 | 3.221 | — | — | 29900 |
| female | lite | Phone | 0.913183 | 0.924923 | 2.742 | — | — | 29900 |
| female | lite | SitDown | 0.653651 | 17.553422 | 76.781 | — | — | 29900 |
| female | lite | Sit | 0.687439 | 0.083540 | 0.915 | — | — | 29900 |
| female | lite | Stand | 0.680885 | 0.139374 | 0.941 | — | — | 29900 |

Walk/Run X/Z displacement is below 0.000002 cm and thigh motion is 27.09–61.13°, passing the 2 cm / 10° gates. Idle soles are within 0.042 cm of ground. Sit drops 0.334269 m for male and 0.233899 m for female, equal to the pinned N1 drop at both LODs (difference 0). Source actors are 29,900 triangles at full and lite. Rider palm differences are at most 0.000010 cm. All four override keys also retain the mounted pose and helmet in the real-asset checks.

A separate replay loads the actual N1 runtime from the detached pinned BASE and compares it with the final override runtime (pose_base.json, pose_final.json, pose_comparison.json). This includes the runtime Idle sole lift and settled Sit phase: the largest seated-drop difference is 0.000836 m, below 3 cm, and all scooter/bike palm errors remain below 0.0000001 m. The authored-clip drops in the table exclude that runtime sole lift.

Request evidence: request_log.json records all 16 key × gender × LOD NQ URLs and zero n2s/NQ probes. Ordinary N1 shared-body probes appear only for the comparison rig. The stubbed test additionally proves one fetch for preload plus first same-LOD rig, one request across 120 alternating wardrobe calls, no first base fetch, no refetch after 404/ENOENT from another rig, and no retry during 300 repeated frame calls.

### Validation and limits

- Failing-first: base_red_first.tap captured the initial 10 TypeErrors before runtime edits. base_red.tap reruns the final regression file on the detached pinned base: 12 failures, zero skips/todos, all caused by missing setCostumeOverride. No SyntaxError or timeout is counted as red.
- A2 final: a2_final_layout.tap — 16 pass, 0 fail, 0 skip, 0 todo. Timeout 600 s; NQOD1_STANDIN enabled.
- A3 required regression list: regression_final.tap and regression_final.exit.json. The existing Pages plan assertion at tests/pages/glb_parts.test.mjs:156 has 81 source-context findings identical to the detached base; inherited_pages.json records every diagnostic. Existing asset-fixture skips are recorded; no new test is skipped.
- Detached base initially lacked the ignored server/QA dependency links. Linking those paths to this worktree’s existing dependencies required no installation; a12_base.tap then matches the final A12 result (1 pass, 15 existing fixture skips).
- i18n_final.tap and brand_final.tap pass. check_assets passes on final and detached base with byte-identical output (assets_comparison.json). The selector’s canonical and uploaded scripts have identical SHA-256 b787c706c256b349470c836de819baa09b98d29c7464513dee1170555298c01a.
- Shader provenance: the first selector pass exposed fixed main.js line assertions. Retaining its original line layout resolves this; shader_final.tap is 27/27, matching shader_base.tap. No test/fixture pin was edited.
- Club restoration: club_red.tap proves that clearing an already failed override used to remove the restored badge. The final setter only removes club materials for a live override; the final A2 run includes the added regression and passes.
- Selector: 682/1759 selected, full=false; only selected tests ran. A 5,400 s timeout applies to both JSON selection and --run; a test-slot wait is recorded rather than treated as a failure. Existing selected browser tests run headlessly as selected. The Darwin watchdog quarantine is base/env and is recorded verbatim in selector.tap.
- TEST_SELECT pass=7921 fail=40 files=681 ms=4878881 skip=43
- Selector failures and focused base/final follow-ups are recorded in selector_analysis.json. A stale main.js byte pin already fails on the base; its expected hash is unchanged and actual hashes necessarily differ after the authorized preload edit.
- Committed-source checks: the initial selector could not hash the new indexed js/shared/nq_looks.js from HEAD, and NX112 explicitly rejects any shared-source difference from HEAD. After committing all completed code as f770ddb1d379f5caa1877c7a23326aec90e6c86e, NX111 ride/social pass 4/4, NX112 passes 6/6 and the focused NX140 check passes 1/1. NQ acceptance passes 16/16 again; post-commit check_assets also passes with the same output. Only this report is amended afterward; runtime/test source blobs stay identical to that tested commit.
- The existing I1e cleanup test throws on Linux /proc access and hangs on this Mac in both trees. Its detached-base replay reaches the same assertion and exits 124 at the 300 s outer deadline. For the selector run, only its two detached interval fixtures were terminated after verifying their complete ancestry to this session’s selector writer and their worktree cwd. owned_selector.json and process_cleanup.json record the exact PID chains and signals; no other job was signaled.

| Selected file | Disposition and evidence |
|---|---|
| server/test/i1a_economy.test.js | base/env: Same immediate failure creating /work/i1a-restart- on macOS; no client/NQ code is involved. Evidence: i1_server_base.tap. |
| server/test/i1e_internal.test.js | base/env: Same missing /proc/self/task/<pid>/children path on macOS, before the controlled startup timeout. Evidence: i1_server_base.tap. |
| server/test/nx111_ride_cadence.test.js | resolved: HEAD-only source hashing cannot read the indexed new nq_looks.js before it is committed. The direct committed-tree replay covers ride cadence and social together: 4/4 pass. Evidence: nx111_postcommit.tap. |
| server/test/nx111_social.test.js | resolved: HEAD-only source hashing cannot read the indexed new nq_looks.js before it is committed. Replayed on the complete committed source tree. Evidence: nx111_base.tap, nx111_postcommit.tap. |
| server/test/nx112_u18_cohort.test.js | resolved: This guard explicitly requires git diff HEAD -- server/src js/shared content to be empty. The staged new module makes its output 22 bytes; post-commit replay checks the actual new source blob. Evidence: nx112_base.tap, nx112_postcommit.tap. |
| server/test/nx140_gateway_seq_fuzz.test.js | resolved: The tracked-source hash path also sees the staged file absent from HEAD. Focused replay runs against committed sources without altering the test. Evidence: nx140_base.tap, nx140_postcommit.tap. |
| tests/doson_rg2ffufu_boot.test.mjs | base/env: Stale main.js byte pin already fails on the pinned base. Expected hash is unchanged; actual final hash reflects the authorized edit. Evidence: pin_base.tap, pin_final.tap. |
| tests/gfx_patch_audit.test.mjs | resolved: Exact main.js line assertions passed on base; preserving the original line layout fixes final. Both focused replays are 27/27. Evidence: shader_base.tap, shader_final.tap. |
| tests/gfx_xb2c_health_world_t1.test.mjs | base/env: Identical missing assets_lite/horizon/land.png; zero page errors, cache errors and worker timeouts in both trees. Evidence: health_base.tap. |
| tests/gfx_xb2c_health_world_t3.test.mjs | base/env: Identical missing assets/horizon/land.png; zero page errors, cache errors and worker timeouts in both trees. Evidence: health_base.tap. |
| tests/gfx_xb5bsl_slices.test.mjs | base/env: Same 206449-byte snapshot, actual c665cb47... versus pinned 8344fb6b... on base and final. Evidence: slices_base.tap. |
| tests/nx86_mackit_negative_fixture.test.mjs | base/env: Same four failures: Python ctypes cannot resolve Linux prctl on Darwin. Evidence: nx86_base.tap. |
| tests/pages/build_pages.test.mjs | base/env: Same inherited source-context findings and resulting refused dry-run build. The unit test uses a stub Wrangler; no deployment/account access occurred. Evidence: pages_base.tap. |
| tests/pages/glb_parts.test.mjs | base/env: Same 81 source-context diagnostics at the existing plan assertion; exact diagnostic lists match. Evidence: regression_base.tap. |
| tests/qa/nx265_d13_evidence.test.mjs | resolved: One 20 s child timeout during concurrent selector execution. No code change: isolated base and final replays both pass all 64 cases. Evidence: nx265_base.tap, nx265_final.tap. |
| tests/v2/fixtures/nxjc/rendered.test.mjs | base/env: Same two native-headless failures: shared Apple GPU lease timeout at 180 s. No manual lease recovery or real-GPU claim. Evidence: nxjc_base.tap. |
| tests/v2/g5b_integration.test.mjs | base/env: Same strict snapshot difference at floating-point precision (~2e-16) on native arm64; vehicle inputs are unchanged. Evidence: g5b_base.tap. |
| tests/v2/i1e_activation.test.mjs | base/env: Same uncaught ENOENT scandir /proc; detached base hangs and reaches its 300 s outer timeout. Only selector-owned fixtures were stopped after PID ancestry and cwd verification so remaining selected tests could finish. Evidence: i1e_base.tap. |
| tests/v2/nx07_migration_scope.test.mjs | base/env: Same NX75 supervisor host rejection: requires Linux /proc and prctl; unsupported platform darwin. Evidence: migration_phone_base.tap. |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | base/env: Same missing real-start boundary after Linux-only supervisor rejection, plus unsupported-platform error. Evidence: migration_phone_base.tap. |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | base/env: Same hook failure: /opt/box/game-shot.mjs does not exist on this Mac. Evidence: migration_phone_base.tap. |

The exact acceptance command is:

```sh
NQOD1_STANDIN=/Users/macstudio/hp-world-work/jobs-out/NQOD1/standin node /Users/macstudio/hp-world-work/jobs-out/NQOD1/deadline.mjs 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/nqod1_costume.test.mjs tests/net/nqod1_standin.test.mjs
```

Allocation: five paired 10,000-frame loops after a 10,000-frame warmup, each containing setOutfit(same), setCostumeOverride(same) in final and tickN1 on a female full stand-in. Final uses a no-allocation extras controller with the saved [cap] list; base uses the same actor without an override. Explicit GC brackets each sample. No request/root/ready changed. alloc.json records both raw heap deltas and their paired difference:

| Trial | Base retained bytes | Final retained bytes | Final − base |
|---|---:|---:|---:|
| 1 | 88944 | 88720 | -224 |
| 2 | 1472 | 3896 | 2424 |
| 3 | 440 | 1016 | 576 |
| 4 | 3064 | 2488 | -576 |
| 5 | 632 | 632 | 0 |

Maximum additional retained heap: 2424 B ≤ 65536 B. One asset fetch in each process; 60000 extras updates cover warmup plus all five loops. This measures retained heap, not transient allocation already present in the base animation/sole code.

### HAND-OFF NQOE

Register these eight full NQ paths and their assets_lite twins when NQOC/NQOCW provide the real GLBs; do not add literals or change the 16-file N2 oversize set in D1:

| Key | Male | Female |
|---|---|---|
| nq_hs | assets/n2/nq_hs_male.glb | assets/n2/nq_hs_female.glb |
| nq_hsw | assets/n2/nq_hsw_male.glb | assets/n2/nq_hsw_female.glb |
| nq_cn | assets/n2/nq_cn_male.glb | assets/n2/nq_cn_female.glb |
| nq_le | assets/n2/nq_le_male.glb | assets/n2/nq_le_female.glb |

D2 uses nq_looks.js for look/storage/extras selection and the override APIs on the local rig. D3 uses the same APIs for indoor N1 actors and keeps legacy sit(on). D4 imports this vocabulary on both client and server, setting remote overrides independently of repeated setOutfit calls. D5 registers the extras factory and clears it on teardown. NQOE/NQOC own the real outfit geometry, final lite triangle caps, GPU/phone measurements and visual acceptance; stand-ins validate the integration path only. No push, deployment, release or owner-approval claim is part of this job.

### Incidental

None. No changes outside WRITE_SET and no assertion logic or source-pin fixtures were changed.

Final TASK 1–4 / A0–A5 review: self_review.md and self_review.json record PASS/FAIL, commands and evidence for every required gate. The final report and its output copy are identical; no unresolved deliverable failure remains when STATUS is GO.

## NQOD1 (2026-11-14)

Keep the override’s request key and failure state separate from the wardrobe. Whole-body NQ assets must bypass optional split probes. Cache missing URLs globally but keep transient failures local to a rig. Refresh root-bound extras after root replacement and dispose the previous controller first. Retain existing main.js line positions where committed shader provenance checks use line numbers. Copy both pinned LODs before comparing CPU poses; an absent lite fixture is not a valid baseline.

STATUS: GO
