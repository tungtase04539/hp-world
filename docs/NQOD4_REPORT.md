# NQOD4 — ngoại hình NQ qua HTTP trên toàn bản đồ

Base: `fd2f4cebd71697e63c15c2f1d143f015914359d7`; branch: `mac/NQOD4`. D1 merge `0b3b31223` is a verified ancestor of that base. Asset pin: `0120be106238e95d8db230ce960061a1defa15ec`. Final commit SHA is recorded in the external `commit.json` beside this report.

The look code travels through authenticated HTTP, independently of the unchanged eight appearance bytes. Remote N1 selects the wearer's own gender, preserves locomotion and sitting, suspends club cosmetics, and restores them when the look clears. Existing kit buffers carry the far colors. Pending looks survive until ENTER; LEAVE removes them before netId reuse.

## Endpoint

| Request | Default OFF | ON |
|---|---|---|
| GET/HEAD `/v1/nq/look` | Authenticated `{enabled:false,looks:[]}` | `{enabled:true,self,looks:[{netId,look}]}`; no query keys |
| POST `/v1/nq/look` | 503 `nq_look_off`, before body parsing | Exactly `{look}`; 256-byte body limit; same look is a no-op; `none` deletes |

Authentication and the actor safety gate match nq_board. Read/write account buckets are .4/s burst 6 and .2/s burst 3. GET returns the nearest 128 other active wearers in the requester's channel within `AOI.RADIUS_MAX`; an inactive requester gets no rows. Only look codes and integer netIds leave the server. The 20,000-entry RAM map has no database or timers; a lazy sweep at most once per minute expires wearers offline for over 30 minutes and retains reconnects.

## Local source and lifecycle

Priority: `game.nqLookSource()` (NQOE), then D1 `costumeOverride()` plus `readSavedNqLook(storage)`. The pinned base has no `js/nq/role/outfit.js`, so there is no static D2 import. No rig methods are wrapped and no location/indoor condition gates the look. The GPU fixture selects a local female student through D1's public API; the actual poller observes and POSTs that selection.

The look poller starts lazily after createInstallation when net.nqLook exists; `loadLookSync:null` disables it. Viewing requires NQ installation, whose default flag is false. It is independent of the board sync flag. Its unref timer ticks at 1 Hz, disposes when the installation is disposed, and discards in-flight results from an old connection epoch.

POST changes debounce for 1 s and stay at least 2.1 s apart. Live reconnects reassert non-none looks; GET self mismatches heal them. GET cadence is 12±2 s, with unknown ENTER probes at least 3 s apart. 429 waits 30 s; network/5xx waits 15 s, doubling to 5 min.

## Compatibility matrix

| Client | Server OLD | Server OFF | Server ON |
|---|---|---|---|
| Old client | Base look, 0 look requests | Base look, 0 look requests | Base look, 0 look requests |
| New client, NQ installed | Base look, ≤1 GET per connection; retry next connection | Base look, 10 min recheck, no POST | HTTP look sync, own-gender N1, kit fallback colors |
| New client, NQ off | Base look, 0 requests | Base look, 0 requests | Base look, 0 requests |
| Solo/offline | 0 requests | 0 requests | 0 requests |

## Validation

A0: all pinned-base contracts pass; the real D1 override survives setOutfit(0). The dependency marker in `dependency.log` is emitted by the local ancestor verification. The clash census contains only existing D1 look symbols. A1: every census hit has a decision; no test pins the remote-avatar API key set.

A2: 22 client cases pass in plain Node and with register preload; 9 server cases pass, with zero fail/skip/todo. Both new test files fail on base by assertions (roleplay guard green), with zero skip/todo/timeout. Evidence: `base_red.tap`, `client_plain.tap`, `client_a2.tap`, `server_a2.tap`.

A3: PASS, eight tier/look cases and nine compatibility cases, 0 failures. Final captures enforce authoritative server gender, local female/student contrast, main-scene draw counts and worker asset provenance. Early harness attempts are archived separately and excluded from these results.

## Native GPU captures

ANGLE Metal on Apple M5 Ultra; actual tier and renderer are stored per row in `remote/remote.json`. Each NQ URL resolves to the same-LOD, same-pin cong_so stand-in for that gender. Full/lite source hashes and sizes are recorded there. The ordinary base client and changed client use this identical asset handler. All eight cases have dressed Idle/Walk/Run/Sit and marker-only 60 m captures. All nine compatibility cases have zero NQ pageerror/console.error; OLD new client has one GET, OFF one GET/no POST, and old clients/NQ-off/solo have zero look requests.

| Tier | Look / remote gender | Costume asset | Clips | Max sole mm (standing/walking/running) | Main draws none → dressed | Frame p50/p95 ms none → dressed | Textures none → dressed |
|---|---|---|---|---:|---|---|---|
| 3 | hs / male | `assets/n2/nq_hs_male.glb` | Idle, Walk, Run, Sit | 7.27 | 430 → 431 | 16.0/23.3 → 17.0/23.8 | 329 → 338 |
| 3 | hs_bow / female | `assets/n2/nq_hs_female.glb` | Idle, Walk, Run, Sit | 21.17 | 434 → 440 | 16.4/23.5 → 16.9/22.8 | 349 → 350 |
| 3 | hsw / female | `assets/n2/nq_hsw_female.glb` | Idle, Walk, Run, Sit | 21.26 | 440 → 441 | 16.2/22.4 → 16.6/22.5 | 352 → 363 |
| 3 | cn / male | `assets/n2/nq_cn_male.glb` | Idle, Walk, Run, Sit | 7.20 | 431 → 440 | 16.7/22.2 → 16.6/22.1 | 356 → 365 |
| 3 | le / male | `assets/n2/nq_le_male.glb` | Idle, Walk, Run, Sit | 6.78 | 439 → 433 | 17.0/23.4 → 16.6/22.5 | 364 → 367 |
| 3 | le / female | `assets/n2/nq_le_female.glb` | Idle, Walk, Run, Sit | 21.10 | 434 → 439 | 16.8/22.9 → 16.7/25.1 | 373 → 381 |
| 1 | hs_bow / female | `assets_lite/n2/nq_hs_female.glb` | Idle, Walk, Run, Sit | 21.25 | 482 → 482 | 16.5/22.6 → 16.2/22.1 | 299 → 299 |
| 1 | le / male | `assets_lite/n2/nq_le_male.glb` | Idle, Walk, Run, Sit | 6.74 | 478 → 478 | 15.9/22.9 → 16.2/22.3 | 310 → 315 |

Main-scene counters are captured immediately after renderer.render(scene,camera), before the compositor resets the counter. Timings are 60 RAF samples on the shared host, with the normal frame cap and live traffic; they are observations, not a controlled performance certification. Unit checks separately prove unchanged kit attribute layout and draw count when look colors change. D5 extras factory calls are verified once per change; its final meshes and final NQ artwork remain NQOE certification work.

The local viewer is a female `nq_hs` wearer in each ON row; remote gender is asserted independently against server-restored n1_gender. Every asset request is observed at the static host, including asset-worker requests. PNGs use `remote/t<tier>-<look>-<gender>-<pose>.png` plus none/60m and compatibility captures.


A4: named server regressions: 46 pass, 0 fail/skip/todo. Named client regressions: 1388 pass, 1 inherited failure, 17 skip, 7 TODO (1413 cases). CD12Rc's source hash mismatch reproduces identically on the pinned base; E15's known TODO also reproduces there. i18n has the same 9050 diagnostics on base and HEAD, with zero added/removed diagnostics; owner-file count differs because the new modules exist. Brand grep: 0 hits. Full suite was not run.

Selector run completed after a recorded 20-minute Mac-wide slot wait:

`TEST_SELECT pass=5772 fail=49 files=489 ms=3377477 skip=22`

The 49 original failures are fully accounted for in `base_comparison.json`: 36 reproduce on the pinned base on this Mac, nine census failures are fixed by the 16/0/0 rerun, and four source-provenance checks pass after the authorized local code commit (10/0/0 across NX111/NX112). Those provenance checks read Git HEAD blobs, so a dirty tree containing new files cannot satisfy them. Code checkpoint: `bbae13d17c7985fccc9433f055e4fdc72b593736`; the final amendment changes only this report.

The fuzz resource ceiling is variable on base: OS peak RSS 1015.25/1050.34 MiB in two original-helper runs, versus HEAD 1048.27/1046.50 MiB; the unchanged limit is 1024 MiB. Base and HEAD both reproduce `child-rss-ceiling` at `resource-baseline`, with zero protocol faults and closed DB/connections/sessions/timers. No limit or test logic was changed. Evidence: `nx140-{base1,base2,head1,head2}-memory.json` and the ordinary test TAPs.

`SELECTOR_FULL_SKIPPED`: the incidental adapters registry reaches 68 tests (>40), so the final selector requests FULL. The task forbids the full suite. The unmodified selector exports `buildGraph`, `reach`, `modesOf`, `stemOf`, and `stemHits` produce the 498-file per-file union in `selection_per_file.json`. Beyond the original 490-file selection, the QA delta passed 10/0/0, including the existing headless `tests/v2/fixtures/nxjc/rendered.test.mjs` browser fixture; five further files passed `TEST_SELECT pass=50 fail=0 files=5 ms=1991`. The named client/server regressions also ran. No FULL run was started.

The Linux `/proc` I1e helper failed identically on both trees and left its own children alive. Only descendants started by this job were SIGTERMed after recording ancestry and working directories; see `owned_i1e_cleanup.json`. Both original runs continued; no other job's process or port was touched.

A5: PASS: 13 WRITE_SET files plus three incidental census files (six changed lines total). Protected paths are byte-identical; all Provides match; branch mac/NQOD4. See a5.json and provides.json.

## Incidental

Six changed lines in total, caused solely by registering the new endpoint; no assertion or classifier logic changed:

- `server/test/fixtures/nx102/routes.json`: two authenticated GET/POST inventory rows for `/v1/nq/look`.
- `server/test/fixtures/nx102/adapters.json`: two probe rows, using GET and harmless POST `{look:"none"}` with the real account limiters.
- `server/scripts/route_census.mjs`: one existing test-server configuration line gains `NQ_LOOK_ENABLED:'true'`, as the board fixture already does for its own flag.

The original selector encountered the missing classifications; the corrected complete NX102/NX211 census rerun passes 16/0/0. These edits use the task's CENSUS INCIDENTAL allowance and do not enable the production flag.

## Child-safety (DOT1 rule 10)

`roleplay.js` (OUTFITS and banned words), ACTION.OUTFIT, all eight appearance bytes, `protocol.js`, and `codec.js` are byte-identical to base. The look wire contains no role, name, free text, age, or coordinates. Existing authentication/age/playtime gates remain authoritative.

Residual risk: a map-wide student silhouette can imply school affiliation to other viewers, including minors. The kill switch is `NQ_LOOK_ENABLED=false` by default. Owner question for release review: hide student looks from under-18 viewers? This job leaves that policy decision to the owner and keeps the release flag off.

## Release note

NQOF owns enabling `NQ_LOOK_ENABLED` at the single owner-approved web+server deployment. No push, deployment, release, server restart, dependency installation, or child agent was used in this job. GPU assets are pinned stand-ins and do not certify final Meshy outfit art or D5 extras geometry.

## KNOWLEDGE (for NQOF)

- Enable NQ installation and the server look flag together at the approved release; board sync is independent.
- Local source priority is the NQOE hook then D1 override/saved look; D2 was absent on the pinned base.
- Look HTTP is separate from appearance bytes, roleplay outfits and school/interior location.
- Old servers get one GET per connection; disabled servers recheck after ten minutes.
- Install the D5 factory before wearers; NQOE must certify final full/lite outfit assets and extras (D4 used same-pin cong_so stand-ins).
- Review the residual student-silhouette risk and under-18 viewer question before enabling.

## NQOD4

Lesson: validate the server's authoritative gender field and capture the main scene's render counters; page ResourceTiming omits asset-worker fetches. Source provenance, fake-rig unit tests and native renderer captures prove different parts of the integration.

STATUS: GO
