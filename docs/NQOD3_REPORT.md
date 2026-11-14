# NQOD3 — indoor N1 actor and player look

2026-11-14. Branch `mac/NQOD3`. Base: `bf22b9bdcdaa6a9458b83aba4751bc4c57de1f0e`.

**NO-GO.** The indoor actor now keeps the outdoor N1 gender, override and outfit, including its first rendered frame. Acceptance still fails G3 (Stand hip displacement and female walking soles), G4 (T1 triangles), and G7 (the absent optional NQOD2 module is rejected by the existing graph audit). No exception to those gates is claimed.

Evidence root: `/Users/macstudio/hp-world-work/jobs-out/NQOD3/`. `acceptance.json` contains the numeric G1–G6 verdicts. `shots/summary.json` has 71 final rows across five boots; its `ok` means capture completed, not acceptance GO. `shots/rows.jsonl`, per-shot JSON, default-camera PNGs, `*-actor.png` detail views, and `T1-contact.png` / `T3-contact.png` are internal evidence. Contact-sheet JSON maps every tile to its original file. `shots/base/` contains two additional pinned-base procedural boots and 34 comparison shots.

## A0

- HEAD initially equaled the pinned base. All 25 base contract/API/absence checks passed (`a0-contracts.json`). The base has NQOD1 merge `0b3b31223` and NQ14RFUF merge `984115f88`; NQOD2 `js/nq/role/outfit.js` is absent. The NQ14RFUF action-selection and camera logic is retained.
- D1 names: `makeN1Player({gender, costumeOverride})`, `rig.costumeOverride()`, `setCostumeOverride`, `setNqExtras`; shared `nqCostumeKey`, `nqLookExtras`, `readSavedNqLook` are present.
- A0 `openGame` boot: TIER 1, GPU and renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. The initial workspace-only server had missing local asset responses, recorded in `a0.json`; it had no page error. A2 serves the pinned Git assets and has zero HTTP errors.
- D1 stand-in: `assets{,_lite}/n2/cong_so_{male,female}.glb` at asset pin `0120be106238e95d8db230ce960061a1defa15ec`, served only by the QA server for the corresponding `nq_hs` URL. Original geometry, materials, joints and clips are preserved. No asset registration or asset bytes in the repository changed.
- Native browsers use `openGame` and its Mac gpulock lease, serially, with ANGLE Metal. The first calibration harness accidentally nested its own lease and timed out; that wrapper was removed before any successful calibration/capture. No lease or foreign process was manually reclaimed.

## Changes

- `js/nq/interior/actor.js`: injectable N1 adapter; constructor override and immediate outfit selection; primitive look comparisons; marker-driven uniform ownership and root/material replacement handling; extras through D1; settled group-local Hips cache; idempotent N1 disposal. Unchanged ticks make no appearance setter calls, and the adapter's unchanged signature path creates no arrays/objects.
- `controller.js`: explicit injected actors retain priority. Real N1 hosts wait up to three seconds for a loaded rig before adoption; Node hosts keep the cloned procedural fallback. Standing restores gameplay position immediately, holds the actor root during Stand up to 1.5 simulated seconds, and releases immediately on movement. Sit/stand/leave/change-cell use `sit(true/false)`. Direct leg/shin writes and the `-.9` offset are removed for both paths; existing fallback tests do not need that offset.
- Seat yaw accepts non-integer radians within ±2π, otherwise degrees; state remains in degrees. Hall seats now face the stage, and classroom 180° is unchanged. Read-only `layout.js`, including its existing hall approach calculation, is preserved.
- Badge rendering uses only the existing `uniformBadgeCanvas(contentText(contentTable(...)))`, CanvasTexture and SRGB. Blank badges are transparent 1×1 canvases. BASE preserves its badge/HS colours; the optional D2 state supports look palettes, female hs/hs_bow lettering, and hsw HS colours without lettering. No regalia/extras module is imported.
- Disposal releases the uniform undo and owned texture, then calls `disposeN1` exactly once. It never traverses N1 template geometry/materials to dispose them. Bare injected N1 rigs also take the `disposeN1` path before procedural traversal.

## Tests

| Check | Pinned BASE | HEAD |
|---|---:|---:|
| New actor regression, plain Node | 2 pass / 22 fail | 24 pass / 0 fail |
| New actor regression, register preload | 2 pass / 22 fail | 24 pass / 0 fail |
| Existing NQ tests, expanded files | 476 pass / 0 fail | 475 pass / 1 fail |
| All NQ including new regression | — | 499 pass / 1 fail / 0 skip |
| Existing NQ01 tests | 46 pass | 46 pass; unchanged |
| G3a/G3c/NX21 graph matrix | 51 pass / 0 fail | missing optional outfit module; new regression |

The new file self-loads `../net/register.mjs` as its first statement and dynamically imports repository modules afterward. Its 24 cases cover (a)–(j), readiness success/failure/timeout, movement/cap release, change-cell teardown, shader replacement, both hsw genders, and explicit actor priority. BASE failures are assertions about absent adapter/yaw/ownership behavior, not SyntaxErrors or timeouts. Evidence: `base-git-red.tap`, `base-red-preload.tap`, `actor-head-plain.tap`, `actor-head-preload.tap`, `actor-calibrated.tap`.

The exact requested `node --test tests/nq/` fails identically on BASE/HEAD with `ERR_UNSUPPORTED_DIR_IMPORT` under this Mac loader. Equivalent `node --test tests/nq/*.test.mjs` runs all 476 existing cases plus the 24 new cases. The detached Git base replay has no skipped cases (`base-git-nq.tap`); an earlier archive-only replay had one history skip and is superseded.

Selector command: `timeout 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base bf22b9bdcdaa6a9458b83aba4751bc4c57de1f0e --run`. It selected 424/1771, full=no. Adding the QA harness selects three more tests; their dependency selection was also run, with a 5400 s deadline. The selected NXJc/NXJcc browser checks ran headless and passed (15 origin rows); Node-only restrictions were not used to skip selected browser tests. Neither selector run requests the full suite.

```text
TEST_SELECT pass=4192 fail=63 files=423 ms=3455318 skip=21
TEST_SELECT pass=726 fail=51 files=56 ms=628515 skip=15
```

Final selection is 427/1771, full=no, for all five files. The original 424-file selection plus the completed 57-file delta selection covers all 427 targets, with no uncovered file (`selector-coverage.json`); the one Darwin quarantine explains 423 and 56 executed file counts. Both exact selector lines above are retained, rather than adding overlapping test counts together.

`TEST_SELECT_WAIT` / `TEST_SELECT_WAIT_QUEUED` are admission waits. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is the supplied base/env quarantine. They are not NO-GO reasons. Final coverage and failure classification are recorded in the evidence directory.

Confirmed inherited failures are kept separate from the new graph regression:

| Failure family | BASE comparison |
|---|---|
| Pages plan and TXP2b | Same 46 ordered source-context diagnostics on BASE and HEAD; `pages-comparison.json`, `base-git-pages.tap`. Three `act3d/textures.js` diagnostics also reproduce directly. No text validator or build tool was edited. |
| E10 census | Same pre-existing `tests/nqo/nqoc_build.test.mjs: box default path`; unrelated to D3 files. |
| NX86, NX07, NX75 | Linux `prctl` / `/proc` supervisor requirements reproduce on BASE (`base-git-env.tap`). |
| I1a / I1e server | Same `/work/i1a-restart-*` and `/proc/self/task/<pid>/children` failures on BASE (`base-git-server-env.tap`). |
| I1e activation | Same `/proc` scan failure on BASE (`base-i1e.tap`). Two selector-owned interval fixtures and two BASE-replay fixtures were stopped only after checking PID ancestry and their cwd inside this worktree/own output tree; ownership and signals are recorded in JSON. |
| Ring/SENS pins | Same ring NE/SW baseline pins and transport-content hash mismatch reproduce on BASE: 23 pass / 3 fail (`base-git-pins.tap`). |
| NX140 controls | BASE reproduces both `minimizedReplay.verified === false` failures at the same assertions (sync pair replay and separate async replay). Isolated pairs vary between 1 pass / 1 fail; the valid seeded sequence passes. Evidence: `base-git-nx140*.tap`, `head-nx140-focused.tap`. |

The 63 main-run failures comprise the new optional-import audit family and the inherited families above. The final tracked/indexed reference check additionally proves that Pages rejects the absent optional D2 target (`refs-comparison.json`). The committed-source Pages plan replay confirms 47 diagnostics: the same 46 inherited source-context findings plus this new missing reference (`postcommit-pages.tap`). It is new and is not hidden among the inherited diagnostics.

## G1–G7

| Gate | Result | Evidence / numbers |
|---|---|---|
| G1 body/look | PASS | 67/67 indoor rows loaded, compatibility=false, fallback=false, same gender/override/outfit as outdoors; no visible procedural actor. All 36 observed first indoor frames have bodies. All 17 measured room entries add zero NQ template GETs; both rigs select the same gender/LOD/override URL. |
| G2 clips | PASS | 16 Idle, 16 Walk, 8 SitDown, 10 settled Sit (including null override and portrait), 8 Stand, 8 after-Stand Idle, plus one null-override Idle. Clip change traces record the sequences. Run N/A: indoor speed is capped at 1.6 m/s. |
| G3 contact/facing | FAIL | All 10 settled Sit rows meet seat XZ ≤0.0221 m, clearance 0.1272–0.1303 m, sole −0.0374…−0.0127 m, facing error 0°. Stand-mid Hips are 0.4085–0.6201 m from the seat. Eight female Walk rows float 0.0414–0.0435 m above floor, exceeding 0.03 m. |
| G4 cost | FAIL | T1 0/35 room rows pass; T3 32/32 pass. T1 actor LOD is correctly lite, but D1 stand-ins are 29,900 triangles at both LODs. Maximum room counters are 21 calls / 37,999 tris. T1 limit is 20,000 tris. Even null-override N1 gives 21,141 classroom Idle / 20,074 Sit tris. |
| G5 resource lifetime | PASS | 15 enter/leave cycles; geometry/texture counts return within ±2 per cycle and final baseline (T1 exact; one T3 background drain is −2/−2). Outdoor N1 remains loaded with its current look. Shared-asset disposal spies stay zero; N1 disposer and owned texture are released once. |
| G6 errors | PASS | Five successful boots: zero page errors, zero console errors, zero HTTP 4xx. Four documented NQ stand-in URL mappings are served successfully. |
| G7 tests | FAIL | New 24 cases pass plain/preload; all NQ01 tests pass. Existing NQ13, G3a/G3c, NX21 and final-source Pages references reject the optional missing D2 import. This is new and is not classified as base/env. |

## Seat measurements and motion limits

`SIT_HIPS` defaults are measured group-local coordinates from the native T1 D1 probes. Each live (gender, override) pair replaces the default after 0.5 s in Sit. `HIP_CLEAR = 0.13 m`: the original 0.10 m left stand-in soles 5.3–6.7 cm below floor; 13 cm meets the specified settled-seat clearance/sole bands. It is slightly above the suggested ~8–12 cm range, with the measured reason recorded here.

| Gender | Hips x | Hips y | Hips z | HIP_CLEAR |
|---|---:|---:|---:|---:|
| Male | 0.176997 | 0.604033 | −0.346197 | 0.13 |
| Female | 0.193656 | 0.687588 | −0.584910 | 0.13 |

Classroom seat_01 / hall seat_1_1 both pass settled contact and facing. Stand uses a substantially different authored Hips XZ from Sit: preserving the seated group root therefore does not preserve Hips at the seat. The stand-ins' Stand clips last 6.2083 s male / 4.7083 s female, longer than the required 1.5 s root-hold cap. The cap and immediate gameplay standing point are implemented as specified; no claim that G3 passed is made.

SitDown approach pop (XZ root translation, permitted by task): classroom 0.9708 m male / 1.0933 m female; hall 0.8439 m male / 0.9760 m female. Full 3D values and original approach points are in `acceptance.json`. SitDown is sampled at ~0.5 s and is not mislabeled as settled Sit. The normal seated camera faces the board; detail PNGs use a documented QA camera to expose the actor without changing production camera behavior.

Walk foot-slide estimate at SPEED=1.6 (`stride.json`): authored backward ankle stance speed medians are 1.17–1.24 m/s male and 1.23–1.30 m/s female. A 3 cm ankle contact band estimates 0.227–0.347 m maximum stance slide for the male 4 s Walk clip and 0.073–0.080 m for the female 1 s Walk clip. These are CPU estimates from unchanged pinned clips, not a sole-contact solve or a new gait acceptance claim.

## Cost versus pinned BASE

Default-camera standing rows, same room/point. Columns show calls / triangles. Native renderer counters, not FPS estimates.

| Tier | Room | BASE procedural | N1 stand-in | Delta |
|---|---|---:|---:|---:|
| T1 | hall corridor | 19 / 4,235 | 20 / 33,406 | +1 / +29,171 |
| T1 | classroom | 20 / 6,970 | 21 / 36,141 | +1 / +29,171 |
| T1 | tradition | 13 / 2,948 | 14 / 32,119 | +1 / +29,171 |
| T1 | assembly | 18 / 8,828 | 19 / 37,999 | +1 / +29,171 |
| T3 | hall corridor | 19 / 6,727 | 20 / 35,898 | +1 / +29,171 |
| T3 | classroom | 20 / 7,274 | 21 / 36,445 | +1 / +29,171 |
| T3 | tradition | 13 / 3,172 | 14 / 32,343 | +1 / +29,171 |
| T3 | assembly | 18 / 8,828 | 19 / 37,999 | +1 / +29,171 |

With unchanged assembly geometry/blob cost of 8,099 tris, a T1 actor asset must be ≤11,901 tris to fit 20,000. A nominal 15k outfit cap alone is insufficient. Assets/room LOD changes belong to the asset/room owners, outside this write set.

## Required work outside WRITE_SET and gaps

No file outside the five allowed repository paths was edited. No incidental census/registry edits were needed.

1. `tools/qa/i1_offgraph.mjs:189` / `:211`: the graph unconditionally queues literal dynamic targets, then records the absent `js/nq/role/outfit.js` as missing. Runtime only attempts that import when D2's `UNIFORM.looks` palette exists, and catches an absent import. BASE has no palette/module. The graph owner needs an AST-proven optional edge for this exact guarded import; all other missing imports must remain errors. Proposed diff is provided in `NQOD3_REQUIRED_OUTSIDE.patch` in the evidence directory, syntax checked but **not applied or acceptance-tested**. `tools/build_pages.mjs:549` likewise rejects the missing reference; either merge D2's real module before D3 or obtain an owner-approved optional-reference policy there too. Removing the requested D2 support or hiding the import from either audit was not used as a workaround.
2. `js/n1_character.js:388` only raises soles; it cannot lower the female walk frame that is already above ground. A proposed owner-reviewed change is below. N1 is read-only for D3; this is not applied or certified as a complete animation fix.

```diff
- if (Number.isFinite(lowest)) root.position.y += Math.max(0, Math.min(0.3, rig.group.position.y - lowest));
+ if (Number.isFinite(lowest)) root.position.y += Math.max(-0.3, Math.min(0.3, rig.group.position.y - lowest));
```

3. Stand needs consistent Sit/Stand root motion and clip timing, or a separately approved N1 seating-anchor API that preserves SitDown. The current D1 stand-ins cannot meet the fixed-root/Hips gate and 1.5 s cap together. NQOC/NQOE own final outfit clips and lite geometry; D3 does not rewrite those shared templates.
4. Club badge is not mirrored: BASE's badge state is private and has no getter. No API was invented. D2 is absent, so native cn/le palette switching and final NQ outfit appearance await D2/NQOC; injected cn/hsw palette/badge/extras cases are covered by Node tests. D5 factory registration is left to D5.
5. Codex reviewed both contact sheets: look persists in all rooms and the marker-only school uniform is visible. Stand drift and chair/desk intersection are visible; final school-asset visual approval is not claimed. Claude visual review remains pending under the owner's no-child-agents rule.

Only own QA servers/browsers and verified own test fixtures were managed. No push, real Wrangler/account operation, deployment, release, sudo, shared server restart, or credential/auth-home access occurred. Selected Pages checks use their shipped `stub_wrangler` and temporary dry-run directories.

## Knowledge — for NQO-F / KNOWLEDGE §5 (six lines)

- Construct indoor N1 with the source override, then set outfit before awaiting ready; a warm room entry should add zero template GETs.
- Dispose an indoor N1 through its public disposer; uniform clones and badge texture have a separate owner.
- Cache Hips in rig-group local space per gender/override; Sit and Stand authored root motion can differ by more than 0.6 m.
- Hall seats use fractional radians while classroom seats use integer degrees; controller state stays in degrees.
- The current T1 assembly leaves only 11,901 asset triangles for an N1 actor under the 20k total budget.
- Optional D2 imports need an explicit audited graph policy; BASE absence must not be disguised as a passing source audit.

NQOD3_NO_GO: G3 Stand/feet, G4 T1 triangle budget, and G7 optional-import graph audit fail; Claude visual review pending.
