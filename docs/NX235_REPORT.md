# NX235 — Service frame language

Source implementation commit: `31fb9c4cf7d7ff5358d60a14b698ede98df4640f`.
Dispatch base: `34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7`.
Branch: `mac/NX235`. Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX235`.

The frame change is complete and its 26 new regressions pass. The job is
NO-GO because required A3 selected-file verification remains incomplete in
Pages and the remaining server coverage. This missing coverage is distinct from the inherited failures below;
those failures alone are not the reason for NO-GO. No failing new or changed
test is waived.

## Implementation and cases

Only `js/jobs4/service/frame.js` changes production behavior. Exactly
`options.lang === 'en'` selects English; default/unknown selects VI. Titles use
the existing design name pair and preserve the existing explicit-title override.
A private catalogue contains 13 complete literal VI/EN pairs: cancel, both
states of both settings, and all eight current D5 feedback templates. The
placeholder multisets match exactly.

English feedback is chosen only when the stored word matches that grade's
canonical VI template. Custom string words remain authoritative in every
language, with custom shape, token and audio ID preserved. Bilingual word
objects are not introduced; the existing string-only task/scorer schema stays
unchanged. Caller titles, setStep text and leaf placeholder values are inserted
verbatim, including `giơ cờ` in an English feedback wrapper. Leaf controls and
copy remain owned by their separate jobs.

The 26 regressions cover EN/VI/default/invalid language; all six job titles and
explicit title overrides; every D5 grade and placeholder; custom word/shape/
token; both settings states/toggles; repeated repaint/reopen without duplicate
listeners; pointer/keyboard hold, cancel and disposal; real G14 composition;
and identical VI/EN clock, audio, timer/quality model, payload and scoring
traces. The real musician task keeps the same perfect score and minigame time.

Exactly these four permitted files change; incidental exceptions: none.

| File | Purpose |
| --- | --- |
| `js/jobs4/service/frame.js` | Paired presentation copy and language selection |
| `tests/v2/nx235_service_frame_lang.test.mjs` | Behavioral regressions |
| `tests/v2/fixtures/nx235/host.mjs` | Self-made CPU-only DOM/port fixture, 3,779 bytes |
| `docs/NX235_REPORT.md` | Report and append-ready lesson |

The fixture is below 64 KiB each/256 KiB total. New tests have no pinned-SHA or
host-path inputs and import no test file. No index, integration, registry,
design, content, generator, baseline, shared rule, renderer, world, asset,
route, entitlement or wire event changes. Exports, action values, grade keys,
selectors, owner numbers/flags, fishing/kite hold split and Board API remain
unchanged. No new art or SVG text is added.

Tested SHA-256 values:

| File | SHA-256 |
| --- | --- |
| frame | `f5dd60b2ec4c4f7a4b8eae4c2843cca33dd6e035b23b6a791b12a535c8154f07` |
| test | `6bd5d479bed74e6cde846036f615451bc18d05883f461025ce696d270d178e95` |
| fixture | `1c9761a6ad8ef994f0eb9fd1d8cfe0a1133da581019baa9aa14e60c1c19ba35b` |

## A1 and A2

BASE was captured before edits and matched the admitted pin. Tests/fixture were
written before production changes. Accepted A1 imports the existing frame and
a real musician task, failing with actual `Bỏ ca · Esc` versus expected
`Leave shift · Esc`, and actual `Tay trái: tắt` versus expected
`Left-handed: off`. These are behavioral assertions, not setup/import/timeout,
skip or TODO evidence.

Below, D means `node "$OUT/deadline.mjs"`; OUT is the evidence directory above.
The helper is the supplied bounded process-group TERM/KILL wrapper.

```sh
D 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/nx235_service_frame_lang.test.mjs
```

| Run | Exit | Tests / pass / fail / skip / TODO | Evidence |
| --- | ---: | --- | --- |
| Accepted base red, production unchanged | 1 | 26 / 16 / 10 / 0 / 0 | `base-red.tap`, `base-red.exit`, `production-unchanged.log` |
| Final new regression | 0 | 26 / 26 / 0 / 0 / 0 | `final.tap`, `final.exit` |
| New cases inside completed selected groups | all 26 pass | 26 / 26 / 0 / 0 / 0 | `selected-four-workers-prefix.tap` |

Two construction runs are retained but excluded from A1:
`base-red-harness-initial.*` (8 pass/18 fail) and
`base-red-pre-assertion-fix.*` (15 pass/11 fail). Before production edits, the
own fixture's dataset synchronization was fixed, and an oracle was corrected
for the existing update() default-argument clock read after disposal. The
accepted red and final use the same corrected tests.

## A3 selection and missing coverage

```sh
D 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7 --json --no-cache
```

Exit 0; `selection.json`: 489/1,474 files, `full:false`, inspected before run.
The required existing g6a_client, g6f_client and nx61_service_hold_cancel files
are included and recorded passing in completed groups. They remain read-only
and were not separately rerun after those passes.

The full pinned selector was invoked with `--run --no-cache`, bounded by 1,800
seconds. Scheduling controls kept workers at or below four and retained the
default serial-only entries:

| Attempt | Controls | Exit / result | Evidence |
| --- | --- | --- | --- |
| Initial | OUT/serial.json caps Pages/other at four, other groups one | 124, stopped at inherited I1e post-assertion hang | `selected-initial-stalled.*` |
| Timeout control | Same plus `--test-timeout 600000` | 124, same hang | `selected-file-timeout-stalled.*` |
| Completion control | OUT/selector-completion.mjs, root/v2 one worker | 124 at outer limit in Pages | `selected-serial-budget.*` |
| Four workers | Same plus `--concurrency 4 --test-timeout 600000` | 124, stopped to resume after root/v2 completed | `selected-four-workers-prefix.*` |

The OUT-only helper uses Node's standard `--test-force-exit` only for the v2
process containing I1e, after declared assertions finish. It changes no source,
assertion, selection, test name or timeout. Its pinned-base probe executes all
11 I1e assertions, still reports /proc failure, and exits 1 (10 pass/1 fail).
Without it, failed cleanup retains a timer beyond 600 seconds. All controls
are retained in `base-i1e-diagnostic.*`, `base-i1e.*`,
`base-i1e-force-exit.*`. It does not turn an assertion green.

Root/net (78 files) and v2 (157 files) completed: 235 original entries, with
unchanged source hashes. The public `--files-from` option resumed the 254
outstanding entries:

```sh
D 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7 --files-from "$OUT/outstanding-files.txt" --json --no-cache
D 1800 node --import "$OUT/selector-completion.mjs" /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7 --files-from "$OUT/outstanding-files.txt" --run --no-cache --concurrency 4 --test-timeout 600000
```

Preview: exit 0, `full:false`, 293 entries, every outstanding entry included.
Its 39 dependency additions comprise 25 overlaps and 14 additional files.
Planned union: 503 unique files, containing all original 489. This is a plan,
not a claim that pending files completed. Proof files: `completed-files.txt`,
`outstanding-files.txt`, `resume-coverage-prefix.json`,
`resume-inspection.json`, `resume-union-plan.json`, `selection-resume.json`.

The resumed CLI completed its root/v2 dependency groups, then stalled in Pages
again and was stopped (exit 124; `selected-resume.*`). There is no complete
original-selection summary to report or fabricate. The exact full-run
selection line is:

```text
TEST_SELECT_INFO base=34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7 changed=4 selected=489/1474 full=no graph_ms=4252 parsed=4532 reparsed=4532
```

Exact-file Pages probes with standard Node, completion-only force exit, the
existing repository loader and the installed minifier worker setting all time
out before returning declared assertions (exit 124). Plain module imports
complete (exit 0). Evidence: `pages-force-exit-probe.*`,
`pages-register-probe.*`, `pages-esbuild-probe.*`, `import-pages-plain.*`,
`import-pages-register.*`, `import-asset.*`. These diagnostics are not A1 red
proof. No Pages test, fixture, assertion, tool or baseline was edited.

Remaining non-Pages entries were run through the selector's public runTests API
with the inspected list (`run-nonpages.mjs`, `nonpages-files.txt`,
`selected-nonpages.*`):

```sh
D 480 node "$OUT/run-nonpages.mjs"
```

Exit 124. This execution includes 258 files (36 other, 222 server), four workers,
with Node's completion-only force-exit option for these test processes. The
other group completes with 577 tests, 568 pass, 1 fail, 8 skip. Its i18n inventory
failure corresponds to the already verified unrelated base finding. The server
group starts but does not return a complete result before the 480-second bound.
The exact final run line is:

```text
TEST_SELECT_RUN [server] 222 tệp, concurrency=4
```

There is no `TEST_SELECT pass=...` summary for the whole original selection or
this incomplete partial run. Completed-group results, planned coverage and
actual partial coverage are kept distinct. No aggregate pass count is invented.
This execution does not close the original A3 coverage gap.

## Base/env and resource-sensitive results

All nonzero exits are retained. Exact-file comparisons use the captured pin;
other existing production stays unchanged. CPU frame imports/reads use pinned
bytes; i18n/hermetic controls physically restored base frame and then restored
the candidate. No assertion or shared fixture is weakened.

| Area | Base evidence | Classification |
| --- | --- | --- |
| NX86 | `base-nx86.tap`: 6 tests/2 pass/4 fail, same missing prctl error; `nx86-comparison.json` | base/env |
| I1e | `base-i1e-force-exit.tap`: 11/10/1, same ENOENT scanning /proc | base/env; post-assertion hang separately retained |
| NX07 | `base-nx07.tap`: 3/1/2, same Linux supervisor requirement on darwin | first two base/env |
| NX75/NX76/NX81 | `base-lifetimes.tap`: 19/6/13, same supervisor/allocation paths fail on base | base/env |
| NX87 | `base-nx87.tap`: 39/36/3, supervisor recording/abort faults; loaded candidates affect varying additional subcases, including one-second ps deadline | resource variability, not an exact match for every differing subcase |
| NX07 mutation case | passes base and serial unchanged candidate; fails loaded parallel runs | transient resource timeout, not exact base failure |
| Native origin fixture | earlier lease-acquisition failures; final unchanged candidate passes both cases | cleared; no GPU/performance claim |

`base-nxjc-overlay-incomplete.*` is excluded: its Node overlay missed streamed
browser reads, so its two passes are not pinned-browser-base proof. This was
acknowledged and excluded. The later actual candidate native run passes both
cases; no failing case is waived using the invalid control.

## A4, APIs and scope

```sh
D 180 node tools/check_i18n_js.mjs --ci --json
D 60 git diff --check 34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7
D 60 git diff --stat 34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7
D 300 node --test --test-concurrency=1 --test-timeout=240000 tests/e10_hermetic_census.test.mjs tests/nx20_hermetic_inputs.test.mjs
D 180 node "$OUT/brand-check.mjs"
D 60 node "$OUT/contracts.mjs"
D 60 node "$OUT/scope-check.mjs"
```

| Check | Exit / result | Evidence |
| --- | --- | --- |
| Global JS i18n | 1, total 9,650; exact same unrelated LM ratchet finding/growth as base total 9,657 | `i18n.json`, `base-i18n.json`, `i18n-comparison.json` |
| Local frame catalogue | 0 findings; frame debt 7 to 0 | regression and i18n comparison |
| Hermetic pair | 1, 29 tests/27 pass/2 fail; exact same native G5b floating-point assertion on base; E10 missing list empty | `hermetic.*`, `base-hermetic.*`, `hermetic-comparison.json` |
| Changed-text brands | 0, zero raw/context hits; public brandHits/scanBrandText plus validateAllowlist, 60 entries | `brands.json`, `brand-check.mjs` |
| REQUIRES/Provides | 0, all eight source requirements match captured base; final createServiceFrame regex matches | `contracts-base.json`, `contracts-final.json` |
| Whitespace/scope | 0, four permitted files including additions, fixture sizes valid, exports/action values unchanged | `diff-check.*`, `diff-stat.log`, `scope.json` |

Dependency log gates were checked by trusted admission; live logs, queue and
CI state were not read/modified, and readiness/merge markers were not emitted.
Every base/diff uses the pin, never the stale local noibo ref. No full suite,
install, download, paid API, child agent, push or deployment was performed.
New checks are CPU-only. Renderer/world diagnostics are not required for this
change. Known orphaned I1e fixture children are cleaned only after matching this
worktree's cwd; shared GPU locks and other jobs are untouched. Feature work
finished before T+115. The final self-review is `OUT/self_review.md`.

## NX235 (2026-11-12)

- Match both grade and stored canonical VI template before choosing English.
  Keep custom strings and leaf placeholder values authoritative; do not mutate
  task/scorer data to render a locale.
- Compare injected input, clock, audio, timer/quality, payload and cleanup traces
  across languages; text assertions alone cannot prove presentation-only behavior.

STATUS: NO-GO: required A3 selected-file coverage and summary are incomplete
