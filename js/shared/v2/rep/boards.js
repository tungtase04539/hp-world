import {freezeData, ruleError, ruleFunction} from '../econ.js';
import {BOARDS, jobBoardScore, shopBoardCount, voteAllowed} from '../rep.js';

// Each value is a G17 proposal; B1 tunes these without changing owner rules.
export const REP_PROPOSALS = freezeData({minShifts:20, top:100, refreshS:600});
const home = BOARDS.find(row => row.id === 'nice_home');
const id = value => typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,159}$/.test(value);
const week = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
const asc = (a,b) => a < b ? -1 : a > b ? 1 : 0;
function ranked(rows, metrics, key) {
  const score = (a,b) => { for (const metric of metrics) { const n=b[metric]-a[metric]; if(n)return n; } return 0; };
  rows.sort((a,b) => score(a,b) || asc(a[key],b[key]));
  let rank=1;
  return freezeData(rows.map((row,i) => { if(i && score(rows[i-1],row))rank=i+1; return {...row,rank}; }));
}
export const jobSkillRows = ruleFunction(histories => {
  if(!Array.isArray(histories))return ruleError('invalid_histories');
  const rows=[];
  for(const row of histories) {
    if(!id(row?.accountId))return ruleError('invalid_history');
    const score=jobBoardScore(row.shifts);
    if(score.ok===false)return score;
    if(score.sampleCount>=REP_PROPOSALS.minShifts)rows.push({accountId:row.accountId,...score});
  }
  return ranked(rows,['meanQuality','shiftCount'],'accountId');
});
export const homeVoteRows = ruleFunction((votes,weekKey) => {
  if(!Array.isArray(votes)||!week(weekKey))return ruleError('invalid_votes');
  const counts=new Map();
  for(const vote of votes)if(vote?.weekKey===weekKey && vote.counted!==false && id(vote.target))
    counts.set(vote.target,(counts.get(vote.target)||0)+1);
  return ranked([...counts].map(([accountId,votes])=>({accountId,votes})),['votes'],'accountId');
});
export const shopRows = ruleFunction((perShop,weekKey) => {
  if(!Array.isArray(perShop)||!week(weekKey))return ruleError('invalid_shops');
  const rows=[];
  for(const row of perShop) {
    if(!id(row?.shopId)||!id(row.ownerId))return ruleError('invalid_shop');
    const score=shopBoardCount(row.visits,{weekKey});
    if(score.ok===false)return score;
    rows.push({shopId:row.shopId,ownerId:row.ownerId,...score});
  }
  return ranked(rows,['weighted','customers'],'shopId');
});
export const collectorRows = ruleFunction(rows => {
  if(!Array.isArray(rows))return ruleError('invalid_collectors');
  const clean=[];
  for(const row of rows) {
    if(!id(row?.accountId)||!Number.isFinite(row.confirmedPct)||row.confirmedPct<0||row.confirmedPct>100||
       !Number.isSafeInteger(row.rareItems)||row.rareItems<0)return ruleError('invalid_collector');
    clean.push({accountId:row.accountId,confirmedPct:row.confirmedPct,rareItems:row.rareItems});
  }
  return ranked(clean,['confirmedPct','rareItems'],'accountId');
});
export const voteCheck = ruleFunction(({votes,voter,target,weekKey,trust,voterDevices,targetDevices,deviceVotes,visited}={}) => {
  if(!Array.isArray(votes)||!id(voter)||!id(target)||!week(weekKey))return ruleError('invalid_vote');
  const allowed=voteAllowed(votes,voter,target,weekKey,{trust,sameDevice:false});
  if(!allowed && voter===target)return ruleError('self_vote');
  if(!allowed && (!Number.isFinite(trust)||trust<home.minTrust))return ruleError('trust_required');
  if(visited!==true)return ruleError('not_visited');
  const devices=Array.isArray(voterDevices)?voterDevices.filter(d=>typeof d==='string'&&d.length):[];
  if(!devices.length)return ruleError('device_unknown');
  const shared=other=>Array.isArray(other)&&other.some(d=>devices.includes(d));
  if(shared(targetDevices))return ruleError('same_device');
  if(Array.isArray(deviceVotes)&&deviceVotes.some(v=>v?.voter!==voter&&v.target===target&&v.weekKey===weekKey&&
      v.counted!==false&&shared(v.voterDevices)))return ruleError('same_device');
  if(votes.some(v=>v?.voter===voter&&v.target===target&&v.weekKey===weekKey))return ruleError('already_voted');
  return allowed?freezeData({ok:true}):ruleError('limit_reached');
});
