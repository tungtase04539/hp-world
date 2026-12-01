// Welford moments: calibrated signed deviations, one sample per judged beat.
export function moments() { return {n:0,mean:0,m2:0,perfect:0}; }
export function observe(s, dt, perfect = Math.abs(dt)<=80) {
  s.n++; const d=dt-s.mean; s.mean+=d/s.n; s.m2+=d*(dt-s.mean); if(perfect)s.perfect++; return s;
}
export const stdev = s => s.n>1?Math.sqrt(s.m2/(s.n-1)):Infinity;
export const flagged = s => s.n>=24 && (stdev(s)<7 || s.perfect/s.n>=.9 && stdev(s)<12);
// R6: claims with excessive variance compared with an independently observed
// transport baseline cannot quietly turn a receive-time miss into a perfect tap.
export const clockFlagged = (lag, judged, pongJitter=20, perfectRate=.85) => lag.n>=24 && judged.n>=24
  && judged.perfect/judged.n>=perfectRate && stdev(lag)>Math.max(40,pongJitter*3);
