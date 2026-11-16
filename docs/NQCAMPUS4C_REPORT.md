# NQCAMPUS4C — eye-level campus details

The signs, numbered door plates, yard props, Y5 fittings and night accents are complete as an internal draft for owner review. The delivered campus has **7,180 triangles at T1 (+484)** and **10,392 at T3 (+1,232)** versus pinned BASE, with **six material/draw groups**. The owner package contains eleven game-rendered JPEG sheets. Release still requires the owner's approval under APPROACH; this job performs no push, deployment, release or asset repin.

## Base, inputs and implementation boundary

- Worktree/branch: `/Users/macstudio/hp-world-work/macq/wt/NQCAMPUS4C`, `mac/NQCAMPUS4C`. Evidence E: `/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS4C`.
- Pinned BASE is `ac3306670e2030e52d5383dc571fad8dd8ba0525`, including merged 4AF. The stale local `noibo` reference was never a diff target. Base controls use a scoped archive in E and a detached, read-only comparison checkout at `E/base-check`.
- Read CLAUDE.md, relevant KNOWLEDGE §5b, supplied APPROACH (including superseding §10b), B2 feedback, 4AF report/cameras/framing/walk, plan/facts/photo links, TEXT_RULE and LOGO_PERMISSION. All thirteen supplied owner photographs were opened. No drone, satellite or separate event-reference image is used. Original photographs govern colour; cleaned images establish approximate form.
- `E/survey_4c.json` was frozen before implementation. SHA256: `2bc9eb87ec18e830733f53287670de94b5abee85d8059a8c0864f7088e3a5680`. Each item names its photo, pixel box, measured size/colour estimate and runtime plan anchor. All new world positions derive from runtime plan polygons/faces/bays/points; no surveyed world coordinates were typed into shipped code.
- All new runtime work is in `js/lm/thptnq_detail.js`. The campus and materials files have exactly one import and one hook each, before mesh finishing and the final clipped restore respectively. `scope-check.json` verifies those exact two-line differences and the one-row manifest difference. The atlas painter balances save/restore, never clips, handles undefined Proxy `measureText` results, and does not import material exports at module top level.
- Native boot exposed a metadata-pass bug: the worker disables geometry methods, leaving no atlas buffer. The final code guards that buffer before changing its render band; the new regression executes this actual no-geometry pass. Native worker boot now succeeds. The detail import graph is acyclic (`import-graph.json`).
- Registry/material keys, thptnq.js's byte-pinned street prefix, NQ_PLAN/generators/data, roofs/eaves, G1/C1/C2/D6 boards and stage, arcade structure, window material, W1–W3 relief, event code and ASSETS_SHA remain unchanged. D1's awning cassette cuts only a shallow slot in the blank stucco band between window rows, inside its existing envelope; it does not alter footprints, roof, heights, window material or collision envelope.

## Tasks 0–6: delivered counts and placement

| Task | Delivered result |
|---|---|
| 0 Survey | Frozen per-item photo/pixel/size/colour/anchor survey and hash above. |
| 1 Signs | Twenty paired vi/en entries. Static JSON import → `contentTable` → `contentText` → `drawUiText`, with `uiPlain` for measuring and `uiSlice` for the two name lines. Nine generic/name/A2 labels, ten numbered plates and two WC labels. The official name is on the **street side of G2**, 26 mm clear of its street wall, with reading direction reversed with the host basis. Generic signs follow the actual D2/D4 faces when translated/rotated; the regression exercises both changes. G1's board and D6's stage board are outside this job. One Pages include ships the table. Immediate task-1 plans for phocang/default both had errors=[]; no string triggered the generic-sign checker, so there is no checker referral. |
| 2 Room plates | D7 ground **10–15**, increasing east, with the S2 stair bay omitted; **22 above 11**, **21 immediately east of S2**, **19 above 14**. J1 upper **23**. D8 **A2** is on bay two from the east. Plates stand 6 mm in front of the door skins and face supported verandas/decks. Room **27** is skipped because PC25 places it on D6's interior corridor. |
| 3 Yard | **Two** basketball posts/boards/rims, **two braces each**; T1 braces face the court. **Two** badminton nets/**four** posts. Existing **U1–U4** receive round 0.56 m discs at .086, **3 mm above** their existing square covers, extending each original feature rather than duplicating IDs. Z1 has one blank board and **two** planters. T7 has **30/10** blank wish cards and **20/8** bulbs at T3/T1, plus static cheap wire cards. Existing R1 drum and stairs are retained once. |
| 4 Y5 / lane | Green scalloped folding canopy (**20/6 folds**, T3/T1), mosaic platform at .38 with **two .15 m steps**, one tree box, stainless **2.8 m** sink trough, one WC **fitting** with two east-facing door skins/signs, and two stowed sliding gates (Y5 and north D7–D3 lane). WC adds no footprint/buildingInfo entry. Its walls and the tree box have narrow physical solids; the tree box sits at the outer platform edge, clear of both door approaches. New regression samples both approaches as well as the existing doors. D9 and its ≤1:6 ramp/route are unchanged. |
| 5 D1 street | Blue roller cassettes/folded fabric are **retracted**: nine at T3, two at T1. Front face is 65 mm inward of the surveyed north face and inside the actual lot. Shallow pockets prevent the lot clamp from flattening the fabric onto the wall. The extended awning seen in references is deliberately omitted because it would occupy the sidewalk. One 0.75 m-radius umbrella is retained **inside** the lot at D1's east entrance, supported by N136; no street umbrellas are added. |
| 6 Night | Existing Q1–Q3 poles/heads stay in place. **Three** pale atlas shells stand **5 mm** outside the old heads; T3 also gets three small atlas pool discs. T7 bulbs and pale cells use the existing night atlas/day-night switch. No new material, texture allocation, dynamic light, callback or per-frame loop is added. The same-camera 19:30 sheet shows a modest increase in light accents; this is not a claim of broad night relighting or quiet-host FPS certification. |

All twenty new sign entries are listed below; numbers/A2 are paired identically in both languages.

| Key | Vietnamese | English |
|---|---|---|
| `name` | TRƯỜNG TRUNG HỌC PHỔ THÔNG NGÔ QUYỀN | NGO QUYEN UPPER SECONDARY SCHOOL |
| `guard` | Phòng bảo vệ | Security office |
| `reception` | Phòng tiếp dân | Reception office |
| `hall` | Hội trường | Assembly hall |
| `gym` | Nhà thể chất | Gymnasium |
| `meeting` | Phòng họp | Meeting room |
| `office` | Văn phòng | Office |
| `wcMale` | WC Nam | Men's WC |
| `wcFemale` | WC Nữ | Women's WC |
| `room10` | 10 | 10 |
| `room11` | 11 | 11 |
| `room12` | 12 | 12 |
| `room13` | 13 | 13 |
| `room14` | 14 | 14 |
| `room15` | 15 | 15 |
| `room19` | 19 | 19 |
| `room21` | 21 | 21 |
| `room22` | 22 | 22 |
| `room23` | 23 | 23 |
| `a2` | A2 | A2 |

No slogans, anniversaries, donors, commercial brands, people, phone numbers, websites, ministry line or school logo are added. The byte-pinned pre-existing street lettering and 4AF/event boards are outside this change; all **new** campus lettering comes from the registered table above.

## Atlas and LOD contract

`DETAIL_CELLS` is the single exported paint/sampling table; its exact copy is `E/atlas_cells.json`. All **34** cells lie wholly in the unused **middle** page, canvas y **1.01 W through 1.97 W**. The top page, bottom door/tile/archivolt cells and .89–1.0 bottom-page swatch band receive no 4C paint. Canvas dimensions remain W×3W (W=1024/512 at T3/T1).

The cells used are:

- Text: `name`, `guard`, `reception`, `hall`, `gym`, `meeting`, `office`, `wcMale`, `wcFemale`, `room10`, `room11`, `room12`, `room13`, `room14`, `room15`, `room19`, `room21`, `room22`, `room23`, `a2`.
- Props: `basket`, `manhole`, `net`, `globe`, `paper`, `fabric`, `scallop`, `mosaic`, `steel`, `blank`, `pool`, `ironGate`, `door`, `blueFold`.

To keep six draw groups while making the plates near/farHide, the **existing atlas bucket** keeps its stable range key `sign_thptnq|core` but flushes with `bk='near'`. Its farHide origin is the runtime Y1 centre, radius **240 m**. This also hides the earlier atlas-owned campus faces at that distance; 4M must recheck distant appearance after 4B's atlas work. The bulk core/material buckets and six-call registry contract are retained.

## Acceptance and measurements

Hardware context for native rows: `__hp.gpu = ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. Each JSON row records `__hp.tier`; all GPU/browser work uses the shared GPU lease and native Metal, without SwiftShader/D3D11 claims. CPU geometry/ledger checks are identified as CPU measurements and cross-checked against six installed native campus meshes.

| Tier | BASE → delivered campus | Private share | Campus limit / calls | Complete LM ledger incl. queued flames | Global cap / headroom |
|---|---:|---:|---:|---:|---:|
| T1 | 6,696 → **7,180** | **+484 ≤ 500** | **7,180 ≤ 8,900**, registry 9,000 / **6** | 139,195 + 562 = **139,757** | 142,000 / **2,243** |
| T3 | 9,160 → **10,392** | **+1,232 ≤ 4,000** | **10,392 ≤ 25,000** / **6** | 309,245 + 1,056 = **310,301** | 340,000 / **29,699** |

Exact count pins were re-measured for this independent 4C tree; they will conflict with 4B and must be re-measured again at merge. No registry row or global limit was increased. Winding correction of T1 braces removed two triangles through mesh finishing; final pins include that measured reduction.

| Gate | Result / evidence |
|---|---|
| A1 frozen massing | Footprints, building records/heights, existing doors, stairs and elements equal BASE byte-for-byte after serialization: `layout-base-comparison.json`. Added local solids 179→188, colliders 1→8, surfaces 85→87; no new building footprint. Installed colliders including fourteen trees become 15→22. |
| A1 sightline | Full-world G1→clock rays from central and both arch eye points: **[0,0,0] hits at T1 and T3**; scene includes trees and event props. `native/rays_T*.json`, `final-live-routes.log`. |
| A1 geometry | T0/T1/T2/T3 **7,180 / 7,180 / 10,343 / 10,392**, six groups, zero nonfinite values, bad normals, degenerates, duplicate triangles, outside-lot triangles or coplanar overlaps. `audit_T*.json`, focused geometry tests and the new regression. |
| A1 ground/street | Ground error **0.022457%** of lot at T0/T1, **0.022659%** at T2/T3, below **0.05%**. Actual renderer supplies **65** nearby road/sidewalk triangles; independent final T1/T3 audits find **zero overlap hits** (`native/street-audit-T*.json`). |
| A1 routes / doors | All **11** production-input walks and **nine** negative barrier attempts pass at both T1/T3. CPU route minimum clearance **.453503 m**, maximum supported rise **.189167 m**. Existing doors and both new WC door approaches stay clear of added solids/posts. D9's route and ramp remain intact. `native/walk_T*.json`, `native/negative-live.json`, new regression. |
| A2 text | Content i18n CI exits 0: 167 inherited findings, new table clean. JS i18n CI exits 0: **9,036** strict findings, identical finding fingerprints to BASE (owner-file census 1050→1051). Brand grep **0 hits**. TEXT_RULE fixed set for all three changed JS files has **errors=[]**. `i18n-comparison.json`, `text-fixed-set.json`, CI logs. No allowlist/checker was changed. |
| A3 textures | **0 byte delta** at both tiers, under +1 MiB/+2 MiB. Paired native T1 boot snapshots are **215,906,773.33 bytes**; paired T3 N037 snapshots are **703,549,226.67 bytes**. Different poses include different existing world textures, so absolute cross-pose values are not compared. `native/final-probe.json`, `native/result.json`. |
| A3 frame time | N037 day/night medians were about **16.7 ms** at both recorded tiers on this shared Mac. Frame time is reported only, not gated. `native/result.json` retains raw frame samples and tier/GPU. The decoded final same-camera night JPEG ROI mean rose about **47.40→47.74**; the earlier raw-back-buffer read was cleared and is explicitly not used as a brightness measurement. |
| A4 focused | New detail regression passes plain and preloaded at T1/T3; it fails on pinned BASE for missing plates, props/fitting, painter and plan anchoring. Campus 4A/4AF/access/geometry plus all three budget pins: **31/31** in each mode. Broader 4AF set and inherited failures are recorded below. |
| A4 build / diagnostics | Both phocang and default `planBuild` have **errors=[]**; local build outputs include `content/lm/thptnq_signs.json` with identical content. **4,454 files** in each plan. `waterbfs` passes all waterways. `diag` and `tour` have the same normalized unique offline 404 diagnostics on BASE and candidate; both diagnostic runs retain exit 1, with zero gameplay/traffic invariant failures in diag. Tour creates 27 frames; the NQ frame was opened. No deploy occurred. |
| A5 scope | Only WRITE_SET files plus the explicitly allowed old collider test oracle change below. `scope-check.json`. No incidental census fixture edit was needed. |

## Tests and selected regressions

| Command / set | Final result | Evidence |
|---|---|---|
| New `tests/nqcampus4c_detail.test.mjs`, plain Node | 2/2 tier parents; 7/7 inner assertions at each T1/T3 | `detail-plain-final.log` |
| Same new regression with register preload | Pass at both tiers, also in the focused preloaded set | `focused-preload-final.log` |
| New regression against pinned BASE | Fails both tiers for missing actual detail geometry/atlas/anchors, after successful fixture setup | `detail-base-final.log` |
| Focused campus 4A/4AF/access/geometry + three pins, plain / preload | 31/31 each, zero failures/cancellations/skips | `focused-plain-final.log`, `focused-preload-final.log` |
| Broader 4AF set, plain | 825 tests: 812 pass, 1 fail, 2 cancelled, 10 skip; all three non-green cases match BASE | `a6-plain-final.log` |
| Broader 4AF set, preload | Same 825 / 812 / 1 / 2 / 10; own pins and detail tests pass | `a6-preload-final.log` |
| Manifest new subtraction rows + unchanged CIFIX116/rgclean3dfu | 35/35 pass | `manifest-final.log` |
| T0–T3 CPU geometry/integrity, final WC placement | All four geometry audits pass; six groups each | `audit-all-tiers-final.log`, `audit_T*.json` |
| Final native T1/T3 production walk / negative / full-world ray | 11 routes, 9 barriers, 3 clear rays per tier | `final-live-routes.log`, `native/walk_T*.json`, `native/negative-live.json` |
| `check_i18n_content --ci`, `check_i18n_js --ci`, `ci_brand_grep`, TEXT_RULE fixed set | All exit 0; no new finding / 0 brands / errors=[] | CI logs, `i18n-comparison.json`, `text-fixed-set.json` |
| `planBuild` + local `buildPages`, phocang / default | errors=[], 4454 files, shipped sign table matches; source `73e8da254` | `pages-final.log`, `pages-final.json` |
| `tools/waterbfs.mjs` | Pass, five reachable waterways | `water.log` |
| Native `tools/diag.mjs` / `tools/tour.mjs` | Exit 1 on both candidate/BASE for identical unique offline 404 diagnostics; no diag gameplay/traffic invariant failure | `diagnostic-comparison.json`, `diag-*.log`, `tour-*.log` |
| Required BASE selector / final-detail selector | See exact completed footer lines below; non-green files classified against BASE | `test-select-final.log`, `test-select-brace-final.log` |

The broader 4AF command covers `tests/nqcampus*.test.mjs`, `tests/nq/*.test.mjs`, `tests/schoolpack/*.test.mjs`, the two global-budget tests and `tests/pages/build_pages.test.mjs`, both plain and with `--import ./tests/net/register.mjs`. It uses official `--test-force-exit` so inherited /proc child fixtures cannot hold a completed test process open. New root test `tests/nqcampus4c_detail.test.mjs` self-loads the register as its **first statement**, then dynamically imports repository modules.

Required selector: `timeout 9000 node E/test_select_force_exit.mjs --base ac3306670e2030e52d5383dc571fad8dd8ba0525 --run`. The E-only wrapper imports the supplied `/Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs` and adds only official Node `--test-force-exit` to test children; selection/assertions are unchanged. It selected **542/1907**, **full=no**. The final-detail supplement uses `--files js/lm/thptnq_detail.js,tests/nqcampus4c_detail.test.mjs` and selected **482/1907**, **full=no**. Both commands have 9,000-second outer timeouts; `TEST_SELECT_WAIT 2` acquired Mac-wide slots. Existing selected browser tests run headless under the host's GPU lease. The full suite was never run; `SELECTOR_FULL_SKIPPED` is not applicable because neither selection was FULL.

```text
test-select-final.log
TEST_SELECT_INFO base=ac3306670e2030e52d5383dc571fad8dd8ba0525 changed=13 selected=542/1907 full=no graph_ms=617 parsed=5429 reparsed=6
TEST_SELECT pass=5198 fail=18 files=541 ms=3577684 skip=21
TEST_SELECT_FAILED server/test/i1a_economy.test.js
TEST_SELECT_FAILED server/test/i1e_internal.test.js
TEST_SELECT_FAILED server/test/nx140_gateway_seq_fuzz.test.js
TEST_SELECT_FAILED tests/nx86_mackit_negative_fixture.test.mjs
TEST_SELECT_FAILED tests/pages/build_pages.test.mjs
TEST_SELECT_FAILED tests/pages/rgclean3g_slice.test.mjs
TEST_SELECT_FAILED tests/v2/i1e_activation.test.mjs
TEST_SELECT_FAILED tests/v2/nx07_migration_scope.test.mjs
TEST_SELECT_FAILED tests/v2/nx75_migration_fixture_lifetime.test.mjs

test-select-brace-final.log
TEST_SELECT_INFO base=files changed=2 selected=482/1907 full=no graph_ms=756 parsed=5429 reparsed=2
TEST_SELECT pass=4520 fail=17 files=481 ms=3390880 skip=20
TEST_SELECT_FAILED server/test/i1a_economy.test.js
TEST_SELECT_FAILED server/test/i1e_internal.test.js
TEST_SELECT_FAILED server/test/nx140_gateway_seq_fuzz.test.js
TEST_SELECT_FAILED tests/nx86_mackit_negative_fixture.test.mjs
TEST_SELECT_FAILED tests/pages/build_pages.test.mjs
TEST_SELECT_FAILED tests/pages/rgclean3g_slice.test.mjs
TEST_SELECT_FAILED tests/v2/i1e_activation.test.mjs
TEST_SELECT_FAILED tests/v2/nx07_migration_scope.test.mjs
TEST_SELECT_FAILED tests/v2/nx75_migration_fixture_lifetime.test.mjs
```

The initial direct selector attempt in `test-select.log` stopped after inherited /proc fixture leakage. The owned-stop proof checks both ancestry and scoped cwd before each signal (`selector-stop-owned-proof.json`); no unrelated process was signalled. Its interrupted partial log is not presented as a completed selector run. The completed wrapper runs above supersede it.

All non-green inherited cases below were run on the proper detached pinned BASE checkout on this same Mac. They do not change the deliverable verdict under the supplied MAC TEST RULE. No failing inherited assertion is edited. NX140 BASE control reuses the preinstalled server dependencies through an E-only symlink; its first dependency-incomplete control is retained separately and is not used for the verdict.

| File / cases | Candidate symptom and BASE reproduction | Classification / evidence |
|---|---|---|
| `tests/nx86_mackit_negative_fixture.test.mjs:8,34` (four cases) | Linux `prctl`/supervisor consumer failures are the same on BASE | base/env; `nx86-base-final.log` |
| `tests/v2/i1e_activation.test.mjs:153` | Detached-grandchild / Linux process cleanup failure, same on BASE | base/env; `a6-base-env.log` |
| `tests/v2/nx07_migration_scope.test.mjs:12,17` | Linux supervisor host rejection, reproduced on BASE; its unrelated third negative case passes after linking the preinstalled server dependencies | base/env; `migration-base-final.log` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs:32,88,107,207` | Startup cancellation and Linux owner/prctl fixture failures, same four on BASE | base/env; `migration-base-final.log` |
| `tests/pages/build_pages.test.mjs:175` | Existing `D_portrait_man_ga.webp` byte oracle: actual 10650 versus expected 42648, identical on BASE | base/env; `a6-base-env.log` |
| `tests/pages/rgclean3g_slice.test.mjs:193,243` | Both cancelled with “Promise resolution is still pending but the event loop has already resolved”, identical on BASE | base/env; `rgclean3g-base-env.log` |
| `tests/nq/nqname_identity.test.mjs:151,176` (broader 4AF run) | Both pending-Promise cancellations reproduce on BASE | base/env; `a6-base-env.log` |
| `server/test/i1a_economy.test.js:50` | `mkdtemp /work/i1a-restart-XXXXXX` is absent on this Mac, identical on BASE | base/env; `server-i1-base-env.log` |
| `server/test/i1e_internal.test.js:24` | `/proc/self/task/<pid>/children` is absent on this Mac, identical on BASE | base/env; `server-i1-base-env.log` |
| `server/test/nx140_gateway_seq_fuzz.test.js:9,24,39` | Standalone candidate and dependency-complete BASE both fail the same three assertions: minimized-replay verification and `child-rss-ceiling` at `resource-baseline`; the selected run may expose only a subset under shared-host timing | base/env; `nx140-base-final.log`, `nx140-candidate-control.log`, `nx140-comparison.json` |
| `tests/fix2fu_watchdog.test.mjs` | Supplied selector's `TEST_SELECT_DARWIN_SKIP`: Linux `/proc` leakage prevention | base/env; exact skip line in both selector logs |

The selector's nonzero exit is retained, not described as an all-green suite. Laptop CI must rerun these inherited cases on Linux after merge.

The two selector runs overlapped the last WC tree-box clearance adjustment. After that adjustment, source `73e8da254` was checked again by the plain and preloaded detail regression, the preloaded 31-test set, T0–T3 CPU audits, native production walks/negative attempts/rays, owner captures and both Pages builds. That adjustment leaves triangle counts unchanged.

The first broad preloaded run caught the temporary two-triangle T1 pin mismatch after the brace winding fix. That was this job's mismatch, not base/env: all three exact pins were corrected to the final measurement, and the final focused/broad reruns are retained. No assertion was weakened to hide it.

## Owner sheets and visual check

`E/owner/` contains **eleven** JPEGs, all **1600 px wide**, with Vietnamese canvas captions and no SVG text. Seven primary sheets show **photo | T3 | T1**, at **13:30**; `B3c_dem.jpg` shows the same N037 pose at **19:30** before/after. Three supplementary sheets show basketball/braces, both gatehouse signs, and the east-facing WC. `B3c_tom_tat.txt` has **12 Vietnamese lines**. Every final sheet was opened and checked against its embedded photo or the labelled supplementary-view reference; hashes, dimensions and observations are in `visual-self-check.json`.

`cameras_4c.json` freezes at least four manual photo ties for every primary view, eye height **1.6 m** and position within **4 m** of the photo_links seed. Fits constrain position to 3.95 m. RMS is disclosed as a residual, not an aesthetic score:

| Photo | RMS px | Distance from seed m | Visual scope / limits |
|---|---:|---:|---|
| N035 | 5.27 | 3.949 | Court / hoops partly off-frame; supplementary basketball view. |
| N126 | 153.23 | 3.950 | Blank T7 cards and bulbs; simplified tree. |
| N057 | 78.91 | 3.950 | Y5 canopy/sink/gate; WC supplement. |
| N124 | 123.27 | 3.950 | D7 numbered doors; existing window skins await 4B. |
| N141 | 7.69 | 1.437 | Street-side G2 official name. |
| N146 | 4.36 | 1.693 | Retracted D1 blue cassettes inside lot. |
| N187 | 18.85 | 3.098 | Supplied W2 context; G1 signs in supplement. |
| N037 | 149.13 | 0.098 | 4AF frozen night pose reused; before/after at 19:30. |

N126/N124/N057 retain larger residuals because of simplified geometry/photo disagreement; they are not described as exact rectifications. N187 is the supplied **W2 fence/D4 context photo**, not a gatehouse close-up. Its caption discloses that mapping; the supplementary G1 sheet shows both generic signs from inside the lot. Basketball is outside/obscured near the edge of the frozen N035 view, so a separate court-side view proves board/braces at both tiers. WC's western end is supplemented from the east; the tree box is moved clear of both door approaches.

## Test oracles updated

| File:line | Before → after | Authority / retained guard |
|---|---|---|
| `tests/nq/nqflagfix.test.mjs:56` | Campus T1/T3 **6696/9160 → 7180/10392**; calls stays **6** | Task budget-pin instruction; exact final geometry, cloth tail assertions retained. |
| `tests/lm/nhaken2g_caps.test.mjs:25` | Complete T3/T1 ledger **309069/139273 → 310301/139757** | Task budget-pin instruction; queued flames included, 340000/142000 caps unchanged. |
| `tests/nx142_lm_budget.test.mjs:116` | Campus delta T3/T1 **−5806/−1092 → −4574/−608** | Task budget-pin instruction; all opt-in/frustum/other-landmark checks retained. |
| `tests/nqcampus_access.test.mjs:47` | Installed collider count **15 → 22** | User's 14/11 old-oracle allowance, applied to mandated task-3 badminton/Z1 posts and task-5 interior umbrella: **4 + 2 + 1** added colliders. All fourteen plant checks, support checks and fallback/worker/cache equality assertions retained. This is the single oracle edit outside WRITE_SET. |
| `tests/pages/rgclean3b_slice.test.mjs:334` | Subtract one additional **exact** campus include regex before byte comparison | Explicit task-1 instruction. Exact glob, why and insertion position are required; no other assertion change. |
| `tests/pages/rgclean3d_slice.test.mjs:220` | Same one additional **exact** include subtraction | Explicit task-1 instruction; unchanged CIFIX116 and rgclean3dfu oracles also pass. |

## Incidental

None. The single out-of-WRITE_SET edit is the explicitly permitted collider test oracle listed above, not an incidental census change. Evidence/helpers/comparison trees stay inside E. Existing selected tests create and clean their own temporary fixtures; none are staged. `git diff --check` passes with `cr-at-eol`, preserving the two existing CRLF test files.

## Merge step NQCAMPUS4M must recheck

1. Merge 4B's two hook-file edits without changing their placement; preserve the metadata empty-buffer guard and import safety. Repack only `DETAIL_CELLS` if needed, with no top/bottom page collision.
2. Re-measure the three exact pins, campus 8,900 T1/six-group contract and complete 340,000/142,000 queued-flame ledger on the merged tree. The counts here are for independent 4C.
3. Confirm moved/rotated D2/D4 signs still sit on the intended outward faces, D7/J1 plates remain on supported corridors, and the narrow D1 cassette pockets stay between 4B's window rows and inside the lot.
4. Re-run full-world three rays, eleven walks, nine negative walks, WC door approaches, road overlap and ground coverage after the merged geometry. Keep D9 walkable and event stage/pier-banner clearance intact.
5. Review distant appearance of the shared `near` atlas group, the modest night contrast, and fit residuals. Regenerate owner sheets with the merged facades; quiet-machine PHOTOPERF is the later frame-time certification.
6. Obtain the owner's B3 approval before release under APPROACH. Internal merge/draft approval does not authorize shipping.

STATUS: GO
