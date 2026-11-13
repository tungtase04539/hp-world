# M1a: dữ liệu và bộ sinh hộp xám Đồ Sơn

M1a là công cụ Node ngoại tuyến, mặc định không tham gia bản phát hành. Không thêm tệp `content/`, tải mạng, cờ runtime hay nhà giả. Nguồn đường và bờ biển là OpenStreetMap, ODbL 1.0; giữ ghi công trong `tools/data/doson/SOURCE.json`. Dữ liệu đính kèm ngày 15/07/2026 thiếu đường thị trấn cấp tertiary/residential và footprint thật; M1b tiếp nhận hai phần này.

## Khung và đường nối đã đóng băng

- Gốc Nhà hát lớn: LON0 106.68182, LAT0 20.85750; UX = 111320 · cos LAT0, UZ = 110574. +x đông, +z nam; mét thật, không warp.
- Grid = `tools/data/ring/sectors.json` (`hp.ring.sectors/1`, tile 450, key `${floor(x/450)},${floor(z/450)}`). `x,z` trong manifest/cell là góc nhỏ nhất = chỉ số key · 450; `size:450`.
- Content strictly at r ≥ 10 000 m; ĐT.353 starts at cut **[4780, 8792]** (r 10 007.4, corridor.json `ringEdge`). Keys present in sectors.json = `seam:true` partial cells.
- Seam acceptance (D9 §12 M1.7, ≤ 0.05 m vs R2) = **M1d**. M1a không đọc/ghi đầu ra R1/R2; chỉ đọc danh sách sector được giao. Không tuyên bố đạt nối R2.
- `manifest.seam = {cut:[4780,8792],rCut:10000,cells:[keys],pendingStubM,owner:'M1d'}`. `pendingStubM` là chiều dài từ cut đi lùi theo tiếp tuyến đầu path50 đến vòng r = 10 000: khoảng 7.6350477 m trên D9 hiện tại. Đoạn này chưa sinh; M1d sở hữu.

## Bộ trích OSM

`tools/data/doson_osm.mjs` là ESM không I/O khi import, CLI có main guard. Xuất `DOSON_AOI` đóng băng `{minX:3000,maxX:15500,minZ:7000,maxZ:22500}`, `DOSON_CUT` đóng băng (kể cả mảng pos), `toXZ(lon,lat)`, `extractDoson({roads,coast,hw=null})`, `readDosonOsm(file)`.

Input `roads/coast/hw` nhận đường dẫn JSON Overpass hoặc object Overpass trong bộ nhớ. Chỉ lấy way; cắt đoạn theo AOI ∩ r ≥ 9 900, giữ apron 100 m cho M1d. Làm tròn xz 0.1 m; đầu cắt vòng apron đẩy ra 0.08 m trước làm tròn để tránh lọt vào trong. Các mảnh rời giữ cùng id OSM, không nối qua vùng bị bỏ; thứ tự tăng theo id rồi điểm đầu.

`hp.doson.osm/1` có `sources:[{path,sha256,timestamp_osm_base}]`, `roads:[{id,c,lanes,oneway,bridge,layer,pts}]`, `coast:[{id,pts}]`. `c` là p (trunk/primary và link), s (secondary và link), t (tertiary và link), r (residential/unclassified/living_street), w (pedestrian/footway). `lanes` là số nguyên hoặc null; `oneway` là -1/0/1; bridge là boolean, layer là số nguyên mặc định 0. Không giữ name/ref/brand/surface hay tag khác. `hw` bổ sung id chưa có trong roads. SOURCE giữ metadata được cấp, SHA-256 nguyên byte SOURCE đính kèm, hash từng input và hash/bytes gzip đầu ra; đường dẫn nguồn được chuẩn hóa thành `osm/<basename>` để không phụ thuộc thư mục máy.

```sh
node tools/data/doson_osm.mjs --roads <roads.json> --coast <coast.json> [--hw <hw.json>] --out <osm.json.gz>
node tools/data/doson_osm.mjs --check <osm.json.gz>
node tools/data/doson_osm.mjs --roads <roads.json> --coast <coast.json> --check <osm.json.gz>
```

`--check` đọc/kiểm schema, tính lại JSON có key sắp xếp + gzip level 9 rồi so byte và SOURCE hash. Khi cấp lại raw input, nó trích lại toàn bộ trước so byte. Không cần tải mạng. Gzip đã commit phải ≤ 1 MiB.

## Generator và cell set

`generateDoson({osm,csv=null,d9Dir='docs/v2/design/D9/data',sectorsFile='tools/data/ring/sectors.json',out})` trả manifest và ghi `<out>/manifest.json`, `<out>/cells/<key>.json.gz`. `osm` nhận đường dẫn package hoặc object chuẩn hóa. CLI `node tools/gen_doson.mjs --osm <osm.json.gz> [--csv <csv>] --out <dir outside repo>`. Thư mục đích phải rỗng và nằm ngoài repo, kể cả sau resolve symlink; generator không xóa nội dung cũ. Đường dẫn input tương đối tính từ cwd.

Cell set là hợp của:

1. Các hình vuông 450 m giao buffer Euclid 300 m của **các đoạn** path50.
2. Các ô có tâm cách một **điểm** path50 tại s ≥ 8 000 không quá 1 500 m.

Chỉ giữ ô có ít nhất một mẫu đất `groundHeightNoDeck ≥ 0.25` tại r ≥ 10 000. Mẫu là 30 × 30 tâm ô con, x/z = min + 7.5 + 15·i/j, theo `tools/data/ring_terrain.mjs`; không đọc terrain output của ring. `ground:{step:15,n:30,cm}` chứa base64 của 900 int16 little-endian, đơn vị cm, kẹp [-32767,32767]; r < 10 000 = -32768.

Manifest `hp.doson/1` chứa `tile,cut,rCut,corridorStart,inputs,cells,seam,corridor,buildings`. `inputs` ghi SHA-256 nguyên byte của package/SOURCE/CSV (nếu cấp), nguồn OSM thô, ba tệp D9 **corridor, cross_sections, kits_coastal**, sectors và nguồn mã trực tiếp của bộ sinh/địa hình. Object OSM trong bộ nhớ được hash bằng canonical JSON. Mọi input đã đọc đều có đường dẫn logic ổn định, không lộ thư mục máy.

Mỗi hàng cell có `{key,file,x,z,size,seam,sha256,bytes,cost}`; sha256/bytes đo gzip trên đĩa. `cost:{triangles,bytes,calls}` đo số tam giác, tổng byte typed buffers giải mã, số mesh không rỗng ≤ 3; không phải phép đo GPU hay ngân sách TIER (M1b).

Cell `hp.doson.cell/1` có `key,x,z,size,ground,buildings,meshes`. Buildings luôn là mảng, mặc định `[]`. Mesh dùng các key `ground,roads,buildings`; bỏ key không có hình học để CITYX worker không tạo bounding sphere NaN cho mesh rỗng. Mỗi mesh có `position` và `normal`, thuộc tính `{type:'Float32Array',size:3,data:<base64>}`; danh sách tam giác không index. Đúng decoder `js/cityx_worker.js` hiện tại, không cần sửa decoder. Không phát hành cell ở job này.

Mesh ground dùng lưới cạnh 15 m và chiều cao thật. Ground/roads/walls/roofs cắt ngoài vòng bằng nửa mặt phẳng tiếp tuyến cục bộ (bù 0.002 m trước Float32); không có đỉnh trong r = 10 000. Trên tam giác ground 15 m, sai lệch hình học mép cắt so đường tròn < 0.01 m; nghiệm thu nối đầy đủ vẫn thuộc M1d.

## ĐT.353 và bề rộng hộp xám

Ở từng mẫu path50 và mỗi 10 m, chiếu lên đoạn OSM p/s một chiều cách ≤ 40 m, hướng song song |cos| ≥ .85. Chọn way gần nhất và way ngược chiều cách 4–32 m, sai lệch dọc ≤ 8 m. Median là trung điểm hai điểm chiếu. Nếu chỉ có một, lấy median cách nó ± sep/2 theo phía của cặp đã khớp; khi chỉ way đối diện còn lại (lệch path50 > sep/4), dịch về phía path50. Chưa có cặp thì chọn phía theo chiều oneway và giao thông bên phải. Nếu không có nguồn, dùng path50 làm tim carriageway ban đầu. Tổng mét thiếu cặp, thiếu một/toàn bộ nguồn ghi trong `fallbackM,singleM,noOsmM`; danh sách `sourceIds` tại từng mẫu cho phép đối chứng.

Hai tim carriageway nằm ± sep/2 từ median: **19.5 m S1–S4 (0–8000)** và **11.5 m S5–S6 (8000–11041)**. Blend tuyến tính dài **50 m tại s 8000**, cụ thể [7975,8025]. Sep được tính từ `2·(median half-band + marginal + lanes/2)` trong cross_sections; lane width lần lượt **7.0 m (2 × 3.5)** và **6.5 m (2 × 3.25)**, đúng bảng D9. Mọi band D9 (median, marginal, lanes, shoulder/parking, verge/sidewalk, ditch) đều thành ribbon; chiều cao = ground + 0.06 + top band, còn lòng/marginal/shoulder ở ground + 0.06. Way OSM đã khớp bị thay thế toàn bộ, không vẽ trùng. Carriageway gần cut đi qua **[4780, 8792]**, dịch chung hai chiều rồi giảm tuyến tính về offset chuẩn trong **100 m**; giữ nguyên khoảng cách hai tim.

Đường OSM còn lại chia đoạn ≤ 10 m, y = ground + 0.06, bảng bề rộng (m):

| c | p | s | t | r | w |
|---|---:|---:|---:|---:|---:|
| width | 13 | 10 | 8 | 5.5 | 3.5 |

`corridor.samples` ghi s, median, hai carriageway, normal, bands, section, nguồn và độ lệch để M1b/M1d đối chứng. `maxDeviationBySection` là finding so nguồn, không phải gate ép lệch thô OSM về 0: regularization có chủ đích thay độ tách không đạt D9 §12 M1.2.

## Footprint, family, height và lý do loại

Chỉ đọc khi có CSV. Bộ đọc RFC 4180 tự có, nhận CRLF, comma/newline trong quote, escaped quote, BOM; tra `id,height,num_floors,wkt` bằng header. Không đọc/copy cột name. WKT POLYGON (kể cả Z/M) chỉ lấy outer ring; bỏ điểm lặp cuối, chuẩn hóa chiều tường ra ngoài. Kiểm đơn, diện tích hữu hạn; loại WKT khác/malformed hoặc id trùng.

Thứ tự đếm loại (mỗi dòng chỉ một lý do): `invalid` → `radius` (một đỉnh r < 10 000) → `outsideCell` (centroid không thuộc set) → `width` (minRect width < 2.5 m) → `carriageway` (diện tích giao với hợp các ribbon > 0.5 m², không đếm trùng junction) → `water` (centroid ground < 0.25). Carriageway tính cả marginal, lanes và shoulder/parking; median/verge/sidewalk không phải carriageway. Footprint đạt gán vào ô centroid, không tự đặt thêm nhà. Tường + mái bằng triangulate bằng `THREE.ShapeUtils`, Three chỉ qua `register('./cityx_node_loader.mjs', import.meta.url)` lúc generate; không import `gen_cityx.mjs`.

Family lấy section khi centroid chiếu lên path50 cách ≤ 400 m; ngoài đó dùng `districtMix.town_core`. Mỗi nhóm sort `hash32(id)` (tie theo id), chia quota bằng largest remainder; tie remainder theo family. Sai số mỗi family < 1/n, nên trong ±0.10 khi n ≥ 10. Family `ds_*` giữ nguyên id trong record, đồng thời giữ nguyên chuỗi `subKits[id].base` ở `buildings.familyBases` trong manifest.

Height = height dương có sẵn, nếu thiếu = num_floors·3.3 + 0.6, nếu thiếu cả hai = default family. Default floors: tube_old 2, tube_90s 4, tube_new 6, f10_suburban 2, f11_estate 3, f12_roadside 1, port_warehouse 1, civic 3, fr_villa/fr_shop 3, temple/market 1, highrise_new 8, collective_old 5; height = floors·3.3 + 0.6. Subkit có floors dùng trung điểm làm tròn; có eaveM dùng trung điểm; còn lại dùng family đầu trong base. Floors chỉ suy từ height khi không có num_floors. Record duy nhất: `[xzRing,hash32(id),family,sectionOrTownCore,heightCm,floors]`; không name/colour/material/src strings.

JSON sắp key đệ quy, danh sách cell/way/record có thứ tự cố định, gzip level 9 không thời gian chạy; hai lần cùng input phải giống từng byte. Fixture tự làm gồm hai way một chiều qua cut, một tertiary, 24 rectangle (20 đạt và một radius/carriageway/width/water mỗi loại); không mạng, tmp được dọn sau test. Test tự nạp register ở statement đầu và chạy cả plain Node lẫn preload.

## Khoảng trống bàn giao

M1b: footprint thật, đường thị trấn, cells phát hành và ngân sách TIER. M1c: cờ `?doson=1`/worker runtime. M1d: stub và seam với R2 ≤ 0.05 m. Ao/đầm, km posts, dressing, landmark, bãi biển và nội dung ven biển xử lý ở các job sau. M1a không có bằng chứng hình ảnh/GPU và không tuyên bố đạt các phần đó.
