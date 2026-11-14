# RGCLEAN3d — LIFE2 fishing-map cluster counts

**NO-GO:** the owned implementation and its regressions pass, but the required primary selector exited 124 at its 90-minute outer limit before the server group finished. Required regression coverage is incomplete. No merge is advised on this evidence.

Dispatch BASE: `c189e81ceb28a6e4f6498526b72524ed6d7530d2`. Historical anchor: `3ffc31524afddd9e4c6c9794f22722c3879ac5a1`. Branch: `mac/RGCLEAN3d`. Code/test commit: `67477e79ba954bebc36afab180f1261ea5a64f04`; incidental census commit: `13a2c96009ee1e792b52f585dce4a4bac16483bb`. All shipped plan inputs are identical between them (`committed-plan-input-parity.json`). Upstream `RGCLEAN3a` merge `a5ae80c2c46e0183054456b7cfeb8980614c297b` is an ancestor; the verified `NOIBO_MERGED RGCLEAN3a` line is in `evidence/upstream.log`.

Evidence root: `/Users/macstudio/hp-world-work/jobs-out/RGCLEAN3d/evidence`. No push, deploy, install, fetch, release, subagent or shared-process signal was used. RF trial/proposed patches were read as rejected reference and were not applied.

## Change and scope

`js/life2.js` imports the existing nametags JSON and named real UiText functions. A visible clustered pin lazily calls `contentTable`, mints the existing `disc` template with `contentText`, formats numeric `spot.count` with `uiFormat`, and draws through `drawUiText`. Empty/unclustered/offscreen/unready/disabled paths do not initialize count text. No top-level registration was added.

The four legacy adapters inject the actual imported functions and actual JSON reference. Every existing assertion line remains byte-identical. No global UiText stub, forged mint, product test switch, copy addition, baseline update or public API change was introduced. The inverse of the two imports and single owned expression restores the complete original LIFE2 source bytes, preserving Activities, Board v1, fishing/kite hold separation, map thresholds, clustering, positions, filtering, cache and RNG code.

WRITE_SET changes: `js/life2.js`, the four listed legacy files, `tests/pages/rgclean3d_slice.test.mjs`, and this report. One permitted incidental census registry entry is listed below. KNOWLEDGE/checkers/ui_text/manifest/flags/assets/audio/generated data/frozen fixtures remain unchanged.

## A1 — complete refusal multisets and release rehearsal

| Project | Dispatch source / total | Candidate source / total | RELEASE source / total |
| --- | --- | --- | --- |
| phocang | 37 / 37 | 36 / 36 | 36 / 36 |
| haiphong3d | 37 / 37 | 36 / 36 | 36 / 36 |

Each full sorted multiset is exactly dispatch minus the single owned occurrence below: zero additions and zero other removals. All sibling rows retain dispatch state; cleared rows stay clear. Four facade occurrences remain, including `1207:26` twice. Counts in the regression derive from the frozen full dispatch arrays, not absolute serial totals. Added, removed, altered, shifted and duplicated row controls all fail.

Raw committed plans: `base-plan-{phocang,haiphong3d}.json`, `candidate-plan-{phocang,haiphong3d}.json`, `release-plan-{phocang,haiphong3d}.json`. Full raw diagnostics, original-expression spans, reasons and duplicate occurrences: `per-row-evidence.json`; comparison: `release-plan-comparison.json`. The source gate for the entire owned LIFE2 family is empty through unchanged `checkContent(f, releaseText(f,s).check, rules, s)` and the real shipped/public-place module provider.

Historical and dispatch target both match `js/life2.js:52:295`, expression `String(spot.count)`, reason `Unresolved scalar conversion`, occurrence 1. The replacement registers at `54:29`, mints at `54:370` and draws at `54:346`; no coordinate stripping is used. BASE source SHA-256: `7e901bac05f228bf4b0d6697ed6386a9f224fc66368744f8599bf58c8384b64d`; candidate: `06fb85cef38e54e49e790c423a80c972c18f962c9e7b9356f09f3823fe9afb6a`.

E-only RELEASE commit: `718b3ef3dafeb4973944d19c4b74bf8dbf05163a`, parent code/test commit above. Exactly NQ/SCHOOLS/v2 defaults are ON, sync remains OFF. Candidate defaults remain OFF. The unchanged v2def test passes 5/5 on candidate and rejects the ON rehearsal at its original default-OFF assertion (expected control: 4 pass / 1 fail). E base flags were restored byte-for-byte. Never merge the rehearsal commit; its objects/index are isolated under E. See `release.json`, `release-v2def-control.tap`, and `candidate-v2def.tap`.

All five asset SHA256SUMS entries pass. Snapshot pin `0120be106238e95d8db230ce960061a1defa15ec` resolves to tree `c0a9e2c3996cea54c5028dd92120e601f9fa451e` with 2,798 entries. The supplied object directory was used as a Git alternate. Audio was unattached; its unchanged pin was already present locally. See `assets-sha256.log`, `assets-admission.json`, and `host-local-pins.json`.

## A2 — real VM behavior, parity and brand

Final five-file group: **49/49 plain and 49/49 preload**, no failure, skip or cancellation. All four original files also execute in both modes. F6 really draws clusters above 1500 m with core and CITYX loaded, ignores far zones and retains its original count/directory assertions. The new full VM test verifies initialization, empty inventory/stamps, live layer/listeners/scene and complete cleanup with real imports. Other controls cover empty spots, disabled icons/layer, image readiness, offscreen bounds and no early table registration.

The exact final regression bytes run on BASE in both modes: **7 pass / 4 intended assertion failures / 0 skip**. The four failures are the old release refusal, absence of the registered production sink, absence of actual table use, and the full multiset retaining the owned refusal. Loader/VM/parity controls pass. Evidence: `final-regression-identity.json`, `base-exact-final-{plain,preload}.tap`, `final-{plain,preload}.tap`, `gate-summaries.json`.

Independent BASE/candidate captures compare all paint calls, text, styles, icon URLs, geometry and projections for 480 combinations: themes/languages/icon sizes, core/CITYX, 1500 m boundary, zoom levels and clipping. Complete captures have the same SHA-256 `efb890bc05eab329a6dda3322e8c4d483f22b23ac1660490dfd8af398720cdf9`. Both keep exactly four cached images; the renderer creates no pixel/geometry buffers. The complete inverse-source assertion proves other buffer/cache/RNG/gameplay paths unchanged without patching global RNG. See `base-paint.json`, `candidate-paint.json`, `paint-comparison.json`.

`ci_brand_grep --json` exits 0 on BASE and candidate: no hit/waiting/stale entries; 77 approved entries unchanged. `scanBrandText(js/life2.js)` and `scanContentJson` on the entire registered nametags table both return zero hits. The real pair scanner and unregistered/one-language/forged controls are checked by the regression and `audit.log`. `changed-brand-scans.json` additionally records zero hits for all seven changed JS/mjs files and the entire registered table.

## A3 — copy, registration and i18n

BASE/candidate JS totals: **9050 → 9050**, owner LIFE2 **8 → 8**. Added fingerprints, removed fingerprints and owner growth are all empty. The eight existing LIFE2 findings only move down two lines; exact span mapping is in `deltas.json`. Content CI output is byte-identical to dispatch and has zero new findings. Both required CI commands exit 0 on each tree.

Registration inventory (full record: `registration.json`): owner `js/life2.js`, dispatch `52:295`, occurrence 1, source fingerprint `ff52bc2c196c236aff18f1f7918217746d35fbb2f77de13e89c92d0e76a5e74a` (SHA-256 of JSON `[expression,reason,occurrence]`); table `content/v2/ui/nametags.json`; key `disc`; existing VI/EN both `{d}`; callsite `drawUiText(ctx,uiFormat(contentText(text,'disc',lang),{d:spot.count}),x+12,y-size+2)`. No new copy or prepaid allowance was used. All baselines remain byte-identical; 36 protected files plus the registered table and v2def pin are checked directly against BASE.

## A4 — selector and BASE replays

The original preview selected 438/1822 files with `full=false`. The permitted census registration adds 13 files; the final eight-path preview (including this report) selects 451 with `full=false`, no removed coverage. The original 438 plus supplemental 73 cover exactly that final set. The same single explicit Darwin quarantine applies; 450 unique files remain executable. Original and union loader, working directory and concurrency modes agree (`selector-final-coverage.json`, `selector-report-coverage.json`, `selector-union-modes.json`, `replay-mode-parity.json`). No FULL selection or full-suite fallback occurred.

Primary command: `timeout -k 5s 5400s node P/test_select.mjs --base c189e81ceb28a6e4f6498526b72524ed6d7530d2 --run --no-cache --concurrency 2 --test-timeout 180000`. Supplemental uses the same options and `--files-from E/evidence/selector-additional-files.txt`. Both waited the permitted 20 minutes for a Mac-wide slot and then followed the selector's documented fail-open behavior. The supplemental run finished with exit 1 and this literal summary:

```text
TEST_SELECT pass=962 fail=63 files=72 ms=1903322 skip=18
```

The primary run exited **124**, observed at `2026-11-14T20:55:04Z`, after its 5400-second outer deadline (launch `19:24:51Z`). It emitted **no final TEST_SELECT line**; no summary is invented. Completed groups were root/net (669 pass / 5 fail / 2 skip), v2 (621 / 50 / 2), Pages (292 pass / 3 fail / 1 cancelled), and other (799 / 0 / 15). Its 243-file server group was interrupted after the NX202 cases, explicitly naming NX203, NX208, NX214, NX216 and NX226 as in progress; further server files were not certified. See `selector-primary-result.json` and the untouched log tail. The coverage union above describes the selection, not successful execution of all 450 executable files. Waiting for the slot is not itself a NO-GO reason; the mandatory run remains incomplete at the command deadline.

`P` is the supplied MAC_ATTACH primer directory. Full stdout/stderr are `selector-run.{log,stderr}` and `selector-additional-run.{log,stderr}`. The exact quarantine line identifies `tests/fix2fu_watchdog.test.mjs` as base/env due to its Linux `/proc` fixture; Linux CI re-runs it. Existing selected browser tests ran headless as selected, including the school/worker consumers; `selected-browser-evidence.json` lists the five browser/GPU-tool source signals. Own regression gates are Node-only; there is no hardware GPU claim.

Failed cases are replayed on pinned BASE and candidate with the original loader/cwd modes, concurrency 2 and 180000 ms Node timeout, each group capped at 1200 s (`*-replay-commands.json`). Event comparisons retain assertion message, actual, expected, nested case identity and outcomes. Only the two checkout roots, temporary paths, labelled PIDs and timing fields/TAP duration lines are normalized; no source coordinates, reason, request IDs or assertion numbers are stripped.

| Replay | BASE / candidate evidence | Review |
| --- | --- | --- |
| Original root | 9 / 9 events, 5 / 5 failures | Exact equality after allowed normalization. Four NX86 `prctl` failures are base/env; E10 retains exactly the two pre-existing undeclared inputs after the incidental fix. |
| v2 excluding I1e | 83 / 83 events, 50 / 50 failures | Exact equality; includes existing graph/isolation assertions and Linux migration-supervisor errors. The NX07 mutation deadline under replay load is identical on both trees. |
| I1e | 11 / 11 events, 1 / 1 failure | Exact `/proc` failure equality. Only this job's leaked child/grandchild pairs were signalled after exact PID/start/ancestry/cwd checks; commands then finish with exit 1, no group timeout. |
| NX83 lifetime | 4 / 4 events, 2 / 2 failures | Exact equality, including the pre-existing deadline/fixture behavior under the same resources. |
| Shared build / GLB plans | 34 / 34 and 10 / 10 events; same two / one failure outcomes | Raw comparisons remain unequal: their only differences are the required LIFE2 refusal removal in three cases, across eight assertion-message/actual-array fields. `expected-owner-replay-delta.json` enumerates every difference and proves zero unexpected changes. No diagnostic row is normalized away. |
| Original and additional skip cases | 18 / 18 and 86 / 86 events | Exact equality, including all 15 Pillow/packer skips and original optional attachment checks. No added skip or changed reason; suite-marked events are kept in raw evidence. |
| Supplemental census / NX87 | 53 / 53 initial events, with two varying NX87 outcomes; final NX87 39 / 39 events, BASE 3 failures / candidate 0 | All non-NX87 data matches. Initial G11/G14 one-second `ps` probe failures and subsequent differing probes are retained. Final candidate passes 39/39, while BASE has REL1/G5a probe timeouts plus their parent. No product change between attempts; raw comparisons are not claimed equal (`supplement-root-replay-comparison.json`, `nx87-{closing,final}-comparison.json`). |
| Server observed failures | First pair 14 / 14 events, 2 / 2 failures; late pair 9 / 9 events, 3 / 3 failures | Exact BASE/candidate equality in both replay pairs. I1a misses Linux `/work`, I1e misses `/proc`; NX140 has three inherited assertion failures. All six NX151 cases pass on both replay trees. Its initial native V8/Wasm crash did not recur; this remains a recovered transient with unresolved attribution, not an identical BASE crash. Primary server execution remains incomplete (`server-replay-comparison.json`, `server-late-replay-comparison.json`). |

All 14 supplemental failed files and all four observed primary server failure files have matching-mode BASE/candidate replays (`failed-replay-coverage.json`). The incomplete primary run supplies no final failed-file census, so this does not certify unseen/interrupted cases. All commands disable selector cache. Complete-group skip replays match, but no zero-timeout/complete-coverage claim is made for the aborted server group.

The initial root selector saw the new test missing from the hermetic census. The one permitted registry line fixes that exact owned miss; current E10 and its consumer replays retain only BASE's original misses. This is recorded as a resolved owned failure, not silently relabelled as environment-only. No shared test assertion was changed.


## A5 — diagnostics, pins and hygiene

`waterbfs.mjs` exits 0: all five water destinations reachable. Its debug PNG is under E via `HPW_DEBUG_DIR`. The unchanged `timeout -k 5s 180s node tools/diag.mjs --port <ephemeral> --software --quality lite` exits 0 on BASE and candidate in the final run with zero JS errors, tier 1, explicit SwiftShader software rendering; no hardware GPU or performance claim is made. The owned 127.0.0.1 server serves missing files from the exact pinned Git blobs with OID verification and an E-only cache. All servers close normally. Initial connection-queue and checkout-missing-asset attempts are retained as superseded transport/resource evidence, not hidden. Final command/exit/log records are `{base,candidate}-final-diag*`; the earlier successful 900-second-cap runs and superseded attempts remain under `{base,candidate}-pinned-diag*`, `diag*`, and `candidate-diag*`.

Exact dispatch SHA-256/Git-blob searches for all seven changed JS/mjs files find no functional old pin references. The one LIFE2 hash in this report is explicitly historical; the new regression has no prior pin. No new stale pin or masking was introduced (`source-pin-audit.json`, `all-source-pin-audit.json`). Syntax checks, `git diff --check`, tracked/untracked WRITE_SET audit, protected hashes and all 16 REQUIRES plus upstream ancestry pass. `self_review.md` contains every acceptance result, command, exit and evidence. `process-final-audit.json` records no remaining test process in either owned root; the pre-existing host harness is left untouched. No unverified PID was signalled.

All existing exported signatures remain unchanged (the full inverse-source regression checks this). The 16 REQUIRES patterns and upstream log contract pass. The requested GO report contract is **not provided** because A4 is incomplete; the terminal NO-GO below is intentional. Final scope/protected/report identity checks and local report commit are recorded in `final-validation.json` and `final-receipt.json`.

## Test oracles updated

None. Legacy assertions and shared assertion logic/helpers remain unchanged; the single census registry entry below is incidental.

## Incidental

`tests/e10_hermetic_census.test.mjs:30`: before, no RGCLEAN3d registry row; after, one `CENSUS_ALLOW` entry declares the required immutable dispatch fixture, bounded Git reads and fail-if-absent behavior. The MAC HOST RULES explicitly permit a census/registry row outside WRITE_SET that exists only because a new file exists (at most 10 lines, no assertion logic change). This edit is exactly one added registry line, following the existing RGCLEAN3a entry; no existing row, rule or assertion changes. The rerun has the same two pre-existing missing declarations as BASE; case-level replay matches all nine results, including five inherited failures (`root-replay-comparison.json`).

## Raw dispatch row ledger

The two public projects have the same frozen dispatch rows. Every row below remains at the same span in candidate and E-only RELEASE except the owned LIFE2 row, which is removed. Duplicate occurrences are listed separately. Full unmodified plan JSON, source byte spans and UiText provenance remain in the evidence files named under A1.

| Dispatch span | Original expression | Reason | Occurrence | Candidate / RELEASE |
| --- | --- | --- | --- | --- |
| `js/cellsink.js:163:128` | `this` | Unresolved signage callee binding | 1 | same row and span |
| `js/cellsink.js:163:134` | `s` | Unresolved signage callee binding | 1 | same row and span |
| `js/cellsink.js:163:137` | `...a` | Unresolved signage callee binding | 1 | same row and span |
| `js/cellsink.js:164:57` | `this` | Unresolved signage callee binding | 2 | same row and span |
| `js/cellsink.js:164:63` | `guardText(s0, stats)` | Unresolved signage callee binding | 1 | same row and span |
| `js/cellsink.js:164:85` | `...a` | Unresolved signage callee binding | 2 | same row and span |
| `js/facade_atlas.js:417:16` | `L.t` | Unresolved member t | 1 | same row and span |
| `js/facade_atlas.js:417:64` | `L.t` | Unresolved member t | 2 | same row and span |
| `js/facade_atlas.js:1207:26` | `L.map((ch, i) => ({ t: ch, size: sz, y: 0.07 + ((i + 0.5) * 0.86) / L.length }))` | Unresolved member t | 1 | same row and span |
| `js/facade_atlas.js:1207:26` | `L.map((ch, i) => ({ t: ch, size: sz, y: 0.07 + ((i + 0.5) * 0.86) / L.length }))` | Unresolved member t | 2 | same row and span |
| `js/interior/special/chosat.js:118:151` | `[p.x,1.5,p.z]` | Non-string sign input | 1 | same row and span |
| `js/interior/special/kit.js:80:42` | `line` | Unresolved binding line | 1 | same row and span |
| `js/interior/special/nhahat.js:45:88` | `[x,.45+i*c.seating.rake,c.seating.z0+i*c.seating.rowPitch]` | Non-string sign input | 1 | same row and span |
| `js/interior/special/nhahat.js:84:37` | `left?[.24,p[1],mid]:[mid,p[1],.24]` | Branch-dependent sign text | 1 | same row and span |
| `js/interior/special/nhahat.js:84:72` | `[u1-u0,y1-y0]` | Non-string sign input | 1 | same row and span |
| `js/interior/special/nhahat.js:84:86` | `left?{ry:90}:{}` | Branch-dependent sign text | 1 | same row and span |
| `js/interior/special/nhahat.js:84:102` | `{bg:id.endsWith('2')?'fb.teal':'fb.velvet',ink:'paper'}` | Non-string sign input | 1 | same row and span |
| `js/jobs4/port/pilot.js:215:82` | `String(b.number)` | Unresolved scalar conversion | 1 | same row and span |
| `js/jobs4/port/pilot.js:289:84` | `s` | Unresolved scalar conversion | 1 | same row and span |
| `js/jobs4/port/pilot_props.js:223:163` | `p.number===null?'N':String(p.number)` | Branch-dependent sign text | 1 | same row and span |
| `js/jobs4/port/pilot_props.js:223:244` | `p.number===null?'N':String(p.number)` | Branch-dependent sign text | 2 | same row and span |
| `js/jobs4/transport/route_sheet.js:42:247` | `String(i + 1)` | Unresolved scalar conversion | 1 | same row and span |
| `js/life2.js:52:295` | `String(spot.count)` | Unresolved scalar conversion | 1 | removed; registered draw at 54:346 |
| `js/lm/buudien.js:93:52` | `ch` | Unresolved binding ch | 1 | same row and span |
| `js/lm/buudien.js:94:41` | `ch` | Unresolved binding ch | 2 | same row and span |
| `js/lm/bvviettiep.js:118:309` | `text` | Unsupported call in text flow | 1 | same row and span |
| `js/lm/general_compound.js:158:69` | `p.text` | Unresolved member text | 1 | same row and span |
| `js/lm/rap78.js:74:34` | `options` | Non-string sign input | 1 | same row and span |
| `js/lm/rap78.js:76:40` | `{ ...options, bg: '#000000', border: '' }` | Computed/spread/method object flow | 1 | same row and span |
| `js/lm/rap78.js:89:46` | `k` | Non-string sign input | 1 | same row and span |
| `js/lm/school_kit.js:175:23` | `options.title` | Unresolved member title | 1 | same row and span |
| `js/lm/school_kit.js:175:38` | `{ sub: options.subtitle, w: 2048, h: 256, bg: '#28457d', fg: '#fff0cf', serif: false, border: '#e8d29e' }` | Non-string sign input | 1 | same row and span |
| `js/lm/ubnd.js:204:37` | `{ sub: signName.en, w: 2048, h: 128, bg: '#e6cd7e', fg: '#584e38', border: '', serif: false }` | Non-string sign input | 1 | same row and span |
| `js/ui/tour-postcard.js:71:164` | `String(total)` | Unresolved scalar conversion | 1 | same row and span |
| `js/ui/tour-postcard.js:83:13` | `draw()` | Unresolved scalar conversion | 1 | same row and span |
| `js/v2/street_events.js:119:60` | `String(p.count)` | Unresolved scalar conversion | 1 | same row and span |
| `js/v2/street_events.js:190:29` | `active.filter(e => e.position).map(e => ({ x:e.position.x, z:e.position.z, kind:e.position.kind, id:e.id, icon:e.icon, labelRef:eventLabelRef(ctx.tables, e) }))` | Unresolved scalar conversion | 1 | same row and span |

The original sink is the only source expression changed. Its added imports shift LIFE2 lines +2; original `52:295` maps to the registered clustered scope on line 54. All other source files remain byte-identical, so the ledger retains their exact spans.

## Lessons and merge advice

Lazy registration belongs inside the reachable clustered draw scope when a legacy adapter strips imports. Pass the real imported UiText functions and JSON into each VM wrapper; merely parsing an unexecuted clustered branch does not validate the receipt/count path. Preserve full diagnostic multisets, duplicate occurrences and original-expression spans across parallel slices.

MERGE_ADVICE: HOLD. Code/test commits are local on `mac/RGCLEAN3d`; no push/deploy. Complete the interrupted primary server coverage and obtain the required completed selector summary, retaining the current BASE replay exceptions and transient evidence, before reassessing GO. Never merge the E-only RELEASE rehearsal commit.

STATUS: NO-GO: required primary selector timed out (exit 124); server regression coverage is incomplete
