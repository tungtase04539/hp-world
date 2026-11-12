# NX227 — X0a shader-patch audit

The owned audit is green on the native darwin arm64 checkout: 27/27 tests, zero skip/todo, zero missing shader targets. The new explicit guarded status records the runtime contract and authored shader evidence without claiming a connected caller input.

Base and initial HEAD: `a807a291feef7ab7ad8fcaeb5617678f0f9531a1`; branch: `mac/NX227`; Node v24.22.2. Work started 2026-11-12 08:45:11 UTC with a clean worktree. All evidence is in `/Users/macstudio/hp-world-work/jobs-out/NX227` (OUT). CLAUDE.md and the relevant KNOWLEDGE.md sections were read; KNOWLEDGE.md remains unchanged. No attachments, dependency installation, browser/GPU run, push, deployment, release, or child agents were used.

## Diagnosis and classifier choice

The unchanged base CLI (C2) returned found=279, missing=1, dynamic=18, self=26, resolution PARTIAL, exit 1. Its only missing row was `js/interior/special/material_port.js:10`, receiver `source`, target `float gfxExposure=`, expression `anchor`, with an unresolved recursive-source-flow anchor. The helper at lines 8–11 throws at line 9 when indexOf is negative or differs from lastIndexOf, then replaces at line 10.

The extractor's file-level literal shortcut resolves the helper parameter name through the sole `const anchor='float gfxExposure='` at line 109. Other checked() patterns are literals at the call sites, and are not separate replace rows. The analogous home helper at lines 11–14 has no such const binding: its row at line 13 stays dynamic, including its literal exposure call at line 100. This explains the one missing row rather than a blanket failure of all checked() calls. Full helper text, rows, receivers and call patterns are retained in base-diagnosis.json.

Choice 2b: guarded. No in-tree call to createSpecialMaterialPort connects the caller-owned library parameter to createCityMaterial (connected-path-grep.txt). The source is borrowed through library.material at lines 52/68 and src.onBeforeCompile.call at line 89. A self claim would invent that connection. The independent MAP_FRAGMENT author is city_pbr.js:139, inserted by the transform at line 236 (base-producer-probe.json).

The fallback runs only after the existing connected proof fails. It requires a scoped parameter pattern, a real shader call argument matching the extracted target, the straight-line absent-or-ambiguous throw before return/replace, and literal source origins from an independent project shader transform in another js/** file. It excludes re-insertion through native replace, regex, split/join or a local helper; comments, unrelated constants, external paths, chunk anchors and missing authors do not qualify. Existing self evidence keeps priority. The proof is intentionally conservative for other helper control flows and runtime-generated text. counts gains guarded; resolution logic and missing-based CLI exit remain unchanged. The CLI prints the guarded row, author and guard location.

Here special means `js/interior/special/material_port.js`, home means `js/interior/home_material_port.js`; the final column is the shared base helper row:

| Call site | Receiver | Pattern | Base helper row |
| --- | --- | --- | --- |
| special:93 | `shader.vertexShader` | `#include <begin_vertex>` | 10:missing |
| special:97 | `shader.vertexShader` | `vGfxUV = uv;` | 10:missing |
| special:98 | `shader.vertexShader` | `#include <uv_vertex>` | 10:missing |
| special:102 | `shader.vertexShader` | `#include <begin_vertex>` | 10:missing |
| special:104 | `shader.fragmentShader` | `#include <color_fragment>` | 10:missing |
| special:110 | `shader.fragmentShader` | `anchor` | 10:missing |
| special:116 | `shader.fragmentShader` | `float roughnessFactor=gfxNumeric.b;` | 10:missing |
| special:117 | `shader.fragmentShader` | `roughnessFactor=vGfx0.z;` | 10:missing |
| special:118 | `shader.fragmentShader` | `float metalnessFactor=vGfx4.x>0.5?gfxColour.a:vGfx0.w;` | 10:missing |
| special:119 | `shader.fragmentShader` | `#include <clearcoat_normal_fragment_maps>` | 10:missing |
| home:96 | `shader.vertexShader` | `#include <begin_vertex>` | 13:dynamic |
| home:97 | `shader.vertexShader` | `#include <beginnormal_vertex>` | 13:dynamic |
| home:100 | `shader.fragmentShader` | `float gfxExposure=` | 13:dynamic |
| home:102 | `shader.fragmentShader` | `float roughnessFactor=gfxNumeric.b;` | 13:dynamic |
| home:103 | `shader.fragmentShader` | `roughnessFactor=vGfx0.z;` | 13:dynamic |
| home:104 | `shader.fragmentShader` | `float metalnessFactor=vGfx4.x>0.5?gfxColour.a:vGfx0.w;` | 13:dynamic |

## Manifest and fixtures

The grep in update-ranges-grep.txt and the two AST markRange assertions prove that nametags.js:375 and remote_avatars.js:842 use public updateRanges and the preallocated hpUpdateRange. Their bodies contain no _updateRange, singular .updateRange, clearUpdateRanges or addUpdateRange. Only the after strings of X0a-064 and X0a-069 changed, to the contiguous current text from const u through updateRanges.length = 1, including comments. The JSON diff is exactly two removed and two added lines; all other row fields and rows are unchanged. Each after occurs once; each before is absent.

All 13 original tests and assertions remain, with the manifest assertions shared in assertApplied and the audit result reused. The WebGL2 relative path now uses split(path.sep).join('/'); its regex and assertions are unchanged. provides.json also evaluates that exact expression with win32 and posix paths.

| Fixture | Base | Final |
| --- | --- | --- |
| i: guarded project helper plus independent author | missing | guarded with source, transform, consumer and guard provenance |
| ii: same helper without throw | missing | missing |
| iii: guarded helper without an author | missing | missing |
| iv: missing unguarded three anchor | missing with hint | missing with hint |
| v: stale applied after | assertion rejects | assertion rejects |
| vi: another consumer re-emits its own pattern | missing | missing (replace, split/join and helper variants) |

Additional negative cases cover incomplete/late/caught/unrelated/mutating guards, chunk patterns, plain literal patterns, external producer paths and comment-only text. A connected fixture remains self. Existing edits.js is unchanged.

## A1–A7 acceptance

| Gate | Result and evidence |
| --- | --- |
| A1 | PASS: all 11 REQUIRES matched actual git-show base contents, C1 / requires.txt. |
| A2 | PASS: tests and fixtures written before production edits; C3 is red for the real helper, both manifest entries and fixture i. Base 21 pass / 6 fail; guards ii–vi pass; no setup failure, timeout, skip or todo. |
| A3 | PASS: C4, 27 pass / 0 fail / 0 skip / 0 todo. Timing variance is explained below. |
| A4 | PASS: C5 exit 0, missing 0, complete; C6 compares all 324 rows, with 323 byte-identical rows. |
| A5 | PASS: C7 base 143 pass and final 143 pass, both zero fail/skip/todo; other importer tests unchanged. |
| A6 | PASS for this deliverable: selected subset completed, every selected failing assertion/file matched the pinned-base comparison; owned test also passed independently. Literal line below. |
| A7 | PASS: C9, allowed files only, two manifest strings only, no brand hits, every Provides regex and behaviour checked. |

Commands below run from the native worktree with OUT exported as above, TMPDIR=$OUT/tmp for the selector/comparison fixtures, and set -o pipefail for pipelines. Every long command is bounded. The owned commands use the host's native Node reporter; the requested .tap filenames retain the actual output.

C1: exit 0; evidence: requires.txt; requires.exit

```sh
perl -e 'alarm shift; exec @ARGV' 60 node "$OUT/verify_requires.mjs"
```

C2: exit 1; evidence: base-audit.json; base-audit.log; base-audit.exit

```sh
perl -e 'alarm shift; exec @ARGV' 900 node tools/gfx/patch_audit.mjs --three lib/three.module.js --json "$OUT/base-audit.json"
```

C3: exit 1; evidence: base-red.tap; base-time.txt; base-red.exit

```sh
perl -e 'alarm shift; exec @ARGV' 900 /usr/bin/time -l node --test --test-concurrency=1 tests/gfx_patch_audit.test.mjs 2> "$OUT/base-time.txt" | tee "$OUT/base-red.tap"
```

C4: exit 0; evidence: final.tap; final-time.txt; final.exit

```sh
perl -e 'alarm shift; exec @ARGV' 900 /usr/bin/time -l node --test --test-concurrency=1 tests/gfx_patch_audit.test.mjs 2> "$OUT/final-time.txt" | tee "$OUT/final.tap"
```

C5: exit 0; evidence: final-audit.json; final-audit.log; final-audit.exit

```sh
perl -e 'alarm shift; exec @ARGV' 900 node tools/gfx/patch_audit.mjs --three lib/three.module.js --json "$OUT/final-audit.json"
```

C6: exit 0; evidence: audit-diff.json; audit-diff.txt; audit-diff.exit

```sh
perl -e 'alarm shift; exec @ARGV' 30 node "$OUT/verify_audit_diff.mjs"
```

C7: exit 0 base / 0 final; evidence: base-regression.tap; final-regression.tap; matching .exit files

```sh
perl -e 'alarm shift; exec @ARGV' 900 node --test --test-concurrency=1 tests/nx14_shader_contracts.test.mjs tests/gfx_xb3_static.test.mjs tests/v2/nx12_purity.test.mjs
```

C8: exit 1; evidence: test-select.log; test-select.exit; test-select-line.txt

```sh
perl -e 'alarm shift; exec @ARGV' 5400 env -u CHROME_PATH -u PW_PATH node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base a807a291feef7ab7ad8fcaeb5617678f0f9531a1 --run
```

C9: exit 0; evidence: scope.json; brands.json; provides.json; diff-stat.txt; scope-check.exit

```sh
perl -e 'alarm shift; exec @ARGV' 90 node "$OUT/verify_scope.mjs"
```

C10: exit 0; evidence: audit-perf-paired.jsonl; audit-perf-paired.exit

```sh
perl -e 'alarm shift; exec @ARGV' 900 node "$OUT/audit_perf_paired.mjs"
```

## Audit diff

| file:line:target | Base | Final | Justification |
| --- | --- | --- | --- |
| js/interior/special/material_port.js:10:float gfxExposure= | missing; recursive source unresolved | guarded | author city_pbr.js:139, transform :236; guard material_port.js:9; consumer {file, line:10, receiver:source}; caller input explicitly not statically connected |
| Other 323 rows | original status and provenance | byte-identical | full public row comparison, not just count/status |

There are 324 rows under 323 file:line:target keys. The pre-existing duplicate cloud_shadow.js:56 key is compared as an ordered bucket, so no row is dropped. Final counts: found 279, missing 0, dynamic 18, self 26, guarded 1; resolution complete, unresolved [].

## Wall time and maximum RSS

| Native owned run | Wall (s) | User (s) | System (s) | Max RSS (bytes / MiB) |
| --- | --- | --- | --- | --- |
| Base red | 17.43 | 20.30 | 0.46 | 1858306048 / 1772.22 |
| Final green | 25.11 | 26.02 | 0.75 | 1779941376 / 1697.48 |

The separate final run is 44.06% slower, so it was investigated. Profiling found unrelated callee resolution in the new author lookup; filtering named local candidates reduced that lookup from 3952 ms to 71 ms while preserving both real producer locations. The alternating base/final/final/base control (C10) imports the exact base module copied by git show, checks identical parser availability and every result row, and measures base 24.262 s versus final 24.309 s (0.20%). The base itself is 23.781–24.743 s in that control. This bounds the added classifier cost and explains the separate-run variance rather than hiding the primary timing. See producer-profile.json, producer-profile-optimized.json and audit-perf-paired.jsonl. These are static CPU measurements.

## Selected tests and base comparisons

```text
TEST_SELECT pass=3487 fail=38 files=388 ms=4457878 skip=19
```

The selector chose 388/1460 files, full=false. Native browser inputs were unset for this command to honor the Node-only job; existing browser gates and other inherited skips remain reported in the selector line. The owned 27 tests and the 143 importer regressions have zero skips. The full suite was never run.

| Exact failed file | Base / final failed assertions | Classification and cause |
| --- | --- | --- |
| `tests/cityx_traffic_data.test.mjs` | 1 / 1 | base/env: native floating-point equality (26.710436557693374 vs 26.71043655769337) |
| `tests/e10_hermetic_census.test.mjs` | 1 / 1 | base/inherited: existing nk1b host-path census warning |
| `tests/gfx_xb5b5_contract.test.mjs` | 1 / 1 | base/inherited: stale js/gfx/street/wires.js hash |
| `tests/nx78_cityx_fixture_isolation.test.mjs` | 1 / 1 | base/env: missing Linux prlimit |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 / 4 | base/env: Linux supervisor/prctl unavailable |
| `tests/j12b_spots.test.mjs` | 1 / 1 | base/env: generated-byte hash differs on this host |
| `tests/v2/i1e_activation.test.mjs` | 1 / 1 | base/env: Linux /proc unavailable |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 / 2 | base/env: Linux supervisor/prctl unavailable |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 / 4 | base/env: Linux supervisor/prctl unavailable |
| `tests/i18n/nx131_js_scan.test.mjs` | 1 / 1 | base/inherited: existing i18n version:1 ratchet growth |
| `tests/lm/nx126_bvviettiep.test.mjs` | 1 / 1 | base/env: Node-only lane rejects native-browser preflight before launch |
| `tests/pages/build_pages.test.mjs` | 1 / 1 | base/inherited: existing source-context diagnostics in unchanged runtime JS |
| `tests/pages/build_pages.test.mjs` | 1 / 1 | base/inherited: existing source-context diagnostics in unchanged runtime JS |
| `tests/pages/glb_parts.test.mjs` | 1 / 1 | base/inherited: existing source-context diagnostics in unchanged runtime JS |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 1 / 1 | base/env: native release-fixture barriers and process-cleanup assertions |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 1 / 1 | base/env: native release-fixture barriers and process-cleanup assertions |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 1 / 1 | base/env: native release-fixture barriers and process-cleanup assertions |
| `server/test/i1a_economy.test.js` | 1 / 1 | base/env: Linux /work fixture root is absent |
| `server/test/i1e_internal.test.js` | 1 / 1 | base/env: Linux /proc unavailable |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 / 3 | base/env: native child RSS ceiling at resource-baseline and cleanup observers |
| `server/test/nx143_event_relationship.test.js` | 7 / 7 | base/inherited: service_unavailable 503 instead of expected 200/400 |
| `server/test/nxzcap_port_room.test.js` | 1 / 1 | base/inherited: unchanged near-cap route assertion |

base-comparisons.json retains each exact argv, cwd, exit and reporter result for both variants. Per-pattern exact-record-*.json files preserve the longer page comparisons; the aggregate selector log retains every original failure. The read-only base overlay is sourced by git show of the pinned base for the only three changed tracked production/test/manifest files and hides the 7 new fixtures; module loads and fs reads are verified by base-overlay-check.txt and hashes by base-overlay-hashes.json. Every other tested input is unchanged. Comparisons have per-process 180 s bounds, extended to 900 s for the page consumers, plus outer bounds. NX83 run-record comparisons retain issue lists, child test inventories, outcome fields and assertion suffixes while ignoring generated PIDs, timing and temporary paths. Other normalization is limited to the process ID in the procfs path and the NX140 temporary evidence path; raw records remain available. Only the filtered inherited /proc diagnostic uses --test-force-exit after its ordinary attempt leaves handles; both variants still fail identically. No owned or selector command uses that flag. The worker preflights left 3 job-generated scaffold directories under out/; they were moved into OUT/fixture-outputs (fixture-output-relocations.json) and excluded from the commit. fixture-cleanup.json records cleanup of job-scoped leaked interval children and no remaining processes in those identified trees.

## Provides, scope and CI handoff

All four Provides regexes match real code. audit behaviour is covered by the native audit test and CLI; checkTargets by fixtures i–vi and negatives; the path expression by the native WebGL2 test and win32/posix evaluation; the material path by exact guarded/provenance assertions. Details: provides.json. scanBrandText and brandHits found no hits in changed code, fixtures, manifest or this report; details: brands.json. git diff --stat a807a291feef7ab7ad8fcaeb5617678f0f9531a1 is retained in diff-stat.txt. The write set is tools/gfx/patch_audit.mjs, tests/gfx_patch_audit.test.mjs, 7 new fixture files, docs/NX227_REPORT.md, and the two incidental manifest after strings. js/**, lib/**, dependencies/locks, other tests, queues/CI state and KNOWLEDGE.md are unchanged.

CI owner: after merge and the Linux rerun, the knownFailing entry for tests/gfx_patch_audit.test.mjs can be pruned. Linux execution is deferred to that rerun; this job verifies native darwin arm64 and the portable path behaviour. The completed patch is committed only on mac/NX227; the final commit ID is recorded in OUT/commit.txt. Mandatory task-by-task and A1–A7 self-review is in OUT/self_review.md.

Append-ready lesson (KNOWLEDGE.md stays read-only):

## NX227 (2026-11-12)

- A file-level literal shortcut can promote a shader helper parameter through an unrelated-scope const binding; literal call sites may leave the analogous helper dynamic. Check the scoped call argument before trusting the extracted target.
- Keep self for connected input provenance. A canonical absent-or-ambiguous throw before replace plus independent authored project shader text can justify guarded, with explicit author/transform, consumer and guard locations and a scope that leaves caller connectivity unknown.
- Re-emitting the same replace/split pattern does not author the anchor. Resolve parameterized helper patterns and use literal AST origins; comments and global text matches are insufficient.
- Applied migration manifests can become stale after a compatible public-API optimization. Assert the preallocated public update range first, then update only the exact after text, preserving comments and all other metadata.
- Compare audit rows in buckets by file:line:target, preserving duplicates. Investigate native timing variance with an alternating exact-base control; restrict new author lookup to named local helper candidates.

STATUS: GO
