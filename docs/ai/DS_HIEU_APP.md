<!-- SINH BỞI DeepSeek (deepseek-flash) qua tools/ai/ds_understand.mjs — 2026-10-18. Chưa được Claude kiểm chứng toàn bộ: xem điểm kiểm tra trong docs/ai/SO_TAY_CHUNG.md §3. -->
# DEEPSEEK HIỂU APP — HẢI PHÒNG 3D

**Bản đồ tổng hợp** (gộp 4 bản hiểu: `dung-hinh` 38 tệp · `loi-game` 47 tệp · `may-chu-cong-cu` server/tools/ops/Docker · `tai-lieu` 41 tệp)

> **Phạm vi & độ tin cậy.** Tài liệu này tổng hợp những gì **đã thấy trong mã/tài liệu được gửi**. Các tệp **chưa được gửi hoặc chỉ thấy lời gọi**: `js/world.js` (~11k dòng, chỉ thấy chú thích/lời gọi), `js/main.js` (một phần), `js/facade_atlas_worker.js`, `js/xsection.js` (một phần), `js/roadgraph.js` (một phần), `js/rbdata.js`, `js/claims.js`, `js/panoclear.js`, `js/props_evidence.js`, `js/treemap.js`, `js/cellfacade.js`, `js/device.js` (một phần), `js/qagate.js` (một phần), `js/herokit_data.js`. **`docs/multiplayer/SERVER.md` bị lá chắn chặn** (nghi chứa IP mạng nhà) → mọi điều về nội dung tệp đó là "chưa biết", trừ phần được trích ở tài liệu khác. Chỗ suy đoán ghi rõ **(chưa chắc)**.

---

## 1. App là gì, đang ở trạng thái nào

### 1.1 App là gì
- **Game web 3D** dựng thành phố **Hải Phòng tỉ lệ 1:1** bằng **three.js**, chạy trên trình duyệt; dữ liệu hình học lấy từ **OSM** (đường, sông, công viên, cầu) + **footprint Overture/Google** (nhà) + **551 ảnh pano Street View** (mặt tiền, biển hiệu, cây, đồ phố, vạch kẻ).
- Có **multiplayer tuỳ chọn** (WebSocket qua Web Worker), máy chủ Node.js chạy **Docker trên máy chủ dự án** (Ryzen AI 9 HX 370, 12C/24T, 31 GB), ra Internet qua **Cloudflare Tunnel** (không mở cổng modem).
- Client tĩnh đăng trên **GitHub Pages**; asset nặng (GLB/HDR/KTX2) trên **jsDelivr ghim SHA** + `raw.githubusercontent` cho tệp >20 MB; **Service Worker** cache riêng asset nặng.

### 1.2 Trạng thái (theo SỔ TAY CHUNG + tài liệu)
- **Đồ hoạ Đợt 1–5 đã live** (SỔ TAY ghi "Đợt 5 đồ hoạ live" 15/10). Đã có: nhà thật theo footprint (~**43.372 nhà**), mạng đường đầy đủ, cầu HVT/vòm xoắn, bờ kè, cây 12 loài + mùa phượng, đồ phố, đời sống phố, giao thông theo đồ thị, vườn hoa, postprocessing (AO + bloom đêm + ACES), bầu trời Rayleigh/Mie, nước phù sa.
- **Multiplayer GĐ1 live** (SỔ TAY 15/10): **MP-1** máy chủ, **MP-2** thấy nhau, **MP-2b** sẵn sàng chơi thử. Buổi chơi thử 15/10 qua quick tunnel: máy tính 20/20 bước, điện thoại 29 bước, RTT p50 **60–68 ms**. **`DEFAULT_SERVER` chưa bật** → mặc định **MP tắt** (`NET_DEFAULT_ON = false` trong `js/main.js`, phải khớp `js/net/config.js`).
- **Máy chủ chạy tự động**: 1 lệnh `mo-may-chu.ps1` dựng Docker (game + Postgres + portal + backup) + tunnel + tệp `hpworld_server_live.txt` (báo cho công cụ GPU biết đang có buổi chơi).
- **551 pano** đã audit (mâu thuẫn tài liệu: `AUDIT_RESUME.md` còn ghi 538/551 — **lỗi thời**, xem §7).
- **26 địa danh** (theo `landmarks.js`), ~22 trong vùng chơi (chưa chắc con số 22 — tài liệu ghi vậy, tôi chưa đếm mã).
- **8 NPC**, **3 nhóm nhiệm vụ** (hoa / nấu ăn / khám phá địa danh), **1 minigame** nấu bánh đa cua.
- **Đang chờ**: Giai đoạn 3 "Đời sống thành phố" (chờ chủ dự án chốt); **DS-1 tác tử DeepSeek tạm dừng 18/10** vì hạn mức Claude tuần thấp.
- **Sổ tay ghi DeepSeek mới nối 18/10**, ping OK, chưa có năng lực nào được kiểm chứng (bảng §3 sổ tay còn trống).

### 1.3 Tài liệu **lỗi thời** phải biết trước khi tin
| Tệp | Nói gì sai | Đúng hiện tại |
|---|---|---|
| `README.md` | "tỉ lệ 1:10, kính lúp 2,2×, 15 địa danh, 7 NPC, 432 tuyến phố, xe máy chạy đúng phố lớn" | 1:1 từ 2026-07-05, kính lúp đã bỏ, 26 địa danh, 8 NPC, ROADS_DT ~1.400+ way (chưa chắc con số chính xác), xe máy 16 m/s |
| `KNOWLEDGE.md` §3 | đi 5 / chạy 11 / xe máy 23 / thuyền 19; camera far 16000; fog 600–4200 | §10 sửa lại: **3,0 / 7,0 / 16 / 10**; far **3200** (TIER ≥ 2); fog **700–2600** |
| `audit/AUDIT_RESUME.md` | "538/551, còn 539–551" | Đã dùng **551 pano** (`audit_enriched.json`) |

---

## 2. Kiến trúc tổng thể

### 2.1 Cây thư mục (rút gọn, theo tài liệu + mã đã thấy)

```
repo/
├─ index.html, css/style.css, manifest.json, sw.js, vercel.json
├─ .github/workflows/deploy-pages.yml      # mirror → gh-pages, ghi version.json
├─ CLAUDE.md, KNOWLEDGE.md, README.md
│
├─ js/                                     # CLIENT three.js
│  ├─ main.js, world.js, boot.js, device.js, input.js, ui.js, i18n.js, qagate.js
│  ├─ terrain.js, xsection.js, roadgraph.js, roadnet.js, roadtex.js, roadmarks.js
│  ├─ mapdata.js, buildings_real.js, buildings_data.js, rbdata.js, footprints.js
│  ├─ parcels.js, anchorwalls.js, hedges.js, claims.js, clearance.js
│  ├─ citygen.js, facade_atlas.js, facade_atlas_worker.js, facade_evidence.js
│  ├─ herokit.js, herokit_data.js, cellfacade.js, cellsink.js
│  ├─ bridges.js, riverbank.js, water.js, landuse.js, landuse_data.js
│  ├─ props.js, props_evidence.js, streetlife.js, trees.js, treemap.js
│  ├─ shopsigns.js, brands.js, landmarks.js, landmark_polys.js
│  ├─ traffic.js, vehicles.js, character.js, models_kit.js, npcs.js, petals.js
│  ├─ daynight.js, skymodel.js, post.js, assets.js, instcull.js
│  ├─ quests.js, minigame.js, minimap.js, cinematic.js, audio.js
│  ├─ shared/   constants.js protocol.js quant.js codec.js grid.js clock.js
│  │            spawns.js move.js textfilter.js
│  ├─ net/      config.js session.js net.js net_worker.js interp.js correct.js
│  │            remote_avatars.js nametags.js telemetry.js
│  └─ ui/chat.js
│
├─ server/                                 # MÁY CHỦ Node.js
│  ├─ src/main.js app.js config.js log.js metrics.js alerts.js
│  ├─ src/net/transport.js                 # uWS (ưu tiên) hoặc ws
│  ├─ src/http/router.js
│  ├─ src/db/{db,migrate}.js + migrations/ # 001–009 foundation, 010–019 S2...
│  ├─ src/game/{world,aoi,encoder,sim,degrade,session,gateway,validate,
│  │            queue,tickets,resume,spawn,worldclock,ratelimit,persist}.js
│  ├─ src/chat/{index,lists,util}.js
│  ├─ src/api/{auth,join,moderation,netprobe,admin_edge_guard}.js
│  ├─ src/admin/{index,security,live,netprobe,invites}.js + admin/ (HTML/JS/CSS)
│  ├─ bots/{run,worker,scenarios,fakeserver}.mjs + lib/
│  ├─ ops/*.ps1, *.cmd, container-main.mjs, healthcheck.mjs, portal.mjs
│  ├─ ops/cloudflared/{Dockerfile,config.yml}
│  ├─ data/filter/*.txt                    # nguồn danh sách lọc chat
│  ├─ test/                                 # ~150+ test + test:pg
│  ├─ Dockerfile, Dockerfile.dockerignore, docker-compose.yml, package.json
│
├─ tools/                                  # GENERATOR + QA
│  ├─ process_osm.mjs + fetch_osm.sh + street_fit.mjs
│  ├─ process_buildings.mjs + fetch_overture.py + parcels_ev.mjs + bgeom.mjs
│  ├─ gen_facade_fp.mjs, check_herokit.mjs, rekey_herokit.mjs
│  ├─ gen_{treemap,roadmarks,props_evidence,facade_evidence,herokit,
│  │       landmark_polys,landuse,sv_coords,fp_nature}.mjs
│  ├─ pano_loop/ (compare, capture, score, montage, gen_shopsigns)
│  ├─ qa/ (launch, gpulock, gpu_watchdog, shoot, clearance, xsec, lmprobe,
│  │       lmfit*.py, rbview, glbsheet, models, trees, views_*, mp_*)
│  ├─ streetview-capture/, gg_image_grabber/, meshy_input/
│  ├─ diag.mjs, tour.mjs, perf.mjs, perfbudget.mjs, memleak.mjs, mobile.mjs
│  ├─ check_assets.mjs, waterbfs.mjs
│  └─ ai/ (ds_min.mjs — nối DeepSeek + lá chắn)
│
├─ docs/
│  ├─ KICHBAN_1946_1955*.md, KICHBAN_SANXUAT.md, HOI1..4_PHANCANH.md
│  ├─ ai/DEEPSEEK_SPEC.md
│  └─ multiplayer/ (KE_HOACH.md = BẢN CHỐT, ARCH.md, GAMEDESIGN.md,
│                   MP1_SPEC.md, MP2_SPEC.md, VAN_HANH.md, SERVER.md,
│                   codebase_hooks.md, research_*.md)
│
├─ audit/  (audit_done.json, audit_enriched.json, pano_index.json, pano_index2.json,
│           facade_fp.json, game_inventory.json, gap_analysis.json,
│           table_payload.json, hp_pano_audit.html, pano_compare.html,
│           engulf_cams.json, AUDIT_RESUME.md)
└─ C:/Users/Admin/hp-world-work/            # ảnh QA lớn, dữ liệu bền ngoài repo
```

### 2.2 Luồng khởi động (`main.js` — top-level await)
1. **Probe WebGL trên canvas TẠM** (không `getContext` trên canvas game — làm mất attribute) → nếu không có, thay `<body>` + throw.
2. `WebGLRenderer({antialias:false, powerPreference:'high-performance'})`; `setPixelRatio(TIER>=3 ? min(DPR,1.5) : 1)`.
3. `installToneMapping(renderer)`, `exposure = 0.92` (daynight ghi đè ~1 Hz), `attachSkyRenderer`.
4. `shadowMap.enabled = !WEAK_GPU` (WEAK_GPU = TIER ≤ 1).
5. `camera = PerspectiveCamera(60, aspect, 0.3, TIER>=2 ? 3200 : 6000)`; `attachRenderer(renderer, camera, scene, () => scenePass?.sceneRT)`.
6. Composer nếu `GFX.post` (TIER ≥ 2): `SceneAOPass` (MSAA) + `UnrealBloomPass` (256², threshold 0.9) + `FinalPass`.
7. Lắng `webglcontextlost/restored`, `resize`.
8. Service Worker (chỉ `https`; đăng ký ngay nếu `complete`).
9. `initInput`, `ui.initUI`, `setLang('vi')`, `initMinigame`, `bindQuestUI`, `loadProgress`.
10. Multiplayer **chỉ import nếu có `?server=` hoặc `localStorage.hp3d.server`**; `resolveServer() → createNet(...)`.
11. `boot = createBoot(); boot.armStart(startGame, () => audio.initAudio())` — **audio chỉ tạo trong cử chỉ bấm**.
12. `await workerReady()` → `boot.step('code')` → `world = await buildWorld(scene, boot.step)` (**~17–35 s**).
13. Gỡ GLB đến muộn → `world.freezeStatic(shadowOn)` → gắn lại → `boot.step('actors')`.
14. `dayNight`, `petals`, `buildLandmarkSigns(inPlayArea)`, `buildNPCs`, `createVehicles`, `footprintIndex`, `createTraffic`, `attachFlowers`, `initMinimap`.
15. `player = makeHumanoid({hat:'cap'})`; `SPAWN = {x: EXTRAS.square[0]-5, z: EXTRAS.square[1]+23}`; `pState`.
16. `net.attach({scene, world, camera, pState, player, vehicles, dayNight, surfaceY, place, dismountNow})`.
17. `animate()`, `renderer.compileAsync` (gắn RT `scenePass.sceneRT` trước), `boot.finish()` sau 2 khung.

### 2.3 Vòng frame (`animate()` mỗi RAF)
- `_ctxLost` → bỏ; `FRAME_DIV = 2` chỉ khi `IS_MOBILE && TIER <= 1`.
- `pumpAssetUploads` (chưa Bắt đầu: ngân sách 32 ms; sau: 1 texture/khung, texture ≥ 2048² cách ≥ 2 khung).
- `dt = min(clock.getDelta(), 0.05)`.
- Khi `started`:
  - Esc → đóng modal; E → `handleInteract()`; Space → nhảy/còi; `consumeJump` ở modal/cine.
  - `updateMounted` hoặc `updatePlayerOnFoot`; `clampToPlayArea`; `net.preFrame`; copy `player.group.position` (CORRECT có thể đổi).
  - `updatePlayerShadow` (di chuyển → tắt `castShadow`, blob bóng đậm; đứng yên > 0,35 s → bật lại).
  - Prompt tương tác **10 Hz**; nhặt hoa < 2,4 m (±3,5 m y); khám phá địa danh < 18 m.
  - `updateNPCs`, `world.updaters`, xe không cưỡi, `traffic.update`, `updateCamera` (hoặc `cine.update`), `net.frame`, `dayNight.update`, `traffic.setNight`.
  - `bloomPass.enabled = _bloomOK && night > 0.04`; `strength = night*0.6`; `threshold = 1.06/exposure`.
  - `petals.update`, `audio.updateAudio` + `tryHorn` (cảng), `autoQuality` (nếu không `_qPinned`), `updateNearCull`, `world.updateFarHide`, `autoRegisterInstances` (2 s thật) + `updateInstanceCull`, `updateAssets`, `drawMinimap` **10 Hz**.
  - Shadow refresh trần **0,22 s** (TIER 3) / **0,5 s** (TIER 2); sàn 0,1 s; `dayNight.shadowMoved()` sớm khi đi > 6 m hoặc quay > 0,3 rad.
- `world.updateDynMatrices()` (**bắt buộc trước render** vì `matrixWorldAutoUpdate=false`) → `composer.render()` hoặc `renderer.render`.

### 2.4 Dữ liệu sinh tự động & generator tương ứng
| Tệp sinh | Generator | Nội dung chính |
|---|---|---|
| `js/mapdata.js` | `tools/process_osm.mjs` (+ `fetch_osm.sh`, `street_fit.mjs`) | `WORLD`, `DT_BOX`, `MASK` (base64 bit-pack, ô 40 m), `RIVERS`, `WATER`, `BRIDGE_WAYS`, `ROADS_DT` (~1.400+ way), `PARKS`, `TREES`, `BEACHES`, `MEDIANS`, `LM_DIR/LM_SIZE/LM_FACE`… |
| `js/buildings_real.js` | `tools/process_buildings.mjs` | `RB01` (43.372 nhà), `RBR1` (chữ nhật), `RBF1` (vân tay mặt tiền `FP_FIELDS` 20 mảng u8), `RB_PARCELS` (tường/cổng), `RB_META` (`rbHash`, `count`, `rMax`, `rSyn`), `FLAG` (`SYNTH`, `EDIT`), `INFO`, `WALL_PALETTE`, `ROOF_PALETTE`, `EDGE/STYLE/ROOF`, `GROUND_H=3.9`, `FLOOR_H=3.3`, `PARAPET_H=0.9` |
| `js/facade_evidence.js` | `tools/gen_facade_evidence.mjs` | `FEF`/`FEZ` cờ, `FE_OBS` (stride 5), `FE_PANO` (stride 4) |
| `js/treemap.js` | `tools/gen_treemap.mjs` | Loài cây + kích thước thật theo pano |
| `js/roadmarks.js` | `tools/gen_roadmarks.mjs` | Vạch kẻ, nhãn ảnh (`LABELS`) |
| `js/props_evidence.js` | `tools/gen_props_evidence.mjs` | Bằng chứng xe đỗ/đồ phố |
| `js/herokit_data.js` | `tools/gen_herokit.mjs` | Công trình đặc trưng theo pano (`HERO`) — LỆNH DUY NHẤT `node tools/gen_herokit.mjs audit/pano_read_v1 audit/fp_plan.json` (keep mặc định = `audit/herokit_keep_v1.json` cam kết: hero cũ ở nhà ảnh mới không phân loại lại; `check_herokit` so băm tệp keep). `rekey_herokit` chỉ để DỰNG LẠI tệp keep |
| `js/landuse_data.js` | `tools/gen_landuse.mjs` | Raster sử dụng đất 2048²×2 m, nén trong worker |
| `js/shopsigns.js` | `tools/pano_loop/gen_shopsigns.mjs` | `SHOP_SIGNS` — chữ biển thật (~**1.154** — còn tranh cãi 954, xem §7) |
| `js/landmark_polys.js` | `tools/gen_landmark_polys.mjs` | Đa giác địa danh |
| `js/sidewalks.js`, `panosides.js`, `panoclear.js`, `housemap.js` | các `tools/gen_*` tương ứng (chưa chắc đủ tên) | Vỉa hè, hướng nhà, camera pano bị che, bằng chứng nhà theo pano |
| `audit/facade_fp.json` | `tools/gen_facade_fp.mjs --collect audit/pano_read_v1 audit/fp_plan.json` | "Vân tay mặt tiền" — v2 từ 4.385 ảnh đọc (W6-C 21/10): + `open[]` đất trống/tường/rào, + cột `gsub` ngành trệt |

> **Luật:** mọi tệp trong bảng trên **cấm sửa tay**; sửa generator rồi chạy lại. `js/anchorwalls.js` (`CB_WALLS`) không rõ sinh hay tay — nếu đổi phải chạy lại `process_buildings.mjs`.

---

## 3. Thế giới & dữ liệu; dựng hình & hiệu năng

### 3.1 Hệ toạ độ & địa hình
- **Gốc**: `LON0=106.68182, LAT0=20.85750` — tâm Nhà hát lớn (OSM `way/242055606`).
- **1:1 mét thật** từ 2026-07-05; `UX ≈ 104.030 m/°` (`111320·cos(LAT0°)`), `UZ = 110574`; **+x = Đông, +z = Nam**.
- `WORLD` ≈ `{minX:-6900, maxX:48000, minZ:-6800, maxZ:24800}` (~55×32 km); `MASK` ô 40 m.
- **`BUILD_RADIUS = 1600`**, **`PLAY_RADIUS = 1588`** (−12); `inPlayArea = r <= PLAY_RADIUS-2`.
- **`LAND_H = 2`** (thành phố phẳng, trừ cầu/dốc), `SEA_FLOOR = -4`, `TB_LEVEL = 1.1` (sông Tam Bạc nội đô nâng 1,1 m).
- Mặt cắt: `ROAD_TOP = 0.11`, `CURB_RISE = 0.14`, `SIDEWALK_TOP = 0.25`; `ROAD_W={p:13,s:10,t:8,r:5.5,w:3.5,h:3}`, `SIDEWALK_W={p:3.64,s:3.5,t:3.0,r:2.0}`; `treePitLine = hw + min(0.75, sw*0.3)`.
- Hàm địa hình: `groundHeight`, `groundHeightNoDeck`, `waterSD`, `riverFactor`, `landAt`, `waterLevelAt`, `nearestRiverPoint`, `findShore`, `surfaceY`, `spawnY`, `deckHeight`; `groundHeight = max(NoDeck, deckHeight)`; `isWater = NoDeck < 0.25`.

### 3.2 Chuỗi dữ liệu lớn
| Pipeline | Chuỗi |
|---|---|
| **Bản đồ** | `fetch_osm.sh` → `osm_*.json` → `process_osm.mjs` → `street_fit.mjs` (đo mặt cắt + dịch tim theo 551 pano, `WIDTH_OVERRIDES`) → `js/mapdata.js` → `terrain.js` / `world.js` / `landmarks.js` |
| **Nhà** | `fetch_overture.py` → `ov_buildings.csv` (~21 MB, **gitignore nhưng cần**) → `process_buildings.mjs` (12 bước: dịch nguồn, lọc nước/bãi, khử trùng, cắt hành lang `facadeLine` **dùng `flR = min(facadeLine way, facadeLine cấp)`**, kéo mặt tiền ≤1,5 m, chia lô 3,8–6 m, kéo sâu ≤~20 m, lấp khe `SYNTH` có bằng chứng, lõi `COV_TARGET=0.77`, chữ nhật hoá, chồng lấn, kiểm hợp lệ, gắn pano, chọn kiểu/tầng/mái/màu, PCA edges) → `encodeRB` (kiểm `strictSimple` + diện tích ≥5,9 m²) → `js/buildings_real.js` + `RB_PARCELS` |
| **Pano → chi tiết** | `audit/audit_enriched.json` → `gen_facade_evidence` / `gen_shopsigns` / `gen_roadmarks` / `gen_treemap` / `gen_props_evidence` / `process_buildings` (bước 10/10b) |
| **Đọc ảnh** | `ds_pano_read.mjs` (giờ thấp điểm) → `audit/pano_read_v1/` → `gen_facade_fp --collect` → `audit/facade_fp.json` v2 → `process_buildings` (vân tay, ngành trệt, bước 9e phủ quyết nhà SINH theo ảnh) |
| **Hero** | `audit/pano_read_v1` + `audit/fp_plan.json` → `audit/herokit_keep_v1.json` → `gen_herokit` → `herokit_data.js`; khi `buildings_real` đổi → chạy lại `gen_herokit` (cùng lệnh) → `check_herokit.mjs` (diag gọi trước khi mở trình duyệt; chặn nếu `rbHash` lệch) |

### 3.3 Dựng hình chi tiết
- **`citygen.buildRealFabric(scene, ctx)`** — "trái tim dựng phố":
  - Lọc nhà: ngoài `ctx.maxR`, `ctx.reject`, `panoHit` (<0,5 m), `claimAt`, `claimOverlapFrac > 0.2`, `gh < LAND_H-1,2` (nước).
  - Ô dựng: `FAB_TILE=450`, `DET_TILE=300`, `NEAR_TILE=300`; bán kính `DET_R=220/380`, `DET_RMAX=1650`, `NEAR_R=120`.
  - Va chạm lưới `CG=16`; `fabricCollide(p,r)` đẩy khỏi đa giác, thử cạnh gần nhất không dẫn sang nhà kề, kẹt → xoắn ốc ≤ 60 m.
  - Shader: 1 `MeshLambertMaterial` `vertexColors` + atlas; thuộc tính `aFac` (seed, kind|flags, style|cell, floors), `aFp`; **module tầng trệt chọn bằng hash nguyên `ihash/pidx` — phải khớp từng bit với `groundModule()` JS** (dùng dựng hộp biển 3D); đêm dùng `emissive.r` × `HP_UNLIT_K` (post.js).
  - Sau upload buffer, **thả CPU array** (`?fabfree=0` giữ lại); **cấm** `computeBounding*` / raycast / đọc `.array` trên mesh phố (`raycast = noop`).
  - Mất/khôi phục context → dựng lại bằng `gen(...)`.
- **`facade_atlas.js`**: atlas mặt tiền/mái/chi tiết thủ tục 2048×3584 hoặc 1024×1792, **111/112 mô-đun**; alpha = mặt nạ 255/191/128/64/0; `MOD[name]=index` cố định, thêm mới **ở cuối**; `SIGN_EXT` (2,95–3,85 m) là hợp đồng với `citygen`; worker ưu tiên `facade_atlas_worker.js`, lỗi → vẽ đồng bộ.
- **`herokit.js`**: dựng khối 3D công trình đặc trưng (chùa, chợ, ngân hàng, khách sạn, trường, cây xăng, hàng cột…) vào buffer `M` + `DT`; dùng `heroAt/heroProg/heroFlags`, `gapOf` (khoảng lùi vỉa) để không lấn lòng.
- **`roadnet.js`**: đồ thị nút (T-snap ≤ 6,5 m, X-cross bỏ cắt < 25°, tách tầng cầu), `RANK`, `CORNER_R`; gom cụm nút (đoạn nối ≤ min(14, hw1+hw2+3), đường kính ≤ 26 m); đa giác nút giao bo góc; vạch kẻ trong shader; `surfaceAt`, `nearJunction`, `signals`.
- **`bridges.js`**: mặt cầu nâng + dốc xoắn HVT, lan can/trụ, vòm thép (`RIB=16, H=38, TILT=0.24, DEP=3.6, NT=40`), dây treo, tháp thang máy, cầu phẳng; `makeDeckIndex` (`STEP_UP=1.2`), `nearestAt/topAt/covers/crossesParapet`; **không trả mesh** (freezeStatic gộp).
- **`riverbank.js`**: nắn lưới nền bờ ±0,72 ô; tường kè (`WF=-0.7`, `TOP=LAND_H+0.25`); phân loại `prom/strip/wild`; dải dạo caro, lan can gang, đèn gang, hoa giấy, thuyền; xuất `vergeAt/promSide/keep`.
- **`props.js`**: ô `CELL=3`; cột điện 31–40 m (lõi cũ 23–29 m) + 1 `LineSegments` dây; xe máy đỗ theo mức bằng chứng `LEVEL`; ô tô đỗ sát bó vỉa (`curbLine−0,95`); người đi GPU `aPath`, đứng/ngồi, cụm tĩnh; cull riêng `CULL[]`; `update(camera)` móc `scene.onBeforeRender`; trả `parkedCars`, `stalls` cho `traffic.js` né.
- **`streetlife.js`**: `marketLevels(P)` 0–3; dù/bạt/sạp/mẹt/sọt/bạt đất/ghế đẩu, người bán/khách; hàng tràn theo `SHOP_SIGNS` (`signCategory`); cờ nhà, băng rôn, cổng chào, dây leo; **luật camera pano**: `CAM_R = CLEAR.PANO_R + 0.05`.
- **`trees.js`**: 12 loài (`SP`), kit gần/xa cùng material/program, hero GLB chỉ mùa phượng; `SPX` kích thước thật; `plantStreetTrees` chọn loài theo pano **trên chính phố đó** (`panosOnRoad`); `facadeFit` ép nửa tán phía tường (`SQ_MAX=0.72`, `FACADE_CLEAR=1.5`); `bloomShare(doy)` đỉnh ~5–7, ngoài mùa 0,02; `HERO_SEASON=0.45`; `DEFAULT_DOY=277` (4/10), ghi đè `?date=`/`?month=`; **`plant()` không tự thêm collider** — người gọi tự `addCollider`.
- **`traffic.js`**: `buildRoadGraph` từ `world.trafficRoads()` hoặc `ROADS_DT`; "bong bóng" `RB/TIER`, tái sinh vành `SPAWN_MIN=130`; `CAP`, `DENS`, `VMAX` theo cấp; đi làn phải, ưu tiên thẳng/đường lớn, cấm quay đầu trừ cụt, bám đuôi, `avoidPlayer`, `pushOut`; cầu nâng: một chiều, không người đi bộ; **`InstancedMesh` phải `userData.noCull`, `raycast=noop`, `boundingSphere` đặt tay; bộ đệm instance xoay vòng 3 bản (`NSET=3`)** (ghi đè bộ đệm đang vẽ làm mất 5–9 fps trên Radeon 890M/ANGLE).
- **`landuse.js`**: raster 2048²×2 m, giải nén trong worker; `luUnfilter/luCompose/luGenDetail` được `toString()` vào worker → **phải tự chứa, không closure ngoài**; shader chỉ gọi `luClass` **một lần** (nhiều lần → +1,2 s biên dịch HLSL); không có `DecompressionStream` → chỉ màu đỉnh.
- **Địa danh GLB**: `LM_FIT`/`LM_OUTLINE` đo bằng `tools/qa/lmfit*.py`; **LUẬT MẶT ĐỨNG**: trục ngang lệch ≤ 10% so với `sy`, chỉ chiều sâu được giãn ≤ 1,5; **Nhà hát Lớn `sx=sy=sz=21` scale đều** (chân dung Bác không được méo, KNOWLEDGE §5.6).
- **`cellsink.js`**: chặn `scene.add/addCollider/FEATURED_CLEAR/makeTex` cho khối ô dựng tay; `commit()` gỡ nhà chung chung trùng footprint thật, giữ công trình danh tính + `claimBox('cell')`; `makeTex` là **lười**; `commit()` chỉ một lần.
- **`clearance.js`**: cấm vật đứng trên lòng đường / lấn `facadeLine` / < 3 m camera pano; dời mượt (`solveShift`) hoặc gỡ; `releaseClearance()` xoá `_st` — **chỉ gọi sau khi props/cây xong, trước `freezeStatic`**.

### 3.4 Hiệu năng & LOD
- **`device.js`**: `TIER 0..3`, `GFX`:
  - `post = TIER≥2`, `msaa = TIER≥2?4:0`, `ao = TIER≥2`, `aoSamples = 12/8`, `shadowMap = 2048/1024`, `shadowBox = 110/70`, `envSize = 128/64`, `clouds = TIER≥1`.
  - `FRAME_DIV = 2` **chỉ khi** `IS_MOBILE && TIER ≤ 1` (cảm ứng ≠ máy yếu).
- **Camera**: far 3200 (TIER≥2) / 6000; fog 700–2600 (TIER≥2, LITE giữ 400/2200 hoặc 220/1300 khi autoQuality nấc 3).
- **Asset** (`assets.js`): `PRELOAD_RADIUS = 320/950`, `PRELOAD_PARALLEL = 1/4`, `STREAM_PARALLEL=1`, `FETCH_PARALLEL=1/4`, `MOBILE_TEX_MAX=512`, `DETAIL_MAP_PX=64`, `LOD_NEAR=250`, `LOD_FAR=280`, `LOD_TICK_MS=500`, `CAST_RADIUS=160`, `STRIP_BYTES=6 MB`, `ASSETS_SHA='8b8e42c'` (ghim jsDelivr), `OVERSIZE={baotang,quanhoa,lechan}` → raw.githubusercontent, `GLB_ENV_INTENSITY=0.5`, `SELF_LIT_NIGHT=0.42`.
- **LOD cục bộ**:
  - Cây: `NEAR_R=110/180`, `FAR_R=520/1000`, `HERO_R=150`, `HERO_SHOW_R=120`, `HERO_MAX=3`, `PANO_CLEAR=6`.
  - Giao thông: `RB=340/300/220`, `RW=230/150`, `DRAW_R=260/230/170`, `SPAWN_MIN=130`, `SPAWN_NEAR=12`.
  - Props: `NEAR_BIKE=50/40`, `FAR_BIKE=420/260`, `NEAR_CAR=60/50`, `MID_CAR=260/200`, `FAR_CAR=750/420`.
  - `instcull` 400 ms thật; `nearCull`/`farHide` dùng **đồng hồ thật**, đo tới mép ô (không phải tâm ô).
- **Gộp & freeze**: `freezeStatic` gộp Lambert có map/emissive (mrg/mrgm), tách mesh lớn theo ô T, làm phẳng, tắt `matrixAutoUpdate`; `userData.noMerge` bảo vệ citygen/cây/panel cầu/kè; `scene.matrixWorldAutoUpdate=false` → mọi vật động cần `userData.dyn` hoặc là con trực tiếp scene còn `matrixAutoUpdate`; **gọi `world.updateDynMatrices()` trước render**.
- **Draw call**: remote avatars **≤5**, nametags **1 mesh**, props/cây/giao thông dùng `InstancedMesh` + LOD; `pumpAssetUploads` upload theo dải 6 MB (tránh khựng 100–330 ms).
- **`AUTO_QUALITY`**: mục tiêu `min(60, REFRESH_HZ/FRAME_DIV)`; hạ bậc nếu `fps < 0.7·target`; mỗi bước phải chứng minh **tăng ≥20%** fps trong cửa sổ 4 s, không thì hoàn tác + khoá. Nấc: 0 = chưa hạ; 1 = tắt AO/bloom, PR ≤ 1.2, map 1024; 2 = map 512 + shadowSlow 2.5; 3 = nearView fog 1300 + ẩn tile > 1450 m. QA phải `__hp.pinQuality(true)`.

---

## 4. Gameplay hiện có

### 4.1 Di chuyển & camera
- **Tốc độ**: đi **3,0**, chạy **7,0**, xe máy **16**, xích lô **4,2**, thuyền **10** m/s; `GRAVITY=26`, `JUMP_V=6.5` (đỉnh ~0,8 m); `ACCEL.moto=3.6`, `brake=8`.
- **Camera**: `{yaw, pitch:0.34, dist:13}`, `dist ∈ [3,36]`, `pitch ∈ [-0.15, 1.25]`; boom chống xuyên tường chỉ khi `dist ≤ 40` (`fp.boom`).
- **Điều khiển**: WASD/Arrow, Shift chạy, Space nhảy/còi, E/Enter tương tác, Esc đóng, T hoặc `/` chat; chạm: joystick trái (>85% → chạy), nút ✦ tương tác, ⤒ nhảy.
- **Tương tác**: NPC < 4 m, biển < 9 m, xe < 5 m; `mount/dismount`; `dismount` tìm `freeSpot` 1,3/1,9/2,6 m → xoắn ốc ≤ 8 m → `forceDismount()`; thuyền cần `sameLevel`; `callMoto()` ưu tiên trước mặt 2,4 m → hông 1,6 m → xoắn ốc ≤ 6 m, không gọi được khi ở nước/cầu.
- `placePlayer(x,z,yaw)` → `forceDismount` nếu đang cưỡi, `cam.yaw = yaw + π`, `cam.snap = true`.

### 4.2 Xe & NPC
- **`vehicles.js`** `createVehicles(scene, groundHeight, waterHeight, spawns, resolveCollisions, opts)` → `{vehicles, update, spawn}`; TEMPLATES `motorbike`, `cyclo`, `boat`; bicycle model + `yawCap` chống lật.
- **`npcs.js`** `buildNPCs(scene, world, playRadius)` — **8 NPC** (tài liệu liệt kê `guide, coba, xichlo, captain, fisherman, catba, florist` = 7 tên → **chưa chắc con số 8**, có thể còn 1 tên chưa thấy). Chỉ dựng trong `playRadius-4`.

### 4.3 Địa danh, nhiệm vụ, minigame, UI
- **26 địa danh** (`landmarks.js`): id, x, z, name, text, fact; biển dựng qua `buildLandmarkSigns` lọc `inPlayArea`; khám phá < 18 m.
- **Nhiệm vụ** (`quests.js`): `pickFlower` (mục tiêu hoa = `min(10, số bông thực có sau attachFlowers)`), `completeFood` (minigame nấu bánh đa cua — 5 đúng / 4 sai theo mô tả), `discoverLandmark` (mục tiêu = số địa danh trong vùng chơi); lưu `hp3d.progress.v1`.
- **Minimap** (`minimap.js`): 210×165, `PPM=0.8`, `VIEW_M=380`, vẽ **10 Hz**, phong cách Google.
- **UI** (`ui.js`, `i18n.js`): toast/banner/prompt/dialogue/modal; ngôn ngữ `vi` mặc định; `?labels=0` chỉ để QA (người chơi luôn bật nhãn).
- **Chat UI** (`ui/chat.js`): `MAX_LINES=50`, menu Báo cáo/Chặn, bảng "người chơi quanh đây"; mọi chữ người chơi chèn bằng `textContent` (**không `innerHTML`**).

### 4.4 Thế giới sống
- **Ngày/đêm** (`daynight.js`): `DAY_LENGTH=1440 s` (**1 giờ game = 1 phút thật**), `START_HOUR=9`; mặt trời thiên văn HP (~5:50 → 17:40, đỉnh ~64°); `LIGHT` gồm fog, exposure, hemiScale, moonE/moonAmb, cityAmb, cloud, signGlow…; `syncTo(dayT)` nắn theo máy chủ (không dùng setter `t` mỗi khung); PMREM bake ~3 s.
- **Hoa phượng** (`petals.js`): 170 hạt, `RANGE=6.5`, `TOP=9`; `bloomNear` điều tiết.
- **Âm thanh** (`audio.js`): `initAudio` **chỉ trong cử chỉ bấm**; `tryHorn` ở cảng.
- **Lưu tiến trình**: `hp3d.progress.v1`; `hp3d.quality`; `hp3d.bootProfile.v1`; `hp3d.gpuHint`; `hp3d.server`.

### 4.5 Query param & hook
- `?fabric=proc|real` (mặc định real), `?quality=full|lite|auto`, `?time=14.5|14:30|0.6` + `?timefreeze=1`, `?labels=0`, `?aq=0`, `?qa=1`, `?server=wss://…`, `?fabfree=0`, `?date=`, `?month=`.
- `window.__hp` (QA): renderer/scene/camera/THREE/tier/gpu/setPR/bloomPass/dayNight/enableNearView/instanceCullStats/vehicles/mount/player/net/world/pState/traffic/footprints/PLAY_RADIUS/camOcclusion/pinQuality/diag/teleport/setTime/post/timing/aerial/glbs/gh/pick…
- `window.__cine`: free/mark/playMarks/play/demo/startRec/stopRec/recordDemo/stop.
- **`__hp.pState/world/vehicles/net/...` trả `null` khi online + không `qaOn`**; `teleport` bị từ chối.

---

## 5. Multiplayer

### 5.1 Kiến trúc
- **Gateway ⇄ Zone sim ⇄ Postgres**; gateway giữ **bản sao toàn thế giới** để nhìn xuyên zone (theo ARCH — GĐ1 đang chạy 1 zone, chưa chắc đã có nhiều zone).
- **AOI**: ô **128 m**, `ORIGIN=-1600`, `N=25` (625 ô), 3×3 lân cận; bán kính mềm **120/160 m**, `NEAR=40`, `CAP=96` bản ghi/snapshot, **budget 1.100 B**, ENTER ≤ 24/client.
- **Nhịp**: sim **20 Hz**, snapshot **10 Hz**, STATE **15 Hz đi / 2 Hz đứng**, `PING_FAST_HZ=2` (10 s đầu) rồi 1 Hz.
- **Lượng tử**: x/z u16 **5 cm**, y u8 **0,25 m** (max 63,75), yaw u8 2π/256 (1,41°), spd u8 0,125 m/s (max 31,875), vel 0,25 m/s.
- **Giao thức** (`shared/protocol.js`): `PROTO_VERSION=1`; C2S `HELLO, STATE, ACTION, CHAT, PING, REPORT`; S2C `WELCOME, READY, SNAPSHOT, NAMES, EVENT, STATS, CHAT, SYSTEM, PONG, CORRECT, WORLD`; `CHANNEL` (TRẦN `PARTY` reserved GĐ4), `SYS`, `CLOSE`, `KICK_REASON`, `CORRECT_REASON`, `ACTION`, `EVENT`, `CHAT_CODE`, `REPORT_CODE`, `WEATHER`, `API_ERR`.
- **Codec** (`shared/codec.js`): nơi **duy nhất** đọc/ghi nhị phân; `SnapshotBuilder`; `decodeC2S/decodeS2C` **không ném**, trả `DECODE_ERR.*`; `SNAPSHOT_HEADER_BYTES=17`, `ENTER_RECORD_BYTES=25`, `UPDATE_RECORD_BYTES=9`, `APPEARANCE_BYTES=8`; `DELTA_P2` bị từ chối ở proto 1.

### 5.2 Máy chủ (Node.js)
- **`main.js`**: `loadConfig({env, envFile, overrides})` (precedence overrides > env > `server/.env` > defaults; `ensureEnvFile()` sinh bí mật 0600; `publicConfig()` che bí mật); `createMetrics/Bus/Timers/Services`; `createDb` + `migrate`; **2 transport** (game 9100, admin 9101); **17 module theo thứ tự cố định `FEATURES`**: alerts, chat, game/worldclock, game/ratelimit, game/validate, game/aoi, game/encoder, game/session, game/resume, game/queue, game/sim, game/gateway, api/auth, api/join, api/moderation, api/netprobe, admin.
- **Transport** (`net/transport.js`): uWS (ưu tiên) hoặc `ws`; `maxPayload=512`, `idleTimeout=20`, `maxBackpressure=64 KB`.
- **`game/world.js`**: 96 slot/client; `aoi.js` chọn ENTER/UPDATE/LEAVE; `encoder.js` gói snapshot; `sim.js` vòng tick 20 Hz chia lát (`TICK_SLICE_MS=4` qua `setImmediate`, đếm `hp_sim_tick_overrun_total`); `degrade.js` ladder (`Q=0.9`, `WINDOW=100`, `UP_HOLD=2`, `DOWN_HOLD=10`, `DOWN_FRAC=0.7`, ngưỡng `[0,25,35,45,50]`, L4 → `setBlocked(true)`).
- **`gateway.js`** (`/play`): trước HELLO chỉ nhận `PING` (giới hạn `PRE_AUTH_PINGS=3000`) và `HELLO`; proto mismatch → `SYSTEM RELOAD` + close 4004; RESUME `R.take(rt)` (60 s) tính vào budget HELLO account; ticket `T.verify` (HMAC-SHA256, 60 s, single-use, format `v1.<b64(29B)>.<b64(mac16)>`); `admit` → ban check → takeover (netId giữ nguyên) hoặc `S.create` → `chooseSpawn` → `attach`; STATE → `s.v.onState`/`setPose`/`relocate`; `corrEpoch` lệch → CORRECT epoch mới; > `MAX_RESENDS=5` → kick; ACTION `MOUNT/DISMOUNT/CALL_MOTO/EMOTE/BLOCK/UNBLOCK`; CHAT `deliverSay` ≤ 40 m; REPORT.
- **`validate.js`**: `SPEED_STREAK`, `POINTS_HARD=5`, > 5 → CORRECT, > 20 → kick; `RESEND_MS=3000`, `MAX_RESENDS=5`; `MoveCheck` dùng **mô hình ngân sách thời gian** (`TIME_AHEAD=100 ms`, `FORGIVE=2000 ms`, `LAG_BANK=2500 ms`, cửa sổ 1 s/300 ms/4 s, `MOUNT_SLACK=9 m × ≤2`, `REJOIN_SNAP_M=12`), 4 s long-distance window, trần `vmax·1.2 + 0.25 m/s`; `clampY` server-side ground ±1,5 m (+ apex khi AIR, bridge corridor).
- **`queue.js`**: capacity **1.200 mặc định**, 1 reservation/account, ETA.
- **`spawns.js`**: 8 điểm (opera, bưu điện, Tam Bạc, Chợ Sắt, Ga, Lạch Tray, Chùa Hàng, Nhà thờ), jitter 2,5 m, cách ≥ 250 m.
- **`ratelimit.js`**: `LIMITS`, `ipKey` (IPv6 gom /64, /48 cho recover/guest), `isExemptIp` (loopback + private) — VN 4G CGNAT nên per-IP lenient.
- **`persist.js`**: `flushRows` một câu `jsonb_to_recordset`, `playtime_daily` theo ngày VN (UTC+7), flush 30 s + khi rớt + khi tắt.
- **`worldclock.js`**: `dayEpoch = Date.UTC(2026,0,1)` cố định; weather = CLEAR.
- **`session.js`**: `toLimbo` 60 s RESUME, `sweep`, `end`.
- **`api/auth.js`**: guest/refresh (180 ngày rotate, race 30 s → 409 hoặc theft → revoke)/recover (12 ký tự không I/L/O/0/1, HMAC-SHA256 `RECOVERY_PEPPER`); JWT EdDSA 15 min.
- **`api/join.js`**: → ticket + spawnHint; 409 proto, 403 banned, 429, queue.
- **`api/moderation.js`**: `/v1/chat/rules|filter`, `/v1/moderation/me|blocks`.
- **`api/netprobe.js`**: WS `/probe` (PING-only) + POST `/v1/netprobe`.
- **`alerts.js`**: Telegram; rate `KIND_GAP_MS=60 s`, override selfharm/crash/backup 0 s, degrade 5 min, `MAX_PER_HOUR=30`, `TELEGRAM_VIA=host:port`.

### 5.3 Chat an toàn
- `chat/index.js`: `POLICY`, `LADDER=[mute 10m, mute 1h, mute 24h, shadow 7d]` — **auto_report KHÔNG BAO GIỜ leo tới shadow** (chỉ admin/filter).
- `slope`: account < 10 phút chơi → 1 tin/5 s.
- Duplicate: Levenshtein ≤ 2 trong 30 s (dòng < 6 ký tự → exact).
- Số điện thoại tách dòng: ghép số digit-heavy ≤ 4 dòng trong 60 s.
- Report: cần **evidence** (tin target trong 10 min ≤ 60 m) + **trusted reporter** (≥ 1 ngày + ≥ 30 phút chơi); distinct theo **account và IP**; `flagReport` gộp 1 open filter report/10 min + `probe` → alert khi ≥ 2.
- `self_harm` → `EVENT SUPPORT_LINE` **trước** `CHAT_REJECTED`, không tính strike.
- Log chat 30 ngày; context report xoá sau 30 ngày; dismissed xoá sau 90 ngày.
- Bộ lọc: `server/data/filter/*.txt` (LIÊN `profanity, mild, sexual, hate, scam, probe, selfharm, allow, ambiguous, reserved`) → `shared/textfilter.js` (`FILTER_VERSION`).

### 5.4 Admin & bảo mật
- **Admin port 9101**, chỉ `127.0.0.1`; `ADMIN_ALLOW_IPS` (portal `/32`) + `ADMIN_DENY_CIDRS` (edge/backend); `admin_edge_guard` 403 nếu có header `cf-*`.
- `security.js`: `SEC_HEADERS` (CSP, XFO DENY, no-store), `safeEqual`, IP allow, Host allow (chống DNS rebinding), Origin nếu có phải trùng `http://<Host>`, ghi phải `application/json`.
- Auth: Bearer `ADMIN_TOKEN` (≥ 24 ký tự, constant-time) hoặc cookie + `x-csrf-token`; session TTL 12 h, idle 2 h; lockout 15 min sau 5 lần sai/IP hoặc 20 lần/giờ toàn cục.
- Route: reports/players/invites/broadcast/restart/filter/netprobe/audit; `server/admin/` trang HTML/JS/CSS (chỉ `h()` text node).

### 5.5 Client mạng
- **`config.js`**: `DEFAULT_SERVER=''`, `parseServer`, `isTrusted/trustServer/forgetServer`, `resolveServer`; `ws://` chỉ localhost; IP trần công khai bị từ chối.
- **`session.js`**: `createSession(cfg)` → `{hasAccount, displayName, hasAccess, guest, recover, refresh, ensureAccess, join, forget}`; API `/v1/auth/guest|refresh|recover|join`; lưu `hp3d.mp.v1`, `hp3d.device`; access token **chỉ RAM**, refresh localStorage; timeout 10 s.
- **`net.js`**: `mode = idle|online|solo`; `conn = off|joining|queue|connecting|live|lost|closed`; `preFrame(dt)` (CORRECT step; **đang kéo CORRECT → KHÔNG gửi STATE** — NC-1; gửi STATE 15/2 Hz, `stateNowAfterMount()` sau lên/xuống xe cách ≥ 30 ms); `frame(dt, camPos)` (avatars, `syncDay` ~1 Hz, HUD 1 Hz); `onSnap(Float64Array)` layout `[tick, flags, serverMs, selfX, selfZ, selfY, corrEpoch, lastSeq, nLeave, nEnter, nUpd]`; `KEYFRAME` → `recon` (rải ≤ 24 ENTER/snapshot, `RECON_MS=2000`); **SAFE-1**: `?server=` lạ → `askTrust()` **trước mọi request** (kể cả mã khôi phục).
- **`net_worker.js`**: HELLO/RESUME 60 s; PING 2 Hz (10 s đầu) rồi 1 Hz; `TickBase` chuyển `(tick, arrival)` → giờ máy chủ; snapshot layout lặp ở **hai tệp** (`SNAP_HDR=11`, `ENTER_F=9`, `UPD_F=7`); nối lại 1-2-4-8 s + jitter.
- **`interp.js`**: `Track.push` (phát hiện nhảy > `SNAP_M=8`, chèn mẫu giữ chỗ khi nghỉ > `GAP_MS=250`); `sample(nowServerMs)` delay 100–150 ms (`DELAY_SLEW=0.05`), ngoại suy ≤ 250 ms, τ=90 ms.
- **`correct.js`**: lệch ≤ 6 m kéo trong 0,15 s; > 6 m nhảy; nếu mounted dời cả `vehicle.pos` + dừng xe.
- **`remote_avatars.js`**: `decodeAppearance` 8 byte (b0 seed, b1 mũ/tóc/mask/túi, b2 áo, b3 sơn, **b4 dự trữ kiểu xe GĐ sau**, b5 cao, b6 short/sleeve, b7=0); **≤ 5 draw call**; LOD xa theo `BIKE_NEAR`; bảng tên/vòng sáng.
- **`nametags.js`**: atlas 1024×1024 (ô 256×64, 4×16), 1 mesh động; `DECLUTTER` chống chồng (HIDE 0,3 s / SHOW 0,6 s); tải theo dải hàng khi `copyTextureToTexture`.
- **`telemetry.js`**: stateSent, corrections, rtt p50/p95…
- **`shared/clock.js`**: `ClockSync` 8 mẫu RTT thấp nhất, trượt ≤ 0,5 %/ms, snap > 1 s; `dayTAt`, `nextDayT`.
- **`shared/grid.js`**: `CELL_COUNT=625`, `cellOf`, `neighbors`, `cellWithHysteresis`, `cellsInRange`.

### 5.6 Vận hành (Docker + Cloudflare Tunnel)
- **`mo-may-chu.ps1`**: `Start-DockerIfNeeded` → `Initialize-EnvFile` → `docker compose --profile backup up -d --build game db portal backup` (**không rebuild nếu game đang chạy + healthz OK**) → `Wait-Health 150 s` → `Start-KeepAwake` → tunnel (`named` hoặc `quick`) → in địa chỉ wss; ghi `hpworld_server_live.txt`.
- **`tat-may-chu.ps1`**: kill tunnel → `down --timeout 8 --remove-orphans` → xoá tệp live → kiểm 2 cổng về `127.0.0.1` (≤ 10 s).
- **`trang-thai.ps1`**: trạng thái từng service, healthz, version (repo vs `/healthz` vs Pages `version.json`), tunnel URL, backup gần nhất, listener (nếu cổng khác `127.0.0.1` → LỖI).
- **`sao-luu.ps1`**: `docker compose run --rm --no-deps -e BACKUP_ONCE=1 backup` → copy sang `ThuMucChep` (cảnh báo nếu là OneDrive/Drive/Dropbox — SEC-5).
- **`khoi-phuc.ps1`**: mặc định **diễn tập** (container nháp `--network none --tmpfs /var/lib/postgresql/data`, `pg_restore --exit-on-error`, đếm bảng, so DB sống, xoá); `-KhoiPhucThat` → hỏi `DONG Y`, sao lưu trước, drop/create, restore.
- **`cai-lich.ps1`**: task hàng ngày 03:30 chạy `sao-luu.ps1`.
- **`khoa-khan-cap.ps1`**: kill tunnel + rm + kiểm.
- **Docker**: `node:24-trixie-slim` (glibc 2.41 — uWS cần ≥ 2.38), `postgres:17`, `cloudflare/cloudflared:2026.7.2`; container non-root, `read_only`, `cap_drop:[ALL]`, **không mount `docker.sock`**, bind mount duy nhất `server/data/backups`; game ≤ 4 CPU / 2 GB / pids 512; `nofile=16384`; `restart:"no"` (trừ `on-failure:5` cho game/db); mạng `internal: true` cho DB.
- **`Dockerfile.dockerignore` whitelist**: `server/package*.json`, `server/src/`, `server/ops/{container-main,healthcheck,portal}.mjs`, `server/admin/`, `server/data/filter/`, `js/shared/`, `js/{terrain,mapdata,brands,xsection}.js`.
- **`container-main.mjs`** gọi `loadConfig({envFile:null})` (bí mật từ env, không đụng FS read-only).
- **Sự cố đã biết**: link `trycloudflare.com` **đổi mỗi lần bật** → phải gửi link mới + nhập mã khôi phục; trình duyệt nhớ tài khoản **theo gốc máy chủ**; máy phải **cắm sạc + không ngủ** (Giờ hoạt động Windows 8:00–23:59).

### 5.7 Trạng thái MP & giới hạn
- **GĐ1 (MP-1, MP-2, MP-2b) live** 15/10; test 167 PASS (166 + 1 bỏ qua), tests/net 28/28, `mp2_c1_unit` 282/282.
- **Số đo**: 600 người/máy mượt; **1.000–1.200 CCU trượt p99 tick/lag trên máy này** (nhiễu Windows + máy nhà) — giới hạn thực tế, không phải lỗi mã. `queue.capacity` mặc định **1.200** là **giả định từ ARCH**, chưa có số đo L4 thực tế trên production.
- **GĐ2** (tài khoản Google thật, mã khôi phục đầy đủ, quy trình phát hành) mới ở mức **mô tả**; **GĐ3–GĐ6** (đời sống thành phố, nhiều zone, NATS/handoff) chỉ mới thiết kế.
- **Bot worker chết `0xC0000409` (STACK_BUFFER_OVERRUN)** khi reconnect 1.000 trên Windows — lỗi harness S4, không phải server.

---

## 6. Kiểm thử / QA và quy trình

### 6.1 Test tự động
- **Máy chủ**: `npm test` (~**154 xanh** + 1 skip sau fixer round 2), `npm run test:pg` (**61/61** trên Postgres 17), `node test/core_pg.mjs` (12/12), `node test/safety_pg_run.mjs` (20/20).
- **Bot S4**: 6 test, 7 kịch bản `smoke` (50), `ramp` (0→1200/5 phút), `hotspot` (300 về quảng trường), `stress` (2000 > capacity), `reconnect` (1000 drop cùng lúc), `abuse` (17 lớp), `netem-lite` (delay 80±30 ms + loss 2%).
- **Client MP**: `tools/qa/mp2_c1_unit.mjs` (unit node), `mp2_c1_e2e.mjs`, `mp2_c1_solo.mjs`, `mp2_int_ab/e2e.mjs`, `mp_c2_avatars.mjs`, `mp_tags_declutter.mjs`, `mp_mobile_hud.mjs`, `mp_qagate.mjs`, `mp_converge.mjs`, `mp_riders.mjs`, `mp2b_fix1_regress.test.js` (bị lá chắn IP chặn — **không phải lỗi server**), `safety_admin.test.js` (tương tự).
- **Test drift**: `server/test/shared_constants_drift.test.js` đọc mã nguồn, fail nếu `shared/constants.js` lệch `main.js`/`vehicles.js`/`daynight.js`.

### 6.2 Công cụ QA (Chrome headless)
- **`tools/diag.mjs`**, **`tools/waterbfs.mjs`**, **`tools/tour.mjs`** (26 ảnh — **4 góc chọn sai điểm đứng** museum/port/ubnd/rap78 là lỗi của `tour.mjs`, không phải hồi quy), **`tools/perf.mjs`**, **`perfbudget.mjs`**, **`memleak.mjs`**, **`mobile.mjs`**, **`check_assets.mjs`**, **`check_herokit.mjs`**.
- **`tools/qa/`**: `launch.mjs`, `gpulock.mjs`, `gpu_watchdog.ps1`, `shoot.mjs`, `clearance.mjs`, `xsec.mjs`, `lmprobe.mjs`, `lmfit*.py`, `rbview.html`, `glbsheet*.mjs`, `models.html`, `trees.html`, `views_*.json`, `audit_views.mjs`, `make_pairs3.py`.
- **Pano loop**: `pano_loop/*.mjs` (compare, capture, score, montage); `pano_compare.html` chấm điểm màu (≥8 xanh, 5–8 vàng, <5 đỏ) cho 551 pano.
- **`streetview-capture/`, `gg_image_grabber/`, `meshy_input/`**: extension Chrome + pipeline photo→3D.

### 6.3 Luật QA bất di bất dịch
- **Một Chrome GPU toàn máy** (`gpulock.mjs`): 8 Chrome GPU song song từng làm **BSOD 0x133 ba lần**. Chủ khoá chết → cướp; sống → nhịp tim 60 s, cướp khi 3 h không nhịp.
- **Máy chủ live** (`%TEMP%\hpworld_server_live.txt` tươi < 10 phút) → **mọi việc GPU tự CHỜ**; chỉ bỏ qua khi `HPWORLD_ALLOW_GPU_WHILE_LIVE=1` và chủ dự án đồng ý.
- Mọi tool QA phải `__hp.pinQuality(true)` ngay sau vào game (autoQuality nhảy nấc → ảnh trắng xoá).
- Heap phải ép `HeapProfiler.collectGarbage` qua CDP — số của `shoot.mjs`/`perf.mjs` không gom rác **vô nghĩa**.
- Chụp ảnh so pano/so A/B: `traffic off`; đo perf: `traffic on`.
- Chụp xong phải **đóng dialog/panel** (E khi `#dialogue`, `#infoClose` khi `#infoPanel`).
- **Quy ước teleport**: camera tại `(x + sin(yaw)·d, z + cos(yaw)·d)` nhìn NGƯỢC về người chơi ⇒ **yaw 0 = camera phía nam, nhìn về BẮC (−z)**.
- Mọi phép đo perf phải ghi **`__hp.tier` + `__hp.gpu`**.
- **Bẫy đo A/B**: base thiếu `assets_lite/` → 404 → tải bản đầy đủ → tưởng bản sau "nhanh hơn". Base và after phải **cùng có** `assets/` + `assets_lite/`.

### 6.4 Luật dữ liệu / sinh mã
- **Cấm sửa tay** tệp sinh (danh sách §2.4 + `herokit_data.js`, `anchorwalls.js` — **chưa chắc** anchorwalls sinh hay tay).
- Đổi `anchorwalls.js` → chạy lại `process_buildings.mjs`.
- Đổi `buildings_real.js` → `node tools/check_herokit.mjs`; lỗi → `node tools/rekey_herokit.mjs`.
- Đổi asset/`ASSETS_SHA` → `node tools/check_assets.mjs` (mọi URL GLB phải có cả gốc lẫn `assets_lite/` ở SHA ghim; `assets_lite/*.glb` **phải có** trên `assets-storage`).
- Đổi `SIDEWALK_W`/`ROAD_W`/`ROADS_DT` → chạy lại generator.
- `tools/ov_buildings.csv` (~21 MB, gitignore nhưng **cần**) — thiếu phải `HP_ALLOW_MISSING_INPUTS=1` (sinh dữ liệu **KHÁC** bản commit).
- `tools/gen_herokit.mjs` chạy lại được TỪ 21/10 (W6-C): `node tools/gen_herokit.mjs audit/pano_read_v1 audit/fp_plan.json` (ghi chú ảnh đề r3 đã cam kết; bản fp_json cũ mất 15/10; keep mặc định `audit/herokit_keep_v1.json` — KHÔNG thêm/bỏ `--keep`, `--no-keep` làm mất ~78 hero cũ).
- **Dữ liệu bền không nằm ở `%TEMP%`**: scratchpad bị xoá sạch 15/10 → mất 3.306 tệp `fp_json`. Đầu ra tốn công phải **commit** (`audit/`, `tools/qa/`, `docs/`); ảnh QA lớn để `C:/Users/Admin/hp-world-work/`.

### 6.5 Luật bất di bất dịch của chủ dự án
- Đọc `KNOWLEDGE.md` **trước mọi việc**; kiến thức mới → cập nhật `KNOWLEDGE.md` **cùng commit**.
- Trước push: `tools/diag.mjs` + `tools/waterbfs.mjs` + xem ảnh `tools/tour.mjs`; đổi asset → `check_assets.mjs`.
- **Cảm ứng KHÔNG phải máy yếu** — chất lượng theo `TIER` (`js/device.js`), cảm ứng chỉ cho UI.
- **Không commit API key**; `server/.env` không commit; bí mật bị `log` redact.
- **Không gửi bí mật / dữ liệu người chơi sang DeepSeek** — lá chắn `tools/ai/ds_min.mjs`; nếu báo → **bỏ tệp**, không lách.
- **Không mở cổng modem / port forwarding / DMZ**; đừng tắt Windows Update/Defender/Firewall.
- **Admin không bao giờ qua tunnel**, chỉ `127.0.0.1:9101`.
- **`__hp.pState/world/...` luôn null khi online trên host công khai**; `?qa=1` chỉ ở LAN riêng.
- **Đồ hoạ địa danh**: từ ảnh thật, không nén lossy, không simplify, không resize texture; ảnh nhạy cảm (chân dung Bác) phải dập ảnh gốc, `LM_FIT.opera` scale đều `s=21`.
- **Không tên thương hiệu thật** — `js/brands.js` là nguồn chặn duy nhất.
- **Nội dung lịch sử**: không bịa sự kiện/số liệu; số liệu tranh luận nêu dải + nguồn; không gán thoại bịa cho người thật; không dựng "lễ thượng cờ"; không dựng Cát Bi trên bản đồ trung tâm; không khai thác tôn giáo–di cư 1954; không tàu điện Hải Phòng.

---

## 7. Kế hoạch tiếp theo & rủi ro/nợ kỹ thuật

### 7.1 Đang chờ / đang làm
- **Giai đoạn 3 "Đời sống thành phố"** (`docs/multiplayer/KE_HOACH.md` §5) — **chờ chủ dự án chốt**.
- **DS-1 tác tử DeepSeek trong vùng cách ly** (`docs/ai/DEEPSEEK_SPEC.md`) — **tạm dừng 18/10**.
- **DS-0 HIỂU APP** — đang làm (chính tài liệu này + bản hiểu 4 phần).

### 7.2 Nợ kỹ thuật đã biết
- **Đồ hoạ**: 469/331/519 phố hiển thị rộng như quảng trường (chờ W5-D); hàng xe 2 dải 088 thưa; vườn biệt thự chưa có cây bụi/cây cảnh thấp; dây leo chưa phủ mảng lớn 203; chùa 276 gợi ý thêm diềm mái ngói mỗi sàn; 157 VIB vẫn khối kính-đá be; 510/235 văn phòng xanh bạc hà bị nhà ô biệt thự đè 20%.
- **MP**: xích lô vẽ tạm bằng xe máy + giỏ (GĐ1); byte `b4` kiểu xe dự trữ; `PARTY` channel reserved GĐ4; `DELTA_P2` reserved.
- **Tài liệu**: `README.md`, `AUDIT_RESUME.md`, `KNOWLEDGE §3` lỗi thời; **`SERVER.md` không đọc được** (lá chắn chặn — nghi chứa IP mạng nhà); **chưa rõ bản trong repo đã cập nhật đủ các vòng fixer §9.10 chưa** (chưa chắc).
- **Chi tiết vênh**: **1.154 biển vs 954 biển** trong tài liệu (`KNOWLEDGE §10 W4-A/C` nói 1.154 sau khi viết lại `gen_shopsigns`; `codebase_hooks` ghi 954) — **chưa chốt**.
- **`assets_lite/`** đã đẩy cho 3 file >20 MB chưa — **chưa chắc**; cơ chế `forceFull` phòng hờ.
- **`version.json` trên Pages** — `KNOWLEDGE` 15/10 ghi "Pages hôm nay: CHƯA có version.json"; chưa xác nhận hiện tại.
- **Nhánh phát hành**: `deploy-pages.yml` trỏ `claude/3d-haiphong-interactive-world-pli2l6`, `KNOWLEDGE` nhắc `dot3` + nhiều worktree — **chưa chắc nhánh nguồn hiện tại**.
- **`world.freezeStatic`** không thấy guard `_frozen` — gọi 2 lần có thể tái xử lý toàn bộ (chưa chắc code có idempotent).
- **`forceDismount`** không tìm `freeSpot`; nếu server move vị trí không hợp lệ có thể đứng trên nhà (chưa chắc `net` xử lý sau).
- **Pano QA**: nhiều fix W2/W3 ghi "chờ chạy lại pano QA" — chưa có bảng before/after trong tài liệu.
- **`engulf_cams.json`** là **false-positive** (43 cặp; đã chụp 16 cam tệ nhất → tất cả là cảnh phố mở) — **đừng dùng để sửa**.

### 7.3 Rủi ro lớn
1. **Pháp lý NĐ147/2024** — xác thực số điện thoại, quản lý game; chưa hỏi luật sư; đang thử kín phi thương mại. Đây là rủi ro **số 1** theo `research_netcode.md`.
2. **Hạn mức Claude là tài nguyên khan hiếm** — mọi việc đọc khối lớn phải giao DeepSeek; kết quả vẫn phải kiểm.
3. **Tick/lag p99** ở 1.000–1.200 CCU trên máy chủ nhà — giới hạn thực tế Windows + nhiễu máy.
4. ~~`gen_herokit` không tái sinh được~~ — ĐÃ GỠ 21/10 (W6-C): ghi chú ảnh `audit/pano_read_v1/` + `audit/fp_plan.json` đã cam kết.
5. **Bot worker crash `0xC0000409`** — lỗi harness, chưa fix.
6. **GitHub Pages chỉ deploy khi push đúng nhánh** trong workflow — nhánh khác không tự deploy.
7. **Máy chủ phải luôn cắm sạc + không ngủ**, đúng Giờ hoạt động — nếu không, mất mạng.

---

## 8. "Tôi (DeepSeek) có thể giúp gì"

> Nguyên tắc: mỗi việc phải có **đầu ra kiểm được** (test/JSON/grep), **không chạm GPU/Docker/bí mật**, và **Claude kiểm bằng câu bẫy**. Tôi tự tin làm tốt các việc sau (đã đọc đủ ngữ cảnh để bắt đầu):

### 8.1 Đọc & bản đồ hoá tệp lớn (`world.js`, `citygen.js`, `assets.js`, `props.js`)
- **Đầu vào**: tệp (hoặc đoạn) + câu hỏi cụ thể ("hàm nào gọi `plant()`", "hằng số nào ảnh hưởng LOD").
- **Đầu ra**: JSON có schema `{file, functions:[{name, params, returns, sideEffects, callers}], constants:[{name,value,usedBy}], risks:[...]}` + tóm tắt ≤ 1 trang.
- **Bài thử**: Claude đưa 300 dòng `world.js` có **5 mốc** (tên hàm, hằng số, chỗ gọi); tôi trả JSON; Claude grep đối chiếu, phải đúng 5/5.

### 8.2 Sinh test đơn vị cho module thuần (`shared/*`, `brands`, `textfilter`, `quant`)
- **Đầu vào**: tệp + đặc tả ngắn.
- **Đầu ra**: `*.test.mjs` chạy `node --test`, không cần three/GPU.
- **Bài thử**: Claude cài **3 lỗi** (ví dụ `qY` clamp sai, `grid.cellOf` xử lý biên sai, `filterChat` bỏ sót biến thể dấu); test phải đỏ đúng 3.

### 8.3 Rà lệch tài liệu ↔ mã (doc drift)
- **Đầu vào**: cặp (tài liệu, tệp mã liên quan).
- **Đầu ra**: bảng `doc | nói | mã nói | kết luận | bằng chứng (file:hàm/dòng)`.
- **Bài thử**: đưa 1 đoạn doc + 1 đoạn mã có **2 chỗ lệch, 1 chỗ khớp**; phải chỉ đúng cả 3.

### 8.4 Viết tài liệu/checklist tiếng Việt theo dàn ý Claude
- **Đầu vào**: dàn ý + tệp nguồn.
- **Đầu ra**: markdown, mỗi khẳng định có `file:hàm/dòng` hoặc tên hàm.
- **Bài thử**: Claude kiểm 10 khẳng định bất kỳ bằng grep; sai 1 → tính sai (không được bịa).

### 8.5 Script kiểm dữ liệu sinh (Node thuần, không three)
- **Đầu vào**: `js/mapdata.js`, `js/buildings_real.js`, `js/facade_evidence.js`, `js/shopsigns.js`…
- **Đầu ra**: `tools/ai/check_generated.mjs` — kiểm magic RB01, way thiếu `c`, pano trùng, toạ độ ngoài `WORLD`, evidence stride sai, shopsigns rỗng…
- **Bài thử**: Claude sửa **1 bản ghi** thành hỏng; script phải báo đúng trường + dòng.

### 8.6 Soát bảo mật tĩnh (không cần chạy)
- **Đầu vào**: cây tệp (qua `ds_min.mjs`, không tệp cấm).
- **Đầu ra**: báo cáo grep: `innerHTML` với dữ liệu người chơi, `eval`, log token/bí mật, URL `http://`, `Math.random` ở nơi cần tất định, `process.env` lộ, `.env` bị commit…
- **Bài thử**: Claude cài **3 mẫu** (1 thật, 2 giả); phải bắt đủ và **không báo nhầm**.

### 8.7 Sinh fixtures & test round-trip cho codec/giao thức
- **Đầu vào**: `shared/codec.js`, `protocol.js`.
- **Đầu ra**: bộ mẫu encode→decode→so sánh; kiểm decoder **không ném** với byte rác; kiểm `DELTA_P2` bị từ chối.
- **Bài thử**: Claude cắt cụt 1 gói + làm sai 1 trường; bộ test phải báo đúng `DECODE_ERR`.

### 8.8 Phân tích log lỗi / số đo (test đỏ, log máy chủ, metrics)
- **Đầu vào**: log dán (đã lọc bí mật).
- **Đầu ra**: giả thuyết nguyên nhân + bước kiểm rẻ nhất + bằng chứng cần thu.
- **Bài thử**: log giả có **1 nguyên nhân**; phải chỉ ra và **không bịa thêm**.

### 8.9 Rà nhất quán hằng số giữa các tầng
- **Đầu vào**: `shared/constants.js` + `main.js`/`vehicles.js`/`daynight.js`/`world.js`/`quant.js`.
- **Đầu ra**: bảng lệch + đề xuất nguồn sự thật.
- **Bài thử**: Claude sửa **1 hằng** ở 1 tệp; phải phát hiện.

### 8.10 Kịch bản bot/QA mới (không GPU, chạy fakeserver)
- **Đầu vào**: `server/bots/scenarios.mjs`, `fakeserver.mjs`, yêu cầu kịch bản.
- **Đầu ra**: kịch bản mới chạy được bằng `node` trên fakeserver (không cần Docker/GPU).
- **Bài thử**: chạy `node` kịch bản; phải tạo đúng số bot và in PASS/FAIL theo acceptance.

### 8.11 Soát i18n & chuỗi cứng
- **Đầu vào**: `js/i18n.js` + các tệp UI.
- **Đầu ra**: danh sách khoá thiếu, chuỗi tiếng Việt hard-code trong logic, chuỗi chưa dịch.
- **Bài thử**: Claude thêm **1 khoá thiếu** + **1 hard-code**; phải bắt đủ.

### 8.12 Kiểm cấu trúc nội dung lịch sử (KHÔNG sinh nội dung mới)
- **Đầu vào**: `docs/KICHBAN_*.md`, `HOI*_PHANCANH.md`.
- **Đầu ra**: bảng mỗi khẳng định có nguồn chưa; đánh dấu ⚠️ mục cần kiểm chứng; **không thêm sự kiện/số liệu mới**.
- **Bài thử**: đưa đoạn có **1 khẳng định không nguồn** + **1 khẳng định có nguồn**; phải gắn cờ đúng 1 và giữ 1.

### Việc tôi **KHÔNG nên làm**
- **Không sửa trực tiếp** tệp sinh, `world.js`/`main.js` khi chưa được giao rõ, tệp `.ps1` vận hành (chưa có Windows test).
- **Không commit/push**, không tạo nhánh, không `git reset/clean/checkout` ra ngoài.
- **Không chạy** Docker, Chrome, GPU, PowerShell vận hành trên máy chủ; **không mở cổng**.
- **Không đọc/gửi** tệp bị lá chắn báo (`server/data/**`, `.env*`, log chat, dữ liệu người chơi, `SERVER.md`).
- **Không tự quyết định** thay đổi gameplay/thiết kế/hằng số cân bằng; không đưa kết quả thẳng vào game.
- **Không bịa số đo hiệu năng**; mọi số phải kèm `tier` + `gpu` + điều kiện đo.
- **Không sinh nội dung lịch sử/khẳng định về người thật** khi không có nguồn chỉ định.
- **Không sửa cơ chế an toàn** (ladder chat, qagate, admin, rate limit) khi chưa có test và chưa được Claude chốt.

---

## 9. Bài học đề xuất cho sổ tay chung (≤ 8 dòng)

1. Giao DeepSeek **khối đọc lớn + đầu ra JSON có schema**; Claude chỉ đọc kết quả ngắn (đúng như sổ tay đã ghi).
2. **Mọi kết quả DeepSeek phải kiểm** (test, câu bẫy, grep đối chiếu) trước khi dùng; **không đưa thẳng vào game**.
3. DeepSeek **chỉ chạy Node thuần** (không GPU, Docker, Chrome, PowerShell vận hành); **không đọc tệp bị lá chắn báo** — bỏ tệp, không lách.
4. Đầu ra lớn/đo đạc phải **commit vào repo hoặc `C:/Users/Admin/hp-world-work/`** — không để `%TEMP%`.
5. **Tài liệu có thể lỗi thời** (README, AUDIT_RESUME, KNOWLEDGE §3) — đối chiếu mã + KNOWLEDGE §10 trước khi tin.
6. Đo hiệu năng phải ghi **`__hp.tier` + `__hp.gpu`**, bật `__hp.pinQuality(true)`; máy chủ live → dừng GPU.
7. Khi giao việc, yêu cầu DeepSeek **chỉ khẳng định điều thấy trong mã**, kèm đường dẫn `file:hàm`; chỗ không chắc ghi "(chưa chắc)".
8. **Không gửi dữ liệu người chơi/bí mật**; ưu tiên việc DeepSeek làm tốt: đọc/tóm tắt, rà lệch, sinh test thuần, kiểm dữ liệu sinh, soát bảo mật tĩnh, phân tích log.

---

### Tóm 1 câu cho người mới
Đọc `CLAUDE.md` → `KNOWLEDGE.md` (nhất là **§1 luật**, **§3 toạ độ 1:1**, **§8 kiểm thử + khoá GPU**, **§10 nhật ký**) → nếu làm multiplayer thì `docs/multiplayer/KE_HOACH.md` (bản chốt) → nếu làm nội dung thì `audit/game_inventory.json` + `gap_analysis.json` → nếu làm lịch sử thì `docs/KICHBAN_SANXUAT.md` (nhất là PHẦN VIII đã xác minh). **Đừng tin `README.md` và `AUDIT_RESUME.md`** — cả hai đã lỗi thời; **đừng sửa tay** bất kỳ tệp `*_data.js` / `mapdata.js` / `herokit_data.js` / `buildings_real.js`.




## Phụ lục A — Máy chủ multiplayer theo SERVER.md

> Phụ lục này chỉ ghi **những gì `docs/multiplayer/SERVER.md` bổ sung hoặc sửa** so với mục 5 của bản hiểu app (bản trước viết khi `SERVER.md` bị lá chắn chặn nên chỉ có mục 5 dựa trên §6 của `SO_TAY_CHUNG` + trích dẫn rời). Số trong ngoặc `§` là mục của `SERVER.md`. Chỗ `SERVER.md` tự mâu thuẫn, tôi ghi rõ là mâu thuẫn, không chọn bên.

`SERVER.md` là tài liệu **as-built** (§1 nền móng, §2 S2 game, §3 S3 chat/quản trị, §4 S4 bot, §5 S5 vận hành, §6 tích hợp, §7–§8 hai vòng sửa phía máy chủ, §9 phía game GĐ1, §10 các vòng fixer client). Nó dài hơn hẳn mục 5 cũ của tôi và **sửa một số chi tiết tôi đã viết sai**.

---

### A.1 Giao thức: opcode, kích thước đo được, mã đóng

Bảng opcode đầy đủ (§6.3) — mục 5 cũ của tôi chỉ có danh sách tên, không có số:

| Hướng | Op | Tin |
|---|---|---|
| C→S | 0x01 | HELLO {proto, flags, ticket \| resumeToken, tier, worldVersion} |
| C→S | 0x02 | READY |
| C→S | 0x10 | STATE {seq, clientMs u16, corrEpoch, x, z, y, yaw, vx, vz, mode+flags, vehicleRef} |
| C→S | 0x11 | ACTION {reqId, type, target, arg} |
| C→S | 0x12 | CHAT {channel, text ≤ 140} |
| C→S | 0x13 | PING {clientTime} |
| C→S | 0x14 | REPORT {targetNetId, reason, chatRef} |
| S→C | 0x81…0x8a | WELCOME · SNAPSHOT · NAMES · EVENT · STATS · CHAT · SYSTEM · PONG · CORRECT · WORLD |

**Kích thước đo được** (§1.3, byte kể cả opcode): HELLO có vé **52 B**, HELLO resume **25**, STATE **17**, ACTION **12**, CHAT 40 ký tự Việt **56**, PING **5**, REPORT **8**; WELCOME **53**, SNAPSHOT rỗng **17**, 19 bản ghi **188**, 40 bản ghi **377**, 96 bản ghi (trần) **881** (< 1.100), keyframe 96 ENTER **1.841** (⚠ phải rải ENTER qua nhiều snapshot), NAMES 1 người **23**, STATS **15**, CORRECT **9**, SYSTEM **6**, CHAT S2C **62**, WORLD **108**.

Băng thông xuống ở 10 Hz kèm ~**68 B** overhead WS+TLS+TCP/IP mỗi tin: 19 người ≈ **2,5 KB/s**, 40 ≈ **4,3**, 96 ≈ **9,3 KB/s**.

**Mâu thuẫn trong SERVER.md**: §1.3 đo HELLO với vé **43 ký tự** = 52 B, còn §2.2 mô tả vé `"v1." + b64url(accountId 16 B | exp u32 | nonce 8 B | tier u8) + "." + b64url(HMAC-SHA256[0..16])` = **62 ký tự**. Hai chỗ không khớp; bảng kích thước nhiều khả năng là bản cũ hơn.

**Mã đóng WS** (§6.3): 1008 tin hỏng · 1009 quá cỡ · 4001 vé/resume sai · 4002 phiên trùng · 4003 cấm · 4004 lệch proto · 4005 đầy · 4006 spam · 4007 không HELLO/READY · 4009 bị đuổi · 1001 tắt máy chủ (sau SYSTEM BACKOFF).

**Mã EVENT** (§6.3): ACTION_RESULT **1** · CHAT_REJECTED **2** · REPORT_RESULT **3** · SUPPORT_LINE **4** · PLAYER_AWAY **5** · WEATHER_WARN **6** · SANCTION **7**. **Mã SYSTEM**: KICK 1 · RESTART_IN 2 · QUEUE_POS 3 · RELOAD 4 · BACKOFF 5 · BANNED 6 · MUTED 7 · SERVER_FULL 8 · DUPLICATE_SESSION 9 · AUTH_FAILED 10 · RESUMED 11 · DEGRADE 12. **CORRECT reason**: SPEED 1 · TIME 2 · WATER 3 · OUT_OF_BOUNDS 4 · TELEPORT 5 · MODE 6 · SERVER_MOVE 8. **ACTION_RESULT**: 0 OK · 1 UNSUPPORTED · 2 BUSY · 3 INVALID · 4 DENIED. **SANCTION_KIND**: 1 MUTE · 2 BAN · 3 KICK · 4 WARN (đã chuyển vào `js/shared/protocol.js`).

Codec (§1.2, §1.3): `codec.js` là **file duy nhất** đọc/ghi định dạng dây; decoder **không bao giờ ném** — trả `DECODE_ERR.*` cho rỗng / opcode lạ / cụt / thừa byte / quá cỡ / ngoài miền / UTF-8 hỏng; `decodeC2S(bytes, pool)` dùng lại 1 object mỗi opcode → **0 cấp phát** cho STATE/PING trên đường nóng. Đã thử: mọi cách cắt cụt mọi tin hợp lệ, **200.000** buffer ngẫu nhiên + **100.000** tin bị đột biến, **100.000** STATE khứ hồi trong sai số lượng tử. `DELTA_P2` bị từ chối ở proto 1.

RTT nền (loopback, 2.000 mẫu, `server/scripts/measure.mjs`): uWS p50 **0,030** / p95 0,131 / p99 0,239 ms; ws p50 0,032 / p95 0,119 / p99 0,276 ms (§1.4).

---

### A.2 Mô phỏng, AOI, encoder, thang suy giảm

**Vòng tick** (§8.1): 20 Hz, **chia lát** `TICK_SLICE_MS = 4 ms` (cấu hình `server/.env`): mỗi lượt vòng sự kiện làm tối đa 4 ms việc snapshot rồi `setImmediate`; danh sách phiên chốt lúc bắt đầu tick; phiên rời giữa chừng bị bỏ; tick kế đến hạn khi lát chưa xong → phần còn lại chạy đồng bộ trước, đếm `hp_sim_tick_overrun_total`. `hp_sim_tick_ms` = **tổng các lát** (việc thật), `hp_sim_tick_span_ms` = thời gian thực từ snapshot đầu → cuối. `TICK_SLICE_MS=0` = một mạch như cũ.

**AOI** (§2.5, §7.3):
- Ứng viên = **mọi ô giao với hình vuông ±(bán kính + 8 m)** quanh vị trí thật (`cellsInRange`, ≤ 7×7, thường 4×4). **Đây là điểm mục 5 cũ của tôi sai**: tôi ghi "3×3 lân cận" — đó là hành vi **trước** vòng sửa 1; 3×3 chỉ bảo đảm ~112 m nên thực thể ở rìa bị mất.
- Bán kính **160 m** (≤ 120 m: 10 Hz; 120–160 m: tầng xa 5 Hz); chỉ rời khi > bán kính + 8 m.
- Trần **96** người thấy; điểm = d²/trọng số² (trọng số 2 cho người đang lái xe), người đang thấy × 0,72 (chống đổi qua lại); ngưỡng = phần tử thứ 96 bằng **quickselect**, không sort cả danh sách.
- **ENTER ≤ 24 / snapshot** (keyframe 96 người rải qua ~4 snapshot ≈ 0,4 s). Chỉ gửi UPDATE cho người **có thay đổi** → người đứng yên tốn 0 byte.
- Vượt ngân sách **1.100 B / 96 bản ghi** → bộ tích luỹ ưu tiên `+= w/(d+10)` mỗi snapshot, gửi điểm cao trước, reset khi gửi.
- NAMES: mỗi người 1 lần **mỗi phiên của người xem**, nhớ theo `netId + gen`; netId tái dùng → gửi lại.
- `bufferedAmount > 16 KB` → **bỏ** snapshot (vòng sửa 1 bỏ luật "ép keyframe lần sau"); keyframe chỉ còn ở READY và RESUME.

**Thang suy giảm** (§2.5, §7.4): giá trị quyết định = **max(p90 thời lượng tick, p90 độ trễ BẮT ĐẦU tick − 16 ms)** — không phải p99 thời lượng tick như mục 5 cũ của tôi ghi. 16 ms = một nhịp timer Windows (vòng 20 Hz rảnh trễ p50 ~7, p99 ~15 ms). Ngưỡng 25/35/45/50 ms; L1 tầng xa 2,5 Hz · L2 bán kính 80 m · L3 snapshot "mỏng" (bản thân + 16 người gần nhất) · L4 **ngừng nhận phiên mới** (hàng chờ). Lên 1 mức sau 2 s liên tục, xuống sau 10 s dưới 70 % ngưỡng. Metric `hp_degrade_level`, `hp_degrade_changes_total`; alert Telegram khi lên ≥ L2.

**Số đo trong tiến trình** (§2.8, `node src/game/bench.mjs`, đếm byte bằng kết nối giả, không socket):

| Kịch bản | tick p50 / p99 / max (ms) | snapshot p50 / p95 / max (B) | byte/s/khách | RSS |
|---|---|---|---|---|
| 1.000 phiên | 3,4 / 5,9 / 12,1 | 170 / 386 / 815 | 2.145 | 486 MB |
| 1.000, 300 dồn trong 30 m | 5,6 / 8,7 / 13,5 | 179 / 914 / 1.100 | 3.965 | 498 MB |
| 2.000 phiên | 10,0 / 15,8 / 23,6 | 323 / 692 / 1.058 | 3.915 | 548 MB |

Cả 3 ở **L0**. Trước khi tối ưu AOI (sort toàn bộ ứng viên mỗi snapshot) điểm nóng là **16 ms p50**.

---

### A.3 Kiểm di chuyển — cửa sổ, ngưỡng, điểm, và các lỗ đã bịt

Mục 5 cũ của tôi chỉ ghi "mô hình ngân sách thời gian" chung chung. `SERVER.md` cho con số và **ba thế hệ luật** (ban đầu §2.4 → vòng sửa 1 §7.1 → vòng sửa 2 §8.2 → MP-2b §9.10).

**Ba cửa sổ quãng đường** (dùng **đồng hồ client** nên jitter/gói dồn không bị coi là chạy nhanh):
- **1 s**: quãng thẳng từ mẫu cũ nhất ≤ `1,2 × Σ vmax(chế độ hai đầu đoạn) × Δt + 1 m` (+ **9 m** nếu có lên/xuống xe — chỗ xuống xe tìm tới 8 m). Cửa sổ này **dừng** ở lần đổi chế độ.
- **300 ms**: cùng luật, để bịt khe "đứng yên để dành 1 s phụ cấp tốc độ".
- **4 s** (`MOVE.LONG_MS`, thêm ở vòng sửa 2): cùng luật nhưng **đi xuyên** lên/xuống xe, bù = `SLACK_ADD_M + min(MOUNT_SLACK_MAX = 2, số lần đổi trong cửa sổ) × 9 m`. Vòng mẫu `MOVE.RING` **48 → 128** (đủ 4 s ở 30 Hz). Trần duy trì còn **vmax·1,2 + 0,25 m/s** (chạy bộ 8,65 m/s).

**Dịch chuyển**: một bước > `max(12 m, 3 × giới hạn của chính bước đó)` → CORRECT ngay. Từ vòng sửa MP-2b, cú nhảy rơi vào **dải ngoài vùng chơi ≤ 50 m** vẫn bị xét TELEPORT trước (trước đó chỉ bị chấm OUT_OF_BOUNDS 1 điểm/STATE → người đứng 2 Hz mất 3 s mới bị CORRECT).

**Ngân sách thời gian** (thay hẳn bản SPEC "−100/+200 ms, 5 s học"):
- Không còn cửa sổ học tự do; mẫu đầu sau reset đặt `base`.
- `base` chỉ hạ theo trôi **2 ms/s**; phần hạ sâu hơn trừ vào **xô tha thứ** mỗi phiên `FORGIVE_BURST_MS = 2.000 ms`, nạp `FORGIVE_PER_S = 10 ms/s` (**1 %**); xô **không** nạp lại khi RESUME/takeover.
- **Thời gian hiệu dụng** `E = min(C, serverMs − base + 100 ms)` thay cho đồng hồ client trong cửa sổ quãng đường → đồng hồ nhanh không mua thêm quãng đường.
- Điểm TIME vẫn tính (một lần mỗi **200 ms** "đi trước" MỚI, mốc chấm điểm riêng) — chỉ để phát hiện.
- Trần tín dụng trễ `LAG_BANK_MS = **2,5 s**`.
- RESUME **không** reset bộ kiểm (giữ mốc thời gian, cửa sổ, xô tha thứ); takeover bằng vé bắt đầu **đúng** tại avatar đang sống (không cộng 15 m + 1 s mẫu đầu).

**Điểm vi phạm**: +1 mỗi STATE vi phạm, **+5** cờ cứng, −1/s; **vi phạm SPEED liên tiếp thứ k cộng `min(k,3)` điểm** (1+2+3 → CORRECT ở STATE vi phạm thứ **3**, trước là phải 6 STATE). > 5 điểm → CORRECT (về vị trí nhận cuối, `corrEpoch + 1`); > 20 → kick `KICK_REASON.CHEAT`. Client không áp CORRECT → gửi lại mỗi **3 s**, quá **5 lần** → kick.

**Mặt nền**: trên cạn mà ở trên nước chỉ hợp lệ khi trên mặt cầu (`groundHeight`, hành lang `BRIDGE_WAYS` nửa bề rộng + 3 m, way `ELEVATED_RI`), trên bến Bến Bính, hoặc trong **1,5 m** của đất (mép kè); thuyền phải ở nước hoặc trong **8 m** của nước. **Ngồi sau**: bán kính = **4 m + vmax(xe) × (tuổi mẫu nhận cuối của người lái + của người ngồi, mỗi cái ≤ 2 s)**.

**`clampY`**: kẹp `y` trước khi người khác thấy — mặt đất ± **1,5 m** (+ đỉnh nhảy 0,81 m ở AIR); trong hành lang cầu/đường trên cao mọi cao độ ≥ đất − 1,5 m; thuyền ≤ 3,5 m. Kẹp **không phạt**. Metric `hp_y_clamped_total`. **Chưa kiểm**: xuyên tường, gia tốc.

**Đánh đổi đo được** (§2.4): trung thực → **0 CORRECT** với jitter 0–300 ms, rớt sóng 1–3 s mỗi 8 s, bufferbloat 800 ms, 2 Hz khi đứng, đổi chế độ + lên/xuống xe, tab ẩn 70 s, đồng hồ lệch 0,1 %. Hack tốc độ ×1,5 → CORRECT **< 2,5 s**; đồng hồ nhanh ×2 **< 8 s**, ×1,5 **< 12 s**, ×1,25 **< 45 s** (lợi 25 % trong khoảng đó). Vòng sửa 2 (§8.2): chạy **9,3 m/s** → 63 vi phạm, **32 CORRECT**, trung bình còn 8,65 m/s; đồng hồ ×1,1 → **19 CORRECT** (trước 0), 8,84 m/s trong 60 s, bị kick trong 300 s; ×1,19 → kick. MP-2b (§9.10): bật/tắt lên-xuống xe ở **120 m/s** trước sửa **0 CORRECT trong 25 s** → sau sửa CORRECT trong **1,5 s**, lớp abuse mới `mount_toggle` **9/9**, p50 **373** / max **595 ms**.

---

### A.4 Tài khoản, mã khôi phục, mã mời, vé

**HTTP** (§2.2) — mục 5 cũ của tôi chỉ có tên đường, không có hợp đồng:

| Đường | Vào | Ra | Lỗi |
|---|---|---|---|
| `POST /v1/auth/guest` | `{nickname, deviceId, inviteCode, appearance?}` — `deviceId` 8–64 ký tự `[A-Za-z0-9_-]`, `appearance` **16 hex** | `{accessToken, accessExpiresIn: 900, refreshToken, refreshExpiresAt, recoveryCode, account}` | 400 `bad_request`/`device_invalid`/`nickname_invalid {reason}`; 403 `invite_required`/`invite_invalid`; 409 `nickname_taken`; 429 |
| `POST /v1/auth/refresh` | `{refreshToken}` | như trên trừ `recoveryCode` | 401 `unauthorized`/`refresh_reused`; 403 `banned`; 409 `refresh_race` |
| `POST /v1/auth/recover` | `{code, deviceId}` | như refresh | 401 `recovery_invalid`; 403 `banned` |
| `POST /v1/join` | `{accessToken, proto, tier, worldVersion?}` | `{wsUrl, ticket, ticketExpiresIn: 60, spawnHint{x,z,yaw,id}, proto, serverTime}` **hoặc** `{queue:{position, etaS, retryAfterS}}` | 409 `proto_mismatch {serverProto}`; 401; 403 `banned` |

`account = {id, kind, nickname, discriminator, displayName}`, `displayName = "Nick#1234"` (4 số, duy nhất theo `lower(nickname)`).

**JWT** EdDSA: header `kid`, `iss hp-world`, `aud hp-world-play`, `sub` = id, `dn` = tên hiển thị, `k` = loại, **15 phút**. **Refresh**: 256 bit, DB chỉ giữ sha256, **xoay vòng mỗi lần dùng** (`rotated_from`), **180 ngày**; dùng lại token đã xoay: trong **30 s** = 409 `refresh_race` (không thu hồi), sau 30 s = **thu hồi MỌI refresh token của tài khoản** → 401 `refresh_reused`; hết hạn > 7 ngày dọn mỗi giờ.

**Mã khôi phục**: **12 ký tự** bảng `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (không I L O 0 1), hiện **một lần** dạng `XXXX-XXXX-XXXX`; gõ thường/hoa/có cách đều được; dùng được về sau. **Sửa ở vòng sửa 1 (§7.6 SEC-5)**: lưu **`HMAC-SHA256(RECOVERY_PEPPER, mã)`**, `recovery_hash_v = 2`, migration `011_recovery_pepper.sql` — mục 5 cũ của tôi ghi "lưu sha256" là **bản cũ**. Dòng cũ (sha256 trần) được nâng cấp ở lần khôi phục thành công kế tiếp. Mã sai định dạng bị từ chối **trước** mọi hạn mức.

**Mã mời**: **10 ký tự** cùng bảng chữ, dạng `XXXXX-XXXXX`; `normalizeCode` = NFKC → CHỮ HOA → bỏ mọi ký tự ngoài A-Z0-9; lưu `sha256`; mỗi lần dùng giảm `uses_left` **nguyên tử** trong cùng giao dịch tạo tài khoản. Tạo lô bằng `createInviteBatch(db, {count, uses, expiresAt, batch, note, createdBy})` (export từ `api/auth.js`).

**Vé**: HMAC-SHA256, **60 s, dùng 1 lần**, giữ **1 chỗ** trong trần CCU tới khi dùng/hết hạn; tài khoản đang có phiên (kể cả limbo) **luôn** được vé (kết nối mới thay kết nối cũ). **Chỗ giữ được nhả trong `finally` SAU khi phiên đã tạo** (§6.4.4) — trước đây nhả ngay khi nhận HELLO rồi `await` nạp nhân vật, khiến `/v1/join` phát vé vượt trần: stress 2.000 có **10 người** nhận SYSTEM SERVER_FULL oan.

**Vòng đời `/play`** (§2.3): HELLO trong **10 s**; **3.000** PING trước HELLO; proto ≠ 1 → SYSTEM RELOAD(1) + 4004; vé sai → SYSTEM AUTH_FAILED(**BAD_TICKET 1 · EXPIRED 2 · REUSED 3**) + 4001; cấm → SYSTEM BANNED(0xFFFFFFFF) + 4003; trùng tài khoản → socket cũ SYSTEM DUPLICATE_SESSION + 4002, giữ netId + vị trí; WELCOME mang `{netId, serverTime, 20, 10, dayEpoch, 1440, resumeToken, weather, spawn}`. Rớt mạng → **limbo 60 s** (avatar ở lại với cờ **AWAY**, nhân vật ghi DB ngay); HELLO{RESUME} trong 60 s → WELCOME (token mới) + SYSTEM RESUMED + **KEYFRAME ngay, không cần READY**; sai → AUTH_FAILED(**BAD_RESUME 4**). Quá 60 s → LEAVE, nhả netId, bus `player:leave`. Không READY sau **180 s** → 4007. Tắt máy chủ → SYSTEM BACKOFF(1–2 s ngẫu nhiên) rồi 1001.

**Giới hạn tần suất** (§2.7) — mục 5 cũ của tôi chỉ có vài con số rời:

| Đối tượng | Giới hạn |
|---|---|
| Mỗi phiên | STATE 25/s · ACTION 5/s · CHAT 2/s burst 6 · PING 2/s burst 4 · REPORT 1/10 s; > 500 tin bị bỏ trong 10 s → SYSTEM BACKOFF + 4006; 10 tin hỏng → 1008 |
| Tài khoản / thiết bị | guest 5/giờ/thiết bị · recover 5/giờ/thiết bị (300/giờ toàn máy chủ: **chỉ CẢNH BÁO**) · join 0,5/s burst 10 (**1 chỗ giữ/tài khoản**) · HELLO **và RESUME** 1/s burst 10 · refresh 1/s mỗi token |
| IP (lỏng vì CGNAT) | guest **30**/giờ (/48) · recover **20**/giờ (/48) · refresh 10/s · join 50/s · WS mới 20/s burst 300 · socket chưa HELLO ≤ **64/IP** (/48 IPv6), ≤ **5.000** toàn máy; tin đầu không phải PING/HELLO → 1008 ngay |

---

### A.5 Chat an toàn — luật khoá, chống vu khống, bộ lọc

Mục 5 cũ của tôi có luật nhưng thiếu **cơ chế chống vu khống** và **số đo corpus**.

**Dịch vụ `chat`** (§3.3): chỉ SAY từ client (SYSTEM/PARTY → `CHAT_CODE.CHANNEL`); bán kính **40 m** do gateway chọn người nhận. Tần suất **1 tin / 2 s, burst 3** theo tài khoản; `playSeconds < 600` → **slow mode 1 tin / 5 s, burst 1**; trả `retryAfterMs`. Lặp: trong **30 s**, trùng sau chuẩn hoá hoặc **Levenshtein ≤ 2**; câu < 6 ký tự chỉ so trùng hẳn. Bị chặn: không gửi nhưng **vẫn ghi `chat_log`**; mỗi lần chặn = **1 điểm** (tình dục/miệt thị/lừa đảo = **2**); **≥ 5 điểm trong 10 phút → khoá tự động**. Thang khoá theo **số lần khoá trong 30 ngày**: 10 phút → 1 giờ → 24 giờ → **khoá ẩn 7 ngày**.

**Chống vu khống (SEC-2 = SO-5, §7.6)** — mục 5 cũ của tôi ghi "≥ 3 người khác nhau báo trong 10 phút → khoá tự động", đó là **bản chưa sửa**:
- Báo cáo chỉ **tính** vào tự khoá khi có **bằng chứng** (dòng `chatRef` của người bị báo trong 10 phút, hoặc một dòng đã giao, không ẩn, trong **60 m** quanh người báo trong 10 phút) **VÀ** người báo **đáng tin** (tài khoản ≥ **1 ngày**, ≥ **30 phút** chơi).
- Đếm người khác nhau theo **tài khoản VÀ theo IP công khai (/64**; IP riêng/loopback không gộp).
- **Mọi** báo cáo vẫn vào hàng chờ (chủ dự án xem được) — chỉ phần *tính điểm* bị siết.
- Thang tự động từ báo cáo **dừng ở mute 24 h**, **không bao giờ** leo tới khoá ẩn.
- "Bỏ qua" một báo cáo **gỡ luôn** khoá tự động mà nó gây ra.
- Migration `024_report_evidence.sql` (`evidence`, `counts`, `reporter_ip`, `hits`, `purged_at`).

**Ngữ cảnh báo cáo**: ≤ **20 dòng** do **MÁY CHỦ** lấy (không nhận từ client): quanh dòng `chatRef` (hoặc lúc báo), **±15 phút**, chỉ dòng của người bị báo, người báo, hệ thống và người trong **60 m**; dòng bị báo có `mark`; lưu bản sao trong `reports.context` để dọn `chat_log` không làm mất.

**Khoá ẩn**: `handle` trả `ok:true, shadow:true` → gateway chỉ gửi lại cho người gửi; **người bị khoá ẩn không bao giờ được báo cáo**. **Tự hại**: dòng bị chặn vẫn trả `support` → gateway gửi `EVENT SUPPORT_LINE` **TRƯỚC** `CHAT_REJECTED`, **không tính strike**, và luôn ghi báo cáo nguồn `filter`.

**Bộ lọc** (§3.2): `FILTER_VERSION = 1`; `filterChat(text) → {ok, text, action, reasons}` đúng **4 khoá**; thêm `analyzeChat(text, opts) → … + {flag, support, hits}`, `getLists()`, `listsVersion()`. Pipeline: chuẩn hoá hiển thị (NFC, bỏ zero-width/bidi/BOM/soft hyphen/Hangul filler/tag; ≥ 4 ký tự giống → 3; ≥ 8 chữ cái mà ≥ 70 % viết hoa → viết thường; **≤ 140 code point** sau chuẩn hoá) → tách từ (NFKC từng code point, Kirin/Hy Lạp giống Latin → Latin; dấu chen, số/ký hiệu thay chữ, `*` = chữ giấu thử mọi nguyên âm; chuỗi chữ rời được nối) → khớp mẫu theo chỉ mục từ đầu (**≈ 40 µs/tin**) → bộ dò bằng mã (link/tên miền, SĐT/STK ≥ 9 chữ số sau khi bỏ dấu cách/chấm/gạch, **≥ 3 chữ số khác nhau**, bỏ qua tiền kiểu `125.000.000`, không nối qua `/` `:`; nick MXH) → hành động **block > mask > flag > pass**.

**Số đo corpus** (§3.2): `chat_ok.txt` **532** câu, `chat_bad.txt` **338** câu. 15/10/2026: **532/532** câu thường qua (100 %), **333/338** câu xấu bị bắt đúng mức (**recall 98,5 %**), precision 100 % (block 259/261, mask 35/35, flag 39/42). Tốc độ: trung bình **37 µs**, p50 33, p99 **142 µs**, max 1,2 ms (GC) trên **17.400** lượt. Câu cố ý để lọt: `dau buoi`, `cho xem hàng`, `ở quận nào`, `hẹn gặp nhé`, `gui anh di`.

Sau vòng sửa 1 (§7.7): **142 câu lách MỚI + 142 câu vô hại MỚI** của người kiểm tra — bắt **96,5 %** (trước **52,8 %**); dương tính giả **1,4 %** (chỉ bị CHE: `vl` = vật lý, `cl` = chất lượng; trước 5,6 % gồm cả chặn + flag `hate`). Toàn bộ corpus: bắt **97,7 %** (469/480), câu thường qua **99,7 %** (672/674). Còn lọt: `kb zép`, `kênh yt … hp3dvn`, `3//`, hẹn gặp ở cổng trường, `mai đi chơi với anh không`.

**Nhật ký chat**: vòng nhớ **2.000 dòng** + ghi lô mỗi **1 s**; giữ **30 ngày** (`CHAT_LOG_DAYS`), dọn mỗi **6 giờ**; job purge xoá `context` của báo cáo đã xử lý/bỏ qua quá 30 ngày, xoá báo cáo bỏ qua quá **90 ngày**; báo cáo đang mở giữ nguyên. `msgRef` u32 tăng dần, **nối tiếp sau khởi động lại**.

**Tên nhân vật** (`checkNickname`): **3–16** code point; chỉ chữ Latin (có tiếng Việt), số, cách, `_ . -`; không mở/kết bằng ký tự ngăn, không 2 ký tự ngăn liền; ≥ 2 chữ cái; `reserved.txt` (bỏ dấu, `4dm1n`); thương hiệu (`js/brands.js`); ≥ 7 chữ số → lý do **`contact`**; tục. Vòng sửa MP-2b (§9.10): **≤ 2 dấu kết hợp trên một chữ**, không dấu đứng sau số/ký hiệu (chống "Zalgo").

---

### A.6 Quản trị và cảnh báo

**Lớp an ninh** (§3.6) — 6 lớp, mục 5 cũ của tôi chỉ có 3:
1. **IP nguồn** cho **cả** cổng admin (kể cả `/metrics`, `/healthz`): mặc định chỉ `127.0.0.0/8`, `::1` (cả `::ffff:127.0.0.1`); `ADMIN_ALLOW_IPS` thêm CIDR. **Trong Docker**, lưu lượng từ cổng publish 127.0.0.1 đi vào container **từ gateway mạng compose** — sau SEC-3 (§7.6) đó là **portal**, nên `ADMIN_ALLOW_IPS = HPMP_PORTAL_IP/32` trên mạng `adminlink`.
2. **Host** phải `127.0.0.1` / `localhost` / `[::1]` (bất kỳ cổng) hoặc `ADMIN_ALLOW_HOSTS` → chặn DNS rebinding.
3. **Origin** (nếu có) phải đúng `http://<host>`; `Origin: null` bị từ chối; preflight CORS **luôn 403**.
4. Ghi (POST/PUT) chỉ nhận `content-type: application/json`.
5. **Xác thực**: Bearer `ADMIN_TOKEN` (**32 B** tự sinh, so sánh thời gian hằng) **hoặc** phiên cookie `hp_admin` (HttpOnly, SameSite=Strict, Path=/admin, **12 giờ**, hết hạn sau **2 giờ** không dùng, tối đa **20 phiên**) + `x-csrf-token` cho mọi ghi. Đăng nhập sai: **5 lần / 15 phút / IP** → khoá 15 phút; **20 lần/giờ toàn cục** → khoá **mọi** IP 15 phút. Ghi `admin_audit`.
6. **Header trả về**: CSP `default-src 'self'` + `frame-ancestors 'none'`, XFO DENY, `nosniff`, `no-referrer`, `no-store`. Chữ người chơi chỉ bằng `textContent` (smoke kiểm `<img onerror>` hiện thành chữ).

**API** (§3.6) — mục 5 cũ của tôi thiếu gần hết: `GET /admin` · `/admin/static/{admin.js,admin.css}` · `/admin/mapdata.js` (bản đọc-chỉ của `js/mapdata.js`) · `POST /admin/api/login|logout` · `GET /admin/api/session|status|meta` · `GET /admin/api/live?since=<seq>` (trang gọi mỗi **1,5 s**) · `GET /admin/api/chat?account=&q=&flagged=1&before=&limit=` · `GET /admin/api/reports?status=open|actioned|dismissed|all` · `POST /admin/api/reports/:id/action` (`mute10m|mute1h|mute24h|mute_forever|shadow|kick|ban|warn|dismiss` — một quyết định đóng **mọi** báo cáo đang chờ về cùng người, trừ **báo cáo của bộ lọc** (SO-4)) · `GET /admin/api/players?q=` · `GET /admin/api/players/:id` · `POST /admin/api/players/:id/sanction` · `POST /admin/api/sanctions/:id/revoke` · `GET|POST /admin/api/invites {count ≤ 500, uses ≤ 1000, days, note}` · `POST /admin/api/broadcast {text ≤ 200}` · `POST /admin/api/restart {seconds}` · `GET /admin/api/filter` · `POST /admin/api/filter/reload` · `PUT /admin/api/filter/:list {text}` · `POST /admin/api/filter/test {text}` · `GET /admin/api/audit` · `GET /admin/api/netprobe?days=14` · `GET /admin/api/alerts` · `POST /admin/api/alert {kind, text}`.

Trang (§3.6): bản đồ 2D đường `ROADS_DT` + **vòng chơi 1.588 m** + chấm người chơi (kéo/phóng/bấm); chat trực tiếp tô màu (đánh dấu/chặn/che/khoá ẩn/hệ thống); Báo cáo (ngữ cảnh 20 dòng + nút một chạm, nhãn "AN TOÀN TRẺ EM — xem trước", "N lần bị đánh dấu", cờ an toàn luôn xếp đầu); Người chơi; Mã mời (hiện **một lần**); Thông báo; Bộ lọc (thử câu, sửa/lưu từng danh sách, nạp lại, lịch sử); Mạng; Nhật ký; sáng/tối theo hệ điều hành; chạy ở bề ngang điện thoại.

**Sửa danh sách lọc** (§3.6, §5.6): `PUT` kiểm cú pháp rồi ghi vào `<DATA_DIR>/filter/<list>.txt` (ghi tạm + đổi tên) và nạp lại; khi nạp, mỗi danh sách lấy từ `<DATA_DIR>/filter/` nếu có, ngược lại `server/data/filter/` (**bản commit**). Dev: hai chỗ là một → sửa thẳng repo; Docker: `DATA_DIR` là volume **`gamedata`** gắn `/data` → sửa trên trang quản trị **không** vào ảnh, muốn đóng gói phải build lại.

**Cảnh báo Telegram** (§3.5): mỗi loại ≤ 1 tin / **60 s** (`degrade` **5 phút**; `selfharm`, `crash`, `backup`, `start`, `stop` **không chờ**), tổng ≤ **30 tin / giờ**; tệp `run.marker` phát hiện "crash" (lần trước không dừng sạch). **SEC-3**: cảnh báo đi qua `TELEGRAM_VIA=portal:8443` (container portal là **đường ra Internet duy nhất** của mạng game; kiểm chứng chỉ đầu-cuối: HTTP 302, chứng chỉ CN `api.telegram.org`).

**Netprobe** (§5.3): WS `/probe` chỉ PONG cho PING, tin khác → 1008; ≤ **256** socket toàn cục (503), ≤ **8** mỗi địa chỉ (429), ≤ **64** PING mỗi socket, PING cách nhau ≥ **80 ms** (4006), tự đóng sau **60 s**. `POST /v1/netprobe` kiểm miền giá trị + `min ≤ median ≤ p95 ≤ max`; **6 lần / 10 phút** mỗi địa chỉ, **120/phút** toàn cục, body **2 KB**; bảng `netprobe_results` (migration **030**) **không lưu IP, user-agent hay tài khoản**; giữ **90 ngày**, dọn mỗi 6 giờ.

---

### A.7 Vận hành, Docker, tunnel

**Ảnh game** (§5.1): `node:24-trixie-slim@sha256:173f1258…` (glibc **2.41**; uWS cần ≥ **2.38** — `node:24-bookworm-slim` glibc 2.36 **lặng lẽ lùi về `ws`**), `npm ci --omit=dev --ignore-scripts`; whitelist `server/Dockerfile.dockerignore`: `server/{src,admin,data/filter,package*.json}`, `js/shared/`, `js/terrain.js`, `js/mapdata.js`, `js/brands.js` (+ `js/xsection.js` thêm khi tích hợp). Bước build `import('/app/server/src/main.js')` liên kết toàn bộ đồ thị import → **thiếu file là build đỏ**, không phải lỗi lúc khởi động; build in `uWS: OK`. Test `ops_static.test.js` lần theo import từ `main.js` và báo đỏ nếu file `js/` chưa whitelist. Ảnh **150 MB**.

**Compose** (§5.1) — mục 5 cũ của tôi thiếu `portal`, `adminlink`, `cfout` và các giới hạn:

| dịch vụ | mạng | cổng host | giới hạn |
|---|---|---|---|
| game | hostlink*, edge, backend, **adminlink** | `127.0.0.1:${HPMP_GAME_PORT:-9100}`, `…:9101` | 4 CPU, 2 GB, 512 pid, nofile 16k |
| db | backend | — | 2 CPU, 1 GB, 256 pid; postgres:17 ghim digest, user 999, tmpfs `/var/run/postgresql` |
| **portal** | hostlink, adminlink | giữ `127.0.0.1:9100/9101` + lối ra `portal:8443 → api.telegram.org:443` | 1 CPU, 128 MB, 64 pid |
| tunnel / quicktunnel (profile) | edge, cfout | — | 0,5 CPU, 256 MB |
| backup (profile) | backend | — | 0,5 CPU, 256 MB; pg_dump -Fc **03:15 giờ VN**, giữ **14 ngày** |

\* Sau SEC-3, **game KHÔNG còn trên `hostlink`** — chỉ portal. Đây là chỗ mục 5 cũ của tôi mô tả đúng một nửa (tôi có nhắc `ADMIN_ALLOW_IPS (portal /32)` nhưng không nói game đã rời `hostlink`).

Anchor `x-hardening`: `read_only`, `no-new-privileges`, `cap_drop: [ALL]`, log json-file 10m × 5; **`restart: "no"`** (SO-8 — portal, tunnel, quicktunnel, backup); game và db `on-failure:5`. **Bind mount duy nhất** `./data/backups`. `edge`/`backend` là `internal: true`. Kiểm bằng container node trên `hpmp-ops_edge`: `game:9100/healthz` 200, `game:9101/healthz` và `/metrics` **403**, `db:5432` không phân giải, `1.1.1.1` ENETUNREACH.

**Ingress** (§5.1): `^/(play|probe|healthz)$` và `^/v1/` → `http://game:9100`, còn lại `http_status:404`; named tunnel phải là loại **quản lý cục bộ** (tạo bằng CLI). `admin_edge_guard` (§5.2) trả 403 khi có header Cloudflare (`cf-connecting-ip`, `cf-ray`, `cf-warp-tag-id`, `cf-ipcountry`, `cdn-loop: cloudflare`), hoặc IP trong `ADMIN_DENY_CIDRS`, hoặc `ADMIN_ALLOW_CIDRS` khác rỗng mà IP không nằm trong; CIDR sai → **khởi động lỗi** (không âm thầm tắt lớp bảo vệ).

**Script** (§5.4): `chung.ps1`, `mo-may-chu`, `tat-may-chu`, `trang-thai`, `khoa-khan-cap`, `sao-luu`, `khoi-phuc` (mặc định **diễn tập** trên container nháp `--network none --tmpfs …`, `pg_restore --exit-on-error`, đếm bảng, so DB sống; `-KhoiPhucThat` tự sao lưu trước, DROP/CREATE, `pg_restore` qua stdin bằng `cmd /c <` vì `docker cp` không ghi được vào tmpfs / root FS chỉ đọc), `tao-ma-moi`, `cai-lich`, `giu-may-thuc` (`SetThreadExecutionState(ES_CONTINUOUS|ES_SYSTEM_REQUIRED)`; bản thật chạm `%TEMP%\hpworld_server_live.txt` mỗi **60 s**). `mo-may-chu` **KHÔNG `--build`** khi game + portal đang chạy và `/healthz` ok (Compose v5.1 `up --build` tạo ảnh ID mới dù mọi lớp CACHED → tạo lại container → ngắt mọi người ~**10 s**). `-TestMode` **bắt buộc** `HPMP_PROJECT/HPMP_GAME_PORT/HPMP_ADMIN_PORT` khác bản thật (hpworld/9100/9101); từ vòng sửa 2, `-TestMode` cũng đặt `HPMP_IMAGE=<bộ>-game:local` (trước đó ghi đè ảnh bản thật).

**Số đo vận hành** (§5.5): compose up → `/healthz` **9–11 s**; container game `ReadonlyRootfs=true`, `CapDrop=[ALL]`, 0 mount; `tat-may-chu` **6,6 s** (trước khi sửa `trap` của script backup: **15,8 s**); `khoa-khan-cap` **2,0–2,6 s**; giữ máy thức đọc `CallNtPowerInformation` = **0x3**; sao lưu một lần **23 KB, < 2 s**; diễn tập khôi phục **3,9–4,0 s**, **9 bảng**; khôi phục thật **9 s**; quick tunnel PING `/probe` qua `wss://*.trycloudflare.com` **p50 54,6 / p95 57,8 / p99 61,1 ms**, mất **0/90**; 8 socket song song × 30 PING p50 54,7 ms, mất **0/240**; qua `127.0.0.1:9140` p50 **1,8 ms**; `npm audit --omit=dev` **0 lỗ hổng**.

**Sửa vận hành đáng nhớ**: OPS-STALE-TUNNEL-URL (§9.10) — sau khi khởi động lại máy, container quicktunnel nằm Exited; `up -d` chạy lại **chính nó** và log json-file còn địa chỉ **CŨ**, hàm đọc khớp cuối in ra link chết màu xanh. Nay `Get-QuickTunnelUrl` = `docker inspect` (Running + StartedAt) rồi `docker logs --since <StartedAt>`, và `Start-QuickTunnelFresh` = `rm -f -s` + `up -d --force-recreate`; địa chỉ in lần trước nhớ ở `server/data/quicktunnel_<bộ>.txt` → báo "ĐỊA CHỈ ĐÃ ĐỔI". **Loại lỗi "im lặng sai"** đáng nhớ nhất trong toàn bộ SERVER.md.

---

### A.8 Số đo tải thật (bot + máy chủ thật)

Mục 5 cũ của tôi chỉ có "600 mượt, 1.000–1.200 trượt p99". `SERVER.md` có bảng đầy đủ ba vòng đo. Máy: **Ryzen AI 9 HX 370 (24 luồng), 31 GB, Windows 11, Node 24.15**; máy chủ chạy **thẳng trên Windows** (uWS) trừ dòng "Docker"; bot chạy **cùng máy** (tiến trình con, ~**7–9 %** một lõi / 100 bot ở đường tích hợp).

**§6.5 (tích hợp 15/10)**: smoke 50 × 60 s → tick p50 **0,8** / p99 **2,5 ms**, snapshot p95 **35 B**, RSS 89 MB, RTT p50 1,4 ms. ramp 0 → 1.200: **100 %** vào, **0** CORRECT, snapshot p95 278 B (max 680), RSS 243 MB, xuống p50 1,4 KB/s (đỉnh 5 s 3,7), tick p50 **19** / p99 **69–73**, event-loop p99 89–141, thang L0→L1→L2→L1. ramp **Docker** (container Linux): p95 548 B (max 1.067), RSS 211 MB, đỉnh 7,4 KB/s, tick p50 **16** / p99 80–83, thang tới L2. hotspot 300: bản ghi/snapshot p50 **85**, **max 96**, đỉnh 5 s **9,0 KB/s**, 0 khách > 12 KB/s, tick 6,4/12,8, 0 CORRECT. stress 2.000: thang 1→0→1→2, **1.200 vào đúng trần, 800 xếp hàng (6.743 lượt hỏi), 0 SERVER_FULL**, RSS 272 MB. reconnect 1.000: **1.000/1.000** resume cùng netId, bắt tay p50 4,5 / p95 31 / max 126 ms. abuse: **14/14** lớp trong hạn, speed-hack **100 %**, p50 453 / max 555 ms. netem-lite 300: 0 CORRECT, RTT bot netem p50 186 / p95 511 ms. Quick tunnel 20 bot: RTT p50 57,9 / p95 62,7 / p99 66,5; mở WS p50 159 ms. `npm test` **126 + 1 bỏ qua**, `test:pg` **40/40**.

**§7.9 (vòng sửa 1)**: abuse **16** lớp (thêm `clock_dilation` 11/11 CORRECT p50 **1.376** / max **1.505 ms** — hạn 2 s vì xô tha thứ 2 s là thiết kế; `resume_loop` 9/9 p50 **790** / max 849 ms); reconnect 1.000/1.000, bắt tay p95 **47,5** / max 267 ms, **0 CORRECT** cho bot trung thực sau resume; ramp 1.200: tick p50 18,7 / **p99 70–78**, event-loop p99 **84–229**, thang **L0→L1→L2→L3→L4 (10 s)→L3→L2→L3→L2** (giờ **thấy** độ trễ vòng lặp); Docker `-TestMode` **26 s**, 20 bot qua portal tick p99 **0,93 ms**, event-loop p99 **5,9 ms**; bộ lọc 96,5 % (câu lách mới); `npm test` **147 + 1**, `test:pg` **61/61**.

**§8.4 (vòng sửa 2, đo lại sạch)**: smoke: **lag p99 2,1 / 3,5 ms** (timer cũ 12,2). hotspot: tick 7,3/27, lag 8/15, L0. reconnect (các lần **không** có worker bot chết): 1.000/1.000, bắt tay p50 4–4,5 / p99 75–103 ms, tick p50 16 / **p99 52–56**, lag 56–67, thang chỉ tới L1. ramp Windows: tick p50 **23** / p99 65–68, lag 116–159, L2. ramp **Docker**: tick p50 **13,6** / p99 64–67, **lag p99 31–57**, chỉ L1. abuse 16/16, speed_hack 46/46 p50 426 / max 545, clock_dilation 11/11 p50 1.379 / 1.485. `npm test` **154 + 1**, `test:pg` **61/61**.

**Ba nguyên nhân gốc của "p99 trượt"** (mục 5 cũ của tôi chỉ ghi "giới hạn thực tế Windows + nhiễu máy"):
1. **Số đo cũ sai**: `monitorEventLoopDelay({resolution: 5})` ghi khoảng cách giữa hai lần chạy của **timer 5 ms** → một tiến trình Node **rảnh hoàn toàn** đọc p50 **15,5** / p99 **16,6 ms** trên Windows (lượng tử timer **15,6 ms**). Nay đo bằng **worker thread gửi đồng hồ mỗi 5 ms** (đúng thứ một tin WebSocket phải chờ); số cũ vẫn xuất đã trừ độ phân giải. Kiểm: rảnh → probe p50 **0,11** / p99 **0,27 ms**; khối 4 ms mỗi 50 ms → p99 4,2; khối 19 ms → 19,2. Đối chiếu khi tải: probe p99 khớp RTT PING→PONG p99 của bot (ramp 1.200: 116–159 vs 130 ms).
2. **`send()` của uWS trên Windows 14–30 µs/lần** (Linux trong container **3,5 µs**) — profile ramp 1.200: `send` **37 %** tick, AOI 13,5 %, xử lý tin đến 12 % (kiểm di chuyển 5 %). Đã **chia lát tick 4 ms**; A/B cùng phiên 600 CCU: lag p99 **26 vs 62 ms**, RTT PING p95 **18,7 vs 30,1**, p99 **44,8 vs 70,6**, tick p99 39 vs 47, thang L0 vs L1. Ở 1.200 CCU hai cách gần nhau (tick p99 66 vs 78, lag 141 vs 133) vì máy chủ đã gần bão hoà một lõi.
3. **Tiến trình "OLED Care" của ASUS ~145 % một lõi** bật lúc máy rảnh, làm đầu dò thuần JS có p90 = **1,5–2 × p50** và **p99 = 3–4 × p50**; ưu tiên cao không đổi gì. Cộng lại: trên máy này **tick p99 < 25 ms và lag p99 < 20 ms ở 1.200 CCU không đạt và không đạt được bằng sửa JS** — cần đo trên Linux riêng/VPS với bot ở máy khác, hoặc tách gửi snapshot sang nhiều luồng uWS.

**Bot harness** (§4): 7 kịch bản `smoke 50×60 s`, `ramp 1.200×600 s`, `hotspot 300×300 s`, `stress 2.000×300 s`, `reconnect 1.000×150 s`, `abuse 200×60 s`, `netem-lite 300×180 s`; **14 → 16 → 17 lớp tấn công**; chi phí bot **≈ 4–5 % một lõi / 100 bot**, RAM **≈ 105 MB nền mỗi tiến trình** + < 2 MB/100 bot → 1.200 bot ≈ 6 tiến trình ≈ 0,6 GB. Đồ thị đường thật nối ngã ba chữ T (≤ 8 m) → thành phần lớn nhất **≈ 3.000 nút / ~111 km** (không nối chỉ ~47 km).

---

### A.9 Phía game GĐ1 (§9) — mục 5 cũ của tôi gần như không có

**Tệp**: `js/net/config.js`, `net_worker.js` (Web Worker giữ WS, PING 2 Hz 10 s đầu rồi 1 Hz + `ClockSync`, giải mã bằng `codec.js`, bảng slot → **`Float64Array` TRANSFER** về luồng chính; mốc giờ snapshot = min(giờ đến − tick·50 ms); nối lại RESUME trong 60 s, backoff 1-2-4-8 s + 0–1 s; 4001/quá 60 s → xin vé mới; 4002/4003/4004/4009 → không tự nối), `session.js` (HTTP guest/refresh/recover/join; `hp3d.mp.v1` **theo gốc máy chủ**, access token **chỉ RAM**), `correct.js` (**≤ 6 m** kéo mượt **0,15 s**, lớn hơn nhảy hẳn; đang cưỡi thì dời `vehicle.pos` + dừng xe), `telemetry.js`, `net.js`, `remote_avatars.js` + `interp.js` + `nametags.js`, `js/ui/chat.js`.

**Điểm nối `main.js`** (§9.2): chỉ import `js/net/*` khi có `?server=` / `hp3d.server` / `NET_DEFAULT_ON` (= `DEFAULT_SERVER` khác rỗng — đúng như mục 5 cũ của tôi, có test `mp2_nonet` kiểm **0 WebSocket, 0 request API**); `net.preFrame(dt)` sau `clampToPlayArea`, `net.frame(dt, camera.position)` sau camera, `net.attach(...)` sau khi có người chơi/xe/ngày-đêm, `net.onStart()` trong `startGame()`.

**Hành vi**: vào thành phố → WELCOME đặt ở `spawn` máy chủ; READY lúc vào game; STATE **15 Hz đi / 2 Hz đứng** (chế độ theo **PHÍM chạy**, không theo vận tốc ước lượng — để không lệch cửa sổ 300 ms; AIR khi nhảy; BUSY khi mở bảng/chat); `clientMs` = u16 của `performance.now()` **TRANG**, giữ qua RESUME. Mất máy chủ → HUD đổi ngay, quá **3 s** chưa RESUME thì báo + xoá người khác; tự nối lại, sau 60 s thì xin vé mới, backoff 2→15 s. Ngày/đêm chung: `syncTo(dayTAt(serverNow, dayEpoch, dayLength))` **1 Hz**, hằng thời gian ~2 s, lệch > 0,01 ngày thì nhảy + nướng lại IBL.

**Người chơi khác (C2)**: ≤ **5 draw call** cố định cho mọi N; trần TIER ≤ 1 → **40**, TIER ≥ 2 → **96**; 3 bộ đệm instance xoay vòng, `userData.noCull`, `raycast = () => {}`, bounding sphere **220 m**. Nội suy: delay **100–150 ms** (10 Hz → 120, tầng xa 5 Hz → 150), ngoại suy **≤ 250 ms**, τ **90 ms**, nhảy khi lệch > **8 m**. Đo trong game (1 người, trễ 35 ms + rung 0–60 ms + đuôi 4 %, kẹt TCP 1,2 %/snapshot 300–700 ms, rớt mạng 40–42 s): sai số vị trí p50 **0,07 m**, p90 0,18, p95 **0,23**, p99 1,34, max 5,4 m; bước khung lớn nhất 0,94 m; trễ hiển thị **265 ms** (delay 120 + tuổi mẫu 145).

**Đầu-cuối**: `mp2_c1_e2e.mjs` **19/19** bước (30 bot, 1 Chrome) → `mp2_int_e2e.mjs` **24/24** với **96 bot** thật → sau fixer **27/27**. Vào thành phố **1,7 s**; 82/96 bot trong 60 m sau 141 s. Chi phí 96 người trong khung, TIER 3: draw call tổng **412 → 416** (+4), tam giác +89 k, khung **9,07 → 10,52 ms** (+1,45), fps không kẹp 110 → 95 (**60 fps vsync không đổi**); TIER 1: 526 → 528 (+2), +41 k tam giác, 5,60 → 6,18 ms (+0,58). `ra.frame()` 0,31 ms TIER 3 / 0,20 ms TIER 1.

**Fixer client đáng nhớ**:
- **NC-1** (§9.7): CORRECT nhỏ (1,5–6 m) đặt `nextStateAt = 0` → khung sau gửi STATE khi mới kéo ~11 % → CORRECT dây chuyền (**15 lần/2,5 s**) → kick. Nay **không gửi STATE khi đang kéo**; test với Validator thật, 60/30 Hz × RTT 5/50/150 ms × lệch 1,5–5,95 m: **đúng 1 CORRECT, 0 kick** (bản cũ 3–8).
- **NC-2**: sau RESUME, người rời trong lúc mất kết nối thành **bóng ma vĩnh viễn**. Nay `recon` đối chiếu ENTER, chốt khi snapshot sau keyframe có 0 ENTER hoặc **2 s**; e2e: 6 bot rời + bị kick trong lúc mất kết nối → RESUME 1,9 s, **0 bóng ma**, 96 → 90.
- **NC-3**: bước **LÊN** tick (máy chủ bỏ tick) chỉ theo sau **6,4 s** → mọi người khác bị ngoại suy/khựng. Nay `TickBase` lấy lại mốc khi 12 mẫu cuối là **cao nguyên** (dao động ≤ 60 ms) và cao hơn mốc > 40 ms: khung đang ngoại suy K=2/4/8 từ **80/100/100 %** xuống **9/22/34 %**; sai số p95 0,29/0,74/1,62 m.
- **UX-1**: mọi thời lượng hiện "22" (thay tham số trên chuỗi đã thay) → nay "🔇 Bạn bị khoá chat 10 phút."
- **SAFE-1**: `?server=` lạ được nhớ ngầm → đường lừa lấy mã khôi phục. Nay hộp "⚠️ Máy chủ lạ" hiện **TRƯỚC mọi request** (không làm mới token, không tạo tài khoản, không gửi mã khôi phục); kiểm: **0 request** tới máy lạ.
- **SAFE-2/3**: danh sách chặn theo **netId** (netId cấp lại sau restart) → xoá ở mọi WELCOME không resume; bảng **👥 Người chơi quanh đây** cho báo cáo/chặn người **chưa chat**; `remote_avatars.hide(netId)` ẩn thân/vòng sáng/bảng tên/chấm minimap.
- **MOB-1/2/3 + MOBILE-PORTRAIT-HUD**: màn tiêu đề ngang nút dưới nếp gấp; dọc 390 px `#topRight` tràn trái; chat đè bảng nhiệm vụ; minimap đặt style nội tuyến 210×165 nên luật 150×118 **chưa từng ăn**. Nay `mp_mobile_hud.mjs` đo hộp chữ nhật thật: **10/10**, không giao nhau.
- **Riders R1–R6** (§9.8): e2e base có **64 CORRECT** cho bot trung thực (SPEED 35 = **28 bot cùng 1 ms** cửa sổ 300 ms + 7 bước đầu sau khởi động lại; SERVER_MOVE 29) → sau sửa **0**; `mp_converge` 96 bot, **122 lần khựng** + restart máy chủ ở giây 170 → **0 CORRECT**; `mp_riders` 698 s trên xe, 4,6 km, max 15,64 m/s, cao nhất 20,6 m (nhịp HVT): **0 CORRECT, 0 dòng correct/violation**.
- **Nametags** (§9.9): đám đông 13 m — cặp bảng chồng **14,7** (tối đa 26) → **0,64** (tối đa 4); nháy **1,84/s → 0**; rác `nametags.js` **326 → 21 KB/s**, `remote_avatars.js` **1.250 → 257 KB/s**.
- **QAGATE-BYPASS**: `?qa=1` có hiệu lực ở **mọi** host → nay localhost luôn, LAN riêng cần `?qa=1`, host công khai **không bao giờ**; bản thật có multiplayer thì tay cầm QA **luôn null**.
- **DEPLOY-VERSION-GAP**: ảnh máy chủ có `HPMP_BUILD` (git HEAD 7 ký tự) → `/healthz build`; `deploy-pages.yml` ghi `version.json` {sha, date}; `Test-BuildVersions` cảnh báo "BẢN CŨ … tat-may-chu rồi mo-may-chu" / "Pages chưa có version.json".

---

### A.10 Việc còn mở (theo SERVER.md)

§6.6, §7.10, §8.6, §9.6, §9.9, §9.10: (1) **tick p99 < 25 ms / lag p99 < 20 ms ở 1.200 CCU chưa đạt trên máy này** — cần VPS Linux + bot máy khác, hoặc gửi snapshot đa luồng uWS; (2) **connect token** cho `/play` (chặn chiếm pool socket chưa HELLO) **chưa làm**; (3) kiểm **gia tốc**, mô hình **độ cao mặt cầu nâng** trong `js/shared`; (4) harness bot: worker chết **0xC0000409** (~1/2 số lần reconnect 1.000 trên Windows) — cần dump; (5) chất lượng khi đông người mới: tài khoản mới đều xuất hiện ở **8 điểm** → AOI chạm trần 96 cùng lúc; (6) `ADMIN_DENY_CIDRS`/`ADMIN_ALLOW_CIDRS`/`ADMIN_ALLOW_HOSTS`/`CHAT_LOG_DAYS` vẫn đọc `process.env`; (7) danh sách từ cần **người Việt bản ngữ** duyệt; (8) named tunnel **chưa thử thật**; (9) mã khôi phục **vĩnh viễn**, chưa có "đổi mã + đăng xuất thiết bị khác"; (10) chặn chỉ ẩn **chat**, hình + bảng tên người bị chặn vẫn hiện; (11) phần rác còn lại của `remote_avatars.js:frame` nằm ở `interp.js` (`Math.hypot` cấp phát) — sửa ở tệp đó; (12) `core_move.test.js` còn mojibake `â†’`; (13) gian lận **trong dung sai** (×1,15–1,2) cố ý không bắt.

---

### A.11 Các chỗ **mục 5 cũ của tôi SAI hoặc THIẾU**

| # | Mục 5 cũ nói | SERVER.md nói (đúng) |
|---|---|---|
| 1 | `spawns.js`: 8 điểm … cách nhau **≥ 250 m** | **≥ 330 m**; kèm điều kiện đầy đủ: trên vỉa hè phố thật, `isWater` false + không nước trong 3 m, ≤ **1568 m**, không phải cầu nâng, cách cầu ≥ **20 m**, cách footprint ≥ **1 m**, jitter **±2,5 m** (§1.2) |
| 2 | AOI dùng **3×3 lân cận** | Từ vòng sửa 1: **mọi ô giao hình vuông ±(bán kính + 8 m)** (≤ 7×7, thường 4×4); 3×3 chỉ bảo đảm ~112 m (§2.5, §7.3) |
| 3 | Thang suy giảm quyết theo **p99 thời lượng tick** | Quyết theo **max(p90 tick, p90 độ trễ bắt đầu tick − 16 ms)**; hành vi L3 là "snapshot mỏng (bản thân + 16 gần nhất)", L4 ngừng nhận phiên mới (§2.5, §7.4) |
| 4 | Vé: "format `v1.<b64(29B)>.<b64(mac16)>`, 60 s" — không có độ dài | **62 ký tự** (§2.2), trong khi bảng kích thước §1.3 đo HELLO với vé **43 ký tự** = 52 B → **SERVER.md tự mâu thuẫn** |
| 5 | Vé sai → "SYSTEM AUTH_FAILED" (một mã) | **4 lý do**: BAD_TICKET 1 · EXPIRED 2 · REUSED 3 · **BAD_RESUME 4** (§2.3) |
| 6 | Mã khôi phục lưu **sha256** | Từ vòng sửa 1: **`HMAC-SHA256(RECOVERY_PEPPER, mã)`**, `recovery_hash_v = 2`, migration **011**; nâng cấp dòng cũ ở lần khôi phục thành công kế tiếp (§7.6 SEC-5) |
| 7 | Kiểm di chuyển chỉ có "cửa sổ 1 s/300 ms/4 s + ngân sách thời gian" | Thiếu hẳn: **xô tha thứ 2.000 ms** (nạp 10 ms/s), **trần tín dụng trễ 2.500 ms**, luật **vi phạm SPEED liên tiếp thứ k cộng min(k,3)** điểm, **RESUME không reset bộ kiểm**, **takeover không cộng thưởng mẫu đầu** (§2.4, §7.1) |
| 8 | "giữ bản sao toàn thế giới để nhìn xuyên zone" | SERVER.md **không mô tả zone/handoff nào**; GĐ1 là một thế giới + lưới ô 128 m + `aoi.js`. Câu đó của tôi là suy đoán từ ARCH (§2.1, §6.1) |
| 9 | "AOI … 3×3 lân cận; bán kính mềm 120/160 m, NEAR=40, CAP=96, budget 1.100 B, ENTER ≤ 24" | Đúng phần lớn, nhưng thiếu: ngân sách **/96 bản ghi**, bộ tích luỹ ưu tiên `+= w/(d+10)`, NAMES theo **`netId + gen`**, và luật **"im lặng > 16 KB thì BỎ snapshot, không ép keyframe"** (§2.5, §7.2) |
| 10 | `ADMIN_TOKEN` "≥ 24 ký tự" | **32 B** tự sinh; phiên cookie **12 h**, idle **2 h**, tối đa **20 phiên**; khoá **5 lần/15 phút/IP** và **20 lần/giờ toàn cục** (§1.1, §3.6) |
| 11 | Chat: "≥ 3 người khác nhau báo trong 10 phút → khoá tự động"; thang mute 10m→1h→24h→shadow 7d | Đó là **bản chưa sửa**. Nay: cần **bằng chứng** + **người báo đáng tin** (≥ 1 ngày, ≥ 30 phút chơi), đếm theo **account VÀ IP /64**, thang từ báo cáo **dừng ở mute 24 h**; thang khoá tính theo **số lần khoá trong 30 ngày**; thang điểm chặn **+1/+2, ≥ 5 điểm/10 phút** (§2.4, §3.3, §7.6) |
| 12 | Không có kích thước gói, mã đóng WS, mã EVENT/SYSTEM/CORRECT/ACTION_RESULT/SANCTION | Có đủ ở §1.3, §6.3 (xem A.1) |
| 13 | `npm test` "167 PASS" | SERVER.md ghi theo từng vòng: **39** → **68+1** → **72 (71+1)** → **126+1** → **147+1** → **154+1** → **160 (159+1)**; `test:pg` **40/40** → **61/61**. Con số **167 không có** trong SERVER.md — tôi lấy từ chỗ khác, phải bỏ hoặc ghi nguồn |
| 14 | Docker: "restart `no` (trừ on-failure:5 cho game/db)"; "bind mount duy nhất `server/data/backups`" | Đúng, nhưng thiếu **lý do (SO-8)** và hệ quả: sau khi khởi động lại máy, **portal/tunnel không tự bật** → không ai vào được cho tới khi chạy `mo-may-chu.ps1`; và thiếu container **portal** + mạng **`adminlink`**, `cfout`, `DATA_DIR` = volume **`gamedata`** (§5.1, §7.8) |
| 15 | "Máy phải **cắm sạc + không ngủ** (Giờ hoạt động Windows 8:00–23:59)" | Cơ chế thật là `giu-may-thuc` gọi **`SetThreadExecutionState(ES_CONTINUOUS\|ES_SYSTEM_REQUIRED)`** (kiểm bằng `CallNtPowerInformation` = **0x3**) + chạm `%TEMP%\hpworld_server_live.txt` mỗi **60 s**; "Giờ hoạt động" chỉ là lớp phụ (§5.4, §5.5) |
| 16 | "1.000–1.200 CCU trượt p99 — giới hạn thực tế Windows + nhiễu máy" | Nguyên nhân cụ thể + đã sửa một phần: số đo cũ **sai** (sàn timer 15,6 ms), `send()` uWS **14–30 µs** trên Windows vs **3,5 µs** Linux, tiến trình **OLED Care ~145 % một lõi**; đã thêm **chia lát tick 4 ms** + **đầu dò worker thread**; A/B 600 CCU: lag p99 **26 vs 62 ms** (§8.1–§8.3) |
| 17 | Danh sách lọc nằm ở `server/data/filter/*.txt` | Khi chạy lấy từ **`<DATA_DIR>/filter/`** trước (Docker = volume `gamedata`), chỉ khi không có mới dùng bản commit; sửa trên trang quản trị **không** vào ảnh (§3.6, §5.6) |
| 18 | Không nhắc netprobe | `/probe`: ≤ 256 socket, ≤ 8/địa chỉ, ≤ 64 PING/socket, ≥ 80 ms giữa hai PING, tự đóng 60 s; `POST /v1/netprobe` **6/10 phút/địa chỉ, 120/phút toàn cục**, bảng **không lưu IP/UA/tài khoản**, giữ **90 ngày** (§5.3) |
| 19 | Không nhắc bản dựng/phiên bản | `HPMP_BUILD` → `/healthz build`; `version.json` trên Pages; `Test-BuildVersions` (§9.10 DEPLOY-VERSION-GAP) |
| 20 | Không nhắc bot harness | 7 kịch bản + **17 lớp tấn công**, **4–5 % lõi / 100 bot**, **≈ 105 MB / tiến trình**, đồ thị **~3.000 nút / ~111 km** (§4) |
| 21 | Không nhắc fixer phía client | §9.7 (NC-1/2/3, UX-1, SAFE-1/2/3, MOB), §9.8 (R1–R6), §9.9 (nametags), §9.10 (6 phát hiện MP-2b) — **toàn bộ vắng** trong mục 5 cũ |
| 22 | "8 điểm (opera, bưu điện, Tam Bạc, Chợ Sắt, Ga, Lạch Tray, Chùa Hàng, Nhà thờ)" | Tên đúng: **Quảng trường Nhà hát lớn, Bưu điện thành phố, Hồ Tam Bạc, Chợ Sắt, Ga Hải Phòng, phố Lạch Tray, Chùa Hàng, Nhà thờ lớn** (§1.2) |

**Ba câu trong mục 5 cũ của tôi cần hạ cấp thành "chưa kiểm chứng"** (SERVER.md không nói tới): bố cục `Float64Array` `onSnap(...)` với 11 trường; hằng `SNAP_HDR=11 / ENTER_F=9 / UPD_F=7` "lặp ở hai tệp"; `ClockSync` "snap > 1 s". Chúng có thể đúng trong mã nhưng **không có trong tài liệu as-built**, nên không được trích như sự thật đã xác nhận.

