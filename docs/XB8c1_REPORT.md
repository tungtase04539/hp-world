**XB8c1 — API-gated NO-GO, 2026-11-08.** Base is the sole root snapshot `962d4e2b8bc0cab158bdf1563744e7c87b3a1164`, locally tagged `noibo` as COMMON requires. The supplied task explicitly says to stop if a promised upstream API is unusable, and specifically if the card baker cannot share/hand over the one Chromium session. That condition is demonstrated below. This commit records preflight and the blocker; whole-ring scale tooling and measured runtime rows were not implemented after the stop.

`bakeCards(options)` at `tools/gfx/bake_kit_cards.mjs:59` forwards to `runBake`; `tools/qa/gfx/xb2b_probe.mjs:64` accepts only `{out,families,ktx2,all}` and drops caller inputs, key selection and page/session. `bakeSample:76` reconstructs core inputs and `withPage:29` always launches its own Chromium; `withPage:30` closes it before returning. Neither selected ring delta keys nor session handover can be expressed by this API.

The exact guarded failing call in external `preflight/api_pilot.mjs` was:

```js
await bakeCards({
  out, families: [kitRaw.family], all: false,
  page: suppliedPage, inputs: [input], keys: [keys[0]], catalog, maxKeys: 1
});
```

The five caller-option getters were read zero times. `PW_PATH` pointed only to an evidence-side launch guard, which intercepted the actual attempted launch and threw:

```text
XB8C1_BAKER_SESSION_NOT_REUSED: bakeCards attempted chromium.launch despite a supplied page; guard prevented an extra browser
    at Object.launch (.../preflight/guard_chromium.mjs:5:9)
    at withPage (.../tools/qa/gfx/xb2b_probe.mjs:29:29)
    at async bakeSample (.../tools/qa/gfx/xb2b_probe.mjs:83:15)
```

This is an intentional guard rejection proving the API behavior, not an observed Chromium crash or rendered bake failure. API-pilot browser launches=0; no second baker, owner-file repair, runtime schema or fabricated measurements were introduced. Reproduce with `node --max-old-space-size=2048 /work/evidence/xb8c1/preflight/api_pilot.mjs` (exit 1). Evidence: `preflight/api_pilot.json`, `preflight/baker_launch_attempt.json`, `preflight/api_pilot.log`.

Before the failing call, the builder processed `tests/fixtures/gfx_xb8b1/records.json[0]`: one plan, real LOD1 T3/T1 each 16 triangles, LOD2 10 triangles, finite positions and valid indices. The card planner accepted one prepared input and produced nine keys / two sets. Builder wall time was 199.761 ms; planner 6.528 ms. These are small Node functional checks, not ring throughput or GPU measurements. The combined pilot process reached 593,560 KiB max RSS; validation reached 204,640 KiB. No workers or generation buffers remain after the pilot. Full-run memory/queue/spill/evidence peaks were not measured because scale did not start.

Input checks passed: `verify_attach.py` validated all 21 attachments; requires passed 21/21. The Overture CSV is exactly 91,889,960 bytes, SHA-256 `32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11`; the source sidecar is 962 bytes, SHA-256 `65cee6816c4ea0af150d39551a7f5caeff7818bf3e9464589a37bcf3eb97c7c9`. Both match R0b/source pins. Streaming readline counted 437,119 non-header bbox rows; this is not the <=10 km building count. `input_validation.mjs` verified all 16 repo manifest entries using normalized/decompressed content SHA rules and read sectors/roads/graph/water/features/buildings_summary/budget_estimate via `readRing`, without requiring either optional bulk buildings entry.

Existing R0 sectors number 1,632 (A 532, B 1,100), including a 104-sector CITYX subset; WORLD in/partial/out 1,251/65/316. Raw footprints were not filtered/typed after the gate: core/band/A/B/CITYX/invalid/duplicate/water/exact-boundary reconciliation and measured-vs-estimated costs are incomplete. R0b counts/estimates remain labeled references, not measured limits. Three historical pins already differ on dispatch: `tools/gen_cityx.mjs`, `tools/gfx/xb1_lib/data.mjs`, `js/gfx/kits/signature.js`; exact expected/current hashes are retained. R0 payload integrity is verified; current-typing parity with its historical summary is not certified.

Coverage: 0 complete ring cells / 0 eligible ring footprints built / 0 whole-ring card plans / 0 timed bake keys / 0 environment frames / 0 paired legacy cells / 0 paired ring cells. The selected E9 font regression subsequently used one Chromium session, separately from c1; no game or c1 probe session ran. There are no checkpoints to resume. There are no measured remaining calls/tris/MiB, stream-in p95, needCells or numerical deficits. The <=40 bake limit did not select zero delta; delta is unknown. The existing unpublished catalogue (4,989 keys, 108 sets) is not a whole-ring plan.

| Profile | TIERMAP | Share fractions | Existing cell ceiling | Existing LOD1 radius m | c1 verdict |
| --- | ---: | --- | ---: | ---: | --- |
| T3 | 3 | T3 | 20 | 450 | fits:false — missing measurements |
| T2 | 2 | T2 | 12 | 400 | fits:false — missing measurements |
| T2M | 1 | T2M | 6 | 300 | fits:false — missing measurements |
| T1 | 1 | T1 | 6 | 250 | fits:false — missing measurements |
| T0 | 0 | T1 | 4 | 180 | fits:false — missing measurements |

These are failure verdicts in `docs/gfx/xb8c1_ledger.json`, not `RING_BUDGET` literals or measured zero costs. The missing measurements forbid a numerical budget append. The summary (under 64 KiB) records 71 source fingerprints, BUDGET/SHARES/radii/KIT_RENDER hashes, inputs, pilot, missing fields and all five failures. It is explicitly `complete:false`. `docs/gfx/XB8_RING_READY.md` carries the required schema and an explicit NO-GO. XB1R exists; its report-only cellMix table is marked unmeasured because no ring typing ran. The waiver logic was not reimplemented.

Acceptance 1–4 was reread at close. Exact commands, exit codes, logs and remaining failures are in `/work/evidence/xb8c1/self_review.md` and `commands.ndjson`. Acceptance 1 fails: new region/budget/scale tests and implementation were not created after the mandatory API stop. Acceptance 2 fails: full-ring command cannot run without that implementation. Acceptance 3 fails: budget checker and numerical rows do not exist; source hashes alone are not recomputation evidence. Acceptance 4 is incomplete: preservation/allowlist/prefix and waterbfs checks can pass, but no in-page diagnostic, rendering, full acceptance suite or HOST validation is claimed. The current file changes are documentation only; the attached selector is used to identify affected tests instead of executing an unrelated full suite following the primer's test rule.

The runtime budget file is byte-identical to base, with all exports/data intact. All content, R0 tools/data/bundles, gen_cityx/cityx_detail, mapdata, buildings_real, herokit, asset files/pins, runtime radii/flags and release/gameplay remain untouched. No runtime importer or ring payload ships, and no default changes. Preservation is a source-byte proof; flag-off pixel equality was not rendered. Full brand scan exited 1 on two hits in unchanged runtime source; the changed-file scan passed with zero hits and parses JSON (also decompresses generated gzip when present). The selected regression result is `TEST_SELECT pass=112 fail=0 files=11 ms=81166 skip=8` (exit 0); the E9 font raster test used the sole real Chromium session. The eight inherited/input skips do not certify their missing inputs. Node returned exit 0 for the absent new-test glob, but its count is zero and acceptance 1 is FAIL. Details and exact logs are in self-review. No source images, commercial signage, SVG text or external downloads were added.

Upstream action belongs to XB2b: expose selected caller input/key tasks with <=40 enforcement and a borrowed/returned live page/session, without internal core regeneration or closing the shared browser. Redispatch c1 only after a small pilot verifies this contract. Full-ring processing still requires exactly three bounded workers and all geometry; no sampled/extrapolated GO can replace it. The existing full-core bake/verified projection commands and the blocked ring-publication gap are documented in `docs/gfx/XB8_RING_READY.md`; measured time/key, total ring keys, exact ring publish runbook and storage totals remain unavailable. R1 decides assets-storage above 100 MiB gzip, otherwise content/, after a complete measurement. No storage choice was made from R0 estimates.

HOST_REQUIRED checks are separate from this preflight: owner baker fix; complete XB8c1 scale/card plan/environment/paired probe rerun; full texture bake after X0e ingestion; Gate C and XH2; stale-budget `--check` rerun after budget/share/radius/kit changes; XH3 on real GPU and physical phones; R1 storage/LOD decisions. Required GPU commands, not run in BOX:

```sh
node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/diag.mjs --quality lite
node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/diag.mjs --quality full
node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/tour.mjs
```

Record actual tier/GPU and OLED Care state on HOST. After complete measurement, deficits may justify shorter ring LOD1, more HLOD or a later share decision after XH0; no such tuning or runtime expansion is authorized by this stopped proof.

STATUS: NO-GO: upstream bakeCards drops caller ring inputs/key selection and cannot reuse or hand over the one Chromium session.
