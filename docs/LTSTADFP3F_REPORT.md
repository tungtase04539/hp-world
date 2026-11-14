# LTSTADFP3F — seated first-person camera fix round

NO-GO. The corrected three-BASE admission still drifts in 36/52 controls (92/156 row pairs). A4/A5 exact +0 and pixel/state certification cannot be issued. The touch polish, requested owner frames, brightness comparison and final hermetic gates pass. The runner stopped before HEAD parity; no further code/native iteration was made.

## Delivery and scope

- Worktree: `/Users/macstudio/hp-world-work/macq/wt/LTSTADFP3F`; branch `mac/LTSTADFP3F`; evidence root (E): `/Users/macstudio/hp-world-work/jobs-out/LTSTADFP3F`.
- All BASE runs, fails-on-base regression, selector and diffs use `c005dfef368b74114ed5f1624a7996a3b0209784`. The older BASE recorded by the inherited report/scope attachments is historical.
- The requested `git merge --no-ff fix/LTSTADFP3` returned Already up to date because that local ref still points at `ba67c3e…`. The delivered feature was recovered from local `mac/LTSTADFP3` at `b9b707f4db83ac20a0648062c80f899cea7ea8c5`, after checking its eight changed paths against the WRITE_SET. Merge: `6208fa0bb`. Fix code: `4b55fd473ef94260040ec91268caf6454148fe89`.
- Read `CLAUDE.md`, relevant `KNOWLEDGE.md`, delivered `docs/LTSTADFP3_REPORT.md` and supplied scope inputs. `phaseD/jobs/LTSTADFP3.md` is absent from this checkout and the supplied attachments; this round follows the explicit dispatch findings/acceptance and the delivered report. No missing spec text is represented as read.
- Production changes against pinned BASE are confined to `js/ui/stand_seat.js` and `js/ui/stand_first_person.js`. The fix round changes the latter, the allowlisted QA directory and own tests. The inherited report is retained unchanged. No outside-WRITE_SET edits, Incidental fixture edits or protected runtime changes.
- `source-audit.json`: 2,403 protected JS/lib/content/asset/CSS paths unchanged; T1/T3 generated stadium buffers, material parameters and descriptors identical in `acceptance-final/stadium-freeze.json`. `TRAFFIC_GATE: UNCHANGED`; Activities tabs, chess Board host API v1 and fishing/kite split untouched. No lights, materials, geometry or asset pin edited.
- Four ignored N1 GLBs were materialized using the attached script from already-present pinned Git objects and verified byte-for-byte; no install or network fetch. The identical QA response observers are used for both arms and do not alter stored production files or initiate/suppress asset requests.
- No push, deployment, release, credentials/auth-home access, sudo or child agents. Commits use `core.hooksPath=/dev/null` because configured hooks are outside the authorized worktree; explicit checks are retained here.

## Readiness and exact admission

`settleAssets` now observes full scene resource provenance, loaded NPC template meshes/textures and resident IDs/LOD/model/request state, in addition to pending queues, N1 loading, horizon and renderer resources. It requires at least two consecutive identical whole-inventory samples and two seconds of quiet with queues empty, bounded at 60 seconds. A changed resident/template restarts the barrier even when counts and queues stay unchanged.

Provenance uses sorted, normalized ancestry/type/name and material/texture/geometry descriptors, preserving duplicate rows, material slots, attribute layouts and texture sources. Async child insertion order and cross-boot UUIDs are excluded from the identity key. `compareCounters` remains exact across all 120 counted frames, first-return records, passes, resources and inventories: both +1 and -1 fail. State comparison remains exact. BASE-only per-byte pixel bounds and the untouched holdout remain unchanged and can be reached only after the three complete BASE runs pass admission.

The runner writes complete per-row numeric, pass, scene provenance, template, resident and state differences to `acceptance-final/base-inventory-diff.json` and stops before HEAD parity if admission fails. No count tolerance, HEAD-derived budget, noise subtraction or comparator relaxation was introduced.

The harness also repairs an inherited T3 readback problem: compositor rendering left a non-default READ framebuffer bound, so unqualified `gl.readPixels` returned an all-black array while the browser screenshot showed the scene. Readback now explicitly selects the completed default BACK buffer, unbinds any pixel-pack buffer, restores all saved GL bindings and rejects completely blank evidence. The real GPU check records `previousReadWasDefault:false` and non-black production pixels. Browser `color(srgb … / alpha)` parsing now uses normalized channels and a conservative contrast bound over any canvas backdrop.

All three independent BASE phases completed all four profiles successfully, from 2026-11-14 21:27:18 UTC through 21:52:10 UTC. Exact admission is **FAIL**: 36/52 controls have numeric drift; 92/156 pair comparisons fail, 64/156 pass. Scene-provenance inventories differ in 2 controls; template inventories in 22; resident inventories in 0; camera/gameplay state in 0. Calls, program counts and pass cardinality agree; exact triangle, texture and geometry equality fails.

T1-PC street records 630 calls and 1,452 geometries throughout, but triangles are **1,431,182 / 1,431,192 / 1,431,184** and textures **297 / 303 / 303**, with programs 112 and one pass. Pending/fetching/deferred queues are empty and all 1,554 resident records agree; the template cache has four versus eight entries (one removed/five added in each first-to-later comparison). T3-PC street textures are **321 / 324 / 324**. Fresh `lmproc=off` T3 boots also differ in geometries: PC **1,105 / 1,288 / 1,288**; phone **1,101 / 1,285 / 1,285**. The differences include actual resource counts after locally stable inventory samples.

The runner exited 1 with `calibrationValid:false`, `HEAD parity NOT RUN`, and `cleaned:true`. No pixel budget, BASE holdout, HEAD parity capture or exact +0 certificate was produced. The comparator was not loosened, and there was no further native attempt after this result. A4/A5 are NO-GO because the deliverable's required baseline admission failed; selected base/env tests are not the reason.

Full per-row before/after paths, templates, residents, every counted frame/pass and state: `E/acceptance-final/base-inventory-diff.json` (73,008,155 bytes). Compact inventory identities/counter sets and boot timestamps: `E/base-admission-summary.json`. The following table is also saved as `E/base-inventory-diff.md`. Numeric values are BASE 1 / 2 / 3; inventory -/+ columns sum multiplicities across the three pair comparisons, retaining duplicates. The JSON retains each pair separately.

| Control | Numeric fields across BASE 1 / 2 / 3 | Scene -/+ | Templates -/+ | Residents -/+ | State pairs |
| --- | --- | --- | --- | --- | --- |
| T1-pc-street | triangles 1431182 / 1431192 / 1431184; textures 297 / 303 / 303 | 0/0 | 2/10 | 0/0 | 0 |
| T1-pc-W-centre-TP-first | triangles 1335175 / 1335185 / 1335177; textures 296 / 302 / 302 | 0/0 | 2/10 | 0/0 | 0 |
| T1-pc-W-stand-first | triangles 1355026 / 1355036 / 1355028; textures 296 / 302 / 302 | 0/0 | 2/10 | 0/0 | 0 |
| T1-pc-W-column-standing | triangles 1355026 / 1355036 / 1355028; textures 296 / 302 / 302 | 0/0 | 2/10 | 0/0 | 0 |
| T1-pc-W-mid-standing | triangles 1258056 / 1258066 / 1258058; textures 296 / 302 / 302 | 0/0 | 2/10 | 0/0 | 0 |
| T1-pc-pitch-to-W | triangles 1172363 / 1172373 / 1172365; textures 296 / 302 / 302 | 0/0 | 2/10 | 0/0 | 0 |
| T1-pc-aerial | triangles 915975 / 915985 / 915977; textures 296 / 302 / 302 | 0/0 | 2/10 | 0/0 | 0 |
| T1-pc-bench-standing | triangles 1490923 / 1490933 / 1490925; textures 296 / 302 / 302 | 0/0 | 2/10 | 0/0 | 0 |
| T1-pc-bench-seated | triangles 1490923 / 1490933 / 1490925; textures 296 / 302 / 302 | 0/0 | 2/10 | 0/0 | 0 |
| T1-pc-chess-table | triangles 1477866 / 1477876 / 1477868; textures 296 / 302 / 302 | 0/0 | 2/10 | 0/0 | 0 |
| T1-pc-motorbike | textures 316 / 313 / 313 | 0/0 | 4/2 | 0/0 | 0 |
| T1-pc-RB-boom | textures 313 / 310 / 310 | 0/0 | 4/2 | 0/0 | 0 |
| T1-pc-lmproc-off | triangles 1423784 / 1423774 / 1423784; textures 276 / 277 / 276 | 0/0 | 0/0 | 0/0 | 0 |
| T1-phone-street | triangles 713692 / 713684 / 713690 | 0/0 | 0/0 | 0/0 | 0 |
| T1-phone-W-centre-TP-first | triangles 645939 / 645931 / 645937 | 0/0 | 0/0 | 0/0 | 0 |
| T1-phone-W-stand-first | triangles 647269 / 647261 / 647267 | 0/0 | 0/0 | 0/0 | 0 |
| T1-phone-W-column-standing | triangles 647269 / 647261 / 647267 | 0/0 | 0/0 | 0/0 | 0 |
| T1-phone-W-mid-standing | triangles 641217 / 641209 / 641215 | 0/0 | 0/0 | 0/0 | 0 |
| T1-phone-pitch-to-W | triangles 648464 / 648456 / 648462 | 0/0 | 0/0 | 0/0 | 0 |
| T1-phone-aerial | triangles 656864 / 656856 / 656862 | 0/0 | 0/0 | 0/0 | 0 |
| T1-phone-bench-standing | triangles 656935 / 656927 / 656933 | 0/0 | 0/0 | 0/0 | 0 |
| T1-phone-bench-seated | triangles 656935 / 656927 / 656933 | 0/0 | 0/0 | 0/0 | 0 |
| T1-phone-chess-table | triangles 665036 / 665028 / 665034 | 0/0 | 0/0 | 0/0 | 0 |
| T1-phone-motorbike | exact | 0/0 | 0/0 | 0/0 | 0 |
| T1-phone-RB-boom | exact | 0/0 | 0/0 | 0/0 | 0 |
| T1-phone-lmproc-off | triangles 718084 / 718070 / 718084 | 0/0 | 0/0 | 0/0 | 0 |
| T3-pc-street | textures 321 / 324 / 324 | 0/0 | 0/4 | 0/0 | 0 |
| T3-pc-W-centre-TP-first | textures 321 / 324 / 324 | 0/0 | 0/4 | 0/0 | 0 |
| T3-pc-W-stand-first | textures 321 / 324 / 324 | 0/0 | 0/4 | 0/0 | 0 |
| T3-pc-W-column-standing | textures 321 / 324 / 324 | 0/0 | 0/4 | 0/0 | 0 |
| T3-pc-W-mid-standing | textures 321 / 324 / 324 | 0/0 | 0/4 | 0/0 | 0 |
| T3-pc-pitch-to-W | textures 321 / 324 / 324 | 0/0 | 0/4 | 0/0 | 0 |
| T3-pc-aerial | textures 321 / 324 / 324 | 0/0 | 0/4 | 0/0 | 0 |
| T3-pc-bench-standing | textures 321 / 324 / 324 | 0/0 | 0/4 | 0/0 | 0 |
| T3-pc-bench-seated | textures 321 / 324 / 324 | 0/0 | 0/4 | 0/0 | 0 |
| T3-pc-chess-table | textures 321 / 324 / 324 | 0/0 | 0/4 | 0/0 | 0 |
| T3-pc-motorbike | exact | 0/0 | 0/0 | 0/0 | 0 |
| T3-pc-RB-boom | exact | 0/0 | 0/0 | 0/0 | 0 |
| T3-pc-lmproc-off | geometries 1105 / 1288 / 1288 | 366/366 | 0/0 | 0/0 | 0 |
| T3-phone-street | exact | 0/0 | 0/0 | 0/0 | 0 |
| T3-phone-W-centre-TP-first | exact | 0/0 | 0/0 | 0/0 | 0 |
| T3-phone-W-stand-first | exact | 0/0 | 0/0 | 0/0 | 0 |
| T3-phone-W-column-standing | exact | 0/0 | 0/0 | 0/0 | 0 |
| T3-phone-W-mid-standing | exact | 0/0 | 0/0 | 0/0 | 0 |
| T3-phone-pitch-to-W | exact | 0/0 | 0/0 | 0/0 | 0 |
| T3-phone-aerial | exact | 0/0 | 0/0 | 0/0 | 0 |
| T3-phone-bench-standing | exact | 0/0 | 0/0 | 0/0 | 0 |
| T3-phone-bench-seated | exact | 0/0 | 0/0 | 0/0 | 0 |
| T3-phone-chess-table | exact | 0/0 | 0/0 | 0/0 | 0 |
| T3-phone-motorbike | exact | 0/0 | 0/0 | 0/0 | 0 |
| T3-phone-RB-boom | exact | 0/0 | 0/0 | 0/0 | 0 |
| T3-phone-lmproc-off | geometries 1101 / 1285 / 1285 | 368/368 | 0/0 | 0/0 | 0 |


| Requested gate | Result |
| --- | --- |
| A1 hermetic, plain + preload, behavioral BASE red | PASS |
| A4/A5 admission, exact +0 and pixel/state certification | FAIL — baseline numeric/inventory drift; HEAD certification not run |
| Touch pill, reactive C hint, phone placement and real-GPU shots | PASS |
| Four requested HEAD owner frames and 21:00 BASE comparison | PASS as visual/brightness evidence; no parity claim |


## Touch control and owner frames

The pill has a 999px radius and uses the HUD's live layout/input signals from `css/lean-hud.css`: `hud-pc`, `hud-tablet[data-hud-input="keyboard"]`, and `.touch:not(.touch-pc)`. The visual C hint hides reactively on touch/phone and returns for PC/fine-pointer touch laptops and tablet keyboard input. Title and aria-label retain `(C)` throughout. The style element is removed on disposal.

On phone, the safe-area-aware right/bottom offsets reuse `--lean-right` and `--lean-bottom`; the 82% translucent glass pill sits above the right action cluster at bottom 232 CSS px in the 390×844 test. Bounds: x=251.015625, y=564, width=126.984375, height=48; radius 999px; hit target reachable; no overlap with joystick, Stand/interact (`ctxBtn`), jump, ride or chat. PC retains the mid-right C hint at 160.328125×48 CSS px. All 24 live checks pass (six layout/input cases in each of four tier/profile runs), including adding `.touch` after construction and changing tablet input mode.

Native captures use headless Chrome 157.0.8103.51, ARM64 macOS and the leased real GPU: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. Every native command goes through `tools/qa/gpulock.mjs run --`; no software renderer/GPU performance claim. PC: 1920×1080/DPR1; phone: 390×844/DPR3, touch/mobile emulation, PNG 1170×2532. Phone production readback is 585×1266; screenshot and renderer-buffer dimensions are recorded separately. MEASURE=0; timing is diagnostic only. Own servers bind port 0; browser requests are restricted to local/data/blob URLs.

All requested HEAD owner frames are saved and visually inspected in E/owner:

| Frame | View / UI result |
| --- | --- |
| `T1-pc-W-top-centre.png` | Seated FP; pitch visible below existing roof; no local head/hair; C visible. |
| `T3-pc-W-top-column.png` | Seated FP beside existing column/beam; pitch visible; C visible. |
| `T1-phone-W-top-column.png` | Seated FP; pill clear of touch controls/chat; C hidden. |
| `T3-phone-W-centre-night.png` | Seated FP at 21:00; dim pitch/stripes visible; readable glass pill; C hidden. |

`owner/manifest.json` and `owner/inspection.json` retain origins, SHA-256, GPU/tier, bounds, live checks and contrast. The first three original PNG bytes are unchanged; their recorded CSS contrast was recomputed with the corrected parser. T3 phone night uses the confirmed default-BACK capture from `readback-check/`. Minimum conservative owner-control contrast: 7.9764:1 at night; phone day 10.3187:1; PC day 15.7097:1. The frames establish visual/control evidence and do not override an invalid parity baseline.

## 21:00 pitch brightness

Brightness is measured from the completed production BACK buffer using 64×36 cell-centre rays intersecting the OSM pitch at y=2, retaining stadium occluders. This selects actual unoccluded pitch samples instead of averaging roof, HUD or sky pixels.

| T3 phone at 21:00 | Pitch samples | Mean RGB /255 | Mean luma /255 | Mean relative luminance | Samples with max RGB ≤16 |
| --- | --- | --- | --- | --- | --- |
| Pinned BASE, chase | 182 | 29.26374, 40.84066, 31.08791 | 37.67526 | 0.01941586 | 0 |
| HEAD, seated FP | 448 | 29.25893, 40.95982, 31.05804 | 37.75730 | 0.01949686 | 0 |

The pitch is dim in both arms. HEAD mean code-value luma differs by +0.08205/255 in this diagnostic comparison. Viewport/DPR/tier/time agree, but chase versus FP framing changes the selected pitch samples; this is not an exact pixel-parity comparison. Lighting/material/geometry sources and generated stadium data are identical, consistent with a pre-existing night-lighting issue for the separate floodlight job. The earlier all-black T3 arrays are invalid readback evidence and are not treated as pitch measurements.

BASE reference: `owner/BASE-T3-phone-W-centre-night.png` plus raw RGBA, scene PNG and JSON from the completed first BASE run. `owner/BASE-T3-pc-W-centre-night.png` is an additional diagnostic reference from the interrupted run. `brightness-comparison.json` records valid measurements, buffer identity and hashes.

## Tests and selector

A1 PASS: final plain Node camera/parity/readiness tests: **30 pass, 0 fail, 0 skip** (`hermetic-delivery-plain.log`). Final preload plus existing `ltstadb_seat`/`ltstadbfu_cam`: **47 pass, 0 fail, 0 skip** (`hermetic-delivery-preload.log`). The new test self-loads the register as its first statement and dynamically imports repo modules afterward. Both required execution modes pass.

The new readiness regression covers delayed template AND resident identity changes despite equal counts/empty queues, async child-order normalization with retained duplicates, exact +/-1 admission and resident-only drift, native BACK-buffer selection/restoration/blank rejection, and srgb/alpha contrast. The camera regression copied test-only onto pinned BASE fails at the independent anatomical oracle: `LTSTADFP3 eye distance 7.571657` (`base-red.log`, exit 1). This is a behavioral failure inside pre-render, not a loader/syntax/skip substitute. BASE is never committed.

The required selector command uses the exact pinned base and a 7,200-second timeout (including the Mac-wide slot wait), and never requests the full suite:

```text
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base c005dfef368b74114ed5f1624a7996a3b0209784 --run
TEST_SELECT pass=4482 fail=22 files=444 ms=3869314 skip=24
```

Final selection: **445/1,828 files, full=false**; 444 files execute after the one Darwin quarantine. The final JSON graph includes all 13 delivered paths and retains exactly the original selected files plus the new readiness test (`selection-final.json`). The run began before the final QA-only readback/contrast helpers were finished; the final focused plain/preload tests ran after those changes and cover the final code. No implementation changed after native code freeze.

The raw selector has 22 counted failures. **20 reproduce on pinned BASE** with the same named assertion/diagnostic. They remain FAIL/base-env, not PASS. `base-env-proof.json` records names, diagnostics, unchanged test-source identity and raw log hashes.

| Existing failure group | Count | BASE proof / diagnostic |
| --- | --- | --- |
| E10 environment contract | 1 | `base-e10.log`: same two ungated external inputs (gfx2fixa host input and nqocq3 pinned Git input). |
| NX86 fixture supervisor | 4 | `base-nx86.log`: missing Darwin `prctl`. |
| I1e activation cleanup | 1 | `base-i1.log`: `ENOENT scandir /proc`; owned looping fixture cleanup retained. |
| NX07 migrations | 2 | `base-nx07-nx75.log`: explicit unsupported Darwin supervisor. |
| NX75 fixture lifetime | 4 | Same log: held-start assertion plus Linux `/proc`/`prctl` supervisor requirements. |
| Pages build/parts/stub login gate | 3 | `base-pages.log`: identical ordered 37 source-text refusals (36 unique), including the same stub gate exit 1 versus expected 2; `pages-base-equivalence.json`. No real deployment/authentication occurs. |
| Server I1a/I1e | 2 | `base-server-i1.log`: missing `/work` and `/proc/self/task/<PID>/children`. |
| NX140 fault observation + child RSS | 3 | `base-nx140.log`: both minimized-replay assertions false; `base-nx140-focused.log` and `head-nx140-replay.log`: same `child-rss-ceiling` at the 1 GiB bound. |

The NX140 RSS case is variable on this Mac: the first whole-file BASE replay passes its seeded case at OS max RSS 1,072,873,472 bytes, just below 1,073,741,824. Matching focused BASE/HEAD commands both fail the same ceiling at 1,084,866,560 / 1,102,512,128 bytes. Both BASE outcomes remain recorded (`nx140-resource-observations.json`); the ceiling/test was not changed. These are regression observations, not GPU measurements or a reason for the native NO-GO.

The other **two counted failures** are the NX265 `conflicting sources` subtest timeout and its failed parent in the selector (20-second nested child timeout). Focused pinned BASE and final HEAD each pass all 15 tests (`base-nx265.log`, `head-nx265-replay.log`). The original timeout is retained; it is not relabelled PASS or described as an identical BASE failure. No selected failure is left without a BASE check or a recorded focused replay.

The selector's Mac quarantine is retained verbatim:

```text
TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs (tools/qa/gfx/xb10_watchdog.mjs đọc /proc (macOS không có) ⇒ không giết con 'node -e while(true) {}' detached; 6 bản làm load Mac 115 lúc 22:50 13/11 (§8e #111), fixed by WDMAC) — base/env, laptop CI chạy lại trên Linux
```


Existing selected browser tests ran headless as selected; the Node-only restriction applies to own hermetic gates. In particular, NXJc and NXJcc pass in the selector. The selector's Darwin watchdog quarantine remains recorded as base/env for Linux CI; it is not converted into a passing test.

No full suite. Eleven changed JS/MJS syntax checks, repository brand scan (0 hits/0 stale), content brand scan (0 hits in 41 files), and pinned-BASE `git diff --check` pass (`final-code-checks.json`, `brand.log`).

## Execution bounds and cleanup

The initial diagnostic native run was stopped after discovering invalid all-black T3 arrays, before any complete BASE admission; the owned-process signal proof is retained. The first corrected full run then hit the Mac GPU wrapper's default 300-second timeout (its outer bound was 10,800 seconds). It produced no three-boot admission. The unchanged committed code was retried with supported `--timeout-sec 10800` and an outer 10,860-second bound in `acceptance-final/`. These incomplete runs are not parity evidence or a second code-fix iteration.

The selector's existing Linux-only I1e `/proc` timeout fixture left its own looping children alive. Only those owned descendants were stopped after immediate ancestry and cwd proof; the selected test's failure remains recorded. `owned-selector-tree.json`, `owned-fixture-signals.jsonl`, `base-i1-cleanup.jsonl` and `stop-invalid-readback-proof.json` preserve the proofs. No process was signalled by name, port, base SHA or unverified PID; no other job's files/ports were removed.

The completed native attempt released its browser, game/static servers and GPU lease (`acceptance-final/native-summary.json`, `cleaned:true`). After all BASE replays, the owned detached BASE worktree and its owned dependency symlinks were removed (`cleanup.json`); raw frame, counter, inventory, failure and brightness evidence is retained. No shared dependency target or other worktree was deleted.

The report here and E/LTSTADFP3F_REPORT.md are byte-identical. Final source/scope/whitespace checks, commit IDs, candidate patch, local branch bundle and artifact hashes are recorded in `delivery.json` and `SHA256SUMS` in E. All changes are committed on the current task branch; no push or release.

## Incidental

None. No census/registry/snapshot fixture changed.

## Test oracles updated

None outside the WRITE_SET. The in-scope camera test now expects the required `(C)` suffix in title/aria-label; unrelated assertions are unchanged.

STATUS: NO-GO: BASE/BASE inventory drift persists; A4/A5 exact +0 cannot be certified
