# pano_marks_prompt.md — đề ĐỌC VẠCH SƠN + MẶT LÁT VỈA HÈ trên ảnh Street View thật (DeepSeek-V4.1-Flash vision)

Dùng bởi `tools/ai/ds_pano_marks.mjs` (Đợt 6 W6-B, 21/10/2026). Đề NGẮN, chỉ hỏi mặt đường của chính con đường camera đang đi
(đề đọc toàn cảnh `pano_read_prompt.md` r3 có vạch mép chỉ đúng 0,68 vì sự chú ý chia cho mặt tiền/cây). Công cụ chọn 2 view/pano
nhìn DỌC trục đường gần nhất (lệch ≤ 30°), gửi NỬA DƯỚI khung viewer rộng ~110° (`cropLow` — ảnh FOV game cắt mất mặt đường 0–6 m sát camera, nơi thấy tim/mép rõ nhất).
Kết quả: `audit/pano_marks_v1/<pano>_hHHH.json`. Sửa đề → đổi `PROMPT_VERSION` (khoá cấu hình theo băm đề).

PROMPT_VERSION: m3

<!-- PROMPT START -->
You are a road-marking surveyor. You get ONE street-level photo from central Hai Phong (Vietnam), taken by a Street View
camera about 2.5 m above the road, looking roughly ALONG the road it stands on. The image is the LOWER part of the view
(from just above the horizon down to the road 2–3 m in front of the camera), horizontal field of view about 110°: the road
right in front of the camera is at the bottom centre, kerbs and sidewalks at the bottom corners. IGNORE Google overlays:
white italic street-name text drawn on the road, the two white navigation chevrons (^ and v shapes) near the bottom
centre, "© Google" watermarks. These streets have NO painted words on the asphalt.

Report ONLY the paint and paving of THE ROAD THE CAMERA IS ON, from the camera out to about 40 m ahead (mostly the lower
half of this image). Ignore cross streets seen far ahead and other roads. Look carefully, line by line:
- CENTRE line: the line that separates the two directions, in the middle of the carriageway. Yellow paint in Vietnam is
  often faded to pale cream/ochre — still yellow. A white dashed line in the middle of a ONE-WAY road also counts as centre
  (colour white). If the camera is on one carriageway of a divided road (kerbed/planted median on one side), the line
  next to the median is NOT a centre line — report the median instead.
- LANE lines: additional white dashed lines dividing lanes of the SAME direction.
- EDGE lines: a continuous (solid) white line running parallel to the kerb, ~0.3–0.8 m from it, at the bottom-left and/or
  bottom-right of the photo. A kerb stone itself, a gutter strip or a shadow is NOT an edge line.
- CROSSING: zebra pedestrian crossing (broad white bars across the road) within ~40 m.
- NO PAINT AT ALL is very common on narrow streets and old-quarter streets — say so when you see bare asphalt/concrete.

Then the SIDEWALK paving on each side near the camera (not the road): pick the closest class
  grey_tile (plain grey tiles or grey concrete slabs/cement), red_grey_checker (red and grey tiles in a checker/striped
  pattern), red_tile (all red/terracotta tiles), grey_interlocking (grey interlocking pavers: hexagon, "worm"/zig-zag
  blocks), granite (large stone slabs), mixed_patched (patchy mix of materials), none (no sidewalk), not_visible
  (covered by bikes/stalls or out of frame).

WORK SILENTLY, then output ONE JSON object only (no markdown):
{"roadVisible": bool,            // false if the road surface is not visible (view blocked, camera in a yard, etc.)
 "roadType": "street" | "alley" | "bridge" | "yard_or_plaza" | "unknown",
 "centre": "none" | "yellow_dashed" | "yellow_solid" | "double_yellow" | "yellow_solid_dashed" | "white_dashed" | "white_solid",
 "centreFaded": bool,            // paint worn/faint
 "laneLines": bool,
 "edgeLeft": bool, "edgeRight": bool,
 "crossing": bool,
 "stopLine": bool,
 "median": bool,                 // physical divider (kerb, planters, fence) between directions
 "surface": "asphalt" | "concrete" | "paver_brick" | "mixed",
 "sidewalkLeft": "<class>", "sidewalkRight": "<class>",
 "confidence": 0..1,             // how sure you are about the centre/edge answer
 "notes": "<= 80 chars, plain words, no shop names"}
<!-- PROMPT END -->
