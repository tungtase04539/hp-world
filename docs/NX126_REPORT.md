# NX126 / NYAe — BV Hữu nghị Việt Tiệp

This is an unregistered hospital builder for NYAf/NX142. CPU regression checks pass; GPU acceptance is incomplete. Do not treat this report as production registration or a release approval.

## Provenance and scope

- Saved BASE and BASESEL: `f0b783f9f1ffa8f29c1b857afc9bf9367a7f6bfa`, branch `mac/NYAe`. The stale local `noibo` ref was never used for comparison.
- Input archive SHA-256: `676edd9a5a264ebcaf6aa675d138f721718e044df7d3b2f207df8620fabfbfc0`. Its member list was checked before extracting only `NYAe-in.tar` into the job evidence directory. A1 inputs and all 18 source requirements passed. The attachment's historical inspected SHA is `ad37da55eb9216e1214e1d3bed643e2f106bee81`; it does not replace BASE.
- Hospital source anchors: `  // ===== BỆNH VIỆN HỮU NGHỊ VIỆT TIỆP (` through the next `  // Trung tâm Triển lãm & Mỹ thuật (`. Normalize CRLF/CR to LF only, preserving all other bytes. SHA-256: `206c413ba22e05840ff05629c1f70cf16a7c5a93a43c18b9e742f1f9803209cb`.
- Guidance read: `CLAUDE.md` and relevant `KNOWLEDGE.md` coordinate, LMPROC, hospital-versus-Cung-Văn-hóa, street-fitting, and GPU evidence sections. Handbook additions are recorded below because KNOWLEDGE is read-only for this job.
- Evidence root: `/Users/macstudio/hp-world-work/jobs-out/NYAe/`. The mandatory remote status copy is `NYAe_REPORT.md` there.

## Immutable base measurements

`gpu/base-T3.json` and `gpu/base-T1.json` were captured before creating `js/lm/bvviettiep.js`. The evidence-only main route requires exactly `world.freezeStatic(!WEAK_GPU);` and throws if it is absent. Additional world route instrumentation snapshots the hospital's gate circles, retained car/tree circles, parts and boundary without changing the production files. Node's world stub was never used as a legacy measurement.

| Tier | Blocks | Wall m | Planter m | Building tris | Extra tris | Ceiling | Calls including far | Trees | Cars |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| T3 | 25 | 245.4 | 156.2 | 377 | 4,652 | 5,029 | 11 | 67 | 40 |
| T1 | 25 | 245.4 | 156.2 | 377 | 4,652 | 5,029 | 11 | 67 | 40 |

Both tiers measured gates `main (-989.6,547.7,d=.02)`, `lot (-1009.3,428.6,d=.31)`, `south (-1027.3,637.4,d=.04)` and main-beam ends `[-4.35,4.8]`. There are ten exact superseded gate/noticeboard circles and 147 retained car/tree circles. Full precision circles are in the test and suppression function, not inferred from rounded gate positions.

Legacy mesh inventory, identical at both tiers: six `lm_bvviettiep` buffers of 216/61/44/8/16/32 triangles; `lm_bvviettiep_far` 117; wall 1,860; rail 16; sign 8; hedge 2,768. Each is one call. The extra far copy is included in the measured call inventory; the required triangle ceiling is the measured `trisBlocks + trisExtra`, without adding that duplicate roof copy.

## Builder and handoff

- Uses OSM `LM_POLY`, all 25 `LM_PARTS`, and the north `LM_LOTS.bvviettiep` parking polygon read-only. The separate `viettiep` cultural-palace key is untouched. Existing provisional floor counts and 3.6/4.2 m storeys are retained; no new height claim is made.
- Local clipping retains the base's 10 m cap, 0.25 m inward probes, intersection recipe, 60% part-area safeguard and per-way `facadeLine(r)`. Compound clipping excludes internal alleys from the main-street setback predicate. Gate projection and the main gate's narrow-pier/wall-support distinction remain intact. It never calls `k.offStreet`.
- Precomputes 420,904 finite road queries, independent of all returned values. Exact base clipping probes are retained; the later fence/pier occupancy checks use a fixed half-metre field. Measured wall difference is -0.5 m (-0.204%); planter length and rounded gate/beam measurements are unchanged. This sizeable query payload is disclosed for NYAf's actual worker/cache and boot-budget review.
- The owned test checks the shipped metadata method-stubbing convention, the first missing-key pass, precisely one retry, and equality with fallback using actual generated road metadata. It also changes every returned road value to verify the query set remains fixed. Null roads build without throwing and return `roadData:'absent'`; they are not accepted as real-road gate proof.
- A permanent core carries the walls and the only roofs. Near-band fences, rails, signs and segmented hedges use `nearR=400`. There is no far=true packet, duplicate near roof, module updater or scene mutation. The existing facade-material queue supplies the existing day/night behavior.
- Build info is serializable and includes part IDs/heights/rings, boundary, three full gate frames, wall/planter lengths, triangle counts, road status/counts and explicit retained-producer inventory. Budget counts also work during the worker's geometry-free metadata pass.
- Suppression is an early `installPlan` recipe: exact six names `lm_bvviettiep`, `_far`, `_wall`, `_rail`, `_sign`, `_hedge`; `masses:'all'`; complete exact-name groups predicate; all ten measured superseded circles. Its predicate rejects `lmp_*` and unrelated objects. No late-finalizer suppression or production registration was added.
- Keep `world.bvvtLotCars`, the 40 existing cars, all 67 already queued trees, and their 147 circles. The module queues zero cars and zero plants. NYAf still must prove final replacement/suppression in the registered runtime.

| Tier | New tris, both bands | Calls, both bands | Vertices | Outside site +15 m | Wall m | Planter m |
|---|---:|---:|---:|---:|---:|---:|
| T3 | 2,851 | 6 | 5,777 | 0 | 244.9 | 156.2 |
| T1 | 2,481 | 6 | 5,037 | 0 | 244.9 | 156.2 |

Deterministic two-build hashes: T3 `51e9b52c99d933bfc484db0b849f5dabe1acef81a95158b49b81400da6bed145`; T1 `751330d14b77a7c96ff84d79168aaa774839c3f6d94c06207b10f05cb6787c1d`. Geometry is finite, normals are unit length, all three openings have a clear three-metre central lane, and the test rejects shared core/near triangles.

XB9 handoff: custom buckets `bvviettiep:facade` and `bvviettiep:oldFacade` need the existing `uv-authored` exclusion enum; `bvviettiep:sign` needs `sign`. Kit `flat` and `cutout` already have shared exclusions. NYAf owns the module age record (`provisional:true,value:0.5`), mapping additions, registry, per-module/total budgets and registered worker/cache proof. No mapping/registry file was edited here.

## Validation and limits

- A2 before production edits: 1 pass, 2 failures, at fresh HP_TIER=3/1 imports of the absent builder. The explicit TAP companion log is `A2-red-explicit-tap.log`; the exact requested command is retained in `A2-red.tap`. This is the permitted NX126 absent-module behavioral red, not an environment setup failure.
- A2 candidate: final exact command 3/3 pass, zero skips (`A2-green-final.log`, `A2-green-final.tap`); fresh tier records in `tier-3.log`, `tier-1.log`. The complete final regression also ran on pinned-base production with only the test overlaid: source pin passes, both builder imports fail (`A2-final-regression-on-base.tap`). The initial metadata-counter failure was corrected rather than weakening its assertion. An initial overlay-copy setup failure is preserved separately and is not used as the behavioral red. The repository gitHas helper declares immutable-base availability without skipping; all geometry assertions and measured literals remain in the owned test.
- `tools/waterbfs.mjs`: all five destinations reachable. `tools/lm_check.mjs`: existing registered modules T3 273,296/300,000 and T1 118,327/130,000 pass; this tool does not include the deliberately unregistered new module. Its owned test supplies the new module's independent ceilings.
- A4: both byte-identical attached/native selector sources planned `full=false`, 71/1315 files. The exact attached run stalled on the existing I1e `/proc` failure and was stopped; the native rerun used the built-in selector option `--test-timeout 120000`. Literal result: `TEST_SELECT pass=728 fail=19 files=71 ms=917346 skip=11`. `A4-primer-bounded.log`, `selector-identities.json`. No full suite was run. The I1e file continued emitting `/proc` exceptions beyond its time bound; only the generation-checked owned failed worker and descendants were stopped, with the intervention recorded. Final cleanup identified 12 deliberately spawned loop processes by exact fixture code, exact NYAe cwd and process-start identity; unrelated processes were ignored.
- Base/env comparison: all 19 selected failure names reproduce on `f0b783f9...`. Existing E10 flags `tests/npc5/nk1b.test.mjs`; five NX87 cases fail on absent libc `prctl`; I1e fails on `/proc`; two NX07 and four NX75 cases reproduce; the three Pages/GLB and three NX83 cases reproduce as well, including the 120 s NX83 timeout. Raw named logs are retained. A separate sparse source checkout stalled in some Pages cases; final Pages/GLB and NX83 interruption comparisons therefore ran at the original worktree with clean pinned HEAD and the three owned additions temporarily backed up. `in-place-base-identity.json` and `candidate-restored.json` prove the clean base and byte-identical restore. `base-inplace-pages.tap`, `base-inplace-glb.tap`, `base-inplace-nx83-last.tap` complete the comparison. These inherited failures are not the NO-GO reason.
- A5 source Provides, exact three-file scope and changed-file brand checks pass. Final gate, whitespace/stat and artifact identity records are retained in `A5-final.log`, `diff-stat.txt` and `evidence-sha256.json`. Source requirements passed on BASE; negative new-file gates were not applied to the candidate.

A3 native GPU attempt 1 and attempt 2 failed to acquire a lease because all three Apple GPU slots were busy; neither launched a browser. Attempt 3 acquired the lease and opened the one permitted browser. Base T3 and T1 both reported `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)` on native macOS arm64 / Node v24.22.2. The same page/context produced 32 base screenshots: near/far, 390/410 m transition, three gates and north parking, each at 10:00/21:00 and both tiers. Camera/player distance was moved together for the real culling threshold.

The bounded A3 command subsequently returned exit 124 while waiting for candidate readiness. No candidate screenshots, transition visibility proof, sign-legibility certification or complete original-tool sequence was obtained. Its CDP endpoint was closed when checked. The last event file mtime is 10:56:55 UTC; the exact cancellation source beyond exit 124 is not established. A separately attempted original base diag, intended to borrow the same browser, still entered the native GPU acquisition path and failed with all slots busy. The adapter was therefore not proven under the native preload. No second browser was opened by this job to recover acceptance, and no original diag/tour pass is claimed. The inspected legacy main-gate shot has readable lettering and a remaining coach bubble; it is not candidate visual approval. Base resource logs also contain existing missing actor/asset 404s; they are disclosed, not counted as evidence of a new hospital defect.

The owned `--gpu` entry and evidence loader code remain a reviewable implementation, not a passed acceptance runner. Base shots alone cannot certify the replacement's visual quality. This incomplete new acceptance, rather than any selected base/env failure, is the NO-GO reason.

## Commands, owner questions and append-ready lessons

All required commands use the attached `deadline.mjs`; raw A1/A2/A3/A4/A5 logs and plans are in the evidence root. `commands.md`, `self_review.md` and `evidence-sha256.json` record the final command inventory, item-by-item review and evidence hashes. No push, deploy, release, package install, asset download or generated data change was performed.

Open for the next authorized run: obtain a complete native before/after session using a launcher adapter that is verified to survive the Mac compatibility preload; inspect actual sign text, all gates, parking and roof transitions; run original diag/tour in that shared lifetime. The 420,904-query metadata payload should be measured by NYAf with real registration/cache/total budgets. Neither question licenses changing another owner's files here.

Operational scope note: the initial filename-only discovery mistakenly included sibling macq worktree paths. No sibling file contents were opened; subsequent file reads were restricted to the own worktree and named inputs/results/tools. This is recorded as a self-review scope failure rather than an all-clean operational claim.

Append-ready handbook lessons:

1. A Node import of world.js under tests/net/register is a stub, not an inline-world measurement. Pin the hospital source by textual anchors and capture the real pre-freeze world before implementing the replacement.
2. This hospital's compound setback uses main streets only, while part clipping includes internal roads. Collapsing those predicates moves the gate into the guardhouse. The worker offStreet adapter does not supply this target's clipping.
3. Missing-key metadata must enumerate a finite, value-independent road sample set before building. Layout/budget info must not depend on Builder.tris when the metadata pass deliberately suppresses tessellation.
4. A permanent core plus the supported near band survives beyond 400 m without far packet metadata. Count both bands and compare against the actually removed legacy scope, including the old far mesh in the call inventory.
5. A queued GPU lease failure consumes no browser lifetime. A successful base capture followed by a stopped browser cannot be repaired by silently opening a second one or by fabricating candidate fixtures; retain the unfinished acceptance and report NO-GO.

STATUS: NO-GO: native GPU before/after acceptance and original diag/tour sequence incomplete.
