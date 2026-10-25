# LD-INTERIOR — nghiên cứu trước triển khai (25/10/2026)

Đã đọc nguồn chính chủ three.js r160 trực tiếp từ raw.githubusercontent.com (trang docs hiện trả JS redirect). Chỉ tham khảo cơ chế API, tự viết toàn bộ hình học/texture.

- https://github.com/mrdoob/three.js/blob/r160/docs/api/en/objects/InstancedMesh.html — giảm draw call với hình học/material chung. Chọn instancing theo màu cho đồ phòng; không tạo một mesh mỗi chân ghế.
- https://github.com/mrdoob/three.js/blob/r160/manual/en/cleanup.html — dispose geometry/material/texture rõ ràng; scene.clear không tự giải phóng GPU. Chọn cache tối đa một phòng prefetch, TTL và dispose khi ra.
- https://github.com/mrdoob/three.js/blob/r160/examples/webgl_materials_lightmap.html — lightmap cho static, UV riêng. Chọn AO thủ tục theo đỉnh và bóng tiếp xúc vẽ canvas, hemisphere + một directional không shadow; tránh lightmap bake runtime nặng hoặc quảng cáo AO là GI.
- https://github.com/mrdoob/three.js/blob/r160/examples/webgl_rendertarget_texture.html — render target cần thêm lượt render; chưa chọn portal RTT mặc định khi chưa có bằng chứng ngân sách. Dùng cửa kính có shader parallax phòng giả, không thêm geometry phòng ngoài phố.
- https://registry.khronos.org/webgl/specs/latest/1.0/ — giới hạn texture/unit và vòng đời tài nguyên; tránh readback GPU đồng bộ trong frame.

Quyết định: mỗi không gian một scene/camera local; render phòng thay hoàn toàn lượt render ngoài phố, ánh sáng độc lập giờ; fade 180 ms mỗi chiều; prefetch khi gần cửa, cache giới hạn; TTTM chia sáu cell hai tầng, chỉ hiện cell đang chọn (đổi cell bằng bảng hướng dẫn). Mạng HTTP authority + lease trong DB ngoài tick; advisory lock theo địa điểm để shard không vượt sức chứa. Giữ HOME authority/quyền/chat hiện hữu. Không sao chép mã/asset ngoài. Số đo để bổ sung sau khi chạy QA, không suy ra từ tài liệu.
