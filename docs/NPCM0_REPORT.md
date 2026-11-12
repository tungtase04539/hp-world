# NPCM0 feasibility report — 2026-11-12

The NPCM0FUFU test/docs follow-up is **GO**. A2 retains the compensated primary-direction limit of <=3 degrees and the finite check labelled `labelled naive control`. The spec’s naive >3° / compensated <=3° control is unattainable with the measured data: primary directions, secondary offsets and rest-relative world rotations do not separate the methods at that threshold. The original NPCM0 pipeline and validation results below are historical; follow-up validation is recorded at the end.

The measured route recommendations remain remesh **5** credits per body, clip bank **148** credits, and **45** credits per body. The unchanged machine decision retains `clipShare.ok=false` under the absolute foot-slide gate; adopting a source-relative gate remains an owner decision.

Machine result: [NPCM0_DECISION.json](npcm/NPCM0_DECISION.json). Full raw evidence and reproducible pipeline receipts are under the output directory below.

## Source and inputs

BASE captured before edits: `c1d08989dc68556188ede56d7ba1d6ac28c4b01b`; branch `mac/NPCM0`. The local noibo ref was never used. Native arm64 Node 24.22.2, Blender 5.2.3 LTS and gltfpack 1.3 passed A0. CLAUDE.md, the relevant KNOWLEDGE.md rig/retarget sections, packet PLAN sections 0–3 and its final 12-body Phase 1 revision were read. Packet fact hashes were rechecked against the checkout.

The adjacent SHA-256 and every regular tar member were checked before extraction; absolute paths, parent traversal and links were rejected. Verification/extraction completed within the initial 120 seconds. Packet SHA-256: `a5aa25bafe67c54b5dd3f03f7a91a7673ff7b0af14e3448c976a2e4fdaf397b7`. MANIFEST SHA-256: `8428955434a6fc7b0516f9bd765c85d9fefa3c6447ebe410de234ab965dd0044`. All 19 manifest entries passed A1; 13 source contracts passed.

| Packet input | SHA-256 |
| --- | --- |
| check.mjs | 8e3e7e6bf1f4e675cd8857ba7876dd7d4ee0e927671855c0caab0a6983eebf88 |
| deadline.mjs | 99d600b1b29c23b9e1003af6fe54183e403bd57742c339ca038987c2768e14e7 |
| facts.json | f745f2e7dfa2f92d134bab24cb3b329a2fadb531d9a778d4efeeb6391eedbf28 |
| glb/n1_nam.glb | 5d9990dce1c53f17efc899639de6e3a3021f36435c509ae4cc476ce7ab29c84e |
| glb/n1_nu.glb | 09249d7d3b5aa0217b463502075d81e42f8d1b3b2fd0ca98cfc6001127214cfb |
| glb/npcF_gen.glb | 0bfbdd0401bf00171096b1bcb94abde1f064efdc710859b5a212fd1d1caccc6f |
| glb/npcF_remesh30k.glb | e9a45c3d7ee7a446ac2c381d247081c39a4e651c72c112d211a7f39923d1fd7d |
| glb/npcF_rigged.glb | e9b49ce2fe7dd7fefbe2d4e78cf5af4f156d3d8e1f52f991d46671b0a7b86956 |
| glb/npcF_run_arm.glb | b136d6696f2925873a7cf4d969a5d53a16e268ccb05ea1a6a264112c26b88f74 |
| glb/npcF_walk_arm.glb | 6b71b101e1081ffb6efd67dc0ead6ce6f3db22364ba2087b43fa64432e041c56 |
| glb/npcM_gen.glb | 47e816f59c71515b1f5e2d6f4f8d528c006e70d28e5e6adf894bc8235ec60792 |
| glb/npcM_remesh.glb | faa64851d40271c75f789c7c669fde5826af47cb91b43459514e3db1aab8501e |
| glb/npcM_rigged.glb | 83b2953e400d74738ec2ad9a935b30d5ab7b6b871a7b4a7dcb4fcde0b0cfc91f |
| glb/npcM_run_arm.glb | afecfdbd3f0131c6e30404befb766503823ef3bcb2543d17cb4d75fe38c411e8 |
| glb/npcM_walk_arm.glb | 0e67c146f106e3686d1189bf666b30368247d68987a206c5d9d7d9f4b0a37fa7 |
| job.json | d3d9c1ec657ff07ec32c287110ab2cd3c43ba1cc9b0b2a2d01a65c892b28ce78 |
| owner-excerpts.md | fef6a85becdfd1c1a8bf36eb0fabf5e4ccc2b5cce804244cc57e3abee7eec400 |
| plan.md | 98c14e15a82224a82bf3d3db46c9bbde25ff337578c6701453a5a5b9efd47eda |
| spec.md | dd97edca5e368e45ac48631c78084e959fa6188990cdda8e977f6cccc9a959a1 |

## (a) Rest deltas

World-rest quaternion deltas include all 24 joints. Bone directions use Hips→Spine02, Spine→neck, Head→head_end and otherwise the only child. Six leaves have no direction; n/a denotes that undefined measurement. Root ancestors and Armature scale 0.01 are included; positions are world metres.

| Pair | Rotation max ° | Rotation >5° | Direction max ° | Direction >5° |
| --- | --- | --- | --- | --- |
| npcM~N1_Nam | 13.730 | 10 | 8.324 | 5 |
| npcF~N1_Nu | 21.285 | 12 | 15.292 | 9 |
| npcM~npcF | 30.494 | 13 | 18.012 | 9 |
| N1_Nam~N1_Nu | 15.832 | 13 | 10.435 | 8 |

Each pair column is rotation ° / primary direction °. Numeric row/pair labels in rest_deltas.jpg follow this table and the pair order above.

| # | Joint | npcM~N1_Nam | npcF~N1_Nu | npcM~npcF | N1_Nam~N1_Nu |
| --- | --- | --- | --- | --- | --- |
| 1 | Hips | 2.463 / 2.183 | 1.975 / 1.962 | 1.181 / 0.852 | 0.769 / 0.545 |
| 2 | LeftUpLeg | 4.774 / 4.459 | 3.908 / 3.905 | 5.378 / 4.584 | 4.594 / 4.421 |
| 3 | LeftLeg | 2.849 / 2.631 | 8.650 / 8.495 | 7.190 / 5.525 | 7.975 / 6.466 |
| 4 | LeftFoot | 7.743 / 7.577 | 14.821 / 11.583 | 30.494 / 18.012 | 15.832 / 8.027 |
| 5 | LeftToeBase | 8.081 / n/a | 8.053 / n/a | 26.332 / n/a | 10.198 / n/a |
| 6 | RightUpLeg | 4.704 / 4.363 | 5.813 / 5.628 | 6.050 / 5.721 | 4.699 / 4.381 |
| 7 | RightLeg | 4.321 / 4.316 | 12.942 / 12.917 | 11.339 / 10.215 | 11.605 / 10.435 |
| 8 | RightFoot | 9.060 / 4.093 | 2.824 / 2.604 | 2.092 / 1.350 | 9.908 / 4.827 |
| 9 | RightToeBase | 6.259 / n/a | 3.123 / n/a | 1.976 / n/a | 11.358 / n/a |
| 10 | Spine02 | 2.463 / 2.183 | 1.975 / 1.962 | 1.181 / 0.852 | 0.769 / 0.545 |
| 11 | Spine01 | 2.463 / 2.183 | 1.975 / 1.962 | 1.181 / 0.852 | 0.769 / 0.545 |
| 12 | Spine | 4.223 / 3.282 | 2.019 / 1.941 | 2.751 / 1.980 | 1.836 / 1.302 |
| 13 | LeftShoulder | 0.320 / 0.320 | 15.292 / 15.292 | 8.661 / 8.661 | 6.312 / 6.312 |
| 14 | LeftArm | 9.383 / 6.843 | 15.226 / 10.815 | 9.608 / 6.905 | 5.731 / 5.010 |
| 15 | LeftForeArm | 13.730 / 8.323 | 19.345 / 13.096 | 19.894 / 13.046 | 14.498 / 8.759 |
| 16 | LeftHand | 8.299 / n/a | 17.269 / n/a | 16.256 / n/a | 8.982 / n/a |
| 17 | neck | 4.223 / 3.282 | 2.019 / 1.941 | 2.751 / 1.980 | 1.836 / 1.302 |
| 18 | Head | 0.060 / 0.053 | 0.672 / 0.451 | 1.916 / 1.636 | 1.513 / 1.419 |
| 19 | head_end | 0.060 / n/a | 0.672 / n/a | 1.916 / n/a | 1.513 / n/a |
| 20 | headfront | 0.000 / n/a | 0.000 / n/a | 0.000 / n/a | 0.000 / n/a |
| 21 | RightShoulder | 1.315 / 1.315 | 3.704 / 3.704 | 4.632 / 4.632 | 7.021 / 7.021 |
| 22 | RightArm | 11.561 / 8.324 | 20.718 / 14.900 | 12.090 / 8.664 | 2.889 / 2.082 |
| 23 | RightForeArm | 12.804 / 7.705 | 18.858 / 12.899 | 22.959 / 16.543 | 15.153 / 9.682 |
| 24 | RightHand | 12.623 / n/a | 21.285 / n/a | 18.836 / n/a | 13.750 / n/a |

## (b) Cross-play

Both N1 donors play Walk/Run/Idle/Wave on both trial bodies; both trial walk/run donors play on both N1 bodies. There are 24 source/destination/clip combinations and 48 method rows. The clock is exactly 30 Hz, avoiding a near-duplicate endpoint from Float32 clip durations. Hips world translation is multiplied by target/source rest Hips height. Walk/Run remove a least-squares XZ Hips linear trend.

Compensated world rotation is `Ws(t) * inverse(Ws_rest) * R_align * Wt_rest`; `R_align` is the shortest arc from target to source rest primary direction. Local rotation is `inverse(parentWt) * Wt`. The literal naive control copies absolute local quaternions by name. Hip-height ratios for matching donor sexes are npcM=0.994448517, npcF=0.893191181; every cross-sex/reverse ratio is listed below.

Foot slide uses each ToeBase’s clip minimum +20 mm, contiguous stance windows of at least three frames, a least-squares constant-velocity XZ line, and the largest Euclidean residual over every window/foot. Source baselines use the identical clock and estimator. Full windows, per-joint direction errors and secondary offsets are retained in the decision.

| Method | Max primary error ° | Max foot slide mm |
| --- | --- | --- |
| absolute local copy | 0.001053550 | 68.898 |
| world-rest-compensated | 0.000256516 | 68.927 |

`clipShare.ok=false`: the primary-direction limit passes, but several clips exceed the strict <30 mm foot-slide limit. Secondary hip/shoulder/headfront offsets are reported as offsetDeg and do not gate clipShare. Their maxima can approach 40 degrees because body proportions and secondary offsets differ.

| Source | Target | Clip | Method | Primary ° | Offset ° | Slide mm | Source mm | Hip ratio | Windows |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| N1_Nam | npcF | Idle | compensated | 0.000247 | 18.997 | 4.651 | 5.427 | 0.874462 | 2 |
| N1_Nam | npcF | Idle | naive | 0.000761 | 19.151 | 4.652 | 5.427 | 0.874462 | 2 |
| N1_Nam | npcF | Run | compensated | 0.000242 | 18.997 | 11.127 | 22.654 | 0.874462 | 6 |
| N1_Nam | npcF | Run | naive | 0.000759 | 19.151 | 11.122 | 22.654 | 0.874462 | 6 |
| N1_Nam | npcF | Walk | compensated | 0.000257 | 18.997 | 30.772 | 47.457 | 0.874462 | 9 |
| N1_Nam | npcF | Walk | naive | 0.000757 | 19.151 | 30.773 | 47.457 | 0.874462 | 9 |
| N1_Nam | npcF | Wave | compensated | 0.000253 | 18.998 | 68.927 | 65.860 | 0.874462 | 4 |
| N1_Nam | npcF | Wave | naive | 0.000754 | 19.151 | 68.898 | 65.860 | 0.874462 | 4 |
| N1_Nam | npcM | Idle | compensated | 0.000165 | 6.088 | 5.265 | 5.427 | 0.994449 | 2 |
| N1_Nam | npcM | Idle | naive | 0.000760 | 6.294 | 5.266 | 5.427 | 0.994449 | 2 |
| N1_Nam | npcM | Run | compensated | 0.000182 | 6.088 | 13.230 | 22.654 | 0.994449 | 6 |
| N1_Nam | npcM | Run | naive | 0.000758 | 6.294 | 13.203 | 22.654 | 0.994449 | 6 |
| N1_Nam | npcM | Walk | compensated | 0.000158 | 6.088 | 38.008 | 47.457 | 0.994449 | 9 |
| N1_Nam | npcM | Walk | naive | 0.000755 | 6.294 | 38.013 | 47.457 | 0.994449 | 9 |
| N1_Nam | npcM | Wave | compensated | 0.000111 | 6.088 | 41.141 | 65.860 | 0.994449 | 6 |
| N1_Nam | npcM | Wave | naive | 0.000753 | 6.294 | 41.069 | 65.860 | 0.994449 | 6 |
| N1_Nu | npcF | Idle | compensated | 0.000224 | 39.483 | 3.469 | 3.935 | 0.893191 | 2 |
| N1_Nu | npcF | Idle | naive | 0.001048 | 39.437 | 3.489 | 3.935 | 0.893191 | 2 |
| N1_Nu | npcF | Run | compensated | 0.000226 | 39.483 | 17.089 | 19.275 | 0.893191 | 8 |
| N1_Nu | npcF | Run | naive | 0.001054 | 39.437 | 17.089 | 19.275 | 0.893191 | 8 |
| N1_Nu | npcF | Walk | compensated | 0.000222 | 39.484 | 37.842 | 43.263 | 0.893191 | 3 |
| N1_Nu | npcF | Walk | naive | 0.001046 | 39.438 | 37.843 | 43.263 | 0.893191 | 3 |
| N1_Nu | npcF | Wave | compensated | 0.000226 | 39.483 | 2.515 | 2.042 | 0.893191 | 2 |
| N1_Nu | npcF | Wave | naive | 0.001052 | 39.437 | 2.516 | 2.042 | 0.893191 | 2 |
| N1_Nu | npcM | Idle | compensated | 0.000211 | 24.416 | 3.653 | 3.935 | 1.015748 | 2 |
| N1_Nu | npcM | Idle | naive | 0.001046 | 24.373 | 3.652 | 3.935 | 1.015748 | 2 |
| N1_Nu | npcM | Run | compensated | 0.000199 | 24.416 | 19.718 | 19.275 | 1.015748 | 8 |
| N1_Nu | npcM | Run | naive | 0.001052 | 24.373 | 19.719 | 19.275 | 1.015748 | 8 |
| N1_Nu | npcM | Walk | compensated | 0.000191 | 24.416 | 43.673 | 43.263 | 1.015748 | 3 |
| N1_Nu | npcM | Walk | naive | 0.001045 | 24.374 | 43.668 | 43.263 | 1.015748 | 3 |
| N1_Nu | npcM | Wave | compensated | 0.000198 | 24.415 | 2.782 | 2.042 | 1.015748 | 2 |
| N1_Nu | npcM | Wave | naive | 0.001051 | 24.373 | 2.776 | 2.042 | 1.015748 | 2 |
| npcF | N1_Nam | Run | compensated | 0.000246 | 18.997 | 8.284 | 3.445 | 1.143561 | 2 |
| npcF | N1_Nam | Run | naive | 0.000766 | 19.151 | 8.284 | 3.445 | 1.143561 | 2 |
| npcF | N1_Nam | Walk | compensated | 0.000246 | 18.997 | 34.695 | 30.632 | 1.143561 | 3 |
| npcF | N1_Nam | Walk | naive | 0.000766 | 19.151 | 34.695 | 30.632 | 1.143561 | 3 |
| npcF | N1_Nu | Run | compensated | 0.000227 | 39.484 | 6.510 | 3.445 | 1.119581 | 2 |
| npcF | N1_Nu | Run | naive | 0.001053 | 39.438 | 6.510 | 3.445 | 1.119581 | 2 |
| npcF | N1_Nu | Walk | compensated | 0.000227 | 39.484 | 34.531 | 30.632 | 1.119581 | 3 |
| npcF | N1_Nu | Walk | naive | 0.001053 | 39.438 | 34.531 | 30.632 | 1.119581 | 3 |
| npcM | N1_Nam | Run | compensated | 0.000073 | 7.296 | 15.960 | 9.937 | 1.005582 | 2 |
| npcM | N1_Nam | Run | naive | 0.000765 | 7.800 | 15.978 | 9.937 | 1.005582 | 2 |
| npcM | N1_Nam | Walk | compensated | 0.000073 | 7.296 | 34.397 | 34.557 | 1.005582 | 3 |
| npcM | N1_Nam | Walk | naive | 0.000765 | 7.800 | 34.398 | 34.557 | 1.005582 | 3 |
| npcM | N1_Nu | Run | compensated | 0.000198 | 24.416 | 4.333 | 9.937 | 0.984496 | 2 |
| npcM | N1_Nu | Run | naive | 0.001051 | 24.374 | 4.334 | 9.937 | 0.984496 | 2 |
| npcM | N1_Nu | Walk | compensated | 0.000198 | 24.416 | 34.114 | 34.557 | 0.984496 | 3 |
| npcM | N1_Nu | Walk | naive | 0.001051 | 24.374 | 34.115 | 34.557 | 0.984496 | 3 |

The naive-control discrepancy is a metric/expectation conflict, not a missing result. Primary child offsets in these rigs are almost parallel to local +Y. Absolute local quaternion copying therefore aligns their primary world bone directions even though their rest quaternions differ. Primary direction does not measure bone roll or skinned surface twisting. Copying rest-relative deltas would define a different control; it was not substituted to manufacture the required >3° result. A2 retains the specified assertion. Independent local-axis and world-quaternion measurements are recorded in naive-control-proof.json.

## (c) Local collapse versus Meshy remesh

Raw generation was collapsed independently to <=30,000 triangles. Coincident position wedges were joined at 1e-7 local units; every face-corner UV was audited as unchanged before collapse, and original texture/image objects and dimensions were retained. Geometric topology is audited after a 1e-7 metre position weld; degenerate area is <=1e-12 m². Hausdorff uses 20,000 seeded area-weighted samples in each direction, nearest exact triangles through a BVH and the maximum of the two directed p99 values. Raw and candidates retain their original world-metre coordinates, with no alignment or rescaling.

| Body | Variant | Tris | Non-manifold faces | Non-manifold edges | Degenerate faces | Symmetric p99 mm |
| --- | --- | --- | --- | --- | --- | --- |
| npcF | raw | 689202 | 0 | 0 | 0 | n/a |
| npcF | local | 29998 | 0 | 0 | 0 | 0.887 |
| npcF | meshy | 30645 | 1101 | 592 | 0 | 1.021 |
| npcM | raw | 738702 | 0 | 0 | 0 | n/a |
| npcM | local | 29998 | 0 | 0 | 0 | 0.918 |
| npcM | meshy | 103092 | 299 | 269 | 0 | 0.498 |

Cycles CPU renders use 1024×1024 pixels, 16 samples, eight threads, a fixed seed and identical camera/light setup for all three variants of a body. CIE76 uses D65 and the union raw/candidate silhouette (alpha >=0.5), including missing/extra silhouette pixels, over a neutral linear 0.94 background. seamPct is the fraction with dE >12. The unrounded values decide the <=0.5 percentage-point margin.

| Body | View | Local seam % | Meshy seam % | Local − Meshy points | Within +0.5 |
| --- | --- | --- | --- | --- | --- |
| npcF | front | 1.194614 | 0.547848 | 0.646766 | False |
| npcF | quarter | 1.604717 | 0.539659 | 1.065058 | False |
| npcF | back | 1.343705 | 0.444060 | 0.899645 | False |
| npcF | face | 3.571994 | 1.783278 | 1.788717 | False |
| npcM | front | 1.032646 | 0.112935 | 0.919711 | False |
| npcM | quarter | 0.915791 | 0.101463 | 0.814328 | False |
| npcM | back | 1.371118 | 0.103094 | 1.268024 | False |
| npcM | face | 4.311963 | 0.562575 | 3.749387 | False |

Female gates: `{"p99": true, "seams": false, "topology": true}`. Thus `remesh.local=no`. The male Meshy reference is 103,092 triangles (100k request), so its comparison is reported and does not decide the 30k remesh recommendation.

## (d) Skinned collapse

Each level starts from its original rigged body. Position-only welding retains the UV corner multiset. Source non-manifold edges with >2 incident faces are split before collapse, duplicating edge/vertex data while retaining every source face and deform group. Blender validates the collapsed mesh before both measurement and export, so repaired triangle counts match published fixtures. The largest four bone influences are renormalized. This preprocessing is recorded per body/level, including any removed invalid collapsed faces; it is not hidden in the exporter.

At rest and the body’s own Walk 25%/75%, bone world deltas are applied to imported rest matrices. World joint-origin errors are checked against 0.05 mm. Every front/quarter/back silhouette IoU at 1024 pixels must pass the level threshold; the worst view/pose decides. All LOD renders use Cycles CPU at eight samples. Surface p99 has no additional acceptance threshold in the packet.

| Body | Level | Actual tris | Joints | Weight sum error | Influences | Min IoU | Threshold | Rest p99 mm | Walk25 p99 mm | Walk75 p99 mm | OK |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| npcM | 12000 | 11994 | 24 | 4.773e-08 | 4 | 0.994238 | 0.97 | 1.508 | 2.813 | 3.477 | True |
| npcF | 12000 | 11872 | 24 | 5.215e-08 | 4 | 0.989654 | 0.97 | 0.919 | 3.944 | 4.302 | True |
| npcM | 6000 | 5993 | 24 | 4.424e-08 | 4 | 0.988962 | 0.95 | 2.978 | 4.880 | 5.758 | True |
| npcF | 6000 | 5871 | 24 | 5.215e-08 | 4 | 0.985145 | 0.95 | 2.006 | 7.457 | 7.150 | True |
| npcM | 1500 | 1493 | 24 | 4.098e-08 | 4 | 0.957188 | 0.9 | 12.421 | 14.868 | 15.717 | True |
| npcF | 1500 | 1370 | 24 | 4.470e-08 | 4 | 0.924184 | 0.9 | 8.862 | 21.293 | 33.335 | True |

| Body | Level | Rest front / quarter / back | Walk25 front / quarter / back | Walk75 front / quarter / back |
| --- | --- | --- | --- | --- |
| npcM | 12000 | 0.995133 / 0.995244 / 0.995237 | 0.995122 / 0.994238 / 0.995166 | 0.994875 / 0.994343 / 0.994840 |
| npcF | 12000 | 0.997318 / 0.996744 / 0.997121 | 0.996848 / 0.992742 / 0.996971 | 0.995712 / 0.989654 / 0.995618 |
| npcM | 6000 | 0.990940 / 0.990922 / 0.990934 | 0.989869 / 0.988962 / 0.989863 | 0.992089 / 0.989357 / 0.991973 |
| npcF | 6000 | 0.994147 / 0.994626 / 0.994033 | 0.992213 / 0.989096 / 0.992120 | 0.989519 / 0.985145 / 0.989624 |
| npcM | 1500 | 0.966934 / 0.965386 / 0.966901 | 0.965067 / 0.957188 / 0.964886 | 0.965446 / 0.964103 / 0.965445 |
| npcF | 1500 | 0.975113 / 0.981013 / 0.974880 | 0.968684 / 0.956373 / 0.968724 | 0.963263 / 0.924184 / 0.963156 |

Silhouette thresholds can pass while a 1,500-triangle head, shoulders or clothing show visible simplification and holes. The numeric LOD finding does not certify production facial quality, texture payload or in-game rendering/performance.

## Fixtures and evidence

| Fixture | Bytes | Packet source | Fixture SHA-256 |
| --- | --- | --- | --- |
| PROVENANCE.json | 5304 | provenance manifest | 5d861f631168ecc52b7b63333647f3597dcc82155feabda2504d3deac5cb4e62 |
| clip_n1nam_walk.glb | 74116 | n1_nam.glb | 3a973f4b86b6024b9c3b1429413682b5760fe5c44bb4c0e192b6050254d14881 |
| clip_n1nu_walk.glb | 44728 | n1_nu.glb | 54e95b63b48bd91321bd814d88a1907d7f80d2bb18bf574241e0cb3d996e03b7 |
| clip_npcf_walk.glb | 68360 | npcF_walk_arm.glb | d7fd8bb23ddea60fa0072a17474d9b3a0cc1fd57c29067ae448dbc74ac0ed651 |
| clip_npcm_walk.glb | 68148 | npcM_walk_arm.glb | 4ccffb6e155ad17f1ff8c2d9d8bcff0cd76873f77d5e7e8d95db53be8726d6b6 |
| rest_n1nam.json | 30139 | n1_nam.glb | 0b0df17f6e4cdfd229350a2eed8acc26e1a0dc4a7c204d4076fd01cc94dc2f2a |
| rest_n1nu.json | 29989 | n1_nu.glb | 5907a0f457d96fb55124c74d19f657714e60dd24f6e66c7cb7077fcbf29913a3 |
| rest_npcf.json | 30056 | npcF_rigged.glb | 2ac9564c04c58a75fa28b0150e3756f38d4591fef6cf1ebe14090bfc782fb6f4 |
| rest_npcm.json | 29903 | npcM_rigged.glb | c1a82123bc55a25f51455cb57649045f40e4a6bc1c88a42e56fa86f6c865d4c5 |
| trial_f_l1.glb | 156516 | npcF_rigged.glb | 5fc282e3f486a74e64d2b4b9771383ff1fa04217b87d1c8b1df49e2ab6568914 |
| trial_m_l1.glb | 155860 | npcM_rigged.glb | 5e7d96f207e46678bb194af3a1c2515be55e46b5ea56bb6b1cd2551a007d3971 |

All 11 explicitly listed top-level NPCM0 fixtures total 693119 bytes, below 1 MiB; each is below 256 KiB. Downstream subdirectories are excluded from these fixture assertions. PROVENANCE.json records full input SHA-256, transform, tool/version, output SHA-256 and skin validation. Animation fixtures contain Walk only with the original 24 joint nodes and ancestors, no mesh or textures. Trial fixtures contain 24-joint skins, UVs, <=4 normalized weights, no materials/images and the actual 1,493/1,370 triangle bodies.

Evidence: `/Users/macstudio/hp-world-work/jobs-out/NPCM0/feas` and `/Users/macstudio/hp-world-work/jobs-out/NPCM0/sheets`. There are 39 numeric-label JPEG sheets, largest 243941 bytes, and 288 retained PNG renders. `sheets/index.json` maps all sheet numbers, rows and columns. Rest pair/joint labels follow table (a). Decimate columns 0/1/2 are raw/local/Meshy; view rows 1/2/3/4 are front/quarter/back/face. LOD columns 0/12000/6000/1500 are source and levels, rows 0/25/75 are rest/Walk25/Walk75. Cross-play rows 0/1 are literal naive/compensated and columns 0/25/50/75 are clip percentages.

| Cross sheet | Source | Target | Clip |
| --- | --- | --- | --- |
| cross_01.jpg | npcF | N1_Nam | Run |
| cross_02.jpg | npcF | N1_Nam | Walk |
| cross_03.jpg | npcM | N1_Nam | Run |
| cross_04.jpg | npcM | N1_Nam | Walk |
| cross_05.jpg | npcF | N1_Nu | Run |
| cross_06.jpg | npcF | N1_Nu | Walk |
| cross_07.jpg | npcM | N1_Nu | Run |
| cross_08.jpg | npcM | N1_Nu | Walk |
| cross_09.jpg | N1_Nam | npcF | Idle |
| cross_10.jpg | N1_Nam | npcF | Run |
| cross_11.jpg | N1_Nam | npcF | Walk |
| cross_12.jpg | N1_Nam | npcF | Wave |
| cross_13.jpg | N1_Nu | npcF | Idle |
| cross_14.jpg | N1_Nu | npcF | Run |
| cross_15.jpg | N1_Nu | npcF | Walk |
| cross_16.jpg | N1_Nu | npcF | Wave |
| cross_17.jpg | N1_Nam | npcM | Idle |
| cross_18.jpg | N1_Nam | npcM | Run |
| cross_19.jpg | N1_Nam | npcM | Walk |
| cross_20.jpg | N1_Nam | npcM | Wave |
| cross_21.jpg | N1_Nu | npcM | Idle |
| cross_22.jpg | N1_Nu | npcM | Run |
| cross_23.jpg | N1_Nu | npcM | Walk |
| cross_24.jpg | N1_Nu | npcM | Wave |

Representative face A/B, cross-play and LOD sheets were visually inspected. Rendering is CPU evidence for these offline assets. No browser, GPU or in-game visual/performance claim is made. Feasibility tools used no network, installs or paid calls; credentials/auth homes and spend ledgers were not accessed. The mandatory selector also ran inherited UI/loopback harness tests; their results are regression checks and supply no NPCM0 browser/GPU evidence. No push, deploy or server restart occurred.

## Commands and validation (original NPCM0)

All long commands have the packet deadline wrapper. `$INPUT=/Users/macstudio/hp-world-work/jobs-out/NPCM0/NPCM0-in`, `$OUT=/Users/macstudio/hp-world-work/jobs-out/NPCM0`, `$BASE=c1d08989dc68556188ede56d7ba1d6ac28c4b01b`. Blender uses the authorized `$BLENDER_PATH`. Each log is retained below $OUT; final pipeline argv, exit and elapsed seconds are in pipeline-commands.json. Native test temporary files use $OUT/tmp.

| Gate | Exact command | Exit | Evidence file |
| --- | --- | --- | --- |
| A0 | node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" tools | 0 | A0-tools.log |
| A1 inputs | node "$INPUT/deadline.mjs" 300 node "$INPUT/check.mjs" inputs | 0 | A1-inputs.log |
| A1 source | node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" requires "$BASE" | 0 | A1-requires.log |
| A2 red | node "$INPUT/deadline.mjs" 600 node --test --test-concurrency=1 tests/npcm/feasibility.test.mjs | 1 | base-red.tap |
| A3-rest-clips | node /Users/macstudio/hp-world-work/jobs-out/NPCM0/NPCM0-in/deadline.mjs 1200 node tools/npcm/feasibility/rest_clips.mjs --input /Users/macstudio/hp-world-work/jobs-out/NPCM0/NPCM0-in --out /Users/macstudio/hp-world-work/jobs-out/NPCM0/feas | 0 | A3-rest-clips.log |
| A3-decimate | node /Users/macstudio/hp-world-work/jobs-out/NPCM0/NPCM0-in/deadline.mjs 3600 /Users/macstudio/Applications/Blender-5.2.app/Contents/MacOS/Blender --background --factory-startup --threads 8 --python-exit-code 1 --python tools/npcm/feasibility/decimate.py -- --input /Users/macstudio/hp-world-work/jobs-out/NPCM0/NPCM0-in --out /Users/macstudio/hp-world-work/jobs-out/NPCM0/feas --fixtures tests/npcm/fixtures | 0 | A3-decimate.log |
| A3-render | node /Users/macstudio/hp-world-work/jobs-out/NPCM0/NPCM0-in/deadline.mjs 2400 /Users/macstudio/Applications/Blender-5.2.app/Contents/MacOS/Blender --background --factory-startup --threads 8 --python-exit-code 1 --python tools/npcm/feasibility/render.py -- --input /Users/macstudio/hp-world-work/jobs-out/NPCM0/NPCM0-in --feas /Users/macstudio/hp-world-work/jobs-out/NPCM0/feas --sheets /Users/macstudio/hp-world-work/jobs-out/NPCM0/sheets | 0 | A3-render.log |
| A3-decide | node /Users/macstudio/hp-world-work/jobs-out/NPCM0/NPCM0-in/deadline.mjs 600 node tools/npcm/feasibility/decide.mjs --feas /Users/macstudio/hp-world-work/jobs-out/NPCM0/feas --decision docs/npcm/NPCM0_DECISION.json --fixtures tests/npcm/fixtures | 0 | A3-decide.log |
| A2 final on pinned base | cd $OUT/base-checkout; node "$INPUT/deadline.mjs" 60 node --test --test-concurrency=1 tests/npcm/feasibility.test.mjs | 1 | base-red-final.tap |
| A2 final | node "$INPUT/deadline.mjs" 600 node --test --test-concurrency=1 tests/npcm/feasibility.test.mjs | 1 | final.tap |
| A4 select | node "$INPUT/deadline.mjs" 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base c1d08989dc68556188ede56d7ba1d6ac28c4b01b --json --no-cache | 0 | A4-select.json / A4-select.log |
| A4 run | node "$INPUT/deadline.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base c1d08989dc68556188ede56d7ba1d6ac28c4b01b --run --no-cache | 1 | A4-run.log |
| A5 | node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" final "$BASE" | 0 | A5-final.log |

The regression file was written first and run with production unchanged: six tests failed on absent decision/tools/fixtures, with zero setup errors, timeouts, skip or TODO. The completed regression has nine tests; eight pass and the mandatory naive >3° control fails. The identical final nine-test file was also run on the clean pinned base: all nine fail on missing new products, with zero skip/TODO (base-red-final.tap). This failure is owned by this deliverable’s acceptance and is not classified base/env. The finite compensated matrices and <=3° compensated error checks pass, as do the independent rest maximum, weights, fixture caps, exact 30 Hz clock, binary reader/writer behavior and all 7 Provides regex checks.

Selector: full=false, selected=44/1409. The full suite was never run.

```text
TEST_SELECT pass=421 fail=21 files=44 ms=516095 skip=10
```

Selected failure comparison uses a clean git archive of the pinned base under $OUT/base-checkout and only the failed selected files, with the same Node/macOS environment. No full base suite was run. Existing local qa/server third-party dependencies were reused without an install; an initial missing server dependency in the archive was corrected before the NX07 recheck. I1e’s Linux /proc census left a literal interval fixture alive after its assertion failed; only the verified job-owned fixture processes were stopped to release the worker, preserving the failing result. selector-cleanup.json, A4-run.cleanup.json and per-profile records retain that cleanup evidence. The final selected rerun follows the max-of-directed-p99 correction; inherited assertions and their base comparisons are unchanged.

| File | Candidate result | Base result | Classification / evidence |
| --- | --- | --- | --- |
| tests/e10_hermetic_census.test.mjs | 2 pass / 1 fail / 0 skip | 2 pass / 1 fail / 0 skip | base/env: identical failure names, messages and assertions |
| tests/npcm/feasibility.test.mjs | 8 pass / 1 fail | final regression: 0 pass / 9 missing-product failures | new/acceptance: literal naive-control >3 assertion; not base/env |
| tests/nx86_mackit_negative_fixture.test.mjs | 2 pass / 4 fail / 0 skip | 2 pass / 4 fail / 0 skip | base/env: identical failure names, messages and assertions |
| tests/nx87_overlap_fixture_contract.test.mjs | 2 pass / 5 fail / 0 skip | 2 pass / 5 fail / 0 skip | base/env: identical failure names, messages and assertions |
| tests/pages/build_pages.test.mjs | 32 pass / 2 fail / 0 skip | 32 pass / 2 fail / 0 skip | base/env: identical failure names, messages and assertions |
| tests/pages/glb_parts.test.mjs | 9 pass / 1 fail / 0 skip | 9 pass / 1 fail / 0 skip | base/env: identical failure names, messages and assertions |
| tests/v2/i1e_activation.test.mjs | 10 pass / 1 fail / 0 skip | 10 pass / 1 fail / 0 skip | base/env: identical failure names, messages and assertions |
| tests/v2/nx07_migration_scope.test.mjs | 1 pass / 2 fail / 0 skip | 1 pass / 2 fail / 0 skip | base/env: identical failure names, messages and assertions |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 2 pass / 4 fail / 0 skip | 2 pass / 4 fail / 0 skip | base/env: identical failure names, messages and assertions |


Repeated generation with the final max-of-directed-p99 definition: PASS for 14 fixture/measurement products; full hashes and any differences are in determinism.json. The cross-version distance correction changed only decimation.json among those 14 products; all fixture hashes stayed unchanged (hausdorff-correction-products.json). A fresh same-version repeat then matched all 14. Blender auxiliary display shapes are excluded. Development retries retained include the Python tar API mismatch, display-shape and mutable-weight fixes, non-manifold collapse floor, and exporter validation correction. A preliminary render was deliberately stopped (exit 124) while refreshing geometry; all final pipeline stages completed with exit 0. Earlier logs remain under A3-*.attempt*/before-final-*; a diagnostic inline summary had a syntax error and was replaced by JSON-based reporting.

A5 final: 78 PASS checks, 0 FAIL checks. This includes all source Requires/Requires-not patterns against the pinned base, all 7 Provides, changed-path allowlist, each/total fixture caps, and text plus GLB JSON brand scans. See A5-final.log for every item.

```text
docs/NPCM0_REPORT.md                     |  335 ++
 docs/npcm/NPCM0_DECISION.json            | 6014 ++++++++++++++++++++++++++++++
 tests/npcm/feasibility.test.mjs          |  165 +
 tests/npcm/fixtures/PROVENANCE.json      |   98 +
 tests/npcm/fixtures/clip_n1nam_walk.glb  |  Bin 0 -> 74116 bytes
 tests/npcm/fixtures/clip_n1nu_walk.glb   |  Bin 0 -> 44728 bytes
 tests/npcm/fixtures/clip_npcf_walk.glb   |  Bin 0 -> 68360 bytes
 tests/npcm/fixtures/clip_npcm_walk.glb   |  Bin 0 -> 68148 bytes
 tests/npcm/fixtures/rest_n1nam.json      | 1314 +++++++
 tests/npcm/fixtures/rest_n1nu.json       | 1314 +++++++
 tests/npcm/fixtures/rest_npcf.json       | 1314 +++++++
 tests/npcm/fixtures/rest_npcm.json       | 1314 +++++++
 tests/npcm/fixtures/trial_f_l1.glb       |  Bin 0 -> 156516 bytes
 tests/npcm/fixtures/trial_m_l1.glb       |  Bin 0 -> 155860 bytes
 tools/npcm/feasibility/README.md         |   57 +
 tools/npcm/feasibility/blender_common.py |  272 ++
 tools/npcm/feasibility/decide.mjs        |   62 +
 tools/npcm/feasibility/decimate.py       |  106 +
 tools/npcm/feasibility/glb.mjs           |  106 +
 tools/npcm/feasibility/math.mjs          |   59 +
 tools/npcm/feasibility/render.py         |  342 ++
 tools/npcm/feasibility/rest_clips.mjs    |   68 +
 tools/npcm/feasibility/retarget.mjs      |  111 +
 23 files changed, 13051 insertions(+)
```

## PLAN cost levers and remaining gate

The female local decimate misses the seam margin, so retain the 5-credit remesh recommendation. Foot slide misses the clip-share gate, so retain the 148-credit donor bank. Per-body generation 35 + remesh 5 + rig 5 = 45 credits. Under the packet’s final 12-body Phase 1 revision, that is 540 + 148 = 688 credits before the 180-credit regeneration reserve, or 868 with it. The separate paid 30-credit standard-geometry A/B lever was not exercised. All values are recommendations, with zero credits spent by this job.

All requested (a)–(d) measurements, decision fields, fixtures and sheets were produced. The original A2 naive primary-direction control measured 0.001046069° against the requested >3°. NPCM0FU substituted a secondary-offset >3° assertion, but both methods pass it. NPCM0FUFU removes that assertion and preserves the finite naive check and compensated <=3° primary check; the requested naive control is unattainable with the measured data, as quantified below. The decision JSON retains its historical `requiredControlPassed: false`; no decision values, thresholds or fixtures are regenerated.

## NPCM0 (2026-11-12)

- Rig Meshy/N1 dùng cùng 24 tên và gần cùng trục con chính +Y. Rest quaternion vẫn khác nhau (nam/N1 13,730°, nữ/N1 21,285°), nhưng phép chép quaternion local tuyệt đối có thể đạt lỗi hướng xương rất nhỏ. Chỉ số hướng xương không kiểm được bone roll hay xoắn bề mặt; control >3° phải có định nghĩa phù hợp với dữ liệu thực.
- Bù world-rest + hướng xương đạt lỗi hướng chính <0,001°; foot slide vẫn tới 68,927 mm theo cửa sổ stance +20 mm và residual vận tốc hằng. Giữ ngân hàng clip 148 credit theo ngưỡng hiện tại.
- Weld vị trí trùng giữ nguyên UV trên từng corner trước collapse; split cạnh nguồn có >2 mặt để tránh sàn collapse. Chuẩn hóa bốn ảnh hưởng sau validate mesh và đo lại chính hình học sẽ export. Lưới hiển thị xương do importer tạo phải được loại khỏi phép đo.
- Local 30k giữ topology và p99 <5 mm nhưng thua remesh 30k ở seamPct quá 0,5 điểm trên cả bốn góc nữ; giữ remesh 5 credit. IoU LOD được đo cả rest/Walk25/Walk75 ở ba góc; ngưỡng silhouette không chứng nhận chất lượng mặt/áo hay hiệu năng game.

## NPCM0FU validation — 2026-11-12

The historical NPCM0FU baseline was the supplied one-commit snapshot `b99fbe08dbfdc57d92c5a2e49b7ba722f99859fc`; preconditions were verified from file contents. At that stage A2 recomputed the naive secondary offset from the existing Walk fixture, retained its primary finiteness assertion and all compensated matrix/<=3° checks, and added a finite offset >3° assertion. The live values matched the unchanged decision: naive offset 39.437690°, naive primary 0.001046°, compensated primary 0.000222°. Compensation also has a secondary offset around 39.48°, so that assertion did not separate the methods; NPCM0FUFU removes it below.

`node --test --test-concurrency=1 tests/npcm/feasibility.test.mjs`: **9 pass, 0 fail, 0 skip, 0 TODO**. Decision JSON and all 11 fixtures have identical SHA-256 hashes before and after the follow-up. The diff is limited to this report and `tests/npcm/feasibility.test.mjs`. Follow-up logs, live measurements and hash checks are under `/work/evidence/NPCM0FU/`; the original Mac evidence paths above describe the original NPCM0 run.

Affected-test selection: `node /work/attach/primer/test_select.mjs --base b99fbe08dbfdc57d92c5a2e49b7ba722f99859fc --run` selected 33/1413 files; no full suite was run.

```text
TEST_SELECT pass=392 fail=6 files=33 ms=713301 skip=20
```

The selected failures are outside NPCM0: E10 flags the host path in unchanged `tests/npc5/nk1b.test.mjs` (1 failure), and NX153 telemetry requires pinned Git commit `63f855fcbf65622f42e717c4e9eb816a7bc91f84` absent from the supplied one-commit snapshot (5 failures). The v2 group passed 138/138; Pages passed 48 with four unavailable-input skips. The raw selector log retains all failures and skips; these results do not replace the required NPCM0 9/9 result.

## NPCM0FUFU validation — 2026-11-12

Baseline is the supplied one-commit snapshot `5fe70bd4a7421217bc5a1cfe9047cd768851c89b`; both preconditions were verified from file contents.

Rest-relative world rotation was measured directly from `clip_n1nu_walk.glb` → `rest_npcf.json` at the existing 30 Hz clock. For each of 31 frames and all 24 joints, the quaternion angular error compares `Wt(t) * inverse(Wt_rest)` against `Ws(t) * inverse(Ws_rest)` and includes roll. Each method has the same 744 frame/joint samples.

| Method | Primary ° | Secondary offset ° | Rest-relative rotation max ° | Worst rest-relative joint |
| --- | --- | --- | --- | --- |
| naive | 0.001046 | 39.437690 | 21.284995 | RightHand |
| compensated | 0.000222 | 39.483741 | 15.291712 | LeftShoulder |

The compensated rest-relative maximum also exceeds 3°, so option (a) cannot establish the requested control. The spec’s naive control is unattainable with the measured data. Under option (b), A2 removes the secondary `offsetDeg > 3` assertion, retains the finite checks (including `labelled naive control`) and all compensated finite-matrix/primary <=3° checks, and updates the test name and comment.

`node --test --test-concurrency=1 tests/npcm/feasibility.test.mjs`: **9 pass, 0 fail, 0 skip, 0 TODO**. Decision JSON and all 11 top-level NPCM0 fixtures have identical before/after SHA-256 hashes. The diff touches only `tests/npcm/feasibility.test.mjs` and this report.

Affected-test selection ran once through `node /work/attach/primer/accept_check.mjs --tag NPCM0FUFU --base 5fe70bd4a7421217bc5a1cfe9047cd768851c89b --report docs/NPCM0_REPORT.md`, selecting 33/1414 files; the full suite was not run.

```text
TEST_SELECT pass=392 fail=6 files=33 ms=755505 skip=20
```

The six failures are in `tests/e10_hermetic_census.test.mjs` and `tests/qa/nx153_telemetry.test.mjs`. Acceptance automatically reran both files on the supplied baseline and confirmed both also fail there: **0 newly failing files**. The acceptance result is `ACCEPT_SUMMARY ok=1 status=GO fails=-`. The final report-only addition records these receipts and does not change the tested assertions.

Baseline hashes, the reproducible measurement script, all frame/joint errors, the protected-file hash comparison and targeted test output are retained under `/work/evidence/NPCM0FUFU/`. Affected-test selection and final acceptance receipts are recorded there as well.

## Owner decision needed

`clipShare.ok=false` only because footSlideMm fails the absolute <30 mm gate; all compensated primary errors pass. Worst slide is about 68.9 mm for both methods (68.927 compensated, 68.898 naive, N1_Nam Wave → npcF); that source Wave already measures 65.9 mm. Under the same estimator, the source N1 locomotion baselines reach 47.5 mm for Walk and 22.7 mm for Run. Compensated Walk/Run worst slide is **43.7 mm** vs the source baseline’s **47.5 mm**: retarget adds no slide to the worst-case Walk/Run envelope. These are set maxima; per-clip acceptance still needs an agreed tolerance. The source Walk already fails the absolute gate, and rest-pose retarget compensation alone does not remove that source motion.

The owner must choose:

- (a) Accept foot slide relative to each source clip’s baseline for **Walk/Run only**, with an agreed tolerance. Wave/Idle are not locomotion.
- (b) Keep the 148-credit donor clip bank under the current absolute gate.

Decision JSON thresholds, measurements and cost recommendations remain unchanged.

STATUS: GO
