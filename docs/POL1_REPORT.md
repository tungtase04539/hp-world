# POL1

Snapshot BASE: `632fe914d6b50c484a9e649e3efde6776ba38275` (single box snapshot; no noibo ref or host history). Task provenance: G7FFUFU `7c26e6b6`, G2cFUFU `661f8e15`, G8cFUFU `981c523c`, G3fFUFU `ac4400b3`, REL2 `259fa45d`. `4a63d95f` belongs to G15dF, not G2cFUFU. These host hashes are provenance only.

CPU render; no GPU timing or owner-look claim

## Implementation and scope

1. Home: only `refreshFloorControls` changed. The existing small remains in its original position, now id `g7-home-light-hint`; every light toggle describes it. Disabled VI/EN copy explicitly asks the player to stand beside the switch. Native disabled, distance >1.5 m, aria-pressed and toggle action are preserved. Real-initHome tests cover missing/distant player, exact 1.5 m, approach/leave/reopen and light state. No home CSS change.
2. Jobs4: added neutral TEXT.locked (Chưa mở / Locked) and selected it before active/accept when unavailable. Reasons/fallback, classes, IDs, callbacks and enabled labels remain. Two-board VI/EN rerender regression passes. No Jobs4 CSS or shared token change.
3a. Historical provenance: appended `## G8cFUFU` to `docs/G8_FU_REPORT.md`, preserving all previous bytes/results. The box stopped PARTIAL after API errors without its report/night evidence; host fix89bd75bc is included in merge981c523c. Four owner images were made before89bd75bc (18:13 vs18:21:48 +0700,06/11). Their “after” is pre-fix box state, not merged noibo or POL1. The historical v2_features rerun was not done. Original paths and all four attachment hashes are in the appended section; no historical PNG committed or reused as a new lamp comparison.
3b. Lamp: exact closed indexed `CylinderGeometry(.32,.5,1,16,1,false)`, one `InstancedMesh(shadeGeo,lampMat,1)` named shop4-lamp at(12,2.6,7.5), scale(1.8,.4,1.2). Bottom footprint1.8×1.2, top radii.576×.384. Single MeshStandardMaterial: #8a6a3c / emissive #ffd9a8 / roughness.8, emission.15+.2*night (.15 day/.35 night). Existing cord and single unshadowed PointLight28·night/distance10/decay2 retained. New shadeGeo is owned/disposed; accounting uses index.count/3. Across all ten templates × four tiers × hours0/6/12/18/21 with16 occupants, maximum8calls/1,062triangles versus BASE8/1,010. Delta per tier+52triangles, zero extra calls/lights/textures/transparent/shadow passes. A48-person input remains capped at48 body-part instances (16 rendered occupants); actor capacity unchanged. Unique resources dispose once across repeated dispose, and day→night→day restores state. Existing G8 single-lamp/table-floor/title/lifecycle assertions were not edited.
4. Kite: appended raw-byte provenance table for four root PNGs and the six URLs derived from actual live HUD code, including the stats loop and root reel icon. Unused lai excluded; separate fishing icons path retained. Old fish/pin attribution and all four pin hash rows preserved. All ten current hashes equal dispatch inventory and checked-out bytes equal Git blobs; no EOL normalization/art/HUD edit.
5. Ship: replaced only existing disabled rule with opacity1, explicit port ink/surface, dashed border and cursor default. All geometry/native disabled/classes retained; no port.css/crane.css edit. The added source-derived contrast assertions preserve the portrait notice/gauges check and distinguish BASE fallback-night4.315983:1 from UI3-night4.607:1 at opacity.5.

Changed paths: KNOWLEDGE.md; assets/uikit/activities/PROVENANCE.md; css/v2/port/ship_shift.css; docs/G8_FU_REPORT.md; docs/POL1_REPORT.md; js/home.js; js/interior/shop4.js; js/jobs4/board.js; tests/pol1_ui.test.mjs; tests/pol1_lamp.test.mjs; tests/pol1_provenance.test.mjs; tests/pol1_report.test.mjs; tests/v2/g3f_css.test.mjs. Everything outside the task allowlist is unchanged. No dependency install, new runtime API, generated/art file edit, push or deploy.

## Provenance: raw bytes

All rows source: Claude Design, Phố Cảng, self-made (activities3d, 2026-10-31), citing js/hobby/kite_mesh.js:4.

| File | SHA-256 |
|---|---|
| `assets/uikit/activities/kite-canh-en-256.png` | `6e12017a3bf3d6509e7d08137d69a82c226d375ce27e4fa81a09d41b5f03bb06` |
| `assets/uikit/activities/kite-canh-en-512.png` | `8092dea96906de85c1d00d71c13ab7f3ba8e76fdf0fb8ffbdc098b9dd8ccb8c9` |
| `assets/uikit/activities/kite-canh-phuong-256.png` | `5e495f3f242424223a0eba169bec4b08d93a55a8358a334628d2fe0223cb434a` |
| `assets/uikit/activities/kite-canh-phuong-512.png` | `9d0dc8170393eb0b2ec3ff72e266357f21f8e4fdb7c8191945e49d2be3934741` |
| `assets/uikit/activities/ic-cuon-day-24.svg` | `c32bea0b07f200d46912f37b33aabef326aaaaf3a569d64831c20fb5a863a18a` |
| `assets/uikit/activities/ic-day-dieu-24.svg` | `7b38e89fcb0fc1c4164bcc04ff53b98d9bbbb4e8cd159ff14240e4a6df324fa1` |
| `assets/uikit/activities/ic-do-cao-24.svg` | `5e40da93b74f2b7ee399615e846b64821bf78a1972f1ca22026f2b923cae0dd1` |
| `assets/uikit/activities/ic-gio-24.svg` | `4d4a0797c66a587d76d7df80d14deb3110e6424e8e9101f33078820aae14fa67` |
| `assets/uikit/activities/ic-tha-day-24.svg` | `bca3f3dfe7652c24efb902cd95161c491b31cca897aa4032b921d2678d591dd5` |
| `assets/uikit/activities/ic-tha-dieu-24.svg` | `941a9c20d277b440071ca8b267f532cb20215bdccf701893626e64c985920012` |

## Verification and evidence

Evidence root: `/work/evidence/pol1/`; browser matrix: `/work/evidence/quality/pol1/`; Gate B: `/work/evidence/quality/pol1/gateb/`. Evidence-only runner/fixtures are outside the patch. No test requires attachments after merge.

- Input/REQUIRES audit: exit0; inputs.json/requires-base.json, all actual symbols present.
- BASE named G7/G2/G8/G3f regressions:88/88,0fail/skip/cancel,exit0 (regression-base.tap/.exit).
- Tests first, product/docs untouched:13tests,3pass/10fail,exit1; meaningful missing hint, wrong locked label, missing historical section, cuboid/emission, missing provenance row, opaque-disabled/night-fallback failures (red.tap, red-structured.tap, red-proof.json). No import/dependency error counted.
- Focused implementation:13/13,exit0 (focused.tap/.exit).
- Required combined final command:100/100,0fail/skip/cancel,exit0 (final.tap/.exit); all named original suites retained. No relaxed existing assertion or new skip.
- Waterbfs:5/5 destinations reached,exit0 (waterbfs.txt/.exit; raw water_debug.png).
- Scope preflight:exit0 (scope-pre.json), exact hunk boundaries/append-only files pass. Final audits/review are recorded below and in self_review.md.

### Browser outcome: FAIL / evidence incomplete

The exact required quality command exited1 (`quality.log`, `quality.exit`), with ONE installed-helper Chromium session and no second launch. The flag-off world entered at tier1; actual gpu/UNMASKED_RENDERER: `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`. Real `__hp.diag()` returned [], helper pageerrors0/consoleErrors0/HTTP errors0; `flag-off-world.png` was captured before navigating the world to about:blank.

CDP recorded local `assets_lite/N1_Nam.glb` request1889.563: HTTP200 then ERR_ABORTED/canceled. The final assetFetchLog also records that asset successfully loaded (5,933,100bytes,error:null), but the strict A4 failed-local-request gate is retained as FAIL. It is not waived as a missing-lite404. There are no known404 omissions in this run. Raw world state/errors/network evidence: `/work/evidence/quality/pol1/diag-reuse.json`, `flag-off-network.jsonl`, `flag-off/summary.json`.

The FIRST BASE legacy-home fixture failed because of two evidence-runner defects: its document URL lacked a root base URL, so initHome's relative CSS requested `/__pol1/css/home.css` and got500; its renderer wrapper accessed render from WebGLRenderer.prototype even though Three defines it on the instance, causing a TypeError. The fixture readiness wait then hit its30s bound; cleanup closed all owned browser/server processes. These are fixture errors, not demonstrated product failures. Exact attempted scripts are preserved at `/work/evidence/pol1/attempt-1/`. The evidence fixture is corrected for host POL1S (`<base href="/">`, no faulty wrapper), syntax-check exit0 only; it was NOT rerun. Failure detail: `/work/evidence/pol1/browser-failure.json`.

Delivered browser matrix:0/32 frames,0completed fixture rows. Missing: real VI/EN computed contrast,44px hit bounds,390px overflow measurements, matched BASE/candidate legacy-home DOM/styles/callback/movement/teardown parity. Production home bytes outside refreshFloorControls are unchanged by the scope audit; that does not establish the missing behavioral browser parity.

### Contrast from source arithmetic only

`source-contrast.mjs/.json/.txt`, exit0, derives colors from actual production CSS/UI3 tokens and alpha-composites Jobs4 fill-quiet over card. The source assertions also composite disabled element opacity over port surface and account for the unchanged opaque ancestors. Browser-computed cascade/visibility/hover/hit bounds were NOT measured, so the following values are analytical evidence only.

| Control/state | Day | Night |
|---|---:|---:|
| Home hint, enabled/disabled |13.814503:1|13.814503:1|
| Home disabled label, normal/hover |7.690010:1|7.690010:1|
| Jobs4 disabled label, normal/hover |5.829446:1|5.615633:1|
| Jobs4 reason |6.555406:1|6.711013:1|
| Ship BASE fallback,opacity.5 |2.789275:1|4.315983:1|
| Ship BASE UI3,opacity.5 |3.211700:1|4.606708:1|
| Ship candidate fallback,opacity1 |11.300381:1|12.739434:1|
| Ship candidate UI3,opacity1 |15.709742:1|14.156459:1|

No conditional home/Jobs4 CSS additions were justified by this evidence; their existing palettes remain byte-identical. The ship regression distinguishes the night fallback failure from the narrowly passing UI3 night BASE value rather than claiming both fail.

### Gate B / lamp review: NOT RUN

The eight matched night PNGs and `lamp_shop4_night.json` were NOT produced; `/work/evidence/quality/pol1/gateb/` has no owner bundle. No frame SHA-256 can be supplied, and no LG1/LG2 pass or LG3 ratio is claimed. LG1/LG2/LG3 are NOT RUN. Emission remains the initial .35; the conditional .25 reduction was not used because LG1 was not measured. The node-tested shape, counts and disposal are retained as PARTIAL3b.

Module raw-byte SHA-256 (not rendered-frame evidence): BASE `fee81c0ca04a8fbb37275e1eb3784b5a33da0ac2fcf3a4f19bd65d981ffb3dd0`; candidate `6d64f1bdb3b18e2f44f65b955625baef281a32e0b3fe1e13c5545ee28feff50b`. Recorded in `/work/evidence/pol1/lamp-source-hashes.json` with captured:false. There are no corresponding frame hashes. Historical G8cFUFU PNGs were not substituted.

Visual comparison: NOT PERFORMED — no matched lamp pair exists; no owner-look or box-look pass. Host POL1S must collect the complete matrix/parity/Gate B bundle from the corrected fixture and revalidate the world request gate. H1 sectionD remains “Đang làm” until a valid matching bundle exists.

### One self-review

One source/acceptance review completed, including limited hunks, exact copy/IDs/native-disabled behavior, retained original assertions, single lamp/material/point light, counts/disposal, raw art hashes, historical chronology, allowlist and excluded work. No additional product changes were needed. Detailed item → PASS/FAIL, commands, exit codes and paths: `/work/evidence/pol1/self_review.md`. Implementations1/2/3b/5 are node-verified but browser acceptance remains incomplete; documentation3a and provenance4 pass. Final contract/Provides, scope, brand scan and diff-check exits are recorded in the evidence files; no new brand hit or outside-file edit is accepted. Evidence size is below100MiB (about1MiB before final logs).

## Deferred and excluded work

Item6 portrait mid-blend and wide crane/plinth trimming remain for later G3 polish after G3h/G3gFU, requiring a real-GPU host capture and aspect<1.8 occlusion gate. Current CPU port stage shots are not a framing-quality baseline. Do not assign either camera follow-up to G3h lobby or G3g shared/scoring.

Also excluded: G4eFUFU gauge wrapping (G4f owns food; wait for merge); G4eFUFU dispose race (logic); G3bFUFUFU QA framing (tools only); G3eFUFUFUFUFUFU welder (blocked/not small); XB6/X0e/XB10/XB3B/X0d graphics chain; E3bFFUFUFU (E3c); shop4 portrait lookAt (Gate B isolates lamp); V2GATE release. No Activities/chess host API/fishing-kite hold work, gameplay/economy/owner-number change, new design assets or M2.

Owner questions: none. The owner lamp-look verdict is a later handoff and does not gate box completion.

## Host handoff H1–H6

H1. At merge copy gateb/ to jobs-out/POL1/gateb/. Verify manifest after module SHA matches merged noibo and before SHA matches pre-merge noibo, then repoint staged/GATE_B_PLAN.md §3D and lamp.shop4_night in staged/gate_b_extras.template.json. Missing bundle/hash mismatch means sectionD “Đang làm” and POL1S shots-only from this fixture; never substitute stale G8cFUFU images.

H2. Before push run unchanged stock tools/diag.mjs + waterbfs + tour on the merged host tree. The box uses actual live-world diag-reuse, with no adapter/loader or extra backlog item.

H3. Optional in-game night capture through existing G8 shop4_shots under gpulock:PC T3 4060 / phone T2M. Record SHOP4-TONE: legacy scene.js:73 forces ACES.92 while shop4 inherits world renderer; verify each tier later. This is not a Gate B blocker.

H4. Owner “Chép kết quả phụ” lamp duyet closes lamp backlog; can_sua becomes POL1F shop4.js + owner note (portrait idea may join). Keep lamp backlog until that verdict.

H5. No I1 dependency. Whichever merges second reruns both suites on the merged tree before merging: `timeout 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1a_*.test.mjs tests/pol1_*.test.mjs tests/v2/g8_client.test.mjs`.

H6. On merge remove G7FFUFU/G2cFUFU/G3fFUFU-contrast/G8cFUFU-report backlog lines. Keep lamp until H4 and both G3 camera lines. Host files/logs are outside box scope.

STATUS: PARTIAL: browser matrix, computed UI measurements, legacy-home parity and Gate B LG1–3 missing; strict A4 canceled local request
