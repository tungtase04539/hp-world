# HUDFIX3 - Bao cao sua 7 loi HUD/camera

Ngay 20/11/2026. Nhanh `mac/HUDFIX3`; base duy nhat `0e002001d2b34427d134d35538e02da0ca2c4199`.
Runtime da dong goi va chup bang Metal: `4f22939433a0dc80b93debda62e8d0dd131c7d66`.
SHA ban giao cuoi cung nam trong `jobs-out/PROMO_SHARED/HUDFIX3_NOTE.txt`; commit QA/bao cao khong doi runtime nay.

## Ket qua tung muc

| Muc | Nguyen nhan | Ban sua | Regression moi |
| --- | --- | --- | --- |
| 1 | Co so huong giu phim khong nhan thao tac keo camera va con ton tai sau khi roi volume. | Rebase theo yaw dang hien thi khi keo; giu phan look chua quay xong; blend ve `cam.yaw` trong 250 ms sau khi `cam.stair` null, roi xoa latch/hook. Truyen `dt` tai dong 568, khong them dong main. | `tests/hudfix3_movement.test.mjs`: ban phim/touch, keo 180 do, giu W qua bien tai 30/60/120 Hz; het latch trong 300 ms, khong snap. |
| 2 | Loi port-kit dung `critical` va `Infinity`, khong notice cung/muc thap hon nao thay duoc. | Ban chung priority activity, 9000 ms, khong pause; giu ban loi cuc bo sticky/co nut dong. Safety priority 100 chen len ngay. | `tests/hudfix3_errors.test.mjs`: safety preempt, lane het han, notice tiep theo duoc xu ly, loi cuc bo con va dong duoc. |
| 3 | Chuong goi den la info/Infinity, bi modal/chat/phone chan. | Activity, 20000 ms, co interrupt chi cho cuoc goi den; parent vao native dialog va popover de nut nhan/ket thuc van thao tac duoc. | `tests/hudfix3_voice.test.mjs`: modal, nhan/ket thuc, het han, khong tu requeue, remote withdrawal. |
| 4 | Thanh cong trong dialog/phone di vao lane dang bi chinh owner chan. | Dung `.pc-toasts` cuc bo trong owner dang mo; nhan ca wrapper chua dialog cua platform; giu pause/dismiss/lifetime va khong tao ban sao cho doi sau. | `tests/hudfix3_local.test.mjs`: dialog, phone, platform wrapper, pause/resume/close. |
| 5 | Selector focus gom moi input va select. | Chi text/search/email/url/tel/password/number, textarea, editable/textbox chan lane. | `tests/hudfix3_focus.test.mjs`: cac loai text va non-text, select, textarea, contenteditable. |
| 6 | Mutation dong blocker khong con match selector, nen queue khong duoc pump lai. | Retry 500 ms chi khi pending, khong active va trang dang hien; dung retry khi rong. | `tests/hudfix3_resume.test.mjs`: dialog/chat/voice/phone dong khong co su kien focus/DOM; resume <=500 ms va khong con timer luc idle. |
| 7 | Cam nang van co `noindex,nofollow` sau quyet dinh mo crawler. | Xoa meta cu; giu title/description. | `tests/hudfix3_crawlers.test.mjs`, ghi ro `owner 20/11: open to crawlers`. |

Ca 7 file regression: **14/14 luot xanh tren nhanh**, **14/14 luot do tren base**, moi file chay plain va `--import ./tests/net/register.mjs`. Negative control doc source that tu pinned base qua `HUDFIX3_BASE=1`, khong gia lap loi cu. Tat ca test moi tu nap register o statement dau tien. Chi tiet: `new-regressions.json`, `item*-*.log`.

## Kiem thu hoi quy

Tat ca cac file duoc chi dinh sau xanh o ca hai mode: `tests/nq/nqhud2_{doors,notices,info,voice}.test.mjs`, `tests/nq/nqhud1_calm.test.mjs`, `tests/update1_notice.test.mjs`, `tests/camkeys1_movement.test.mjs`, `tests/camkeys1_outside.test.mjs`, `tests/staircam1_provenance.test.mjs`, `tests/hvtturn2_geometry.test.mjs`, `tests/d6core1_provenance.test.mjs`, `tests/e10_hermetic_census.test.mjs`, `tests/gfx_patch_audit.test.mjs`.

Sau tinh chinh camera cuoi cung, chay lai 14 luot camera/provenance can thiet, tat ca xanh (`final-camera-tests.json`). Replay 960 frame production ngoai override byte-identical voi source truoc CAMKEYS1. `tests/gfx_gbrhffu_handoff.test.mjs` cung xanh ca hai mode.

Chay tung file tham chieu va regression duoc chi dinh, moi file plain/preload voi deadline 240 s: **142 file / 284 luot**, **259 xanh**, **25 base/env**, **0 investigate** (`direct-summary.json`, `regressions/results.json`). Ca 25 luot do co error/assertion signature giong base sau khi chuan hoa duong dan (`direct-base-env-audit.json`). `build_pages.test.mjs` cham moc 240 s o ca nhanh va base/ca hai mode sau cung assertion kich thuoc asset; selector chay file nay rieng. Driver `tools/qa/hudfix3/run_tests.mjs` dung danh sach `E/direct-references.txt` va worktree base `E/base`; danh sach va log duoc luu trong validation de lap lai.

Theo MAC HOST RULES, da chay selector bat buoc (timeout 90 phut), khong chay full suite:

```sh
timeout 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 0e002001d2b34427d134d35538e02da0ca2c4199 --run
```

Plan chon 1056/2287 file, `full=false`. Cac browser regression cu duoc chay headless theo selector; chung khong duoc dung lam bang chung GPU cua ban sua nay.

CLI bat buoc cham timeout **5400 s / exit 124** tai `server/test/talent_review.test.js` (file 231/253 cua nhom server). **1032 file da hoan tat**; tiep tuc dung **23 file** tu file bi ngat den cuoi, nguyen thu tu plan, bang `runTests` va semaphore cua chinh `test_select.mjs` (`timeout 5400s node E/selector_resume.mjs`). Phan tiep tuc exit 0. Tong cong **1055/1055 file khong bi quarantine da hoan tat**, them 1 Darwin skip. Doi chieu du **39 file / 69 assertion do** cua luot dau voi pinned base; 0 loi moi chua phan loai. Hai lan rerun NX140 cung gap them `child-rss-ceiling` trong ca resource (ca nay xanh o selector chinh), duoc ghi rieng trong log.

**Dong TEST_SELECT sau la ket qua cua 23 file tiep tuc, khong phai tong so assertion cua 1055 file:**

```text
TEST_SELECT pass=125 fail=0 files=23 ms=85898
```

Cac ca do duoc doi chieu lai voi dung pinned base tren cung Mac, cung mode va dependency. **Khong co loi hoi quy moi da phat hien.** Chi tiet tung file, log base va ly do nam trong `selector-audit.json` va `direct-base-env-audit.json`.

| Nhom | Loi ke thua/base-env |
| --- | --- |
| Root/net | 3 census CAMKEYS1 cu 8448 so voi 9216; pin/hash bridges/build/geometry/material/manifest cu; ENTRY1 captcha timeout; 2 cache-render reload timeout; NQCAM2 veranda va NQCAM3 sai so floating-point; NX86 can Linux prctl. |
| V2 | G5b snapshot cu; I1e `/proc`; NX07/NX75 supervisor Linux; NX76 thieu `/opt/box/game-shot.mjs`. |
| Pages | Asset `D_portrait_man_ga.webp` 10650 so voi oracle 42648; pin tools/build_pages va manifest cu (CIFIX112/116/127, RGCLEAN3b/3d); NX83 cleanup `kill EPERM`. |
| Other | I18n ratchet cu; M2L2 overlay thieu `content/lm/thptnq_signs.json`; NQEND1 exact-hunk cu; NQOE GLB SHA cu; NQOC fixture `remoteSoleMatrices is not defined`. |
| Server | I1a thieu `/work`; I1e thieu `/proc`; M4 reward 12000 so voi oracle 10000; NX140 exception observer; oracle BUILD_RADIUS va server image COPY coverage cu. Ca 7 assertion co error signature giong base (`selector-server-error-audit.json`). |

I18n ratchet cu `tests/i18n/nx131_js_scan.test.mjs` do giong base. Inventory day du: base **9037**, nhanh **9037**, **0 finding moi** (`i18n-final-delta.json`). Khong sua scanner hay baseline de che loi. Phan nay la base/env, khong bao cao ratchet toan repo xanh.

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` la base/env theo selector. `tests/v2/i1e_activation.test.mjs` dung `/proc` tren macOS; loi lap lai tren base ca hai mode. Da don dung fixture con cua phien HUDFIX3 sau khi xac minh PID/PPID, ancestry va cwd, de selector tiep tuc; receipt trong `fixture-cleanup.jsonl`. Khong signal tien trinh cua job khac.

## Smoke dong goi bang GPU that

Dung lenh dry-run duoc giao voi `HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false`, tao `E/dist`: **4666 file, 1374.6 MB**. Exit 2 tai auth stub `/usr/bin/false` la du kien; artifact da tao xong (`package.log`). Khong push/deploy/release.

```sh
timeout 900s env HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false node tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run --out E/dist
timeout 1800s node tools/qa/gpulock.mjs run -- /bin/sh -c 'node tools/qa/hudfix3/smoke.mjs --dist E/dist --out /Users/macstudio/hp-world-work/jobs-out/HUDFIX3/before --base && node tools/qa/hudfix3/smoke.mjs --dist E/dist --out /Users/macstudio/hp-world-work/jobs-out/HUDFIX3/after'
```

Ca truoc/sau: **ANGLE Metal, Apple M5 Ultra, tier 3, 0 page errors, 0 HTTP errors**. Receipt ghi SHA va hash source thuc su duoc serve; ban truoc overlay source pinned base qua cung release transform/asset, ban sau dung runtime SHA o dau bao cao.

| Do luong | Base | HUDFIX3 |
| --- | ---: | ---: |
| Sai lech huong giu W so voi camera, max 10 mau cuoi sau keo | 179.8834 do | 0.03671 do |
| Sai lech max 10 mau cuoi sau roi volume | 109.4279 do | <0.000000001 do |
| Notice thuong sau cua so loi 9 s | Khong hien | Hien |
| Success trong dialog / cuoc goi den | Bi an | Cung hien; click Nhan goi thanh cong |

Pham vi proof: boot vao truong, dat tren hien D7, giu W bang keyboard that va keo chuot ~180 do. De kiem tra bien volume ma khong reset camera/key latch, fixture dat x/z nhan vat vua qua bien override, sau do de movement/camera production chay tiep. Day khong phai mot traversal cau thang vat ly tron ven; Node traversal/exit va replay ngoai troi bo sung kiem chung. Moi ban co 6 PNG va `capture.json`; `evidence-manifest.json` ghim SHA256 cua 14 artifact. Da xem anh truoc/sau.

## Test oracles updated

Quyet dinh cho phep: owner HUDFIX3 muc 1 yeu cau rebase khi drag va bo held basis <=0.3 s sau khi roi override; cho phep cap nhat oracle/provenance tuong ung.

- `tests/camkeys1_movement.test.mjs:70`: truoc chi luu `held`; sau them bo dem `outside` cho dung quy tac 300 ms.
- `tests/camkeys1_movement.test.mjs:73`: truoc goi khong `dt` va assert huong bat bien ca sau khi roi volume; sau truyen `1/60`, van assert latch bat bien khi con trong override (`:74`), va assert bang `cam.yaw` khi ngoai >=0.3 s (`:75`). Khong bo test hay noi long assertion cua hanh vi khac.
- `tests/staircam1_oracles.mjs:2` va `tests/staircam1_oracles.mjs:18`: truoc undo truc tiep CAMKEYS1; sau compose `beforeHUDFIX3(source,file)` truoc undo cu. Exact-hunk oracle trong `tests/hudfix3_oracles.mjs` chi undo hai file camera/main da duyet; `source_hunks.json` ghim base/hash. Test provenance moi xac nhan undo khop base va tu choi hunk bi sua. Khong thay hash lich su de cho qua.
- Khong co oracle crawler cu can sua; test moi ghi dung note `owner 20/11: open to crawlers`.

## Pham vi va ban giao

- `js/main.js` van **1798 dong**; 21 file JS/MJS thay doi qua ESM syntax check; `git diff --check` sach.
- `KNOWLEDGE.md` chi append; toan bo byte prefix base duoc giu. Khong co `E/` tracked. Chi sua WRITE_SET va bao cao duoc yeu cau.
- Incidental: khong co census/registry/count edit ngoai WRITE_SET.
- CAMKEYS2: camera chi them helper exit va movement rebase/call; solver/geometry khong doi. Khi merge giu cac hunk solver cua nhanh song song, compose undo oracle theo thu tu moi nhat.
- Khong thay noi dung nguoi choi, content table, CSS, server/protocol hay production. Phan focus/notice ngoai campus chi thay doi dung muc 2-6 duoc giao.
- Moi muc co commit tieng Viet rieng; hai follow-up rieng cho wrapper dialog va phan drag chua hoan tat; commit cuoi chi QA/oracle/bao cao.

Bang chung tai `/Users/macstudio/hp-world-work/jobs-out/HUDFIX3/`: `before/`, `after/`, `evidence-manifest.json`, `validation/` va ban bao cao nay. Ban repo `docs/HUDFIX3_REPORT.md` = `E/HUDFIX3_REPORT.md` = ban jobs-out (cung byte).

STATUS: GO
