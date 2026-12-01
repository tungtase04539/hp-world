# TAL CORE - 26/10/2026

F-TALENT review repair (26/10): C5b opens craft after chapter2 and drive/river after chapter4. The shared chapter map also drives phone hints, with V2 titles while STORY2 is merged separately. LIFE successful moves/kicks/on-beat exercise/observed walking checkpoints now feed private `createLifeEvidence`; polling, spending, joins, misses, epoch changes and gaps >=5min earn nothing. Migration194 stores exact server facts in `game.talent_life_facts`, protected by the standard migration RLS/revocation runner and cascading account erasure. Source writes, XP, late co-play adjustments and receipts share the LIFE transaction. Same-room chess/shuttle/rhythm can award +20/+35/+50 and a prior-guild +25 on actual overlapping intervals; accounts are deduplicated. Walking has a per-account scope because lap endpoints cannot prove 50m overlap. Never use this collector for arbitrary elapsed online time. QUAN state resolves `createEffectsA` against the server snapshot, and craft.t1 exposes the next three recipe steps and ingredient readiness before cooking. These repairs do not supply the absent role/group authority adapters, two-stall schema, timed QUAN/exploration sources, or ordinary party proof for jobs/fishing; those acceptance gates remain open. Regression: `server/test/talent_review.test.js`.

Isolated d-tal-core from tonghop 5f4ac3b5. No push/deployment/production migration.

LIFE evidence requires a validated chain of at least3min for chess or2min for other LIFE activities. Rhythm input gaps must be <=2500ms, shuttle gaps <=12000ms; a5min gap resets every chain. Polling cannot bridge those gaps. Detailed review disposition and final validation: [F-TALENT report](../../../phaseD/talent/F_TALENT_REPORT.md).

D14 migrations190-193: game talent state/intervals/receipts/outbox, respec, instances and rank floors. Account lock; receipt before revision/catalog. D1 ledger charges respec30000 once and applies the new allocation immediately in that transaction. Half-open interval union, fractional-day accumulation, VN dates/statistics and uncapped eligible XP. Late group bonus updates source days. No purge of dedupe/financial receipts.

Jobs3 finish, quest chapter claim and LIFE2 reel use source q. No DB in tick. WorkSlot guards jobs/role overlap. LIFE2 pins original deadline and applies B at cast. No invented XP for instantaneous QUAN cook or old story claims. Missing gameplay adapters explicitly return503; table in phaseD/talent/impl/CORE/INTEGRATION.md.

Explicit module targets from six manifests; no fixture in runtime. CORE branch does not copy package source. Temporary tal-core-merge holds actual packages for integration checks. Phone/profile/STORY display/i18n/Pages/Docker wiring belongs to CORE. Remote world badges and authority adapters remain red gates.

Restricted Auth erase tested. Pinned SECURITY DEFINER trigger deletes instances containing erased member before FK cascade removes lookup rows, so another owner's JSON roster cannot retain the account. No Auth game-read grant. JS erase has same policy; no account talent RAM cache.

CPU/browser evidence and limits: phaseD/talent/TAL_CORE_REPORT.md. GPU entry tools/qa/tal_core.sh under gpulock; functional checks do not certify street performance.
