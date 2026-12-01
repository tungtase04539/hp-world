# XB8 HLOD look contract

`hp.gfx.hlod/1` applies the existing packed horizon building record to the GFX2 look. The worker record remains the base 18 bytes per vertex: packed count, Float32 position, Int8 normal, Uint8 sRGB colour. `remapHorizonColours(pos,nrm,col,HLOD_DATA)` edits only the colour view in place. A roof is selected when `normal.y >= 89`; every other face is a wall. The nearest squared sRGB token wins and an equal distance keeps the lower token index.

`horizonLookOn(search)` calls `parseGfx2(search,{qa})` and returns `f.on && f.has('lod')`. `createHorizonLook({profile,data,nightU,fadeU,...})` owns the Standard material, two fixed warm registrations (`horizon-buildings-gfx2-v1` and `horizon-buildings-gfx2-v1-cityx`), one 64×64 RGBA8 window texture and their disposal. The material keeps roughness 0.9, metalness 0, vertex colours and the original polygon offset. The packed soup does not use `createLod2Material` because it has no LOD2 attributes.

The texture has eight bays by eight storeys. Each cell is sampled once from `windowLit` with the fixed seed `horizon-buildings-gfx2-fixed-seed` at hour 20; a one texel border prevents adjacent cells bleeding. Its mip chain uses `LinearMipmapLinearFilter`. World XZ is projected along the wall tangent and world Y is divided by the generated storey height. A stable offset from `floor(worldXZ / 24)` prevents neighbouring tiles from repeating the same phase. Emission is multiplied by `uHorizonNight`.

The generated data comes from the attached XD1 palettes/material tokens, XD2 material tables and all 14 original kit JSON files. The generator embeds the SHA-256 of every source and is deterministic. Values are retained as authored ranges; probabilities, weights and quantization metadata are excluded from dimensions. No image input or new colour is introduced.

The hook runs after the existing worker decode and before merge. It adds no geometry attributes, UVs, footprint IDs or transfer bytes. Legacy cache keys and requests stay separate from `mode:'gfx2'`; a flag-off startup does not import this module. Existing world-origin fade, core exemptions, CITYX complementary dither, T1 camera fog, roof-lamp term, scene fog and the X0d final LUT remain owner semantics. Terrain keeps its legacy material.

The runtime keeps one look and one texture for the city lifetime. On startup failure or teardown it unregisters both warm entries and disposes the texture/material. Warm objects carry position, normal, colour, UV and `aHorizonCore` so the compiled program is the actual HLOD attribute shape. The look reserves at most two programs and does not allocate per tile or frame.

## XB8H handoff

Run the real-GPU review with XB8b2's capture page after Gate B:
```sh
node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/diag.mjs --quality lite
node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/diag.mjs --quality full
node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/tour.mjs
```

XB8H owns real-GPU colour, seams and timing. Record OLED Care state, GPU/profile, shader keys, HLOD/CITYX ownership masks, program count after Start and the five profile captures. SwiftShader evidence from this box proves page behaviour and diagnostics only.
