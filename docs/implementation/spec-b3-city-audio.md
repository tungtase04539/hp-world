---
title: B3 — nối âm thanh và thời tiết vào game
type: feature
created: 2026-10-24
status: approved
review_loop_iteration: 0
context: [CLAUDE.md, KNOWLEDGE.md, docs/ENV5_SPEC.md, docs/ENV5_SFX.md]
---

<frozen-after-approval reason="human-owned intent">

## Intent

**Problem:** Game currently plays procedural sound; the completed music, casual NPC voice and CC0 effects remain outside the game. Weather A4 has a replacement hook but no file mixer.

**Approach:** Connect the existing pilot catalog to a demand-loaded mixer and actual gameplay events. Preserve procedural fallback, bilingual subtitles, tier budgets and internal pilot status. First merge weather A4; then deliver one cohesive audio integration package with evidence.

## Boundaries & Constraints

**Always:** Work on env5 in env5/wt. Follow ENV5_SPEC B/C/D, pilot/sfx/PROPOSAL.md and GIONG_HAI_PHONG.md. Use final casual v3 selections documented in pilot/LISTEN.md, including revised ideaId/variant. Keep C free space above 45 GB. Store heavy audio only on assets-storage with assets_lite counterparts; code contains catalog, hashes and sanitized provenance. Record implementation knowledge and §10 in the package commit. Coordinate with concurrent work without modifying other worktrees.

**Ask First:** New spending or expansion beyond the supplied pilot assets requires a separate user instruction.

**Never:** Push, publish, deploy_pages, enable production audio flags, expose keys, invent approvals or rights, commit heavy audio on the code branch, use ports 9100–9101, or run Chrome/GPU outside gpulock and a checked-in .sh command. Do not create new generated art/audio or call paid services for this integration.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|---|---|---|---|
| Start | First user gesture | Resume context and load selected audio only | No gesture means no autoplay exception |
| Selection | Hour, stable weather, active task | Task overrides weather; weather overrides hourly chill; completion stinger | Two streamed music decks, safe crossfade |
| NPC | Collision, near miss, blocked, horn, greeting, vendor, weather, task or onboarding | Positioned voice, VI/EN cues, nonrepeating variants and priority | Cooldowns, bounded spontaneous chatter, protect task speech |
| Mix | Voice foreground | Music ducks about 8 dB and recovers smoothly | Overlap never compounds duck |
| Settings | Music/voice/SFX/ambience volume or mute | Persistent independent controls; subtitles survive voice mute | Invalid storage uses defaults |
| Load | Missing file, offline, corrupt decode | Procedural fallback and bounded retry | No unhandled rejection or repeated fetch storm |
| Lifecycle | Hidden tab, changed region, interrupted speech | Pause/cancel stale work, restore current state | Dispose sources, timers and decoded buffers |
| Budget | Tier or data saver changes | Demand loads and cache/PCM/polyphony remain bounded | Evict unneeded buffers, preserve critical cues |

</frozen-after-approval>

## Code Map

- `js/audio.js`: existing procedural mixer, effects, weather hook and stats.
- `js/main.js`: audio gesture, world/player updates, weather state and debug API.
- `js/npcs.js`, `js/quests.js`, `js/ui.js`: NPC actors, task transitions and interaction UI; follow existing call sites for onboarding and jobs.
- `js/device.js`, `js/assets.js`, `tools/build_pages.mjs`, `tools/check_assets.mjs`: tier selection, pinned asset storage and packaging checks.
- `index.html`, `js/i18n.js`: bilingual controls and subtitles.
- `C:/Users/Admin/hp-world-work/ai33/pilot/`: source OGG, final selections, subtitle cues, metadata and proposal; source ledgers reside in parent ai33.

## Tasks & Acceptance

**Execution:**
- [x] Merge env5-weather including A4: merge commit be535e5b, no conflicts.
- [x] `content/audio/manifest.json`, `content/audio/provenance.jsonl`, `tools/package_audio.mjs`: validate final selections, codec/hash/bytes and sanitize provenance; package full/lite on assets-storage locally without pushing. Preserve real quarantine/approval status and pilot-only access.
- [x] `js/audio.js`, `js/audio_catalog.js`: implement bounded file loading, streamed music decks, priority/ducking, independent buses, positioned short clips and instrumentation. Keep cheap procedural effects and replace only mapped file effects.
- [x] `js/main.js`, `js/npcs.js`, `js/quests.js` and existing interaction modules: connect real events, region/hour/weather and task transitions; animate available mouth geometry only during speech. Document absent rig support.
- [x] `index.html`, `js/ui.js`, `js/i18n.js`: add persistent controls and timed bilingual subtitle rendering.
- [x] `tools/check_assets.mjs`, `tools/build_pages.mjs`: include audio storage validation and selected packaging without putting binaries on env5.
- [x] `tests/audio.test.mjs`: cover selection boundaries, cooldown/priority, variant repetition, settings, load failure, cancellation and memory limits.
- [x] `qa/audio/run.sh`, `qa/audio/results.json`, `docs/B3-audio.md`: capture reproducible event log plus screenshots or audible recording where supported; measure payload/PCM/performance and record limitations. Final full/lite ran on 890M; RTX rerun blocked by another long GPU journey, initial RTX evidence retained separately.
- [x] `KNOWLEDGE.md`: update technical rules and §10; self-review once, fix findings once, commit integration package.

**Acceptance Criteria:**
- Given a gameplay event, when the corresponding pilot feature is enabled internally, then the expected catalog ID and positioned source appear in the event log with correct subtitle cues.
- Given gameplay in rain or fog, when the state remains stable, then weather audio transitions without duplicate procedural music or repeated source creation.
- Given each tier, when exploring and doing tasks, then measured initial bytes, cache, PCM and active sources satisfy the referenced budgets; results include __hp.tier and __hp.gpu.
- Given full and lite builds, when diagnostics run, then JavaScript error count is zero and visual evidence is inspected on dgpu and igpu.

## Spec Change Log

## Verification

- Run node --check on modified JavaScript; run tests/pages and tests/wave7_*.test.mjs plus weather and new audio tests.
- Run node tools/check_assets.mjs against the locally pinned storage commit.
- Run full/lite diagnostics and evidence capture through tools/qa/gpulock.mjs using .sh entrypoints; record baseline and audio-active frame metrics.
- Inspect screenshots with image viewing tools, inspect audio event chronology, and report any unavailable audible recording explicitly.
- Stop only servers and Chrome processes started for this package before returning results; verify git status and free disk space.
