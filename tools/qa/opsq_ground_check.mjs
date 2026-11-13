// Pure capture checker. Coordinates and heights are millimetres in hit/state dictionaries.
export function checkGround(capture, {base} = {}) {
  const fails=[],counts=Object.fromEntries(Array.from({length:8},(_,i)=>['C'+(i+1),0]));
  const add=(rule,x,z,detail)=>{counts[rule]++;fails.push({rule,x,z,detail});};
  const [mx,mz,w,h]=capture.grid,land=(capture.landH??2)*1000;
  const read=(c,x,z)=>{const [a,b,n,k]=c.grid;if(x<a||z<b||x>=a+n||z>=b+k)return null;const s=c.states[c.cells[(z-b)*n+x-a]];return {flags:s[0],surface:s[1],foot:s[2],top:c.hits[s[3]],second:c.hits[s[4]]};};
  const inside=(P,x,z)=>{let value=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])value=!value;}return value;};
  const plaza=p=>!!p&&/^opera_plaza_(stone|border)$/.test(p.top?.material||'');
  const qh=p=>!!p&&(p.flags&16)!==0&&/qh_pave/.test(p.top?.material||'');
  const open=p=>!!p&&p.surface===0&&!(p.flags&12);
  let openSamples=0,plazaSamples=0,qhSamples=0;
  for(let z=mz;z<mz+h;z++)for(let x=mx;x<mx+w;x++){
    const p=read(capture,x,z),a=p.top,b=p.second;
    if(open(p)&&(p.flags&3)){openSamples++;if(!plaza(p)&&!qh(p))add('C1',x,z,'OPEN region/ring lacks granite or Quán Hoa inset');}
    if(plaza(p))plazaSamples++;if(qh(p))qhSamples++;
    if(open(p)&&(plaza(p)||qh(p))){
      for(const [dx,dz] of [[1,0],[0,1]]){const n=read(capture,x+dx,z+dz);if(!open(n)||!(plaza(n)||qh(n)))continue;const limit=qh(p)||qh(n)?30:5;if(Math.abs(a.y-n.top.y)>limit)add('C2',x,z,`adjacent height ${a.y}/${n.top.y}`);}
      if(plaza(p)&&(Math.abs(a.y-land-45)>2||Math.abs(p.foot-a.y)>5))add('C4',x,z,`granite/feet ${a.y}/${p.foot}`);
      if(qh(p)&&(p.foot>a.y+5||a.y-p.foot>25))add('C4',x,z,`Quán Hoa feet ${p.foot} vs ${a.y}`);
    }
    if(a&&b&&(a.mesh!==b.mesh||a.group!==b.group||a.material!==b.material)){
      const dy=a.y-b.y;
      if(dy<15)add('C3',x,z,`near coplanar ${a.mesh}/${b.mesh}: ${dy} mm`);
      else if(plaza(p)&&dy<30)add('C3',x,z,`under granite ${b.mesh}: ${dy} mm`);
    }
    if(base){const old=read(base,x,z),t=old?.top;const exempt=t&&(/lm_opera_square_paving|opera_sq_stone|^ground_local/.test(t.mesh)||(/^mrgm/.test(t.mesh)&&((t.y===land+45&&base.region?.quad&&inside(base.region.quad,x,z))||(t.y===land+60&&base.region?.disc&&Math.hypot(x-base.region.disc[0],z-base.region.disc[1])<=55))));if(t&&!exempt&&(a?.mesh!==t.mesh||a?.material!==t.material))add('C5',x,z,`${t.mesh}/${t.material} replaced by ${a?.mesh}/${a?.material}`);}
    if(plaza(p)&&open(p))for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const n=read(capture,x+dx,z+dz);if(n&&!plaza(n)&&!qh(n)&&open(n))add('C8',x,z,`free edge toward ${x+dx},${z+dz}`);}
    const r=Math.hypot(x-17,z-115);if(r>=5.5&&r<=8&&!plaza(p))add('C7',x,z,'fountain apron is not granite');
  }
  if(capture.tier===3)for(const p of capture.paving||[])if(p.castShadow)add('C6',null,null,p.mesh+' casts shadow');
  const f=capture.fountain;
  if(!f||!Number.isFinite(f.waterTop)||!Number.isFinite(f.copingTop)||!(f.waterTop<f.copingTop)||!f.down?.length)add('C7',17,115,'water must be below coping');
  for(const ray of f?.down||[])if(!/opera_fountain_(water|jet)/.test(ray.mesh))add('C7',ray.x,ray.z,'basin down-ray hit '+ray.mesh);
  return {ok:fails.length===0,fails,stats:{samples:w*h,openSamples,plazaSamples,qhSamples,counts}};
}
