# NPCQBpin3FUF — pin B và geometry dùng chung (2026-11-14)

Đã áp lại nguyên byte ứng viên NPCQBpin3 trên base ghim `efcdc6b6ad5201ea861eec36a984c4438bb143a7`; pin sống là B `23545943032b3dbdb0c66c1fcd4019b8ca086d08`. Vòng này giữ các commit theo yêu cầu owner, kể cả khi cổng sau chưa đạt. Báo cáo NPCQBpin3 cũ là lịch sử NO-GO, được cung cấp qua MAC_ATTACH; không dùng trạng thái rollback cũ làm trạng thái vòng này.

Worktree/branch: `/Users/macstudio/hp-world-work/macq/wt/NPCQBpin3FUF`, `mac/NPCQBpin3FUF`. Bằng chứng ngoài Git: `/Users/macstudio/hp-world-work/jobs-out/NPCQBpin3FUF/evidence`.

## Checkpoint 1 — mã và NQ14

Chín file của `candidate.patch` khớp SHA256 attachment, gồm `js/npc4.js`, ba harness, hai test mới, pin sống, NX300 và sizes. `tools/gen_assetsizes.mjs` sinh lại sizes từ B. Giữ fixes seated; historical pins ngoài golden NQ14 được phép ghi lại không đổi. Hàm chia sẻ giữ attribute/index/morph bất biến dùng chung, cloth/tóc/bounds riêng; renderer owner chỉ được free sau zero users và eviction. Không sửa Three, policy, shader/material, API Activities/chess/fishing/kite.

- 15 test mới: 15/0/0 plain và preload; ba harness: 112/0/0.
- Chọn phương án owner cho phép: ghi lại đủ 48 PNG NQ14 trên B bằng runner hiện có, bốn batch t1/t2/t3/m1, mỗi batch deadline 900 s; 16 boot tuần tự qua gpulock, ANGLE Metal Apple M5 Ultra, đúng tier, 0 lỗi JavaScript. `nq14-rerecord-summary.json` giữ identity từng boot và audit đầy đủ.
- Không sửa test NQ14 hay `manifestCheck`: vẫn so exact live SHA, kiểm byte/hash/kích thước đủ 48 PNG, bắt `bootErrors:1` và SHA giả. Không dùng pinChain hay đổi metadata A thành B trên ảnh cũ.
- NQ14 và 15 test mới: 26/0/0 ở cả plain và preload. Ảnh và manifest mới cùng B; các bản ghi pin lịch sử khác giữ nguyên.
- Runner recording có audit FAIL ngoài hợp đồng pin/JS: GLB đồng phục `n2/nq_hs_male.glb` không có tại B; bộ đếm cờ nhận nhiều thành phần đỏ; một số focus/layout chưa đạt. Lưu nguyên các lần exit 1, không gọi các audit này PASS. Đối chứng base và phân loại được bổ sung ở checkpoint sau.

Checkpoint này được commit trước A5/A6 và selector. Bằng chứng: `candidate-provenance.json`, `new-{plain,preload}.log`, `harness.log`, `checkpoint-{plain,preload}.log`, `nq14-{t1,t2,t3,m1}/`.

## Các cổng còn lại

A5/A6, strict differential, selector có cap, check_assets và brand scan đang chờ. Hai camera `a22g_ledger_1/2` được waive theo quyền nêu rõ trong task: MAC_ATTACH và checkout không có ledger/toạ độ; facts chỉ có ID. Không tự đặt camera khác dưới hai ID đó. A6 sẽ giữ bốn view có toạ độ thật, năm ABBA pair/tier; báo riêng số row thực chạy và hai waiver.

## Test oracles updated

Không có assertion ngoài WRITE_SET được sửa. 48 PNG và manifest NQ14 được ghi mới theo WRITE_SET mở rộng; test và library giữ nguyên.

## Incidental

Không có tại checkpoint này.

Host publish/deploy/push/release: NONE. Không child agent, cài gói, fetch, sudo hay đọc auth homes. Chỉ server loopback port 0, một browser GPU tại một thời điểm. Mọi command dài có deadline <=900 s; selector sẽ áp cap của vòng sửa mới, không chạy full suite.

`IPHONE_CHECK: OWNER_PENDING`; chưa có chứng nhận iPhone. URL nghiệm thu khi owner mở server riêng: `http://<LAN-IP>:<ephemeral-port>/?bench=1`; không để server phục vụ sau job.

STATUS: NO-GO: checkpoint 1 đã lưu; A5/A6 và regression còn chờ.
