# NX131 — bộ chốt literal tiếng Việt trong JavaScript

Source snapshot: `ad37da55eb9216e1214e1d3bed643e2f106bee81` on `mac/NYBg`.
The input catalogue was reviewed at `f3e0d216df5fc6c4c36ca5c6596bcb4787454600`;
all dispatch contracts and exact name sources were rechecked in this worktree.
Input `NYBg-in.tar` SHA-256:
`82cf91007545c7b60d9f3a83e797e187c43172643496bf4100d2da8d5f47996a`.
The archive has only the `NYBg-in/` prefix, regular files/directories, and no
absolute paths or traversal. It was extracted to the job's evidence directory.

`tools/check_i18n_js.mjs` exports the source-only `scanJsLiterals` seam. It
reuses the existing JavaScript lexer and adds token, scope, binding and
template-expression analysis. Comments and regex bodies are opaque; object
division, single/double/backtick strings, escaped Unicode, NFC/NFD, multiline
text and nested expressions are covered. No scanned module is executed or
imported. The existing fixed i18n exports are read-only inputs: their source,
function signatures and supplied dependency sources must match before they
can certify the shipped catalogue.

Exemptions require a resolved bilingual helper, a static language object or
catalogue leaf, or a resolved key with both nonblank language entries. Local
functions, parameters, methods, loop scopes, imports, aliases, reexports and
mutations affect proof. Unknown/shadowed helpers stay findings. A one-argument
`tr` stays a finding, including ASCII and reviewed names. Placeholder checks
compare multisets, preserving repeated occurrences and template expressions.
Template expressions are independently scanned even when outer text is paired.

Detection targets Vietnamese letters and tones after decoding/NFC, rather than
every non-ASCII character. Module specifiers, noncomputed property keys and
static selectors are syntax. Comments, regexes and ordinary ASCII technical
tokens do not create Vietnamese findings. Bare ASCII prose without a
translation call is outside this detector's language heuristic. Vietnamese
text in arrays, ternaries, HTML, paths and identifier-like strings is retained.
Only 67 exact reviewed place/dish names are excepted. The baseline records the
input source SHA and current source path, line and hash for each exception;
there is no accent stripping, case folding or prefix exemption.

The version:1 baseline covers 869 owner files and 9,665 strict findings in 276
owners. It records existing debt, without translating it. Records contain the
rule, decoded-literal digest, occurrence and fingerprint. The fingerprint
hashes owner path, rule, the NFC decoded-content digest and occurrence; source
locations do not participate. `--ci` rejects every new fingerprint and all
per-owner growth. Decreases pass. Removing debt from one file cannot buy debt
in another; moves and same-total substitutions fail. Lexical errors cannot be
added to a newly created baseline.

Normal scans never update the baseline. The explicit creation procedure used
for this reviewed initial snapshot is:

```sh
E=/Users/macstudio/hp-world-work/jobs-out/NYBg
ATT="$E/input/NYBg-in"
node "$ATT/run_with_timeout.mjs" 120 node tools/check_i18n_js.mjs \
  --root . --create-baseline \
  --source-sha ad37da55eb9216e1214e1d3bed643e2f106bee81 \
  --proper-names "$E/proper-names-reviewed.json" --json \
  > tools/i18n_js_baseline.json
```

The reviewed name file enriches the finite attached rows with dispatch source
evidence, deduplicating exact values only. Recreating a baseline requires
explicit review; the normal CI command cannot create it. Strict inventory
retains decoded text separately in job evidence, rather than copying existing
UI prose into the committed debt ledger.

The owned regression was added first. On the untouched dispatch checker it
failed twice with behavioural assertions: bare `Mưa rào` and one-language
`tr('x')` each returned zero findings. There was no missing-module failure.
The candidate fixture reports exactly those two findings; paired examples,
resolved keys and exact reviewed names report zero. Both fixture modules
contain throws and side effects and remain inert. Negative cases cover
escapes, nested templates, regex/comment decoys, local and shadowed helpers,
fake names, missing/blank partners, repeated slots, catalogue mutations and
reexport cycles.

Evidence is under `/Users/macstudio/hp-world-work/jobs-out/NYBg/`:

- `base-red.tap` / `base-red.exit`: two expected behavioural failures on base.
- `owned-green.tap`, `owned-test.log`: final owned checks and contract behaviour.
- `strict-inventory-1.json`, `strict-inventory-2.json`, `inventory-summary.json`:
  byte-identical strict scans and per-owner counts; strict CLI exit 1 means
  inventoried existing debt.
- `ci-inventory.json`: CI ratchet, exit 0 with no additions or owner growth.
- `test-selection.json`, `test-select.log`: bounded selected checks.
- `audit.json`, `immutable-check.json`, `diff-stat.txt`, `diff-check.txt`,
  `self_review.md`: current contracts, brand/ownership checks and final review.

Only the owned scanner, baseline, regression/fixtures and this report change.
Existing checkers, runtime JavaScript, manifests, assets, generated outputs,
public flags and gameplay values retain their dispatch bytes. No browser or
GPU work, dependency installation, push or deployment is part of this change.

Limitations: this is a bounded static detector, not translation-quality or
whole-program runtime verification. Unrecognized dynamic catalogue/helper
forms with literal arguments are conservatively retained as debt. Existing
UI debt remains owned by its source files; no CI manifest was changed.

Append-ready knowledge: maintain literal identities independently of source
lines, keep debt budgets per owner, count placeholder multiplicity, and prove
translator bindings before granting exemptions. Keep reviewed real names in
Vietnamese with finite source-backed exceptions. Source fixtures must remain
inert, including their import graph.

Final verification (native Mac, CPU):

- Owned regression: 13/13 PASS, 0 skip/TODO. The required plain command and
  TAP command both exit 0. Initial base red is 0/2 PASS, exit 1 for the two
  required behavioural assertions. Additional edge red/green covers a regex
  starting with `=` and a local `tf(key, params)` reader.
- Strict CLI: two exit-1 inventories are byte-identical, with 869
  owners / 9,665 findings / 276 nonzero owners.
  Per-owner counts exactly match the reviewed baseline. CI exits 0 with zero
  new findings, zero growth and zero decreases; the baseline bytes are unchanged.
- Translator token hashes are reviewed constants, not learned from current
  function objects. A future fake translator cannot certify itself by name.
- Final selection is `full=false`, 33/1,314 files. No full suite was run.

Host runner, exit 1:

```text
TEST_SELECT pass=319 fail=15 files=33 ms=813973 skip=10
```

Final attachment runner, exit 1:

```text
TEST_SELECT pass=319 fail=15 files=33 ms=534078 skip=10
```

Every selected failure was reproduced on the pristine dispatch tree and
matched again against the final candidate. Comparison retains failure names,
error codes/messages and assertion payloads, normalizing temporary paths and
process IDs only. All six targeted files exit 1 on each side; none hit its
600-second file deadline. These are base/env, not deliverable regressions.

| Owner test file | Failures | Classification |
| --- | ---: | --- |
| `tests/e10_hermetic_census.test.mjs` | 1 | base/env — Existing unrelated host-input census row. |
| `tests/nx87_overlap_fixture_contract.test.mjs` | 5 | base/env — Missing Linux prctl supervision. |
| `tests/pages/build_pages.test.mjs` | 2 | base/env — Existing release-plan/provenance refusals on the unchanged source HEAD. |
| `tests/v2/i1e_activation.test.mjs` | 1 | base/env — Missing /proc supervision; owned timer fixtures stopped after assertions. |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | base/env — Linux-only migration supervisor. |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | base/env — Linux-only supervisor and its startup hold assertion. |

For the base run, the 7 added job files were held in evidence and removed
from the index temporarily. `base-snapshot.json` records dispatch HEAD and an
empty status. `base-restore.json` proves exact restoration. Final source checks
then compare the current candidate against those captured base diagnostics in
`final-base-comparison.json`. No tracked base source was changed for comparison.
Linux-only I1e supervision leaves two timer fixture processes alive on this
Mac; only verified owned fixture PIDs were stopped after its final assertion.
All assertions remain enabled. Cleanup is recorded in `host-intervention.json`,
`selector-interventions.json` and the comparison run records.

Commands used for the required final checks (from the worktree):

```sh
node "$ATT/run_with_timeout.mjs" 180 node --test tests/i18n/nx131_js_scan.test.mjs
node "$ATT/run_with_timeout.mjs" 180 node --test --test-reporter=tap tests/i18n/nx131_js_scan.test.mjs
node "$ATT/run_with_timeout.mjs" 120 node tools/check_i18n_js.mjs --root . --ci --json
node "$ATT/run_with_timeout.mjs" 120 node "$ATT/primer/test_select.mjs" --base ad37da55eb9216e1214e1d3bed643e2f106bee81 --json --no-cache
node "$ATT/assert_selection.mjs" "$E/test-selection.json"
node "$ATT/run_with_timeout.mjs" 1800 node "$ATT/primer/test_select.mjs" --base ad37da55eb9216e1214e1d3bed643e2f106bee81 --run --no-cache --test-timeout 120000
node "$ATT/run_with_timeout.mjs" 1800 python3 "$E/compare_final.py"
```

Selected checks inherit `HPW_NO_DEPLOY=1` and a temporary directory under E.
The 120-second Node test deadline supplements the required process deadlines;
the external timer cleanup addresses the known Linux fixture after assertions.
Audit covers all 6 REQUIRES and 3 PROVIDES, changed-file ownership and repository
brand findings. Host log gates remain with depsd/precheck.

Generated-data hashes:

- `tools/i18n_js_baseline.json`: `07a442c1aca43bd5c6a6bd26f83a21d24c4371ca79ef470a768e0aa6d9107ebd`.
- Both strict inventories: `56913910f5a5ada96da2751baa23680d5d39af710067d05d3ace8ecb552f9c2b`.
- Input checksum file itself: `9a7c8f195a51e66eaf71ec59e8f6b895afb58fad769554d41662976aa5e2a2eb`.

`self_review.md` maps every acceptance item to commands, exit codes and evidence.
`final-checks.json` and `final-candidate-runs.json` retain exact subprocess argv.
No existing UI was translated and no debt was marked translated. Rendering,
generated runtime data, assets, manifests and both existing checkers retain
their dispatch bytes. No GPU/browser evidence or performance claim is made.

STATUS: GO
