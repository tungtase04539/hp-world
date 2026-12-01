// CPU-only, private reference evidence. No photograph enters a game texture.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
const sharp=createRequire(new URL('../../../server/package.json',import.meta.url))('sharp');
sharp.concurrency(1);sharp.cache(false);
const E=path.resolve(process.argv[2]),reference=JSON.parse(fs.readFileSync(path.join(E,'palette-original.json'))).classes;
const attach=path.join(process.env.MAC_ATTACH_DIR,'jobs-out/PHOTOREF_1411');
const originalWhite={
  'N124.jpg':[[430,90],[824,800],[1046,988]],
  'N041.jpg':[[334,225],[649,304],[815,338]],
  // Decorative white strips, verified in the original at full resolution.
  // The earlier audit coordinates crossed ochre/shadow and were invalid.
  'N037.jpg':[[689,527],[781,530],[635,530]],
  'N116.jpg':[[512,334],[838,346],[1183,375]],
};
const definitions={
  ochre:{file:'N037.png',xy:[[390,550],[690,560],[990,610]]},
  trim:{file:'N037.png',xy:[[674,580],[823,590],[973,590]]},
  curb:{file:'N041.png',xy:[[800,994],[840,993],[880,991]]},
  green:{file:'N037.png',xy:[[295,576],[443,577],[740,576]]},
  roof:{file:'N037.png',xy:[[440,489],[795,491],[900,492]]},
  // Match the unoccluded sunlit original tiles; exclude the tree shadow.
  ground:{file:'N037.png',xy:[[400,850],[600,850],[800,850]]},
  cream:{file:'N043_20261114_130855_aiclean.png',xy:[[800,1000],[850,1010],[900,1020]]},
};
const median=a=>a.slice().sort((a,b)=>a-b)[Math.floor(a.length/2)];
const lin=v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4;
function lab(rgb,gain=1){const c=rgb.map(v=>lin(v)*gain),xyz=[(.4124564*c[0]+.3575761*c[1]+.1804375*c[2])/.95047,.2126729*c[0]+.7151522*c[1]+.072175*c[2],(.0193339*c[0]+.119192*c[1]+.9503041*c[2])/1.08883].map(v=>v>.008856?Math.cbrt(v):7.787*v+16/116);return [116*xyz[1]-16,500*(xyz[0]-xyz[1]),200*(xyz[1]-xyz[2])];}
const luminance=rgb=>rgb.map(lin).reduce((s,v,i)=>s+v*[.2126729,.7151522,.072175][i],0);
async function samples(file,xy){const {data,info}=await sharp(file).removeAlpha().raw().toBuffer({resolveWithObject:true});return xy.map(([x,y])=>{const rgb=[0,1,2].map(c=>median(Array.from({length:25},(_,i)=>data[((y-2+Math.floor(i/5))*info.width+x-2+i%5)*info.channels+c])));return {xy:[x,y],rgb,lab:lab(rgb)};});}
const whites={};for(const [file,xy]of Object.entries(originalWhite))whites[file]=await samples(path.join(attach,file),xy);
const result={method:'5x5 channel medians, D65 CIELAB; scalar linear-light exposure independently normalized by median white-trim luminance to Y=.8; no per-class colour fitting or white-balance correction',threshold:15,referenceWhite:whites,tiers:[]};
for(const tier of [1,3]){
  const dir=path.join(E,'A4/final','T'+tier),white=await samples(path.join(dir,'N037.png'),definitions.trim.xy),wg=.8/median(white.map(s=>luminance(s.rgb))),classes={};
  for(const [name,d]of Object.entries(definitions)){
    const ref=reference[name],rg=.8/median(whites[ref.photo].map(s=>luminance(s.rgb))),actual=await samples(path.join(dir,d.file),d.xy);
    const target=ref.patches.map(s=>lab(s.rgb,rg)),observed=actual.map(s=>lab(s.rgb,wg)),targetMedian=[0,1,2].map(i=>median(target.map(a=>a[i]))),deltas=observed.map(a=>Math.hypot(...a.map((v,i)=>v-targetMedian[i])));
    classes[name]={referencePhoto:ref.photo,reference:ref.patches,referenceExposure:rg,referenceNormalizedLab:target,finalFile:d.file,actual,finalExposure:wg,finalNormalizedLab:observed,deltaE76:deltas,medianDeltaE76:median(deltas),pass:median(deltas)<=15};
  }
  result.tiers.push({tier,white,classes});
}
fs.writeFileSync(path.join(E,'palette-final.json'),JSON.stringify(result,null,2)+'\n');
console.log('NQCAMPUS_PALETTE '+JSON.stringify(result.tiers.map(t=>({tier:t.tier,classes:Object.fromEntries(Object.entries(t.classes).map(([k,v])=>[k,{delta:v.medianDeltaE76,pass:v.pass}]))}))));
