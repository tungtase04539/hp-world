**G5f — shared city bus / Đò Bến Bính, 2026-11-06**

Archive BASE: `352d0db91d6c7aed353af0fa3329a4b2aba65883`; dispatch source revision: `762e2c8849b6c88beb38cafecf6a2dd42cfb6fb8`. Primer was read first. `/work/attach/G5f-in/COMMON.md`, relevant APPROACH §§3.6/4/5.8/6–9, BASE_FACTS, D7 §§5–7, both selected vehicle SVGs, vehicles/liveries JSON and provenance were inspected. SHA256SUMS: all inputs match; REQUIRES: 8/8. Logs: `/work/evidence/g5f/input_sha256.txt`, `requires.txt`, `source_baseline.json`.

Input vehicles SHA256 `3dfbcb13c25d555a253dc633bf8c27c85184103f4eb7f66492c82bd07e208931`; liveries `70adf147d35af2a8790b49045a350636026a185c5b116090c0adaaf1a64761b7`. Runtime consumes `VEHICLE_KIT_DATA`; it does not keep a second numeric vehicle table. Protected upstream files are checked byte-for-byte against BASE.

**API and ownership**

| API | Exact return / contract |
|---|---|
| `buildBusGeometry({profile,route=first D7 route,interior=false,doorsOpen=false}={})` | ONE owned BufferGeometry, no groups; profile required: T3/T2/T2M/T1/T0/far. Route must be a D7 key. Interior and door state are explicit booleans. |
| `buildFerryGeometry({profile,variant='do_ben_binh'}={})` | ONE owned BufferGeometry. Only assigned Ferry A; the unassigned thuyen_chai request rejects. |
| `loadBowEyeTexture({doc,onError,retry=false,timeoutMs=30000}={})` | Promise of a shared-resource lease `{texture,material,bytes,url,release,dispose}`. Release/dispose idempotent. First request supplies document/decode timeout; concurrent requests share decode and canvas. |
| `geometry.userData.resources` | Borrowed named `kitMaterial`, instanceColor, materialTextureBytes, ownership string; bus also routeColor, createDisplay, createDisplayBatch; ferry also createBowEyes. |
| `resources.createDisplay({doc,routeNumber=body route,destination=''})` | Owned overlay lease `{geometry,material,texture,textureBytes,calls:1,triangles:8,update,dispose,release}`. `.update({routeNumber?,destination?})` changes this display; shared users keep their slot. |
| `resources.createDisplayBatch({doc,entries:[{routeNumber,destination,matrix?},...]})` | One owned overlay geometry / one draw for multiple routes, with 8 tris per bus. `.update(index,{matrix?,routeNumber?,destination?})` changes only that entry. Matrix defaults to identity and must be finite. |
| `resources.createBowEyes({doc,onError,retry,timeoutMs})` | Promise of one owned overlay geometry containing BOTH eye quads (4 tris / 1 draw), sharing the loader lease's material/texture. Far returns null, with no load. |

Body templates and kit materials are cached for the application's lifetime. Every returned body/overlay geometry has independent attributes and caller-owned disposal. Body disposal does not implicitly release separately acquired overlays. Canvas atlas and eye material/texture live until the final lease releases; consumers must call lease.dispose(), never dispose a borrowed material/map directly. A late asynchronous eye lease must be released if its owner has already stopped. Failed decode rejects with `code:'bow_eye_load'`, invokes onError, caches failure, and retries only explicitly; it never resolves a blank texture. No import-time document, fetch, Image creation, registration or scene operations.

All bus route bodies share topology/material. Fixed cream uses CH.FIX; the route band uses existing CH.PAINT/instanceColor (white coefficient), so one InstancedMesh batches routes. This maps D7's proposed PAINT2 to the existing kit channel, without aPaint2 or a new shader. The canvas atlas is shared across all route/destination pairs per injected document. Multiple buses can use the batch port to meet the separate single display draw budget.

Both kinds use existing E15 head/core/lens channels, and the bus also tail/core/lens plus AMBER. Ferry masthead is all-round; port red stays +X, starboard green stays -X. The standard kit material's built-in emissiveMap carries nav colours and canopy bulbs in 4 RGBA texels (16 bytes); emissiveIntensity reads existing KIT_U.uNight in onBeforeRender. There is no custom shader patch, extra point light or weather/time clock.

**Frame, sockets and shape**

Units: metres, +Y up, +Z nose/bow, +X LEFT. Bus origin is below footprint centre, wheel bottoms Y=0; host adds actual road height. D7 bus is L10.60/W2.50/H3.22, wheelbase5.30, wheel radius.48. Floor top .40; front door z[4.12,5.17], mid[-.05,1.05], both on -X. `.userData.doors` keeps board[-1.85,0,4.65], alight[-1.85,0,.50]. `.userData.sockets` is the original frozen D7 object: driver[.55,1.15,4.35], six seats, three standing positions, seatCamera[-.75,1.55,1] -> [-6,1.2,3.5], FOV62. Near bodies use actual apertures with dark frames; one opaque kit material retains the view through windows and doors. Door variants are static geometry; G15 owns timing/state selection. Seats, steering, floor and two steps merge into the same body when interior=true. Host owns people/actors using the sockets.

Ferry origin Y=waterline0; host adds waterLevelAt(x,z), not terrain height. Keel=-.45, L11.0, beam2.80; canopy top2.30. The explicit D7 mast extends to2.65; that is the total above-water envelope, not canopyH. Near hull has 7 loft sections with an open interior, tapered deck and raised bow. Source hull depth1.05 versus draft+gunwale1.07 is within3%. Benches reach passenger socket Y=.75; deck/boarding/bike bays Y=.32. Original frozen sockets include boatman[.55,.32,-4.1] npc n31_bac_hai, 12 passenger seats, two bike bays, board[0,.32,4.6], and cameraRide[1.2,2,-3.5] -> [0,1,12], FOV60. Motion metadata is returned unchanged; motion/service logic belongs to the consumer.

Master eye file is a BYTE-IDENTICAL copy of the attached original. SHA256 `7263f49f82b6a0b5e4a2f9ab9beaba6c50bd73551c1af5b60931ab78cf6da7a1`. Only shared source: `assets/v2/d7/ferry_bow_eye.svg`. The parsed SVG has no text tag, foreign resources or external links; only svg/title/path/circle. Image natural size420x220 =>369600 RGBA bytes, no mipmaps. Right quad mirrors the shared art; its vertices follow the hull surface with the inherited .006m decal offset. The nominal eye positions/dimensions remain recorded from D7.

**I1 / G15 / G6e consumption**

This is an executable consumer pattern; G15/G6 registration/binding entry points are future owner contracts, not APIs claimed to exist on this BASE:

```js
import * as THREE from 'three';
import { buildBusGeometry, buildFerryGeometry, loadBowEyeTexture } from './vehicle_kit_transit.js';

// I1 injects this one port object into G15d, and the same loader into G6e.
const geometryPort = Object.freeze({ buildBusGeometry, buildFerryGeometry, loadBowEyeTexture });
const busGeometry = geometryPort.buildBusGeometry({ profile, interior: riding, doorsOpen });
const r = busGeometry.userData.resources;
const buses = new THREE.InstancedMesh(busGeometry, r.material, poses.length);
busGeometry.setAttribute('aOpt', new THREE.InstancedBufferAttribute(new Float32Array(poses.length), 1));
poses.forEach((p, i) => {
  buses.setMatrixAt(i, p.matrix);
  buses.setColorAt(i, r.routeColor(p.routeNumber));
});
const displays = r.createDisplayBatch({ doc, entries: poses });
const displayMesh = displays && new THREE.Mesh(displays.geometry, displays.material);
// G15 updates its own actual poses; no route/timetable is implemented by the kit.
buses.setMatrixAt(i, nextMatrix);
displays?.update(i, { matrix: nextMatrix, destination: nextDestination });
// Owner removes meshes, then releases only resources it owns:
displays?.dispose(); busGeometry.dispose();

const ferryGeometry = geometryPort.buildFerryGeometry({ profile });
const ferry = new THREE.InstancedMesh(ferryGeometry, ferryGeometry.userData.resources.material, 1);
ferryGeometry.setAttribute('aOpt', new THREE.InstancedBufferAttribute(new Float32Array(1), 1));
ferry.setColorAt(0, ferryGeometry.userData.resources.instanceColor);
// Put ferry matrix origin at the actual water surface; apply D7 motion in the owning controller.
let stopped = false, eyes = null;
const pendingEyes = ferryGeometry.userData.resources.createBowEyes({ doc, onError: reportError });
pendingEyes.then(lease => {
  if (!lease) return; // far has no overlay
  if (stopped) { lease.dispose(); return; }
  eyes = lease;
  // Owner attaches new THREE.Mesh(eyes.geometry, eyes.material) using the same boat transform.
}).catch(reportError);
function stopFerry() { stopped = true; eyes?.dispose(); ferryGeometry.dispose(); }

// G6e receives this bound function from I1; no second SVG/texture loader in its package.
const acquireRiverBoatEye = options => geometryPort.loadBowEyeTexture({ ...options, doc });
const riverEye = await acquireRiverBoatEye({ onError: reportError });
// G6e builds its own quad(s), borrowing riverEye.material / riverEye.texture.
// Keep the lease until those quad(s) have been removed; then:
riverEye.release();
```

In an actual consumer, await local fonts before first display drawing (Saira Condensed700 / Be Vietnam Pro600); calling update with unchanged text repaints after fonts become ready. The example's poses/index/timing/scene are supplied by the owning controller. Use actual instance matrices for both bodies and display batches; mark instanceMatrix/instanceColor updates as needed. Nothing in this package registers G15, implements service/timetable/stops/fuel, changes wire kinds or proves a live route works.

**Defaults, derivations and owner questions**

The task forbids editing the G5a content-defaults owner. Rendering defaults are therefore explicit in this module/userData and below; no geometry numbers are duplicated into an independent vehicle definition.

| Default / derivation | Value and provenance |
|---|---|
| Required profile | Explicit D7 profile; no device/touch inference. |
| Bus options | First route key from D7 (01), interior=false, doorsOpen=false; destination='', routeNumber defaults to selected route. |
| Ferry option | Only do_ben_binh; optional thuyen_chai is unassigned D7, not a G6 river boat. |
| Body/material lifetime | Owned deep geometry clone; shared private templates + named kit materials/palette for application lifetime. Source G5b ownership convention. |
| Eye load | doc required on initial load; retry=false; timeoutMs=30000; onError optional. Rendering I/O defaults; first request owns decode settings. |
| Display atlas | 384px front +128px number, row64px, four slots per D7 route =>12 slots /512x768 /1572864 RGBA bytes. Explicit bounded rendering defaults. Full atlas reports failure; exclusive slots can repaint in place; shared slots stay protected. |
| Display text | Max64 Unicode codepoints after NFC/trim/uppercase, Saira Condensed700 48px route; Be Vietnam Pro600 28px destination. Font families/weights and amber/background from D7 livery; pixels/cap are rendering defaults. Layout uses row-height ratios: inset1/8, route width3/2, destination X13/8 and width front-7/4 rows, number centred. |
| Texture settings | All SRGB. Current inherited bus atlas: mipmaps, LinearMipmapLinearFilter minification, LinearFilter magnification, anisotropy4 (task revision68fd463d; verified again by G5fFU). Eye canvas linear/no mipmaps; nav palette nearest/no mipmaps, 4x1 RGBA. Source natural eye dimensions, no duplicate raster asset. |
| Eye overlay material | Standard map, alphaTest.01, transparent/depthWrite=false, roughness=G5b steelRoughness.7, metalness0, polygonOffset factor/units=-1. Rendering defaults. |
| Kit material defaults | Named g5f_bus/g5f_ferry use existing kit defaults walk='none', shirts=false, std=true. Templates/material/palette stay with the application cache. |
| Kit roughness/lamps | Imported G5b defaults: paint.35, glass.09, steel.7, lens.06; rimScale.94/coreScale.58; lensDepth.022m; coreDepth=lensDepth+.006m=.028m; reflector/lens colours from the generated defaults. Metalness only0/1. |
| Wheels | Min(source segments, G5b cap):12 on T3/T2,8 on T2M/T1/T0; far diamond silhouettes. Low rims omitted. Original source centres/radii unchanged. |
| Bus walls/interior | Thickness=windshield thickness.04; pillars.08 parsed from D7 note; pillar spacing1.6 derived from source seat rows. Seat width/depth=front door clearW/2=.50; cushion/post thickness=.04, back height=seatY-floorY. Steps half door width, tread at floorAtDoor/2=.20. Steering major radius=seatSize/3, tube=wall/2, radial segments4, tubular8 low/12 high, tilt=-pi/4. Standing rails X=seatSize/2, source Z, floor to window top. Rendering proportions derived from authoritative dimensions. |
| Hull proportions | Chine ratio.9, bottom ratio.65, bow-tip halfwidth=source bow width*.05. Near7 sections derive from L endpoints, source post Zs, and leading edge of eye; raised bow.95/last1.6m parsed from D7 note. Skin=deck thickness.04, bottom tapers from-draft toward waterline at stem. Far4 section subsample, closed simple hull. |
| Canopy/rings/LOD | Canopy fits beam2.80 and top2.30; arch rise=source canopy thickness.10, two low/four high segments; valance.18 parsed from source. Ring tube=radius*.2, radial segments4, tubular6 low/source10 high; normal thickness fitted to original.08. Far keeps endpoint posts, flat canopy, top deck/benches/engine, one canopy bulb; near has all8 posts and5 bulbs. |
| Missing warm token | G5b lacks l.warm; fall back to D7 v.lamp_head (#F2F0E6). Attached SVG depicts #FFD9A0; carry missing token to G5b/I1. No generated-data edit or second hand-maintained numeric colour. |
| Shape contradictions | Raw bus mirrors imply2.85m versus W2.50: shorten inside authoritative envelope. Raw ferry canopy2.95m and bow/deck blocks exceed beam/L: fit/taper shells. Nav markers move inward to beam/2-halfwidth, preserving side/colour. Move source-centred jackets below both benches per D7 note so bike bays stay clear. Mast2.65 is measured separately from canopy2.30. Full detail: evidence/upstream_conflicts.md. |
| Studio-only settings | 800x450, day/night light presets and camera close-ups in g5f_shots; local fonts, no new stage file. They are QA defaults, not game settings or GPU evidence. |

Source-note parsing is deliberate for this pinned D7 table: pillar width, bow rise/length, canopy valance and bulb count come from the corresponding generated part notes. Missing/changed note syntax will throw during construction; an upstream source revision must rerun these tests. Reflector box depth uses one quarter of the source lamp depth; dash thickness is twice the window skin thickness, dash width is half the bus width, and steering offsets are half the derived seat size. These are procedural rendering defaults, alongside the ratios in the table, and do not change source sockets.

QA-only defaults in `g5f_shots.mjs` are separate from production: fixture800x450; PerspectiveCamera FOV48°, near.03m/far250m; ACES tone mapping, SRGB output, no antialias. Hemisphere sky/ground0xc9e7ff/0x4c4941 with day/night intensity2/1.1 (night raised from.42 by G5fFU); directional white at[-8,15,10], intensity3/.12; exposure1/1.2; background0xbdd7df/0x101c29. Ground plane150m square, bus0x6c7477 roughness.9 atY-.015, ferry0x397583 roughness.3/opacity.55 at waterline. Socket markers are.14m cubes raised.08m, boarding0x28c8d6/alighting0xf7ad4b. These are diagnostic markers only.

| QA view default | Camera position -> target; FOV degrees |
|---|---|
| bus/ferry exterior | [-13,6.5,15] -> [0,1.25,0] / [-12,5.5,15] -> [0,.9,0];48 |
| window / ferry ride | Exact D7 seatCamera/cameraRide; no replacement socket |
| bus aisle | [0,1.65,-3.9] -> [0,1.35,4.5];66 |
| bus boarding | [-3.2,1.45,4.8] -> [-.4,1,4.5];60 |
| front/rear display | [-4,3.6,10] -> [0,2.1,4.5];40 / [4,3.3,-10] -> [0,2,-4.5];40 |
| G5fFU display at15m | Actual front overlay centre[0,2.620000005,5.310999870]; camera[0,2.620000005,20.310999870] -> centre;40 |
| left display | [7,3.5,8] -> [.7,2,3.7];42 |
| port/starboard eye | [4.5,1.3,7.5] -> [.8,.7,4.9] / [-4.5,1.3,7.5] -> [-.8,.7,4.9];38 |
| two-route batch | translationsX±4; camera[-18,9,19] -> [0,1.3,0];52 |

QA uses route03/Sân Lạch Tray and a second route01/Bến Bính; fonts await local70048px/60028px before drawing. Day10:00/night21:00 are fixture captions and existing uNight0/1. World helper flags are quality=lite, aq=0, labels=0, timefreeze=1, weather=clear/time10, viewport640x360,2 world shots separated180s, settle5s, frames0, ready timeout600s, helper timeout1200s, title shot off, ephemeral loopback ports. CDP discovery120×1s with1500ms connection timeout, world readiness600×1s plus5s settle, fixture load/readiness120s, screenshots180s world/120s fixture. These are generous CPU diagnostic timeouts. Contact sheet uses4 columns of320x200 cells with320x180 thumbnails and JPEG quality.9. Pixel readback samples every32 bytes; nonblank criterion standard deviation>4 and>=16 quantized colours. No timing value is used as a performance measurement.

Owner review: accept PAINT mapping for a single multi-route batch; supply missing l.warm token upstream; confirm resolution of block-out envelope contradictions; bind I1/G15/G6 ports and review actual world/GPU usage. No upstream spec/data was edited to hide these findings.

**Acceptance evidence**

| Profile | Bus closed / budget | Bus riding/open / budget | Interior / limit | Ferry / budget |
|---|---:|---:|---:|---:|
| T3 | 1412 / 3200 | 1808 / 3200 | 396 / 2400 | 1016 / 1800 |
| T2 | 1412 / 3200 | 1808 / 3200 | 396 / 2400 | 1016 / 1800 |
| T2M | 1348 / 2200 | 1744 / 2200 | 396 / 1600 | 1016 / 1300 |
| T1 | 730 / 1400 | 1094 / 1400 | 364 / 900 | 752 / 800 |
| T0 | 730 / 1400 | 1094 / 1400 | 364 / 900 | 752 / 800 |
| far | 140 / 220 | 140 / 220 | 0 / 0 | 150 / 150 |

Near bus bounds: X2.518m (+0.72%), Z10.6635m (+0.60%), maxY3.220m; wheel bottoms within1.1e-8m of0. Ferry: X2.800m, Z11.000m, Y[-.450,2.650]m; canopy top2.300m. Separate overlays: bus8 tris/bus/one batch draw/1572864 shared atlas bytes; ferry eyes4 tris/one draw/369600 shared bytes; nav palette16 bytes. Far overlays0. Raw measurements: /work/evidence/g5f/geometry_measurements.json.

Commands are executed from /work/repo except explicitly /work/base. Baseline full suites run serially before base-red; only the three new tests are copied into /work/base, never product modules or heavy assets. The tests were authored while unchanged baseline suites ran; implementation is copied into candidate only after the focused BASE failure is recorded.

```sh
node /work/attach/G5f-in/check_contracts.mjs requires /work/repo
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g5f_*.test.mjs
node /work/attach/G5f-in/check_contracts.mjs provides /work/repo
node tools/qa/g5f_shots.mjs --out /work/evidence/g5f/shots
node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/*.test.mjs tests/net/*.test.mjs tests/v2/*.test.mjs
(cd server && node --test --test-reporter=tap --test-concurrency=1 test/*.test.js)
node tools/waterbfs.mjs
node tools/ci_brand_grep.mjs
git diff --check "$BASE"
git diff --stat "$BASE"
git diff --name-status "$BASE"
```

Verified checkpoint: focused13/13, no skips/TODO; REQUIRES8/8 and Provides4/4. BASE identical focused command exits1 with three genuine ERR_MODULE_NOT_FOUND failures for the missing transit module; SVG also absent. Named regressions in geometry/resources/isolation test files cover sockets/apertures, shared master/leases and absence of boot registration. See base_fail.txt and focused_first.txt. Actual BASE witness lines (one per test file) are:

```text
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/v2/vehicle_kit_transit.js' imported from /work/base/tests/v2/g5f_geometry.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/v2/vehicle_kit_transit.js' imported from /work/base/tests/v2/g5f_isolation.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/v2/vehicle_kit_transit.js' imported from /work/base/tests/v2/g5f_resources.test.mjs
```

Full client BASE:3151 tests/3010 pass/7 fail/126 skip/8 TODO; candidate:3164 tests/3026 pass/7 fail/123 skip/8 TODO, both exit1. Comparison BY NAME:0 new failures,0 missing tests,13 added G5f passes,0 cancelled. Three existing hold/release asset cases change skip→pass because the candidate has supplied lite assets while the clean BASE worktree does not; this is an environment difference, not a G5f fix. Evidence: client_base.txt/client_final.txt, client_comparison.json and client_failure_detail_comparison.txt.

Inherited client failures: VI/EN completeness in phone/fleet; E10 external-input census; E15 shader-statement pin; X0aF capture parity; J11 desktop HUD CSS exclusion; migration220 public and game table census. BASE/candidate use the same names and normalized failure diagnostics. These protected upstream tests/files remain unchanged. Server BASE:1515 tests/1498 pass/1 fail/16 skip; completed candidate retry:1515 tests/1498 pass/1 fail/16 skip/0 TODO. Both full-suite exit codes are1 when the inherited /probe failure remains. Comparison BY NAME: 0 new failures, 0 missing cases, 0 added cases. Complete outputs and comparisons: server_base.txt, server_final.txt/.exit, suite_comparison.json/.txt.

The initial final-server attempt had a Node24 V8 native Wasm-allocation SIGTRAP in age_band.test.js after the first case. The already-failed partial attempt was stopped with SIGINT and preserved as server_attempt1.txt/.exit, with exact stop reason/stack in server_attempt1_stop.json and server_native_failure.txt. All original server children exited before the identical full command was retried; no Node flags, dependencies, assertions or server source changed. The completed retry recovers all six cases omitted by that native crash; do not treat the initial attempt as clean.

One CPU session captured18 nonblank views and inspected contact sheet. No JS/shader errors or failed product requests; eye identity and final release pass. Helper exits0, shooter exits1 solely for /favicon.ico404. QA fixture now has a data favicon and passes syntax check, but the closed single session prevents browser reverification. F2 clean CLI remains unmet. Original shooter/hash/logs retained; geometry/SVG unchanged after images.

Same-session live subset: empty __hp.diag(),74 vehicles/10 walkers, all violations0. Stock diag unconditionally launches another browser and helper exports no reuse API: explicit host gate. Water BFS5/5, flag-off5 vehicle snapshots/35 ride events pass. Brand exits1 with byte-identical base/candidate output: two inherited protected-file findings,77 allowed/0 stale. Changed-file brand scan has0 hits. Scope audit passes exact8 paths, appended KNOWLEDGE section, all protected-file hashes and unchanged brand scanner/allowlist; git diff --check is clean. Evidence /work/evidence/g5f/, with mandatory final self_review.md. No live G15/GPU/I1 integration claim.

Historical G5f verdict: PARTIAL. F2 corrected favicon had no final browser rerun within that task's one-session limit; inherited brand findings and stock diag/GPU/I1 host gates remained open. The failed shooter exit1 and the original full-suite results above are retained as historical evidence; G5fFU results follow below.

**G5fFU — QA follow-up, 2026-11-06**

Box BASE is `e343a44167729d8b68c4a2cd7a76065efe1043d9` (`main`, clean private snapshot). Only this ref is available; a post-merge `noibo` ref and the original G5f evidence directory were not supplied. This follow-up changes only the shooter, G5f tests, this report and an appended KNOWLEDGE entry. `js/v2/vehicle_kit_transit.js` and the master SVG are unchanged; all three public API signatures remain intact. The atlas mipmap fix is inherited, with a new assertion on its actual texture settings.

Launcher behavior: `--launcher auto` uses `/opt/box/game-shot.mjs` when present, otherwise local Playwright. The local launcher serves the checkout on an ephemeral loopback port, selects the male appearance and solo entry, blocks service workers, acquires gpulock before starting Chrome, and releases browser/server/lock on success or failure. It resolves `PW_PATH` first (filesystem paths with spaces and file URLs both work), then the repository QA resolver, then the box global module. `CHROME_PATH` overrides the system executable. `--gpu` selects the local hardware path; an unverified/software stage renderer fails that path. `--launcher local --software` is an explicit CPU check, recorded without hardware proof. The default host output is under the system temporary `hp-qa/g5f-shots`; supply `--out` to retain evidence in the host's job directory.

Night QA hemisphere intensity is now1.1 instead of.42; night directional light.12 and exposure1.2 stay the same. The fixture emits its light/camera/sampling settings per image. The new `display-15m` view derives its target from the actual front display quad, keeping distance exactly15m and FOV40 at800x450. There are19 fixture views instead of18. The shooter now includes its recorded live-diag subset in the pass decision, and the local path checks the final GLB load attempts as the box helper does.

Verification before the follow-up: focused13/13, exit0 (`focused_before.tap/.exit`). Verification after the change: focused17/17, no failures/skips/TODO, exit0 (`focused_after.tap/.exit`). New launcher tests cover helper absence/explicit selection, portable PW_PATH resolution, local JS/SVG/font serving while holding the GPU reservation, and cleanup after launch/context failures. The existing display-resource test now pins mipmaps, min/mag filters and anisotropy4. This QA-only follow-up does not rerun the full client/server suites; the earlier baseline/candidate results above are historical, not new FU runs.

Clean box rerun:

```sh
node tools/qa/g5f_shots.mjs --out /work/evidence/g5ffu/shots
```

**Exit0, `shots/summary.json` has `pass:true`**; helper exit0/pass=true,19/19 nonblank views, liveDiagPass=true, display15mPass=true, final eye disposal count1. Zero JS errors, shader errors and failed requests, including no favicon404. The helper captured both world images and reports zero failed final GLB loads. World tier1, GPU `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`, hardwareProof=false. Live subset: `__hp.diag()` empty,74 vehicles/10 walkers, all sampled traffic violations0. This closes the previous F2 favicon rerun gap. Evidence: `/work/evidence/g5ffu/shooter.log`, `shooter.exit`, `box_result.json`, `shots/summary.json` and `shots/world/summary.json`.

Inspected `shots/contact-sheet.jpg`, the original800x450 `shots/city_bus-T3-night-display-15m.png` and `shots/do_ben_binh-T3-night-exterior.png`. Bus body panels/windows and ferry canopy/deck/hull/stripe remain distinguishable at night. At15m, route03 and “SÂN LẠCH TRAY” are upright and recognizable, with distinct amber strokes rather than a broad smear; the text is naturally small at that distance. The browser records distance15.000m, generateMipmaps=true, minFilter1008 (LinearMipmapLinearFilter), magFilter1006 (LinearFilter), anisotropy4. The original screenshot is retained; no enlarged/cropped image substitutes for it. Static visual confirmation covers the inherited mipmap fix in this scene, not motion shimmer or GPU performance. Details: `/work/evidence/g5ffu/visual_review.md` and `shots/measurements.json`.

The local fallback was also exercised after the helper session had closed, with one Chrome at a time:

```sh
node tools/qa/gpulock.mjs run -- node tools/qa/g5f_shots.mjs --launcher local --software --out /work/evidence/g5ffu/local_shots
```

Exit0, `local_shots/summary.json` pass=true,19/19 views, liveDiagPass=true, display15mPass=true,0 JS/shader/failed requests and0 failed final GLB loads. Entry is `startBtn` (the fallback when `mpSolo` is not visible); launcher is `local Playwright + SwiftShader` and no box helper was spawned. This verifies local static serving, browser startup, actual game entry and fixture capture with the real installed Playwright/Chromium. hardwareProof=false; the actual host GPU run remains open. Logs: `local_shooter.log/.exit`; both runs retain source hashes in their summaries.

Water BFS was run against the supplied snapshot under gpulock:

```sh
HPW_DEBUG_DIR=/work/evidence/g5ffu/waterbfs node tools/qa/gpulock.mjs run -- node tools/waterbfs.mjs
```

Exit0; Cửa sông Cấm, Bến Nghiêng Đồ Sơn, Hòn Dấu, Bến Cát Bà and Vịnh Lan Hạ are all reachable (5/5). Raw output: `/work/evidence/g5ffu/waterbfs.log`; debug image: `waterbfs/water_debug.png` (1373x790). The tool logs reachability rather than asserting it, so the five output lines were also checked.

Stock `tools/diag.mjs` on post-merge `noibo`: **host-only**. This box has neither `/dev/dri` nor `/dev/nvidia0`; `tools/qa/launch.mjs` uses the host GPU launcher. The supplied snapshot also has no independently verifiable post-merge `noibo` ref. No stock CLI PASS is claimed from the same-session subset. Evidence: `/work/evidence/g5ffu/diag_host_only.json`. On the host, serve the actual merged `noibo` checkout on a free loopback port, then run and retain the real outputs:

```sh
node tools/qa/gpulock.mjs run -- node tools/diag.mjs --port <static-port> --quality lite
node tools/qa/gpulock.mjs run -- node tools/waterbfs.mjs
node tools/qa/gpulock.mjs run -- node tools/qa/g5f_shots.mjs --launcher local --quality lite --out <host-evidence-directory>
```

G5b/I1 handoff: provide `l.warm = #FFD9A0` for headlights. The current fallback remains `v.lamp_head = #F2F0E6`; this task does not change that token, the builders or the master eye SVG.

Historical G5fFU verdict: PARTIAL — G5fFU box QA PASS (both shooter paths exit0/pass=true, focused17/17, water BFS5/5); the original F2 favicon rerun gap is closed. Stock diag on merged noibo, real-GPU review and I1 integration remain host-only gates; inherited upstream brand findings are unchanged.

**G5fFUFU — QA polish, 2026-11-06**

BASE: `e441a2ad257ab61a18e0a6f82524dedeaeecb543`, the supplied private `main` snapshot. Primer read first. This follow-up changes only `tools/qa/g5f_shots.mjs`, this report and an append to KNOWLEDGE; the existing G5f tests are retained. Vehicle builders, public APIs, generated vehicle data and `assets/v2/d7/ferry_bow_eye.svg` remain unchanged.

`display-15m` retains its original `city_bus-T3-night-display-15m.png` at800x450 and additionally writes `city_bus-T3-night-display-15m-2x.png` at1600x900. The second file rerenders the existing WebGL scene with renderer pixel ratio2; it does not enlarge the original bitmap. Camera position, target, distance15m and FOV40 are shared. Pixel ratio returns to1 in `finally`. The 2x file contains the canvas without the DOM caption; the original screenshot retains its caption. It is recorded as `detail2x` on the same case in `summary.json`/`measurements.json`, so the matrix remains19 views. `display15mPass` now also requires the native1600x900 output.

The QA fixture replaces its flat sky with procedural vertical gradients (day `#8fb5d1` to `#dce9e7`, night `#080f1b` to `#354956`). Its bus yard adds white road paint: solid edges atX=-6/+2m, a dashed divider atX=-2m, width.12m, dash3m every6m. Paint sits.006m above the existing ground and uses one instanced mesh; the ferry retains water without road paint. Sky textures and paint resources are disposed by the fixture. These settings supersede the earlier flat-background QA defaults; the lighting presets remain hemisphere2/1.1, directional3/.12 and exposure1/1.2.

Focused checks before and after: **17/17 pass, exit0, no failures/skips/TODO**. Syntax and whitespace checks exit0. Commands and raw results are retained under `/work/evidence/g5ffufu/` (`focused_before.tap/.exit`, `focused_after.tap/.exit`, `syntax.log/.exit`, `diff_check.log/.exit`). The earlier full client/server suites above remain historical; this QA polish runs only the relevant G5f checks.

Clean browser verification:

```sh
node tools/qa/gpulock.mjs run -- node tools/qa/g5f_shots.mjs --launcher local --software --quality lite --out /work/evidence/g5ffufu/local_shots
```

**Exit0, pass=true, 19/19 views**, liveDiagPass=true, display15mPass=true; zero JS/shader/request errors and zero failed final GLB loads, final eye disposal count1. World tier1 and fixture renderer are SwiftShader (`ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`), hardwareProof=false. Live subset:74 vehicles/10 walkers, sampled traffic violations0. Raw output: `local_shooter.log/.exit`, `local_run.json`, `local_shots/summary.json`, `local_shots/measurements.json`.

Inspected the final contact sheet and native2x display image, together with the original800x450 image (byte-identical across both attempts). Route03 and “SÂN LẠCH TRAY” are easier to read with twice the native pixels. Both files retain distance15.000m/FOV40; PNG headers independently confirm800x450 and1600x900. Night bus road paint supplies visible perspective/lane boundaries, and the sky gradient is visible above the bus yard and ferry water. All19 cases record the gradient; only bus cases record road paint. Detailed checks/hashes: `artifact_validation.json`, `visual_review.md`, `protected_hashes.json`. The inherited atlas sampler is unchanged: mipmaps=true, minFilter1008, magFilter1006, anisotropy4. These are static CPU observations, not motion-shimmer/performance/GPU acceptance.

The initial auto/box-helper attempt saved19 cases, including both display images, but its command session terminated with SIGTERM (reported exit143) before the contact sheet/final disposal/helper completion. Cause is not established; no PASS is claimed for that attempt. Its partial `shots/summary.json`, `shots/world/summary.json`, `shooter.log`, `shooter_run.json` and `interrupted_attempt.json` are retained. No node/Chromium descendants remained before the clean local rerun started; one Chrome ran at a time. The existing local launcher then completed without changing shooter code between attempts.

Host checks requested again for the actual merged `noibo` checkout:

| Command under gpulock | Result / limitation |
|---|---|
| Stock `tools/diag.mjs --port <static-port> --quality lite` | **host-only**: no merged `noibo` ref, host connection or physical GPU is available in the box. The live subset does not replace this command. |
| `tools/waterbfs.mjs` | **host-only on merged noibo**. A supplemental box run on `e441a2a` exits0, all5 destinations reachable; this is not a host result. Raw `waterbfs.log/.exit`, debug image `waterbfs/water_debug.png`. |
| `tools/qa/g5f_shots.mjs --launcher local --quality lite` | **host-only** for real-GPU images: neither `/dev/dri` nor `/dev/nvidia0` exists. Software captures do not close this gate. |

Environment/ref evidence: `/work/evidence/g5ffufu/environment.json`, `git_refs.txt` and `host_only.json`. No host command is reported as completed from this box. On the host, serve the merged `noibo` checkout at a free loopback port, retain outputs, and run these original commands sequentially:

```sh
node tools/qa/gpulock.mjs run -- node tools/diag.mjs --port <static-port> --quality lite
node tools/qa/gpulock.mjs run -- node tools/waterbfs.mjs
node tools/qa/gpulock.mjs run -- node tools/qa/g5f_shots.mjs --launcher local --quality lite --out <host-evidence-directory>
```

STATUS: PARTIAL — G5fFUFU box QA PASS (native2x image with original retained, QA sky/road dressing, focused17/17, clean local shooter19/19, supplemental water BFS5/5). The three requested checks on merged noibo remain host-only.

**G5fFUFUFU — crop and QA sky follow-up, 2026-11-06**

BASE: `fbcc5ff779baa51f1b36c17acb5c69e138642818`, the supplied clean private snapshot. Primer read first. Changes are limited to the shooter, this report and an append to KNOWLEDGE; the existing G5f tests are retained. Vehicle builders, their public APIs, generated data and the master eye SVG match BASE. Evidence for this follow-up is under `/work/evidence/g5ffufufu/`; earlier run directories referenced above were not supplied here.

The shooter additionally saves `city_bus-T3-night-display-15m-2x-crop.png` at640x360. It projects the vehicle bounds into the existing1600x900 canvas and copies a rectangle around their centre without rescaling. The original800x450 screenshot and full1600x900 `-2x.png` keep their filenames and the same15m/FOV40 camera. `crop2x` records the source filename, pixel rectangle and projected body bounds; both `crop2x.label` and `detail2x.label` identify “Tuyến 03 / Sân Lạch Tray / T3 / 21:00 / display-15m / 15 m / FOV 40°”. Labels are summary metadata, leaving the canvas pixels intact. Route/destination metadata comes from the actual display entries. The matrix remains19 views; `display15mPass` now also requires the crop.

The night fixture adds12 fixed dim stars and a small moon/halo to its procedural sky texture. Day sky and lighting presets are retained. The road-paint block is byte-identical to BASE: solid lines remain60m long, with3m dashes every6m fromZ=-27 to+27. The existing sky texture disposal also owns the new decoration. All8 night cases record `gradient-stars-moon`; all12 bus cases record60m paint, while ferry cases retain water. No production sky/road code or assets are changed.

Focused checks before/after: **17/17 pass, exit0, no failures/skips/TODO**:

```sh
node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/g5f_*.test.mjs
node --check tools/qa/g5f_shots.mjs
git diff --check
```

The first baseline attempt without the existing loader failed three test files with `ERR_MODULE_NOT_FOUND: three` because root `node_modules` is absent; the four shooter tests passed. That environment failure is preserved in `focused_before.tap/.exit`. The loader maps Three.js to the vendored library, requiring no installation. Passing runs are `focused_loader_before.tap/.exit` and `focused_after.tap/.exit`; syntax/whitespace logs also pass. No full client/server suite was rerun for this fixture change.

One box-helper browser session completed:

```sh
node tools/qa/g5f_shots.mjs --launcher box --quality lite --out /work/evidence/g5ffufufu/shots
```

**Shooter exit0/pass=true; helper exit0/pass=true;19/19 views**, liveDiagPass=true, display15mPass=true and final eye disposal count1. There are zero JS/shader/request errors and zero failed final GLB loads. World `__hp.tier=1`; both `__hp.gpu` and the fixture renderer are `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`, hardwareProof=false. Raw outputs: `shooter.log/.exit`, `shooter_run.json`, `shots/game-shot.log`, `shots/summary.json`, `shots/measurements.json` and `shots/world/summary.json`. Browser cleanup leaves no Chrome processes (`cleanup.json`).

Actual image inspection covered the contact sheet, original/2x/crop15m images and night bus/ferry exteriors. The crop contains the whole vehicle with margin and readable upright03 / SÂN LẠCH TRAY. The night decoration is visible, and the finite lane boundaries/divider still supply perspective in the bus yard. A separate standard-library PNG decoder confirms640x360 source rectangle `(480,353)` and **zero differing RGBA channels** against that exact region of the native2x PNG; the projected body bounds fit inside. All19 regular fixture PNGs remain800x450. Measurements/hashes and observations: `artifact_validation.json`, `validate_artifacts.py` and `visual_review.md`. These are static CPU observations, with no GPU/performance acceptance claim.

Historical exit143 investigation remains inconclusive: the original shooter/helper logs, interruption metadata and resource/orchestrator logs are absent. A shell-style143 means SIGTERM, without identifying its sender or cause. The currently supplied helper watchdog reports exit3 at1200s; shooter error cleanup can separately send SIGTERM to its helper. Neither establishes the old timeout-versus-memory cause. The new run completes in274.9s with no runner timeout, cgroup peak3,399,901,184bytes against limit6,979,321,856bytes and zero `max`/`oom`/`oom_kill` events. Those counters belong to this container, not the historical run. The ten-second resource/process trace is `browser_resources.jsonl`; the bounded conclusion and helper source hash are in `sigterm_review.json`.

Stock diag, water BFS and real-GPU captures on merged `noibo` remain assigned to the host under gpulock. None of those host commands was run in this follow-up; the box has only `main` and no physical GPU. Their earlier open gates are unchanged.

STATUS: PASS (G5fFUFUFU box scope) — crop/labels, night fixture details and60m road review verified; focused17/17 and clean helper19/19. Host-only checks remain open; the historical SIGTERM cause is unverified.
