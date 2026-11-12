# NQ09 — Về thăm trường

Base/initial HEAD: `8bc151bf8ae184c27e4b060f616c941b47938145`; branch: `mac/NQ09`. The pinned base was used for every comparison. Native runtime: macOS arm64, Node `v24.22.2`. Initial worktree status was clean.

Evidence directory (E): `/Users/macstudio/hp-world-work/jobs-out/NQ09`. This report is also copied byte-for-byte to `E/NQ09_REPORT.md`.

Outcome: **NO-GO**. The tracker, photo listener and deterministic badge drawing satisfy their functional tests, but the release source-context gate adds four findings for the badge's injected wrapped text. A focused regression preserves this failure. The relevant classifier/build policy is outside NQ09's write set: `tools/source_text_context.mjs:248`, `:278`, `:423` and `tools/build_pages.mjs:352`. No outside file or allowance was changed.

## Delivered API for NQ13 / NQ18

All three modules are inert factories. They do not install themselves, parse flags, import peer producers or `contract.js`, or modify the main entry point. NQ13 must create them only for `?nq2011=1`; the flag remains off by default.

```js
createVisitTracker({ content, events = globalThis, storage, now = Date.now,
  titles = null, v2Enabled = () => false })
// Storage omission uses a guarded globalThis.localStorage getter.
// API: progress(), syncTitle(), reset(), dispose().

drawBadge(ctx, { size = 256, L, content, year })
badgeCanvas({ document, ...opts }) // opts are the drawBadge options; returns canvas

createPhotoSpot({ x, z, radius = 4, events = globalThis, emit })
// API: shoot({x, z}) -> boolean, dispose().
// Optional emit receives the detail object, not an event-name argument.
```

`content` is the parsed `content/nq/visit.json`; `L(pair)` selects `vi` or `en`. It contains seven ordered label/hint pairs, three badge pairs, three UI pairs, and the title id. All 20 visible text pairs are nonblank and have matching placeholders. There is no logo, motto, anthem or extra named person/brand.

The tracker listens only to `hp3d:nq`:

| Step | Accepted facts / fields |
| --- | --- |
| `gate` | `gate_enter`; opens tracking. All previous facts are discarded. |
| `flag` | `flag_visit` |
| `exhibits` | `exhibit_view`; reads `detail.id ?? detail.exhibitId`, needs five distinct valid ids. |
| `seat_write` | Both `seat` and `board_post`, in either order. |
| `show` | `show_watched` |
| `flower` | `flower_given`; `detail.teacherId` (for example `nq_t01`) is accepted producer metadata. Completion uses the fact type; the teacher id is not retained or required. |
| `photo` | `photo_taken` |

After the gate, all steps accept any order. Unknown/malformed facts, `badge_earned` and `ceremony_phase` do nothing. `progress()` returns a deeply frozen `{steps:[{id,done}],count,total:7,badge}`. `dispose()` removes only the owned listener and is idempotent. `reset()` is for QA and starts a new stored-state lifetime; it does not revoke held titles.

Storage key: `hp3d.nq.visit.v1`, containing only:

```js
{ v: 1, started: false, done: {}, exhibits: [], seat: false,
  board: false, badgeAt: null }
```

`started`, `seat`, and `board` are booleans. `done` contains only completed known ids mapped to `true`. Exhibit ids are unique, at most 64, and match `/^[a-z0-9_.-]{1,64}$/`. `badgeAt` is the injected award timestamp, with `null` for unawarded; timestamp zero is valid. Restoring sanitizes extra fields and reconstructs exhibit/seat completion. Denied storage access, read/write exceptions and garbage fall back to working memory. A storage failure cannot provide persistence across different instances.

The award is saved before publishing exactly one event per stored-state lifetime:

```js
new CustomEvent('hp3d:nq', { detail: {
  type: 'badge_earned', badge: 'nq2011_visit', day: vnDay(awardTimestamp)
} })
```

`vnDay` is imported from the unchanged shared clock and uses UTC+7. Reloading a stored badge never republishes it. The injected title service receives `grant('title_nq2011_ve_tham_truong')` only when `v2Enabled()` is true. `syncTitle()` reconciles later activation, suppresses repeated successful calls in the instance, and swallows service failures. The injected title service's own idempotency covers reloads; construction also reconciles a previously stored badge when v2 is already enabled.

The photo listener reads `hp-photo-shot.detail.position.{x,z}` (player position, not camera position). Finite horizontal positions within the inclusive radius emit one `{type:'photo_taken',spot:'nq_photo'}` detail per invocation. Default emission dispatches `CustomEvent('hp3d:nq',{detail})` on the injected target. Invalid spot coordinates/radius throw `TypeError` at creation. `shoot(pos)` uses exactly the same check and stops after disposal.

For the non-v2 path, NQ13 must call `spot.shoot({x:player.pos.x,z:player.pos.z})` from the successful spot capture interaction, because the existing camera producer publishes `hp-photo-shot` only when v2 is enabled. Choose the matching capture path so one shot enters the listener once. No change to `photo4.js`, `so_boot.js` or titles was made.

The badge draws two ribbon tails and a medal/ring using canvas paths only. School, medal name and year line come through `L(content.badge.*)`; text is NFC and wrapped using `"Be Vietnam Pro", sans-serif`. `year` is injected; no randomness, clock reads, images, SVG or logo are involved. `badgeCanvas` creates a square canvas using the injected document. Pixel/font rendering review remains NQ14's responsibility.

## Validation A0–A6

Every long command ran through `node E/deadline.mjs <seconds> ...`, equivalent to `dl(){ node "$OUT/deadline.mjs" "$@"; }`, with `set -o pipefail` for shell pipelines. The helper owns the spawned process group, verifies ancestry/cwd before signals, uses SIGTERM then SIGKILL after two seconds, and exits 124 on timeout. No timeout has been waived.

| Gate | Commands / outcome | Evidence |
| --- | --- | --- |
| A0 | Read `CLAUDE.md`, relevant `KNOWLEDGE.md`; root/docs `DESIGN_1211.md` and nested instructions absent. `git show BASE:path` + multiline regex: all seven REQUIRES and the REQUIRES_NOT passed; validation exit 0. | `dispatch.json`, `requires.json`, `runtime.json` |
| A1 | `git grep -n -E <category-pattern> BASE -- 'tests/**' 'tools/**'`; exit 0 with hits, exit 1 for the two absent NQ namespaces. All 457 hits have a decision. | `census.txt` |
| A2 **FAIL** | `dl 300 node --test --test-concurrency=1 tests/nq/nq09_visit.test.mjs`: unchanged production exit 1 at the required first assertion (actual 0, expected 1). The original 24 functional/localization tests passed twice. After adding the release-context regression, final runs both exit 1: **24 pass / 1 owned fail / 0 skip / 0 todo**. The final 25-case test file also preserves the required first behavioral red on the detached pinned base without import/syntax failure. | `base-red-initial.log`, `base-red.tap`, `before-release-regression-final*.tap`, `final.tap`, `final2.tap`, `badge_hash.txt` |
| A3 | Exact four-file neighbour command below: base and candidate both exit 1, 35 pass / 2 fail / 0 skip. Both failures are identical missing-`three` resolution before test loading (`base/env`). With the repository register preload, both exit 0, 67 pass / 0 fail / 0 skip. | `neighbours.json`, `neighbours-*.tap`, `neighbours-register.json` |
| A4 **FAIL** | Staged all six allowed paths before census. Exact regression command below: final candidate exit 1, **87 pass / 2 fail / 0 skip**; base excluding the NQ test exit 1, 63 pass / 1 inherited NX131 failure / 0 skip. The extra owned failure is the new release-context regression. Content CI exit 0; strict new content exit 0 with 0 findings; brand CLI exit 0; JS CI exit 1 identically on base. | `regression.log`, `regression-base.log`, `regression-summary.json`, `scans.json`, `scans-base.json`, `scanner-ratchet.json` |
| A5 **FAIL** | `dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 8bc151bf8ae184c27e4b060f616c941b47938145 --json --no-cache`: exit 0, `full=false`, 353 selected / 1555 total. Completed first `dl 3600 ... --run --no-cache`: exit 1, 3322 pass / 29 fail / 16 skip; 25 inherited causes and four staging/HEAD failures. A committed-HEAD follow-up used the identical selection and exposed **four new owned badge source-context findings** in three already-failing build assertions; it was stopped after the outside-write-set blocker was confirmed. No passing follow-up selector summary is claimed. | `selection-initial.json`, `selector-initial.log`, `selection.json`, `selector-postcommit-blocked.log`, `source-context-blocker.json`, `selector-restart-stop.json` |
| A6 | `git status --porcelain`, `git diff --stat BASE`, allowed-path comparison: exactly six allowed paths. `node --check` on each of the three JS files exits 0; `git diff --check --cached` exits 0. GPU/browser/diag/waterbfs: N/A, no renderer/world change and no visual claim. | `scope.txt`, `implementation-sha256.json`, final `self_review.md` |

Exact A3 command (on candidate and detached base):

```sh
dl 900 node --test --test-concurrency=1 tests/v2/g16b_content.test.mjs tests/v2/nx26_photo_host.test.mjs tests/v2/qaf3_photo_overlay.test.mjs tests/v2/nx172_goals.test.mjs
```

The supplementary parity run inserts `--import ./tests/net/register.mjs` before `--test`, using the same four files. The detached base temporarily reused the candidate's existing `server/node_modules` through an owned symlink; there were no downloads or installs. The owned symlink and detached worktree are removed after the final comparisons.

Exact A4 commands:

```sh
dl 900 node --test --test-concurrency=1 tests/nq/nq09_*.test.mjs tests/v2/g23_client.test.mjs tests/v2/g23_places.test.mjs tests/rel1_worker_imports.test.mjs tests/a11_lm_budget.test.mjs tests/i18n/nx131_js_scan.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/asset1_brand_grep.test.mjs
dl 300 node tools/check_i18n_content.mjs --ci
dl 300 node tools/check_i18n_content.mjs --files content/nq/visit.json
dl 300 node tools/ci_brand_grep.mjs
dl 300 node tools/check_i18n_js.mjs --ci
```

Content CI retains the same 167 inherited findings (base 315 files; candidate 316). The JS repository scan retains exactly 9217 strict findings on each side; its 15 ratchet findings in `js/lm/index.js`, `js/phone/house.js`, and `js/v2/solo/player_rep.js` are identical, including growth/decrease records. Each new NQ module has 0 findings. No baseline, scanner, census, fixture or proper-name allowance was changed.

Badge recording SHA-256, size 256, Vietnamese, year 2026:

```text
991bd98c87a3c8251f315e64af65b391f0434b0731a34f5ea4027665e4d6fd95
```

Both final runs produce this same pinned digest despite the separate release-policy failure. The recording Proxy logs every method call/property set with numeric arguments rounded to 1e-6; repeated renders are equal, 2027 differs, and recorded `fillText` includes NFC `THPT Ngô Quyền`. This is drawing-command evidence, not raster evidence.

Initial selector summary (before the local implementation commit):

```text
TEST_SELECT pass=3322 fail=29 files=353 ms=3021812 skip=16
```

The post-commit follow-up did not complete: it established the owned release blocker and was deliberately stopped. `selector.log` retains the completed first run; `selector-postcommit-blocked.log` retains the follow-up. The final local regression is 24 pass / 1 fail, so GO is forbidden independently of inherited Mac failures.

## Census decisions and inherited failures

`census.txt` records each base hit and its decision: 26 photo listener/fixture hits; 90 title-related hits; no `hp3d:nq` or `hp3d.nq.` hits; 177 so16 references/counters; 164 JS/content walker references. Existing producers/listeners, registries, so16 content/counters, walkers and census fixtures remain unchanged. New files pass the unchanged E10/NX225, import, budget, brand and per-file localization checks. There are no incidental rows or exemptions.

Completed initial-run comparisons are recorded in `selector-cause-comparison-initial.json` and corresponding `selector-base-*.log` files: 25 causes reproduce on base, and the four social-capture failures were caused by indexed content absent from HEAD. The existing I1e `/proc` cleanup fixture failed and left interval children running on macOS; only this job's fixture PIDs were stopped after live ancestry and allowed-cwd verification. The same failure and owned cleanup were reproduced on base. `selector-owned-processes.json`, `owned-cleanup.json`, `selector-base-i1e-cleanup.json` and `selector-cleanup.json` retain the audit. The later selector stop also verified every process-group member's ancestry and cwd (`selector-restart-stop.json`); its group has zero remaining processes (`selector-restart-cleanup-check.json`). No other job's process was signalled.

The first candidate run also exposed a staging/HEAD mismatch in legacy capture checks: `server/bots/v2_scen_social.mjs:21` enumerates indexed content with `git ls-files`, then line 24 reads each `HEAD:path`. Newly staged `content/nq/visit.json` was absent from the old HEAD, so the read failed before those scenarios could execute. An isolated repeat confirmed this exact Git error; the detached base runs those social scenarios successfully. The implementation was committed as `bb7d0a6c64ed4c9fe777943a0ae02f5b2d6843c7` before the follow-up. `head-index-check.json` confirms all 927 capture inputs exist in that HEAD, and `validation-head.json` records the clean worktree and identical 353-file selection. Completion of the social scenarios after that commit is unmeasured because the follow-up was stopped at the separate release blocker. NX140's `child-rss-ceiling` failures reproduce on base and are `base/env`.

The 25 initial `base/env` failures are: NX86 supervisor/prctl (4); G16a generated art pin (1); I1e `/proc` cleanup (1); NX07 Linux supervisor (2); NX46 generated art pin (1); NX75 Linux lifetime fixtures (4); build-pages plan/auth checks (2); GLB build plan (1); NX83 release fixture cleanup (3); NX131 repository ratchet (1); I1a `/work` fixture path (1); I1e `/proc/self/task` (1); NX140 child RSS ceiling (3). Cause comparison retains assertion values; only repository roots, process-id paths and named diagnostic temp/timing/hash fields are normalized. The post-commit badge findings are owned and are **not** classified as base/env.

## Blocking owned findings

The committed build checks report `source-context: Computed member in text flow` at `js/nq/visit/badge.js:31:55`, `:65:9`, `:66:9` and `:69:9`. The collector treats canvas `fillText` as a signage sink, cannot resolve wrapped text derived from the injected localized content, and the build rejects unknown sinks. A direct `for...of`, a normal `forEach`, and a bound callback still produce unresolved-text/callee findings; `source-context-blocker.json` records the in-memory probes. None of those trial variants was applied.

The final focused test `NQ09 badge: injected text must pass the release source-context gate` intentionally requires zero findings and currently fails with those four rows. Fixing the supported injected-UI-text classification requires a reviewed change outside the write set at `tools/source_text_context.mjs:248/278/423` and `tools/build_pages.mjs:352`. NQ09 does not weaken that gate or hide the canvas call behind an unsupported invocation. Under the task's outside-edit rule, this is a required NO-GO.

## Integration gaps and limits

- `js/phone/rep.js:15` has no friendly label for `title_nq2011_ve_tham_truong`; it currently falls back to `nq2011 ve tham truong`. Follow up during integration; this read-only file was not edited.
- `content/nq/*.json` is absent from `tools/pages_manifest.json`; NQ13 owns publication/flag wiring. No main entry point or manifest was edited.
- NQ13 supplies event/storage/clock/title services, current localized content/year and the successful non-v2 `shoot(pos)` wiring. NQ14 reviews badge pixels. This delivery makes no browser, GPU, world-rendering or performance claim.

## NQ09 (2026-11-13)

- Keep local visit progress independent of v2 story/side-quest services. Discard pre-gate facts, then accept post-gate facts in any order; deduplicate exhibit ids and require both seat and board facts.
- Persist a nullable award timestamp before dispatching the award event. A zero timestamp is valid; reloads and synchronous reentrant facts must not award again. Reconcile optional v2 titles through the injected idempotent service.
- The current photo event carries player position and is v2-gated. A separate `shoot(pos)` seam is required for successful non-v2 spot captures; compare only finite horizontal coordinates.
- The shared Node canvas stub does not rasterize. Hash a recording 2D context for deterministic command evidence and leave pixel review to the visual owner. Compare inherited Mac failures with the pinned base without changing assertions or census allowances.
- HEAD-based capture tools can enumerate the index with `git ls-files` and then read blobs from HEAD. After staging a new content file for census, commit the completed files before running those capture checks; otherwise Git rejects the new path before any scenario executes. Keep the required assertion and source unchanged.
- Brand-hit and localization scans can be clean while release source-context still rejects dynamic canvas text. Check both classifier errors and unknown signage sinks. Injected localized badge text needs reviewed UI-text provenance support; preserve a failing regression when that support is outside the task's write set.

STATUS: NO-GO: badge text has four new release source-context findings; required policy change is outside the write set (tools/source_text_context.mjs:278, tools/build_pages.mjs:352).
