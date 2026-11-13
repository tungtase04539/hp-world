# RG4dFUFU — atlas cell-31 evidence gap closed

Pinned snapshot: `c0995356369c0473f2b144a293d90c577d7aabb5`; branch `mac/RG4dFUFU`. Worktree: `/Users/macstudio/hp-world-work/macq/wt/RG4dFUFU`. Evidence (E): `/Users/macstudio/hp-world-work/jobs-out/RG4dFUFU`. Native darwin/arm64, Node v24.22.2. Read `CLAUDE.md` and relevant `KNOWLEDGE.md` §8/§8e.

Preconditions use file content only, both exit 0: `test -f tests/pages/fixtures/rg4d/compare_atlas.test.mjs`; `grep -n drawUiText js/net/nametags.js` (import line 35; nickname draws 164/166; `E/preconditions.log`). No historical ancestry precondition was inferred from the one-commit snapshot.

| Task | Met? | Result |
|---|---|---|
| 1. Two serial captures with identical nicknames | Yes | Two independent merged-tree game boots under one gpulock reservation; 15 fixed full labels × four opacity levels plus four static cells. **64/64 cells byte-identical; maximum per-cell SAD 0; candidate-vs-candidate noise 0.** All four cells 28–31 bearing `Lê Thị Ứng#6903` match themselves at SAD 0 ≤ 0. |
| 2. Same-label matching and regression | Yes | Prefer the complete same label before pixel distance. Absent labels retain nearest-SAD diagnostics as **no same-name evidence**, `pass:null`, separately from FAIL. All five original regressions retained; two added regressions give **7/0/0** plain and preloaded. Added split mode and fixed capture discriminators satisfy the 14/11 review. |
| 3. Report and acceptance | Yes | Every matched archived/fresh cell is at or below its matched-label noise. Archived cell 31 is the sole candidate residue; original-image visual review shows identical nickname glyph shapes and accents, with the differing discriminator digits. Fresh same-label pixel evidence is now complete. |
| §8e lesson | Yes | Extended the existing RG4dFU paragraph; no new lesson entry. |

## Capture and pixel evidence

`E/capture-atlas.mjs` serves this worktree on port 0 and blocks external requests. It imports the unchanged `tools/qa/mp_c2_page.js`, creates the real remote-avatar nametag instance through `__c2.makeRA()`, drives its production tag/frame/upload methods with a fixed fixture inventory, and saves `__c2.atlasPNG()`. Nicknames come from the existing mp_c2 `NAMES` array; discriminators are fixed in the evidence fixture, including `#6903`. The controlled camera disables placement culling while filling all 60 dynamic cells; no product source or served source is rewritten. This evidence covers atlas rasterization and production subtexture uploads.

GPU wait was **511,340 ms**; both boots then ran serially. Both report **TIER 3**, `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`, font status `loaded`, **60 subtexture uploads / 0 upload failures**. Game ready times were 8478/8419 ms. Each boot logged six local 404 console messages and zero page exceptions; no external requests were made. These captures do not establish whole-scene asset completeness or performance.

Fresh inputs: `E/capture1/atlas.png`, `E/capture2/atlas.png`; both SHA-256 `b74a78a3552bdeb325cd8d2938f662058b9b25bb131e1a66cad3e31bd5a642c5`. Observed labels and original draw coordinates/fonts are in each capture's `labels.json` and `capture.json`.

| Comparison | Noise SAD | Maximum matched SAD | Exact full cells | Candidate residue | Exit |
|---|---:|---:|---:|---|---:|
| Fresh capture 1 ↔ 2, same-label helper | 0 | 0 | 64/64 | None | 0 |
| Fresh capture 2 against capture 1 only | 0 | 0 | 64/64 | None | 0 |
| Archived final against BASE1/BASE2, same-label helper | 0 | 0 | 63/64 | Cell 31, no same-name evidence | 0 |
| Original unlabelled nearest-SAD policy, diagnostic | 1,240,466 | 1,326,593 | 63/64 | Original cell-31 failure, margin 86,127 | 1 expected |

`E/fresh-direct-pair.json` independently compares every corresponding raw RGBA cell across the two different files; all 64 SADs are 0. `fresh-compare.json` retains both directed BASE noise searches; `fresh-cross-only.json` excludes candidate self-reference. No rescaling, alpha normalization, registration shifts or additive tolerance.

Archived inputs remain read-only under `/Users/macstudio/hp-world-work/jobs-out/RG4d/browser/`: `stable-base1/mp_c2_avatars/atlas.png`, `stable-base2/mp_c2_avatars/atlas.png`, `final-candidate/mp_c2_avatars/atlas.png`. Full paths, hashes and all 64 labels are in `archive-labelled-compare.json` / `archive-labels.json`. Labels were annotated from the original images; annotations propagate between captures only through exact full-cell RGBA SHA-256 matches. Only BASE2 cell 30 and final cell 31 needed additional annotations.

Matched-label BASE calibration has **126 matched directed cells, all SAD 0**. The remaining BASE inventory differences are BASE1 cell 56 `Hồ Sỹ Dũng#5150` and BASE2 cell 30 `Đặng Quốc Việt#1361`, each explicitly listed as no same-name evidence. They previously supplied the 248,202 / 1,240,466 unlabelled noise maxima; that was inventory variation, not a pure antialiasing floor. The new matched-label threshold is stricter and remains 0. Original-crop visual review also confirms these two nickname glyph renderings against BASE2 cell 38 `Hồ Sỹ Dũng#7562` and BASE1 cell 21 `Đặng Quốc Việt#4863`, with differing suffixes/opacity; see `E/baseline-unmatched-contact.png`.

Archived final cell 31 is at **(768,448), 256×64**, label `Lê Thị Ứng#6903`. Its exact complete label is absent from both BASE inventories. Fallback remains **BASE1 cell 35**, (768,512), SAD **1,326,593**. The original RG4dFU evidence JSON misidentified this reference as Vũ Đức Thắng; direct image review confirms **`Lê Thị Ứng#7691`**. Visual review of the original crops confirms the same nickname glyph shapes and Vietnamese accents, with changed suffix digits; no historical full-cell byte equality is claimed. `E/cell31-original-contact.png` shows archived final 31 / BASE1 35 above fresh capture 1 / 2 cell 28, without image scaling or pixel normalization. The two fresh atlases additionally prove exact `#6903` self-matches at every opacity level.

Split mode uses supplied, validated cell-relative name/discriminator rectangles: nickname-region RGBA SAD is minimized over the same nickname after removing the numeric suffix; discriminator digits receive only ink and contrast checks. The fresh run passed **60/60 nickname regions at SAD 0**, minimum discriminator ink **187 pixels ≥ 8**, minimum peak unpremultiplied RGB contrast **5.124154 ≥ 3** against the pill colour. This contrast check retains intended fade alpha in name SAD and is not a whole-scene contrast claim. Rectangles are in `fresh-split-labels.json`; results in `fresh-split-compare.json`. Negative controls still reject changed nickname bytes, missing digits, low contrast and incomplete metadata.

## Commands and exits

All commands ran from the worktree. `E/commands.json` records the exact argument/environment forms; `E/comparison-commands.json` records every comparison CLI invocation, including absolute PNG/label/output paths. No full suite was run.

| Command (E as above) | Timeout | Exit | Evidence |
|---|---:|---:|---|
| `node E/capture-atlas.mjs` | 3,000 s | 0 | `capture.log`, both capture directories |
| `node --test tests/pages/fixtures/rg4d/compare_atlas.test.mjs` | 180 s | 0 | `helper-plain.tap`: 7/0/0 |
| Same with `--import ./tests/net/register.mjs` | 180 s | 0 | `helper-preload.tap`: 7/0/0 |
| `node --test E/fails-on-base.test.mjs` | 180 s | 0 | `regression-candidate.tap`: 2/0/0 |
| Same with `RG4DFUFU_COMPARE_MODULE=file://E/base-compare-loadable.mjs` | 180 s | 1 expected | `regression-base.tap`: 0/2/0 |
| `node E/run-comparisons.mjs` | 660 s; each child 120 s | 0 | `comparisons.log`; 4 accepted comparisons and 1 expected legacy rejection |
| `node E/pixel-evidence.mjs` | 120 s | 0 | `fresh-direct-pair.json`, original-image crops |
| Required `test_select.mjs --base c0995356369c0473f2b144a293d90c577d7aabb5 --run --concurrency 1 --test-timeout 90000`, `CHROME_PATH=E/chrome-cpu` | **5,400 s** | 1 | `test-select.log`; all failures reproduced on BASE |
| `node E/replay-base.mjs`, same Chrome environment | **6,000 s** | 1 | `base-replay.log`, pristine/restored records |
| `node E/compare-failures.mjs` | 120 s | 0 | `failure-comparison.json` |
| `git diff --check`; `git diff --quiet c0995356369c0473f2b144a293d90c577d7aabb5 -- js content tools` | 10 s | 0 | Only WRITE_SET changed; protected sources byte-equal |

The new fails-on-base regression loads the helper from `git show c0995356369c0473f2b144a293d90c577d7aabb5:tests/pages/fixtures/rg4d/compare_atlas.test.mjs`; only the pure PNG import URL is rebased to this worktree so that the pinned module can load from E. The unmodified pinned source is retained as `base-compare-source.mjs`. Both cases fail on that implementation: a pixel-exact wrong-label cell hides a changed same-label glyph, and an absent label becomes FAIL. Both pass on the delivered helper. This uses the pinned base itself, not an invented historical substitute.

## Regression selector and base/env classification

`TEST_SELECT_INFO base=c0995356369c0473f2b144a293d90c577d7aabb5 changed=3 selected=53/1719 full=no`. The selector ran 52 files after its Darwin quarantine excluded `tests/fix2fu_watchdog.test.mjs`; `TEST_SELECT_DARWIN_SKIP` is base/env. It reported `TEST_SELECT_WAIT 1 slot=1/6` and proceeded. FULL was never selected; SELECTOR_FULL_SKIPPED does not apply.

```text
TEST_SELECT pass=755 fail=54 files=52 ms=841693 skip=10
```

Only the 11 failing existing files were replayed on a **pristine pinned snapshot in this same worktree**. The replay temporarily projects just the three allowed job files to pinned content/absence, proves a clean status and pinned diff, then restores their saved bytes in `finally`; product JS/content are never written. Records: `base-replay-pristine.json`, `base-replay-restored.json`.

```text
TEST_SELECT pass=67 fail=54 files=11 ms=441402
```

`failure-comparison.json` matches **54/54** failing case signatures: names, assertion locations, error messages/categories and first repository stack sites. All are **base/env**, including the existing E10 census contract, NX79/NX86 process fixtures, G3a/G3c/G4d/NX21 graph/source-export checks, I1e/NX07/NX75 Linux `/proc` supervisors, and existing build-pages release-plan refusals. Linux CI remains responsible for its normal rerun. There are no new or changed-test failures.

The selected existing E9 browser test ran headless and passed (real-font atlas ink/contrast). `E/chrome-cpu` starts installed native Chrome with `--disable-gpu --disable-webgl`; the hardware claim above comes from the separately leased Metal captures. On Darwin the already-failed I1e test left its own detached fixture alive in both runs. Only those session-owned descendants were SIGTERMed after verifying current ancestry through this job's original tool-shell/runner, PID start time, unique fixture log and worktree cwd. Ownership and per-PID signal audits are retained as `selector-fixture-*` / `base-fixture-*`. No process was selected by name, port, command line or base SHA.

## Scope and decision

Repository changes are exactly `docs/RG4dFUFU_REPORT.md`, `tests/pages/fixtures/rg4d/compare_atlas.test.mjs` and the extended RG4dFU §8e paragraph in `KNOWLEDGE.md`. Incidental: **none**. No js/content/tool edits, installs, network fetches, push, deployment, release or child agents. The identical report is written to `E/RG4dFUFU_REPORT.md`.

Every matched cell passes its unmodified measured threshold; the sole historical candidate residue has identical nickname glyph rendering by visual check, and the exact missing label now has complete fresh self-comparison evidence.

STATUS: GO
