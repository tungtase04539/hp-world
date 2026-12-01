// Pure real-millisecond envelope. No timer, random source or browser globals.
const smooth=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
function pulse(ms){return ms<=0?0:ms<40?smooth(ms/40):1-smooth((ms-40)/160);}
export function flashEnvelope(elapsedMs,seed=1){
  if(!Number.isFinite(elapsedMs)||elapsedMs<0)return 0;
  let h=(seed>>>0)^0x58423441;h=Math.imul(h^(h>>>16),0x7feb352d);h=(h^(h>>>15))>>>0;
  const secondStart=240+(h&255)/255*40,secondPeak=.30+((h>>>8)&255)/255*.15;
  return pulse(elapsedMs)+secondPeak*pulse(elapsedMs-secondStart);
}

/** Optional caller-owned driver; setFlash remains an immediate intensity setter.
 * Supply timestamps from the same real/server clock to trigger and update. */
export function createFlashDriver({sky2,seed=1}={}){
  if(typeof sky2?.setFlash!=='function')throw Error('Flash driver requires sky2.setFlash');
  let start=null,azimuth=0;
  return {
    trigger(nowMs,azimuthRad=0){if(!Number.isFinite(nowMs))throw Error('Flash timestamp must be finite');start=nowMs;azimuth=azimuthRad;sky2.setFlash(0,azimuth);},
    update(nowMs){const intensity=start===null?0:flashEnvelope(nowMs-start,seed);sky2.setFlash(intensity,azimuth);return intensity;},
  };
}
