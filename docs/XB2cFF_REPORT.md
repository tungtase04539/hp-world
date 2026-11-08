# XB2cFF — fix-round handoff

Fix round được commit trên root base `9d540d537cc6dcb5d23051d705e3095c5c3ddbd6`. Candidate code/test cuối là `b9c46fa`; sau đó hook game được hoàn nguyên theo stop rule và docs/evidence được cập nhật.

Đã xử lý finding HIGH trong candidate runtime của XB2cF:

- Kit layouts dùng packed feeds và bỏ attribute không dùng; forced-16 T1 chạy 194 link, 0 fail, max 15 locations.
- Legacy facade chỉ bị ẩn sau khi program thật runnable; link/context fail giữ legacy và ghi fallback.
- Player/assets/horizon/npc4 warm độc lập, lỗi 404 tùy chọn không làm `ready=false`.
- Cửa hiệu/sign dùng shop state hiện tại; detail resident không bị shell gần che trong lúc LOD khác đang tải.

Candidate focused suite trước khi hoàn nguyên hook: **37 pass / 0 fail / 0 skip / 0 TODO**. Cây cuối sau hoàn nguyên: **33 pass / 4 fail / 0 skip / 0 TODO**; bốn fail là test tích hợp hook, giữ nguyên để chỉ rõ Provides chưa có (`tests-final-hook-reverted.txt`). Bản đỏ trên runtime bước 0 là `detail-gate-red-step0.txt`; `detail-gate-red-final.txt` kiểm runtime 56095e0 trước fix c73fbc9. `detail-gate-green-final.txt` là bản xanh. Fix căn biển khi publish có cặp `sign-publication-red.txt`/`sign-publication-green.txt`.

Box T1 forced-16 tại `t1-ab0.json` trên `ab0d57a`: 194 links, 0 link failures, max 15 locations, Start ready, `programsAfterStart=[]`, kitCost 3/3. T1 C2 targeted night luminance có sáu ROI của lượt trước ratio `1.054, 1.113, 2.708, 3.062, 1.022, 1.023`; lượt `ab0d57a` giữ đủ ảnh và cần đo lại theo camera tương ứng; sample 1/1 bay thuộc source `56095e0`, không đủ chốt full coverage trên source cuối. T3 `t3-c73.json` có 244 links/0 fail, max 15; snapshot Start `ready=false`, có 2 depth program sau Start và warm horizon timeout, nên không đạt barrier.

Ở cây bàn giao cuối, citygen/world/main giữ nguyên như `noibo`; patch hook candidate đã lưu ngoài repo vì chưa có identity proof. Chưa đạt: binding `/work/attach/XB2-in/` bị thiếu; flag-OFF identity đầy đủ; full residency/coverage và all-profile share; drive 60s; LOD swap; browser cache ≥90%; context restore ≤2s; complete sign offsets; unresolved texture upload errors; và real-GPU/phone review. Selector có `1732 pass / 58 fail / 42 skip`; candidate off-graph mới còn 7 computed kit imports unknown nên không được coi là all-green.

Evidence inventory: `runtime-files.json` (`plan_core_data.js` 1,101,193 B, `cards_data.js` 49,327 B); hook patch `hooks-applied-before-identity-revert.patch`; stat `diff-stat-final.txt`. Fix context shell-pending có red/green `context-detail-red.txt`/`context-detail-green.txt`.

GPU-only checks còn lại chính xác là shader link và appearance trên ANGLE/D3D11 hoặc GPU thật với MAX_VERTEX_ATTRIBS=16, GPU frame time/VRAM và phone CPU/memory soak. Full-art/horizon review cần full assets; các cổng còn lại là box-feasible nhưng chưa có bằng chứng đạt.

STATUS: NO-GO: thiếu binding XB2-in; hook bị hoàn nguyên vì chưa có flag-OFF identity và các cổng acceptance chưa hoàn tất
