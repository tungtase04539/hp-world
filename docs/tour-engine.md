# TOUR-ENGINE integration

Scope: TOUR_CONTRACT.md engine package; no manuscript/catalog, HUD-V2 or feature-package UI edits. Use a quest version above32 for the new tour. Version32 alone retains V2 staging, scene points and farewell rides. Existing claimed chapter receipts stay intact.

## Step schema

All steps retain `id`, `kind`, `text:{vi,en}` and optional `target`, `when`, `nextStepId`, `anyOf`. New fields:

| kind | Required fields | Request → acknowledgement |
|---|---|---|
| intro | `eventId` = landmark ID | hp3d:landmark-intro → hp3d:landmark-intro-done, same id |
| stamp | `eventId` = stamp ID | hp3d:stamp → hp3d:stamp-added, same id |
| fact | `eventId` = fact ID | hp3d:fact-card → hp3d:fact-card-closed, same id |
| postcard | none | hp3d:postcard-open; dispatch completes the local action because the contract defines no close event |
| event | `event` = window event name | wait for a future matching event; no request |

`intro` also accepts `force:boolean` and `shot:string` (e.g. finale). `waitFor` overrides the response event; `match` is a shallow object of scalar values, all of which must match `event.detail`. Names must start `hp3d:`. Requests install the listener before dispatch, so synchronous already-owned stamp/intro ACKs work. Re-rendering preserves a pending ACK; step changes, Close and destruction dispose listeners. A photo-mode handoff can preserve the active listener until the player returns.

The player explicitly continues after an ACK. Failure leaves the current step ready for retry. Online intentions serialize around the shared revision and retry only one rejected stale_revision after transport synchronization. Network/5xx failures are not automatically replayed.

Cosmetic/event steps have no implicit NPC distance gate. Add `target` when a location gate is intended. A story beginning with an untargeted intro/event can start before reaching the speaker. Server-owned fresh movement/session and pinned progress remain mandatory for advancing online. Physical talk/goto/collect/deliver retain their authority checks. Local acknowledgements do not attest a camera, job, payment, social action, XP or wallet award.

For multiple conversations in one quest, put `dialogueId` on each talk/choice step. All referenced dialogue definitions are pinned at start in both modes. Each step opens its own definition and entry; the preceding conversation is not reopened.

NPC content may provide `sceneAnchors:{"story.1.1":{x,z}}`. Story position and schedule checks use this anchor, with accepted-state dwell for physical actions. Public job/contact coordinates remain unchanged. Actor visibility/staging and the actual NPC content remain CONTENT's responsibility.

## Existing observations

Use `kind:"event", event:"hp3d:tour-observation", match:{event:"coach:walk"}` to consume existing observations independently of the retired course. Available sources include resident signals, phone app openings and document hp:coach-event. Aliases include coach:camera (45°), coach:walk (8m), coach:run (2m), seat:sat, coach:destination, quan:open and quan:cooked. `coach:red-light` reuses the actual stripe/traffic-phase/vehicle-direction/continuous2s legal-stop checks. No event is synthesized from elapsed wall time.

Photography handoff exposes `gameCtx.tourPhoto={tags:['tour'],landmarkId?}` while the corresponding new-tour photo/event step is active; the photo feature package owns image persistence and hp3d:photo-taken. A photo wait may use `event:"hp3d:photo-taken", match:{landmarkId:"opera"}`. No photo/gallery content is implemented here.

Legacy58-step saved data remains readable, but the running client and Guide offer only the eleven story basics. Disconnected moto-ride/keys cannot be replayed, including via the lesson query.

## QA and duration

Install with `npm ci --prefix tools/qa` and `npm ci --prefix server` (this repository has no root package.json).

`node tools/qa/gpulock.mjs run -- bash tools/qa/tour_engine.sh` runs PC1366×768 and phone390×844, online/solo. New feature ACKs are explicitly marked fixtures; ride consent uses two real clients and the real server. `... tour_engine.sh diag` runs lite/full; set HPW_TOUR_ENGINE_PORT=11003 when another engine run uses11000. `tour_engine_public.sh` serves the local public solo build on11004 and checks no WebSocket or /v1 calls.

`recordTourDuration(page,{fixture:false})` from tools/qa/tour_duration.mjs records wall-time transitions and all six story.N.3 claimed receipts. Fixture mode never certifies completion. A real CONTENT E2E driver exporting `async run({game,page})` can run through:

```
node tools/qa/gpulock.mjs run -- bash tools/qa/tour_engine.sh duration path/to/driver.mjs online
```

It emits duration-online.json (or solo), tier/GPU, errors, transitions and26–32minute acceptance. Missing chapters, JS errors or elapsed time outside the target fail the run. The recorder does not replace a continuous driver, simulate a completed journey, accelerate time or insert padding. G2–G7 adapters newly proposed in TOUR_NOTES (named tour rides, paid meal, further QUAN/talent integrations) require separate integration with the relevant feature owners; the present contract regression does not certify them.
