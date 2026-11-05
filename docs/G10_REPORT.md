# G10F — light survival and daily living costs

Base: **07fd7dde49dfbe3d7b566494257a11feaed52ced**, recorded by `git rev-parse HEAD`
before changes. The initial `git status --porcelain` was empty. All required
pre-flight G0 paths existed. The attached primer, complete CONTRACTS.md, shared
v2 sources, specified tables/registries/harness and binding design sections were
read before implementation. `7d92802` was not used.

This is the G10F implementation, superseding box/G10's missing-STATS stop.
Needs, costs, API, solo and HUD are implemented behind explicit entry points.
Live integration is still gated by the G0/I1 wiring listed below. No G0 file,
player/vehicle controller, Activities tab, chess Board host API v1, or
fishing/kite hold split was changed. No dependency was installed or vendored.
No push or deployment was performed.

## Implementation and contracts used

- G0 needs: `evaluateNeeds`, `lazyValue`, `effects`, `drinkTea`, `refreshBuff`.
  Values are doubles; elapsed segments use real seconds. Persistence includes
  mode, evaluation time, buff deadline, internal heavy/sleep state and update
  time. Effect receipts are account-scoped caller keys in the same transaction.
  Caller-owned `q` is used throughout; no nested/global DB access inside effects.
- G0 clock: `GAME_DAY_S`, `vnDay`, `isDayPlayed`. The actual day length is
  7175 seconds. Active hunger empties in 10762.5 seconds; one buff game hour is
  298.958333 seconds. Sleep uses the table's 180 real seconds.
- G0 ownership/economy: `houseDailyCost`, `placeDailyCost`, `clampQuality`,
  `shiftPay`, `jobXp`, generic `quest3_store.ledger` debit path and its durable
  idempotency/nonnegative-balance guard. Needs code never computes a wage/XP
  penalty and never touches wallet, inventory or session state.
- G0 bus: existing `v2.legacy.life.drink` with exactly
  `{accountId,pointId,itemId,amount,requestId}`. Its post-commit subscriber applies
  `consumeTx` with `life:<accountId>:<requestId>` and then reads/publishes state.
  No second drink debit; `server/src/game/life.js` is byte-identical to base.
- Client: G0 `getV2Enabled`, `SoloStore` get/set/tx, existing decoded
  `S2C.STATS` fields and `STAT.HUNGER`/`STAT.STAMINA`. No new wire format, bus
  event, opcode or rate scaling was invented.
- Migration **225** adds only `v2_needs`, `v2_needs_receipts`,
  `v2_needs_cost_days`, with cascade FKs and RLS. It does not ALTER existing
  tables; rerunning `migrate` applies nothing. Public/game schemas and unchanged
  `economy_%` table names are tested.
- Source registration and both adapters use shared pure
  `js/shared/v2/needs/daily_costs.js`. This **extends BUILD_PLAN G10's writes by
  the single new shared subpath explicitly authorized in G10F**. Besides daily
  quotes/settlement, it holds small shared transition/consumption helpers so
  server and solo do not duplicate survival policy. No G0 root module changed.

Server API registration creates `/v1/v2/needs` only when the resolved flag is
true. Its only actions are `state` and `bench_rest`; extra fields fail 400.
Bearer authentication, per-account limiter and eligibility mirror life, with
the binding 16+ age gate and existing daily limit. Bench authority uses the
server seat. Sleep, food, heavy work, values, rates and durations are not HTTP
commands. The sole observer samples accepted RAM session data; the tests replace
all DB entry points with throwing functions while invoking every G10 timer.

The HUD is a grey-box placeholder because the base contains no
`d2-need-bung-no` symbol. It has two rings, HTML VI/EN labels, ARIA progress
values, a dashed outline plus the word “Thấp”/“Low”, and a per-viewer hide toggle
that works if obtaining/reading/writing localStorage throws. Low tiers have no
blur or animation. It emits only `{moveMul,canRun,heavyTaskMul}` through
`hp-v2-needs`, and exports `needsEffects()`. The solo adapter accesses no browser
storage directly and freezes the closed-page interval on construction.

## Owner #10 verification

The focused client suite passes **20/20**. Its math gate compares
**2,000 seeded sequences**, eight segments each, against G0 and both adapters,
with absolute error below `1e-9`. It also covers offline ten hours, clamping,
active/idle duration, sleep, tea replay, refresh-not-stack, restart, every sampled
mode segment, vehicle activity and an earlier read arriving after a later commit.

The 25 combinations of hunger/energy in `{0,1,29,30,100}` preserve pay and XP
with identical inputs. Effects have exactly the three allowed movement keys.
Service/API results contain no pay/XP/wallet/quality field; the sole quality
method is positive-only `qualityMul`. Forty-eight game hours at zero leave
wallet, item rows and session unchanged. Buff quality is clamped at 1.25 using
G0. Allowed age bands receive identical needs and daily costs.

The source scan rejects copied table balance literals from G10 JavaScript;
explicit exceptions are structural 0/1/2, time-unit conversions, the documented
G10 timing proposals, life's HTTP limiter/status codes and the gateway's job
activity snapshot window. SQL's 0..100 domain CHECK and CSS geometry are not
balance formulas. A cloned running rate doubled in the table changes both
adapters by the same factor; cloned place fees also change quotes directly.

The focused server suite passes **9/9** using production SQL/router behavior
with PGlite, including real wallet/item rows after 48 game hours at zero. A
regression test first reproduced concurrent async STATS callbacks bypassing the
throttle (`2 !== 1`); publication is now serialized per account, other accounts
remain independent, and failed urgent crossings retry on the next read. These
tests do not claim multi-process PostgreSQL lock evidence or live gateway
delivery. Completed whole-suite counts and raw/supplementary comparisons follow below.

## G10 proposals and policy boundaries

| Proposal | Implemented choice |
| --- | --- |
| Lazy write | On first state, mode/internal-state change, effect, or read strictly more than 60 seconds after last write |
| Idle | Table `idleThresholdMs` if supplied; otherwise 60 seconds; no current G0 threshold field |
| Sampling | 1000 ms, RAM only; uses accepted speed and existing walk limit; last accepted speed must be fresh within the sample interval |
| Presence | G0 has no session bus events; no active session means offline from last positively sampled time; unknown restart gap is frozen and old sleep/heavy cleared |
| Mode precedence | Offline, then internal sleep/heavy, otherwise bench, idle, on-foot running, active; subsequent accepted activity ends sleep |
| Publication | Lazy read after commit; per-account async send queue; at most one ordinary push per 10 seconds, immediate on crossing low/zero or buff start/end; failed urgent sends retry at the next read |
| Injectable STATS | Silent default; `{hunger,stamina,rate:{hunger,stamina}}` carries unrounded domain values and rates per real second; G0 owns u8/i8 packing/scaling |
| Cost order | Home, places, staff; ties lexical `kind:ref`; skip an unaffordable whole item, then consider later affordable items |
| Daily source snapshot | Once at first eligible read; holdings opened after settlement begin charges next qualifying day; register sources before admission |
| Fallback | `onShort` in the same transaction, no partial charge/debt; source owner persists downgrade/closure, retains bought homes/items |
| Ledger source | One injected constant, `v2_daily_cost`, through the existing generic debit fallback, pending G0 naming |
| Solo | Synchronous store/source/wallet transaction; wallet debit idempotent by key; elapsed page time split at VN midnight; no closed-page catch-up |

`state`/`qualityMul` are async read/command boundaries; do not call them inside
another DB transaction. Use `consumeTx` or `sleep` with that transaction's `q`,
then call `state` after commit. A crash can discard the last unflushed needs
interval; it never decays the unknown offline gap. G0's synchronous post-commit
bus is not a durable outbox: a process failure between the life commit and
subscriber commit can lose a recovery effect. Errors are handled/logged and
shutdown drains in-flight effects; no stronger delivery claim is made.

## Design/contract differences resolved

1. BUILD_PLAN G10's **“quality caps when low”** conflicts with owner #10,
   GDD §12 and its own acceptance. Owner #10 wins: **no quality cap or negative
   quality/pay/XP/money effect exists**.
2. Original pre-flight rule 3's missing-STATS NO-GO is superseded by G10F.
   Full throttle/threshold logic is tested through injection; live delivery
   remains a G0 wiring task.
3. Neither CONTRACTS.md nor economy.json names a daily-rent/utility ledger kind.
   G10F permits the generic fallback; no purchase/refund kind is misused.
4. Contrary to the old spec's `debitTx` fact, this base's economy debit helper
   inserts directly and does not replay an existing ledger key. G10 uses the
   existing idempotent generic `ledger` with a negative amount and `expense` flow.
5. GDD's two-hour day/five-minute hour are rounded; G0/N1's 7175-second day and
   `refreshBuff` are authoritative. No copied alternate clock constant exists.
6. needs.json has no rain/sun modifiers and no recovery amount for legacy
   brown/milk/lemon drinks. Those drinks are receipted without invented recovery;
   tea uses `drinkTea`. G4's unnamed/null food satiety rows fail closed.
7. G0 `livingFallback` proposes partially paying purchased-home utilities.
   This task requires no partial debit: G10 returns the whole item in `short`
   and leaves ownership-preserving policy to G7's `onShort`.
8. The mandatory migration225 conflicts with immutable G0 tests that assume the
   final migration is always220. The mandatory shared subdirectory also exposes
   the already failing direct-file purity scanner. These files were not edited;
   acceptance cannot honestly be reported all-green until G0 updates its test
   boundaries as described next.

## G0 follow-up / I1 wiring needed

The following are exact calls against G10 exports; variables denoting future
G0/G2/G3/G7/G8/G9/G20 adapters are integration inputs, not claimed existing exports.

```js
// I1: import register as registerNeeds from server/src/api/needs.js;
// call AFTER the enabled G0 v2 registry and BEFORE accepting HTTP requests:
registerNeeds(app, { pushStats, ledgerKind: approvedDailyLedgerKind });
// G0 supplies the approved ledger name; omit ledgerKind to retain DAILY_LEDGER_KIND.

// G0: supply that callback from G0 push + gateway, targeting only this account's
// active, CAPS.V2-capable session. Reuse encodeStats/S2C.STATS; populate only
// STAT.HUNGER and STAT.STAMINA and define rate-i8 units/scaling in CONTRACTS.
// Quantization must preserve the < lowThreshold and > min effects boundaries.
pushStats(accountId, { hunger, stamina, rate });

// G2/G3: trusted heavy-task start/end; no catalog event is invented:
await app.get('needs').heavyTask(accountId, true, `${taskId}:start`);
await app.get('needs').heavyTask(accountId, false, `${taskId}:end`);

// G7: after verifying interior/home ownership, INSIDE its transaction:
await app.get('needs').sleep(q, accountId, key);
// G4/G11: after validating purchase/meal quality, INSIDE their transaction:
await app.get('needs').consumeTx(q, accountId, { kind: 'food', id, tasty, key });
// Their POST-COMMIT publication:
await app.get('needs').state(accountId);

// G2: outside a DB transaction, use trusted shift time and the existing clamp:
const quality = clampQuality(tables.economy, rawQuality * await app.get('needs').qualityMul(accountId, at));

// G7/G8/G9 register these source objects BEFORE the first needs read:
app.get('dailyCosts').registerSource('home', homeDailyCostSource);
app.get('dailyCosts').registerSource('place', placeDailyCostSource);
app.get('dailyCosts').registerSource('helper', helperDailyCostSource);
app.get('dailyCosts').registerSource('driver', driverDailyCostSource);

// I1 retains the registry returned by the existing enabled init(gameCtx).
// G20, solo branch only:
const solo = createSoloNeeds({ store, tables, wallet, now, viewerId, context });
registry.registerSolo('needs', solo);
// Both modes; pass solo:null online:
const needsHud = mountNeedsHud({ tables, enabled: getV2Enabled(), viewerId, tier: TIER, lite: LITE, solo, subscribeStats });
// Solo's existing host update/read boundary (HUD creates no timers):
needsHud.refresh();
// G0/I1 network worker forwards the EXISTING decoded STATS frame to:
needsHud.acceptStats(decodedStats);
// I1 online: bind apiPost to the existing authenticated transport (not a G10
// export). Call at mount, then the host's NEEDS_POLICY.pushEveryMs cadence:
await apiPost('/v1/v2/needs', { action: 'state' });
// Page exit, using the existing host lifecycle:
solo.close();

// I1, on-foot branch only (never the vehicle branch):
const { moveMul, canRun } = needsEffects();
// Multiply walk/run speed by moveMul and gate running by canRun there.
// G3, visual heavy-task duration only; do not modify standardized paid seconds:
const { heavyTaskMul } = needsEffects();
```

G0 registry has no feature registration/mount callback, so the server and client
composition calls require edits outside this allowlist. The current network
worker also has no STATS forwarding branch. G0 must wire `S2C.STATS` from push
through gateway and worker/client delivery, using the existing codec and
negotiated capability, without inventing a second frame. A `hp-v2-needs`
listener may replace polling `needsEffects`; the payload is exactly the three
G0 effects keys. The online refresh request drives lazy evaluation, daily costs
and publication while the player only moves; the HUD itself creates no timer.
Daily-source details and their required `onShort` behavior are
in [G10_DAILY_COSTS.md](v2/G10_DAILY_COSTS.md).

Proposed CONTRACTS additions for G0: the G10 service signatures above; async
read vs caller-owned transaction/post-commit publication distinction; the
source registration/row schema, global reference ownership and atomic fallback;
the daily ledger source name; STATS rate units/encoding and account targeting;
and the synchronous, same-store solo wallet contract. G10 does not edit CONTRACTS.

G0 test follow-up is also necessary: in `tests/v2/migration_220.test.mjs`, build
a separate fixture directory containing migrations **through220** and use it
for both target `migrate` calls. Keep all its existing exact-two-table, RLS,
cascade, schema and economy assertions. In `tests/v2/contracts.test.mjs`, walk
only JS files recursively so legitimate package directories can be scanned.
Neither changing migration220 nor weakening its assertions is needed.

## Base-failure evidence

Each final test file was copied, with only its G10 test fixture, onto the clean
base worktree, executed, and removed. Each exits1 because its G10 implementation
does not exist. No production module was copied into the base. Full logs are
under `/work/evidence/g10/base_failures/`.

```text
g10_needs_math.test.mjs: Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/server/src/game/needs.js'
g10_owner10.test.mjs: Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/server/src/game/needs.js'
g10_daily_costs.test.mjs: Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/server/src/game/v2/daily_costs.js'
g10_hud.test.mjs: Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/v2/needs_hud.js'
needs_v2.test.js: Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/server/src/game/needs.js'
```

## Whole-suite comparison and diagnostics

The final whole-suite rerun started against implementation commit `546d827`;
subsequent changes only update this report and the appended KNOWLEDGE section.
The first whole-server run before the async refinement had 1440 pass / 1 inherited
failure / 16 skips; that unmodified log is retained separately. The next raw
run hit the documented Node24/PGlite native Wasm teardown failure in
`test/fix_auth_refresh_growth_own.test.js`:

```text
Check failed: jit_page_->allocations_.erase(addr) == 1.
```

That file passes **3/3 on both base and final** in isolated, unmodified retries.
The raw crash is not reclassified as an inherited assertion failure. Both full
server suites are additionally rerun with the QA-only preload documented by
KNOWLEDGE.md, M-OV5: serial Wasm compilation with tier-up and async compilation
disabled. The actual preload is `/work/evidence/g10/serial_wasm.mjs`:

```js
import v8 from 'node:v8';
v8.setFlagsFromString('--no-wasm-tier-up --no-wasm-async-compilation --wasm-num-compilation-tasks=1');
```

Both supplementary runs use `NODE_OPTIONS="--import /work/evidence/g10/serial_wasm.mjs" npm test`. Production flags, dependencies
and test assertions remain unchanged. Raw, isolated and supplementary logs are
all retained. The supplementary full runs complete with **1432 pass / 1 fail /
16 skip on base** and **1441 pass / 1 fail / 16 skip on final**. All 1449
existing named results match; the nine added G10 tests pass. There is no native
crash and no new failing test in this same-configuration comparison.

Commands (base and final run in their own worktree):

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs
cd server && npm test
node --test tests/v2/*.test.mjs
node --test tests/v2/g10_*.test.mjs
cd server && node --test --test-concurrency=1 test/needs_v2*.test.js
```

Background commands use the requested serial root client and server suites;
`/work/base` is a detached worktree of the real base SHA. It reads the existing
server dependencies through an ignored node_modules link; supplied lite assets
use real directories and hard-linked files, with a clean baseline git status.
No packages were installed. The initial baseline without lite assets is retained
separately: three asset-dependent skips are not improvements caused by G10. An
intermediate directory-symlink attempt made A14 read that symlink as a file
(`EISDIR`); its log is retained as `tests_base_directory_symlink.txt`, and that
fixture setup was removed before the final comparison.

| Suite | Base | Final | Comparison |
| --- | --- | --- | --- |
| Root client | 1882 pass / 2 fail / 100 skip / 1 TODO | 1882 pass / 2 fail / 100 skip / 1 TODO | All 1985 named occurrences have identical status; zero new failures |
| Server, original command | 1432 pass / 1 fail / 16 skip | 1439 pass / 2 fail / 16 skip | Inherited `/probe`; new native process crash, two child tests interrupted; isolated retries 3/3 both trees |
| Server, supplementary QA preload | 1432 pass / 1 fail / 16 skip | 1441 pass / 1 fail / 16 skip | All 1449 existing results match; 9 added G10 passes; no new failures or native crash |
| v2 | 112 pass / 1 fail | 130 pass / 3 fail | One inherited purity EISDIR; two new migration220 pin failures are a genuine GO blocker |
| G10 client | Every file fails import | 20 pass / 0 fail | Includes 2,000 seeded sequences |
| G10 server | File fails import | 9 pass / 0 fail | Production SQL/router/PGlite, no live STATS claim |

Inherited client failures are `E10 every pinned Git, host or box input declares
its environment contract` and `E15 allowed shader statements are pinned;
interfaces and texture reads equal base`. Per-name comparisons and exit codes
are retained with the logs. Every full-suite command exits 1 because of the
listed failures; no whole-suite all-green claim is made. Raw output is preserved
without filtering. `server_final_comparison.json` records the raw process crash
and its two missing child results; `server_qa_comparison.json` records the
complete supplementary comparison. The two new v2 failures are explicitly
`migration 220: public, twice, prefix isolation, origins, constraints, cascade
and RLS` and its `game` counterpart: both passed on base and fail final with
`225 !== 220`. They remain a GO blocker until G0 wires the bounded fixture.
The inherited purity failure remains `EISDIR: illegal operation on a directory,
read` in `shared modules stay pure, frozen exports and no live imports`.

Both `node tools/waterbfs.mjs` runs exit0 and print the same five reachable
destinations:

```text
Cửa sông Cấm: TỚI ĐƯỢC ✓
Bến Nghiêng Đồ Sơn: TỚI ĐƯỢC ✓
Hòn Dấu: TỚI ĐƯỢC ✓
Bến Cát Bà: TỚI ĐƯỢC ✓
Vịnh Lan Hạ: TỚI ĐƯỢC ✓
```

Both `node tools/diag.mjs` invocations exit1 before rendering:

```text
page.goto: net::ERR_CONNECTION_REFUSED at http://127.0.0.1:8177/index.html?quality=full&qa=1
```

This is an unavailable static-server/host diagnostic, not a clean live diag or
rendering/performance claim. The game screenshot is **skipped as explicitly
allowed**: G0 cannot mount this HUD without I1 edits. No fake game screenshot
was substituted. `__hp.tier`/`__hp.gpu` are therefore unmeasured. No conclusion
about performance is based on this CPU container.

`git diff <base> -- server/src/game/life.js` is empty. The only pre-existing
tracked file changed is the exact appended `## G10 (2026-11-05)` section at the
end of KNOWLEDGE.md. The append-only check compares its unchanged base bytes;
there are no removed lines and exactly one appended G10 heading. All **17**
changed paths pass the allowlist check, and none is a symlink. The exact
`git diff --name-status 07fd7dde49dfbe3d7b566494257a11feaed52ced` result is:

```text
M	KNOWLEDGE.md
A	css/v2/needs.css
A	docs/G10_REPORT.md
A	docs/v2/G10_DAILY_COSTS.md
A	js/shared/v2/needs/daily_costs.js
A	js/v2/needs_hud.js
A	js/v2/solo/needs.js
A	server/src/api/needs.js
A	server/src/db/migrations/225_needs.sql
A	server/src/game/needs.js
A	server/src/game/v2/daily_costs.js
A	server/test/needs_v2.test.js
A	tests/v2/fixtures/g10_memory.mjs
A	tests/v2/g10_daily_costs.test.mjs
A	tests/v2/g10_hud.test.mjs
A	tests/v2/g10_needs_math.test.mjs
A	tests/v2/g10_owner10.test.mjs
```

Logs, failed attempts, base import failures, occurrence-aware comparisons,
implementation hashes and the allowlist check are under `/work/evidence/g10/`.
The final evidence tree is **under 3 MiB**, below the 20 MB cap, with only regular
files/directories. Source, tests, CSS and daily API documentation hashes match
the verified implementation checkpoint. The baseline worktree is clean.

STATUS: PARTIAL: needs, daily costs, API, solo, HUD and G10 tests complete / G0/I1 runtime wiring (STATS, registration, movement, feature hooks, ledger name) and G0 test fixtures
