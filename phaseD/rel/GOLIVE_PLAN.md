# GOLIVE-INFRA — 26/10/2026

Chỉ khảo sát GET Cloudflare lúc 09:48–09:50 UTC+7. Chưa deploy hay sửa DNS/tunnel/Supabase. Commit khảo sát `d3f9fbf8c4c8a70aceb5ab67f86713eeb3d66ec1`. Hồ sơ REL-PREP/checklist/DEPLOY_COMMANDS nằm tại `C:/Users/Admin/hp-world-work/phaseD/rel/`, không nằm trong worktree này.

## Hiện trạng xác minh

| Đối tượng | API GET và kết quả HTTP200/success | Kết luận |
|---|---|---|
| Workers | `/accounts/{account}/workers/scripts`: chỉ `haiphong3d`, static assets | Chưa có Worker `phocang` |
| Pages | `/accounts/{account}/pages/projects`: rỗng | Không có Pages để gắn miền |
| Custom Domains | `/accounts/{account}/workers/domains`: rỗng | Chưa gắn phocang.app |
| Zone | `/zones?name=phocang.app`: active/full, ID `d47465703df73d134ebcb72c45a81f47` | NS carla/watson.ns.cloudflare.com đã active |
| Routes | `/zones/{zone}/workers/routes`: rỗng | Không có route web |
| DNS | `/zones/{zone}/dns_records?per_page=100`: đủ7/7 | Hai CNAME proxied play/status;3MX, SPF, DKIM; không có A/AAAA/CNAME web apex |
| Game tunnel | `/accounts/{account}/cfd_tunnel?is_deleted=false`: `phocang-game`, ID `08558516-4edf-40e2-92ad-848085071008`, inactive,0connector | Có tunnel thật nhưng chưa phục vụ game |
| Game ingress | `/accounts/{account}/cfd_tunnel/08558516-4edf-40e2-92ad-848085071008/configurations`: version2, source cloudflare | play.phocang.app → http://game:9100; status.phocang.app → cùng service; fallback404 |
| Worker solo | `/accounts/{account}/workers/scripts/haiphong3d/deployments` | Bản100% `685b18c0-cfb4-45da-96e0-7564152a7bce`, message hp-world16fde8c |

DNS `play.phocang.app`, `status.phocang.app` cùng trỏ `08558516-4edf-40e2-92ad-848085071008.cfargotunnel.com`, TTL auto. Giữ nguyên MX/TXT mail. Tunnel khác trong tài khoản: clone-video healthy/local, image-api healthy/local, openclaw down/local, tiktok-tool down/local. Không đụng các tunnel này. GET configurations cho bốn tunnel local cũng HTTP200: clone-video có clone.whisperthunder.cloud, shop.whisperthunder.cloud; image-api có gpti2.store, 9router.gpti2.store, free.gpti2.store, bingo.gpti2.store; openclaw có openclaw.qu-ax-x.xyz; tiktok-tool có api.whisperthunder.cloud. Đây là hostname API lưu, chưa kiểm DNS/kết nối và không chứng minh luật local đang chạy giống snapshot API.

Lưu ý xác thực: `tools/deploy_pages.mjs` hiện dùng `wrangler whoami`/Wrangler OAuth, không tự đọc `.cloudflare/*.json`. Khảo sát này đọc `api_token.json` trực tiếp trong bộ nhớ; không in token. `realtime.json` và `turnstile.json` không phải credential quản trị DNS/Worker. GET thành công không chứng minh quyền WRITE; nếu403 lúc thay đổi thì chủ dự án cấp quyền hoặc thao tác Dashboard.

Kiểm URL công khai cùng lượt: phocang.app/version.json không kết nối được (chưa phân biệt DNS/TLS); play.phocang.app/healthz và status.phocang.app/status trả530; solo workers.dev/version.json trả200, SHA16fde8cd618446e2f14c6db1d652f56636db54aa. Xem GOLIVE_HTTP_CHECK.json.

## Đối chiếu mã

- Website online: Worker mới `phocang`, static assets, domain `phocang.app`. Giữ `haiphong3d` là publicSolo. Không cần tạo Pages hoặc Worker route khi dùng Worker Custom Domain.
- `buildPages({commit, manifest})` đọc object git; manifest override phải đặt `targetProject:'phocang'`, site URL `https://phocang.app/`, `publicSolo:false`. `deploy_pages --project phocang` chỉ đổi tên Worker, vẫn dựng site mặc định solo: không dùng lệnh đó để phát hành online.
- `js/server-config.js`: DEFAULT_SERVER rỗng; `js/main.js`: NET_DEFAULT_ON=false. Đường mở thử hợp lệ: `https://phocang.app/?server=wss%3A%2F%2Fplay.phocang.app`. Lần đầu có xác nhận máy chủ lạ; sau đó nhớ host. HTTP API `https://play.phocang.app/v1/...`, WS `wss://play.phocang.app/play`. Public solo luôn bỏ qua server, kể cả query.
- Không cần sửa mã để dùng link trên. Nếu muốn vào online mặc định ở URL trần: cần thay đổi build theo từng site cho cả DEFAULT_SERVER và NET_DEFAULT_ON, kèm kiểm hai site; tuyệt đối không đặt global làm hỏng solo. Đây là cải tiến sau, không là điều kiện mở thử bằng link.
- Compose Windows: game9100/admin9101, portal chỉ publish127.0.0.1. Compose Supabase/VPS không publish cổng, tunnel cùng network gọi service `game:9100`; đảm bảo runtime GAME_PORT=9100. TRUST_PROXY=cloudflare ở cả hai, không mở game trực tiếp ra Internet vì header IP phải đến từ tunnel.
- Tunnel hiện là remotely managed: luật API/cloudflare thay file `server/ops/cloudflared/config.yml`. Play hiện cho `^/(play|probe|healthz|v1/.*)$`, status cho `^/(status|v1/status|robots\\.txt)?$`, fallback404. Không có /admin. /status trên play không được phép; kiểm status qua status.phocang.app/status.
- Ưu tiên Compose Supabase cho online hiện tại; không chạy Compose DB Windows như bản thay thế Supabase. Chưa biết máy/VPS thực tế, Docker đang chạy hay nơi lưu token: API không cung cấp bằng chứng đó.

## Thay đổi chuẩn bị để chạy sau duyệt

Claude chạy được phần API/build/deploy bằng khóa dự án sau chủ dự án duyệt phát hành; KHÔNG lệnh ghi nào dưới đây đã chạy. Chủ dự án phải chỉ định máy game có Docker luôn bật, cung cấp đường dẫn private runtime/secrets và quyền điều khiển máy nếu chưa có; đăng nhập/Google OAuth/duyệt pháp lý phải do chủ dự án. Không cần thay NS/đăng ký domain mới.

### 1. Dựng đúng hai site từ SHA cuối đã qua C2

Chạy Node ESM tại root repo, đặt `HP_RELEASE_SHA` là SHA đầy đủ đã duyệt và `HP_RELEASE_OUT` là thư mục tuyệt đối mới ngoài repo. Script dừng nếu build guard lỗi; không nới provenance/sign guard.

```js
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {buildPages} from './tools/build_pages.mjs';
import {wranglerConfig} from './tools/deploy_pages.mjs';
const sha=process.env.HP_RELEASE_SHA, out=process.env.HP_RELEASE_OUT;
if(!/^[a-f0-9]{40}$/.test(sha||'') || !out || !path.isAbsolute(out) || fs.existsSync(out)) throw Error('Require approved SHA and new absolute output');
const original=JSON.parse(execFileSync('git',['show',sha+':tools/pages_manifest.json'],{encoding:'utf8'}));
for(const [project,url,publicSolo] of [['haiphong3d',original.sites[0].url,true],['phocang','https://phocang.app/',false]]) {
  const manifest=structuredClone(original);
  manifest.targetProject=project; manifest.sites=[{project,url,publicSolo,active:true}];
  const r=buildPages({commit:sha,manifest,out:path.join(out,project,'dist')});
  const wc=wranglerConfig(project,r.out);
  if(project==='phocang') wc.config.workers_dev=false;
  fs.writeFileSync(wc.file,JSON.stringify(wc.config,null,2));
}
```

Trước deploy kiểm canonical, site_mode=false ở phocang, true ở haiphong3d, version.json đúng SHA; smoke dist online thật và hai thiết bị. Lệnh tạo/cập nhật Worker từ dist đã kiểm (PowerShell, Claude sau duyệt):

```powershell
$cf = Get-Content -Raw C:/Users/Admin/.cloudflare/api_token.json | ConvertFrom-Json
$env:CLOUDFLARE_API_TOKEN = $cf.apiToken
$env:CLOUDFLARE_ACCOUNT_ID = $cf.accountId
try {
  npx --yes wrangler@4 deploy --config "$env:HP_RELEASE_OUT/phocang/wrangler.jsonc" --message "approved phocang $env:HP_RELEASE_SHA"
  if ($LASTEXITCODE -ne 0) { throw 'Worker deploy failed' }
} finally { Remove-Item Env:CLOUDFLARE_API_TOKEN; Remove-Item Env:CLOUDFLARE_ACCOUNT_ID }
```

Không cần redeploy solo nếu chỉ mở online; khi phát hành solo dùng config haiphong3d tương ứng sau duyệt riêng. Không bỏ HPW_NO_DEPLOY trong phiên tác tử.

### 2. Gắn domain web — Claude API sau duyệt

Sau khi Worker phocang tồn tại, chạy PowerShell sau. API Custom Domain tự tạo DNS và certificate, không tạo thêm A/CNAME apex hoặc route `phocang.app/*` thủ công. GET kiểm ngay trước PUT; nếu đã có mapping khác thì dừng để bảo toàn hạ tầng.

```powershell
$cf = Get-Content -Raw C:/Users/Admin/.cloudflare/api_token.json | ConvertFrom-Json
$api = 'https://api.cloudflare.com/client/v4'
$headers = @{ Authorization = 'Bearer ' + $cf.apiToken }
$domains = Invoke-RestMethod "$api/accounts/$($cf.accountId)/workers/domains" -Headers $headers
if (!$domains.success) { throw 'Cannot inspect domains' }
if (@($domains.result | Where-Object hostname -eq 'phocang.app').Count) { throw 'Domain exists; inspect mapping before continuing' }
$body = @{ hostname='phocang.app'; service='phocang'; environment='production'; zone_id='d47465703df73d134ebcb72c45a81f47' } | ConvertTo-Json
$r = Invoke-RestMethod "$api/accounts/$($cf.accountId)/workers/domains" -Method Put -Headers $headers -ContentType application/json -Body $body
if (!$r.success) { throw 'Custom domain failed' }
$r.result | Select-Object id,hostname,service,zone_id
```

Thay thế Dashboard: Workers & Pages → phocang → Settings → Domains & Routes → Add → Custom Domain → phocang.app. Chủ dự án làm tay chỉ khi token không đủ quyền hoặc cần xác thực tài khoản. Chờ TLS active trước chia sẻ link.

### 3. Tunnel/DNS game — tái dùng, không tạo mới

Không cần thay ingress/DNS đã đúng ở snapshot. Nếu bị mất DNS sau này, chỉ khi GET xác nhận không còn bản ghi cùng tên: `POST /zones/d47465703df73d134ebcb72c45a81f47/dns_records`, body cho play:

```json
{"type":"CNAME","name":"play.phocang.app","content":"08558516-4edf-40e2-92ad-848085071008.cfargotunnel.com","proxied":true,"ttl":1}
```

Status dùng cùng body với `name:"status.phocang.app"`. Không POST trùng bản ghi hiện có. Không tạo tunnel mới: tên/UUID hiện có dùng được. Nếu buộc tái tạo do tunnel bị xóa, đó là kế hoạch mới phải đổi UUID cả DNS và token, không dùng lại UUID cũ.

Lấy connector token vào file private, không stdout: Claude sau duyệt dùng GET `/accounts/{account}/cfd_tunnel/08558516-4edf-40e2-92ad-848085071008/token`; ghi `result` trực tiếp vào `HP_TUNNEL_TOKEN_FILE` trên máy đích với quyền chỉ tài khoản chạy Docker đọc. Không lưu response token vào evidence. Dashboard thay thế: Zero Trust → Networks → Connectors → Cloudflare Tunnels → phocang-game → install connector, chủ dự án sao chép riêng token. Không chạy thêm connector vào máy ngẫu nhiên.

Lệnh Node ESM tại máy Windows quản trị (chỉ sau duyệt, HP_TUNNEL_TOKEN_FILE phải là đường dẫn private mới; sau đó chuyển file bằng kênh bảo mật tới máy chạy Docker và đặt mode0600):

```js
import fs from 'node:fs';
const c=JSON.parse(fs.readFileSync('C:/Users/Admin/.cloudflare/api_token.json'));
const file=process.env.HP_TUNNEL_TOKEN_FILE;
if(!file || fs.existsSync(file)) throw Error('Require new private token file');
const r=await fetch(`https://api.cloudflare.com/client/v4/accounts/${c.accountId}/cfd_tunnel/08558516-4edf-40e2-92ad-848085071008/token`,{headers:{Authorization:'Bearer '+c.apiToken}});
const j=await r.json();
if(!r.ok || !j.success || typeof j.result!=='string') throw Error('Token retrieval failed');
fs.writeFileSync(file,j.result,{flag:'wx',mode:0o600});
```

Trên máy Linux/VPS đã chọn, các biến private HP_RUNTIME_ENV, HP_GAME_DB_FILE, HP_DB_CA_FILE, HP_SUPABASE_CONFIG_FILE, HP_STORAGE_KEY_FILE, HP_TUNNEL_TOKEN_FILE, HP_VAPID_KEY_FILE phải trỏ tệp thật. Runtime đặt `GAME_PORT=9100`, `ALLOWED_ORIGINS=https://phocang.app`; thêm solo origin chỉ khi có nhu cầu rõ (solo không kết nối). Giữ nguyên signing/VAPID keys qua cập nhật. Không ghi các giá trị secret vào lệnh/báo cáo. Claude có thể cấu hình khi đã được bàn giao quyền; nếu chưa có quyền máy thì chủ dự án thực hiện tại máy:

```sh
bash server/ops/vps-supabase.sh --dry-run
# Sau backup/restore, Auth/RLS, image/schema và C2 được chốt:
bash server/ops/vps-supabase.sh
docker compose -f server/docker-compose.supabase.yml ps
```

Không cần sửa ingress remote. Nếu cần phục hồi đúng snapshot: `PUT /accounts/{account}/cfd_tunnel/08558516-4edf-40e2-92ad-848085071008/configurations`, JSON body:

```json
{"config":{"ingress":[{"hostname":"play.phocang.app","path":"^/(play|probe|healthz|v1/.*)$","service":"http://game:9100"},{"hostname":"status.phocang.app","path":"^/(status|v1/status|robots\\.txt)?$","service":"http://game:9100"},{"service":"http_status:404"}],"warp-routing":{"enabled":false}}}
```

Claude chạy API này sau duyệt và so GET mới trước PUT; hiện không cần chạy. File ingress cục bộ không ghi đè được remote tunnel.

## Thứ tự mở, kiểm5phút, lùi bản

1. Chốt C2-A/B/C/P, pháp lý, Auth/Google/Turnstile và SHA. Chọn máy thật, backup/restore thực, ghi image digest cũ và schema tương thích. Không lấy smoke fixture/OPS drill làm chứng nhận production.
2. Dựng hai site, guard và smoke dist thật. Chuẩn bị phocang solo fallback cùng domain; phocang mới chưa có Worker version để rollback. Chụp trạng thái DNS/domain/ingress trước thay đổi.
3. Cấu hình runtime/secret; dry-run Compose; khởi động game+tunnel. GET tunnel phải healthy/có connector; /healthz đúng build và /status đúng. Chưa chia sẻ link.
4. Deploy phocang, gắn Custom Domain, chờ TLS; GET version.json đúng SHA. Duyệt xong mới công bố link có ?server= ở trên. Không xem haiphong3d solo thành online.
5. Phút0–1: HTTPS/phocang version/canonical, play health, status health; `/admin` và `/metrics` qua cả hai hostname phải404. Phút1–3: hai thiết bị thật xác nhận host, tạo/đăng nhập account, WS /play, thấy nhau, HTTP profile/tiến độ; kiểm Origin lạ bị chặn. Phút3–5: reconnect, ACK lưu tiến độ sau reload, feedback theo consent; kiểm lỗi5xx/429, pool/CPU/memory, không đưa chat/token vào log báo cáo. Tiếp tục theo dõi mỗi5phút trong30phút đầu.

Nếu sai SHA/TLS/Auth, mất tiến độ hoặc lỗi tăng: ngừng chia sẻ link và `docker compose -f server/docker-compose.supabase.yml stop tunnel`. Frontend phocang: deploy lại config solo fallback đã chuẩn bị (hoặc `npx --yes wrangler@4 rollback <PHOCANG_GOOD_VERSION_ID> --name phocang` sau khi có version thực); không dùng version của haiphong3d cho phocang. Solo độc lập có mốc hiện tại: `npx --yes wrangler@4 rollback 685b18c0-cfb4-45da-96e0-7564152a7bce --name haiphong3d` (kiểm lại ID trước khi cần).

Game rollback: tag image pre-release đã lưu thành `hpworld-game:d14`, `docker compose -f server/docker-compose.supabase.yml up -d --no-build --force-recreate game`; chỉ mở lại tunnel khi health/schema tương thích. Không đảo migration/down -v/restore DB đè tiến độ. Nếu cần tháo domain mới để trở về trạng thái chưa có web: `DELETE /accounts/{account}/workers/domains/{id}` với ID nhận từ PUT; kiểm DNS sau thao tác, giữ mail và play/status. Đây là thao tác Claude sau quyết định rollback, không tự chạy trong khảo sát. Mục tiêu2phút chưa được chứng minh trên hạ tầng thật.

## Rủi ro còn mở

Tunnel inactive dù DNS đúng; chưa biết host/uptime/secrets/runtime thực. Remote ingress dễ bị hiểu nhầm là file local. Token hiện đã GET được toàn bộ phạm vi yêu cầu nhưng quyền WRITE chưa kiểm. phocang chưa có version cũ, apex chưa có web, TLS cần thời gian. Link ?server= cần người chơi xác nhận host, URL trần vẫn solo khi chưa chọn server. Build online có guard provenance và C2 chưa được coi là đạt. Không thay guard để ép build; không xuất bản asset khi quyền chưa rõ.
