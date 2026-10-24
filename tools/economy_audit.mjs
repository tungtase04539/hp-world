import {randomInt} from 'node:crypto';
import fs from 'node:fs';
import {THEMES,drawPrize,PITY} from '../js/shared/economy.js';
const samples=100000;
const results=THEMES.map(theme=>{
  let naturalRare=0,awardedRare=0,forced=0,misses=0,maxRareGap=0;
  for(let n=0;n<samples;n++){
    const roll=randomInt(10000);if(roll<200)naturalRare++;
    const guaranteed=misses===PITY-1,prize=drawPrize(theme.id,misses,roll);
    if(guaranteed)forced++;
    if(prize.rarity==='rare'){awardedRare++;maxRareGap=Math.max(maxRareGap,misses+1);misses=0;}else misses++;
  }
  if(naturalRare<1600||naturalRare>2400||maxRareGap>PITY)throw new Error('audit_failed:'+theme.id);
  return {theme:theme.id,samples,naturalRare,naturalRate:naturalRare/samples,awardedRare,effectiveRate:awardedRare/samples,forced,maxRareGap};
});
fs.writeFileSync(new URL('../docs/economy/odds-audit.json',import.meta.url),JSON.stringify({rng:'node:crypto randomInt(10000)',catalogVersion:1,baseRareRate:.02,guarantee:50,results},null,2)+'\n');
console.table(results);
