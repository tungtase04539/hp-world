# NQ02FUFU — polish after NQ02FU

Pinned base: `e115e4096ab47738acfeb6a1217cecf9de4ecd54`.
Branch: `mac/NQ02FUFU`.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/NQ02FUFU` (E).

Native Mac arm64, Node v24.22.2. Both preconditions matched the pinned base: the corridor contains `fill.userData.nqFill=true`, and `tests/nq/nq02_readability.test.mjs` exists. Production and tests are committed as `fd90a45b6`; the final report commit is recorded in `E/commit.txt`.

The corridor now exposes `built.setLightSet(name)` for `day`, `dusk` and `night`. Callers apply the matching `built.cell.lights[name]` to their scene lights and call this method for the room's own lighting. It scales both additions by `lights[name].hemi[2] / lights.day.hemi[2]`, including active cutaway material clones and their originals. Repeated transitions do not accumulate changes or allocate scene resources. Invalid names throw `TypeError`; calls after disposal throw `nq_cell_disposed`.

| Preset | Fill intensity, T2–T3 | Vault emissive intensity, all tiers |
| --- | ---: | ---: |
| day | 0.7 | 0.18 |
| dusk | 0.5 | 0.1285714286 |
| night | 0.35 | 0.09 |

The controller continues to select `lights.day` by default. No controller or host API wiring changed.

The ceiling is `#d4bd96`, within eight sRGB channel steps of the requested approximate `#d6c597`. Its weighted sRGB luma ratio to the unchanged wall `#edd9a1` is 0.879679, satisfying the existing 0.83–0.88 bound. The exact requested shade would give 0.908310 and violate that bound. The arch geometry and continuous normals are unchanged.

The classroom corner title uses 76 px text and a 480 px title area on the existing 512×512 canvas. The real Vietnamese font renders the complete `Góc học tập` on one line (462.38 px advance). Details remain 80 px in a 448 px area. The complete wrapped text block has equal top and bottom line-box margins; both languages retain the full copy. English wraps across two title lines. Every text value continues through registered content / UiText, `uiWrap` and `drawUiText`.

The far notice at x=17.6 remains legible in the native T3 1280×720 oblique capture. The existing mipmaps and anisotropy 8 are active on the real material. Its paper projects to about 74×160 screen pixels; title and detail em heights are 23.60 and 14.87 px (ink 19.66 and 16.93 px). Visual inspection found no remaining smudge requiring a board enlargement or LOD.

**Native GPU evidence.** One gpulock lease, one headless Chromium, sequential views, DPR 1. The renderer was `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. The night frame changes both external scene lights and `setLightSet` on the same built room used for day/dusk. All eight final frames have zero GL errors, loaded fonts, no canvas clipping, and empty console/page/HTTP/request/server error arrays. External requests were blocked; none were attempted. `shots.json` records exact camera poses, text measurements, material filtering, counters and source hashes; `evidence-check.json` confirms those hashes match the final production files. `committed-source-and-images.json` also verifies every captured production hash against the committed Git blobs and every PNG's native dimensions.

| Artifact | Native image |
| --- | --- |
| T3 far notice, 1280×720 | [oblique notice](/Users/macstudio/hp-world-work/jobs-out/NQ02FUFU/hanh_lang-T3-far-notice.png), [native crop](/Users/macstudio/hp-world-work/jobs-out/NQ02FUFU/hanh_lang-T3-far-notice-crop-native.png) |
| T3 corridor preset transition | [day](/Users/macstudio/hp-world-work/jobs-out/NQ02FUFU/hanh_lang-T3-arcade.png), [dusk](/Users/macstudio/hp-world-work/jobs-out/NQ02FUFU/hanh_lang-T3-arcade-dusk.png), [night](/Users/macstudio/hp-world-work/jobs-out/NQ02FUFU/hanh_lang-T3-arcade-night.png) |
| T1 real `setMessages` fixture, 390×844 | [phone board reading view](/Users/macstudio/hp-world-work/jobs-out/NQ02FUFU/lop_hoc-T1-real-message.png) |
| T3 real messages in the classroom | [room](/Users/macstudio/hp-world-work/jobs-out/NQ02FUFU/lop_hoc-T3-real-messages.png) |
| T3 corner title and centered block | [Vietnamese](/Users/macstudio/hp-world-work/jobs-out/NQ02FUFU/lop_hoc-T3-corner-vi.png), [English](/Users/macstudio/hp-world-work/jobs-out/NQ02FUFU/lop_hoc-T3-corner-en.png) |

Messages are actual bilingual-capable classroom `setMessages` inputs, minted with `userText(checkBoardText(..., {freeSay:true}))`; signatures use `contentText` from the registered classroom content. The phone capture contains six complete moderated Vietnamese messages, including “Cảm ơn thầy cô đã dìu dắt chúng em. Mái trường luôn ở trong tim!” Body and signature em heights are at least 8.71 and 6.27 native screen pixels.

The new plain-Node projection assertion covers every tier at 390×844, DPR 1, with the board occupying 92% of viewport width. For the representative message it requires body/signature floors of 8.5/6 px at T0–T1 and 5.5/4 px at T2–T3. A moderated 140-character alternating-wide-letter control retains all 140 characters and requires 5/3 px and 3.6/3 px respectively. Actual minima are 8.708/6.270, 5.693/4.099, 5.222/3.760 and 3.880/3.014 px. These are em-height measurements in an isolated board reading view, not a claim that long messages meet an 11 px screen-space floor. Application follow-camera/zoom policy and phone hardware/FPS are outside this change.

Full room calls/triangles remain exactly the previous counts at all tiers, verified by the existing readability and room tests:

| Room | T0 | T1 | T2 | T3 |
| --- | --- | --- | --- | --- |
| Corridor | 15 / 3330 | 15 / 3442 | 15 / 5822 | 15 / 5934 |
| Classroom | 16 / 5380 | 16 / 5412 | 16 / 5684 | 16 / 5716 |

The unchanged `ROOM_BUDGETS`, shadow policy, public cell geometry, IDs, links, seats, UiText validation, canvas reuse and disposal checks pass. GPU culling/cutaway can reduce visible counters. `scope-and-source.json` verifies the ceiling palette value is the only cell-data change, and that classroom JSON, blackboard implementation, controller and shared budget source match the pinned base byte for byte. Tabs, Board host API v1 and fishing/kite split are untouched.

**Validation.** Every long command has a finite deadline. New tests self-load `tests/net/register.mjs` as their first statement and dynamically import repo modules afterwards.

| Gate | Result / evidence |
| --- | --- |
| Final new regressions on pinned base, plain | 1 pass / 3 fail / 0 skip; `base-regression-plain.tap`. Failures: missing method, 96 px title, old ceiling shade. The new screen-pixel coverage already passes on base. |
| Same pinned-base regressions with `--import ./tests/net/register.mjs` | Same 1 / 3 / 0; `base-regression-preload.tap`. |
| `node --test tests/nq/nq02_*.test.mjs tests/nq/nq00_contract.test.mjs` | 40 pass / 0 fail / 0 skip; `target-plain.tap`. |
| Same targeted tests with `--import ./tests/net/register.mjs` | 40 / 0 / 0; `target-preload.tap`. |
| Native GPU and final source identity | PASS; `capture-final.log`, `shots.json`, `evidence-check.json`. |
| Existing release text/content scanner on both room JS and JSON files | Four files, zero errors; `text-audit.json`. No scanner/build changes. |
| Required selector | `TEST_SELECT pass=3582 fail=26 files=369 ms=3223715 skip=16`; every selected file completed. Twenty-four failures match base; two provenance failures are resolved by the committed-source recheck below. |
| Repeat of the selector's exact 40-file root group on final production source | `TEST_SELECT pass=290 fail=7 files=40 ms=156240 skip=2`; all seven match pinned-base failures in `base-root-env.log`. |
| NX112 committed-source recheck | 6 pass / 0 fail / 0 skip; `nx112-final.log`. Both original failures required content to match tracked Git blobs. Committing the completed code satisfies the unchanged guard. |
| NX140 final-source / base comparisons | Original selector: two failing observer controls, both reproduced on base. Final-source recheck: 0 pass / 3 fail; the additional seeded resource-cap failure also occurs on base. All attempts retained; `nx140-final.log`, `base-nx140*.log`, `nx140-comparison.json`. |
| Scope and whitespace | `scope-and-source.json`; `git -c core.whitespace=cr-at-eol diff --check e115e4096ab47738acfeb6a1217cecf9de4ecd54` passes, preserving the corridor's original CRLF endings. |

Selector command: `node E/deadline.mjs 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base e115e4096ab47738acfeb6a1217cecf9de4ecd54 --run --test-timeout 180000`. It selects 369 of 1656 files, `full=no`. Initial and final selection lists are identical (`test-select.json`, `test-select-final.json`). No full suite was run. Eight selected files reference browser/headless helpers; they retain their selected default headless behavior without exclusions or added GPU acceptance flags (`selected-browser-policy.json`).

Literal required selector footer:

```text
TEST_SELECT pass=3582 fail=26 files=369 ms=3223715 skip=16
```

The literal selector exits 1; its failures are retained, with final disposition below. [base-failure-audit.json](/Users/macstudio/hp-world-work/jobs-out/NQ02FUFU/base-failure-audit.json) accounts for all 26 named failures: 24 `base/env`, two `OWN-FIXED`, zero unmatched. The audit normalizes only the process ID in `/proc/self/task/<pid>/children`; it retains both original diagnostics.

| Classification | Selector failures | Matching evidence / reason |
| --- | ---: | --- |
| base/env | 7 | `base-root-env.log`: FIX2FU's three `/proc` watchdog assertions and NX86's four Linux `prctl` supervisor assertions. |
| base/env | 1 | `base-i1e.log`: I1e detached-grandchild cleanup uses Linux process discovery. |
| base/env | 2 | `base-v2-env.log`: NX07 requires the Linux migration supervisor. |
| base/env | 4 | `base-v2-env.log`: NX75 startup/cancellation and owned-lifetime fixtures require Linux. |
| base/env | 6 | `base-pages.log`: the same Pages planning and publication-fixture assertions fail on the pinned base. |
| base/env | 2 | `base-server-env.log`: I1a's `/work` fixture and I1e's `/proc/self/task/<pid>/children` read. |
| base/env | 2 | `base-nx140-repeat.log`: both NX140 observer/minimization failures match the original selector. |
| OWN-FIXED | 2 | `nx112-final.log`: the unchanged source-provenance guard passes after code commit `fd90a45b6`; all six tests pass. |

NX140's native startup OS peak RSS can cross its unchanged 1 GiB bound, making an otherwise expected replay control fail with `child-rss-ceiling` and `minimizedReplay.verified=false`. The first full base run was 1 pass / 2 fail (synchronous control and seeded resource cap); an isolated asynchronous base control passed; the second full base run was 1 / 2 (both observer controls). The final-source full recheck was 0 / 3. `nx140-comparison.json` retains the native cap measurements and proves the helper is byte-identical to the pinned base. No threshold, fixture, harness or server implementation was changed, and no failed attempt was replaced by a passing retry.

The final NQ02/NQ00 gates ran again after the projection assertion was strengthened to require a drawn body, a complete signature and exact message reconstruction. All 40 targeted tests pass in both loading modes. The selector selection remains unchanged.

Owned Linux watchdog fixtures required cleanup after their assertions had already failed; `owned-cleanup.jsonl` records live parent chains and worktree/evidence cwd checks immediately before every PID signal. No process outside this session was signaled. The detached pinned-base checkout uses the same preinstalled dependencies; only the final regression test is copied onto its unchanged runtime. No install or network fetch was performed.

**Scope / Incidental.** Changed production: `js/nq/rooms/{hanh_lang,lop_hoc}.js` and `content/nq/rooms/hanh_lang.json`; changed tests: `tests/nq/nq02_readability.test.mjs`; report: `docs/NQ02FU2_REPORT.md`. Incidental: none. No child agents, push, deployment or release.

STATUS: GO
