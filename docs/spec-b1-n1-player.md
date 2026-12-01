---
title: N1 Meshy player integration
type: feature
created: 2026-10-24
status: done
baseline_commit: 8a772a0479345bbdc25a7a4a048709ddd6bfbf43
review_loop_iteration: 0
---

<frozen-after-approval reason="Project owner authorized comprehensive continuous implementation in B1 request">

## Intent

Replace the playable procedural person with the polished N1 Meshy male/female assets. Preserve movement, collisions, vehicle and chair interactions, while allowing the player to choose and retain their character. Other players must see the same appearance and relevant motion. Integrate the existing full/lite exports without generating new paid assets.

## Boundaries & Constraints

Always preserve the existing collision dimensions and movement authority. Use hardware TIER for quality, never touch capability. Keep shared geometry/textures with independent actor skeletons and mixers; reduce animation frequency with distance and use cheap geometry far away. Validate appearance changes and animation inputs on the server. Existing profiles and protocol appearances need sensible defaults. Retain existing roleplay behavior where the new rig requires compatibility adapters.

Never push, deploy, enable production flags, print secrets, or commit heavy GLBs to the code branch. Asset files belong in local assets-storage commits with matching assets_lite entries and a pinned asset SHA. GPU use must hold gpulock, commands belong in shell files, ports 9100–9101 are prohibited, and every owned server/browser must close. Keep C free space above 45 GB. Evidence goes outside Git under the requested n1int_shots directory.

## I/O & Edge-Case Matrix

| Scenario | Input | Expected behavior | Failure handling |
|---|---|---|---|
| New profile | No appearance preference | First-entry male/female choice saved | Storage denial keeps session usable |
| Returning profile | Legacy appearance | Male default; settings allow choice | Unknown gender rejected |
| Locomotion | Actual speed changes | Idle/Walk/Run with hysteresis and fades | Nonfinite input cannot poison mixer |
| Interaction | Seat, greeting, phone if present | Sit/transition, Wave, Phone | Movement cancels stationary gestures |
| Remote appearance | Validated LOOK/ENTER | Matching N1 gender nearby | Legacy appearance uses default |
| Malicious input | Invalid action or appearance | Rejected without persistence/broadcast | Existing server validation retained |
| Asset load | Shared full/lite template | Independent animated clones | Procedural actor remains usable |
| Distance change | Near/far boundary | Lite/far representation and sparse ticks | Stale async results discarded |

</frozen-after-approval>

## Code Map

- `js/character.js`: existing procedural rig, compatibility API and fallback.
- `js/n1_character.js`, `js/n1_motion.js`: cached N1 loading, skeleton clones, clip policy and animation schedule.
- `js/main.js`, `js/ui/appearance.js`: local player, first-entry choice and settings.
- `js/net/net.js`, `js/net/remote_avatars.js`, `js/shared/n1.js`: appearance synchronization and remote rendering.
- `server/`: authoritative appearance action validation and persistence.
- `js/assets.js`, `tools/asset_urls.mjs`: asset SHA and build/check discovery.
- `tools/char/n1int*`: reproducible GPU QA and performance evidence.

## Tasks & Acceptance

- [x] Add N1 actor adapter with smooth locomotion, seated and greeting actions; preserve physics.
- [x] Add persistent bilingual appearance choice with existing-user settings access.
- [x] Validate and synchronize appearance using the existing network authority; render N1 nearby and cheap actors far away.
- [x] Store four exports on assets-storage locally, pin SHA and pass asset inventory checks.
- [x] Add motion/network tests; run syntax, pages/wave7, server and relevant net tests.
- [x] Run full/lite diagnostics and alternating old/new 20/50 actor measurements, inspect dGPU/iGPU screenshots.
- [x] Self-review, fix findings, update KNOWLEDGE sections and journal, then commit one coherent package.

Acceptance: Given a fresh browser profile, entering the game presents a retained gender choice. Given an existing profile, settings can change it. Given movement and interactions, rendered N1 motion follows the corresponding game state while collider and height rules remain unchanged. Given two network clients, a validated appearance change reaches the other actor and remains after reconnect. Given malformed client values, the server rejects them. Given near/far actors and either hardware tier, assets and animation scheduling follow quality/distance policy without JavaScript errors. Given the finished package, evidence names the actual GPU and tier and all owned browser/server processes are stopped.

## Design Notes

The player replacement is a synchronous wrapper over the existing rig, so asynchronous GLB loading does not block world construction or break existing call sites. Templates own shared immutable GPU resources; actors own only cloned transforms, skeleton textures and mixers. Low-tier materials use Lambert and bone texture shader compatibility follows the existing WebGL1 policy. Server state already carries validated locomotion, seat and emotes; reuse those signals rather than trusting arbitrary client clip names.

## Spec Change Log

- Review and verification fixed compatibility visibility, preserved legacy clothing bits, expired remote emotes, asynchronous load races and displacement-based Run→Walk behavior. Keep the shared templates, independent skeletons and unchanged physics. See [QA report](n1int-qa.md) for evidence and the unrelated pre-existing server check failure.

## Verification

Run `node --check` on changed JavaScript; pure motion tests, relevant server/network tests, `tests/pages` and `tests/wave7_*`; `node tools/check_assets.mjs`; gpulock full/lite diagnostics. Read external evidence JSON and inspect screenshots for Idle/Walk/Run, crowds and low-tier rendering. Performance comparisons alternate old/new with identical camera, tier and actor counts; record practical limitations rather than claiming refresh-capped FPS as maximum throughput.

## Suggested Review Order

1. [Local entry and controls](../js/main.js#L265), [appearance choice](../js/ui/appearance.js#L8).
2. [Actor/cache ownership](../js/n1_character.js#L11), [pure motion policy](../js/n1_motion.js#L2).
3. [Network representation](../js/shared/n1.js#L3), [server validation](../server/src/social/appearance.js#L6), [remote rendering](../js/net/remote_avatars.js#L304).
4. [Real WS/DB acceptance](../server/test/n1_profile_integ.test.js), [rig lifecycle tests](../tests/net/n1_rig.test.mjs), [QA evidence and limits](n1int-qa.md).
