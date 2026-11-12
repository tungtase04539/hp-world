# NX246: overlapping subsystem measurements

Base: `97e97eaf5433f7f7cdb9e4aac082621014baf31d`. Branch: `mac/NX246`. Host: Darwin arm64, Node v24.22.2. All work used the pinned base; no local noibo reference was used as a comparison target. Admission markers were checked upstream; the Mac rechecked all five source contracts. No applicable APPROACH_NX246.md or AGENTS.md was present in the checkout.

## Change and cause

Each old handle captured the previous callback values and blindly restored them. Finishing A before B removed B's callbacks; finishing B then installed A's released wrappers. The real Three one-mesh probe on BASE returns calls=0, triangles=0, descriptorsRestored=false and four leaked own callback properties. The final source returns calls=1, triangles=12, descriptorsRestored=true and zero leaked own callback properties (`overlap-base.json`, `overlap-final.json`).

Callbacks now share a dispatcher per object/property in a WeakMap. Each handle releases its own observers. The last release restores the complete original own descriptor or deletes the temporary own property to expose the inherited method. Restoration checks the installed function and descriptor flags; application replacements and descriptor changes retain ownership. Detached dispatchers lose their observers and remain inert when an application wrapper retains them.

Original before callbacks run before the counter snapshot; original after callbacks run after attribution. Receiver, arguments, order and return values are preserved. Per-handle pending frames and nested-frame accounting count each completed draw once across subsystem and main/shadow rows, using renderer.info deltas. No renderer method or autoReset setting is changed. Each successful property subscription is immediately recorded for rollback. Installation errors release all subscriptions before rethrowing; finish is idempotent and safe in a caller's finally. Release clears arrays, WeakMap entries, scene and renderer references.

The complete source prefix containing imports, SUBSYSTEMS, RULES, subsystemOf, tagRoots and hideSys is byte-identical to BASE. Stats, budgets, classifier consumers, attribution tools and all other product files remain unchanged.

## Source and byte evidence

| File | BASE SHA-256 / bytes | Final SHA-256 / bytes |
| --- | --- | --- |
| js/gfx/subsys.js | `1d970c4750277ac4d2dfeae10916b3d1be3ec7662263351f81fa1bb394ca2381` / 5929 | `f09ee3dd710582968fcb00bdfac3b76b78c8b727b8f795e38a229fad4457ad89` / 8822 |
| tests/gfx_nx246_split_overlap.test.mjs | new file | `b8f18c18f3ee1f334291c864ae0e265321bc97843c7319f4dd88ffd6bbbd1118` / 24522 |

`source-hashes.json` records 13 pre-edit input hashes. `audit.json` verifies the other 12 hashes, protected source prefix, contracts, Provides, scope, brands and literals. The exact final test bytes were also run on detached BASE (`base-red-final-test.sha256`).

## TASK and A0-A6

| Item | Result and evidence |
| --- | --- |
| TASK 1 | PASS: two-handle orders and all six three-handle finish permutations; stable 14 subsystem rows and four row keys. |
| TASK 2 | PASS: original callback counts/order/receiver/arguments, nested original callbacks and draw bodies, main/shadow independence, counter resets, application reassignment and inert retained wrappers. |
| TASK 3 | PASS: transactional rollback for all four non-writable callback positions, inherited read-only methods, fixed accessors, throwing getters/traversal and non-extensible objects; idempotent finally cleanup after before/body/after throws. WeakMap ownership and explicit reference release are in the final source. |
| TASK 4 | PASS: real Three Mesh/Line/Points/Sprite prototypes, complete own/prototype descriptor snapshots, data/accessor/inherited callbacks, overlapping subtrees and 100 repeated cycles. |
| A0 | PASS: pinned HEAD captured before edits; five REQUIRES expressions checked on BASE with RegExp flag m; all present. See requires.json and preflight.log. |
| A1 | PASS: pre-edit BASE caller/export and census/snapshot/allowlist/fixture audit in census.txt. Stats, gfx_subsys, gfx_stats, diet_classify, Mac ring/soak and attribution consumers were inspected. No enumeration or fixture row needs an outside-scope edit. |
| A2 | PASS: first unchanged-production run fails behaviourally with B.callsMain=0 instead of 1. Initial suite: 3 pass/27 fail. Exact final 35-test file on detached BASE: 3 pass/32 fail, zero skips/TODO/timeouts. Final source: 35 pass/0 fail/0 skip/0 TODO. |
| A3 | PASS: exact focused neighbour command: 17 pass/0 fail/0 skip. Additional NX225 census: 5 pass/0 fail/0 skip. Assertions and read-only census/baseline files were not edited. |
| A4 | PASS: QA callback/control code only. Pure virtual counter and property contracts proved. GPU/browser capture, tools/diag.mjs, visual review, performance and owner approval are N/A for this deliverable. |
| A5 | PASS with documented base/env and inherited outcomes: 560 selected files accounted for across the bounded original run and its 163-file continuation; all 38 failed/stalled files have bounded BASE/current comparisons. No full suite or assertion changes. |
| A6 | PASS: REQUIRES/Provides, syntax, complete changed/untracked scope, diff checks, validated brand allowlist and literal scan. See audit.json, syntax-*.exit, diff-check.exit, scope-final.txt and diff-stat.txt. |

The 100-cycle assertions verify 300 handles, 400 complete object/prototype descriptor snapshots, 2,400 virtual draws (1,200 main and 1,200 shadow), 8,400 fixture triangles, and 4,800 original before/after callback invocations. Each original callback runs 300 times per object. All 300 completed row tables remain unchanged after later cycles. These are exact fixture counts; no rendering or timing inference is made.

An early fixture snapshot was taken before Scene.add; it was moved after fixture construction while preserving descriptor equality and count assertions. Both the initial behavioural red and the final-file BASE red are preserved. No assertion was weakened or skipped.

## Required commands and exits

All commands ran through `dl` using the supplied local deadline helper. `commands.json` and the comparison records retain argv, cwd, exit and evidence references. Temporary helpers and evidence are under `/Users/macstudio/hp-world-work/jobs-out/NX246`.

`dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=540000 tests/gfx_nx246_split_overlap.test.mjs`: initial BASE exit 1; exact final-file detached BASE exit 1; final source exit 0. Files: base-red.tap, base-red-final-tests.tap, final.tap.

`dl 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=840000 tests/e10_hermetic_census.test.mjs tests/gfx_subsys.test.mjs tests/gfx_stats.test.mjs tests/gfx_diet_hooks.test.mjs`: exit 0, neighbours.tap. NX225 focused command: exit 0, nx225.tap.

`dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 97e97eaf5433f7f7cdb9e4aac082621014baf31d --json --no-cache`: exit 0; full=false, 560/1479 files selected. Selection inspected before running; no full suite was run.

`dl 3600 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 97e97eaf5433f7f7cdb9e4aac082621014baf31d --run --no-cache` was invoked first and stalled after Linux /proc watchdog failures. Its owned processes were stopped and its raw output preserved. The same selection was rerun with `--test-timeout 120000` and an external browser/resource guard. Native child-process waits required explicit termination of recorded overdue Pages workers. That run reached its 3600-second deadline during the server group (exit 124).

The continuation uses the unchanged primer's exported runTests with its normal serial rules and testTimeout=120000. It repeats `server/test/g22_catalog.test.js` and completes exactly the remaining 163 originally selected server files. Coverage: 337 non-server files + 60 completed server-prefix files + 163 continuation files = 560 unique selected files. No selected file was omitted. See resume-selection.json, resume-selected-files.txt, selector-bounded.log and selector-continuation.log.

Literal completed continuation result:

```text
TEST_SELECT pass=1486 fail=9 files=163 ms=2738765 skip=4
```

The external guard enforced the job's no-browser rule; attempted browser launches fail before spawn on both BASE and current source. No browser/GPU rendering was performed. Installation and deployment commands are blocked; Git lazy fetch and prompts are disabled. Preinstalled dependencies were linked into a detached BASE worktree; no installs or downloads were used. Per-file comparisons have external process deadlines and record cleanup of owned descendants. No test source, assertion, fixture, census allowance or baseline was changed to accommodate the host.

## Selected inherited failures and host limits

BASE/current comparisons were bounded and used a detached worktree at the pinned SHA, never a box/* or fix/* branch. Raw event records, failure names, codes, actual/expected values and stderr are in comparisons/ and comparison-curated.json. Normalization is limited to repository prefixes, random temporary-directory suffixes, process IDs in missing Linux /proc paths and diagnostic elapsed fields; assertion values, draw/triangle counts, budgets and deadlines remain intact.

| Selected file | BASE / final exit | Evidence classification |
| --- | --- | --- |
| `server/test/i1a_economy.test.js` | 1 / 1 | same base/final failure |
| `server/test/i1e_internal.test.js` | 1 / 1 | same base/final failure |
| `server/test/nx102_route_census.test.js` | 124 / 124 | same base/final failure |
| `server/test/nx110_ownership.test.js` | 124 / 124 | base/env deadline |
| `server/test/nx111_social.test.js` | 124 / 124 | base/env deadline |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 1 / 1 | same base/final failure |
| `server/test/nxzcap_port_room.test.js` | 1 / 1 | same base/final failure |
| `tests/a10_lm_night.test.mjs` | 1 / 1 | same base/final failure |
| `tests/ai/ds_fanout.test.mjs` | 0 / 0 | paired rerun passed |
| `tests/ai/ds_panel.test.mjs` | 1 / 0 | base failed; final rerun passed |
| `tests/club_form.test.mjs` | 1 / 1 | same base/final failure |
| `tests/fix2fu_watchdog.test.mjs` | 1 / 1 | same base/final failure |
| `tests/gfx_xb2c_health_world_t1.test.mjs` | 1 / 1 | same base/final failure |
| `tests/gfx_xb2c_health_world_t3.test.mjs` | 1 / 1 | same base/final failure |
| `tests/gfx_xb2c_health.test.mjs` | 1 / 1 | same base/final failure |
| `tests/gfx_xb5b5_contract.test.mjs` | 1 / 1 | same base/final failure |
| `tests/gfx_xb5bsl_slices.test.mjs` | 1 / 1 | same base/final failure |
| `tests/gfx_xb9_boot.test.mjs` | 1 / 1 | same base/final failure |
| `tests/i18n/nx131_js_scan.test.mjs` | 1 / 1 | same base/final failure |
| `tests/lm/nx126_bvviettiep.test.mjs` | 1 / 1 | same base/final failure |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 1 / 1 | same base/final failure |
| `tests/nx87_overlap_fixture_contract.test.mjs` | 1 / 0 | base failed; final rerun passed |
| `tests/pages/build_pages.test.mjs` | 124 / 124 | base/env deadline |
| `tests/pages/glb_parts.test.mjs` | 124 / 124 | base/env deadline |
| `tests/pages/nx165_publication_recovery.test.mjs` | 124 / 124 | base/env deadline |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 124 / 124 | base/env deadline |
| `tests/pages/rel2_release_blockers.test.mjs` | 124 / 124 | base/env deadline |
| `tests/v2/fixtures/nxjc/rendered.test.mjs` | 1 / 1 | same base/final failure |
| `tests/v2/g17b_cups_tab_dom.test.mjs` | 1 / 1 | same base/final failure |
| `tests/v2/g9_phone.test.mjs` | 1 / 1 | same base/final failure |
| `tests/v2/i1e_activation.test.mjs` | 1 / 1 | same base/final failure |
| `tests/v2/nx07_migration_scope.test.mjs` | 1 / 1 | same base/final failure |
| `tests/v2/nx162_boundary_audit.test.mjs` | 1 / 1 | same base/final failure |
| `tests/v2/nx42_story_npc_targets.test.mjs` | 1 / 1 | same base/final failure |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 1 / 1 | same base/final failure |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 1 / 1 | same base/final failure |
| `tests/voice_qa/host.test.mjs` | 124 / 124 | base/env deadline |
| `tests/world1_ridge_dragons.test.mjs` | 1 / 1 | same base/final failure |

The parser supervisor has variable timing/cleanup failures on BASE; its final full rerun passes, including all 32 original mutation cases. All 45 parser/supervisor/copied fixture inputs are byte-identical between BASE and current, and its isolated mirror imports no gfx module (nx87-closure-proof.json). The panel/fanout timing cases also have their paired rerun outcomes preserved. These results are reported separately from matching base/env failures; no callback change is credited with improving an unrelated test.

The 8 whole-file host deadlines produced no useful assertion results before the external bound; these remain base/env limitations, with both BASE and final attempts preserved. Browser-dependent cases remain blocked by the job policy. No visual, performance, hardware or owner certificate is claimed.

Selected failure file coverage:

- `server/test/i1a_economy.test.js`
- `server/test/i1e_internal.test.js`
- `server/test/nx102_route_census.test.js`
- `server/test/nx110_ownership.test.js`
- `server/test/nx111_social.test.js`
- `server/test/nx140_gateway_seq_fuzz.test.js`
- `server/test/nxzcap_port_room.test.js`
- `tests/a10_lm_night.test.mjs`
- `tests/ai/ds_fanout.test.mjs`
- `tests/ai/ds_panel.test.mjs`
- `tests/club_form.test.mjs`
- `tests/fix2fu_watchdog.test.mjs`
- `tests/gfx_xb2c_health.test.mjs`
- `tests/gfx_xb2c_health_world_t1.test.mjs`
- `tests/gfx_xb2c_health_world_t3.test.mjs`
- `tests/gfx_xb5b5_contract.test.mjs`
- `tests/gfx_xb5bsl_slices.test.mjs`
- `tests/gfx_xb9_boot.test.mjs`
- `tests/i18n/nx131_js_scan.test.mjs`
- `tests/lm/nx126_bvviettiep.test.mjs`
- `tests/nx86_mackit_negative_fixture.test.mjs`
- `tests/nx87_overlap_fixture_contract.test.mjs`
- `tests/pages/build_pages.test.mjs`
- `tests/pages/glb_parts.test.mjs`
- `tests/pages/nx165_publication_recovery.test.mjs`
- `tests/pages/nx83_release_fixture_lifetime.test.mjs`
- `tests/pages/rel2_release_blockers.test.mjs`
- `tests/v2/fixtures/nxjc/rendered.test.mjs`
- `tests/v2/g17b_cups_tab_dom.test.mjs`
- `tests/v2/g9_phone.test.mjs`
- `tests/v2/i1e_activation.test.mjs`
- `tests/v2/nx07_migration_scope.test.mjs`
- `tests/v2/nx162_boundary_audit.test.mjs`
- `tests/v2/nx42_story_npc_targets.test.mjs`
- `tests/v2/nx75_migration_fixture_lifetime.test.mjs`
- `tests/v2/nx76_phone_fixture_ownership.test.mjs`
- `tests/voice_qa/host.test.mjs`
- `tests/world1_ridge_dragons.test.mjs`

## Scope, Provides and remaining gaps

Only js/gfx/subsys.js, tests/gfx_nx246_split_overlap.test.mjs and this report changed. No incidental rows or other paths were edited. E10 and NX225 census files, tools/i18n_js_baseline.json, world/registry/idle/kit code, assets/pins, shared budgets and all read-only subsystems remain unchanged. New JS strings are English: scanJsLiterals finds zero findings in both changed JS modules, and gfx/subsys's reviewed baseline remains count=0. scanBrandText with the validated existing allowlist and brandHits both return zero hits for the changed JS files; final report text is checked separately.

Provides: export function beginSplit(, export function tagRoots( and export function hideSys( all match and their behaviours pass. subsystemOf and the stats splitFrame=beginSplit(scene,renderer) plumbing also remain present. Existing caller signatures and row key order are unchanged.

Remaining limits are inherited BASE failures, host deadlines and the job-policy browser blocks listed above. They do not affect the NX246 counter/descriptor contracts or the 35 new tests. Flaky harness cases retain earlier failures and final paired outcomes. There are no unresolved required NX246 failures; GO applies to this callback-ownership deliverable, not to visual/performance or release approval.

The temporary detached BASE worktree is removed after comparisons. Completed code is committed only on mac/NX246 with a Vietnamese message and the required Co-Authored-By trailer; commit.txt records the resulting SHA. No push, deployment, release, paid API, asset publication or child-agent delegation occurred. Final task/A0-A6 mapping: self_review.md.

## NX246 (2026-11-12)

Overlapping callback measurements need shared object/property ownership. Independent snapshots can remove a live measurement or resurrect a released wrapper. Store complete descriptors, subscribe and release observers independently, and restore only while the installed dispatcher still owns the property. Roll back each property installation, keep nested draw accounting scoped to its handle, make detached observers inert, and clear scene/renderer references on release. Counter fixtures and complete real-prototype descriptor snapshots can prove these contracts without GPU or timing claims. KNOWLEDGE.md stays read-only as required by this job.

STATUS: GO
