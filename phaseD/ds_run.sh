#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 26/10 ~02h15: chủ dự án "deepseek và claude api làm được gì thì cũng cho vào giúp luôn, tiêu nốt token" — DeepSeek (giờ thấp điểm, ds_cc tự chờ): 3 hội đồng phản biện + viết test.
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; W=${HPW_WORK}/phaseC/wt; O=$D/ds
P1="server/src/game/clubs.js,server/src/api/clubs.js,server/src/game/voice.js,server/src/api/platform_party_chat.js,server/src/chat/index.js,server/src/social/friends.js,server/src/social/trust.js,server/src/api/platform_push.js,js/net/net.js,js/net/session.js"
P2="server/src/game/economy.js,server/src/api/economy.js,server/src/game/life.js,server/src/game/life2.js,server/src/api/life.js,server/src/game/quan.js,server/src/game/homes.js,server/src/api/homes.js,server/src/game/interiors.js,server/src/game/quest3_store.js,js/shared/economy.js,js/shared/quan.js,js/shared/life2.js,js/shared/xiangqi.js"
P3="server/src/api/platform.js,server/src/api/platform_profile.js,server/src/api/platform_core.js,server/src/api/supabase.js,server/src/api/supabase_user.js,server/src/api/auth.js,server/src/api/private_images.js,server/src/api/private_storage.js,server/src/admin/index.js,server/src/admin/erase.js,server/src/db/db.js,server/src/db/migrate.js,server/src/db/security.js,server/src/main.js,js/net/supabase.js,js/net/config.js"
panel() { node tools/ai/ds_panel.mjs --cwd $W --title "$2" --scope "$3" --brief $O/brief_$1.md --max-turns 50 > $O/PANEL_$1.json 2> $O/PANEL_$1.err; echo "PANEL $1 exit $?"; }
panel P1 "Hội, chat, thoại, bạn bè, mạng (16fde8c..tonghop)" "$P1" &
panel P2 "Kinh tế, đời sống, quán, nhà, nội thất, cờ tướng (16fde8c..tonghop)" "$P2" &
panel P3 "Nền tảng, xác thực, Supabase, lưu trữ riêng, xoá tài khoản, DB (16fde8c..tonghop)" "$P3" &
( git worktree add --no-checkout $D/d-ds-tests -b d-ds-tests tonghop >/dev/null 2>&1; (cd $D/d-ds-tests && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q d-ds-tests)
  node tools/ai/ds_cc.mjs --profile edit --cwd $D/d-ds-tests --task-file $O/DS_TESTS.md --max-turns 120 --budget 8 --no-lessons --out $O/DS_TESTS.full.json > $O/DS_TESTS.run.json 2>&1
  echo "DS_TESTS $(grep -o '"ok":[a-z]*' $O/DS_TESTS.run.json | head -1) commits=$(git -C $D/d-ds-tests log --oneline tonghop..d-ds-tests | wc -l)"
  if [ "$(git -C $D/d-ds-tests log --oneline tonghop..d-ds-tests | wc -l)" -gt 0 ] && (cd $D/d-ds-tests && node --test tests/ds/ >/dev/null 2>&1); then
    echo d-ds-tests >> $D/gate_branches.txt; bash $D/merge_batch.sh DSTESTS 10580-10589 d-ds-tests; echo DS_TESTS_MERGED
  else echo DS_TESTS_SKIPPED; fi ) &
wait; echo DS_DONE
