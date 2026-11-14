# RSURF: bề mặt dùng chung cho vành A/B

RSURF là công cụ Node ngoại tuyến. Wave 2 vẫn tắt; không có importer trong game, không đổi payload đã phát hành. Module: `tools/gfx/ring_lib/surface.mjs`.

`ringTerrain({ringData='tools/data/ring', r0}={})` trả `{env,height,isWater,terrainWet,osmWet,outsideWorld,deckTop,sources}`. `env` dùng đúng `roadIndex([...ROADS_DT,...region.roads,...region.alleys])`, `joinIndex(features,water.polygons)`, `groundHeightNoDeck`, `LM_POLY`, `WORLD` như partitionRing. Ngõ được đổi cấp `h` khi lập chỉ mục. `height` không có deck hoặc relief CITYX/GFX2. `sources` băm JSON của bốn logical R0 đầu vào. `r0` là subset đã nạp theo dạng `{roads:{roads,alleys,areas},graph:{edges},water:{polygons},features:{landuse,poi,...}}`; trường logical vắng trong subset là rỗng, không tự đọc dữ liệu toàn vùng.

`await ringSurfaceCell({key,terrain,ringData,r0,haloM=60})` trả `{key,cell,unsupported,diagnostics}`. Nó chỉ phụ thuộc key, R0 và terrain; không nhận hàng nhà. Halo ít nhất 60 m. Chọn nguyên polyline/polygon có bbox giao ô cộng halo, giữ thứ tự R0; không cắt theo quadrant hoặc theo đường tròn A/B. Đường dùng `buildRoadNet`, R=1600, T=450, emitRadius=10900, terrain height/isWater và kiểu vỉa hè hiện có; không cấp MEDIANS, PARKS hoặc evidence lõi. Graph `w` là ID way, tuyệt đối không truyền nó thành roadnet `w` (bề rộng). Những way phố không cầu bị R0 roads bỏ vì đã phủ bởi ROADS_DT được lấy lại từ graph R0; không đọc hình học R1 hoặc sửa dữ liệu nguồn.

Roadnet giao nguyên primitive cho ô chứa tâm, nên không thể chỉ lấy `net.tiles.get(key)`. RSURF xử lý deck/nước cho mọi tile, duyệt theo tile key tăng dần (so sánh binary), rồi thứ tự triangle gốc. Roads và sidewalk được cắt polygon chính xác vào hình vuông 450 m của cell: x=x0/x1, z=z0/z1. Đỉnh giao nội suy mọi thuộc tính bằng trọng số barycentric như surfaceMesh, giữ thứ tự winding; triangle có diện tích 3D bằng 0 sau lượng tử Float32 cũng bị bỏ. Hai ô nhận cùng phần cắt của primitive qua biên; không còn geometry bị mất vì ownership của roadnet. Audit nước chạy trên mesh roads sau cắt.

Cell giữ schema legacy `{key,x,z,buildings:[],props:[],junctions,meshes,fronts:[],alleys,nav}`. `meshes` có ground, roads/sidewalk nếu thực sự phát được. `detailContext` dùng building rỗng, road triangles thật và height gốc; `tileSurfaces` giữ 3.600 đỉnh đầu là 30×30 quad 15 m. Sau đó đặt version `aFp.w=1` và tính normal bằng sai phân ±15 m như generator. Không thêm tint, noise relief, props hoặc paint; các bit paint/zebra của roadnet bị vô hiệu, vẫn giữ WUV/FACE/BACK. Pack/types chép nguyên hai dòng từ `gen_cityx.mjs`, SHA-256 `f8f46a09bffdded44b06c356967d6ba05f9e875a27cc861ad667ed1b2fc809c6`; test roundtrip mọi mesh trong `5_5.json.gz`.

`portSurfaceKind(port,{ringData='tools/data/ring',r0}={})` là hàm thuần, trả `road|alley|deck` từ R0. `bridge` ưu tiên thành deck; source `alley`/`alleys` thành alley. Các port khác dùng `wayId ?? roadId ?? số đầu edgeId` (bỏ prefix tùy chọn `graph:`, `road:`, `alley:`); way nằm trong R0 alleys hoặc graph class `/^h/` thành alley, còn lại road. Hàm đọc được cả bốn shape inventory R1, không sửa port hoặc R0. Không suy class từ `source==='graph'`.

`sampleSurfaceY(cell,x,z,{kind='road'}={})` nhận `road|alley|sidewalk|ground|deck`, trả cao độ hit cao nhất hoặc null. Kind road bỏ triangle có marker trên cao 98 ở cả ba đỉnh `aSurf.w`; supported strip vẫn giữ 99. Kind deck lấy hit roads cao nhất trong vùng phủ supported + E, kể cả các cầu xếp tầng: API không chọn tầng theo cao độ tham chiếu. Kind alley chỉ lấy triangle ground có cả ba index đỉnh ≥3600 và `aFac.z===0`; giữ nguyên encoding authored strip mà tool RSEAM đang đọc, không lấy nền grass/soil bên dưới. Dữ liệu packed được giải mã theo type. Với cell vừa sinh, deck dùng đúng index đi kèm trong WeakMap; với cell legacy đã giải mã lại, vùng phủ deck lấy từ graph R0 mặc định, cache theo dữ liệu ringData. Subset tùy biến cần giữ cell trả từ builder khi lấy mẫu deck. Kind sai ném RangeError.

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

Polyline supported co về một điểm vẫn phát cap dài một quantum vị trí roadnet (0,05 m), đặt đối xứng quanh điểm R0, thay vì trả cell null. Tập trên cao E là `(br==='yes' && layer>=2) || br==='viaduct'`; supported giữ nguyên điều kiện cũ. E không vào roadnet, coverage/rectangles/corridors xử lý nước, topAt lập profile supported hoặc roadTriangles của detailContext. Chỉ đầu vào cầu suy biến (không điểm hoặc tọa độ không hữu hạn) mới có `{wayId,reason:'degenerate'}` và cell:null tại ô có vị trí nguồn hữu hạn thực sự chạm; bbox halo không đủ để loại ô. Các lỗi tham số API vẫn throw rõ ràng.

`RING_DECK_RULE = Object.freeze({clearM:5,maxGrade:0.06,derivation})`: khoảng cách từ mặt đường dưới tới mặt cầu là 4,75 m theo TCVN cộng biên 0,25 m; dốc phần nâng tối đa 6%. Profile tính một lần trên toàn bộ R0, cache theo đối tượng dữ liệu và hàm height, không theo halo/cell. Tim E được chia bước ≤3 m và nối bằng node id a/b, không nối các giao cắt chỉ trùng tọa độ. Neo là node chung với cạnh graph ngoài E hoặc bậc 1 trong graph đầy đủ. Các giao cắt phẳng với graph ngoài E, roads và alleys (ngõ dùng rank h) bỏ điểm chung node; chèn chính xác giao cắt vào graph chia nhỏ để giữ đỉnh clearance.

Với `G=maxGrade`, `base(p)=max(height(p),2)+ROAD_TOP+.004*rank`, `need_i=crossedTop_i+clearM-base(p_i)`, và `F(e)=(layer-1)*clearM` cho yes, 0 cho viaduct:

```text
lift(p) = max(0, min(G*dA(p), max(F(e), max_i(need_i-G*d_i(p)))))
y(p) = base(p) + lift(p)
```

`dA` và `d_i` là khoảng cách Dijkstra dọc graph E tới neo và giao cắt. Dijkstra nhiều nguồn khởi tạo `-need_i/G` tính cùng bao clearance một cách xác định. Nếu `lift_i < need_i-heightM`, diagnostics.fallbacks ghi `{reason:'clearance-short',wayId,crossWayId,needM,gotM}`; không vượt dốc, dời neo hoặc nâng đường dưới để che thiếu clearance. Mỗi cạnh E phát strip rộng `2*roadHW`, cap dư 0,001 m, normal/UV theo dải và marker 98, vào filtered dưới khóa `elev:<wayId>:<seq>` sau profile supported rồi clip đúng ô. Marker 98 có census BASE trong báo cáo. Profile `{kind:'deck',w,pts:y-.11}` vào cả cellDecks/state.decks; deckTop lấy tầng cao nhất. diagnostics.decks ghi kind elevated và layer cùng tim/cao độ thật đã dùng.

Nếu neo nằm trong ô đang dựng mà roadnet chưa có hit ở đó (gồm vùng loại lõi R=1600), adapter phát strip của cạnh graph ngoài E thực sự nối cùng node, theo đúng base/rộng nguồn. Fallback `anchor-road-strip` chỉ bổ sung mặt tiếp cận bị thiếu; không nâng đường dưới, thay node hoặc dùng cạnh E làm đường thấp. Nó giữ phép kiểm neo với mặt road thật trong cell.

Nước giữ quy tắc lõi: `terrainWet = height<1`, đất ướt dùng SURFACE.soil; `isWater` là export lõi (height<0,25). `osmWet` và `outsideWorld` chỉ là cờ độc lập, không thay terrain. Không có mesh nước mới; plane nước thuộc runtime hiện có. Để không phát nhựa không có cầu trên nước, adapter kiểm bảy mẫu (đỉnh, trung điểm cạnh, tâm). Với triangle có mẫu trên nước ngoài deck, chỉ giữ phần giao với union dải deck; phần không có deck bị bỏ. Clip dùng trọng số barycentric để giữ mặt phẳng cao độ và mọi thuộc tính, trừ lần lượt phần đã nhận để không chồng triangle ở các đoạn deck giao nhau. Vỉa hè dùng bề rộng cả lòng đường cộng vỉa; deckTop vẫn lấy cao độ mặt nhựa. Fallback ghi số triangle gốc thay thế và số triangle clip giữ lại; roadOverWater đo lại predicate trên mesh đường cuối và phải bằng 0.

`diagnostics` gồm ba share lấy ở tâm 900 ô 15 m, `fallbacks`, `roadOverWater`, `decks` (wayId/kind/w/pts, mỗi điểm là `[x,z,roadTopY]`), và thời gian `ms`. `meshTriangles.{roads,sidewalk}` đếm đúng mesh sau clip; fallback nước chỉ đếm triangle nguồn/phần deck giao ô đang dựng, gồm cả primitive thuộc tile hàng xóm. Không dùng share OSM làm quy tắc thay cao độ.

RSURFR sửa trường hợp terrain river mask thô phủ lên highway R0 tại đất OSM-dry. Chỉ corridor có ID trong cả graph không cầu và inventory roads/alleys (kể cả phố phục hồi từ graph ở trên) được giữ mặt đã tác giả hóa tại chỗ `osmWet===false`. Corridor dùng đúng bề rộng lòng/vỉa và allowance 0,15 m của phép kiểm phủ cũ. Không dùng port ID, điểm R1 hoặc danh sách ngoại lệ; không đổi height/isWater/terrainWet/osmWet của ringTerrain và không gọi corridor là deck. Đường ướt thiếu graph chứng thực, hoặc trên nước OSM thật, vẫn bị xử lý nước như cũ. `roadOverWater` audit phần nước không có deck/corridor này trên mesh sau clip; `terrainWaterRoadTriangles` ghi riêng số triangle còn chạm terrain-water ngoài deck, để ngoại lệ mặt nạ không bị che mất. Ngõ vẫn giữ lift/encoding của tileSurfaces.

## Giới hạn

Bảy mẫu nước là audit rời rạc, không phải giao polygon liên tục; phần không có deck/corridor có thể tạo mép thô cạnh nước. Corridor OSM-dry là chứng cứ mặt đường R0, không chứng nhận bờ sông thực địa hoặc chiều cao mặt đường so với plane nước. Deck là hộp xám theo địa hình/roadnet và quy tắc clearance/dốc, không chứng nhận cao độ cầu khảo sát, khả năng đi lại trên dốc hoặc mô hình cầu nghệ thuật. Với deck xếp tầng, sampler chỉ trả tầng cao nhất, không chọn tầng điều hướng. 558 FACING ports hiện có được kiểm hai phía trong heightM; không suy từ đó mọi điểm của mọi seam tương lai đều đã đo. Cell có subset tùy biến cần giữ provenance R0 khi serialize/reload để lấy mẫu kind=deck. Không có nghiệm thu browser/GPU, ảnh đẹp, ngân sách thiết bị hoặc runtime fit trong RSURF. RSEAMR phải cập nhật surfaceSha256 sau merge; Ring O0 vẫn OFF.
