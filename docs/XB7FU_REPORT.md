# XB7FU — actor review follow-up

Job XB7FU follows the merged XB7 snapshot. The three requested file-content
preconditions pass; the starting snapshot is `220a0852fd02bbbb1cc312572462a4f426bc6190`.
There is no historical `noibo` reference in this box. All baseline measurements
use a detached copy of this snapshot, with identical supplied lite assets.

Evidence root: `/work/evidence/xb7fu/`. Program inventories are gzip-compressed;
raw logs, inputs, image masks/normals, measurements and source hashes are retained.
All browser runs use one Chromium/SwiftShader instance at a time. Program counts,
shader composition and colour arithmetic are functional checks, not GPU cost.

## 1. Program identity and late profiles

Both hooks now defer the original cache-key function until Three requests a
program. Three's default key retains the original hook identity beneath XB7's
wrapper. No fallback profile is captured at material creation or latched later.
The live diagnostic profile still prefers `__hp.gfx.profile.id`.

XB7's shader source does not vary with profile. Its key therefore describes the
Standard/Lambert family and registered patches, without an irrelevant T2/T3/T2M
label. This also covers a compile that actually precedes profile installation:
deferring the label alone would still leave two identical programs. Three keys
maps/defines; profile-dependent external patches own their variant cache keys.
No H1/models_kit change is needed.

The node regression requests/compiles before profile installation, then installs
T3, T2M or T1 and repeats the requests/compiles. Each material has one key and
identical shader source throughout; lookup remains live if the profile vanishes.
A second regression checks distinct source hooks cannot collapse to one key.

Golden scope is exactly C1/C5, main+variant, walk, on both prescribed renders.
Counts are taken before creating any QA-only actor or debug shader variant.

| Capture | Core | Core,actors | Delta |
| --- | ---: | ---: | ---: |
| XB7 PC | 223 | 227 | +4 |
| XB7 phone | 192 | 185 | −7 |
| XB7FU PC | 223 | 223 | 0 |
| XB7FU phone | 181 | 182 | +1 |

The final per-view inventories also meet the +1 limit:

| Render/view | Core | Core,actors | Delta |
| --- | ---: | ---: | ---: |
| PC C1 | 226 | 226 | 0 |
| PC C5 | 223 | 223 | 0 |
| Phone C1 | 183 | 184 | +1 |
| Phone C5 | 181 | 182 | +1 |

The snapshot has four normalized kit profile-duplicate pairs on each render;
the final inventories have none. Retaining the source N1 maps accounts for the
phone's one additional material variant. No programs are filtered or excluded.

The first baseline phone core boot retained 11 extra world-material variants
(`qh_*`, `lm_*` and one kit program), including screen sRGB/ACES versus linear
render-target variants. Thus its measured core→actors delta is −7, not the +4
of the earlier XB7 report. Its complete inventory and the initial failed
off-program comparison remain in `off_program_identity_phone_first.json`,
`off_phone_extra_variants.json` and `game_analysis_first.json`.

One unchanged-baseline phone control in `control/core/before-phone/` produced
181 program keys, exactly equal to final/core, with four pixel-identical
canonical images. PC baseline/core and final/core already have identical full
key sets. The control establishes startup inventory variation in the unchanged
baseline; it does not erase the first mismatch. `game_analysis.json` records
both comparisons. All eight original flag-off canonical image pairs also match
exactly, with zero differing pixels.

## 2. Valid coloured wet-cloth ROI

The static bench constructs fresh kit pedestrians, without copying attributes
from an inactive/interleaved source. Instance colour is [.24,.28,.32], shirt A
[.16,.25,.36], shirt B [.22,.32,.20]; `aKit` and vertex colours are nonzero.
The bottom palette is explicitly held at its existing navy entry #1f2a3e.
Input counts/values are recorded for every actor in `bench_final/bench.json`.

For C5 variant wetness .6, the calibrated static rig uses white hemisphere
intensity pi, no environment/direct light, NoToneMapping and sRGB output. This
isolates cloth darkening from changing street illumination. The same eroded
class mask selects dry/wet pixels; the world-normal pass supplies exposure.

| Profile | Cloth pixels | Mean wSurf | Predicted 1−.30×mean(wSurf) | Measured wet/dry Y | Error |
| --- | ---: | ---: | ---: | ---: | ---: |
| T1 | 10,101 | .328745180 | .901376446 | .895107405 | .006269041 |
| T3 | 10,101 | .328745180 | .901376446 | .895107405 | .006269041 |

Both pass the requested ±.06 bound. Flag-off wet/dry ratios equal 1. The valid
static result replaces the zero-colour XB7 probe; that older probe is not reused.
The additional controlled actor in the actual C5 variant is also valid:

| Render | Cloth pixels | Mean wSurf | Predicted | Measured wet/dry Y | Error |
| --- | ---: | ---: | ---: | ---: | ---: |
| PC | 2,519 | .329871144 | .901038657 | .903453969 | .002415312 |
| Phone | 15,005 | .330515757 | .900845273 | .904196230 | .003350957 |

Both pass ±.06. They use the actual 10:00/cloudy street, fresh nonzero inputs
(`aKit` 2,369 nonzero components, vertex colour 2,304), and a static render before
postprocessing for linear luminance comparison. The actor stands at
[136.498508,2,−452.402198]; each final actors directory retains
`C5_coloured_ped.json` and its four mask/normal/dry/wet PNGs. All program
inventories precede diagnostic actor creation.

## 3. N1 colour and lighting inputs

The Standard `cheap()` path now retains source normal/roughness maps, normal
type/scale and the mapped roughness multiplier. A scalar alone previously
replaced `source.roughness * texture.g`; it also lost the source normal lighting.
Unmapped roughness retains the [.45,.9] clamp, and metalness remains zero.
Actor fill .085 and environment intensity .85 remain the established values.
The Lambert escape still omits detail maps.

The three N1 views use a common world camera and projected torso ROI around an
original lamp-list position. The table compares ROI mean sRGB converted to D65
Lab with CIEDE2000; it never compares unequal-resolution pixels directly.

| N1 PC↔phone mean-colour dE2000 | XB7 core | XB7 actors | XB7FU core | XB7FU actors |
| --- | ---: | ---: | ---: | ---: |
| Noon | 9.282968 | 13.397305 | 9.242821 | 12.956157 |
| Night | 1.789437 | 2.078399 | 1.778221 | 2.071604 |
| Rain | 1.561101 | 1.547091 | 1.561943 | 1.552587 |

Restoring maps improves the actors noon/night results slightly against XB7,
but both remain worse than core; rain remains slightly better than core.
N1 colour parity is not solved. The source GLB has base-colour, normal and
packed metallic/roughness maps, with no AO map (`N1_source_material.json`).
The packed G mean is 233.256610/255, but this whole-image statistic includes
padding and is not a replacement for the torso's roughness texture.
`n1_character.js` still sets `receiveShadow = TIER >= 2`, so the measured
profiles retain different shadow/lighting paths. Small drift in the ancillary
core closeups is preserved in the table; the canonical flag-off images are
exact. No global lighting/exposure or N1 hooks were changed to tune the result.
Retaining maps makes no claim about phone/GPU cost; XH1 must measure it on hardware.

## 4. XB4H and cheapPath handoff

`docs/gfx/XB7_ACTORS.md` now explicitly requires publishing `__hp.gfx.profile`
and registering patches before the first actor compile/warm-up. The shared XB7
key tolerates the present late-profile boot; profile-dependent light/grid/shadow
selection still needs the correct profile before its first evaluation.

`cheapPath` selects the material returned for N1 only. H1 forces kit Standard
before `applyKit` and shares its material cache; this switch cannot select a
Lambert family for the whole kit or convert cached materials after warm-up.

## 5. Glass and dark-cloth contrast

The larger bench identified two glass contributions: broad ambient specular and
a bright blue gradient already baked into some kit vertex colours. The first
specular-only attempt remained too bright (Y .067609–.076144); its images and
failed analysis remain under `base/core,actors/before-pc/bench_candidate/`.

Under the actor flag, glass diffuse now caps each component at XD1 dark #101616,
preserving already darker source values. Sky colour comes from specular;
roughness remains [.02,.06]. Broad ambient specular has a contrast bound derived
from typ Y .0148; direct highlights and grazing reflection remain.

XD1 dark/typ/light Lab values are (6.701416,−2.448239,−.862630),
(12.474692,−3.571029,−1.192774), (20.812644,−4.206926,−1.411713).
Their linear Y values are .007419053/.014791602/.031961570. The generator checks
the input token, regenerates existing source values and preserves the recursive
exported data shape. No roughness/class IDs, export names or E15 pins change.

For the same neutral lit beauty rig (hemi .6, directional 2.4, RoomEnvironment),
the declared absolute tolerance against XD1 typ is .015 linear Y. A separate,
stricter diffuse gate requires dE2000≤1.5 against XD1 dark and Y≤.0079.

| Glass model | Pixels | XB7 beauty Y | XB7FU beauty Y | Delta from typ .0148 | Final albedo Y / dE to dark |
| --- | ---: | ---: | ---: | ---: | ---: |
| Hatch | 1,155 | .111876083 | .027715383 | .012915383 | .007419053 / 0 |
| Van | 3,102 | .104791387 | .028897934 | .014097934 | .007419053 / 0 |
| Truck | 1,727 | .106857317 | .027780289 | .012980289 | .007419053 / 0 |

These measurements are identical on T1 and T3. `truck` is the existing kit's
goods-vehicle variant; this snapshot exports no separate `pickup` geometry.
Every dry T1/T3 image is pixel-identical, including the glass and navy rigs.

Dark cloth below original linear albedo Y .03 receives no ambient specular or
wet roughness sheen, fading to ordinary behaviour at Y .08. XD6 albedo darkening
and saturation remain multiplicative. In the 5,488-pixel navy ROI, ambient
specular Y falls from .025949909 to 0; wet/dry beauty ratio is .914059168, so wet
fabric does not brighten. Navy source Lab is (16.964477,1.737961,−14.208133).

The 60 flag-off bench images (beauty, mask, normal, albedo, parts, ambient
specular) match the snapshot exactly. Three 200% nearest-neighbour crop pairs
are in `crops/`, and the full-resolution inputs remain available.

## Validation and reproduction

`node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb7_*.test.mjs tests/a17_vehicles.test.mjs tests/e15_vehicle_lamps.test.mjs`

Baseline: 72 tests, 71 pass, 1 fail. Final: 77 tests, 76 pass, 1 fail; no skips,
no new failing names. The same inherited failure is
`E15 allowed shader statements are pinned; interfaces and texture reads equal base`.
The unchanged A17+E15 subset remains 56/57. No fixture/assertion was weakened.
`tests_comparison.json` retains exact-name comparison and raw logs are alongside.

`node tools/gfx/build_actor_look.mjs --in /work/attach/XB7-in --check` passes.
`api_shape.json` confirms identical export names and recursive data types/keys.
The existing off shader/cache fixture still passes all kit/actor captures and
the exact flag grammar. The 60 bench and eight canonical game flag-off image
pairs are pixel-identical. Full off-program key sets match on PC and the
unchanged-baseline phone control, with the initial phone mismatch retained.

All canonical captures pass with zero page/console errors. Raw request logs
contain five baseline and nine final `net::ERR_ABORTED` cancellations; the phone
control records two more. There are no other transport failures. These requests
remain in the raw manifests; the analysis distinguishes cancellation from
page/console/canonical failure and does not claim zero failed requests.

Capture command, once per render (`pc`, `phone`) and flag (`core`, `core,actors`):

```sh
node tools/qa/gfx/xb7_fu_shots.mjs --tree <snapshot-or-candidate> --env box \
  --render <render> --label <before-or-new> --flags gfx2=<flag> \
  --scenes C1,C5 --conds main,variant --cams walk --out <evidence-root>
node tools/qa/gfx/xb7_fu_bench.mjs --tree /work/repo --out /work/evidence/xb7fu/bench_final
node tools/qa/gfx/xb7_fu_compare.mjs --bench /work/evidence/xb7fu/bench_final/bench.json \
  --baseline /work/evidence/xb7fu/base/core,actors/before-pc/bench/bench.json \
  --out /work/evidence/xb7fu/bench_final_analysis.json
node tools/qa/gfx/xb7_fu_compare.mjs --base /work/evidence/xb7fu/base \
  --final /work/evidence/xb7fu/final --control /work/evidence/xb7fu/control \
  --out /work/evidence/xb7fu/game_analysis.json
```

The unchanged phone control uses the same capture command with
`--tree /work/xb7fu-base --render phone --label before --flags gfx2=core`
and `--out /work/evidence/xb7fu/control`, prefixed by `XB7FU_PROGRAMS_ONLY=1`.
This captures the four canonical images and full program inventory, then omits
the ancillary diagnostic/N1 probes. Candidate production sources are unchanged
since `99ea8c1`; the final bench and all final game runs record matching source
hashes. `scope_checks.json` records the final allowed-path, protected-file,
source-hash and append-only knowledge checks.
The final QA-module rerun passes all 20 XB7 tests. The comparison CLI exits 0
with the unchanged-baseline control and 1 without it
(`game_analysis_no_control.json`); a missing off-program control cannot silently
pass. Syntax and `git diff --check` pass (`syntax_checks.json`).

No dependency installation, push, asset/pin changes or out-of-scope runtime
edits. Hardware/GPU cost and art-direction approval remain outside CPU box proof.

STATUS: PARTIAL — all five follow-ups implemented and measured; program, wet-cloth,
glass, T1/T3 and flag-off gates pass. N1 noon/night colour parity remains open,
and the inherited E15 shader-interface fixture still fails unchanged.
