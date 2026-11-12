# NX218: deterministic thunder and gust events

Implementation SHA: ec0b3359048b2ff10ae15e9bc81d196597a4db90
Pinned base SHA: f0f47516e1ff2abe7b1259c07a04af97edda6f7e
Branch: mac/NX218
Report generated: 2026-11-12T11:13:59.529Z
Evidence directory: /Users/macstudio/hp-world-work/jobs-out/NX218

## TASK 1-4

1. Added js/audio/weather_sfx.js, version weather-sfx/1. Gusts use a local seeded stream with a separate salt, minimum wind .45, the 40-to-12 second interval, and +/-30 percent jitter. Both schedules preserve their prefixes. The controller uses revision-relative real time, the existing lightningSchedule and read-only planThunderCues, the shared intensity threshold, and the same max(600, age+120) horizon growth. Revision changes reset plans and diagnostics. A monotonic observation watermark prevents replay after backwards clocks; stale cues are counted and dropped. Thunder and gust event calls omit position. info returns a snapshot of revision, fired counts, dropped count and lastGainDb. Disposal stops updates; the RAF installer follows rendered weather and cancels its queued frame.
2. audio_game.js adds exactly one import and installWeatherSfx({audio}) call. Seed 0 matches the graphics installer's default. Removing those two lines reproduces SHA256 4a06b00e58a52e0d32f1d56162b9430be4c47095ce423eccae28e87c80bd41a7 from the committed base fixture.
3. Both tests and fixtures were written before production changes. Accepted base red is the missing adapter plus the two unexplained weather events. The final identical test files also run against pinned-base production and its Git index; their before/after hashes are recorded, and every candidate file and the staged tree are restored afterward. Final result: 16 pass, 0 fail, 0 skip, 0 TODO. Coverage includes a 600 s trace, growth through 1320 s, minimum intensity, revision changes after earlier playback and during a new pending delay, joins/jumps/rewinds, custom catch-up, gust wind changes and randomness traps, fake RAF cancellation, import isolation, source hash and every Provides regex.
4. Census covers all 47 enabled SFX and 13 enabled ambience entries. It lexes actual quoted literals, excludes the three live consumer comparisons, and verifies four existing loops that select by catalog ID. Regex drift, unknown allowlist events and unexplained orphans fail. Newly produced allowlisted events only emit NX218_STALE diagnostics. No additional orphan was wired.

Adapter import isolation preloads the existing vendored engine, as the XB4d contract does, and initializes Node's lazy Headers globals before installing spies. A cold engine import already draws UUID randomness. The fresh adapter evaluation adds no random draw, timer, listener, AudioContext, fetch or global write; creation/disposal also leaves the spies untouched. audio_game.js is inspected as source in this test and is never imported there.

## Commands and exits

All commands used bounded timeouts. BASE was recorded before edits; OUT was set to the evidence directory and pipefail enabled for acceptance runs. Exact primary commands:

```sh
timeout 300 node --test --test-concurrency=1 tests/audio/nx218_weather_sfx.test.mjs tests/audio/nx218_event_coverage.test.mjs
timeout 900 node --test --test-concurrency=1 tests/audio.test.mjs tests/a7_audio.test.mjs tests/a21_ambience.test.mjs tests/audio_review.test.mjs tests/gfx_gbg3_audio.test.mjs tests/net/audio_feel.test.mjs tests/audio/nx136_thunder.test.mjs tests/gfx_xb4d_lightning.test.mjs tests/gfx_xb4d_contract.test.mjs tests/e10_hermetic_census.test.mjs
timeout 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base f0f47516e1ff2abe7b1259c07a04af97edda6f7e --json --no-cache
timeout 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base f0f47516e1ff2abe7b1259c07a04af97edda6f7e --run --no-cache
timeout 2700 node /Users/macstudio/hp-world-work/jobs-out/NX218/selector_extended.mjs
timeout 900 node /Users/macstudio/hp-world-work/jobs-out/NX218/selector_continue.mjs
timeout 210 node tools/check_i18n_js.mjs --ci
timeout 90 node /Users/macstudio/hp-world-work/jobs-out/NX218/scope_audit.mjs
timeout 15 git diff --stat f0f47516e1ff2abe7b1259c07a04af97edda6f7e
```

| Check | Exit/result | Evidence |
|---|---|---|
| A1 original production / final identical tests on pinned-base production | 1, intended missing module and weather orphans; 0 skip/TODO | base-red-initial.tap, base-red.tap, base-red.exit, same-test-hashes.json |
| A1 final | 0; 16 pass, 0 fail/skip/TODO | final.tap, final.exit |
| A2 prescribed command | 1; 9 identical base/env failures | regress.tap, base-regress-finaltests.tap, base_comparison.json |
| A2 with repository register preload | 1; 91 pass, one inherited E10 failure | regress-registered.tap, base-regress-registered.tap |
| A3 JSON selection | 0; full=false; 342/1461 files | selector.json, selector-json.stderr |
| A3 first run | 124; timeout after 16 NX218 checks passed, before server group | selector-attempt1.log, selector-attempt1.exit |
| A3 second prescribed run | 124; reached the server group after all 16 NX218 checks passed | selector-attempt2.log, selector-attempt2.exit |
| A3 extended run | 124 at server/test/so_v2.test.js; all earlier groups completed | selector-attempt3.log, selector-attempt3.exit |
| A3 continuation | 1; 31 files, comprising the interrupted server tail and all earlier server failures | selector-continuation.log, selector-run.exit |
| A3 complete file coverage | 342/342; zero omissions, same grouping/preloads/concurrency/assertions | selector_coverage.json, selector-frozen-inputs.json |
| A3 failed cases on pinned base, same grouping/preloads | 1; 33 candidate failure cases matched, 15 files | selector-base.log, base_comparison.json, base-commands.json |
| Focused gateway candidate/base repeats | candidate 1, base 1; same 3 failing assertions on both | nx140-candidate-replay.tap, nx140-base-focus.tap, nx140-focus-restore.json |
| A4 fake clock | 14 thunder, 26 gusts; all errors <=50 ms | thunder_trace.json, trace_summary.json |
| A5 brands/scope/Provides | 0 brand hits; only WRITE_SET; 7/7 Provides and behavior | scope_audit.json, scope-stat.txt, scope-status.txt, final.tap |
| A5 i18n | candidate 1, base 1; 9657 findings in both, zero new findings | i18n.log, base-i18n.tap, base_comparison.json |

Two prescribed CLI attempts exceeded their 1800-second command windows. An additional 2700-second run recomputed the same selection, asserted full=false, and called the same exported runTests function with its original grouping/concurrency. It completed every non-server group and the first 192 server files, then was interrupted at server/test/so_v2.test.js. The final 31-file continuation reruns the interrupted server tail and every earlier server failure. The union is all 342 originally selected files, with zero omissions. The candidate remained byte-identical to the staged source snapshot, and hashes are checked before and after continuation. No assertions or tests were removed or relaxed.

An existing I1e process-cleanup assertion fails on this host and leaves two timer-only fixture processes alive. Only those verified descendants were stopped after their assertion had failed, allowing the runner to continue. The failure remains recorded on candidate and base. Cleanup identities and actions are in selector-attempt1-fixture-cleanup.json, selector-attempt2-fixture-cleanup.json, selector-fixture-cleanup.json and base-fixture-cleanup.json. No assertion, environment gate or selected test was removed.

All candidate failures are classified individually as base/env in base_comparison.json with the matching base location, name, cause and error codes. These include the inherited E10 host-path census, missing loader behavior in the exact A2 invocation, and the selected host-specific fixture failures. The first base batch passed two gateway replay checks that failed on the candidate. Focused full-file repeats then failed the same 3 assertions on candidate and pinned base: replay verification in both injected-fault cases and child-rss-ceiling at resource-baseline in the valid-sequence case. Only run-unique process IDs in /proc/self/task paths and the gateway evidence-directory suffix are normalized; raw messages remain in the artifacts. The registered A2 invocation exercises the changed XB4d contract successfully. Linux CI remains responsible for its normal post-merge rerun. No edit outside WRITE_SET is needed for NX218.

The index content tree is restored after base replay. The initial tree restore cleared the worktree's sparse-checkout flags, so the 12,441 flags for already-absent tracked paths were restored as index metadata without removing or writing working files. The staged content tree remained identical. The later focused replay saves and restores these flags explicitly. index_sparse_restore.json, nx140-focus-restore.json and the final scope audit record the corrected state.

Literal selector output (the final TEST_SELECT line is the completed 31-file continuation; selector_coverage.json proves all 342 original files were executed across the bounded runs):

```text
TEST_SELECT_INFO base=f0f47516e1ff2abe7b1259c07a04af97edda6f7e changed=7 selected=342/1461 full=no graph_ms=1792 parsed=4499 reparsed=4499
TEST_SELECT pass=169 fail=12 files=31 ms=207067
```

## Coverage census

| Kind | Enabled entries | Produced | Owned allowlist | Unexplained |
|---|---:|---:|---:|---:|
| SFX | 47 | 34 | 13 | 0 |
| Ambience | 13 | 13 | 0 | 0 |

The four dynamic rows are vehicle.cyclo:moving, vehicle.wet:moving, weather.rain:tin and weather.rain:umbrella. Each matches its existing wantedLoops.add path. port.horn has consumer comparisons but no emitting literal, so it is explicitly allowlisted. Twelve ambience IDs appear in the layer content; ambience-thunder is covered by JavaScript literals and the shared planner. weather.lightning and weather.gust are produced by the new adapter and are absent from the allowlist.

| Catalog ID | Event or ambience ID | Census | Producer or explanation |
|---|---|---|---|
| `sfx-accept` | `quest.accept` | PRODUCED | js/audio_game.js:21 |
| `sfx-bicycle-bell` | `vehicle.horn:bicycle` | ALLOWLIST | Player bicycle bell has no gameplay event producer; the district bell uses an ambience ID. |
| `sfx-book-close` | `ui.quest.close` | ALLOWLIST | Quest panel closing has no catalog audio hook yet. |
| `sfx-book-open` | `ui.quest.open` | ALLOWLIST | Quest panel opening has no catalog audio hook yet. |
| `sfx-brake` | `vehicle.brake` | PRODUCED | js/audio.js:460 |
| `sfx-bus-horn` | `vehicle.horn:bus` | ALLOWLIST | Traffic currently emits car or motorcycle horn events; a bus producer is pending. |
| `sfx-button` | `ui.button` | PRODUCED | js/audio.js:404 |
| `sfx-camera` | `job.photo.shutter` | PRODUCED | js/ui/photo4.js:161 |
| `sfx-car-horn` | `vehicle.horn:car` | PRODUCED | js/traffic.js:719 |
| `sfx-complete` | `quest.complete` | PRODUCED | js/audio.js:404 |
| `sfx-cyclo` | `vehicle.cyclo:moving` | PRODUCED | js/audio_files.js (dynamic) |
| `sfx-delivery-bag` | `job.delivery.pickup` | ALLOWLIST | Delivery pickup does not emit this catalog event yet. |
| `sfx-dog` | `district.dog` | ALLOWLIST | No dog ambience actor or event source is currently authored. |
| `sfx-engine-start` | `vehicle.mount:start` | PRODUCED | js/audio.js:404 |
| `sfx-engine-stop` | `vehicle.dismount:stop` | PRODUCED | js/audio_game.js:9 |
| `sfx-fan` | `shop.fan` | ALLOWLIST | No fan source placement or event source is currently authored. |
| `sfx-foot-puddle-01` | `player.footstep:puddle` | PRODUCED | js/audio.js:404 |
| `sfx-foot-puddle-02` | `player.footstep:puddle` | PRODUCED | js/audio.js:404 |
| `sfx-foot-puddle-03` | `player.footstep:puddle` | PRODUCED | js/audio.js:404 |
| `sfx-foot-stone-01` | `player.footstep:stone` | PRODUCED | js/audio_files.js:367 |
| `sfx-foot-stone-02` | `player.footstep:stone` | PRODUCED | js/audio_files.js:367 |
| `sfx-foot-stone-03` | `player.footstep:stone` | PRODUCED | js/audio_files.js:367 |
| `sfx-foot-tile-01` | `player.footstep:tile` | PRODUCED | js/audio_files.js:367 |
| `sfx-foot-tile-02` | `player.footstep:tile` | PRODUCED | js/audio_files.js:367 |
| `sfx-foot-tile-03` | `player.footstep:tile` | PRODUCED | js/audio_files.js:367 |
| `sfx-gust` | `weather.gust` | PRODUCED | js/audio/weather_sfx.js:69 |
| `sfx-impact-car` | `collision.vehicle` | PRODUCED | js/traffic.js:1382 |
| `sfx-impact-person` | `collision.pedestrian` | PRODUCED | js/npcs.js:277 |
| `sfx-jump-land` | `player.land` | PRODUCED | js/main.js:589 |
| `sfx-knock` | `job.delivery.knock` | ALLOWLIST | Delivery arrival does not emit a knock event yet. |
| `sfx-level` | `player.levelup` | PRODUCED | js/audio.js:404 |
| `sfx-map` | `ui.map.open` | ALLOWLIST | Map opening has no catalog audio hook yet. |
| `sfx-marker` | `ui.map.marker` | PRODUCED | js/audio.js:404 |
| `sfx-money` | `wallet.credit` | PRODUCED | js/life2.js:96 |
| `sfx-moto-horn-01` | `vehicle.horn:motorcycle` | PRODUCED | js/audio.js:404 |
| `sfx-moto-horn-02` | `vehicle.horn:motorcycle` | PRODUCED | js/audio.js:404 |
| `sfx-moto-horn-03` | `vehicle.horn:motorcycle` | PRODUCED | js/audio.js:404 |
| `sfx-notify` | `ui.notify` | PRODUCED | js/audio.js:404 |
| `sfx-page` | `ui.quest.page` | ALLOWLIST | Quest page changes have no catalog audio hook yet. |
| `sfx-rain-tin` | `weather.rain:tin` | PRODUCED | js/audio_files.js (dynamic) |
| `sfx-rain-umbrella` | `weather.rain:umbrella` | PRODUCED | js/audio_files.js (dynamic) |
| `sfx-ship-horn` | `port.horn` | ALLOWLIST | The audio router accepts this event, but no gameplay source emits it; the distant horn uses an ambience ID. |
| `sfx-shop-bell` | `shop.enter` | ALLOWLIST | Shop entry has no catalog bell event hook yet. |
| `sfx-shutter` | `shop.open` | ALLOWLIST | Shop opening has no catalog shutter event hook yet. |
| `sfx-tea` | `job.tea.pour` | PRODUCED | js/phone/quan.js:155 |
| `sfx-thunder` | `weather.lightning` | PRODUCED | js/audio/weather_sfx.js:68 |
| `sfx-wet-tires` | `vehicle.wet:moving` | PRODUCED | js/audio_files.js (dynamic) |
| `ambience-bicycle-bell` | `ambience-bicycle-bell` | PRODUCED | content/audio |
| `ambience-crane-01` | `ambience-crane-01` | PRODUCED | content/audio |
| `ambience-crane-02` | `ambience-crane-02` | PRODUCED | content/audio |
| `ambience-harbour` | `ambience-harbour` | PRODUCED | content/audio |
| `ambience-horn-far` | `ambience-horn-far` | PRODUCED | content/audio |
| `ambience-market` | `ambience-market` | PRODUCED | content/audio |
| `ambience-park` | `ambience-park` | PRODUCED | content/audio |
| `ambience-rain` | `ambience-rain` | PRODUCED | js/audio.js:332 |
| `ambience-station` | `ambience-station` | PRODUCED | content/audio |
| `ambience-street` | `ambience-street` | PRODUCED | js/audio_files.js:74 |
| `ambience-thunder` | `ambience-thunder` | PRODUCED | js/audio_files.js:159 |
| `ambience-water-01` | `ambience-water-01` | PRODUCED | content/audio |
| `ambience-water-02` | `ambience-water-02` | PRODUCED | content/audio |

## Trace and limits

Seed 0, revision 37, duration 600 real seconds, 16 ms clock steps. All 14 planned thunder cues and 26 gusts fire exactly once. Maximum absolute thunder error: 15.628735 ms; gust error: 15.875255 ms. Every thunder row records atS, firedAtS, errMs and gainDb. These measure deterministic event emission, not recorded playback latency.

gfx2 is opt-in. Without gfx2 the thunder remains audio-only; this feature is not gated on the graphics flag. No separate browser/GPU run was performed and no visual or performance result is claimed. gainDb is reported only: audio.event currently has no gain parameter. Omitting position avoids the short-range effects panner.

## Provides and scope

All 7 Provides regexes pass and their behaviors are exercised by the new tests: version, createWeatherSfx, installWeatherSfx, gustSchedule, shared planThunderCues, game installation and the allowlist fixture. The pre-edit source dependency gate passed 14/14 checks. Trusted depsd owns merge-marker admission; no markers were synthesized.

Changed code is confined to the 7 implementation/test/fixture paths plus this report. The sole incidental edit is adding js/audio/weather_sfx.js to the XB4d consumer allowlist; every other byte of that test matches the pinned base. audio.js, audio_files.js, audio_catalog.js, lightning.js and thunder_cues.js remain unchanged. No content, assets, i18n baseline, dependency installation, child agent, push, deployment, release, recording or external paid API was used. Commit metadata is retained in commits.txt.

## Follow-ups

Wire the remaining owned orphans in later scoped work: `vehicle.horn:bicycle` (future), `vehicle.horn:bus` (future), `ui.quest.open` (future), `ui.quest.close` (future), `ui.quest.page` (future), `job.delivery.pickup` (future), `job.delivery.knock` (future), `district.dog` (content), `shop.fan` (content), `shop.enter` (future), `shop.open` (future), `ui.map.open` (future), `port.horn` (future).

Applying the planner's gainDb requires a future gain argument in audio.js and the file audio path. Existing base/env fixture failures remain for the host/CI owners; they were reproduced rather than changed in this task.

## NX218 (2026-11-12)

Reuse the revision-relative lightning planner for sound timing and advance the observation watermark through inactive samples. This keeps clock corrections, resumes and revision changes from replaying old cues. Validate catalog producers through emitted literals and current dynamic loop paths, and exclude consumer comparisons. Keep stale allowlist entries diagnostic so future event wiring can proceed independently. Import isolation needs an explicit baseline for the pre-existing engine and host lazy globals. Base replay must preserve sparse index flags as well as the staged content tree.

STATUS: GO
