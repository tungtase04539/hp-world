# NX172 — Người Hải Phòng, danh hiệu và Lộ trình

Source HEAD captured before edits, and every base/diff target:
`4c58e16e17da549110219462b060181ced63661f`. Branch: `mac/NX172`.
Host: native arm64 macOS, preinstalled dependencies. Evidence directory:
`/Users/macstudio/hp-world-work/jobs-out/NX172` (`OUT` below).

The evaluator, server/solo title helpers, authenticated endpoint and localized
phone card are implemented. All 35 new tests pass. GO is blocked by seven new
route-census failures: the required endpoint needs reviewed metadata in two files
outside the authorized WRITE_SET. A concrete two-row patch is ready in OUT;
scope approval was requested and has not arrived. Neither fixture was changed.

## Behaviour and sources

| Criterion ID | Requirement | Input and source |
| --- | --- | --- |
| `chapters` | Six distinct completed chapters, ch1–ch6 | `server/src/game/origin.js` `readStoryFacts` / `chapterClaims`; ch0 and duplicates cannot substitute |
| `soPct` | Sổ Hải Phòng >= 90% | Existing Sổ snapshot `progress.overall.pct`, the same confirmed percentage exposed by `server/src/game/so.js` |
| `jobGroups` | At least Thợ in each of port, food, transport, service | Story ranks plus group mapping from `content/v2/jobs.json`; rank order hoc_viec, tho, tho_ca, chu |
| `npcs` | 20 distinct NPCs at Thân or above | Story `relLevels` and shared `REL_LEVELS`; `quen` is insufficient and `tri_ky` counts |

Threshold source: the task-supplied quote from
`design/gameplay-v2/GDD.md:75`, goal 2, and owner decision #12. The pure module
cites that path and line. The laptop-only document was not searched for or read.
The existing ch6 content unlock remains unchanged. No new gameplay threshold is
introduced. Malformed/hostile evaluator facts never throw and cannot meet the goal.

Server and solo return `{schema:'goals/1',goals:[...],titles:[...]}`. Each goal
contains four `{id,have,need,met}` records and an overall `met` boolean. The server
samples the existing Sổ service before opening its DB transaction: Sổ `state()`
owns a transaction and nesting it inside PGlite's transaction would deadlock.
Story facts, lazy grant and title listing then share the caller's transaction.
An active-account row lock and the entitlement primary key, with
`ON CONFLICT (account_id,item_id) DO NOTHING`, make concurrent grants idempotent.
Tests prove two concurrent GETs return the title with exactly one durable row,
quantity one, and rollback removes a grant made in the caller transaction.

`GET /v1/goals` provides `goals` and reuses the existing named rate-limit bucket
**`platformRead`**, keyed by account. It follows the neighbouring verified-player,
active-account, age and playtime policy. Zero progress is allowed. It adds no
timer or progress gate; disabled V2 registration is inert.

Solo titles use the existing store under `v2.titles`, with idempotent grant/list,
persistence and rollback. The one added physical boot line exposes `game.goals`
and scopes a solo Reputation launcher registration to the live session. Cleanup
restores the prior app registration and game property. The required
`npcOptions.store=solo.store` text is intact. Lazy icon creation keeps boot usable
without a DOM. No other boot line was edited.

The Lộ trình / Roadmap card uses plain DOM text in both online and solo modes,
shows the number of met criteria and each have/need pair, and lists every held
`title_*` entitlement ID and quantity, including an unknown future package.
Existing reputation tabs, boards and votes retain their implementation. Boards
render before waiting for goals; an unavailable or pending goals request cannot
block them. Retry affects only the roadmap. Account changes and disposal discard
late responses. No SVG text, emoji, renderer change or GPU/visual claim is added.

**Sổ effect:** reconciliation after granting `title_nguoi_hai_phong` does not
throw. `importLegacySo().unmapped` lists it as an `account_entitlements` source.
It adds no mapped Sổ entry or reward and does not inflate collection percentage.
The existing unmapped-title behaviour is preserved without changing the catalogue.

## Contract checks and Provides

`OUT/contract_gate.json` records all 13 file checks as OK, rechecked with
`git show 4c58e16e17da549110219462b060181ced63661f:<path>`; this includes the
required absence of a prior goals evaluator. `OUT/source.json` records the
pre-edit HEAD, branch and start time. The five REQUIRES_LOG entries rely on the
trusted depsd admission explicitly stated in the task. No raw `final_gate.log`
was supplied in the permitted paths: no independent log match is claimed and no
marker was synthesized.

All eight Provides regexes pass (`OUT/provides.json`, `OUT/final-audit.json`).
Their behaviour is exercised by the new tests:

| Provides | Behaviour evidence |
| --- | --- |
| `GOALS_VERSION`, `evaluateNguoiHaiPhong` | Exact schema, thresholds, 5/6 chapters, 89/90%, 3/4 groups, quen/than, 19/20 NPCs, higher ranks/levels, malformed facts and purity |
| `grantTitle`, `listTitles` | Real PGlite migrations, exactly-once concurrent grant, literal title prefix, account scope, rollback and generic future title |
| `readGoals` | Real story projection, real Sổ state, GET DTO, 3/4 partial account with no title, zero-progress access, auth and named limiter |
| `createSoloGoals`, `createSoloTitles` | Real solo story reader/store, persistence, idempotence, current-session guard and rollback |
| `rep.js` `title_` handling | DOM stub in vi/en online/solo, all held titles, numbers, existing boards, independent retry and late-response disposal |

## Commands and results

All long commands had an outer timeout. Tests used preinstalled dependencies;
no full suite was run. The installed Node runner uses spec output by default,
even for files named `.tap`; those files retain the exact requested command's
unmodified output.

```sh
node --test --test-concurrency=1 --test-timeout=900000 server/test/nx172_goals.test.js tests/v2/nx172_goals.test.mjs
```

- Tests FIRST, unchanged production: exit 1, `OUT/base-red.tap` and
  `base-red.exit`; missing new production modules, no setup/skip substitute.
  `pre_red_production_diff.txt` is empty.
- Final candidate, same command: exit 0, **35 pass / 0 fail / 0 skip**,
  `OUT/final.tap` and `final.exit`. Repeated after the pristine-base comparison
  restored and verified all source hashes.
- The final test sources also fail on missing production modules at the pinned
  base: `OUT/base-red-final.tap`, exit 1, and `base-red-final-proof.json`.

```sh
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 4c58e16e17da549110219462b060181ced63661f --json --no-cache
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 4c58e16e17da549110219462b060181ced63661f --run --no-cache
```

JSON selection: exit 0, **full=false**, 464 selected of 1414 files, 11 changed
paths (`OUT/selection.json`). Final selected run: exit 1,
`OUT/selector.log` and `selector.exit`. Literal summary:

```text
TEST_SELECT pass=4961 fail=52 files=464 ms=2647005 skip=21
```

The selected existing rep/so/story/origin tests have no new failures by name;
`OUT/related-selected-tests.json` identifies 13 relevant passing files. Existing
boot checks also pass 4/4 with the repository loader:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=120000 tests/v2/i1c_boot.test.mjs
```

Exit 0, `OUT/i1c-registered-after-fix.log`. The first complete, earlier candidate
selector produced `TEST_SELECT pass=4959 fail=54 files=464 ms=3782928 skip=21`
(exit 1, `pre-fix-selector.log`); the boot DOM-icon and added localization
findings found there were corrected before the final selected run.

### Pinned-base comparison and base/env

The 21 existing failed files from that earlier run were executed against a
pristine pinned-base working tree using the selector's own `runTests` and group
configuration. `OUT/base-compare.py` / `run-base-selected.mjs` save and restore
only the 11 candidate files, preserve HEAD, assert clean base status, and verify
every restored hash. Bounded restoring supervisor: `python3
/Users/macstudio/hp-world-work/jobs-out/NX172/base-compare.py`.
The test process exited 1; the restoring supervisor completed successfully.
`base-working-tree.txt` is empty; `candidate-restored.json` confirms restoration.

```text
TEST_SELECT pass=227 fail=42 files=21 ms=900481
```

The G17b DOM snapshot initially passed in that comparison, then failed in the
final candidate at 390 day, 390 night and 1280 night. Bounded pristine-base
reruns (`base-g17b.py`, `base-g17b-matrix.py`, `run-g17b-base.mjs`) reproduced all
three **by name**, at the same `flag off stays identical after cups CSS has
loaded` assertion: SVG `<use>` child rectangles intermittently measure zero.
See `base-g17b-1.log` through `base-g17b-4.log`, their exit files, the empty
`base-g17b-working-tree.txt`, and verified `base-g17b-restored.json`. No test,
assertion or snapshot was changed.

`OUT/failure-classification.json` classifies all 50 named final failures:
**43 base/env**, **7 new/required**. The raw 52 total also counts two failed
parent tests. Base/env groups, with matching diagnostics in the base evidence:

| Base/env files | Reproduced cause |
| --- | --- |
| `server/test/i1a_economy.test.js`, `server/test/i1e_internal.test.js`, `tests/v2/i1e_activation.test.mjs` | Linux `/work` or `/proc` paths absent on this Mac |
| `tests/nx86_mackit_negative_fixture.test.mjs`, `tests/nx87_overlap_fixture_contract.test.mjs`, `tests/v2/nx07_migration_scope.test.mjs`, `tests/v2/nx75_migration_fixture_lifetime.test.mjs`, `tests/v2/nx76_phone_fixture_ownership.test.mjs` | Linux subreaper/fixture-lifetime assumptions or dependent fixture startup |
| `tests/v2/fixtures/nxjc/rendered.test.mjs` | Existing Apple GPU lease timeout on both base and candidate; no GPU recovery or visual claim |
| `tests/v2/g17b_cups_tab_dom.test.mjs` | Intermittent SVG geometry snapshot, same named cases reproduced at base |
| `tests/e10_hermetic_census.test.mjs`, `tests/gfx_xb9_boot.test.mjs`, `tests/nx20_hermetic_inputs.test.mjs` | Existing host-path census, legacy renderer argument expectation, ARM floating-point fixture differences |
| `tests/pages/build_pages.test.mjs`, `tests/pages/glb_parts.test.mjs`, `tests/pages/nx83_release_fixture_lifetime.test.mjs` | Existing source-context/build and fixture barrier assertions; tests use stubs/dry-run and no release was performed |
| `server/test/nx140_gateway_seq_fuzz.test.js`, `server/test/nx91_lifecycle.test.js` | Existing handler/RSS and discovered-provider assertions, identical at base |

The Linux-only I1e smoke test leaves detached fixtures after its failed `/proc`
cleanup. The bounded base and final supervisors reaped only those owned fixture
descendants after the failed assertion and final aggregate marker, so the runner
could exit. Failures remain intact; `base-fixture-cleanup.json` and
`selector-fixture-cleanup.json` record the exact fixture PIDs. No unrelated host
process was stopped. Base/env failures alone are not the reason for NO-GO.

### Required unresolved census integration

`server/test/nx102_route_census.test.js` passes on the pinned base and fails seven
assertions on this candidate because `GET /v1/goals` is `unclassified_route`.
The exact failures are listed in `OUT/failure-classification.json`. They require
one route classification and one authenticated probe adapter in:

- `server/test/fixtures/nx102/routes.json`
- `server/test/fixtures/nx102/adapters.json`

Both paths are outside the task's explicit WRITE_SET. An asynchronous scope
question explained this constraint and supplied the concrete change. There has
been no reply, so neither file was edited. `OUT/route-census-proposal.patch` and
`census-proposal.json` contain the minimal proposed rows; they add no allowances
and weaken no assertions.

A real in-memory census using those exact proposed rows passes all six goals
probes, both flag modes, with zero coverage errors and zero new gaps:

```sh
node /Users/macstudio/hp-world-work/jobs-out/NX172/probe-census-proposal.mjs
```

Exit 0, `OUT/census-proposal-probe.json` / `.log` / `.exit`. This proves the
prepared metadata is concrete and reviewable; it does not replace applying and
verifying the authorized fixture update. That update remains the required gap.

## Scope and final audits

```sh
python3 /Users/macstudio/hp-world-work/jobs-out/NX172/final-audit.py
node tools/ci_brand_grep.mjs --root /Users/macstudio/hp-world-work/jobs-out/NX172/brand-root --json
git diff --check 4c58e16e17da549110219462b060181ced63661f
git diff --stat 4c58e16e17da549110219462b060181ced63661f
```

Final audit: exit 0, `OUT/final-audit.json`; all 11 changed paths are in WRITE_SET,
all eight Provides match, all 13 file contracts hold, and runtime/test hashes
match the final selected run. Boot diff is exactly **+1/-0**. The two census
fixtures are byte-identical to the pinned base. `OUT/diff-stat.txt` records the
complete staged diff, including new files; `OUT/diff-check.exit` records the
whitespace check.

Changed-file brand CLI: exit 0, zero hits/stale entries across the five changed
client JS files, mirrored byte-for-byte in `brand-root` (`OUT/brands.json`).
The same tool's `scanBrandText` also checks all 10 changed code/test files:
zero hits (`brands-all-changed.json`). Localization scanner comparison:
zero added findings (`i18n-changed-owners-final.json`, exit 0); the existing
baseline is untouched. Plain-text/SVG/emoji audit: `OUT/text-audit.json`.

The read-only KNOWLEDGE.md, content, migrations, story readers, Sổ, NPC, shop4,
other phone apps and i18n files are unchanged. The append-ready lesson follows.
Code and this report are committed locally on `mac/NX172`; the resulting commit
is recorded in `OUT/commit.json` and mandatory `OUT/self_review.md`. Report
copies are byte-identical at `docs/NX172_REPORT.md` and `OUT/NX172_REPORT.md`.
No dependency install, push, deploy, release, credential inspection or child agent
was performed. Features stopped before the T+165 cutoff.

## NX172 (2026-11-12)

Append-ready lesson for the read-only KNOWLEDGE.md: Sổ `state()` owns its DB
transaction, so sample it before a story/title caller transaction. Use the
entitlement primary key with `ON CONFLICT DO NOTHING` for lazy titles. Count
distinct ch1–ch6, four content-derived job groups and canonical NPC IDs; ch0,
duplicate chapters/jobs and `quen` must not satisfy the goal. A phone mount that
supports solo also needs a reachable solo launcher entry; scope that override to
the session and restore it on teardown. A roadmap request must not delay existing
reputation boards. Unknown `title_*` IDs are valid generic held titles and stay
unmapped in Sổ until their owner supplies a catalogue mapping.
Keep dynamic roadmap summary copy in a literal vi/en pair. Naming the bound
store transaction `transaction` avoids confusing the language scanner's `tx`
translation-call detector with this store operation. A new authenticated route
also needs reviewed census classification and probe metadata; request an explicit
WRITE_SET extension before editing metadata outside a task's authorized paths.

STATUS: NO-GO: seven new route-census failures require metadata in two files outside WRITE_SET; scope approval pending
