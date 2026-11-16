# ENTRY1 — Vào phố một chạm

Base: `811ae2d423b0199280664dc7951da234d2abab72`. Branch: `mac/ENTRY1`. Runtime/source validation commit: `12750cec960f0b803044d40489fbc5863394abcc`. Evidence directory (E): `/Users/macstudio/hp-world-work/jobs-out/ENTRY1`. Native Apple Silicon lane, 16–17 November 2026.

The entry flow is implemented behind `ENTRY_V2_DEFAULT = false`. Clicking Vào phố starts building immediately; the card handles identity while the world builds, then removes itself when the world reveals. Focused tests and the local browser scenarios pass, including same-account recovery, actual two-tab creation, default Nam, audio priming, phone keyboard geometry, and solo fallback.

**Release is NO-GO.** Both default and phocang release plans reject Google authentication text/identifiers in five changed paths. The required allowlist is `tools/pages_manifest.json`, explicitly denied by this task. The implementation preserves the requested Google UI and the existing guard. Resolving that policy registry requires a separately authorized change. This is a new release failure attributable to this deliverable, not a base/environment exemption.

## Scope and inputs

Read `CLAUDE.md`, relevant `KNOWLEDGE.md`, PROJECT_PRIMER/test selector, ENTRY_SURVEY, ENTRY_DESIGN_BRIEF, all REVIEW_REQS, TXP1 TEXT_RULE, all six design boards and canvas.json through MAC_ATTACH. Boards were read as text, including PcNgay DCLogic; their referenced support.js and blob images were not attached (F13).

No server, session transport, Supabase transport, account UI, content, assets, image/GLB, ASSETS_SHA, index.html, manifest, source-text scanner, or release guard changes. The main.js and net.js changes are confined to the specified ownership, appearance, reveal/fade and measured warm-gate hunks. The original shader audit fixture is byte-identical to BASE. All commits are on the job branch; no push, deployment, release, install or remote fetch was performed. No child agents were used.

`chooseAccount` gained an additive export so the card can invoke its existing identity-conflict dialog; the dialog body is unchanged. `identityCallback` retains its legacy default write, with `remember:false` only for the card, which owns the merge-preserving appearance write. The complete legacy `#outEntry` Promise/form block is byte-identical to BASE, verified by `tests/entry1_static.test.mjs`.

## Reverified BASE facts

These references refer to the pinned BASE, never the local noibo ref. Extracted anchors are in `E/baseline-facts.json`; relevant surrounding code was also read.

| Finding | BASE evidence |
| --- | --- |
| Identity finishes before world import; synthetic start follows boot-ready | `js/brand.js:82`, `:90`, `:101`, `:103` |
| Early Start already records a pending click and finish invokes it | `js/boot.js:152`, `:157`, `:167` |
| Rendering waits for warm-up; appearance can block Start | `js/main.js:1390`, `:1644`, `:1711`, `:1748` |
| Game-schema refresh lasts one day, and expiry is checked before identity | `server/src/api/auth.js:217`, `:367`, `:368` |
| A mapped Supabase identity can exchange without a declaration; new accounts require age/terms | `server/src/api/supabase.js:72`, `:84`, `:92`, `:115` |
| Net is constructed while main loads, then refreshes early | `js/main.js:249`; `js/net/net.js:830`, `:840` |
| A refresh 401 clears the game store; SDK identity requirement can fail before exchange | `js/net/session.js:294`, `:336`, `:374` |
| Boot marker pulses every 10 s and clears after stable gameplay; iOS has a one-kill Lite threshold | `js/boot_session.js:14`, `:25`, `:28`, `:65`; `js/main.js:1391`, `:1401` |
| Recover needs the same Supabase account; the legacy recover client supplies no SDK token | `server/src/api/auth.js:422`, `:424`; `js/net/session.js:431` |
| GIS login issues game tokens without a Supabase identity session | `server/src/api/google.js:137`; `js/ui/account.js:211` |
| Appearance reads initial storage once and listens to later appearance hooks; preload initially runs once | `js/ui/appearance.js:9`, `:13`, `:98`; `js/gamehooks.js:23`; `js/main.js:229` |
| AudioContext/media unlock requires a gesture | `js/audio.js:114`; `js/audio_files.js:204` |
| Client local-year rule differs from server UTC/110-year bounds; solo entry opens About | `js/demo.js:8`, `:143`; `server/src/api/operations.js:11`, `:12` |
| Legacy source assertions pin the former entry text/age implementation | `tests/net/hotfix_captcha_mount.test.mjs:26`, `:52`; `tests/solo_public.test.mjs:26`, `:80`; `tests/d5_brand.test.mjs:21` |

## Requirements and results

All references below are current source locations. “PASS” means the named focused assertion passed in both plain Node and preload mode, with browser evidence where listed. The release-plan blocker remains separate.

| Requirement | Implementation | Test/evidence and result |
| --- | --- | --- |
| R1 — same-account recovery | `js/entry.js:73`, `:158` captures the previous account, recovers only a matching SDK user, preserves recovery entries on loss/outage, and never creates an anonymous returning identity | `entry1_resume`: “R1 expired refresh silently recovers the SAME account”, real createSession 401→200, all outage/lost/banned/terms cases; split `d9_review`; PASS. Browser expired returning enters without form/declaration |
| R2 — card owns identity | `js/brand.js:89`, `js/main.js:250`, `js/net/net.js:840` | `net/entry1_net_owner`: owner/legacy, both race orders and deferred untrusted prompt; PASS |
| R3 — marker phases/navigation | `js/boot_session.js:25`, `:30`, `:34`; `js/entry_v2.js:222`, `:305` | `entry1_boot_session`: OAuth/home/pagehide vs real form kill, entered pulse; PASS. iPhone-UA OAuth redirect: no false recovery notice or Lite |
| R4 — recovery panel ownership | `css/ui3/entry_v2.css:1`; `js/entry_v2_machine.js:209` legacy handoff | Machine “R4/R5/R13 online card has no recovery API”; static and browser mpPanel-hidden checks; PASS. Legacy panel returns on legacy-age |
| R5 — Supabase-only Google | `js/entry_v2_machine.js:242`, `js/entry_v2.js:102` | Consent-first OAuth, marker fail before redirect/link, in-app note; machine R4/R5/R13 and browser OAuth case PASS. No GIS/game Google endpoint calls |
| R6 — gesture audio | `js/audio_prime.js:4`, `:18`; `js/brand.js:115`; `js/entry_v2.js:266`, `:271`, `:276`; `js/audio.js:114`; `js/audio_files.js:208` | Static order/adoption test PASS. Chromium user-gesture-required: shared AudioContext running after landing click and after automatic entry with no extra gesture. WebKit not installed; real iPhone remains an owner gate |
| R7 — initial and changed gender | `js/entry_v2.js:16`; `js/ui/appearance.js:16`; `js/main.js:234` | Three `entry1_gender` tests, default-no-toggle new/solo/returning and stable preload; PASS. Browser female before/after main and default male reach gameplay. R7/R20 callback tests preserve wardrobe and select the pre-open saved choice or returned account gender when absent/invalid; legacy callback write stays unchanged |
| R8 — start once after identity + armed + ready | `js/entry_v2_machine.js:59`, `:67`; `js/entry_v2.js:242`; hiding CSS line 1 | Machine ready-before-Play, early Play, solo and no-guest tests PASS. Browser returning/new/down: no legacy guest; down has no WebSocket |
| R9 — reveal then fade/remove | `js/main.js:1652`, `:1653`; `js/entry_v2_machine.js:256`; `js/entry_v2.js:245` | Machine R8/R9 and all 14 inline-error rows PASS. Browser opacity reaches 0 at the 180 ms sample; no premature fade, removal at world-started, W moves |
| R10 — visible captcha/verifying | `js/entry_v2.js:88`, `:219`, `:236`, `:306`; `js/entry_v2_machine.js:180` | Static slot order and “R10 verifying stays distinct…” PASS, token budget 60000 ms. Browser 6 s challenge and 390×500 viewport keep captcha/Play visible |
| R11 — cross-tab lock and pending actions | `js/entry_v2_machine.js:148`, `:170`, `:177`; `js/entry_v2.js:177` | Machine shared-lock test and late storage arrival during SDK hydration PASS. Actual Chromium two tabs: 1 anonymous signup, 1 declared exchange, second tab returning |
| R12 — deliberate local switch | `js/entry_v2_machine.js:220`, `:231`; `js/entry_v2.js:108`, `:185` | Guest/linked warning, local-only signout, pending refresh/switch races and fresh captcha tests PASS. Browser switch→new player→keyboard Enter→gameplay PASS |
| R13 — Google row protection | `js/entry_v2.js:171`; `js/entry_v2_machine.js:135`, `:269` | Returning/offline has no Google row; lost has guarded switch/Google, landing Google protects anonymous guest. Machine R1/R13 and R13/F5 PASS; browser returning-offline PASS |
| R14 — returning consent | `js/entry_v2_machine.js:82`, `:197`; `js/entry.js:111`, `:152` | “R14 returning terms accepts only trusted Enter…” sends only acceptTerms/policyVersion; stored age_blocked remains blocked. PASS |
| R15 — options timeout/retry/classification | `js/entry_v2_machine.js:16`, `:103`, `:109`, `:258`; `js/entry_v2.js:226` | Fake timers prove two attempts × 6 s; disabled/untrusted/solo/down and retry states PASS. Stored disabled account clears returning layout, validates year and hands back legacy without auto-start; unit/browser PASS. Browser new and stored-account server-down fallback PASS |
| R16 — shared UTC age rule | `js/shared/age_rule.js:2`; `js/demo.js:9`; `js/brand.js:138` | Real server parity for years 1880–2035 × four specified instants; unchanged d5 cases; PASS |
| R17 — trusted consent and year privacy | `js/entry_v2.js:93`, `:266`, `:271`, `:288`; `js/entry_v2_machine.js:50`, `:151`, `:197` | Body/storage spies and vi/en/static checks PASS. Synthetic click/requestSubmit and Enter on gender cannot consent. Real pointer/implicit year Enter works. Birth year absent from storage/drafts/snapshots; legal links use language, noopener and _blank |
| R18 — progress-art backdrop and measured Lite gate | `css/ui3/entry_v2.css:2`, `:7`; `js/entry_v2.js:203`; `js/main.js:1390`, `:1712` | Warm render guard unchanged. Requested keydown/input p95 is 32 ms; broader keyboard-stream p95 was 216 ms before the conservative Lite gate and 40 ms in the final run. F9 returning releases gate with no input; PASS |
| R19 — modal access/focus/inert | `js/entry_v2.js:62`, `:123`, `:252`, `:288`, `:306`; CSS lines 8, 19, 82 | Dialog/label, exact inert restore plus MutationObserver for later siblings, touch heading/PC name focus, Tab×30 trap, harmless Escape, ≤5 live announcements, 44 px targets, canvas focus and reduced-motion browser assertions PASS. Final PC 800/720 hit tests prove progress cannot cover Home |
| R20 — one callback/recovery controller and no About | `js/entry_v2.js:28`, `:265`; `js/entry_v2_machine.js:109`; `js/brand.js:109`, `:141`, `:159`; `js/demo.js:138` | Singleton/callback-first/no-autobuild/form gesture/recovery draft and single entered event tests PASS. Browser callback+killed, crash-form and crash-entered PASS; no About over card |
| R21/§1 — default-OFF flag and proof rewrite | `js/entry_flag.js:1`; `js/brand.js:16`; `tools/build_pages.mjs:56`, `:824`, `:1155`, `:1230` | Exact/duplicate/storage/replaceState/one-reader and pure default/true source transform tests PASS. Both actual default plans retain false. Opt-in true plan not run because its all-green prerequisite is unmet |

R9 errors exercised individually: nick_taken, nick_invalid, nickname_invalid, age_blocked, captcha_failed, registration_closed, maintenance, rate_limited, network, timeout, identity_conflict, banned, anonymous_provider_disabled and fallback other_code. Name chips are validated with entryName; the digit candidate comes first, word suffixes follow (F12). Year remains only in the live input/submit stack and request body.

## Binding review fixes

F1 default gender is latched on open and terminal actions. F2 launch has opt-in `publicEntry:'entry2'` and `'entry2-callback'` modes (`tools/qa/launch.mjs:86`, `:90`). F3 the card is above the rotation hint, hides it while open and dismisses it after touch entry; phone hit tests cover both card and HUD. F4 missing/different SDK identities become lost while SDK errors remain offline, with the store preserved. F5 landing Google goes through guest switch-confirm. F6 a 3 s start watchdog provides retry/home, and solo checks play-time lock. F7 flag-OFF legacy mappings are explicitly tested. F8 browser assertions allow exactly one refresh before entered and at most one afterward, with no guest and no post-success 401. F9 every terminal mode and legacy handoff releases the Lite gate. F10 every entry2 startBuild claims ownership. F11 late body children become inert and the trust prompt is deferred until entry-legacy. F12 digits remain allowed subject to entryName. F13 boards were read as text. F14 legacy browser results are below.

## Validation commands and gates

All long commands had explicit timeouts. GPU work ran under `node tools/qa/gpulock.mjs run -- …`. Own servers use ephemeral loopback ports; GPU assertions use native ANGLE Metal on Apple M5 Ultra, never a software renderer. No full suite was run.

| Gate | Result | Evidence |
| --- | --- | --- |
| All new entry1 tests, plain Node | 76/76 PASS | `focused-final-plain.log` |
| Same tests with `--import ./tests/net/register.mjs` | 76/76 PASS | `focused-final-preload.log` |
| New real R1 fails-on-base regression, plain and preload | Expected FAIL on BASE: unauthorized from BASE enterIdentity; current PASS with same id, 0 anonymous signin and no declaration | `fails-on-base-final-plain.log`, `fails-on-base-final-preload.log` |
| Original gfx audit and boot byte guards | PASS, including original shader audit and CIFIX85/CIFIX117 | `final-compat.log`, `cifix117-final.log` |
| E10 input declaration and adversarial census contracts | 15/15 PASS in each launch mode after declaring/bounding the new immutable Git read; no registry assertion changed | `final-contract-plain.log`, `final-contract-preload.log` |
| Strict translation inventory and historical build-byte guards | NX131 13/13 PASS; RGCLEAN3b/3d + CIFIX112/116 controls/mutations 11/11 PASS in each launch mode | `i18n-entry-final.log`, `build-byte-guards-final-plain.log`, `build-byte-guards-final-preload.log` |
| Pinned legacy Node list, plain / preload | Each: 205 tests, 202 PASS, 3 FAIL from the Google release blocker | `pinned-final-plain.log`, `pinned-final-preload.log` |
| waterbfs | PASS | `waterbfs-final.log` |
| diag on ephemeral local server, flag OFF | PASS: all entity invariants; 0 JS errors; tier 3/Metal; hpReady 9397 ms, start 10911 ms | `diag.log`, `diag-net.json`, `diag_run.mjs` |
| ci_brand_grep | PASS exit 0, 0 hits in 50 files | `ci_brand_grep-final.log` |
| planBuild default and phocang at validation HEAD | Each: 4469 files, flag false, 5 Google text/identifier errors; FAIL | `build-plans-final.json`, `build-plans-final.log`, `build_final.mjs` |
| planBuild phocang entryV2:true | NOT RUN: §1/§9 requires all preceding gates green; pure transform test is green | See release blocker |
| Selector vs pinned BASE | FAIL (raw): 10705 pass / 54 fail / 49 skip across 944 executed files; all failures accounted for below | `test_select_bounded.log` |

Pinned legacy files: net/hotfix_captcha_mount, ld_invite, net/entry_portraits, ui3_brand, d9_identity, d9_review, solo_public, d5_brand, mobile_boot, ui3_out, ui3_out_r1, net/reloadloop, preship_out, net/account_gone_offline, pages/txp1_ui_text and pages/build_pages (all `.test.mjs`). Every new test begins by self-loading the register and dynamically loads repository modules afterward; the source-preservation test additionally imports the pure environment gate to declare its pinned Git dependency.

The pinned-list runs were refreshed at `12750cec9` after the final callback fix. Later runtime edits are flag-gated: the stored-account legacy-age transition, the desktop progress stacking fix, unchanged bilingual copy moved into immutable data, and card callback wardrobe/gender ownership for the strict inventory. The final 76-test runs, `legacy-age-final.json`, `card-targets.json`, and four `final-copy-probe.json` Metal scenarios cover those final edits. Both release plans were rerun at `12750cec9` and retain the same five-path blocker.

The two pages/build_pages failures and the ui3_out content-guard failure are this change's pinned-list release blocker. In the larger selector, 13 assertions in release plans and frozen-census consumers reject the same new Google diagnostics (listed individually in `selector-final-failures.json`). BASE passes the relevant Google text/deploy guard, and BASE's build-plan test advances to an unrelated lane asset byte mismatch (`assets/art/cde/D_portrait_man_ga.webp`, actual 10650 vs expected 42648; assets untouched). `base-release-gates.log` records that distinction.

### Selector details and base/environment comparisons

Command: `timeout 7200 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 811ae2d423b0199280664dc7951da234d2abab72 --run --test-timeout 600000`. NODE_OPTIONS additionally loaded `E/node_test_deadline.mjs`: an unref 600000 ms deadline exits only its own Node test worker when Linux-only cleanup leaves active handles on macOS; assertions are unchanged.

```text
TEST_SELECT pass=10705 fail=54 files=944 ms=5405568 skip=49
```

The 54 raw failures comprise 29 assertions reproduced on pinned BASE, 12 subsequently corrected assertions with passing focused rechecks, and 13 failures from this deliverable's Google release-allowance blocker. `selector-final-failures.json` lists every test and category. This is a failed selector run; the later focused rechecks are reported separately, not substituted into its result.

Selection was `changed=33 selected=945/1925 full=no`; it included a harmless superset file, the original gfx audit, restored to BASE before completion. All final runtime paths are included. A 20-minute Mac test-slot wait completed normally. Existing selected browser tests ran headless as selected. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is the selector's documented base/env skip.

The raw run captured three subsequently corrected issues: E10 immutable-input declaration; RGCLEAN3b/3d historical build-file pins (and CIFIX112/116 replay consumers); and NX131 strict translation proof for mutable DOM initializers/name candidates. E10 and its adversarial consumers now pass 15/15 in both modes; the exact build pins and replay/mutation consumers pass 11/11 in both modes; NX131 passes 13/13. No scanner/baseline or unrelated assertion was weakened. The final selection query is `changed=35 selected=946/1925 full=no` (`test-select-final-selection.log`); the large run began on the earlier 945-file selection, with final changed paths and the strict scanner rechecked directly. Comparing selections from the exact earlier 33-path diff identifies one added file, `tests/pages/rgclean3dfu_oracles.test.mjs`; its six controls/mutations pass in both launch modes (`selector-additional-plain.log`, `selector-additional-preload.log`). The raw selector result is retained without rewriting history.

BASE/environment failures reproduced on the detached BASE checkout under E:

- `gfx_xb2c_health_world_t1` / `t3`: the lane lacks several local model/audio/horizon resources used by those existing cache fixtures; BASE has the same failing cache/HTTP/timeout assertions (`base-browser-failures.log`). Own ENTRY1 captures instead serve the pinned assets from local Git, with no remote fetch.
- `gfx_xb5bsl_slices`: exact callback digest fixture mismatch on BASE (`base-node-failures.log`).
- `gfx_xb9_boot`: existing expected capture argv differs from the Mac slot argument on BASE (`base-node-failures.log`).
- `nx86_mackit_negative_fixture`: four prctl/supervisor failures on BASE, matching this Mac (`base-node-failures.log`).
- G5b flag-OFF geometry snapshot: last-bit floating-point differences on this architecture, also on BASE and through the NX20 nested consumer (`base-v2-failures.log`, `final-focused-contract-plain.log`).
- I1e activation detached-child cleanup reads Linux `/proc`; BASE reproduces ENOENT and leaves a Node handle alive (`base-v2-failures.log`, `base-i1e-timeout.log`). The bounded selector records its own worker deadline.
- NX07 migration scope (2), NX75 fixture lifetime (4), and NX76 phone ownership (8): 14 identical BASE failures caused by unavailable Linux `/proc`/prctl supervision or missing `/opt/box/game-shot.mjs` (`base-supervisor-failures.log`, 17 tests: 3 pass, 14 fail).
- Server I1a durable reopen and I1e startup cleanup: BASE reproduces missing `/work/i1a-restart-*` and `/proc/self/task/*/children` (12 pass, 2 fail; `base-server-failures.log`).
- NQOCFU production CPU motion extraction fails identically on BASE with `ReferenceError: held is not defined`; this is an existing source/fixture mismatch, not an ENTRY1 change (`base-nqoc.log`).
- NX140 gateway sequence fuzz: BASE also fails the synchronous injected-throw control and seeded-valid-sequence run; the asynchronous negative control additionally fails on BASE (`base-nx140.log`). The matching assertions are minimizedReplay.verified=false at test line 18 and the seeded resource-baseline child-rss-ceiling at line 44; both signatures match the selected run. The source/fixture ceiling is outside this job.

`ltstadext_integration` was rechecked after an earlier timeout and passes 20/20 on current source (`ltstadext-final.log`); BASE also passes. Earlier incomplete selector attempts are preserved separately. Their session-owned trees were stopped only after checking exact private log handles, ancestry and worktree cwd; `selector-owned-stop.json` records this. No unrelated process was targeted.

### Flag-OFF browser regression (F14)

- `d9_solo_browser.mjs`: PASS, four PC/phone × stale-server cases (`d9_solo_browser.log`).
- `d9_browser.mjs`: FAIL on current and BASE at the same legacy radio/select mismatch (`d9_browser.log`, `base-d9_browser.log`). An evidence-only in-memory radio adapter reaches the same later 30 s wait on both revisions (`d9_browser-radio-compatible.log`, `base-d9_browser-radio-compatible.log`). The old tool and form were not edited. The ENTRY1 harness separately proves legacy PC/phone registration → HUD → W.
- `tests/v2/fixtures/nx09/owner.mjs`: NOT RUN. It requires absent `/opt/box/game-shot.mjs`, Linux-specific paths and a global Chromium census unsuitable for this shared Mac. F14 permits a stated not-run reason.
- WebKit: NOT RUN; Playwright WebKit is not installed on this lane. No install/network was attempted.

## Browser scenarios and network evidence

`browser.json` contains six main PC/phone new/returning, expired and down scenarios; `browser_more.json` contains ten extended phone keyboard, OAuth, callback, gender, reduced-motion and old/new comparison scenarios; `browser_edges.json` contains four recovery/callback/two-tab scenarios. `browser_phone_final.json`, `phone-final.json`, `final-entry-browser.json` and `legacy-age-final.json` cover the final trusted-activation, exact phone consent, keyboard-submit-after-switch, stored-account-offline and stored-account/disabled-identity handoff branches. Each scenario records actual tier/GPU. Final probes all pass. `callback-profile-final.json` proves the final callback with a returned female account, no pre-existing gender key, retained wardrobe/tint, a gesture before build, HUD and W movement on tier 1/Metal. After the immutable-copy refactor, `final-copy-probe.json` additionally passes new PC, new phone, returning-with-no-gender-key, and nick_taken/chips on tier 1/Metal; each gameplay branch reaches HUD and W movement, with no external request.

Routes fulfil game auth/status/join, GoTrue-shaped Supabase fixtures and Turnstile in the browser. `/v1/join` is held beyond the capture window; optional authenticated demo endpoints return offline during that hold. Every other non-loopback request is aborted and listed. `net_requests.json` records zero unexpected aborted non-loopback requests for the main six cases; final probes also assert zero. Only fixture public identifiers/tokens are used. These scenarios prove local entry/control and request semantics, not live OAuth/server connectivity.

New-player exchange bodies contain nickname, birthYear, gender, acceptTerms:true and policyVersion. Returning, expired-recovered and callback bodies carry no declaration fields. Actual two-tab creation produces one signup/declared exchange. Down/new and down/returning use goSolo, with zero `/v1/auth/guest` and zero WebSockets. Returning refresh counts follow F8: one before entered, at most one afterward.

## Measurements

Hardware string for every own GPU measurement: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. PC/full is tier 3; Lite/phone is tier 1. Phone UA/viewport is an emulation on this hardware.

| Event Timing while typing during 10–90% build | Samples | p50 | p95 | max |
| --- | ---: | ---: | ---: | ---: |
| PC, tier 3, keydown/input | 110 | 24 ms | 32 ms | 824 ms |
| Phone/Lite, tier 1, keydown/input | 122 | 24 ms | 32 ms | 816 ms |

Observer durationThreshold was 16 ms; these are the exposed entries, rather than all raw events. PC samples comprise 71 keydown and 39 input entries; phone 77 and 45. All 60 target keys arrived between 10% and 90%; every alternating input value was checked. The requested keydown/input metric meets the <100 ms target. `latency_requested_events.json` derives these figures directly from the retained event lists.

The harness also captured the broader keydown/input/keypress/keyup stream: PC 204 samples, p50/p95/max 24/40/824 ms; phone 220, 24/40/816 ms. Before mitigation, Lite's broader stream was 115 samples, 16/216/3448 ms, while its keydown/input subset was 60 samples, 16/32/152 ms (`browser-before-warm-gate.json`). The Lite gate was applied conservatively because the full keyboard stream exceeded the target; the narrower pre-gate p95 already met it. This is a broader trigger than the spec's parenthetical keydown/input metric. The initial PC pre-gate scenario failed its 10–90% window assertion and is not used as a controlled before/after performance claim. Long outliers remain: 21 PC and 17 phone Long Tasks, grouped by boot step in `latency_summary.json` and full browser JSON. Static geometry merge reached 3562/3486 ms; this work does not claim to remove those stalls.

The comparison uses the same name/year keystrokes and a controlled 1800 ms typing pause. Control means HUD visible, card absent and W changes position.

| Device/flow | Clicks | Input fields / input events / typed keys | Vào phố→card | Chơi→control | Total | Built at Chơi |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| PC legacy | 3 | 2 / 9 / 6 | 237.0 ms | 10944.3 ms | 13988.7 ms | 0% |
| PC ENTRY_V2 | 2 | 2 / 8 / 6 | 318.9 ms | 7269.8 ms | 11655.4 ms | 68% |
| Phone legacy | 4 | 2 / 9 / 6 | 217.4 ms | 9697.1 ms | 12664.5 ms | 0% |
| Phone ENTRY_V2 | 2 | 2 / 8 / 6 | 244.8 ms | 1612.6 ms | 10295.9 ms | 85% |

Observed total reduction: 2333.3 ms PC, 2368.6 ms phone in these runs. Build overlap and tap counts are measured examples, not device-wide performance guarantees. `entry_clicks.json` holds raw times. Card appears within 500 ms, including the heavier typing scenarios; opacity is 0 at the 180 ms reveal sample. Reduced-motion entry uses 0 ms. Audio remains running with no second gesture on auto-entry.

Retained bare Lite bodies: male 4,455,124 bytes, female 5,354,016 bytes; choosing the second gender adds the latter, total 9,809,140 bytes. The full male split fetched 4,404,124 bytes. These are measured transferred/template payload bytes, not GPU-memory estimates. Both bare templates stay in the shared cache, with no eviction.

## Owner package

`E/owner/` contains A_pc_ngay.jpg, B_pc_dem.jpg, C_dien_thoai.jpg, C2_dien_thoai_ban_phim.jpg, D_quay_lai.jpg, E_mot_minh.jpg, F_loi_ten.jpg, G_loi_tuoi.jpg, H_xac_minh.jpg, I_dong_dang_ky.jpg, J_doi_nguoi_choi.jpg, K_google.jpg and L_cu_moi.jpg, plus their composite components. Vietnamese captions are rendered in HTML; no SVG text. All A–J/C2 shots and the sequence were refreshed at `e71e7ec2b` after the final CSS/stacking fix. The later source-copy organization and callback ownership preserve the captured layouts/copy and are covered by the final browser probes, including the female/wardrobe callback case. A/B/C and sequence frame 100 were visually inspected.

The minimum A/B/C/D/E/F/seq/tom_tat set exists. `seq/` contains 220 1280×720 JPEG frames at 15 fps, quality 85, from the landing click through 3 seconds after HUD. Chơi was pressed before 100%; W was held for 2 seconds and position changed from z=80 to z=73.8629. `seq_frames.json` records source/resampled timestamps, accurate elapsed/state/progress captions, and tier/GPU. Captions are composited through HTML after capture, so long tasks cannot freeze their clock; unmodified game frames are retained in `seq_raw/`. `tom_tat.txt` has nine Vietnamese lines. The laptop can encode the movie from these frames. `owner/index.html` provides the still gallery and a 15 fps sequence scrubber without external resources.

`owner/capture.json`, `owner/comparisons.json`, `owner-final.log` and `owner-verified-final.json` document the captures (11 single shots, K/L composites, 220 sequence frames). A was captured at actual 31%. B's honest waiting-build frame was actual 68%, rather than the design's requested 63%, because natural progress jumps across that value; no fake percentage was injected. Missing design support/blob assets prevented pixel comparison to rendered boards; layout/copy followed their text/inline logic.

## Test oracles updated

Outside the original WRITE_SET, `tests/ld_invite.test.mjs:124` changed its old age-source assertion from `/year>now-17/` to `/checkBirthYear\(year\)/`. The cited owner decision is ENTRY1 R16: one UTC birth-year helper, with brand delegation, plus the binding TEST ORACLES OUTSIDE WRITE_SET rule. The previous inline expression must disappear for that decision; all adjacent assertions remain intact. The test passes.

Also, `tests/pages/rgclean3b_slice.test.mjs:346` and `tests/pages/rgclean3d_slice.test.mjs:243` previously compared the entire build script to its historical dispatch bytes (SHA-256 `d2e6f58a0048687b45f48a09c16b47c1412eb44ec1a3021676ed0070d67fc652`). For **only** `tools/build_pages.mjs`, the expected value is now the exact SHA-256 `8ddb4c53adcbaacf5a5af04f53756147697f080ddb2809f78c2cc776254fe43f`; all other expected values are unchanged. The cited owner decision is ENTRY1 §1/§4 requiring the opt-in `entryV2` plan/build/CLI transform, plus the binding TEST ORACLES OUTSIDE WRITE_SET rule. The full build script stays pinned and CIFIX116 still rejects appended bytes and every unrelated manifest/UiText/baseline/flag mutation; both launch modes pass. The original BASE guards also pass 11/11 (`base-build-byte-guards.log`).

The two explicitly authorized test edits are `tests/solo_public.test.mjs:26` (same source-expression update; age behavior assertions unchanged) and `tests/d9_review.test.mjs:18`, `:29` (network failure retains “no getSession”; expired refresh adds same-id, no-declaration recovery). No unrelated feature assertion was changed, removed or weakened; the three outside-WRITE_SET files above are the complete exception list. `tests/gfx_patch_audit.test.mjs` remains identical to BASE.

## Incidental

No external census/count/snapshot registry edits were needed. The new pinned source-preservation test declares and validates its immutable Git input through the existing environment helper; a missing pin fails clearly and every Git read has a timeout. The full NX20 contract run also reproduces its pre-existing G5b floating-point failure; the selected census-only assertions pass.

## Release blocker and remaining owner gates

`tools/build_pages.mjs:360` checks release Google occurrences against per-path exact `authenticationAllowed` spans from `tools/pages_manifest.json`. New card files have no entries, while brand/callback edits change the surrounding minified contexts. The five flagged paths are `css/ui3/entry_v2.css`, `js/brand.js`, `js/entry.js`, `js/entry_v2.js`, and `js/entry_v2_machine.js`. There are no remaining business-name/UI-text scanner findings. Treating this authentication policy registry as an incidental census edit would exceed the explicit manifest deny, so it was left intact.

Required next action is a scoped owner/orchestrator allowance update for the approved Google authentication surfaces, followed by rerunning release plans, the blocked release/census gates and selector and the opt-in true proof plan after all prerequisites pass. Source ENTRY_V2_DEFAULT remains false.

`E/GOOGLE_AUTH_ALLOWANCE_CANDIDATES.json` makes that policy review concrete: 3/5/1/59/24 uncovered occurrences in the five paths above, each with an exact release-context candidate and maxHits. It is marked unapplied, preserves existing allowances, and is generated by `E/google_allowance_candidates.mjs`. No candidate was added to the manifest or used to bypass a gate. The final report/knowledge commit changes documentation only; release/runtime source is the validation commit above.

Owner gates remain: real iPhone 15 Pro Max, three cold loads while typing during build, no tab kill, sound after Chơi; visual approval of the attached owner package; and the later one-line default-flag flip after the release blocker is resolved. Browser-emulated iPhone/Metal evidence does not replace that device check.

STATUS: NO-GO: release Google authentication allowlist rejects five changed paths; required manifest is explicitly outside WRITE_SET.
