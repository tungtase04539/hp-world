# CZP2 — release reference investigation

Pinned BASE (also HEAD when pre-commit probes ran): `aa7e817f2f3a2a21d94ce0c738a5242e65ad9e10`. Branch: `mac/CZP2`. Evidence: `/Users/macstudio/hp-world-work/jobs-out/CZP2`. Native macOS arm64. No push, deployment, download, child agent, or production source/manifest change.

The requested zero-reference release cannot be completed within WRITE_SET. A public reached module requests `content/v2/npcm/assets.json`, which is absent from the pinned tree; reached vehicle data also names two absent root SVGs. Adding include rows cannot create those files. Fixing or removing the references requires read-only source/content/assets. The required A0 source-context equality also fails before edits. No unverified content or internal overlay was admitted.

## Blockers requiring owner work

| Reference | Absent target | Classification |
|---|---|---|
| `js/npc80/npcm_bridge.js:338` | `content/v2/npcm/assets.json` | Already required by the shipped release |
| `js/v2/vehicle_kit_data.js:7545` | `assets/ferry_bow_eye.svg` | Already required by the shipped release |
| `js/v2/vehicle_kit_data.js:7746` | `assets/fleet_emblems.svg` | Already required by the shipped release |
| `content/gfx/design_src/XD6/data/xd6_look.json:2351` | `assets/puddle_stencils.svg` | Hypothetical data closure only; not admitted |
| `content/gfx/design_src/XD6/data/xd6_look.json:2857` | `assets/keyframe_sheet.svg` | Hypothetical data closure only; not admitted |

`blocked-targets.json` records `git cat-file -e BASE:<target>` exit 128 for every target. The first three targets account for ten current missing-reference findings (the emblem sprite has eight fragment references). The bow-eye note is a data literal finding; it is not represented as an observed runtime fetch. `js/npc80/npcm_bridge.js:338` is an actual `rawRead` request. No substitute or source-context exception was added.

## Contracts, census, and source residual

`CLAUDE.md` and relevant Pages, release, v2 and provenance sections of `KNOWLEDGE.md` were read. `requires.json` confirms all four source REQUIRES and the absent new-test REQUIRES_NOT on BASE. `dependency-history.txt` confirms CZP1, CZP3, NQ13 and SC07 merge commits in the pinned ancestry. No `final_gate.log` was read or synthesized. `census.txt` contains 156 BASE grep hits for manifest/plan/reference readers. Existing assertions and every manifest row/why remain byte-identical.

CZP1 records `CZP1_RESIDUAL 764`; this BASE has 650 located source-context errors. Comparison by file+reason, ignoring allowed line shifts, is unequal: 1 added / 115 removed. The added finding is `js/phone/rep.js:179:34: UI text: unproven content table`. `residual-comparison.json` records every delta. The classifier and read-only files remain untouched. This violates A0, independently of the missing-asset issue.

## Probe and decisions

`node E/deadline.mjs 900 node E/probe.mjs base_plan.json` runs the real HEAD plan and calls `checkRefs` with all shipped JavaScript and only `index.html`/`privacy.html` as entry HTML. `graph.json` independently retains the entry reached set and import/reference refusals. `base_plan.json` retains every full diagnostic and planned path/size; `decisions.json` has one row for every missing-reference finding, including duplicate occurrences. Reachability here is precisely the checkRefs literal import/Worker/URL graph; no absence from that graph was used to remove a finished gameplay feature.

Before: 3809 files / 1287196800 bytes / 914 errors / 234 missing-reference findings. After: the same 3,809 files / 1,287,196,800 bytes / 914 errors / 234 missing findings. `final_plan.json` and `plan-delta.json` confirm exact error equality and file/byte deltas of zero.

Decisions below are proposals only: **no include or exclude row was applied**. `include` means exact-path admission would be needed if scope/provenance and all gates can be cleared; `exclude` means the source module is absent from the entry reached set. No reached module is proposed for exclusion. Public-entry reachability of QA helper `js/gfx/street_qa/plans.js` prevents simply excluding it. No current missing edge is classified as a base URL: the current KTX2 failure names the real `basis_transcoder.wasm` file.

For each proposed v2 include row, the scope authority is OWNER_DECISION 13/11 00:41 (finished v2 gameplay). This does not authorize unrelated internal overlay files. `candidate-scan.json` is a hypothetical transitive literal closure, not a shipping or provenance approval. Its 239 candidates contain 234 existing files and five absent targets; none were admitted. The ten raw brand candidate files contain terms requiring contextual review (for example bamboo material, fruit, and poultry enclosure identifiers); no policy was weakened. Since no new data/assets ship, newly shipped provenance/overlay/image rows are **none**. Existing self-made records examined include `docs/v2/design/D1/PROVENANCE.md`, the D5 copies/hash records in `content/v2/fish_river.json` and `docs/G6a_REPORT.md`, and D7 byte identity in `docs/G5f_REPORT.md`; these records do not repair absent files.

| # | From | To | Reached | Decision | Evidence |
|---:|---|---|---|---|---|
| 1 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/civic.json` | no | exclude | `decisions.json#1` / `graph.json` / `base_plan.json` |
| 2 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/collective_old.json` | no | exclude | `decisions.json#2` / `graph.json` / `base_plan.json` |
| 3 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/f10_suburban.json` | no | exclude | `decisions.json#3` / `graph.json` / `base_plan.json` |
| 4 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/f11_estate.json` | no | exclude | `decisions.json#4` / `graph.json` / `base_plan.json` |
| 5 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/f12_roadside.json` | no | exclude | `decisions.json#5` / `graph.json` / `base_plan.json` |
| 6 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/fr_shop.json` | no | exclude | `decisions.json#6` / `graph.json` / `base_plan.json` |
| 7 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/fr_villa.json` | no | exclude | `decisions.json#7` / `graph.json` / `base_plan.json` |
| 8 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/highrise_new.json` | no | exclude | `decisions.json#8` / `graph.json` / `base_plan.json` |
| 9 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/index.json` | no | exclude | `decisions.json#9` / `graph.json` / `base_plan.json` |
| 10 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/market.json` | no | exclude | `decisions.json#10` / `graph.json` / `base_plan.json` |
| 11 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/port_warehouse.json` | no | exclude | `decisions.json#11` / `graph.json` / `base_plan.json` |
| 12 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/temple.json` | no | exclude | `decisions.json#12` / `graph.json` / `base_plan.json` |
| 13 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/tube_90s.json` | no | exclude | `decisions.json#13` / `graph.json` / `base_plan.json` |
| 14 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/tube_new.json` | no | exclude | `decisions.json#14` / `graph.json` / `base_plan.json` |
| 15 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/tube_old.json` | no | exclude | `decisions.json#15` / `graph.json` / `base_plan.json` |
| 16 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/civic.json` | no | exclude | `decisions.json#16` / `graph.json` / `base_plan.json` |
| 17 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/collective_old.json` | no | exclude | `decisions.json#17` / `graph.json` / `base_plan.json` |
| 18 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/f10_suburban.json` | no | exclude | `decisions.json#18` / `graph.json` / `base_plan.json` |
| 19 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/f11_estate.json` | no | exclude | `decisions.json#19` / `graph.json` / `base_plan.json` |
| 20 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/f12_roadside.json` | no | exclude | `decisions.json#20` / `graph.json` / `base_plan.json` |
| 21 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/fr_shop.json` | no | exclude | `decisions.json#21` / `graph.json` / `base_plan.json` |
| 22 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/fr_villa.json` | no | exclude | `decisions.json#22` / `graph.json` / `base_plan.json` |
| 23 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/highrise_new.json` | no | exclude | `decisions.json#23` / `graph.json` / `base_plan.json` |
| 24 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/market.json` | no | exclude | `decisions.json#24` / `graph.json` / `base_plan.json` |
| 25 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/paints.json` | no | exclude | `decisions.json#25` / `graph.json` / `base_plan.json` |
| 26 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/port_warehouse.json` | no | exclude | `decisions.json#26` / `graph.json` / `base_plan.json` |
| 27 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/temple.json` | no | exclude | `decisions.json#27` / `graph.json` / `base_plan.json` |
| 28 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/tube_90s.json` | no | exclude | `decisions.json#28` / `graph.json` / `base_plan.json` |
| 29 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/tube_new.json` | no | exclude | `decisions.json#29` / `graph.json` / `base_plan.json` |
| 30 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/tube_old.json` | no | exclude | `decisions.json#30` / `graph.json` / `base_plan.json` |
| 31 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/material_residency.json` | no | exclude | `decisions.json#31` / `graph.json` / `base_plan.json` |
| 32 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/materials.json` | no | exclude | `decisions.json#32` / `graph.json` / `base_plan.json` |
| 33 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/shopfront/index.json` | no | exclude | `decisions.json#33` / `graph.json` / `base_plan.json` |
| 34 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/shopfront/shopfront_plugins.json` | no | exclude | `decisions.json#34` / `graph.json` / `base_plan.json` |
| 35 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/shopfront/shopfront_slot.json` | no | exclude | `decisions.json#35` / `graph.json` / `base_plan.json` |
| 36 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/civic.json` | no | exclude | `decisions.json#36` / `graph.json` / `base_plan.json` |
| 37 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/collective_old.json` | no | exclude | `decisions.json#37` / `graph.json` / `base_plan.json` |
| 38 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/f10_suburban.json` | no | exclude | `decisions.json#38` / `graph.json` / `base_plan.json` |
| 39 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/f11_estate.json` | no | exclude | `decisions.json#39` / `graph.json` / `base_plan.json` |
| 40 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/f12_roadside.json` | no | exclude | `decisions.json#40` / `graph.json` / `base_plan.json` |
| 41 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/fr_shop.json` | no | exclude | `decisions.json#41` / `graph.json` / `base_plan.json` |
| 42 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/fr_villa.json` | no | exclude | `decisions.json#42` / `graph.json` / `base_plan.json` |
| 43 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/highrise_new.json` | no | exclude | `decisions.json#43` / `graph.json` / `base_plan.json` |
| 44 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/index.json` | no | exclude | `decisions.json#44` / `graph.json` / `base_plan.json` |
| 45 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/market.json` | no | exclude | `decisions.json#45` / `graph.json` / `base_plan.json` |
| 46 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/port_warehouse.json` | no | exclude | `decisions.json#46` / `graph.json` / `base_plan.json` |
| 47 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/temple.json` | no | exclude | `decisions.json#47` / `graph.json` / `base_plan.json` |
| 48 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/tube_90s.json` | no | exclude | `decisions.json#48` / `graph.json` / `base_plan.json` |
| 49 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/tube_new.json` | no | exclude | `decisions.json#49` / `graph.json` / `base_plan.json` |
| 50 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/tube_old.json` | no | exclude | `decisions.json#50` / `graph.json` / `base_plan.json` |
| 51 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/civic.json` | no | exclude | `decisions.json#51` / `graph.json` / `base_plan.json` |
| 52 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/collective_old.json` | no | exclude | `decisions.json#52` / `graph.json` / `base_plan.json` |
| 53 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/f10_suburban.json` | no | exclude | `decisions.json#53` / `graph.json` / `base_plan.json` |
| 54 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/f11_estate.json` | no | exclude | `decisions.json#54` / `graph.json` / `base_plan.json` |
| 55 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/f12_roadside.json` | no | exclude | `decisions.json#55` / `graph.json` / `base_plan.json` |
| 56 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/fr_shop.json` | no | exclude | `decisions.json#56` / `graph.json` / `base_plan.json` |
| 57 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/fr_villa.json` | no | exclude | `decisions.json#57` / `graph.json` / `base_plan.json` |
| 58 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/highrise_new.json` | no | exclude | `decisions.json#58` / `graph.json` / `base_plan.json` |
| 59 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/market.json` | no | exclude | `decisions.json#59` / `graph.json` / `base_plan.json` |
| 60 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/paints.json` | no | exclude | `decisions.json#60` / `graph.json` / `base_plan.json` |
| 61 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/port_warehouse.json` | no | exclude | `decisions.json#61` / `graph.json` / `base_plan.json` |
| 62 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/temple.json` | no | exclude | `decisions.json#62` / `graph.json` / `base_plan.json` |
| 63 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/tube_90s.json` | no | exclude | `decisions.json#63` / `graph.json` / `base_plan.json` |
| 64 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/tube_new.json` | no | exclude | `decisions.json#64` / `graph.json` / `base_plan.json` |
| 65 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/tube_old.json` | no | exclude | `decisions.json#65` / `graph.json` / `base_plan.json` |
| 66 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/material_residency.json` | no | exclude | `decisions.json#66` / `graph.json` / `base_plan.json` |
| 67 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/shopfront/index.json` | no | exclude | `decisions.json#67` / `graph.json` / `base_plan.json` |
| 68 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/shopfront/shopfront_plugins.json` | no | exclude | `decisions.json#68` / `graph.json` / `base_plan.json` |
| 69 | `js/gfx/kits/ao_sample_data.js` | `content/gfx/shopfront/shopfront_slot.json` | no | exclude | `decisions.json#69` / `graph.json` / `base_plan.json` |
| 70 | `js/gfx/kits/lod0.js` | `content/gfx/material_residency.json` | yes | include exact path | `decisions.json#70` / `graph.json` / `base_plan.json` |
| 71 | `js/gfx/kits/lod0.js` | `content/gfx/kits/variant/paints.json` | yes | include exact path | `decisions.json#71` / `graph.json` / `base_plan.json` |
| 72 | `js/gfx/kits/lod1.js` | `content/gfx/kits/variant/paints.json` | yes | include exact path | `decisions.json#72` / `graph.json` / `base_plan.json` |
| 73 | `js/gfx/kits/lod2.js` | `content/gfx/kits/variant/paints.json` | yes | include exact path | `decisions.json#73` / `graph.json` / `base_plan.json` |
| 74 | `js/gfx/kits/lod2.js` | `content/gfx/materials.json` | yes | include exact path | `decisions.json#74` / `graph.json` / `base_plan.json` |
| 75 | `js/gfx/kits/night.js` | `content/gfx/kits/collective_old.json` | yes | include exact path | `decisions.json#75` / `graph.json` / `base_plan.json` |
| 76 | `js/gfx/kits/night.js` | `content/gfx/kits/highrise_new.json` | yes | include exact path | `decisions.json#76` / `graph.json` / `base_plan.json` |
| 77 | `js/gfx/kits/night.js` | `content/gfx/kits/f10_suburban.json` | yes | include exact path | `decisions.json#77` / `graph.json` / `base_plan.json` |
| 78 | `js/gfx/kits/night.js` | `content/gfx/kits/f11_estate.json` | yes | include exact path | `decisions.json#78` / `graph.json` / `base_plan.json` |
| 79 | `js/gfx/kits/night.js` | `content/gfx/shopfront/shopfront_plugins.json` | yes | include exact path | `decisions.json#79` / `graph.json` / `base_plan.json` |
| 80 | `js/gfx/kits/runtime.js` | `content/gfx/kits/index.json` | yes | include exact path | `decisions.json#80` / `graph.json` / `base_plan.json` |
| 81 | `js/gfx/kits/runtime.js` | `content/gfx/materials.json` | yes | include exact path | `decisions.json#81` / `graph.json` / `base_plan.json` |
| 82 | `js/gfx/kits/runtime.js` | `content/gfx/material_residency.json` | yes | include exact path | `decisions.json#82` / `graph.json` / `base_plan.json` |
| 83 | `js/gfx/kits/runtime.js` | `content/gfx/shopfront/index.json` | yes | include exact path | `decisions.json#83` / `graph.json` / `base_plan.json` |
| 84 | `js/gfx/kits/runtime.js` | `content/gfx/type_rules.json` | yes | include exact path | `decisions.json#84` / `graph.json` / `base_plan.json` |
| 85 | `js/gfx/kits/runtime.js` | `content/gfx/kits/variant/paints.json` | yes | include exact path | `decisions.json#85` / `graph.json` / `base_plan.json` |
| 86 | `js/gfx/kits/shopfront.js` | `content/gfx/shopfront/shopfront_slot.json` | yes | include exact path | `decisions.json#86` / `graph.json` / `base_plan.json` |
| 87 | `js/gfx/kits/shopfront.js` | `content/gfx/shopfront/shopfront_plugins.json` | yes | include exact path | `decisions.json#87` / `graph.json` / `base_plan.json` |
| 88 | `js/gfx/kits/types.js` | `content/gfx/type_rules.json` | no | exclude | `decisions.json#88` / `graph.json` / `base_plan.json` |
| 89 | `js/gfx/materials/shared.js` | `content/gfx/materials.json` | yes | include exact path | `decisions.json#89` / `graph.json` / `base_plan.json` |
| 90 | `js/gfx/materials/shared.js` | `content/gfx/material_residency.json` | yes | include exact path | `decisions.json#90` / `graph.json` / `base_plan.json` |
| 91 | `js/gfx/materials/shared.js` | `content/gfx/lm_materials.json` | yes | include exact path | `decisions.json#91` / `graph.json` / `base_plan.json` |
| 92 | `js/gfx/materials/shared.js` | `content/gfx/textures.json` | yes | include exact path | `decisions.json#92` / `graph.json` / `base_plan.json` |
| 93 | `js/gfx/street_qa/plans.js` | `content/gfx/kits/civic.json` | yes | include exact path | `decisions.json#93` / `graph.json` / `base_plan.json` |
| 94 | `js/gfx/street_qa/plans.js` | `content/gfx/kits/collective_old.json` | yes | include exact path | `decisions.json#94` / `graph.json` / `base_plan.json` |
| 95 | `js/gfx/street_qa/plans.js` | `content/gfx/kits/f10_suburban.json` | yes | include exact path | `decisions.json#95` / `graph.json` / `base_plan.json` |
| 96 | `js/gfx/street_qa/plans.js` | `content/gfx/kits/f11_estate.json` | yes | include exact path | `decisions.json#96` / `graph.json` / `base_plan.json` |
| 97 | `js/gfx/street_qa/plans.js` | `content/gfx/kits/f12_roadside.json` | yes | include exact path | `decisions.json#97` / `graph.json` / `base_plan.json` |
| 98 | `js/gfx/street_qa/plans.js` | `content/gfx/kits/fr_shop.json` | yes | include exact path | `decisions.json#98` / `graph.json` / `base_plan.json` |
| 99 | `js/gfx/street_qa/plans.js` | `content/gfx/kits/fr_villa.json` | yes | include exact path | `decisions.json#99` / `graph.json` / `base_plan.json` |
| 100 | `js/gfx/street_qa/plans.js` | `content/gfx/kits/highrise_new.json` | yes | include exact path | `decisions.json#100` / `graph.json` / `base_plan.json` |
| 101 | `js/gfx/street_qa/plans.js` | `content/gfx/kits/index.json` | yes | include exact path | `decisions.json#101` / `graph.json` / `base_plan.json` |
| 102 | `js/gfx/street_qa/plans.js` | `content/gfx/kits/market.json` | yes | include exact path | `decisions.json#102` / `graph.json` / `base_plan.json` |
| 103 | `js/gfx/street_qa/plans.js` | `content/gfx/kits/port_warehouse.json` | yes | include exact path | `decisions.json#103` / `graph.json` / `base_plan.json` |
| 104 | `js/gfx/street_qa/plans.js` | `content/gfx/kits/temple.json` | yes | include exact path | `decisions.json#104` / `graph.json` / `base_plan.json` |
| 105 | `js/gfx/street_qa/plans.js` | `content/gfx/kits/tube_90s.json` | yes | include exact path | `decisions.json#105` / `graph.json` / `base_plan.json` |
| 106 | `js/gfx/street_qa/plans.js` | `content/gfx/kits/tube_new.json` | yes | include exact path | `decisions.json#106` / `graph.json` / `base_plan.json` |
| 107 | `js/gfx/street_qa/plans.js` | `content/gfx/kits/tube_old.json` | yes | include exact path | `decisions.json#107` / `graph.json` / `base_plan.json` |
| 108 | `js/gfx/street_qa/plans.js` | `content/gfx/kits/variant/civic.json` | yes | include exact path | `decisions.json#108` / `graph.json` / `base_plan.json` |
| 109 | `js/gfx/street_qa/plans.js` | `content/gfx/kits/variant/collective_old.json` | yes | include exact path | `decisions.json#109` / `graph.json` / `base_plan.json` |
| 110 | `js/gfx/street_qa/plans.js` | `content/gfx/kits/variant/f10_suburban.json` | yes | include exact path | `decisions.json#110` / `graph.json` / `base_plan.json` |
| 111 | `js/gfx/street_qa/plans.js` | `content/gfx/kits/variant/f11_estate.json` | yes | include exact path | `decisions.json#111` / `graph.json` / `base_plan.json` |
| 112 | `js/gfx/street_qa/plans.js` | `content/gfx/kits/variant/f12_roadside.json` | yes | include exact path | `decisions.json#112` / `graph.json` / `base_plan.json` |
| 113 | `js/gfx/street_qa/plans.js` | `content/gfx/kits/variant/fr_shop.json` | yes | include exact path | `decisions.json#113` / `graph.json` / `base_plan.json` |
| 114 | `js/gfx/street_qa/plans.js` | `content/gfx/kits/variant/fr_villa.json` | yes | include exact path | `decisions.json#114` / `graph.json` / `base_plan.json` |
| 115 | `js/gfx/street_qa/plans.js` | `content/gfx/kits/variant/highrise_new.json` | yes | include exact path | `decisions.json#115` / `graph.json` / `base_plan.json` |
| 116 | `js/gfx/street_qa/plans.js` | `content/gfx/kits/variant/market.json` | yes | include exact path | `decisions.json#116` / `graph.json` / `base_plan.json` |
| 117 | `js/gfx/street_qa/plans.js` | `content/gfx/kits/variant/paints.json` | yes | include exact path | `decisions.json#117` / `graph.json` / `base_plan.json` |
| 118 | `js/gfx/street_qa/plans.js` | `content/gfx/kits/variant/port_warehouse.json` | yes | include exact path | `decisions.json#118` / `graph.json` / `base_plan.json` |
| 119 | `js/gfx/street_qa/plans.js` | `content/gfx/kits/variant/temple.json` | yes | include exact path | `decisions.json#119` / `graph.json` / `base_plan.json` |
| 120 | `js/gfx/street_qa/plans.js` | `content/gfx/kits/variant/tube_90s.json` | yes | include exact path | `decisions.json#120` / `graph.json` / `base_plan.json` |
| 121 | `js/gfx/street_qa/plans.js` | `content/gfx/kits/variant/tube_new.json` | yes | include exact path | `decisions.json#121` / `graph.json` / `base_plan.json` |
| 122 | `js/gfx/street_qa/plans.js` | `content/gfx/kits/variant/tube_old.json` | yes | include exact path | `decisions.json#122` / `graph.json` / `base_plan.json` |
| 123 | `js/gfx/street_qa/plans.js` | `content/gfx/lm_materials.json` | yes | include exact path | `decisions.json#123` / `graph.json` / `base_plan.json` |
| 124 | `js/gfx/street_qa/plans.js` | `content/gfx/look.json` | yes | include exact path | `decisions.json#124` / `graph.json` / `base_plan.json` |
| 125 | `js/gfx/street_qa/plans.js` | `content/gfx/material_residency.json` | yes | include exact path | `decisions.json#125` / `graph.json` / `base_plan.json` |
| 126 | `js/gfx/street_qa/plans.js` | `content/gfx/materials.json` | yes | include exact path | `decisions.json#126` / `graph.json` / `base_plan.json` |
| 127 | `js/gfx/street_qa/plans.js` | `content/gfx/shopfront/index.json` | yes | include exact path | `decisions.json#127` / `graph.json` / `base_plan.json` |
| 128 | `js/gfx/street_qa/plans.js` | `content/gfx/shopfront/shopfront_plugins.json` | yes | include exact path | `decisions.json#128` / `graph.json` / `base_plan.json` |
| 129 | `js/gfx/street_qa/plans.js` | `content/gfx/shopfront/shopfront_slot.json` | yes | include exact path | `decisions.json#129` / `graph.json` / `base_plan.json` |
| 130 | `js/gfx/street_qa/plans.js` | `content/gfx/textures.json` | yes | include exact path | `decisions.json#130` / `graph.json` / `base_plan.json` |
| 131 | `js/gfx/street_qa/plans.js` | `content/gfx/type_rules.json` | yes | include exact path | `decisions.json#131` / `graph.json` / `base_plan.json` |
| 132 | `js/gfx/street_qa/plans.js` | `content/gfx/look.json` | yes | include exact path | `decisions.json#132` / `graph.json` / `base_plan.json` |
| 133 | `js/gfx/street_qa/plans.js` | `content/gfx/look.json` | yes | include exact path | `decisions.json#133` / `graph.json` / `base_plan.json` |
| 134 | `js/gfx/xb4_install.js` | `content/gfx/materials.json` | yes | include exact path | `decisions.json#134` / `graph.json` / `base_plan.json` |
| 135 | `js/interior/special/index.js` | `content/v2/shops.json` | yes | include exact path | `decisions.json#135` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 136 | `js/interior/special/index.js` | `content/v2/events.json` | yes | include exact path | `decisions.json#136` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 137 | `js/jobs4/food/hud.js` | `assets/v2/food/food-glyphs.svg` | yes | include exact path | `decisions.json#137` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 138 | `js/npc80/index.js` | `content/v2/npc_index.json` | yes | include exact path | `decisions.json#138` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 139 | `js/npc80/index.js` | `content/v2/npc80/anchors.json` | yes | include exact path | `decisions.json#139` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 140 | `js/npc80/index.js` | `content/v2/npc80/paths.json` | yes | include exact path | `decisions.json#140` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 141 | `js/npc80/index.js` | `content/v2/events.json` | yes | include exact path | `decisions.json#141` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 142 | `js/npc80/index.js` | `content/v2/world_v2.json` | yes | include exact path | `decisions.json#142` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 143 | `js/npc80/npcm_bridge.js` | `content/v2/npcm/bodies.json` | yes | include exact path | `decisions.json#143` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 144 | `js/npc80/npcm_bridge.js` | `content/v2/npcm/assets.json` | yes | NO-GO: target absent; cannot include or exclude reached module | `decisions.json#144` / `graph.json` / `base_plan.json` |
| 145 | `js/phone/rep.js` | `content/v2/places.json` | yes | include exact path | `decisions.json#145` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 146 | `js/phone/rep.js` | `content/v2/places.json` | yes | include exact path | `decisions.json#146` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 147 | `js/phone/rep.js` | `content/v2/places.json` | yes | include exact path | `decisions.json#147` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 148 | `js/shared/v2/jobs/service/design.js` | `assets/v2/d2-icons.svg` | yes | include exact path | `decisions.json#148` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 149 | `js/shared/v2/jobs/service/design.js` | `assets/v2/d2-icons.svg` | yes | include exact path | `decisions.json#149` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 150 | `js/shared/v2/jobs/service/design.js` | `assets/v2/d2-icons.svg` | yes | include exact path | `decisions.json#150` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 151 | `js/shared/v2/jobs/service/design.js` | `assets/v2/d2-icons.svg` | yes | include exact path | `decisions.json#151` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 152 | `js/shared/v2/jobs/service/design.js` | `assets/v2/d5/fish/fish-river_05-256.png` | yes | include exact path | `decisions.json#152` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 153 | `js/shared/v2/jobs/service/design.js` | `assets/v2/d2-icons.svg` | yes | include exact path | `decisions.json#153` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 154 | `js/shared/v2/jobs/service/design.js` | `assets/v2/d5/fish/fish-river_06-256.png` | yes | include exact path | `decisions.json#154` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 155 | `js/shared/v2/jobs/service/design.js` | `assets/v2/d2-icons.svg` | yes | include exact path | `decisions.json#155` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 156 | `js/shared/v2/jobs/service/design.js` | `assets/v2/d5/fish/fish-river_07-256.png` | yes | include exact path | `decisions.json#156` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 157 | `js/shared/v2/jobs/service/design.js` | `assets/v2/d2-icons.svg` | yes | include exact path | `decisions.json#157` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 158 | `js/shared/v2/jobs/service/design.js` | `assets/v2/d5/fish/fish-river_08-256.png` | yes | include exact path | `decisions.json#158` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 159 | `js/shared/v2/jobs/service/design.js` | `assets/v2/d2-icons.svg` | yes | include exact path | `decisions.json#159` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 160 | `js/shared/v2/jobs/service/design.js` | `assets/v2/d5/fish/fish-river_09-256.png` | yes | include exact path | `decisions.json#160` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 161 | `js/shared/v2/jobs/service/design.js` | `assets/v2/d2-icons.svg` | yes | include exact path | `decisions.json#161` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 162 | `js/shared/v2/jobs/service/design.js` | `assets/v2/d5/fish/fish-river_10-256.png` | yes | include exact path | `decisions.json#162` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 163 | `js/shared/v2/jobs/service/design.js` | `assets/v2/d2-icons.svg` | yes | include exact path | `decisions.json#163` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 164 | `js/shared/v2/jobs/service/design.js` | `assets/v2/d5/fish/fish-river_11-256.png` | yes | include exact path | `decisions.json#164` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 165 | `js/shared/v2/jobs/service/design.js` | `assets/v2/d2-icons.svg` | yes | include exact path | `decisions.json#165` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 166 | `js/shared/v2/jobs/service/design.js` | `assets/v2/d5/fish/fish-river_12-256.png` | yes | include exact path | `decisions.json#166` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 167 | `js/shared/v2/jobs/service/design.js` | `assets/v2/d2-icons.svg` | yes | include exact path | `decisions.json#167` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 168 | `js/shared/v2/jobs/service/design.js` | `assets/v2/d5/fish/fish-river_13-256.png` | yes | include exact path | `decisions.json#168` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 169 | `js/shared/v2/jobs/service/design.js` | `assets/v2/d2-icons.svg` | yes | include exact path | `decisions.json#169` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 170 | `js/shared/v2/jobs/service/design.js` | `assets/v2/d5/fish/fish-river_14-256.png` | yes | include exact path | `decisions.json#170` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 171 | `js/shared/v2/jobs/service/design.js` | `assets/v2/d2-icons.svg` | yes | include exact path | `decisions.json#171` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 172 | `js/shared/v2/jobs/service/design.js` | `assets/v2/d5/fish/fish-river_15-256.png` | yes | include exact path | `decisions.json#172` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 173 | `js/shared/v2/jobs/service/design.js` | `assets/v2/d2-icons.svg` | yes | include exact path | `decisions.json#173` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 174 | `js/shared/v2/jobs/service/design.js` | `assets/v2/d5/fish/fish-river_16-256.png` | yes | include exact path | `decisions.json#174` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 175 | `js/shared/v2/jobs/service/design.js` | `assets/v2/d2-icons.svg` | yes | include exact path | `decisions.json#175` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 176 | `js/ui/v2kit.js` | `assets/v2/D1/icons.svg` | yes | include exact path | `decisions.json#176` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 177 | `js/v2/integration/jobs.js` | `content/v2/so/am_thuc.json` | yes | include exact path | `decisions.json#177` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 178 | `js/v2/integration/ports.js` | `content/v2/shop_world.json` | yes | include exact path | `decisions.json#178` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 179 | `js/v2/integration/ports.js` | `content/v2/npc_index.json` | yes | include exact path | `decisions.json#179` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 180 | `js/v2/integration/ports.js` | `content/v2/npc80/anchors.json` | yes | include exact path | `decisions.json#180` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 181 | `js/v2/integration/ports.js` | `content/v2/npc80/paths.json` | yes | include exact path | `decisions.json#181` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 182 | `js/v2/integration/ports.js` | `assets/v2/d2-icons.json` | yes | include exact path | `decisions.json#182` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 183 | `js/v2/needs_hud.js` | `assets/v2/d2-icons.svg` | yes | include exact path | `decisions.json#183` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 184 | `js/v2/npc_meet.js` | `content/v2/npc80/anchors.json` | no | exclude | `decisions.json#184` / `graph.json` / `base_plan.json` |
| 185 | `js/v2/npc_meet.js` | `content/v2/npc80/paths.json` | no | exclude | `decisions.json#185` / `graph.json` / `base_plan.json` |
| 186 | `js/v2/shop_cart_data.js` | `content/v2/shops.json` | no | exclude | `decisions.json#186` / `graph.json` / `base_plan.json` |
| 187 | `js/v2/shop_cart_data.js` | `content/gfx/street_kit.json` | no | exclude | `decisions.json#187` / `graph.json` / `base_plan.json` |
| 188 | `js/v2/so_http.js` | `content/v2/so_index.json` | yes | include exact path | `decisions.json#188` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 189 | `js/v2/so_view.js` | `assets/v2/d2-icons.svg` | no | exclude | `decisions.json#189` / `graph.json` / `base_plan.json` |
| 190 | `js/v2/solo/index.js` | `content/v2/economy.json` | yes | include exact path | `decisions.json#190` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 191 | `js/v2/solo/kite_feats.js` | `content/v2/collectibles/kite_rewards.json` | yes | include exact path | `decisions.json#191` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 192 | `js/v2/solo/world.js` | `content/v2/npc_vendors.json` | yes | include exact path | `decisions.json#192` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 193 | `js/v2/solo/world.js` | `content/v2/npc_index.json` | yes | include exact path | `decisions.json#193` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 194 | `js/v2/solo/world.js` | `content/v2/npc80/anchors.json` | yes | include exact path | `decisions.json#194` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 195 | `js/v2/solo/world.js` | `content/v2/npc80/paths.json` | yes | include exact path | `decisions.json#195` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 196 | `js/v2/story_book.js` | `content/v2/story/unlock_copy.json` | yes | include exact path | `decisions.json#196` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 197 | `js/v2/story_book.js` | `content/v2/places.json` | yes | include exact path | `decisions.json#197` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 198 | `js/v2/story_content.js` | `content/v2/origin/story_files.json` | yes | include exact path | `decisions.json#198` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 199 | `js/v2/vehicle_kit_data.js` | `assets/ferry_bow_eye.svg` | yes | NO-GO: target absent; cannot include or exclude reached module | `decisions.json#199` / `graph.json` / `base_plan.json` |
| 200 | `js/v2/vehicle_kit_data.js` | `assets/fleet_emblems.svg` | yes | NO-GO: target absent; cannot include or exclude reached module | `decisions.json#200` / `graph.json` / `base_plan.json` |
| 201 | `js/v2/vehicle_kit_data.js` | `assets/fleet_emblems.svg` | yes | NO-GO: target absent; cannot include or exclude reached module | `decisions.json#201` / `graph.json` / `base_plan.json` |
| 202 | `js/v2/vehicle_kit_data.js` | `assets/fleet_emblems.svg` | yes | NO-GO: target absent; cannot include or exclude reached module | `decisions.json#202` / `graph.json` / `base_plan.json` |
| 203 | `js/v2/vehicle_kit_data.js` | `assets/fleet_emblems.svg` | yes | NO-GO: target absent; cannot include or exclude reached module | `decisions.json#203` / `graph.json` / `base_plan.json` |
| 204 | `js/v2/vehicle_kit_data.js` | `assets/fleet_emblems.svg` | yes | NO-GO: target absent; cannot include or exclude reached module | `decisions.json#204` / `graph.json` / `base_plan.json` |
| 205 | `js/v2/vehicle_kit_data.js` | `assets/fleet_emblems.svg` | yes | NO-GO: target absent; cannot include or exclude reached module | `decisions.json#205` / `graph.json` / `base_plan.json` |
| 206 | `js/v2/vehicle_kit_data.js` | `assets/fleet_emblems.svg` | yes | NO-GO: target absent; cannot include or exclude reached module | `decisions.json#206` / `graph.json` / `base_plan.json` |
| 207 | `js/v2/vehicle_kit_data.js` | `assets/fleet_emblems.svg` | yes | NO-GO: target absent; cannot include or exclude reached module | `decisions.json#207` / `graph.json` / `base_plan.json` |
| 208 | `js/v2/vehicle_kit_transit.js` | `assets/v2/d7/ferry_bow_eye.svg` | yes | include exact path | `decisions.json#208` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 209 | `js/v2/world.js` | `assets/v2/d2-icons.svg` | yes | include exact path | `decisions.json#209` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 210 | `js/v2/world.js` | `assets/v2/d2-icons.json` | yes | include exact path | `decisions.json#210` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 211 | `js/gfx/xb4_install.js` | `content/gfx/materials.json` | yes | include exact path | `decisions.json#211` / `graph.json` / `base_plan.json` |
| 212 | `js/gfx/kits/shopfront.js` | `content/gfx/shopfront/shopfront_slot.json` | yes | include exact path | `decisions.json#212` / `graph.json` / `base_plan.json` |
| 213 | `js/gfx/kits/shopfront.js` | `content/gfx/shopfront/shopfront_plugins.json` | yes | include exact path | `decisions.json#213` / `graph.json` / `base_plan.json` |
| 214 | `js/v2/solo/index.js` | `content/v2/economy.json` | yes | include exact path | `decisions.json#214` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 215 | `js/gfx/kits/night.js` | `content/gfx/kits/collective_old.json` | yes | include exact path | `decisions.json#215` / `graph.json` / `base_plan.json` |
| 216 | `js/gfx/kits/night.js` | `content/gfx/kits/highrise_new.json` | yes | include exact path | `decisions.json#216` / `graph.json` / `base_plan.json` |
| 217 | `js/gfx/kits/night.js` | `content/gfx/kits/f10_suburban.json` | yes | include exact path | `decisions.json#217` / `graph.json` / `base_plan.json` |
| 218 | `js/gfx/kits/night.js` | `content/gfx/kits/f11_estate.json` | yes | include exact path | `decisions.json#218` / `graph.json` / `base_plan.json` |
| 219 | `js/gfx/kits/night.js` | `content/gfx/shopfront/shopfront_plugins.json` | yes | include exact path | `decisions.json#219` / `graph.json` / `base_plan.json` |
| 220 | `js/v2/world.js` | `assets/v2/d2-icons.svg` | yes | include exact path | `decisions.json#220` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 221 | `js/v2/world.js` | `assets/v2/d2-icons.json` | yes | include exact path | `decisions.json#221` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 222 | `js/v2/needs_hud.js` | `assets/v2/d2-icons.svg` | yes | include exact path | `decisions.json#222` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 223 | `js/interior/special/index.js` | `content/v2/shops.json` | yes | include exact path | `decisions.json#223` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 224 | `js/interior/special/index.js` | `content/v2/events.json` | yes | include exact path | `decisions.json#224` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 225 | `js/phone/rep.js` | `content/v2/places.json` | yes | include exact path | `decisions.json#225` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 226 | `js/gfx/kits/lod0.js` | `content/gfx/material_residency.json` | yes | include exact path | `decisions.json#226` / `graph.json` / `base_plan.json` |
| 227 | `js/gfx/kits/lod0.js` | `content/gfx/kits/variant/paints.json` | yes | include exact path | `decisions.json#227` / `graph.json` / `base_plan.json` |
| 228 | `js/gfx/kits/lod1.js` | `content/gfx/kits/variant/paints.json` | yes | include exact path | `decisions.json#228` / `graph.json` / `base_plan.json` |
| 229 | `js/gfx/kits/lod2.js` | `content/gfx/kits/variant/paints.json` | yes | include exact path | `decisions.json#229` / `graph.json` / `base_plan.json` |
| 230 | `js/gfx/kits/lod2.js` | `content/gfx/materials.json` | yes | include exact path | `decisions.json#230` / `graph.json` / `base_plan.json` |
| 231 | `lib/jsm/loaders/KTX2Loader.js` | `lib/jsm/libs/basis/basis_transcoder.wasm` | yes | include exact path | `decisions.json#231` / `graph.json` / `base_plan.json` |
| 232 | `js/v2/solo/kite_feats.js` | `content/v2/collectibles/kite_rewards.json` | yes | include exact path | `decisions.json#232` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 233 | `js/ui/v2kit.js` | `assets/v2/D1/icons.svg` | yes | include exact path | `decisions.json#233` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |
| 234 | `js/v2/vehicle_kit_transit.js` | `assets/v2/d7/ferry_bow_eye.svg` | yes | include exact path | `decisions.json#234` / `graph.json` / `base_plan.json` OWNER_DECISION 13/11 00:41 |

## Regression and validation

The first test was written and run before any production edit. `base-red.tap` is one real assertion failure listing the missing edges, not a syntax/export/setup failure or skip. The final new suite also checks every literal `new URL(...content/v2/..., import.meta.url)` in planned v2 modules and has seven isolated temporary-Git controls: unshipped file refusal; accepted parent base with an admitted child; missing child refusal; excluded unreached module absence; and reached static/dynamic/Worker exclusion refusals. Fixtures use only their own temporary repositories and cleanup. The first statement self-loads `tests/net/register.mjs`; all repo imports are dynamic.

`fixture-controls-final.tap`: 7 pass / 0 fail / 0 skip. Three final-source plain runs (`a2-2.tap`, `a2-3.tap`, `a2-final-extra.tap`) and the preload run each report **7 pass / 2 fail / 0 skip**. The failures are the two real release witnesses; the URL witness names `js/v2/solo/index.js` → `content/v2/economy.json`. `base-final-regression.tap` reproduces exactly 7/2/0 on the detached pinned BASE. An initial temporary-Git fixture used an arrow shape not accepted by the existing ASSETS parser; it was corrected to the existing parenthesized parameter contract before these final-source counts. The original failing-first witness precedes that fixture and is a genuine missing-reference assertion.

The four CI files ran concurrently inside each iteration, exactly `node --test --test-concurrency=1 tests/pages/<file>.test.mjs`, with no register preload. Counts are pass/fail/skip:

| CI file | Run 1 | Run 2 | Run 3 | Result |
|---|---|---|---|---|
| build_pages | 32/2/0 | 32/2/0 | 32/2/0 | HEAD plan assertion and deploy dry-run assertion remain red |
| glb_parts | 9/1/0 | 9/1/0 | 9/1/0 | HEAD plan assertion remains red |
| rel1_headers | 5/0/0 | 5/0/0 | 5/0/0 | green |
| rel2_release_blockers | 18/0/0 | 18/0/0 | 18/0/0 | green |

A detached BASE run of each exact CI command reproduces the same counts. `ci-base-comparison.json` proves all six build_pages/glb_parts failure blocks equal BASE after replacing only checkout prefixes and durations; each per-run `.diff.txt`/`.diff.json` is retained. No CI skip was taken. The permitted residual-only failure condition is unsatisfied: plan errors include missing edges and other inherited policy refusals, not exactly the CZP1 residual. No standalone deploy dry-run was run because A3 conditions that command on residual=0; the existing dry-run test ran with its stub and remains at exit 1 instead of the expected login-check exit 2.

A4 Pages neighbours: **30/0/0**, exit 0. The exact preloaded neighbour command: **132/2/0**, exit 1 (font ownership assertion and I1e Linux `/proc` supervisor assertion). NX83 ran once: **1/3/0**, exit 1, reproduced 1/3/0 on detached BASE. `nx83-base-comparison.json` preserves equality after normalizing checkout paths, PIDs, temporary nonces, durations and run-specific child TAP digests; `nx83-base.diff.txt` retains the unnormalized evidence. Both A4 preloaded failures also match the detached control exactly after only checkout/duration normalization (`a4-base-comparison.json`). These existing failures are base/env under the Mac rule. Brand CLI and both i18n CI commands all exit 0. None of these inherited host failures is the sole reason for NO-GO.

The supplied selector requested FULL because `tests/pages/fixtures/czp2/release_graph.json` is read by 44 tests (>40). **SELECTOR_FULL_SKIPPED**: the task forbids the full suite. `selected-only.mjs` uses the attached tool's unchanged `buildGraph`, `selectTests`, `reach`, `modesOf`, and `runTests` exports to recover the 45 affected tests before FULL, then adds the named regression list: **62/1673 files**, `full=false`, concurrency 1. `selection.json`, `selection-fallback.json`, and `selector-full-skipped.txt` retain the exact reason and per-file selections. The forbidden base `--run` that would launch all 1673 files was not executed. The limited run exits 1 with the literal attached-runner footer:

```text
TEST_SELECT pass=815 fail=23 files=62 ms=1967976 skip=10
```

The first 61-file detached BASE control reports `TEST_SELECT pass=790 fail=27 files=61 ms=1775522 skip=16`. It initially lacked the ignored `server/node_modules` link: six extra BASE-only failures and six sharp-dependent skips resulted. After linking the same existing dependency directory used by the task checkout, a focused replay of the five affected files reports `TEST_SELECT pass=47 fail=2 files=5 ms=22034` (the two remaining NX07 platform failures also occur on HEAD). `base-deps-replay.log` retains that correction; the cold control footer is not represented as an equivalent dependency setup.

All **21 existing HEAD failure cases** have matching BASE cases and causes (`selected-base-comparison.json`): 20 normalized failure blocks are equal; the remaining NX86 abort case differs only in Node's internal ChildProcess/Socket callback tail. Checkout prefixes, spec durations, PIDs, temporary nonces and run-specific child TAP digests are the documented metadata normalizations. The raw diffs remain available. The **two CZP2 witness failures** are required product gaps and are not waived as environment failures.

| Existing failing file | Cases | BASE classification |
|---|---:|---|
| tests/fix2fu_watchdog.test.mjs | 3 | base/env: Linux `/proc` ENOENT; failed completed workers required bounded cleanup |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | base/env: Linux supervisor; same errors and repository locations |
| tests/ui3_fonts.test.mjs | 1 | base/env: `tools/qa/nq/nq20_wall_view.html` font ownership |
| tests/v2/i1e_activation.test.mjs | 1 | base/env: Linux `/proc` ENOENT |
| tests/v2/nx07_migration_scope.test.mjs | 2 | base/env: Linux-only NX75 supervisor preflight |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | base/env: Linux supervisor/startup barrier |
| tests/pages/build_pages.test.mjs | 2 | base/env: unchanged release-plan refusals and dry-run exit 1 |
| tests/pages/glb_parts.test.mjs | 1 | base/env: unchanged release-plan refusals |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | 3 | base/env: identical Mac resource/lifetime assertions |

The ten pre-existing selected skips are named in `selected-skips.log`: the R0_OV catalogue hash opt-in, the R0_ATTACH CITYX parity opt-in, and eight Python/Pillow cases (make_triptych; splitTriptych; four runAb cases; ab_select; fb_probe). There are no new-test skips and no A3 CI skips.

Own gates and new tests are Node-only. The selector includes `tests/lm/nx125_schools.test.mjs` and `tests/lm/nx142_wave3_register.test.mjs`; their existing browser implementations request headless Chromium. The selected ordinary `node --test` mode does not pass the optional `--gpu`/`--box-functional` switches, so those acceptance lanes were not invoked. No selected file was suppressed for containing browser code. `selector-browser-census.txt` records the source check. No GPU/performance claim is made.

FIX2FU and I1e use Linux `/proc` after spawning fixture children and fail on Darwin. Cleanup checks use only PIDs, parent links, job-owned writable log descriptors, and cwd. `owned-fixture-audit.jsonl` and `owned-fixture-cleanup.jsonl` record ancestry to the still-running commands launched in this session and cwd under this worktree or E immediately before each SIGTERM. Verified detached fixture children were cleaned. After all three FIX2FU assertions had already failed identically on both trees, their two completed workers still held timers; those two PIDs received SIGTERM and, when their inherited handlers prevented exit, SIGKILL after a fresh ancestry/cwd check and with no descendants remaining. Both selectors retain the three original FIX2FU failures; the forced worker cleanup is recorded separately and is not presented as a pass. No PID was selected by process name, command line, port or base SHA; esbuild services and all other ordinary workers were left alone. No foreign process was signalled.

## Scope and incidental changes

Only `tests/pages/czp2_release_refs.test.mjs`, `tests/pages/fixtures/czp2/release_graph.json`, and this report are intended changes. `tools/pages_manifest.json`, `tools/build_pages.mjs`, every asset, `js/assets.js`/ASSETS_SHA, all read-only tests and knowledge remain unchanged. Newly shipped files: none. Include/exclude diff: none. Incidental edits: none. No full suite was run. `read-only-hashes.json` verifies the protected files; the final scope checks and commit metadata are retained in E. The temporary BASE worktree was removed after all controls finished (`base-cleanup.log`).

## CZP2 (2026-11-13)

Before broadening a public allowlist, probe both module reachability and the static asset-literal closure against the pinned commit. A target absent from that Git tree cannot be repaired by an include row. Numeric/data provenance literals can also create transitive reference obligations; keep their authoring sources out of public scope unless independently authorized. An upstream source-context report is a dated residual contract: compare file+reason on the supplied base before treating it as the current exception set. Keep absent reached targets visible and request an owner source/asset fix instead of excluding reached modules or relaxing guards.

STATUS: NO-GO: js/npc80/npcm_bridge.js:338 requires missing content/v2/npcm/assets.json outside WRITE_SET; A0 residual 650 != 764.
