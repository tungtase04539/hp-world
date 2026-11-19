# NQCOLLIDE8 report

## Release decision

**Delivered: option (b), the guarded fallback slide for S8/S9 only.** This is a climb improvement with bounded paired-seed tradeoffs, not a complete U-turn fix. Fixed-camera descents still have long pre-existing edge stalls; the >=97% / zero-long-non-wall-stall requirements of option (a) are not met.

Option (a): **NOT DONE**. The traced natural controller can reverse the edge tangent before clearing the slot end. An additional corner assist was not proven against the drop/slot invariants, so this delivery contains only the completed, guarded fallback.

- Final packaged matrices: PC 131/132 versus base 120/132; touch 132/132 versus base 129/132. Paired browser losses: 0; page/HTTP errors and rescues: 0.
- Additional S2 touch stability sample: final 28/30 versus base 30/30, losing seeds 15 and 19; one-sided paired p=.25. This uncertainty is retained separately from the complete primary matrices.
- Pinned live base: `52eebdffc5a0eec4a7496607cb772627a83fb97c`; branch `mac/NQCOLLIDE8`. No noibo comparison or rebase.
- Final narrowed runtime: `57e2d18e701c533e2fa3ace36a3f773df95e89cd`; code/test head checked before the report commit: `57e2d18e701c533e2fa3ace36a3f773df95e89cd`.
- Evidence root: `/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE8/mac/evidence`; artifact names in this report are relative to that directory.
- Native arm64 Mac, Apple M5 Ultra, Chrome ANGLE Metal through gpulock. Phone captures use a real touch-event joystick at qaTier=1; they are not physical-device performance measurements.
- No push, deployment, release, production access, credentials access, or child agents. Only verified descendants of this session were signalled; ownership receipts are retained.

## Mechanism

At the S9 ascent pose (-207.36, 3.7341667, 310.35), the body centre is almost on the lower flight's inner edge. The flight runs along (sin(theta), cos(theta)) = approximately (0.172, 0.985), while camera-yaw-zero KeyS moves along world +Z. That crosses the tread edge into the slot: the queried support falls to 2.08 m, more than 1.2 m below the tread. With player solids ON, canStep can reject the lower destination first; with solids OFF, the unchanged drop guard rejects the same move. There is no room-wall contact at the current foot height. X-only is a zero-length success and Z-only repeats the refused direction, so the old code cannot follow the rotated edge. The fallback projects onto the supporting terrace axis only after useful X/Z fallbacks, then rechecks the ordinary guards along the projected segment.

The descent U-turn is an early corner cut across the 0.24 m slot. For S9 at (-207.4518045, 4.2370833, 311.2485642), upper-flight local (u,d) is (0.0018330, 0.0937560): the centre is on the inner edge of the bottom tread of the upper flight, 9.38 cm short of the landing. The body disc already overlaps the landing and the opposite flight, but its centre has not reached their support; the top tread of the lower flight/landing is at 4.065 m. KeyD at yaw zero targets ground at 2.08 m across the slot. S8 is symmetric: (-222.2882954, 4.2370833, 245.7482726), local (0.0001824, 0.1068522), KeyA. For these lateral keys, X-only repeats the refused slot crossing and Z-only is the old zero-distance success. A held sideways key now slides onto the landing. The natural controller, however, looks 1.5-2.5 m ahead onto the descending lower flight and alternates that sideways key with diagonal input (for example KeyW+KeyD on S9) that reverses the tangent before the centre clears the slot end. This creates a limit cycle rather than a shell wedge. A real-browser S8 example is (-222.2897749, 4.2370833, 245.7225419), 8.14 cm before the landing, KeyA held, no current-height solid contact, destination 2.08 m. Exact browser poses, inputs and guard lists are in `browser-mechanism.json` and the base/final `edgeRepros` captures.

## Implementation and scope

- `js/footprints.js`: campus-only projection from the six S8/S9 lower, upper and landing terraces. S2 and all other supporting terraces are excluded. Original requested endpoints and every projected sample must remain inside playerCollisionRing. Only a refused >1.2 m drop is eligible; an incoming-height solid contact still vetoes the helper.
- `js/main.js`: exactly two fallback lines change; zero-component attempts no longer prevent the campus helper. The original water, wall, drop, parapet, collision resolver, gravity and speed cap remain. Exactly 1,798 lines.
- Every projected move is checked at <=4 cm intervals so a running substep cannot skip an unsupported gap. Projection never increases the requested displacement and has a nonnegative dot product with it.
- No change to campus solids, shells, safe points, bake, geometry, camera, content, server or UI. KNOWLEDGE.md is append-only.
- Schema 6 retains all existing safety gates. The explicitly named NQCOLLIDE8 fallback policy adds independently source-bound ON-base/ON-head pairs; legacy strict ON/OFF comparison remains the default.

## Paired 200-seed A/B

Each cell uses the same seeds 1-200, 30 s deadline and production movement functions. Each complete ON/OFF matrix has 4,800 runs. Tier 1 and Tier 3 head runs are identical. All 1,600 S2 run objects (including ON/OFF, poses, times and stalls) match the pinned base exactly; `scoped-equivalence.json` records this check. A second comparison hashes position, vertical velocity, grounding, yaw and input at every frame: 536,402 frames per build across the same 1,600 S2 runs, with zero differences (`scoped-s2-frame-traces.json`). OFF remains diagnostic: it removes player solids but retains the movement/drop guards and the new helper. Release comparison is ON-head versus ON-pinned-base, as task 2(b) requires.

Noise rule: no more than 2 net completion losses out of 200 (1 percentage point) in any cell, and no one-sided exact paired sign-test evidence of a regression at alpha=0.05. Ties are excluded from the sign test; the per-cell wins/losses remain visible. At least one climb cell must gain >=20 completions with one-sided improvement p<0.05. These are real seed-specific tradeoffs, not measurement jitter. A nonsignificant result does not prove population equivalence or zero regressions; this is the finite-sample acceptance rule for option (b).

| Stair | Travel | Yaw | Base ON | Base OFF | Head ON | Head OFF | Wins | Losses | p(regression) | p(two-sided) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| S9 | up | fixed | 135 | 131 | 200 | 192 | 65 | 0 | 1 | 5.42e-20 |
| S9 | up | follow | 164 | 163 | 200 | 200 | 36 | 0 | 1 | 2.91e-11 |
| S9 | down | fixed | 139 | 139 | 143 | 142 | 4 | 0 | 1 | 0.125 |
| S9 | down | follow | 200 | 200 | 199 | 199 | 0 | 1 | 0.5 | 1 |
| S8 | up | fixed | 123 | 121 | 199 | 192 | 76 | 0 | 1 | 2.65e-23 |
| S8 | up | follow | 170 | 171 | 200 | 200 | 30 | 0 | 1 | 1.86e-09 |
| S8 | down | fixed | 137 | 140 | 139 | 143 | 2 | 0 | 1 | 0.5 |
| S8 | down | follow | 200 | 200 | 198 | 198 | 0 | 2 | 0.25 | 0.5 |
| S2 | up | fixed | 190 | 190 | 190 | 190 | 0 | 0 | 1 | 1 |
| S2 | up | follow | 200 | 200 | 200 | 200 | 0 | 0 | 1 | 1 |
| S2 | down | fixed | 196 | 195 | 196 | 195 | 0 | 0 | 1 | 1 |
| S2 | down | follow | 200 | 200 | 200 | 200 | 0 | 0 | 1 | 1 |

| Cell | Median/p95 seconds (completed runs) | Runs with >1 s stalls | Edge episodes | Wall episodes | Other/guard episodes | Head rescues |
| --- | --- | --- | --- | --- | --- | --- |
| S9/up/fixed | 4.62/9.93 -> 4.57/11.47 | 100 -> 43 | 457 -> 46 | 5 -> 5 | 10 -> 9 | 0 |
| S9/up/follow | 4.6/8.55 -> 4.57/8.78 | 67 -> 6 | 304 -> 5 | 0 -> 1 | 0 -> 0 | 0 |
| S9/down/fixed | 4.63/7.05 -> 4.63/6.02 | 77 -> 59 | 229 -> 275 | 0 -> 0 | 5 -> 27 | 0 |
| S9/down/follow | 4.7/9.33 -> 4.7/9.45 | 45 -> 6 | 47 -> 6 | 0 -> 0 | 0 -> 0 | 0 |
| S8/up/fixed | 4.8/11.65 -> 4.6/10.62 | 105 -> 31 | 479 -> 41 | 0 -> 0 | 7 -> 3 | 0 |
| S8/up/follow | 4.58/7.08 -> 4.55/8 | 53 -> 4 | 237 -> 4 | 0 -> 0 | 1 -> 0 | 0 |
| S8/down/fixed | 4.65/7.73 -> 4.57/5.97 | 88 -> 61 | 273 -> 240 | 0 -> 0 | 6 -> 28 | 0 |
| S8/down/follow | 4.67/9.6 -> 4.67/12.82 | 44 -> 2 | 52 -> 2 | 0 -> 0 | 0 -> 0 | 0 |
| S2/up/fixed | 4.63/8.95 -> 4.63/8.95 | 64 -> 64 | 118 -> 118 | 3 -> 3 | 1 -> 1 | 0 |
| S2/up/follow | 4.33/5.05 -> 4.33/5.05 | 7 -> 7 | 8 -> 8 | 0 -> 0 | 0 -> 0 | 0 |
| S2/down/fixed | 4.65/16.92 -> 4.65/16.92 | 59 -> 59 | 107 -> 107 | 0 -> 0 | 1 -> 1 | 0 |
| S2/down/follow | 4.32/4.98 -> 4.32/4.98 | 1 -> 1 | 1 -> 1 | 0 -> 0 | 0 -> 0 | 0 |

The final losing seeds are S9/down/follow 26 and S8/down/follow 166,167. All three keep moving without a >1 s stall but miss the 30 s completion threshold. Paired winning and losing seeds, with the complete before/after run objects, are recorded in `paired-seed-details.json`. No losing seed is discarded. S2 has no changed outcomes or traces in the final deterministic matrix. Evidence: `ab-base-200.json`, `ab-final-200.json`, `ab-final-t1-200.json`.

The option (b) acceptance rule concerns completion, not a guarantee that every time or stall metric improves. S9 fixed-camera descent has more separately counted edge episodes (229 -> 275), despite fewer stalled runs (77 -> 59). S8 mouse-look descent p95 among completed runs rises from 9.60 to 12.82 s. These remaining costs are visible in the table.

## Safety gates

```text
NQCOLLIDE3_AUDIT {"base": 119473, "branch": 119473, "removed": 0, "protectedRemoved": 0, "disconnected": 0, "geometryUnchanged": true, "safe": true, "failures": []}
```

- Stair lattice: 22,517 starts, 6,039,200 frames, 0 stuck, 0 tread locks, 0 rescued moves; pass=True.
- Authored drop pressure: 474 walking/running probes at 60 FPS, 0 failures. Veranda/camera/room-exit Node merge proof: True.
- The pressure census includes 96 S8/S9 flight-and-landing probes, 84 D7/D8 upper-veranda probes, 198 J1/J2 deck/platform probes, and the remaining authored room, D6, D9 and S2 edges. Both inner slots retain the production drop refusal.
- Second-floor real verandas are covered. The base has no authored third-floor veranda; a 10.18 m support fixture exercises the same production wall, water, drop and parapet guards without inventing geometry.
- Outside the campus ring the helper returns before calling a guard or changing position; skipping a zero-distance axis success cannot alter the endpoint. The three 320-frame outside-campus traces (street, raised deck/parapet, low slab) are byte-identical to the pinned base. Water BFS reaches all five named destinations on both builds.
- Extra 20 FPS running diagnostic: three S2 support drops (1.309 m) occur identically on base and head. Full traces match, and the new helper has zero calls/acceptances in the traced case. This pre-existing post-movement behavior is retained, not silently declared fixed (`drop-20fps*.json`, `drop-trace.json`). S8/S9 slot probes remain clear.

Required commands (each run has an outer timeout; test scratch is under the named NQCOLLIDE8 tmp directory):

```sh
timeout 600 node tools/qa/nqcampus/collision_natural_stairs.mjs --seeds 200 --base-proof E/ab-base-200.json --out E/ab-final-200.json --require-safe
HP_TIER=1 timeout 600 node tools/qa/nqcampus/collision_natural_stairs.mjs --seeds 200 --base-proof E/ab-base-200.json --out E/ab-final-t1-200.json --require-safe
timeout 600 node tools/qa/nqcampus/collision_stair_sweep.mjs --out E/stair-sweep.json --require-safe
HP_TIER=1 timeout 1200 node tools/qa/nqcampus/collision_audit.mjs --base-root E/base --out E/final-audit.json --frames --require-safe --capture-base E/browser-base --capture-branch E/browser-final --capture-stairs E/browser-stairs --natural-proof E/ab-final-t1-200.json --merge-proof E/merge-proof.json
timeout 300 node --test <file>
timeout 300 node --import ./tests/net/register.mjs --test <file>
TEST_TARGET_ROOT=E/base timeout 300 node --test tests/nqcollide8_edge_slide.test.mjs
TEST_TARGET_ROOT=E/base timeout 300 node --import ./tests/net/register.mjs --test tests/nqcollide8_edge_slide.test.mjs
node --input-type=module --check < <changed-js-or-mjs-file>
```

Required NQCOLLIDE3/4/6/7 test files pass individually in both modes. The new edge regression is 9/9 green on head and fails on base in both modes; the paired-proof regression is 2/2 green on head and fails on base in both modes. Full logs and the per-file direct-reference results are retained.

## Packaged browser results

The exact deployment dry-run uses HPW_NO_DEPLOY=1 and HPW_WRANGLER=/usr/bin/false. It builds the public package but returns 2 for the deliberately disabled login check; no upload occurs. Each capture verifies all 17 runtime seams against committed sources and served release transforms. The full public package contains 4,606 files / 1,369 MB.

The documentation commit changes no runtime bytes. Final-HEAD verification receipts are `final-package-equivalence.json` (all served files compared with the matrix package), `final-head-smoke/capture.json` (Chrome), `final-head-safari/capture.json`, `final-head-audit.json` and `final-head-tests.json`. The full matrices remain bound to the same runtime and asset bytes; `version.json` alone identifies the later documentation commit.

```sh
HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false timeout 1200 node tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run --out E/dist
HPW_NO_DEPLOY=1 timeout 5400 node tools/qa/gpulock.mjs run --timeout-sec 5100 -- node tools/qa/nqcampus/collision_capture.mjs --dist E/dist --out <capture-dir> --tier 3 --natural-only --natural-seeds 10 --parapets --tmp-root /Users/macstudio/hp-world-work/tmp/NQCOLLIDE8
# Touch: --tier 1 --phone. Base: --base 52eebdffc5a0eec4a7496607cb772627a83fb97c --dist E/dist-base.
# Walls/doors/poses: --tier 1 --tour --parapets --edge-repros; boundary: --boundary-only; lattice routes: --stairs-only; merge: --merge-only.
```

### PC fixed + mouse-look

| Cell | Seeds | Base finish | Head finish | All thresholds base -> head | Wins/losses | p(regression) | Max stall seconds | Head rescues |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| S1/down/fixed | 1 | 1 | 1 | 1 -> 1 | 0/0 | 1 | 0.000 -> 0.000 | 0 |
| S1/down/follow | 1 | 1 | 1 | 1 -> 1 | 0/0 | 1 | 0.000 -> 0.000 | 0 |
| S1/up/fixed | 1 | 1 | 1 | 1 -> 1 | 0/0 | 1 | 0.001 -> 0.001 | 0 |
| S1/up/follow | 1 | 1 | 1 | 1 -> 1 | 0/0 | 1 | 0.001 -> 0.000 | 0 |
| S2/down/fixed | 10 | 10 | 10 | 10 -> 10 | 0/0 | 1 | 0.462 -> 0.456 | 0 |
| S2/down/follow | 10 | 10 | 10 | 10 -> 10 | 0/0 | 1 | 0.266 -> 0.403 | 0 |
| S2/up/fixed | 10 | 9 | 9 | 9 -> 9 | 0/0 | 1 | 6.245 -> 5.778 | 0 |
| S2/up/follow | 10 | 10 | 10 | 10 -> 10 | 0/0 | 1 | 0.134 -> 0.134 | 0 |
| S6/down/fixed | 1 | 1 | 1 | 1 -> 1 | 0/0 | 1 | 0.001 -> 0.000 | 0 |
| S6/down/follow | 1 | 1 | 1 | 1 -> 1 | 0/0 | 1 | 0.001 -> 0.001 | 0 |
| S6/up/fixed | 1 | 1 | 1 | 1 -> 1 | 0/0 | 1 | 0.005 -> 0.038 | 0 |
| S6/up/follow | 1 | 1 | 1 | 1 -> 1 | 0/0 | 1 | 0.000 -> 0.000 | 0 |
| S7/down/fixed | 1 | 1 | 1 | 1 -> 1 | 0/0 | 1 | 0.001 -> 0.000 | 0 |
| S7/down/follow | 1 | 1 | 1 | 1 -> 1 | 0/0 | 1 | 0.001 -> 0.001 | 0 |
| S7/up/fixed | 1 | 1 | 1 | 1 -> 1 | 0/0 | 1 | 0.001 -> 0.000 | 0 |
| S7/up/follow | 1 | 1 | 1 | 1 -> 1 | 0/0 | 1 | 0.008 -> 0.000 | 0 |
| S8/down/fixed | 10 | 10 | 10 | 7 -> 10 | 0/0 | 1 | 14.145 -> 0.496 | 0 |
| S8/down/follow | 10 | 10 | 10 | 10 -> 10 | 0/0 | 1 | 0.264 -> 0.268 | 0 |
| S8/up/fixed | 10 | 6 | 10 | 5 -> 10 | 4/0 | 1 | 5.829 -> 0.349 | 0 |
| S8/up/follow | 10 | 9 | 10 | 9 -> 10 | 1/0 | 1 | 7.033 -> 0.403 | 0 |
| S9/down/fixed | 10 | 10 | 10 | 10 -> 10 | 0/0 | 1 | 0.423 -> 0.410 | 0 |
| S9/down/follow | 10 | 10 | 10 | 9 -> 9 | 0/0 | 1 | 1.469 -> 1.097 | 0 |
| S9/up/fixed | 10 | 6 | 10 | 4 -> 9 | 4/0 | 1 | 9.049 -> 1.044 | 0 |
| S9/up/follow | 10 | 8 | 10 | 8 -> 9 | 2/0 | 1 | 12.030 -> 1.333 | 0 |

Evidence: `browser-base-pc/capture.json`, `browser-final-pc-retry/capture.json`. Both capture sets use real browser events, with 0 / 0 page errors and 0 / 0 HTTP errors. These small wall-clock browser samples are distinct from the deterministic 200-seed release comparison.

### Touch joystick qaTier=1

| Cell | Seeds | Base finish | Head finish | All thresholds base -> head | Wins/losses | p(regression) | Max stall seconds | Head rescues |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| S1/down/fixed | 1 | 1 | 1 | 1 -> 1 | 0/0 | 1 | 0.085 -> 0.037 | 0 |
| S1/down/follow | 1 | 1 | 1 | 1 -> 1 | 0/0 | 1 | 0.001 -> 0.001 | 0 |
| S1/up/fixed | 1 | 1 | 1 | 1 -> 1 | 0/0 | 1 | 0.001 -> 0.038 | 0 |
| S1/up/follow | 1 | 1 | 1 | 1 -> 1 | 0/0 | 1 | 0.000 -> 0.001 | 0 |
| S2/down/fixed | 10 | 10 | 10 | 10 -> 10 | 0/0 | 1 | 0.298 -> 0.769 | 0 |
| S2/down/follow | 10 | 10 | 10 | 10 -> 10 | 0/0 | 1 | 0.337 -> 0.311 | 0 |
| S2/up/fixed | 10 | 10 | 10 | 10 -> 10 | 0/0 | 1 | 0.952 -> 0.572 | 0 |
| S2/up/follow | 10 | 10 | 10 | 10 -> 10 | 0/0 | 1 | 0.202 -> 0.200 | 0 |
| S6/down/fixed | 1 | 1 | 1 | 1 -> 1 | 0/0 | 1 | 0.038 -> 0.037 | 0 |
| S6/down/follow | 1 | 1 | 1 | 1 -> 1 | 0/0 | 1 | 0.002 -> 0.000 | 0 |
| S6/up/fixed | 1 | 1 | 1 | 1 -> 1 | 0/0 | 1 | 0.038 -> 0.038 | 0 |
| S6/up/follow | 1 | 1 | 1 | 1 -> 1 | 0/0 | 1 | 0.001 -> 0.000 | 0 |
| S7/down/fixed | 1 | 1 | 1 | 1 -> 1 | 0/0 | 1 | 0.037 -> 0.035 | 0 |
| S7/down/follow | 1 | 1 | 1 | 1 -> 1 | 0/0 | 1 | 0.001 -> 0.001 | 0 |
| S7/up/fixed | 1 | 1 | 1 | 1 -> 1 | 0/0 | 1 | 0.038 -> 0.038 | 0 |
| S7/up/follow | 1 | 1 | 1 | 1 -> 1 | 0/0 | 1 | 0.001 -> 0.001 | 0 |
| S8/down/fixed | 10 | 10 | 10 | 10 -> 10 | 0/0 | 1 | 0.268 -> 0.274 | 0 |
| S8/down/follow | 10 | 10 | 10 | 10 -> 10 | 0/0 | 1 | 0.247 -> 0.206 | 0 |
| S8/up/fixed | 10 | 9 | 10 | 8 -> 9 | 1/0 | 1 | 5.115 -> 1.173 | 0 |
| S8/up/follow | 10 | 9 | 10 | 8 -> 10 | 1/0 | 1 | 9.076 -> 0.001 | 0 |
| S9/down/fixed | 10 | 10 | 10 | 8 -> 10 | 0/0 | 1 | 4.635 -> 0.452 | 0 |
| S9/down/follow | 10 | 10 | 10 | 10 -> 10 | 0/0 | 1 | 0.333 -> 0.268 | 0 |
| S9/up/fixed | 10 | 9 | 10 | 8 -> 10 | 1/0 | 1 | 5.916 -> 0.309 | 0 |
| S9/up/follow | 10 | 10 | 10 | 7 -> 10 | 0/0 | 1 | 4.833 -> 0.143 | 0 |

Evidence: `browser-base-phone-retry/capture.json`, `browser-final-phone-retry/capture.json`. Both capture sets use real browser events, with 0 / 0 page errors and 0 / 0 HTTP errors. These small wall-clock browser samples are distinct from the deterministic 200-seed release comparison.

### S2 touch stability supplement

The rejected broad helper finished 8/10 versus base 10/10 in S2/up/fixed touch. A predeclared supplement fixed seeds 11-30: broad helper 19/20 versus base 20/20, combined 27/30 versus 30/30, three losses and p=.125. This repeated loss prompted removal of S2 from the helper. These trial receipts live under `wide-trial/`; they do not certify the final helper. The table here reruns the same original and supplementary seeds on the final S8/S9-only package. The loader changes only cell/seed selection, preserving the controller body. The protocol reason originally transposed the PC and touch baseline counts; `s2-noise-count-correction.json` records the correction from raw receipts without changing the seed plan.

| Sample | Seeds | Base finish | Head finish | Winning seeds | Losing seeds | p(regression) |
| --- | --- | --- | --- | --- | --- | --- |
| original | 10 | 10 | 10 | [] | [] | 1 |
| supplement | 20 | 20 | 18 | [] | [15, 19] | 0.25 |
| combined | 30 | 30 | 28 | [] | [15, 19] | 0.25 |

The final helper still has two losing supplementary seeds (15,19), despite the identical fixed-step S2 frame hashes. This browser controller uses wall-clock input and rendering intervals, so matching seeds do not produce identical input/dt streams. The 30-seed result is inconclusive at alpha=.05; it remains a limitation, not proof of population equivalence. The GO decision uses the declared 200-seed paired completion criterion plus the absence of a significant paired regression in the browser samples. Protocol, complete raw traces and analysis: `s2-noise-protocol.json`, `browser-s2-noise-base/capture.json`, `browser-s2-noise-head/capture.json`, `s2-noise-comparison.json`. Reproduce with `node --import ./E/s2_noise_register.mjs tools/qa/nqcampus/collision_capture.mjs --natural-only --phone --tier 1` inside the same timed gpulock command used for the full matrices.

### Walls, doors, slots and boot

Before/after screenshot pairs: `side-by-side/S9_edge.png`, `side-by-side/S9_turn.png`, `side-by-side/S8_turn.png`. Original frames and exact poses are retained in the base/final capture directories. The existing camera can occlude the avatar after movement; the input/position receipts establish the displacement independently.

| Pose | Held keys | Base / head movement (m) | Base / head final foot Y | Head rescues |
| --- | --- | --- | --- | --- |
| S9_edge | KeyS | 0.0000 / 2.0334 | 3.734167 / 4.065000 | 0 |
| S9_turn | KeyD | 0.0000 / 1.8875 | 4.237083 / 4.065000 | 0 |
| S8_turn | KeyA | 0.0000 / 1.8658 | 4.237083 / 4.065000 | 0 |

| Capture | Complete | Wall pushes | Rescue counter | Page errors | HTTP errors |
| --- | --- | --- | --- | --- | --- |
| browser-base | True | 12 | {'total': 0, 'invalidReproPlacements': 0, 'other': 0} | 0 | 0 |
| browser-final | True | 12 | {'total': 0, 'invalidReproPlacements': 0, 'other': 0} | 0 | 0 |
| browser-base/boundary | True | 0 | {'total': 0, 'invalidReproPlacements': 0, 'other': 0} | 0 | 0 |
| browser-final/boundary | True | 0 | {'total': 0, 'invalidReproPlacements': 0, 'other': 0} | 0 | 0 |
| browser-stairs | True | 0 | {'total': 0, 'invalidReproPlacements': 0, 'other': 0} | 0 | 0 |
| browser-merge-retry | True | 0 | {'total': 0, 'invalidReproPlacements': 0, 'other': 0} | 0 | 0 |

- safari-final: {"complete": true, "renderer": "Apple GPU", "pageErrors": [], "error": null}
- safari-base: {"complete": true, "renderer": "Apple GPU", "pageErrors": [], "error": null}

| Browser/diagnostic command | Exit | Seconds |
| --- | --- | --- |
| scoped-build | 2 | 75.39 |
| browser-final-pc-retry | 0 | 654.86 |
| browser-final-phone-retry | 0 | 726.34 |
| browser-final | 0 | 162.05 |
| browser-final-boundary | 0 | 58.26 |
| browser-stairs | 0 | 91.12 |
| browser-merge-retry | 0 | 299.48 |
| safari-final | 0 | 14.81 |
| diag-final | 0 | 12.35 |
| s2-noise-head | 0 | 177.45 |
| merge-proof | 0 | 1.16 |

- `diag-final.log`: full native diagnostic log retained
- `diag-base.log`: full native diagnostic log retained

City diagnostics: both commands exit 0, with 74 vehicles and 10 walkers; all wrong-side, off-road, wrong-way, building/road intrusion, overlap, outside-region, park-hit and underwater counters are zero. Invariant objects are identical: True. Both runs use tier 1 / ANGLE Metal (`city-diag-comparison.json`).


Short initial candidate natural attempts and the initial merge capture returned process timeout 124; a queued phone attempt also hit the GPU child-lock wait deadline. Incomplete attempts are retained separately and excluded from completed proof. Fresh natural retries use an explicit 5,100 s GPU command deadline; merge uses 1,100 s.

## Regression selection and base/environment classification

The broad pinned-base selector plan chose 816/2,173 files; the task explicitly forbids that broad 53-minute run and the full suite. The executed selector therefore receives the direct-reference test list plus the pinned --base. These selector receipts precede the final S8/S9-only narrowing; the final runtime is rechecked by the 212 direct-reference passes and 16 required final-head file/mode gates reported below. Required and direct-reference files also run individually in plain and preload modes. No full suite is run.

```sh
timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 52eebdffc5a0eec4a7496607cb772627a83fb97c --files-from E/direct-tests.txt --run
timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 52eebdffc5a0eec4a7496607cb772627a83fb97c --files tests/nqcollide8_edge_slide.test.mjs,tests/nqcollide8_paired_proof.test.mjs --test-timeout 120000 --run
```

`test-select.log`: `TEST_SELECT pass=2096 fail=20 files=194 ms=2105545 skip=22`
`test-select-new.log`: `TEST_SELECT pass=1016 fail=13 files=78 ms=625352 skip=18`

Direct-reference results: 250 file/mode results. Plain-only loader failures pass in preload mode on both trees. Raw exits, including harness timeouts, are retained below; classification uses the matching failing assertions rather than exit codes alone. Darwin skip lines remain base/env.

| File | Mode | Head exit | Base exit |
| --- | --- | --- | --- |
| tests/gfx_gbfxa_late.test.mjs | plain | 1 | 1 |
| tests/gfx_x0dfu_off.test.mjs | plain | 1 | 1 |
| tests/gfx_xb10ardy_street.test.mjs | plain | 1 | 1 |
| tests/gfx_xb2c_runtime.test.mjs | plain | 1 | 1 |
| tests/gfx_xb5b8_contract.test.mjs | plain | 1 | 1 |
| tests/net/gamehooks.test.mjs | plain | 1 | 1 |
| tests/pages/build_pages.test.mjs | plain | 1 | 124 |
| tests/pages/build_pages.test.mjs | preload | 124 | 124 |
| tests/v2/g15c_runtime.test.mjs | plain | 1 | 1 |
| tests/v2/g15d_movement.test.mjs | plain | 1 | 1 |
| tests/v2/g4b_isolation.test.mjs | plain | 1 | 1 |
| tests/v2/g4c_isolation.test.mjs | plain | 1 | 1 |
| tests/v2/g5b_integration.test.mjs | plain | 1 | 1 |
| tests/v2/g5b_integration.test.mjs | preload | 1 | 1 |
| tests/v2/g5d_acceptance.test.mjs | plain | 1 | 1 |
| tests/v2/g5f_isolation.test.mjs | plain | 1 | 1 |
| tests/v2/i1e_activation.test.mjs | plain | 1 | 1 |
| tests/v2/i1e_activation.test.mjs | preload | 1 | 1 |
| tests/v2/nx25_transport_ports.test.mjs | plain | 1 | 1 |
| tests/net/emote_anim.test.mjs | plain | 1 | 1 |
| tests/net/story3_schedule.test.mjs | plain | 1 | 1 |
| tests/net/vehicles_feel.test.mjs | plain | 1 | 1 |

Selector failure classification:

| File | Classification and evidence |
| --- | --- |
| tests/e10_hermetic_census.test.mjs | base/env: identical six ungated NQLOW1/NQTAIL1 inputs; e10-base.log / e10-head.log |
| tests/nqo/nqoc_build.test.mjs | base/env: identical remoteSoleMatrices ReferenceError |
| tests/nx20_hermetic_inputs.test.mjs | base/env: identical E10 census and G5b fixture assertions |
| tests/nx86_mackit_negative_fixture.test.mjs | base/env: identical missing Linux prctl symbol |
| tests/v2/g5b_integration.test.mjs | base/env: identical legacy geometry/constant fixture diff |
| tests/v2/nx07_migration_scope.test.mjs | base/env: identical two Linux supervisor refusals; base dependency link restored for the independent third case |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | base/env: identical startup deadline plus Linux supervisor refusals |
| tests/v2/i1e_activation.test.mjs | base/env: both modes reproduce the identical ENOENT /proc failure on base/head; 10 pass / 1 fail in each file |
| tests/pages/build_pages.test.mjs | base/env: identical assets/art/cde/D_portrait_man_ga.webp size pin, 10650 != 42648; isolated base reproduction exits 1 in 62 s (pages-base-pin.log) |
| tests/nqcollide7_natural_stairs.test.mjs | resolved: mandated old-behavior oracle update; both modes green and focused selector green |
| tests/entry1_name_layout.test.mjs | base/env: serialized real headless Chrome in both modes fails identically at the captcha locator on line 91; entry-layout-*-base.log versus entry-layout-*.log |

The final narrowed runtime passes all 212 previously passing direct-reference file/mode checks outside the required 16-mode final-head gate (`scoped-direct-results.json`); previously matched base/environment failures are retained with their base reproductions instead of repeating the Linux-only failures. Required NQ files run again on the final documentation HEAD. Full matching base/head logs are in `selector-base/`, with extracted names/errors in `selector-base-comparison.json`. The base NX07 rerun with the same server dependencies is `selector-base/nx07-base-with-server-deps.log`. No fixture failure was repaired by changing unrelated product code.

The I1e fixtures required cleanup after their Linux-only failure. Every manually signalled PID had a fresh ancestry chain to this session and a verified worktree cwd (`selector-owned-fixture-cleanup.json`, `direct-i1e-owned-cleanup.json`). An isolated base retry briefly left an orphan whose ancestry no longer reached this shell; it was not signalled and was absent at the later recheck (`i1e-base-orphan.json`). No unrelated process or GPU lock was touched.

## Exact native command receipts

All commands run from the NQCOLLIDE8 worktree. Queue JSON files retain each exit code and duration; logs use the corresponding capture name. The initial incomplete attempts remain in the evidence but are not substituted for complete captures.

```sh
timeout 5400 node tools/qa/gpulock.mjs run --timeout-sec 5100 -- node tools/qa/nqcampus/collision_capture.mjs --base 52eebdffc5a0eec4a7496607cb772627a83fb97c --dist E/dist-base --out E/browser-base-pc --tier 3 --natural-only --natural-seeds 10 --parapets --tmp-root /Users/macstudio/hp-world-work/tmp/NQCOLLIDE8
timeout 5400 node tools/qa/gpulock.mjs run -- node tools/qa/nqcampus/collision_capture.mjs --out E/browser-base --tmp-root /Users/macstudio/hp-world-work/tmp/NQCOLLIDE8 --base 52eebdffc5a0eec4a7496607cb772627a83fb97c --dist E/dist-base --tier 1 --tour --parapets --edge-repros
timeout 5400 node tools/qa/gpulock.mjs run -- node tools/qa/nqcampus/collision_capture.mjs --out E/browser-base/boundary --tmp-root /Users/macstudio/hp-world-work/tmp/NQCOLLIDE8 --base 52eebdffc5a0eec4a7496607cb772627a83fb97c --dist E/dist-base --tier 1 --boundary-only
timeout 5400 node tools/qa/gpulock.mjs run --timeout-sec 5100 -- node tools/qa/nqcampus/collision_capture.mjs --base 52eebdffc5a0eec4a7496607cb772627a83fb97c --dist E/dist-base --out E/browser-base-phone-retry --tier 1 --phone --natural-only --natural-seeds 10 --parapets --tmp-root /Users/macstudio/hp-world-work/tmp/NQCOLLIDE8
timeout 5400 node tools/qa/gpulock.mjs run --timeout-sec 5100 -- node E/safari_boot.mjs E/dist-base E/safari-base
timeout 5400 node tools/qa/gpulock.mjs run --timeout-sec 5100 -- node E/run_diag.mjs E/dist-base E/base-git
timeout 900 node tools/qa/gpulock.mjs run --timeout-sec 800 -- node --test tests/entry1_name_layout.test.mjs
timeout 900 node tools/qa/gpulock.mjs run --timeout-sec 800 -- node --import ./tests/net/register.mjs --test tests/entry1_name_layout.test.mjs
timeout 600 node tools/qa/nqcampus/collision_natural_stairs.mjs --seeds 200 --base-proof E/ab-base-200.json --out E/ab-final-200.json --require-safe
timeout 600 node tools/qa/nqcampus/collision_natural_stairs.mjs --seeds 200 --base-proof E/ab-base-200.json --out E/ab-final-t1-200.json --require-safe
timeout 600 node tools/qa/nqcampus/collision_stair_sweep.mjs --out E/stair-sweep.json --require-safe
timeout 300 node E/scoped_safety.mjs
timeout 5400 node tools/qa/gpulock.mjs run --timeout-sec 5100 -- node tools/qa/nqcampus/collision_capture.mjs --dist E/dist --out E/browser-final-pc-retry --tmp-root /Users/macstudio/hp-world-work/tmp/NQCOLLIDE8 --tier 3 --natural-only --natural-seeds 10 --parapets
timeout 5400 node tools/qa/gpulock.mjs run --timeout-sec 5100 -- node tools/qa/nqcampus/collision_capture.mjs --dist E/dist --out E/browser-final-phone-retry --tmp-root /Users/macstudio/hp-world-work/tmp/NQCOLLIDE8 --tier 1 --phone --natural-only --natural-seeds 10 --parapets
timeout 5400 node tools/qa/gpulock.mjs run --timeout-sec 5100 -- node tools/qa/nqcampus/collision_capture.mjs --dist E/dist --out E/browser-final --tmp-root /Users/macstudio/hp-world-work/tmp/NQCOLLIDE8 --tier 1 --tour --parapets --edge-repros
timeout 5400 node tools/qa/gpulock.mjs run --timeout-sec 5100 -- node tools/qa/nqcampus/collision_capture.mjs --dist E/dist --out E/browser-final/boundary --tmp-root /Users/macstudio/hp-world-work/tmp/NQCOLLIDE8 --tier 1 --boundary-only
timeout 5400 node tools/qa/gpulock.mjs run --timeout-sec 5100 -- node tools/qa/nqcampus/collision_capture.mjs --dist E/dist --out E/browser-stairs --tmp-root /Users/macstudio/hp-world-work/tmp/NQCOLLIDE8 --tier 1 --stairs-only --parapets
timeout 5400 node tools/qa/gpulock.mjs run --timeout-sec 5100 -- node tools/qa/nqcampus/collision_capture.mjs --dist E/dist --out E/browser-merge-retry --tmp-root /Users/macstudio/hp-world-work/tmp/NQCOLLIDE8 --tier 1 --merge-only
timeout 600 node tools/qa/gpulock.mjs run --timeout-sec 550 -- node E/safari_boot.mjs E/dist E/safari-final
timeout 600 node tools/qa/gpulock.mjs run --timeout-sec 550 -- node E/run_diag.mjs E/dist .
timeout 1200 node tools/qa/gpulock.mjs run --timeout-sec 1100 -- node --import ./E/s2_noise_register.mjs tools/qa/nqcampus/collision_capture.mjs --dist E/dist --out E/browser-s2-noise-head --tier 1 --phone --natural-only --tmp-root /Users/macstudio/hp-world-work/tmp/NQCOLLIDE8
timeout 300 node tools/qa/nqcampus/collision_merge_checks.mjs --out E/merge-proof.json --capture E/browser-merge-retry/capture.json
timeout 1200 node tools/qa/nqcampus/collision_audit.mjs --base-root E/base --out E/final-audit.json --frames --require-safe --capture-base E/browser-base --capture-branch E/browser-final --capture-stairs E/browser-stairs --natural-proof E/ab-final-t1-200.json --merge-proof E/merge-proof.json
timeout 30 python3 E/analyze_s2_noise.py
timeout 120 swift E/compare_shots.swift
```

Base entry-layout comparisons run with cwd `E/base-git`; exact commands and results are in `entry-base-results.json`. Final-HEAD build/boot/audit commands and the per-file test commands are recorded in `final-head-results.json` and `final-head-tests.json`.

## Test oracles updated

- `tests/nqcollide7_natural_stairs.test.mjs:90`: before `assert.equal(moved(true), moved(false))` for every stair; after the same equality for S2, and `assert.ok(moved(true)>.5 && moved(false)>.5)` for S8/S9. Task 2(b) explicitly requires useful guarded fallback movement. ON/OFF endpoints may differ at real solids; the preceding actual CLIFF refusal is retained. Line 89 records the decision, and the title identifies the new behavior. No unrelated assertions change.

## Incidental

None. No census/count fixture edits or hash re-pins are needed. No evidence directory is committed.

## Human spot-checks

- Hold the natural climb key at the S9 inner tread edge, then repeat both flights using fixed camera and mouse-look.
- Descend S8/S9 with early U-turn corner cuts. The remaining fixed-camera steering loop is expected under option (b); changing the held direction still resolves it.
- Check an actual touch device and Safari, and repeat wall/door/veranda pressure after sibling hotfixes are merged.
- The pre-existing S2 20 FPS running support drop remains a separate issue; this patch never activates in the demonstrated trace.

STATUS: GO
