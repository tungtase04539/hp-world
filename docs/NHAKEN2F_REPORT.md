# NHAKEN2F — one fix round, native Mac

Verdict: **NO-GO**. The collision route, roof visibility, measured shadow-free palette and owner integration pins are fixed. Whole-scene calls, night contrast, the 16/20 photo score and the NX142 flame ledger still fail. Caps and ledger semantics are unchanged. This branch is a reviewable partial fix, not an integration approval.

Pinned BASE: `bade6919d85e62376f1846da2eb255bad2dedba0`. Own branch: `mac/NHAKEN2F`. Evidence E: `/Users/macstudio/hp-world-work/jobs-out/NHAKEN2F`.

## vướng gì

The requested `git merge --no-ff fix/NHAKEN2` returned Already up to date: that local ref points to unrelated TRJAMDEN merge `4c7460a29`. The actual Nhà Kèn commit is local `mac/NHAKEN2` (`b19b571438d95e4bf89240465d1b780fe44a181b`); it was merged with `--no-ff` into this job's branch, and all three content preconditions were then verified. `phaseD/jobs/NHAKEN2.md` and `APPROACH_NHAKEN2.md` are absent both from that commit and from the supplied attachments. The fix-round request, its review patch, inherited tests and `docs/NHAKEN2_REPORT.md` are the available contract. No network fetch was used to fill that gap.

All five attached originals N000/N001/N003/N005/N010 were inspected privately. No photograph/crop is a runtime asset or committed file. The route remains at LM.nhaken `[475,-153]`; `js/mapdata.js` is byte-identical to BASE. Activities tabs, chess Board host API v1 and the fishing/kite hold split have no edits.

Remaining blockers are measured deliverable failures, not a Mac slot wait or inherited test failures:

- NX142 all-opt-in modules + actual queued school flames: **300,625 / 300,000 T3** and **131,102 / 130,000 T1**, overruns **625 / 1,102** triangles. The unchanged BASE is green in that test on this Mac.
- Calls remain +1 to +5 in the six final matched poses. The exact table is below.
- Night rail/column fixed patches measure **1.504:1 T1 / 1.526:1 T3**, below 4.5:1. These night patches are disclosed projections, not a ray-certified night mask; the raw night image also visibly has inadequate rail/column separation.
- Four-score photo totals remain below 16/20. The native images are evidence of improvements, not accepted photo matching.

## tính gì

### K7: real full-world capsule route

Deleted only the reviewed `else addCollider(bcx, bcz, 5);` line outside the inherited legacy deletion. Kept `if (!isKen) heroBed(...)`, garden/fabric exclusion and every other world byte. `source-audit.json` proves the current world equals pinned BASE minus exactly the legacy pavilion block and that one line.

New `tests/nhaken2_world_traversal.test.mjs` constructs the actual full world, including fabric, parcels, gardens, landmark hook and collision wrappers. Its queried module URL bypasses the net loader's world stub; a type assertion rejects a stub. Canvas is a CPU shim and GLB loading stays offline; collision and support code are production code. It tests radius **0.35 m**, **0.25 m** spacing, all **55** samples from local -6.75 through centre to +6.75, both three-step supports and centre deck. Exact route displacement is **0 at T1 and T3**, also confirmed in full real-GPU world inventories. Plain and CLI-preloaded Node both pass.

The same new test with `TEST_TARGET_ROOT=E/base` fails both tiers at the actual route assertion: first sample displacement **1.682294080958 m**, not an import/loader error. `world-base-red.log` retains the complete failure. Full-world GPU BASE maximum displacement is **7.385742746219 m**; the inherited NHAKEN2 garden-blocked candidate was **3.479389307627 m**. Final is exactly zero. This new regression also requires all six step supports and the centre, so deleting collider geometry alone cannot fake a complete pavilion.

### Draw-call attribution before and after

`initial/native-attribute.json` records the inherited three buckets `kit:stucco`, `nhaken_floor`, `kit:tileVN`, actual per-object render callbacks and whole-frame renderer calls before the fix. Shafts, capitals and cream already share stucco; no separate column-bucket saving was assumed.

The removed BASE block was executed directly with real Three geometry: **1,008 triangles, 34 meshes** (`legacy-cost.json`). Its pre-freeze 34 meshes do not mean 34 saved scene calls: legacy untextured geometry merges into world cells. The initial trace loses one `mrg10_2,-1` call at T1, zero at T3, while the three separately mapped pavilion buckets each submit one call.

Final changes:

- Trim/shafts/rails use the existing flat world colour merge, retaining sharp geometry and no blurred stucco map on trim.
- One private atlas contains the original canvas mosaic plus neutral scalloped tile courses. Both full roof surfaces and floor share one material call; vertex paint supplies the terracotta. Raw floor UVs remain one continuous field, rescaled into the left atlas panel. This saves a separate roof call.
- Four palms still use the shared tree kit path; named tree-call trace delta is zero. No private palm mesh, new light or per-frame module work was introduced.
- Two lenses use the existing city `lampGlow` material and append their 16 triangles to an existing static globe geometry before normal world merging. Original target transform/triangles are preserved by a regression. This avoids a private lens material, but enlarges the existing bulb bound: T3 now admits `cb_garden_night_bulbs`, +1 call. T1 mapped merge/culling also changes. Sharing a material is not proof of zero scene-call cost.
- N001 has an additional net +3 submissions among otherwise unnamed Lambert/Basic scene objects. Their geometry/type/program records are retained; this extra admission was not falsely attributed to palms. Complete ownership of those three residual submissions remains unresolved.

Final whole-frame calls include post passes; only deterministic call counts are gates. These are p50 counts over the fixed capture window, with actual render submissions retained. Final BASE and candidate cameras are identical at all twelve tier/pose pairs (`calls-final.json`). Both use native Apple Metal, same seed/time/viewport/stream anchor.

| Tier | Pose | BASE calls | Final calls | Delta |
|---|---|---:|---:|---:|
| T1 | N000 | 388 | 390 | +2 |
| T1 | N010 | 409 | 411 | +2 |
| T1 | N001 | 315 | 320 | +5 |
| T1 | N003 | 433 | 435 | +2 |
| T1 | N005 | 408 | 410 | +2 |
| T1 | park-control | 401 | 402 | +1 |
| T3 | N000 | 323 | 325 | +2 |
| T3 | N010 | 334 | 336 | +2 |
| T3 | N001 | 266 | 271 | +5 |
| T3 | N003 | 340 | 342 | +2 |
| T3 | N005 | 340 | 342 | +2 |
| T3 | park-control | 328 | 330 | +2 |

**FAIL: every pose must have delta <= 0.** No timing acceptance or quiet-host claim is made. Initial calibration and final framing have separate camera files; no cross-camera A/B comparison is used in this final table.

### K3 roofs and palette

The tileVN tint-loss hypothesis was tested against the real kit material, census, vertex buffer and frames. `tileVN` has vertexColors and its neutral texture multiplies the paint; the `tint-unsupported` mapping enum is not evidence that the legacy shader discards paint. The dominant cream area was the underside seen under shallow roofs from a camera too close to the facade. Increasing paint alone cannot fix that silhouette.

Refit from N000/N010: lower roof rise **1.00 -> 1.60 m**, upper **1.42 -> 2.10 m**, visible drum remains **0.85 m**, upper/lower span remains **0.70**. Pitches measured against octagon apothems are **30.4155° lower / 27.2677° upper**. Upper peak is **9.56 m**, finial **9.92 m**, above-ground. N000/N010 camera distances refrozen to **20.5 / 28.5 m**, FOV55, eye1.65m; original too-close poses13.5/20.5 remain archived. Metric scale is still an estimate from photographs, not a site measurement.

Both roofs retain eight faces, raised cream hip ridges and full-surface 32-course atlas artwork at both tiers. One tapered smooth shaft replaces four almost coplanar T3 lathe bands. All eight shafts, capitals, T3 24 recessed vents (T1 eight), two openings, three risers each side and the mosaic remain.

T3 **2,702 -> 1,742 triangles**; T1 remains **1,262**. Builder calls3 including the lens geometry; actual scene calls are measured separately. `lm-final.json`: all-module **298,513 T3 / 129,978 T1**, within unchanged raw LM caps; HVT remains separate58,326 triangles/5calls. This checker does not include NX142's school flames, explaining why it is green while NX142 is correctly red.

`palette-proof.json` records three original photo patches per class, RGB/Lab calculation, every final sample's world/pixel position, first visible ray hit and matching vertex paint or cream atlas texel. Palette PNGs explicitly disable receiveShadow for the auxiliary sample only; the normal captures keep shadows. No exposure normalization is used. The first exploratory floor annotations landed on red cells and were rejected; final cream references are actual wedges at N005 (780,580), (780,660), (900,580), with original RGB retained. Acceptance limit stays median ΔE76 <=15.

| Tier | Class | Unoccluded samples | Median ΔE76 | Result |
|---|---|---:|---:|---|
| T1 | shafts | 6 | 5.752 | PASS |
| T1 | tiles | 6 | 3.248 | PASS |
| T1 | floorCream | 22 | 13.803 | PASS |
| T3 | shafts | 6 | 5.652 | PASS |
| T3 | tiles | 6 | 3.031 | PASS |
| T3 | floorCream | 30 | 13.028 | PASS |

The floor aggregate background albedo is slightly lifted `#9d9e92 -> #a5a69a`; cream is separately calibrated to the photographed cream wedges. The atlas has a floor-only night emissive mask. Day shadow-free colour passes do not certify brightness of the normally shadowed T3 floor.

### Night and four-score review

Two lamp shades/lenses and heads now visibly glow through the shared night material, with warm bloom in the actual night frame; no Light objects were added. Sampled lens RGB is **244/236/200 T1**, **252/250/237 T3**. Floor night mask is registered with the normal facade day/night updater. Rail frames were darkened, but the measured display contrast above remains a **FAIL**. Raising daytime separation alone did not solve the low-light contrast requirement.

Final source images: E/final-source/final-T{1,3}-N000.png, -N010.png, -N005.png, -night.png. These are native headless Chrome/ANGLE Metal through `tools/qa/gpulock.mjs`; actual tier/GPU, launch args and source hashes are in `final-source/native-final.json`. BASEs for calls are the matching E/frozen/native-captures.json runs. No SwiftShader/D3D11 is used for these claims. Existing selector browser tests retain their own headless functional settings and are not GPU acceptance evidence.

Manual rubric, four scores each /5: proportions / detail / palette / setting-or-floor. Every dimension >=3 and total>=16 are required. Scores were not raised to force a pass:

| View | T1 | T3 | Visible remaining mismatch |
|---|---|---|---|
| N000 | 3/3/4/3 = 13 | 3/4/4/3 = 14 | Broad underside, upper tile band still too shallow in projection, simplified brackets and lower framing; sparse context vs photograph. |
| N010 | 3/3/4/3 = 13 | 3/4/4/3 = 14 | Park axis, paved/grass proportion and monument size in frame still differ. |
| N005 | 4/4/3/4 = 15 | 4/4/3/4 = 15 | Weave/ring retained, but medallion shape and normal shadowed T3 brightness differ. |
| night | 3/3/2/3 = 11 | 3/4/2/3 = 12 | Lamps glow; rail/shaft and floor remain insufficiently readable. No night reference photo was supplied. |

All these score gates **FAIL**. Main T3 still has soft shadow filtering around otherwise sharp flat trim; removal of trim texture blur is not a claim that no shadow softness remains.

Capture diagnostic counts (console includes inherited missing local assets): `[{"kind": "base", "tier": 1, "errors": 15, "failedResponses": 20}, {"kind": "base", "tier": 3, "errors": 15, "failedResponses": 20}, {"kind": "final", "tier": 1, "errors": 15, "failedResponses": 20}, {"kind": "final", "tier": 3, "errors": 15, "failedResponses": 20}]`. Shader/page exception count is zero in final runs; missing-resource console errors are disclosed rather than called zero boot errors.

## cần quyết gì: phân bổ trần LM cho nhaken

**No allocation rule was invented.** `LM_TOTAL_BUDGETS` stays exactly `{3:300000,1:130000}`; every old per-module ceiling is unchanged. NX142's measured old rows now explicitly include the task's nhaken allocation `{3:6000,1:2200,calls:6}`, and raw measured total pins are refreshed. Its existing `total + flames <= cap` assertion is intact and still fails both tiers.

| Ledger | T3 | T1 |
|---|---:|---:|
| BASE raw modules | 296,771 | 128,716 |
| Existing school flames | 2,112 | 1,124 |
| BASE headroom | 1,117 | 160 |
| Inherited nhaken | 2,702 | 1,262 |
| Final nhaken | 1,742 | 1,262 |
| Final raw modules + flames | 300,625 | 131,102 |
| Residual overrun | **625** | **1,102** |

The deleted pavilion's **1,008 triangles** are a world cost measurement, not a credit authorized by the LM ledger. Even hypothetical subtraction would leave T1 **94 triangles** over; it is not implemented. Installed palms add a separately measured 2,664 T3 /1,376 T1 vegetation triangles from the inherited kit, likewise not silently removed from any measured scene count.

Owner/orchestrator must choose an explicit allocation or authorized reduction elsewhere before CVHKHU/HOANBIEN can rely on remaining headroom. This job does not consume their reserved capacity by weakening the cap. With NX142 red, the request explicitly requires **STATUS: NO-GO**. Scene calls/night/photo matching also need further work; approval of an allocation alone would not clear those gates.

## Test oracles updated

Authority for each exception: this fix-round task7 explicitly authorizes nhaken-only owner pins; task1 authorizes exactly the garden collider deletion; task3 explicitly requires the honest measured NX142 ledger without relaxed caps; task4 authorizes a new roof freeze. The host TEST ORACLES rule allows the minimal old-behaviour assertion changes. No unrelated test was deleted or weakened.

- `tests/a11_lm_budget.test.mjs:16`: module membership +`nhaken`; `:56`: Ga's second nearest `svd_lachtray -> nhaken`, inherited from the required module merge. Distance proof is in the original NHAKEN2 report; no limit changed.
- `tests/lm/m2l5_ben_nghieng.test.mjs:14`: registry SHA `09fa3271ebace8fe963f017cebdf04f141168a8e3f3e5019ac816e5b805c8304 -> d6a3ca0ea65dc56afd5d1ac64c2b4cc3fe0c4f6f4bea14d7a49ffb725f63c05c`; `:15`: index SHA `79e8955acd215a2272abc56ea7d8d4e248a2b235c7065f8ef58dca9fd2605896 -> 43daecec4b7a21e32f0ccc1c119415f8d330d2abca5e6d2b53525e13087e80f8`; `:17`: append only `[nhaken,nhaken.js]` to default/all/dummy lists, before the dummy override in that mode.
- `tests/lm/nx123_rap78.test.mjs:35`: end anchor `// Nhà Kèn — -> // Cung Văn hóa Thanh Niên`. The intervening pavilion block was deleted as required; the actual Rạp bytes and `7d351cbd...` SHA are unchanged. Both tier checks pass.
- `tests/nx142_lm_budget.test.mjs:17`: add only nhaken hard row6000/2200/6; `:77`: clarify row assertion message; `:90`: measured raw totals `296771/128716 -> 298513/129978`. The cap assertion at `:91` and the cap identity at `:92` remain intact and red/unchanged respectively.
- `tests/opsq_square_ground.test.mjs:100`: current source composite SHA `4ebcc8314a8959c960e6ca6a6d1ff4178801e694feb6df700f0dcb8fc9fc2441 -> d00e5683d304a5e999e435fdc90a5388215090f066bceba3e519eabba388a78c`. Old capture provenance `d16ea80e...` and all C1–C8 assertions are unchanged. World proof shows only the required two Nhà Kèn removals.
- `tests/lm/nx142_wave3_register.test.mjs:235,242`: append only nhaken to the strict registration/default membership expectations; `:393`: include nhaken in the complete opt-in capture list; `:419`: inventory count increases by exactly one. OLD/KEYS, activation guards, five opt-in producers and every cap remain unchanged. Plain and preloaded file runs both pass **24/24**. This last list-only pin was found by the earlier selection and edited/committed as `ac4d70698` while the final selector was still in root/net, before its first execution in the other group. `late-owner-pin.json` records old/new hashes, unchanged selection membership and that the other group had not started. No runtime/import edge changed and no third selection was launched. The final selected other group passes **1,347/0**, including this file.
- `tools/qa/i1_offgraph.mjs:33,34`: the same index/registry SHA changes above; `:38`: append only nhaken to the finite LM import targets. Checker/guard logic is unchanged. NQ13 and CIFIX76 consumers pass without edits.
- Own `tests/nhaken2_geometry.test.mjs` roof heights/finial/UV and bucket assertions are updated to actual refit/atlas dimensions; all face validity, four tiers, supports, sixteen tips, recess, per-module/global raw caps and cache identity assertions remain. Own integration test `:29,37` permits exactly the reviewed world line and nhaken-only publication hook, while still hashing all protected bytes. Its declared Git input now uses `gitHas`, requires the pinned blob and never skips a missing baseline.

`pin-edits.json` preserves complete before/after source for the five outside-module pin files. XB9 mapping adds only module age0.5 and the raw atlas/night-lens exclusions. No protected text classifier/build tool was modified.

## Tests and selector

- `node tools/lm_check.mjs --json E/lm-final.json`: PASS both tiers, all modules, unchanged caps.
- Final paint/source focused tests: plain 20/20; registered focused tests including XB9: 22/22. The final selector also ran the frozen Nhà Kèn tests with register without failures. Integration+E10/CIFIX73 after declared Git input: 21/21. New full-world test independently passes plain and preloaded Node and fails pinned BASE at collision assertions.
- M2L5/NX123/NQ13/OPSQ/CIFIX76 + NX142 focused run: **47 pass /2 fail**, exactly NX142's two cap assertions. Original BASE NX142: **2/2 pass**. This is a real candidate regression, not base/env.
- A10 helper vertex snapshot fails identically on pinned BASE (ARM raw float hash); base-a10.log retains it. No cap or geometry golden was changed to suppress that inherited failure.
- `ci_brand_grep`: exit0, content0hits; inherited encoded-literal diagnostics are unchanged.

The earlier affected selection completed with `TEST_SELECT pass=9074 fail=54 files=817 ms=4217980 skip=41`, exit1. INFO: changed25, selected818/1811, full=no; one Darwin quarantine file is excluded from files817. It started before the last paint/environment fixes and still includes the stale activation pins; it is historical evidence, not the authoritative final run. The one permitted final selector rerun uses the pinned base and the external selector with the same14400-second deadline. Final INFO: changed27, selected819/1811, full=no; it waited638021ms for a Mac-wide slot, then ran normally. The activation-only late pin exception and its exact execution timing are disclosed above. Existing selected browser tests run headless. No full suite was run. `SELECTOR_FULL_SKIPPED`: not applicable (full=no).

The final root/net group has 2,417pass /13fail /18skip (one TODO); two failures are the real NX142 cap assertions and the other eleven match pinned BASE checks. Final V2 has 2,751pass /15fail /2skip; all fifteen names match actual pinned BASE reproductions (`base-v2-comparison.json`). Final Pages has519pass /4fail, with the same source-validation/missing sampler-budget ship edge on BASE; its fake-wrangler dry-run test also fails the same build refusal on BASE. Only its committed stub runs, with no Cloudflare account or real wrangler. Final other has1,347pass /0fail /15skip. The earlier NX265 twenty-second child timeout is retained; the final selection and both focused BASE/candidate controls pass it without changing a limit.

Confirmed BASE evidence: `base-a10.log` (ARM helper hashes), `base-root-known.log` (XB5bSL stale dispatch tape), `base-root-other.log` (missing hero audit, missing NX86 host fixtures, ridge hash), `base-nx188-0.log` (owned-process sampling assertion; the whole BASE file also has a retained passing run), `base-world-cache.log` (same horizon PNG404s), `base-v2-known.log` and `base-i1e-cleanup.log`, `base-pages.log`, `base-pages-guard.log`, and `base-server-known.log` (/work, /proc and NX140 replay/RSS). Identical BASE failures are inherited/base-env and are not the reason for this deliverable's NO-GO. Original BASE NX142 is green; its candidate cap failures remain explicitly ours.

Final command and result (exit **1**):

```text
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base bade6919d85e62376f1846da2eb255bad2dedba0 --run
TEST_SELECT_INFO base=bade6919d85e62376f1846da2eb255bad2dedba0 changed=27 selected=819/1811 full=no graph_ms=741 parsed=5221 reparsed=4
TEST_SELECT pass=9093 fail=36 files=818 ms=3945281 skip=41
```

The final server group completed with **2,059 pass /4 fail /5 skip**. All four failures match retained BASE controls. Overall, **2 candidate regressions** are the unchanged NX142 cap assertions; **34 failures reproduce on BASE**, across the remaining 18 failed files. Final failure inventory and per-group summaries are in `final-selection-result.json`; every failure occurrence has a BASE log or explicit candidate classification in `final-failure-comparison.json`. The sole Darwin quarantine is included in the selector skip count. Both allowed selections completed; no further selector or full suite was run.

## Incidental

None as of source freeze. No census/count fixture was edited. The KNOWLEDGE append records the full-world stub bypass, real removed cost and unchanged ledger problem.

## Evidence, cleanup and commit

Final GPU source hashes and native launch identity: E/final-source/native-final.json. Matched BASEs: E/frozen/native-captures.json. Palette math/rejected annotations/final patches: E/measure_palette.py and palette-proof.json. Actual calls: calls-final.json; raw per-object traces in each native JSON. Baseline/replacement collision evidence: world-base-red.log, world-final.log, world-preload.log, new-tests-preload.log. `source-audit.json` records freshly verified runtime/capture hashes, the committed integration-test declaration hash, the late activation pin, and protected world/mapdata checks. `final-failure-comparison.json` maps every final failure occurrence to the actual retained BASE control log or to the two candidate NX142 assertions. Raw failed attempts remain separately labelled and do not substitute for final evidence.

The existing I1e /proc fixture left its own live detached children after its recorded assertion failure. Only those six fixture PIDs (two earlier selection, two BASE control, two final selection) were SIGTERMed, descendants first, after immediate verification of live ancestry to this session’s specific launch and cwd inside WT/E; PID generation checks were retained. See `owned-i1e-fixture-cleanup.json`, `base-i1e-owned-cleanup.json`, and `final-owned-i1e-fixture-cleanup.json`. The final watcher initially refused a trailing-whitespace mismatch in ps lstart; it signalled nothing until normalization and a fresh complete check. No test assertion was removed or changed by this operational cleanup, and both fixture failures remain red.

Only this worktree, named attached input files (read-only), and this E directory were used. No push/deploy/release/install/external network fetch, credential/auth-home read, sudo, child agent, port reclamation, foreign-file deletion or foreign-process signal. Each server uses port0 and each browser holds the repository gpulock; drivers close their browsers/servers in finally. Removed31 own BMP intermediates totaling178,561,674bytes after reproducing the final palette math from the read-only JPGs and retained PNGs; original PNG/JSON/log evidence remains. The palette script recreates intermediates only under E when rerun. The own detached E/base control worktree was removed after all BASE probes completed; only its two dependency symlinks were unlinked, leaving their preinstalled dependency targets untouched (`base-worktree-cleanup.json`). Runtime code is committed as `dac183dc3`, the activation-only pin as `ac4d70698`; the final report copy in docs and E has identical bytes.

STATUS: NO-GO: NX142 overrun T3=625/T1=1102; scene calls +1..+5, night contrast and photo scores below acceptance.
