# OV6 â€” chá»©ng nháº­n chá»‘t sÃ¡ng 27/10/2026

**NO-GO: giá»ng NPC production/quyá»n phÃ¡t hÃ nh vÃ  nghiá»‡m thu cÃ²n thiáº¿u.** ÄÃ£ sá»­a lá»—i production khÃ´ng cÃ´ng bá»‘ 63 nhiá»‡m vá»¥ tÃ¹y chá»n. BÃ¡o cÃ¡o nÃ y phÃ¢n biá»‡t kiá»ƒm authority, hÃ nh trÃ¬nh trong tháº¿ giá»›i, fixture vÃ  kiá»ƒm háº¡ táº§ng tháº­t; khÃ´ng táº¯t tÃ­nh nÄƒng Ä‘á»ƒ vÆ°á»£t cá»•ng.


KhÃ´ng tÃ¡c tá»­ con, push/deploy, sá»­a háº¡ táº§ng ngoÃ i hoáº·c dá»¯ liá»‡u production. `npm ci` gá»‘c Ä‘Ã£ thá»­: EUSAGE vÃ¬ khÃ´ng cÃ³ package/lockfile gá»‘c; `npm ci --prefix server` vÃ  `npm ci --prefix tools/qa` Ä‘áº¡t, audit0. KhÃ´ng bá» test vÃ¬ thiáº¿u phá»¥ thuá»™c; xem `npm-*.log`.

## Báº£n dá»±ng vÃ  cáº¥u hÃ¬nh

- Base tÃ­ch há»£p G5: `a4e5f3c38df3f5744225e2a43bafc4fc26728e19`. Snapshot Ä‘áº§u: image `hp-ov6:local`, ID `sha256:aba18e04f9ea1f4482cf42a2062ca1d04a03641ffec1da61cce0b7a22a0d5f40`, build `ov6-a4e5f3c3`.
- Product cuá»‘i sau sá»­a ná»™i dung: `6dcf5a1c51037a1431a1f1c74a31812ef39f6028`; image `hp-ov6-final:local`, ID `sha256:3cd44610e7004400dbcab2ca23c14ded2a32fa84c3a9eafc721ff51a3683099b`, build `ov6-6dcf5a1c`. Commit QA/bÃ¡o cÃ¡o sau Ä‘Ã³ khÃ´ng Ä‘á»•i product.
- Hai site buildPages cÃ¹ng SHA cuá»‘i, 2650 files/site; `build-final/build-ov6-final.json`, `build-final.log`. Phocang cÃ³ `DEFAULT_SERVER=wss://play.phocang.app`, `NET_DEFAULT_ON=true`; haiphong3d solo/off. KhÃ´ng sá»­a dist tay; Pages tests kiá»ƒm hai site vÃ  xÃ¡c nháº­n mÃ¡y chá»§ láº¡.
- CÃ¡c lÆ°á»£t cuá»‘i báº­t `HP_VOICE_ENABLED=true`, `HP_VOICE_LOCAL_TEST=false`, mount credential Realtime sáºµn cÃ³ **read-only**. KhÃ´ng in/copy/commit khÃ³a; provider tháº­t khÃ´ng Ä‘Æ°á»£c gá»i trong fixture. XÃ¡c thá»±c file cÃ²n Ä‘Æ°á»£c kiá»ƒm trong container `network=none`.

## HÃ nh trÃ¬nh vÃ  báº±ng chá»©ng

| Má»¥c | Káº¿t quáº£ | Báº±ng chá»©ng vÃ  giá»›i háº¡n |
|---|---|---|
| Anonymous â†’ Google giá»¯ account | Äáº¡t fixture | `journey-certified/compose-result.json`; khÃ´ng suy thÃ nh OAuth/Turnstile live |
| 2 PC +2 touch tháº¥y nhau | Äáº¡t | `journey-certified/together-1.png` Ä‘áº¿n `together-4.png`, `browser.json` |
| ThiÃªn phÃº há»c/Ä‘á»•i Ã¡p ngay | Äáº¡t cáº£4 | `talents-final/talents.json`, `talent-learn-1.png` Ä‘áº¿n `talent-respec-4.png`: craft preview Ã¡p ngay, Ä‘á»•i trade bá» preview, phÃ­30000 Ä‘Ãºng1láº§n,0JS |
| TOUR PC Ä‘á»§7 Ä‘iá»ƒm/18 cáº£nh | Äáº¡t **20:52.042** | `pc/real-online-pc.json`, `real-postcard.png`, `tour-story.*.png`; snapshot Ä‘áº§u, TOUR code khÃ´ng Ä‘á»•i á»Ÿ product cuá»‘i |
| Máº¥t máº¡ng, refresh máº¥t pháº£n há»“i, reload/restart giá»¯ tiáº¿n Ä‘á»™ | Äáº¡t | `journey-certified/browser.json`:reconnected=true,reloadOnline=true,rotatedResponseDropped=true; midTourRestart story.3.1 reloaded=true; PG cuá»‘i18claimed/7stamps |

TiÃªu chÃ­ TOUR duy nháº¥t vá» thá»i lÆ°á»£ng lÃ  **â‰¤33 phÃºt vÃ  Ä‘á»§7Ä‘iá»ƒm**; khÃ´ng cÃ³ sÃ n27phÃºt vÃ  khÃ´ng Ä‘á»™n thá»i gian.

## Sá»­a gá»‘c vÃ  kiá»ƒm láº¡i


## Cá»•ng tá»± Ä‘á»™ng

| Bá»™ | Káº¿t quáº£ vÃ  log cuá»‘i |
|---|---|
| Server Ä‘áº§y Ä‘á»§ | **850pass/853**,3skip,0fail â€” `gates-final/server-final.log` |
| PostgreSQL17+D14 | **65/65**,0skip â€” `gates-final/pg.log` |
| Pages/wave7 | **83pass/84**,1skip,0fail â€” `gates-final/pages-wave7.log` |
| Client/root | **327/327** â€” `gates-final/client.log` |
| Client DOM | **9/9** â€” `gates-final/client-dom.log` |
| Client/server raw | **2/2** â€” `gates-final/client-raw.log` |
| Net đầy đủ | **466pass/467**,1skip,0fail — `gates-final/net-final-idle.log`, `net-final-idle-result.json`; chạy nguyên bộ sau workload kết thúc, roadprobe đạt |
| Talent | **143/143** â€” `gates-final/talent.log` |
| Shared grid/quant | **44/44** â€” `gates-final/shared-grid-quant.log` |
| i18n/content/assets/water/economy | exit0 cáº£5 â€” `gates-final/{i18n,content,assets,water,economy}.log` |
| Content63 authority, generic engine fixture | **2/2** vÃ  **14/14**, Ä‘á»“ng thá»i náº±m trong full server â€” `gates/content-production-after.log`, `gates-final/quest3-engine-fixed.log` |


## Äá»‘i chiáº¿u Ä‘Ãºng16 quyáº¿t Ä‘á»‹nh

Nguá»“n: `C:/Users/Admin/hp-world-work/phaseD/DEMO_DECISIONS.md`, DEMO16 vÃ  OV5; cáº­p nháº­t báº±ng evidence OV6, khÃ´ng láº¥y bÃ¡o cÃ¡o cÅ© lÃ m chá»©ng cá»© cháº¡y láº¡i má»›i.

| # | Quyáº¿t Ä‘á»‹nh | Káº¿t quáº£/pháº§n cÃ²n láº¡i |
|---|---|---|
|1|Tá»«16tuá»•i, khai nÄƒm sinh|Äáº¡t gate local; thá»­ nhÃ³m tuá»•i/Auth tháº­t lÃºc má»Ÿ|
|2|Link vÃ o/tá»± táº¡o account/khÃ´ng tráº§n account/queue/bot/noindex/Ä‘Ã³ng má»Ÿ Ä‘Äƒng kÃ½|Äáº¡t build/site vÃ  fixture; queue đạt: người101 được vào,101 account giữ qua restart; Auth/Turnstile/noindex/admin toggle tháº­t kiá»ƒm lÃºc má»Ÿ|
|3|PC vÃ  Ä‘iá»‡n thoáº¡i|Äáº¡t2PC/2touch vÃ  TOUR PC; touch cuá»‘i Ä‘ang chá»‘t. Thiáº¿u buá»•i owner trÃªn Ä‘iá»‡n thoáº¡i váº­t lÃ½/FPS|
|4|Hai tuáº§n24/7|Kiá»ƒm lÃºc má»Ÿ, theo dÃµi T0â†’T0+14ngÃ y; khÃ´ng dÃ¹ng test ngáº¯n chá»©ng minh14ngÃ y|
|7|Nhá»‹p kinh táº¿ Vá»«a|MÃ´ phá»ng Ä‘áº¡t160phÃºt,xe ngÃ y1/4/7/20; chÆ°a Ä‘o cohort tá»± kiáº¿m tiá»n2â€“3h vÃ  theo dÃµi21ngÃ y|
|8|Odds cÃ´ng khai,pityâ‰¤50,free/ngÃ y,trÃ¹ng Ä‘á»•i tiá»n|Äáº¡t local UI/authority/PG theo gate vÃ  DEMO16; reset/receipt tháº­t kiá»ƒm lÃºc má»Ÿ|
|11|Mic gáº§n/gá»i,16â€“17opt-in/18+default,Cloudflare/áº©nIP|Äáº¡t local policy/RTP/mount; SFU+TURN TLS443/hai máº¡ng/audio/IP tháº­t kiá»ƒm5phÃºt lÃºc má»Ÿ, khÃ´ng gÃ¢y NO-GO local|
|12|GÃ³p Ã½ áº£nh/vá»‹trÃ­/lá»—i,Zalo/Discord/survey|Gate local Ä‘áº¡t; URL cuá»‘i/feedbackáº£nhâ†’admin/storage tháº­t kiá»ƒm lÃºc má»Ÿ|
|14|Tá»± kiá»ƒm duyá»‡t+owner10phÃºt/ngÃ y|Safety/admin gate Ä‘áº¡t; cáº§n owner drill vÃ  lá»‹ch trá»±c|
|15|VI/EN,giá»ngNPCViá»‡t/phá»¥Ä‘á»Anh|i18n Ä‘áº¡t; **chÆ°a Ä‘áº¡t giá»ngNPCproduction/quyá»n phÃ¡t hÃ nh**|

|5|May nha/restart/backup ngoai may/alert/status|Restart local dat; backup/restore/alert/status that kiem luc mo|
|6|Du 4 cach tieu tien, chi tien game|Dat full-world Wallet/PG/replay; von fixture|
|9|Giu tien do sang ban chinh|Dat local account/quest/tem/ledger qua restart; migration va backup that kiem luc mo|
|10|Mo het ngay dau|Catalog 63 quest live va authority replay dat; chua replay moi nhanh bang UI|
|13|Analytics co dong y, khong giu chat/voice|Contract/security local dat; collector consent/revoke/purge that kiem luc mo|
|16|Moi gate + owner choi 1-2h PC/mobile|Local gates va TOUR dat; chua co bang chung owner playtest/gat dau|

- Giong NPC: manifest production:false; audio pilot/internal-pilot, human-audition-pending, quarantine; quyen phat hanh chua duyet, khong tu bat.
- Nghiem thu con thieu: toan bo UI hoat dong Hoi (cap 1-10, tru so, hoat dong, giao dau, mua, lich) va owner playtest 1-2h. Authority 63 quest khong thay the UI.

## Cháº·n cÃ²n láº¡i


## Checklist5phÃºt lÃºc má»Ÿ â€” háº¡ táº§ng tháº­t


- **0:00â€“1:00:** URLtráº§n HTTPS vÃ o online Ä‘Ãºng SHA/build; WSS/health/readiness/tunnel/status; canonical/noindex; `/admin`/`metrics` public404 vÃ  Originláº¡ bá»‹ cháº·n.
- **3:00â€“4:00:** Private storage upload/read/delete;feedbackáº£nh/vá»‹trÃ­â†’admin;Zalo/Discord/survey Ä‘ÃºngURL;VAPID/subscription/testnotification;analytics trÆ°á»›c/sau consent/revoke/purge,khÃ´ng giá»¯ chat/voice thÆ°á»ng xuyÃªn.

## Dá»n tÃ i nguyÃªn vÃ  bÃ n giao



- **1:00–2:00:** Anonymous+Turnstile thật, dưới16 bị chặn/16–17 và18+ đúng policy; Google callback giữ account/receipt; admin đóng/mở đăng ký vẫn cho người cũ vào.
- **2:00–3:00:** Hai thiết bị/hai mạng: thoại gần+gọi hai chiều/PTT/mute/block/reconnect; 16–17 opt-in/adult default; SFU+TURN TLS443, RTP/audio tăng, không lộ IP.
- **4:00–5:00:** Backup ngoài máy mã hóa có timestamp/hash, restore rehearsal; watchdog/status/probe/alert; CPU/RAM/pool/5xx/429; ghi T0/T0+14 ngày.

Đã xác nhận các compose-result cuối đều `status=PASS, cleaned=true`; không còn listener 10920–10949 và không còn container tên OV6/G5/OV5. `net-final-idle-result.json` exit0; runner đã dọn Chrome/Compose/GPU lock. `EVIDENCE_INDEX.json` ghi hash các báo cáo/bằng chứng bàn giao. Không push/deploy.

STATUS: NO-GO-ONLINE: giọng NPC production/quyền phát hành chưa đạt; chưa đủ nghiệm thu toàn bộ Hội/nội dung và owner playtest.


