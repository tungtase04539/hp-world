# NX223 - Procedural fishing and kite cues

Date: 2026-11-12. Branch: `mac/NX223`.
Pinned base / initial HEAD: `a807a291feef7ab7ad8fcaeb5617678f0f9531a1`.
Implementation commit: `0f2e8b9a1a1edaa5ec0aef192c2e19cd47a11d28` (six source/test files; report committed separately).
Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX223` (`$OUT` below).
Input directory: `$OUT/NX223-in` (`$INPUT` below).

## Inputs and contracts

The supplied adjacent checksum, safe tar members and every manifest entry were
verified before use. Absolute paths, `..`, links and special members were refused.
No external audio or sample files were used. The sheet states owner approval on
31/10 and self-recorded or self-synthesised provenance.

| Input | SHA-256 |
| --- | --- |
| NX223-in.tar | 47750332e3f0e0e6739746dd2794a5851b86f390eb8c8e9393a69f95013981d1 |
| MANIFEST.json | f0ade03ecc04a7e4f4ddf5775e178d50088610ca4bc9e4b57b9c2cc8b6936a6d |
| sound-cues.json | a81c8d27b6da62e9ec20fc3b96defb9be1fbddd7486ccc3afb86cd836d22ae3f |
| DECISIONS.md | b169131ce3e1b94109bede4abd191f2454e5c8c4537205ff7fa29e6a5357e8e6 |
| deadline.mjs | 99d600b1b29c23b9e1003af6fe54183e403bd57742c339ca038987c2768e14e7 |

A1: all ten positive source contracts and the negative hobby_sfx contract passed
on the pinned base (`contracts.txt`). Git history contains the actual dependency
merges J12aFF `ea0aa026`, J12bI2 `3e1f6a5b`, ACT1F `d8a862f5`, A21 `c20d33ab`.
The `NOIBO_MERGED` admission markers belong to trusted depsd/final_gate.log per the
dispatch contract; that log was not supplied in MAC_ATTACH. Git messages are not
those markers. None were synthesized, and no local marker-verification claim is made.

The evaluator census found only the known import-stripped fishing factories, the
permitted legacy sound test, and protected kite block extractors. The sound test
now uses an injected context through an in-test import. All other evaluators retain
their original fixtures; no additional evaluator needs an out-of-scope edit.
Evidence: `evaluator-census.txt`, `evaluator-census-final.txt`, `source-audit.txt`.

## TASK 1-6 implementation

| Task | Result |
| --- | --- |
| 1 | New ASCII module exports all eight frozen cue rows, thresholds, empty flute allowlist, test reset and required factory API. A module-level shared context opens on first audible use and closes after the last instance is destroyed. |
| 2 | Seeded filtered noise buffers are built once per context. Plop, splash, snap and strike use procedural sources; five persistent loop graphs use smoothed AudioParams. Warm controls create no new nodes or buffers. One-shot envelopes start at zero and scale their peak and decay with master*SFX, including very quiet settings. Settings, visibility and activity gates silence loops without opening a context. Stats return snapshots with a bounded 32-shot history. |
| 3 | LIFE2 delegates bite/hook/catch/miss to plop/strike/splash/snap; stamp retains the 180/90 Hz triangle notes. The adapter adds fish controls and releases its context reference on destroy. |
| 4 | Fishing adds only miss playback and optional fish controls in frame/endSession/destroy. The frame control precedes the camera's early return. Imports and all UI strings stay identical. |
| 5 | Kite creates its own reference before the session, drives sound after session.update and stops/releases on ended/endFlight/destroy. Camera, obstacle, draw, remote, physics and HUD code remain unchanged. |
| 6 | The new deterministic Node regression was written and run before product changes. Fake nodes record AudioParam calls, buffers, lifetime and cleanup; replay throws on Math.random and compares complete JSON. The one permitted legacy test is adapted; its surrounding bytes and extracted DOM fixture remain identical. |

One-time lazy context/buffer/graph construction necessarily occurs on the first
audible control call. Subsequent control updates reuse their nodes and scalar
state. `stats()` and the settings provider are outside the no-new-node guarantee.

## Cue-to-hook table

| Cue | Seconds / loop | Hook and control |
| --- | --- | --- |
| sfx-reel-click | 0.4 / yes | Active fishing reeling; click rate follows 1.25/s held reel, zero on release or run lock. |
| sfx-line-tension | 1 / yes | Fishing tension strictly above 0.8; maximum at 1. |
| sfx-bite-plop | 0.3 / no | `sound.play('bite')`; dropping sine plus band-passed water noise, two seeded variants. |
| sfx-splash-catch | 0.6 / no | `sound.play('catch')`; filtered splash plus three decaying flaps, two seeded variants. |
| sfx-line-snap | 0.3 / no | Existing miss event; click plus noise with peak below the plop. |
| sfx-kite-flap | 2 / yes | Active kite wind clamped to 0..15 m/s; monotone gain, zero at zero wind. |
| sfx-kite-flute | 4 / yes | Explicit flute identity, altitude >=10 m and positive wind; sine pair a fifth apart, rising gain/pitch. |
| sfx-line-payout | 0.5 / yes | Positive payout derived from negative sim reelSpeed; gain proportional to payout. |

The internal `strike` is a short reel-click burst for hook; it is not an extra cue
sheet row. Stamp remains the existing two triangle notes.

## Validation commands and results

All long commands use the supplied deadline wrapper. No full suite was run.

```sh
node "$INPUT/deadline.mjs" 300 node --test tests/audio/nx223_hobby_sfx.test.mjs
```

A2: the first nine tests were written before product edits and failed 0/9 on
unchanged base (`base-red-initial.tap`). The final ten-test file fails 0/10 on
the clean pinned base (`base-red.tap`, exit 1) because the module/hooks are missing;
it passes 10/10, 0 skip on the final implementation (`final.tap`, exit 0).
The additional quiet-gain regression first failed 9 pass / 1 fail on the fixed-floor
envelope (`quiet-gain-red.tap`), then passed after the correction. The permitted
legacy file also passes 14/14 (`legacy-final.tap`).

```sh
node "$INPUT/deadline.mjs" 1200 node --test --test-concurrency=1 tests/act_compact.test.mjs tests/act_style_b_hobby.test.mjs tests/j12a_world.test.mjs tests/j12aF_integration.test.mjs tests/j12aFF_world.test.mjs tests/j12aFF_directory.test.mjs tests/j12a_fish_state.test.mjs tests/j12aF_alloc.test.mjs tests/j12b_kite_sim.test.mjs tests/j12bF_camera.test.mjs tests/j12bG_camera.test.mjs tests/j12bH_camera.test.mjs tests/j12bI_camera.test.mjs tests/j12bH_tangles.test.mjs tests/act1_host_probes.test.mjs tests/pages/rel2_release_blockers.test.mjs tests/v2/nx171_kites.test.mjs tests/i18n/nx131_js_scan.test.mjs tests/e10_hermetic_census.test.mjs
```

A3 final candidate and pinned base both exit 1 with 155 pass / 2 fail / 0 skip
(`regression-final.tap`, `regression-base.tap`). Names and assertion causes match:
E10 flags the existing host-path fixture in `tests/npc5/nk1b.test.mjs`; NX131 flags
the unchanged `js/lm/index.js` i18n ratchet debt. These are **base/env** under the
Mac rule. `focused-base-parity.txt` records the comparison. All affected hobby,
world, allocation, camera, tangle, host-probe and kite regressions pass. After the code commit,
`node "$INPUT/deadline.mjs" 180 node --test tests/pages/rel2_release_blockers.test.mjs`
also passes 18/18, 0 skip (`pages-after-code-commit.tap`, exit 0).

```sh
node "$INPUT/deadline.mjs" 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base a807a291feef7ab7ad8fcaeb5617678f0f9531a1 --json --no-cache
node "$INPUT/deadline.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base a807a291feef7ab7ad8fcaeb5617678f0f9531a1 --run --no-cache
```

A4 JSON: exit 0. The final 7-file diff selects exactly the same 359/1461
files, full=no (`test-select-final.json`, `selector-census-parity.txt`). Both exact
1800-second attempts exit 124; the first was held by I1e's Linux-only process
cleanup, and the retry reached the server group before its collection limit.
The optional duplicate with `--test-timeout 180000` was stopped and retained as
`test-select-bounded.log` (exit 124); it is not counted as completed evidence.

The same selected files and unchanged test flags/assertions were collected with:

```sh
node "$INPUT/deadline.mjs" 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base a807a291feef7ab7ad8fcaeb5617678f0f9531a1 --run --no-cache
```

That completed with exit 1 (`test-select-extended.log`, 46 minutes 10 seconds).
Its literal tool summary is:

```text
TEST_SELECT pass=3274 fail=33 files=359 ms=2770186 skip=16
```

Of the 33 original failed assertions in the 15 reported files,
31 reproduce on the pinned base with matching names and causes.
2 further assertions recover on both pinned base and the final candidate
in unchanged full-file reruns; their original failures remain recorded. No
unresolved candidate failure remains
(`failure-comparison.json`, `failure-detail-review.md`). The base replay uses the
selector's unchanged grouping/loader/concurrency commands for those exact files:

```text
TEST_SELECT pass=92 fail=32 files=15 ms=1123127
```

The broad collection executed the original nine audio cases before the final
quiet-gain correction. The affected final tests were rerun afterwards: 10/10 new,
14/14 legacy, and the complete exact A3 command above. No assertions or per-test
timeouts were relaxed. Existing guarded skips are retained; new/changed tests
have zero skips.

I1e leaves an interval fixture alive after its `/proc` assertion fails on this
host. Only verified task descendants were reaped after all assertions in that
file had finished; the failed assertion remains in every transcript. PID/start/
executable checks and cleanup evidence are in `cleanup-i1e.jsonl` and the phase
watch/reap logs. No full suite was run.

The identical 359-file plan was also replayed on clean pinned runtime sources
under the original 1800-second collection cap (with the new regression intentionally
red, as in A2): exit 124, `test-select-base-budget.log`. This retains the
raw collection-budget result rather than reporting an all-green selector.


```sh
node "$INPUT/deadline.mjs" 180 node tools/check_i18n_js.mjs --ci
node "$INPUT/deadline.mjs" 45 python3 "$OUT/audit-sources.py"
git diff a807a291feef7ab7ad8fcaeb5617678f0f9531a1 -- js/life2.js tools/i18n_js_baseline.json
git diff --check
```

A5: the diff plus untracked set equals the 7 allowed files. Both protected
file diffs are empty. The exact i18n command exits 1 on both base and candidate;
their ratchet objects are identical: unchanged `js/lm/index.js` grows from 3 to 4
baseline findings. Changed-file fingerprints are identical: LIFE2 sound 0, fish
world 33, kite world 0; the new audio module has 0 findings
(`i18n-changed-parity.json`, `focused-base-parity.txt`). The reviewed baseline
and `KNOWLEDGE.md` remain byte-identical. This inherited CI failure is base/env;
no source finding or baseline allowance was added.

`tools/ci_brand_grep.mjs`'s validated `scanBrandText` was applied to the four product
and two test files, plus its raw `brandHits` scan for the report: 7 files, 0 hits
(`brands.log`). Reproducible command:

```sh
node "$INPUT/deadline.mjs" 60 node "$OUT/brands-check.mjs"
```

Source audits verify only the named legacy test changes, byte-identical extracted
fixtures and protected kite blocks (`source-audit.txt`). All six source/test files
pass `node --check` (`syntax.log`). The restored candidate hashes are recorded in
`base-restoration.txt`; report-copy identity and final scope are checked in
`final-artifacts.txt`.

All six Provides expressions pass in the new behavioral test and source audit:
`createHobbySfx`, `FLUTE_MIN_ALTITUDE=10`, `HOBBY_CUES`, the LIFE2 and kite imports,
and optional `api.sound.fish?.(` wiring.

## Inherited failures (base/env)

Every row below has matching base assertions. Raw details are retained in the
comparison JSON and transcripts; none of these read-only tests was edited.

| File | Failed assertions |
| --- | ---: |
| `server/test/i1a_economy.test.js` | 1 |
| `server/test/i1e_internal.test.js` | 1 |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 2 |
| `server/test/nx143_event_relationship.test.js` | 7 |
| `server/test/nxzcap_port_room.test.js` | 1 |
| `tests/e10_hermetic_census.test.mjs` | 1 |
| `tests/i18n/nx131_js_scan.test.mjs` | 1 |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 |
| `tests/pages/build_pages.test.mjs` | 2 |
| `tests/pages/glb_parts.test.mjs` | 1 |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 3 |
| `tests/v2/i1e_activation.test.mjs` | 1 |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 |

## Recovered checks

These original failures did not reproduce in the first base replay. Each was
then checked without editing its assertions on both trees. The final paired
checks pass; they are recorded separately from the base/env assertions.

| Check | Base / final candidate | Evidence |
| --- | --- | --- |
| `tests/pages/build_pages.test.mjs`: NX106 catalog batches preserve large blobs, small shared backings and hash/size/missing refusals | PASS / PASS | `test-select-base-failures.log`, `catalog-candidate-repeat.tap` |
| `server/test/nx110_ownership.test.js`: NX110 real routes complete prepared ownership, genuine offers, receipt replays and independent reconciliation | PASS / PASS | `nx110-base-repeat.tap`, `nx110-candidate-repeat.tap` |

## Gaps and limits

Flute is deliberately dormant: `FLUTE_KITE_IDS` is a frozen empty list, and
`isFluteKite('life2_kite_sao')` is false. Proposal for the owner: add a specifically
approved flyable flute-kite identity before enabling it; height alone is insufficient.
No catalog or asset change is included. Audible balance remains the owner's ear;
no listening, loudness, browser, GPU or performance certificate is claimed.

## NX223 (2026-11-12)

Procedural cues can share one reference-counted context while owning separate
loop gains and node lifetimes. Seed noise once per context and keep replay state
local to this module. Gate the flute by instrument identity and the simulation's
10 m high-flight threshold. Preserve import-stripped fixtures with optional
fishing methods and leave extracted camera/obstacle/remote blocks byte-identical.

Final mandatory TASK 1-6 / A1-A5 review: `$OUT/self_review.md`. All scoped requirements pass after the explicit Mac base/env exceptions; no unresolved required failure remains.

STATUS: GO
