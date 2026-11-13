# RSURF: bề mặt dùng chung cho vành A/B

RSURF là công cụ Node ngoại tuyến. Wave 2 vẫn tắt; không có importer trong game, không đổi payload đã phát hành. Module: `tools/gfx/ring_lib/surface.mjs`.

`ringTerrain({ringData='tools/data/ring', r0}={})` trả `{env,height,isWater,terrainWet,osmWet,outsideWorld,deckTop,sources}`. `env` dùng đúng `roadIndex([...ROADS_DT,...region.roads,...region.alleys])`, `joinIndex(features,water.polygons)`, `groundHeightNoDeck`, `LM_POLY`, `WORLD` như partitionRing. Ngõ được đổi cấp `h` khi lập chỉ mục. `height` không có deck hoặc relief CITYX/GFX2. `sources` băm JSON của bốn logical R0 đầu vào. `r0` là subset đã nạp theo dạng `{roads:{roads,alleys,areas},graph:{edges},water:{polygons},features:{landuse,poi,...}}`; trường logical vắng trong subset là rỗng, không tự đọc dữ liệu toàn vùng.

`await ringSurfaceCell({key,terrain,ringData,r0,haloM=60})` trả `{key,cell,unsupported,diagnostics}`. Nó chỉ phụ thuộc key, R0 và terrain; không nhận hàng nhà. Halo ít nhất 60 m. Chọn nguyên polyline/polygon có bbox giao ô cộng halo, giữ thứ tự R0; không cắt theo quadrant hoặc theo đường tròn A/B. Đường dùng `buildRoadNet`, R=1600, T=450, emitRadius=10900, terrain height/isWater và kiểu vỉa hè hiện có; không cấp MEDIANS, PARKS hoặc evidence lõi. Graph `w` là ID way, tuyệt đối không truyền nó thành roadnet `w` (bề rộng).

Cell giữ schema legacy `{key,x,z,buildings:[],props:[],junctions,meshes,fronts:[],alleys,nav}`. `meshes` có ground, roads/sidewalk nếu thực sự phát được. `detailContext` dùng building rỗng, road triangles thật và height gốc; `tileSurfaces` giữ 3.600 đỉnh đầu là 30×30 quad 15 m. Sau đó đặt version `aFp.w=1` và tính normal bằng sai phân ±15 m như generator. Không thêm tint, noise relief, props hoặc paint; các bit paint/zebra của roadnet bị vô hiệu, vẫn giữ WUV/FACE/BACK. Pack/types chép nguyên hai dòng từ `gen_cityx.mjs`, SHA-256 `f8f46a09bffdded44b06c356967d6ba05f9e875a27cc861ad667ed1b2fc809c6`; test roundtrip mọi mesh trong `5_5.json.gz`.

`sampleSurfaceY(cell,x,z,{kind='road'}={})` nhận `road|sidewalk|ground|deck`, trả cao độ hit cao nhất hoặc null. Dữ liệu packed được giải mã theo type. Với cell vừa sinh, deck dùng đúng index đi kèm trong WeakMap; với cell legacy đã giải mã lại, vùng phủ deck lấy từ graph R0 mặc định trong checkout. Subset tùy biến cần giữ cell trả từ builder khi lấy mẫu deck. Kind sai ném RangeError.

## Sử dụng

RSEAM gọi `ringSurfaceCell` rồi `sampleSurfaceY` để đo mặt đường/vỉa/nền ở hai phía seam. R2xR gọi `processRingCell` với cùng terrain/R0; không dựng một bộ bề mặt riêng:

```js
const terrain = ringTerrain({ringData});
const surface = await ringSurfaceCell({key,terrain});
if (!surface.cell) return surface; // ghi rõ wayId/reason, không phát ô này
const full = await processRingCell({
  key,rowsDir,contextDir,ringData,workDir,retain:true,surface
});
```

Có thể truyền `surface:{terrain}` hoặc `surface:true` để processRingCell tự dựng bề mặt. R1e dùng cùng API cho các key mới. `measureRingCell({key,rows,region,out,retain,surface})` hỗ trợ caller đã nạp rows/context. Khi `surface` vắng (`undefined`), hai wrapper delegate nguyên `measureCell`/`processCell`, gồm cả telemetry gốc. `processRingCell` có surface vẫn dùng đúng readHalo/readRows và đổi frontDistance null thành Infinity như processCell. Khi thành công, wrapper trả compact `hp.gfx.ring-cell/1` như measureCell; `retain:true` giữ manifest và payload trong thư mục caller. Surface không hỗ trợ trả cell:null/unsupported, không ghi payload thay thế.

Mesh/junction/alleys/nav đến nguyên từ surface; tuples nhà và fronts theo measureCell. Region view chỉ thay `roadEmission().cells`. API callback hiện tại không nhận baseCells hoặc rows đã dimension nên phải chép nguyên helper `dimensions` của cell.mjs; SHA-256 hàm `9689a24c350454b1dbc7975235b702cccd7c0852d772b5902e8831e3ff96ecd8`. Đây là nợ adapter có test ghim nguyên văn và đối chiếu tuple thật; khi upstream mở seam dữ liệu này có thể bỏ bản sao.

## Sai số, cầu và nước

`RING_SEAM_TOLERANCE` được freeze. `endpointM = 1/20 + 0.1 = 0.15 m`: lượng tử vkey roadnet cộng lưới R0 0,1 m. `heightM = 0.03 + 2^(floor(log2(10900))-23) = 0.0309765625 m`: lift band của gen_cityx cộng một quantum float32 tại 10.900 m. Đây là sai số so sánh, không phải phép snap hoặc sửa cao độ.

Graph bridge `br==='yes' && layer<=1` được đưa vào roadnet với cấp/bề rộng chuẩn. Tim được chia bước ≤3 m, cao độ lấy từ top triangle roadnet đã phát. `makeDeckIndex(kind:'deck')` tự cộng 0,11 m; adapter trừ đúng lift này trong profile, nên `deckTop` và mặt đường khớp trong heightM. `deckTop` dựng index theo ô khi cần, không thay height của terrain. Nó trả null ngoài deck hoặc trong ô không hỗ trợ.

Viaduct, layer>1 hoặc profile không có emission được liệt kê `{wayId,reason}` ở mọi ô đường tim thực sự chạm; chỉ các ô đó trả cell:null, không throw hoặc phát ô bị thiếu cầu. Bbox trong halo không đủ để loại một ô. Các lỗi tham số API vẫn throw rõ ràng.

Nước giữ quy tắc lõi: `terrainWet = height<1`, đất ướt dùng SURFACE.soil; `isWater` là export lõi (height<0,25). `osmWet` và `outsideWorld` chỉ là cờ độc lập, không thay terrain. Không có mesh nước mới; plane nước thuộc runtime hiện có. Để không phát nhựa không có cầu trên nước, adapter kiểm bảy mẫu (đỉnh, trung điểm cạnh, tâm). Với triangle có mẫu trên nước ngoài deck, chỉ giữ phần giao với union dải deck; phần không có deck bị bỏ. Clip dùng trọng số barycentric để giữ mặt phẳng cao độ và mọi thuộc tính, trừ lần lượt phần đã nhận để không chồng triangle ở các đoạn deck giao nhau. Vỉa hè dùng bề rộng cả lòng đường cộng vỉa; deckTop vẫn lấy cao độ mặt nhựa. Fallback ghi số triangle gốc thay thế và số triangle clip giữ lại; roadOverWater đo lại predicate trên mesh đường cuối và phải bằng 0.

`diagnostics` gồm ba share lấy ở tâm 900 ô 15 m, `fallbacks`, `roadOverWater`, `decks` (wayId/kind/w/pts, mỗi điểm là `[x,z,roadTopY]`), và thời gian `ms`. Không dùng share OSM làm quy tắc thay cao độ.

## Giới hạn

Bảy mẫu nước là audit rời rạc, không phải giao polygon liên tục; phần không có deck bị bỏ theo triangle có thể tạo mép thô cạnh nước. Deck là hộp xám theo địa hình/roadnet, không chứng nhận cao độ cầu khảo sát, viaduct nhiều tầng hoặc mô hình cầu nghệ thuật. Polyline dài và mối nối ngoài halo có thể thay đổi topology giữa các ô; tolerance không chứng nhận mọi seam toàn vành đã đo. Cell có subset tùy biến cần giữ provenance R0 khi serialize/reload để lấy mẫu kind=deck. Không có nghiệm thu browser/GPU, ảnh đẹp, ngân sách thiết bị hoặc runtime fit trong RSURF.
