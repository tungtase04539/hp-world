# XB10 round 1 source registry

BUILD mode on pinned base `d00553c031b2c0d19d21107dccf67de86ca6781e` (2026-11-12). Round 1 has empty overrides and defects. Source bytes remain authoritative; no aesthetic values are copied into the registry.

## Sections

| Section / owner | Mode | Generator and argv | Outputs |
| --- | --- | --- | --- |
| lut / X0d | source | tools/gfx/build_luts.mjs --in content/gfx/design_src/XD6/data/xd6_look.json --out js/gfx/lut_data.js | js/gfx/lut_data.js |
| sky / XB4a | source | tools/gfx/xb4a_data.mjs --source content/gfx/design_src/XD6/data/xd6_look.json --out js/gfx/sky/sky_data.js | js/gfx/sky/sky_data.js |
| light / XB4c | source | tools/gfx/xb4c_data.mjs --input content/gfx/design_src/XD6/data/xd6_look.json --out js/gfx/light/light_data.js | js/gfx/light/light_data.js |
| weather / XB4d | source | tools/gfx/xb4d_data.mjs --input content/gfx/design_src/XD6/data/xd6_look.json --out js/gfx/weather/weather_data.js | js/gfx/weather/weather_data.js |
| veg / XB6 | source | tools/gfx/xb6_data.mjs  | js/gfx/veg/veg_data.js, js/gfx/surfaces/surface_data.js |
| surfaces / XB6 | source | tools/gfx/xb6_data.mjs  | js/gfx/veg/veg_data.js, js/gfx/surfaces/surface_data.js |
| street / XB5 | source | tools/gfx/street_rules.mjs --in content/gfx | js/gfx/street/street_data.js |
| actors / XB7 | source | tools/gfx/build_actor_look.mjs --in xb7-pristine --source xb7 --out js/gfx/actors/look_data.js | js/gfx/actors/look_data.js |
| materials_render / XB3/XB10 | runtime | None  |  |

All commands run in a bounded, non-symlink scratch mirror. Source-mode overrides are applied to every physical input before any generator runs. Shared sources and the veg/surfaces generator form the `--section` closure. Generator commands, inputs, pointer prefixes and outputs are registered in code and checked against the JSON registry. Only declared runtime outputs return to the checkout; street normalized content stays in scratch. `--check` writes no repository file.

## Sources and allowed pointers

### lut

- `content/gfx/design_src/XD6/data/xd6_look.json` — `6a4d4fe5e398b36c9faaf5f5b3a5bcaec44c343196a11aa6aac131d38add37b6`

Allowed prefixes: `/lut/recipe`, `/keys/*/grade`, `/weather/clear/grade`, `/weather/cloudy/grade`, `/weather/overcast/grade`, `/weather/drizzle/grade`, `/weather/showers/grade`, `/weather/thunderstorm/grade`, `/weather/fog/grade`, `/weather/cold/grade`, `/weather/humid/grade`.

### sky

- `content/gfx/design_src/XD6/data/xd6_look.json` — `6a4d4fe5e398b36c9faaf5f5b3a5bcaec44c343196a11aa6aac131d38add37b6`

Allowed prefixes: `/keys/*/grade/evBias`, `/keys/*/light`, `/keys/*/city`, `/weather/clear/cloud`, `/weather/clear/shadow`, `/weather/clear/light`, `/weather/clear/fog/densityMul`, `/weather/cloudy/cloud`, `/weather/cloudy/shadow`, `/weather/cloudy/light`, `/weather/cloudy/fog/densityMul`, `/weather/overcast/cloud`, `/weather/overcast/shadow`, `/weather/overcast/light`, `/weather/overcast/fog/densityMul`, `/weather/drizzle/cloud`, `/weather/drizzle/shadow`, `/weather/drizzle/light`, `/weather/drizzle/fog/densityMul`, `/weather/showers/cloud`, `/weather/showers/shadow`, `/weather/showers/light`, `/weather/showers/fog/densityMul`, `/weather/thunderstorm/cloud`, `/weather/thunderstorm/shadow`, `/weather/thunderstorm/light`, `/weather/thunderstorm/fog/densityMul`, `/weather/fog/cloud`, `/weather/fog/shadow`, `/weather/fog/light`, `/weather/fog/fog/densityMul`, `/weather/cold/cloud`, `/weather/cold/shadow`, `/weather/cold/light`, `/weather/cold/fog/densityMul`, `/weather/humid/cloud`, `/weather/humid/shadow`, `/weather/humid/light`, `/weather/humid/fog/densityMul`.

### light

- `content/gfx/design_src/XD6/data/xd6_look.json` — `6a4d4fe5e398b36c9faaf5f5b3a5bcaec44c343196a11aa6aac131d38add37b6`

Allowed prefixes: `/lamps/ambientAssumed`, `/lamps/catalogue/*/cct`, `/lamps/catalogue/*/headH`, `/lamps/catalogue/*/cone`, `/lamps/catalogue/*/radius`, `/lamps/catalogue/*/bat`, `/lamps/catalogue/*/intensity0`, `/lamps/catalogue/*/headEmissive`, `/lamps/catalogue/*/interiorEmissive`, `/lamps/catalogue/*/spill`, `/lamps/catalogue/*/rangeM`, `/lamps/catalogue/*/targetsLinear`, `/lamps/catalogue/*/derivedTargets`, `/lamps/catalogue/*/mix`, `/lamps/catalogue/*/emissive`, `/lamps/catalogue/*/share`, `/lamps/catalogue/*/alt/cct`, `/lamps/catalogue/*/alt/share`, `/city/windowsLit`, `/city/shopsOpen`, `/city/windowMix`, `/city/hpsWarmup`.

### weather

- `content/gfx/design_src/XD6/data/xd6_look.json` — `6a4d4fe5e398b36c9faaf5f5b3a5bcaec44c343196a11aa6aac131d38add37b6`

Allowed prefixes: `/weather/clear/fog`, `/weather/clear/rain`, `/weather/cloudy/fog`, `/weather/cloudy/rain`, `/weather/overcast/fog`, `/weather/overcast/rain`, `/weather/drizzle/fog`, `/weather/drizzle/rain`, `/weather/showers/fog`, `/weather/showers/rain`, `/weather/thunderstorm/fog`, `/weather/thunderstorm/rain`, `/weather/fog/fog`, `/weather/fog/rain`, `/weather/cold/fog`, `/weather/cold/rain`, `/weather/humid/fog`, `/weather/humid/rain`, `/wet/classes/*/albedoWetMul`, `/wet/classes/*/satWetMul`, `/wet/classes/*/roughWet`, `/wet/classes/*/dryTimeMul`, `/splash/sizeM`, `/riverFog/layer`, `/riverFog/inland`, `/riverFog/motion/driftMs`, `/lightning/flash/pulses`, `/lightning/flash/pulseMs`, `/lightning/flash/gapMs`, `/lightning/flash/totalMs`, `/lightning/flash/afterglowMs`.

### veg

- seasons: `content/gfx/veg/seasons.json` — `edfd3567dda7ffb63bc3657a363f1f9e6e432b26e6091a49a19392e3c4381f87`
- species: `content/gfx/veg/species.json` — `3dc961106099fcce521d40f3ecc243555d639e870e07359ee48285ce1523e63b`
- light: `content/gfx/veg/leaf_light.json` — `62eb3d2205b1d44ece06beda0a240c817b286f887c8333aebddcd42cd6257c66`
- understory: `content/gfx/veg/understory.json` — `3d4d9e243655b0890e975520be2eea7f20eb7cb47f6c5b056b7973035c45386c`
- atlas: `content/gfx/veg/atlas_layout.json` — `4facc1b63232feaa165e647219eb229f64961dd09112b838b80a8d09722fd494`

Allowed prefixes: `seasons:/species/phuong/foliageMul`, `seasons:/species/phuong/foliage`, `seasons:/species/phuong/flush`, `seasons:/species/phuong/turn`, `seasons:/species/phuong/red`, `seasons:/species/phuong/flower`, `seasons:/species/phuong/fruit`, `seasons:/species/phuong/litter`, `seasons:/species/bang/foliageMul`, `seasons:/species/bang/foliage`, `seasons:/species/bang/flush`, `seasons:/species/bang/turn`, `seasons:/species/bang/red`, `seasons:/species/bang/flower`, `seasons:/species/bang/fruit`, `seasons:/species/bang/litter`, `seasons:/species/sau/foliageMul`, `seasons:/species/sau/foliage`, `seasons:/species/sau/flush`, `seasons:/species/sau/turn`, `seasons:/species/sau/red`, `seasons:/species/sau/flower`, `seasons:/species/sau/fruit`, `seasons:/species/sau/litter`, `seasons:/species/xacu/foliageMul`, `seasons:/species/xacu/foliage`, `seasons:/species/xacu/flush`, `seasons:/species/xacu/turn`, `seasons:/species/xacu/red`, `seasons:/species/xacu/flower`, `seasons:/species/xacu/fruit`, `seasons:/species/xacu/litter`, `seasons:/species/banglang/foliageMul`, `seasons:/species/banglang/foliage`, `seasons:/species/banglang/flush`, `seasons:/species/banglang/turn`, `seasons:/species/banglang/red`, `seasons:/species/banglang/flower`, `seasons:/species/banglang/fruit`, `seasons:/species/banglang/litter`, `seasons:/species/da/foliageMul`, `seasons:/species/da/foliage`, `seasons:/species/da/flush`, `seasons:/species/da/turn`, `seasons:/species/da/red`, `seasons:/species/da/flower`, `seasons:/species/da/fruit`, `seasons:/species/da/litter`, `seasons:/species/me/foliageMul`, `seasons:/species/me/foliage`, `seasons:/species/me/flush`, `seasons:/species/me/turn`, `seasons:/species/me/red`, `seasons:/species/me/flower`, `seasons:/species/me/fruit`, `seasons:/species/me/litter`, `seasons:/species/cau/foliageMul`, `seasons:/species/cau/foliage`, `seasons:/species/cau/flush`, `seasons:/species/cau/turn`, `seasons:/species/cau/red`, `seasons:/species/cau/flower`, `seasons:/species/cau/fruit`, `seasons:/species/cau/litter`, `seasons:/species/co/foliageMul`, `seasons:/species/co/foliage`, `seasons:/species/co/flush`, `seasons:/species/co/turn`, `seasons:/species/co/red`, `seasons:/species/co/flower`, `seasons:/species/co/fruit`, `seasons:/species/co/litter`, `seasons:/species/topi/foliageMul`, `seasons:/species/topi/foliage`, `seasons:/species/topi/flush`, `seasons:/species/topi/turn`, `seasons:/species/topi/red`, `seasons:/species/topi/flower`, `seasons:/species/topi/fruit`, `seasons:/species/topi/litter`, `seasons:/species/catcut/foliageMul`, `seasons:/species/catcut/foliage`, `seasons:/species/catcut/flush`, `seasons:/species/catcut/turn`, `seasons:/species/catcut/red`, `seasons:/species/catcut/flower`, `seasons:/species/catcut/fruit`, `seasons:/species/catcut/litter`, `seasons:/species/lop/foliageMul`, `seasons:/species/lop/foliage`, `seasons:/species/lop/flush`, `seasons:/species/lop/turn`, `seasons:/species/lop/red`, `seasons:/species/lop/flower`, `seasons:/species/lop/fruit`, `seasons:/species/lop/litter`, `species:/species/*/leafRough`, `species:/species/*/translucency`, `species:/species/*/redTranslucency`, `light:/translucency/tint`, `light:/translucency/k_by_species`.

### surfaces

- materials: `content/gfx/surfaces/xd1_ground_water.json` — `35cafa7999580d4b9fa1297c98bd1f40adb99f8d877208643287b8d72c688745`
- wet: `content/gfx/surfaces/xd6_wet.json` — `3fdc658a81fa32d13cec39853939bfd7cf242ff6b345b52ae0eaafeef6686564`
- ground: `content/gfx/surfaces/xd5_ground.json` — `496874bcd8cde58eca196c51e7b730856bf01bde5faba4f451a0813a03dd980e`

Allowed prefixes: `materials:/materials/*/roughness`, `materials:/materials/*/normalStrength`, `wet:/wet/classes/*/albedoWetMul`, `wet:/wet/classes/*/satWetMul`, `wet:/wet/classes/*/roughWet`, `wet:/wet/classes/*/dryTimeMul`.

### street

- kit: `content/gfx/street_kit.json` — `cd5197b6507ad2d82d4c01e5f180f60ac04a2f2b6a897aeb5e04509a1bc9e89d`
- rules: `content/gfx/street_rules.json` — `60aa1afd8bee51e6d0d266ff7d96b85fc570a8a08bc8d2d81eede79c757411b7`
- signs: `content/gfx/sign_system.json` — `464335ead546a49da31475d35c1cb3c6bc54e055da1f0ca1223303317b582b8b`

Allowed prefixes: `kit:/material_classes/concrete/rough`, `kit:/material_classes/concrete/metal`, `kit:/material_classes/concrete/opacity`, `kit:/material_classes/concrete/transl`, `kit:/material_classes/concrete/alphaTest`, `kit:/material_classes/metal_paint/rough`, `kit:/material_classes/metal_paint/metal`, `kit:/material_classes/metal_paint/opacity`, `kit:/material_classes/metal_paint/transl`, `kit:/material_classes/metal_paint/alphaTest`, `kit:/material_classes/metal_rust/rough`, `kit:/material_classes/metal_rust/metal`, `kit:/material_classes/metal_rust/opacity`, `kit:/material_classes/metal_rust/transl`, `kit:/material_classes/metal_rust/alphaTest`, `kit:/material_classes/inox/rough`, `kit:/material_classes/inox/metal`, `kit:/material_classes/inox/opacity`, `kit:/material_classes/inox/transl`, `kit:/material_classes/inox/alphaTest`, `kit:/material_classes/plastic/rough`, `kit:/material_classes/plastic/metal`, `kit:/material_classes/plastic/opacity`, `kit:/material_classes/plastic/transl`, `kit:/material_classes/plastic/alphaTest`, `kit:/material_classes/fabric/rough`, `kit:/material_classes/fabric/metal`, `kit:/material_classes/fabric/opacity`, `kit:/material_classes/fabric/transl`, `kit:/material_classes/fabric/alphaTest`, `kit:/material_classes/tarp/rough`, `kit:/material_classes/tarp/metal`, `kit:/material_classes/tarp/opacity`, `kit:/material_classes/tarp/transl`, `kit:/material_classes/tarp/alphaTest`, `kit:/material_classes/umbrella/rough`, `kit:/material_classes/umbrella/metal`, `kit:/material_classes/umbrella/opacity`, `kit:/material_classes/umbrella/transl`, `kit:/material_classes/umbrella/alphaTest`, `kit:/material_classes/translucent/rough`, `kit:/material_classes/translucent/metal`, `kit:/material_classes/translucent/opacity`, `kit:/material_classes/translucent/transl`, `kit:/material_classes/translucent/alphaTest`, `kit:/material_classes/sign/rough`, `kit:/material_classes/sign/metal`, `kit:/material_classes/sign/opacity`, `kit:/material_classes/sign/transl`, `kit:/material_classes/sign/alphaTest`, `kit:/material_classes/wood/rough`, `kit:/material_classes/wood/metal`, `kit:/material_classes/wood/opacity`, `kit:/material_classes/wood/transl`, `kit:/material_classes/wood/alphaTest`, `kit:/material_classes/bamboo/rough`, `kit:/material_classes/bamboo/metal`, `kit:/material_classes/bamboo/opacity`, `kit:/material_classes/bamboo/transl`, `kit:/material_classes/bamboo/alphaTest`, `kit:/material_classes/rubber/rough`, `kit:/material_classes/rubber/metal`, `kit:/material_classes/rubber/opacity`, `kit:/material_classes/rubber/transl`, `kit:/material_classes/rubber/alphaTest`, `kit:/material_classes/glass/rough`, `kit:/material_classes/glass/metal`, `kit:/material_classes/glass/opacity`, `kit:/material_classes/glass/transl`, `kit:/material_classes/glass/alphaTest`, `kit:/material_classes/card/rough`, `kit:/material_classes/card/metal`, `kit:/material_classes/card/opacity`, `kit:/material_classes/card/transl`, `kit:/material_classes/card/alphaTest`.

### actors

- manifest: `tests/fixtures/gfx_xb10b/XB7/MANIFEST.json` — `8681f47c82998da72b154cdfed2acf30a7e06e4eabd50420502f9f9b07cb4a13`
- readme: `tests/fixtures/gfx_xb10b/XB7/README.txt` — `6dd040081c7ef2dd886d92ee0ccc40af113aa66321f1d1fff53c2fedb7f0637e`
- lamps: `content/gfx/design_src/XD1/data/lamps.json` — `3c1fd2366e66a647105dd10d900aa855c40d6ba6f1ff7f940d50efcc034475d0`
- tokens: `content/gfx/design_src/XD1/data/materials_tokens.json` — `825e24c0db660e4823eb4e814eb5a3c80125d9a29fbf5eb8cf718907d4757613`
- spec: `content/gfx/design_src/XD1/SPEC.md` — `ca12263165567511354fd2e6b0b1221fba09d9f476638f5cff6011e4ab64f527`
- xd6: `content/gfx/design_src/XD6/data/xd6_look.json` — `6a4d4fe5e398b36c9faaf5f5b3a5bcaec44c343196a11aa6aac131d38add37b6`
- xd6spec: `content/gfx/design_src/XD6/SPEC.md` — `c7b6e9bf5a162602d4411c1310b86b83324aa3e9d0dc14ba81b82258a2d942fa`

Allowed prefixes: `tokens:/materials/*/roughness`, `xd6:/wet/classes/*/albedoWetMul`, `xd6:/wet/classes/*/satWetMul`, `xd6:/wet/classes/*/roughWet`, `xd6:/wet/classes/*/dryTimeMul`.

### materials_render

- `content/gfx/materials.json` — `2ca5ba38c7fb27263f2addc3a5e8a5c19cc992db1a5223e8eac8f334e0564564`

Allowed prefixes: `/render/cutAlphaTest`, `/render/detail/strength`, `/render/detail/frequency`, `/render/detail/fadeM`, `/render/flatMetal/metalness`, `/render/flatMetal/roughness`, `/render/glassEnv`, `/render/t1NearM`, `/render/verticalWet`.

## Provenance and binding

The five consumed DESIGN files are byte copies verified against SOURCE_MAP. XB7 MANIFEST.json and README.txt are verbatim copies in tests/fixtures/gfx_xb10b/XB7; aliases are created only in scratch. The actor generator gains a source-path option in exactly ten changed lines: it still validates the pristine manifest and source bytes, then reads the separately verified overlay and records those actual source hashes. Its default invocation and original generated bytes stay identical. Neither committed nor scratch manifests are rewritten.

The sole runtime binding imports lookOverrides in materials/library.js and merges its materials_render result over catalog.render. Empty overrides retain the original catalog identity required by injected token/decal feeds; a nonempty override uses a local catalog copy. Runtime generation emits complete changed top-level render branches, preserving nested siblings. look.js is inert and worker safe. No other consumer imports the new look modules.

## Defects and cameras

No defect, street, budget, flag, parity-pin, geometry, camera, asset, or upstream generated-output change. No occlusion movement was requested or performed. C2/C5 walk and C4 phone remain X0cF-FOLLOWUP/XH0a; C8 seams remain XB8.

## Flags and host handoff

The real parser membership test gives all fourteen shipped keys, including street, for gfx2=1. XB10_ON=gfx2=1. The mixed gfx2=1,street form is not used.

The combined fixture calls the frozen GBFXa probeChecks unchanged, preserving its events('ready') result, and appends library identity, actor idempotence, exposure and C4/C8 solar checks from the live session. --street-ready-ms replaces the historical preload; p3_checks.mjs remains unchanged.

Native software-browser evidence and final gates are recorded in docs/XB10b_REPORT.md. Any bake must match the exact committed registry and street source tree.

no GPU timing, colour or Gate B claim

## Compiler dependency inventory

The complete consumed-file inventory, including generator code and the shared sky model, is retained in source-inventory.json in the job evidence. These code inputs supplement the authoritative DESIGN and canonical source hashes above.

| Dependency | SHA256 |
| --- | --- |
| js/brands.js | 5d0bcd448177a279211abba61781a1e70956ffdbb83a02a149444efec8df2981 |
| js/skymodel.js | cda17131d0e8e04948c7cc1e80f8e0560411bc12ec9eb10d6eaa3f21d10fad91 |
| tools/ci_brand_grep.mjs | d984cba9f6348b3e3cdd440d7d00920416c96dd74536b8f6968128f7eb833da8 |
| tools/data/brand_denylist_extra.json | 830a8a39257c49c15c9e03ebc5e3b9ec41047ea5fe0c204fc521f25a9b36cd45 |
| tools/gfx/build_actor_look.mjs | 8166e428e7b5554b73a6eda00e60c6cdb5648382950588a881e8a209857eb6d8 |
| tools/gfx/build_luts.mjs | 5a69a995a3568d64512c2f1c01a983ee8574fef6b0f7e81182dd23de0a33bd31 |
| tools/gfx/patch_audit.mjs | be097bd2f11d2edcb435e4a26282be7551a642ddbfc844f33ed8c3e1bc01a7d4 |
| tools/gfx/street_rules.mjs | cf813c87705841250fd269999cc1ee119bda952af47e2a9f9bac0609b7652f9b |
| tools/gfx/xb10_look.mjs | 0c5a57ccf904ceb6ff55e4db5fdea5c7edf88df93d2e063894ce3dad74b479ce |
| tools/gfx/xb4a_data.mjs | 1c59bac3033a1d29b0898015e908b21f172f43cd0d41ff5e7594658ebd0aabe5 |
| tools/gfx/xb4c_data.mjs | fb4bdee2ee67fb5e3000eedfc187d511c6be7bdaadf795c7d89e81520a481f84 |
| tools/gfx/xb4d_data.mjs | eb425a35d0d5eaeb843ec3e1e81044a7b8539d1dc2f74615c29815a94b5c3f82 |
| tools/gfx/xb6_data.mjs | 38eb70343d96e7dd6d93dd45b37976962be6ff5b9f2476c6675c4a56cf7c9172 |
| tools/source_text_context.mjs | 1fcadc09a71e24af90b029f9d3d39478d9444e781459587d189049c2efc4e55b |
