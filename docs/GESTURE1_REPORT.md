# GESTURE1 delivery report

Pinned base: `6370e9d65665f03bbbb8f4a20ee74ab373f1ce5a`. Branch: `mac/GESTURE1`.
Final game-code/package commit: `82827278fa0646fb2c0dbe819e858a43f97f124d`.
Stage A is published; the delivered Stage B changes pass the checks below. Unfinished scope is listed explicitly.

## Commits and film delivery

| Commit | Local time, 19 November 2026 | Delivery |
| --- | --- | --- |
| `034dfdcc9` | 16:35:36 | Stage A pure gesture modules, bouquet and tests; original film patch published immediately |
| `bee330f3f` | 16:44:48 | Campus integration, contact-time state update, fishing/kite grip workaround |
| `20f7fc1f6` | 16:57:03 | Palm orientation, bent wave, cancellation and Metal capture tool |
| `82827278f` | 17:09:40 | Short-arm reach correction, live shoulder tracking, additional body coverage |

Film files are in `/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/`:

- `gesture.patch`: original Stage A `git diff BASE..034dfdcc9 -- js tests`.
- `gesture-final.patch`: final pure modules/tests against the pinned base; a fresh film checkout should use this one. `git apply --check` passes on the actual pinned-base worktree.
- An already patched checkout applies `gesture-correction.patch`, then `gesture-lite.patch`, after the original patch.
- `gesture.READY` documents paths, exported signatures, monotonic deterministic seconds, frame order, blend/release and bouquet factory. Each publication writes READY last; `GESTURE_NOTE.txt` records the revisions.

All film modules accept rigs, THREE, time and targets. They do not depend on the game loop or network globals. Drive them after actor animation and before rendering. The final module regression has 36 passing cases in each Node mode.

## Delivered gestures and measurements

Measurements below are from packaged builds on Apple M5 Ultra through ANGLE Metal. PC is tier 3 at 1100x800; phone is qaTier=1, touch/mobile, 430x900, DPR 1. The phone loads the lite N1 model. Eight body fixtures additionally exercise the real rig solvers, including scaled procedural bodies, male/female chains and a short lite chain.

| Gesture | Before | After / proof |
| --- | --- | --- |
| Clap rate and variation | 2 Hz; shared rhythm | 3.25 Hz nominal, stable ID-hashed phase and +/-7.5% tempo, bounded 3.00625-3.49375 Hz; film avatar 3.429 Hz |
| Clap opening/contact | PC 30.204 / 2.823 cm; phone 30.142 / 2.809 cm | Both tiers 10.018 / 0.849 cm; upright opposing palms, 6 mm vertical offset, elbows below shoulders, small head bounce, 0.2 s blend in/out |
| Giving/receiving flowers | Immediate state update; no held 3D bouquet | Both hands reach the shared point, 0.45 m from giver at receiver chest height; owner/state/sound/feedback transfer at 0.8 s; receiver holds 1.5 s; fade completes at 2.6 s |
| Hand-over accuracy | No 3D hand-over | Giver-to-target error: PC 1.914 cm, phone 1.806 cm. Receiver-to-target: 0.021 / 0.016 cm. Giver/receiver palm-center separation: 1.927 / 1.806 cm. Eight-body node maximum is 0.102 cm |
| Yard writing | Visible yard board has no write gesture/action hook | Existing bilingual form opens at the visible board; writer squares to the face, follows three lines and releases on close/movement. Chalk-to-target error below 0.001 cm in the three rendered frames on both tiers |
| Wave | Sampled elbow angle PC 117.8 degrees, phone 152.6 degrees | PC 72.9 degrees, phone 63.3 degrees; hand 23 cm above live shoulder with forearm sweep; eight-body tests and leaning-shoulder case pass |
| Flag attention | Existing stance already steady and facing flag | Preserved local stance; crowd explicitly uses the existing attention clip. 24 PC / 12 phone students: facing error 0 radians and arm quaternion drift 0 over the sampled interval |
| Full-model fishing fist | Body bounds 12.434 m high / 31.642 m deep | 1.779 m high / 0.642 m deep; full-model broken fist morph disabled |
| Full-model kite fist | Body bounds 11.118 m high / 28.466 m deep | 1.759 m high / 0.881 m deep; full-model broken fist morph disabled |

The bouquet is original procedural geometry: paper cone, stems, red and yellow blooms; 123 triangles, one mesh, one material and one canvas atlas. Giver leans, receiver faces the giver and nods, and both release their poses at the end. Double-clicks cannot duplicate the gift; closing or moving away before transfer preserves the flower and releases the button reservation. The existing flower/vase event remains authoritative.

Clap targets sit 25 cm forward and 18 cm below the shoulder. The initial 32 cm target failed the real lite contact limit; the final target is verified in both packaged tiers. Yard writing reuses `interior/write_gesture.js` through a rotated frame and moves short N1 chains closer when needed. The existing classroom writer and drum behavior are unchanged.

## Wiring and remote visibility

- `gesture_runtime.js`, owned/disposed by `glue/install.js`, handles the local player, registered crowd/class-photo bodies and near N1 remote avatars after their normal updates. Ceremony/show applause and emote 3 use the same layer; campus emote 1 gets the raised wave. Crowd members use separate stable lifetime IDs. The original city clap/wave behavior remains outside the campus.
- Five added lines in `js/n1_character.js` provide an optional post-animation callback registry. This is needed because the network renderer keeps near N1 rigs private. No campus module is imported by the character file, and the callback subscription is released with the campus. Existing emote IDs/protocol carry clap and wave; no network schema changes.
- `teachers/talk.js` reserves the existing give button and delegates to the installer. The installer finds the yard/gate/indoor teacher and a reachable standing spot. Indoor exchange runs after the room actor update. The existing flower state/event and bell fire only at hand-over; teacher returns to idle.
- The yard board interaction is installed beside the existing yard interactions. It opens the existing form and temporarily excludes only the board's padded collider while writing; the actual standing point remains clear of the board.
- `fish_mesh.js` and `kite_session.js` apply the full-LOD grip workaround at start and every update, including LOD changes. Lite grips remain at their existing values. These are the task-authorized changes outside campus.
- Remote peers see the new near-N1 clap/wave using existing state. Flower exchange and yard writing are local only: the existing sync has no gesture/bouquet carrier.

## Packaged GPU evidence

Build command (completed packaging; exit 2 is the deliberate `/usr/bin/false` authentication guard):

```sh
HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false timeout 600 node tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run --out E/dist
```

Package: 4621 files, 1369.1 MB, version SHA `82827278f`. Both tiers boot to the city. Four before/after core captures have 16 frames each and zero page errors; the four separate flag reviews also have zero page errors. Flag after-proofs use `20f7fc1f6`; that attention path is unchanged in the final code commit.

Core captures include open/contact/open clap, flowers at 0.2/0.5/0.8/1.5/2.3 seconds, writing at 0.7/2.3/4.1 seconds, wave/attention/fishing/kite and city boot. The actual teacher and board buttons drive those sequences. Clap replay sets deterministic module contact frames; a separate assertion verifies the live campus clap layer is active. Capture assertions enforce contact/open distance, ownership timing, completion, chalk contact, close release and the raised/bent wave.

All real-GPU commands use `node tools/qa/gpulock.mjs run -- ...`; all servers bind port 0. Source-overlay diagnostics are excluded from final proof.

Artifacts:

- `/Users/macstudio/hp-world-work/jobs-out/GESTURE_SHARED/index.html`: gallery of ten contact sheets.
- `GESTURE_SHARED/gesture1_{clap,flowers,board,review,flag}_tier{3,1}.png`: before/after sheets.
- `GESTURE_SHARED/frames/`: 64 original packaged frames; `capture.json`, `flag.json`, `metrics.json` record GPU, tiers, package commits, timings and measured values.
- Worktree evidence: `E/gesture1-release/`, `E/gesture1-flag/`, `E/package-release.log`.

## Tests and selector

New tests: `gesture1_modules` 36, `gesture1_runtime` 6, `gesture1_grip` 2, `gesture1_handover` 1, `gesture1_repin` 1: **46/46 pass plain and preloaded**. All five files fail in both modes on the pinned base. Grip and hand-over regressions exercise the old APIs directly and fail on old behavior; module/runtime tests fail because the new APIs do not exist; provenance fails without the reviewed additions. New test files self-load the register before dynamically importing repository modules. No new test reads Git objects.

Both named regressions (`drumfix1_strike`, `boardwrite1_gesture`), the final N1 provenance chain, and the full school visit pass in both modes. The 108-file direct-reference manifest runs one file at a time, plain and with `--import ./tests/net/register.mjs`: final result **203 passing runs / 13 base-env failures out of 216**. All 13 are pre-existing plain-mode loader failures and reproduce on base; their preloaded runs pass. Existing selected browser tests were run headlessly, including `nqfix3_layout`, the visual hobby tests and voice host tests.

The task simultaneously requires `test_select --run` and prohibits the broad 53-minute selector/full suite. The unscoped plan selected 793 files; execution was limited to the 108 directly referencing/named tests. The selector expands that manifest to 209 files, skips its documented Darwin watchdog case and runs 208. Exact command:

```sh
timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 6370e9d65665f03bbbb8f4a20ee74ab373f1ce5a --files-from E/direct-regressions.txt --concurrency 1 --run
```

The selector reports `base=files` because `--files-from` overrides diff discovery; the manifest was derived from this job's pinned-base changes. No full suite or stale noibo comparison was run. Final raw line:

```text
TEST_SELECT pass=2531 fail=16 files=208 ms=1337354 skip=53
```

Three failures observed during the run were ours and are fixed: the FBSALUTE/NQCROWD nested-test cancellation (two failures), and the newly added short-arm writing fixture (one). Exact files pass final reruns in both modes. Remaining 13 failures reproduce on the pinned base:

| Base/env file | Same failure on base |
| --- | --- |
| `tests/net/nx77_traffic_fixture_isolation.test.mjs` | Native process-evidence ownership assertion on Darwin |
| `tests/nx86_mackit_negative_fixture.test.mjs` | Four Linux supervisor/fixture failures |
| `tests/v2/nx07_migration_scope.test.mjs` | Two migration startup checks require Linux `/proc`/subreaper |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | Four lifetime/startup checks require the Linux supervisor |
| `tests/pages/build_pages.test.mjs:263` | Existing WebP byte-size expectation 42648 versus actual 10650 |
| `tests/nqo/nqoc_build.test.mjs:236` | Existing extracted sole function references undefined `remoteSoleMatrices` |

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is recorded as base/env. Validation logs, final result manifests and base comparisons are copied to `/Users/macstudio/hp-world-work/jobs-out/GESTURE1/validation/`.

## Test oracles updated

Owner decision: GESTURE1 Stage B item 4 explicitly permits the smallest unavoidable N1 hook with exact provenance; item 5 requires the existing flower state update at the hand-over frame.

Old N1 SHA256: `dd020455f8a494212cb31ff09c0cbdf339463ec86a9fb2c0462660cf3a549045`.
New N1 SHA256: `34d24f33afff79dd135d07c53beebd5e33e5b67306360f99738e4e1ef1a25b1c`.

| File:line | Before -> after | Authority |
| --- | --- | --- |
| `tests/npcidle3.test.mjs:126` | Old N1 hash -> new N1 hash; all other pins unchanged | Stage B item 4 |
| `tests/npcidle4.test.mjs:67` | Old N1 hash -> new N1 hash; all other pins unchanged | Stage B item 4 |
| `tests/net/fbsalute_repin.test.mjs:27` | Direct historical undo -> first remove exactly the two reviewed GESTURE1 blocks and assert the exact old hotfix hash, then run the unchanged historical undo | Stage B item 4 |
| `tests/nq/nq13_integration.test.mjs:96` | Close immediately after give -> advance 800 ms and render before close; badge/assertion logic unchanged | Stage B item 5 |

`gesture1_repin.test.mjs` independently proves that removing only the five added N1 lines restores the pinned base byte for byte. No other pinned production file changes. `js/main.js` remains identical to base at exactly 1798 lines; changed ESM files pass stdin syntax checks; KNOWLEDGE additions preserve every existing byte. No census incidental edits.

## Not done / limits

- Distant instanced remote avatars keep their existing shader clap/wave. Replacing that path needs network/model-kit files outside this write set. Near N1 remote avatars are covered by the optional post-animation hook; no live multiplayer session was used for GPU proof.
- No remote bouquet or yard-writing replication: there is no existing sync state for these actions, and protocol changes are forbidden.
- No physical desk/vase set-down is wired. The existing vase is a 2D aggregate/feedback feature. The receiver holds the bouquet, then it fades; the pure exchange accepts an optional world `restTarget` for film/desk staging. Persistent 3D vase placement is unfinished.
- Real-GPU closeups cover the shipped male full/lite models; female/scaled/short chains have Node solver coverage, not additional GPU closeups. Phone evidence is Chromium touch/mobile on Metal, not a physical phone or Safari run.

Own temporary base worktree and test scratch were removed. No push, deployment, release, production access, protocol change, CSS/content edit or evidence-directory commit was performed.

STATUS: GO
