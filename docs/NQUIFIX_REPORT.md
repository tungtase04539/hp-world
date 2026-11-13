## NQUIFIX

A0 precondition could not be completed. Two serial native Apple GPU probes each timed out before Chromium launched because all three shared Apple GPU lease slots were occupied. Product code is unchanged. This is an admission failure, not evidence that the defects are absent or fixed.

Pinned BASE and starting HEAD: `abfe84ddc2d36fc755f8031f568b5de031daab5f`. Own branch: `mac/NQUIFIX`. Report commit: the commit containing this file; its exact SHA is recorded in the output copy and `commit.json`. Evidence root: `/Users/macstudio/hp-world-work/jobs-out/NQUIFIX`.

### Preconditions and evidence

Read `CLAUDE.md`, relevant `KNOWLEDGE.md` architecture/testing/NQ notes including the A/B asset trap, `DESIGN_1211.md` §NQ01, `TEXT_RULE.md`, and the NQ14F attached report, drive/visual evidence and both supplied images. The attached images corroborate the reported clipped/covered board and generic heritage-room title; they are historical input, not a new native reproduction.

All 18 source contracts matched `git show` of the pinned BASE, including both required-absent files. See `requires.json`. No `final_gate.log` was read or synthesized.

The A0 command was run twice through the owned timeout wrapper:

```text
node $OUT/deadline.mjs 900 node $OUT/a0_probe.mjs
node $OUT/deadline.mjs 420 node $OUT/a0_probe.mjs
```

The probe uses `openGame`, its shared gpulock, ANGLE Metal, 390×844, mobile/touch, full quality, seed 20111 and qaTier=1. It is written to post through the board UI, project the chalk corners, measure the control overlap, and verify the hall title. Neither run reached browser launch. Both exited 1 after 180222 / 181104 ms with `GPU lock timeout` and `3 slots busy`. Evidence: `a0.json`, `a0.log`, `a0-admission-attempt1.json`, `a0-admission-attempt1.log`, `spawn.jsonl`, `exits.jsonl`. No PNG or `hud.json` could be captured. No foreign process was signalled and no GPU lock was changed or removed.

### Gate disposition

| Gate | Result | Evidence / reason |
| --- | --- | --- |
| A0 source | PASS, 18/18 | requires.json |
| A0 native | FAIL / UNMEASURED | GPU admission timeout twice; a0.json |
| A1 census | Source census complete, 79 hits with a decision per hit; live HUD measurement UNMEASURED | census.txt, census-decisions.json |
| A2 new regression | NOT RUN | A0 fail-fast prevents feature/test work; no base_red.tap claimed |
| A3 before/after | NOT RUN | A0 precondition unmet; no native comparison claimed |
| A4 named regression | NOT RUN | No runtime/test implementation; stop after A0 |
| A4 selector | Executed selected 32/1708 files, full=false: 556 pass / 5 inherited fail / 1 existing skip | selection.json, selector.log, TEST_SELECT.txt |
| A5 scope | Report-only; all runtime/read-only/test paths unchanged | pin_diff.txt, scope.json |

### Before / after

| Viewport | Tier | Scene | Focus in | Overlaps | Min px | FOV / dist | Title | Errors |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 390×844 | requested 1, unmeasured | classroom / hall, BASE | unmeasured | unmeasured | unmeasured | unmeasured | unmeasured | GPU admission timeout |
| All requested variants | — | candidate | not implemented | — | — | — | — | not run |

### Defect → fix

D1–D6 remain unresolved in this job. No runtime fix or QA runner was written, and no existing test was modified. Task 1–7 and A0–A5 were reread for final self-review; an unmet required A0 forbids GO. Detailed PASS/FAIL/NOT RUN records are in `self_review.md`.

Assets: ASSETS_SHA is `0120be106238e95d8db230ce960061a1defa15ec`. The detached BASE and candidate were linked to the same 616 supplied local asset files and the same empty lite directory for the intended A/B run. No heavy/lite bundle was supplied; no assets were installed, downloaded or substituted. `assets-proof.json` records hashes and missing-bundle limitations. No HTTP error set was measured because no browser launched. The temporary candidate lite symlink was removed before scope/selector checks.

### Selector environment control

The existing `tests/fix2fu_watchdog.test.mjs` reports three `ENOENT: no such file or directory, scandir '/proc'` failures. A detached pinned-BASE replay reproduces the same three errors (0 pass / 3 fail / 0 skip), with identical test and watchdog source bytes. These are base/env. Its Linux-only watchdog leaves fixtures/timers alive after the failures. Candidate and BASE cleanup occurred only after all three assertions had reported, using saved birth identities, current ancestry from each owned spawn, and `lsof` cwd checks inside this worktree or E/base. `cleanup-receipts.jsonl` records every numeric-PID TERM/KILL; no process was selected by name, port or base SHA. No test source/assertion was changed. `base-watchdog-comparison.json` records matching source hashes and all three names/errors.

The two Pages failures also reproduce on the detached pinned BASE. The build-plan assertion has exactly 784 matching findings (same normalized finding SHA-256); the dry-run/stub-wrangler test returns actual 1 versus expected 2 with the same 784 build-refusal findings. Controls: `base-pages-control.tap` (1 pass / 1 fail), `base-pages-refusal.tap` (0 pass / 1 fail), `base-pages-comparison.json`, `base-pages-refusal-comparison.json`. These are base/inherited, not new failures. The dry-run test uses the repository stub; no live deployment, account login or actual wrangler operation occurred.

Both primer selector copies have identical SHA-256 (`selector-identity.json`). The prescribed pinned-base selector ran with `--run --no-cache --test-timeout 180000`, bounded by 1200 seconds and with TMPDIR inside E. No full suite ran. Its exact terminal lines are:

```text
TEST_SELECT_INFO base=abfe84ddc2d36fc755f8031f568b5de031daab5f changed=1 selected=32/1708 full=no graph_ms=1764 parsed=4998 reparsed=4998
TEST_SELECT pass=556 fail=5 files=32 ms=636292 skip=1
```

Three base/env watchdog failures + two base/inherited Pages failures account for all five selected failures. The one skip belongs to an existing test. There are no new or changed product tests in this stopped job. None of these inherited results is the NO-GO reason; A0 is unmet and the feature is undelivered.

### Incidental

None. Only this report is committed. No push, deployment, release, server restart, credential access, install or child agent was used. No owner approval is claimed.

## NQUIFIX (2026-11-13)

A historical screenshot and source-level contract match cannot replace the required current native reproduction. A busy shared GPU lease must remain intact; record admission failure and stop the gated feature work. Resume this job with an available native GPU lease to complete A0 before implementing or claiming the phone-fit repair. KNOWLEDGE.md remains read-only.

STATUS: NO-GO: A0 native precondition unmeasured; both GPU lease attempts timed out before Chromium launch
