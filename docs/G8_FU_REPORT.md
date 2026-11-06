# G8cFU — shop polish and verification

Job: G8cFU / G8c merged. Offline base: `1bd013459e3316bb0ba2ceecce20d4abc3871c02` (`base`, supplied as noibo). Implementation: `4e494de`. Read `/work/attach/primer/PROJECT_PRIMER.md` first; the task allowlist takes precedence over older primer guidance.

Polish and functional browser checks pass. **No new failures** in either complete suite or the separate feature-pin rerun. The requested post-G0cT green pin remains unavailable because that owner change is absent from this offline base.

Preconditions pass: one `createShop4Scene` declaration; 13 `CREATE TABLE v2_shop4_` statements in migration 223. Changes are limited to the two permitted JS files, two permitted CSS files, `tests/v2/g8_client.test.mjs`, and this report. The shared simulator, migration 223 and server shop4 authority are untouched.

## Changes and checks

1. **Night mood:** the hemisphere/directional lights blend toward tungsten after dusk; floor/wall materials and the background darken. Each room has one emissive lamp instance sharing the cube geometry. The phone supplies a live shared game-clock reader, using the server weather clock online and respecting frozen QA time. Sampling happens during room rendering, including while outdoor updates are suspended. The scene's fallback uses the shared v2 clock.

   Extended the template test across all ten types, four tiers, five clock samples and all 16 occupants. Reported reservations equal the actual mesh/instance triangle totals with 48 actor instances. Maximum: **8 calls / 998 triangles**, including lamp and sign; the smallest existing ROOM_BUDGETS limit remains **40 / 12,000**. Tests also check warm light, darker surfaces, increased lamp emission, restoration at noon and disposal. These are structural budget checks, not GPU performance measurements.

2. **Shop tag:** the base shop4 scene has no text mesh. The café wording belongs to the outdoor discovery/bench experience: `js/discover.js` projects `.experienceSign` buttons under `#experienceSigns`; `js/shared/life.js` retains the separate bench names. Outdoor frame callbacks stop during interior rendering. The indoor CSS now hides discovery signs/help even if their last outdoor state remains visible.

   Room signs, the room heading, shop4 door labels and phone cards now receive the same localized type name through the existing `shop4Sign()` formatting. For `lot.k3.chosat_001` / `tra_da`, the solo title is **“Trà đá · Bạn”**. A current room snapshot also repaints a prefetched stale sign. Tests compare the actual canvas text against card titles in VI/EN with a player suffix, and exercise cached entry. The layout browser fixture explicitly leaves an outdoor café sign visible before entry: it is visible with base CSS and hidden with candidate CSS. The ordinary baseline room screenshot did not show this stale café sign.

3. **844×390 landscape:** the existing camera adjustment still left the panel covering chairs 5, 6 and 7. The non-club short-landscape panel now keeps its heading/actions together and one ellipsized body hint, with 44 px touch targets. Extra body paragraphs collapse in this mode. Panel height changes from **148.1875 to 76 px**; overlap with all eight projected chair bounds changes from **3 to 0**. VI/EN and long-title variants pass. Club headquarters retain their own layout rules.

4. **Phone card:** “Tự đứng quầy” and the entry button join the card's `.shop4-actions` alongside open/close and collect. Flex sizing keeps the actions together above the management details. DOM tests verify the action parent and the same doorway/card title.

## Verification

Commands run on both base and candidate, with the same installed dependencies and serial Node test execution:

```sh
node --test --test-reporter=tap --test-concurrency=1 tests/v2/*.test.mjs
cd server
node --test --test-reporter=tap --test-concurrency=1 test/v2_features.test.js
node --test --test-reporter=tap --test-concurrency=1 test/*.test.js
```

The evidence runner expands the globs explicitly and records the complete command, exit status, TAP totals and failure-name list. Root dependencies were not installed; supplied `server/node_modules` was used without modification. The baseline client suite finished before implementation changes. Server tests do not reference the changed UI files; the server code and tests remain identical for the paired runs.

| Check | Base | Candidate | New failures |
|---|---|---|---|
| All v2 client tests, 122 files | 787 pass / 20 fail / 11 skip, 818 total | 790 pass / 20 fail / 11 skip, 821 total | **None; identical failure names** |
| Entire server suite, 224 files | 1,622 pass / 3 fail / 16 skip, 1,641 total | 1,622 pass / 3 fail / 16 skip, 1,641 total | **None; identical failure names** |
| G0c feature pin, separately | 2 pass / 1 fail | 2 pass / 1 fail | **None; identical failure name** |
| G8 client tests | 19 pass before this job | **22/22 pass** | None |

The complete failure-name multisets match for all three paired commands; no inherited failure list is repeated here. All three added client regressions pass. Skips remain skips and are not counted as successful verification. The full server runs include the existing shop4 authority, boot and reclaim tests. There were no cancelled tests.

**G0cT is absent from the supplied base.** `server/test/v2_features.test.js` still contains the old shipped-directory-equals-empty-directory assertion, which fails on untouched base with G8 discovery installed. Its owner update is outside this task's file scope, and the offline checkout has no newer noibo history to merge. The requested post-G0cT green pin therefore cannot be certified here; the test was rerun without changing or bypassing it.

Full game verification uses Chromium/SwiftShader, one browser at a time, lite assets and blocked service workers. `/opt/box/game-shot.mjs` passed the initial v2 night boot with no JS/GLB request failures, page errors or console errors. The focused probe enters solo, chooses an origin, closes its story, claims/configures/opens the tea stall, opens its real phone card, and enters its registered room. **Final probe PASS:** phone, queue, 21:00 room and 12:00 room screenshots inspected; zero page errors, console errors, failed requests or final GLB errors. The real scene reports 8 calls / 422 triangles with one occupant (8 / 962 reserved with 16). The panel is 76 px high, its heading and rendered sign match the card, and all eight chair bounds are clear. No frame-rate or CPU-render timing conclusion is used.

Changed-source brand scanning and byte comparisons against base also pass. Every changed path is an allowed regular file; the simulator, migration, server authority and feature-pin test are byte-identical to base.

## Evidence

Evidence is under `/work/evidence/g8-fu/`; the initial tool smoke is under `/work/evidence/shots/g8fu-base-smoke/`.

- `base-results.json`, `candidate-results.json`, corresponding `*-v2.tap`, `*-server.tap`, `*-v2_features.tap`: raw suite results and failure names.
- `g8-client-final.tap`, `client-red.tap`: focused passing tests and the reproduced pre-fix regressions.
- `room-budgets.json`: all 40 type/tier combinations, five clock samples and 16 occupants.
- `ui-layout.json`, `ui-layout.log`: base/candidate layout, long VI/EN titles, touch bounds and forced stale street-sign visibility.
- `base-shots/`, `candidate-final-shots/`: full game phone/queue/room screenshots and error/request summaries. `candidate-shots/` preserves the first compact-layout attempt, which still covered two chairs and was corrected.
- `candidate-sources.json`, `baseline.json`: source hashes and baseline identity; external scripts are retained beside their output.
- `comparison.json`, `source-checks.json`: failure-name comparison, allowlist and protected-file checks, changed-source brand results.

STATUS: PARTIAL — tasks 1–4 pass; complete client/server comparison has no new failures; task 5's post-G0cT green pin is unavailable on this base.

## G8cFUFU

The G8cFUFU box stopped **PARTIAL** after API errors, without its own report or night evidence. Host fix `89bd75bc`, included in merge `981c523c`, changed the shade colour #d8c3a0 → #8a6a3c, added a cord, raised the PointLight 18 → 28, reduced shade emission .15+.85n → .15+.6n, and changed the night wall #797a6c → #5f6a6a.

The four owner frames were **made before 89bd75bc**: capture 18:13 versus host fix 18:21:48 +0700 on 06/11/2026. Their “after” shows the pre-fix box state; it shows neither the merged lamp nor POL1. They are historical references, with the original paths and attachment SHA-256 below. New POL1 lamp evidence is described separately in `docs/POL1_REPORT.md`.

| Original path | SHA-256 |
|---|---|
| `jobs-out/G8cFUFU/owner/after-pc-night.png` | `3f6a900d411fc97e90f6bb28b7b08d7b44f566f32f9509c414245d01870dfe07` |
| `jobs-out/G8cFUFU/owner/after-phone-night.png` | `bf1cd3fcfaa7ba728d75a1b4c57abf767ee912068b71cf6998acf3cfef0fcb8b` |
| `jobs-out/G8cFUFU/owner/before-pc-night.png` | `f51ffef0c5525f7a9a9d4ff6bb2a5906c213b18a7753cc735e89e63c89906f05` |
| `jobs-out/G8cFUFU/owner/before-phone-night.png` | `f492de0cc52fe6f2fce55839de04a16257112fa0a14e9da362199b77ab9d6098` |

The G8cFUFU `v2_features` rerun was not done. The earlier G8cFU results above remain historical and do not establish that follow-up feature-pin pass.
