// Wallet reconciliation is an aggregate credit observation, never a per-request bill.
export function costMetrics(samples,now=Date.now()) {
  const rows=samples.filter(s=>Number.isFinite(s.t)&&s.t>=now-24*3600e3&&s.t<=now).sort((a,b)=>a.t-b.t);
  let creditDecrease=0,boxHours=0,quotaIncrease=0,x20Hours=0,creditIntervals=0,quotaIntervals=0,recharges=0,resets=0,missing=0;
  const number=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
  for(let i=1;i<rows.length;i++) {
    const a=rows[i-1],b=rows[i],h=(b.t-a.t)/3600e3;
    if(h<=0||h>2){missing++;continue;}
    if(number(a.bal)&&number(b.bal)&&number(a.boxes)&&number(b.boxes)) {
      if(b.bal>a.bal)recharges++;else{creditDecrease+=a.bal-b.bal;boxHours+=h*(a.boxes+b.boxes)/2;creditIntervals++;}
    }else missing++;
    if(number(a.x20used)&&number(b.x20used)&&a.x20used<=100&&b.x20used<=100&&number(a.x20jobs)&&number(b.x20jobs)) {
      if(b.x20used<a.x20used)resets++;else{quotaIncrease+=b.x20used-a.x20used;x20Hours+=h*(a.x20jobs+b.x20jobs)/2;quotaIntervals++;}
    }else missing++;
  }
  return {at:new Date(now).toISOString(),credit_decrease:creditIntervals?creditDecrease:null,credit_unit:'provider_credit',credit_intervals:creditIntervals,
    apinew_credit_per_box_h:boxHours>1?creditDecrease/boxHours:null,box_h_24:boxHours,x20_h_24:x20Hours,
    x20_pct_per_job_h:x20Hours>1&&quotaIntervals?quotaIncrease/x20Hours:null,recharges,quota_resets:resets,missing_intervals:missing,
    // Clear legacy routing/comparison fields rather than publish an invented currency conversion.
    apinew_usd_per_box_h:null,apinew_dong_per_job_h:null,x20_85usd_dong_per_job_h:null,
    attributable:false,cost_route_eligible:false,reason:'shared wallet credits and subscription quota lack per-request billing/currency attribution'};
}
