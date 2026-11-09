// CPU image analysis, independent of WebGL. Coordinates are top-left image pixels.
// A fixed sky window must be supplied from the no-wire frame, never selected by
// the candidate's contrast. Missing wires stay in the denominator. Contrast is
// magnitude; signed contrast and brightening are also reported (legacy can be bright).
export function measureWireArt({on,off,width,height,lines,skyWindow}){
 if(on.length!==width*height*4||off.length!==on.length)throw Error('RGBA size mismatch');
 if(!skyWindow||skyWindow.length!==4)throw Error('explicit sky window required');
 const [x0,y0,x1,y1]=skyWindow,step=.25,radius=12;
 const luma=(data,x,y)=>{const i=(Math.max(0,Math.min(height-1,Math.round(y)))*width+Math.max(0,Math.min(width-1,Math.round(x))))*4;return (.2126*data[i]+.7152*data[i+1]+.0722*data[i+2])/255;};
 const samples=[];
 for(const line of lines){
  const [ax,ay]=line.a,[bx,by]=line.b,dx=bx-ax,dy=by-ay,length=Math.hypot(dx,dy);
  if(length<12)continue;
  const nx=-dy/length,ny=dx/length;
  // Three fixed cross-sections per segment; intersections are excluded geometrically.
  for(const fraction of [.25,.5,.75]){
  const x=ax+dx*fraction,y=ay+dy*fraction;
  if(x<x0+radius||x>x1-radius||y<y0+radius||y>y1-radius)continue;
  const distance=s=>{const [u,v]=s.a,[p,q]=s.b,vx=p-u,vy=q-v,t=Math.max(0,Math.min(1,((x-u)*vx+(y-v)*vy)/(vx*vx+vy*vy||1)));return Math.hypot(x-u-t*vx,y-v-t*vy);};
  if(lines.some(s=>s!==line&&distance(s)<radius+2))continue;
  const profile=[];
  for(let t=-radius;t<=radius;t+=step)profile.push(luma(off,x+nx*t,y+ny*t)-luma(on,x+nx*t,y+ny*t));
  const center=radius/step,central=profile.slice(center-4,center+5),peak=Math.max(...central.map(Math.abs));
  const signedContrast=central.reduce((s,c)=>s+c,0)/central.length,contrast=central.reduce((s,c)=>s+Math.abs(c),0)/central.length;
  const threshold=Math.max(2/255,peak*.1),coreThreshold=Math.max(2/255,peak*.5);
  const extent=level=>{let lo=center,hi=center;while(lo>0&&Math.abs(profile[lo-1])>level)lo--;while(hi<profile.length-1&&Math.abs(profile[hi+1])>level)hi++;return (hi-lo+1)*step;};
  // Include separated wings too: an outer halo cannot evade the gate merely
  // because a dark gap disconnects it from the central core.
  const support=profile.map((v,i)=>Math.abs(v)>threshold?i:-1).filter(i=>i>=0);
  const coreWidth=extent(coreThreshold),supportWidth=support.length?(support.at(-1)-support[0]+1)*step:0;
  samples.push({x,y,contrast,signedContrast,peak,coreWidth,supportWidth,haloRatio:supportWidth/coreWidth,brightening:Math.max(0,-Math.min(...profile)),profile});
  }
 }
 if(!samples.length)throw Error('empty isolated sky wire sample');
 return {width,height,skyWindow,sampleCount:samples.length,meanSignedCoreContrast:samples.reduce((s,x)=>s+x.signedContrast,0)/samples.length,meanCoreContrast:samples.reduce((s,x)=>s+x.contrast,0)/samples.length,maxHaloRatio:Math.max(...samples.map(x=>x.haloRatio)),maxBrightening:Math.max(...samples.map(x=>x.brightening)),samples};
}
