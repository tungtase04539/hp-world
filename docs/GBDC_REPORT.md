# GBDC — source-based street-decal bundle (unpublished)

GBDC_BUNDLE sha256=32c0badeec667edd3cfc0a86611c81d92b1049b7d9ef570848f3c53f9298cae2 files=12

The generator, hermetic tests and verified handoff bundle are complete. Publication, catalogue integration and asset repinning belong to the subsequent laptop jobs. This report makes no owner approval or rendered-game/GPU claim.

Pinned base: `079a7d6b7b106f66647e370bc1d227f7f7a529a4`. Branch: `mac/GBDC`. Host: native macOS arm64, Node 24.22.2. Evidence: `/Users/macstudio/hp-world-work/jobs-out/GBDC`.

## Sources and provenance

Applied the binding source override: load the six attached GPT Image PNGs; no procedural paint command or generated production PNG is committed. All six PNG hashes and the prompts.jsonl hash were verified before image interpretation. Every source is 2048 x 2048, 8-bit RGBA. Original source bytes are unchanged. FULL uses their authored alpha through the shared ingest pipeline; the LITE treatment is detailed below. Alpha denotes coverage.

Provenance source is `gpt-image-2.5-sunburst medium 2048 transparent`, ledgerTag is `bulk:<id>`, sourceSha256 hashes the original PNG, and promptSha256 hashes the UTF-8 prompt string. The visualTextCheck date is the constant `2026-11-13`; the recorded review checked visible text/logos only.

| id | source PNG SHA-256 | prompt SHA-256 |
|---|---|---|
| xd3_d_oil_drips | 1fc42f9dd40bead349a8531ee69e5aec90f5a6283fbd7706b124c2c4092bd5d0 | d6361f38d8ef2c8a4685e94d4d77038e83492b2092e86776e3869e148b24d5d3 |
| xd3_d_quan_spill | d201e716e01d0f11a3e4338ae44984444e64231746dbb2d679e23d8bab8c759c | 7fa08aa14119f5946d1d8ea5b2368b843f94aaaaca609ba1bf22ba904b1d8f82 |
| xd3_d_food_grease | e001ca656dcb5d78d1575a19bb1c2dcdfcc36d44657ec4b8a08d36545a81c781 | 6afd38591b01611eae4705b8d501ce49534a3309de37ad5faa2dbcc8478a9a2d |
| xd3_d_wet_wash | 07fdc3d08ca9f63c124c91e7ae1954ae97f84983c682b29fc23f0b71c08a60a6 | 7ba07afc9d1d8b6176784a061c1b255c9e8a2bec9f6d85ce872e0ca57f4fea69 |
| xd3_d_market_litter | f7dc0aa430c050880541b4d48cc68193435d8e4c1aa0e7859b9254e76907ada8 | e9b56dac4e88d0a94b85d14895e6f1e0ce4cd52374c6cd6478504e7af52b4cc8 |
| xd3_d_pole_base | 4074c75455efc3f3de7db018abda8a37edc6a76e24b734fd03bf07ff091c21eb | b2830deff893b748afb6ca1b9882bf8249337cfe764c06a78e04e0c9dc67e6d4 |

## Bundle and reproducibility

- Generator SHA-256: `e8b1fa53c18c368db5d36c298a615f4063fca979c5c6c110b659854ce2fd3e20`.
- Fragment SHA-256: `fa6111f5a95b3b6f9638b7a703d6da2d191e639b13b24fd12683bfbe19350ea9`.
- rulesHash: `84f610271238bf570c9c6b1914073439f872d878b7f09fcbed1bfd1e1ca49a18`.
- Encoder: `v1_50_0_2`, WASM SHA-256 `dea2778b6d1705b4fdf12053e94cda0ac1cc4340a7e06911778a003ba785808a`.
- KTX2 payload: 1,456,271 bytes (1.388808 MiB); tar: 1479168 bytes.
- Two fresh, independent builds produced the identical tar SHA above (`run1.sha256`, `run2.sha256`, `determinism.json`). Each delivered FULL/LITE encode also passed the ingest determinism check.
- ustar contains exactly 12 contract KTX2 paths plus textures_fragment.json and GBDC_MANIFEST.json. Paths are sorted; mtime/uid/gid are zero, mode is 0644, with no extended headers. No host paths or usernames are in the manifest.
- Both temporary build directories were deleted after copying the handoff, contact and QC. No 2048 source PNG was copied into the handoff or Git.

## Art contact and fit

Inspected contact.png: six decoded FULL mip-0 decals on mid-grey asphalt (top) and light paver (bottom). No visible text or logos were found. Columns are labelled here only:

1. `xd3_d_oil_drips`: Dark irregular oil drips, smear and subtle sheen.
2. `xd3_d_quan_spill`: Tea/broth spill with pale amber pools and droplets.
3. `xd3_d_food_grease`: Dark amber grease blotches and small crumbs.
4. `xd3_d_wet_wash`: Damp darkening, runnels and small highlights.
5. `xd3_d_market_litter`: Blank scraps, leaves, stems and grime; no printed packaging.
6. `xd3_d_pole_base`: Grime/moss ring with an empty centre.

FULL is 1024 x 1024 with 11 mip levels; LITE is 256 x 256 with 9 levels. All 24 delivered mip/profile measurements pass unchanged decal gates: luma PSNR >=30 dB and alpha-0.5 coverage mismatch <=1%.

The shared ingest policy currently caps LITE at 512 and does not use row.lite for encoding. The generator therefore uses the original 2048 source pass for FULL and a separate verified 256-source ingest pass for LITE, both with checkDeterminism:true and contacts:true. LITE is independently encoded; no FULL transcoding or codec/policy changes are used.

The market-litter LITE matte uses smoothstep(0.35,0.65) after area resizing. This removes weak matte remnants while preserving the 50% contour and RGB; its initial 1.123047% mip-2 coverage mismatch becomes 0.976563%. Other LITE rows use only linear-light area resizing. The original source PNGs and FULL output are unaffected. QC records the derived LITE source hash and processing.

**Corrected reference fact:** the pinned XD5/dec_ground_oil1 blobs are actually FULL 1024 (160,237 bytes) and LITE 512 (57,171 bytes), not LITE 256. The explicit GBDC shared contract remains 256. Thus GBDC matches the required dimensions; it does not have the same physical LITE dimensions as that reference. The subsequent integration must account for this policy/contract difference before claiming runtime pool fit. Evidence: template_fit.json.

### FULL metrics

| id | bytes | PSNR mip 0 / 2 (dB) | coverage mismatch mip 0 / 2 (%) | source alpha coverage (%) |
|---|---:|---:|---:|---:|
| xd3_d_oil_drips | 181539 | 40.309597 / 39.784970 | 0.119209 / 0.195313 | 24.726343 |
| xd3_d_quan_spill | 175749 | 41.227573 / 38.313396 | 0.077820 / 0.155640 | 33.495784 |
| xd3_d_food_grease | 202717 | 36.138554 / 36.677439 | 0.086021 / 0.161743 | 38.247180 |
| xd3_d_wet_wash | 246097 | 32.119300 / 36.261213 | 0.127316 / 0.265503 | 55.848026 |
| xd3_d_market_litter | 261372 | 35.666961 / 34.288785 | 0.147057 / 0.300598 | 37.006855 |
| xd3_d_pole_base | 247579 | 32.276302 / 35.819170 | 0.160980 / 0.286865 | 53.232789 |

### LITE metrics

| id | bytes | PSNR mip 0 / 2 (dB) | coverage mismatch mip 0 / 2 (%) | source alpha coverage (%) |
|---|---:|---:|---:|---:|
| xd3_d_oil_drips | 19596 | 40.526931 / 38.544684 | 0.205994 / 0.390625 | 24.792480 |
| xd3_d_quan_spill | 20706 | 38.528426 / 34.153407 | 0.154114 / 0.512695 | 33.442688 |
| xd3_d_food_grease | 22372 | 38.505914 / 35.273471 | 0.154114 / 0.439453 | 38.237000 |
| xd3_d_wet_wash | 26338 | 40.314623 / 39.204380 | 0.241089 / 0.708008 | 55.767822 |
| xd3_d_market_litter | 26056 | 36.655811 / 31.510559 | 0.038147 / 0.976563 | 37.054443 |
| xd3_d_pole_base | 26150 | 39.413884 / 35.234870 | 0.286865 / 0.488281 | 53.279114 |

## CLI

```sh
node tools/gfx/decal_gen.mjs build --src <verified-GBDC-src> --out <fresh-directory> --jobs 2
node tools/gfx/decal_gen.mjs encode --src <verified-GBDC-src> --out <directory> --jobs 2
node tools/gfx/decal_gen.mjs pack --in <encoded-directory> --out <bundle.tar>
node tools/gfx/decal_gen.mjs verify --tar <bundle.tar> --git-check
node tools/gfx/decal_gen.mjs merge --fragment <textures_fragment.json> --into <copy-of-textures.json>
```

Jobs above two, malformed/mismatched source ledgers, wrong production dimensions, non-contract paths, missing twins, corrupt payloads, policy mismatch and duplicate/partial merges are refused. Merge is sorted and idempotent. The merge regression removes the additions and recovers the original real manifest bytes. The production content manifest was not edited.

## Acceptance A0–A6

| gate | result / exit | evidence |
|---|---|---|
| A0 guidance, pinned contracts, dependencies | PASS; 8/8 source predicates; imports 0 | requires.json, source_checksums.json, source_metadata.json; CLAUDE.md, KNOWLEDGE.md section 6 + X0e/X0ePUB, X0e_PIPELINE.md read |
| A1 before-edit census | PASS; no pre-existing decal_gen/XD3D/xd3d references under base tests/tools | census.txt (empty) |
| A2 failing first | expected exit 1; initial 14 red before generator edits; final 15 red on detached base, zero skips | base-red.tap, base-red-initial.tap, base-red-final.tap; first assertion GBDC rows [] |
| A2 final | 0; 15 pass / 0 fail / 0 skip both plain and preloaded | final.tap, final-preload.tap |
| A3 two builds, QC, tar and Git verification | 0/0 builds; identical SHA; verify 0 | run1.log, run2.log, determinism.json, qc/XD3D/*.json, verify.log, verify-final.log |
| A4 measured dimensions, bytes and coverage | PASS for explicit 1024/256 contract; reference-size fact corrected above | metrics.json, template_fit.json |
| A5 named regression group | 0; 33 pass / 0 fail / 0 skip | regression.tap |
| A5 brand / i18n / assets | 0 / 0 / 0; no new JS findings | ci_brand_grep.log, check_i18n_js.log, check_assets.log |
| A5 selector | FULL expansion skipped per binding host exception; every per-file affected test attempted; inherited/environment failures below | selection.json, selection-per-file.json, selection-run.json, selector-run.log, selector-resume.log, base-env.json |
| A6 scope / Provides / review | PASS; allowed files only; small PNG fixtures only; no production binaries in Git | scope.json, provides.json, diff-stat.txt, self_review.md |

The specified regression command used tests/net/register.mjs and exactly gfx_ktx2, gfx_xb3_ktx2, e10_hermetic_census, nx225_hermetic_census and asset1_brand_grep. The new root test self-loads the register as its first statement and dynamically imports repository modules afterwards.

## Selector and baseline results

SELECTOR_FULL_SKIPPED: tests/fixtures/gfx_gbdc/README.md được 46 test dùng (> 40). The full suite is forbidden for this job. The exact per-file dependency/name union has 53 files. A conservative explicit input list selects 53 files with full=false; no full suite was run.

The requested selector CLI --base/--run was invoked with that explicit fallback list (exit 1 after controlled cleanup of the hanging Linux fixture); the resumed runner exits 1 for the inherited failures. Selector JSON generation exits 0. Its Linux watchdog fixture failed and retained processes, so the interrupted selector was resumed through the unchanged exported runTests runner. The watchdog file was rerun independently on both candidate and detached pinned base. The resumed runner covers the other 52 files:

`TEST_SELECT pass=741 fail=15 files=52 ms=1104007 skip=10`

Selected release-tool tests use the committed stub_wrangler with --dry-run; their guarded non-dry branch checks refusal only. No Wrangler executable or deployment ran. The selected native viewport lane was attempted with its existing headless/Metal/gpulock configuration. Shared GPU admission timed out identically on base and candidate before Chromium launched. There is no rendered-browser or GPU validation claim.

| base/env file | failing cases | identical cause |
|---|---:|---|
| tests/fix2fu_watchdog.test.mjs | 3 | Linux /proc absent; retained fixtures cleaned with verified ownership |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | Linux prctl absent from macOS libc |
| tests/v2/fixtures/nxjc/rendered.test.mjs | 2 | Shared native GPU lease timeout before Chromium launch |
| tests/v2/i1e_activation.test.mjs | 1 | Linux /proc absent in process lifecycle census |
| tests/v2/nx07_migration_scope.test.mjs | 2 | Linux-only supervisor refuses darwin |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | Linux-only supervisor refuses darwin; no startup-held event |
| tests/pages/build_pages.test.mjs | 2 | Inherited pinned HEAD release-plan/source-context refusals; dry-run stub expects status 2 but build refuses with 1 |

Failure names and normalized causes were compared to the detached pinned base, with unchanged test-source hashes. The full normalized Pages diagnostics also match by SHA-256. There are 18 matched baseline/environment failures in total: 15 in the printed resumed summary plus the separately bounded three-case watchdog file. The two Pages release-plan refusals are inherited baseline failures; Linux-only /proc and prctl failures, unsupported darwin supervisors and shared GPU admission are environment results under the binding Mac test rule. New/changed GBDC tests have zero failures.

Only processes started by this session were signalled for retained fixture cleanup, after verifying ancestry to the original own shell and cwd within this worktree/evidence tree. No shared GPU lock was recovered, foreign port freed, or foreign process signalled. Ownership checks are in the saved process audits and controller scripts. The detached base worktree is removed after comparison.

## Scope, handoff and limits

Incidental: none. Only tools/gfx/decal_gen.mjs, tests/gfx_gbdc_decal_gen.test.mjs, tests/fixtures/gfx_gbdc/** and this report are committed. The six committed PNGs are 64 x 64 synthetic fixtures of at most 783 bytes; production 2048 PNGs remain read-only attachments. js/assets.js, content/gfx/**, shared processing/encoding/verification tools, tex_rules.json and KNOWLEDGE.md are unchanged.

Handoff: gbdc_art.tar, gbdc_art.tar.sha256, GBDC_MANIFEST.json, textures_fragment.json and contact.png in the assigned evidence directory. The tar is ready for the laptop verification/publication workflow. This job performed no push, publication, deployment, release, install, download or paid API call. Catalogue integration and ASSETS_SHA repinning remain subsequent jobs, and the 256-vs-512 LITE integration difference is explicitly recorded above.

## GBDC (2026-11-13)

Recheck physical KTX2 headers at the pinned asset SHA: authored row.lite and dispatch reference notes do not establish encoded dimensions. Keep the shared pipeline immutable, use an independently verified source-cap pass for a smaller required variant, record any LITE matte treatment, and exclude host/timing/cache data from deterministic tar metadata. A source override replaces paint tests with source-ledger/hash invariants; no generated art source belongs in the code commit.

STATUS: GO
