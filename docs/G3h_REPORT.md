# G3h report — port indexes, solo adapter, lobby, and G2/G14 integration

Baseline is the dispatch snapshot tagged `g3-base` at `00f2017ee91f81c9855968f495ebfe8ec6ba9f26`. Inputs were read from `/work/attach/G3h-in/`; `inputs-sha256.log` records the supplied SHA256 verification. No dependency was installed and no asset was copied or committed.

G3h stopped at the mandatory G2 envelope gate in APPROACH_G3.md §8.3. The shared G3 recorder accepts finite fractional timestamps, and `normalizeLog` preserves them. The real G2 runner in `js/jobs4/runner.js:12` computes `Math.floor(now() - started)`. A real runner round trip therefore changes the recorded envelope:

```text
200.375  -> 200
1101.875 -> 1101
```

`reactionMs` remains fractional while `atMs` changes, so the complete `{atMs,reactionMs,kind,payload}` envelope is no longer the recorded evidence. The failure is reproduced through both the real G2 solo service and the real G2 PGlite service. G3_RULES/APPROACH_G3 requires stopping and reporting this mismatch; G3h cannot edit the upstream runner, rewrite timestamps, or substitute a mock.

The work completed before the stop is deliberately limited:

- `js/shared/v2/jobs/port/index.js` exports a frozen `portPlugins` mapping for exactly `boc_xep`, `lai_cau`, `hoa_tieu`, and `tho_han`, with no `ca_tau` plugin. It also provides the small table-context adapter required by the four existing real plugins.
- `tests/v2/g3h_contract.test.mjs` proves the frozen mapping and exercises the real G2 solo runner until the lossless-envelope stop gate.
- `server/test/g3h_roundtrip.test.js` reaches real G2 offers, accept, finish, migration 221, task settlement, wallet and XP reads through PGlite, then proves the same runner loss. The diagnostic log is incomplete and pays zero money/XP.
- `tests/v2/fixtures/g3h_envelope.json` contains the finite fractional recorder inputs used by both paths.

The solo ca_tau adapter, ordinary mount index, lobby, lobby CSS, G14 frame composition, stage shooter, and client composition document were not created after the hard stop. This avoids claiming an integration that cannot preserve the required evidence.

Contract verification passed all 55 REQUIRES. The final Provides check passed only `portPlugins`; `portMiniGames`, `mountPortJob`, `mountShipLobby`, and `createSoloPortJobs4` are absent because their feature files were not safely implementable after the gate. See `requires-final.log` and `provides-final.log`.

The own behavioral base-red proof is in `base-red.json` and the two per-file logs. Both new tests are red on `g3-base` because the G3h index is absent. On the candidate, the mapping test passes, while the solo and online round-trip tests fail at the required fractional timestamp assertion. Candidate logs are `final-focused-v2-final.log` and `final-focused-server-final.log`.

Other verification results (the mandatory `cd server && npm test` ran serially for 32 minutes and was interrupted at the stop boundary before its 239-file runner produced a final summary; its raw partial log is retained as `shared-server.log`, so no full-server PASS is claimed):

- `node --check` passed for all three changed JavaScript test/index files.
- `git diff --check g3-base` passed.
- `node tools/waterbfs.mjs` passed all five reachability checks; this is independent of the unbuilt G3h UI.
- The v2 and client runners each used test concurrency 1 but accidentally overlapped with one another; this deviates from the requested serial suite order and is recorded as an unfulfilled gate, with no timing/performance claim. The full v2 suite reported 1085 tests / 1071 pass / 2 fail / 12 skip. Its inherited failure is `G3c stage rectangles: portrait gauges, four bracket labels, predictor and controls never overlap`; its second failure is the new G3h runner gate. The full client suite reported 2186 tests / 2074 pass / 9 fail / 102 skip. All nine client failures reproduced on base by name: `J5 corridor sites...`, `all shipped VI/EN keys...`, `E10 every pinned Git...`, `E15 allowed shader statements...`, `E3b A...`, `X0aF parity...`, `X0a all static shader targets exist`, `every J11 CSS rule excludes the desktop HUD`, and `two generator runs produce byte-identical checked-in outputs`. Raw output is in `shared-v2.log` and `shared-client.log`; the matching base reproductions are `base-g3c_layout.log`, `base-a9_trees.log`, `base-d5_brand.log`, `base-e10_hermetic_census.log`, `base-e15_vehicle_lamps.log`, `base-e3b_buildings.log`, `base-gfx_capture_gate.log`, `base-gfx_patch_audit.log`, `base-j11_phone_fit.log`, and `base-j12b_spots-final.log`.
- `tools/ci_brand_grep.mjs` retained its pre-existing `js/gfx/profile.js:4: iPhone` hit and added no exception. The changed G3h files contain no brand hit.
- `tools/qa/g3h_shots.mjs` was not present because the stage and mounts were not created. No custom G3h Chromium session, G3h game shot, or performance claim was made. The inherited G3c layout test launched Chromium within its suite and again for the baseline comparison; those sessions are not G3h/G14 integration evidence. `node tools/diag.mjs` was not run because there is no G3h runtime to diagnose. Per-profile scene budgets are `N/A — no renderer was built` for T3, T2, T2M, T1, and T0.

The follow-up handoff is explicit. I1 must wait for a lossless G2 runner before passing `portPlugins` into the ordinary path; no global loader, phone, or boot wiring was changed. G14 frame/kit integration and H1 GPU/budget review remain unstarted. G6g's shared ship planner and G3g's server authority were not edited or substituted. G20's wallet remains the real G2 wallet path; no parallel wallet was introduced.

The changed-file scope is limited to the four new allowlisted files plus the required EOF handbook section and this report. No upstream, G3g, migration, loader, generated file, asset, dependency, or forbidden project-control file was changed.

STATUS: NO-GO: G2 runner floors fractional G3 event timestamps
