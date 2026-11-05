# G20 — một ví và kho solo bền, 2026-11-05

Đã triển khai đủ kho localStorage, ví chung, migration chạy thử trước, bridge legacy và hai attach point trong allowlist. 34 test G20 đạt; full v2 có một lỗi G0 có sẵn (`contracts.test.mjs:35`, scanner đọc thư mục `story/` bằng readFileSync). Không chỉnh G0 để che lỗi. Vì acceptance 1 yêu cầu toàn v2 xanh, gói chưa được nghiệm thu GO.

Base trong hộp là root commit `29f70d05802d0436cab8902d0a6921f5809531c7`, local tag `base`; không có ref noibo/lịch sử cũ. `/work/base` là worktree so sánh, chỉ thêm symlink server/node_modules dùng đọc và tạm chép bốn test mới rồi xoá. Không install, truy cập mạng ngoài, chạy Chromium thủ công, sub-agent, push, deploy hoặc đổi dependency/asset. Bằng chứng ở `/work/evidence/g20/`.

## Contracts used

Đã đọc primer trước mọi việc, toàn bộ CONTRACTS (cả G0a2/Hooks G0b), ba báo cáo G0, mã/bảng/harness/registry và các excerpt owner đã cung cấp. Anchor dưới đây được kiểm lại trên base thực tế trước sửa:

| G0 export / dữ liệu | File:line | Dùng vào |
|---|---|---|
| SoloStore typedef; assertSoloStore | js/shared/v2/index.js:8; :9 | Kiểm store ở wallet và test kho |
| validateRuleTable(name,table) | js/shared/v2/index.js:70 | Cần kết quả đúng `true`; wallet throw invalid_economy_table, init trả mã lỗi trước mọi ghi |
| freezeData | js/shared/v2/econ.js:2 | Đóng băng bảng clone, receipt, plan/status và kết quả |
| ruleError | js/shared/v2/econ.js:9 | Tất cả refusal có cấu trúc |
| ledgerLimit | js/shared/v2/econ.js:68 | Giới hạn từng credit/debit công khai |
| startMoney / walletCap | content/v2/economy.json:32 / :33 | Tiền đầu, công thức owner và cap; không chép số vào thuật toán |
| ledger.defaultCredit / ledger.kinds | content/v2/economy.json:88 / :90 | Default qua ledgerLimit; direction, refund và receipt được bảo vệ |
| createMemorySoloStore | tests/v2/harness.mjs:11 | Oracle get/set/tx, clone, savepoint/rollback và synchronous_transaction_required |
| loadTables / seededRandom | tests/v2/harness.mjs:3 / :6 | Load bảng G0 và 500 bước kế toán xác định |
| createV2Registry / registerSolo / solo | js/v2/registry.js:11 / :23 / :29 | Đăng ký wallet adapter và kiểm typed error; lookup chia sẻ ví |
| init / getV2Enabled; hook boot | js/v2/registry.js:36 / :37; js/main.js:903 | Đọc để xác định phần I1; không sửa/wire |

G0 core contracts đều có. Read-side legacy quest tái hiện đúng unpack/checksum ở js/quest3_solo_tutorial.js:12–21, oracle createTutorialSolo:28; quan oracle là readSoloFunds trên nhánh không attach. Không gọi hàm ghi legacy quest trong runtime G20.

## Contract gaps

- Base không có `js/v2/solo/jobs4.js` hoặc shape G2 đã triển khai. Theo fallback của spec, pending drain nhận số nguyên an toàn không âm hoặc `{amount}`, reset về 0 hoặc giữ object metadata với amount=0. Cả hai shape và pile lớn hơn defaultCredit đã kiểm.
- G0b hook main chỉ init registry/phone/CAPS, không có hook khởi động solo feature hay loader economy dùng được mà không sửa G0. Theo spec không wire; init tự fetch economy bằng URL tương đối khi không inject bảng; tests chỉ mock fetch, không mạng. Lời gọi I1 ở dưới.
- Validator có thật nên không dùng fallback bỏ validation. Không thiếu contract lõi, không sửa bất kỳ G0 file nào.

## Storage, wallet và tính nguyên tử

Kho `hp3d.v2.solo.v1` là một JSON document `{v:1,data:{}}`. get/outer tx đọc lại raw để nhận cập nhật tab khác; chỉ parse raw mới. Deep copy JSON, nested savepoint, rollback trên throw/thenable; chỉ outer tx ghi một lần nếu đổi. Bị chặn/quota chuyển sang bộ nhớ với dữ liệu hiện tại; document hỏng giữ `.bak` một lần. Không side effect khi import.

Ví ở `v2.wallet`; metadata bridge `v2.legacy`; migration receipt `v2.migrations.<id>`. Giao dịch tiền, receipt, lastSeen/counter, pending reset và retirement cùng một tx. Credit dư cap không mất, debit tạo chỗ thì tự settle pending. Chỉ hàm nội bộ WeakMap cho phép solo_merge/legacy_fold/solo_pending; public từ chối. Refund cần ref string là key hợp lệ của front_buy debit, đúng amount, một lần. Ref thiếu/số không thể đụng receipt key tên undefined/7.

Bridge không ghi quest/life, chỉ fold phần tăng và lưu ignoredDecrease khi giảm/reset. Quan mirror giữ mọi trường khác, fold theo delta/seq, clamp khi thiếu ví; receipt và quanSeq ngăn double fold khi mirror write bị mất. Watermark còn ngăn replay seq cũ sau FIFO eviction. Init chỉ attach khi merge đã persist và kho còn persistent; memory wallet vẫn dùng được cho adapter v2, legacy không attach khi quota ngay lúc merge. Khi kho mất persistence giữa phiên, logic bridge tiếp tục; reload chỉ rollback về ví persist cuối, không nhân đôi fold.

## Công thức và số lần ghi

Công thức dùng `tables.economy.startMoney + Σ(legacy.value − LEGACY_WALLETS[source].default)`, không âm; cap/pending theo bảng. Ba số trừ là mặc định legacy được test regex vào đúng biểu thức định nghĩa, không ghim line number. `measurements.json` và test formula grid lưu đầu vào/from đầy đủ:

| Ca | Balance | Pending | setItem: dry / apply / lần hai |
|---|---:|---:|---:|
| fresh | 150000 | 0 | 0 / 2 / 0 |
| owner_example | 340000 | 0 | 0 / 2 / 0 |
| all_low | 0 | 0 | 0 / 2 / 0 |
| interior_fallback | 90000 | 0 | 0 / 2 / 0 |
| corrupt_quest | 90000 | 0 | 0 / 2 / 0 |
| invalid_quan | 150000 | 0 | 0 / 2 / 0 |
| above_cap | 2000000000 | 1 | 0 / 2 / 0 |

Owner example: quest=400000, quan=90000, life=100000 → 340000. Fresh/absent dùng mặc định; interior_fallback lấy 90000 từ interior; corrupt_quest dùng mặc định quest; invalid_quan=-1 dùng mặc định quan; above_cap giữ thừa 1. Apply bình thường: một store document + một quan mirror. Quan absent chỉ được tạo `{balance,v2w}`. Dry run rollback toàn plan/extra steps, 0 setItem; lần hai/boot sau 0 ghi, document deep-equal. Quota khi ghi merge: persisted=false, 0 legacy writes; boot mới gộp đúng một lần từ legacy chưa đổi. Mất/hỏng doc (có backup) phục hồi từ quan riêng, receipt recovered=true, không cộng quest/life lại. Legacy không bị xoá; progress/economy/home không bị đọc để lấy tiền.

60 lượt HUD `readSoloFunds` không đổi: **0 setItem, 0 parse document mới** (measurements.json). Đây là kiểm chức năng/cadence, không kết luận hiệu năng GPU.

## Tests và red baseline

Bốn tệp cuối được chép tạm vào base, chạy node --test từng tệp, xoá ngay; tất cả exit 1 vì thiếu module. `base_initial_*.txt` có probe trước code, `base_final_*.txt` có các tệp kiểm cuối:

```text
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/v2/solo/store.js' imported from /work/base/tests/v2/g20_store.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/v2/solo/wallet.js' imported from /work/base/tests/v2/g20_wallet.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/v2/solo/migrate.js' imported from /work/base/tests/v2/g20_migrate.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/v2/solo/index.js' imported from /work/base/tests/v2/g20_legacy.test.mjs
```

`node --test tests/v2/g20_*.test.mjs`: **34/34 đạt**, không skip. Bao gồm oracle harness và legacy, JSON unsafe/quota/corruption, randomized accounting 500 bước, limits/refund/retry, protected FIFO, cap/pending, dry run/second run, recovery, extra steps, legacy writer patterns, retirement, life drink/replay, fold crash, memory fallback/reload, jobs4 drain, import hostile globals và golden flag-off.

`node --test tests/v2/*.test.mjs`: base **113 tests /112 đạt /1 lỗi**, final **147 /146 đạt /1 lỗi**, không skip/TODO; lỗi cùng tên `shared modules stay pure, frozen exports and no live imports`, `tests/v2/contracts.test.mjs:35`, `EISDIR` ở :37. Đây là scanner G0 không đệ quy khi gặp story/, đã có trong G18a/primer. G0 tests giữ nguyên. Gate acceptance 1 vì vậy **chưa đạt**, không gọi toàn v2 là xanh.

Lệnh acceptance 2 (chạy cuối, sau append KNOWLEDGE):

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/interior_fixes.test.mjs tests/net/interior_lifecycle.test.mjs tests/hud_pc.test.mjs tests/life_rules.test.mjs tests/j13a_store.test.mjs tests/j13a_xq_adapter.test.mjs tests/act_style_a.test.mjs tests/solo_public.test.mjs
```

Lượt cuối: 65 tests, 65 đạt, 0 lỗi; exit 0. Khớp base 65/65.

Client suite acceptance 3 bắt đầu sau commit attach `631562f`, dùng đúng lệnh:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs > /work/evidence/g20/tests_final.txt 2>&1
```

Lượt client hoàn tất: **1983 tests / 1877 đạt / 2 lỗi / 103 skip / 1 TODO**, exit 1. Mỗi tệp lỗi được chạy lại riêng trên base với cùng preload/concurrency; A16a cũng được chạy riêng để xác nhận TODO kế thừa (không tính vào 2 lỗi). client_comparison.json so khớp từng tên lỗi và TODO.

| Tệp | Lỗi final | Lỗi base | Phân loại |
|---|---:|---:|---|
| tests/a16a_facade.test.mjs | 0 | 0 | Inherited TODO (1) |
| tests/e10_hermetic_census.test.mjs | 1 | 1 | Inherited |
| tests/e15_vehicle_lamps.test.mjs | 1 | 1 | Inherited |

E10: census bắt box default path của tests/gfx_street_data.test.mjs trên cả hai cây. E15: pin shader interface lệch các uniform dispersion/retroreflectivity đã có trên base. A16a: TODO budget texture 22 MiB đã có sẵn; giữ riêng khỏi số lỗi. **0 tên lỗi mới**; mọi tên final lỗi xuất hiện trên base. Không timeout/watchdog/force-exit cho lượt client hoàn tất và các base rerun.

Raw tests_final.txt, tests_final.exit và base_client_*.txt giữ nguyên; không nới assertion hoặc sửa existing tests. Lượt cuối hoàn tất trước khi chạy nhóm hồi quy acceptance 2.


Lượt nohup đầu mất launcher trước summary/exit capture; không còn tiến trình test, log giữ ở tests_first_incomplete.txt và không dùng như lượt hoàn tất. Lượt kế tiếp dùng exec session giữ tiến trình. Một lệnh `timeout 2400 ... while ... sleep 30` chờ exit file, không polling ngắn. Không chạy server suite vì không sửa server. Không Chromium/perf.

## Flag-off golden và import/diff proof

`golden_capture.mjs` chạy script life join/drink/replay + shop GET/buy/equip/rebuy + readSoloFunds trên `/work/base` trước mọi sửa runtime. Toàn bộ chuỗi storage thu được được dán nguyên thành literal GOLDEN trong g20_legacy.test.mjs, không đọc evidence lúc test. Golden đạt: life balance 97000; quan 300000; economy items/equipped; interior cũ nguyên byte; không có key v2 khi không attach. Attach null được gọi sau mỗi case.

Hai grep acceptance 4 có stdout **rỗng (0 byte), trùng nhau**:

```sh
git -C /work/base grep -n "v2/solo" -- js ':!js/v2/solo'
git grep -n "v2/solo" -- js ':!js/v2/solo'
```

`git diff base -- js/life_solo.js js/interior/solo-shop.js` (không thêm import; chỉ attach-gated):

```diff
diff --git a/js/interior/solo-shop.js b/js/interior/solo-shop.js
index 80b24f0..1a80796 100644
--- a/js/interior/solo-shop.js
+++ b/js/interior/solo-shop.js
@@ -1,8 +1,10 @@
 import {CLOTHES} from '../shared/economy.js';
 import {FURNITURE} from '../shared/home.js';
 const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))||fallback;}catch{return fallback;}};
+let soloFundsBridge=null;
+export function attachSoloFunds(bridge){soloFundsBridge=bridge;}
 // QUAN is the sole solo balance. Import the old interior balance once, never mint a second grant.
-export function readSoloFunds(){const q=read('hp3d.quan.solo.v1',{});q.balance??=read('hp3d.interior.solo.v1',{}).balance??150000;return q;}
+export function readSoloFunds(){if(soloFundsBridge)return soloFundsBridge.readFunds();const q=read('hp3d.quan.solo.v1',{});q.balance??=read('hp3d.interior.solo.v1',{}).balance??150000;return q;}
 export function createSoloShop(){
  const key='hp3d.economy.solo.v1';
  return {economyAccountId:()=> 'solo',async economy(method,body){
diff --git a/js/life_solo.js b/js/life_solo.js
index 9a1c808..2d0f834 100644
--- a/js/life_solo.js
+++ b/js/life_solo.js
@@ -1,6 +1,8 @@
 import { newGame,play,chooseMove,expire } from './shared/xiangqi.js';
 import { DRINKS,LAP_POINTS,near,morning,beatScore } from './shared/life.js';
 // Public solo never imports network code. Its wallet and awards stay on this device.
+let soloLifeWallet=null;
+export function attachSoloLifeWallet(wallet){soloLifeWallet=wallet;}
 export function createSoloLife({storage,now=Date.now,hour,position}) {
   let state;try{state=JSON.parse(storage.getItem('hp3d.life.solo.v1'));}catch{}
   if(!state||state.version!==1)state={version:1,balance:100000,rooms:{},progress:{},awards:{},receipts:{}};
@@ -21,7 +23,9 @@ export function createSoloLife({storage,now=Date.now,hour,position}) {
       try{storage.setItem('hp3d.life.solo.v1',JSON.stringify(state));}catch{}return true;
     },
     async command(b,point){
+    const wallet=soloLifeWallet;
     if(!near(position(),point,b.action==='walk'?1800:8))return {ok:false,error:'come_closer'};
+    if(wallet&&state.receipts[b.requestId])return {...structuredClone(state.receipts[b.requestId]),balance:wallet.balance()};
     if(state.receipts[b.requestId])return state.receipts[b.requestId];
     const t=now(),p=state.progress,r=state.rooms[point.id]||={joined:false,game:null,hits:0};
     try{
@@ -31,7 +35,9 @@ export function createSoloLife({storage,now=Date.now,hour,position}) {
       }else if(b.action==='leave')r.joined=false;
       else if(b.action==='drink'){
         if(!r.joined)throw Error('join_first');const d=DRINKS.find(d=>d.id===b.item);if(!d)throw Error('bad_drink');
-        if(state.balance<d.price)throw Error('insufficient_funds');state.balance-=d.price;p.drink={item:d.id,balance:state.balance,at:t};award('cafe_regular');
+        if(wallet){if(!wallet.debit('life:'+b.requestId,d.price,'solo_life').ok)throw Error('insufficient_funds');}
+        else{if(state.balance<d.price)throw Error('insufficient_funds');state.balance-=d.price;}
+        p.drink={item:d.id,balance:wallet?wallet.balance():state.balance,at:t};award('cafe_regular');
       }else if(b.action==='move'){
         if(!r.joined||!r.game||r.game.turn!=='red'||r.game.winner)throw Error('join_first');r.game=play(r.game,b.from,b.to,t);
         if(!r.game.winner){const m=chooseMove(r.game,r.level);if(m)r.game=play(r.game,...m,t);}
@@ -50,7 +56,7 @@ export function createSoloLife({storage,now=Date.now,hour,position}) {
       }
       if(r.game){r.game=expire(r.game,t);if(r.game.winner&&!r.rewarded){if(r.game.winner==='red')award('garden_chess');r.rewarded=true;}}
       if(r.flight){if(r.flight.to===1&&t>=r.flight.at+1600&&t<r.flight.at+3000){r.flight={at:r.flight.at+1600,from:1,to:0};r.hits++;}if(t>r.flight.at+1900){r.flight={at:t,from:1,to:0};r.hits=0;r.rallyAwarded=0;}const milestones=Math.floor(r.hits/10);if(milestones>(r.rallyAwarded||0)){award('shuttle_ten');r.rallyAwarded=milestones;}}
-      const result={ok:true,serverAt:t,hour:hour(),point:point.id,players:r.joined?1:0,you:r.joined?0:-1,seat:0,game:r.game,flight:r.flight,hits:r.hits,progress:p,balance:state.balance,achievements:Object.entries(state.awards).map(([achievement,value])=>({achievement,value}))};
+      const result={ok:true,serverAt:t,hour:hour(),point:point.id,players:r.joined?1:0,you:r.joined?0:-1,seat:0,game:r.game,flight:r.flight,hits:r.hits,progress:p,balance:wallet?wallet.balance():state.balance,achievements:Object.entries(state.awards).map(([achievement,value])=>({achievement,value}))};
       if(b.action!=='poll'){state.receipts[b.requestId]=structuredClone(result);const keys=Object.keys(state.receipts);if(keys.length>100)delete state.receipts[keys[0]];}
       try{storage.setItem('hp3d.life.solo.v1',JSON.stringify(state));}catch{}
       return structuredClone(result);
```

Board host API v1 nguyên byte (hash trong preservation.json); createSoloShop nguyên body; không đụng Activities, fishing/kite hay life2. KNOWLEDGE giữ nguyên toàn prefix và chỉ thêm một section G20 ở cuối.

## Disagreements / interpretations

- GDD viết leading 150000 cố định; spec yêu cầu tiền đầu từ G0. Dùng economy.startMoney, chỉ ba mặc định legacy là literal trong LEGACY_WALLETS. Test bảng startMoney×2 đổi kết quả đúng tương ứng.
- BUILD_PLAN liệt kê hp3d.economy.solo.v1/progress.v1 và “etc.” trong migration. Các key đó không có tiền; theo task chỉ đọc ba ví và interior fallback. Economy/home không gộp tiền; progress không đọc/ghi, Sổ thuộc G16, home import thuộc G7.
- GDD nói một ví; life2 hobby coins là số dư thứ tư ngoài công thức và bị cấm sửa, giữ riêng theo task chờ owner.
- G0b báo cáo ledger vẫn cho legacy credit nhỏ dưới tên các debit kinds. G20 yêu cầu direction chặt theo economy.ledger.kinds; ví solo trả wrong_direction. G0b server cũng kiểm body khi replay; G20 yêu cầu replay theo key bất kể amount/kind mới. Theo contract G20, không chỉnh server.
- Idempotency của ordinary operations dùng receipt còn giữ trong FIFO 1000 như retention rule cụ thể; purchase/refund/merge không bị loại. Internal kinds luôn bị public từ chối, kể cả khi key đã có.
- Công thức cộng nhiều safe integer có thể vượt miền số nguyên JSON an toàn. Tính bằng BigInt, lưu pending quá lớn dưới dạng chuỗi thập phân chính xác; balance luôn safe integer trong cap. Không bỏ tiền hoặc làm tròn tổng.
- Core missing-contract stop rule không kích hoạt. Lỗi purity G0 có sẵn chặn gate toàn v2; không được sửa test/contracts hay thư mục G0 trong allowlist này. Không coi lỗi đó là test G20 đạt toàn bộ.

## Owner question

`hp3d.life2.solo.v1` dùng hobby **coins mặc định 40000** (js/life2.js:15–16), hiện như một ví riêng ngoài GDD §16. Đã giữ nguyên, chờ chủ dự án quyết định có gộp hay không; không sửa fishing/kite.

## Left for I1

G0b không có solo-feature bootstrap cho phép G20 nối mà không sửa G0. I1 thêm đúng lời gọi dưới đây **trong nhánh v2 đã bật và sau khi caller xác nhận solo**, ở callback main có `m` và gameCtx. `m.init(gameCtx)` trả registry đúng contract; không chạy lời gọi này ở online/flag-off:

```js
await (await import('./v2/solo/index.js')).initSolo({registry: m.init(gameCtx)});
```

Host giữ instance trả về để truyền bridge cho G18 khi cần retire. Không wire/import initSolo ngoài thư mục mới trong gói này.

## Left for later

- G18 chuyển quest sang wallet.credit và gọi bridge.retire('quest') trong cùng thay đổi; có thể gom bằng adapter.store.tx để retirement/credit cùng commit. Không giữ thêm quest credit writer song song.
- G16 nhập Sổ từ hp3d.progress.v1 (chỉ “đã thấy” khi online theo Q7), không chuyển tiền/đồ solo → online.
- G2/G7/G8/G9/G10 dùng registry.solo('wallet') thay ví riêng, kể cả accounts[].wallet của createOwnershipState. G2 thay pending fallback khi có wallet; G20 drain số dư chờ hiện có.
- Trước v2 public: js/solo_content.js phải liệt kê hp3d.v2.solo.v1 và hp3d.v2.solo.v1.bak; tools/pages_manifest.json phải chứa content/v2/economy.json. Hai file ngoài allowlist, chưa sửa.
- Flag on → off → on: life drinks làm khi flag off không được trừ vào unified wallet; legacy decrease chỉ được ghi ignoredDecrease. Ghi nhận theo task, không tự đổi chính sách.
- Chủ sở hữu G0 sửa scanner purity để duyệt thư mục con, rồi chạy lại toàn bộ v2 gate. Không xin/dừng chờ duyệt trong hộp.

## Scope audit và commits

`git diff --name-status base` (chỉ các path được phép):

```text
M	KNOWLEDGE.md
A	docs/G20_REPORT.md
A	docs/v2/SOLO.md
M	js/interior/solo-shop.js
M	js/life_solo.js
A	js/v2/solo/index.js
A	js/v2/solo/migrate.js
A	js/v2/solo/store.js
A	js/v2/solo/wallet.js
A	tests/v2/g20_legacy.test.mjs
A	tests/v2/g20_migrate.test.mjs
A	tests/v2/g20_store.test.mjs
A	tests/v2/g20_wallet.test.mjs
```

Không sửa G0, main/life/life2/quest3/phone/UI/server/content, existing tests, manifest, dependency hay generated file. KNOWLEDGE append-only; git diff --check đạt. Các commit đã tạo (mọi commit có trailer gpt-6-astra; không squash/amend/rewrite):

| Commit | Nội dung |
|---|---|
| 34410a1 | Store và oracle transaction tests |
| cbd1c15 | Wallet và kiểm ledger/refund/pending |
| c0a3529 | Merge/migration, dry run/recovery và tests |
| 631562f | Bridge, init, hai attach point và legacy/golden tests |
| efe5b28 | Guard kiểu refund ref, assertions; SOLO/KNOWLEDGE và báo cáo checkpoint |

Commit cuối cập nhật báo cáo nghiệm thu và các kết quả suite; không đổi runtime sau bản guard đã kiểm.

STATUS: NO-GO: inherited G0 purity scanner EISDIR blocks the required all-v2 pass
