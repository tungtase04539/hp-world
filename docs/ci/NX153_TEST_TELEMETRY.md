NX153_TELEMETRY_EVIDENCE: /Users/macstudio/hp-world-work/jobs-out/NYGaF; reader/aggregate.json and reader/<full-source-SHA>/telemetry.json (34/34 complete).

NYGaF fixes bounded test lifetimes and native filesystem paths for NX153. Pinned base: `63f855fcbf65622f42e717c4e9eb816a7bc91f84`. All comparisons use this SHA. The available predecessor is `mac/NYGa` at `8b6b83ba648b63bc891c64a99fe29f5df4eb09ea`, merged onto branch `mac/NYGaF`; the requested `fix/NYGa` ref is absent. `NYGa.md` and `APPROACH_NYG.md` were not supplied in the worktree or attachment. This follow-up follows the explicit NYGaF request, CLAUDE/KNOWLEDGE, and verified packet contracts/facts. The predecessor and missing-spec/ref limitation are reported, not silently certified as the trusted host ref.

Local focused acceptance passes on native arm64 macOS, Node v24.22.2 with the supplied Mac preload: `node --test --test-timeout=60000 tests/qa/nx153_telemetry.test.mjs` exits 0, 17/17 pass, 0 fail/cancel/skip/TODO, 3309.372042 ms (`focused-final.tap`). Both changed JavaScript files pass `node --check`. Native Windows and Linux execution are unavailable on this host; Windows boundary emulation is additional regression evidence, not native execution.

The hanging case is `NX153: concurrent duplicate, failed-start and crashed reservations never restore credit or relaunch`. Its old `while (!finish)` never observed launcher rejection before exec. Running each of the 14 original cases separately with a 3000 ms test deadline gives 13 passes on this Mac; the import-inertness case detects the Mac preload reading module source through its fs spy. Injecting a rejected native path into the unchanged predecessor concurrency case reproduces the hang even with `--test-timeout=2500`; the independent process-group deadline kills it at 6006 ms (exit 124). Logs: `reproduction/cases.json`, `09.tap`, `pre-exec-hang.tap/json`, and the archived predecessor loader hook. This is a deterministic pre-exec failure reproduction on POSIX, not a Windows timing claim.

Each case now has an explicit 5/10/15 s timeout. Readiness races entry to fake exec against launcher completion/rejection. `t.after` releases pending fake exec and closes/awaits every asynchronous child before deleting fixtures, in reverse resource order. Child processes also have a 5 s kill deadline and the test AbortSignal. There are no network servers. Generated child code lives in owned files to avoid the Windows command-line length limit. The import-inertness spy supplies captured module source through a loader hook, retaining the IO/spawn/ambient-runner negative controls under host preloads.

Filesystem arguments use resolve/join/fileURLToPath. Windows separators are normalized for lexical traversal checks before resolve can erase `..`; noLinks walks native components. NUL, traversal, POSIX backslash ambiguity, Windows drive-relative/namespace/stream/trailing-dot aliases, symlinks and junctions remain refused. Artifact and Linux runner command identities still require canonical POSIX relative paths. Output containment uses path.relative, including case-insensitive Windows ancestry. Atomic ledger files are fsynced before rename; POSIX parent-directory fsync stays mandatory. Node cannot open/fsync Windows directories, so Windows omits that unsupported directory operation; file flushing and permanent pre-exec reservations remain. This does not claim portable crash/power-loss directory durability on Windows.

The new test imports the existing pathHas environment-contract helper; the Windows literals are virtual fixtures, and missing API behavior remains a hard assertion, never a skip. This fixes the initially introduced E10 census entry without changing E10. Three new NX153F regressions cover pre-exec failure without polling/credit use; native Unicode/space paths, CLI round-trip and linked ancestors; and public reader/launcher/CLI behavior using Node path.win32 with drive, UNC, mixed separators, hostile paths, junctions, file-flush-before-rename and case-insensitive output containment. The win32 fixture maps only filesystem/Git boundaries to owned host files and models Windows rejecting directory opens. The Linux hostile-target tests are retained. Against an export of the pinned base (tools/qa and phaseD, unchanged new test copied in), all three new cases fail explicit missing-behavior assertions; no loader errors (`base-red.tap/json`). The win32 regression also fails on the actual NYGa predecessor at unsafe path traversal (`predecessor-red.tap/json`); the exact final test SHA-256 is `5e63a87330914595d57fe7b2a362f4c9ebec393aaee7af55cfd10809f9cf6bf4`.

Input packet SHA-256: `e08c02a2ac473e2c6b96d3061a343af604d5e7cd11ad4c3547196d0f46ebf8b3`. All 3148 TAR members were checked for root containment, traversal and plain file/directory type before extraction under a 60 s deadline. No nested evidence archive was unpacked. Packet input hashes/membership and all five REQUIRES checks pass at the new pinned base; its four helper files are byte-identical to the packet source SHA 650d8297. Dependency 19ba163d5 is historical packet evidence; no unavailable host merge-log line is asserted.

The unmodified packet selection guard rejects the initial planning set (39 tests) and final set (41 tests after KNOWLEDGE, full=false), because its old rule requires exactly the new telemetry file. `selection.json`, `selection-info.txt`, `acceptance-selection.json`, `selection-committed.json` and `packet-final-selection.json` retain the unedited sets and guard rejections. NYGaF explicitly authorizes completing the reader directly on the host if that guard blocks; all 34 commands below used that authorization. The host selector is still required and its final execution result is recorded below. No JSON was filtered and no selector or packet contract was changed.

HOST_SELECTOR_RESULT: `TEST_SELECT pass=347 fail=19 files=41 ms=415355 skip=10` (exit 1, 41/1390 selected, full=false). Every final NX153 case passes inside the selection, 17/17. This is an executed result, not the older planning-only line.

```text
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 63f855fcbf65622f42e717c4e9eb816a7bc91f84 --run --no-cache --test-timeout 60000
```

The exact command ran under the external results-only bounded_tests.py supervisor (1800 s overall; 75 s hard lifetime per worker), preserving all selected files and the supplied Mac preload. The first attempt without this supervisor is retained in selector-initial.log: unchanged I1e finishes its tests but keeps children/handles alive after failing to read Linux /proc. Its owned process tree was stopped and preserved in selector-initial-stop.json. The final supervisor stopped I1e and the two Pages workers, including their owned descendants; it does not turn their failures into passes. It leaves the selector, production code and unrelated tests unchanged. selector-final.log/json retain the complete command, output, exit, timings and cleanup events. The 60 s Node test flag does not bound these pre-existing post-test handle leaks on this Mac.

All 19 selected failures have the same named failure(s) on pinned-base snapshots with the same Mac preload; all eight test source blobs are unchanged. They are classified **base/env**, not NX153 regressions. The ten selected skips are separate from NX153 (which has none). failure-classification.json preserves each exact title, test blob and base evidence. The inherited E10 assertion has the same two existing census entries; no new NX153 entry remains. Snapshot setup exports only tracked source/data, excludes audit/jobs-out and secret file names, reuses the supplied Mac shim/dependencies, and makes no new Git commit. Early incomplete snapshot attempts are retained; the final evidence below fixes their missing content/runtime aliases.

| Selected file | Failures | Identical pinned-base result | Base evidence |
|---|---:|---|---|
| tests/e10_hermetic_census.test.mjs | 1 | Inherited census entries npc5/nk1b and v2/nx117; NX153 entry removed by meaningful env_gate import | base-root-failures-final.tap |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | Python prctl symbol unavailable on macOS | base-root-failures-final.tap |
| tests/nx87_overlap_fixture_contract.test.mjs | 5 | Python prctl symbol unavailable on macOS | base-root-failures-final.tap |
| tests/v2/i1e_activation.test.mjs | 1 | ENOENT scandir /proc; leaked handles; worker deadline cleanup in base and candidate | base-i1e.tap |
| tests/v2/nx07_migration_scope.test.mjs | 2 | NX75 supervisor explicitly refuses darwin without Linux /proc/prctl | base-nx07-final.tap |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | Same 35-second held-startup assertion and three unsupported-darwin supervisor errors | base-nx75.tap |
| tests/pages/build_pages.test.mjs | 1 | Same file-level test failed after 75-second hard worker deadline; no deeper cause claimed | base-pages.tap |
| tests/pages/rel2_release_blockers.test.mjs | 1 | Same file-level test failed after 75-second hard worker deadline; no deeper cause claimed | base-pages.tap |

The 19 base/env failures alone are not a NO-GO reason for this deliverable. No Linux supervisor, Pages test, CI scheduler or runtime file was edited to change their verdict. The final acceptance gap is native Windows execution and the unavailable trusted predecessor/spec inputs.


Reader command, sequentially for every full SHA in the verified runs-manifest.json:

```text
node /Users/macstudio/hp-world-work/jobs-out/NYGaF/inputs/NYGa-in/run-deadline.mjs 30 node tools/qa/ci_test_telemetry.mjs --artifacts /Users/macstudio/hp-world-work/jobs-out/NYGaF/inputs/NYGa-in/runs/<SHA> --out /Users/macstudio/hp-world-work/jobs-out/NYGaF/reader/<SHA>
```

All 34 commands exit 0; total host reader wall time 5315 ms, maximum per command 292 ms. The reader processed 43,942 rows. Categories: pass 42,614; assertion 592; oom-suspected 700; deadline 26; skipped 6; incomplete 4; confirmed OOM/signal-kill 0. Suspected OOM is an evidence label, not a measured OOM claim. Every row has UNMEASURED peak RSS and unknown exact CPU/memory limit; all original images and durations are retained. Only 2767 rows have raw JUnit evidence; the other 32 runs retain summary/results/container/DONE without invented raw coverage. Every output and artifact-list digest, full command stdout, per-run exit/time and unknown counts are retained in reader/runs.json and reader/aggregate.json. reruns executed: 0.

| Source SHA | Rows | pass | assertion | suspected OOM | deadline | skip | incomplete | Artifact-list SHA-256 |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| cb226077e55c5bffcbf6931bd55fbacf8d1c63ab | 1205 | 1177 | 26 | 1 | 1 | 0 | 0 | a304a89c791747e67c60adc65eb472192a3afe77dda296dda66f382101744825 |
| b8973a229eb54473dcf6e8c6c7806f8c98e0f2a4 | 1215 | 1187 | 28 | 0 | 0 | 0 | 0 | a7849ee5266371910912e6763990c2cda61a8b346070f2eedde0db9fef30c13e |
| ee5b399bd61a4b28f7de864e0211d78043ef82cf | 1216 | 1184 | 27 | 4 | 0 | 1 | 0 | 8baa4790b3d3d413b1f073d3f7a9e003387098c421c363ffcbb8ccf8c0571d92 |
| d9038e807375c99748e3b1cccf7aab5a25b70a20 | 1226 | 1205 | 20 | 0 | 0 | 1 | 0 | 160cf810c02ad240e36071fea55f4c443738d2451f8d64d73da1359ea44d172b |
| b479650e27d85046a2631fc45ca8fb92d225a94f | 1226 | 1204 | 20 | 1 | 0 | 1 | 0 | 8a83716c3ee39591f0ed2c4b24897b789184ca5cb8ba4ef16b2260777b54cf71 |
| fd8c77cfd1904c06e4ddcc5618c9c9470ac8294a | 1227 | 1204 | 21 | 1 | 0 | 1 | 0 | a0da5be782665e2aaef7a7f71dc4904371f6af13103b7982d6bd36078cdd9e70 |
| 0959827c9a90a1dfda7989c2800b7aad92728cfc | 1238 | 1209 | 21 | 7 | 0 | 1 | 0 | da241d7a65b857bd7fc64fa428c3fa153ae150294b7a47a294e4c796a705ea82 |
| a156392431eaf074b938646013cb139f1a7be5a6 | 1238 | 1212 | 19 | 6 | 0 | 1 | 0 | c2927529aea50b79f750ec1938b7a489a7f7451d4d49297f17b6e6365c06bdef |
| 0f1503866e37ca2a13e8ea8911c2e0b5eac141ba | 1238 | 1211 | 18 | 8 | 1 | 0 | 0 | 4b925b1c6396fb91c537779a9a7b236e7ae5fa4fb8b80cb4f3289507e1a225f5 |
| 0941afee4da67a53354a12e766456755458613c5 | 1238 | 1214 | 17 | 6 | 1 | 0 | 0 | b036725b74070422797e5d619bf1cf81c8e3ada7dd01bd98a80941cd22b32beb |
| 6f1db5556bf46c529d8882162b04f323c921a76d | 1238 | 1211 | 15 | 11 | 1 | 0 | 0 | 5a14e7aacc55f9fe978a9fbae79077c1ebc4bebac2c1f57a933a8d2d2c43082c |
| 9dfadac0d51d012e941f27d30ad69d5c73861698 | 1239 | 1215 | 17 | 6 | 1 | 0 | 0 | ccf4778dfe27b7d18991bd813acb7239892afc6434be725ac901680723d02729 |
| 30fba188d39d7c844656624ffdb249fc2c109e6b | 1239 | 1215 | 16 | 7 | 1 | 0 | 0 | 476949cc0fdd258f07b28a5a966b3059ee3199ec11416539561edf6fd8a30e95 |
| 433f29fb31f08504640c06474356f834e1619163 | 1251 | 1231 | 13 | 6 | 1 | 0 | 0 | b0039e066a133576aa5c69b0bd08cab9820533768645e94e50e9e32f188f55bf |
| f849c84a72d1e3b098db2aa088b6dfc087f00cb9 | 1296 | 1258 | 16 | 21 | 1 | 0 | 0 | 91de8e53fe6419b311577e67120b3a7c7b7388913bb7a41dfac5a39e216ff1ba |
| 544dd32b986871c3ffa1a54104bf388c73ebb57d | 1300 | 1261 | 15 | 23 | 1 | 0 | 0 | 85de8b1ab4d7956aae21c9bd9bd782d74563b1e1b4cc3896a47117da4b726996 |
| 0ed513bc29fc3bdec6c5f07badfd125d2079e228 | 1301 | 1260 | 16 | 25 | 0 | 0 | 0 | 57fdfe821183482252bbdcfea05edc870b68e9d1b92e0a6ee7a7f67c966ed799 |
| befe55662fe198a2a87de5d15e347495db5896dc | 1309 | 1263 | 15 | 31 | 0 | 0 | 0 | 4b39479614b6e3e61293c4b92e3fd5ee9873d541d19701568f2b7e51c5a1b06f |
| a71c292b2a80b12985941c7d85238b96bdd683da | 1312 | 1266 | 16 | 28 | 2 | 0 | 0 | 92df6691e599baaa2b5a8be8f5f462559ebb43790406726c4bf34e266bfb7c64 |
| 28ab556813c5e69fd2438aeb5eb840160cd684ea | 1317 | 1276 | 14 | 27 | 0 | 0 | 0 | 36082314ec27c3573e037960a33c618e7fa08d783b1765144d1c9150b26ef0e9 |
| 268c2603cbd99693e1fee0b7c5fe88120a3b41ee | 1320 | 1273 | 13 | 33 | 1 | 0 | 0 | 1b46ec12d758efa8dbbefcfa8f598b978c3e2f081dc2429df79c3110f4f8d581 |
| 2dc68dfefd61fac48941a1e8445f796ddc121fa8 | 1324 | 1282 | 12 | 29 | 1 | 0 | 0 | ff2ffe23753683ddfe370bb5862e1764c4b038b59045bac240f605d9f8cc5037 |
| 2f84726de2b0d9274cd95808a1796ea16eb3bfc5 | 1327 | 1283 | 13 | 30 | 1 | 0 | 0 | 9b2209906a7e987ba38f5a9a7ebcbd7cf2b6bc0ec7d418fa3e6404a673897e3b |
| 4086f6d160fbf68dad3c782334b84e17abaf2f8b | 1328 | 1281 | 14 | 32 | 1 | 0 | 0 | c5390a09941b9f675243b1ec6826fb12387c4909cc297c0eba10c45d00032b98 |
| 319c0818d9808b175092d5a07316f549063c21d0 | 1332 | 1283 | 12 | 36 | 1 | 0 | 0 | e8cddec645acb797c38ce747d5822517928c0474d133402ee07ed09b30a05003 |
| ecdbef7d36c5d8f77ef90c174ec63075f58a217f | 1334 | 1286 | 14 | 33 | 1 | 0 | 0 | 582d7d14164dde9f6fd71c9157b421072f4fa4cde85aa469ed6ec26ab4a17b32 |
| f3c69c0a2bc5774dcb82f489fcb8ce03158faf6b | 1339 | 1294 | 12 | 32 | 1 | 0 | 0 | 5ce671e1cd63206793575b54fae46cdc6d4888ae0072078f4e3fd9cd78672908 |
| 8899bf78829e1e984bfe15d080887bbbc60ddf10 | 1342 | 1292 | 15 | 35 | 0 | 0 | 0 | 863dc5e1c199333ae626227b9fa2f2f9532e6ec38a7933f1b8870efffb6d12ce |
| 924a4b97ba929178a680f1e717a64a84202d6aea | 1343 | 1290 | 16 | 37 | 0 | 0 | 0 | a34bdc423d45208dc48b790e90c2f91aa843743ad66bca67e0975f733e2d75e1 |
| f3e0d216df5fc6c4c36ca5c6596bcb4787454600 | 1345 | 1300 | 15 | 30 | 0 | 0 | 0 | fb1ea46ae9803bf38368253c330f3fa8ea8e9d489f6ef0fc5ac3d5fa909b2c93 |
| ad37da55eb9216e1214e1d3bed643e2f106bee81 | 1354 | 1301 | 16 | 36 | 1 | 0 | 0 | bec1b2523357f823bd90dacc1b1325cbdd3e7398bac936d3c62ee86544af302f |
| 8f55e83e5a660867787931c04e04d47b28c4c721 | 1372 | 1312 | 20 | 33 | 4 | 0 | 3 | 60da88d00b9b0a5c91cc3b41ca228674b7b288ef48ebf260f5dd118b7074a711 |
| 13742471394ffe6f8130098fed66e3e2156ffd38 | 1395 | 1328 | 23 | 40 | 3 | 0 | 1 | ffc5e0085bc9abdf5d95014adbfab5e116a26f4a8f87f1994e6d89a1544eee34 |
| 4085b610b7f24659089efd3e47f098f0f04105a1 | 1418 | 1346 | 27 | 45 | 0 | 0 | 0 | 40d8fec088b3dc41aa9e4d032a7b10fb89704d484e57d7052317637131cc5dfc |

Historical duration evidence below is computed from the completed candidate reader outputs, in milliseconds, grouped by exact file/group. The 14 concurrency-8 runs use image A (`sha256:c14a93495d99d0fc0d82b30247f977865ac938e9b8dbd6abf83766b2359f3585`); the 20 concurrency-16 runs use image B (`sha256:18762ad2691907cd28adbc993dca9328f127725a582a723341dca550949058b3`). Missing samples remain UNMEASURED. These are historical CI timings, not local test timings.

| File (group) | n at 8/A | median 8/A | n at 16/B | median 16/B | Overall median | Maximum |
|---|---:|---:|---:|---:|---:|---:|
| tests/nx38_generator_output.test.mjs (net) | 0 | UNMEASURED | 19 | 367576 | 367576 | 900052 |
| tests/v2/g11_property.test.mjs (v2) | 14 | 9508.0 | 20 | 23628.5 | 20493.5 | 118558 |
| tests/voice_qa/host.test.mjs (extra) | 14 | 106292.0 | 20 | 270167.0 | 202531.5 | 900116 |

Twenty slowest file/group pairs by median across available mirrors:

| File (group) | n at 8/A | median 8/A | n at 16/B | median 16/B | Overall median | Maximum |
|---|---:|---:|---:|---:|---:|---:|
| tests/gfx_xb2c_health.test.mjs (net) | 13 | 2907 | 20 | 900009.5 | 899944 | 900035 |
| server/test/v2_migrate.test.js (server) | 14 | 265509.0 | 20 | 582261.5 | 529060.0 | 900140 |
| tests/pages/nx83_release_fixture_lifetime.test.mjs (pages) | 0 | UNMEASURED | 7 | 369427 | 369427 | 742589 |
| tests/nx38_generator_output.test.mjs (net) | 0 | UNMEASURED | 19 | 367576 | 367576 | 900052 |
| tests/v2/nx08_phone_contract.test.mjs (v2) | 11 | 80303 | 20 | 292264.0 | 283211 | 404705 |
| server/test/nx144_gift.test.js (server) | 0 | UNMEASURED | 1 | 249633 | 249633 | 249633 |
| tests/voice_qa/host.test.mjs (extra) | 14 | 106292.0 | 20 | 270167.0 | 202531.5 | 900116 |
| server/test/nx91_eat.test.js (server) | 0 | UNMEASURED | 1 | 186153 | 186153 | 186153 |
| server/test/so_v2.test.js (server) | 14 | 63294.5 | 20 | 150479.5 | 138668.5 | 376997 |
| server/test/nx112_u18_cohort.test.js (server) | 0 | UNMEASURED | 2 | 135883.5 | 135883.5 | 149706 |
| tests/pages/rel1_headers.test.mjs (pages) | 14 | 160530.0 | 20 | 54811.5 | 124969.5 | 278777 |
| tests/pages/rel2_release_blockers.test.mjs (pages) | 14 | 194540.0 | 20 | 57216.0 | 121135.0 | 279784 |
| tests/pages/build_pages.test.mjs (pages) | 14 | 493806.5 | 20 | 52934.5 | 117197.5 | 712413 |
| tests/pages/glb_parts.test.mjs (pages) | 14 | 202459.0 | 20 | 50844.0 | 114370.5 | 249767 |
| server/test/nx102_route_census.test.js (server) | 0 | UNMEASURED | 3 | 109929 | 109929 | 391147 |
| server/test/jobs4_port_service.test.js (server) | 14 | 52473.5 | 20 | 119925.5 | 109589.5 | 279582 |
| server/test/nx100_shop_notices.test.js (server) | 0 | UNMEASURED | 1 | 106898 | 106898 | 106898 |
| server/test/nx140_gateway_seq_fuzz.test.js (server) | 0 | UNMEASURED | 3 | 101824 | 101824 | 148579 |
| tests/v2/nx104_bot_log_census.test.mjs (v2) | 0 | UNMEASURED | 1 | 94491 | 94491 | 94491 |
| tests/v2/nx113_b1_report.test.mjs (v2) | 0 | UNMEASURED | 2 | 84576.0 | 84576.0 | 97422 |

Concurrency 8 ends at 433f29fb3 (2026-11-10T05:37:30.411Z); concurrency 16 begins at f849c84a7 (2026-11-10T14:53:01.685Z). The image changes at the same boundary; test populations/source revisions also change, and failures/durations drift later within concurrency 16. NX38 has no concurrency-8 sample. The correlations do not isolate concurrency as a cause. Deadline-censored durations, partial reporters and absent historical memory/load measurements limit inference. G11 internal times 91,991 and 115,891 ms exceed its unchanged 90,000 ms assertion in the two packet failure runs. Existing 900 s outer budget/780 s headroom remain historical targets. Post-merge Linux CI is needed to claim a CI repair. Orchestrator-only concurrency/serial/host settings were not changed; no CI state, configuration or hold file was edited.

SCOPE_RESULT: pinned-base diff contains exactly KNOWLEDGE.md, docs/ci/NX153_TEST_TELEMETRY.md, tests/qa/nx153_telemetry.test.mjs and tools/qa/ci_test_telemetry.mjs. All tracked js/css/HTML/assets/assets_lite/content/server bytes match the pin. Therefore Activities tabs “Đời sống phố / Câu cá & diều / Bàn cờ” and Board host API v1 retain their source unchanged. scope-precommit.json and the final committed scope.json retain checks; no browser/GPU appearance claim is made.

No js/, css/, HTML or asset edit, push, deploy, release, restart, child agent, credential/account-home access or real rerun is part of this follow-up. New lessons are appended to KNOWLEDGE.md under NYGaF, as permitted by this follow-up; the unmodified original packet final checker fails only the KNOWLEDGE allowlist and its whole-file brand scan. The follow-up explicitly permits this path. KNOWLEDGE is byte-prefix/append-only versus the pin, with the same 94 existing scan hits, zero new hits, and identical pre-existing hit records (knowledge-delta.json). The other three files have zero brand hits; Provides/REQUIRES/plain-file checks pass. No contract or scanner was relaxed.

STATUS: GO (review fix 12/11): native Windows (Node 24.15) run of tests/qa/nx153_telemetry.test.mjs is 17/17 pass, 0 fail, ~13 s after passing --import as a file URL (pathToFileURL); earlier Mac 17/17 stands. Remaining gap: trusted predecessor/spec inputs were absent on the box; 19 selected failures are base/env.
