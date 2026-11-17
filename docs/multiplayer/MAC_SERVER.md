# Máy chủ Phố Cảng trên Apple Silicon

Công cụ ở `server/ops/mac/`, chạy từ gốc repo bằng Node 24. Tài liệu này chuẩn bị cho điều phối; SRVMAC1 chỉ dựng ảnh và chạy stack thử. Bật/tắt production, chuyển bí mật, áp migration và đổi cờ vẫn cần lời chủ dự án ở từng bước tương ứng của SERVER_MAC/PLAN.md.

```sh
export PATH=/opt/homebrew/bin:/usr/local/bin:$PATH
export DOCKER_CONTEXT=orbstack
export E=/Users/macstudio/hp-world-work/jobs-out/SRVMAC1
mkdir -p "$E"
set -o pipefail
```

Không đổi context toàn máy bằng `docker context use`. Dùng deadline riêng của phiên cho lệnh dài. Mọi lệnh production bên dưới dành cho điều phối sau khi được chủ dự án giao thực hiện.

## Hồ sơ riêng: chỉ tên và đường dẫn

```text
~/.hp-prod/                         0700
  compose.env                      0600, chỉ đường dẫn + image/build/project
  runtime.env                      0600, tám tệp runtime gồm tệp này và bảy tệp dưới
  secrets/                         0700
    game_db_url                    0600
    db_ca.crt                      0600
    supabase.json                  0600
    storage_key                    0600
    platform_vapid.json             0600
    hp_voice_realtime.json          0600
    tunnel_token                   0600
  tools/prod-worker.mjs
  ops-alerts/
  releases/
```

Không đưa admin DB URL, khóa backup hoặc token vào dòng lệnh, báo cáo, ảnh Docker hay Git. DB production ở Supabase, schema `game`, role `hp_game`, `DB_MIGRATE=false`; di chuyển máy không di chuyển DB. Migration và backup vẫn chạy từ laptop theo OPS1.

Mẫu **compose.env**, thay các dấu `<…>` bằng đường dẫn tuyệt đối của chủ máy; không đặt giá trị bí mật vào đây. `runtime.env` được Compose đọc, srvmac chỉ stat tên/quyền của nó.

```dotenv
HPMP_IMAGE='hpmac-game:<sha12>-arm64'
HPMP_BUILD='<sha12>'
HP_RUNTIME_ENV='/Users/<owner>/.hp-prod/runtime.env'
HP_GAME_DB_FILE='/Users/<owner>/.hp-prod/secrets/game_db_url'
HP_DB_CA_FILE='/Users/<owner>/.hp-prod/secrets/db_ca.crt'
HP_SUPABASE_CONFIG_FILE='/Users/<owner>/.hp-prod/secrets/supabase.json'
HP_STORAGE_KEY_FILE='/Users/<owner>/.hp-prod/secrets/storage_key'
HP_VAPID_KEY_FILE='/Users/<owner>/.hp-prod/secrets/platform_vapid.json'
HP_VOICE_KEY_FILE='/Users/<owner>/.hp-prod/secrets/hp_voice_realtime.json'
HP_TUNNEL_TOKEN_FILE='/Users/<owner>/.hp-prod/secrets/tunnel_token'
HP_PROD_TOOLS_DIR='/Users/<owner>/.hp-prod/tools'
HP_OPS_ALERT_DIR='/Users/<owner>/.hp-prod/ops-alerts'
```

Preflight đòi thư mục cha 0700, tệp không rỗng, thuộc UID hiện tại, mode 0600 và không có symlink trong đường dẫn. Trên OrbStack đã đo, cả UID 1000 và 65532 đọc được bind mount **tệp** 0600, 0640, 0644 dù thư mục host 0700. Vì thế dùng 0600, mode chặt nhất cả hai đọc được. Điều này chỉ là phép đo OrbStack hiện tại; đo lại bằng tệp giả khi đổi OrbStack/macOS, không tự nới quyền. Bằng chứng: `secret_mode_matrix.json`.

## Dựng ảnh, kiểm ảnh và render

```sh
BASE=fa0ec520c2b5f940c933cb8e6b8d39dd8ef4e887
node server/ops/mac/srvmac.mjs build --ref "$BASE" --json
node server/ops/mac/srvmac.mjs image-check hpmac-game:fa0ec520c2b5-arm64 --json
node server/ops/mac/srvmac.mjs build --ref '<release-ref>' --platform linux/amd64 --save "$E/release-amd64.tar.gz" --json
node server/ops/mac/srvmac.mjs render --env-file "$E/dummy/compose.env" --project hpmac-render --json
```

Build xuất `git archive` của commit đã resolve vào thư mục tạm, không dùng worktree bẩn. Ảnh gắn `HPMP_BUILD=<sha12>` và nhãn revision đầy đủ. Context gồm các cây nguồn được Dockerfile dùng; Dockerfile whitelist quyết định nội dung vào ảnh. Dùng frontend legacy (`DOCKER_BUILDKIT=0`) để không tải syntax frontend không ghim digest của Dockerfile. Chỉ tải ảnh repo ghim digest và dependency qua `npm ci` của Dockerfile. `image-check` chạy user node, FS chỉ đọc, network none, xác nhận arch, Node 24, uWS thật và import main; lỗi uWS là FAIL.

Tag phải có tiền tố `hpmac-`. Mặc định là `hpmac-game:<sha12>-arm64`; amd64 kiểm `process.arch=x64` và chạy qua Rosetta/OrbStack. `--save` tạo gzip của `docker save`, từ chối ghi đè. Arm64 đã đo thật; amd64/save mới có kiểm chứng runner giả trong SRVMAC1, cần smoke thật ở SRVIMG.

Render chỉ chạy `compose config --format json`. Tên mặc định `hpmac-render`, production cần `--prod`. Kiểm đủ bốn service, không có `ports`, read_only, cap_drop ALL, no-new-privileges, bind tồn tại/chỉ đọc và platform arm64 của game/worker. Override chỉ đặt platform; cloudflared cũng arm64 vì digest đã xác nhận chứa linux/arm64.

## Smoke cục bộ

```sh
node server/ops/mac/smoke.mjs --image hpmac-game:fa0ec520c2b5-arm64 --project hpmac-smoke --json
node server/ops/mac/smoke.mjs --image 'hpmac-game:<sha12>-arm64' --project hpmac-nq-off --env NQ_BOARD_ENABLED=false --hook "$E/check-nq.mjs" --json
node server/ops/mac/smoke.mjs --image 'hpmac-game:<sha12>-arm64' --project hpmac-debug --no-bots --keep --json
```

Tên project phải khớp `^hpmac-[a-z0-9-]+$`. Harness từ chối project đã tồn tại. Game dùng user node, read_only, cap_drop ALL, no-new-privileges, tmpfs, RAM tối đa 2 GiB; cổng được giữ thử trước trong 127.0.0.1:19140–19159 rồi giao cho Docker. Postgres17 ghim digest chỉ ở network backend internal; game thêm ingress để OrbStack forward cổng loopback (internal-only đã đo không forward được). Không có tunnel trong stack thử.

Khóa thử ngẫu nhiên nằm trong thư mục 0700, tệp 0600; xóa sau cleanup. Schema `public` là schema không phải `game` được config hiện tại cho phép; `DB_MIGRATE=true`, `INVITE_REQUIRED=false`. `NODE_ENV=test` vì bot gửi `loadTest=true`, bị server từ chối đúng thiết kế trong production. Origin là `https://phocang.app,http://127.0.0.1:*`; không cho `--env` thay các thiết lập cách ly, đường dẫn, DB hoặc Node options. Hook nhận `HPMAC_URL`, mã thoát khác 0 làm smoke FAIL.

Sau khi Docker healthy trong tối đa 120 s: kiểm health/WS → hook nếu có → 10 bot/60 s → Docker stats và RSS tiến trình trong container → finally `down -v` và kiểm 0 container/volume/network. Mỗi tài nguyên có nhãn `hpmac.owner`; chỉ dọn nếu nhãn thuộc phiên. Mặc định không nhận project hoặc tài nguyên của phiên khác. `--keep` chỉ để debug, giữ cả stack và thư mục được trả về; điều phối dùng `compose.env` trong thư mục đó với cùng compose.smoke.yml để dọn khi debug xong, sau khi kiểm nhãn sở hữu.

Bot dùng `--admin` bằng chính URL game để không dò cổng kế bên của job khác. `/metrics` quản trị không publish; tick/snapshot/event-loop/RSS trong bot report có thể `n/a`. Không coi các mục đó là phép đo. RSS lấy riêng từ `/proc` **trong container thử**, gồm PID1 và con trực tiếp của init; Docker stats lưu riêng mức bộ nhớ cgroup. Không phải số đo CCU/soak production.

## PLAN §2: O1–O8

**O1 — điều phối, sau lời chủ cho phép chép tám tệp runtime.** Không chép admin DB URL/backup key. Địa chỉ `<laptop>` và `<staging>` do chủ máy cung cấp; lệnh chỉ nêu tên tệp, không in nội dung.

```sh
mkdir -p "$HOME/.hp-prod/secrets" "$HOME/.hp-prod/tools" "$HOME/.hp-prod/ops-alerts" "$HOME/.hp-prod/releases"
chmod 700 "$HOME/.hp-prod" "$HOME/.hp-prod/secrets"
scp '<laptop>:<staging>/runtime.env' "$HOME/.hp-prod/runtime.env"
scp '<laptop>:<staging>/game_db_url' '<laptop>:<staging>/db_ca.crt' '<laptop>:<staging>/supabase.json' '<laptop>:<staging>/storage_key' '<laptop>:<staging>/platform_vapid.json' '<laptop>:<staging>/hp_voice_realtime.json' '<laptop>:<staging>/tunnel_token' "$HOME/.hp-prod/secrets/"
chmod 600 "$HOME/.hp-prod/runtime.env" "$HOME/.hp-prod/secrets/"*
cp server/ops/prod-worker.mjs "$HOME/.hp-prod/tools/"
```

Chủ máy soạn `compose.env` theo mẫu, mode 0600. Không `cat` runtime/secrets. Chỉ dùng staging được chủ dự án chỉ định.

**O2 — điều phối, chủ cho bật Docker laptop ngắn để xuất gamedata.** Laptop dừng dịch vụ trước khi tạo archive chỉ đọc theo OPS1; chuyển archive qua kênh chủ chọn. Mac nhập volume bằng ảnh đã kiểm, rồi laptop tắt Docker trước O6.

```sh
docker volume create phocang-prod_gamedata
docker run --rm --name hpmac-import-gamedata --network none --read-only --user node --cap-drop ALL -v phocang-prod_gamedata:/data -v "$E/gamedata.tar.gz:/transfer/gamedata.tar.gz:ro" --entrypoint tar 'hpmac-game:<release-sha12>-arm64' -xzf /transfer/gamedata.tar.gz -C /data --no-same-owner
```

**O3 — sau O1, kiểm trước bật.** Chỉ tên/quyền/render và GET public health. Public `/healthz` đang trả `{ok:true}` làm FAIL `another_server_live`; phải xác minh connector laptop dừng.

```sh
node server/ops/mac/srvmac.mjs preflight --prod --env-file "$HOME/.hp-prod/compose.env" --public https://play.phocang.app --json
```

**O4 — ảnh từ ref phát hành, sau đối chiếu cây server và PROTO/migration ở SRVIMG.**

```sh
node server/ops/mac/srvmac.mjs build --ref '<release-ref>' --json
node server/ops/mac/smoke.mjs --image 'hpmac-game:<release-sha12>-arm64' --project hpmac-release --json
```

**O5 — chủ duyệt ghi Supabase; làm từ laptop.** Backup mã hóa OPS1 trước, kiểm migration đang có rồi dry-run, đọc kế hoạch và mới áp theo lệnh chủ. Không mang khóa backup/admin sang Mac.

```sh
node server/scripts/supabase-provision.mjs --dry-run
```

Lệnh apply và môi trường DB thuộc quy trình laptop hiện hành; SRVMAC1 không gọi API hoặc áp migration production. Con số ≤209 → ≥244/+245 NQ15 là mốc PLAN, phải kiểm lại ở O4/O5.

**O6 — chỉ khi chủ ra lệnh bật/tắt.** Xem kế hoạch trước; `--owner-said` lưu lời được cung cấp cho phiên vận hành, không tự tạo lời duyệt. Đặt `HPW_SRV_EXECUTE=1` chỉ cho đúng lệnh cần chạy.

```sh
node server/ops/mac/srvmac.mjs plan-up --image 'hpmac-game:<release-sha12>-arm64' --json
HPW_SRV_EXECUTE=1 node server/ops/mac/srvmac.mjs up --execute --owner-said '<lời chủ dự án ít nhất 8 ký tự>' --env-file "$HOME/.hp-prod/compose.env" --json
node server/ops/mac/srvmac.mjs plan-down --json
```

Up: game → đợi game healthy ≤120 s → auth/storage workers → cloudflared. Down: cloudflared → game với `-t 45` → workers. Cả up/down executor đều đòi preflight thành công theo hợp đồng hiện tại, nên down cũng từ chối nếu public còn sống; khi đang phục vụ, điều phối dùng thứ tự lệnh in bởi `plan-down` theo lệnh chủ để rút connector trước, rồi kiểm lại. Không bỏ cổng preflight hoặc giả public chết để vượt cổng.

**O7 — release 2, chỉ khi chủ nói “phát hành” (16/11; R7 ngày 17/11).** Client board/wall sync mặc định ON; `?nq2011sync=0` tắt. Server giữ board/look/flowers mặc định false; chủ đặt rõ bốn dòng runtime dưới đây trong editor của chủ (kể cả các biến đang false), rồi theo O3/O6 và kiểm health đúng build/proto. Không coi việc đổi default là đã phát hành; job NQTT2 không đổi runtime, không restart. `NQ_ID_ENABLED=false` và client identity mặc định OFF. Tắt từng tính năng bằng env `=false` + restart theo lệnh chủ.

```dotenv
NQ_BOARD_ENABLED=true
NQ_LOOK_ENABLED=true
NQ_FLOWERS_ENABLED=true
NQ_CLASSPHOTO_ENABLED=true
```

Smoke sau phát hành: chạy `node server/ops/mac/smoke.mjs --image hpmac-game:<sha12>-arm64 --project hpmac-nqtt2 --env NQ_BOARD_ENABLED=true --env NQ_LOOK_ENABLED=true --env NQ_FLOWERS_ENABLED=true --env NQ_CLASSPHOTO_ENABLED=true --json`, và kiểm GET có bearer ở `/v1/nq/board?surface=board`, `/v1/nq/look`, `/v1/nq/flowers`, `/v1/nq/classphoto` trả `enabled:true` theo runbook tính năng. NQTT3 sở hữu classphoto; không bật riêng một phần khi chưa đủ batch. Khi tắt, GET trả `enabled:false`, POST503. Hội trường chưa có bục MC: số hoa hiện bằng chip màn hình, bục + bình hoa 3D chờ duyệt B1→B3.

```sh
"$EDITOR" "$HOME/.hp-prod/runtime.env"
node server/ops/mac/srvmac.mjs plan-down --json
node server/ops/mac/srvmac.mjs plan-up --json
```

**O8 — đợt NETR tiếp theo.** Lặp SRVIMG/O4 với ref có PLAY_RADIUS/bảng nước-cầu-bến ±2048 đã nghiệm thu, dựng cả arm64/amd64 và smoke lại; không tự sửa bán kính trên ảnh cũ.

```sh
node server/ops/mac/srvmac.mjs build --ref '<netr-release-ref>' --json
node server/ops/mac/smoke.mjs --image 'hpmac-game:<netr-sha12>-arm64' --project hpmac-netr --json
```

## Health và quay lui PLAN §4–5

```sh
node server/ops/mac/srvmac.mjs health --local http://127.0.0.1:19140 --project hpmac-smoke --expect-build '<sha12>' --json
node server/ops/mac/srvmac.mjs health --prod --public https://play.phocang.app --origin https://phocang.app --expect-build '<release-sha12>' --expect-proto 1 --json
node server/ops/mac/srvmac.mjs rollback-plan --image 'hpmac-game:<previous-sha12>-arm64' --json
```

Health kiểm `/healthz`, build/proto, transport `uws`, WS Origin cho phép 101, evil 403, `/` không upgrade, `/status` 200 và `/admin` 404. Docker inspect chỉ lấy state/health/StartedAt/revision; không lấy Config.Env. Game/worker/DB phải healthy; cloudflared không có HEALTHCHECK trong ảnh ghim nên cần running. Log giới hạn `--since StartedAt`, từ chối startup failed/Database migration required/unhandled rejection. Khi truyền cả local và public, cả hai phải đạt. Thiếu quan sát làm FAIL. Exit: 0 đạt, 1 kiểm/chạy hỏng, 2 dùng sai hoặc thiếu cổng chủ.

R1: giữ ảnh arm64 N−1, đặt HPMP_IMAGE cũ trong compose.env, tạo lại game theo kế hoạch và kiểm build/proto. R2: cloudflared Mac dừng trước, rồi game/workers; xác minh toàn bộ Mac đã tắt trước khi chủ bật Docker laptop, kiểm/tải archive amd64 cùng SHA, dry-run công cụ Windows hiện hành rồi chạy theo lời chủ. R3: dừng connector đang hoạt động để rút khỏi Internet ngay, giữ dữ liệu. Không để hai connector cùng lúc; ảnh fd821f40 cũ không tương thích client/migration mới theo PLAN.

## Số đã đo ngày 13/11/2026

Host darwin/arm64, Node v24.22.2, 30 CPU, 96 GiB RAM. OrbStack context `orbstack`, Docker 29.8.2/linux/arm64, 30 vCPU, 16.8 GB RAM VM. Chưa thay thiết lập login/sleep/autorestart hoặc bộ nhớ VM.

Base `fa0ec520c2b5f940c933cb8e6b8d39dd8ef4e887`: ảnh `hpmac-game:fa0ec520c2b5-arm64`, revision đúng base, 708902662 byte, dựng và kiểm 28.876 s; Node trong ảnh 24.21.0, uWS arm64 OK. Digest cloudflared ghim chứa linux/amd64 và linux/arm64. Smoke cuối: boot 9.976 s, 10 kiểm health đạt, 10 bot/60 s, accept=true, 0 lỗi, RTT p50 0.79 ms / p95 1.24 ms; RSS tiến trình 211820544 byte (~202 MiB), Docker stats 161.2 MiB, leftovers 0. Ảnh được giữ; không có stack production được bật hoặc lời chủ được nhận thay cho điều phối.
