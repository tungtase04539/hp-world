# NX129 — authored Sổ fact English; NYBeFU verification

NYBeFU verifies the merged 40 building and 36 story fact translations after the reviewer added `en` to the closed claim schema. All three required regressions pass (26/26). The completed 321-file selector records 2,831 pass / 35 base/environment failure events / 32 existing skips, with no failure attributed to NYBe. Following the box's failed acceptance round, the requested repair also handles a Linux process-exit race in the NX158 test fixture and adds its regression. The optional English openers remain as authored.

## Snapshot, scope and controls

The supplied clean baseline is `a96f80cf541835fb5eaf6e1b4722b15a51f78831` (single-commit box snapshot), Node v24.21.0 on Linux. It already contains NYBe plus the reviewer schema correction. The historical NYBe dispatch SHA `a021137dc3228190ac39ea6e40b965be21f562f1` is absent from this Git database, so no whole-checkout replay at that SHA is claimed.

`/work/evidence/nybefu/` contains commands, raw logs, input hashes, the preserved previous report and failure comparisons. The 11 supplied attachment records match the manifest. Independently stripping exactly 76 `facts[*].en` fields reproduces the attached pre-English objects; their bytes also match the committed NX129 regression fixtures. An isolated local clone uses those verified old bytes plus the matching old SENS1 hash as a content-only control. Its remaining code, schema, tests and installed dependencies match the supplied snapshot. Historical bytes were never restored over the job checkout. These controls distinguish NYBe content regressions from inherited repository/environment failures; they do not reconstruct unavailable Git ancestry.

## Required tests

Command (180s external timeout, 120000ms node test timeout):

```sh
timeout --signal=TERM --kill-after=10s 180s node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=120000 tests/v2/content_so.test.mjs tests/i18n/nx129_so_facts.test.mjs tests/sensitive_sites.test.mjs
```

| Test | Pass | Fail | Skip |
|---|---:|---:|---:|
| `tests/v2/content_so.test.mjs` | 10 | 0 | 0 |
| `tests/i18n/nx129_so_facts.test.mjs` | 7 | 0 | 0 |
| `tests/sensitive_sites.test.mjs` | 9 | 0 | 0 |

Combined exit 0, 26/26. The NX129 and SENS1 tests also pass without the register preload (16/16, exit 0). The content-only control passes `content_so` 10/10. Evidence: `required.tap`, `required-plain.log`, `control-so.log`, `control.json`.

The schema precondition is satisfied by `$defs.claim.properties.en` (`string`, length 1–700); `additionalProperties:false` is retained. The original schema-induced failure is resolved by the reviewer's already-merged fix, not by suppressing or changing a test in this job.

## Selector and exclusions

Because NYBe is already merged into the snapshot, a diff against the box root alone would select zero tests before the report edit. The substantive replay uses all nine original NYBe paths explicitly in `changed-files.txt`. The supplied selector chooses 321/1,494 files with `full=false`; `assert_selection.mjs` exits 0. No full-suite fallback was used.

The evidence-only `run-guarded.py` runs the unmodified supplied selector with a 2400s process-tree deadline and `--test-timeout 240000`. The five completed groups are saved before a guarded continuation of the interrupted server group; `resume-selection.mjs` verifies the original 321-file plan and source hashes, reruns the entire interrupted group through the supplied `runTests`, and counts each completed group exactly once. The continuation began with a 6000s process-tree deadline, extended once by 3600s to a finite 9600s deadline when serial server execution needed longer. An independent guard pauses the original supervisor and enforces that replacement deadline, then resumes the supervisor for normal exit/cleanup; `completion-deadline-extension.json` records the change. Test processes and selection are unchanged. The initial timeout is retained, not called a completed selector run. A subreaper records and reaps its own descendants, including detached fixtures. After an NX07 worker failed to settle past Node’s internal timeout, an independent per-file watchdog was attached (420s per primary test worker, 900s for NX38); it kills only timed-out workers and records their failures, leaving the selector running. `worker-deadlines.jsonl` preserves each intervention. The exact `NODE_OPTIONS` and command are in `selector-command.json`. Exactly three named cases are excluded by an anchored `--test-skip-pattern`:

- `tests/v2/g16a_ingestion.test.mjs`: `G16a generator: all182 exact outputs reproducible with ICN1,196 symbols,198 IDs and0 gaps`.
- `tests/v2/nx46_so_release_metadata.test.mjs`: `NX46 portable ICN1-complete generation is deterministic and matches all 182 current outputs`.
- `tests/pages/build_pages.test.mjs`: `deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản`, the Pages case excluded for the foreign-checkout/deployment-tooling issue recorded in the prior run.

Every other case remains selected. A probe proves the filter suppresses all three prohibited bodies while executing an ordinary positive control. A synchronous module hook replaces `gen_so16` with a throwing stub before evaluation; `generator-guard.jsonl` records intercepted imports and zero calls in these guarded runs. The generator implementation and CLI never execute in them. The original selector replay required no repo test or selector configuration edits; the later acceptance repair is documented below.

Completed result, preserved as the last line of `selector-completion.log`:

```text
TEST_SELECT pass=2831 fail=35 files=321 ms=9420245 skip=32
```

| Completed group | Files | Pass | Fail events | Existing skips |
|---|---:|---:|---:|---:|
| Root/net | 19 | 143 | 2 | 2 |
| Serial kite | 1 | 3 | 1 | 0 |
| v2 | 50 | 475 | 2 | 1 |
| Pages | 3 | 49 | 0 | 3 |
| Other | 23 | 364 | 5 | 14 |
| Server | 225 | 1,797 | 25 | 12 |
| **Total** | **321** | **2,831** | **35** | **32** |

The continuation exits 1 for the retained failures, without timeout, and leaves zero owned descendants. Its native Node summary is 1,797 pass / 23 fail / 2 cancelled / 12 skipped; the selector correctly counts the two timed-out cases as failure events. All 321 selected file hashes match the checkpoint plan. `completed-selector.json`, `selector-completion-result.json` and `completion-deadline-extension.json` record coverage, counts, guard completion and cleanup. The `ms` value includes the interrupted first run and the full server continuation; it is not a single uninterrupted CLI duration.

The first five completed groups cover 96 files (1,034 pass / 10 fail / 20 existing skips); server adds 225 files (1,797 pass / 25 fail events / 12 existing skips). Every one of the 35 failures is classified **base/env**, across the 16 files below. Exact original names, diagnostic blocks, control commands and rerun limits are retained in `failure-comparison.json`. The interrupted first server segment emitted no failed case before its global deadline.

| Failed file | Failed cases | Classification and evidence |
|---|---:|---|
| `tests/net/nx79_road_scope_lifetime.test.mjs` | 1 | **base/env**: the same deliberate-live-worker cleanup assertion fails without the English facts (control 0/1). |
| `tests/nx80_queue_fixture_isolation.test.mjs` | 1 | **base/env**: the killed-leader fixture counts one adopted zombie under the task subreaper in both runs (control 7 pass / 1 fail). |
| `tests/j12b_spots.test.mjs` | 1 | **base/env**: the same checked-in kite obstacle hash differs from generated bytes (control 3 pass / 1 fail); unrelated to Sổ. |
| `tests/v2/nx07_migration_scope.test.mjs` | 1 | **base/env**: migration220's 75s child deadline and subsequent worker-lifetime failure under concurrent validation. The unchanged candidate passes the same target 1/1 in 33.5s in isolation; all three NX07 named cases emitted passes in the content-only control. The original failure remains counted. |
| `tests/v2/nx154_front_catalog.test.mjs` | 1 | **base/env**: required pre-overlay Git fixture `8db5bb98801a6ac7d067bc9efbf7c885d53b531c` is absent from the snapshot (control 0/1, identical assertion). |
| `tests/qa/nx153_telemetry.test.mjs` | 5 | **base/env**: the same five manifest, ledger, contender and Windows-path failures reproduce (control 12 pass / 5 fail), including absent pinned commit `63f855fcbf65622f42e717c4e9eb816a7bc91f84`. |
| `server/test/nx102_route_census.test.js` | 4 | **base/env**: the same production/adult-control 90s deadlines and follow-on setup/injected-route failures reproduce. The control records `v2bus_already_bound` after outstanding census work (6 pass / 3 fail / 2 cancelled). Its extra strict-empty failure is retained separately, not added to the candidate count. |
| `server/test/nx110_ownership.test.js` | 6 | **base/env**: all six prepared ownership/capture/recovery scenarios reproduce `nx110_run_failed` without the English facts (control 1 pass / 6 fail); the detailed control fails before any actor connects. |
| `server/test/nx111_social.test.js` | 1 | **base/env**: the real rental/eat/ride scenario also returns `NO-GO` in the control (2 pass / 1 fail), with a ride `scenario_failure_Error`. |
| `server/test/nx151_shop_world.test.js` | 3 | **base/env**: the identical three native-uWS boot cases fail in the control (3 pass / 3 fail). The installed native module needs `GLIBC_2.38`; this Debian box has 2.36. |
| `server/test/nx152_workers.test.js` | 6 | **base/env**: the same six uWS worker/probe/abort cases reproduce (control 9 pass / 6 fail), including `i1g_uws_unavailable` from the native-module mismatch. |
| `server/test/nx170_actor_gate.test.js` | 1 | **base/env**: original global census gap is flag-off `POST /v1/friends/redeem`, 62 sequential requests against a real 60-token bucket refilling at 1/s. Owned rows remain 23 resolved / 2 intentional. The first control is 8/8; an unchanged candidate rerun instead fails shared `/v1/shop4` burst setup. The flag-off friends path does not consume the authored facts. The exact original gap was not reproduced in control. |
| `server/test/nx196_platform_gate.test.js` | 1 | **base/env**: original global census sees ambiguous burst business responses (`400 bad_request`) on `POST /v1/interiors`; the same named control fails 7 pass / 1 fail at `/v1/shop4` burst setup instead. Both diagnostics are preserved; owned platform rows resolve correctly. |
| `server/test/nx197_social_gate.test.js` | 1 | **base/env**: original global census sees ambiguous burst business responses on `POST /v1/homes/v2/act`; the same named control fails 17 pass / 1 fail at `/v1/shop4` burst setup instead. Owned social-policy rows retain the expected counts. |
| `server/test/nx203_safety_routes.test.js` | 1 | **base/env**: original shared census reports `/v1/shop4` `burst_setup_failure`, detail `23`, exactly present in the no-English NX196/NX197 controls. Its own full control is 18/18 and focused control 1/1; unchanged candidate replay instead exposes the sequential friends-redeem burst gap. Its 40 safety-policy rows remain 18 resolved / 22 intentional. |
| `server/test/nxzcap_port_room.test.js` | 1 | **base/env**: the control fails the same `groupRealPlayers` assertion, actual 2 versus fixture expectation 0 (0 pass / 1 fail). |

`failure-comparison.json` records the exact failed names, diagnostics and raw control logs. The controls use the same timeout subreaper, making its process-adoption effects explicit. Server timeout cancellations remain failures in the selector event count; native Node summary metrics are preserved in each raw log. Two direct censuses on the no-English control also finish cleanly, with raw data compressed under `census-control-repeat/`. Census failures vary across runs: the report does not claim every control reproduced the identical route/diagnostic. Their real-clock burst/business fixtures are outside the translated fact fields; no content, fixture or timing-policy fix is made here. A separate 600s client-control run ended during NX75 after 24 individual passes: this is partial evidence, not a complete suite pass.

The previously unclassified **I1e**, **NX86** and **Pages** failures do not reproduce on this Linux snapshot: I1e activation is 11/11, NX86 is 6/6, and Pages is 49 pass / 0 fail / 3 existing missing-storage-history skips in both candidate and control. The partial client-control log also contains all three I1e proof passes. Linux `/proc` is available and the I1e detached-child timeout case succeeds. These earlier failures are classified **base/env, not reproduced here**, with attribution limited by the old raw logs being unavailable. The excluded foreign-checkout Pages case is not counted as a pass. See `family-candidate-evidence.json`, `historical-failures.json` and `control-pages.log`.

## Original delivery and provenance debt

The original NYBe implementation `ec0a94493538ad54f348518de10fa5453538e2c5` added only the 76 authored fact translations plus its regression/fixtures and the corresponding SENS1 pin. Meaning, exact accented names, Vietnamese fields and local-legend attribution remain covered by NX129; the negative controls cover certainty, dates, names, number punctuation, placeholders and sentence count. The journal detail selects the existing authored body rather than iterating the facts; the separate service-guide consumer remains NX131's scope. No runtime consumer changes are claimed.

Preserve the original history: the pre-reviewer report was NO-GO for closed-schema rejection and two interrupted selector attempts; those earlier attempts accidentally ran in-memory generation and encountered foreign-checkout tooling. The current follow-up supplies fresh safe completion evidence without relabelling the historical attempts as passes. The old report is retained as `previous-report.md`; its old `$E/...` references belong to the original job and are not claimed to be present here.

The translations leave six stale source anchors: two `gen_so16` `repoAnchors` in `content/v2/so16/art.json`, and two `repo:` hashes in each of `content/v2/jobs_service.json` and `content/v2/fish_river.json`. Their stale values match the verified pre-English hashes; current content hashes are `d3a94bee5271f0b269fd9f3341028e22c691f3a733063422541c337de631db40` (`cong_trinh`) and `ae1bc2ce0143a3b64d6eaa15f9b50b2131824361e1540c52012f8473a14eed82` (`chuyen_cu`). This is acknowledged NYBe provenance debt for NYBd, with the so16 refresh coordinated with its owner. It is not evidence of completed regeneration. `provenance-debt.json` lists all six; the generators, so16/G6 outputs, SENS1 pin, content and reviewer schema are unchanged by NYBeFU.

Lesson: bilingual fact preservation and the i18n scanner must be paired with validation against the closed claim schema. Record exclusions explicitly and let the selector finish before reporting its literal result.

Post-commit acceptance command (same generator guard and three exclusions inherited through the evidence runner):

```sh
node /work/attach/primer/accept_check.mjs --tag NYBeFU --spec /in/task.md --report docs/NX129_REPORT.md --tests-timeout-sec 2400 --out /work/evidence/nybefu/accept.json
```

This original local acceptance selected the report-only follow-up diff; it is additional to the substantive nine-path replay above. Its result is archived in `accept.json`. The original `final-audit.json` describes that pre-repair checkpoint, not the later fixture change.

## Acceptance repair requested after round 1

The box's independent round 1 failed (`/work/evidence/accept/round1.json` and `round1.txt`): 388 pass / 8 fail events / 22 files, with one failure classified new, `tests/voice_qa/fixtures/nx158/lifetime.mjs`. The three files classified preexisting are unchanged: `tests/qa/nx153_telemetry.test.mjs`, `tests/v2/g16a_ingestion.test.mjs` and `tests/v2/nx46_so_release_metadata.test.mjs`. Unlike the guarded local command, the box round did not inherit the three named exclusions; its two generation failures are retained as preexisting evidence, not claimed as safe generation passes.

The new failure was `ESRCH` while asynchronously opening `/proc/<owned-pid>/stat` during NX158's synchronous-parent-exit cleanup. The original helper already rechecked PID existence after `ENOENT` but propagated `ESRCH` from the same process-disappearance race. Its source is byte-identical to the base helper (SHA-256 `b4dbbd6472b2f4a50cd26718c626a99ad79d57a688749bfbf87eef3ec229bb75`). Acceptance reran that helper directly on base, which merely imports its exports; it did not execute the failing lifecycle scenario. That result alone cannot establish an NYBe content regression.

Under the subsequent instruction to repair this specifically reported failure, `lifetime.mjs` now performs its existing PID recheck after either missing-process error. A live PID still returns false, and unrelated filesystem or PID permission errors still propagate. No cleanup assertion, timeout, signal ownership or preexisting test is relaxed. `tests/voice_qa/nx158_pid.test.mjs` deterministically exercises both error codes with a departed and a live PID, plus error propagation. Before the helper edit, it records 3 pass / 4 fail (including the failed parent); afterward it passes 7/7, with no skip or todo. The complete existing NX158 lifecycle case also passes after the change. Evidence: `repair/pid-red.log`, `repair/pid-green.log`, `repair/nx158-after.log` and the preserved base helper `repair/base-lifetime.mjs`.

The three required suites were rerun during repair and pass 26/26, zero skips (`repair/required.tap`). The supplied selector and acceptance runner are unchanged. `ci-serial.json` only supports scheduling and concurrency, so it cannot persist the required named exclusions; the rerun therefore uses the same explicit external guard and exact three exclusions, never executing `gen_so16`. Acceptance rerun results are saved separately under `repair/` so the failed automatic round and previous local success remain available.

STATUS: GO
