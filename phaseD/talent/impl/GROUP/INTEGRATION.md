# GROUP v1 — handoff to CORE

Status: module/fixture contract, **not integrated gameplay acceptance**. Sources frozen in the shared `phaseD/talent/TALENT_*.md`; this package does not edit them. Branch `d-tal-group` is the pre-created isolated worktree from tonghop 5f4ac3b5.

## Imports and exports

- `content/talent/group/catalog.js`: `missionDefinitions`, `disciplineDefinitions`, `groupStrings` (VI/EN original content).
- `server/src/game/talent/group/index.js`: `createGroupModule(deps)`, `snapshotRoster(q,{members,discipline},deps)`, `rankFor`, definitions, payload `validate`.
- Command methods return `publicGroup(state)` projections: canonical step/next role and participant public state, never raw talent nodes, reservations, membership timestamps or step source evidence. Keep complete state inside instance store. CORE may enrich public member display names through existing identity/privacy policy.
- `server/src/game/talent/group/store.js`: `createGroupStore({now})` implements the instance adapter using CORE migration192 and caller q, no new schema. Inject as `instances`. CPU PGlite test checks rollback, durable restoration, active uniqueness and completed memberships released. CORE must release reservations/settle interruption evidence before erasure.
- `server/src/game/talent/group/talents.js`: `createGroupTalentAdapter({snapshot,effects,lockRank,observe,intervals?})` implements the GROUP-facing talent wrapper. Inject CORE's transaction-local snapshot, pure effects and observe, plus seasonal floor persistence. It observes base before a separate `group_bonus` fact in the same q only for25%;0% practice emits no bonus fact. If activeSeconds excludes gaps, the trusted `intervals(q,fact)` callback must supply ordered, non-overlapping verified intervals matching that duration; absent callback fails503 rather than paying AFK time.
- `js/talent/group/rank.js`: `rankFor`, `partyRank`, `competitionRules`. Modifiers are a flat effect-key object; pct values are percentage points (25, not .25). Fixed batch/pose counts use 4→5 baselines. Apex is derived from server nodes when snapshotting, independent of primary badge.
- `js/talent/group/view.js`: `mountGroupView(container,{lang,solo,sendIntent,onError}) → {destroy}`. Embed catalog/create panel in existing talents/club app; no second registration/platform. Solo is read-only. CORE transport owns pending UUID, revisions and retries; preview does not grant local progress.
- Same file `mountGroupSession(container,{instance,accountId,lang,solo,sendIntent,selectPhoto,onResult,onError}) → {destroy}` renders consent/join, owner assignment, ready/practice, current step, finish and leave. `selectPhoto()` is the existing D4 picker returning an owned photoId; no URL upload/input. `onResult` asks CORE to refresh the authoritative session and remount; the panel never advances optimistically. Supply a member `displayName` via the existing identity service, or it uses neutral numbered labels. CORE can expose a safe projection: id/instanceId, missionId, state, revision, ownerId, members(accountId,roleId,ready,displayName), practice, variantChoice, replacementUntil, nextStepId (explicit null when all complete), nextRoleId. Keep private reservation/evidence/roster node data server-side.

`manifest.json` lists explicit imports/hooks/catalog/i18n/Pages/Docker. No filesystem discovery at runtime. Add the view import and page file when connecting the existing app. `groupStrings` keys use `talent.group.*`; mission action IDs are canonical `mission.<missionId>.step.<1..4>`.

## Calling convention and transactions

CORE dispatch: `module.validate(q,accountId,body,snapshot)` then `create/join/action/leave(q,accountId,body,snapshot)`. The fourth argument is optional and ignored; server snapshots are read again using the supplied q. CORE must lock the complete member account set in UUID order **before** the instance/club; serializing only the command actor is insufficient. Instance store must load with row lock, use CAS/revision for competing joins, persist complete state/catalog/roster/steps, enforce one active session across ROLE/GROUP/jobs as appropriate and cascade erasure. No in-memory product store or database call in tick.

CORE owns receipt lookup before revision, frozen fingerprint, transaction rollback, revision increments, receipt + outbox commit before ACK. Calling module methods directly is trusted server-only; never expose another route. Retry a committed request through CORE returns its stored response without re-running completion. Source completion key stays `completion:<instance UUID>:<account UUID>` for D10 and receipt claims. Module uses q for every mutation and throws typed `service_unavailable`503 for absent required adapters.

## Adapter extensions requiring CORE wiring (compatible, no frozen key change)

The minimum frozen deps do not define instance persistence, membership lookup, step evidence or transaction-local talent reads. This module asks CORE to provide the following wrappers; do not pretend legacy already exports them:

```js
instances.load(q, instanceId) // locked complete state or null
instances.save(q, state) // talent_instances.config + members/steps/roster in migration192
instances.claim(q, accountId, instanceId) // active uniqueness, transaction locks
instances.release(q, accountId, instanceId)
instances.erase(q, accountId) // cancel affected roster and release peers, not just owner
instances.forAccount(q, accountId) // locked group states, including member-owned relationships
talents.snapshot(q, accountId) // store snapshot, NOT talents.state (nested tx)
talents.modifiers(q, snapshot, context) // flat merged A/B effect-key values
talents.lockRank(q, accountId, discipline, bracket) // max floor within current D10 season
talents.observeGroup(q, factWithBonusPct) // union original intervals + group bonus
clubs.membership(q, accountId, atMs) // {id,joinedAt} or null, from D10
policy.canJoin(q, accountId, otherIds) // invitation/accept + block/privacy gates
authority.step(q, {instance,step,accountId,npc,payload,position,receivedAt})
// -> {verified:true, sourceId:'talent_group:...', items?:[{itemId,qty}]}
authority.completion(q, instance) // one verified activity fact per current human
```

Frozen methods used unchanged: `clock.now`, `positions.accepted`, `photos.ownsInGame`, `inventory.reserve/consume`, `policy.canPlay`, `clubs.award`. CORE adapters must not silently ignore `bonusPct` or acknowledge unsupported awards. `clubs.award` must enforce account/day cap24 merit/12 points across clubs, dedupe the completion/source job claim and apply D10 eligibility/Google/block/age policy inside q. Module excludes mid-session joiners from merit, verifies unchanged club membership including joinedAt, never pays cash or calls job payout. Full four humans get12/6; small/NPC practice gets no group merit or bonus.

`observeGroup` must keep +25% inside720/day, bonus only verified session intervals, original VN day even when confirming after midnight, no overlap/double XP with jobs. The current CORE development source now accepts canonical `completion:...` for talent_group and implements `kind:'group_bonus'`; the supplied adapter uses this support with separate deterministic talent_group bonus source IDs. Forwarding `bonusPct` directly to CORE observe without emitting a bonus fact would still omit25%. CORE owns the actual SQL cap/union calculation; integration must verify it through the adapter, including restart and late confirmation. No frozen key changes are requested.

Read-only CPU check against committed A eb36880a, B ef3241ba and ROLES0350a117: `node tools/qa/tal_group_ab.mjs --a C:/Users/Admin/hp-world-work/phaseD/d-tal-a --b C:/Users/Admin/hp-world-work/phaseD/d-tal-b --roles C:/Users/Admin/hp-world-work/phaseD/d-tal-roles`. Their40 nodes return canonical percentage deltas (A cooking20, B shuttle25). Low-points cooking ranks skilled, crafting/shuttle25% rank expert; all8 canonical role IDs match mission roles and apex nodes. Use CORE effects.modifiers directly through the supplied adapter; actual physical ms/mm remain the A/B authority parameter layer. GROUP tasks require t3, so reuse trusted ROLES controllers without calling exclusive role_create and imposing its t5 gate. This validates catalog agreement, not merged gameplay; CORE was still uncommitted at the last dependency check.

## Action schema and real service obligations

Only `ready/assign/perform/checkpoint/finish`; payload whitelist `{stepId?,targetId?,optionId?,memberId?,itemId?,quantity?,photoId?}`. Unknown fields/timestamps/prices/XP/completed rejected. Only owner assigns consenting joined members; t3+ required, distinct roles/accounts. `assign`: memberId+optionId canonical branch. `ready`: empty or owner optionId `practice/small/trio/full`. Default two/three humans start ordinary small/trio variants: four simpler tasks rotate across the actual assigned roles, no phantom extra role and no25% bonus, base10/5 merit eligible. Owner may choose practice before the last member is ready, with up to3 NPCs filling absent roles; one-human start requires explicit practice. Four-human version keeps the four original roles. NPC practice has no group merit/rank/bonus.

Ordered step validation and a fresh accepted STATE≤2500ms happen before authority. Only current assigned human, or practice owner requesting the missing NPC step, may act. Real authority must validate actual multi-action counts (4 ingredients/portions/guests/assembly/relay legs,2 route stops,3 cues), route registry/mode/speed/epoch/interior room, server timing/network compensation, valid recipe/stock and bound competition supplies, clear pedestrian paths, cue quality, original music, guide regrouping without teleport. Returns evidence only after underlying gameplay action. PHOTO additionally requires D4 ownership for the submitting human. Ingredient/material reservations are consumed in the successful cooking/assembly step's q (original craft role), and marked in persistent state; finish consumes only remaining reservations. A later failed stage does not refund consumed materials. Recipe authority validates the reserved ingredients without consuming a second copy. A failed craft step rolls back consume and progress together. Unconsumed inventory remains reserved for retry and is released when the last human leaves and the60s window expires. Erasure hook must release unconsumed reservations.

`evidence.js` additionally rejects an ACK with only `verified:true`. `authority.step` result must include matching `kind`, integer `completedCount`≥required, and `practiceNpc:true` for an NPC action. Inventory needs server recipe ingredient IDs/positive quantities (four distinct ingredients for dinner); checkpoint needs `routeVerified:true`, matching `epoch/room`, `mode` (water/walk separated), finite `speedMps≤maxSpeedMps`; act needs `timingVerified:true,inventoryVerified:true` from the authoritative action service; photo needs `originalInGame:true`. These are server evidence extensions, not new action payload keys. Ordinary small/trio stages carry `originalRoleId` and effective `roleId`; authority must use the simpler variant without granting another branch's talent powers.

`module.erase(q,id)` enumerates affected GROUP instances, releases every unconsumed reservation and peer active claim, then deletes through the store. Call it before CORE's base account/FK erasure; all operations share the erasure q. SQL store includes `forAccount`; no deleted identity remains in a surviving GROUP JSON snapshot.

The store also redacts erased member/owner IDs from other accounts' GROUP `talent_receipts.response.result` before deleting the affected instances; surviving reward/revision and intent hashes remain unchanged. This is the erasure exception to returning a byte-identical old receipt. CORE must likewise redact any GROUP event payload snapshots it later chooses to keep in other accounts' outbox, in its shared erasure hook.

At finish minimum12/16/16/20min enforced; authority reports actual active intervals (not elapsed standing time), no chat/mic inspection. Module's duration floor is specific to new GROUP missions, not jobs3. Step source IDs cannot replay within instance. Core store persists them in talent_instance_steps. Server-only fixture authority is deterministic and testOnly; **never import it into product**.

Leave:60s replacement window. Only the departed role may be replaced, same frozen per-member bracket, same catalog; the existing members' roster remains frozen. No new bonus after a departure. After60s switch to practice, retain already completed steps/reservations and use NPC for missing roles. General joins and reassignment while active are refused. A replacement's XP interval begins at their join; they get no D10 award. Partial XP for a departing member must be observed by CORE's generic interruption hook; module does not fabricate it.

Schedule `maintenance(q,{instanceId})` outside simulation tick for active instances (with the same sorted-account/instance locks). It also detects missing/stale accepted STATE (>2500ms) or lost play/rank policy and starts the same60s window without trusting a client leave packet. `positions.accepted.at` must represent the last accepted STATE, including stationary heartbeats, not just last movement. A session disconnect hook should enqueue this maintenance; a bounded periodic worker must revisit the deadline so a vanished client cannot leave peers stuck forever.

## Competition hooks CORE must connect

All13 discipline definitions rank by earned points, effective relevant power and season floor; team=max. Roster snapshots freeze nodes/effects/revision/catalog and mission definition. `competitionRules` provides server config; LIFE chess must apply216/360 only to eligible player's clock, no hints/engine, post-game replay. Race server uses same stability/cargo and standard vehicle; street speed remains1. Sport windows216/300ms; craft timing240ms and5 portions with bound materials. Heritage/social effects use A/B catalog, no answers, no ranked pause; D4 photos/D10 identity voting stay one vote/no self vote, pose weight1. Mixed club stages reuse each real authority and D10 season/decorative rewards, no cash. Do not use this config as proof those legacy hooks are connected.

## Checks and remaining gates

CPU: `node --test tests/talent/group/*.test.mjs`; browser/preview only through `node tools/qa/gpulock.mjs run --gpu igpu -- C:/PROGRA~1/Git/bin/bash.exe tools/qa/tal_group.sh`. Static listener10450, no additional product listeners. Existing regression runners: `node --test tests/pages/*.test.mjs tests/wave7_*.test.mjs`, `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/*.test.mjs`, server `npm test`.

Fixture scenarios include v1 zero/trial/full/dual/unspent/gate/719XP/VNmidnight/respec/roster/NPC/missing service/retry/VI-EN. These do not replace CORE SQL/receipt/budget tests. Gates still needing merged CORE/A/B/ROLES: SQL atomicity/restart/race/receipt; cap24/12 account not club; bonus720 and late VN-day attribution; source-job doublemerit; erasure/release; real4-client and2-client+NPC HTTP/WS journeys; online policy and fully connected app/competition UI. Browser screenshots of base city/isolated panel certify neither integrated GROUP gameplay nor street performance.

Port limitation in the pre-existing required regression runner: `server/test/helpers/client.mjs:bootTestServer` hardcodes `{game:0,admin:0}` and opens ephemeral OS ports. This package has not edited that legacy file; initial mandatory npm regression therefore does not certify the strict10450–10459 listener gate. Owned QA listener is10450; GROUP unit/PGlite tests have no listeners. CORE/coordinator must supply a runner override for legacy ephemeral binds before claiming that gate; do not silently count this as compliant.

CORE should add `tools/qa/tal_group.sh text eol=lf` to its owned legacy `.gitattributes` when wiring. Current repo `core.autocrlf=true` and no existing matching rule; GROUP cannot edit that legacy file under the ownership table. The current worktree script is LF and passes bash syntax/run checks. `HPW_GROUP_SESSION_ONLY=1` selects the small isolated session UI test through the same .sh/gpulock/port10450 path; it avoids repeating street diagnostics after street checks already passed.
