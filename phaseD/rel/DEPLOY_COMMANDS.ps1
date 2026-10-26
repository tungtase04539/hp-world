# Chỉ IN lệnh. Không deploy khi chạy tệp này.
# phocang = SOLO dự phòng, Worker name phải được Dashboard xác nhận.
Write-Output @'
# haiphong3d — SOLO
Set-Location 'C:/Users/Admin/hp-world-work/rel/dry-2026-10-26T01-57-08-563Z/haiphong3d'
npx --yes wrangler@4 deploy --config "C:/Users/Admin/hp-world-work/rel/dry-2026-10-26T01-57-08-563Z/haiphong3d/wrangler.jsonc" --message "hp-world efb633d solo"
$v = Invoke-RestMethod ('https://haiphong3d.legendarytvst-d1d.workers.dev/version.json?t=' + [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())
if ($v.sha -ne 'efb633de4e7e4df3cd3efeebdf63db8a42b2b205') { throw 'Sai SHA sau deploy' }
'@
Write-Output @'
# phocang — SOLO
Set-Location 'C:/Users/Admin/hp-world-work/rel/dry-2026-10-26T01-57-08-563Z/phocang'
npx --yes wrangler@4 deploy --config "C:/Users/Admin/hp-world-work/rel/dry-2026-10-26T01-57-08-563Z/phocang/wrangler.jsonc" --message "hp-world efb633d solo"
$v = Invoke-RestMethod ('https://phocang.app/version.json?t=' + [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())
if ($v.sha -ne 'efb633de4e7e4df3cd3efeebdf63db8a42b2b205') { throw 'Sai SHA sau deploy' }
'@
