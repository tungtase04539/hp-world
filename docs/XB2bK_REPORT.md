# XB2bK — caller-driven kit-card baker

Base: `noibo` box snapshot `d81acbf8ddcbef2a135df896f704d96d1d459325` (root commit). Implementation commit: `590b0f2`; final reporting is a separate commit. Date: 2026-11-08. Read the supplied primer and `/work/attach/XB2bK-in/XB8c1-REJECT.md`. This change supplies the API needed by XB8c1F; it does not implement ring regions or change the game's renderer/data.

`bakeCards`, `runBake` and `bakeSample` now accept `inputs`, `keys`, `catalog`, `page`, and `maxKeys`. Explicit inputs replace core/street/family selection, including with `all:true`. Selected keys filter surfaces before the existing planner groups dimensions/layers and computes memory profiles. Only selected layers are rendered/encoded. Unknown keys fail; duplicate entries count toward the array length limit, then bake once. `keys:[]` bakes nothing. Omitting `keys` preserves the uncapped legacy task list. The default selection limit is the exported `maxKeys=40`; callers may explicitly set another positive integer.

The material catalog object is used for surface selection, planning, and browser rendering. Each override is served by that bake's temporary HTTP server at the existing material URL, so the unchanged HTML harness loads the requested values. Its exact JSON and SHA-256 are retained as `materials.json` and `sources.materials` in the bake output. Custom/selected bakes stay unpublished samples, including when `all:true`; publication and density gates remain in force.

Session helper (PROVIDES): `tools/qa/gfx/xb2b_probe.mjs :: withPage`. It accepts `{reuse: page}`. A caller-supplied page is navigated to the local QA harness; it is not restored to its prior URL. The helper does not import Playwright, launch Chromium, or close the borrowed page, context, or browser. It removes its own listeners and closes its temporary server on success or failure. Run bakes sequentially on each page and use a context with service workers blocked. Each bake has its own output/manifest server while Chromium stays shared. Without a supplied page, the helper still owns one browser/context/page and closes the browser when its callback finishes.

```js
import {bakeCards} from '../tools/gfx/bake_kit_cards.mjs';
import {withPage, maxKeys} from '../tools/qa/gfx/xb2b_probe.mjs';

// XB8c1F may instead pass its own already-open Playwright page directly.
await withPage({out: '/work/evidence/xb2bk/session', bake: true}, async page => {
  const a = await bakeCards({out: '/work/evidence/xb2bk/a', inputs,
    keys: selectedKeys, catalog: materials, maxKeys, page});
  const b = await bakeCards({out: '/work/evidence/xb2bk/b', inputs,
    keys: otherKeys, catalog: materials, page});
  return {pass: a.pass && b.pass};
});
```

`tests/gfx_xb2bk_baker_api.test.mjs` exercises all three entrypoints with a fake page and real PNG/KTX2 encoders, forbids unexpected Chromium launches, checks page/context/browser close counters and listener cleanup on success/callback/navigation failure, checks key limits/duplicates/empty/unknown selections, and checks a custom non-default family/catalog. The default-task regression uses synthetic building fixtures and a captured base grouping algorithm independent of the current planner: all 62 tasks match (fr_shop 15, tube_90s 17, tube_old 30), including representatives, surface metadata, names, sizes, and ordering. The data provider and browser transport are substituted in a child process; no new selection options are passed to the default bake. This is not a hash of live core data.

Validation and retained evidence are under `/work/evidence/xb2bk/`:

- Base regression before tool edits: 1 pass (legacy task list), 3 fail (borrowed browser launched/options discarded/missing `maxKeys`), in `base-regression.log`. The final version of the regression test also gives the same 1 pass / 3 fail against the original Git tool sources loaded with `base-loader.mjs`; see `final-test-on-base.log`. This confirms the independent fixture oracle passes on base and the new API assertions fail there.
- New test: 5 pass, 0 fail, 0 skip in `new-test.log`, including real CPU Chromium; all five also pass under the required selector and its repo test loader.
- CPU smoke: two selected blank-wall keys (64×64), followed by one repeated key in the same browser session. Launch count 1; close count 0 between bakes and 1 after the outer owner finishes. Both bakes pass PNG/KTX2 determinism and all encode verification; repeated PNG SHAs match. No page/console/request/HTTP errors. `xb2bk-cpu-smoke-*/session.json`, `two/`, and `again/` retain renderer, catalogs, PNGs, KTX2, contacts, and logs. Renderer: ANGLE Vulkan SwiftShader, WebGL2. This is functional validation, with no GPU/performance claims or world boot required.
- An exploratory direct legacy cards test omitted the repo's `--import ./tests/net/register.mjs` loader and failed to resolve `three`; its encoder tests passed. The required selector uses the correct loader and is authoritative for the final result.
- Required selector: `TEST_SELECT pass=338 fail=2 files=38 ms=692891 skip=20`, exit 1, in `test-select.log`. Root 200 pass / 2 fail / 8 skip; v2 20 / 0 / 0; pages 46 / 0 / 4; other 72 / 0 / 8. Skips cover missing measured full-core/street evidence, ring inputs, Git asset storage commits and Python/Pillow; they are not counted as passes.
- Both failures are inherited: `E10 every pinned Git, host or box input declares its environment contract` reports the identical 11 existing test paths, and `XB2a static isolation: no game consumer, pure workers, brands and allowlist` fails at the identical `js/gfx/kits/card_details.js`. They reproduce with 3 pass / 2 fail on the clean base files extracted from Git (no worktree edits), using a separate index for the tests' Git scans. Retained `base-check.zip`, `base-check-extra.zip`, `base-check.json`, `inherited-base.log`, `e10-candidate.log`, `xb2a-candidate.log` and `inherited-comparison.json` establish that comparison. Zero new failing names in the selected run; the two unrelated guards are not weakened.

Required commands (all run with outer timeouts):

```sh
timeout 300s env XB2BK_EVIDENCE=/work/evidence/xb2bk node --test tests/gfx_xb2bk_baker_api.test.mjs
timeout 1800s env XB2BK_EVIDENCE=/work/evidence/xb2bk node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run
```

Only the two tools, the new test, this report, and `KNOWLEDGE.md` are changed. All generated images/binaries/logs remain outside the repository. No dependency installation, runtime asset change, key, push, or publication.

STATUS: GO
