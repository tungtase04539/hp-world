# XB5bPLN / GBRbF — exact baked/live street plans

BASE_SHA: a51569503e918fd66195c3f46c5059a3a0620454
CODE_COMMIT: 716127f54c29b68e43bac8fb8164ed20cf8014a4
BRANCH: mac/GBRbF
RUN_DATE: 2026-11-12
STREET_PLANS_DIR: /Users/macstudio/hp-world-work/jobs-out/GBRb/mac/plans
STREET_PLANS_MANIFEST_SHA256: ea06b42f1c1a117c776e54522e8e0e9b7c7c852e39f8b20c892f5679d63d3d9d
BAKE_OUTPUT_DIR: /Users/macstudio/hp-world-work/jobs-out/GBRbF/plans
LAPTOP_PLANS_DIR: jobs-out/GBRb/mac/plans
EVIDENCE_ROOT: /Users/macstudio/hp-world-work/jobs-out/GBRbF

All 116 keys were rebaked and verified. Fresh Chromium live/injected comparisons pass C1/main clear, C3/variant drizzle and C4/main fog, plus T1 golden boot. Geometry/visual keys, all eight pass counts, collection counts and the entire plan SHA-256 agree after only the documented echo reset. Every injected comparison reports source=injected. This supersedes the pinned GBRb plan-equivalence NO-GO.

## Cause and correction

The Node worker previously seeded legacy passes 1/2 and planned while construction clearance remained active. Live world construction releases clearance before deferred planning. The worker and explicit-facts oracle now execute seed → releaseClearance → cold origin → cell. The new worker regression observes the real planner with the established frontage fixture: clearance is true at the seed and false at origin/cell. On the pinned base, both latter observations are incorrectly true; final passes. The retained base evidence identified 276 baked carriageway rejections versus zero live before this correction.

After correcting clearance order, the first serialized planner-input divergence is `/frontages/10/bays/0/pose/yaw`, frontage `rb:10062:-5194:-9022/e2`. Complete retained C1 Node/browser input dumps and a 13-step prefix bisection isolate it. The normal operands are identical: `[-0.8609170536388642, -0.5087453456826677]`. Direct evaluation in the current engines reproduces the two values:

| Engine | Math.atan2 result |
| --- | --- |
| Node V8 13.6.233.17-node.63 | -2.1045231421421366 |
| Chromium 157.0.8103.51 | -2.104523142142136 |

This demonstrates an engine math difference with identical operands. It is not repaired by changing world coordinates or rounding outputs. `first-input-divergence.json`, `node-C1-input.json.gz`, `browser-C1-input.json.gz` and `math-probe.log` retain the input/bisection/direct-evaluation evidence. The dumps originate from the pinned GBRb retained live and seed-release-origin-cell plans; the new fresh-browser proof is separate.

The permitted fallback design is now the default: Chromium constructs the actual world through the props boundary, creates the existing street owner, and drives its deferred refresh through `update`. Each task owns a fresh context and keeps its cold origin in-process, preserving place.js's private canonical-proposal WeakMap. GPU and software rasterization are disabled for this CPU bake; native Canvas supplies world assembly. The baker saves the browser's exact JSON. It applies no float normalization, key sorting or comparison tolerance. `--engine node` remains an explicit diagnostic mode; resume rejects an engine change.

## Keys, echo paths and preserved behavior

The existing `hp-street-plans/1` key, profiles and static-origin component remain unchanged. The conditional extra `hourFloor` component is retained: it appears when six-decimal hour rounding crosses the actual integer boundary, distinguishing e.g. 17.9999999 from 18.0000001. Both round to 18, but the unchanged planner produces different schedules. The same guard applies to the origin. No weather clock or date component was added.

Only these proven echo paths are reset during comparison:

- `/input/hour`
- `/input/date/**`
- `/input/weather/**`
- `/choices/<bay id>/hour`

No geometry, ordering, rejection counts, schedule, coordinate, sequence number or other float is changed. `verify_equivalence.mjs` independently reloads the saved gzip snapshots, checks raw hashes against the final manifest, applies only those resets, and recomputes full plan hashes.

place.js remains byte-identical, Git blob `999995dda7bf51ed88203227cf298920986b0de3`. There is still exactly one streetPlanKey export. The production index and all js/css files are byte-identical to the pinned base. QA gating remains qaAllowed() plus `?streetplans`, with no live async fallback and inert non-QA queries. Activities tabs, chess Board v1 and the fishing/kite split are untouched. The four changed files fit the original eight-file WRITE_SET: baker, contract test, this report and append-only KNOWLEDGE.md. No package/lock, consumer, generated map, asset or planner source changed.

## Bake, source identity and handoff

The existing complete capture contains 187 observations across probe, perf and golden sessions. Its deduplicated profile/origin/fact union remains 116 keys, including 7 cold origins. Eight browser contexts ran under one Chromium process. All source hashes in the 290-path declaration match the final source; `content/gfx/look.json` retains its explicit absent/null identity.

| Profile | Keys |
| --- | ---: |
| T3 | 33 |
| T2 | 17 |
| T2M | 33 |
| T1 | 33 |
| Total | 116 |

The manifest is complete:true, engine=browser. Compressed plans total 1,790,075,396 bytes. Resume verifies 116, queues zero tasks and preserves the manifest byte-for-byte. The additional Mac handoff copy contains all 116 exact gzip files and the identical manifest; its copier verifies compressed and decoded hashes and installs the manifest last. Authoritative evidence: `bake.log`, `resume.log`, `plans-copy-proof.json`, `plans-copy.log`, `final-equivalence-proof.json` and `plans/manifest.json`. Earlier smoke/aborted harness directories are excluded from the handoff.

The supplied return helper exports this job's evidence to the laptop under `jobs-out/GBRbF/mac/evidence/`. This session has no supplied laptop transfer endpoint and cannot verify the laptop filesystem before return. The verified Mac staging copy is already at STREET_PLANS_DIR. After return, the included credential-free copier populates the specifically requested laptop path:

```sh
node jobs-out/GBRbF/mac/evidence/install_plans.mjs --source jobs-out/GBRbF/mac/evidence/plans --destination jobs-out/GBRb/mac/plans
```

`LAPTOP_HANDOFF.md` records this routing distinction. No unverified remote transfer is claimed.

## Fresh real-browser equivalence

The authoritative run is `browser-equivalence/equivalence.json`: Chromium 157.0.8103.51, one process, sequential live then injected contexts, real golden URL, T1/qaTier=1. All three actual golden applies use the unchanged hook. Virtual frame rendering is held for the plan-only comparison. The barrier requires no active/initial planning and matching accepted/current fact keys. A public QA restore retries a current-fact refresh when an existing activation failure blocks it; planning failures still fail the gate. One injected-boot restore was issued by the owned observer, and the reproducer includes that guard. No ready=true, activation, image-quality or timing pass is claimed.

| Cell | Equal full plan SHA-256 after echo reset | Items/facades/signs | Result |
| --- | --- | --- | --- |
| C1/main | `a7fc5add570058fb6c2e28a5dca9ffed11e3c8922a2cb0981dea5f0587cf1832` | 5169/7155/5247 | PASS |
| C3/variant | `85e1bda8019b0435688cc7e0908aaad952473b075e7d20386efc9de63f3f71be` | 4991/7155/5247 | PASS |
| C4/main | `c9b69b698204a2ef12d8e517bc29e46823433dc98fc6eeee44c3d6c279e3b967` | 4899/7155/5247 | PASS |

| Cell | Passes 1 through 8 |
| --- | --- |
| C1/main | 3068 / 17181 / 7155 / 1781 / 21 / 17 / 320 / 3216 |
| C3/variant | 3068 / 17181 / 7155 / 1652 / 30 / 80 / 271 / 2977 |
| C4/main | 3068 / 17181 / 7155 / 1625 / 81 / 0 / 206 / 2393 |

Golden boot live/injected SHA-256: `a7fc5add570058fb6c2e28a5dca9ffed11e3c8922a2cb0981dea5f0587cf1832`. Boot plan hash, pass counts and source all match. Every cell also has geometryKey=true, visualKey=true, counts=true, passCounts=true, planSha256=true and source=true. Raw eight snapshots and complete facts/origins are retained under `browser-equivalence/`; `final-equivalence-proof.json` independently confirms the final manifest's entries and source hashes.

Renderer is explicitly SwiftShader CPU, used for functional plan equivalence only. Two bounded native Metal lease attempts timed out while shared slots were occupied; they are retained as unsuccessful attempts. There is no real-GPU, performance, live-readiness or Gate B claim. Existing activation can reject the whole-profile resource budget, and local asset 404s remain recorded. Neither condition was converted into readiness success or hidden by a live fallback. Auxiliary stopped rendering/isolation attempts are not the authoritative proof.

## Tests and command evidence

Every long command had a timeout. No full suite ran.

| Check | Result / evidence |
| --- | --- |
| Contract + injection tests | 37 pass, 0 fail; `focused.tap` |
| New clearance-order regression on pinned base / final | base fails true/true at origin/cell; final passes false/false; `regression-base.tap`, `regression-green.tap` |
| Encoded checkout path, pinned test / final test | base ENOENT at path%20with%20spaces; final passes; `path-base.tap`, `path-green.tap`; Windows execution remains laptop CI |
| Required selected run against pinned base | exit 1, literal line below; `selector.log` |
| Final documentation selection delta | three additional files, 77 pass / 0 fail; `selector-delta.tap`; final scope is 162 selected files, all exercised by the selected run plus delta |
| Browser bake / resume / verified copy | all 116, resume pending=0, identical manifest and copy hashes |
| Explicit-facts synchronous oracle | T3,T2,T2M,T1,T0 gzip bytes/SHA verified; `oracle-verified.json` |
| Additional unbatched async Node oracle attempt | bounded at 1,800 s, exit 124 before profile output; retained as an incomplete diagnostic, with no slice/timing certificate |
| Fresh browser gate + independent snapshot verifier | all three cells and boot PASS; `browser-equivalence/`, `verify-equivalence.log` |

TEST_SELECT pass=2698 fail=30 files=159 ms=2751477 skip=10

The selected run has no failure in a new/changed test. Base replay retains the existing E10 census and Node hash-pin failures; Linux /proc/prctl supervisor failures; and identical GPU-lease timeout messages. These are recorded as base/env where the base assertion/diagnostic matches. The failed I1e cleanup left two owned interval fixtures alive after its file completed; only those verified descendants were stopped, with the assertion still counted (`selector-fixture-cleanup.json`, base replay cleanup records).

Do not classify every selected failure as base/env: the full Pages base replay timed out at 240 s before completing, so its two source-context/deploy-guard assertions remain unclassified; G17b DOM passed its base replay, while a final repeat failed two viewport comparisons and their parent. All application JS/CSS and the Pages consumers are byte-identical to base, and these results are outside the changed baker/contract/report scope. They remain visible in `base-replay.json`, `base-results/`, `g17-candidate.tap` and `g17-candidate.jsonl`; no thresholds or tests were relaxed. GO concerns this deliverable's exact plan gate and changed tests under the Mac test rule.

## Scope and final audit

CLAUDE.md and relevant KNOWLEDGE.md guidance were read. The original phaseD/jobs/GBRb.md and APPROACH_GBR.md are absent from this snapshot and the named host locations, and MAC_ATTACH is empty; supplied fix-round requirements and the existing contracts/report define the available acceptance evidence. No diff uses the stale local noibo ref. The preconditions are satisfied by file content. No push, deploy, release, service restart, credentials access, installation or child agent was used. Owned browsers/servers were closed; stopped auxiliary runs retain explicit interruption records. Raw plans stay outside Git. `self_review.md` and `final-checks.json` record the final scope, hashes and evidence.

STATUS: GO
