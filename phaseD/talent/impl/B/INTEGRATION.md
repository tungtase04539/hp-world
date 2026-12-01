# TAL-B integration contract v1

Manifest ready: `phaseD/talent/impl/B/manifest.json`. Imports are explicit; no filesystem scanning. B never changes legacy files. CORE must add Pages and Docker entries before enabling these imports. No fixtures belong in runtime, Pages or Docker.

## Exports

- `js/shared/talent/branches-b.js`: `nodesB` (20 immutable NodeDef), `stringsB` (`{vi:{key:text},en:{key:text}}`), `artsPatternsB` (four authored rhythm patterns available to client and server), `applyB({nodes,context,base}) -> {modifiers,capabilities}`. `modifiers` is a stable-key map containing percentage deltas or fixed values; `capabilities['role.<branch>'] = branch`. Merge capabilities into GROUP's rank input (or use its apex adapter). Never infer gates from the badge. CORE validates full allocation and story branch unlock before calling.
- `server/src/game/talent/effects-b.js`: `parametersB(snapshot,context,baseline)`, `reelDeadlineB(snapshot,cast)`, `pauseTourB`, `replayAllowedB`, `artsPatternsB`, `createEffectsB(deps)`, reexport `applyB`.
- `parametersB` returns `{values,modifiers,capabilities}`. Baseline fields: `reelWindowMs`, `checkpointWindowMs`, `rhythmWindowMs`, `shuttleWindowMs`, `clockMs` (null means no clock), `beatWindowMs`, `clueZoom`, `driftForce`, plus fixed `untangleSeconds/spotCount/savedRoutes/pauseSeconds/replayCount/previewCount/poseCount/transitionSeconds`. Inputs are never modified. Always use original versioned baseline, never the last output.

Scope vocabulary: fishing, untangle, rowing, walk_routes, clue, tour, rhythm, shuttle, chess, performance, photo. GROUP aliases relay, clue_hunt, quiz, club_mixed are supported. Ranked flag does not disable buffs. GROUP must consume 25% shuttle/arts/heritage effects even at low point allocation; never place them in rookie. `rankFloor` and roster locking remain GROUP/CORE authority.

Tier1's `milestone:'talent.trial.chosen'` is a catalog marker, not a requirement to repeat trial after a story unlock. Its gate is `snapshot.unlockedBranches.includes(branchId)`; CORE's current validateAllocation already does this. UI must follow the same gate. Higher tiers additionally require their canonical story milestone.

## Legacy hooks CORE must connect

1. LIFE2 cast: real current baseline is bite→expiry 2800 ms (`server/src/game/life2.js`); pass numeric UTC `biteAt` and immutable `baselineExpiresAt` into `reelDeadlineB` to get 3500 ms with t2. Persist the final expiry and pinned snapshot/catalog with the cast; send the same expiry to the client. Existing LIFE2 accepts ISO dates; CORE converts at boundary. Reel dependency must lock/consume the original cast once, and preserve fish inventory, price, daily cap and receipt behavior. No separate fish store here. Do not recalculate from modified expires_at on reconnect.
2. Tour: checkpoint 40000→50000 ms. `pauseTourB(snapshot,state,serverNow)` requires active state, t4 and unused pause; adds 60000 only to `tourDeadline`, writes `pauseUsed/pauseUntil`, preserves `rankDeadline`. Persist within the command's q and receipt transaction. Route validation, all-member presence and legacy passport stamps stay authoritative.
3. Chess start: use each player's pinned snapshot independently. `clockMs` 180000/300000→216000/360000; null unchanged. Freeze once per game, no increment per move. Existing LIFE rules, check/repetition/stalemate unchanged. Replay only after terminal state plus endedAt; LIFE may use a different status vocabulary, so CORE normalizes it explicitly. Retention 5→10; do not expose an active game's replay to players/spectators. No engine, hints or automated moves.
4. Server cue authority: use rhythm 180→216, shuttle240→300, arts160→200 ms with the common existing network compensation policy. Only server receive time is authoritative. `timing` delegates to a trusted service; caller input is not a public intent schema. Do not acknowledge until service mutation/receipt commits.
5. Arts: pose4→5 through D4 ownership checks; transitions10→8 s without extra payouts. Four authored beat-position patterns ship as data only, no synthesized audio/assets. Audio opt-in and actual playback/rendering belong to host adapters. T5 capabilities allow ROLES ferry(owner+3), tour(3–5 stops/max4), sport bracket4 or relay4, arts2–4/max3 sets; ROLES enforces capacities, invite consent and one active instance.

## Adapter/action schema

`createEffectsB({reel,pauseTour,replay,timing})` adapters are async `(q,trustedInput)`. Missing q/adapter produces503 service_unavailable. No DB in tick. CORE owns receipt lookup before revision, immutable fingerprint, account locks, cast consumption, ledger/inventory/points/receipt in the same q. B does not mint XP or money, expose observe or create another HTTP route.

Public action IDs/payload remain API v1 ROLES `prepare/assign/ready/perform/checkpoint/finish` with only `stepId,targetId,optionId,memberId,itemId,quantity,photoId`. CORE/ROLES translate accepted intent to trusted effect calls. Never accept snapshot, timestamp, completed, price, XP, baseline or modifiers from client.

## Fixtures and commands

`fixture-v1.json` is explicitly testOnly and includes all required scenarios. It is illustrative authority input, not an online save. Retry/revision/financial atomicity must be exercised against CORE's receipt store; B has no substitute store.

CPU: `node --test tests/talent/b/*.test.mjs server/test/talent_b*.test.js`; `node --check` each new JS/MJS; `git diff --check`. Regressions: `node --test tests/pages/*.test.mjs tests/wave7*.test.mjs`, `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/*.test.mjs`, `(cd server && npm test)`.

For server regressions set `NODE_OPTIONS=--import=file:///C:/Users/Admin/hp-world-work/phaseD/d-tal-b/tools/qa/tal_b_ports.mjs` before `npm test`; inherited child workers keep listeners in10431–10439. Legacy tests requesting fixed foreign ports are reassigned inside B; both transport backends return their actual bound port to callers. Invalid ports fail closed. GPU/static uses10430. Initial dependency preflight lacked server/QA node_modules; run `npm ci --ignore-scripts` in server and tools/qa before the suites.

For the Storage regression's hardcoded localhost URL, preload carries a test-only old-port→bound-port map into child process environment and rewrites local fetch targets. It does not touch remote URLs or product config. `HPW_TAL_B_CPU_FIRST=10438` can reserve the last two B ports for a targeted two-listener test after the main suite has released them.

GPU: `node tools/qa/gpulock.mjs run --gpu igpu -- C:/PROGRA~1/Git/bin/bash.exe tools/qa/tal_b.sh`. Only10430 is used by this harness. Browser closes in finally; server is trapped. Evidence outside Git: `C:/Users/Admin/hp-world-work/phaseD/tal-b-evidence`.

CORE should add `tools/qa/tal_b.sh text eol=lf` to root `.gitattributes` when integrating (B cannot edit that legacy file). Script is authored and tested with LF; Windows autocrlf checkout otherwise needs LF normalization before Bash.

## Known limits / integration gate

These modules do not activate legacy gameplay by themselves. CORE owns every hook above, Pages/Docker/i18n loading, server/client prediction, solo policy, snapshots, receipts and migration. Base gameplay smoke is not integrated talent acceptance or performance certification. No production DB or deployment.

Compatibility proposal: API v1 does not freeze the detailed EffectSet map representation or context enum. B publishes both above without changing keys. CORE should normalize these explicitly; repro for missing alias: applyB sport.t1 with discipline relay must contain sport.rhythm_window_pct=20. CORE should map legacy chess terminal status and cast dates before delegation.
