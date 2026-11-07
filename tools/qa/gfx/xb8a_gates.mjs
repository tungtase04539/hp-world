import {createHash} from 'node:crypto';

export const PROFILES=['T0','T1','T2M','T2','T3'];
export const hash=value=>createHash('sha256').update(value).digest('hex');

export function expectedCaptures(standard,matrix) {
  const expected=[];
  for(const profile of PROFILES) {
    for(const mode of ['on','off']) {
      const boot=`${mode}_${profile}`;
      for(const condition of ['day','night','fog'])for(const view of matrix)
        expected.push({boot,id:`${condition}-${view.id}`});
      if(mode==='on')expected.push({boot,id:'phone-night-night_tower'});
      if(mode==='off'&&['T1','T3'].includes(profile))for(const view of standard)
        expected.push({boot,id:`day-${view.id}`});
    }
    if(['T1','T3'].includes(profile))for(const mode of ['base','base2'])for(const view of standard)
      expected.push({boot:`${mode}_${profile}`,id:`day-${view.id}`});
  }
  return expected;
}

export function coverage(expected,boots) {
  const actual=new Set(boots.flatMap(b=>b.shots.map(s=>`${b.name}/${s.id}`)));
  const missing=expected.filter(s=>!actual.has(`${s.boot}/${s.id}`));
  return {expected:expected.length,captured:expected.length-missing.length,missing,
    duplicateRecords:boots.reduce((n,b)=>n+b.shots.length-new Set(b.shots.map(s=>s.id)).size,0)};
}

export function pixelDelta(A,B) {
  if(A.width!==B.width||A.height!==B.height)throw Error('Pixel dimensions differ');
  let diffPixels=0,maxDelta=0,sum=0;
  for(let i=0;i<A.data.length;i+=4) {
    let changed=false;
    for(let c=0;c<4;c++){const d=Math.abs(A.data[i+c]-B.data[i+c]);changed||=d>0;maxDelta=Math.max(maxDelta,d);sum+=d;}
    diffPixels+=Number(changed);
  }
  return {identical:diffPixels===0,diffPixels,maxDelta,meanAbs:sum/A.data.length};
}

export function assessParity(control,comparison,{preBaseline,settled,poseEqual}) {
  const exact=control.identical&&comparison.identical;
  const withinNoise=!control.identical&&comparison.diffPixels<=control.diffPixels&&
    comparison.maxDelta<=control.maxDelta&&comparison.meanAbs<=control.meanAbs;
  return {exact,toleranceAnnotated:!control.identical,
    noiseFloor:control.identical?null:{...control},
    label:preBaseline?'pre-XB8a decoded pixel parity':'harness noise',
    pass:!!(preBaseline&&settled&&poseEqual&&(exact||withinNoise))};
}

// Material/registration ownership, never the combined environment total, is
// used for XB8a's allowance. Full renderer keys remain in the evidence.
export function programOwner(program) {
  const key=program.cacheKey,owners=program.owners??[];
  if(/horizon-buildings-gfx2-v1/.test(key))return 'HLOD look';
  if(/horizon-(?:buildings|terrain|core)-v1/.test(key))return 'HLOD legacy';
  const ids=owners.map(o=>o.warmId).filter(Boolean).join(' ');
  if(owners.some(o=>o.subsystem==='cityx')||/cityx/i.test(ids))return 'CITYX';
  if(owners.some(o=>o.subsystem==='water')||/^HPWater/.test(program.name??''))return 'water';
  if(owners.some(o=>o.subsystem==='sky')||/^HPSky/.test(program.name??''))return 'sky';
  if(ids)return 'gfx2 warm/core';
  return 'other';
}

export function programDiff(on,off,limit) {
  const unique=list=>new Map(list.map(p=>[p.cacheKey,p]));
  const a=unique(on),b=unique(off);
  const extraKeys=[...a.values()].filter(p=>!b.has(p.cacheKey)).map(p=>({
    key:p.cacheKey,keySha256:hash(p.cacheKey),owner:programOwner(p),
    materialKeys:[...new Set((p.owners??[]).map(o=>o.key))],
    names:[...new Set([p.name,...(p.owners??[]).flatMap(o=>o.objects??[])].filter(Boolean))],
    warmIds:[...new Set((p.owners??[]).map(o=>o.warmId).filter(Boolean))],inOff:false,inOn:true,
  }));
  const hlodExtra=extraKeys.filter(p=>p.owner.startsWith('HLOD'));
  return {totalOn:a.size,totalOff:b.size,totalDelta:a.size-b.size,totalExtra:extraKeys.length,
    hlodExtra:hlodExtra.length,limit,extraKeys,
    pass:a.size>0&&b.size>0&&hlodExtra.length<=limit};
}

export function verdict(pass,complete=true) {return complete?(pass?'PASS':'FAIL'):'PARTIAL';}
