# NX126 / NYAeF — BV Hữu nghị Việt Tiệp review fixes

The candidate boots and renders through the real landmark worker on native Apple/Metal. Production registration remains with NYAf/NX142. This report supersedes NYAe's incomplete GPU acceptance.

## Scope and provenance

- Pinned comparison base: `4a6cec43d890fe674ea30510b17592288dd67927`. The stale local `noibo` ref was never used as a comparison target.
- The required first command, `git merge --no-ff fix/NYAe`, failed because that ref is absent. The equivalent local source is `mac/NYAe`, commit `e47dd2d37e8ffef692acbdffd6211e8f0439bd55`, containing exactly the three authorized additions. It was merged without fast-forward as `807d1d73` on `mac/NYAeF`.
- Write set: `js/lm/bvviettiep.js`, `tests/lm/nx126_bvviettiep.test.mjs`, and `docs/NX126_REPORT.md`. Registry, TARGETS, A11, XB9, generated inputs, and the legacy world remain unchanged in production.
- Read `CLAUDE.md` and relevant coordinate, procedural landmark, hospital, street-fitting, testing, and GPU sections of `KNOWLEDGE.md`. Handbook lessons appear below because KNOWLEDGE is outside the write set.
- `MAC_ATTACH` is empty; `NYAe.md` and `APPROACH_NYA.md` are absent from the supplied worktree. No claim is made to have read those missing inputs or rerun unavailable attachment gates. This round follows the explicit review requirements and imported implementation/report.
- Evidence root: `/Users/macstudio/hp-world-work/jobs-out/NYAeF/`. This external report is also copied to the owned repository report.

## Confirmed boot blockers

The first real browser run used only the disposable registry line. The worker initialized successfully, but re-awaiting `main.js` exposed `TypeError: Cannot read properties of undefined (reading 'key')` at `js/lm/index.js:219`: the matching TARGETS entry is absent. See `initial-diagnosis.json`. The disposable registration therefore supplies both records; neither is committed. NYAf must supply both when registering the module.

With that target scaffold, the imported module returned **420,904 queries**, with **19,881,531 bytes** of query-array JSON. The main-thread scheduler had resolved only 23,752 / 47,938 / 71,609 after approximately 5 / 10 / 15 seconds, with no `__hp` and no second plan request. This directly confirms the road-resolution wait. The scheduler handles multiple yields per slice; the problem is the enormous step count, rather than literally one slice per query. `query-diagnosis.jsonl` preserves the trace. The same browser's `only:ga` control booted in 6,159 ms (`control-ga.json`).

## Implementation and geometry

Only points actually used by clipping, fences and piers are now tested against nearby generated `ROADS_DT` segments. The local point-to-road predicate uses each way's actual road-plus-sidewalk width through `facadeLine(way)`. It makes **zero `k.roadAt` calls**, sends no road-query message, and needs no metadata retry. It never calls `k.offStreet` and creates no bounding-box raster.

Clipping retains its 10 m cap and uses 0.5 m inward steps. The midpoint of the final half-metre crossing bracket has at most 0.25 m uncertainty, covered by the existing 0.3 / 0.4 m placement margins. Fence/pier occupancy retains half-metre rounding. Invalid/non-finite or overlong boundaries, absent/excessive nearby road data, out-of-bounds probes, and more than 32,768 local probes throw explicit errors. Both tiers use 10,663 local probes.

The owned regression checks all 25 part IDs and provisional heights, finite geometry, unit normals, containment, deterministic repeated builds, matching metadata/fallback solids and colliders, and permanent core roofs without duplicate near triangles. All three gates retain a clear 3 m central lane with 0.45 m clearance. Rounded gate anchors and beam ends `[-4.35,4.8]` match the legacy measurements. Registered boot removes 11 legacy meshes and 10 superseded circles, replaces the old masses/solids, and retains all 40 cars. The unchanged legacy producer retains its trees; the module queues no new cars or trees.

| Measurement | Legacy | Candidate T3 | Candidate T1 |
|---|---:|---:|---:|
| Blocks | 25 | 25 | 25 |
| Wall length | 245.4 m | 244.6 m | 244.6 m |
| Planter length | 156.2 m | 156.2 m | 156.2 m |
| Triangles, both bands | 5,029 ceiling | 2,841 | 2,471 |
| Calls, including legacy far copy | 11 | 6 | 6 |

Wall difference is −0.8 m / −0.326%, within 2%. The legacy column uses the imported real-browser NYAe measurements and the review's stipulated 245.4 m reference. The immutable legacy hospital source block hashes to `206c413ba22e05840ff05629c1f70cf16a7c5a93a43c18b9e742f1f9803209cb` on both the pinned base and candidate.

## Real worker and fallback measurements

These are observed durations, not an FPS benchmark or statistical performance certification. Worker rows use the full registered module list. Fallback rows explicitly deny only the landmark worker and use the actual fallback. Every row reports native `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`.

| Measurement | T3 | T1 |
|---|---:|---:|
| Host road queries / retry messages | 0 / 0 | 0 / 0 |
| Worker plan reply, UTF-8 JSON | 10,847 B | 10,847 B |
| Plan request → reply | 15.4 ms | 15.5 ms |
| Worker geometry build | 14.9 ms | 15.4 ms |
| Geometry/pixel ArrayBuffers transferred | 1,893,138 B | 776,886 B |
| Build reply represented as UTF-8 JSON | 21,189,034 B | 7,467,518 B |
| Worker request → published geometry, including idle/observer time | 99.2 ms | 51.9 ms |
| Main-thread plan installation | 3.1 ms | 3.1 ms |
| Main-thread fallback build and flush | 14.9 ms | 15.2 ms |
| Fallback installation + publication | 3.1 ms | 3.3 ms |
| Registered boot + hospital publication | 11,985 ms | 9,340 ms |
| Fallback boot + hospital publication | 7,086 ms | 6,613 ms |

JSON build representations expand typed arrays into numeric properties; those figures are **not** structured-clone wire sizes. Transfer-byte figures count unique geometry and pixel ArrayBuffers; ImageBitmaps are additionally transferred by ownership. Query-array and plan-reply JSON bytes are direct measurements of their actual objects. Fallback sends no worker messages. Former main-thread road-resolution work is eliminated; even the fallback build/install/publish totals are only 18.0 / 18.5 ms. Raw records: `a3/browser-summary.json`.

## Real GPU acceptance

The single retained native browser was launched under `timeout 7200 node tools/qa/gpulock.mjs run --timeout-sec 7000 -- node /Users/macstudio/hp-world-work/jobs-out/NYAeF/session.mjs`. The owned harness borrowed it with:

```sh
timeout 900 node tests/lm/nx126_bvviettiep.test.mjs --gpu --cdp http://127.0.0.1:19337 --out /Users/macstudio/hp-world-work/jobs-out/NYAeF/a3
```

Eight retained PNGs were inspected: T3 and T1 at 390 / 410 m; PC main gate at 10:00; south gate; parking gate plus north car park; and the T1 390×844 DPR3 phone main-gate view at 21:00. Culling distances use the near band's actual frame, rather than the different site OBB center. All three near meshes are visible at 390 m and hidden at 410 m; core roofs stay visible. The main-gate text is readable in PC day and phone night views, with lit windows at night. The actual portrait-dismiss control was used. This is Mac browser phone emulation, not a physical-phone memory/performance test.

After the GPU capture, the selected translation inventory found four literals in the imported module. The final code uses the reviewed proper name with uppercase presentation and ASCII diagnostics. `a3/render-equivalence.json` proves that these are the only production-source differences from the captured version and that the exact sign text and all geometry/drawing instructions are unchanged. The owned test checks the actual canvas text, and the final native registered smoke passes independently.

Camera/portrait QA setup retries replaced the same retained files within this browser lifetime. Candidate geometry was built through registration, not injected directly into the scene. Real `__hp` and `[lmproc] bvviettiep` publication were required on every measured boot. Candidate boots have zero page errors.

Original `tools/diag.mjs`, `tools/tour.mjs`, and `tools/waterbfs.mjs` all exit **0**. A synchronous Node hook adapts launcher transport to borrow the live registered page. Tour's 27 screenshot callbacks record pose/visibility diagnostics without taking extra screenshots; the eight retained images are the explicit acceptance matrix. Tool sources remain unchanged. Asset blobs are served read-only at their existing pin from the local Git object database, with no downloads or substitutes. Five optional horizon-tile URLs returned 404 without preventing rendering or the tool sequence. An existing coach hint is visible above the scene in some shots and does not cover the hospital sign.

## Tests and pinned-base comparison

- Final owned file: **5 pass, 0 fail, 0 skip**, including real registered-worker boot within 60 seconds (`owned-final.tap`).
- New regression against the imported implementation: both tiers fail on the 420,904-query assertion (`regression-red-imported.tap`).
- Final regression overlaid on clean pinned-base production: source pin passes; both builder checks fail because the module is absent (`regression-red-pinned-base.tap`). The boot case was excluded in this CPU red run; the old registered wait was independently observed above.
- Mandatory selector: **80 / 1,346 files, full=no**, using the pinned base and `--run --test-timeout 120000`. No full suite was run. Final result: **856 pass, 19 base/env failures, 80 files, 11 skips; zero new failures**. The 19 unique failing case names exactly match the pinned-base comparison (`base-comparison.json`). The final selector runs after code commit `5e53fda7`; the earlier run is retained as `test-select.log`. Its one genuine new translation failure is fixed and the full inventory now passes (`i18n-green.tap`). Two origin-page GPU lease timeouts disappear after releasing the completed A3 session; both origin cases pass in the final run. A catalog scratch-directory overlap passes in isolated candidate and base checks (`nx106-isolated.tap`, `base-nx106-isolated.tap`).

The known base/env cases are checked on a clean detached checkout of the pinned base with the same existing dependency directories supplied read-only:

| Cases | Count | Base evidence |
|---|---:|---|
| External-input census | 1 | `base-first-failures.tap` |
| Linux `prctl` fixture contracts | 5 | `base-first-failures.tap` |
| I1e Linux `/proc` lifecycle | 1 | `base-i1.tap` |
| NX07 migration-scope assumptions | 2 | `base-v2-parity.tap` |
| NX75 fixture lifetime | 4 | `base-v2-parity.tap` |
| Pages/GLB planner guards | 3 | `base-pages-failures.tap` |
| NX83 release fixture lifetime, including cancellation | 3 | `base-pages-failures.tap` |

The I1e case reports its `/proc` failure but leaves a detached idle child/grandchild. Generation-checked SIGTERM of only those two owned fixture processes lets the test worker exit naturally; the worker and esbuild are not killed. This was done on candidate and base, with separate JSON audit records. No test assertions, production supervisor, or Linux behavior were modified.

Literal required result:

```text
TEST_SELECT pass=856 fail=19 files=80 ms=810620 skip=11
```

The temporary pinned-base worktree was removed after its clean identity and shared dependency paths were recorded in `base-identity.json`. Only job-owned generation-checked fixture loops were stopped; final cleanup found no matching orphan loops in the task worktree or base fixture.

## NYAf/NX142 handoff and handbook lessons

NYAf owns production LM_MODULES and TARGETS entries, age/provisional record, XB9 exclusions (`bvviettiep:facade` and `bvviettiep:oldFacade` → `uv-authored`; `bvviettiep:sign` → `sign`), and aggregate registration budgets. This job validates a disposable registered candidate and leaves those production files untouched. The already failing Pages source-text guards also classify procedural `band` metadata as signage; their release integration is not certified by this scoped, unregistered delivery. Provisional heights and colors still need owner-photo confirmation.

1. A registry-only failure can precede planning: inspect the rejected `main.js` import as well as worker replies. This target also needs a TARGETS entry.
2. Do not return hundreds of thousands of missing-key queries through the idle scheduler. Bounded local generated-road tests remove that round trip while preserving this site's dimensions and openings.
3. Move player and camera relative to the actual builder frame for near-band thresholds; the site OBB center can differ by more than 10 m.
4. The Mac preload uses synchronous hooks. A later synchronous QA transport hook successfully reused the browser; the earlier asynchronous loader adapter did not reliably do so.

No push, deploy, release, production server restart, child agent, credential read or package installation was performed. Commit and final evidence hashes are recorded in the external artifact manifest.

STATUS: GO
