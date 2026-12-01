/** Numeric XD6 subset. No image, free-text look description or runtime request. */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ATM, airMass, skyK, skyRadiance, skyIrradiance, sunIrradiance, sunDirection, elevDeg } from '../../js/skymodel.js';

const clone=value=>JSON.parse(JSON.stringify(value));
const hours=s=>{const[h,m]=s.split(':').map(Number);return h+m/60;};
const unit=v=>{const n=Math.hypot(...v);return v.map(x=>x/n);};

// XD6 §3 cloud-layer column. Compound layers use their low-layer class except
// humid, whose authored altitude and dominant cirrostratus belong to cirrus.
export const CLOUD_CLASSES=Object.freeze({clear:'cumulus',cloudy:'cumulus',overcast:'stratus',drizzle:'stratus',showers:'cumulus',thunderstorm:'cumulus',fog:'stratus',cold:'stratus',humid:'cirrus'});

function solve3(matrix,vector){
  const a=matrix.map((row,i)=>[...row,vector[i]]);
  for(let i=0;i<3;i++){let pivot=i;for(let j=i+1;j<3;j++)if(Math.abs(a[j][i])>Math.abs(a[pivot][i]))pivot=j;[a[i],a[pivot]]=[a[pivot],a[i]];const f=a[i][i];for(let k=i;k<4;k++)a[i][k]/=f;for(let j=0;j<3;j++)if(j!==i){const p=a[j][i];for(let k=i;k<4;k++)a[j][k]-=p*a[i][k];}}
  return a.map(row=>row[3]);
}
/** Inverse of XD6 tools/build_xd6.mjs ACES; derives linear model calibration
 * from authored chips, never from raster pixels. No colour is guessed. */
function inverseDisplay(hex,exposure){
  const c=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
  const fit=solve3([[1.60475,-.53108,-.07367],[-.10208,1.10813,-.00605],[-.00327,-.07276,1.07602]],c);
  const input=fit.map(f=>{const a=1-.983729*f,b=.0245786-.432951*f,d=-.000090537-.238081*f;return(-b+Math.sqrt(b*b-4*a*d))/(2*a);});
  return solve3([[.59719,.35458,.04823],[.076,.90834,.01566],[.0284,.13383,.83777]],input).map(x=>x*.6/exposure);
}
function scatter(dir,s){
  const K=skyK(s),mu=dir.reduce((sum,v,i)=>sum+v*s[i],0),m=airMass(Math.max(dir[1],0)),pr=3/(16*Math.PI)*(1+mu*mu)+ATM.iso,d=1+ATM.g**2-2*ATM.g*mu,pm=(1-ATM.g**2)/(4*Math.PI*d*Math.sqrt(d));
  return K.map((k,c)=>{const r=ATM.tauR[c],t=ATM.aod*ATM.aerosolTint[c],total=r+t;return k*((r*pr+t*pm)/total*(1-Math.exp(-total*m))+ATM.ms*ATM.msTint[c]*(1-Math.exp(-ATM.msTau*m))+ATM.constB[c]);});
}
function chipCalibration(source){
  const key=source.keys.find(k=>k.id==='K07');if(!key?.chipsModel)throw Error('XD6 K07 chipsModel is required');
  const s=sunDirection(hours(key.clock)),el=elevDeg(s[1]),noon=sunDirection(11.75),noonAdapt=+(skyIrradiance(noon)[1]+sunIrradiance(noon[1])[1]*noon[1]).toFixed(3),adapt=+(skyIrradiance(s)[1]+sunIrradiance(s[1])[1]*s[1]).toFixed(3);
  const gain=Math.min(4,Math.max(1,Math.sqrt(noonAdapt/adapt)))*2**key.grade.evBias,displayGain=el>3?1.2:.76; // XD6 §2.4 / builder chips.
  const ratios={};
  for(const[name,dir]of Object.entries({zenith:[0,1,0],horizonSun:unit([s[0],.05,s[2]])})){
    const raw=skyRadiance(dir,s),sc=scatter(dir,s),target=inverseDisplay(key.chips[name],gain).map(x=>x/displayGain);
    ratios[name]=target.map((v,c)=>+(1+(v-raw[c])/sc[c]).toPrecision(14));
    if(ratios[name].some(v=>!Number.isFinite(v)||v<0))throw Error('Invalid K07 linear calibration');
  }
  const below=elevDeg(sunDirection(hours(source.keys.find(k=>k.id==='K08').clock))[1]),above=elevDeg(sunDirection(hours(source.keys.find(k=>k.id==='K02').clock))[1]);
  // Compact support midway to the neighbouring positive/negative key samples:
  // all thirteen other reference keys retain exactly the original sky model.
  return {el,lower:(el+below)/2,upper:(el+above)/2,horizonY:unit([s[0],.05,s[2]])[1],...ratios};
}

export function buildSkyData(source){
  if(!Array.isArray(source.keys)||source.keys.length!==14)throw Error('XD6 must have fourteen keys');
  const states=Object.keys(source.weather);if(states.join(',')!=='clear,cloudy,overcast,drizzle,showers,thunderstorm,fog,cold,humid')throw Error('XD6 weather order differs from ENV5 STATES');
  const tileM=clone(source.cloudShadow.tileM),weather={};
  for(const state of states){const w=source.weather[state],c=w.cloud;weather[state]={cloud:{uid:'XD6/'+c.tex,class:CLOUD_CLASSES[state],tileM:tileM[CLOUD_CLASSES[state]],altitudeM:c.altitudeM,coverage:c.coverage,soft:c.soft,baseDark:c.baseDark,silver:c.silver,highVeil:c.highVeil,speedMs:clone(c.speedMs)},shadow:{mode:w.shadow.mode,density:w.shadow.density,maskBreaks:w.shadow.maskBreaks??0},light:clone(w.light),fog:{densityMul:w.fog.densityMul},envCloud:w.env5Preset.cloud};}
  const keys=source.keys.map(k=>({id:k.id,hours:hours(k.clock),branch:k.branch,anchor:k.anchor.el??hours(k.anchor.clock),evBias:k.grade.evBias,light:clone(k.light),city:clone(k.city)}));
  return {version:source.version,solar:{latDeg:20.86,noon:11.75},states,datePins:{default:278,C4_variant:171,C8_variant:171,C7_main:171,C7_variant:349},
    keyIndexing:{preDawn:[-12,-2],morningClamp:[36,12,54,6],nightBridgeEl:-8.6},keys,weather,
    cloudShadow:{tileM,penumbraM:[20,60],sunConeRad:.0093,ambientDensity:.10,sunCutoff:.02}, // XD6 §4; cutoff from XB4a patch contract.
    profiles:{T3:{resolution:1024,layers:2,steps:8,selfShadow:true,static:false},T2:{resolution:1024,layers:2,steps:0,selfShadow:true,static:false},T2M:{resolution:512,layers:2,steps:0,selfShadow:false,static:false},T1:{resolution:256,layers:1,steps:0,selfShadow:false,static:false},T0:{resolution:256,layers:1,steps:0,selfShadow:false,static:true}}, // XD6 §10.
    lowSun:chipCalibration(source)};
}
export function serializeSkyData(data){
  return `// GENERATED by tools/gfx/xb4a_data.mjs from XD6 xd6_look.json v${data.version} — do not hand-edit\nfunction freeze(value) { if (value && typeof value === 'object') { for (const child of Object.values(value)) freeze(child); Object.freeze(value); } return value; }\nexport const SKY_DATA = freeze(${JSON.stringify(data,null,2)});\n`;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2),get=k=>args.includes(k)?args[args.indexOf(k)+1]:undefined;
  const input=get('--source')??(get('--design')&&path.join(get('--design'),'data/xd6_look.json'));if(!input)throw Error('Usage: --design XD6 | --source xd6_look.json [--out sky_data.js]');
  const output=get('--out')??fileURLToPath(new URL('../../js/gfx/sky/sky_data.js',import.meta.url)),result=serializeSkyData(buildSkyData(JSON.parse(await fs.readFile(input,'utf8'))));await fs.mkdir(path.dirname(output),{recursive:true});await fs.writeFile(output,result);console.log(JSON.stringify({output,bytes:Buffer.byteLength(result)}));
}
