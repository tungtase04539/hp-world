# NX01_FOOD_PROOFS_V1

`SO_FOOD_TX_VERSION = 1` (`js/v2/solo/so.js`) and `FOOD_PROOFS_VERSION = 1`
(`js/v2/solo/food_proofs.js`) publish a synchronous, local solo producer for G4
learning over the real G16 Sổ. This is local evidence, with no online
entitlement, payment, XP or item acquisition authority.

## API

```js
createSoloSo(options).foodAdapter({proofs})
// -> frozen {read(q), write(q, next), proofs}, or {ok:false, code:'unavailable'}

createSoloFoodProofs({
  store, catalog, npcs, anchors, paths,
  now, position, raining, signal, isCurrent
})
// -> frozen {captureFind, captureTaste, find, taste, teacherNear, dispose}
// -> {ok:false, code:'unavailable'} when required ports/storage are unavailable
```

`catalog` is the validated G4 `createFoodCatalog` result. `npcs` is the array of
G12 `fromInterim` records (`npc.nNN_slug`), with the parsed NPC80 anchors and
paths. The producer snapshots those G12 inputs. Canonical G4 sellers/teachers
use `nNN_slug`; the producer resolves that ID to the corresponding G12 record.
Aliases from the catalogue are accepted and events always store canonical food
IDs. A null seller falls back to that food's teacher; a non-null seller never
falls back to another NPC. G4 tea/coffee jobs classify consumption as `drink`;
other food jobs classify it as `food`.

`now()` supplies UTC milliseconds. `position()` returns finite `{x,z}` (an
optional `y` must also be finite). `raining()` returns a boolean. These functions
are trusted simulation inputs. Request bodies cannot override them. Optional
`isCurrent()` defaults to true; a false value, aborted `signal`, disposed
producer or failed synchronous port fails closed.

| Method | Exact input and result |
| --- | --- |
| `captureFind({requestId,foodId})` | Frozen `{ok:true,evidenceId,foodId,stage:'find',atMs,replayed}` or `{ok:false,code}`. |
| `captureTaste({requestId,foodId,consumptionId})` | Same success shape, with `stage:'taste'`; `consumptionId` is the actual G10 idempotency key. |
| `find(q,account,{foodId,evidenceId})` | Exactly frozen `{npcId,atMs,verified:true}` or `null`. |
| `taste(q,account,{foodId,evidenceId})` | Exactly frozen `{npcId,atMs,verified:true}` or `null`. |
| `teacherNear(q,account,npcId)` | Boolean, recomputed for every invocation. |
| `dispose()` | Returns `undefined`; idempotent and terminal for that producer. |
| `read(q)` | Detached `{entries}` learning view, or `{ok:false,code:'unavailable'}`. |
| `write(q,next)` | Frozen `{ok:true}` or `{ok:false,code:'invalid_recipe_state'|'unavailable'}`. |

All methods above are synchronous. Unexpected `write` I/O or lifecycle failure
throws an `Error` with `code:'unavailable'` so the caller's transaction rolls
back, including a port which writes and then returns a thenable. Validation
failures return the structured errors above; G4 promotes these to transaction
rejection. `requestId` and `evidenceId` match
`[a-zA-Z0-9_.:-]{1,160}`. `consumptionId` follows G10's
`[a-z0-9_.:-]{1,160}`. Food IDs must be catalogue IDs or its declared aliases.
Capture bodies have exactly the listed keys. Additional fields, including a
receipt DTO, a timestamp or `verified`, return `invalid_request`.

Capture errors are `invalid_request` (shape/ID), `unknown_food` (catalogue
membership), `conflict` (changed request replay or reused consumption),
`invalid_proof` (damaged replay evidence), `invalid_consumption` (missing or
nonmatching G10 receipt), `npc_absent` (seller not available at work within
4 metres), or `unavailable` (persistence, synchronous ports, clock or lifecycle).
Proof lookup returns `null`, and teacher lookup returns `false`, for rejection.
G4 translates these into its existing `invalid_proof`/`teacher_absent` results.

## Transaction and ownership

Use the same `createLocalSoloStore` instance for G10, G16, the producer and G4.
Its supplied `q` is the store object itself. Ports reject a different `q` or an
account other than literal `solo`. The adapter never starts a transaction and
never calls the public async Sổ `confirm`. G4's existing single `store.tx`
contains proof reads, Sổ writes and lesson/request receipts.

`read(q)` uses G16 normalization/response validation and detaches the learning
view. `write(q,next)` verifies G16 membership and entries, existing timestamps
and ordered `tim/nem/hoc` progression. It accepts at most one newly added stamp
per call, matching the G4 transition, and rejects deletion, regression, changed
old timestamps or edits to another page. The real G4 authority/reducer still
owns canonical seller/teacher, stage and lesson validation. Only changed food
entries are copied into `root(q).state.entries` under `hp3d.v2.so.v1`; other
accounts, photos/claims, G16 receipts, fish/mission evidence and told stories
retain their values. Neither port emits events.

G4 returns completion emits only after the outer transaction returns. A throw
before its receipt commit rolls back Sổ, lesson/request receipts and any proof
namespace changes under that same `q`. Thenable adapters are rejected inside
the transaction. Persistence is checked before and after commit; G0's existing
quota fallback may retain an in-memory copy, but this API reports unavailable
and does not return a completion emit. Reopen a durable store to inspect saved
data after a storage failure.

Both the explicit `createStandaloneSoStore` and `createSoloSo`'s default
standalone fallback refuse `foodAdapter`; their existing `state`/`confirm` API
continues to work. A standalone store cannot own G4/G10 keys in one transaction.
Source correction to APPROACH C3: fresh I1 already assigns
`game.soOptions.store = solo.store` in `integration/boot.js`; `startSo` reads
that option in `so_boot.js`. The legacy/default path is standalone. Importing
standalone data or bridging stores belongs to integration; NX01 does not edit
`so_boot.js` or perform that migration.

## Durable records and time

The new logical key is `v2.food.proofs.solo.v1` inside the G0 document, containing:

```js
{
  version: 1, scope: 'solo', nextSerial: 2,
  events: {
    'foodproof:solo:1': {
      version: 1, scope: 'solo', evidenceId: 'foodproof:solo:1',
      requestId, foodId, stage, npcId, atMs,
      position: {x,z}, raining,
      consumptionId: null, consumptionBytes: null // find
      // taste stores the G10 key and exact serialized durable receipt instead
    }
  },
  requests: {
    ['capture:' + requestId]: {intent, evidenceId, eventBytes}
  },
  consumptions: {['consume:' + consumptionId]: evidenceId}
}
```

Events are append-only through this API. Capture request intent includes the
stage, original requested food ID (including alias spelling), and, for taste,
the consumption ID. Identical replay returns the original evidence ID/time;
changing any intent field conflicts, including changing alias spelling.
Each consumption can back only one taste event. The event/request byte binding,
receipt snapshot and consumption index are rechecked through the supplied `q`.
This detects damaged records; it is not cryptographic protection against a
device owner coherently rewriting local storage.

G10's actual key is `v2needs:solo:receipt:<consumptionId>`:

```js
{
  intent: {action:'consume', kind:'food'|'drink', id:canonicalFoodId, tasty:boolean},
  result: {bungNo:number, suc:number,
    effects:{moveMul:number,canRun:boolean,heavyTaskMul:number}, buffUntil:number}
}
```

The producer requires this durable receipt, the matching action/kind/canonical
food, finite successful needs values and consistent effects. `tasty:false` is
valid; `tasty:true`, `buffUntil` and a copied DTO alone authorize nothing.
The receipt is unstamped. `atMs` is when this producer observed the receipt
and current seller presence. There is no `consumedAt` and no assertion that
consumption happened at the seller or after finding the food. G4 separately
enforces ordered observation/stamp times. Confirmation rejects future evidence
and mismatched food/stage/account/receipt, and checks the historical captured
NPC presence against G12.

Every capture and every teacher check uses one trusted time/weather/position
sample with `npcStateAt`, `gameTime` and `gameHourFloat`. Presence requires a
known talkable NPC, at work and stationary, at distance `<=4` metres, matching
the existing NPC80 interaction radius. `teacherNear` samples again at lesson
start and finish via the unchanged G4 authority; no boolean is cached.

## Composition for the integration owner

```js
const so = createSoloSo({store: solo.store, catalog: soCatalog, now,
  position: playerPosition, hour, weather, signal, isCurrent});
const proofs = createSoloFoodProofs({store: solo.store, catalog: foodCatalog,
  npcs: npcRecords, anchors, paths, now, position: playerPosition,
  raining, signal, isCurrent});
const food = createSoloFood({store: solo.store, tables, catalog: foodCatalog,
  plugins, rng, now, so: so.foodAdapter({proofs})});

// Trusted host invokes capture only after its validated action.
const found = proofs.captureFind({requestId: findRequestId, foodId});
if (found.ok) food.confirm({requestId: confirmFindId, foodId,
  stage: 'find', evidenceId: found.evidenceId});

// G10 consumption is owned by the validated acquisition/consumption flow.
const tasted = proofs.captureTaste({requestId: tasteRequestId, foodId,
  consumptionId: existingG10ConsumptionKey});
if (tasted.ok) food.confirm({requestId: confirmTasteId, foodId,
  stage: 'taste', evidenceId: tasted.evidenceId});

const lesson = food.startLesson({requestId: startRequestId, foodId});
// Run the stored lesson task with the real mount and submit its canonical log.
// food.finishLesson({requestId: finishRequestId, lessonId, events});
// Dispose both services with their owning session.
```

I1 still must supply trusted NPC/time/weather/player inputs and invoke captures
from validated actions, then wire acquisition/lesson UI. NX01 only publishes
the producer and adapter. A passing authority test is not a complete acquisition
UI or browser gameplay acceptance.
