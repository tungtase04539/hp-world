# NPCM5 — variants and cream correction

Code commit: `ce1d38d8ba64bfd04aba720f89efc15e16db8d40` on `mac/NPCM5`. Pinned BASE captured before edits: `a021137dc3228190ac39ea6e40b965be21f562f1`. All comparisons use that SHA. The final report commit is recorded in `$OUT/commit.txt`.

Workspace: `/Users/macstudio/hp-world-work/macq/wt/NPCM5`. `$OUT` = `/Users/macstudio/hp-world-work/jobs-out/NPCM5`; `$INPUT` = `$OUT/NPCM5-in`. Native arm64, Node 24.22.2, Blender 5.2.3. Start: 2026-11-12 10:32 UTC. This deliverable remains dormant until NPCM7; no in-game, browser/GPU, performance or owner visual-approval claim.

## Inputs and admission

Archive SHA-256: `157f698455c4c2d8d59670cbe3823688981284df6d4acb2701f596e0b788045c`. Checksum verification and rejection of absolute paths, `..`, symbolic/hard links and special entries finished in 0.067 seconds for 22 members. The first extraction attempt used an unsupported system-Python `filter` argument and exited 1 before extracting; the safe second attempt completed. Evidence: `attachment-verification.json`, `logs/bootstrap-notes.md`.

A0 tools, all 21 manifest hashes, and A1 contracts passed. The job was admitted by the trusted dependency gate; no admission marker was synthesized. Local HEAD at dispatch is the NPCM4 merge, and all required APIs/schema signatures were independently checked by `check.mjs requires a021137dc3228190ac39ea6e40b965be21f562f1`. Full input hashes are in the unchanged `$INPUT/MANIFEST.json`; trial_f L1 and manifest are byte-identical to the repo fixtures (`fixture_provenance.json`). L1 SHA: `0351bad80bbd745e41b1f9e5fffb115046a65dece0a3040009705c943600a999`.

## Runtime and TASK coverage

| TASK | Result and evidence |
|---|---|
| 1 | `npcm-variants/1` data and `createNpcmVariants` extension expose attach/update/detach/dispose; no game imports changed. Provides checks and inert constructor pass. |
| 2 | Uses `attachHelmet` on Head at hero/l0/l1, without a PartTint dependency. Riding sets vehicle/role defaults; hidden headwear follows the visible helmet; detach restores source geometry. Real trial_f through NPCM4, TIER 0–3: 364 head-weighted vertices above the rim, 0 outside the actual triangle shell, max normalized radius 0.880001; 149 checked vertices compressed. Original geometry/positions restored exactly on unmount, release and dispose; concurrent actors remain independent. |
| 3 | U and P use a procedural eight-panel Ø1.00 m canopy, .85 m shaft, on S_RH; token colour and shared geometry/material lifetimes tested. R never gets an umbrella. Over 31 real Walk samples / 1 second for both U/P: lowest clearance 0.216229 m, maximum horizontal distance 0.079034 m, maximum tilt 3.34e-8 rad. All 31 poses used the npc5 `frame.hold.right` path at dt=0. Riding/shelter/dry conditions hide it and restore the hand props. |
| 4 | Injected `loadPart` is `read(file, {signal})` plus `.parse(bytes, context)`, or `{read, parse}`; SHA/length precede parsing. Socket mounting, null-file pending reasons, corrupt-hash rejection and late completion after detach are covered. File-null NK1h/NK1i descriptors remain pending. Shipped left-hand sockets follow D4 and are checked in the regression. |
| 5 | `tintmask.py` builds UV-continuous edge islands after the strict shared weld, gates islands by 3D height/front bands, then uses seeded Lab clustering minus hands/face skin, and 2 px dilation. R8 labels at base texture size plus full island/region tables. Meshopt decode uses `inspectGLB` and an OUT-only plain GLB with identical bindReceipt. Trial_f hero: 1024×1024, 1158 islands, SHA `88e8e938f25dd2fe125481f1b8deef5a912e96ecd39c290462ad3b97021df3a7`. The extra L0 check also produces a 256×256 R8 mask (SHA `803f282e794b3f540149c4811d87443e47f3241522f839cb1ae3ddb7037ad41a`) using the sibling tile256 texture. The quantized hero has 3 collapsed/duplicate faces; the analysis copy partitions and rasterizes their original UVs separately so the strict weld never loses UV corners. Runtime tint uses one shared program key and fixed uniforms, with immutable mask textures configured/upload-marked only once; untouched materials stay unchanged. Extras use it at hero/l0 via `frame.tintMask`; L1 tile masks are NPCM6. |
| 6 | Both actual rigged inputs corrected before export, without re-exporting any rig. Sampling uses front crop, region height/width band, contour-aware border flood and dE76≤14 to c-cream; ≥2,000 pixels required. a/b shift plus L median ratio clamped .8..1.25; actual encoded PNG medians satisfy dE2000≤3. Splice preserves all original BIN bytes, all old bufferViews, joints/bind/animation and unrelated JSON bytes. Only image reference/MIME and buffer-length/new-view bookkeeping change. Full source buffer is retained; corrected GLBs are deliberately larger offline inputs. |
| 7 | Four extras over K1/K2, one base per zone, scale .94–1.06. `lookFor(extraId).heightM = crown * heightScale`; `frame.extra` applies it, supports clearing, and persists across LOD. Actual fixture height within 1 cm; named rows never scaled. |
| 8 | `wearGift(root, gift)` accepts rigid hats at WORK in token colour; hides while riding, survives LOD, and reports failed loading. Scarf/other returns `NPCM_WEARGIFT_BAKED`; COMMUTE is refused. |
| 9 | `extras.mjs check` and `validateExtras` share the validator. Labelled red controls cover named identity, duplicate zone/base, height, token and correction pin. Shipped four extras pass. Pending rows have no source pin yet; ready rows must use correction output via sourceSha256/sourceOverride. |

The caller supplies `frame.extra` and `frame.tintMask={texture, regions}`; mask textures use R8 labels, flipY=false, nearest sampling. `lookFor` also supplies the extra's pre-bind look. Rigid part sources and umbrella resources are shared and disposed by the extension; the caller retains ownership of injected mask textures.

## Cream metrics and hashes

Target token: `#E3D3B4`. Lab uses D65. Pixel counts are actual selected front-panel pixels and dilated UV-mask pixels. Protected texels and alpha remain exactly unchanged.

| id / region | concept px | mask px | source Lab | target Lab | dE2000 before → after | L scale |
|---|---:|---:|---|---|---:|---:|
| tour_hong / shirt | 25926 | 2785864 | 89.8093, 2.3442, 15.1496 | 78.4479, 3.5043, 13.1688 | 7.820204 → 0.030246 | 0.873494 |
| tour_nu / bib_apron | 65015 | 1481629 | 92.5673, 1.0623, 16.6759 | 76.9735, 3.2062, 13.7756 | 10.819207 → 0.121465 | 0.831540 |

| id | digest | SHA-256 |
|---|---|---|
| tour_hong | inputSha256 | `20a614e1cec545ee4df9fa797cd1d77fbb741102a8702d9f6c653b5460b51341` |
| tour_hong | outputSha256 | `9025fcdc4a9c15e3092e35e755d92c66fbab79e5b8489e61c9bd718da2513dd9` |
| tour_hong | maskSha256 | `1597f0b5765841b98ac9a7759d6247b98fc76a9bb1a919cb7fcc904162d7eaa4` |
| tour_hong | conceptSha256 | `0a76b79d272478f39bfa9dacc06b96645c718b2bec5d6e3ad75cc88e9b8f6c52` |
| tour_hong | correctedPngSha256 | `35294f6f0b88c221e5b29a48f54ce14fa337a5f5ea0099750fe7170d7f3b055b` |
| tour_hong | bindReceiptSha256 | `abeb980cdc04b72c7f78aa84ff5f8a624575584812c4c2408d73606bc0fec499` |
| tour_nu | inputSha256 | `801cea1e6c4896c6b2b8c2fa4b0f25240255e813f7b7c5964349844961a44cf0` |
| tour_nu | outputSha256 | `b068ec37d19c185431e037bf0dd13ac3bc4ae487d583102b5815ad71f57c3001` |
| tour_nu | maskSha256 | `99876cd6602dfe209c059a88296d11e5e1fd70fd95c52aa7feb490fa3169ead3` |
| tour_nu | conceptSha256 | `3331697edb7ab61b81270e9e3a2686964769dea7b76b046dea0d5740ac57e429` |
| tour_nu | correctedPngSha256 | `bdf8eb5967466eda5b7127b25fd8883ba9e936a2b37fd9a0f40424d96744fb78` |
| tour_nu | bindReceiptSha256 | `0a9249cf73e0b457a9f04cec8bbaa18f80649352f0d2638fcf9f57a78f86f179` |

Each output's `corrected/*.receipt.json` records identical bind/joints/BIN prefix, sizes and the full measurement record. `variants.json.albedoCorrections` carries the required correction fields and source/output pins. The original `bodies.json` is unchanged. Later export must consume `$OUT/corrected/<id>.glb` and pin exported sourceSha256 to the correction outputSha256 (with bodies.mjs source override as needed), never the original rig SHA.

Sheets: `$OUT/sheets/cream_tour_hong.jpg` (100272 B) and `cream_tour_nu.jpg` (113491 B). Each has concept front | before | after | mask overlay, plain background, no text; Cycles CPU, 8 samples. Inspected for mask scope; no owner approval is claimed.

## A2 regression and acceptance commands

`tests/net/register.mjs` executes before dynamic Three/browser-module imports. Initial setup failure (static imports resolved before registration) is retained as `logs/base-red.log`; it is not the red witness. The final valid base witness checks out the actual pinned base in detached mode, applies the identical new regression and synthetic fixture with all new production files absent, then restores the own branch in finally. `base-red.tap`: 0 pass / 15 behavior assertions fail / 0 skip, exit 1. `final.tap`: 15 pass / 0 fail / 0 skip, exit 0. Identical test SHA-256: `5b08724204607570cacb04eb2ab1df4428ce803860e810e7d4a2f88930c478d9`. Witness details: `base-red.json`, `final-test.json`.

The offline synthetic controls also check four independent CIEDE2000 reference pairs, Lab/RGB roundtrip, raw image channel reads, UV orientation, skin protection after dilation, R8 IHDR, UV preservation, paper flood, the 2,000 pixel negative control and both luminance clamps. The synthetic splice checks untouched JSON token spacing and exact old BIN bytes plus bindReceipt. Self-review also found repeated mask upload marking and incorrect left-hand metadata; retained red controls `mask-upload-red` and `d4-sockets-red` each failed before their fixes, then the full 15 tests passed.

All acceptance stdout/stderr and exit/timeout records live in `$OUT/logs/<name>.log` + `.json`; commands are recorded verbatim in the JSON. `a3_albedo.zsh` contains the exact loop with pipefail. No full suite was run.

| A item / log | Command (arguments as requested) | exit |
|---|---|---:|
| A0 / a0-tools | `node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" tools` | 0 |
| A1 / a1-inputs | `node "$INPUT/deadline.mjs" 300 node "$INPUT/check.mjs" inputs` | 0 |
| A1 / a1-requires | `node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" requires "$BASE"` | 0 |
| A2 / a2-final-exact | `node "$INPUT/deadline.mjs" 900 node --test --test-concurrency=1 tests/npcm/variants.test.mjs` | 0 |
| A3 / a3-albedo | Requested two-id loop: Blender albedo at 1500 s each, image splice at 300 s each | 0 |
| A3 / a3-mask | Requested Blender tintmask command at 900 s, trial_f hero_t3 → `$OUT/masks/x_trial_f` | 0 |
| A3 / a3-extras | `node "$INPUT/deadline.mjs" 120 node tools/npcm/extras.mjs check content/v2/npcm/variants.json content/v2/npcm/bodies.json` | 0 |
| A4 / a4-selector-plan | `node "$INPUT/deadline.mjs" 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base a021137dc3228190ac39ea6e40b965be21f562f1 --json --no-cache` | 0 |
| A4 / a4-selector-run | `node "$INPUT/deadline.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base a021137dc3228190ac39ea6e40b965be21f562f1 --run --no-cache` | 124 |
| A4 continuation / a4-continuation | `node "$INPUT/deadline.mjs" 1800 node "$OUT/continue_selected.mjs"` (original selector planRuns/runTests, same concurrency) | 1 |
| A5 / a5-final | `node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" final "$BASE"` | 0 |

Selector plan is `full=false`, selecting 341/1472 files. The exact requested run reached the unchanged 1,800 s deadline (exit 124) in server file 103/218 after 225 selected files completed. An unchanged selector `planRuns/runTests` continuation resumed from that interrupted file with the same concurrency=1 and another bounded 1,800 s command; it covers the remaining 116 files. The initial timeout is retained and is not reported as exit 0. Coverage is recorded in `selected-coverage.json`; no aggregate TEST_SELECT marker was synthesized.

The I1e Linux `/proc` callback had left two timer-only fixture children alive for over six minutes. Both were verified descendants of this exact selector, then reaped; test and selector parents stayed running and the failed assertion was retained. Ownership/birth records: `selector-cleanup.json`. Candidate/base replays use the same two-child cleanup after 20 s, retaining identical failed messages. No deployed server or unrelated process was touched.

The actual continuation footer is retained verbatim:

`TEST_SELECT pass=1202 fail=6 files=116 ms=1724419 skip=3`

Base/env classification: 23 selected leaf assertions across 11 files reproduced identically on the actual pinned base (base/env). The additional NX176 parent failure is an aggregate of its child. Replay pass/fail totals vary for timing/RSS tests and are preserved. Full failures/comparisons are in `$OUT/base-env.json` and the corresponding retained logs. A failure is labelled base/env only after reproducing the identical assertion/error on the pinned base on this Mac. No inherited environment failure alone decides this deliverable's status.

| Selected file | Failed leaf assertions matched | Classification | Actual-base replay logs |
|---|---:|---|---|
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | base/env | base-nx86 |
| `tests/v2/i1e_activation.test.mjs` | 1 | base/env | base-i1e |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | base/env | base-nx07-focus |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | base/env | base-nx75 |
| `tests/pages/build_pages.test.mjs` | 2 | base/env | base-pagesbuild |
| `tests/pages/glb_parts.test.mjs` | 1 | base/env | base-glbparts |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 3 | base/env | base-nx83-focus |
| `tests/i18n/nx131_js_scan.test.mjs` | 1 | base/env | base-nx131 |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 | base/env | base-nx140, base-nx140-repeat |
| `server/test/nx176_jobs_limits.test.js` | 1 | base/env | base-nx176 |
| `server/test/nxzcap_port_room.test.js` | 1 | base/env | base-nxzcap |

These comparisons use the original selected leaf assertions, including their messages, codes and expected/actual values. They do not require unrelated replay pass totals to be identical. NX176's selected parent failure is the aggregate of its POST /finish child; that child matches the base exactly. Whole-file timing replays produced additional account-rate failures on both versions (candidate 5 failed results, base 10); those raw results remain visible. NX140 required a second unmodified base run to reproduce all three original assertions; the first base run reproduced one. Only random evidence-directory basenames are removed for NX140. NX83 comparisons retain all predicate fields and issues, while omitting PID, durations, random paths and content hashes from diagnostic JSON.

Earlier broad comparison attempts timed out in NX07 and NX83; those records remain in the logs and do not serve as proof. The final base-red and targeted comparisons ran on the actual detached pinned commit, then restored `mac/NPCM5`. Full acceptance logs, bounded continuations, retries, signals and exits are retained, including unsuccessful attempts.

## Provides, scope and gaps

All eight Provides expressions are tested by the new suite and A5, alongside behavior for renderer lifecycle, helmet, rain, rigid loading, tint, height, gifts, validator and splice. Only the eight implementation/test paths plus this report are changed; fixture is 6438 B, under 64 KiB and folder under 256 KiB. Protected renderer/registry/rig/helmet/build/validate/bodies and KNOWLEDGE files remain byte-identical to base (17-file `protected-files.json`). `asset-audit.json` independently verifies old BIN/JSON, animation, joints and bind preservation; `inputs-after` rechecks every packet hash after processing. Runtime code, JSON and the synthetic fixture contain no added brands; no text/logos/marks were added to renders. No new art beyond the procedural umbrella, no external network or paid API use, credentials access, child agents, push or deployment. Selected tests use their local fixtures.

Remaining integration work explicitly outside NPCM5: NK1h/NK1i rigid art; NPCM6 L1 atlas masks; corrected GLBs must feed future exports and pins; NPCM7 game bridge. The packet provides only female hero/l0 assets, so male tint mounting is generic/runtime-covered rather than a claim of a produced male mask. Existing named body rows remain pending export. No browser/GPU or in-game evidence is asserted.

## NPCM5 (2026-11-12)

Lesson for the read-only KNOWLEDGE handoff: paper and cream cloth overlap in Lab. Border flood-fill needs a contour barrier plus a garment-region sample, otherwise it can remove the cloth and leave warm skin as the target. Keep the fixed 2,000 px / dE thresholds and inspect the selection mask. Quantization can create collapsed/duplicate faces: partition those only in an analysis copy before the strict shared weld, preserving original UV faces for rasterization. Correct albedo by appending one embedded image and patching JSON token spans, never by exporting the rig through Blender; retain the old BIN prefix and bind receipt.

STATUS: GO
