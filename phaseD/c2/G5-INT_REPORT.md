# G5-INT integration report - 2026-10-27

Worktree: C:/Users/Admin/hp-world-work/phaseD/g5-int; branch g5-int.

Result: GROUP-GO for the requested production-like GROUP integration gate. Four clients completed dinner, settled once, and retained the exact settlement after a real server restart.

Changes completed in this continuation:
- Preserved existing merges in order: g5-auth (a8df151e), g5-inv (e01ffbe1), g5-xp (dca8a62e), g5-e2e (ebb3b59f). All four branch heads are ancestors of HEAD.
- Restored the G5-INV transactional inventory body lost during the previous production.js merge (e81ccaf0), retaining AUTH authority/world and XP interval adapters.
- Passed native mission-scoped activity segments unchanged to CORE; broader session intervals remain a fallback for sources without scoped proof (ab316774). The regression rejects replacing scoped evidence. GATE-MULTI now checks successful forming-group creation and separately rejects reward minting from an unstarted finish.
- Made the browser subprocess asynchronous so all four STATE heartbeats continue. Seeded the saved character spawn before normal join, used surface-checked QA navigation, server timing tickets and the real mission clock. Added exact settlement/replay/restart assertions and a complete, token-free browser summary. Updated KNOWLEDGE section10 in each package commit.

Validation:
| Command/suite | Actual result | Evidence |
|---|---|---|
| npm ci --prefix server | PASS, 43 packages, 0 vulnerabilities | Tool output in this continuation |
| npm ci --prefix tools/qa | PASS, 3 packages, 0 vulnerabilities | Tool output in this continuation |
| npm test --prefix server | 846 pass, 3 skip, 0 fail (SO-9 also passed) | g5-int-server.log |
| tests/net with --import ./tests/net/register.mjs | 459 pass, 1 skip, 0 fail | g5-int-net.log |
| tests/talent/**/*.test.mjs | 140 pass, 0 fail | g5-int-talent-all.log |
| Focused GROUP/G5/GATE-MULTI | 73 pass, 0 fail; authority covers all four mission types | g5-int-talent.log |
| Final Compose + four Chrome contexts | PASS, exit0, cleaned=true | C:/Users/Admin/hp-world-work/phaseD/c2/g5-int-evidence/attempt-3/compose-result.json |

Test log paths above are relative to this report's directory. Machine-readable counts and SHA-256: C:/Users/Admin/hp-world-work/phaseD/c2/g5-int-evidence/test-results.json. Syntax checks, bash -n and git diff --check passed. The movement controller also rejects a recorded gateway correction immediately.

Final E2E facts (attempt-3):
- Host ports12000/12002/12004, PostgreSQL17, restricted game role, NODE_ENV=production, CAPACITY=100, migration201. SHA-256 of production.js and talents.js inside the image matched the worktree; see image-source-sha256.txt.
- Four isolated Chrome contexts (2 desktop, 2 mobile), four live protocol sessions, group_create200, trade/drive/craft/social roles, all ready and fullRoles=true, practice=false.
- All four dinner steps returned200. The completed mission lasted 721239 ms (12:01.239 real wall time), with zero gateway corrections and zero JavaScript errors in all four contexts.

| Client | Role | XP earned | Merit | Guild points |
|---|---|---|---|---|
| 1 | trade | 23 | 12 | 6 |
| 2 | drive | 24 | 12 | 6 |
| 3 | craft | 25 | 12 | 6 |
| 4 | social | 26 | 12 | 6 |

- Exactly eight guild ledger rows: one merit12 and one points6 source per account. One reservation containing four ingredients is consumed. Base and group-bonus sources reconcile exactly to each account's XP.
- Same finish reqId returns the identical receipt both before and after restart. A new finish reqId returns409 active_session. Four post-restart reads return200/completed; all persisted group state, XP, merit, source rows and reservations match the pre-restart snapshot exactly.
- This proves one complete browser-driven mission, dinner. All four mission types pass the separate production-authority regression; the other three were not replayed as full-duration browser missions.

Scope of evidence: this is the real production API/STATE authority driven by automation. Auth/JWKS, returning talent nodes, guild tenure, initial inventory/cart and saved spawn are explicit fixtures. No completion, accepted world pose, XP, merit or clock was injected. Both GPU slots were occupied, so this functional run used GROUP_E2E_SKIP_GPU=1 with GPU disabled. Screenshots show the API harness and actual server results; this is not a rendered-world/manual-control, GPU-performance or live-Google certification.

Earlier evidence is preserved: prior-interrupted contains the previous turn's files; attempt-1 was stopped to repair linked identities; attempt-2 completed and survived restart but its overall runner failed on a missing results field in the summary. That field is fixed and attempt-3 is fully PASS. No failed JSON was overwritten.

Cleanup: browser.close awaited; Compose containers/network/volumes removed (cleaned=true); no owned GROUP runner or listener remains on12000-12019. Temporary fixture files were removed. No push or deployment.

STATUS: GROUP-GO | JSON: C:/Users/Admin/hp-world-work/phaseD/c2/g5-int-evidence/attempt-3/compose-result.json | image: C:/Users/Admin/hp-world-work/phaseD/c2/g5-int-evidence/attempt-3/client-1-reload.png
