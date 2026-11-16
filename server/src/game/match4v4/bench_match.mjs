// Local, network-free PGlite bench; real gateway bytes, worker and live 20 Hz
// sim. Test-only headroom explicitly opts into up to 8 channels / 16 matches.
// node server/src/game/match4v4/bench_match.mjs --dur 60 --out <owned path>
import fs from 'node:fs';
import os from 'node:os';
import {monitorEventLoopDelay} from 'node:perf_hooks';
import {startServer,FEATURES} from '../../main.js';
import {loadConfig} from '../../config.js';
import {nullLogger} from '../../log.js';
import {register} from './index.js';
import {Writer,encodeHello,encodeReady,encodeAction,encodeState,encodeMatchInput,decodeS2C} from '../../../../js/shared/codec.js';
import {S2C,CAPS,ACTION} from '../../../../js/shared/protocol.js';
import {MODE,PLAY_RADIUS} from '../../../../js/shared/constants.js';
import {packState} from '../../../../js/shared/quant.js';
import {SPAWNS} from '../../../../js/shared/spawns.js';
import {landOk,inStandZone} from '../../../../js/shared/move.js';
import {TUG,FIELD,toWorld} from '../../../../js/shared/match4v4/field.js';
import {M4_IN as I,M4_OUT as O,M4_EV as E} from '../../../../js/shared/match4v4/consts.js';
import {fromLo32,lo32} from '../../../../js/shared/match4v4/wire.js';
const args=Object.fromEntries(process.argv.slice(2).filter((_,i)=>i%2===0).map((k,i)=>[k.replace(/^--/,''),process.argv.slice(2)[i*2+1]]));
const duration=Number(args.dur||60),walkers=Number(args.n||1200),cases=(args.cases||'0,2,6,8,16').split(',').map(Number);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,ms=120000){const start=Date.now();while(!fn()){if(Date.now()-start>ms)throw new Error('bench setup deadline');await sleep(25);}}
async function run(count){
  // A fixed production crowd isolates incremental match work from AOI crowd
  // cost. The zero-match baseline retains all six groups as idle bowl walkers.
  const headroom=count>6,planned=Math.max(6,count),channels=Math.ceil(planned/2),spectatorN=planned*300,total=walkers+spectatorN+planned*8;
  const config=loadConfig({env:{},envFile:null,overrides:{NODE_ENV:'test',PGLITE_DIR:'memory',GAME_HOST:'127.0.0.1',ADMIN_HOST:'127.0.0.1',LOG_LEVEL:'silent',
    INVITE_REQUIRED:'false',CAPACITY:String(total+100),CHANNELS_MAX:String(channels),HP_VOICE_CREDENTIALS:'does-not-exist-m4-bench.json',HPW_NO_DEPLOY:'1'}});
  const features=FEATURES.map(([name,mod])=>[name,name==='game/match4v4'?{register:app=>register(app,{env:{HPW_LT4V4:'1'},test:true})}:mod]);
  const app=await startServer({config,features,log:nullLogger,ports:{game:0,admin:0}}),gw=app.get('gateway').handlers,w=new Writer(512),bots=[],groups=[],ids=[];
  let bytes=0,m4Bytes=0,judged=0,perfect=0,driver;const nonPerfect=[];
  const delay=monitorEventLoopDelay({resolution:10});
  try{
    await until(()=>app.get('match4v4').live());
    const setupAt=performance.now();
    for(let offset=0;offset<total;offset+=400){
      const n=Math.min(400,total-offset),rows=(await app.db.query(`INSERT INTO accounts(kind,age_band,play_seconds) SELECT 'full','18+',3600 FROM generate_series(1,${n}) RETURNING id`)).rows;
      const acc=rows.map(r=>r.id);ids.push(...acc);
      await app.db.query(`INSERT INTO characters(account_id,nickname,discriminator,display_name,appearance) SELECT a,'M4_${offset}_'||row_number() OVER(),1,'M4_${offset}_'||row_number() OVER(),decode('0000000000000000','hex') FROM unnest($1::uuid[]) a`,[acc]);
    }
    for(let i=0;i<total;i++){
      const c={id:i+1,ip:'127.0.0.1',origin:'',path:'/play',openedAt:Date.now(),data:null,closed:false,welcome:false,
        send(b){bytes+=b.length;if(b[0]===S2C.WELCOME)c.welcome=true;
          if(b[0]===S2C.MATCH_STATE){m4Bytes+=b.length;const m=decodeS2C(b);
            if(m.kind===O.TICK&&bots[i]?.match)bots[i].snapshot={vals:m.vals,serverMs:m.serverMs};
            if(m.kind===O.EVENT&&m.vals[0]===E.JUDGE){judged++;if(m.vals[2]===2)perfect++;else if(nonPerfect.length<32)nonPerfect.push({bot:i,seat:bots[i]?.seat,beat:m.vals[1],judgement:m.vals[2],dt:m.vals[3],serverMs:m.serverMs,snapshot:bots[i]?.snapshot});}}
          return 1;},cork(fn){fn();},bufferedAmount(){return 0;},close(code,reason){if(!c.closed){c.closed=true;c.closeCode=code;c.closeReason=reason;gw.close(c,code);}},terminate(){c.close(1006);}};
      const sp=SPAWNS[i%SPAWNS.length],theta=i*.61803398875*2*Math.PI;
      let p={x:sp.x+Math.sin(theta)*(30+i%230),z:sp.z+Math.cos(theta)*(30+i%230)};
      if(!landOk(p.x,p.z)||inStandZone(p.x,p.z)||Math.hypot(p.x,p.z)>PLAY_RADIUS-8)p=sp;
      bots.push({id:ids[i],conn:c,seq:0,stateSeq:0,point:p,home:{...p},match:false,seat:-1,lastBeat:-1,snapshot:null});
    }
    // Join at the normal spawns. Fixture placement AFTER HELLO uses the same
    // authoritative relocation path as gameplay and retains real AOI entities.
    for(let offset=0;offset<total;offset+=400){const part=bots.slice(offset,offset+400);
      for(const b of part){gw.open(b.conn);gw.message(b.conn,encodeHello(w,{proto:1,ticket:app.get('tickets').issue(b.id).ticket,tier:2}),true);}
      await until(()=>part.every(b=>b.conn.welcome||b.conn.closed));
      if(part.some(b=>b.conn.closed))throw new Error('benchmark join refused: '+JSON.stringify(part.filter(b=>b.conn.closed).map(b=>[b.conn.closeCode,b.conn.closeReason])));
    }
    for(const b of bots)gw.message(b.conn,encodeReady(w),true);
    for(const b of bots){b.s=app.get('sessions').get(b.id);app.get('serverMove').move(b.s,b.point);b.point={x:b.s.entity.x,z:b.s.entity.z};b.home={...b.point};}
    for(let j=0;j<planned;j++){
      const ch=1+(j>>1),slot=j%2,players=bots.slice(walkers+spectatorN+j*8,walkers+spectatorN+(j+1)*8),seats=[];
      for(let i=0;i<8;i++){const b=players[i];b.match=j<count;b.seat=i;b.point=TUG[slot].teams[i>>2][i%4];app.get('channels').move(b.s,ch,0);app.get('serverMove').move(b.s,b.point);seats.push({id:b.id,netId:b.s.entity.netId});}
      const spectators=bots.slice(walkers+j*300,walkers+(j+1)*300);
      for(let i=0;i<spectators.length;i++){const b=spectators[i];b.point=toWorld((i%30)-15,20+Math.floor(i/30)*.1);app.get('channels').move(b.s,ch,0);app.get('serverMove').move(b.s,b.point);}
      if(j<count)groups.push({ch,slot,players,seats});
    }
    // Walkers exercise STATE, spectators exercise real bowl AOI/cap/fanout.
    for(const b of bots)gw.message(b.conn,encodeAction(w,1,ACTION.CAPS,0,CAPS.SOCIAL1|CAPS.M4),true);
    await sleep(1200);
    for(const g of groups)app.get('match4v4').testHost.post({type:'testStart',authorized:true,channel:g.ch,slot:g.slot,mode:1,startAt:app.nowMs(),seats:g.seats});
    if(count)await until(()=>groups.every(g=>g.players.every(b=>b.s.inMatch4v4)));
    await sleep(350);
    for(const g of groups)for(const seat of [0,4]){
      const b=g.players[seat];gw.message(b.conn,encodeMatchInput(w,I.PACE,b.seq++,2,0,lo32(app.nowMs())),true);
    }
    const tick=app.metrics.get('sim_tick_ms'),worker=app.metrics.get('m4_worker_loop_ms');tick.resetWindow();worker.resetWindow();
    bytes=0;m4Bytes=0;judged=0;perfect=0;delay.enable();const start=performance.now(),epochStart=app.nowMs(),cpuStart=process.cpuUsage();
    let lastWalk=0;
    driver=setInterval(()=>{
      const now=app.nowMs();
      if(now-lastWalk>=65){lastWalk=now;
        for(let i=0;i<walkers;i++){
          const b=bots[i],phase=(now-epochStart)/1000+i*.1,p={x:b.home.x+Math.sin(phase)*2,z:b.home.z+Math.cos(phase)*2};
          if(!landOk(p.x,p.z)||inStandZone(p.x,p.z)||Math.hypot(p.x,p.z)>PLAY_RADIUS-2)continue;
          gw.message(b.conn,encodeState(w,{seq:b.stateSeq++&65535,clientMs:Math.trunc(performance.now())&65535,x:p.x,z:p.z,y:2,yaw:0,vx:1,vz:1,state:packState(MODE.WALK,0),corrEpoch:b.s.corrEpoch,vehicleRef:0}),true);
        }
      }
      for(const g of groups)for(const b of g.players){
        const s=b.snapshot;if(!s||!b.s.inMatch4v4)continue;const v=s.vals,team=b.seat>>2,period=[1200,900,700][v[5+team]],t0=fromLo32(v[11+team],now),from=v[13+team];
        const k=from+Math.floor((now-t0)/period),at=t0+(k-from)*period;
        if(k>=0&&k!==b.lastBeat&&now>=at&&now-at<100){b.lastBeat=k;gw.message(b.conn,encodeMatchInput(w,I.TAP,b.seq++&65535,k,0,lo32(at)),true);}
      }
    },5);
    await sleep(duration*1000);clearInterval(driver);driver=null;delay.disable();
    const seconds=(performance.now()-start)/1000,cpu=process.cpuUsage(cpuStart);
    return {matches:count,headroom,channels,walkers,walkersConnected:bots.slice(0,walkers).filter(b=>!b.conn.closed).length,
      closed:bots.filter(b=>b.conn.closed).map(b=>({code:b.conn.closeCode,reason:b.conn.closeReason})),spectators:spectatorN,players:count*8,ccu:app.get('sessions').count(),seconds,
      fixtureGroups:planned,setupMs:performance.now()-setupAt-seconds*1000,tick:{p95:tick.quantile(.95),p99:tick.quantile(.99)},worker:{p99:worker.quantile(.99)},
      eventLoopP99Ms:delay.percentile(99)/1e6,rssMiB:process.memoryUsage.rss()/1048576,egressBytesPerS:bytes/seconds,matchEgressBytesPerS:m4Bytes/seconds,
      judged,perfect,perfectRate:judged?perfect/judged:1,nonPerfect,cpuOneCorePercent:(cpu.user+cpu.system)/1000/(seconds*10),degrade:app.get('sim').level};
  }finally{if(driver)clearInterval(driver);delay.disable();await app.stop('match bench');}
}
const report={machine:{platform:process.platform,arch:process.arch,cpu:os.cpus()[0]?.model,node:process.version,tier:'n/a (server, no GPU)'},runs:[]};
for(const count of cases){const r=await run(count);report.runs.push(r);console.log('M4_BENCH '+JSON.stringify(r));if(args.out)fs.writeFileSync(args.out,JSON.stringify(report,null,2)+'\n');}
const base=report.runs.find(r=>r.matches===0),real=report.runs.find(r=>r.matches===6);
report.gates=base&&real?{tickP95:real.tick.p95<=base.tick.p95+1,tickP99:real.tick.p99<=base.tick.p99+2,workerP99:real.worker.p99<=5,perfect:report.runs.every(r=>r.perfectRate===1)}:null;
if(args.out)fs.writeFileSync(args.out,JSON.stringify(report,null,2)+'\n');console.log('M4_BENCH_GATES '+JSON.stringify(report.gates));
if(report.gates&&Object.values(report.gates).some(v=>!v))process.exitCode=1;
