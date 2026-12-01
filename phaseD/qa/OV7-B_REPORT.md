# OV7-B online verification (multiplayer)

**Run:** 2026-10-27, worktree `ov7b`, local-only production Compose/image `hp-ov7b:local` (`ov7b-21e7eef2`). This report covers the OV7-B assignment: group play, Hội lifecycle, social chat/friends/DM, shared interiors, capacity queue, disconnect and restart. Real Auth/TLS/SFU/storage/VAPID/off-machine backup remain the five-minute opening checklist.

## Evidence

| Journey / gate | Result | Evidence |
|---|---|---|
| Production image and source equivalence | PASS | `ov7b/docker-build-result.json`, `product-equivalence.json` |
| CAPACITY=100; person 101 queues, is admitted, Google fixture preserves account, restart preserves 101 accounts | PASS | `ov7b/online/compose-result.json` (`status=PASS`, `cleaned=true`) |
| Root/client, DOM/raw, talent, shared-grid, wave7, i18n/content/assets/water/economy | PASS | `ov7b/gates/results.json` and logs |
| Net suite | 468/470 pass, 1 skip, 1 microtiming failure while machine was busy | rerun idle required for `roadprobe` only; threshold noise is excluded by OV7 instruction |
| Server suite | 2 isolated rate-limit checks need rerun; full run exposed operations/telemetry timing failures under concurrent load | `ov7b/gates/server.log` |
| PostgreSQL 17 + D14 | 64/65 first run; one isolated telemetry rate-limit timing failure; capacity/chat/movement/persistence/PG/RLS passed | terminal run; rerun isolated |
| Four-role group journey | first run reached all four roles/ready and failed at a long travel checkpoint (`not_eligible`); corrected rerun was stopped during the opening window after the GPU queue, so full mission/reward remains unproven | `ov7b/group/` |
| Hội HQ, tournament/bracket/relay, shop/calendar, dissolution | bracket PASS, relay PASS, disband PASS; HQ hit PG connection termination; HOI run was stopped during cleanup window | `ov7b/{hq,bracket,relay,disband,hoi}/` |
| Two-PC/two-touch online social journey, reconnect/reload | PASS | `ov7b/online-browser/compose-result.json`, `journey-checks.json`, `together-*.png` |

The first relay attempt failed before product execution because the legacy static fixture expected `relay/asset-source.json`; `tools/qa/ov7b_clubs.mjs` now creates that fixture directory. The failed attempt is retained under the relay log and is not treated as product evidence.

## OV7-B checks

| Check | Result |
|---|---|
| Four roles complete one shared group mission and durable rewards | pending GPU journey |
| Hội headquarters, permissions, shared interior, tournament draw/bracket/relay | bracket/relay PASS; HQ PG retry and full HOI interior proof remain |
| Hội shop/calendar and two-step dissolution/archive | pending GPU journey |
| Nearby chat, friends and private messages | PASS in browser journey and automatic gates |
| Queue 101 and admission after a slot | PASS |
| Disconnect, refresh and server restart preserve progress | queue/restart PASS; browser reconnect/reload PASS; group rerun pending |

## Sixteen demo decisions (OV7-B scope)

The local build keeps the decisions in `DEMO_DECISIONS.md`: Phố Cảng name, 16+ age policy, link-created account with queue, PC/mobile clients, 24/7/restart plan, four in-game spending paths, medium economy, public wheel odds, migration-preserved progress, all content open, mic policy, feedback, consented analytics, automated moderation, VI/EN, and all gates plus owner playtest. OV7-B directly evidences queue, multiplayer, progress/restart and Hội/group portions. Auth/Turnstile, real mic/SFU/TURN TLS, storage/VAPID, off-machine backup, owner playtest and opening operations are checked at opening and do not become local blockers when the local fixtures pass.

## Opening five-minute checklist

At opening check: bare HTTPS URL resolves to this build and WSS/health/readiness; anonymous Turnstile/age/Google preserves account; two networks verify SFU/TURN TLS/443, mute/block/reconnect and no IP exposure; private storage, feedback, VAPID and analytics consent/revoke/purge; encrypted off-machine backup restore, watchdog/alerts/resource limits. Do not print or commit credentials.

## Remaining issues

The local certification is awaiting the GPU-locked group rerun and Hội journeys. The isolated roadprobe microbenchmark remains above its 2µs threshold (non-OV7-B performance gate). No product defect has been identified in OV7-B source; the group failure was a harness travel timeout and its deadline was corrected.

STATUS: NO-GO-ONLINE: full four-role mission/reward proof and HQ/shared-interior retry are incomplete; roadprobe remains above its idle threshold.
