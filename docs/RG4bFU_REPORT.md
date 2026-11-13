# RG4bFU — merged RG4b verification

Verified branch `mac/RG4bFU` on native Darwin arm64, Node v24.22.2. Initial HEAD and the sole diff/base target are `abfe84ddc2d36fc755f8031f568b5de031daab5f`; the initial worktree was clean. Evidence directory (E): `/Users/macstudio/hp-world-work/jobs-out/RG4bFU`. Read `CLAUDE.md`, relevant `KNOWLEDGE.md` sections 5b/8, and both supplied MAC_ATTACH inputs. No source, tests, gate tools, manifests, or `js/mapdata.js` were edited. The only repository addition is this report; evidence helpers and the new regression are in E.

The merged rename tests and all requested existing regressions pass. The i18n inventory is 9069 <= 9071. Source-context comparison against the supplied base text has zero new findings by file, reason, and multiplicity. Acceptance cannot be fully green because the explicit `school_kit.js` precondition requires `signMaterial`, which the reviewer's intentional TASK 7 revert removed. This is a specification/precondition mismatch already present on the pinned base, not a Mac environment failure or a regression introduced by this report. TASK 7/8 were not redone.

| Required file-content precondition | Recorded output | Exit |
| --- | --- | --- |
| `grep -n "export const priceInRange =" js/shared/v2/shop_sim.js` | line 33: `export const priceInRange = ruleFunction(...)` | 0 |
| `grep -n "signMaterial" js/lm/school_kit.js` | no matches; line 175 instead calls `k.sign(options.title, ...)` | 1 |
| `grep -n "lodTier" js/lm/kit.js` | comment hits at 6/11 and method at 337: `lodTier(b) { this.bk = b; return this; }` | 0 |

Raw outputs are `E/precondition-{price,school,lod}.log` with corresponding `.result.json` records. Commit `33b2c24f0ed39cdba87eaa5bf160592bdfac4e75` explicitly removes the `options.signMaterial` guard/use and restores `k.sign` in `school_kit.js`. The subsequent reviewed fixes are `fe0a834a1` (i1a pin/test expectations) and `b5f9e7c1c` (rename findings assertions).

Long verification commands have a deadline via `python3 E/run.py LABEL SECONDS COMMAND...`; each record preserves literal argv, cwd, timeout, exit code, and duration. Short inspection commands use bounded foreground timeouts. The requested acceptance commands completed without timeouts. Selected watchdog fixtures required ownership-audited cleanup, recorded below. Counts below are pass/fail/skip.

| Command, run from the worktree | Counts | Exit / evidence |
| --- | --- | --- |
| `node --test tests/pages/rg4b_renames.test.mjs` | 7/0/0 | 0; `E/rg4b-plain.log` |
| `node --test --import ./tests/net/register.mjs tests/pages/rg4b_renames.test.mjs` | 7/0/0 | 0; `E/rg4b-preload.log` |
| `node --test --import ./tests/net/register.mjs tests/v2/i1a_offgraph.test.mjs tests/i18n/nx131_js_scan.test.mjs tests/lm/nx125_schools.test.mjs` | 20/0/0 | 0; `E/requested-regressions.log` |
| `node --test tests/schools/*.test.mjs` (all 11 files, expanded argv recorded) | 141/0/0 | 0; `E/schools-plain.log` |

The combined regression output includes the corrected shop export SHA `a65c6bffeb3cbfb239882025ea3d5cc623b98ba27c3a6806711a0b778b8ef3d6`; NX125 checks both TIER 3 and TIER 1. These requested checks use Node. No GPU measurement, deployment, package installation, external network fetch, or child agent was used. Selected test exceptions are recorded separately below.

`E/preconditions.test.mjs` is the new fails-on-base regression. Its first statement self-loads `tests/net/register.mjs`; all subsequent imports are dynamic. It checks exactly the three required file-content preconditions without altering repository sources. Plain Node and preload both produce 2/1/0, exit 1. `RG4BFU_TARGET=base` reads those same three files with `git show abfe84ddc2d36fc755f8031f568b5de031daab5f:<file>` and reproduces 2/1/0 with the identical assertion: `js/lm/school_kit.js:175: required signMaterial is absent; TASK 7 remains reverted.` Logs: `E/preconditions-{plain,preload,base}.log`. This is an intentionally retained red contract check; no historical pre-merge SHA is substituted for the pinned base.

`E/plan_probe.mjs` calls the actual `planBuild` with the pinned commit, unchanged manifest/baseline/classifier, and fixed date `2026-11-13T00:00:00.000Z`. It compares all source-context entries against MAC_ATTACH `jobs-out/RELGATE/build_pre1311a.err` as multisets, preserving duplicate findings. The attachment has 838 total refusals / 650 source-context findings; the current plan has 784 total refusals / 604 source-context findings. Full current errors, both deltas, attachment path, and SHA-256 are in `E/plan.json`.

| Source-context comparison | Added | Removed | Explanation |
| --- | --- | --- | --- |
| Exact diagnostic strings, including line/column | 1 | 47 | Existing `js/world.js:17223:60` becomes `js/world.js:17323:60`, with the same `Unresolved spread argument in local call`. The strict probe records exit 1 for this line movement. |
| File + reason + duplicate count, ignoring line/column | 0 | 46 | No new finding identity. `E/source_delta.mjs` validates the raw pair and multiplicities; exit 0. |

The build plan remains refused by existing debt; this verification does not certify a releasable build. RG4b-cleared safety/trust/shop/rep/jobs/LOD owners have no new source-context findings. The requested deferred rows remain:

| File:line:column | Cause | Owner |
| --- | --- | --- |
| `js/lm/school_kit.js:175:23` | `Unresolved member title`, restored `k.sign` call | RG4a |
| `js/lm/school_kit.js:175:38` | `Non-string sign input` | RG4a |
| `js/lm/bvviettiep.js:118:309` | `Unsupported call in text flow` from the retained `toUpperCase` fallback | RG4a |
| `js/lm/kit.js:288:16` | `Unresolved binding text` | RG4a |
| `js/lm/kit.js:289:71` | `Unresolved binding sub` | RG4a |
| `js/lm/kit.js:1337:16` | `Unresolved binding title` | RG4a |
| `js/lm/kit.js:1338:78` | `Unresolved binding sub` | RG4a |
| `js/lm/thcsnq.js:6` | `NGO QUYEN SECONDARY SCHOOL` signage refusal | RG2 |
| `js/lm/thcstp.js:6` | `TRAN PHU SECONDARY SCHOOL` signage refusal | RG2 |

`node E/i18n_probe.mjs` uses the repository's unchanged `scanRepository` and reviewed proper-name table. Output: `total=9069`, `ownerFiles=1008`, `limit=9071`, `withinLimit=true`, `baselineRatchetPass=true`, `newFindings=[]`, `growth=[]`; exit 0. Full inventory and summary: `E/i18n-inventory.json`, `E/i18n-summary.json`. The count is two below the requested ceiling; unrelated merged changes are not attributed to this verification.

The selector plans 32/1708 files, `full=false`, for the report addition. The command is `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base abfe84ddc2d36fc755f8031f568b5de031daab5f --run --no-cache --concurrency 1 --test-timeout 180000`, with `TMPDIR=E/tmp` and a 2400-second outer deadline. `E/selector-plan.json` preserves every selected file and reason. Full-suite execution is prohibited and was not requested by this selection.

`base/env`: `tests/fix2fu_watchdog.test.mjs:8`, `:17`, and `:27` fail at `tools/qa/gfx/xb10_watchdog.mjs:17:24`: `ENOENT: no such file or directory, scandir '/proc'`. `E/base-watchdog/` contains the exact test and its only repository dependency extracted with `git show` from the pinned base; both also match current files byte-for-byte (`E/base-watchdog-sources.json`). Running those committed blobs logs the same three primary errors. The base control reaches its 15-second cleanup deadline after the failures because the broken watchdog retains handles; exit 124 is recorded, not treated as a passing base run. `E/watchdog-comparison.json` preserves the comparison. These environment failures do not determine this job's NO-GO.

The selected failed watchdog left a blocked child and a test process whose signal handler also hit `/proc`. Only those recorded descendants were signaled after rechecking their ancestor chain, process start time, and cwd inside this worktree; the test process required SIGKILL after SIGTERM. The base control's deadline also audited its own descendants before cleanup. `E/signal-audit.jsonl` records all affected PIDs; a later PID check confirmed all five fixture/control PIDs had exited. No process from another job was signaled, no port was freed, and no unrelated temporary files were deleted.

`base/release-debt`: the two Pages failures are also reproduced on the pinned HEAD, with the tracked tree unchanged from the base. The focused command is `node --test --test-reporter=tap --test-name-pattern='^(kế hoạch dựng từ HEAD|deploy_pages:)' tests/pages/build_pages.test.mjs`; it runs four matching tests, with 2/2/0 and exit 1 (`E/base-pages-control.log`). `tests/pages/build_pages.test.mjs:175` fails its assertion at :178 because `plan.errors` has 784 existing refusals instead of `[]`. The test at :449 fails at :472 because the stubbed dry-run returns 1 for those build refusals instead of the expected unauthenticated exit 2. The 784 ordered CLI error entries are exactly equal between the selector, this base control, and the pinned `planBuild` result (`E/pages-comparison.json`). The authentication check uses the repository's `stub_wrangler.mjs`; no Cloudflare account or deployment is used.

The selector completed all 32 selected files in its normal loading modes, exit 1, without reaching the 2400-second outer deadline. Literal emitted result:

```text
TEST_SELECT pass=556 fail=5 files=32 ms=840838 skip=1
```

| Selector group | Files | Pass/fail/skip |
| --- | --- | --- |
| root + net, register | 9 | 89/3/1 |
| v2 | 9 | 139/0/0 |
| pages | 3 | 67/2/0 |
| other | 10 | 233/0/0 |
| server | 1 | 28/0/0 |

All five failures have the base comparisons above; none is introduced by the report. The one skip is the existing opt-in attached-input CSV/hash case (`R0_OV not set`). Existing graphics tests ran their committed functional fixtures; no selected file was omitted, and there is no GPU/performance claim. Raw output and argv/cwd/exit/duration are `E/test-select.log` and `E/test-select.result.json`. `full=false`; the full suite was not run.

Scope evidence: `E/scope-before-commit.json` verifies every tracked byte still equals the pinned base and the only repository addition is `docs/RG4bFU_REPORT.md`. The evidence regression remains red solely for the explicit missing precondition. Incidental edits: none. This report is copied byte-for-byte to `E/RG4bFU_REPORT.md`; both end with the status below.

STATUS: NO-GO: required js/lm/school_kit.js signMaterial precondition contradicts the intentional TASK 7 revert
