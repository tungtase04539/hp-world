# N1: distinct performances, 24 October 2026

Reused existing male/female rig task IDs; no new rigging. Catalog previews were inspected at three positions before purchase (`catalog_gender_review.jpg`, outside Git). Original full/lite GLBs and both MP4s preserved as `_v1`.

## Selection and credit receipts

| Role | Male | Female |
|---|---|---|
| Idle | Text-to-Motion prime + retarget (13 credits) | Text-to-Motion prime + retarget (13 credits) |
| Walk | Catalog #40 Excited Walk Male (3 credits) | Catalog #1 Walking Woman (3 credits) |
| Run | Text-to-Motion prime + retarget (13 credits) | Text-to-Motion prime + retarget (13 credits) |
| Wave | Catalog #28 Big Wave Hello (3 credits) | Catalog #290 Wave One Hand (3 credits) |
| Phone | Text-to-Motion prime + retarget (13 credits) | Text-to-Motion prime + retarget (13 credits) |
| SitDown | Catalog #57 Stand to Sit Transition Male (3 credits) | Text-to-Motion prime + retarget (13 credits) |
| Sit | Catalog #33 Chair Sit Idle Male (3 credits) | Catalog #32 Chair Sit Idle Female (3 credits) |
| Stand | Catalog #53 Sit to Stand Transition Male (3 credits) | Catalog #52 Sit to Stand Transition Female (3 credits) |
| Personality | Pocket: prime + retarget (13) | HairTuck: prime + retarget (13) |

Male **67**, female **77**, total **144 / 150 credits**. Balance **2842 to 2698**. Existing 258-credit experiment plus this pass = **402**. Nine catalog clips = 27; nine prime tasks = 90; nine retargets = 27. Every value below comes from API `consumed_credits`, archived with downloaded assets.

| Character | Receipt tag | Task ID | Credits |
|---|---|---|---|
| male | gender_v2_male_catalog | `01a16c3e-1586-74f4-8588-93e94639c891` | 15 |
| male | gender_v2_male_Idle_motion | `01a16c40-c81f-75c3-8932-8d9bb892cbe5` | 10 |
| male | gender_v2_male_Idle_retarget | `01a16c41-2294-71ac-a712-ec6ad7357ec0` | 3 |
| male | gender_v2_male_Run_motion | `01a16c41-8bed-7306-8547-443b0adb19ea` | 10 |
| male | gender_v2_male_Run_retarget | `01a16c41-c00e-7557-afd3-58ac4b19a369` | 3 |
| male | gender_v2_male_Phone_motion | `01a16c42-2a06-71e8-aa46-823dcd0d3f9e` | 10 |
| male | gender_v2_male_Phone_retarget | `01a16c42-5b8b-706a-a87f-7c90e5bce177` | 3 |
| male | gender_v2_male_Pocket_motion | `01a16c42-c65a-7578-94e7-d00df6ce1e9f` | 10 |
| male | gender_v2_male_Pocket_retarget | `01a16c42-f9e0-70bc-ae55-8a00a5073ac3` | 3 |
| female | gender_v2_female_catalog | `01a16c43-b5b4-7379-8ae9-0d55d6992128` | 12 |
| female | gender_v2_female_Idle_motion | `01a16c45-e940-72d7-b1c3-71791cc38dd7` | 10 |
| female | gender_v2_female_Idle_retarget | `01a16c46-454a-75a3-8c24-3c6eec1696a2` | 3 |
| female | gender_v2_female_Run_motion | `01a16c46-d9e5-74ce-bdd1-f1f822c5552e` | 10 |
| female | gender_v2_female_Run_retarget | `01a16c47-357a-72bf-8ccc-ce488672e266` | 3 |
| female | gender_v2_female_Phone_motion | `01a16c47-9f49-74a8-904c-7a13e05a4d21` | 10 |
| female | gender_v2_female_Phone_retarget | `01a16c47-fa6f-7782-a2a6-c33869cf6bd4` | 3 |
| female | gender_v2_female_SitDown_motion | `01a16c48-66f5-748e-9104-e55296471ddb` | 10 |
| female | gender_v2_female_SitDown_retarget | `01a16c48-98c9-77a7-b508-bb269a8164d2` | 3 |
| female | gender_v2_female_HairTuck_motion | `01a16c49-2ed1-749d-a8aa-c3ca01a5d834` | 10 |
| female | gender_v2_female_HairTuck_retarget | `01a16c49-b3b1-741f-9e4d-6aee4291cc4e` | 3 |

## Reproduction

English prompts, exact catalog IDs and retained rig references are in `gender.mjs` and the external `gender_v2_report.json`. Official contract: https://docs.meshy.ai/en/api/text-to-motion (prime 10 credits, separate retarget 3). The API client validates selectors, duration and price before reserving spend. Tags and handles resume existing jobs, never repeat an uncertain POST. Cumulative ledger cap 408 = original 258 + this task ceiling 150.

```powershell
node tools/char/meshy/gender.mjs
node tools/char/meshy/export.mjs male
node tools/char/meshy/export.mjs female
node tools/char/meshy/validate.mjs
```

`merge.mjs` checks unique node names, hierarchy and rest transforms (tolerance 1e-4 for actual Meshy serialization noise; quaternion sign equivalent). It remaps appended animation channels/accessors/buffer views while retaining the first model/skin. Walk/Run horizontal Hips translation is fixed at its first sample: prime ignored the in-place prompt and otherwise travelled about 9 m. Vertical bounce and all joint rotations are retained. Raw API archives remain unchanged. Export restores original rig PBR after UV/index equivalence and enforces the existing tier limits.

Copy checked-in `make_videos.sh` and `render_anim.py` into the external `meshy/video/` directory before running the user-specified command from `C:/Users/Admin/hp-world`:

```text
node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/qa/gpulock.mjs run --gpu igpu -- bash C:/Users/Admin/hp-world-work/meshy/video/make_videos.sh
```

Renderer sets FPS **before** import, selects skinned meshes by armature modifier, mutes NLA before evaluating one action, follows the standard ORDER and appends the personality clip. Video script has Vietnamese labels for both extras and stops on Blender/FFmpeg failure. `render_summary.json` records imported clip durations at 30 FPS.

## Visual evidence and verification

Actual full-export review: external `out/gender_review_male/` and `out/gender_review_female/` contain 27 sampled frames each. Side-by-side evidence: external `gender_v2_comparison.jpg`. The actual performances differ as follows:


| Role | Male observed | Female observed |
|---|---|---|
| Idle | Broad planted feet, arms loose beside torso, open chest | Feet close, hands together low in front, gentle hip shift |
| Walk | Excited large arm gestures and broad changing steps | Regular narrow gait and smaller relaxed arm swing |
| Run | Long springing stride, pronounced forward lean and wide arm drive | Shorter upright jog, elbows closer to waist |
| Wave | Large high overhead wave | Compact one-hand wave beside the temple |
| Phone | One hand beside face, other gestures outward; broader stance | Opposite hand beside face, free arm held lower and closer; close stance |
| SitDown | Wide knees, forward lean, hands approach thighs | Knees/feet close, compact controlled lowering |
| Sit | Open knees, torso leans forward, hands/forearms at thighs | Legs held close/crossed, hands rest together near lap |
| Stand | Pushes from thighs with open knees | Uncrosses legs, rises with compact arms and feet |

Pocket places the hand near the rear hip/pocket; HairTuck raises a hand beside the hair/neck. Exact finger contact is limited by the retained 24-joint rig (no finger joints); the ponytail has no secondary animation. Chair and phone are motion-only, with no generated prop, as in v1. No violent or provocative action was selected.

Validation: all four full/lite exports have **0 errors / 0 warnings**, 24 joints, exactly 9 named clips, full 29900 triangles / PNG 2048 and lite 14900 / PNG 1024. **20 offline tests pass**, including price/selector guards, reordered node mapping, hierarchy rejection, duplicate role rejection, and horizontal root normalization without modifying source archive bytes. Two independent skill-directed reviews found and prompted fixes to FPS import order, mesh selection, hierarchy checks, state writes and cost fallback.


Final videos were regenerated with the exact requested nested dGPU/iGPU lock
command from `C:/Users/Admin/hp-world`; exit0. Both are H.264, 720x1080,30fps:

| Video | Duration | Bytes |
|---|---:|---:|
| N1_Nam_dong_tac.mp4 |72.4s|7717067|
| N1_Nu_dong_tac.mp4 |50.2s|3971707|

Inspected four decoded MP4 samples per character (Idle,Run,Wave,personality).
Vietnamese labels and visible character poses are correct. All nine per-action
PNG counts match the render summaries and loop-adjusted MP4 durations. Maximum
duration deviation from the source GLB is0.00834s male /0.01667s female, below
one30fps frame. Final videos differ from preserved v1 bytes. Evidence outside
Git: `meshy/video/qa_gender/{Nam,Nu}_sheet.jpg` and `summary.json`.
