# NPCM10 — dialogue portraits, phase 1

The portrait implementation is complete and committed on `mac/NPCM10`. All nine new portrait tests and all nineteen existing dialogue tests pass. The required whole-selection command reached its 1,800-second deadline, and the required final helper still refuses unchanged platform-icon strings in the manifest. These required gates remain unsuccessful; this is not a readiness or in-game approval claim.

- Pinned BASE, captured before edits: `a021137dc3228190ac39ea6e40b965be21f562f1`.
- Implementation SHA: `db4c596453df9038de6ad2376e6dea9a5d1a5e86`.
- Output directory: `/Users/macstudio/hp-world-work/jobs-out/NPCM10`; INPUT: `$OUT/NPCM10-in`.
- Native arm64 host; Node 24.22.2; Blender 5.2.3 LTS. Crop and sheet work used image I/O and numpy on CPU, one thread, no render/GPU evidence.
- The implementation stopped changing at the implementation commit. Later work is validation and this report.

## TASK 1–6

| Item | Result | Implementation and evidence |
| --- | --- | --- |
| TASK 1 | PASS | [portraits.py](/Users/macstudio/hp-world-work/macq/wt/NPCM10/tools/npcm/portraits.py) measures h from the supplied front bbox; the head-band median uses figure pixels from the complement of four-connected border paper flood fill, CIE76 threshold 12. Front canvas colour falls back to top-level bg_rgb for the two older records. S=round(.30h); top=bboxTop-round(.03h); the whole square shifts inside crop_box and fails if it cannot fit. No square is shrunk. Box-filter output is rounded encoded sRGB, opaque VP8 WebP quality 80. The measurement mask never changes an output pixel. [Crop records](/Users/macstudio/hp-world-work/jobs-out/NPCM10/portraits_records.json) contain box, h, centre and both byte counts. |
| TASK 2 | PASS | [portraits.mjs](/Users/macstudio/hp-world-work/macq/wt/NPCM10/tools/npcm/portraits.mjs) validates choices and sheet hashes against the supplied prompt/model ledger, builds 12 canonical rows and exactly 24 files, writes deeply frozen deterministic [data](/Users/macstudio/hp-world-work/macq/wt/NPCM10/js/npcm/portraits_data.js), and checks identity, exact filenames, RIFF/VP8 dimensions, bytes/SHA and caps. Two builds match every image, generated module and record byte; negative drift control fails and restoration passes. |
| TASK 3 | PASS | [Pure lookup](/Users/macstudio/hp-world-work/macq/wt/NPCM10/js/npcm/portraits.js): tiers 0–1 return 128; 2–3 return 256; unknown identities or invalid tiers return null. All 48 row/tier combinations and prototype-like unknown keys are tested. |
| TASK 4 | PASS | [Dialogue](/Users/macstudio/hp-world-work/macq/wt/NPCM10/js/npc80/talk_ui.js) adds only the static flag import and opt-in image handling. Show creates one decorative 64×64 image before h2, without src. A frame with context supplies its one lookup before the news/v2 returns. Next retains one image; unknown/error removes it; late errors cannot remove a replacement; close/dispose remove it. Deferred loading never writes the DOM or changes focus; frames never call show/focus. Flag-off loader count stays zero and the labelled pinned-base tag/text/button control matches. |
| TASK 5 | PASS | 24 exact includes with the required provenance reason. [Comparison](/Users/macstudio/hp-world-work/jobs-out/NPCM10/brand_compare.json) verifies every original manifest byte is unchanged after removing those additions. [Committed Pages selection](/Users/macstudio/hp-world-work/jobs-out/NPCM10/pages_selection_audit.json) includes all 24 files with exact bytes/SHA and no portrait refusal. The complete Pages build refuses before writing because of inherited findings, described below. |
| TASK 6 | PASS | [portraits_sheet.jpg](/Users/macstudio/hp-world-work/jobs-out/NPCM10/portraits_sheet.jpg) is a 1024×768, four-column by three-row grid of the shipped 256 crops, in portrait-table order, with no text or marks added. It is supplied for the orchestrator's review; no visual approval is claimed. |

The independent [source-pixel oracle](/Users/macstudio/hp-world-work/jobs-out/NPCM10/crop_oracle.json) decodes all twelve PNGs using standard PNG filters, verifies every decoded source sample equals the cropper's input, checks exact rational pixel-area averages within nearest-byte rounding, and re-encodes all 24 direct crops to identical shipped bytes. Its enclosed-paper-colour control preserves light interior figure pixels. The separate image I/O probe also proves actual WebP writing and preservation of byte sRGB samples without a scene view transform.

## Inputs and provenance

Archive SHA-256: `3841b90ac3ab220e6cb1285313e513a28b3a76df26d47507fff383a81bc87997`. Checksum-file SHA-256: `5d2e2ffbbf745e09c6df95672a17597aaf3f58c7233d7222289f287e32c924c6`. MANIFEST SHA-256: `fe3b94ce879c73525f695407aa36549d6a968195fd3049659558f4f9aa6bffb0`.

Verification and extraction were bounded by 120 seconds. All 34 tar members were checked for absolute/parent-traversal paths, backslashes, links and special entries before extraction. The first attempt hit an unavailable Python tarfile filter keyword before any extraction; the retry used the already explicit member checks and passed. Both outcomes are retained in `bootstrap-initial.log` and `bootstrap.json`. All 33 packet manifest hashes pass the supplied inputs checker.

Ledger SHA-256: `2accbbb98e92d772403286cfabcbf06b9d9ca6bddf62c9eee61fa72b72b7bbae`. Choices SHA-256: `02ef4dfb58e81d536b07abd87574da3c8d3f66c76be6062f37e05797c6c1c37a`. Source concepts are the owner's chosen generated sheets; the ledger contains their model/prompt provenance. The selected Thảo concept is option 2.

| id / option | sheet SHA-256 | crop JSON SHA-256 |
| --- | --- | --- |
| guide / 1 | f90de866d25295e62d26fa46bb7fbcc7d8dec2767d9bc43f8020a647f6cad946 | ae6a89f5680da5fe5fcaf7df4d03120a3e53418780a3b8c67bb1ce0c678f00ca |
| thao_hoa / 2 | 9717d302878f64bdfcf2acdd7f856ce02f14313e2d554029b46824fab5749b5f | 7a212bc209d513c2079713e308ef63a9e94432186f376f792fdcb6bbebedf237 |
| coba / 1 | efb58824361e0e38f751c33333fb2c309869dd96ab8f00259114b0d47321902d | 5bc84122f86428112a56a7a228d771426aa06469e0036184334c8bcf9e69c276 |
| tour_minh / 1 | 88d3498e845fa41d18909ba0ac6eb0e1252e627c8fbbded6ee9e5c628b37feb1 | fda9ab093dd8732d19cdda8fb6e890680bcdb3adefd6dbe3307447d4996c634c |
| tour_nu / 1 | 3331697edb7ab61b81270e9e3a2686964769dea7b76b046dea0d5740ac57e429 | cd67934f648b2d4dc110968721794be93a8f2ec2fcfac6cf9f745b20e2196083 |
| tour_hong / 1 | 0a76b79d272478f39bfa9dacc06b96645c718b2bec5d6e3ad75cc88e9b8f6c52 | 2139643fadd158ab5637270f1bd3499635fd3902e720f4711f4620c366878bbb |
| dieu_bt / 2 | e3a6d7b3f635abfac4a8b6b2ea034e32a3ed306348b9c0c974bab97afe7e8066 | b56c3051121e3ae9fc7f109660c1a3365dcf93e61a969f83698f5d494aabd55b |
| loc_ho / 2 | aa6796a68d453a3f6bcaf0096f884a3515e34ad8560ebfc845531f4f6258f21c | 42c08a20d8c63e5c23a133a623dba4b777825ab5f74af7cdd4f32f500f89c42d |
| captain / 2 | b65bbf904880b6b33244eb50b1693aa53431aafbc7a77c0f0a12ceec69e98463 | 46d9f9ea89560dd43547227068039cf8066d3dbf5591d0e67a17fe597bfffbdd |
| tour_lam / 3 | ef7198ae5b9d2c1d90e6be610683a1ec3f3438ddda71f7ae47441731c62e4de9 | 453a98a9616e9438710dbe7b0426df2a0a9c68111ad0f362261fb5811813acc8 |
| hue_nhanghi / 1 | 1f953b608796b0b761c7ee119c7e666f247d8cb4b885b1b425f787961164415d | 0e97d4d414659a736a1b48352faaed1d0519197564375c78324736fae3c82eba |
| sau_bien3 / 1 | 8ccd27ba49a89e72144193d9cbe7f410d577e98381335d2ab94af3875c9bab8b | d1f2099a7084fc1dace36cd066f96544164ef898b35b0a11585a7185c23addab |

## Portrait table

Boxes use sheet coordinates [left, top, right, bottom], with right/bottom exclusive. All 128 files are ≤8 KiB; all 256 files are ≤24 KiB; total **77906 bytes** ≤400 KiB. Maximum 128 file: 2578 bytes; maximum 256 file: 6862 bytes.

| id | canonicalId / row | box | h / centre x | bytes 128 / 256 | SHA-256 128 | SHA-256 256 |
| --- | --- | --- | --- | --- | --- | --- |
| guide | npc.n01_linh / 1 | [181, 21, 459, 299] | 927 / 320 | 2154 / 4936 | 1e78bf7bfd3103ca7ab1c41006f10a63b87fb2f0c39a78c9f205965539ef57a0 | f88d9a4ff71a470abd6c2f5438da694d2460d719010ebe19f0db4a6e9901bf46 |
| thao_hoa | npc.n02_chi_thao / 2 | [152, 24, 433, 305] | 937 / 292 | 1606 / 4172 | a4d9de4603686f8a3096a344ce9f129ed7c2565efcf169649fb822770f40cdf9 | b6a07b5551fb6b5c6eb809cfa0ecc984235d44546fa8a3d1cf8ab0d0bd41406e |
| coba | npc.n05_co_ba / 5 | [148, 22, 429, 303] | 938 / 289 | 1940 / 4554 | 86fcef3971115da7a9393a2d6710c7a66c61deca348835ce04c27e642212b699 | 53fd41bf7700644200f17b228340675cba2ea8a6166bc79f8c587e415a00c692 |
| tour_minh | npc.n08_minh / 8 | [147, 15, 427, 295] | 935 / 287 | 1674 / 3882 | 8e244e0e906d4314e9ae1a496a0c258428a17b4d474dd56a477c0238426f6473 | dba0f77f18060f267b4a2a258dd546f1b7f83d699899aef095070de153e269b7 |
| tour_nu | npc.n09_co_nu / 9 | [170, 16, 455, 301] | 951 / 313 | 1830 / 4366 | c337fc42d762369584304295d1ed4caf1b45d4fa60dab8ab0b3184d3fcd17d7c | 21beb2d0da161299d5c99700bff9232bd31833cf3fc653370eaa97fdca0905f2 |
| tour_hong | npc.n12_chi_hong / 12 | [156, 19, 435, 298] | 930 / 296 | 1704 / 4176 | 689d01192690ce769cb64fbb2a03b5f9079d0716ddc3699be5a3d4771918faa0 | 2ccfd41c55d82673afc173c6d5c854edf5b7ef9e78485451cc16ccfa52ff4ece |
| dieu_bt | npc.n14_co_dieu / 14 | [162, 23, 445, 306] | 944 / 303 | 1546 / 3440 | 9489350dafd2b5b305675bb8cdd6784426d8340bed566a4616045554604079d5 | d468a9d098eb37fcf71bfdf7c8bdb805382ee4b0e7626d99dfc2400811d80b3e |
| loc_ho | npc.n22_chu_loc / 22 | [171, 13, 455, 297] | 947 / 313 | 1978 / 5386 | 8c314aeebd16cceece9e33f4cd9a3e15fa63700835857c5c5963c6c6d74f65e7 | eafbffd89963c9ad65a9e1f2dabd043ee4dc4758b8839986cee7474cedc2ecd7 |
| captain | npc.n37_ong_khai / 37 | [158, 14, 442, 298] | 945 / 300 | 1518 / 3760 | 16bcdec4c9a469a5779e9a37bffab3eb6b8959c943ab6d510bbda0274797125b | a08d90685b373a234ec252351f6f5f5a3921c7235740645f77b45b77423f1e8f |
| tour_lam | npc.n44_chu_lam / 44 | [150, 18, 428, 296] | 928 / 289 | 1704 / 3930 | 876f81257e0ffeda16a0be6870d0ab5a959d82f4ca596700c6fd6aa577181cf7 | d12bb648b64c44c5694e026935525260c31a1ae29baae4d20d04c26a75a239ea |
| hue_nhanghi | npc.n46_chi_hue / 46 | [148, 17, 433, 302] | 951 / 291 | 2578 / 6862 | 72c944d029993e3abf35d2a971c51f23242874b791a423abe5b10526791a857f | 52d61eeec0eb792e48dbaabc5e38bfc30f4478332a1d29be7ad755e1593a910b |
| sau_bien3 | npc.n51_chu_thang / 51 | [152, 15, 439, 302] | 957 / 295 | 2388 / 5822 | 6d014ed0182f522d484095c637f870cba41064ddbdbca3f40cb65eecbcd2adfd | 19380c539b9c04c3f565b9a91e99eb0d915a3bedaea6bc49bc8abbd9139f63de |

## A0–A5

| Gate | Result | Evidence |
| --- | --- | --- |
| A0 tools and actual WebP writing | PASS | `a0-tools`, `a0-webp`, `image-io-probe`, all exit 0. |
| A1 inputs and requires | PASS | SHA/safe extraction, `a1-inputs` and `a1-requires`, exit 0. Twelve source requirements pass against the pinned base. The dependency marker belongs to trusted admission; no marker was synthesized. |
| A2 failing-first regression and dialogue | PASS | [Verified base-red TAP](/Users/macstudio/hp-world-work/jobs-out/NPCM10/base-red.tap): 20 pass, 8 assertion failures for missing feature, 0 skip/cancel; flag-off control and all 19 inherited tests pass. [Final TAP](/Users/macstudio/hp-world-work/jobs-out/NPCM10/final.tap): 28 pass, 0 fail/skip/cancel. The regression was authored before implementation. An initial test helper's text-node traversal error was corrected before the verified red run; its initial log remains retained. All nine portrait tests also pass in the selected run. |
| A3 build twice, drift check, sheet | PASS | `a3-build1`, `a3-build2-determinism`, `a3-check`, `a3-sheet`, all exit 0. `diff -r` and both metadata/record `cmp` calls exit 0. |
| A3 committed Pages | base/env; raw FAIL | Candidate and pinned-base commands both exit 1, with **2177 byte-identical refusal lines**. [Audit](/Users/macstudio/hp-world-work/jobs-out/NPCM10/pages_selection_audit.json): planned portrait count 24, actual output count 0; the builder creates no output directory on refusal. Both redirected JSON files are empty because the errors are on stderr. The unchanged refusals include existing source-text analysis and missing release content/import references; none refers to the new portrait modules/files. No output was fabricated and no gate was relaxed. |
| A4 selection | PASS | `full=false`, 504/1472 files, pinned base, 32 changed paths including the report. No full suite was run. |
| A4 required selector command | FAIL, incomplete command | Exact requested --run/--no-cache command exits 124 after 1,800 seconds during server tests. It has no final aggregate TEST_SELECT line. All other four groups completed; details below. |
| A4 server completion | PASS coverage; inherited failures | The serial 219-file recovery also reached its 1,800-second command limit after 192 files completed. The owned-worker execution journal records the interrupted file. The same primer runner then reruns that file and the complete 27-file suffix, with unchanged serial settings/assertions/default limits. Final segment exit 0; its real summary is retained below. This supplements coverage and does not claim success for either timed-out command. |
| A5 supplied final helper | FAIL | Raw exit 1. All six Provides, scope and size checks pass; the unchanged full-manifest brand scan returns five pre-existing platform-icon matches. [Exact base comparison](/Users/macstudio/hp-world-work/jobs-out/NPCM10/brand_compare.json) shows the same five matches and zero added matches. Other manifest edits are forbidden by this task, so neither the manifest policy nor the supplied helper was changed. |

Required selector info line:

```text
TEST_SELECT_INFO base=a021137dc3228190ac39ea6e40b965be21f562f1 changed=32 selected=504/1472 full=no graph_ms=1262 parsed=4523 reparsed=4523
```

Real supplemental selector summary (**27 suffix files**, not a fabricated 219- or 504-file aggregate):

```text
TEST_SELECT pass=162 fail=0 files=27 ms=246801
```

Completed non-server groups from the required command:

| Group | Files | Tests | Pass | Fail | Skip |
| --- | --- | --- | --- | --- | --- |
| root/net | 98 | 868 | 856 | 10 | 2 |
| v2 | 145 | 2291 | 2271 | 18 | 2 |
| Pages | 11 | 116 | 110 | 6 | 0 |
| other | 31 | 534 | 525 | 1 | 8 |

The 285 completed non-server files, the 192-file completed server prefix and the 27-file suffix cover the original 504-file selection without widening it. The interrupted file is included in the suffix. The serial execution journal and [completion plan](/Users/macstudio/hp-world-work/jobs-out/NPCM10/server_completion_plan.json) retain the file identities; interrupted attempts are not given fabricated aggregate test counts.

## Selected-test base/env comparisons

The isolated base snapshot is detached at `a021137dc3228190ac39ea6e40b965be21f562f1`, with the same preinstalled dependencies. No inherited test, source pin, assertion, timeout or pass threshold was changed.

| File(s) | Reproduced base result / cause | Evidence |
| --- | --- | --- |
| cityx_traffic_data; nx78_cityx_fixture_isolation; nx86_mackit_negative_fixture | 22 pass / 7 fail. Same exact floating-point equality values, unavailable process-limit executable and unavailable process-control symbol. | `base-root-failures` |
| fix2fu_watchdog | Three identical missing-/proc failures. Its unchanged active handles require owned-process cleanup; the bounded base attempt exits 124 after recording all three failures. | `base-env-watchdog`, source-copy verification, cleanup JSON |
| g17b_cups_tab_dom | Same snapshot equality assertion fails on the pinned base, including the candidate's failing viewport/theme cases; the base has two additional failing leaves. This is existing DOM snapshot behavior, not portrait-node behavior. | `base-v2-dom`: 91 pass / 5 fail |
| i1e_activation | Same named test and missing-/proc error. The bounded supervisor cleans only its recorded descendants after the failure. | `base-v2-i1e`, `base_i1e_case.json` |
| nx07_migration_scope | 1 pass / 2 fail, identical unsupported-host supervisor message. | `base-v2-migrations` |
| nx75_migration_fixture_lifetime; nx76_phone_fixture_ownership | 2 pass / 12 fail, same unsupported supervisor and same NX08 before-hook startup failure. | `base-v2-lifetimes` |
| pages/build_pages; glb_parts; nx83_release_fixture_lifetime | 42 pass / 6 fail, matching three release-plan/gate failures and three process-observer/barrier failures. | `base-pages-failures` |
| i18n/nx131_js_scan | 12 pass / 1 fail, same existing inventory ratchet assertion. Changed dialogue findings remain 9→9; the two new runtime modules have 0 findings. | `base-i18n-scan`, `i18n-owned-delta`, `i18n_delta.json` |

The required selector's two hung Linux-only workers were bounded only after they had reported their named failures; cleanup records identify the owned worker/fixture PIDs. These failures are listed as base/env, not attributed to this implementation. Any additional server-recovery failures and their comparison are recorded in the recovery logs and final self-review.

The server cases below also fail on the pinned base. The I1 cases require the absent container path or process filesystem; the NX140 cases fail the same replay verification/RSS checks; the port case fails the same receipt assertion. [Comparison](/Users/macstudio/hp-world-work/jobs-out/NPCM10/server_failure_comparison.json) has zero unmatched cases.

| Server case | Classification | Pinned-base command record |
| --- | --- | --- |
| I1a durable reopen across VN midnight preserves fleet remainder, accrual identity and collection replay | base/env | `base-server-i1` |
| I1e rejected options and startup timeout leave no generated fixture or child | base/env | `base-server-i1` |
| NX140 observes a swallowed synchronous handler throw | base/env | `base-server-nx140` |
| NX140 observes an asynchronous handler rejection | base/env | `base-server-nx140` |
| NX140 seeded valid sequences preserve policies, canary and cleaned memory | base/env | `base-server-nx140` |
| NXZCAP normal FEATURES port route: near-cap receipt survives same submit and forced reconnect once | base/env | `base-server-nxzcap` |

## Commands and exits

Every acceptance command is bounded by the supplied deadline helper through `run.mjs`. Exact argv, start/end, exits and stdout/stderr are retained in [commands.jsonl](/Users/macstudio/hp-world-work/jobs-out/NPCM10/commands.jsonl) and the per-command records. A2 adds the TAP reporter solely to retain genuine TAP. No full-suite command was used.

| Command record | Timeout seconds | Exit | Exact command/output |
| --- | --- | --- | --- |
| a1-inputs | 60 | 0 | [command and exit](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a1-inputs.json), [stdout](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a1-inputs.stdout), [stderr](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a1-inputs.stderr) |
| a1-requires | 120 | 0 | [command and exit](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a1-requires.json), [stdout](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a1-requires.stdout), [stderr](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a1-requires.stderr) |
| a0-tools | 120 | 0 | [command and exit](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a0-tools.json), [stdout](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a0-tools.stdout), [stderr](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a0-tools.stderr) |
| a0-webp | 60 | 0 | [command and exit](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a0-webp.json), [stdout](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a0-webp.stdout), [stderr](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a0-webp.stderr) |
| base-red-verified | 900 | 1 | [command and exit](/Users/macstudio/hp-world-work/jobs-out/NPCM10/base-red-verified.json), [stdout](/Users/macstudio/hp-world-work/jobs-out/NPCM10/base-red-verified.stdout), [stderr](/Users/macstudio/hp-world-work/jobs-out/NPCM10/base-red-verified.stderr) |
| a3-build1 | 1200 | 0 | [command and exit](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a3-build1.json), [stdout](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a3-build1.stdout), [stderr](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a3-build1.stderr) |
| a3-build2-determinism | 1200 | 0 | [command and exit](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a3-build2-determinism.json), [stdout](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a3-build2-determinism.stdout), [stderr](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a3-build2-determinism.stderr) |
| a3-check | 120 | 0 | [command and exit](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a3-check.json), [stdout](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a3-check.stdout), [stderr](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a3-check.stderr) |
| a2-final | 900 | 0 | [command and exit](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a2-final.json), [stdout](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a2-final.stdout), [stderr](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a2-final.stderr) |
| a3-sheet | 120 | 0 | [command and exit](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a3-sheet.json), [stdout](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a3-sheet.stdout), [stderr](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a3-sheet.stderr) |
| a4-selector-json | 180 | 0 | [command and exit](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a4-selector-json.json), [stdout](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a4-selector-json.stdout), [stderr](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a4-selector-json.stderr) |
| brand-baseline | 120 | 0 | [command and exit](/Users/macstudio/hp-world-work/jobs-out/NPCM10/brand-baseline.json), [stdout](/Users/macstudio/hp-world-work/jobs-out/NPCM10/brand-baseline.stdout), [stderr](/Users/macstudio/hp-world-work/jobs-out/NPCM10/brand-baseline.stderr) |
| a4-selector-json-final | 180 | 0 | [command and exit](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a4-selector-json-final.json), [stdout](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a4-selector-json-final.stdout), [stderr](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a4-selector-json-final.stderr) |
| a3-pages | 1200 | 1 | [command and exit](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a3-pages.json), [stdout](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a3-pages.stdout), [stderr](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a3-pages.stderr) |
| crop-oracle | 300 | 0 | [command and exit](/Users/macstudio/hp-world-work/jobs-out/NPCM10/crop-oracle.json), [stdout](/Users/macstudio/hp-world-work/jobs-out/NPCM10/crop-oracle.stdout), [stderr](/Users/macstudio/hp-world-work/jobs-out/NPCM10/crop-oracle.stderr) |
| a3-pages-base | 1200 | 1 | [command and exit](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a3-pages-base.json), [stdout](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a3-pages-base.stdout), [stderr](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a3-pages-base.stderr) |
| pages-selection-audit | 120 | 0 | [command and exit](/Users/macstudio/hp-world-work/jobs-out/NPCM10/pages-selection-audit.json), [stdout](/Users/macstudio/hp-world-work/jobs-out/NPCM10/pages-selection-audit.stdout), [stderr](/Users/macstudio/hp-world-work/jobs-out/NPCM10/pages-selection-audit.stderr) |
| base-env-watchdog | 30 | 124 | [command and exit](/Users/macstudio/hp-world-work/jobs-out/NPCM10/base-env-watchdog.json), [stdout](/Users/macstudio/hp-world-work/jobs-out/NPCM10/base-env-watchdog.stdout), [stderr](/Users/macstudio/hp-world-work/jobs-out/NPCM10/base-env-watchdog.stderr) |
| base-root-failures | 180 | 1 | [command and exit](/Users/macstudio/hp-world-work/jobs-out/NPCM10/base-root-failures.json), [stdout](/Users/macstudio/hp-world-work/jobs-out/NPCM10/base-root-failures.stdout), [stderr](/Users/macstudio/hp-world-work/jobs-out/NPCM10/base-root-failures.stderr) |
| base-v2-dom | 120 | 1 | [command and exit](/Users/macstudio/hp-world-work/jobs-out/NPCM10/base-v2-dom.json), [stdout](/Users/macstudio/hp-world-work/jobs-out/NPCM10/base-v2-dom.stdout), [stderr](/Users/macstudio/hp-world-work/jobs-out/NPCM10/base-v2-dom.stderr) |
| base-v2-i1e | 20 | 1 | [command and exit](/Users/macstudio/hp-world-work/jobs-out/NPCM10/base-v2-i1e.json), [stdout](/Users/macstudio/hp-world-work/jobs-out/NPCM10/base-v2-i1e.stdout), [stderr](/Users/macstudio/hp-world-work/jobs-out/NPCM10/base-v2-i1e.stderr) |
| base-v2-migrations | 180 | 1 | [command and exit](/Users/macstudio/hp-world-work/jobs-out/NPCM10/base-v2-migrations.json), [stdout](/Users/macstudio/hp-world-work/jobs-out/NPCM10/base-v2-migrations.stdout), [stderr](/Users/macstudio/hp-world-work/jobs-out/NPCM10/base-v2-migrations.stderr) |
| base-v2-lifetimes | 180 | 1 | [command and exit](/Users/macstudio/hp-world-work/jobs-out/NPCM10/base-v2-lifetimes.json), [stdout](/Users/macstudio/hp-world-work/jobs-out/NPCM10/base-v2-lifetimes.stdout), [stderr](/Users/macstudio/hp-world-work/jobs-out/NPCM10/base-v2-lifetimes.stderr) |
| base-i18n-scan | 180 | 1 | [command and exit](/Users/macstudio/hp-world-work/jobs-out/NPCM10/base-i18n-scan.json), [stdout](/Users/macstudio/hp-world-work/jobs-out/NPCM10/base-i18n-scan.stdout), [stderr](/Users/macstudio/hp-world-work/jobs-out/NPCM10/base-i18n-scan.stderr) |
| i18n-owned-delta | 120 | 0 | [command and exit](/Users/macstudio/hp-world-work/jobs-out/NPCM10/i18n-owned-delta.json), [stdout](/Users/macstudio/hp-world-work/jobs-out/NPCM10/i18n-owned-delta.stdout), [stderr](/Users/macstudio/hp-world-work/jobs-out/NPCM10/i18n-owned-delta.stderr) |
| a4-selector-run | 1800 | 124 | [command and exit](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a4-selector-run.json), [stdout](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a4-selector-run.stdout), [stderr](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a4-selector-run.stderr) |
| base-pages-failures | 900 | 1 | [command and exit](/Users/macstudio/hp-world-work/jobs-out/NPCM10/base-pages-failures.json), [stdout](/Users/macstudio/hp-world-work/jobs-out/NPCM10/base-pages-failures.stdout), [stderr](/Users/macstudio/hp-world-work/jobs-out/NPCM10/base-pages-failures.stderr) |
| base-server-i1 | 180 | 1 | [command and exit](/Users/macstudio/hp-world-work/jobs-out/NPCM10/base-server-i1.json), [stdout](/Users/macstudio/hp-world-work/jobs-out/NPCM10/base-server-i1.stdout), [stderr](/Users/macstudio/hp-world-work/jobs-out/NPCM10/base-server-i1.stderr) |
| base-server-nx140 | 240 | 1 | [command and exit](/Users/macstudio/hp-world-work/jobs-out/NPCM10/base-server-nx140.json), [stdout](/Users/macstudio/hp-world-work/jobs-out/NPCM10/base-server-nx140.stdout), [stderr](/Users/macstudio/hp-world-work/jobs-out/NPCM10/base-server-nx140.stderr) |
| base-server-nxzcap | 180 | 1 | [command and exit](/Users/macstudio/hp-world-work/jobs-out/NPCM10/base-server-nxzcap.json), [stdout](/Users/macstudio/hp-world-work/jobs-out/NPCM10/base-server-nxzcap.stdout), [stderr](/Users/macstudio/hp-world-work/jobs-out/NPCM10/base-server-nxzcap.stderr) |
| a4-server-recovery | 1800 | 124 | [command and exit](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a4-server-recovery.json), [stdout](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a4-server-recovery.stdout), [stderr](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a4-server-recovery.stderr) |
| a4-server-remainder | 1800 | 0 | [command and exit](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a4-server-remainder.json), [stdout](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a4-server-remainder.stdout), [stderr](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a4-server-remainder.stderr) |
| a5-final | 120 | 1 | [command and exit](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a5-final.json), [stdout](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a5-final.stdout), [stderr](/Users/macstudio/hp-world-work/jobs-out/NPCM10/a5-final.stderr) |

## Provides, scope and remaining work

All six Provides expressions are asserted by the new regression and pass the supplied final helper: exported lookup, captain canonical data, portrait handling and flag in dialogue, exact guide include, and build/check tool. Their corresponding lookup, data, DOM, shipping-selection and drift behaviors pass as described above.

Only the WRITE_SET is committed: the two offline tools, pure lookup/generated data, minimal dialogue edit, 24 WebPs, 24 manifest includes, new regression and this report. Original manifest content and all other runtime/content/style files are unchanged. No new text, brand, SVG, retouch, background replacement or generated art was added to an image; only original-pixel crops are shipped. No push, deployment, release, service restart or paid generation call was performed. No in-game approval, GPU program/render-path validation or NPCM9 acceptance is claimed.

Contacts avatars remain a follow-up after NX175FU/NX202FU. Gameplay bodies and earlier story portraits remain outside this change.

## NPCM10 (2026-11-12)

Determine the figure as the complement of paper reached from the panel border, preserving enclosed light skin and cream cloth; use the old schema's top-level paper colour where necessary. Apply that measurement mask only to head-centre selection. Crop the original encoded sRGB pixels, shift the prescribed square to fit, and save a byte buffer without applying a scene view transform. Keep provenance hashes and per-size byte caps independent of optional DOM loading, and populate an image only from a frame carrying the real tier, before unrelated feature early returns.

The required aggregate command's timeout and the unchanged final-helper refusals remain unresolved required gates. The inherited selected failures alone do not cause this decision. The final item-by-item audit is [self_review.md](/Users/macstudio/hp-world-work/jobs-out/NPCM10/self_review.md).

STATUS: NO-GO: required selector command timed out; final checker retains inherited manifest brand refusals
