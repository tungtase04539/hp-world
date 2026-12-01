import fs from 'node:fs';
import {threshold,levelFor,masteryFor} from '../../../js/shared/talent/core.js';
import {simulateTalent} from './model.mjs';
export function progressionMatrix(){
 const rows=[];
 for(const minutes of [30,120,240,360])for(const guild of [false,true]){
  const bonusPct=guild?75:0,dailyXp=Math.floor(minutes*5*(1+bonusPct/100));
  // The same neutral schedule and D1 ledger isolates the effect of XP itself.
  const solo=simulateTalent({minutes,stage:'zero',group:false});
  const together=simulateTalent({minutes,stage:'zero',group:guild});
  if(JSON.stringify(solo.ledger)!==JSON.stringify(together.ledger))throw Error('xp_minted_money');
  const xpTotal=dailyXp*14;
  rows.push({minutes,mode:guild?'four_same_guild':'solo',bonusPct,dailyXp,xpTotal,level:levelFor(xpTotal),mastery:masteryFor(xpTotal),daysToL5:Math.ceil(threshold(5)/dailyXp),daysToL10:Math.ceil(threshold(10)/dailyXp),daysToL20:Math.ceil(threshold(20)/dailyXp),walletControl:solo.totals.wallet,walletWithBonus:together.totals.wallet});
 }
 return {days:14,assumption:'All listed minutes are server-eligible; four same-guild players gives +75%; a full-role mission adds the remaining +25%. Account play limits still apply.',rows};
}
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(progressionMatrix(),null,2)+'\n');
