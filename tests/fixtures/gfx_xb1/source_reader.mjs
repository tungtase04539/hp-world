// Independent distribution reader. It reads authoritative XD2 shapes, not the normalizer.
// Source paths are provenance only; probability and moment calculations use source JSON.
const num=x=>typeof x==='string'&&/^-?\d+(\.\d+)?$/.test(x)?+x:x;
function at(obj,path){for(const key of path.split('.')){if(obj==null)return undefined;obj=obj[key];}return obj;}
const normalCDF=x=>{const sign=x<0?-1:1,z=Math.abs(x)/Math.SQRT2,t=1/(1+.3275911*z);const erf=1-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-.284496736)*t+.254829592)*t*Math.exp(-z*z);return (1+sign*erf)/2;};
const phi=x=>Math.exp(-x*x/2)/Math.sqrt(2*Math.PI);
function expected(s,source,p){
 if(s===null||s===undefined)return null;
 if(typeof s!=='object')return {values:[s],weights:[1]};
 if(Array.isArray(s)&&s.length===2&&s.every(x=>typeof x==='number'))return {min:s[0],max:s[1],mean:(s[0]+s[1])/2};
 if(s.range)return {min:s.range[0],max:s.range[1],mean:(s.range[0]+s.range[1])/2};
 if(Array.isArray(s.values)&&!s.type)return {values:s.values,weights:s.values.map(()=>1)};
 const t=s.type||s.dist||s.d;
 if(t==='switch')return null;
 if(t==='perFloor')return expected(s.of,source,p);
 if(t==='per_door'&&s.values)return {values:Object.keys(s.values),weights:Object.values(s.values)};
 if(t==='by_subtype')s={values:s[p.subtype]||s.default,dist:'discrete'};
 if(t==='poisson'){
  let mean=s.mean;if(typeof mean==='string'){
   if(mean.includes('flats_top'))mean=parseFloat(mean)*p.flats_top;
   else {const m=mean.replace(/\s/g,'').match(/^([\d.]+)\+([\d.]+)\*(\w+)$/);if(!m)return null;mean=+m[1]+m[2]*p[m[3]];}
  }
  const weights=[Math.exp(-mean)];for(let i=1;i<=48;i++)weights.push(weights[i-1]*mean/i);weights[48]+=Math.max(0,1-weights.reduce((a,b)=>a+b,0));return {values:Array.from({length:49},(_,i)=>i),weights};
 }
 if(t==='palette'){const pal=source.palette[s.palette];return {values:pal.map(x=>x.c),weights:pal.map(x=>x.w??1)};}
 if(s.from==='subtypes.w')return {values:Object.keys(source.subtypes),weights:Object.values(source.subtypes).map(x=>x.w)};
 if(s.dist==='discrete'||s.dist==='w'){const v=s.values||s.v;return {values:Object.keys(v).map(num),weights:Object.values(v)};}
 if(t==='choice')return {values:s.values||s.v,weights:s.weightsBy?.[p[s.weightsKey]]||s.weights||s.w||(s.values||s.v).map(()=>1)};
 if(t==='int'||t==='uniform_int'){const min=s.min??s.a,max=s.max??s.b;return {values:Array.from({length:max-min+1},(_,i)=>min+i),weights:s.w||Array(max-min+1).fill(1)};}
 if(t==='bool'||t==='bernoulli'||s.p!==undefined){
  let prob=s.p;if(prob&&typeof prob==='object')prob=prob[p.programme]??prob[p.style];if(typeof prob==='string'){
   if(prob.startsWith('by street class:'))prob={avenue:.7,estate:.35,lane:.12}[p.streetContext||'estate'];
   else if(prob.startsWith('floorsTarget'))prob=p.tallSite?.7:.1;
   else {const parts=prob.replace(/\s/g,'').match(/^([\d.]+)\+([\d.]+)\*(\w+)$/);if(!parts)return null;prob=+parts[1]+parts[2]*p[parts[3]];}
  }
  return typeof prob==='number'?{values:[true,false],weights:[prob,1-prob]}:null;
 }
 if(['range','uniform','uni','u'].includes(t)){const min=s.min??s.a??s.v?.[0],max=s.max??s.b??s.v?.[1];return {min,max,mean:s.mode==null?(min+max)/2:(min+max+s.mode)/3,q:s.q||s.step||0};}
 if(t==='beta'){const min=s.min??0,max=s.max??1;return {min,max,mean:min+(max-min)*s.a/(s.a+s.b),q:s.q||0};}
 if(['normal','norm','n'].includes(t)){const mu=s.mu??s.v[0],sd=s.sd??s.v[1],min=s.min??s.a??s.v[2],max=s.max??s.b??s.v[3];const a=(min-mu)/sd,b=(max-mu)/sd;return {min,max,mean:min*normalCDF(a)+mu*(normalCDF(b)-normalCDF(a))+sd*(phi(a)-phi(b))+max*(1-normalCDF(b)),q:s.q||0};}
 return null;
}
function originFor(origin,spec,p){
 while(spec.type==='switch'){
  const key=String(p[spec.key]);if(origin&&typeof origin==='object')origin=origin[key];spec=spec.cases[key]||spec.cases.default;if(!spec)return null;
 }
 return typeof origin==='string'?origin:null;
}
// Grid reader consumes the design's weight expressions with only sums/products.
// It does not read canonical grid configuration or execute expression strings.
function weight(value,vars){
 if(typeof value==='number')return value;
 const terms=String(value).replace(/\s/g,'').replaceAll('-', '+-').split('+').filter(Boolean);
 return terms.reduce((sum,term)=>sum+term.split('*').reduce((product,part)=>{const n=Number(part);if(Number.isFinite(n))return product*n;const sign=part[0]==='-'?-1:1,key=sign<0?part.slice(1):part;if(!(key in vars))throw Error('Unknown grid term '+part);return product*sign*vars[key];},1),0);
}
const doorLawCache=new Map();
// Exact absorbing-state probabilities for the XD2 f456 reference's non-dock
// rule: reject adjacent positions, permit them after 40 rejected attempts.
// Duplicate accepted positions are self-loops, eliminated algebraically.
function nonDockDoorLaw(n,count){
 const key=n+':'+count;if(doorLawCache.has(key))return doorLawCache.get(key);
 if(n>12)throw Error('Independent door-law fixture supports at most 12 bays');
 const memo=new Map(),solve=(mask,rejections)=>{
  const bits=Array.from({length:n},(_,i)=>+(!!(mask&(1<<i)))),have=bits.reduce((a,b)=>a+b,0);
  if(have===count)return bits;
  if(rejections>40)return bits.map(v=>v||((count-have)/(n-have)));
  const state=mask*42+rejections;if(memo.has(state))return memo.get(state);
  const out=Array(n).fill(0);let loops=0;
  for(let i=0;i<n;i++){
   const allowed=!(mask&(1<<(i-1)))&&!(mask&(1<<(i+1)));
   if(allowed&&bits[i]){loops++;continue;}
   const next=allowed?solve(mask|(1<<i),rejections):rejections===40?solve(mask|(1<<i),41):solve(mask,rejections+1);
   for(let j=0;j<n;j++)out[j]+=next[j];
  }
  for(let j=0;j<n;j++)out[j]/=n-loops;memo.set(state,out);return out;
 };
 const result=solve(0,0);doorLawCache.set(key,result);return result;
}
function gridAccumulator(source){
 const groups=new Map();
 const add=(name,observed,probabilities)=>{let g=groups.get(name);if(!g){g={name,origin:name,n:0,observed:{},expected:{}};groups.set(name,g);}g.n++;g.observed[observed]=(g.observed[observed]||0)+1;for(const [key,p]of Object.entries(probabilities))g.expected[key]=(g.expected[key]||0)+p;};
 const normalized=entries=>{const total=entries.reduce((sum,[,p])=>sum+p,0);return Object.fromEntries(entries.map(([k,p])=>[k,p/total]));};
 let mix,height,colour;
 if(source.family==='port_warehouse'){
  mix=normalized(Object.entries(source.params.containerMix.values));height=normalized(Object.entries(source.params.stackHeight.values));
  const palette=source.palette[source.params.containerColour.palette];colour=normalized(palette.map(x=>[x.c,x.w??1]));
 }
 return {add(p){
 if(source.family==='collective_old'){
  const columns=p.flats_top,floors=p.floors,flat=p.flatStates;
  if(flat.length!==columns*floors)throw Error('flatStates dimensions differ from source grid');
  const ground=normalized(Object.entries(source.states.ground).map(([k,s])=>[k,weight(s.w,p)])),upper=normalized(Object.entries(source.states.upper).map(([k,s])=>[p.subtype==='gallery'&&k==='ORIG_BALC'?'CORR':k,weight(s.w,p)]));
  for(let floor=0;floor<floors;floor++)for(let col=0;col<columns;col++){
   let wanted=floor===0?ground:upper;
   if(floor>1){wanted=Object.fromEntries(Object.entries(upper).map(([k,v])=>[k,v*.65]));const previous=flat[(floor-1)*columns+col];wanted[previous]=(wanted[previous]||0)+.35;}
   add('flatStates.'+(floor?'upper':'ground')+':'+p.subtype,flat[floor*columns+col],wanted);
  }
 }
 if(source.family==='port_warehouse'){
   const n=p.bayCount,doors=p.doorPattern.filter(x=>x==='D').length,expectedDoors=p.subtype==='open_shed'?0:Math.max(1,Math.min(n-1,Math.round(n*p.doorRatio)));
   if(p.doorPattern.length!==n||doors!==expectedDoors)throw Error('doorPattern source count mismatch');
   // Dock rows draw a uniform subset; non-dock rows use the independent exact
   // rejection law above; open sheds have one deterministic state.
   const law=p.subtype==='open_shed'?null:p.dock?Array(n).fill(doors/n):nonDockDoorLaw(n,doors);
   for(let i=0;i<n;i++)add('doorPattern.'+p.subtype+':'+(p.dock?'dock':'noDock')+':'+i,p.doorPattern[i],!law?{O:1}:{D:law[i],W:1-law[i]});
   if(!p.yard)return;
   if(p.yardLayout.length!==p.yardRows)throw Error('yard row count mismatch');
   for(const row of p.yardLayout){const [kind,h,...colours]=row.split('/');add('yardLayout.kind',kind,mix);add('yardLayout.height',h,height);if(colours.length!==+h)throw Error('stack height mismatch');
    // Propagate the reference's one-redraw colour law, including its latent
    // previous pre-rust colour (rust does not reset that colour).
    let previous=null;
    for(const seen of colours){let next;
     if(!previous)next={...colour};else{const same=Object.entries(previous).reduce((sum,[k,p])=>sum+p*colour[k],0);next=Object.fromEntries(Object.entries(colour).map(([k,p])=>[k,p*(1-previous[k]+same)]));}
     add('yardLayout.colour',seen,{...Object.fromEntries(Object.entries(next).map(([k,p])=>[k,p*.88])),rust:.12});previous=next;
    }
   }
 }
 },finish(){return [...groups.values()].map(g=>({name:g.name,origin:g.name.startsWith('doorPattern.')?'subtypes.'+g.name.split('.')[1].split(':')[0]:g.origin,n:g.n,maxShareError:Math.max(...[...new Set([...Object.keys(g.observed),...Object.keys(g.expected)])].map(k=>Math.abs((g.observed[k]||0)-(g.expected[k]||0))/g.n)),limit:.02}));}};
}
function deviationAccumulator(source,name){
 const {minCount,pool}=source.rowGrammar.perHouseDeviations,fields=Object.entries(pool).filter(([,chance])=>typeof chance==='number');
 // Independent Poisson-binomial tail: P(item | total>=min), not a read of
 // the normalizer's finite subset enumeration.
 const tail=(probs,min)=>{let mass=[1];for(const chance of probs){const next=Array(mass.length+1).fill(0);mass.forEach((v,i)=>{next[i]+=v*(1-chance);next[i+1]+=v*chance;});mass=next;}return mass.reduce((sum,v,i)=>sum+(i>=min?v:0),0);};
 const denominator=tail(fields.map(([,chance])=>chance),minCount);
 const counts=fields.map(([field,chance])=>({field,n:0,wanted:chance*tail(fields.filter(([k])=>k!==field).map(([,q])=>q),minCount-1)/denominator}));
 let invalid=false;
 return {add(p){
  const values=p[name];for(const counter of counts)if(values.includes(counter.field))counter.n++;
  if(values.length<minCount||values.some(k=>!fields.some(([field])=>field===k)))invalid=true;
 },finish(n){
  let maxShareError=0;for(const counter of counts)maxShareError=Math.max(maxShareError,Math.abs(counter.n/n-counter.wanted));
  if(invalid)maxShareError=1;
  return {name,origin:'rowGrammar.perHouseDeviations',n,maxShareError,limit:.02};
 }};
}
export function checkFidelity(source,kit,samples,{pinned=[]}={}){
 const failures=[],metrics=[],unchecked=[],accumulators=[];let checked=0,sampleCount=0;
 for(const [name,spec]of Object.entries(kit.params)){
  if(pinned.includes(name)||spec.ctxOnly||name==='flatStates'||name==='doorPattern'||name==='yardLayout')continue;
  accumulators.push({name,spec,groups:new Map(),deviations:name==='deviations'&&source.rowGrammar?deviationAccumulator(source,name):null});
 }
 const grid=gridAccumulator(source);
 // The only traversal of the input. Accumulators keep counts, moments and
 // source-law descriptions; no complete sample escapes this iteration.
 // A lazy producer and this consumer can hold at most two samples at transfer.
 for(const p of samples){sampleCount++;
  for(const {name,spec,groups,deviations}of accumulators){
   if(deviations){deviations.add(p);continue;}
   if(p[name]===null)continue;const observed=Array.isArray(p[name])?p[name]:[p[name]];if(!observed.length)continue;
   const origin=source.neighbourKeys?'params.'+name:originFor(kit.paramSources[name],spec,p);if(!origin)continue;
   let s=at(source,origin),e=expected(s,source,p);
   if(source.family==='collective_old'&&name==='bayW'){const v=source.dims.bayW.by_subtype[p.subtype];e={values:v,weights:v.map(()=>1)};}
   if(source.family==='highrise_new'&&name==='bayW'){const v=source.dims.bayW[p.subtype]||source.dims.bayW.apartment;e={values:v,weights:v.map(()=>1)};}
   if(source.family==='port_warehouse'&&name==='bayL')e={values:source.dims.bayL.values,weights:source.dims.bayL.values.map(()=>1)};
   if(source.family==='temple'&&name==='lift')e=expected(source.roofParams.lift[p.style],source,p);
   if(source.family==='temple'&&name==='axisSkewOn')e={values:[true,false],weights:[.1,.9]};
   if(source.family==='temple'&&name==='axisSkew')e={min:3,max:12,mean:7.5};
   if(source.family==='port_warehouse'&&name==='yard')e={values:[true,false],weights:p.industrialLanduse?[.9,.1]:[.3,.7]};
   if(source.family==='port_warehouse'&&name==='doorOpen')e={values:[true,false],weights:p.daytime?[.5,.5]:[.1,.9]};if(typeof s==='number'&&typeof p[name]==='boolean')e={values:[true,false],weights:[s,1-s]};
   if(name==='age'&&source.age?.byStyle){const off=source.age.byStyle[p.style]||0;const v=source.age.dist.v;e=expected({type:'normal',mu:v[0]+off,sd:v[1],min:Math.max(0,v[2]+off),max:Math.min(1,v[3]+off)},source,p);}
   if(source.family==='collective_old'&&name==='ext'){
    const off=(p.commercial>.8?.15:0)-(p.subtype==='panel'?.2:0),cdf=x=>{x=Math.max(0,Math.min(1,x));return 3*x*x-2*x*x*x;},values=Array.from({length:21},(_,i)=>i/20);
    e={values,weights:values.map((v,i)=>cdf(i===20?Infinity:v+.025-off)-cdf(i===0?-Infinity:v-.025-off))};
   }
   if(source.family==='highrise_new'&&name==='podium'&&Array.isArray(s))e={values:Array.from({length:s[1]-s[0]+1},(_,i)=>i+s[0]),weights:Array(s[1]-s[0]+1).fill(1)};
   if(source.family==='highrise_new'&&name==='floors'&&Array.isArray(s)){const values=Array.from({length:s[1]-s[0]+1},(_,i)=>i+s[0]);e={values,weights:values.map(x=>Math.exp(-(x-s[0])/8))};}
   if(!e&&origin==='subtypes')e={values:Object.keys(source.subtypes),weights:Object.values(source.subtypes).map(x=>x.w)};
   if(!e&&origin==='archetypes')e={values:Object.keys(source.archetypes),weights:Object.entries(source.archetypes).map(([k,x])=>source.contextWeights?.[p.context]?.[k]??x.w)};
   if(!e&&origin==='styles')e={values:Object.keys(source.styles),weights:Object.values(source.styles).map(x=>typeof x.share==='object'?x.share[p.ring]??x.share.core:x.w)};
   if(!e&&origin==='subkits.*.variants'){const v=source.subkits[p.subkit]?.variants;if(v)e={values:Object.keys(v),weights:Object.values(v).map(x=>x.w)};}
   if(!e&&origin==='programmes')e={values:Object.keys(source.programmes),weights:Object.values(source.programmes).map(x=>x.share)};
   if(!e&&name.startsWith('clutter.')){const rates={ac_unit:.35,laundry_pole:.45,plants:.4,bird_cage:.08};const rate=rates[name.split('.').at(-1)];if(rate!==undefined)e={values:[true,false],weights:[rate,1-rate]};}
   if(!e&&name.startsWith('balconyLife.')){const rate=name.endsWith('plants')?.45:.25;e={values:[true,false],weights:[rate,1-rate]};}
   if(!e)continue;
   // Bucket by source condition. Smooth pExpr is checked by its integrated expectation.
   const groupKey=origin+(name==='lift'?':'+p.style:s?.dist==='by_subtype'?':'+(s[p.subtype]?p.subtype:'default'):name==='age'&&source.age?.byStyle?':'+p.style:'');let g=groups.get(groupKey);
   if(!g){g={n:0,sum:0,min:Infinity,max:-Infinity,e,observed:new Map(),wanted:new Map(),origin:groupKey};groups.set(groupKey,g);}
   for(const value of observed){
   g.n++;g.sum+=typeof value==='number'?value:0;g.min=Math.min(g.min,typeof value==='number'?value:Infinity);g.max=Math.max(g.max,typeof value==='number'?value:-Infinity);
   if(e.values){const total=e.weights.reduce((a,b)=>a+b,0);for(let i=0;i<e.values.length;i++){const key=JSON.stringify(e.values[i]);g.wanted.set(key,(g.wanted.get(key)||0)+e.weights[i]/total);}const key=JSON.stringify(value);g.observed.set(key,(g.observed.get(key)||0)+1);}
   }
  }
  grid.add(p);
 }
 // Finalize in parameter order, then grid order, just as the array reader did.
 for(const {name,groups,deviations}of accumulators){
  if(deviations){const m=deviations.finish(sampleCount);metrics.push(m);checked++;if(m.maxShareError>.02)failures.push(m);continue;}
  if(!groups.size)unchecked.push(name);
  for(const g of groups.values()){
   const m={name,origin:g.origin,n:g.n};
   if(g.e.values){m.maxShareError=Math.max(...[...new Set([...g.wanted.keys(),...g.observed.keys()])].map(k=>Math.abs((g.observed.get(k)||0)/g.n-(g.wanted.get(k)||0)/g.n)));m.limit=.02;
    if(m.maxShareError>.02)failures.push({...m});
   }else{m.mean=g.sum/g.n;m.expectedMean=g.e.mean;m.min=g.min;m.max=g.max;m.range=[g.e.min,g.e.max];m.meanError=Math.abs(m.mean-m.expectedMean);m.limit=.02*(g.e.max-g.e.min);
    if(m.meanError>m.limit+1e-8||m.min<g.e.min-(g.e.q||0)/2-1e-8||m.max>g.e.max+(g.e.q||0)/2+1e-8)failures.push({...m});}
   checked++;metrics.push(m);
  }
 }
 const grids=grid.finish();metrics.push(...grids);checked+=grids.length;failures.push(...grids.filter(m=>m.maxShareError>.02));
 return {family:kit.family,samples:sampleCount,checked,unchecked,failures,metrics};
}
