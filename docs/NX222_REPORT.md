# NX222 — Native Safari audio probe

Measurement: `macOS Safari 27.2 on Apple M5 Ultra, not iOS`. Machine: `Apple M5 Ultra arm64`; session platform `macOS`. Date: 2026-11-12.

The complete table measures all 210 enabled lite assets and all nine context observations. Native Safari decoded every asset. The production Opus probe predicted the result, and all three module contexts unlocked from one native click in each fresh document. The sole finding is informational: three live contexts remained at the end of every repeat.

## Provenance and scope

- Captured BASE and measured source SHA: `f0f47516e1ff2abe7b1259c07a04af97edda6f7e`. Every base comparison uses this pinned commit.
- Branch: `mac/NX222`. Product sources, catalogs, asset pins and system settings were read-only.
- Input archive SHA-256: `c10c6f9c0a59a150a2db6bd55900b369ec1af55daf05d4a1f4876c71af950566`.
- The adjacent checksum was verified before extraction. Absolute paths, parent traversal, links and special tar members were rejected; all 211 manifest file hashes passed (210 audio files plus the deadline helper).
- Catalog storage SHA: `c3e24bd19b5f79b30cd3c4ba2dbe13dafdd778ea`. All 210 files matched catalog bytes and SHA-256 (2,161,462 bytes); all came from the supplied input. The Git-blob fallback was available but unnecessary. No download occurred.
- WRITE_SET: `tools/qa/mac/safari_audio.mjs`, `tests/qa/nx222_safari_audio.test.mjs`, `docs/qa/safari_audio_mac.json`, `docs/NX222_REPORT.md`.
- `CLAUDE.md` and the relevant Safari, A7, A21 and E11 knowledge entries were read. The task’s explicit write set keeps the lesson here.

## Decode observations

| Kind | Enabled / measured | Decoded | Failed |
| --- | ---: | ---: | ---: |
| voice | 150 | 150 | 0 |
| sfx | 47 | 47 | 0 |
| ambience | 13 | 13 | 0 |
| Total | 210 | 210 | 0 |

Every decode failure: none.

Before any gesture, `canPlayType('audio/ogg; codecs=opus')` returned `probably`, and `canPlayType('audio/ogg')` returned `maybe`. `supportsOpus(new OfflineAudioContext(2,1,24000))` returned `true`. The observed all-decode-success result is `true`; mismatch is `false`.

Phase B fetched and decoded sequentially using one shared OfflineAudioContext at 24,000 Hz for all 210 files. Every decoded buffer reported 24,000 Hz; no replacement decoder was needed. Each asset operation has a 15-second bound. Phase A used its own probe decoder and created zero realtime contexts.

## Gesture and context observations

| Owner | Repeats | Minimum to running (ms) | Median (ms) | Stuck at +3000 ms | Created before gesture |
| --- | ---: | ---: | ---: | ---: | ---: |
| main | 3 | 5 | 7 | 0 | 0 |
| board | 3 | 5 | 7 | 0 | 0 |
| life2 | 3 | 5 | 7 | 0 | 0 |

For every owner, each before-click state was `not-created`, each immediate after-handler state was `suspended`, and every final state was `running`. First-running times for each owner were 11, 7 and 5 ms across repeats 1–3. The actual final observation offsets were 3001, 3001 and 3000 ms. The recording subclass captured construction states and every statechange with the page performance clock.

Each repeat used a fresh document, pre-imported all three modules, and one visible button activated through WebDriver Element Click. The trusted native handler synchronously called `audio.initAudio()`, `createBoardSound(audio).play('sfx-chess-clack')`, then `createHobbySound().play('bite')`. There was no await between those calls. Imports constructed no realtime context. Three live contexts were measured at each repeat's end.

## Verdicts and follow-up proposals

(a) WebKit on this Mac decodes the shipped enabled lite Opus: **yes, 210/210** through the production low-tier decoder configuration.

(b) `supportsOpus()` predicts that result: **yes**, true probe and every asset decoded, with no `opus-probe-mismatch`.

(c) The per-module AudioContext pattern unlocks on one gesture on this Mac: **yes**, all three owners were running at +3000 ms in all three repeats. The initial suspended state in the handler resolved within 5–11 ms.

Finding: `multi-context` / `all` — informational, three live contexts after every repeat. A future proposal may evaluate sharing an AudioContext across modules and reducing lifetime/resource overhead. This task changes no production audio behavior and makes no audio quality, audibility or memory claim.

**iOS confirmation stays with the owner’s physical iOS phone. iOS defaults to LITE.** Desktop Safari results do not certify that phone’s decoding, gesture policy or context lifetime limits. There was no canvas, graphics context or GPU measurement; renderer/world diagnostics are not applicable.

## Validation and commands

`OUT=/Users/macstudio/hp-world-work/jobs-out/NX222` and `INPUT=$OUT/NX222-in`. Long commands ran through the supplied `node "$INPUT/deadline.mjs" <seconds> ...` helper; the CLI also has a 25-minute total bound with cleanup time reserved.

| Gate | Command / check | Exit / evidence |
| --- | --- | --- |
| Inputs | SHA-256, safe tar extraction and all manifest hashes within the admission minute | 0; `input-verification.json` |
| A0 | `sw_vers`; `/usr/bin/safaridriver --version`; `node -v` | 0; `env.txt`: macOS 27.2 / build 26B118, Safari 27.2 (22625.2.8.11.9), Node v24.22.2 |
| A1 | `git grep -n -o -E` for every source REQUIRES; absent analyzer; census references | 0; `contracts.txt`; no enumerating census or incidental row needed |
| A2 base-red | `node "$INPUT/deadline.mjs" 300 node --test tests/qa/nx222_safari_audio.test.mjs` before implementation | 1 as required; `base-red-initial.log`; final-source replay `base-red-command.log` / `base-red.tap`: missing tool on clean pinned base |
| A2 final | Same bounded command after implementation and measurement | 0; `final-command.log`, `final.tap`: 14 pass, 0 fail, 0 skip |
| A3 | `node "$INPUT/deadline.mjs" 1800 node tools/qa/mac/safari_audio.mjs --out "$OUT/run" --assets "$INPUT/assets_lite/audio" --repeats 3` | 0; `native-run.log`, `run/result.json`, `run/analysis.json` |
| A4 selection | `node "$INPUT/deadline.mjs" 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base f0f47516e1ff2abe7b1259c07a04af97edda6f7e --json --no-cache` | 0; `test-select.json`: 45/1460 selected, four changed files, full=false |
| A4 run | Same selector with `--run --no-cache` under an 1800-second bound | First attempt 124; exact retry 1; 14 base/env plus nine resolved intermittent cases; literal result below |
| A5 | Exact write set, changed-file brand scanner, Provides and JSON hygiene | 0; `a5.json`, `brands.json`, `provides.json`, `scope.json`, `diff-stat.txt`; four authorized paths, zero brand hits, all five Provides |

The first selector run reached the required 1800-second bound during its final voice-QA file and returned 124 (`test-select-timeout.log`, `test-select-timeout.exit`). It had been delayed by an already-failed I1e fixture whose Linux `/proc` cleanup could not reap its interval processes on macOS. Only those two owned fixture processes were stopped, with no signal to the test worker; the failure remained recorded (`selector-stall-tree.json`, `selector-stall-cleanup.json`). The same exact selector command completed on retry with the owned-fixture cleanup applied promptly (`selector-retry-cleanup.json`). No assertion, fixture or selector source was changed.

The dependency log admission belongs to the dispatcher’s trusted depsd gate; this job did not create or modify dependency markers. A1's references were individual file imports/assertions, rather than directory inventories.

The browser-free regression covers both probe mismatch directions, per-asset decode failures, stuck and early contexts, multi-context information, incomplete/duplicate/unmeasured evidence, import resource inertness, exact ownership, all Provides expressions, and generated harness behavior. The page simulations verify sequential shared-decoder replacement and the synchronous labelled gesture order; native observations supply the actual platform evidence.

After staging the new test, the selected E10 census was rerun under a 60-second bound: two pass / one identical base/env failure for `tests/npc5/nk1b.test.mjs`, with no NX222 host-path or pinned-input hit (`e10-staged.tap`). The final exact A2 command and its TAP reporter repeat both returned 0.

Native run cleanup confirmed DELETE session, stopped the owned safaridriver, and closed the loopback server. One session was created for the final run, with automatic inspection/profiling disabled and autoplay override false. All 210 asset requests returned 200. The only non-200 request was the browser’s unrelated `/favicon.ico` (404). Raw per-repeat context/statechange logs are under `run/attempt-1/`; the generated HTML exists only in memory. Earlier successful raw runs are retained under `run-initial/` and `run-metadata/`. The final run used explicit stable output key order and bounded log cleanup and produced the committed table. No crash/hang retry was needed.

## Selected-test base comparison

Literal completed selector result (45 of 1460 files; full=false):

```text
TEST_SELECT pass=593 fail=23 files=45 ms=1500902 skip=10
```

All seven failing files were replayed in this worktree at the clean pinned base. The four new deliverable files were held outside the checkout, then restored byte-for-byte; `base-clean.txt` and `base-replay.json` record the clean HEAD and restoration hashes. The final regression source was also rerun there and failed on the absent tool as required. Base replay totals: 88 pass / 14 fail. No existing test or fixture was edited.

| Existing selected file | Identical base/env failures | Cause |
| --- | ---: | --- |
| `tests/e10_hermetic_census.test.mjs` | 1 | Existing ungated host path in `tests/npc5/nk1b.test.mjs` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | Linux `prctl` symbol unavailable on macOS |
| `tests/v2/i1e_activation.test.mjs` | 1 | Linux `/proc` census unavailable; same owned fixture cleanup applied |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | Supervisor explicitly requires Linux |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | Linux supervisor/startup requirements |
| `tests/pages/build_pages.test.mjs` | 2 | Existing release source-context refusals in plan and login preflight |
| Total | 14 | Same names and error signatures on base |

The additional nine failures in the completed selector run were intermittent: seven NX87 process-supervisor cases (`ps` one-second timeout, child termination or missing observations), one NX07 startup-control case, and one NX106 `kill EPERM` case. Every one passed in the first selector attempt, in its full-file clean-base replay, and again in a named-case replay on the restored candidate. The three named-case commands exited 0; all nine expected names were present as passing cases. These are recorded separately from the 14 identical base/env failures; they are not claimed to have failed identically on base. Evidence: `base-env-comparison.json`, `base-replay-{1,2,3}.tap`, `candidate-transients.json`, `candidate-transients-{1,2,3}.tap`.

The 23 failures remain in the literal selector result. They do not change the completed native table or the 14 green NX222 tests. Under the Mac task rule, the deliverable is GO; the existing Linux-only and intermittent fixture behavior remains visible for the owner-side Linux CI rerun. No full suite was run.

## NX222 (2026-11-12)

An immediate suspended state inside a native Safari gesture does not establish an unlock failure. Record the first running statechange and the +3000 ms state for each module-owned context. Here the three owners were initially suspended and all reached running within 5–11 ms. The embedded production Opus probe agreed with all 210 shipped lite decodes at 24 kHz on this Mac. Preserve the separate physical iOS phone confirmation and treat the three live contexts as a resource-design follow-up, even when all unlock successfully.

STATUS: GO
