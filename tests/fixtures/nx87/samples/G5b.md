Inputs: /work/attach/G5b-in/ (read COMMON.md + named sources; SHA256SUMS/PROVENANCE.json). Results: /work/evidence/g5b/ (<=40MiB). Report: docs/G5b_REPORT.md. Work target 210min; kill timeout 260min.
REQUIRES: js/models_kit.js :: export\s+class\s+Kit\b
REQUIRES: js/models_kit.js :: export\s+(?:const|function)\s+kitMaterial\b
REQUIRES: js/models_kit.js :: export\s+(?:const|function)\s+riderJoints\b
REQUIRES: js/models_kit.js :: export\s+(?:const|function)\s+box\b
REQUIRES: js/models_kit.js :: export\s+(?:const|function)\s+loft\b
REQUIRES: js/models_kit.js :: export\s+(?:const|function)\s+slab\b
REQUIRES: js/models_kit.js :: export\s+(?:const|function)\s+person\b
REQUIRES: js/models_kit.js :: export\s+(?:const|function)\s+CH\b
REQUIRES: js/models_kit.js :: HEAD_CORE\s*:\s*25\b
REQUIRES: server/src/game/validate.js :: export\s+class\s+Validator\b
REQUIRES: js/shared/move.js :: export\s+class\s+MoveCheck\b
Inputs: COMMON.md, APPROACH_G5.md §§3.6/4/5.7–9/6–9, d7/SPEC.md §§5–7, d7/data/{vehicles,liveries}.json, d7/assets/veh_*.svg; img/ contains four internal vehicle design references, never shipping textures. No G5a dependency: use D7, not its generated table. No ISO container builder (G3a), no bus/ferry builder here (G5f).
Verified anchors: js/models_kit.js:25 CH, :29 E15 core/lens channels, :91 Kit, :277 riderJoints, :1341 kitMaterial; js/vehicles.js:293 base templates, :389 yaw, :416 collision damping, :440 spawn lookup, :451 feel, :435 end of update. constants.js:12–13 speeds/accel, :44 MODE_VMAX, :48–49 SEATS/VMODE_KIND; net.js:36 import / :1684 CARGO bit. These lines are from the audited noibo; re-locate by symbol.
B3. `cd server && node --test --test-concurrency=1 test/g5_vehicle_speed.test.js`: import the NEW SPEED keys/wireKindOf and exercise the REAL validate.js and MoveCheck under authorized wire vmode 4/12. Accept SPEED[kind] and 1.15x; reject sustained 1.5x with MV.SPEED. Use real advancing client/server timestamps (e.g. 100ms samples); SKIP_SURFACE may isolate this speed test only. Keep drift tests green. APPROACH §9.11 (06/11 01:35) supersedes the obsolete 1.2x rejection: constants.js:94-95 allows 1.2x + 1m. Attached speed_probe.json proves the corrected factors on audited noibo; it does not prove the not-yet-built G5 hooks. Never edit validator/slack. Base red must include absent NEW exports/keys/registration, not claim that the already-working validator is broken.
May create only: tools/v2/gen_g5_vehicles.mjs; js/v2/vehicle_kit_data.js; js/v2/vehicle_kit.js; js/shared/v2/jobs/transport/trailer.js; tests/v2/g5b_*.test.mjs; server/test/g5_vehicle_speed.test.js; tools/qa/g5b_shots.mjs; tools/qa/g5b_stage.html; docs/G5b_REPORT.md. May edit only js/shared/constants.js and js/net/net.js as items5, js/vehicles.js as item4 (<=14 changed implementation lines), plus append ## G5b (<date>) at KNOWLEDGE.md EOF. Deny models_kit.js, move.js, validate.js, remote_avatars.js, every G9/G3/G15 file and all other files.
COMMON.md denylist applies; everything not allowed is denied.
Run from /work/repo; BASE is the box archive root, not the host SHA. After the attachment/contract gate, run `mkdir -p /work/evidence/g5b` then COMMON.md baseline setup/suites, then write the new tests and copy ONLY those files into /work/base (server tests keep server/test paths). Run the identical focused command below from /work/base FIRST; save exit code and real assertion/missing-product-module lines to base_fail.txt. A missing test filename is not a valid red result. Then implement and run on /work/repo. Keep fixture data inline in allowlisted tests. Record one named regression per new file; see the package-specific red witness below.
# World diag: follow COMMON.md single-session procedure; never launch a second browser.
