# XB10aFUFUFUF — re-apply on the supplied current noibo snapshot

Date: 2026-11-06. Scope: QA tools, tests and documentation only.

## Base and preservation

The actual starting Git HEAD in this box is
`ba10fd68ce5fe3193ce1739415e8d8723cbfc0d2` (subject `base`). The supplied archive
has one root commit on `main`, no local `noibo` ref, and no objects for
`b7677947` or `4f3ca85f`. The primer identifies its own source as
`65db57b33b75530bcdcc99b025c5d8d422e62c26`; that object is also absent, so it is
not asserted to be this checkout's upstream HEAD. The requested
`git log -p -3 -- tools/qa/gfx/xb10_probe.mjs` was read before editing and shows
the complete merged probe in the archive's root commit. Evidence:
`/work/evidence/xb10afufufuf/base.json` and `base-availability.json`.

The supplied code already has the noibo pairwise
`classifyParity(comparison, control)`, in-session final/control flow and
`nondeterministicViews`. Those contracts are preserved. No stale branch was
copied. There is one `classifyParity` export, no `control` option added to
`boot`/`paritySession`, and no `parity.controlComparisons`. CLI flags and exports
`runProbe`, `validateBundle`, `validateGateB` remain; `xb10_bundle.mjs` and all
runtime files are untouched.

## Changes

M1: parity pages intercept `js/cellsink.js` and wrap its sole exact
`sink.settleTextures(dead);` anchor (runtime line 958) with a private LCG,
seed 314159. `try/finally` restores the previous `Math.random`, including a
paint exception. Zero or multiple anchors fail before page navigation, and an
unused route fails boot. Each session records original/injected source hashes,
seed, anchor count and requests. Each capture records CPU canvas RGBA SHA256
and dimensions for every observed cell-atlas page. Unreadable pages keep null
hashes and their error. No runtime patch or image tolerance is introduced.

M2: `parity.deterministicPass` is supplementary. All 48 expected T1/T3 views must
occur exactly once with settled controls; deterministic views must pass exact
base/final RGBA and program-source equality. Measured nondeterministic controls
remain listed separately. Missing/duplicate/extra views or missing/unsettled
controls fail this result. Strict `parity.pass` is unchanged.

M3: allocation matching accepts observed texture `name` and/or exact `reference`.
It rejects all-zero UUID selectors, ambiguous names, duplicate/overlapping
allocations, incomplete coverage and wrong raw-byte accounting. A unique
reference disambiguates repeated names. Meaningful legacy UUID selectors remain
compatible. Compressed-array audits now also retain their reference. XB10b must
provide measured-tier allocation provenance/bytes for `hp-tree-leaves`; its
released image and placeholder UUID cannot supply a size. Documentation in
`docs/gfx/XB10_QA.md` explains both XB10b contracts and keeps `hp-xb10-bundle/1`.

## Verification

Required command, run from the repository root:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 \
  tests/gfx_xb10a_*.test.mjs tests/gfx_golden*.test.mjs \
  tests/gfx_gallery.test.mjs tests/gfx_perf_gate*.test.mjs tests/gfx_budget*.test.mjs
```

Baseline: 67/67 pass. Candidate: 77/77 pass, zero failures/skips/TODOs. Logs
explicitly list the expanded input paths, including every `tests/gfx_xb10a_*`
file. Original test-file SHA256s remain unchanged; ten behavioral tests were
added in `tests/gfx_xb10a_followup.test.mjs`. They cover RNG isolation/restoration,
anchor failure through the actual `runProbe` boot path, RGBA hash auditing,
complete coverage/regression/unsettled control semantics, retained route
provenance and catalog name/reference ambiguity/accounting. Synthetic fixtures
are not browser/GPU evidence.

Evidence: `/work/evidence/xb10afufufuf/tests-base.log`, `tests-final.log`,
`tests-followup.log`, `existing-tests.json` and `existing-tests-unchanged.json`.
`git diff --check` passes. Scope verification finds only the seven allowed
files, one appended KNOWLEDGE section, unchanged original tests, byte-identical
`classifyParity` and untouched `xb10_bundle.mjs`. The code/test/fixture bytes
tested before Chromium remain unchanged at final handoff. See
`scope-initial.json` and `verification-final.json` for the recorded checks.

## Browser evidence and remaining acceptance

The full probe completed at implementation commit `ce4213a`, with one Chromium
156.0.8078.73 process, six sequential contexts, all 24 standard views at each of
T1/T3, base/control/final roles, 320×180 DPR1 and supplied lite assets. All
contexts, Chromium and servers closed. Subsequent commits only update evidence
documentation. The exact command was:

```sh
node tools/qa/gfx/xb10_probe.mjs --mode parity --base . --final . \
  --out /work/evidence/xb10afufufuf/probe
```

Base and final point to the same supplied runtime tree because this
change edits only QA tools/tests/docs. The comparison is a reproducibility
control of that runtime with the recorded probe injection, not a runtime release
comparison.

| Profile | Exact base/final | Exact final/final | Settled controls | Equal control GLSL sets | Audited captures/pages |
| --- | --- | --- | --- | --- | --- |
| T1 | 24/24 | 24/24 | 24/24 | 24/24 | 72/72 captures, 2 pages each |
| T3 | 23/24 | 23/24 | 24/24 | 24/24 | 72/72 captures, 7 pages each |

**The M1 T1 target is met:** 24/24 exact final/final with deltaE 0, including
`pano_071_h180` and `game_8`. Every observed page is 2048×2048; each page's hash
is invariant across all 72 captures within its profile. T1 `cellAtlas0` SHA256 is
`1fa44ae2962859fb80d39f3901d3c0db5bc1fccc46e4e7f6d05aaf1d3883970b`;
T1 `cellAtlas1` is
`ead7de179b3c482a255892682f3feca2fb4d6363f4f83c5fbebe83a6c0e276e4`.
T3 `cellAtlas0` is
`22a4df2ca957896104ced2d1f0d9ae46dd004e7a777f73d9a6730d08340f4dba`;
the other six page hashes are in `probe-audit.json`. The route used exactly one
anchor and one request in each session. Original source SHA256 is
`dc6e69fdc79648c9889106155fb601e293337d58baba2bb73b2203e0c72cd1af`;
injected source SHA256 is
`0f45ce92adbed4c7d254d7f66b9bb495919d9ff3239536bbff632eacd2847794`.

The full probe exits **1**, with no fatal error. `parity.pass=false` and
`parity.selfControl.pass=false`; `parity.deterministicPass=true` with complete
coverage and 47 exact deterministic views. `nondeterministicViews` contains only
`{profile:"T3",view:"game_8",baseVsFinalStatus:"FAIL"}`. No failure is waived.

T3 `game_8` differs by **419 pixels, max channel delta 1**, at
`{x:287,y:79,width:33,height:37}` in the 320×180 image. Base/control are exact;
final differs identically from both. The control is settled and its camera,
linked GLSL set, required sign-cell pixels and all seven CPU cell-atlas hashes
match. The snapshot differs only in the cumulative sign drawn count (2100 vs
2099) and seven historical born values in inactive slots 129–135. This does not
localize the residual raster difference to the audited cell-atlas paint. Its
deltaE remains null and the noibo label remains `NONDETERMINISTIC-CONTROL`.
No tolerance, view exclusion or extra runtime fix was added. Follow-up needs
the affected draw/texture and postprocess state at this bbox, then the same
24-view T3 history in two fresh final boots; a responsible source line for this
separate residual is not established by the retained CPU evidence.

All six sessions have zero page errors and console errors. T1 has zero HTTP
errors; each T3 boot records one 404 for `/assets/n2s/N1_body_male.glb`.
`requestFailures` retain only `net::ERR_ABORTED`: 22/24/28 in T1
base/control/final and 19/26/29 in T3. The software server records 214 full-to-lite
fallback events for base and 428 for final. These are not full-asset residency
or a clean full-profile asset-load result. No count/performance run or allocation
size measurement is claimed by this follow-up; M3 catalog tests use synthetic
sizes explicitly labelled as such.

Evidence lives under `/work/evidence/xb10afufufuf/`: `probe-command.json`,
`probe-exit.json`, `probe.log`, `probe/summary.json.gz`,
`probe/parity/comparison.json.gz`, per-boot GLSL source archives,
`probe-audit.json` and the 48-row `parity-views.csv`. `compression.json` records
original and compressed hashes; gzip round-trips were byte-exact. The three
failed-view PNGs remain in `probe/parity/failures/`. `residual-pixels.json`,
`residual-invariants.json`, `residual-mask.png` and `residual-crops.png` retain
the diagnostic. The crop sheet is control/final/binary-mask at 4× nearest-neighbor
scale. Retained sample/failure images were visually inspected and are nonblank.
Original run failures remain in the evidence.

The exact `git merge-base HEAD noibo` acceptance command fails because this
archive has no `noibo` ref. The merge-base of HEAD and
`ba10fd68ce5fe3193ce1739415e8d8723cbfc0d2` equals the actual supplied base, but it
does not establish host noibo ancestry. No ref/ancestor is fabricated. The host
must check the requested equality against its real current noibo head when
importing these commits. The remaining T3 strict failure and this missing
ancestry proof keep the overall status PARTIAL. No GPU timing, display colour
or Gate B claim is made.

Host note (reviewer): host merge-base of this branch and noibo is 46496108; merged onto noibo 7182c6a4. The box-local base ba10fd68 above is not a host ref.

STATUS: PARTIAL
