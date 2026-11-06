# G3 client composition

G3 remains dormant until I1 passes the v2 decision and injects the package into G2. Importing the modules below has no phone, boot, network listener or timer side effect. The existing Activities tabs (`Đời sống phố`, `Câu cá & diều`, `Bàn cờ`), the v1 chess `Board` host API, and the fishing/kite hold split are outside this composition and remain unchanged.

For an ordinary offer, I1 creates the real G2 host with the frozen mapping from `js/shared/v2/jobs/port/index.js`:

```js
const host = createJobHost({ tables, plugins: portPlugins });
const ui = mountPortJob({
  enabled, root, kit: createV2Kit({ doc, tables, tier }), tables, offer,
  transport: { accept, finish }, clock: { nowMs }, scene, camera,
  onResult, host: { onError, onEvent }, signal
});
await ui.ready;
```

`portPlugins` has exactly `boc_xep`, `lai_cau`, `hoa_tieu`, and `tho_han`. `ca_tau` is routed to the lobby and never appears in that map. `mountPortJob` chooses the real `mountStevedore`, `mountCrane`, `mountPilot`, or `mountWelder` only when `enabled` is truthy; the disabled return is inert. The ordinary path uses the actual `createRunner` and `createJobHost`. The runner records `{atMs,reactionMs,kind,payload}`, keeps finite fractional monotonic `atMs`, enforces strict increase and submits only `{taskId,reqId,events}`. G2 owns normalization, quality, reward, wallet and XP.

`createPortKit(kit)` adapts the G14 render contract without replacing it: G3 asks for `remainingS` and `quality`, G14 receives `remainingMs` and `value`, and the frame receives the real G14 widgets. The adapter removes only the duplicate default timer/meter pair before attaching G3a's pair, so controls remain live when title/timer/quality change. `css/v2/port/lobby.css` is reference counted with the job/lobby mounts.

The solo entry point is:

```js
const solo = createSoloPortJobs4({ store, tables, now, rng, onEvent });
solo.offers(account, context);
solo.accept(account, body, context);
solo.finish(account, body, context);
solo.shipShift.create(account, { role, reqId }, context);
```

Ordinary solo calls delegate to G2 `createSoloJobs4`. They use G2's `v2.jobs4.account.<account>` record and the shared `v2.jobs4.pendingWallet`; no parallel wallet is created. `shipShift` / `ship` uses G3f's six-round reducer and `planShipSettlement` in one synchronous `SoloStore.tx`, reserves a real G2 task slot per round, releases it once, and writes wallet/XP/receipts atomically. A ca_tau shift has one authenticated human role and three NPC members; public state excludes seed, logs and receipts. The adapter rechecks eligibility at finalization and uses G0 game time for round windows. G3f owns deadline/AFK/replay validation; the next round rechecks role/window/weather. Minor XP across VN midnight still needs a planner handoff because `planMixedSettlement` does not forward G2 interval endpoints.

`mountShipLobby({ enabled, root, kit, transport, accountId, party, availability, clock, signal })` uses an absolute UTC `clock.nowMs()`; `party:{leaderId,member}` comes from authenticated party state and `availability:{windowOpen,weather,weatherLabel,roles}` supplies display hints. Public server snapshots remain authoritative. `mountShipLobby` consumes the G3g wire methods `create`, `join`, `leave`, `start`, `action`, `submit`, `cancel`, and `state`. Request bodies retain the exact `reqId`, `shiftId`, `revision`, `round`, `action`, and `events` fields supplied by the wire contract. It polls one `state` request at a time every 3000ms in the lobby and 1000ms while running, aborts in-flight requests on disposal, ignores stale generations/revisions, retries a lost mutation with the identical body, refetches once after `stale_revision`, and maps a nonleader running cancel to `leave`.

The lobby display shows the four roles (`lai_cau`, `ra_hieu`, `chang_buoc`, `xe_tai`), member/NPC status, rank/window/weather availability and leader permissions. A running state mounts the real `mountShipShift` and shares its state subscription; it does not start a second poll. Offline/blur releases held input.

I1 still owns authenticated transport binding, phone/FEATURES registration, the Pages manifest and the surveyed Hoàng Diệu/sông Cấm anchor plus event modifiers. G3g owns the online authority and migration. G6g consumes `planMixedSettlement` for future human groups. H1 must certify real-GPU frame time and clearance. CPU stage counts are functional smoke evidence only; they are not performance measurements.

Known release limits: PGlite/JSONB reorders object keys. G3b stevedore and G3e welder use order-sensitive `JSON.stringify` equality and reject persisted tasks as `task_substitution`; they need their owners to compare canonical data. G3f also documents the `chang_buoc` UNLOAD ordering mismatch. This adapter does not rewrite task/log evidence to bypass either check. See `docs/G3h_REPORT.md`.
