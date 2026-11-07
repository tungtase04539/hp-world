import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {validateCityxGfx} from '../../gfx/cityx_schema.mjs';

const sha=b=>createHash('sha256').update(b).digest('hex');
const canonical=v=>JSON.stringify(v,(k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.entries(x).sort(([a],[b])=>a.localeCompare(b))):x);
const readGz=f=>JSON.parse(gunzipSync(fs.readFileSync(f)));
function args(){const get=k=>{const i=process.argv.indexOf(k);return i<0?null:process.argv[i+1]};return {dir:get('--dir'),legacy:get('--legacy'),csv:get('--csv'),out:get('--out')};}
export function validateCityxDirectory(dir,{legacy=null,csv=null}={}){
  const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json')));
  const report={schema:manifest.schema,checks:{},failures:[],warnings:[],metrics:{tiles:manifest.tiles?.length||0,sidecars:manifest.sidecars||0}};
  const schema=validateCityxGfx(manifest,{dir,deep:true});report.checks.schema=schema.ok;if(!schema.ok)report.failures.push(...schema.errors);
  const cellFiles=(manifest.tiles||[]).map(t=>t.file);report.checks.mainCells=cellFiles.length===104;
  if(cellFiles.length!==104)report.failures.push('expected 104 main cells');
  if(csv&&manifest.sources?.csvSha256&&fs.existsSync(csv)){const h=sha(fs.readFileSync(csv));report.checks.csvHash=h===manifest.sources.csvSha256;if(!report.checks.csvHash)report.failures.push('CSV source hash mismatch');}
  const cells=[];for(const t of manifest.tiles||[]){try{const c=readGz(path.join(dir,t.file));cells.push(c);if(c.key!==t.key||!c.kit)report.failures.push(`${t.file}: missing GFX2 kit`);if(c.kit?.plan?.length!==c.buildings.length&&c.kit?.plan?.length)report.warnings.push(`${t.file}: plan/building count differs at cell boundary`);}catch(e){report.failures.push(`${t.file}: ${e.message}`);}}
  report.checks.finite=report.failures.every(x=>!x.includes('non-finite'));
  const families=manifest.histograms?.families||{},styles=manifest.histograms?.renderStyles||{};report.metrics.families=families;report.metrics.renderStyles=styles;
  report.checks.renderStyleCap=cells.every(cell=>{
    const histogram={};for(const p of cell.kit?.plan||[]){const style=p.legacy?.rsName||'UNKNOWN';histogram[style]=(histogram[style]||0)+1;}
    const n=Object.values(histogram).reduce((a,b)=>a+b,0);return n<60||Object.values(histogram).every(count=>count/n<=.85);
  });
  if(!report.checks.renderStyleCap)report.failures.push('render-style distribution exceeds 85%');
  report.checks.relief=manifest.e6?.relief?.broadAmplitude>=2.6&&manifest.e6?.relief?.broadAmplitude<=3.4&&manifest.e6?.relief?.maxRise>=4.2&&manifest.e6?.relief?.maxRise<=5;
  if(!report.checks.relief)report.failures.push('GFX2 relief constants outside contract');
  report.checks.stride=manifest.e6?.stride?.['4,2']===4&&manifest.e6?.stride?.['5,5']===8;if(!report.checks.stride)report.failures.push('GFX2 stride metadata mismatch');
  report.checks.legacyRoadData=cells.every(c=>Array.isArray(c.junctions)&&c.meshes&&Array.isArray(c.alleys)&&Array.isArray(c.nav));
  if(!report.checks.legacyRoadData)report.failures.push('legacy road/junction/navigation keys missing');
  if(legacy&&fs.existsSync(legacy)){const old=fs.readdirSync(legacy).filter(f=>/^[-\d]+_[-\d]+\.json\.gz$/.test(f));report.checks.legacyCells=old.length===104;for(const f of old){const c=cells.find(x=>x.key===f.replace('.json.gz','').replace('_',','));if(!c){report.failures.push(`${f}: missing comparison cell`);continue;}const before=readGz(path.join(legacy,f));for(const k of ['buildings','junctions'])if(canonical(c[k])!==canonical(before[k]))report.failures.push(`${f}: preserved ${k} changed`);}}
  report.checks.awningPolicy=false;
  report.unverified=[
    'source UUID/geometry join and explicit height/floor provenance across all records',
    'XB5 awning density and actual generated eligibility/sign counts',
    'six relief patches, edge slopes, datum contact and prop grounding on real cells',
    'avenue 0.5 m samples, <=0.1 m lowering and impossible-vertex count',
    'land contour kind continuity and per-vertex channel steps',
    'actual filtered legacy plus kit costs, isolated selections and 336 T0 pairs',
    'complete FULL/LITE/card/resident/transient bytes and <=60 MiB set'
  ];
  report.checks.measurementCoverage=false;
  report.failures.push('XB8b1 PARTIAL: mandatory measurements are unimplemented; metadata alone cannot pass acceptance',...report.unverified.map(s=>'UNVERIFIED: '+s));
  report.checks.budget=manifest.tiles?.every(t=>Object.values(t.profileCosts||{}).every(c=>Number.isFinite(c.bytes)));if(!report.checks.budget)report.failures.push('profile cost missing');
  report.ok=report.failures.length===0;return report;
}
if(process.argv[1]===new URL(import.meta.url).pathname){const a=args();if(!a.dir)throw Error('Usage: cityx_validate.mjs --dir <dir> --legacy <legacy> --csv <csv> --out <json>');const r=validateCityxDirectory(a.dir,{legacy:a.legacy,csv:a.csv});if(a.out)fs.writeFileSync(a.out,JSON.stringify(r,null,2)+'\n');console.log(JSON.stringify(r,null,2));if(!r.ok)process.exitCode=2;}
