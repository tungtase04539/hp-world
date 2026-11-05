# G12 — NPC80 contract preflight (2026-11-05)

G12 stopped at mandatory Step 0. The base has the NPC schema, 80-row ID mapping, relationship thresholds, flag accessors and SoloStore, but **no server feature registration/discovery hook that loads a new G12 module without editing a denylisted file**. No gameplay implementation, migration, generated placement data or G12 test was created. This report and one appended KNOWLEDGE section contain verified preflight findings only.

## Base and inputs

Actual `git log -1 --oneline`: `cd80d1e base`.
Full base commit: `cd80d1eed5dd9e178bef4953e7ae2920ced6d6df`.
The initial working tree was clean. This box exposes only `refs/heads/main`; the upstream `noibo` name and `505c05f9` ancestry are not supplied. No replacement ref was invented.

```text
$ git rev-parse --verify noibo
fatal: Needed a single revision
exit=128

$ git diff --name-status noibo
fatal: ambiguous argument 'noibo': unknown revision or path not in the working tree.
exit=128
```

Evidence: `/work/evidence/g12/base_commit.txt`, `base_refs.txt`, `status_initial.txt`, `refs_initial.txt`. The missing local ref limits that exact comparison; it is separate from the verified missing runtime hook.

Read the supplied primer first, then the full `docs/v2/CONTRACTS.md`, actual G0/G0b modules and tables, CLAUDE.md, relevant KNOWLEDGE sections, BUILD_PLAN §0/G0/G12, GDD §9/§15/§19.1–19.3, and owner decisions including Q1–Q12/N1–N3. Contracts were checked against source, not inferred from earlier reports.

## Exact contracts checked

| Requirement | Actual contract on this base | Finding |
|---|---|---|
| Shared clock | `GAME_DAY_S`, `V2_CLOCK_EPOCH_MS`, `gameTime(nowMs)`, `gameHourFloat(nowMs)`, `vnDay(nowMs)` in `js/shared/v2/clock.js` | Present; day length 7175 s |
| NPC record and validator | `Npc` typedef, `validateNpc(row)`, `fromInterimNpc(profile)`, `scheduleBlockAt(npc,hour)` in `js/shared/v2/npc.js` | Present; semantic `homeAnchor`/`workAnchor`, `lookKitId:null` placeholder |
| NPC IDs and mappings | `npcId(interimId)`, `validId('npc',id)`, `content/v2/npc_index.json.rows` with `row`, `interimId`, `legacyIds`, `legacyRefs` | Present for 80/80; canonical example is `npc.n01_linh`, not a newly shortened `npc.linh` |
| Job mapping | `INTERIM_JOB_IDS` in `npc.js`; `LEGACY_MAPS.jobs` in `ids.js` | Present; interim `huong_dan_vien → huong_dan`, `xe_tai_cang → xe_tai` |
| Relationship thresholds | `REL_LEVELS`, `relLevel(points)`, `relUnlocks(level)`, `relGain(state,event)` | Present; 0/20/60/140/260; kinds `talk`, `purchase`, `favour`, `gift`, `help` |
| Server flag | `register(app,opts={})`, `parseBool`; precedence `opts.enabled ?? app.config?.v2?.enabled ?? parseBool(process.env.V2_ENABLED)` | Present; only boolean true enables |
| Client flag | `isV2Enabled({search,buildFlag})`, `init(gameCtx)`, `getV2Enabled()`, `createV2Registry()` | Present; G0b bootstrap at `js/main.js:903` |
| Server feature loading | A default-startup G0 hook that discovers/imports a new feature and awaits its exported `register(app)` after resolving the flag | **Missing; Step 0 stop condition** |
| Bus | `BUS_EVENTS`, `validateBusEvent`, `createV2Bus`, `v2bus`, `bindV2Bus`, `createV2Push`, `createAppV2Send` | Present; catalog has exact payload keys, not arbitrary event names |
| Solo storage | `SoloStore {get(key),set(key,value),tx(fn)}`, `assertSoloStore` in `index.js`; `createMemorySoloStore()` in harness | Present; synchronous transaction and rollback checked |
| Phone declaration | `V2_APPS` row `id:'npc-contacts'`, `module:'js/phone/npc_contacts.js'`, owner G12 | Present; future module follows named `mount` or default mount convention |
| Migration ownership | CONTRACTS reserved map: `227 G12` | Present; migration 227 not added |

APIs above were used only by the external audit, `/work/evidence/g12/contract_audit.mjs`. No G0 contract was edited or replaced.

## Missing contract and why existing registration is insufficient

Needed shape: **default server startup must invoke a new G12 module's `register(app)` through a G0-owned extension point, after the resolved v2 flag is true, with zero routes/subscribers/timers while disabled and lifecycle cleanup on stop.** There is no such loader/catalog/callback contract in this base. This is an absent invocation path, not an absent function named `register`.

Verified source locations:

- `server/src/game/v2/registry.js:1–16` imports only `./bus.js` and `./push.js`; its exports are exactly `parseBool` and `register`. Enabled registration binds the bus, installs push, provides `v2bus` and installs `onStop`. There is no feature import, module catalog or registration callback.
- `server/src/main.js:74` freezes the fixed 48-entry `FEATURES` array. Its last entry at line 122 is the existing registry. The loop at lines 251–253 invokes only modules already in this array. Neither new G12 file is imported.
- `server/CONTRACT.md:8` explicitly describes fixed registration. `startServer({features})` at `server/src/main.js:138` allows explicit test/host composition, but no allowed G12 file is called by default startup to supply that option. Using a custom test list would not make the shipped routes live.
- `app.provide/get` registers runtime services after a module is invoked; it does not import undiscovered modules. Bus subscription likewise cannot bootstrap an unimported module.

The audit invoked the actual registry with a recording app, with the environment unset:

| Resolved config | App calls | HTTP routes | v2 subscriptions | After stop |
|---|---|---:|---:|---:|
| unset | none | 0 | 0 | 0 |
| false | none | 0 | 0 | 0 |
| true | `provide:v2bus`, `onStop` | 0 | 17 existing push subscribers | 0 |

Evidence: `contract_audit.json`, `contract_audit.txt`, `registration_sources.txt`. No G12 subscriber was installed. Calling an unregistered G12 module only from tests, adding import side effects, editing `main.js`, or editing the registry would not meet this task's boundary. The mandatory stop rule applies before items 1–6.

## Converter findings for G13a/G0

**Existing G0 conversion preflight: 80/80 clean. This is not a delivered G12 converter.** All 80 source profiles were loaded and passed through the existing `fromInterimNpc` and `validateNpc`. All index joins matched by row and exact `npcId(profile.id)`, with 10 NPCs per K1–K8. All 23 kept rows retained their index `legacyIds`/`legacyRefs`; there were **zero disagreements** between the index mapping and G0's interpretation of `legacyHint`, zero unknown job links, and zero conversion failures.

All schedules passed G0's exact 0–24 coverage check. No schedule was filled or rewritten. The G12 boundary that excludes `lines`/`relLines`/`giftLines` from runtime records was not implemented; existing G0 conversion retains them. `legacyRefs.kind:'voice_role'` entries must remain distinguishable from NPC entity aliases.

Evidence: `npc_rows.json` records all 80 joins, canonical IDs, kept aliases and schedule block counts; `contract_audit.json` contains totals and findings. `node tools/v2/gen_npc_index.mjs --check` reported:

```text
NPC index: 80/80, deterministic output matches
```

## Optional integration findings

These do not cause the mandatory stop; the task supplies fallbacks or reporting rules.

- `places.json` has 8 zones and 3 special places, all without physical positions; cart hotspots and interiors are empty. Future anchor generation can use the task's landmark/zone fallback. No generated anchors or paths exist from this run.
- `events.json` has 12 types, empty positions and variants. `BUS_EVENTS` has `v2.street.start/end` but no verified NPC-help completion kind, and no favour-completion kind. Start/end are not evidence for +8. Do not invent a kind or award points from these lifecycle events.
- `v2.shop.sale` has `accountId,shopId,receiptId,quality,amount`; `v2.legacy.economy.purchase` has `accountId,itemId,amount,requestId`. Neither supplies `npcId`; trusted purchase-to-NPC attribution needs a documented mapping. `v2.relationship.gain` is an output invalidation, not input evidence for another award. No bus kind was consumed in this run.
- CONTRACTS provides economic payment/ledger rules but no owned-gift-item consumption interface. Future G12 gift handling must answer `GIFT_UNAVAILABLE` under the stated fallback until that interface exists; no inventory was built.
- `content/v2/side/` exists (42 JSON files including supporting files). Story links were not converted or assigned; G18 remains responsible for playing scenes.

## Relationship cap test table

No G12 reducer, server authority or solo adapter was created, so these are required continuation cases, not pass claims. The existing v2 suite's G0 relationship tests passed, but they do not establish G12 adapter parity or proximity validation.

| G12 acceptance case | This run |
|---|---|
| Thresholds 0/20/60/140/260 | Existing `REL_LEVELS` asserted in audit |
| Talk +2 once per game day | G12 test not created |
| Purchase +1, maximum 3 per game day | G12 test not created |
| Liked gift +6 once per VN calendar day | G12 test not created; consumption contract absent |
| Independent game-day/VN-day resets and old retries | G12 test not created |
| Favour +10; street help +8 | G12 test not created; completion bus inputs missing |
| No decay, nonnegative points, 5% discount from Quen | G12 test not created |
| Server/solo identical script; 3.9 m accept/4.1 m reject; sleep refusal | G12 test not created |

## Tests, base failures and unchanged behavior

Node: `v24.21.0`. On the untouched code tree, before writing this report:

```sh
node /work/evidence/g12/contract_audit.mjs
node tools/v2/gen_npc_index.mjs --check
timeout 240 node --test tests/v2/*.test.mjs
```

Audit and index check exited 0. The complete existing v2 suite exited 1 after 15.75 s: **113 tests, 112 pass, 1 fail, 0 skipped/cancelled/todo**. Both existing migration-220 schema tests passed. The inherited failure is:

```text
test at tests/v2/contracts.test.mjs:35:1
✖ shared modules stay pure, frozen exports and no live imports
  Error: EISDIR: illegal operation on a directory, read
      at TestContext.<anonymous> (file:///work/repo/tests/v2/contracts.test.mjs:37:21)
    code: 'EISDIR'
```

That test calls `readFileSync` on every direct entry of `js/shared/v2/`; the base already contains the `story/` directory. The test is denylisted and was not edited. No new failure was introduced by G12: production code, content and tests are byte-identical to the supplied base. Evidence: `tests_v2_base.txt`, `tests_v2_base.exit`, `npc_index_check.txt`, `final_scope.json`.

`node tools/ci_brand_grep.mjs` exited 0: **0 hits, 77 allowed, 0 stale**. Evidence: `brand_grep.txt`, `brand_grep.exit`. `git diff --check` also passed.

Base failure lines for `g12_convert`, `g12_schedule`, `g12_rel`, `g12_server`, `g12_flag_off`, `g12_talk`: **not applicable; none was created because the task explicitly stops before implementation when a required contract is missing.** The external audit is not a substitute for these deliverables.

Flag-off proof is limited to a documentation-only diff plus the actual disabled-registry probe above. `js/npcs.js`, `js/npc_talk.js`, quest validation, `NPC_DATA`, NPC4 and all other runtime files were untouched. No G12 fixed-input comparison test or browser comparison was claimed.

Full root client suite and full server suite were **not started**: items 1–3 were not reached. There is no new/inherited classification for those unrun suites. No alternate base worktree was created because the requested `noibo` ref is absent and Step 0 already requires stopping. The existing v2 failure was captured directly on the initial clean tree instead.

## Placement and browser acceptance not reached

| Required result | This run |
|---|---|
| Generated anchors: counts per rule/zone; rule-3 replacement list | Not generated; no placement claimed |
| Generated paths ≤600 KB, two-run hashes, commuting speed exceptions | Not generated; no speed or hash claim |
| Schedule gap fills | None applied; existing G0 schedules all validate |
| Legacy re-point map and live reference scan | Not implemented; no new aliases chosen |
| `diag.mjs` / `waterbfs.mjs` | Not run; no client/world code changed |
| T3/T1, K1/K3, 08/21 screenshot matrix and flag-off frame | Not run; 0 Chromium boots |
| Screenshot tier/GPU/named-mesh budget/error table | No frames; all measurements unavailable |

No FPS, GPU performance or rendering acceptance is asserted. The future named-mesh cap remains `npc4Budget(tier).near + .mid` (8/24/48/80 for tiers 0/1/2/3); all 80 schedules must remain data, with named meshes charged against the crowd budget. This run does not implement that policy.

## Proposals, not owner numbers

The task's proposals remain unimplemented: neutral gift +1, disliked gift 0; talk periods 04–06/06–11/11–13/13–18/18–22/22–04; walk 1.3 m/s and transport-role ride 6 m/s; absent a G0 rotation rule, choose shift rotation by gameDay modulo shift count. G0 already proposes disliked gift 0 with consumption of the daily gift slot. No proposal was promoted to an owner decision or used to change data.

## Hooks for a G0 follow-up

1. Supply and document the missing server feature-loading contract. A concrete G12-only invocation needed **inside the existing enabled registry lifecycle, after bus provision**, is:

   ```js
   await (await import('../../api/npc.js')).register(app);
   ```

   This is a requested hook, not a change made here. Future `api/npc.register(app)` can compose `game/npc_rel` before registering its routes. G0 may supply a documented feature catalog instead, provided default startup actually invokes it, disabled mode stays inert, and stop/failure cleanup is defined. The integration file is denylisted for G12, so this run cannot add the line.

2. The G0 owner must repair the existing purity-scan directory handling in `tests/v2/contracts.test.mjs:36–37` while retaining coverage of pure submodules. Adding the authorized `npc80/` subfolder would otherwise encounter the same inherited issue as `story/`.
3. Bound `tests/v2/migration_220.test.mjs:18–21` to the migrations through 220 for its 220-specific assertions, retaining its prefix/FK/RLS/cascade checks. It currently runs all migrations and asserts `current===220` and exactly two v2 tables. Adding the required 227 would make those assertions fail. No migration or test was changed here.
4. Separately document trusted NPC purchase attribution and favour/street-help completion payloads; retain the specified gift fallback until an atomic item-consumption contract is supplied.

## Scope and continuation

Actual changes relative to the supplied base (`git diff --name-status cd80d1e`, including the staged report):

```text
M	KNOWLEDGE.md
A	docs/G12_REPORT.md
```

The requested `git diff --name-status noibo` cannot run in this snapshot; its exact failure is recorded above and in `base_refs.txt`. All production/content/test files were checked for unchanged Git blob identity. No dependency, asset, generated table, symlink, G0 file or denylisted file was modified. The only existing-file edit is the single G12 section appended at the end of KNOWLEDGE.md.

BUILD_PLAN write-list extension for `js/shared/v2/npc80/{convert,rel}.js`: **not exercised**; neither file nor directory was created.

Continuation after a G0 follow-up and usable baseline ref: implement all six G12 items, including every listed new runtime/test/generated file, converter text boundary, safe road anchors/paths, migration 227, online/solo authority, flag-gated client/contacts/talk, base-failing tests, full suite comparison, diagnostics and the screenshot matrix. Only the Step 0 audit and its evidence are complete.

STATUS: NO-GO: missing contract server v2 feature loading/registration for new register(app) modules
