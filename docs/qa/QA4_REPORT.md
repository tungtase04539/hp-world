# QA4 — activities QA sweep (report only)

- Base: `7bf57fae12d57c252ad36361fdf1c78ec00e69ab`, the archive root tagged locally as `noibo`. The original host commit/history is unavailable; no comparison to an invented ancestor is claimed.
- Date: **2026-11-07 UTC**. Started **approximately 07:54** (first persisted timestamp 07:55:18); last browser closed **09:51:10**. Final report time: 09:59:51 UTC (wall time 125.9 minutes, including documentation). First partial committed at **07:55:49**, `150c634`, before T+60; further checkpoints retained.
- Chromium: **156.0.8078.73-1~deb12u1**, from `/opt/box/chromium.version`; executable `/usr/bin/chromium`; Playwright `/usr/local/lib/node_modules/playwright-core/index.mjs`.
- Seed: **313** for the nine custom world/service boots and independent probes; the stock smoke tool does not expose/record a seed, so its one-off health observation is not a deterministic reproduction. **10 browser boots**, all closed: smoke, pc1, pc2, phone1, land1, land2, service-p1, service-p2, service-pc, service-pc2. pc1 was a setup/readiness boot, not a second confirmation of activity findings.
- Result: **73/89 applicable coverage cells done (82.0%)**; 11 skipped and 5 blocked/partial, all explained below. `done` means the check ran, including checks that found defects. Partial checks do not count as done. Five findings: three new, two known. No S1 rules failure found in the independent probes.

The only changed repository file is `docs/qa/QA4_REPORT.md`. No game fixes, dependency installs, asset changes, FOLLOWUP file or push. Evidence paths below are relative to **`/work/evidence/qa4/`** unless absolute; helpers and their final versions are in `scripts/`, exact executed world inputs in `scripts/inputs/<boot>/`, and versioned action sources in `scripts/versions/`.

## Method and reproducible setup

**W** = `http://127.0.0.1:18440/index.html?quality=lite&qa=1&aq=0&timefreeze=1&time=10&weather=clear&server=off`.

**S** = `http://127.0.0.1:18440/tools/qa/g6_stage.html?jobs=fishing,photo&clock=manual&box=1&v2=1&qa=1&aq=0&timefreeze=1&time=10&weather=clear&server=off&quality=lite`.

World boots successfully used the repository's `openGame({port:18440, quality:'lite', software:true, seed:313, blockServiceWorkers:true, viewport, mobile, deviceScaleFactor:1, initialStorage:{'hp3d.coach.enabled':'false', ...}})` from `tools/qa/launch.mjs`. No RTX assertion was copied or bypassed in repository code. `worldReady` from `js/gamehooks.js` captured the existing game context. Real title/appearance/start controls entered solo play. `__hp.tier=1`; GPU string was `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`. The stock smoke uses its default 640×360 viewport and unseeded randomness; all activity/reproduction layouts below use the requested sizes. The canonical game-shot smoke entered on its first attempt, exit 0, so the two-failed-smokes fallback did not apply.

PC = 1280×720; portrait = 390×844; landscape = 844×390; phone profiles use `isMobile:true`, `hasTouch:true`; all DPR 1. One Chromium at a time. World time was changed by the existing `__hp.setTime(hour/24)` API: kite 10:00/17:30; boards 21:00. Each change is in the saved input script, while the boot URL remains W. Teleport and inventory seeding reached activities quickly: 40,000 solo coins, one rod, 20 bait, one `life2_kite_phuong`. Board setup sets `life.boards.set('lastGame',kind)` before the real E/touch prompt so a global saved chess game does not redirect the xiangqi entry. No move or earned reward was injected. Legal candidate moves were read from the rules and then entered by real projected canvas mouse/touch events. A transparent `FishSession.start` wrapper captured the live session for observation and called the original method.

Kite diagnostic runs held real pointer/touch buttons while the existing QA `freeze/advance` API stepped at 60 Hz (60 simulation steps per control). These establish sampled input/geometry behavior, **not a completed native-frame flying test**. The two native control cells and two native 60-frame cells remain skipped below. Unused `fishDeterministic`/`logicMode` helpers are not evidence of a run.

Service runs used the permitted stock G6 stage with the **real G14 `createV2Kit`**, UI3 components CSS, stock scene/camera/asset port doubles, task rank `tho`, seed 313, injected stage hour 6.5 and manual task clock. Keyboard/CDP touch inputs were trusted (`isTrusted` recorded); cue time was advanced before the input target. This tests the actual service modules/kit integration and provisional scoring; it does not certify Jobs4 board navigation, a production water scene, payment or server authority. All comparisons called CONFIRMED have two fresh browser instances with the same URL, seed, layout and input script; Node-only QA4-01 was independently regenerated twice.

## Coverage matrix

Each applicable status cell below counts once. `—` is a layout not required by the task, or a global check already counted once. Conditional tree cases are conservatively included as skipped. Undo is absent from the inspected world controls, so there is no invented undo test. The matrix totals 89 cells: **73 done, 11 skipped, 5 blocked**.

| Activity / check | PC / global | Phone portrait | Phone landscape | Evidence |
|---|---|---|---|---|
| Node — required serial rules/AI suites | done (one failure, two explicit skips) | — | — | `node/base.log` |
| Node — all chess position probes | done | — | — | `node/probes.json`, C01–C16 |
| Node — all xiangqi position probes | done | — | — | `node/probes.json`, X01–X09 |
| Chess AI — CPU slice sum against declared budget, L1/L2/L3 (global supplement) | done | — | — | `world/pc2/ai-budget.json`, `world/land1/ai-budget.json` |
| Kite — near/far prompt, both named spots at 10:00 and 17:30 | done | done | — | `world/{pc2,phone1}/kite-{park,river}-{10,1730}.json`, `pc2/prompt-far-visible.json`, `phone1/kite-far.json` |
| Kite — full native launch / let out / reel sequence | skipped: short native holds missed rendered sampling; assisted traces retained | skipped: assisted controls only | — | `pc2/kite-park-inputs.json`; four assisted kite JSONs per layout |
| Kite — steering while airborne for 60 native frames | skipped: 60 callbacks ran after launch had landed; no successful airborne trace | skipped: native run not reached before cutoff | — | `world/pc2/kite-park-inputs.json`; diagnostic 60-step steering in each kite JSON |
| Kite — HUD labels/icons and phone targets ≥44 px | done | done | — | kite JSON `start.controls`, corresponding PNGs |
| Kite — line/hand/kite attachments, sampled | done | done | — | kite JSON `flight.string`, `hand`, mesh endpoints |
| Kite — camera above terrain / outside roof footprints, sampled | done | done | — | kite JSON `flight.camera`, per-control traces |
| Kite — reachable tree crash and recovery | skipped: no tree records within reach at either selected spot | skipped: same two spots, no reachable tree records | — | kite JSON `collision`; production `kite_trees.js` records queried |
| Kite — ending returns normal HUD/camera/input | done | done | — | kite JSON `after`, `pc2/controls-restored.json` |
| Kite — three start/end cycles, scene/memory counts | done | done | — | `world/{pc2,phone1}/kite-cycles.json` |
| Legacy fish — real prompt, cast, wait / inspect bite receipt | done | done | — | `pc2/fish-start.json`, `fish-native-retry.json`; `phone1/fish-start.json`, `fish-native.json` |
| Legacy fish — complete ordered phase trace through hooked/reeling/result | blocked: snapshots did not capture every short intermediate phase | blocked: touch attempt missed hook window; no successful hook/reel phase | — | native fish JSONs; no complete state-order claim |
| Legacy fish — successful native reel/land | done: one carp in solo state | blocked: native attempt expired | — | `pc2/fish-native-retry.json`; `phone1/fish-native.json` |
| Legacy fish — catch/progress/storage increment exactly once | done: carp 0→1, caught 0→1 | blocked: no successful catch to count | — | same native JSONs, before/after storage |
| Legacy fish — deliberately failed active reel | skipped: later probe found an already expired second cast (`no cast`) | skipped: deliberate late hook tested a miss, not an active failed reel | — | `world/{pc2,phone1}/fish-failed.json`; miss/no-duplicate observations retained |
| Legacy fish — UI readability | done | done | — | `pc2/fish-real.png`, `phone1/fish-native--fish-touch-catch.png` (filename is intent; image is a miss/ready state) |
| Legacy fish — leave restores HUD/camera/normal input | done | done | — | `pc2/fish-end.json`, `controls-restored.json`; `phone1/fish-end.json`, `fish-restored.json` |
| Legacy fish — three start/end cycles, scene/memory counts | done | done | — | `world/{pc2,phone1}/fish-cycles.json` |
| Chess — real world entry, six legal human moves plus AI replies | done | done | done | `world/{pc2,phone1,land1}/chess-{entry,start,moves}.json` |
| Chess — illegal move refusal and feedback check | done | done | done: text hidden, QA4-05 | same boot directories, `chess-illegal.json`; fresh `land2` repeat |
| Chess — entire pawn rank picked at square centres | done: 8/8 | done: 8/8 | done: 8/8 | `chess-rank.json` |
| Chess — night 21:00 board/outline readability and uncovered centres | done | done | done | `chess-layout.json`, six-move/illegal PNGs |
| Chess — clock controls/decrement | done: 5-min clock decremented | skipped: six-move game was untimed | skipped: six-move game was untimed | `pc2/chess-clock*.json`; profile start/control snapshots |
| Chess — resign control | done | done | done | `pc2/chess-resign-retry.json`; phone/land `chess-resign.json` |
| Chess — leave/re-enter, restored controls and three cycle counts | done | done | done | `chess-{leave,cycles}.json`; PC/land `board-restored.json` |
| Xiangqi — real world entry, six legal human moves plus AI replies | done | done | done | `pc2/xq-entry-pref.json`; all three `xq-{start,moves}.json` |
| Xiangqi — illegal move refusal and feedback check | done | done | done: text hidden, same CSS as QA4-05 | `xq-illegal.json` |
| Xiangqi — entire home rank picked at cell centres | done: 9/9 | done: 9/9 | done: 9/9 | `xq-rank.json` |
| Xiangqi — night 21:00 board/outline readability and uncovered centres | done | done | done | `xq-layout.json`, six-move PNGs |
| Xiangqi — clock controls/decrement | skipped: PC game was untimed | done: 5:00 setup, 3:10 after moves | done: 4:57→4:54 in explicit read | `phone1/xq-start.json`, six-move PNG; `land1/xq-clock.json` |
| Xiangqi — resign control | done | done | done | `xq-resign.json` |
| Xiangqi — leave/re-enter, restored controls and three cycle counts | done | blocked: leave worked; cycle helper lost transient #ctxBtn rectangle before completing 3 repeats | done | `pc2/xq-cycles-retry.json`; `phone1/xq-{leave,cycles-error}.json`, `phone-state.json`; `land1/xq-cycles.json` |
| v2 fishing — deterministic full shift, trusted inputs, dispose | done | done | — | `service/{service-pc,service-pc2,service-p1,service-p2}/summary.json` |
| v2 fishing — cards/water/gap overlap, targets ≥44 px, known G6 items | done: QA4-02 | done: QA4-03/04, gap measured | — | each service `initial.png`, `known-photo.png`, `initial` rectangles |
| v2 fishing — valid score/replay and provisional result cards | done | done | — | each service `result.png`, `summary.json` final session |
| Console — pageerror, console.error, same-origin failures, final GLB log across boots | done | done | done | `console/summary.json`, per-boot health/journal; one smoke abort retained |

## Node tests and exact rule probes

Required serial suite: **231 tests: 228 pass, 1 fail, 2 skip; exit 1; 83.30 s**. Evidence: `/work/evidence/qa4/node/base.log`.

- Failure: `tests/j12b_spots.test.mjs:43`, “two generator runs produce byte-identical checked-in outputs”. The spot file matches; `kite_obst.js` hashes differ: committed `cf0473806efdfd77c6168329ca0edfaf8453eaeb223adac82381802868b3a09e`, regenerated `e6838525bde08b6fa8fefdff0bd7d90bc54fc17fcb5a885f2a97889db58f6dcb`. External generator copies reproduced this twice; `/work/evidence/qa4/node/generator.diff` and `generator-mismatch.json` show two bins at Kim Đồng garden, 55–60 m: 15→18 m and 15→11.5 m. No generated file was kept changed.
- Skip: `tests/ds/xiangqi.test.mjs`, “play: a non-finite timestamp must not poison a timed clock”; the existing test explicitly defers NaN handling to the owner.
- Skip: `tests/j12a_hold.test.mjs`, “N1 full male/female hold and release after clip update”; full assets unavailable.
- Known timing case `tests/j13b_ai.test.mjs`, “20 L3 middlegame searches: slice p95 <=8ms and max <=16ms”: passed this run (716 slices; p95 3.008 ms, max 4.947 ms). This is search CPU evidence, not render performance.

Independent probes: **30/30 pass**, exit 0. Exact positions, moves, expected and actual values: `/work/evidence/qa4/node/probes.json`; driver: `/work/evidence/qa4/scripts/rules-probes.mjs`.

| Probe | Position / scenario | Result |
|---|---|---|
| `C01-scholars-mate` | `{"start":"rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1","moves":["e2e4","e7e5","f1c4","b8c6","d1h5","g8f6","h5f7"],"final":"r1bqkb1r/pppp1Qpp/2n2n2/4p3/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 4"}` | pass: `{"over":true,"outcome":"white","reason":"checkmate"}` |
| `C02-en-passant-immediate` | `rnbqkbnr/1pp1pppp/p7/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3` | pass: `true` |
| `C03-en-passant-removes-victim` | `rnbqkbnr/1pp1pppp/p2P4/8/8/8/PPPP1PPP/RNBQKBNR b KQkq - 0 3` | pass: `{"d5":0,"d6":1}` |
| `C04-en-passant-expires` | `r1bqkbnr/1pp1pppp/p1n5/3pP3/8/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 4` | pass: `false` |
| `C05-en-passant-pin` | `k3r3/8/8/3pP3/8/8/8/4K3 w - d6 0 1` | pass: `false` |
| `C06-castle-both-w` | `r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1` | pass: `[true,true]` |
| `C06-castle-both-b` | `r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1` | pass: `[true,true]` |
| `C07-castle-through-check` | `{"fen":"k4r2/8/8/8/8/8/8/R3K2R w KQ - 0 1","move":"e1g1"}` | pass: `false` |
| `C08-castle-while-checked` | `{"fen":"k3r3/8/8/8/8/8/8/R3K2R w KQ - 0 1","move":"e1c1"}` | pass: `false` |
| `C09-castle-no-right` | `{"fen":"4k3/8/8/8/8/8/8/R3K2R w - - 0 1","move":"e1g1"}` | pass: `false` |
| `C10-castle-no-rook` | `{"fen":"4k3/8/8/8/8/8/8/4K3 w K - 0 1","move":"e1g1"}` | pass: `false` |
| `C11-castle-blocked` | `{"fen":"4k3/8/8/8/8/8/8/R3KB1R w KQ - 0 1","move":"e1g1"}` | pass: `false` |
| `C12-promotion-white` | `7k/P7/8/8/8/8/8/7K w - - 0 1` | pass: `["b","n","q","r"]` |
| `C12-promotion-black` | `7k/8/8/8/8/8/p7/7K b - - 0 1` | pass: `["b","n","q","r"]` |
| `C13-promotion-not-midboard` | `rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1` | pass: `false` |
| `C14-stalemate` | `7k/5K2/6Q1/8/8/8/8/8 b - - 0 1` | pass: `{"over":true,"outcome":"draw","reason":"stalemate"}` |
| `C15-threefold` | `{"start":"rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1","moves":["g1f3","g8f6","f3g1","f6g8","g1f3","g8f6","f3g1","f6g8"],"final":"rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 8 5"}` | pass: `"threefold"` |
| `C16-fifty-99` | `4k3/8/8/8/8/8/8/R3K3 w - - 99 1` | pass: `null` |
| `C16-fifty-100` | `4k3/8/8/8/8/8/8/R3K3 w - - 100 1` | pass: `"fifty"` |
| `X01-facing-generals` | `{"board":"....k..../........./........./........./........./........./........./........./........./....K...."}` | pass: `{"red":true,"black":true}` |
| `X02-expose-facing` | `{"board":"....k..../........./........./........./........./....R..../........./........./........./....K....","index":"row*9+col; black top","from":49,"to":50,"side":"red"}` | pass: `false` |
| `X03-elephant-cross-river` | `{"board":"....k..../........./........./........./........./..E....../........./........./........./...K.....","index":"row*9+col; black top","from":47,"to":27,"side":"red"}` | pass: `false` |
| `X04-elephant-own-bank` | `{"board":"....k..../........./........./........./........./........./........./........./........./..EK.....","index":"row*9+col; black top","from":83,"to":63,"side":"red"}` | pass: `true` |
| `X05-elephant-eye` | `{"board":"....k..../........./........./........./........./........./........./........./.P......./..EK.....","index":"row*9+col; black top","from":83,"to":63,"side":"red"}` | pass: `false` |
| `X06-horse-free` | `{"board":"rheakaehr/........./.c.....c./p.p.p.p.p/........./........./P.P.P.P.P/.C.....C./........./RHEAKAEHR","index":"row*9+col; black top","from":82,"to":65,"side":"red"}` | pass: `true` |
| `X07-horse-leg` | `{"board":"rheakaehr/........./.c.....c./p.p.p.p.p/........./........./P.P.P.P.P/.C.....C./.P......./RHEAKAEHR","index":"row*9+col; black top","from":82,"to":65,"side":"red"}` | pass: `false` |
| `X08-cannon-screens-0` | `{"board":"....k..../........./.r......./........./........./........./........./.C......./........./...K.....","index":"row*9+col; black top","from":64,"to":19,"side":"red"}` | pass: `false` |
| `X08-cannon-screens-1` | `{"board":"....k..../........./.r......./........./........./.P......./........./.C......./........./...K.....","index":"row*9+col; black top","from":64,"to":19,"side":"red"}` | pass: `true` |
| `X08-cannon-screens-2` | `{"board":"....k..../........./.r......./........./.p......./.P......./........./.C......./........./...K.....","index":"row*9+col; black top","from":64,"to":19,"side":"red"}` | pass: `false` |
| `X09-perpetual-check` | `{"board":"....k..../........./....R..../........./........./........./........./........./........./...K.....","turn":"black","moves":[[4,5],[22,23],[5,4],[23,22],[4,5],[22,23],[5,4],[23,22],[4,5]]}` | pass: `{"winner":"black","reason":"perpetual_check","ply":9}` |

## World observations and numeric evidence

**Kite spots:** park `bai_co_cau_hoang_van_thu_1`, **Bãi cỏ Cầu Hoàng Văn Thụ · bãi 1**, (−174,−1530); riverside `bai_ven_song_cam_1`, **Bãi ven sông Cấm · bãi 1**, (498,−1440). Four sessions per layout cover both times. Real E or touch prompt starts the activity. Assisted holds changed line length 5→8→11→8.5 m and left/right changed `phi`; resulting state was flying. Sampled rope end matches the kite mesh, and its hand vertex matches the observed palm within float rounding. No camera-under-ground or roof intersection in samples that include surface/roof diagnostics (the first PC park snapshot predates those extra fields). This is not an exhaustive collision sweep or proof over unobserved frames. The selected obstacle record sets had no reachable planted trees (none within the 90 m query region); a tree can be visible in the broader scene without being a reachable kite-tree record.

Phone kite targets: exit 44 px, steering 56 px, pay 64 px, reel 76 px. Screens `world/phone1/kite-{park,river}-{10,1730}--*.png` show the labels/icons. A possible phone-launcher/place-label crowding in one frame was not measured/repeated; no new finding is claimed from it.

**Legacy fishing:** `tam_bac_ke_1`, Kè sông Tam Bạc, (−441.9,−58.8). Native PC Space inputs produced one `fish_ca_chep`: storage 0→1; `progress.fish.caught` 0→1; `lastFish=fish_ca_chep`. Subsequent Space started another cast, explaining bait 20→18 rather than a duplicate award. At later inspection that second cast was expired; the fail helper returned `no cast` after settling it to result/ready, while the carp/progress remained one. `fish-real.png` shows that later missed cast, **not the catch result**. Short hooked/reeling/result phases of the successful first catch were not all captured, so ordered-phase coverage remains blocked.

Native portrait touch cast/wait/hook attempt missed: pre-hook `Date.now=1794041960485`, receipt `biteAt=1794041960378`, while displayed phase was still nibble; the first post-touch snapshot was already expired. Persistent catch/progress stayed empty, bait 20→19. A deliberate late second attempt also missed, bait 19→18 with no award. These are one-browser observations under long CPU frames and event delivery; they do not isolate a product defect or prove a frame-time regression. No successful phone catch or deliberately failed **active** reel is claimed.

**Boards:** chess at `chess-opera`, Bàn đá vườn hoa Nhà hát, (−23.49,107.5); xiangqi at `chess-lake` (table coordinates in entry JSON). Every principal PC/portrait/landscape game has six real human moves and six AI replies; xiangqi reaches ply 12. Per-move before/after snapshots, legal candidates and projected input coordinates are in `*-moves.json`. Chess uses full-move numbering, not ply numbering. Selected-rank results are 8/8 and 9/9 in every layout. Every measured cell centre is inside the viewport and hits canvas `#scene`, with zero covered/outside centres. Screenshot review at 21:00 found playable boards and outlines in these lite/TIER1 views; this does not certify the known Knight silhouette/art target. The measurement checks cell centres, not every pixel at board edges.

PC chess clock reads 5:00/4:55→5:00/4:50; portrait xiangqi shows 5:00 opponent and 3:10 player after moves; landscape xiangqi explicit read changes 4:57→4:54. Resign succeeds through the real options UI after scrolling when necessary. There is no undo control in the inspected world HUD. On leave, normal HUD, input state and camera FOV 60 return. PC/phone movement restoration traces also record a real W-key movement. Timed expiry, online leave/adjudication and multiplayer were not tested.

Chess start-position AI CPU slice sums on PC L1/L2/L3: **4.6/26.4/61.4 ms** versus declared caps **150/500/1000 ms** at lite tier (L3 low-tier cap, `js/act3d/chess-ai.js:109`); no failed/cancelled search. Raw slice arrays and the additional landscape run are retained. Xiangqi `chooseMove` is synchronous and has no declared millisecond budget; its actual AI replies were observed, without inventing a timing threshold. Wall time waiting for software-rendered frames is not AI execution time.

### Three-cycle scene/resource counts

Counts are `scene.children` and `renderer.info.memory`, sampled around each cycle; all successful groups restore FOV 60 and zero forward/right input. The world continues streaming, so one-time resource changes are not evidence of a leak or exact allocation balance.

| Layout / activity | Scene children | Geometries (before→after by cycle) | Textures | Evidence |
|---|---|---|---|---|
| PC kite | 1286 throughout | 1114→1109; 1109→1109; 1109→1110 | 163 throughout | `world/pc2/kite-cycles.json` |
| Portrait kite | 1286 throughout | 413→407; 407→407; 407→407 | 85 throughout | `world/phone1/kite-cycles.json` |
| PC fish | 1286 throughout | 1174→1175; then stable 1175 | 170→171; then stable | `world/pc2/fish-cycles.json` |
| Portrait fish | 1286 throughout | 564→565; then stable 565 | 117→118; then stable | `world/phone1/fish-cycles.json` |
| PC chess | 1286 throughout | 1211→1212; then stable 1212 | 187→191; then stable | `world/pc2/chess-cycles.json` |
| Portrait chess | 1286 throughout | 590 throughout | 132→132; 132→129; 129→129 | `world/phone1/chess-cycles.json` |
| Landscape chess | 1286 throughout | 668 throughout | 142 throughout | `world/land1/chess-cycles.json` |
| PC xiangqi | 1286 throughout | 1225 throughout | 196 throughout | `world/pc2/xq-cycles-retry.json` |
| Portrait xiangqi | partial; no completed three-cycle claim | — | — | `world/phone1/xq-cycles-error.json` |
| Landscape xiangqi | 1286 throughout | 786→791; then stable 791 | 147 throughout | `world/land1/xq-cycles.json` |

**v2 fishing:** each fresh stage shift has four alternating rod/net rounds, 19 recorded events, final complete at **241200 ms**, `score.valid=true`, `quality=1.25`, `flags=[]`; replay equals the original score. Provisional result displays five estimated carp cards, weights **2516, 3958, 2075, 2715, 2449 g**, with “chốt sau xác minh ca”. Phone result cards scroll inside the stock area; PC cards are squeezed by QA4-02. All measured phone service action targets are at least 44 px (smallest settings/cancel controls 44 px). Dispose yields zero DOM children and zero live scene/camera/asset/input handles. This is a valid service task/log/result run, not a wallet settlement test.

## Findings (severity order)

`file:line` is a read-code hypothesis, not an applied fix. XS ≤10 lines/one file; S one file; M 2–4 files; L larger/design/GPU work. QA4-02 and the known QA4-03 can share an integration cause and should be coordinated rather than counted as two independent gameplay failures.

| ID | Sev | Status | Title | Repro (URL + seed + layout + input script) | Evidence | file:line hypothesis | Fix size | Owner | Known? |
|---|---|---|---|---|---|---|---|---|---|
| QA4-02 | S2 | CONFIRMED | Real G14 service frame squeezes PC fishing to 358 px; water has zero width and controls overlap | S; seed 313; PC 1280×720 DPR1; `node /work/qa/service-probe.mjs pc service-pc`, repeat as `service-pc2` | `service/{service-pc,service-pc2}/{initial.png,result.png,summary.json}` | `css/v2/kit.css:2` caps every kit root at 358 px; `css/v2/service.css:2` does not reset that cap. `js/jobs4/service/frame.js:37` supplies `header/body/footer`, whereas `js/ui/v2kit.js:378`–381 reads `*Element` slots, adding duplicate fallback chrome. | M | free (frame/shared service composition) | new |
| QA4-03 | S2 | CONFIRMED | Known portrait “Chất lượng” card covers top of water view | S; seed 313; portrait 390×844 DPR1; `node /work/qa/service-probe.mjs portrait service-p1`, repeat `service-p2`; inspect initial frame | `service/{service-p1,service-p2}/{initial.png,summary.json}` | `css/v2/service.css:87` expects a 112 px portrait meter, while later `css/v2/kit.css:2` supplies width:100% on the same element and `:125` changes its padding; `css/v2/service_fishing.css:39` begins water at y132 without reserving actual meter height. | S | POL2 (fishing layout CSS; coordinate QA4-02) | known: G6fFUFU |
| QA4-04 | S2 | CONFIRMED | Known photo viewfinder is an opaque flat labelled block in service stage | S; seed 313; portrait 390×844 DPR1; same two service scripts, automatic `known-photo` step | `service/{service-p1,service-p2}/{known-photo.png,summary.json}` | `css/v2/service_photo.css:9` paints an opaque teal-soft viewfinder; `js/jobs4/service/photo.js:17`–19 populate it with a label only. | M | POL2 | known: G6fFUFU; stage-port limit applies |
| QA4-01 | S3 | CONFIRMED | Checked-in kite obstacle table differs from two deterministic generator runs | Node; URL/layout n/a; `node --import ./tests/net/register.mjs /work/qa/regen-probe.mjs`, twice, unchanged base inputs | `node/{generator.diff,generator-mismatch.json,regen1.log,regen2.log}` | `js/hobby/kite_obst.js:65` has two stale Kim Đồng entries relative to current `tools/gen_kite_spots.mjs:67`–74 inputs; the reproducibility test at `tests/j12b_spots.test.mjs:43` fails. | S | free | new; gameplay impact unestablished |
| QA4-05 | S3 | CONFIRMED | Short landscape hides the illegal-move text even when it is a distinct error | W; seed 313; landscape 844×390 DPR1; `landscape-repro.json`: chess entry at 21:00 → start → rank/layout → six legal moves → illegal a2→c2; real touch in fresh land1/land2 | `world/{land1,land2}/chess-illegal.json`, `chess-illegal--board-illegal.png`; exact `scripts/inputs/{land1,land2}/chess-illegal.json` | `css/ui3/board3d.css:45` applies `.b3-status{display:none}` unconditionally below 500 px landscape; `js/act3d/seat.js:109` sets the intended distinct error on that hidden node. | XS | free | new |

### QA4-02

Run the PC service script twice in fresh browsers, without changing repository code. Expected: the service fills its host, visible water and separated controls. Actual both runs: frame width **358/1280 px**; water **(181,127,0,382)**; read-water rect **(33,579,136,56)** intersects retrieve **(37,579,120,56)**. A large right-hand area is unused. Real kit fallback title/timer/quality/leave also remain alongside appended G6 chrome. After score updates `.g6-quality` disappears although `.v2k-quality-meter` remains, consistent with `js/ui/v2kit.js:347` resetting `className` after `frame.js:27` added the composition classes. Suggested fix: align slot props with the real kit contract, give the composed service frame a deliberate full-host width, and preserve composition anchors through kit updates. Recheck before/after scoring in both layouts. This is confirmed **stage + real-kit integration**, not proof that a shipping v2 Jobs4 route is wired.

### QA4-03

At initial mount in both fresh portrait runs, water is **(13,133,332,396)**; quality is **(−11,67,356,130)**. Their intersection is **332×64 px**. The card also crowds the step/cancel area and has a clipped left edge. Expected: the known G6 quality card occupies reserved header space with readable water below. Suggested fix in the POL2 fishing composition: constrain the actual kit meter box and reserve its measured height, coordinated with QA4-02's shared-frame contract. The approximately 170 px gap is assessed separately below; it was not reproduced at that size.

### QA4-04

Both fresh portrait `known-photo` steps show a solid teal rectangle **(39,277,280,176)** with only the place/people label. Expected from the known item: a usable viewfinder rather than this flat block. Suggested fix: connect viewfinder presentation to the camera/scene port and make its overlay framing preserve the view. The stage supplies QA scene/camera doubles, so this confirms the **known visual symptom in the permitted harness**, not a production photo rendering diagnosis or a full photo task. No photo logic or asset was changed.

### QA4-01

Expected both generator outputs to equal checked-in data. Actual: only Kim Đồng garden 55–60 m ring bins 1 and 3 change, **15→18 m** and **15→11.5 m**. Spot list stays identical. Committed obstacle SHA256 `cf0473806efdfd77c6168329ca0edfaf8453eaeb223adac82381802868b3a09e`; both external regenerations produce `e6838525bde08b6fa8fefdff0bd7d90bc54fc17fcb5a885f2a97889db58f6dcb`. Suggested fix: review current obstacle inputs, then regenerate with the owner tool. The external copy only redirected output paths; repository generated files were not altered. No wrong collision outcome was established in play.

### QA4-05

Both fresh landscape scripts tap a2 then c2 after six real legal moves. The input algorithm is identical; time-sliced AI replies can differ between fresh runs even with seed 313, so per-run before/after snapshots, rather than an identical middlegame, establish the refusal. Snapshot pieces/turn remain unchanged, so refusal is correct. DOM text becomes **“Nước này chưa đúng luật.”**, but computed visibility is false and rect **0×0**; the text is absent in both screenshots. Expected: this distinct error remains readable in short landscape, consistent with the status policy that only duplicate turn copy is suppressed. Source still requests a short piece wiggle; this report does not claim that every feedback channel is absent. Suggested fix: retain visible compact error/status feedback in the short-landscape rule, or use a reserved visible error region. Landscape xiangqi showed the same hidden-text symptom once in `land1/xq-illegal.json`; only the chess reproduction was repeated in a fresh browser.

## Known items checked, including not reproduced

| Known item / source | This sweep | Evidence / limitation |
|---|---|---|
| G6fFUFU portrait fishing blank gap ≈170 px; POL2 | **Not reproduced at the stated size.** Info card bottom 572.6875; nearest upper buttons top 647: **74.3125 px** gap. Read/retrieve main row top 711: **138.3125 px**. Both fresh portrait runs agree. Residual whitespace is visible; no claim that POL2 has fixed it. | `service/{service-p1,service-p2}/summary.json`, initial PNGs |
| G6fFUFU quality card covering water | Reproduced, QA4-03; known, not a new discovery. | Two fresh portrait boots |
| G6fFUFU photo flat viewfinder | Reproduced in stage, QA4-04; known, port-double limit disclosed. | Two fresh portrait boots |
| POL2 presence | No existing POL2 marker in baseline `docs/qa` or service fishing/photo CSS. No fix certification. | `known-index.txt`; report's own later mentions are not baseline evidence |
| J13b/G17a “20 L3 middlegame searches” unstable timing case | **Not reproduced:** full required baseline run passed; 716 slices, p95 3.008 ms, max 4.947 ms. No rerun was substituted to hide a failure. TST1 retains ownership of remeasurement. | `node/base.log`, `node/ai-metrics.json` |
| ACT1 / ACT1F night outline and Knight silhouette | Night boards were playable/readable in the tested TIER1 lite views; art/silhouette acceptance and real-GPU cost remain untested. No new Knight/outline finding. | `known-index.txt`, board screenshots; `docs/ACT1F_REPORT.md` |
| ACT1F kite settle +307 ms | Original trace/ancestor unavailable and exact settle case not replayed; neither reproduced nor cleared. | `docs/ACT1F_REPORT.md`; diagnostic kite traces do not replace that case |
| J12a/J12b water-angle, remote, full-avatar hold and absolute request hygiene limits | No new water/hold finding from the selected samples; remote/full assets not covered. One smoke GLB abort retained below, consistent with the known J12 abort class. | `known-index.txt`, `node/base.log` full-hold skip, smoke summary |
| J13a solo leave-copy / adjudication mismatch | Known policy/copy issue; solo leave/resign exercised, online authority unavailable. Not promoted as a new finding or claimed fixed. | `docs/J13a_REPORT.md:147`; leave snapshots |
| G4eFUFU food gauge label wrapping | Outside the four activities and the internal fishing check; not tested or copied as an activity finding. | Task explicitly assigns it to POL2 |

The scoped ACT1/J12/J13/G17a open-item skim and KNOWLEDGE anchors are indexed in `known-index.txt`. Findings in historical reports are not being repaired or copied into new follow-up work under QA4.

## Console, requests and GLB hygiene

`console/summary.json` aggregates all **10 closed boots**, preserving first URL/step and deduplicating by kind/URL/error. Across the world and service runs: **0 pageerror, 0 console.error, 0 HTTP ≥400**; **0 GLB entries whose final recorded load is an error**. Service stages have no production GLB-loader claim. The only raw failed request across all boots is:

| First boot / step | Page URL | Failed request / error | Count | Outcome |
|---|---|---|---|---|
| smoke; boot/screenshot (game-shot does not expose a finer step) | `http://127.0.0.1:36771/index.html?quality=lite&timefreeze=1&time=10&weather=clear&aq=0&server=off&qa=1` | `http://127.0.0.1:36771/assets_lite/lechan.glb` — `net::ERR_ABORTED` | 1 | Later asset log succeeds; smoke exits 0. Known J12 transport/streaming abort class, not a confirmed new defect. |

Thus the stricter statement “zero failed same-origin requests of any kind” is **not** claimed, even though game-shot's final JS/GLB health gate passed. Evidence: `shots/smoke/summary.json`, per-world `health.json`/`journal.json`, per-service `summary.json`. Harness locator timeouts/queue exceptions are not browser page errors and are retained separately.

## Commands, exit codes and harness failures

All commands ran from `/work/repo` unless noted. Executable QA commands and process exits are in `commands.jsonl`; exact world action code, including failed attempts, is in `scripts/inputs/` and `world/*-batch.log`. A driver/batch process returning 0 does not imply every queued action passed: failed action results were explicitly inspected and the incomplete cells remain marked above.

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/act1_*.test.mjs tests/chess_*.test.mjs tests/j12a_*.test.mjs tests/j12b_*.test.mjs tests/j13a_xiangqi_rules.test.mjs tests/j13b_*.test.mjs tests/ds/xiangqi.test.mjs
```

| Command / invocation | Exit | Evidence / interpretation |
|---|---|---|
| `git tag noibo $(git rev-list --max-parents=0 HEAD)` | 0 | Local archive-root tag only, no push |
| Required serial suite above | **1** | 231 tests: 228 pass / 1 fail / 2 skip; `node/base.log` |
| `node /work/qa/rules-probes.mjs` | 0 | 30/30 independent probes; `node/probes.{log,json}` |
| `node --import ./tests/net/register.mjs /work/qa/regen-probe.mjs` ×2 | 0, 0 | External generator outputs match each other and differ from checked-in obstacle table; `node/regen{1,2}.log` |
| `node /opt/box/game-shot.mjs --name smoke --path "/index.html?quality=lite&timefreeze=1&time=10&weather=clear&aq=0&server=off" --shots 1 --out /work/evidence/qa4/shots --timeout-s 600 --ready-timeout-s 300` | 0 | First smoke entered game; 147.384 s; `shots/smoke/summary.json` |
| `python3 -m http.server 18440 --bind 127.0.0.1` | SIGTERM; stop command exit 0 | One static server; `server.log`; deliberately stopped after browser work |
| `node /work/qa/world-driver.mjs pc pc1` | 0 (stdin EOF/cleanup) | Setup boot; `world/pc1/{boot,health}.json` |
| `node /work/qa/world-driver.mjs pc pc2` | 0 | 3058.021 s; complete PC actions and preserved helper errors |
| `node /work/qa/world-driver.mjs portrait phone1` | 0 | 2390.857 s; partial phone fish/xq cells explicitly reported |
| `node /work/qa/world-driver.mjs landscape land1` | 0 | 674.885 s; both boards, cycles, clock, AI supplement |
| `node /work/qa/world-driver.mjs landscape land2` | 0 | 237.609 s; fresh six-step chess error reproduction; last boot began 09:47:12, before T+115 |
| `node /work/qa/service-probe.mjs portrait service-p1` | 0 | 11.609 s; real kit, full shift + photo known check |
| `node /work/qa/service-probe.mjs pc service-pc` | 0 | 9.611 s; same |
| `node /work/qa/service-probe.mjs portrait service-p2` | 0 | 12.983 s; fresh portrait repeat |
| `node /work/qa/service-probe.mjs pc service-pc2` | 0 | 9.592 s; fresh PC repeat, extra root/meter rectangle capture |
| `python3 /work/qa/next-batch.py <boot> <plan.json>`; `python3 /work/qa/issue.py <boot> <name> <action> <args>` | 0 for completed batches; action errors listed below | Exact plans and submitted code copied under `scripts/`; one pre-planned run is one boot sequence, not additional concurrent browsers |
| `python3 /work/qa/final-sequence.py`, `service-repeat.py`, `landscape-repeat.py` | 0, 0, 0 | Scheduling only; `final-sequence.log`, `service/repeat-wait.log`, `world/landscape-repeat.log` |
| `node --check /work/qa/actions.mjs`; `node --check /work/qa/service-probe.mjs`; `python3 -m py_compile /work/qa/next-batch.py /work/qa/issue.py` | 0 each | Helper syntax verification; no repository edit |
| `python3 /work/qa/aggregate-hygiene.py` | 0 | Final ten-boot `console/summary.json` |
| `node --test tests/j13b_ai.test.mjs --help` (accidental argument order) | interrupted; excluded | Started tests instead of help and was terminated; the required full suite is the sole baseline |
| Early ad-hoc helper Python formatting / inspection attempts | 1 (SyntaxError), then corrected | Harness construction/readout only; not game/test failures and not included as passing evidence |
| Final report validation (`validate-report.py`, scope/status and whitespace checks) | 0 | `report-validation.json`; no additional gameplay checks after cutoff |

Preserved action failures: `pc2/kite-quick-error.json` (Playwright stability wait); `pc2/fish-real-error.json` (initial cast timeout); `pc2/chess-resign-error.json` (off-screen unscrolled target, then retried correctly); `pc2/xq-entry-error.json`, `xq-entry-second-table-error.json`, `xq-cycles-error.json` (saved-game/entry state and waits, then explicit kind selection/retry); `phone1/xq-cycles-error.json` (transient missing #ctxBtn rect). Later `phone-state.json` showed idle, normal HUD and a visible 64×64 context button; no persistent soft-lock was reproduced. The PC `fish-failed.json` nested `no cast` outcome is also retained. These are not silently converted into product findings or completed coverage. Old queue waiters/native-phone plans that never executed are not counted as checks or boots.

## Limits and final scope

CPU SwiftShader/lite assets, one browser, muted automated input, no real GPU or owner art frames. No FPS, frame-time, draw-call performance or hardware performance conclusion. Actual native phone hook timing and complete successful fishing phase order remain unverified; manual kite stepping does not replace a successful native 60-frame flight. Camera/string/board geometry statements apply to recorded samples and selected locations only. The exact original ACT1 settle trace, distant/water-angle cases, full rigs, mobile hardware input latency, timed game expiry, `server=off` online/multiplayer paths and server-authoritative awards are not covered. Stage results are provisional and do not certify production v2 navigation/render/payout.

No new browser runs or check plans were started after the T+115 cutoff; the already-started fresh landscape sequence completed and closed at 09:51:10. All browsers used `finally` cleanup. Final scope check against local `noibo`: **exactly `docs/qa/QA4_REPORT.md`**; no gameplay or other repository file changed. Evidence remains below 250 MB; final helpers are copied to `scripts/`. The report is complete at the stated 82.0% coverage; findings are triage results and do not turn a completed sweep into NO-GO.

STATUS: GO
