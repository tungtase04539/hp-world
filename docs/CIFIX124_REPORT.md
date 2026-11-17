# CIFIX124 — sửa hồi quy DACAU2A

Base ghim: `aaf1e4182d3a1972cdac279ffc6feb238c4797bf`. Nhánh: `mac/CIFIX124`. E: `/Users/macstudio/hp-world-work/jobs-out/CIFIX124`.

## Kết quả

Lượt trước sửa: **61 đạt / 11 hỏng / 72 tệp**, 1140 pass / 11 fail / 0 skip. Lượt sau sửa: **68 đạt / 4 hỏng / 72 tệp**, 1147 pass / 4 fail / 0 skip. Mỗi tệp chạy riêng theo `ids.txt`, không chạy full suite. Số sau sửa lấy lần xác minh cuối; `after-effective-results.json`/`after-summary.json` tổng hợp, bảng chạy lại bên dưới giữ nguyên lần lỗi đầu. Cả **8 tệp hồi quy còn đỏ thuộc phạm vi sửa** đều đã xanh; một tệp vốn xanh gặp thêm lỗi chờ lease GPU, được đối chứng riêng trên source base. Mọi tệp xanh trên base giữ nguyên mã/test, trừ nguồn overlay chung cần sửa để gỡ các finding hiện còn đỏ.

Bốn test mới: **1 pass / 3 fail trên base**, **4 pass / 0 fail sau sửa**, cả plain và preload. Hai oracle NPCIDLE đầy đủ: **128 pass / 2 fail → 130 pass / 0 fail**; plain sau sửa cũng 130/130. Khu vực bình hoa hiện có: **17/18 → 18/18**; cộng bốn test mới đạt **22/22** cả plain/preload. Tám tệp `tests/shuttle/a_*.test.mjs` đạt **32/32** ở cả hai chế độ, gồm engine, replay, rig/clip, UI, legacy và manifest.

## Nguyên nhân gốc và sửa mã

1. `culprit.diff:1461–1471` thêm lần thứ hai `soloLifeWalletRef` vào `js/life_solo.js`, làm cả đồ thị module từ LIFE/v2 và bộ phân tích release văng SyntaxError. Orchestrator R2 của DACAU2A yêu cầu dùng cùng một getter với ACTGEAR1; merge đã nhân đôi dòng thay vì hợp nhất. **Commit `d46ccc4b9` đã bỏ export trùng trước base ghim**. CIFIX124 không sửa lại file này. Cả `a_manifest` và `a_ui` mới trong danh sách CI cũng đã xanh trên base, nên giữ nguyên.
2. Hai oracle NPCIDLE vẫn ghim toàn `character.js` trước phương thức `playClip` mà DACAU2A Task 5 duyệt. Runtime ở base bằng nguyên byte merge thủ phạm; chỉ thêm đúng 11 dòng, không đổi emote cũ. Sửa kỳ vọng chính xác theo quyết định được duyệt, như bằng chứng riêng bên dưới; giữ runtime DACAU2A.
3. Sau khi export được sửa, các test NQ/Pages còn lộ ba finding có sẵn ở `js/nq/vase/overlay.js:52:20`, `54:41`, `55:41`. Nhánh `typeof text==='string' ? text.replace(...) : text` mất provenance UiText. Đầu vào hợp lệ vốn là UiText; chuỗi thường vẫn bị `setUiText` từ chối. **`js/nq/vase/overlay.js:52`** nay gọi `setUiText(chip,text)`, giữ nguyên token, nội dung VI/EN, layout và cleanup. Đây là finding nền được lỗi nạp che khuất, không gán nó thành thay đổi của DACAU2A. Không sửa checker, manifest, nội dung JSON, asset hay ASSETS_SHA.

`pin-provenance.json`, `exact-addition-proof.json`, `base-sources/` trong E giữ blob/hash đối chiếu. Fixture hồi quy scoped ở `tests/shuttle/cifix124_character_pin.mjs:3`; `tests/shuttle/cifix124_compat.test.mjs:26` replay oracle và `tests/nq/cifix124_vase_text.test.mjs:13` kiểm sink/DOM; hai regression mới tự nạp register ở statement đầu và chỉ import động module repo sau đó.

## Test oracles updated

Ngoại lệ theo CIFIX124 §3, căn cứ MAC_ATTACH `orig_spec.md`, **Task 5**: “Add ONE method `playClip(clip)` to the rig in js/character.js reusing the `playEmote`/`tickEmote` engine (**existing emotes byte-identical**)”; WRITE_SET cũng giới hạn character ở “`playClip` only”. Không bỏ phương thức đã duyệt để chiều pin cũ.

| File:dòng sau sửa | Kỳ vọng cũ → mới | Vì sao đúng |
|---|---|---|
| `tests/npcidle3.test.mjs:125` (cũ :124) | `hash(base(file))` → chỉ với character: `hash(withShuttlePlayClip(base(file)))` | Blob NPCIDLE3 `092284a6` bằng character trước merge; cộng đúng phương thức Task 5, giữ pin mọi byte còn lại. |
| `tests/npcidle4.test.mjs:66` (cũ :65) | `hash(base(file))` → cùng phép cộng chính xác trên blob NPCIDLE4 | Blob `811ae2d` cũng bằng character trước merge; N1/female/idle/phase và shader-chain assertions giữ nguyên. |

SHA-256 cũ của character: `a6b11fb20339b824df70a654964e6557f6fdd9310b885b62d4bc0b87a1bf797f`; sau đúng 11 dòng duyệt: `bb64e54d58476d2b14084f78fb6d3323c4aef6990d867bbf2251b2fbb25dc734`. Không repin SHA động từ output. Fixture chèn body cố định vào đúng một anchor lịch sử và từ chối base đã có method. Mỗi regression replay **nguyên callback oracle**, chấp nhận live source rồi từ chối 11 mutation: bỏ/trùng method, đổi validation/identity, đổi emote/fade, thêm byte ở character/N1/assets/idle/NPC4. Cả 22 đối chứng đều đạt. Chỉ hai assertion cũ trên được đổi; tên test được làm rõ ngoại lệ. Không xoá, skip, nới ngưỡng hay thay oracle khác.

## Kiểm chứng fails-on-base và khu vực

Lượt đầu đã chạy hai callback trên base khi mọi file tracked còn sạch. Bản cuối của cả hai regression được chạy lại trên **nguyên blob base** bằng preload chỉ trong E: `base-view.mjs` ánh xạ đúng ba tệp code/test có sửa tới blob `git show aaf1e4182d3a1972cdac279ffc6feb238c4797bf:<file>` cho cả filesystem và module loader; không thay checkout. Cùng byte test cuối đạt sau sửa. Logs: `final-regressions-base-plain.log`, `final-regressions-base-preload.log`, `final-new-tests-plain.log`/`final-new-tests-preload.log` (hoặc `final-regressions-after-*` gồm thêm 18 test bình hoa).

```sh
timeout 600s node --import /Users/macstudio/hp-world-work/jobs-out/CIFIX124/base-view.mjs --test --test-concurrency=1 tests/nq/cifix124_vase_text.test.mjs tests/shuttle/cifix124_compat.test.mjs
timeout 600s node --import /Users/macstudio/hp-world-work/jobs-out/CIFIX124/base-view.mjs --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nq/cifix124_vase_text.test.mjs tests/shuttle/cifix124_compat.test.mjs
timeout 600s node --test --test-concurrency=1 tests/nq/cifix124_vase_text.test.mjs tests/nq/nqtt2_vase.test.mjs tests/shuttle/cifix124_compat.test.mjs
timeout 600s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nq/cifix124_vase_text.test.mjs tests/nq/nqtt2_vase.test.mjs tests/shuttle/cifix124_compat.test.mjs
timeout 600s node --test --test-concurrency=1 tests/npcidle3.test.mjs tests/npcidle4.test.mjs
timeout 600s node --test --test-concurrency=1 tests/shuttle/a_*.test.mjs
timeout 600s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/shuttle/a_*.test.mjs
```

Regression bình hoa dùng checker release thật và thực thi DOM overlay thật với nội dung đăng ký VI/EN, null/remove, raw-text rejection và cleanup. Vì checker chung còn cho phép `textContent=uiPlain(...)`, test mới có AST assertion riêng để giữ quy tắc host bắt buộc `setUiText`; không chỉnh checker để làm finding qua.

## Toàn bộ 72 tệp — pass/fail/skip

`before/results.json`, `after/results.json`, `retry/results.json` lưu command, exit code, thời gian và log của từng tệp (không ghi đè lượt đầu). Tổng before đã được tái tính từ log Node reporter `ℹ`; aggregate đầu trong `before-run.jsonl` dùng parser chỉ nhận `#`, nên `before-summary.json` và log từng tệp là số đối chiếu đúng; mỗi lệnh có timeout 1000 giây trong runner, outer timeout 6600 giây. I1e sau sửa thêm preload dọn fixture, được ghi trong trường `invocation`; nguyên lệnh CI đã chạy trên base.

| Tệp | Trước | Sau | Phân loại |
|---|---:|---:|---|
| `tests/act_style_a.test.mjs` | 11/0/0 | 11/0/0 | đã xanh trên aaf1e418 |
| `tests/cifix117_release_defaults.test.mjs` | 6/0/0 | 6/0/0 | đã xanh trên aaf1e418 |
| `tests/gfx_xb2c_health_world_t1.test.mjs` | 0/1/0 | 0/1/0 | base/env |
| `tests/gfx_xb2c_health_world_t3.test.mjs` | 0/1/0 | 0/1/0 | base/env |
| `tests/gfx_xb5b8_contract.test.mjs` | 26/0/0 | 26/0/0 | đã xanh trên aaf1e418 |
| `tests/j13a_store.test.mjs` | 3/0/0 | 3/0/0 | đã xanh trên aaf1e418 |
| `tests/j13a_xq_adapter.test.mjs` | 10/0/0 | 10/0/0 | đã xanh trên aaf1e418 |
| `tests/life_rules.test.mjs` | 8/0/0 | 8/0/0 | đã xanh trên aaf1e418 |
| `tests/ltstadafu_artifacts.test.mjs` | 6/0/0 | 6/0/0 | đã xanh trên aaf1e418 |
| `tests/ltstadext_integration.test.mjs` | 20/0/0 | 19/1/0 | đã xanh trên aaf1e418; sau: GPU bận, đối chứng base cùng lỗi |
| `tests/net/nx34a_session_lifecycle.test.mjs` | 164/0/0 | 164/0/0 | đã xanh trên aaf1e418 |
| `tests/npcidle3.test.mjs` | 86/1/0 | 87/0/0 | hồi quy còn trên base |
| `tests/npcidle4.test.mjs` | 42/1/0 | 43/0/0 | hồi quy còn trên base |
| `tests/nq/nq13_integration.test.mjs` | 19/1/0 | 20/0/0 | hồi quy còn trên base |
| `tests/nq/nq14rfu.test.mjs` | 8/0/0 | 8/0/0 | đã xanh trên aaf1e418 |
| `tests/nq/nqclass2.test.mjs` | 6/1/0 | 7/0/0 | hồi quy còn trên base |
| `tests/nq/nqdanhnhan1.test.mjs` | 14/1/0 | 15/0/0 | hồi quy còn trên base |
| `tests/nq/nqname_identity.test.mjs` | 7/0/0 | 7/0/0 | đã xanh trên aaf1e418 |
| `tests/pages/czp2_release_refs.test.mjs` | 4/0/0 | 4/0/0 | đã xanh trên aaf1e418 |
| `tests/pages/glb_parts.test.mjs` | 9/1/0 | 10/0/0 | hồi quy còn trên base |
| `tests/pages/rgclean3c_slice.test.mjs` | 5/1/0 | 6/0/0 | hồi quy còn trên base |
| `tests/pages/rgclean3e_slice.test.mjs` | 9/1/0 | 10/0/0 | hồi quy còn trên base |
| `tests/phoneact.test.mjs` | 91/0/0 | 91/0/0 | đã xanh trên aaf1e418 |
| `tests/qa/nx182_gdd_trace.test.mjs` | 13/0/0 | 13/0/0 | đã xanh trên aaf1e418 |
| `tests/shuttle/a_manifest.test.mjs` | 1/0/0 | 1/0/0 | đã xanh trên aaf1e418 |
| `tests/shuttle/a_ui.test.mjs` | 13/0/0 | 13/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/g12_client.test.mjs` | 6/0/0 | 6/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/g1_clock.test.mjs` | 10/0/0 | 10/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/g20_legacy.test.mjs` | 13/0/0 | 13/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/g3a_isolation.test.mjs` | 2/0/0 | 2/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/g3c_isolation.test.mjs` | 2/0/0 | 2/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/g4a_isolation.test.mjs` | 4/0/0 | 4/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/g4b_isolation.test.mjs` | 5/0/0 | 5/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/g4c_isolation.test.mjs` | 5/0/0 | 5/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/g4d_isolation.test.mjs` | 6/0/0 | 6/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/g4e_isolation.test.mjs` | 3/0/0 | 3/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/g7_phone.test.mjs` | 5/0/0 | 5/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/g8_client.test.mjs` | 11/0/0 | 11/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/i1c_boot.test.mjs` | 4/0/0 | 4/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/i1c_qa.test.mjs` | 6/0/0 | 6/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/i1c_solo.test.mjs` | 10/0/0 | 10/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/i1d_apps.test.mjs` | 12/0/0 | 12/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/i1d_followup.test.mjs` | 4/0/0 | 4/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/i1d_swap.test.mjs` | 12/0/0 | 12/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/i1e_activation.test.mjs` | 10/1/0 | 10/1/0 | base/env |
| `tests/v2/i1e_proof.test.mjs` | 3/0/0 | 3/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/i1h_actor_failure.test.mjs` | 2/0/0 | 2/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/i1h_constructors.test.mjs` | 2/0/0 | 2/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/i1h_fetch_failure.test.mjs` | 1/0/0 | 1/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/i1h_materials.test.mjs` | 5/0/0 | 5/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/i1h_recovery.test.mjs` | 10/0/0 | 10/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/nx146_solo_gifts.test.mjs` | 27/0/0 | 27/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/nx146_solo_receipts.test.mjs` | 12/0/0 | 12/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/nx148_current_npc_account.test.mjs` | 24/0/0 | 24/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/nx150_committed_help.test.mjs` | 1/0/0 | 1/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/nx150_help_ui.test.mjs` | 34/0/0 | 34/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/nx150_solo_help.test.mjs` | 20/0/0 | 20/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/nx154_front_catalog.test.mjs` | 18/0/0 | 18/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/nx21_port_isolation.test.mjs` | 47/0/0 | 47/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/nx236_photo_lang.test.mjs` | 16/0/0 | 16/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/nx26_photo_host.test.mjs` | 22/0/0 | 22/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/nx27_shop_geometry.test.mjs` | 25/0/0 | 25/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/nx33_photo_prepare.test.mjs` | 40/0/0 | 40/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/nx41_solo_story_facts.test.mjs` | 27/0/0 | 27/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/nx43_origin_viewports.test.mjs` | 34/0/0 | 34/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/nx45_contact_detail.test.mjs` | 20/0/0 | 20/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/nx96_identity.test.mjs` | 2/0/0 | 2/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/rgclean3afu_offgraph.test.mjs` | 2/0/0 | 2/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/v2def_flag.test.mjs` | 5/0/0 | 5/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/v2defbr4_identity.test.mjs` | 9/0/0 | 9/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/v2fix1_binding.test.mjs` | 14/0/0 | 14/0/0 | đã xanh trên aaf1e418 |
| `tests/v2/v2fix4_identity.test.mjs` | 7/0/0 | 7/0/0 | đã xanh trên aaf1e418 |

Ba tệp được xác minh lại sau lượt candidate đầu:

| Tệp | Candidate lần đầu | Chạy lại | Log |
|---|---:|---:|---|
| `tests/ltstadext_integration.test.mjs` | 19/1/0 | 19/1/0 | `retry/tests__ltstadext_integration.test.mjs.log` |
| `tests/nq/nqclass2.test.mjs` | 6/1/0 | 7/0/0 | `retry/tests__nq__nqclass2.test.mjs.log` |
| `tests/nq/nqdanhnhan1.test.mjs` | 14/1/0 | 15/0/0 | `retry/tests__nq__nqdanhnhan1.test.mjs.log` |

`nqclass2` và `nqdanhnhan1` gọi `planBuild(commit:'HEAD')`, nên lượt candidate trước commit vẫn đọc blob cũ. Sau commit mã `3a33df00c`, chạy lại nguyên lệnh CI trên blob đã sửa; không đổi test/builder. LTSTADEXT baseline ban đầu đạt 20/20; candidate lần đầu và lần thử lại đều đạt 19/20, ca native không lấy được lease GPU trong 180 giây (`3 slots busy`). Đối chứng source base cùng thời điểm cũng 19/20 với nguyên lỗi chờ lease; log `contention-base/tests__ltstadext_integration.test.mjs.log`. Lần thử lại giữ nguyên lệnh/assertion/backend và log mọi lượt. Không can thiệp lease hoặc process của job khác.

Các lệnh CI chính xác đã chạy từ gốc worktree (timeout bọc ngoài):

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/act_style_a.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/cifix117_release_defaults.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb2c_health_world_t1.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb2c_health_world_t3.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5b8_contract.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/j13a_store.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/j13a_xq_adapter.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/life_rules.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/ltstadafu_artifacts.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/ltstadext_integration.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/nx34a_session_lifecycle.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/npcidle3.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/npcidle4.test.mjs
node --test --test-concurrency=1 tests/nq/nq13_integration.test.mjs
node --test --test-concurrency=1 tests/nq/nq14rfu.test.mjs
node --test --test-concurrency=1 tests/nq/nqclass2.test.mjs
node --test --test-concurrency=1 tests/nq/nqdanhnhan1.test.mjs
node --test --test-concurrency=1 tests/nq/nqname_identity.test.mjs
node --test --test-concurrency=1 tests/pages/czp2_release_refs.test.mjs
node --test --test-concurrency=1 tests/pages/glb_parts.test.mjs
node --test --test-concurrency=1 tests/pages/rgclean3c_slice.test.mjs
node --test --test-concurrency=1 tests/pages/rgclean3e_slice.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/phoneact.test.mjs
node --test --test-concurrency=1 tests/qa/nx182_gdd_trace.test.mjs
node --test --test-concurrency=1 tests/shuttle/a_manifest.test.mjs
node --test --test-concurrency=1 tests/shuttle/a_ui.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g12_client.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g1_clock.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g20_legacy.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g3a_isolation.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g3c_isolation.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g4a_isolation.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g4b_isolation.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g4c_isolation.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g4d_isolation.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g4e_isolation.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g7_phone.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g8_client.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1c_boot.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1c_qa.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1c_solo.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1d_apps.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1d_followup.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1d_swap.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1e_activation.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1e_proof.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1h_actor_failure.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1h_constructors.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1h_fetch_failure.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1h_materials.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1h_recovery.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx146_solo_gifts.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx146_solo_receipts.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx148_current_npc_account.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx150_committed_help.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx150_help_ui.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx150_solo_help.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx154_front_catalog.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx21_port_isolation.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx236_photo_lang.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx26_photo_host.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx27_shop_geometry.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx33_photo_prepare.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx41_solo_story_facts.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx43_origin_viewports.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx45_contact_detail.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx96_identity.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/rgclean3afu_offgraph.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/v2def_flag.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/v2defbr4_identity.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/v2fix1_binding.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/v2fix4_identity.test.mjs
```

## Base/env trên Mac

- LTSTADEXT: số baseline ban đầu 20/20 được giữ nguyên; candidate và đối chứng source base lúc máy bận đều 19/20, cùng lỗi lease GPU trước browser launch. `ltstadext-contention-source-proof.json` chứng minh test, CLI, GPU helper, survey và ba module stadium không đổi byte so với base; preload chỉ phủ ba source CIFIX124. Không có chứng nhận ảnh/GPU candidate từ ca chưa launch này, không phục hồi lease hay dừng job khác.
- T1/T3 world health: trên base và candidate, game chạy headless qua đủ hai load, không JS error; HTTP 404 cho `assets_lite/horizon/land.png` hoặc `assets/horizon/land.png` làm gate đỏ. Đây là asset chưa hydrate trong checkout, không phải SyntaxError lịch sử. `base-env-health.json` và log trước/sau giữ chi tiết. Không thêm asset, không đổi pin. Các test browser có sẵn dùng SwiftShader; không dùng kết quả này để tuyên bố GPU/perf.
- `tests/v2/i1e_activation.test.mjs`: base và candidate đều lỗi ENOENT `/proc` ở fixture watchdog, **10 pass / 1 fail**. Lượt lệnh CI gốc kẹt sau khi fixture lỗi; đã dọn lá rồi cha bằng PID, kiểm live ancestry tới shell/runner của job và cwd trong worktree **trước mỗi signal**. `i1e-owned-tree-before.json`, `i1e-cleanup-receipts.json` giữ receipt. Preload E `mac-fixture-cleanup.mjs` chỉ ghi nhận detached PID do chính worker spawn; khi lỗi `/proc` xảy ra, xác nhận ancestry/cwd và dọn từ lá lên, giữ nguyên exception/assertion. Lượt base với cùng guard vẫn 10/1; không skip, không sửa test. Receipt tự động ở `mac-fixture-cleanup.jsonl`.

## Regression selector

Kế hoạch cuối: **471/1981, full=no**. Lệnh được bọc timeout ít nhất 90 phút; chờ Mac-wide slot được giữ nguyên. Preload chỉ trong E thêm cờ Node `--test-force-exit` vào child `--test` và bảo đảm fixture `/proc` lỗi được dọn trước khi cha mất ancestry; không đổi selection/assertion/skip. Browser được selector chọn chạy headless theo test hiện có.

```sh
CIFIX124_OWNER_PID=$$ TMPDIR=/Users/macstudio/hp-world-work/jobs-out/CIFIX124/tmp/selector timeout 5400s node --import /Users/macstudio/hp-world-work/jobs-out/CIFIX124/mac-fixture-cleanup.mjs /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base aaf1e4182d3a1972cdac279ffc6feb238c4797bf --run --test-timeout 600000
```

```text
TEST_SELECT pass=4627 fail=24 files=470 ms=3257693 skip=20
```

Selector thoát **1** do **24 ca fail/cancelled trong 13 tệp** đã có trên base. Toàn bộ được đối chứng nguồn base bên dưới, gồm lỗi môi trường, assertion nền bị che khuất và khác biệt harness; không có lỗi của hai regression mới. Không gọi kết quả selector là tất cả xanh.

Các lỗi selector được đối chiếu riêng, không sửa hoặc bỏ qua assertion:

| Tệp | Candidate → source base (P/F/C/S) | Phân loại | Bằng chứng |
|---|---:|---|---|
| `tests/e10_hermetic_census.test.mjs` | 2/1/0/0 → 2/1/0/0 | base/inherited | ACTGEAR2 and ACTGEAR2 rods pinned-input contracts missing in the existing census; exact pinned test inventory returns the same two paths. Logs: `selector-base-e10.log`, `selector-base-e10-exact-inventory.log` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 2/4/0/0 → 2/4/0/0 | base/env | Linux prctl is absent on macOS; Python supervisor fails before creating fixture descendants. Logs: `selector-base-nx86.log` |
| `tests/v2/i1e_activation.test.mjs` | 10/1/0/0 → 10/1/0/0 | base/env | Existing watchdog reads /proc on macOS; same ENOENT and same 10/1 on the baseline with owned-fixture cleanup. Logs: `i1e-base-cleanup-guard.log`, `before/tests__v2__i1e_activation.test.mjs.log` |
| `tests/v2/nx07_migration_scope.test.mjs` | 1/2/0/0 → 1/2/0/0 | base/env | NX75 supervisor explicitly requires Linux /proc and prctl; the unrelated migration mutation case passes. Logs: `selector-base-nx07.log` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 2/4/0/0 → 2/4/0/0 | base/env | Linux supervisor unavailable on Darwin; same 35-second startup-phase timeout and three explicit unsupported-host errors. Logs: `selector-base-nx75.log` |
| `tests/pages/rgclean3g_slice.test.mjs` | 4/0/2/0 → 4/0/2/0 | base/inherited | Same two original async callbacks are cancelled because the event loop resolves with a pending Promise; both source views return 4 pass / 0 fail / 2 cancelled. Logs: `selector-base-rgclean3g.log` |
| `tests/pages/build_pages.test.mjs` (ca plan tại :175) | 0/1/0/0 → 0/1/0/0 | base/inherited (masked) | Focused candidate plan reaches an old art ledger mismatch: committed WebP 10650 bytes vs recorded 42648. Both asset and ledger are identical on pinned base. Exact HEAD-to-base replay first stops at the three earlier UiText findings; no claim that the two failure messages are identical. Logs: `selector-candidate-build-plan.log`, `selector-base-build-plan.log`, `build-pages-inherited-ledger-proof.json` |
| `server/test/i1a_economy.test.js` (ca durable reopen) | 0/1/0/0 → 0/1/0/0 | base/env | Both source views fail at the original hard-coded /work/i1a-restart- directory before DB startup; ENOENT on macOS. Logs: `selector-base-server-i1a.log` |
| `server/test/i1e_internal.test.js` (ca rejected options/startup timeout) | 0/1/0/0 → 0/1/0/0 | base/env | Both source views read the Linux-only /proc/self/task/<own PID>/children path and fail ENOENT before starting a fixture child. Logs: `selector-base-server-i1e.log` |
| `tests/nq/nqname_identity.test.mjs` | 5/0/2/0 → 5/0/2/0 | base/harness | Selector force-exit mode cancels two pending async callbacks on both source views. Exact CI command already passes 7/7 before and after; force-exit alone, without the cleanup preload, reproduces 5 pass / 2 cancelled. Do not claim this as an exact-CI failure or a runtime regression. Logs: `selector-base-other-nq.log`, `selector-candidate-other-nq.log`, `nqname-force-exit-only.log` |
| `tests/nq/nqtt1_timeline.test.mjs` | 11/1/0/0 → 11/1/0/0 | base/inherited | Unchanged real-interior teardown assertion at :293:127 observes 1 listener rather than 0 on both source views; all other 11 cases pass. Logs: `selector-base-other-nq.log`, `selector-candidate-other-nq.log` |
| `tests/tools/tsport_test_select.test.mjs` | 14/2/0/0 → 14/2/0/0 | base/env | Disposable fixtures live under required jobs-out/CIFIX124 TMPDIR. jobIdOf finds CIFIX124 before the nested fixture path: log expects job=- and critical CRIT1 fixture cannot acquire slot 2. Both source views give the same assertions at :154 and :171; fixture locks are isolated. Logs: `selector-base-tsport.log`, `selector-candidate-tsport.log`, `safe-child-kill.jsonl` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 1/2/0/0 → 0/3/0/0 | base/env | Candidate async minimization fails at :33 because the omitted-fault replay already exceeds the 1 GiB OS maxRSS cap; clean sequences fail child-rss-ceiling at :44. Both occur on source-base replay. Source-base additionally fails synchronous minimization at :18 from the same resource cap; candidate synchronous case passed. Preserve the 1/2 versus 0/3 difference, no threshold changed. Logs: `selector-base-nx140-reject.log`, `selector-base-nx140.log`, `nx140-resource-evidence.json` |

`selector-unchanged-source-proof.json` giữ hash của test và supervisor/nguồn gây lỗi, nguyên byte base. Preload `base-view.mjs` chỉ phục hồi ba source/test CIFIX124 về blob base; mọi nguồn khác không đổi. Riêng E10 thêm `base-inventory.mjs`, ánh xạ đúng lệnh `git ls-files -z -- tests` tới `git ls-tree` của base để loại các tệp CIFIX124 mới khỏi census; không đổi pattern, allow-list hoặc assertion. Cả hai lượt E10 đều trả đúng hai input ACTGEAR2 cũ. Đây là **base/inherited**, không gán thành lỗi môi trường Mac. Các dòng **base/env** là fixture Linux-only dùng `prctl`, `/proc` hoặc đường dẫn `/work` không có trên Mac. RGCLEAN3g giữ nguyên hai cancellation trên cả hai source view; không quy lỗi này cho CIFIX124 hoặc khẳng định nó chỉ có trên Mac. Cột C là cancelled, được reporter selector tính vào fail. Build Pages chỉ đối chứng ca plan tại :175; lệch ledger là lỗi nền bị gate UiText cũ che khuất, không phải cùng thông báo lỗi ở hai lượt.

Lệnh đối chứng bổ sung (timeout 600 giây/tệp, TMPDIR trong E):

```sh
CIFIX124_OWNER_PID=$$ TMPDIR=/Users/macstudio/hp-world-work/jobs-out/CIFIX124/tmp timeout 600s node --import /Users/macstudio/hp-world-work/jobs-out/CIFIX124/base-inventory.mjs --import /Users/macstudio/hp-world-work/jobs-out/CIFIX124/base-view.mjs --import ./tests/net/register.mjs --test --test-force-exit --test-concurrency=1 tests/e10_hermetic_census.test.mjs
CIFIX124_OWNER_PID=$$ TMPDIR=/Users/macstudio/hp-world-work/jobs-out/CIFIX124/tmp timeout 600s node --import /Users/macstudio/hp-world-work/jobs-out/CIFIX124/base-view.mjs --import /Users/macstudio/hp-world-work/jobs-out/CIFIX124/mac-fixture-cleanup.mjs --import ./tests/net/register.mjs --test --test-force-exit --test-concurrency=1 tests/nx86_mackit_negative_fixture.test.mjs
CIFIX124_OWNER_PID=$$ TMPDIR=/Users/macstudio/hp-world-work/jobs-out/CIFIX124/tmp timeout 600s node --import /Users/macstudio/hp-world-work/jobs-out/CIFIX124/base-view.mjs --import /Users/macstudio/hp-world-work/jobs-out/CIFIX124/mac-fixture-cleanup.mjs --import ./tests/net/register.mjs --test --test-force-exit --test-concurrency=1 tests/v2/nx07_migration_scope.test.mjs
CIFIX124_OWNER_PID=$$ TMPDIR=/Users/macstudio/hp-world-work/jobs-out/CIFIX124/tmp timeout 600s node --import /Users/macstudio/hp-world-work/jobs-out/CIFIX124/base-view.mjs --import /Users/macstudio/hp-world-work/jobs-out/CIFIX124/mac-fixture-cleanup.mjs --import ./tests/net/register.mjs --test --test-force-exit --test-concurrency=1 tests/v2/nx75_migration_fixture_lifetime.test.mjs
```

Đối chứng build plan thêm preload `base-head.mjs`, chỉ ánh xạ HEAD trong truy vấn Git read-only của worktree này về base ghim; không thay Git mutation hoặc repo tạm. Lệnh: `CIFIX124_OWNER_PID=$$ TMPDIR=/Users/macstudio/hp-world-work/jobs-out/CIFIX124/tmp timeout 600s node --import /Users/macstudio/hp-world-work/jobs-out/CIFIX124/base-head.mjs --import /Users/macstudio/hp-world-work/jobs-out/CIFIX124/base-view.mjs --test --test-force-exit --test-concurrency=1 --test-name-pattern '^kế hoạch dựng từ HEAD: không lỗi' tests/pages/build_pages.test.mjs`. Lượt candidate dùng cùng lệnh bỏ hai preload. Lượt RGCLEAN3g: `CIFIX124_OWNER_PID=$$ TMPDIR=/Users/macstudio/hp-world-work/jobs-out/CIFIX124/tmp timeout 600s node --import /Users/macstudio/hp-world-work/jobs-out/CIFIX124/base-view.mjs --import /Users/macstudio/hp-world-work/jobs-out/CIFIX124/mac-fixture-cleanup.mjs --test --test-force-exit --test-concurrency=1 tests/pages/rgclean3g_slice.test.mjs`. Không sửa asset, ledger hay hai callback async để làm test qua.

Ba tệp khác được đối chứng bằng cùng mode selector: `CIFIX124_OWNER_PID=$$ TMPDIR=/Users/macstudio/hp-world-work/jobs-out/CIFIX124/tmp timeout 600s node --import /Users/macstudio/hp-world-work/jobs-out/CIFIX124/base-view.mjs --import /Users/macstudio/hp-world-work/jobs-out/CIFIX124/mac-fixture-cleanup.mjs --test --test-force-exit --test-concurrency=1 tests/nq/nqname_identity.test.mjs tests/nq/nqtt1_timeline.test.mjs`; candidate bỏ riêng `base-view.mjs`. Tổng hai tệp trên cả hai source view: 16 pass / 1 fail / 2 cancelled. NQName riêng có 5 pass / 2 cancelled; lệnh CI gốc ở bảng 72 vẫn 7/7 trước và sau. `timeout 120s node --test --test-force-exit --test-concurrency=1 tests/nq/nqname_identity.test.mjs` cũng tái hiện hai cancellation khi không có cleanup preload (`nqname-force-exit-only.log`). Đây là **base/harness**, không đổi số của lệnh CI gốc. NQTT1 riêng 11 pass / 1 fail, cùng assertion listener ở :293:127.

TSPORT dùng cùng prefix/preload/timeout, thêm `--import /Users/macstudio/hp-world-work/jobs-out/CIFIX124/safe-child-kill.mjs` rồi chạy `tests/tools/tsport_test_select.test.mjs`; candidate bỏ riêng base view. Guard E xác nhận live ancestry tới shell của job và cwd worktree/E trước mỗi signal tới child do test vừa spawn, ghi receipt; không thay semaphore hay assertion. Hai lỗi 14/2 đến từ TMPDIR bắt buộc trong E: `jobIdOf` nhận CIFIX124 sớm hơn đường dẫn fixture lồng, trong khi test kỳ vọng `job=-` và job CRIT1. Không chuyển fixture ra đường dẫn của job khác hay sửa job tag để làm xanh.

Hai ca server được đối chứng từ cwd `server/`, mỗi lệnh có prefix `CIFIX124_OWNER_PID=$$ TMPDIR=/Users/macstudio/hp-world-work/jobs-out/CIFIX124/tmp timeout 600s node --import /Users/macstudio/hp-world-work/jobs-out/CIFIX124/base-view.mjs --import /Users/macstudio/hp-world-work/jobs-out/CIFIX124/mac-fixture-cleanup.mjs --test --test-force-exit --test-concurrency=1`: `--test-name-pattern '^I1a durable reopen' test/i1a_economy.test.js` và `--test-name-pattern '^I1e rejected options and startup timeout' test/i1e_internal.test.js`. Bảng ghi riêng phạm vi ca được lọc, không suy số pass toàn tệp từ lượt đối chứng này.

NX140 được chạy từ `server/` với cùng prefix guard/force-exit, thêm `safe-child-kill.mjs`: lọc `--test-name-pattern '^NX140 observes an asynchronous handler rejection' test/nx140_gateway_seq_fuzz.test.js`, rồi cả `test/nx140_gateway_seq_fuzz.test.js`. Base cho 0/1 ở ca async và 0/3 ở cả tệp; selector candidate 1/2. `nx140-resource-evidence.json` giữ kết quả sanitized của từng child: replay đã bỏ lỗi vẫn chạm cap OS maxRSS 1 GiB, làm `minimizedReplay.verified=false`; ca clean cũng có `failure.code=child-rss-ceiling`. Candidate synchronous ban đầu đạt nhưng retry base thêm lỗi minimization cùng loại; không gọi toàn bộ kết quả hai lượt giống hệt. Production server, helper, test đều giữ nguyên byte base. Không nới cap hoặc bỏ negative control.

I1e có nguyên lệnh CI trên base trong bảng 72 và lượt guard đối chứng ở `i1e-base-cleanup-guard.log`. Một lần gõ thiếu `migration_` trong tên tệp NX75 đã dừng trước khi có test; log thiết lập `selector-base-nx75-setup-error.log` được giữ riêng, sau đó chạy đúng lệnh trên. Không dùng lỗi thiết lập để phân loại test.

Browser do selector chọn đã chạy headless: E9 real-font atlas và tour overlay đều đạt; launcher `tools/qa/act1f_browser.mjs:38` mặc định headless khi không có `--headed`, và `tests/tour_overlay_policy.test.mjs:10` đặt `headless:true`. Đây là kiểm tra chức năng, không chứng nhận native GPU/perf. Các lane LM yêu cầu `--gpu` riêng giữ nguyên điều kiện hiện có. `selected-browser-references.json` giữ các điểm gọi.

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là quarantine sẵn có của selector vì fixture `/proc` rò tiến trình trên Mac; ghi **base/env** theo quy tắc host, không sửa danh sách skip. Plan chọn 471 tệp; quarantine này làm số tệp thực chạy là 470.

Tổng selector gồm **19 skip + 1 TODO = 20**, nguyên điều kiện có sẵn; `selector-group-counts.json` giữ summary cả năm nhóm và đối chiếu tổng pass/fail/cancel/skip với reporter cuối. Nhóm root/net có `ℹ todo 1`; reporter selector tính TODO vào skip, spec log không in nhãn TODO riêng:

```text
﹣ attached inputs and recorded CSV hash, when explicitly enabled (0.139292ms) # R0_OV not set
﹣ attach-gated full CITYX parity and every input checksum (0.07975ms) # R0_ATTACH not set
﹣ D3 generation is deterministic, pinned, compact and matches committed files (0.109416ms) # ENV G23_D3: missing /work/attach/G23-in/D3/data — Provide /work/attach/G23-in/D3/data to regenerate the authored data. (owner G23; HP_TEST_STRICT=1 runs it anyway)
﹣ G5gcFU flag off leaves boot, vehicles, wire and ride source identical to dispatch (when G5G_BASE is supplied) (0.086334ms) # ENV: supply G5G_BASE dispatch checkout for source parity
﹣ make_triptych: order rule, khoá, manifest, hình học khung, resume, samples, seed, force (0.049417ms) # không có python+Pillow
﹣ splitTriptych: 3 khung, sai cỡ → lỗi "triptych size" (0.032041ms) # không có python+Pillow
﹣ runAb: call file theo vị trí, cfg/cache, --limit, --force, summary tự chạy (0.043292ms) # không có python+Pillow
﹣ runAb: --limit cắt sau cache; thiếu tham số → reject; seed mismatch → reject chữ seed (0.074ms) # không có python+Pillow
﹣ runAb: thử lại tối đa 3 request, cộng usd cả lần hỏng; unit hỏng → _failed.json (0.04475ms) # không có python+Pillow
﹣ runAb: HPW_AB_CHAT_STUB → stub true, cfg có |stub (0.027709ms) # không có python+Pillow
﹣ ab_select CLI: mask xám, heuristic trừ trời, missing; in JSON cuối (0.067667ms) # không có python+Pillow
﹣ fb_probe: dải mặt tiền, medianS/V, chromaShare, speckle, hueBins, ratio; cỡ sai → skipped (0.019291ms) # không có python+Pillow
﹣ NQOCQ2 packs all sixteen deterministically and permits a lit 512px winter logo (0.044ms) # ENV NQOC_GLTFPACK: missing gltfpack library.js/WASM at /work/attach/A2G-in/gltfpack/library.js — Four bundle tests require GLTFPACK_MODULE=<MAC_ATTACH_DIR>/box-attach/A2G-in/gltfpack/library.js with sibling library.wasm; the /work/attach fallback is Linux-only. (owner NQOC; HP_TEST_STRICT=1 runs it anyway)
﹣ NQOCQ2 verifier rejects tampering, stale parents, extra/missing/wrong-tier paths and unlit backing (0.035875ms) # ENV NQOC_GLTFPACK: missing gltfpack library.js/WASM at /work/attach/A2G-in/gltfpack/library.js — Four bundle tests require GLTFPACK_MODULE=<MAC_ATTACH_DIR>/box-attach/A2G-in/gltfpack/library.js with sibling library.wasm; the /work/attach fallback is Linux-only. (owner NQOC; HP_TEST_STRICT=1 runs it anyway)
﹣ NQOCQ2F permits smaller lossless secondary maps and counts their actual resident mip bytes (0.03625ms) # ENV NQOC_GLTFPACK: missing gltfpack library.js/WASM at /work/attach/A2G-in/gltfpack/library.js — Four bundle tests require GLTFPACK_MODULE=<MAC_ATTACH_DIR>/box-attach/A2G-in/gltfpack/library.js with sibling library.wasm; the /work/attach fallback is Linux-only. (owner NQOC; HP_TEST_STRICT=1 runs it anyway)
﹣ J2F [pg]: a ban committed while the final account lock waits must be observed (0.303916ms) # requires disposable fixj2 PostgreSQL; PGlite cannot model concurrent row locks
﹣ D3 ACL script restricts only a disposable synthetic file to its current owner (0.392917ms) # SKIP
﹣ ops scripts parse in Windows PowerShell 5.1 (0.092167ms) # SKIP
﹣ [pg] boot with DB_URL: migrations, /healthz, PING/PONG (0.277ms) # TEST_DB_URL not set (run npm run test:pg)
```


Một dry-plan ban đầu với fixture trong thư mục helper chung đòi FULL vì 77 consumer; **SELECTOR_FULL_SKIPPED** theo lệnh cấm full suite. Fixture cuối được đặt cạnh test đá cầu; dùng kế hoạch cuối `--base` ở trên, không chạy full suite hoặc sửa selector.

## Incidental

Không có thay đổi census/registry/count ngoài các tệp sửa. `KNOWLEDGE.md:1` ghi bẫy export trùng, pin character sau extension đã duyệt, UiText, gate đọc blob HEAD, lỗi ledger bị gate cũ che khuất, khác biệt force-exit/TMPDIR của harness và cleanup fixture Mac. Không refactor, không sửa tools/ai, không cài dependency, không push/deploy/release; commit chỉ trên nhánh `mac/CIFIX124`. Bằng chứng/report cùng nội dung ở docs và E.

STATUS: GO
