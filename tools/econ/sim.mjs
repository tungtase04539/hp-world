// CPU-only, deterministic demo model. No servers, browser, database or GPU.
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {jobWage,jobLevel} from '../../js/shared/jobs3.js';
import {CLOTHES,VEHICLES,TIERS,SPIN_PRICE,drawPrize} from '../../js/shared/economy.js';
import {FURNITURE} from '../../js/shared/home.js';
import {FISH,GEAR,FISH_DAILY_CAP} from '../../js/shared/life2.js';
import {DISHES,QUAN_DAILY_CAP,QUAN_INGREDIENT_PRICE,QUAN_NPC_INTERVAL_MS} from '../../js/shared/quan.js';

const read=p=>JSON.parse(fs.readFileSync(new URL('../../'+p,import.meta.url),'utf8'));
const balance=read('content/dot3q/balance.json');
const meanMoney=p=>{const q=read(p).quests;return q.reduce((s,q)=>s+(q.rewards?.money??0),0)/q.length;};
const dailyMoney=meanMoney('content/dot3q/daily.json'),weeklyMoney=meanMoney('content/dot3q/weekly.json');
export const PROFILES=[{id:'light',name:'Nhẹ',minutes:30},{id:'medium',name:'Vừa',minutes:120},{id:'grind',name:'Cày',minutes:240}];
export const COSTS={outfit:CLOTHES[0].price,furniture:FURNITURE.find(i=>i.id==='home_chair').price,
  furnitureSet:FURNITURE.reduce((s,i)=>s+i.price,0),stall:QUAN_INGREDIENT_PRICE*5,
  vehicles:TIERS.map((_,i)=>VEHICLES[0].price+TIERS.slice(1,i+1).reduce((s,t)=>s+t.price,0))};

// Each sold fish consumes one bait; a 500 purchase provides FIVE bait, not one.
// Stable cycling of species is a reproducible representative catch sequence, not RNG proof.
export function fishSales({minutes=5,cap=FISH_DAILY_CAP}={}){
  if(!Number.isFinite(minutes)||minutes<0||!Number.isSafeInteger(cap)||cap<0)throw new RangeError('bad_activity');
  let gross=0,count=0;
  for(let i=0;i<Math.floor(minutes*2);i++){
    const price=FISH[i%FISH.length].price;
    if(gross+price>cap)continue;
    gross+=price;count++;
  }
  return {gross,cost:Math.ceil(count/5)*GEAR.bait.price,count};
}
// NPC credits price-cost; the ingredient debit is ADDITIONAL in the current server.
export function stallSales({minutes=5,cap=QUAN_DAILY_CAP,dish=DISHES.find(d=>d.id==='lau_cua_dong')}={}){
  if(!Number.isFinite(minutes)||minutes<0||!Number.isSafeInteger(cap)||cap<0||!DISHES.includes(dish))throw new RangeError('bad_activity');
  const credit=dish.price-dish.cost;
  const count=Math.min(Math.floor(minutes*60000/QUAN_NPC_INTERVAL_MS),Math.floor(cap/credit));
  return {gross:count*credit,cost:count*QUAN_INGREDIENT_PRICE,count};
}
export function simulate({minutes=120,days=14,mode='mixed',quanCap=QUAN_DAILY_CAP,fishCap=FISH_DAILY_CAP,
  spend=false,paidSpins=0,seed=25,sideMinutes=10}={}){
  if(!Number.isSafeInteger(minutes)||minutes<0||!Number.isSafeInteger(days)||days<1||!['mixed','d1'].includes(mode)||
    !Number.isFinite(sideMinutes)||sideMinutes<0||!Number.isSafeInteger(paidSpins)||paidSpins<0||
    !Number.isSafeInteger(quanCap)||quanCap<0||!Number.isSafeInteger(fishCap)||fishCap<0)throw new RangeError('bad_scenario');
  let xp=0,wallet=balance.startMoney,source=wallet,sink=0,jobMinutes=0,next=0,misses=0,rng=seed>>>0,rodOwned=false;
  const owned=new Set(),rows=[],milestones={},purchases=[];
  const random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return Math.floor(rng/4294967296*10000);};
  const mark=(key,day,minute)=>{if(milestones[key]===undefined)milestones[key]={day,minute,...(key==='outfit'?{jobMinutes}:{})};};
  // Affordability is a separate saving lane. Never add these hypothetical purchases to the wallet.
  const affordable=(day,minute)=>{
    for(const [key,cost] of Object.entries(COSTS))if(key!=='vehicles'&&wallet>=cost)mark(key,day,minute);
    COSTS.vehicles.forEach((cost,i)=>{if(wallet>=cost)mark('vehicle'+i,day,minute);});
  };
  affordable(1,0);
  const pay=(amount)=>{if(wallet<amount)return false;wallet-=amount;sink+=amount;return true;};
  for(let day=1;day<=days;day++){
    const start=wallet,detail={job:0,fish:0,quan:0,quest:0,freeRefund:0,paidRefund:0,operating:0,purchases:0,spinCost:0};
    const side=mode==='mixed'?Math.min(sideMinutes,minutes):0;
    const contracts=Math.floor((minutes-side)/10);
    let earned=0;
    for(let n=1;n<=contracts;n++){
      const level=jobLevel(xp),band=level>=10?10:level>=5?5:1,gross=balance.salaries.shipper[band];
      const wage=jobWage({base:gross-1000,minutesWorked:n*10,earnedToday:earned,dailyCap:day<=3?balance.dailyCapFirst72h:balance.dailyCapLater});
      xp+=Math.floor(gross/1000);earned+=wage;detail.job+=wage;wallet+=wage;source+=wage;jobMinutes+=10;
      affordable(day,n*10);
    }
    if(mode==='mixed'){
      // Rod is a persistent purchase, once only, and requires cash before fishing.
      if(!rodOwned&&side>0&&pay(GEAR.rod.price)){detail.purchases+=GEAR.rod.price;rodOwned=true;}
      const fish=fishSales({minutes:rodOwned?side/2:0,cap:fishCap}),quan=stallSales({minutes:side/2,cap:quanCap});
      for(const [key,activity] of [['fish',fish],['quan',quan]]){
        if(wallet<activity.cost)continue;
        pay(activity.cost);detail.operating+=activity.cost;
        wallet+=activity.gross;source+=activity.gross;detail[key]+=activity.gross;
      }
    }
    detail.quest=Math.floor(dailyMoney*(minutes>=60?3:1)+(day%7===0?weeklyMoney*(minutes>=60?2:1):0));
    wallet+=detail.quest;source+=detail.quest;
    affordable(day,minutes);
    const spin=free=>{
      if(!free&&!pay(SPIN_PRICE))return;
      const prize=drawPrize('phuong',misses,random());
      misses=prize.rarity==='rare'?0:misses+1;
      const refund=owned.has(prize.id)?prize.duplicate:0;owned.add(prize.id);
      wallet+=refund;source+=refund;detail[free?'freeRefund':'paidRefund']+=refund;
      if(!free)detail.spinCost+=SPIN_PRICE;
    };
    spin(true);
    affordable(day,minutes);
    if(spend){
      // One real wallet: buy a chair and a five-portion starter stock, then sequential vehicle tiers.
      for(const [id,cost] of [['chair',COSTS.furniture],['stallStock',COSTS.stall]])if(!purchases.includes(id)&&pay(cost)){
        purchases.push(id);detail.purchases+=cost;mark('bought_'+id,day,minutes);
      }
      while(next<TIERS.length){const cost=next===0?VEHICLES[0].price:TIERS[next].price;if(!pay(cost))break;
        detail.purchases+=cost;mark('bought_vehicle'+next,day,minutes);next++;
      }
    }
    for(let i=0;i<paidSpins;i++)spin(false);
    if(source-sink!==wallet||wallet<0)throw new Error('unbalanced_simulation');
    rows.push({day,minutes,jobMinutes:contracts*10,sideMinutes:side,unallocatedMinutes:minutes-contracts*10-side,...detail,wallet,source,sink,netChange:wallet-start});
  }
  return {minutes,days,mode,spend,paidSpins,seed,quanCap,fishCap,milestones,rows,
    totals:{source,sink,wallet,netIssued:source-balance.startMoney-sink,sinkShare:sink/Math.max(1,source-balance.startMoney),
      sideCredits:rows.reduce((s,r)=>s+r.fish+r.quan,0),jobCredits:rows.reduce((s,r)=>s+r.job,0),
      jobMinutes,priceIndex:1,priceIndexMeaning:'Catalog prices fixed; this is not empirical inflation.'}};
}

export function buildReport(){
  const scenarios=[];
  for(const p of PROFILES)for(const mode of ['d1','mixed'])for(const spend of [false,true])
    scenarios.push({...p,...simulate({...p,mode,spend,paidSpins:spend?(p.id==='light'?0:1):0})});
  return {version:1,days:14,costs:COSTS,policy:{quanCap:QUAN_DAILY_CAP,fishCap:FISH_DAILY_CAP,previousQuanCap:30000},
    assumptions:{contractMinutes:10,sideMinutes:10,fishCycleSeconds:30,travel:'Optimistic nearby loop; sensitivity reserves 20/30 minutes instead.',
      startMoney:balance.startMoney,starter:'150k once; tutorial entitlements have no cash redemption.',
      wages:'shipper; no second-job bonus; job cost included in net wage; XP from gross.',
      freeSpin:'Actual seeded drawPrize, one theme, new inventory; never assume daily duplicate from day one.',
      outfit:'Direct-buy saving lane; a free spin can give a first outfit on day one.',
      unavailable:['TTTM','claw machine','amusement area','caught-fish ingredients for quan'],
      questDailyMean:dailyMoney,questWeeklyMean:weeklyMoney,
      questTiming:'Assumed overlap with job/exploration; no separate completion-time proof. Main/side/collection one-off rewards excluded.',
      zeroCash:['chess achievements','club merit items','starter entitlements','home ownership']},scenarios,
    comparison:[30000,QUAN_DAILY_CAP].map(quanCap=>simulate({quanCap})),
    extension21:simulate({days:21,spend:true,paidSpins:1}),
    sensitivity:[60,90,120].flatMap(minutes=>[10,20,30].map(sideMinutes=>({sideMinutes,...simulate({minutes,sideMinutes})}))),
    stress:{fish:fishSales({minutes:240}),quan:DISHES.map(dish=>({id:dish.id,...stallSales({minutes:240,dish})})),
      uncappedFish:fishSales({minutes:240,cap:Number.MAX_SAFE_INTEGER}),uncappedQuan:stallSales({minutes:240,cap:Number.MAX_SAFE_INTEGER}),
      paidSpinNetLoss:[SPIN_PRICE-Math.max(...CLOTHES.map(i=>i.duplicate)),SPIN_PRICE]}};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const report=buildReport(),out=new URL('../../phaseD/more/',import.meta.url);
  fs.mkdirSync(out,{recursive:true});fs.writeFileSync(new URL('ECON_BAL_SIM.json',out),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report.scenarios.map(s=>({profile:s.name,mode:s.mode,spend:s.spend,milestones:s.milestones,...s.totals})),null,2));
}
