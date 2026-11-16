# NPCDEF1 — M2 là dáng đứng mặc định của NPC/người chơi nam

Chủ dự án 17/11: "M2 ok" sau video NPCIDLE4.

## Thay đổi
- `js/npc_idle_variant.js`: `MALE_IDLE_VARIANT` 'C3' -> 'M2' (một dòng; nữ giữ nguyên đường cũ).

## Bảng ghim test C3 -> M2
| Test | Thay đổi |
|---|---|
| tests/npcidle2.test.mjs | ghim mặc định C3 -> M2; thêm test NPCDEF1 (M2 nạp lười đúng 1 lần/trang, tới NPC nam P3–P5 + người chơi, nữ/P1,P2,P6–P8 không đổi); test chân-đặt-sàn C3 dùng C3 tường minh (oracle) |
| tests/npcidle3.test.mjs | ghim mặc định C3 -> M2 |
| tests/npcidle4.test.mjs | ghim mặc định C3 -> M2 |

## Kiểm (rev/NPCDEF1 = fix/NPCDEF1 + noibo)
- npcidle3 + npcidle4: 130/130 đạt; npcidle2: 84/84 đạt.
- Hộp hết giờ (Codex timeout) nên không có báo cáo hộp; báo cáo này do bước duyệt viết.
- Ảnh GPU thật của reviewer nghệ thuật: tay thả tự nhiên, chân hơi tách, không T-pose/trượt/lơ lửng.

STATUS: GO
