# R1b — vành A, góc Đông Bắc

GO cho dữ liệu ngoại tuyến theo `hp.ring-a.sector/1`: đủ 146 khóa, hai lượt độc lập và `--check` đạt 292 deep validations; mọi file payload raw/semantic và inventory khớp. Tóm tắt cuối ở `docs/R1b_REPORT.md`, bằng chứng tại `jobs-out/R1bFU`.

## Khóa và nguồn

146 khóa NE, x ≥ 0, z < 0, cạnh ô 450 m, khoảng cách nhỏ nhất chính xác từ hình vuông đóng tới gốc ≤ 6000 m. R0 đã loại các ô hoàn toàn trong lõi. Giữ nguyên 133 khóa A và 13 khóa biên B; không đổi sourceRing. Fixture `tests/fixtures/ring_a_ne/sector_input.json` bằng byte với attachment.

| z | x, gồm hai đầu | Số khóa | Nguồn B |
|---:|---:|---:|---:|
| -14 | 0…2 | 3 | 3 |
| -13 | 0…5 | 6 | 1 |
| -12 | 0…7 | 8 | 1 |
| -11 | 0…8 | 9 | 1 |
| -10 | 0…9 | 10 | 1 |
| -9 | 0…10 | 11 | 1 |
| -8 | 0…11 | 12 | 1 |
| -7 | 0…11 | 12 | 0 |
| -6 | 0…12 | 13 | 1 |
| -5 | 0…12 | 13 | 0 |
| -4 | 0…12 | 13 | 0 |
| -3 | 1…13 | 13 | 1 |
| -2 | 2…13 | 12 | 1 |
| -1 | 3…13 | 11 | 1 |

Base ghim: `f3e82085b069b901a3d7742479955adc1f848bf2`. SHA256 sectors R0: `51797e4bac2b9b70ade5734266132fa9123eed85346a05c0507891e7174ed768`. SHA256 CSV: `32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11`. SHA256 attachment sector: `ee4b46370e9c1019a093e7158971174a89c33d450155a7acadc42b4732c0fa1c`. Attachment ghi snapshot cũ `2440c54a82c66f7059d8624fe6a51b05bc7630c5`; pin nội dung sectors vẫn khớp base. Nguồn vào chỉ gồm sector.json, MANIFEST.json, OVERTURE_MANIFEST.json và overture/* qua MAC_ATTACH; APPROACH_R1.md là hợp đồng binding.

## Cách gọi và luồng cố định

Driver `tools/data/ring_a_ne.mjs` xuất `buildRingASector({input,out,scratch})`, `verifyInputs({...})`, `quadrantKeys(sectors)`. verifyInputs kiểm schema, tile/radius, ba pin CSV, SHA sectors, tập khóa duy nhất và sourceRing R0 trước partition.

`E` là jobs-out/R1bFU; `IN` là box-attach/R1b-in qua MAC_ATTACH; S1/S2 là hai scratch mới trong worktree, ngoài E. Mọi lệnh dài dùng deadline.mjs của job.

`node --max-old-space-size=2048 tools/data/ring_a_ne.mjs --input "$IN" --out "$E/ring_a/ne" --scratch "$S1"`

`node --max-old-space-size=2048 tools/data/ring_a_ne.mjs --input "$IN" --out "$S2/again" --scratch "$S2/p"`

`node tools/data/ring_a_ne.mjs --check "$E/ring_a/ne" "$S2/again"`

Hai lượt chạy tuần tự. Mỗi lượt gọi `withDarwinResourceAdapter({scaleDir:scratch}, () => partitionRing({csv,ringData,scaleDir:scratch,out:scratch}))` trên cả 1632 khóa để giữ halo/context. Resource evidence: `darwin-adapter: cgroup=process RSS`; đây là RSS tiến trình. Đúng ba Worker riêng của driver, cấu hình maxOldGenerationSizeMb:768, qua runCellQueue; từng khóa dùng `processCell({key,rowsDir,contextDir,ringData,workDir:out+'/cells/'+key,retain:true})`, halo 60 m. Shared builder và schema giữ nguyên.

Mỗi ô qua `validateCityxGfx(manifest,{dir,deep:true})`; builder throw dừng và ghi key/e.ringFailure. Compact hp.gfx.ring-cell/1 lưu ring-cell.json.gz sau khi bỏ ms/heapBytes/rssBytes/peakRSSKiB; số đo ở log. Descriptor ghi bytes, SHA256 raw và SHA256 gunzip + LF. --check deep-valid lại cả 292 ô, kiểm descriptors, compact/index, budget, inventories và index trừ block determinism, rồi mới ghi determinism.verified:true.

## Index và inventory bàn giao

Năm file commit, tổng 948634 byte, dưới 4 MiB. Payload 863 file / 31649763 byte ở `jobs-out/R1bFU/ring_a/ne/cells/**`; lượt hai chỉ giữ hashes sau cleanup. Không inventory nào vượt 1,5 MiB.

sector.json có schema/quadrant/tile/playableRadius, ownedKeys đã sort bằng stream.compare, sourceRingByKey, sources{csvSha256,sectorsSha256,inputShas,ringShas,toolShas}, cells{key:{records,sourceRecords,mainGzipBytes,fullSidecarGzipBytes,files[{path,bytes,sha256Raw,sha256Semantic}],profiles,mix}}, inventories{path:sha256Raw}, inventoryLocations, budget, hostItems, determinism, status. files.path tương đối với thư mục cells/<key>. toolShas ghim closure import tương đối của shared modules, JSON và ring_options.

Inventory đọc qua readRing, giữ ID/hình học R0 và bỏ trường tên/tags:

- seams.json: 520 ports graph/road/alley, gồm 203 port tròn tại 1600/1750/1850/6000 m; pairKeys chuẩn hóa, fromKey/toKey, fromQuadrant/toQuadrant, point, ownerKey tại nửa chiều dài polyline, source/edgeId/wayId/nodeIds, layer/oneway/bridge. Port tròn có thể có hai phía trong cùng ô.
- graph.json.gz: 3409 nodes / 4158 edges giao hình vuông đóng sở hữu; giữ node endpoint dù ngoài ô và ID gốc.
- water.json.gz: 225 polygons, giữ holes và wetland; 47 cầu theo sectors R0, layer giữ nguyên và rendered:false.
- rows.proposed.json: 149 markets/fronts/busStops/destinations có tâm trong ô sở hữu; category/key/sourceRing/eligible/reason, candidatesOnly:true. Đây là ứng viên cho R1e.

## Chi phí theo tier

Đã đo đủ 21492 records trên 146 ô. Mỗi triple là calls / tris / geometryBytes. Hai reference perCell từ ring_options và RING_BUDGET.source.perCell bằng nhau ở snapshot này; JSON lưu riêng references và ratio p95/max/sum. Budget luôn claim:"none", fits:null, basis:hp.gfx.ring-options/1.

| Tier | p95 | max | sum | Hai perCell reference | p95/reference |
|---|---|---|---|---|---|
| T3 | 5 / 8659 / 3087151 | 6 / 10054 / 3589854 | 514 / 264024 / 94088840 | 5 / 8055 / 2988370 | 1 / 1.074984 / 1.033055 |
| T2 | 5 / 8659 / 3087151 | 6 / 10054 / 3589854 | 514 / 264024 / 94088840 | 5 / 8055 / 2988370 | 1 / 1.074984 / 1.033055 |
| T2M | 4 / 8619 / 3087151 | 6 / 10054 / 3589854 | 433 / 261232 / 93686792 | 4 / 7938 / 2928732 | 1 / 1.08579 / 1.054091 |
| T1 | 4 / 8619 / 3087151 | 6 / 10054 / 3589854 | 433 / 261232 / 93686792 | 4 / 7938 / 2928732 | 1 / 1.08579 / 1.054091 |
| T0 | 1 / 8506 / 3056958 | 1 / 9882 / 3534016 | 133 / 256277 / 92418525 | 1 / 7883 / 2867124 | 1 / 1.079031 / 1.066211 |

hostItems giữ nguyên compact mix có overCap && !waived: 6 HOST items, khóa 0,-14, 1,-14, 10,-9, 11,-8, 7,-4, 8,-11. Các item chi tiết và maxKeys nằm trong index; quyết định budget/radius thuộc RB1 → owner → XB8c1G. ring_budget --check exit 1 có cùng JSON trên pinned BASE (base/env); evidence budget_check*.json giữ nguyên lỗi ledger có sẵn.

## Cổng còn mở cho R1e

R1e nhận index/inventories và payload từ jobs-out/R1bFU/ring_a/ne/cells qua attachment, kiểm sha256Raw/semantic hoặc tái sinh bằng driver đã commit. Nguồn B-border giữ nguyên để R2 tái dùng nguyên tử. Hai lượt, --check và tám test hermetic là bằng chứng dữ liệu của quadrant.

R1e vẫn cần XB8b2, XD7 approved:true, G0R/G15R, R1h, RING_READY sau RB1/XB8c1G, XH3 + XH3_OK. Builder hiện dùng meshes:{} và alleys:[]; mặt đất/đường/nước/cầu vành chưa có mesh. Publication và budget/radius chờ quyết định tích hợp. Runtime/loader/traffic/gameplay rows và Pages giữ nguyên; js/mapdata.js được kiểm SHA với pinned BASE. Gate riêng của job là Node; các nhánh GPU/browser opt-in của test hiện hữu không được bật thêm. Nếu selector thực thi ca browser thì giữ headless và lease GPU của công cụ gốc theo phạm vi regression.
