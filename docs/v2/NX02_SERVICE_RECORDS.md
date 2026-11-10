NX02_SERVICE_RECORDS_V1

This is a solo catch producer over an existing mixed-plugin G2 engine and its store. G2 remains the only task, wage, XP and shift-event authority. The recorder does not construct an engine, wallet or store, listen for events, or change scoring. I1 wiring is deferred. G17 Hội competitions, registration and rewards stay online-only (GDD section 16); these records grant no solo cup API or entitlement.

## Exports and dependencies

`js/v2/solo/service_records.js` exports `SERVICE_RECORDS_VERSION = 1`, `serviceTaskView(offer)` and `createSoloServiceRecorder({jobs,store,now,so,soUnlocked=[]})`. The two functions are also re-exported by `js/v2/solo/service.js`.

The factory returns a frozen `{repair,state,taskView:serviceTaskView,syncSo,dispose}`. `jobs` must be the existing G2 engine with synchronous `offers`, `accept`, `finish`, `state`, and exactly `jobs.store === store`. Store methods `get`, `set`, `tx` must be synchronous; transactions must provide `q.get/q.set`, return their callback result, and roll back all changes on a thrown error. The factory performs one read-only transaction probe, reads the injected clock, and creates no persisted data. Declared async store/state/clock functions, returned thenables and an invalid transaction probe are rejected. A store without `status()` promises persistence by its injected contract; when supplied, `status().persistent` must be true. G20 `lastError:'corrupt_doc'` is unavailable until its owner recovers the document.

`now()` returns a finite nonnegative UTC millisecond value below `8e15`; it is validated at construction and each repair/state. G2's persisted accepted/finished timestamps must be nonnegative safe integers in that range, as required by G16 proof validation. `soUnlocked` accepts an array or synchronous `account => array`, with IDs exclusively from `TOUR_ENTRIES`; duplicates count once. Like the old wrapper, membership is checked when used by state/offers, not when an array is constructed.

`so` is optional: either an account-bound G16 backend with async `confirm(entryId,proof)`, or a synchronous `account => backend` resolver. A resolver is required to serve different account-bound backends from one recorder. It must return the backend for that account; a backend object cannot be reused across different accounts within one recorder. The recorder borrows the backend and never disposes it. Sổ may use the G2 store or a separate durable store, including `createStandaloneSoStore`. No equality check on Sổ's store is imposed.

Accounts follow G2's pattern `/^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,127}$/`. Own-property reads and explicit own-property writes protect names such as `constructor` and `toString`.

## Methods and results

| Method | Exact behavior and result |
| --- | --- |
| `repair(account='solo',ctx={})` | Synchronous. Gets the authoritative snapshot using `jobs.state(account,ctx)` once, reconciles catches/maxima in one `store.tx`, then returns the deeply frozen account object `{records,tasks,soAcks?,...preservedMetadata}`. Caller task/result DTOs are ignored. It does not call offers/accept/finish, pay wages, update XP/history or emit a shift event. |
| `state(account='solo',ctx={})` | Synchronous. Performs the same reconciliation and returns a deeply frozen G2 view with task presentation projected and the old fields `records`, `todayCatches`, `unlockedCardCount`. `records` maps species IDs to all-time maximum integer grams for this account. `todayCatches` contains original catch fields plus `taskId,atMs`, filtered by `vnDay(now())` and sorted by `atMs`, `taskId.localeCompare`, then `idx`. |
| `taskView(offer)` / `serviceTaskView(offer)` | Pure projection. A value with no task is returned unchanged. Otherwise returns a shallow offer copy whose `npcRoles` exclude `task.role ?? offer.roles[0]`; `night_net` uses `task.slots[].id`, ordinary tasks use `offer.roles`. Does not mutate/freeze inputs or alter the task/scorer. Expects a G2 offer/task row; malformed arguments may throw normal JavaScript errors. |
| `syncSo(account='solo',ctx={})` | Returns a Promise of a frozen `{ok:true,confirmed,pending}` or `{ok:false,code,confirmed,pending}`. `confirmed` counts acknowledgements durably committed by this invocation. `pending` is the remaining unacknowledged catch count, or `null` when persistence/saved shape cannot be read reliably. Repairs first, then calls G16 and acknowledges each successful catch separately. No backend returns `service_so_unavailable`; local recording still works. |
| `dispose()` | Synchronous, idempotent, returns `undefined`. Closes this recorder only. No mutation, timer/listener, backend disposal or cancellation of an already-running backend confirm. Future repair/state throw; sync returns a structured failure. |

Same-account concurrent `syncSo` calls return the exact same in-flight Promise. The first call supplies that sequence's context and optional `ctx.signal`; an additional coalesced caller cannot change them. Different accounts progress independently. Calls use a stable account-bound backend for their sequence. Errors, disposal or an aborted signal stop further confirmations and leave unacknowledged work recoverable. A new recorder or later non-aborted call can retry. No implicit retry/timer exists.

Synchronous methods propagate exceptions; G2 `jobs.state` and store `get/tx/set` errors retain their original exception. The wrapper also preserves G2 accept/finish errors. Recorder-defined exceptions are:

| Error message | Type and cause |
| --- | --- |
| `service_records_dependencies` | `TypeError`: store identity/methods, engine methods, clock function, so port or soUnlocked input type missing/invalid. |
| `service_records_sync` | `TypeError`: asynchronous store/state/clock/unlock/resolver result or incompatible transaction probe. |
| `service_records_clock` | `TypeError`: invalid current clock value. |
| `service_records_account` | `TypeError`: invalid account key. |
| `service_records_jobs_state` | `TypeError`: state is not a plain object containing a tasks array. |
| `service_so_unlocked` | `TypeError`: unlocked input is not an array of known catalogue IDs. |
| `service_records_store` | `Error`: invalid namespace/version/account shape, catch/maxima or ack metadata. Nothing is reset. |
| `service_records_conflict` | `Error`: an already-recorded task no longer has the same canonical catch identity, or a catch changed before acknowledgement. |
| `service_records_unavailable` | `Error`: store reports unavailable/corrupt persistence before or after a transaction. |
| `service_records_disposed` | `Error`: repair/state called after dispose. |

`syncSo` resolves failures instead of throwing: messages beginning `service_records_` or `service_so_` become `code`; other dependency exceptions become `service_records_unavailable`. Its own additional codes are `service_records_aborted`, `service_so_unavailable` (absent/declining/throwing backend or backend persistence failure), `service_so_account` (backend reused for a different account), and `service_records_source_unavailable` (unacknowledged historical catches with no current G2 source receipt). Backend success requires exactly `result.ok === true`. A backend error payload is not treated as success.

## Version 1 storage and recovery

The namespace remains `v2.service.fishRecords`:

```js
{
  version: 1,
  accounts: {
    solo: {
      records: { /* speciesId: maximumWeightG */ },
      tasks: {
        /* [taskId]: [{idx,speciesId,soId,weightG,rare,taskId,atMs}, ...] */
      },
      soAcks: { /* optional, additive: [taskId]: {[idx]: true} */ }
    }
  }
}
```

Existing version-1 records/tasks and unknown metadata are retained. No ack map is created until an acknowledgement is committed. Catch identity is account + taskId + idx, with all seven catch fields compared on replay. A changed identity raises a conflict rather than creating a second catch. Another account's data is preserved without interpreting or repairing its schema; a corrupt account fails only its own operations. Invalid root version/accounts fail closed. Selected-account validation checks catalogue species/soId/rare/ranges, contiguous indices, one finish timestamp per task, rare cap, record maxima, and acknowledgement keys/true values.

A new catch requires a genuine G2 `done` row, `result.finished:true`, matching result/task/job IDs, `valid:true`, well-shaped flags without AFK/too_short, valid accepted/finish/minimum/active times and matching verified minutes. Active time must meet the stored G2 minimum and the fishing task duration and must fit elapsed/max duration. `isFishingTask` must succeed and `rollCatches` must return catches using the stored task, offer weather/hour, pool, seed and final verified quality. Invalid, offered, accepted, expired, cancelled, foreign or malformed rows produce no catches. A bad row that contradicts an existing catch produces a conflict.

The injected engine is the trusted solo producer boundary, not a server authorization check. Caller DTOs cannot supply catch evidence. Existing historical v1 catches remain visible even if their G2 tasks have been removed. Until a matching authoritative G2 done receipt exists, such pending historical catches cannot be promoted to new trusted Sổ confirmations; sync reports `service_records_source_unavailable`. Already-acknowledged historical catches require no replay.

Repair persists all catches and maxima together. A thrown `q.set` rolls the recorder transaction back. G2's earlier done receipt/payment remains committed, so next repair recovers without finishing or paying again. A missed shift event is harmless because recovery scans G2 state rather than trusting event delivery.

Sổ synchronization is explicitly two-store safe:

1. Repair and durably save catches.
2. Outside `store.tx`, await `so.confirm(soId,{kind:'catch',serverConfirmed:true,atMs:recordedFinishedAt,weightG:recordedWeightG})`.
3. Check success, lifecycle and persistence; commit `soAcks[taskId][idx]=true` in a separate synchronous recorder transaction, rechecking identity.

A crash after confirm and before durable ack repeats the same G16 confirmation. G16's idempotent entry confirmation and maximum weight preserve Sổ state; catch count, wages, XP and shift-event count do not increase. Acknowledgements do not claim an atomic transaction spanning G2 and Sổ stores.

G20 may keep a failed disk write in RAM and set `persistent:false`. Recorder checks before/after writes, reports failure, and never reports that catch/ack saved. Its methods then refuse the degraded store. Recover storage and recreate the shared G20 store from durable storage before retrying; recorder does not erase the RAM copy or change G20 recovery policy. If G2's own commit failed to persist, recorder cannot manufacture a durable G2 receipt. No cross-tab lock or multi-recorder in-flight lock is added; durable identities/G16 idempotence protect replays.

## Wrapper requires a persistent store

`createSoloServiceJobs4` now goes through the recorder, so a store that reports `persistent:false` (for example `localStorage` blocked or missing, see `createLocalSoloStore`) makes `state()` throw `service_records_unavailable`, and `finish()` throws after G2 has already committed and paid. The old wrapper kept working in memory in that case. This is intentional (the recorder must not claim saved catches on a degraded store); G2's done receipt stays, so a later `repair()` on a recovered store recovers the catch. I1 must wire the wrapper only on a persistent store, or catch `service_records_unavailable` itself, before it goes live. No live caller exists today.

## Existing-engine example

```js
import {createSoloServiceRecorder} from './service.js';

// jobs was already created once by I1 with all its plugins/policies.
// so is the G16 backend bound to this account, using either durable store.
const records = createSoloServiceRecorder({jobs, store: jobs.store, now, so});
const result = jobs.finish(account, body, ctx); // G2 commits exactly once
records.repair(account, ctx);                  // synchronous, replayable
const view = records.state(account, ctx);
const sync = await records.syncSo(account, {...ctx, signal});
// On reload: create a recorder around the reloaded existing engine, then sync.
records.dispose();
```

For multiple accounts, inject `so: account => soBackends.get(account)` with distinct account-bound G16 backends. For offer/state presentation, existing-engine consumers may use `serviceTaskView`; this does not replace their policies or engine.

`createSoloServiceJobs4({store,tables,now,rng,so,soUnlocked=[]})` remains the convenience wrapper: it creates its original single G2 engine with unchanged `servicePlugins` and offer policies. Offers and state keep their synchronous shapes; finish returns the original synchronous G2 result after recorder repair. Invalid accounts still raise G2's original `Error('bad_request')` with `status:400` in the wrapper; the standalone recorder uses its documented `TypeError('service_records_account')`. Recorder failure after finish throws while preserving the already-committed G2 receipt. Explicit `syncSo` and `dispose` are additive. No implicit Sổ call is made by offers/state/finish.

## Mandatory self-review

Before handoff, rerun the final NX02 regression on candidate and unmodified BASE, compare the scripted wrapper golden, run the selector preflight and selected tests, review payment/XP/events and both-store crash evidence, scan changed runtime text with the repository brand scanner, check every REQUIRES/Provides with multiline JavaScript RegExp, and audit the file allowlist. Record item-by-item results and exact commands in `/work/evidence/nx02/self_review.md`; commit the report and changes before the final acceptance check.
