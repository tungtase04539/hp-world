# X0eS3F — warm mortar and feathered market repair; both rows remain excluded

2026-11-10, final fix round on X0eS3. Box base `72c791bd76594424532fc17b774cde5da364de36`; implementation commit `a80a804`. The primer, previous report and relevant repo rules were read first. Approved PNGs and ingestion plan are from `/work/attach/X0eSF-in`. Historical X0eS3 failures remain documented below and in `/work/evidence/x0es3f/base-report.md`.

**0/2 rows pass every gate. Neither row is published.** The stone repair now uses a wider warm-brown mortar trough and passes all five grout stages, but its complete ETC1S chain still fails FULL albedo PSNR. Market loses the conspicuous rectangular donor edge and improves Sobel, but remains outside the exterior colour gate; independently re-detecting processed rail geometry still fails straightness. No gate, reference, resolution, codec contract or comparison band is relaxed. No diagnostic UASTC albedo is staged.

| Final candidate | Seam | Exposure | Exterior ΔE mean / p95 | Source Sobel | Grout, all five stages | Albedo minimum dB | Decision |
|---|---:|---:|---:|---:|---|---:|---|
| civ_washed_stone_beige | 0 | 1 | 0.672081 / 4.348682 | 0.987679 | PASS | **30.971383** | NO-GO: FULL PSNR |
| mkt_concrete_floor_stained | 0 | 1 | 1.847910 / **12.583897** | 0.895525 | N/A | 36.612830 | NO-GO: colour and processed rails |

| Complete-chain albedo | FULL L0 | FULL L2 | LITE L0 | LITE L2 |
|---|---:|---:|---:|---:|
| Stone | **31.847638599** | **30.971382774** | 34.331096957 | 34.855624723 |
| Market | 36.612829617 | 38.194548568 | 40.586449420 | 41.312289666 |
| Raw approved stone, same processing and encoder | **31.687347873** | **30.802259692** | 34.051302981 | 34.827324936 |

The unchanged gates are seam <0.0001278568003835704, exposure≤2, exterior ΔE2000 mean≤2/p95≤6, Sobel≥0.85, albedo L0/L2≥32dB, NRAO normal mean≤3°/p99≤12° and rough/AO≥36dB, RGBA readback≥45dB. Exterior colour compares all **2,359,296 original spatial pixels**, excluding only the original 256px edge band. Grout stays at 2px/1024. Drain stays at 2px/2048, hence FULL≤1px and LITE≤0.5px. Drain coordinates remain ORIGINAL 355.5 = half-offset 1379.5 at source resolution.

All eight final map encodes were independently repeated and byte-identical. Both source constructions were independently repeated. All NRAO checks pass: worst normal mean 1.456777°, p99 4.692963°, minimum rough 45.948539dB/AO 40.964329dB.

## Stone: source appearance and per-mip ETC1S attempts

`repairStone` now repoints a 12px-radius warm profile with a 2px core, RGB `[109,100,87]`, and warm shoulders `[175,161,143]`, replacing the old neutral `[88,85,82]` centre/11px triangle. The palette and broader trough follow measured approved-source grout profiles. Slab interiors stay in their original coordinates; whole-image filtering is still absent. Exterior p95 improves from **5.897894 to 4.348682**. The owner sheet, both FULL decoded textures and magnified approved/base/final mortar crops were visually inspected; the final trough is a smooth reconstruction, not an untouched copy of the original mortar grain.

All source/FULL processed/FULL decoded/LITE processed/LITE decoded grout stages pass. FULL decoded maximum trace deviation is 1.801750px/1024; LITE decoded is 1.949004px/1024, still near the unchanged 2px gate. Processed/decoded Sobel is FULL 0.993418/0.994405 and LITE 1.001617/1.005874.

The supplied Basis binding exposes **global** quality and endpoint/selector limits, and internally generates the mip chain. It exposes no explicit source-mip or per-mip parameter setter. `x0es3_etc1s_study.mjs` therefore independently encodes each exact verifier reference at FULL/LITE L0/L2, with six settings each (24 trials). These diagnostic files have one level, are outside the repo, and are explicitly rejected by the unchanged complete-chain verifier.

A necessary encoder detail was verified from debug output: nonnegative quality overrides explicit codebook limits. **Quality=-1** enables manual limits. The new test proves that changing manual counts changes the actual BasisLZ codebooks. Recorded settings are q255, q192, and manual endpoint/selector counts 16128/16128,8192/8192,16128/4096,4096/16128. Study JSON includes actual SGD codebook counts, hashes and unchanged reference hashes.

| Isolated mip study (diagnostic only) | FULL L0 | FULL L2 | LITE L0 | LITE L2 |
|---|---:|---:|---:|---:|
| Best of six ETC1S settings | 32.332159 | 35.744233 | 35.453003 | 37.328330 |
| Worst of six | 30.324445 | 31.929144 | 30.515127 | 33.232961 |

These successes **do not constitute a passing KTX2 row**: BasisLZ shares its endpoint/selector codebooks and entropy tables across the entire chain. Independent level payloads cannot be spliced under one unrelated SGD. The best standalone FULL L2 uses 4012 selectors; the actual complete FULL chain uses 16073 selectors shared across eleven levels.

Four additional complete-chain configurations were measured on both variants, preserving the same mip generation, references, runtime transcoder and gates:

| Complete-chain setting (effort 5, RDO off) | FULL L0 / L2 dB | LITE L0 / L2 dB |
|---|---:|---:|
| Manual endpoints16128/selectors16128 | 31.847639 / 30.971383 | 34.331097 / 34.855625 |
| Manual endpoints8192/selectors16128 | 31.847639 / 30.971383 | 34.331097 / 34.855625 |
| Manual endpoints16128/selectors8192 | 30.894840 / 29.999854 | 31.767849 / 32.330246 |
| Quality192, automatic codebooks | 30.822097 / 29.927992 | 31.602533 / 32.182308 |

No supported complete-chain setting in this round reaches 32dB. This is a demonstrated limitation of the supplied encoder workflow, **not a proof that every possible ETC1S encoder must fail**. Raw approved source alone reproduces FULL L2 **30.802260dB**. The old X0eS3 diagnostic UASTC result (L2 46.324422dB) remains historical only; this round neither publishes nor substitutes UASTC albedo.

Concrete owner decision: **keep the stone excluded, or explicitly authorize a separate UASTC-albedo evaluation/migration under every existing gate**. The historical diagnostic supports investigating that option; it does not qualify the new warm-mortar candidate for release. A new package would need codec/pool/budget/hardware validation and a fresh complete gate run. Explicit-mip ETC1S remains another toolchain research option because the supplied offline binding cannot construct that chain. This handoff authorizes neither an alternative albedo replacement nor publication of the single-level studies.

## Market: stain boundary, colour attribution and processed rails

The old +432px donor left a hard block near x≈600 on the owner sheet. Twelve translated concrete donors were tested with minimum-error boundary cuts and a 16px smooth feather. The selected donor is **dx=-960,dy=0**. Cuts stay outside the vacated `[1333,1453)` drain strip; the whole strip is opaque donor pixels, and feathering occurs outside it, so old slots cannot survive as translucent ghosts. The moved 120px drain itself remains a rigid copy at `[296,416)`, ORIGINAL centre 355.5. The rectangular boundary is visibly reduced in the regenerated sheet and detailed crop; this is not a visual approval of the row.

Compared with X0eS3, source Sobel improves **0.865989→0.895525** and exterior p95 **12.663498→12.583897**, still above6. Mean rises slightly 1.817840→1.847910 and remains below 2. Processed/decoded Sobel also passes: FULL 0.918744/0.915591; LITE 0.889372/0.882704.

Exterior colour attribution is measured against the original source, never against the donor:

| Region | Pixels >ΔE6 | Explanation |
|---|---:|---|
| New rigid drain | 116038 | 4.91833% of the entire exterior before removing the old drain |
| Old drain replaced by concrete | 115174 | Changed material/slots at the original location |
| Feather/cut neighbourhoods | 45200 | Two boundaries around the concrete donor |
| All other exterior pixels (1,749,504) | 0 | Byte-identical to the approved source |

Eight additional low-frequency tone-matching trials (sigma 8/16/32/64, mix 0.7/1) and four drain gain trials 1.15/1.3/1.5/1.7 remain rejected studies. Tone matching only reached p95 10.786049; added gain did not rescue processed straightness and larger gains failed colour/Sobel too. No such correction enters the final source.

`redetectDrainRails` now locates the paired troughs directly on each image's pixels, then traces them at every scanline using the same 48px/2048 search and 32px/2048 vertical window. It never imports the green source centreline, smooths the traced path, discards rows, narrows the search or widens the allowed deviation. The old signed-rail measurement remains in the audit for comparison. Tests reject a bend, a translated straight drain and an erased drain.

| Re-detected stage | Max deviation, pixels at that stage | Limit | Result |
|---|---:|---:|---|
| Source 2048 | 0.451750 | 2 | PASS |
| FULL processed | 13.522238 | 1 | FAIL |
| FULL decoded | 13.731637 | 1 | FAIL |
| LITE processed | 11.598143 | 0.5 | FAIL |
| LITE decoded | 12.192805 | 0.5 | FAIL |

The processed crop shows the dark slot/rail contrast flattened by the existing albedo clamp. Re-detection still follows competing features. These values are a measurement rejection, not a claim that the physical source drain moved by 13px. Both the old and new detector reject processed pixels; neither can authorize publication. A replacement approved source with the drain already at the required coordinate and adequate post-processing contrast is the concrete next source option; this round keeps the row excluded.

## Reproduction, publication and evidence

```sh
node tools/gfx/x0es3_rebuild.mjs --input /work/attach/X0eSF-in --out /work/evidence/x0es3f/final --dest docs/X0eS3_out
node tools/gfx/x0es3_etc1s_study.mjs --plan /work/evidence/x0es3f/final/plan.json --source /work/evidence/x0es3f/final/sources/gfx_xd2_civ_washed_stone_beige.png --out /work/evidence/x0es3f/per-mip
node /work/attach/primer/test_select.mjs --base 72c791bd76594424532fc17b774cde5da364de36 --run
```

Rebuild phases are `sources|encode|probe|stage`; full execution exits 1 for rejected rows. Encoding writes all eight candidates to external `final/quarantine/`. Final staging replayed the source recipe, checked source/tool/binary hashes, reprocessed and decoded every map, remeasured every gate and independently reviewed saved browser readbacks. It does not trust cached pass flags. Study outputs never enter its manifest.

Final browser probe: **20 map/profile + 2 array cases pass**, zero page errors and zero failed requests, all 32 FileLoader requests complete. Minimum RGBA PSNR is **50.962085dB** for stone and **52.845838dB** for market, both above 45. One Chromium/ANGLE Vulkan SwiftShader performed the functional transcode/upload/readback; the independent gzip readback reviewer also passes. This proves functional decoding, not real-GPU appearance or performance.

`docs/X0eS3_out/` is reserved for the regenerated 990×1060 owner sheet, decisions, accepted-only manifest, checksums and storage handoff. With 0 passing rows, its manifest/checksum list remain empty and there is no `ktx2/` payload. The laptop must not build a storage commit or repin for this package. Both runtime rows remain `VISUAL_CHECK_FAIL`. Fourteen canonical rules/verifier/processing/catalogue/residency/AO/pin files match the box base byte-for-byte (`unchanged-contracts.json`). No game, runtime consumer, material catalogue or texture pin is modified. `check-staging.json` independently confirms 0 accepted rows/0 staged KTX2, empty checksums and 22 passing readbacks.

Evidence is under `/work/evidence/x0es3f/` (about 150 MB before compression; no invalid evidence paths): approved/base/final crops and identities; final source/check PNGs and structural grids; all 8 quarantined binaries and decoded PNGs; source/encoder studies and raw-source controls; exact commands/scripts, raw logs and gate results. Discarded redundant generated previews have hashes and reproduction recipes in `pruned-previews.json`; all final sources remain. No real-GPU appearance/performance or whole-game acceptance is claimed.

## Tests and historical result

Focused suites: **7 pass / 0 fail / 0 skip / 0 TODO**. They cover warm mortar/detail preservation, donor validation and real feather pixels with complete old-slot removal, per-stage rail redetection, original-spatial colour attribution, strict rejection of failed mip/readback/processed evidence, actual manual codebook changes, and rejection of standalone study files as full mip chains. The warm-mortar assertion fails on the actual base implementation's pixels (`fails-on-base.log`: `[88,85,82]`, R−B 6<18), without relying on a missing import.

Selector with all code changes included:

```text
TEST_SELECT pass=206 fail=15 files=24 ms=428183 skip=14
```

The final report/KNOWLEDGE update selected two additional files (`e9_xq_labels`, `solo_public`). Both were run through the same selector's `runTests` entry point:

```text
TEST_SELECT pass=23 fail=0 files=2 ms=7739
```

`test-final-coverage.json` confirms all 26 files selected on the final tree were covered, with no missing files: 229 passes, 15 inherited failures and 14 inherited skips across the two runs.

All four failing files were independently rerun on root base and fail there too: E10 external-input census, G3a/G3c port isolation and NX21. `base-classification.json` records **0 new, 4 preexisting, 0 unknown**, no runner error. The 14 skips belong to inherited environment fixtures; no new/changed test is skipped or disabled. Other unrelated failures were not edited. The selector was not expanded into the full suite.

Final acceptance command (after committing all results): `node /work/attach/primer/accept_check.mjs --tag X0eS3F --report docs/X0eS3_REPORT.md --out /work/evidence/x0es3f/accept-final.json`. NO-GO acceptance checks report/handoff integrity; test evidence is the explicit selector run above.

Historical X0eS3 (unchanged finding, superseded candidate): stone FULL L0/L2 31.831352/30.969199dB, ΔE0.787993/5.897894, Sobel0.988283; market ΔE1.817840/12.663498, Sobel0.865989, processed signed-rail failures 22.25/23.25px FULL and 10.625px LITE. Both were correctly excluded. This round improves the requested source defects but does not turn either failed row into a release.

STATUS: NO-GO: 0/2 rows; stone FULL L2 30.971383<32dB (raw ETC1S source 30.802260), market ΔE p95 12.583897>6 and processed rails fail. Owner must choose keeping stone excluded or explicitly approving a separate UASTC-albedo evaluation/migration with unchanged gates; no UASTC replacement is authorized or published here.
