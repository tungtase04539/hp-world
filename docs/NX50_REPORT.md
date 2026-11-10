# NX50 / NXLa — detached D3 food kits

Base: `0ed513bc29fc3bdec6c5f07badfd125d2079e228`; branch: `mac/NXLa`.
Native Apple Silicon macOS, CPU evidence only. The deliverable covers `banh_da_cua`, `nem_hai_san`, `banh_mi`, `tra_da`, and `ca_phe`, each at levels 1–4 and tiers 0–3. Live routing, all rendering/visual acceptance, and tools/diag.mjs belong to NXLe. No push, deployment, release, GPU claim or child agent.

The generator reads the four explicitly supplied D3 data files, validates this family before opening its output, and produces the import-free, deeply frozen DTO/data module. It preserves source IDs, options, level/seat data, wall slots, furniture finish rows, light/camera metadata and source hashes. Supplementary frozen seat-group/furniture exports provide the original offsets and seat flags; required furniture recipes also live in KIT_DATA.props.parts. The checked-in generated file is 137,172 bytes, SHA-256 `bffb3dbdc8b04ca71eb0dfcd1f77dc999b6c99110d6e04dd6d56e7440a291143`.

The builder reuses createKit, rectMatrix, checkTier and measure. It emits source stations and authored furniture, a full-height back, an open left entrance with an overhead shutter housing, right/front kerbs, a finished floor and the two-metre apron. Empty decor/wall/photo slots remain metadata. Solids use the DTO footprints, including centred table footprints. Cylinders use 6/8/10/12 segments; low tiers retain opaque glass and omit T>=2 parts. No labels, actors, lights, scene, camera, renderer, animation system or timers are created.

low4 uses ban_thap_quan and four ghe_dau_thap; round4 replaces only the plastic table top with the authored 0.9 m diameter top and uses red backed chairs. cafe2 has a 0.6 m square low wood top with low-table supports and light wood chairs scaled in Y by 0.32/0.46. tea4 uses the G7 single plank recipe and original 0.28 m stool seat against the 0.26 m authored seat point (0.02 m difference). Chair placement aligns furniture flags.seat, including the backed chairs' forward offset and all authored yaw values.

The root is detached on return. dispose() is idempotent, removes it from its parent, releases bindings before owned resources, and clears it in finally even when release throws. Construction failures clean partial resources and rethrow the original error. A narrow forwarding port preserves createKit's validation and owns floor meshes before a borrowed bind can throw; the borrowed port is never disposed. Two simultaneous kits, both disposal orders, Nth-bind failures, invalid/async bindings and the unused atlas are covered.

The tests were written and run before production edits. The base fallback is used only when importing the family's builder itself returns ERR_MODULE_NOT_FOUND; every other import/construction error propagates. The same assertions run on either builder. Base: 0/91 pass, 91 assertion/contract failures; the explicit metadata red cases show the missing 12×7 room and six-seat bánh mì L3 layout. A separate actual-matrix assertion fails against the neutral legacy room and furniture. Evidence: `base_red.log`, `before_production_status.txt`, `authored_test.mjs` and `authored_test_sha256.txt` under OUT. No skip, import-error-only regression, rebaseline or weakened assertion. A later additional malformed-array colour case was assertion-red (90/91), then fixed by requiring colour values to be strings; `colour_type_red.log` preserves that result.

Final dedicated command (TMPDIR and NX50_EVIDENCE_DIR point into OUT):

`timeout 600s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx50_food_interiors.test.mjs`

Result: 91/91 pass, 0 fail, 0 skip (`green.log`). All 80 rows compare every rect/point/option/seat with independent committed literal oracles and every emitted primitive matrix/colour/taper with source recipes. Synthetic 90/180/270-degree rotations test the source min-corner/centre convention. Both real DTO imports and a DOM-free child import pass. Generator tests cover invalid parts/materials/colours/types/levels, no partial writes, stable regeneration and unrelated-family isolation. Original assertions remain intact; the only later test change adds the malformed-array colour case.

Independent traversal equals measure(root) and counts on every row. L4 calls / triangles:

| Type | T0 | T1 | T2 | T3 |
| --- | --- | --- | --- | --- |
| banh_da_cua | 11 / 2056 | 11 / 2120 | 11 / 2224 | 11 / 2296 |
| nem_hai_san | 11 / 2130 | 11 / 2186 | 11 / 2242 | 11 / 2298 |
| banh_mi | 10 / 1156 | 10 / 1372 | 10 / 1588 | 10 / 1804 |
| tra_da | 10 / 1506 | 10 / 1562 | 10 / 1618 | 10 / 1674 |
| ca_phe | 7 / 2548 | 7 / 2684 | 7 / 2820 | 7 / 2956 |

Every static row is below 75% of ROOM_BUDGETS. `green/matrix_counts.json` contains all 80 complete instance-matrix/count rows; `counts_summary.json` contains the compact table. These are CPU scene-graph counts, not GPU timing or visual approval.

Regeneration commands:

`timeout 60s node tools/v2/gen_shop_food.mjs --source-dir OUT/inputs/D3 --out OUT/regen1.js`

`timeout 60s node tools/v2/gen_shop_food.mjs --source-dir OUT/inputs/D3 --out OUT/regen2.js`

Both outputs match checked-in shared data byte for byte (`regen_hashes.json`).

Archive SHA-256: `92eaf8896ff289e8ad752f89b86e75a4e0b31c7b50e0760b86420b38f1ff6ca8`, verified by a bounded Node crypto read before extraction. `verify_inputs.mjs`: INPUTS_OK NXLa files=16. All 16 staged SHA256.json entries and all 17 facts.json base anchors match (`hash_provenance.json`). source_manifest.json records the original full upstream D3 files; its layouts/props/furniture hashes differ from the deliberately staged family projections. Staged JSON is the binding input, and generated sourceHashes pin its actual bytes. No missing or hash-invalid staged input; no log attestation is used in MAC_ATTACH mode. Staged data SHA-256:

- data/layouts.json: `e824704b19851e0ccc356510d4c084a0a220c03878c9519b45510ad56d1ff58c`
- data/props.json: `40c746cbf934079453736de2c7eb680fa7d5ed965831845272b593df3e5f6e43`
- data/materials.json: `68e1532ebc690fe1932fc90c928a9d286cb23bd2b027a4a7b689270b3a75bf34`
- data/furniture.json: `3ad57a03a81b3935d95fc0cd980d8f90fb4359d11610a2afd6a8181c773dcca2`

Selected-test validation: `TEST_SELECT pass=680 fail=20 files=57 ms=708326 skip=13`. The selector ran only 57 of 1,261 files (full=no); the final nine-file change set selects the identical 57 files (`test_select_final_plan.json`). All 91 food-kit tests pass without skips; the 13 selector skips belong to existing tests. Code commit: `05bce8db47acda558bb314d0736fa5db5f2ebbf8`.

The original required INPUT/primer invocation was executed and retained in `test_select.log`, then stopped after the inherited I1e Linux /proc census leaked its post-test worker. The final command used the MAC primer with the same bytes (`primer_hashes.txt`), plus the supported per-test deadline:

`timeout 1800s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 0ed513bc29fc3bdec6c5f07badfd125d2079e228 --run --test-timeout 120000`

The evidence-only native supervisor is `run_owned_tests.mjs`; its exact invocation, exit 1 and process ownership are in `test_select_final.json`. Node's test timeout does not close I1e's leaked event loop after its assertion fails. Only the job's verified I1e worker/descendants were stopped after 120 seconds; `i1e_worker_deadlines.json` records PID/start/ancestry checks. The exact base has the same named /proc failure and leak, bounded by an outer deadline (`base_i1e_bounded.log/json`). No existing test/tool was changed and no actual deployment or account authentication occurred; the selected release-guard test uses its committed stub and --dry-run.

All 20 failures are `base/env` under the binding Mac test rule:

| Selected files | Failures | Exact-base evidence and matching diagnostic |
| --- | ---: | --- |
| e10_hermetic_census | 1 | base_root_failures.log: pre-existing npc5/nk1b host-path census entry; final_tracked_census.log also reproduces it after the new tests are tracked |
| sensitive_sites | 1 | base_root_failures.log: identical existing crane.js actual/expected hash mismatch |
| g3a_isolation, g3c_isolation | 2 | base_g3_isolation.log: identical 390×844 NX21_CRANE_LAYOUT clipping |
| nx21_port_isolation | 12 | base_nx21.log: same named failures/positive-control failures and clipping; 35 pass / 12 fail |
| i1e_activation | 1 | base_i1e_bounded.log: same named cleanup failure, ENOENT scandir /proc and leaked event loop; bounded host cleanup described above |
| pages/build_pages, pages/glb_parts | 3 | base_head_pages.log and final_head_pages.log: same three named assertions on exact BASE and committed code; complete logs are byte-identical after only checkout-path/timing normalization |

`pages_base_comparison.json` pins both normalized logs to SHA-256 `c42c08a20b008afd3b58901b8ecb40fa46962554716bd1bac3033ca1b7a5080b`. The existing source-context build refusals are identical; no food-module finding was added. No full suite was run. These inherited failures do not change the GO decision for this detached producer and its new tests; Linux CI re-runs the merged result.

Mandatory last self-review re-read A1–A5 and recorded commands/evidence in OUT/self_review.md. Brand CLI: 859 runtime files, 0 hits, 0 stale; changed-runtime scanBrandText: 2 files, 0 hits with the existing allowlist. JavaScript syntax: 4/4; code REQUIRES: 11/11; Provides: 5/5, each using JavaScript RegExp(m), with real dynamic imports in addition. Archive/staged/anchor hashes, unchanged original assertions, both regenerated outputs, 80 budget rows and the exact nine-path allowlist were checked. Scope/stat/untracked evidence is in scope_stat.txt, scope_paths.json, last_untracked_inventory.txt and pre_commit_inventory.txt. No producer FAIL remains.

Handoff to NXLd: import SHOP_KIT_DTO, SHOP_KIT_TYPES, KIT_DATA and getShopKitLayout from js/shared/shop4_food_data.js. It is a pure data module with no DOM or Three dependency. chup_anh/tiem_anh and all non-food IDs are rejected by this family. Handoff to NXLe: import createShopKit from js/interior/shop4_food.js; pass shopType, integer level 1–4, optional tier (default 1), and the borrowed materialPort plus cellId. Adopt root into the consumer's scene and own live routing, actors/lights, state, camera, integration and every rendered/visual check. Preserve all existing economy, transport, Activities, Board API v1, fishing/kite and place-name decisions.

Append-ready knowledge note (KNOWLEDGE.md remains read-only): “NX50/NXLa cung cấp kit quán ăn D3 tách rời cho năm loại, L1–4/T0–3. Sinh lại bằng gen_shop_food.mjs từ bốn JSON đầu vào đã băm; shop4_food_data.js không import/DOM. createShopKit dùng kit chung, cửa trái mở, sàn/hiên và ghế khớp seatList; dispose nhả binding trước tài nguyên, không huỷ port mượn. NXLd đọc DTO; NXLe sở hữu nối game và mọi kiểm tra hình ảnh. Số đếm Node không chứng nhận GPU/Gate B/C.”

STATUS: GO
