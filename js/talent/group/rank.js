import { disciplineDefinitions } from '../../../content/talent/group/catalog.js';
export const brackets = ['rookie','skilled','expert'];
const maxRank = (...values) => brackets[Math.max(...values.map(v=>brackets.indexOf(v)))];
export function rankFor({earnedPoints,modifiers={},rankFloor='rookie',discipline}) {
  const def = disciplineDefinitions.find(d=>d.id===discipline);
  if (!def || !Number.isInteger(earnedPoints) || earnedPoints<0 || earnedPoints>20 || !brackets.includes(rankFloor)) throw new TypeError('bad_payload');
  const effects = Array.isArray(modifiers) ? Object.fromEntries(modifiers.map(e=>[e.key,e.value])) : modifiers;
  if(!effects || typeof effects!=='object')throw new TypeError('bad_payload');
  const keys = discipline==='club_mixed' ? disciplineDefinitions.flatMap(d=>d.effectKeys) : def.effectKeys;
  // Fixed count effects are converted to their baseline advantage, not treated as percentages.
  const pct = key => key==='craft.batch_size' ? (effects[key]===5 ? 25:0)
    : key==='arts.pose_count' ? (effects[key]===5 ? 25:0) : Number(effects[key]??0);
  const values=keys.map(pct);
  if(values.some(v=>!Number.isFinite(v)||v<0))throw new TypeError('bad_payload');
  const power = Math.max(0,...values);
  const apex = def.branches.some(b=>effects[`role.${b}`]===true || effects[`role.${b}`]===b || effects[`role.${b}`]===1);
  return maxRank(earnedPoints>=14?'expert':earnedPoints>=6?'skilled':'rookie',apex||power>20?'expert':power>10?'skilled':'rookie',rankFloor);
}
export function partyRank(roster) {
  if (!roster.length || roster.some(m=>!brackets.includes(m.rank))) throw new TypeError('bad_payload');
  return maxRank(...roster.map(m=>m.rank));
}
// These are server configuration inputs; legacy authorities still adjudicate play.
export function competitionRules({discipline,modifiers={},longChess=false}) {
  if (!disciplineDefinitions.some(d=>d.id===discipline)) throw new TypeError('bad_payload');
  return {discipline,cashPrize:0,reward:'decoration',serverTiming:true,streetSpeedMultiplier:1,
    ...(discipline==='chess'?{clockSeconds:(longChess?300:180)*(modifiers['sport.clock_pct']?1.2:1),hints:false,engine:false,replayAfterGameOnly:true}:{}),
    ...(discipline==='tour'?{pauseRankedClock:false}:{}),
    ...(discipline==='photo'?{oneIdentityOneVote:true,selfVote:false,poseVoteWeight:1}:{}),
    ...(discipline==='cooking'?{boundSupplies:true,sellOutput:false}:{}),
    ...(discipline==='closed_race'?{standardVehicle:true,serverTrajectory:true,stabilityPct:modifiers['drive.closed_course_stability_pct']??0}:{}),
    ...(['rhythm','relay'].includes(discipline)?{timingWindowMs:modifiers['sport.rhythm_window_pct']===20?216:180,orderedHandover:discipline==='relay'}:{}),
    ...(discipline==='shuttle'?{timingWindowMs:modifiers['sport.shuttle_window_pct']===25?300:240}:{}),
    ...(discipline==='cooking'?{timingWindowMs:modifiers['craft.cook_window_pct']===20?240:200,batchSize:modifiers['craft.batch_size']===5?5:4}:{}),
    ...(discipline==='performance'?{timingWindowMs:modifiers['arts.beat_window_pct']===25?200:160}:{}),
    modifiers:structuredClone(modifiers)};
}
