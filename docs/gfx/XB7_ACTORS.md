Tóm tắt: `?gfx2=actors` bật look diễn viên và kéo theo `core`. Tắt cờ giữ shader/cache key nền. Xe và người kit dùng Standard trên mọi tier; N1 giữ đầu vào ánh sáng nguồn trên Standard. XB4H phải cài profile và đăng ký patch trước lần compile diễn viên đầu tiên.

# Actor look (XB7)

Use `gfx2=core` versus `gfx2=core,actors` for a look comparison. Every subsystem
implies the render core. `gfx2=0`, absent flags, `core` and `light` alone leave
the actor material path unchanged. Quality follows the active graphics profile,
never touch input. The module graph can load without a DOM.

```js
import {
  actorLook, registerActorPatch, isActorMaterial,
  kitActorClass, headlampClassFor, setActorLookOverride,
} from '../../js/gfx/actors/look.js';
import {contactOcclusionPatch} from '../../js/gfx/actors/contact.js';
import {ACTOR_LOOK} from '../../js/gfx/actors/look_data.js';

// XB4H: publish the selected profile AND every patch before actor compile/warm.
window.__hp.gfx.profile = selectedProfile;
registerActorPatch(patch); // {id, appliesTo, transform, cacheKey, uniforms}
if (!isActorMaterial(material)) installWorldPatch(material, patch);
// Pools and headlamp faces share this exact kit seed:
const colourClass = headlampClassFor(Math.floor(aOpt / 8192) & 255);
```

`actorLook()` returns `null` while disabled; otherwise `{key, profile(),
applyKit(material, {walk, shirts}), applySkinned(material), cheap(gltfMaterial)}`.
`key` hashes the generated data and registered patch IDs/cache keys. Source
cache keys and the diagnostic profile are resolved when Three requests/compiles
a program, never while `applyKit`/`applySkinned` install their hooks.
The installed X0d `window.__hp.gfx.profile.id` wins over the test override.
The fallback is T2, or T1 for a cheap GLTF material. Kit callers share a
material once Standard is selected; the installed profile supplies their tier.
The fallback is never cached. XB7's GLSL is identical across profiles, so its
suffix identifies the actual Standard/Lambert family, without a profile label.
This avoids retaining a duplicate program if boot compiles before the profile
is published. Three still keys maps/defines and the registered patch keys.
Profile-dependent external patches must include their shader variant in their
own `cacheKey`; they must not freeze an early fallback profile.

`setActorLookOverride({actors, profile, debugClass, cheapPath} | null)` is only
for tests/bench code. It clears cached flag/look state, registered patches and
the compile latch. Existing cached materials retain their hooks: set
`needsUpdate = true` before reusing them. `debugClass` has no URL route.
The generated default `cheapPath` is `standard`; the `lambert` escape path is
covered by the shader composition test and must be measured on hardware by XH1.
`cheapPath` selects only the N1 material returned by `cheap()`. It cannot change
the whole kit: H1 forces `std=true` before calling `applyKit`, including callers
that requested `std:false`. A kit Lambert switch requires its owner's policy
change before material creation/warm-up. Changing an override also does not
convert already cached materials to another shader family.

`registerActorPatch` ignores a duplicate ID. It rejects new registrations after
any actor program has compiled. Matching patches run after XB7, in registration
order; their keys extend the material's program key and their uniform objects
remain shared. Callers must honor the XB4 marker/idempotence contract.
XB7 never imports the light modules; the bench alone constructs a grid.

Kit hooks compose after the original kit shader. Skinned materials receive own
accessors. Each getter returns a stable composition of the assignment current
at that point; setters compose subsequent assignments. Thus a wrapper that
captures the old hook (npc4's dither) calls that exact snapshot, without recursive
self-calls. Marker checks and a shader-local set apply XB7 and external patches
once. The functions close over their material state, so a club uniform clone
can call a captured hook with the clone as `this`. Material identity lives in a
module `WeakSet`, never copied `userData`. A fresh clone has no own accessors and
`isActorMaterial(clone)` is false. XB4H's prototype accessors are shadowed by
these instance accessors; its actor route is `registerActorPatch`, with the
predicate above preventing a second world installation on patched instances.

| Channel | Class |
| --- | --- |
| PAINT | paint |
| SKIN, SKIN2 | skin |
| TOP/TOP2, BOT/BOT2, MASK, CARGO, BAG | cloth |
| LOWLEG/LOWLEG2 | skin when SHORTS_A/B is set, otherwise cloth |
| FOREARM/FOREARM2 | cloth when SLEEVE_A/B is set, otherwise skin |
| HELM/HELM2 | helm |
| HAIR/HAIR2 | hair |
| SHOE/SHOE2 | rubber (provisional classification) |
| HEAD/TAIL, SIGN, AMBER, HEAD_CORE/LENS, TAIL_CORE/LENS | lamp |
| FIX | metal first; roughness ≤ .12 glass; luminance < .03 and roughness ≥ .75 rubber; otherwise plastic |
| unknown | other |

Both the pure classifier and GLSL derive from `ACTOR_LOOK.classTable`. Dry kit
roughness clamps only paint [.25,.45], skin [.45,.55], cloth [.7,.9] and glass
[.02,.06]. Skinned scalar roughness clamps [.45,.9] only without a roughness
map. The Standard N1 material returned by `cheap()` keeps
color/map/alphaTest/side/transparency/depthWrite, source roughness/normal maps,
normal type/scale and the source roughness multiplier when mapped. Without a
roughness map the [.45,.9] scalar clamp remains. Metalness stays zero. The
Lambert escape omits detail maps. Base actor fill remains .085 and environment
intensity .85. Retaining these inputs addresses lighting parity; it is not a
measurement of phone/GPU cost.

XB7FUFU makes N1's `receiveShadow` false on every tier while actors is enabled.
This chooses the phone's existing unshadowed material lighting path for PC too;
source normal/roughness textures and the unmapped scalar clamp remain in use.
With actors disabled, the original `TIER >= 2` selection still applies.

| Actor class | XD6 row | Wet albedo / saturation / roughness target |
| --- | --- | --- |
| paint, metal | vehicle_paint | 1 / 1 / .08 |
| glass, lamp | glass_window | 1 / 1 / .03 |
| rubber | rubber_tyre | .85 / 1 / .40 |
| plastic, helm | plastic_stools_crates | 1 / 1 / .15 |
| skin, cloth, hair, other | cloth_actor | .70 / 1.08 / .75 |

The shared `WEATHER_WET_U` is multiplied by the world-normal exposure:
`ny >= 0 ? mix(.55,1,ny) : mix(.55,.2,-ny)`. Albedo and saturation change after
`color_fragment`; roughness changes before `normal_fragment_begin`, guarded by
`STANDARD`. Normals include kit pose, skinning, instancing and object transforms;
flat materials use derivatives. No shelter/umbrella information is available.
Skin's cloth row, underside .2, shelter omission and global drying are provisional.

Dark cloth keeps its authored navy/black albedo and XD6 multiplicative wet
darkening. Below linear albedo Y .03 it receives no ambient specular lift or
wet roughness sheen; the effect fades to the ordinary response by Y .08.
This prevents the probe from turning trousers pale blue-grey. It adds no fill.
Kit glass caps baked blue vertex gradients at XD1 dark #101616, retaining
already darker values (sRGB components approximately .05–.08), with XD1
roughness [.02,.06]. XD1 `veh.glass` typ #1A2222 has
linear Y .0148. Broad ambient specular is bounded by this contrast reference
away from grazing angles; the sky colour remains in specular, with direct
highlights and grazing reflection preserved. No diffuse sky tint is added.
XB7FUFU budgets the actual indirect diffuse plus specular against linear
Y .015984 (XD1 typ .0148 × 1.08), subtracting the direct-light contribution
from that budget. This avoids counting the unlit albedo as the lit diffuse.
Direct highlights and the grazing escape remain. The neutral lit beauty gate
is now absolute Y [.015,.020], in addition to the existing dark-albedo gate.
The generator validates the XD1 token and stores `ambient contrast ceiling Y`
in the existing `classes.glass.source` string. The shader reads that validated
number; no exported keys, array lengths or types change. Dark-cloth behaviour
is independent of this glass-only bound.

Contact records kit `kitP.y`, or skinned `transformed.y`, just before projection.
Immediately before `aomap_fragment` it attenuates indirect diffuse with a
smoothstep over .25 m, minimum .6. These two values are provisional for XB10.
This position comes after grid/cloud `lights_fragment_end` code, regardless of
the transform call order. It does not create ground decals: XB4b owns placement
for parked props, pedestrians and N1 NPCs that lack them.

The head class is XB4c's `((seed*149+37)&255) < 154`: 154 halogen, 102 LED.
A 16-word uint mask packs two bits per seed into four `uvec4`s. Colours are XD6
linear RGB normalized to G=1, exactly matching XB4c. HEAD-family codes 1/5/6
(including DRL and far geometry) change chroma at fixed Rec.709 emission
luminance. PARKED's zero gate, tails, amber and taxi emission stay E15's.
XD6 tail colour is retained as design/bench data, not applied to E15 emission.

Rebuild data with `node tools/gfx/build_actor_look.mjs --in <XB7-in>` and verify
with `--check`. The generator verifies input manifest hashes, the XD1 consistency
line and XD6 vertical factor. Do not hand-edit `look_data.js`.

XB4H **must install `window.__hp.gfx.profile` before the first actor compile or
warm-up**, alongside registering all actor patches. XB7FU's shared shader key
handles the current late-profile boot without caching T2, but this does not make
early profile-dependent light/grid/shadow selection safe. Publish the intended
profile before evaluating those patches or warming any of their variants.
The H1 original cheap request remains unavailable after its Standard policy;
the kit diagnostic fallback is T2 and the GLTF cheap path retains its T1 hint.

For the XB7FUFU host art review, run these **sequentially on Claude's host**:

On a host without `tools/qa/node_modules`, set `PW_PATH=file:///<path>/playwright-core/index.mjs` first (otherwise the tool stops with "Cannot find module playwright-core").

```sh
node tools/qa/gpulock.mjs run -- node tools/qa/gfx/xb7_fu_shots.mjs \
  --tree . --env host --port 18220 --render pc --label new \
  --flags gfx2=core,actors --look-check --out <evidence>/xb7fufu-host
node tools/qa/gpulock.mjs run -- node tools/qa/gfx/xb7_fu_shots.mjs \
  --tree . --env host --port 18221 --render phone --label new \
  --flags gfx2=core,actors --look-check --out <evidence>/xb7fufu-host
```

Each command captures `look_1000.png` and `look_2100.png` in `new-pc` or
`new-phone`: a fresh kit hatch windscreen beside a pedestrian whose bottom
palette is pinned to the existing navy #1f2a3e. The lighting is the ordinary
clear street at 10:00/21:00, wetness 0, with normal postprocessing. Metadata in
`look_check.json` records positions, inputs, camera, tier, GPU, profile and DPR.
PC is 1280×720 DPR1; phone is 390×844 DPR3. These are two frames per render.
Host ports 18220–18239 and the older 18270–18279 are accepted. `PW_PATH` may point
to an existing Playwright installation; the tool also resolves the shared main
checkout on the host and the preinstalled global copy in the box. Inspect the
windscreen tint, reflection and navy trousers on real GPU. Do not run GPU Chrome
in the box. `--env box --look-check` checks framing with SwiftShader only.
