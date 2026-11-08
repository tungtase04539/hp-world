NK1lFUB — NK1lFU browser smoke + mutation re-check, 2026-11-08.

The box acceptance tag is `NK1lFUB`; the task title and original report used `NK1lFU`. This report supplies the required `docs/NK1lFUB_REPORT.md` filename and preserves the completed verification from commit `578980d4009a626c0398fbf4178d6411a6b116cb`. The first box check failed only with `report_missing` (see `/work/evidence/accept/round1.txt`). The smoke/mutation receipts, all five screenshots and every protected source hash were rechecked before this naming correction.

Verified snapshot `7d0d49632851159918f46447fdd99bd4a0996d9c` by file content: both `createNpc5Renderer` / `createNpc5Assets` exports and `tests/npc5/nk1l.test.mjs` exist. No Git ancestry prerequisite. This change adds repeatable verification and evidence only. No production defect was found; production code, the original tests/fixtures and KNOWLEDGE.md remain unchanged.

Run from the repository root, using the installed box tools:

```sh
node tests/npc5/nk1l_smoke.mjs
node tests/npc5/nk1l_mutation.mjs --evidence /work/evidence/nk1lfu/mutations
node /work/attach/primer/test_select.mjs --base 7d0d49632851159918f46447fdd99bd4a0996d9c --run
```

Browser smoke: **PASS**, Chromium `156.0.8078.73`, WebGL2 renderer `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`. Native browser modules create NPC5 assets/renderer and resolve `npc.n01_linh` through the published D4 binding. All 16 linear palette colours match the source contract, and framebuffer reads prove non-empty PackedTint output. T0–T3 exercise GLB, deflated KTX2 and Hero PNG decoding, L1/L0/Hero/proxy policy, persistent rig/bone identity, real hold/release, two-handed grip contact and release/rebind. Wrist/contact errors are below 3/4 cm respectively. Eight tier/format shader cases compile and render: cone output is black by day, T0/T1 discard it, and T2/T3 night output is `[51,102,153]` with or without ambient illumination.

The actual phone opens Activities after the LIFE2→LIFE1 registration order in `js/main.js`. Each tab is clicked and its selected panel checked. Exact labels: **Đời sống phố**, **Câu cá & diều**, **Bàn cờ**. Chess module export names `apiVersion`, `available`, `createGame` are compared with the imports in the pre-existing `tests/j13b_adapter.test.mjs`. Host callable names come from the unchanged `tests/j13a_contract.test.mjs`; the standing fixture exports, adapter, host and store v1 contracts are also checked in Chromium. SHA-256 before/after receipts cover these sources, fixtures and all five NPC5 modules.

Zero pageerrors, console errors, console warnings, HTTP errors or unexpected request failures. Chromium reported four `ERR_ABORTED` requests during successful loader cleanup. Each is matched to the injected native-fetch observer: status 200, body consumed, reader unlocked, and the NPC5 controller explicitly aborted after reading. All corresponding renderer acquisitions and hash/decode checks succeeded; these are recorded in `expectedAborts`, not hidden.

Five screenshots were saved and visually inspected: `out/nk1l-tier-{0,1,2,3}.png` and `out/nk1l-activities.png`. See `out/nk1l-smoke.json` for palettes, GPU identity, shader pixels, LOD/contact checks, protected hashes and browser diagnostics. Geometry/images are the original test's procedural recipe plus in-memory PNG/grip samples, served over loopback; no generated GLB/asset files are added. This verifies functionality of the dormant library, not production NPC art, full-world boot, hardware performance or the later NK1o/NK1p gates.

The smoke command also runs the unchanged fishing/kite hold, provider, session/integration, Activities and Board tests: **64 pass / 0 fail / 1 skip** across 65 tests (`out/nk1l-regressions.tap`). The only skip is the pre-existing N1 **full** male/female GLB test because full assets are absent; N1 **lite** male/female hold passes. Importing the public NK1l fixture helpers additionally runs the original suite: **33 pass / 0 fail / 0 skip / 0 TODO**. No test or fixture was weakened.

Mutation result: `out/mutation-check.json`, **ok:true, restored:true, gitDiffClean:true**. All four mutations fail their intended existing assertions, rather than an import/syntax error. Baseline and restored runs both pass the 33 NK1l tests.

| Mutant | Killed | Failing assertion |
| --- | --- | --- |
| payload-plus-one | true | Exact payload boundary rejects one byte over |
| resident-plus-one | true | Exact resident boundary rejects one byte over |
| resident-strict-boundary | true | Resident equality remains permitted |
| file-hash-check | true | Structurally valid GLB with changed vertex byte rejects its declared hash |

Original and restored `js/npc5/assets.js` SHA-256: `cb196e661f2f6020b3ea74286e2920e6ecc269dd63e17ed164b085351fe2c4b3`. The runner restores in `finally`, checks every restoration hash, and requires a clean tracked diff. Mutation logs and incremental receipts are in `/work/evidence/nk1lfu/mutations/`.

Selective regression: `TEST_SELECT pass=161 fail=1 files=19 ms=204212 skip=14`. The sole failure is the pre-existing E10 external-input census: ten existing files lack its environment declaration. It was reproduced before staging any new files, with an empty diff for all tracked `tests/` against the snapshot; the census reads only those tracked files. See `e10-base-corpus.log`, `e10-base-corpus.diff` and `test-select.log` under `/work/evidence/nk1lfu/`. No new census hit was introduced. The full suite was not run.

Evidence also preserves initial harness attempts, final smoke logs and copies of the final output under `/work/evidence/nk1lfu/final/`. Post-commit acceptance command: `node /work/attach/primer/accept_check.mjs --tag NK1lFUB --base 7d0d49632851159918f46447fdd99bd4a0996d9c --out /work/evidence/nk1lfub/accept-check.json`; its receipt/log are stored outside the repository. No push.

STATUS: GO
