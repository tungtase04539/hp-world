# NX51 / NXLb — detached D3 service kits

The implementation is complete for `sua_xe` and `chup_anh` (`designType: tiem_anh`), levels 1–4 and tiers 0–3. All 44 new tests pass, with independent D3 literals and physical instance-matrix checks. The job is **NO-GO because an earlier process-cleanup command stopped matching synthetic smoke processes before their NXLb ownership was verified**. This status is unrelated to the inherited test failures below.

Base and inspected HEAD before edits: `0ed513bc29fc3bdec6c5f07badfd125d2079e228`. Branch: `mac/NXLb`. Native Apple Silicon macOS, Node `v24.22.2`, CPU evidence only. Evidence directory (`OUT`): `/Users/macstudio/hp-world-work/jobs-out/NXLb`. No push, deployment, release, GPU rendering, browser acceptance, asset downloads, or child agents were used. `KNOWLEDGE.md` was read, including §8e, and remains unchanged.

The production files are:

- `tools/v2/gen_shop_service.mjs`: validates the selected D3 family before opening its sole output; stable serialization, source hashes, no timestamps or host paths. Malformed recipes, material classes/colours, shop IDs, levels, entry counts and finishes leave an existing output untouched.
- `js/shared/shop4_service_data.js`: generated, dependency-free, deeply frozen DTO, family types, kit data and layout getter. It preserves source IDs, options, first-active levels, seat lists, wall metadata, finishes, common camera/light/budget metadata and hashes. `chup_anh` is the runtime ID; `tiem_anh` is exclusively its design ID.
- `js/interior/shop4_service.js`: detached group using the existing shared kit, `rectMatrix`, `checkTier` and `measure`. The floor uses `flags.colour` plus `grain`/`concrete` recipes. The back is full height, the left entrance is open below the shutter box, the right/front are 0.3 m kerbs, and the street apron spans x = −2…0. Empty decor/photo/wall slots and unkeyed bays remain metadata. Keyed fixtures use their approved parts; text/photo decal faces follow the shared kit's omission policy.

Solids use authored rect minimum corners, sizes and centre yaw, excluding seats/zones/decor, rather than mesh AABBs or individual bench parts. The supplied projection has no furniture seat groups. Explicit bench seat offsets are preserved; the 0.455 m plank surface agrees with the 0.45 m seat lists within 0.03 m. No scene, light, camera, renderer, label, timer, photo loading, registration or gameplay integration was added.

Disposal removes the root from its parent, releases shared-kit bindings before owned resources, and clears the root in `finally`. The floor mesh is explicitly enrolled in ownership, including before a material bind can fail. A forwarding port preserves the caller as the `bind` receiver and supports the existing frozen adapter. The borrowed port is never disposed.

Validation commands used `set -o pipefail` and an executable `TO=$(command -v timeout || command -v gtimeout)`. Test scratch directories were under `OUT`; commands and logs are retained there.

1. **A1 — PASS.** Before production edits, ran `"$TO" 600s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx51_service_interiors.test.mjs`: `base_red.log` records 39 assertion/import failures out of 41 tests, including actual missing repair-stand and backdrop matrices through the legacy fallback. The authored assertions run on either builder; fallback is limited to `ERR_MODULE_NOT_FOUND` for the builder entry itself. The final, strengthened file also ran against a detached checkout of the exact base: `base_final_tests_red.log`, 42 failures / 44 tests, zero skips, including numeric matrix-existence assertions independent of mesh names. The final implementation run is `final_green.log`: **44 pass, 0 fail, 0 skip**. Fixtures were copied as D3 literals before production code and were never rebaselined.
2. **A2 — PASS.** Ran twice: `"$TO" 60s node tools/v2/gen_shop_service.mjs --source-dir "$OUT/inputs/D3" --out "$OUT/regen1.js"` (then `regen2.js`). Both outputs are byte-identical to the checked-in module: 18,680 bytes, SHA-256 `b78c55ddd956130b7bd3e410ff3d5eb292153344aa5304a471dc1824f2ce1a8f`. `regeneration.json` records all three hashes. The tests import the data without DOM, exercise the actual exports and deep freezes, and compare independent traversal counts with `measure`. `final_matrices_counts.json` contains every matrix/count row for all 32 combinations.
3. **A3 — PASS.** `final_green.log` covers concurrent kits disposed in either order, repeated disposal, parent removal/root clearing, every Nth-bind failure, invalid/thenable/local-route bindings, release exceptions and a build-population exception. It verifies resource disposal exactly once and binding releases before resources. The real frozen NX04 material adapter also runs at every tier; its lease remains live until the test's caller explicitly disposes it. Controlled generated-source variants verify centre rotation, vertical offsets, unkeyed bay metadata and `T>=2` omissions. This is CPU validation, with no visual or GPU claim.
4. **A4 — selected runs and exact-base reproductions.** The host selector and attached selector have identical SHA-256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`. The requested host command ran against the recorded base. Its first invocation hung after the inherited `/proc` failure and was stopped; the completed invocation ran with an external, job-scoped cleanup watchdog. The tests and selector were not changed, skipped, or filtered. The literal completed host result is:

   `TEST_SELECT pass=633 fail=20 files=57 ms=471885 skip=13`

   Evidence: `test_select_host.log` (initial interruption), `test_select_host_completed.log`, `test_select_host_completed_watchdog.json`, and `host_completed_owned_cleanup.json`. The final attached selector executed the unchanged `node "$OUT/inputs/primer/test_select.mjs" --base "$BASE_SHA" --run` under the bounded external evidence runner (`"$TO" 1800s node "$OUT/run_selected.mjs" "$OUT/inputs/primer/test_select.mjs" test_select_final`). It selected 57/1261 files, `full=no`, with this literal result:

   `TEST_SELECT pass=633 fail=20 files=57 ms=394553 skip=13`

   Evidence: `test_select_final.log`, `test_select_final_watchdog.json`, and `final_test_selection.json`. All 18 unique failure names (20 failures including repeated imported G3 tests) reproduce on the exact base. `base_failure_comparison.json` also records 1,452 identical unique source-context refusal messages. No full suite was run.
5. **A5 — technical checks PASS; host process scope FAIL.** The full brand scan has zero hits and zero stale exceptions. The 19 JS `RegExp(...,'m')` REQUIRES/Provides/log checks, all 13 input hashes, all 17 source-anchor hashes and the production/test/report file allowlist pass in `contracts_hashes_scope.json`. The final command-to-evidence map is `OUT/self_review.md`. The operational cleanup scope failure described below remains unresolved retrospectively.

Maximum level-4 static counts (calls / triangles); every lower level also passes its 75% target:

| Runtime type | T0 | T1 | T2 | T3 |
|---|---:|---:|---:|---:|
| `sua_xe` | 7 / 590 | 7 / 646 | 7 / 702 | 7 / 758 |
| `chup_anh` | 10 / 514 | 10 / 538 | 10 / 562 | 10 / 586 |
| 75% ROOM_BUDGETS ceiling | 30 / 9,000 | 41.25 / 15,000 | 52.5 / 26,250 | 67.5 / 37,500 |

The selected failures are classified **base/env** only after running the same named tests on exact base `0ed513bc…` in `OUT/base`. Their assertions and error signatures agree after normalizing the checkout path:

| Selected file / named failure | Exact-base evidence | Cause |
|---|---|---|
| `tests/e10_hermetic_census.test.mjs`: “E10 every pinned Git, host or box input declares its environment contract” | `base_named_failures.log` | Existing `tests/npc5/nk1b.test.mjs` host-path census entry |
| `tests/sensitive_sites.test.mjs`: “SENS1: ports, cargo jobs, scenery, labels and generated footprints stay identical to the approved base” | `base_named_failures.log` | Existing pinned `js/jobs4/port/crane.js` hash mismatch |
| `tests/v2/g3a_isolation.test.mjs`, `g3c_isolation.test.mjs`: current port integration boundary | `base_named_failures.log`, `base_nx21_failures.log` | `NX21_CRANE_LAYOUT`: 390×844 predictor clipped outside stage |
| `tests/v2/nx21_port_isolation.test.mjs`: ordinary consumers; both-consumer positive controls (`guarded-enabled-only-import`, `innocuous-props-implementation`, `CRLF-text`); source export; complete proof matrix, plus the imported G3a/G3c tests | `base_nx21_failures.log`, `base_nx21_matrix.json` | Same crane-layout failure and its downstream proof-matrix consequences; base file reports 12 failures |
| `tests/v2/i1e_activation.test.mjs`: “I1e smoke timeout cleans a real detached grandchild before returning” | `base_i1e_env.log` | `ENOENT`, `scandir '/proc'`; the base reproduction also hangs until its outer timeout |
| `tests/pages/build_pages.test.mjs`: HEAD plan and stubbed deploy guard; `tests/pages/glb_parts.test.mjs`: HEAD OVERSIZE plan | `base_pages_failures.log` | All three named failures reproduce; identical source-context refusals begin with `js/act3d/textures.js:41:20: Unresolved member vi`. No real Wrangler account is used by these tests |

The selected run's 13 skips are pre-existing environment/historical checks. The new NX51 file has zero skips. These inherited failures do not determine this deliverable's NO-GO status.

`base_source_state.json` records the exact base HEAD, empty tracked diff, absence of all three production additions, and byte-equal final regression/oracle copies. The temporary detached checkout was removed after all reproduction logs were saved.

Input verification preceded extraction: bounded Node crypto read verified archive SHA-256 `8eec373a9953cc9f975c9b27a00f97fdeb9c129a18a4e005dabda74c811f8ce6`, then bounded `tar -xf` and `verify_inputs.mjs` returned `INPUTS_OK NXLb files=13`. No `evidence.tar.gz` was extracted. `archive_hash.json`, `verify_inputs.log` and `contracts_hashes_scope.json` retain the evidence. The generator hashes the approved projected JSON bytes (not the larger original documents described in `source_manifest.json`):

| Input | SHA-256 |
|---|---|
| `layouts.json` | `ed6e674a9f6e4a04085e3226872dc8cfde6fc2f52d6dd237753cf7dc3d517cfa` |
| `props.json` | `07ae8f53f2c49ee2f66a60e61102fc1ab29c2bfcef3ef6d30e272adfc0a4e94a` |
| `materials.json` | `68e1532ebc690fe1932fc90c928a9d286cb23bd2b027a4a7b689270b3a75bf34` |
| `furniture.json` | `cc1585dd94dcadbb841cd716721acf26a66d0b2d7cb0773637d269e74d07b290` |

`requires_log.txt` records genuine ancestor checks for `NOIBO_MERGED G7F 324470f3…`, `NOIBO_MERGED G23F b0640f97…` and `NOIBO_MERGED NX04 7805adee…`; all are ancestors of the inspected base. Provides are also proved by dynamic import, DTO equality, frozen values and callable builder/getter tests, independently of the regex checks.

Operational incident: one name-only cleanup command stopped seven matching synthetic I1e smoke roots and their direct children before their job ownership was recorded. It could have matched smoke fixtures from other concurrent jobs; cross-job impact cannot be established retrospectively. No further name-only cleanup was used. Subsequent cleanup verified descent from this job's exact selector worker and matched the NXLb output path; the external watchdog is retained in `OUT/run_selected.mjs`. `selector_hang_cleanup.log` records the broad command's PID results. The implementation fix and scoped later cleanup cannot undo that ownership-verification failure, which is the reason for NO-GO.

Handoff: NXLd can import `SHOP_KIT_DTO`, `SHOP_KIT_TYPES`, `KIT_DATA` and `getShopKitLayout` from `js/shared/shop4_service_data.js`. NXLe can import `createShopKit` from `js/interior/shop4_service.js`, supply its borrowed `materialPort` with a nonempty `cellId`, and attach the returned detached root. NXLe owns live routing, surrounding presentation backdrop, all rendered/visual checks, `tools/diag.mjs`, and any later GPU acceptance. NX33c photo gameplay and all integration/authority/registration files are unchanged.

Append-ready knowledge note (not applied to read-only `KNOWLEDGE.md`): NX51's service kits expose a pure frozen DTO for runtime `sua_xe`/`chup_anh` with design alias `tiem_anh`; source rects rotate about their centres and only emitted rects enter solids. Bench offsets describe seats, while empty decor/photo/wall slots remain metadata. Shared-kit floor meshes must be enrolled in ownership before a borrowed material bind can fail; release bindings before resources and always clear the detached root in `finally`. All 32 static rows fit 75% room budgets; rendering remains NXLe's responsibility.

STATUS: NO-GO: smoke-test cleanup stopped processes before NXLb ownership was verified
