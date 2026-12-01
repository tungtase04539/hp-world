---
title: ENV5 weather pilot
type: feature
created: 2026-10-24
status: done
baseline_commit: 7b8a3046e8b17fb998053054bec61a9430958947
---

## Intent and constraints

Implement the single weather pilot authorized on 24 October, following ENV5_SPEC A1–A5/F5: nine scheduled states, clear/rain/fog visuals, procedural ambience, opt-in gameplay hooks. No push, release, paid generation, real weather, typhoon, or new quests. Sunny rendering must preserve existing settings. Touch controls never select quality. Original user request and `../ENV5_SPEC.md` remain the requirements; this document records implementation decisions and evidence.

## Code map

- `js/weather.js`: pure v1 seasonal/hour probability table, deterministic hold schedule and analytic parameters.
- `js/weatherfx.js`: clock adapter, debug, state event, one GPU rain batch, sparse roof mask, water proximity, flags.
- `js/net/net.js`: exposes existing ClockSync world time and day epoch without changing protocol.
- `js/daynight.js`, `js/skymodel.js`: existing sky/clouds/sun/FogExp2/PMREM cadence.
- `js/roadtex.js`: wet albedo and Phong highlight uniforms; no extra road pass.
- `js/audio.js`: two reusable filtered-noise loops, file replacement hook.
- `js/vehfx.js`: routes opt-in solo rain grip through existing vehicle environment.
- `tools/perf_weather.mjs`, `qa/weather/run.sh`: pinned same-session A/B, timer queries and 8 matching street views.

## Tasks and acceptance

- [x] Given a season/hour, weights normalize to 100% and match A1 summer afternoon example.
- [x] Given common v1/seed/clock/dayEpoch, late join/reload/rewind reproduce all parameters and hold bounds.
- [x] Given a transition boundary, cloud/rain/fog/wind/wetness remain continuous, including fog after 09:00.
- [x] Given clear or weather disabled, original cloud/light/fog and dry-road values remain unchanged.
- [x] Given rain, one static GPU particle batch, roof mask, wet road/sidewalk and softer light apply; no reflection pass.
- [x] Given fog, existing fog strengthens with water proximity; inland effect is limited.
- [x] Given default flags, gameplay effects remain off; debug force is QA-gated.
- [x] Required automated checks, full/lite diag, GPU image review and measured budget report.
- [x] Contact sheet, KNOWLEDGE weather section and §10, local commit.

## Synchronization contract

All clients use `WEATHER_VERSION=1`, `WEATHER_SEED=0x48505735`, and `WEATHER_EPOCH=2026-01-01T00:00Z`. Each hold derives its weighted selection and duration from seed + revision. Season uses the server timestamp's Vietnam calendar month (UTC+7). Hour weights use the server's `dayEpoch/dayLength`, not the client's render clock. Hold/interpolation/wetness use real server milliseconds. A bounded cache of up to 512 recent events and binary search make frame work bounded; a late join regenerates the same history. No weather packets or per-particle network traffic are added.

`net.weatherClock()` reuses the current WELCOME/PONG/WORLD ClockSync channel. Until that arrives, the solo fallback anchors Date.now once against performance.now; solo day/night follows the common phase. Local clocks differing before server synchronization cannot promise shared weather. V1 seed/version are shipped constants; server-configurable seed/version snapshots and schema migration remain integration work. Do not enable authority-sensitive rewards from client events.

QA: `?weather=clear|cloudy|overcast|drizzle|showers|thunderstorm|fog|cold|humid` (aliases sunny/rain/mist; off disables). `__hp.weather.force('showers')` fades, second argument true snaps for measurement; null resumes schedule. `weatherchange` on window carries a copied snapshot. `__hp.weather.flags` has vehicleGrip/npcUmbrella/npcShelter, all false. `gameplay()` exposes proposed grip/umbrella/shelter decisions without NPC models or rewards. Vehicle opt-in applies only solo; existing online server weather remains authoritative.

## Visual/audio scope

Rain count TIER0/1/2/3 = 200/600/1800/3200, one Points draw, no shadow. Roof texture 9×9 updates at most 2 Hz or after moving 4m, uses existing footprint heights. It approximates roofs; bridge/awning coverage needs the dedicated shelter index in a later integration. No splash, puddle, SSR or planar reflection is added. Wet Phong highlight is the existing direct light pass, including lite. Fog uses camera proximity to real water polygons, rather than volumetric layers. Thunderstorm/cold/humid are schedule presets; lightning, thunder events and vegetation wind are later work.

Procedural audio reuses one noise buffer, two persistent filter/gain paths, existing master mute/gesture policy. No audio files/credits. `setWeatherAmbienceHook(fn)` receives rain_street/rain_awning, intensity, wind, ready for reviewed D ambience replacements.

## Verification

Run commands in `qa/weather/run.sh`; server port 9925 only. `node --check` on modified modules. GPU results identify actual `__hp.tier`/`__hp.gpu`, not requested quality. GPU measurement sums non-disjoint EXT_disjoint_timer_query_webgl2 results for renderer passes grouped per frame; unavailable results stay null. CPU probe follows tools/perf's rAF-to-macrotask convention; scheduling noise is included, not just weather update cost. weatherCpuP95 separately times the controller update + water/roof-mask work; it excludes the existing day/night/render submission cost. Hardware runs use 120 frames/state, software fallback 30 frames/state and 640x360; all nine presets are measured, bracketed by disabled controls. Compare all nine presets between disabled controls in the same session/camera, plus eight screenshots per GPU. Report baseline limits and budget misses openly.

## Suggested review order

- Deterministic state and interpolation contract: [weather.js](../js/weather.js).
- Clock, QA and render adapter: [weatherfx.js](../js/weatherfx.js).
- Existing world integration: [main.js](../js/main.js), [daynight.js](../js/daynight.js).
- Budget evidence: [perf_weather.mjs](../tools/perf_weather.mjs), [weather.test.mjs](../tests/weather.test.mjs).


## Measured evidence (24 October 2026)

- 48 screenshots: 8 matched views x clear/showers/fog x NVIDIA dGPU / AMD iGPU; inspected contact sheet and individual rain/fog frames. Rain was narrowed, tilted and made translucent after image review. Contact: `C:/Users/Admin/hp-world-work/env5/weather_contact.jpg`; full table: sibling `weather_perf.md`; source JSON/images: sibling `weather_qa/`.
- Sunny proof uses old committed modules (7b8a3046) and current modules in one Chrome/GPU, 08:00 frozen, same camera/DPR, traffic hidden, tree wind disabled equally. Mean absolute RGB difference: 0.01346 / 0.01311 / 0.01307 on 255; 715 of 921,600 pixels differ (0.078%). Existing dynamic tree sway explains the larger unpinned-image difference; no clear material/light tuning was changed.
- `diag` full/TIER3/NVIDIA and lite/TIER1/AMD: **all entities OK, zero JS errors**. Sparse checkout keeps audit absent: `check_herokit.mjs` reads the committed keep blob through `git show` only on ENOENT, preserving the existing hash validation; 718/718 heroes match.
- The required test suite retains the task's `HPW_NO_DEPLOY` setting. The deployment-stub test expects exit 2, but this deliberate guard exits 9 before reaching its stub. That is reported as a failed test, not silently bypassed. All other page/wave7/weather tests pass; one existing test is skipped. No deploy command was authorized or executed against a service.
- GPU deltas are compared with the mean of the two disabled controls. Controller CPU is small; full-frame CPU/frame-p95 deltas still contain scheduler/traffic variation (even clear vs disabled, with identical render parameters). **The complete A3/F4 CPU/frame gate is not certified.** TIER0 is SwiftShader and already has a very slow baseline; its renderer timer is software execution, not a hardware GPU certification. Do not claim all A3 gates passed or expand/release on these figures.
- Procedural audio uses the existing buffer; incremental resident decoded PCM is zero. Weather state switches do not allocate additional rain geometry/materials/sources. The per-frame snapshot objects and fixed 9x9 roof data remain small; the history cache is bounded at 512 events.

Remaining integration: full shelter index for awnings/bridges, splash/puddles if budget permits, lightning/thunder/vegetation wind, authoritative server seed/version/snapshot schema and downstream NPC/job adapters. Real weather/typhoons remain deferred. Tight CPU/frame profiling and software fallback performance need further work before production gates can be called green.


### Final hardware budget summary

| TIER / actual GPU | Max delta GPU p95 / A3 cap | Max calls-p95 delta / cap | Controller CPU p95 max |
|---|---:|---:|---:|
| 1 / Radeon 890M, lite | +0.356 / 1.0 ms | +3.5 / 4 | 0.1 ms |
| 2 / Radeon 890M, auto | +0.807 / 1.5 ms | +2.5 / 8 | 0.1 ms |
| 3 / RTX 4060 Laptop, full | +1.105 / 2.0 ms | +4.5 / 12 | 0.1 ms |
| 0 / SwiftShader, 640x360 | +163.938 ms software renderer timer (not a pass) | +2.5 / 2 | 0.3 ms |

Whole-frame CPU delta maxima were +2.55/+5.35/+6.90 ms on TIER1/2/3, and frame-p95 regressions +18.8/+26.3/+14.2%. **Those measured gates exceed A3/F4, so the full budget gate does not pass this run.** Clear and disabled controls also vary despite identical render parameters. No ceiling was increased; production acceptance needs a proper CPU/GC/scheduling trace and repeated paired controls. TIER0 is already approximately 1.6 FPS in rain and has a very slow baseline; no playable-FPS claim is made for software rendering.

All final hardware measurements were rerun sequentially with one Chrome total after the software pass ended. JSON evidence committed at [qa/weather/results.json](../qa/weather/results.json), with all nine presets, both disabled controls, full-frame calls including shadow passes, triangles, heap, timer-query availability and actual adapter. Final exact test command: 77 tests, 75 passed, 1 existing skip, 1 deployment guard failure described above. Node syntax checks passed for all modified modules.
