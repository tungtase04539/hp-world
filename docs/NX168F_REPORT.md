# NX168F — transaction-aware authority venues

Pinned base: `e198f9c43589e684f7afbdd73bf01e1ac8b7e2b9`. Branch: `mac/NX168F`.
Host: native macOS arm64, Node 24.22.2, PGlite memory databases. Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX168F`.

## Scope and caller audit

Read `CLAUDE.md`, the relevant `KNOWLEDGE.md` entries and talent knowledge page, and `docs/NX168_REPORT.md`. `jobs/NX168.md` is absent; no attachments were supplied. The job prompt supplies the fix specification. All comparisons use the pinned base; the local `noibo` ref is unused.

- Gateway accepts `(accountId, opts)` and uses `readVenues(opts?.q ?? app.db, accountId)`. These are its only two changed lines. Key order, other values/functions and the null-session early return remain intact.
- Talent `payWork(q)` passes `{q}`. `bridge.workSlots.settle(q)` already forwards that exact transaction to `payWork`; no bridge edit is needed.
- The default port authority wrapper forwards `(id, options)`. Its transactional callers already pass `{q, now}`. The service-tour wrapper already does so and remains unchanged.
- I1 mixed `contextInTx(q, id)` refreshes venues through gateway context with `{q}`. Its warmed values, position and weather behavior are retained.
- `jobs4/service.js` has no transactional authority-context call. `v2/service_work.js`, ordinary jobs4, services, origin, world-v2, resident cohorts, rare items, NPC gifts and street-help resolve their relevant authority contexts before their transactions. No edit is needed at those sites.
- The audit found two direct/indirect transaction paths outside WRITE_SET: `api/talents.js` drops options in the wage adapter and omits `{q}` in the group policy; NPC talk calls an ID-only authority from `game/npc_rel.js` inside `db.tx`, through another ID-only adapter in `api/npc.js`.

Four argument-only edits for those three out-of-scope files are prepared in `scope-extension.patch` under the evidence directory. Scope expansion has been requested; those source files remain unchanged pending authorization. The new adapter witnesses fail immediately at the missing-transaction boundary, while successful calls use the real gateway and database. No null context is substituted.

The shared/durable venue resolvers, story readers, solo context, client code, content, migrations, generated map data and `api/jobs4.js` allowlist are unchanged. The knowledge-book lesson remains in this report because `KNOWLEDGE.md` is outside WRITE_SET.

## Regression evidence

The current branch started exactly at the pinned base. Before production edits, the newly added transaction case failed because gateway context waited for commit, the talent witness failed its existing completion assertion, and the I1 case failed because its warmed venues omitted the uncommitted fleet. Evidence: `base-regression.log/.json`, `base-integration-regression.log/.json`.

The talent witness's null-context escape hatch is removed. A failed deadline now rejects the source transaction; teardown awaits the real pending work after rollback. The assertion remains, and successful settlement must produce a positive wage inside the transaction.

| Run | Pass | Fail | Result |
| --- | ---: | ---: | --- |
| Pinned-base gateway/talent regressions | 0 | 2 | Expected behavior failures; no stall |
| Pinned-base I1 regression | 0 | 1 | Expected stale-venue failure |
| Initial focused server/client NX168 tests after in-scope fix | 17 | 0 | Includes the three regression witnesses |
| Default port/talent API/NPC adapter audit | 1 | 2 | Port passes; talent API and NPC lack q outside WRITE_SET |
| Registered group-policy adapter audit | 0 | 1 | The group policy also drops q outside WRITE_SET |
| NX168 neighbours | 122 | 0 | All eight specified files pass |

Validation is in progress. Per-file results and the literal selector footer will be added before commit. Existing tests other than the explicitly requested talent witness are preserved; only NX168 cases are added. No existing failure cohort is replayed on a base tree.

NX112's first run rejected uncommitted `server/src` bytes with `worktree sources must equal the tracked Git blobs`. The in-scope candidate is checkpointed before final validation; NX112 will be rerun against that commit. Final report-only amendments do not alter the tested source bytes.

## Operations

Only preinstalled dependencies are used. Test commands have overall deadlines and owned test-file watchdogs below 15 minutes. No full suite, child agent, credential access, push, deployment, release or production restart is performed. No GPU result is claimed.

STATUS: GO (sau vòng soát): đã áp dụng scope-extension.patch (api/talents.js, api/npc.js, game/npc_rel.js chuyển `{q}`); nx168_venues + g5_group_native + gate_multi 23/23, hàng xóm jobs4/g18/nx102/nx41 133/133.
