# XB7FUFU — N1 lighting parity and glass contrast

Follow-up of XB7FU on the supplied one-commit file-content snapshot
`086fb7cafbef0934c84c33f3e28f132ef7227397`. No historical branch/ref is used.
The three content preconditions pass: XB7FU report present, actorLook and
registerActorPatch exported by look.js, XB7FU shots tool present.

Evidence: `/work/evidence/xb7fufu/`. Baseline sources and hashes were archived
before edits; the browser baseline is a separate copy of those file contents.
The same supplied lite assets and Chromium 156/SwiftShader are used throughout.
This is functional/colour evidence; XH1 owns hardware cost measurements.

## Implementation

- N1 under actors uses `receiveShadow=false` on PC and phone. This removes the
  tier-dependent receiving path; disabled actors retains the original expression.
- Standard `cheap()` already carries the roughness/normal textures, normal
  type/scale and mapped multiplier in this snapshot. They are retained, along
  with the unmapped [.45,.9] scalar clamp. No global lighting/exposure is tuned.
- Glass uses a generated .015984 ambient contrast ceiling derived from XD1
  typ Y .0148 × 1.08. The budget uses actual lit indirect diffuse+specular and
  subtracts direct illumination; direct highlights/grazing reflection remain.
  The existing source-string value carries the number to preserve the exact
  recursive data shape. Dark diffuse tint/roughness and navy rules are retained.
- The shots wrapper accepts host ports 18220–18239 and 18270–18279, preserves
  host viewport/DPR/tier settings, and resolves Playwright via PW_PATH, the
  installed box path, then the shared host resolver. No local dependency copy
  or installation is needed. `--plan` imports no launcher/GPU lock.

## Static bench

Same XB7FU 640×360 rig: hemisphere .6, directional 2.4, RoomEnvironment PMREM,
NoToneMapping/sRGB, identical one-pixel-eroded glass masks.

| Glass | Pixels | Baseline beauty Y | Candidate beauty Y |
| --- | ---: | ---: | ---: |
| Hatch | 1,155 | .027715383 | .017454079 |
| Van | 3,102 | .028897934 | .016080316 |
| Truck | 1,727 | .027780289 | .016439765 |

T1 and T3 give identical results and pixel-identical dry beauty images for
glass/cloth/navy. Glass albedo remains #101616, Y .007419053, dE2000 0 to XD1
dark; the windscreens remain dark teal-black in the inspected beauty frame.
All 60 flag-off bench images and all 48 enabled cloth/navy diagnostic images
match baseline pixel for pixel. No navy source palette values change.

## N1 PC/phone colour

The existing XB7FU lamp position, common world camera, projected torso ROI and
noon/night/rain sequence are retained. Mean sRGB is converted to D65 Lab, then
CIEDE2000; unequal-resolution images are not compared pixel by pixel. Box PC is
640×360 DPR1, tier3/T3; box phone is 390×844 DPR1, tier1/T2M. Both use supplied
lite source assets (including the server's documented full-to-lite fallback).

| Condition | XB7FU actors, historical | This snapshot baseline | Candidate |
| --- | ---: | ---: | ---: |
| Noon | 12.956157 | 12.905819 | 8.230305 |
| Night | 2.071604 | 2.041834 | 2.052548 |
| Rain | 1.552587 | 1.531679 | 1.547878 |

Noon improves by 4.675514 (36.23%) and meets the requested ≤9.24 core reference.
Night meets ≤1.78+.3 = 2.08, but is .010714 worse than the fresh baseline;
this is not a claim of night improvement. Rain has no new acceptance threshold
and its small increase is retained. These results meet the requested colour
bounds, not perfect pixel parity between different rendering profiles.

Candidate N1 material diagnostics show Standard plus base/normal/roughness maps
on both devices, with `receiveShadow=false` on every sampled mesh. The practical
tradeoff is that PC N1 no longer receives scene/self shadow maps under actors.
Other shadow owners and global lighting are outside the edit; only the allowed
receiveShadow line in n1_character.js differs from baseline.

Raw images, projected ROIs, mean RGB/Lab and input records are in the per-render
`xb7fu.json`, `N1_baseline.json` and `N1_final.json`. The provisional comparison
in `N1_preview_pc.json` is labelled candidate-PC versus baseline-phone and is
not used for the final table.

## Tests and reproduction

XB7: 26/26 tests pass, no skips. The focused baseline has 77 tests, 76 pass;
candidate has 83 tests, 82 pass. Both have exactly the same inherited failure:
`E15 allowed shader statements are pinned; interfaces and texture reads equal base`.
There are no new failing names or skips. Export names and recursive data shape
match baseline; generator --check passes. E15 fixtures/pins are not edited.

```sh
node --import ./tests/net/register.mjs --test --test-reporter=tap \
  --test-concurrency=1 tests/gfx_xb7_*.test.mjs
node --import ./tests/net/register.mjs --test --test-reporter=tap \
  --test-concurrency=1 tests/gfx_xb7_*.test.mjs \
  tests/a17_vehicles.test.mjs tests/e15_vehicle_lamps.test.mjs
node tools/gfx/build_actor_look.mjs --in /work/attach/XB7-in --check
```

N1/canonical command, once for each render (`pc`, `phone`) and phase
(`--tree <file-content-baseline> --label before` or `--tree . --label new`):

```sh
XB7FUFU_SKIP_EXTRA=1 node tools/qa/gfx/xb7_fu_shots.mjs \
  --tree <tree> --env box --render <render> --label <before-or-new> \
  --flags gfx2=core,actors --scenes C1,C5 --conds main,variant --cams walk \
  --out /work/evidence/xb7fufu/<base-or-final>/core,actors
```

For the canonical flag-off runs, use the same command with `--flags gfx2=core`,
the `/core` output directory and `XB7FU_PROGRAMS_ONLY=1`. This records every
program key before any QA-only geometry/debug shader and retains all four
canonical images. The additional N1/core historical reference is XB7FU's
9.242821 noon / 1.778221 night; it is not a new measurement in this job.

```sh
node tools/qa/gfx/xb7_fu_bench.mjs --tree <baseline-tree> \
  --out /work/evidence/xb7fufu/bench_base
node tools/qa/gfx/xb7_fu_bench.mjs --tree . \
  --out /work/evidence/xb7fufu/bench_final
node tools/qa/gfx/xb7_fu_compare.mjs \
  --bench /work/evidence/xb7fufu/bench_final/bench.json \
  --baseline /work/evidence/xb7fufu/bench_base/bench.json \
  --out /work/evidence/xb7fufu/bench_final_analysis.json
node tools/qa/gfx/xb7_fufu_compare.mjs --root /work/evidence/xb7fufu \
  --out /work/evidence/xb7fufu/followup_analysis.json
```

The retained final bench was captured after the first baseline PC diagnostics
by the existing source-route mechanism, then copied with its regular PNG files
to `bench_final`. All four recorded production source hashes match candidate.
The independent pre-edit `bench_base` supplies the comparison. This avoids an
extra browser launch; the standalone commands above reproduce the same rig.

## Real GPU handoff

[The actor contract](gfx/XB7_ACTORS.md) contains the two sequential gpulock
commands using host ports 18220/18221. Each writes two review frames at
10:00/21:00 with a hatch windscreen and navy-trouser pedestrian together.
Host sizes are PC 1280×720 DPR1 and phone 390×844 DPR3. The exact commands also
pass `--plan` without PW_PATH or a QA-local Playwright installation in this box.
GPU Chrome is not launched here. Claude must still run/inspect the host frames;
SwiftShader cannot establish the real-GPU look or hardware cost.

## Flag-off identity

All eight initial canonical C1/C5 main/variant walk images match baseline
pixel for pixel: four PC, four phone. All complete key inventories are retained
in `programs.json.gz`, without filtering or removing programs.

| Initial off inventory | Baseline | Candidate | Missing | Added |
| --- | ---: | ---: | ---: | ---: |
| PC | 222 | 223 | 0 | 1 |
| Phone | 181 | 181 | 0 | 0 |

The PC addition is `lechan-warm-rim-v1-3`, key SHA256
`2129eba1a6edcd5df0c26339cae30956e06fae2fa1167fe230951a37a1370a63`.
Its hook source `js/lm/lechan_lights.js` has identical baseline/candidate hashes.
The first mismatch is kept in `off_pc_analysis.json`, `off_pc_extra_program.json`
and `off_initial_analysis.json`. It is not silently counted as a passing pair.
One unchanged-baseline control used identical capture arguments;
acceptance requires a complete matching key set, four matching control images
and valid logs. The comparator fails without such a qualified control.

That first unchanged-baseline control completed with **223/223 identical keys**
and **4/4 pixel-identical images** against candidate; zero page/console errors.
The two aborted asset requests remain in its raw log. Source hashes still match
the original file-content baseline. Thus startup inventory variation reproduces
on unchanged code; the first mismatching pair is preserved. No second control
was needed. `off_pc_control_analysis.json` records the exact comparison.

The comparator with `--no-control` exits 1 solely at `offPrograms`, retaining
all other passing gates. The qualified-control run is the final acceptance.
Actor inventories are base PC223/phone182 and candidate PC223/phone194. Against
candidate core PC223/phone181, the initial deltas are 0/+13; no inventory is
filtered. After normalizing only the changed generated-look hash for diagnosis,
the phone has 12 additional keys (kit_veh, one mapped actor, qh_* and lm_*
world variants), no missing keys. Full raw keys are retained in
`actors_phone_inventory_delta.json`. One same-candidate phone control then
captured **182 programs**, **4/4 pixel-identical canonical images**, and no
page/console errors. Its key set is a strict subset of the first candidate
inventory, with those 12 extras absent. Normalizing only the generated-look
hash gives exactly the baseline's 182 variants. Source hashes are unchanged.
`actors_phone_control_analysis.json` retains this comparison. The observed
candidate core→actors phone delta is +13 initially and +1 in the control;
neither inventory is replaced or filtered. This demonstrates startup inventory
variation on unchanged candidate code, not a hardware cost measurement or a
guarantee about every boot.

## Framing and limitations

The two review frames per render were captured with SwiftShader and inspected:
windscreen and the pedestrian's full navy trousers are visible at both hours.
All four settle gates pass, images are nonblank, and page/console errors are
zero. These box frames use PC640×360/phone390×844 DPR1; the host `--plan` evidence
confirms the prescribed PC1280×720 DPR1/phone390×844 DPR3. The host GPU commands
have been prepared and documented, not executed in the box.

`N1Inputs` validates the source-mapped GLB. The raw player material list also
retains the unmapped `hp_humanoid` fallback (hidden by n1_character.js after
the GLB loads). The first analysis erroneously demanded maps on this fallback;
`followup_no_control_first.json` is preserved and a regression covers the
correct source-input criterion. No image/ROI or production source changed.

The final named test comparison is in `tests_comparison.json`; the original
baseline log and all request cancellations remain separately available. There
was no dependency installation, push, asset/pin edit, Activities/chess/fishing
edit, or change to protected export contracts. Evidence is about 26 MB uncompressed.

The eight main game captures have zero page/console errors and 13 recorded
`net::ERR_ABORTED` cancellations (8 baseline, 5 candidate). Box framing adds
three cancellations, the off PC control two and the actors phone control one;
these are not counted as zero failed requests. All four PC main runs also retain
the inherited missing
`assets/n2s/N1_body_male.glb` in the server's HTTP404 list. The supplied lite
N1 loads for the measured torso; the missing split-body asset is not rebuilt
or hidden. Phone main runs have no HTTP404 paths. The comparison's `errors`
gate concerns canonical/page/console and non-cancellation transport failures;
it does not certify a complete full-asset package.

STATUS: PARTIAL — N1, glass, navy, T1/T3 and flag-off pixel/program gates pass
with the documented unchanged-baseline PC control. Real-GPU art review on the
host remains pending, and the inherited E15 shader-interface fixture remains red.
