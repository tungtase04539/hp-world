Tóm tắt: `?gfx2=actors` bật look diễn viên và kéo theo `core`. Tắt cờ giữ shader/cache key nền. Xe và người kit dùng Standard trên mọi tier; N1 cấp thấp dùng Standard gọn. XB4H phải đăng ký patch trước lần compile diễn viên đầu tiên.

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

// XB4H: install every grid/cloud patch before the first actor compile.
registerActorPatch(patch); // {id, appliesTo, transform, cacheKey, uniforms}
if (!isActorMaterial(material)) installWorldPatch(material, patch);
// Pools and headlamp faces share this exact kit seed:
const colourClass = headlampClassFor(Math.floor(aOpt / 8192) & 255);
```

`actorLook()` returns `null` while disabled; otherwise `{key, profile(),
applyKit(material, {walk, shirts}), applySkinned(material), cheap(gltfMaterial)}`.
`key` hashes the generated data and registered patch IDs/cache keys; program
keys also include the profile resolved when Three requests/compiles a program.
The installed X0d `window.__hp.gfx.profile.id` wins over the test override.
The fallback is T2, or T1 for a cheap GLTF material. Kit callers share a
material once Standard is selected; the installed profile supplies their tier.

`setActorLookOverride({actors, profile, debugClass, cheapPath} | null)` is only
for tests/bench code. It clears cached flag/look state, registered patches and
the compile latch. Existing cached materials retain their hooks: set
`needsUpdate = true` before reusing them. `debugClass` has no URL route.
The generated default `cheapPath` is `standard`; the `lambert` escape path is
covered by the shader composition test and must be measured on hardware by XH1.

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
map. The cheap N1 material keeps color/map/alphaTest/side/transparency/depthWrite,
removes detail maps and sets metalness to zero. Base actor fill remains .085 and
environment intensity .85.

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

The game warm-up can request an actor program before `__hp.gfx.profile` is
installed. This job measured four duplicate screen programs (fallback T2 then
T3/T2M), exceeding the program gate. The integrating owner must make the intended
profile available before the first actor warm/compile and repeat the count.
The three allowed actor hooks cannot alter that upstream initialization order.
The mandated kit hook also forces `std=true` before `applyKit`, so its original
cheap request is unavailable when no installed profile or override exists;
the current kit fallback is T2. The GLTF cheap path retains its T1 hint.
