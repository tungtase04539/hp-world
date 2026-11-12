# NX279 — Final-pass LUT ownership

Pinned base and captured initial HEAD: `1a577891ce34d4a40343cc5f864b4ae3137e0533`.
Delivery branch: `mac/NX279`. Native runtime: macOS arm64, Node `v24.22.2`.
Evidence directory (`OUT`): `/Users/macstudio/hp-world-work/jobs-out/NX279`.
MAC_ATTACH is empty; the new tests use repo modules and inline fixtures.

## Cause and change

The pass originally assigned ownership only in its constructor. Replacing its
default LUT abandoned that owned driver, then final disposal released the
borrowed replacement. Repeated disposal also called the driver repeatedly and
left quad geometry allocated.

- Constructor-created LUTs remain owned. Supplied drivers are borrowed. A distinct
  valid replacement releases the old owned driver once; the same driver is a
  strict no-op. Borrowed drivers are never disposed by the pass.
- Driver validation checks all three engine textures, finite mix/weather weight,
  taps 1 or 3, and the owned driver's callable disposer before replacement mutates
  state. Invalid replacements preserve identities, cached materials and uniforms.
- AA/tap switches reuse cached materials and preserve source texels, UV scale,
  diffuse source, exposure and sharpen. LUT uniforms refresh on replacement and
  render. Texture bytes, upload versions, shader sources, defines and program
  keys remain compatible. No LUT baking or grading logic changed.
- Disposal marks the pass dead before releasing resources. Variant, replacement,
  sharpen, size and render calls become inert afterward. Each quad owns a clone
  of the engine's shared geometry, preserving its attribute bytes and other live
  passes. Materials, quad geometry and an owned LUT each release once.

## Hashes and contracts

| Artifact | SHA-256 |
| --- | --- |
| Base `js/gfx/finalpass.js` | `e7b81670bf6b150cd3b771a512bd6a8c13810362ab4bef503afaf7cc48ee2857` |
| Final `js/gfx/finalpass.js` | `0509e3a0ff7401179c9ae1ea8304ce9dfbeabc8fdac99970483d72600d5a6b17` |
| New regression, identical accepted red/green bytes | `7fb28481cb279f0f8ceed2b7df90c8ef62233a26d8dafbc175981e8fec27aa71` |
| Unchanged `js/gfx/lut.js` | `94c08684c8b55ebcd82c82b359e2650905e2097597fd2d5222b35ee3b71f2a24` |
| Unchanged raw vertex shader | `e7fefc0b4e91d76980f8d542988b4f3203e605a8af4e712fcf7b8ce3ee6e8d64` |
| Unchanged raw fragment shader | `4f3329b2b8dfcd61e16e389b43b51cbd9d7abb000fc577d8d2198caab469c171` |

A0 matches all five REQUIRES patterns against `git show BASE:path` using JS
`RegExp(..., 'm')`; final checks also pass. Both Provides patterns match and have
behavioural coverage: `createFinalPass2` ownership/render/disposal and
`finalVariants` exact string/object profile policies for all five profiles.
Variants remain 2 for T0/T1/T2M and 4 for T2/T3.

Dependency-log admission belongs to the trusted dispatcher. Its supplied planning
evidence is `log:2753: NOIBO_MERGED X0dFUFU b73a54da 23:06`. No final_gate.log is
present in this checkout; no marker was reconstructed or asserted as a new merge.
`CLAUDE.md` and relevant testing, postprocessing and X0d sections of
`KNOWLEDGE.md` were read. APPROACH_NX279.md and AGENTS.md are absent.

## TASK and A0–A6 evidence

All long commands use the supplied `OUT/deadline.mjs` wrapper; `dl` below denotes
`node "$OUT/deadline.mjs"`. Full-suite selection was checked before execution.

| Item | Verdict | Command, exit and evidence |
| --- | --- | --- |
| TASK 1: ownership and same-driver cases | PASS | New regression 11/11; actual disposal events and renderer counters below. |
| TASK 2: validation and atomic rejection | PASS | 25 malformed replacement cases, constructor validation, optional borrowed disposer, missing owned disposer, and unchanged state snapshots in the new regression. |
| TASK 3: material/render compatibility | PASS | All profile policies; cached/lazy tap and AA switches; 4 actual compiled shader/key pairs equal to BASE. |
| TASK 4: idempotence and stale calls | PASS | Exact material/texture/geometry events; empty disposed variant map; stale calls do not allocate, dispose or draw; independent live quad survives. |
| A0: anchors, base and guidance | PASS | `a0.json`, `base.txt`, `base-finalpass.js`, `base-variants.json`; five required anchors and dispatch hash match. |
| A1: census and callers | PASS | Required census grep against pinned BASE, exit 0; six exact read-only hits in `caller-census.txt`. Exact command below. |
| A2: failing first and green | PASS | Exact `dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=540000 tests/gfx_nx279_final_lut_ownership.test.mjs`; red exit 1, 3 pass/8 fail; green exit 0, 11 pass/0 fail. Both accepted runs have 0 cancelled/skip/TODO. `base-red.tap`, `final.tap`. |
| A3: existing regression | PASS | Exact `dl 1200 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=1140000 tests/gfx_finalpass.test.mjs`, exit 0, 4/4. `regression.tap`. |
| A4: selection | PASS coverage; original cap retained | JSON exit 0, `full:false`, 355/1508 files, exactly WRITE_SET. Exact required `--run --no-cache` command exit 124 at 1800 s; its first four completed groups plus unchanged-runner server batches cover all 355 selected files. Raw literals and detailed limits below. |
| A5: unchanged diagnostics | PASS, with base/env diagnostic limit | Job-owned HTTP servers bind `127.0.0.1:0`. `dl 900 node tools/diag.mjs --software --quality lite --port PORT`, exit 1 on both candidate and detached BASE: 7 identical resource-load errors, identical eight missing asset paths, scene invariants clean. `diag-compare.json`, `base-diag.log`, `diag-verified.log`. Both browsers and servers closed. |
| A5: water connectivity | PASS | `HPW_DEBUG_DIR=OUT dl 180 node tools/waterbfs.mjs`, exit 0, all 5 destinations reachable. `waterbfs.log`, `water_debug.png`. |
| A6: scope, contracts and brands | PASS | Final `scope-audit.json`: only WRITE_SET, five REQUIRES/two Provides, read-only hashes preserved, accepted red/green test bytes identical, `git diff --check BASE` exit 0. |
| A6: brand CLI | PASS | `dl 180 node tools/ci_brand_grep.mjs --json`, exit 0, 918 runtime files, 0 hits/0 stale entries. Changed-file `scanBrandText`/`brandHits`: 0 candidates; actual allowlist validated (60 entries). `brands.json`, `scope-audit.json`. |
| A6: i18n | PASS for this change; inherited command failure | `dl 300 node tools/check_i18n_js.mjs --ci`, exit 1 on both trees: 9,600 findings in 918 files; outputs byte-identical (`i18n-compare.exit` 0). No new localized literal or baseline edit. |
| A6: hermetic census | PASS | Exact `dl 300 node --import ./tests/net/register.mjs --test tests/e10_hermetic_census.test.mjs`, exit 0, 3/3, including a repeat after the new test was staged. `census-tracked.tap`. |

The A1 command was:

```bash
dl 60 git grep -n -E 'finalpass\.js|createFinalPass2|FinalPass2|setLut|setFxaa' "$BASE" -- 'tests/**' 'server/test/**' 'tools/**'
```

A1's read-only hits remain byte-identical: `tests/gfx_finalpass.test.mjs:7,17`,
`tools/i18n_js_baseline.json:8973`, and `tools/qa/gfx/x0d_check.mjs:162,163,166`.
`js/gfx/index.js` and `js/post.js` also retain their original hashes. Additional
symbol searches classify all 1,428 hits in `additional-symbol-classification.json`:
owned-module edits, unchanged callers/consumers, or independent scopes using the
same private/engine method names. The two new private helper names had no BASE
hits. No off-WRITE_SET edit is needed.

The accepted failing-first observation is explicit: old driver calls 0, old
observable texture disposals 0, borrowed texture disposals 1 after final disposal.
Green records old driver/texture releases 1 immediately and borrowed driver/texture
releases 0 through repeated pass disposal. Constructor-borrowed controls pass on
both versions. The same owned driver retains ownership and releases once finally.

An initial assertion-diagnostic attempt was interrupted and excluded from red
evidence. Stable identity tokens replaced expensive engine-object diffs before
the accepted red run, while production remained unchanged. A first browser probe
also exposed a fixture favicon 404; the external fixture gained a data icon and
the complete probe then passed. Both attempts remain in OUT.

## Actual renderer resource and compatibility checks

`renderer-probe.mjs` uses the preinstalled browser and one CPU SwiftShader context.
It passes 48 checks with 0 page/console errors and GL error 0. It uses real engine
disposal events and `WebGLRenderer.info` counters, recorded in
`renderer-counters.json`; it closes its browser and OS-assigned server in finally.

| Stage | Textures | Geometries | Programs |
| --- | ---: | ---: | ---: |
| Owned default rendered | 3 | 1 | 1 |
| Owned LUT replaced, before next draw | 2 | 1 | 1 |
| Borrowed replacement rendered | 3 | 1 | 1 |
| Pass disposed twice | 3 | 0 | 0 |
| Borrowed driver explicitly disposed by its owner | 2 | 0 | 0 |

The remaining two textures belong to source/output targets. Stale calls preserve
all counters and draw count. Separate checks warm and render all four AA/LUT
programs, reuse the four cached material identities, then release all four
programs. Two live quads report geometry counts 2 → 1 when one pass is disposed;
rendering the survivor keeps the count at 1 and preserves its output. Final pass
cleanup leaves 0 geometries/programs.

All four valid variants have byte-equal compiled vertex/fragment sources and
actual program keys against BASE in the same renderer. The tiny inline scene's
ordinary output also matches exactly. Node tests retain unchanged raw shader
hashes, defines, position/UV buffers, texture bytes/versions, uniform values and
variant counts. No pixel or performance threshold is introduced. This evidence
covers CPU correctness and resource lifetime; hardware timing, authored look,
phone hardware and Gate B approval remain outside this task.

## Selection and base/env comparison

The exact selector command ran before committing:

```bash
dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 1a577891ce34d4a40343cc5f864b4ae3137e0533 --json --no-cache
dl 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 1a577891ce34d4a40343cc5f864b4ae3137e0533 --run --no-cache
```

JSON was inspected first: `full:false`, selected 355/1508. The exact run reached
its required 1800-second cap in the server group, exit 124. Its first four groups
completed 129 files (1,411 pass/21 fail/13 skip). The 226 selected server files
then completed in bounded 80/80/66 batches through the unchanged selector's
exported `runTests`, retaining concurrency 1, loader modes and all checks.
No full suite ran. Batch exits are 1, 1 and 0.

Literal tool output from these completed resumptions:

```text
TEST_SELECT pass=390 fail=2 files=80 ms=702817
TEST_SELECT pass=877 fail=4 files=80 ms=1731081 skip=1
TEST_SELECT pass=558 fail=0 files=66 ms=551159 skip=3
```

Coverage reconciliation in `selection-results.json` proves all 355 unique files
from selection.json were exercised. Computed phase totals are **3,236 pass,
27 fail, 17 skip, 0 TODO**. The original interrupted server segment is excluded
from those totals. The new/changed test gate remains **11 pass, 0 fail/skip/TODO**;
the focused existing regression is **4 pass, 0 fail/skip/TODO**.

**26 failures reproduce on detached pinned BASE and are classified base/env:**

| Consumer | Failures | Reproduced condition |
| --- | ---: | --- |
| NX86 fixture supervisor | 4 | Native macOS has no Linux `prctl`. |
| G16a/NX46 generation controls | 2 | Existing `content/v2/so16/art.json` output mismatch; generated data remains untouched. |
| I1e activation smoke | 1 | Missing Linux `/proc`; failed fixture left detached timers. Only the two job-owned fixture processes per tree were stopped after failure was recorded. `base-env-fixture-cleanup.json`. |
| NX07/NX75 migration lifetime | 6 | Linux supervisor/readable `/proc`/startup requirements on Darwin. |
| Publication plan, refusal and GLB consumers | 3 | Existing source-context/publication findings on the same HEAD. |
| NX106 catalogue scratch assertion | 1 | Shared temporary-directory snapshot changes. Fixed 3-trial matrix: BASE 2 pass/1 fail, candidate 2 pass/1 fail; job-local temporary storage passes. |
| NX83 fixture lifetime | 3 | Same delayed-build/startup/interruption assertions. |
| JS inventory consumer | 1 | Same version:1 baseline acceptance false. |
| I1a restart fixture | 1 | `ENOENT` creating `/work/i1a-restart-*`. |
| I1e internal fixture | 1 | Missing `/proc/self/task/*/children`. |
| NX140 sequence fuzz | 3 | Same resource-baseline/child-RSS-ceiling assertions. |

All exact failing names and evidence files are in `selection-results.json`.
Base replays used unchanged tests on the detached tree. An additional BASE-only
negative migration control timed out at 115 s; it is retained in
`base-selected-history.tap` and excluded from the 26 matched failures.

**One native-process observation remains unreproduced:** the first server batch
aborted `server/test/fix_r1.test.js` in native Node/V8 code with
`Check failed: end > addr.`. This is retained in its actual failing summary and
is **not claimed as an identical BASE failure**. A predeclared three-pair replay
through the same selector runner passes all 14 tests on both trees in every
trial. One extra isolated BASE replay also passes 14/14. Repeating the complete
80-file BASE group passes 394 tests with only the known I1a path failure; the
native abort does not recur. `native-comparison.json` and `base-server-0.log`
record these limits. No new/changed test fails, and no repair outside WRITE_SET
was made for this unrelated server fixture.

GO applies to the completed NX279 ownership/resource contract. The original
selector cap, inherited skips/failures and unreproduced native abort are retained
for the laptop's Linux rerun. There is no hardware/render-look approval claim.

## Scope and delivery

WRITE_SET is limited to this report, `js/gfx/finalpass.js`, and
`tests/gfx_nx279_final_lut_ownership.test.mjs`. `lut.js`, caller code, engine files,
localized baselines, generated data, Activities, Board API v1, fishing/kite,
default flags and authored look remain unchanged. No installs, push, release,
deployment, service restart or child agents. The temporary detached base tree
was clean at the pinned SHA and removed after comparisons (exit 0). Final
self-review and commit metadata are recorded in OUT/self_review.md and
OUT/commit.txt. Runtime and test source froze at 14:28:50 UTC and 14:27:45 UTC,
well before the T+90 feature stop; only validation/reporting followed.

## NX279 (2026-11-12)

Ownership follows resource creation, rather than the identity of the currently
bound driver. A replacement must validate before releasing the current resource.
The engine shares its default quad geometry, so a pass that releases geometry
needs its own byte-identical copy to leave other live passes intact.

STATUS: GO
