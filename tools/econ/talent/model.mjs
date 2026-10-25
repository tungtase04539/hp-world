// TAL-BAL: contract model only. No fixture is imported by the game.
import fs from 'node:fs';
import {jobWage, jobLevel} from '../../../js/shared/jobs3.js';
import {TIERS, VEHICLES, CLOTHES, SPIN_PRICE, drawPrize} from '../../../js/shared/economy.js';
import {GEAR} from '../../../js/shared/life2.js';
import {DISHES, QUAN_INGREDIENT_PRICE} from '../../../js/shared/quan.js';
import {fishSales, stallSales, COSTS} from '../sim.mjs';

const read = p => JSON.parse(fs.readFileSync(new URL('../../../' + p, import.meta.url), 'utf8'));
const balance = read('content/dot3q/balance.json');
const story = read('content/dot3q/main.json').quests;
export const branches = ['trade','drive','craft','social','river','heritage','sport','arts'];
export const stages = ['zero','entry','middle','late','peak','two_peaks'];
export function levelAt(xp) {
  let level = 0;
  while (level < 20 && 100*(level+1)+10*(level+1)*level <= xp) level++;
  return level;
}
export function xpFor(minutes, group = false) {
  const base = Math.min(minutes,120)*5 + Math.min(Math.max(0,minutes-120),120);
  return Math.min(720, Math.floor(base*(group ? 1.25 : 1)));
}
export function baselineDue({distanceM, acceptedAt = 0}) {
  if (!Number.isFinite(distanceM) || distanceM < 0 || !Number.isFinite(acceptedAt)) throw Error('bad_route');
  return acceptedAt + Math.max(60000,distanceM/17.6*1000);
}

// Schedule is sequential. Travel is conservatively ineligible; no quest/job overlap.
export function simulateTalent({minutes=120, role='trade', stage='zero', seed=25,
  spend=false, tutorial=false, respec=false, roleMinutes=10, travelMinutes=5,
  contractMinutes=10, group=false, openingWallet=balance.startMoney, includeStory=true}={}) {
  if (![30,120,240].includes(minutes) || !branches.includes(role) || !stages.includes(stage) ||
      ![10,20].includes(roleMinutes) || ![1,10].includes(contractMinutes) ||
      !Number.isSafeInteger(travelMinutes) || travelMinutes<0 || travelMinutes>minutes ||
      !Number.isSafeInteger(seed) || !Number.isSafeInteger(openingWallet) || openingWallet<0 ||
      typeof includeStory!=='boolean') throw Error('bad_scenario');
  let wallet=openingWallet, jobXP=0, talentXP=0, rawXP=0, tutorialLeft=tutorial?60:0;
  let storyDone=0, rod=false, tier=0, rng=seed>>>0, misses=0, pending=null, trialDone=false;
  const ledger=[], rows=[], milestones={}, owned=new Set(), bought=new Set();
  const post=(day,source,amount,kind='source')=>{
    if (!Number.isSafeInteger(amount)||amount<0) throw Error('bad_money');
    if (kind==='sink' && wallet<amount) return false;
    wallet += kind==='source'?amount:-amount;
    const canonical=source.startsWith('quest3:')?'quest':source.startsWith('vehicle')?
      (source==='vehicle0'?'economy_buy':'economy_upgrade'):
      ({start:'start_money',job_shipper:'job_wage',fish:'life2_sell',quan:'quan_npc',
        'fish:materials':'life2_buy','quan:materials':'quan_ingredient','life2:rod':'life2_buy',
        'talent_role:meal_ingredients':'quan_ingredient',chair:'economy_buy',stock:'quan_ingredient',
        spin:'wheel_cost',free_refund:'wheel_duplicate',paid_refund:'wheel_duplicate',
        tutorial_verified:'tal_bal_model:tutorial_verified'})[source]??source;
    ledger.push({sourceId:`tal_bal:${ledger.length}`,day,source:canonical,modelSource:source,kind,amount,wallet});
    return true;
  };
  wallet=0; post(0,'start',openingWallet);
  const mark=(id,day)=>{milestones[id]??=day;};
  const affordability=day=>{
    COSTS.vehicles.forEach((cost,i)=>{if(wallet>=cost)mark(`afford_vehicle${i}`,day);});
    if(wallet>=CLOTHES[0].price)mark('afford_outfit',day);
  };
  affordability(0);
  for(let day=1;day<=14;day++) {
    let remaining=minutes, used=0, eligible=0, jobTime=0, roleTime=0, earned=0;
    const schedule=[];
    const allocate=(kind,duration,qualifies=true)=>{
      if(duration<0 || duration>remaining)throw Error('time_budget');
      schedule.push({kind,from:used,to:used+duration}); used+=duration;remaining-=duration;
      if(qualifies)eligible+=duration;
    };
    const tut=Math.min(tutorialLeft,remaining);
    if(tut){allocate('tutorial',tut);tutorialLeft-=tut;if(!tutorialLeft)post(day,'tutorial_verified',15000);}
    if(tutorial && !tutorialLeft)trialDone=true; // final trial included in the sixty minutes
    if(!tutorial && !trialDone && remaining>=1.5){allocate('trial',1.5);trialDone=true;}
    const travel=Math.min(travelMinutes,remaining);allocate('travel',travel,false);
    // Eighteen quest units at ten minutes each: exactly three hours, reward once per unit.
    while(includeStory && storyDone<story.length && remaining>=10){
      allocate('story',10);const q=story[storyDone++];post(day,'quest3:'+q.id,q.rewards?.money??0);
      if(storyDone===story.length)mark('story_complete',day);
    }
    const earnedPoints=levelAt(talentXP);
    // Stage is an allocation policy, never a free grant of levels/gates.
    const tierCosts=[1,3,5,7,10], tierLevels=[1,3,5,8,10];
    const maxTier=stage==='zero'?0:stage==='entry'?1:stage==='middle'?3:stage==='late'?4:5;
    let allocatedTier=0;
    for(let t=1;t<=maxTier;t++)if(earnedPoints>=tierCosts[t-1] && earnedPoints>=tierLevels[t-1] &&
      (t===1 ? trialDone : storyDone >= (t===5?18:t*3))) allocatedTier=t;
    if(respec && !pending && allocatedTier>0 && post(day,'talent_respec',30000,'sink')) {
      pending={requestedDay:day,readyDay:day+7};mark('respec_requested',day);
    }
    if(pending && day===pending.readyDay)mark('respec_ready',day);
    const twoPeaks=stage==='two_peaks' && earnedPoints===20 && storyDone===18;
    if(allocatedTier===5)mark('peak',day);
    if(twoPeaks)mark('two_peaks',day);
    // Non-wage roles replace work, not extra minutes. A meal consumes four real portions.
    if(allocatedTier===5 && remaining>=roleMinutes && !['trade','drive'].includes(role)) {
      const dish=DISHES.find(d=>d.id==='lau_cua_dong');
      if(role!=='craft' || post(day,'talent_role:meal_ingredients',4*QUAN_INGREDIENT_PRICE,'sink')) {
        allocate('role:'+role,roleMinutes);roleTime+=roleMinutes;
        if(role==='craft')schedule.at(-1).recipe={dishId:dish.id,portions:4,ingredientUnits:4};
      }
    }
    const side=Math.min(10,remaining);
    if(side && !rod && post(day,'life2:rod',GEAR.rod.price,'sink'))rod=true;
    allocate('fish',side/2,rod);allocate('quan',side/2);
    for(const [key,activity] of [['fish',fishSales({minutes:rod?side/2:0})],['quan',stallSales({minutes:side/2})]]) {
      if(post(day,key+':materials',activity.cost,'sink'))post(day,key,activity.gross);
    }
    while(remaining>=contractMinutes) {
      allocate('jobs3',contractMinutes);jobTime+=contractMinutes;
      const level=jobLevel(jobXP),band=level>=10?10:level>=5?5:1,gross=balance.salaries.shipper[band];
      const wage=jobWage({base:gross-1000,minutesWorked:jobTime,earnedToday:earned,
        dailyCap:day<=3?balance.dailyCapFirst72h:balance.dailyCapLater});
      post(day,'job_shipper',wage);earned+=wage;jobXP+=Math.floor(gross/1000);
    }
    allocate('idle',remaining,false);
    const dailyXP=xpFor(eligible,group);rawXP+=dailyXP;talentXP=Math.min(5800,rawXP);
    const spin=free=>{
      if(!free && !post(day,'spin',SPIN_PRICE,'sink'))return;
      rng=(Math.imul(rng,1664525)+1013904223)>>>0;
      const prize=drawPrize('phuong',misses,Math.floor(rng/4294967296*10000));
      misses=prize.rarity==='rare'?0:misses+1;
      if(owned.has(prize.id))post(day,free?'free_refund':'paid_refund',prize.duplicate);
      owned.add(prize.id);
    };
    spin(true);affordability(day);
    if(spend) {
      for(const [id,cost] of [['chair',COSTS.furniture],['stock',COSTS.stall]])
        if(!bought.has(id)&&post(day,id,cost,'sink'))bought.add(id);
      while(tier<TIERS.length && post(day,'vehicle'+tier,tier===0?VEHICLES[0].price:TIERS[tier].price,'sink'))mark('bought_vehicle'+tier++,day);
      if(minutes>30)spin(false);
    }
    const sources=ledger.filter(x=>x.kind==='source').reduce((n,x)=>n+x.amount,0);
    const sinks=ledger.filter(x=>x.kind==='sink').reduce((n,x)=>n+x.amount,0);
    if(sources-sinks!==wallet||used!==minutes||dailyXP>720)throw Error('reconciliation');
    rows.push({day,wallet,sources,sinks,schedule,jobMinutes:jobTime,roleMinutes:roleTime,eligibleMinutes:eligible,
      dailyXP,xp:talentXP,level:levelAt(talentXP),allocatedTier,twoPeaks,freeIncomePath:'shipper',
      spentPoints:twoPeaks?20:allocatedTier?tierCosts[allocatedTier-1]:0});
  }
  return {testOnly:true,apiVersion:1,catalogVersion:'talent-1',minutes,role,stage,seed,spend,tutorial,
    respec,roleMinutes,travelMinutes,contractMinutes,group,openingWallet,includeStory,rows,ledger,milestones,
    totals:{source:rows.at(-1).sources,sink:rows.at(-1).sinks,wallet,rawXP,xp:talentXP,points:levelAt(talentXP)},
    limits:['Contract model; no deployed TAL effects or service evidence.',
      '30-minute profile cannot finish a 60-minute tutorial on day one; carry to day two.',
      'Ten minutes per quest is a schedule assumption; rewards use real catalog.',
      'One-minute contract stress is a floor bound, not a claim all routes can run in one minute.',
      'Free income path is a model policy; requires real e2e verification.']};
}

export function buildMatrix() {
  const scenarios=[];
  for(const minutes of [30,120,240])for(const role of branches) {
    const lanes={};
    for(const stage of stages)for(const spend of [false,true]) {
      const key=stage+(spend?'_spend':'_save');
      const run=simulateTalent({minutes,role,stage,spend,tutorial:true,respec:true});
      lanes[key]={totals:run.totals,milestones:run.milestones};
    }
    scenarios.push({minutes,role,lanes});
  }
  const sensitivity=[];
  for(const seed of [1,25,891])for(const minutes of [30,120,240])
    for(const travelMinutes of [5,20,30])for(const roleMinutes of [10,20])
      for(const contractMinutes of [1,10]) {
        const run=simulateTalent({seed,minutes,travelMinutes,roleMinutes,contractMinutes,role:'river',stage:'peak',tutorial:true});
        sensitivity.push({seed,minutes,travelMinutes,roleMinutes,contractMinutes,totals:run.totals,milestones:run.milestones});
      }
  const wallets=scenarios.map(s=>s.lanes.peak_spend.totals.wallet).sort((a,b)=>a-b);
  return {testOnly:true,apiVersion:1,catalogVersion:'talent-1',scenarios,sensitivity,
    scenarioP50:(wallets[11]+wallets[12])/2, p50Meaning:'Median of 24 chosen scenarios, not a player population percentile.',
    integrationAccepted:false};
}
