# TXP1 — one UI text provenance boundary

BASE: `4b4090a3ff20918129aa6a8735dcc98bc2853db7`. Branch: `mac/TXP1`. Native arm64 macOS / Node 24.22.2. Evidence: `/Users/macstudio/hp-world-work/jobs-out/TXP1` (`E` below).

TASK 1–4 are implemented within the write set. Integration remains NO-GO because A3 literally requires identical error multisets: BASE has 1042 release-plan errors and candidate has 1038. There are zero added errors. Exactly the four required runtime sink refusals disappear at `js/shared/ui_text.js:231`, `:232`, `:234`, and `:235`. Every other error, including all non-source errors, is identical. No waiver of this condition is inferred.

## API and rule witnesses

The readonly TXP1a source and report were read before implementation. Its one private module FunctionDeclaration, four canvas branches, DOM assignment, PATH grammar, and moderator list match the contract. The module and all TXP1a tests remain byte-identical to BASE.

| Boundary | Implementation | Witness in `tests/pages/txp1_ui_text.test.mjs` |
| --- | --- | --- |
| API imports | Named lexical imports, including import aliases, resolve with POSIX paths without clamping excess relative traversal; lexical shadowing earns no API authority. | import attributes/paths/bindings; named imports and lexical shadowing |
| Private sink | Exact module path, unmutated module FunctionDeclaration, exactly `textOf(functionParameter)`. The five spans have context `ui-provenance-sink`. | real module; exact private relief; private DOM sink; catch-parameter control |
| UI values | Immutable const chains, parameter/import/unresolved bindings, six typed APIs, typed members/wrap results, and conditionals/logicals whose branches all pass. | syntactic local call sites; unresolved loop and entry bindings |
| Source refusals | Literals, templates, concatenation, reassignment, literal containers, methods, uiPlain, and other helpers/calls cannot enter the named UI sinks. Local calls substitute caller AST nodes. | NX17 old sinks and UI twins; UI sink refusal cases; local forwarders |
| Content tables | Exact default JSON import with JSON attribute plus the same PATH-valid literal; load requires exactly one PATH-valid string literal. | forged table; import attributes/paths/bindings; mint-refusal table/load cases |
| Moderated players | Direct imported pinned moderator call, no source text/scalar origin, and constrained options without source strings/filter/spread/computed keys. | raw userText; mint-refusal user/options cases; moderator pins and audit |
| Indirect mints | Aliases/values, call/apply/bind, namespaces, re-exports and dynamic imports are refused outside the module. | indirect mint cases |
| JSON mutation | Writes, delete/update, mutating arrays, Object assignment/definition targets, aliases and local argument substitutions are checked. NQ/schools imports are guarded even in foreign files. | content mutation cases; foreign mutations; local calls and intrinsic aliases |
| Format variables | Source literal/template letters, including through consts and literal members, are refused; typed/number/letterless values remain valid. | format refusals; permitted format variables |
| Audit | Located `uiText.sinks`, `contentRefs`, `userSites` are returned for JS, HTML and parse-error results. They confer no policy exemption. | NFC fixtures; moderator/audit; empty/HTML/error audit |
| Content brand scan | NFC string value leaves only; RFC 6901 pointers; no content allowlist. | JSON values/pointers/NFC test |
| Lexical inventory/CLI | Literal mint paths and aliases in js sources union all NQ/schools JSON, sorted. Comments/regex/string decoys are ignored; malformed surrounding JS cannot hide a literal registration. JSON stdout is unchanged. | temporary-root CLI test with a watch token chosen at runtime |

The executable `nq09_api.mjs` fixture imports real content and the real API; local label wrapping produces NFC text on a recording context. `nq19_api.mjs` executes the real typed forwarding/measurement API. Their raw injected-content and String/normalize twins retain the original computed-member / unsupported-call refusals. The NX17F injected `ui.banner(contentText(...))` still refuses. No copy of the runtime implementation is used.

The pinned moderator arrays are equal: `['js/nq/board/rules.js#checkBoardText']`. All refusal records are located `signs` entries with `unknown: true`; existing concrete sign-policy refusals remain concrete. No brand/sign allowlist or baseline changed.

## Acceptance

`dl` means `node "$E/deadline.mjs"`; commands run from the candidate root unless BASE is specified. The timeout helper checks current ancestry and cwd before signaling only this job's PIDs. Existing Mac-only process failures are classified against the pinned BASE, separately from A3.

| Gate | Command / evidence | Result |
| --- | --- | --- |
| A0 | `git show BASE:path`, 14 required patterns plus required absence; CLAUDE, relevant KNOWLEDGE, CZP1 and TXP1a reports | PASS, 15/15; `requires.json`. No stale noibo ref or final_gate log was used. |
| A1 | `git grep -n -E 'source_text_context\|ci_brand_grep\|ui_text' BASE -- tests tools` | PASS; `census.txt`. |
| A2 red | Before production edits, `dl 900 node --test --test-concurrency=1 tests/pages/txp1_ui_text.test.mjs` | Exit 1; four assertion failures, no parse-error/skip. Exact forged witness: `TXP1 forged table accepted: []`; `base-red.tap`. |
| A2 final | `dl 900 node --test --test-concurrency=1 tests/pages/txp1_ui_text.test.mjs tests/ui_text/txp1a_*.test.mjs`, three times | PASS, 95/0/0 each (pass/fail/skip); `a2-final1.log` through `a2-final3.log`. |
| Preload compatibility | Same A2 with `--import ./tests/net/register.mjs` | PASS, 95/0/0; `a2-register.log`. New test's first statement self-loads the register and repo imports are dynamic. |
| A3 | `dl 900 node E/plan_probe.mjs CHECKOUT OUTPUT`, BASE and candidate, both selecting BASE tree and fixed date | FAIL: 1042 → 1038, +0 / −4; non-source errors identical. `plan_base.json`, `plan_candidate.json`, `plan_compare.json`. |
| A4 pages | `dl 1500 node --test --test-concurrency=1 tests/pages/{nx17_text_context,nx17f_text_context,czp1_source_context,rel2_brand_gate,rel2_release_blockers,rel1_headers}.test.mjs` | PASS, exit 0; 100 passed/0 failed/0 skipped; `a4-pages-final.log`. |
| A4 client | `dl 1500 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/{hud,asset1_brand_grep,d5_brand,ui3_brand,gfx_xb10b_look,solo_public,e10_hermetic_census,nx225_hermetic_census}.test.mjs tests/i18n/nx131_js_scan.test.mjs` | PASS, exit 0; 68 passed/0 failed/0 skipped; `a4-client-final.log`. |
| A4 scan | `dl 300 node tools/ci_brand_grep.mjs` and `--json` | PASS, exit 0; JS: 0 hits, 77 allowed, 0 stale, 964 files. Content: 0 hits in 15 files. JSON is byte-identical to BASE; `scan_compare.json`. |
| A4 i18n | `dl 300 node tools/check_i18n_js.mjs --ci`; `dl 300 node tools/check_i18n_content.mjs --ci`, both trees | PASS, exit 0; outputs byte-identical, zero new findings. JS retains the existing inventory of 9071 strict findings in 964 owners. |
| A5 | Attached selector `--base BASE --json --no-cache`; scoped run through its unchanged exported dependency and runner APIs | Completed across the four original groups and the server continuation; see below. |
| A6 | `node --check` on six changed/new code files, `git diff --check`, write-set/Provides/source scans, protected-function and readonly-byte checks | PASS; `syntax.json`, `candidate-check.json`. Source scans: 0 hits. No out-of-scope repository edit. |

The protected `brandHits`, `scanBrandText` and `scanBrands` function source bytes match BASE exactly. ci_brand_grep changes add the two exports and CLI content lines. `--json` hash: `28e10709758574840cbb443bd28982ffb2016b2c477044229e0b50f1795e1287` on both trees.

## Selected regressions

SELECTOR_FULL_SKIPPED: `tests/pages/fixtures/txp1/nq09_api.mjs được 42 test dùng (> 40)`. The task forbids the full suite. The unchanged selector's per-file reachability and name selections union to 441 tests before FULL escalation. Adding the explicitly named regressions yields 442 selected files, `full: false` in `selection-subset.json`. No full suite was launched. The scoped runner uses the original `runTests`, serial rules and reporter, with a 120000 ms default per-test bound; longer existing explicit timeouts remain in effect. The required 2700-second attempt exits 124 during the server group. Its printed files count is the selection size, not proof that the group completed. Root/v2/pages/other completed (207 files); the entire selected server group (235 files) is rerun with a 3600-second bound. The interrupted server counts are discarded. `regression-groups.json` retains the completed group records, and `selection-identity.json` proves the final seven-file diff selects the same 442 files. No unselected server file is added.

Initial attempt (interrupted):

```text
TEST_SELECT pass=2367 fail=27 files=442 ms=2698694 skip=12
```

Completed server continuation:

```text
TEST_SELECT pass=1956 fail=8 files=235 ms=2031436 skip=4
```

After the final import/path boundary checks, the original selector runner also rechecks the two API test files: `TEST_SELECT pass=95 fail=0 files=2`; `incremental-selector.log` retains the literal timing line. This includes the negative excessive-traversal JSON-import case.

The raw requested selection is retained separately. Existing selected browser tests run headless using their GPU lease and Metal implementation; own gates and new tests are Node-only. This task makes no GPU performance or image-quality claim.

Pinned-base comparisons and final classification:

All 442 selected files completed across the retained groups and continuation: 4323 passed, 34 failed, 16 existing skips, 0 cancelled. All failing case occurrences have pinned-base witnesses; no new or changed test fails or skips. `regression-completed.json` and `regression-base-comparison.json` retain the group totals and case matches.

- server/test/i1a_economy.test.js: base/env: missing /work restart fixture Evidence: `base-server-env.log`.
- server/test/i1e_internal.test.js: base/env: missing Linux /proc process-tree fixture Evidence: `base-server-env.log`.
- server/test/nx140_gateway_seq_fuzz.test.js: base/inherited: same synchronous/asynchronous/RSS gateway canary assertions; only candidate failing cases are counted Evidence: `base-server-policy.log`.
- server/test/nx170_actor_gate.test.js: base/inherited: same unresolved owned-gap census assertion Evidence: `base-server-policy.log`.
- server/test/nx196_platform_gate.test.js: base/inherited: same unresolved platform-gap census assertion Evidence: `base-server-policy.log`.
- server/test/nx197_social_gate.test.js: base/inherited: same owned eligibility census assertion Evidence: `base-server-policy.log`.
- server/test/nx203_safety_routes.test.js: base/inherited: same exact policy-row census assertion Evidence: `base-server-policy.log`.
- tests/cityx_traffic_data.test.mjs: base/env: identical strict Float32/Mac rounding assertion; the NX78 import also executes this case Evidence: `base-root-failures.log`.
- tests/fix2fu_watchdog.test.mjs: base/env: the same three missing /proc assertions and stalled fixture; owned bound and PID audit retained Evidence: `base-watchdog.log`.
- tests/nx78_cityx_fixture_isolation.test.mjs: base/env: missing /usr/bin/prlimit Evidence: `base-root-failures.log`.
- tests/nx86_mackit_negative_fixture.test.mjs: base/env: four missing Linux prctl/subreaper assertions Evidence: `base-root-failures.log`.
- tests/pages/build_pages.test.mjs: base/inherited: same two release-plan/stub-login assertions; plan payload differs only by A3 expected four removals Evidence: `base-pages-failures.log`.
- tests/pages/glb_parts.test.mjs: base/inherited: same release-plan all-clear assertion; A3 expected four removals are explicit Evidence: `base-pages-failures.log`.
- tests/pages/nx83_release_fixture_lifetime.test.mjs: base/inherited: same three release-plan/fixture-lifetime assertions; A3 expected four removals are explicit Evidence: `base-pages-failures.log`.
- tests/v2/fixtures/nxjc/rendered.test.mjs: base/env: both headless Metal viewport cases fail at the same shared GPU lease timeout, before capture Evidence: `base-native-rendered.log`.
- tests/v2/i1e_activation.test.mjs: base/env: identical /proc cleanup failure; owned detached children drained before parent Evidence: `base-i1e.log`.
- tests/v2/nx07_migration_scope.test.mjs: base/env: two Linux supervisor admission failures Evidence: `base-v2-failures.log`.
- tests/v2/nx75_migration_fixture_lifetime.test.mjs: base/env: four Linux supervisor/startup lifetime failures Evidence: `base-v2-failures.log`.
- tests/v2/sevb_shelter.test.mjs: base/inherited: historical diff already contains unrelated translated literals Evidence: `base-sevb.log`.

## Host cleanup

The initial base-only watchdog timeout left worker PID 18329 reparented to PID 1 (recorded launch 07:40:40 local; cwd `E/base`). No signal was sent after reparenting. The narrow cleanup authorization question remains pending under the user's MAC HOST RULES requiring current shell ancestry. `cleanup.json` and `signals.jsonl` retain the evidence. The base worktree was verified clean at the pinned SHA and removed after all comparisons (`base-removal.exit` is 0). The worker retains its former cwd handle; removal sent no signal. Its source remained unchanged throughout the comparisons.

## Downstream and incidental edits

CZP2 owns the build_pages content-brand hook. It must scan the selected commit's content values and preserve this CLI's content no-allowlist rule; TXP1 does not edit the release builder. `E/TEXT_RULE.md` documents the consumer boundary. A3 requires owner reconciliation for the four expected runtime relief removals; no read-only file is changed to conceal that difference.

Incidental: none. No census assertion/count, policy, baseline, content, runtime API, NQ/schools consumer, or existing test was edited.

## TXP1 (2026-11-13)

Chứng cứ UiText phải bám vào binding import và nút đối số tại từng call site; giá trị đã đánh giá có thể làm mất nhánh, container và phép đổi chuỗi cần từ chối. Binding vòng lặp chưa có giá trị tĩnh vẫn chịu kiểm tra kiểu ở sink runtime. Đường dẫn tương đối vượt gốc phải giữ phần ../ dư để từ chối; không giải quyết trên gốc giả rồi vô tình chấp nhận import ngoài repo. Quét thương hiệu JSON cần đi từng giá trị lá và giữ nguyên stdout JSON của bộ quét JS. Điều kiện A3 đòi multiset bằng hệt base xung đột với yêu cầu gỡ bốn refusal của chính sink runtime; ghi đúng chênh lệch và giữ NO-GO, không tự suy miễn trừ. KNOWLEDGE.md là read-only ở task này; bài học được ghi tại đây.

STATUS: NO-GO: A3 exact error multiset differs; four required ui_text sink refusals were removed
