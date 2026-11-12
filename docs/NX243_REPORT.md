# NX243 allocation estimates

Pinned BASE / initial HEAD: `54becd6a9bb8d8b1f045882a9c6451ab764f4a94`; branch `mac/NX243`. Runtime: native arm64 macOS, Node v24.22.2. Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX243`. The initial tree was clean. All comparisons use this pinned SHA, never the local noibo ref. Source contracts were rechecked on BASE; log admission was checked upstream. No final_gate.log was read or synthesized.

## Change and limits

The previous geometry estimator read only CPU arrays, so a real GLBufferAttribute with ten vec3 float vertices returned 0 instead of 120 B. A shared attribute helper now derives count * itemSize * elementSize and keys external storage by native buffer identity. A private WeakMap per caller/scan Set retains the largest known extent; later larger aliases add only the increase. The supplied Set contains allocation identities only. Ordinary BufferAttribute views remain separate uploads; InterleavedBufferAttribute views share their data identity.

The previous depth calculation treated float depth-stencil as 4 B/texel and forced stencil targets to 4 B. Vendored r186 WebGLTextures.getInternalDepthFormat selects DEPTH32F_STENCIL8 for float with stencil (8 B), DEPTH24_STENCIL8 for packed/unsigned stencil (4 B, including the ushort fallback), and DEPTH_COMPONENT32F for float depth-only (4 B). The shared classifier now serves standalone textures and render targets. Target stencil state and depth texture format both inform the conservative estimate. Resolve plus samples, cube/layer multiplication, exact compressed mip data and the existing 4/3 mip approximation retain their policies.

The scanner uses the same attribute helper and Set for geometry and direct GLBufferAttribute, ordinary and interleaved references. Its 32-operation slice, 0.1 ms target, five-second scan throttle, output keys and QA entry plumbing remain intact. Everything from const KEYS through createStats is byte-identical to BASE, including frame/CPU/GPU query sampling, start/stop and renderer hooks. No world/shader geometry, budget, default flag, asset, content, route, event or entitlement changed.

Invalid public extents contribute zero. Unknown textures use the existing unknownTextures counter; no driver memory or new output field is invented. External VBO estimates cover the largest known public extent, which cannot establish the full native allocation size or driver overhead. All byte assertions use zero tolerance. There is no physical GPU-memory, visual, performance or owner-approval claim.

## TASK and A0-A6

| Item | Result | Evidence |
| --- | --- | --- |
| TASK 1 | PASS: opaque external VBOs, shared identities, independent buffers, maximum extents in three orders, clean caller Set, ordinary/interleaved identities | final.tap; bytes-table.json |
| TASK 2 | PASS: real r186 depth textures and targets, stencil float, packed, depth-only, cube, array, MRT and MSAA policies | final.tap |
| TASK 3 | PASS: direct references and geometries share accounting; both scanner traversal orders agree; slice/throttle/API remain intact | final.tap; audit-final.json |
| TASK 4 | PASS: real Three objects and opaque fake buffer identities, no GL context; invalid extents remain finite and unknowns retain the existing convention | final.tap; virtual-malformed.log |
| A0 | PASS: CLAUDE.md and relevant KNOWLEDGE.md read; no applicable APPROACH_NX243.md or AGENTS.md; 7 source REQUIRES pass with RegExp flag m on BASE | requires.json; source-hashes-base.json; instructions-presence.json; a0-a1.log |
| A1 | PASS: BASE/current caller and census searches before edits; dynamic E10 census, dynamic golden hashes; no denied enumeration/fixture/allowlist edit needed | census.txt; census-decision.md |
| A2 | PASS: test written first, production unchanged, first red assertion 0 vs 120 and second 1024 vs 2048; final 13/13 with zero failure/skip/TODO | base-production-unchanged.txt; base-red.tap (exit 1, 2 pass/11 fail); final.tap (exit 0) |
| A3 | PASS: unchanged focused neighbours 27/27, zero failure/skip/TODO; exact descriptor and alias table below | neighbours.tap (exit 0); bytes-table.md |
| A4 | PASS: pure allocation and virtual contracts proved. Package GPU/browser probes, tools/diag.mjs and visual review are N/A. Required selector includes existing CPU/SwiftShader and DOM-only fixtures | final.tap; virtual-malformed.log; audit-final.json |
| A5 | FAIL: inspected full=false, 541/1478 files and new test selected; required run interrupted at its final bounded deadline before the last server files completed | selection.json; selector-run.log; inherited-comparison.json |
| A6 | PASS: 7 REQUIRES and four Provides; syntax, changed/untracked scope, diff stat/check, validated brand allowlist with zero changed-file hits; unchanged E10 3/3; i18n output byte-identical to BASE | audit-final.json; syntax-*.log; diff-stat.txt; diff-check.txt; census.tap; i18n-comparison.json |

The unchanged E10 census was run with the new test staged, so it was included in the tracked-test census. CENSUS_ALLOW, other tests, fixtures, snapshots, shared budgets and KNOWLEDGE.md remain read-only. New test inputs are entirely local virtual descriptors, with no host path, pinned Git input or box path. All four Provides regexes and behavior are covered: geometryBytes, textureBytes, targetBytes and createStats.

## Exact byte evidence

All dimensions are 16x16 unless shown otherwise. Targets include RGBA8 color plus depth unless their descriptor says otherwise. Array target is 16x8x3. The MRT has two RGBA32F color attachments. MSAA N retains the existing multiplier 1+N.

| Kind | Descriptor | Exact bytes |
| --- | --- | ---: |
| texture | float depth-stencil 16x16 | 2048 |
| texture | packed depth24/stencil8 16x16 | 1024 |
| texture | uint depth-stencil 16x16 | 1024 |
| texture | ushort stencil fallback 16x16 | 1024 |
| texture | float depth-only 16x16 | 1024 |
| texture | uint depth-only 16x16 | 1024 |
| texture | ushort depth-only 16x16 | 512 |
| texture | float depth-stencil cube 16x16x6 | 12288 |
| texture | float depth-stencil array 16x16x3 | 6144 |
| compatible | RGBA8 | 1024 |
| compatible | RGBA32F | 4096 |
| compatible | RGBA16F | 2048 |
| compatible | RGBA32F mips | 5461.333333333333 |
| compatible | RGBA4444 | 512 |
| compatible | RGBA5551 | 512 |
| compatible | RGBA8 cube | 6144 |
| compatible | RGBA8 array | 5120 |
| compatible | ETC2 rounded blocks | 120 |
| compatible | ASTC blocks | 256 |
| compatible | BPTC blocks | 256 |
| compatible | exact compressed mip data | 38 |
| compatible | exact color mip data | 18 |
| target | default depth | 2048 |
| target | float depth-only | 2048 |
| target | float depth-stencil | 3072 |
| target | stencil flag with float depth-only texture | 3072 |
| target | depth-stencil texture with default stencil flag | 3072 |
| target | packed depth-stencil | 2048 |
| target | ushort depth-only | 1536 |
| target | ushort with stencil fallback | 2048 |
| target | float stencil MSAA4 | 15360 |
| target | color only MSAA4 | 5120 |
| target | cube float stencil | 18432 |
| target | cube float stencil MSAA2 | 55296 |
| target | array float stencil MSAA2 | 13824 |
| target | two float colors and float stencil MSAA4 | 51200 |

- shared aliases+index+morphs=120 independent VBO=120 total=240 repeat=0
- alias order=10,20,5 increments=120,120,0 total=240 identities=1
- alias order=20,5,10 increments=240,0,0 total=240 identities=1
- alias order=5,10,20 increments=60,60,120 total=240 identities=1
- ordinary same CPU array=240 separate views=120 interleaved two uploads=240 indexed+morph=252
- malformed external descriptors=21 each=0 healthy alias=120 zero vertices=0
- scanner reverse=false geo=720 tex=2048 rt=178176 gfx2=2048 unknown=0
- scanner reverse=true geo=720 tex=2048 rt=178176 gfx2=2048 unknown=0
- scanner first scan=240 cached before 5000ms=240 fresh scan at 5000ms=120; no sampling start
- unknown textures=5 unknown contribution=0 healthy texture=2048


Additional virtual checks cover sixteen malformed target descriptors and twelve malformed depth texture descriptors: all contribute zero; scanner totals stay finite, with unknownTextures=12. No GL context is constructed.

## Selection and inherited checks

`TEST_SELECT_INFO base=54becd6a9bb8d8b1f045882a9c6451ab764f4a94 changed=3 selected=541/1478 full=no graph_ms=4178 parsed=4536 reparsed=4536`

The selector was interrupted at server/test/v2_features.test.js at 14:24:30 UTC. This file and eight remaining server files did not complete. No final TEST_SELECT pass= footer exists; the literal line above is the actual inspection line, not a completed result. No assertion or selection was weakened. The table below covers 40 matching failure signatures in completed groups. Six later named server failures have bounded BASE reproductions (base-server-proc-exact.tap, base-nx140-exact.tap, base-nx140-negative-1.tap and base-nxzcap-exact.tap), but their final selected failure summary was interrupted and is not waived. This incomplete required selector is the unresolved A5 blocker. Failure signatures below compare the same named tests and preserve their raw evidence. Hash assertions retain actual and expected values. Native exceptions retain the exact exception. Software-cache comparisons retain the primary error's profile, load, phase, deadline and budget; secondary failure-snapshot timeouts remain in the raw evidence. Completed-load input failures retain the two exact missing paths and HTTP status; their timings and loopback ports naturally vary. Ephemeral localhost ports, process IDs inside /proc/self/task/<pid>/children and owned NX08 temporary-root names are normalized without changing the session exit code or signal. The three G17 viewport/theme failures reproduce the complete assertion payload on BASE, including identical zero SVG use-element bounds; only the loopback port differs. Full raw DOM payloads remain in both logs. NX140 retains its failure code, case, fault counters, child exit/signal/runtime and actual/expected; only its scratch evidence-directory suffix is normalized. Its two negative cases fail the same replay-verification assertion on BASE and current under concurrent validation; the first isolated BASE run passed those two and is retained. Its clean sequence exceeds the native child RSS cap on BASE.

| Selected case | Classification | Identical failure | BASE evidence |
| --- | --- | --- | --- |
| tests/a10_lm_night.test.mjs: all existing geometry helpers retain base counts AND vertex data with night options off | base/env | Same actual/expected assertion payload | base-a10-exact.tap |
| tests/fix2fu_watchdog.test.mjs: FIX2FU external watchdog terminates a blocked child event loop and records a failed partial run | base/env | Error: ENOENT: no such file or directory, scandir '/proc' | base-selected-early.tap |
| tests/fix2fu_watchdog.test.mjs: FIX2FU idle watchdog also kills owned descendants with separate process groups | base/env | Error: ENOENT: no such file or directory, scandir '/proc' | base-selected-early.tap |
| tests/fix2fu_watchdog.test.mjs: FIX2FU watchdog preserves the probe exit and summary on normal completion | base/env | Error: ENOENT: no such file or directory, scandir '/proc' | base-selected-early.tap |
| tests/gfx_xb2c_health_world_t1.test.mjs: browser world cache: reload after streamed LOD0 has hits and no worker/cache/GL timeouts | base/env | Error: xb2c_phase_timeout:post_frames:15000 | base-health-t1-retry.tap |
| tests/gfx_xb2c_health_world_t3.test.mjs: browser world cache: reload after streamed LOD0 has hits and no worker/cache/GL timeouts | base/env | Error: xb2c_phase_timeout:post_frames:15000 | base-health-world.tap |
| tests/gfx_xb5b5_contract.test.mjs: immutable authored provenance, pass1/2 bytes, source words and no caller mutation | base/env | Same actual/expected assertion payload | base-provenance-exact.tap |
| tests/gfx_xb5bsl_slices.test.mjs: XB5bSLFU pass1 and pass2 yield inside gradual callbacks with exact dispatch tapes | base/env | Same actual/expected assertion payload | base-slices-exact.tap |
| tests/nx86_mackit_negative_fixture.test.mjs: NX86 actual original consumer passes inside a three-slot outer environment | base/env | AttributeError: dlsym(RTLD_DEFAULT, prctl): symbol not found | base-root-env-exact.tap |
| tests/nx86_mackit_negative_fixture.test.mjs: NX86 supervisor reaps detached descendants and removes owned fixtures on failure | base/env | AttributeError: dlsym(RTLD_DEFAULT, prctl): symbol not found | base-root-env-exact.tap |
| tests/nx86_mackit_negative_fixture.test.mjs: NX86 supervisor reaps detached descendants and removes owned fixtures on abort | base/env | AttributeError: dlsym(RTLD_DEFAULT, prctl): symbol not found | base-root-env-exact.tap |
| tests/nx86_mackit_negative_fixture.test.mjs: NX86 supervisor reaps detached descendants and removes owned fixtures on deadline | base/env | AttributeError: dlsym(RTLD_DEFAULT, prctl): symbol not found | base-root-env-exact.tap |
| tests/nx87_overlap_fixture_contract.test.mjs: complete original consumer with absent host archives and unrelated cwd | base/env | subprocess.TimeoutExpired: Command '['ps', '-axo', 'pid,ppid,pgid,stat,rss']' timed out after 1 seconds | base-nx87-load-5.tap |
| tests/nx87_overlap_fixture_contract.test.mjs: all 32 actual spec mutations fail their relevant original assertion and restore cleanly | base/env | subprocess.TimeoutExpired: Command '['ps', '-axo', 'pid,ppid,pgid,stat,rss']' timed out after 1 seconds | base-root-env-exact.tap |
| tests/world1_ridge_dragons.test.mjs: solid ridge stays visible along its axis, inside the ridge, and within both tier budgets | base/env | Same actual/expected assertion payload | base-root-env-exact.tap |
| tests/v2/i1e_activation.test.mjs: I1e smoke timeout cleans a real detached grandchild before returning | base/env | Error: ENOENT: no such file or directory, scandir '/proc' | base-i1e-exact.tap |
| tests/v2/nx07_migration_scope.test.mjs: NX07 migration scope: migration 220 target accepts current catch-up | base/env | Same assertion | base-nx07-exact.tap |
| tests/v2/nx07_migration_scope.test.mjs: NX07 migration scope: G9r migration 240 target accepts current catch-up | base/env | Same assertion | base-nx07-exact.tap |
| tests/v2/nx07_migration_scope.test.mjs: NX07 migration scope: unrelated forward DDL and fresh-history negative mutations | base/env | Same assertion | base-nx07-full-sequence.tap |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs: NX75 lifetime: actual NX07 target cancellation drains startup before the next target | base/env | Same actual/expected assertion payload | base-nx75-nx76-exact.tap |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs: NX75 lifetime: actual G7 startup cancellation closes the acquired DB before game mode starts | base/env | Same assertion | base-nx75-nx76-exact.tap |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs: NX75 lifetime: acquisition, assertion and cleanup faults retain ownership and rejection | base/env | Same assertion | base-nx75-nx76-exact.tap |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs: NX75 lifetime: parent exit and deadline both reap detached owners before scratch removal | base/env | Same assertion | base-nx75-nx76-exact.tap |
| tests/v2/nx76_phone_fixture_ownership.test.mjs: NX76 runChild close waits for delayed descendant checks before releasing the borrowed owner | base/env | Same assertion | base-nx75-nx76-exact.tap |
| tests/v2/nx76_phone_fixture_ownership.test.mjs: NX76 runChild timeout reaps a TERM-resistant detached descendant | base/env | Same assertion | base-nx75-nx76-exact.tap |
| tests/v2/nx76_phone_fixture_ownership.test.mjs: NX76 real G8 QueueCard requires the captured readiness account and keeps leave receipt identity | base/env | Same assertion | base-nx75-nx76-exact.tap |
| tests/v2/nx76_phone_fixture_ownership.test.mjs: NX76 resource cleanup is awaited, idempotent and exposes every body/disposal failure | base/env | Same assertion | base-nx75-nx76-exact.tap |
| tests/v2/nx76_phone_fixture_ownership.test.mjs: NX76 real authority setup fault is asserted and all owned disposers run | base/env | Same assertion | base-nx75-nx76-exact.tap |
| tests/v2/nx76_phone_fixture_ownership.test.mjs: NX76 real authority dispose fault is asserted and all owned disposers run | base/env | Same assertion | base-nx75-nx76-exact.tap |
| tests/v2/nx76_phone_fixture_ownership.test.mjs: NX76 runChild cancellation awaits the resistant detached descendant without timing out | base/env | Same assertion | base-nx75-nx76-exact.tap |
| tests/v2/nx76_phone_fixture_ownership.test.mjs: NX76 runChild spawn error is bounded and leaves the borrowed owner available | base/env | Same assertion | base-nx75-nx76-exact.tap |
| tests/gfx_xb2c_health_world_t1.test.mjs: browser world cache: reload after streamed LOD0 has hits and no worker/cache/GL timeouts | base/env | Required fixture inputs return 404: /assets_lite/audio/ambience/ambience-street.ogg:404, /assets_lite/horizon/land.png:404 | base-health-t1-complete.tap |
| tests/v2/g17b_cups_tab_dom.test.mjs: 390 px day | base/env | Same assertion | base-g17-focus-1.tap |
| tests/v2/g17b_cups_tab_dom.test.mjs: 1280 px day | base/env | Same assertion | base-g17-focus-2.tap |
| tests/v2/g17b_cups_tab_dom.test.mjs: 1280 px night | base/env | Same assertion | base-g17-focus-1.tap |
| tests/pages/build_pages.test.mjs: tests/pages/build_pages.test.mjs | base/env | Same assertion | base-pages-bounded.tap |
| tests/pages/glb_parts.test.mjs: kế hoạch dựng từ HEAD: bản gốc OVERSIZE được phát hành = các phần (không còn tệp nguyên), lite nguyên tệp, mọi tệp ≤ 25 MiB | base/env | Same assertion | base-glb-parts-exact.tap |
| tests/pages/nx165_publication_recovery.test.mjs: tests/pages/nx165_publication_recovery.test.mjs | base/env | Same assertion | base-pages-bounded.tap |
| tests/pages/nx83_release_fixture_lifetime.test.mjs: tests/pages/nx83_release_fixture_lifetime.test.mjs | base/env | Same assertion | base-pages-bounded.tap |
| tests/i18n/nx131_js_scan.test.mjs: actual js inventory is byte deterministic, complete per-owner, and covered by version:1 baseline | base/env | Same assertion | base-nx131-exact.tap |

The ps supervisor case was intermittent: several exact base passes preceded the matching one-second ps timeout during the same concurrent software-cache validation conditions as the selected failure. No source, assertion or fixture deadline was changed. The initial T1 base cache attempt timed out during navigation; its exact retry reproduced the selected post_frames error. Both attempts are retained.

The initial exact 3600-second selector command timed out in native Pages bootstrap; the full 541-file rerun uses the same tool arguments and assertions, with only externally bounded BASE-reproduced native hangs. The retry initially had a 4800-second outer deadline. Its monitor was replaced before expiry by a guarded continuation ending at 14:24:30 UTC; the selector process, original argv, output streams and assertions continued intact. The retired monitor exits 143, separately from the selector child result recorded in selector-bounded.lifecycle.json and selector-deadline-handoff.json. This leaves three minutes for finalization before the hard job stop. The five Pages files are attempted on both trees under the same 180-second file bound, and their failure evidence and signals are retained in base-pages-bounded.lifecycle.json and selector-bounded.lifecycle.json. The optional esbuild transport switch was also probed on BASE and did not resolve the stall; it is not used for the final run.

The Linux-only watchdog produced all three recorded /proc failures and retained live handles. After bounded BASE reproduction, only its identified owned stuck worker and child were terminated so the remaining selected files could run; those failures remain in the selector result (watchdog-containment.json). The I1e file also retained handles after all eleven declared tests and hooks had reported completion; its already-recorded /proc failure matches BASE, and only that identified completed worker/subtree was terminated (i1e-completed-containment.json). A planned migration-worker containment was refused because the worker had already exited; no signal was sent (nx07-containment.log). Bounded base hangs/cancellations are retained rather than represented as passes. Temporary detached BASE worktree and known owned residual test processes are removed before the final self-review. Finalization records are in cleanup-final.json and self_review.md.

The i18n checker exits 1 on both trees: 9,657 findings in 911 owner files, byte-identical output SHA256 a59b3f8cf49a493cc6c35cb3e02ea3945018a8c68b22237e001f85399212380c. This is inherited; no Vietnamese JS literal was added. Initial evidence-capture issues (a nonexistent root package.json search and combined selector stdout/stderr) were corrected before consuming the final artifacts; selection.json contains clean JSON with stderr in selection.stderr. Intermediate comparison-helper attempts exposed missing ephemeral-port normalization and an invalid URL placeholder; the final helper uses a valid canonical loopback port, and all raw selected/base test logs remain unchanged. Final selection membership is identical (selection-final-comparison.json).

## Source hashes (SHA256)

| Source | BASE | Final |
| --- | --- | --- |
| js/gfx/stats.js | 64bb105bc7af4b308efd476896de8473becc8e15f06988098c17c47cafdfaf8e | d5591c7f780eb67f9cda83f80c8b4a439399068b87f8692260fdde0a2eaf696e |
| tests/gfx_nx243_allocation_bytes.test.mjs | new | a6205026b3f36e270079b67d55965239fbd35c67d3fb8845dceb9083166ce27e |
| lib/three.core.js | 53f3a931c33474f07d5b45c352a044e13824cd2f5c712a5a4e96f2b3128ab88b | 53f3a931c33474f07d5b45c352a044e13824cd2f5c712a5a4e96f2b3128ab88b |
| lib/three.module.js | 9052042d676cb0fdc1ddfefe193053f34b7ac0513a616fdac4535d49987812ea | 9052042d676cb0fdc1ddfefe193053f34b7ac0513a616fdac4535d49987812ea |
| tests/net/register.mjs | a42141d3aab1a58f4adf89c85cc574e48c5a1ed29364a9a2789fd9e53781bd04 | a42141d3aab1a58f4adf89c85cc574e48c5a1ed29364a9a2789fd9e53781bd04 |
| tools/ci_brand_grep.mjs | d984cba9f6348b3e3cdd440d7d00920416c96dd74536b8f6968128f7eb833da8 | d984cba9f6348b3e3cdd440d7d00920416c96dd74536b8f6968128f7eb833da8 |

Full source/blob records are in source-hashes-base.json and source-hashes-final.json. Documentation identity and the final commit are recorded outside the checkout, avoiding a self-referential report hash.

## Commands and exits

All long commands use the supplied local deadline helper. All paths are the exact native resolved paths; no install/download was used. Commands below ran in the task worktree except base-* comparisons, which ran in the temporary detached BASE worktree. a0_a1.mjs (dl 180 node /Users/macstudio/hp-world-work/jobs-out/NX243/a0_a1.mjs) returned 0 and saved both contract and census evidence. Full command records, including bounds and cwd, are in commands.jsonl.

| Evidence | Exit | Command |
| --- | ---: | --- |
| base-red.tap | 1 | `dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=540000 tests/gfx_nx243_allocation_bytes.test.mjs` |
| final.tap | 0 | `dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=540000 tests/gfx_nx243_allocation_bytes.test.mjs` |
| neighbours.tap | 0 | `dl 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=840000 tests/gfx_stats.test.mjs tests/gfx_ktx2.test.mjs tests/gfx_xb3_pool.test.mjs` |
| selection.json | 0 | `dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 54becd6a9bb8d8b1f045882a9c6451ab764f4a94 --json --no-cache` |
| selection.json | 0 | `dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 54becd6a9bb8d8b1f045882a9c6451ab764f4a94 --json --no-cache` |
| audit-final.log | 0 | `dl 120 node /Users/macstudio/hp-world-work/jobs-out/NX243/a6_audit.mjs` |
| syntax-stats.log | 0 | `dl 60 node --check js/gfx/stats.js` |
| syntax-test.log | 0 | `dl 60 node --check tests/gfx_nx243_allocation_bytes.test.mjs` |
| census.tap | 0 | `dl 300 node --import ./tests/net/register.mjs --test tests/e10_hermetic_census.test.mjs` |
| i18n.log | 1 | `dl 300 node tools/check_i18n_js.mjs --ci` |
| base-worktree-add.log | 0 | `dl 300 git worktree add --detach /Users/macstudio/hp-world-work/jobs-out/NX243/base 54becd6a9bb8d8b1f045882a9c6451ab764f4a94` |
| base-i18n.log | 1 | `dl 300 node tools/check_i18n_js.mjs --ci` |
| base-selected-early.tap | 124 | `dl 180 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=150000 '--test-name-pattern=^(all existing geometry helpers retain base counts AND vertex data with night options off\|FIX2FU external watchdog terminates a blocked child event loop and records a failed partial run\|FIX2FU idle watchdog also kills owned descendants with separate process groups\|FIX2FU watchdog preserves the probe exit and summary on normal completion)$' tests/a10_lm_night.test.mjs tests/fix2fu_watchdog.test.mjs` |
| watchdog-containment.log | 0 | `dl 60 node /Users/macstudio/hp-world-work/jobs-out/NX243/contain-watchdog.mjs` |
| base-a10-exact.tap | 1 | `dl 90 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=60000 '--test-name-pattern=^all existing geometry helpers retain base counts AND vertex data with night options off$' tests/a10_lm_night.test.mjs` |
| final-a10-exact.tap | 1 | `dl 90 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=60000 '--test-name-pattern=^all existing geometry helpers retain base counts AND vertex data with night options off$' tests/a10_lm_night.test.mjs` |
| base-provenance-exact.tap | 1 | `dl 90 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=60000 '--test-name-pattern=^immutable authored provenance, pass1/2 bytes, source words and no caller mutation$' tests/gfx_xb5b5_contract.test.mjs` |
| final-provenance-exact.tap | 1 | `dl 90 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=60000 '--test-name-pattern=^immutable authored provenance, pass1/2 bytes, source words and no caller mutation$' tests/gfx_xb5b5_contract.test.mjs` |
| base-slices-exact.tap | 1 | `dl 120 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=90000 '--test-name-pattern=^XB5bSLFU pass1 and pass2 yield inside gradual callbacks with exact dispatch tapes$' tests/gfx_xb5bsl_slices.test.mjs` |
| final-slices-exact.tap | 1 | `dl 120 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=90000 '--test-name-pattern=^XB5bSLFU pass1 and pass2 yield inside gradual callbacks with exact dispatch tapes$' tests/gfx_xb5bsl_slices.test.mjs` |
| base-health-world.tap | 1 | `dl 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=840000 tests/gfx_xb2c_health_world_t1.test.mjs tests/gfx_xb2c_health_world_t3.test.mjs` |
| virtual-malformed.log | 0 | `dl 90 node --import ./tests/net/register.mjs /Users/macstudio/hp-world-work/jobs-out/NX243/virtual-malformed.mjs` |
| base-health-t1-retry.tap | 1 | `dl 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=840000 tests/gfx_xb2c_health_world_t1.test.mjs` |
| base-root-env-exact.tap | 1 | `dl 300 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=240000 '--test-name-pattern=^(NX86 actual original consumer passes inside a three-slot outer environment\|NX86 supervisor reaps detached descendants and removes owned fixtures on (failure\|abort\|deadline)\|complete original consumer with absent host archives and unrelated cwd\|all 32 actual spec mutations fail their relevant original assertion and restore cleanly\|solid ridge stays visible along its axis, inside the ridge, and within both tier budgets)$' tests/nx86_mackit_negative_fixture.test.mjs tests/nx87_overlap_fixture_contract.test.mjs tests/world1_ridge_dragons.test.mjs` |
| final-root-env-exact.tap | 1 | `dl 300 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=240000 '--test-name-pattern=^(NX86 actual original consumer passes inside a three-slot outer environment\|NX86 supervisor reaps detached descendants and removes owned fixtures on (failure\|abort\|deadline)\|complete original consumer with absent host archives and unrelated cwd\|all 32 actual spec mutations fail their relevant original assertion and restore cleanly\|solid ridge stays visible along its axis, inside the ridge, and within both tier budgets)$' tests/nx86_mackit_negative_fixture.test.mjs tests/nx87_overlap_fixture_contract.test.mjs tests/world1_ridge_dragons.test.mjs` |
| base-nx87-consumer-1.tap | 0 | `dl 120 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=90000 '--test-name-pattern=^complete original consumer with absent host archives and unrelated cwd$' tests/nx87_overlap_fixture_contract.test.mjs` |
| base-nx87-consumer-2.tap | 0 | `dl 120 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=90000 '--test-name-pattern=^complete original consumer with absent host archives and unrelated cwd$' tests/nx87_overlap_fixture_contract.test.mjs` |
| base-nx87-consumer-3.tap | 0 | `dl 120 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=90000 '--test-name-pattern=^complete original consumer with absent host archives and unrelated cwd$' tests/nx87_overlap_fixture_contract.test.mjs` |
| inherited-comparison.log | 1 | `dl 90 node /Users/macstudio/hp-world-work/jobs-out/NX243/compare-inherited.mjs` |
| base-nx87-repeat-1.tap | 0 | `dl 120 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=90000 '--test-name-pattern=^complete original consumer with absent host archives and unrelated cwd$' tests/nx87_overlap_fixture_contract.test.mjs` |
| base-nx87-repeat-2.tap | 0 | `dl 120 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=90000 '--test-name-pattern=^complete original consumer with absent host archives and unrelated cwd$' tests/nx87_overlap_fixture_contract.test.mjs` |
| base-nx87-repeat-3.tap | 0 | `dl 120 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=90000 '--test-name-pattern=^complete original consumer with absent host archives and unrelated cwd$' tests/nx87_overlap_fixture_contract.test.mjs` |
| base-nx87-repeat-4.tap | 0 | `dl 120 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=90000 '--test-name-pattern=^complete original consumer with absent host archives and unrelated cwd$' tests/nx87_overlap_fixture_contract.test.mjs` |
| base-nx87-repeat-5.tap | 0 | `dl 120 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=90000 '--test-name-pattern=^complete original consumer with absent host archives and unrelated cwd$' tests/nx87_overlap_fixture_contract.test.mjs` |
| base-nx87-replays.log | 1 | `dl 660 zsh /Users/macstudio/hp-world-work/jobs-out/NX243/replay-nx87.sh` |
| final-i1e-exact.tap | 1 | `dl 90 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=60000 '--test-name-pattern=^I1e smoke timeout cleans a real detached grandchild before returning$' tests/v2/i1e_activation.test.mjs` |
| base-nx87-load-1.tap | 0 | `dl 120 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=90000 '--test-name-pattern=^complete original consumer with absent host archives and unrelated cwd$' tests/nx87_overlap_fixture_contract.test.mjs` |
| base-nx87-load-2.tap | 0 | `dl 120 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=90000 '--test-name-pattern=^complete original consumer with absent host archives and unrelated cwd$' tests/nx87_overlap_fixture_contract.test.mjs` |
| base-nx87-load-3.tap | 0 | `dl 120 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=90000 '--test-name-pattern=^complete original consumer with absent host archives and unrelated cwd$' tests/nx87_overlap_fixture_contract.test.mjs` |
| base-nx87-load-4.tap | 0 | `dl 120 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=90000 '--test-name-pattern=^complete original consumer with absent host archives and unrelated cwd$' tests/nx87_overlap_fixture_contract.test.mjs` |
| base-nx87-load-5.tap | 1 | `dl 120 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=90000 '--test-name-pattern=^complete original consumer with absent host archives and unrelated cwd$' tests/nx87_overlap_fixture_contract.test.mjs` |
| base-nx87-load-replays.log | 0 | `dl 660 zsh /Users/macstudio/hp-world-work/jobs-out/NX243/replay-nx87.sh load` |
| base-i1e-exact.tap | 124 | `dl 90 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=60000 '--test-name-pattern=^I1e smoke timeout cleans a real detached grandchild before returning$' tests/v2/i1e_activation.test.mjs` |
| base-nx07-exact.tap | 124 | `dl 180 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=150000 tests/v2/nx07_migration_scope.test.mjs` |
| base-health-t1-load.tap | 1 | `dl 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=840000 tests/gfx_xb2c_health_world_t1.test.mjs` |
| nx07-containment.log | 1 | `dl 60 node /Users/macstudio/hp-world-work/jobs-out/NX243/contain-nx07.mjs` |
| base-nx07-mutations-exact.tap | 0 | `dl 360 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=330000 '--test-name-pattern=^NX07 migration scope: unrelated forward DDL and fresh-history negative mutations$' tests/v2/nx07_migration_scope.test.mjs` |
| inherited-comparison.log | 1 | `dl 90 node /Users/macstudio/hp-world-work/jobs-out/NX243/compare-inherited.mjs` |
| base-nx75-nx76-exact.tap | 1 | `dl 360 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=330000 tests/v2/nx75_migration_fixture_lifetime.test.mjs tests/v2/nx76_phone_fixture_ownership.test.mjs` |
| inherited-comparison.log | 1 | `dl 90 node /Users/macstudio/hp-world-work/jobs-out/NX243/compare-inherited.mjs` |
| base-nx07-concurrent-software.tap | 1 | `dl 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=840000 tests/gfx_xb2c_health_world_t1.test.mjs` |
| base-nx07-full-sequence.tap | 1 | `dl 420 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=390000 tests/v2/nx07_migration_scope.test.mjs` |
| base-pages-default.tap | 124 | `dl 90 node --test tests/pages/build_pages.test.mjs` |
| inherited-comparison.log | 0 | `dl 90 node /Users/macstudio/hp-world-work/jobs-out/NX243/compare-inherited.mjs` |
| selector-run.log | 124 | `dl 3600 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 54becd6a9bb8d8b1f045882a9c6451ab764f4a94 --run --no-cache` |
| base-pages-esbuild-sync.tap | 124 | `dl 300 env ESBUILD_WORKER_THREADS=0 node --test tests/pages/build_pages.test.mjs` |
| base-pages-bounded.tap | 1 | `dl 240 node /Users/macstudio/hp-world-work/jobs-out/NX243/bounded-run.mjs pages` |
| inherited-comparison.log | 0 | `dl 90 node /Users/macstudio/hp-world-work/jobs-out/NX243/compare-inherited.mjs` |
| inherited-comparison.log | 1 | `dl 90 node /Users/macstudio/hp-world-work/jobs-out/NX243/compare-inherited.mjs` |
| inherited-comparison.log | 1 | `dl 90 node /Users/macstudio/hp-world-work/jobs-out/NX243/compare-inherited.mjs` |
| base-health-t1-complete.tap | 1 | `dl 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=840000 tests/gfx_xb2c_health_world_t1.test.mjs` |
| inherited-comparison.log | 0 | `dl 90 node /Users/macstudio/hp-world-work/jobs-out/NX243/compare-inherited.mjs` |
| i1e-completed-containment.log | 0 | `dl 60 node /Users/macstudio/hp-world-work/jobs-out/NX243/contain-completed-file.mjs tests/v2/i1e_activation.test.mjs` |
| inherited-comparison.log | 1 | `dl 90 node /Users/macstudio/hp-world-work/jobs-out/NX243/compare-inherited.mjs` |
| process-cleanup-audit.log | 0 | `dl 90 node /Users/macstudio/hp-world-work/jobs-out/NX243/cleanup-processes.mjs audit` |
| base-g17-dom-exact.tap | 0 | `dl 240 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=210000 tests/v2/g17b_cups_tab_dom.test.mjs` |
| inherited-comparison.log | 1 | `dl 90 node /Users/macstudio/hp-world-work/jobs-out/NX243/compare-inherited.mjs` |
| base-g17-dom-retry.tap | 0 | `dl 240 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=210000 tests/v2/g17b_cups_tab_dom.test.mjs` |
| base-glb-parts-exact.tap | 1 | `dl 300 node --test '--test-name-pattern=kế hoạch dựng từ HEAD: bản gốc OVERSIZE được phát hành' tests/pages/glb_parts.test.mjs` |
| inherited-comparison.log | 1 | `dl 90 node /Users/macstudio/hp-world-work/jobs-out/NX243/compare-inherited.mjs` |
| base-g17-solo-1.tap | 1 | `dl 240 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=210000 tests/v2/g17b_cups_tab_dom.test.mjs` |
| base-g17-solo-2.tap | 0 | `dl 240 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=210000 tests/v2/g17b_cups_tab_dom.test.mjs` |
| base-g17-solo-3.tap | 0 | `dl 240 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=210000 tests/v2/g17b_cups_tab_dom.test.mjs` |
| final-g17-solo-1.tap | 0 | `dl 240 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=210000 tests/v2/g17b_cups_tab_dom.test.mjs` |
| final-g17-solo-2.tap | 0 | `dl 240 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=210000 tests/v2/g17b_cups_tab_dom.test.mjs` |
| final-g17-solo-3.tap | 1 | `dl 240 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=210000 tests/v2/g17b_cups_tab_dom.test.mjs` |
| g17-isolated-replays.log | 1 | `dl 1500 zsh -c 'zsh "$OUT/replay-g17.sh" base; zsh "$OUT/replay-g17.sh" final'` |
| base-nx131-exact.tap | 1 | `dl 300 node --test tests/i18n/nx131_js_scan.test.mjs` |
| inherited-comparison.log | 1 | `dl 90 node /Users/macstudio/hp-world-work/jobs-out/NX243/compare-inherited.mjs` |
| base-g17-focus-1.tap | 1 | `dl 180 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=150000 '--test-name-pattern=G17bF DOM:' tests/v2/g17b_cups_tab_dom.test.mjs` |
| base-g17-focus-3.tap | 1 | `dl 180 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=150000 '--test-name-pattern=G17bF DOM:' tests/v2/g17b_cups_tab_dom.test.mjs` |
| base-g17-focus-2.tap | 1 | `dl 180 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=150000 '--test-name-pattern=G17bF DOM:' tests/v2/g17b_cups_tab_dom.test.mjs` |
| inherited-comparison.log | 1 | `dl 90 node /Users/macstudio/hp-world-work/jobs-out/NX243/compare-inherited.mjs` |
| inherited-comparison.log | 1 | `dl 90 node /Users/macstudio/hp-world-work/jobs-out/NX243/compare-inherited.mjs` |
| inherited-comparison.log | 0 | `dl 90 node /Users/macstudio/hp-world-work/jobs-out/NX243/compare-inherited.mjs` |
| process-cleanup-base.log | 0 | `dl 150 node /Users/macstudio/hp-world-work/jobs-out/NX243/cleanup-processes.mjs kill-base` |
| audit-final.log | 0 | `dl 120 node /Users/macstudio/hp-world-work/jobs-out/NX243/a6_audit.mjs` |
| selection-final.json | 0 | `dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 54becd6a9bb8d8b1f045882a9c6451ab764f4a94 --json --no-cache` |
| base-nx140-exact.tap | 1 | `dl 300 node --test --test-concurrency=1 test/nx140_gateway_seq_fuzz.test.js` |
| base-nx140-negative-1.tap | 1 | `dl 180 node --test --test-concurrency=1 '--test-name-pattern=NX140 observes' test/nx140_gateway_seq_fuzz.test.js` |
| base-nx140-negative-2.tap | 1 | `dl 180 node --test --test-concurrency=1 '--test-name-pattern=NX140 observes' test/nx140_gateway_seq_fuzz.test.js` |
| final-nx140-negative.tap | 1 | `dl 180 node --test --test-concurrency=1 '--test-name-pattern=NX140 observes' test/nx140_gateway_seq_fuzz.test.js` |
| base-server-proc-exact.tap | 1 | `dl 180 node --test --test-concurrency=1 '--test-name-pattern=I1a durable reopen across VN midnight\|I1e rejected options and startup timeout' test/i1a_economy.test.js test/i1e_internal.test.js` |
| inherited-comparison.log | 0 | `dl 90 node /Users/macstudio/hp-world-work/jobs-out/NX243/compare-inherited.mjs` |
| selector-bounded-run.log | 143 | `dl 4800 node /Users/macstudio/hp-world-work/jobs-out/NX243/bounded-run.mjs selector --base 54becd6a9bb8d8b1f045882a9c6451ab764f4a94 --run --no-cache` |
| base-nxzcap-exact.tap | 1 | `dl 90 node --test --test-concurrency=1 '--test-name-pattern=NXZCAP normal FEATURES port route: near-cap receipt survives same submit and forced reconnect once' test/nxzcap_port_room.test.js` |
| selector-deadline-handoff.log | 124 | `dl 280 node /Users/macstudio/hp-world-work/jobs-out/NX243/selector-deadline-handoff.mjs` |
| process-cleanup-final.log | 0 | `dl 90 node /Users/macstudio/hp-world-work/jobs-out/NX243/cleanup-processes.mjs kill` |
| cleanup-worktree.log | 0 | `dl 60 node /Users/macstudio/hp-world-work/jobs-out/NX243/cleanup-worktree.mjs` |
| inherited-comparison.log | 0 | `dl 30 node /Users/macstudio/hp-world-work/jobs-out/NX243/compare-inherited.mjs` |

## NX243 (2026-11-12)

A CPU array does not identify every GPU buffer allocation. External GLBufferAttribute aliases share a native buffer identity and can expose different public extents; count the maximum using incremental deltas across a shared scan Set. Keep extent metadata private so caller Sets contain only allocation identities. Derive depth bytes from the vendored renderer's selected internal format, including float depth-stencil and target stencil state. Preserve conservative sample/layer policies and keep allocation estimates separate from driver memory and GPU timer measurements.

STATUS: NO-GO: required selector incomplete at bounded deadline
