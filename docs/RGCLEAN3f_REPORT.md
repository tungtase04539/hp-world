# RGCLEAN3f — hospital uppercase lettering

The hospital title now comes from a paired, registered content table. The final ink uses `uiUpper(contentText(...))` and `drawUiText`; `uiPlain` is used only by the existing measurement loop. The physical sign remains **BỆNH VIỆN HỮU NGHỊ VIỆT TIỆP** in Vietnamese and English sessions. Font fitting, border/cross painting, geometry, material caches and emissive-map identities match the independent dispatch source.

## Revision and admission

- Worktree: `/Users/macstudio/hp-world-work/macq/wt/RGCLEAN3f`; branch `mac/RGCLEAN3f`.
- Evidence directory (`E`): `/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3f`.
- Dispatch BASE: `c189e81ceb28a6e4f6498526b72524ed6d7530d2`; the stale local `noibo` ref was never used.
- Historical source anchor: `3ffc31524afddd9e4c6c9794f22722c3879ac5a1`; hospital source is byte-identical to dispatch at that anchor.
- Code and new regression: `cbb0627d85ad5adeca7640528d23889acc1ecd10`.
- Permitted census declaration: `39a038401c8e26130cbc46dc427c9ab88b2f3c61`.
- The final local report commit and clean status are recorded after commit in `E/final-state.json`; this report does not attempt to contain its own commit hash.

All required exports, default flag lines, sampler schema and `Captain Hai` pairing passed admission (`preflight.command.json`, exit 0; `preflight.json`). The RGCLEAN3a merge `a5ae80c2c46e0183054456b7cfeb8980614c297b` is an actual BASE ancestor. The following is a generated Git-ancestry receipt, not a copied orchestrator event:

```text
NOIBO_MERGED RGCLEAN3a a5ae80c2c46e0183054456b7cfeb8980614c297b ancestor of c189e81ceb28a6e4f6498526b72524ed6d7530d2
```

CLAUDE.md, relevant KNOWLEDGE.md, the attached TXP1 TEXT_RULE and the task inputs were read. The rejected RF trial was reference only. There were no installs, fetches, agents, pushes, deployments, server restarts, credential reads or unrelated process cleanup.

## Registered copy and exact span map

| Field | Value |
|---|---|
| Owner | `js/lm/bvviettiep.js` |
| Dispatch occurrence | `118:309`, `[10066,10070)`, expression `text`, occurrence **1** |
| Reason | `Unsupported call in text flow` |
| Diagnostic fingerprint | `b649628e0a5ec84cfd1445c7cfecdfa6f33e4005b860a439944ef6cd537f36ab` |
| Candidate mint | `123:16`, offset `10137`: `uiUpper(contentText(HOSPITAL_LABELS, 'title', 'vi'))` |
| Candidate ink | `123:315`, offset `10436`: `drawUiText(g,text,...)` |
| Table / key | `content/v2/ui/hospital_labels.json` / `title` |
| VI | `Bệnh viện Hữu nghị Việt Tiệp` |
| EN | `Viet Tiep Friendship Hospital` |
| Render language | Fixed `vi` in both sessions, as required for this physical sign |
| Registration | JSON import, then `contentTable(HOSPITAL_COPY, 'content/v2/ui/hospital_labels.json')` |

Both strings are nonblank and have equal placeholder sets. English is registered translation data. No free uppercase Vietnamese literal was introduced in JS. `E/registered-list.json` contains the full registration record; the diagnostic fingerprint above is distinct from the unchanged JS i18n inventory fingerprints.

## Complete release-plan multisets

The unchanged `planBuild`, `checkContent`, `releaseText` and real shipped/public-place provider were used. Full raw error arrays and full expression/reason/span/occurrence rows were frozen from BASE before the edit, then compared as sorted **multisets**, retaining duplicates. Candidate errors and located rows equal dispatch minus exactly the single occurrence above: **zero new rows and zero other removals**. Assertions are relative to each dispatch count (`B - 1` and total `T - 1`), with no absolute census assertion and no coordinate stripping. Added, removed, changed and duplicate-row mutation controls fail.

| Project | Plan mode | BASE → candidate source-context / total | Raw full plans |
|---|---|---|---|
| phocang | Committed defaults | 37 → 36 / 37 → 36 | `dispatch-phocang.json`, `candidate-phocang.json` |
| haiphong3d | Committed defaults | 37 → 36 / 37 → 36 | `dispatch-haiphong3d.json`, `candidate-haiphong3d.json` |
| phocang | E-only RELEASE | 37 → 36 / 37 → 36 | `base-release-phocang.json`, `candidate-release-phocang.json` |
| haiphong3d | E-only RELEASE | 37 → 36 / 37 → 36 | `base-release-haiphong3d.json`, `candidate-release-haiphong3d.json` |

Every raw plan is under `E`; `verification.json` records all four exact comparisons and the retained facade rows. Four facade occurrences remain, including **1207:26 twice**. Siblings retain dispatch state and earlier cleared rows stay clear. The new table is shipped by the unchanged manifest. `plan-source-equivalence.json` proves that the later census/report-only changes affect no shipped plan source.

Candidate export defaults remain NQ/SCHOOLS/v2 **OFF**, sync **OFF**. E-only release commits are BASE `3ba0f63579effd812b47b02dc97ef7766cb64aaa` and candidate `2f1b37a105e511fe49285794d283838d08e4d990`: NQ/SCHOOLS/v2 **ON**, sync **OFF**; V2DEF pin unchanged. Rehearsal commits are outside the job branch.

### Raw plan hashes and complete dispatch row ledger

| Raw plan | SHA-256 |
|---|---|
| `dispatch-phocang.json` | `70caa4f6ba6cf8d75040db643b1eefc0d2e2055da1a4dc9df8ba17744fe931eb` |
| `candidate-phocang.json` | `319698d3656b43ad805a1c4532f6b1b1676488f13bc1f72c637bbd398fbef850` |
| `dispatch-haiphong3d.json` | `db2b9f6fbec11ab2f11f7f6d8ae1c12ec86a8b7f3229721d282c01fb1a159dab` |
| `candidate-haiphong3d.json` | `63c0f7138dc6f10284e60df2b660c70e9c452207c8c05b77afea14cddc435b4d` |
| `base-release-phocang.json` | `f5d6a362d2207a6fb6434302f3614fec4d18d23add91e43123a7be709cf6fe25` |
| `candidate-release-phocang.json` | `fb012c89a6d186221f8361574e72ea90e9f35e7c9be1f00f2e72572b13d8faa7` |
| `base-release-haiphong3d.json` | `ccf7a68ba7e4fea9ece4c821e6757f84b92be849d188b356270ede46369ef59d` |
| `candidate-release-haiphong3d.json` | `574fd26d64b7a0dac8e17a3a9f6f45c481b0c912c914c03fa95afee32e72a316` |

All four BASE plans have this exact ledger. All four candidate plans retain every listed row except the one marked owned; retained coordinates and duplicate occurrences are unchanged.

| # | Dispatch owner:line:column | Span | Expression | Reason | Occurrence | Candidate |
|---|---|---|---|---|---|---|
| 1 | `js/cellsink.js:163:128` | `[9696,9700)` | this | Unresolved signage callee binding | 1 | retained exactly |
| 2 | `js/cellsink.js:163:134` | `[9702,9703)` | s | Unresolved signage callee binding | 1 | retained exactly |
| 3 | `js/cellsink.js:163:137` | `[9705,9709)` | ...a | Unresolved signage callee binding | 1 | retained exactly |
| 4 | `js/cellsink.js:164:57` | `[9771,9775)` | this | Unresolved signage callee binding | 2 | retained exactly |
| 5 | `js/cellsink.js:164:63` | `[9777,9797)` | guardText(s0, stats) | Unresolved signage callee binding | 1 | retained exactly |
| 6 | `js/cellsink.js:164:85` | `[9799,9803)` | ...a | Unresolved signage callee binding | 2 | retained exactly |
| 7 | `js/facade_atlas.js:417:16` | `[26316,26319)` | L.t | Unresolved member t | 1 | retained exactly |
| 8 | `js/facade_atlas.js:417:64` | `[26364,26367)` | L.t | Unresolved member t | 2 | retained exactly |
| 9 | `js/facade_atlas.js:1207:26` | `[86767,86847)` | L.map((ch, i) => ({ t: ch, size: sz, y: 0.07 + ((i + 0.5) * 0.86) / L.length })) | Unresolved member t | 1 | retained exactly |
| 10 | `js/facade_atlas.js:1207:26` | `[86767,86847)` | L.map((ch, i) => ({ t: ch, size: sz, y: 0.07 + ((i + 0.5) * 0.86) / L.length })) | Unresolved member t | 2 | retained exactly |
| 11 | `js/interior/special/chosat.js:118:151` | `[6795,6808)` | [p.x,1.5,p.z] | Non-string sign input | 1 | retained exactly |
| 12 | `js/interior/special/kit.js:80:42` | `[6804,6808)` | line | Unresolved binding line | 1 | retained exactly |
| 13 | `js/interior/special/nhahat.js:45:88` | `[3175,3233)` | [x,.45+i*c.seating.rake,c.seating.z0+i*c.seating.rowPitch] | Non-string sign input | 1 | retained exactly |
| 14 | `js/interior/special/nhahat.js:84:37` | `[7978,8012)` | left?[.24,p[1],mid]:[mid,p[1],.24] | Branch-dependent sign text | 1 | retained exactly |
| 15 | `js/interior/special/nhahat.js:84:72` | `[8013,8026)` | [u1-u0,y1-y0] | Non-string sign input | 1 | retained exactly |
| 16 | `js/interior/special/nhahat.js:84:86` | `[8027,8042)` | left?{ry:90}:{} | Branch-dependent sign text | 1 | retained exactly |
| 17 | `js/interior/special/nhahat.js:84:102` | `[8043,8098)` | {bg:id.endsWith('2')?'fb.teal':'fb.velvet',ink:'paper'} | Non-string sign input | 1 | retained exactly |
| 18 | `js/jobs4/port/pilot.js:215:82` | `[15299,15315)` | String(b.number) | Unresolved scalar conversion | 1 | retained exactly |
| 19 | `js/jobs4/port/pilot.js:289:84` | `[22303,22304)` | s | Unresolved scalar conversion | 1 | retained exactly |
| 20 | `js/jobs4/port/pilot_props.js:223:163` | `[16930,16966)` | p.number===null?'N':String(p.number) | Branch-dependent sign text | 1 | retained exactly |
| 21 | `js/jobs4/port/pilot_props.js:223:244` | `[17011,17047)` | p.number===null?'N':String(p.number) | Branch-dependent sign text | 2 | retained exactly |
| 22 | `js/jobs4/transport/route_sheet.js:42:247` | `[4600,4613)` | String(i + 1) | Unresolved scalar conversion | 1 | retained exactly |
| 23 | `js/life2.js:52:295` | `[4913,4931)` | String(spot.count) | Unresolved scalar conversion | 1 | retained exactly |
| 24 | `js/lm/buudien.js:93:52` | `[6485,6487)` | ch | Unresolved binding ch | 1 | retained exactly |
| 25 | `js/lm/buudien.js:94:41` | `[6536,6538)` | ch | Unresolved binding ch | 2 | retained exactly |
| 26 | `js/lm/bvviettiep.js:118:309` | `[10066,10070)` | text | Unsupported call in text flow | 1 | removed (owned) |
| 27 | `js/lm/general_compound.js:158:69` | `[9033,9039)` | p.text | Unresolved member text | 1 | retained exactly |
| 28 | `js/lm/rap78.js:74:34` | `[4348,4355)` | options | Non-string sign input | 1 | retained exactly |
| 29 | `js/lm/rap78.js:76:40` | `[4436,4477)` | { ...options, bg: '#000000', border: '' } | Computed/spread/method object flow | 1 | retained exactly |
| 30 | `js/lm/rap78.js:89:46` | `[5074,5075)` | k | Non-string sign input | 1 | retained exactly |
| 31 | `js/lm/school_kit.js:175:23` | `[9429,9442)` | options.title | Unresolved member title | 1 | retained exactly |
| 32 | `js/lm/school_kit.js:175:38` | `[9444,9549)` | { sub: options.subtitle, w: 2048, h: 256, bg: '#28457d', fg: '#fff0cf', serif: false, border: '#e8d29e' } | Non-string sign input | 1 | retained exactly |
| 33 | `js/lm/ubnd.js:204:37` | `[12524,12617)` | { sub: signName.en, w: 2048, h: 128, bg: '#e6cd7e', fg: '#584e38', border: '', serif: false } | Non-string sign input | 1 | retained exactly |
| 34 | `js/ui/tour-postcard.js:71:164` | `[6886,6899)` | String(total) | Unresolved scalar conversion | 1 | retained exactly |
| 35 | `js/ui/tour-postcard.js:83:13` | `[8032,8038)` | draw() | Unresolved scalar conversion | 1 | retained exactly |
| 36 | `js/v2/street_events.js:119:60` | `[8097,8112)` | String(p.count) | Unresolved scalar conversion | 1 | retained exactly |
| 37 | `js/v2/street_events.js:190:29` | `[13286,13446)` | active.filter(e => e.position).map(e => ({ x:e.position.x, z:e.position.z, kind:e.position.kind, id:e.id, icon:e.icon, labelRef:eventLabelRef(ctx.tables, e) })) | Unresolved scalar conversion | 1 | retained exactly |

## Regression, render parity and legacy behavior

The new `tests/pages/rgclean3f_slice.test.mjs` self-loads the register as its first statement and uses dynamic repo imports. It passes **8/8** both plain and with the register preload. The same test against BASE source, with the real paired table present, is **RED: 6 pass / 2 source-assertion failures**, rather than a missing-module/loader failure (`regression-base-overlay-red.log`). Restoring each old upper expression, direct sink, raw measurement or unregistered table fails the whole-source gate.

Actual T1 and T3 processes each pass **8/8**, using complete independent BASE/candidate captures in direct-module and register/VM execution, both VI/EN sessions. Full arrays were compared before hashing: paint/style/coordinates, all fitting iterations, all builder buffers and metadata, day/night material and cache identities, emissive-map sharing and RNG draws. Each capture has **209 paint operations / 56 RNG draws**, identical between languages. T1 buffer hash is `ec88713b3754ad97f81d9e70833b38c1b5da660a3b9b2681cf4e6a2047c32412`; T3 is `2c70b02b467024483f38974131a767c86a3ba48d95ebe7332194e8bb0b217c27`. Evidence: `regression-real-T1.log`, `regression-real-T3.log`, `tier1/`, `tier3/`.

The unchanged NX126 passes **5/5** both direct/plain and preloaded, including its existing headless worker smoke. Unchanged upstream legacy/empty-slot/API tests pass **12/12** in each actual tier; V2DEF pin tests pass **5/5**. Named/default `build` and `suppress` signatures and default-object keys remain identical. Frozen fixtures remain unchanged. No new public API, traffic or performance behavior was added. Activities tabs, Board API v1 and fishing/kite split are untouched; TRJAM is N/A.

The required three-file regression command uses the register, concurrency 1 and a 900 s supervisor. Its only failure is the pre-existing A10 native geometry-helper hash assertion: exact actual/expected match on clean BASE (`a10-comparison.json`). Hospital NX126 and the new test are green. The extra NX142 ledger assertions also match BASE exactly (`extra-pins-comparison.json`).

## Brand, i18n and immutable pins

Required `ci_brand_grep.mjs --json` exits **0**; direct `scanBrandText` of changed JS and `scanContentJson` of every new/changed/registered table report zero hits. Required `check_i18n_js.mjs --ci --json` and `check_i18n_content.mjs --ci --json` each exit **0** on BASE and candidate. JS findings are **9050 → 9050**: no added/removed fingerprints and no owner-count delta; hospital owner remains zero. Content fingerprints also have no delta. Unregistered, missing-English, blank-English and unequal-placeholder mutation controls reject. See `i18n-delta.json`, `verification.json` and corresponding command/log pairs.

All five RGCLEAN-assets SHA256SUMS entries pass; snapshot/pin/tree and exactly **2798** entries are verified. Asset pin `0120be106238e95d8db230ce960061a1defa15ec`, tree `c0a9e2c3996cea54c5028dd92120e601f9fa451e`; attached Git alternates were used. Audio is unattached and unused; no pin was changed. The **45** protected checker/UI/manifest/flag/fixture paths and **57** baseline/pin/allow paths are byte-identical to BASE (`protected-base.json`, `verification.json`, `all-baselines-pins.json`). All changed-source pin consumers found by source-reference search are checked; no stale source pin was masked or rebaselined.

## Selector and case replays

The required original selection was **683/1822, full=no**. The allowed census registry addition required a supplemental per-file selection of **73/1822**; the stable final union is **696/1822, full=false**, including exactly 13 additional files. One existing Darwin-quarantined watchdog file was excluded by the unmodified selector in both runs, explicitly as base/env; the union has 695 runnable files. No full suite was run and no selector coverage was deliberately dropped.

Both run invocations used the attached primer, `--no-cache --concurrency 2 --test-timeout 180000`, and **5400 s** outer timeouts (the host-required minimum of 90 minutes). The original used pinned `--base c189e81ceb28a6e4f6498526b72524ed6d7530d2`; the supplement used `--files-from E/census-change.txt`. Both waited the prescribed 20 minutes for a host slot, then the selector failed open as designed. Queue waiting is not an acceptance gap.

Original run: `2026-11-14T19:26:23.486Z` → `2026-11-14T20:56:23.568Z`, exit **124**. Supplemental run: `2026-11-14T19:50:27.893Z` → `2026-11-14T20:39:52.533Z`, exit **1**. Literal terminal output:

```text
[main run produced no terminal TEST_SELECT line before its supervisor timeout]
TEST_SELECT pass=961 fail=64 files=72 ms=1761959 skip=18
```

The bracketed main-run notice is this report's annotation, not selector output. The literal final preview line is:

```text
TEST_SELECT_INFO base=c189e81ceb28a6e4f6498526b72524ed6d7530d2 changed=5 selected=696/1822 full=no graph_ms=1787 parsed=5247 reparsed=5247
```

The main run completed root+net (174 files), v2 (174), pages (20) and other (73), then started the server group of 241 files. It exceeded its 5400 s supervisor during that group. The completed groups recorded 5757 pass, 78 fail, 1 cancelled, 22 skipped and 1 TODO. All eight new hospital cases passed inside this run. The main terminal summary is incomplete; this timeout is an explicit acceptance failure, not a base/env waiver.

The original main Node argv and explicit interruption boundary identify 130 completed server files, two interrupted files (NX111/NX112), and 109 files not yet started. Bounded direct Node continuations use the unmodified selector's exact server mode/concurrency and only those already-selected files. Both interrupted files pass **9/9 on BASE and candidate**. All remaining **109 files** complete: **1171 pass / 3 fail / 3 skip**, no cancellation. The three NX140 fuzzer failures and the three PowerShell/PostgreSQL skips match BASE exactly, with four recorded owned-mkdtemp substitutions for the fuzzer. `selector-recovery-coverage.json` proves the exact sorted union: **all 695 runnable selected files were invoked**, without expanded coverage. This recovers file coverage, not the missing main TEST_SELECT terminal summary or the strict unresolved case evidence.

The supplement completed all 72 runnable files. Existing selector browser tests were run headless as selected; own new gates are Node-only. The unchanged NX126 includes its existing headless worker smoke. `selector-coverage-stable.json` retains the original file list and 13-file delta with reasons; the previews and `*-runs.json` retain exact modes/argv. `selector-postrun-preview.log` contains the complete combined list, final five changed paths and full=false. SELECTOR_FULL_SKIPPED is N/A because no preview requested FULL.

The literal selector quarantine line (base/env) is retained unchanged:

```text
TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs (tools/qa/gfx/xb10_watchdog.mjs đọc /proc (macOS không có) ⇒ không giết con 'node -e while(true) {}' detached; 6 bản làm load Mac 115 lúc 22:50 13/11 (§8e #111), fixed by WDMAC) — base/env, laptop CI chạy lại trên Linux
```

| Replay evidence | Compared cases / result |
|---|---|
| `root-case-comparison.json` | 49/49; four initial payload differences retained. Two GBRc cases recover in the separate complete replay below; both browser-cache payloads remain unresolved. Other root payloads match, including geometry hashes, missing contract declarations and Linux supervisor failures. |
| `census-case-comparison.json` | 40 cases: 32 pass / 8 fail on each revision, exact with explicit census line mapping only. |
| `v2-case-comparison.json` | 44 cases: 35 pass / 9 fail on each, exact. |
| `v2-extra-normalized-case-comparison.json` | 67 cases: 15 pass / 52 fail on each, exact after 84 recorded timing/temp/PID substitutions. Raw nonidentical comparison also retained. |
| `nq13-case-comparison.json` | 20 cases: 19 pass / 1 fail on each, exact. Opaque idle_build imports are already present on BASE. |
| `pages-required-delta-comparison.json` | Every one of four failed cases replayed: three payloads differ only by the exact mandated hospital diagnostic removal; the NX83 cancellation payload is unchanged. Raw comparison is nonidentical and retained; this is an explicit task delta, not a byte-identical base/env waiver. |
| `gbrc-case-comparison.json` | Complete sequential replays: 23/23 pass on BASE and candidate. Initial transient fixed-port 18270 collisions/errors are retained; no shared port was freed. |
| `skipped-case-comparison.json` | 25 cases: 17 pass / 8 skip or TODO on each, exact. |
| `other-skips-case-comparison.json` | 79 cases: 64 pass / 15 skip on each, exact. Missing Python+Pillow and unattached gltfpack gates are unchanged. |
| `server-i1a-case-comparison.json` | 7 cases: 6 pass / 1 fail on each, exact; missing `/work/i1a-restart-XXXXXX` on this Mac. |
| `server-i1e-normalized-case-comparison.json` | 8 cases: 6 pass / 1 fail / 1 skip on each, exact after six recorded replacements of the `/proc/self/task/<PID>/children` PID. PostgreSQL row-lock skip unchanged. Raw comparison retained. |
| `server-interrupted-case-comparison.json` | Both interrupted files, every case: 9/9 pass on BASE and candidate, exact. |
| `server-nx140-case-comparison.json` | Three BASE-identical failures: minimization verification is false in both controls; the clean run hits child-rss-ceiling. Four owned mkdtemp substitutions only; actual/expected/runtime/fault payloads retained. |
| `server-tail-skips-case-comparison.json` | 11 cases: 8 pass / 3 skip on each, exact. PowerShell and disposable PostgreSQL gates unchanged. |
| `a10-comparison.json`, `extra-pins-case-comparison.json` | Required A10 and two NX142 ledger assertion actual/expected payloads match BASE exactly. |

Replays use the attached selector's unchanged `planRuns` loaders/modes/concurrency and per-test 180000 ms limit. Each replay has a <=1200 s outer limit; exact commands, cwd, statuses, payloads and case multiplicities are retained in `*-runs.json`, `*-0.json`, raw logs and `command-ledger.json`. No case is waived merely because a filename is unchanged or because an earlier BASE assertion failed. Only explicitly recorded timing, temporary-root and real PID substitutions are allowed; request IDs, cache keys, cells, geometry, arbitrary coordinates and assertion values are preserved.

The NX140 and later skip candidate comparisons use unmodified complete case objects extracted from the actual 109-file continuation report. The derived `*-runs.json` records clearly identify their source report SHA-256, selected files and unchanged case-payload SHA-256; they are not represented as new executions or edited oracle payloads.

Three approved census declaration locations are mapped explicitly: candidate 68:1→BASE 67:1, 75:1→74:1 and 82:1→81:1. No blanket coordinate stripping is used.

## Water, headless diagnostic and scope

`node tools/waterbfs.mjs` exits **0** under a 300 s supervisor. `node tools/diag.mjs --port 53774 --software --quality lite --server off` exits **0** under a 900 s supervisor, served on an owned ephemeral loopback listener using exact pinned assets. Tier **1**, **SwiftShader software**; hpReady **77965 ms**, Start **84433 ms**, **0 JS errors** and all entity invariants pass (`diag.log`, `diag-server.json`). This is no native-GPU or performance claim. The diagnostic listener closed normally.

Syntax, `git diff --check`, changed-name/stat/untracked and protected hashes are checked in the final audit. Scope is the four WRITE_SET paths plus the single permitted incidental census row below. No manifest, shared text/checker/UI implementation, baseline, flag, asset, audio, generated map/building/herokit data or KNOWLEDGE.md was edited.

## Incidental

`tests/e10_hermetic_census.test.mjs:30`: **one added registry line**, no assertion changes. Before: no entry for the new test. After: a CENSUS_ALLOW declaration naming its required immutable dispatch Git fixture and stating that bounded missing-input reads fail rather than skip. This line is required only because the new test exists, follows the existing RGCLEAN3a declaration and is allowed by the user's **CENSUS INCIDENTAL (13/11)** rule (≤10 lines). Three existing E10 declarations shift by +1 line; the replay comparison maps those explicit spans and preserves raw coordinates.

## Test oracles updated

None. The census addition is registry metadata; no test assertion or frozen oracle was changed.

## Recoveries, gaps and lessons

An initial E-only BASE release-plan wrapper mistakenly had a 30 s outer timeout and exited 124. Its log is retained (`base-release-plans-wrapper-timeout.log`). The complete rerun used the intended 900 s supervisor and exited 0 for both projects; no source change was involved.

**Unresolved browser cache parity:** the initial BASE and candidate T1/T3 replays both fail, but their complete cache/cell payloads differ. T1 completes both loads with cache errors zero and different hit/miss/cell snapshots; T3 times out in post_frames with different snapshots. These are not called identical base/env failures. Both E-only replay worktrees were then hydrated with the same two horizon PNGs from the immutable asset pin (`cache-replay-resources.json`), without changing W assets. The resource-complete T1 retry fails on BASE at `post_frames` (15000 ms), and on candidate at `kits_ready` (150000 ms): different phases, still unproved. There was no second resource-complete T3 retry; the initial actual T3 comparison is retained. No cache payload or worker request ID was normalized away.

**Unresolved NX87 permission-fixture parity:** the supplemental selector fails nested `permission contract: E15FU-FOLLOWUP.md` and `permission contract: XB10h1.md` at 78:51 when the Python supervisor's 1 s `ps` probe times out. The initial BASE replay fails before the mutation loop; that cannot waive these nested cases. The first candidate replay exceeds its 300 s supervisor (exit 124). A final retry uses identical owned `E/tmp` resources and unchanged files on both revisions: BASE completes with 6 pass / 1 pre-mutation failure; candidate exceeds the 590 s inner limit after other fixture failures (SIGTERM/ETIMEDOUT; wrapper exit 1). Its final structured case report never flushes. Exact replay of the two original nested cases is therefore still unproved (`nx87-final-retry-runs.json`, `nx87-final-retry.log`, original selector raw case logs). No assertion/test was weakened.

**Main selector timeout:** the original required run exits 124 at 5400 s, after its normal host-slot wait and during the server group. No terminal main TEST_SELECT line or complete original server summary exists. The bounded continuations described above recover exact file-invocation coverage and classify all their failures/skips. The original aggregate timeout and missing terminal summary remain recorded as an acceptance gap; slot waiting itself is not.

The report deliberately ends NO-GO. A1/A2/A3/A5 and the new scoped regression are green, but A4 strict completion/replay requirements and the provided final GO-report contract are not satisfied. `E/self_review.md` marks those failures explicitly. The completed hospital implementation remains locally committed for review; no unrelated shared helper or baseline was changed to force a GO result.

The only manual cleanup signals were for six exact descendants of this session's failed Linux-only I1e reaper fixtures. Before each SIGTERM the helper verified anchor command/start identity, live PID ancestry and cwd inside W or E. Evidence: `main-v2-cleanup.json`, `base-v2-cleanup.json`, `candidate-v2-cleanup.json`. No process was killed by name, port, command-line search or base SHA; no shared port/temp cleanup or Git prune occurred. Bounded command supervisors additionally enforced their own timeouts. No manual cleanup was attempted for unverified/reparented NX87 descendants.

Lessons are recorded here because this parallel slice expressly keeps KNOWLEDGE.md read-only: preserve complete diagnostic multisets and duplicate occurrences; keep fixed real-world lettering independent of session language; register paired copy rather than adding free uppercase literals; make native browser telemetry differences explicit rather than broad-normalizing them. Cleanup on a shared Mac must prove exact PID ancestry, start identity and cwd before each signal.

## MERGE_ADVICE

Keep this branch out of an acceptance merge until the required selector completes and the two browser-cache cases and the original NX87 nested cases have an equivalent BASE/candidate replay. Review the bounded hospital implementation and its green independent captures separately from these unproved regression outcomes. The owner's Linux merge CI can recheck the documented proven base/env cases; it does not replace the missing required evidence. Do not merge E-only RELEASE rehearsal commits. No push, deploy or release was performed.

STATUS: NO-GO: required browser-cache and NX87 replay parity is unproved; main selector timed out (file coverage recovered)
