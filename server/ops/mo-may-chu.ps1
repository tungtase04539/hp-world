# server/ops/mo-may-chu.ps1 — MỞ MÁY CHỦ GAME Hải Phòng 3D trên máy này.
# Cách chạy: nhấp phải → "Run with PowerShell", hoặc trong PowerShell:
#   powershell -ExecutionPolicy Bypass -File server\ops\mo-may-chu.ps1            (tự chọn tunnel: tên miền nếu đã cài, không thì không bật)
#   ... -TamThoi       bật tunnel TẠM (địa chỉ *.trycloudflare.com ngẫu nhiên) để thử nhanh
#   ... -KhongTunnel   chỉ chạy trên máy này (không ai ở ngoài vào được)
#   ... -KhongSaoLuu   không bật dịch vụ sao lưu hằng đêm
#   ... -KhongMoTrang  không tự mở trang quản trị
#   ... -PagesUrl <địa chỉ>  so phiên bản với trang chơi này thay cho danh sách "sites" trong tools/pages_manifest.json
#   ... -TestMode     (dành cho lập trình viên) chạy bản thử với HPMP_PROJECT/HPMP_GAME_PORT/HPMP_ADMIN_PORT riêng,
#                      KHÔNG ghi tệp đánh dấu, KHÔNG mở trình duyệt
# Không cần quyền quản trị. Không mở cổng nào ra Internet: mọi cổng chỉ ở 127.0.0.1; người chơi vào qua Cloudflare Tunnel.
param(
  [string]$OpsConfig = '',
  [switch]$TamThoi,
  [switch]$KhongTunnel,
  [switch]$KhongSaoLuu,
  [switch]$KhongMoTrang,
  [switch]$KhongBuild,
  [switch]$TestMode,
  [string]$PagesUrl
)
. "$PSScriptRoot\chung.ps1"
if ($PagesUrl) { $env:HPMP_PAGES_URL = $PagesUrl }
$s = Get-HpSettings -TestMode:$TestMode
if ($OpsConfig) { $KhongSaoLuu = $true } # D3 watchdog owns encrypted backups.
if (-not $s.Test -and (Test-Path -LiteralPath 'C:/Users/Admin/.cloudflare/turnstile.json')) {
  try {
    $turn = Get-Content -LiteralPath 'C:/Users/Admin/.cloudflare/turnstile.json' -Raw -Encoding UTF8 -ErrorAction Stop | ConvertFrom-Json -ErrorAction Stop
    $secret = $turn.secret; if (-not $secret) { $secret = $turn.secretKey }; if (-not $secret) { $secret = $turn.secret_key }
    $siteKey = $turn.siteKey; if (-not $siteKey) { $siteKey = $turn.site_key }; if (-not $siteKey) { $siteKey = $turn.sitekey }
    if (-not ($secret -is [string]) -or -not $secret -or -not ($siteKey -is [string]) -or -not $siteKey) { throw 'Invalid fields' }
    $env:TURNSTILE_SECRET = $secret; $env:TURNSTILE_SITE_KEY = $siteKey
  } catch { Write-Loi 'Invalid Turnstile file configuration (contents suppressed).'; Exit-Ops 1 }
}
$t0 = Get-Date
Write-Host ''
Write-Host '=== MỞ MÁY CHỦ GAME HẢI PHÒNG 3D ===' -ForegroundColor White
if ($s.Test) { Write-Canh ("CHẾ ĐỘ THỬ: bộ '{0}', cổng {1}/{2}. Không ghi tệp đánh dấu, không mở trình duyệt." -f $s.Project, $s.GamePort, $s.AdminPort) }

Write-Buoc '1/6 Kiểm tra Docker'
if (-not (Start-DockerIfNeeded)) { Write-Loi 'Docker chưa sẵn sàng. Mở Docker Desktop, đợi biểu tượng cá voi đứng yên rồi chạy lại.'; Exit-Ops 1 }
Write-Tot 'Docker đang chạy.'

Write-Buoc '2/6 Khoá bí mật (server\.env)'
if (-not (Initialize-EnvFile)) { Exit-Ops 1 }
$envv = Read-DotEnv
if (-not $s.Test -and ($envv['DEMO_PUBLIC'] -eq 'true' -or $env:DEMO_PUBLIC -eq 'true') -and -not $OpsConfig) {
  Write-Loi 'Public demo requires -OpsConfig for encrypted backups; legacy plaintext backup is refused.'
  Exit-Ops 1
}
if ($OpsConfig -and -not (Test-Path -LiteralPath $OpsConfig -PathType Leaf)) {
  Write-Loi 'OpsConfig file is missing; refusing to start without backup configuration.'
  Exit-Ops 1
}
Write-Tot 'Có đủ khoá bí mật.'
# mã bản dựng đóng vào ảnh máy chủ (/healthz "build") để so với mã trên máy và các trang chơi (Cloudflare Pages / GitHub Pages)
$repo = Get-RepoBuild
if ($repo) { $env:HPMP_BUILD = $repo.Short }
New-Item -ItemType Directory -Force -Path $script:BackupDir | Out-Null

# chọn tunnel
$mode = 'none'
if ($TamThoi) { $mode = 'quick' }
elseif (-not $KhongTunnel -and $envv['TUNNEL_TOKEN']) { $mode = 'named' }
if ($KhongTunnel) { $mode = 'none' }

Write-Buoc '3/6 Khởi động game + cơ sở dữ liệu (lần đầu mất vài phút để dựng)'
# Máy chủ game ĐANG CHẠY và khoẻ (ví dụ mở lại tunnel sau khoa-khan-cap.ps1, hoặc lỡ chạy script này 2 lần giữa buổi chơi):
# KHÔNG dựng lại. `up --build` luôn sinh ảnh mới → Docker tạo lại container game → mọi người chơi bị ngắt ~10 giây
# (đo 15/10/2026 trên Docker Compose v5.1: ảnh đổi ID dù mọi lớp CACHED). Muốn cập nhật bản mới: tat-may-chu.ps1 rồi mở lại.
$dangChay = $null
if (-not $KhongBuild) {
  $st0 = Get-ServiceState $s
  if ($st0['game'] -and $st0['game'].State -eq 'running' -and $st0['portal'] -and $st0['portal'].State -eq 'running') {
    $h0 = Get-Health $s.GameUrl 3
    if ($h0 -and $h0.ok) { $dangChay = $h0 }
  }
}
if ($dangChay) { Write-Dong ("Máy chủ game đang chạy ({0} người đang chơi) — giữ nguyên, không dựng lại nên không ai bị ngắt. Muốn cập nhật bản mới: tat-may-chu.ps1 rồi mo-may-chu.ps1." -f $dangChay.ccu) }
$profiles = @()
if (-not $KhongSaoLuu) { $profiles += @('--profile', 'backup') }
$upArgs = $profiles + @('up', '-d', '--remove-orphans')
if (-not $KhongBuild -and -not $dangChay) { $upArgs += '--build' }
$upArgs += @('game', 'db', 'portal')
if (-not $KhongSaoLuu) { $upArgs += 'backup' }
$code = Invoke-Compose $s $upArgs
if ($code -ne 0) { Write-Loi 'docker compose báo lỗi (xem dòng phía trên). Thử chạy lại; nếu vẫn lỗi xem VAN_HANH.md mục "Sự cố".'; Exit-Ops 1 }

$h = Wait-Health $s.GameUrl 150
if (-not $h) { Write-Loi ('Máy chủ game không trả lời ở ' + $s.GameUrl + '/healthz sau 150 giây.'); Write-Dong ('Xem nhật ký:  docker compose -p ' + $s.Project + ' logs game --tail 50'); Exit-Ops 1 }
Write-Tot ("Game chạy: kiểu kết nối {0}, cơ sở dữ liệu {1}, đang chơi {2} người." -f $h.transport, $h.db, $h.ccu)
# đúng bản chưa? (máy chủ đang chạy được GIỮ NGUYÊN nên có thể là bản cũ; trang chơi đưa lên riêng — tools/deploy_pages.mjs)
$verWarn = Test-BuildVersions $s $h $repo

Write-Buoc '4/6 Giữ máy không ngủ'
$awakePid = Start-KeepAwake $s
Start-Sleep -Milliseconds 800
if (Get-KeepAwakeProcess $s) { Write-Tot ("Đã bật (tiến trình nền {0}). Nhớ CẮM SẠC." -f $awakePid) } else { Write-Canh 'Không bật được tiến trình giữ máy thức — hãy tự tắt chế độ ngủ trong Cài đặt > Nguồn.' }
if (-not $s.Test) {
  Set-Content -LiteralPath $s.Marker -Value ("hpworld server live since {0}" -f (Get-Date).ToString('s')) -Encoding ASCII
  Write-Tot 'Đã báo cho công cụ đồ hoạ: KHÔNG chạy kiểm tra đồ hoạ nặng trong lúc máy chủ mở.'
}

Write-Buoc '5/6 Kết nối Internet (Cloudflare Tunnel)'
$publicUrl = $null
if ($mode -eq 'named') {
  $code = Invoke-Compose $s @('--profile', 'tunnel', 'up', '-d', '--build', 'tunnel')
  if ($code -ne 0) { Write-Loi 'Không bật được tunnel tên miền (xem lỗi ở trên). Người chơi ngoài chưa vào được.' }
  else {
    Start-Sleep -Seconds 4
    $st = Get-ServiceState $s
    if ($st['tunnel'] -and $st['tunnel'].State -eq 'running') { Write-Tot 'Tunnel tên miền đang chạy.' } else { Write-Loi 'Tunnel tên miền không chạy — kiểm tra TUNNEL_TOKEN trong server\.env.' }
    if ($envv['PUBLIC_HTTP_URL'] -and $envv['PUBLIC_HTTP_URL'] -notmatch '127\.0\.0\.1|localhost') { $publicUrl = $envv['PUBLIC_HTTP_URL'] }
  }
} elseif ($mode -eq 'quick') {
  # Tunnel tạm ĐANG CHẠY (lỡ chạy lại script giữa buổi): giữ nguyên — mọi người không phải đổi link.
  # Chưa chạy (mới bật máy / sau khi máy khởi động lại): container MỚI, đọc địa chỉ từ nhật ký của lần chạy này thôi.
  $keptUrl = $null
  $stq = Get-ServiceState $s
  if ($stq['quicktunnel'] -and $stq['quicktunnel'].State -eq 'running') { $keptUrl = Get-QuickTunnelUrl $s }
  $lastUrl = Get-LastQuickUrl $s
  if ($keptUrl) {
    $publicUrl = $keptUrl
    Write-Tot 'Tunnel tạm đang chạy sẵn — GIỮ NGUYÊN địa chỉ cũ, mọi người không phải đổi link.'
    Set-LastQuickUrl $s $publicUrl
    $code = -1
  } else { $code = Start-QuickTunnelFresh $s }
  if ($code -gt 0) { Write-Loi 'Không bật được tunnel tạm.' }
  elseif ($code -eq 0) {
    $tq = Get-Date
    while (-not $publicUrl -and ((Get-Date) - $tq).TotalSeconds -lt 60) { Start-Sleep -Seconds 2; $publicUrl = Get-QuickTunnelUrl $s }
    if ($publicUrl) {
      if ($lastUrl -and $lastUrl -eq $publicUrl) { Write-Canh 'Địa chỉ trùng lần trước — bất thường với tunnel tạm; nếu người chơi không vào được, chạy tat-may-chu.ps1 rồi mở lại.' }
      elseif ($lastUrl) { Write-Canh ('ĐỊA CHỈ ĐÃ ĐỔI so với lần trước (' + ($lastUrl -replace '^https://', '') + ' đã hết hiệu lực) — gửi ĐỊA CHỈ MỚI bên dưới cho mọi người.') }
      Set-LastQuickUrl $s $publicUrl
      # Địa chỉ mới cần ~20–60 giây để tên miền có trên Internet. Hỏi DNS CÔNG CỘNG (1.1.1.1), KHÔNG hỏi qua modem:
      # hỏi modem quá sớm làm nó nhớ "không tồn tại" vài phút (vòng sửa 1, SO-10).
      Write-Dong 'Đợi địa chỉ tạm có hiệu lực trên Internet (tối đa 90 giây)...'
      $hostName = ($publicUrl -replace '^https://', '').TrimEnd('/')
      $dnsOk = $false; $td = Get-Date
      while (-not $dnsOk -and ((Get-Date) - $td).TotalSeconds -lt 90) {
        try { $r = Resolve-DnsName -Name $hostName -Server 1.1.1.1 -DnsOnly -Type A -ErrorAction Stop; if ($r) { $dnsOk = $true } } catch { Start-Sleep -Seconds 3 }
      }
      if ($dnsOk) { Start-Sleep -Seconds 10; Write-Tot 'Tunnel tạm đang chạy (địa chỉ đổi mỗi lần bật).' }
      else { Write-Canh 'Tên miền tạm chưa có trên Internet sau 90 giây — đợi thêm 1–2 phút rồi mới mở / gửi địa chỉ.' }
    } else { Write-Loi ('Chưa lấy được địa chỉ tunnel tạm sau 60 giây — xem: docker compose -p ' + $s.Project + ' --profile quicktunnel logs quicktunnel') }
  }
} else {
  # chạy lại script KHÔNG có -TamThoi giữa buổi: tunnel tạm (nếu có) vẫn chạy nguyên — báo lại địa chỉ, đừng doạ "không bật"
  $stq = Get-ServiceState $s
  if (-not $KhongTunnel -and $stq['quicktunnel'] -and $stq['quicktunnel'].State -eq 'running') { $publicUrl = Get-QuickTunnelUrl $s }
  if ($publicUrl) { $mode = 'quick'; Write-Tot 'Tunnel tạm vẫn đang chạy — địa chỉ KHÔNG đổi, mọi người không phải làm gì.' }
  else { Write-Dong 'Không bật tunnel: chỉ máy này vào được (thêm -TamThoi để thử qua Internet, hoặc cài tên miền — VAN_HANH.md).' }
}

Write-Buoc '6/6 Xong'
$secs = [int]((Get-Date) - $t0).TotalSeconds
Write-Tot ("Máy chủ đã mở sau {0} giây." -f $secs)
Write-Dong ('Trang quản trị (chỉ máy này):  ' + $s.AdminUrl + '/admin')
if ($publicUrl) {
  $wss = $publicUrl -replace '^https://', 'wss://' -replace '^http://', 'ws://'
  Write-Host ''
  Write-Host ('   ĐỊA CHỈ MÁY CHỦ CHO NGƯỜI CHƠI:  ' + $wss) -ForegroundColor Green
  Write-Dong ('   Đo mạng:  netprobe.html?s=' + $wss)
  if ($mode -eq 'quick') {
    Write-Canh 'Địa chỉ tạm chỉ dùng để thử; KHÔNG đăng lên mạng xã hội. Tắt máy chủ là địa chỉ mất.'
    Write-Canh 'Nếu máy này báo "không tìm thấy" địa chỉ: đợi 1–2 phút (bộ nhớ DNS của modem) rồi thử lại; người chơi ở mạng khác vào được ngay.'
  }
}
if ($verWarn -gt 0) { Write-Canh 'Có cảnh báo PHIÊN BẢN ở bước 3 (máy chủ hoặc trang chơi chưa phải bản mới) — xử lý trước khi mời bạn bè (VAN_HANH.md mục 16.1).' }
Write-Dong 'Xem tình trạng:  server\ops\trang-thai.ps1     Tắt máy chủ:  server\ops\tat-may-chu.ps1'
Write-Dong 'Khẩn cấp (ngắt Internet ngay, giữ dữ liệu):  server\ops\khoa-khan-cap.ps1'

if (-not $s.Test -and -not $KhongMoTrang) {
  try { Start-Process ($s.AdminUrl + '/admin') | Out-Null } catch { }
}
Exit-Ops 0
