# NQCROWD1 — remote crowd CPU report

Base: `4b971c5b0b2e66bb1a4aa3fa077f3f9c786b2169` (live hotfix line). Branch: `mac/NQCROWD1`. Native Apple Silicon macOS / Apple M5 Ultra. Work began 2026-11-18 10:49 UTC; verification completed 11:13 UTC.

Remote avatar CPU fell **84.1–84.3% in the deterministic 20/40-rig Node benchmark**, and **72.0–78.7% in the native Metal bot runs**. Every player remains represented. The local rig keeps the original sole path.

## Change and measurement decision

The reproduced base profile put 96.5% of avatar-loop CPU samples under `alignSoles`. It repeatedly refreshed ancestors through `localToWorld` for each sampled vertex, multiplied `boneWorld * inverseBind` for each weight, and spread a Vector3 in generic skinning. Removing just the repeated world refresh cut cost about 48%, so the final change also reuses the bone products within each sole pass.

`remote_avatars.makeNearRig` opts in with `remoteSoles: true`. N1 keeps a per-rig WeakMap of skeleton matrices and two scratch Vector4s. It preserves all sampled vertices, four-weight arithmetic/order, bind/world transforms, sole clamp, animation cadence and pose transitions. There is no temporal approximation. RIG_MAX/RIG_DROP, visibility selection, meshes/materials, protocol, server and main.js are unchanged. The existing male standing-idle alignment cache also remains unchanged.

## Deterministic Node benchmark

Real `remote_avatars.frame` → `makeN1Player` → mixer/sole path; real GLBs from current asset pin `76247b71f3fe1efbebd1c60a36cace698ab9333a`. Half male/female, all walking within 10 m, 10 Hz snapshots, deterministic dt=1/60, 180 warmup frames and **5 runs × 360 measured frames** per count. No GPU. Geometry, skeletons and animations are real; Node omits image decoding and uses the existing world/device/canvas stubs. It measures the complete remote frame update, not rendering, network or the full city.

| Rigs | Base median ms/frame [min, max] | Branch median [min, max] | Reduction |
|---:|---:|---:|---:|
| 20 | 10.731 [10.694, 10.985] | 1.707 [1.665, 1.778] | 84.1% |
| 40 | 21.519 [21.259, 22.071] | 3.370 [3.360, 3.498] | 84.3% |

Raw five-run samples: `base-bench.json`, `branch-bench.json`; profiles: `base.cpuprofile`, `branch.cpuprofile`. The intermediate world-matrix-only experiment is retained in `branch-worldmatrix-bench.json`.

## Native GPU, local server and bots

Chrome headless via `node tools/qa/gpulock.mjs run -- …`, renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. Tier 3: 1280×720; Tier 1: `?qaTier=1`, 932×430, DPR 1, lite quality. These are Mac phone-viewport measurements, not measurements of a physical phone.

An ephemeral localhost static server serves pinned assets and overlays only the two reviewed source files for base. Each tier gets a fresh PGlite-memory game server (`INVITE_REQUIRED=false`, `RELOCATE_RADIUS_M=0` only in this disposable fixture). Real guest/HELLO/READY/WebSocket clients drive 20 then 40 bots in the NQ yard around (-230, 282), inward from the gate (-198.25, 274.6). The fixture uses `server/test/core_util.mjs` protocol clients for deterministic positioning; the stock bots CLI hotspot targets the opera square. The bot stack worked within the 25-minute allowance; no synthetic-crowd fallback was used.

Idle rows have all bots standing; walk rows have two-thirds walking at 1.5 m/s and the remainder standing. Every accepted window verifies count/drawn, actual walking speed, and zero server corrections. 180 rAF frames per row; medians below. Avatar time wraps the actual `ra.frame`. All 40 players are drawn at Tier 1; its existing policy renders 32 N1 rigs plus 8 procedural avatars. Tier 3 renders all 40 N1 rigs.

| Tier | Players | Motion | N1 rigs | Avatar ms base → branch | Reduction | Frame ms base → branch |
|---:|---:|---|---:|---:|---:|---:|
| 3 | 20 | idle | 20 | 5.50 → 1.40 | 74.5% | 16.20 → 16.60 |
| 3 | 20 | walk | 20 | 8.30 → 2.00 | 75.9% | 16.30 → 16.60 |
| 3 | 40 | idle | 40 | 11.00 → 2.60 | 76.4% | 16.60 → 16.50 |
| 3 | 40 | walk | 40 | 17.40 → 3.70 | 78.7% | 23.00 → 16.50 |
| 1 | 20 | idle | 20 | 3.40 → 0.90 | 73.5% | 16.70 → 16.60 |
| 1 | 20 | walk | 20 | 5.10 → 1.30 | 74.5% | 16.60 → 16.70 |
| 1 | 40 | idle | 32 | 5.00 → 1.40 | 72.0% | 16.70 → 16.70 |
| 1 | 40 | walk | 32 | 8.00 → 2.00 | 75.0% | 16.60 → 16.60 |

Raw samples/statistics, p95, actual player positions and speeds: `base-final-gpu.json`, `branch-gpu.json`. Most frame rows hit the display cadence; the 40-player Tier 3 walking row improves from about 43 to 60 fps. Absolute numbers differ from the reported laptop load; the CPU hotspot and reduction are reproduced here.

## Feet and local-path preservation

`real-rig-parity.json`: **50 cases, maximum sole root-correction difference = 0** versus the original local path on every tick. It covers both genders, N1 and nq_hs/nq_hsw/nq_cn/nq_le, distances 3/15/25/40/3 m (full→lite→full), and Idle/Walk/Run/Wave/Phone/Sit/Stand sequences, 120 ticks each. Geometry/skins/clips are real. This checks temporal continuity directly, including movement/yaw/scale changes; it is stronger than comparing unrelated animation phases in stills.

Native GPU captures cover idle, walking, seated and wave at approximately 3, 10 and 25 m on both tiers. UI overlays are hidden only in the capture harness and the camera looks at the front-left row so feet are visible. Review: no added sinking, floating or correction pop at normal play distances; original silhouettes/poses are retained. At 25 m Tier 1 can use its pre-existing procedural LOD, so a retained inactive N1 rig’s diagnostic clip is not evidence of the rendered pose. The within-15 m full-rig captures and exact per-tick parity are the near-foot proof.

Contact sheets: left base, right branch; rows 3 m / 10 m / 25 m. Originals and their source mapping are in `contact-sheets.json`.

| Pose | Tier 3 | Tier 1 |
|---|---|---|
| walk | [comparison](/Users/macstudio/hp-world-work/jobs-out/NQCROWD1/feet-comparison-t3-walk.png) | [comparison](/Users/macstudio/hp-world-work/jobs-out/NQCROWD1/feet-comparison-t1-walk.png) |
| idle | [comparison](/Users/macstudio/hp-world-work/jobs-out/NQCROWD1/feet-comparison-t3-idle.png) | [comparison](/Users/macstudio/hp-world-work/jobs-out/NQCROWD1/feet-comparison-t1-idle.png) |
| wave | [comparison](/Users/macstudio/hp-world-work/jobs-out/NQCROWD1/feet-comparison-t3-wave.png) | [comparison](/Users/macstudio/hp-world-work/jobs-out/NQCROWD1/feet-comparison-t1-wave.png) |
| sit | [comparison](/Users/macstudio/hp-world-work/jobs-out/NQCROWD1/feet-comparison-t3-sit.png) | [comparison](/Users/macstudio/hp-world-work/jobs-out/NQCROWD1/feet-comparison-t1-sit.png) |

Final clean capture receipts: `base-clear-gpu.json`, `branch-clear-gpu.json`. Earlier captures with UI occlusion, incomplete seat/stand transitions, or relocated bots were discarded from quality/performance acceptance. A supplemental run hit the shared GPU lease timeout and was retried after the active capture ended; no lock/process recovery was attempted. The local fixture emits existing `/v1/shuttle` HTTP 400 `bad_request` console messages (also on base); accepted runs contain no JavaScript page exception.

## Tests and selector disposition

One file at a time, plain and with `--import ./tests/net/register.mjs`: **46 files / 92 branch invocations; 75 green, 17 base/env**. All 46 preload runs pass: **538 tests pass, 35 existing skips, 0 failures**. The new test passes 4/4 in both modes; the exact same new test fails on base in both modes (20/40-rig work bounds: 24,000/48,000 ancestor refreshes; old pin also fails the new provenance check). Local-path parity still passes on base.

All specifically requested tests, both N1 pin tests, `sensitive_sites`, HF1811 provenance and every direct test reference to either runtime file were included. `test-files.json`, `tests.json`, `test-summary.json` and `tests/` contain the exact list, commands/results and paired base logs. Base replay loads the pinned original runtime bytes and redirects source reads/pins to the pinned bytes, including child Node processes. No worktree switching or stash was used.

The 17 plain-mode failures are identical missing-`three`/loader failures on base (all pass with the normal register). They were left unchanged:

- `tests/gfx_xb4b_contact.test.mjs`
- `tests/gfx_xb7_hooks.test.mjs`
- `tests/net/avatar_update_ranges.test.mjs`
- `tests/net/emote_anim.test.mjs`
- `tests/net/fixride.test.mjs`
- `tests/net/helmet_remote_relb.test.mjs`
- `tests/net/helmet_state_relb.test.mjs`
- `tests/net/helmets_n1.test.mjs`
- `tests/net/n1_preload.test.mjs`
- `tests/net/n1_remote.test.mjs`
- `tests/net/n1_rig.test.mjs`
- `tests/net/nametags.test.mjs`
- `tests/net/nqod1_standin.test.mjs`
- `tests/net/remote_avatars.test.mjs`
- `tests/net/remote_feel.test.mjs`
- `tests/net/remote_look.test.mjs`
- `tests/net/remote_pose.test.mjs`

Selector discovery only (actual tool output):

```text
TEST_SELECT_INFO base=4b971c5b0b2e66bb1a4aa3fa077f3f9c786b2169 changed=7 selected=552/2089 full=no graph_ms=590 parsed=5833 reparsed=3
```

`--run` was deliberately not invoked: the later task-specific ORCHESTRATOR (18/11) instruction says “Do NOT run the 53-minute test selector: run only the tests named below plus tests that reference the files you change, one file at a time, plain and with --import”. That overrides the earlier generic `--run` instruction. The discovery command had a 5,400-second timeout. No full suite was run. Disposition: `TEST_SELECT_RUN_SKIPPED — explicit hotfix instruction; manual scope 46 files × 2 modes completed`.

ESM stdin syntax checks passed for all five changed/new JS/MJS files; `git diff --check` passed. `js/main.js` bytes and line count match the pinned base.

## Test oracles updated

Owner decision: NQCROWD1 authorizes remote-only N1 CPU changes and re-pinning whole-file N1 guards only with exact undo provenance. Literal search for the base SHA found no stored hash row; the two guards obtain the old hash dynamically from historical Git blobs.

| File:line | Before | After |
|---|---|---|
| `tests/npcidle3.test.mjs:126` | N1 SHA from dispatch `092284a6…`: `8baa6c4ec4839ead4c9b1fb5a4297e02283177a9c11970c993400a08ffff2140` | Explicit current SHA `36c09173fcdcf9eb0684b46a2046c288518d70da59ce184d85b28c2b0150810f` |
| `tests/npcidle4.test.mjs:67` | N1 SHA from dispatch `811ae2d4…`: same approved `8baa6c4e…` | Same explicit current SHA `36c09173fcdcf9eb0684b46a2046c288518d70da59ce184d85b28c2b0150810f` |

The new regression verifies both live pins equal current bytes, reverses each of exactly three reviewed N1 blocks exactly once, then requires the complete approved old SHA. No other pin, assertion policy, asset byte or content file changed. HF1811 itself is unchanged.

## Exact files, risks and evidence

- `js/n1_character.js`: remote-only exact sole skinning/matrix reuse (three reviewed hunks).
- `js/net/remote_avatars.js`: one opt-in argument at rig creation.
- `tests/net/nqcrowd1_remote_rig_cost.test.mjs`: work bounds, local oracle/near-tick parity and whole-file provenance.
- `tests/npcidle3.test.mjs`, `tests/npcidle4.test.mjs`: N1 hash pins and provenance comments only.
- `KNOWLEDGE.md`: append findings and QA fixture cautions.
- `docs/NQCROWD1_REPORT.md`: this report; identical copy in ignored `E/NQCROWD1_REPORT.md` and the required jobs-out location.

Incidental: none.

Risks/limits: a small per-remote-rig matrix cache replaces repeated computation; it is weakly keyed and released with the rig. The arithmetic follows the vendored Three implementation, so future skinning changes need the parity/provenance tests. These measurements certify this Mac/viewport configuration and assets; shared-host load and real phone hardware can change absolute frame times. Existing low-tier representation limits and source sole sampling error are retained, not relaxed.

Reproduce from this worktree (all evidence scripts are in the job output directory):

```sh
gtimeout 600 node --import /Users/macstudio/hp-world-work/jobs-out/NQCROWD1/base_register.mjs /Users/macstudio/hp-world-work/jobs-out/NQCROWD1/bench.mjs replay-base --profile
gtimeout 600 node /Users/macstudio/hp-world-work/jobs-out/NQCROWD1/bench.mjs replay-branch --profile
gtimeout 600 node /Users/macstudio/hp-world-work/jobs-out/NQCROWD1/parity.mjs
HPW_NO_DEPLOY=1 gtimeout 5400 node tools/qa/gpulock.mjs run -- node /Users/macstudio/hp-world-work/jobs-out/NQCROWD1/gpu.mjs base-final
HPW_NO_DEPLOY=1 gtimeout 5400 node tools/qa/gpulock.mjs run -- node /Users/macstudio/hp-world-work/jobs-out/NQCROWD1/gpu.mjs branch
gtimeout 5400 node /Users/macstudio/hp-world-work/jobs-out/NQCROWD1/run_tests.mjs
```

No push, deployment, release, production access, Docker action or child agent. Only disposable local servers/browsers were used and closed. Temporary files used `~/hp-world-work/tmp`; Node fixtures used its job-owned `NQCROWD1` directory, removed after checks. Browser-owned temporary profiles are closed/cleaned through Playwright. Evidence is outside Git; E is not committed.

STATUS: GO
