# CZP2F — Pages release reference fix round

Pinned BASE: `640f91a98b1bf87952322d4571b020b7688a68a9`. Final source commit: `120c02caed0a5e55fb80c28c46f8228afac56f8d`. Branch: `mac/CZP2F`. Native Apple Silicon macOS, CPU/Node gates. Evidence: `/Users/macstudio/hp-world-work/jobs-out/CZP2F`.

The manifest/base-URL fix is delivered and committed. Release acceptance remains NO-GO: two additional absent path literals in XD6 design prose are outside the three authorized allowlist rows, and newly shipped look metadata contains tests/fixtures/ provenance strings rejected by the unchanged REL2 gate. No asset, content, js/ source, text classifier or read-only test was edited.

The mandated initial `git merge --no-ff fix/CZP2` returned “Already up to date.” The local fix/CZP2 ref is `aa7e817f2f3a2a21d94ce0c738a5242e65ad9e10` and lacks the three expected CZP2 artifacts; this round recreated them from the supplied specification. See [merge evidence](/Users/macstudio/hp-world-work/jobs-out/CZP2F/merge.log). All probes/diffs use the pinned fresh base above, never the stale local noibo ref.

## Delivered behavior and remaining refusals

The final manifest adds 235 exact paths (including the Basis Universal wasm and its Apache-2.0 notice) and excludes only AO bake data and the legacy cart-data module. Every new row cites OWNER_DECISION 13/11 00:41. All 319 existing include rows, 6 exclude rows, every existing why, and all other manifest fields remain byte-equivalent as JSON values, including NQ13/SC07 rows.

| Measure | Pinned BASE | Final source | Delta |
|---|---:|---:|---:|
| Planned files | 3813 | 4046 | 233 |
| Planned bytes | 1287235203 | 1297798366 | 10563163 |
| Missing-reference findings (raw, not deduplicated) | 234 | 12 | -222 |
| Located source-context errors | 650 | 650 | 0 |
| Other build refusals | 30 | 30 | 0 |
| Total build refusals | 914 | 692 | -222 |

All existing-target omissions are resolved. The raw remaining references are ten observations belonging to the three approved owner rows below, plus these two unauthorized prose-field findings:

- `content/gfx/design_src/XD6/data/xd6_look.json → assets/puddle_stencils.svg không có trong bản dựng`
- `content/gfx/design_src/XD6/data/xd6_look.json → assets/keyframe_sheet.svg không có trong bản dựng`

Those fields are at `content/gfx/design_src/XD6/data/xd6_look.json:2351` (shapes) and `:2857` (referenceFrames). The tree contains neither target. No placeholder art or additional allowance was created. Fixing their prose/classification requires a read-only content file or tools/release_asset_refs.mjs, outside WRITE_SET. They prevent GO under rule B.

REL2 R7 additionally rejects `content/gfx/look.json:984-985` because its metadata values name `tests/fixtures/gfx_xb10b/XB7/MANIFEST.json` and `tests/fixtures/gfx_xb10b/XB7/README.txt`. BASE REL2 is 18/0/0; final REL2 is 17/1/0. Its assertion and the content remain unchanged.

The other 30 refusals are unchanged from BASE: sign/provenance findings and the existing Node-only bare imports in js/gfx/kits/worker.js and the Basis JS wrapper. For example, `js/gfx/street/index.js:353` contains the disallowed “Street view is not ready” string. These are inherited repository findings, not Mac-only environment failures. Full arrays are in [final_plan.json](/Users/macstudio/hp-world-work/jobs-out/CZP2F/final_plan.json) and [error_delta.json](/Users/macstudio/hp-world-work/jobs-out/CZP2F/error_delta.json).

## Owner decision needed — the three authorized rows

These are documented edge allowances, not fabricated planned files and not a runtime suppression. planBuild retains their raw refusals. The witness permits only the exact (from,to) rows and verifies their current evidence; another caller or target remains refused.

| From | To | Raw findings | Evidence / owner action |
|---|---|---:|---|
| `js/npc80/npcm_bridge.js` | `content/v2/npcm/assets.json` | 1 | Guarded dead fetch: bodies.json has zero ready entries; line 337 returns no-assets before rawRead. NPCM content owner must publish bodies/assets together. |
| `js/v2/vehicle_kit_data.js` | `assets/ferry_bow_eye.svg` | 1 | Only a note string, self-drawn painted bow-eye motif; assets/v2/d7/ferry_bow_eye.svg exists. Owner/content job can reconcile metadata. |
| `js/v2/vehicle_kit_data.js` | `assets/fleet_emblems.svg` | 8 | Eight svg data literals, emb-song/neo/hoa/buom/banh_xe/cau/la/chim. Real fleet emblem sprite requires owner/content work; no substitute art is created. |

NPCM has zero ready bodies, and js/npc80/npcm_bridge.js:337 returns no-assets immediately before the asset-manifest read at :338. The ferry path occurs only in the vehicle data note at :7545, with a self-drawn copy at assets/v2/d7/ferry_bow_eye.svg. The fleet path occurs in eight svg properties at :7746-7776; a real emblem sprite remains an owner/content job.

## Reachability and base URLs

The entry probe follows index.html/privacy.html, literal static/dynamic imports, Workers and import.meta URL edges across the full committed JS/lib tree. Its reached set contains 1049 paths. AO sample data has no incoming source reference from another js/** module and is absent from this closure. Legacy shop_cart_data has incoming imports only from unreached shop_cart_meshes and shop_cart_materials; it has no literal public registry/loader route. The final real-plan witness reinserts both excluded files hypothetically and proves neither becomes reached. The shared street_kit target stays included because the reached look catalog also names it. The reached street_qa/plans module stays shipped.

The raw import graph under-approximates phone registry imports: reached js/phone/apps.js:128,137 imports app.module, and js/phone/v2_apps.js:7,11 names the journal and NPC contacts modules. Their dependencies are included, not excluded. types.js shares its target with reached kits/runtime.js and street_qa/plans.js. The supplemental selector graph is conservative evidence only; it is not used to authorize exclusions.

jsRefs now proves immutable URL bases whose only consumers construct more URLs, nested URL bases, and the setTranscoderPath directory shape, without a path allowlist. Literal children of accepted bases are still checked. Escaping/shadowed aliases retain the file edge. KTX2Loader on this fresh base already names the wasm/js files directly; its actual missing wasm is now included. Temporary-Git negative witnesses prove that a real missing JSON/wasm file still fails. Changes are confined to the jsRefs/checkRefs section; content/text/brand classifiers are untouched.

## A0 and source contract

REQUIRES/REQUIRES_NOT checks passed on pinned BASE; dependency merge commits were verified as ancestors (not inferred from the stale branch ref):

```text
NOIBO_MERGED CZP1 6ea6a01d971e0ec7f85681a73e44b265fe9f9e3a
NOIBO_MERGED CZP3 f75671df8f3e163597c2ea6ae0e1f7b3f0306722
NOIBO_MERGED NQ13 42951fb555be832e0113f86e459b4616b6af240d
NOIBO_MERGED SC07 d1a871a1f3735081efc839eeac4f1fea944dec9b
```

A0 is a multiset subset by file+reason, allowing line shifts and removals. The 764 located CZP1 rows lose 115 observations and gain exactly the explicit js/phone/rep.js:179 “UI text: unproven content table” allowance, leaving 650. Unexpected residuals: 0. The classifier is unchanged. See [A0 evidence](/Users/macstudio/hp-world-work/jobs-out/CZP2F/a0_subset.json).

## Validation

Counts below are pass/fail/skip. Own gates used Node only. Existing selected tests ran unchanged in their headless/fixture modes; no GPU/performance claim is made. Every long command ran through E/deadline.mjs. Timeouts/cleanup signal only verified descendants of this session with cwd inside the worktree or E; [owned cleanup evidence](/Users/macstudio/hp-world-work/jobs-out/CZP2F/owned-fixture-cleanup.json) records PID ancestry before each signal.

Failing first: [base-red.tap](/Users/macstudio/hp-world-work/jobs-out/CZP2F/base-red.tap) is 0/1/0, an assertion containing 234 missing-path findings (no syntax/export/timeout/skip red). The final nine-test file was also replayed on detached pinned BASE; see [BASE final witness](/Users/macstudio/hp-world-work/jobs-out/CZP2F/base-final-witness.tap).

A2 command: `node --test --test-concurrency=1 --test-timeout=840000 tests/pages/czp2_release_refs.test.mjs`. The preload run adds `--import ./tests/net/register.mjs`. Its first statement self-loads the register and repository modules are dynamic imports.

| Witness run | Counts | Exit | Evidence |
|---|---|---:|---|
| 1 | 8/1/0 | 1 | [log](/Users/macstudio/hp-world-work/jobs-out/CZP2F/acceptance-final/czp2-1.tap) |
| 2 | 8/1/0 | 1 | [log](/Users/macstudio/hp-world-work/jobs-out/CZP2F/acceptance-final/czp2-2.tap) |
| 3 | 8/1/0 | 1 | [log](/Users/macstudio/hp-world-work/jobs-out/CZP2F/acceptance-final/czp2-3.tap) |
| preload | 8/1/0 | 1 | [log](/Users/macstudio/hp-world-work/jobs-out/CZP2F/acceptance-final/czp2-preload.tap) |

Eight witnesses pass, including the three-row owner ledger, real v2 URL checks, URL-base positives/negatives, unreachable/reached exclusions and A0 subset. The aggregate HEAD witness is intentionally still red on the two unauthorized XD6 rows; relaxing it beyond the approved three rows would conceal a required acceptance failure.

A3 exact CI command for each file: `node --test --test-concurrency=1 tests/pages/<file>.test.mjs`. Each iteration launches the four files concurrently, and iterations are sequential. All rows below record the same source commit and manifest hash.

| File | Run 1 | Run 2 | Run 3 |
|---|---|---|---|
| build_pages | 32/2/0; exit 1 [log](/Users/macstudio/hp-world-work/jobs-out/CZP2F/acceptance-final/ci-build_pages-1.tap) | 32/2/0; exit 1 [log](/Users/macstudio/hp-world-work/jobs-out/CZP2F/acceptance-final/ci-build_pages-2.tap) | 32/2/0; exit 1 [log](/Users/macstudio/hp-world-work/jobs-out/CZP2F/acceptance-final/ci-build_pages-3.tap) |
| glb_parts | 9/1/0; exit 1 [log](/Users/macstudio/hp-world-work/jobs-out/CZP2F/acceptance-final/ci-glb_parts-1.tap) | 9/1/0; exit 1 [log](/Users/macstudio/hp-world-work/jobs-out/CZP2F/acceptance-final/ci-glb_parts-2.tap) | 9/1/0; exit 1 [log](/Users/macstudio/hp-world-work/jobs-out/CZP2F/acceptance-final/ci-glb_parts-3.tap) |
| rel1_headers | 5/0/0; exit 0 [log](/Users/macstudio/hp-world-work/jobs-out/CZP2F/acceptance-final/ci-rel1_headers-1.tap) | 5/0/0; exit 0 [log](/Users/macstudio/hp-world-work/jobs-out/CZP2F/acceptance-final/ci-rel1_headers-2.tap) | 5/0/0; exit 0 [log](/Users/macstudio/hp-world-work/jobs-out/CZP2F/acceptance-final/ci-rel1_headers-3.tap) |
| rel2_release_blockers | 17/1/0; exit 1 [log](/Users/macstudio/hp-world-work/jobs-out/CZP2F/acceptance-final/ci-rel2_release_blockers-1.tap) | 17/1/0; exit 1 [log](/Users/macstudio/hp-world-work/jobs-out/CZP2F/acceptance-final/ci-rel2_release_blockers-2.tap) | 17/1/0; exit 1 [log](/Users/macstudio/hp-world-work/jobs-out/CZP2F/acceptance-final/ci-rel2_release_blockers-3.tap) |

build_pages:178/:449 and glb_parts:158 remain red. BASE has the same failing assertions, but the HEAD diagnostic arrays include the two new XD6 refusals; therefore the residual-only exception does not pass. Per-run full expected/actual diff JSON is saved beside their logs. REL1 is fully green three times; REL2 has the new metadata failure three times. These files have no skips in this environment.

Standalone deploy dry-run is N/A because the source-context residual is nonzero; no deployment was performed. The read-only build_pages dry-run witness reaches build refusal (exit 1) on BASE and HEAD instead of its expected login-check exit 2. No real wrangler was launched.

| A4 check | Result | Evidence |
|---|---|---|
| Named pages neighbours | 30/0/0 | [log](/Users/macstudio/hp-world-work/jobs-out/CZP2F/neighbours-pages.tap) |
| Named content/UI/v2/census neighbours | 133/1/0; only I1e /proc cleanup case fails identically on BASE | [log](/Users/macstudio/hp-world-work/jobs-out/CZP2F/neighbours-content.tap) |
| ci_brand_grep | 0 hits, 77 allowed, 0 stale; content scan 0 hits | [log](/Users/macstudio/hp-world-work/jobs-out/CZP2F/brand.log) |
| check_i18n_content --ci | exit 0; 357 files / 167 known findings; byte-identical BASE output | [log](/Users/macstudio/hp-world-work/jobs-out/CZP2F/i18n-content.log) |
| check_i18n_js --ci | exit 0 (CI baseline ratchet passes); 9071 known strict findings / 998 files; byte-identical BASE output | [log](/Users/macstudio/hp-world-work/jobs-out/CZP2F/i18n-js.log) |
| NX83 lifetime | 1/3/0 on HEAD; 1/3/0 on BASE; Linux/fixture-limit inherited failures | [head](/Users/macstudio/hp-world-work/jobs-out/CZP2F/nx83-head.tap) / [base](/Users/macstudio/hp-world-work/jobs-out/CZP2F/nx83-base.tap) |

A4 neighbour commands were the exact named file lists from the spec, with plain Node for pages and --import ./tests/net/register.mjs for the content group. No neighbour assertions were edited. The two i18n outputs were compared byte-for-byte against pinned BASE.

## Selected regression and inherited results

The attached selector was invoked with `--base 640f91a98b1bf87952322d4571b020b7688a68a9 --json --no-cache`. Its FULL decision is `tests/pages/fixtures/czp2/release_graph.json được 45 test dùng (> 40)`. SELECTOR_FULL_SKIPPED: the full suite is forbidden. The supplied selector’s exported reach/mode/stem logic selected each changed file before the global FULL fallback (the count is checked against selectedBeforeFull); the union plus named regressions ran through its unmodified runTests implementation, serially per group. 101 of 1681 files ran. All 41 BASE census test readers were included; uncovered: 0. No full suite was run.

```text
TEST_SELECT pass=1355 fail=25 files=101 ms=1977228 skip=10
```

Exact command: `node E/run-selected.mjs` under deadline 2700; [per-file selection](/Users/macstudio/hp-world-work/jobs-out/CZP2F/selection_scoped.json) and [complete output](/Users/macstudio/hp-world-work/jobs-out/CZP2F/selected-run.log). This replaces the forbidden --base --run FULL action; no selector file was edited.

| Classification | Cases / evidence |
|---|---|
| base/env | FIX2FU watchdog (3), NX78 fixture (1), NX86 supervisor/fixture (4), I1e detached-child cleanup (1), NX07 migration targets (2), NX75 ownership/lifetime (4), NX83 lifetime (3). Missing Linux /proc and Mac fixture limits reproduce on pinned BASE. See base-selected-known.tap, base-selected-v2-extra.tap and nx83-base.tap. |
| base/inherited repository | CityX deck-aware semantics (two observations, direct plus original-consumer wrapper) reproduce on BASE. The three existing release-plan assertion failures are inherited in name, but their new diagnostic rows are reported as deliverable failures, not waived. |
| Own acceptance failures | New CZP2 HEAD aggregate witness and REL2 R7; the two XD6 rows are not in the three-row allowance. |

Existing skip gates retained by the selector:

- ﹣ attached inputs and recorded CSV hash, when explicitly enabled (0.126208ms) # R0_OV not set
- ﹣ attach-gated full CITYX parity and every input checksum (0.125542ms) # R0_ATTACH not set
- ﹣ make_triptych: order rule, khoá, manifest, hình học khung, resume, samples, seed, force (0.143875ms) # không có python+Pillow
- ﹣ splitTriptych: 3 khung, sai cỡ → lỗi "triptych size" (0.145042ms) # không có python+Pillow
- ﹣ runAb: call file theo vị trí, cfg/cache, --limit, --force, summary tự chạy (0.098125ms) # không có python+Pillow
- ﹣ runAb: --limit cắt sau cache; thiếu tham số → reject; seed mismatch → reject chữ seed (0.080708ms) # không có python+Pillow
- ﹣ runAb: thử lại tối đa 3 request, cộng usd cả lần hỏng; unit hỏng → _failed.json (0.050416ms) # không có python+Pillow
- ﹣ runAb: HPW_AB_CHAT_STUB → stub true, cfg có \|stub (0.029333ms) # không có python+Pillow
- ﹣ ab_select CLI: mask xám, heuristic trừ trời, missing; in JSON cuối (0.059916ms) # không có python+Pillow
- ﹣ fb_probe: dải mặt tiền, medianS/V, chromaShare, speckle, hueBins, ratio; cỡ sai → skipped (0.02475ms) # không có python+Pillow

BASE replay files: [root/v2 inherited cases](/Users/macstudio/hp-world-work/jobs-out/CZP2F/base-selected-known.tap), [migration/lifetime cases](/Users/macstudio/hp-world-work/jobs-out/CZP2F/base-selected-v2-extra.tap), [BASE build_pages](/Users/macstudio/hp-world-work/jobs-out/CZP2F/base-ci-build_pages.tap), [BASE glb_parts](/Users/macstudio/hp-world-work/jobs-out/CZP2F/base-ci-glb_parts.tap), [BASE REL1](/Users/macstudio/hp-world-work/jobs-out/CZP2F/base-ci-rel1_headers.tap), [BASE REL2](/Users/macstudio/hp-world-work/jobs-out/CZP2F/base-ci-rel2_release_blockers.tap). The detached BASE worktree is removed after replay; removal receipt is in base_worktree_removed.txt.

## New-file provenance and policy checks

Every newly planned file was checked unchanged for content/provenance, brand tokens, exact-include policy and <25 MiB. The 235 additions are 229 JSON files, four SVG files, one wasm and its license notice. The four SVG files contain no image elements or external hrefs (new_svg_refs.json); no raster files are added. Basis wasm is licensed, with its existing Apache-2.0 notice now shipped. The other additions are existing authored JSON/SVG; their base-tree hashes and source history are retained. Broader brand scanning reports seven observations in five JSON files: chicken_coop livestock, SHELL render profile, mango vegetation. All are ordinary meanings, not business names; no allowlist/classifier was changed. The existing brand and sensitive-site gates ran unchanged.

| Newly planned path | Bytes | SHA-256 | Source/evidence |
|---|---:|---|---|
| `assets/v2/D1/icons.svg` | 13623 | `8c9edc15736701dc2f0489640a71256e161c1a13218d880d831f9e5ca713fc92` | Repo-authored vector geometry; no raster copied; source bd08c80d3f56 |
| `assets/v2/d2-icons.json` | 87297 | `dbacb00c1344f94a27a938422795795cde84a0dbcd38dcac81d932d548d97bf4` | Repo-authored gameplay/procedural JSON; metadata retained; source 92a03141e4ab |
| `assets/v2/d2-icons.svg` | 72442 | `14851c4b37fb5c4d052618d66ad70f4d67d54d44577caa5f962ecb10df42b8b8` | Repo-authored vector geometry; no raster copied; source d432798c6c84 |
| `assets/v2/d5/fish/fish-river_05-256.png` | 18240 | `6a45a76bb32b2e958b29caa48b5312afb5fda80eb73572aa75c7f1a24a0b35b5` | Repo-authored gameplay/procedural JSON; metadata retained; source 8ad9d912351f |
| `assets/v2/d5/fish/fish-river_06-256.png` | 16206 | `4a8f5c59519337fc4435c94511a74d6c1095cda153241ac3e584822e85869a26` | Repo-authored gameplay/procedural JSON; metadata retained; source 8ad9d912351f |
| `assets/v2/d5/fish/fish-river_07-256.png` | 19414 | `7e03d0665a98a4a703de1b6852bcda134a0f7412679eaf36302f807b15373c5b` | Repo-authored gameplay/procedural JSON; metadata retained; source 8ad9d912351f |
| `assets/v2/d5/fish/fish-river_08-256.png` | 22981 | `3e0ebf7b09a7ee8f97fdb26e288b21a4311af5abfef657bf906065091ba09e89` | Repo-authored gameplay/procedural JSON; metadata retained; source 8ad9d912351f |
| `assets/v2/d5/fish/fish-river_09-256.png` | 16126 | `959bb15d8dc8e3f578b34963eb3b741cc6d5bf10e9a0ea852cbe975e0ef2d88c` | Repo-authored gameplay/procedural JSON; metadata retained; source 8ad9d912351f |
| `assets/v2/d5/fish/fish-river_10-256.png` | 17733 | `3e815909fee0017bcb4384ee5d6135952e7dfbec4838727af2f587317c258f28` | Repo-authored gameplay/procedural JSON; metadata retained; source 8ad9d912351f |
| `assets/v2/d5/fish/fish-river_11-256.png` | 16631 | `df32d45041886589c78b0ee7887b978ee7e3dd02577da61f5ff086114d9f6bd7` | Repo-authored gameplay/procedural JSON; metadata retained; source 8ad9d912351f |
| `assets/v2/d5/fish/fish-river_12-256.png` | 19793 | `dfb94a371bc770880f75e24dc7deb9c9817039ad594e6fbb3f8b1b67a7f2f843` | Repo-authored gameplay/procedural JSON; metadata retained; source 8ad9d912351f |
| `assets/v2/d5/fish/fish-river_13-256.png` | 20876 | `ad345262ab3566289ecdac1d02ffaf0127b6ddaff22b34e6cb07b48c8ecac8c3` | Repo-authored gameplay/procedural JSON; metadata retained; source 8ad9d912351f |
| `assets/v2/d5/fish/fish-river_14-256.png` | 14555 | `c0765344effd1b0ba88fd15b6754b7543dfe06f5b66bfb283a95f6ebe76f37c4` | Repo-authored gameplay/procedural JSON; metadata retained; source 8ad9d912351f |
| `assets/v2/d5/fish/fish-river_15-256.png` | 13526 | `7a99f0140f0368cb6765b5318f27fd9dda14a70bc4434ae9bc9b5b88607ae853` | Repo-authored gameplay/procedural JSON; metadata retained; source 8ad9d912351f |
| `assets/v2/d5/fish/fish-river_16-256.png` | 28018 | `f7a0d8e12b00826c367c192a3ce13dc606c0a71a106eb2cdcc6a12df8c8f9651` | Repo-authored gameplay/procedural JSON; metadata retained; source 8ad9d912351f |
| `assets/v2/d7/ferry_bow_eye.svg` | 530 | `7263f49f82b6a0b5e4a2f9ab9beaba6c50bd73551c1af5b60931ab78cf6da7a1` | Repo-authored vector geometry; no raster copied; source d8db86390729 |
| `assets/v2/food/food-glyphs.svg` | 3765 | `2fdbf892c7970b47117188fb64976cf53fea75802ae03a2002ee5bd329dcd084` | Repo-authored vector geometry; no raster copied; source 8f599fd21a8d |
| `content/gfx/cell_mix.json` | 470 | `95c140b46b922bab2b272a1f2d83fb989b5c2821716c81b7a57de6be5551d27b` | Repo-authored gameplay/procedural JSON; metadata retained; source aa36403c2efd |
| `content/gfx/design_src/XD1/data/lamps.json` | 5668 | `3c1fd2366e66a647105dd10d900aa855c40d6ba6f1ff7f940d50efcc034475d0` | Repo-authored gameplay/procedural JSON; metadata retained; source bddc32dfd7a8 |
| `content/gfx/design_src/XD1/data/materials_tokens.json` | 32517 | `825e24c0db660e4823eb4e814eb5a3c80125d9a29fbf5eb8cf718907d4757613` | Repo-authored gameplay/procedural JSON; metadata retained; source bddc32dfd7a8 |
| `content/gfx/design_src/XD6/data/xd6_look.json` | 55587 | `6a4d4fe5e398b36c9faaf5f5b3a5bcaec44c343196a11aa6aac131d38add37b6` | Repo-authored gameplay/procedural JSON; metadata retained; source bddc32dfd7a8 |
| `content/gfx/kits/civic.json` | 38922 | `e77d2287e74e319bd1fdfbb19d6597ec048fc0890c0b1ac15b7d25b038276ad9` | Repo-authored gameplay/procedural JSON; metadata retained; source 22bb1ac97072 |
| `content/gfx/kits/collective_old.json` | 33459 | `a27c39a20f1796d2f38f4f5e17ca5e7f2c284ac196be42e16dd05e03bda13bf9` | Repo-authored gameplay/procedural JSON; metadata retained; source 22bb1ac97072 |
| `content/gfx/kits/f10_suburban.json` | 30112 | `37d4255190412de395274d6f82b3fe464e9557b5b9b12f0c5eeafb003a5105b4` | Repo-authored gameplay/procedural JSON; metadata retained; source 22bb1ac97072 |
| `content/gfx/kits/f11_estate.json` | 37367 | `2854360a89313d4c240526bcd86e6665d214e014f7bd58e78612e5c1f8dcce07` | Repo-authored gameplay/procedural JSON; metadata retained; source 22bb1ac97072 |
| `content/gfx/kits/f12_roadside.json` | 36526 | `9d48764d0b27c745133a587fa9e2646b4912c9159f43174bfd5db1bf8937f2f4` | Repo-authored gameplay/procedural JSON; metadata retained; source 22bb1ac97072 |
| `content/gfx/kits/fr_shop.json` | 26323 | `875d5e5c3637d28f1abc431abc7d30d81e1aa38b82ee48d509f7e34b3bda0459` | Repo-authored gameplay/procedural JSON; metadata retained; source 22bb1ac97072 |
| `content/gfx/kits/fr_villa.json` | 22534 | `aa8e1d04523e762e0e3c58c97eb5c3208c10429426a26c3e7ccb24507db1cda4` | Repo-authored gameplay/procedural JSON; metadata retained; source 22bb1ac97072 |
| `content/gfx/kits/highrise_new.json` | 19231 | `208f224bcd53ffa15a142eebe2ef9593abc870b1e7c0fcbd9f52100c6deeccdf` | Repo-authored gameplay/procedural JSON; metadata retained; source 22bb1ac97072 |
| `content/gfx/kits/index.json` | 3964 | `9513d562faa2d175ce5baf52329821f206adc593ab953cc372ea695f277871b5` | Repo-authored gameplay/procedural JSON; metadata retained; source 22bb1ac97072 |
| `content/gfx/kits/market.json` | 19664 | `6657208093d7becfa91262500989dfc917d811d3e9dec2789362dfd5fedc1146` | Repo-authored gameplay/procedural JSON; metadata retained; source 22bb1ac97072 |
| `content/gfx/kits/port_warehouse.json` | 20792 | `6bdd0ce0748a31bc512c393bd27c47c71b1acd83b545c5d78a45c8b5eaf894e2` | Repo-authored gameplay/procedural JSON; metadata retained; source 22bb1ac97072 |
| `content/gfx/kits/temple.json` | 25981 | `f71847b152b35a1112fa79aeeacdf6ee6a977eff0d45a9b1b3713ec6f9288944` | Repo-authored gameplay/procedural JSON; metadata retained; source 22bb1ac97072 |
| `content/gfx/kits/tube_90s.json` | 28581 | `ba29a6049bf78075e51dc963b0d0466690ec535d144acd829bac4f58c59a71fb` | Repo-authored gameplay/procedural JSON; metadata retained; source 22bb1ac97072 |
| `content/gfx/kits/tube_new.json` | 22698 | `ba61d61ac6fc06c75b5183ca6189fc3ef62900a636cbf364ddf9f47a66ed5bc0` | Repo-authored gameplay/procedural JSON; metadata retained; source 22bb1ac97072 |
| `content/gfx/kits/tube_old.json` | 30074 | `aff42e75b68ac0fefd42b836bfd8b2fa0bbe4f6143e2471f6b2f877f097692f6` | Repo-authored gameplay/procedural JSON; metadata retained; source 22bb1ac97072 |
| `content/gfx/kits/variant/civic.json` | 35922 | `f5609e07b5f285e38f4d1002954a3ed7ecab061a055dd0c353e5c705286ec467` | Repo-authored gameplay/procedural JSON; metadata retained; source 22bb1ac97072 |
| `content/gfx/kits/variant/collective_old.json` | 297478 | `d9fc01dd41bda7d77796f21ba63aa55365409e73457e3edbe82276bcc498531c` | Repo-authored gameplay/procedural JSON; metadata retained; source 22bb1ac97072 |
| `content/gfx/kits/variant/f10_suburban.json` | 57729 | `1c601c3043dc1b9b709c000d82b5683178f7661753c3d28f46e3498548d1bf9d` | Repo-authored gameplay/procedural JSON; metadata retained; source 22bb1ac97072 |
| `content/gfx/kits/variant/f11_estate.json` | 818239 | `48d5d822259510dd31ab46cb3de17822b3f7557e98f2b78c7176bfc3201015e5` | Repo-authored gameplay/procedural JSON; metadata retained; source 22bb1ac97072 |
| `content/gfx/kits/variant/f12_roadside.json` | 338158 | `823da7089a883d1085c715019a7ae220e753b3902b373f095f515b4114f6f71f` | Repo-authored gameplay/procedural JSON; metadata retained; source 22bb1ac97072 |
| `content/gfx/kits/variant/fr_shop.json` | 7872 | `a1c84c698a3f8aea440781f6fae760fdfc624f011b2f3a6473578f5545a5b2a4` | Repo-authored gameplay/procedural JSON; metadata retained; source 22bb1ac97072 |
| `content/gfx/kits/variant/fr_villa.json` | 7860 | `553a1602c90a15159ac1ee3e8818f75c2b6aa334b4f99c5d5d45996ae70ccb2d` | Repo-authored gameplay/procedural JSON; metadata retained; source 22bb1ac97072 |
| `content/gfx/kits/variant/highrise_new.json` | 14516 | `bc0322a03e9f5c22acf9b5770afbd5f6f35460bc04821b3a7244837730af0cb2` | Repo-authored gameplay/procedural JSON; metadata retained; source 22bb1ac97072 |
| `content/gfx/kits/variant/market.json` | 19757 | `1d51b196a9e795197543edd88cee1dbf1886473b30e9652e983dbfc015bab8ac` | Repo-authored gameplay/procedural JSON; metadata retained; source 22bb1ac97072 |
| `content/gfx/kits/variant/paints.json` | 10689 | `b1380028c6b15ba7835b21d47a6abf96b38959f6198d45bd19c08302081d11cb` | Repo-authored gameplay/procedural JSON; metadata retained; source 22bb1ac97072 |
| `content/gfx/kits/variant/port_warehouse.json` | 18009 | `16fd330b8d7b4647dc7700191510ebbc614029ed3d9ef7e0cbbcd7860e97cb29` | Repo-authored gameplay/procedural JSON; metadata retained; source 22bb1ac97072 |
| `content/gfx/kits/variant/temple.json` | 26724 | `efe761cdbe76e5294b4359dc7184ef81097bb5dea505c86186c6fb28ed5034df` | Repo-authored gameplay/procedural JSON; metadata retained; source 22bb1ac97072 |
| `content/gfx/kits/variant/tube_90s.json` | 7715 | `ea8f60acba1a1f1d305a7e405cddb8c720192cd3aa626f909481567532c215bd` | Repo-authored gameplay/procedural JSON; metadata retained; source 22bb1ac97072 |
| `content/gfx/kits/variant/tube_new.json` | 6568 | `7b3eda4bba170b356bf5f349d386b777ecb41693eba5c7ef0f8033ef4cd82f2b` | Repo-authored gameplay/procedural JSON; metadata retained; source 22bb1ac97072 |
| `content/gfx/kits/variant/tube_old.json` | 9056 | `d80a06f3bcf3cb214f1c1b1bd1996fb326a86df597978cb0fae34f40d21b4b05` | Repo-authored gameplay/procedural JSON; metadata retained; source 22bb1ac97072 |
| `content/gfx/lm_materials.json` | 5050 | `802b5ecd908204b782ecec8e5df15904f7d43c1e8be8753121f1fa5f1974c0bb` | Repo-authored gameplay/procedural JSON; metadata retained; source 80addc648599 |
| `content/gfx/look.json` | 28997 | `185963833254411780b8daf03a9e1db58972e4a1436bd801fa9aef5f88f84a5e` | Repo-authored gameplay/procedural JSON; metadata retained; source bddc32dfd7a8 |
| `content/gfx/material_repairs.json` | 3209 | `4b898e2e9ff47a317ae89c1dba45834d5f0299e909c5a4037f536ecb2e29d39c` | Repo-authored gameplay/procedural JSON; metadata retained; source fc65a925ee25 |
| `content/gfx/material_residency.json` | 452802 | `b22d5bcd8215f14f1109e8c409b74e3125ff9596a84058b1af3b1b9f7da6401c` | Repo-authored gameplay/procedural JSON; metadata retained; source b1621d7d0183 |
| `content/gfx/materials.json` | 448408 | `2ca5ba38c7fb27263f2addc3a5e8a5c19cc992db1a5223e8eac8f334e0564564` | Repo-authored gameplay/procedural JSON; metadata retained; source fc65a925ee25 |
| `content/gfx/shopfront/index.json` | 353 | `cfc62a5c1b9e56b8e4bea0c80eb08b72eef14949362c53dd93c94904e041cc4a` | Repo-authored gameplay/procedural JSON; metadata retained; source 7d2176321424 |
| `content/gfx/shopfront/shopfront_plugins.json` | 54689 | `45a64094a7728148042c73d8f38973c252927a4fad423cea3020693232ff4751` | Repo-authored gameplay/procedural JSON; metadata retained; source 7d2176321424 |
| `content/gfx/shopfront/shopfront_slot.json` | 18354 | `36920b0f209da3d01e82e4eb1d47d0ede8fceddab79718c772c34e6c8f4d93ed` | Repo-authored gameplay/procedural JSON; metadata retained; source 7d2176321424 |
| `content/gfx/sign_system.json` | 29423 | `464335ead546a49da31475d35c1cb3c6bc54e055da1f0ca1223303317b582b8b` | Repo-authored gameplay/procedural JSON; metadata retained; source 68ac9b27a8dc |
| `content/gfx/street_rules.json` | 29666 | `60aa1afd8bee51e6d0d266ff7d96b85fc570a8a08bc8d2d81eede79c757411b7` | Repo-authored gameplay/procedural JSON; metadata retained; source 68ac9b27a8dc |
| `content/gfx/surfaces/xd1_ground_water.json` | 10530 | `35cafa7999580d4b9fa1297c98bd1f40adb99f8d877208643287b8d72c688745` | Repo-authored gameplay/procedural JSON; metadata retained; source 19968f97f9d4 |
| `content/gfx/surfaces/xd5_ground.json` | 2026 | `496874bcd8cde58eca196c51e7b730856bf01bde5faba4f451a0813a03dd980e` | Repo-authored gameplay/procedural JSON; metadata retained; source 439b4b317be0 |
| `content/gfx/surfaces/xd6_wet.json` | 8194 | `3fdc658a81fa32d13cec39853939bfd7cf242ff6b345b52ae0eaafeef6686564` | Repo-authored gameplay/procedural JSON; metadata retained; source 24f74335c951 |
| `content/gfx/textures.json` | 269705 | `92f3092f542647d5b9f150ab5ce4884ab3c99ca055bad6c489f2b3e3bf3d54ed` | Repo-authored gameplay/procedural JSON; metadata retained; source fc65a925ee25 |
| `content/gfx/type_rules.json` | 34378 | `a21c39b0675bb80c168f156ce35c06d817322aaff21bf0f49f853b3204858a29` | Repo-authored gameplay/procedural JSON; metadata retained; source 22bb1ac97072 |
| `content/gfx/veg/atlas_layout.json` | 5547 | `4facc1b63232feaa165e647219eb229f64961dd09112b838b80a8d09722fd494` | Repo-authored gameplay/procedural JSON; metadata retained; source 439b4b317be0 |
| `content/gfx/veg/leaf_light.json` | 6320 | `62eb3d2205b1d44ece06beda0a240c817b286f887c8333aebddcd42cd6257c66` | Repo-authored gameplay/procedural JSON; metadata retained; source 439b4b317be0 |
| `content/gfx/veg/seasons.json` | 18882 | `edfd3567dda7ffb63bc3657a363f1f9e6e432b26e6091a49a19392e3c4381f87` | Repo-authored gameplay/procedural JSON; metadata retained; source 439b4b317be0 |
| `content/gfx/veg/species.json` | 24917 | `3dc961106099fcce521d40f3ecc243555d639e870e07359ee48285ce1523e63b` | Repo-authored gameplay/procedural JSON; metadata retained; source 439b4b317be0 |
| `content/gfx/veg/understory.json` | 7403 | `3d4d9e243655b0890e975520be2eea7f20eb7cb47f6c5b056b7973035c45386c` | Repo-authored gameplay/procedural JSON; metadata retained; source 439b4b317be0 |
| `content/v2/collectibles/kite_rewards.json` | 493 | `47769e72b37e0dced12425fa4c53d864d774a4a510091fe7ac988521ea6d6c9d` | Repo-authored gameplay/procedural JSON; metadata retained; source c4e2fc36285c |
| `content/v2/economy.json` | 5058 | `d4f3c8c9ce69bf292e46f18a461e8c18c77c33375c574d9be92f5ab3757bab4a` | Repo-authored gameplay/procedural JSON; metadata retained; source 05d2259e1be4 |
| `content/v2/events.json` | 27314 | `dfa91b020d0b40922bf1af45e6e4057bc78cbe085f40558c5043d0f5f5ae1e76` | Repo-authored gameplay/procedural JSON; metadata retained; source 0d8b5caf8f81 |
| `content/v2/npc_index.json` | 2029219 | `123c1cf24d292add23daef4a3773a6c84e28e574e62ad4f9b686325aec15d2b7` | Repo-authored gameplay/procedural JSON; metadata retained; source 258b3617ae83 |
| `content/v2/npc_vendors.json` | 691 | `e3a588a2fff8d874d1116b9e84a9b79693e27288838c15683a4331300faa7629` | Repo-authored gameplay/procedural JSON; metadata retained; source 454e599ef29f |
| `content/v2/npc/n01_linh.json` | 21305 | `748edff6b7a8b44faa4bcb4e5188f60db3f63b9f057b7dd4b5cbe33b5264fad5` | Repo-authored gameplay/procedural JSON; metadata retained; source 2064c069603f |
| `content/v2/npc/n02_chi_thao.json` | 21360 | `cb59aefe4094f62d0ba8a58592833fab7f90debafc7e36fff12e10068f76cf18` | Repo-authored gameplay/procedural JSON; metadata retained; source 2064c069603f |
| `content/v2/npc/n03_bac_truc.json` | 20988 | `9c061d2a91ddc9263ccfb536c9edee428c23d50a9ef63725ff58065f3157bdde` | Repo-authored gameplay/procedural JSON; metadata retained; source 2064c069603f |
| `content/v2/npc/n04_chi_mai.json` | 22075 | `4e9206442a355cf91c894670b4f4ca9c064a082674aaccecf7528d0ac1d4892c` | Repo-authored gameplay/procedural JSON; metadata retained; source 2064c069603f |
| `content/v2/npc/n05_co_ba.json` | 21663 | `1068e162bff6fcb58e044d78e48f2ebadbb2f416b95412416d6f69eac70c81c1` | Repo-authored gameplay/procedural JSON; metadata retained; source 2064c069603f |
| `content/v2/npc/n06_anh_phuc.json` | 21785 | `b52a7deb6a26c5d919041d273400172a8efa9a04cfef09dba096feae923aafd9` | Repo-authored gameplay/procedural JSON; metadata retained; source 2064c069603f |
| `content/v2/npc/n07_bac_toan.json` | 21579 | `abb6a31a521565ba8993295b2e80a567e7b1a0522a8d92c080ffb041a657543e` | Repo-authored gameplay/procedural JSON; metadata retained; source 2064c069603f |
| `content/v2/npc/n08_minh.json` | 21603 | `625a31b7da04876236bc5ee6157bf1e09a3109d026eae6465635f6673fa9c45b` | Repo-authored gameplay/procedural JSON; metadata retained; source 2064c069603f |
| `content/v2/npc/n09_co_nu.json` | 21835 | `71fe0a3f28092647011c2bd0f87d463cf5b2f5271154c4a8d3f93daa700dd543` | Repo-authored gameplay/procedural JSON; metadata retained; source 2064c069603f |
| `content/v2/npc/n10_bac_tu.json` | 21373 | `640ed5b772533216affca77b20fc9de72b399e580ebab9991b8d63be6e7e7110` | Repo-authored gameplay/procedural JSON; metadata retained; source 2064c069603f |
| `content/v2/npc/n11_bac_nghiem.json` | 22375 | `e7c65d517a7bb2b83cbdce7861d4cc27a260a65349af4a3125d5fde2c8410f73` | Repo-authored gameplay/procedural JSON; metadata retained; source 2064c069603f |
| `content/v2/npc/n12_chi_hong.json` | 21700 | `7f4ab72b31da63659589df74e4fbb3a6f627e4ebc61e377d253ff5dd130d8ab3` | Repo-authored gameplay/procedural JSON; metadata retained; source 2064c069603f |
| `content/v2/npc/n13_anh_quang.json` | 21825 | `f4c62a2064cf626b248505c8887c5710b93f2cfff916b81e852b5dfe7776855d` | Repo-authored gameplay/procedural JSON; metadata retained; source 2064c069603f |
| `content/v2/npc/n14_co_dieu.json` | 22307 | `1cef12c3c238da73e9283c59657cc5adf91eb9605205e91cee9d8e3002f64573` | Repo-authored gameplay/procedural JSON; metadata retained; source 2064c069603f |
| `content/v2/npc/n15_ong_son.json` | 21912 | `8063aac27c5004023f0e3caf5acb0a6cb5c0bf0fed9b3c88239a177cdbca19aa` | Repo-authored gameplay/procedural JSON; metadata retained; source 2064c069603f |
| `content/v2/npc/n16_hieu.json` | 21387 | `c4b599deb1dac25c27979cb36536049b8d1012ab1f000c4ea3a4d6876bed1457` | Repo-authored gameplay/procedural JSON; metadata retained; source 2064c069603f |
| `content/v2/npc/n17_chi_lan.json` | 21437 | `e31ae9ce8dd52610fe41b58de448f66de85af7e86dd101ece9a22bc16ebf8388` | Repo-authored gameplay/procedural JSON; metadata retained; source 2064c069603f |
| `content/v2/npc/n18_chu_tam.json` | 21630 | `d4d5913c691d6fcda0fc5175d694741eac3829de6b5c0c9e892cf8bf88895a8f` | Repo-authored gameplay/procedural JSON; metadata retained; source 2064c069603f |
| `content/v2/npc/n19_vy.json` | 21622 | `f5777892b95dd61cc4a980f002eac83b5cf0a15b626d9f9233b0bfdd8a262d3f` | Repo-authored gameplay/procedural JSON; metadata retained; source 2064c069603f |
| `content/v2/npc/n20_ba_quynh.json` | 21856 | `77b4a5a4d16cec20bddd05a1353194af1adb3374e4d430277822a11cd5fac921` | Repo-authored gameplay/procedural JSON; metadata retained; source 2064c069603f |
| `content/v2/npc/n21_chi_yen.json` | 20166 | `7c5a460c79ada7a262ac2b17815748313b1bf05d87a3c991a9ec0f137be3a575` | Repo-authored gameplay/procedural JSON; metadata retained; source 2d0f86932f40 |
| `content/v2/npc/n22_chu_loc.json` | 20881 | `8a7a6a63d528ffe20e476f6c77dcd4b62257af223f91c763ff0cd314c0cf28fa` | Repo-authored gameplay/procedural JSON; metadata retained; source ca40c9cde93e |
| `content/v2/npc/n23_co_thoa.json` | 20501 | `ee63f57c151d61307c1f03a19405db663dd042487cc0839ad2d94fc69a18b6d5` | Repo-authored gameplay/procedural JSON; metadata retained; source 2d0f86932f40 |
| `content/v2/npc/n24_co_ngan.json` | 20759 | `1b26bea73bd781602caa1f934949df4fc0c9255b030f7a4eb8e491c385a6ddbe` | Repo-authored gameplay/procedural JSON; metadata retained; source 2d0f86932f40 |
| `content/v2/npc/n25_bao.json` | 20729 | `027ff375269390ddc48fe4e049419bc4e50835d77d9040c57e288c56e90fcbd9` | Repo-authored gameplay/procedural JSON; metadata retained; source 2d0f86932f40 |
| `content/v2/npc/n26_di_hanh.json` | 20618 | `ec2a16a3ae94fbaf2d8d242b9eda27ea35ac7740f51c904e1aba7fbd33f00551` | Repo-authored gameplay/procedural JSON; metadata retained; source 2d0f86932f40 |
| `content/v2/npc/n27_chu_dung.json` | 20459 | `1df204e6bbdf74f53588d40926ee27b0cae5bc94cb20c38010829d2ecd8be188` | Repo-authored gameplay/procedural JSON; metadata retained; source 2d0f86932f40 |
| `content/v2/npc/n28_chi_nga.json` | 20636 | `6e4befda066cfecb2b0b6b436c3e9ddc52b79908ffb8a03a76132a45d4dcb31b` | Repo-authored gameplay/procedural JSON; metadata retained; source 70c861d8841e |
| `content/v2/npc/n29_ong_mui.json` | 20912 | `ed5a740618ae5960c0146fe66e66b04f79f7cc9d75fe1675669338386461a450` | Repo-authored gameplay/procedural JSON; metadata retained; source 525d63bcef58 |
| `content/v2/npc/n30_thu.json` | 20486 | `49ca4134a2bcf3c9acbcb8ca9ce552aba70417505a9e7a46ff188a22b92a7b9a` | Repo-authored gameplay/procedural JSON; metadata retained; source 2d0f86932f40 |
| `content/v2/npc/n31_bac_hai.json` | 20353 | `77136dcb0dfc8383d09062f01c32d054c0a07842b7f52a926b34c5047fa7c644` | Repo-authored gameplay/procedural JSON; metadata retained; source 2d0f86932f40 |
| `content/v2/npc/n32_anh_cuong.json` | 20469 | `d8529a858508e70043169ca860dc6adc8d0593a03b868fd5f622fd3c7579ae49` | Repo-authored gameplay/procedural JSON; metadata retained; source 2d0f86932f40 |
| `content/v2/npc/n33_co_hoa.json` | 20423 | `7e685da39d4cb0ee0a62c98850c66b307812092b5f8946214e0f3789da551a47` | Repo-authored gameplay/procedural JSON; metadata retained; source 2d0f86932f40 |
| `content/v2/npc/n34_tien.json` | 20662 | `ed1f5af0c05cd9808691a255f1848c801140b8dc210d35d3bbe2e1e4bde87680` | Repo-authored gameplay/procedural JSON; metadata retained; source 2d0f86932f40 |
| `content/v2/npc/n35_ba_lieu.json` | 20165 | `a1736ecb9a9377a24f82744b9e19444f169e7c3e92181caf354d0b1b375abbe2` | Repo-authored gameplay/procedural JSON; metadata retained; source 2d0f86932f40 |
| `content/v2/npc/n36_chu_phong.json` | 20559 | `ca921298c43c95d1da56f8c0b20bee3f434d517e2734127c3b97f96192780292` | Repo-authored gameplay/procedural JSON; metadata retained; source 2d0f86932f40 |
| `content/v2/npc/n37_ong_khai.json` | 20569 | `4fdc6519c2c169c36e3e2003ebc89a210e0a37b600117bb12fdf8b8ce729b253` | Repo-authored gameplay/procedural JSON; metadata retained; source 2d0f86932f40 |
| `content/v2/npc/n38_ngoc.json` | 20929 | `f4d1581f045469e7eb9cecc3047d44b77d481d61ef811600bbd6dacf8fe0293f` | Repo-authored gameplay/procedural JSON; metadata retained; source 2d0f86932f40 |
| `content/v2/npc/n39_chu_tho.json` | 20422 | `ace89dabac1ffb90eb376cae05d44d92b31b194c2d9c9d6d112a2d506e482b9f` | Repo-authored gameplay/procedural JSON; metadata retained; source 2d0f86932f40 |
| `content/v2/npc/n40_ba_nam.json` | 20515 | `b233003ba246abeba806895b4438fec9455641bdf20ccb6aec00617685888f34` | Repo-authored gameplay/procedural JSON; metadata retained; source 2d0f86932f40 |
| `content/v2/npc/n41_co_man.json` | 21381 | `17ad855b0818f1dfb54908cb0063aa7993270357abf30edcbf1ef98267c7bc80` | Repo-authored gameplay/procedural JSON; metadata retained; source 2f391cb6e368 |
| `content/v2/npc/n42_anh_hien.json` | 20941 | `be8b854fe50fe58fd6552db9e47355bcc4a26c1811af119ce7cbb569a2aaab05` | Repo-authored gameplay/procedural JSON; metadata retained; source 2f391cb6e368 |
| `content/v2/npc/n43_chi_binh.json` | 21189 | `1ddc4a8e5035dfd6e30dda89aed8196122e4e425fb686466169cd2c396043799` | Repo-authored gameplay/procedural JSON; metadata retained; source 2f391cb6e368 |
| `content/v2/npc/n44_chu_lam.json` | 21332 | `35e390f3e89a1678512126429566ba7924a5456b6fa025b17306064b68aff52f` | Repo-authored gameplay/procedural JSON; metadata retained; source 2f391cb6e368 |
| `content/v2/npc/n45_anh_dat.json` | 21736 | `e7124204b12997ef45a4d0cf8ef04aa46d7c0139e1b4730ba9a33a8919427046` | Repo-authored gameplay/procedural JSON; metadata retained; source 2f391cb6e368 |
| `content/v2/npc/n46_chi_hue.json` | 21827 | `bc57f985f9579c9b0816099d6cbd2b8b59795f1ea86ea078f47071854622c68e` | Repo-authored gameplay/procedural JSON; metadata retained; source 2f391cb6e368 |
| `content/v2/npc/n47_kien.json` | 21518 | `bff762a0c482c9f59bb514a278fa62203c77572e923b5f79c11b04ac0ca70b58` | Repo-authored gameplay/procedural JSON; metadata retained; source 2f391cb6e368 |
| `content/v2/npc/n48_co_oanh.json` | 21532 | `b5cb1172d3d92d0cc990f8466349dadf7c8d31876bf1a663f5a4451d9828a57d` | Repo-authored gameplay/procedural JSON; metadata retained; source 2f391cb6e368 |
| `content/v2/npc/n49_ong_luan.json` | 21286 | `ad7ba7e8381f02efecbd5da0b1a62b99b4aead6431ed6957bb6711836d11ce16` | Repo-authored gameplay/procedural JSON; metadata retained; source 0aca302f19a8 |
| `content/v2/npc/n50_xuan.json` | 22174 | `0372152a14988e3912628b58a6c89b9c7c42f689de1d9c5cdb3e0c8e11459aa4` | Repo-authored gameplay/procedural JSON; metadata retained; source 2f391cb6e368 |
| `content/v2/npc/n51_chu_thang.json` | 22148 | `138346f085f24bc13d555b70baf93066a94d902cfd574081995ffb05ec481f8c` | Repo-authored gameplay/procedural JSON; metadata retained; source 0aca302f19a8 |
| `content/v2/npc/n52_bac_bay.json` | 21878 | `1d73d77eb49b67a19abef90d69f5d99be17728b1edb101edf384dbcb2e09bcc4` | Repo-authored gameplay/procedural JSON; metadata retained; source 0aca302f19a8 |
| `content/v2/npc/n53_anh_manh.json` | 21195 | `a52d075e0f5923eaf1bb8b4d10376e01b17f05cb9e7e700e276dc99b2a0932b1` | Repo-authored gameplay/procedural JSON; metadata retained; source 0aca302f19a8 |
| `content/v2/npc/n54_chi_trang.json` | 21918 | `11eba44ca446ba1526900f60ef5a4a8bba59710b3321f2a3bfa41eacfb9d3c75` | Repo-authored gameplay/procedural JSON; metadata retained; source 0aca302f19a8 |
| `content/v2/npc/n55_anh_vinh.json` | 21287 | `43b7d1684deb4f29f32e04ac8f5a7ed7a7a18554cd638bf1f45c30c0348a8c4e` | Repo-authored gameplay/procedural JSON; metadata retained; source 0aca302f19a8 |
| `content/v2/npc/n56_chi_duyen.json` | 21110 | `4762fd07f22ed6adf47087862b4fee5dcf5860bbd74f2a412f9e4f41fa6a3785` | Repo-authored gameplay/procedural JSON; metadata retained; source 2f391cb6e368 |
| `content/v2/npc/n57_tung.json` | 21139 | `49b20cf2294fd32c1521b9be5dc0d62dbc816b83c5020149f8750e162255a63d` | Repo-authored gameplay/procedural JSON; metadata retained; source 0aca302f19a8 |
| `content/v2/npc/n58_co_bich.json` | 21414 | `4e496ccd56cc7b0f8b1e212f9968fbbc760d9b72704f755a1b58a5e822efc953` | Repo-authored gameplay/procedural JSON; metadata retained; source 0aca302f19a8 |
| `content/v2/npc/n59_ong_long.json` | 22258 | `2f53145e0c6a47460355cc901a65b462c5bd72bd9f9434843658c1455f698107` | Repo-authored gameplay/procedural JSON; metadata retained; source 2f391cb6e368 |
| `content/v2/npc/n60_sang.json` | 21994 | `c633e360a4eb1557b654d04840df3f9a3fc05af37473d1972cbe237caed49958` | Repo-authored gameplay/procedural JSON; metadata retained; source 0aca302f19a8 |
| `content/v2/npc/n61_co_kim.json` | 21716 | `afdeb6b174881db456a7f143c7d3f58b49931a36932c54e1dec94a8ba4a13a16` | Repo-authored gameplay/procedural JSON; metadata retained; source 7c672fb4265a |
| `content/v2/npc/n62_ong_nam_dinh.json` | 21863 | `b0a2a475fefaa7a3323570e4abb2b447a3427a20b67d17c99166bcf6ac4afde3` | Repo-authored gameplay/procedural JSON; metadata retained; source 5a9eb6b49a3b |
| `content/v2/npc/n63_ha.json` | 21509 | `678c3b89ea8b861dd27c87e947242943914ee76095d311e9067eefecd21ae36d` | Repo-authored gameplay/procedural JSON; metadata retained; source 5a9eb6b49a3b |
| `content/v2/npc/n64_bac_bang.json` | 21098 | `1496adcffc0de44b5b6f88d1e78b2e7d4d919a7c6d2573ff22b5991c3cf39dce` | Repo-authored gameplay/procedural JSON; metadata retained; source 5a9eb6b49a3b |
| `content/v2/npc/n65_my.json` | 22486 | `fd46b7ba95a0de92f5f291e67e249fef64d286bd1cdec6faf85e4444853e38f0` | Repo-authored gameplay/procedural JSON; metadata retained; source c6c55cc5693c |
| `content/v2/npc/n66_anh_quoc.json` | 21367 | `f92f779c2e6dc6b3abceaea9fb344571843dba02919b3cb30431183b0e6962d9` | Repo-authored gameplay/procedural JSON; metadata retained; source 5a9eb6b49a3b |
| `content/v2/npc/n67_chi_tra.json` | 22752 | `96c28ce5d29dc16027185c3dbadb4d53171524c4b98b38cdec575f4f2562f65a` | Repo-authored gameplay/procedural JSON; metadata retained; source 5a9eb6b49a3b |
| `content/v2/npc/n68_hung.json` | 22166 | `98279ef9c2993b89ed67d90438b58a2669d3d5bacceb8dfd89d3e40ad07e9857` | Repo-authored gameplay/procedural JSON; metadata retained; source 91995a31efbd |
| `content/v2/npc/n69_ba_sen.json` | 22193 | `622aee921179862896f8050350678b3021e4c7cf0c8c926cf272ab61cb54306f` | Repo-authored gameplay/procedural JSON; metadata retained; source 4d4643d82328 |
| `content/v2/npc/n70_cu_thinh.json` | 22919 | `43709b1ec71cdf2ce1212088e441e6041ab5d6f14430185af9b4e95b099cccfe` | Repo-authored gameplay/procedural JSON; metadata retained; source 5a9eb6b49a3b |
| `content/v2/npc/n71_chi_phuong.json` | 22766 | `59b4f5a969df94eba5d87cb78870154f8b086edcba761be1871e097c699d5bcd` | Repo-authored gameplay/procedural JSON; metadata retained; source c6c55cc5693c |
| `content/v2/npc/n72_hoang.json` | 21801 | `75a5499d78bdfa7745f754a628cc22f49ca04ce67762c2746aad0e5a9129a080` | Repo-authored gameplay/procedural JSON; metadata retained; source 5a9eb6b49a3b |
| `content/v2/npc/n73_ong_trung.json` | 21723 | `36606b60789543c9357d78623b8acbceba7b78b301246210cff63302f81f2f0a` | Repo-authored gameplay/procedural JSON; metadata retained; source 75e25d85f998 |
| `content/v2/npc/n74_hau.json` | 21334 | `16954929ff584d957e3218db8c9649e4a3ca84c3af0f90316be1f604888f8e0b` | Repo-authored gameplay/procedural JSON; metadata retained; source 5a9eb6b49a3b |
| `content/v2/npc/n75_co_dao.json` | 22458 | `adae3c25268b4bfd1e35bd91db2bf6a12a5ef5d6a261985d959d8a1685f7bbc2` | Repo-authored gameplay/procedural JSON; metadata retained; source c6c55cc5693c |
| `content/v2/npc/n76_khang.json` | 22737 | `10d5449b6081274732769123139d44318ce5c36c41ad6027cb11f50b9e5acae5` | Repo-authored gameplay/procedural JSON; metadata retained; source 5a9eb6b49a3b |
| `content/v2/npc/n77_chi_loan.json` | 21444 | `efa8fe5f2eaed144685a4b6aa8154ad6fa23ee7cc3263583c7ad1e2a1333950f` | Repo-authored gameplay/procedural JSON; metadata retained; source 5a9eb6b49a3b |
| `content/v2/npc/n78_tri.json` | 21372 | `1d390ab7a62461b98c6befd1651e1b631d293b96335b092a636c85e18e26c9e1` | Repo-authored gameplay/procedural JSON; metadata retained; source 91995a31efbd |
| `content/v2/npc/n79_ong_bon.json` | 22481 | `7c278028c837fdd0f91f088e7ce04ab30f53a3cc35dd5c2897dca32b1ab6faf8` | Repo-authored gameplay/procedural JSON; metadata retained; source 5a9eb6b49a3b |
| `content/v2/npc/n80_khoa.json` | 21375 | `9d50e875f885b18c43b4f88fe2e04bc8c2ad188bde3bb5e10fa9b655245a957b` | Repo-authored gameplay/procedural JSON; metadata retained; source 5a9eb6b49a3b |
| `content/v2/npc80/anchors.json` | 136181 | `ec1dbc09f0d42c74ebbfc6b742ed32a4b54d88562a9fe939a8cd0d3083833b4d` | Repo-authored gameplay/procedural JSON; metadata retained; source 3d43445ab123 |
| `content/v2/npc80/paths.json` | 153776 | `02a0995f914b4e19b0eab0247c7eb8adc095d6bd8fb1448bcff5c7e1dde9f23e` | Repo-authored gameplay/procedural JSON; metadata retained; source 3d43445ab123 |
| `content/v2/npcm/bodies.json` | 7690 | `1c9c1815dc72024c57dbf90682b5503095b49d13d67786c84e8519b4779afc5e` | Repo-authored gameplay/procedural JSON; metadata retained; source 6ae6343fb37c |
| `content/v2/origin/story_files.json` | 2528 | `9c56f40a39faad009041f12fca8bed552ee33fb2750cb857e02483fc86a361ee` | Repo-authored gameplay/procedural JSON; metadata retained; source 0c9fbee2e51a |
| `content/v2/places.json` | 2458 | `161c9e936977d333434b2244109e5683be395391174972af3d04f9bdd034b742` | Repo-authored gameplay/procedural JSON; metadata retained; source 9938cdb77da3 |
| `content/v2/shop_world.json` | 23568 | `0564a93316aa9cbc1b76714d2f846f8a5eff51f34f5c0d593eb15e2a5728a95d` | Repo-authored gameplay/procedural JSON; metadata retained; source 37788f9ac6bc |
| `content/v2/shops.json` | 17661 | `c296bf01ec43ca6c7bd176e88e9c6555775ab8c88d5663b74d0e9642f307c9f6` | Repo-authored gameplay/procedural JSON; metadata retained; source 87447d232bb9 |
| `content/v2/side/s_n02_chi_thao.json` | 21270 | `4fb75fd98a3a188886417778b687a6789cf971899536e90501f5b847537adbb3` | Repo-authored gameplay/procedural JSON; metadata retained; source 43d0825aae3a |
| `content/v2/side/s_n04_chi_mai.json` | 21420 | `018aed36057f8b82fe3685b30ccab4aeedf221e40748b23aff822e804965f1be` | Repo-authored gameplay/procedural JSON; metadata retained; source 0fee33ad263c |
| `content/v2/side/s_n05_co_ba.json` | 20825 | `0d9c1e907e994bd4a4c4b3eeb21f96c78b09fbbc04bc68a09f32b72a769fd54d` | Repo-authored gameplay/procedural JSON; metadata retained; source 3f7b9bf540f4 |
| `content/v2/side/s_n07_bac_toan.json` | 21139 | `a96547b22c32d1137968835ab7a84ea09904310a4bcfc13fed80e89dde9cf7bd` | Repo-authored gameplay/procedural JSON; metadata retained; source e18d0b5291cf |
| `content/v2/side/s_n10_bac_tu.json` | 21407 | `35810c06660f19a4802afb86956bb9c0e0bfe74853763ea0ae8d87883cba4c9b` | Repo-authored gameplay/procedural JSON; metadata retained; source 3f7b9bf540f4 |
| `content/v2/side/s_n11_bac_nghiem.json` | 21411 | `c402f5c77c7294388f8ce4f2a8b5f2957a346282035d122625aa24e80f0a1e0a` | Repo-authored gameplay/procedural JSON; metadata retained; source 566a46127aca |
| `content/v2/side/s_n15_ong_son.json` | 21720 | `82149f441d5fc12a8e55efb3ad88c75bd99d2b672e7deda0b217bd3c4dce2eda` | Repo-authored gameplay/procedural JSON; metadata retained; source 566a46127aca |
| `content/v2/side/s_n16_hieu.json` | 21264 | `8237ee6f9503b79a697580c7a8eaf33101fea84064676a240371b0078d1e5a1c` | Repo-authored gameplay/procedural JSON; metadata retained; source 566a46127aca |
| `content/v2/side/s_n19_vy.json` | 21360 | `ffd250fd4cfa359812f04c16fbc6fc623948c0073772242cbd49faeec3bcf8ba` | Repo-authored gameplay/procedural JSON; metadata retained; source 0bdf96708d50 |
| `content/v2/side/s_n20_ba_quynh.json` | 21973 | `54c588b0e76c389c0eebeed6b8d42a7b23d2121ac19df01a80371f4ddfeb8a99` | Repo-authored gameplay/procedural JSON; metadata retained; source 566a46127aca |
| `content/v2/side/s_n21_chi_yen.json` | 21210 | `9e3300227ead1b940194abe89f8db1eed47ee391ba52f3286a4590aa43211b01` | Repo-authored gameplay/procedural JSON; metadata retained; source 4439c7d019b2 |
| `content/v2/side/s_n23_co_thoa.json` | 21332 | `d23b2cc4ad416be883b8795fdff0fad028195f9a0bf866a0b9039485622b7861` | Repo-authored gameplay/procedural JSON; metadata retained; source ab9467200bb8 |
| `content/v2/side/s_n25_bao.json` | 20792 | `ea7da5d2283a4b8bcbc8169d86823381a56963b516cf6224ad1a181d03e8fef5` | Repo-authored gameplay/procedural JSON; metadata retained; source ab9467200bb8 |
| `content/v2/side/s_n29_ong_mui.json` | 21531 | `8763906f823be4ed2ebf778a53d846065b86bd4b870baa738f5b49d2056aa0a1` | Repo-authored gameplay/procedural JSON; metadata retained; source ab9467200bb8 |
| `content/v2/side/s_n30_thu.json` | 21242 | `26ebad2021052be59d0a3f030d48a0b4eecf9e4ad4f145387a73044af1ed9a0a` | Repo-authored gameplay/procedural JSON; metadata retained; source 4439c7d019b2 |
| `content/v2/side/s_n31_bac_hai.json` | 21518 | `4e70f56d253114908d79b6b19f2c69af508bf5da4672ae2efd85859967ac4c47` | Repo-authored gameplay/procedural JSON; metadata retained; source 61c02721b7d7 |
| `content/v2/side/s_n33_co_hoa.json` | 21152 | `6c55141775b654e6e2435ce7d03275797b2cc130b9fa21b1b20c8fd58aece5f9` | Repo-authored gameplay/procedural JSON; metadata retained; source cbe51d1007e0 |
| `content/v2/side/s_n36_chu_phong.json` | 21800 | `99ffc3ef3ac597d726d22f43378f03a4c3f990f1c74560f50f9c955253ae75c1` | Repo-authored gameplay/procedural JSON; metadata retained; source cbe51d1007e0 |
| `content/v2/side/s_n37_ong_khai.json` | 21886 | `421af1b1a58e0df11ab8ca7b4aad5d18d611ef90fac2cf57aca628c3b405b6e8` | Repo-authored gameplay/procedural JSON; metadata retained; source eb57a1890a1a |
| `content/v2/side/s_n38_ngoc.json` | 21141 | `e18c945321f138eccc31625bd9b1df81b4a3d997955ca482e74564e0850ea307` | Repo-authored gameplay/procedural JSON; metadata retained; source 0fee33ad263c |
| `content/v2/side/s_n45_anh_dat.json` | 21316 | `1aafbf3df86bf060137f9be5ed16b9a2876732726ba34051a949ac6113dcbf0f` | Repo-authored gameplay/procedural JSON; metadata retained; source 4d9c023801f7 |
| `content/v2/side/s_n46_chi_hue.json` | 21376 | `a5400f121527576a22651d87f6256c43c958123d440bfa99d82bd4c4d4d26ff3` | Repo-authored gameplay/procedural JSON; metadata retained; source 4d9c023801f7 |
| `content/v2/side/s_n47_kien.json` | 21317 | `2f5ecab96d89e970b35ed118ccdf46e171f169a26c62ee51cdf0e1d75dcdf0ee` | Repo-authored gameplay/procedural JSON; metadata retained; source 4d9c023801f7 |
| `content/v2/side/s_n49_ong_luan.json` | 21563 | `5f0f4ebea132acf8f384ed6ae79b78dd16a1d902f8f3df9054ea5a94a5d6ffa4` | Repo-authored gameplay/procedural JSON; metadata retained; source 4a9f4f0462ce |
| `content/v2/side/s_n50_xuan.json` | 21235 | `da8867324bd60cfcbbdb93a809c0de52e169fbf14ba5f63729e20fccc742ff81` | Repo-authored gameplay/procedural JSON; metadata retained; source 0fee33ad263c |
| `content/v2/side/s_n52_bac_bay.json` | 21326 | `5eec1a4da494ee4ded645886ccd966e32cae8c9ebc69cf7a1b5a689bdc87c385` | Repo-authored gameplay/procedural JSON; metadata retained; source 846d9347feaa |
| `content/v2/side/s_n54_chi_trang.json` | 21674 | `59488d661274c83e2472c832f8119723657bea1ae3090d73a3732ffd87c7ce6e` | Repo-authored gameplay/procedural JSON; metadata retained; source 846d9347feaa |
| `content/v2/side/s_n56_chi_duyen.json` | 21444 | `9c7d56b2db1227d179504d77cf201a1d135ae764b0e9f391178df5b8603b5551` | Repo-authored gameplay/procedural JSON; metadata retained; source 90a17cff5d1f |
| `content/v2/side/s_n59_ong_long.json` | 21683 | `37690d82910878f3d473e1501e01a3affbc23d468fb43565a7826990190098f0` | Repo-authored gameplay/procedural JSON; metadata retained; source 0fee33ad263c |
| `content/v2/side/s_n60_sang.json` | 20984 | `7f403fbb1ba6d155eab1223a2d6708a71da24fce363e3005623f415d053acb40` | Repo-authored gameplay/procedural JSON; metadata retained; source 0fee33ad263c |
| `content/v2/side/s_n61_co_kim.json` | 21177 | `7655c39b92b58572777e135b58331145d225b2264e5efcc4b852d441fa64a84b` | Repo-authored gameplay/procedural JSON; metadata retained; source 1fde298aa87c |
| `content/v2/side/s_n62_ong_nam_dinh.json` | 22165 | `0eb3187351f4159f3453ce7817c3b58ea842af7501b5fda0588f67399872a978` | Repo-authored gameplay/procedural JSON; metadata retained; source 1fde298aa87c |
| `content/v2/side/s_n63_ha.json` | 21132 | `7d52364d98f287ffa11c75bb56ab0d79f830acd9f6a6509e75417cde6ed32e6e` | Repo-authored gameplay/procedural JSON; metadata retained; source 6d9e0d1e80f6 |
| `content/v2/side/s_n69_ba_sen.json` | 21136 | `e079e7db7662c47285db882d61dcd3ccb9769a65c01815bf879b127ec199fe95` | Repo-authored gameplay/procedural JSON; metadata retained; source 0fee33ad263c |
| `content/v2/side/s_n70_cu_thinh.json` | 21388 | `bb703b18b3b3e2f3bbc05338a8cecaefdee3586eb5d59af19e4fc6e547454612` | Repo-authored gameplay/procedural JSON; metadata retained; source 0fee33ad263c |
| `content/v2/side/s_n71_chi_phuong.json` | 22039 | `106148e78c7f87257baed821e73b20a994a433f35b953d0ec6bdb0cf9b54458b` | Repo-authored gameplay/procedural JSON; metadata retained; source 7cd4b55d2499 |
| `content/v2/side/s_n73_ong_trung.json` | 21946 | `a97b8de044ef5fd787608907a19aa502a643d947f0b3c6c0229f593bcd25d6a7` | Repo-authored gameplay/procedural JSON; metadata retained; source 74dae28d7eff |
| `content/v2/side/s_n74_hau.json` | 21690 | `d29056359eb0fae1f9b49410dc1f87299d183b884f462bc2c63102bce8a0f222` | Repo-authored gameplay/procedural JSON; metadata retained; source 74dae28d7eff |
| `content/v2/side/s_n79_ong_bon.json` | 21571 | `6b43383947694677231a8b0479cc40e8ded181cb08044e844cfffea5841bb34f` | Repo-authored gameplay/procedural JSON; metadata retained; source 0fee33ad263c |
| `content/v2/side/s_n80_khoa.json` | 21488 | `950686bdd399c4036d390e671e361ce1d7f843546f1f6321f333bbf253149192` | Repo-authored gameplay/procedural JSON; metadata retained; source 74dae28d7eff |
| `content/v2/so_index.json` | 96829 | `3111f7c7c31af4a96644483a3bd1e6f2f3a4597dffa93a815bc3037332d94018` | Repo-authored gameplay/procedural JSON; metadata retained; source 258b3617ae83 |
| `content/v2/so/am_thuc.json` | 84455 | `5b59e6ddb16125821847ce31d8c76f2eca81cda084ec7a4e0cf06eb2a0fdd87f` | Repo-authored gameplay/procedural JSON; metadata retained; source 6d531185994d |
| `content/v2/so/ca.json` | 14518 | `8840616bebc1be8ac7652130be89ce376530e170a9c8d73e1d1f8c56ed19412b` | Repo-authored gameplay/procedural JSON; metadata retained; source 6d531185994d |
| `content/v2/so/chuyen_cu.json` | 116351 | `ae1bc2ce0143a3b64d6eaa15f9b50b2131824361e1540c52012f8473a14eed82` | Repo-authored gameplay/procedural JSON; metadata retained; source ec0a94493538 |
| `content/v2/so/cong_trinh.json` | 58062 | `d3a94bee5271f0b269fd9f3341028e22c691f3a733063422541c337de631db40` | Repo-authored gameplay/procedural JSON; metadata retained; source ec0a94493538 |
| `content/v2/so/dieu.json` | 14026 | `3a913c9f6bc5cddf728d5b15105cb1e194791fc668800afceca3efe5e92369d2` | Repo-authored gameplay/procedural JSON; metadata retained; source 14f5d51383bf |
| `content/v2/so/do_hiem.json` | 30654 | `bdd16f7c8e807cc6f1047ae49204e156781a5c7c704404e3925d0ac216f271b3` | Repo-authored gameplay/procedural JSON; metadata retained; source 6d531185994d |
| `content/v2/story/ch0_bep_que.json` | 21674 | `e73f7d97ac3c8085d79f82ea9f4521da652acc34a1aac0ee87839e5b54bc7ea0` | Repo-authored gameplay/procedural JSON; metadata retained; source eed262e80603 |
| `content/v2/story/ch0_dan_chai.json` | 21584 | `359b669c57338ce07fa72872bc9571197b292ee5595b90f1b500da922c00eefc` | Repo-authored gameplay/procedural JSON; metadata retained; source eed262e80603 |
| `content/v2/story/ch0_sinh_vien.json` | 21620 | `7303aa793c7d87849b4ffa8299281d6d8e1b845e82522652d4a14c0859024a99` | Repo-authored gameplay/procedural JSON; metadata retained; source eed262e80603 |
| `content/v2/story/ch0_tai_xe.json` | 21674 | `e83c72f47f81c8b9deb3b2dc725df9eec48b847320c595d963ded01e4bd39830` | Repo-authored gameplay/procedural JSON; metadata retained; source eed262e80603 |
| `content/v2/story/ch0_tho_cang.json` | 21694 | `bb44693cc07155e1a6c0adf4ada39eb57c66fad8a9e04932f6e70c7ac4cde890` | Repo-authored gameplay/procedural JSON; metadata retained; source eed262e80603 |
| `content/v2/story/ch0_van_phong.json` | 21497 | `cbe589bce0dc21c37d899c81ca423e2dd5bdd7d6670c7ee8d17351951b13cfd7` | Repo-authored gameplay/procedural JSON; metadata retained; source eed262e80603 |
| `content/v2/story/ch1.json` | 58472 | `0eb2fbaabf71d5cac656bd1953e78f1a7bd5c46ad2df880039fb5ac30ceadffa` | Repo-authored gameplay/procedural JSON; metadata retained; source eed262e80603 |
| `content/v2/story/ch2.json` | 63374 | `648c2e0e82aa774344bf5b120cdec414a174f27b1f38d725b65afa62a5da83f9` | Repo-authored gameplay/procedural JSON; metadata retained; source eed262e80603 |
| `content/v2/story/ch3.json` | 63293 | `b8ba024dc136359966fe418ed27ae0df52a544b07ca6cb3d97e4b48ba7560987` | Repo-authored gameplay/procedural JSON; metadata retained; source eed262e80603 |
| `content/v2/story/ch4.json` | 63740 | `b00f8c10e45054eec1e66c5bf561317de33336bbcdca1691e82966d2646cd2e9` | Repo-authored gameplay/procedural JSON; metadata retained; source eed262e80603 |
| `content/v2/story/ch5.json` | 64981 | `30a9ee689df9276ae04d9608463b717d15ed651c0305a0ffdf12cd4b8fa0e20b` | Repo-authored gameplay/procedural JSON; metadata retained; source eed262e80603 |
| `content/v2/story/ch6.json` | 70444 | `86e532df093bbfc1edc6fa3b2038a3b049b81c038a51679bfb6780f8883d358b` | Repo-authored gameplay/procedural JSON; metadata retained; source eed262e80603 |
| `content/v2/story/unlock_copy.json` | 3996 | `84669e45d4716aee93f3e88974a5effd265368d4ea565e066c8fa7dbe8ef1ef3` | Repo-authored gameplay/procedural JSON; metadata retained; source 6ba45439ff08 |
| `content/v2/tasks/viec_pho_K1.json` | 20453 | `5fa4ab825ef7ac02bd1937f79bdd850d1a2a40d69aeaf6e5f47adbfbfc35d64d` | Repo-authored gameplay/procedural JSON; metadata retained; source 3f7b9bf540f4 |
| `content/v2/tasks/viec_pho_K2.json` | 20441 | `843bd8526265df556337d684cdb20950c951b5e8428e44fcd163a9dcc9ef5900` | Repo-authored gameplay/procedural JSON; metadata retained; source b9e8e1de869b |
| `content/v2/tasks/viec_pho_K3.json` | 20184 | `3f37fe30bf85f85727d08b69c2bed6e1a36b4fab0996a7444d99b6ad2641003c` | Repo-authored gameplay/procedural JSON; metadata retained; source e3a8d517ab7c |
| `content/v2/tasks/viec_pho_K4.json` | 20319 | `175ea9291db6ac422de1b1403a6e8c6223c68df70f3a1d2c403a80ae221ba34a` | Repo-authored gameplay/procedural JSON; metadata retained; source aeb48846c6e6 |
| `content/v2/tasks/viec_pho_K5.json` | 17414 | `be93b6fe2e3b4e4094d85762902d2c75a8f34d1432e018ef2c4f64985831b067` | Repo-authored gameplay/procedural JSON; metadata retained; source 56c5085c4780 |
| `content/v2/tasks/viec_pho_K6.json` | 17835 | `c32aa27fb018c7a387dc64e25b50607b2cdaaceeba8f24ec7804f3d9149b0af1` | Repo-authored gameplay/procedural JSON; metadata retained; source 2967ba652c45 |
| `content/v2/tasks/viec_pho_K7.json` | 17677 | `8c43bda85fe3a27950cbac5e98a6e714bb85c40f1b591e656d9733a78317bf57` | Repo-authored gameplay/procedural JSON; metadata retained; source b6e831f8bead |
| `content/v2/tasks/viec_pho_K8.json` | 17971 | `ad61dcf26c955d00862a6d2af688d79e40b768fd6bf5c5745412f5d1fecec199` | Repo-authored gameplay/procedural JSON; metadata retained; source f2237bc4ac0e |
| `content/v2/world_v2.json` | 1217 | `f8f497dbfc18a77a26249c08553e94ce9070b53645931f50c1df403446d6f1ab` | Repo-authored gameplay/procedural JSON; metadata retained; source 0d8b5caf8f81 |
| `lib/jsm/libs/basis/basis_transcoder.wasm` | 527333 | `6cf17dc889352c42e9acf8897107978d127005fe3386c36a0e3845e27967630a` | Basis Universal Apache-2.0; LICENSE shipped; source da2f13c5ea70 |
| `lib/jsm/libs/basis/LICENSE` | 12147 | `12bd8690f5d6a7b09db7b8a350f47d1e1a2caedcb3c43884587c46c4a3dbfada` | Basis Universal Apache-2.0; LICENSE shipped; source da2f13c5ea70 |
| `content/gfx/street_kit.json` | 84906 | `cd5197b6507ad2d82d4c01e5f180f60ac04a2f2b6a897aeb5e04509a1bc9e89d` | Repo-authored gameplay/procedural JSON; metadata retained; source 68ac9b27a8dc |

Full per-file scan and metadata: [new_file_scan.json](/Users/macstudio/hp-world-work/jobs-out/CZP2F/new_file_scan.json) and [provenance.json](/Users/macstudio/hp-world-work/jobs-out/CZP2F/provenance.json). No assets/ASSETS_SHA or tools/v2 overlay edits were made.

## Decisions per observed edge

315 decision rows; deduplicated by (from,to). Includes all 151 BASE missing-edge pairs plus catalog closure, the two subsequently discovered prose paths, and the legal notice row. False in the entry column is retained for the raw checkRefs result unless an explicit public phone registry route is proved. Shared targets are authorized by their reached caller. Detailed evidence and original observations are in [decisions.json](/Users/macstudio/hp-world-work/jobs-out/CZP2F/decisions.json).

| From | To | Reached from entry | Decision | Evidence |
|---|---|---|---|---|
| `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/civic.json` | no | exclude | js/gfx/kits/ao_sample_data.js → content/gfx/kits/civic.json không có trong bản dựng |
| `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/collective_old.json` | no | exclude | js/gfx/kits/ao_sample_data.js → content/gfx/kits/collective_old.json không có trong bản dựng |
| `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/f10_suburban.json` | no | exclude | js/gfx/kits/ao_sample_data.js → content/gfx/kits/f10_suburban.json không có trong bản dựng |
| `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/f11_estate.json` | no | exclude | js/gfx/kits/ao_sample_data.js → content/gfx/kits/f11_estate.json không có trong bản dựng |
| `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/f12_roadside.json` | no | exclude | js/gfx/kits/ao_sample_data.js → content/gfx/kits/f12_roadside.json không có trong bản dựng |
| `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/fr_shop.json` | no | exclude | js/gfx/kits/ao_sample_data.js → content/gfx/kits/fr_shop.json không có trong bản dựng |
| `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/fr_villa.json` | no | exclude | js/gfx/kits/ao_sample_data.js → content/gfx/kits/fr_villa.json không có trong bản dựng |
| `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/highrise_new.json` | no | exclude | js/gfx/kits/ao_sample_data.js → content/gfx/kits/highrise_new.json không có trong bản dựng |
| `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/index.json` | no | exclude | js/gfx/kits/ao_sample_data.js → content/gfx/kits/index.json không có trong bản dựng |
| `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/market.json` | no | exclude | js/gfx/kits/ao_sample_data.js → content/gfx/kits/market.json không có trong bản dựng |
| `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/port_warehouse.json` | no | exclude | js/gfx/kits/ao_sample_data.js → content/gfx/kits/port_warehouse.json không có trong bản dựng |
| `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/temple.json` | no | exclude | js/gfx/kits/ao_sample_data.js → content/gfx/kits/temple.json không có trong bản dựng |
| `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/tube_90s.json` | no | exclude | js/gfx/kits/ao_sample_data.js → content/gfx/kits/tube_90s.json không có trong bản dựng |
| `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/tube_new.json` | no | exclude | js/gfx/kits/ao_sample_data.js → content/gfx/kits/tube_new.json không có trong bản dựng |
| `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/tube_old.json` | no | exclude | js/gfx/kits/ao_sample_data.js → content/gfx/kits/tube_old.json không có trong bản dựng |
| `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/civic.json` | no | exclude | js/gfx/kits/ao_sample_data.js → content/gfx/kits/variant/civic.json không có trong bản dựng |
| `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/collective_old.json` | no | exclude | js/gfx/kits/ao_sample_data.js → content/gfx/kits/variant/collective_old.json không có trong bản dựng |
| `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/f10_suburban.json` | no | exclude | js/gfx/kits/ao_sample_data.js → content/gfx/kits/variant/f10_suburban.json không có trong bản dựng |
| `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/f11_estate.json` | no | exclude | js/gfx/kits/ao_sample_data.js → content/gfx/kits/variant/f11_estate.json không có trong bản dựng |
| `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/f12_roadside.json` | no | exclude | js/gfx/kits/ao_sample_data.js → content/gfx/kits/variant/f12_roadside.json không có trong bản dựng |
| `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/fr_shop.json` | no | exclude | js/gfx/kits/ao_sample_data.js → content/gfx/kits/variant/fr_shop.json không có trong bản dựng |
| `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/fr_villa.json` | no | exclude | js/gfx/kits/ao_sample_data.js → content/gfx/kits/variant/fr_villa.json không có trong bản dựng |
| `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/highrise_new.json` | no | exclude | js/gfx/kits/ao_sample_data.js → content/gfx/kits/variant/highrise_new.json không có trong bản dựng |
| `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/market.json` | no | exclude | js/gfx/kits/ao_sample_data.js → content/gfx/kits/variant/market.json không có trong bản dựng |
| `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/paints.json` | no | exclude | js/gfx/kits/ao_sample_data.js → content/gfx/kits/variant/paints.json không có trong bản dựng |
| `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/port_warehouse.json` | no | exclude | js/gfx/kits/ao_sample_data.js → content/gfx/kits/variant/port_warehouse.json không có trong bản dựng |
| `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/temple.json` | no | exclude | js/gfx/kits/ao_sample_data.js → content/gfx/kits/variant/temple.json không có trong bản dựng |
| `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/tube_90s.json` | no | exclude | js/gfx/kits/ao_sample_data.js → content/gfx/kits/variant/tube_90s.json không có trong bản dựng |
| `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/tube_new.json` | no | exclude | js/gfx/kits/ao_sample_data.js → content/gfx/kits/variant/tube_new.json không có trong bản dựng |
| `js/gfx/kits/ao_sample_data.js` | `content/gfx/kits/variant/tube_old.json` | no | exclude | js/gfx/kits/ao_sample_data.js → content/gfx/kits/variant/tube_old.json không có trong bản dựng |
| `js/gfx/kits/ao_sample_data.js` | `content/gfx/material_residency.json` | no | exclude | js/gfx/kits/ao_sample_data.js → content/gfx/material_residency.json không có trong bản dựng |
| `js/gfx/kits/ao_sample_data.js` | `content/gfx/materials.json` | no | exclude | js/gfx/kits/ao_sample_data.js → content/gfx/materials.json không có trong bản dựng |
| `js/gfx/kits/ao_sample_data.js` | `content/gfx/shopfront/index.json` | no | exclude | js/gfx/kits/ao_sample_data.js → content/gfx/shopfront/index.json không có trong bản dựng |
| `js/gfx/kits/ao_sample_data.js` | `content/gfx/shopfront/shopfront_plugins.json` | no | exclude | js/gfx/kits/ao_sample_data.js → content/gfx/shopfront/shopfront_plugins.json không có trong bản dựng |
| `js/gfx/kits/ao_sample_data.js` | `content/gfx/shopfront/shopfront_slot.json` | no | exclude | js/gfx/kits/ao_sample_data.js → content/gfx/shopfront/shopfront_slot.json không có trong bản dựng |
| `js/gfx/kits/lod0.js` | `content/gfx/material_residency.json` | yes | include | js/gfx/kits/lod0.js → content/gfx/material_residency.json không có trong bản dựng js/gfx/kits/lod0.js → ../../../content/gfx/material_residency.json (content/gfx/material_residency.json) không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/kits/lod0.js` | `content/gfx/kits/variant/paints.json` | yes | include | js/gfx/kits/lod0.js → content/gfx/kits/variant/paints.json không có trong bản dựng js/gfx/kits/lod0.js → ../../../content/gfx/kits/variant/paints.json (content/gfx/kits/variant/paints.json) không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/kits/lod1.js` | `content/gfx/kits/variant/paints.json` | yes | include | js/gfx/kits/lod1.js → content/gfx/kits/variant/paints.json không có trong bản dựng js/gfx/kits/lod1.js → ../../../content/gfx/kits/variant/paints.json (content/gfx/kits/variant/paints.json) không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/kits/lod2.js` | `content/gfx/kits/variant/paints.json` | yes | include | js/gfx/kits/lod2.js → content/gfx/kits/variant/paints.json không có trong bản dựng js/gfx/kits/lod2.js → ../../../content/gfx/kits/variant/paints.json (content/gfx/kits/variant/paints.json) không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/kits/lod2.js` | `content/gfx/materials.json` | yes | include | js/gfx/kits/lod2.js → content/gfx/materials.json không có trong bản dựng js/gfx/kits/lod2.js → ../../../content/gfx/materials.json (content/gfx/materials.json) không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/kits/night.js` | `content/gfx/kits/collective_old.json` | yes | include | js/gfx/kits/night.js → content/gfx/kits/collective_old.json không có trong bản dựng js/gfx/kits/night.js → ../../../content/gfx/kits/collective_old.json (content/gfx/kits/collective_old.json) không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/kits/night.js` | `content/gfx/kits/highrise_new.json` | yes | include | js/gfx/kits/night.js → content/gfx/kits/highrise_new.json không có trong bản dựng js/gfx/kits/night.js → ../../../content/gfx/kits/highrise_new.json (content/gfx/kits/highrise_new.json) không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/kits/night.js` | `content/gfx/kits/f10_suburban.json` | yes | include | js/gfx/kits/night.js → content/gfx/kits/f10_suburban.json không có trong bản dựng js/gfx/kits/night.js → ../../../content/gfx/kits/f10_suburban.json (content/gfx/kits/f10_suburban.json) không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/kits/night.js` | `content/gfx/kits/f11_estate.json` | yes | include | js/gfx/kits/night.js → content/gfx/kits/f11_estate.json không có trong bản dựng js/gfx/kits/night.js → ../../../content/gfx/kits/f11_estate.json (content/gfx/kits/f11_estate.json) không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/kits/night.js` | `content/gfx/shopfront/shopfront_plugins.json` | yes | include | js/gfx/kits/night.js → content/gfx/shopfront/shopfront_plugins.json không có trong bản dựng js/gfx/kits/night.js → ../../../content/gfx/shopfront/shopfront_plugins.json (content/gfx/shopfront/shopfront_plugins.json) không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/kits/runtime.js` | `content/gfx/kits/index.json` | yes | include | js/gfx/kits/runtime.js → content/gfx/kits/index.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/kits/runtime.js` | `content/gfx/materials.json` | yes | include | js/gfx/kits/runtime.js → content/gfx/materials.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/kits/runtime.js` | `content/gfx/material_residency.json` | yes | include | js/gfx/kits/runtime.js → content/gfx/material_residency.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/kits/runtime.js` | `content/gfx/shopfront/index.json` | yes | include | js/gfx/kits/runtime.js → content/gfx/shopfront/index.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/kits/runtime.js` | `content/gfx/type_rules.json` | yes | include | js/gfx/kits/runtime.js → content/gfx/type_rules.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/kits/runtime.js` | `content/gfx/kits/variant/paints.json` | yes | include | js/gfx/kits/runtime.js → content/gfx/kits/variant/paints.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/kits/shopfront.js` | `content/gfx/shopfront/shopfront_slot.json` | yes | include | js/gfx/kits/shopfront.js → content/gfx/shopfront/shopfront_slot.json không có trong bản dựng js/gfx/kits/shopfront.js → ../../../content/gfx/shopfront/shopfront_slot.json (content/gfx/shopfront/shopfront_slot.json) không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/kits/shopfront.js` | `content/gfx/shopfront/shopfront_plugins.json` | yes | include | js/gfx/kits/shopfront.js → content/gfx/shopfront/shopfront_plugins.json không có trong bản dựng js/gfx/kits/shopfront.js → ../../../content/gfx/shopfront/shopfront_plugins.json (content/gfx/shopfront/shopfront_plugins.json) không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/kits/types.js` | `content/gfx/type_rules.json` | no | include-shared-target | js/gfx/kits/types.js → content/gfx/type_rules.json không có trong bản dựng The same target is required directly by reached js/gfx/kits/runtime.js and js/gfx/street_qa/plans.js; no private payload is admitted for this unreached importer. OWNER_DECISION 13/11 00:41. |
| `js/gfx/materials/shared.js` | `content/gfx/materials.json` | yes | include | js/gfx/materials/shared.js → content/gfx/materials.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/materials/shared.js` | `content/gfx/material_residency.json` | yes | include | js/gfx/materials/shared.js → content/gfx/material_residency.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/materials/shared.js` | `content/gfx/lm_materials.json` | yes | include | js/gfx/materials/shared.js → content/gfx/lm_materials.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/materials/shared.js` | `content/gfx/textures.json` | yes | include | js/gfx/materials/shared.js → content/gfx/textures.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/street_qa/plans.js` | `content/gfx/kits/civic.json` | yes | include | js/gfx/street_qa/plans.js → content/gfx/kits/civic.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/street_qa/plans.js` | `content/gfx/kits/collective_old.json` | yes | include | js/gfx/street_qa/plans.js → content/gfx/kits/collective_old.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/street_qa/plans.js` | `content/gfx/kits/f10_suburban.json` | yes | include | js/gfx/street_qa/plans.js → content/gfx/kits/f10_suburban.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/street_qa/plans.js` | `content/gfx/kits/f11_estate.json` | yes | include | js/gfx/street_qa/plans.js → content/gfx/kits/f11_estate.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/street_qa/plans.js` | `content/gfx/kits/f12_roadside.json` | yes | include | js/gfx/street_qa/plans.js → content/gfx/kits/f12_roadside.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/street_qa/plans.js` | `content/gfx/kits/fr_shop.json` | yes | include | js/gfx/street_qa/plans.js → content/gfx/kits/fr_shop.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/street_qa/plans.js` | `content/gfx/kits/fr_villa.json` | yes | include | js/gfx/street_qa/plans.js → content/gfx/kits/fr_villa.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/street_qa/plans.js` | `content/gfx/kits/highrise_new.json` | yes | include | js/gfx/street_qa/plans.js → content/gfx/kits/highrise_new.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/street_qa/plans.js` | `content/gfx/kits/index.json` | yes | include | js/gfx/street_qa/plans.js → content/gfx/kits/index.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/street_qa/plans.js` | `content/gfx/kits/market.json` | yes | include | js/gfx/street_qa/plans.js → content/gfx/kits/market.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/street_qa/plans.js` | `content/gfx/kits/port_warehouse.json` | yes | include | js/gfx/street_qa/plans.js → content/gfx/kits/port_warehouse.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/street_qa/plans.js` | `content/gfx/kits/temple.json` | yes | include | js/gfx/street_qa/plans.js → content/gfx/kits/temple.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/street_qa/plans.js` | `content/gfx/kits/tube_90s.json` | yes | include | js/gfx/street_qa/plans.js → content/gfx/kits/tube_90s.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/street_qa/plans.js` | `content/gfx/kits/tube_new.json` | yes | include | js/gfx/street_qa/plans.js → content/gfx/kits/tube_new.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/street_qa/plans.js` | `content/gfx/kits/tube_old.json` | yes | include | js/gfx/street_qa/plans.js → content/gfx/kits/tube_old.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/street_qa/plans.js` | `content/gfx/kits/variant/civic.json` | yes | include | js/gfx/street_qa/plans.js → content/gfx/kits/variant/civic.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/street_qa/plans.js` | `content/gfx/kits/variant/collective_old.json` | yes | include | js/gfx/street_qa/plans.js → content/gfx/kits/variant/collective_old.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/street_qa/plans.js` | `content/gfx/kits/variant/f10_suburban.json` | yes | include | js/gfx/street_qa/plans.js → content/gfx/kits/variant/f10_suburban.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/street_qa/plans.js` | `content/gfx/kits/variant/f11_estate.json` | yes | include | js/gfx/street_qa/plans.js → content/gfx/kits/variant/f11_estate.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/street_qa/plans.js` | `content/gfx/kits/variant/f12_roadside.json` | yes | include | js/gfx/street_qa/plans.js → content/gfx/kits/variant/f12_roadside.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/street_qa/plans.js` | `content/gfx/kits/variant/fr_shop.json` | yes | include | js/gfx/street_qa/plans.js → content/gfx/kits/variant/fr_shop.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/street_qa/plans.js` | `content/gfx/kits/variant/fr_villa.json` | yes | include | js/gfx/street_qa/plans.js → content/gfx/kits/variant/fr_villa.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/street_qa/plans.js` | `content/gfx/kits/variant/highrise_new.json` | yes | include | js/gfx/street_qa/plans.js → content/gfx/kits/variant/highrise_new.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/street_qa/plans.js` | `content/gfx/kits/variant/market.json` | yes | include | js/gfx/street_qa/plans.js → content/gfx/kits/variant/market.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/street_qa/plans.js` | `content/gfx/kits/variant/paints.json` | yes | include | js/gfx/street_qa/plans.js → content/gfx/kits/variant/paints.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/street_qa/plans.js` | `content/gfx/kits/variant/port_warehouse.json` | yes | include | js/gfx/street_qa/plans.js → content/gfx/kits/variant/port_warehouse.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/street_qa/plans.js` | `content/gfx/kits/variant/temple.json` | yes | include | js/gfx/street_qa/plans.js → content/gfx/kits/variant/temple.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/street_qa/plans.js` | `content/gfx/kits/variant/tube_90s.json` | yes | include | js/gfx/street_qa/plans.js → content/gfx/kits/variant/tube_90s.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/street_qa/plans.js` | `content/gfx/kits/variant/tube_new.json` | yes | include | js/gfx/street_qa/plans.js → content/gfx/kits/variant/tube_new.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/street_qa/plans.js` | `content/gfx/kits/variant/tube_old.json` | yes | include | js/gfx/street_qa/plans.js → content/gfx/kits/variant/tube_old.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/street_qa/plans.js` | `content/gfx/lm_materials.json` | yes | include | js/gfx/street_qa/plans.js → content/gfx/lm_materials.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/street_qa/plans.js` | `content/gfx/look.json` | yes | include | js/gfx/street_qa/plans.js → content/gfx/look.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/street_qa/plans.js` | `content/gfx/material_residency.json` | yes | include | js/gfx/street_qa/plans.js → content/gfx/material_residency.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/street_qa/plans.js` | `content/gfx/materials.json` | yes | include | js/gfx/street_qa/plans.js → content/gfx/materials.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/street_qa/plans.js` | `content/gfx/shopfront/index.json` | yes | include | js/gfx/street_qa/plans.js → content/gfx/shopfront/index.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/street_qa/plans.js` | `content/gfx/shopfront/shopfront_plugins.json` | yes | include | js/gfx/street_qa/plans.js → content/gfx/shopfront/shopfront_plugins.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/street_qa/plans.js` | `content/gfx/shopfront/shopfront_slot.json` | yes | include | js/gfx/street_qa/plans.js → content/gfx/shopfront/shopfront_slot.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/street_qa/plans.js` | `content/gfx/textures.json` | yes | include | js/gfx/street_qa/plans.js → content/gfx/textures.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/street_qa/plans.js` | `content/gfx/type_rules.json` | yes | include | js/gfx/street_qa/plans.js → content/gfx/type_rules.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/gfx/xb4_install.js` | `content/gfx/materials.json` | yes | include | js/gfx/xb4_install.js → content/gfx/materials.json không có trong bản dựng js/gfx/xb4_install.js → ../../content/gfx/materials.json (content/gfx/materials.json) không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/interior/special/index.js` | `content/v2/shops.json` | yes | include | js/interior/special/index.js → content/v2/shops.json không có trong bản dựng js/interior/special/index.js → ../../../content/v2/shops.json (content/v2/shops.json) không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/interior/special/index.js` | `content/v2/events.json` | yes | include | js/interior/special/index.js → content/v2/events.json không có trong bản dựng js/interior/special/index.js → ../../../content/v2/events.json (content/v2/events.json) không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/jobs4/food/hud.js` | `assets/v2/food/food-glyphs.svg` | yes | include | js/jobs4/food/hud.js → assets/v2/food/food-glyphs.svg không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/npc80/index.js` | `content/v2/npc_index.json` | yes | include | js/npc80/index.js → content/v2/npc_index.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/npc80/index.js` | `content/v2/npc80/anchors.json` | yes | include | js/npc80/index.js → content/v2/npc80/anchors.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/npc80/index.js` | `content/v2/npc80/paths.json` | yes | include | js/npc80/index.js → content/v2/npc80/paths.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/npc80/index.js` | `content/v2/events.json` | yes | include | js/npc80/index.js → content/v2/events.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/npc80/index.js` | `content/v2/world_v2.json` | yes | include | js/npc80/index.js → content/v2/world_v2.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/npc80/npcm_bridge.js` | `content/v2/npcm/bodies.json` | yes | include | js/npc80/npcm_bridge.js → content/v2/npcm/bodies.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/npc80/npcm_bridge.js` | `content/v2/npcm/assets.json` | yes | owner-allowlist | js/npc80/npcm_bridge.js → content/v2/npcm/assets.json không có trong bản dựng |
| `js/phone/rep.js` | `content/v2/places.json` | yes | include | js/phone/rep.js → content/v2/places.json không có trong bản dựng js/phone/rep.js → ../../content/v2/places.json (content/v2/places.json) không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/shared/v2/jobs/service/design.js` | `assets/v2/d2-icons.svg` | yes | include | js/shared/v2/jobs/service/design.js → assets/v2/d2-icons.svg không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/shared/v2/jobs/service/design.js` | `assets/v2/d5/fish/fish-river_05-256.png` | yes | include | js/shared/v2/jobs/service/design.js → assets/v2/d5/fish/fish-river_05-256.png không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/shared/v2/jobs/service/design.js` | `assets/v2/d5/fish/fish-river_06-256.png` | yes | include | js/shared/v2/jobs/service/design.js → assets/v2/d5/fish/fish-river_06-256.png không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/shared/v2/jobs/service/design.js` | `assets/v2/d5/fish/fish-river_07-256.png` | yes | include | js/shared/v2/jobs/service/design.js → assets/v2/d5/fish/fish-river_07-256.png không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/shared/v2/jobs/service/design.js` | `assets/v2/d5/fish/fish-river_08-256.png` | yes | include | js/shared/v2/jobs/service/design.js → assets/v2/d5/fish/fish-river_08-256.png không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/shared/v2/jobs/service/design.js` | `assets/v2/d5/fish/fish-river_09-256.png` | yes | include | js/shared/v2/jobs/service/design.js → assets/v2/d5/fish/fish-river_09-256.png không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/shared/v2/jobs/service/design.js` | `assets/v2/d5/fish/fish-river_10-256.png` | yes | include | js/shared/v2/jobs/service/design.js → assets/v2/d5/fish/fish-river_10-256.png không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/shared/v2/jobs/service/design.js` | `assets/v2/d5/fish/fish-river_11-256.png` | yes | include | js/shared/v2/jobs/service/design.js → assets/v2/d5/fish/fish-river_11-256.png không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/shared/v2/jobs/service/design.js` | `assets/v2/d5/fish/fish-river_12-256.png` | yes | include | js/shared/v2/jobs/service/design.js → assets/v2/d5/fish/fish-river_12-256.png không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/shared/v2/jobs/service/design.js` | `assets/v2/d5/fish/fish-river_13-256.png` | yes | include | js/shared/v2/jobs/service/design.js → assets/v2/d5/fish/fish-river_13-256.png không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/shared/v2/jobs/service/design.js` | `assets/v2/d5/fish/fish-river_14-256.png` | yes | include | js/shared/v2/jobs/service/design.js → assets/v2/d5/fish/fish-river_14-256.png không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/shared/v2/jobs/service/design.js` | `assets/v2/d5/fish/fish-river_15-256.png` | yes | include | js/shared/v2/jobs/service/design.js → assets/v2/d5/fish/fish-river_15-256.png không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/shared/v2/jobs/service/design.js` | `assets/v2/d5/fish/fish-river_16-256.png` | yes | include | js/shared/v2/jobs/service/design.js → assets/v2/d5/fish/fish-river_16-256.png không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/ui/v2kit.js` | `assets/v2/D1/icons.svg` | yes | include | js/ui/v2kit.js → assets/v2/D1/icons.svg không có trong bản dựng js/ui/v2kit.js → ../../assets/v2/D1/icons.svg (assets/v2/D1/icons.svg) không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/v2/integration/jobs.js` | `content/v2/so/am_thuc.json` | yes | include | js/v2/integration/jobs.js → content/v2/so/am_thuc.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/v2/integration/ports.js` | `content/v2/shop_world.json` | yes | include | js/v2/integration/ports.js → content/v2/shop_world.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/v2/integration/ports.js` | `content/v2/npc_index.json` | yes | include | js/v2/integration/ports.js → content/v2/npc_index.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/v2/integration/ports.js` | `content/v2/npc80/anchors.json` | yes | include | js/v2/integration/ports.js → content/v2/npc80/anchors.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/v2/integration/ports.js` | `content/v2/npc80/paths.json` | yes | include | js/v2/integration/ports.js → content/v2/npc80/paths.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/v2/integration/ports.js` | `assets/v2/d2-icons.json` | yes | include | js/v2/integration/ports.js → assets/v2/d2-icons.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/v2/needs_hud.js` | `assets/v2/d2-icons.svg` | yes | include | js/v2/needs_hud.js → assets/v2/d2-icons.svg không có trong bản dựng js/v2/needs_hud.js → ../../assets/v2/d2-icons.svg (assets/v2/d2-icons.svg) không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/v2/npc_meet.js` | `content/v2/npc80/anchors.json` | yes | include | js/v2/npc_meet.js → content/v2/npc80/anchors.json không có trong bản dựng Public phone registry: reached js/phone/apps.js:128,137 imports app.module; js/phone/v2_apps.js:7,11 names js/phone/so.js and npc_contacts.js, which import this module. OWNER_DECISION 13/11 00:41. |
| `js/v2/npc_meet.js` | `content/v2/npc80/paths.json` | yes | include | js/v2/npc_meet.js → content/v2/npc80/paths.json không có trong bản dựng Public phone registry: reached js/phone/apps.js:128,137 imports app.module; js/phone/v2_apps.js:7,11 names js/phone/so.js and npc_contacts.js, which import this module. OWNER_DECISION 13/11 00:41. |
| `js/v2/shop_cart_data.js` | `content/v2/shops.json` | no | exclude | js/v2/shop_cart_data.js → content/v2/shops.json không có trong bản dựng CZP2: OWNER_DECISION 13/11 00:41 — legacy cart-look data is absent from the index.html/privacy.html import/Worker/URL closure; incoming imports are only from unreached shop_cart_meshes.js and shop_cart_materials.js. See docs/CZP2_REPORT.md. |
| `js/v2/shop_cart_data.js` | `content/gfx/street_kit.json` | no | exclude | js/v2/shop_cart_data.js → content/gfx/street_kit.json không có trong bản dựng CZP2: OWNER_DECISION 13/11 00:41 — legacy cart-look data is absent from the index.html/privacy.html import/Worker/URL closure; incoming imports are only from unreached shop_cart_meshes.js and shop_cart_materials.js. See docs/CZP2_REPORT.md. |
| `js/v2/so_http.js` | `content/v2/so_index.json` | yes | include | js/v2/so_http.js → content/v2/so_index.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/v2/so_view.js` | `assets/v2/d2-icons.svg` | yes | include | js/v2/so_view.js → assets/v2/d2-icons.svg không có trong bản dựng Public phone registry: reached js/phone/apps.js:128,137 imports app.module; js/phone/v2_apps.js:7,11 names js/phone/so.js and npc_contacts.js, which import this module. OWNER_DECISION 13/11 00:41. |
| `js/v2/solo/index.js` | `content/v2/economy.json` | yes | include | js/v2/solo/index.js → content/v2/economy.json không có trong bản dựng js/v2/solo/index.js → ../../../content/v2/economy.json (content/v2/economy.json) không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/v2/solo/kite_feats.js` | `content/v2/collectibles/kite_rewards.json` | yes | include | js/v2/solo/kite_feats.js → content/v2/collectibles/kite_rewards.json không có trong bản dựng js/v2/solo/kite_feats.js → ../../../content/v2/collectibles/kite_rewards.json (content/v2/collectibles/kite_rewards.json) không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/v2/solo/world.js` | `content/v2/npc_vendors.json` | yes | include | js/v2/solo/world.js → content/v2/npc_vendors.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/v2/solo/world.js` | `content/v2/npc_index.json` | yes | include | js/v2/solo/world.js → content/v2/npc_index.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/v2/solo/world.js` | `content/v2/npc80/anchors.json` | yes | include | js/v2/solo/world.js → content/v2/npc80/anchors.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/v2/solo/world.js` | `content/v2/npc80/paths.json` | yes | include | js/v2/solo/world.js → content/v2/npc80/paths.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/v2/story_book.js` | `content/v2/story/unlock_copy.json` | yes | include | js/v2/story_book.js → content/v2/story/unlock_copy.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/v2/story_book.js` | `content/v2/places.json` | yes | include | js/v2/story_book.js → content/v2/places.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/v2/story_content.js` | `content/v2/origin/story_files.json` | yes | include | js/v2/story_content.js → content/v2/origin/story_files.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/v2/vehicle_kit_data.js` | `assets/ferry_bow_eye.svg` | yes | owner-allowlist | js/v2/vehicle_kit_data.js → assets/ferry_bow_eye.svg không có trong bản dựng |
| `js/v2/vehicle_kit_data.js` | `assets/fleet_emblems.svg` | yes | owner-allowlist | js/v2/vehicle_kit_data.js → assets/fleet_emblems.svg không có trong bản dựng |
| `js/v2/vehicle_kit_transit.js` | `assets/v2/d7/ferry_bow_eye.svg` | yes | include | js/v2/vehicle_kit_transit.js → assets/v2/d7/ferry_bow_eye.svg không có trong bản dựng js/v2/vehicle_kit_transit.js → ../../assets/v2/d7/ferry_bow_eye.svg (assets/v2/d7/ferry_bow_eye.svg) không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/v2/world.js` | `assets/v2/d2-icons.svg` | yes | include | js/v2/world.js → assets/v2/d2-icons.svg không có trong bản dựng js/v2/world.js → ../../assets/v2/d2-icons.svg (assets/v2/d2-icons.svg) không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `js/v2/world.js` | `assets/v2/d2-icons.json` | yes | include | js/v2/world.js → assets/v2/d2-icons.json không có trong bản dựng js/v2/world.js → ../../assets/v2/d2-icons.json (assets/v2/d2-icons.json) không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `lib/jsm/loaders/KTX2Loader.js` | `lib/jsm/libs/basis/basis_transcoder.wasm` | yes | include | lib/jsm/loaders/KTX2Loader.js → ../libs/basis/basis_transcoder.wasm (lib/jsm/libs/basis/basis_transcoder.wasm) không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/gfx/material_residency.json` | `content/gfx/cell_mix.json` | yes | include | content/gfx/material_residency.json → content/gfx/cell_mix.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/gfx/materials.json` | `content/gfx/material_repairs.json` | yes | include | content/gfx/materials.json → content/gfx/material_repairs.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/gfx/look.json` | `content/gfx/design_src/XD6/data/xd6_look.json` | yes | include | content/gfx/look.json → content/gfx/design_src/XD6/data/xd6_look.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/gfx/look.json` | `content/gfx/veg/seasons.json` | yes | include | content/gfx/look.json → content/gfx/veg/seasons.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/gfx/look.json` | `content/gfx/veg/species.json` | yes | include | content/gfx/look.json → content/gfx/veg/species.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/gfx/look.json` | `content/gfx/veg/leaf_light.json` | yes | include | content/gfx/look.json → content/gfx/veg/leaf_light.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/gfx/look.json` | `content/gfx/veg/understory.json` | yes | include | content/gfx/look.json → content/gfx/veg/understory.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/gfx/look.json` | `content/gfx/veg/atlas_layout.json` | yes | include | content/gfx/look.json → content/gfx/veg/atlas_layout.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/gfx/look.json` | `content/gfx/surfaces/xd1_ground_water.json` | yes | include | content/gfx/look.json → content/gfx/surfaces/xd1_ground_water.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/gfx/look.json` | `content/gfx/surfaces/xd6_wet.json` | yes | include | content/gfx/look.json → content/gfx/surfaces/xd6_wet.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/gfx/look.json` | `content/gfx/surfaces/xd5_ground.json` | yes | include | content/gfx/look.json → content/gfx/surfaces/xd5_ground.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/gfx/look.json` | `content/gfx/street_rules.json` | yes | include | content/gfx/look.json → content/gfx/street_rules.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/gfx/look.json` | `content/gfx/sign_system.json` | yes | include | content/gfx/look.json → content/gfx/sign_system.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/gfx/look.json` | `content/gfx/design_src/XD1/data/lamps.json` | yes | include | content/gfx/look.json → content/gfx/design_src/XD1/data/lamps.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/gfx/look.json` | `content/gfx/design_src/XD1/data/materials_tokens.json` | yes | include | content/gfx/look.json → content/gfx/design_src/XD1/data/materials_tokens.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n01_linh.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n01_linh.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n02_chi_thao.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n02_chi_thao.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n03_bac_truc.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n03_bac_truc.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n04_chi_mai.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n04_chi_mai.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n05_co_ba.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n05_co_ba.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n06_anh_phuc.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n06_anh_phuc.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n07_bac_toan.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n07_bac_toan.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n08_minh.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n08_minh.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n09_co_nu.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n09_co_nu.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n10_bac_tu.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n10_bac_tu.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n11_bac_nghiem.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n11_bac_nghiem.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n12_chi_hong.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n12_chi_hong.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n13_anh_quang.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n13_anh_quang.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n14_co_dieu.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n14_co_dieu.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n15_ong_son.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n15_ong_son.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n16_hieu.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n16_hieu.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n17_chi_lan.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n17_chi_lan.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n18_chu_tam.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n18_chu_tam.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n19_vy.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n19_vy.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n20_ba_quynh.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n20_ba_quynh.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n21_chi_yen.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n21_chi_yen.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n22_chu_loc.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n22_chu_loc.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n23_co_thoa.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n23_co_thoa.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n24_co_ngan.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n24_co_ngan.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n25_bao.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n25_bao.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n26_di_hanh.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n26_di_hanh.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n27_chu_dung.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n27_chu_dung.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n28_chi_nga.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n28_chi_nga.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n29_ong_mui.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n29_ong_mui.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n30_thu.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n30_thu.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n31_bac_hai.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n31_bac_hai.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n32_anh_cuong.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n32_anh_cuong.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n33_co_hoa.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n33_co_hoa.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n34_tien.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n34_tien.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n35_ba_lieu.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n35_ba_lieu.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n36_chu_phong.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n36_chu_phong.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n37_ong_khai.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n37_ong_khai.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n38_ngoc.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n38_ngoc.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n39_chu_tho.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n39_chu_tho.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n40_ba_nam.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n40_ba_nam.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n41_co_man.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n41_co_man.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n42_anh_hien.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n42_anh_hien.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n43_chi_binh.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n43_chi_binh.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n44_chu_lam.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n44_chu_lam.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n45_anh_dat.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n45_anh_dat.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n46_chi_hue.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n46_chi_hue.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n47_kien.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n47_kien.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n48_co_oanh.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n48_co_oanh.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n49_ong_luan.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n49_ong_luan.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n50_xuan.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n50_xuan.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n51_chu_thang.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n51_chu_thang.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n52_bac_bay.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n52_bac_bay.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n53_anh_manh.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n53_anh_manh.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n54_chi_trang.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n54_chi_trang.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n55_anh_vinh.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n55_anh_vinh.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n56_chi_duyen.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n56_chi_duyen.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n57_tung.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n57_tung.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n58_co_bich.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n58_co_bich.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n59_ong_long.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n59_ong_long.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n60_sang.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n60_sang.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n61_co_kim.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n61_co_kim.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n62_ong_nam_dinh.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n62_ong_nam_dinh.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n63_ha.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n63_ha.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n64_bac_bang.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n64_bac_bang.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n65_my.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n65_my.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n66_anh_quoc.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n66_anh_quoc.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n67_chi_tra.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n67_chi_tra.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n68_hung.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n68_hung.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n69_ba_sen.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n69_ba_sen.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n70_cu_thinh.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n70_cu_thinh.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n71_chi_phuong.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n71_chi_phuong.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n72_hoang.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n72_hoang.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n73_ong_trung.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n73_ong_trung.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n74_hau.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n74_hau.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n75_co_dao.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n75_co_dao.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n76_khang.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n76_khang.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n77_chi_loan.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n77_chi_loan.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n78_tri.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n78_tri.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n79_ong_bon.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n79_ong_bon.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/npc_index.json` | `content/v2/npc/n80_khoa.json` | yes | include | content/v2/npc_index.json → content/v2/npc/n80_khoa.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/so_index.json` | `content/v2/so/cong_trinh.json` | yes | include | content/v2/so_index.json → content/v2/so/cong_trinh.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/so_index.json` | `content/v2/so/chuyen_cu.json` | yes | include | content/v2/so_index.json → content/v2/so/chuyen_cu.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/so_index.json` | `content/v2/so/ca.json` | yes | include | content/v2/so_index.json → content/v2/so/ca.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/so_index.json` | `content/v2/so/dieu.json` | yes | include | content/v2/so_index.json → content/v2/so/dieu.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/so_index.json` | `content/v2/so/do_hiem.json` | yes | include | content/v2/so_index.json → content/v2/so/do_hiem.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/story/ch0_sinh_vien.json` | yes | include | content/v2/origin/story_files.json → content/v2/story/ch0_sinh_vien.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/story/ch0_dan_chai.json` | yes | include | content/v2/origin/story_files.json → content/v2/story/ch0_dan_chai.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/story/ch0_van_phong.json` | yes | include | content/v2/origin/story_files.json → content/v2/story/ch0_van_phong.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/story/ch0_tho_cang.json` | yes | include | content/v2/origin/story_files.json → content/v2/story/ch0_tho_cang.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/story/ch0_bep_que.json` | yes | include | content/v2/origin/story_files.json → content/v2/story/ch0_bep_que.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/story/ch0_tai_xe.json` | yes | include | content/v2/origin/story_files.json → content/v2/story/ch0_tai_xe.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/story/ch1.json` | yes | include | content/v2/origin/story_files.json → content/v2/story/ch1.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/story/ch2.json` | yes | include | content/v2/origin/story_files.json → content/v2/story/ch2.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/story/ch3.json` | yes | include | content/v2/origin/story_files.json → content/v2/story/ch3.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/story/ch4.json` | yes | include | content/v2/origin/story_files.json → content/v2/story/ch4.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/story/ch5.json` | yes | include | content/v2/origin/story_files.json → content/v2/story/ch5.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/story/ch6.json` | yes | include | content/v2/origin/story_files.json → content/v2/story/ch6.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n02_chi_thao.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n02_chi_thao.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n04_chi_mai.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n04_chi_mai.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n05_co_ba.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n05_co_ba.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n07_bac_toan.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n07_bac_toan.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n10_bac_tu.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n10_bac_tu.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n11_bac_nghiem.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n11_bac_nghiem.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n15_ong_son.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n15_ong_son.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n16_hieu.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n16_hieu.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n19_vy.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n19_vy.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n20_ba_quynh.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n20_ba_quynh.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n21_chi_yen.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n21_chi_yen.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n23_co_thoa.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n23_co_thoa.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n25_bao.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n25_bao.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n29_ong_mui.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n29_ong_mui.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n30_thu.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n30_thu.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n31_bac_hai.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n31_bac_hai.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n33_co_hoa.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n33_co_hoa.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n36_chu_phong.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n36_chu_phong.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n37_ong_khai.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n37_ong_khai.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n38_ngoc.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n38_ngoc.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n45_anh_dat.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n45_anh_dat.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n46_chi_hue.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n46_chi_hue.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n47_kien.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n47_kien.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n49_ong_luan.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n49_ong_luan.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n50_xuan.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n50_xuan.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n52_bac_bay.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n52_bac_bay.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n54_chi_trang.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n54_chi_trang.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n56_chi_duyen.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n56_chi_duyen.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n59_ong_long.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n59_ong_long.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n60_sang.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n60_sang.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n61_co_kim.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n61_co_kim.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n62_ong_nam_dinh.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n62_ong_nam_dinh.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n63_ha.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n63_ha.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n69_ba_sen.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n69_ba_sen.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n70_cu_thinh.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n70_cu_thinh.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n71_chi_phuong.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n71_chi_phuong.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n73_ong_trung.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n73_ong_trung.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n74_hau.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n74_hau.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n79_ong_bon.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n79_ong_bon.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/side/s_n80_khoa.json` | yes | include | content/v2/origin/story_files.json → content/v2/side/s_n80_khoa.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/tasks/viec_pho_K1.json` | yes | include | content/v2/origin/story_files.json → content/v2/tasks/viec_pho_K1.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/tasks/viec_pho_K2.json` | yes | include | content/v2/origin/story_files.json → content/v2/tasks/viec_pho_K2.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/tasks/viec_pho_K3.json` | yes | include | content/v2/origin/story_files.json → content/v2/tasks/viec_pho_K3.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/tasks/viec_pho_K4.json` | yes | include | content/v2/origin/story_files.json → content/v2/tasks/viec_pho_K4.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/tasks/viec_pho_K5.json` | yes | include | content/v2/origin/story_files.json → content/v2/tasks/viec_pho_K5.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/tasks/viec_pho_K6.json` | yes | include | content/v2/origin/story_files.json → content/v2/tasks/viec_pho_K6.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/tasks/viec_pho_K7.json` | yes | include | content/v2/origin/story_files.json → content/v2/tasks/viec_pho_K7.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/v2/origin/story_files.json` | `content/v2/tasks/viec_pho_K8.json` | yes | include | content/v2/origin/story_files.json → content/v2/tasks/viec_pho_K8.json không có trong bản dựng OWNER_DECISION 13/11 00:41. |
| `content/gfx/design_src/XD6/data/xd6_look.json` | `assets/puddle_stencils.svg` | yes | owner-decision-needed-unapproved | New catalog closure surfaces this literal in a prose field; outside the three owner-authorized rows. |
| `content/gfx/design_src/XD6/data/xd6_look.json` | `assets/keyframe_sheet.svg` | yes | owner-decision-needed-unapproved | New catalog closure surfaces this literal in a prose field; outside the three owner-authorized rows. |
| `lib/jsm/libs/basis/basis_transcoder.wasm` | `lib/jsm/libs/basis/LICENSE` | yes | include-license | Required attribution for the newly shipped Apache-2.0 transcoder. OWNER_DECISION 13/11 00:41. |
| `content/gfx/look.json` | `content/gfx/street_kit.json` | yes | include | Confirmed raw catalog dependency when the target was temporarily absent; retained for public hardening independently of the excluded legacy cart module. OWNER_DECISION 13/11 00:41. |

Base-URL decisions are shape-based synthetic witnesses: const/nested new URL bases and setTranscoderPath directory strings are accepted; literal missing child files, missing wasm, escaping/shadowed aliases, and a reached excluded module are still refused. There is no base-URL path allowlist.

## Final manifest rows added by this round

These are the final added include/exclude rows, with their complete why values. Existing rows are preserved; [scope audit](/Users/macstudio/hp-world-work/jobs-out/CZP2F/scope.json) and the pinned-base diff verify that no other manifest key changed. Each include has a matching decision by target; each exclude has its entry-closure proof above.

```json
{
  "include": [
    {
      "glob": "assets/v2/D1/icons.svg",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/ui/v2kit.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "assets/v2/d2-icons.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/v2/integration/ports.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "assets/v2/d2-icons.svg",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/shared/v2/jobs/service/design.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "assets/v2/d5/fish/fish-river_05-256.png",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/shared/v2/jobs/service/design.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "assets/v2/d5/fish/fish-river_06-256.png",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/shared/v2/jobs/service/design.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "assets/v2/d5/fish/fish-river_07-256.png",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/shared/v2/jobs/service/design.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "assets/v2/d5/fish/fish-river_08-256.png",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/shared/v2/jobs/service/design.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "assets/v2/d5/fish/fish-river_09-256.png",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/shared/v2/jobs/service/design.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "assets/v2/d5/fish/fish-river_10-256.png",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/shared/v2/jobs/service/design.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "assets/v2/d5/fish/fish-river_11-256.png",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/shared/v2/jobs/service/design.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "assets/v2/d5/fish/fish-river_12-256.png",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/shared/v2/jobs/service/design.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "assets/v2/d5/fish/fish-river_13-256.png",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/shared/v2/jobs/service/design.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "assets/v2/d5/fish/fish-river_14-256.png",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/shared/v2/jobs/service/design.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "assets/v2/d5/fish/fish-river_15-256.png",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/shared/v2/jobs/service/design.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "assets/v2/d5/fish/fish-river_16-256.png",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/shared/v2/jobs/service/design.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "assets/v2/d7/ferry_bow_eye.svg",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/v2/vehicle_kit_transit.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "assets/v2/food/food-glyphs.svg",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/jobs4/food/hud.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/cell_mix.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/gfx/material_residency.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/design_src/XD1/data/lamps.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/gfx/look.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/design_src/XD1/data/materials_tokens.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/gfx/look.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/design_src/XD6/data/xd6_look.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/gfx/look.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/kits/civic.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/gfx/street_qa/plans.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/kits/collective_old.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/gfx/kits/night.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/kits/f10_suburban.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/gfx/kits/night.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/kits/f11_estate.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/gfx/kits/night.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/kits/f12_roadside.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/gfx/street_qa/plans.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/kits/fr_shop.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/gfx/street_qa/plans.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/kits/fr_villa.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/gfx/street_qa/plans.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/kits/highrise_new.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/gfx/kits/night.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/kits/index.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/gfx/kits/runtime.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/kits/market.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/gfx/street_qa/plans.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/kits/port_warehouse.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/gfx/street_qa/plans.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/kits/temple.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/gfx/street_qa/plans.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/kits/tube_90s.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/gfx/street_qa/plans.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/kits/tube_new.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/gfx/street_qa/plans.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/kits/tube_old.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/gfx/street_qa/plans.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/kits/variant/civic.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/gfx/street_qa/plans.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/kits/variant/collective_old.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/gfx/street_qa/plans.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/kits/variant/f10_suburban.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/gfx/street_qa/plans.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/kits/variant/f11_estate.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/gfx/street_qa/plans.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/kits/variant/f12_roadside.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/gfx/street_qa/plans.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/kits/variant/fr_shop.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/gfx/street_qa/plans.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/kits/variant/fr_villa.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/gfx/street_qa/plans.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/kits/variant/highrise_new.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/gfx/street_qa/plans.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/kits/variant/market.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/gfx/street_qa/plans.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/kits/variant/paints.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/gfx/kits/lod0.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/kits/variant/port_warehouse.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/gfx/street_qa/plans.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/kits/variant/temple.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/gfx/street_qa/plans.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/kits/variant/tube_90s.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/gfx/street_qa/plans.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/kits/variant/tube_new.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/gfx/street_qa/plans.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/kits/variant/tube_old.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/gfx/street_qa/plans.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/lm_materials.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/gfx/materials/shared.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/look.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/gfx/street_qa/plans.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/material_repairs.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/gfx/materials.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/material_residency.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/gfx/kits/lod0.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/materials.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/gfx/kits/lod2.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/shopfront/index.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/gfx/kits/runtime.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/shopfront/shopfront_plugins.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/gfx/kits/night.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/shopfront/shopfront_slot.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/gfx/kits/shopfront.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/sign_system.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/gfx/look.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/street_rules.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/gfx/look.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/surfaces/xd1_ground_water.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/gfx/look.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/surfaces/xd5_ground.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/gfx/look.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/surfaces/xd6_wet.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/gfx/look.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/textures.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/gfx/materials/shared.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/type_rules.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/gfx/kits/runtime.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/veg/atlas_layout.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/gfx/look.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/veg/leaf_light.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/gfx/look.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/veg/seasons.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/gfx/look.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/veg/species.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/gfx/look.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/gfx/veg/understory.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/gfx/look.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/collectibles/kite_rewards.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/v2/solo/kite_feats.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/economy.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/v2/solo/index.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/events.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/interior/special/index.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc_index.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/npc80/index.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc_vendors.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/v2/solo/world.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n01_linh.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n02_chi_thao.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n03_bac_truc.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n04_chi_mai.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n05_co_ba.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n06_anh_phuc.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n07_bac_toan.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n08_minh.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n09_co_nu.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n10_bac_tu.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n11_bac_nghiem.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n12_chi_hong.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n13_anh_quang.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n14_co_dieu.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n15_ong_son.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n16_hieu.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n17_chi_lan.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n18_chu_tam.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n19_vy.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n20_ba_quynh.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n21_chi_yen.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n22_chu_loc.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n23_co_thoa.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n24_co_ngan.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n25_bao.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n26_di_hanh.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n27_chu_dung.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n28_chi_nga.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n29_ong_mui.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n30_thu.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n31_bac_hai.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n32_anh_cuong.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n33_co_hoa.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n34_tien.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n35_ba_lieu.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n36_chu_phong.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n37_ong_khai.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n38_ngoc.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n39_chu_tho.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n40_ba_nam.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n41_co_man.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n42_anh_hien.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n43_chi_binh.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n44_chu_lam.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n45_anh_dat.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n46_chi_hue.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n47_kien.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n48_co_oanh.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n49_ong_luan.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n50_xuan.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n51_chu_thang.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n52_bac_bay.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n53_anh_manh.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n54_chi_trang.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n55_anh_vinh.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n56_chi_duyen.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n57_tung.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n58_co_bich.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n59_ong_long.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n60_sang.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n61_co_kim.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n62_ong_nam_dinh.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n63_ha.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n64_bac_bang.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n65_my.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n66_anh_quoc.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n67_chi_tra.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n68_hung.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n69_ba_sen.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n70_cu_thinh.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n71_chi_phuong.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n72_hoang.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n73_ong_trung.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n74_hau.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n75_co_dao.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n76_khang.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n77_chi_loan.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n78_tri.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n79_ong_bon.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc/n80_khoa.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/npc_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc80/anchors.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/npc80/index.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npc80/paths.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/npc80/index.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/npcm/bodies.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/npc80/npcm_bridge.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/origin/story_files.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/v2/story_content.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/places.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/phone/rep.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/shop_world.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/v2/integration/ports.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/shops.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/interior/special/index.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n02_chi_thao.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n04_chi_mai.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n05_co_ba.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n07_bac_toan.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n10_bac_tu.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n11_bac_nghiem.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n15_ong_son.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n16_hieu.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n19_vy.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n20_ba_quynh.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n21_chi_yen.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n23_co_thoa.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n25_bao.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n29_ong_mui.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n30_thu.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n31_bac_hai.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n33_co_hoa.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n36_chu_phong.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n37_ong_khai.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n38_ngoc.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n45_anh_dat.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n46_chi_hue.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n47_kien.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n49_ong_luan.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n50_xuan.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n52_bac_bay.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n54_chi_trang.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n56_chi_duyen.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n59_ong_long.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n60_sang.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n61_co_kim.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n62_ong_nam_dinh.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n63_ha.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n69_ba_sen.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n70_cu_thinh.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n71_chi_phuong.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n73_ong_trung.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n74_hau.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n79_ong_bon.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/side/s_n80_khoa.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/so_index.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/v2/so_http.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/so/am_thuc.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/v2/integration/jobs.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/so/ca.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/so_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/so/chuyen_cu.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/so_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/so/cong_trinh.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/so_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/so/dieu.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/so_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/so/do_hiem.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/so_index.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/story/ch0_bep_que.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/story/ch0_dan_chai.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/story/ch0_sinh_vien.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/story/ch0_tai_xe.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/story/ch0_tho_cang.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/story/ch0_van_phong.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/story/ch1.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/story/ch2.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/story/ch3.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/story/ch4.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/story/ch5.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/story/ch6.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/story/unlock_copy.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/v2/story_book.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/tasks/viec_pho_K1.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/tasks/viec_pho_K2.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/tasks/viec_pho_K3.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/tasks/viec_pho_K4.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/tasks/viec_pho_K5.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/tasks/viec_pho_K6.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/tasks/viec_pho_K7.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/tasks/viec_pho_K8.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of content/v2/origin/story_files.json; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "content/v2/world_v2.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — finished v2 gameplay + hardening; exact dependency of js/npc80/index.js; repo-authored data/art (see docs/CZP2_REPORT.md)."
    },
    {
      "glob": "lib/jsm/libs/basis/basis_transcoder.wasm",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — hardening; exact wasm dependency of reached lib/jsm/loaders/KTX2Loader.js; vendored Basis Universal, Apache-2.0, lib/jsm/libs/basis/LICENSE."
    },
    {
      "glob": "lib/jsm/libs/basis/LICENSE",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — hardening; Apache-2.0 notice for the vendored Basis Universal transcoder used by reached KTX2Loader; provenance lib/jsm/libs/basis/LICENSE."
    },
    {
      "glob": "content/gfx/street_kit.json",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — hardening; exact catalog dependency of reached content/gfx/look.json; repo-authored procedural street data (see docs/CZP2_REPORT.md)."
    }
  ],
  "exclude": [
    {
      "glob": "js/gfx/kits/ao_sample_data.js",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — AO bake input only; absent from index.html/privacy.html import/Worker/URL closure and from every other js/** source reference; tools/gfx producer owns it. See docs/CZP2_REPORT.md."
    },
    {
      "glob": "js/v2/shop_cart_data.js",
      "why": "CZP2: OWNER_DECISION 13/11 00:41 — legacy cart-look data is absent from the index.html/privacy.html import/Worker/URL closure; incoming imports are only from unreached shop_cart_meshes.js and shop_cart_materials.js. See docs/CZP2_REPORT.md."
    }
  ]
}
```

## Incidental

None. No census, registry, snapshot or assertion fixture outside WRITE_SET was edited.

## CZP2 (2026-11-13)

Append-ready KNOWLEDGE lesson (KNOWLEDGE.md remains read-only): probe the pinned current release tree, not a stale branch ref; deduplicate decisions by caller and target, retain exact includes and each owner decision, and close catalog dependencies after module dependencies. Entry reachability needs explicit registry routes as well as literal imports. A URL directory is a base only with a proven consumer, and accepting it must retain child-file refusal. Keep guarded/data-note owner rows explicit; newly exposed provenance/design prose is not automatically authorized by an older three-row allowance. Use a residual subset ratchet instead of freezing historical source-context counts. A FULL selector decision must use the host’s per-file fallback when the full suite is forbidden.

## Self review and final decision

[self_review.md](/Users/macstudio/hp-world-work/jobs-out/CZP2F/self_review.md) maps TASK 1-4 and A0-A6 to commands and evidence. Required FAIL gates remain TASK 2/4 and A1/A2/A3/A5. No required failure was converted into GO. All changes stay in WRITE_SET, current branch only, with Vietnamese commit messages and the requested Co-Authored-By trailer. No push, deployment, credential access, install, external network fetch, or child agent was used.

STATUS: NO-GO: content/gfx/design_src/XD6/data/xd6_look.json:2351,2857 has two unapproved absent-path findings; content/gfx/look.json:984-985 fails REL2 R7
