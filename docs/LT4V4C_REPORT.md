# LT4V4C — client 4v4 Lạch Tray

Pinned base: f88fc05fb8abea1b40d748c4bdb3d3791c0a6a43. Branch: mac/LT4V4C. Implementation through 0929c40c9; the final report handoff is committed separately. Native arm64 Mac; no push, deployment, release, external network, asset change or child agents.

The detailed guide, client UI, local practice, tug controls and lazy furniture are implemented and committed. This is a reviewable client package, with **NO-GO for enabling the feature**: production PARTY/history integration, remote match poses, NPC fidelity and the low-tier spectator cap remain incomplete. The baseline/environment failures below are not the reason for that status.

E = /Users/macstudio/hp-world-work/jobs-out/LT4V4C.

Both client defaults remain false. Server activation still requires HPW_LT4V4=1. The penalty stub is unavailable even when its QA flag is selected. B2/B3 approval remains pending.

## What the owner sees

- Eight red/blue cushions in the existing dugouts, gold captain rims, and the guide stand to the right of the tunnel. Cushion tops are y2.70, above the existing y2.61/y2.58 chair pans. The local avatar sits on the cushion after the authoritative LOBBY confirmation.
- A lobby with team seats, NAMES-based names, ready/captain/host/newcomer/invite/NPC badges, host mode choice, ready, invite, room code, team search, queue, history and guide controls. Invitation, call, queue-turn and rejoin messages provide actions. When all seats are full, an unseated walker can join the queue from the dugouts; aggregate queue/calling data stays live and seated QUEUE is disabled. The existing validated gate shortcut is available.
- The primary guide contains all A1–A5, B1–B5 and C1–C5 sections in Vietnamese with faithful English: objective, 30-second PC/phone instructions, rules, tips and FAQ. Both input variants are reachable. Fifteen illustrated short cards and all A/B/C tutorial/stand rows are included: 33 S/T/N codes in total, plus 189 bilingual HUD strings.
- Local practice has Skip/Understood, correct-action advancement and five-second advancement. B's three steps run during the newcomer countdown. The common A introduction appears in the seated lobby; this is a deviation from placing both A and B into the same 15 seconds.
- Tug play has the shrinking ring, server judgements, unity/stamina, caller pace, brace warnings, round/rest timer and scores. Space, Shift, 1/2/3, G, held Tab and Esc are connected; touch controls have minimum 56-pixel targets. Ten distinct calibration taps retain their original DOM timestamps.
- Results show the server reward and daily total, praise, report and Block. Self/NPC rows are excluded; server-disconnected teammates and AWAY opponents cannot be reported as online. REWARD refreshes the reward display and calls the existing economy fetch. Rejoin and mate lost/back notices are handled.
- Spectators receive a compact score, clock, round dots and viewing chip from START/SPECTATE, with no player ring, stamina or input controls. A genuine W-stand spectator sequence is in the owner package.
- MATE_LOST/BACK now add/remove compatibility NPC proxy bodies and Neighbour labels immediately, including repeated notices. The original START npcMask stays immutable for result identity. Body and label transitions are covered by the event regressions; the existing owner sequences do not exercise a disconnect.

The images also show the incomplete remote visual integration: bot humans stand through lobby cushions and remain upright while pulling. Local pull/brace and compatibility NPC lean are implemented, but complete human/NPC cheer/console layers are not. These images are not visual approval.

## Module map and contracts

| Path | Responsibility |
|---|---|
| js/match4v4/flag.js, index.js | Default-off flags; small ONLINE loader; wait for server capability proof before importing the heavy client |
| client.js, model.js | Match lifecycle, vals decoding, input, seating, gamehooks pose, notices, optional integration ports |
| view.js, css/match4v4.css | DOM lobby/guide/tutorial/HUD/results; modal focus trap, Escape and arrow-key tabs |
| content.js, pictograms.js | Registered content tables and original shape-only illustrations |
| stage.js | 220/260 m build/release hysteresis; cushions, guide atlas, rope, marker, lines, rings, compatibility NPC instances |
| modes/index.js, modes/tug.js | Documented client mode interface, conditional penalty edge, authoritative beat timing |
| modes/penalty.js | R1 exact stub: export default null; // LT4V4B |
| tools/match4v4/owner_c.mjs, bot_c.mjs | Local PGlite/real socket capture and rendering/performance recipe |
| tests/match4v4/c_*.test.mjs | Flags, delivery, guide/text, stage, input, tutorial, build and mode contract regressions |

Only one ONLINE row was added to js/dot1.js. The solo list and static edges are byte-identical to the pinned base. CSS follows the existing feature pattern of appending a feature stylesheet link. No manifest change is needed: the merged match4v4 JSON glob includes all three new files.

The client mode default export is {id, modeId, install?(env), uninstall?(), create(env,start)}. Each instance provides tick(vals,serverMs), event(vals), key(e) returning handled, frame(dt,serverNow), hud(), tutorialSteps() and dispose(). env supplies ctx, match, field, registered content, tier, isTouch, scene, camera and rig; start supplies mySeat, netIds, npcMask, slot and matchRef. Install/uninstall follow each lazy stage lifetime. The contract test selects both flags and validates export/instance methods in a minimal spectator fixture; currently only tug is non-null. It does not prove penalty participant integration. B must replace the exact R1-stub assertions in c_flags/c_build and supply its complete environment fixture when it replaces the stub; C does not pre-create penalty gameplay.

No new protocol ids were allocated in C. The merged A contract stays PROTO_VERSION=1, CAPS.M4=128, ACTION.M4_ENTER=50, EVENT.M4_CAPS=100, C2S.MATCH_INPUT=0x15 and S2C.MATCH_STATE=0x8b. A proof is required before the client is created.

## TEXT RULE and detailed guide

Content tables are registered in content.js and passed by reference. New DOM text uses contentText/setUiText; atlas headings use drawUiText. Existing NAMES is the only player-name source. Pictograms use simple procedural geometry without text, digits or key glyphs; all 33 are checked by inspecting the canvas calls. Keys are empty shapes. Existing quick.json is unchanged.

Every client JS file passes the real checkContent(file, releaseText(file,source).check, rules, source) with errors=[] in c_guide. Content vi/en completeness, all section keys, card codes, HUD entries and quick phrases are asserted.

The guide remains long and readable: PC text is 16 px; phone text is at least 15 px. Browser measurements at 390×844, 360×640, 390×540 and 844×390 found no horizontal overflow; short/landscape guide controls had no target below 56 px. The dialog has keyboard trapping, focus restoration, accessible labels, tab/tabpanel roles and Escape handling.

## Displayed defaults and text corrections

These are the defaults shown to players; gameplay follows the merged A code. No balance constant was changed by C.

| Area | Displayed values / correction |
|---|---|
| Team and access | 4 seats/team; 8 total; captain is first/gold-rim seat; friend invitation holds a seat 90 s; private code has 4 digits; parties up to 4; at most 2 matches/channel |
| Lobby timing | Warning at 30 s and stand-up at 45 s once every other human is ready, at any headcount; normal/newcomer countdown 10/15 s |
| Location | Red u−23, blue u+23, guide RIGHT of tunnel u+7; tug on BOTH halves, one rope per half. Replaced “rope at the middle of the pitch” |
| Tug round | Best of 3; 75 s maximum per round; rest 10 s; lines 2 m from centre; base movement 0.08 m |
| Tug timing | Chậm/Vừa/Dồn periods 1200/900/700 ms; Chuẩn ±80 ms, Được ±180 ms; pace notice 2 s, minimum change gap 3 s |
| Stamina | Starts 100; drains 1/3/6 by pace; Brace restores 8; exhausted force is ONE HALF until stamina recovers to 30. The merged value is 50%, not 40% |
| Brace | Maximum 3 consecutive effective brace beats; fourth and later held beats neither pull nor brace; reset requires a beat with BRACE RELEASED. Replaced the draft's ambiguous “pull at least one beat” |
| Brace reduction | Each normal bracer reduces the opponent by 1/8; Bám trụ uses 7/40 per bracer. Unity multiplies force by 1.5 |
| Bám trụ / near | Corrected EVERY relevant 3 m reference to **1 m remaining to a 2 m line**, including tug.hold/tug.near, cards and English |
| Disconnect | Immediate NPC proxy; ONE 60 s rejoin window. C5 separates an ordinary per-turn timeout from disconnect, where the proxy acts immediately |
| Pairing | Age-group compatibility or friendship applies to random offers; blocked pairs are refused. Removed the unconditional random-pairing promise |
| Talents | OFF and no talent XP, matching merged A. Removed “same as club tournaments”, because club tournaments freeze modifiers; OFF versus frozen remains an owner question |
| Rewards | Win 2,000 đ / loss 1,000 đ; shared 10,000 đ/day across modes, reset at VN midnight; at least 2 real humans/team; no betting |
| Zero reward | No input 20 s or under 30% of a round's beats, early leave, playtime expiry, flagged inputs or aborted match. Winning alone does not promise money |
| Results and safety | Up to 3 praises/match, three fixed kinds; no self/NPC praise; report CHEATING/BAD_NAME/HARASSMENT/OTHER; added Block via ACTION.BLOCK_PLAYER; mic/free text off during a match |
| Penalty guide for B | 5–7 minutes; captain in first seat; 20 s to choose order; alternating kicks, 10 s per turn, 9 aim cells, wider dive; one Gold kick counts 2; unused Gold counts toward catch-up potential; sudden-death order cycles, no Gold; NPC never uses Gold |
| Controls | R ready, held Tab score/rules, Space/Dô tap, held Shift/Ghì brace, caller 1/2/3 pace, G team quick chat; penalty Q/Gold described for B |
| Editorial | Removed visible draft “[chốt]” markers and internal coordinate prose from player-facing guide; English tug title is **Rope Pull**, replacing “Heave-Ho Tug” |

A local repository/content name inventory found no separate conflicting title for “Kéo Co Hò Dô”, “Rope Pull” or “Chấm 11 Mét”. This is a local collision check only. External catalogue/trademark clearance was not performed because this job forbids external network access; no name-clearance claim is made.

B1_FEEDBACK.md's explicit owner answers were applied unchanged from field.js. Full solid pitch markings/goals/nets belong to B; C did not modify stadium art or field layout.

## A-fix

- js/shared/match4v4/tug.js:72: NEAR recipient changed from (marker>0 ? team0 : team1) to (marker<0 ? team0 : team1). NEAR now encourages the team approaching its winning line; HOLD remains for the losing side.
- Reproducer tests/match4v4/c_tug.test.mjs:36 drives both marker signs with the real shared engine. E/a-fix-near-before.log has 3 pass / 1 fail before the fix; E/a-fix-near-after.log has 4 pass. No other shared/server bug or feature was changed.

## Rendering measurements

All four measurements used tools/qa/gpulock.mjs, a phone viewport of 390×844, and recorded __hp.tier / __hp.gpu. GPU string: ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version).

| TIER | Idle calls / triangles | One match, 7 NPC | Two matches, 14 NPC | Stage update p95 |
|---|---:|---:|---:|---:|
| 0 | 2 / 158 | 7 / 6,473 | 12 / 12,788 | 0.10 ms |
| 1 | 2 / 158 | 7 / 6,473 | 12 / 12,788 | 0.10 ms |
| 2 | 2 / 158 | 7 / 7,721 | 12 / 15,284 | 0.10 ms |
| 3 | 2 / 158 | 7 / 7,721 | 12 / 15,284 | 0.10 ms |

Idle ≤3 and one-match ≤8 draw budgets pass for the owned stage meshes. The two-match source budget is ≤13; actual is 12, including compatibility NPC avatars. The 120-frame CPU sample measures the stage's rope/NPC update only, not all required human pose layers. No Three objects are allocated in the stage frame loop. Geometry, texture, materials and GPU instance buffers are released; disposal assertions include all instances.

The 8-player + 50-spectator fixture has 7 remote participants plus the local player. Existing remote rendering draws 40 actors at T0/1 and 57 at T2/3, with caps 40/96. The helper that selects 16 nearest spectators is tested, but is NOT integrated into the city's renderer. Therefore R16's production spectator cap is NOT PASS. T2/3 renderer.info reports a final composite pass, so those numbers are not misrepresented as city-wide draw/triangle totals. Receipts: E/metrics-t0..t3/capture-receipt.json.

## Owner package and visual review

Primary package: /Users/macstudio/hp-world-work/jobs-out/LT4V4C/owner/ . Final compact spectator and refreshed lobby stills come from owner-compact; capture-receipt.json records this supplement. Superseded owner-pre-review/owner-reviewed directories are not the handoff.

- 50 still JPEGs: PC/phone lobby, all three guide tabs with scroll captures, six A/B tutorial steps, T1/T3 close stand and distant panel, PC/phone results and compact spectator scores, B2 red/blue cushions, guide and rope.
- keo_co/: 450 JPEGs, 1280×720, q85, 15 fps, nominal 30.000 s encoding duration; capture loop wall time 29,980 ms. Actual spectator receiver: 3 node humans + 5 NPC, no active local seat, 121 SPECTATE messages recorded.
- keo_co_hud/: 150 JPEGs, 1280×720, 15 fps, 10.011 s wall time. keo_co_dt/: 150 JPEGs, 390×844, 15 fps, 10.001 s wall time. These use one rendered real human + 3 node bot humans + 4 NPC, MATCH_INPUT over real sockets.
- capture-receipt.json has errors=[] and records local source asset 404s. tom_tat.txt has 10 Vietnamese lines. Penalty guide screenshots opt into the third guide tab for review; no penalty gameplay is claimed.
- visual-self-check.json hashes every reviewed source image and records defects. All 828 images (800 owner, 27 tour, 1 water) were decoded into 43 contact sheets and all sheets opened and inspected; selected originals were also opened. This is full contact-sheet coverage, not a claim that all 750 video frames were individually opened at full resolution.
- Close furniture and guide are reviewable, phone UI wraps, ring/stamina/judgements change. Remote humans remain upright and clip the lobby cushions; high-tier NPC bases, cheer/console and the spectator cap remain incomplete. The wide W-stand view cannot certify detailed poses. These issues are retained in the visual verdict.

Recipe: timeout 5400 node tools/match4v4/owner_c.mjs --out <own E>/owner --tier 1. Use --stage-metrics --tier 0..3 for budgets; --tier 3 --no-video for the high-tier close atlas. The script owns ephemeral localhost servers, PGlite memory and socket fixture identities, blocks external requests and releases its browser/server/lease in finally. It obtains the actual frame-hook context so local poses match normal ONLINE integration.

The capture's explicit raw-socket QA adapter supplies transport that production net.match does not expose. It proves local gameplay/capture behavior, not complete shipping transport integration. No MP4 encoding was attempted; the laptop can encode the JPEG sequences. Use --no-video --spectator-still to capture the final compact score from a genuine spectator socket. The owner must review B2/B3 before any flag is enabled.

## Required validation

All new tests self-load tests/net/register.mjs as the FIRST statement, then dynamically import repository modules.

| Check | Result and evidence under E |
|---|---|
| Full focused C run, plain | 28/28, no skip, 259.727 s; c-final-plain.log |
| Full focused C run, preload | 28/28, no skip, 253.738 s; c-final-register.log |
| Mode contract, queue and presence regressions | Contract is included in the focused runs. queue-spectator-before.log and away-result-before.log fail before their fixes; both after-plain/after-register logs pass |
| Proxy body/label regression | proxy-before.log reproduces both failures; proxy-after-plain.log and proxy-after-register.log each pass 11/11. Lost/back updates preserve original NPCs and human result identity |
| A + C + gamehooks, preload | Earlier focused run 70/70; all-match-register.log. Later stage/bubble/contract additions were verified separately above |
| Fails on pinned base | c_delivery assertions fail 0/2 in both launch modes; fails-on-base-full.log / fails-on-base-register.log; current assertions pass |
| Plain existing gamehooks | 2 old failures reproduce on pinned base; registered version passes; base-gamehooks-plain.log / base-gamehooks-register.log |
| New source TEXT RULE | Every js/match4v4/** source errors=[] through real releaseText/checkContent; c_guide |
| i18n content / JS | Both --ci commands exit 0; i18n-content-complete.log / i18n-js-final.log. Existing global findings remain reported (167 content, 9035 JS); new table completeness is asserted separately |
| Brand | ci_brand_grep exit 0; brand-final.log, new content has 0 hits |
| planBuild default + phocang | New JSON and penalty stub resolve; errors exactly equal pinned base's THREE vase text findings. Strict errors=[] is NOT attained; plan-build.log / plan-build-base.log and c_build |
| waterbfs | Exit 0; waterbfs.log; image inspected |
| diag | Exit 1 only for local asset 404s; current diag.log and confirmed base-diag-confirm/diag.log show same class, zero listed gameplay/traffic invariant issues. An earlier base attempt timed out waiting for GPU and was rerun |
| tour | Exit 1 for source asset 404s on current and base; 27 current images inspected; tour.log / base-gates/tour.log |
| mp2_nonet | Exit 1 on both: existing js/net/session.js static request and source 404s; no WebSocket, no net panel, net=null. Solo dot1 byte-equality assertion passes |
| Git/write-set | diff --check clean; denied paths unchanged except the allowed shared A-fix; no assets/ASSETS_SHA change |

The three unchanged planner findings are js/nq/vase/overlay.js:52:20, :54:41 and :55:41, “source-context: UI text sink: source text”. The denied checker/build/vase files were not changed to suppress them.

## TEST_SELECT

The final whole selection ran after implementation commit 0929c40c9, covered all 31 changed paths and used a 7,200-second timeout. The final 28-test C set also passed independently in both launch modes.

Command: timeout 7200 node --import E/select-force-exit.mjs /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base f88fc05fb8abea1b40d748c4bdb3d3791c0a6a43 --run --test-timeout 180000

TEST_SELECT_INFO base=f88fc05fb8abea1b40d748c4bdb3d3791c0a6a43 changed=31 selected=574/1984 full=no graph_ms=772 parsed=5663 reparsed=5

**TEST_SELECT pass=5429 fail=55 files=573 ms=3585587 skip=21**

Evidence: test-select-final.log/.stderr. All 24 failing files are in the classified set; no new failing file. The additional NX140 async variant is covered by nx140-final-base.log; its isolated current rerun passes. The earlier NX265 transient timeout passes in this run.

The allowed Mac-wide slot wait ended at TEST_SELECT_WAIT_OVERFLOW 1200010 slots=5/6, then tests started. This 20-minute wait is not a NO-GO reason.

TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs — base/env: /proc is unavailable on macOS; laptop CI reruns it on Linux.

The previous whole selection, before the proxy-body/label fix, completed with the same 574-file choice:

**TEST_SELECT pass=5428 fail=53 files=573 ms=3682751 skip=21**

Evidence: test-select-complete.log/.stderr. Its 24 failing files were also classified against BASE.

Every selection uses an E-local Node loader that injects --test-force-exit into the selector's child test runner after a fixture left the first attempt hanging. This is the permitted fixture workaround; test assertions and selector choice were unchanged. Own-process cleanup evidence is in selector-process-cleanup.json.

Earlier completed selector, with a 10,800-second timeout:

Command: timeout 10800 node --import E/select-force-exit.mjs /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base f88fc05fb8abea1b40d748c4bdb3d3791c0a6a43 --run --test-timeout 180000

TEST_SELECT_INFO base=f88fc05fb8abea1b40d748c4bdb3d3791c0a6a43 changed=30 selected=560/1984 full=no graph_ms=690 parsed=5663 reparsed=8

**TEST_SELECT pass=5303 fail=46 files=559 ms=3482392 skip=21**

Full suite was never run. The selector's one Darwin watchdog exclusion is base/env and remains for Linux CI. Existing browser-driven selections ran headless as selected; they were not rejected due to the own-test Node scope. Mac-wide slot waits were allowed and are not a failure reason. SELECTOR_FULL_SKIPPED is not applicable: full=no.

The later one-line census incidental triggered a separate selector with --files tests/e10_hermetic_census.test.mjs --run and a 7,200-second timeout, same force-exit workaround:

TEST_SELECT_INFO base=files changed=1 selected=90/1984 full=no

**TEST_SELECT pass=1067 fail=29 files=89 ms=486918 skip=14**

Evidence: test-select-force.log/.stderr and test-select-census.log/.stderr.

## Selected failures classified against BASE

| Files | Classification / base evidence |
|---|---|
| server/test/i1a_economy.test.js | base/env: /work/i1a-restart missing; base-i1a.log |
| server/test/i1e_internal.test.js | base/env: /proc/self/task/.../children missing on macOS; base-i1e-internal.log |
| server/test/nx140_gateway_seq_fuzz.test.js | Baseline replay minimization and Mac child-rss-ceiling failures. The final async variant also fails on BASE at line33; its current isolated rerun passes, while sync minimization/seeded RSS fail on both. base-nx140.log, nx140-final-base.log, nx140-final-current.log |
| tests/e10_hermetic_census.test.mjs | Same two existing ungated actgear2/actgear2_rods Git inputs on base; base-selected-root-v2.log |
| tests/j11_phone_fit.test.mjs, tests/nx22_j11_scope.test.mjs | Same existing css/ui3/act-hobby.css:286 desktop-guard finding; base-selected-root-v2.log |
| tests/nx86_mackit_negative_fixture.test.mjs | Same Linux/process-supervisor assumptions fail on base; base-selected-root-v2.log |
| tests/v2/i1e_activation.test.mjs | Same /proc smoke cleanup failure on base |
| tests/v2/nx07_migration_scope.test.mjs, tests/v2/nx75_migration_fixture_lifetime.test.mjs | Same Linux-only supervisor/path/lifetime failures on base; base-selected-root-v2.log |
| tests/pages/build_pages.test.mjs, glb_parts.test.mjs, cifix111_rgclean3c_integration.test.mjs | Same planner/vase findings on base; base-selected-pages.log |
| tests/pages/rgclean3b_slice.test.mjs, rgclean3c_slice.test.mjs, rgclean3d_slice.test.mjs, rgclean3e_slice.test.mjs, rgclean3n_slice.test.mjs | Same diagnostic multiset growth from the three vase rows on base |
| tests/pages/rgclean3g_slice.test.mjs | Same pending-Promise/cancelled test behavior on base; base-selected-pages.log |
| tests/qa/nx265_d13_evidence.test.mjs | Main selector fixture timeout at line93. Isolated BASE and current both pass; base-nx265.log/current-nx265-rerun.log. Classified transient Mac timeout resolved on rerun |
| Census delta: tests/cifix73_hermetic_fixtures.test.mjs, cifix84_nqoc_env_gate.test.mjs, cifix94_nqocq3_input_contract.test.mjs, nx20_hermetic_inputs.test.mjs, nx225_hermetic_census.test.mjs | Added selection, same actgear2 census defects and fixture assumptions reproduce on BASE; base-census-delta.log |

All 24 failing files from the final 574-file selection have base or isolated rerun evidence. The earlier 560-file run and census delta together covered 25 failing files, including the NX265 timeout that has since passed. Their failures do not turn an otherwise completed deliverable into NO-GO; the incomplete client requirements below do.

## Incidental

tests/e10_hermetic_census.test.mjs:27 adds ONE allowlist row declaring c_flags.test.mjs's bounded immutable-base read for the solo import comparison. This exists only because the new test exists. It is within the user-authorized ≤10-line census exception. No assertion logic changed. Existing actgear2 census findings remain visible.

## Test oracles updated

None. No existing behavior assertion outside WRITE_SET was changed or weakened.

## Remaining integration and owner questions

1. **Production team quick chat is unavailable.** The merged net.match exposes enable/supported/send/on/serverNow/rttMs/enter, with no PARTY send/receive port. Optional clientPorts.phrase/onPhrase are implemented and exact teammate/phrase filtering, bubbles/feed and translation are tested. Production honestly shows unavailable. A's own report also records the server chat allowlist/REPORT integration blocker at docs/LT4V4A_REPORT.md:174. Denied js/net/** and server chat files were not edited.
2. **Authenticated history is unavailable.** There is no existing net.match.history/authenticated arbitrary-history fetch port. The history UI has loading/empty/error/success rendering, but production uses unavailable. No stored credentials, auth home or worker internals were read to work around the boundary.
3. **Remote poses, NPC base fidelity and spectator cap are incomplete.** Current public remote API does not provide arbitrary reversible match pose or per-spectator rendering controls. ra.hide shares block state and photoStage globally stages a photo, so neither is used as a destructive substitute. Humans remain upright; compatibility NPCs are not the requested npc4 GLB bases; round cheer/console is unfinished. The 16-nearest helper alone does not satisfy R16.
4. **Lobby integration gaps:** no sender INVITE acknowledgement/exact held-seat expiry or own queue-position response is available in merged vals; QUEUE_TURN and aggregate queue data exist. Current lobby UI does not claim a confirmed invite success or an exact own queue number. Post-result offline detection uses mate events, remote AWAY flags and available remote presence, rather than a dedicated participant online-status stream.
5. **Tutorial placement:** A runs in the lobby and B during the 15 s countdown, rather than six five-second steps in one countdown. Server newcomer controls B; localStorage is an A repeat hint. Complete per-mode tutorial-state semantics for B's penalty implementation remain with LT4V4B.
6. **Owner decisions still open:** keep talents OFF as merged, or freeze at match start like club tournaments (R17 question sent); confirm ≥2 real/team reward default; confirm zero reward on playtime expiry; confirm the renamed English title and external name check when network access is permitted. Current guide follows merged behavior without inventing a new server rule.
7. **Review gate:** owner B1 answers are applied; B2/B3 images now exist and await review. Neither client flag should be enabled. The package is a handoff for completing these requirements, not a completed release candidate.
8. **Penalty handoff needs further client work.** The shared participant freeze/labels, Space/Shift dispatch and central HUD still assume tug. The documented mode method signatures and null-stub build contract are present, but a non-tug participant positioning/input/HUD path must be completed before LT4V4B can be certified through this client. The minimal spectator contract test does not cover that path.

STATUS: NO-GO: production PARTY/history, remote poses, NPC fidelity and the spectator cap remain incomplete
