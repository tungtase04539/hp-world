# server/ops/cai-lich.ps1 — CÀI LỊCH TỰ ĐỘNG bằng Task Scheduler của Windows (cho tài khoản hiện tại,
# không cần quyền quản trị). Chạy MỘT LẦN khi anh muốn bật; chạy lại với -Go để gỡ lịch.
#   powershell -ExecutionPolicy Bypass -File server\ops\cai-lich.ps1
#       cài 03:30 mỗi đêm: sao-luu.ps1
#       cài 04:00 ngày 1 hằng tháng: khoi-phuc.ps1 (DIỄN TẬP khôi phục — không đụng dữ liệu thật; gửi Telegram kết quả)
#   ... -Gio "02:45"                        đổi giờ sao lưu
#   ... -ThuMucChep "E:\SaoLuuHaiPhong3D"   chép thêm sang ổ USB / ổ khác (KHÔNG thư mục đám mây chia sẻ)
#   ... -TuMoKhiDangNhap                    THÊM tác vụ tự mở máy chủ khi đăng nhập Windows (mặc định KHÔNG)
#   ... -ThuKhong                           chỉ IN các tác vụ sẽ tạo, KHÔNG tạo thật
#   ... -TestMode                           (lập trình viên) như -ThuKhong — không đụng Task Scheduler
#   ... -Go                                 gỡ cả ba lịch (sao lưu, diễn tập, tự mở)
# Ghi chú: dịch vụ "backup" trong docker compose cũng sao lưu mỗi đêm lúc 03:15 khi máy chủ mở. Lịch này là lớp thứ hai,
# chạy được cả khi chỉ có cơ sở dữ liệu, và chép sang thư mục thứ hai. Máy phải đang bật (không ngủ) vào giờ đó.
# Script này được CUNG CẤP sẵn — lập trình viên không tự chạy nó trên máy anh.
param(
  [string]$Gio = '03:30',
  [string]$ThuMucChep = '',
  [switch]$TuMoKhiDangNhap,
  [switch]$Go,
  [switch]$ThuKhong,
  [switch]$TestMode
)
. "$PSScriptRoot\chung.ps1"
$taskBackup = 'HaiPhong3D - Sao luu may chu'
$taskDrill  = 'HaiPhong3D-DienTap'
$taskOpen   = 'HaiPhong3D - Mo may chu khi dang nhap'
$dry = ([bool]$ThuKhong -or [bool]$TestMode)

if ($Go) {
  foreach ($n in @($taskBackup, $taskDrill, $taskOpen)) {
    if ($dry) { Write-Dong ("(chế độ thử) sẽ gỡ lịch '{0}' — KHÔNG gỡ thật." -f $n); continue }
    try { Unregister-ScheduledTask -TaskName $n -Confirm:$false -ErrorAction Stop; Write-Tot ("Đã gỡ lịch '{0}'." -f $n) } catch { Write-Dong ("Không có lịch '{0}' để gỡ." -f $n) }
  }
  Exit-Ops 0
}

# Lệnh chạy của từng tác vụ (WindowStyle Hidden: lịch chạy không hiện cửa sổ).
$backupScript = Join-Path $script:OpsDir 'sao-luu.ps1'
$backupArg = '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + $backupScript + '"'
if ($ThuMucChep) { $backupArg += ' -ThuMucChep "' + $ThuMucChep + '"' }
$drillScript = Join-Path $script:OpsDir 'khoi-phuc.ps1'
$drillArg = '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + $drillScript + '"'   # KHÔNG -KhoiPhucThat: chế độ diễn tập
$openScript = Join-Path $script:OpsDir 'mo-may-chu.ps1'
$openArg = '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + $openScript + '" -KhongMoTrang'
$now = Get-Date
$at = [datetime]::ParseExact($Gio, 'HH:mm', $null)
# Mốc bắt đầu của lịch hằng tháng: 04:00 ngày 1 của tháng này, nếu đã qua thì tháng sau (Task Scheduler tự tính tiếp).
$dienTapAt = Get-Date -Year $now.Year -Month $now.Month -Day 1 -Hour 4 -Minute 0 -Second 0
if ($dienTapAt -le $now) { $dienTapAt = $dienTapAt.AddMonths(1) }

Write-Host ''
Write-Host '=== CÀI LỊCH TỰ ĐỘNG CHO MÁY CHỦ HẢI PHÒNG 3D ===' -ForegroundColor White
if ($dry) { Write-Canh 'CHẾ ĐỘ THỬ: chỉ IN các tác vụ sẽ tạo — KHÔNG tạo gì trên máy này.' }
Write-Buoc 'Các tác vụ'
Write-Dong ("1. '{0}': {1} mỗi đêm — powershell.exe {2}" -f $taskBackup, $Gio, $backupArg)
Write-Dong ("2. '{0}': 04:00 ngày 1 hằng tháng — powershell.exe {1} (diễn tập, báo Telegram)" -f $taskDrill, $drillArg)
if ($TuMoKhiDangNhap) { Write-Dong ("3. '{0}': khi đăng nhập Windows — powershell.exe {1}" -f $taskOpen, $openArg) }
else { Write-Dong '3. (KHÔNG tạo) tự mở máy chủ khi đăng nhập — thêm tham số -TuMoKhiDangNhap nếu muốn.' }
if ($dry) {
  Write-Tot 'Không tạo tác vụ nào (chế độ thử). Chạy lại KHÔNG có -TestMode/-ThuKhong để cài thật.'
  Exit-Ops 0
}

$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 30) -DontStopIfGoingOnBatteries -AllowStartIfOnBatteries
$user = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited

Write-Buoc '1/3 Sao lưu mỗi đêm'
$backupAction = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $backupArg -WorkingDirectory $script:ServerDir
$backupTrigger = New-ScheduledTaskTrigger -Daily -At $at
Register-ScheduledTask -TaskName $taskBackup -Action $backupAction -Trigger $backupTrigger -Settings $settings -Principal $principal -Description 'Sao luu co so du lieu may chu game Hai Phong 3D (server/ops/sao-luu.ps1)' -Force | Out-Null
Write-Tot ("Đã cài lịch '{0}': {1} mỗi đêm." -f $taskBackup, $Gio)

Write-Buoc '2/3 Diễn tập khôi phục ngày 1 hằng tháng'
# New-ScheduledTaskTrigger của Windows PowerShell 5.1 KHÔNG có kiểu "hằng tháng"; trigger CIM MSFT_TaskMonthlyTrigger
# lại bị Task Scheduler từ chối khi đăng ký ("The parameter is incorrect" — đã thử 23/10/2026). Dùng API COM
# Schedule.Service có sẵn trên Windows: trigger 4 = MONTHLY, DaysOfMonth = 1, MonthsOfYear = 4095 (0x0FFF = cả 12 tháng).
try {
  $svc = New-Object -ComObject Schedule.Service
  $svc.Connect()
  $root = $svc.GetFolder('\')
  $td = $svc.NewTask(0)
  $td.RegistrationInfo.Description = 'Dien tap khoi phuc co so du lieu hang thang (server/ops/khoi-phuc.ps1, che do dien tap)'
  $td.Settings.StartWhenAvailable = $true
  $td.Settings.ExecutionTimeLimit = 'PT30M'
  $td.Settings.DisallowStartIfOnBatteries = $false
  $td.Settings.StopIfGoingOnBatteries = $false
  $td.Principal.LogonType = 3                     # TASK_LOGON_INTERACTIVE_TOKEN: chạy khi tài khoản này đăng nhập, không cần mật khẩu
  $td.Principal.RunLevel = 0                      # quyền thường (không cần quản trị)
  $drillTrigger = $td.Triggers.Create(4)          # TASK_TRIGGER_MONTHLY
  $drillTrigger.StartBoundary = $dienTapAt.ToString('yyyy-MM-ddTHH:mm:ss')
  $drillTrigger.DaysOfMonth = 1
  $drillTrigger.MonthsOfYear = 4095
  $drillTrigger.Enabled = $true
  $drillAction = $td.Actions.Create(0)            # TASK_ACTION_EXEC
  $drillAction.Path = 'powershell.exe'
  $drillAction.Arguments = $drillArg
  $drillAction.WorkingDirectory = $script:ServerDir
  $root.RegisterTaskDefinition($taskDrill, $td, 6, $user, $null, 3) | Out-Null   # 6 = TASK_CREATE_OR_UPDATE
  $next = $null
  try { $next = (Get-ScheduledTaskInfo -TaskName $taskDrill -ErrorAction Stop).NextRunTime } catch { }
  if ($next) { Write-Tot ("Đã cài lịch '{0}': 04:00 ngày 1 hằng tháng (lần tới: {1})." -f $taskDrill, $next) }
  else { Write-Tot ("Đã cài lịch '{0}': 04:00 ngày 1 hằng tháng." -f $taskDrill) }
} catch {
  Write-Loi ("Không cài được lịch diễn tập hằng tháng '{0}': {1}" -f $taskDrill, $_.Exception.Message)
  Exit-Ops 1
}

Write-Buoc '3/3 Tự mở máy chủ khi đăng nhập (tuỳ chọn)'
if ($TuMoKhiDangNhap) {
  $openAction = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $openArg -WorkingDirectory $script:ServerDir
  $openTrigger = New-ScheduledTaskTrigger -AtLogOn -User $user
  Register-ScheduledTask -TaskName $taskOpen -Action $openAction -Trigger $openTrigger -Settings $settings -Principal $principal -Description 'Mo may chu game Hai Phong 3D khi dang nhap Windows (server/ops/mo-may-chu.ps1)' -Force | Out-Null
  Write-Tot ("Đã cài lịch '{0}': mở máy chủ khi đăng nhập Windows." -f $taskOpen)
} else {
  Write-Dong 'Không tạo tác vụ tự mở máy chủ (mặc định). Muốn có: cai-lich.ps1 -TuMoKhiDangNhap'
}
Write-Dong 'Xem/sửa trong Task Scheduler (Trình lập lịch tác vụ). Gỡ: cai-lich.ps1 -Go'
Exit-Ops 0
