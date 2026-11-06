# G2 — jobs4 (2026-11-06)

Base: `ec00a9188cd0ef41d4178be443076747707ec4e8`. Repo clone has no `noibo` ref. Work is additive and committed in item groups; no push, dependency installation, assets or browser run.

## Contracts used

- `js/shared/v2/econ.js`: `rankOf`, `ruleFunction`, `freezeData`, `ruleError`, `shiftPay`, `jobXp`, `dailyCap`, `u18Boost`, `talentXpMul`, `clampQuality`, `groupMoneyBonus`.
- `js/shared/v2/jobs_api.js`: `definePlugin`, `scoreLog` (all generic reaction, order, minimum duration and jitter checks).
- `js/shared/v2/clock.js`: `gameTime`, `vnDay`. Offer, plugin context and acceptance use the v2 clock; never the gateway's old `gameHour`.
- `js/shared/v2/ids.js`: `validId`, `LEGACY_MAPS`.
- `js/shared/v2/index.js`: `assertSoloStore`.
- Existing shared exports: `js/shared/jobs3.js` `jobLevel`, `JOB_XP_THRESHOLDS`; `js/shared/safety.js` `isMinor`.
- Server: `server/src/game/quest3_store.js` `ledger`; `server/src/game/v2/registry.js` `parseBool`; `server/src/game/v2/bus.js` `v2bus`.
- Client: `js/v2/registry.js` `getV2Enabled`.
- Test-only G0 imports: `js/shared/v2/clock.js` `GAME_DAY_S`, `V2_CLOCK_EPOCH_MS`, `realMsUntilGameHour`; `js/shared/v2/needs.js` `effects`; `js/shared/v2/bus_events.js` `validateBusEvent`; `server/src/game/v2/bus.js` `createV2Bus`; `server/src/game/v2/registry.js` `register` through the `v2registry` namespace.
- G0 harness/fixtures: `tests/v2/harness.mjs` `loadTables`, `seededRandom`, `createMemorySoloStore`; `tests/v2/fixtures/dummy_plugin.mjs` `dummyPlugin`, `goodEvents`. Tests also use the existing migration runner, PGlite factory and full server composition.

## Contract gaps for a G0 follow-up

- No documented authoritative device lookup. `authority.deviceIdOf(accountId)` is an optional **trusted host injection**, never an HTTP input. Production registration supplies none, so unknown devices never count toward money bonus. `authority.sessionOf` lazily wraps the existing social service for party presence.
- No solo wallet key in CONTRACTS. Earnings accumulate in `v2.jobs4.pendingWallet`; the existing G20 bridge (`js/v2/solo/migrate.js`) already drains this numeric entitlement into its single wallet. Solo daily history currently includes its own jobs4 receipts; integration of other solo daily-cap sources belongs to that shared ledger handoff.
- No authoritative origin lookup in CONTRACTS: origin XP bonus is false.
- No venue lookup in CONTRACTS: `ctx.venues` is a trusted adapter input; live gateway provides none. Owner rank fails closed until the owning venue packages supply it.
- G0 `definePlugin` requires string roles. Optional `plugin.roleShares[role]` carries nonnegative weights; absent weights equal one, normalised to mean one. No G0 schema was changed.
- G0's unchanged dummy uses top-level `value`. `normalizeLog` projects only the documented envelope and drops unknown keys; host and runner validate original event bytes but preserve original scorer fields when calling `scoreLog`. This keeps existing plugins unchanged.
- The current public network object exposes feature-specific authenticated methods, but no reusable public jobs4/header method. Client accepts an injected authenticated `transport` or `authHeaders` from I1; it never creates a second auth session or reads tokens from storage. With no injected integration it shows an unavailable state.

## Implementation and handoff

- Migration 221 adds only `v2_jobs4_task`, `v2_jobs4_group`, `v2_jobs4_group_member`, `v2_job_xp`. Account FKs cascade; RLS enabled. Account locks come before task/group locks, sorted by account ID for groups. PGlite checks transactions and idempotency; it does not certify PostgreSQL lock scheduling.
- One live offer/account/job and one accepted task/account are also database unique constraints. Accept checks unexpired jobs3 contracts without writing them. Seeds originate on server. Finish duration is server time, bounded by the job row maximum and optional task maximum in seconds (`maxDurationS`) or milliseconds (`maxDurationMs`). Log gaps include start/end gaps.
- Daily history uses frozen copies of both contract lines, sums positive jobs3/jobs4/counter/street-task receipts within the full VN calendar interval. Jobs3 worked minutes are deliberately excluded; G21 retires jobs3. The daily cap is the inherited **soft** cap, not a hard zero-pay cutoff.
- Accepted tasks persist trusted played minutes at start. G0 `jobXp` receives that starting counter, including a first-30-minute boundary inside a shift; verified intervals crossing VN midnight are split before one final XP floor. Money is unchanged. `u18_active` means some verified interval qualifies; G19 can use the durable interval/counter facts for its own partial talent boost.
- Plugin prerequisite refusals remain unavailable rows with their original code; they never persist error objects as payable tasks or prevent other jobs being offered. Runner refuses early completion without freezing recording, preserves exact requests on network retry, and rejects uncloneable events.
- Invalid/AFK shifts are recorded done with zero money and XP. AFK threshold comes from the economy table, and wage is delegated to G0. XP is floored once per settled shift for the integer XP column.
- Completion emits exactly `accountId, shiftId, jobId, quality, valid, amount` after commit, once per valid new receipt. Subscribers/emit exceptions never roll back payment. Delivery is best effort; G19 can recover durable facts from the task row.
- G19 columns on `v2_jobs4_task`: `from_ms`, `to_ms`, `active_seconds`, `job_xp`, `talent_xp_mul`, `u18_active`, `group_id`, `played_minutes_start`; `task_id` identifies the shift. Raw group evaluation/context are retained in `evaluation` and `settlement_context`. No talent bridge call.
- Group finish stores a member's verified submission and returns pending until all real roles submit. The last submission settles all members in one transaction. At 20 minutes, a finish or lazy offers/state/accept read settles submitted work, marks absent members invalid (`group_timeout`), and releases slots. NPCs have no task/ledger row. Shared quality averages only valid members. Role share scales the G0 rate before its final floor/decay/soft cap. Unknown self gets no bonus, matching G0.
- `seedLegacyXpSql(q, accountId, jobId, tables, nowMs)` is exported from server index for G21; caller must hold the account lock. `ON CONFLICT DO NOTHING` copies mapped legacy XP once; all later increments stay in v2.
- Client/solo factory, runner, models and feature adapter use the required direct export declarations. Imports create no timers/routes. The enabled phone mount owns and disposes its timer and plugin UI. Mini-game mounting is an optional plugin `mount(options)` extension; I1 supplies the actual G3–G6 UI adapters.

## Differences and precedence

- BUILD_PLAN's jobs3 XP reuse and talent bridge call are superseded by this task: new XP table and post-commit bus event.
- Item 3.7 says groupId on the event, but the revision and item 3.6 require exactly six fields. The catalog wins; groupId lives on the durable task.
- GDD/BUILD_PLAN rounded 7200s/day yields to owner N1 and the actual G0 clock (7175s).
- String-only plugin roles and dummy top-level evidence follow the actual G0 interface, with the compatibility treatment above.
- GDD says NPC-filled roles have no group bonus. The explicit task/G0 interpretation counts only verified real devices: two real members may still earn their group bonus while other roles are NPCs. NPCs themselves never count or receive money.
- BUILD_PLAN's general world/browser QA rule yields to this task's acceptance item 4: no default-path import changes, static/flag proofs, and no Chromium run. Accepted-task/group resolution expires after 20 real minutes as a G2 operational timeout; offer lifetime remains the required 10 minutes.
- Acceptance says all unchanged G0 tests pass, while two existing test boundaries explicitly disallow mandatory G2 additions: `tests/v2/migration_220.test.mjs` pins the full v2 table list, and `server/test/v2_features.test.js` asserts enabled discovery adds no routes. These tests are read-only. The migration checks already fail on base because five G11 tables exist; G2 adds four more tables to that mismatch. The empty-feature route assertion passes on base and is a new failure on G2. Both need an owning-package update; G2 does not hide or bypass them.

- The Provides patterns use PCRE noncapturing groups `(?:...)`, which `git grep -E` in this Linux box rejects as `Invalid preceding regular expression`. The exact patterns pass with `git grep -P`; one separate `git grep -n -E` per pattern also passes with equivalent capturing groups. No required export name or signature was changed.

## Verification

Evidence is in `/work/evidence/g2/` (scripts, commands, full logs and comparisons). The initial background suites started after API/feature registration, as requested. After review fixes were committed, both complete suites were launched again against production commit `591e67f234d683687362e4533859ef03c6536df7`; subsequent repository changes are report/knowledge only. `final_run.json` records commands and start time. Results below count tests, not assertions; skipped/TODO cases are not passes.

| Suite | Total / pass / fail / skip / TODO | Evidence |
|---|---|---|
| G2 shared / client / solo | 19 / 19 / 0 / 0 / 0 | review_green_client.txt |
| G2 server core / groups / flags | 22 / 22 / 0 / 0 / 0 | server_new_final.txt |
| Whole client | 2160 / 2045 / 9 / 105 / 1 | tests_final.txt |
| Whole v2 | 729 / 703 / 19 / 7 / 0 | v2_final.txt |
| G0 + needs/fleet + jobs3 + all talent | 65 / 64 / 1 / 0 / 0 | compat_final.txt |
| Whole server | 1591 / 1572 / 3 / 16 / 0 | server_final.txt |
| Failing server files on untouched base | 15 / 13 / 2 / 0 / 0 | base_server_final.txt |

Exact main commands:

```sh
node --test tests/v2/*.test.mjs
cd server && node --test --test-concurrency=1 test/jobs4_*.test.js
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs
cd server && npm test
```

The explicit compatibility batch runs `test/v2_features.test.js test/v2_g0b_hooks.test.js test/needs_v2.test.js test/fleet_v2_tier.test.js test/jobs3.test.js test/talent*.test.js` serially. Its 64 passes include every jobs3/talent test and the runtime G0b, needs and fleet checks. The sole failure is the enabled-empty-feature assertion. Baseline `test/v2_features.test.js test/jobs3.test.js test/talent*.test.js` has 46/46 passes. `tests/v2/server_registry.test.mjs`, `g0c_features.test.mjs` and `g0c_shop_lots.test.mjs` pass unchanged inside the whole-v2 run.

- Eight concurrent finishes return one original receipt and 7 identical stored results with `replay:true`; exactly one `job4:<taskId>` ledger row, one XP increment and one valid completion event. Invalid/AFK tasks and replays emit none. An emitting/subscribing exception cannot undo committed pay.
- At dummy quality 1.25 for four minutes, adult and U18 money are exactly equal. XP floors once: adult 12, eligible U18 18; after played minute 30 both receive 12. A shift starting at played minute 27 and finishing at 31 receives 17 XP. A shift from 23:58 to 00:02 VN time, with 58 previously played minutes, receives 15 XP. The daily-limit check still blocks accept and finish.
- Cap history includes positive `job_wage`, `job4_wage`, `shop4_counter` and only `quest:<accountId>:v2vp.%` quest receipts. Other quests, negative rows and yesterday are excluded. Contract text equality, the 18-case worked-minutes × earned × AFK grid, and the 72-hour −1 ms / exact-boundary cases pass. Cap values and all wage math come from G0; the cap is soft.
- Migration 221 applies to fresh PGlite, its checksum equals the file hash, and the second migration run applies nothing. Legacy shipper XP 2300 seeds giao_hang level 6 once; jobs3 XP is unchanged. Musician rank stays capped and sea work stays unavailable by default.
- Additional existing-plugin smoke: 34 unchanged fixture logs for `boc_xep`, `tho_han` and `nghe_si` produce the same validity and quality through G0 replay and the jobs4 host (`plugin_compat.mjs`, `plugin_compat.json`). Late submission is capped by `maxDurationS` or `maxDurationMs` as well as the job table; red/green evidence is retained.
- Client runner sends exactly `{taskId,reqId,events}`. Both disabled env states retain HTTP 404, the same route/admin/timer snapshots, and zero app calls in direct disabled registration. Enabled full discovery installs all 7 routes (unauthenticated requests receive 401); stop leaves `v2bus.size() === 0`.
- `node tools/economy_sim_v2.mjs` exits 0 on base and final. Tracked outputs are unchanged (`sim_base.txt`, `sim_final.txt`, `status_after_sim.txt`). No table was edited.
- Changed-file brand scan: 28 files / 0 hits. Full `node tools/ci_brand_grep.mjs` has one pre-existing hit in `js/gfx/profile.js`; full output is byte-identical on base and final (`brand_base.txt`, `brand_full.txt`).
- No new client file enters the flag-off game path. Existing import sites and the external jobs4 grep below are identical to base; real server disabled snapshots match. Per this task's acceptance item 4, `tools/diag.mjs`, `tools/waterbfs.mjs` and Chromium screenshots are not needed for this isolated path. No rendering or performance result is claimed.

### Group results

| Distinct known verified real devices | Money bonus |
|---:|---:|
| 1 | 0% |
| 2 | 10% |
| 3 | 15% |
| 4 | 20% |
| 5 | 20% |

Duplicate devices count once. Unknown self receives no bonus; unknown others do not count. Unfilled roles are NPCs with no task or payment. Party membership, same-channel presence and the inclusive 40 m boundary are tested. Shared quality excludes invalid members; role shares average 1; every member's cap/decay is applied independently. Concurrent final logs and missing-member timeout settle each member at most once.

### Red baseline for every new test file

The 7 final test files were temporarily copied into `/work/base`, run with `node --test --test-concurrency=1`, then removed in a `finally` block; base tracked code remained untouched and its final Git status is empty. Initial red-before-implementation output is also retained. Final failure lines:

```text
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/server/src/game/jobs4/index.js' imported from /work/base/server/test/jobs4_core.test.js
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/server/src/api/jobs4.js' imported from /work/base/server/test/jobs4_flag.test.js
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/server/src/game/jobs4/index.js' imported from /work/base/server/test/jobs4_groups.test.js
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/jobs4/runner.js' imported from /work/base/tests/v2/g2_client.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/shared/v2/jobs/host.js' imported from /work/base/tests/v2/g2_host.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/shared/v2/jobs/host.js' imported from /work/base/tests/v2/g2_purity.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/v2/solo/jobs4.js' imported from /work/base/tests/v2/g2_solo.test.mjs
```

### Full-suite comparisons

The nine client failures are reproduced by rerunning their files on untouched base (87 tests: 77 pass, 9 fail, 1 TODO). The nineteen v2 failures are likewise reproduced (25 tests: 6 pass, 19 fail). The schema mismatch's four additional G2 tables are disclosed above; matching failure names do not conceal that enlarged mismatch. Other failures include unavailable fixture/Git inputs, unresolved browser-only Three imports, and pre-existing layout/shader/content assertions.

### Client inherited failures

| File | Test |
|---|---|
| `tests/a9_trees.test.mjs` | J5 corridor sites, all placement records and total TIER 1 triangles retain the base contract |
| `tests/d5_brand.test.mjs` | all shipped VI/EN keys and text are complete and intact |
| `tests/e10_hermetic_census.test.mjs` | E10 every pinned Git, host or box input declares its environment contract |
| `tests/e15_vehicle_lamps.test.mjs` | E15 allowed shader statements are pinned; interfaces and texture reads equal base |
| `tests/e3b_buildings.test.mjs` | E3b A: toàn bộ hero keep có số phận, không còn mất không giải thích |
| `tests/gfx_capture_gate.test.mjs` | X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures |
| `tests/gfx_patch_audit.test.mjs` | X0a all static shader targets exist |
| `tests/j11_phone_fit.test.mjs` | every J11 CSS rule excludes the desktop HUD |
| `tests/j12b_spots.test.mjs` | two generator runs produce byte-identical checked-in outputs |

### V2 inherited failures

| File | Test |
|---|---|
| `tests/v2/g16a_catalog.test.mjs` | tests/v2/g16a_catalog.test.mjs |
| `tests/v2/g16b_content.test.mjs` | tests/v2/g16b_content.test.mjs |
| `tests/v2/g1_clock.test.mjs` | tests/v2/g1_clock.test.mjs |
| `tests/v2/g3a_props.test.mjs` | tests/v2/g3a_props.test.mjs |
| `tests/v2/g3b_mount.test.mjs` | tests/v2/g3b_mount.test.mjs |
| `tests/v2/g3b_props.test.mjs` | tests/v2/g3b_props.test.mjs |
| `tests/v2/g3c_layout.test.mjs` | G3c stage rectangles: portrait gauges, four bracket labels, predictor and controls never overlap |
| `tests/v2/g3d_mount.test.mjs` | tests/v2/g3d_mount.test.mjs |
| `tests/v2/g3e_mount.test.mjs` | tests/v2/g3e_mount.test.mjs |
| `tests/v2/g5a_frame.test.mjs` | G5a flag-off parity: existing runtime bytes, imports, vehicle creation and ride lifecycle equal archive root |
| `tests/v2/g5b_geometry.test.mjs` | tests/v2/g5b_geometry.test.mjs |
| `tests/v2/g5b_integration.test.mjs` | tests/v2/g5b_integration.test.mjs |
| `tests/v2/g5b_trailer.test.mjs` | tests/v2/g5b_trailer.test.mjs |
| `tests/v2/g5c_ride.test.mjs` | G5c flag-off regression: legacy vehicle constants, built geometry and one driving step deep-equal BASE |
| `tests/v2/g5f_geometry.test.mjs` | tests/v2/g5f_geometry.test.mjs |
| `tests/v2/g5f_isolation.test.mjs` | tests/v2/g5f_isolation.test.mjs |
| `tests/v2/g5f_resources.test.mjs` | tests/v2/g5f_resources.test.mjs |
| `tests/v2/migration_220.test.mjs` | migration 220: public, twice, prefix isolation, origins, constraints, cascade and RLS |
| `tests/v2/migration_220.test.mjs` | migration 220: game, twice, prefix isolation, origins, constraints, cascade and RLS |

### Server comparison

| Server failure | Base classification |
|---|---|
| `server/test/f2_anticheat_port.test.js`: F2: OPS1 catalog stays byte-identical and unknown kinds fold to ops | Inherited: same failing test on base |
| `server/test/ops_netprobe.test.js`: /probe answers PING, closes on anything else, enforces the per-socket limits | Inherited: same failing test on base |
| `server/test/v2_features.test.js`: G0c shipped feature directory adds no routes to the full enabled server | NEW: passes on base |

## Scope and exports

`scope_audit.json` verifies all 28 paths, additions only except an append to KNOWLEDGE, no symlinks, exactly one new file under `server/src/game/v2/`, and a clean `git diff --check`. `git diff --name-status ec00a9188cd0ef41d4178be443076747707ec4e8`:

```text
M	KNOWLEDGE.md
A	css/v2/jobs4.css
A	docs/G2_REPORT.md
A	js/jobs4/board.js
A	js/jobs4/hud.js
A	js/jobs4/index.js
A	js/jobs4/runner.js
A	js/phone/jobs4.js
A	js/shared/v2/jobs/host.js
A	js/shared/v2/jobs/rank.js
A	js/shared/v2/jobs/score_util.js
A	js/v2/solo/jobs4.js
A	server/src/api/jobs4.js
A	server/src/db/migrations/221_jobs4.sql
A	server/src/game/jobs4/groups.js
A	server/src/game/jobs4/index.js
A	server/src/game/jobs4/offers.js
A	server/src/game/jobs4/pay.js
A	server/src/game/jobs4/task.js
A	server/src/game/jobs4/verify.js
A	server/src/game/v2/features/jobs4.js
A	server/test/jobs4_core.test.js
A	server/test/jobs4_flag.test.js
A	server/test/jobs4_groups.test.js
A	tests/v2/g2_client.test.mjs
A	tests/v2/g2_host.test.mjs
A	tests/v2/g2_purity.test.mjs
A	tests/v2/g2_solo.test.mjs

```

All 22 Contract-gate REQUIRES pass against the recorded base (`requires_base_final.txt`). All 19 Provides probes pass; exact PCRE and equivalent portable ERE commands are recorded in `contract_audit.json`, `provides_literal.txt` and `provides_final.txt`. Portable `git grep -n -E` output, one command per probe:

```text
js/shared/v2/jobs/host.js:11:export const createJobHost = Object.freeze(({tables, plugins = []} = {}) => {
js/shared/v2/jobs/host.js:55:export const settle = ruleFunction((tables, {evaluation, rank, jobId, modifiers = [], groupRealPlayers = 1,
js/shared/v2/jobs/score_util.js:14:export const normalizeLog = ruleFunction((events, limits = {}) => {
js/shared/v2/jobs/score_util.js:34:export const eventsHash = ruleFunction(events => {
js/shared/v2/jobs/rank.js:8:export const jobRankState = ruleFunction((tables, {xp = 0, hasVenue = false, jobId} = {}) => {
js/shared/v2/jobs/rank.js:17:export const shiftModifiers = ruleFunction((tables, {jobId, gameHour, weather} = {}) => {
js/shared/v2/jobs/rank.js:27:export const shiftWindowOpen = ruleFunction((tables, {jobId, rank, gameHour} = {}) => {
server/src/game/jobs4/index.js:14:export function createJobs4({db, tables, plugins = [], authority = {}, playtime = {}, bus, now = Date.now, flags = {}} = {}) {
server/src/game/jobs4/index.js:11:export async function seedLegacyXpSql(q, accountId, jobId, tables, nowMs) {
server/src/api/jobs4.js:9:export async function register(app, opts = {}) {
server/src/game/v2/features/jobs4.js:3:export async function register(app, ctx) { await registerJobs4(app, { enabled: true, bus: ctx.bus }); }
js/v2/solo/jobs4.js:16:export const createSoloJobs4 = Object.freeze(({store, tables, plugins = [], now, rng, onEvent, flags = {}} = {}) => {
js/jobs4/runner.js:4:export function createRunner({host, plugin, transport, clock, limits = logLimits(), onResult = () => {}} = {}) {
server/src/db/migrations/221_jobs4.sql:65:CREATE TABLE v2_job_xp (
server/src/db/migrations/221_jobs4.sql:14:CREATE TABLE v2_jobs4_task (
server/src/db/migrations/221_jobs4.sql:52:CREATE INDEX v2_jobs4_task_account_status ON v2_jobs4_task(account_id,status);
server/src/db/migrations/221_jobs4.sql:53:CREATE INDEX v2_jobs4_task_history ON v2_jobs4_task(account_id,job_id,finished_at);
server/src/db/migrations/221_jobs4.sql:54:CREATE UNIQUE INDEX v2_jobs4_task_live ON v2_jobs4_task(account_id,job_id) WHERE status IN ('offered','accepted');
server/src/db/migrations/221_jobs4.sql:55:CREATE UNIQUE INDEX v2_jobs4_task_accepted ON v2_jobs4_task(account_id) WHERE status='accepted';
server/src/db/migrations/221_jobs4.sql:75:ALTER TABLE v2_jobs4_task ENABLE ROW LEVEL SECURITY;
server/src/db/migrations/221_jobs4.sql:2:CREATE TABLE v2_jobs4_group (
server/src/db/migrations/221_jobs4.sql:21:  group_id uuid REFERENCES v2_jobs4_group(id) ON DELETE SET NULL,
server/src/db/migrations/221_jobs4.sql:57:  group_id uuid NOT NULL REFERENCES v2_jobs4_group(id) ON DELETE CASCADE,
server/src/db/migrations/221_jobs4.sql:74:ALTER TABLE v2_jobs4_group ENABLE ROW LEVEL SECURITY;
server/src/db/migrations/221_jobs4.sql:56:CREATE TABLE v2_jobs4_group_member (
server/src/db/migrations/221_jobs4.sql:76:ALTER TABLE v2_jobs4_group_member ENABLE ROW LEVEL SECURITY;
server/src/db/migrations/221_jobs4.sql:28:  events_hash text,
server/src/db/migrations/221_jobs4.sql:21:  group_id uuid REFERENCES v2_jobs4_group(id) ON DELETE SET NULL,
server/src/db/migrations/221_jobs4.sql:57:  group_id uuid NOT NULL REFERENCES v2_jobs4_group(id) ON DELETE CASCADE,
server/src/db/migrations/221_jobs4.sql:62:  PRIMARY KEY (group_id,account_id),
server/src/db/migrations/221_jobs4.sql:63:  UNIQUE (group_id,role)

```

The requested external-reference grep, with exactly the task's exclusions, yields 73 lines byte-identical to base (`jobs4_external_grep.txt` / `jobs4_external_base.txt`). These include already-merged parallel-package references as well as G0 declarations:

```text
js/phone/v2_apps.js:3:  ['jobs4','Việc làm','Jobs','flag','accent','js/phone/jobs4.js','G2',true],
js/v2/solo/migrate.js:111:          counters: {quest: 0, life: 0, jobs4: 0}, quanSeq: 0, retired: {}, ignoredDecrease: {}});
js/v2/solo/migrate.js:141:  const metadata = () => store.get(META) ?? {lastSeen: {}, counters: {quest: 0, life: 0, jobs4: 0},
js/v2/solo/migrate.js:182:          const pending = store.get('v2.jobs4.pendingWallet'), amount = typeof pending === 'number' ? pending : pending?.amount;
js/v2/solo/migrate.js:184:            const n = (meta.counters.jobs4 ?? 0) + 1;
js/v2/solo/migrate.js:185:            const result = applyInternal(wallet, {key: `pending:jobs4:${n}`, amount, kind: 'solo_pending', direction: 'credit'});
js/v2/solo/migrate.js:187:            store.set('v2.jobs4.pendingWallet', typeof pending === 'number' ? 0 : {...pending, amount: 0});
js/v2/solo/migrate.js:188:            meta.counters.jobs4 = n;
server/src/game/services.js:142:    if((await q.one("SELECT to_regclass('v2_jobs4_task') AS name")).name){
server/src/game/services.js:144:        (to_jsonb(t)->>'verified_seconds')::numeric/60,0)),0) AS n FROM v2_jobs4_task t
server/src/game/v2/features/README.md:5:1. Each package owns one file named after its feature, for example `jobs4.js`
server/src/game/v2/features/README.md:24:Four-line adapter example (in `jobs4.js`):
server/src/game/v2/features/README.md:28:import {register as registerJobs4} from '../../jobs4/index.js';
tests/v2/client_registry.test.mjs:10: const expected=[['jobs4','jobs4','G2'],['shop4','shop4','G8'],['fleet','fleet','G9'],['house','house','G7'],['so','so','G16'],['album','album','G16'],['rep','rep','G17'],['origin','origin','G18'],['npc-contacts','npc_contacts','G12']];
tests/v2/g0b_client_hooks.test.mjs:87:  const app = phone.apps.get('jobs4'), host = phone.host(); let mounts = 0, cleanups = 0;
tests/v2/g0b_client_hooks.test.mjs:89:  app.mount(host, { lang: 'vi' }); assert.equal(loads.length, 1); assert.ok(loads[0].url.endsWith('/js/phone/jobs4.js'));
tests/v2/g20_legacy.test.mjs:169:test('G20 jobs4 pending earnings, including a pile above the public limit, drain once atomically', async () => {
tests/v2/g20_legacy.test.mjs:173:    store.set('v2.jobs4.pendingWallet', pending); storage.writes.length = 0;
tests/v2/g20_legacy.test.mjs:175:    assert.deepEqual(store.get('v2.jobs4.pendingWallet'), typeof pending === 'number' ? 0 : {amount: 0});
tests/v2/g20_legacy.test.mjs:179:  assert.equal(wallet.receipt('pending:jobs4:1').kind, 'solo_pending'); assert.ok(wallet.receipt('pending:jobs4:2'));
tests/v2/g3a_frame.test.mjs:3:import { createPortFrame } from '../../js/jobs4/port/frame.js';
tests/v2/g3a_isolation.test.mjs:6:import { createPortFrame } from '../../js/jobs4/port/frame.js';
tests/v2/g3a_isolation.test.mjs:22:      const newRefs = [...bytes.toString().matchAll(/(?:import|src=|href=)[^\n]*jobs4\/port\//g)];
tests/v2/g3a_isolation.test.mjs:23:      assert.deepEqual(newRefs.map(m => m[0]), [...old.matchAll(/(?:import|src=|href=)[^\n]*jobs4\/port\//g)].map(m => m[0]));
tests/v2/g3a_props.test.mjs:4:import { createPortProps } from '../../js/jobs4/port/props.js';
tests/v2/g3b_mount.test.mjs:4:import { mountStevedore } from '../../js/jobs4/port/stevedore.js';
tests/v2/g3b_props.test.mjs:4:import { createStevedoreProps } from '../../js/jobs4/port/stevedore_props.js';
tests/v2/g3c_isolation.test.mjs:11:  'js/jobs4/port/frame.js':'1bc0c9c46e71cef32536ca86977fc264d3bb20f1a64b3b59b1dddc50cf174cdd',
tests/v2/g3c_isolation.test.mjs:12:  'js/jobs4/port/props.js':'e92fcaf757f054ec6890cb37ebb9f9a8b9cda5d189d99e3e67100d494d23fd17',
tests/v2/g3c_mount.test.mjs:7:const { mountCrane, formatCraneNumber }=await import('../../js/jobs4/port/crane.js');
tests/v2/g3c_props.test.mjs:10:const { createCraneProps }=await import('../../js/jobs4/port/crane_props.js');
tests/v2/g3d_mount.test.mjs:3:import { mountPilot } from '../../js/jobs4/port/pilot.js';
tests/v2/g3d_mount.test.mjs:4:import { createPilotProps } from '../../js/jobs4/port/pilot_props.js';
tests/v2/g3e_mount.test.mjs:3:import {mountWelder} from '../../js/jobs4/port/welder.js';
tests/v2/g3e_mount.test.mjs:4:import {createWelderProps} from '../../js/jobs4/port/welder_props.js';
tests/v2/g5a_frame.test.mjs:44:  const { createTransportFrame } = await import('../../js/jobs4/transport/frame.js');
tests/v2/g5a_frame.test.mjs:66:  const { createTransportFrame } = await import('../../js/jobs4/transport/frame.js');
tests/v2/g5a_frame.test.mjs:90:  const { createTransportFrame } = await import('../../js/jobs4/transport/frame.js');
tests/v2/g5a_frame.test.mjs:105:  const source = fs.readFileSync(new URL('../../js/jobs4/transport/frame.js', import.meta.url), 'utf8');
tests/v2/g5a_frame.test.mjs:110:  const { createTransportFrame } = await import('../../js/jobs4/transport/frame.js');
tests/v2/g5a_frame.test.mjs:132:  assert.doesNotMatch(fs.readFileSync(new URL('../../js/main.js', import.meta.url), 'utf8'), /(?:jobs4\/transport|jobs\/transport|vehicle_kit)/);
tests/v2/g5a_ports.test.mjs:40:const factory = async () => (await import('../../js/jobs4/transport/frame.js')).createTransportFrame;
tests/v2/g5c_mounts.test.mjs:49:  const m = await import(`../../js/jobs4/transport/${id}.js`);
tests/v2/g5c_mounts.test.mjs:54:    const s = setup(id), m = await import(`../../js/jobs4/transport/${id}.js`);
tests/v2/g5c_mounts.test.mjs:71:    const source = fs.readFileSync(new URL(`../../js/jobs4/transport/${id}.js`, import.meta.url), 'utf8');
tests/v2/g5c_mounts.test.mjs:96:  await import('../../js/jobs4/transport/xe_om.js'); await import('../../js/jobs4/transport/taxi.js');
tests/v2/g5c_mounts.test.mjs:104:  const frame = fs.readFileSync(new URL('js/jobs4/transport/xe_om.js', root), 'utf8'); assert.match(frame, /createTransportFrame/);
tests/v2/g5c_transport.test.mjs:231:  assert.doesNotMatch(fs.readFileSync(new URL('../../js/main.js', import.meta.url), 'utf8'), /(?:jobs4\/transport|jobs\/transport)/);
tests/v2/g6a_client.test.mjs:4:import { createServiceFrame } from '../../js/jobs4/service/frame.js';
tests/v2/g6a_client.test.mjs:5:import { mountMusician, mount } from '../../js/jobs4/service/musician.js';
tests/v2/g6c_client.test.mjs:7:import { mountPhoto, mount as photoMount } from '../../js/jobs4/service/photo.js';
tests/v2/g6c_client.test.mjs:8:import { mountGuide, mount as guideMount } from '../../js/jobs4/service/guide.js';
tests/v2/g6d_mounts.test.mjs:4:import { mountMechanic, mount as mechanicMount } from '../../js/jobs4/service/mechanic.js';
tests/v2/g6d_mounts.test.mjs:5:import { mountMarket, mount as marketMount } from '../../js/jobs4/service/market.js';
tools/qa/g3a_shots.mjs:159: result.noPortRequests=result.flagRequests.every(p=>!/^\/(?:js\/jobs4\/port\/|css\/v2\/port)/.test(p));assert.ok(result.noPortRequests);
tools/qa/g3a_stage.html:21:import { createPortFrame } from '/js/jobs4/port/frame.js';
tools/qa/g3a_stage.html:22:import { createPortProps } from '/js/jobs4/port/props.js';
tools/qa/g3b_shots.mjs:78:    return { url: location.href, tier: hp.tier, gpu: hp.gpu, requests, portRequests: requests.filter(p => /\/(js\/jobs4\/port|css\/v2\/port)/.test(p)),
tools/qa/g3b_stage.html:16:import { mountStevedore } from '/js/jobs4/port/stevedore.js';
tools/qa/g3b_stage.html:17:import { createStevedoreProps } from '/js/jobs4/port/stevedore_props.js';
tools/qa/g3c_shots.mjs:73: const files=['js/shared/v2/jobs/port/crane.js','js/shared/v2/jobs/port/crane_physics.js','js/jobs4/port/crane.js','js/jobs4/port/crane_props.js','css/v2/port/crane.css','tools/qa/g3c_stage.html','tools/qa/g3c_shots.mjs','tests/v2/fixtures/g3c_controls.json','tests/v2/fixtures/g3c_night_controls.json'];
tools/qa/g3c_shots.mjs:96:  result.noPortRequests=result.flagRequests.length>100&&result.flagRequests.every(u=>!/^\/(?:js\/jobs4\/port\/|css\/v2\/port)/.test(new URL(u).pathname));assert.ok(result.noPortRequests);
tools/qa/g3c_stage.html:21:import {mountCrane,formatCraneNumber} from '/js/jobs4/port/crane.js';
tools/qa/g3d_shots.mjs:221:  const portRequests=requests.filter(r=>r.phase==='flag-off'&&/\/js\/jobs4\/port\/|\/css\/v2\/port(?:\/|\.css)/.test(r.url));
tools/qa/g3d_stage.html:38:import { mountPilot } from '/js/jobs4/port/pilot.js';
tools/qa/g3e_shots.mjs:170: result.noPortRequests=result.flagRequests.every(p=>!/^\/(?:js\/jobs4\/port\/|css\/v2\/port)/.test(p));assert.ok(result.noPortRequests);
tools/qa/g3e_stage.html:10:import {mountWelder}from '/js/jobs4/port/welder.js';
tools/qa/g5a_stage.html:48:  import { createTransportFrame } from '../../js/jobs4/transport/frame.js';
tools/qa/g5c_stage.html:38:import { mountXeOm } from '../../js/jobs4/transport/xe_om.js';
tools/qa/g5c_stage.html:39:import { mountTaxi } from '../../js/jobs4/transport/taxi.js';
tools/qa/g6_shots.mjs:243:  for (const file of ['tools/qa/g6_shots.mjs', 'tools/qa/g6_stage.html', 'css/v2/service.css', 'js/jobs4/service/musician.js', 'js/jobs4/service/frame.js', 'js/shared/v2/jobs/service/musician.js']) {
tools/qa/g6_stage.html:29:import { createServiceFrame } from '../../js/jobs4/service/frame.js';
tools/qa/g6_stage.html:280:    const client = await import(`../../js/jobs4/service/${name}.js`);

```

The command is reproduced in `scope_audit.py`; no default-path import, main registration list or existing test was changed. The final acceptance-by-item audit is `/work/evidence/g2/self_review.md`.

## Left for later

- I1: inject G3–G6 plugin catalogs/UI, client authenticated transport, venue context and real device identity.
- G19: consume `v2.shift.done`, read durable task facts, compute talent group XP.
- G20/I1: use the existing pending-wallet bridge and connect shared solo daily receipts.
- G11/G21: `services.level()` switches to the presence of `v2_job_xp`, so legacy-only ranks need G21 seeding before enabling services. G11's optional jobs4 history currently expects `verified_minutes`/`verified_seconds` plus `vn_day`; G2 stores the required `active_seconds` and `finished_at`. Coordinate the reader with those names; G2 does not alter G11 files.
- G21: bulk XP seeding with the exported helper; retire jobs3 work minutes/slots.
- D1/G14: final visual design. No visual/GPU claim is made.
- Owners of the two G0 test boundaries: accommodate feature migration 221 and enabled jobs4 routes.

STATUS: PARTIAL: jobs4 implementation and 41 new tests complete / read-only G0 acceptance boundaries and inherited full-suite failures require their owners.
