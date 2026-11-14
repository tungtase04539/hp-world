# NQNAMEFU — name ellipsis and final A5 evidence

Pinned base: `de5a85eb23a224faed8e066641942ef1d057d213`. Branch: `mac/NQNAMEFU`. Date: 14 November 2026. Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NQNAMEFU/` (called `$OUT` below).

## Scope and preconditions

Both file-content preconditions pass: `person_name.js:150` exports `parseName`; `glue/install.js:220–221` defines and uses `safeRole`. The checkout started clean at the pinned base. Read `CLAUDE.md`, relevant `KNOWLEDGE.md` guidance and all three MAC_ATTACH inputs.

The commit contains only `js/nq/role/nametag.js`, `tests/nq/nqname_nametag.test.mjs` and this report. No child agents, push, deployment, production restart or dependency installation. No changes to picker.js, uniform.js, css/nq.css, shared UiText/moderation, content JSON or release scanners.

## T5 — ellipsis spacing

`js/nq/role/nametag.js:68` now backs `end` over whitespace after the width-clipping loop. It examines the last character with `uiPlain(uiSlice(text,end-1,end)).trim()===''`, keeping the UiText provenance and avoiding computed member access in the text flow. Font sizing, the 480px cap and both drawUiText sinks are unchanged.

The new renderer regression at `tests/nq/nqname_nametag.test.mjs:31` uses exactly `Nguyễn Hoàng Thụy Phương Quỳnh Anh Thư Khánh`. With the existing deterministic canvas measurement, it asserts `Nguyễn Hoàng Thụy Phương Quỳnh Anh Thư…`, 24px font, width ≤480, drawUiText provenance and the intact alumni/cohort line. This directly exercises the renderer boundary; it does not change the identity parser's six-word limit. The file still self-loads the register in its first statement and imports repo modules dynamically.

Fails-on-base proof: `$OUT/fails-on-base.log` ran the new case before the runtime edit, while nametag.js still had the pinned base bytes. It failed with actual `Thư …` versus expected `Thư…`. `$OUT/fails-on-base-final.log` repeats that failure with the final test and a loader supplying the exact `git show <pinned-base>:js/nq/role/nametag.js` bytes. `$OUT/base-proof.json` records the base/candidate source hashes. The final implementation passes both plain and preloaded execution.

## T1/T2 and required gates

| Command / gate | Result | Evidence |
|---|---|---|
| `node --test tests/nq/nqod3_actor.test.mjs tests/nq/nqod5_extras.test.mjs` | 47 pass, 0 fail, 2 skip | `t1-t2-review-regression.log` |
| `node --test "tests/nq/*.test.mjs" "tests/shared/*.test.mjs"` | 590 pass, 0 fail, 11 skip (601 cases) | `nq-shared-plain.log` |
| `node --import ./tests/net/register.mjs --test tests/nq/nqname_nametag.test.mjs` | 3 pass, 0 fail, 0 skip | `nametag-preload.log` |
| Real `checkContent(file, releaseText(file, source).check, rules, source)` for nametag.js | `errors=[]` | `source-text-context.json` |
| NQ13 release provenance check over all NQ modules | Pass in the required NQ run | `nq-shared-plain.log` |
| `node tools/check_i18n_js.mjs --ci --json` | Ratchet pass, 0 new findings, 0 growth | `i18n.json` |
| `node tools/ci_brand_grep.mjs` | 0 hits, 0 stale; content 0 hits / 36 files | `brand-grep.log` |

The 11 NQ skips are existing staged-Meshy fixture tests (`NQOD5_MESHY` unset); two belong to the T1/T2 command. They are reported as skips, not completed asset verification. The i18n/brand tools and their policy/baseline files are unchanged.

## T3 — A5 final UI

`$OUT/a5/summary.json` passes with exactly **two serial Chrome boots**, native Apple M5 Ultra, ANGLE Metal, `qa=1&nq2011=1`; sync is explicitly off. No software GPU or performance claim. A job-local loopback static server used port 0 and closed after capture.

| Variant | Runtime identity | Picker / own-tag evidence |
|---|---|---|
| 390×844, touch, DPR 3 | `__hp.tier=1`; `__hp.gpu=ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)` | `a5/390x844-t1-picker-alumni-share-off.png`, `a5/390x844-t1-own-tag.png` |
| 1280×720, desktop, DPR 1 | `__hp.tier=3`; same native GPU | `a5/1280x720-t3-picker-alumni-share-off.png`, `a5/1280x720-t3-own-tag.png` |

Both runs use the requested synthetic fixture `Nguyễn Hoàng Phương Thảo Anh`, entry year 1990 → 1990–1993. Alumni toggle defaults on, then is visible and unpressed (`aria-pressed=false`, hidden=false, display=block) after a real click. Saving preserves share=false and the full **own** name/tag. QA state remains redacted: `{role:'alumni',khoa:'1990–1993',share:false,hasName:true}` with no name property. The harness records only name-match booleans and text metrics, not the name in QA state or a storage dump.

The first tag line is 30px / 451.841px; the cohort line is 28px / 443.835px. Both are below 480px. Actual 512×160 tag textures are saved as `*-own-tag-texture.png`. Student frames `*-picker-student.png` additionally confirm share hidden=true/display=none; `*-picker-alumni-top.png` preserves the top of the alumni dialog. PNG dimensions and SHA-256 digests are in `a5/manifest.json`; phone frames are exactly 1170×2532.

Visual review: inspected the final phone/desktop picker and own-tag frames, the phone student frame and the native tag texture. Accents and both tag lines are visible. **VISUAL_REVIEW: CODEX_REVIEWED.** No goldens changed.

The first admission-only attempt used a redundant nested lease wrapper and timed out before Chromium was launched (`a5/admission-only.log`; zero boots). The completed run used `timeout 5400s node --import $OUT/a5/gpu-env-preload.mjs tools/qa/gpulock.mjs run -- node $OUT/a5/capture.mjs`. The job-local optional preload's source-rewrite branch was not activated by the Mac loader; no repo tool was edited. Both real boots and their cleanup are in `a5/capture.log`. Existing checkout asset 404s are retained in summary.json (avatar/NPC/landmark/horizon/audio paths); 0 pageerrors and no NQ content/CSS failure. These shots certify the toggle and tag, not outfit/asset completeness.

## T4 — existing name-context limitation

Grep first found only the two existing checkBoardText paths in `UI_TEXT_MODERATORS`: `js/shared/ui_text.js:243` and `tools/source_text_context.mjs:8`. There is no listed name-context moderator on the pinned base. No code change is made for T4, as instructed.

At `js/nq/role/nametag.js:38`, accepted identity names still need the original checkBoardText verdict to mint a UiText. Context exceptions accepted by the person-name parser can therefore show only the role/cohort line. Existing examples are Nguyễn Kim Ngân, Nguyễn Bảo Minh, Lê Trung Nguyên, Lê Phúc Long (brand-pair exceptions), Nguyễn Văn Lìn, Trần Văn Dâm, Nguyễn Văn Hiep, Ksor H'Bia Lìn and Y Moan Dâm (reviewed name-syllable exceptions). Rendering does not gain a new trust boundary. Name-context moderator agreement remains an owner/TXP1/NQNAMENET follow-up, not a requested runtime change in this job.

## Picker handoff

No edits to the dependent owners' picker/uniform/CSS files. The phone alumni dialog measures scrollHeight=904px versus clientHeight=820px; at the share-toggle frame, the action row is y=856–900 and requires scrolling. Desktop also scrolls (904 versus 696px); the capture scrolls to show the toggle and actions. The supplied sticky action-row request remains for NQOD2FU/NQOD2FUF. The additional student frame records the final toggle fix; it is not a new all-layouts acceptance claim. Invalid-cohort hint behavior is unchanged.

## Regression selector

Required command: `timeout 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base de5a85eb23a224faed8e066641942ef1d057d213 --run`. All test_select invocations have a 90-minute timeout; slot waiting is allowed.

Selection: three changed files, 426/1795 tests, `full=no` (`test-select.json`). The full suite was not run. `TEST_SELECT_INFO` and final `TEST_SELECT` lines are retained in `test-select-run.log`.

`TEST_SELECT_INFO base=de5a85eb23a224faed8e066641942ef1d057d213 changed=3 selected=426/1795 full=no graph_ms=534 parsed=5180 reparsed=0`

`TEST_SELECT pass=4264 fail=23 files=425 ms=3041409 skip=21`

Exit 1 reflects the **23 confirmed base/env failures** below. All 23 named failures and their core error/assertion diagnostics match base replays (`base-comparison.json`, `base-diagnostics.json`); normalization is limited to per-process `/proc` task PIDs and owned NX140 evidence-directory suffixes. The 425 executed files exclude the one Darwin quarantine. Slot wait was 2 seconds. No FULL fallback was requested or needed.

Base comparison uses `$OUT/base-preload.mjs` to supply the sole changed runtime file's exact pinned-base bytes for imports and synchronous source reads, without switching the live checkout. Existing tested source files are unchanged from the pinned base; `base-proof.json` records that identity. The new T5 assertion is intentionally excluded from base/env classification.

Client-group failures have identical named assertions on the pinned base and are classified **base/env**, including existing data drift as well as Mac-only fixture assumptions:

| Existing tests | Base replay | Matching failure |
|---|---|---|
| `tests/nx86_mackit_negative_fixture.test.mjs` | `base-env-root.log` | 4 failures: Linux `prctl` unavailable on Darwin |
| `tests/ring_a_ne.test.mjs`, `tests/ring_a_sw.test.mjs`, `tests/sensitive_sites.test.mjs` | `base-env-root.log` | 3 failures: identical existing SHA pin mismatches |
| `tests/v2/i1e_activation.test.mjs` | `base-env-i1e.log` | 1 failure: ENOENT scanning `/proc` |
| `tests/v2/nx07_migration_scope.test.mjs` | `base-env-migration.log` | 2 failures: NX75 supervisor requires Linux |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | `base-env-nx75.log` | 4 failures: same startup-ready timeout/Linux supervisor rejection |
| `tests/pages/build_pages.test.mjs`, `tests/pages/glb_parts.test.mjs` | `base-env-pages.log`, `base-env-pages-extra.log` | 3 failures: existing release plan errors; mock login expected exit 2 but gets plan-failure exit 1 |
| `tests/pages/txp2b_rewrites.test.mjs` | `base-env-pages-extra.log` | 1 failure: same existing texture assertion |
| `tests/schoolpack/sp_nq_drift.test.mjs` | `base-env-schoolpack.log` | 1 failure: existing literal storage-key drift |

The deploy-named test uses `--dry-run` and `tests/pages/stub_wrangler.mjs`; it never deploys or uses a Cloudflare account. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is the selector's existing `/proc` quarantine, recorded as base/env for Linux CI. Existing browser-capable selected files (`gfx_xb10ardy_street`, `lm/nx125_schools`, `lm/nx142_wave3_register`) ran as selected; their default Node/mock paths passed. Their explicit GPU CLI lanes were not requested by the selector. The only real browser launches made by the new A5 harness are the two above, both headless.

Server base/env replays:

| Existing tests | Base replay | Matching failure |
|---|---|---|
| `server/test/i1a_economy.test.js`, `server/test/i1e_internal.test.js` | `base-env-server-i1.log` | 2 failures: absent `/work` scratch root and Linux `/proc/self/task/<pid>/children` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | `base-env-server-nx140.log`, `base-env-server-nx140-full.log` | 2 failures: swallowed-throw minimization verification is false; seeded resource baseline hits `child-rss-ceiling` |

NX140 is order/load sensitive: the isolated seeded base replay passed (`base-env-server-nx140-seeded.log`), while the original full-file base run reproduces the selector's resource-ceiling failure. That full-file base run additionally fails the asynchronous injection case, which passed in the selector. All raw outcomes are retained; the selector's failures are not relabelled as passes. No server test or implementation is changed. Fourteen failing existing test files are byte-identical to the pinned base, as recorded in `base-proof.json`.

I1e's Linux `/proc` collector fails on this Mac and leaves an interval fixture alive. The selector's two fixture PIDs were verified against the command started in this session, their complete ancestry and cwd under this worktree, then individually sent SIGTERM (no group/name/port kill). The failing test was retained, and the file runner completed. Evidence: `owned-process-census.json`, `owned-fixture-cleanup.json`. The base replay reproduces the same ENOENT `/proc` assertion and separately cleans only its own verified descendants (`base-env-i1e.log`, `base-i1e-cleanup.json`). No unrelated process was signalled.

## Test oracles updated

None. The existing nametag assertions are unchanged; only the new regression is appended. No count, registry, snapshot or unrelated assertion was adjusted.

## Incidental

None. Artifacts and capture/base-overlay harnesses are confined to `$OUT`; only the three scoped repo files enter the commit. KNOWLEDGE.md is unchanged; the relevant lesson is recorded here: after width clipping, trim the retained boundary through UiText helpers before appending the registered ellipsis.

STATUS: GO
