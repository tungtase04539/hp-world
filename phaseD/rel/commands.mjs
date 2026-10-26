import fs from 'node:fs';
const b=JSON.parse(fs.readFileSync('phaseD/rel/smoke/build.json','utf8'));
const lines=['# Chỉ IN lệnh. Không deploy khi chạy tệp này.','# phocang = SOLO dự phòng, Worker name phải được Dashboard xác nhận.'];
for(const r of b.results){
 lines.push("Write-Output @'",'# '+r.project+' — SOLO',"Set-Location '"+r.config.replace(/\\/g,'/').replace(/\/wrangler.jsonc$/,'')+"'",'npx --yes wrangler@4 deploy --config "'+r.config.replace(/\\/g,'/')+'" --message "hp-world '+b.sha.slice(0,7)+' solo"',"$v = Invoke-RestMethod ('"+r.url+"version.json?t=' + [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())",'if ($v.sha -ne \''+b.sha+"') { throw 'Sai SHA sau deploy' }","'@");
}
fs.writeFileSync('phaseD/rel/DEPLOY_COMMANDS.ps1','\ufeff'+lines.join('\r\n')+'\r\n');
console.log(JSON.stringify(b.results.map(r=>({project:r.project,summary:r.summary,meta:r.meta.slice(0,3)})),null,2));
