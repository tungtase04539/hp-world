# NX284 — stationary-camera contact roster discovery

Contact shadows now discover actors entering the radius while the camera stays still. The required two-Mesh witness changes from base assertion `100 !== 2` to x2 with alpha `0.20000000298023224` after 180 updates at `realDt:1/60`. Both existing contact regression files retain their original bytes and pass.

## Identity and change

- Captured clean dispatch HEAD and every base/diff target: `1a577891ce34d4a40343cc5f864b4ae3137e0533`; own branch: `mac/NX284`.
- Native platform: `darwin/arm64`, Node `v24.22.2`. Evidence root: `/Users/macstudio/hp-world-work/jobs-out/NX284/`.
- Contact SHA-256 before: `7acc3d21aa32d1f318d773aec886583129d39480a24bd97785134c088aa6c8d5`.
- Contact SHA-256 after: `680e22e5d867e909583a21aa05174c2660d71eeb6d6d9b2e18ae50d57f31ebf5`.
- New test SHA-256, identical for the saved red and green runs: `1dbf85d67611a0324a9de231d45a7c1d6cf5dcd46a3f6b58ab4fecd627bb40e4`.
- Feature source stopped changing at `2026-11-12T14:27:48.902Z`, before the `16:30:47Z` feature deadline; see `feature-checkpoint.json` and `job_meta.json`.

Previously, only initial selection or camera movement greater than five metres started a candidate sweep. Selected transforms kept following their actors, while an actor outside that roster could never enter it with a stationary camera.

The existing controller now accumulates finite positive `frame.realDt ?? frame.dt` and admits another sweep by one accumulated second after the previous sweep completes. Missing, nonfinite, negative and zero elapsed values contribute zero. Two retained double slots hold elapsed time and compensated summation, including exact practical fractional frame boundaries. Saturation at one and reset at whole-sweep publication discard excess elapsed time.

The five preallocated work arrays remain retained; widening the origin array adds 16 CPU bytes once. The GPU buffers, heap, scan loop, transform/visibility reader, render loop, API and disposal body retain their original design. Every update still considers at most 32 candidates and follows the complete old front roster while a back sweep is unfinished. Only the completed full list publishes. Radius, capacity limits, alpha, geometry, program key and material values match the pinned base. All 28 runtime string literals and six preserved source regions compare byte-for-byte; see `a6-scope-invariants.json`.

## Behavioral and numeric gates

| Scenario | Result |
| --- | --- |
| Required T1/cap1 two-Mesh witness | x2, alpha0.20000000298023224; 4 refreshes, 8 visits, maximum 2 candidate reads/update over 180 frames |
| N=0 | Empty sweeps finish in one update, zero reads; snapshots stay quiet |
| N=2 | Complete replacement in one eligible update; actors outside the radius leave the roster |
| N=65 | 3 slices; maximum32 reads/update; complete old front retained until publication |
| N=1003 | 32 slices; maximum32 reads/update; complete old front retained until publication |
| Changes behind a pending cursor | Two eligible virtual-time sweeps converge in 6<=8 updates for N65 and 64<=66 for N1003 |
| Fractional cadence | One-second boundary passes at10/30/60/120/144/1000Hz |
| Invalid dt | Partial elapsed second survives repeated invalid inputs; no clock poisoning or rescan storm |
| Large dt | One sweep remains bounded; completion clears excess; subsequent snapshots do not catch up |
| Initial/movement/snapshot behavior | Initial selection and >5m movement unchanged; exactly5m stays quiet; original no-dt line19 unchanged and green |
| Ties/hidden/disposal | Existing heap tie order retained; actor/ancestor visibility followed; repeated disposal releases each owned resource once and stops updates |

The pending-transform test changes actors after their candidate slice was read, then advances the next one-second eligibility boundary for the second sweep. It checks the old front matrices throughout both unfinished sweeps. This preserves the existing sliced sampling/publication model.

## A0–A6 verdicts and evidence

| Gate | Verdict | Evidence / command exit |
| --- | --- | --- |
| A0 guidance, pinned SHA, Requires and Provides | PASS | `a0-contracts.json`, `a6-contracts.json`; six Requires and both Provides regexes use `RegExp(...,'m')` on `git show BASE:path`; both exports also tested behaviorally |
| A0 trusted admission | Supplied admission consumed | Dispatch evidence identifies log3071, `NOIBO_MERGED XB4bFUF d5b68566 04:45`; local `final_gate.log` is absent, so no live-log verification is claimed |
| A1 census/callers/fingerprints | PASS | Exact required base grep exits0; original22 read-only rows unchanged; six additional private-test hits classified; extra local/frame-field grep classifies3883 hits, including one incidental read-only binary byte match |
| A2 failing first | PASS | `base-red.tap` exit1:2pass/15behavioral assertion failures,0skip/TODO; required witness actual100 expected2; `base-red-hashes.txt` proves unchanged base production |
| A2 identical final test | PASS | `final.tap` exit0:17pass/0fail/0skip/0TODO; test bytes identical to the red run |
| A3 read-only regressions | PASS | `a3-regressions.tap` exit0:7pass/0fail/0skip/0TODO, including all frozen digests, allocation/scan guards and quiet assertion |
| A4 reviewed selection | PASS | `selection.json`, `selection-final.json`; `full:false`,362/1508 files, all three allowed changed paths |
| A4 required initial run | Timeout retained | `selected-tests-1800.log`, exit124 during server/emote_roleplay after the earlier groups completed |
| A4 complete same-selection retry | Completed; failures are base/env | Actual CLI unchanged; bounded5400s parent adds only finished-fixture hygiene; `selector-retry-command.json`, `selector-retry-result.json`, `selected-tests.log` |
| A5 diagnostic | SKIP-advisory / base-env | Both source-unchanged diagnostic runs exit1 with exactly 7 identical HTTP404 console errors; gameplay invariants match with zero violations; `a5-comparison.json` |
| A5 water | PASS | Both runs exit0, five destinations reachable, output and PNG SHA equal; `a5-water-current.log`, `a5-water-base.log` |
| A6 scope/contracts/design | PASS | Exact WRITE_SET only; `git diff --stat BASE`, `git diff --check BASE` exit0;13 protected files and historical evidence retain base hashes |
| A6 changed-file brands | PASS | Raw `brandHits` and `scanBrandText` have zero hits on all three files against the validated unchanged allowlist; Markdown scanned as comments preserving every word; `a6-changed-brands.json` |
| A6 repository brand scan | PASS | `a6-brand-repo.json`, command exit0, no prohibited hits/waiting/stale entries |
| A6 localization | base/env, delta0 | Both `--ci` commands exit1 with9600 strict findings in918 owner files; full outputs byte-identical, comparison exit0; `a6-i18n*.log` |
| A6 hermetic census | PASS | `a6-census.tap` exit0:3/3; new test was included through intent-to-add and uses only inline/repo fixtures |

The literal completed selector summary is:

```text
TEST_SELECT pass=3321 fail=23 files=362 ms=4211537 skip=17
```

All named selected failures are accounted for by exact pinned-base replays and diagnostic signatures in `base-failure-comparison.json`. Their source files retain identical bytes. The inherited results are classified `base/env` under the host rule:

| Existing failing file | Selected named cases | Pinned-base evidence |
| --- | --- | --- |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | `base-nx86.log`; matching case sites and diagnostic signatures |
| `tests/v2/g16a_ingestion.test.mjs` | 1 | `base-g16a.log`; matching case sites and diagnostic signatures |
| `tests/v2/i1e_activation.test.mjs` | 1 | `base-i1e.log`; matching case sites and diagnostic signatures |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | `base-nx07-nx75.log`; matching case sites and diagnostic signatures |
| `tests/v2/nx46_so_release_metadata.test.mjs` | 1 | `base-nx46.log`; matching case sites and diagnostic signatures |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | `base-nx07-nx75.log`; matching case sites and diagnostic signatures |
| `tests/pages/build_pages.test.mjs` | 2 | `base-pages.log`; matching case sites and diagnostic signatures |
| `tests/pages/glb_parts.test.mjs` | 1 | `base-pages.log`; matching case sites and diagnostic signatures |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 3 | `base-pages.log`; matching case sites and diagnostic signatures |
| `tests/i18n/nx131_js_scan.test.mjs` | 1 | `base-nx131.log`; matching case sites and diagnostic signatures |
| `server/test/i1a_economy.test.js` | 1 | `base-server-i1a-i1e.log`; matching case sites and diagnostic signatures |
| `server/test/i1e_internal.test.js` | 1 | `base-server-i1a-i1e.log`; matching case sites and diagnostic signatures |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 1 | `base-server-nx140.log`; matching case sites and diagnostic signatures |

The base replay additionally timed out the NX07 negative mutation case that passed in the candidate. It remains separately recorded as a base-only observation. Two NX140 negative-control checks also failed only in the base replay; all base-only cases are listed separately in the comparison artifact. Initial/retry process-supervision fixture failures remain failures in the logs; only their exact idle job descendants were stopped after their final assertions completed. `fixture-cleanup-verification.json` records no remaining matching processes.

## Commands and limits

All long commands used the supplied `OUT/deadline.mjs` wrapper. `BASE` was captured before edits and equals the pinned SHA above; `OUT` is the native evidence root. The required executable commands were:

```sh
dl 60 git grep -n -E 'shadow/contact\.js|createContactShadows|collectContactCasters|aShA|gfx4b_contact' "$BASE" -- 'tests/**' 'server/test/**' 'tools/**'
dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=540000 tests/gfx_nx284_contact_stationary.test.mjs
dl 1200 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=1140000 tests/gfx_xb4b_contact.test.mjs tests/gfx_xb4bfu_contact.test.mjs
dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 1a577891ce34d4a40343cc5f864b4ae3137e0533 --json --no-cache
dl 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 1a577891ce34d4a40343cc5f864b4ae3137e0533 --run --no-cache
dl 180 node tools/ci_brand_grep.mjs --json
dl 300 node tools/check_i18n_js.mjs --ci
dl 300 node --import ./tests/net/register.mjs --test tests/e10_hermetic_census.test.mjs
```

The completion retry used `dl 5400 node "$OUT/retry_selector.mjs"`, which spawns the same selector CLI/arguments and preserves its real summary. Both attempts inspected the same non-full JSON selection first. Base replay commands use the same group imports and exact named files, with bounded600/900-second commands; filenames, case sites, diagnostic signatures and exit evidence are retained in `base-replays.json` and the comparison artifact.

For A5, `dl 900 node "$OUT/advisory_diag.mjs" ROOT EVIDENCE` imported the unchanged `tools/diag.mjs` with argv `--software --quality lite --port PORT`. This job-owned wrapper uses an OS-assigned loopback port, tracks one preinstalled CPU software browser, and closes browser/server in `finally`. Current/base ports56977/59872 and both cleanup records are retained. Each `dl 180 node tools/waterbfs.mjs` used `HPW_DEBUG_DIR` under OUT. Water PNG SHA-256 is `257fff1052d737561c76cc63028de90cf0d3e10330a2766a83887d4ad1f62f5d` on both checkouts.

No GPU timing, authored-look, phone or GateB approval follows from this CPU behavior/work-bound validation. Existing visual values and historical manifest/probe fingerprints remain intact. No off-allowlist source edit, new runtime dependency/caller/route/wire/event/content/catalog row, owner number, default flag or asset is introduced. Activities, chess API, fishing/kite holds and the read-only installer remain unchanged. No push, release, deployment, install or child-agent action was performed.

The detached base checkout was removed after replay evidence was saved. `self_review.md` maps every task/A0–A6 item to the final evidence. The report in OUT is byte-identical to this file. The local own-branch commit is recorded in `commit.txt`, with the requested Vietnamese subject and `Co-Authored-By: gpt-6.1-sol <noreply@openai.com>` trailer.

## NX284 (2026-11-12)

Following selected transforms does not discover moving actors outside the selected set. Discovery needs a bounded sweep driven by caller elapsed time. Keep floating time and summation correction in retained typed storage, reset them at completed publication, and verify snapshots separately from advancing frames. A sliced sweep can observe moving actors at different times; retain the complete old front roster until the whole next sweep has been considered.

STATUS: GO
