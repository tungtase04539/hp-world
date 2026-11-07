## I1 integrated build

I1e is an internal integration surface owned by owner #18. It is a local, loopback-only build and smoke path. It does not change the public Pages manifest, public planner, `index.html`, `js/main.js`, producer hooks, upload, deployment, or release state.

The private build is composed by `tools/v2/internal_build.mjs::planI1InternalBuild`. It delegates policy, provenance, deny, brand, sign, QA-strip, reference, GLB split, and asset checks to the unchanged `tools/build_pages.mjs` planner, then adds only the checked `tools/v2/i1_internal_manifest.json` overlay. It writes a fresh explicit directory under `/work/evidence/`; it refuses an existing output or any planner error. The overlay selects the real v2 content, kit CSS, D1/D2 resources, workers, module dependencies, and wasm companions. The current box cannot produce the artifact because the pinned asset object and several source/resource policy checks are unavailable or failing; no partial tree is exposed as an internal build.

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

The proposed browser branch orders public/off, public-like dispatch `?v2=1`, internal explicit-off, internal v2 solo, and internal v2 online modes with lite quality, frozen time/profile, loopback server, and I1c CDP `openGame`. It is partial and has not run: full action/reconnect coverage must still be implemented. Its capture code retains request sizes/hashes, projection, source/asset errors, feature inventory, and nine real registry app screens without saving credentials. It keeps port, food, transport, service, rental/fuel, shared tills, needs/home cost, NPC/origin, fish-to-Sổ, boards/cups/talent, retained solo, and reconnect completion gates false until real committed action evidence exists. An opened screen or refused command cannot mark those actions complete.

The per-session static evidence currently available is dispatch-scoped: the off graph has 578 files, 15 verified gated edges, and no unknown or missing edges; its allowed changed set is exactly `js/v2/registry.js` and `js/shared/v2/shop_sim.js`. The shop consumer lifecycle comparison covers 192 fixed template/tier/hour fixtures. Producer source hashes and the existing effects at `js/npcs.js:170,187–192` and `js/main.js:909,946` are recorded in `/work/evidence/i1e/producer-source-baseline.json`. Public planner plan/refusal parity is recorded for the same commit/date. These records do not replace the host cumulative I1 merge history or the pre-I1 R3 baseline.

Dispatch server off evidence is `/work/evidence/i1e/server-off/comparison.json`: two BASE runs and final with V2 unset/0 match 116 routes, 5 admin routes, 51 timers, and 19 subscription events/65 callbacks, together with exact HTTP bodies and legacy action frames. Only the two PONG server-time fields at bytes 5–12 are normalized, with their variation proven by both BASE runs and all raw captures retained. The normalized inventory SHA256 is `38a9ca9c54f0e2dc6c1edd3c2e1ca425aca8a594aeb57ca483846147310010dc`.

Source anchors are root `BASE=3b93d186230a208e6e687a089c1861860167f1cd` and the separately inspected noibo SHA `300f0e0f24be64a01473503cf4f086ef0e3829d7`. The public planner parity hash is in `/work/evidence/i1e/proof/public-plan-parity.json`; the current `ASSETS_SHA` object `7e488f9fb56ce25704c1598d50683d8f0e1cac23` is absent from the local repository, so no internal receipt or pinned GLB hash set is claimed. `source-manifest.json` and `available-v2-inputs.json` under the same evidence directory record the changed source and available authored v2 input hashes. The public-like R3 requirement is zero added producer behavior versus the actual pre-I1 baseline; that behavior comparison remains unproven. V2GATE must add the synchronous content gate before any public build may honor `?v2=1`.

B1 capture documentation is [I1_BOTS.md](I1_BOTS.md). I1e does not claim an I1g sample or host soak result. `I1soak` remains a separate host activity and is released only after I1g merges. H1's first step is HOST smoke after I1h; it must use the final refreshed cumulative file list and must not infer a result from this box's refused artifact.

Remaining handoff items are the orchestrator refresh of `I1_FILES.txt`/`I1_FILES.json` and attachment checksums, the missing asset object and planner resource/policy issues, one successful internal build, one-browser full smoke with honest completion actions, unchanged online diag/tour image review, and the mandatory recursive suite runner's fixture-depth repair. The existing producer gaps for transport geometry/observation, food learning proofs, and fishing cup authority remain owner handoffs. R1 behavioral shop proof and R2 injectable world-table cache are covered by the dispatch tests; R3 public inertness is recorded as a baseline requirement and remains un-certifiable until host provenance is refreshed.

Release checklist (orchestrator also owns the matching BACKLOG item):

- [ ] Merge V2GATE's synchronous content gate across the existing NPC/main/origin producers before any public build honors `?v2=1`.
- [ ] Refresh I1_PRE/cumulative merge provenance and close R1/R2/R3 aggregate evidence on the actual history.
- [ ] Close internal build/full suites/real-action smoke/online diag-tour gates; then start H1 with HOST smoke after I1h. Keep I1soak separate after I1g.
