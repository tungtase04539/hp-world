# SPAWN1 - New players meet in the Ngo Quyen school yard

Pinned base: `c59ae704c76450d9cd1e4ade02a36fe443a4d3fc` (live hotfix line).
Branch: `mac/SPAWN1`. No push, deployment, production access, container operation or database migration.

## Delivered behavior

During the event, an account without a valid saved position receives a reserved `nqyard` pad. Valid saved positions and live/resumable sessions retain their existing position. The existing explicit-link precedence is preserved: meet wins over place; a live session ignores both. As in the existing API, an explicit link can override a stored position when the account has no live session.

`#khu=nqyard` and area meet links for `nqyard` use the same safe pads, including when the event is disabled or expired. Existing city places, exact meet authorization, ignored-link behavior and the eight-city fallback remain intact. The existing character position columns carry the reserved HTTP hint through HELLO; no schema change is required.

The single operational switch is `NQYARD_SPAWN_ENABLED=false` in server configuration. It defaults to true. The shared window begins at 2026-11-20 00:00 Asia/Ho_Chi_Minh and ends exclusively at 2026-12-01 00:00 there (`2026-11-30T17:00:00Z`), covering all of November 30. After the window, the previous tutorial/city rule resumes automatically. Turning off the environment switch requires the orchestrator's normal guarded server restart.

`GET /v1/spawn-policy` returns only enabled/startMs/endMs. The client uses this policy for solo fallback when the configured server can be reached. A completely disconnected client uses the shared expiring default; it cannot learn a changed server environment switch while disconnected.

## Pads and collision proof

All coordinates are metres. The 60 pads are an 8 by 8 grid with x = -233.2 + 2.4 * column and z = 274 + 2.4 * row, excluding the four pads with z > 287 and x < -228.5.

| z | x coordinates |
| --- | --- |
| 274.0, 276.4, 278.8, 281.2, 283.6, 286.0 | -233.2, -230.8, -228.4, -226.0, -223.6, -221.2, -218.8, -216.4 |
| 288.4, 290.8 | -228.4, -226.0, -223.6, -221.2, -218.8, -216.4 |

Each yaw is `atan2(stage.x - x, stage.z - z)`, facing the stage/clock building. Each axis has at most 0.12 m jitter. Centres are 2.4 m apart; the conservative jitter-plus-wire-rounding bound remains above 1.5 m. The picker fills neighboring clear pads from the central z=281.2 row outward and rejects a pad whose centre is within 1.8 m of an existing/pending player. A constant RNG still allocates distinct positions. The first three arrivals stay within 5 m, preserving full-body visibility with the existing phone rig range; random selection over the entire grid could leave a distant player as a ground marker on T1. The central row also keeps their default camera booms outside the authored tree crowns; the original north-edge ordering was safe for feet but obscured the desktop view with foliage.

`tests/nq/spawn1_yard.test.mjs` checks every pad at its centre, four edges and four jitter corners (540 samples per tier), on T1 and T3. It uses production terrain, school terraces, collision volumes, world collision functions, seasonal yard decor, full crowd path segments and the actual main movement host. Every sample is inside the yard polygon, has 0.55 m collision clearance, terrain height 2.00 m and walking surface 2.08 m. Idle collision resolution does not move the player. The tests check pairwise spacing and stage-facing yaw. They also read the real default camera pitch/distance from main.js and verify the first three full camera booms against every authored tree crown with another 0.5 m clearance, including jitter.

## Capacity and reservation lifetime

The cap is 60 existing players in the four 128 m school cells, across all channels, plus pending joins. This matches the 60 certified pads and stays below the 96-player AOI limit, leaving room for walking visitors. Counting the containing cells is deliberately conservative. If the cells are full or no pad is clear, the server uses the original eight-city `pickSpawn`.

Reservations are synchronous and account-specific. Initial unused reservations expire after 60 seconds; live entities replace pending entries in the count. Position writes hold their pad even across a slow DB await, including overlapping writes for one account, and renew the lease for the ticket lifetime plus one second afterward. A regression advances the clock through two slow overlapping writes and verifies both exclusivity and eventual release.

## Client and provenance

Only line 408 of `js/main.js` changes. The file remains exactly 1,798 lines. The shared solo fallback chooses the first yard pad during the event and restores `(15, 80)` outside it; the world-ready hook faces solo players toward the stage.

`tests/spawn1_oracles.mjs` exports `beforeSPAWN1(source,file)`. It requires exactly one reviewed replacement, undoes only that hunk, and recovers the pinned main.js SHA-256 `aed4a7d4b114c4de318cc20223e767a42e56b95dbdabe1b109804b1b09fa14a1`. Existing camera/provenance oracles run after this undo, retaining their original byte assertions.

The marked SPAWN1 addition in `js/nq/glue/install.js` opens the existing role picker on the first campus arrival, including a spawn already inside the gate. It waits until Play hides the title screen and the existing `noticesBlocked` guard permits a new dialog, so the origin chooser and active text inputs finish first. The campus HUD sampler also starts after Play: otherwise its fixed Info button can cover the phone appearance controls. Its existing 10 Hz budget is retained. The arrival shares the gate-enter prompt flag. Existing identities remain silent; closing the dialog does not reopen it on later ticks or a subsequent gate crossing. The existing Vietnamese/English role, name, year and outfit content is reused.

## Tests

ESM syntax checks pass for all 33 changed JS/MJS files. `E/syntax-final.json` records the 1,798-line main.js proof, the sole changed line 408, append-only KNOWLEDGE.md, clean diff whitespace and no tracked E files.

Every new test runs as both `node --test <file>` and `node --import ./tests/net/register.mjs --test <file>`, one file at a time. New school tests self-load the register before dynamically importing repository modules. Each file has a 235-second harness timeout; the new files take approximately 0.1 to 5 seconds here.

| New regression | Branch plain / preload | Pinned-base plain / preload |
| --- | --- | --- |
| server/test/spawn1_event.test.js | PASS / PASS | FAIL / FAIL, expected |
| tests/nq/spawn1_yard.test.mjs | PASS / PASS | FAIL / FAIL, expected |
| tests/nq/spawn1_arrival.test.mjs | PASS / PASS | FAIL / FAIL, expected |
| tests/spawn1_client.test.mjs | PASS / PASS | FAIL / FAIL, expected |

The server tests cover window boundaries, disabled policy, invalid saved positions, saved returning positions, overflow, concurrent reservations, slow writes, real HTTP/HELLO, three-way presence, school/city links and meet precedence. The arrival test exercises the real picker, including the name/year/outfit fields, existing identities, dismissal, the visible-to-hidden title transition and deferral behind an existing entry modal.

Required focused regressions include server shared_spawns, quest3_spawn, relocate, nqqa2_campus_spawn and meet; nq18_role; nqname_identity; e10_hermetic_census; gfx_patch_audit; and all four affected historical main.js provenance tests. Evidence: `E/spawn1-tests/results.json` and the individual logs. `tools/qa/spawn1/regression_files.json` records the additional 331 direct-reference and net files, including all 152 `tests/net/*.test.mjs` files, for serial dual-mode execution.

The 331-file manifest completes in both modes. The consolidated matrix, including focused and final corrective reruns, contains 700 file-mode results across 350 files: 613 green and 87 base/env. All remaining reds in that matrix reproduce on the pinned base. The net subset has 304 file-mode results: 246 green and 58 base/env; most plain failures are old tests that require the register, while the remaining preloaded traffic case has the same old geometry-pin failure on base. The new tests self-register and pass plain.

Before the census registration, the selector graph adds five files beyond the original run. All five are run separately in both modes (`E/selector-extra-results.json`): nine green results and one plain-mode register failure identical on base. The final registry/fixture changes add two more dependency-selected files: `tests/net/traffic_routes.test.mjs` and `tests/phone_routes.test.mjs`; both pass plain/preload. The per-file dependency union is 1,090 tests, including the single Darwin quarantine below.

Corrective reruns are green in both modes for the nine-place graphics/share assertions, old street-bench scope, the sync DOM fixture, campus HUD tests, and the native NXJc/NXJcc origin flow. The latter takes about 69 seconds per mode. An unchanged NX265 evidence test had one 20-second child-process timeout during the broad run; its subsequent plain/preload rerun passes in about 3.5 seconds. These are recorded as final reruns, not mislabeled as base failures.

The new public policy route also needs its one-row NX102 census registration. With that row, `nx102_route_census`, `cifix74_census_isolation` and `nx196_platform_gate` all pass plain/preload; the full route ratchet takes about 46 seconds per mode. No baseline allowance or existing assertion changes.

The NX11 world-event fixture explicitly disables the school policy when it exercises legacy city relocation. Its arbitrary district seed can be obstructed, so the enabled event correctly sends that player to the school instead of the fixture's intended unrelated district. The `world_v2_http` test and `nx11_world_provider` wrapper pass plain/preload with the explicit fixture policy, preserving every membership/exclusion assertion (`E/world-fixture-final.json`).

Required command: `HPW_NO_DEPLOY=1 TMPDIR=/Users/macstudio/hp-world-work/tmp/SPAWN1 timeout 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base c59ae704c76450d9cd1e4ade02a36fe443a4d3fc --run --test-timeout 240000`.

Initial selection:

```text
TEST_SELECT_INFO base=c59ae704c76450d9cd1e4ade02a36fe443a4d3fc changed=23 selected=1083/2268 full=no graph_ms=1752 parsed=6250 reparsed=6250
```

The initial run waits two seconds for a Mac test slot, completes the root/net, v2, pages and other groups, and completes 158 of 288 server files before the 5,400-second wrapper deadline (exit 124). The interrupted `nx144_gift` file is included in the frozen 130-file continuation. `E/resume-selector.mjs` uses the official primer's `runTests`, serial settings, Darwin rules and Mac test-slot semaphore; it validates every resumed file against the original selection. The continuation completes, with this actual result:

```text
TEST_SELECT pass=1928 fail=3 files=130 ms=869661 skip=4
```

Its three failures are `server/test/nx316c_prefame_gate.test.js`, `server/test/shared_constants_drift.test.js` and `server/test/srvimg_image.test.js`, all base/env. The continuation's nonzero exit reflects those existing failures. `E/selector-resume-receipt.json` and `E/selector-per-file.json` account for the completed 158 + resumed 130 server files and the full dependency union. No file is dropped because of the outer deadline.

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is the official Mac quarantine for its Linux `/proc` cleanup; it is base/env and left for Linux CI. Selected existing browser tests run headlessly as requested.

The selector's remaining failures cover 39 files and are classified **base/env** below. Six other initially red selector files are fixed and retested green in both modes. The separate 350-file dual-mode matrix has 87 base/env file-mode results, including legacy plain tests that do not self-load the register. The complete per-file results, matching baseline runs and corrected reruns are in `SPAWN1_VERIFICATION.json` (`matrix`, `baseEnvRows`, `selectorFailures`). There are no unresolved SPAWN1 failures.

| Base/env file | Reproduced issue |
| --- | --- |
| `server/test/i1a_economy.test.js` | Linux /work path unavailable |
| `server/test/i1e_internal.test.js` | Linux /proc cleanup unavailable |
| `server/test/m4_settle.test.js` | Existing settlement/reward assertion |
| `server/test/nx140_gateway_seq_fuzz.test.js` | Handler fault witnesses on base/plain; child RSS ceiling on base/preload |
| `server/test/nx316c_prefame_gate.test.js` | Existing source-shape oracle for the pending guard |
| `server/test/shared_constants_drift.test.js` | Old BUILD_RADIUS source pattern |
| `server/test/srvimg_image.test.js` | Three existing HVT turnaround files absent from image COPY coverage |
| `tests/a10_lm_night.test.mjs` | all existing geometry helpers retain base counts AND vertex data with night options off |
| `tests/cifix83_wlake_integration.test.mjs` | CIFIX83 shipped traffic validates current sources and still rejects forged provenance |
| `tests/cityx_traffic_data.test.mjs` | E5a ships the import-safe generator and the real gzip sidecar |
| `tests/entry1_name_layout.test.mjs` | ENTRYFIX1FUFU phone busy Play, name errors and captcha states fit in VI/EN |
| `tests/entry1_release.test.mjs` | ENTRY1OR existing byte oracles reject an auth token, bound, doc or unrelated policy mutation |
| `tests/gfx_xb2c_health_world_t1.test.mjs` | browser world cache: reload after streamed LOD0 has hits and no worker/cache/GL timeouts |
| `tests/gfx_xb2c_health_world_t3.test.mjs` | browser world cache: reload after streamed LOD0 has hits and no worker/cache/GL timeouts |
| `tests/gfx_xb5bsl_slices.test.mjs` | XB5bSLFU pass1 and pass2 yield inside gradual callbacks with exact dispatch tapes |
| `tests/gfx_xb9_mapping.test.mjs` | XB9 mapping covers real builders on both tiers and excludes stretched authored UV |
| `tests/i18n/nx131_js_scan.test.mjs` | actual js inventory is byte deterministic, complete per-owner, and covered by version:1 baseline |
| `tests/j13a_allocation.test.mjs` | frame annotations reject allocation syntax; blank river and lazy byte budget |
| `tests/lm/m2l2_baodai.test.mjs` | M2L2 disposable checker overlay passes both budget tiers |
| `tests/lmsign1_manifest_provenance.test.mjs` | LMSIGN1 regression: exactly the authorized reader include, all other manifest bytes pinned |
| `tests/nq/nqoe_cert.test.mjs` | NQOE3 pin ancestry, sixteen literal hashes and certified diff at the live pin |
| `tests/nqcam2_camera.test.mjs` | NQCAM2 veranda walks: no boom shooting through classroom doors, no near-plane clipping along the corridor |
| `tests/nqo/nqoc_build.test.mjs` | NQOCFU runs the real production sole/fade functions on CPU skinning |
| `tests/nx86_mackit_negative_fixture.test.mjs` | NX86 actual original consumer passes inside a three-slot outer environment |
| `tests/pages/build_pages.test.mjs` | Unchanged portrait asset byte pin: actual 10,650, expected 42,648; whole-file controls reach 235 s |
| `tests/pages/cifix112_registered_school_oracles.test.mjs` | CIFIX112 memory oracle runs every current control within 256 MiB and rejects corrupt summaries (plain) |
| `tests/pages/cifix116_cultural_sign_manifest.test.mjs` | CIFIX116 rgclean3b_slice accepts exactly the reviewed cultural and school includes |
| `tests/pages/cifix127_entry_manifest.test.mjs` | CIFIX127 ENTRY1OR accepts the approved merged manifest and Pages still ships the sibling copy |
| `tests/pages/rgclean3b_slice.test.mjs` | RGCLEAN3b protection pins, defaults, immutable fixtures and SENS1 nonowned fields stay byte-identical |
| `tests/pages/rgclean3d_slice.test.mjs` | RGCLEAN3d checker, authority, manifest, flags, registered table and every baseline remain dispatch bytes |
| `tests/rel2fix1_regression.test.mjs` | REL2FIX1 the live authentication oracle survives a display-title change |
| `tests/ring_a_ne.test.mjs` | R1b index pins committed inventories and every payload descriptor |
| `tests/ring_a_sw.test.mjs` | R1c committed index and inventory hashes agree |
| `tests/v2/g5b_integration.test.mjs` | G5b flag off: actual current constants, geometry attributes, templates, callbacks, transforms and rides deep-equal legacy fixture |
| `tests/v2/i1e_activation.test.mjs` | I1e smoke timeout cleans a real detached grandchild before returning |
| `tests/v2/nx07_migration_scope.test.mjs` | NX07 migration scope: migration 220 target accepts current catch-up |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | NX75 lifetime: actual NX07 target cancellation drains startup before the next target |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | NX76 runChild close waits for delayed descendant checks before releasing the borrowed owner |
| `tests/world1_ridge_dragons.test.mjs` | solid ridge stays visible along its axis, inside the ridge, and within both tier budgets |

NX140's two selector assertions reproduce on base/plain, the selector's server mode. Its base/preload run passes those two assertions but fails its existing child RSS ceiling; the branch selector passes that resource case. This mode distinction is preserved in the verification JSON.

The Pages test's whole-file controls reach their 235-second bounds. `E/pages-pin-base-proof.json` compares the exact test source, provenance ledger and portrait asset at HEAD and the pinned base: all three are byte-identical, and the 10,650-versus-42,648 byte mismatch is identical. The base/preload log also records the same failed subtest before its deadline. This is an existing asset pin, not a new package failure.

Only verified descendants of this job's shell, with cwd inside this worktree, are cleaned up for the Linux-only detached I1e fixtures. The ancestry/cwd receipts are retained in `E/selector-fixture-cleanup.json`, `E/explicit-i1e-cleanup.json` and `E/i1e-base-cleanup.json`.

`SELECTOR_FULL_SKIPPED`: the final preflight requests 2,268/2,268 because `server/test/fixtures/nx102/routes.json` is used by 92 tests (threshold 40). The task forbids the full suite. `E/selector-per-file.mjs` uses the unmodified official selector's `reach`, `modesOf` and stem rules for each changed file, and asserts that its union equals the official `selectedBeforeFull` count: 1,090. The initial selection, resume and seven added dependency files cover that union; the Darwin quarantine is recorded separately. No full suite is run.

The required Mac selector runs with a 5,400-second timeout, a 240,000 ms per-file timeout and the pinned base. Selected pre-existing browser tests run headlessly; their legacy software-rendering checks are not used as native GPU evidence for this change.

## Local packaged proof

The package is built with `HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false node tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run --out E/dist`. Packaging completes (4,665 files, 1,374.6 MB). The wrapper then exits 2 at its intentionally disabled authentication check; `/usr/bin/false` prevents any deploy. No authentication files are read for this job.

The capture uses the repository's `bootTestServer` local development fixture with an isolated in-memory DB, ephemeral HTTP/WebSocket ports and synthetic accounts. The packaged client is served locally. Browser requests are restricted to those local origins. Browsers and servers are closed by the owning harness.

All native evidence is captured through `node tools/qa/gpulock.mjs run -- node tools/qa/spawn1/capture.mjs <phase>`. The renderer is ANGLE Metal on Apple M5 Ultra, with actual tiers recorded: desktop T3 at 1280 by 800 and phone T1 at 390 by 844. The phone proof uses touch/mobile emulation in native Chrome; it is not a physical-device Safari test.

Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/SPAWN_SHARED/`.

- `before.json` and `before-*.jpg`: pinned-base fresh players land in different city places, solo remains at Opera, and no campus role dialog opens. Zero page errors.
- `after.json` and `after-*.jpg`: fresh desktop and phone arrivals are in the yard with the role dialog open; the returning account keeps `(-10.7, 75.6)`; both solo tiers land at the first yard pad. Zero page errors.
- `after-group.json` and `after-group-*.jpg`: three full packaged browser clients join, each stays connected and renders the other two; all spawn inside the yard and open the role dialog. Identity screenshots show role/name/year/outfit. Arrival and ordinary-view screenshots preserve the selected spawn; extra group views use ordinary camera controls without moving any player. Zero page errors.

Final package: `9d122894ea56ea174f2fe689b05d69ac20eb4383`. The later commits contain only test fixtures, the route registry and documentation; `E/source-package-equivalence.json` proves that every changed production file matches the package commit byte-for-byte. Both final captures complete successfully with zero page errors. Every final browser uses real pointer clicks for appearance and Play; the phone uses the existing button to dismiss its portrait reminder. The role dialog and campus HUD do not cover those controls.

The three-browser group lands at `(-233.10, 281.15)`, `(-230.80, 281.25)` and `(-228.35, 281.15)`, with walking height 2.08 m. Each connection remains live, draws two full remote N1 bodies, and records zero authority corrections. The ordinary desktop and phone screenshots show all three players clearly facing the stage, without a camera turn or teleport. The returning browser retains `(-10.7, 75.6)` and opens no role dialog. Both solo tiers land at `(-233.2, 281.2)` and open the first-arrival dialog.

Useful final images: `after-group-pc-together.jpg`, `after-group-phone-together.jpg`, `after-group-phone-identity.jpg`, `after-returning-arrival.jpg`, and `after-solo-1-arrival.jpg`. The JSON receipts contain the exact native renderer, tier, positions, connection state, full-body counts and errors.

## Test oracles updated

These changes implement the owner's SPAWN1 task 1 (new public school place), task 2 (event rule with old behavior outside its window), and task 3 (one in-place main.js replacement). No test is deleted and unrelated assertions remain intact.

| File:line | Before -> after | Cited decision |
| --- | --- | --- |
| server/test/shared_spawns.test.js:6 | Street-spacing/collision oracle reads all SPAWNS -> the unchanged eight CITY_SPAWNS; school geometry has the new two-tier oracle | Task 1 |
| server/test/shared_benches.test.js:118 | Two street benches per SPAWNS entry -> two per CITY_SPAWNS entry; all 16 original benches and their geometry assertions retained, campus seating belongs to its existing module | Task 1 |
| server/test/quest3_spawn.test.js:10 | Implicit current default -> explicit disabled school policy for legacy tutorial assertions | Task 2 |
| server/test/quest3_spawn.test.js:21 | Default local server -> NQYARD_SPAWN_ENABLED=false for legacy onboarding assertions | Task 2 |
| server/test/relocate.test.js:14 | Null/default world -> explicit disabled school policy; all old relocation assertions retained | Task 2 |
| server/test/relocate.test.js:92 | Default local server -> disabled school event for the old relocation integration case | Task 2 |
| server/test/nqqa2_campus_spawn.test.js:20 | fp.free=false -> true; relocate outside campus -> identical position inside campus | Task 1: existing footprints.js automatically excludes lots containing a public spawn |
| server/test/nqqa2_campus_spawn.test.js:42 | Default event -> disabled policy for the other-landmark relocation case; returning-campus assertions unchanged | Task 2 |
| server/test/fixtures/nx11/world_fixture.mjs:111 | Default event -> NQYARD_SPAWN_ENABLED=false for the legacy district-relocation fixture; all street-event membership and exclusion assertions retained | Task 2 |
| tests/hvtturn2_geometry.test.mjs:53 | beforeStaircam1(source) -> beforeStaircam1(beforeSPAWN1(source)); same historical byte equality | Task 3 |
| tests/staircam1_provenance.test.mjs:15 | beforeNQEND1(source) -> beforeNQEND1(beforeSPAWN1(source)); same historical hashes | Task 3 |
| tests/nq/nqend1_provenance.test.mjs:18 | Current main bytes -> beforeSPAWN1(current); same base bytes and 1,798 lines | Task 3 |
| tests/nqrooms2_provenance.test.mjs:24 | Current main bytes -> beforeSPAWN1(current); same base bytes and 1,798 lines | Task 3 |
| tests/gfx_random_views.test.mjs:10 | Eight zones / 24 views -> nine zones / 27 views; every validity, heading and retry assertion retained | Task 1 |
| tests/net/share_install.test.mjs:82 | Eight public choices -> nine public choices; existing share/link assertions retained | Task 1 |
| tests/nq/cifix68_sync_boot.test.mjs:21 | Append-only DOM stub with no-op attributes -> appendChild, attribute reads/writes and focus, so the mandated first-arrival picker can mount; every sync/ack/disposal assertion retained | Task 3 |

## Incidental

`server/test/fixtures/nx102/routes.json:77`: one registry row classifies the new GET /v1/spawn-policy endpoint as public in both flag modes, with its source and reason. This is the required census registration for the new endpoint; no gap allowance or assertion logic changes. Incidental total: one added line.

No production file outside the WRITE_SET is changed. No hash-pinned geometry file is changed. KNOWLEDGE.md is append-only. Evidence under E is ignored and is not committed.

## Deployment notes and remaining work

The existing server-image audit reports missing COPY coverage for `content/traffic/hvt_turnaround.json`, `js/hvt_turnaround.js` and `js/lm/cau_hoang_van_thu_turnaround.js`, identically on the pinned base. This remains a base/env item for the orchestrator's server image checks.

The SERVER portion is `server/src/config.js`, `server/src/api/join.js`, `server/src/game/spawn.js` and their shared spawn module. It requires a separate guarded server deployment/restart by the orchestrator. The packaged client carries the solo fallback, policy fetch and first-arrival dialog trigger. Ship the server and client changes together for consistent online/offline behavior. No database migration.

NOT DONE: production deployment/restart/push, intentionally prohibited. The implementation and proof use only the local fixture. Fully disconnected clients cannot observe an operator switch change until they can reach the server; the date cutoff still applies locally.

## Commits and evidence

- `7045ece06cf929645dd320b1621478b6572f4172`: event spawn, first-arrival dialog, collision/behavior regressions and provenance.
- `0399032ae`: native group capture, nine-zone oracle, reproducible regression manifest and append-only knowledge.
- `39a634ece38cb0216b81675bc74e1fbccd747586`: hold reservations across DB writes and test disabled/expired HTTP policy.
- `e4e8bdcb7d710db9f38ac22ec5ddfcce789ff1e7`: neighboring pads for phone avatar visibility and street-bench oracle scope.
- `15e9aaf7d`: defer arrival until Play and exercise real entry clicks in the capture.
- `57a074606490138d4ca038946931d39282f81d8b`: defer arrival behind the existing origin/entry modal.
- `90054612541cb5d7491c4a01973db2d37716d25e`: defer campus HUD buttons until Play and retain real phone pointer entry.
- `9d122894ea56ea174f2fe689b05d69ac20eb4383`: central-row priority and camera-boom tree clearance; this is the final packaged production-code revision.
- `7c2a11703b49a55be1f05b90cfc031c69d631600`: extend the sync test's DOM fixture for the first-arrival dialog, preserving all assertions.
- `6efa133ae`: register the public spawn-policy route in the existing census; no allowance changes.
- `8c7c9e4f5`: keep the street-event fixture on the explicit old spawn policy; both HTTP and wrapper tests pass in both modes.
- The final report-only commit contains this document; its full SHA is recorded in `/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/SPAWN_NOTE.txt`.

Evidence deliverables:

- `/Users/macstudio/hp-world-work/jobs-out/SPAWN1/SPAWN1_REPORT.md`: identical to this file and `E/SPAWN1_REPORT.md`.
- `/Users/macstudio/hp-world-work/jobs-out/SPAWN1/SPAWN1_VERIFICATION.json`: complete dual-mode matrix, base/env classification and selector coverage receipts.
- `/Users/macstudio/hp-world-work/jobs-out/SPAWN1/SPAWN1_TEST_EVIDENCE.tar.gz`: test logs, base controls, selector logs/scripts, cleanup receipts, syntax/provenance checks and report; excludes package trees and the base checkout.
- `/Users/macstudio/hp-world-work/jobs-out/SPAWN_SHARED/SPAWN1_SHA256SUMS.txt`: checksums for all 27 final native JSON/image artifacts.
- `/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/SPAWN_NOTE.txt`: `SHIPPABLE <final-report-commit-sha>` after validation and commit.

All implementation items are delivered locally. Every new regression is red on the pinned base and green on the branch in both modes. New players meet in the yard, returning players keep valid saved positions, and the first-arrival dialog works in the packaged client with zero page errors.

STATUS: GO
