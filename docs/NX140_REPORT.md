# NX140 / NXYe — gateway sequence fuzzing

STATUS: NO-GO: native child startup RSS high-water exceeds the unchanged 1024 MiB engineering cap; separate resource-bound review required.

The complete normal run passed all 60 message-order cases, decoded all 15,877
frames and preserved canary health. Its OS RSS high-water was 1,082,638,336 bytes
before the first client, exceeding the 1,073,741,824-byte cap by 8,896,512 bytes.
The final targeted command remains red. This is the job's resource gate; the
three unrelated selected-test failures reproduce on pristine base and are
listed separately as `base/env`.

## Provenance and scope

Source/base SHA: `ad37da55eb9216e1214e1d3bed643e2f106bee81`; branch `mac/NXYe`.
Read-only input hashes and all six REQUIRES pass in `audit-base.stdout`.
The helper provides `export async function runGatewaySequenceFuzz(options)`.
Only the new test, helper and this report change. Gateway, validator, codec,
protocol, transport, shared helpers, main wiring, schemas and dependency files
remain unchanged. No reproducible production crash or unhandled exception was
found, so no conditional production fix is included.

Evidence root: `/Users/macstudio/hp-world-work/jobs-out/NXYe`. Verified inputs
were extracted there under `attach/NXYe-in`. `ATTACH` denotes that directory,
`PRIMER="$ATTACH/primer"`, and `BASE_SHA` denotes the source SHA above. The
runner's native runtime is Node v24.22.2, arm64. `TMPDIR` and
`NX140_EVIDENCE_DIR` point into the evidence root; `HPW_NO_DEPLOY=1` applies to
selector and baseline commands. No dependency installation, external service
traffic, live server operations, deployment, push, child agent or GPU work was
used. Browser shots, rendering diagnostics and capacity certification are N/A.

## Harness contract

The allowlisted helper is both an import-safe API and its guarded child entry:
`process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href`.
The parent spawns it using `process.execPath`, records exit/signal and stream
byte counts, enforces a deadline, and owns termination in `finally`.

The child uses the full 48-entry `FEATURES` list plus one observer feature
inserted immediately before `game/gateway`. It wraps the plain `app.ws.route`
object at `/play` before gateway registration. Clean handlers execute the real
production bodies. `createLogger({level:'error',stream})` is passed through
`bootTestServer(over,{log,features})`, replacing that helper's silent logger.
Real transport `websocket handler threw` records, uncaught exceptions, unhandled
rejections, logger errors and stderr bytes all affect the result.

Production invitation checks remain enabled. The real invitation service
creates one-use fixture invitations, which the real HTTP guest endpoint
consumes. HTTP `/v1/join` issues real tickets; WELCOME issues real resume
credentials. No successful authentication, session, verifier or policy decision
is forged. Test configuration selects the real `ws` transport, in-memory DB and
scratch data directory. A barrier holds a completed real player query to make
auth-pending ordering deterministic; final admission checks still run normally.

Listeners are installed before every send. Every generated frame is encoded
and decoded with the production codec before transmission. Credentials and
account identifiers stay in child memory; evidence uses symbolic references and
account aliases. HTTP and WebSocket destinations are loopback only, and HTTP
redirects are rejected. Cleanup releases barriers, terminates sockets, awaits
pending real chat/report and persistence work, explicitly ends admitted
sessions, stops the real server and closes its DB in `finally`.

## Fixed experiment and observable policies

Seed: `0x01405eed` / `20995821`; plan digest
`d1079bfb34c449e82af7285c6e040d7f0f68aa9c23b142b17d51d7862d970de6`.
There are 15 families per batch, one warmup batch, three repeated fixed-size
batches and a preliminary fault probe. Every batch has 3,947 case frames;
canary and setup traffic are counted separately. The final normal run recorded
16,426 actions, 15,877 generated/decoded frames, 209,122 payload bytes and a
74-byte maximum frame. At most four clients were simultaneously connected.

| Family | Required observation |
| --- | --- |
| STATE / READY before HELLO or join | `CLOSE.POLICY`; invalid counter increments; no new session/avatar and no world movement |
| HELLO while auth is held | duplicate counted while `st=auth`; STATE/READY ignored; no early session; final real admission remains single |
| HELLO after WELCOME / READY | `RATE.BAD_MSG_CLOSE` duplicates produce `CLOSE.POLICY`; original session remains unique |
| Duplicate READY | exactly one activation and CHAT_MODE notification; pre-READY movement ignored |
| Close during auth / reconnect | no ghost session; fresh HTTP ticket admits normally |
| Concurrent resume replay | exactly one WELCOME; replay gets AUTH/BAD_RESUME; old connection gets DUPLICATE; same avatar resumes after close |
| Rotating resume flood | real issued credentials, per-account BACKOFF/RATE, then consumed-credential AUTH failures; no extra avatar |
| STATE / ACTION / PING / preset CHAT floods | explicit rate drops, BACKOFF, `CLOSE.RATE` and session end under existing sustained-abuse policy |
| Applicable REPORT flood | first report accepted, explicit REPORT_CODE.RATE replies, one durable report row, active connection retained according to policy |
| Seeded mixed stream | real READY/STATE/ACTION/PING/CHAT/REPORT interleave; observable chat/report throttling and generic rate drops |

Constants are imported from shared protocol, `RATE` and `GW`. The existing
unexported gateway threshold is pinned at 501 drops in 10 seconds; it is never
tuned. A timeout is always a failure and is never treated as enforcement.
Opcode order and case sizes match across all four batches. Credentials, netIds
and spawn-dependent payloads are rebound to real issued state during replay;
the trace also preserves concrete payload fields and exact server receipt order.

Flood size is 640 frames; ceilings are 1,024 frames/case, 20,000 frames/run,
24,000 actions/run and 512 bytes/frame. Budgets: 2,500 ms/wait, 8,000 ms/case,
120,000 ms/child, 170,000 ms/whole harness including bounded reduction and
10,000 ms/cleanup. A separate authenticated canary stays below RATE.PING and
gets an acknowledged action between the first 80 and remaining 560 frames of
each flood. The normal run had 62 PONGs, 24 action acknowledgements, zero canary
failures, four successful post-batch health requests and final cleanup of
0 connections / 0 sessions / 0 timers with `dbClosed=true`.

## Red controls, green protocol evidence and replay

The regression file was written before the helper implementation. Production
remained byte-identical to base throughout. Setting
`NX140_NEGATIVE_CONTROL=throw` deliberately makes the clean-run assertion fail
with `NX140_INJECTED_THROW`; setting it to `reject` fails with
`NX140_INJECTED_REJECTION`. Both final commands exit 1 for the intended observed
fault, rather than a missing import or timeout. These are injected faults,
not reports of a crashing base gateway.

The synchronous wrapper first calls the real message handler, then throws;
the transport catches it and the real logger reports it. The asynchronous
wrapper first calls the real handler, then returns a rejected promise. Both
trigger on one valid pre-auth PING. Final controls recorded:

| Injected control | Handler throws | Unhandled rejections | Uncaught exceptions | Child exit | Verified one-frame reduction |
| --- | ---: | ---: | ---: | ---: | --- |
| synchronous | 1 | 0 | 0 | 1 | False |
| asynchronous | 0 | 1 | 0 | 1 | False |

Each result records the single triggering frame and its deletion-control
outcome. Resource-red deletion controls are explicitly unverified; their
failures are retained and make the standard self-check red. No minimality or
clean-run acceptance is claimed when that control fails. Earlier development
configurations produced complete green runs, but those do not certify the final
strict startup bound. With no injection, all final protocol cases pass and all
exception counters are zero, while the aggregate remains resource-red.

`runGatewaySequenceFuzz({seed,evidenceDir,replay:{caseName,omit}})` replays one
family with real authentication. Failure reduction preserves the failure
category, keeps setup and tries at most six candidates within the whole-run
deadline. The helper reports unreproduced stateful failures rather than claiming
minimality. Resource-baseline failures are classified separately and are not
mislabelled as a crashing protocol sequence.

Full redacted traces and observations are in each `trace.json.gz`; JSON results
include counters, action indices, minimized replay and raw memory samples.
Final negative controls: `nx140-O8RWhF/result.json` and
`nx140-pq69LE/result.json`. Complete non-injected case evidence:
`nx140-kZXwoD/result.json` and its compressed trace.

## Memory, baseline breach and outstanding review

The caps remain 1,024 MiB RSS and 64 MiB retained heap growth, within
NEED_MB=4096. Both sampled RSS and OS process high-water RSS are checked. The
initial unrestricted child already measured 1,774,666,656 bytes RSS at boot
(`nx140-1nt3QC/result.json`); this original failure is preserved.

Engineering child settings are pinned in evidence:
`--expose-gc --max-old-space-size=128 --max-semi-space-size=4 --v8-pool-size=1
--wasm-num-compilation-tasks=1 --liftoff-only`. They bound VM/compiler work for
this CPU harness and make no production performance claim. No threshold was
raised. Native startup high-water still varies above the fixed cap before any
client. Heap/native compiler work is a plausible area for follow-up; this job
does not claim to have isolated the underlying native allocation cause.

GC runs at boot, after warmup and after each cleaned batch. Non-canary sessions
are explicitly ended before retained-session judgment; only the canary remains.
Startup purge timers expire normally, so decreases are accepted and growth is
forbidden. Fixture account rows and the production recent-avatar cache remain
in the in-memory DB for this bounded run. Raw samples include RSS, heap,
external/array-buffer memory, OS high-water, live resources, connections,
sessions, avatars, tracked timers and pending auth.

| Cleaned checkpoint | RSS bytes | Heap bytes | Connections/sessions/avatars | Timers |
| --- | ---: | ---: | --- | ---: |
| warmup-cleaned | 897340656 | 60841136 | 1/1/1 | 51 |
| batch-1-cleaned | 897930528 | 62707584 | 1/1/1 | 49 |
| batch-2-cleaned | 637850936 | 64826040 | 1/1/1 | 49 |
| batch-3-cleaned | 639424040 | 66081768 | 1/1/1 | 49 |

Retained heap growth is 5,240,632 bytes, below 64 MiB. Maximum sampled RSS is
901,027,560 bytes. The already-over-cap startup high-water is 1,082,638,336 bytes.
This is an engineering bound failure, not evidence of gateway capacity or a
reproduced gateway leak.

Owner question / follow-up NX140-RESOURCE: separately review the native startup
memory baseline and whether a different engineering ceiling or a separate DB/VM
bootstrap change is justified. This package retains 1,024 MiB and NO-GO until
that review; no off-allowlist workaround is included.

## Commands, results and inherited failures

Every command has separate stdout, stderr and exit files under the evidence
root. The common primer and attached primer are byte-identical (SHA-256
`db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`).

| Exact command (with the environment above) | Result / evidence |
| --- | --- |
| `node "$ATTACH/deadline.mjs" 60 node "$ATTACH/audit.mjs" base "$BASE_SHA"` | exit 0; `audit-base.*` |
| `NX140_NEGATIVE_CONTROL=throw node "$ATTACH/deadline.mjs" 90 node --test --test-concurrency=1 --test-name-pattern='seeded valid sequences' server/test/nx140_gateway_seq_fuzz.test.js` | expected exit 1, injected throw marker; `red-final-sync.*` |
| Same command with `NX140_NEGATIVE_CONTROL=reject` | expected exit 1, injected rejection marker; `red-final-async.*` |
| `node "$ATTACH/deadline.mjs" 300 node --test --test-concurrency=1 server/test/nx140_gateway_seq_fuzz.test.js` | exit 1; 1 pass / 2 resource-related failures; `targeted-delivery.*` |
| `node "$ATTACH/deadline.mjs" 1800 node "$PRIMER/test_select.mjs" --base noibo --json` | exit 0, full selection; `select-noibo-final.*` |
| `node "$ATTACH/deadline.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE_SHA" --json` | exit 0, full=false, 23 files; `select-delivery.*` |
| Same source-SHA selector with `--run` | exit 1; `selected-final.*`, controller records exact command and cleanup |
| `node "$ATTACH/deadline.mjs" 600 python3 "$NX140_EVIDENCE_DIR/base_compare.py"` | wrapper exit 0; pristine-tree proof and exact child commands in `base-tree-proof.json`, `base-env-command.json`, `base-pages-command.json`; child tests exit 1 as expected |
| `node "$ATTACH/deadline.mjs" 120 node "$ATTACH/audit.mjs" final "$BASE_SHA"` | exit 0; `audit-final.*` |

Literal final selector line:

`TEST_SELECT pass=305 fail=5 files=23 ms=524117 skip=1`

The initial selector also completed: `TEST_SELECT pass=304 fail=6 files=23 ms=681259 skip=1`.

On this host `noibo` resolves to `3f9b2c2db091716b68e27d3ff288ad00defce11a`,
which differs from the dispatched source. Its comparison contains
842 changed paths and requests the full suite
(`820/1314 test bị chọn (> 50 %)`). The corresponding `--base noibo --run` is not executed:
full=true explicitly forbids it. No ref is moved and no full suite is substituted.
The required exact source-SHA selector is the bounded execution.

All three unrelated failures reproduce after temporarily removing only this
job's three files and proving `git diff --exit-code "$BASE_SHA"` is empty and
there are no untracked files. Original bytes are restored in `finally`.

| Classification | Selected test / identical base observation | Evidence |
| --- | --- | --- |
| base/env | `tests/v2/i1e_activation.test.mjs`: detached-grandchild cleanup test; ENOENT/scandir `/proc` on native host | `base-env-i1e.*` |
| base/env | `tests/pages/build_pages.test.mjs`: HEAD build-plan assertion; inherited source-context errors | `base-env-pages.*` |
| base/env | same Pages file: dry-run release assertion; same source-context refusal | `base-env-pages.*` |

The Pages failure signatures contain 1,458 identical unique source-context
messages, hash `474b66cd75bf7cdb81091d49fa798c201b81b0a44f60e5dbf1530bbc52d449ca`
(`base-pages-signature.json`). The legacy `/proc` fixture fails before its own
cleanup; only verified owned fixture descendants were terminated, using
ancestry, exact commands and process start identity. Cleanup proofs are retained.
Those base/env failures are not the reason for this package's NO-GO.

Final audits cover all six REQUIRES, Provides, exact allowlist including added
files, staged diff/stat and unchanged source/text brand scanners. Every brand
candidate, if any, is reviewed explicitly in the external `self_review.md`.
The staged audit passes with zero fresh source or text brand candidates. Its
stderr contains three expected missing-base-path diagnostics for these new
files; the auditor handles absent prior content and exits 0. Native Python's
archive API lacks the optional extraction filter, so input extraction used
explicit member/hash validation and the available API; the input audit passes.
There are no dependency, schema, shared-helper, world/render or asset changes.
Lessons belong here rather than in the read-only KNOWLEDGE file: observe swallowed
transport failures through the real logger; hold async admission around real
work; assert explicit policy signals; separate startup memory from protocol
health; drain and end real sessions before judging retained resources.

STATUS: NO-GO: native child startup RSS high-water exceeds the unchanged 1024 MiB engineering cap; separate resource-bound review required.

## Review note (NXYe, 11/11/2026)

The NO-GO above is platform-specific. On the Windows x64 host (Node v24.15) the
same test is green on both base ad37da55 and the noibo tip: OS-max RSS ~0.70 GB,
sampled RSS ~0.44 GB, retained heap growth ~5.2 MB. Only the Mac Studio start-up
peak (1,082,638,336 B) exceeds the 1,073,741,824 B cap. The cap is NOT raised in
this job; whether one 1024 MiB cap should apply to both platforms is the owner's
NX140-RESOURCE decision. Until then the Mac lane may see a persistent red here.
