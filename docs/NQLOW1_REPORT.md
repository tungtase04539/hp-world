# NQLOW1 - Sua bon loi LOW cua goi phat hanh

Base ghim: `ad62ae94255d295e187ccbab5164aedc54665a65` (LIVE HOTFIX LINE). Nhanh: `mac/NQLOW1`.
Commits san pham: `8bba0150a39d25590d52dfc0d1159c8ade0875c1` va `555da63e3` (guard dialog dong); bo sung hoi quy cuon/ban phim: `d431c91cf`.
SHA HEAD dong goi cuoi cung va doi chieu bytes nam trong `E/final_head.json`, `E/dist_after/version.json`.
Bao cao nay giong ban `E/NQLOW1_REPORT.md` va `/Users/macstudio/hp-world-work/jobs-out/NQLOW1/NQLOW1_REPORT.md`.

## Ket qua

Da hoan tat L1, L2, L3, L4. Khong co muc NOT DONE. GO chi danh gia bon hang muc NQLOW1; khong thay ket luan nghiem thu font cua job FONT2/NQVERIFY4.

| Muc | Truoc tren dist base | Sau sua |
| --- | --- | --- |
| L1 kits | `on=false`, `plan/catalogue source SHA mismatch` | Goi nguyen van `prepareKits({search:'?gfx2=kits',headless:true})` cho `on=true`; du lieu bi sua van bi tu choi |
| L2 bang tri an | Nut sticky de len control khi cuon dien thoai ngang | Nut trong luong form; header ngoai vung cuon; giao nhau bang 0; cuon toi nut duoc khi viewport thu nho |
| L3 HUD | Dem hoa van hien khi mo phone/map; lich le de khung ket qua trong | Hoa, controls va duty an theo trang thai phone/modal; drum dang ky `aria-modal=true` |
| L4 life2 | WELCOME chua READY: HTTP 403; lan poll sau tra 200 | Doi phien live da bat dau va keyframe dau; 10/10 Safari join khong co life2 403, 0 page errors |

Khong push/deploy/release, khong Docker, khong sua server, khong dung child agent. Cac API va browser chi ket noi loopback. Khong sua `js/main.js`, school/font, LM, caption, E-prompt, board sync hay content. `js/main.js` van 1798 dong; `js/net/net.js` van 2292 dong. `css/nq.css` va `KNOWLEDGE.md` giu nguyen toan bo prefix bytes cua base, chi append. Xem `E/scope_check.json`.

## L1 - Toan ven catalogue khong phu thuoc minification

`js/gfx/kits/runtime.js:12` chuan hoa de quy key object, giu thu tu array va gia tri; SHA-256 cua plan da parse phai khop `cards.sources.planData`. Khong bo qua kiem tra RB, kit, material, type rules, variant, paint hay count. Che do headless cho phep khong truyen D nhu yeu cau; che do render van bat buoc count cua D khop plan.

`tools/gfx/bake_kit_cards.mjs:56` tao digest cung ham canonical. `js/gfx/kits/cards_data.js` chi them metadata `sources.planData`; khong rebake texture, geometry, layer hay allocation. `sources.plan` cu van luu provenance cua lan bake.

- Digest semantic: `80ea540cc66f53f810c9d1fa11d028102dba3ff38e0c1fea663dc2b2a60ff6b0`.
- SHA source catalogue truoc: `24f4b3a75662ae972dee57ced1ff3d109c5732001e3aaad529bad3a04329c1aa`.
- SHA plan source `a7ed51270058d1d3427bd6824cc8829aac0266dfe23889f648309e483106c243`, plan minified `a92dcab07bf5997930b584f864231d41e999738a308bec7df48947d34b9d6043`: khac bytes nhung cung du lieu.
- Default khong co flag van OFF, khong fetch catalogue, `kitsSkip(0)=false`. Hoi quy semantic tamper tu choi plan bi doi `count`; key object doi thu tu duoc chap nhan, array doi thu tu thi digest doi.

Bang kiem cung lop loi tren `js/` duoc luu trong `E/hash_audit.txt`, `E/integrity_candidates.txt`, `E/integrity_text_hunt.txt`:

| Instance | Dau vao / ket luan tren goi |
| --- | --- |
| `js/gfx/kits/runtime.js:35` | Loi SHA source JS da sua. 36 JSON ma runtime kiem tra van nguyen bytes source/dist; `E/packaged_json_integrity.json` |
| `js/lm/idle_build.js:54`, `js/lm/idle_build.js:429`, `js/lm/idle_build.js:468` | Hash JS/dependency dang duoc phuc vu de tao cache key/signature; khong so voi pin source truoc build, nen minification chi doi cache identity |
| `js/gfx/lm/index.js:10` | Hash JSON cua catalogue da parse de tao cache key, khong doi chieu bytes JS |
| `js/gfx/street_qa/plans.js:465` | Kiem bytes JS/JSON theo manifest QA duoc truyen ro rang; chi chay voi `qaAllowed()` va `streetplans` tai `js/gfx/street/index.js:168`. Dist khong ship manifest QA nay. Manifest tao cho source khac goi se bi tu choi dung chu dich; khong co duong phat hanh hong duoc xac nhan |
| `js/gfx/street_qa/plans.js:470`, `js/gfx/street_qa/plans.js:474` | Hash/length gzip va plan JSON da giai nen cua artifact QA; artifact khong qua release JS/CSS minifier |
| `js/v2/shop_geometry_data.js:14` | Kiem metadata provenance da parse, khong hash lai van ban module da nen |
| `js/gfx/kits/ao_geometry.js:25` | Hash du lieu geometry canonical, khong hash source JS |
| `js/audio_files.js:120` | Hash/length binary audio, khong la van ban bi minify |
| `js/npc5/assets.js:13`, consumers `js/npcm/registry.js:143`, `js/npcm/variants.js:155`, `js/npc80/npcm_bridge.js:352` | Binary model/texture, payload va size budget; khong la JS/CSS/HTML text |
| `js/net/registration.js:33` | Proof-of-work nonce, khong la shipped text |
| `js/v2/solo/so.js:141`, `js/v2/solo/npc_gift.js:165`, `js/v2/solo/kite_feats.js:26`, `js/v2/so_import.js:44` | Hash du lieu nguoi choi/domain da serialize, khong la source module |
| `js/gfx/light/lightgrid.js:279`, `js/cellfacade.js:51` | Hash trang thai den/seed runtime, khong la file text |
| `js/assets.js`, `js/cityx_worker.js`, `js/horizon_worker.js`, `js/v2/integration/ports.js` | Kich thuoc stream/binary/budget, khong so byte count van ban da nen voi pin source |

Khong tim thay loi thu hai tren duong shipped text can sua. Khong sua build guard hay tap tin ngoai WRITE_SET de ne ket qua.

## L2 - Form tren dien thoai va visualViewport

`js/nq/board/ui.js:43` dang ky resize/scroll cua visualViewport, cap nhat chieu cao/offset va go listener khi dong. Block `NQLOW1` cuoi `css/nq.css:148` chi ap dung compact board: panel flex, header ngoai body cuon, submit `position:static`. Padding safe-area cu van duoc giu. Desktop 1366x768 van dung sticky cu.

Do giao nhau submit/control (CSS px vuong; max cua cac moc cuon duoc ghi trong JSON):

| Viewport | Safari base | Chrome base | Safari sau | Chrome sau |
| --- | ---: | ---: | ---: | ---: |
| 932x430 | 2984.25 | 3762.75 | 0 | 0 |
| 844x390 | 2205.75 | 5060.25 | 0 | 0 |
| 667x375 | 9928 | 26444 | 0 | 0 |
| 430x932 | 0 | 0 | 0 | 0 |

Ngoai cac moc chup, sweep tung pixel scroll integer bao phu toan bo khoang cuon, ca form mau va form tu viet khi viewport thu nho: 0 collision sau sua. Tai scrollTop=0, Safari 932x430 tai hien rieng `Nguoi nhan` 129.75x12=1557; do khac voi NQVERIFY4 o cac control con lai duoc giu nguyen, khong chep so lieu cu.

Ca ban phim focus textarea, doi visualViewport.height thanh 55% innerHeight va offsetTop=12, cho su kien focus/resize on dinh roi cuon nhu nguoi dung. Nut gui nam trong viewport va hit-test trung nut o ca 4 kich thuoc, hai engine. Mot pilot Safari do ngay sau focus gap cuon focus den muon, ket qua `reachable=false` tai 932x430; pilot duoc giu tai `E/after_safari/layouts.json`. Do lai sau khi focus on dinh va cuon thuc te deu dat; khong doi CSS de che ket qua.

Day la mo phong visualViewport tren Safari Mac that, khong phai chung nhan ban phim phan cung/thiet bi iOS that. Anh HTML ghi ro gioi han nay.

## L3 - HUD nhuong phone va dialog

`js/nq/world/drum_ui.js:17` dang ky `aria-modal=true` trong ca menu, playing va result. Guard modal co san cua controls nhan duoc drum, va block CSS moi an vase/controls/duty ngay ca truoc tick ke tiep. Close dialog khoi phuc HUD; dong phone khoi phuc dem hoa.

Vong city that phat hien `#placeCard` la native dialog co `aria-modal=true` nhung khong open; selector pilot coi no la blocking va an hoa thuong truc. Commit `555da63e3` loai dialog dong va cac modal nam trong ancestor hidden/dialog dong. Hoi quy nay do tren `8bba0150a` o ca hai mode, xanh tren ban cuoi; city kiem ca `idle.flowerVisible=true` va `restored.flowerVisible=true`, khong chi kiem an khi map mo. Pilot duoc giu trong `E/release_early_safari/`.

Tai 932x430, giao lich/drum base la 116x44.375; sau la 0x0. Tai 844x390 va 667x375, base lan luot 160x44.375 va 248.5x44.375; sau 0x0. Portrait base da khong giao theo chieu doc; sau controls an theo modal. Dem hoa base hien tren phone/map, sau visibility hidden. Cac ca deu 0 page errors.

Audit `E/campus_overlay_audit.txt`: them ca `[data-nq-duty]` z-index 1300 va tat ca vase effects (`yard`, notice/thanks/caption, flower flying, confetti) vao cung quy tac. Yard action da co modal guard; reader, teacher, role, timeline, classroom, wall, keepsake va classphoto co vong doi dialog rieng. Caption/E-prompt thuoc NQTAIL1 khong sua. Rule caption NQV3M cu giu nguyen byte. Khong sua `js/nq/glue/view.js` hay `js/nq/vase/overlay.js` de giam xung dot sibling.

## L4 - Nguyen nhan that cua 403 dau tien

Local server production mode, PGlite memory, fixture moi: account `active`, age `18+`, entity va connection deu ton tai. Sau WELCOME nhung truoc READY, `session.state=welcomed`; `quest3Authority.context()` tai `server/src/game/gateway.js:98` tra null, guard `server/src/api/life2.js:25` tra 403 `not_eligible`. Sau READY va SNAPSHOT dau, state thanh `active`, `canPlay=true`, GET tra 200. Bang do: `E/life2_cause.json`; khong luu token/response credential.

Sua duy nhat call site `js/net/net.js:1873`: can online/live, started, readySent va `freshSession=false`. `freshSession` duoc xoa o keyframe dau, sau READY; phien resumed active tiep tuc duoc phep. Sau await token, kiem lai connEpoch/live/freshSession/account de khong gui request cua ket noi cu. Khong retry POST, khong doi guard server, khong them console.error. Consumer refresh/poll bo qua ket qua chua san sang ma khong hien loi; poll 3500 ms hien co se lay state khi ready.

Dist base Safari: life2 403 tai 11.350 s, 200 tai 14.853 s. Dist base Chrome: 403 tai 10.901 s, 200 tai 14.400 s. Fixture co chu dong giu man chon nhan vat 4.2 s sau WELCOME de mo rong cua so race. Sau sua, 10 Safari join doc lap deu chi co life2 200, deu render thanh pho va 0 page errors; log cuoi `E/release_safari/boots.json`. Chrome cung dat. Mot so endpoint khac (`quan`, `clubs`, `shuttle`) van tra 403 trong cua so vao game nhu base; khong goi day la HTTP-clean toan ung dung va khong sua ngoai scope.

## Dong goi va bang chung browser

Lenh build chi dry-run:

```sh
HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false timeout 1200 node tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run --out E/dist_after
```

Dist base `E/dist` va dist HEAD `E/dist_after`: 4605 file, 1368.9 MiB. `/usr/bin/false whoami` khong dang nhap; dry-run van build va ket thuc ma 2, khong deploy. `E/build_before.log`, `E/build_final.log`, `E/final_head.json` giu receipt. Host chi doc dist, khong fallback source. JS cua ban HEAD cuoi giu nguyen so voi ban dau 8bba0150a; CSS co them guard dialog dong va duoc chay lai du phep do. Capture cuoi bat buoc version.sha khop HEAD truoc khi mo browser.

Chrome dung ANGLE Metal; Safari la `/usr/bin/safaridriver` va WebKit he thong, renderer `Apple GPU`. Moi lan deu qua `node tools/qa/gpulock.mjs run --timeout-sec 1700 -- node E/proof.mjs ...`, ngoai co timeout 1800 s. GPU queue timeout o cac pilot duoc giu trong log; khong xoa lock hay signal process khac.

Safari iOS-like override maxTouchPoints=5, DPR=3. Viewport iframe cung origin co kich thuoc chinh xac. Observer chi ghi page errors/unhandled rejection va API pathname/status/time, duoc them luc serve; khong sua bytes dist. Local server production co identity path rieng khong ton tai, secret fixture sinh moi trong bo nho; external HTTP/WS bi chan. Viec den san/lop dung QA teleport va cap nhat pose entity fixture tuong ung; tuong tac mo board/map/drum dung handler that. Anh layout rieng dung chinh module/CSS/content trong dist. Khong coi day la tour di bo thu cong.

- Truoc: `E/before_complete_chrome/`, `E/before_complete_safari/` (city, actual campus, 4 viewport, kits, errors).
- Sau tren HEAD dong goi cuoi: `E/release_chrome/`, `E/release_safari/` (city, actual campus, 4 viewport, sweep/keyboard, kits, errors).
- Gallery co chu thich tieng Viet: `E/owner/index.html`. Anh Safari crop chi bo vung trang ngoai iframe; anh raw duoc giu.
- Tong hop may doc: `E/acceptance.json`. Tat ca page errors bang 0 trong cac ca duoc chap nhan.

## Hoi quy

13 ca moi / 4 file, **13/13 xanh o moi mode** (plain va `--import ./tests/net/register.mjs`), tong 26/26. Doi chung base co 8 ca do o moi mode: kits 3, layout 2 (L2/L3), life2 2, provenance 1. Cac ca default/desktop/denial giu xanh tren base.

`tests/nqlow1_kits.test.mjs`, `tests/nqlow1_layout.test.mjs`, `tests/nqlow1_life2.test.mjs` tu register ngay statement dau va import module dong. `tests/nqlow1_card_provenance.test.mjs` chi dung Node built-ins. `NQLOW1_BASE=<base>` nap byte dung commit bang git show; provenance va cac hoi quy cu dung hook `E/base_overlay.mjs`/`E/base_files.json` de thay dung bytes base ma khong doi checkout. Nhung input khong doi duoc dung chung.

Receipt: `E/new_tests.json`, `E/layout_final_results.json`, `E/layout_guard_prior_results.json`, `E/rechecks.json`, `E/provenance_base_results.json`. Check cu phap ESM tung file JS/MJS thay doi bang `node --input-type=module --check < file`; `git diff --check` dat. Repo hygiene plain/preload xanh.

Da chay tung file test tham chieu truc tiep cac file sua, plain/preload: 74 file cu x 2 = 148 luot; ket qua sau recheck **136 xanh, 12 base/env**. Danh sach va log chinh xac: `E/direct_tests.txt`, `E/direct_final_results.json`. Tat ca test tham chieu CSS duoc chay lai sau guard dialog dong (`E/css_final_results.json`). New tests/provenance chay rieng nhu tren. Cac test browser co san duoc chay headless; khong coi yeu cau Node-only la ly do bo qua selector.

## TEST_SELECT

```text
TEST_SELECT pass=1825 fail=22 files=158 ms=609984 skip=20
```

Lenh da chay voi timeout 5400 s:

```sh
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base ad62ae94255d295e187ccbab5164aedc54665a65 --files-from E/direct_tests.txt --run
```

De dung chi thi rieng NQLOW1 cam selector 53 phut/full suite, da lay graph cua base (`E/selection.json`: 778/2158, full=no) nhung chi dua danh sach test tham chieu truc tiep vao `--files-from`. Selector thuc thi 158 file sau 1 Darwin skip; dong INFO la `base=files changed=77 selected=159/2161 full=no` vi `--files-from` uu tien hon `--base`. Khong tuyen bo da chay 778 file. Khong gap FULL, nen khong can `SELECTOR_FULL_SKIPPED`.

Lan selector dau bat duoc loi generator TDZ va pin catalogue cu; da sua generator, them provenance va chay lai ca hai mode deu xanh cho `gfx_xb2b_compact`, `gfx_xb3r_selection`, `ring_cifix67_sources`. Oracle board cung da chay lai 39/39 moi mode. Khong sua log selector cu thanh xanh.

| Do con lai / recheck | Phan loai va doi chung |
| --- | --- |
| `tests/net/nx77_traffic_fixture_isolation.test.mjs` | RSS/ownership timing luc tai cao; base 6/6, branch recheck 6/6 (`E/nx77_branch_recheck.log`) |
| `tests/qa/nx265_d13_evidence.test.mjs` | Child 20 s timeout o phase mismatch; base 64/64, branch recheck 64/64 (`E/nx265_branch_recheck.log`) |
| `tests/nqo/nqoc_build.test.mjs` | `remoteSoleMatrices is not defined`, cung loi tren base |
| `tests/nx20_hermetic_inputs.test.mjs`, `tests/v2/g5b_integration.test.mjs` | Float ARM64 khac pin G5b o chu so cuoi, tai hien tren base; base NX20 con co E10 census red rieng |
| `tests/nx86_mackit_negative_fixture.test.mjs` | Darwin khong co `prctl`, cung loi base |
| `tests/v2/nx07_migration_scope.test.mjs`, `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | Supervisor yeu cau Linux `/proc`/prctl; startup wait va refusal tai hien base |
| `tests/pages/build_pages.test.mjs:263` | `assets/art/cde/D_portrait_man_ga.webp`: 10650 != 42648, cung loi base va da duoc NQVERIFY4 ghi. Recheck plain/preload voi timeout 600 s: 33 pass/1 fail moi mode |
| 8 plain-only legacy files | `gfx_xb2b_cards`, `gfx_xb2b_materials`, `gfx_xb2c_ff`, `gfx_xb2c_runtime`, `ld_queue_client`, `lean_hud_pc_tablet`, `net/durtext`, `net/traffic_cd12r_b_dormant`: loi thieu register/three hoac moc snapshot co san; base lap lai, preload xanh (`E/base_direct_results.json`) |

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs`: /proc watchdog, base/env, laptop CI se chay Linux. `E/base_selected_results.json` va log tung file giu doi chung; khong sua cac test ngoai scope de lam xanh.

## Test oracles updated

| File:line | Truoc -> sau | Quyet dinh duoc vien dan |
| --- | --- | --- |
| `tests/nq/nq07_board.test.mjs:490` | Cam moi `.style` -> bo dung hai assignment CSS variable height/top roi ap lai cung regex cam, khong mien style tuy y | NQLOW1 L2 bat buoc nut reachable khi visualViewport/keyboard thay doi; host rule TEST ORACLES OUTSIDE WRITE_SET 14/11 |
| `tests/gfx_xb3r_selection.test.mjs:136` | Hash truc tiep cards source -> hash sau `cardsBeforeNqlow1()` chi doi voi dung cards file | NQLOW1 L1 yeu cau format-independent digest, cho phep cards/generator va pins co provenance; khong rebake residency |
| `tests/ring_cifix67_sources.test.mjs:23` | Hash truc tiep cards source -> cung inverse provenance truoc hash; moi source khac nguyen logic | Cung quyet dinh L1; giu pin ne/sw approved thay vi doi cascaded generated manifests |

Helper `tests/nqlow1_card_provenance.test.mjs:10` kiem digest moi dung gia tri reviewed, xoa duy nhat field moi, tai tao dung source SHA base 24f4...c1aa. Them mot newline khong lien quan cung bi tu choi. Day la chung minh delta metadata, khong la bo qua pin.

## Incidental

Khong co sua census/registry/count ngoai WRITE_SET. Ba oracle ben tren la cac ngoai le co provenance duoc yeu cau ro rang. `docs/NQLOW1_REPORT.md` la deliverable duoc giao; khong commit thu muc E.

STATUS: GO
