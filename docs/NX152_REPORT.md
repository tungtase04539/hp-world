# NX152 / NYFb — explicit native network worker proof

Validation date: 2026-11-12 (Asia/Ho_Chi_Minh). Branch: `mac/NYFb`.
Pinned dispatch base and owned smoke-child Git identity: `2b4eee3c0fc47bbeb1a104d7731a2eaa75a430b5`.
Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NYFb` (`OUT`).
Verified input directory: `$OUT/NYFb-in` (`INPUT`). Every command below runs from the assigned worktree.

## Delivered behavior

`--net-workers` accepts exactly the strings `0` and `2`; the programmatic option accepts the corresponding numbers. Omission stays distinct and selects legacy `ws` with zero workers. Both explicit values select `uws`, with explicit isolated `NET_WORKERS` overrides through IPC. Conflicting transport options fail before forking. Ambient transport/worker variables do not configure the owned server.

`probeV2Workers` performs GET `/healthz` before actor admission, warmup and financial capture. It requires HTTP 200, `ok === true`, `transport === 'uws'` and the exact requested worker count. It accepts only canonical numeric loopback HTTP origins with explicit ports, refuses credentials/redirects/path/query/fragment aliases, and bounds the entire fetch/body to three seconds and 8,192 bytes. The proof uses the endpoint and 40-character lowercase SHA from the same owned child's IPC boot. Health does not attest Git or a working tree; the existing source/config/harness hashes remain in the v1 run row.

Explicit runs return `workerProof` and write `<out>.workers.json` once using exclusive creation and mode 0600. The sidecar binds run ID and absolute output to sanitized observed health and boot identity. Failed probes retain a null proof and sanitized diagnostics; reuse refuses the existing sidecar even when capture never began. Legacy omitted runs emit no explicit proof or sidecar.

Every harness exit awaits an explicit child stop exchange and process exit. The child keeps its event loop alive while awaiting `app.stop`, including pre-capture failure and disconnect paths. Forced termination or a nonzero/signal exit fails the harness. Capture still closes after producers and before the database; readiness and reconciliation are preserved. Financial v1 schema/serialization code is unchanged.

## Input and native admission evidence

Attachment SHA-256: `0d1eb7039cf6cec3df4816e7efea0507c0cb2cbb13f1f6505ec2905190fc25fa`.
The adjacent checksum matched under a 60-second alarm. Every archive member was checked for traversal, absolute paths, links and special files before extraction into `$INPUT`; no nested archive was unpacked. See `attachment-verification.txt`. Read `CLAUDE.md`, relevant `KNOWLEDGE.md` I1g notes, `facts.json`, `owner-excerpts.md`, and input check/deadline/admission scripts. Trusted admission owns the LOG gate; no marker was synthesized.
`input-hashes.json` records all named inputs, including adjacent checksum-file SHA-256 `b92373ddfae7e4cbe9c1077b65277b5e3282f5c6b5a586f21ac6add9b6ea57be` and manifest SHA-256 `4b4dfa5c8bf359bede51c2d5bb5420583646f11987b88e080946aeb56116d77c`.

`MANIFEST.json` verified all 7 files (`a1-inputs.log`, exit 0):

| Input | SHA-256 |
| --- | --- |
| a0.mjs | 3dc8321a1aa47da2fceec792064be761e9111a96a1d189fb20cb0f71b96ec11a |
| check.mjs | 325655e570932c1628280ada552249a261161c9efde841558709de4ba2aaa013 |
| deadline.mjs | 99d600b1b29c23b9e1003af6fe54183e403bd57742c339ca038987c2768e14e7 |
| facts.json | 74f2af704a34e00bd1bbbc1a7c40f97dba3257833fa937b35c4b3b2e6790ef13 |
| job.json | cfe942a8e86b6678f6718431c2cdd2e2e2db9bdcc5abf11da0ee714d34fc4cd1 |
| owner-excerpts.md | 6600a885fbe719786d4732e810a8c52d956f2fc5e552926d2ae02de2ff542383 |
| spec.md | 97e3a23652183759e47c79cad7807a766cc769a0ee028145db61bf80a3804b34 |

A0 passed without skip: Node `v24.22.2`, Darwin/arm64, ABI `137`, native uWS load successful. `server/node_modules` resolves to `/Users/macstudio/hp-world/server/node_modules`. Worktree and linked dependency lock SHA-256 both equal `938a8ec2efccbbc4cf0b82a9e1dadc1761c43119f146d91567381a2ae770eb34` (`a0.json`, `a0.log`). Model routing is independent of this native-runtime admission.

## Commands and acceptance

All long commands have the supplied deadline. Exits and stdout/stderr are retained alongside the evidence named here. `$BASE` is the pinned SHA above, captured before edits in `$OUT/BASE`; the local moving branch was never used as a diff target.

| Gate | Exact command, with OUT/INPUT/BASE as above | Result / evidence |
| --- | --- | --- |
| A0 | `node "$INPUT/deadline.mjs" 60 node --input-type=module -e "import {loadUws} from './server/src/net/transport.js'; if(!loadUws())throw Error('uws_unavailable'); await import(process.env.INPUT+'/a0.mjs');"` | PASS, exit 0; `a0.log`, `a0.exit`, `a0.json` |
| A1 inputs | `node "$INPUT/deadline.mjs" 60 node "$INPUT/check.mjs" inputs` | PASS 7/7, exit 0; `a1-inputs.log` |
| A1 source | `node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" requires "$BASE"` | PASS 15/15, exit 0; `a1-requires.log` |
| A2 base red | `node "$INPUT/deadline.mjs" 1200 node --test --test-concurrency=1 server/test/nx152_workers.test.js` | Expected exit 1 on unchanged base production: 1 pass, 14 fail, 0 skip/TODO; unsupported `--net-workers` is the first failure. `base-red.tap`, `base-red-proof.json` |
| A2 final | `node "$INPUT/deadline.mjs" 1200 node --test --test-concurrency=1 server/test/nx152_workers.test.js` | PASS 15/15, exit 0, 0 skip/TODO; `final.tap`, `final.exit` |
| A3 zero | `node "$INPUT/deadline.mjs" 600 node server/bots/v2_scenarios.mjs --smoke --actors 4 --seconds 15 --warmup-seconds 2 --v2 1 --net-workers 0 --tick-report --seed 1520 --run-id nyfb_w0 --out "$OUT/w0.jsonl"` | PASS, exit 0; `w0.log`, `w0.exit`, `w0.jsonl`, `w0.jsonl.workers.json` |
| A3 two | `node "$INPUT/deadline.mjs" 600 node server/bots/v2_scenarios.mjs --smoke --actors 4 --seconds 15 --warmup-seconds 2 --v2 1 --net-workers 2 --tick-report --seed 1522 --run-id nyfb_w2 --out "$OUT/w2.jsonl"` | PASS, exit 0; `w2.log`, `w2.exit`, `w2.jsonl`, `w2.jsonl.workers.json` |
| A4 select | `node "$INPUT/deadline.mjs" 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 2b4eee3c0fc47bbeb1a104d7731a2eaa75a430b5 --json --no-cache` | PASS, exit 0, 27/1388 selected, `full=false`; `a4-select.json`, `a4-select.stderr` |
| A4 run | `node "$INPUT/deadline.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 2b4eee3c0fc47bbeb1a104d7731a2eaa75a430b5 --run --no-cache` | Exit 1 retained: 359 pass, 3 identical base/env failures, 27 files, 1 existing optional skip; all 33 server tests pass. `a4-run.log`, `a4-run.exit` |
| A4 exact base comparisons | `node "$INPUT/deadline.mjs" 660 python3 "$OUT/compare_i1e_base.py"` | PASS, exit 0; inner exact-test commands/deadlines (60s I1e, 240s Pages per revision), raw logs and complete identical error objects retained in `base-env-comparison.json` |
| A5 | `node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" final "$BASE"` | Final source/scope/brand gate recorded in `a5-final.log`, `a5-final.exit` |

The regression file was written and run before the production edit. It was expanded with source-identity and abort controls, then the exact expanded file was rerun against unchanged pinned-base production and the candidate was restored byte-for-byte. `base-red-proof.json` records test/candidate/base hashes; initial test logs are also retained. The fixed financial fixtures pass on base and candidate, normalize CRLF inside the test, and compare parse/serialize bytes without new row keys or a line-ending policy change.

## Real functional evidence

The required smoke runs ran serially with normal v2 FEATURES, real authenticated WebSocket clients, HTTP routes, health and reconciliation. `node "$INPUT/deadline.mjs" 60 node "$OUT/validate_smokes.mjs"` exited 0; `a3-assert.log`/`a3-summary.json` validate every JSONL row and sidecar, all four connections, traffic, feature readiness, final reconciliation and nonaborted stop. Initial successful smokes before the final output-reuse guard are preserved separately in `initial-smokes/`; the final captures both carry the final harness hash.

| Requested / effective | Transport | Connected | Snapshots | Measured HTTP | Tick rows | Reconciliation | Errors / timers / abort |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0 / 0 | uws | 4 | 574 | 31 | 16 | true, 4 actor rows | 0 / 0 / false |
| 2 / 2 | uws | 4 | 582 | 31 | 16 | true, 4 actor rows | 0 / 0 / false |

Both captures have 76 strict v1 rows and retain their observed loopback endpoints in the sidecar. The short runs contain zero wallet/passive settlements; they establish transport functionality, not earning coverage, throughput or production capacity. Browser/GPU/renderer/visual evidence is inapplicable to this write set. No public flags, engines, worker tuning, financial rules or gameplay content changed.

## Regression and contract coverage

The 15 tests cover strict CLI absence/0/2 and invalid/duplicate/missing/unknown values; typed API validation and ws conflicts before fork; malformed health/count/transport/source; external/userinfo/redirect endpoints; status/JSON/body/time bounds; fixed v1 bytes; actual omitted ws versus explicit uws 0/2 under ambient contamination; IPC, normal FEATURES, traffic, readiness and reconciliation; exclusive sidecar reuse; labelled proof-failure and malformed owned-source controls; real uws+2 aborts before/after capture; and labelled missing-native controls for both 0/2. Successful explicit proofs come from the normal owned server. Negative controls are identified in test names/diagnostics.

| Provides contract | Behavior evidence |
| --- | --- |
| `V2_WORKER_PROOF_VERSION = 'net-worker-proof/1'` | Real proof shape/version checks |
| exported async `probeV2Workers` | Actual health probes plus bounded refusal controls |
| exported async `runV2BotHarness` | Real API/IPC legacy/0/2 and abort runs |
| `NET_WORKERS:` | Actual effective counts plus ambient isolation |
| value-option set contains `'net-workers'` | CLI parser positive/negative tests and both CLI smokes |
| `workerProof` | Returned proof and boot/health/source/output equality |
| `.workers.json` | Exclusive sidecars, sanitized failed-run diagnostics and reuse refusal |

The final checker verifies all 7 Provides regexes, all 15 source requirements, changed/untracked allowlist, diff stat and changed-file brands using `scanBrandText`, `brandHits` and the validated repository allowlist. Behavior coverage is linked above and in the final self-review.

## Selected failures and exact base comparisons

Literal selector output:

```text
TEST_SELECT pass=359 fail=3 files=27 ms=1008413 skip=1
```

All 27 selected files ran; the full suite did not run. The 1 skip is the unchanged optional R0 attachment check, not native uWS. The 3 failures are retained under the task's Mac base/env rule:

| Selected case | Observed failure | Exact pinned-base comparison |
| --- | --- | --- |
| I1e smoke timeout cleans a real detached grandchild before returning | `ENOENT`, `scandir '/proc'`, uncaughtException in unchanged `processRows` | Same named test, error/code/failure type on candidate and pristine base |
| Pages plan from HEAD has no errors | Existing `source-context` refusals in unchanged public sources | Complete assertion error message, code, operator, actual array and expected value are byte-identical after JSON serialization |
| Pages dry-run release/login guard | Expected exit 2, actual exit 1 because the same public-source build refuses | Complete assertion error object is identical on candidate and pristine base; test uses repository stub, no real account/CLI |

The I1e Linux process census left its detached fixture running after failure. Ownership was verified by the selected test parent, assigned worktree cwd, unique job fixture path and process groups. Only that fixture and its child received SIGTERM; no active descendants remain (`i1e-fixture-inspect.json`, `i1e-fixture-cleanup.json`). The failure was preserved, allowing subsequent selected tests to finish. Exact I1e comparisons used the same bounded owned-fixture cleanup after the same error; neither assertion nor source was changed. The Pages cases use the repository stub and dry-run; no real deployment or credential access occurred.

`base-env-comparison.json` confirms an entirely clean pinned-base worktree during comparison (candidate runtime replaced with pinned bytes; only the new test/report temporarily absent), complete matching failures and exact restoration. Candidate/base exact commands and exit-1 logs are retained. The Pages refusals are inherited source guards; no Mac-specific origin or Linux success is asserted for those 2 guards. The task's GO decision concerns the deliverable and new tests; no new failure was measured.

## Scope, source identity and remaining validation

Only `server/bots/v2_scenarios.mjs`, `server/test/nx152_workers.test.js` and this report are deliverables. `source-identities.json` verifies read-only helper, transport, worker implementation, main, package and lock against the pinned base and supplied source facts. Candidate harness SHA-256: `88e70c22dfda50730bd86a7b073e3890ce5e05fce6985ff6b4e4c8bf1601b0be`. `source-contract-audit.json` confirms that the complete financial schema/parser/capture prefix is byte-identical to base (SHA-256 `bfd86913a239a8198a3de101e9872642a450269cfabd970f3f3ece2080492fe8`).

`feature-freeze.json` pins final runtime/test SHA-256 at T+19.52 minutes, before the T+165 feature cutoff. Final regression test SHA-256 is `6c2d063d82a7a2665ee091195a6859aa06ba45ddc5e04dd2b035fd4e3e4642db`; base-red and final use identical test bytes. `a5-final.log`, `git-diff-stat.txt` and `final-validation.json` retain final source/scope/brand and clean-tree checks. Delivery commit metadata and Vietnamese message with the required coauthor are in `commit.json`/`commit.log`; only the 3-file write set is committed on `mac/NYFb`.

The identical output report is `$OUT/NYFb_REPORT.md`. The final `$OUT/self_review.md` maps every TASK/A0–A5 item to command and evidence after fixes and commit. No required deliverable gap remains; the 3 inherited selected failures above remain visible. No installs, downloads, child agents, push, deploy, live service restarts or native-image/lock/queue/live-log changes were performed.

## NYFb (2026-11-12)

Append-ready lesson for the integrator; `KNOWLEDGE.md` remains read-only. Preserve omitted worker options separately from explicit zero when comparing transports: both explicit zero/two must use native uWS and verify observed `/healthz` fields. Bind proof SHA to the owned child's boot endpoint; health cannot attest source. Keep operational proof in an exclusive sidecar so strict financial v1 JSONL bytes stay compatible. Always await `app.stop` and the owned child exit even before capture starts; an unreferenced pending promise can let native uWS threads abort during process shutdown. Label negative mocks and require normal real-server proof for success.

STATUS: GO
