# NQUIFIXFFU — camera and portrait UI polish

T1–T4 are implemented. Required Node checks pass 46/46 in both modes. Final native acceptance passes 100/100 rows, including every 20-row viewport pair.

BASE: `3b15ae9290988c844663bca8eef2741490a0be70`. Branch: `mac/NQUIFIXFFU`. E: `/Users/macstudio/hp-world-work/jobs-out/NQUIFIXFFU`. All three file-content preconditions pass (`E/requires.json`). Read `CLAUDE.md`, relevant NQ/Mac notes in `KNOWLEDGE.md`, and all five supplied NQ14F attachments. Every base comparison uses the pinned SHA.

- **T1:** follow damps target, distance, FOV, principal point and orbit with `1-exp(-dt/.25)`, reusing its vectors and view descriptor. Entry, room changes and seated views snap; standing after a seat also snaps. Static callers without a frame interval retain their fitting contract. Camera time uses elapsed seconds independently of the 50ms walking-step cap. Focus admits at 4m/120° and retains the same cluster through 4.6m/135°. The threshold walk is monotonic; its largest 60Hz FOV step is **1.301°**, below 3°. Tests cover 10/30/60/120Hz equivalence and turning in the hysteresis band.
- **T2:** preserve the eight-corner focus ∪ player fit and 43°–65° lens limits. Centre the projected union between the measured title and command chips, reserving captions when visible. Portrait arrows no longer reserve a full-width bottom band. Focused portrait pitch is 48°; only wide walls blend from 35° towards 60° azimuth. Classroom boards and the stage retain 35° azimuth for lettering. The portrait distance cap is 24m.
- **T3:** compact controls use a two-column grid capped at 360px and collapse after a pick. Short touch landscape uses one horizontal row below the minimap. The role sprite, coach, captions and touch controls remain clear; targets retain at least 44px.
- **T4:** scoped CSS adds safe-area bottom padding and a sticky submit inside the board scroller. The pinned-base 390×844 frame confirms the inherited clipping; the final pill is wholly visible. Both `js/nq/board/ui.js` and `js/nq/board/style.js` match BASE byte-for-byte (`E/product-source.json`).

Only the seven WRITE_SET paths change. Activities tabs, chess Board host API v1 and the fishing/kite split retain their source. Changed view labels continue through registered UiText. The unchanged source-text classifier reports **zero errors** for all three changed production JavaScript files (`E/source-text.json`). No shared text scanner or builder was edited.

| Check | Result | Evidence in E |
|---|---|---|
| `node --test tests/nq/nquifix_ui.test.mjs tests/nq/nq01_panel.test.mjs` | 46 pass, 0 fail/skip/todo | `target-plain.tap` |
| Same command with `--import ./tests/net/register.mjs` | 46 pass, 0 fail/skip/todo | `target-preload.tap` |
| Final regression against pinned product sources, plain and preloaded | 14 pass / 16 fail / 0 skip in each mode | `base-regression.tap`, `base-preload-regression.tap` |
| Native fit, dialogs and controls | 100/100 pass; 0 overlaps or clipped buttons | `native-final/fit.json`, `native-final/summary.json` |
| Final bytes match the capture receipt | PASS | `product-source.json`, `native-acceptance.json` |

The regression self-loads the register as its first statement and imports repository modules dynamically. Its base copy has exactly the final test bytes. All four pinned production overlays match `git show BASE:path`; remaining runtime dependencies are unchanged dispatch sources (`E/regression-provenance.json`). A separate clean detached checkout, `E/base-check`, supplies existing-test controls.

Final native capture uses `E/native_matrix.mjs` to reserve one official Mac gpulock lease for sequential `ui_fit.mjs --functional --shots` boots. Every boot measures **ANGLE Metal / Apple M5 Ultra**, requested T1/T3, fresh storage, an ephemeral loopback server and real UI actions. Functional mode records CPU load without timing admission; every hardware, frustum, overlap, button-size, title and room-budget assertion remains active. No FPS or frame-time claim is made. Earlier admission waits and superseded captures remain in E; final acceptance is exclusively `native-final/`.

The matrix covers 375×812, 390×844, 430×932, 932×430 and 1280×720 at T1/T3, ten scenes per boot. It includes expanded controls, the board dialog and a real posted message. All 40 room rows have 30 render samples and pass their budgets; maximum draw calls are 20. Minimum touch target is **44px**, maximum FOV **55.829°**, maximum portrait union-centre error **0.071px**. The empty top band is below **15.52%** of usable height (20% gate). There are **0 NQ/page errors**; inherited non-NQ asset 404s remain in raw boot records.

Maximum FOV across both tiers in the requested portrait rooms:

| Viewport | Truyền thống | Hội trường | Lớp học |
|---|---:|---:|---:|
| 375×812 | 46.76° | 54.55° | 43.00° |
| 390×844 | 46.74° | 54.52° | 43.00° |
| 430×932 | 46.80° | 54.60° | 43.00° |

`E/visual-review.json` lists twelve inspected final frames: all nine requested portrait room views, 390px menu/board and the touch-landscape menu. Focus plaques, posted chalk and stage remain inside the usable viewport; the 390px name tag and complete submit pill are visible. Baseline evidence: `E/before/390x844@1/{controls,board}/frame.png`.

Selector command: `timeout 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 3b15ae9290988c844663bca8eef2741490a0be70 --run --test-timeout 180000`. It selected 426/1722 files, `full=no`; the final seven-file preview selects the identical set (`E/selection-equivalence.json`). One `TEST_SELECT_DARWIN_SKIP` quarantines the unsafe FIX2FU `/proc` fixture as base/env. Existing browser-driven selections ran headless as selected. No full suite was run.

The initial command reached its 5400s bound while `server/test/nx95_boot.test.js` was running (exit 124). Its first four groups and 167 server files completed: 355 selected files. `E/continue_selector.mjs` calls the unchanged official `runTests` export for the remaining 70 files, retaining server concurrency 1 and the 180000ms per-file timeout. `E/selector-continuation-plan.json` proves the disjoint 355 + 70 file coverage; the same job already completed its Mac-wide admission wait. No new graph selection or full suite is involved.

```text
TEST_SELECT pass=602 fail=0 files=70 ms=454185 skip=3
```

The continuation exits 0. Combined coverage is **425 selected files completed**, plus the single original Darwin quarantine. All 73 unique initial failure names are covered by **75 matching paired witness rows**, including nested NX21 probes; there are no unmatched initial failures or new continuation failures (`E/selector-coverage.json`, `E/base-comparison.json`). The three continuation skips belong to existing tests; both required NQ commands have zero skips.

Paired existing-test controls are retained as `base-*.tap` / `candidate-*.tap`, with witnesses in `E/base-comparison.json`. Normalization is limited to checkout roots, TAP durations/stacks, per-run task/PID values and fixture-evidence directories, plus NX83 scratch names, elapsed time and transcript digest. Assertion values, refusal reasons, exit codes, resource availability, leaks and leftover arrays remain intact. Matched failures concern inherited import/source pins, global release/text policy, or Linux `/proc`/supervisor requirements; no unrelated assertion was changed.

The I1e `/proc` fixture kept its worker alive. Two fixture PIDs were stopped only after fresh live ancestry and cwd checks tied them to this job (`E/owned-fixture-signals.jsonl`), then the selector resumed. Four base-control PIDs lost that ancestry before cleanup, received no signal and were later verified absent (`E/reparented-base-fixtures.json`). The two I1e control commands reached their outer deadline after retaining matching failure witnesses. No other job's processes or temporary files were touched.

Incidental: none. No dependency installation/download, push, deployment, server restart, release or child agent.

STATUS: GO
