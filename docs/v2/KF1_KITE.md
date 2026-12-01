# KF1b kite evidence

Policy `content/v2/collectibles/kite_policy.json` is the exact released packet,
version 1, approved 6 November 2026 around 22:55 Asia/Bangkok, quote “Đồng ý hết”.
No feat grants money, XP, inventory, photos, frames or new flyable models. G16
alone confirms Sổ evidence and derives existing rewards. The catalog retains
all 14 models; only `life2_kite_song`, `life2_kite_phuong`, `life2_kite_sao` are
flyable, mapped through `catalog.rows[].legacy` to dk01, dk02, dk03 respectively.

## Replay and limits

`createKiteFeatTracker(policy)` owns one flight. `launch(flight, options)` resets
all windows; `step(int8Steer,int8Line)` completes one 50 ms interval; `finish(reason)`
returns immutable IDs, qualifying model, sample count and first award samples.
`replayKiteFlight(policy,flight,Int8Array,{qualifiedModels,peerIntervals,reason})`
uses that same implementation. Provisional IDs have no authority.

The physics imports are the existing create/launch/step/position/resolve functions;
they are not copied or modified. Sample i uses `kiteWind(t0+i*50,weather,hour,...)`.
The hand is the initial legacy `createKitePose().left = [.37,1.55,.42]`, rotated
by `atan2(wind.dx,wind.dz)` at launch and translated by the server anchor. For
t0=0, clear/wind=.1, hour10, square anchor(-6,0,91), the hand is
(-5.443880335933925,1.55,91.06348952070252). It stays fixed during replay.
Ground is flat at anchor.y; obstacle top is -Infinity. Rig animation, launch
backstep and rendered camera are deliberately absent from evidence.

Weather is sampled by the same `createWeatherSchedule({timeMode:'pho',gameClock})`
as enabled api/so and frozen at begin. Only state, wind, precipitation and the
base vector are stored. Hour at begin is `gameHourFloat(t0)` and is reconstructed
as `(hour0+(sampleTime-t0)*24/7175000)%24`; it is never the seekable display clock.
Preview uses this returned environment verbatim. Freezing weather avoids trusting
client transitions; actual rendered weather may move during a flight. Partner
hours still advance, so the 18:00 boundary ends its presence.

S requires flying mode and altitude >=10m at both ends of a completed interval.
dt01/05/06/07 count 160/200/400/300 consecutive intervals. dt02 compares wrapped
wind heading against the first S sample of the current window. dt03 requires
one steer sign and signed movement >=.35rad over at most80 intervals, followed
by60 S intervals. dt04 arms on warning/stall/falling after S, then requires100
S intervals; landing/tangle cancels it. dt09 requires the player’s stop, line<=8m,
100 flying intervals and previously reached S; the HUD button, E and Escape
map to stop. All other teardown/automatic reasons map to abort or their explicit
landed/tangled/cap terminal. dt10 uses the committed circle’s radius minus anchor
distance >=10m and dt01. Only dt08 spans flights: three distinct owned models
with a dt01-level replay. A client tangle truncates the trace.

The recorder preallocates 24,000 signed bytes. It integrates actual clamped session
controls across sub50ms updates, quantizes the completed average with Math.round
to hundredths, and advances the shadow exactly once. An incomplete last interval
is discarded. A display gap >2s aborts recording; other long frames contribute at
most the legacy bounded50ms update. The cap closes the feature once and keeps the
legacy session alive. Base64 encoding runs once at terminal; 12,000 samples yield
32,000 base64 characters and an end body below40,960 bytes. It never wraps.

Scripted control inputs cannot be distinguished from player skill. Hidden client
tangles/obstacles are undetected. Trusted online movement, eligibility, inventory,
time, weather, account/session and peer lifetime restrict evidence; they do not
prove client input provenance. These limits must not be described as cheat proof.

## Practice and online companions

`kitePartner(spot,tMs,hour,weather)` returns one anonymous existing remote-kite row
or null. It exists at square and bai_ven_song_cam_1..4, 08<=hour<18 and kiteSkyOk.
The anchor is10m from the committed centre perpendicular to the weather’s base
wind vector (including the legacy zero-vector fallback). This has no named NPC,
figure, renderer or asset. The install hook reserves one of the existing remote
slots at each TIER, keeps actual remote rows as its backing list and restores
them on removal. No per-frame row construction is needed while presence is stable.
The same row is refreshed every3.5s so the existing renderer’s12s expiry also
works during solo flights with no network renewal.

Server companions come from other accounts’ same-spot KF1 flight records plus
feature-owned observations of the sessions service’s accepted STATE timestamps.
An enabled-only1s observer keeps bounded10min session history with the existing
2500ms pose freshness window; stationary flying needs no movement/AFK activity.
Every
interval is intersected with both flight lifetimes and the10min cap and must
cover the entire sample interval at anchor distance4..40m inclusive. History is
bound to the original session identity, including after its disconnect.
Disconnect/leave/shutdown abort open receipts and truncate companion validity.
Peers whose session history is unavailable after restart are conservatively
excluded. No caller peer
list or legacy nearby renderer row is evidence.

## Server integration

G0c automatically discovers `server/src/game/v2/features/kite_feats.js`; it passes
`ctx.enabled` and `ctx.bus`. Disabled registration does no I/O or app calls.
The adapter provides `app.get('kiteFeats')` with begin/end/state/abortSession.
It looks up `app.has('so') ? app.get('so') : null` lazily. No second flag/bus or
token lookup is introduced. The fixed FEATURES/registries/contracts are unchanged.

The existing G16 provider must also be registered by the host, e.g.
`registerSo(app,{enabled:true,bus:app.get('v2bus')})` from `server/src/api/so.js`,
after G0c bus activation and before serving users. Its internal confirm is never
an HTTP action. Discovery ordering does not require Sổ to be present at KF1 setup.

HTTP success bodies are plain data; the authenticated client port wraps them in
`{ok:true,data}` just as the G16 port does. Errors are `{error}` with HTTP status.

| Method/path | Exact JSON body | Result |
|---|---|---|
| POST /v1/kite_feats/begin | requestId UUID, spotId, kiteItem | flightId/requestId/spotId/kiteItem/modelId/anchor/t0/policyVersion/environment |
| POST /v1/kite_feats/end | flightId UUID, packed canonical base64, sampleCount integer0..12000, reason stop/landed/tangled/cap/abort | immutable replay verdict and flightId |
| GET /v1/kite_feats | none | feats(entryId,flightId,earnedAt,soPending), models |

Bearer auth, active account, age16–17/18+, quest3 play/daily eligibility and G16’s
policy3/s burst12 apply before gameplay. Body limit is40960B. Begin validates the
fresh accepted walking/sitting server session, spot, sky and positive inventory;
it never consumes stock or the legacy lease. Per-attempt requestId retries keep
the same flight. There is at most one open flight per account. End validates
account/session/stock and bounds before base64 decode or replay; elapsed tolerance
is `max(2000,0.05*serverElapsed)`. Invalid/stale/expired/aborted ends close the
receipt and cannot be extended. Identical terminal bodies replay the saved result;
conflicts return409. New attempts need a new requestId. Retry transport with the
same body; do not invent an authority field or change t0.

Migration241 stores immutable environment/session/request identity, compact verdict
<=2KB and SHA256 only; no input trace. Writers lock accounts before feature rows
and G16. New feats and G16 confirmations use the same q. After commit all G16
afterCommit callbacks run before KF1 facts. Rollback and receipt replay emit nothing.
Absent Sổ keeps so_pending=true; GET confirms and clears pending in one transaction,
without repeating KF1 facts or earnedAt. Physical account deletion cascades; the
account tombstone trigger removes only these three feature tables. Public/game
RLS follows migration228 and the existing migration runner.

## Client ports and I1 handoff

I1 owns production startup/auth/identity wiring. This package supplies hooks and
real-provider injected tests; it does not modify main/net/phone/world boot. The
legacy game continues normally when ports are absent or online begin is rejected.
Online rejection never starts a solo backend.

Resolve the existing v2 registry first; `game.v2.getV2Enabled()` must return true.
Create one G20 store for the current local account, pass the SAME store and
identity to `game.soOptions`, call existing `startSo(game)` at boot and await ready.
No second Sổ backend/reducer may be created by KF1. Then provide:

```js
game.kiteFeatPorts = {
  policy,                        // parsed released kite_policy.json
  catalog: so.content.catalog,   // active G16 catalog, all14 model identities
  identity: () => accountKey,    // stable string, identical to startSo identity
  current: () => currentOwner,   // boolean; changes/revocation fail closed
  signal: accountAbort.signal,   // abort on identity/mode/logout/game teardown
  events: window,                // hp-game-teardown and pagehide, optional
  now: trustedNowMs,             // integer UTC ms, server-synchronized online
  environment: t => ({hour: gameHourFloat(t), weather: schedule.sample(t)}),
  position: () => game.pState.pos, // solo only; server never reads this port
  owned: item => game.life2.count(item), // actual local inventory, solo only
  store,                        // G20 createLocalSoloStore, shared with startSo
  so: () => activeSoService,     // ready/current/backend/store/refresh
  request: authenticatedRequest // signature below, online only
};
```

`request(path,{method,body?,signal,expectedIdentity})` must check the current
identity against expectedIdentity before dispatch and after response, attach the
existing credential internally, honor AbortSignal, and return
`{ok:true,data}` or `{ok:false,error,status}`. It must not cache a former account’s
credential or fall back between lanes. Adapt G16’s object request with
`http.request({path,...options,binary:false})` if both share one host port.
No credentials appear in feature bodies, storage or evidence.

`startKiteFeats(game,ports)` exposes enabled/current/ready, begin(spotId,kiteItem),
update(dtSeconds,steer,lineInput), end(legacyReason), reconcile(), dispose(),
whenIdle(), provisional/sampleCount/status/result. The existing install/session
hooks lazily import it only after the resolved flag, await readiness before a
launch and capture only the matching accepted begin. Each sample is observed
from the real session.update inputs. Install owns partner composition and removes
it on end/cleanup. Returning disabled form performs no port access or I/O.

On identity/mode change I1 aborts the current account signal, awaits dispose and
the active Sổ teardown, then supplies the new store/service/ports and starts the
next lifecycle. Do not reuse a prior store/account pair. Begin/terminal responses
carry an attempt generation and current identity; late responses cannot publish.
An accepted begin arriving after cancellation is closed with an abort intent if
the original identity is still current. A revoked identity relies on server session
disconnect or expiry; it is never granted by the replacement account. dispose and
the provider destroy promise drain tracked work. Call reconcile after identity
readiness/reconnect to clear pending Sổ evidence and load qualified models.

Solo calls G16 backend.confirm with collectibleProof lane solo inside the outer
synchronous G20 transaction, without await/returning its Promise. It checks the
staged logical `hp3d.v2.so.v1/accounts/<account>/entries` output before storing
producer receipts/models, then awaits results and verifies persistent status after
outer persistence before publishing. A storage denial may leave G20’s documented
memory copy, but never returns durable success. Missing/not-ready Sổ defers producer
evidence. Q7 imports online are seen_unconfirmed IDs only; no confirmed entries,
stock or money are transferred.
