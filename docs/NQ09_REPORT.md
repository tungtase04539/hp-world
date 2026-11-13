# NQ09FFU — VI badge wrap follow-up (2026-11-13)

Pinned BASE: `7496297740f63e8a795d87b3a770dacbc114ab66`; branch `mac/NQ09FFU`.
Evidence E: `/Users/macstudio/hp-world-work/jobs-out/NQ09FFU`.
Commands below run in the dispatched worktree with `dl N` meaning
`python3 E/deadline.py N`; the helper verifies descendant ancestry and cwd before any timeout signal.

| Task | Result, command and evidence |
| --- | --- |
| 1. Dispatched NQ09 tests | PASS: `dl 300 node --test --test-concurrency=1 tests/nq/nq09_*.test.mjs` on unchanged pinned-base production and tests: **31 pass, 0 fail/skip/TODO**. `E/dispatched.tap`, `E/base-provenance.json`. |
| 2. VI name wrap | PASS: remove the middle dot from VI `badge.name`, retaining the NBSP phrase and quotes. Recorded lines are `Kỷ niệm chương ` / `"Về thăm trường ` / `20/11"`. Name is 13 px, school is largest at 16 px; name-to-school gap is 22.6 px (EN 29.1 px). Product JS needs no change. The new `VI name never leaves a separator at a line end` regression fails by assertion on pinned-base production (`E/base-red.tap`); `E/badge-run1.json` records the corrected draw operations and geometry. |
| 3. Ops hash | PASS: `dl 30 node E/export_badge.mjs` twice produces byte-identical `E/badge-run1.json` and `E/badge-run2.json` (`cmp`, exit 0). VI / 256 / 2026 SHA-256 is `21617d58d7c8010b91521ad3731046ecffe78ea87162e12f2b8f6942734d81eb`; re-pinned in the existing test. EN hash remains `7a4b0c8a6e92372d44295c93606209530f702ae49b4370d99fa341eeeed2be15`. |

After the fix, the task-1 command passes **32/32 twice**, including the new regression
(`E/final1.tap`, `E/final2.tap`); both print the new VI hash. Adding
`--import ./tests/net/register.mjs` also passes **32/32** (`E/preload.tap`).
Selector: `dl 3600 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 7496297740f63e8a795d87b3a770dacbc114ab66 --run --concurrency 1 --no-cache`.
It ran **63/1635 files, full=false**; the full suite was not run. Exact footer:

```text
TEST_SELECT pass=901 fail=17 files=63 ms=1399082 skip=10
```

Fifteen failures match detached pinned-base replays byte-for-byte after normalizing
only the worktree path (`E/failure-comparison.json`, `E/base-root.log`,
`E/base-v2.log`, `E/base-pages.log`): FIX2FU 3, NX86 4, NX07 2, NX75 4,
Pages 2; classified **base/env**. The other two were NX112's Git-blob precondition:
the uncommitted VI JSON path produced 22 bytes where zero were required.
After code commit `70af4ab9e`, `cd server && dl 1200 node --test --test-concurrency=1 test/nx112_u18_cohort.test.js`
passes **6/6**, zero failures/skips (`E/nx112-clean.tap`). No selector failure remains unresolved.
Full command/evidence accounting and host process review are in `E/NQ09FFU_REPORT.md`.
Only the VI JSON leaf, two NQ09 test files, and this report change; Incidental: none.
The NQ09F report below retains the original integration/API handoff and its historical evidence.

# NQ09F — Về thăm trường: UI-text and badge polish

Pinned BASE: `dca2e681ced61daac69584470e6bcc69097ea852`. Branch: `mac/NQ09F`. Native macOS arm64 / Node v24.22.2. Evidence (E): `/Users/macstudio/hp-world-work/jobs-out/NQ09F`. `docs/NQ09_REPORT.md`, `E/NQ09_REPORT.md`, and `E/NQ09F_REPORT.md` have identical bytes.

NQ09F code commit: `47843c4b2` (Vietnamese message and required co-author trailer). The final report is committed separately on the same branch. Nothing was pushed, deployed, installed, or fetched. No credentials or authentication homes were read. No child agents were used.

## Setup and scope

Read `CLAUDE.md`, relevant `KNOWLEDGE.md` testing guidance, and all four MAC_ATTACH inputs. The eight dispatch contracts were checked against `git show BASE:path` using multiline regular expressions before the merge; all passed (`requires.json`).

The supplied local `fix/NQ09` ref actually points to `8bc151bf8ae184c27e4b060f616c941b47938145`, an ancestor of BASE without the NQ09 files. Consequently the required `git merge --no-ff fix/NQ09` returned “Already up to date.” The matching original six-file implementation exists as `bad8de88d`; merging that exact commit produced merge `6b52a47498df568bf3afc141357ce091010d0c4d`. All three post-merge file-content preconditions passed (`merge.txt`, `pre.txt`). Shared refs were left untouched.

The required setup imported tracker/photo-spot code, content, badge, tests, and the report. NQ09F edits only `js/nq/visit/badge.js`, `content/nq/visit.json`, `tests/nq/nq09_*.test.mjs`, and this report. `tracker.js` and `photo_spot.js` remain byte-identical to `bad8de88d`; their SHA-256 values are in `provenance.json`. All tools, the shared UI-text API, character code, baselines, and other product files remain unchanged. Incidental: none.

## Findings 1–4

| Finding | Result and command | Evidence |
| --- | --- | --- |
| 1. Badge text through the UI-text API | PASS. JSON import registered once by `contentTable`; `contentText` mints name/school, `uiFormat` fills the safe integer year, `uiWrap` returns tagged lines, and `drawUiText` draws each line. No direct content/player canvas sink. Plain-string layout input throws `TypeError('ui_text_untagged')` before painting. `dl 300 node --test --test-concurrency=1 tests/nq/nq09_*.test.mjs`; `dl 300 node E/scan_release.mjs`. | `base-red.tap`, `final.tap`, `final2.tap`, `scanner.txt` |
| 2. EN/VI wrapping and spacing | PASS. EN name is “School Visit · 20/11”; EN year line is “Return day · 2026”. NBSP is present inside the VI return phrase and before `{year}`. The phrase stays on one recorded line; each year line fits on one line. Name-to-school gaps are VI 22.6 px / EN 29.1 px, using middle-baseline font boxes. `dl 300 node --test tests/nq/nq09_badge_api.test.mjs`; F1 plus `dl 30 node E/export_layout.mjs`. | `nbsp.tap`, `final.tap`, `layout.txt` |
| 3. Phone readability and medal field | PASS. On a 256-unit badge, name/year text is 13 px, school text is the largest at 16 px. Outer radius is 96, cream field radius 90, ring radii 93/87 with 1 px strokes. Colours remain `#59421f` on `#fff2cb`; two ribbon tails remain. No clock/random/image/SVG input. F1 recording-context assertions and F6 export. | `final.tap`, `layout.txt`, `scanner.txt` |
| 4. Deterministic hash | PASS. Two complete F1 runs each pass 31/31, with zero failures/skips/TODOs and the same re-pinned SHA-256 below. The original repeated-render and changed-year assertions remain. | `final.tap`, `final2.tap`, `badge_hash.txt` |

Recording-context SHA-256 (VI, 256, year 2026):

```text
3864bb044e4fc9d51f74307f53800e56da7af8b7bd2cac3c2c00a4b29873bffd
```

## Failing-first and API handoff

Before changing production, the NBSP unit test passed and demonstrated that `uiWrap('A\u00a0B', 2, codepointMeasure)` yields `['A\u00a0', 'B']`: U+00A0 can be split by the grapheme fallback. No change to `ui_text.js` was made. Wording and the 144-unit name/year width achieve the required standard 2026 layout. TXP1 follow-up: NBSP does not provide an absolute no-break guarantee for overlong runs.

Then F1 on the merged, unchanged production produced exactly **25 pass / 3 fail / 0 skip / 0 TODO**: the existing release source-context assertion (four “Computed member in text flow” findings), the new `release text passes checkContent` twin (the same four findings), and the new `sinks refuse untagged text` assertion (missing TypeError). All 24 original functional tests passed. `base-red.tap` contains the actual red run; no import or syntax error caused it.

The new tests were also copied temporarily into the detached pinned BASE and run with `--test-name-pattern='tracker: 7 steps award|release text passes checkContent|sinks refuse untagged text'`. All three failed by explicit assertions, including NQ09’s original first behavioral assertion; no SyntaxError or ERR_MODULE_NOT_FOUND occurred (`pinned-base-red.tap`). Those copies were removed before baseline regression runs.

```js
drawBadge(ctx, { size = 256, lang = 'vi', year, L } = {})
badgeCanvas({ document, ...opts })
```

**NQ13 passes `lang`** (`'vi'` or `'en'`) and a safe integer `year`. `L` is optional legacy compatibility: it is called once with `{vi:'vi', en:'en'}` solely to choose the language; when provided it selects the language instead of `lang`. Injected `content` is never read. The shipped `content/nq/visit.json` owns all badge copy. Invalid years throw TypeError before drawing. `badgeCanvas` retains its injected-document/square-canvas shape and forwards the options.

Both NQ test files self-load `../net/register.mjs` as their first statement and import repository modules dynamically afterward. The existing 25 test names, original first assertion, and all tracker/photo functionality remain; badge call shape, the expected NBSP copy, retained wrap whitespace, and the explicitly required hash pin were adapted.

The original NQ09 integration contracts remain: `createVisitTracker({content,events=globalThis,storage,now=Date.now,titles=null,v2Enabled=()=>false})` exposes `progress/syncTitle/reset/dispose`; guarded storage fallback is unchanged. Seven steps are gate, flag, five distinct exhibits (`detail.id ?? detail.exhibitId`), seat+board in either order, show, flower, and photo. Pre-gate facts are discarded. `flower_given.detail.teacherId` is accepted metadata; completion depends on the type. Storage key `hp3d.nq.visit.v1` contains only `{v:1,started,done,exhibits,seat,board,badgeAt}`; exhibits are unique/capped at 64 and an award timestamp of zero is valid. Award is saved before one `hp3d:nq` detail `{type:'badge_earned',badge:'nq2011_visit',day:vnDay(timestamp)}` per stored lifetime. The title `title_nq2011_ve_tham_truong` is granted through injected titles only with v2 enabled. `createPhotoSpot({x,z,radius=4,events=globalThis,emit})` exposes `shoot({x,z})/dispose`, uses finite horizontal distance with an inclusive boundary, and emits `{type:'photo_taken',spot:'nq_photo'}`. NQ13 must wire successful non-v2 capture to `shoot`; existing `hp-photo-shot` uses player position and is v2-gated. No self-install/flag/main-entry wiring was added.

## Acceptance F0–F7

Commands used `set -o pipefail`, `OUT=E`, and `dl(){ node "$OUT/deadline.mjs" "$@"; }`. The job-local helper creates an owned process group, verifies ancestry/cwd before signals, sends SIGTERM then SIGKILL after two seconds, and returns 124 on timeout. Its bounded-child self-test returns 124 (`deadline-selftest.txt`).

| Gate | Result, command, evidence |
| --- | --- |
| F0 | PASS. Pre-merge BASE captured; eight `git show BASE:path` multiline checks pass, followed by the documented matching-commit merge and three content preconditions. `requires.json`, `base.txt`, `merge.txt`, `pre.txt`. |
| F1 | PASS. `dl 300 node --test --test-concurrency=1 tests/nq/nq09_*.test.mjs`: required red before the fix, then 31 pass / 0 fail / 0 skip / 0 TODO twice. `base-red.tap`, `final.tap`, `final2.tap`, `badge_hash.txt`. |
| F2 | PASS. `dl 300 node --test tests/nq/nq09_visit.test.mjs` and `dl 300 node --import ./tests/net/register.mjs --test tests/nq/nq09_visit.test.mjs`: each 25/25, zero skip/TODO. The new API test also passes with the explicit preload, 6/6. `ci-plain.tap`, `ci-import.tap`, `api-ci-import.tap`. |
| F3 | PASS. Every JS file new under `js/nq/**` versus BASE (`badge`, `tracker`, `photo_spot`) has `checkContent(f,releaseText(f,s).check,rules,s).errors=[]`, classifier errors `[]`, and unknown signs `[]`. `dl 300 node E/scan_release.mjs` → `scanner.txt`. |
| F4 | PASS. `dl 300 node tools/ci_brand_grep.mjs`, `dl 300 node tools/check_i18n_js.mjs --ci`, and `dl 300 node tools/check_i18n_content.mjs --files content/nq/visit.json` each exit 0; strict new content has 0 findings. Brand output is identical to BASE; all 9071 inherited JS strict findings are identical (956→959 scanned owners, three new zero-finding modules). `scans-exits.txt`, `base-scans-exits.txt`, `brand.txt`, `i18n-js.txt`, `i18n-content.txt`, `provenance.json`. |
| F5 | PASS under the binding base/env exception. Selector exit 1, 3558 pass / 30 inherited fail / 16 skip across 369 files; all failures matched on BASE. `selector.log`, `selector-exit.txt`, `selection.json`, `failure-comparison.json`, `base-*.tap`. |
| F6 | PASS. EN/VI recording-context layout includes text, font px, and y for every line; min 13 px, school 16 px, gaps 22.6/29.1 px, intact VI phrase, single-line year, all fillText inputs NFC. F1 assertions plus `dl 30 node E/export_layout.mjs` → `layout.txt`. No raster/GPU claim. |
| F7 | PASS. NQ09F edits stay within its WRITE_SET; imported tracker/photo files are unchanged from original NQ09. `node --check` passes on all three product JS files and both test modules; diff whitespace check passes; no SVG text element in changed files. Final clean status, scoped diff, and report byte equality are recorded in `scope.txt`. |

The shared `js/shared/ui_text.js` has four source-context errors at lines 231/232/234/235, all “Unsupported call in text flow.” The shared file is byte-identical to BASE and the errors compare exactly (`scanner.txt`); TXP1 owns these inherited shared sinks. This component’s GO does not claim that TXP1’s remaining release work has merged.

Exact selector invocation:

```sh
dl 3600 node /Users/macstudio/hp-world-work/macq/jobs/NQ09F/incoming/inputs/box-attach/primer/test_select.mjs --base dca2e681ced61daac69584470e6bcc69097ea852 --run --no-cache
```

Plan: 369/1631 files, `full=false`; root+net 41, v2 54, pages 7, other 33, server 234. After the final report rewrite, `selection-final.json` confirms the exact same selected files. The full suite was not run. Exact completed selector footer:

```text
TEST_SELECT pass=3558 fail=30 files=369 ms=3327472 skip=16
```

The selector exits 1. All 30 failures across 16 files reproduce on the detached pinned BASE and are classified **base/env**. There are zero new or unresolved failures. `failure-comparison.json` records matching test names and cause signatures, expected/actual scalar fields, release source-context vectors, or structured lifecycle issues/inventories. Runtime paths/timings/PIDs are excluded from cause comparisons; semantic findings are retained. `sevb-comparison.json` independently hashes every offending line in that historical-diff assertion.

| Selected file | Failures | Base/env cause | Base evidence |
| --- | ---: | --- | --- |
| `tests/fix2fu_watchdog.test.mjs` | 3 | Linux `/proc` process enumeration; identical ENOENT refusals. Owned fixture/test cleanup is audited. | `base-fix2fu-watchdog.tap` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | Linux supervisor/prctl requirements on macOS. | `base-nx86.tap` |
| `tests/v2/i1e_activation.test.mjs` | 1 | Linux `/proc` process enumeration; identical ENOENT refusal. Owned detached descendants cleaned. | `base-i1e-activation.tap` |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | NX75 supervisor explicitly refuses unsupported platform darwin. | `base-nx07.tap` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | Identical held-startup assertion and three Linux supervisor refusals. | `base-nx75.tap` |
| `tests/v2/sevb_shelter.test.mjs` | 1 | Historical diff assertion; the same 24 offending non-ASCII lines have identical SHA-256 on both trees. | `base-sevb.tap` |
| `tests/pages/build_pages.test.mjs` | 2 | Identical inherited release source-context error vectors; zero visit-module errors. | `base-pages.tap` |
| `tests/pages/glb_parts.test.mjs` | 1 | Identical inherited release source-context error vector; zero visit-module errors. | `base-pages.tap` |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 3 | Identical lifecycle issue/inventory signatures and false/true interruption assertion. | `base-pages.tap` |
| `server/test/i1a_economy.test.js` | 1 | Identical durable fixture refusal at the Linux-only /work path. | `base-i1a.tap` |
| `server/test/i1e_internal.test.js` | 1 | Identical Linux /proc/self/task fixture refusal on macOS. | `base-i1e-internal.tap` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 | Identical child-RSS-ceiling failure in handler probes on this Mac. | `base-nx140.tap` |
| `server/test/nx170_actor_gate.test.js` | 1 | Identical inherited policy-census count drift (8 actual / 25 expected). | `base-policy-census.tap` |
| `server/test/nx196_platform_gate.test.js` | 1 | Identical inherited owned-gap snapshot count drift (22 actual / 50 expected). | `base-policy-census.tap` |
| `server/test/nx197_social_gate.test.js` | 1 | Identical inherited reviewed-baseline count drift (14 actual / 44 expected). | `base-policy-census.tap` |
| `server/test/nx203_safety_routes.test.js` | 1 | Identical inherited policy-key array drift; full assertion diff compared. | `base-policy-census.tap` |

Existing selected tests ran in their normal selected modes, including any headless browser paths they exercise. Badge gates and new tests use Node recording contexts only. No manual GPU/browser or deployment validation was added. The detached BASE worktree reused the preinstalled server/QA dependency symlinks, with no install or fetch, and was removed after comparisons.

The existing Linux-only watchdog and I1e fixture paths can leave owned Node children alive after `/proc` fails on macOS. Cleanup verified each specific PID’s live ancestry to this job’s recorded shell, its start identity, and its cwd under this worktree or E before signals. `cleanup-*.json` and `selector-processes.json` preserve the audit. `cleanup-final.json` confirms zero remaining members of the selector/base process groups and zero live tracked fixture identities. No process belonging to another job was signalled.

## Integration gaps

- `js/phone/rep.js` still needs the friendly title label; NQ09F does not own it.
- NQ13 owns content publication in `tools/pages_manifest.json`, the feature flag and module installation, and successful non-v2 `shoot(pos)` wiring. It supplies badge `lang`/`year`; it no longer injects badge content/localization text.
- NQ14 owns raster/font review. Recorded command geometry and synthetic text widths certify the specified Node layout checks only.

## NQ09F (2026-11-13)

- Register imported content once, keep the table reference, mint UiText at its keys, and retain that provenance through formatting/wrapping/drawing. A clean brand scan alone does not prove the release text flow.
- `uiWrap` retains the spaces at wrap opportunities; concatenate its plain lines directly when verifying exact text. Its grapheme fallback can split NBSP sequences, so size and shorten shipped copy for the required layout rather than modifying the shared module.
- Keep school text largest, give the name block a measured vertical gap, and pin the recording hash only after copy/layout changes. Compare repeated logs and changed-year behavior separately.
- Self-load the test register before repository imports so plain extra-group CI and explicit-preload modes exercise the same modules. Compare selected Mac/Linux-only failures against the pinned BASE without weakening old assertions.

STATUS: GO
