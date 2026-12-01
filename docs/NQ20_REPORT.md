# NQ20FUFU — class-year wall legibility

Pinned base: `079a7d6b7b106f66647e370bc1d227f7f7a529a4`.
Branch: `mac/NQ20FUFU`. Native arm64 macOS, Node 24.22.2.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/NQ20FUFU` (E).
Both source precondition strings match this base. The local noibo ref was not used.

## Delivered change

Marks use `fontPx = 0.015h` and `lineH = 1.38 × fontPx`, with no old 0.8736
shrink. At tier 3 the mark font is **15.36 texture pixels**, above the required
`0.0155h × 0.95 = 15.0784` floor and 10.8% larger than the base. Four lines
occupy **88.22%** of their slot, near the requested 85%; leading accommodates
Vietnamese accents within a mark as well as between marks.

All marks in a `groupByKhoa` panel share its class year. Draw one signature
beneath the last visible mark, using `0.8 × fontPx` (12.288 pixels at tier 3).
The seeded wall now has eight attributions instead of thirty. Invalid/empty
marks do not create signatures, and marks beyond the four-mark cap do not move
one. Keep the existing `#c9c7ac` signature colour: contrast is **7.46:1** and
**7.81:1** on the alternating fills and **6.21:1** over the lighter grain,
all above 4.5:1.

The required text gate exposed a pre-existing base finding at the combined
free/template `userText` flow. Free text retains the listed board moderator
and UiText mint. Template IDs select registered content fragments, the complete
composition is still moderated before drawing, and `contentText`/`uiFormat`
preserve its content provenance. A new test checks every bilingual template
composition. The checker and release policy are unchanged.

Only the three WRITE_SET files change: `js/nq/tex/wall_tex.js`,
`tests/nq/nq20_wall.test.mjs`, `docs/NQ20_REPORT.md`. Export declarations and
signatures are identical to base; `wall.js` and `ui.js` are byte-identical.
`E/code-freeze.json` binds source/test hashes and protected-file checks.
Incidental: none. KNOWLEDGE.md remains outside the write set; the accent-leading
and content-provenance findings are recorded here.

## Required gates and fails-on-base control

| Gate | Result | Evidence |
| --- | --- | --- |
| `node --test --test-concurrency=1 tests/nq/nq20_wall.test.mjs` | 28 pass, 0 fail, 0 skip | `E/final-plain.log` |
| Same command with `--import ./tests/net/register.mjs` | 28 pass, 0 fail, 0 skip | `E/final-register.log` |
| `node tools/ci_brand_grep.mjs` | exit 0; content hits 0 | `E/brand-final.log` |
| Changed-JS text gate | content errors 0, brand hits 0, i18n findings 0 | `E/text_gate.json`, `E/text-gate-final.log` |
| Whitespace and syntax | PASS | `E/final-review.json` |

The test file self-loads `../net/register.mjs` as its first statement and imports
repo modules dynamically. Tests retain all eight panels, four marks per panel,
one/four/mixed line cases at tiers 0–3, panel containment, and a minimum
0.3-font inter-mark ink gap. They also check within-mark accent clearance,
80–90% four-line slot use, the tier-3 font floor, signature size/contrast,
attribution count and malformed/overflowing inputs. Modelled minimum inter-mark
ink clearance is **0.30667 mark fonts** (font-box clearance 0.68667).

Run the exact final test bytes against a detached checkout of the pinned base:
**21 pass / 7 fail / 0 skip** (`E/detached-base-red.log`). The new font-floor
regression fails at the base's **13.8651 pixels**; attribution and clearance
regressions also fail. `E/base/tests/nq/nq20_wall.test.mjs` has the same SHA-256
as the candidate test, and base production files are unchanged. A separate
exact-source load-hook control agrees (`E/base-red-final.log`,
`E/base-hook-used.json`). No historical commit is substituted for the base.

## Fresh real GPU review

Both tiers use 1280×720, DPR 1, loaded Be Vietnam Pro, the shared gpulock,
headless native Chrome, and **ANGLE Metal Renderer: Apple M5 Ultra**. These are
Apple Metal observations; no AMD 890M or software-renderer claim is made.

Commands, each with an outer 360-second deadline:

```sh
node tools/qa/nq/nq20_wall_shot.mjs --tier 1 --out "$E/shots"
node tools/qa/nq/nq20_wall_shot.mjs --tier 3 --out "$E/shots"
```

The tool acquires gpulock itself. Both captures have **2 calls / 50 triangles**,
fontOk/ready/ok true, no warnings and zero console/page/HTTP errors. Full seed-wall
images `E/shots/tier1.png` and `E/shots/tier3.png` were opened and visually
inspected. Tier 1 remains softer at its lower texture resolution; tier 3 is
sharper. Repeated attribution noise is removed and text stays inside its panel.

Supplemental captures use an explicitly labelled response-only seed fixture
with long capital Vietnamese accents. No content or player-storage file is
edited. Both full stress images and 2× crops were opened and inspected:
`E/shots/four-line-accents/tier{1,3}.png`. The tool's fixed crops cut off part
of the bottom signature; full images and measured glyph bounds cover it.
Each stress wall draws 30 four-line marks / 120 lines / 8 signatures.

| Tier | Minimum line-to-line ink gap, texture px | Minimum inter-mark ink gap / mark font | Last-line to signature ink gap, texture px | Panel containment |
| --- | --- | --- | --- | --- |
| 1 | 0.21504 | 0.33467 | 2.17743 | all ink inside |
| 3 | 0.43008 | 0.33467 | 4.35486 | all ink inside |

`E/ink-review.json` and `E/visual-review.json` retain the measurements, renderer,
source hash, screenshot hashes and inspection record. The first supplemental
capture exposed tight within-mark leading; final source fixes it and fresh
Node and GPU gates above cover the final bytes. Superseded images are kept
separately in `E/shots-initial`.

## Regression selector

The required command ran against the pinned base, with a 5400-second outer
deadline and 180-second default per-test timeout:

```sh
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 079a7d6b7b106f66647e370bc1d227f7f7a529a4 --run --no-cache --test-timeout 180000
```

It selected **366/1656 files**, `full=false`. The final report/code/test edits
retain the same selection (`E/selection-identity.json`). No full suite was run.
The selector ran the existing tests as selected; none was omitted for being
browser-capable. The required NQ20 screenshot lane ran headless on Metal.

Literal completed selector footer, exit 1 (`E/selector-final.log`):

```text
TEST_SELECT pass=3568 fail=25 files=366 ms=3057845 skip=16
```

| Selected group | Files | Pass | Base/env fail | Existing skips |
| --- | --- | --- | --- | --- |
| root+net (register) | 40 | 290 | 7 | 2 |
| v2 | 54 | 629 | 7 | 2 |
| pages+wave7+mapdata | 8 | 171 | 6 | 0 |
| other | 29 | 532 | 0 | 8 |
| server | 235 | 1946 | 5 | 4 |

All **25** failed assertions reproduce on the detached pinned base with the
same diagnostics after narrowly defined nondeterministic receipt normalization.
`E/base-comparison.json` has 25 identical matches and zero unverified cases;
`E/base-comparison-rules.json` lists normalization. Assertion messages, actual /
expected / operator or error codes, receipt issues, inventory, child exit/signal
and resource/lifecycle fields are retained. NX83 receipt PIDs, durations, scratch
suffixes and timing-dependent TAP hashes are excluded from equality.

| Existing failing area | Failures | Pinned-base evidence / cause |
| --- | --- | --- |
| FIX2FU watchdog | 3 | `E/base-root-env.log`; missing Linux `/proc` |
| NX86 supervisor | 4 | `E/base-root-env.log`; Python lacks `prctl` |
| I1e activation | 1 | `E/base-v2-env.log`; missing `/proc` |
| NX07 migration scope | 2 | `E/base-v2-env.log`; Linux-only supervisor |
| NX75 lifetime | 4 | `E/base-v2-env.log`; startup hold / Linux supervisor |
| Legacy release / GLB plans | 3 | `E/base-pages-env.log`; pre-existing release source-context refusals |
| NX83 release fixtures | 3 | `E/base-pages-env.log`; append barrier, helper lifetime and interruption |
| I1a durable reopen | 1 | `E/base-server-env.log`; missing `/work` |
| I1e server startup | 1 | `E/base-server-env.log`; missing `/proc/self/task/.../children` |
| NX140 gateway fuzz | 3 | `E/base-server-env.log`; matching handler/replay and child-RSS failures |

Legacy release-plan tests read committed HEAD, which remained the pinned base
throughout this pre-commit selector run. The changed-JS text gate independently
checks the final worktree source and reports zero findings. All 28 NQ20 tests
also pass in the selector; its operation hash exactly matches the final direct
Node run (`58dbbeaccd6ec4c4a3dec9791fb33f9c946768cc9a4e35a654e5491a7dd9c935`).

## Host safety and final review

`E/run.py` supplies final command deadlines and command/exit receipts in
`E/commands.jsonl`. An external preload cleans only FIX2FU/I1e's known failed
Linux fixtures after their real assertions: it clears their leaked timers and
signals only fresh verified descendants with cwd inside this worktree/E.
Assertions and failures remain visible. Base controls inherit the same
NODE_OPTIONS as the selector. `E/fixture-cleanup.jsonl` records each decision.

The first selector attempt stalled on those inherited watchdog timers. Its
own tree was stopped after verifying ancestry and cwd before each individual
signal, then the selected run above completed with the cleanup preload.
`E/selector-restart-cleanup.jsonl` records the stopped tree; no other job's
process or port was targeted. No push, deployment, release, installation,
network fetch, credential/auth-home access or child agent was used.

The three report copies have identical bytes and `E/final-review.json` verifies
scope, frozen source/tests, syntax and whitespace. Deliverable gates and native
Metal review pass. Under the supplied Mac rule, the reproduced base/env
failures do not change this deliverable's GO status.

STATUS: GO
