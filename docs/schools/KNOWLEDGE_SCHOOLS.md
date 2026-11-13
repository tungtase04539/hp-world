# schools2011 integration

The feature is off by default. Add `?schools2011=1` (or `&schools2011=1` to an existing query) to enable it; `schools2011=0` explicitly disables it. Other values use `SCHOOLS_DEFAULT = false`. Changing that default requires the owner's separate release approval.

The generated `js/schools/data.js` supplies ordered `SCHOOLS` and decoration-only `SCHOOL_ANCHORS`. Real school names live in `content/schools/names.json`; shared decoration text lives in `content/schools/decor.json`. Neither names nor slogans belong in runtime JavaScript. The schools pipeline adds no `LM_MODULES` registrations; mesh names start with `lmp_school_` so graphics accounting includes them in landmarks.

When enabled, `world.js` claims core synth 0/1 polygons immediately after the procedural landmark claims and before `buildRealFabric`. `schoolClaimPolys()` converts flat data into independent, deeply frozen point-pair rings and rejects malformed rings with the school ID. Gate-only synth 2 and future CityX rows never reserve residential parcels. Citygen's area-centroid claim check then marks generic RB buildings dead inside the campuses. Existing `schoolCompound` and `txSchool` builders stay intact; the four existing-school anchors only receive decoration and never include `thptnq`.

After `buildProcLandmarks`, the enabled path dynamically imports the school runtime and ceremony parser. It loads names and decoration with literal `loadContentTable` calls and passes both registered tables by reference into `initSchools`. Rendering helpers must mint and draw UiText through `js/shared/ui_text.js`. Ceremony data is fetched separately from `content/nq/ceremony.json`, validated with `parseCeremonyTable`, and injected alongside the current search string and `flagOn`. NQ13 owns shipping the NQ content manifest row. This integration only adds `content/schools/*.json`. A missing or invalid ceremony response emits `[schools2011]` and leaves schools uninitialized; the earlier parcel claims remain in effect for that boot.

The public runtime handle is `world.schools`, with `tick`, `stats`, `debug`, `resident`, and `dispose`. Main replaces `window.__hp` after world construction, so consumers should use `window.__hp.world.schools`. Exactly one world updater forwards `(dt, t)` to the handle. The viewer callback reads the shared live position, and the runtime receives the original `addCollider`, `lmSolid`, and `groundHeightNoDeck` closures. Initialization owns no updater. Disposal releases runtime rendering resources; the static collision API has no removal operation.

Design §1.4 budgets are separate from `LM_TOTAL_BUDGETS`, within the landmarks graphics share:

| Budget | T3 | T2 | T1 | T0 |
|---|---:|---:|---:|---:|
| City massing triangles | 30,000 | 24,000 | 15,000 | 8,000 |
| Detail triangles per school | 4,500 | 3,000 | 1,000 | 400 |
| Detail radius / resident count | 300 m / 8 | 260 m / 6 | 180 m / 4 | 120 m / 3 |
| Near detail radius | 150 m | 130 m | 90 m | 60 m |
| Total draw calls | 10 | 10 | 8 | 6 |
| Resident textures | 12 MiB | 12 MiB | 3 MiB | 2 MiB |

Installation slices must remain at most 4 ms. Decoration is at most 120 triangles per school and two shared draw calls at every tier. T0 omits cloth flags. Touch input does not choose quality.

Pitfalls: preserve claim ordering, use area centroids instead of vertex averages, keep the flag off path free of school claims and runtime imports/requests, pass registered content tables without copying, and do not add a second updater. The supported query date override is interpreted by the ceremony module with the explicit feature flag. Missing NQ13 shipment must remain visible as a warning and a release gap. Native diagnostics must retain the measured quality tier and GPU; Node geometry tests do not establish GPU or gate-corridor acceptance.

SC07FU entrance clearance: the gate normal points toward the street, so the required walk is d=+3 m outside through d=-4 m inside. Reserve the player's 0.4 m radius beyond the final sample as well: the planner's OSM-block access envelope reaches 4.5 m inside, rather than ending at 3.8 m. Otherwise a block can miss every centre point yet still clip the player at `r14484151`.

The school runtime registers each core entrance as an open-space `plaza` claim, 4.5 m in both directions and gate width plus 2 m across. This happens before shared props are built, so their existing open-space parking rule rejects the entire car owner; removing only its circle would leave a visible car with no collision. At `w240409589`, the unreserved prop planner emits the exact circle (594.574389, 792.054911, r=0.85). The reservation prevents that owner without adding an entrance collider or changing generated data. These claims share the static lifetime of school collision registration.

Runtime fixtures must register both names and decoration via `contentTable`, just like the integration's `loadContentTable` inputs. Test a completed detail merge and actual sign painting, since initialization alone does not reach `signs.acquire`. Sign layouts retain character offsets; `drawUiText` receives `uiSlice(entry.text, start, end)` directly, preserving the registered text's provenance through wrapping. The follow-up regression self-loads the Node register, checks all 40 core gates at every tier, and reproduces the real parked-car generator without a browser.

A radius-0.4 m player disc along the centre line sweeps the required 0.8 m passage. Additional player-centre tracks at ±0.4 m sweep a wider 1.6 m envelope; retain their findings as wider diagnostics. The SC07FU native probe records both widths, raw and rounded normals, the unchanged historical OFF-world exceptions, and the measured tier/GPU in the SC07 report addendum.

SC07FUFU banner polish: canvas palette contrast alone does not establish night readability. Measure the real canvas ink/background and the rendered material with the production day/night lighting and tone mapping. The slogan uses cream `#fff8e7` on `#ac2420`; both slogan and school-name materials reuse their color texture as an emissive map with intensity 0.2. The name atlas must remap both diffuse and emissive UVs to the same slot. This is a constant small light floor; the production post pipeline compensates emissive exposure.

The slogan's lower edge is gate height + 0.5 m, above the name sign's upper edge at +0.45 m. The name plane sits 0.45 m toward the street, ahead of the lintel and 0.4 m pier caps. These rendering offsets prevent coplanar overlap and solid occlusion without changing gate plans, colliders, entrance claims or name registration. `tests/schools/sc07fufu_banner.test.mjs` self-loads the register, checks actual canvas paint contrast and real-campus text-area raycasts at every tier.
