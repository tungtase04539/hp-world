// D7 -> immutable runtime data. No images or SVG artwork are copied into the product.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';

const svgNames = ['ba_gac','city_bus','container_tractor','do_ben_binh','small_truck_thung_bat','small_truck_thung_kin','small_truck_thung_lung','trailer_40_with_container'];
const requiredKinds = ['ba_gac','small_truck','small_truck_thung_bat','small_truck_thung_lung','container_tractor','skeletal_trailer_40','container_40','container_20','city_bus','do_ben_binh'];
const profiles = ['T3','T2','T2M','T1','T0','far'];
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

// Small validating XML reader for the supplied dimension sheets, not a raster/texture loader.
export function parseVehicleSvg(source) {
  if (/<!DOCTYPE|<!ENTITY|<\s*(?:image|script|foreignObject)\b|\b(?:href|xlink:href)\s*=/i.test(source)) throw new Error('SVG external/image content forbidden');
  const stack=[], views=[];let shapes=0,viewBox=null,root=false,last=0;
  const tag=/<([\s\S]*?)>/g;
  for(const m of source.matchAll(tag)){
    if(source.slice(last,m.index).includes('<'))throw new Error('SVG XML malformed');last=m.index+m[0].length;
    if(m[1].startsWith('!--'))continue;
    const close=m[1].startsWith('/'),self=/\/\s*$/.test(m[1]);
    const name=/^\/?\s*([A-Za-z][\w:-]*)/.exec(m[1])?.[1];
    if(!name)throw new Error('SVG XML tag invalid');
    if(close){if(stack.pop()!==name)throw new Error('SVG XML mismatched tag');continue;}
    if(!['svg','g','title','desc','rect','circle','line','path','polygon','polyline','ellipse'].includes(name))throw new Error('SVG tag unsupported: '+name);
    if(!root){if(name!=='svg')throw new Error('SVG root missing');root=true;}
    const attrs={};const tail=m[1].slice(m[1].indexOf(name)+name.length).replace(/\/\s*$/,'');
    let consumed=0;const attr=/\s+([\w:-]+)\s*=\s*(["'])(.*?)\2/gs;
    for(const a of tail.matchAll(attr)){if(tail.slice(consumed,a.index).trim())throw new Error('SVG XML attribute invalid');attrs[a[1]]=a[3];consumed=a.index+a[0].length;}
    if(tail.slice(consumed).trim())throw new Error('SVG XML attribute invalid');
    if(name==='svg'){
      if(viewBox)throw new Error('SVG nested root');
      viewBox=(attrs.viewBox||'').trim().split(/[\s,]+/).map(Number);
      if(viewBox.length!==4||!viewBox.every(Number.isFinite)||viewBox[2]<=0||viewBox[3]<=0)throw new Error('SVG viewBox invalid');
    }
    if(name==='g'&&['side','top','front'].includes(attrs.id))views.push(attrs.id);
    if(['rect','circle','line','path','polygon','polyline','ellipse'].includes(name))shapes++;
    if(!self)stack.push(name);
  }
  if(stack.length||!viewBox||!shapes||source.slice(last).trim())throw new Error('SVG XML incomplete');
  return {viewBox,views,shapes};
}

// Engineering defaults, separate from untouched D7 rows. See G5b_REPORT for provenance/owner review.
const defaults = {
  integration: {maxDtS:.25,substepS:1/120,maxInputSpeedMs:100,maxInputYawRate:4,predictionStepS:1/30},
  driving: {reverseSpeedMs:3,feel:'car',feelWheelbaseM:2.6,feelSteerRad:.41,feelSteerFallMs:15},
  geometry: {wheelSegments:{T3:12,T2:12,T2M:8,T1:8,T0:8},lampRimScale:.94,lampCoreScale:.58,lampCoreDepthM:.018,lampLensDepthM:.022,sideLampOffsetM:.006,
    paintRoughness:.35,glassRoughness:.09,steelRoughness:.7,lensRoughness:.06,headReflector:'#7D848A',headLens:'#AABFC9',tailReflector:'#7D2020',tailLens:'#8E1C18',gasket:'#242B31',
    rimTierColours:['#5C6166','#B8BDC0','#DCDEDF','#C9A24A'],trimTierColours:['#3A3D40','#E8DFC9','#C9A24A','#C9A24A'],tierBandHeightM:.02,tierBandGapM:.04,
    liveryBandHeightM:.1,liveryTrimHeightM:.02,liveryDiagonalDeg:35,liveryDiagonalLengthRatio:.25,
    driverFootHalfWidthM:.12,driverGripHalfWidthM:.28,riderProfiles:['T3','T2'],farWheelRadiusM:.52},
  provenance: {integration:'G5b numerical safety defaults; bounded substeps, no D7 physics retuning',driving:'Legacy car FEEL in js/vehfeel.js; reverse 3 m/s is legacy car template default',geometry:'D7 dimensions/parts/colours; E15FU reflector/lens/gasket values and D7 fleet/tier cues; rendering defaults only'}
};

function validate(table,liveries){
  if(!table||!table.vehicles||!table.colourTokens||!liveries?.jobDefaults||!liveries?.fleet?.colourways?.length)throw new Error('D7 data schema invalid');
  for(const kind of requiredKinds){
    const row=table.vehicles[kind];if(!row?.dims||!row.parts?.length)throw new Error('D7 missing row '+kind);
    for(const key of ['L',row.dims.W==null?'beam':'W'])if(!(row.dims[key]>0&&Number.isFinite(row.dims[key])))throw new Error('D7 invalid dimension '+kind+'.'+key);
    for(const profile of profiles)if(!(Number.isInteger(row.budgets?.tris?.[profile])&&row.budgets.tris[profile]>0))throw new Error('D7 budget invalid '+kind+'/'+profile);
    for(const p of row.parts)if(!['b','c'].includes(p.t)||p.p?.length!==3||p.s?.length!==3||!p.p.every(Number.isFinite)||!p.s.every(v=>Number.isFinite(v)&&v>0))throw new Error('D7 invalid part '+kind+'/'+p.id);
  }
}

export function generateVehicleData(input){
  const sourceHashes={};
  const read=rel=>{const bytes=fs.readFileSync(path.join(input,rel));sourceHashes[rel]=hash(bytes);return bytes.toString('utf8');};
  const table=JSON.parse(read('d7/data/vehicles.json')),liveries=JSON.parse(read('d7/data/liveries.json'));validate(table,liveries);
  const svgReferences=svgNames.map(n=>{const rel=`d7/assets/veh_${n}.svg`,structure=parseVehicleSvg(read(rel));return {path:rel,structure};});
  // Normalise copied prose only; read() hashes the original, unmodified D7 bytes.
  const prose=o=>typeof o==='string'?o.replace(/\bgrab rail\b/gi,'hand rail').replace(/^assets\/fleet_emblems\.svg#(emb-[A-Za-z0-9_-]+)$/,'$1').replaceAll('assets/ferry_bow_eye.svg','assets/v2/d7/ferry_bow_eye.svg'):Array.isArray(o)?o.map(prose):o&&typeof o==='object'?Object.fromEntries(Object.entries(o).map(([k,v])=>[k,prose(v)])):o;
  const data={version:1,owner:'G5b',sourceHashes,frame:table.frame,colourTokens:table.colourTokens,vehicles:prose(table.vehicles),liveries:prose(liveries),svgReferences,defaults};
  const header='// GENERATED by tools/v2/gen_g5_vehicles.mjs from D7; DO NOT EDIT.\n'+
    '// Prose substitution: d7/data/liveries.json tiers.rows[2].trim uses "chrome hand rail (bike)"; assets/fleet_emblems.svg#emb-X becomes sprite id emb-X (future sheet, no artwork); assets/ferry_bow_eye.svg becomes assets/v2/d7/ferry_bow_eye.svg in prose; SHA256 covers the unmodified source.\n';
  return header+'// SHA256 sources: '+JSON.stringify(sourceHashes)+'\n'+
    'const freeze = o => { if (o && typeof o === \'object\') { for (const v of Object.values(o)) freeze(v); Object.freeze(o); } return o; };\n'+
    'export const VEHICLE_KIT_DATA = freeze('+JSON.stringify(data,null,2)+');\n';
}

function main(){
  const args=process.argv.slice(2),get=k=>{const i=args.indexOf(k);return i>=0?args[i+1]:null;};
  if(!get('--input')||!get('--out-root'))throw new Error('Usage: gen_g5_vehicles.mjs --input <attach> --out-root <repo> [--check]');
  for(let i=0;i<args.length;i++)if(args[i]==='--input'||args[i]==='--out-root')i++;else if(args[i]!=='--check')throw new Error('Unknown argument '+args[i]);
  const generated=generateVehicleData(path.resolve(get('--input'))),out=path.resolve(get('--out-root'),'js/v2/vehicle_kit_data.js');
  if(args.includes('--check')){if(!fs.existsSync(out)||fs.readFileSync(out,'utf8')!==generated)throw new Error('STALE '+out);console.log('PASS byte-stable '+out);}
  else {fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,generated);console.log('GENERATED '+out);}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){try{main();}catch(e){console.error(e.message);process.exitCode=1;}}
