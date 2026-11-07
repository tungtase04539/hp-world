# X0e — KTX2 texture pipeline

The game does not import these modules. XB3 supplies the opt-in material integration later. Sources stay unchanged; processed PNGs, QC, contacts and KTX2 outputs belong outside the code checkout. The encoder is the unmodified Apache-2.0 basis_universal `v1_50_0_2` release, commit `b76a431c6a39c07fe8bb2edf1cbf44781150ed6b`. Its licences, upstream path map, hashes and used API are in `tools/vendor/basis/VENDOR.json`. Upstream has no NOTICE. Encoder tools are excluded from Pages.

## Policy and processing

`tools/gfx/tex_rules.json` is the policy source. It holds class tokens, explicit XD2 class mappings, XD1 overrides, hero rules, processing radii, encoding parameters, runtime worker/anisotropy policy and quality gates. `js/gfx/budget.js` supplies every resolution and memory allowance. Tools import that table; no second budget table exists.

XD1 overrides matching token keys: `roughness → rough`, `metalness → metal`, `normalStrength → nrm`; its dark/light albedo colours supply the sRGB luminance bounds. Height gain remains XD5 where XD1 supplies no gain. The explicit XD1 hero aliases are `wall.stucco_french → wall.stucco`, `ground.stone_paving → ground.stone`, and `wall.mould_trim → trim.sheet`; these supplement the five XD5 id prefixes. The rule therefore also recognises corresponding XD2 materials. It deliberately promotes more materials than the prefix list alone.

Processing uses Float32 linear RGB planes:

1. Half-offset on the enabled axes; feather the seam cross over 128 px at 2048; blend tangent patches at two scales; remap their histograms. `tiling: true` repeats U/V, `"u"` repeats U only, and false repeats neither. QC compares seam p95 against interior p95 and refuses a ratio above 1.5. A final seam check after de-lighting prevents plane removal from opening an edge again.
2. Remove a fitted luminance plane on top-view ground. Divide by the Gaussian low-pass at sigma 256 px, retaining 15% of that lighting. Three variance-matched box convolutions approximate the Gaussian in linear light. Apply a single exposure scale where the mean lies outside the class range, then clamp luminance and log the percentage. Designed decals, masks, posters, cut atlases and cards retain their lighting and RGB; their range check is a report only. Dark cutout voids retain their luminance during de-lighting.
3. Height is luminance minus the Gaussian at sigma 24 px, times `hgt`; invert the classes listed in the rules. Apply Sobel times `nrm`.
4. Estimate AO with eight height horizons at distances 1, half-radius and radius 16 px; scale all spatial radii with the source resolution. Roughness is `lerp(rough[0], rough[1], 1 − AO)`.
5. The rust/paint detector uses saturation above 0.25 and hue 10–40 degrees for the specified metal classes. Alpha stores class metalness reduced by that detector.
6. Detect neutral, low-variance trim separators near nominal strip boundaries, retain measured pixel bounds and normalised inset bounds, and inset 6 px at 2048. Detection failure emits `STRIP_NOMINAL_FALLBACK`; missing authored strip counts emit `NO_NOMINAL_STRIPS` rather than inventing counts.

All spatial numbers above come from the rules. QC records before/after seams, gradient, exposure/clamps, alpha coverage/meaning, measured strips and CPU stage times. `seam_reject` and `quality_reject` rows never enter the output manifest.

## Packing contract for XB3 and XB2

| Map | RGB / RGBA channels | Encoding | Transfer |
|---|---|---|---|
| `albedo` | RGB colour; A according to `alphaMeaning` | ETC1S + BasisLZ | sRGB RGB, linear A |
| `nrao` | R = normal X, G = normal Y, B = roughness, A = AO | UASTC + RDO + Zstandard | linear |
| `mask` | R copied into RGB; opaque A | ETC1S + BasisLZ | linear |

Normal X/Y are stored as `n * 0.5 + 0.5`. Reconstruct Z as `sqrt(max(0, 1 − x*x − y*y))`. Tangent +X points right; OpenGL tangent +Y points towards image row zero. The encoder's normal-map and renormalisation modes are never used: B/A carry numeric material data. Resizing keeps RGB and AO independent, so AO never acts as alpha coverage during filtering.

`alphaMeaning` is `cutout`, `metalMask`, `coverage` or `none`. PNG alpha takes precedence over a metal mask; `alphaFromDark` uses de-lit luminance below 0.12. A cutout that also requests metal masking retains constant class metalness and logs `CUTOUT_KEEPS_CLASS_METAL`. XB3 must branch on the meaning, never treat metal alpha as opacity. Decals have no `nrao`; their RGB is premultiplied in linear light before sRGB encoding. The DFD premultiplication flag is annotated because this encoder exposes no setter for that metadata. Set the consuming material's premultiplied-alpha blending appropriately.

FULL and LITE are independently encoded from resized processed pixels; LITE is never transcoded from FULL. Colour resizes integrate in linear light; numeric maps use Lanczos with AO separated. Encoder mips use the Lanczos3 filter down to 1×1. Its wrapping setter is global: U-only images use clamped mip filtering after their U boundary has been repaired, preserving the V edge of the sheet.

ETC1S uses compression level 1 for opaque colour, 4 when alpha is present, and 2 for masks; UASTC uses level 2, RDO lambda 0.05 and dictionary 4096. Quality gates at mip 0 and mip 2 use the game's runtime transcoder in Node. Opaque albedo requires luma PSNR ≥32 dB; decals ≥30 dB and alpha-0.5 coverage mismatch ≤1%; masks ≥34 dB. `nrao` requires mean normal angle ≤3°, p99 ≤12°, roughness/AO PSNR ≥36 dB. Cutouts also require coverage mismatch ≤1%. Thresholds are never adjusted automatically. The GPU probe applies the required 45 dB gate to all four RGBA channels and reports RGB and alpha PSNR separately. It additionally checks alpha-0.5 coverage within 1%. ETC1S-to-BC7 alpha interpolation can differ from direct RGBA32 decoding near soft edges; any case below 45 dB remains a failed gate in the evidence and report.

## RGBA probe follow-up (X0eFFU)

The probe now stores gzip-compressed GPU RGBA8, Node RGBA32 and (for BC7 albedo) Node BC7 blocks beside `probe.json`, with SHA-256 for each uncompressed buffer and the source KTX2. `ktx2_probe_review.mjs` reads those files, verifies their hashes and replays every RGBA verdict. Aggregate PSNR alone cannot establish the cause; an old probe without raw readbacks is refused by the reviewer. The historical X0eF raw evidence was not attached to X0eFFU, so its two cutout sources were reprocessed with unchanged tools/rules. All seven failing RGBA measurements reproduce the historical report.

For those seven cases, GPU alpha matches independent decoding of the exact BC7 mode-5 blocks byte for byte. The error is ETC1S-to-BC7 alpha palette approximation relative to direct RGBA32 decoding, including soft edges and neighbouring hard alpha texels in the same block. In each case 100% of alpha squared error lies in 4×4 blocks with soft or mixed alpha; constant all-zero/all-255 blocks contribute none. It is not premultiplied FBO readback: the probe uses `NoBlending`, and alpha association cannot change alpha. No unpremultiplication correction is applied.

`nodeComparisons[].alphaTolerance` records the measured bounds below, a reason, `withinBounds`, `diagnosticOnly:true` and `waivesRgbaGate:false`. They apply only to the recorded UID/map/variant/mip, BC7 cutout target and exact source KTX2 SHA-256. They also require RGB ≥45 dB and zero GPU-versus-BC7 alpha delta. These diagnostic bounds never change `pass` or `scoredPsnr`; all seven cases still **FAIL RGBA ≥45 dB**. New inputs or targets require new measurements.

| UID (XD5/) | Profiles | Variant/mip | Alpha PSNR minimum dB | Max alpha delta | Coverage mismatch maximum |
|---|---|---|---:|---:|---:|
| door_grille_folding_a | T3, T2 | full/0 | 38.75 | 39 | 0.318% |
| door_grille_folding_a | T2M | lite/0 | 39.49 | 39 | 0.131% |
| door_grille_folding_a | T1, T0 | lite/1 | 39.52 | 39 | 0.058% |
| trim_civic | T1 | lite/1 | 38.34 | 39 | 0.169% |
| trim_civic | T0 | lite/2 | 36.64 | 39 | 0.120% |

```sh
node tools/qa/gfx/ktx2_probe_review.mjs --probe /work/evidence/x0effu/final/probe.json --out /work/evidence/x0effu/final/review.json
```

Exit 1 preserves the measured gate failures. `--annotated-probe <file>` writes a copy with per-case diagnostics/tolerances when reviewing a capture made before annotations were added. Raw captures and their original verdicts remain available.

`XD5/door_grille_folding_a` is `mat / door.shutter` with `alphaFromDark`, not a class that disables derivation. Its FULL processed normal X/Y ranges are 111–145 / 114–142, roughness 86–108, AO 160–255 (8-bit). Only 18.54% of normal pairs are exactly (128,128). The contact sheet has subtle derived relief, not uniform normal/roughness; no flat-cutout rule or height-derivation bug was found. The rule's height/normal strengths remain unchanged.

## Resolution and residency

This table is rendered from the owner budget in the report; the values here describe its current policy, not a second implementation source.

| Profile | File | Material long edge | Hero long edge | `gfx2TexMiB` |
|---|---|---:|---:|---:|
| T3 | FULL | 1024 | 2048 | 384 |
| T2 | FULL | 1024 | 1024, drop FULL mip 0 | 256 |
| T2M | LITE | 512 | 1024 | 96 |
| T1 | LITE | per-row `lite`: 512 or 256 | treated as normal | 48 |
| T0 | LITE | 256 | treated as normal | 16 |

No upscale; retain the aspect ratio and drop whole mip levels. A mask uses one smaller size. Decals, posters and cards have no hero promotion. The T2 hero tradeoff downloads the 2048 FULL file and discards its top level before upload; the report measures sample level payloads and estimates the hero-list download cost.

`tex_budget.mjs` reports both desktop BC7 and phone ASTC/ETC2 caps for every profile. Its 40-material + 20-decal/poster worst case is a stress selection, not a claim all textures fit concurrently. It exits non-zero above the owner budget and reports the extra mip reduction that fits. XB3 must test its actual resident cell set with one `fitsBudget(rows, profile, caps, budget)` call.

## Runtime API

```js
import { BUDGET } from './budget.js';
import { createTextureSystem } from './textures.js';
// policy is supplied by XB3 from the sizes/runtime sections of tex_rules.json.
const budget = { profiles: BUDGET, rules: policy };
const tex = createTextureSystem({ renderer, profile: 'T2', budget, manifest });
await tex.ready;
const colour = await tex.load('XD5/wall_plaster_white_a', 'albedo');
const array = await tex.loadArray(rowsForOneCompatibleClass, 'nrao');
tex.stats();
tex.info();
// End of cell/system lifetime:
tex.dispose();
```

`manifest` may be an object or a same-origin URL; rows can also be passed directly to `load`. Pure helpers accept the same budget context. `pickVariant` also accepts the owner profile table alone for consumers that need no runtime worker policy. Runtime imports are restricted to Three and `js/gfx`; policy is injected, so the browser never reads tooling files. The default transcoder URL is module-relative and retains a Pages base path. Manifest file hashes are appended to texture URLs to keep immutable caches distinct across revisions. Imports are inert. Creation initialises one KTX2Loader; its workers do all transcoding. Worker limits and anisotropy come from policy. Linux capability filtering in the vendored loader can disable software-emulated ASTC/ETC; `info().caps` reports the effective choices.

`loadArray` requires equal map kind, target enum, dimensions, mip count and wrap. It copies each mip into layer order and disposes its temporary individual textures. Independent `load` results stay resident separately. Each worker receives its own copied input buffer, preserving FileLoader cache and network buffer ownership. Residency counts actual mip bytes and validates them against block rounding and depth. Dispose releases owned textures/workers and removes only its own `window.__hp.gfx.tex` diagnostic key.

## Catalogues, output and cache

Adapters cover XD5's object index/material/decal tables, XD2-f123's token/image index, XD2-f456's token references, the array index of xd2-f789, and XD2-F10-12's image index plus textcheck records. Kind mappings follow the task; XD5 material rows with authored strips become trims. Concept images, `img/raw`, `img/rejected` and unindexed images are excluded. Dimensions, alpha presence and source SHA-256 originate in `listing.json`; size disagreement is a refusal. Every listing PNG is represented by an accepted row or a reasoned exclusion, including a refusal with a machine code.

Visual text checks are mandatory. Accepted records are reduced to author/date/result tags. A plain `status: ok` is insufficient. The adapter accepts `qc/textcheck.json` keyed by local image id, with `{ "by": "<actual reviewer>", "at": "YYYY-MM-DD", "result": "pass" }` backed by the original record, or the existing per-row/package index check fields. Missing or incomplete records remain `NO_VISUAL_CHECK`; documented failures use `VISUAL_CHECK_FAIL` under the rule below. The xd2-f789 host record and owner deferrals are recorded in the X0eT section. An unrecognised historical QA schema needs an explicit adapter mapping after its original file is available. Some XD2 trim indexes omit authored strip counts and need XB2's bounds before strip-specific use.

The worker pool counts a 286 MiB encoder heap, Float32 working planes, the runtime decoder and headroom. Default jobs are `min(4, cpus−1)` capped by available memory. Cache keys include source hash, all row parameters, rules, the owner budget, tooling source and encoder identity. Each source is hashed and its PNG metadata checked again at run time. Write temporary files and atomically rename; a row cache is committed only after all FULL/LITE maps verify. On resume, validate hashes of all cached outputs. Targeted reruns preserve other rows only when their cache remains valid under the current tools/rules.

Output layout:

```text
<out>/assets/gfx/tex/<lowercase-pkg>/<id>.<albedo|nrao|mask>.ktx2
<out>/assets_lite/gfx/tex/<lowercase-pkg>/<id>.<albedo|nrao|mask>.ktx2
<out>/textures_manifest.json
<out>/processed/<pkg>/<id>.<map>.png
<out>/qc/<pkg>/<id>.json
<out>/contacts/<pkg>_<id>.png
<out>/.cache/<pkg>/<id>.json
<out>/samples_table.json
```

Contacts show source / processed albedo / reconstructed normal on the first row; roughness / AO / decoded colour on the second; a 2×2 repeat below for tiling rows. Metal-mask alpha is data and is displayed as opaque RGB in these previews. Coverage/cutout and premultiplied decals are composed in linear light over the grey contact background; the stored PNG channels are unchanged. Raw PNG viewers may instead treat numeric alpha as opacity. PNGs are evidence only. Never copy them into code or asset-storage publication.

Content manifest version 1:

```json
{
  "version": 1,
  "rulesHash": "sha256-of-canonical-rules",
  "encoder": { "tag": "v1_50_0_2", "sha256": "encoder-wasm-sha256" },
  "files": [{ "path": "assets/gfx/tex/xd5/example.albedo.ktx2", "bytes": 123, "sha256": "file-sha256" }],
  "rows": [{
    "uid": "XD5/example", "kind": "mat", "class": "wall.plaster",
    "tiling": true, "tileM": 2, "hero": false, "lite": 512,
    "alphaMeaning": "none",
    "maps": { "albedo": {
      "full": "assets/gfx/tex/xd5/example.albedo.ktx2",
      "lite": "assets_lite/gfx/tex/xd5/example.albedo.ktx2",
      "w": 1024, "h": 1024, "levels": 11, "layers": 1
    } },
    "provenance": { "source": "ai:gpt-image-2.5-sunburst", "ledgerTag": "bulk:example",
      "visualTextCheck": { "by": "Claude Design", "at": "2026-11-05", "result": "pass" } }
  }]
}
```

`files` must include both variants. Map dimensions/mip count describe FULL; derive LITE through policy. Optional `strips` retains the measured original pixel boundaries and normalised inset coordinates. `lite` preserves the authored T1 limit; absence falls back to class policy. No `meaning` or `desc` is published.

## Commands and host runbook

Local generated-image tests require only the prebuilt dependencies:

```sh
node --import ./tests/net/register.mjs --test tests/gfx_ktx2*.test.mjs
node tools/gfx/texproc.mjs --row example --catalog normalised.json --src-root source --out processed --size 1024
node tools/gfx/ktx2_pack.mjs --in processed.png --kind albedo --out example.albedo.ktx2
node tools/gfx/ktx2_pack.mjs --array XD5/a XD5/b --catalog normalised.json --processed-root output/processed --kind nrao --out class.nrao.ktx2
node tools/gfx/ktx2_verify.mjs --in example.albedo.ktx2 --reference processed.png --kind albedo --out qc.json
node tools/gfx/tex_budget.mjs --catalog normalised.json --out budget.json
node tools/qa/gfx/ktx2_probe.mjs --out /work/evidence/x0e/out --evidence /work/evidence/x0e
```

For an array, all input layers need the same size and map kind; verification accepts a reference per layer through its API. For decal CLI packing, add `--premultiplied` and verify with `--decal`; the reference PNG must already be premultiplied.

On the host, restore the complete original package directories and provide the missing provenance records first. The original token filenames and the attach-safe `tk` aliases are both listed in the report; tooling accepts the original and attach-safe extra-token filename. Keep listing.json with the restored original package directories. Do not modify or resample source PNGs.

```sh
node tools/gfx/ingest.mjs --plan --design C:/Users/Admin/hp-world-work/gfx/design --measurements C:/Users/Admin/hp-world-work/gfx/x0e-evidence/samples_table.json --out C:/Users/Admin/hp-world-work/gfx/plan.json
node tools/gfx/ingest.mjs --run --design C:/Users/Admin/hp-world-work/gfx/design --src-root C:/Users/Admin/hp-world-work/gfx/design --out C:/Users/Admin/hp-world-work/gfx/ktx2 --jobs 3 --contacts
node tools/gfx/tex_budget.mjs --catalog C:/Users/Admin/hp-world-work/gfx/plan.json --out C:/Users/Admin/hp-world-work/gfx/budget.json
```

Inspect every generated contact sheet with Claude. Check colour/normal strength, designed stains, transparent openings, trim bounds, and the 2×2 repeats. Refused rows or inadequate visual checks require source/QC follow-up, never threshold or budget relaxation. Repeat the same run after interruption; completed valid rows skip. Estimates are sums of measured encode seconds per megapixel; host CPU speed and effective parallelism must be measured separately.

Publish after successful ingestion and visual review:

1. In an `assets-storage` checkout, add only the verified `assets/gfx/**` and `assets_lite/gfx/**` files in one commit. Never publish `.cache`, processed PNGs, contacts or source rasters.
2. In the serialized repin queue, after A20/A22, copy the matching `textures_manifest.json` to `content/gfx/textures.json` and repin `ASSETS_SHA` together. Never have two repins in flight.
3. Run `node tools/check_assets.mjs` with the asset-storage commit available locally. The KTX2 add-on validates version, paths, uniqueness, FULL/LITE twins and every row reference, then reads all pinned blobs with one `git cat-file --batch` to check bytes, SHA-256 and KTX2 magic. An absent content manifest returns `{files:0}` today.
4. REL2/XB11 must add the transcoder WASM row `lib/jsm/libs/basis/*.wasm`, the runtime content row `content/gfx/textures.json`, and paired KTX2 handling for `assets/gfx/**` / `assets_lite/gfx/**` in `tools/build_pages.mjs` and the Pages manifest. Ship the adjacent runtime licence under that owner's policy. JS is already covered by `js/**/*.js` and `lib/**/*.js`. Never publish `tools/vendor/**`.

From the prepared `assets-storage` worktree, after the contacts and quality gates pass, these PowerShell commands stage both variants in one storage commit:

```powershell
$gfxOutput = "C:/Users/Admin/hp-world-work/gfx/ktx2"
$textureManifest = Get-Content "$gfxOutput/textures_manifest.json" -Raw | ConvertFrom-Json
foreach ($file in $textureManifest.files) {
  $targetFile = Join-Path (Get-Location).Path $file.path
  New-Item -ItemType Directory -Force (Split-Path $targetFile) | Out-Null
  Copy-Item -Force (Join-Path $gfxOutput $file.path) -Destination $targetFile
  git add -- $file.path
}
git commit -m "X0e: xuất texture KTX2 bản đủ và lite"
git rev-parse HEAD
```

When the serialized repin queue reaches this package after A20/A22, run the following in the code checkout, update `ASSETS_SHA` to that reviewed storage commit through the queue's normal repin procedure, then check and commit the manifest and pin together:

```powershell
Copy-Item C:/Users/Admin/hp-world-work/gfx/ktx2/textures_manifest.json -Destination content/gfx/textures.json
node tools/check_assets.mjs
git add -- content/gfx/textures.json js/assets.js
git commit -m "X0e: ghim manifest texture KTX2 đã kiểm"
```

`sw.js` already treats `.ktx2` as a heavy immutable asset. No service-worker cache bump is needed. This package edits neither publication tooling nor the asset pin.

## X0eT / X0eT2: xd2-f789 visual record (07/11/2026)

Host Claude reviewed the 88 texture candidates on 06/11/2026: 83 passed and five failed. The supplied `qc/textcheck.json` is used unchanged, retaining the actual reviewer and date in provenance. Decision B (X0eT, owner, 07/11/2026) accepted 68 rows (59 materials and nine decals) and deferred 15 hero plaster/trim rows for the former family residency bound. Decision C after XB3R (X0eT2, 07/11/2026) accepts those 15 materials: all 83 reviewed passing rows are now accepted (74 materials and nine decals). The catalogue has no `NO_VISUAL_CHECK` or `DEFERRED_RESIDENCY_BUDGET` exclusions; exactly five xd2-f789 refusals remain. The 14 ordinary xd2-f789 exclusions are unchanged. The generic owner `--deferrals` mechanism stays available, with no active list since X0eT2; `tools/gfx/catalog_deferrals.json` is removed.

Build from a design copy containing the reviewed `xd2-f789/qc/textcheck.json`, without a deferrals flag:

```sh
node tools/gfx/build_materials.mjs --design <reviewed-X0e-design> --xd6 <XD6> --out content/gfx
```

The five `VISUAL_CHECK_FAIL` ids await redraw and another actual visual check:

- `gfx_xd2_civ_acp_panel_silver`
- `gfx_xd2_civ_brick_red_paver_yard`
- `gfx_xd2_civ_cement_tile_pattern`
- `gfx_xd2_civ_washed_stone_beige`
- `gfx_xd2_mkt_concrete_floor_stained`

When `visualRecord()` returns null, only an object selected from `source.visual_text_check ?? source.textCheck ?? textcheck[id]` with a reviewer (`by`/`checked_by`), an explicit `at`, and a result matching `/^(fail|reject)/i` produces `VISUAL_CHECK_FAIL`. Missing records, other ids, missing reviewers or dates remain `NO_VISUAL_CHECK`; string records retain their existing rules. Refusals retain `{pkg,file,reason,refused:true}` and textcheck notes never enter generated output. Accepted-row fields and `visualRecord()` are unchanged.

The X0eT ingest comparison (560/643 rows, 88/5 refusals, `budget.pass:false` in both independent stress estimates) is historical evidence, not the used-residency capacity gate. XB3R's `--selection used --residency reduced` counts actual core kit rows plus ground, masks and facade decal reserves; its all-83 what-if passes all ten profile/caps combinations with existing owner budgets. The current kit resolver selects none of the xd2-f789 wall/trim rows, so accepting the 15 adds no resident rows. See `docs/X0eT_REPORT.md` for decision B, `docs/XB3R_REPORT.md` for the capacity model, and `docs/X0eT2_REPORT.md` for the regenerated plan and exact delta.

Accepted ≠ visible: host KTX2 publication ingest is pending, and the kit resolver does not reference xd2-f789 rows yet. XB3 continues using token colours until publication; kit wiring also requires a new budget check against XB3R's what-if (b). Host publication uses the runbook above, followed by the quality probe, storage commit and serialized manifest/asset repin after A20/A22, plus REL2/XB11 Pages rows. The 24 accepted alpha rows (15 cutout, nine coverage) listed in `docs/X0eT_REPORT.md` remain mandatory publication probe cases and the unchanged X0eU redo allowlist after X0eT2. None of the 15 newly accepted rows has alpha or belongs to that list. The existing RGBA 45 dB gate remains binding.

## sharp on the host

`sharp` is the pinned `0.35.5` dependency in `server/package.json` and `server/package-lock.json`. The host's normal `npm ci` in `server/` provides `server/node_modules/sharp`; `tools/gfx/texproc.mjs` first tries root `node_modules`, then resolves through `server/package.json`. Do not install dependencies in the offline box; use supplied dependencies when present.

Without sharp, the six image/ingest cases of `tests/gfx_ktx2.test.mjs` skip with an explicit dependency message. Format, adapter, storage, encoder/vendor and offline readback checks still run. Only `MODULE_NOT_FOUND` naming `sharp` from loading texproc triggers that skip; failures while importing the other processing modules remain failures. A missing-sharp simulation in X0eFFU confirms that static/vendor checks execute.

## X0eFFUFU: cutout encoder research and stored normal review

Keep the GPU RGBA ≥45 dB gate. With unchanged processing and alpha/mips, ETC1S effort 5 still fails the same seven grille/trim cases (42.305–44.373 dB); grille FULL also fails the source coverage gate at 1.142216%. UASTC level 2 without RDO passes all ten albedo/profile BC7 comparisons (minimum 50.054588 dB), with source quality checks at L0/L2 passing. These four trial files cost 7,142,370 bytes versus 1,144,258 for ETC1S. This is an owner research candidate: current albedo verification requires ETC1S/BasisLZ, and UASTC target selection/prediction needs separate ASTC/ETC2/BC3 validation. No shipping encoder, runtime, rules or vendor changes accompany the research.

`tools/qa/gfx/ktx2_encoder_research.mjs --rows <normalized-rows.json> --baseline <ingest-out> --evidence <external-dir>` creates both candidates and records source metrics, hashes, settings and byte costs outside the catalog. Rows must point at the original PNGs matching their listing SHA. Run `ktx2_probe.mjs` serially against each candidate output, then replay `ktx2_probe_review.mjs`. Its independent BC7 mode-5 alpha decoder only applies to ETC1S; UASTC is still scored against stored RGBA32 with the unchanged gate. QA array fixtures remain ETC1S. See the seven-case table, source L0/L2 replay and target limitations in `docs/X0eFFU_REPORT.md`.

`tools/qa/gfx/ktx2_normal_review.mjs --rows <rows.json> --out <ingest-out> --evidence <external-dir>` measures stored nrao PNGs and available KTX2s, reports population std in bytes and normalized XY, and writes neutral Lambert 80-degree grazing previews without normal gain. PNG normal std X/Y: trim_civic 1.497040/2.053029 bytes; newly attached stucco_ochre 0.915223/1.185701. Native crops show weak relief; distant/small swatches lose it. Strength and roughness changes for door.shutter/cutout trims belong to XB3. Check `classTokens()` precedence: primary XD1 overrides replace row normal/roughness tokens.

The QA runner now drains FileLoader fetch bodies before Three wraps their streams and waits for network idle; aborts/errors are counted and rethrown. The baseline rerun completes all 32 FileLoader fetches with zero request failures; all 22 score/verdict/buffer hashes match the capture before the change. This is QA transport handling only. The seven baseline RGBA failures and 88 xd2-f789 NO_VISUAL_CHECK rows remain open; host Claude owns actual visual review and `{id:{by,at,result}}` records.


## X0eU — tier split chưa được nhập (06/11/2026)

Quyết định owner: UASTC cho albedo cutout FULL ở TIER2–3, ETC1S cho TIER0–1 và mọi profile/đường LITE. Candidate đo trên hai UID grille/trim thêm4.831.971byte tải PC, lite+0, nhưng **không được ship** do chặn `js/gfx/materials/library.js` đang ngoài phạm vi sửa.

Pool hiện chốt target ETC1S theo kind/size trước khi biết encoding của row. UASTC có thể chọn ASTC/BC7 khác format array; ép nó vào ETC2/BC3 để giữ pool cũ làm RGBA45 trượt (FULL L0 grille/trim: ETC2 38,37/39,27dB; BC3 41,01/41,88dB). Cùng file đạt BC7 51,94/54,02dB và ASTC 61,91/57,04dB. Source quality hoặc test load/upload xanh không thay được gate đủ4kênh này.

Vì task yêu cầu dừng nếu cần sửa library.js, runtime, encoder, verifier, texture policy và tests vẫn nguyên trạng. Candidate/allowlist/biến thể KTX2 chỉ giữ trong `/work/evidence/x0eu/`; không có lệnh tier-split sản xuất mới ở commit này. Cần owner XB3 phối hợp plan pool/target theo variant, truyền target vào loader, kiểm capacity/residency và fallback rồi mới phát hành. Các lỗi ETC1S điện thoại và pin storage thiếu trong hộp vẫn mở. Chi tiết exact diff, số byte, số đo và kiểm thử: `docs/X0eU_REPORT.md`.
