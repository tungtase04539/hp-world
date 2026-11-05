# G0a2 — shared gameplay v2 contracts, host run 2026-11-05

Session 2 implementation is present and all 76 v2 tests pass. **The package remains PARTIAL:** the inherited service-payment composition conflict requires changing an existing S1 export, which this task explicitly forbids; the full server run has one V8 process failure not reproduced on base; and noibo advanced during the run, so the literal moving-ref diff gate is unmet. All owner numbers and existing S1 behavior are preserved. The legacy Sổ completion policy and the narrow server sibling-import interpretation are also disclosed below for review. Nothing is wired into the live client/server feature paths.

Base: `noibo` / `4799cf586be7c7782ae3fa7d2f0424d43607a29a`; branch `fix/G0a2`; worktree `C:/Users/Admin/hp-world-work/phaseD/jobs/wt/G0a2`. The required S1 report, contracts, barrel and harness exist. S1 report ends PARTIAL, not GO; its simulator exits 0, with all a/a2/b/c/d/e/f/g/h model gates passing. No honest S1 sim FAIL was hidden or retuned.

During this run, other lanes advanced `noibo` through E2bF, XB1 and E3 to `2d566f624b249120221f32f2a4d386676c917f84`. The pinned launch base remains the merge base and the untouched regression baseline. The final audit records both comparisons: G0a2 has 41 allowlisted paths against the launch base; the literal noibo comparison at audit also contains upstream-only files and changes absent from this branch. This moving-ref acceptance condition is not claimed as passed. No unrelated merge or history rewrite was performed.

Read-only inputs: `C:/Users/Admin/hp-world-work/box-attach/gameplay-v2/{GDD,BUILD_PLAN,OWNER_DECISIONS_GAMEPLAY}.md`. Evidence: `C:/Users/Admin/hp-world-work/jobs-out/G0a2/evidence/g0a2/`. Root has no package manifest; `npm ci --no-audit --no-fund` installed the existing server and tools/qa lockfiles without changing either. No dependency was added.

## Item 0 — session 1 follow-up

| S1 finding | Result and evidence |
|---|---|
| Service premium vs same-quality NPC bound | **Unresolved contract conflict.** Existing servicePay multiplies quality by the real-customer bonus before clamping; preserved exactly. See below. |
| Concurrent rental across sellers/VN midnight | Added rentalAvailable and atomic settleService transition; a buyer has one active 24-hour lease across sellers. Replay at a later time returns the original receipt. |
| Atomic service payout/pair/passive state | One immutable transition updates wallet/till, daily earned counter, pair log, receipt and lease. Repeated collection does not reopen the cap; insufficient funds rolls back. G11 must persist it in its actual DB transaction and deliver buyer effects once; no runtime adapter is wired here. |
| Nested schemas/missing fields | Added frozen RULE_TABLE_SCHEMAS and validateRuleTable for all seven S1 tables; recursively removing every required field (>500 checks) fails validation; range, nullable and duplicate-ID checks pass. |
| Malformed state and insolvency | Added validateOwnershipState preflight and livingFallback quote; tested malformed wallet/storage, affordable downgrade/free ward bed, no negative balance or item loss. Existing reducers are unchanged. |
| Compact queue simulation | Added optional queueSim observation without changing the default RNG/output. An identical 8-account, 2-zone, 70-day trace agrees with real reducers for join, offer, accept, decline and release. |
| Photo/check-in convergence | Both permanent IDs survive; exact same venue evidence shares one progressKey. Fixture references now exist in so_index. Broader title/flower correspondence remains disclosed. |

All above tests are in `tests/v2/s1_followup.test.mjs` and `npc_so.test.mjs`. Item 0 stayed within its 60-minute allocation. No old S1 export changed behavior; additive helpers and schemas are explicitly documented in CONTRACTS.

## Every new test fails on the untouched base

Initial import-only stubs failed before implementation; final test files were also copied to the dedicated detached base worktree and run individually. Base tracked source stayed untouched. All seven exit 1. Exact diagnostic lines, with the common base path abbreviated below, are recorded unabridged in `base_failures.json` and `base_final_*.txt`:

```text
s1_followup.test.mjs: SyntaxError: The requested module '../../tools/economy_sim_v2.mjs' does not provide an export named 'queueSim'
npc_so.test.mjs: Error [ERR_MODULE_NOT_FOUND]: Cannot find module '<base>/js/shared/v2/npc.js'
events_rep_bus.test.mjs: Error [ERR_MODULE_NOT_FOUND]: Cannot find module '<base>/js/shared/v2/events.js'
content_tables.test.mjs: Error [ERR_MODULE_NOT_FOUND]: Cannot find module '<base>/js/shared/v2/events.js'
server_registry.test.mjs: Error [ERR_MODULE_NOT_FOUND]: Cannot find module '<base>/server/src/game/v2/registry.js'
migration_220.test.mjs: Error: ENOENT: no such file or directory, open '<base>/server/src/db/migrations/220_v2_core.sql'
client_registry.test.mjs: Error [ERR_MODULE_NOT_FOUND]: Cannot find module '<base>/js/v2/registry.js'
```

`<base>` is `C:/Users/Admin/hp-world-work/phaseD/jobs/wt/G0a2-base`. `git worktree add ... noibo` could not check out the already checked-out branch; the base was therefore created with `--detach noibo`, preserving the exact requested commit. Only ignored dependency junctions and untracked test probes were added there. Base removal is recorded in the final audit.

## Modules and tests

| Deliverable | Implemented contract | Verification |
|---|---|---|
| npc.js | Lossless interim conversion, validators, canonical IDs/job map, semantic anchors, midnight-safe schedule lookup; relationship 0/20/60/140/260, gains/caps/no decay and cumulative unlocks | npc_so: all80, all schedule quarter-hours, retained references, thresholds, retry/old-day/malformed cases |
| so.js / ids.js | Eight canonical page slugs/counts; seen_unconfirmed→confirmed; import whitelist; proof validation; three food stamps; progress/aliases; interim converter | npc_so: all194 authored rows, all89 legacy targets, no money/items, no downgrade, food 3-stamp completion |
| events.js | Seeded 1–2 events/zone/day, duration1–3 game hours, no overlap, clock-based active lookup; numeric additive modifiers | events_rep_bus: 12 seeds ×20 days ×8 zones (1,920 schedules), repeated clients agree; real shiftPay cap returns43,875 for a 32,500 base shift with .20+.10+.25 modifiers |
| rep.js | Exactly5 boards; last20 valid shift mean; quality-weighted eligible shop visits; player≤2/week; home votes≤3/week, trust/device/self guards; VN week and weekly cups | events_rep_bus: abnormal exclusion, receipt dedupe, limits, 7 weekdays, Monday VN boundary, existing division IDs, reward/board financial-key scan |
| bus_events.js | One frozen23-kind catalog, six real legacy actions plus17 v2 kinds; exact payload shapes and samples; typed validation failures | events_rep_bus: every sample accepted, missing/extra/bad values and unknown kinds rejected without throw |
| server v2 bus/push/registry | Synchronous subscriber isolation, invalid-kind log once, injected account/area sender, idempotent stop, default-off no-op | server_registry: throws/mutation isolation, target routing, zero app calls while off; on only provide(v2bus)+onStop |
| client registry / phone declarations | Pure query/build opt-in; isolated SoloStore adapter map; exact9 app/module/owner pairs | client_registry: live route/redirect collision check, existing icons, localized/frozen declarations, hostile-global import probe |
| S1 additive helpers | Nested schemas, state preflight, atomic settlement, rental exclusion, living fallback, queue trace | s1_followup and unchanged existing S1 tests |

`index.js` re-exports all five new shared modules. `clock.vnWeekday` and `ids.SO_PAGE_IDS` are additive exports. `loadTables(rootURL?,names?)` preserves its old seven-table default. The existing purity scan already globs shared files; only the table scan list needed an additive extension. G13 `content_*.test.mjs` files are untouched.

## Nine tables and converter results

| Table | Contents / row ownership | Test |
|---|---|---|
| npc_index | Exactly80 rows, 10 per K1–K8, 23 kept; G13a/G12 rows, D4 look kits empty/null | generator equality + --check, npc_so |
| so_index | 8 quotas, 89 legacy rows, 194 authored index rows; G0 legacy metadata, G13d/G16 content/canonical correspondence | npc_so, content_tables |
| foods | 30 slots; first12 named seeds, authored names when present; G4 remaining values null; high-quality satiety and needs.buff reference | content_tables and shared envelope scan |
| recipes | 8 seed rows covering6 food jobs plus coffee variants; ingredient cost derived from shops.ingredientsFraction; G4 ingredients/steps/rest empty | exact cost/reference checks |
| fish | 16 river slots,4 rare; legacy fish_ca_doi/fish_ca_ro_phi/fish_ca_chep/fish_ca_bong retain IDs/prices; G6 new catch/weight detail null, no sea rows | live FISH parity, G13 ca links |
| places | 8 GDD zone names, Chợ Sắt hall~150 stalls, Nhà hát lobby/stage, cart hotspot target40; G23/G8/D7 own later rows | counts/pos:null/empty arrays |
| events | 12 GDD kinds and affinities, additive effects, duration/count bounds; G15 variants2–3/type and positions empty | schema, deterministic schedule and cap test |
| transit | loops01/02/03,7000 fare,~24 stops; Bến Bính ferry5000, ownerReview:true; G15 route/stops empty | fares/route IDs/review flag/zero placement |
| objects | Required kind counts/prices; needs references; G15/D7/D2 placements empty | every reference resolves, required counts match |

NPC converter: **80/80 valid, 80 injective canonical IDs, 23/23 kept rows have legacy references verified in each legacyHint source file. Unmapped jobLink values: none.** `huong_dan_vien→huong_dan`, `xe_tai_cang→xe_tai`; all other present job links are already canonical. Absent links become null. Role-only occupations 20/39 are explicitly tagged voice_role; Bà Năm's source does not supply a stable entity ID, so none was invented. All authored fields are preserved; D4 lookKitId and physical anchor positions are null.

The NPC file is produced only by `tools/v2/gen_npc_index.mjs`; the test compares exact serialized bytes. Other initial table generation is retained as evidence `build_tables.mjs`, which reads optional G13 Sổ files when present and has a counts/seed fallback when absent. No G13 source file was edited.

| Canonical Sổ page | GDD quota | Authored interim rows | Legacy rows | Raw index rows |
|---|---:|---:|---:|---:|
| landmarks |27|0|21|21|
| cong_trinh |40|40|0|40|
| stories |60|60|38|98|
| am_thuc |30|30|0|30|
| ca |16|16|0|16|
| dieu |18 (8+10)|18|0|18|
| rare |30|30|10|40|
| photos |60|0|20|20|
| Total |281|194|89|283|

The photo20 rows represent10 exact-venue completion keys. Album100 is separate from the60 themes. Four outside landmarks remain waiting in the quota, without invented position/content rows. Supplemental legacy evidence is never silently discarded. Quota saturation and unresolved title/flower correspondence are proposals, not proof of canonical completion.

## Migration 220 and server assertion adaptations

220 creates only `v2_account(account_id,origin,v2_started_at,flags)` and `v2_day(account_id,vn_day,played_s,open_shop,u18_boost_s)`. Account FKs cascade; origin allows the six story origins or NULL; counters are nonnegative integers; flags is a JSON object. Both new tables enable RLS; the existing game-schema guard additionally forces RLS and installs server_only. Public table-owner access is tested with a non-superuser, avoiding FORCE without a policy. No old table is altered, no data writes occur, and no feature-owned 221–236 table is created.

PGlite **public and game pass**: apply the pre-220 baseline, capture table names, apply220, rerun all migrations with0 applied; exactly2 added tables; economy/talent names unchanged, economy_% remains8; origins/defaults/negative counters/duplicate PK checked; account deletion cascades; all account FKs pass C2; RLS on both; game policies server_only. See `v2_final.txt` and `migration_220.test.mjs`.

Only migration-version assertions changed in existing server tests:

| File:line | Before | After |
|---|---|---|
| server/test/j6_tombstone_purge.test.js:238 | applied exactly [210,211] | filter applied version≤211, then compare [210,211] |
| server/test/j6_tombstone_purge.test.js:241 | verify current211 | verify current equals runner's current |
| server/test/j6_tombstone_purge.test.js:254 | migration.current===211 | migration.current≥211 |
| server/test/j6_tombstone_purge.test.js:256 | verify current211 | verify current equals migration.current |
| server/test/j6_shutdown_spool.test.js:30 | fixture verify current211 | verify current equals runner's current |
| server/test/j6_shutdown_spool.test.js:209 | verify current211 | verify current equals runner's current |

The full suite exposed four sites in the tombstone file, not only the advertised line238; these are four individual one-line assertion adaptations. The shutdown file has two one-line adaptations. No test logic outside these version assertions changed. Test names mentioning211 are retained. The task's “1–3 lines” allowance is exceeded by one line in the tombstone file because four independent hard-coded assertions all need to tolerate the new migration; this scope discrepancy is explicitly disclosed.

## Regression and simulator evidence

V2 suite: **76/76 pass**, including unchanged S1 and G13 tests and both PGlite schema modes (`v2_final.txt`). Final client suite: **1686 tests, 1645 pass, 24 fail, 16 skip, 1 TODO**. Every final failing name matches the dedicated launch-base rerun; no final client failure is new. `client_comparison.json` records each name and its base evidence, not just file totals.

| Final client failing file | Failures | Base comparison / cause |
|---|---:|---|
| tests/a12_n2_split.test.mjs |15|All names inherited; missing A12 source attachments |
| tests/a3_n1_shoes.test.mjs |4|All names inherited; A3 source/design fixture environment absent |
| tests/d9_identity.test.mjs |1|Inherited DOM stub flexShrink failure |
| tests/j5_fidelity.test.mjs |1|Inherited module/fixture resolution failure |
| tests/ld_queue_frontage.test.mjs |1|Inherited PGlite loader substring failure; failed child required watchdog termination |
| tests/ld_queue_server.test.mjs |1|Inherited PGlite loader substring failure; failed child required watchdog termination |
| tests/preship_fixset.test.mjs |1|Inherited PGlite loader substring failure |

The first full client attempt had one additional timing assertion in j13b_adapter. It passed on the base, so it was not labelled inherited. Five paired isolated base/final runs all passed (10 runs of the 17-test file), and the final complete client suite passed that test. Both the initial failure and the subsequent results are retained in tests_first.txt, client_comparison_first.json and timing_pairs.json.

Final server suite: **1444 tests, 1437 pass, 1 fail, 6 skip**. The sole failure is the process for `test/gw_busy_mount.test.js`, which aborts with `Check failed: jit_page_->allocations_.erase(addr) == 1` in Node/V8 native code. Three paired isolated runs of that unchanged test file all pass on both the launch base and the final tree (6 runs, 3 tests each). The final full-run failure is therefore **not established as inherited**, and the clean/no-new-failure server gate remains unmet. It is retained in server_final.txt, server_comparison.json and server_native_pairs.json; isolated passes do not erase it.

The specifically adapted migration-version files pass together: 28 tests, 27 pass, 1 skip, 0 fail (migration_assertions_final.txt), and their tests also pass in the final full server run. Earlier server attempts contained the now-fixed latest-version assertions, native V8 failures in other files, and one evidence-preloader rejection of a legacy hard-coded listener port. The final preload remaps those ports into the allowed range. These earlier attempts remain archived as server_before_assertions.txt and server_pre_rls.txt, rather than being represented as final-tree results.

Both v2 simulator runs exit0 with identical SHA-256:

```text
1c918e744253c270a1995463cd97a8f189b418c1331426bf2578705699bdb656
```

This matches the S1 report. `sim_hash.txt` and `sim_verification.json` record both runs; git porcelain is identical before/after. Old `node tools/economy_sim.mjs` exits0 and changes no tracked file. `node tools/v2/gen_npc_index.mjs --check` exits0.

Background suites were started immediately after the first commit. Client uses the requested loader and concurrency1, with TAP reporting, under `tools/qa/gpulock.mjs`; server uses `npm test`. Evidence-only preload `ports.cjs` allocates Node/uWS listeners strictly within18240–18259; no repository test/runtime file is patched for ports. The initial client launcher failed before tests because a spaced Node executable was split by the GPU-lock CLI; it was relaunched with `node` on PATH. Two inherited loader failures can leave client children alive; watchdog actions and base timeouts are recorded, not counted as clean uninterrupted passes. No real Chrome ran outside the GPU-lock wrapper.

`tools/diag.mjs` / `tools/waterbfs.mjs` are unnecessary: no live client runtime import changes. No screenshot/performance claim is made.

## New G0 proposals

Values are in CONTRACTS, explicitly separate from owner numbers: disliked gift0 and consumes the daily slot; retained relationship counter history; exact-venue photo convergence; per-page legacy quota saturation pending G16 correspondence; affinity weight1 in listed zones/0 elsewhere; uniform1–2 event count and1–3 integer-hour duration with non-overlapping half-day partitions; non-port event bonus+.10 (port+.20 is binding); meal seed bands reuse15000–45000, breadsticks5000–10000, tea/coffee reuse binding bands; satiety meals45/60, breadsticks20/30, drinks0/0; recipe lower-band seed quote and imported ingredient fraction; bus headway30 game minutes; eligible visit weight=quality; Monday VN week key; cup reputation25 with decoration/title IDs reserved null; dotted bus kind/exact scalar payload schema; purchased-home utilities charge only available funds with no debt.

## Contract conflicts and source disagreements

1. **Blocking S1 service semantics:** GDD food +20% / ride +10% and the stricter same-unmodified-quality NPC upper bound cannot both be represented by the existing premium-in-quality implementation. A 300-second chu shift with dailyCap=1500000 pays NPC 31,666 at quality 1, while eat pays 38,000 and ride 34,833. At quality 1.25 all three pay 39,583, suppressing both stated premiums. Exact reproducible values are in service_conflict.json. S1 disclosed this; the task says stop an item that requires changing an existing export, so servicePay remains untouched. The new atomic transition addresses concurrency/accounting only. No owner number was changed.
2. **Sổ legacy correspondence:** the requested legacy targets plus all G13 rows exceed the story/rare completion quotas. No semantic mapping from legacy costume titles/flowers to the new authored entries was supplied. All records are retained, progress supports aliases/supplemental rows and currently caps per-page percentages. That cap is provisional and requires G16 review before collector ranking; it does not establish that every new authored entry is complete.
3. **Server import wording:** registry composes its two new sibling factories. This conflicts with a literal “all three import only shared/node built-ins”; no existing server module is imported. The narrow sibling exception is disclosed, with an isolation test; no live importer exists.
4. **Migration-test allowance:** four one-line fixes are needed in the advertised tombstone file rather than1–3; two in shutdown. Only latest-version assertions changed, per the stated precedent. See exact sites above.
5. **S1 namespace vs illustrative IDs:** preserved landmarks/stories/rare/photos; therefore cc01→so.stories.cc01 rather than the illustrative so.chuyen_cu.cc01. A frozen page map makes G13 slugs explicit. Existing targets and behavior are unchanged.
6. **N1 clock vs older plan/GDD rounding:** kept7175 seconds, so event1–3 hours means~4.983–14.948 real minutes. No7200-second alternate clock was introduced.
7. **Phone app naming/ownership:** actual validator requires npc-contacts; future file remains npc_contacts.js. Explicit task pairs override BUILD_PLAN's older npc_contacts app spelling and house-view helper reference; new house.js remains G7-owned.
8. **Content scope/counts:** detailed page quotas total281, overriding the rounded~290 overview; retained38 live title/badge targets rather than dropping extras to match “30 titles.” G13 role references20/39 are voice roles, not fabricated stable entity IDs. No coordinates, authored prose or later-owned rows were invented.
9. **Host adaptation:** no root npm manifest; installed existing server/tools QA dependencies. Detached base preserves noibo while allowing its existing checkout elsewhere. No other worktree/container was touched; no push or deployment.
10. **Commit encoding:** the first commit eac7a6aa lost Vietnamese diacritics through the PowerShell stdin encoding. Its intended subject was “G0a2: bổ sung giao dịch dịch vụ, kiểm schema và đối chiếu hàng chờ”. Subsequent messages use UTF-8 files; every commit has the required co-author. The first commit was not amended because history rewriting is prohibited.

## Isolation and final diff

The required live-import grep returns no rows. The 41-path pinned-base allowlist passes; KNOWLEDGE retains its entire original byte prefix and adds exactly one G0a section; every commit has the required co-author. Final evidence size and successful removal of the dedicated G0a2-base worktree are recorded in final_audit.json. The literal noibo comparison is separately disclosed below. No deployment, push or change to another worktree/container occurred.

<!-- FINAL_DIFF_BEGIN -->

Against the pinned launch base `4799cf586be7c7782ae3fa7d2f0424d43607a29a` (the actual G0a2 changes):

```text
M	KNOWLEDGE.md
A	content/v2/events.json
A	content/v2/fish.json
A	content/v2/foods.json
A	content/v2/npc_index.json
A	content/v2/objects.json
A	content/v2/places.json
A	content/v2/recipes.json
A	content/v2/so_index.json
A	content/v2/transit.json
A	docs/G0a2_REPORT.md
M	docs/v2/CONTRACTS.md
A	js/phone/v2_apps.js
A	js/shared/v2/bus_events.js
M	js/shared/v2/clock.js
A	js/shared/v2/events.js
M	js/shared/v2/ids.js
M	js/shared/v2/index.js
A	js/shared/v2/npc.js
M	js/shared/v2/own.js
A	js/shared/v2/rep.js
M	js/shared/v2/services.js
A	js/shared/v2/so.js
A	js/v2/registry.js
A	server/src/db/migrations/220_v2_core.sql
A	server/src/game/v2/bus.js
A	server/src/game/v2/push.js
A	server/src/game/v2/registry.js
M	server/test/j6_shutdown_spool.test.js
M	server/test/j6_tombstone_purge.test.js
A	tests/v2/client_registry.test.mjs
A	tests/v2/content_tables.test.mjs
M	tests/v2/contracts.test.mjs
A	tests/v2/events_rep_bus.test.mjs
M	tests/v2/harness.mjs
A	tests/v2/migration_220.test.mjs
A	tests/v2/npc_so.test.mjs
A	tests/v2/s1_followup.test.mjs
A	tests/v2/server_registry.test.mjs
M	tools/economy_sim_v2.mjs
A	tools/v2/gen_npc_index.mjs
```

Literal `git diff --name-status noibo` at audit (`2d566f624b249120221f32f2a4d386676c917f84`):

```text
M	KNOWLEDGE.md
D	content/gfx/kits/civic.json
D	content/gfx/kits/collective_old.json
D	content/gfx/kits/f10_suburban.json
D	content/gfx/kits/f11_estate.json
D	content/gfx/kits/f12_roadside.json
D	content/gfx/kits/fr_shop.json
D	content/gfx/kits/fr_villa.json
D	content/gfx/kits/highrise_new.json
D	content/gfx/kits/index.json
D	content/gfx/kits/market.json
D	content/gfx/kits/port_warehouse.json
D	content/gfx/kits/temple.json
D	content/gfx/kits/tube_90s.json
D	content/gfx/kits/tube_new.json
D	content/gfx/kits/tube_old.json
D	content/gfx/kits/variant/civic.json
D	content/gfx/kits/variant/collective_old.json
D	content/gfx/kits/variant/f10_suburban.json
D	content/gfx/kits/variant/f11_estate.json
D	content/gfx/kits/variant/f12_roadside.json
D	content/gfx/kits/variant/fr_shop.json
D	content/gfx/kits/variant/fr_villa.json
D	content/gfx/kits/variant/highrise_new.json
D	content/gfx/kits/variant/market.json
D	content/gfx/kits/variant/paints.json
D	content/gfx/kits/variant/port_warehouse.json
D	content/gfx/kits/variant/temple.json
D	content/gfx/kits/variant/tube_90s.json
D	content/gfx/kits/variant/tube_new.json
D	content/gfx/kits/variant/tube_old.json
D	content/gfx/type_rules.json
A	content/v2/events.json
A	content/v2/fish.json
A	content/v2/foods.json
A	content/v2/npc_index.json
A	content/v2/objects.json
A	content/v2/places.json
A	content/v2/recipes.json
A	content/v2/so_index.json
A	content/v2/transit.json
D	docs/E2b_REPORT.md
D	docs/E3_REPORT.md
A	docs/G0a2_REPORT.md
D	docs/XB1_REPORT.md
D	docs/gfx/XB1_TYPING.md
M	docs/v2/CONTRACTS.md
D	js/gfx/kits/grammar.js
D	js/gfx/kits/signature.js
D	js/gfx/kits/types.js
D	js/gfx/kits/variant.js
A	js/phone/v2_apps.js
A	js/shared/v2/bus_events.js
M	js/shared/v2/clock.js
A	js/shared/v2/events.js
M	js/shared/v2/ids.js
M	js/shared/v2/index.js
A	js/shared/v2/npc.js
M	js/shared/v2/own.js
A	js/shared/v2/rep.js
M	js/shared/v2/services.js
A	js/shared/v2/so.js
A	js/v2/registry.js
A	server/src/db/migrations/220_v2_core.sql
A	server/src/game/v2/bus.js
A	server/src/game/v2/push.js
A	server/src/game/v2/registry.js
M	server/test/j6_shutdown_spool.test.js
M	server/test/j6_tombstone_purge.test.js
D	tests/fixtures/gfx_xb1/f123_report.json
D	tests/fixtures/gfx_xb1/f456_ref_report.json
D	tests/fixtures/gfx_xb1/source_reader.mjs
D	tests/fixtures/gfx_xb1/variant_ref.mjs
D	tests/fixtures/gfx_xb1/worker.mjs
D	tests/gfx_xb1_gate.test.mjs
D	tests/gfx_xb1_kits.test.mjs
D	tests/gfx_xb1_types.test.mjs
D	tests/gfx_xb1_variant.test.mjs
D	tests/net/traffic_cd12c_base_tables.json
D	tests/net/traffic_cd12c_mapdata_scope.test.mjs
D	tests/net/traffic_cd12c_outer_mesh.json
D	tests/net/traffic_cd12c_overlap.test.mjs
D	tests/net/traffic_cd12c_ref42_stop.test.mjs
D	tests/net/traffic_cd12d_fixture.mjs
D	tests/net/traffic_cd12d_pedestrian.test.mjs
A	tests/v2/client_registry.test.mjs
A	tests/v2/content_tables.test.mjs
M	tests/v2/contracts.test.mjs
A	tests/v2/events_rep_bus.test.mjs
M	tests/v2/harness.mjs
A	tests/v2/migration_220.test.mjs
A	tests/v2/npc_so.test.mjs
A	tests/v2/s1_followup.test.mjs
A	tests/v2/server_registry.test.mjs
M	tools/economy_sim_v2.mjs
D	tools/gfx/kits_normalize.mjs
D	tools/gfx/type_buildings.mjs
D	tools/gfx/xb1_lib/acceptance.mjs
D	tools/gfx/xb1_lib/assign_worker.mjs
D	tools/gfx/xb1_lib/assignment.mjs
D	tools/gfx/xb1_lib/colour.mjs
D	tools/gfx/xb1_lib/data.mjs
D	tools/gfx/xb1_lib/geometry.mjs
D	tools/gfx/xb1_lib/paint_source.json
D	tools/gfx/xb1_lib/report.mjs
M	tools/qa/cd10/target_graph.mjs
D	tools/qa/cd12c/attempt_overlap.mjs
D	tools/qa/cd12c/base_tables.mjs
D	tools/qa/cd12c/cityx_compare.py
D	tools/qa/cd12c/cityx_junctions.mjs
D	tools/qa/cd12c/diagnosis.mjs
D	tools/qa/cd12c/final_checks.py
D	tools/qa/cd12c/overlap.mjs
D	tools/qa/cd12c/package.py
D	tools/qa/cd12c/probe.py
D	tools/qa/cd12c/quiet_cityx.py
D	tools/qa/cd12c/ref42_measure.mjs
D	tools/qa/cd12c/renumber.mjs
D	tools/qa/cd12c/report.py
D	tools/qa/cd12c/reproduce.py
D	tools/qa/cd12c/scope.mjs
D	tools/qa/cd12c/shot_pairs.py
D	tools/qa/cd12d/attribution.mjs
D	tools/qa/cd12d/baseline.py
D	tools/qa/cd12d/census.mjs
D	tools/qa/cd12d/check_diagnosis.py
D	tools/qa/cd12d/diagnosis.py
D	tools/qa/cd12d/geometry.mjs
D	tools/qa/cd12d/observed_invariants.py
D	tools/qa/cd12d/package.py
D	tools/qa/cd12d/probes.py
D	tools/qa/cd12d/queue_wait.mjs
D	tools/qa/cd12d/report.py
D	tools/qa/cd12d/reproduce.py
D	tools/qa/cd12d/stalls.mjs
D	tools/qa/cd12d/validate.py
A	tools/v2/gen_npc_index.mjs
```

The additional D rows above are files introduced on noibo after this branch was cut, not deletions made by G0a2. The unrelated M row for tools/qa/cd10/target_graph.mjs likewise reflects an upstream edit; that file is unchanged from the launch base here. No upstream catch-up merge or history rewrite was performed. The literal moving-ref allowlist gate therefore remains unmet; the pinned-base allowlist passes.

<!-- FINAL_DIFF_END -->

## Review order

1. `docs/v2/CONTRACTS.md`: authority, open service conflict, Sổ counting limitations.
2. `js/shared/v2/services.js` and `tests/v2/s1_followup.test.mjs`: atomic transition and preserved S1 semantics.
3. `js/shared/v2/npc.js`, `so.js`, `events.js`, `rep.js`, `bus_events.js`: shared contracts.
4. `server/src/db/migrations/220_v2_core.sql`, isolated server registry, and phone declarations.
5. `tests/v2/` and evidence comparison: migration modes, inherited failures, generator/simulation parity.

STATUS: PARTIAL: session 2 contracts, 9 tables, registries, migration 220, 76 v2 tests and docs complete / S1 service semantics unresolved; final server V8 crash not reproduced on base; moving-noibo diff gate unmet
