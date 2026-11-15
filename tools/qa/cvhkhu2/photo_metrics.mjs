// Private reference diagnostics. Owner pixels never enter product assets.
// Fixed reference-only regions are used unchanged for BASE and the candidate.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {PW_URL} from '../pw.mjs';
const args=process.argv.slice(2),opt=(k,d)=>{const i=args.indexOf('--'+k);return i<0?d:args[i+1];};
const E=path.resolve(opt('out')),P=path.resolve(opt('photos')),tag=opt('tag','deliverable');
const cameras=JSON.parse(fs.readFileSync(path.join(E,'cameras.json')));
const regions=[
 {id:'CVH_V1',feature:'F1',box:[.14,.36,.73,.61],kind:'neutral',subfeatures:'white body; two bands; 28x4 lattice; 6+ bays; gold name; orange emblem; left glazing; steps; piers; planters; forecourt'},
 {id:'CVH_V2',feature:'F2',box:[.52,.37,.64,.65],kind:'neutral',subfeatures:'twin uprights; slit; flare; relief; plinth; six palms; eight poles; four globe lamps; paved approach'},
 {id:'CVH_V3',feature:'F3',box:[.13,.08,.94,.85],kind:'teal',subfeatures:'six window rows; beige frame; upper windows; lower wing; sun relief; rainbow; side stairs'},
 {id:'CVH_V4',feature:'F4',box:[0,.31,.53,.69],kind:'hall',subfeatures:'round drum; brown gold bands; green louvres; red base; four relief lobes; plinth; 1.5m lane'},
 {id:'CVH_V5',feature:'F5',box:[.005,.38,.40,.67],kind:'warm',subfeatures:'flower leaf gateway; three colours; planting; 2m passage'},
 {id:'CVH_V6',feature:'F7',box:[.43,.30,.96,.92],kind:'blue',subfeatures:'two posts; blue grey roof; bench; plain blue panel'},
 {id:'CVH_V7',feature:'F6',box:[.20,.30,.78,.56],kind:'pink',subfeatures:'generic night plinth; entrance emission; no second arch'},
 {id:'CVH_V8',feature:'F7',box:[.015,.15,.99,.77],kind:'avenue',subfeatures:'four whitewashed trunks; square wells; two low planters; blue roof; four fence bays'},
];
// CIE 2000, D65. A published numerical reference pair guards the implementation.
function deltaE(a,b){
 const rad=x=>x*Math.PI/180,deg=x=>x*180/Math.PI,hue=(x,y)=>(deg(Math.atan2(y,x))+360)%360;
 const C1=Math.hypot(a[1],a[2]),C2=Math.hypot(b[1],b[2]),C=(C1+C2)/2,G=.5*(1-Math.sqrt(C**7/(C**7+25**7)));
 const x1=a[1]*(1+G),x2=b[1]*(1+G),c1=Math.hypot(x1,a[2]),c2=Math.hypot(x2,b[2]),h1=hue(x1,a[2]),h2=hue(x2,b[2]);
 const dl=b[0]-a[0],dc=c2-c1;let dh=h2-h1;if(c1*c2===0)dh=0;else if(dh>180)dh-=360;else if(dh< -180)dh+=360;
 const dH=2*Math.sqrt(c1*c2)*Math.sin(rad(dh/2)),L=(a[0]+b[0])/2,cp=(c1+c2)/2;
 let H=h1+h2;if(c1*c2!==0){H=Math.abs(h1-h2)<=180?H/2:(H+(H<360?360:-360))/2;}
 const T=1-.17*Math.cos(rad(H-30))+.24*Math.cos(rad(2*H))+.32*Math.cos(rad(3*H+6))-.20*Math.cos(rad(4*H-63));
 const Sl=1+.015*(L-50)**2/Math.sqrt(20+(L-50)**2),Sc=1+.045*cp,Sh=1+.015*cp*T;
 const Rt=-2*Math.sqrt(cp**7/(cp**7+25**7))*Math.sin(rad(60*Math.exp(-(((H-275)/25)**2))));
 return Math.sqrt((dl/Sl)**2+(dc/Sc)**2+(dH/Sh)**2+Rt*(dc/Sc)*(dH/Sh));
}
assert.ok(Math.abs(deltaE([50,2.6772,-79.7751],[50,0,-82.7485])-2.0425)<.0001);
const median=a=>{const s=a.sort((x,y)=>x-y);return s.length?s[Math.floor(s.length/2)]:null;};
function lab([r,g,b]){
 const linear=v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4;
 [r,g,b]=[r,g,b].map(linear);const f=v=>v>(6/29)**3?Math.cbrt(v):v/(3*(6/29)**2)+4/29;
 const x=f((r*.4124564+g*.3575761+b*.1804375)/.95047),y=f(r*.2126729+g*.7151522+b*.0721750),z=f((r*.0193339+g*.1191920+b*.9503041)/1.08883);
 return [116*y-16,500*(x-y),200*(y-z)];
}
const {chromium}=await import(PW_URL);
// This process only decodes/analyses 2D images. Native scene evidence is made by
// native.mjs under gpulock; this CPU canvas process makes no GPU claim.
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--disable-gpu']});
const pg=await browser.newPage({viewport:{width:1448,height:1086}}),rows=[];
const data=p=>'data:image/'+(path.extname(p)==='.jpg'?'jpeg':'png')+';base64,'+fs.readFileSync(p).toString('base64');
try{
 fs.mkdirSync(path.join(E,'private'),{recursive:true});
 for(const region of regions){
  const view=cameras.views.find(v=>v.id===region.id),reference=data(path.join(P,view.photo)),sheet=[];
  for(const tier of [1,3]){
   const files=[path.join(P,view.photo),...['BASE','final'].map(root=>path.join(E,`${tag}-${root}-T${tier}-${view.id}.png`))],images=files.map(data);
   const pixels=await pg.evaluate(async({images,region})=>{
    const W=1448,H=1086,cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d',{willReadFrequently:true}),arrays=[];
    for(const src of images){const im=new Image();im.src=src;await im.decode();g.clearRect(0,0,W,H);g.drawImage(im,0,0,W,H);arrays.push(g.getImageData(0,0,W,H).data);}
    const hit=(r,g,b)=>{const hi=Math.max(r,g,b),lo=Math.min(r,g,b),sat=(hi-lo)/Math.max(hi,1);switch(region.kind){
     case 'neutral':return hi>100&&hi-lo<65;
     case 'teal':return g>r*1.08&&b>r*1.02&&g>45&&b<g*1.35;
     case 'hall':return r>g*1.13&&r>b*1.2||g>r*1.25&&g>b*1.05;
     case 'warm':return r>g*1.13&&r>b*1.20&&r>100;
     case 'blue':return b>r*1.2&&g>r*1.05&&sat>.15;
     case 'pink':return r>g*1.15&&r>b*.95&&b>g*1.1&&r>100;
     case 'avenue':return g>r*1.06&&g>b*1.15||hi>130&&hi-lo<35;
    }};
    const bounds=region.box.map((n,i)=>Math.round(n*(i%2?H:W))),stats=[],referenceIndices=[];
    for(let a=0;a<arrays.length;a++){const v=arrays[a];let count=0,x0=W,y0=H,x1=-1,y1=-1;const samples=[];
     for(let y=bounds[1];y<bounds[3];y++)for(let x=bounds[0];x<bounds[2];x++){const at=(y*W+x)*4;if(hit(v[at],v[at+1],v[at+2])){count++;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);if(a===0&&(x+y)%7===0)referenceIndices.push(at);}}
     for(const at of referenceIndices)samples.push([v[at],v[at+1],v[at+2]]);
     stats.push({count,bounds:count?[x0,y0,x1,y1]:null,aspect:count?(x1-x0+1)/(y1-y0+1):null,samples});
    }
    return stats;
   },{images,region});
   const ref=pixels[0];
   const result={id:view.id,tier,feature:region.feature,region:region.box,referenceMask:region.kind,calibration:view.maxResidualDiagonal,calibrationQualified:view.calibrationQualified,comparisons:[]};
   for(let i=1;i<3;i++){
    const v=pixels[i],differences=v.samples.map((rgb,j)=>deltaE(lab(ref.samples[j]),lab(rgb))),d=median(differences),ratio=ref.aspect&&v.aspect?Math.abs(v.aspect/ref.aspect-1):null,area=ref.count?v.count/ref.count:0;
    result.comparisons.push({root:i===1?'BASE':'final',referencePixels:ref.count,pixels:v.count,referenceBounds:ref.bounds,bounds:v.bounds,referenceAspect:ref.aspect,aspect:v.aspect,ratioError:ratio,ratioThreshold:.10,ratioPass:ratio!==null&&ratio<=.10,areaRatio:area,areaThreshold:.90,areaPass:area>=.90,deltaE2000Median:d,deltaEThreshold:15,colourPass:d!==null&&d<=15,samples:differences.length});
   }
   rows.push(result);sheet.push({tier,images});
  }
  const png=await pg.evaluate(async({sheet,id})=>{const c=document.createElement('canvas');c.width=1728;c.height=944;const g=c.getContext('2d');g.fillStyle='#eeeeee';g.fillRect(0,0,c.width,c.height);
   for(let r=0;r<sheet.length;r++)for(let j=0;j<3;j++){const im=new Image();im.src=sheet[r].images[j];await im.decode();g.drawImage(im,j*576,r*472+40,576,432);g.fillStyle='#222';g.font='18px sans-serif';g.fillText(id+' T'+sheet[r].tier+' '+['private owner reference','pinned BASE','candidate'][j],j*576+8,r*472+26);}return c.toDataURL('image/png');},{sheet,id:view.id});
  fs.writeFileSync(path.join(E,'private',view.id+'-photo-base-final.png'),Buffer.from(png.split(',')[1],'base64'));
 }
 const receipt={cameraHash:createHash('sha256').update(fs.readFileSync(path.join(E,'cameras.json'))).digest('hex'),regions,rows,method:'Reference-only fixed screen regions, semantic-mask area/aspect proxy and paired-pixel CIEDE2000; no exposure normalisation or candidate fit. These proxies cannot certify an uncertain map correspondence.',limitations:['Feature-region receipt was reconstructed this round after modelling; the required pre-modelling features.csv receipt is missing.','Semantic area is a diagnostic proxy, not a hand-verified silhouette polygon.','AI-cleaned reference colours are provisional.']};
 fs.writeFileSync(path.join(E,'photo_metrics.json'),JSON.stringify(receipt,null,2)+'\n');
 const csv=['feature,view,photo,normalised_bounds,subfeatures,uncertainty,receipt_timing',...regions.map(r=>{const v=cameras.views.find(v=>v.id===r.id);return [r.feature,r.id,v.photo,r.box.join(' '),r.subfeatures,v.uncertaintyMetres,'after modelling; no pre-modelling receipt available'].map(s=>'"'+String(s).replaceAll('"','""')+'"').join(',');})];
 fs.writeFileSync(path.join(E,'features.csv'),csv.join('\n')+'\n');
 console.log('CVHKHU2_PHOTO_METRICS '+JSON.stringify(rows.map(r=>({view:r.id,tier:r.tier,...r.comparisons[1]}))));
}finally{await browser.close();}
