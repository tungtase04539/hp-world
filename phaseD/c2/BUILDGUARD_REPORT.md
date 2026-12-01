# BUILD-GUARD — 26/10/2026

Base: `f9079472` (tonghop after merged fixes). Branch: `buildguard`.

## Changes

- Restore ten Google mentions in VI/EN online account and privacy copy, replacing the ambiguous “a linked account”.
- `authenticationAllowed` is a separate, file-scoped list of ten exact phrases with occurrence caps. It adds no `provenanceAcknowledged` entries. Other Google/Street View/audit references and image hosts remain rejected.
- The pinned Supabase 2.79.0 artifact is a browser UMD SDK using native WebSocket. The reported bare `ws` edge came from Node setup examples inside string literals, not an executable module import. Parse actual import/export edges with existing pinned esbuild; remove the version-specific `ws` bypass. No Node module/shim is shipped. Regression tests inject real static/dynamic/re-export `ws` edges and confirm rejection.
- Add repeatable build and GPU browser QA scripts. KNOWLEDGE section 10 updated.

## Validation

Verified release source: `d451353c5bb6e773d403d2644cbd843a72778cb9`.

| Check | Result |
| --- | --- |
| buildPages haiphong3d solo | PASS, 2,621 files, 0 guard errors |
| buildPages phocang.app online | PASS, 2,621 files, 0 guard errors |
| check_assets | PASS, all original/lite pairs present |
| GLB parts regression | PASS, 9/9 |
| Content and SDK guard focused tests | PASS, 4/4 |
| Full build_pages regression | PASS, 30/30 |
| Browser smoke, solo/online | PASS on verified source; 0 JS / 0 HTTP / 0 failed requests each; anonymous + Google PKCE fixture passes |

Functional fix commit: `d451353c`; this report and final QA assertions are recorded in a separate QA evidence commit.

Evidence directory:
`C:/Users/Admin/hp-world-work/phaseD/buildguard-evidence/`.

Commands:

```sh
node --test tests/pages/build_pages.test.mjs tests/pages/glb_parts.test.mjs
node tools/check_assets.mjs
node tools/qa/buildguard_build.mjs <source-commit>
HPW_BUILDGUARD_COMMIT=<source-commit> node tools/qa/gpulock.mjs run -- bash tools/qa/buildguard.sh
```

The build harness selects `haiphong3d` solo and a manifest override for `https://phocang.app/` online (`publicSolo:false`). It invokes `buildPages` directly; it does not invoke deployment tooling or require Cloudflare credentials. Both builds include 2,621 files, approximately 1,291.9 MiB.

Browser QA uses ports11160–11161, Chrome/ANGLE AMD Radeon 890M iGPU, tier1/lite, GPU lock, and the `.sh` entry. It waits for the game, captures JS errors, HTTP failures and failed requests, then loads the real pinned SDK. A public-only fixture key and intercepted Auth endpoints exercise anonymous sign-up, Google link authorization with PKCE S256/verifier, and code exchange preserving the same user id. No real Google account, CAPTCHA bypass on a real service, live Auth session or production write is involved. This validates SDK/browser behavior, not live provider configuration or multiplayer server operation.

`check_assets` reports all pairs present at the pinned assets SHA `6fc748d06e09e28d3bfd5fd3ca66cc2aaec644ae`; origin/assets-storage is newer, which is informational and does not change this release pin.

An earlier broad glob run mistakenly included the executable stub_wrangler fixture, and HEAD changed while its snapshot test ran. Its results are superseded by the explicit test-file rerun with stable HEAD. Initial missing local QA dependencies were resolved with `npm ci --prefix tools/qa`; no dependency versions changed.

No push, deploy, account creation or production writes.
