# M2L1 — Hải đăng Hòn Dấu tự dựng, chưa đăng ký

Nhánh `mac/M2L1`; BASE trước sửa: `d05b30ab25d4f1cdb481c4381459d480289bbbba`. Chỉ thêm 8 tệp trong WRITE_SET. `registry.js`, `index.js`, world/daynight, dữ liệu đang chạy và KNOWLEDGE.md giữ nguyên. Commit cuối được ghi trong `/Users/macstudio/hp-world-work/jobs-out/M2L1/commit.txt` sau khi commit.

Bằng chứng: `/Users/macstudio/hp-world-work/jobs-out/M2L1`. Tệp báo cáo này đồng bộ nguyên byte với `/Users/macstudio/hp-world-work/jobs-out/M2L1/M2L1_REPORT.md`. Không push, deploy, cài dependency, tải ảnh, dùng dịch vụ trả phí hay child agent.

## Nguồn và SHA

OpenStreetMap contributors, ODbL 1.0; snapshot 05/11/2026, qua MAC_ATTACH. Fixture giữ nguyên byte, gồm giấy phép/projection và đảo way/60897787; mô hình chỉ dựng tháp, nhà chính, nhà phụ và sân khí tượng. Way/1487083189 chỉ cung cấp hướng veranda; không dựng jetty thật.

`requires.json`: 14/14 REQUIRES/REQUIRES_NOT trên BASE và 2/2 SHA256SUMS đạt. `census.txt` được lấy bằng git grep trên BASE trước sửa; không cần sửa assertion/census ngoài WRITE_SET. `base_dependency_links.json` chứng minh các đối chứng dùng đúng hai dependency realpath có sẵn như candidate; không cài mới.

| Tệp | SHA-256 |
|---|---|
| `js/lm/ds_hondau.js` | `5b32ae094c359d8829a79f166ff5030ae0e6529fce23f024ec7040b340301633` |
| `js/lm/ds_hondau_light.js` | `55cab778e6850ecefd3129e3920e2e87387953a357850f4a61c0ca93d3c147a0` |
| `tools/doson/lm_view.html` | `76d9fa5b7edd4188115e24b322cb8ecbb6de64881188a1edaef3d769b177a319` |
| `tools/doson/lm_shot.mjs` | `8aace7e2297393c8c504758b9e9a2f82e430b7b459f141bf6725cabd3ad113be` |
| `tools/doson/lm_overlay.mjs` | `f0c88da3544805f35962227f31defcc2453320db895f41cc0ef9be2475a25d01` |
| `tests/lm/m2l1_hondau.test.mjs` | `3af437c117abc195504f541ae5d3f4ba7bcec06a561e47e089214b09ca658180` |
| `tests/lm/fixtures/m2l1/osm_hondau.json` | `48502269c14e4b5ed45078361c345c10ce9d3987e7b9e1269d253d90936e2b1a` |

## Kích thước — mét trong hệ game, +x đông, +z nam

| Thành phần | Giá trị hợp đồng | Tag | Đo/kiểm |
|---|---|---|---|
| Trục tháp | [13998.87, 21128.00] | osm_geometry | [13998.87, 21128.00], lệch 0 m |
| Đỉnh tháp so với datum | 22.7 | osm_tag | 22.700 |
| Thân bát giác đáy / tại 16.4 | across-flats 7.7 / 5.6 | D9 | 7.700 / 5.600 |
| Corbel / deck / đỉnh rail | 16.4–17.0 / 17.2 / 18.3 | D9 | deck 17.200; rail 18.300; T1 một corbel |
| Lantern | Ø3.0; 17.2–19.6; 10 mullions | D9 | Ø3.000; 17.200–19.600; 10 |
| Dome / ball / finial | 19.6–21.0 / Ø0.5 đến 21.5 / đến 22.7 | D9 | profile đúng cốt; đỉnh toàn bộ 22.700 |
| Slits | 0.6 × 1.0, 4 mức, mặt xen kẽ | D9 | T2/T3 lỗ và reveal; T1 atlas; không sọc màu |
| Keepers OBB, hướng dài | danh nghĩa 36.4 × 12.3; 176° | osm_geometry | 36.334 × 12.075; 176.401° |
| Eave / hip / overhang | 4.0 / 28° / 0.6 | D9 | eave 4.000 trên nền phẳng; normals 28.000000–28.000000°; 0.6 |
| Veranda | 9 vòm, sâu 2.4 trong outline, quay về jetty | D9 | 9 ray qua lỗ thật T≥2; dot(jetty)>0; sâu 2.4 |
| Plinth | 3 bậc | design | ray đứng đo đúng 0.17 / 0.34 / 0.51; skirt chạm đất |
| Annex OBB / eave / cửa | danh nghĩa 27.8 × 10.1 / 3.6 / mỗi 3.4 | osm_geometry + design | 27.654 × 9.820; 3.600; đo tâm cửa đúng 3.4 |
| Yard OBB | danh nghĩa 19.4 × 16.9 | osm_geometry | OBB extract 19.233 × 16.871; collision bám outline ±0.5 |
| Yard wall / rail / gate / mast | 0.9 / 1.5 / 1.2 / 8.0 | design | 5 đoạn collision chừa gate; 8 m mọi tier; T0/T1 pole |
| Thiết bị / apron / path | 2 screen, 2 gauge / 1.5 / 1.8 | design | louvres 4 mặt; path vòng ngoài annex; drape bằng k.ground |

`y0` là minimum của 7 vị trí **gồm hai đầu mút mỗi cạnh** và tâm OSM. Sill/sàn trên plinth đặt tại max đất +0.51 để không chôn bậu; skirt nối các mẫu đất, không kẹp LAND_H. Nền 0, 15.2 và slope 0.1 đều được kiểm bằng buffer/ray. Slope báo `GROUND_SPAN keepers 3.702` và `annex 2.807` (>2.5 m), giữ số đo trong measurements.json. KeepClear được kiểm trên vertex: trong 40 m, phần cao hơn sàn +8 m chỉ thuộc trục tháp r≤4.2.

### BASE groundHeightNoDeck

| Footprint | Tại centroid | Min | Max |
|---|---:|---:|---:|
| tower | 2.352636 | 2.351158 | 2.354095 |
| keepers | 2.352608 | 2.345136 | 2.359545 |
| annex | 2.365910 | 2.361266 | 2.370228 |
| weather_yard | 2.371416 | 2.367604 | 2.374913 |

## LOD và ngân sách

| TIER | Tris nền phẳng 0 | Tris terrain BASE | Calls | D9 cap |
|---|---:|---:|---:|---:|
| 0 | 1106 | 1270 | 5 | 9000 |
| 1 | 3052 | 3216 | 6 | 9000 |
| 2 | 7173 | 7337 | 6 | 25000 |
| 3 | 7799 | 7963 | 6 | 25000 |

T0≤T1≤T2≤T3; T1 materials ⊆ T3; không NaN/Infinity, normals đơn vị, index hợp lệ, hash buffer lặp lại giống nhau. T3 đầy đủ; T2 dùng seg/HI; T1 slit/vòm atlas và rail ~0.9 m; T0 giữ massing và pole khí tượng. Canvas ashlar/atlas tự vẽ, lazy khi build; import mới toàn graph sau register tạo **0** canvas/OffscreenCanvas. Palette ds.* có trong D9; không dùng fallback thiếu token.

Overlay pin đo ×1.05, chặn bởi D9: T3 `8362`, T1 `3377`, calls `6`. Cả `lm_check hondau --both` và toàn bộ registry đều exit 0.

| TIER | TOTAL có overlay | LM_TOTAL_BUDGETS | TOTAL_HEADROOM |
|---|---:|---:|---:|
| 3 | 289837 | 300000 | 10163 |
| 1 | 128357 | 130000 | 1643 |

## Đèn và bàn giao M2

API `createHonDauLight({THREE,tier,mobile,at})` trả group, lamp.emissiveIntensity số, beam.pivot/beam.mat.opacity ghi được, update và dispose idempotent. Hai cone đối nhau trong **một geometry**, dài 120 m, nghiêng −0.06, vòng 20 s; đúng 6 lần quét/60 s tại 0°/90°/200°. T0 có 6 pulse glow/60 s. Additive, depthWrite/fog false; warm-white theo target 4200 K của D9, Builder.light trên kính.

| TIER | Light tris | Mobile tris | Calls |
|---|---:|---:|---:|
| 0 | 38 | 38 | 2 |
| 1 | 40 | 40 | 2 |
| 2 | 132 | 120 | 2 |
| 3 | 150 | 150 | 3 |

T3 core+beam+halo; T2 core+beam (mobile 10 segments/cone); T1 core+sweep card; T0 core+glow. Dispose thu hồi geometry/material/texture riêng, không dispose quad Sprite dùng chung.

`overlay/register_overlay.diff` chỉ là đề xuất ngoài checkout. Nó thêm module/budget/opt-in/TARGETS với title VI/EN từ D9; default lmActiveList vẫn loại hondau. Legacy predicate gỡ group tháp, group pier giả [hx−14,hz+4], 3 cặp mesh cây và collider [13999,21128,3.2]. M2 giữ compound site và vùng keepClear, gắn flag Đồ Sơn sau freeze; áp hook tại publish cho cả eager và late:

```js
if(e.name==='hondau'&&!world.hondauLighting){
        const {createHonDauLight}=await import('./ds_hondau_light.js');
        const light=createHonDauLight({THREE,tier:TIER,mobile:IS_MOBILE,at:p.info.lantern});
        scene.add(light.group);world.hondauLighting=light;
        world.lighthouseLamp=light.lamp;world.lighthouseBeam=light.beam;
        world.updaters.push((dt,time)=>light.update(dt,time));
      }
```

Teardown world gọi `world.hondauLighting?.dispose()` cùng lifecycle updaters. M2 chịu phần tích hợp terrain/forest/sign/flag; asset này chưa chạy trong world mặc định, không dựng jetty way/1487083189.

## Ảnh native Apple / xem hình

GPU thực: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. Tất cả chụp headless qua gpulock (một lease Apple), qa=1&qaTier=N; không dùng renderer phần mềm cho bằng chứng GPU. Mỗi PNG 1500×1000 gồm NE/SE/SW/NW ở 70 m, pitch 15°, lantern close-up, hướng Bến Nghiêng D9 [11831,18925] tại 400 m. Ground QA là mound 6 m, sky trung tính; đêm dùng nightMaterial, key tối và light tại 2.5 s.

| Yêu cầu tier | Mode | Tier thực | Min tile luma stddev | Errors | Artifact |
|---|---|---:|---:|---:|---|
| 1 | day | 1 | 33.736 | 0 | `hondau_t1_day.png/json` |
| 1 | night | 1 | 12.815 | 0 | `hondau_t1_night.png/json` |
| 3 | day | 3 | 32.317 | 0 | `hondau_t3_day.png/json` |
| 3 | night | 3 | 12.290 | 0 | `hondau_t3_night.png/json` |

Đã xem các PNG, gồm thêm `yard_detail_t1_day.png`/`yard_detail_t3_day.png`; ghi `look_notes.md`. Giữ coursed ashlar, không sọc đỏ/trắng, chữ, logo hay tên thương mại; các bậc/vòm/lantern đọc rõ. Đây là review kỹ thuật, không phải phê duyệt thẩm mỹ của chủ dự án. `capture_sources_before.json` và `capture_sources_after.json` chốt SHA nguồn chụp giống nhau.

## Kiểm thử và regression

- A0: 14 contract + 2 input hashes PASS; CLAUDE.md, KNOWLEDGE §3/§5b/A10 và D9 §1/§5.1/§5.7/§7.1 đã đọc.
- A1: census trên BASE trước sửa; ground bảng trên; không có edit ngoài WRITE_SET.
- A2: `node --test --test-concurrency=1 tests/lm/m2l1_hondau.test.mjs` và cùng lệnh với `--import ./tests/net/register.mjs`: 5 pass / 0 fail / 0 skip mỗi mode. Base đỏ trước dựng đúng `M2L1 tower top NaN` (`base_red.tap`); detached BASE cũng tái hiện sentinel (`base_final_test_red.log`). Các counterfactual bậc, mast T0, sampling, spacing giữ trong *_red.log.
- A3: `node tools/doson/lm_overlay.mjs --module ds_hondau.js --key hondau --out E/overlay`: riêng Hòn Dấu và tất cả LM PASS; test INERT sau overlay PASS; worktree tạm được gỡ.
- A4: bốn lệnh `gpulock.mjs run -- node tools/doson/lm_shot.mjs ...` exit 0, Apple, đúng tier, errors=0, mọi tile stddev≥4.
- A5 fixed 9-file list: 95 pass / 1 fail / 0 skip; lỗi A10 hash helper trùng nguyên assertion block trên detached BASE sau chuẩn hóa root/time (`base_comparison.json`). `check_i18n_js --ci`, `ci_brand_grep`, `lm_check --both` exit 0; 0 finding mới trong js sở hữu. lm_check registry chưa đăng ký giống BASE sau bỏ root/buildMs (`lm_check_base_comparison.json`).
- Selector gốc quyết định FULL vì fixture được 43 test đọc (>40). **SELECTOR_FULL_SKIPPED** theo host rule 13/11; `selection.json` giữ nguyên quyết định thật, không đổi thành full=false. Dùng API reach/modes/stem của chính selector để chọn riêng từng tệp, union **380/1661**, không chạy toàn suite. Hai controller 2400 s giữ đầy đủ log; các nhóm hoàn tất được giữ nguyên; 235 file server được chạy lại qua 3 shard hữu hạn song song, từng shard Node concurrency=1. Thời gian ms trong footer tổng hợp là tổng thời gian các nhóm hoàn tất, không phải thời gian đồng hồ của ba shard song song. Test browser do selector chọn chạy headless; gate mới vẫn hermetic Node.

```text
TEST_SELECT pass=3682 fail=28 files=380 ms=4901410 skip=16
```

Các lỗi kế thừa/flaky được đối chứng trên BASE cùng input/dependency, không sửa test cũ:

| Tệp | Phân loại | Số ca đỏ trong control candidate |
|---|---|---:|
| `server/test/i1a_economy.test.js` | base/env | 1 |
| `server/test/i1e_internal.test.js` | base/env | 1 |
| `server/test/nx140_gateway_seq_fuzz.test.js` | base/env | 0 |
| `tests/fix2fu_watchdog.test.mjs` | base/env | 3 |
| `tests/nx86_mackit_negative_fixture.test.mjs` | base/env | 4 |
| `tests/pages/build_pages.test.mjs` | base/env | 1 |
| `tests/pages/glb_parts.test.mjs` | base/env | 1 |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | base/env | 3 |
| `tests/qa/nx265_d13_evidence.test.mjs` | PASS_ON_RERUN | 0 |
| `tests/ui3_fonts.test.mjs` | base/env | 1 |
| `tests/v2/i1e_activation.test.mjs` | base/env | 1 |
| `tests/v2/nx07_migration_scope.test.mjs` | base/env | 2 |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | base/env | 4 |

NX83 giữ nguyên assertion và danh sách diagnostic issues khi bỏ PID/path/thời gian/digest TAP biến thiên. NX140 tái hiện đủ ba assertion trên BASE, gồm `child-rss-ceiling` ở `resource-baseline`; lần control candidate riêng sau đó pass (flaky trên shared host). I1a thiếu `/work`, I1e đọc `/proc/self/task/<PID>/children`; chỉ chuẩn hóa PID khi so sánh. NX265 pass khi chạy lại ở cả hai cây.

Chi tiết: `selected_base_comparisons_final.json`, raw *.events.json/log, `regression_exits.json`, `selector_aggregate.json` và logs/shard plan. Các fixture /proc giữ child được dọn chỉ sau khi ghi ancestry + cwd + PID identity; bằng chứng `owned_cleanup_*.json`/`*.owner.json`. Không signal PID job khác; không giải phóng port hoặc xóa temp không sở hữu.

## Phạm vi, gaps và tự duyệt

Tám tệp mới; Incidental: **none**. Không sửa assertion, registry, target, tool text scan hoặc nội dung chung để làm gate xanh. `self_review.md` ghi PASS/FAIL + command + evidence cho TASK 1–5 và A0–A6. Commit chỉ WRITE_SET, trên mac/M2L1, thông điệp Việt và trailer theo yêu cầu; không push/deploy.

Gaps bàn giao: chưa tích hợp flag/terrain/cây/biển Đồ Sơn vào game (đúng phạm vi không đăng ký); không có ảnh thực địa hay duyệt chủ dự án; ảnh là scene QA cô lập. Regression Mac kế thừa được liệt kê, CI Linux sau merge kiểm lại. Không còn gap bắt buộc của asset khi STATUS là GO.

## M2L1 (2026-11-13)

- Đếm 7 mẫu cạnh phải gồm hai đầu mút và dùng centroid OSM; không nhầm 7 khoảng chia. Nền cao dùng datum tuyệt đối, không LAND_H clamp.
- Bậc plinth phải là các tread ring nhìn thấy, không giấu trong core; ray đứng bắt được sai số này. Atlas overlays cần depth bias ở góc 400 m, và material JSON giữ bias qua worker.
- Trang QA bind uniform của nightMaterial riêng để không kéo đồng hồ/asset game; ghi console/network error tới sau cleanup. Lưu SHA nguồn trước/sau lượt chụp.
- Overlay opt-in chỉ ở worktree tạm; hook đèn tại publish nối lại đúng API world cho cả eager/late. Giữ raw FULL/timeout/base-env evidence và hoàn thành phạm vi đã chọn, không giả footer xanh.

STATUS: GO
