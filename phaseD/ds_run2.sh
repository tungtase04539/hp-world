#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; W=${HPW_WORK}/phaseC/wt; O=$D/ds
P1="server/src/game/clubs.js,server/src/api/clubs.js,server/src/game/voice.js,server/src/api/platform_party_chat.js,server/src/chat/index.js,server/src/social/friends.js,server/src/social/trust.js,server/src/api/platform_push.js,js/net/net.js,js/net/session.js"
P4="js/ui/platform.js,js/club_app.js,js/phone/quan.js,js/phone/apps.js,js/phone/wallet.js,js/demo_feedback.js,js/voice/client.js,js/home.js,js/entry.js,js/guide.js,js/life.js,js/life2.js,js/map2/index.js,js/coach/runtime.js,js/ui/game-hud.js"
panel() { node tools/ai/ds_panel.mjs --cwd $W --title "$2" --scope "$3" --brief $O/brief_$1.md --max-turns 50 > $O/PANEL_$1.json 2> $O/PANEL_$1.err; echo "PANEL $1 exit $?"
  out=$(grep -o '"out":"[^"]*' $O/PANEL_$1.json | sed 's/"out":"//; s#\\#/#g'); [ -n "$out" ] && cp "$out" $O/PANEL_$1.findings.json; }
panel P1 "Hội, chat, thoại, bạn bè, mạng (16fde8c..tonghop)" "$P1" &
sleep 5
panel P4 "Giao diện người chơi: nền tảng, Hội, điện thoại, quán, ví, góp ý, thoại, nhà, cẩm nang, đời sống, bản đồ (16fde8c..tonghop)" "$P4" &
wait; echo DS2_DONE
