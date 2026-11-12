import { freezeData, ruleError, ruleFunction } from './econ.js';
import { vnDay } from './clock.js';
import { abnormalFlags } from './receipt_flags.js';

export const BOARDS = freezeData([
  {id:'job_skill',scope:'job',metrics:['mean_quality_last_20_valid','valid_shift_count'],excludeAbnormal:true,owner:'G17'},
  {id:'busy_shop',scope:'week',metrics:['quality_weighted_customers'],playerLimit:2,minTrust:1,owner:'G17'},
  {id:'nice_home',scope:'week',metrics:['eligible_votes'],voterLimit:3,minTrust:1,owner:'G17'},
  {id:'collector',scope:'all_time',metrics:['confirmed_so_pct','confirmed_rare_items'],confirmedOnly:true,owner:'G17'},
  {id:'strongest_club',scope:'all_time',metrics:['cumulative_club_reputation'],reset:false,formWeeks:4,decorationSeasonWeeks:2,owner:'G17'},
]);
export const BOARD_SCHEMA = freezeData({id:BOARDS.map(b=>b.id),scope:['job','week','all_time'],metrics:'nonempty string array',owner:'G17'});
export const CUP_REWARD_SCHEMA = freezeData({decoration:'string|null',title:'string|null',reputationPoints:'nonnegative integer'});
// IDs and labels match CLUB_BRACKETS in js/shared/club_tournament.js.
export const WEEKLY_CUPS = freezeData({divisions:[{id:'rookie',title:{vi:'Tân binh',en:'Rookie'}},{id:'skilled',title:{vi:'Thạo nghề',en:'Skilled'}},{id:'expert',title:{vi:'Cao thủ',en:'Expert'}}],googleLinkRequired:true,closedCircuitSeparate:true,
  rows:[
    {kind:'job',weekdays:[1,2],rotation:['banh_da_cua','giao_hang','chup_anh','lai_cau'],score:'best_quality_in_contest_shift'},
    {kind:'fishing',weekdays:[3,4],score:'sum_three_heaviest',fishCount:3},
    {kind:'chess',weekdays:[5,6],score:'group_knockout'},
    {kind:'delivery_relay',weekdays:[0],score:'total_time_and_quality',legs:4},
  ],rewards:Object.fromEntries(['job','fishing','chess','delivery_relay'].map(kind=>[kind,{decoration:null,title:null,reputationPoints:25}]))});
const quality=n=>Number.isFinite(n)&&n>=.8&&n<=1.25;
const id=s=>typeof s==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,159}$/.test(s);
const week=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s);
export const jobBoardScore = ruleFunction(shifts => {
  if(!Array.isArray(shifts))return ruleError('invalid_shifts');
  const valid=shifts.filter(s=>s?.valid===true&&s.abnormal!==true&&(!s.flags||Array.isArray(s.flags)&&!abnormalFlags(s.flags).length)&&quality(s.quality)),sample=valid.slice(-20);
  return freezeData({meanQuality:sample.length?sample.reduce((n,s)=>n+s.quality,0)/sample.length:0,shiftCount:valid.length,sampleCount:sample.length});
});
/** One shop's visits, oldest first; repeated receipt IDs never count twice. */
export const shopBoardCount = ruleFunction((visits,{weekKey}={}) => {
  if(!Array.isArray(visits)||!week(weekKey))return ruleError('invalid_visits');
  const seen=new Set(),players=new Map();let customers=0,weighted=0,npcs=0,playerVisits=0;
  for(const v of visits){
    if(!v||v.weekKey!==weekKey||!id(v.id)||seen.has(v.id)||!quality(v.quality))continue;seen.add(v.id);
    if(v.kind==='player'){
      if(!id(v.customerId)||!id(v.ownerId)||v.customerId===v.ownerId||v.sameDevice!==false||!Number.isFinite(v.trust)||v.trust<1)continue;
      const count=players.get(v.customerId)||0;if(count>=2)continue;players.set(v.customerId,count+1);playerVisits++;
    }else if(v.kind==='npc')npcs++;else continue;
    customers++;weighted+=v.quality;
  }
  return freezeData({customers,weighted,players:playerVisits,npcs});
});
export const voteAllowed = ruleFunction((votes,voter,target,weekKey,{trust,sameDevice}={}) => {
  if(!Array.isArray(votes)||!id(voter)||!id(target)||!week(weekKey)||!Number.isFinite(trust)||trust<1||sameDevice!==false||voter===target)return false;
  return votes.filter(v=>v?.voter===voter&&v.weekKey===weekKey&&v.counted!==false).length<3;
});
export const cupForDay = ruleFunction((table,vnWeekday) => {
  if(!Number.isInteger(vnWeekday)||vnWeekday<0||vnWeekday>6||!Array.isArray(table?.rows))return ruleError('invalid_cup_day');
  const rows=table.rows.filter(r=>r.weekdays?.includes(vnWeekday));return rows.length===1?freezeData(structuredClone(rows[0])):ruleError('invalid_cup_schedule');
});
export const cupReward = ruleFunction((table,kind) => {
  const r=table?.rewards?.[kind];
  if(!r||Object.keys(r).length!==3||Object.keys(r).some(k=>!Object.hasOwn(CUP_REWARD_SCHEMA,k))||!Number.isSafeInteger(r.reputationPoints)||r.reputationPoints<0||!(r.decoration===null||id(r.decoration))||!(r.title===null||id(r.title)))return ruleError('invalid_cup_reward');
  return freezeData(structuredClone(r));
});
export const weekKey = ruleFunction(nowMs => {
  if(!Number.isSafeInteger(nowMs)||nowMs<0)return ruleError('invalid_week_time');
  const date=new Date(`${vnDay(nowMs)}T00:00:00Z`),day=(date.getUTCDay()+6)%7;
  date.setUTCDate(date.getUTCDate()-day);return date.toISOString().slice(0,10);
});
