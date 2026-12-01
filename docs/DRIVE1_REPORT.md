# DRIVE1 · Độ dễ lái trong Phố Cảng

**Release decision — NOT_SHIPPABLE.** On the default busy-street replay, TIER 1 measured 21.66 → 28.43 fps against the 60 fps requirement. TIER 3 measured 29.16 → 26.84 fps. A second pair, with mobile explicitly set to 60 fps, measured 27.15 → 28.46 fps on TIER 1 and 27.91 → 24.91 fps on TIER 3. Both pairs used the Mac Studio's Apple M5 Ultra through ANGLE Metal. Physical phone and RTX 4060 sign-off remain open.

Branch `fix/DRIVE1` starts at live commit `01931ccf5`. The final driving code is `046d4b926`. The default is `HP_DRIVE2` on. Reload with `?drive2=0` to restore the live driving, input, camera and collider paths.

## Driving changes

| Area | Result |
| --- | --- |
| Collision | At 60 Hz the motorbike retained 17.3% → 100% speed at 15° to a wall and 7.1% → 88.2% at 30°. A 10° deck graze at 11 m/s ended at 10.54 m/s. A head-on pole stopped the bike without penetration. Tangent projection, a three-pass limit and one impact per sustained contact also apply at water and deck edges. |
| Touch | Full right at 10° above horizontal gives 0.977 steer and full throttle. Five degrees below horizontal keeps full throttle. A 5 px lateral wobble has zero steer. The first reverse frame moved from 0.017 to 0.417 s. |
| Camera | Peak yaw lag on the 90° turn at 6 m/s fell from 32.80° to less than 0.001°. The camera reached the rear view from the front in 0.30 s. A one-frame 18 → 6 m obstruction reduced the boom to 16.16 m. A second obstructed frame took it to 6 m. |
| Steering | At 8 m/s motorbike t90 improved from 0.433 to 0.100 s and release overshoot from 10.37° to 1.39°. Low-speed radius was 3.28 m at 1 m/s. At 13.89 m/s the car's body-centre radius improved from 35.08 to 19.93 m, with the rear axle following a 19.89 m circle. Keyboard full lock takes 0.167 s. |
| Shape and traffic | A car clears a 2.20 m parking gap. Minimum straight-through width went from 2.50 to 1.80 m. Large colliders overlapping the carriageway fell from 36 to 0. An approaching traffic car gave the parked player zero pushes over 30 s and 3.65 m closest centre distance. |
| Dismount and portrait | From 11 m/s, pressing the ride action now brakes over 7.47 m and releases the rider at rest after 1.38 s. Touch requires a 300 ms hold. At 430 × 740 the horizontal field is 60.00°, up from 37.09°. Mounted zoom is capped at 25 m on phones and 640 m on PC. |

The car uses a 9.7 m/s² lateral cap. The plan's suggested 9.6 gives a 20.10 m rear-axle radius at 13.89 m/s before accounting for the body centre. The final cap meets the owner's 20 m geometric target. Head-on impacts combine projection onto the tangent with the plan's 0.7 minimum scalar multiplier. After stopping squarely against a rail, the vehicle retains its normal until the rider steers or backs away. A saved pose already straddling an edge can recover toward the supported surface.

The seven named facade producers alone still left 34 intersecting legacy proxies. A final world-build pass fits those on-land discs to the off-road part of their original footprint. The active disc count grew from 22,541 to 22,904, above the plan's estimate of roughly 40 additions. Collision response uses three reusable body samples and the existing spatial grid. The mounted camera performs one boom query per frame, along the heading during automatic follow and along the sightline during a deliberate orbit or mount transition. Camera code adds no tree raycasts.

On the default renderer, a mounted phone in automatic mode now requests 60 fps. Walking uses the previous scheduler. The player’s explicit 30 fps and battery-saver preferences take precedence.

The passenger-car tuning applies to the stock car. The container tractor keeps its earlier steering and lateral cap for reverse-bay deliveries.

The 4,276 bytes of the original walking `updateCamera(dt)` match the live base exactly. SHA-256 is `9667327ffd3d00e2ce21b9fe29045b2e5ca7da0d6c7e2865c3765356bc7034fe`. `js/main.js` has 1,798 lines. The protocol, vehicle position payload and generated map are byte-identical to the base.

## Verification

The serial regression run covered 173 distinct files, including mounted input, steering, collision, traffic, transport jobs, multiplayer rejoin, walking cameras, bridge and fleet safety, plus selected browser fixtures. 165 files exited successfully and 8 failed. The test files themselves skipped 24 subtests, including all cases in 2 archived traffic files for rejected repairs. The final source passed 16 focused runs, including the vehicle contract in both default and rollback modes. The new standalone tests passed both plain Node and the project loader. The selector reported 1,105 of 2,325 impacted files, with FULL off on the final diff. The run followed the job's focused regression scope. An intermediate diff briefly selected FULL when a shared parity fixture was edited. SELECTOR_FULL_SKIPPED applied to that superseded diff. The final change supplies rollback in its calling test and preserves the shared fixture. Results for each dispatched file are in `regression_results.json`.

The real HVT dense sweep passed 389,632 trajectories and 77,896 retreats at 20 and 60 Hz, with zero exits, deck drops, median entries or trapped vehicles. The separate whole-median sweep passed another 25,536 trajectories over 532 segments with zero invalid starts, drops, exits or stuck vehicles. Together they covered 13,285,376 motion steps. Full and LITE rider models of both genders kept their palms within 2.37 cm of the grips and their hip heading within 0.40°. All N2 outfit grip checks passed. All 18 reverse-bay driving scenarios passed for the container tractor across three seeds, both input modes and 20, 30 and 60 Hz.

The remaining failures reproduced on the live base on this Mac.

| Regression | Final observation | Live base |
| --- | --- | --- |
| `tests/camkeys1_continuity.test.mjs` | The walk replay produces 2,304 samples against an archived count of 2,112. | Also red |
| `tests/camkeys1_joystick_axes.test.mjs` | The walk replay produces 2,304 samples against an archived count of 2,112. | Also red |
| `tests/camkeys1_joystick_diagonals.test.mjs` | The walk replay produces 2,304 samples against an archived count of 2,112. | Also red |
| `tests/cityx_traffic_data.test.mjs` | The archived CITYX source hash differs for the bridge file. | Also red |
| `tests/net/traffic_cd12r_c_ref42.test.mjs` | The archived signal/stop geometry fingerprint differs. | Also red |
| `tests/nqcam2_camera.test.mjs` | The corridor walk records one camera boom jump against an expected zero. | Also red |
| `tests/v2/g5b_integration.test.mjs` | The checked historic floating-point transform snapshot differs on this Mac. | Also red |
| `tests/entry1_name_layout.test.mjs` | The entry fixture times out waiting for its captcha placeholder. | Also red |

The same-machine live and rollback G5b snapshots have the identical SHA-256 `005d47d367de59e5f18408aea02377981836c10a4b6ea2dcb09891cf176b6c24`. Historical floating-point and walking-camera fixtures retain their original expectations. The NX77 process fixture passed in a private Linux PID namespace limited to 0.4 CPU. At two CPUs the child exited before the 100 ms process-tree sample. Both workers recorded by the earlier Mac attempt had exited before the job finished.

In the final 33.75 s capture, the sustained green-canopy proxy counted 2 → 4 episodes. TIER 1 Chrome CPU sampling found about 0.12 ms per frame in the new vehicle stack and 0.05 ms in the mounted camera stack. This profiler omits asynchronous GPU work. The frame-time table and repeated runs are in `drive_metrics.md`.

The Bến Bính boat completed the full passage in the game simulation and stopped against each PORTSHIP hull. Water BFS reached the Cấm River mouth, Bến Nghiêng, Hòn Dấu, Bến Cát Bà and Vịnh Lan Hạ. Full-tier `tools/diag.mjs` passed with zero JavaScript errors. The screenshot setup closed the optional Ngô Quyền role picker through its on-screen close control. The LITE `tools/tour.mjs` run produced 27 screenshots and zero JavaScript errors. The local asset source for Chrome was `9a994e2034d4d00d24049d52f73cdf63b73a698e`. Earlier bare worktree runs had missing-asset responses. The replacement runs used the model files and horizon tiles from that same Git ref on both builds.

## Test oracles updated

| File and line | Before | After and owner decision |
| --- | --- | --- |
| `tests/d6core1_provenance.test.mjs:43` and `:44` | Direct guarded bytes for main and world | Reverse only the reviewed DRIVE1 hunks, then verify the original pinned bytes. Required by the 22 November provenance guard. |
| `tests/spawn1_oracles.mjs:7` and `tools/qa/portship1/world_delta.mjs:21` | Older reconstruction began at the previous source version | When present, undo DRIVE1 before the existing SPAWN1 or PORTSHIP1 reconstruction. The older pinned originals and assertions still apply. |
| `tests/hvtturn2_geometry.test.mjs:55` | Every byte of the previous vehicle file compared directly to the HVT original | Undo the reviewed vehicle delta before that same byte comparison. DRIVE1 fixes 1, 2, 4, 5 and 6 require the vehicle edits. |
| `tests/roadclear1_provenance.test.mjs:26` | Previously authorized bake rows | Recognize precisely the three newly reachable DRIVE1 modules and verify the same remaining hash. Required by the owner's bake-registry guard. |
| `tests/v2/g5b_integration.test.mjs:73` and `:131` | A sideways 2 cm correction triggered 0.4 damping. The archive replay used the default driving mode. | A head-on contact supplies the inward speed before projection and stops. The archive replay explicitly selects rollback. Both follow the owner's fix 1 and rollback requirement. |
| `tests/net/vehfeel.test.mjs:16` and `:50` | Counter gain 0.35 and negative first yaw | Counter gain 0 and positive first yaw, as required by fix 4. |
| `tests/net/xe2.test.mjs:37` | Motorbike radius at 6 m/s below 5 m | Fix 4 requires yaw rate to increase monotonically through 8 m/s. The existing lean limit caps yaw there at 1.14 rad/s, so a 6 m/s turn needs at least 5.26 m. The default must fall in [5.25, 5.30) m. Rollback still checks the original <5 m limit. |
| `tests/ltstadfp3_camera.test.mjs:88` | The source-based pointer harness provided the old camera closure arguments | Supply the production drive flag and drag helper, the player state and the fixture’s desktop identity. Its walking and seat assertions are identical. Fixes 2 and 6 add these dependencies. |
| `tests/v2/nx34b_vehicle_templates.test.mjs:471` and `:525` | The archive compared the default handling and current vehicle source directly | The original rig replay selects rollback. The source check reverses the reviewed vehicle delta and keeps the existing base hashes, geometry, sockets and imports. DRIVE1 fixes 1, 4 and 5 change the default handling and required vehicle imports. |
| `tests/net/preship_fix-input.test.mjs:50` | Every button called its action immediately after pointer suppression | The same check now recognizes the 300 ms mounted-touch ride hold and immediate activation of the other buttons. Fix 6 requires the delayed ride action. |

## Incidental

The three `js/gfx/street_qa/plans.js` registry rows cover `js/drive2/contact.js`, `js/drive2/flag.js` and `js/drive2/landmark.js`. All three are reachable from the existing static world import graph. Each priority has its own Vietnamese commit. `KNOWLEDGE.md` has two appended lines covering §8e and FAST hotfix test selection.

## Real hardware still required

- On an iPhone 15 Pro Max and an Android TIER 1 phone, drive Quang Trung, the old quarter, a narrow alley and the HVT spiral in portrait and landscape. Record sustained fps, frame times, `__hp.tier` and `__hp.gpu`.
- Hold full lock through a corner, rest the right thumb for 30 s, then brake to a stop and hold into reverse. Check horn and ride-button spacing and cancellation of a short ride press.
- Dock the Bến Bính boat by hand and take a tree-lined avenue in both orientations. Count canopy flashes and verify that the player, rail and approaching traffic remain legible.
- On the owner's RTX 4060 laptop, repeat the street replay, walk indoors and outdoors, and compare camera motion and frame time against live.

## Evidence

The job directory contains `drive_metrics.md`, the complete numerical tables, and `drive_before_after.mp4`, a 33.75 s split-screen capture at 1920 × 1080 and 24 fps. Both bikes use the same checkpointed route and controller through the narrow street, the Chợ Sắt stalls and the elevated HVT spiral. The 27 tour images are in `tour/`. The numerical replay, camera check, collider census and frame-time harness are in `tools/qa/drive_metrics.mjs`, `drive_cam.mjs`, `drive_colliders.mjs` and `drive_perf.mjs`.
