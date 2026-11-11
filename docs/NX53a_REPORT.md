NX53a / NXLd implements shared shop4 navigation and authoritative presence in
the three permitted production files. The dedicated behavior tests pass, but
integration is NO-GO: the required change to `js/shared/interior.js` invalidates
G4b's generated `source.roomSourceHash`, whose output is explicitly read-only
for this task. The four required merge-log attestations are also absent from
the flattened box history. No out-of-scope file was changed to hide either issue.

Base recorded before edits: `06ad4705143b2cbd550d4ea67a59ea95f00929a3`
(the box root commit, subject `base`). The task's inspected upstream
`0ed513bc29fc3bdec6c5f07badfd125d2079e228` is not substituted for that base.
Evidence: `/work/evidence/nxld/`; test-first commit `ab77e3c`, implementation
commit `676fe7c`. CPU/Linux only, supplied dependencies, no assets, no browser
or GPU work, no package installation, sub-agents, push or deployment.

The first production change followed a real migrated PGlite join test. With
base code, the assertion expecting `{x:-1.2,y:0,z:3.5,yaw:90,node:0,seatId:null}`
fails on `pose === undefined`, before the dynamic graph import. The base's
transport defaults are `x=2,z=7,cell=0`. Both the initial red and a later replay
of the complete test against the exact base retain that behavioral failure;
neither uses an import-error fallback or skip. Logs: `a1-base-red.log` and
`a1-final-on-base-red.log`; replay identity: `base-replay-integrity.json`.

`shop4_room.js` imports only the three pure shared DTO modules. Each shop type
builds all four levels together and caches frozen rooms sharing the same frozen
node array. Ordinals contain entry, sorted points, sorted seats, then retained
row-major lattice cells. Active masks describe each level independently;
geometric reachability includes restricted anchors and selection checks are
separate. The shared neighbour export supplies the authority's actual edge
predicate and the future client traversal surface.

| Runtime type | Smallest spacing (m) | Stable nodes | Reachable active anchors L1/L2/L3/L4 |
| --- | ---: | ---: | --- |
| banh_da_cua | 0.5 | 316 | 12/17/22/26 |
| nem_hai_san | 0.6 | 288 | 12/17/22/26 |
| banh_mi | 0.5 | 150 | 11/14/17/19 |
| tra_da | 0.5 | 165 | 8/13/18/22 |
| ca_phe | 0.6 | 244 | 11/16/21/25 |
| sua_xe | 0.6 | 161 | 6/8/10/12 |
| chup_anh | 0.5 | 237 | 9/11/12/13 |
| tap_hoa | 0.75 | 114 | 7/13/17/20 |
| sap_cho | 0.5 | 134 | 7/10/11/11 |
| quan_ao | 0.5 | 230 | 8/11/14/14 |

All active anchors are reachable in every row; all node counts are at most
384. `graph-matrix.json` includes all forty rows, active counts and edge counts.
The test uses pinned projections of the existing NX50/51/52 literal oracles,
not attachment reads or production-generated expectations. It independently
rotates inflated polygon corners and clips whole segments, comparing every
node, active mask, edge and spacing candidate. A diagonal corner case found
during development now has exact clipping plus samples no more than 0.1 m
apart. Rectangle inflation and room-edge clearance are 0.3 m; the x=0 apron
seam remains open. Only an endpoint anchor's containing solids can be ignored.
Synthetic sealed and oversized rooms verify hard failure with type, level,
spacing, node and missing-anchor diagnostics, without fallback or dropped anchors.

Authority resolves level from the holder's account, defaulting the missing row
to L1 and applying `usableLevel`: fronts reach L4 and stalls cap at L3. Zero
usable level fails `location_closed`. Optional injected tables avoid content
reads; the default loader is dynamically imported/called only inside an open
shop4 branch. A fresh-process probe rejects all content/v2 reads while importing,
creating and resolving non-shop rooms; A2 also checks image import coverage.

Shop joins explicitly store entry node 0 in the existing integer x/z/cell
columns on insert and conflict update. Poll/rejoin normalizes the current
account's inactive node under its existing account lock. Other stale occupants
project to entry until their own poll/rejoin, preserving raw coordinates and
avoiding another account lock. Direct snapshot reads remain read-only.

Seat moves acquire the same `pg_advisory_xact_lock(hashtext($1))` namespace as
join, with `$1='interior:'+location`, after the existing account lock. They
re-read live membership, effective level, current node, selection, geometric
edge and same-room occupancy before writing. Occupancy excludes the caller and
rows with `expires_at <= now`; leave/expiry require no seat store or migration.
The real PGlite contenders test produces exactly one winner and one
`seat_occupied`, traces lock-before-occupancy ordering, then verifies leave,
expiry equality and shard isolation. PGlite serializes its transactions; this
is SQL/behavior evidence, not a live PostgreSQL contention certification.

Move packet keys stay `action,x,z,cell`; no client version/pose/level is accepted.
Shop moves decode the existing cells, require an active selectable neighbour,
and bypass the old storage-distance check. A real `banh_mi` move crosses
ordinal `23 -> 24`, from `{x:23,z:0}` to `{x:0,z:1}`. Shop snapshots add only
`shopKit` and person `pose`; raw x/z/cell and `presence()` retain the SQL wire
values. Non-shop snapshot keys and movement remain unchanged. Place output
adds exactly `lotKind` and `kitMaxLevel`, verified using actual returned rows.
NXLe owns future client/rendering work; no M2 or Gate B/C claim is made.

Validation commands and results:

- A1: `timeout 900s node --test --test-concurrency=1 tests/v2/nx53a_shop_room.test.mjs`.
  `a1-final.log` (repeat after A3) and `a1-final-candidate.log`: 14 pass, 0 fail,
  0 skips. It includes 40 real joins, all codecs, exact entry/seat poses,
  owner/visitor policy, malformed moves,
  inactive nodes, holder upgrades, capacity/shards, closing and lease expiry.
- A2: `timeout 900s node --test --test-concurrency=1 server/test/interiors.test.js server/test/shop4_boot.test.js server/test/ops_static.test.js`.
  `a2-final.log`: 13 pass, 0 fail, 2 existing Windows-only skips.
- A3: `timeout 1800s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run`.
  `test-select-run.log`: selected 212/1277 files, `full=no`; exit 124 at 1800 s
  during `server/test/erase_inflight.test.js`, with no final TEST_SELECT line.
  Completed groups: root 369 pass/3 fail/2 skips; v2 605/17/2; Pages 68/0/5;
  other 78/0/14. `original-group-results.json` preserves these separate counts.
  `timeout 1800s node /work/evidence/nxld/run-selected-continuation.mjs` runs
  only the interrupted and remaining 91 selected server files through the
  selector exported runner. `test-select-continuation.log` finishes exit 0:
  `TEST_SELECT pass=509 fail=0 files=91 ms=1741803 skip=10`.
  These are continuation counts, not a fabricated summary for the timed-out
  original command. `timeout 1200s node /work/evidence/nxld/run-selected-prefix.mjs`
  separately replays the 33 disjoint selected server files preceding the
  interrupted file. `test-select-prefix.log` finishes exit 0:
  `TEST_SELECT pass=168 fail=0 files=33 ms=627046 skip=2`.
  All 124 selected server files therefore completed with 677 pass, 0 fail,
  12 environment skips. Completed non-server groups plus these disjoint
  server replays total 1,797 pass, 20 observed failures and 35 skips; that
  arithmetic is not a literal output line from the timed-out selector.
  Eighteen observed failures reproduce on BASE, one is the new G4b scope
  conflict, and the planner failure passes stable reruns as explained below.
  The final selector JSON confirms the same 212-file set (`selector-final-audit.json`).
  No whole-suite command was run.
- A4: `timeout 120s node tools/ci_brand_grep.mjs --json` exited 0: 866 runtime
  files, zero hits and zero stale exemptions (`brand-final.json`). A separate
  `scanBrandText` run over six changed JS/MJS/JSON files found zero hits
  (`changed-brand-scan.json`). The final diff, new-file inventory, allowlist,
  source contracts and reread of A1–A4 are recorded in `self_review.md`.

The new G4b failure is reproduced by
`timeout 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g4b_data.test.mjs`:
candidate 4 pass / 1 fail (`candidate-selected-g4b-data.log`), exact base 5 pass /
0 fail (`base-selected-failures-g4b-data.log`). `g4b-blocker.json` proves the only
generated JSON delta is `source.roomSourceHash`, from
`a483192c7302a96ed80f65858aca7c4a93f52731eb0209cf9a430f100945fdfc` to
`1a6bc3f31f765f17ffb8bc061217f29578c726a70312de0f6f6bd3f704bd76ac`.
All other generated values are identical. The integration owner must regenerate
`content/v2/jobs_food_look.json` with the existing G4b generator and verified
inputs in a scope that permits that output; this task cannot change it. Evidence
`g4b-required-followup.patch` shows the exact one-line generated delta and was
kept outside the repo.

Six earlier selected failures reproduce on exact base: E10 census's existing
host-path input, XB2a's ao_geometry/dialects import boundary, SENS1's crane source
hash, G3a/G3c's portrait predictor rectangle, and I1d's missing queue card. Logs
`base-selected-failures-1.log` and `base-selected-failures-2-harness.log` use
the selector's register harness. An earlier incorrect replay without register
is retained as `base-selected-failures-2.log`; its Three import error is not
used to classify any failure.

The remaining NX21 failures also reproduce on exact BASE with
`timeout 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx21_port_isolation.test.mjs`:
`base-nx21-sequential.log` has 35 pass, 12 fail, 0 skips. Every failing name
matches the selected run: two imported G3a/G3c cases, ordinary consumers, six
positive mutation controls, their parent aggregate, source export and matrix.
The predictor clipping message and dependent matrix assertion match. This
valid sequential replay replaces the earlier OOM-killed attempt as evidence.

The I1e planner failure was caused by committing while its two planBuild calls
were running: the original diff shows both `ab77e3c` and `676fe7c`, with old/new
interior.js content. With a stable HEAD, the exact BASE and candidate each pass
1/1 with zero skips under
`timeout 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-name-pattern='I1e public planner is deterministic on this tree and tolerance accepts only pinned identities' tests/v2/i1e_proof.test.mjs`.
Logs: `base-i1e-planner-stable.log`, `candidate-i1e-planner-stable.log`;
`stable-replays.json` records identical before/after HEAD for each run. This is
a transient validation error resolved by stable reruns, not an inherited failure.
Earlier simultaneous heavy replays caused two OOM kills; those interrupted
logs are retained and are not used as inheritance evidence. All final heavy
replays ran sequentially without additional OOM kills. Named failure decisions
and exact commands are in `selected-failure-audit.json`.

All sixteen source REQUIRES pass on both base and candidate; all nine Provides
pass on candidate. The four REQUIRES_LOG checks fail on base: the exported Git
history contains only `base`. `required-merge-log-check.json` preserves those
results. No merge attestation is fabricated from report prose.

Append-ready knowledge notes (KNOWLEDGE.md stays read-only): “NX53a/NXLd đưa
navigation shop4 vào js/shared/shop4_room.js, dùng DTO food/service/retail thuần.
Ordinal cố định giữa L1–4; node 0 là entry, encode x=n%24/z=floor(n/24), cell=0.
Client dùng shop4Neighbours và selectable chung; authority lấy level của holder,
khóa interior namespace khi chọn ghế và kiểm occupancy sống trong transaction.
Snapshot thêm shopKit/pose, giữ nguyên tọa độ transport. Sửa nội dung
js/shared/interior.js cần sinh lại source.roomSourceHash của G4b theo quyền tệp;
NXLe sở hữu nối client/render và kiểm hình ảnh.”

STATUS: NO-GO: required interior.js fields invalidate read-only G4b generated provenance; required merge-log attestations unavailable in box history.
