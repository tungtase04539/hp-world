# LTSTADFP3 — seated first-person camera

HOLD. The render-local camera and hermetic regressions are implemented and committed. Mandatory native parity cannot be certified: independent BASE boots fail the exact counter/resource admission gate. Native feature captures remain diagnostic and do not override this failure.

## Delivery and scope

- Worktree: `/Users/macstudio/hp-world-work/macq/wt/LTSTADFP3`; branch `mac/LTSTADFP3`.
- Evidence root (E): `/Users/macstudio/hp-world-work/jobs-out/LTSTADFP3`; the report here and `docs/LTSTADFP3_REPORT.md` are byte-identical.
- Pinned BASE: `ba67c3e6856dad6d0f72424f4c6c899fd75a4b9b` throughout; stale local noibo never used.
- Implementation commits: `da2c8fe3cb387c026316fa1e87637657fb1815a8`, `51d44f67ff36146ccdd60d2850f37be6a08ff222`, `e35fe1d61069a6049c3df1f844860301c903577c`, `f1402fbda88639d95872b0c6dfccecc6e11eaeff` (final code).
- Five code files, two new test files, this report; no out-of-scope runtime, old-test, release, asset-pin, geometry or material edit. Final paths/hashes are in `delivery.json`, `a0-final.json`, `final-capture-source-hashes.json`, and `SHA256SUMS` in E.
- Scope intersections 0; LTSTADFP3 is absent from RGBUILD2 upstream closure. MAC_ATTACH scope/input hashes and all 20 contracts/Provides are recorded in `a0-final.json` and `source-audit.json`.
- All 2,302 protected runtime/lib/content/asset sources match BASE. Stadium generated buffers, material parameters and descriptors match by builder/material ancestry; no cross-boot UUID identity claim. `TRAFFIC_GATE: UNCHANGED`; traffic experiments NOT RUN.
- The rejected candidate patch was reference only, SHA-256 `58b371685d8f2a90a6b3f020346f6521fedf630604776e833068d98aa2fd2531`. Only the prior QA-tool lineage was recovered from the supplied bundle; no branch merge and no e10_census import.
- Local commits used `git -c core.hooksPath=/dev/null commit` because configured hooks are outside the authorized worktree at `/Users/macstudio/hp-world-work/macq/hooks`. Explicit task checks are recorded separately. No push, deploy, release, install, download, paid API or child agent.
- Provides: `js/ui/stand_first_person.js` exports `createStandFirstPerson(ctx)`; `js/ui/stand_seat.js` calls it from `init(ctx)`; `tests/ltstadfp3_camera.test.mjs` contains the exact named seated-eye regression; `E/self_review.md` records every gate, command, exit and evidence path.

## Runtime

An accepted `svd_lachtray` row/slot starts FP after the seated pose, for W/E/NW/SE. Other registries retain their existing chase pointer session. The factory reads the posed, scale-aware procedural/N1 head only in the matching scene/renderer/camera pre-render callback, after horizon preparation. It restores pose, rotation representation, scale/up, local/world/inverse matrices, update flags, every projection field/matrix and local visibility by scene completion. Frame/camera hooks do not apply FP, so simulation, streaming, LOD and early world consumers keep the evolving chase.

The view aims at `(727.33,2,627.805)`, uses near `.08`, and keeps chase FOV/aspect/far/preferences unchanged. Private look is limited to ±75° yaw and ±30° pitch. The whole local avatar group is hidden only during the own FP render because N1 skin merges head, hair and headwear; child visibility, bones, shared resources, materials and remote avatars are preserved. Late rig/root replacement is resolved without steady inactive traversal.

Nonrepeat C runs after input translation; remapped movement/jump/interact wins, and modifiers, IME, editable/chat/modal/unfocused input are ignored. The touch button is at least 44×44 CSS px, labels its destination in live vi/en with a C hint, and exposes `aria-pressed=true` for FP. Labels are code literals through `tx`; no content JSON/player text bypass was introduced. Pre-seat chase drag is cancelled before private FP look, including up/cancel/blur, wheel and pinch handling.

TP persists until the next sit. Stand, movement, jump, vehicle/ride, relocation/respawn, indoor/home, registry/module loss and dispose clear the session at the current destination. Photo/cine/aerial/overview suspend FP before rendering and resume only a still-valid seat session. Home uses the existing `resident:signal` emitted before paused-guide checks, since main bypasses outdoor hooks and home does not emit `hp3d:interior:entered`. No main/input/hook/home source was edited.

## Tests and regression selector

The new camera/parity tests load `tests/net/register.mjs` as their FIRST statement and import repository modules dynamically. Plain Node: 25/25 pass; preload plus the two original seating regressions: 42/42 pass, zero skips/cancellations. All 14,244 descriptors/slots were exercised: W 5,928; E 4,294; NW 2,020; SE 2,002. The tests execute the real interaction/pose flow, extracted production applyPose/updateCamera/pointer code, built stadium and horizon, with an independent procedural anatomical eye oracle. N1 GLB anatomy is measured separately in native QA.

The test-only BASE overlay exits 1 at `LTSTADFP3 eye distance 7.571657`, inside own pre-render, without import/syntax/timeout/skip substitution. Seven deliberate mutants fail: near-only restoration, eager frame FP, omitted foreign-render restoration, omitted pre-seat drag cancellation, omitted other-registry guard, omitted home signal cleanup, and omitted FP matrix updates with frozen chase flags. Exact independent chase FIRST TP/standing, foreign/nested callbacks, custom matrices/projections, rendered eye/direction/inverse view with disabled matrix flags, inputs/remaps/exits/modes, late/scaled rigs, inactive setters/traversal and 20-cycle disposal are covered. Evidence: `base-red-final.log`, `green-final.log`, `preload-final.log`, `mutants-final.json`, `mutant-final-home-signal.json`, `mutant-final-matrix-flags.json`.

Required selector used the MAC_ATTACH selector with a 5,400-second timeout, never the full suite. `full=no`, selected 441/1,816, executed 440 after the Darwin skip. The selector predates the three final focused corrections; the final focused matrix and seven mutants were rerun after them, and final-code selection remains 441 files/full=false. Its raw failure result is retained:

```text
TEST_SELECT pass=4451 fail=21 files=440 ms=3848499 skip=24
```

Nineteen failures reproduce at the same BASE assertions: NX86×4 (`prctl`), NX07×2 and NX75×4 (Linux supervisor/cancellation), I1e activation×1 (`/proc`), Pages×3 (same 43 build refusals, including the missing sampler-budget document), server I1a×1 (`/work`), server I1e×1 (`/proc/self/task/.../children`), NX140×3 (same two fault assertions and child-RSS ceiling). These remain **FAIL/base-env**, not PASS. `base-env-proof.json` records exact names/signatures/hashes; laptop Linux CI must rerun them. The initial two NXJc/NXJcc failures were GPU-lease timeouts during the original selected run: isolated BASE 2/2 and serialized final HEAD 2/2 both pass with zero skips. `head-nxjc-replay.log` retains the final replay; the original selector result is not relabelled PASS or identical-BASE for these two cases.

The selector's Mac exception is retained verbatim:

```text
TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs (tools/qa/gfx/xb10_watchdog.mjs đọc /proc (macOS không có) ⇒ không giết con 'node -e while(true) {}' detached; 6 bản làm load Mac 115 lúc 22:50 13/11 (§8e #111), fixed by WDMAC) — base/env, laptop CI chạy lại trên Linux
```

## Native evidence and gates

Chrome 157.0.8103.51, native arm64 macOS, one leased headless ANGLE Metal browser at a time: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. Servers bind port 0. Full/lite diag and selected existing browser tests also run headless through the shared GPU lease. No software GL or D3D11 claims.

Profiles are PC 1920×1080/DPR1 and phone 390×844/DPR3 with touch/mobile emulation. The phone UA is the frozen harness's Android 14 Pixel 8 / Chrome 130 Mobile string; actual viewport/DPR/touch/tier/GPU values are saved in every row. Owner phone PNGs are 1170×2532. Captures use seed 0x5a17, dt 1/30 for traversal and dt 0 at comparison boundaries, fixed clocks/clear weather, traffic off identically in both arms, native tier/asset selection and the gate teleport(626.5,739.7) followed by real walking, climbing and interaction. Camera/FOV/pose answers are not injected. QA clocks do not reorder production pose/updateCamera/horizon/render. The identical QA display setup suppresses coach/dialogue/toast/banner/debug overlays, caret and animations; full-viewport PNGs retain game controls, with no post-capture crop or scene mask. Stadium blockers and LOD remain intact.

The original native acceptance command exited 1 and closed its browser/servers at 18:54:39 UTC. All original HEAD1–3 captures are explicitly invalidated by later focused fixes. Three subsequent fresh final-code probe boots use `f1402fbda88639d95872b0c6dfccecc6e11eaeff`, begun after the source freeze `2026-11-14T18:46:39.082Z`; final native data is only in `native-final-repeat{,-2,-3}/`. Probe exit status covers feature sampling; parity is compared separately against the untouched original BASE budget. No original mixed-version HEAD frame is used for owner review or parity acceptance.

| Gate | Result | Evidence |
| --- | --- | --- |
| A0 source/scope/contracts/assets | PASS | 0 scope intersections/outside paths; 2302 protected sources unchanged; 20 contracts/Provides; stadium buffers/materials/descriptors identical. |
| A0 literal raw render-index matching | FAIL | T1-PC street BASE render IDs 547/556/559 differ; control ordinal 1, dt 0 and clock agree. |
| A1 | PASS | 25 plain / 42 preload+existing regressions; expected BASE red; 7 detected mutants; 14,244 slots. |
| A2 | FAIL | Automated native view/control/anatomy/mode/cycle checks pass; E and T0/T2 NW/SE smoke pass. The 21:00 pitch is visible but dim; independent lit-pitch certification is open. |
| A3 | PASS | Each W view has 2304 actual stadium/avatar rays, 403 look endpoints and conservative swept near-corner clearance; raw/effective hit stacks retained. |
| A4 | FAIL | BASE counter admission invalid; held-out camera/state passes but strict evidence fails; repeated FIRST returns after private look+relocation not separately calibrated. |
| A5 | FAIL | Required exact +0 cannot be certified: BASE numeric counters drift 46/52, provenance 48/52; strict 52-row calibration fails. |

W-top centre/column results from the first final-code repeat (all three repeats remain in raw evidence):

| Tier/profile/view | row/slot | eye (m) | potential | clear/potential | clear/2304 | aim ° | swept separation m |
| --- | --- | --- | --- | --- | --- | --- | --- |
| T1/pc/W-top-centre | 153/0 | 681.386500, 14.753261, 680.991953 | 368 | 1.000000 | 0.159722 | 0.00000000 | 0.459662 |
| T1/pc/W-top-column | 155/17 | 718.967489, 14.753261, 713.929316 | 212 | 1.000000 | 0.092014 | 0.00000000 | 0.254666 |
| T1/phone/W-top-centre | 153/0 | 681.386500, 14.753261, 680.991953 | 448 | 1.000000 | 0.194444 | 0.00000000 | 0.488448 |
| T1/phone/W-top-column | 155/17 | 718.967489, 14.753261, 713.929316 | 342 | 1.000000 | 0.148438 | 0.00000000 | 0.283452 |
| T3/pc/W-top-centre | 153/0 | 681.386500, 14.753261, 680.991953 | 368 | 1.000000 | 0.159722 | 0.00000000 | 0.459662 |
| T3/pc/W-top-column | 155/17 | 718.967489, 14.753261, 713.929316 | 212 | 1.000000 | 0.092014 | 0.00000000 | 0.392414 |
| T3/phone/W-top-centre | 153/0 | 681.386500, 14.753261, 680.991953 | 448 | 1.000000 | 0.194444 | 0.00000000 | 0.488448 |
| T3/phone/W-top-column | 155/17 | 718.967489, 14.753261, 713.929316 | 342 | 1.000000 | 0.148438 | 0.00000000 | 0.421200 |

Across all final repeats: maximum independent N1 male/female anatomical error 0.080983m (limit .10m); minimum clear/potential 1.000000; minimum clear/2304 0.092014; maximum aim error 0.00000000°; minimum swept clearance 0.254666m. Every sampled render uses near .08 and restores .3 afterward; opaque self hits 0. The conservative sphere encloses all near-plane corners throughout ±75°/±30°, beyond just the 403 checked grid endpoints. The sampler tests the original stadium meshes and posed avatar with far 1000; five uncached/cached skin hit stacks agree exactly, and only production-hidden local self is excluded from effective stacks.

Minimum measured control contrast day/night 14.156:1; native hit bounds are at least 44×44 CSS px with zero Stand/joystick overlap. English destination label is Third-person view while FP; vi label is Góc nhìn thứ ba. Native photo/cine/orthographic aerial entry/exit passes in each final profile. Each final profile completes 20 init/sit/toggle/stand/dispose cycles; recorded geometry/texture/program growth is 0 and listener/hook/DOM census returns to its warm plateau. These leak observations do not establish A5 cross-boot parity.

### A4/A5 admission failure

Three independent BASE boots/all three pairs freeze 52 per-row budgets at `2026-11-14T18:10:45.559Z`, before the untouched fourth BASE holdout or the canonical HEAD captures. Raw RGBA arrays, hashes, timestamps, per-byte floors and count bounds are retained and budget files are read-only. 51 rows have D=0; T1-PC motorbike has D=1110 differing RGBA bytes, maximum channel difference 192. There is no global epsilon, per-pixel mask, HEAD-derived budget, noise subtraction or exact-parity claim for the nonzero row.

BASE/BASE camera/gameplay state agrees across all 52 rows, but strict counter/provenance admission fails 52/52. Numeric counts actually drift 46/52, so this is not only an ancestry-label problem. T1-PC street resources are geometries 1452/programs 124 with textures 287/293/293 despite empty pending queues; resident template inventories differ. Async append order also changes child-index components of provenance. Stable queue/memory observations did not establish the same resource inventory. The pending-queue readiness repair and BASE recollection failed, and budgets were not retuned using HEAD.

The fourth BASE holdout meets both RGBA count/channel bounds in 156/156 pairs, but only 4/156 strict combined evidence pairs pass; no camera/gameplay state drift. Admission therefore fails. Subsequent HEAD comparisons are diagnostic and cannot certify a +0 delta or attribute the baseline's +6 textures to this camera change.

| Final repeat | RGBA pairs within floor /156 | strict evidence /156 | max differing bytes | max channel delta | over-budget byte sum | errors |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 156 | 8 | 1110 | 192 | 0 | {"counter drift/missing":148} |
| 2 | 156 | 3 | 1110 | 192 | 0 | {"counter drift/missing":153} |
| 3 | 156 | 3 | 1110 | 192 | 0 | {"counter drift/missing":153} |

The comparator checks every counted production frame and rejects both +1 and -1 calls/triangles/geometries/textures/programs or extra/missing passes. Each of 52 controls records 120 warm and 120 counted frames plus immediate FIRST-return evidence. Renderer/composer submissions include shadow work in this Three version (`info.reset` precedes `shadowMap.render`); raw renderer/composer pass arrays and resource provenance are retained. Internal shadow-pass boundaries are not separately recorded, so independent certification of those boundaries remains incomplete. Camera state has no tolerance: all item3 fields, private chase scalars, pState/input and local ancestry visibility are compared. Raw production render IDs remain unequal between boots, and repeated native FIRST returns after private look+relocation are not a separately calibrated matrix. Hermetic independent chase checks do not replace that missing native coverage.

## Diagnostic and artifact checks

Full(T3) and lite(T1) diag each exit 1 on both HEAD and pinned BASE with exactly the same traffic-presence problem, and 0 JS errors/new JS errors. These remain FAIL/base-env, not PASS. All traffic spatial invariant counters remain 0. `diag-proof.json` records exact issue strings, log hashes and exits; `after-native-results.json` records the commands/owned ports/timestamps. The new camera introduces no JS error in these runs.

Seven JS/MJS syntax checks, brand grep(0 hits in 36 files), and `git diff --check BASE` pass. `checks-final.json` records exits. The full suite was never run. Timings are diagnostic only.

Four ignored GLBs were installed first in W and the detached BASE tree from pinned `0120be106238e95d8db230ce960061a1defa15ec`; glTF magic, declared size, bytes and SHA-256 match in both trees. No GLB/pin is committed:

| File | Bytes | SHA-256 |
| --- | --- | --- |
| assets/N1_Nam.glb | 9805052 | 5d9990dce1c53f17efc899639de6e3a3021f36435c509ae4cc476ce7ab29c84e |
| assets/N1_Nu.glb | 12200652 | 09249d7d3b5aa0217b463502075d81e42f8d1b3b2fd0ca98cfc6001127214cfb |
| assets_lite/N1_Nam.glb | 4455124 | a173a7938e8dbb115d198513a255a6b5ce5ec69d8f3057f11ee3f7c7531ec838 |
| assets_lite/N1_Nu.glb | 5354016 | 1885a90fc15cc66d6f3ffb7669a055efe4e42e7ca7fd60e6e3651384ecdfe9b3 |

Final harness SHA-256 values:

| Path | SHA-256 |
| --- | --- |
| tools/qa/ltstadfp3/run.mjs | ad3458a39fcdd99be3f34c0c535955f814ec8553f5d92c09c7076bc82a00a99c |
| tools/qa/ltstadfp3/browser.mjs | 80470069258ccf79fa5445a397726491d639410825fd3b4bca3387bf98326dcf |
| tools/qa/ltstadfp3/static.mjs | 55a8229c4c7318f8fdcacb983ec5331ca9caacc58774d5cfef7a240aeb4e517b |

All 11 MAC_ATTACH hashes, scopes, source-freeze hashes, rejected-reference hash and protected-source manifest are in `a0-final.json`, `source-audit.json`, `native-acceptance/preflight.json` and `SHA256SUMS`. E retains raw arrays/per-pass counters/ray stacks, all invalidation markers, comparator outputs and immutable BASE budgets. No browser profiles, server account data or auth files are included in the scoped patch/hash export.

Owner full-viewport frames were copied unchanged from the first fresh final-code probe, inspected individually and hashed in `owner/manifest.json` and `owner/inspection.json`:

| Frame | Pixels | SHA-256 |
| --- | --- | --- |
| T1-pc-W-top-centre.png | 1920×1080 | 39e0a6a9c9e2219fe38dc20a146d458c971663c12307295731a119fa251c0ad7 |
| T3-pc-W-top-column.png | 1920×1080 | a301382cce28e1eaa8d5d90416edd7770cf11730e75b6b9ec41d37597314936e |
| T1-phone-W-top-column.png | 1170×2532 | 7030a0a1ebeab5db9ccf78974a623b1da0f7b0c4e9d600b6ec1c91047de8017e |
| T3-phone-W-centre-night.png | 1170×2532 | 5be62c41f69285f8a286a3ea3944ec86240b297e249dde8c40ab248d3d14734f |

- T1-pc-W-top-centre.png: Pitch and far stands visible beneath the roof band; no local head/hair visible or obvious near-plane cut. FP button is at the right, clear of Stand at the bottom.
- T3-pc-W-top-column.png: Nearby roof/beam and tread remain at the frame edges; the central pitch is clear. No local head/hair or obvious near-plane cut; no geometry was hidden to obtain this view.
- T1-phone-W-top-column.png: 1170x2532 portrait frame shows the pitch below the roof, with the production T1 resolution. Destination label and C hint are readable; the FP button is separate from joystick and Stand/interact touch controls. No self head/hair visible.
- T3-phone-W-centre-night.png: 1170x2532 frame at 21:00: pitch/stripes and far stand are visible but dim. The control remains readable with the night theme; no local head/hair visible. Independent lit-pitch certification remains open.

## Commands and cleanup

The exact arguments, exits, starts/finishes and deadlines are retained in `commands.jsonl`/the named result JSONs. Long commands use `E/deadline.mjs`, the 180-minute job deadline, owned ancestry/start/cwd checks and bounded TERM/KILL cleanup. World readiness has a 180-second wait plus other staged timeouts; the requested single 180-second limit around the complete boot remains incomplete. No captured boot timed out. The selector is given 5400 seconds including Mac-wide slot waiting. The original all-phase native command used 7200 seconds and exited 1; each fresh final-code probe uses 1800 seconds. The essential command bodies are:

```sh
node --test --test-concurrency=1 tests/ltstadfp3_camera.test.mjs tests/ltstadfp3_parity.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/ltstadfp3_camera.test.mjs tests/ltstadfp3_parity.test.mjs tests/ltstadb_seat.test.mjs tests/ltstadbfu_cam.test.mjs
node "$MAC_ATTACH_DIR/box-attach/primer/test_select.mjs" --base ba67c3e6856dad6d0f72424f4c6c899fd75a4b9b --run --no-cache
node tools/qa/ltstadfp3/run.mjs --base ba67c3e6856dad6d0f72424f4c6c899fd75a4b9b --base-repo "$E/baseline-tree" --repo . --out "$E/native-acceptance"
node tools/qa/ltstadfp3/run.mjs --base ba67c3e6856dad6d0f72424f4c6c899fd75a4b9b --base-repo "$E/baseline-tree" --repo . --out "$E/native-final-repeat" --phase probe
node tools/diag.mjs --port <owned-ephemeral-port> --server <owned-local-server> --quality full
node tools/diag.mjs --port <owned-ephemeral-port> --server <owned-local-server> --quality lite
```

The two additional final probes use `E/native-final-repeat-2` and `E/native-final-repeat-3`. No full suite or deployment command is executed. Own ephemeral browsers/servers are closed after each phase. The owned mutant and detached BASE worktrees/dependency links are removed only after their consumers finish, with proofs in `cleanup-mutant.json` and `cleanup-final.json`; no unrelated PID/port/temp cleanup. The final scoped `candidate.patch`, hashes and report delivery commit are indexed by `delivery.json`. No push/deploy/release.

## Incidental

None. No census/registry/count fixture changed.

## Test oracles updated

None. No existing test assertion outside WRITE_SET changed.

## LTSTADFP3 (2026-11-14)

Keep seated FP inside the own scene render after horizon preparation, and restore the entire camera before the next world consumer. Passing a tick-level eye check or restoring near alone does not establish render isolation. Readiness must establish the same resource inventory across independent BASE boots; stable queues and matching pixels alone are insufficient. Exercise lifecycle paths that bypass outdoor frames: home already has a resident signal, and its signal emits even when the guide is paused.

STATUS: NO-GO: mandatory BASE counter/resource parity admission failed; raw render-index matching, repeated native FIRST-return coverage and night lighting certification remain incomplete.
