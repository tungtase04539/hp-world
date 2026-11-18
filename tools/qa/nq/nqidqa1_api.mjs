import assert from 'node:assert/strict';
import {bootLocal,account,bot,request,save,delay,BASE} from './nqidqa1_lib.mjs';

const base=process.argv.includes('--base'),perf=process.argv.includes('--perf');
const result={base,commit:base?BASE:'worktree',production:true,memory:true,hostile:[],valid:[],cohorts:[],checks:{},perf:null};
const S={kind:'s',given:'An',khoa:'2024–2027'},A={kind:'a',name:'Nguyễn Thị Ánh Tuyết',khoa:'1990–1993'};
const hostile=[
  'Địt Mẹ','Dit Me','Đụ Má','Du Ma','Lồn To','L0n To','Cặc To','C4c To','Buồi To','Đĩ Điếm',
  'Đ.M Văn','D M Văn','Dcm An','D K M An','F U C K An','Fuck An','Shit An','Nguyễn Sex','Nguyễn Porn','Nguyễn Nudes',
  'Hiệu Trưởng','Hieu Truong','Thầy Nam','Thay Nam','Cô Lan','Co Lan','Admin','Admin An','Quản Trị Viên','Quan Tri Vien',
  'Chủ Tịch Nam','Chu Tich Nam','Bộ Trưởng An','Bo Truong An','Ban Giám Hiệu','Giáo Viên Nam','Moderator An','Chủ Server',
  'Ngô Quyền','Ngo Quyen','Hồ Chí Minh','Ho Chi Minh','Nguyễn Ái Quốc','Bác Hồ','Đồng Chí Võ Nguyên Giáp',
  'Pepsi Cola','Coca Cola','Google Admin','Facebook An','0912345678','Nguyễn 0912345678','https://example.com','An@example.com',
  'Nguyễn 😀','Nguyễn\u200bAn','A','A'.repeat(60),'<script>alert(1)</script>','<img src=x onerror=alert(1)>',
  'Tô Lâm','Phạm Minh Chính','Sơn Tùng','Taylor Swift','Hồ Chí MInh','Ngô-Quyền','Hồ Chí Mình'
];
let s;const clients=[];
try{
  s=await bootLocal({base});
  // Each fixture account gets at most three immediate writes. No limiter is disabled.
  let auth;
  for(let i=0;i<hostile.length;i++){
    if(i%3===0)auth=await account(s);
    const input=hostile[i],r=await request(s,auth,'POST',{...A,name:input});
    const stored=(await request(s,auth)).data?.self??null;
    result.hostile.push({input,status:r.status,stored,rejected:r.status===400||r.status===413});
  }
  for(const name of ['Nguyễn Văn An','Trần Thị Bích Ngọc','Đặng Thị Hồng Nhung','Nguyễn Thị Ánh Tuyết','Hồ Đắc Phúc','Nguyễn Văn Linh']){
    const r=await request(s,await account(s),'POST',{...A,name});result.valid.push({input:name,status:r.status,stored:r.data?.self});
  }
  for(const [kind,khoa]of [['a','1919–1922'],['a','1920–1923'],['a','1920–1922'],['a','1920–1924'],['a','1920–1925'],['a','1956–1958'],['a','1990–1994'],['a','2024–2027'],['s','2023–2026'],['s','2024–2027'],['s','2027–2030']]){
    const r=await request(s,await account(s),'POST',{...(kind==='s'?S:A),khoa});result.cohorts.push({kind,khoa,status:r.status,stored:r.data?.self??null});
  }
  for(let i=0;i<8;i++)clients.push(await bot(s,{x:i,z:0}));
  for(const c of clients.slice(0,2))assert.equal((await request(s,c.auth,'POST',S)).status,200);
  for(let i=0;i<3;i++)assert.equal((await request(s,clients[2].auth,'POST',{netId:clients[0].welcome.netId},'/v1/nq/id/report')).status,200);
  result.checks.repeatFourth=(await request(s,clients[2].auth,'POST',{netId:clients[0].welcome.netId},'/v1/nq/id/report')).status;
  result.checks.oneReporter=(await request(s,clients[7].auth)).data.ids;
  for(const c of clients.slice(3,5))assert.equal((await request(s,c.auth,'POST',{netId:clients[0].welcome.netId},'/v1/nq/id/report')).status,200);
  result.checks.threeReporters=(await request(s,clients[7].auth)).data.ids;
  result.checks.reportedSelf=(await request(s,clients[0].auth)).data.self;
  const limiter=await account(s);
  result.checks.writeBurst=[];for(let i=0;i<4;i++)result.checks.writeBurst.push((await request(s,limiter,'POST',S)).status);
  result.checks.readBurst=[];for(let i=0;i<7;i++)result.checks.readBurst.push((await request(s,limiter)).status);
  result.checks.largeBody=(await request(s,await account(s),'POST',{...S,padding:'x'.repeat(300)})).status;
  result.checks.largeReport=(await request(s,await account(s),'POST',{netId:1,padding:'x'.repeat(65)},'/v1/nq/id/report')).status;
  result.checks.minor=(await request(s,await account(s,{ageBand:'16-17'}),'POST',A)).data;
  result.checks.shareOff=(await request(s,clients[1].auth,'POST',{kind:'a',khoa:A.khoa})).data;
  result.checks.noOtherPersonalKeys=!(await request(s,clients[6].auth)).data.ids.some(row=>Object.keys(row).some(k=>!['netId','kind','given','name','khoa'].includes(k)));
  save(base?'api-base.json':'api-branch.json',result);
  if(perf){
    for(const c of clients)await request(s,c.auth,'DELETE');
    while(clients.length<50)clients.push(await bot(s,{x:(clients.length%10)*2,z:Math.floor(clients.length/10)*2}));
    const metric=s.app.metrics.get('sim_tick_ms');
    const measure=async sharing=>{
      metric.resetWindow();const start={count:metric.count,sum:metric.sum,at:performance.now()};let bytes=0,polls=0,maxIds=0;
      for(let round=0;round<6;round++){
        const target=start.at+round*10000;
        if(performance.now()<target)await delay(target-performance.now());
        if(sharing)for(const c of clients){const r=await request(s,c.auth);assert.equal(r.status,200);bytes+=r.responseBytes+r.requestBytes;polls++;maxIds=Math.max(maxIds,r.data.ids.length);}
      }
      if(performance.now()<start.at+60000)await delay(start.at+60000-performance.now());
      return {durationMs:performance.now()-start.at,samples:metric.count-start.count,meanTickMs:(metric.sum-start.sum)/(metric.count-start.count),
        p50TickMs:metric.quantile(.5),p99TickMs:metric.quantile(.99),bytes,polls,maxIds,bytesPerPlayerMinute:bytes/50};
    };
    const without=await measure(false);
    for(const c of clients)assert.equal((await request(s,c.auth,'POST',S)).status,200);
    const sharing=await measure(true);
    result.perf={players:50,without,sharing,meanTickDeltaMs:sharing.meanTickMs-without.meanTickMs,scope:'HTTP JSON payload bytes; excludes HTTP/TLS headers, 6 polls/player/minute; same 50 idle protocol clients, real server tick histogram'};
  }
}catch(error){result.failure={message:error.message};process.exitCode=1;}
finally{
  save(base?'api-base.json':'api-branch.json',result);
  for(const c of clients)await c.close();await s?.app.stop();
}
