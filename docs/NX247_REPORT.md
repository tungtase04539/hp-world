# NX247 — Traffic headlight visibility and scene membership

Cached traffic meshes now contribute sources only while their current parent chain reaches the configured scene and every node through that scene has visibility other than false. Showing or reattaching an existing cached mesh restores its sources on the next eligible update. New meshes still require explicit discovery through setScene.

## Source identity and scope

- Initial HEAD and pinned base: `97e97eaf5433f7f7cdb9e4aac082621014baf31d`; own branch: `mac/NX247`.
- Checkout: `/Users/macstudio/hp-world-work/macq/wt/NX247`.
- Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX247/`; Node `v24.22.2`, native Darwin arm64.
- Start: 2026-11-12 11:47:47 UTC. Feature work was complete before 11:52:57 UTC, within the T+85 feature stop. Subsequent work was validation and reporting.
- Only the authorized production file, new test and this report changed. Commit identity and final clean status are retained in `commit.txt` and `self_review.md`.

| Source | SHA-256 |
| --- | --- |
| Base headlights.js | `47be3b5b0baf4fd86545ad657ed95b5c8f44390d5a986ca465a4de01f2ce67fc` |
| Final headlights.js | `de47ac31aaf89bd505db0d89e537e3357bf12931f97a3ba33254be8bf19b9988` |
| New regression, identical for valid base-red and final runs | `40f3c1334a060bbd44eb3f3d7349b39fad994cf341601aba2a544052b8672aa4` |

All 16 dispatch source hashes are in `source-hashes-base.json`; final protected-file comparisons are in `audit.json`. The source change is one closure helper and replacement of the mesh eligibility guard. `policy-proof.json` verifies every other production byte equals the pinned base, including discovery, caps, radius, seeds, classes, selection, transform arithmetic, source fields, pooling, early-outs and disposal.

## Root cause and TASK evidence

The old update checked only mesh.visible. A cached mesh under a hidden parent or outside the configured scene still entered instance selection, emitted a head/tail pair and could occupy nearer cap slots. The new parent walk runs before instance buffers or cap candidates are read. It allocates no per-frame collection and calls neither traversal nor world-matrix update methods.

| TASK | Result and evidence |
| --- | --- |
| 1 | PASS: all ancestor visibility levels, scene visibility, detached meshes/subtrees, foreign scenes and reattachment; next-update restoration without setScene. `final.tap` cases 1–3 and 9. |
| 2 | PASS: original policy/math bytes retained; exact baseline objects and pooled identity, inclusive radius and replacement order, night toggles, zero T0/T1 work, explicit discovery and scene reassignment. `policy-proof.json`, `final.tap` cases 4–13. |
| 3 | PASS: all three nonzero caps reject hidden/detached near vehicles before selecting visible farther vehicles. Rotated/scaled parents, multiple hidden levels, detach/reparent/reattach, night toggles, zero caps and seed stability are covered. Every intentional fixture edit precedes snapshots that assert input bytes and hierarchy/visibility properties unchanged by update. |
| 4 | PASS: real Three Scene, Group, InstancedMesh, matrices and attributes; fake class/counter spies only. Node-only feature tests. The complete visible baseline emits the same six objects/coordinates/types on base and final. No shader, material, traffic, intensity, look or scene artifact changes. |

## A0–A6 acceptance

| Gate | Result | Command/evidence |
| --- | --- | --- |
| A0 | PASS | CLAUDE.md and relevant XB4c/XB7/J8 KNOWLEDGE.md sections read. Exhaustive checkout discovery found no AGENTS.md or APPROACH_NX247.md. Five BASE source contracts pass with JS RegExp flag m; HEAD and hashes captured before edits. `preflight.command`, `requires.json`, `guidance-discovery.log`. Admission log markers were trusted upstream; no final_gate.log was read or synthesized. |
| A1 | PASS | Before edits, pinned-base/current product references and census/snapshot/allowlist/fixture enumerations saved in `census.txt` (419 lines). Existing caller already invokes headlights.setScene(scene). Existing class/cap fixtures need no row changes. |
| A2 | PASS | Valid unchanged-production run: 5 pass, 8 behavioral failures, 0 skip/TODO, exit 1; first case contains exactly the unwanted two-source pair under a hidden Group. Final: 13 pass, 0 fail/skip/TODO, exit 0. `base-red.tap`, `final.tap`, `behavior-evidence.json`. |
| A3 | PASS | Required unchanged neighbors: 14 pass, 0 fail/skip/TODO, exit 0. `neighbours.tap`. |
| A4 | PASS for required Node check; advisory render failure is base/env | waterbfs exit 0, all five destinations reachable. Both CPU software diag runs exit 1 with the same readiness/resource error signatures; details below. |
| A5 | PASS with complete frozen-selection coverage and individually proved base/env failures | full=false; 355/1479 files selected. The exact one-hour command timed out in the server group after 133 files completed; all 222 server files were then run through the unmodified exported selector runner with the same serial settings. Every selected file completed before committing; remaining failures match bounded base replays, and the one native abort has a successful full candidate replay with all outcomes retained; `base-env-comparison.json` covers all failed files and names. No selected test was removed. |
| A6 | PASS | Current REQUIRES 5/5 and Provides 2/2; syntax, whitespace, modified/untracked paths, protected hashes, validated brand allowlist and Vietnamese literal scan pass. `audit.json`, `diff-stat.txt`, `final.diff`. |

A preliminary new-test run exposed a helper assumption that Matrix4.elements was a typed array. The helper was corrected to encode plain Number arrays as Float64 bytes before the valid behavioral base-red run. That earlier failed helper run remains in `base-red-helper-error.tap` and is not the failing-first evidence.

Exact required commands (dl is the supplied local deadline helper; all evidence helpers are outside the checkout):

~~~bash
dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=540000 tests/gfx_nx247_headlight_visibility.test.mjs
dl 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=840000 tests/e10_hermetic_census.test.mjs tests/gfx_xb4c_headlights.test.mjs tests/gfx_xb7_look.test.mjs
dl 600 node tools/diag.mjs --port 57647 --quality lite --software
HPW_DEBUG_DIR=$OUT dl 180 node --import ./tests/net/register.mjs tools/waterbfs.mjs
dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 97e97eaf5433f7f7cdb9e4aac082621014baf31d --json --no-cache
dl 3600 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 97e97eaf5433f7f7cdb9e4aac082621014baf31d --run --no-cache
dl 3600 node "$OUT/resume-selected.mjs"
~~~

The regression command was identical on unchanged production and final code. The diagnostic command was identical on base and final, including owned port 57647. Additional bounded commands/exits are retained in `commands.tsv` and per-check `.command` / `.exit` files.

## Exact counts, bytes and transforms

The complete visible fixture visits five instances and selects three vehicles for six splats, with class seeds [217, 1, 2]. It asserts complete object equality, IDs/order, colors/types, direction components including signed zero, intensity/on fields and stable pooled object references on repeated updates. Both base and final pass this fixture.

| Vehicle | Head (x,y,z) | Tail (x,y,z) | Head type |
| --- | --- | --- | --- |
| Parented instance 0 | (21, 5.65, -22) | (19, 5.65, -22) | V_HEAD_HALOGEN |
| Parented/rotated instance 1 | (8, 3.65, -35) | (8, 3.65, -33) | V_HEAD_LED |
| Direct instance | (-3, 0.65, 10) | (-3, 0.65, 8) | V_HEAD_HALOGEN |

Its input snapshots compare 340 instance/aOpt bytes and 1,280 canonical Float64 matrix bytes, plus exact parent/children references, visibility descriptors and matrix flags. Matrix byte counts describe canonical encoding of Three Number arrays. These are deterministic equality checks, not memory or performance measurements.

| Profile | Selected vehicles | Visible instances visited | Splats | Instance/aOpt bytes compared |
| --- | --- | --- | --- | --- |
| T3 | 96 | 97 | 192 | 19,652 |
| T2 | 64 | 65 | 128 | 13,124 |
| T2M | 32 | 33 | 64 | 6,596 |

Each cap fixture also compares 1,280 canonical matrix bytes and unchanged hierarchy/visibility. Hidden and detached near meshes consume no selection slots. Spies establish one initial discovery traversal, zero per-frame traversals/world-matrix updates, and zero excluded instance/world/opt reads or class calls. T0/T1 perform zero discovery/class work; night zero/negative early-outs retain cached recovery. All 256 class mappings remain deterministic and frozen: 154 halogen / 102 LED. `behavior-evidence.json` records the fixture-derived byte coverage and asserted counters. Virtual evidence consists only of deterministic Node updates and spies; no photometric, image, FPS or GPU measurement is claimed.

## Selector and base/env comparison

~~~text
TEST_SELECT pass=1801 fail=7 files=222 ms=3547826 skip=4
~~~

The exact required selector command exited 124 at its overall one-hour deadline, after the four non-server groups completed 133 files. Its interrupted server group is retained in selector.log. The bounded continuation exited 1 and used the required tool's unchanged loadSerial/planRuns/runTests exports for all 222 server files, with the original concurrency=1 and reporter arguments. The literal TEST_SELECT line above belongs to that 222-file continuation. selection-resume.json proves the frozen union is exactly 355 selected files, with none missing or added. Summing only completed groups gives 3239 pass / 26 fail / 17 skip across 355 files; these are computed coverage totals, not an invented selector summary. Of 26 named raw failure events, 25 match the same signature on the pinned base. The remaining native file abort is documented separately with a successful unchanged candidate whole-file replay and five successful base replays; it is not labeled a reproduced base/env failure. Exact names, per-name comparisons, bounded commands and exits are in `base-env-comparison.json` and the referenced logs.

| Selected failure file | Names | Disposition or matching invariant | Bounded evidence |
| --- | --- | --- | --- |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | `AttributeError: dlsym(RTLD_DEFAULT, prctl): symbol not found` | `base-nx86.command`, `base-nx86.log` |
| `tests/v2/i1e_activation.test.mjs` | 1 | `Error: ENOENT: no such file or directory, scandir '/proc'` | `base-i1e.command`, `base-i1e.log` |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | `unsupported platform: darwin` | `base-nx07-targets.command`, `base-nx07-targets.log` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | `AssertionError [ERR_ASSERTION]: real migration 220 startup must be held; unsupported platform: darwin` | `base-nx75.command`, `base-nx75.log` |
| `tests/pages/build_pages.test.mjs` | 3 | `js/act3d/textures.js:41:20: source-context: Unresolved member vi; source-context: Unresolved member vi; catalog scratch is cleaned after refusals` | `base-build-pages.command`, `base-build-pages.log`; `base-nx106-c.command`, `base-nx106-c.log` |
| `tests/pages/glb_parts.test.mjs` | 1 | `js/act3d/textures.js:41:20: source-context: Unresolved member vi` | `base-glb-parts.command`, `base-glb-parts.log` |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 3 | `event append barrier did not hold a live incomplete record; nx83_release_fixture_lifetime.test.mjs:83:10` | `base-nx83.command`, `base-nx83.log` |
| `tests/i18n/nx131_js_scan.test.mjs` | 1 | `nx131_js_scan.test.mjs:238:10` | `base-i18n.command`, `base-i18n.log` |
| `server/test/i1a_economy.test.js` | 1 | `mkdtemp '/work/i1a-restart-XXXXXX'` | `base-i1a.command`, `base-i1a.log` |
| `server/test/i1e_internal.test.js` | 1 | `open '/proc/self/task/` | `base-i1e-server.command`, `base-i1e-server.log` |
| `server/test/jobs4_flag.test.js` | 1 | `V8 native end > addr; unchanged whole-file replay passes 3/3` | `base-jobs4-flag.command`, `base-jobs4-flag.log`; `candidate-jobs4-flag.command`, `candidate-jobs4-flag.log` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 | `nx140_gateway_seq_fuzz.test.js:18:10; nx140_gateway_seq_fuzz.test.js:33:10; child-rss-ceiling` | `base-nx140.command`, `base-nx140.log` |
| `server/test/nxzcap_port_room.test.js` | 1 | `nxzcap_port_room.test.js:182:10` | `base-nxzcap.command`, `base-nxzcap.log` |

The catalog scratch check passed its serial base replay. A fixed group of four concurrent, unchanged base repetitions reproduced its global temporary-directory assertion in all four runs; base-nx106-c.log matches the selected empty-actual/nonempty-initial-set shape at the same refusal assertion. All four outcomes and commands are retained as base-nx106-{a,b,c,d} evidence. This demonstrates the existing shared-temp race without editing the test or its assertions.

The jobs4_flag file initially aborted in V8 native code with end > addr. The exact whole-file candidate replay passed all three tests, as did five bounded base runs. The file has the same SHA-256 on both versions. native-replay.json retains every outcome; no base reproduction of that native abort is claimed. Its original raw failure remains in the selector log, while the full candidate replay completes coverage for all three tests.

The I1e Linux /proc monitor failed before stopping its detached fixture. After the named failure was recorded on both versions, only the two owned fixture processes on each side were terminated. `owned-fixture-cleanup.json` records ownership and PIDs. Assertions, the selector command and recorded failures stayed unchanged; the selector continued through the remaining files.

An extra full-file NX07 base replay is preserved in `base-nx07.log`: its two Linux-host failures match the selection, while its unrelated mutation case exceeded its 115-second limit and settled after fixture cleanup. The candidate mutation case passed (94,791 ms). The bounded exact-name replay `base-nx07-targets.command` proves the two selected failures directly; the extra canceled case is not used to waive any selected failure.

## Advisory CPU diagnostic and remaining limits

The repository Python static-server pattern served only this checkout on loopback, then the pinned base sequentially on the same owned port. Server PIDs 84855 and 98938, Chromium PIDs 85528 and 99284, source hashes, requested software flags, cleanup and exact commands are retained in `diag-final-server.json`, `diag-base-server.json`, the runtime JSONL files and `diag-comparison.json`. Servers closed in finally and all four processes were confirmed gone. The evidence-only browser preload allowed loopback requests and blocked nonlocal requests; service workers were blocked. No payload was installed or downloaded. The exact preinstalled executable/module resolver output is in `diag-resolver.json`.

Both unchanged diag commands failed to expose __hp after 300 seconds, with resource ERR_CONNECTION_RESET messages. Their unique failure messages match; repeated reset counts differ (final 23, base 21), so log byte identity is not claimed. Tier and renderer remain unavailable because the game never reached readiness. This is an advisory base/env boot observation, with no hardware-context, appearance or FPS claim. Required deterministic acceptance tests pass; inherited selected failures remain visible for Linux CI after merge. No owned required test is unresolved. The initial native abort remains a documented transient observation, followed by a passing full-file candidate replay.

## Census, Provides and ownership

- REQUIRES source regexes pass on BASE and final. Provides `export function createHeadlights\(` and `export function headlightClassFor\(` pass with m and are behavior-tested by the 13 new tests and unchanged XB4c/XB7 neighbors.
- The tracked new test uses only repo-relative module inputs and real scene-graph fixtures; it contains no Git/history input, host path, environment input or external fixture. E10 passes without a CENSUS_ALLOW row; NX225 passes all five outer tests. Census files and the i18n baseline remain byte-identical to BASE.
- Validated allowlist entries: 60. Changed-code scanBrandText and changed-file brandHits report zero hits; the production Vietnamese JS literal scan reports zero findings. All new JS/test strings are English.
- Existing lighting caller, traffic, geometry/material/shader ownership, class/cap fixture rows and other tracked files are unchanged. No product file, event, route, entitlement, content key, brand, imagery, default flag or shared budget was introduced. No push, deploy, release, paid API, child agent or credential/auth-home access was used.
- docs/NX247_REPORT.md and the external NX247_REPORT.md are identical. The mandatory final TASK/A0–A6 review, final scope/commit checks and temporary-worktree removal evidence are in `self_review.md`.

## NX247 (2026-11-12)

Discovery caches eligible traffic meshes, while visibility and scene attachment remain live properties. Validate the parent chain through the configured scene before reading instance data or allocating candidate slots. Retain explicit setScene discovery for new meshes, and let existing cached meshes recover on the next eligible update after being shown or reattached. A visible baseline with exact objects, coordinates and pooled identity protects the existing light policy while counter spies prove excluded meshes do no instance/class work. Preserve instance/attribute bytes and hierarchy properties, and distinguish inherited host failures with exact named base replays.

STATUS: GO
