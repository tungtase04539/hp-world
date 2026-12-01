# V2FIX2F — T0 attribution and scoped G15 parity

GO for A1–A4. T0 meets the original program/key limits on the pinned base. G15 concrete/metal/soft renders and draw counts are identical at T2/T3 across all fixed repeats and BASE comparisons. The broader selector retains the base/env and transient failures documented below.

Generated 2026-11-13T18:01:30.060194+00:00. Evidence root E: `/Users/macstudio/hp-world-work/jobs-out/V2FIX2F`. Artifact paths below are relative to E unless stated otherwise.

Pinned BASE: `d50043ab5e4e422eaeaf0c7d8864c3e6ef3b79c6`. The required first `git merge --no-ff fix/V2FIX2` was already up to date because that local name pointed to the older ancestor. Then `mac/V2FIX2` / `7adcce66508b74eccf488776879808524018096c` was merged without conflicts, retaining the pinned-base side, in `51c2bef5e350c1c4d982077c11dd27a94c5b6076` on `mac/V2FIX2F`.

The three source snapshots are BASE, BASE + the attached rel1711 patch only, and BASE + that patch + V2FIX2. The patch changes only V2_DEFAULT and its release-test expectation in the evidence snapshots. The delivered branch retains V2_DEFAULT=false. ASSETS_SHA is `0120be106238e95d8db230ce960061a1defa15ec`; one local git-archive payload supplies every source variant, with external requests blocked. See `evidence/provenance.json`, `evidence/source_audit.json`, and `setup.py`.

All graphics numbers below have observed `__hp.tier` in the Tier column and GPU alias **SW** = exact observed `__hp.gpu`: `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver)`. Runtime is macOS arm64 / Node v24.22.2 / Chromium 157.0.8103.51. These are SwiftShader CPU functional/image/resource observations, with no native GPU performance or new art approval.

**A1/A2 — controlled T0 matrix.** Each cell is the maximum renderer program count across the same six views. programsOverBase = max(0, max(active programs) − max(off programs)), as in budget.evaluate; it is not a union-key count. Each source variant has two independent default and ?v2=0 boots. BASE additionally has two ?v2=1 boots so its enabled cost is comparable to the flipped defaults.

| Source | Observed tier | GPU | Repeat 1 active − off = increment | Repeat 2 active − off = increment | Limit | Kill-switch keys added / removed vs BASE |
| --- | ---: | --- | --- | --- | ---: | --- |
| BASE (?v2=1) | 0 | SW | 106−104=2 | 106−104=2 | 4 | 0 / 0 |
| FLIP patch only (default) | 0 | SW | 106−104=2 | 105−104=1 | 4 | 0 / 0 |
| FLIP + V2FIX2 (default) | 0 | SW | 105−104=1 | 106−104=2 | 4 | 0 / 0 |

BASE default is legacy and reaches 104 in both repeats, with enabled=false. Every one of the six ?v2=0 captures reaches 104 and has the same complete union key set (SHA256 `75c04c1ac7b4…`; full digest in t0_summary.json). Fixed off matches both BASE off repeats and both patch-only off repeats exactly. T0 P1, P2 and the P5 programsOverBase evaluator row all PASS in both fixed repeats, without using a breach exemption.

The one-program enabled variance is cache key `d28a8837f6dc…`, named `g5f_bus_display`, attributed to the transit bus display and cached/unowned entries. Patch-only repeat 1 and fixed repeat 2 both reach 106 and have identical key sets; patch-only repeat 2 and fixed repeat 1 both reach 105 and have identical key sets. The fixed source therefore reproduces the patch-only range with exact cross-repeat key matches.

Cause verdict: this controlled matrix shows no T0 regression caused by V2FIX2. Its sharing helper still executes only at T2/T3, and the T0/T1 producer identity regression remains green. The historical 101−93=8 / eleven-key result from V2FIX2 is not reproduced on this task’s pinned base; these measurements do not establish that rel1711 alone caused that older 93-program census. Its old unmatched denominator is not used as a current acceptance comparison. Current T0 meets the original program/key limits directly.

Full raw keys, shader hashes, owners, both sides of every key difference, per-boot tier/GPU, and evaluator rows: `evidence/t0_key_tables.json`, `evidence/t0_key_tables.md`, `evidence/t0_summary.json`. The supplied V2DEFb report/cost/attribution and rel1711 patch remain read-only inputs, hashed in source_audit.json.

**A3 — G15-only P3/P4.** Each tier has four independently launched BASE-on boots and three adjacent BASE-vs-BASE comparisons (1→2, 2→3, 3→4), followed by two fixed-default boots. Each fixed boot is compared with all four BASE boots: eight comparisons × seven views per tier. The noise envelope is measured per view and logical subsystem/prefix/material row; a streaming allowance cannot excuse a G15 triangle change.

The original six views are cam_spawn, pano_001_h270, pano_014_h180, cam_high_lake, cam_street_low, game_6. A seventh, g15_soft_opera_tea, is authored from the real opera tea-stall placement: (23.6,74.57), yaw π/4, pitch 0.1, distance 0.1. The six-view pilot contained no drawn soft bucket; it was excluded and the complete matrix uses all seven views. A separate soft-only pilot confirmed visible, nonempty soft geometry; it is also excluded from the matrix totals. View definitions are in `street_views.json`.

P4 uses actual main-pass draw attribution. P3 additionally renders the actual three G15 materials alone with the existing camera/lights/fog/environment, using temporary layers, no shadow or post pass, and restoring all state. These diagnostic renders happen after the full program census and retain the original material instances and geometry. Full-scene screenshots and outside-scope deltas remain in evidence; they are not new whole-scene visual approval.

| Observed tier | GPU | BASE noise comparisons | Fixed-vs-BASE comparisons | Max G15 call delta | Max G15 triangle delta | Differing G15 pixels | Max G15 ΔE | P3 / P4 |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 2 | SW | 3 | 8 | 0 | 0 | 0 | 0 | PASS / PASS |
| 3 | SW | 3 | 8 | 0 | 0 | 0 | 0 | PASS / PASS |

All six scoped logical rows occur at both tiers:

| Subsystem | Mesh prefix | Material |
| --- | --- | --- |
| street | g15-cell:0:-1:concrete | g15.street.concrete |
| street | g15-cell:-1:0:metal | g15.street.metal |
| street | g15-cell:0:0:metal | g15.street.metal |
| street | g15-cell:2:-3:concrete | g15.street.concrete |
| street | g15-cell:2:-3:metal | g15.street.metal |
| street | g15-cell:0:0:soft | g15.street.soft |

Measured streaming envelope maxima below are absolute per logical row, not summed subsystem budgets. NPC/traffic rows have no positive measured spread in these BASE comparisons; no positive allowance is invented. All raw rows, including zero bounds and any outside-scope candidate deltas, are retained.

| Observed tier | GPU | Noise source | Max absolute calls | Max absolute triangles |
| ---: | --- | --- | ---: | ---: |
| 2 | SW | bus | 1 | 1412 |
| 2 | SW | real_shop_signs_streamed | 0 | 18 |
| 3 | SW | bus | 1 | 1412 |

The widened BASE full-scene cam_spawn envelope makes the streaming/image distinction explicit:

| Observed tier | GPU | Max differing full-scene pixels | Max full-scene ΔE | G15 pixel bound |
| ---: | --- | ---: | ---: | ---: |
| 2 | SW | 4968 | 79.16348385 | 0 |
| 3 | SW | 28314 | 79.16420506 | 0 |

Camera measurements and enabled feature/phone-app/material state match. All 26 accepted boots complete with no page errors, console errors, or failed requests. Evidence: `evidence/boots/`, `evidence/t0_runs.json`, `evidence/street_runs.json`, `evidence/street_T2.json`, `evidence/street_T3.json`, `evidence/street_summary.json`, and `analyze.mjs`. The coordinator runs at most two browsers; pilots used a third slot, and selected existing browser tests run one file at a time with headless launches. Each census has a 900-second child deadline and is awaited through browser/server close before its child exits.

**A4 — tests and syntax.**

- `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/v2fix2_programs.test.mjs tests/v2/i1c_world.test.mjs tests/v2/nx34b_vehicle_templates.test.mjs`: 62 pass, 0 fail, 0 skip. `evidence/acceptance-preload.tap`.
- `node --test tests/v2/v2fix2_programs.test.mjs`: 11 pass, 0 fail, 0 skip. Its first statement self-loads register; repository imports remain dynamic. `evidence/acceptance-plain-new.tap`.
- New fails-on-base regression: every streamed T2/T3 concrete/metal/soft bucket must have one program identity. On pinned BASE production source it fails substantively at T2 with `3 !== 1`; it passes after V2FIX2. Only the new test/tool/fixture harness is overlaid on the BASE archive; production modules remain pinned. `evidence/base-red.tap`, `evidence/base-red-overlay.json`.
- `node --check` passes for world_meshes.js, v2fix2_programs.mjs, and v2fix2_programs.test.mjs; `evidence/verification.json`. New QA tests also reject missing coverage, removed buckets, one changed G15 triangle hidden by large NPC variance, insufficient/reused BASE boots, mixed tier/GPU/views, and equal counts with different raw keys.
- An extra unpreloaded run of the two older v2 test files fails to resolve three on both current and BASE; their selected/preloaded mode above is green. The new file passes both modes. `evidence/acceptance-plain.tap`, `evidence/base-plain-legacy.tap`.

**Regression selector.** SELECTOR_FULL_SKIPPED: the pinned-base plan requests FULL because key_table.json reaches 47 tests (>40); the task forbids the full suite. The unchanged selector’s per-file reach/modes/stem rules plus the three named regressions produce a 559-file union. The explicit-file closure selects 584 files; the Mac quarantine excludes one unchanged watchdog test, so 583 files run, with concurrency=1 and per-file timeout=600000 ms. Quarantined tests were removed from the explicit changed-file input so the CLI does not mistakenly treat them as modified. See `evidence/selection.json` and `evidence/per_file_selection.json`.

Command (10800-second deadline, exceeding the required 90 minutes):

```text
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d50043ab5e4e422eaeaf0c7d8864c3e6ef3b79c6 --files-from /Users/macstudio/hp-world-work/jobs-out/V2FIX2F/evidence/selected_tests.txt --run --concurrency 1 --test-timeout 600000
```

The fallback CLI reports base=files because --files-from takes precedence; its manifest was computed against the pinned SHA above, not the stale noibo ref. A TEST_SELECT_WAIT slot notice was honored. No full suite was run.

```text
TEST_SELECT pass=6789 fail=95 files=583 ms=4624020 skip=19
```

Raw selector exit: 1. Each failed file below has matching underlying BASE failures or a documented successful targeted current/BASE rerun. Path, generated temporary-directory, timestamp, and duration differences are normalized only in the comparison aid; raw logs are unchanged. Explicit semantic reviews are recorded in `evidence/manual_base_review.json`. BASE is a detached checkout of the exact pinned SHA with the preinstalled dependencies linked, not a newer noibo ref. `evidence/selector.log`, `evidence/selector_exit.json`, `evidence/failure_comparison.json`.

| Selected failing file | Classification | BASE / rerun evidence |
| --- | --- | --- |
| server/test/i1a_economy.test.js | base/env | base-server-i1a.tap |
| server/test/i1e_internal.test.js | base/env | base-server-i1e.tap |
| server/test/nx140_gateway_seq_fuzz.test.js | base/env | base-server-nx140-soak.tap, base-server-nx140.tap |
| tests/doson_flagoff.test.mjs | base/env | base-root-initial.tap |
| tests/e10_hermetic_census.test.mjs | base/env | base-root-initial.tap |
| tests/gfx_ao1a_bake.test.mjs | base/env | base-root-initial.tap |
| tests/lm/m2l2_baodai.test.mjs | base/env | base-other.tap |
| tests/net/nx79_road_scope_lifetime.test.mjs | base/env | base-root-initial.tap |
| tests/nx20_hermetic_inputs.test.mjs | base/env | base-root-additional.tap |
| tests/nx225_hermetic_census.test.mjs | base/env | base-root-additional.tap |
| tests/nx86_mackit_negative_fixture.test.mjs | base/env | base-root-additional.tap |
| tests/pages/build_pages.test.mjs | base/env | base-pages.tap |
| tests/pages/glb_parts.test.mjs | base/env | base-pages.tap |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | base/env | base-pages.tap |
| tests/qa/nx265_d13_evidence.test.mjs | transient; rerun green | base-other.tap, current-nx265-rerun.tap, nx265_transient_proof.json |
| tests/ring_a_ne.test.mjs | base/env | base-root-additional.tap |
| tests/ring_a_sw.test.mjs | base/env | base-root-additional.tap |
| tests/ring_surface.test.mjs | base/env | base-root-additional.tap |
| tests/v2/fixtures/nxjc/rendered.test.mjs | base/env | base-nxjc.tap |
| tests/v2/g3a_isolation.test.mjs | base/env | base-v2-early.tap, base-v2-remaining.tap |
| tests/v2/g3c_isolation.test.mjs | base/env | base-v2-early.tap, base-v2-remaining.tap |
| tests/v2/g4a_isolation.test.mjs | base/env | base-v2-early.tap |
| tests/v2/g4b_isolation.test.mjs | base/env | base-v2-early.tap |
| tests/v2/g4c_isolation.test.mjs | base/env | base-v2-early.tap |
| tests/v2/g4d_isolation.test.mjs | base/env | base-v2-early.tap |
| tests/v2/g4e_isolation.test.mjs | base/env | base-v2-early.tap |
| tests/v2/i1e_activation.test.mjs | base/env | base-i1e.tap |
| tests/v2/nx07_migration_scope.test.mjs | base/env | base-v2-early.tap |
| tests/v2/nx08_phone_contract.test.mjs | base/env | base-v2-early.tap |
| tests/v2/nx21_port_isolation.test.mjs | base/env | base-v2-remaining.tap |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | base/env | base-v2-remaining.tap |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | base/env | base-v2-remaining.tap |
| tests/v2/nx81_authority_fixture_lifetime.test.mjs | base/env | base-v2-remaining.tap |

Pages refusal lists match BASE after mapping the unchanged world_meshes makeAtlas call from line 221 to line 243. NX83 failure predicates and semantic payloads match; child PID, duration, scratch/output names, and run-specific TAP digest differ. No text scanner or build policy was changed. NX265 initially times out a synthetic filesystem-probe child at 20000 ms; the current targeted rerun passes 64/64, and the same 64 case names pass on BASE with byte-identical test/probe/reporter/producer/view inputs. `evidence/nx265_transient_proof.json` preserves that distinction instead of relabelling the original timeout as a pass.

NX140 throw/reject replay assertions reproduce on BASE. Its seeded soak first passes in the three-case BASE file, then the same isolated case fails on both current and BASE with child-rss-ceiling/resource-baseline and zero handler faults. Both outcomes are retained in `evidence/base-server-nx140.tap`, `evidence/current-nx140-soak-rerun.tap`, and `evidence/base-server-nx140-soak.tap`; backend source is unchanged. No RSS limit is relaxed.

The TEST_SELECT_DARWIN_SKIP watchdog row is base/env and remains for Linux CI. The I1e /proc failure left two fixture processes alive in current and BASE runs; cleanup signalled only the four explicitly recorded PIDs, after checking their ancestry back to this session’s own launch and their cwd inside this worktree or E. The original failures remain failures; cleanup only lets the runners finish. `evidence/i1e_selector_cleanup.json`, `evidence/i1e_base_cleanup.json`.

Existing browser-capable selected files are listed in `evidence/selected_browser_candidates.json`; their existing headless paths were executed as selected, including DOM tests. Opt-in native lanes retain their original opt-in behavior. The native NXJc fixture reaches the same three-busy-GPU-slot timeout on BASE and current before browser launch; no lock owner was touched. Deployment-related tests use their existing stub/denial/dry-run fixtures and perform no release.

**Scope and handoff.** This follow-up changes only tools/qa/v2fix2_programs.mjs, tests/v2/v2fix2_programs.test.mjs, and docs/V2FIX2F_REPORT.md. The requested merge contributes the original six V2FIX2 files, including its historical report and two fixtures; those inherited files are not rewritten. Incidental: none. budget.js, mapdata.js, and the delivered flag.js remain byte-identical to the pinned base. The measured runtime SHA256 stays `98dc2b5b66e815e522150db5975eb3ec598ff09b1a72a8ccffdb93a4c03ba1c8`.

The scoped knowledge for future runs is to compare matched enabled/off denominators, preserve both key sets and source owners, require real coverage of each changed material bucket, and derive per-row noise from at least three BASE comparisons. Keep G15 pixel/count gates separate from streaming variation without hiding the outside-scope evidence. No broader visual acceptance is claimed.

Code is committed only on mac/V2FIX2F; the final commit is recorded in evidence/commit.json. Both requested reports contain identical bytes. No push, deployment, service restart, install, network fetch, credential access, or child agent was used.

STATUS: GO
