# XB10aFUFUFU — QA parity follow-up

Baseline: archive-root `dc3c96e1dad87ba2046294e345c9fed86541cd90` (`base`).
At job start the supplied Git history had only this commit: the requested `box/XB10aFUFU`
merge cannot be verified, and the initial probe lacks the required
`export function classifyParity(`. The other required anchors (`runProbe` and
`hp-xb10-bundle/1`) are present. No missing ancestor or prior result is invented.
This follow-up proceeds within the specified QA allowlist; runtime files stay
unchanged. Evidence is retained incrementally in `/work/evidence/xb10afufufu/`.
QA implementation: `d1d8da4d080262a0117daca0559ba5b643a91564`; the capture
command records exact QA/runtime source hashes. Both capture roots use the same
archived runtime, so this is final/final self-control, not an upstream merge
comparison.

M1 is reproduced on the supplied runtime, before the seed fix. The diagnostic
uses two independent T1 contexts in one Chromium process, with only readout
instrumentation in the page's `cellsink.js` response. It reproduces the review's
exact differences:

| T1 view | Different pixels | Maximum byte delta | Bounding box x,y,w,h |
| --- | ---: | ---: | --- |
| pano_071_h180 | 495 | 12 | 131,45,170,39 |
| game_8 | 641 | 2 | 287,79,33,37 |

The boot seed is 314159 in both contexts, but the shared RNG at entry to lazy
paint is **3534850391 versus 4020440175**. These are offsets 137384 and 137536
in the same LCG stream: 152 additional RNG calls before paint in the second
boot. Both paint batches consume exactly 11240 calls. The bounded replay and
LCG parameters are retained in `atlas-before/rng-offsets.json`.
`Math.random` is also consumed by
Three's UUID construction (`lib/three.core.js:2321`); asynchronous boot/render
history can advance that shared stream before the paint batch. The precise
measured problem is the differing paint-entry state, not an atlas upload delay.

The trace identifies **3 of 408** source canvases with different SHA256. Their
callbacks and every shelf slot are identical between boots:

| Source painter | Runtime origin | cellAtlas0 slot x,y,w,h |
| --- | --- | --- |
| s1FacadeTex, two canvases | `js/world.js:16539` calls `s1Speck` at `js/world.js:16495` (220 random specks) | 108,0,208,208 and 316,0,208,208 |
| khoTex | random warehouse specks at `js/world.js:8154` | 632,0,272,144 |

`materialize` at `js/cellsink.js:170` runs the callback through
`gridFacadeSpec` (`js/cellfacade.js:278`) and, for these non-grid canvases, through
`runDraw` (`js/cellsink.js:179`). `sink.settleTextures(dead)` runs synchronously at
`js/cellsink.js:958`, before `atlasKept` at `js/cellsink.js:967`. Shelf packing and
`drawImage` at `js/cellsink.js:1077` do not sample RNG. Waiting longer cannot
change the already-painted canvas.

The T1 `cellAtlas0` CPU RGBA SHA256 changes from
`04abcf3c7884d8f283e7a28b819b83e98ee98a602cb2968e31f9e619ce419cc9`
to `20fe46bedd8018a0e240565f83486e99d1aee235f32b96613a8fe77f0b61df24`.
`cellAtlas1` is unchanged. Evidence: `atlas-before/summary.json`,
`atlas-before/source-differences.json`, both original target PNG pairs and the
reproducible `atlas-diagnose.mjs` script. This directly locates the originating
paint step; uploaded level-0 hashes are not remeasured or claimed here.

The QA change gives only the parity page's synchronous lazy paint batch a private
seed 314159, restoring the previous `Math.random` in `finally`. The on-disk module
is unchanged; the response injection requires exactly one known callsite, records
original/injected SHA256 and retains the injected response compressed in evidence.
It fails closed if that callsite or the observed paint audit does not match.

M2 adds separately reported `parity.nondeterministicViews` and
`parity.deterministicPass`; `parity.pass` and the CLI exit remain strict. A measured
same-source, two-boot control is required for `NONDETERMINISTIC-CONTROL`, and raw
failed pixel comparisons remain failed. Incomplete standard coverage cannot pass.
The synthetic test includes an unstable control and an independent deterministic
regression so the latter cannot be excused by the former.

M3 documents the reviewed all-zero UUID of `hp-tree-leaves` and the upload-time
canvas clearing at `js/trees.js:2450`. The QA memory audit now carries texture
name/reference alongside legacy UUIDs. Catalog matching accepts a unique
`name:"hp-tree-leaves"` or `reference:"texture:hp-tree-leaves"`, refuses an
all-zero UUID as identity, rejects ambiguous names and retains the existing
allocation arithmetic and raw values. No atlas size is guessed or catalog
fabricated. Existing usable UUID catalogs remain supported.

The exact requested acceptance command passes **63/63 tests, 0 failures,
0 skips, 0 TODOs**. The log explicitly lists the three
`tests/gfx_xb10a_*.test.mjs` paths:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb10a_*.test.mjs tests/gfx_golden*.test.mjs tests/gfx_gallery.test.mjs tests/gfx_perf_gate*.test.mjs tests/gfx_budget*.test.mjs
```

`acceptance-tests-final.log` retains the final full output; earlier runs remain
separate. The synthetic tests cover strict
versus deterministic verdicts, independent regressions, missing/duplicate views,
unsettled controls, paint RNG isolation/restoration on success and throw, source
injection anchors, wrapper removal before count reuse and
named/placeholder/ambiguous texture allocation identity.
The existing exports and CLI switches remain available.

The box's functional smoke passed with Chromium 156/SwiftShader at 320×180 T1:
entered solo, nonblank screenshot, 0 page errors, 0 console errors and 0 failed
requests. The images were inspected. Its original logs/PNGs are under
`/work/evidence/shots/xb10afufufu-smoke/`; boot/frame durations are not performance
evidence. No packages were installed and no assets/runtime files were edited.

The complete seeded self-control finished with CLI exit **0** via:

```sh
node --import ./tests/net/register.mjs tools/qa/gfx/xb10_probe.mjs --mode parity --base . --final . --profiles T1 --flags gfx2=0 --out /work/evidence/xb10afufufu/seeded-control
```

| Profile | Exact RGBA / deltaE 0 | Equal linked GLSL sets | Both captures settled | Equal CPU atlas pages |
| --- | --- | --- | --- | --- |
| T1 | 24/24 | 24/24 | 24/24 | 2/2 |
| T3 | 24/24 | 24/24 | 24/24 | 7/7 |

All **48/48** pairs are exact. Both former failing views, in both profiles, have
`diffPixels:0`, `maxDelta:0`, `bbox:null`. The final JSON exposes:

```json
{"parity":{"pass":true,"deterministicPass":true,"nondeterministicViews":[]}}
```

The full file also retains 48 raw comparisons and 48 same-root self-control
comparisons from the two independent boots per profile. Four sequential contexts
share one Chromium process; all contexts/browser/servers closed. Every paint
wrapper ran exactly once, sampled the private RNG 11240 times, ended at state
2342620311 and restored the unrelated RNG. T1 `cellAtlas0` now hashes identically
to `1fa44ae2962859fb80d39f3901d3c0db5bc1fccc46e4e7f6d05aaf1d3883970b`
in both boots. Every retained injected response and all four linked-source gzip
archives passed a fresh SHA256 audit. No tolerance or runtime edit is involved.

`seeded-control/summary.json`, `seeded-control/parity/comparison.json`,
`seeded-control-review.json`, `T1-complete.json` and the compressed source files
retain the results. `seeded-control-command.json` records the original source
hashes and empty runtime diff. Passing PNG pairs are removed by the existing
capture contract; original failing diagnostic PNGs remain under `atlas-before/`.

The full matrix has 0 page errors and 0 console errors in all four sessions.
The supplied lite-asset environment still records these resource limitations:

| Session | HTTP errors | Request failures (all net::ERR_ABORTED) |
| --- | ---: | ---: |
| base T1 | 0 | 22 |
| final T1 | 0 | 29 |
| base T3 | 1 | 29 |
| final T3 | 1 | 20 |

Each T3 HTTP error is `/assets/n2s/N1_body_male.glb` 404. The two local servers
record 213 and 215 full-to-lite substitutions respectively, across their T1/T3
boots. The raw failures, paths and fallback examples remain in the probe JSON;
`asset-errors.json` summarizes them. They are not erased or relabelled as a full
asset-load PASS. The earlier lite functional smoke had no failed requests.
Counts/combined were not requested in this run, and no allocation catalog was
supplied for real memory acceptance. No GPU timing, display colour or Gate B
claim is made.

Final scope review passes: exactly six changed paths, all allowed; no runtime,
asset, dependency or forbidden configuration changes; `git diff --check` clean.
The old KNOWLEDGE bytes are preserved with exactly one appended
`## XB10aFUFUFU` section. `runProbe`, `classifyParity`, `validateBundle` and
`validateGateB` remain exported. Both CLI parsers and the entire bundle validator
are byte-identical to their baseline versions. `hp-xb10-bundle/1` remains in the
QA guide. `final-scope.json` records the full checks and file hashes.

M1–M3 and the specified QA acceptance pass on the supplied archive. Overall
handoff remains PARTIAL because the required upstream `box/XB10aFUFU` merge and
initial `classifyParity` anchor were not supplied/verified; the export is now
implemented, but a missing upstream history cannot be certified by these tests.
The host must verify/replay against the intended merged base before treating
this as its validated follow-up.

STATUS: PARTIAL
