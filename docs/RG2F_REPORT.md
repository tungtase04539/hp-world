# RG2F — release-reference and sign-policy fix round

BASE: `5e96fca3ea8489602f01834fb902f8bb94a6dcc2`. Branch: `mac/RG2F`.
RG2 input: `7b0089cf53ebab2928b93b9b374ae637c2a1ca39`; merge: `0c4be66d2eefe8d4b225cc3d2d53bca85a584054`.
Final code: `1040f3ce9b60f9b0c7b1141ec0d685a99f37c23d` (following `59644073aa8907d652732c537e07655f27fa23dd` and `86268a816e0f1e86a54ede026b3aff545bbffdfe`).
Evidence (E): `/Users/macstudio/hp-world-work/jobs-out/RG2F`. Native arm64 macOS, Node 24.22.2. One fix round; no child agents, installs, network fetches, push, deployment or server restart.

## Input and preconditions

Read `CLAUDE.md`, relevant `KNOWLEDGE.md` release/testing/§8e guidance, the original spec through MAC_ATTACH, and the RG2 report. The supplied RELGATE log remains read-only.

The requested `git merge --no-ff fix/RG2` returned **Already up to date**: the local alias points to `abfe84ddc2d36fc755f8031f568b5de031daab5f`, an ancestor of the pinned base, without RG2's report or implementation. The task explicitly names `mac/RG2` as the source of that alias. Merging that local source into this job's branch imported the expected 16-file RG2 change. No shared ref was updated. Both file-content preconditions were checked after bringing in the actual RG2 work and pass.

| Check | Result |
| --- | --- |
| Frozen `DESIGN_PROSE` includes `/lut/referenceFrames` → `assets/keyframe_sheet.svg` | PASS |
| Manifest includes `lib/jsm/libs/basis/basis_transcoder.wasm` | PASS |
| Generated look hash before regeneration | `32d66ea5f4f3599d1d25337e28f5c6b8b09a335d7fdfbae2a35b2c25bacaae02` |
| XD6 source unchanged from pinned base | SHA-256 `6a4d4fe5e398b36c9faaf5f5b3a5bcaec44c343196a11aa6aac131d38add37b6` |
| D7 attachment hashes match generated `sourceHashes` | PASS, liveries `70adf147…`, vehicles `3dfbcb13…` |

Evidence: `preconditions.json`, `a6.json`, `diff-stat.txt`.

## T1 — terminal design tokens

`designProseDeferred` now accepts prose before the exact token or whitespace plus prose after it. The entire value must differ from the token. Exact file, JSON pointer, single occurrence, absent target and absence of other callers remain mandatory. Negative tests retain whole values, whitespace-only surroundings, another file, a JS reader, a wrong pointer and changed occurrence count.

The new regression reads the unchanged real XD6 JSON, whose reference-frame sentence ends at `assets/keyframe_sheet.svg`. It fails by assertion on the pinned base and the imported RG2 implementation, then passes on the fix. The exact-token negative remains missing. No syntax/export/skip is used as the red witness: `base-red.tap` and `merged-prose-red.tap` each have **5 pass / 1 fail / 0 skip**.

## T2 — Do Son exact-pair deferral

Both `planBuild` graphs mark `js/doson.js` unreferenced from the entry-page graph; the census finds no other JS reference to its filename. However, `tests/doson_flagoff.test.mjs` explicitly requires both runtime modules to ship, so excluding `js/doson.js` would break that contract. **Option B** preserves it.

Exported frozen `DOSON_FLAG_OFF` contains only:

| From | Deferred target |
| --- | --- |
| `js/doson.js` | `content/doson/manifest.json` |
| `js/doson.js` | `content/doson/budget.json` |

Deferral requires both runtime modules planned, the exact loader import, parsed exported `DOSON_FLAG='doson'`, the default-empty loader policy comparing only `?doson=1`, the main search default reading the actual location query (or empty string), and the executable guard as the first statement of `createDoson`. Each literal fetch must occur in that function's own guarded body, once, with no other caller. Policy rebinding/shadowing fails closed. The paths remain visible in `deferred`; neither data file ships. There is no inherited/owner allowance in either strict test and no new exclusion row.

Tests cover real and minified sources, supplied targets, removed/quoted/inverted/unrelated/late guards, wrong import/file/pair, missing loader or caller, changed loader/main default/flag/comparison, rebinding/shadowing, duplicate occurrence and another reader. The Do Son shipping assertion passes. Its separate legacy boot-hash assertion fails identically on the pinned base (`js/main.js` actual `1f5deea0…`, expected `c70b78ad…`); `base-doson.tap` and `a4-data.tap` preserve both diagnostics.

## T3–T5 — generated hash, exact sign pin and Git fixtures

Ran `node tools/gfx/xb10_look.mjs`, followed by `--check` twice: **PASS, PASS**. Only the generated `LOOK_SHA256` changed, to `5eb9084fdca3ecb846c2c9357777485a7096f893ea1958abc8c36f129daac241`; all other generator outputs retain their bytes. The moved XB7 manifest/README retain their base hashes. `tests/gfx_xb10b_look.test.mjs` passes.

The REL2 failure was exactly **474 !== 380** after importing RG2. The current pinned base also contributes two newer theatre literals in the existing RG2-owned target: `Lịch diễn Nhà hát lớn` and `Đêm nhạc Giai điệu phố cảng` (`js/interior/special/nhahat.js:9,11`). They are reviewed generic programme/venue copy without a business or person name and are added as exact global strings and review rows. The final list has 476 entries; the existing SENS1 reconstruction has 486 and SHA-256 `9a889b6ba551f197687959c46977ac40f06148cc04186dd9550cd3537039b563`. Only REL2's count and hash pins changed; all assertion logic and SENS1 retirements remain intact.

`sign_review.json`: **96 generic / 5 public-place / 6 non-sign**, all approved, zero `brandHits`. The five RG2 public-institution additions remain. **Owner veto list: empty.** Brand injection and sensitive-site tests remain green. Existing brand/provenance/content-deny/scoped-path bans are unchanged.

The temp-Git fixture now uses an owned empty file for `GIT_CONFIG_GLOBAL` and `GIT_CONFIG_SYSTEM`, retaining inert hooks and disabled signing. No auth configuration is read by those fixtures.

## T6 — plan comparison

All comparisons use the pinned base, never the stale local `noibo` ref.

| Measure | Pinned base | Final code |
| --- | ---: | ---: |
| Planned paths | 4,327 | 4,382 |
| Total errors | 744 | 566 |
| Missing references | 159 | 0 |
| Source-context errors | 565 | 565 |
| Added errors | — | 0 |
| Removed errors | — | 178, all within task targets |
| Remaining task targets | — | 0 |

All 565 source-context error strings are byte-identical, SHA-256 `39a7045e2057f3906d311d2ddfa60cc7b764368308bdea292d91847273e13d9d`. The historical RG2 count of 604 predates the pinned RG2F base; it is not substituted for the actual dispatch baseline. Planned delta is exactly RG2's 56 exact includes minus its proved AO-sample exclusion. All previous include/exclude rows and reasons are retained.

The remaining non-context error is inherited, outside RG2 targets: `js/interior/special/chosat.js` (14 sign literals, beginning `Tầng 1 — Hải sản`). This job does not certify a globally green release build. Remaining task-target rows are empty, so no unrejected target remains.

Evidence: `base_plan.json`, `merged_plan.json`, `final_plan.json`, `plan_compare.json`, `source-context-{base,head}.json`.

## Validation

All long commands use a timeout. New/changed gates use Node only. Both strict files self-load the register before dynamic repository imports, and run plain and with `--import ./tests/net/register.mjs`.

| Command / evidence | Result (pass/fail/skip) |
| --- | --- |
| `node --test --test-concurrency=1 tests/pages/{rg2_release_policy,czp2_release_refs}.test.mjs`, final code ×3 | **16/0/0 each** (`strict-closeout-1/2/3.tap`) |
| Same pair with `--import ./tests/net/register.mjs` | **16/0/0** (`strict-closeout-preload.tap`) |
| Committed HEAD: same strict pair | **16/0/0** (`committed-head-strict.tap`) |
| Focused new/refusal witnesses | **10/0/0** (`search-default-focused.tap`) |
| Original A4 Pages list | **174/3/0**; pinned base **171/3/0**, same three inherited assertions (`a4-pages.tap`, `base-a4-pages.tap`) |
| Original A4 data/sensitive/G5 list plus Do Son | **29/1/0**; sole failure is the identical base boot hash; shipping check and other 28 tests pass (`a4-data.tap`, `base-doson.tap`) |
| `node tools/ci_brand_grep.mjs` | exit 0, 0 hits / 77 allowed / 0 stale, content 0 hits / 25 files |
| Syntax, write-set, protected files, relocation/source hashes, diff whitespace | PASS (`a6.json`) |

The three inherited A4 assertions are the all-HEAD-release error check, its refusing CLI witness, and the oversized-GLB all-HEAD-release check. Both base and candidate retain the same inherited source/sign blockers; the candidate removes only owned findings. REL2 and the `build_pages.test.mjs` sign-policy checks pass. Early selected geometry/E10/AO failures have byte-identical base diagnostics after normalizing only checkout paths and durations (`early-diagnostic-comparison.json`).

## Selected regression

**SELECTOR_FULL_SKIPPED:** the prescribed base analysis requests FULL because the moved XB7 fixture is used by 50 tests (>40). Running all 1,720 files is forbidden. `selection-focused.json` computes the public selector API's pre-FULL selection separately for every changed file, by projecting the unchanged graph's test list; its union plus the named regressions is 710 files. No selector source is edited.

The actual bounded CLI uses the changed paths that do not force FULL plus four test seeds to preserve that complete union. Reanalysis selects 714 files, **full=false**, with no missing required file. The normal CLI applies Mac-wide slots, Darwin quarantine and fixed-port serialization. Command (10,800-second timeout):

```text
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5e96fca3ea8489602f01834fb902f8bb94a6dcc2 --files-from E/changed-focused.txt --run --no-cache
```

It waited 354,870 ms for a shared slot. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is recorded as base/env. Existing selected browser tests run headless under their existing launchers; no GPU/look acceptance is claimed.

An initial launch incorrectly supplied test names as changed inputs, bypassing Darwin quarantine. It was stopped and is excluded from the final tally. Every signal used its recorded command ancestry and a verified cwd inside this worktree (`selector-restart-process-audit.json`); no process-name, port or SHA selection was used. The final launch uses evidence-only exit supervision for Linux subprocess fixtures, preserving test failures while cleaning only live descendants with verified ancestry/cwd (`owned-exit.mjs`, `owned-exit-signals.jsonl` when used).

Final literal summary (all 713 selected unique files completed):

```text
TEST_SELECT pass=8052 fail=91 files=713 ms=5133754 skip=41
```

| Completed group | Pass/fail/skip |
| --- | --- |
| [root+net (register)] 195 tệp, concurrency=1 | 1684/16/26 |
| [root+net (register)] 1 tệp, concurrency=1 | 4/0/0 |
| [v2] 194 tệp, concurrency=1 | 3029/60/2 |
| [pages+wave7+mapdata] 24 tệp, concurrency=4(env) | 412/6/0 |
| [other] 62 tệp, concurrency=4(env) | 911/4/9 |
| [server] 238 tệp, concurrency=1 | 2012/5/4 |

The 714 group-file executions include one existing wave7 file in both register/plain modes; the summary counts 713 unique files after the Darwin quarantine. No full suite ran.

**90 raw failures reproduce on the pinned base.** The remaining raw failure is the NX153 no-spawn sentinel tripped by the initial evidence supervisor's exit-time process census. The unmodified file passes **17/0/0** in the standard environment on BOTH base and candidate, and **17/0/0** with the corrected supervisor scoped only to Linux I1 fixture workers. No product failure remains unclassified. `regression-classification.json` names the base evidence for every detailed failed case; its 89 detailed base rows plus the reproduced NX21 parent aggregate account for all 90 baseline failures.

Root controls: `base-early-controls.tap`, `base-doson.tap`, `base-browser.tap`, `base-dispatch.tap`, `base-nx79.tap`, `base-nx78-nx86.tap`, `base-nx86.tap`, `base-rings-ridge.tap`. T1/T3 world-cache checks themselves pass; the same unexpected horizon-image 404s fail both overall results (`browser-diagnostic-comparison.json`). Early and mid assertion diagnostics match after checkout-path/duration normalization.

V2 controls: `base-g3-boundaries.tap`, `base-v2-boundaries.tap`, `base-i1-fixture.tap`, `base-i1-proof.tap`, `base-nx07.tap`, `base-nx21-matrix.tap`, `base-nx75-nx76.tap`. The complete NX21 matrix reproduces 36 failures; NX75/NX76 reproduce 12. The existing G5 capture function produces byte-identical 7,868,826-byte snapshots, SHA-256 `f9175dcafa36b69af9244c00fa8e29c4919ba67c11d7def7c8c09dcb94f29926` (`g5-snapshot-comparison.json`).

Pages/other controls: `base-a4-pages.tap`, `base-nx83.tap` (1/3/0), `base-other.tap` (36/3/0), and the three NX153 corrected runs. Both required strict HEAD witnesses pass inside the selected Pages run. Server controls: `base-server-i1.tap` (12/2/0; missing `/work` and `/proc`) and `base-server-nx140.tap` (0/3/0; the same false/true canary assertions). Source/geometry/inventory pins and static-graph refusals are inherited repository findings; missing Linux paths/tools and horizon assets are base/environment findings.

The I1 smoke fixture's Linux-only `/proc` callback stalled on both trees. `i1-settle-audit.json` records releasing only the live owned fixture descendants, with full original-shell ancestry and cwd checked before every signal. Both failed results remain red. No reparented or foreign PID was signalled.

The last seven-line implementation tightening adds only the parsed main-search default check and its forced-on negative. The final source bytes match all three plain and one preloaded closeout cohorts, followed by another green check on committed HEAD. The selected dependency union is unchanged (710 files, no additions/removals or omissions; `selection-final-proof.json`). The final committed plan has the same path/error observations as the preceding checkpoint, with zero added errors.

## Scope, incidental and RGBUILD handoff

All RG2 input changes are retained. RG2F adds only authorized files/edits plus the explicitly requested §8e lesson in `KNOWLEDGE.md`. Incidental: **none**. Protected source-text/build tools, XD6 JSON and runtime boot/Do Son files are unchanged. Commit messages are Vietnamese with the required co-author trailer.

RGBUILD must perform release-look verification on a real GPU after building the 56 newly shipped graphics data files; esbuild is needed. This remains outside RG2F's Node gate scope. No push/deploy/release was performed.

STATUS: GO
