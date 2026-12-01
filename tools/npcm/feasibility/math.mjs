// Deterministic, dependency-free glTF math. Quaternions are XYZW; matrices column-major.
export const add = (a, b) => a.map((x, i) => x + b[i]);
export const sub = (a, b) => a.map((x, i) => x - b[i]);
export const mul = (a, b) => a.map((x, i) => x * b[i]);
export const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
export const unit = a => { const n = Math.hypot(...a); if (n < 1e-15) throw Error('zero vector'); return a.map(x => x / n); };
export const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
export const qinv = q => [-q[0], -q[1], -q[2], q[3]];
export function qmul(a, b) {
  const [x,y,z,w]=a,[X,Y,Z,W]=b;
  return unit([w*X+x*W+y*Z-z*Y, w*Y-x*Z+y*W+z*X, w*Z+x*Y-y*X+z*W, w*W-x*X-y*Y-z*Z]);
}
export function rotate(q, v) {
  const u=q.slice(0,3), t=cross(u,v).map(x=>2*x);
  return add(v,add(t.map(x=>q[3]*x),cross(u,t)));
}
export function arc(from, to) {
  const a=unit(from),b=unit(to),d=Math.max(-1,Math.min(1,dot(a,b)));
  if(d < -1+1e-10) { const axis=unit(cross(a,Math.abs(a[0])<.8?[1,0,0]:[0,1,0])); return [...axis,0]; }
  return unit([...cross(a,b),1+d]);
}
export const vangle = (a,b) => Math.acos(Math.max(-1,Math.min(1,dot(unit(a),unit(b))))) * 180 / Math.PI;
export const qangle = (a,b) => 2*Math.acos(Math.min(1,Math.abs(dot(unit(a),unit(b))))) * 180 / Math.PI;
export function slerp(a,b,t) {
  a=unit(a); b=unit(b); let d=dot(a,b);
  if(d<0){b=b.map(x=>-x);d=-d;}
  if(d>.9995)return unit(a.map((x,i)=>x+(b[i]-x)*t));
  const theta=Math.acos(Math.min(1,d)),s=Math.sin(theta);
  return a.map((x,i)=>(x*Math.sin((1-t)*theta)+b[i]*Math.sin(t*theta))/s);
}
export const identity = () => [1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
export function compose(p,q,s) {
  const [x,y,z,w]=unit(q),x2=x+x,y2=y+y,z2=z+z;
  return [(1-y*y2-z*z2)*s[0],(x*y2+w*z2)*s[0],(x*z2-w*y2)*s[0],0,
    (x*y2-w*z2)*s[1],(1-x*x2-z*z2)*s[1],(y*z2+w*x2)*s[1],0,
    (x*z2+w*y2)*s[2],(y*z2-w*x2)*s[2],(1-x*x2-y*y2)*s[2],0,...p,1];
}
export function matmul(a,b) {
  const m=Array(16).fill(0);
  for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)m[c*4+r]+=a[k*4+r]*b[c*4+k];
  return m;
}
export function decompose(m) {
  const s=[Math.hypot(...m.slice(0,3)),Math.hypot(...m.slice(4,7)),Math.hypot(...m.slice(8,11))];
  if(s.some(x=>x<1e-15))throw Error('singular transform');
  const a=m[0]/s[0],b=m[4]/s[1],c=m[8]/s[2],d=m[1]/s[0],e=m[5]/s[1],f=m[9]/s[2],g=m[2]/s[0],h=m[6]/s[1],i=m[10]/s[2];
  let q,t;
  if(a+e+i>0){t=Math.sqrt(1+a+e+i)*2;q=[(h-f)/t,(c-g)/t,(d-b)/t,t/4];}
  else if(a>e&&a>i){t=Math.sqrt(1+a-e-i)*2;q=[t/4,(b+d)/t,(c+g)/t,(h-f)/t];}
  else if(e>i){t=Math.sqrt(1+e-a-i)*2;q=[(b+d)/t,t/4,(f+h)/t,(c-g)/t];}
  else{t=Math.sqrt(1+i-a-e)*2;q=[(c+g)/t,(f+h)/t,t/4,(d-b)/t];}
  return {translation:m.slice(12,15),rotation:unit(q),scale:s};
}
export function fitLine(times, values) {
  const n=times.length,mt=times.reduce((a,b)=>a+b,0)/n,mv=values.reduce((a,b)=>a+b,0)/n;
  let cov=0,variance=0;
  for(let i=0;i<n;i++){cov+=(times[i]-mt)*(values[i]-mv);variance+=(times[i]-mt)**2;}
  const slope=variance>0?cov/variance:0; return {slope,intercept:mv-slope*mt};
}
