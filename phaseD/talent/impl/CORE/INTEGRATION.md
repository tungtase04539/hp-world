# TAL CORE integration v1 ? work in progress

BASE tonghop 5f4ac3b5; isolated worktree d-tal-core. No production connection.

Exports: `createTalents({db,now,ledger,authority,identity,modules})` in server/src/game/talent/core.js; state/command/observe/effects/erase/profile/catalog. `createTalentBridge` provides append/replay/workSlots and source hooks. Rules in js/shared/talent/core.js. SQL 190?193 uses D14 migrate and game schema.

Injection: nodesA/nodesB/applyA/applyB, role/group module instances, roleDefinitions. Runtime catalog fails 503 until actual catalog modules are explicitly installed. Never import fixtures in production. Module validate/create/join/action/leave adapters must execute on provided q; signatures are still being reconciled with real manifests. No arbitrary method dispatch or client facts.

Actions: frozen API v1 names and fields; role/group payload allowlist enforced before module validation. reqId UUID; canonical SHA256 fingerprint; account lock, receipt lookup before revision/catalog; response and ledger in one transaction.

| Legacy path | Adapter | State |
|---|---|---|
| server/src/game/jobs3.js | workSlots.reserve + jobFinished(q) | connected; source authority and D1 baseline unchanged |
| server/src/game/quest3_store.js | questClaimed(q) | connected for story chapter claim, zero retrospective XP |
| server/src/game/life2.js | fishFinished(q) | connected before cast deletion; server cast interval |
| server/src/admin/erase.js | talents.erase(q) | connected; CASCADE handles external Auth erase |
| server/src/main.js | api/talents registration | connected |
| js/net/net.js | talents.state/catalog/command/profile | connected using existing session |
| QUAN cooking | authority timing | missing: current cook is instantaneous; no fabricated XP |
| QUAN second counter | common cap/NPC limiter | pending A/ROLES integration; existing one-counter cap untouched |
| UI/profile/remote/phone | UI manifest | pending |
| STORY trial/overlay | STORY manifest | pending; choose_branch denied without verified trial |
| ROLES/GROUP/D10 | actual service adapters | pending; unavailable is 503 |
| Docker | js/shared + server/src existing COPY | CORE already included; module content still pending |
| Pages/i18n | modules manifests | pending; testOnly fixture excluded |

CPU: node --test server/test/talent_core.test.js. Full regressions and gameplay evidence will be recorded in TAL_CORE_REPORT.md. All listeners must remain 10400?10409; final integrated worktree 10480?10489. No filesystem scanning at runtime.

Checkpoint note (superseded by the current hook ledger below): late group bonus and rank storage were subsequently implemented; no claim of completed integration. Evidence fixtures use testOnly:true. No cleanup/purge of receipts or source claims; retain until account erase.

## Current hook ledger

| Authority/hook | Result |
|---|---|
| jobs3 accept/finish | workSlot + D1 wage/TAL observe in source q; baseline route/time/pay unchanged |
| quest3 claim | actual STORY mapping + original claim transaction; zero retrospective XP |
| STORY old claims | idempotent reconcile on state read |
| LIFE2 cast/reel | B deadline pinned at cast; fact before cast deletion, same q as inventory/receipt |
| QUAN cook | no XP: legacy operation lacks active timing evidence |
| QUAN second counter | absent; existing shared account cap untouched, no second-counter ACK |
| LIFE/chess/sport | B authority helpers not connected |
| HOME/interior/exploration/vehicles | fact intake exists; evidence adapters pending |
| ROLES | actual signatures + durable store; rolePlan/action/routes/inventory/seats/D1 pay absent =>503 |
| GROUP | actual factory/store/rank modifiers; authority/inventory/D10 absent =>503 before create ACK |
| D10 | no fake merit; award adapter pending |
| profile | authenticated existing route + verified public projection + UI title/badge |
| remote world names | identity/netId cache and badge transport pending; no new tick packet |
| UI phone | real A/B catalog, level0, existing net.talents session transport |
| i18n | explicit A/B/STORY/UI namespaces in existing loader |
| STORY overlay | metadata after base content; append closing display text only |
| trial | actual facade + durable adapters via app talentStory; public transport pending below |
| outbox | source append + event rows; at-least-once worker outside tick, stable eventId |
| erase | JS + secure Auth cascade scrub containing instance JSON; no account cache |
| Pages | js/css rules + exact talent SVG/story/group content; fixtures excluded |
| Docker | explicit content/talent, js/talent, CSS/icons, existing shared/server COPY; build unverified |

## Compatible proposals/reproductions - frozen keys unchanged

1. STORY exports startTrial/trialAction but HTTP v1 has no trial kind. choose_branch only has branchId. Internal app talentStory is available; UI cannot securely submit trial through this schema. Need an approved quest3 service-intent adapter or additive trial endpoint. Fresh level0 account choosing craft receives story_required; public trial transport is absent. CORE added no alternate command key or client milestone field.
2. A/B t1 has milestone talent.trial.chosen. UI model.nodeState also tests it when a branch is already open through story. Repro: unlockedBranches=['trade'], milestones=['story.1.3.claimed'], level1 => UI incorrectly gates trade.t1; server allows. Compatible UI fix: tier1 checks unlockedBranches; retain later milestones. CORE did not alter package catalog/content.
3. A applyA returns resolved absolute values, B percentage deltas. Rank uses canonical NodeDef effect.value filtered by real discipline effectKeys (CORE rankModifiers), not mixed gameplay values. Gameplay keeps each authority helper and pinned baseline.
4. Additive internal workSlot table in192 changes no client field. Missing D1 payWork adapter refuses503; no generic role wage.

## Evidence scope

Temporary detached tal-core-merge starts at tonghop and contains real manifest source files plus CORE changes, not fixture UI. These are snapshots of parallel work, not final dependency commit certification. A/B contract test uses TALENT_A_ROOT/TALENT_B_ROOT to read their real worktrees. Restart test runs two separate OS processes sequentially; simultaneous PostgreSQL workers are not claimed from PGlite. Docker Desktop engine was unavailable locally.
