# tools/char — nhân vật mẫu N1 (bản thử duyệt phong cách, CHƯA gắn vào game)

Dựng 100 % bằng script Blender 5.2: không tải mô hình, texture hay chuyển động nào từ ngoài. Texture duy nhất là vân tóc, sinh bằng numpy.

```bash
B="C:/Program Files/Blender Foundation/Blender 5.2/blender.exe"
"$B" --background --factory-startup --python tools/char/build_char.py -- --sex m --out C:/Users/Admin/hp-world-work/char/out
#   --sex f (nữ) · --render 1 (ảnh Eevee: 4 góc, mặt, tư thế khó, dải walk/run → <out>/render/) · --blend 1 (lưu .blend)
# Render dùng GPU → viết lệnh vào tệp .sh rồi: node tools/qa/gpulock.mjs run --gpu dgpu -- bash tệp.sh
cp C:/Users/Admin/hp-world-work/char/out/*.glb tools/char/out/      # tools/char/out/ bị gitignore (KHÔNG commit glb)
python -m http.server 9502 --bind 127.0.0.1                          # ở gốc worktree
HPW_GPU=dgpu node tools/char/shoot_preview.mjs --port 9502 --out <dir> --quality full   # TIER 3
HPW_GPU=igpu node tools/char/shoot_preview.mjs --port 9502 --out <dir> --quality lite   # TIER 1
python tools/char/sheet.py <out.jpg> <cao ô> <số cột> "<tiêu đề>" ảnh1 ảnh2 …         # ghép tờ duyệt
```

| tệp | nội dung |
|---|---|
| `n1/params.py` | tỉ lệ cơ thể nam 1,75 m / nữ 1,63 m (~7,5 đầu), đồ thị nút thân (vị trí + bán kính elip), mặt cắt đầu, màu |
| `n1/body.py` | Skin modifier → Subsurf 2 (lưới quad, vòng cạnh vuông góc chi) → chỉnh mặt cắt về elip đích → cơ (gauss) → giảm lưới bàn tay/chân → vùng da/áo/quần/giày (màu theo góc mặt, biên sắc nét) |
| `n1/head.py` | đầu dạng lưới tham số (dày ở mắt/mũi/miệng), nét mặt là trường dịch chuyển, hốc mắt ôm nhãn cầu elip, nhãn cầu riêng có tròng đen/con ngươi, tai, mày, mi |
| `n1/hair.py` | tóc khối tạc theo mặt đầu, phần rủ có trọng lực + đẩy va chạm (BVH), 4 kiểu: `m_crop`, `m_swept`, `f_long`, `f_bob` |
| `n1/rig.py` | 55 xương tên kiểu Mixamo (không tiền tố), trọng số nhiệt + vá + làm mượt vùng vai/hông, giới hạn 4 ảnh hưởng |
| `n1/anim.py` | clip Idle, Walk, Run, Jump_Start, Jump_Loop, Jump_Land, Sit, Wave: khoá Catmull-Rom + trễ pha; chân IK (bàn chân không trượt), nướng thành keyframe 30 fps |
| `build_char.py` | ghép các phần, vật liệu, shape key `Gay`/`DayDan`, xuất GLB rồi vá JSON vật liệu (baseColorFactor = màu da/tóc → đổi màu trong game không cần texture mới), render |
| `preview.html` | trang thử three.js: ánh sáng/bóng/ACES gần game, TIER 3 dùng Standard+IBL, TIER 1 dùng Lambert, đặt cạnh nhân vật hiện tại `js/character.js`, có chế độ đám đông để đo |

Quy ước trục: trong Blender Z hướng lên, mặt nhìn −Y, bên trái nhân vật là +X. Sau khi xuất glTF, mặt nhìn +Z, khớp với `js/character.js`.
