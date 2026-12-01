export const KIND_FACTORS=Object.freeze({inside:1,outside:.85,thigh:1,heel:.75,high:1,smash:1});
const clamp=(v,a,b)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:0));
export function judgeWindows(win,{kind='inside',windowPct=0}={}) {
  const f=KIND_FACTORS[kind]??1;
  return {perfect:Math.round(win.perfect*f),good:Math.round(win.good*f),ok:Math.round(win.ok*f*(1+clamp(windowPct,0,.25)))};
}
export function judge(dtMs,win,{kind='inside',windowPct=0,offsetMs=0}={}) {
  const errMs=dtMs-clamp(offsetMs,-80,80),a=Math.abs(errMs),w=judgeWindows(win,{kind,windowPct});
  return {grade:a<=w.perfect?'perfect':a<=w.good?'good':a<=w.ok?'ok':'miss',early:errMs<0,errMs};
}
export function shuttleHash(seed,seq) {
  let n=(seed^Math.imul(seq+1,0x9e3779b9))>>>0;n=Math.imul(n^(n>>>16),0x85ebca6b);n=Math.imul(n^(n>>>13),0xc2b2ae35);return (n^(n>>>16))>>>0;
}
// Quantized axial offsets (inside a disc, without trigonometry).
export function landingDeviation(seed,seq,grade) {
  const h=shuttleHash(seed,seq),r=grade==='ok'?600:grade==='good'?250:0;
  const x=r?(h%(2*r+1))-r:0,limit=Math.floor(Math.sqrt(r*r-x*x)),z=limit?((h>>>10)%(2*limit+1))-limit:0;
  return {xMm:x,zMm:z,timeMs:grade==='ok'?((h>>>16)%241)-120:0};
}
