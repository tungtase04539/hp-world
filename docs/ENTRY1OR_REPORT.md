# ENTRY1OR — neutral entry names and exact authentication allowances

Pinned base: `bd85b535998e413a082c9355950ed7ecb3432d6c`. Branch: `mac/ENTRY1OR`. Final runtime/manifest commit: `5dde483f8762fdb608ed37e1d9cce7e24b9b40ae` (initial implementation `64a5fcf20e2c301fbf81db5750cefa487649a5a1`); oracle commit: `8f0a86f9fbd19d041691a3539cb4039a8225eb98` plus the final exact auth-section pin in `5dde483f8`. Evidence: `/Users/macstudio/hp-world-work/jobs-out/ENTRY1OR`. Native arm64 macOS, 17 November 2026.

All internal entry identifiers, CSS selectors, DOM ids, state names and reason values now use provider-neutral names. The three actual release plans have `errors=[]`; default builds keep ENTRY_V2 OFF. The authentication policy contains complete UI phrases and one imported export token, with exact measured bounds. No checker logic or build script changed.

## Preconditions and scope

The **first command** was `git merge --no-ff fix/ENTRY1`; Git returned `Already up to date.` The pinned base already contains that branch. Conflicts: **none**.

Read `CLAUDE.md`, relevant ENTRY1/release/testing knowledge, PROJECT_PRIMER/test selector, the attached ENTRY1 report/design brief and allowance candidates. The actual pinned manifest already contained the 92 minified-context candidates, although the attached report said they were unapplied. This job replaces those five owned rows; it does not add snippets alongside them.

No edits to `server/**`, `js/net/**`, assets, ASSETS_SHA, index.html, build_pages.mjs or scanner logic. No credential/auth-home access, push, deployment, release or child agents. A private detached sparse base checkout under this job's output directory is used only for comparisons, with local dependency links; no commit is made there. Only the new regression and its E input helper were copied into that checkout for the actual fails-on-base run; production files, manifest and existing tests remain at the pinned commit.

## Exact wording issue: required SDK wire value

Work §2 says: “The ONLY remaining occurrences in those 5 paths must be human-visible UI phrases ... plus at most the one import specifier.” That literal requirement conflicts with preserving Supabase OAuth while `js/net/**` is denied: the SDK requires the wire enum `provider: 'google'`.

The reviewable implementation consolidates all three former OAuth literals into **one** provider-neutral adapter, `signInIdp`, in `js/entry.js:18`. It sends exactly the original SDK parameters and returns the identical result/error object. That one wire enum is covered by the **unchanged, existing** `provenanceAcknowledged` SDK-call token. It is **not** added to `authenticationAllowed`. The other non-UI occurrence is the single existing `googleLink` export binding at the dynamic-import boundary, aliased to `linkIdp`; its exporting module is unchanged.

A clarification was requested with this concrete proposed exception. No answer has been received. Therefore this report distinguishes technical release readiness from literal compliance with §2; it does not claim that the wire enum is visible UI or that the owner approved a new exception.

## Occurrence counts

Case-insensitive `google`, measured from pinned source and actual `releaseText(...).check` bytes:

| Path | Source before | Source after | Release before | Release after |
| --- | ---: | ---: | ---: | ---: |
| `css/ui3/entry_v2.css` | 3 | 0 | 3 | 0 |
| `js/brand.js` | 21 | 2 | 21 | 2 |
| `js/entry.js` | 13 | 8 | 13 | 8 |
| `js/entry_v2.js` | 59 | 22 | 59 | 22 |
| `js/entry_v2_machine.js` | 24 | 0 | 24 | 0 |

Total: **120 → 32**. Afterward: **30 UI occurrences, 1 external imported export binding, 1 required protocol enum**. CSS and the pure state machine contain zero occurrences. No internal identifier contains the provider name.

Card labels remain immutable `copy` values. Existing legacy/landing labels stay in their modules to preserve the lazy front-door import graph and the byte-identical legacy form. All complete visible provider strings are byte-identical to the pinned base; CSS is byte-identical after replacing only `.entry-google` with `.entry-idp`.

## Manifest proof and exact tokens added

The JSON diff changes exactly `authenticationAllowed` and `_authenticationAllowedDoc`. All other keys deep-equal the pinned base; the new regression enforces this. Paths are merged uniquely. Empty CSS/machine rows are removed. Three owned rows remain, containing **26 full UI phrases plus 1 imported export token**. No CSS, state, internal name or minified context is newly allowlisted.

The appended sentence is exactly:

> Owner approved 2026-11-16: ENTRY_V2 Google sign-in/link phrases (exact, listed paths).

All 27 tokens below are newly added as exact tokens relative to the pinned manifest; the former snippet entries are replaced. All maxHits values below equal measured release occurrence counts. The two short Continue phrases each occur twice: once as their own button label and once at the beginning of the longer consent sentence. Every other token occurs once. Evidence: `E/authentication-allowed.json`.

### `js/brand.js`

- `Đăng nhập bằng Google` — maxHits=1
- `Sign in with Google` — maxHits=1

### `js/entry.js`

- `Google may already have a character. Both sets of progress remain separate; money and items are never merged.` — maxHits=1
- `Google có thể đã có nhân vật khác. Hai tiến độ giữ riêng; tiền và đồ không tự gộp.` — maxHits=1
- `Sign in to Google character` — maxHits=1
- `Dùng nhân vật Google` — maxHits=1
- `Khách dùng câu nói nhanh, chưa có mic. Xoá dữ liệu trình duyệt hoặc đổi máy có thể mất nhân vật. Liên kết Google trong game để lưu.` — maxHits=1
- `Guests use quick phrases without a microphone. Clearing browser data or changing devices may lose your character. Link Google in game to save.` — maxHits=1
- `googleLink` — maxHits=1

### `js/entry_v2.js`

- `Đã có nhân vật? Đăng nhập bằng Google` — maxHits=1
- `Already have a character? Sign in with Google` — maxHits=1
- `Tiếp tục với Google` — maxHits=2
- `Continue with Google` — maxHits=2
- `Mở trò chơi bằng trình duyệt ngoài để đăng nhập Google.` — maxHits=1
- `Open the game in an external browser to sign in with Google.` — maxHits=1
- `Liên kết Google trước` — maxHits=1
- `Link Google first` — maxHits=1
- `Tiếp tục với Google để đăng nhập. Bạn đồng ý gửi thông tin đăng nhập cần thiết tới Google.` — maxHits=1
- `Continue with Google to sign in. You agree to share the information needed for sign-in with Google.` — maxHits=1
- `Đang đăng nhập Google…` — maxHits=1
- `Signing in with Google…` — maxHits=1
- `Phiên cũ đã hết hạn. Nếu nhân vật đã liên kết Google, hãy đăng nhập bằng Google.` — maxHits=1
- `Your old session expired. If your character is linked to Google, sign in with Google.` — maxHits=1
- `Đăng xuất nhân vật này khỏi máy? Bạn đăng nhập lại bằng Google để quay về.` — maxHits=1
- `Sign this character out of this device? Sign in with Google to return.` — maxHits=1
- `Nhân vật khách này chỉ lưu trên máy này. Đổi người chơi sẽ mất nhân vật nếu chưa liên kết Google.` — maxHits=1
- `This guest character lives only on this device. Switching will lose it unless you link Google.` — maxHits=1

## Validation

All long commands have explicit timeouts. `E/ENTRY1OR_FINAL_CHECKS.json` proves the manifest key diff, protected paths, exact build hash, occurrence counts, owner-package hashes and identical regression bytes in the base checkout. No full suite was run. The new regression is Node-only, self-registers as its first statement, and dynamically loads every repository module afterward; all six tests pass plain and preloaded. Its immutable dispatch reads use `E/dispatch_input.mjs`, which calls the existing `gitHas` contract and applies a 30-second timeout. The selected existing `tests/ui3_integration.test.mjs` ran all three headless Chromium DOM checks (phone themes, touch-coach contrast and embedded wardrobe), all PASS; its launch disables GPU/WebGL and makes no GPU claim. Existing browser regression selection was honored; no new visual capture was needed.

| Gate | Result | Evidence |
| --- | --- | --- |
| Default actual planBuild | 4,491 files, errors=[], ENTRY_V2_DEFAULT=false | release-plans.json / release-plans.log |
| phocang actual planBuild | 4,491 files, errors=[], ENTRY_V2_DEFAULT=false | same |
| phocang entryV2:true proof plan | 4,491 files, errors=[], artifact default=true; source default=false | same |
| Final entry + net ownership + D9 + byte guards, plain / preload | **131/131 each** | final-focused-guards-plain.log / final-focused-guards-preload.log |
| Supplemental ENTRY1 pinned legacy list plus entry tests, plain / preload (before the final diagnostic-only correction) | **253/253 each** | pinned-final-plain.log / pinned-preload.log |
| New fails-on-base regression, identical test bytes in both launch modes | **Expected FAIL: 6/6 fail on the actual pinned-base checkout; current 6/6 pass** | fails-on-base-checkout-plain.log / fails-on-base-checkout-preload.log |
| Blocked release/census family: build_pages, glb_parts, CIFIX111, RGCLEAN3c/e/l/n | **82 pass / 1 base-env fail**, no Google failures | release-census-final-plain.log |
| Final strict NX131 translation inventory, plain / preload | **13/13 each** | nx131-final-plain.log / nx131-final-preload.log |
| Earlier strict NX131 inventory plus E10/NX225 contracts, plain / preload | **18 pass / 3 identical base failures each**; NX131 all 13 pass | census-i18n-plain.log / census-i18n-preload.log |
| Final regression + E10 contract, plain / preload | **8 pass / 1 identical base failure each**; all 6 new tests pass | final-contract-plain.log / final-contract-preload.log |
| ci_brand_grep | 0 hits in 53 files | brand-grep.log |
| ENTRY1 owner tooling syntax and renamed selector/state | PASS; no visual change | tools/qa/entry1_owner.mjs, node --check |

The final 131-test group includes all seven byte-guard/CIFIX/dFU wrapper files required by the task. The registration/input-helper cleanup is committed separately as `2c690c8c0120a7566921ace17e9b0aad7af38464`; its final six regression tests and E10 declaration check were rerun in both modes.

Final build plan validation ran at `5dde483f8762fdb608ed37e1d9cce7e24b9b40ae`; later changes concern only test support, documentation and evidence. The final diagnostic correction replaces the internal error reason with `idp_unavailable`; the real `entryError` produces identical VI/EN fallback text, verified by the new regression. The obsolete diagnostic phrase is removed from the authentication policy. `tools/build_pages.mjs` remains SHA-256 `8ddb4c53adcbaacf5a5af04f53756147697f080ddb2809f78c2cc776254fe43f`, exactly the ENTRY1 pin. There is no build-script edit or new build-script repin.

### Selector

Required command:

```text
timeout 7200 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base bd85b535998e413a082c9355950ed7ecb3432d6c --run --test-timeout 600000
```

Selection at start: changed=479, selected=599/1941, full=no. The final JSON query is changed=487, selected=599/1941, full=no (`selection-complete.json`, `selection-delta.json`); its selected file set is identical, with no added or removed test. The selector uses existing headless browser behavior where applicable. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is base/env, as directed by the host rule.

```text
TEST_SELECT_INFO base=bd85b535998e413a082c9355950ed7ecb3432d6c changed=479 selected=599/1941 full=no graph_ms=707 parsed=5508 reparsed=2
TEST_SELECT pass=6204 fail=20 files=598 ms=4165442 skip=28
```

The raw run has **20 failed assertions**: **2 corrected D9 oracles + 18 identical base/env failures**. Final focused checks and the oracle-selector follow-up leave **0 unresolved deliverable test failures**. The raw result remains failed and is not rewritten as a passing run. `E/ENTRY1OR_FINAL_CHECKS.json` records every failure title, its classification and the corresponding evidence file.

The raw run began before two D9 name-pinning assertions were updated. Those two failures are retained honestly in its log; final D9 recheck passes 6/6 in both launch modes. An additional selector run over the changed oracle/test files verifies their dependent family:

```text
TEST_SELECT_INFO base=files changed=4 selected=81/1941 full=no graph_ms=725 parsed=5508 reparsed=0
TEST_SELECT pass=1038 fail=12 files=80 ms=558707 skip=18
```

This follow-up uses the explicit `--files` override for D9, the new regression and the two byte-oracle files; the pinned `--base` is also supplied. Its 12 failures are 1 E10 + 4 NX86 + 2 NX07 + 4 NX75 + 1 asset-byte assertion, each reproduced on the pinned base. The Mac-wide slot waited 1,200,011 ms and then ran via the selector’s documented fail-open path. It ran before the final diagnostic correction; the final 131/131 rechecks include the regenerated auth-section pin.

Base comparisons use the pinned base, never the stale noibo ref. Known signatures are reproduced locally:

- E10 and its NX225/NX20 consumers: two pre-existing undeclared Git inputs, `tests/actgear2.test.mjs` and `tests/actgear2_rods.test.mjs`. Three focused failures match in both modes (`base-census-plain.log`, `base-census-preload.log`).
- Four NX86 controls: missing macOS `prctl` symbol (`base-matching-hydrated.log`).
- I1e detached-child cleanup: `ENOENT scandir /proc` (`base-i1e.log`), matching the selected run. Manual cleanup signalled only the two fixture PIDs actually started by this session in each checkout, after checking ancestry to the session launcher and cwd inside the worktree/output directory. Before-signal audits are in selector-owned-audit.json / selector-owned-cleanup.json and base-i1e-audit.json / base-i1e-cleanup.json. The test source and assertions were not changed.
- NX07 migration scope (2) and NX75 lifetime (4): same Linux supervision/path failures (`base-v2-hydrated.log`).
- build_pages HEAD artifact-byte assertion: `assets/art/cde/D_portrait_man_ga.webp`, actual **10650**, expected **42648**, identical at test line 263 on the base (`base-release-bytes.log`). Assets and their ledger are untouched.
- I1a durable reopen: `ENOENT mkdtemp /work/i1a-restart-XXXXXX` is identical on the base (`base-i1a.log`).
- Server I1e startup `/proc` and NX140 sequence controls: comparisons retained in `base-server.log`; only matching selected failures are classified as base/env.

No test-slot wait is treated as a failure. Selector commands use 90–120 minute outer timeouts. The main run completed 598 files after the one documented Darwin file skip. The follow-up completed 80 files after the same skip. FULL was never selected, and no full suite was run. The final verdict is based on this deliverable; none of the reproduced base/env failures or slot waits causes its NO-GO.

## Test oracles updated

The binding TEST ORACLES OUTSIDE WRITE_SET rule authorizes only assertions pinning the exact old behavior mandated by this task. No unrelated assertion is weakened.

- `tests/d9_review.test.mjs:83`: `.append(google)` → `.append(idp)` in the exact PUBLIC_SOLO source assertion. Cited decision: ENTRY1OR Work §1 requires all internal provider names to become neutral.
- `tests/d9_review.test.mjs:98`: `solo.googleLink({})` → `solo.idpLink({})`; its required `/solo/` rejection and all other checks are unchanged. Same cited decision.
- `tests/pages/rgclean3b_slice.test.mjs:346`: before, the manifest's reviewed includes were removed and every remaining byte compared to dispatch. After, additionally require the **exact** auth-key section SHA-256 `d83e3e3e14770d06c8162c685a040d785d4ad1fa3b6d90b4800a9b38e2127b76`, restore only that section's immutable dispatch bytes, then retain the original whole-file hash comparison.
- `tests/pages/rgclean3d_slice.test.mjs:246`: same exact auth-section normalization before its unchanged dispatch comparison. Cited decision for both: owner approval 2026-11-16 plus ENTRY1OR Work §3 explicitly mandates edits to those two manifest keys. Every other manifest byte remains protected; no whole-manifest repin or generic auth-key exclusion is used.

CIFIX116 and all its existing missing/duplicate/moved/glob/format/policy/default mutations still pass. The new ENTRY1OR regression replays the real 3b/3d callbacks and additionally rejects a changed UI token, maxHits bound, approval doc and unrelated deny rule. Its original static branch and real SDK adapter checks also run.

## Visual package and Incidental

No pixel, copy or layout changes: no new capture is needed. The merged branch has no tracked `E/owner`; the original ENTRY1 owner directory available at the task-named job path was copied to this branch's `E/owner`. **462 files have identical SHA-256 hashes**, including A–L stills and 220 frames in each of seq/seq_raw. `E/owner_reuse.json` records every hash. Historical captions and their original readiness claims are preserved as evidence from ENTRY1; current gate results are this report's results.

The read-only integration audit found legacy `#brandGoogle` selectors in `tools/qa/ld_invite_browser.mjs:28`, `tools/qa/d9_solo_browser.mjs:19` and `tools/qa/d9_browser.mjs:103`. These are outside this job’s ENTRY1-only tooling scope; they were not edited or used as a new visual proof. ENTRY1-owned tooling uses the new selector/state.

No incidental census/count/snapshot fixture edits. The three outside-WRITE_SET oracle files above are the complete exception list. Real-device/owner visual approval and a later default-flag flip remain the original owner's later gates; this job neither flips nor deploys the feature.

STATUS: NO-GO: literal Work §2 still forbids the one unavoidable SDK provider enum; technical gates are release-clean under its existing allowance, but the requested protocol exception has not been approved.
