---
title: ENV5 A4 rain and overcast correction
type: feature
created: 2026-10-24
status: implemented-performance-gate-failed
baseline_commit: 7e092ab
---

## Intent

Correct the sunny-looking rain documented in `../weather_contact.jpg`: overcast and rain need thick cloud cover, strongly reduced direct sunlight, cool grey illumination and weak or disabled sharp shadows. Distinguish fine drizzle from dense heavy showers. Wet roads and sidewalks must darken and show broader environmental/light reflections; puddles need animated ripples and higher tiers may add batched splashes. Preserve fog while reducing sharp shadows in dense morning fog. Rain at night needs elongated street-light reflections. Preserve clear-weather appearance and the existing tier budgets in ENV5_SPEC A3/F4.

No push or release. All GPU/Chrome runs use `tools/qa/gpulock.mjs` from shell scripts, on ports outside 9100–9101. Use existing procedural assets and tier-scaled effects; SSR/planar reflection is not a default A3 capability.

## Code map

- `js/weather.js`, `js/weatherfx.js`: existing state parameters and GPU weather batches, rain density, splash/ripple integration.
- `js/daynight.js`, `js/skymodel.js`: direct/ambient light, cloud cover, sun visibility and shadow response.
- `js/roadtex.js`: wet albedo, roughness/specular response and reflection cues on existing ground materials.
- `tools/perf_weather.mjs`: pinned same-session alternating disabled/enabled controls; actual whole-game animation callback CPU, all renderer passes and GPU queries.
- `qa/weather/contact.py`: 80-view contact sheet and per-state A3/F4 gate report from captured JSON.
- `qa/weather/`: shell QA orchestration and recorded validation evidence.

## Tasks and acceptance

- [x] Given overcast, drizzle or showers at 08:00, cloud cover and lighting visibly suppress sunny skies and crisp direct-sun shadows.
- [x] Given drizzle versus showers, fine light precipitation and dense heavier precipitation remain visually distinct on both hardware tiers.
- [x] Given rain, roads and sidewalks appear wet, with tier-scaled puddle/reflection/ripple cues and batched splashes where affordable.
- [x] Given night rain, street lights produce elongated wet-surface highlights.
- [x] Given dense morning fog, sharp shadows are reduced; clear skies retain their original lighting.
- [x] Capture eight matched angles for clear/overcast/drizzle/showers/fog on dGPU/full and iGPU/auto: `../weather_contact_v2.jpg`.
- [x] Measure alternating disabled/enabled pairs, actual `__hp.tier`/`__hp.gpu`, calls, CPU, GPU and frame p95; report every A3/F4 miss in `../weather_perf_v2.md`, including lite when available.
- [x] Full/lite diagnostic runs have zero JavaScript errors; pages, wave7 and weather tests pass or any unresolved failure is explicitly recorded.
- [x] Update KNOWLEDGE §10, commit locally, and stop owned server/Chrome processes.

## Validation status

Final application source is captured in all 80 daytime images, with six app SHA256 hashes recorded in the two `*_shots_final/report.json` files. The contact sheet was visually inspected: covered skies suppress sunny shadows, drizzle is finer than showers, roads darken and reflect the sky, and morning fog suppresses direct shadows. Images use 1280×720 DPR1, dGPU/full TIER3 and iGPU/auto TIER2; no generated assets or API credits were used.

The final untraced 600-frame/state matrix alternates off/state/off on dGPU/full TIER3, iGPU/auto TIER2 and iGPU/lite TIER1. GPU, draw-call and frame gates pass all 27 pairs. CPU passes 24/27: dGPU drizzle is +2.0 ms versus a +1.0 ms cap; iGPU auto showers is +1.8 ms and humid +1.3 ms versus +0.7 ms caps. Lite passes all nine CPU pairs. These three CPU failures remain unresolved; A3 is **not certified**. Earlier reports with six CPU failures remain as before-shadow references. Trace/smoke reports never replace the main gates. Shared-host traffic, GC and driver waits can affect callback wall time, but no thresholds or failed samples were removed.

Pages + wave7 + weather tests: 78 total, 77 pass, zero fail, one skip. `tools/perf_weather.mjs` syntax and an isolated synthetic RAF probe passed. The callback CPU measures the whole game callback; the historical rAF timestamp-to-task latency stays separate. Missing/disjoint GPU queries or mismatched source hashes cannot certify a pass.

Final full/lite diagnostics both report all invariants OK and zero JavaScript errors. Runtime checks confirm overcast direct light is 0.43% of clear daylight and dense morning fog 0.41% of clear morning light; covered states stop scheduling shadows and clear resumes them. One hundred forced weather transitions keep geometry/material/roof-texture IDs and the single weather-object count stable. Three final night views show elongated warm street-lamp reflections on wet pavement. Optional extra wet sheen on car/window materials was deferred to preserve the scope and budget.

## Design notes

Shadow refreshes stop when direct transmission falls to 2.5% or less. The light and castShadow stay allocated, retaining the shader variant and cached map. Reopening skies request a fresh map immediately. This removes shadow draws during covered weather without changing the workload of other game systems. The final pinned matrix is rerun after this scheduling change; earlier reports remain in `report_before_shadow.json` beside the captures.

The existing sky cubemap supplies wet-pavement reflections; no SSR, planar pass, new reflection render target or wetness texture is added. Asphalt darkens by up to 48%, sidewalks by 34%, with additional darkening in macro-texture puddles. Phong shininess rises to 65–180 as a smooth-surface approximation. Dry wetness zero leaves the road shading neutral. TIER 2–3 add procedural ring-normal ripples and up to four elongated lamp reflections; lower tiers retain the wet material and sky reflection. Lamp positions are collected once during day/night construction, then the nearest four are selected every 750 ms. Procedural pool centers use an approximate 8 m head height; clustered standalone lamp meshes retain their measured height.

Rain and splash particles share one non-shadow-casting batch, with 200/800/2400/5000 points by TIER. The last 128 points become splashes at TIER 2–3. Splash x/z stays fixed during its animation; wind affects falling rain only. A 9×9 nearest-filtered RGBA8 mask samples terrain, bridge/deck height, road surface offset and roof tops on a 4 m grid. This avoids float-texture extension requirements. R stores the conservatively rounded-up shelter height, G the rounded surface height, and B enables splashes on roads or elevated decks. Both height channels use 0.25 m units relative to `floor(camera terrain height) - 32 m`; decoding normalized bytes multiplies by 63.75. Floor rounding error is at most 0.125 m; conservative roof rounding adds less than 0.25 m. Heights outside the 63.75 m window clamp, so this local mask does not guarantee shelter accuracy for aerial cameras beside very tall roofs.

Mask queries are spread across nine frames. The completed texture, its center and height base publish together, keeping a previous valid mask while the replacement is built. The 4 m shelter grid approximates roof edges and narrow structures; it is not a per-particle raycast. Overcast sky noise is skipped at zero cover, clear-light tint remains neutral, and direct irradiance reduction suppresses crisp shadows. The current PCFSoft shadow filter does not use a changing shadow radius.

Saturated roof cells conservatively discard the rain column rather than leak rain through a roof beyond the encoded range; rain above such tall roofs is omitted. TIER0/1 vertex shaders omit splash texture sampling.
