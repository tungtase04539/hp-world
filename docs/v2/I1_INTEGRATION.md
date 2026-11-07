## I1 integrated build

This is the I1e internal integration record for owner #18. The internal build is
local evidence only. It is never written to `dist`, the public Pages manifest, or
an upload location.

### Enable and rollback

Use the internal builder with a new absolute evidence directory:

```sh
timeout 600 node tools/v2/internal_build.mjs \
  --out /work/evidence/i1e/internal --json
```

`planI1InternalBuild` starts with the committed public `planBuild` plan and adds
only `tools/v2/i1_internal_manifest.json`. The overlay is inclusion-only; the
public deny, provenance, sign, brand, QA-strip, release-ban, and asset checks
remain in force. The output receipt records the source commit, asset pin,
overlay hash, every output path, size, and SHA-256. A destination must be fresh
and under `/work/evidence/`.

Run the disposable server in its own child process. `--v2=1` sets both
`V2_ENABLED=1` and `config.v2.enabled=true`; `--v2=0` sets both to false. The
child uses memory PGlite, loopback ephemeral ports, generated credentials held
in memory, and no `.env` or production database. Normal startup reports
`g21Runs: 0`. The explicit fixture mode performs G21 dry-run, apply, dry-run,
and repeat-apply before reopening the migrated fixture with `migrate:false`.

Rollback is the explicit-off launch:

```sh
node server/scripts/i1_internal.mjs --v2=0
```

The internal server binds only `127.0.0.1`. `/` and `/index.html` gain `v2=1`
only when the query has no `v2` key. Queries containing `v2=0`, `v2=1`, an
empty value, or duplicate values are served byte-for-byte as source. There is no
public activation path in this integration.

### Feature inventory

The launcher waits for the actual `whenI1Ready(app)` result and checks every
provided service before announcing readiness. The 21 rows discovered in this
tree are:

| Feature | Owner | Provided services | Linked |
| --- | --- | --- | --- |
| abuse | G22 | — | no |
| fleet | G9r | fleet | yes |
| jobs4 | G2d/G3h/G4f/G5gc/G6f | jobs4, shop4CounterAdapter, shop4Learning | yes |
| kite_feats | KF1b | kiteFeats | no |
| rare_items | KF1c | rareItems | no |
| port | G3g | portShips | yes |
| service_jobs | G6f | jobs4Service | yes |
| service_tour | G6g | tourPhoto | yes |
| cups | G17b | clubCups | yes |
| needs | G10 | needs, dailyCosts | yes |
| npc80 | G12c | npcRel | no |
| rep | G17a | rep | yes |
| services | G11 | v2passive, v2services | yes |
| shop4 | G8c | shop4, shop4Queue, shop4Reclaim | yes |
| so | G16c | so | yes |
| world_v2 | G15b | worldV2 | no |
| origin | G18 via game/quest3_world | v2origin | pre-wired |
| homes | G7F via api/homes | homes | pre-wired |
| life | G10 via api/life | life | pre-wired |
| talents | G19 via api/talents | talents, talentV2 | pre-wired |
| quest3 | G18 via api/quest3 | quest3 | pre-wired |

### Fixture cutover

Fresh and legacy fixtures were run through the real `runV2Migration` export.
Each dry-run left the complete dump unchanged; apply matched the exact plan;
the second dry-run had zero data rows and repeat apply had zero rows and zero
receipts. The fresh fixture had zero migrated rows. The legacy fixture had 87
rows and eight receipts, including four eligible shop carts, one home cutover,
nine job XP rows, and 63 Sổ rows. The normal launcher did not run this migration
on startup. Evidence is in `g21-final/g21-fresh.json` and
`g21-final/g21-legacy.json`.

### Local URLs and QA sessions

The launcher returns the actual ephemeral URLs in its ready record:

```text
game: http://127.0.0.1:<ephemeral-game-port>
ws:   ws://127.0.0.1:<ephemeral-game-port>
```

The intended smoke matrix is sequential and uses one I1c CDP owner:

```text
BASE off → BASE off repeat → public-like off → internal explicit-off
→ internal v2 solo → retained solo → internal v2 online → reconnect (unfinished)
```

The smoke runner refuses to start Chromium until host provenance, a fresh
validated internal artifact, and the aggregate off-graph input are all valid.
That refusal occurred in this box, so the I1e smoke browser and online credentials
were not started or persisted. The supplemental client TAP shows at least three browser launches
(A9, club form and E9), violating the one-browser limit; it does not satisfy
this smoke gate. The unchanged diag/tour commands remain ready for a future
owner run after the input gates are refreshed.

The runner is incomplete: current app controls only refresh or open detail;
four-family settlements, service/cup transactions, rental/fuel, shared tills,
needs/home costs, NPC relationship, Sổ fish/food, boards/talent, real reconnect,
public missing-content behavior and tier/viewpoint comparisons still need
implementation and evidence. Its final pass value remains false. Input refresh
alone is insufficient, and no diag/tour image review is claimed here.

### Per-session off evidence and source hashes

The local static graph contains 578 files, zero unknown edges, zero missing
targets, and zero unverified guards. The I1e files changed in this checkout have
an empty intersection with that graph. The cumulative host file list remains
PENDING and therefore cannot be substituted with this checkout's diff.

The default public files remain byte-identical to the dispatch base in this
checkout. Relevant SHA-256 values are:

```text
BASE dc103e510a2c26d5d75177d8edbf6c3941e9bdfa
HEAD 7b2e285e891512031a82ef9940c74481b713e710 (before this documentation commit)
tools/pages_manifest.json 09700376e1e5aec451ac2baed511b66977bab83c0d50d4bf2d9531ffe41e7ebf
tools/v2/i1_internal_manifest.json 48c637f49187f09490218250d814200950ecc8d15bc208111fdefa08d7c25c7b
js/main.js b453aeb09b0550f721e35cd2009a1f207d24d8ce453452d16fdde339c8691a7b
js/npcs.js 9cf42d61dca40c3b41b6c1a0b88f5a0ee43c062fd9f89a3124254b2341e1e6f5
```

The source declares asset pin
`7e488f9fb56ce25704c1598d50683d8f0e1cac23`. That Git object is absent in this
box. Consequently both the public plan comparison and internal plan fail closed
with the existing builder's missing-pin, provenance, brand, and missing-reference
errors. No unchecked local asset was used as a replacement.

Same-commit public planning is exact (1,273 entries and 2,836 equal diagnostics).
BASE versus implementation-commit planning differs at generated version.json
SHA only; neither produces a successful artifact. The raw difference is retained
in public-output-parity/summary.json. R3 still needs the actual pre-I1 behavior
comparison of NPC hiding/startup and main phone/CAPS/quest3 hooks. I1e leaves
those source bytes unchanged; the host must retain V2GATE in BACKLOG and the
release checklist before any public v2 activation.

### Owner and downstream references

This record is for owner #18's local internal preview. B1 capture remains the
separate host handoff in [I1_BOTS.md](I1_BOTS.md), including its schema and
reconciliation rules; this session did not run bots or host soak. H1 starts with
HOST smoke after I1h, and I1soak remains a separate host job.

Remaining release blockers are the refreshed host `I1_FILES`/`I1_PRE` history,
the attachment checksum mismatch, the missing asset Git pin, public-like R3
inertness history, the required one-browser full smoke and image review, the
attached full-suite depth failure, and upstream gameplay seams for geometry and
observations, food proofs, repair/photo/tour providers, solo talent, fishing
cups, and board/talent actions. V2GATE still owns the producer-side public
content gate. These gaps are recorded in `docs/I1e_REPORT.md`.
