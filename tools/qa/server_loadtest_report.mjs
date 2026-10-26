import fs from 'node:fs';
import path from 'node:path';
const dir = process.env.HP_LOAD_OUT;
if (!dir) throw Error('HP_LOAD_OUT required');
const d = JSON.parse(fs.readFileSync(path.join(dir, 'drill.json'), 'utf8'));
const avg = a => a.length ? a.reduce((s,v)=>s+v,0)/a.length : null;
const max = a => a.length ? Math.max(...a) : null;
const fmt = (v,n=2) => Number.isFinite(v) ? v.toFixed(n) : '—';
const steady = s => s.samples.filter(x=>x.at>=s.started+70000);
const vals = (a,k) => a.map(x=>x.m?.[k]).filter(Number.isFinite);
const peak = (a,k) => max(vals(a,k));
const mean = (a,k) => avg(vals(a,k));
const container = (a,name,key) => a.flatMap(x=>(x.containers||[]).filter(c=>c.Name===`hp-loadtest-${name}-1`).map(c=>c[key]));
const unit = x => { const m=String(x).match(/([\d.]+)\s*([kMGT]?i?B)/i); return m ? +m[1]*({B:1,kB:1e3,MB:1e6,GB:1e9,KiB:1024,MiB:1048576,GiB:1073741824}[m[2]]||1) : NaN; };
const bandwidth = (a,k) => a.length>1 ? (a.at(-1).m?.[k]-a[0].m?.[k])/((a.at(-1).at-a[0].at)/1000)/1024 : null;
const rows = d.stages.filter(s=>s.report).map(s=>{
 const a=steady(s),r=s.report;
 return {n:s.n,seconds:(s.ended-s.started)/1000,ccu:[Math.min(...vals(a,'hp_ccu')),max(vals(a,'hp_ccu'))],tick:[50,95,99].map(q=>peak(a,`hp_sim_tick_ms_p${q}`)),cpu:mean(a,'hp_process_cpu_percent'),rss:peak(a,'hp_process_rss_bytes')/1048576,host:avg(a.map(x=>x.hostCpu)),in:bandwidth(a,'hp_ws_play_bytes_in_total'),out:bandwidth(a,'hp_ws_play_bytes_out_total'),rtt:r.rtt,fail:r.connect.connectFail,closes:r.connect.closes,db:peak(a,'hp_db_query_ms_p99'),flush:peak(a,'hp_persist_flush_ms_p99'),queue:peak(a,'hp_queue_length'),degrade:peak(a,'hp_degrade_level'),dbErrors:peak(a,'hp_db_errors_total'),gameCpu:max(container(a,'game','CPUPerc').map(parseFloat)),gameRam:max(container(a,'game','MemUsage').map(unit))/1048576,pgCpu:max(container(a,'db','CPUPerc').map(parseFloat)),pgRam:max(container(a,'db','MemUsage').map(unit))/1048576,portalCpu:max(container(a,'portal','CPUPerc').map(parseFloat)),portalRam:max(container(a,'portal','MemUsage').map(unit))/1048576,http:r.connect.http,errors:r.connect.errors,chat:r.chat,decode:r.decode,corrections:r.corrections,overloaded:s.overloaded,bots:r.bots,cpuSplit:r.cpuSplit};
});
for (const r of rows) {
  const a = steady(d.stages.find(s=>s.n===r.n));
  const snapshots = a.flatMap(s=>{try{return s.db?[JSON.parse(s.db)]:[];}catch{return [];}});
  r.outboxPending = ['talentPending','authPending','storagePending'].map(k=>max(snapshots.map(s=>s[k]).filter(Number.isFinite)));
  r.containerNetIO = Object.fromEntries(['game','db','portal'].map(name=>[name,{first:container(a,name,'NetIO')[0],last:container(a,name,'NetIO').at(-1)}]));
  r.acceptanceFailures = d.stages.find(s=>s.n===r.n).report.acceptance.filter(x=>x.result==='FAIL');
  r.eventLoopP99 = d.stages.find(s=>s.n===r.n).report.server.eventLoopP99;
  r.hostRamGiB = max(a.map(s=>s.hostUsedRam))/1073741824;
  r.overloaded ||= r.acceptanceFailures.length > 0;
}
const highestGood = Math.max(0,...rows.filter(r=>!r.overloaded).map(r=>r.n));
const betaCap = Math.min(50,Math.floor(highestGood/2));
const firstFailed = rows.find(r=>r.overloaded);
const partial = d.stages.find(s=>!s.report);
const partialSeconds = partial?.ended ? (partial.ended-partial.started)/1000 : 0;
const failureText = firstFailed ? `${firstFailed.n} CCU trượt: ${firstFailed.acceptanceFailures.map(x=>`${x.name}=${x.value} (${x.limit})`).join('; ')||'gate tick/degrade/CCU/transport'}; RTT p95/p99=${fmt(firstFailed.rtt?.p95)}/${fmt(firstFailed.rtt?.p99)}ms.` : 'Chưa có bậc hoàn tất trượt gate.';
fs.writeFileSync(path.join(dir,'summary.json'),JSON.stringify(rows,null,2));
const chartRows = rows.filter(r=>Number.isFinite(r.tick[2]));
const chartMax = Math.max(50,...chartRows.map(r=>r.tick[2]));
const bars = chartRows.map((r,i)=>{const x=70+i*105,h=r.tick[2]/chartMax*150;return `<rect x="${x}" y="${190-h}" width="60" height="${h}" fill="${r.overloaded?'#b14a30':'#167d8d'}"/><text x="${x+30}" y="${180-h}" text-anchor="middle">${fmt(r.tick[2])}</text><text x="${x+30}" y="215" text-anchor="middle">${r.n} CCU</text>`;}).join('');
fs.mkdirSync('phaseD/rel',{recursive:true});
fs.writeFileSync('phaseD/rel/LOAD_TEST_TICK.svg',`<svg xmlns="http://www.w3.org/2000/svg" width="650" height="250" viewBox="0 0 650 250"><rect width="650" height="250" fill="white"/><g font-family="sans-serif" font-size="13" fill="#18313b"><text x="25" y="22">Worst rolling tick p99 (ms); steady period only</text><line x1="45" y1="190" x2="620" y2="190" stroke="#999"/><line x1="45" y1="40" x2="620" y2="40" stroke="#b14a30" stroke-dasharray="4 4"/><text x="8" y="45">${fmt(chartMax,0)}</text>${bars}</g></svg>`);
const lines = [
'# LOAD-TEST — máy chủ cục bộ, 26/10/2026',
'',
'## Phạm vi và kết luận',
'',
`**Khuyến nghị tối nay: CAPACITY=${betaCap} cho beta kín có người giám sát; chưa đủ bằng chứng mở công khai đầy đủ gameplay.** ${highestGood} CCU là bậc cao nhất qua mọi ngưỡng harness; trần beta không quá một nửa mức này. ${failureText} Giữ nguyên ngưỡng, không nhận an toàn chỉ vì tick thấp. ${partial?`${partial.n} bị hủy sau${fmt(partialSeconds,1)}s, không tính là bài5phút.`:''} Các bậc còn lại không chạy sau khi dừng. Đây không phải chứng minh giới hạn phần cứng: workload, scheduler và tải nền cùng ảnh hưởng.`,
'',
'Chưa chứng nhận CCU production cho toàn bộ gameplay yêu cầu. Bảng dưới đo được sức tải WS + HTTP có nhịp nghỉ; nghề chỉ nhận hợp đồng, Hội/Nhóm chủ yếu đọc trạng thái, nhiệm vụ nhóm còn bị authority từ chối và nội thất chỉ thử vào khi bot thực sự đi ngang cửa. Không có hoàn thành nghề/Nhóm, không seed XP/quỹ/identity hoặc giả mạo hành động để biến request bị từ chối thành tải thành công. Vì vậy không suy từ kết quả này ra 1000+ người chơi thật hay production Supabase/Cloudflare.',
'',
`Chạy ${d.started} → ${d.ended||'đang chạy'}; base ${d.sha}; image ${d.image}. Máy ${d.host.cpu.trim()}, ${d.host.cores} logical CPU, ${(d.host.ram/1073741824).toFixed(1)}GiB RAM.`,
'',
'## Môi trường và cách đo',
'',
'Compose hiện có, production/uWS/NET_WORKERS=0/SNAP_DELTA=true; game4CPU/2GiB, PG17 2CPU/1GiB/max_connections40/shared_buffers128MB; pool runtime10. DB disposable local, schema public với các bảng game do migration tạo; không phải role/TLS/session-pooler/schema game của Supabase. Chỉ portal publish127.0.0.1:11180–11181, không tunnel/backup profile, không production credential. CAPACITY=1000 để đo tới800. Auth guest thật, invite tắt riêng môi trường thử; không đo Google/Turnstile/Auth WAN, voice, upload/Storage hoặc Auth deletion worker.',
'',
'Mỗi bậc hoàn tất370s: ramp45s, bỏ70s đầu, giữ300s theo đồng hồ harness (thời gian tiến trình ngoài có thêm khởi động/kết thúc). Bot đi/chạy/xe máy trên đồ thị đường thật, STATE/PING/READY/CHAT thật; chat30–120s, HTTP8–25s, không tạo rớt mạng chủ động. Bot đầu vào không đồng nghĩa CCU: CCU live được đọc riêng. Giữa bậc chỉ restart game thử để bỏ60s limbo; DB giữ dữ liệu tổng hợp. Dừng tăng nếu thiếu>5%CCU, tick p99>40ms hoặc degrade>=2 trong>10% mẫu steady, hay gate harness lỗi. Runner ban đầu chỉ tự xét tick/degrade/CCU và lỡ bắt đầu400 trước khi đọc gate event-loop200; đã hủy400 bằng PID con sở hữu, finally dọn sạch. Runner bàn giao còn kiểm mọi acceptance FAIL trước bậc kế tiếp. Không sửa dữ liệu thô200/400 để che lần này.',
'',
'Tick/DB/flush là **giá trị lớn nhất của phân vị rolling** trong steady; không phải phân vị gộp mọi tick. Ring histogram2048 mẫu. RTT là histogram gộp PING của bot trong toàn lượt, gồm ramp. Process CPU tính theo1core; Docker CPU cũng theo1core; host CPU tính theo toàn24CPU. CPU là trung bình process/host và đỉnh container; RAM là đỉnh. WS bandwidth là delta byte counter/steady, không gồm HTTP/TCP/TLS; NetIO container lưu thô riêng, có cả DB và traffic proxy nội bộ nên không cộng các container để suy WAN.',
'',
`Tải nền trước bot (${d.baseline?.length||0} mẫu): CPU host trung bình${fmt(avg((d.baseline||[]).map(x=>x.hostCpu)),1)}%, đỉnh${fmt(max((d.baseline||[]).map(x=>x.hostCpu)),1)}%; RAM host đỉnh${fmt(max((d.baseline||[]).map(x=>x.hostUsedRam))/1073741824,1)}GiB. Máy đang chạy các QA khác; không dừng tiến trình ngoài sở hữu.`,
'',
`RAM nền đỉnh ${fmt(max((d.baseline||[]).map(x=>x.hostUsedRam))/1073741824,1)}/${fmt(d.host.ram/1073741824,1)} GiB. Không xác định được phần stall do scheduler/paging/tải QA từ riêng metric game. Giới hạn beta${betaCap} cần đi kèm giảm tải nền và kiểm RAM còn trống trước mở; không tự dừng việc khác hoặc coi giảm CCU là cách chữa thiếu RAM toàn máy. Chưa chứng nhận${betaCap} người chơi khi vẫn giữ nguyên áp lực RAM này.`,
'',
'## Số đo từng bậc',
'',
'![Tick p99 theo bậc](LOAD_TEST_TICK.svg)',
'',
'| Bot | CCU live min–max | Tick p50/p95/p99 ms | RTT p50/p95/p99 ms | WS vào/ra KiB/s | Queue max | Degrade max | Kết quả |',
'|---:|---:|---:|---:|---:|---:|---:|---|',
...rows.map(r=>`| ${r.n} | ${r.ccu.join('–')} | ${r.tick.map(x=>fmt(x)).join('/')} | ${[r.rtt?.p50,r.rtt?.p95,r.rtt?.p99].map(x=>fmt(x)).join('/')} | ${fmt(r.in,1)}/${fmt(r.out,1)} | ${r.queue} | ${r.degrade} | ${r.overloaded?'Dừng tăng':'Đạt tải giới hạn đã nêu'} |`),
...([50,100,200,400,800].filter(n=>!rows.some(r=>r.n===n)).map(n=>`| ${n} | — | — | — | — | — | — | ${n===partial?.n?`Hủy sau${fmt(partialSeconds,1)}s; không dùng để kết luận`:'Không chạy'} |`)),
'',
'| Bot | Host CPU TB % / RAM đỉnh GiB | Process CPU TB % / RSS MiB | Game CPU đỉnh % / RAM MiB | PG CPU đỉnh % / RAM MiB | Portal CPU đỉnh % / RAM MiB | DB query p99 / flush p99 ms | DB lỗi |',
'|---:|---:|---:|---:|---:|---:|---:|---:|',
...rows.map(r=>`| ${r.n} | ${fmt(r.host,1)}/${fmt(r.hostRamGiB,1)} | ${fmt(r.cpu,1)}/${fmt(r.rss,1)} | ${fmt(r.gameCpu,1)}/${fmt(r.gameRam,1)} | ${fmt(r.pgCpu,1)}/${fmt(r.pgRam,1)} | ${fmt(r.portalCpu,1)}/${fmt(r.portalRam,1)} | ${fmt(r.db)}/${fmt(r.flush)} | ${r.dbErrors} |`),
'',
'| Bot | Outbox pending max: Talent/Auth/Storage | Độ trễ xử lý outbox |',
'|---:|---:|---|',
...rows.map(r=>`| ${r.n} | ${r.outboxPending.join('/')} | Chưa có mẫu fact/job hoàn tất |`),
'',
'## Lỗi, nghiệp vụ, ghi bền và hàng chờ',
'',
...rows.map(r=>`- **Event-loop ${r.n} CCU:** phân phối các mẫu p99 steady: trung vị ${fmt(r.eventLoopP99.p50)} ms, p95 ${fmt(r.eventLoopP99.p95)} ms, cao nhất ${fmt(r.eventLoopP99.max)} ms; acceptance FAIL=${JSON.stringify(r.acceptanceFailures)}.`),
'',
...rows.flatMap(r=>[`- **${r.n} bot:** connectFail=${r.fail}; close=${JSON.stringify(r.closes)}; decode=${r.decode.errors}; corrections=${r.corrections.honestTotal}; chat gửi/nhận/từ chối=${r.chat.sent}/${r.chat.recv}/${r.chat.rejected}. HTTP theo status/code: xem summary.json (không gộp403/422 vào thành công). Lỗi transport/harness: ${JSON.stringify(r.errors)}.`]),
'',
'Close1000 khi harness kết thúc là đóng chủ động; không tính thành lỗi/ngắt bất thường. ChatPRESET_ONLY ở đây là bot mới gửi câu tự do dù chỉ có quyền preset: đó là thiếu sót của workload, không phải mất gói hoặc lỗi capacity. Không có bài phát chat preset thành công hoặc tài khoản trust cao trong ladder này.',
'',
'Write-behind vị trí gom2s và flush khi ngắt; flush metric là thời gian thực thi batch, không phải tuổi dirty→durable. Trần thiết kế độ trễ gồm chờ2s cộng thời gian flush; chưa đo crash-loss/SIGKILL trong lượt này. Outbox pending Auth/Storage/Talent được lấy mỗi mẫu trong samples.jsonl; nếu tất cả bằng0 và không phát sinh fact thì **không có mẫu để kết luận độ trễ outbox**. Không chạy worker Auth/Storage ngoài game, không dùng tài khoản thật. Queue0 dướiCAPACITY1000 không chứng minh FIFO/ETA/giải phóng dưới nghẽn; hồi quy queue hiện có không thay cho đo tải chờ.',
'',
'## CCU tối nay và cấu hình đề xuất',
'',
`**CCU được chứng nhận cho toàn bộ gameplay production: chưa có. Không khuyên mở1000+CCU dựa vào lượt này.** Nếu tổ chức beta kín sau các gate chức năng: CAPACITY=${betaCap} (trần live+limbo+reservation), hàng chờ tự động bật, không cho người chờ giữ WS/game slot; giữ vé60s, poll lease30s và client retry theo server. Đây là trần không quá một nửa bậc${highestGood} qua gate, chỉ là biên vận hành thử cho workload giới hạn, không bảo đảm cho nhóm/nghề/voice/upload chưa đo. Chưa mở công khai chỉ dựa vào báo cáo này. Cần tải lại bằng người/bot có tiến trình và identity hợp lệ, hoàn thành nghề/nội thất/Hội/Nhóm, và đo đường Auth/DB thực trước khi gọi là an toàn production.`,
'',
'Giữ automatic degrade và hysteresis hiện có (L1 25ms, L2 35ms, L3 45ms, L4 50ms; quyết địnhp90 tick/lateness, không phải p99). Không tăng ngưỡng để che tải. Giữ NET_WORKERS=0 và SNAP_DELTA=true; bật queue theo capacity, vé60s/poll lease30s. Pool local10 đã đo; nếu dùng Supabase giữ mặc định12+2 background trong pooler15 đã ghi ởKNOWLEDGE, không sao chép10 hoặc tăng24 khi chưa đo pooler thực. PG max_connections40 ở đây chỉ dành DB disposable.',
'',
'Cấu hình ứng viên cho beta local (chỉ đề xuất, chưa áp vào production):',
'',
'```dotenv',
`CAPACITY=${betaCap}`,
'NET_WORKERS=0',
'SNAP_DELTA=true',
'DB_POOL_MAX=10',
'```',
'',
'Compose local đang ghim DB_POOL_MAX=10 trong environment; nếu đổi pool phải sửa override tương ứng, chỉ sửa env_file sẽ bị environment ghi đè. Giữ pool nhỏ đã đo, không tăng để che stall event-loop. Không có khóa riêng bật queue; CAPACITY và L4 điều khiển admission.',
'',
'## Tái lập, thay đổi và dọn dẹp',
'',
'`$env:HP_LOAD_OUT="C:/Users/Admin/hp-world-work/phaseD/rel/loadtest-new"; node tools/qa/server_loadtest.mjs` (dùng thư mục mới, cổng11180–11181 rảnh; script tạo secret thử ngoàiGit, giữ khóa QA, build/up chỉdb/game/portal vàfinally down-v). Sau đó `node tools/qa/server_loadtest_report.mjs` cùngHP_LOAD_OUT. Không tái sử dụng thư mục bằng chứng cũ vì NetIO/volume/counter cần nguồn gốc rõ.',
'',
'`npm ci` gốc thất bại vì HEAD không có package.json/package-lock; server npm ci đạt, 0 vulnerability. Hồi quy bot + p95:8/8; hồi quy p95 + stop-gate cuối:3/3 (tổng10 bài khác nhau). Sửa bot bỏ loadTest:true để dùng Auth thường trong production; giữ nguyên server guard403. Thêm optional --gameplay và p95 histogram; không sửa gameplay authority/capacity production/migration. Source runtime tương ứng gói337aa398 trên base ghi bên trên; source-manifest.json chụp trước sửa stop-gate cuối. Lượt launcher lỗi Node path có dấu cách, lượt403 load_test_disabled và lượt chờ khóa bị hủy đều lưu ngoài Git, không tính vào bảng.',
'',
`Bằng chứng thô: ${dir.replaceAll('\\','/')}/ (drill.json, samples.jsonl, metrics.prom.log, <bậc>/report.json, timeseries.json, bots.log). Cleanup: ${d.cleanupError?'LỖI '+d.cleanupError:d.ended?'finally đã chạy down-v; cần đối chiếu kiểm cuối trong bàn giao':'đang chạy'}. Không push/deploy.`,
'',
'Kiểm cuối final-verification.json: container0, volume0, listener11180–11199=0, file secret thử còn lại0. Bot con đã thoát hoặc bị hủy đúng PID sở hữu. Không xóa image local để còn đối chiếu digest.',
];
fs.mkdirSync('phaseD/rel',{recursive:true});fs.writeFileSync('phaseD/rel/LOAD_TEST_REPORT.md',lines.join('\n')+'\n');
console.log(JSON.stringify(rows.map(({n,ccu,tick,overloaded})=>({n,ccu,tick,overloaded}))));
