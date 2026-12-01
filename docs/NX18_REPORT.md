# NX18 — port consumer material composition

Base: `3d0fb211f8d0e0f2a5121a0dc254b96c7aca2e31`.
Branch: `mac/NX18`. Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX18/nx18/`.

The five consumer constructors accept and validate ready NX03 V1 ports.
Stevedore, crane, pilot and welder delegate their existing common props. Truck
keeps its Basic lane paint local and reports zero converted bindings. Root
removal precedes binding release; failed construction and throwing cleanup
attempt every owned resource. Borrowed welder compile/uniform changes are
isolated in a local clone with its source render hook and user data preserved.
Crane guides use a separate local batch on the port path, within existing caps.

The first regression ran before production edits: all five behavior cases
failed for ignored ports or missing truck validation, all 11 REQUIRES passed.
The first TAP is `base-tap.txt`. The expanded focused regression currently passes
37/37; its real-library and resource evidence is in `node-final.tap`,
`node-composition.json`, `shared-lifetime.json` and `cancellation.json`.
All 25 no-port constructor/profile snapshots match the pinned base; the stored
fixture was independently reproduced from the five original Git blobs using
the scoped base loader. Geometry/index/attribute bytes, transforms, sockets,
maps/atlas commands, normal policy, hooks/render state and budgets are hashed
separately. There are zero new binds/acquires/listeners in this path.

Coverage for the authored fixture is below. Columns list T0 / T1 / T2M / T2 /
T3. Binding counts are live real adapter bindings, with zero local V1 bindings.
Local surface counts include allocated hidden/empty batches; they are separate
from actual renderer submissions. Full named unsupported routes are in
`node-composition.json` and the public contract.

| Constructor | Converted V1 source routes | Bindings by profile | Unbound local surfaces by profile |
| --- | --- | --- | --- |
| Stevedore | ISO `prop.container_paint`, quay `ground.concrete_yard` | 2 / 2 / 2 / 2 / 2 | 7 / 9 / 9 / 9 / 9 |
| Crane | ISO `prop.container_paint`, quay `ground.concrete_yard` | 2 / 2 / 2 / 2 / 2 | 4 / 5 / 6 / 6 / 6 |
| Pilot | ISO `prop.container_paint`, fenders `veh.rubber`, quay `ground.concrete_yard` | 3 / 3 / 3 / 3 / 3 | 7 / 13 / 13 / 13 / 13 |
| Welder | Quay `ground.concrete_yard` | 1 / 1 / 1 / 1 / 1 | 2 / 3 / 4 / 4 / 4 |
| Truck | None; `bay-lane-paint` is local Basic paint | 0 / 0 / 0 / 0 / 0 | 1 / 1 / 1 / 1 / 1 |

Crane guides add exactly one local allocation/draw at T2M/T2/T3 when the call
ceiling allows it. The fixture's crane totals are 6 calls/962 triangles (T0),
7/1120 (T1), 8/1336 (T2M), 8/1376 (T2/T3). The bound quay retains its original
48 vertices and all 48-entry gfx attributes/descriptor rows. A 7-call cap cuts
guides and their 48 triangles; a missing/cut quay creates no guide batch. Legacy
merging is unchanged. Node totals describe geometry allocation, not FPS/timing.

The real library acquires the two unique QA rows once per port. Consumers own
their releases and local resources, while the caller owns the port, library,
texture-source system and capacities. Two users share one port safely, different
ports hold independent leases, and closing a live port defers its one lease
return until the last binding release. Repeated entry/disposal, partial bind/
feed/factory/canvas failures, local cleanup errors, asynchronous releases,
pre-abort and in-flight acquisition cancellation are covered. Live siblings,
borrowed materials, shared source hooks/uniforms and bound attributes remain
unchanged. The coverage equation is `bindings = converted + local.bindings`;
unbound `local.surfaces` never double-counts a V1 binding or adapter global stats.

QA mappings are explicit existing catalogue UIDs, capacity 4 per pool:
`prop.container_paint` → `XD2-F10-12/f12_kiosk_container_neutral`;
`veh.rubber` and `ground.concrete_yard` → `XD5/road_concrete_slab_a`.
Concrete-backed fenders are probe inputs, not approved production materials.
The fixture supplies original synthetic RGBA/normal mip buffers to the real
library, with QA-only `extraMipSkip=8` at T1/T2M/T2/T3 and 0 at T0; it changes no
catalogue/library/runtime flag. Actual queued uploads are drained by caller
`tick(1)` barriers before composition. Node counters are not GPU measurements.

All 11 REQUIRES and six Provides checks pass (`contracts.json` and the focused
TAP), including behavior of the versioned consumers. The final focused run is
37/37. The expanded regression run against pinned consumer blobs is 13 pass /
24 fail (`base-final.tap`); the initial independent red proof remains in
`base-tap.txt`.

The selector's JSON plan was inspected first: `full=false`, exactly 172 of
1,246 files on both candidate and pinned-base plans. No full suite ran. Results:

```text
BASE: TEST_SELECT pass=1399 fail=102 files=172 ms=576225 skip=19
TEST_SELECT pass=1423 fail=78 files=172 ms=578480 skip=19
```

`failure-comparison.json` compares failures by name: zero new failures/files,
24 fixed NX18 failures. The 78 remaining failures reproduce on the base.
Examples include missing `@electric-sql/pglite`, missing local publication/build
inputs, the existing arm64 vehicle fingerprint difference, G17b CSS parity,
and `NX21_CRANE_LAYOUT: 390x844 ... predictor clipped outside stage`. None of
their owning files was edited. Two initial attempts stalled after the I1e smoke
cases; their logs and process cleanup records are retained. Node's per-test
timeout did not terminate that file after its cases finished. The completed
candidate/base runs used the same verification-only 120-second file-process
watchdog plus the selector's `--test-timeout 120000`; watchdog failures remained
failures. Both I1e and Pages build deadlines are recorded in
`test-process-deadlines.jsonl`. The selector and existing assertions are unchanged.

Commands used `run_timed` as specified in the task; temporary outputs were
directed to `EVIDENCE_DIR/tmp`. The selected run used:

```sh
node "$SELECTOR" --base "$BASE_SHA" --run --test-timeout 120000
# NODE_OPTIONS preserved mac_compat and added EVIDENCE_DIR/test_process_deadline.mjs.
# BASE additionally used the scoped base_register.mjs and --no-cache.
```

The single implementation browser session delegated to the ORIGINAL
`tools/qa/launch.mjs`, then returned the same game/Page to the UNCHANGED
`tools/diag.mjs`. A scoped resolver observes only the diag→launcher and
launcher→gpulock edges, calls the existing resolver first, and delegates the
native lease. `loader-proof.json` checks all six relevant/irrelevant edges;
the actual session recorded one original openGame, one close, one GPU lease
acquisition/release, zero active leases after close. The bounded loopback server
was stopped and verified dead (`server-cleanup.json`). No second browser opened.

Hardware: native arm64 macOS, WebGL2 / Three r186, game TIER 1,
`ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`.
The composition requested material profile T1 first, using a separate probe
renderer/canvas on the returned game page. These are measured submissions from
that renderer, not whole-game performance or allocated geometry totals:

| T1 constructor | Draw calls | Submitted triangles | Other primitives | Actual live V1 bindings |
| --- | ---: | ---: | --- | ---: |
| Stevedore | 9 | 658 | — | 2 |
| Crane | 7 | 1120 | 4 lines | 2 |
| Pilot | 13 | 1682 | — | 3 |
| Welder | 4 | 744 | 18 points | 1 |
| Truck | 1 | 12 | — | 0 |

All five T1 cases compiled and drew without shader/page/WebGL errors, with
`pendingUploads=0` before compilation and every draw. The real library initially
queued two uploads, drained in two slices. Every consumer cleanup left zero
rendered geometries, zero attached material objects and zero live bindings;
the shared ready library retained its lease between cases. Its shared texture
counter stayed at 13 between all five cases. These are actual Three resource
counts, not byte/VRAM measurements. Screenshots were inspected:
`composition-T1-{stevedore,crane,pilot,welder,truck}.png`.

The measured probe then failed its **post-library resource counter assertion**
at the end of T1, after its lease/pool checks. It stopped before T3, including the
required T3 crane guide draw measurement. Its final texture count was not
serialized before the throw, so the remaining counter cannot be attributed to
a constructor, library, upload source or renderer internal cache from this run.
No leak size, zero-resource closure, T3 GPU result or Gate B approval is claimed.
The exact measured fixture sources/hashes are saved in `measured-fixture/`.
The committed fixture now records final counters and continues to later profiles
while retaining the failed gate in diag errors. That correction was syntax
checked and reviewed; it was **not rerun on GPU** because the one permitted
implementation session had closed. The final focused Node regression still
passes 37/37. This is a QA limitation requiring a fresh authorized follow-up,
not evidence that NX03's API is missing.

Actual `tools/diag.mjs` exit: **1** (`diag.log`, `diag.exit`). Its entity/boat/
traffic checks reported no invariant problems, but its original error handling
retained 7 console 404 errors plus the probe assertion. HTTP evidence has
12 failed responses for missing local assets, including Le Chan, N1/NPC models,
horizon land and street ambience. There were zero page errors, zero browser
`requestfailed` events and zero blocked external requests. Asset retries during composition
remain in the raw log. Original launcher/diag and common adapter hashes are in
`browser-composition.json`; no diagnostic assertion or error was filtered.

The full runtime brand grep passed: zero hits, 77 allowed, zero stale. The
changed-file scan retains raw matches inside the exact measured GPU identifier
as technical evidence; it has zero unapproved matches. That scan and the final
diff/WRITE_SET audit are in `self_review.md` and
`changed-brand-grep.json`; `git diff --check` passes. Only the five authorized
implementation files, the new focused test/fixtures and the two named documents
are changed. No push, deployment, release, catalogue/library change, new mapping
approval or optional-port I1 wiring occurs.

Handoff: NX19 owns approved material mappings, session/library/capacity lifetime,
upload barriers and installer wiring. GPU QA must measure T3 (especially the
separate local crane guide batch), investigate/identify the post-library texture
counter with the corrected fixture, and obtain a passing unchanged diag with
reviewed local assets. Dependency/build-input and portrait-layout owners must
resolve the pinned-base failures. The source and CSS outside WRITE_SET remain
unchanged; no approval or release is inferred from this partial proof.

## NX18 (2026-11-10)

Proposed EOF append for read-only `KNOWLEDGE.md`: five port-job constructors
accept ready optional NX03 V1 material ports and reject conflicting factories
and mismatched profiles before allocation. Coverage distinguishes actual live
converted/local bindings from unbound local surfaces. Truck paint never claims
an opaque quay conversion; crane guides remain local and never mutate a bound
quay. Caller owns port/library/capacities, drains uploads and closes the port;
consumers detach rendering before releasing bindings and clean only owned
resources. NX19 owns approved mappings and installer/session wiring. NX03
PARTIAL is not a missing API or Gate B approval.

STATUS: NO-GO: T3 GPU composition unmeasured; post-library resource gate unresolved; unchanged diag and 78 inherited selected checks fail
