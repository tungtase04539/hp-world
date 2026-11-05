import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { JOB_XP_THRESHOLDS, jobLevel } from '../js/shared/jobs3.js';
import { CLOTHES, TIERS, VEHICLES, SPIN_PRICE } from '../js/shared/economy.js';
import { rankOf, jobXp, shiftPay, dailyCap, livingCostPerHour, counterShiftPay, tillAccrual, u18Boost } from '../js/shared/v2/econ.js';
import { passiveCap } from '../js/shared/v2/own.js';
const root=new URL('../',import.meta.url);
export function loadSimTables() {return Object.fromEntries(['economy','ranks','jobs','houses','shops','fleet','needs'].map(n=>[n,JSON.parse(fs.readFileSync(new URL(`content/v2/${n}.json`,root),'utf8'))]));}
const round=n=>Math.round(n*10000)/10000;
const between=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
const rng=seed=>{let n=seed>>>0;return()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};};
const profiles=[{id:'it',minutes:30},{id:'vua',minutes:120},{id:'cham',minutes:240,rotate:true},{id:'cham_decay',minutes:240},{id:'u18',minutes:60,u18:true},{id:'u18_noboost',minutes:60}];
const vehicleCost=VEHICLES[0].price+TIERS.reduce((n,t)=>n+t.price,0);
function milestones(t,p) {
  const costs={outfit:CLOTHES[0].price,basic:VEHICLES[0].price,kha:VEHICLES[0].price+TIERS[1].price,vip:VEHICLES[0].price+TIERS[1].price+TIERS[2].price,dai_gia:vehicleCost,apartment:t.houses.rows.find(r=>r.id==='apartment').buy,front:t.shops.places.find(r=>r.id==='front').buy,townhouse:t.houses.rows.find(r=>r.id==='townhouse').buy};
  let xp=0,wallet=t.economy.startMoney,minutes=0,minimum=wallet;
  const found={},rankHours={};
  for(let day=1;day<=400&&Object.keys(found).length<Object.keys(costs).length;day++) {
    let earned=0;
    for(let m=0;m<p.minutes;m++) {
      const rank=rankOf(jobLevel(Math.floor(xp)),{hasVenue:false});
      if(rank!=='hoc_viec'&&rankHours[rank]===undefined)rankHours[rank]=round(minutes/60);
      const pay=shiftPay(t.economy,{rank,seconds:60,quality:1,minutesWorkedToday:p.rotate?0:m,earnedToday:earned,dailyCap:dailyCap(t.economy,((day-1)*1440+m)*60000)});
      const living=livingCostPerHour(t.economy,rank)/60;
      wallet+=pay-Math.min(wallet+pay,living);earned+=pay;
      xp+=jobXp(t.economy,{minutes:1,quality:1,u18Minute:p.u18?m:null});minutes++;minimum=Math.min(minimum,wallet);
      for(const [id,cost] of Object.entries(costs))if(found[id]===undefined&&wallet>=cost)found[id]={day,hours:round(minutes/60)};
    }
  }
  return {milestones:found,rankHours,minimum:round(minimum)};
}
function ladderItems(t,queued) {
  const shop=t.shops,sim=shop.simulation;
  const items=[{id:'cart',cost:shop.places.find(r=>r.id==='cart').buy,action:'cart'},{id:'outfit',cost:CLOTHES[0].price}];
  // The main job's cart exists before its level-10 owner promotion.
  for(const vehicle of VEHICLES) {
    items.push({id:vehicle.id,cost:vehicle.price});
    for(const tier of TIERS.slice(1))items.push({id:`${vehicle.id}_${tier.id}`,cost:tier.price});
  }
  items.push({id:'apartment',cost:t.houses.rows.find(r=>r.id==='apartment').buy},
    {id:'upgrade_2',cost:shop.upgrades[0].price,action:'level',level:2},
    {id:'fleet_licence',cost:t.fleet.licencePrice},
    {id:'fleet_expansion',cost:sim.fleetExpansion});
  for(const vehicle of t.fleet.rows)items.push({id:`fleet_${vehicle.id}`,cost:vehicle.legacyVehicleId?VEHICLES.find(v=>v.id===vehicle.legacyVehicleId).price:vehicle.price,action:'fleet',kind:vehicle.id});
  // A stall can be rented while waiting for a front; its fee is already in net passive.
  items.push({id:'upgrade_3',cost:shop.upgrades[1].price,action:queued?'stall':'level',level:3});
  if(!queued)items.push({id:'front',cost:shop.places.find(r=>r.id==='front').buy,action:'front'},{id:'upgrade_4',cost:shop.upgrades[2].price,action:'level',level:4});
  items.push({id:'townhouse',cost:t.houses.rows.find(r=>r.id==='townhouse').buy});
  for(let i=0;i<sim.furnitureUnits;i++)items.push({id:`furniture_${i+1}`,cost:sim.furnitureUnitPrice});
  return items;
}
function ladder(t,p,queued,horizon=120) {
  const items=ladderItems(t,queued),account={shopLevel:1,shops:[],fleet:[]};
  let xp=0,wallet=t.economy.startMoney,next=0,finishDay=null,minutes=0,minimum=wallet;
  const totals={active:0,passive:0,living:0,purchases:0},daily=[],purchased=[];
  let eligibilityDay=null,day120=null,fallbacks=0;
  for(let day=1;day<=400&&(day<=horizon||finishDay===null);day++) {
    let earned=0,living=0,passive=0,spent=0;
    const collect=passiveCap(t,account,`2026-11-${String(1).padStart(2,'0')}`);
    wallet+=collect;passive+=collect;
    for(let m=0;m<p.minutes;m++) {
      const hasVenue=account.shops.length>0,rank=rankOf(jobLevel(Math.floor(xp)),{hasVenue});
      if(!eligibilityDay&&['tho_ca','chu'].includes(rank)&&hasVenue)eligibilityDay=day;
      const pay=shiftPay(t.economy,{rank,seconds:60,quality:1,minutesWorkedToday:p.rotate?0:m,earnedToday:earned,dailyCap:dailyCap(t.economy,((day-1)*1440+m)*60000)});
      wallet+=pay;earned+=pay;
      const cost=livingCostPerHour(t.economy,rank)/60;
      if(wallet<cost){fallbacks++;account.shops=account.shops.map(s=>({...s,open:false}));}
      const charged=Math.min(wallet,cost);wallet-=charged;living+=charged;
      xp+=jobXp(t.economy,{minutes:1,quality:1,u18Minute:p.u18?m:null});minutes++;
      while(next<items.length&&wallet>=items[next].cost) {
        const item=items[next++];wallet-=item.cost;spent+=item.cost;purchased.push({id:item.id,day});
        if(item.action==='cart')account.shops=[{place:'cart',open:true}];
        if(item.action==='level')account.shopLevel=item.level;
        if(item.action==='stall'){account.shopLevel=item.level;account.shops=[{place:'stall',open:true}];}
        if(item.action==='front')account.shops=[{place:'front',open:true}];
        if(item.action==='fleet')account.fleet.push({kind:item.kind,npcDriver:true});
        if(next===items.length)finishDay=day;
      }
      minimum=Math.min(minimum,wallet);
      if(!Number.isFinite(wallet)||wallet<0)throw Error('negative_balance');
    }
    if(day<=horizon){totals.active+=earned;totals.passive+=passive;totals.living+=living;totals.purchases+=spent;}
    if(day===120)day120={wallet:round(wallet),itemsLeft:items.length-next};
    if(day<=horizon)daily.push({day,active:earned,passive,living:round(living),wallet:round(wallet)});
  }
  return {totalCost:items.reduce((s,i)=>s+i.cost,0),items,finishDay,eligibilityDay,day120,minimum:round(minimum),fallbacks,totals:Object.fromEntries(Object.entries(totals).map(([k,v])=>[k,round(v)])),passiveRatio:round(totals.passive/totals.active),livingRatio:round(totals.living/totals.active),daily,purchased};
}
export function queueSim(t,results,seed,{observe}={}) {
  const sim=t.shops.simulation,random=rng(seed),zones=Object.keys(t.shops.counts.frontsByZone),players=[],queues=Object.fromEntries(zones.map(z=>[z,[]])),lots=[],waits=[],declines=[];
  for(const zone of zones)for(let n=0;n<t.shops.counts.frontsByZone[zone];n++)lots.push({id:`lot.${zone}.sim_${n}`,zone,holder:null,offer:null,absentFrom:null});
  for(let i=0;i<sim.queuePlayers;i++) {
    const r=random(),profile=r<sim.profileMix[0]?'it':r<sim.profileMix[0]+sim.profileMix[1]?'vua':'cham';
    const z1=Math.floor(random()*zones.length);let z2=Math.floor(random()*(zones.length-1));if(z2>=z1)z2++;
    players.push({id:`p${i}`,profile,eligible:results[profile].front.eligibilityDay,zones:[zones[z1],zones[z2]],holder:null,joined:null,obtained:false});
  }
  let checks=0,expired=0,accepted=0;
  const fail=msg=>{throw Error('queue_invariant:'+msg);};
  const back=(lot,day,reason)=>{const offer=lot.offer,q=queues[lot.zone],i=q.indexOf(offer.player);if(i<0)fail('missing_decliner');q.splice(i,1);q.push(offer.player);if(q.at(-1)!==offer.player)fail('decliner_not_back');declines.push({day,zone:lot.zone,reason});lot.offer=null;};
  for(let day=1;day<=sim.queueDays;day++) {
    const actions=[];
    for(const p of players)if(p.eligible===day){p.joined=day;for(const z of p.zones){queues[z].push(p);actions.push({kind:'join',account:p.id,zone:z});}}
    for(const lot of lots)if(lot.holder) {
      const p=lot.holder,prob=1-(1-sim.absenceProbability14Days[p.profile])**(1/14);
      if(lot.absentFrom===null&&random()<prob)lot.absentFrom=day;
      if(lot.absentFrom!==null&&day-lot.absentFrom>=14){actions.push({kind:'release',account:p.id,lot:lot.id});p.holder=null;lot.holder=null;lot.absentFrom=null;}
    }
    for(const lot of lots)if(lot.offer) {
      if(day>=lot.offer.expires){actions.push({kind:'decline',account:lot.offer.player.id,lot:lot.id});expired++;back(lot,day,'expired');}
      else if(day>=lot.offer.respondAt) {
        const p=lot.offer.player;
        if(random()<sim.acceptance) {
          actions.push({kind:'accept',account:p.id,lot:lot.id});
          if(p.holder)fail('second_front');p.holder=lot.id;lot.holder=p;
          waits.push({zone:lot.zone,days:day-p.joined});p.obtained=true;accepted++;
          for(const z of zones)queues[z]=queues[z].filter(q=>q!==p);
          for(const other of lots)if(other.offer?.player===p)other.offer=null;
        }else {actions.push({kind:'decline',account:p.id,lot:lot.id});back(lot,day,'declined');}
      }
    }
    for(const lot of lots)if(!lot.holder&&!lot.offer) {
      const p=queues[lot.zone].find(p=>!p.holder&&!lots.some(l=>l.offer?.player===p));
      if(p){lot.offer={player:p,start:day,expires:day+3,respondAt:day+1+Math.floor(random()*4)};actions.push({kind:'offer',lot:lot.id});}
    }
    const held=lots.filter(l=>l.holder).map(l=>l.holder.id);
    if(new Set(held).size!==held.length)fail('duplicate_holder');
    for(const lot of lots)if(lot.offer&&(day>=lot.offer.expires||lot.offer.expires-lot.offer.start!==3))fail('offer_expiry');
    for(const z of zones)if(new Set(queues[z].map(p=>p.id)).size!==queues[z].length)fail('duplicate_queue');
    checks++;
    if(observe)observe({day,actions,queues:Object.fromEntries(zones.map(z=>[z,queues[z].map(p=>p.id)])),lots:lots.map(l=>({id:l.id,holder:l.holder?.id??null,offer:l.offer?{accountId:l.offer.player.id,offeredDay:l.offer.start,expiresDay:l.offer.expires}:null}))});
  }
  const stats=values=>{const a=values.sort((a,b)=>a-b);return {served:a.length,mean:a.length?round(a.reduce((x,y)=>x+y,0)/a.length):null,median:a.length?a[Math.floor((a.length-1)/2)]:null,p90:a.length?a[Math.ceil(a.length*.9)-1]:null};};
  return {players:players.length,fronts:lots.length,days:sim.queueDays,checks,accepted,expired,declines:declines.length,overall:stats(waits.map(w=>w.days)),zones:Object.fromEntries(zones.map(z=>[z,stats(waits.filter(w=>w.zone===z).map(w=>w.days))])),unserved:players.filter(p=>!p.obtained).length,stillWaiting:players.filter(p=>p.joined!==null&&!p.obtained).length,assumptions:{mix:sim.profileMix,absenceProbability14Days:sim.absenceProbability14Days,acceptance:sim.acceptance,responseDelayDays:[1,4],rejoinAfterReclaim:false},pass:true};
}
export function runSim(tables,opts={}) {
  const t=structuredClone(tables),results={};
  for(const p of profiles)results[p.id]={minutes:p.minutes,rotate:!!p.rotate,...milestones(t,p),front:ladder(t,p,false),queued:ladder(t,p,true)};
  const gates=[],gate=(id,target,measured,pass)=>gates.push({id,target,measured,status:pass?'PASS':'FAIL'});
  const keys=['outfit','basic','kha','vip','dai_gia'],v=results.vua.milestones,targets=[2.8,1.6,6.7,13.8,38.7],days=[[2,2],[1,1],[3,4],[6,8],[14,21]];
  gate('a','Vừa hours ±10%; outfit 2–3h; vehicle days 1 / 3–4 / 6–8 / 14–21',Object.fromEntries(keys.map(k=>[k,v[k]])),keys.every((k,i)=>between(v[k]?.hours,targets[i]*.9,targets[i]*1.1)&&between(v[k]?.day,...days[i]))&&between(v.outfit.hours,2,3));
  const a2target={it:[6,4,14,28,78],cham:[1,1,2,4,10],u18:[3,2,7,14,38]};
  gate('a2','Ít/Chăm/U18 days max(10%,1 day); U18 ranks 4/18h ±10%',Object.fromEntries(['it','cham','u18','u18_noboost'].map(id=>[id,{days:keys.map(k=>results[id].milestones[k]?.day),ranks:results[id].rankHours}])),Object.entries(a2target).every(([id,ts])=>keys.every((k,i)=>Math.abs(results[id].milestones[k]?.day-ts[i])<=Math.max(1,ts[i]*.1)))&&between(results.u18.rankHours.tho,3.6,4.4)&&between(results.u18.rankHours.tho_ca,16.2,19.8));
  let ownerGross=0;for(let m=0;m<240;m++)ownerGross+=shiftPay(t.economy,{rank:'chu',seconds:60,quality:1,minutesWorkedToday:m,earnedToday:ownerGross,dailyCap:dailyCap(t.economy,100*86400000)});
  const cap=t.shops.passiveTotal;
  gate('b','350k/full Chăm decay day and 120-day passive/active ≤30%',{ownerGross,fullCap:cap,dayRatio:round(cap/ownerGross),profiles:Object.fromEntries(Object.entries(results).map(([id,r])=>[id,{front:r.front.passiveRatio,queued:r.queued.passiveRatio}]))},cap/ownerGross<=.3&&['cham','cham_decay'].every(id=>['front','queued'].every(l=>results[id][l].passiveRatio<=.3)));
  gate('c','120-day living/active gross 15–25% every profile and ladder',Object.fromEntries(Object.entries(results).map(([id,r])=>[id,{front:r.front.livingRatio,queued:r.queued.livingRatio}])),Object.values(results).every(r=>['front','queued'].every(l=>between(r[l].livingRatio,.15,.25))));
  gate('d','No negative balance in either pass or ladder at any minute',Object.fromEntries(Object.entries(results).map(([id,r])=>[id,Math.min(r.minimum,r.front.minimum,r.queued.minimum)])),Object.values(results).every(r=>r.minimum>=0&&r.front.minimum>=0&&r.queued.minimum>=0));
  const costs={front:results.vua.front.totalCost,queued:results.vua.queued.totalCost};
  const finish=Object.fromEntries(Object.entries(results).map(([id,r])=>[id,{front:r.front.finishDay,queued:r.queued.finishDay,front120:r.front.day120,queued120:r.queued.day120}]));
  gate('e','Totals 165M/120M ±2%; Chăm 95–130/70–100d; Vừa 170–260/125–200d; day120 ≤20M/65M while items remain',{costs,finish},between(costs.front,165e6*.98,165e6*1.02)&&between(costs.queued,120e6*.98,120e6*1.02)&&between(results.cham.front.finishDay,95,130)&&between(results.vua.front.finishDay,170,260)&&between(results.cham.queued.finishDay,70,100)&&between(results.vua.queued.finishDay,125,200)&&['cham','cham_decay'].every(id=>['front','queued'].every(l=>!results[id][l].day120.itemsLeft||results[id][l].day120.wallet<=(l==='front'?20e6:65e6))));
  const payArgs={rank:'chu',seconds:3600,quality:1,dailyCap:dailyCap(t.economy,100*86400000)},counter=[0,4,8,16,32,160].map(customers=>counterShiftPay(t.economy,{...payArgs,customers}));
  const shopAccount={shopLevel:4,shops:[{place:'front',open:true}],fleet:t.fleet.rows.map(r=>({kind:r.id,npcDriver:true}))},passive=passiveCap(t,shopAccount,'2026-11-02');
  let till=0;for(let m=0;m<1440;m++)till+=tillAccrual(t.shops,{cap:passive,till,minutes:1,customers:160,priceFactor:1.2,decor:2,reputation:2});
  gate('f','Customer flow never multiplies counter money; till ≤ passiveCap',{customers:[0,4,8,16,32,160],counter,expected:shiftPay(t.economy,payArgs),till,cap:passive},counter.every(n=>n===shiftPay(t.economy,payArgs))&&till<=passive);
  let same=true,xpBoost=0,xpPlain=0,compared=0;
  for(const rank of Object.keys(t.economy.rates))for(let m=0;m<t.economy.u18.dailyLimitMinutes;m++) {
    const args={rank,seconds:60,quality:1,minutesWorkedToday:m,earnedToday:0,dailyCap:dailyCap(t.economy,0)};
    same&&=shiftPay(t.economy,{...args,...u18Boost(t.economy,{playedMinutesToday:m})})===shiftPay(t.economy,args);compared++;
    xpBoost+=jobXp(t.economy,{minutes:1,quality:1,u18Minute:m});xpPlain+=jobXp(t.economy,{minutes:1,quality:1});
  }
  gate('g','U18 same-rank money unchanged each minute; only XP boosted',{compared,xpBoost,xpPlain},same&&xpBoost>xpPlain);
  const queue=queueSim(t,results,opts.seed??20261105);
  gate('h','Queue invariants each day; wait statistics advisory',queue,queue.pass&&queue.fronts===120&&queue.players===1000&&queue.checks===t.shops.simulation.queueDays);
  return {version:1,seed:opts.seed??20261105,assumptions:{job:'banh_mi_que',quality:1,modifiers:0,group:0,origin:false,horizon:120,ladderMaxDays:400,living:'Entire rank average; no separate rent/fuel/food charges',passive:'Utilisation 1; already net of place fees, ingredients, helper and driver wages; collect once daily',cham:'Rotate equal-rank jobs; no per-job decay',cham_decay:'Single job; real jobs3 decay',fleetLicence:'Transport-owner prerequisite omitted for the food bot',milestone:'No purchases or passive, no owner rank',xpThresholds:JOB_XP_THRESHOLDS,spinPriceReference:SPIN_PRICE},results,queue,gates,pass:gates.every(g=>g.status==='PASS')};
}
export function renderReport(r) {
  const lines=['# Economy simulation v2','', 'Generated by `node tools/economy_sim_v2.mjs`. Currency is game đ; days are real VN calendar days. No timestamps or external data.','', '| Gate | Target | Result | Measured |','|---|---|---|---|'];
  for(const g of r.gates)lines.push(`| ${g.id} | ${g.target} | ${g.status} | ${JSON.stringify(g.measured)} |`);
  lines.push('','| Profile | Milestone days (outfit/basic/Khá/VIP/Đại gia) | Rank hours (Thợ/Thợ cả) | Front / queued finish | Active / passive / living, 120 days (front) |','|---|---|---|---|---|');
  for(const [id,p] of Object.entries(r.results))lines.push(`| ${id} | ${['outfit','basic','kha','vip','dai_gia'].map(k=>p.milestones[k]?.day).join('/')} | ${p.rankHours.tho}/${p.rankHours.tho_ca} | ${p.front.finishDay??'>400'}/${p.queued.finishDay??'>400'} | ${p.front.totals.active}/${p.front.totals.passive}/${p.front.totals.living} |`);
  lines.push('','| Assumption | Value |','|---|---|');for(const [k,v]of Object.entries(r.assumptions))lines.push(`| ${k} | ${typeof v==='string'?v:JSON.stringify(v)} |`);
  lines.push('','| Finding | Value |','|---|---|',`| Vừa standalone apartment/front/townhouse day | ${['apartment','front','townhouse'].map(k=>r.results.vua.milestones[k]?.day).join('/')} |`,`| Ít passive/active, front | ${r.results.it.front.passiveRatio}; advisory, owner #26 gates Chăm only |`,`| Chăm decay finish gap, days | ${r.results.cham_decay.front.finishDay-r.results.cham.front.finishDay} |`,`| Queue right censoring | ${r.queue.unserved} unserved at day ${r.queue.days}; wait statistics include served players only |`);
  lines.push('','| Queue | Served | Mean wait | Median | p90 |','|---|---|---|---|---|');for(const [z,s]of Object.entries({overall:r.queue.overall,...r.queue.zones}))lines.push(`| ${z} | ${s.served} | ${s.mean} | ${s.median} | ${s.p90} |`);
  lines.push('','| Ladder item | Price |','|---|---|');for(const i of r.results.vua.front.items)lines.push(`| ${i.id} | ${i.cost} |`);
  return lines.join('\n')+'\n';
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href) {
  const report=runSim(loadSimTables()),dir=new URL('../docs/v2/',import.meta.url);fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(new URL('economy_sim_v2.json',dir),JSON.stringify(report,null,2)+'\n');fs.writeFileSync(new URL('ECONOMY_SIM.md',dir),renderReport(report));
  for(const g of report.gates)console.log(`${g.id}\t${g.status}\t${JSON.stringify(g.measured)}`);
  process.exitCode=report.pass?0:1;
}
