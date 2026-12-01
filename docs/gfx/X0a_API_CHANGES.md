# X0a — API r160 → r186 (0.186.1)

Đối chiếu nguồn npm đã kiểm SHA256, không chỉ release notes. `version_matrix.json` trong evidence chứa danh sách export đang dùng, chunk đổi/mất và toàn bộ ShaderLib trước/sau. Không có timestamp phát hành trong đầu vào. Hunk ID dưới đây nằm trong [manifest](X0a_migration.json).

| Thay đổi của three | Tệp / hunks của dự án | Rủi ro hành vi |
|---|---|---|
| Renderer chỉ WebGL2; bỏ LuminanceFormat, derivatives thuộc GLSL ES 3 | citygen 001–028, 080–083; roadtex 029–030; landuse 031–035; trees/streetlife/cellfacade 036–042 | Xóa nhánh ES1; giữ đường Red/RG, textureGrad, mảng và mip NPOT của WebGL2. |
| Skinning dùng textureSize/texelFetch | character 072–075, n1_character 076–079 | Bỏ shader skinGL1; shader chuẩn đọc kích thước palette thật. Kiểm pose/silhouette trên GPU thật. |
| Không có WebGL2 thì không hỗ trợ | main 043–048; device 071 deferred F4F | Thông báo Việt trước Anh, không emoji, giữ probe canvas tạm và loseContext. |
| isWebGL2 vẫn tồn tại và luôn true ở các ứng viên | occlusion 050, trees 051, assets 052 | Bỏ đọc capability: query luôn bật, A2C phụ thuộc samples, split upload vẫn hoạt động. |
| color_pars_vertex/fragment và color_vertex dùng vColor vec4 | trees 084, streetlife 085, models_kit 086, props 087, citygen 089 | Khởi tạo alpha=1, chỉ nhân/đọc RGB ở nơi dùng vec3. Tour đầu phát hiện fabric_mat lỗi dimension mismatch; 089 sửa `vec3 tint = vColor.rgb;`. |
| Clock deprecated | main 059–060; interior/scene 061–062 | Timer.update rõ ràng; reset lần đầu tránh cộng thời gian tải. Clamp game giữ nguyên; delta đầu rất nhỏ có thể khác. |
| PCFSoftShadowMap deprecated từ r186 | main 049 | Chuyển PCFShadowMap; depth texture và bộ lọc bóng đổi. Parity bóng T3 còn phải đóng. |
| _updateRange riêng → updateRanges công khai | nametags 063–066; remote_avatars 067–070 | Dùng lại một range object đã cấp phát mỗi attribute/buffer; không tạo object theo frame. |
| WebGLTextures đường ImageBitmap RGBA8 vẫn texStorage2D → state.texSubImage2D | assets 053–055 | SPLIT_OK_REV chuyển 186. Interception initTexture giữ nguyên; hitch thật cần XH0b. |
| ShaderLib/chunk thay nội dung dù đích replace còn tồn tại | post 056; audit toàn js | Guard đổi r186. Không chép lại chunk shader r160. Patch emissivemap và basic/dashed/points/sprite vẫn trúng; trúng đích không chứng minh shader compile hoặc parity. |
| distanceRGBA → distance, mất lightmap_fragment và distanceRGBA_vert/frag | runtime audit | Không có callsite ứng dụng dùng các key mất; runtime mapper nhận cả tên cũ và mới. |
| copyTextureToTexture đổi thứ tự tham số và tách mip nguồn/đích | shopsign_atlas 090; nametags 091 | (src, dst, null, offset, 0, dstMip). Trước sửa upload biển ném lỗi trong beforeRender, ảnh đen. Mock A6 vẫn dùng API cũ; giữ nguyên test theo phạm vi, mở blocker riêng. |
| Build tách module/core | lib/three.module.js, lib/three.core.js | Giữ importmap và đường worker. Worker thật tải được; REL1 kiểm static đòi import absolute nên vẫn thất bại mới, chưa nới assertion. |
| GLTFLoader nhập SkeletonUtils trực tiếp | lib/jsm/utils/SkeletonUtils.js | Ngoại lệ với yêu cầu không thêm SkeletonUtils: dependency bắt buộc của mọi GLTFLoader được cấp, không thêm usage NPC. Host cần review. |
| SphereGeometry dùng sqrt thay sin | X0a-lib-sphere | Patch local dùng radius*sin(theta) để giữ buffer r160/pin A17. |
| ExtrudeGeometry cleanup xóa điểm đầu contour khép | X0a-lib-extrude-endpoint | Dùng removeDupEndPts sẵn trong core để xóa điểm cuối trùng như r160, giữ thứ tự và knight T0. |
| Earcut thay predicate điểm trùng đầu tam giác | X0a-lib-earcut | Predicate inclusive như r160 giữ triangulation contour nhiều lỗ; kiểm thêm contour phức tạp trên host. |
| Source shader trong pin SHA256 đổi vì vColor | tests/a17_vehicles.test.mjs 088 | Chỉ đổi literal source hash; các assertion buffer/metadata/groups nguyên trạng. |

## Những thay đổi lớn đã kiểm, không cần hunk ứng dụng

- compileAsync đã có `program === undefined || program.isReady()`: xử lý material bị dispose trong khi polling compile. Patch r160 cục bộ đã upstream; không mang thêm patch.
- MeshoptDecoder.useWorkers, GLTFLoader, EffectComposer, OutputPass và đường bloom/FinalPass còn API tương ứng. KTX2Loader/basis chỉ vendor, chưa dùng runtime.
- InstancedMesh bounding sphere: dự án tự quản bounds/culling; không sửa traffic hoặc instcull.
- ColorManagement và falloff: r160 đã dùng ánh sáng vật lý. Không bật legacy lighting. DFG/envmap, alpha-test và shadow mới vẫn có rủi ro parity dù không thiếu export.
- Matrix3 scale/rotate/translate, Source→TextureSource, alias ColorManagement: không thấy callsite deprecated trong mã ứng dụng đã soát.
- BatchedMesh multi-draw và CompressedArrayTexture có sẵn nhưng chưa áp dụng. Không WebGPU, GFX2, vật liệu mới; Board host API v1 và kite/fishing hold không đổi.
- Service worker cache `.glb|hdr|bin|ktx2`, không cache lib JS/WASM nên giữ CACHE để tránh xóa GLB người chơi.

## Áp lại

Chuyển vendor commits trước, rồi `node tools/gfx/apply_migration.mjs --tree <tree> --group <owner> --check` và `--apply`. CLI bỏ qua deferred và các hunk lib (before của chúng là vendor r186 pristine, không phải r160); các hunk lib đi cùng vendor commits. Anchor thiếu hoặc trùng báo CONFLICT, kiểm cả nhóm trước khi ghi. Test X0a kiểm after hiện diện/before vắng trên cây đã chuyển.
