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

## Bản 2 — MakeHuman CC0 qua MPFB (`mh/`)

```bash
"$B" --command extension install-file -r user_default -e <add-on-mpfb-v2.0.18.zip>   # 1 lần; giải nén makehuman_system_assets_cc0.zip vào
#   %APPDATA%/Blender Foundation/Blender/5.2/extensions/.user/user_default/mpfb/data/
"$B" --background --python tools/char/mh/build_mh.py -- --id N1_Nam --out <out_v2> --anim <glb bản 1> [--clips all|basic] [--render <dir>]
"$B" --background --python tools/char/mh/render_lineup.py -- --dir <out_v2> --ids N1_Nam,M_SinhVien,... --out lineup.png
HPW_GPU=dgpu node tools/char/shoot_preview.mjs --port 9503 --out <dir> --quality full --v 2   # glb chép vào tools/char/out_v2/
```
`classes.py` = bảng lớp (macro, target mặt, tóc/mày/áo CC0, màu, `gait`); `montage.py` ghép tờ duyệt. Không dùng `--factory-startup` (cần MPFB).

## Bản 3 — mặt Á Đông, texture GPT và hair cards

Xem [v3/README.md](v3/README.md) cho lệnh dựng, chuẩn bị texture, render và kiểm tra.
`v3/build_v3.py` giữ pipeline v2, thêm macro/target mặt, chiếu portrait vào UV da gốc,
scalp + tóc dạng tấm, Idle tay hạ và bản lite giảm tóc/áo/giày, giữ nguyên lưới da.
Preview `?v=3` dùng `out_v3/` hoặc `out_v3_lite/`; cổng 9520–9539, GPU qua gpulock.
Nguồn và chi phí: [ASSETS_USED.md](ASSETS_USED.md). GLB/blend/ảnh nằm ngoài Git.
