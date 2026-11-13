# NQ19F — UI-text badge, club restoration and binding design

Pinned BASE: `dca2e681ced61daac69584470e6bcc69097ea852`; own branch `mac/NQ19F`. `fix/NQ19` was merged with `--no-ff`, cleanly adding its five files, before the correction. All base comparisons use the pinned SHA. Native macOS arm64 / Node 24.22.2; GPU=0 for this fix round. Evidence directory (OUT/E): `/Users/macstudio/hp-world-work/jobs-out/NQ19F`.

`CLAUDE.md`, relevant `KNOWLEDGE.md` entries (N1 garment/geometry ownership, Node canvas fixtures, test isolation and source-text/brand policy), and all five MAC_ATTACH inputs were read. DESIGN §2 and §6 are present; its 38,919 bytes and every attachment hash are recorded in `inputs.json`. KNOWLEDGE, shared character/club modules, the text API, scanners and manifest remain read-only. No child agents, installs, external network fetches, push or deployment were used.

## Findings

| Finding | Result | Command and evidence |
| --- | --- | --- |
| F1: badge through the UI-text API | PASS | `dl 300 node "$OUT/scanner.mjs"`: both modules have zero checkContent errors, classifier errors and unknown signs (`scanner.txt`). Focused tests reject plain/forged text before drawing, and retain NFC ô/ề. `badge_digest.mjs before/after` and `render_equivalence.mjs` prove unchanged drawing, colours and shader (`digest_*.txt`, `render_equivalence.json`). |
| F2: club state restored | PASS | Focused tests cover pre-construction getter/initial state, observation before wear, A→wear→B calls `[A,null,null,B]`, observed null over getter, getter over initial, unknown→null, a second wear, pass-through return identity and exact own/inherited/absent descriptor restoration (`final.tap`, `final2.tap`). |
| F3: binding input/design | PASS | Attached DESIGN §2/§6 reviewed, with the requirement table below and `design_check.md`. Local-only and leave/mount/role transitions are exercised for both roles. Renderer equivalence is exact; no GPU re-shot is required. |
| F4: content manifest omission | PASS (reported/deferred as specified) | `scanner.txt` confirms `content/nq/uniform.json` is excluded. No manifest edit. NQ13 owns the content/nq manifest row and must add this catalog before publication. |

## API and state ownership

Both modules import `UNIFORM` JSON and register `const T = contentTable(UNIFORM, 'content/nq/uniform.json')`. The cached frozen table is passed by reference. All shared text API imports are named.

- `drawUniformBadge(ctx, t, {w=256,h=96})` and `uniformBadgeCanvas(t, {makeCanvas})` now take UiText. Invalid text throws TypeError before drawing; the factory also validates before allocating. Measurement is `ctx.measureText(uiPlain(t)).width`; painting is `drawUiText(ctx,t,w/2,h/2,w-2*padding)`. VI content is minted in the controller; EN content supplies aria through `uiPlain(contentText(T,'badge','en'))`.
- `applyNqUniform` retains its public name and rendering logic. Materials remain independently cloned and disposed; geometry, attributes, skeletons and UV identities remain untouched. The 100-cycle resource and real shipped N1 assertions remain active.
- `createNqUniform` adds optional `getClubBadge()` and `initialClubBadge`. It installs a pass-through instance observer at construction, forwards the exact receiver/arguments/return value while unworn, and sends null to the original while worn. `remove()` keeps observing subsequent club sync; `dispose()` restores the original method/descriptor (or deletes the temporary own property for an inherited method). A rig with no setter still has none.
- Restoration precedence is last observed caller value (including null), then a defined `getClubBadge()` result, then a supplied `initialClubBadge`, then null. A getter's explicit null is authoritative; undefined means state is unknown and falls through. Final review added a failing-first regression for this distinction (`undefined-getter-red.tap`). Internal suspension/restoration calls bypass observation. `stats().clubSource` reports `observed`, `getter`, `initial` or `none` for the selected source/latest observation. The getter must read authoritative club state, independently of the temporarily suspended rendering setter.

The existing 13 tests retain their behavior and assertions. Their badge arguments now mint UiText; full stats expectations include the additive clubSource field; the existing exact-method assertion now runs after dispose, matching the new required observer lifetime. Both test files begin with `await import('../net/register.mjs')`; browser-target runtime imports follow dynamically. The existing Node-only static env_gate helper declaration is retained for the census's lexical contract.

**NQ13 MUST construct the controller before club sync, or inject getClubBadge from club state.** It must also supply the local rig/role/player/zone, wire the preference panel and bilingual toggle through the text API, retain the feature flag's default-off boundary, dispose on teardown, and add `content/nq/uniform.json` to the shared manifest. Remote player appearance is outside this local cosmetic's contract.

## Binding design check

| Binding requirement | Result | Implementation and evidence |
| --- | --- | --- |
| White shirt | PASS | `content/nq/uniform.json:4`, shirt `#f7f8fa`; the existing shader mixes the upper-bone mask toward this colour. `render_equivalence.json` proves content and renderer unchanged from NQ19. |
| Navy trousers/skirt | PASS | `content/nq/uniform.json:4`, lower `#152d56`; lower-bone shader mask, without new geometry. `render_equivalence.json`; focused material/geometry tests. |
| Canvas patch “THPT Ngô Quyền”, wearer's left chest | PASS | `content/nq/uniform.json:2`, `drawUniformBadge` and the unchanged bind-pose chest shader in `js/nq/role/uniform.js`. `digest_before.txt` = `digest_after.txt`; final NFC assertions retain ô/ề. |
| No logo, emblem or motto | PASS | Badge operations contain only rounded rectangle, border and the content badge text; no SVG/image/icon draw. `digest_after.json` contains every operation; brand gate exits 0. |
| Local player only | PASS | `createNqUniform` touches only the injected rig; no remote collection or network import. `NQ19: local controller preserves other rigs...` checks an independent remote rig remains identical. NQ13 must inject the local rig. |
| Student/alumni while in school and on foot | PASS | `eligible()` samples injected role/player/zone; focused tests cover both roles, guest, outside, mounted and preference off. |
| Panel toggle | PASS (controller boundary) | Public `setPreference(on)` / `preference()` plus the bilingual `toggle` content key; preference persistence and toggle/removal assertions pass. NQ13 owns the actual panel and label wiring. |
| Removed on leaving, mounting, role change and disposal | PASS | `tick()` calls `remove()` when ineligible; the new local-controller test covers each transition for both roles. Existing tests retain identity/disposal checks. |
| No shared-file edit | PASS | All source changes versus the pinned base remain in WRITE_SET; no shared character, club, shader tooling, manifest or KNOWLEDGE edit. `scope.json`, `diffstat.txt`. |
| §2 own folders, no v2 dependency, default-off integration | PASS | Only `js/nq/**`, `content/nq/**`, `tests/nq/nq19_*` and the named report changed. No app/flag wiring or v2 import; NQ13 owns flag and injection. |
| §2 visible bilingual content; no import-time DOM/listeners/timers | PASS | Both JSON imports register through named `contentTable`; VI drawing and EN aria use `contentText`. Existing import-safety test and scanner are green. No listeners or timers are installed. |

The actual panel and feature-flag wiring are NQ13 integration duties; this package supplies their injected controller API and content. No shared file was required to implement the design.

## Render preservation

| Evidence | Pre-fix SHA-256 | Final SHA-256 |
| --- | --- | --- |
| Direct badge operations | `6227166586a425d3d93ab649e2a5cd8525e9e4ee38958e74b37f7ccf730050a7` | identical |
| Canvas operations, including aria/role attributes | `fa093159a4631e12cef21569ca66f6ef11be14072043249144be939d7983ebf4` | identical |

`digest_before.json` and `digest_after.json` match every operation, not just the digests. Content bytes/colours are unchanged. The complete bone-class/material/shader implementation is identical after substituting only the registered table's default-colour reference; normalized SHA-256 is `3df8ff9c92d98befd3124a8961cb2f1c45acfd08f5cf29a595b2574a851b1f39` (`render_equivalence.json`). The earlier NQ19 Metal shots remain the historical render evidence under the task's unchanged-render rule. No new pixel, font rasterization, performance or GPU measurement is claimed.

## Acceptance and commands

`dl <seconds> <command...>` means `node "$OUT/deadline.mjs" <seconds> <command...>`. The helper was written for this job; it owns a detached process group, verifies ancestry/identity/cwd before timeout signals, sends SIGTERM then SIGKILL after two seconds, and returns 124 on timeout. TMPDIR is confined to this job's evidence directory. Shell gates use `set -o pipefail`.

| Gate | Result | Command/evidence |
| --- | --- | --- |
| G0 | PASS | Pre-merge `git show "$BASE":<path>` with RegExp flag m: all 18 current/original contracts pass (`requires.json`). Clean merge/preconditions: `merge.log`, `pre.txt`; pre-fix digest recorded before production edits. |
| G1 | PASS | `dl 600 node --test --test-concurrency=1 --test-timeout=540000 tests/nq/nq19_*.test.mjs`. Post-merge/pre-fix `base-red.tap`: 13 pass/11 fail, including exactly two release-text errors, missing plain-string TypeError and getter restoration ending at null. Final and final2: 25 pass/0 fail/0 skip/0 todo each, including real shipped N1. A detached pinned-base run of the new uniform regression separately gives 1 pass/12 assertion failures, beginning with the required wear assertion (`pinned-base-red.tap`), without missing-module/syntax failures. |
| G2 | PASS | `dl 600 node --test tests/nq/nq19_*.test.mjs` and `dl 600 node --import ./tests/net/register.mjs --test tests/nq/nq19_*.test.mjs`: both 25/0/0/0 (`ci-plain.log`, `ci-import.log`). |
| G3 | PASS (owned source-text gates) | `dl 300 node "$OUT/scanner.mjs"`, digest and renderer comparison: zero owned errors/unknown signs. Four ui_text.js sink findings are byte-identical on BASE and remain TXP1's responsibility (`scanner.txt`, `build-comparison.json`). |
| G4 | PASS with base/env classification | Exact eight-file regression command below: candidate and detached BASE both 74 pass/1 fail/0 skip/0 todo; the identical bare-three loader error is base/env (`regression-comparison.json`). Supplemental preload runs helmet/census checks 13/13 (`regression-import.log`). Brand and both requested i18n CLI commands exit 0. |
| G5 | PASS with documented base/env and resolved findings | Exact attached selector command below; `full=no`, 367/1631 selected. Raw results and per-failure comparisons: `selector.log`, `selector-comparison.json`, base logs listed below. |
| G6 | PASS | `git diff --stat "$BASE"`, untracked scope, `git diff --check "$BASE"`, node --check for all changed JS/MJS, no SVG text sink in either runtime module (`scope.json`, `syntax.txt`, `diffstat.txt`, `frozen-source.json`). |

Exact G4 regression command:

```sh
dl 900 node --test --test-concurrency=1 tests/net/helmet_relb_regression.test.mjs tests/gfx_r186_glsl.test.mjs tests/gfx_patch_audit.test.mjs tests/sensitive_sites.test.mjs tests/asset1_brand_grep.test.mjs tests/i18n/nx131_js_scan.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs
dl 300 node tools/ci_brand_grep.mjs
dl 300 node tools/check_i18n_js.mjs --ci
dl 300 node tools/check_i18n_content.mjs --files content/nq/uniform.json
```

Brand: zero hits/stale exemptions. JS i18n: existing accepted baseline, no new owned findings; content: one catalog, zero findings. No baseline/allowance/assertion was loosened. The supplementary preload is evidence that the actual helmet tests run, while preserving the exact requested bare command's result.

The read-only full plan probe has 2,213 pre-existing BASE errors and 2,217 candidate errors. Its source-context errors are identical. The only added plan refusals are four duplicate import-reference entries for the expressly deferred F4 catalog row; `build-comparison.json` lists them. This is not a claim that the full site is publication-ready: NQ13 must admit the catalog, and TXP1 must close its shared API sink gate before release.

Exact G5 command, using the MAC_ATTACH remapped selector:

```sh
dl 3600 node /Users/macstudio/hp-world-work/macq/jobs/NQ19F/incoming/inputs/box-attach/primer/test_select.mjs --base dca2e681ced61daac69584470e6bcc69097ea852 --run --no-cache
```

`TEST_SELECT pass=3534 fail=31 files=367 ms=3447760 skip=16`

The running selector had loaded E10 before its env_gate declaration was restored. That failure is resolved by the final exact G4 rerun (all census assertions pass); no allowance or assertion logic changed. All 25 owned tests passed in the selector, without skip/todo. Final review then tightened undefined getter fallback; all focused/CI/scanner gates were rerun, and the selector's own runTests/planRuns runner replayed both owned files on the final source: 25 pass, zero fail/skip/todo (`selector-focused.log`).

| Selected failure file | Final classification | Evidence |
| --- | --- | --- |
| server/test/i1a_economy.test.js | base/env; PASS comparison | base-server.log |
| server/test/i1e_internal.test.js | base/env; PASS comparison | base-server.log |
| server/test/nx140_gateway_seq_fuzz.test.js | base/env; PASS comparison | base-server.log |
| server/test/nx170_actor_gate.test.js | base/env; PASS comparison | base-server.log |
| server/test/nx196_platform_gate.test.js | base/env; PASS comparison | base-server.log |
| server/test/nx197_social_gate.test.js | base/env; PASS comparison | base-server.log |
| server/test/nx203_safety_routes.test.js | base/env; PASS comparison | base-server.log |
| tests/e10_hermetic_census.test.mjs | resolved; PASS comparison | regression.log, regression-import.log, regression-comparison.json |
| tests/fix2fu_watchdog.test.mjs | base/env; PASS comparison | base-watchdog.log |
| tests/nx86_mackit_negative_fixture.test.mjs | base/env; PASS comparison | base-nx86.log |
| tests/pages/build_pages.test.mjs | base + explicitly deferred F4 catalog row; PASS comparison | base-pages.log |
| tests/pages/glb_parts.test.mjs | base + explicitly deferred F4 catalog row; PASS comparison | base-pages.log |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | base/env; PASS comparison | base-pages.log |
| tests/v2/i1e_activation.test.mjs | base/env; PASS comparison | base-i1e.log |
| tests/v2/nx07_migration_scope.test.mjs | base/env; PASS comparison | base-nx07.log |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | base/env; PASS comparison | base-v2-failures.log |
| tests/v2/sevb_shelter.test.mjs | base/env; PASS comparison | base-v2-failures.log |

The final seven-file server BASE comparison has 60 pass/9 fail/0 skip/0 todo, reproducing all nine server failures: Linux-only /work and /proc inputs, the Mac child RSS ceiling, and inherited route-census assertions. Command from the detached BASE/server directory: `dl 900 node --test --test-concurrency=1 test/i1a_economy.test.js test/i1e_internal.test.js test/nx140_gateway_seq_fuzz.test.js test/nx170_actor_gate.test.js test/nx196_platform_gate.test.js test/nx197_social_gate.test.js test/nx203_safety_routes.test.js` (`base-server.log`).

The comparison matches each failed test name and its leading error/cause against the detached pinned BASE, normalizing only fixture temp-directory identifiers, job root paths and /proc task PIDs. Full-plan HEAD assertions also carry only the explicitly deferred F4 catalog delta described above. Existing environment skips in the broader selector were retained; all owned tests have zero skips. Existing browser-capable tests ran in their selected default modes; none was excluded by this fix round's Node-only/GPU=0 restriction. No new GPU or screenshot claim is made.

The Linux-only FIX2FU/I1e fixture failures also reproduced on the detached BASE. They left their own fixture processes alive on Mac; only PIDs captured under this job's selector/base shell were signalled, with fresh ancestry, start identity and cwd validation before every signal (`*-processes.json`, `cleanup-*.json`, `base-*-cleanup.log`). No process was selected by name, port, command line or base SHA. Temporary BASE worktree was removed after comparisons (`base-remove.log`).

## Scope, incidental changes and handoff

Six WRITE_SET files differ from the pinned base: the two runtime modules, uniform content, two nq19 test files and this report. **Incidental: none.** Evidence/helpers remain in OUT. No shared source, pages manifest, scanner, i18n baseline, other NQ file or KNOWLEDGE file was edited. Implementation commits use Vietnamese messages and the required Co-Authored-By trailer; the final report commit completes the current branch.

The final item-by-item review is in `self_review.md`. This report is identical to OUT/NQ19F_REPORT.md and OUT/NQ19_REPORT.md.

## NQ19F (2026-11-13)

- Register JSON at the import boundary and mint UiText before rendering. Measure/aria may extract uiPlain; drawing must go through drawUiText. This preserves NFC without unsupported transformations at a text sink.
- Observe a write-only setter before the first temporary override. Separate an observed null from unknown state, preserve pass-through behavior between wears, and keep the observer until final disposal. State predating construction needs an authoritative injected getter or explicit initial snapshot.
- Capture pre-fix operations before changing the text API. Exact badge operations plus unchanged colours, bone mapping and shader source preserve earlier GPU evidence; Node mocks alone make no raster or GPU claim.
- Keep deferred manifest ownership explicit and compare Mac failures on the pinned base. Identical environment failures do not justify weakening tests or changing read-only shared modules.

STATUS: GO
