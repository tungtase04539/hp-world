# NPCMRT report

Geometric rest twist compensation is implemented for every body. The default is `swing-twist`; `swing` preserves the original calculation and label. This is an offline code/metric deliverable, with no visual or in-game motion approval.

Source/base SHA: `47829824c6412ee8dce9795d11b201528e043d87`. Branch: `mac/NPCMRT`. All base comparisons use this pinned SHA. The work began at 2026-11-12 06:44:20 UTC; feature cutoff is 08:39:20 UTC and hard stop is 09:14:20 UTC.

## TASK 1–4

1. `restReferences` reconstructs world positions by FK from existing root/parents/local data. Knees share one geometric reference per side; feet, hip line, shoulder line, headfront and body-up supply the other references. Arms/forearms retain swing and expose report-only elbow-plane angles. Degenerate projections use the fixed 0.2 rule. Leaves inherit their parent alignment in the default method. The rest capture/validation schema is unchanged, old manifests load, and baking leaves inputs unchanged.

   Two packet conventions were checked against the numbers rather than inferred from bind rolls: knee projections are normalized individually before blending (otherwise tour_hong right differs by about 2.44 degrees); `twistDeg` reports the signed donor-to-body residual used in baseline.json, while the returned quaternion applies the inverse body-to-donor correction. See `reference-conventions.log` and `alignment.json`. No per-body constants or threshold changes are used.

2. `boneTwistError` carries nine geometric references using posed matrix-world rotation with scale removed, projects about the posed target axis, and reports both maxima, per-joint errors, and excluded degenerate joints. Every compensated clip is gated at 5 degrees. Naive rows include the same measurements. CLI apply accepts both methods; `twist-poses` exports both methods for the sheet. Existing direction and slide definitions/limits are unchanged.

3. `tools/npcm/twist_sheet.py` reuses the existing GLB import, pose and CPU-render helpers. The sheet has 30 rows / 60 images: all 12 own-class Walk 25% front rows, then sau_bien3, hue_nhanghi and thao_hoa at 0/50/75% front and quarter. Each row uses a shared camera. Only ASCII NPC ids and numbers label the clay sheet: columns 0 = swing, 1 = swing-twist; views 0 = front, 45 = quarter.

4. Packet packs and manifests remain byte-identical; they were neither rebuilt nor modified. Existing tests build their own disposable fixture packs. There is no new motion, game wiring, asset change, network/API spend, push or deployment. External asset/API spend: 0 credits. No GPU/browser/performance evidence is claimed. Regenerated Thao is outside the inputs and remains untested.

## Inputs and provenance

Archive SHA-256: `0d52658625717cf9f2a733f8c4dc1fd987b9e19fdbdcef3d50911ef49947c9ef`. The adjacent checksum matched. All 38 tar entries were checked for absolute/parent paths, links and unsupported entry types before extraction. Input MANIFEST verification passed for every listed file. `extraction.log`, `a1-inputs.log` and `NPCMRT-in/MANIFEST.json` retain the evidence.

Input/output root: `/Users/macstudio/hp-world-work/jobs-out/NPCMRT`. All evidence paths below are relative to that root.

| Pack | GLB SHA-256 | Manifest SHA-256 |
| --- | --- | --- |
| m_y | `af02df4f4f247b0445f372066bf9bff066aa2df1bd8672f5804a5498b2dea5bb` | `6fd4f049e080407f43386ac80045eba41808d5a15a088f05054784ae0ffd9440` |
| f_y | `6200320846c436e00f1df0971d5ad3580b5479972b6b8acefb395c0d9aa7248c` | `8f6c97e1b077d0bd87580ed2149e5958456a525cc49ede5b83f4414060b068e4` |
| m_e | `6e9314f609a630429d71e0097a99c6ea8c0822e9d52b6d089dc578467a860759` | `04531cd0aa7db2ca3ff3a44ba26065f10c04a0d70bfb2d93371e125059717a4a` |
| f_me | `1f662cad244f4a7139562a52fb93720d12269a0f32854e8fffc33a3a85d09ef0` | `a01221298b7186c65d226d0a932c9edc764ae99b2d9e5bd15f8ac75a13ec6d78` |

| Fixture | Bytes | SHA-256 |
| --- | ---: | --- |
| f_y_walk.json | 53316 | `ae9ff3d12d93b6cb1d598a9e1dd0250a1f7b5e5a85b27514464a7c94d4020574` |
| thao_v1_rest.json | 8997 | `043f4a4aa8073f3138075eced8c6c8b02ea76f9ee568e2394c2bb285f79f5611` |

Fixture total: 62,313 bytes, each <= 65,536 and total <= 131,072; JSON only. Thao rest is exact. The 25-track Walk retains exact key times/duration and only quaternion tracks plus Hips.position, with values rounded to 7 significant digits. `alignment-analysis.log` independently checks provenance.

| Deliverable source | SHA-256 |
| --- | --- |
| js/npcm/retarget.js | `78ba68587079626fece09678a56ae90e8aedade357a19c82595b0656d1162b5e` |
| tools/npcm/clipbank.mjs | `e14de13bffe235391065fcdec6d90a80532652144f35c0589c8a93507a3b77ab` |
| tools/npcm/twist_sheet.py | `bf0b70dc64c2c34b50bd66e2fc0e0665d0cd71932de6e06dce9b371b58e2af03` |
| tests/npcm/retarget_twist.test.mjs | `539837deeba10456ca85d5e9b374d03bcdee1e9653e5fb3f4e3697cddc126d8e` |
| tests/npcm/clipbank.test.mjs | `a9d188a65e11019ce7f7380e7cbcb3eed646133b1151c6f257dabfc83ad97db3` |

## A0–A5 and test evidence

All long commands run through the packet deadline helper. Exact argv, start/end and exit codes are retained in `commands.jsonl`; `run.mjs` captures both output streams to the corresponding log. Source gates were checked on the unchanged base. Dependency/log admission is supplied by the trusted dispatcher; no admission marker was fabricated.

| Gate | Command/action | Exit and evidence |
| --- | --- | --- |
| A0 | `deadline 120: check.mjs tools` | 0; `a0-tools.log` |
| A1 | `deadline 60: check.mjs inputs` | 0; `a1-inputs.log` |
| A1 | `deadline 120: check.mjs requires pinned BASE` | 0; `a1-requires.log` |
| A1b | `deadline 600: clipbank apply on unchanged production, all 12 bodies` | 1; `a1b-base.log` |
| A2 base-red | `deadline 900: new test on unchanged production` | 1; `base-red-tap.log` |
| A2 final | `deadline 900: same new test command after implementation` | 0; `final-tests.log` |
| A2 related | `deadline 900: clipbank + feasibility + export tests` | 0; `a2-related.log` |
| A3 control | `deadline 600: apply --method swing, all 12 bodies` | 1; `a3-swing.log` |
| A3 fixed | `deadline 600: apply default, all 12 bodies` | 1; `a3-fixed.log` |
| A3 gate | `deadline 120: check.mjs apply base/swing/fixed` | 0; `a3-apply-gate.log` |
| A3 sheet | `deadline 2400: Blender --background --factory-startup --threads 8 --python-exit-code 1 --python tools/npcm/twist_sheet.py` | 0; `a3-sheet.log` |
| A4 selection | `deadline 180: test_select --base pinned --json --no-cache` | 0; `a4-selection.log` |
| A4 initial | `deadline 1800: test_select --base pinned --run --no-cache; interrupted by deadline after fixture stall` | 124; `a4-selected-run.log` |
| A4 retry | `deadline 1800: same test_select command, prompt cleanup after I1e failure` | 124; `a4-selected-retry.log` |
| A4 completion | `deadline 1800: provided selector runTests on only the uncompleted selected tail` | 1; `a4-selected-tail.log` |
| A4 base probes | `deadline 1800: baseline/source probes and unconditional completed-file restoration` | 1; `base-env-comparison.log` |
| A4 signature check | `deadline 120: normalized failure signature comparison; raw records retained` | 0; `base-env-recompare.log` |
| baseline table | `deadline 120: alignment_analysis.mjs` | 0; `alignment-analysis.log` |
| A5 | `deadline 120: check.mjs final pinned BASE` | 0; `a5-final.log` |

The base-red TAP has substantive measured failures (no import/setup failure, skip or TODO): synthetic marker error 40.000 degrees with boneDir 0.0000051 degrees; Thao knee error 76.2563 degrees with boneDir 0.0004893 degrees. `base-red.tap` retains that run. `final.tap` passes 7/7; the synthetic corrected marker maximum is <0.000001 degrees, the roll-only control remains <0.000001 degrees, and the deliberately literal frame-copy control produces 40 degrees. The real trimmed-fixture corrected knee error is 0.0000415 degrees; slide is 8.171735 -> 8.181747 mm. Donor-self tracks agree within 1e-6 radians. Invalid methods, options forwarding, input immutability, old manifests, leaf inheritance, explicit degeneracy and every Provides expression are tested.

Related tests pass 32/32, with both known-gap foot-slide bands unchanged and passing. Only the NPCM0-equivalence call in clipbank.test.mjs adds `{ method: "swing" }`; its diff is exactly one removed and one added line, with original CRLF preserved. Whitespace was checked using `git -c core.whitespace=cr-at-eol diff --check`.

Selector: full=false, 334/1451 files. The full suite was never run. Broad scan dependencies explain the larger selection. `selection.json` and `selection-final.json` retain every selected file and reason; adding the report leaves the selected set unchanged.

Literal selector result:

```text
TEST_SELECT pass=871 fail=63 files=88 ms=554731 skip=3
```

Failures from the completed prefix and continuation were rerun with the three tracked changed code/test files temporarily restored byte-for-byte to pinned BASE, then the completed files were restored and the NPCMRT tests rerun. Base identity and restoration hashes are in `base-env-state.json`. The following are `base/env`, with matching failure signatures; none is a new NPCMRT failure. Temporary paths/process IDs are normalized. NX83 includes entire volatile process observations in its assertion message, so comparison retains its issues, statuses, exit values, barrier flags and leak counts; raw logs/events remain intact in `comparison-signatures.json` and the probe files. `retarget-i18n-delta.json` also confirms zero retarget inventory findings on both source versions:

| File | Matching failures / cause | Evidence |
| --- | --- | --- |
| server/test/anticheat_review.test.js | 1 matching failures; Expected values to be strictly equal:  503 !== 200  | `base-env-00.log` |
| server/test/i1a_economy.test.js | 1 matching failures; ENOENT: no such file or directory, mkdtemp '/work/i1a-restart-XXXXXX' | `base-env-01.log` |
| server/test/i1e_internal.test.js | 1 matching failures; Linux /proc fixture path unavailable | `base-env-02.log` |
| server/test/nx140_gateway_seq_fuzz.test.js | 2 matching failures; Expected values to be strictly equal:  false !== true  | `base-env-03.log` |
| server/test/nx143_event_relationship.test.js | 7 matching failures; {"status":503,"body":{"error":"service_unavailable"}}  503 !== 200  | `base-env-04.log` |
| server/test/nx144_gift.test.js | 47 matching failures; base must fail here with 503/GIFT_UNAVAILABLE, never an import error  503 !== 200  | `base-env-05.log` |
| server/test/nx145_world_buy_relationship.test.js | 12 matching failures; {"error":"service_unavailable"}  503 !== 200  | `base-env-06.log` |
| server/test/nx90_claim_relationship.test.js | 4 matching failures; {"error":"service_unavailable"}  503 !== 200  | `base-env-07.log` |
| tests/e10_hermetic_census.test.mjs | 1 matching failures; Ungated external inputs: tests/lm/nx142_wave3_register.test.mjs: pinned Git input tests/npc5/nk1b.test.mjs: host path tests/tools/script_hygiene.test.mjs: host path + actual - expe | `base-env-08.log` |
| tests/i18n/nx131_js_scan.test.mjs | 1 matching failures; Expected values to be strictly equal:  false !== true  | `base-env-09.log` |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 matching failures; Linux prctl unavailable | `base-env-10.log` |
| tests/pages/build_pages.test.mjs | 2 matching failures; Expected values to be strictly deep-equal: + actual - expected  + [ +   'js/act3d/textures.js:41:20: source-context: Unresolved member vi', +   'js/act3d/textures.js:42:18: source- | `base-env-11.log` |
| tests/pages/glb_parts.test.mjs | 1 matching failures; Expected values to be strictly deep-equal: + actual - expected  + [ +   'js/act3d/textures.js:41:20: source-context: Unresolved member vi', +   'js/act3d/textures.js:42:18: source- | `base-env-12.log` |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | 3 matching failures; {   "file": "tests/pages/rel1_headers.test.mjs",   "mode": "isolated",   "iteration": null,   "digest": null,   "ok": false,   "issues": [     "event append barrier did not hold a  | `base-env-13.log` |
| tests/v2/i1e_activation.test.mjs | 1 matching failures; ENOENT: no such file or directory, scandir '/proc' | `base-env-14.log` |
| tests/v2/nx07_migration_scope.test.mjs | 2 matching failures; Linux prctl unavailable | `base-env-15.log` |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 matching failures; Linux prctl unavailable | `base-env-16.log` |

The initial selected run reached its 1800-second deadline (exit 124) after the I1e stall; its complete partial output is retained. The same selector command was retried with prompt cleanup of that already-failed fixture and also reached its deadline in unrelated server integration checks. A recorded single-worker position proves the completed 246-file prefix; the bounded 88-file continuation includes that worker and every later selected file. `selection-coverage.json` proves disjoint coverage of all 334 selected files, and the literal selector line above is the actual 88-file continuation result. No full-suite invocation or fabricated aggregate result was used. The I1e cleanup test left two known owned interval fixtures after its failed assertion. They were terminated after failure so the selected run could continue; `selected_cleanup.json` and `a4-selected-retry-cleanup.json` record exact ownership checks and signals. Base reproduction retains the same failure and the same cleanup limitation. No passing assertion was substituted.

## Real application gate

```text
PASS 432 rows each (p4 432, base 432, swing 432, fixed 432)
PASS every p4 row present in base/swing/fixed (0 missing)
PASS base (production) == P4 apply_all within 1e-9 (0 differ)
PASS --method swing == base within 1e-9 (0 differ)
PASS fixed: finite, boneDir<=3, twist<=5, knee twist present (0 bad; max twist 0.001)
PASS Walk/Run foot slide |fixed-base|<=1 mm and no new >=30 mm (0 bad; max |delta| 0.010 mm)
PASS own-class Walk/Run < 30 mm (0 bad)
INHERITED ["m_e|dieu_bt|Walk base 41.99 fixed 41.99"]
PASS swing control sees Thao knee twist >= 30 deg (76.2563325501921)
```

Apply exit 1 is expected for the unchanged/fixed inherited m_e x dieu_bt Walk slide row (about 41.99 mm, cross-class). The swing control exits 1 for 369 failed rows including the intended twist failures. The fixed result has only the inherited slide failure. Every row passing base remains below 30 mm; all own-class Walk/Run rows remain below 30 mm.

Fixed maximum twist = 0.001426925 degrees; maximum knee twist = 0.000534216; maximum boneDir = 0.000805362. Direction/slide numbers in swing reproduce base within 1e-9, and base reproduces P4 within 1e-9. Naive rows also carry twist values.

## Own-pack rest alignment versus baseline

Signed residual degrees are `computed / baseline`. Maximum absolute knee difference across all 48 values is 0.048941 degrees (limit 1.5). Full 24-row alignments, quaternions, reference names and weights per body are retained in `alignment.json`.

| NPC | Class | LeftUpLeg | LeftLeg | RightUpLeg | RightLeg |
| --- | --- | ---: | ---: | ---: | ---: |
| guide | f_y | 0.000 / 0.0 | 0.000 / 0.0 | -0.001 / 0.0 | -0.001 / 0.0 |
| captain | m_e | 0.000 / 0.0 | 0.000 / 0.0 | 0.000 / 0.0 | 0.000 / 0.0 |
| tour_minh | m_y | -0.000 / 0.0 | -0.000 / 0.0 | -0.000 / 0.0 | -0.000 / 0.0 |
| tour_hong | f_y | -6.247 / -6.2 | -6.203 / -6.2 | 6.598 / 6.6 | 6.541 / 6.5 |
| loc_ho | m_e | 6.485 / 6.5 | 6.323 / 6.3 | 1.374 / 1.4 | 1.537 / 1.5 |
| tour_lam | m_e | 2.151 / 2.2 | 1.818 / 1.8 | -7.802 / -7.8 | -7.598 / -7.6 |
| sau_bien3 | m_e | 24.110 / 24.1 | 22.889 / 22.9 | -15.878 / -15.9 | -15.515 / -15.5 |
| tour_nu | f_y | -5.828 / -5.8 | -5.733 / -5.7 | 12.006 / 12.0 | 11.901 / 11.9 |
| coba | f_me | 0.000 / 0.0 | 0.000 / 0.0 | -0.000 / 0.0 | -0.000 / 0.0 |
| dieu_bt | f_y | -8.163 / -8.2 | -8.037 / -8.0 | 6.705 / 6.7 | 6.593 / 6.6 |
| hue_nhanghi | f_y | -13.783 / -13.8 | -13.753 / -13.8 | 16.508 / 16.5 | 16.402 / 16.4 |
| thao_hoa | f_y | 68.127 / 68.1 | 70.127 / 70.1 | -74.999 / -75.0 | -76.256 / -76.3 |

Other baseline geometric residuals (`computed / baseline`, degrees):

| NPC | Hips | Spine02 | Head |
| --- | ---: | ---: | ---: |
| guide | 0.000 / 0.0 | -0.000 / 0.0 | 0.000 / 0.0 |
| captain | -0.000 / 0.0 | -0.000 / 0.0 | 0.000 / 0.0 |
| tour_minh | -0.000 / 0.0 | 0.000 / 0.0 | 0.000 / 0.0 |
| tour_hong | 0.014 / 0.0 | -0.540 / -0.5 | 0.108 / 0.1 |
| loc_ho | 0.054 / 0.1 | -0.405 / -0.4 | 0.012 / 0.0 |
| tour_lam | 0.044 / 0.0 | 2.182 / 2.2 | 0.022 / 0.0 |
| sau_bien3 | 0.045 / 0.0 | -0.429 / -0.4 | 0.011 / 0.0 |
| tour_nu | 0.002 / 0.0 | 3.498 / 3.5 | -0.018 / 0.0 |
| coba | -0.000 / 0.0 | -0.000 / 0.0 | 0.000 / 0.0 |
| dieu_bt | -0.199 / -0.2 | -0.090 / -0.1 | -0.040 / 0.0 |
| hue_nhanghi | 0.028 / 0.0 | 1.593 / 1.6 | -0.017 / 0.0 |
| thao_hoa | 0.130 / 0.1 | -0.196 / -0.2 | 0.398 / 0.4 |

Report-only elbow-plane residuals in degrees. Arm/forearm applied twist is zero for every body:

| NPC | LeftArm / baseline | LeftForeArm | RightArm / baseline | RightForeArm |
| --- | ---: | ---: | ---: | ---: |
| guide | -0.000 / 0.0 | -0.000 | -0.000 / 0.0 | -0.000 |
| captain | -0.000 / 0.0 | -0.000 | -0.000 / 0.0 | -0.000 |
| tour_minh | 0.000 / 0.0 | 0.000 | -0.000 / 0.0 | -0.000 |
| tour_hong | -0.798 / -0.8 | -0.365 | 5.586 / 5.6 | 4.999 |
| loc_ho | 16.281 / 16.3 | 15.568 | -11.481 / -11.5 | -10.974 |
| tour_lam | 14.406 / 14.4 | 13.068 | -9.147 / -9.1 | -8.055 |
| sau_bien3 | 18.999 / 19.0 | 18.006 | -17.806 / -17.8 | -17.062 |
| tour_nu | 13.861 / 13.9 | 14.589 | -13.349 / -13.3 | -14.686 |
| coba | -0.000 / 0.0 | -0.000 | 0.000 / 0.0 | 0.000 |
| dieu_bt | -6.076 / -6.1 | -5.182 | 10.836 / 10.8 | 9.810 |
| hue_nhanghi | -20.023 / -20.0 | -18.606 | 10.341 / 10.3 | 8.768 |
| thao_hoa | 12.444 / 12.4 | 14.391 | 6.619 / 6.6 | 4.825 |

Degenerate references: none for any of the 12 own-pack alignments, or any of the 432 compensated/432 naive measured rows. A synthetic parallel headfront reference is excluded from both maxima and listed as Head, with no Head entry in twistJoints. Leaves use parent alignment; they are not silently counted as measurable axial references.

## Own-class Walk/Run: swing to fixed

Twist and knee values are degrees; foot slide is mm. Exact values and stance windows remain in apply_swing.json/apply_fixed.json.

| NPC | Class | Clip | Twist swing -> fixed | Knee swing -> fixed | Slide swing -> fixed |
| --- | --- | --- | ---: | ---: | ---: |
| guide | f_y | Walk | 0.0006 -> 0.0000 | 0.0006 -> 0.0000 | 15.9182 -> 15.9182 |
| guide | f_y | Run | 0.0007 -> 0.0001 | 0.0007 -> 0.0000 | 18.7577 -> 18.7577 |
| captain | m_e | Walk | 0.0003 -> 0.0001 | 0.0002 -> 0.0001 | 18.2062 -> 18.2062 |
| captain | m_e | Run | 0.0003 -> 0.0001 | 0.0002 -> 0.0001 | 19.7361 -> 19.7361 |
| tour_minh | m_y | Walk | 0.0001 -> 0.0000 | 0.0001 -> 0.0000 | 18.1827 -> 18.1827 |
| tour_minh | m_y | Run | 0.0003 -> 0.0001 | 0.0002 -> 0.0001 | 19.7043 -> 19.7043 |
| tour_hong | f_y | Walk | 6.5975 -> 0.0002 | 6.5975 -> 0.0001 | 15.8543 -> 15.8546 |
| tour_hong | f_y | Run | 6.5975 -> 0.0005 | 6.5975 -> 0.0001 | 18.6040 -> 18.6040 |
| loc_ho | m_e | Walk | 7.4155 -> 0.0002 | 6.4846 -> 0.0002 | 23.7343 -> 23.7303 |
| loc_ho | m_e | Run | 7.4156 -> 0.0002 | 6.4846 -> 0.0001 | 17.7047 -> 17.7046 |
| tour_lam | m_e | Walk | 8.7675 -> 0.0002 | 7.8024 -> 0.0002 | 25.1375 -> 25.1343 |
| tour_lam | m_e | Run | 8.7675 -> 0.0003 | 7.8024 -> 0.0001 | 17.5720 -> 17.5720 |
| sau_bien3 | m_e | Walk | 24.1100 -> 0.0002 | 24.1100 -> 0.0002 | 20.0746 -> 20.0730 |
| sau_bien3 | m_e | Run | 24.1100 -> 0.0003 | 24.1100 -> 0.0001 | 19.1869 -> 19.1869 |
| tour_nu | f_y | Walk | 12.0060 -> 0.0001 | 12.0060 -> 0.0001 | 15.5216 -> 15.5216 |
| tour_nu | f_y | Run | 12.0060 -> 0.0005 | 12.0060 -> 0.0002 | 19.1235 -> 19.1235 |
| coba | f_me | Walk | 0.0001 -> 0.0001 | 0.0001 -> 0.0000 | 26.5082 -> 26.5082 |
| coba | f_me | Run | 0.0001 -> 0.0000 | 0.0001 -> 0.0000 | 5.4589 -> 5.4589 |
| dieu_bt | f_y | Walk | 8.1631 -> 0.0001 | 8.1631 -> 0.0001 | 13.3344 -> 13.3265 |
| dieu_bt | f_y | Run | 8.1631 -> 0.0005 | 8.1631 -> 0.0002 | 11.4967 -> 11.4970 |
| hue_nhanghi | f_y | Walk | 20.5759 -> 0.0005 | 16.5081 -> 0.0004 | 12.0085 -> 12.0090 |
| hue_nhanghi | f_y | Run | 20.5761 -> 0.0008 | 16.5081 -> 0.0005 | 20.1240 -> 20.1240 |
| thao_hoa | f_y | Walk | 76.2563 -> 0.0002 | 76.2563 -> 0.0001 | 8.1717 -> 8.1818 |
| thao_hoa | f_y | Run | 76.2565 -> 0.0006 | 76.2565 -> 0.0002 | 0.0000 -> 0.0000 |

## Clay sheet and remaining gaps

Sheet: `/Users/macstudio/hp-world-work/jobs-out/NPCMRT/sheets/twist_sheet.jpg` (1,121,745 bytes; SHA-256 `72c2fcd9cf741d56d3f95499c97655944c7e163ecdcd3f9fc724580656166065`). Cycles CPU, 8 samples, 8 threads, Blender 5.2.3 LTS; maximum pose world-origin error 0.0000259923 m <= 5e-5 m. All 60 images use clay on a plain background. `sheets/twist_sheet.json` stores source/input hashes, cameras and row/column mappings; `sheets/twist_poses.json` stores measured frames for both methods.

Thao v1 retains severe trouser/leg deformation at Walk 25%, 50% and 75% in both methods. Fold shapes change after correction, particularly the left trouser panel at 50% front and the opposite leg at 75% front. The corresponding paired PNGs are under `sheets/renders/098b72954dd9bb45/`. This is retained evidence for the orchestrator, not visual or in-game approval. Arms remain swing-only; regenerated Thao, game motion/recognition and performance are untested and belong to later jobs.

## Scope, Provides and brands

Only the eight permitted files are changed: retarget.js, clipbank.mjs, twist_sheet.py, retarget_twist.test.mjs, the one permitted clipbank.test.mjs call, two JSON fixtures and this report. A5 checks every source precondition at the pinned base, every Provides regex, the write allowlist, fixture caps, the clipbank test diff restriction, the diff stat and brands. The new test also checks every Provides expression and its relevant behavior. Rest capture/validation, existing feasibility metrics and all packet inputs remain unchanged. `a5-final.log` and `self_review.md` retain the final gate and item-by-item review.

## NPCMRT (2026-11-12)

Append-ready lesson for read-only KNOWLEDGE.md: primary bone directions cannot detect axial twist. Derive anatomical reference vectors from skeleton geometry, then carry those vectors with posed world rotation relative to rest and compare their projections about the target bone axis. A knee hinge needs a foot-heading fallback near straight rest poses; blend unit projected directions using bend-based weight. Never use bone roll as anatomy: the roll-only control stays aligned under geometric compensation, while a literal bind-frame copy rotates its markers by 40 degrees. Preserve swing as an exact control, keep leaves rigid with parent alignment at rest, and expose excluded degenerate references. Reported residual signs and applied corrective rotation signs must be documented separately. Numeric gates and clay sheets do not confer in-game approval.

STATUS: GO
