---
title: B4 occupational NPC expansion
status: implemented-local-QA
baseline_commit: 5833a115d4e92394cf1bfa91934daf99a1974e5f
context: [docs/NPC4_SPEC.md, docs/npc4/REVIEW.md]
---

<frozen-after-approval>
## Intent
Implement the user-authorized B4 expansion from six pilot bases to eight and forty occupational roles, then integrate a local ambient population with existing server-authoritative quest NPCs. Preserve IDs, schedules, gates and rewards. Use the approved A2 pipeline and cheap local variants; at most 300 additional Meshy credits and USD4 images within the shared image ledger.

## Boundaries & Constraints
Always: respect CLAUDE/KNOWLEDGE, disk >45GB, GPU lock shell commands, original fictional people and generic equipment, heavy assets only on assets-storage with lite counterparts. No push, release, production flag, secrets in output, ports 9100–9101 or extra paid retries. User explicitly authorizes implementation and package commits; no intermediate approval necessary.

## I/O & Edge-Case Matrix
| Scenario | Input | Expected | Handling |
|---|---|---|---|
| Schedule | open/close, split, midnight | half-open and wrap rules | no spawn outside shifts |
| Gate | closed sea gate | suppress related roles | preserve quest IDs |
| Missing asset | failed GLB | visible kit fallback | no quest loss |
| Unsafe slot | water, road, footprint, outside radius | suppress | no arbitrary fallback |
| Player | approaches worker | yield/greet with cooldown | no unsafe retreat |
| Voice | absent B3 | named clip hook + subtitles | no paid runtime voice |
</frozen-after-approval>

## Code Map
- tools/npc4: resumable asset generation, export, packaging, evidence.
- content/npc4/expand.json: forty roles, at least 160 candidate variants, schedules/loops/voice names.
- js/npc4_policy.js, js/npc4.js: deterministic policy and rendering/cache.
- js/main.js, js/npcs.js, js/traffic.js: QA flag, legacy ID and walker capacity integration.
- tools/asset_urls.mjs, js/assets.js: pinned assets storage and shared build inventory.

## Tasks & Acceptance
- [x] Add P7/P8 and export validated near/lite derivatives within budget.
- [x] Define forty roles, four variants each, youth dialogue and clip-name hooks.
- [x] Integrate hybrid NPC simulation, distance cadence, LOD, total tier caps and reactions.
- [x] Preserve authoritative quest service, IDs, gates and split shifts.
- [x] Run syntax/pages/wave7/new tests; full/lite diag; alternating GPU evidence and eight views.
- [x] Self-review, fix findings, document limits and commit packages with KNOWLEDGE §10.

Given each TIER, when N4 runs, then named and ambient share 24/56/112/176 slots. Given missing assets, when a quest giver is approached, then kit fallback remains. Given production defaults, when page loads, then N4 remains behind its QA flag. Given a scheduled occupational slot, when active and safe, then its role loop and dialogue follow its preset.

## Verification
node --check for changed JS/MJS; node --test tests/pages/*.test.mjs tests/wave7*.test.mjs and NPC4 policy tests. GPU commands live in .sh and acquire gpulock. Raw evidence includes tier, gpu, seed, gameHour, LOD counters and A/B frame samples. No inference of human recognition acceptance or ten-minute leak acceptance without actual evidence.

## Spec Change Log

## Design Notes
Use imported Three skinning for Meshy rigs (never NBONE11). Keep named registry authoritative while render allocation prioritizes nearby conversation. Candidate presets remain explicitly unapproved pending human recognition.

B3 became available during final QA. Reused core from 816c2193 without weather branch changes, connected recorded greetings via local audioPilot=1, retained occupational clip hooks and added actual playback/subtitle evidence. Additional voice spend is zero. Production remains disabled.
