# XB10PF — parity QA preflight

PARITY_PREFLIGHT: FAIL XB10PFRFUFU A2 views=48/48 exact=24/48 programSets=True selfControl=True (control/final exact=48/48); product unpack-cache PASS; 5x cam_high_center control/final residual=0-2 pixels at y=3; held frames reproduce y=3 with GPU sky uTime=0 and stable CPU uniforms (RAF timestamp still advances); owner XB10a/GBFXa; certificate and following timing/base-tree lines remain historical; see docs/XB10PFRFUFU_REPORT.md
PARITY_MAC_SECONDS: total=1656.135 boot_T1=58.755 boot_T3=106.571 max_boot=106.571
XB10_BASE_TREE: node tools/qa/gfx/xb10_base_tree.mjs --sha d5d3464759205afd2d73020cf5d58c1bb8a2a3fa --like . --out /Users/macstudio/hp-world-work/jobs-out/XB10PFR/base-tree

BASE (dispatch HEAD and every base/diff target): 68a64a1c6281361cc10f8b5d96b53d89cf637d4e. Final committed QA/test tree: b9af2ad4304c7637d881b7ca2a4eb77c4ca03d9f. Initial harness fix: 4685a61c8e7d937ad6acfdc488a894e808baa910. Branch: mac/XB10PF. The report-only commit follows this tested tree.
Run date: 2026-11-13, native arm64 macOS. Start: 2026-11-12 19:18:33 UTC. Evidence root: /Users/macstudio/hp-world-work/jobs-out/XB10PF. Software rendering only; no hardware performance verdict. No child agents, installs, fetches, pushes, deployments or production changes.

## Reproduction and cause

Two T1 parity boots ran concurrently, once per layout, using the pinned task base, seed 314159, the original parity clock/program observers and the original cellsink route. The evidence harness allocated port 0 and used the bound port; it did not use 18270/18271. Both contexts and browsers closed in finally. Sampler traces include native elapsed time, Start classes, __hp keys, document readiness, in-flight fetches, console tails and the virtual clock every 30 seconds (callbacks can be delayed during synchronous boot work).

| Layout | Runtime links available from checkout | Session | Boot result / elapsed seconds | Sampler findings |
| --- | --- | --- | --- | --- |
| L1 | tools/qa/node_modules | base / T1 / gfx2=0 | TIMEOUT / 900.124 | 0 page errors; Start loading; warmup; clock advancing, held=false; no outstanding fetches at final sample |
| L2 | tools/qa/node_modules, server/node_modules | base / T1 / gfx2=0 | TIMEOUT / 900.203 | 0 page errors; Start loading; warmup; clock advancing, held=false; no outstanding fetches at final sample |

Reproduction wall time: 901.218 seconds. Evidence: reproduction.json; repro-L1.jsonl and repro-L2.jsonl (33 samples each); repro-L1.json and repro-L2.json; each archive's base-layout.json. The two final virtual times were 1731333.333 and 1731766.667 ms, so the scheduling clock was not held. Both pages reached document.readyState=complete and exposed teleport, but Start remained loading. Both enterSolo calls failed at perf_gate_lib.mjs:44 with Timeout 900000ms exceeded.
Both layouts requested missing assets_lite/horizon/land.png, assets_lite/N1_Nam.glb, assets_lite/lechan.glb, assets/lechan.glb and two NPC models. Each retained five console errors and zero page errors. L2 mirrors every runtime input actually present in this checkout; it cannot supply assets absent from the checkout. Its only additional runtime link is server/node_modules. It is not a fully provisioned asset layout.
Runtime-input packaging is a demonstrated blocker: all 1884 required local payloads are absent (200 full/lite GLB paths and 1684 horizon payload paths). The exact inventory is missing-runtime-inputs.json. The missing horizon image and persistent warmup are consistent with js/warmup.js:247 waiting for horizon.ready in exhaustive parity mode; js/horizon_city.js:257 only reports ready after ground exists. Non-parity warmup has its normal 1500 ms budget, whereas exhaustive parity intentionally waits for provider readiness. This source-based attribution is an inference from the trace and missing payload, not a successful asset-restored counterfactual.
Fixed-port contention is unnecessary to reproduce this timeout, and the sampled scheduling clock advances. The cellsink/program observers were retained, so their independent removal was not tested. No parity-init timing change is justified without the missing runtime inputs. Owner: XB10a / GBFXa, with runtime input provisioning required before XB10bKM A2. Product code remains read-only.

## Committed harness changes

- buildBaseTree archives any reachable commit, refuses nonempty output, resolves ignored/untracked and symlink runtime inputs to the same real paths, records per-link file counts in both trees, and rejects missing game payloads before publishing a layout manifest. Fixture tests cover an older reachable commit, ignored nested assets, dependencies, tracked symlinks, missing full/lite GLBs and horizon images, dangling links, the CLI and reused output.
- Probe servers bind port 0 and use the returned listener port in navigation URLs. Concurrent real-HTTP tests verify four distinct ports and their tree origins. golden.makePlan keeps its existing port 18270 default.
- The golden server normally rejects external symlinks. A probe-only adapter admits explicit asset symlink roots and rejects nested links that escape those roots. Default golden callers retain their existing containment behavior. A failing-first real-HTTP regression verifies the original bytes and rejection behavior.
- Sessions now record navigationAt, enterSoloDoneAt and bootSeconds; parity rows record captureSeconds. Seed, views, 320×180 capture, pixels, source-set comparison, clock freeze at capture and both enterSolo timeouts are unchanged. perf_gate_lib.mjs has no diff.

## A1 regression evidence

| Run | Result | Evidence |
| --- | --- | --- |
| Before implementation | 0 pass / 6 fail: missing builder module plus five port assertions | a1-before.log |
| Runtime-link admission before adapter | assertion failure: missing admission function | a1-runtime-before.log |
| Exact final new test bytes copied into detached pinned BASE | five port assertion failures; builder module unavailable | a1-base-complete.log |
| a1-complete-1 | 14 pass / 0 fail; exit 0 | a1-complete-1.log |
| a1-complete-2 | 14 pass / 0 fail; exit 0 | a1-complete-2.log |
| a1-complete-3 | 14 pass / 0 fail; exit 0 | a1-complete-3.log |
| a1-complete-plain | 14 pass / 0 fail; exit 0 | a1-complete-plain.log |

Exact missing-module line on BASE:
```text
# Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/Users/macstudio/hp-world-work/jobs-out/XB10PF/base-regression/tools/qa/gfx/xb10_base_tree.mjs' imported from /Users/macstudio/hp-world-work/jobs-out/XB10PF/base-regression/tests/gfx_xb10pf_base_tree.test.mjs
```
Port regressions intercept any nonzero listen request and fail before binding a historical fixed port on this shared host. BASE asserts actual [18270] versus expected [0,0], and concurrent sets assert actual [18270,18270] versus four zeros. Final cases perform real HTTP requests; they do not claim browser/GPU parity. New committed fixture bytes: 0 (all data is generated in task-owned temporary directories). Both test files self-load tests/net/register.mjs before dynamically importing repository modules.
The first selected run caught an owned test-isolation issue: temporary Git repositories inside the checkout could make the concurrent A14 git-file scan attempt to read a directory. Final tests create temporary repositories under os.tmpdir(), mapped by this job to its own evidence directory. A14 passes on BASE and on final, including a final replay concurrent with A1; this was fixed, not labelled base/env.

## A2 full self-parity

The committed-tree build command exited 1 in 0.106 seconds: Missing runtime inputs in --like (1884). It did not create base-tree or a success manifest. The 2700-second full parity command was therefore not started against an invalid tree. There are 0/48 comparisons and no self-control result. No view was waived, rebaselined or normalized. No nondeterministic view could be assessed.
Guard command peak host load averages (1/5/15 minute): 83.46044921875, 63.76513671875, 56.25732421875; these are not parity-run load measurements. Full-run wall time, peak load, per-session boot time and per-view capture time remain UNMEASURED.

| Profile | Role | Navigation → enterSolo seconds | Result |
| --- | --- | --- | --- |
| T1 | base | UNMEASURED | Input preflight refused launch |
| T1 | control | UNMEASURED | Input preflight refused launch |
| T1 | final | UNMEASURED | Input preflight refused launch |
| T3 | base | UNMEASURED | Input preflight refused launch |
| T3 | control | UNMEASURED | Input preflight refused launch |
| T3 | final | UNMEASURED | Input preflight refused launch |

| Profile | View | RGBA differing pixels | Program-source SHA sets | Self-control | Capture seconds | Result |
| --- | --- | --- | --- | --- | --- | --- |
| T1 | pano_001_h270 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T1 | pano_001_h090 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T1 | pano_007_h090 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T1 | pano_014_h180 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T1 | pano_021_h270 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T1 | pano_055_h000 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T1 | pano_062_h090 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T1 | pano_085_h180 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T1 | pano_089_h270 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T1 | pano_092_h000 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T1 | pano_102_h090 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T1 | pano_141_h000 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T1 | pano_150_h090 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T1 | pano_190_h180 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T1 | pano_457_h270 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T1 | pano_071_h180 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T1 | cam_spawn | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T1 | cam_high_center | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T1 | cam_high_lake | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T1 | cam_street_low | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T1 | game_1 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T1 | game_3 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T1 | game_6 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T1 | game_8 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T3 | pano_001_h270 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T3 | pano_001_h090 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T3 | pano_007_h090 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T3 | pano_014_h180 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T3 | pano_021_h270 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T3 | pano_055_h000 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T3 | pano_062_h090 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T3 | pano_085_h180 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T3 | pano_089_h270 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T3 | pano_092_h000 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T3 | pano_102_h090 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T3 | pano_141_h000 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T3 | pano_150_h090 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T3 | pano_190_h180 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T3 | pano_457_h270 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T3 | pano_071_h180 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T3 | cam_spawn | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T3 | cam_high_center | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T3 | cam_high_lake | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T3 | cam_street_low | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T3 | game_1 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T3 | game_3 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T3 | game_6 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |
| T3 | game_8 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | BLOCKED |

Required command after input provisioning (not executed here):
```sh
timeout --signal=TERM --kill-after=5s 2700s node tools/qa/gfx/xb10_probe.mjs --mode parity --base "/Users/macstudio/hp-world-work/jobs-out/XB10PF/base-tree" --final . --profiles T3,T1 --flags gfx2=1 --out "/Users/macstudio/hp-world-work/jobs-out/XB10PF/parity"
```

## A3 compatibility and selected tests

The required 18-file suite passes 251/251 on both pinned BASE and final with --import ./tests/net/register.mjs --test --test-concurrency=1; there are zero failures by exact name in this paired run. Evidence: a3-base-serial.log and a3-final-serial.log. A separate final census/hygiene run passes 95/95, and the repository brand CLI reports 0 hits / 0 stale. Evidence: census-final.log and brand-cli.log. The initial default-concurrency attempt had three fixed-port CLI collisions; their exact-name BASE replay passed, and the serialized final/BASE suites passed. Those transient failures were not claimed as base/env.

| Required file | BASE | Final |
| --- | --- | --- |
| tests/gfx_xb10a_probe.test.mjs | PASS | PASS |
| tests/gfx_xb10a_control.test.mjs | PASS | PASS |
| tests/gfx_xb10a_perf.test.mjs | PASS | PASS |
| tests/gfx_xb10a_residual.test.mjs | PASS | PASS |
| tests/gfx_xb10a_followup.test.mjs | PASS | PASS |
| tests/gfx_xb10a_bundle.test.mjs | PASS | PASS |
| tests/gfx_xb10ardy_street.test.mjs | PASS | PASS |
| tests/gfx_xb10b_p3_barrier.test.mjs | PASS | PASS |
| tests/gfx_gbfxa_late.test.mjs | PASS | PASS |
| tests/gfx_golden_tools.test.mjs | PASS | PASS |
| tests/gfx_perf_gate.test.mjs | PASS | PASS |
| tests/gfx_gbfxc_rng.test.mjs | PASS | PASS |
| tests/gfx_xb7_qa.test.mjs | PASS | PASS |
| tests/gfx_xb5bpln_contract.test.mjs | PASS | PASS |
| tests/fix2fu_programs.test.mjs | PASS | PASS |
| tests/e10_hermetic_census.test.mjs | PASS | PASS |
| tests/nx225_hermetic_census.test.mjs | PASS | PASS |
| tests/tools/script_hygiene.test.mjs | PASS | PASS |

The initial selector plan chose the full suite because the new generic browser fixture acquired broad dependency edges; only --json was used for that plan. Moving the mock inline reduced the plan to 69/1594 files. The complete deliverable, including the report, selects 72/1594 files; its final run uses --concurrency 1 to avoid fixed-port fixture collisions. No full suite was executed. Selector --run is bounded at 2400 seconds. Its literal final footer is:
```text
TEST_SELECT pass=933 fail=19 files=72 ms=764102 skip=10
```

| Exact selected failure name | Classification | Bounded BASE replay evidence |
| --- | --- | --- |
| FIX2FU external watchdog terminates a blocked child event loop and records a failed partial run | base/env | selector-base-watchdog.log |
| FIX2FU idle watchdog also kills owned descendants with separate process groups | base/env | selector-base-watchdog.log |
| FIX2FU watchdog preserves the probe exit and summary on normal completion | base/env | selector-base-watchdog.log |
| NX86 actual original consumer passes inside a three-slot outer environment | base/env | selector-base-env-1.log |
| NX86 supervisor reaps detached descendants and removes owned fixtures on failure | base/env | selector-base-env-1.log |
| NX86 supervisor reaps detached descendants and removes owned fixtures on abort | base/env | selector-base-env-1.log |
| NX86 supervisor reaps detached descendants and removes owned fixtures on deadline | base/env | selector-base-env-1.log |
| G16a generator: all182 exact outputs reproducible with ICN1,196 symbols,198 IDs and0 gaps | base/env | selector-base-env-2.log |
| I1e smoke timeout cleans a real detached grandchild before returning | base/env | selector-base-env-2.log |
| NX07 migration scope: migration 220 target accepts current catch-up | base/env | selector-base-env-3.log |
| NX07 migration scope: G9r migration 240 target accepts current catch-up | base/env | selector-base-env-3.log |
| NX46 portable ICN1-complete generation is deterministic and matches all 182 current outputs | base/env | selector-base-env-4.log |
| NX48 SHA-256 object-format repositories use their Git blob algorithm | base/env | selector-base-env-6.log |
| NX75 lifetime: actual NX07 target cancellation drains startup before the next target | base/env | selector-base-env-4.log |
| NX75 lifetime: actual G7 startup cancellation closes the acquired DB before game mode starts | base/env | selector-base-env-4.log |
| NX75 lifetime: acquisition, assertion and cleanup faults retain ownership and rejection | base/env | selector-base-env-4.log |
| NX75 lifetime: parent exit and deadline both reap detached owners before scratch removal | base/env | selector-base-env-4.log |
| kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD | base/env | selector-base-env-5.log |
| deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản | base/env | selector-base-env-5.log |

Linux-only /proc and prctl failures are retained in logs. Those that leave a test worker running are bounded by stopping only descendants of this job’s recorded runner, checking their current ancestry and cwd before every signal. Ownership and signal traces are recorded in *worker-cleanup.json, base-watchdog-cleanup.json, selector-process-ownership.json, selector-owned-cleanup.json and selector-owned-escalation.json. No port or unrelated process was stopped. All 19 final selected failures have exact-name BASE replays and matching cause anchors, verified in failure-causes.json; the displayed build-plan diff entries also match exactly. Environment/base replays do not provide A2 parity evidence.

## A4 scope, contracts and timing

Latest scope evidence: scope-check.json. Outside write set: 0; new brand hits: 0; product-path diff: 0; changed lines in existing files: 17/80; git diff --check against pinned BASE: 0. KNOWLEDGE.md is append-only under ## XB10PF (2026-11-13). New files are restricted to the requested builder, regression tests and this report.
Retained contracts: --street-plans is counts-only; the street-ready-ms/street-plans argv pair; streetActivationCreates; export async function enterSolo(page); export async function startServer(; export async function buildBaseTree(. golden default-port assertions and the required census/hygiene tests pass in the 251-test suite.
Timing: reproduction completed at 19:35:57 UTC (T+17m24s, within T+30); initial harness commit at 19:35:13 (T+16m40s), final test-isolation commit at 19:43:43 (T+25m10s), within T+75; committed-tree preflight first attempted at 19:35:33 (T+17m, within T+80). No full self-parity launch was possible. The no-new-command cutoff is 21:33:33 UTC (T+135); hard timeout 21:48:33 UTC. Final review evidence is self_review.md under OUT.

## Executable verification command ledger

Each command below ran from the cwd recorded in its matching .command.json. Bounds use timeout --signal=TERM --kill-after=5s. Evidence labels resolve under OUT. The run helper confines temporary fixtures and OUT to this job and records exit status, wall time and (after the initial reproduction) host load averages. Read-only source inspections used cat/sed/rg, git status, git branch --show-current and git rev-parse HEAD; missing-path ls/rg checks are represented by the runtime inventory rather than test failures.

| Label | Bound s | Exit | Wall s | Exact argv / evidence |
| --- | --- | --- | --- | --- |
| setup-repro | 180 | 0 | 14.881 | node /Users/macstudio/hp-world-work/jobs-out/XB10PF/setup-repro.mjs ; setup-repro.log / setup-repro.command.json |
| reproduction | 1200 | 1 | 901.218 | node /Users/macstudio/hp-world-work/jobs-out/XB10PF/reproduce.mjs ; reproduction.log / reproduction.command.json |
| a1-before | 600 | 1 | 0.4 | node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb10pf_base_tree.test.mjs tests/gfx_xb10pf_ports.test.mjs ; a1-before.log / a1-before.command.json |
| a1-final-1 | 600 | 0 | 2.187 | node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb10pf_base_tree.test.mjs tests/gfx_xb10pf_ports.test.mjs ; a1-final-1.log / a1-final-1.command.json |
| base-worktree | 180 | 0 | 2 | git worktree add --detach /Users/macstudio/hp-world-work/jobs-out/XB10PF/base-regression 68a64a1c6281361cc10f8b5d96b53d89cf637d4e ; base-worktree.log / base-worktree.command.json |
| prepare-base | 30 | 0 | 0.065 | node /Users/macstudio/hp-world-work/jobs-out/XB10PF/prepare-base.mjs ; prepare-base.log / prepare-base.command.json |
| a3-final | 1200 | 1 | 8.29 | node --import ./tests/net/register.mjs --test --test-reporter=tap tests/gfx_xb10a_probe.test.mjs tests/gfx_xb10a_control.test.mjs tests/gfx_xb10a_perf.test.mjs tests/gfx_xb10a_residual.test.mjs tests/gfx_xb10a_followup.test.mjs tests/gfx_xb10a_bundle.test.mjs tests/gfx_xb10ardy_street.test.mjs tests/gfx_xb10b_p3_barrier.test.mjs tests/gfx_gbfxa_late.test.mjs tests/gfx_golden_tools.test.mjs tests/gfx_perf_gate.test.mjs tests/gfx_gbfxc_rng.test.mjs tests/gfx_xb7_qa.test.mjs tests/gfx_xb5bpln_contract.test.mjs tests/fix2fu_programs.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/tools/script_hygiene.test.mjs ; a3-final.log / a3-final.command.json |
| selector-plan | 180 | 0 | 2.251 | node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 68a64a1c6281361cc10f8b5d96b53d89cf637d4e --json --no-cache ; selector-plan.log / selector-plan.command.json |
| a1-base | 600 | 1 | 0.782 | node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/gfx_xb10pf_base_tree.test.mjs tests/gfx_xb10pf_ports.test.mjs ; a1-base.log / a1-base.command.json |
| selector-plan-final | 180 | 0 | 1.688 | node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 68a64a1c6281361cc10f8b5d96b53d89cf637d4e --json --no-cache ; selector-plan-final.log / selector-plan-final.command.json |
| a3-base-replay | 1200 | 0 | 1.644 | node --import ./tests/net/register.mjs --test --test-reporter=tap --test-name-pattern '^(?:GBRc actual perf CLI: boot and every ABBA cell propagate bound before 1800ms and 60-frame windows\|GBRc actual CLIs: boot rejection retained as FAILED cell; invalid perf flag rejected before launch\|GBRc actual golden CLI: bound reaches boot, warmup, every image, clips and both sides of ablations)$' tests/gfx_xb10ardy_street.test.mjs ; a3-base-replay.log / a3-base-replay.command.json |
| a1-runtime-before | 600 | 1 | 0.58 | node --import ./tests/net/register.mjs --test --test-reporter=tap --test-name-pattern 'mirrored runtime links serve' tests/gfx_xb10pf_base_tree.test.mjs ; a1-runtime-before.log / a1-runtime-before.command.json |
| a1-candidate | 600 | 0 | 2.136 | node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/gfx_xb10pf_base_tree.test.mjs tests/gfx_xb10pf_ports.test.mjs ; a1-candidate.log / a1-candidate.command.json |
| a3-final-serial | 1200 | 0 | 25.941 | node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/gfx_xb10a_probe.test.mjs tests/gfx_xb10a_control.test.mjs tests/gfx_xb10a_perf.test.mjs tests/gfx_xb10a_residual.test.mjs tests/gfx_xb10a_followup.test.mjs tests/gfx_xb10a_bundle.test.mjs tests/gfx_xb10ardy_street.test.mjs tests/gfx_xb10b_p3_barrier.test.mjs tests/gfx_gbfxa_late.test.mjs tests/gfx_golden_tools.test.mjs tests/gfx_perf_gate.test.mjs tests/gfx_gbfxc_rng.test.mjs tests/gfx_xb7_qa.test.mjs tests/gfx_xb5bpln_contract.test.mjs tests/fix2fu_programs.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/tools/script_hygiene.test.mjs ; a3-final-serial.log / a3-final-serial.command.json |
| selector-run | 2400 | 1 | 1175.391 | node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 68a64a1c6281361cc10f8b5d96b53d89cf637d4e --run ; selector-run.log / selector-run.command.json |
| a1-final-2 | 600 | 0 | 2.418 | node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/gfx_xb10pf_base_tree.test.mjs tests/gfx_xb10pf_ports.test.mjs ; a1-final-2.log / a1-final-2.command.json |
| a1-final-3 | 600 | 0 | 2.458 | node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb10pf_base_tree.test.mjs tests/gfx_xb10pf_ports.test.mjs ; a1-final-3.log / a1-final-3.command.json |
| a1-plain | 600 | 0 | 2.222 | node --test --test-concurrency=1 --test-reporter=tap tests/gfx_xb10pf_base_tree.test.mjs tests/gfx_xb10pf_ports.test.mjs ; a1-plain.log / a1-plain.command.json |
| commit-code | 120 | 0 | 0.071 | git commit --file /Users/macstudio/hp-world-work/jobs-out/XB10PF/commit-message.txt ; commit-code.log / commit-code.command.json |
| a1-base-final | 600 | 1 | 0.735 | node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/gfx_xb10pf_base_tree.test.mjs tests/gfx_xb10pf_ports.test.mjs ; a1-base-final.log / a1-base-final.command.json |
| parity-build-base | 180 | 1 | 0.121 | node tools/qa/gfx/xb10_base_tree.mjs --sha 4685a61c8e7d937ad6acfdc488a894e808baa910 --like . --out /Users/macstudio/hp-world-work/jobs-out/XB10PF/base-tree ; parity-build-base.log / parity-build-base.command.json |
| selector-base-watchdog | 40 | 1 | 6.083 | node /Users/macstudio/hp-world-work/jobs-out/XB10PF/replay-watchdog.mjs ; selector-base-watchdog.log / selector-base-watchdog.command.json |
| selector-base-env-1 | 300 | 1 | 2.274 | node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap --test-name-pattern '^(?:A14: no remaining old icon folder or sprite references outside documentation history\|NX86 actual original consumer passes inside a three-slot outer environment\|NX86 supervisor reaps detached descendants and removes owned fixtures on (?:failure\|abort\|deadline))$' tests/a14_phone_icons.test.mjs tests/nx86_mackit_negative_fixture.test.mjs ; selector-base-env-1.log / selector-base-env-1.command.json |
| runtime-inventory | 30 | 0 | 0.072 | node /Users/macstudio/hp-world-work/jobs-out/XB10PF/inventory.mjs ; runtime-inventory.log / runtime-inventory.command.json |
| a3-base-serial | 1200 | 0 | 25.514 | node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/gfx_xb10a_probe.test.mjs tests/gfx_xb10a_control.test.mjs tests/gfx_xb10a_perf.test.mjs tests/gfx_xb10a_residual.test.mjs tests/gfx_xb10a_followup.test.mjs tests/gfx_xb10a_bundle.test.mjs tests/gfx_xb10ardy_street.test.mjs tests/gfx_xb10b_p3_barrier.test.mjs tests/gfx_gbfxa_late.test.mjs tests/gfx_golden_tools.test.mjs tests/gfx_perf_gate.test.mjs tests/gfx_gbfxc_rng.test.mjs tests/gfx_xb7_qa.test.mjs tests/gfx_xb5bpln_contract.test.mjs tests/fix2fu_programs.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/tools/script_hygiene.test.mjs ; a3-base-serial.log / a3-base-serial.command.json |
| a1-complete-1 | 600 | 0 | 3.008 | node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/gfx_xb10pf_base_tree.test.mjs tests/gfx_xb10pf_ports.test.mjs ; a1-complete-1.log / a1-complete-1.command.json |
| a14-final-replay | 300 | 0 | 1.955 | node --import ./tests/net/register.mjs --test --test-reporter=tap --test-name-pattern '^A14: no remaining old icon folder or sprite references outside documentation history$' tests/a14_phone_icons.test.mjs ; a14-final-replay.log / a14-final-replay.command.json |
| selector-base-env-2 | 300 | 1 | 135.276 | node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap --test-name-pattern '^(?:G16a generator: all182 exact outputs reproducible with ICN1,196 symbols,198 IDs and0 gaps\|I1e smoke timeout cleans a real detached grandchild before returning)$' tests/v2/g16a_ingestion.test.mjs tests/v2/i1e_activation.test.mjs ; selector-base-env-2.log / selector-base-env-2.command.json |
| a1-complete-2 | 600 | 0 | 2.83 | node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb10pf_base_tree.test.mjs tests/gfx_xb10pf_ports.test.mjs ; a1-complete-2.log / a1-complete-2.command.json |
| a1-complete-3 | 600 | 0 | 4.976 | node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb10pf_base_tree.test.mjs tests/gfx_xb10pf_ports.test.mjs ; a1-complete-3.log / a1-complete-3.command.json |
| a1-complete-plain | 600 | 0 | 3.036 | node --test --test-concurrency=1 --test-reporter=tap tests/gfx_xb10pf_base_tree.test.mjs tests/gfx_xb10pf_ports.test.mjs ; a1-complete-plain.log / a1-complete-plain.command.json |
| cleanup-selector-v2 | 90 | 0 | 15.95 | node /Users/macstudio/hp-world-work/jobs-out/XB10PF/cleanup-workers.mjs selector-run ; cleanup-selector-v2.log / cleanup-selector-v2.command.json |
| cleanup-base-v2 | 90 | 0 | 10.909 | node /Users/macstudio/hp-world-work/jobs-out/XB10PF/cleanup-workers.mjs selector-base-env-2 ; cleanup-base-v2.log / cleanup-base-v2.command.json |
| commit-tests | 120 | 0 | 0.087 | git commit --file /Users/macstudio/hp-world-work/jobs-out/XB10PF/commit-tests-message.txt ; commit-tests.log / commit-tests.command.json |
| parity-build-committed-final | 180 | 1 | 0.106 | node tools/qa/gfx/xb10_base_tree.mjs --sha b9af2ad4304c7637d881b7ca2a4eb77c4ca03d9f --like . --out /Users/macstudio/hp-world-work/jobs-out/XB10PF/base-tree ; parity-build-committed-final.log / parity-build-committed-final.command.json |
| selector-base-env-3 | 300 | 1 | 0.677 | node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap --test-name-pattern '^(?:NX07 migration scope: migration 220 target accepts current catch-up\|NX07 migration scope: G9r migration 240 target accepts current catch-up)$' tests/v2/nx07_migration_scope.test.mjs ; selector-base-env-3.log / selector-base-env-3.command.json |
| a1-base-complete | 600 | 1 | 1.105 | node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/gfx_xb10pf_base_tree.test.mjs tests/gfx_xb10pf_ports.test.mjs ; a1-base-complete.log / a1-base-complete.command.json |
| selector-base-env-4 | 300 | 1 | 35.499 | node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap --test-name-pattern '^(?:NX46 portable ICN1-complete generation is deterministic and matches all 182 current outputs\|NX75 lifetime: (?:actual NX07 target cancellation drains startup before the next target\|actual G7 startup cancellation closes the acquired DB before game mode starts\|acquisition, assertion and cleanup faults retain ownership and rejection\|parent exit and deadline both reap detached owners before scratch removal))$' tests/v2/nx46_so_release_metadata.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs ; selector-base-env-4.log / selector-base-env-4.command.json |
| scope-check-initial | 120 | 1 | 0.232 | node /Users/macstudio/hp-world-work/jobs-out/XB10PF/check-scope.mjs ; scope-check-initial.log / scope-check-initial.command.json |
| scope-check-code | 120 | 0 | 2.11 | node /Users/macstudio/hp-world-work/jobs-out/XB10PF/check-scope.mjs ; scope-check-code.log / scope-check-code.command.json |
| report-draft | 120 | 0 | 0.086 | node /Users/macstudio/hp-world-work/jobs-out/XB10PF/write-report.mjs ; report-draft.log / report-draft.command.json |
| selector-plan-deliverable | 180 | 0 | 1.788 | node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 68a64a1c6281361cc10f8b5d96b53d89cf637d4e --json --no-cache ; selector-plan-deliverable.log / selector-plan-deliverable.command.json |
| scope-check-report | 120 | 0 | 2.051 | node /Users/macstudio/hp-world-work/jobs-out/XB10PF/check-scope.mjs ; scope-check-report.log / scope-check-report.command.json |
| selector-run-final | 2400 | 1 | 764.988 | node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 68a64a1c6281361cc10f8b5d96b53d89cf637d4e --run --concurrency 1 ; selector-run-final.log / selector-run-final.command.json |
| selector-watcher-final | 2400 | 0 | 764.69 | node /Users/macstudio/hp-world-work/jobs-out/XB10PF/watch-selector.mjs selector-run-final ; selector-watcher-final.log / selector-watcher-final.command.json |
| selector-base-env-5 | 600 | 1 | 129.433 | node --test --test-concurrency=1 --test-reporter=tap --test-name-pattern '^(?:kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD\|deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản)$' tests/pages/build_pages.test.mjs ; selector-base-env-5.log / selector-base-env-5.command.json |
| census-final | 300 | 0 | 7.286 | node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/tools/script_hygiene.test.mjs ; census-final.log / census-final.command.json |
| brand-cli | 120 | 0 | 16.594 | node tools/ci_brand_grep.mjs ; brand-cli.log / brand-cli.command.json |
| selector-base-env-6 | 180 | 1 | 0.342 | node --test --test-concurrency=1 --test-reporter=tap --test-name-pattern '^NX48 SHA-256 object-format repositories use their Git blob algorithm$' tests/v2/nx48_asset_manifest.test.mjs ; selector-base-env-6.log / selector-base-env-6.command.json |
| failure-cause-check | 60 | 0 | 0.082 | node /Users/macstudio/hp-world-work/jobs-out/XB10PF/verify-failure-causes.mjs ; failure-cause-check.log / failure-cause-check.command.json |
| failure-cause-check-final | 60 | 0 | 0.065 | node /Users/macstudio/hp-world-work/jobs-out/XB10PF/verify-failure-causes.mjs ; failure-cause-check-final.log / failure-cause-check-final.command.json |
| report-final | 120 | 0 | 0.082 | node /Users/macstudio/hp-world-work/jobs-out/XB10PF/write-report.mjs ; report-final.log / report-final.command.json |
| scope-check-final | 120 | 0 | 1.747 | node /Users/macstudio/hp-world-work/jobs-out/XB10PF/check-scope.mjs ; scope-check-final.log / scope-check-final.command.json |
| artifact-check | 120 | 0 | 0.085 | node /Users/macstudio/hp-world-work/jobs-out/XB10PF/check-artifacts.mjs ; artifact-check.log / artifact-check.command.json |

## XB10PFR (2026-11-17)

Asset `9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e` đã có trong Git cục bộ; cache tạo mới, 2810 tệp hard-link runtime, base-tree thoát 0. Boot probe T1 đạt 58,221 giây, không có lỗi trang/console/HTTP.

Lượt self-parity này: 47/48 view RGBA trùng tuyệt đối trên T1/T3; tập SHA nguồn chương trình bằng nhau; self-control chưa đạt. Tổng 1656.135 giây; không loại view, rebaseline hay chuẩn hóa pixel. Không đổi harness/product. Chi tiết, giới hạn và kết luận hiện hành: [docs/XB10PFR_REPORT.md](XB10PFR_REPORT.md). Dòng STATUS cuối bên dưới được giữ nguyên như lịch sử của XB10PF.

STATUS: NO-GO: PARTIAL: A2 blocked by 1884 missing runtime inputs; 0/48 comparisons
