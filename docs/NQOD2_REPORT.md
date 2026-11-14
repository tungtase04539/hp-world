# NQOD2 — map-wide outfit selector

Base: `bf22b9bdcdaa6a9458b83aba4751bc4c57de1f0e`. Branch: `mac/NQOD2`. Date: 2026-11-14.

The selector, costume controller, shader fallback and A4 proof are complete. The required NQ run has one incompatible assertion in a read-only test: `tests/nq/nq13_integration.test.mjs:290` still requires off-site removal. It passes on the pinned base and fails with the requested map-wide behavior. Changing that assertion is outside WRITE_SET, so this delivery cannot claim GO.

## A0 and scope

`jobs-out/NQOD2/a0.json` records a pass against the pinned base, including every supplied REQUIRES/REQUIRES_NOT. D1 exposes `setCostumeOverride(key|null)` (boolean), `costumeOverride()`, `n1Status().override {key,active,error}`, `n1SelectedReady` and `setNqExtras(list)`. The shared frozen `NQ_LOOKS` includes `none` and `hsw`; `nqCostumeKey`, `NQ_LOOK_STORAGE`, `readSavedNqLook` and `nqLookExtras` exist. Reading `{"on":true,"look":"hs_bow"}` returns that same on/look pair.

Only the eight WRITE_SET paths are changed. Existing NQ19 edits are confined to base lines 24–38 (test description and outside/mounted expectations) and 148–155 (one expectation). Guest removal, storage, resource counts and every other existing assertion remain. No changes to identity, roleplay OUTFITS, banned words, server CHECKs, D1, glue, extras factories, text scanners or goldens. No installs, push, deployment or release. No child agents.

Incidental: none.

## Behavior and D3/D4 contract

`js/nq/role/outfit.js` imports only the shared look module. `NQ_NET_LOOKS` is the shared `NQ_LOOKS` binding; `NQ_WEAR_LOOKS` is a frozen filter excluding `none`. Frozen options are student hs/hsw/cn and alumni hs/hsw/cn/le. Female student defaults to `hs_bow`, male student to hs, alumni to le. Gender normalization preserves the original saved bow token in memory.

`outfitControl()` returns the last live registered uniform controller, or null. Disposing an older owner leaves newer owners registered. `state()` returns a cached frozen `{on,look,netLook,mode,key,gender,extras,bow}`. `look` is the effective role/gender token even while switched off; `netLook` is `none` unless worn. Mode is `costume`, `shader` or `none`; key is the shared costume key while worn and null otherwise. Costume mode includes an accepted loading request. Extras arrays are the shared frozen values. Call `state()` for the initial snapshot, then `subscribe(fn)` for changes; its returned function unsubscribes. Equal states retain object identity and do not notify.

NQOD4 should prefer `outfitControl()?.state().netLook` as `nqLookSource`, with `none` as its absent-controller default. Subscribe to the controller for change-triggered updates; do not infer wearing from school position, vehicle state or the private saved token. NQOD3 retains the unchanged `applyNqUniform(root, {texture, colors})` export and can consume the same effective key/gender/extras contract.

Storage remains `hp3d.nq.uniform.v1` (`NQ_LOOK_STORAGE`). Legacy preferences write exactly `{on}` until a valid look has been read or chosen; later writes contain exactly `{on,look}`. The bow exists only in the `hs_bow` token, with no separate key. Writes use the effective worn token; a guest retains the last chosen token for a later eligible role. Unknown keys and invalid look values are ignored; unavailable or throwing storage is safe. D1's reader accepts the written schema. No identity fields are added.

Wearing requires on, a student/alumni role and a player. School position and mounted state are accepted parameters/data but never gates. D1 receives one override call per key transition, after club suspension. False setters, matching override errors and two non-loading/unready sampled ticks fail a key for the session, clear the owned override, and use the NQ19 shader. Procedural rigs and rigs without the API use that shader directly. Removal clears an owned override before shader undo, club restoration and extras removal. The existing club observer still restores the most recent badge.

Shader palettes come from uniform.json, with gender-specific le colours. Only female hs/hs_bow gets the existing typed name badge. All other looks use an owned/disposed 1×1 transparent DataTexture. The program suffix remains `-nq-uniform-v1`; stats retain their original shape. The settled costume path reads readiness/request edges without allocating D1's diagnostic status object, replacing materials or calling setters. Shader mesh synchronization retains the base ownership checks.

Extras are sent only through `rig.setNqExtras(nqLookExtras(look,gender))`, after the override setter, once per worn token/gender transition. cn sends cap, female hs_bow sends bow, the remaining combinations send the shared empty list. Removal sends the empty list once. D1 owns factory attachment and reattachment; no regalia or extras implementation is imported.

Picker drafts are local until identity validation succeeds. Close/Escape changes neither saved outfit nor preference. Role changes rebuild options and remove detached listeners. Every new button has the role-button styling, focus ring, aria-pressed and a 44 px minimum height. Female hs alone shows the bow toggle; le labels follow the rig gender. New vi/en labels use contentTable/contentText/setUiText with the injected L language rule.

## Verification

- New regression: `tests/nq/nqod2_outfit.test.mjs`, 23/23 plain and 23/23 with `--import ./tests/net/register.mjs`. The first statement self-loads the register. Coverage includes the full role/gender/look matrix, legacy and throwing storage, D1 readback, failure modes, shader colours/transparent badges, extras, 100-tick setter/state stability, registry/subscriptions and the fake-DOM picker lifecycle.
- Fails-on-base: the exact new map-wide test fails on the pinned base at line 55 (`false !== true`), and passes on the implementation. Evidence: `fails-on-base.log`. The unchanged NQ13 conflicting case passes 1/1 on base (`base-integration.log`).
- `node --test tests/nq/*.test.mjs`: 498 pass, 1 fail, 0 skipped (499 total). The sole failure is the incompatible `nq13_integration.test.mjs:290` assertion described above.
- Initial NQ18/NQ19 focused compatibility run: 45/45. Final changed NQ19/new regression focused run: 35/35.
- Typed content checks pass for both edited runtime consumers. `check_i18n_js.mjs --ci --json`: ratchet pass, no new findings or growth. `ci_brand_grep.mjs`: 0 hits, 77 allowed, 0 stale; content scan 0 hits in 34 files.
- Script hygiene and hermetic regression group: 118 pass / 7 fail / 0 skipped on both implementation and pinned base (125 total). The existing census flags `tests/nqo/nqoc_build.test.mjs` as an ungated box default; its wrapper tests repeat that failure. G5b retains the same arm64 last-bit fixture differences. These are base/env, not new outfit failures. No census fixture was changed.
- Selected regression run completed: `TEST_SELECT pass=4243 fail=26 files=421 ms=3746594 skip=21`. Both the initial seven-file plan and final eight-file plan select the same 422 files out of 1771, FULL=no; adding this report selects no additional tests. The 26 raw failures are 23 reproduced base/env cases, two NX112 digest checks resolved after commit, and the single incompatible NQ13 assertion. `base-selected-comparison.json` records all cases with zero unclassified failures. The Mac registry emits `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` (base/env, /proc cleanup; Linux CI reruns it), accounting for the planned/executed file difference. The full suite is prohibited and was not run. No selected browser-driven test was omitted because of the Node-only restriction.
- NX112 has an explicit clean-source requirement for server/src, js/shared and content. Its two assertions initially refused the uncommitted uniform.json change (`worktree sources must equal the tracked Git blobs`, 24 bytes of diff output). Both cases pass 2/2 after code checkpoint `7bc4f2c67`, matching the pinned base's 2/2. This is a resolved pre-commit digest guard, not a base/env failure; evidence: `head-server-nx112-negative.log`, `base-server-nx112.log`, `head-server-nx112-committed.log`.
- Selector base comparisons cover the Linux prctl/NX86 supervisor, /proc cleanup and NX07/NX75 lifetime cases, existing ring/mapdata and sensitive-site hashes, existing Pages source-text refusals, /work restart and /proc child-list server fixtures, and the NX140 child-RSS resource baseline. Their sources remain read-only. Evidence: `base-selected-root.log`, `base-i1e.log`, `base-selected-v2.log`, `base-selected-pages.log`, `base-selected-server.log`, `base-server-i1e.log`, `base-server-nx140.log`. The selected I1e /proc failure left fixture children open after its assertions; only those four candidate/base child PIDs were stopped, after checking their live ancestry to our shells and cwd within this worktree or this job's output directory. `process-audit.json` and `owned-fixture-cleanup.json` retain those checks. No unrelated process was signalled.

## A4 hardware evidence

Evidence: `/Users/macstudio/hp-world-work/jobs-out/NQOD2/a4/`, runner `/Users/macstudio/hp-world-work/jobs-out/NQOD2/a4.mjs`. Four A4 browser boots total across two serial passes, through gpulock and openGame; final captures use 1280×720 and 390×844 touch, DPR 1. Missing local binary assets were served as exact Git blobs at the pinned ASSETS_SHA `0120be106238e95d8db230ce960061a1defa15ec`, without changing repository assets. The server used an ephemeral loopback port and was closed.

Both final runs record TIER 1 and `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. Alumni female shows four options including Áo dài and Đồng phục mùa đông, with no bow. Student female shows three options and a default-on bow only for hs; selecting hsw removes it. Every outfit/bow target at 390×844 measures 319×44 CSS px. Screenshots: `desktop-alumni.png`, `desktop-student.png`, `phone-alumni.png`, `phone-student.png`.

Saving cn yields on=true, key=nq_cn and extras=[cap]. The immediate snapshot records the accepted costume transition; after the expected optional-asset 404 the settled off-site snapshot is shader/cn, with the base N1 body loaded and no active override. The only failed responses are `/assets_lite/n2/nq_le_female.glb` and `/assets_lite/n2/nq_cn_female.glb` (404, before C8). Both runs have zero page errors and zero console errors, including from js/nq.

Thirty real main-scene renders were sampled before and after saving. Desktop programs 106→106 and calls 495→495; touch programs 102→102 and calls 180→180. Δprograms=0 in each run. These are renderer counters, not a performance certification. A bicycle was available and mounted in both runs; measured school-boundary distance is 932.70 m. `__hp.nq.state().uniform` remains true with netLook=cn, mode=shader, key=nq_cn, extras=[cap]. `desktop-offsite-mounted.png` and `phone-offsite-mounted.png` show the retained body. Goldens were not re-recorded.

## Follow-up and NQOF knowledge paragraph

HUD chips are still shown only in-site by the read-only `js/nq/glue/install.js:157`. Wearing and network state are map-wide; access to the role/outfit picker from elsewhere needs a separate glue/HUD task.

Copy-ready knowledge for NQOF (KNOWLEDGE.md is read-only in this job): NQOD2 dùng binding NQ_LOOKS chung cho mạng, mã trang phục và extras. Lựa chọn giới tính lấy từ rig; học sinh có hs/hsw/cn, cựu học sinh thêm le; nơ nằm trong token hs_bow, không thêm trường vào identity hay OUTFITS. Đồng phục tồn tại trên toàn bản đồ kể cả khi cưỡi xe; costume lỗi thì hạ về shader NQ19 và nhớ lỗi theo key trong phiên. D3/D4 đọc outfitControl().state(), đăng ký subscribe để nhận thay đổi; D4 ưu tiên state().netLook. D1 nhận setNqExtras sau override và tự gắn lại chi tiết khi đổi thân. Giữ cache key shader để đổi màu không sinh chương trình mới. HUD hiện vẫn giới hạn trong trường, cần việc nối riêng.

## NQOD2 (2026-11-14)

An end-to-end assertion can retain a retired position gate even after the two explicitly permitted unit tests are updated. Search all consumers of the public uniform state during preflight; identify incompatible read-only expectations early rather than weakening map-wide behavior or silently expanding the write set. D1's allocating status API belongs on loading/request edges; its readiness flags and request identity support a stable costume tick. A bad Linux-only cleanup fixture can finish its assertions yet leave the Node file open: verify the exact owned process ancestry and cwd before cleaning up those fixture children.

STATUS: NO-GO: tests/nq/nq13_integration.test.mjs:290 requires off-site removal and is outside WRITE_SET.
