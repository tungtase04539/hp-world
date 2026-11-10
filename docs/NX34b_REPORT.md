# NX34b — vehicle template session lifetime

## NX34b (2026-11-10)

Transport registrations now belong to installation lifetimes. Disposing I1 releases its registrations and matching cache entry, so a later context can initialize with either the previous vehicleApi identity or a new one. The code and 50 focused regressions are complete. The required hardware diagnostic remains NO-GO because the repository-only static server lacks assets; no assets or pins were changed.

BASE_SHA: `60351fe1b63ffe550d243cd8e40ca925f8bc1599` (initial HEAD). Branch: `mac/NX34b`.
EVIDENCE_DIR: `/Users/macstudio/hp-world-work/jobs-out/NX34b/nx34b`.
SELECTOR: `/Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs`.
Host verification: Node v24.22.2, darwin, arm64. Implementation froze at 10:35:39 UTC, before the final selector's v2 group and before T+120.

`VEHICLE_TEMPLATE_LEASE_VERSION = 1`: `acquireVehicleTemplate(type,tpl)` returns a frozen `{release()}` or null. Each registration has a unique entry identity. Old/double release cannot remove a replacement, including a new entry using the same template object. `unregisterVehicleTemplate(type,tpl)` removes only the exact current template identity. The boolean register API and its validation remain compatible; occupancy is rechecked after a maker getter to prevent reentrant overwrite. Registry removal never disposes vehicle state, geometry or materials. Legacy templates remain protected.

`TRANSPORT_VEHICLE_LEASE_VERSION = 1`: G5b returns idempotent `release()` for registrations, independently of its existing per-vehicle `dispose(v)`. It returns only acquired leases, in reverse order, including rollback on second/third-kind failure and when another release throws. Released installers reject new spawn calls; already-spawned borrowed vehicles remain usable. Shared XB7 kit materials stay borrowed.

Register-only callers remain supported. When supplied, identity-checked unregister is called with the installer’s own template object. Without release capability, `registrationLifetime: 'borrowed'` and `limitations: ['registry_has_no_release']` report historical retained entries. This path never calls the global registry to remove custom entries.

I1 supplies the real lease API. Every acquisition owns a separate vehicle set and one reference to the shared installation for its vehicleApi. Its scoped kit cannot release a sibling's reference or bypass the spawn guard. The final reference releases templates and deletes only its matching WeakMap entry. A different live API still obeys global canonical-kind collisions; occupied registrations are never implicitly overwritten.

I1 clears its observers, dismounts through the host, detaches trailers and removes vehicles through vehicleApi.remove, which owns geometry and instance-buffer disposal. Every cleanup action is attempted before AggregateError is reported. World startup tracks resources immediately, including late returns after abort. A real scene childadded callback can dispose I1 before spawn returns; the late vehicle is then removed through the same owner API. Abort reports cleanup errors without throwing from EventTarget. Property restoration skips dead older bindings, and fuel-provider teardown restores a surviving I1 provider. Transaction routing, amounts and running-cost data remain unchanged. A failed external teardown is reported; cleanup does not claim that the failed operation succeeded.

The new regression file was added FIRST. The real-registry I1 A → reused A → **new vehicleApi B** case failed on unchanged base with `Vehicle template already registered: ba_gac`. `base.tap` and `base-regression.mjs` retain that original behavioral proof. `base-final-edges.tap` also fails behaviorally on actual pinned source for reentrant registration and teardown during scene.add. These are actual implementations, not missing-symbol checks or vehicle stubs.

Validation:

| Gate | Result and evidence |
| --- | --- |
| Focused regression | **50/50 pass**, 0 fail/skip/cancel/TODO; `final.tap` |
| API contracts | Every task REQUIRES/Provides regex, including documentation markers, is read and asserted in the named test; `requires-base.json`, `contracts-final.json` |
| Real consumer behavior | Actual Three, registry, G5b and I1; canonical kinds, partial rollback, foreign registration, same-object reuse, siblings, stale disposers, abort/rejection, throwing teardown, borrowed vehicles and exact resource counts; `final.tap` |
| Pinned compatibility | Five legacy motion snapshots, six active transport profiles, 36 builders, authored IDs, D7 data, materials, handling and sockets match actual pinned source; `parity-base.json`, `parity-current.json` |
| Render/physics inputs | Legacy builders/physics, kit geometry/trailer/shader functions, I1 street shader sharing and import paths are byte-identical outside the allowed registration/lifetime changes; protected files match base; `protected-inputs.json`, `review-checks.json` |
| Selected plan | 234/1245 files, **full:false**; `selector-plan-final.json` |
| Final required selector | Completed within 1,800 seconds, exit 1 from existing failures; exact line below; `selector-final.log`, `selector-final.json` |
| Failure comparison | All 30 failing files replayed on pinned base; no new failed test names or files in the final run; `base-comparison.json`, `final-selected-failure-comparison.json` |
| Brand/scope/diff | Whole runtime brand check passes; changed-file check passes; only 13 allowed files, three implementation files; no unexpected untracked files; `brand.log`, `changed-file-brand.json`, `diff-stat.txt`, `untracked-inventory.json` |
| Actual hardware diagnostic | **FAIL: exit 1**, asset 404s; one Chrome lifetime, tier 1, Metal, M5 Ultra, entered game; `diag.log`, `diag-browser.json`, `diag-result.json`, `diag-assets.json` |

Exact final selector line:

```text
TEST_SELECT pass=1948 fail=93 files=234 ms=1652943 skip=25
```

The 93 reported failures include nested/container failures. All 90 observed named failure records match pinned-base TAP, and all failing files are known to the base replay. Examples are native floating-point goldens, missing runtime test dependencies, NX21's crane layout fixture, I1d component fixtures and I1e's Linux `/proc` teardown. Existing tests and tolerances were not edited. The first selector attempt timed out after completing root/net and v2; its remaining 34 files completed separately. Those raw results remain under `pre-reentry-*` and `selector-continuation*`. The final full selected run above completed normally. Only identity-verified idle descendants of the already-failed, completed I1e fixture were stopped; its failures remain recorded in `selector-final-fixture-cleanup.json`.

The geometry snapshots preserve authored IDs and represent undefined values explicitly; only UUID properties are excluded. Both final snapshots have SHA-256 `a82e92f2d1f45eafb640714746b5fdc8b8419d64db509a34941d609e59af0312`. Node fixtures supply world/device/DOM seams and a CPU image failure, with no asset download or rasterization claim. No appearance/performance/golden approval is claimed.

The diagnostic executed the unchanged `tools/diag.mjs --port 8177 --quality lite` through the existing Mac launcher/gpulock. The fixture only records errors/asset failures and guarantees cleanup; it changes no diagnostic assertion or threshold. Exact GPU identity is retained verbatim in `diag-browser.json` and `diag.log`. Entity and traffic invariants passed. There are 7 console resource errors and 12 HTTP 404 responses, covering 8 missing paths:

- `assets_lite/lechan.glb`
- `assets/lechan.glb`
- `assets_lite/N1_Nam.glb`
- `assets_lite/horizon/land.png`
- `assets_lite/npc4_P1_l0_f0.glb`
- `assets_lite/npc4_P2_l0_f0.glb`
- `assets_lite/npc4_P2_l0_f1.glb`
- `assets_lite/audio/ambience/ambience-street.ogg`

The private static-server process was stopped in finally and its PID was verified absent. No software-GPU substitution was used for this diagnostic. Runner capability preflight is separate from this failed implementation diagnostic. Asset/QA owners must supply the pinned assets in an authorized checkout and rerun the diagnostic; these paths and pins are outside this job's write set.

NX19 handoff: consume the version-1 lease APIs and dispose the I1 acquisition owned by that session. Do not use `dispose(v)` as a registration teardown. Retain the explicit borrowed limitation for custom registries without unregister. NX19 may take integration/world.js only after this package merges. KNOWLEDGE.md stays read-only; this section is append-ready. No boot/jobs/control-plane, appearance, physics, fuel/cap/payment, Activities/Board or fish-kite changes were made. No push, deployment, release, package installation, credentials access or child agent was used.

STATUS: NO-GO: required tools/diag.mjs gate failed on missing repository assets (HTTP 404); asset materialization and diagnostic rerun remain outside WRITE_SET.
