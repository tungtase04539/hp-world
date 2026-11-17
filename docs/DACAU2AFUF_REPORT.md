# DACAU2AFUF — shuttle polish verification

Pinned base: `5752f63d352e6b6c742f708f76ebcfd2ff694b67`. Branch: `mac/DACAU2AFUF`.
Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/DACAU2AFUF` (E).

## Delivery and changes

The required `git merge --no-ff fix/DACAU2AFU` returned “Already up to date”: that ref points to the old dispatch base `1af498ad3`. The actual delivered commit was recovered from the local `mac/DACAU2AFU` ref (`ef8702b47`) and merged without reimplementing it, in merge commit `9d0b28e8`. Its HUD stack, result sizing, session visibility/restore, phone controls, shuttle visibility, clipped-label fix, duplicate-export repair, tests and capture runner are retained.

The follow-up changes the phone trail material to the active theme accent at court creation: day `0xcf2b1b`, night `0xffb347`. Effect quads retain `0xe84c3d`. The existing mesh regression now exercises desktop/phone in both themes and checks the trail/effect distinction. Its negative-control base is the pinned follow-up base above.

The existing QA runner now explicitly requests Metal, writes to E, captures phone night level 7, and checks result action heights at 48px/52px. The fourth PNG shows the failed result at 1440×900; its preceding play layout is also measured at 1280/1440/1920. Four PNGs form the final evidence package.

Activities labels remain “Đời sống phố / Câu cá & diều / Bàn cờ”. Board host API v1 and fishing/kite source paths have no diff from the pinned base. No extension stubs, manifest, ASSETS_SHA or release/deploy configuration were changed. No push, deployment, install, network fetch or child agent was used.

KNOWLEDGE.md records the newly learned method for finding base source findings hidden behind a module compilation failure, and the job-local Git worktree isolation described below.

## Verification and evidence

`node --test tests/shuttle/afu_hud.test.mjs` passes **7/7**. The delivered file has seven top-level tests, including result-disconnect/account-gate coverage; the specification’s 6/6 expectation was not used to remove coverage.

The shuttle tests plus `server/test/shuttle2.test.js` pass **47/47**, plain and with `--import ./tests/net/register.mjs`. Client-only runs pass **39/39** in both modes; the separate pglite shuttle2 server run passes **8/8**.

The same updated mesh test fails against pinned-base source in both modes, at the old distant-world-label visibility. It also fails against the original delivered shuttle renderer at the hard-coded material color (`0xe84c3d` versus day `0xcf2b1b`), while passing with the follow-up. The delivered-renderer comparison uses an evidence-only load hook; no baseline source was edited. Logs: `afu-fails-on-base.log`, `afu-fails-on-base-preload.log`, `afu-theme-fails-on-delivery.log`, `afu-theme-preload.log`.

Both RGCLEAN3b/3d modes are **20 pass / 2 fail / 22 tests**. On this pinned base, the actual remaining findings are three UiText findings in unchanged `js/nq/vase/overlay.js` at 52:20, 54:41 and 55:41. Both manifest protection tests pass; the historical manifest-hash description in the task does not match this dispatch. The untouched raw base also runs 20/22, but stops those two census cases earlier at the duplicate `soloLifeWalletRef` export removed by the original delivery. `rgclean-base-vase-proof.log` compares SHA-256 of the source, checker, classifier, manifest and baseline against their pinned Git blobs, then reproduces all three vase diagnostics from the exact base blob. These are pre-existing source findings exposed by that compilation repair. No checker, manifest or unrelated assertion was changed.

`node tools/ci_brand_grep.mjs` exits 0: 0 source hits, 0 stale allowances, and 0 content hits in 56 files. The shuttle UI tests also pass the unchanged release UiText gate for every owned module.

`node tools/qa/dacau2afu_capture.mjs` exits 0 on **TIER 3 / ANGLE Metal Renderer: Apple M5 Ultra**. GPU access uses gpulock; HTTP listens on port 0 and external browser requests are blocked. `native-metrics.json` records four runs, no JS errors, no gate failures, ten viewport layout checks with no collisions/clipping, hidden world HUD, and restored HUD/label state after exit. Four variants × VI/EN × five viewports give **40 result cases / 100 reachable actions**. Portrait action minimum is 52px, desktop/landscape minimum 48px; all eight short-landscape result cases scroll correctly.

I opened and inspected every final PNG. The play frames show a separated stage/coach stack, hidden conflicting HUD, visible shuttlecock, and no clipped world-label pill. Both portrait phones show the padded 144px kick circle clear of the character and the visible jump button. The night trail is amber. The 1440px failed-result frame shows all three full-height buttons, including “Về bậc thang”. `frames.json` contains dimensions, renderer, visual-review notes and SHA-256 for each PNG.

## Regression selector

The final command is `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5752f63d352e6b6c742f708f76ebcfd2ff694b67 --run --test-timeout 600000`, under a 5,400-second outer timeout. It selects 651/1957 impacted files (`full=no`); the full suite is not run. Existing selected browser tests run headless. The run completed with exit 1 because of the verified pre-existing/base-env failures below. Exact output:

```text
TEST_SELECT pass=7452 fail=63 files=650 ms=3619442 skip=24
```

650 files executed after one Darwin quarantine, with 7,452 pass / 63 fail. The selector’s 24 skip entries comprise 23 skipped tests and one TODO; the separate Darwin quarantine is named below. All 25 failed files were compared with the pinned base. The 62 assertion summaries match base; the extra failure counter is the NX20 parent of a failed child. Full per-group counts and the assertion/file comparison are in `selector-base-comparison.json`. A plan including this report selects exactly the same files (`test-select-final-plan.json`).

During the first attempt, another job changed common Git config `core.worktree` to its own snapshot. That incomplete attempt is retained as `test-select-interrupted-shared-config.log` and is not treated as final evidence. No source file was deleted. A job-local `E/bin/git` applies `--work-tree` only to this job’s candidate/base repositories, preserving independent temporary Git fixtures. No shared Git config was edited. Before stopping the first selector, every signalled PID was checked for live ancestry to this job’s launch wrapper and a cwd inside this checkout/E; `selector-stop-audit.jsonl` records those checks. Final selector and base comparisons use the isolated Git root.

The existing `I1e smoke timeout` assertion fails on this Mac and on the pinned base with `ENOENT: scandir /proc`. After that failure and the file’s final assertion had completed, only its leaked fixture parent/grandchild were terminated after live ancestry/cwd checks; the failure remains in the selector result. Evidence: `base-i1e-isolated.log`, `base-i1e-cleanup.jsonl`, `selector-i1e-cleanup.jsonl`.

The completed root/net group reports 1214 pass / 31 fail; all 31 failures reproduce in the nine failed files on the pinned base (`base-selector-root-isolated.log`). The v2 group reports 2671 pass / 15 fail: I1e, the two NX07 migration guards, four NX75 lifetime cases and eight NX76 phone-fixture cases all reproduce on base (`base-i1e-isolated.log`, `base-nx07-migration.log`, `base-nx75-nx76.log`). NX75 requires Linux `/proc`/`prctl`; NX76 requires `/opt/box/game-shot.mjs`. Assertion-name comparisons are recorded in `selector-base-comparison.json`. No unrelated test oracle was weakened.

The pages group reports 410 pass / 10 fail. All ten cases fail on raw base too (`base-selector-pages.log`, `base-selector-pages-extra.log`, `base-rgclean-isolated.log`); there they stop at the duplicate export, while the candidate exposes the three unchanged vase diagnostics proven from base source above. The affected cases are build_pages (2), CIFIX111 (1), glb_parts (1), RGCLEAN3b/3c/3d/3e (1 each), and RGCLEAN3n (2). The deploy-related test is a dry run using the committed stub; no Cloudflare account is used and nothing is deployed.

The other group reports 1094 pass / 3 fail / 15 skip. All three TSPORT semaphore/environment assertions reproduce on the pinned base (`base-selector-tsport.log`, 13 pass / 3 fail / 16 tests). The completed server group reports 2063 pass / 4 fail / 4 skip. Its I1a durable-reopen case and I1e child-cleanup case reproduce on base (`base-selector-i1a.log` and `base-selector-i1e-server.log`, each 6 pass / 1 fail / 7 tests): they require `/work/i1a-restart-*` and `/proc/self/task/.../children`, respectively.

NX140 also reports two failures. The asynchronous rejection/minimized-replay assertion reproduces on base (`base-selector-nx140.log`). The seeded case reaches the same unchanged 1 GiB peak-RSS guard on both candidate and pinned base: candidate selector peak 1,103,249,408 bytes; base isolated seeded peak 1,098,989,568 bytes (`base-selector-nx140-seeded-only.log`, 0 pass / 1 fail). Both have zero handler/canary faults and all 24 canary action acknowledgements. Base also passed this case in the initial two-case and full-file comparisons; those observations remain in `nx140-base-proof.json`. The cap breach begins at boot, before protocol cases. Server/shared runtime and NX140 sources have no diff. No memory limit was raised. Initial recheck setup errors from missing output directories are retained as `*.setup-error.log` and excluded from test counts.

The selector’s existing `TEST_SELECT_DARWIN_SKIP` for `tests/fix2fu_watchdog.test.mjs` is base/env and remains covered by Linux merge CI. Base comparisons use the detached pinned checkout at `E/base-checkout`; no commit is made there.

## Incidental

`tests/e10_hermetic_census.test.mjs:36`: one allowance row carried by the delivered commit declares the new afu_hud test’s bounded, opt-in Git baseline input. It exists only because that test now exists; assertion logic is unchanged.

## Test oracles updated

None.

## Test counts

| Check | Pass | Fail | Total | Result |
|---|---:|---:|---:|---|
| afu_hud, plain | 7 | 0 | 7 | Pass |
| Shuttle client, plain | 39 | 0 | 39 | Pass |
| Shuttle client, preload | 39 | 0 | 39 | Pass |
| Shuttle + shuttle2, plain | 47 | 0 | 47 | Pass |
| Shuttle + shuttle2, preload | 47 | 0 | 47 | Pass |
| Shuttle2 server, pglite | 8 | 0 | 8 | Pass |
| Updated mesh regression on pinned base, each mode | 0 | 1 | 1 | Expected negative control |
| Updated theme regression on delivered renderer | 0 | 1 | 1 | Expected negative control |
| RGCLEAN3b/3d, plain | 20 | 2 | 22 | Pre-existing, explained above |
| RGCLEAN3b/3d, preload | 20 | 2 | 22 | Pre-existing, explained above |
| Native result matrix | 40 | 0 | 40 | 100 actions reachable |
| Selector root/net | 1214 | 31 | 1248 | 2 skip, 1 TODO; pre-existing |
| Selector v2 | 2671 | 15 | 2688 | 2 skip; base/env |
| Selector pages | 410 | 10 | 420 | Pre-existing vase findings |
| Selector other | 1094 | 3 | 1112 | 15 skip; base/env |
| Selector server | 2063 | 4 | 2071 | 4 skip; base/env |
| Final test_select | 7452 | 63 | 7539 | 650 files; 23 skip + 1 TODO; no owned failure |

## Frames

All files are directly in E; phone PNGs use DPR3.

| PNG | CSS viewport | Scene |
|---|---|---|
| `play-pc-night-1280.png` | 1280×720 | Night play, level 6 |
| `play-phone-day.png` | 390×844 | Day play, level 2 |
| `play-phone-night.png` | 390×844 | Night play, level 7 |
| `result-pc-night-1440.png` | 1440×900 | Failed replay result, three complete actions |

STATUS: GO
