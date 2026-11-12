# NQ08 — Thầy cô hư cấu và tặng hoa

BASE before edits: `8bc151bf8ae184c27e4b060f616c941b47938145`; branch: `mac/NQ08`. All base comparisons use this SHA. No local noibo ref is used.

Implemented four fictional roles, an injected humanoid roster, a local daily flower service and an accessible conversation panel. All visible text is in `content/nq/teachers.json`; no personal display names, brands, motto, anthem, logo, year/class references or placeholders. The name whitelist was not extended with any generic words. The ten specified personal-name controls are rejected even at sentence start.

Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NQ08`. Native host: darwin/arm64, Node v24.22.2; host compatibility preload inherited. No push, deploy, release, dependency install, download, renderer/world change or child agent. GPU/browser/diag/waterbfs: N/A; these are Node behavior and geometry-count checks, with no visual or GPU performance claim.

## API handoff for NQ09 / NQ13 / NQ18

- `createFlowers({storage = globalThis.localStorage, now = Date.now, events = globalThis, teacherIds})` returns frozen `{claim, give, state}`. The default storage getter is resolved inside the factory so access denial also falls back to memory. A storage read/write/parse failure retains the session in memory. `claim()` allows one bouquet per VN day, refuses `holding` before `claimed_today`, and caps held bouquets at one. `give(id)` validates membership and today's receipt, consumes exactly one held bouquet, persists, then dispatches one `CustomEvent('hp3d:nq', {detail:{type:'flower_given',teacherId,day}})`. Failed actions emit nothing. Invalid/throwing clocks yield `invalid_time`. No other bus type is emitted.
- Only key `hp3d.nq.flowers.v1` is written, with `{v:1, claimDay, held:0|1, given:{teacherId:vnDay}}`. No player/account data is stored; persisted extra fields and unknown receipts are not propagated. `state()` returns a detached frozen snapshot with frozen `given` and an additional transient `day` from the injected clock (or null). `day` is never persisted; it lets the dialog compare receipts with the same clock as the flower service.
- `createTeacherRoster({makeHumanoid, teachers, spots, parent})` returns frozen `teachers:[{id,cell,rig}]`, frozen `missing`, `nearest(pos,r)` (horizontal row/null), `update(dt,time)` (bounded torso breathing), `stats()` and idempotent `dispose()`. Every spot must have finite x/y/z/yaw; invalid spots allocate no rig. Caller spots are authoritative. Groups have `nq_teacher:<id>` and `userData.nqTeacherId`. Disposal removes each group and disposes only body geometry/skeleton and blob geometry/material; shared body/depth materials survive.
- `createTeacherTalk({document,L,content,flowers,onClose,index=0})` returns `show`, `close`, `dispose`, `root`, and tracked `listenerCount`. `index` is an integer or `({teacherId,kind,length}) => integer`; per-teacher/per-kind cursors wrap deterministically. `show({teacherId,role,highlightGift})` uses alumni lines for `role:'alumni'`, greetings for student/guest/undefined, and that teacher's next thanks after a successful gift. Failed actions show `noFlower`. A gift button exists only while a bouquet is held and the teacher has no receipt for the current day. The gate role also exposes claim/claimed actions. Escape closes; focus returns to the original element; Tab stays within the dialog. There are no timers; disposal releases all document/button listeners.
- Inject parsed JSON, `L(obj)`, the event target, clock and storage from the host. There is no `contract.js` import, self-install, fetch or `main.js` edit. NQ13 owns the default-OFF `?nq2011=1` wiring. NQ18 selects alumni with the viewer role. NQ09 can use student/guest conversations and the flower service.
- Cells: nq_t01 → nq_lop_hoc; nq_t02 → nq_truyen_thong; nq_t03 → nq_hoi_truong. nq_t04 carries nq_lop_hoc metadata plus `spot:'gate'`; the caller supplies its actual gate position. Each teacher has distinct muted clothing/skin/hair colors as JSON integer RGB values, two greetings, three own thanks, two alumni lines and a noFlower pair. The role is the only display name.

## A0–A6 validation

Every long command ran through `dl(){ node "$OUT/deadline.mjs" "$@"; }` with `set -o pipefail` for shell pipelines. The deadline wrapper owns a detached process group, verifies ancestry and cwd before any signal, uses SIGTERM then SIGKILL after two seconds, and exits 124 on expiry. OUT is the evidence directory above. No validation command timed out.

| Gate | Result | Command / evidence |
| --- | --- | --- |
| A0 | PASS | Read CLAUDE.md and relevant KNOWLEDGE.md sections. DESIGN_1211.md / AGENTS.md absent in this checkout. `dl 60 node "$OUT/audit.mjs"` uses `git show BASE:path` with regex flag m (exit 0): all seven REQUIRES and the base REQUIRES_NOT pass. `requires.json`. |
| A1 | PASS | `git grep -n -E <pattern> BASE -- 'tests/**' 'tools/**'`, recorded per hit with a decision in `census.txt`. Summary in `audit-summary.json`; audit exit 0 (grep exit 1 only for expected zero-hit searches). |
| A2 | PASS | First wrote the hermetic guarded test, then `dl 300 node --test --test-concurrency=1 tests/nq/nq08_teachers.test.mjs`. Unchanged production exits 1 at the exact first assertion, actual false; no module/syntax error, timeout, skip or TODO. `base-red.tap`. The final test bytes also reproduce on detached base: `base-red-final-test.tap/json`. Final exits 0: 17 pass, 0 fail/skip/TODO/cancelled in `final.tap`. |
| A3 | PASS | `dl 1500 node --test --test-concurrency=1 tests/v2/g12_client.test.mjs tests/npcm/*.test.mjs` on detached base and candidate: both exit 0, 135 pass, 0 fail/skip/TODO. Zero-margin count/name comparison: `neighbours.json`, `neighbours-base.tap`, `neighbours-final.tap`. |
| A4 | PASS with inherited exceptions | Exact staged DESIGN regression commands below. E10/NX225 and all new tests pass; the existing localization inventory and CLI fail identically on base as detailed below. `regression.log`, `regression-final.json`, `regression-base.json`, `inherited-compare.json`. |
| A5 | PASS with base/env failures | Selection exits 0 and confirms full=false, 355/1555 files. Exact --run exits 1; every selected failure is reproduced on the pinned base. Literal TEST_SELECT below. `selection.json`, `selection-gate.json`, `selector.log`, `selector-base-replay.json`, `selector-compare.json`. |
| A6 | PASS | `git status --porcelain`, `git diff --stat BASE` and changed/untracked path checks: exactly six allowed new files; no exceptions. `node --check` on flowers.js, roster.js, talk.js: all exit 0. `scope.txt/json`, syntax logs. |

Staged WRITE_SET first so E10 sees the new test:

`git add -- js/nq/teachers/roster.js js/nq/teachers/talk.js js/nq/teachers/flowers.js content/nq/teachers.json tests/nq/nq08_teachers.test.mjs docs/NQ08_REPORT.md` (exit 0).

Exact A4 commands (final run is after the final copy/test update):

```sh
dl 900 node --test --test-concurrency=1 tests/nq/nq08_*.test.mjs tests/v2/g23_client.test.mjs tests/v2/g23_places.test.mjs tests/rel1_worker_imports.test.mjs tests/a11_lm_budget.test.mjs tests/i18n/nx131_js_scan.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/asset1_brand_grep.test.mjs
dl 300 node tools/check_i18n_content.mjs --ci
dl 300 node tools/check_i18n_content.mjs --files content/nq/teachers.json
dl 300 node tools/ci_brand_grep.mjs
dl 300 node tools/check_i18n_js.mjs --ci
```

| Check | Final exit | Base exit | Interpretation |
| --- | --- | --- | --- |
| design | 1 | 1 | base/env; same inherited localization failure |
| content-ci | 0 | 0 | PASS |
| content-strict | 0 | new file only | PASS |
| brand | 0 | 0 | PASS |
| js-ci | 1 | 1 | base/env; same inherited localization failure |
| syntax-flowers | 0 | new file only | PASS |
| syntax-roster | 0 | new file only | PASS |
| syntax-talk | 0 | new file only | PASS |

A4 test counts: base 63 pass / 1 fail; final 80 pass / 1 fail, with the same existing `actual js inventory is byte deterministic, complete per-owner, and covered by version:1 baseline` failure at nx131_js_scan.test.mjs:238. CLI findings are identical line-for-line; only the summary owner count changes from 919 to 922 for the three new zero-finding modules. Both have 9,217 strict findings. These are base/env inherited baseline debts; no baseline, allowlist, existing test expectation or unrelated source was changed. The new content's strict scan has zero findings; all three new JS files have zero scanJsLiterals and scanBrandText findings, and the content has zero brand hits.

Exact A5 commands:

```sh
dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 8bc151bf8ae184c27e4b060f616c941b47938145 --json --no-cache
dl 3600 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 8bc151bf8ae184c27e4b060f616c941b47938145 --run --no-cache
```

TEST_SELECT pass=3325 fail=25 files=355 ms=3281051 skip=16

The final selector runs against a committed feature tree, including the final “School guard” English label. An earlier pre-commit run is retained in `selector-before-commit.log`: existing capture tests enumerate content on disk and read each file from HEAD, so the new uncommitted JSON caused a missing-HEAD input failure. Committing the completed feature supplies that input without changing any existing test. The final selector is rerun with the same pinned base and full=false; no JavaScript implementation changed during validation. The final 17-case NQ08 run and complete A4 group also cover the final copy/test update.

| Selected failing file | Candidate failures | Classification |
| --- | --- | --- |
| `server/test/i1a_economy.test.js` | 1 | base/env; same named failures reproduced |
| `server/test/i1e_internal.test.js` | 1 | base/env; same named failures reproduced |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 | base/env; same named failures reproduced |
| `tests/i18n/nx131_js_scan.test.mjs` | 1 | base/env; same named failures reproduced |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | base/env; same named failures reproduced |
| `tests/pages/build_pages.test.mjs` | 2 | base/env; same named failures reproduced |
| `tests/pages/glb_parts.test.mjs` | 1 | base/env; same named failures reproduced |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 3 | base/env; same named failures reproduced |
| `tests/v2/g16a_ingestion.test.mjs` | 1 | base/env; same named failures reproduced |
| `tests/v2/i1e_activation.test.mjs` | 1 | base/env; same named failures reproduced |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | base/env; same named failures reproduced |
| `tests/v2/nx46_so_release_metadata.test.mjs` | 1 | base/env; same named failures reproduced |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | base/env; same named failures reproduced |

Exact names, raw failure excerpts, replay commands and base counts are in `selector-compare.json` and `selector-base-replay.json`; all selected failures match named base failures. Comparisons normalize repository roots, the process-specific /proc PID, the NX140 temporary evidence directory and internal async stack frames; no error code, assertion value or resource result is normalized. The Mac base/env rule applies; none is a failure of the NQ08 deliverable. The I1e /proc exception left its already-failing fixture alive. Only its verified descendants in this worktree / the owned base worktree were stopped, deepest first; the original failure remains in both logs. PID ancestry, cwd and SIGTERM evidence: `fixture-cleanup.json`, `selector-owned-cleanup.json` and the base replay cleanup JSON. No unrelated process was signalled. Base server replays reuse already-installed dependencies through owned temporary symlinks (`dependency-links.json`); no package is installed or downloaded.

## Census decisions and budgets

- NPC index/enumeration: 46 hits. Keep all 80 existing IDs and the [8,24,48,80] tier census unchanged; nq_t01..04 never enter NPC80/index. Runtime disjointness and reserved-prefix controls pass.
- NQ bus/storage on base: 0 / 0 hits. Add only the specified local flower key and flower_given event; no account/player persistence or other bus type.
- Humanoid callers: 42 hits. Inject makeHumanoid and preserve module-owned material caches; real Three.js geometry/skeleton/blob disposal spies pass exactly once, shared body/depth materials zero times.
- Focused js/content walker references: 164; conservative walker/caller hits: 4818. Each hit has a preserve/no-exclusion decision. No census, fixtures, localization baseline, proper-name list or brand allowlist was edited.
- `budget.json`: tiers 0/1/2/3 each have four teachers, two meshes and 801 rig triangles per teacher, total 8 meshes / 3,204 rig triangles. This is the contract's sum of rig.tris, measured with the Node TIER stub. It is below the T0 40 calls / 12k triangle ceiling for this roster; the host still checks combined room budgets. No added light, shadow pass or decorative gift mesh.

## Gaps and integration ownership

- `content/nq/*.json` is absent from tools/pages_manifest.json's per-file content globs. NQ13 must include the content in its integration/publication work; that read-only manifest was not edited here.
- NQ13/NQ00 supply actual gate/room spots, the shared contract L/events/clock/storage and the default-OFF feature wiring. Contract.js is not on the base, so these modules do not import it.
- NQ13/NQ14 own visuals, browser evidence and combined room-budget validation. This task claims only local behavior, resource ownership and Node mesh/triangle counts.
- The detached base worktree is removed after replay completion. No commit is made there. Final scope, commit and task-by-task review are in `scope.txt`, `commit.json` and `self_review.md` in the evidence directory.

## NQ08 (2026-11-13)

- Humanoid body/depth materials are module caches. Dispose only per-instance body geometry, skeleton and blob resources; inject makeHumanoid so the feature stays inert until installed by its owner.
- Daily actions must use the same injected VN clock for persistence and eligibility. Keep the current day transient in read-only snapshots and store only version, claim day, held count and teacher/day receipts; commit before notifying synchronous subscribers.
- Build the dialog exclusively with its injected document and L, keep every visible phrase in bilingual content, and track/removal-test every listener. Deterministic per-role cursors support alumni without personal names, year or class placeholders.
- New feature files must pass existing generic scans without widening baselines/censuses. Reproduce Mac-only or inherited failures on the exact pinned base, retain their original failures, and document publication globs for the integration owner.
- Content-capture tests that enumerate the working tree and read each file from HEAD need new content to be committed before the final selector run. Staging makes E10 see a new test but does not make a new JSON path available to git show HEAD.

STATUS: GO
