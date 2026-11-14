// Browser-only real-font raster metrics. Mask is a paired pixel difference.
const linear=v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4;
export const luminance=(r,g,b)=>.2126*linear(r)+.7152*linear(g)+.0722*linear(b);
const noText=c=>new Proxy(c,{get(t,k){if(k==='fillText'||k==='strokeText')return()=>{};const v=t[k];return typeof v==='function'?v.bind(t):v;},set(t,k,v){t[k]=v;return true;}});
export function percentile(a,p){a.sort((x,y)=>x-y);return a[Math.floor((a.length-1)*p)];}
export function comparePixels(a,b,width,height,inside=()=>true){
 const ink=[],disc=[];let x0=width,y0=height,x1=-1,y1=-1,maxRadius=0;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){const k=(y*width+x)*4;if(!inside(x,y)||!([0,1,2].some(j=>a[k+j]!==b[k+j])))continue;ink.push(luminance(a[k],a[k+1],a[k+2]));disc.push(luminance(b[k],b[k+1],b[k+2]));x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);maxRadius=Math.max(maxRadius,Math.hypot(x+.5-width/2,y+.5-height/2));}
 const p05=ink.length?percentile(ink,.05):null,median=disc.length?percentile(disc,.5):null;
 return {maskPixels:ink.length,p05,median,contrast:ink.length?(median+.05)/(p05+.05):null,inkHeight:y1-y0+1,inkBounds:[x0,y0,x1,y1],radiusRatio:maxRadius/(width/2)};
}
export async function atlasMetrics({prefix='',revision='final',overrideEm=null,overrideBaseline=null,overrideScaleX=null,overrideInk=null,images=true}={}){
 const tex=await import(prefix+'/js/act3d/textures.js'),{PIECES,GLYPHS,side}=await import(prefix+'/js/shared/xiangqi.js');await tex.loadBoardFonts();await document.fonts.load('800 128px "Be Vietnam Pro"',Object.values(PIECES).join(' '));await document.fonts.ready;
 const rows=[],sheets=[];
 for(const size of [512,1024]){const cell=size/4,R=cell/2;
 for(const label of ['viet','han'])for(const night of [false,true]){
 const sheet=document.createElement('canvas');sheet.width=cell*7;sheet.height=cell*2;const sc=sheet.getContext('2d');
 for(const [i,key]of tex.FACE_KEYS.entries()){
  const options={piece:key,side:side(key),label,night,general:key.toLowerCase()==='k'},tiles=[];let em,baseline;
  for(const empty of [false,true]){const cv=document.createElement('canvas');cv.width=cv.height=cell;const actual=cv.getContext('2d'),ctx=new Proxy(actual,{get(t,k){if(k==='fillText'||k==='strokeText')return(...a)=>{if(empty)return;if(overrideBaseline!==null&&label==='viet')a[2]=R+R*overrideBaseline;if(k==='fillText'){em=parseFloat(t.font.split(' ')[1]);baseline=(a[2]-R)/R;}t.save();if(overrideScaleX!==null&&label==='viet'){t.translate(R,0);t.scale(overrideScaleX,1);a[1]-=R;}t[k](...a);t.restore();};const v=t[k];return typeof v==='function'?v.bind(t):v;},set(t,k,v){if(k==='font'&&overrideEm!==null&&label==='viet')v=v.replace(/[\d.]+px/,R*overrideEm+'px');if(overrideInk&&['fillStyle','strokeStyle'].includes(k)&&v==='#7A190F')v=overrideInk;t[k]=v;return true;}});
  tex.drawXiangqiFace(ctx,cell,{...options});tiles.push(cv);}
  const a=tiles[0].getContext('2d').getImageData(0,0,cell,cell).data,b=tiles[1].getContext('2d').getImageData(0,0,cell,cell).data,metrics=comparePixels(a,b,cell,cell);
  rows.push({revision,size,key,side:side(key),name:options.vi,label,night,emAtlasPx:em,emRatio:em/R,baseline,...metrics});sc.drawImage(tiles[0],i%7*cell,Math.floor(i/7)*cell);
 }
 if(images)sheets.push({name:`${revision}-atlas-${size}-${label}-${night?'night':'day'}.png`,png:sheet.toDataURL().split(',')[1]});
 }}
 return {rows,sheets,fonts:{viet:document.fonts.check('800 64px "Be Vietnam Pro"'),han:document.fonts.check('900 64px "Noto Serif TC Chess"','帥將仕士相象俥車炮砲傌馬兵卒'),faces:[...document.fonts].filter(f=>/Vietnam|Chess/.test(f.family)).map(f=>({family:f.family,weight:f.weight,status:f.status}))}};
}
// Search the allowed common baseline and em, using the actual bundled face.
// No word-specific size or transform is introduced into the runtime.
export async function fitLabels(prefix='/__e9_base'){
 const {drawXiangqiFace,loadBoardFonts}=await import(prefix+'/js/act3d/textures.js'),{PIECES,GLYPHS}=await import(prefix+'/js/shared/xiangqi.js');await loadBoardFonts();await document.fonts.load('800 140px "Be Vietnam Pro"',Object.values(PIECES).join(' '));await document.fonts.ready;
 const canvases=new Map(),blank=new Map(),keys=['k','a','e','r','c','h','p'];
 for(const size of [128,256])for(const k of keys){const cv=document.createElement('canvas');cv.width=cv.height=size;const ctx=cv.getContext('2d');drawXiangqiFace(noText(ctx),size,{piece:k,side:'black',label:'viet'});blank.set(size+':'+k,ctx.getImageData(0,0,size,size).data);}

 function measure(em,baseline,details=false){let worst=0,limiter=null;const rows=[];
 for(const size of [128,256])for(const k of keys){const cv=document.createElement('canvas');cv.width=cv.height=size;const actual=cv.getContext('2d'),R=size/2;const ctx=new Proxy(actual,{get(t,key){if(key==='strokeText'||key==='fillText')return(...a)=>{a[2]=R+baseline*R;t[key](...a);};const v=t[key];return typeof v==='function'?v.bind(t):v;},set(t,key,v){if(key==='font')v=v.replace(/[\d.]+px/,em*R+'px');t[key]=v;return true;}});drawXiangqiFace(ctx,size,{piece:k,side:'black',label:'viet'});const a=actual.getImageData(0,0,size,size).data,b=blank.get(size+':'+k);let radius2=0;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const i=(y*size+x)*4;if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])radius2=Math.max(radius2,(x+.5-R)**2+(y+.5-R)**2);}
 const radius=Math.sqrt(radius2)/R;if(radius>worst){worst=radius;limiter={key:k,size,radius};}if(details)rows.push({key:k,name:PIECES[k],size,em,baseline,radius});
 }return {em,baseline,worst,limiter,rows:details?rows:undefined,pass:worst<=.93};}
 const trials=[];let best=null,bestMin=null;
 // Baseline grid .0005 R (<= .064 atlas pixel at T1), then local refinement.
 for(let i=0;i<=240;i++){const baseline=-.06+i*.0005,r=measure(.96875,baseline);trials.push(r);if(!bestMin||r.worst<bestMin.worst)bestMin=r;if(!r.pass)continue;let lo=.96875,hi=1.05;for(let j=0;j<14;j++){const mid=(lo+hi)/2;if(measure(mid,baseline).pass)lo=mid;else hi=mid;}const candidate=measure(lo,baseline);if(!best||candidate.em>best.em)best=candidate;}
 if(best){for(let i=-10;i<=10;i++){const baseline=Math.max(-.06,Math.min(.06,best.baseline+i*.00005));let lo=best.em,hi=1.05;if(!measure(lo,baseline).pass)continue;for(let j=0;j<14;j++){const mid=(lo+hi)/2;if(measure(mid,baseline).pass)lo=mid;else hi=mid;}if(lo>best.em)best=measure(lo,baseline);}best=measure(Math.floor(best.em*100000)/100000,best.baseline,true);}
 return {method:'Pixel-difference ink; all 7 full names, 128/256 tiles, common em/baseline; baseline scan .0005R, local .00005R; em bisection <=.000005R. All 14 day/night faces are verified separately.',range:[.96875,1.05],baselineRange:[-.06,.06],best,bestAtMinimum:bestMin,minimumTrials:trials};
}
// A non-monotone size scan checks the limiting long names before concluding
// that the minimum-em failure rules out the allowed interval.
export async function scanLabels(prefix='/__e9_base'){
 const {drawXiangqiFace,loadBoardFonts}=await import(prefix+'/js/act3d/textures.js'),{PIECES,GLYPHS}=await import(prefix+'/js/shared/xiangqi.js');await loadBoardFonts();await document.fonts.load('800 140px "Be Vietnam Pro"',Object.values(PIECES).join(' '));await document.fonts.ready;
 const size=128,R=64,blank=document.createElement('canvas');blank.width=blank.height=size;drawXiangqiFace(noText(blank.getContext('2d',{willReadFrequently:true})),size,{piece:"k",side:'black',label:'viet'});const b=blank.getContext('2d').getImageData(0,0,size,size).data,cv=document.createElement('canvas');cv.width=cv.height=size;const actual=cv.getContext('2d',{willReadFrequently:true}),bestByEm=[];let best=null,fit=null;
 for(let e=0;e<=325;e++){
  const em=.96875+e*.00025;let emBest=null;
  for(let bi=0;bi<=120;bi++){
   const baseline=-.06+bi*.001;cv.width=size;const ctx=new Proxy(actual,{get(t,key){if(key==='strokeText'||key==='fillText')return(...a)=>{a[2]=R+baseline*R;t[key](...a);};const v=t[key];return typeof v==='function'?v.bind(t):v;},set(t,key,v){if(key==='font')v=v.replace(/[\d.]+px/,em*R+'px');t[key]=v;return true;}});drawXiangqiFace(ctx,size,{piece:"k",side:'black',label:'viet'});const a=actual.getImageData(0,0,size,size).data;let radius2=0;
   for(let y=0;y<size;y++)for(let x=0;x<size;x++){const i=(y*size+x)*4;if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])radius2=Math.max(radius2,(x+.5-R)**2+(y+.5-R)**2);}const worst=Math.sqrt(radius2)/R,r={em,baseline,worst,limiter:'Tướng/T0'};if(!emBest||worst<emBest.worst)emBest=r;if(!best||worst<best.worst)best=r;if(worst<=.93)fit=r;
  }
  bestByEm.push(emBest);if(e%25===0&&window.e9Progress)await window.e9Progress({e,best,fit,bestByEm});
 }
 return {method:'Non-monotone scan of the limiting full word Tướng: em .96875..1.05 at .00025R; baseline -.06..+.06 at .001R; 128px real-font canvas with willReadFrequently. GPU-backed default-canvas minimum scan and full atlas candidates are retained separately.',best,fit,bestByEm};
}
