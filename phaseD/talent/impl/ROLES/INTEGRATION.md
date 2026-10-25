# ROLES - contract handoff v1

Status: module/contract implementation, **not integrated gameplay acceptance**. Base 5f4ac3b5 on existing dedicated d-tal-roles worktree. CORE/A/B branches still point to base; work-in-progress CORE source was inspected read-only at 01:07 local. No legacy file changed. Import manifest.json explicitly; do not scan runtime filesystem.

## Stable exports and call envelope

`server/src/game/talent/roles/index.js`: `roleDefinitions`, `createRoleModule(deps)` returning `validate/create/join/action/leave/maintenance/erase`.

- create({q,accountId,roleId,config})
- join/leave({q,accountId,instanceId})
- action({q,accountId,instanceId,actionId,payload})
- maintenance({q}), erase({q,accountId})
- validate({roleId?,actionId?,payload?}) throws typed `code` errors.

CORE positional validate(q,id,body,snapshot) and action methods(q,id,body,snapshot) are supported as well as envelope calls. q must be CORE's transaction, after receipt lookup/fingerprint and account/revision lock. Return value is an instance, wrapped in CORE CommandResult only **after commit**. Error rolls back every reservation/seat/workSlot/consume/source claim. No commit or publish inside module. `stateInTransaction` must use q, never global db (PGlite deadlock). Receipt retry bypasses module; calling perform twice is not a substitute for receipt replay.

Definitions use exactly trade/drive/craft/social/river/heritage/sport/arts, <branch>.t5, talent-1, role.<branch>, role.<branch>.step.<n>. UI modules each export mount(container,deps), with injected definition, transport.state/command, accountId, choices from server catalog, optional selectPhoto and opt-in audio.enable. `update(instance)` restores authoritative session. UI retains UUID and payload after ambiguous failure; definitive response permits a new intent.

## Minimum frozen adapters used

positions.accepted; inventory.reserve/consume/release; seats.claim/release; routes.resolve; photos.ownsInGame; policy.canPlay; workSlots.reserve/settle; clock.now. All receive original q when transactional. No direct wallet/XP/DB access. talents.completeRole performs trusted interval/source claim and bound rewards, with practice flag, ranked:false. Never award practice rank/merit. WorkSlots settlement delegates actual jobWage and common daily accounting; no module money amount. Boat input is a server integrator, not an extra HTTP action.

## Compatible adapter extensions proposed (not frozen API changes)

The minimum frozen API does not specify instance persistence or cue/recipe/QUAN/boat proof. Missing authority methods below deliberately raise service_unavailable. A default durable ROLES store is now implemented against schema192; custom talents.roles remains optional. They are proposals for CORE, not claims that legacy already supports them:

- talents.roles.insert(q,instance), lock(q,id), save(q,instance), activeFor(q,id), live(q), forAccount(q,id), erase(q,id). Lock/saves backed by talent_instances/members/steps; unique active membership and resource lock in same q, no RAM production store. `live` bounded batches; CORE runs maintenance outside tick. On restart expire live sessions transactionally, retain completion receipts and inventory.
- talents.stateInTransaction(q,id) -> verified snapshot.
- talents.completeRole(q,instance,member,{sourceId,practice,ranked:false}) -> trusted role completion; derive activeSeconds from accepted input evidence, not instance elapsed alone. No P2P commission/ticket/tip. Persistent dedupe per sourceId; no merit in practice.
- policy.rolePlan(q,id,{roleId,config,position}) -> server catalog plan validated by constraints.js. Config allows pointId/routeId/format free|practice only. No coordinates/items/reward from client. Plan resolves inventory recipe and host/site consent. See exact required fields in constraints.js and fixture; these fields are adapter-local, not new intent keys.
- policy.prepareRole(q,s), activateRole(q,s), closeRole(q,s), suspendRole(q,s). QUAN2 adapter must use account inventory, one NPC token bucket >=30s and shared 18000 cap under account lock (not a ROLES wallet). Close/suspend cancels unserved orders and boat entitlement; never delete stock/money. Drive activation validates 2–4 drivers (NPC may fill practice), four tickets and owned/session vehicle/seat entitlements; sport locks four-person brackets/discipline rules; social 2–4 collaborators, 4–8 NPCs; arts 2–4 performers, 1–3 original sets. Free practice may use NPC fill. All are real writes/authority, no success-only stubs.
- policy.roleConsentAllowed(q,id,s) -> both-way block/invite cooldown/eligibility (join itself is accept).
- policy.verifyRoleAction(q,s,id,{actionId,payload,position,at}) -> {verified:true,passed:true,...trustedEvidence}. Must actually verify minigame cue, recipe step, preset choice, quality thresholds social>=75%, arts>=70%, and per-role authority; failure must not advance. Craft meal: 4 reservations, one portion consumed at each accepted step, each exactly once, bound QUAN delivery; handcraft four steps and first cosmetic only. No auto-success/default input. UI currently basic action controls; detailed cue/minigame presentation still needs completion alongside these proofs. controllers.js independently checks role-specific service evidence; see its fields, not a success-only stub.
- routes.verifyRoleSegment(q,s,id,acceptedPosition,previous) -> boolean from accepted server path/epoch/seat evidence, **not endpoint alone**. Water mode only verified river mesh, 3 checkpoints, max6m/s; land/lake/out-of-route segments false. Tour 3–5 points, 300–1000m, no teleport, one 60s pause to implement through authority. First segment must include start/entire path. Do not accept raw client path.
- workSlots.release(q,id,slotId,key) releases unsettled reservation; settlement and release idempotent. Paid instances reserve 10-minute new-role slots, never change old jobs3 baseline floors. Drive coordinator unpaid unless explicitly assigned a driving step.

## Hooks CORE must connect

Register role command dispatcher and catalog; trusted maintenance + erasure transaction; respec rejects active complete sessions, removing t5 closes second stall while retaining stock. Lease owner heartbeat via active ready every5s; 15s suspend, owner reconnect permitted60s (join refreshes epoch), expiry cleans unconsumed items/seats/work reservations. Full snapshot returns member/step progress for rejoin. Current role_join must be privacy-filtered and instance roster is not public profile.

Attach boat renderer `js/talent/roles/boat.js` and authoritative `advanceBoat` to existing input/STATE authority via CORE; this integrator is not yet wired to world or network. Driver+3 guest seats and bound boat plan are required; no assumption xe2 has boats. Attach accepted seats to rendering; clients cannot choose epoch/seat authority. No DB in tick.

Pages/Docker/i18n allowlist in manifest. Do not ship tests/fixtures/QA files. No root KNOWLEDGE change from ROLES.

## Validation and limits

CPU: node --test tests/talent/roles/*.test.mjs. Frozen snapshot cases in fixtures.json, all testOnly; module fixture explicitly fakes authority for unit tests only. Browser: node tools/qa/gpulock.mjs run --gpu igpu -- C:/PROGRA~1/Git/bin/bash.exe tools/qa/tal_roles.sh. Port10440 only. Trap HTTP and browser finally. Eight UI screenshots and quick_review outside repo at ../talent/roles-evidence: contract previews, **not activity/gameplay/performance evidence**.

Red until CORE/A/B adapters: durable receipt/crash/multi-process verification; QUAN2 race <=18k; real no-overlap jobWage; real online two-client flow; four-person sport/NPC roster; actual gameplay eight activities, lite/full tier+gpu evidence; cue minigames/quality and NPC simulation, tour pause and richer cue/minigame UI. No acceptance claim from success-only fixture. If coordinator cannot provide adapter extensions, keep service_unavailable and resolve compatible proposal before merge.

## CORE working-copy compatibility checked

Read CORE core.js and migration192 at 01:07 local, without modifying them. Positional dispatch is accepted. Default `store.js` stores the namespaced instance inside config.roles with canonical columns, memberships and steps synchronized in the same q. Uses schema192 without a migration. PGlite contract checks rollback, unique active member, durable reload and terminal membership release. CORE bridge currently has reserve/settle but no release; release remains a required compatible extension. Never mark this gap successful.

UI owner heartbeat runs every5s (role_join while preparing, ready while active), using the exact current revision and preserving ambiguous UUID. destroy clears interval, handlers and listener audio. No DB query per frame. Audio exports three original synthesized motifs and stays silent until listener enables it.

Drive assignment uses payload {targetId: serverTicketId,memberId}; other roles use {stepId,memberId}. Four unique ticketIds are required in the trusted drive plan. memberSteps keeps each driver's progress; all assigned drivers must finish before settlement. Step sourceId includes accountId, so same step for four drivers does not collide. Each driver currently gets at most one ticket per instance.

CORE must pre-lock the authoritative roster accounts in UUID order before instance/resource locks. Repro to integrate: owner finish holds instance while member respec holds member account; a reversed lock order can deadlock when completion pays member. Never add global DB queries or inner transactions to hide this. Native integration and deadlock/retry checks remain red.

Final factory wiring: modules.role=createRoleModule(roleDeps); modules.roleDefinitions=roleDefinitions. Supply talents.stateInTransaction with apiVersion1/catalogVersion talent-1/nodes from the real service. Startup recovery calls maintenance({q,restart:true}) in bounded batches before admitting sessions; this expires unfinished instances and releases only unconsumed items. Completed receipts/ledgers stay CORE-owned.

Privacy: compactRoleEvidence stores an allowlisted service proof, not arbitrary metadata/chat/voice. Account erasure cleans expired reservations without requiring the deleted account to remain playable. Last checks: 47 own unit/contract cases passed, including UTF-8/NFC titles, per-driver completion and restart cleanup.

Salary eligibility: river/heritage reserve and settle only the owner worker. Guests never receive a role wage. Drive reserves one slot per assigned driver with its own completed ticket proof. Native failed/partial-activity XP must come from trusted service intervals in its source q/outbox, never from elapsed instance time, chat or clicks.

A/B committed catalogs checked read-only: A eb36880a, B ef3241ba; all8 t5 nodeId/roleId/effectKey contracts pass. CORE remains the native integration gate. Final UI preview passed8 VI/EN mounts, offline/retry and ACK roster restore with0 pageerrors; no city/gameplay/performance certification.
