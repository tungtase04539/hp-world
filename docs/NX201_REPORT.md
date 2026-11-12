# NX201 — Dieu hiem feat rewards

Implementation SHA: `c4e2fc36285cf9c55fa7b5c11b5f1f2a3309a425`. Branch: `mac/NX201`.
Pinned base: `89dced0250c99877b27c2a7ffe0ed96f4baf15fb`.
Host: `darwin/arm64`, Node `v24.22.2`; preinstalled dependencies, no attachments.
Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NX201`.
The report-only commit follows the implementation commit; final Git metadata is in `git-final.txt`.

## Result and required blocker

The implementation and all 49 new tests pass. Acceptance A3 remains FAIL because
the protected `server/test/kf1b_authority.test.js:146` requires exactly two events
per earned feat. Its 450-sample flight earns three feats, including `dt05`.
The required `dt05 -> dkx_sao` reward adds its own Sổ confirmation callback:
three feat confirmations + one model confirmation + three unchanged KF1 facts =
7 events. The old assertion expects six (`7 !== 6`).

The same assertion passes on the clean pinned base and fails on the committed
feature. This is a required acceptance conflict, **not base/env**. The test stays
unchanged, and every required feat/model `afterCommit` is retained. Resolving A3
requires the test owner to account for the added model confirmation while keeping
the exact feat fact count, callback order, replay and timestamp assertions.

## Implementation and recorded approach deviation

The binding approach replaces the plan stub's life2 inventory reward with the
existing Sổ collectible. The extra designs lack a flyable inventory/legacy mapping
within this write set. This change confirms their model rows directly, with no
inventory grant, mesh or price change.

`kite_rewards.json` has exactly `format`, `status`, `note`, `rows`, and the six
specified pairs below. It remains **PROPOSAL**, decision-desk data; it does not
represent an owner-approved policy number.

| Feat | Reward |
| --- | --- |
| `so.dieu.dt02` | `so.dieu.dkx_canh_cop` |
| `so.dieu.dt03` | `so.dieu.dkx_buom` |
| `so.dieu.dt04` | `so.dieu.dkx_ca_chep` |
| `so.dieu.dt05` | `so.dieu.dkx_sao` |
| `so.dieu.dt06` | `so.dieu.dkx_con_cua` |
| `so.dieu.dt07` | `so.dieu.dkx_hai_au` |

Both producers validate the exact schema keys, format/status, ID membership,
dkx prefix and uniqueness at construction; malformed data throws
`invalid_kite_rewards`. Each captures an independent mapping, including injected
`rewards`. Server default JSON loading is lazy at construction, preserving disabled
registration import inertness. Solo uses the required static JSON import.

Server model proof `{kind:'model'}` shares the feat's locked transaction and
queues its real Sổ `afterCommit`. Solo stages the real backend confirmation with
`serverConfirmed:true` and the earned timestamp inside the same synchronous atom.
Persisted confirmed models are skipped. Pending feats and already earned confirmed
feats reconcile missing rewards once, including after reload. Reward rejection
rolls back producer and Sổ state; KF1 fact payloads and replay answers are unchanged.

The existing Sổ page displays these rows. Solo production host ports remain
unconnected as recorded by the task; tests construct the producer directly.

## Tests first and final focused tests

Before changing production, HEAD equalled the pinned base and both producers had
an empty diff. The new tests failed because verified `dt02` lacked its mapped
model, and construction accepted malformed rewards. There were no setup/import
failures. Tests use the existing traces, real server PGlite/Sổ provider, and the
real solo backend with a persistent store and reload.

| Run | Pass | Fail | Node exit | Evidence |
| --- | ---: | ---: | ---: | --- |
| Unchanged server | 1 | 23 | 1 | `base-red-server.tap` |
| Unchanged solo | 2 | 23 | 1 | `base-red-solo.tap` |
| Final server | 24 | 0 | 0 | `final-server.tap` |
| Final solo | 25 | 0 | 0 | `final-solo.tap` |

Coverage includes all six real verified mappings, replay/later earnings,
unmapped feats, missing providers and preconfirmed rewards, pending and historical
reconciliation, transaction rollback, account isolation, persistence denial,
reload, malformed IDs/duplicates/non-dkx models, and injected mapping snapshots.
Both new files also passed in the broader selector (`nx201-selected.txt`).

Commands (each bounded with `--test-timeout=900000` and an outer process timeout):

```sh
# cwd: server
node --test --test-reporter=tap --test-concurrency=1 --test-timeout=900000 test/nx201_kite_rewards.test.js
# cwd: repository root
node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 --test-timeout=900000 tests/v2/nx201_kite_rewards_solo.test.mjs
```

## Selected validation and base/env

The selector used the pinned base throughout: **343/1445 files, full=false**.
No full suite was run. Original selector exit: **1**.

```text
TEST_SELECT pass=3179 fail=99 files=343 ms=2457250 skip=16
```

```sh
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 89dced0250c99877b27c2a7ffe0ed96f4baf15fb --json --no-cache
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 89dced0250c99877b27c2a7ffe0ed96f4baf15fb --run --no-cache --test-timeout 900000
python3 /Users/macstudio/hp-world-work/jobs-out/NX201/compare_base.py
```

JSON selection exited 0. The failed-file comparison exited 1 because genuine
differences remain; raw `base-comparison.json` deliberately records
`identical:false`. All 20 failed files were rerun on corrected production and on
an actually clean pinned checkout. The six deliverable files were then restored
and hash-checked (`base-clean-proof.txt`, `base-restore-proof.json`).

**94 original failures are base/env**, listed below and by exact case in
`failure-classification.json`. Of these, 89 have identical error details on both
reruns; one `/proc` error differs only in PID; two NX83 cases have the same failed
issue vectors/assertions with volatile process diagnostics; two original NX140
assertion failures reproduce on base and pass the candidate retry. These do not
cause this delivery's NO-GO.

| Selected file | base/env failures |
| --- | ---: |
| `server/test/anticheat_review.test.js` | 1 |
| `server/test/i1a_economy.test.js` | 1 |
| `server/test/i1e_internal.test.js` | 1 |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 2 |
| `server/test/nx143_event_relationship.test.js` | 7 |
| `server/test/nx144_gift.test.js` | 47 |
| `server/test/nx145_world_buy_relationship.test.js` | 12 |
| `server/test/nx90_claim_relationship.test.js` | 4 |
| `tests/e10_hermetic_census.test.mjs` | 1 |
| `tests/i18n/nx131_js_scan.test.mjs` | 1 |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 |
| `tests/pages/build_pages.test.mjs` | 2 |
| `tests/pages/glb_parts.test.mjs` | 1 |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 3 |
| `tests/v2/i1e_activation.test.mjs` | 1 |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 |

The other five original failures are classified explicitly:

- One import-time I/O regression was fixed by lazy loading; the existing off-hook test now passes.
- Two NX112 checks required committed source bytes. Clean base and the committed feature both pass.
- One NX106 scratch-cleanup mismatch passed both retries and is retained as a transient fixture failure.
- One protected KF1 event-count assertion remains the required blocker described above.

A further NX140 child RSS guard failed only during the base retry; its evidence
is preserved. Linux process-fixture failures left detached test children after
their assertions had already failed. Only recorded owned fixture PIDs were stopped;
no test assertion was edited or skipped. Cleanup records are in
`selection-fixture-cleanup.json` and the comparison command metadata.

After the selector exposed import I/O, the corrected focused tests and all failed
files were rerun. After committing, the following final targeted run returned
**1**, solely for the protected KF1 event count (`postcommit-server.tap/jsonl`):

```sh
# cwd: server; TAP and structured reporters captured in the evidence directory
node --test --test-concurrency=1 --test-timeout=900000 test/kf1b_authority.test.js test/kf1b_http.test.js test/nx112_u18_cohort.test.js test/nx201_kite_rewards.test.js
```

| Post-commit file | Pass | Fail |
| --- | ---: | ---: |
| `kf1b_authority.test.js` | 9 | 1 |
| `kf1b_http.test.js` | 4 | 0 |
| `nx112_u18_cohort.test.js` | 6 | 0 |
| `nx201_kite_rewards.test.js` | 24 | 0 |


The 343-file selector was not repeated after the lazy-loading fix; the raw summary
above is its original run. The changed behavior, failed files and committed-source
guards were revalidated as described.

## Scope, contracts and evidence

Only these six owned paths differ from the pinned base:

- `content/v2/collectibles/kite_rewards.json`
- `server/src/game/kite_feats.js`
- `js/v2/solo/kite_feats.js`
- `server/test/nx201_kite_rewards.test.js`
- `tests/v2/nx201_kite_rewards_solo.test.mjs`
- `docs/NX201_REPORT.md`

The 11 code REQUIRES pass via `git grep` (`contracts.txt`,
`contracts-final.txt`); all four Provides and the exact proposal document pass
(`provides.txt`). Dependency log gates belong to trusted admission; no marker was
synthesized or modified. `scanBrandText`/`brandHits` report zero changed-file hits
(`brands.json`). Diff whitespace and write-set audits pass (`scope.json`,
`verification.txt`). Reproducible audit command:

```sh
node /Users/macstudio/hp-world-work/jobs-out/NX201/verify_nx201.mjs
```

Policy, catalogue quotas (`countsTowardProgress:false`), life2 purchase/flight
rules, art, migrations and KF1 event definitions remain unchanged. Rendering,
diag and GPU checks are not applicable to this source-only producer change.
No push, deployment, dependency install or child agent was used. Both local
commits use Vietnamese messages and the required co-author trailer.

## NX201 (2026-11-12)

Model collectibles require model proof. Reward idempotence needs the persisted
Sổ confirmation state inside the producer transaction: an earned feat receipt
does not establish whether an older receipt has received a newly added mapping.
Solo must assert each nested staged write before the synchronous outer atom can
commit. Each additional confirmed model also creates its own Sổ notification;
acceptance tests must count model confirmations separately from feat facts.

Final self-review: `self_review.md`. A3 remains a required FAIL; GO is forbidden.

STATUS: NO-GO: protected KF1 event-count assertion conflicts with the required model afterCommit notification
