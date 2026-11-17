import {fromLo32} from '../../../../js/shared/match4v4/wire.js';
import {moments,observe,stdev,clockFlagged} from '../../../../js/shared/match4v4/autotap.js';
import {M4_RULES as R} from '../../../../js/shared/match4v4/consts.js';
export const median = values => {const a=[...values].sort((a,b)=>a-b),i=a.length>>1;return !a.length?0:a.length%2?a[i]:(a[i-1]+a[i])/2;};
export function createJudge({lagMs=0,pongJitter=20,calibMs=0}={}) {
  const lags=[],claims=moments(),judged=moments();let smooth=Math.max(0,Math.min(R.lagMaxMs,lagMs)),seeded=lagMs>0,clockSkew=0,outliers=0;
  return {
    press(lo,recv){
      const claimed=fromLo32(lo,recv),bounded=Math.max(recv-R.lagMaxMs,Math.min(recv+R.claimFutureMs,claimed));
      if(bounded!==claimed)clockSkew++;
      let lag=recv-bounded;observe(claims,lag);
      const mid=median(lags);
      if(lags.length>=6&&Math.abs(lag-mid)>R.lagOutlierMs){lag=mid;outliers++;}
      // R6: judge from receive time minus a slow transport estimate. A single
      // claim can adjust that estimate by at most 2 ms (0.05 * 40 ms).
      if(!seeded){smooth=Math.max(0,lag);seeded=true;}
      const limited=Math.max(smooth-R.claimDeviationMs,Math.min(smooth+R.claimDeviationMs,lag));
      const t=recv-smooth-calibMs;
      smooth=Math.max(0,Math.min(R.lagMaxMs,smooth+.05*(limited-smooth)));
      lags.push(lag);if(lags.length>64)lags.shift();return t;
    },
    pong(rtt,jitter=pongJitter){if(Number.isFinite(rtt)&&rtt>=0){smooth=Math.min(R.lagMaxMs,rtt/2);seeded=true;}pongJitter=jitter;},
    calibrate(samples){calibMs=Math.max(-R.calibMs,Math.min(R.calibMs,median(samples.filter(v=>Math.abs(v)<=300))));return calibMs;},
    observe(dt,perfect){observe(judged,dt,perfect);},
    flagged:(perfectRate=.85)=>clockFlagged(claims,judged,pongJitter,perfectRate),
    stats(){const a=[...lags].sort((a,b)=>a-b);return {lagMedian:median(a),lagP90:a[Math.floor((a.length-1)*.9)]||0,jitter:stdev(claims)===Infinity?0:stdev(claims),clockSkew,outliers,smooth,calibMs};}
  };
}
