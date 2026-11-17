# LT4V4B — Chấm 11 Mét

Pinned base: `e97edfe565547d391d344ab85c865073bfece58e`. Branch: `mac/LT4V4B`. Native Darwin/arm64. Evidence root (`E`): `/Users/macstudio/hp-world-work/jobs-out/LT4V4B`.

The pure rules, server mode, client controls, two cameras and goal furniture are implemented behind the existing OFF defaults. The owner package is reviewable. **Complete gameplay certification is NO-GO:** remote human kick/dive/cheer bone layers require a renderer interface outside the permitted files. This is a deliverable limitation, independent of inherited macOS/base test failures. No flags were enabled for production.

## Delivered behavior

- `js/shared/match4v4/penalty.js`: frozen `PK`, seeded orders/coin/error/autopicks, timing/geometry/coverage, gold-aware early termination, cyclic sudden death and closed-form `ballAt(kick,t)` in seconds. No DOM, Three or Node imports.
- `server/src/game/match4v4/modes/penalty.js`: mode 2, ORDER/SHOT/DIVE/GOLD/GUESS 24–28, captain/role/turn validation, single locks, public gold, timeouts/NPCs, 20 s ORDER → ≤10 s CHOOSE → 3.5 s REVEAL, shared settlement result/stats. No talent reads or new payout path.
- `js/match4v4/modes/penalty.js`: captain orders; scene/pad mouse aim and finger drag; text-free needle/ring; Space/click/Sút, keypad and box taps; Q/star; guesses, locks, clock, outcomes and regular/sudden pair captions. C-T1–C-T3 practice consumes local input. Replay pair labels stay on the active turn after the second score update.
- Camera A is behind the spot, 1.8 m above the pitch, for choose/flight. B uses the approved W-stand camera after 1.25 s and repeats the same revealed kick, ball flight, dive and net deformation from a closed-form replay clock. Exponential interpolation uses 0.30 s and caps the frame step at 50 ms. Participant camera hooks release on disposal. Only the public name-tag mesh is temporarily suppressed; body/block/renderer pose state is untouched and tag visibility restores on disposal.
- Local and active compatibility NPC rigs have procedural leg/arm and cheer/console layers, keeper root arc/roll and recovery, ball flight, net impact bulge and frame/save deflection. Waiting NPCs use three once-baked shared pose geometries (neutral/cheer/console), with at most two waiting draws during opposing reactions and no per-frame NPC skinning. Authoritative human roles move to the approved spot/goal/waiting points and face correctly at either end. Remote human bone animation remains unavailable through the merged C/CF public renderer interface.
- `js/match4v4/pitch_goals.js` builds both white goals, shared cutout nets, one merged solid full-pitch line mesh and generic white balls only through penalty `install`. Resources, instancing buffers and camera/input hooks are released; install/release/rebuild is tested. Collision is unchanged, including posts.
- `content/match4v4/penalty_extra.json` supplies registered vi/en additions. All content/player text continues through named UiText factories and approved sinks. No C-owned JSON/checker was edited.

## Rule values and [chốt] decisions

D3 accepts the guide defaults; binding R6/R20 and the merged implementation take precedence over older prose.

| Rule | Implemented value |
| --- | --- |
| Teams/order | 4 seats/team; 5 kicks/team alternating; seeded coin chooses first team. Each five-entry kick and keeper order includes all four seats, exactly one repeated seat. Captain is seat 0 within each team; ORDER is PAUSED for up to 20 s. Auto order puts humans before NPCs. |
| Choose/reveal | 10,000 ms maximum choose; 3,500 ms reveal. Both choices are hidden and simultaneous; reveal follows both locks or deadline. |
| Aim | ax −1000…1000 spans ±4.758 m: mouth 7.32 m plus 15% of its width beyond each post. ay 0…1000 spans ground…2.806 m: 2.44 m plus 15% above. |
| Needle | Triangle period 1,400 ms, starts at turn+1,000 ms; green distance from 0.5 ≤0.08, yellow ≤0.22, red otherwise. Seeded independent Gaussian axes: σ 0.12 / 0.45 / 1.10 m. Flight 0.55 / 0.70 / 0.85 s. |
| Keeper [chốt] | 3×3 mouth grid; ring closes every 1,000 ms from turn+500 ms. Inclusive ±150 ms covers the chosen box plus its immediate left/right neighbours **in the same row**; edge columns have one neighbour. At 151 ms only the chosen box is covered. |
| Gold [chốt] | Once/team, publicly declared before locking the shot; goal=2, miss consumes it. No gold in sudden death; NPCs never declare it. |
| Geometry | First: centre outside the frame by >0.11 m → wide/over. Then: within the 0.12 m post/bar band → post/bar, no goal (post wins at corners). Otherwise covered box → save; else goal. |
| Early end R20 | Maximum catch-up = score + remaining regulation kicks +1 if gold is unused **and a regulation kick remains**. The 3–1, one-kick-left, unused-gold example continues. |
| Sudden death [chốt]/R20 | Equal regulation scores after five each → pairs. Reuse the ORDER lists cyclically, keep alternating; end only after equal kicks and unequal scores. No arbitrary sudden-death cap. |
| Timeout/NPC | Timeout aim is random in the inner 70% of the mouth; random press/box, seeded by seed/turn. NPC aim spread 78%, seeded action delay 1.3…5.1 s, no gold. Guessing changes no score/reward. |
| Press authority R6 | Existing A judge uses recv−Lsmooth with PONG/calibration seeding, EWMA, median-lag/outlier handling, recv−400…recv+30 bounds and ±40 ms claim deviation. Client sends the original DOM event.timeStamp. Penalty clock-snap threshold is green ≥80%; tug stays perfect ≥85%. |
| Goal furniture | Clear mouth 7.32×2.44 m, depth 2.0 m, white posts/bar diameter 0.12 m. Ball radius 0.11 m; original procedural panels, no brand/crest/design copy. |

The other accepted guide [chốt] values are inherited unchanged: invite seat 90 s; four-digit room code; non-ready warning/stand-up at 30/45 s when the others are ready; countdown 10 s or 15 s with a newcomer; tug round/rest 75/10 s and pace 1.2/0.9/0.7 s; tug brace reductions 1/8 per player or 7/40 near the line and half force at exhausted stamina; three fixed praise choices, maximum three recipients; microphone OFF in matches; shared 10,000 đ/day resets at midnight Vietnam; win/loss 2,000/1,000 đ; minimum two real humans/team for reward; R/Tab/Q/pace keys as documented. Shared guide atlas remains 512 px at T0/1, 1024 px at T2/3, plain beyond 15 m. B adds no reward policy and does not retune tug.

## B1 answer and owner package

Applied the attached 17/11 B1 answer: red dugout u−23, blue u+23, noticeboard u+7/right of tunnel, Kéo Co on both halves and **option (b), full pitch markings in solid lines**. The pinned `field.js` already matches, so it was not edited. Re-rendered `E/owner/B1/` (three plans); the approved positions also appear in B2 top-down overlays. The inherited straight tunnel obstruction is retained; the B1 outside-route/shortcut decision remains in force. No stadium-art file was edited.

`tools/match4v4/owner_b.mjs` owns ephemeral localhost servers, PGlite memory, both server flags and the local `?lt4v4=1&lt4v4pk=1` override. It uses one rendered websocket human, three Node bot humans and four seeded NPCs. The browser runs under `tools/qa/gpulock.mjs`, native ANGLE Metal; requests are limited to localhost/blob/data. Generated fixtures carry synthetic identities only. The explicit QA match transport adapter is documented: it does not certify the unavailable production PARTY/history or remote-rig ports inherited from C.

Reproduction: `HPW_NO_DEPLOY=1 timeout 5400 node tools/match4v4/owner_b.mjs --out <E>/owner --tier 1`; use `--tier 3 --metrics` for high-tier details and `--tier 0|2 --metrics --stats-only` for the other budgets.

- `E/owner/B2/`: W-stand, behind-goal and top-down B1 overlay at T1/T3.
- `E/owner/B3/`: posts/net/line close-ups and rear nets at T1/T3, day/night.
- `E/owner/hud/`: ORDER, kicker/keeper/waiting on PC and phone; `ket_qua_t1.jpg` shows a real settled result.
- `E/owner/pk_live/`: 579 JPEG frames, each actual 1280×720, q85, nominal 15 fps, 38.600 s. The 450 original GPU captures span 38.598 s; nearest-frame repeats preserve real time. This does not claim 15 new GPU captures per second.
- `E/owner/tom_tat.txt`: Vietnamese, at most 12 lines. `visual-self-check.json`, `capture-t0..t3.json`, `E/review/manifest.json` and `E/owner-frame-audit.json` provide image/source hashes, dimensions and observations.
- All 632 retained images were reviewed through 32 final contact sheets (25 owner stills +579 live +27 tour +1 water). Twelve representative originals were opened at full resolution, including NPC cheer/console, phone roles, gold/save/post and night detail. Every retained image hash and all four receipts’ source hashes match current runtime commit `948537f1e`. Observations, minor aliasing, edge-cropped neighbour labels and the inherited faint welcome toast remain in the self-check.

The recorded sample finishes red 3–4 blue and emits the existing REWARD event to the rendered Red player with 1,000 đ/today 1,000 đ and three praise opportunities. The video demonstrates A/B cameras, a goal, save, post and public Phát Vàng; it is not a claim of sudden-death footage or remote-human bone-animation completion. The laptop can encode the JPEG sequence; no MP4 or release was produced.

## Furniture budgets

Measured `__hp.tier` and `__hp.gpu`: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`, Darwin arm64, gpulock. Renderer-isolated counts include **both goals, all solid full-field markings, both nets and both balls**. Actors/stage/city are excluded from this furniture-only cap.

| TIER | Draw calls | Triangles | RGBA texture bytes | With mipmaps, upper estimate | Rear net grid |
| --- | ---: | ---: | ---: | ---: | --- |
| T0 | 4 | 2,610 | 16,384 | 21,846 | 24×8 |
| T1 | 4 | 2,610 | 16,384 | 21,846 | 24×8 |
| T2 | 4 | 6,466 | 65,536 | 87,382 | 48×16 |
| T3 | 4 | 6,466 | 65,536 | 87,382 | 48×16 |

T1 passes ≤+6 draws. Nets use one shared alpha-cutout material; the line mesh is one draw. Post/bar geometry is merged; balls share one instanced draw. Existing C's city spectator-cap and high-tier npc4-base limitations remain visible; furniture counts do not certify those inherited actor budgets.

## Hidden choices and protocol

No wire id was added. Preserved A's PROTO_VERSION=1, CAPS.M4=128, ACTION.M4_ENTER=50, EVENT.M4_CAPS=100, C2S.MATCH_INPUT=0x15, S2C.MATCH_STATE=0x8b. Inputs 24–28 and penalty events 32–39 travel inside existing match vals. These are the merged D2 assignments; B did not edit protocol/codec/net/gateway.

TICK is exactly 24 public i32 values: phase/turn/first/team/current roles, kicks/score, used/active gold, lock bits, choose/needle/ring/reveal clocks, sudden/order locks and public packed orders. It contains no aim, keeper box, private error, shot press or dive press. The first REVEAL event carries the outcome, p, zone, box, both judged press times, gold/points and flight clock. GOLD is delivered to everyone, including the keeper, before any reveal.

Tests audit all actual worker recipient payloads plus spectator encoding, changing hidden shot/dive values and comparing every encoded byte. A real PGlite gateway test copies and decodes every outgoing packet for all eight connections: before the second lock each match TICK can change only its public lock bit, no REVEAL occurs, and all eight see GOLD. Wrong role/seat, repeated locks, stale turn, invalid order and NPC declarations are refused. Timeout and disconnect proxy tests keep choices private.

## A-fix / C-fix

Each framework edit has a behavioral regression that fails with the pinned old source. No framework feature was added.

| Type | Files / reason | Red proof / regression |
| --- | --- | --- |
| A-fix | `server/src/game/match4v4/runtime.js`: ORDER and waiting penalty seats were becoming AFK before any mandatory action; only actual role opportunities count. Rejected packets no longer refresh activity. Turn transitions move actual human bodies to current roles. | `E/a-fixes-on-base.log`; `server/test/m4_penalty_runtime.test.js:27`, :33, :41, :46 |
| A-fix | `placement.js`: current-role placement and yaw toward goal/spot at both ends; replaces permanent captain-start positions. | `E/a-fixes-on-base.log`, `E/yaw-on-base.log`; `m4_penalty_runtime.test.js:18`, :33 |
| A-fix R6 | `judging.js`, `js/shared/match4v4/autotap.js`, `runtime.js`: green detection uses the required 80% threshold while tug retains 85%; SHOT feeds judged samples. | `E/a-fixes-on-base.log`, `E/green-threshold-before.log`; `m4_penalty_runtime.test.js:12` |
| C-fix | `js/match4v4/client.js`: C-T1 Space, C-T2 keypad and C-T3 Q were routed as tug actions; now consume local practice and render its penalty descriptor. | `E/c-practice-on-base.log`; `tests/match4v4/b_integration.test.mjs:34` |
| C-fix | `js/match4v4/view.js`: shared mode HUD variables were all passed to each strict UiText template, throwing on keys without those placeholders; format only its actual placeholders. | `E/c-view-on-base.log`; real registry integration and the existing c_modes tests |

Own visual fixes also have before/after evidence: early-ending notice timing, focused tags, touch guidance, real 720p captures after phone viewports, replay pair numbering (`pair-label-before.log` / `pair-caption-before.log` / `pair-label-after.log`), and an actual B-camera replay plus waiting-NPC reactions (`replay-celebration-before.log`: 0 pass/2 fail → `replay-celebration-after.log`: 12/12 pass).

## Test oracles updated

The user's 14/11 oracle exception and binding R1 require replacing the null stub with the real B mode. Only assertions pinning the explicitly superseded state changed:

| Current file:line | Before → after | Authority |
| --- | --- | --- |
| `tests/match4v4/c_flags.test.mjs:31` | Enabled registry `['tug']` → `['tug','penalty']` | R1 real B implementation; OFF assertion unchanged |
| `tests/match4v4/c_flags.test.mjs:33` | Exact null-stub source → modeId 2 and callable create | R1 |
| `tests/match4v4/c_build.test.mjs:8` | Exact `export default null; // LT4V4B` → real id/modeId implementation | R1 |
| `tests/match4v4/c_build.test.mjs:6` | Old C/CF base d5d346… → pinned e97edfe… | Explicit MAC BASE RULE |
| `tests/match4v4/a_runtime.test.mjs:53` | Enabled loader null/warn=1 → modeId 2/warn=0; OFF remains null | R1 and new server mode |

Descriptions were adjusted to match those assertions. No test was deleted and unrelated assertions were retained.

## Validation

All commands use local fixtures and bounded timeouts. New `tests/match4v4/b_*.test.mjs` self-load the register as their first statement and dynamically import repository modules afterward.

| Gate | Result / evidence |
| --- | --- |
| Fails-on-base | `E/fails-on-base.log`: four primary B contracts fail on the exact pinned base (rules/server/furniture absent and client is the R1 stub). The A/C red proofs above independently reproduce framework defects. |
| All match4v4 tests, plain Node | 93/93 pass, zero skipped/cancelled; `E/match4v4-plain-final.log`, 227.070 s |
| All match4v4 tests, explicit register preload | 93/93 pass, zero skipped/cancelled; `E/match4v4-preload-final.log`, 225.025 s |
| B tests + server penalty, plain/preload | 46/46 pass in each configuration; `E/focus-current-final.log`, `E/focus-preload-final.log` |
| Server m4_* scope | 46/46 pass, `E/server-m4-final.log` |
| `node tools/check_i18n_content.mjs --ci` | exit 0; 425 files, inherited 167 findings, no growth (`i18n-content-final.log`) |
| `node tools/check_i18n_js.mjs --ci` | exit 0; inherited 9,035 strict findings (`i18n-js-final.log`) |
| `node tools/ci_brand_grep.mjs` | exit 0; content 0 hits/65 files, existing encoded inventories retained (`brand-final.log`) |
| Real checkContent(releaseText) for owned content/client sources | Every errors=[] (`text-release-final.log`); no checker exemptions |
| planBuild default + phocang | Both errors=[] in each final client run (`LT4V4CF_PLAN` lines in plain/preload logs) |
| `node tools/waterbfs.mjs` | Pass; all five destinations reachable; generated image inspected (`waterbfs.log`, `water/water_debug.png`) |
| `node tools/diag.mjs` via local Metal harness | base/env: candidate and exact base each have seven console 404 findings, identical eight missing paths/12 HTTP errors; traffic invariants all zero. No candidate-only missing path. |
| `node tools/tour.mjs` via local Metal harness | 27 images inspected. Candidate missing paths are a subset of base, no candidate-only path (19 vs 21 HTTP errors). Penalty is never requested with flags OFF. |
| Selector | exit 1; 4,843 pass, 60 failed assertions +2 cancellations, 20 skipped; all failures reproduce on the pinned base (`test-select.log`, `selector-base-comparison.json`) |

`npm --prefix server test` expands to every `test/*.test.js`, so the manual required m4 regression scope used `node --test server/test/m4_*.test.js` (46 tests) instead. The broader server tests selected by test_select are run as selected. The full project suite was never run. Existing browser-driven selected regressions run headless as allowed by the MAC regression-scope rule.

## Selector and base/env classification

Executed the required pinned selector with a 10,800 s timeout, `HPW_NO_DEPLOY=1`, an owned TMPDIR and `--test-timeout 180000`. Command: `node --import E/select-force-exit.mjs /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base e97edfe565547d391d344ab85c865073bfece58e --run --test-timeout 180000`. The wrapper adds Node's `--test-force-exit` only to spawned test children, as authorized for fixture hangs. An initial partial run was restarted after correcting that wrapper; the own-descendant/cwd audit is retained in `selector-restart-process-audit.json`.

The Mac-wide slot wait was 318,936 ms, slot 3/6; it is not a failure. Initial selection: 22 changed files, 516 selected of 2,021, full=no. Final line: `TEST_SELECT pass=4843 fail=62 files=515 ms=3828907 skip=20`. Exit 1. The 515 executed files plus the prescribed Darwin watchdog skip account for all 516 selected files.

Base/env failures are kept visible, not rewritten:

- NX86 supervisor's missing Darwin `prctl` (four selected failures); the two explicit pool cases pass in the real checkout. The sparse base audit's missing local-only mac_gpulock helper produces extra **base-audit-only** pool failures and is not attributed to this change.
- G3a/G3c/G4a…G4e and NX21 port-isolation assertions: inherited offGraph/frozen-hash mismatch including `NX21_UNKNOWN_EDGE js/lm/index.js -> import('./' + file) @9343` and food-module offGraph entries. Same selected assertion failures reproduce on pinned base; denied stadium/checkers were not edited.
- NX07/NX75 and I1e activation: Linux `/proc`/subreaper fixtures fail on Darwin. The I1e base audit gives only its own `node -e` descendants a bounded self-expiry; it still fails at the identical `/proc` read before cleanup. The expiry audit is retained.
- `tests/pages/build_pages.test.mjs:175`: inherited CDE ledger mismatch, `D_portrait_man_ga.webp` is 10,650 bytes versus ledger 42,648. The identical assertion runs against pinned-base Git objects (`selector-pages-build-base.log`; explicit HEAD→base Git-view preload, assertions unchanged). The required planBuild errors remain empty; this is a separate provenance assertion.
- `tests/pages/rgclean3g_slice.test.mjs:193` and :243: two pending-promise cancellations reproduce identically in current and pinned-source audit (`selector-rgclean-current.log`, `selector-rgclean-base.log`).
- `server/test/i1a_economy.test.js:50` and `i1e_internal.test.js:24`: exact base/current failures on missing `/work` and `/proc/self/task/<pid>/children` (`selector-server-env-base.log`, `selector-server-env-current.log`).
- `server/test/nx140_gateway_seq_fuzz.test.js:9`, :24 and :39: both negative controls fail replay verification; the clean run reports `child-rss-ceiling` at `resource-baseline` on native arm64. All three assertions reproduce on the exact pinned base with the same Node/runtime arguments (`selector-nx140-base.log`); sanitized memory/replay summaries are retained in `nx140-base-env-summary.json`. No memory limit was raised.
- `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is the selector's prescribed base/env skip; laptop CI re-runs it on Linux.

The comparison audit deduplicates the runner’s nested failure reports into 58 file/line/name entries across 17 files; all 58 match pinned-base failures and their causes. There are no unmatched candidate failures (`selector-base-comparison.json`). The selector’s fail=62 includes two pending-promise cancellations and nested parent failures. Source-root/process-id paths and the NX140 synthetic evidence-directory field are the only normalization used when comparing causes. A supplemental NX21 source-export check filled one absent sparse-audit fixture from the exact pinned Git object and then reproduced the same missing `tools/js/mapdata.js` error (`selector-nx21-source-base.log`, `base-filled-paths.jsonl`).

The final selection preview includes 23 changed paths after adding this report, still 516/2,021 with full=false; added/removed selected tests are both empty (`selector-preview-final.json`, `selector-final-delta.json`). The long selector had already read the affected client tests before the final replay/pair-label refinements. The final 93/93 plain and 93/93 preload match4v4 runs, plus the final 46/46 B/server-penalty runs in each configuration, validate those later source changes. No second broad selector or full suite was run.

Native diag/tour base overlays serve exact pinned Git blobs for changed paths and byte-identical files otherwise; absent-base files remain 404. HTTP/source receipts and `base-env-qa.json` show no candidate-only missing asset path. No asset or asset pin was modified to suppress those findings. These baseline/environment failures are not the NO-GO reason.

## Incidental

None. No census/registry fixture needed an incidental edit.

## Remaining gaps and owner decisions

1. **Remote human animation:** C/CF exposes poseOf/debug snapshots, not reversible actor rig/bone handles. Actual remote humans stand at correct server roles/yaws but lack procedural kick/run-up/dive/cheer layers. Denied `js/net/**` was not edited; ra.hide shares block state and photoStage owns global staging, so neither is an acceptable match-pose hook. This leaves task 3 incomplete.
2. **Inherited NPC fidelity:** local, active and waiting compatibility NPC reactions are implemented. The requested high-tier npc4 GLB bases remain unavailable through C/CF’s standalone factory. B retains that documented compatibility model and does not replace remote human bodies.
3. **Inherited production integration:** PARTY/history ports, city spectator cap and prior stadium-art/tunnel issues remain as recorded by A/C/CF. The owner adapter is local QA evidence, not a production integration claim.
4. **B2 → B3 approval:** owner must review the attached massing/details before enabling either flag. Marking option is already answered **(b), full solid**; it is not re-opened. Confirm the retained inclusive ±150 ms same-row left/right keeper coverage if revising balance.
5. **Owner defaults retained:** minimum two real humans/team and zero AFK/left-early/playtime rewards remain the merged defaults; talents stay OFF. External title clearance remains C's open question under the no-network rule (current English titles are Rope Pull / Penalty Spot).
6. **C wording fixes to schedule separately:** existing `hud.json` pk.bar describes “Vọt xà”/over rather than a bar impact; B supplies distinct bar/over labels in penalty_extra without changing C JSON. The guide's “5–7 minutes” estimate exceeds the explicit 20 + 10×(10+3.5) = 155 s regulation maximum before shared countdown/result windows; sudden death can extend it. The explicit task timing was implemented.

Owned test scratch under `~/hp-world-work/tmp/LT4V4B` was removed after all command sessions completed and a cwd audit found no process using it (`temp-cleanup-process-audit.json`). No process was signalled during final cleanup.

Both `LT4V4_DEFAULT` and `LT4V4_PENALTY_DEFAULT` remain false; server still requires `HPW_LT4V4=1 HPW_LT4V4_PENALTY=1`, and local review additionally uses `?lt4v4=1&lt4v4pk=1`. Only the owner can authorize flipping production defaults after the gaps and B1→B3 review are resolved. No push, deploy, release, external network call, Meshy call, child agent, ASSETS_SHA or collision change.

STATUS: NO-GO: remote-human kick/dive/cheer poses require a renderer interface outside the permitted files
