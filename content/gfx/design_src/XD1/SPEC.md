# XD1: Look-dev bible, Phố Cảng graphics wave (Claude Design, 05/11/2026)

Binding inputs: `OWNER_DECISIONS_GFX.md` X1 (semi-realistic, consistent with N1 characters and UI v3), X8 (street identity), X9 (light/weather), X12 (weak devices keep the same style with less detail), X13 (diversity), X14/GQ1/GQ9 (all materials are AI-generated, no owner photos). Plan row: `GFX_BUILD_PLAN.md` §5 XD1. This file states the target. The numbers live in `data/*.json`, which is the single source. `prompts/gen_data.mjs` regenerates `data/` and `assets/`. If you change a number, edit the generator and re-run it. Do not edit the JSON by hand.

| file | content | consumers |
|---|---|---|
| `data/materials_tokens.json` | 51 material classes: albedo sRGB dark/typ/light, linear luminance, roughness range, metalness, normal strength, wet response, texel density, tile size | XD5 (generation limits), XB3 (`content/gfx/materials.json` rows), XB4 (wet), D7/XB7 (vehicle rows) |
| `data/palettes.json` | weighted paint/roof/shutter palettes for the 12 XD2 families + common roofs/shutters | XD2, XB1/XB2 (seeded choice), XD7 |
| `data/lighting_keys.json` | 14 time keys (the 11 from the plan row plus 10:00, 18:00 and 20:30 for golden variants): sun elevation/azimuth/K/colour, sky colours, sky:sun ratio, EV100, exposure multiplier, shadow, fog, LUT grade, bloom | XD6 (refines), X0d (LUT), XB4 |
| `data/lamps.json` | 19 night lamps (sodium, LED, shop, sign, window, lantern, port flood, uplight, vehicle), classes L0–L4, window-lit ratio by hour | XB4 light grid, XD3 signs, XD2 night windows, XB7 vehicles |
| `data/interior_rigs.json` | 8 interior light rigs | D3 / D3-K, XD2 night windows |
| `data/concept_frames.json` | Gate A frame list, chosen candidate, prompt id | Gate A, XB10 (target look per golden scene) |
| `assets/palette_strips.svg` | one strip per family (top to bottom in `palettes.json` order: tube_house, french_shophouse, french_villa, collective_housing, highrise_new, port_warehouse, civic, market_hall, pagoda_generic, suburban_single, townhouse_estate, kiosk_temporary, roofs_common, shutters_common). Swatch width = weight. No text. | reviewers |
| `assets/lighting_keys_strip.svg` | one column per key in `lighting_keys.json` order: sky gradient + sun disc at its elevation; fog chip; LUT gain chip; amber bar = EV100/15 | reviewers |
| `assets/lamp_swatches.svg` | lamp colour and size by class, in `lamps.json` order | reviewers |
| `img/gate_a/*.png` | 8 concept frames 2048×1152 (chosen); `img/cand/` holds all candidates | owner (Gate A), XB10 |
| `prompts/*.jsonl`, `prompts/build.mjs` | exact prompts (provenance; ledger `hp-world-work/openai/spend.jsonl`, tags `bulk:xd1_*`) | provenance.json (XD5/XB3 ingestion) |

## 1. Style statement

**"A real Hải Phòng afternoon, seen through a clean lens."** Proportions, scale, materials and light behave as in reality. Colour is clean and a little richer than a photo. Shapes are slightly simplified, with crisp silhouettes. There is no grime noise, no film grain and no chromatic aberration. The city must read at a glance on a 6-inch phone, so we prefer **readable mid-scale detail** (balconies, awnings, wires, bikes) over micro-detail (pores, cracks smaller than 5 cm).

Rules (testable in the golden shots):
1. **Scale is real.** Storey height is 3.3–3.6 m for tube houses and 4.2–5 m for the French ground floor. A door is 2.2–2.6 m and a scooter seat is 0.78 m. N1 characters are 1.55–1.75 m. Nothing is cartoon-enlarged.
2. **Saturation ceiling.** Wall albedo stays at HSV saturation ≤ 0.55, except accent families (signs, umbrellas, plastic stools, phượng). Accents may reach 0.85. Accents should cover ≤ 15 % of screen area in a street view, so red phượng and plastic stools stand out against calmer walls.
3. **Value structure.** Wall albedo has linear luminance 0.10–0.75 (`guards.wallAlbedoLinLum`). Nothing is pure white or pure black. The noon look comes from contrast (LUT contrast 1.12), not from white walls.
4. **Edges.** Kit modules carry a 1–3 cm bevel or a baked edge highlight in the trim sheet, which gives the "slight stylisation" crispness. Do not add toon outlines.
5. **Weathering is storytelling, not noise.** Age shows through 3–6 large decals per facade (streaks under sills, a damp base, moss on ledges, patched plaster), not through a noisy albedo. Albedo textures stay calm (low-frequency variation ≤ ±12 % luminance).
6. **Text-free textures.** Every sign, awning and poster texture is blank. The game draws lettering (XD3 word list, bundled font with the `vietnamese` and `latin-ext` subsets). Plates on vehicles are blank. There are no brands and no logos.
7. **Light first.** The mood comes from the lighting keys and the LUT (§4), not from coloured albedo. One material set must look right at 05:45 fog, 12:00 noon and 20:30 rain.

### 1.1 Consistency sheet: city vs N1 characters vs UI v3
| aspect | N1 characters | city (this bible) | UI v3 |
|---|---|---|---|
| realism | semi-realistic, about 55 bones, real proportions | semi-realistic, real proportions | flat glass on top of the world |
| skin and cloth vs walls | cloth roughness 0.7–0.9, skin 0.45–0.55 with SSS-lite | plaster 0.78–0.92, so walls must never look glossier than cloth | — |
| key colours | everyday clothing, muted | walls muted (rule 2), accents in phượng red | day accent `#CF2B1B` = `veg.flower_phuong` typ `#C7281A`; night accent amber `#FFB347` ≈ `shop.warm`/sodium. The UI palette is the city palette. |
| lighting | lit by the same light grid at night (XB4) | — | night theme `bg` `#0E1B2A` = the 19:30 key `skyTop` |
| contact | contact shadow under feet (all tiers) | contact shadow under bikes and stalls | — |

Check: in every golden scene an N1 character at 3 m distance must hold its value against the wall behind it (character mean luminance differs from the wall by ≥ 0.08 linear, or a rim/back light separates it).

## 2. Material tokens (`data/materials_tokens.json`)

Classes: `wall.*` 8, `roof.*` 5, `open.*` 5, `metal.*` 4, `ground.*` 11, `veg.*` 4, `fabric.*` 3, `prop.*` 5, `veh.*` 4, `water.*` 2.

- **Albedo.** `albedo_srgb.dark..light` is the allowed range for a de-lit texture's mean colour (sampled over the central 80 %). XD5 rejects or re-grades any texture outside it. `typ` is the default tint for procedural or grey-box use.
- **Roughness / metalness.** These are the class range, used as the remap target for the roughness that X0e derives from height. Metals are 0 or 1 except rust (0.15–0.2), which blends.
- **normalStrength** multiplies the normal that X0e derives from height (1 = as derived). Glass and wire have ≈ 0.
- **Wet response (XB4):** `albedo *= mix(1, wet.dark, wetness * porous)`, `roughness = mix(r, wet.rough, wetness)`. `puddle: true` classes receive the puddle mask (XD6 shapes). Ceramic tile and metal barely darken but get glossy. Plaster and brick darken a lot and stay fairly matte.
- **Texel density** at LOD0 on T3: `texelsPerMetre_T3`. On T2 it is the same. On T2M/T1 halve it, following the KTX2 resolution row of budget §3. Hero materials (`wall.stucco_french`, `ground.stone_paving`, `wall.mould_trim`) keep 1024 on T2M.
- **Water** uses the albedo as the absorption/scatter colour. Cấm river is silty brown-green and Tam Bạc is greener and calmer. It is never blue.

## 3. Palettes (`data/palettes.json`)

There are 12 families, matching the XD2 list. Each building draws one wall colour by weight with its seed, then applies the age class (`age_mix`). Old means saturation −15 %, value −8 %, plus decals. **Neighbour rule:** two adjacent buildings of the same family must differ by ΔE2000 ≥ 8 in wall colour, or draw again (max 4 tries). This is part of the X13 repetition metric. Tube houses carry the colour spread (14 entries including mint, salmon and sky blue). French buildings stay in ochre/cream with green shutters. Collective housing is faded, and its colour diversity comes from residents' extensions (steel cages, tôn), not from paint.

## 4. Lighting keys (`data/lighting_keys.json`)

Condensed (sun elevation for Hải Phòng 20.86°N, June; XD6 adds December):

| time | look | sun el. / K | EV100 | expMul | shadow (penumbra°, opacity) | LUT temp / sat / contrast |
|---|---|---|---|---|---|---|
| 05:45 | dawn river fog, lamps on | −2 / — | 8.5 | 1.35 | none | −6 / 0.88 / 0.90 |
| 07:00 | cloudy morning | 13 / 3800 | 11.5 | 1.15 | 2.5, 0.60 | −2 / 0.92 / 0.95 |
| 08:30 | fresh morning | 32 / 4800 | 13.5 | 1.00 | 0.8, 0.42 | +2 / 1.05 / 1.00 |
| 10:00 | after rain | 52 / 5300 | 14.3 | 0.95 | 0.6, 0.40 | 0 / 1.08 / 1.05 |
| 12:00 | harsh noon | 86 / 5700 | 15.0 | 0.86 | 0.5, 0.32 | +1 / 0.96 / 1.12 |
| 15:30 | moving clouds | 40 / 5100 | 14.0 | 0.95 | 0.7, 0.42 + cloud shadow 45 % | +2 / 1.04 / 1.05 |
| 17:20 | golden hour | 11 / 3300 | 12.8 | 1.05 | 1.0, 0.38, blue tint | +10 / 1.10 / 1.05 |
| 17:40 | port sunset | 5 / 2600 | 11.8 | 1.12 | 1.4, 0.50 | +16 / 1.15 / 1.08 |
| 18:00 | aerial sunset | 1 / 2200 | 10.8 | 1.20 | 2.0, 0.70 | +14 / 1.10 / 1.05 |
| 18:15 | dusk reflections | −2 / — | 9.5 | 1.30 | none | +6 / 1.05 / 1.00 |
| 19:30 | night signs | — (moon 4100 K) | 4.5 | 1.55 | none | −4 / 1.05 / 1.08 |
| 20:30 | heavy rain night | — | 4.0 | 1.60 | none | −6 / 0.95 / 1.10 |
| 21:00 | square at night | — | 4.5 | 1.55 | none | −3 / 1.05 / 1.08 |
| 22:00 | port floods | — | 4.0 | 1.60 | none | −8 / 0.95 / 1.12 |

- **Calibration (XB4, once):** at 12:00, a 0.18 grey card lands at sRGB 118 ± 6. All `expMul` values are relative to that calibration (base `LIGHT.exposure` 1.0).
- **Shadow opacity** is the shadowed/lit luminance ratio on a horizontal plane. Noon is the hardest at 0.32. Shadows always take a cool tint from the sky (golden hour uses an explicit `#5A6E9A`).
- **Night is never black:** paving between lamps ≥ sRGB 35, under a lamp 150–170 (calibrated at C1 21:00).
- **Vegetation:** leaf translucency 0.35 (back-lit leaves take 35 % of sun colour × leaf albedo). Phượng flowers are emissive-free with translucency 0.45, so back-lit blooms glow at golden hour. XD4 owns the details.
- **River fog (05:45):** height 4 m above water, reaches 60 m inland, gone by 07:30. XD6 owns the animation.

## 5. Night lamp catalogue (`data/lamps.json`)

Classes: **L0** glint · **L1** emissive + bloom (signs, windows, tail lights) · **L2** small light-grid point 5–22 m (shop spill, park globes, headlights) · **L3** street lamps and uplights 10–30 m (T3: the nearest 4 may cast shadows) · **L4** high-mast port floods 50–80 m with fog halo.

Street mix: sodium 2000 K 45 % (old streets, Tam Bạc, port roads), LED 4000 K 40 % (arterials, squares), LED 5000 K 15 % (new districts, bridges). Shops: warm 3000 K 45 %, neutral 4000 K 30 %, cool tube 6500 K with a slight green 25 %. The street mixes warm sodium pools with cool shop tubes; this warm/cool mix is the signature "phố đèn" look. Windows lit: 18:30 35 %, 20:00 65 %, 22:00 50 %, 00:00 15 %, 05:00 8 %. Of lit windows, 60 % are warm 2700 K, 30 % cool 6000 K and 10 % TV flicker.

## 6. Interior light rigs (`data/interior_rigs.json`)

`home_evening`, `shop_grocery`, `cafe_warm`, `pho_noodle`, `repair_workshop`, `office_panel`, `market_hall`, `pagoda_shrine`. Each gives the key type, colour temperature, ambient ratio, an accent, and the matching exterior window emissive. D3 interiors seen from the street must match the window emissive of the same rig.

## 7. Gate A concept frames (`img/gate_a/`, `data/concept_frames.json`)

There is one frame per golden scene (§4 of the build plan), main condition, 2048×1152. Each frame was generated with `gpt-image-2.5-sunburst` at medium quality from self-written descriptions; no photo was used as input. Two to four candidates were made per scene, and the chosen one was visually checked for lettering, logos and plates.

What the frames set: colour mood per time of day, density of the street identity (wires, signs, awnings, bikes, quán cóc, phượng), and the value structure. **What they do not set:** exact landmark geometry. The Nhà hát lớn and the market hall in the frames are impressions; the procedural landmarks in `js/lm/` stay authoritative, built at real dimensions. The frames lean more photographic than the game will be. The game target is the same light and colour with the simplification of §1 rules 4–5. People and vehicles in the frames are generic.

## 8. LOD / TIER notes (all profiles keep the same look, X12)

- T3/T2 use the full tokens. T2M uses the same tokens at half texel density, wet roughness via the cheap path (no SSR) and lamp-streak puddles. T1 uses the same albedo and palette, roughness collapsed to the class `typ` (no roughness map), baked canyon AO, and lamps as L1/L2 only with L3 reduced to radius 15 m. T0 uses albedo plus palette only.
- The LUT and lighting keys are identical on every profile. Colour mood must never differ by device; only detail and shadow quality differ.
- Distant kit cards (LOD1, HLOD) bake albedo × a 0.6 AO approximation, with no baked sun, so time-of-day lighting stays consistent.

## 9. Provenance

All images are AI-generated from the prompts in `prompts/`. Each call is logged in `hp-world-work/openai/spend.jsonl` with the tag `bulk:<id>`. The frames were visually checked by Claude Design on 05/11/2026 (no legible text, no logos, plates blank or illegible). They are internal review images and are not ingested into the game.
