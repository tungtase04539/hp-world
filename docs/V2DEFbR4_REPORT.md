# V2DEFbR4 — pin device identity; rerun gates

V2DEFbR4_FIX: IDENTITY P HARNESS F

STATUS: NO-GO: NEW_CONTRACT_TEST_OUTSIDE_WRITE_SET: tests/v2/nx150_solo_help.test.mjs; G1; G2; COST_T1; COST_T3; SERVER; A3_CAPTURE_EXIT_OR_MISSING; HARNESS_INCOMPLETE

BASE: `9026611b737af0f07e4dbb71a7f91795c9ff3b6f`. Fixed code H: `69f851e9ea5e207a666435959c4a51d24315c56b`. Branch: `mac/V2DEFbR4`. ASSETS_SHA: `0120be106238e95d8db230ce960061a1defa15ec`. V2_DEFAULT remains **false**. FLIP was an uncommitted detached H worktree with only the flag/default-assertion one-line edits.

Generated UTC: 2026-11-14T04:29:49.626547+00:00. Host: native Apple Silicon macOS arm64. Chromium: `157.0.8103.51`. Capture mode: SwiftShader CPU; tier is observed `__hp.tier`, GPU is observed `__hp.gpu`. Touch is not used as a tier proxy. No native GPU, iOS, release or owner-approval claim.

The old device NPC account followed HUD registration until goOnline. The fix caches the first nullish-fallback HUD ID per game in a WeakMap. HUD changes create zero generations; server authority still uses its economy identity; device identity returns unchanged after a declared-server round trip. No persistence, migration, eager import effects or boot.js changes.

V2FIX4 now checks client/adapters/goals/phone continuity. NX146/148 pair legacy v2=0 HUD loss with enabled-device continuity; NX150 covers readiness/content/snapshot/active continuity and declared-authority loss. A seeded real receipt survives frame/current/immediate-join and held-preflight paths without a duplicate grant. Invalid initial IDs and terminal authority/abort/dispose callbacks remain rejected.

The harness regressions pass, but its full capture qualification is incomplete and HARNESS is F. The capture wrapper uses unchanged setupView/measure for every matrix branch. Its 90-second deadline includes setup and real paused steps/renders, pumpAssetUploads(8), measured-camera horizon updates and async drains. Landmark, asset and LOD queues must be empty/error-free; horizon must match BASE enabled policy. Three identical rendered signatures span at least one second, followed by an identical final signature. Only UNSETTLED permits one retry; both attempts are retained.

GL hooks record distinct program keys actually used by main/shadow/post draws, including instancing; cached unused keys remain separate. Material/subsystem/LOD/pass attribution is retained. Every hook is restored in finally. T0 exports/removes hooks, records Runtime pre-heap, awaits HeapProfiler.enable and collectGarbage acknowledgement, records Runtime post-heap, then verifies residency/geometry/cache without rendering, before owner traversal/screenshots. Missing acknowledgement, failed/nonfinite measurements fail closed. Each ON-OFF pair has the inclusive 64 MiB limit, without noise/averaging/best retry.

**Inputs and contracts**

The named MAC_ATTACH files were read-only; input SHA256/bytes are in provenance.json. R3 runner bytes were checked against its attached manifest before repointing; runner_origin.json records each source hash. No evidence archive was extracted. R4 adaptations and frozen hashes are in adapt_r4.py, finish_drivers.py, prepare_capture_final.py and runner_manifest.json. Scratch stayed in the named output directory; production edits stayed in the WRITE_SET.

| Required merge | SHA | Ancestor of pinned BASE |
| --- | --- | --- |
| V2FIX1 | `d50043ab5e4e422eaeaf0c7d8864c3e6ef3b79c6` | PASS |
| V2FIX1FU | `c92e86fd7eeab5e9b87a1288ab6ae17398008309` | PASS |
| V2FIX2F | `0d5cc9565161c0d9f3466eb5f6c970e4f1dd5025` | PASS |
| V2FIX4 | `a796791254bd164a56a683308ad73c3460a183ad` | PASS |

Source contracts: 20/20. Attached V2DEFbR3 REDO decision: PASS. Source/ancestry were checked on BASE; final_gate.log was never read or synthesized. Protected byte hashes and Provides are in protected_provides.json. All four code exports are present; the requested IDENTITY P / HARNESS P report goal is unmet because full harness qualification failed, so this report truthfully records HARNESS F. Assets archive exit=0 (1.5 GiB extracted under OUT/assets).

**Static proof**

BASE: PASS; reader lines=36, URL-literal hits=6, parser bypasses=0, buildFlag writers=0. Full file:line classifications are in static_proof_base.json.
H: PASS; reader lines=36, URL-literal hits=6, parser bypasses=0, buildFlag writers=0. Full file:line classifications are in static_proof_head.json.

**Tests and counterfactual**

| Run | Exit | Pass / fail / skip |
| --- | --- | --- |
| base_red_preload | 1 | 3 / 6 / 0 |
| base_red_plain | 1 | 3 / 6 / 0 |
| identity_preload | 0 | 9 / 0 / 0 |
| identity_plain | 0 | 9 / 0 / 0 |
| new_preload | 0 | 38 / 0 / 0 |
| new_plain | 0 | 38 / 0 / 0 |
| a7_head | 0 | 797 / 0 / 0 |
| a7_flip | 0 | 797 / 0 / 0 |

BASE-red overlaid only the new identity test and changed registration fixture. Plain/preloaded argv are identical to H. Both BASE exits are 1 at guest-x versus solo equality; no import/syntax/timeout/skip/default-flip red was accepted. BASE production hashes and full production diff stayed unchanged; base_red_overlay.json retains hashes and porcelain. H/FLIP use the complete merge/changed regression list in tests.txt with test_file_hashes.json; only the flag-default assertion differs.

SELECTOR_FULL_SKIPPED: fixture reach exceeded 40 consumers. The unchanged selector exports recomputed per-file reach/modesOf plus stemOf/stemHits, changed tests and tests.txt union; no consumer was discarded. Final selection equals the original run (584 selected; one Darwin quarantine, 583 run files). The report-only final diff addition has identical quarantine/run sets. loadSerial, Mac slot lease/env/finally, fixed-port exclusivity, concurrency=1 and skip reporting were preserved. No full suite or full v2 glob ran.

`TEST_SELECT pass=6984 fail=32 files=583 ms=4031544 skip=17`

Selector exit: 1. Base/env comparisons: 31; new/unproved: 1. Exact TAP/normalized error comparisons are in selector_base_comparison.json; BASE proofs preserve source bytes and the same installed dependency realpaths. Existing selected browser cases ran headless before capture launch; see regression_browser_candidates.json and capture_schedule.json.

| New or unproved selected failure | Meaning |
| --- | --- |
| `tests/v2/nx150_solo_help.test.mjs` — NX150 account A/B isolation and terminal disposed callbacks, including immediately before a write | NEW_CONTRACT_TEST_OUTSIDE_WRITE_SET; BASE evidence: see BASE TAP / passing NX150 case |

The NX150 enabled-device HUD-loss assertion in nx150_solo_help.test.mjs is outside the explicit WRITE_SET. It passes on BASE and fails with the required pinned identity. It was retained and reported as a blocker; no test-specific runtime exception or unauthorized file edit was introduced. Existing I1e Linux /proc cleanup left two infinite-loop fixture trees; only four exact session-owned PIDs were terminated after fresh ancestry and owned-cwd checks. Audit/evidence: owned_cleanup*.json. An empty prelaunch controller was also stopped after fresh ancestry/cwd checks so completed browser groups could be followed by captures alongside the remaining Node-only server regression; pending_controller_stop.json retains that proof. No unrelated process, port or temporary file was touched.

**Fresh matrix and gates**

Boots complete: 16/24. H default x3/on x3 plus FLIP default x1/off x1 for each T0/T1/T3; six R3 fixed views, same order, viewport 640x360/DPR1, seed 314159 and native gameplay entry. Capture jobs/argv/exits: capture_schedule.json and runner_commands.jsonl. Retried unsettled attempts: 0. Capture exit/coverage validation: `{'allBootsValid': False, 'G1': False, 'G2': False, 'tiers': {'0': {'G1': True, 'G2': True, 'cost': True}, '1': {'G1': False, 'G2': True, 'cost': False}, '3': {'G1': False, 'G2': False, 'cost': False}}, 'boots': [{'name': 'HEAD_T0_default_r1', 'exit': 0, 'completed': True, 'viewCount': 6, 'viewCoverage': True, 'tierGpuObserved': True, 'settledTraceCoverage': True, 'valid': True}, {'name': 'HEAD_T0_default_r2', 'exit': 0, 'completed': True, 'viewCount': 6, 'viewCoverage': True, 'tierGpuObserved': True, 'settledTraceCoverage': True, 'valid': True}, {'name': 'HEAD_T0_default_r3', 'exit': 0, 'completed': True, 'viewCount': 6, 'viewCoverage': True, 'tierGpuObserved': True, 'settledTraceCoverage': True, 'valid': True}, {'name': 'HEAD_T0_on_r1', 'exit': 0, 'completed': True, 'viewCount': 6, 'viewCoverage': True, 'tierGpuObserved': True, 'settledTraceCoverage': True, 'valid': True}, {'name': 'HEAD_T0_on_r2', 'exit': 0, 'completed': True, 'viewCount': 6, 'viewCoverage': True, 'tierGpuObserved': True, 'settledTraceCoverage': True, 'valid': True}, {'name': 'HEAD_T0_on_r3', 'exit': 0, 'completed': True, 'viewCount': 6, 'viewCoverage': True, 'tierGpuObserved': True, 'settledTraceCoverage': True, 'valid': True}, {'name': 'FLIP_T0_default', 'exit': 0, 'completed': True, 'viewCount': 6, 'viewCoverage': True, 'tierGpuObserved': True, 'settledTraceCoverage': True, 'valid': True}, {'name': 'FLIP_T0_off', 'exit': 0, 'completed': True, 'viewCount': 6, 'viewCoverage': True, 'tierGpuObserved': True, 'settledTraceCoverage': True, 'valid': True}, {'name': 'HEAD_T1_default_r1', 'exit': 124, 'completed': True, 'viewCount': 6, 'viewCoverage': True, 'tierGpuObserved': True, 'settledTraceCoverage': True, 'valid': False}, {'name': 'HEAD_T1_default_r2', 'exit': 0, 'completed': True, 'viewCount': 6, 'viewCoverage': True, 'tierGpuObserved': True, 'settledTraceCoverage': True, 'valid': True}, {'name': 'HEAD_T1_default_r3', 'exit': 124, 'completed': True, 'viewCount': 6, 'viewCoverage': True, 'tierGpuObserved': True, 'settledTraceCoverage': True, 'valid': False}, {'name': 'HEAD_T1_on_r1', 'exit': 0, 'completed': True, 'viewCount': 6, 'viewCoverage': True, 'tierGpuObserved': True, 'settledTraceCoverage': True, 'valid': True}, {'name': 'HEAD_T1_on_r2', 'exit': 0, 'completed': True, 'viewCount': 6, 'viewCoverage': True, 'tierGpuObserved': True, 'settledTraceCoverage': True, 'valid': True}, {'name': 'HEAD_T1_on_r3', 'exit': 0, 'completed': True, 'viewCount': 6, 'viewCoverage': True, 'tierGpuObserved': True, 'settledTraceCoverage': True, 'valid': True}, {'name': 'FLIP_T1_default', 'exit': 0, 'completed': True, 'viewCount': 6, 'viewCoverage': True, 'tierGpuObserved': True, 'settledTraceCoverage': True, 'valid': True}, {'name': 'FLIP_T1_off', 'exit': 0, 'completed': True, 'viewCount': 6, 'viewCoverage': True, 'tierGpuObserved': True, 'settledTraceCoverage': True, 'valid': True}, {'name': 'HEAD_T3_default_r1', 'exit': None, 'completed': False, 'viewCount': 5, 'viewCoverage': False, 'tierGpuObserved': True, 'settledTraceCoverage': False, 'valid': False}, {'name': 'HEAD_T3_default_r2', 'exit': 1, 'completed': False, 'viewCount': 5, 'viewCoverage': False, 'tierGpuObserved': True, 'settledTraceCoverage': False, 'valid': False}, {'name': 'HEAD_T3_default_r3', 'exit': None, 'completed': False, 'viewCount': 0, 'viewCoverage': False, 'tierGpuObserved': False, 'settledTraceCoverage': False, 'valid': False}, {'name': 'HEAD_T3_on_r1', 'exit': None, 'completed': False, 'viewCount': 0, 'viewCoverage': False, 'tierGpuObserved': False, 'settledTraceCoverage': False, 'valid': False}, {'name': 'HEAD_T3_on_r2', 'exit': None, 'completed': False, 'viewCount': 0, 'viewCoverage': False, 'tierGpuObserved': False, 'settledTraceCoverage': False, 'valid': False}, {'name': 'HEAD_T3_on_r3', 'exit': None, 'completed': False, 'viewCount': 0, 'viewCoverage': False, 'tierGpuObserved': False, 'settledTraceCoverage': False, 'valid': False}, {'name': 'FLIP_T3_default', 'exit': None, 'completed': False, 'viewCount': 0, 'viewCoverage': False, 'tierGpuObserved': False, 'settledTraceCoverage': False, 'valid': False}, {'name': 'FLIP_T3_off', 'exit': None, 'completed': False, 'viewCount': 0, 'viewCoverage': False, 'tierGpuObserved': False, 'settledTraceCoverage': False, 'valid': False}], 'policy': 'A completed view file never waives a missing/nonzero/timeout child exit. No failed boot/control is accepted into a gate.'}`. Completed view records do not waive a nonzero/timeout child exit; invalid/missing controls cannot qualify an envelope or paired cost.

| Boot | Tier / GPU | ms | Views | Page / console errors | Complete |
| --- | --- | ---: | ---: | --- | --- |
| FLIP_T0_default | 0 / ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 21383 | 6 | 0 / 0 | PASS |
| FLIP_T0_off | 0 / ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 21866 | 6 | 0 / 0 | PASS |
| FLIP_T1_default | 1 / ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 19936 | 6 | 0 / 0 | PASS |
| FLIP_T1_off | 1 / ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 20018 | 6 | 0 / 0 | PASS |
| HEAD_T0_default_r1 | 0 / ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 21465 | 6 | 0 / 0 | PASS |
| HEAD_T0_default_r2 | 0 / ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 21501 | 6 | 0 / 0 | PASS |
| HEAD_T0_default_r3 | 0 / ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 22571 | 6 | 0 / 0 | PASS |
| HEAD_T0_on_r1 | 0 / ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 22755 | 6 | 0 / 0 | PASS |
| HEAD_T0_on_r2 | 0 / ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 21124 | 6 | 0 / 0 | PASS |
| HEAD_T0_on_r3 | 0 / ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 21523 | 6 | 0 / 0 | PASS |
| HEAD_T1_default_r1 | 1 / ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 21065 | 6 | 0 / 0 | PASS |
| HEAD_T1_default_r2 | 1 / ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 21152 | 6 | 0 / 0 | PASS |
| HEAD_T1_default_r3 | 1 / ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 20320 | 6 | 0 / 0 | PASS |
| HEAD_T1_on_r1 | 1 / ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 19700 | 6 | 0 / 0 | PASS |
| HEAD_T1_on_r2 | 1 / ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 19759 | 6 | 0 / 0 | PASS |
| HEAD_T1_on_r3 | 1 / ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 19852 | 6 | 0 / 0 | PASS |
| HEAD_T3_default_r1 | 3 / ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 44284 | 5 | 0 / 0 | FAIL |
| HEAD_T3_default_r2 | 3 / ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 44302 | 5 | 0 / 0 | FAIL |

| Gate / tier | Result | Failed view metrics | Requests |
| --- | --- | --- | --- |
| G1 / T0 | PASS | none | PASS |
| G2 / T0 | FAIL | none | FAIL |
| G1 / T1 | FAIL | invalid capture exit/coverage | PASS |
| G2 / T1 | FAIL | pano_014_h180:callsTotal, pano_014_h180:callsMain | PASS |
| G1 / T3 | FAIL | missing rows | FAIL |
| G2 / T3 | FAIL | missing rows | FAIL |

G1/G2 use per-view [min-d,max+d], d=max(range,1% median,2 counts). Request METHOD+path+search multisets preserve duplicates. Only the R3 fixed exclusions or explicitly witnessed same-variant repeat differences are removed; icons.svg is not exempt. State/features/apps, new page/console errors, every bound and exclusion witness pair remain in gates.json; images are informational.

| Tier / view | Δ calls total / main | Δ triangles / limit | Used programs ON / OFF / delta budget | Δ post-GC heap B | Horizon Δ | Result |
| --- | --- | --- | --- | ---: | ---: | --- |
| T0 / cam_spawn | 5 / 5 | 316 / 71,744.16 | 64 / 61 / 4 | 32886944 | 0 | PASS |
| T0 / pano_001_h270 | 5 / 5 | 336 / 62,308.56 | 46 / 43 / 4 | 32969724 | 0 | PASS |
| T0 / pano_014_h180 | -6 / -6 | 236 / 68,230.38 | 59 / 58 / 4 | 32919592 | 0 | PASS |
| T0 / cam_high_lake | 1 / 1 | 116 / 57,416.34 | 38 / 36 / 4 | 32902744 | 0 | PASS |
| T0 / cam_street_low | 1 / 1 | 766 / 63,594.06 | 39 / 36 / 4 | 32961200 | 0 | PASS |
| T0 / game_6 | 1 / 1 | 128 / 71,716.08 | 50 / 48 / 4 | 33271936 | 0 | PASS |
| T1 / cam_spawn | 8 / 8 | 996 / 73,817.58 | 66 / 62 / 6 | n/a | 0 | PASS |
| T1 / pano_001_h270 | 9 / 9 | 1671 / 69,046.20 | 51 / 46 / 6 | n/a | 0 | PASS |
| T1 / pano_014_h180 | 10 / 10 | 926 / 95,612.64 | 61 / 59 / 6 | n/a | 0 | PASS |
| T1 / cam_high_lake | 3 / 3 | 796 / 65,337.72 | 41 / 38 / 6 | n/a | 0 | PASS |
| T1 / cam_street_low | 1 / 1 | 106 / 70,302.42 | 41 / 39 / 6 | n/a | 0 | PASS |
| T1 / game_6 | 1 / 1 | 268 / 71,814.48 | 50 / 48 / 6 | n/a | 0 | PASS |

Calls limits are 10+d, triangle limit is 5% of paired OFF+d, with d from H default repeats. Each evaluate programsOverBase row is required (T0/T1/T3 limits 4/6/12); evaluate ON and OFF rows and request/transfer/body/content-byte/boot deltas are retained in v2_cost.json. Programs are per-view used-key unions, cached count/keys remain in each boot. T0 heap limit is 67,108,864 B per pair; heap_gc.json records every pre/post byte count, method/ack/time/tier/GPU/signature result. No memory fallback or noise allowance was used.

Observed blockers: G2 T0 request multiset GET /assets/v2/d2-icons.svg is 3 in H on controls versus 1 in FLIP default; it is not exempted. G2 T1 pano_014_h180 records 652 calls total/main against an upper bound of 650.43 (controls 644/643/643, d=6.43). T1 default controls r1/r3 timed out after complete view records, and T3 coverage is incomplete. Server FLIP unreachable cannot click native Start while H control enters; off-server T3 reached the server deadline. Minimal next fixes: keep SVG loading deterministic, align settled view draw residency before fresh repeats, repair capture-child shutdown, and repair/qualify the native unreachable entry before a fresh frozen run. No failed attempt was erased.

Attribution: v2_draw_attribution.json retains actual main/shadow/post raw draw sets, instancing, owning materials/subsystems/LOD, unchanged measure attribution and on/off resource deltas. Unresolved program handles fail. Geometry-byte estimates and GC usage are retained for heap allocation diagnosis; an unresolved allocation owner is not guessed. No purge, forced LOD/quality change, noise subtraction or subsystem omission was used.

**Server, progress and public gates**

| Server mode | Tier | Identity before / pre-join / after | Start / NPC dispose | Walk | Result |
| --- | --- | --- | --- | --- | --- |
| online-v2 | 0 | solo / solo / solo | 1 / 0 | 2.10 m | PASS |
| solo | 0 | solo / solo / solo | 1 / 0 | 2.25 m | PASS |
| online-off | 0 | solo / solo / solo | 1 / 0 | 2.40 m | PASS |
| unreachable | None | solo / missing / missing | missing / missing | missing m | FAIL |
| unreachable_HEAD | 0 | solo / solo / solo | 0 / 0 | 2.25 m | PASS |
| online-off_T3 | None | solo / solo / solo | 1 / missing | 0.23 m | FAIL |

All six no-v2-param modes/control use only ephemeral loopback PGlite fixtures; server.json, per-mode result.json and PNGs retain apps, unavailable behavior, errors, native movement and device/public binding. No auth/recovery capture. Origin is pressed once; no session_unavailable or NPC pool disposal is accepted. Only exact port-9 errors also witnessed by H and the shared H/FLIP unreachable walk failure are allowed. Off-server failure blocks GO.

Progress: PASS. Seed SHA256 `a198cabe3b12400af8213414a5863b4d42fa67663bb5bfb0aab4255d30565c76`. L0/L1/L2 hashes: `{'L0': '46f368c69217605c62b35d23df6b4252439a0bd6b5e0870822082513083b3ed8', 'L1': '46f368c69217605c62b35d23df6b4252439a0bd6b5e0870822082513083b3ed8', 'L2': '46f368c69217605c62b35d23df6b4252439a0bd6b5e0870822082513083b3ed8'}`. Quan otherFieldsKept=True, walletMatch=True, allowedCreation=True; additive v2 keys=True. Raw saves, exact R3 normalization/control-noise witnesses and every changed key/field remain in progress.json.

G4 public phocang: PASS. Baseline plan source-text diagnostics are retained in public_plan.json (the selected build guards fail identically on BASE); no checker was edited. Plan, local full/lite GLBs, filtered 404s and same unfiltered state/readiness witnesses remain in public.json/public_plan.json. Boots: `[{'tier': 1, 'completed': True, 'filter404s': [], 'stateEqual': True, 'readyEqual': True, 'unfilteredWitnessComplete': True}, {'tier': 0, 'completed': True, 'filter404s': [], 'stateEqual': True, 'readyEqual': True, 'unfilteredWitnessComplete': True}]`.

**Acceptance and scope**

| Item | Result | Command / evidence |
| --- | --- | --- |
| A0 | PASS | requires.json, provenance.json; pinned BASE, contracts/ancestry, assets cat-file/archive exit=0 |
| A1 | PASS | dl 300 node [--import register] --test --test-concurrency=1 new identity/capture; plain + preload; BASE-red taps/hashes |
| A2 | PASS | detached H + exact two-line patch; frozen runner_manifest.json; static_proof*.json |
| A3 | FAIL | q 3000 matrix; 24 boots, gates/cost/heap/draw attribution |
| A4 | FAIL | q 1200 server; six modes/PNGs; ephemeral fixtures only |
| A5 | PASS | q 600 progress; exact attached seed and L0/L1/L2 comparison |
| A6 | PASS | q 600 public; filtered phocang T0/T1 against same unfiltered boots |
| A7 | FAIL | H/FLIP tests.txt; scoped selector export fallback, literal TEST_SELECT line and BASE proofs |
| A8 | FAIL | dl 300 ci_brand_grep; diff --check/stat; protected/Provides/scope; owned worktrees removed; final committed porcelain |

Brand grep exit: 0; zero content hits, no new findings. Scope/cleanup/protected bytes: cleanup.json and protected_provides.json. Incidental: none. Only the eleven WRITE_SET paths changed; all source code was committed before T+45. No push, deploy, install, fetch, paid API, real game server, Docker or child agent was used.

## V2DEFbR4 (2026-11-14)

A login HUD ID must not change the owner of existing device receipts. Pin identity at its first read and test continuity separately from authority loss. Render stability must include horizon, asynchronous GLB/landmark LOD and both cached/used program keys. Heap comparisons need the same explicit awaited GC sequence for every view/control/candidate; missing measurements remain failures.

Remaining blockers/gaps: NEW_CONTRACT_TEST_OUTSIDE_WRITE_SET: tests/v2/nx150_solo_help.test.mjs; G1; G2; COST_T1; COST_T3; SERVER; A3_CAPTURE_EXIT_OR_MISSING; HARNESS_INCOMPLETE. Full raw evidence is retained under OUT. Limits were not relaxed; missing/unrun gates are FAIL.

V2DEFbR_GATES: STATIC P G1 F G2 F COST_T0 P COST_T1 F COST_T3 F SERVER F PROGRESS P G4 P TESTS F CLEAN P
STATUS: NO-GO: NEW_CONTRACT_TEST_OUTSIDE_WRITE_SET: tests/v2/nx150_solo_help.test.mjs; G1; G2; COST_T1; COST_T3; SERVER; A3_CAPTURE_EXIT_OR_MISSING; HARNESS_INCOMPLETE
