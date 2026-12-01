# NX134 / NYCbF — phone focus and accessible-name audit

Acceptance remains NO-GO: A2 PARTIAL/exit 2: 7 unresolved coverage records; 1 finding lacks a complete exit-1 fresh CLI replay.

Pinned base: `4a6cec43d890fe674ea30510b17592288dd67927`. First round: `478752ba2da921e4fb7e451df614cd61cf141e06`. Branch: `mac/NYCbF`.
The requested `fix/NYCb` ref is absent on this Mac. Its first-round commit is available as `mac/NYCb`; it was merged with `--no-ff` into this branch from the pinned base.
Audit checkout HEAD: `bf31de5785069425e0fdf2a61fc74a807ffb924a` (the merge commit before this round was committed). Final own-branch commit is recorded in the runner commit-proof.json; its scanner bytes must match the audited hash below.
Audited scanner SHA-256: `e9d67371001a1e2aecdbc0b6564339603fd74ce260327d64749344adf9e5a814`. Current scanner SHA-256: `e9d67371001a1e2aecdbc0b6564339603fd74ce260327d64749344adf9e5a814`.
Only the allowlisted scanner, test, authored fixtures and this report change. Application/CSS files, Activities, Board API v1, fishing/kite hold behavior and KNOWLEDGE.md remain unchanged. No push, deployment, Docker, account access or child agents.

## Acceptance

| Item | Result | Evidence |
|---|---|---|
| A1 | PASS: 28/28, 0 skipped | `a1.log`, `evidence/`, `round1-red-final.log`, `base-regression-red.log` |
| A2 | FAIL: live, PARTIAL, exit 2, 70 states, 7 unresolved | `a2.log`, `audit/audit.json`, `audit/audit.md`, `audit/progress.json` |
| A3 | PASS for selection; full=false, 37/1346 files; selected failures are base/env | `selection.json`, `selected.log`, `base-comparison.json`, paired `base-*-failures.jsonl` / `final-*-failures.jsonl` |
| A4 | PASS: Requires/Provides/scope/brands | `requires.log`, `provides.log`, `scope.log`, `brands.log`, `allowlist-diff.txt`, `diff-stat.txt`, `whitespace.log` |
| A5 | Reports, self-review, lesson and own-branch commit | `NYCbF_REPORT.md`, `self_review.md`, `commit-proof.json` |

```text
TEST_SELECT pass=375 fail=15 files=37 ms=867593 skip=10
```

```sh
HP_TEST_STRICT=1 NX134_EVIDENCE_DIR=/Users/macstudio/hp-world-work/jobs-out/NYCbF/evidence timeout 600s node --test tests/a11y/nx134_focus.test.mjs
timeout 1800s node tools/qa/a11y_focus.mjs --url http://127.0.0.1:8177/index.html --out /Users/macstudio/hp-world-work/jobs-out/NYCbF/audit
timeout 120s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 4a6cec43d890fe674ea30510b17592288dd67927 --json > /Users/macstudio/hp-world-work/jobs-out/NYCbF/selection.json
timeout 1800s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 4a6cec43d890fe674ea30510b17592288dd67927 --run --test-timeout 120000 > /Users/macstudio/hp-world-work/jobs-out/NYCbF/selected.log 2>&1
timeout 30s node /Users/macstudio/hp-world-work/jobs-out/NYCb/inputs/check.mjs requires 4a6cec43d890fe674ea30510b17592288dd67927
timeout 30s node /Users/macstudio/hp-world-work/jobs-out/NYCb/inputs/check.mjs provides 4a6cec43d890fe674ea30510b17592288dd67927
timeout 30s node /Users/macstudio/hp-world-work/jobs-out/NYCb/inputs/check.mjs scope 4a6cec43d890fe674ea30510b17592288dd67927
timeout 120s node /Users/macstudio/hp-world-work/jobs-out/NYCb/inputs/check.mjs brands 4a6cec43d890fe674ea30510b17592288dd67927
```

The original dispatch, including its applied approach, was recovered from the prior NYCb task record. This round has no MAC_ATTACH inputs. The unchanged first-round contract checker was reused as provenance, with every base argument set to the pinned SHA.

## Regression and implementation evidence

All nine new behavior regressions fail on the exact first-round scanner (0 passed, 9 failed, 0 skipped), and pass on the final implementation. The final test file also fails on the pinned base because that commit has no scanner; the detached base implementation was unchanged. `regression-provenance.json` records source and fixture hashes. The original two-defect fixture retains its inherited bytes.
The state queue records completed, failed and pending plans, bounds every state, and closes the old browser before retrying an unfinished state. Completed states are retained. Fixtures exercise a stuck evaluation, page close, browser close, retry exhaustion, and a sweep deadline with every unscanned plan preserved.
Measurements filter hidden/inert/zero-size controls, restore clipped non-scrollable ancestors, scroll the real phone containers, recompute geometry, and retain real blockers. Ordinary hit tests remain primary. Pointer-pass-through controls use DOM snapshot paint boxes with opacity and clipping checks; a transparent fullscreen pseudo-element is excluded while a painted cover remains unresolved.
Pixel baselines are shared by identical DOM/scroll/viewport states and decoded once for batched ROI comparisons. A moving cached baseline is recaptured once. The existing `perfstatic=1` QA switch stabilizes scene motion. A QA-browser hook additionally holds only the world animate callback during each DOM focus scan and resumes it in finally; native CSS and other UI animation callbacks continue. A fixture proves isolation, resume after success/error and real invisible-focus detection. Finite UI focus transitions settle before measurement. No renderer or performance certification follows.
Key-binding fields that intentionally consume Tab are cancelled with real Escape, then traversal continues. Cycle observation is separate from the measurement pass. Completed clean independent replays drop candidates; incomplete replays remain explicitly unconfirmed. Strict `--check` runs measure only the requested focus control while retaining full AX/name and keyboard-cycle checks.
Camera selectors anchor to the unique visible production camera root, so unrelated body sections do not change finding IDs between the full sweep and a fresh CLI. A regression proves the same ID before and after an unrelated sibling is inserted.
Windows accepts null exit code plus SIGTERM for signal cleanup. macOS/Linux still require the handled signal to produce exit 2 and no termination signal. The blocked, invisible, transparent-native-control, unrelated-animation and pixel-proxy negative/positive fixtures remain active.

## Fixture and CLI results

| Required test | Result |
|---|---|
| NX134 real scanner finds exactly one unnamed control and one inescapable trap | PASS |
| NX134 targeted replay retains complete AX/trap checks and measures the requested focus control | PASS |
| NX134 labels, hidden/disabled controls, escapable wrap and non-outline focus are valid | PASS |
| NX134 a keyboard-reachable Close can release a cycle even when Escape is consumed | PASS |
| NX134 full modal Tab wrap is legitimate and Escape restores its launcher | PASS |
| NX134 native modal background is implicitly inert and Escape releases it | PASS |
| NX134 Escape blur is insufficient when excluded controls remain keyboard-unreachable | PASS |
| NX134 unchanged computed styles use pixel evidence including focus-within proxy | PASS |
| NX134 separate invisible-focus fixture produces exactly one defect | PASS |
| NX134 unrelated animated parents are not treated as focus-within proxies | PASS |
| NX134 a settling pixel baseline is recaptured without hiding a real invisible focus | PASS |
| NX134 holding the 3D backdrop preserves real CSS focus and other UI animation callbacks | PASS |
| NX134 transparent native controls retain AX names and use their painted label proxy | PASS |
| NX134 blocked focus measurement is unresolved coverage, never an invisible-focus defect | PASS |
| NX134 paint-order hit tests allow pointer passthrough controls and retain real passthrough blockers | PASS |
| NX134 phone scroll container compensates header clipping and skips zero/hidden/inert controls | PASS |
| NX134 an expired notification is rechecked as hidden instead of an unvisited tab stop | PASS |
| NX134 cancelling a key-binding capture continues the keyboard audit through later controls | PASS |
| NX134 sweep bounds a stuck state, relaunches after page/browser close and resumes every unscanned fixture | PASS |
| NX134 sweep deadline records every pending state instead of silently omitting coverage | PASS |
| NX134 close verification skips an inactive phone and detects a real restoration failure | PASS |
| NX134 camera handoff audits the live surface and respects native radio Tab groups | PASS |
| NX134 photo selectors and finding IDs survive unrelated body sections | PASS |
| NX134 owned loopback server rejects remote/traversal and never reuses occupied ports | PASS |
| NX134 CLI owns its fixture server and implements exits 0/1/2 | PASS |
| NX134 CLI names a missing playwright-core dependency as harness coverage | PASS |
| NX134 CLI signal cleanup releases its owned loopback listener | PASS |
| NX134 import has no browser or server side effects | PASS |

## Native live preflight

CPU functional lane: `darwin`. Viewport: `{'width': 1280, 'height': 720}`; TIER: `1`; perfStatic: `True`.
Live elapsed: `458616 ms`; sweep elapsed: `417121 ms`; state limits: `{'stateTimeoutMs': 270000, 'timeoutMs': 1688675, 'maxRetries': 1}`.
The owned loopback server rejects traversal, remote origins and occupied ports. Browser dependencies resolve before launch imports. WebGL, local solo, product styles and launcher readiness are recorded in `environment.json` and `preflight.json`. Fresh local origin selection and chapter dismissal use ordinary keyboard controls. Optional overview images do not decide live-shell readiness. Focus evidence images remain required when used for a finding.
World/audio omissions and blocked external requests are retained in the raw audit. No online session, purchase, claim, send or photo capture is used. The launcher has 22 solo-visible apps; online-only declarations are listed below with reasons. Browser recovery is exercised by fixtures; the live ledger records any actual recovery.

## Inventory and state coverage

| App | Alias/tab | Source | Status | Reason / follow-up |
|---|---|---|---|---|
| maps | — | PHONE_APPS | visible | same-instance visiblePhoneApps()  |
| quests | — | PHONE_APPS | visible | same-instance visiblePhoneApps()  |
| messages | — | PHONE_APPS | visible | same-instance visiblePhoneApps()  |
| friends | — | PHONE_APPS | visible | same-instance visiblePhoneApps()  |
| wallet | — | PHONE_APPS | visible | same-instance visiblePhoneApps()  |
| tour-stamps | — | PHONE_APPS | visible | same-instance visiblePhoneApps()  |
| talents | — | PHONE_APPS | visible | same-instance visiblePhoneApps()  |
| club | — | PHONE_APPS | hidden-solo | Production registry/soloOk excludes this entry in local solo Audit the real online app in a later authorized online lane |
| home | — | PHONE_APPS | visible | same-instance visiblePhoneApps()  |
| quan | — | PHONE_APPS | visible | same-instance visiblePhoneApps()  |
| activities | — | PHONE_APPS | visible | same-instance visiblePhoneApps()  |
| photo | — | PHONE_APPS | visible | same-instance visiblePhoneApps()  |
| settings | — | PHONE_APPS | visible | same-instance visiblePhoneApps()  |
| guide | — | PHONE_APPS | visible | same-instance visiblePhoneApps()  |
| wardrobe | — | PHONE_APPS | visible | same-instance visiblePhoneApps()  |
| jobs4 | — | V2_APPS | visible | same-instance visiblePhoneApps()  |
| shop4 | — | V2_APPS | visible | same-instance visiblePhoneApps()  |
| fleet | — | V2_APPS | visible | same-instance visiblePhoneApps()  |
| house | — | V2_APPS | visible | same-instance visiblePhoneApps()  |
| so | — | V2_APPS | visible | same-instance visiblePhoneApps()  |
| album | — | V2_APPS | visible | same-instance visiblePhoneApps()  |
| rep | — | V2_APPS | hidden-solo | Production registry/soloOk excludes this entry in local solo Audit the real online app in a later authorized online lane |
| origin | — | V2_APPS | visible | same-instance visiblePhoneApps()  |
| npc-contacts | — | V2_APPS | visible | same-instance visiblePhoneApps()  |
| quests | tour | PHONE_GROUPS | app-owned-tabs | Production unified:true controller replaces compatibility tabs; all rendered tabs scanned  |
| quests | resident | PHONE_GROUPS | app-owned-tabs | Production quests.js maps resident to the guide disclosure inside City tour; opened with keyboard  |
| messages | story | PHONE_GROUPS | app-owned-tabs | Production unified:true controller replaces compatibility tabs; all rendered tabs scanned  |
| messages | mail | PHONE_GROUPS | hidden-solo | PHONE_GROUPS explicitly online-only Audit with a real online session in a later package |
| messages | calls | PHONE_GROUPS | hidden-solo | PHONE_GROUPS explicitly online-only Audit with a real online session in a later package |
| friends | contacts | PHONE_GROUPS | app-owned-tabs | Production unified:true controller replaces compatibility tabs; all rendered tabs scanned  |
| friends | together | PHONE_GROUPS | hidden-solo | PHONE_GROUPS explicitly online-only Audit with a real online session in a later package |
| friends | classmates | PHONE_GROUPS | hidden-solo | PHONE_GROUPS explicitly online-only Audit with a real online session in a later package |
| friends | groups | PHONE_GROUPS | hidden-solo | PHONE_GROUPS explicitly online-only Audit with a real online session in a later package |

Scan elapsed values below cover the scanner call. Queue jobs also include navigation, internal replay and restoration; the full CLI wall time is recorded above.

| App | Lang | State / tab | Status | Controls | Focus measurements | Findings | Unresolved | Scan elapsed ms |
|---|---|---|---|---:|---:|---:|---:|---:|
| phone-home | vi | initial / — | COMPLETE | 33 | 33 | 0 | 0 | 375 |
| maps | vi | initial / — | PARTIAL | 22 | 18 | 2 | 2 | 1817 |
| quests | vi | tab-0 / Chuyến làm quen | COMPLETE | 18 | 16 | 0 | 0 | 290 |
| quests | vi | tab-1 / Hằng ngày | COMPLETE | 25 | 23 | 1 | 0 | 1738 |
| quests | vi | tab-2 / Tuỳ chọn | COMPLETE | 23 | 21 | 0 | 0 | 343 |
| quests | vi | group-resident / Chuyến làm quen | COMPLETE | 23 | 21 | 0 | 0 | 347 |
| messages | vi | tab-0 / Tất cả | COMPLETE | 9 | 6 | 1 | 0 | 1334 |
| messages | vi | tab-1 / Bạn bè | COMPLETE | 8 | 5 | 1 | 0 | 1471 |
| messages | vi | tab-2 / Hội | COMPLETE | 8 | 5 | 1 | 0 | 1471 |
| messages | vi | tab-3 / Thư quà | COMPLETE | 8 | 5 | 1 | 0 | 965 |
| friends | vi | tab-0 / Bạn bè | COMPLETE | 6 | 4 | 1 | 0 | 1364 |
| friends | vi | tab-1 / Người đã gặp | COMPLETE | 6 | 4 | 1 | 0 | 1502 |
| friends | vi | tab-2 / Gợi ý | COMPLETE | 5 | 3 | 1 | 0 | 1277 |
| wallet | vi | initial / — | COMPLETE | 12 | 12 | 0 | 0 | 202 |
| tour-stamps | vi | initial / — | COMPLETE | 9 | 9 | 1 | 0 | 1982 |
| talents | vi | tab-0 / Cây thiên phú | COMPLETE | 22 | 20 | 0 | 0 | 320 |
| talents | vi | tab-1 / Nhiệm vụ nhóm | COMPLETE | 9 | 7 | 0 | 0 | 116 |
| talents | vi | tab-2 / Hồ sơ | COMPLETE | 11 | 9 | 0 | 0 | 153 |
| home | vi | initial / — | COMPLETE | 8 | 8 | 0 | 0 | 178 |
| quan | vi | initial / — | COMPLETE | 8 | 8 | 0 | 0 | 130 |
| activities | vi | tab-0 / Đời sống phố | COMPLETE | 17 | 15 | 4 | 0 | 1903 |
| activities | vi | tab-1 / Câu cá & diều | COMPLETE | 50 | 48 | 19 | 0 | 5088 |
| activities | vi | tab-2 / Bàn cờ | COMPLETE | 8 | 6 | 0 | 0 | 115 |
| photo | vi | initial / — | COMPLETE | 21 | 13 | 2 | 0 | 1886 |
| settings | vi | initial / — | PARTIAL | 36 | 14 | 0 | 1 | 1703 |
| guide | vi | initial / — | COMPLETE | 8 | 8 | 0 | 0 | 157 |
| wardrobe | vi | initial / — | COMPLETE | 28 | 28 | 0 | 0 | 395 |
| jobs4 | vi | initial / — | COMPLETE | 19 | 19 | 0 | 0 | 319 |
| shop4 | vi | initial / — | COMPLETE | 15 | 15 | 0 | 0 | 254 |
| fleet | vi | initial / — | COMPLETE | 3 | 3 | 0 | 0 | 78 |
| house | vi | initial / — | COMPLETE | 8 | 8 | 0 | 0 | 186 |
| so | vi | initial / — | COMPLETE | 10 | 10 | 0 | 0 | 208 |
| album | vi | initial / — | COMPLETE | 5 | 5 | 0 | 0 | 109 |
| origin | vi | initial / — | COMPLETE | 2 | 2 | 0 | 0 | 60 |
| npc-contacts | vi | initial / — | COMPLETE | 4 | 4 | 0 | 0 | 106 |
| phone-home | en | initial / — | COMPLETE | 32 | 32 | 0 | 0 | 562 |
| maps | en | initial / — | PARTIAL | 22 | 18 | 1 | 2 | 1919 |
| quests | en | tab-0 / City tour | COMPLETE | 18 | 16 | 0 | 0 | 273 |
| quests | en | tab-1 / Daily | COMPLETE | 25 | 23 | 1 | 0 | 1669 |
| quests | en | tab-2 / Optional | COMPLETE | 23 | 21 | 0 | 0 | 335 |
| quests | en | group-resident / City tour | COMPLETE | 23 | 21 | 0 | 0 | 367 |
| messages | en | tab-0 / All | COMPLETE | 9 | 6 | 1 | 0 | 1422 |
| messages | en | tab-1 / Friends | COMPLETE | 8 | 5 | 1 | 0 | 1306 |
| messages | en | tab-2 / Club | COMPLETE | 8 | 5 | 1 | 0 | 1251 |
| messages | en | tab-3 / Gifts | COMPLETE | 8 | 5 | 1 | 0 | 1308 |
| friends | en | tab-0 / Friends | COMPLETE | 6 | 4 | 1 | 0 | 1496 |
| friends | en | tab-1 / People met | COMPLETE | 6 | 4 | 1 | 0 | 1318 |
| friends | en | tab-2 / Suggestions | COMPLETE | 5 | 3 | 1 | 0 | 1281 |
| wallet | en | initial / — | COMPLETE | 12 | 12 | 0 | 0 | 198 |
| tour-stamps | en | initial / — | COMPLETE | 9 | 9 | 1 | 0 | 1707 |
| talents | en | tab-0 / Talent tree | COMPLETE | 22 | 20 | 0 | 0 | 320 |
| talents | en | tab-1 / Group missions | COMPLETE | 9 | 7 | 0 | 0 | 129 |
| talents | en | tab-2 / Profile | COMPLETE | 11 | 9 | 0 | 0 | 144 |
| home | en | initial / — | COMPLETE | 8 | 8 | 0 | 0 | 178 |
| quan | en | initial / — | COMPLETE | 8 | 8 | 0 | 0 | 135 |
| activities | en | tab-0 / Street life | COMPLETE | 17 | 15 | 4 | 0 | 1760 |
| activities | en | tab-1 / Fishing & kites | COMPLETE | 50 | 48 | 20 | 0 | 5195 |
| activities | en | tab-2 / Board games | COMPLETE | 8 | 6 | 0 | 0 | 95 |
| photo | en | initial / — | COMPLETE | 21 | 13 | 2 | 0 | 1579 |
| settings | en | initial / — | PARTIAL | 36 | 14 | 1 | 1 | 1758 |
| guide | en | initial / — | COMPLETE | 8 | 8 | 0 | 0 | 160 |
| wardrobe | en | initial / — | COMPLETE | 28 | 28 | 0 | 0 | 395 |
| jobs4 | en | initial / — | COMPLETE | 19 | 19 | 0 | 0 | 306 |
| shop4 | en | initial / — | COMPLETE | 15 | 15 | 0 | 0 | 246 |
| fleet | en | initial / — | COMPLETE | 3 | 3 | 0 | 0 | 73 |
| house | en | initial / — | COMPLETE | 8 | 8 | 0 | 0 | 175 |
| so | en | initial / — | COMPLETE | 10 | 10 | 0 | 0 | 171 |
| album | en | initial / — | COMPLETE | 5 | 5 | 0 | 0 | 106 |
| origin | en | initial / — | COMPLETE | 2 | 2 | 0 | 0 | 46 |
| npc-contacts | en | initial / — | COMPLETE | 4 | 4 | 0 | 0 | 94 |

All 70 state jobs and 46 discovery jobs finished; zero plans remain pending and zero queue failures occurred. This is a completed queue, not complete detection coverage: Maps and Settings retain unresolved records below. The complete queue ledger, navigation, AX backend IDs, keyboard traces, screenshots and restoration checks are preserved in audit.json. Targeted reproductions do not substitute for the full sweep.

## Finding evidence and strict CLI replays

The full sweep retained 75 findings after an internal independent replay. Fresh CLI results: 74 complete failing replays, 0 reproduced findings with partial coverage, 1 other completed replay results, 0 pending. Only complete exit-1 CLI replays are called confirmed below. A reproduced defect in a partial CLI does not make its coverage complete.

| ID | App / language / state | Type | Control | Fresh CLI result |
|---|---|---|---|---|
| focus-restore-8a623beddce130d8 | photo/vi/initial | focus-restore | #phoneLauncher | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| focus-restore-a4dfcb0c040fbfec | photo/en/initial | focus-restore | #phoneLauncher | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-038b691ff61b2c4e | activities/en/tab-1 | invisible-focus | #a4-activity-panel > section > article:nth-of-type(1) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-0800ff55431eb735 | activities/vi/tab-1 | invisible-focus | #a4-activity-panel > section > section:nth-of-type(3) > section > article:nth-of-type(8) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-09e595f81080b63c | activities/en/tab-1 | invisible-focus | #a4-activity-panel > section > section:nth-of-type(3) > section > article:nth-of-type(8) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-114b0653a449bba9 | messages/en/tab-2 | invisible-focus | #phoneScreen > section > div:nth-of-type(1) > button:nth-of-type(3) | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-121b88f5d0366617 | activities/vi/tab-1 | invisible-focus | #a4-activity-panel > section > section:nth-of-type(3) > section > article:nth-of-type(2) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-17aca11ce996b5a8 | activities/vi/tab-0 | invisible-focus | #a4-activity-panel > section > div > div:nth-of-type(2) > article:nth-of-type(1) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-1a42594ce21f15e8 | activities/vi/tab-1 | invisible-focus | #a4-activity-panel > section > section:nth-of-type(1) > article:nth-of-type(3) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-280e6c8ee6ef44e3 | activities/vi/tab-0 | invisible-focus | #a4-activity-panel > section > div > div:nth-of-type(2) > article:nth-of-type(3) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-2c1898c71d189cff | maps/vi/initial | invisible-focus | #map2Go | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-2ce4cb227bdc822e | activities/vi/tab-1 | invisible-focus | #a4-activity-panel > section > section:nth-of-type(1) > article:nth-of-type(2) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-2e327662392bd7e0 | activities/vi/tab-0 | invisible-focus | #a4-activity-panel > section > div > div:nth-of-type(2) > article:nth-of-type(4) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-30bf4d98a3c27192 | activities/vi/tab-1 | invisible-focus | #a4-activity-panel > section > section:nth-of-type(3) > section > article:nth-of-type(7) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-31570d9f29f47eb2 | activities/en/tab-1 | invisible-focus | #a4-activity-panel > section > section:nth-of-type(3) > section > article:nth-of-type(3) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-3198da656db46eda | messages/vi/tab-2 | invisible-focus | #phoneScreen > section > div:nth-of-type(1) > button:nth-of-type(3) | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-31e52cd67f49a807 | photo/vi/initial | invisible-focus | .u3-photo4:not([hidden]) > div:nth-of-type(3) > div:nth-of-type(3) > label:nth-of-type(1) > input | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-3b7641bfc8e6df7e | quests/vi/tab-1 | invisible-focus | #u3-quest-content > ul > li:nth-of-type(1) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-3f6dbe93f8a87588 | messages/vi/tab-1 | invisible-focus | #phoneScreen > section > div:nth-of-type(1) > button:nth-of-type(2) | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-4267b70ccd45804d | activities/en/tab-1 | invisible-focus | #a4-activity-panel > section > article:nth-of-type(10) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-44b5d39ba469739a | activities/vi/tab-1 | invisible-focus | #a4-activity-panel > section > article:nth-of-type(4) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-4557dd59f5b8fee0 | activities/en/tab-1 | invisible-focus | #a4-activity-panel > section > article:nth-of-type(5) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-456a28306fe15d60 | friends/en/tab-2 | invisible-focus | #phoneScreen > section > div > button:nth-of-type(3) | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-46c3e7a6640c1de3 | activities/en/tab-1 | invisible-focus | #a4-activity-panel > section > section:nth-of-type(3) > section > article:nth-of-type(7) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-47b66695a00027c1 | activities/vi/tab-1 | invisible-focus | #a4-activity-panel > section > section:nth-of-type(3) > section > article:nth-of-type(5) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-4bcbbb495b86d3b5 | activities/vi/tab-0 | invisible-focus | #a4-activity-panel > section > div > div:nth-of-type(2) > article:nth-of-type(2) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-51b0a65f562ca658 | activities/en/tab-0 | invisible-focus | #a4-activity-panel > section > div > div:nth-of-type(2) > article:nth-of-type(1) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-522c37c2292401c2 | activities/en/tab-1 | invisible-focus | #a4-activity-panel > section > section:nth-of-type(3) > section > article:nth-of-type(4) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-5414fb1b6cfff7b4 | activities/en/tab-0 | invisible-focus | #a4-activity-panel > section > div > div:nth-of-type(2) > article:nth-of-type(3) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-54a203dd01fc0493 | activities/vi/tab-1 | invisible-focus | #a4-activity-panel > section > article:nth-of-type(3) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-5957cf65a37d3143 | messages/vi/tab-3 | invisible-focus | #phoneScreen > section > div:nth-of-type(1) > button:nth-of-type(4) | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-59a7d52b3cba76ed | activities/en/tab-1 | invisible-focus | #a4-activity-panel > section > section:nth-of-type(3) > section > article:nth-of-type(5) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-6851bfba6158bc36 | activities/en/tab-1 | invisible-focus | #a4-activity-panel > section > article:nth-of-type(9) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-688c97acc233649f | activities/vi/tab-1 | invisible-focus | #a4-activity-panel > section > article:nth-of-type(7) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-6e77311fa81fecd6 | activities/vi/tab-1 | invisible-focus | #a4-activity-panel > section > article:nth-of-type(1) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-70deae12a50b9e3e | activities/en/tab-1 | invisible-focus | #a4-activity-panel > section > section:nth-of-type(3) > section > article:nth-of-type(1) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-799aec88ad273ae5 | activities/vi/tab-1 | invisible-focus | #a4-activity-panel > section > article:nth-of-type(10) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-7a4ec17ed9a1902d | activities/vi/tab-1 | invisible-focus | #a4-activity-panel > section > article:nth-of-type(9) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-7e15d93707e48d76 | activities/en/tab-1 | invisible-focus | #a4-activity-panel > section > article:nth-of-type(8) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-87ce7fcb53dc20cc | activities/en/tab-0 | invisible-focus | #a4-activity-panel > section > div > div:nth-of-type(2) > article:nth-of-type(4) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-8b49839ab2be81b0 | messages/vi/tab-0 | invisible-focus | #phoneScreen > section > div:nth-of-type(1) > button:nth-of-type(1) | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-8e650a59ea2dd8ad | activities/vi/tab-1 | invisible-focus | #a4-activity-panel > section > section:nth-of-type(3) > section > article:nth-of-type(1) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-904e050b2458ab28 | friends/en/tab-0 | invisible-focus | #phoneScreen > section > div:nth-of-type(1) > button:nth-of-type(1) | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-9dddcc81c0f61fe8 | photo/vi/initial | invisible-focus | .u3-photo4:not([hidden]) > div:nth-of-type(1) > button:nth-of-type(3) | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-a16451262951cb8b | maps/vi/initial | invisible-focus | #map2Locate | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-a273001b526de274 | quests/en/tab-1 | invisible-focus | #u3-quest-content > ul > li:nth-of-type(1) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-a511e0b895a30d0b | activities/vi/tab-1 | invisible-focus | #a4-activity-panel > section > article:nth-of-type(5) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-a7d689bd07f9f733 | messages/en/tab-3 | invisible-focus | #phoneScreen > section > div:nth-of-type(1) > button:nth-of-type(4) | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-a8048747846dc62d | activities/en/tab-1 | invisible-focus | #a4-activity-panel > section > section:nth-of-type(1) > article:nth-of-type(2) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-a8148cfec46fcda7 | friends/vi/tab-0 | invisible-focus | #phoneScreen > section > div:nth-of-type(1) > button:nth-of-type(1) | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-aa9457a9f93518ac | activities/vi/tab-1 | invisible-focus | #a4-activity-panel > section > section:nth-of-type(3) > section > article:nth-of-type(4) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-ab0544a4c358a225 | friends/vi/tab-2 | invisible-focus | #phoneScreen > section > div > button:nth-of-type(3) | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-ad1e10c386f8d934 | activities/en/tab-0 | invisible-focus | #a4-activity-panel > section > div > div:nth-of-type(2) > article:nth-of-type(2) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-b85196b0bb24d272 | maps/en/initial | invisible-focus | #map2Locate | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-bd1a87ad199a646e | activities/en/tab-1 | invisible-focus | #a4-activity-panel > section > section:nth-of-type(1) > article:nth-of-type(3) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-bd669df2882fddf9 | messages/en/tab-0 | invisible-focus | #phoneScreen > section > div:nth-of-type(1) > button:nth-of-type(1) | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-bd847e99179bbe67 | settings/en/initial | invisible-focus | #phoneScreen > section > section:nth-of-type(1) > div > div > label:nth-of-type(1) > input | UNCONFIRMED; exit 2; PARTIAL; reproduced=False |
| invisible-focus-bf922bb3e12e1962 | messages/en/tab-1 | invisible-focus | #phoneScreen > section > div:nth-of-type(1) > button:nth-of-type(2) | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-c494babee7badbca | activities/en/tab-1 | invisible-focus | #a4-activity-panel > section > article:nth-of-type(2) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-c779d29b9357cee0 | activities/en/tab-1 | invisible-focus | #a4-activity-panel > section > article:nth-of-type(3) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-c8199d2e91ec4bf7 | photo/en/initial | invisible-focus | .u3-photo4:not([hidden]) > div:nth-of-type(3) > div:nth-of-type(3) > label:nth-of-type(1) > input | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-cde3887cd833ed44 | friends/en/tab-1 | invisible-focus | #phoneScreen > section > div:nth-of-type(1) > button:nth-of-type(2) | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-ce89b378fd452039 | friends/vi/tab-1 | invisible-focus | #phoneScreen > section > div:nth-of-type(1) > button:nth-of-type(2) | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-ceaa326d97748f37 | tour-stamps/en/initial | invisible-focus | #phoneScreen > section:nth-of-type(1) > article:nth-of-type(1) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-d41d29ce339c43ae | activities/vi/tab-1 | invisible-focus | #a4-activity-panel > section > article:nth-of-type(6) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-d47550b5de9213ab | activities/en/tab-1 | invisible-focus | #a4-activity-panel > section > article:nth-of-type(7) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-d75c2a7b0edb0278 | activities/vi/tab-1 | invisible-focus | #a4-activity-panel > section > article:nth-of-type(2) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-da12ea692f86312d | activities/vi/tab-1 | invisible-focus | #a4-activity-panel > section > section:nth-of-type(3) > section > article:nth-of-type(3) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-dac7773c6ee0a140 | activities/en/tab-1 | invisible-focus | #a4-activity-panel > section > article:nth-of-type(6) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-e6b0b1a9055ee8cd | photo/en/initial | invisible-focus | .u3-photo4:not([hidden]) > div:nth-of-type(1) > button:nth-of-type(3) | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-f1fc34e2f964ca99 | activities/en/tab-1 | invisible-focus | #a4-activity-panel > section > section:nth-of-type(3) > section > article:nth-of-type(2) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-f473908e75dff56f | activities/vi/tab-1 | invisible-focus | #a4-activity-panel > section > article:nth-of-type(8) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-f6f720b70b41bcb7 | activities/en/tab-1 | invisible-focus | #a4-activity-panel > section > article:nth-of-type(4) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-f77adc8011dbe404 | activities/en/tab-1 | invisible-focus | #a4-activity-panel > section > section:nth-of-type(3) > section > article:nth-of-type(6) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |
| invisible-focus-fb875a4a8febf2eb | tour-stamps/vi/initial | invisible-focus | #phoneScreen > section:nth-of-type(1) > article:nth-of-type(1) > button | CONFIRMED; exit 1; COMPLETE; reproduced=True |

### focus-restore-8a623beddce130d8
AX: `button` / Mở điện thoại · 1 thông báo. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/focus-restore-8a623beddce130d8`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8181/index.html' '--app' 'photo' '--lang' 'vi' '--state' 'initial' '--check' 'focus-restore-8a623beddce130d8' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/focus-restore-8a623beddce130d8'
```

### focus-restore-a4dfcb0c040fbfec
AX: `button` / Open phone · 1 notifications. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/focus-restore-a4dfcb0c040fbfec`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8182/index.html' '--app' 'photo' '--lang' 'en' '--state' 'initial' '--check' 'focus-restore-a4dfcb0c040fbfec' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/focus-restore-a4dfcb0c040fbfec'
```

### invisible-focus-038b691ff61b2c4e
AX: `button` / Directions: Opera House. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-038b691ff61b2c4e`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8183/index.html' '--app' 'activities' '--lang' 'en' '--state' 'tab-1' '--check' 'invisible-focus-038b691ff61b2c4e' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-038b691ff61b2c4e'
```

### invisible-focus-0800ff55431eb735
AX: `button` / Chỉ đường: Vườn hoa Nguyễn Du · bãi 1. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-0800ff55431eb735`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8182/index.html' '--app' 'activities' '--lang' 'vi' '--state' 'tab-1' '--check' 'invisible-focus-0800ff55431eb735' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-0800ff55431eb735'
```

### invisible-focus-09e595f81080b63c
AX: `button` / Directions: Nguyễn Du Garden · field 1. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-09e595f81080b63c`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8183/index.html' '--app' 'activities' '--lang' 'en' '--state' 'tab-1' '--check' 'invisible-focus-09e595f81080b63c' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-09e595f81080b63c'
```

### invisible-focus-114b0653a449bba9
AX: `tab` / Club. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-114b0653a449bba9`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8181/index.html' '--app' 'messages' '--lang' 'en' '--state' 'tab-2' '--check' 'invisible-focus-114b0653a449bba9' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-114b0653a449bba9'
```

### invisible-focus-121b88f5d0366617
AX: `button` / Chỉ đường: Vườn hoa Nguyễn Văn Trỗi. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-121b88f5d0366617`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8182/index.html' '--app' 'activities' '--lang' 'vi' '--state' 'tab-1' '--check' 'invisible-focus-121b88f5d0366617' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-121b88f5d0366617'
```

### invisible-focus-17aca11ce996b5a8
AX: `button` / Chỉ đường: Cà phê vỉa hè · vườn hoa Nhà hát. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-17aca11ce996b5a8`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8183/index.html' '--app' 'activities' '--lang' 'vi' '--state' 'tab-0' '--check' 'invisible-focus-17aca11ce996b5a8' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-17aca11ce996b5a8'
```

### invisible-focus-1a42594ce21f15e8
AX: `button` / Chỉ đường: Hồ Tam Bạc · N. Đức Cảnh · 9. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-1a42594ce21f15e8`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8181/index.html' '--app' 'activities' '--lang' 'vi' '--state' 'tab-1' '--check' 'invisible-focus-1a42594ce21f15e8' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-1a42594ce21f15e8'
```

### invisible-focus-280e6c8ee6ef44e3
AX: `button` / Chỉ đường: Thể dục sáng · vườn hoa. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-280e6c8ee6ef44e3`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8181/index.html' '--app' 'activities' '--lang' 'vi' '--state' 'tab-0' '--check' 'invisible-focus-280e6c8ee6ef44e3' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-280e6c8ee6ef44e3'
```

### invisible-focus-2c1898c71d189cff
AX: `button` / Chỉ đường. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-2c1898c71d189cff`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8183/index.html' '--app' 'maps' '--lang' 'vi' '--state' 'initial' '--check' 'invisible-focus-2c1898c71d189cff' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-2c1898c71d189cff'
```

### invisible-focus-2ce4cb227bdc822e
AX: `button` / Chỉ đường: Hồ Tam Bạc · N. Đức Cảnh · 10. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-2ce4cb227bdc822e`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8181/index.html' '--app' 'activities' '--lang' 'vi' '--state' 'tab-1' '--check' 'invisible-focus-2ce4cb227bdc822e' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-2ce4cb227bdc822e'
```

### invisible-focus-2e327662392bd7e0
AX: `button` / Chỉ đường: Cờ tướng · vườn hoa. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-2e327662392bd7e0`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8183/index.html' '--app' 'activities' '--lang' 'vi' '--state' 'tab-0' '--check' 'invisible-focus-2e327662392bd7e0' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-2e327662392bd7e0'
```

### invisible-focus-30bf4d98a3c27192
AX: `button` / Chỉ đường: Vườn hoa Nguyễn Du · bãi 3. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-30bf4d98a3c27192`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8182/index.html' '--app' 'activities' '--lang' 'vi' '--state' 'tab-1' '--check' 'invisible-focus-30bf4d98a3c27192' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-30bf4d98a3c27192'
```

### invisible-focus-31570d9f29f47eb2
AX: `button` / Directions: An Biên Garden. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-31570d9f29f47eb2`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8181/index.html' '--app' 'activities' '--lang' 'en' '--state' 'tab-1' '--check' 'invisible-focus-31570d9f29f47eb2' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-31570d9f29f47eb2'
```

### invisible-focus-3198da656db46eda
AX: `tab` / Hội. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-3198da656db46eda`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8183/index.html' '--app' 'messages' '--lang' 'vi' '--state' 'tab-2' '--check' 'invisible-focus-3198da656db46eda' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-3198da656db46eda'
```

### invisible-focus-31e52cd67f49a807
AX: `radio` / Gốc. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-31e52cd67f49a807`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8183/index.html' '--app' 'photo' '--lang' 'vi' '--state' 'initial' '--check' 'invisible-focus-31e52cd67f49a807' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-31e52cd67f49a807'
```

### invisible-focus-3b7641bfc8e6df7e
AX: `button` / Chỉ đường tới Nhặt hoa phượng. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-3b7641bfc8e6df7e`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8182/index.html' '--app' 'quests' '--lang' 'vi' '--state' 'tab-1' '--check' 'invisible-focus-3b7641bfc8e6df7e' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-3b7641bfc8e6df7e'
```

### invisible-focus-3f6dbe93f8a87588
AX: `tab` / Bạn bè. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-3f6dbe93f8a87588`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8183/index.html' '--app' 'messages' '--lang' 'vi' '--state' 'tab-1' '--check' 'invisible-focus-3f6dbe93f8a87588' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-3f6dbe93f8a87588'
```

### invisible-focus-4267b70ccd45804d
AX: `button` / Directions: Bính Bridge. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-4267b70ccd45804d`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8181/index.html' '--app' 'activities' '--lang' 'en' '--state' 'tab-1' '--check' 'invisible-focus-4267b70ccd45804d' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-4267b70ccd45804d'
```

### invisible-focus-44b5d39ba469739a
AX: `button` / Chỉ đường: Tam Bạc về đêm. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-44b5d39ba469739a`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8183/index.html' '--app' 'activities' '--lang' 'vi' '--state' 'tab-1' '--check' 'invisible-focus-44b5d39ba469739a' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-44b5d39ba469739a'
```

### invisible-focus-4557dd59f5b8fee0
AX: `button` / Directions: Hải Phòng Museum. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-4557dd59f5b8fee0`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8181/index.html' '--app' 'activities' '--lang' 'en' '--state' 'tab-1' '--check' 'invisible-focus-4557dd59f5b8fee0' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-4557dd59f5b8fee0'
```

### invisible-focus-456a28306fe15d60
AX: `tab` / Suggestions. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-456a28306fe15d60`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8182/index.html' '--app' 'friends' '--lang' 'en' '--state' 'tab-2' '--check' 'invisible-focus-456a28306fe15d60' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-456a28306fe15d60'
```

### invisible-focus-46c3e7a6640c1de3
AX: `button` / Directions: Nguyễn Du Garden · field 3. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-46c3e7a6640c1de3`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8183/index.html' '--app' 'activities' '--lang' 'en' '--state' 'tab-1' '--check' 'invisible-focus-46c3e7a6640c1de3' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-46c3e7a6640c1de3'
```

### invisible-focus-47b66695a00027c1
AX: `button` / Chỉ đường: Vườn hoa Nguyễn Bỉnh Khiêm · bãi 2. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-47b66695a00027c1`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8182/index.html' '--app' 'activities' '--lang' 'vi' '--state' 'tab-1' '--check' 'invisible-focus-47b66695a00027c1' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-47b66695a00027c1'
```

### invisible-focus-4bcbbb495b86d3b5
AX: `button` / Chỉ đường: Đá cầu · vườn hoa. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-4bcbbb495b86d3b5`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8181/index.html' '--app' 'activities' '--lang' 'vi' '--state' 'tab-0' '--check' 'invisible-focus-4bcbbb495b86d3b5' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-4bcbbb495b86d3b5'
```

### invisible-focus-51b0a65f562ca658
AX: `button` / Directions: Sidewalk café · vườn hoa Nhà hát. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-51b0a65f562ca658`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8183/index.html' '--app' 'activities' '--lang' 'en' '--state' 'tab-0' '--check' 'invisible-focus-51b0a65f562ca658' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-51b0a65f562ca658'
```

### invisible-focus-522c37c2292401c2
AX: `button` / Directions: Nguyễn Bỉnh Khiêm Garden · field 1. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-522c37c2292401c2`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8182/index.html' '--app' 'activities' '--lang' 'en' '--state' 'tab-1' '--check' 'invisible-focus-522c37c2292401c2' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-522c37c2292401c2'
```

### invisible-focus-5414fb1b6cfff7b4
AX: `button` / Directions: Morning exercise · flower garden. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-5414fb1b6cfff7b4`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8181/index.html' '--app' 'activities' '--lang' 'en' '--state' 'tab-0' '--check' 'invisible-focus-5414fb1b6cfff7b4' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-5414fb1b6cfff7b4'
```

### invisible-focus-54a203dd01fc0493
AX: `button` / Chỉ đường: Tượng Lê Chân. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-54a203dd01fc0493`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8183/index.html' '--app' 'activities' '--lang' 'vi' '--state' 'tab-1' '--check' 'invisible-focus-54a203dd01fc0493' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-54a203dd01fc0493'
```

### invisible-focus-5957cf65a37d3143
AX: `tab` / Thư quà. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-5957cf65a37d3143`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8182/index.html' '--app' 'messages' '--lang' 'vi' '--state' 'tab-3' '--check' 'invisible-focus-5957cf65a37d3143' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-5957cf65a37d3143'
```

### invisible-focus-59a7d52b3cba76ed
AX: `button` / Directions: Nguyễn Bỉnh Khiêm Garden · field 2. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-59a7d52b3cba76ed`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8181/index.html' '--app' 'activities' '--lang' 'en' '--state' 'tab-1' '--check' 'invisible-focus-59a7d52b3cba76ed' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-59a7d52b3cba76ed'
```

### invisible-focus-6851bfba6158bc36
AX: `button` / Directions: Cấm River landing. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-6851bfba6158bc36`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8181/index.html' '--app' 'activities' '--lang' 'en' '--state' 'tab-1' '--check' 'invisible-focus-6851bfba6158bc36' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-6851bfba6158bc36'
```

### invisible-focus-688c97acc233649f
AX: `button` / Chỉ đường: Cầu Hoàng Văn Thụ. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-688c97acc233649f`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8182/index.html' '--app' 'activities' '--lang' 'vi' '--state' 'tab-1' '--check' 'invisible-focus-688c97acc233649f' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-688c97acc233649f'
```

### invisible-focus-6e77311fa81fecd6
AX: `button` / Chỉ đường: Nhà hát lớn. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-6e77311fa81fecd6`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8181/index.html' '--app' 'activities' '--lang' 'vi' '--state' 'tab-1' '--check' 'invisible-focus-6e77311fa81fecd6' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-6e77311fa81fecd6'
```

### invisible-focus-70deae12a50b9e3e
AX: `button` / Directions: Opera House Square. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-70deae12a50b9e3e`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8182/index.html' '--app' 'activities' '--lang' 'en' '--state' 'tab-1' '--check' 'invisible-focus-70deae12a50b9e3e' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-70deae12a50b9e3e'
```

### invisible-focus-799aec88ad273ae5
AX: `button` / Chỉ đường: Cầu Bính. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-799aec88ad273ae5`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8181/index.html' '--app' 'activities' '--lang' 'vi' '--state' 'tab-1' '--check' 'invisible-focus-799aec88ad273ae5' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-799aec88ad273ae5'
```

### invisible-focus-7a4ec17ed9a1902d
AX: `button` / Chỉ đường: Bến sông Cấm. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-7a4ec17ed9a1902d`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8182/index.html' '--app' 'activities' '--lang' 'vi' '--state' 'tab-1' '--check' 'invisible-focus-7a4ec17ed9a1902d' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-7a4ec17ed9a1902d'
```

### invisible-focus-7e15d93707e48d76
AX: `button` / Directions: Riverside market. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-7e15d93707e48d76`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8181/index.html' '--app' 'activities' '--lang' 'en' '--state' 'tab-1' '--check' 'invisible-focus-7e15d93707e48d76' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-7e15d93707e48d76'
```

### invisible-focus-87ce7fcb53dc20cc
AX: `button` / Directions: Xiangqi · flower garden. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-87ce7fcb53dc20cc`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8182/index.html' '--app' 'activities' '--lang' 'en' '--state' 'tab-0' '--check' 'invisible-focus-87ce7fcb53dc20cc' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-87ce7fcb53dc20cc'
```

### invisible-focus-8b49839ab2be81b0
AX: `tab` / Tất cả. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-8b49839ab2be81b0`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8181/index.html' '--app' 'messages' '--lang' 'vi' '--state' 'tab-0' '--check' 'invisible-focus-8b49839ab2be81b0' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-8b49839ab2be81b0'
```

### invisible-focus-8e650a59ea2dd8ad
AX: `button` / Chỉ đường: Quảng trường Nhà hát lớn. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-8e650a59ea2dd8ad`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8183/index.html' '--app' 'activities' '--lang' 'vi' '--state' 'tab-1' '--check' 'invisible-focus-8e650a59ea2dd8ad' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-8e650a59ea2dd8ad'
```

### invisible-focus-904e050b2458ab28
AX: `tab` / Friends. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-904e050b2458ab28`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8182/index.html' '--app' 'friends' '--lang' 'en' '--state' 'tab-0' '--check' 'invisible-focus-904e050b2458ab28' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-904e050b2458ab28'
```

### invisible-focus-9dddcc81c0f61fe8
AX: `button` / Lưới bố cục. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-9dddcc81c0f61fe8`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8181/index.html' '--app' 'photo' '--lang' 'vi' '--state' 'initial' '--check' 'invisible-focus-9dddcc81c0f61fe8' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-9dddcc81c0f61fe8'
```

### invisible-focus-a16451262951cb8b
AX: `button` / Về vị trí của tôi. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-a16451262951cb8b`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8182/index.html' '--app' 'maps' '--lang' 'vi' '--state' 'initial' '--check' 'invisible-focus-a16451262951cb8b' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-a16451262951cb8b'
```

### invisible-focus-a273001b526de274
AX: `button` / Directions to Collect flamboyant flowers. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-a273001b526de274`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8181/index.html' '--app' 'quests' '--lang' 'en' '--state' 'tab-1' '--check' 'invisible-focus-a273001b526de274' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-a273001b526de274'
```

### invisible-focus-a511e0b895a30d0b
AX: `button` / Chỉ đường: Bảo tàng Hải Phòng. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-a511e0b895a30d0b`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8183/index.html' '--app' 'activities' '--lang' 'vi' '--state' 'tab-1' '--check' 'invisible-focus-a511e0b895a30d0b' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-a511e0b895a30d0b'
```

### invisible-focus-a7d689bd07f9f733
AX: `tab` / Gifts. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-a7d689bd07f9f733`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8182/index.html' '--app' 'messages' '--lang' 'en' '--state' 'tab-3' '--check' 'invisible-focus-a7d689bd07f9f733' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-a7d689bd07f9f733'
```

### invisible-focus-a8048747846dc62d
AX: `button` / Directions: Tam Bạc Lake · Phố Nguyễn Đức Cảnh · 10. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-a8048747846dc62d`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8182/index.html' '--app' 'activities' '--lang' 'en' '--state' 'tab-1' '--check' 'invisible-focus-a8048747846dc62d' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-a8048747846dc62d'
```

### invisible-focus-a8148cfec46fcda7
AX: `tab` / Bạn bè. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-a8148cfec46fcda7`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8181/index.html' '--app' 'friends' '--lang' 'vi' '--state' 'tab-0' '--check' 'invisible-focus-a8148cfec46fcda7' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-a8148cfec46fcda7'
```

### invisible-focus-aa9457a9f93518ac
AX: `button` / Chỉ đường: Vườn hoa Nguyễn Bỉnh Khiêm · bãi 1. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-aa9457a9f93518ac`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8182/index.html' '--app' 'activities' '--lang' 'vi' '--state' 'tab-1' '--check' 'invisible-focus-aa9457a9f93518ac' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-aa9457a9f93518ac'
```

### invisible-focus-ab0544a4c358a225
AX: `tab` / Gợi ý. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-ab0544a4c358a225`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8182/index.html' '--app' 'friends' '--lang' 'vi' '--state' 'tab-2' '--check' 'invisible-focus-ab0544a4c358a225' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-ab0544a4c358a225'
```

### invisible-focus-ad1e10c386f8d934
AX: `button` / Directions: Shuttlecock · flower garden. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-ad1e10c386f8d934`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8181/index.html' '--app' 'activities' '--lang' 'en' '--state' 'tab-0' '--check' 'invisible-focus-ad1e10c386f8d934' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-ad1e10c386f8d934'
```

### invisible-focus-b85196b0bb24d272
AX: `button` / Về vị trí của tôi. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-b85196b0bb24d272`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8183/index.html' '--app' 'maps' '--lang' 'en' '--state' 'initial' '--check' 'invisible-focus-b85196b0bb24d272' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-b85196b0bb24d272'
```

### invisible-focus-bd1a87ad199a646e
AX: `button` / Directions: Tam Bạc Lake · Phố Nguyễn Đức Cảnh · 9. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-bd1a87ad199a646e`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8182/index.html' '--app' 'activities' '--lang' 'en' '--state' 'tab-1' '--check' 'invisible-focus-bd1a87ad199a646e' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-bd1a87ad199a646e'
```

### invisible-focus-bd669df2882fddf9
AX: `tab` / All. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-bd669df2882fddf9`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8183/index.html' '--app' 'messages' '--lang' 'en' '--state' 'tab-0' '--check' 'invisible-focus-bd669df2882fddf9' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-bd669df2882fddf9'
```

### invisible-focus-bd847e99179bbe67
AX: `radio` / City time. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-bd847e99179bbe67`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8181/index.html' '--app' 'settings' '--lang' 'en' '--state' 'initial' '--check' 'invisible-focus-bd847e99179bbe67' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-bd847e99179bbe67'
```

### invisible-focus-bf922bb3e12e1962
AX: `tab` / Friends. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-bf922bb3e12e1962`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8183/index.html' '--app' 'messages' '--lang' 'en' '--state' 'tab-1' '--check' 'invisible-focus-bf922bb3e12e1962' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-bf922bb3e12e1962'
```

### invisible-focus-c494babee7badbca
AX: `button` / Directions: Flamboyant flowers in the garden. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-c494babee7badbca`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8181/index.html' '--app' 'activities' '--lang' 'en' '--state' 'tab-1' '--check' 'invisible-focus-c494babee7badbca' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-c494babee7badbca'
```

### invisible-focus-c779d29b9357cee0
AX: `button` / Directions: Lê Chân statue. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-c779d29b9357cee0`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8183/index.html' '--app' 'activities' '--lang' 'en' '--state' 'tab-1' '--check' 'invisible-focus-c779d29b9357cee0' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-c779d29b9357cee0'
```

### invisible-focus-c8199d2e91ec4bf7
AX: `radio` / Natural. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-c8199d2e91ec4bf7`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8181/index.html' '--app' 'photo' '--lang' 'en' '--state' 'initial' '--check' 'invisible-focus-c8199d2e91ec4bf7' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-c8199d2e91ec4bf7'
```

### invisible-focus-cde3887cd833ed44
AX: `tab` / People met. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-cde3887cd833ed44`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8183/index.html' '--app' 'friends' '--lang' 'en' '--state' 'tab-1' '--check' 'invisible-focus-cde3887cd833ed44' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-cde3887cd833ed44'
```

### invisible-focus-ce89b378fd452039
AX: `tab` / Người đã gặp. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-ce89b378fd452039`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8182/index.html' '--app' 'friends' '--lang' 'vi' '--state' 'tab-1' '--check' 'invisible-focus-ce89b378fd452039' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-ce89b378fd452039'
```

### invisible-focus-ceaa326d97748f37
AX: `button` / The Opera House · To visit. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-ceaa326d97748f37`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8181/index.html' '--app' 'tour-stamps' '--lang' 'en' '--state' 'initial' '--check' 'invisible-focus-ceaa326d97748f37' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-ceaa326d97748f37'
```

### invisible-focus-d41d29ce339c43ae
AX: `button` / Chỉ đường: Bưu điện thành phố. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-d41d29ce339c43ae`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8183/index.html' '--app' 'activities' '--lang' 'vi' '--state' 'tab-1' '--check' 'invisible-focus-d41d29ce339c43ae' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-d41d29ce339c43ae'
```

### invisible-focus-d47550b5de9213ab
AX: `button` / Directions: Hoàng Văn Thụ Bridge. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-d47550b5de9213ab`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8183/index.html' '--app' 'activities' '--lang' 'en' '--state' 'tab-1' '--check' 'invisible-focus-d47550b5de9213ab' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-d47550b5de9213ab'
```

### invisible-focus-d75c2a7b0edb0278
AX: `button` / Chỉ đường: Hoa phượng vườn hoa. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-d75c2a7b0edb0278`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8182/index.html' '--app' 'activities' '--lang' 'vi' '--state' 'tab-1' '--check' 'invisible-focus-d75c2a7b0edb0278' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-d75c2a7b0edb0278'
```

### invisible-focus-da12ea692f86312d
AX: `button` / Chỉ đường: Vườn hoa An Biên. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-da12ea692f86312d`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8183/index.html' '--app' 'activities' '--lang' 'vi' '--state' 'tab-1' '--check' 'invisible-focus-da12ea692f86312d' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-da12ea692f86312d'
```

### invisible-focus-dac7773c6ee0a140
AX: `button` / Directions: City Post Office. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-dac7773c6ee0a140`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8182/index.html' '--app' 'activities' '--lang' 'en' '--state' 'tab-1' '--check' 'invisible-focus-dac7773c6ee0a140' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-dac7773c6ee0a140'
```

### invisible-focus-e6b0b1a9055ee8cd
AX: `button` / Composition grid. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-e6b0b1a9055ee8cd`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8183/index.html' '--app' 'photo' '--lang' 'en' '--state' 'initial' '--check' 'invisible-focus-e6b0b1a9055ee8cd' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-e6b0b1a9055ee8cd'
```

### invisible-focus-f1fc34e2f964ca99
AX: `button` / Directions: Nguyễn Văn Trỗi Garden. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-f1fc34e2f964ca99`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8181/index.html' '--app' 'activities' '--lang' 'en' '--state' 'tab-1' '--check' 'invisible-focus-f1fc34e2f964ca99' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-f1fc34e2f964ca99'
```

### invisible-focus-f473908e75dff56f
AX: `button` / Chỉ đường: Chợ ven sông. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-f473908e75dff56f`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8182/index.html' '--app' 'activities' '--lang' 'vi' '--state' 'tab-1' '--check' 'invisible-focus-f473908e75dff56f' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-f473908e75dff56f'
```

### invisible-focus-f6f720b70b41bcb7
AX: `button` / Directions: Tam Bạc at night. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-f6f720b70b41bcb7`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8183/index.html' '--app' 'activities' '--lang' 'en' '--state' 'tab-1' '--check' 'invisible-focus-f6f720b70b41bcb7' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-f6f720b70b41bcb7'
```

### invisible-focus-f77adc8011dbe404
AX: `button` / Directions: Nguyễn Du Garden · field 2. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-f77adc8011dbe404`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8181/index.html' '--app' 'activities' '--lang' 'en' '--state' 'tab-1' '--check' 'invisible-focus-f77adc8011dbe404' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-f77adc8011dbe404'
```

### invisible-focus-fb875a4a8febf2eb
AX: `button` / Nhà hát lớn · Chưa ghé. Evidence and independent replay: `audit/audit.json`; fresh CLI output: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-fb875a4a8febf2eb`.

```sh
timeout 1800s node 'tools/qa/a11y_focus.mjs' '--url' 'http://127.0.0.1:8182/index.html' '--app' 'tour-stamps' '--lang' 'vi' '--state' 'initial' '--check' 'invisible-focus-fb875a4a8febf2eb' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/audit/repro/invisible-focus-fb875a4a8febf2eb'
```

## Review candidates

| Initial candidate | State | Final disposition |
|---|---|---|
| focus-trap-918e5f22d526a5b4 | messages/vi/tab-1 | Dropped: completed full-state keyboard cycles and fresh explicit CLI check contain no trap; raw check artifacts below |
| focus-trap-1f76222a4e421c4b | messages/vi/tab-2 | Dropped: completed full-state keyboard cycles and fresh explicit CLI check contain no trap; raw check artifacts below |
| invisible-focus-1a42594ce21f15e8 | activities/vi/tab-1 | CONFIRMED; complete fresh CLI exits 1, command above |
| invisible-focus-2ce4cb227bdc822e | activities/vi/tab-1 | CONFIRMED; complete fresh CLI exits 1, command above |

Old candidate `focus-trap-918e5f22d526a5b4`: `dropped`. A strict request for an absent ID intentionally exits 2 (`strict-reproducer-missing`); the underlying state is COMPLETE with no focus-trap finding. This is negative evidence for dropping the candidate, not a passing strict reproducer.

```sh
timeout 1800s node tools/qa/a11y_focus.mjs '--url' 'http://127.0.0.1:8184/index.html' '--app' 'messages' '--lang' 'vi' '--state' 'tab-1' '--check' 'focus-trap-918e5f22d526a5b4' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/review-candidates/focus-trap-918e5f22d526a5b4'
```
Artifact: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/review-candidates/focus-trap-918e5f22d526a5b4`.

Old candidate `focus-trap-1f76222a4e421c4b`: `dropped`. A strict request for an absent ID intentionally exits 2 (`strict-reproducer-missing`); the underlying state is COMPLETE with no focus-trap finding. This is negative evidence for dropping the candidate, not a passing strict reproducer.

```sh
timeout 1800s node tools/qa/a11y_focus.mjs '--url' 'http://127.0.0.1:8185/index.html' '--app' 'messages' '--lang' 'vi' '--state' 'tab-2' '--check' 'focus-trap-1f76222a4e421c4b' '--out' '/Users/macstudio/hp-world-work/jobs-out/NYCbF/review-candidates/focus-trap-1f76222a4e421c4b'
```
Artifact: `/Users/macstudio/hp-world-work/jobs-out/NYCbF/review-candidates/focus-trap-1f76222a4e421c4b`.

Within the full sweep internal replay: dropped observations `1`; unconfirmed observations `0`. Fresh CLI dispositions and the two dropped review candidates are separate, as listed above. Full original evidence and checker status remain in audit.json.

## Remaining coverage and limits

The four Map records are two enabled labels in each language, covered by map2Sheet/map2SheetHandle after scroll compensation and fresh geometry. Their y positions are 414 and 567 inside the 720-pixel viewport; these are not the earlier negative-y header measurements. The three Settings records cover the two language scans and one internal replay. The production document capture handler in js/phone/registry.js:168 handles Escape before the key-binding cancellation listener in js/phone/settings4.js:123, returning to Home while later controls remain unvisited.
These are neither online-only entries nor unavailable world/audio dependencies, so hidden-solo would be a false exclusion. Original spec item 4 requires blocked/unmeasurable focus to remain unresolved. Resolving the application behavior would require a follow-up outside the authorized scanner/test/report scope. A2 therefore remains FAIL despite finishing the queue within the deadline.

| App / lang / state | Code | Control | Reason |
|---|---|---|---|
| maps/vi/initial | focus-unmeasurable | #map2Labels > button:nth-of-type(2) | offscreen, clipped or blocked (paint boxes); fresh rect={'x': 1009, 'y': 414, 'width': 44, 'height': 44}; blocker=BUTTON#map2SheetHandle. Raw hit/paint evidence in audit.json. |
| maps/vi/initial | focus-unmeasurable | #map2Labels > button:nth-of-type(3) | offscreen, clipped or blocked (paint boxes); fresh rect={'x': 895, 'y': 567, 'width': 44, 'height': 44}; blocker=DIV#map2Sheet. Raw hit/paint evidence in audit.json. |
| settings/vi/initial | keyboard-state-exit | — | Escape leaves Settings during key-binding cancellation; later controls remain unvisited. Full keyboard trace and unvisited selectors retained in audit.json. |
| maps/en/initial | focus-unmeasurable | #map2Labels > button:nth-of-type(2) | offscreen, clipped or blocked (paint boxes); fresh rect={'x': 1009, 'y': 414, 'width': 44, 'height': 44}; blocker=BUTTON#map2SheetHandle. Raw hit/paint evidence in audit.json. |
| maps/en/initial | focus-unmeasurable | #map2Labels > button:nth-of-type(3) | offscreen, clipped or blocked (paint boxes); fresh rect={'x': 895, 'y': 567, 'width': 44, 'height': 44}; blocker=DIV#map2Sheet. Raw hit/paint evidence in audit.json. |
| settings/en/initial | keyboard-state-exit | — | Escape leaves Settings during key-binding cancellation; later controls remain unvisited. Full keyboard trace and unvisited selectors retained in audit.json. |
| settings/en/initial | keyboard-state-exit | — | Escape leaves Settings during key-binding cancellation; later controls remain unvisited. Full keyboard trace and unvisited selectors retained in audit.json. |

Real blockers are not relabelled hidden-solo. Only production online/solo exclusions or demonstrated unavailable dependencies receive an explained exclusion. This report does not certify physical devices, online account data, transactional actions, GPU performance or other viewport sizes. Earlier diagnostic runs remain separate and do not replace final acceptance.

## Base/env and contract checks

Every selected failure is matched by name, source location, error code, message, operator and assertion data against a detached checkout of the exact pinned base. Only checkout prefixes are normalized. `base-comparison.json` records all 15 matches. The paired base v2 run also retained an extra NX07 negative-case failure and earlier GPU lease timeouts; those are not failures in the final selected run.
Final selected base/env failures: E10: 1; NX87: 5; I1e: 1; NX07: 2; NX75: 4; Pages dry-run/source gates: 2. The final selected NXJc/NXJcc checks passed after acquiring their normal shared GPU lease; this is not a GPU or performance certificate. Base/env failures do not cause this NO-GO. No global locks were removed. Only already-failed owned I1e interval-fixture descendants were reaped; cleanup logs retain parent/PID records.
The source allowlist contains only tools/qa/a11y_focus.mjs, tests/a11y/nx134_focus.test.mjs, tests/a11y/fixtures/nx134/** and docs/NX134_REPORT.md. Requires validates 16 dispatch exports against the pinned base; Provides validates auditPhoneFocus. Changed-file brand and scope checks use the unchanged checker. No world/render edit: diag is not applicable.
artifact-invariants.json verifies all 75 unique replay IDs and their exact scanner hash. listener-cleanup.json verifies that the full audit and replay listeners (8177, 8181–8185) were released. The temporary pinned-base checkout was removed after its clean status and regression evidence were saved.

## Append-ready lesson

NX134: Browser focus can scroll overflow:hidden ancestors as well as the intended phone container. Restore the clipped shell, align the real scroller and read a fresh rect before hit testing. Pointer-events:none does not prove a control is visually hidden, and a zero-opacity pseudo-element does not paint an occlusion. Keep genuine covers unresolved. Share stable blurred baselines, recapture moving frames, and keep 3D motion separate from normal UI focus styles. Key-capture widgets need their real cancellation path before continuing traversal. A state deadline must cancel its old owner before recovery, and the queue must retain every failed or unscanned state.

STATUS: NO-GO: A2 PARTIAL/exit 2: 7 unresolved coverage records; 1 finding lacks a complete exit-1 fresh CLI replay
