# RSURF: bề mặt dùng chung cho vành A/B

RSURF là công cụ Node ngoại tuyến. Wave 2 vẫn tắt; không có importer trong game, không đổi payload đã phát hành. Module: `tools/gfx/ring_lib/surface.mjs`.

`ringTerrain({ringData='tools/data/ring', r0}={})` trả `{env,height,isWater,terrainWet,osmWet,outsideWorld,deckTop,sources}`. `env` dùng đúng `roadIndex([...ROADS_DT,...region.roads,...region.alleys])`, `joinIndex(features,water.polygons)`, `groundHeightNoDeck`, `LM_POLY`, `WORLD` như partitionRing. Ngõ được đổi cấp `h` khi lập chỉ mục. `height` không có deck hoặc relief CITYX/GFX2. `sources` băm JSON của bốn logical R0 đầu vào. `r0` là subset đã nạp theo dạng `{roads:{roads,alleys,areas},graph:{edges},water:{polygons},features:{landuse,poi,...}}`; trường logical vắng trong subset là rỗng, không tự đọc dữ liệu toàn vùng.

`await ringSurfaceCell({key,terrain,ringData,r0,haloM=60})` trả `{key,cell,unsupported,diagnostics}`. Nó chỉ phụ thuộc key, R0 và terrain; không nhận hàng nhà. Halo ít nhất 60 m. Chọn nguyên polyline/polygon có bbox giao ô cộng halo, giữ thứ tự R0; không cắt theo quadrant hoặc theo đường tròn A/B. Đường dùng `buildRoadNet`, R=1600, T=450, emitRadius=10900, terrain height/isWater và kiểu vỉa hè hiện có; không cấp MEDIANS, PARKS hoặc evidence lõi. Graph `w` là ID way, tuyệt đối không truyền nó thành roadnet `w` (bề rộng). Những way phố không cầu bị R0 roads bỏ vì đã phủ bởi ROADS_DT được lấy lại từ graph R0; không đọc hình học R1 hoặc sửa dữ liệu nguồn.

Roadnet giao nguyên primitive cho ô chứa tâm, nên không thể chỉ lấy `net.tiles.get(key)`. RSURF xử lý deck/nước cho mọi tile, duyệt theo tile key tăng dần (so sánh binary), rồi thứ tự triangle gốc. Roads và sidewalk được cắt polygon chính xác vào hình vuông 450 m của cell: x=x0/x1, z=z0/z1. Đỉnh giao nội suy mọi thuộc tính bằng trọng số barycentric như surfaceMesh, giữ thứ tự winding; triangle có diện tích 3D bằng 0 sau lượng tử Float32 cũng bị bỏ. Hai ô nhận cùng phần cắt của primitive qua biên; không còn geometry bị mất vì ownership của roadnet. Audit nước chạy trên mesh roads sau cắt.

Cell giữ schema legacy `{key,x,z,buildings:[],props:[],junctions,meshes,fronts:[],alleys,nav}`. `meshes` có ground, roads/sidewalk nếu thực sự phát được. `detailContext` dùng building rỗng, road triangles thật và height gốc; `tileSurfaces` giữ 3.600 đỉnh đầu là 30×30 quad 15 m. Sau đó đặt version `aFp.w=1` và tính normal bằng sai phân ±15 m như generator. Không thêm tint, noise relief, props hoặc paint; các bit paint/zebra của roadnet bị vô hiệu, vẫn giữ WUV/FACE/BACK. Pack/types chép nguyên hai dòng từ `gen_cityx.mjs`, SHA-256 `f8f46a09bffdded44b06c356967d6ba05f9e875a27cc861ad667ed1b2fc809c6`; test roundtrip mọi mesh trong `5_5.json.gz`.

`portSurfaceKind(port,{ringData='tools/data/ring',r0}={})` là hàm thuần, trả `road|alley|deck` từ R0. `bridge` ưu tiên thành deck; source `alley`/`alleys` thành alley. Các port khác dùng `wayId ?? roadId ?? số đầu edgeId` (bỏ prefix tùy chọn `graph:`, `road:`, `alley:`); way nằm trong R0 alleys hoặc graph class `/^h/` thành alley, còn lại road. Hàm đọc được cả bốn shape inventory R1, không sửa port hoặc R0. Không suy class từ `source==='graph'`.

`sampleSurfaceY(cell,x,z,{kind='road'}={})` nhận `road|alley|sidewalk|ground|deck`, trả cao độ hit cao nhất hoặc null. Kind road bỏ triangle có cả ba đỉnh mang marker elevated 98 trong `aSurf.w`; nhờ đó vẫn lấy được phố dưới cầu vượt. Kind deck lấy mặt roads cao nhất trong vùng phủ supported + E, gồm cầu trên cao. Khi nhiều deck chồng nhau, API này chỉ trả deck trên cùng, không chọn tầng theo way hoặc yRef. Kind alley chỉ lấy triangle ground có cả ba index đỉnh ≥3600 và `aFac.z===0`; giữ nguyên encoding authored strip mà tool RSEAM đang đọc, không lấy nền grass/soil bên dưới. Các kind còn lại giữ cách raycast cũ. Dữ liệu packed được giải mã theo type. Với cell vừa sinh, deck dùng đúng index đi kèm trong WeakMap; với cell legacy đã giải mã lại, vùng phủ supported + E được cache từ graph R0 mặc định trong checkout. Subset tùy biến cần giữ cell trả từ builder khi lấy mẫu deck. Kind sai ném RangeError.

## Sử dụng

RSEAMR phải gọi `portSurfaceKind(port)` để phân class, rồi `ringSurfaceCell` và `sampleSurfaceY(...,{kind})` ở cả hai phía seam; không phân class theo source. Điểm biên được đẩy 0,02 m vào từng ô. Thiếu class surface phải ghi missing, không lấy terrain-fallback làm một phép đo seam thành công. R2xR gọi `processRingCell` với cùng terrain/R0; không dựng một bộ bề mặt riêng:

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

Graph bridge `br==='yes' && layer<=1` được đưa vào roadnet với cấp/bề rộng chuẩn, kể cả h0…h4. Tim được chia bước ≤3 m, cao độ lấy từ top triangle đã phát. Endpoint của deck ngắn có thể nằm ngoài cap Float32 dù mesh đã tồn tại; junction trim cũng có thể nuốt dải. Khi profile thiếu hit, RSURF phát strip theo nguyên polyline R0, nửa rộng `roadHW(graphRoad(edge))` (h*=1,5 m), bước ≤3 m, lift `max(height,2)+ROAD_TOP+0.004*rank` như roadnet. Cap kéo dài 0,001 m để giữ điểm nguồn trong geometry khi pack Float32, không thay seam tolerance. Strip là mặt deck thật trong roads, ghi fallback `supported-deck-strip`; supported deck không làm cell null vì empty emission. `makeDeckIndex(kind:'deck')` tự cộng 0,11 m; adapter trừ đúng lift này trong profile, nên `deckTop` và mặt đường khớp trong heightM. `deckTop` dựng index theo ô khi cần, không thay height của terrain. Nó trả null ngoài deck hoặc trong ô không hỗ trợ.

Polyline supported co về một điểm vẫn phát cap dài một quantum vị trí roadnet (0,05 m), đặt đối xứng quanh điểm R0, thay vì trả cell null. Chỉ dữ liệu cầu suy biến (điểm không hữu hạn/không có điểm) được gắn reason `degenerate`; chỉ cell có phần tọa độ hữu hạn thực sự chạm mới đóng. Các lỗi tham số API vẫn throw rõ ràng.

Tập elevated `E = (br==='yes' && layer>=2) || br==='viaduct'` thay quy tắc loại layer>1 cũ. `supported = br==='yes' && layer<=1` giữ nguyên. E không vào buildRoadNet (cả skipWay), coverage/rectangles/corridors của đường thấp, topAt/profile supported hoặc roadTriangles của detailContext. Vì vậy đường cắt dưới cầu và ground giữ đúng tầng gốc.

`RING_DECK_RULE` được freeze: `clearM=5` (TCVN 4,75 m + margin 0,25 m từ mặt đường đến mặt deck), `maxGrade=0.06`. Đây là quy tắc hộp xám, không phải cao độ khảo sát hoặc chứng nhận tĩnh không hàng hải. Profile tính một lần từ toàn R0, cache theo data object và hàm height, không tính lại theo halo/cell. Dense bước ≤3 m, thêm node tại giao cắt; chỉ nối các đầu graph có cùng node ID. Anchor là node E dùng chung với graph không-E hoặc node bậc 1 trong graph đầy đủ.

Với `G=maxGrade`, `base(p)=max(height(p),2)+ROAD_TOP+0.004*rank`, `F(e)=(layer-1)*clearM` cho bridge yes, 0 cho viaduct:

```
need_i = crossedTop_i + clearM - base(p_i)
lift(p) = max(0, min(G*dA(p), max(F(e), max_i(need_i-G*d_i(p)))))
y(p) = base(p) + lift(p)
```

`dA` và `d_i` là Dijkstra theo độ dài graph E; crossing lấy plan intersection với graph không-E, R0 roads và alleys (rank h), bỏ giao tại shared node kể cả row R0 không mang a/b. Cao độ crossedTop dùng cùng quy tắc base. Thiếu khoảng chạy dốc thì giữ anchor và đường dưới, ghi `{reason:'clearance-short',wayId,crossWayId,needM,gotM}` khi lift thấp hơn need ngoài heightM. Không tăng G để chữa thiếu tĩnh không. Grade giới hạn phần lift; base vẫn là quy tắc địa hình hiện có.

Mỗi E edge phát strip rộng `2*roadHW(graphRoad(edge))`, pad 0,001 m, normal theo dốc và UV như strip supported; `aSurf.w=98` (supported fallback giữ 99). Marker 98 không có trong BASE. Strip được thêm sau profile supported bằng key `elev:<wayId>:<seq>`, rồi clipTiles cắt đúng cell square. Profile deck trừ 0,11 m trước makeDeckIndex để deckTop khớp mặt phát; diagnostics.decks có kind elevated, layer, w và pts toàn edge. Diagnostics clearanceShort giữ các crossing của toàn chain, kể cả đoạn vượt ngoài các sector world!=out; không bỏ cảnh báo chỉ vì sampler deck chọn tầng cao hơn.

Tại anchor bị roadnet trim hoặc thiếu lower-road hit, strip của graph không-E cấp mặt nối. Footway bị inventory bỏ vẫn có source graph và chỉ được corridor OSM-dry của chính đường đó. Approach luôn qua surfaceMesh với coverage supported; E không cấp quyền phủ nước cho approach. Sau clip square, kiểm lại bảy mẫu ở tọa độ Float32 cuối của mọi triangle đường thấp trong cell có E: triangle còn chạm ordinary water bị bỏ. Bước cuối cần thiết vì clipping sinh đỉnh/trung điểm mới chưa được thử ở primitive nguồn. Nước OSM thật vẫn bị clip/bỏ, không nâng đường nối hoặc thay terrain.

Nước giữ quy tắc lõi: `terrainWet = height<1`, đất ướt dùng SURFACE.soil; `isWater` là export lõi (height<0,25). `osmWet` và `outsideWorld` chỉ là cờ độc lập, không thay terrain. Không có mesh nước mới; plane nước thuộc runtime hiện có. Để không phát nhựa không có cầu trên nước, adapter kiểm bảy mẫu (đỉnh, trung điểm cạnh, tâm). Với triangle có mẫu trên nước ngoài deck, chỉ giữ phần giao với union dải deck; phần không có deck bị bỏ. Clip dùng trọng số barycentric để giữ mặt phẳng cao độ và mọi thuộc tính, trừ lần lượt phần đã nhận để không chồng triangle ở các đoạn deck giao nhau. Vỉa hè dùng bề rộng cả lòng đường cộng vỉa; deckTop vẫn lấy cao độ mặt nhựa. Fallback ghi số triangle gốc thay thế và số triangle clip giữ lại; roadOverWater đo lại predicate trên mesh đường cuối và phải bằng 0.

`diagnostics` gồm ba share lấy ở tâm 900 ô 15 m, `fallbacks`, `roadOverWater`, `decks` (wayId/kind/w/pts, mỗi điểm là `[x,z,roadTopY]`), clearanceShort ở cell có E, và thời gian `ms`. `meshTriangles.{roads,sidewalk}` đếm đúng mesh sau clip; fallback nước chỉ đếm triangle nguồn/phần deck giao ô đang dựng, gồm cả primitive thuộc tile hàng xóm. Không dùng share OSM làm quy tắc thay cao độ.

RSURFR sửa trường hợp terrain river mask thô phủ lên highway R0 tại đất OSM-dry. Chỉ corridor có ID trong cả graph không cầu và inventory roads/alleys (kể cả phố phục hồi từ graph ở trên) được giữ mặt đã tác giả hóa tại chỗ `osmWet===false`. Corridor dùng đúng bề rộng lòng/vỉa và allowance 0,15 m của phép kiểm phủ cũ. Không dùng port ID, điểm R1 hoặc danh sách ngoại lệ; không đổi height/isWater/terrainWet/osmWet của ringTerrain và không gọi corridor là deck. Đường ướt thiếu graph chứng thực, hoặc trên nước OSM thật, vẫn bị xử lý nước như cũ. `roadOverWater` audit phần nước không có deck/corridor này trên mesh sau clip; `terrainWaterRoadTriangles` ghi riêng số triangle còn chạm terrain-water ngoài deck, để ngoại lệ mặt nạ không bị che mất. Ngõ vẫn giữ lift/encoding của tileSurfaces.

## Giới hạn

Bảy mẫu nước là audit rời rạc, không phải giao polygon liên tục; phần không có deck/corridor có thể tạo mép thô cạnh nước. Corridor OSM-dry là chứng cứ mặt đường R0, không chứng nhận bờ sông thực địa hoặc chiều cao mặt đường so với plane nước. Deck là hộp xám theo địa hình/roadnet, không chứng nhận cao độ cầu khảo sát, viaduct nhiều tầng hoặc mô hình cầu nghệ thuật. 558 FACING ports hiện có được kiểm hai phía trong heightM; không suy từ đó mọi điểm của mọi seam tương lai đều đã đo. Cell có subset tùy biến cần giữ provenance R0 khi serialize/reload để lấy mẫu kind=deck. Không có nghiệm thu browser/GPU, ảnh đẹp, ngân sách thiết bị hoặc runtime fit trong RSURF. RSEAMR phải cập nhật surfaceSha256 sau merge; Ring O0 vẫn OFF.
