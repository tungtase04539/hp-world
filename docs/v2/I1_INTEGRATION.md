## I1 integrated build

I1e is an internal integration surface owned by owner #18. It is a local, loopback-only build and smoke path. It does not change the public Pages manifest, public planner, `index.html`, `js/main.js`, producer hooks, upload, deployment, or release state.

The private build is composed by `tools/v2/internal_build.mjs::planI1InternalBuild`. It delegates policy, provenance, deny, brand, sign, QA-strip, reference, GLB split, and asset checks to the unchanged `tools/build_pages.mjs` planner, then adds only the checked `tools/v2/i1_internal_manifest.json` overlay. It writes a fresh explicit directory under `/work/evidence/`; it refuses an existing output or any planner error. The overlay selects the real v2 content, kit CSS, D1/D2 resources, workers, module dependencies, and wasm companions. I1eFUF records the five blocking classes below; all remain errors. No incomplete tree is exposed as an internal build.

`tools/v2/internal_serve.mjs` binds only `127.0.0.1`. A request for `/` without a `v2` query receives the root-only redirect to `?v2=1`; `?v2=0`, `?v2=1`, and explicit `/index.html` requests return the source bytes unchanged. A public-like option can make `content/v2` unavailable for inertness checks without rewriting any response. The server rejects traversal, hidden path components, non-GET/HEAD methods, and non-loopback hosts.

`server/scripts/i1_internal.mjs` forks a dedicated child. The child owns an ephemeral PGlite database, disposable data directory, loopback game/admin ports, generated credentials held in IPC/RAM, and the process-local `V2_ENABLED`/`config.v2.enabled` decision. Literal `--v2=0` overrides inherited environment state. Normal startup waits for the real `whenI1Ready` composition and checks every discovered feature/provider; missing required features abort. `--fixture fresh|legacy` is the only path that creates a disposable migration fixture. It records dry plan, exact apply, second dry plan, repeat apply, unchanged snapshots, and a re-opened boot with startup migration disabled. Close is idempotent and escalates child cleanup.

The discovered server inventory has 21 entries: `abuse`, `fleet`, `jobs4`, `kite_feats`, `rare_items`, `port`, `service_jobs`, `service_tour`, `cups`, `needs`, `npc80`, `rep`, `services`, `shop4`, `so`, `world_v2`, `origin`, `homes`, `life`, `talents`, and `quest3`. The loopback launcher returned `ready:true` with zero missing provides in both enabled startup and the G21 fixture reopen. Fresh G21 had zero data rows; legacy planned and applied 87 rows, then both the second dry run and repeat apply were zero-row/idempotent. The legacy source remains `partial` only for its documented `no_target:ingredients` metadata.

After the host closes the build/input blockers, local commands are:

```sh
timeout 600 node tools/v2/internal_build.mjs --out /work/evidence/i1e/internal --json
timeout 900 node tools/v2/internal_serve.mjs --root /work/evidence/i1e/internal --port 8177
timeout 900 node server/scripts/i1_internal.mjs
# Disposable fixture cutover is explicit, never normal startup:
timeout 900 node server/scripts/i1_internal.mjs --fixture legacy --out /work/evidence/i1e/cutover-legacy
```

Host (Windows) use: `--out` may be any ABSOLUTE, fresh directory outside the repo working tree and outside `dist/`, `public/`, `docs/` or `_site/` folders, for example:

```powershell
node tools/v2/internal_build.mjs --out C:/Users/Admin/hp-world-work/i1-internal/build1 --json
node tools/v2/internal_serve.mjs --root C:/Users/Admin/hp-world-work/i1-internal/build1 --port 18221
```

A relative path, an existing path, or a path inside the repo is refused.

The static URL is `http://127.0.0.1:8177/`; root redirects retain the caller's query and add `v2=1`. Solo is `http://127.0.0.1:8177/index.html?quality=lite&v2=1&server=off`. For online play use the launcher JSON's actual ephemeral `game`/`admin` ports and set `server=ws://127.0.0.1:<game-port>/play` in the same URL. Never copy session tokens into a URL or report. Off rollback is `http://127.0.0.1:8177/index.html?quality=lite&v2=0` and a restarted server with `node server/scripts/i1_internal.mjs --v2=0`; closing the child removes its disposable database/data. Public source/build state does not participate in the rollback.

The browser runner orders public/off → internal explicit-off (`v2=0`) → internal v2 solo → internal v2 online. A single Chromium is owned by `/opt/box/game-shot.mjs`; each mode uses a separate context serially, with service workers blocked. It retains every app screenshot, page/console/request/HTTP errors, tier/GPU, projection and a completion matrix. Online uses the real local launcher and a generated guest session held in memory. App mounts, refreshes, rejected commands and offers never count as committed gameplay actions. Each incomplete gate names its producer gap or the exact missing receipt. Diag and tour reuse that browser through the unchanged I1c CDP adapter and execute serially even when unrelated resource errors make the smoke fail.

For an unavailable artifact or provenance, use the explicit diagnostic option:

```sh
node tools/qa/i1_boot_smoke.mjs --out /work/evidence/i1efuf/boot --inputs /work/attach/I1e-in --source-diagnostics
```

This loads the source tree and locally supplied assets. It cannot certify the refused artifact, attached asset hashes, historical R3 parity or cumulative integration. The source diagnostic summary remains NO-GO whenever those gates are blocked. I1eFUF final measured results (all four modes `pass:false`, completion matrix 0 of 12, solo origin Start clipped at 640×360, online `/v1/origin` 404, diag fails on missing `audit/herokit_keep_v1.json`, tour 7 FAIL / 1 PASS / 3 subject-unconfirmed) are in `docs/I1eFUF_REPORT.md`.

The off graph test discovers the integration surface from actual files under client/server integration and server feature directories, plus the two explicitly allowed off-graph edits. It checks no unknown/missing edges, every gated edge and `checkOffIsolation`, including rejection of an unallowed main producer edit. Producer assertions match the R3 hook lines. The 192 shop consumer fixtures remain behavioral checks. Two public planner calls on the same tree must be identical; tolerance tests use exact pinned refusal identities only. Changes to unrelated assets/content are deliberately not pinned.

Dispatch server off evidence is `/work/evidence/i1e/server-off/comparison.json`: two BASE runs and final with V2 unset/0 match 116 routes, 5 admin routes, 51 timers, and 19 subscription events/65 callbacks, together with exact HTTP bodies and legacy action frames. Only the two PONG server-time fields at bytes 5–12 are normalized, with their variation proven by both BASE runs and all raw captures retained. The normalized inventory SHA256 is `38a9ca9c54f0e2dc6c1edd3c2e1ca425aca8a594aeb57ca483846147310010dc`.

Historical dispatch measurements above belong to I1e, not a newly supplied pre-I1 tree. The box is a one-commit source snapshot; no ancestry reconstruction or commit-id acceptance check is used. `I1_FILES.json` is PENDING in the actual attach and `I1_PRE_FILES.json` is absent, so R3/cumulative provenance remains NO-GO. V2GATE must add the synchronous content gate before any public build may honor `?v2=1`.

The internal build's five named blockers (measured: exit 1, 222 errors; 2,780 exact base refusals tolerated) are:

| Blocker | Count | Owner / resolution |
|---|---:|---|
| ASSETS_SHA object absent in box | 1 | Host asset storage/provenance; NO-GO without verified pin or explicit attachment fallback. |
| `i1_attached_asset_hash_manifest_required` | 1 | Host/orchestrator must attach a manifest and its independent SHA-256. None supplied here. |
| `assets/v2/d2-icons.json` dangling icon references (including `assets/icons/job-*.svg`) | 209 | D2 icon art/catalog owner. |
| Missing `assets/layouts/*.svg` referenced in `jobs_port.json` / `jobs_service.json` | 10 | G3/G6 content/layout art owners. |
| `content/v2/so16/titles.json:6` brand hit `Street View` | 1 | G16 content owner must resolve wording/provenance. |

The 209 D2 errors include 185 `assets/icons/` references and 24 `assets/icons_d2_gap/` references; `job-*.svg` is the review’s shorthand, not all 209 target names. The unchanged receipt reports `tolerated_base_refusals: {count: 2780, sha256: "5d1f3528a01db2d002afb631084657a720d46242a64dc5c9317ea41240ca2451"}`. Icons, layouts, titles wording and the hash manifest are owner art/content/provenance handoffs outside this patch. Nothing is tolerated by class, path prefix or recomputed baseline. Host-supplied assets remain supported through `--asset-hashes <manifest.json> --asset-hashes-sha256 <sha256-of-exact-file>`. The fallback validates asset pin, schema, required GLBs, byte counts and hashes; it is not a claim that the pinned Git storage object exists. No host hash manifest was found under `/work/attach` for this run.

B1 capture documentation is [I1_BOTS.md](I1_BOTS.md). I1e does not claim an I1g sample or host soak result. `I1soak` remains a separate host activity and is released only after I1g merges. H1's first step is HOST smoke after I1h; it must use the final refreshed cumulative file list and must not infer a result from this box's refused artifact.

Remaining named handoffs: refresh PENDING `I1_FILES.txt/json` and the mismatched attachment checksum, supply pre-I1 producer hashes, close the five build blockers, capture actual committed action/reconnect receipts, and resolve any diagnostic/visual failures from the measured run. The attached recursive runner stops at `tests/fixtures/gfx_xb3/design/XD1/data` because its depth guard is `> 4`; it remains unchanged. The selected suites and E1 are run serially. Transport host geometry, food learning proofs, fishing cup authority and solo talent work-slot seams remain producer-owned gaps.

Release checklist (orchestrator also owns the matching BACKLOG item):

- [ ] Merge V2GATE's synchronous content gate across the existing NPC/main/origin producers before any public build honors `?v2=1`.
- [ ] Refresh I1_PRE/cumulative merge provenance and close R1/R2/R3 aggregate evidence on the actual history.
- [ ] Close internal build/full suites/real-action smoke/online diag-tour gates; then start H1 with HOST smoke after I1h. Keep I1soak separate after I1g.

### I1eFUF host provenance and refusal identity contract

`I1_FILES.json` is merge metadata only: `{status, i1Pre, noibo, tags, merges}`. The smoke checks `status === "READY"`, a 40-character lowercase hex `i1Pre`, and tags `I1a`, `I1b`, `I1c`, `I1d`, `I1f`; it also checks `I1_FILES.txt`, attachment checksums and the cumulative off graph. It does not guess file hashes from metadata or local Git history.

The host may supply a separate optional `I1_PRE_FILES.json` beside `I1_FILES.json`. Schema: a JSON object mapping repository-relative paths to lowercase SHA-256 strings. For R3 it must contain both `js/npcs.js` and `js/main.js`, computed from the **actual pre-I1 bytes** by the orchestrator. Additional path/hash pairs are allowed. Example with placeholder values (replace on the host; never use current source to certify history):

```json
{"js/npcs.js":"<64 lowercase hex characters>","js/main.js":"<64 lowercase hex characters>"}
```

The smoke hashes the supplied file for its provenance receipt and compares each required producer's current bytes with the supplied pre-I1 hash. Absence fails closed with **T4 NO-GO: pre-I1 producer hashes not supplied**; missing keys, invalid schema or mismatched hashes also fail. `refresh_dispatch.py` currently does not emit this file; the orchestrator owns that extension. Synthetic unit fixtures prove the validator, never historical R3 parity.

Refusal tolerance matches only the immutable baseline's exact `(class, path, messageSha256)` identities, including occurrence counts. A new message, path, class or excess duplicate stays an error. ASSETS_SHA and `i1_*` failures cannot be tolerated. Tests compare two public plans on the same tree and graph invariants; they never pin a whole graph/plan or rebaseline unrelated shipped files. Public planner and manifest remain byte-unchanged.
