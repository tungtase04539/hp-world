# NX127 — Content JSON English completeness ratchet

NYBa adds a standalone, data-only audit for every nested object with a string `vi`. English must be a nonblank string, Unicode must be intact, and placeholder names must match as a multiset, including repeated names. Real place names retain Vietnamese spelling and still require `en`; identical names are valid.

Source: dispatch root commit `7be5bb8cde26cdddbe63c84856bf4f764ddb488f` (recorded before edits). Attached inspection source: noibo `f3e0d216df5fc6c4c36ca5c6596bcb4787454600`. Implementation commits: `29b433c` (owned regression first) and `9076400` (audit and initial baseline). Evidence directory: `/work/evidence/nyba/`. Input SHA-256 values are recorded in `input-hashes.json` and checked against all six entries in the attached manifest; `dispatch-census.json` contains all dispatch content hashes and counts. The dispatch checker SHA-256 is `f4452a0424876b23ec78189f0e500f510375b53a14e155c893d781d6dd807a45`, and look-kit SHA-256 is `fc40de2057d57467e5ff21c4cd5898564948ba031894178fe0253f72741395cd`, both matching the inspected input. `source-checks.json` records these and the brand-scanner hash.

The initial owned regression ran against the actual legacy `audit()` with a content JSON source before the new module existed. `base.tap` records exit 1: an assertion that the single missing English pair produced zero findings (`0 !== 1`). It is a coverage failure, not a missing file/import error. The completed regression also ran before implementation (`base-owned.tap`, exit 1). The legacy audit remains unchanged and cannot certify content completeness.

`scanContentPairs(value, {file})` returns `{file,pointer,code,vi,en}` findings. The JSON pointer identifies the pair object and escapes `~`/`/`; missing `en` is represented as null. The walker visits nested arrays/objects, never interprets content strings and does not mutate input. `compareContentBaseline(findings, baseline)` accepts a findings array or `{findings,perFile}`, and returns `new`, `fixed`, `outstanding`, per-file counts and `ok`. Fingerprints include file, pointer, code and canonical VI/EN values; duplicate findings retain multiplicity. Any new fingerprint or per-file increase fails CI even when another debt item disappears. Full scans report deleted-file debt as fixed; explicit file scans compare only their selected scope.

The CLI supports `--root DIR`, `--files comma,separated`, `--json`, and `--ci`. Paths are repo-relative POSIX and output sorts deterministically without timestamps. Bad JSON is `ContentJSONError/INVALID_JSON`; malformed UTF-8, read errors, invalid policies and invalid options fail closed with structured diagnostics. Excluded authoring JSON must still parse. Strict mode exposes all findings; CI reads the committed policy and never writes it. No package scripts or workflows changed.

Dispatch measurement is **305 JSON files / 716 missing English pairs**, compared with the attachment's 303 / 716. The reviewed exclusions cover 17 files and remove 283 missing pairs; 288 files remain in scope with **433 missing English pairs** and no parse, Unicode or placeholder errors. These are observed dispatch counts, not hardcoded product requirements. `ci.json` and `inventory.json` preserve every file, including files with zero findings and excluded files.

| Retained debt file | Findings |
| --- | ---: |
| content/gfx/veg/understory.json | 8 |
| content/v2/jobs_food.json | 61 |
| content/v2/jobs_food_look.json | 136 |
| content/v2/jobs_port.json | 72 |
| content/v2/jobs_service.json | 57 |
| content/v2/so/chuyen_cu.json | 36 |
| content/v2/so/cong_trinh.json | 40 |
| content/v2/so16/layout.json | 9 |
| content/v2/transit_geo.json | 14 |

`tools/i18n_content_allow.json` is the only production baseline file, with `version: 1`, reviewed reasons and the initial baseline. The exclusion review (`exclusion-review.json`, `exclusion-consumers.log`) verified:

- `content/v2/look_kit.json` is the D4 appearance asset/design catalogue (`docs/v2/design/D4/SPEC.md:676–677`); no JS module loads it as player text. Runtime NPC conversion currently uses `lookKitId: null` (`js/shared/v2/npc80/convert.js:57`). Its actual tool consumers are asset build/check inputs (`tools/npc5/build_host.mjs:265`, `tools/npc5/check_kit.mjs:291,769`).
- `content/gfx/kits/*.json` matches only direct kit files. The normalizer explicitly ignores `vi`/`en` metadata (`tools/gfx/kits_normalize.mjs:22,69–72`). Removing these labels in memory leaves all 14 normalized kits byte-identical. Runtime grammar and LOD consumers use architectural parameters. The pattern excludes no nested or future directory.
- `content/gfx/veg/species.json` supplies design species names. The compiler selects numerical/ID render fields (`tools/gfx/xb6_data.mjs:9`) and none of the 13 Vietnamese labels appears in generated vegetation data.

All other `content/gfx` JSON, proper names, VI-only pairs and `jobs_food_look.json` remain covered. Fixture coverage proves these boundaries, including a future nested kit directory.

Initial capture was an explicit authorized authoring action, after measuring and reviewing the exclusions:

```sh
timeout 120s node tools/check_i18n_content.mjs --root . --capture-baseline --json
```

Exit 0; evidence `baseline-capture.json` and `baseline-capture.sha256`. Capture requires a complete content scan, cannot combine with `--ci`/`--files`, and refuses parse errors. Repeated capture is byte-stable; repeated CI/strict audits leave the policy bytes unchanged. Captured debt is not a claim of completed translation.

Validation performed:

- `timeout 120s node --test tests/i18n/nx127_content.test.mjs`: exit 0. TAP variant `--test-reporter=tap` is saved as `final-parity.tap`: 15 pass, 0 fail, 0 skip/todo. Fixtures cover exactly one missing EN, empty/non-string EN, balanced/mismatched/repeated placeholders, nested arrays and escaped pointers, malformed JSON, identical proper names, damaged Unicode, invalid UTF-8, literal inert code strings, API/CLI parity, swaps within/across files, duplicate fingerprints, pure removals, deleted files, scoped scans, deterministic capture and invalid configuration.
- `timeout 120s node tools/check_i18n_content.mjs --root . --ci --json`: exit 0, `ci.json`: 0 new / 0 fixed / 433 outstanding. Full per-file inventory is retained.
- `timeout 120s node tools/check_i18n_content.mjs --root . --json`: expected exit 1, `strict.json`: all 433 legacy missing-EN findings are visible.
- Two full CI outputs compare byte-for-byte (`ci-stability.exit`: 0), SHA-256 `1250e937f27a89950e0273cf1532e0435a35b2f5d59c79a7a106a7fa996adfd0`.

The selected-test schema gate passed: `test-selection.json` has `full: false`, 34 selected files out of 1,326; `assert-selection.log` records the supplied assertion's exit 0. The required `timeout 1800s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run --no-cache` completed with exit 1, within its timeout. Literal result:

```text
TEST_SELECT pass=365 fail=3 files=34 ms=1600625 skip=20
```

The failing files are `tests/e10_hermetic_census.test.mjs` and `server/test/nx102_route_census.test.js`. Both were independently reproduced on BASE using the primer's `baseRerun` helper (`base-e10.json`, `base-server.json`: fail, zero unknown/error; replay wrapper exit 0 verifies the failures). E10 identifies the existing host-path literal in `tests/npc5/nk1b.test.mjs`; both that file and E10 have identical BASE/candidate hashes (`e10-source-equality.json`). The server file timed out at its own 90s limit in production discovery, then failed its independent-resolution assertion. Its test, census implementation and fixtures also match BASE (`server-source-equality.json`). These unrelated files remain read-only. The 20 existing skips are not counted as passes; all 15 owned NX127 tests ran without skips. Recomputing selection after edits yields exactly the same bounded 34 files (`test-selection-final.json`, `selection-equality.json`).

`contract-behaviour.json` proves all six required/provided function exports by import and behavior and all eight regex contracts, including data/report contracts. The owned coverage tests prove content completeness rather than a generic EN match. `immutable-checks.json` verifies all 305 content JSON files and 15 tracked protected source/manifests unchanged, including generated outputs, gameplay/world entry files, existing checker and brand scanner. Root package manifests are absent on both BASE and candidate. There are no world/render/content/asset changes; no render diagnostic or browser/GPU run is required. No dependency was installed, no network content fetched and no push/deployment performed.

Final checks: `timeout 120s node /work/attach/NYBa-in/audit_job.mjs --base "$BASE" --out /work/evidence/nyba/audit.json` exits 0: eight current-file REQUIRES/PROVIDES contracts, ten files inside the exact WRITE_SET, zero new brand findings. Evidence is `audit.json`/`audit.log`; `self_review.md` maps every acceptance item to its command, exit and evidence. `diff-stat.txt` and `diff-check.txt` preserve the BASE diff inventory and clean whitespace check. Host log gates remain the host's responsibility.

The post-commit `timeout 2700s node /work/attach/primer/accept_check.mjs --tag NX127 --spec /in/task.md --report docs/NX127_REPORT.md --tests-timeout-sec 2400 --out /work/evidence/nyba/accept.json` completed its bounded test selection and BASE replay. It confirmed 365 pass, three failures in two preexisting files, zero newly failing files and zero unknown classifications. Its literal nested selector result is `TEST_SELECT pass=365 fail=3 files=34 ms=1500863 skip=20`. The helper's initial exit 1 was solely `evidence_empty`: its `evidenceDirs()` regex captured the sentence-ending period in `E=/work/evidence/nyba.` and looked for `/work/evidence/nyba./` instead of the existing canonical evidence. `accept.json` and `accept.log` retain that failure unaltered.

An ordinary-file compatibility copy of all 97 existing evidence files was placed at the helper's parsed path; `accept-evidence-compatibility.json` records matching SHA-256 values. Canonical evidence remains in `/work/evidence/nyba/`; the compatibility directory's trailing period means it is not a portable export path. The unmodified helper then passed its metadata-only recheck with exit 0 (`accept-evidence-recheck.json`/`.log`/`.exit`). The final post-report-commit invocation uses `timeout 120s node /work/attach/primer/accept_check.mjs --tag NX127 --spec /in/task.md --report docs/NX127_REPORT.md --no-tests --out /work/evidence/nyba/accept-final.json`; its result is saved separately. This metadata check uses the complete test and BASE-classification evidence from the preceding run. Its `tests_skipped` warning describes only the metadata invocation. The helper's `provides_unverifiable` warning concerns the prose sentence following the four machine-readable Provides lines; all four match, and the separate job audit and behavior checks prove all eight REQUIRES/PROVIDES contracts. The input spec and helper remain unchanged.

An initial evidence-only probe assumed a brand outside the repository denylist; it was corrected to use the existing watch list and all behavior checks pass. Another evidence-only hash probe assumed a root package manifest; the corrected check records matching absence. Neither probe changed production or shared files. Translation quality and the 433 recorded missing pairs remain future content work; this change establishes detection and a ratchet, without claiming those translations are complete.

Append-ready knowledge: content completeness requires walking each `{vi,en}` object, not merely checking translated catalogue keys or damaged text. Compare finding identities and multiplicities as well as file totals; total-debt reductions must never hide a new defect. Keep design exclusions narrow and justified, and record initial capture explicitly. Strict-mode failure can coexist with a passing CI ratchet when all remaining translation debt is recorded.

NYBaFU follow-up (2026-11-11), based on box root commit `09ff19fe8361a92ad70afd275d04412d0d79a758`: narrowed question-mark damage checks to the current string's non-ASCII letter context or an intact matching word in its language twin. Pair comparison matches whole letter/mark words and replaces each internal `?` with one letter; translated word order may differ. Attached doubled question marks in accented text, including `Chọn??`, remain detectable. NFC is used only for this comparison; source strings and finding identities are preserved. The surrogate, U+FFFD and two mojibake checks remain unconditional. The exported API and finding codes are unchanged.

The Unicode fixture now pairs `Ch?ose` with `Choose` and `Chọn??` with `Chọn`, and includes passing `Who?Me` and `Really??` pairs. Added regressions exercise both language directions, non-ASCII context elsewhere in the same string, decomposed accents, whole-word matching, repeated replacements and all unconditional Unicode failures. Before implementation the updated suite failed four tests (`regression-before.tap`); the completed suite passes all 18 tests with zero skips/todos (`regression-final.tap`). An intermediate test incorrectly paired `Ch?n` with `Choose`; it was corrected to `Chọn` so the expected replacement is one letter (`regression-after.tap` retains that failure).

Follow-up evidence is in `/work/evidence/nybafu/`. `node tools/check_i18n_content.mjs --ci` exits 0 with `Content VI/EN: ci; 305 files; 433 findings; OK`. CI JSON before/after is byte-identical: 0 new, 0 fixed, 433 outstanding (`ci-before-json.json`, `ci-after.json`, `baseline-parity.json`). The policy SHA-256 remains `218b4d74c66f87fcba625387e166e252756c96c98237ad3709ab90f95cf09ce7`. Only this report, the checker, its owned test and Unicode fixture are modified. Both task acceptance commands pass. The initial acceptance invocation on the provisional PARTIAL report was metadata-only (`accept-initial.json`); it supplied no test evidence.

Post-commit acceptance ran `node /work/attach/primer/accept_check.mjs --tag NYBaFU --report docs/NX127_REPORT.md --tests-timeout-sec 2400 --out /work/evidence/nybafu/accept-tests.json`, which invokes the required `test_select.mjs --base <root> --run` and replays failed files on BASE. Adding the report selects one additional test, for 36/1,356 files with `full: false` (`test-selection-final.json`, `selection-diff.json`). Its literal selector result is:

```text
TEST_SELECT pass=373 fail=3 files=36 ms=1574626 skip=20
```

The three failures are in `tests/e10_hermetic_census.test.mjs` and `tests/v2/fixtures/nxjc/rendered.test.mjs`; both also fail on the unmodified root commit. There are zero newly failing files, zero unknown classifications and zero added skips/todos. The selected browser test hits its 300,000 ms game-readiness timeout on both candidate and BASE (`selected-rendered-summary.json`, `base-rendered-summary.json`); it provides no successful render validation. The existing 20 skips are not passes. Acceptance exits 0 with `ACCEPT_SUMMARY ok=1 status=GO fails=-` and only the `tests_preexisting` warning (`accept-tests.json`, `.log`, `.exit`). Implementation commits are `3a04a3f` and `bf159e9`; the final report commit changes no executable files. A final post-report metadata invocation uses the same acceptance command with `--no-tests --out /work/evidence/nybafu/accept-final.json`; it relies on the completed selected run and BASE classification above. Its `tests_skipped` warning describes only that metadata invocation.

STATUS: GO
