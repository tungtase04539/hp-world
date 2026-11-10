#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; C=$D/c2
mk() { git worktree add --no-checkout $D/$1 -b $1 tonghop >/dev/null 2>&1; (cd $D/$1 && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $1); }
g() { t=$(cat $C/G3.md); t=${t//__WT__/$1}; t=${t//__TAG__/$2}; t=${t//__PORTS__/$3}; t=${t//__SCOPE__/$4}; printf '%s\n' "$t" > $C/$2.task.md; mk $1
  node tools/ai/oa_codex_retry.mjs --cwd $D/$1 --tag $2 --timeout-min 180 --max-agents 4 --retries 3 --task-file $C/$2.task.md > $C/$2.run.json 2>&1
  echo "G3_BUILT $2 $(grep -o '"ok":[a-z]*' $C/$2.run.json | tail -1) commits=$(git log --oneline tonghop..$1 | wc -l)" >> $L
  [ "$(git log --oneline tonghop..$1 | wc -l)" -gt 0 ] && bash $D/merge_batch.sh $2 $5 $1 >> $C/merge_$2.log 2>&1
  git merge-base --is-ancestor $1 tonghop && echo "MERGED_$2" >> $L || echo "MERGE_MISSING_$2" >> $L; }
g g3-group G3-GROUP 11800-11819 "NHIỆM VỤ NHÓM ONLINE: group_create vẫn 503 ở bootstrap máy chủ PRODUCTION (talentAdapters/authority/inventory/clubs chưa nối) dù G2-GROUP đã làm — tìm đúng nơi khởi tạo production khác với test, nối đủ, rồi replay 4 client trình duyệt thật: tạo nhóm → đủ 4 vai → hết chặng → thưởng chơi chung + công trạng Hội đúng một lần; học + đổi thiên phú áp ngay nhiều client." 11820-11829 &
g g3-voice G3-VOICE 11840-11859 "MIC/THOẠI CHO NGƯỜI CHƠI QUA INTERNET: voice hiện mặc định OFF. Máy chủ game ở máy nhà sau Cloudflare Tunnel (chỉ HTTP/WebSocket — KHÔNG qua được UDP/WebRTC media trực tiếp). Nghiên cứu và chọn đường chạy được thật: TURN qua TLS/443 (vd dịch vụ TURN của Cloudflare Realtime nếu tài khoản cho phép — chỉ CHUẨN BỊ cấu hình, không tự đăng ký), SFU tự host với TURN TCP, hoặc phương án khác hợp lệ; dựng phần mã/cấu hình cần thiết, bật voice mặc định theo quyết định demo 'mic bật' (vẫn xin quyền mic, tuổi/an toàn như cũ), thử 2–4 client cục bộ mô phỏng NAT/chỉ TCP; ghi CHÍNH XÁC việc chủ dự án/Claude phải làm lúc mở (khoá/API/dashboard) trong báo cáo." 11860-11869 &
wait; echo G3_DONE >> $L
