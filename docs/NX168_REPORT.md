# NX168 - Venue resolver

Source and pinned comparison SHA: `4c58e16e17da549110219462b060181ced63661f`.
Branch: `mac/NX168`. Host: macOS arm64, Node 24.22.2. No attachment inputs.
Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NX168`.

## Result

**NO-GO: the talent wage path awaits gateway context while holding a PGlite transaction. The new read through `app.db` cannot complete until that transaction ends. Correcting the caller handoff requires read-only talent/API files.**

Implemented `venues/1`: owned, configured fronts/stalls/carts grant the jobs served by their shop type, even when closed. A licensed fleet with a vehicle grants the four fleet jobs. Welding and all unownable venue kinds remain ineligible. Rank and pay formulas, prices, content and migrations are unchanged.

The gateway diff adds exactly one `venues` key using its existing `app.db`; its null-session path is unchanged. The new server module lazily caches the two content tables. Both story rank readers share one venue list read through the caller's transaction. Facts retain their existing keys and legacy/v2 precedence.

Solo jobs read raw `shop4.state` and `fleet.state` from the already passed shared store. The jobs adapter also resolves the same list from the story reader's existing ownership snapshot when its original table bundle omits `jobs_food`. No second shop/fleet read occurs after the durability check. No `boot.js` or other out-of-scope change is needed. Story reads retain the existing durable-store guard and do not call business `state()` methods or settle anything.

## Contract gates

`contract-gates.txt`: 13 positive source requirements and the negative `venuesFor` requirement passed against `git show` at the captured source SHA, before production edits.

The task assigns admission-log checks to trusted depsd before job admission. `final_gate.log` was not supplied and is absent from this worktree, so those checks were not independently repeated here. The initial Git-subject search (retained as `contract-gates.initial-git-subject-check.txt`) is not an admission-log check and its MISS rows do not show a dependency failure. `contract-gates.txt` separates source results from delegated admission checks. `admission-evidence.txt` records this boundary; the log path/text was requested as optional corroboration. No markers have been manufactured.

| Dependency | Source inputs | Required admission marker |
| --- | --- | --- |
| G8cFUFU | present | External trusted admission; not locally rechecked |
| G9r | present | External trusted admission; not locally rechecked |
| G2d | present | External trusted admission; not locally rechecked |
| NXHa | present | External trusted admission; not locally rechecked |
| NXHb | present | External trusted admission; not locally rechecked |
| I1hF | present | External trusted admission; not locally rechecked |
| NYFc | present | External trusted admission; not locally rechecked |

## Regression evidence

Tests were written first. `test-first-production-unchanged.txt` records a clean production diff before the red run. Initial fixture setup issues (the standalone renderer-library resolution and the legacy job ID) were corrected before the qualifying red run; the earlier output is retained as `base-red.initial.tap`.

| Run | Exit | Result | Evidence |
| --- | --- | --- | --- |
| New tests, unchanged production | 1, expected | 0 pass / 13 behavior failures / 0 skip | `base-red.tap` |
| Final test bytes against pinned production, then restore candidate by hash | 1, expected | 1 pass / 14 behavior failures / 0 skip; talent transaction witness passes on base | `base-red.final-tests.tap`, `base-red-final-tests.command.json` |
| New tests, candidate | 1 | 14 pass / 1 fail / 0 skip: the talent transaction regression | `final.tap`, `final.command.json` |
| Existing neighbours, base | 0 | 122 pass / 0 fail / 0 skip | `neighbours-base.tap` |
| Existing neighbours, candidate | 0 | 122 pass / 0 fail / 0 skip; zero new failing names | `neighbours-final.tap` |
| Selector JSON | 0 | `full=false`, 451 selected / 1414 files | `selector.json` |
| Pinned-base replay of 15 recovered failed files | 1 | 167 pass / 36 fail; partial comparison, candidate restored by hash | `base-selected-failures.log`, `base-selected-failures.command.json` |
| Interrupted final file, candidate, standalone | 0 | 10 pass / 0 fail / 0 skip | `last-selected-file.tap`, `last-selected-file.command.json` |
| Required selector run | 124 | Incomplete: interrupted during final server file `world_v2_buy.test.js`; no final pass/fail footer | `selector-run.log`, `selector-run.command.json` |

Exact new-test command (base control and candidate):

```sh
node --test --test-concurrency=1 --test-timeout=900000 server/test/nx168_venues.test.js tests/v2/nx168_venues.test.mjs
```

Exact neighbour command, run before and after implementation:

```sh
node --test --test-concurrency=1 --test-timeout=900000 server/test/jobs4_core.test.js server/test/jobs4_food.test.js server/test/jobs4_groups.test.js server/test/jobs4_port_service.test.js server/test/jobs4_service_tour.test.js server/test/g18_origin.test.js server/test/g18_story.test.js tests/v2/nx41_solo_story_facts.test.mjs
```

Exact selector commands:

```sh
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 4c58e16e17da549110219462b060181ced63661f --json --no-cache
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 4c58e16e17da549110219462b060181ced63661f --run --no-cache
```

No full suite has been run. The candidate selector exceeded its bounded validation allowance during `server/test/world_v2_buy.test.js`. It emitted **no `TEST_SELECT pass=...` footer**; `TEST_SELECT.txt` is intentionally empty. A4 is incomplete and independently forbids GO. The literal candidate selection line is:

```text
TEST_SELECT_INFO base=4c58e16e17da549110219462b060181ced63661f changed=10 selected=451/1414 full=no graph_ms=1220 parsed=4399 reparsed=4399
```

The selector controller allowed a bounded 3-minute grace inside the validation period (`selector-budget-grace.json`), then stopped its owned process group. The original allowance was 5239.303 seconds; elapsed was 5419.380 seconds including that grace. The final command exit is 124. Existing I1e fixture children were stopped only after their test had failed and all following assertions had emitted results; their `/proc` failure remains in the log. Stalled server workers were also retained as failed terminations (`selector-owned-timeouts.json`, `selector-server-stall-timeouts.json`). None of these interventions changes an assertion or a source file.

The new talent transaction witness passes on pinned production in 9.267 ms and fails on the candidate after its diagnostic deadline. This proves the blocker is introduced by the deliverable; it is not base/env. The candidate selector also independently reports all 15 NX168 results: 14 pass and that same failure.

Because the selector did not emit its failed-file footer, `base-failure-extraction.json` lists 15 replay inputs recovered from completed-group failure summaries and owned stopped workers. This is a partial comparison, not a complete census of all candidate failures. The replay uses the selector's own `runTests/loadSerial/planRuns`, on an exact clean pinned-base index/worktree (`base-clean-state.txt`), and restores candidate bytes by SHA-256. Only identical observed failures may be labelled base/env.

The completed partial BASE replay emitted this literal footer (`BASE_TEST_SELECT.txt`):

```text
TEST_SELECT pass=167 fail=36 files=15 ms=476620
```

The original candidate selector has no final footer. The standalone final-file check was:

```sh
cd server
node --test --test-concurrency=1 --test-timeout=900000 test/world_v2_buy.test.js
```

It passes all 10 tests. That additional file result does not complete the original selector command.

### Failure attribution

`selected-failure-comparison.json` compares 35 unique diagnostic entries from completed candidate groups with the BASE replay. **31 entries match and are labelled base/env.** Assertion actual/expected values and error causes are retained. Only repository prefixes, random IDs, and documented fixture metadata are normalized. `comparison-normalization.json` records the additional loopback-port normalization for the cups DOM fixture and the verified `mkdtemp` suffix for NX08; raw-path comparison is preserved separately.

| Classification | Files / entries | Evidence |
| --- | --- | --- |
| base/env | E10: 1; NX86: 4; NX87: 5 | identical normalized diagnostics |
| base/env | cups DOM: 2; I1e: 1; NX07: 2; NX75: 4; NX76: 8 | identical normalized diagnostics; includes `/proc`/fixture failures |
| base/env | build_pages: 2; glb_parts: 1; NX83 interruption: 1 | identical normalized diagnostics |
| Unclassified | 2 further NX83 fixture diagnostics | same failing names on BASE, differing diagnostic payloads |
| Unclassified host limitation | 2 native-render fixture GPU lease timeouts on candidate, passing on BASE | no GPU certificate; these are not labelled base/env |
| Deliverable regression | native group HTTP test: candidate stalled and was stopped after 22 minutes; BASE passes in 6.206 seconds | `selector-owned-timeouts.json`, `base-selected-failures.log` |
| Deliverable regression | group resume HTTP test: candidate stalled and was stopped after 15 minutes; BASE passes in 1.273 seconds | `selector-server-stall-timeouts.json`, `base-selected-failures.log` |
| Deliverable regression | new talent bridge/wage transaction witness | BASE passes; candidate fails in focused command and selector |
| Unclassified / incomplete attribution | other streamed server failures (I1a, I1e, NX102, NX112, NX140, NX91) | complete list in `streamed-server-failures.txt`; not covered by completed-group diagnostic comparison |

The NX102 BASE replay completes its boot/probe work and most assertions; it fails two cleanup assertions about leftover `tmp-` fixture directories. The candidate instead has three 90-second timeouts and further failed controls. These are not identical failures and are not labelled base/env. The BASE replay guarantees a clean tracked index/worktree, while ignored runtime scratch from the earlier interrupted run was not reset. No existing test or ignored fixture was edited to force a pass.

The two confirmed native HTTP stalls strengthen the NO-GO beyond the focused wage witness. The proposed wage handoff below is partial and unvalidated; the other authority callers need an authorized audit. Environment-only failures are not the basis for this status.


Final review added a regression for the single durable read pass. It first reproduced duplicate shop reads (2 versus 1) in `solo-snapshot-red.tap`; the fix resolves the already-read snapshot without further store I/O. Review also caught a malformed table returning an empty job ID (`malformed-id-red.tap`); the shared ID validator now rejects malformed row and shop-job IDs. Superseded selectors are retained as `superseded-selector-run.log` and `before-id-guard-selector-run.log`; the final selector uses the corrected production code.

Coverage includes every jobs row; both shop metadata sources; closed lots; malformed input, prototype-like names and foreign holders; sorting/freezing/no mutation; licence with and without a vehicle; server and solo Chu/Tho ca transitions at `JOB_XP_THRESHOLDS[9]`; actual Chu settlement versus the Tho ca pay row; legacy/v2 story ranks; all pre-existing gateway values/functions; null-session zero reads; and a broken query returning one safe diagnostic and frozen `[]`.

## Read cost

Measured migrated, in-memory PGlite sample: **0.695 ms total**, two read-only SQL statements, result rows **1 + 1**. Individual SQL times: **0.396 ms** and **0.180 ms**. This is a host sample, not a production latency guarantee. Full SQL, parameters and plans are in `query-cost.json` and the `NX168_QUERY_COST` diagnostic in `final.tap`.

The holder statement returns distinct `(kind, shopType)` pairs filtered to the authored shop-type set; its row bound is three held kinds times that set's size. The fleet statement returns at most one row and uses `EXISTS` for vehicles. Front/stall branches use migration 223's partial account indexes; portable carts use the primary-key range of the immutable `buy_cart` account namespace in `shop_sim.js`. Current content has only fixed stalls; all real portable carts use that namespace and cannot be transferred or released through the shop authority.

`EXPLAIN (FORMAT JSON)` with sequential scans disabled verifies all branches have existing index paths, including fleet/account and vehicle/account indexes. Actual read timing uses the normal planner. No table/index migration was added. The reader catches failures and logs only a static line; it never logs query/driver details.

## PROPOSAL mapping for NX194

Each row is a proposal for the decision desk, derived from the current tables; no balancing value is introduced. Every qualifying shop holding can be a front, stall or cart; its served job IDs decide eligibility.

| Decision | venueKind | Job IDs | Ownership rule / serving shop types |
| --- | --- | --- | --- |
| PROPOSAL | shop | phu_bep | banh_da_cua or nem_hai_san via shopJobs |
| PROPOSAL | shop | banh_da_cua | banh_da_cua |
| PROPOSAL | shop | nem_cua_be | nem_hai_san |
| PROPOSAL | shop | ca_phe | ca_phe |
| PROPOSAL | cart | banh_mi_que | banh_mi |
| PROPOSAL | cart | tra_da | tra_da |
| PROPOSAL | stall | ban_hang_cho | tap_hoa, sap_cho or quan_ao |
| PROPOSAL | workshop | sua_xe | sua_xe |
| PROPOSAL | workshop | tho_han | always false: no ownable welding workshop |
| PROPOSAL | photo_shop | chup_anh | chup_anh |
| PROPOSAL | fleet | xe_om, giao_hang, taxi, xe_tai | licensed AND at least one vehicle |
| PROPOSAL | contractor | boc_xep | false |
| PROPOSAL | crane_team | lai_cau | false |
| PROPOSAL | pilot_station | hoa_tieu | false |
| PROPOSAL | tour_team | huong_dan | false |
| PROPOSAL | boat | ngu_dan_song, ngu_dan_bien | false |
| PROPOSAL | none | nghe_si | false; existing rank cap remains intact |
| PROPOSAL | UNOWNABLE_VENUE_KINDS | boat, contractor, crane_team, none, pilot_station, tour_team | exported, sorted, frozen false-kind list |

## Provides and scope

All five Provides regexes and their behavior pass in the new tests and `scope-provides-brand.json`: `venuesFor`, version `venues/1`, `UNOWNABLE_VENUE_KINDS`, `readVenues`, and the gateway `venues:` key.

`node /Users/macstudio/hp-world-work/jobs-out/NX168/check.mjs` verifies the write set, Provides, one-key gateway diff, changed-file brand scan through `scanBrandText`/`brandHits`, and shared-module purity. Final result is recorded in `scope-provides-brand.json`; the diff/stat is retained as `diff-stat.txt`; `git diff --check` passes.

Read-only routes, job producers, talent producers, server integration, solo shop/fleet producers, content, migrations, generated files, existing tests, and `KNOWLEDGE.md` are unchanged. No GPU/performance certificate is claimed. No push, deployment, release, dependency install, child agent or production restart was performed.

## Reachability and remaining gaps

Gateway context behavior is tested with the real gateway registration, live-session fixture, migrated DB and ordinary jobs API composition. Offers and actual paid settlement are verified through the registered jobs service and migrated database. Existing group/port/service/tour neighbours pass.

Static inspection confirms offers, groups, port, service_tour, service_work and talent all consume the same authority-produced list; talent calls `authority.context(id)` before `rankOf`. The real talent bridge/wage path now has a dedicated bounded regression. It was added as a final QA witness before the already-selected server file loaded; `selector-test-update.json` records the change. Production bytes remained unchanged throughout the final selector. It FAILS: the wage caller holds `q`, then `payWork(q)` calls `authority.context(id)`, and the gateway reads ownership through global `app.db`. The regression records that live context is still blocked after 500 ms, then supplies a null context solely to release the test transaction and finish teardown. Its assertion remains red. A separate migrated-PGlite probe confirms that `readVenues(q, ...)` completes inside the transaction while `readVenues(db, ...)` completes only after commit (`talent-transaction-probe.json`). This is a deliverable defect, not base/env. Dedicated Chu service_work settlement was not run; its source explicitly warms authority context before opening its transaction. Talent and service producers remain unchanged.

The candidate selector is incomplete (exit 124). The partial failed-file BASE comparison confirms the native group and group-resume regressions; other streamed server failures remain unclassified as listed above. The talent blocker already forbids GO regardless of environment-only selected failures. Admission-log verification belongs to trusted depsd as specified by the task; the unavailable log is recorded as an external verification boundary, without claiming local marker evidence.

## Required handoff outside WRITE_SET

Observed chain: `talent/core.js` command opens `db.tx`; `talent/roles/index.js` calls `workSlots.settle(q)`; `talent/bridge.js` awaits `payWork(q)`; `talent/v2.js` awaits authority context; `api/talents.js` forwards only the account ID; the gateway then awaits `readVenues(app.db, ...)`. PGlite serializes the global read behind the still-open transaction. The real caller cannot commit because it is waiting for that read.

One concrete proposal is to pass `{q}` through the talent authority adapter and use it only for the new gateway venue key. The gateway default stays `app.db`. The two talent/API changes are outside WRITE_SET, so this patch is **not applied** and is **not a validated fix**. It is retained as `talent-transaction-handoff.patch` for the next authorized job. Warming all role contexts before the transaction is another caller-side design option.

```diff
--- a/server/src/game/talent/v2.js
+++ b/server/src/game/talent/v2.js
@@ -146,7 +146,7 @@
   const definition=roleDefinitions.find(row=>row.id===instance?.definition_id);
   const jobId=ROLE_JOBS[definition?.id],job=tables.jobs.rows.find(row=>row.id===jobId);
   if(!definition?.wage||!job)return zero;
-  const context=await authority?.context?.(id);
+  const context=await authority?.context?.(id,{q});
   if(!context||context.canPlay!==true||context.dailyLimitReached===true)return zero;
   const at=now(),account=await q.one('SELECT created_at FROM accounts WHERE id=$1',[id]);
   if(!account)return zero;
--- a/server/src/api/talents.js
+++ b/server/src/api/talents.js
@@ -68,7 +68,7 @@
   }
  },identity:{async canView(viewer,id){return uuid(id)&&!await app.db.one('SELECT 1 FROM social_blocks WHERE (account_id=$1 AND target_id=$2) OR (account_id=$2 AND target_id=$1)',[viewer,id]);}}});
  const bridge=createTalentBridge({db:app.db,talents,publish:event=>app.bus.emit(event.name,event),...(enabled?{
-  v2,payWork:createRoleWage({economy:v2.economy,tables:v2.tables,ledger,authority:{context:id=>app.has('quest3Authority')?app.get('quest3Authority').context(id):null}}),
+  v2,payWork:createRoleWage({economy:v2.economy,tables:v2.tables,ledger,authority:{context:(id,options)=>app.has('quest3Authority')?app.get('quest3Authority').context(id,options):null}}),
   afterAppend:(...args)=>talentV2.afterAppend(...args)
  }:{})});
  if(enabled){
--- a/server/src/game/gateway.js
+++ b/server/src/game/gateway.js
@@ -105,7 +105,7 @@
         cameraYaw: facts.cameraYaw,
         vehicle: s.entity.mode, orders: facts.orders, pickups: facts.pickups,
         nextCheckpoint: facts.nextCheckpoint, dialogueNode: facts.dialogueNode,
-        venues: await (await import('./v2/venues.js')).readVenues(app.db, accountId),
+        venues: await (await import('./v2/venues.js')).readVenues(arguments[1]?.q ?? app.db, accountId),
         questSupported: q => world?.supportsQuest?.(q) === true,
         features: { QUEST3_ENABLED: true, QUEST3_XE2_BIKE_SEAT_READY: config.quest3?.xe2BikeSeatReady === true,
           QUEST3_XE2_CAR_SEAT_READY: config.quest3?.xe2CarSeatReady === true, QUEST3_DOSON_READY: config.quest3?.dosonReady === true },
```

## NX168 (2026-11-12)

Append-ready lesson for the read-only knowledge book: venue eligibility must come from durable ownership, not wallet size, an offer, open status or an integration-supplied context override. `venues/1` joins SHOP_TYPE_META with jobs_food.shopJobs, filters by ownable job kind, and excludes welding. Online rank facts read ownership through their existing transaction; live request contexts use the one-key gateway hook. Solo reads raw keys in the existing shared store; the I1 jobs adapter resolves the story reader's existing ownership snapshot with its prepared tables, preserving one durable read pass without changing boot. Migration 223 has only partial front/stall account indexes: use the immutable portable-cart primary-key namespace to keep the hot ownership read indexed. An authority context that performs database I/O must receive the caller transaction, or be warmed before opening it. Awaiting the global PGlite queue from inside that transaction deadlocks the talent wage path; the dedicated bridge regression reproduces this blocker. Regression and query-plan evidence are in the NX168 report and job output.

STATUS: NO-GO: talent wage context requires read-only caller changes; the final selector timed out before its footer.
