# GBRhF — correction round (2026-11-13)

Branch: `mac/GBRhF`. Pinned base: `6ea6a01d971e0ec7f85681a73e44b265fe9f9e3a`. Evidence (E): `/Users/macstudio/hp-world-work/jobs-out/GBRhF`. Code commit: `9865f0e0ffa6c6c64287150815115efc5eaae476`.

F1 passes all 74 focused tests. F2 has executed all 521 selected files in bounded shards and classified the night case as flaky. Under the specified F1+F2 acceptance rule, this round is GO. One additional read-only FFU fixture case outside the four-file F1 acceptance remains red; its precise baseline comparison and verified proposed patch are recorded below. The WRITE_SET was preserved.

RESIDENCY_LIVE: T1 PASS T2M FAIL

## Integration and scope

`fix/GBRh` was stale at `f75671df8f3e163597c2ea6ae0e1f7b3f0306722`; the required `git merge --no-ff fix/GBRh` returned `Already up to date.` The delivered `mac/GBRh` was `1ab36cb44fae56d9d38b7bce5eecd701716ba5af`. Merged that delivery on this job's branch as `e41b430ff`, without moving either source ref. The only conflict was the appended KNOWLEDGE sections; both XB10PF and GBRh were retained. `grep -c createStreetResidency js/gfx/street/residency.js` returned **1**. Evidence: `evidence/merge-fix.log`, `merge-delivery.log`, `code-state.json`.

Read CLAUDE.md, the relevant KNOWLEDGE entries, the delivered `docs/GBRh_REPORT.md`, and the original report in the named GBRh evidence directory. `phaseD/jobs/GBRh.md` is absent from this checkout and the delivered Git tree. This correction makes no runtime changes after the merge: residency, radii, the two inequalities and L remain as delivered. `budget.js`, planner (`place.js`, `context.js`), `cull.js`, `wires.js`, `street_data.js`, and all asset pins are byte-identical to the pinned base.

## F1 — cameras, diagnostics and provenance

The two named bounded geometry and post-XB5b9 provenance failures actually reside in `tests/gfx_xb5b6_contract.test.mjs`. They now receive an initial camera at (24,4,24), covering their cells. The other existing fixture environments retain their previous camera behavior.

GBRg also receives that camera. Its simulated external shared pool now grows during warm registration, after resident geometry and ink exist. Exposing an already oversized pool during preallocation correctly rejects demand before backing exists; that cannot satisfy the original assertions about a complete allocated owner. The new timing of this fixture growth exercises the same exact production error, all owner categories and both original inequalities with an in-radius set. All 54 GBRg assertions remain; no assertion was removed from any of the four files. The provenance test adds one assertion (179→180). Counts are supplementary evidence, not a substitute for the diff.

| Gate | Pass | Fail | Evidence |
| --- | ---: | ---: | --- |
| Pinned base, four original files | 60 | 0 | `f1-base-registered.tap`, `f1-base-exact-preloaded.log` |
| Merged delivery, four original files | 53 | 7 | `f1-merged.tap` |
| Final, four original files | 60 | 0 | `f1-final-exact-preloaded.log` |
| Final plus both residency files and new regression | 74 | 0 | `f1-final.tap` |
| Residency files + new regression, plain Node | 14 | 0 | `residency-plain.tap` |
| XB5b6 with explicit pinned-base provenance root | 20 | 0 | `provenance-base-control.tap` |
| Census (E10 and NX225) | 8 | 0 | `census.tap` |

The exact requested `node --test tests/gfx_gbrg_resources.test.mjs tests/gfx_xb5b6_contract.test.mjs tests/gfx_xb5b8_contract.test.mjs tests/gfx_xb5b9_contract.test.mjs` was recorded without extra preloading first: all four files fail import resolution (`three`) on this Mac. The meaningful baseline/final runs use the same command with the repository register added to NODE_OPTIONS, retaining the supplied Mac compatibility preload. Explicit `--import ./tests/net/register.mjs` controls also pass. No dependencies were installed.

The packet's inherited `budget CLI exits zero only for complete measured fixture…` failure stays out of scope; it **does not reproduce** on this pinned Mac base or final branch (PASS/PASS). It was not changed.

Provenance old→new:

| Expectation | Pinned base | Final merged source |
| --- | --- | --- |
| XB5b8 normalized `render.js` SHA-256 | `2d8c3a229490ac130ca20851b2cdc1566f243c67406b2576c892f9f92e5fba47` | `54e9270a23cadd3e5ac475ecb72b28fbe860e55e8b1b3c1f3131d2d1b9109020` |
| Post-XB5b9 protected `index.js` SHA-256 | `f7099899ec3a3d2f251e58ea8d697057090cd46cd5717d13745f557fab03de04` | `05067a174824aa355a288213186d3748a97e94e7330bbc382293e026d0eaf922` |
| `meshes.js` SHA-256 (unchanged) | `689e68f76261f82243520cf817f7cc5140f8332c14c8561692117a313506a36d` | same |

The normalized render pin arrives with the merge; its two existing import normalizations are unchanged. The post-XB5b9 test now pins the changed composition entry explicitly, while its six other protected sources still compare against the supplied base and every wire attribute still compares against constructed reference arrays. Measured wire/CPU source hashes in `gfx_xb5b9_contract.test.mjs` remain valid and unchanged; no measured asset provenance was repinned.

New regression: `tests/fixtures/gfx_gbrh/gbrhf_diagnostics.test.mjs`. Its first statement self-loads the register; all repo imports are dynamic. A near cell must allocate actual wire backing and become ready despite a distant 53,040,624-byte whole-world demand. Moving into the oversized cell must preserve the exact error and rejected-admission diagnostic. It passes plain and with --import on the branch; on the pinned base it fails at `await api.ready` with the actual whole-profile budget error and 53,040,624 CPU bytes against unchanged L=50,331,648, not an import/setup failure. Evidence: `regression-base.tap`, `regression-plain.tap`, `regression-registered.tap`.

## F2 — bounded selector and night flake

Final selector plan: `TEST_SELECT_INFO base=6ea6a01d971e0ec7f85681a73e44b265fe9f9e3a changed=14 selected=521/1633 full=no graph_ms=1516 parsed=4819 reparsed=4819`. The selection is unchanged from the initial 521-file plan after the report and knowledge append.

The original selector CLI ran with `--base <pinned> --files tests/fixtures/gfx_gbrh/gbrhf_diagnostics.test.mjs --run --concurrency 1 --test-timeout 840000`, under `timeout 900`. The remaining selected files are individually sharded through that selector's exported `runTests` with its unchanged reporter, grouping, serial rules and register handling; each invocation is bounded by `timeout 900`, with at most two shard processes. The CLI has no native shard flag; re-running its dependency closure for every test would repeatedly execute unrelated shared census consumers. Exact scripts, selection JSON, per-shard logs and totals are retained in E. No full suite is run. Existing selected browser tests run headless with installed Chrome; this is regression execution, not a GPU performance certificate.

Night 1280 px classification: **FLAKY / base-env**, not a branch-only regression. Five complete suite replays per side: base night PASS/PASS/PASS/PASS/FAIL; branch FAIL/PASS/PASS/FAIL/FAIL. The failing assertion is `flag off stays identical after cups CSS has loaded`; both have identical SVG geometry differences (e.g. width/height 18→0). Other viewport/theme subtests can also flake; these counts refer specifically to 1280 px night. Evidence: `g17b-classification.json`, `g17b-base-{1..5}.tap`, `g17b-branch-{1..5}.tap`. No UI or test assertion was changed for this race.

All **521 unique selected files were executed**. The original 46-file scoped CLI reached its 900 s bound (exit 124) after the Linux-dependent watchdog's three assertion failures; it has no final footer. Its other 45 files were recovered as singleton shards, and the disjoint remaining 475 files also completed. No selected file was discarded. The aggregate of their **520 genuine footer records** is:

```text
TEST_SELECT_AGGREGATE pass=6166 fail=40 files=520 shard_ms=5168641 skip=17
SELECTOR_EXECUTED files=521 footer_files=520 base_env_timeout_files=1 full_suite=no
```

`shard_ms` sums per-file durations; it is not wall elapsed time or a fabricated footer for the timed-out CLI. One actual final shard line, for the inherited I1e activation failure, is:

```text
TEST_SELECT pass=10 fail=1 files=1 ms=846410
```

All 520 actual `TEST_SELECT` lines are in `selector-footers.log`; exact totals and complete file coverage are checked by `summarize_selector.py` and `selector-summary.json`. The watchdog's three observed assertion failures and deadline cancellation are **additional** to the missing-footer aggregate above. The same three named `/proc` failures and hang reproduce in the 180 s pinned-base control (`base-fix2fu-watchdog.log`); they are base/env, not successful test coverage.

Baseline comparison of every failed completed file (pass/fail counts):

| File | Branch pass/fail | Base pass/fail | Classification |
| --- | ---: | ---: | --- |
| `server/test/i1a_economy.test.js` | 6/1 | 6/1 | base/env |
| `server/test/i1e_internal.test.js` | 6/1 | 6/1 | base/env |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 0/3 | 0/3 | base/env |
| `server/test/nx170_actor_gate.test.js` | 7/1 | 7/1 | base/env |
| `server/test/nx196_platform_gate.test.js` | 7/1 | 7/1 | base/env |
| `server/test/nx197_social_gate.test.js` | 17/1 | 17/1 | base/env |
| `server/test/nx203_safety_routes.test.js` | 17/1 | 17/1 | base/env |
| `tests/gfx_xb5b8ffu.test.mjs` | 11/1 | 12/0 | read-only branch regression |
| `tests/gfx_xb5bsl_slices.test.mjs` | 12/1 | 12/1 | base/env |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 2/4 | 2/4 | base/env |
| `tests/pages/build_pages.test.mjs` | 32/2 | 32/2 | base/env |
| `tests/pages/glb_parts.test.mjs` | 9/1 | 9/1 | base/env |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 1/3 | 1/3 | base/env |
| `tests/v2/g17b_cups_tab_dom.test.mjs` | 93/3 | 92/4 | flaky/base-env |
| `tests/v2/i1e_activation.test.mjs` | 10/1 | 10/1 | base/env |
| `tests/v2/nx07_migration_scope.test.mjs` | 1/2 | 1/2 | base/env |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 2/4 | 2/4 | base/env |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 0/8 | 0/8 | base/env |
| `tests/v2/sevb_shelter.test.mjs` | 15/1 | 15/1 | base/env |

All cases labeled base/env reproduce the same named failures on the pinned base. This includes Linux `/proc`, `/work` and `prctl` assumptions, inherited memory/source hash checks, missing local assets and the pre-existing shelter assertion. G17b has varying failure counts because of its separately verified flake. The two Pages build assertions have exactly the same **731 distinct source-context findings** on both sides, with no branch-only finding. No source/build checker was edited to obtain an exemption. Full evidence: `base-comparison.json`, the paired candidate/base logs and the five-per-side DOM controls.

The I1e activation fixture emitted all eleven test results but retained its detached child and grandchild after its `/proc` collector failed. The branch remained bounded by 900 s; the base control used a 180 s child bound and finished with 10 pass/1 fail. Before terminating each of those four owned fixture processes, a fresh PID ancestry chain to this session's unique exec/log owner and each cwd inside ROOT/E were verified. Only the individually verified PIDs received SIGTERM, leaf first; the original failure stayed red. The parent runs then closed and reported their results. The verification and signals are recorded in `owned-fixture-cleanup.json` and `owned-fixture-cleanup-base.json`; no other job's process was signaled.

Additional read-only regression: `tests/gfx_xb5b8ffu.test.mjs:60`, **“composed resources account for every atlas page and retained source buffer”**, is 12/0 on base and 11/1 on the branch. It awaits an owner without a camera and then reads `stats.diagnostics.signs.pages` (null at line 68). This is the eighth contract failure already recorded in the delivered GBRh report, outside the four files named for F1 acceptance. It is **not base/env**. A verified fixture-only patch is E/`ffu-fixture.patch`: supply a camera, count the existing extra warm texture (+1) and its RGBA backing (+4 B), retaining the rest of the accounting checks. Its isolated corrected case passes (`ffu-proposed-witness.log`). No permission to expand the WRITE_SET was received, so the repository file is unchanged. This outstanding fixture is reported explicitly; GO here follows the task's stated F1+F2 rule and does not assert that every branch test is green.

## F3 — first-ready and admission margin (CPU only)

Fresh T1 320×180/DPR1 first-ready comparisons ran with installed Chrome and verified SwiftShader. The harness derives its server, launch arguments and readiness observation from the supplied MAC_ATTACH `measure.mjs`; the modified copy is E/first_ready.mjs. It blocks external network requests, uses an ephemeral loopback port, preserves the actual street plan and budget, and closes its browser and server. There are no real-GPU frame or Metal/T3 claims here.

| Observation | Pinned base | Final branch |
| --- | ---: | ---: |
| firstReady ms from navigation (waiter resolution) | not reached (`null`) | 181,368.6 |
| firstReady ms from configureSession | not reached (`null`) | 153,019.7 |
| raw firstReadyAtMs stamp | `null` | 181,171.4 |
| First plan ms | 109,146.0 | 123,027.8 |
| Result | original resident-budget rejection at 444,621.6 ms | PASS |

The base fails the actual production resource check before first-ready; its failure time is not a first-ready latency. The branch's 600 s configureSession stop margin is 446,980.3 ms. Both browsers report TIER=1 and the verified ANGLE SwiftShader CPU renderer; both browser/server cleanup flags are true. Both have 0 page errors. Missing local inputs produced 36/24 HTTP errors (base/branch), retained in the JSON; these runs use the existing fallbacks and do not certify complete asset publication. Branch first-ready has pendingCells=pendingPages=0 and unchanged resource checks fit. These are one fresh run per side on a shared host, not hardware performance acceptance. Evidence: `first-ready-base.json`, `first-ready-branch.json`, their progress JSONL/logs, and `harness-provenance.json`.

The Node boundary/held-upload probe confirms T1 lettering is absent at 150.01 m, admitted at exactly r=150 m, retained at 165 m, and evicted at 165.01 m. Placeholder→lettering prefetch/admission margin is **0 m**; existing eviction hysteresis is 15 m. The synthetic upload witness had a 1.851 ms held-placeholder→painted transition with the same material and pending cells/pages 1/1→0/0. This synthetic Node delay is not live rendering latency. Evidence: `admission-margin.json`. No prefetch extension was added: it would change mandatory in-radius demand and require fresh residency/headroom proof beyond the fixture correction. Budgets are unchanged.

## F4 — publication prerequisite

T2M remains outside this correction: the delivered live witness reaches 4,320 decal descriptors and rejects `missing published decal art`; texManifest lacks the published albedo full/lite rows required by decal_render.js. No art was synthesized, descriptors dropped, policy bypassed or assets repinned. T2M must be rerun after asset publication. The delivered T1 CPU residency/drive PASS and T2M FAIL are retained; real-GPU frames and Metal T1/T3 remain GBRhM.

## Incidental and delivery

No incidental census/registry/snapshot edit was needed. KNOWLEDGE.md contains `## GBRhF (2026-11-13)`. New code/test text has no Vietnamese JS literal. Scope audit: `scope-audit.json` PASS; forbidden sources and asset pins are unchanged, the regression self-loads its register, and its new source is ASCII. Only this branch was committed. No push, deploy, release, installation, external fetch or child agent was used.

STATUS: GO
