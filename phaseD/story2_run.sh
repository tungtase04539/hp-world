#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 26/10 ~02h40: chủ dự án "Tôi vẫn thấy truyện không ổn đâu, hãy nghiên cứu thật kĩ" — nghiên cứu (3 song song) → 3 ý tưởng (song song) → giám khảo → chờ chủ dự án chọn (≤ 40 phút, không thì theo giám khảo)
# → 2 người viết (song song) → biên tập ghép → (chờ S30 gộp) → dựng → soát/sửa → gộp → STORY2.done
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; S=$D/story2
( cd $S && [ -d .git ] || (git init -q && git -c user.email=hp@local -c user.name=hp commit -q --allow-empty -m init) )
r() { node tools/ai/oa_codex_retry.mjs --cwd $S --tag $1 --timeout-min ${3:-90} --max-agents 4 --retries 2 --task-file $2 > $S/$1.run.json 2>&1; echo "DONE $1 $(grep -o '"ok":[a-z]*' $S/$1.run.json | tail -1)"; }
r HPR-CULTURE $S/HPR_CULTURE.md & r HPR-NARR $S/HPR_NARR.md & r HPR-AUDIT $S/HPR_AUDIT.md & wait
echo RESEARCH_DONE
A1="GIA ĐÌNH VÀ KẾ THỪA — người chơi đến hoặc trở về Hải Phòng, gắn với một ký ức gia đình hoặc một hàng quán cũ cần nối lại; ấm, chạm, có hài."
A2="BẠN BÈ VÀ HÀI HƯỚC — dàn bạn mới tính cách Hải Phòng ồn ào mà tốt bụng, một mục tiêu chung vui trong 30 phút; nhịp nhanh, bông đùa, nghĩa khí."
A3="THÀNH PHỐ CẢNG VÀ BÍ ẨN NHẸ — một vật, lá thư hay tấm ảnh cũ dẫn qua các lớp đời sống và lịch sử phố cảng; tò mò, khám phá, kết ấm."
sed -e "s#__N__#1#g" -e "s#__ANGLE__#$A1#" $S/CONCEPT.md > $S/C1.task.md
sed -e "s#__N__#2#g" -e "s#__ANGLE__#$A2#" $S/CONCEPT.md > $S/C2.task.md
sed -e "s#__N__#3#g" -e "s#__ANGLE__#$A3#" $S/CONCEPT.md > $S/C3.task.md
r STORY2-C1 $S/C1.task.md & r STORY2-C2 $S/C2.task.md & r STORY2-C3 $S/C3.task.md & wait
r STORY2-JUDGE $S/JUDGE.md 60
echo JUDGED
for i in $(seq 1 40); do [ -s $S/CHOICE.txt ] && break; sleep 60; done
if [ -s $S/CHOICE.txt ]; then cp $S/CHOICE.txt $S/CHOSEN.txt; else { cat $S/WINNER.txt; echo "(tự chọn theo giám khảo — chủ dự án chưa trả lời trong 40 phút)"; } > $S/CHOSEN.txt; fi
echo "CHOSEN $(head -1 $S/CHOSEN.txt)"
F1="Cảm xúc và mạch truyện: gieo–gặt chặt, nhân vật có chiều sâu, kết chạm."
F2="Đời thường và hài hước: nhịp nhanh, bông đùa kiểu Hải Phòng, chi tiết người trong cuộc dày."
sed -e "s#__N__#1#g" -e "s#__FOCUS__#$F1#" $S/WRITE.md > $S/W1.task.md
sed -e "s#__N__#2#g" -e "s#__FOCUS__#$F2#" $S/WRITE.md > $S/W2.task.md
r STORY2-W1 $S/W1.task.md & r STORY2-W2 $S/W2.task.md & wait
r STORY2-SYNTH $S/SYNTH.md
echo SYNTH_DONE
until [ -f $D/S30.done ]; do sleep 120; done
wt=d-story2
git worktree add --no-checkout $D/$wt -b $wt tonghop >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt)
node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag STORY2-IMPL --timeout-min 300 --max-agents 4 --retries 3 --task-file $S/IMPL.md > $S/STORY2-IMPL.run.json 2>&1
echo "BUILT STORY2-IMPL $(grep -o '"ok":[a-z]*' $S/STORY2-IMPL.run.json | tail -1)"
bash $D/review_fix.sh $wt STORY2 story2/IMPL.md $S/STORY2_IMPL_REPORT.md gpt-6.1-sol gpt-6.1-sol 10600-10619
bash $D/merge.sh $wt STORY2 10600-10619
git merge-base --is-ancestor $wt tonghop && { echo STORY2_DONE; touch $D/STORY2.done; } || echo STORY2_MERGE_MISSING
