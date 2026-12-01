# NX215 report — 2026-11-12

Hung album tiles now appear on the first photo face of eligible v2 home frames at every tier. Missing, malformed and undecodable tiles preserve the existing paper face.

## Source and scope

- Starting HEAD / pinned comparison base: `f0f47516e1ff2abe7b1259c07a04af97edda6f7e`.
- Branch: `mac/NX215`. Source hashes: `source-hashes.json` under the evidence directory.
- Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NX215`.
- Changed files: `js/interior/home.js`, `js/home.js`, `tests/v2/nx215_home_photo_render.test.mjs`, `docs/NX215_REPORT.md`.
- Incidental edits: none. Shared rules, server, phone, v2 modules, content, assets, QA tools and KNOWLEDGE remain unchanged. The lesson below is append-ready.

| File | Tested SHA-256 |
| --- | --- |
| `js/home.js` | `94f42ebf56dba4066fbaa2e9d02fb57bea7ebbf50318cf443af299e6b131370c` |
| `js/interior/home.js` | `03cf835c7a0a0024cd0fa0775b158e8009c14473b218496783c97482866d81c8` |
| `tests/v2/nx215_home_photo_render.test.mjs` | `60bac13c1340528f16461d6f87ff584e5d395b60f908d4e3664fd74273abdf9c` |

Source patch SHA-256 (production plus regression): `c2c4e3f361ee107e4a098efd3299c032338d9a523ac6d5804f9628115525a58f` (`source-patch.diff`).

## TASK 1–3 implementation

1. `HOME_PHOTO_RENDER_VERSION=1` and pure `photoFaceSlots` validate photo category/flag, lowercase UUID, owned JPEG data URL entries, ordering and the 12-tile bound. A decoded photo gets one stock MeshBasicMaterial quad on the first authored photo plane, with its complete placement/part matrix and a local +z offset of 0.002. Textures use sRGB, linear filtering, no mipmaps and centered repeat/offset cropping. The default decoder uses a JPEG Blob with createImageBitmap, then Image fallback. Build generations reject stale results, including A -> B -> A transitions; stale bitmaps close immediately. Texture, geometry and material enter the resource set and release on rebuild/dispose. Counts appear only in the new `materialStats().photos` key.
2. All four tiers render photos. The valid 12-photo townhouse fixture passes call/triangle budgets at T0–T3. Clock/animation updates retain the same photo resources and mesh. There are no added lights or custom shaders. Photo-free layout keys retain their original value and scene snapshots remain identical to the pinned base.
3. Home retains only the last join tiles in an epoch/owner/viewer session cache and passes that cache on each scene update, including poll, move, clock and solo refresh. Owner/solo fills call the existing So facade, deduplicate pending IDs, convert JPEG Blobs to data URLs, and share a 12-attempt session bound. Failed reads can retry on later room updates. Guests never call the album. Leave, owner changes and viewer changes retire the cache; stale async results cannot publish into another session. A join response also checks the request account before publishing its room/tiles. No imports were added to `js/home.js`.

## TASK 4 / A0–A3 tests

All commands ran with finite outer timeouts; the command, exit code and elapsed time are retained alongside each named log (`.command`, `.exit`). The native Mac compatibility preload remained enabled.

| Gate | Command / evidence | Result |
| --- | --- | --- |
| A0 | `"$CHROME_PATH" --version`; `node -e "import(process.env.PW_PATH).then(m=>console.log(!!m.chromium))"`; `environment.txt` | Both exit 0; browser 157.0.8103.51; Playwright chromium=true |
| A1 | `node $OUT/contract.mjs`; `requires.txt` | All 11 REQUIRES and 2 REQUIRES_NOT pass before production edits |
| A2 initial base-red | Exact new-test command below; `base-red.tap` | Unchanged production: 22 tests, 1 pass, 21 behavior failures, 0 skip/TODO; no setup/link failure |
| A2 extended base-red | Same file with `--import $OUT/base-overlay.mjs`; `base-red-augmented.tap` | Final 26-case file against original pinned production modules: 1 pass, 25 behavior failures, 0 skip/TODO |
| A2 final | Exact new-test command below; `final.tap` | 26 pass, 0 fail, 0 skip/TODO; exit 0 |
| A3 selection | Exact selector JSON command below; `selection.json`, `selection.stderr`, `selection.exit` | 348/1460 files selected, full=false; exit 0 |
| A3 selected run | Exact selector run command below; `selector-run.log` | Exit 1; 3211 pass, 32 reproduced base/env failures, 16 selected skips; no NX215 failure |
| Required explicit group | Six-file command below; `explicit-final.tap` | 64 pass, 0 fail/skip/TODO; exit 0 |
| Remaining read-only gates | Four-file command below; `must-stay-green-final.tap` | 25 pass, 0 fail/skip/TODO; exit 0 |
| Frame without tiles | `paper-probe.mjs` with/without base overlay, then `cmp base-paper.json final-paper.json`; `paper-parity.txt` | T0–T3 scene signatures, meshes, instance entries and resource census identical; exit 0 |

```sh
node --test --test-concurrency=1 --test-timeout=900000 tests/v2/nx215_home_photo_render.test.mjs
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base f0f47516e1ff2abe7b1259c07a04af97edda6f7e --json --no-cache > "$OUT/selection.json"
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base f0f47516e1ff2abe7b1259c07a04af97edda6f7e --run --no-cache
NODE_OPTIONS="${NODE_OPTIONS:+$NODE_OPTIONS }--import=./tests/net/register.mjs" node --test --test-concurrency=1 tests/v2/g7_scene.test.mjs tests/v2/nx54_home_material_port.test.mjs tests/v2/nx55_home_look_binding.test.mjs tests/v2/i1c_qa.test.mjs tests/home_audio_transition.test.mjs tests/pol1_ui.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g7_polish.test.mjs tests/v2/nx55_outdoor_composition.test.mjs tests/ui3_q_phone_c.test.mjs tests/a14_phone_icons.test.mjs
```

The first unpreloaded explicit command exits 1 because static imports in POL1 and NX55 cannot resolve bare three. The same two exact files fail identically with the pinned base modules (`base-env-exact.tap`). Preloading the existing repository import map resolves both; no test or loader was changed.

Literal selector result:

```text
TEST_SELECT pass=3211 fail=32 files=348 ms=4824426 skip=16
```

The regression file uses module namespace objects, so missing exports fail inside individual tests. It covers all eight eligible items, paintings/calendar exclusion, invalid inputs/UUIDs/URLs, layout order, first board pin, wall/surface transforms, crop behavior, tile-only and in-place rebuilds, disposal, stale decodes, default decoder fallback, all tiers/12 quads, base identity, real Home join/poll/move/leave behavior, bounded owner/solo fills, guest isolation and identity/epoch changes. The late-join account regression first failed with a visible previous-viewer photo (`late-join-red.tap`); the final guard discards that response before room/cache publication. The affected 26-case regression and 89 read-only compatibility checks were rerun after the final source changes. Selection was rechecked and the selected 348-file set is unchanged. All four Provides expressions and their behavior pass.

## Selected base/environment results

Base comparisons are bounded exact tests. `base-overlay.mjs` loads the original two production module blobs from the pinned SHA; all other tracked code used by these tests is unchanged. `base-comparison-source-proof.json` records equality for the compared tests and supervisor helpers. No unrelated suite was run to establish inheritance.

Filesystem source scanners and later server comparisons run in a local archive of the pinned commit (`base-tree`), linked to the preinstalled dependencies. The archive was matched to this Mac checkout: 12441 absent audit paths were removed, with all 21402 tracked path-presence checks then equal (`base-materialization.json`). Preliminary full-archive runs were interrupted and retained under `*-full-archive-initial.tap`; they are not used for the verdict. The final exact comparison logs retain their commands/exits. Changed-file i18n fingerprints match the base, and both changed production files have zero source-context errors before and after (`final-source-parity.json`).

| Classification | Exact failing cases | Evidence | Reproduced cause |
| --- | --- | --- | --- |
| base/env | 5 | `base-selected-env.tap` | E10 census debt and NX86 Linux prctl supervisor |
| base/env | 1 | `base-i1e-tap.tap` | I1e activation /proc census and retained timer |
| base/env | 2 | `base-nx07-exact.tap` | NX07 Linux-only NX75 supervisor |
| base/env | 4 | `base-nx75-exact.tap` | NX75 Linux supervisor and resulting startup hold timeout |
| base/env | 3 | `base-pages-exact.tap` | Existing source-context publication refusals; changed source files add zero source-context errors |
| base/env | 3 | `base-nx83-exact.tap` | NX83 existing event barrier/input lifetime failures |
| base/env | 1 | `base-i18n-exact.tap` | Existing i18n baseline ratchet; changed-file finding fingerprints unchanged |
| base/env | 1 | `base-i1a-exact.tap` | I1a /work durable fixture path |
| base/env | 1 | `base-server-i1e-exact.tap` | I1e server /proc/self/task fixture path |
| base/env | 3 | `base-nx140-exact.tap` | NX140 child resource/RSS baseline and resulting fault-observer assertions on native arm64 |
| base/env | 7 | `base-nx143-exact.tap` | NX143 existing 503 service_unavailable fixture responses |
| base/env | 1 | `base-nxzcap-exact.tap` | NXZCAP existing groupRealPlayers expectation: 2 actual versus 0 expected |


The I1e activation worker retained its census timer after the missing /proc failure. After all its subtests had reported, only that owned worker and its three descendants were stopped so selection could continue. `worker-timeout.json` records identities and cleanup. The bounded base TAP probe reproduces the same ENOENT /proc failure and hang (`base-i1e-tap.tap`, `base-i1e-tap.lifecycle.json`). These base/environment results do not count as NX215 deliverable failures under the Mac test rule.

## TASK 5 / A4 native GPU evidence

Command: `node $OUT/capture.mjs` (`gpu-final.log`, exit 0), with a finite outer timeout. The throw-away script remains outside Git. It imports acquireGpu/gpuChromeArgs from the repository, holds the shared native GPU lease, launches one browser through PW_PATH/CHROME_PATH, and serves this checkout on an ephemeral loopback port. It uses the QA import map, imports the actual Home scene module, validates the apartment placement without photoId using validLayoutV2, and selects a real slot:wall band.

The 160x160 JPEG is self-drawn with canvas and is 2020 decoded bytes. Captures render the scene directly into a WebGLRenderTarget with a fixed camera after the default decoder resolves, then read target pixels. The frame rectangle comes from the projected authored photo-part corners. The game is not booted; the GPU identifier comes directly from `renderer.getContext()` / `UNMASKED_RENDERER_WEBGL`, with the exact native Metal renderer string retained in `shots/metrics.json`.

| Tier | Frame rectangle | Area | After/before mean absolute RGB difference | Before/repeat noise | Calls | Triangles | Page/console errors |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | x431 y328, 98x66 | 6468 | 0.42739156268568035 | 0 | 13 | 796 | 0 |
| 3 | x431 y328, 98x66 | 6468 | 0.4273907542815106 | 0 | 13 | 840 | 0 |

Both tiers pass area >=400, difference >8/255, noise <2/255, calls <=128 and triangles <=10000. These are isolated Home scene measurements with native GPU pixels. Final capture source hashes match the tested production files.

Six PNGs are retained under `shots/`: `tier-1-before.png`, `tier-1-beforeRepeat.png`, `tier-1-after.png`, and the equivalent three tier-3 files. Metrics include tier, GPU string/source, frame corners/rectangle, differences/noise, calls/triangles, tile size, quad matrix and errors. Initial capture evidence remains in `shots-initial/`.

## A5 scope, brands and delivery

Changed-file scanBrandText: 0 hits. Only the four WRITE_SET files are delivered, with no incidental edits. `audit-final.log`, `scope.json`, `brands.json`, `scope-stat.txt` and `scope-untracked.txt` retain the final checks; the Home import graph is unchanged. The original admission REQUIRES_NOT checks apply before implementation; photoTiles is now present as required by Provides.

Final self-review: `$OUT/self_review.md`, mapping every TASK 1–5 and A0–A5 requirement to exact commands/evidence. The report in docs is identical to `$OUT/NX215_REPORT.md`. The final source commit is recorded in `$OUT/commit.txt` and uses the requested Vietnamese message and co-author trailer.

## Gaps

Guests see paper for photos hung after their join until rejoin, because poll/move/leave do not carry tiles. NX214 server transport and phone binding are exercised here through the agreed room/layout fixtures and remain outside this package.

## NX215 (2026-11-12)

- Preserve the instanced paper face and material-port census; attach one separately owned photo quad only after decode succeeds. This keeps every photo-free geometry/resource signature stable.
- Put ImageBitmap orientation in the decoder options, then use an sRGB texture with centered repeat/offset cropping. Rectangular frame dimensions must preserve image proportions.
- A build generation rejects stale async images even when a layout changes A -> B -> A. Close stale bitmaps and close current ones when their tracked texture is disposed.
- Join-only image payloads need a host session cache across poll/move/clock updates. Guard owner fills by owner/viewer/epoch, deduplicate pending reads and bound attempts for the session.

STATUS: GO
