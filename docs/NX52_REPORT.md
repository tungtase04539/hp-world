**NX52 / NXLc — detached D3 retail kits, 11 November 2026 (Mac, CPU evidence).**

Base recorded before edits: `0ed513bc29fc3bdec6c5f07badfd125d2079e228` (noibo).
Branch: `mac/NXLc`. Test-first commit: `feac70b4`; completed production code:
`5b8ab586a299a20fd4d4380d6bfd3846cbf84299`. Evidence root, abbreviated OUT below:
`/Users/macstudio/hp-world-work/jobs-out/NXLc`.

Delivered `tap_hoa`, `sap_cho`, `quan_ao` at all four levels and four tiers
(48 combinations). Production changes are exactly the generator, its pure data
module and the detached builder. The other four changed files are the new test,
two small independent oracle files and this report. Existing kit, routing,
material ports, simulation, assets, tests and KNOWLEDGE.md remain unchanged.

The builder uses the existing `createKit`, `rectMatrix`, `checkTier`, `measure`
and shared budgets. It emits the authored fixtures and clothing mirror, a
full-height back wall at z=0, 0.3 m right/front kerbs, the W×D procedural floor,
the apron x=-2..0, its outer kerb and a ceiling shutter box. The left entrance
stays open. Decor/decal/empty wall slots remain metadata. It creates no lights,
actors, scene, camera, labels, timers or routing. Cylinder segments are 6/8/10/12;
opaque low-tier glass and marked detail omission use the shared kit rules.

**Verified inputs.** The bounded Node crypto read before extraction matched archive
SHA-256 `e8175b2d584b2d148100f92d1a83699bfb6c408c32dfa5f7deca23a3b17bc9b1`.
Extraction and the supplied verifier produced `INPUTS_OK NXLc files=14`.
SPEC §§1/5/10, DTO.md, facts.json and source_manifest.json were read; all 17
facts anchor hashes match. CLAUDE.md and relevant KNOWLEDGE.md, including §8e,
were read. No evidence.tar.gz was extracted.

`KIT_DATA.sourceHashes` pin the supplied retail projection bytes:

| Input | SHA-256 |
| --- | --- |
| data/layouts.json | a5a5946cd422a66892755f15eba4092f5696bb34db6b5ebe7f084f6e0cae1bed |
| data/props.json | 84af098055e780b3122e3850195d4b233fbb03817d1f136219c1dd61fe82fd4d |
| data/materials.json | 68e1532ebc690fe1932fc90c928a9d286cb23bd2b027a4a7b689270b3a75bf34 |
| data/furniture.json | 358bbd42826b02efed5736d23912f5f9c39951534f682e7947d8256e404f07f1 |

source_manifest.json retains the original full D3 source provenance; SHA256.json
pins the attached family projection. Generation hashes the actual supplied bytes.
`preflight.json`, `anchor-hashes.json`, and the supplied verifier retain the proof.
`predecessors.log` records successful ancestor checks for G7F `324470f3`, G23F
`b0640f97` and NX04 `7805adee`, with the requested NOIBO_MERGED prefixes and full
merge SHAs.

**A1: test-first red, final green.** The test and literal oracle were committed
before production edits. The required command was:

```sh
"$TO" 600s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx52_retail_interiors.test.mjs
```

The initial base run failed 8/8 by assertions, with no skips or import-error-only
red. The first regression reports the missing actual sf1 matrix; the arrangement
assertion reports legacy 36 instances versus the authored 83 at tap_hoa L1/T0.
The final test bytes also failed 8/8 on an exact detached BASE checkout. Both the
base and candidate use the same authored assertions. Only the missing builder
itself permits fallback to the legacy scene; other import/construction errors
propagate. See `base-red/test.log` and `base-final-test/test.log`.

Final candidate: **8 pass, 0 fail, 0 skip, 0 TODO** in `final-green/test.log`.
The complete final test SHA-256 on both trees is
`a83d86a37aab6abf47940a5d4e3a2ef5183e351c3f94427cbaf7166711f10fec`.
An early candidate run caught duplicate disposal listeners in the test helper
for class materials shared by box/cylinder batches. Listener deduplication fixed
the instrumentation; the exact single-disposal assertions were retained and
borrowed-material/sibling checks were strengthened. The final bytes were then
rerun on BASE. Earlier attempts are retained under `final-green/attempt-*.log`.

The oracle is 27,533 bytes and is independent of the production generator.
Tests compare every emitted instance matrix, colour and cylinder taper with
analytic transforms from its literal D3 recipes. They check sf1–sf6 at 180°,
the asymmetric cooler face at 270° about the rectangle centre, all three shop
arrangements, IDs/coordinates/options, level inclusion, points, walls, solids,
floor canvas recipes, deep immutability and invalid inputs. The approved family
has empty seatGroups and seatList arrays at every level; no waiting chairs or
seat-group furniture were invented. Seat-height/flag transforms have zero
applicable rows in this family.

Independent traversal equals `counts = measure(root)` on every row. All static
kits fit 75% of ROOM_BUDGETS, leaving the required consumer headroom:

| Shop | Rows | Calls range | Triangles range |
| --- | ---: | ---: | ---: |
| tap_hoa | 16 | 8 | 1,024–3,988 |
| sap_cho | 16 | 5 | 554–794 |
| quan_ao | 16 | 6–9 | 448–1,576 |

All 48 measurements and actual matrices are saved in `final-green/counts.json`
and `final-green/matrices.json`. These are CPU geometry counts, with no GPU
timing, FPS, visual or Gate B/C claim.

**A2: reproducible pure data.** Both bounded commands were run against the
verified attachment:

```sh
"$TO" 60s node tools/v2/gen_shop_retail.mjs --source-dir "$INPUT/D3" --out "$OUT/regen1.js"
"$TO" 60s node tools/v2/gen_shop_retail.mjs --source-dir "$INPUT/D3" --out "$OUT/regen2.js"
```

Both outputs equal the checked-in data byte for byte: 32,315 bytes, SHA-256
`9ec60985eaeb7e95c6343338095bc30dae8d93be990d4f6ab068f8ce4b28675d`.
See `regeneration.json` and `regen1.log`/`regen2.log`. The module has no imports,
timestamps, host paths or SVG references. A fresh Node process imports it with
document/window absent. Actual dynamic imports prove the DTO equality, callable
exports, frozen type list/KIT_DATA/layouts and all 15 fixture recipes. Tests also
exercise deterministic synthetic input, ignored unrelated shops/recipes and
15 malformed-input cases plus invalid JSON, retaining a sentinel output or
leaving an absent output absent on failure.

Finishes preserve furniture rows with `flags.colour`; floor recipes are
`san_men_60 → ceramic`, `san_xi_mang → concrete`, `san_da_mai → terrazzo`.
No raw finish ID is passed as a colour. Original levels, part options, lights,
camera and hashes survive generation; output is never hand-edited.

**A3: ownership and cleanup.** Two kits concurrently borrow the same v1 port.
Disposing either twice removes it from its parent, clears its root, releases each
binding and owned input once, and leaves sibling matrices/counts/resources live.
All bindings release before resources; neither the port nor its converted
materials are disposed. Failing bind numbers 2/4/7 release previous bindings
before any owned geometry/material/texture, clear the partial root and rethrow
the original construction error. A throwing release still permits complete kit
resource cleanup and root.clear in finally; repeated dispose is inert. Invalid
ports/cellId use the existing shared errors. The lifecycle tests are in A1 and
their final green log; evidence remains entirely CPU-side.

**A4: selected regressions.** The native and attached primers have identical
SHA-256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`.
Selection is 57/1,261 files, `full=false`; the full suite was never run.
The first completed native-primer run recorded:

```text
TEST_SELECT pass=597 fail=20 files=57 ms=379192 skip=13
```

The completed attached-primer run against committed production code recorded:

```text
TEST_SELECT pass=597 fail=20 files=57 ms=867764 skip=13
```

All 20 failures match exact BASE again; no new retail failure was found.
The effective selector command is `node <primer> --base
0ed513bc29fc3bdec6c5f07badfd125d2079e228 --run --test-timeout 120000`.
Both completed runs use this bounded ownership supervisor:

```sh
TMPDIR="$OUT/tmp-postcommit" NX52_EVIDENCE_DIR="$OUT/selector-postcommit" \
  "$TO" 1800s node "$OUT/run_owned.mjs" "$PWD" \
  "$OUT/selector-postcommit/test_select.log" 1740 \
  "$INPUT/primer/test_select.mjs" --base 0ed513bc29fc3bdec6c5f07badfd125d2079e228 \
  --run --test-timeout 120000
```

The native-primer run substitutes the named host primer and `selector-final`
output directory. The supervisor records exact argv, results and owned-process
cleanup. An initial unbounded-per-test attempt was interrupted after the known
Mac /proc failure left a fixture alive; its log and verified cleanup remain in
`selector/attempt-1*`. In the committed-code run the same named assertion failed
before its dummy children stalled cleanup. Only those two verified dummy
processes were stopped; the test worker and selector continued. See
`selector-postcommit/unclosed-fixture-cleanup.json`. No tests were edited or
skipped to handle the inherited failure.

Every failure in both completed runs reproduces on exact BASE, classified **base/env** under
the Mac rule:

| Files | Identical BASE diagnostic |
| --- | --- |
| tests/e10_hermetic_census.test.mjs | Existing tests/npc5/nk1b.test.mjs host-path declaration |
| tests/sensitive_sites.test.mjs | Existing js/jobs4/port/crane.js SHA pin mismatch |
| tests/v2/g3a_isolation.test.mjs, g3c_isolation.test.mjs, nx21_port_isolation.test.mjs | NX21_CRANE_LAYOUT 390x844 predictor clipped; propagated control/proof failures |
| tests/v2/i1e_activation.test.mjs | ENOENT scandir /proc on Mac |
| tests/pages/build_pages.test.mjs, glb_parts.test.mjs | Existing source-context rejection lists; the fake dry-run test also receives the same refusal |

The BASE commands use the same named files with `--test-concurrency=1` and
`--test-timeout=120000`: five census/pin/port files, the single named I1e cleanup
test, and the four selected Pages policy files. Exact argv/results are in
`base-provenance.json` and `base-{inherited,env-i1e,pages}/test.log.ownership.json`.
Their logs preserve complete diagnostics. The tracked BASE diff was empty;
only copies of the new regression/oracle were added for its base red run.
The temporary BASE worktree was removed after evidence capture.

`selector-final/base-comparison.json` and
`selector-postcommit/base-comparison.json` each match all 19 explicit failure diagnostics,
preserving assertion names, pin hashes and complete error lists. Normalization
only removes repository/random export directory prefixes, stack lines and nested
timings. Node's 20th count is the failed NX21 parent of six matched child cases.
The new retail tests are green; these inherited failures are outside this job.

**A5: final review passed.** OUT/self_review.md maps A1–A5 to exact commands and
evidence. The final native brand command scanned 859 files with zero hits and
zero stale exceptions (`final-brands.json`). Both changed runtime files also
pass scanBrandText with the existing validated allowlist and the original-source
content guard (`changed-runtime-guards.json`). All 19 JS RegExp(m)
REQUIRES/Provides/ancestry checks pass (`contracts.json`); actual exports and
frozen DTO behavior pass the new tests. Four syntax checks, all 17 protected
anchor hashes, the archive/input hashes, byte-identical regeneration, 48 count
rows and the seven-path allowlist pass (`final-review.json`, `syntax.json`,
`final-diff-stat.txt`, `final-untracked.txt`). There are zero remaining owned
test processes and zero observed browser processes in both supervised completed
runs. Final report equality, branch/commit and clean worktree are recorded in
OUT/final-git.json. No own FAIL remains. The 20 selected base/env failures are
retained and handed off for the owner's Linux CI.

**Handoff.** NXLd imports `SHOP_KIT_DTO`, `SHOP_KIT_TYPES`, `KIT_DATA` and
`getShopKitLayout` from `js/shared/shop4_retail_data.js`. NXLe imports
`createShopKit` from `js/interior/shop4_retail.js`; pass shopType, level, tier
and optionally materialPort plus its required nonempty cellId. The returned root
is detached. Attach it to the consumer's scene and call dispose on replacement
or leave. `solids` are authored minimum-corner rectangles with centre yaw,
independent of mesh AABBs. Empty slots and exact interaction/queue points remain
in layout metadata. NXLe owns live routing, lights, actors, tools/diag.mjs and
every rendered/visual check. No push, deployment, release, browser or real GPU
run was performed for this deliverable.

**Append-ready knowledge note (KNOWLEDGE.md stays read-only):** NX52/NXLc adds
detached D3 retail kits for tap_hoa/sap_cho/quan_ao, L1–4/T0–3. Generate only
shop4_retail_data.js with gen_shop_retail.mjs from the verified D3 projection.
DTO v1 is deeply frozen and DOM-free; solids keep min corner and centre yaw.
The shared kit supplies tier rules/material-port ownership, while the retail
shell leaves the entire left entrance open. Shelf fronts rotate 180°, cooler
270° about centre; finish flags supply colour and recipe. All approved retail
seat lists are empty. Independent instance/count/lifecycle tests cover 48 rows
and fail by authored assertions on BASE. NXLe owns live routing and rendering.

STATUS: GO
