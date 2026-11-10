# X0eS3 — grout repaired; both rows remain excluded

2026-11-10. Base `0ed5342439ac52c1e637d15cb7bdcaa506daf8ba`; noibo storage pin `0120be106238e95d8db230ce960061a1defa15ec`. The primer and X0eS2/X0eS2F reports were read first. Historical `phaseD/jobs/X0eS2.md` and `phaseD/jobs/X0eS2F.md` are absent from the supplied snapshot. The owner-approved images and ingestion plan are present in `/work/attach/X0eSF-in`.

**0/2 rows pass every gate. No KTX2 or material/catalogue row is published.** Stone now passes grout periodicity and continuity on the source, processed FULL/LITE and decoded FULL/LITE, but fails FULL albedo PSNR. Market remains outside the colour gate and the processed drain detector also rejects it. Neither failure is rounded away or waived.

All existing thresholds, quality rules, decoder, codec, mip references and resolutions remain unchanged: seam <0.0001278568003835704, exposure≤2, outside-band ΔE2000 mean≤2/p95≤6, Sobel≥0.85, albedo L0/L2≥32dB, NRAO normal mean≤3°/p99≤12° and rough/AO≥36dB, RGBA readback≥45dB. The outside-band comparison uses all 2,359,296 original spatial pixels with the original 256px edge band. Grout N remains 2px/1024. The new audit also applies source drain 2px/2048 at the corresponding FULL/LITE scale; it does not substitute a green source result for failed processed pixels.

| Final candidate | Seam | Exposure | ΔE mean / p95 | Source Sobel | Grout, all 5 stages | Albedo minimum dB | RGBA minimum dB | Decision |
|---|---:|---:|---:|---:|---|---:|---:|---|
| civ_washed_stone_beige | 0 | 1 | 0.787993 / 5.897894 | 0.988283 | PASS | **30.969199 FAIL** | 50.981796 | REJECT |
| mkt_concrete_floor_stained | 0 | 1 | 1.817840 / **12.663498 FAIL** | 0.865989 | N/A | 36.649966 | 52.958712 | REJECT |

| Albedo | FULL L0 | FULL L2 | LITE L0 | LITE L2 |
|---|---:|---:|---:|---:|
| Stone | **31.831351675458247** | **30.969198820673864** | 34.32550595457582 | 34.82840405366395 |
| Market | 36.64996567773943 | 38.12908673209429 | 40.60609243310956 | 41.298002559808616 |

All NRAO levels pass. Across both rows/variants/mips, worst normal mean 1.468432°, p99 4.693224°, minimum rough 45.914162dB and AO 40.949923dB. All eight map encodes were independently repeated and byte-identical. Source construction was independently repeated and checked again against the final recipe during staging.

## Stone

The approved source itself has near-correct three-pitch spacing, but traces wander up to 5.804879px/1024. Global resampling moves every pebble and spends the exterior colour budget. The new `repairStone` retains slab pixels at their original coordinates, snaps joint centers to 3×682.666667 source pixels, uses whole-pitch quilt donors with slab-constrained minimum-error cuts, and repoints an 11px-radius mortar trough. A local shoulder tone correction retains grain outside the narrow mortar strip. The final recipe has **no whole-image filter and no band-limit filter**.

| Stone stage | Max U / V pitch error, px/1024 | Max U / V trace deviation, px/1024 |
|---|---:|---:|
| Source | 0.567713 / 0.339604 | 1.135009 / 1.372424 |
| FULL processed | 0.637087 / 0.321477 | 1.270955 / 1.747902 |
| FULL decoded | 0.586004 / 0.334411 | 1.543049 / 1.989082 |
| LITE processed | 0.678849 / 0.646657 | 1.342358 / 1.822296 |
| LITE decoded | 0.721387 / 0.644474 | 1.411049 / 1.626054 |

Every joint/intersection passes. FULL decoded continuity is close to the limit and is not advertised as robust to future encoder changes. Radius10's earlier LITE decoded 2.027960149px failed and remains in `build-radius10/`; radius11 fixes that specific failure. FULL/LITE processed Sobel 0.994353/1.004592 and decoded 0.991624/1.011065 also pass.

The remaining encoding failure is real. Raw source ETC1S FULL 31.687348/30.802260dB fails. The exploratory sweeps include whole-image luminance filtering, bounded tone adjustment, contrast, encoder effort and mip-filter indices, with unchanged quality references. Some isolated trials improve encoding but violate colour, continuity or Sobel elsewhere; none is accepted. A diagnostic UASTC encode separates mip-generation error (L2 46.324422dB) from ETC1S loss, but is **not a permitted albedo replacement** and was never staged. The actual final albedo remains ETC1S.

## Market floor

The exact old candidate was reconstructed: exterior ΔE mean 1.6957390763 / p95 12.9702739716. Of 2,359,296 exterior pixels, 1,990,729 are unchanged. All 368,567 changed pixels lie in the old or new 120px drain strip; 245,883 exceed ΔE6. This excludes exposure drift and the edge quilt as causes of that old exterior failure (`drain-diagnosis.json`).

The rigid strip center moves ORIGINAL 1392.5→355.5; its half-offset center is 1379.5. It is not reinterpreted as half-offset 355.5. The translated strip alone puts 116,038 exterior pixels (4.91833%) aboveΔE6; removing the original drain adds more. Narrowing the strip or choosing a different whole concrete donor was insufficient. Local tone matching toward the vacated drain lowered p95 to 6.725125 at sigma2 but visibly retained old-slot ghosts; it still failed numerically and was rejected. Wider smoothing removes more slots but p95 rises to 8.707475. These trials are evidence only.

The final candidate keeps the full rigid 120px strip and removes the old drain with one concrete donor translated +432px. Two minimum-error boundaries preserve more adjoining stain shapes, but p95 12.663497924804688 remains over 6. Source straightness is 0.5px at ORIGINAL 355.5. After de-light/clamp/downsample, the unchanged paired-rail detector follows competing features: deviations FULL processed 22.25px, decoded 23.25px; LITE processed/decoded 10.625px. This is a detector rejection on processed pixels, not a claim that a physical channel moved by those amounts. No passing drain geometry is inferred from the source alone.

## Reproduction and handoff

```sh
node tools/gfx/x0es3_rebuild.mjs --input /work/attach/X0eSF-in --out /work/evidence/x0es3/build --dest docs/X0eS3_out
```

Phases: `--phase sources|encode|probe|stage`. Full execution exits 1 because both rows are rejected. `encode` deliberately audits all maps after a failure and writes only to external `build/quarantine/`. Staging replays source construction, checks approved/source/tool/KTX2 hashes, regenerates processing, decodes every map, recalculates all image gates and independently reviews the browser readbacks. Cached pass flags cannot admit these candidates.

`docs/X0eS3_out/` contains the 990×1060 owner sheet, full publication decisions, an empty texture manifest, empty `SHA256SUMS` and storage handoff with no paths. **There is intentionally no `ktx2/` payload.** The laptop must not create a storage commit or repin for this package. Any later passing package must use the then-current noibo pin as parent under STORAGE RULE.

Both rows retain `VISUAL_CHECK_FAIL`; there are no runtime material, provenance, alias or texture references. Paver/cement and all 167 texture rows / 478 files are unchanged. Fourteen canonical/tool/catalogue/residency/AO/pin files were hash-compared to root base (`unchanged-contracts.json`); no consumer, residency rebuild or live-game change is claimed.

The sheet, stone decoded texture and market half-offset were visually inspected. The final browser probe uses one Chromium/ANGLE Vulkan SwiftShader: **20 map/profile + 2 array cases pass**, zero page errors and zero failed requests; the independent gzip readback reviewer also passes. This proves functional transcoder/upload/readback, not real-GPU appearance or performance. No whole-game launch, hardware GPU acceptance or storage release is claimed.

Evidence is under `/work/evidence/x0es3/`: final plan/source PNGs/grids, eight quarantined KTX2, decoded PNGs, original measurements, deterministic results, probe gzip readbacks, final gate table, 98 recorded study candidates, scripts and test logs. Discarded redundant study previews have SHA/size/reproduction records; final and radius10 sources remain. At the final size audit evidence is 217,726,537 bytes, with no invalid path names, below the 300MB compressed ceiling even before compression.

## Tests

Focused suites: **18 pass / 0 fail / 0 skip / 0 TODO**, including four new tests for local grout continuity/detail preservation, donor validation, spatial colour attribution and strict rejection of failed processed/readback/mip evidence. Actual legacy stone processing was replayed with byte-identical base tools and fails the new expected grout assertion (`fails-on-base.log`); this is an image failure, not a missing import.

Initial selector (before the final radius/staging guard changes): `TEST_SELECT pass=203 fail=15 files=23 ms=385334 skip=14`. All four failing files were independently rerun on root base and fail there too: E10 external-input census, G3a/G3c port isolation and NX21. Base classifier reports 0 unknown and no runner error. The port failures report `NX21_CRANE_LAYOUT` at 390×844; unrelated files/tests were not edited. The 14 skips belong to inherited environment fixtures, not new tests.

Final selector after the radius11 and staging-replay changes:

```text
TEST_SELECT pass=203 fail=15 files=23 ms=378672 skip=14
```

It selects the same four failing files as the initial run; the base comparison above covers all four. No new test is skipped or disabled. All code-affecting changes are covered by this run; the final report, knowledge entry and rejected-output metadata are documentation. `check-staging.mjs` confirms zero staged KTX2, zero accepted rows, an intentionally empty checksum list and both exclusions. The final post-commit command is `node /work/attach/primer/accept_check.mjs --tag X0eS3 --out /work/evidence/x0es3/accept-final.json`; its receipt is saved outside the repo.

STATUS: NO-GO: stone FULL albedo PSNR<32dB; market exterior ΔE p95>6 and processed drain straightness fails. Zero rows published.
