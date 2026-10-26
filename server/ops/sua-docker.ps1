# sua-docker.ps1 — SỬA LỖI "Docker Desktop không mở được" (lỗi lặp lại trên máy này từ 09/2026).
# Nguyên nhân: sau khi Docker/máy tắt không sạch, các tệp kết nối (socket) cũ của Docker bị kẹt, Windows không cho xoá
#   (%LOCALAPPDATA%\Docker\run\dockerInference, %LOCALAPPDATA%\docker-secrets-engine\engine.sock) → Docker sập ngay khi mở
#   ("backend crashed ... remove ...: The file cannot be accessed by the system").
# Cách sửa: tắt hẳn Docker, ĐỔI TÊN 2 thư mục chỉ chứa socket đó (không xoá gì — có thể hoàn tác), mở lại Docker, chờ máy chủ Docker.
# An toàn: chỉ đổi tên khi thư mục CHỈ chứa tệp socket (ReparsePoint); có tệp khác thì dừng và báo.
# Dùng: nhấp đúp server\ops\sua-docker.cmd  (hoặc: powershell -ExecutionPolicy Bypass -File server\ops\sua-docker.ps1)
. "$PSScriptRoot\chung.ps1"
$ErrorActionPreference = 'Stop'
try {
function Ok($m) { Write-Host "   [OK] $m" -ForegroundColor Green }
function Warn($m) { Write-Host "   [CHÚ Ý] $m" -ForegroundColor Yellow }

Write-Host "=== SỬA DOCKER DESKTOP ==="
$exe = 'C:\Program Files\Docker\Docker\Docker Desktop.exe'
if (-not (Test-Path $exe)) { Warn "Không thấy Docker Desktop ở $exe"; exit 1 }

# `docker info` có thể TREO VÔ HẠN khi máy ảo WSL của Docker đã tắt mà Docker Desktop vẫn chạy (gặp 22/10/2026 sau `wsl --shutdown`)
# → luôn hỏi qua job có hạn giờ; quá giờ = coi như Docker kẹt.
function DockerVer([int]$sec = 20) {
  $j = Start-Job { $o = docker info --format '{{.ServerVersion}}' 2>$null; if ($LASTEXITCODE -eq 0) { $o } }
  $v = $null
  if (Wait-Job $j -Timeout $sec) { $v = Receive-Job $j -ErrorAction SilentlyContinue }
  Remove-Job $j -Force -ErrorAction SilentlyContinue
  Get-Process -Name docker -ErrorAction SilentlyContinue | Where-Object { $_.StartTime -lt (Get-Date).AddSeconds(-$sec) } |
    ForEach-Object { try { Stop-Process -Id $_.Id -Force -ErrorAction Stop } catch {} }   # docker.exe treo của lần hỏi trước
  return ($v | Select-Object -First 1)
}

# 0. Docker đang chạy tốt thì thôi
$v = DockerVer 20
if ($v) { Ok "Docker đang chạy bình thường (bản $v) — không cần sửa."; exit 0 }
Warn "Docker không trả lời trong 20 giây — sửa tiếp"

# 1. tắt hẳn mọi tiến trình Docker
Write-Host ">> 1/3 Tắt hẳn Docker"
Get-Process | Where-Object { $_.ProcessName -match '^(docker|com\.docker\.backend|com\.docker\.build|Docker Desktop|docker-ai|docker-sandbox)$' } |
  ForEach-Object { try { Stop-Process -Id $_.Id -Force -ErrorAction Stop } catch {} }
Start-Sleep -Seconds 3
Ok "Đã tắt"

# 2. đổi tên các thư mục socket kẹt
Write-Host ">> 2/3 Gỡ tệp kết nối kẹt (đổi tên thư mục, không xoá)"
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
foreach ($p in @("$env:LOCALAPPDATA\Docker\run", "$env:LOCALAPPDATA\docker-secrets-engine")) {
  if (-not (Test-Path -LiteralPath $p)) { continue }
  $other = Get-ChildItem -LiteralPath $p -Force -Recurse -ErrorAction SilentlyContinue | Where-Object { -not $_.PSIsContainer -and -not ($_.Attributes -match 'ReparsePoint') }
  if ($other) { Warn "$p có tệp không phải socket ($($other.Count) tệp) — KHÔNG đổi tên, gửi ảnh màn hình này cho lập trình viên."; exit 2 }
  $n = (Split-Path $p -Leaf) + ".stale-$stamp"
  try { Rename-Item -LiteralPath $p -NewName $n -ErrorAction Stop; Ok "$p → $n" } catch { Warn "Không đổi tên được $p : $($_.Exception.Message). Khởi động lại máy rồi chạy lại."; exit 3 }
}

# 3. mở lại Docker và chờ
Write-Host ">> 3/3 Mở lại Docker Desktop (chờ tối đa 3 phút)"
Start-Process $exe
for ($i = 0; $i -lt 36; $i++) {
  Start-Sleep -Seconds 5
  $v = DockerVer 10
  if ($v) { Ok "Docker đã chạy (bản $v) sau khoảng $((($i + 1) * 5)) giây. Giờ có thể mở máy chủ game."; exit 0 }
}
Warn "Docker vẫn chưa chạy sau 3 phút. Khởi động lại máy rồi chạy lại tệp này; nếu vẫn lỗi, chụp màn hình gửi lập trình viên."
exit 4
} finally { Wait-Dong }
