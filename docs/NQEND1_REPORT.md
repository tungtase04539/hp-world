# NQEND1 — trường Ngô Quyền, nghiệm thu A–C

Base: `ff5fc93b148387af7e0b5af52a9be27516d7a7b7`. Branch: `mac/NQEND1`.
Code/package candidate: **SHIPPABLE `1698461c2dd28011ec34231266b3fef6f773d72e`**.
A–C: DONE and accepted. D–F: NOT DONE, as detailed below.

## Delivered items

**A — D4-4, D4-5, D4-6.** The old anchors were on the sealed upper loggia, without an authored connecting stair. Used the owner's explicitly permitted anchor-relocation option: three spare bays on the reachable ground loggia, with matching rectangular D4 doors. Kept room IDs, labels, room-floor metadata and the older upper-loggia collision decision. Only `door.x/y/z` changed in entries.json; yaw remains 96.407°.

| Entry | Old anchor (x,y,z) | Reachable anchor (x,y,z) |
|---|---|---|
| D4-4 | −197.799, 6.58, 311.341 | −198.082, 2.08, 308.813 |
| D4-5 | −198.366, 6.58, 306.285 | −198.650, 2.08, 303.758 |
| D4-6 | −199.218, 6.58, 298.702 | −199.502, 2.08, 296.175 |

The new movement regression walks from the north loggia to all three doors and back on T1/T3, checks the actual nearest interaction, supported approach/exit, and zero rescue. Base fails in both Node modes. Packaged proof uses real E entry/E exit on PC and context-button taps for both on T1. Baseline attempts yield no D4-4/5/6 entry (phone can incorrectly find lower offices 2/3 after falling to the reachable floor). Final: 3/3 correct offices entered and exited on each tier, exact exit height 2.08 m, zero failures. The ten-room A+B acceptance has 20/20 successful entries/exits and supported return positions. A2-2 returns to the existing stair tread at 6.288333 m rather than its 6.13 m anchor; this is identical on base and supported, with no change to the stair or anchor.

**B — seven remaining cream cards.** Added seven real wall apertures with opaque room backing, green frames/glass and existing plates/chevrons: rectangular gym entry in D2's west wall, two arched A2 hall entries behind J2's arcade, four shallow arched P24–P27 entries on D6's **inner** upper-corridor wall. N101/N103 show that inner wall and rectangular iron grille; D6's nine tall courtyard windows remain intact. The grille is an original drawing in the existing atlas. Openings 315 → 322; cream cards 7 → 0; all 47 entry anchors match a modeled door within 2 mm. Production entry behavior is retained. Classrooms that spawn beside seats use their existing Escape / touch hub “leave” control; this does not change the room implementation.

**C — upper corridor camera.** Five declared campus camera volumes cover D7–J1–D6 and D6–J2–D8. They reuse `cam_stairs` and actual emitted faces; no new renderer callback or visibility override. Corridor transition easing retains the 1.1 m minimum boom. A cached installation bound skips all terrace/hall scanning on city frames and invalidates when terraces are added. `js/main.js` remains byte-identical, exactly 1798 lines. The Node regression checks visibility and four near-plane corners over 887 samples per direction/tier; the outside regression retains 300 exact city/yard/ground camera frames and asserts geometry visibility for the 200 deliberately changed upper frames.

| Real input / direction | Base hidden / observed frames | Final hidden / observed frames |
|---|---:|---:|
| T3 keyboard, forward | 20 / 1306 | 0 / 1313 |
| T3 keyboard, reverse | 46 / 1314 | 0 / 1314 |
| T1 touch, forward | 235 / 1600 | 0 / 1601 |
| T1 touch, reverse | 596 / 1604 | 0 / 1601 |

T1 uses actual CDP touch gestures/joystick in a portrait viewport, so its baseline is different from the older keyboard-driven phone estimate in the task. Both directions cross both junctions using the production camera and movement; only initial placement uses the QA hook. Real renderer: Apple M5 Ultra / ANGLE Metal. These are phone-tier emulation captures on the Mac, not physical-phone color certification.

## NOT DONE

- **D:** exact 18:30–06:00 closure, event-room exception and leaf state switch were not implemented. Existing stable per-opening light flags remain. The existing emission wiring does not provide the requested clock-and-event leaf state; no partial shader/builder change was shipped. Day/night yard sheets show current behavior, not a closure acceptance.
- **E:** no calibrated ±8/channel T1/T3 paint correction or thinner kick-panel beading. Existing paint settings remain; P11/P32 identical-light views are included as outstanding evidence. The seven new B doors reuse those settings.
- **F:** no completed production-camera audit covering every narrow D1/D4/D6/gate-lodge 90° leaf. Existing leaf rules remain. C's corridor near-plane checks do not certify every F door. Frontal D6 interaction views remain tight to the glazing; those views are not accepted as a global F fix.

## Census and provenance

| Tier | Pinned base | A | B | Final | Draw calls |
|---|---:|---:|---:|---:|---:|
| 0 | 12505 | +6 | +207 | 12718 | 8 |
| 1 | 12559 | +6 | +207 | 12772 | 8 |
| 2 | 28750 | +16 | +367 | 29133 | 8 |
| 3 | 32238 | +16 | +367 | 32621 | 8 |

C adds zero triangles. Caps: T1 12709 → **12922 = 12772 + 150**; T3 32738 → **33121 = 32621 + 500**. All tiers: invalid positions, bad normals, degenerates, duplicate faces, out-of-lot faces and coplanar overlaps = 0. Shared counts rebased once after A+B. Whole landmark ledger 137730/322793 → 137943/323176 (T1/T3).

Collision has **zero delta**, canonical hash `93f09f4b04380bdd051b46f9dfe5333afdef0f8f31bcac2770b063715266de7d`. Walking hash unchanged: `3546748a5e394f468bc4fbf5c4ce54f45f03529dc8cc2cacdb5e55b1bbea7700`. No collision pin was rebased.

All changed geometry pins use `tools/qa/integ2/census.mjs` quantisation at 1e-5, preserving ordered position/normal/colour/UV attributes. **Windows verified: NO for every new hash below; orchestrator must verify on Windows.** Exact-hunk `beforeNQEND1(source,file)` restores each modified runtime source and registry byte to the pinned base; composed into STAIRCAM1 and CVHFLAG1 provenance. Pinned Git inputs are declared in E10 `CENSUS_ALLOW`.

| Pin / tier | Old → new SHA-256 | Windows verified |
|---|---|---|
| Preserved non-boundary / T0 | `500110226cf80a0cbb01585f19c33230146554bd07fe7fdf1110cb3b8aadfa68` → `80030f71dd4668b5593cbff24be76291dbaa3296da028b8cce8793eb0f25aeb6` | No |
| Preserved non-boundary / T1 | `5615fd134bd370044e75ec7e10d8fe93cde26d877b1f8b912dbdbef604a8790a` → `127fdd1168f47435a3d505096eef1bfb2f27537d75964dae557323656970e050` | No |
| Preserved non-boundary / T2 | `0d485cff7c781b5337bf9c55457e870127725f2bb4ceaab0db90e41f49239021` → `3585b1452bf9616421ba594f91b760d069eb229b371c641b2c392767c396048d` | No |
| Preserved non-boundary / T3 | `b2c991ee5f67a2633eff6e29ab5050b81e68eb150550949e55154338d38f72c1` → `6f25b08f7f3c80d05cb2d31e014d6d0bfaec06a412d7579983da34ae09c37503` | No |

| Pin / tier | Old → new SHA-256 | Windows verified |
|---|---|---|
| Non-flag / T1 | `84dd0d1e95630bfb7a09617b69f33d6cbe7ec9158eef7253c629a92a7fc924da` → `1a53de71954ab3872790d891d70b0ba14ab10d8ca545b7ce966488878f173547` | No |
| Non-flag / T3 | `0131fe94383803d0e6eeb7ce9e1a4a7e01472c3b3df32bcbbbe60546940c4990` → `fb9adf527f234404943b9889ebf1b58f131b278fc83623035dcfcc149384c839` | No |

## Test oracles updated

Authority: owner NQEND1 A permits relocation; B requires removal of all seven cream cards; C mandates the upper corridor camera behavior; Rules explicitly require the final shared campus count/cap rebase. No unrelated behavior assertion was removed.

| File:line | Before → after / authority |
|---|---|
| tests/nq/nqenter1_rooms.test.mjs:21 | D4-4/5/6 anchor floor follows room metadata → ground anchor 2.08, room metadata retained (A). |
| tests/nq/integ2_door_cards.test.mjs:16,22,31 | 7 cream cards / 40 modeled entries → 0 / 47; matched door requirement retained (B). |
| tests/nqwin1_facades.test.mjs:12,17 | 315 survey openings → original survey + 3 D4 type substitutions + 7 explicit portals = 322 (A+B). Original historical 40-anchor fixture is still tested. |
| tests/nqwin2_budget.test.mjs:19,21,31,40,54 | Original 3000/12000 window allowance unchanged after subtracting separately measured +213/+383; opening rays 3780→3864, omitted backing failures 2520→2576, omitted glass failures 1260→1288; street-shutter guard still covers all 36 D1 shutters (B adds a separate gym cutout). |
| tests/hff_nq_camera.test.mjs:234 | Upper stop test expected a hidden frame/long boom → upper visibility/compact boom; original stop-and-release checks retained on ground D8 veranda (C). |
| tests/staircam1_camera.test.mjs:32,38 | 500 outside-stair exact frames → 300 exact unaffected frames + 200 upper frames checked for visibility, minimum boom and actual geometry (C). |
| tests/nqcampus4c_detail.test.mjs:130 | T1/T3 12559/32238→12772/32621; deltas 4544/16963→4757/17346; caps 12709/32738→12922/33121 (shared counts). |
| tests/nqcampus4_layout.test.mjs:118 | Same cap update; all geometry checks retained. |
| tests/nqcampus_geometry.test.mjs:48 | Same cap update; installed geometry checks retained. |
| tests/nx142_lm_budget.test.mjs:22,122 | Same campus caps; campus delta 4771/17272→4984/17655. |
| tests/lm/nhaken2g_caps.test.mjs:26 | Whole LM totals 137730/322793→137943/323176. |
| tests/nq/nqflagfix.test.mjs:57 | Campus 12559/32238→12772/32621; cloth assertions retained. |
| tests/nq/nqgate1fufu.test.mjs:109 | Four-tier totals 12505/12559/28750/32238→12718/12772/29133/32621. |
| tests/nq/flaggame.test.mjs:73,82 | Same T1/T3 total delta; non-flag canonical hashes below updated; flag geometry unchanged. |
| tests/trong1_drum.test.mjs:61,63 | Same caps; unrelated non-drum allowance 3661→3874 (+213 T1), original drum cap retained. |
| tests/nq/integ2_shell.test.mjs:10 | Existing additive ledger +[213,213,383,383], exact final totals; roof/fence integrity retained. |
| tests/nqwall1_stairwell_closed.test.mjs:21 | Stair-free replay 12439/31866→12652/32249, preserving original STAIRCAM1 120/372 delta. |
| tests/nq/nqgate1.test.mjs:153 | Same caps; gate behavior unchanged. |
| tests/nqfinal_ceilings.test.mjs:33 | Opening count 315→322; all ceiling and negative backing controls retained (B). |
| tests/nqfinal_window_backs.test.mjs:20 | Opening count 315→322; 3780→3864 rays; all shutter and negative backface controls retained (B). |
| tests/nqroof1_envelope.test.mjs:86 | Same caps; roof assertions unchanged. |
| tests/nqfence1_preserved_features.json:4 | Four canonical non-boundary hashes updated for A+B, old values and exact delta retained in provenance. |
| tests/cvhflag1_runtime.test.mjs:100 | Subtract only NQEND1's 213/383 before its historical ledger comparison; inherited base discrepancies stay identical and visible. |
| tests/cvhflag1_oracles.mjs:2,11 | Compose exact NQEND1 undo before existing source oracle. |
| tests/staircam1_provenance.test.mjs:8,14 | Compose exact NQEND1 undo before existing source oracle. |
| tests/e10_hermetic_census.test.mjs:16 | Declare new provenance test's pinned Git inputs. |

## Incidental

Outside the main write set, within the owner's shared-census allowance: `js/lm/registry.js:64` campus cap row + provenance comment; `tools/qa/nqcampus/probe.mjs:225,247` the same two numeric caps; `tools/qa/i1_offgraph.mjs:36` registry source hash + provenance comment. Six changed/added logical lines total; no assertion logic broadened. Registry SHA-256 source bytes: `41de19854d47488e14a0d6233d5de45ca330dad4811e448f04735804eb95ecaa` → `e799efeb4b7c3d7f6c8c548be8b2711d77288afe5de8dbc91a144d5013a000ac` (source-byte pin, not a geometry hash; Windows verification not run).

## Validation and base comparison

Final direct-reference/mandatory matrix: 121 files, each plain and `--import ./tests/net/register.mjs`; adding the repository-evidence hygiene gate gives **122 files / 244 file-mode results: 230 pass, 14 inherited base/env failures**. All 14 have the same failing subtests and diagnostic values on the pinned base. The four original NQFINAL count failures are superseded by four green reruns; hygiene adds two green runs. `final-validation.json` records the latest applicable receipts, including final camera/provenance and CVHFLAG comparisons.

The selector's 15 failing subtests in seven files are also reproduced on the pinned base in both modes (14 base replay receipts). No NQEND1 failure remains. All three new behavior regressions are red on base and green on branch in both modes (six red/green pairs). The provenance regression also passes both modes. The initial base NX07 replay lacked the worktree's `server/node_modules` link; rerunning with that same dependency link removes the extra dependency error and leaves exactly the two matching Darwin supervisor failures (`base-nx07-matched/`).

Every required NQEND1 A/B/C regression, the exact-source provenance test, all `nqcollide*` tests, `hff_nq_camera`, `staircam1_camera`, `nqcam3_camera`, `gfx_patch_audit` and `e10_hermetic_census` pass in both modes. The selected existing browser gate `tests/nq/nqgate1.test.mjs` ran headless under gpulock in both modes (82.7 s / 193.1 s including lease waits), and passed.

Inherited failures are compared by failing subtest and diagnostic, not just exit code. `tests/v2/i1e_activation.test.mjs` has an existing Linux `/proc` lifecycle fixture that cannot clean up on macOS. Its own child/grandchild were terminated only after PID ancestry and cwd verification; the exact receipts are in `owned-fixture-cleanup.jsonl`. No process from another job was signalled.

| Existing red file(s) | Modes red on branch/base | Identical inherited diagnostic / classification |
|---|---|---|
| `a11_lm_budget`, `gfx_xb5b8_contract`, `v2/g4b_isolation`, `v2/g4c_isolation` | plain; preload passes | Existing tests omit the `three` import-map preload; base/env. |
| `centralstrip_integration` | both | 19 installed per-frame updaters vs historical 18; base/env (inherited base assertion). |
| `cvhflag1_runtime` | both | Existing `world.js` source-provenance difference and historical per-state totals. After removing only this job's +213/+383, actual 127248/134876/307342/317430 vs expected 123540/131168/298725/308813 is identical to base; base/env. |
| `lm/m2l2_baodai` | both | Existing fixture overlay omits content JSON, including `gear_kiosk.json`; base/env. |
| `nx20_hermetic_inputs` | both | G5b unquantised floating-point fixture, e.g. −0.7253087079993067 vs −0.7253087079993069; identical ARM result on base, base/env. |
| `nqo/nqoc_build` (selector) | both base replays | `remoteSoleMatrices` is undefined in the existing extracted runtime; base/env. |
| `nx86_mackit_negative_fixture` (selector) | both base replays | Linux `prctl` symbol absent on Darwin; base/env. |
| `pages/build_pages` (selector) | both base replays | Existing portrait asset bytes 10650 vs pinned 42648; base/env. |
| `pages/cifix112_registered_school_oracles`, `pages/rgclean3b_slice` (selector) | both base replays | Existing reviewed sign include count 0 vs 1; base/env. |
| `v2/i1e_activation` | both | Existing lifecycle fixture calls `scandir /proc`; base/env. Owned cleanup receipts retained. |
| `v2/nx07_migration_scope`, `v2/nx75_migration_fixture_lifetime` (selector) | both base replays | Linux-only subreaper `/proc`/`prctl` supervisor; NX75 additionally times out waiting 35 s for unsupported startup; base/env. |

The two NQFINAL opening-count tests pass unchanged on base. Their branch failures were caused by the mandated B count change, so their exact counts were updated minimally and rechecked in both modes. They are **not** classified as base/env.

Selector command used `timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base ff5fc93b148387af7e0b5af52a9be27516d7a7b7 --files tests/nq/nqend1_d4_access.test.mjs,tests/nq/nqend1_doors.test.mjs,tests/nq/nqend1_corridor.test.mjs,tests/nq/nqend1_provenance.test.mjs --run`, with 5400 s timeout. This reconciles the required selector invocation with the task's explicit ban on the broad 53-minute selector/full suite. The final default planning pass selected 1042/2251 tests from 49 changed files, `full=false`; that broad run was not executed under the explicit broad-selector ban (`test-select-final-plan.json`). A separate direct-reference + required-regression list covers 121 files individually in both Node modes.

`TEST_SELECT pass=1017 fail=15 files=80 ms=497468 skip=18`

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs`: macOS /proc watchdog leak quarantine, base/env; Linux CI reruns it. Slot/lease waits were allowed and were not treated as NO-GO. No full suite was run.

Logs and per-file/mode receipts: `/Users/macstudio/hp-world-work/jobs-out/NQEND1/`. New A/B/C tests are red against the exact pinned base in plain and preload modes. Tests use self-registration before dynamic repo imports. `git diff --check` passes with per-command `core.whitespace=cr-at-eol`, preserving the existing CRLF test file. All 43 changed JS/ESM files passed syntax checks via stdin as required. Owned test scratch, the detached base worktree and the redundant base dist were removed after the tests; receipts and accepted screenshots remain. No push, deploy, release, production access or unowned process signalling occurred.

## Packaged GPU evidence

`HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false node tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run --out E/dist` built 4661 files, 1374.5 MB. Exit 2 is the deliberate false authentication check; the build and dry-run configuration complete. No actual Wrangler or service authentication is used. The package's version is `1698461c2dd28011ec34231266b3fef6f773d72e`; `packaged-production-parity.json` confirms that only QA/tests changed since the accepted GPU runtime.

GPU captures use only `node tools/qa/gpulock.mjs run -- ...`, ephemeral loopback servers and blocked external requests. Accepted A/B/C captures: zero page errors and zero console errors. Yard median frame time remains 16.7 ms on T1/T3. T3 median CPU 2.6→2.6 ms, GPU 2.495124→2.554666 ms (+0.060 ms); T1 CPU 1.2→1.1 ms, GPU 0.712958→0.709875 ms. Timings are short same-host samples, not a physical-phone benchmark.

Evidence root: `/Users/macstudio/hp-world-work/jobs-out/NQEND_SHARED/`.

- `A-D4-entries-T{1,3}.jpg`: baseline prompt, final correct prompt, interior, supported exit.
- `B-seven-doors-T{1,3}.jpg`: actual cream card before, final entry, final aperture detail.
- `C-corridor-T{1,3}.jpg`: real-input production-camera before/after frames; full visibility traces in `before-T*.json` and `accepted-T*.json`.
- `D-yard-pending-T{1,3}.jpg`: 12:00/21:00 views, D explicitly NOT DONE.
- `E-frame-colour-pending.jpg`: unchanged P11/P32 paint comparison, E explicitly NOT DONE.
- `sheets.json`, `INDEX.html`: every sheet ≤2 MB; 9 sheets, maximum 891865 bytes.

The detailed facade/day-night images were captured at ea9ac7049; their rendering source is identical in the candidate. The candidate additionally contains final count/oracle updates and the outside-campus camera fast rejection. Accepted camera and entry captures use 670c27b74. The later QA/test-only commits 28208a292 and 1698461c2 have byte-identical production inputs (js/content/css/lib/assets/index and build manifest/builder); `acceptance.json` records that check. Final packaging is rebuilt from the final tested code/oracle commit. No E evidence directory is committed.

## Commits and shipping unit

| Commit | Purpose |
|---|---|
| 305281640 | C corridor camera implementation and regression |
| 0753a4bd4 | A reachable office anchors and matching doors |
| ea9ac7049 | B seven modeled entries, zero cream cards |
| 670c27b74 | Final shared counts, provenance/oracles, outside-campus fast rejection and QA |
| 28208a292 | Final QA entry input and supported-exit verification; sheets |
| 1698461c2 | Remaining NQFINAL count oracles; cumulative A–C shipping unit |

The first three are separate reviewable implementation steps. Their historical count/oracle dependencies are consolidated in the final acceptance commits as the task requested one final census rebase. **Only the complete cumulative candidate is a SHIPPABLE unit** after final acceptance; do not cherry-pick an implementation commit without its required oracle/cap changes. Promotion note: `/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/NQEND_NOTE.txt` (one A/B/C line per accepted candidate).

STATUS: GO
