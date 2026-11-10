// Historical denominators are not retroactively guessed. New samples carry their own version/capacity.
export function utilMetrics(lines,day) {
  let legacy=0,invalid=0;const rows=[];
  for(const line of lines) {
    const m=line.match(/^UTIL (\S+) vps1=(\d+)\/(\d+) vps2=(\d+)\/(\d+) lap=(\d+)\/(\d+) host=(-?\d+)\/(\d+) x20=(\d+) ready=(\d+)/);
    if(!m||!m[1].startsWith(day))continue;
    if(!/\bcapacity_v=1\b/.test(line)){legacy++;continue;}
    const utc=(line.match(/\butc=(\S+)/)||[])[1],at=Date.parse(utc),pairs=[[+m[2],+m[3]],[+m[4],+m[5]],[+m[6],+m[7]],[+m[8],+m[9]]];
    if(!Number.isFinite(at)||pairs.some(([used,cap])=>cap<1||used<0||used>cap)){invalid++;continue;}
    const used=+m[2]+ +m[4]+ +m[6],cap=+m[3]+ +m[5]+ +m[7];rows.push({at,used,cap,ratio:used/cap,nominalReady:+m[11]});
  }
  rows.sort((a,b)=>a.at-b.at);let observedHours=0,gaps=0;
  for(let i=1;i<rows.length;i++){const h=(rows[i].at-rows[i-1].at)/3600e3;if(h>0&&h<=1/3)observedHours+=h;else if(h>1/3)gaps++;}
  return {samples:rows.length,legacyExcluded:legacy,invalid,meanBoxUse:rows.length?rows.reduce((s,r)=>s+r.ratio,0)/rows.length:null,observedHours,gaps,
    lowUseNominalReadySamples:rows.filter(r=>r.ratio<.6&&r.nominalReady>0).length,lowUseNoNominalReadySamples:rows.filter(r=>r.ratio<.6&&r.nominalReady===0).length,
    coverage:'versioned samples only; ready counts VPS dependency-ready jobs, not RAM/quota/trust/GPU eligibility; sample counts are not saved slot-hours'};
}
