# DRUM2GAME - DRUM2 motion with the final GRIP1 hand

Date: 2026-11-19. Branch: `mac/DRUM2GAME`.
Pinned hotfix base: `a0114b9da1cbbfbea1962b6b7ac3cf102412b8ab`.
Motion source: DRUM2 `356ace8dc3fa1cad8e083940adc6032521b24523`.

## Delivered

The live-game drum now uses the DRUM2 bent-elbow wind-up, shoulder-to-wrist
stroke, angled contact, rebound, chest-height ready pose, torso twist and
staggered stance. The final GRIP1 closed hand, wrist balance, live shoulder,
short-body approach and measured butt fit remain in place for full/lite rigs.
Scoring, input bindings, sound triggering and timing windows are unchanged.

Runtime commits:

- `48466e42fafa6d2a73d150ca27338071d726bc49`: integrate motion and final grip.
- `db0876ee8e7897d79c69a4cfca546454dd2ca66e`: correct centimetre rig/root
  stance and add packaged capture tools. This is the packaged runtime SHA.
- The final evidence/report commit is the branch HEAD; its exact SHA is in
  `jobs-out/DRUM2GAME/handoff.json`, outside this self-referencing report.

## Conflict resolution and implementation

1. **Hold/pose hunk in `js/nq/world/drum.js`:** take DRUM2's timed trajectory
   and body layer, then solve against the live shoulder and measured arm
   segments. Pass the authored palm and direction into the final GRIP1 driver.
   Keep the short-body approach adjustment from the hotfix base. The hand
   closes around the changing stick direction through wind-up/contact/rebound.
2. **Grip/butt hunk in `js/nq/world/drum.js`:** retain
   `fitButt(grip.rearExtent() + .07)`, the 0.60 m palm-to-tip distance and the
   0.18 m resting butt. Release restores the original hand geometry, body pose
   and resting stick. Do not take the film tree's fixed held butt.
3. **`js/nq/world/drum_strike.js`:** import the owner-approved DRUM2 motion.
   Packaged inspection found that shipped N1 bones are in centimetres under a
   0.01 armature, while N1's sole alignment also moves the model root. Convert
   the hip dip from world metres through the parent scale and restore the
   model-root transforms before each authored pose. Foot IK then stays stable.
   The regression covers metre/centimetre full/lite skeletons and injects
   +/-2 cm model-root corrections between frames.
4. **`js/nq/shared/grip.js`:** unchanged from the pinned base. Its normalized
   weights, geometry ownership, bounded fist and nearest feasible wrist balance
   remain authoritative. No hash repin or GRIP1-test changes were needed.

The new test also checks curl-axis alignment, stick attachment to the palm,
7 cm exposed butt throughout the stroke, hand bounds, deterministic seeking,
soft knees, planted feet and restoration on release.

## Tests in both modes

Each file ran separately as `node --test <file>` and
`node --import ./tests/net/register.mjs --test <file>` under the Mac test-slot
lease (the runner adds `--test-force-exit` for process cleanup). The new NQ
test self-loads `../net/register.mjs` as its first statement and imports repo
modules dynamically. The default Mac compatibility preload remains active.

| Test file | Plain | Preload |
| --- | ---: | ---: |
| `tests/nq/drum2_motion.test.mjs` | 6 pass | 6 pass |
| `tests/nq/drumfix1_strike.test.mjs` | 24 pass | 24 pass |
| `tests/nq/grip1_morph.test.mjs` | 11 pass | 11 pass |
| `tests/nq/grip1_repin.test.mjs` | 1 pass | 1 pass |
| `tests/nq/gesture1_grip.test.mjs` | 2 pass | 2 pass |
| `tests/nq/nqfix1f_drum.test.mjs` | 2 pass | 2 pass |
| `tests/nq/trong1_play.test.mjs` | 15 pass | 15 pass |
| `tests/nq/nqv3m_drum_caption.test.mjs` | 2 pass | 2 pass |
| `tests/trong1f_finish.test.mjs` | 1 pass | 1 pass |
| `tests/nqcam3_views.test.mjs` | 3 pass | 3 pass |
| `tests/nqcam3_camera.test.mjs` | 3 pass | 3 pass |
| `tests/nq/nqa34_world.test.mjs` | 5 pass | 5 pass |
| `tests/nq/gesture1_repin.test.mjs` | 1 pass | 1 pass |
| `tests/net/fbsalute_repin.test.mjs` | 2 pass | 2 pass |
| `tests/gfx_gbrhffu_handoff.test.mjs` | 1 pass | 1 pass |
| `tests/a14_phone_icons.test.mjs` | 9 pass | 9 pass |
| `tests/solo_public.test.mjs` | 10 pass | 10 pass |
| `tests/repo_hygiene_evidence.test.mjs` | 1 pass | 1 pass |
| `tests/trong1_drum.test.mjs`, direct children, tiers 0/1/2/3 | 12 pass, 4 base/env | 12 pass, 4 base/env |

There are 99 green checks per mode outside the inherited TRONG1 atlas pin;
TRONG1's direct tier children add 12 green checks per mode. No failing assertion
was removed to achieve this result.

### Fails-on-base regression

`DRUM2_BASE_REF` substitutes only the two runtime drum modules from the named
commit, preserving the current regression and all other base dependencies.

| Runtime under the new regression | Plain | Preload | Defect caught |
| --- | ---: | ---: | --- |
| Pinned base `a0114b9` | 0 pass / 6 fail | 0 pass / 6 fail | Missing DRUM2 motion |
| Film source `356ace8dc` | 2 pass / 4 fail | 2 pass / 4 fail | Lost final 7 cm butt fit |
| Initial integration `48466e42f` | 2 pass / 4 fail | 2 pass / 4 fail | Feet/root/centimetre stance |
| Final runtime `db0876ee8` | 6 pass / 0 fail | 6 pass / 0 fail | Motion and grip together |

Logs: `logs/fails-on-{base,film,pre-stance}.{plain,preload}.log` and
`logs/regressions.json` in the external result directory.

### Selector scope and inherited failure

The task first requests selector `--run`, then explicitly forbids the long
selector/full suite and prescribes named tests plus direct references, one
file at a time. Followed that later, task-specific scope. Ran the original
selector CLI for preview against the pinned base, then used its exported
`runTests` and slot lease for the bounded list in `run-regressions.mjs`.
The broad 493-file CLI `--run` was not executed. No full suite was run.
Selector/run commands have a 5400-second timeout; slot waiting was accepted.

Recorded lines (not a claim that the broad selector passed):

```text
TEST_SELECT_INFO base=a0114b9da1cbbfbea1962b6b7ac3cf102412b8ab changed=7 selected=493/2203 full=no graph_ms=566 parsed=6022 reparsed=4
TEST_SELECT pass=156 fail=6 files=15 modes=plain,preload scope=DRUM2GAME-named-and-direct-references skip=0
TEST_SELECT pass=40 fail=0 files=3 modes=plain,preload scope=DRUM2GAME-named-and-direct-references skip=0
TEST_SELECT pass=2 fail=0 files=1 modes=plain,preload scope=DRUM2GAME-named-and-direct-references skip=0
TEST_SELECT pass=42 fail=0 files=4 modes=plain,preload scope=DRUM2GAME-named-and-direct-references skip=0
```

The last line repeats the three KNOWLEDGE-reference files and evidence hygiene
after the final append; it does not add unique checks to the table.

The six reported failures are the nested TRONG1 wrapper's counts (2 plain,
4 preload). Direct child runs remove that reporter ambiguity: each tier has
3 passes and exactly 1 atlas-hash failure on BOTH branch and archived pinned
base, in BOTH modes. The assertion at `tests/trong1_drum.test.mjs:83` expects
`12099b244d33ae77b97064f15951d89b3675e89c91101b1cd7fddc9503e75c83`; both trees
produce `ff94d5b9be9e00ed888f4545adcc30edeffba8c957e7a2a066d5bf6fa1148396`.
Classified **base/env** under the Mac task rule; left the pin unchanged.
Evidence: `logs/trong1-child-results.json` and
`logs/trong1-child-{branch,base}-{plain,preload}-t{0,1,2,3}.log`.

## Test oracles updated

`tests/nq/drumfix1_strike.test.mjs:123` (reason at line 129): before, require
20-30 degrees of wrist cock for every full/lite contact. After, independently
derive the reachable elbow-circle range, clamp the desired 25 degrees to that
range, and require the actual wrist to be within 1 degree of that optimum,
with the existing 70-degree maximum retained. The old fixed range conflicts
with the owner-approved bent elbow / approximately 60-degree skin contact.
Authority: DRUM2GAME task item 1 explicitly prioritizes MOTION over a
contradictory GRIP1 assertion and permits a reasoned adaptation. All 24 cases
remain; tip contact, penetration, curl, butt and unrelated assertions remain.
No oracle outside the WRITE_SET was edited.

The packaged school rigs need a larger contact wrist angle with this motion:
the slow mat stroke measures 77.83 degrees on full and 72.74 degrees on lite.
The unchanged GRIP1 driver still chooses the closest feasible angle to its
25-degree target. The lite capture independently checks that geometric optimum
within 1 degree at every sampled contact (measured error below 0.00001 degree).
Thus the fixture's 70-degree bound is not a claimed universal bound on the
shipped school model. This is the task's explicit motion-priority tradeoff;
the elbow remains approximately 28 degrees and the skin contact approximately
60 degrees, while the fist and butt fit remain intact.

## Packaged GPU proof

Built the base and final runtime distributions locally. Final build command:

```sh
HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false timeout 1800 node tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run --out E/dist
```

Both distributions contain 4641 files / 1374.2 MB. The wrapper exits 2 after
the completed package because `/usr/bin/false` refuses its auth probe. No
deployment occurs. `E/dist/version.json` records `db0876ee8`; `E/dist-base`
records `a0114b9`. `logs/package-source-hashes.json` verifies the released
drum/grip/judge/UI bytes match the package transform. Subsequent edits are
capture/report/knowledge only; the packaged runtime is still the final code.

Capture tool: `tools/qa/trong1/drum2game_capture.mjs`, launched only via
`node tools/qa/gpulock.mjs run -- ...`. It serves the packaged game on an
OS-assigned localhost port, blocks external requests and uses native ANGLE
Metal: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`.
No software renderer. Phone evidence is Chrome mobile/touch emulation on the
Mac GPU, with the actual tier-1 lite GLB; it is not a physical-phone benchmark.

| Final case | Actual tier / N1 model | Real-clock score | Page / console / HTTP errors | Max sampled foot drift | Max contact tip error | Max wrist-to-hand vertex |
| --- | --- | --- | --- | ---: | ---: | ---: |
| PC school uniform, 1280x900 | 3 / full | 12/12 + 42/42 perfect | 0 / 0 / 0 | 0.474 mm | 0.0028 mm | 9.562 cm |
| PC casual, 1280x900 | 3 / full | 12/12 + 42/42 perfect | 0 / 0 / 0 | 0.994 mm | 0.0006 mm | 11.901 cm |
| Phone school uniform, 390x844 | 1 / lite | 12/12 + 42/42 perfect | 0 / 0 / 0 | 0.267 mm | 0.0017 mm | 9.552 cm |

Every case plays `vao_lop` and `ba_hoi` with real `page.keyboard.press` input
(`J` for mat, `F` for tang), first using the original real clock. Scores and
audio receipts are recorded for all 54 notes. Then a frozen QA clock captures
12 exact frames for each slow/fast x mat/tang combination, including native
trusted key input at contact (32 trusted keys per case). The capture never
calls `poseStroke`; the production controller drives the pose. The clock's
offset exercises the existing invalid-event-stamp fallback. Frozen strips
prove poses; the separate real-clock phase proves scoring/timing.

The exposed butt measures approximately 7.000 cm; all sampled after-frame
curl-axis dots exceed 0.999. The PC gameplay shots retain the UI; phone pose
strips and contact close-ups hide the HUD/name label to expose the hand.
Images are native screenshots; strips only arrange their 12 frames in a grid.
All six final before/after runs have zero page, console and HTTP errors and
54/54 perfect notes. The complete set is 24 strips, 24 contact close-ups,
288 source frames and 6 gameplay shots (342 PNGs).

Review artifacts in `/Users/macstudio/hp-world-work/jobs-out/DRUM_SHARED/`:

- `index.html`: side-by-side before/after strips and contact hands for all cases.
- `drum2game-capture.json`: build SHAs, GPU/model/tier, inputs, scores, frame
  offsets, hand/contact/feet measurements and error receipts.
- `{before,after}_{pc_school,pc_casual,phone_school}_{vao_lop,ba_hoi}_{mat,tang}_strip.png`.
- Matching `_hand.png` close-ups and `_00.png` through `_11.png` source frames.
- `{before,after}_{pc_school,pc_casual,phone_school}_gameplay.png`.

The original phone comparison recorded a terrain-index error after the QA
clock was rewound on exit. The capture now resumes real-time cadence while
preserving its monotonic offset and checks errors through browser close.
The corrected baseline rerun has zero errors; the earlier failed receipt and
stack remain in `logs/gpu-phone-rewind-error.json`. No terrain/runtime change
was needed. Baseline contact errors are recorded as old behavior; the final
tip/contact gates apply to the after build. Both builds retain the grip bounds.

## Remote players - NOT DONE

Other players still see the ordinary avatar position/outfit/idle; they do not
see the held stick or drum stroke. The existing channel cannot carry reliable
drum state without a server/protocol change:

- `js/shared/emotes.js:12`: emotes have a 1500 ms minimum gap; this pattern has
  180 ms note gaps (about 5.56 hits/sec).
- `server/src/social/emote.js:217` and `server/src/social/emote.js:223`: the
  server accepts only IDs 0..24 and enforces the emote rate gate.
- `server/src/social/emote.js:120` and `js/shared/protocol.js:124`: broadcast
  payload is only `[netId, emoteId]`, without surface or note time.
- `js/shared/codec.js:264`: fixed STATE fields have no drum surface/time.
  `server/src/game/gateway.js:1204` routes MATCH_INPUT only to match4v4.

Required follow-up: an accepted drum start/hit/stop action and broadcast with
netId, active state, surface, sequence and server note time; pattern/start
time for anticipation and late join; proximity/rate validation; expiry/release;
and a remote-avatar receiver that applies the same motion and grip. Per task
item 3, this is reported rather than inventing an unsafe channel encoding.
No server/protocol edits were made.

## Scope, incidental edits and handoff

Incidental: none. Runtime changes stay in the two authorized drum files.
The requested report is in docs; evidence is ignored under E and copied to
the named external result directory. KNOWLEDGE changes append only. Main
remains byte-identical to base at exactly 1798 lines. Character, shared grip,
drum judge/UI, CSS, content and server/protocol files remain unchanged. No
credentials accessed, production touched, push, deployment or release.

ESM stdin syntax checks, `git diff --check`, scope checks, KNOWLEDGE prefix
preservation and evidence hygiene are recorded with the final handoff.
The three report copies (docs, E, jobs-out) are byte-identical.

STATUS: GO
