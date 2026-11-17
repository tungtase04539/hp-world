# DACAU2B — sân lưới, hôm nay, chơi đôi

Ngày 17/11/2026. Kết quả E: `/Users/macstudio/hp-world-work/jobs-out/DACAU2B`; mã sản phẩm cuối `f4ea0d59225dd9f16d9e5f856f515336745cc8c3` (commit chốt sau đó chỉ đổi tài liệu). Bàn giao mã cục bộ trên nhánh `mac/DACAU2B`; BASE duy nhất là `44a87f44ec6d8dddcf272627ed22a94c82993531`. Không dùng ref noibo cũ. Đầu vào qua MAC_ATTACH đã đọc cùng CLAUDE.md, KNOWLEDGE.md và hợp đồng registry A. Stop rule DACAU2A đạt trước khi sửa: registry, sim, 10 bậc, service/hooks, hai stub và hai bảng đều có sẵn.

Đã có engine net L9/L10 dùng chung client/server, daily 12 mẫu, máy chủ Chơi đôi, wire cộng thêm, Vòng phố ngắm/kiểu đá, hai tab, TIER0/3D và gói ảnh Metal. Các phần chưa hoàn tất ở mục cuối được bàn giao theo R7; đây là GO cho deliverable cục bộ, không phải duyệt phát hành sân mới.

## Quyết định sân và bằng chứng

Chọn **garden, x=−7 m, z=110,5 m, yaw=15°**. Sân 10×5 m, lưới 1,5 m, vùng trống 12×7 m. Nằm trong bán kính 18 m từ (−9;102), không đè vòng phố/NPC ring: mọi điểm của hình chữ nhật giữ khoảng cách tối thiểu 4 m đến tâm vòng phố, và 1,5 m đến chess-opera/exercise-opera. Các điểm sân được đối chiếu building, flowerbed, cây/thân +0,6 m, ghế, collider prop/đèn/tượng, water và kite.

Tìm theo khoảng cách tăng dần, centre step 0,5 m, yaw 0…165° step15°; khi đồng hạng ưu tiên trục vườn yaw0°. Đã xét **11.414**, loại **11.413** trước ứng viên hợp lệ gần nhất. Số lý do có thể chồng nhau:

| Lý do | Số ứng viên |
|---|---:|
| Gần vòng phố dưới 4 m | 10.701 |
| Kite spot | 10.746 |
| Collider runtime | 10.025 |
| Chess/exercise dưới 1,5 m | 1.797 |
| Ghế | 328 |

Không phải xét B/C. Nếu phải dùng fallback, B/C là vị trí đặt GDD “1 sân”, không phải đổi tên một sân được duyệt sẵn. 375 probe collision/surface ở lưới 0,5 m đều đi được, chênh cao 0 m. Script dùng controller đi bộ thật dọc bốn cạnh và hai đường chéo; cả sáu tỷ lệ quãng đường đạt **1,0**, cao hơn ngưỡng0,9. Tái sinh `shuttle_court.js` từ evidence byte-identical; source hashes ghim mapdata/flowerbeds/benches/kite/terrain/world để dữ liệu đổi phải đo lại.

Bằng chứng: `court-measurement.json`, `court-runtime.json`, `court-gpu.json`, `court-search-real-walk.log`, `court-cli-verify.log`, `court-final-regeneration.log` trong E. Script `tools/shuttle/measure_court.mjs`; phần runtime nằm dưới gpulock trong `tools/qa/shuttle_b_capture.mjs`. File generated có header bắt buộc và BASE SHA. Net, cột và vạch chỉ được dựng trong phiên chơi tại sân.

**cần chủ dự án duyệt 3 ảnh sân trước khi phát hành**: `owner/san_vi_tri_B1.jpg` (top-down, vùng chọn/vùng loại), `owner/san_khoi_B2.jpg` (khối), `owner/san_chi_tiet_B3.jpg` (ngày + đêm).

## Luật chơi và máy chủ

- Net L9/L10: bảng quyết định bằng ms/mm lượng tử và phép tính số nguyên; không quyết định điểm bằng exp/pow/sin/cos. Singles2 chạm, doubles3 chạm và không lặp người; self-toss ±300 ms; aim3×2; nâng/bổ, bổ Chuẩn làm cửa sổ nhận×0,7, Xa×0,8. AI chỉ phụ thuộc seed/trạng thái. L9 tới7, L10 tới11, điều kiện sao và nguyên nhân thua được replay từ `[t,aim,flags]`. Server không nhận winner/score/money/XP.
- Auto-run **3 m/s**, nằm dưới trần4 m/s được duyệt và khớp MODE.WALK hiện có. Vào sân, đổi phía và ra sân giữ vị trí mạng liên tục. Hồi quy đưa 120 mẫu của cả net/rally qua Validator thật, gồm entry/đổi phía/exit; bản trước sửa đỏ2 assertion (`motion-before.log`), bản hiện tại đạt. Không thêm movement mode hay nới validator.
- Daily: `fnv1a32('shuttle-daily:'+day)` làm seed, template=seed%12; đổi ngày00:00 UTC+7. 3 lượt tính tại start, hỗ trợ chậm bị từ chối, best=max. Seed/assist/offset khóa từ start. #12 dùng net “ghi3 điểm trước”. Board chỉ bản thân, bạn đã kết bạn và người cùng Hội có chơi hôm nay, tối đa20 dòng; tên từ cùng characters/friends nguồn hiện có. Top% trên toàn ngày chỉ hiện khi tổng≥20; không có global named leaderboard.
- Chơi đôi: invite có đồng ý/từ chối/hết hạn, queue60s, CAPS/canPlay và trust cả hai chiều, cùng channel, block và vị trí được kiểm ở server. Talent windowPct đóng băng lúc start. Server đo `arrival−sentAt−dtLocal`, median5 clamp0…200; tự chấm từ `abs(dtLocal−Tdisplay)`, cap declared grade; receipt/sample sai bị từ chối. Test có RTT0/120/250 và khai Chuẩn sớm. Timeout mất cầu, disconnect15s xử thua. Rate5 action/s; quick1/2s chỉ partner; spectator≤2flight/s trong120m, chỉ render TIER≥1. ≥200 kick/≥98% Chuẩn chỉ ghi evidence, không ban/đổi thưởng.
- Vòng phố: `to` tùy chọn hợp lệ, kind hash theo unlock người nhận (inside luôn, outside sauL3, heel sauL5). Theo R16 giữ **240 ms×talent**, kiểu chỉ đổi icon/điểm; test nhận ở+120ms. Neighbour/rally/shuttle_ten/tournament giữ nguyên.

Migration262 đã đủ: hai bảng, index`shuttle_daily(day,best DESC)`, FK và erase duo tường minh đã có trong BASE; không tạo migration263. Test daily gồm replay/idempotency; test shuttle2 A kiểm erase cả duo tombstone; log kết quả duo và thanh toán cùng một db.tx. Xóa đúng một getter `soloLifeWalletRef` bị lặp trong BASE theo R2; giữ duy nhất getter ngay sau attachSoloLifeWallet.

| Thưởng | Key / source | Điều kiện |
|---|---|---|
| Daily1.500đ | `shuttle:daily:<id>:<day>` / `shuttle_daily` | Lần đầu đạt trong ngày |
| Daily10XP | `life:shuttle_daily:<day>` / grantBonusXp120s | Một lần/ngày |
| Chuyền500đ | `shuttle:duo:rally:<id>:<day>` / `shuttle_duo` | Rally30 và≥30 kick server nhận; một lần/ngày |
| Đấu lưới600/300đ | `shuttle:duo:net:<matchId>:<id>` / `shuttle_duo` | ≥11 điểm, ≥90s; 3 ván được thưởng/account/ngày, 2/cặp/ngày |

Mọi tiền lặp qua payRepeatable, chung trần4.000đ/ngàyVN. Rời/rớt mạng sớm không được thưởng. Duel tới11, hơn2, cap15. Test bao gồm cap chung, cap cặp/account và farm bằng rời ngay.

## Giao thức

Các số yêu cầu đều còn trống ở BASE, dùng nguyên số; chỉ thêm non-enumerable, `Object.entries` ACTION/EVENT/CAPS lịch sử không đổi.

| Mục | Số |
|---|---|
| ACTION SHUTTLE_KICK / INVITE / ANSWER / QUICK | 40 /41 /42 /43 |
| EVENT SHUTTLE_FLIGHT / POINT / END / INVITE / QUICK | 90 /91 /92 /93 /94 |
| CAPS.SHUTTLE2 | 64 |

Không bump PROTO_VERSION: dùng CAPS theo Task5 thay DESIGN§6.5, tránh RELOAD mọi client. Client không giữ bit chỉ thấy Vòng phố. Wire mỗi EVENT≤8i32, ghi rõ đầu `js/shared/shuttle_duo.js`; KICK pack seq/kind/grade/aim vào target và dtLocal clamp0…65535 vào arg. Invite target0 vào queue; bit31 giải opaque friends-fno ở server, không tin account ID do client nêu. Quick chỉ line1…6; không có đường free chat. Không sửa quickchat/trust.

## UI, 3D và hook hẹp trong A

Hôm nay order3, Chơi đôi order4; route/E provider riêng, không sửa LIFE_POINTS. Net TIER0 dùng DOM top-down; TIER1–3 có sân/lưới/cầu, landing disc, Xa, ring bổ và6 cells. Camera4m sau baseline/cao4m, FOV50/66, blend600ms. Touch chỉ chọn input; chất lượng theo TIER. Clip procedural A được dùng lại, TIER0–1 không nhảy. Đồng hồ hình dùng performance.now; auto-pause visibility/pagehide/blur/hitch>250ms, online chỉ có xác nhận Rời ván.

Copy B có VI/EN mirror, contentTable/contentText/uiFormat/setUiText; tên player qua userText(checkBoardText với moderator được liệt kê). Không có canvas chữ content/player trong code B. Route giữ nhãn mặc định của map2 để không đưa JSON sang canvas chuỗi cũ; nút Chỉ đường dùng setUiText. Nhãn E là adapter HUD chuỗi hiện có, theo trường hợp prompt NQ12(ii) trong TEXT_RULE. Tên bậc được giữ nguyên; lớp name VI22/EN28, tối đa2 dòng theo R13.

Registry A và server core A không cần sửa. Các hook hẹp thực tế:

| File:line | Thay đổi và lý do |
|---|---|
| `js/shuttle/controller.js:47` | Giữ extensionSession cho mode B |
| `js/shuttle/controller.js:52`,`:53`,`:54` | Delegate leave/pause/resume đúng session |
| `js/shuttle/controller.js:94` | Context/bindExtensionSession + active/session/destroy dùng chung lifecycle |
| `js/shared/shuttle_sim.js:16`,`:21` | Authored config daily sau chọn mode; không nhận config từ HTTP |
| `js/shared/shuttle_sim.js:43`,`:44`,`:45` | kind/sequence/BPM của12 mẫu |
| `js/shared/shuttle_sim.js:51`,`:54` | wind/pigeon của daily |
| `js/shared/shuttle_sim.js:62`,`:63`,`:65`,`:98` | Goal authored thay hằng mục tiêu, giữ hành vi A khi không có config |
| `js/act3d/shuttle.js:23`,`:24`,`:26`,`:48` | viewSide/walkIn mặc địnhfalse; duo bắt đầu tại vị trí thật và đi3m/s |
| `js/act3d/shuttle.js:66`,`:74`,`:75` | Camera/phía sân và setSide để duo dùng lại pass renderer |

Hook được test với A sim/replay và kiểm nguyên remainder mount. Các edit bình thường được phép: protocol; gateway:820 chỉ CAPS mask; social import/register; net CAPS/events/send helper; remote avatar kick clip; life server to/kind và mount client aim/icon. Không sửa HUD stacking A, skin/gear/ACTGEAR/C, assets/pin hoặc tool kiểm chữ.

## Kiểm thử

Tất cả lệnh dài bọc timeout; selector6000s (≥90 phút), không chạy full suite. Test mới tự load register ngay câu đầu, repo modules chỉ dynamic import; chạy cả plain và preload.

| Gate | Kết quả / evidence E |
|---|---|
| Test B mới (pure, UI/render, server) | **28/28** cả hai cách; `owned-final-plain.log`, `owned-final-preload.log` |
| Focused đầy đủ + keep-green | **367/368**, cả hai cách; một hash manifest lịch sử lỗi y hệt BASE; `focused-motion-plain.log`, `focused-motion-preload.log` |
| Fails-on-BASE mới | `base-new-regression.log`: ACTION.SHUTTLE_KICK undefined≠40; candidate đạt |
| Motion negative control | `motion-before.log` đỏ2 assertion trên đúng4 module trước sửa; candidate Validator đạt |
| Oracle/Census mới chỉnh | NQOD4 26/26 cả hai cách; NX168 2/2 cả hai cách; log `nqod4-final-both.log`, `nx168-census-final.log`, `nx168-census-preload.log` |
| UI sau route-text review | `ui-route-final.log`, `ui-route-preload.log` đạt |
| check_i18n_content --ci / check_i18n_js --ci / ci_brand_grep / check_assets | Exit0; `i18n-content-final.log`, `i18n-js-final.log`, `brand-final.log`, `assets-final.log` |
| checkContent/releaseText | **TEXT_ERRORS0**; `text-route-final.log` |
| planBuild + buildPages default/phocang | **4.520 file mỗi project, errors=[], missing=[], distMissing=[]**, source f4ea0d592; `build-default.json`, `build-phocang.json` và `build-*-route.log` |
| diag Metal | Circle+court, TIER0–3,8/8 exit0; `gpu/gates.json` |
| tour Metal | TIER0–3,8 ảnh cố định circle+court và tour sẵn có,4/4 exit0; `gpu/tour-points-gates-final.json`, `gpu/tour-points-t*/points.json`, ảnh JPG cùng thư mục; lượt tour ban đầu cũng4/4 |
| waterbfs | Exit0, `waterbfs.log` |
| Owner/render/perf Metal | errors=[]; `owner-motion.log`, `owner-evidence.json`, `perf.json` |

Tour adapter đầu đòi teleport giữ tâm trong0,2m nên báo đỏ ở circle. Probe riêng (`tour-point-probe.json`) xác nhận cơ chế teleport cũ đặt x=−7,85 thay vì−9, lệch1,15m, free/walkable=true. Đã sửa tiêu chí riêng circle trong bán kính vòng hoạt động2,4m; court vẫn giữ sai số≤0,2m. Cả4tier đạt, không sửa game/terrain/collision.

BASE focused chạy trước/sau ở cả hai mode:312 test,303 đạt,9 lỗi; primary B regression cố ý đỏ, còn8 lỗi có sẵn (đa số duplicate getter R2 và manifest). Lỗi parse có thể che các test phía sau nên không so chênh đếm máy móc. Các keep-green còn lại đạt: life, life_rules, phoneact, act_style_a, talent, club_tournaments, friends, channels, shuttle2 và A tests ngoài oracle manifest lịch sử. act_style_a/life/club/friends/channels giữ nguyên. `a_ui` chỉ đổi oracle mount đúng Task6 như bảng dưới.

### test_select

Lệnh bắt buộc dùng `/Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 44a87f44ec6d8dddcf272627ed22a94c82993531 --run`; không sửa selector. Lần cuối thêm `--test-timeout 180000`, preload E/selector-force.mjs chỉ thêm `--test-force-exit` vào child Node --test theo quyền cho fixtures treo. Selector có `full=no`; không có trường hợp FULL cần chạy toàn suite. Browser tests có sẵn được selector chọn đã chạy headless; giới hạn Node-only áp dụng test mới, không bỏ các browser regression đã chọn.

Lần đầu (31 file tại thời điểm đang triển khai) chờ slot341031ms, một fixture v2I1e treo>25phút. Chỉ SIGTERM child mình khởi chạy sau kiểm ancestry+cwd; lưu `selector-interrupted.json`. Lượt tiếp tục và kết thúc:

```text
TEST_SELECT pass=6507 fail=33 files=801 ms=5034498 skip=31
```

Lần đầu có oracle/census được sửa sau đó và một nhóm bị gián đoạn nên không dùng làm kết luận cuối. Hai lần có force-exit:

```text
TEST_SELECT pass=9920 fail=44 files=857 ms=3947053 skip=33
TEST_SELECT pass=4305 fail=29 files=458 ms=3001149 skip=20
```

Whole-diff tổng hợp44 gồm42 assertion lỗi +2 cancelled, không phải44 lỗi mới của B. Whole-diff plan tại44 file chọn858/1959, full=no; lần motion5 file chọn459/1959, full=no. Lần motion chạy các file render/engine sửa sau whole-diff start; route-label sau đó chỉ thay adapter chữ, đã chạy lại gate chữ/UI/build. NX168 census mới được whole-diff đọc khi chạy đến file đó và có rerun độc lập cả hai mode. Chi tiết `test-select-final.log`, `test-select-motion.log`, các plan tương ứng.

Phân loại lỗi còn lại (BASE là SHA ghim, không phải ref noibo):

| Nhóm/file | Phân loại và bằng chứng |
|---|---|
| E10 hermetic census | base/env: thiếu hợp đồng input host ngoài job; tái hiện BASE trong `base-selector-failures.log` |
| gfx_patch_audit (3 guards) | base/pre-existing: static shader/WebGL2/authored project anchors cùng lỗi; `base-selector-failures.log` |
| NX86 negative fixture (4) | base/env Linux prctl; `base-selector-failures.log` |
| G5b legacy parity | base/pre-existing cùng assertion; `base-g5b-i1e.log` |
| v2 I1e detached cleanup | base/env /proc; `base-g5b-i1e.log` |
| NX07 (2), NX75 (4) | base/env supervisor Linux/proc/prctl; `base-linux-supervisor.log` |
| NX76 ownership (8) | env: thiếu `/opt/box/game-shot.mjs`. Raw BASE bị duplicate getter R2 che trước. Sau chỉ sửa cú pháp R2 tạm + link assets/v2 đọc nguyên trạng, tái hiện đúng lỗi startup `/opt` (`base-plus-r2-nx76.log`); fixture source BASE/current byte-identical. Không tuyên bố toàn bộ raw BASE cho cùng số8 lỗi; đã phục hồi byte BASE và bỏ link sau đối chiếu |
| pages/build_pages | base/pre-existing CDE asset ledger pin10.650 byte so với asset42.648 byte. Raw BASE bị lỗi parse R2 trước; `base-asset-ledger-proof.log` chứng minh asset+ledger BASE/HEAD cùng byte, không có asset edit của B |
| CIFIX112 wrappers, CIFIX116 controls, RGCLEAN3d/dFU | base/pre-existing manifest SHA: expected `3a7f4dbfc1d03d4af6ccfcaf70e0b7944fa4be2b9ec03e454fc0be1068a7f260`, actual `5d2ba3a7842a3959fd723e9f46e0a0e4d92391367fc3017fe546a6ec9ccc7dfe`; sau strip đúng row B vẫn giống BASE. `base-manifest-pins.log`, `base-remaining-gates.log` |
| RGCLEAN3g (2 cancelled) | base/pre-existing pending Promise khi event loop kết thúc; raw BASE y hệt, `base-rgclean3g.log` |
| A historical manifest guard (focused/other) | Cùng cặp SHA ở trên, BASE lỗi hệt (`base-oracles-git.log`). Không sửa hash nền ngoài TaskB |
| server I1a / I1e | base/env `/work/i1a-restart-*` và `/proc/self/task/.../children` ENOENT; raw BASE tái hiện `base-server-env.log` |
| server NX140 (3) | base/env cùng2 assertion minimizedReplay và `child-rss-ceiling` trên ARM64/Node24; raw BASE tái hiện đủ3 trong `base-nx140.log` |
| server NX112 (2, chỉ lượt motion) | host/env: Git common `core.worktree` trỏ snapshot job khác nên source-digest guard đọc nhầm. Không sửa test/config; rerun cùng file bằng `GIT_DIR`/`GIT_WORK_TREE` ghim DACAU2B đạt **6/6**, `nx112-scoped-final.log`. Lượt whole-diff trước thay đổi host đã đạt |

NX168 census của B đã được thêm1 row theo ngoại lệ census, độc lập đạt2/2 và không còn lỗi trong lượt cuối. Các oracle CAPS/copy/circle/NQOD4 và census chess của lượt đầu đều được sửa theo đúng quyết định task, đã kiểm lại; không phân loại chúng là lỗi nền.


`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs`: base/env vì /proc không có trên macOS; laptop CI chạy lại Linux. Slot wait không được coi là lỗi. Không sửa các fixture Linux hay nới assertion để biến môi trường Mac thành xanh.

## Test oracles updated

Theo quyền “TEST ORACLES OUTSIDE WRITE_SET” 14/11: chỉ chuyển assertion ghim đúng hành vi cũ mà Task4/5/6 bắt buộc đổi; giữ các assertion và mutation controls khác.

| File:line hiện tại | Trước → sau | Quyết định được viện dẫn |
|---|---|---|
| `tests/net/channel_ui.test.mjs:242`,`:245` | Client CAPS23 →87, thêm đúng bit64 trong send và ACK | Task5: advertise CAPS.SHUTTLE2 |
| `tests/net/social_client.test.mjs:258` | CAPS23 →87 | Task5 |
| `tests/shuttle/a_ui.test.mjs:63`,`:69` | Mount byte-identical toàn phần → assert chính xác4 hook B xuất hiện1 lần rồi đảo về BASE; remainder vẫn byte-identical, character/emote guards nguyên | Task6 + R16: circle to/kind |
| `tests/pages/rgclean3b_slice.test.mjs:341`,`:345` | Historical manifest SHA trên mọi include → đòi đúng1 copy_b row/đúng vị trí rồi strip riêng row B trước SHA cũ | Tasks4/5: ship bảng chữ B |
| `tests/pages/rgclean3d_slice.test.mjs:230`,`:236` | Tương tự3b; không repin hash | Tasks4/5 |
| `tests/nq/nqod4_look.test.mjs:29`,`:34` | Exact protocol SHA → assert đúng1 lần mỗi3 block non-enumerable đã duyệt, strip chúng rồi kiểm SHA gốc; roleplay/codec vẫn exact | Task5: additive wire, không bump version |

## Incidental

Tổng **7 dòng** census/registry ngoài WRITE_SET, trong ngoại lệ≤10 dòng; không đổi assertion logic/budget:

- `tools/pages_manifest.json:288`:4 dòng đăng ký đúng `content/shuttle/copy_b.json`, cần để copy mới vào dist.
- `tests/j13a_allocation.test.mjs:5` và `tests/nx39_board_payload.test.mjs:29`:2 dòng mở rộng danh sách file shuttle loại khỏi census byte **chess** theo đúng hai file mới `shuttle_net.js`, `shuttle_duo.js`; giữ220KiB và mọi kiểm allocation/chữ.
- `server/test/nx168_authority_context.test.js:64`:1 dòng registry ngoài transaction cho `social/shuttle_duo.js:s.accountId`; authority được resolve trước reward db.tx, không nằm trong callback giao dịch. Hai negative controls vẫn đạt.

## Gói chủ dự án và hiệu năng

Chỉ một gói **E/owner/**, đúng8 tệp (7 JPG và tom_tat7 dòng): ba ảnh sân nêu trên; `so_sanh_san_luoi_dt_dem.jpg` (Net-Phone|game390×844,5–3, phải·sâu, thumb fan, ring bổ và Xa); `san_luoi_pc_dem.jpg` (L10,1440×900 đêm); `so_sanh_hom_nay_choi_doi.jpg` (Modes|game); `choi_doi.jpg` (hai client song song, rally20 và net5–3, quick line); `tom_tat.txt`. SHA256/bytes trong `owner_manifest.json`.

GPU thực: `__hp.gpu = ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`; luôn giữ lease `tools/qa/gpulock.mjs`, không SwiftShader/D3D11. `__hp.tier` được ghi cho từng phép đo.

| TIER | Draw call sân tạm | Triangle | Sim tick ms/frame |
|---|---:|---:|---:|
| 0 | 0 (DOM) | 0 | 0,00438 |
| 1 | 6 | 162 | 0,00440 |
| 2 | 6 | 314 | 0,00442 |
| 3 | 6 | 314 | 0,00445 |

Mỗi tier đo6000 tick16ms và21000 quyết định; khoảng0,00260ms/quyết định. `simMsPerFrame` là tên trường cũ cho thời gian/quyết định; trường frame đúng là `simTickMsPerFrame`. TIER1 có7 line primitives. Đây là **court renderer riêng**, loại bodies/shadow/postprocess, không phải ms/frame hay tổng calls toàn game. `perf.json` errors=[].

Ảnh dùng engine/authority thật với seed QA lưu server16/42, feed inputs tới trạng thái5–3 rồi đóng băng visual clock; không có production API nhận score/winner. Duo dùng hai tab trình duyệt, codec và Node/PGlite authority qua local RPC, cùng adapter snapshot avatar thật. Không gọi dịch vụ mạng bên ngoài. Canvas attachment thiếu support.js/_blob: evaluate binding DCLogic cục bộ, chỉ nền mờ thiếu được thay bằng game photo của job; không tuyên bố ảnh design nguyên vẹn.

Các commit mã cục bộ: `b92d3dcb5` (engine/server/UI), `dcc340071` (duo photo/oracle), `1fb6557ee` (movement authority), `3ddd9696a` (census), `f4ea0d592` (route text). Commit cuối chốt báo cáo và ghi chú KNOWLEDGE.

## Sai khác, phần còn lại và giới hạn

1. R7 checkpoint T+170 (23:47 UTC 16/11): đã freeze tính năng sớm; tại checkpoint chỉ chạy gates/chốt package/báo cáo, ưu tiên engine/server/tests rồi UI/3D/package. Offline L9/L10 **chưa hoàn tất**: solo_store A vẫn chặn bậc9/10 nên net ladder hiện cần online. Không sửa file solo_store ngoài write set hoặc tự thêm tài khoản giả.
2. Duo online chưa áp dụng trạng thái **Xa** và hệ số×0,8 từ vị trí authoritative cho mỗi flight: nhánh receiveFlight hiện đặt far=false. Net L9/L10 dùng engine chung đã có Xa×0,8 và test đạt. Đây là phần chức năng còn lại, không tuyên bố đã hoàn tất mọi luật reachability online.
3. Chưa chứng nhận duo qua toàn bộ authenticated WebSocket + jitter mạng thật hoặc điện thoại vật lý. Local two-client package chứng minh UI/codec/authority; server tests chứng minh thời hạn, trust/reward/rate. Đây là phần xác minh còn lại, không ghi thành E2E WAN đạt.
4. HUD: BASE chưa có DACAU2AFU. Ảnh phone thấy minimap cũ chồng nút pause; PC pill ví/quest cũ chồng net meta. Ghi nhận finding và giữ ảnh, không sửa `css/ui3/shuttle.css`/`act-hud-shuttle.js` hoặc stacking ngoài job. Cần kiểm lại sau DACAU2AFU.
5. Map2 chưa có UiText label contract: route dùng caption mặc định của host, còn nút chọn sân dùng copy B. E prompt dùng string adapter hiện có (TEXT_RULE NQ12). Không sửa tool kiểm chữ/map2 để qua gate.
6. PROTO_VERSION giữ nguyên theo Task5; auto-run3m/s theo MODE.WALK; giữ cửa sổ Vòng phố240ms theo R16; không thêm migration vì A đã đủ.
7. Bộ ảnh/Metal đo candidate; chưa có một lượt baseline Metal độc lập. Raw BASE có duplicate getter R2 chặn boot; phép đối chiếu BASE được ghi ở focused/source/hash, không ghi thành baseline GPU đạt.
8. Lượt build gộp đầu hết heap sau project default; đã chạy lại từng project bằng4096MiB+GC, cả hai đạt và file mới có trong dist. Lượt selector đầu bị fixture treo đã thay bằng lượt có force-exit; mọi can thiệp process chỉ trên descendants do job sinh sau chứng minh cwd/ancestry.

9. Trong lúc chốt, Git common config trên host có `core.worktree` trỏ sang snapshot của job khác. Lệnh đọc diff mặc định vì thế hiện nhiều thay đổi ngoài scope. Không restore/add/commit bất kỳ file đó, không sửa common config. Đã dùng explicit `--git-dir=/Users/macstudio/hp-world/.git/worktrees/DACAU2B --work-tree=/Users/macstudio/hp-world-work/macq/wt/DACAU2B` và đối chiếu47 đường dẫn với HEAD: mã đều khớp, chỉ KNOWLEDGE.md là ghi chú đang soạn (`git-scope-audit.json`). Lượt whole-diff đã kết thúc trước finding này; hai assertion NX112 trong lượt motion đọc nhầm scope và đã rerun đạt6/6 với GIT_DIR/GIT_WORK_TREE ghim đúng checkout. Mọi lệnh Git chốt sau đó ghim hai đường dẫn; không ghi hai assertion này thành regression của B.

**Meshy: 0 clip, 0 credit**. Không push, deploy, release, restart server dùng chung, repin ASSETS_SHA, đọc credentials/auth homes hay dùng child agent. Chỉ local ephemeral fixture/server mình tạo được đóng. Commit tiếng Việt trên nhánh của job; các lỗi nền/môi trường còn lại được nêu rõ, không che bằng sửa test ngoài phạm vi.

STATUS: GO
