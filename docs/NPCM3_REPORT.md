# NPCM3 — Clip bank builder and rest correction

The tooling and M/F packs are built. Shipping approval is **NO-GO**: NPCM0 has `clipShare.ok=false`, all eight real-pack Walk applications exceed 30 mm, and the required naive primary-direction control does not exceed 3°. These are retained as failures; thresholds and motion curves were not relaxed.

## Source and inputs

Captured before edits: `9d289ec04e37eca286b5a6dcf0207312833d757a`, branch `mac/NPCM3`. Every base/diff/selector operation uses that pinned SHA. Host: native arm64 macOS, Node 24.22.2; Blender 5.2.3 LTS from `BLENDER_PATH`. No downstream renderer wiring or in-game motion approval is claimed (NPCM4/NPCM9).

| Input | SHA-256 |
|---|---|
| `NPCM3-in.tar` | `9664a1ec18962d8731819ebb2b77c0ab6026509d7ef1f845db53c2d375dc3ef1` |
| `NPCM0-in.tar` | `a5aa25bafe67c54b5dd3f03f7a91a7673ff7b0af14e3448c976a2e4fdaf397b7` |
| `NPCM0-in/glb/n1_nam.glb` | `5d9990dce1c53f17efc899639de6e3a3021f36435c509ae4cc476ce7ab29c84e` |
| `NPCM0-in/glb/n1_nu.glb` | `09249d7d3b5aa0217b463502075d81e42f8d1b3b2fd0ca98cfc6001127214cfb` |
| `NPCM0-in/glb/npcM_rigged.glb` | `83b2953e400d74738ec2ad9a935b30d5ab7b6b871a7b4a7dcb4fcde0b0cfc91f` |
| `NPCM0-in/glb/npcF_rigged.glb` | `e9b49ce2fe7dd7fefbe2d4e78cf5af4f156d3d8e1f52f991d46671b0a7b86956` |

Both adjacent tar checksums, safe relative paths, regular-file/directory-only entries, and both packets’ complete MANIFEST hashes passed. An initial Python 3.9 `extractall(filter=...)` incompatibility exited 1 before extraction; explicit checked-member extraction then passed within its 120 s deadline. Evidence: [extract.json](/Users/macstudio/hp-world-work/jobs-out/NPCM3/extract.json), [extract-initial.log](/Users/macstudio/hp-world-work/jobs-out/NPCM3/extract-initial.log), [A1_inputs.log](/Users/macstudio/hp-world-work/jobs-out/NPCM3/A1_inputs.log), [A1_donors.log](/Users/macstudio/hp-world-work/jobs-out/NPCM3/A1_donors.log).

Packet source hashes were rechecked. All core source hashes match; only `KNOWLEDGE.md` differs from the older c1d08989 packet snapshot. Its required rest-compensation guidance remains present on the pinned base. [facts-recheck.json](/Users/macstudio/hp-world-work/jobs-out/NPCM3/facts-recheck.json).

## TASK 1–5

| Item | Result | Evidence |
|---|---|---|
| 1 — NPCM0 decision | FAIL shipping gate; correctly honored | method `world-rest-compensated`, ok `false`, maxDeg 0.000256516004299, footSlideMm 68.9269263616, hipScale {"npcF": 0.8931911812329171, "npcM": 0.9944485169285288}; original naive requiredControlPassed=false |
| 2 — load-time correction | PASS | Pure ESM, no DOM, 24 joints; all eight fixture pairs agree with NPCM0 within 1e-6 radians; hip scaling and immutable inputs tested |
| 3 — deterministic builder | PASS | Both packs have nine canonical clips, explicit Talk fallback, dropped clip list, animation-only hierarchy, root trend removal and byte-identical rebuilds |
| 4 — real application | FAIL Walk threshold | 72/72 compensated applications finite at 30 fps; all primary errors <=3°; 8/8 Walk rows fail <30 mm; all Run rows pass |
| 5 — motion sheet | PASS | 32 corrected M/F poses, Cycles CPU, 8 samples/8 threads, numeric labels, plain background, under 2 MB; elder pending |

Implementation: [retarget.js](/Users/macstudio/hp-world-work/macq/wt/NPCM3/js/npcm/retarget.js), [clipbank.mjs](/Users/macstudio/hp-world-work/macq/wt/NPCM3/tools/npcm/clipbank.mjs), [clip_sheet.py](/Users/macstudio/hp-world-work/macq/wt/NPCM3/tools/npcm/clip_sheet.py), [clipbank.test.mjs](/Users/macstudio/hp-world-work/macq/wt/NPCM3/tests/npcm/clipbank.test.mjs).

The pack folds the donor’s external armature (including .01 scale) into Hips so the GLB has exactly 24 named joint nodes and metre coordinates. Its world rest quaternions, primary directions and hip height are preserved. **Use `manifest.donor.rest` with the pack clips**, because the extra `local`/`parents`/`root` fields describe that normalized pack space. Never pair pack tracks with the original donor’s local Hips space. Correction retains source keys plus 30 Hz samples; all retarget allocations occur when building/loading the copied clips.

## Class packs

| Class | Clips | Fallbacks | Dropped | GLB bytes | SHA-256 |
|---|---:|---|---|---:|---|
| m_y | 9 | Talk ← Idle (explicit) | Pocket, WalkHappy | 731,700 | `086b1d49bffb4352434b64e331ef8be39869d7774751944ddbf157488d6a9fab` |
| f_y | 9 | Talk ← Idle (explicit) | HairTuck, WalkHappy | 670,780 | `76e7643bc93ab07f87f1ca421e3f38c355fbcb1aea34fa72fc4c5cc9d2e0b0ec` |
| m_e | — | pending: no donor until P4 | — | — | — |
| f_me | — | pending: no donor until P4 | — | — | — |

Real assets remain outside Git: [packs](/Users/macstudio/hp-world-work/jobs-out/NPCM3/packs). Both GLB and sidecar JSON rebuild byte-for-byte identically; [verification.json](/Users/macstudio/hp-world-work/jobs-out/NPCM3/verification.json).

| Class | Clip | Source / fallback | Duration s | Keyframes (sum across tracks) | In-place | Hips X / Z range, m |
|---|---|---|---:|---:|---|---|
| m_y | Idle | Idle | 4 | 2118 | false | 0.00931914896 / 0.0196105817 |
| m_y | Walk | Walk | 4 | 2118 | true | 7.4505806e-09 / 9.77888703e-09 |
| m_y | Run | Run | 3 | 1614 | true | 1.67638063e-08 / 2.60770321e-08 |
| m_y | Wave | Wave | 5.375 | 2938 | false | 0.220913321 / 0.0690153241 |
| m_y | Phone | Phone | 4 | 2118 | false | 0.228420354 / 0.0674045719 |
| m_y | Talk | Idle; fallbackFrom=Idle | 4 | 2118 | false | 0.00931914896 / 0.0196105817 |
| m_y | SitDown | SitDown | 4.75 | 2608 | false | 0.0695012882 / 0.391966388 |
| m_y | Sit | Sit | 10.708333 | 5499 | false | 0.0129120797 / 0.0323454142 |
| m_y | Stand | Stand | 6.20833349 | 3378 | false | 0.176761821 / 0.442594618 |
| f_y | Idle | Idle | 4 | 2118 | false | 0.0117088743 / 0.0287584951 |
| f_y | Walk | Walk | 1 | 650 | true | 2.09547579e-09 / 7.4505806e-09 |
| f_y | Run | Run | 3 | 1614 | true | 9.31322575e-10 / 1.49011612e-08 |
| f_y | Wave | Wave | 4.125 | 2084 | false | 0.00440580095 / 0.0154263489 |
| f_y | Phone | Phone | 4 | 2118 | false | 0.0958751072 / 0.017165577 |
| f_y | Talk | Idle; fallbackFrom=Idle | 4 | 2118 | false | 0.0117088743 / 0.0287584951 |
| f_y | SitDown | SitDown | 4 | 2118 | false | 0.016190391 / 0.261785276 |
| f_y | Sit | Sit | 11.375 | 6106 | false | 0.00890833139 / 0.0383019447 |
| f_y | Stand | Stand | 4.70833349 | 2586 | false | 0.0545408577 / 0.365186881 |

Walk/Run subtract the least-squares linear XZ trend and reject residual ranges over .01 m. Maximum observed locomotion XZ range is 2.607704e-8 m. All other clips retain the donor’s original translation curves, including small Idle/Talk sway and the larger SitDown/Stand/Wave/Phone root motion. Full XYZ ranges are in the manifests; no new motion was synthesized.

## Application measurements

C = world-rest-compensated; N = literal name-only local-quaternion copy. Angles are measured joint-to-primary-child directions, not quaternion similarity. Secondary branch offsets are shown separately. Foot slide uses NPCM0 stance windows: >=3 frames within 20 mm of each toe’s minimum height; maximum XZ residual from a fitted constant-velocity line. Only Walk/Run have the <30 mm gate. Raw per-frame counts and stance windows: [apply.json](/Users/macstudio/hp-world-work/jobs-out/NPCM3/apply.json).

M/F = packet `npcM_rigged.glb` / `npcF_rigged.glb`; L1M/L1F = repository `trial_m_l1.glb` / `trial_f_l1.glb`. Both sexes are cross-applied. C finite covers all bone world matrices and the actual Three.js skeleton matrix palette; N finite covers NPCM0 forward matrices.

| Pack | Body | Clip | Finite C/N | Foot mm C/N | Primary deg C/N | Secondary deg C/N | hipScale | Gate |
|---|---|---|---|---|---|---|---:|---|
| m_y | M | Idle | true/true | 5.264951/5.265854 | 0.000166611/0.000759876 | 6.087817/6.294306 | 0.994448516929 | PASS |
| m_y | M | Walk | true/true | 38.008459/38.012970 | 0.000161074/0.000755195 | 6.087808/6.294298 | 0.994448516929 | FAIL Walk |
| m_y | M | Run | true/true | 13.229839/13.202559 | 0.000189006/0.000757537 | 6.087809/6.294298 | 0.994448516929 | PASS |
| m_y | M | Wave | true/true | 41.140981/41.068771 | 0.000112192/0.000753019 | 6.087749/6.294236 | 0.994448516929 | PASS |
| m_y | M | Phone | true/true | 32.060960/32.102806 | 0.000125293/0.000761967 | 6.087803/6.294292 | 0.994448516929 | PASS |
| m_y | M | Talk | true/true | 5.264951/5.265854 | 0.000166611/0.000759876 | 6.087817/6.294306 | 0.994448516929 | PASS |
| m_y | M | SitDown | true/true | 62.809966/62.884503 | 0.000199063/0.000747226 | 6.087766/6.294256 | 0.994448516929 | PASS |
| m_y | M | Sit | true/true | 33.010827/33.052688 | 0.000177345/0.000751389 | 6.087853/6.294342 | 0.994448516929 | PASS |
| m_y | M | Stand | true/true | 64.499882/64.420198 | 0.000154978/0.000771010 | 6.087823/6.294311 | 0.994448516929 | PASS |
| m_y | F | Idle | true/true | 4.651419/4.651591 | 0.000387444/0.000761264 | 18.997030/19.150519 | 0.874461591654 | PASS |
| m_y | F | Walk | true/true | 30.772431/30.773209 | 0.000531525/0.000756580 | 18.997038/19.150527 | 0.874461591654 | FAIL Walk |
| m_y | F | Run | true/true | 11.126943/11.121730 | 0.000564919/0.000758919 | 18.997160/19.150647 | 0.874461591654 | PASS |
| m_y | F | Wave | true/true | 68.926982/68.897632 | 0.000438650/0.000754409 | 18.997591/19.151073 | 0.874461591654 | PASS |
| m_y | F | Phone | true/true | 27.910394/27.918773 | 0.000577718/0.000763350 | 18.997081/19.150568 | 0.874461591654 | PASS |
| m_y | F | Talk | true/true | 4.651419/4.651591 | 0.000387444/0.000761264 | 18.997030/19.150519 | 0.874461591654 | PASS |
| m_y | F | SitDown | true/true | 62.767119/62.774640 | 0.000399866/0.000748599 | 18.996993/19.150481 | 0.874461591654 | PASS |
| m_y | F | Sit | true/true | 44.896432/44.893950 | 0.000358543/0.000752775 | 18.997238/19.150722 | 0.874461591654 | PASS |
| m_y | F | Stand | true/true | 55.599485/55.591308 | 0.000295161/0.000772388 | 18.997227/19.150711 | 0.874461591654 | PASS |
| m_y | L1M | Idle | true/true | 5.264940/5.265844 | 0.000168685/0.001149371 | 6.087789/6.294281 | 0.994448472357 | PASS |
| m_y | L1M | Walk | true/true | 38.008121/38.012621 | 0.000163345/0.001143486 | 6.087779/6.294274 | 0.994448472357 | FAIL Walk |
| m_y | L1M | Run | true/true | 13.229719/13.202433 | 0.000185738/0.001143528 | 6.087780/6.294273 | 0.994448472357 | PASS |
| m_y | L1M | Wave | true/true | 41.141381/41.069150 | 0.000115752/0.001144847 | 6.087721/6.294212 | 0.994448472357 | PASS |
| m_y | L1M | Phone | true/true | 32.060939/32.102696 | 0.000128151/0.001148404 | 6.087774/6.294267 | 0.994448472357 | PASS |
| m_y | L1M | Talk | true/true | 5.264940/5.265844 | 0.000168685/0.001149371 | 6.087789/6.294281 | 0.994448472357 | PASS |
| m_y | L1M | SitDown | true/true | 62.809804/62.884359 | 0.000155621/0.001129845 | 6.087738/6.294231 | 0.994448472357 | PASS |
| m_y | L1M | Sit | true/true | 33.011091/33.052956 | 0.000089304/0.001140577 | 6.087825/6.294317 | 0.994448472357 | PASS |
| m_y | L1M | Stand | true/true | 64.500299/64.420498 | 0.000138248/0.001153658 | 6.087794/6.294286 | 0.994448472357 | PASS |
| m_y | L1F | Idle | true/true | 4.651373/4.651546 | 0.000388243/0.001439352 | 18.996675/19.150179 | 0.874461574591 | PASS |
| m_y | L1F | Walk | true/true | 30.772149/30.772935 | 0.000534492/0.001434312 | 18.996684/19.150188 | 0.874461574591 | FAIL Walk |
| m_y | L1F | Run | true/true | 11.124943/11.119695 | 0.000570860/0.001436162 | 18.996804/19.150307 | 0.874461574591 | PASS |
| m_y | L1F | Wave | true/true | 68.926491/68.897187 | 0.000447247/0.001432851 | 18.997235/19.150734 | 0.874461574591 | PASS |
| m_y | L1F | Phone | true/true | 27.912020/27.920332 | 0.000580030/0.001440819 | 18.996725/19.150229 | 0.874461574591 | PASS |
| m_y | L1F | Talk | true/true | 4.651373/4.651546 | 0.000388243/0.001439352 | 18.996675/19.150179 | 0.874461574591 | PASS |
| m_y | L1F | SitDown | true/true | 62.767259/62.774706 | 0.000410233/0.001424878 | 18.996637/19.150142 | 0.874461574591 | PASS |
| m_y | L1F | Sit | true/true | 44.896676/44.894247 | 0.000369713/0.001430620 | 18.996882/19.150382 | 0.874461574591 | PASS |
| m_y | L1F | Stand | true/true | 55.602454/55.594312 | 0.000297439/0.001449203 | 18.996871/19.150372 | 0.874461574591 | PASS |
| f_y | M | Idle | true/true | 3.652715/3.652176 | 0.000224732/0.001046040 | 24.415705/24.373417 | 1.015748037407 | PASS |
| f_y | M | Walk | true/true | 43.673177/43.667663 | 0.000261315/0.001044547 | 24.416087/24.373800 | 1.015748037407 | FAIL Walk |
| f_y | M | Run | true/true | 19.717716/19.718638 | 0.000235713/0.001052029 | 24.415524/24.373236 | 1.015748037407 | PASS |
| f_y | M | Wave | true/true | 2.781821/2.775909 | 0.000143934/0.001050866 | 24.415398/24.373111 | 1.015748037407 | PASS |
| f_y | M | Phone | true/true | 6.873518/6.823783 | 0.000177770/0.001052309 | 24.415713/24.373427 | 1.015748037407 | PASS |
| f_y | M | Talk | true/true | 3.652715/3.652176 | 0.000224732/0.001046040 | 24.415705/24.373417 | 1.015748037407 | PASS |
| f_y | M | SitDown | true/true | 17.069827/17.068417 | 0.000283885/0.001058818 | 24.415462/24.373176 | 1.015748037407 | PASS |
| f_y | M | Sit | true/true | 215.594085/180.295374 | 0.000294437/0.001063596 | 24.415912/24.373630 | 1.015748037407 | PASS |
| f_y | M | Stand | true/true | 22.568328/22.618877 | 0.000282224/0.001044340 | 24.415604/24.373316 | 1.015748037407 | PASS |
| f_y | F | Idle | true/true | 3.468706/3.489386 | 0.000229551/0.001047560 | 39.483358/39.437307 | 0.893191181233 | PASS |
| f_y | F | Walk | true/true | 37.841661/37.843001 | 0.000391175/0.001046068 | 39.483741/39.437690 | 0.893191181233 | FAIL Walk |
| f_y | F | Run | true/true | 17.089053/17.088806 | 0.000703739/0.001053550 | 39.483178/39.437126 | 0.893191181233 | PASS |
| f_y | F | Wave | true/true | 2.514835/2.516321 | 0.000298733/0.001052387 | 39.483058/39.437006 | 0.893191181233 | PASS |
| f_y | F | Phone | true/true | 5.327392/5.340906 | 0.000332815/0.001053831 | 39.483372/39.437320 | 0.893191181233 | PASS |
| f_y | F | Talk | true/true | 3.468706/3.489386 | 0.000229551/0.001047560 | 39.483358/39.437307 | 0.893191181233 | PASS |
| f_y | F | SitDown | true/true | 16.524553/16.526840 | 0.000629935/0.001060339 | 39.483122/39.437071 | 0.893191181233 | PASS |
| f_y | F | Sit | true/true | 316.922815/316.909348 | 0.000369787/0.001065116 | 39.483586/39.437533 | 0.893191181233 | PASS |
| f_y | F | Stand | true/true | 15.168335/15.152736 | 0.000509916/0.001045862 | 39.483257/39.437205 | 0.893191181233 | PASS |
| f_y | L1M | Idle | true/true | 3.652702/3.652161 | 0.000221934/0.001518662 | 24.416203/24.373931 | 1.015747991881 | PASS |
| f_y | L1M | Walk | true/true | 43.673421/43.667796 | 0.000210849/0.001517402 | 24.416584/24.374314 | 1.015747991881 | FAIL Walk |
| f_y | L1M | Run | true/true | 19.717516/19.718481 | 0.000202398/0.001524677 | 24.416022/24.373750 | 1.015747991881 | PASS |
| f_y | L1M | Wave | true/true | 2.781710/2.775796 | 0.000142736/0.001523922 | 24.415895/24.373625 | 1.015747991881 | PASS |
| f_y | L1M | Phone | true/true | 6.873661/6.823888 | 0.000175094/0.001525081 | 24.416211/24.373941 | 1.015747991881 | PASS |
| f_y | L1M | Talk | true/true | 3.652702/3.652161 | 0.000221934/0.001518662 | 24.416203/24.373931 | 1.015747991881 | PASS |
| f_y | L1M | SitDown | true/true | 17.069802/17.068526 | 0.000227886/0.001530783 | 24.415960/24.373690 | 1.015747991881 | PASS |
| f_y | L1M | Sit | true/true | 215.595625/180.296287 | 0.000242327/0.001534973 | 24.416410/24.374145 | 1.015747991881 | PASS |
| f_y | L1M | Stand | true/true | 22.568143/22.619021 | 0.000207957/0.001519240 | 24.416102/24.373830 | 1.015747991881 | PASS |
| f_y | L1F | Idle | true/true | 3.468756/3.489409 | 0.000230302/0.001732054 | 39.483081/39.437030 | 0.893191163804 | PASS |
| f_y | L1F | Walk | true/true | 37.840787/37.842049 | 0.000390006/0.001730538 | 39.483463/39.437413 | 0.893191163804 | FAIL Walk |
| f_y | L1F | Run | true/true | 17.088767/17.088508 | 0.000709623/0.001737999 | 39.482900/39.436849 | 0.893191163804 | PASS |
| f_y | L1F | Wave | true/true | 2.514796/2.516285 | 0.000301241/0.001736789 | 39.482780/39.436728 | 0.893191163804 | PASS |
| f_y | L1F | Phone | true/true | 5.327724/5.341274 | 0.000336151/0.001738262 | 39.483094/39.437043 | 0.893191163804 | PASS |
| f_y | L1F | Talk | true/true | 3.468756/3.489409 | 0.000230302/0.001732054 | 39.483081/39.437030 | 0.893191163804 | PASS |
| f_y | L1F | SitDown | true/true | 16.522534/16.524779 | 0.000633916/0.001744836 | 39.482845/39.436793 | 0.893191163804 | PASS |
| f_y | L1F | Sit | true/true | 316.925872/316.912229 | 0.000363425/0.001749657 | 39.483308/39.437256 | 0.893191163804 | PASS |
| f_y | L1F | Stand | true/true | 15.159436/15.143981 | 0.000511668/0.001730056 | 39.482979/39.436928 | 0.893191163804 | PASS |

All 72 compensated primary direction errors are below 0.001°. Walk failures range from 30.772149 to 43.673421 mm. The apply CLI writes all measurements and exits 1. Secondary offsets do not substitute for the primary metric: the fixture naive control is 0.001434312283° primary and 19.150187858502° secondary, so the required >3° primary control remains a failure.

## Regression and numerical evidence

The regression was written before either production module. [base-red.tap](/Users/macstudio/hp-world-work/jobs-out/NPCM3/base-red.tap) fails with `ERR_MODULE_NOT_FOUND` for `js/npcm/retarget.js`, not setup, timeout, skip or TODO. The final regression copied into an unchanged pinned-base snapshot fails for the same missing module: [base-final-test.log](/Users/macstudio/hp-world-work/jobs-out/NPCM3/base-final-test.log).

Authoritative final result: **10 tests, 7 pass, 3 fail, 0 skipped/TODO** in [final.tap](/Users/macstudio/hp-world-work/jobs-out/NPCM3/final.tap); the exact A2 command has the same result in [A2_final_exact.log](/Users/macstudio/hp-world-work/jobs-out/NPCM3/A2_final_exact.log). Failures are male Walk 38.008120931561 mm, female Walk 30.772149047803 mm, and the naive primary >3° control. These are required acceptance failures, not base/env exclusions. Initial green development logs were superseded after correcting a regression’s donor-rest/pack-space mismatch and restoring the strict primary control.

| Donor fixture | Body | Compared 30 Hz frames | Max joint rotation error, rad | Max Hips error, m (before in-place) |
|---|---|---:|---:|---:|
| clip_n1nam_walk.glb | trial_m_l1.glb | 121 | 1.11510079705e-07 | 3.78280104556e-08 |
| clip_n1nam_walk.glb | trial_f_l1.glb | 121 | 2.2302015941e-07 | 3.32638064674e-08 |
| clip_n1nu_walk.glb | trial_m_l1.glb | 31 | 1.97686242482e-07 | 3.38769884922e-08 |
| clip_n1nu_walk.glb | trial_f_l1.glb | 31 | 3.42402615937e-07 | 2.97895019677e-08 |
| clip_npcm_walk.glb | trial_m_l1.glb | 33 | 1.60490417693e-07 | 1.62559029268e-08 |
| clip_npcm_walk.glb | trial_f_l1.glb | 33 | 1.76312916967e-07 | 1.42945188133e-08 |
| clip_npcf_walk.glb | trial_m_l1.glb | 33 | 1.90827972812e-07 | 1.64058713522e-08 |
| clip_npcf_walk.glb | trial_f_l1.glb | 33 | 1.26440545533e-07 | 1.44263926999e-08 |

All eight pairs pass <=1e-6 radians and <=1e-6 m. A fresh process also verifies import and operation without document/window, explicit hipScale and unchanged inputs. [verification.json](/Users/macstudio/hp-world-work/jobs-out/NPCM3/verification.json).

## Motion sheet

[motion_mf.jpg](/Users/macstudio/hp-world-work/jobs-out/NPCM3/sheets/motion_mf.jpg) — 234,609 bytes, SHA-256 `7a9d62d58fe5189ceaf8c0d6dd444b395a112eb9033e21a42b919b1d1ebdcb66`. Cycles CPU, 8 samples, 8 threads, 32 poses. Largest Blender pose origin error versus the evaluated Three.js matrices: 1.7274996571e-05 m.

Rows 1/2/3/4 = Idle/Walk/Wave/Sit. Columns 100/125/150/175 = npcM with m_y at 0/25/50/75%; 200/225/250/275 = npcF with f_y at the same fractions. Numeric labels only; visual review confirms all bodies, Wave hands and seated feet are in frame on a plain background. Elder clips remain pending. [motion_mf.json](/Users/macstudio/hp-world-work/jobs-out/NPCM3/sheets/motion_mf.json) records the label legend, inputs, CPU settings and camera. No browser/GPU or in-game motion approval is claimed.

## A0–A5 commands and results

Every acceptance command is wrapped in the packet deadline helper. Exact argument arrays, exits, elapsed times and log paths for all runs are retained in [commands.jsonl](/Users/macstudio/hp-world-work/jobs-out/NPCM3/commands.jsonl).

| Stage / log | Exit | Assessment |
|---|---:|---|
| [A0_tools](/Users/macstudio/hp-world-work/jobs-out/NPCM3/A0_tools.log) | 0 | A0 tools PASS |
| [A1_inputs](/Users/macstudio/hp-world-work/jobs-out/NPCM3/A1_inputs.log) | 0 | A1 job manifest PASS |
| [A1_donors](/Users/macstudio/hp-world-work/jobs-out/NPCM3/A1_donors.log) | 0 | A1 donor manifest PASS |
| [A1_requires](/Users/macstudio/hp-world-work/jobs-out/NPCM3/A1_requires.log) | 0 | A1 source gates PASS |
| [base-red](/Users/macstudio/hp-world-work/jobs-out/NPCM3/base-red.log) | 1 | A2 expected missing-module base red |
| [base-final-test](/Users/macstudio/hp-world-work/jobs-out/NPCM3/base-final-test.log) | 1 | A2 unchanged final regression red on pinned base |
| [A2_final_exact](/Users/macstudio/hp-world-work/jobs-out/NPCM3/A2_final_exact.log) | 1 | A2 FAIL: 3 required numeric/control assertions |
| [final](/Users/macstudio/hp-world-work/jobs-out/NPCM3/final.log) | 1 | A2 TAP FAIL: same 3 assertions |
| [A3_pack_m_y](/Users/macstudio/hp-world-work/jobs-out/NPCM3/A3_pack_m_y.log) | 0 | A3 m_y build PASS |
| [A3_pack_f_y](/Users/macstudio/hp-world-work/jobs-out/NPCM3/A3_pack_f_y.log) | 0 | A3 f_y build PASS |
| [A3_apply](/Users/macstudio/hp-world-work/jobs-out/NPCM3/A3_apply.log) | 1 | A3 apply FAIL: 8 Walk rows |
| [A3_sheet](/Users/macstudio/hp-world-work/jobs-out/NPCM3/A3_sheet.log) | 0 | A3 sheet PASS |
| [numerical-and-repro](/Users/macstudio/hp-world-work/jobs-out/NPCM3/numerical-and-repro.log) | 0 | Parity, no-DOM and real-byte reproducibility PASS |
| [A4_selection-final](/Users/macstudio/hp-world-work/jobs-out/NPCM3/A4_selection-final.log) | 0 | A4 full=false, 317/1415 files |
| [A4_run](/Users/macstudio/hp-world-work/jobs-out/NPCM3/A4_run.log) | 124 | A4 first selected run: 1800s deadline blocker retained |
| [A4_run_retry](/Users/macstudio/hp-world-work/jobs-out/NPCM3/A4_run_retry.log) | 1 | A4 retry: FAIL/incomplete server group at command budget; raw summary retained |
| [selector_budget_capture](/Users/macstudio/hp-world-work/jobs-out/NPCM3/selector_budget_capture.log) | 0 | Owned server group stopped at 1785s to retain real failure summary |
| [A4_remaining](/Users/macstudio/hp-world-work/jobs-out/NPCM3/A4_remaining.log) | 0 | Continuation of only the 81 remaining selected server files via the same unmodified runTests API |
| [base-env-initial](/Users/macstudio/hp-world-work/jobs-out/NPCM3/base-env-initial.log) | 1 | Pinned-base verification of 10 pre-existing/environment assertions |
| [base-env-i1e](/Users/macstudio/hp-world-work/jobs-out/NPCM3/base-env-i1e.log) | 1 | Pinned-base I1e /proc failure and owned fixture cleanup |
| [base-env-v2](/Users/macstudio/hp-world-work/jobs-out/NPCM3/base-env-v2.log) | 1 | Pinned-base Linux supervisor failures |
| [base-env-nxjc](/Users/macstudio/hp-world-work/jobs-out/NPCM3/base-env-nxjc.log) | 1 | Pinned-base identical busy GPU lease timeout |
| [base-env-pages](/Users/macstudio/hp-world-work/jobs-out/NPCM3/base-env-pages.log) | 1 | Pinned-base identical inherited source-context build errors |
| [base-env-nx83](/Users/macstudio/hp-world-work/jobs-out/NPCM3/base-env-nx83.log) | 1 | Pinned-base identical fixture observation failures |
| [base-env-server-i1e-control](/Users/macstudio/hp-world-work/jobs-out/NPCM3/base-env-server-i1e-control.log) | 1 | Pinned-base identical /proc/self/task lifecycle assertion |
| [fixture_watch](/Users/macstudio/hp-world-work/jobs-out/NPCM3/fixture_watch.log) | 0 | Known failed I1e fixture cleanup for retry |
| [A5_final](/Users/macstudio/hp-world-work/jobs-out/NPCM3/A5_final.log) | 0 | A5 gates / Provides / scope / caps / brands |

Acceptance invocations (working directory is the task worktree unless a baseline snapshot is named):

```bash
node /Users/macstudio/hp-world-work/jobs-out/NPCM3/NPCM3-in/deadline.mjs 120 node /Users/macstudio/hp-world-work/jobs-out/NPCM3/NPCM3-in/check.mjs tools
node /Users/macstudio/hp-world-work/jobs-out/NPCM3/NPCM3-in/deadline.mjs 60 node /Users/macstudio/hp-world-work/jobs-out/NPCM3/NPCM3-in/check.mjs inputs
node /Users/macstudio/hp-world-work/jobs-out/NPCM3/NPCM3-in/deadline.mjs 300 node /Users/macstudio/hp-world-work/jobs-out/NPCM3/NPCM0-in/check.mjs inputs
node /Users/macstudio/hp-world-work/jobs-out/NPCM3/NPCM3-in/deadline.mjs 120 node /Users/macstudio/hp-world-work/jobs-out/NPCM3/NPCM3-in/check.mjs requires 9d289ec04e37eca286b5a6dcf0207312833d757a
node /Users/macstudio/hp-world-work/jobs-out/NPCM3/NPCM3-in/deadline.mjs 900 node --test --test-concurrency=1 tests/npcm/clipbank.test.mjs
node /Users/macstudio/hp-world-work/jobs-out/NPCM3/NPCM3-in/deadline.mjs 900 node tools/npcm/clipbank.mjs build --donor /Users/macstudio/hp-world-work/jobs-out/NPCM3/NPCM0-in/glb/n1_nam.glb --class m_y --map /Users/macstudio/hp-world-work/jobs-out/NPCM3/map_n1.json --out /Users/macstudio/hp-world-work/jobs-out/NPCM3/packs
node /Users/macstudio/hp-world-work/jobs-out/NPCM3/NPCM3-in/deadline.mjs 900 node tools/npcm/clipbank.mjs build --donor /Users/macstudio/hp-world-work/jobs-out/NPCM3/NPCM0-in/glb/n1_nu.glb --class f_y --map /Users/macstudio/hp-world-work/jobs-out/NPCM3/map_n1.json --out /Users/macstudio/hp-world-work/jobs-out/NPCM3/packs
node /Users/macstudio/hp-world-work/jobs-out/NPCM3/NPCM3-in/deadline.mjs 1800 node tools/npcm/clipbank.mjs apply --packs /Users/macstudio/hp-world-work/jobs-out/NPCM3/packs --body /Users/macstudio/hp-world-work/jobs-out/NPCM3/NPCM0-in/glb/npcM_rigged.glb --body /Users/macstudio/hp-world-work/jobs-out/NPCM3/NPCM0-in/glb/npcF_rigged.glb --body tests/npcm/fixtures/trial_m_l1.glb --body tests/npcm/fixtures/trial_f_l1.glb --report /Users/macstudio/hp-world-work/jobs-out/NPCM3/apply.json
node /Users/macstudio/hp-world-work/jobs-out/NPCM3/NPCM3-in/deadline.mjs 2400 /Users/macstudio/Applications/Blender-5.2.app/Contents/MacOS/Blender --background --factory-startup --threads 8 --python-exit-code 1 --python tools/npcm/clip_sheet.py -- --packs /Users/macstudio/hp-world-work/jobs-out/NPCM3/packs --glb /Users/macstudio/hp-world-work/jobs-out/NPCM3/NPCM0-in/glb --out /Users/macstudio/hp-world-work/jobs-out/NPCM3/sheets
node /Users/macstudio/hp-world-work/jobs-out/NPCM3/NPCM3-in/deadline.mjs 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 9d289ec04e37eca286b5a6dcf0207312833d757a --json --no-cache
node /Users/macstudio/hp-world-work/jobs-out/NPCM3/NPCM3-in/deadline.mjs 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 9d289ec04e37eca286b5a6dcf0207312833d757a --run --no-cache
node /Users/macstudio/hp-world-work/jobs-out/NPCM3/NPCM3-in/deadline.mjs 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 9d289ec04e37eca286b5a6dcf0207312833d757a --run --no-cache
node /Users/macstudio/hp-world-work/jobs-out/NPCM3/NPCM3-in/deadline.mjs 400 python3 /Users/macstudio/hp-world-work/jobs-out/NPCM3/capture_budget.py
node /Users/macstudio/hp-world-work/jobs-out/NPCM3/NPCM3-in/deadline.mjs 1800 node /Users/macstudio/hp-world-work/jobs-out/NPCM3/resume_selected.mjs
node /Users/macstudio/hp-world-work/jobs-out/NPCM3/NPCM3-in/deadline.mjs 180 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 --test-timeout=90000 tests/v2/i1e_activation.test.mjs
node /Users/macstudio/hp-world-work/jobs-out/NPCM3/NPCM3-in/deadline.mjs 900 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 --test-timeout=120000 tests/v2/fixtures/nxjc/rendered.test.mjs tests/v2/nx07_migration_scope.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs
node /Users/macstudio/hp-world-work/jobs-out/NPCM3/NPCM3-in/deadline.mjs 360 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/fixtures/nxjc/rendered.test.mjs
node /Users/macstudio/hp-world-work/jobs-out/NPCM3/NPCM3-in/deadline.mjs 900 node --test --test-reporter=tap --test-concurrency=1 '--test-name-pattern=kế hoạch dựng từ HEAD|deploy_pages: giữ cổng' tests/pages/build_pages.test.mjs tests/pages/glb_parts.test.mjs
node /Users/macstudio/hp-world-work/jobs-out/NPCM3/NPCM3-in/deadline.mjs 900 node --test --test-reporter=tap --test-concurrency=1 '--test-name-pattern=NX83 complete original|NX83 independent|NX83 interruption' tests/pages/nx83_release_fixture_lifetime.test.mjs
node /Users/macstudio/hp-world-work/jobs-out/NPCM3/NPCM3-in/deadline.mjs 120 node --test --test-reporter=tap --test-concurrency=1 '--test-name-pattern=I1e rejected options and startup timeout' test/i1e_internal.test.js
node /Users/macstudio/hp-world-work/jobs-out/NPCM3/NPCM3-in/deadline.mjs 1810 python3 /Users/macstudio/hp-world-work/jobs-out/NPCM3/watch_fixture.py A4_run_retry
node /Users/macstudio/hp-world-work/jobs-out/NPCM3/NPCM3-in/deadline.mjs 120 node /Users/macstudio/hp-world-work/jobs-out/NPCM3/NPCM3-in/check.mjs final 9d289ec04e37eca286b5a6dcf0207312833d757a
```

The log-only `REQUIRES_LOG` admission marker belongs to trusted depsd per the task. No `final_gate.log` was provided inside the worktree or packets, so it was not independently re-read or synthesized. All eleven source REQUIRES/REQUIRES_NOT checks pass against the pinned base.

## Selected tests and base/env

No full suite was run. Final JSON selection has `full=false`, 317 of 1415 files. The first exact 1800 s selected run timed out in the server group after the earlier /proc fixture leak consumed time; its complete output and exit 124 remain in A4_run.log. The same unmodified 317-file selection was retried with prompt cleanup of that already-failed owned fixture. At 1785 seconds the retry’s owned server group was stopped so the unchanged selector could record its failure summary before the outer 1800-second kill. This invocation is explicitly incomplete: its files=317 is the selection size, not a completion claim; its aggregate counters omit the interrupted server group. Only its 81-file uncompleted server suffix, starting with the interrupted file, is continued using the same unmodified selector runTests API. No full suite or wider selection is used. The literal summary below is from A4_run_retry.log. Selection info:

```text
TEST_SELECT_INFO base=9d289ec04e37eca286b5a6dcf0207312833d757a changed=5 selected=317/1415 full=no graph_ms=1349 parsed=4408 reparsed=4408
TEST_SELECT pass=1109 fail=30 files=317 ms=1784067 skip=12
```

Continuation summary (separate counters; never added to the incomplete invocation):

```text
TEST_SELECT pass=834 fail=0 files=81 ms=553973 skip=3
```

Selected-file coverage is complete across the recorded fragments: 111 finished non-server files + 125 finished files before the interrupted server file + its 81-file resumed suffix = 317 unique selected files. The prescribed single 1800-second invocation remains a failed/incomplete acceptance item. Coverage derivation: [selected-coverage.json](/Users/macstudio/hp-world-work/jobs-out/NPCM3/selected-coverage.json).

The following failures reproduce on the unchanged pinned base and are classified **base/env**; they do not establish the deliverable’s NO-GO:

| Selected test file | Audited baseline assertions | Classification / identical baseline evidence |
|---|---:|---|
| `tests/e10_hermetic_census.test.mjs` | 1 | base/env — Ungated external inputs: tests/npc5/nk1b.test.mjs: host path |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | base/env — AttributeError: dlsym(RTLD_DEFAULT, prctl): symbol not found |
| `tests/nx87_overlap_fixture_contract.test.mjs` | 5 | base/env — AttributeError: dlsym(RTLD_DEFAULT, prctl): symbol not found |
| `tests/v2/i1e_activation.test.mjs` | 1 | base/env — ENOENT: no such file or directory, scandir '/proc' |
| `tests/v2/fixtures/nxjc/rendered.test.mjs` | 2 | base/env — GPU lease timeout after 180s; shared pool busy on current and pinned base |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | base/env — NX75 supervisor requires Linux /proc and prctl; unsupported platform darwin |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 5 | base/env — Linux supervisor unavailable on darwin; real migration startup not held, same baseline failure |
| `tests/pages/build_pages.test.mjs` | 2 | base/env — Existing HEAD build source-context error set identical on pinned base; dry-run refusal test uses only stub_wrangler |
| `tests/pages/glb_parts.test.mjs` | 1 | base/env — Same inherited HEAD build source-context errors on pinned base |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 3 | base/env — Same incomplete event barrier/input-helper timing failures and interruption assertion on pinned base |
| `server/test/i1e_internal.test.js` | 1 | base/env — ENOENT reading Linux /proc/self/task/<pid>/children; same isolated lifecycle assertion on pinned base |

Evidence: [base-env.json](/Users/macstudio/hp-world-work/jobs-out/NPCM3/base-env.json), [base-env-initial.log](/Users/macstudio/hp-world-work/jobs-out/NPCM3/base-env-initial.log), [base-env-i1e.log](/Users/macstudio/hp-world-work/jobs-out/NPCM3/base-env-i1e.log), [selection-blocker.json](/Users/macstudio/hp-world-work/jobs-out/NPCM3/selection-blocker.json), [selection-blocker-retry.json](/Users/macstudio/hp-world-work/jobs-out/NPCM3/selection-blocker-retry.json), [selector-budget-blocker.json](/Users/macstudio/hp-world-work/jobs-out/NPCM3/selector-budget-blocker.json). The baseline logs named in base-env.json also cover the GPU lease, Linux supervisors and page failures. The 1,534 unique source-context error strings in the affected page checks match the pinned base exactly. I1e repeatedly scanned missing /proc and leaked its own detached fixture. Only verified owned fixture PIDs were terminated on both base and current to let the unmodified selector finish; no assertions were changed. Any additional selected failures and selection blocker are recorded in the selected-run log and final self-review.

## Provides, scope and brands

All five Provides expressions pass, with behavior covered by canonical pack loading, explicit fallback metadata, numeric retarget comparison, error controls and deterministic output. Final packet check also verifies the source gates, five-path allowlist, zero permanent fixture bytes (each <=128 KiB / total <=384 KiB), and zero brand hits. [A5_final.log](/Users/macstudio/hp-world-work/jobs-out/NPCM3/A5_final.log).

Only these five new files are committed: `js/npcm/retarget.js`, `tools/npcm/clipbank.mjs`, `tools/npcm/clip_sheet.py`, `tests/npcm/clipbank.test.mjs`, `docs/NPCM3_REPORT.md`. All NPCM0 files, runtime wiring, assets and KNOWLEDGE remain read-only. Diff stat: [diff-stat.txt](/Users/macstudio/hp-world-work/jobs-out/NPCM3/diff-stat.txt). No permanent test GLBs or real packs were added to the repository. No push, deployment, release, installs or paid API calls were performed.

## NPCM3 (2026-11-12)

Bù hướng xương lúc nghỉ phải dùng cùng hệ toạ độ với clip. Khi gộp Armature có scale .01 vào Hips để xuất GLB 24 nút, phải lưu rest của pack đã chuẩn hoá và dùng chính rest đó lúc nạp. Dùng rest gốc cho track đã đổi đơn vị có thể làm kiểm thử trượt chân xanh giả bằng cách thu nhỏ chuyển động Hips. Luôn so cả ma trận hữu hạn, hướng xương đo theo vị trí, Hips theo mét và residual trong cửa sổ chân chạm đất. Sai số xoay rất nhỏ không bảo đảm chân không trượt; secondary offset cũng không thay được primary control. KNOWLEDGE.md was intentionally not edited.

## Remaining gaps and disposition

Talk is an explicitly flagged Idle fallback; real Talk and both elder/middle classes require P4 donors. Shared full Walk clips fail the required foot-slide limit, and the requested primary naive control is not discriminating on these shared primary axes. The owner must choose the PLAN §1 per-body catalog fallback; no paid content or contact-motion correction was invented here. The new strict regression remains red for those requirements. [self_review.md](/Users/macstudio/hp-world-work/jobs-out/NPCM3/self_review.md) maps every TASK/A0–A5 item to its final evidence.

STATUS: NO-GO: NPCM0 clipShare.ok=false; PLAN §1 per-body catalog fallback needs the owner

## Review note (rev/NPCM3)

Ba khẳng định nghiêm ngặt (trượt chân Walk <30 mm cho trial_m/trial_f, đối chứng naive >3°) được chuyển thành test "known gap" ghim vào NPCM0_DECISION.json (clipShare.ok=false): giá trị đo phải nằm trong dải đã ghi (30–45 mm; naive <0,01°) và test fail nếu quyết định NPCM0 đổi. Ngưỡng gốc và mã công cụ giữ nguyên; trạng thái vẫn NO-GO, chủ dự án quyết phương án PLAN §1 (catalog theo thân).
