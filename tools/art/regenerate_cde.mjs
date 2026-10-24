// Targeted replacements through the project's approved image CLI; never reads keys.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { entries, cost, ceiling } from '../ai/oa_image_budget.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const work='C:/Users/Admin/hp-world-work/imgc';
const manifest=JSON.parse(fs.readFileSync(path.join(root,'docs/art/CDE_manifest.json'),'utf8'));
const fixes={
 C_map_market:['Too much scene detail for small map icon','One compact market POI icon ONLY: a single small striped cloth canopy above one plain wooden vegetable crate. No buildings, people, waterfront, sky, writing, labels or extra objects. Navy outline, cream and teal surfaces, small red accent. Chunky semi-realistic 3D shapes readable at 32 pixels, centered, true transparent background, 15 percent safe margin.'],
 C_map_station:['Full station scene too detailed for small map icon','One compact railway POI icon ONLY: a single invented small front-facing train engine with two round lamps and two short rails. No building, scenery, windows containing people, lettering, numbers, signs or logos. Chunky semi-realistic 3D cream and teal shapes with navy outline, readable at 32 pixels. Centered isolated true transparent background, 15 percent safe margin.'],
 C_map_cafe:['Unrequested person and scene; reduce to objects','One compact tea stall POI icon ONLY: a single clear short glass of amber tea on a tiny navy low stool, one small plain cream kettle beside it. No person, building, waterfront, ground plane, writing or extra scenery. Chunky semi-realistic 3D objects readable at 32 pixels, true transparent background, centered, 15 percent safe margin.'],
 C_map_repair:['Garage scene too detailed for small map icon','One compact repair POI icon ONLY: one chunky cream wrench crossing one plain dark navy rubber wheel, sea-teal metal hub, tiny red accent. No building, vehicles, people, ground plane, lettering, badge or scenery. Refined semi-realistic 3D materials with strong navy silhouette, readable at 32 pixels. Centered isolated true transparent background, 15 percent safe margin.'],
 D_scene_1_1:['Setting drifted from railway station to waterfront','Story journal vignette INSIDE a modest contemporary Vietnamese RAILWAY STATION waiting area. Exactly one blank lined loose notebook page clipped to a plain navy notice board; one unoccupied wooden bench and one small warm lamp beside it. Through the doorway show parallel railway tracks and a plain platform canopy, no train text. Red petal on the bench. No waterfront, harbor, sea, boats, lighthouse, mountains, writing, lettering or numbers. Entirely fictional architecture, warm morning diffuse light, refined semi-realistic stylized art, softly painted cream corner vignette.'],
 E_concept_cyclo_vip:['Extra undersized wheel near passenger footboard','Full original Vietnamese pedal cyclo in front three-quarter studio view. EXACTLY THREE WHEELS: two equal large front passenger wheels, one large rear driver wheel. No fourth wheel, no small wheel under footboard. Passenger compartment at front, driver saddle behind it, clear coherent rear pedaling frame. Safe plain fabric canopy. Pearl cream metallic body, teal wave inlay, subtle warm white lamps, restrained red stitching. No trailer, motor, lettering, logo, number, badge or people. Entire vehicle visible on neutral warm gray studio floor, refined semi-realistic stylized 3D render, mechanically coherent proportions.'],
 E_concept_boat_kha:['Unrequested trailer and tiny generated marking','One original compact passenger river boat ONLY, full front three-quarter view, sitting afloat on a very shallow calm neutral gray studio water surface. Deep navy satin hull with cream abstract wave stripe, brushed metal railings, cream navy seats, plain compact outboard motor. Simple functional open cockpit. NO trailer, wheels, land vehicle, support stand, writing, labels, lettering, registration, numbers, logo, badges or people anywhere, including the motor and hull. No identifiable production boat design. Full hull visible, generous margin, soft diffuse studio light, refined semi-realistic stylized 3D concept.'],
};
const stateFile=path.join(root,'docs/art/CDE_replacements.json');
const records=fs.existsSync(stateFile)?JSON.parse(fs.readFileSync(stateFile,'utf8')):[];
const imageRows=entries().filter(r=>r.event==='image'&&r.batch_id==='batch_6adc8173a9d8819083a588f927990246'||r.tag?.startsWith('CDE-redo-'));
const spent=imageRows.reduce((s,r)=>s+(r.usd??cost(r.usage,r.batch===true)),0);
const pending=Object.entries(fixes).filter(([id])=>!records.some(r=>r.id===id));
const reserve=pending.reduce((s,[id,[,prompt]])=>s+ceiling({...manifest.find(r=>r.id===id),prompt},false),0);
if(spent+reserve>25)throw Error('C–E task cap exceeded');
// Sequential requests keep the reservation ledger and review state easy to reconcile.
for(const [id,[reason,prompt]] of pending){
 const base=manifest.find(r=>r.id===id),dir=path.join(work,'replacements',id);fs.mkdirSync(dir,{recursive:true});
 const promptFile=path.join(dir,'prompt.txt');fs.writeFileSync(promptFile,prompt);
 const args=['tools/ai/oa_image.mjs','--prompt-file',promptFile,'--model',base.model,'--size',base.size,'--quality',base.quality,'--out',dir,'--tag','CDE-redo-'+id,'--cap','1000',...(base.background?['--background',base.background]:[])];
 const response=await new Promise((resolve,reject)=>{const child=spawn(process.execPath,args,{cwd:root,windowsHide:true});let out='',err='';child.stdout.on('data',d=>out+=d);child.stderr.on('data',d=>err+=d);child.on('error',reject);child.on('close',code=>{if(code!==0)return reject(Error(out+' '+err));try{resolve(JSON.parse(out.trim()));}catch(e){reject(e);}});});
 const source=response.files[0],dest=path.join(work,'final',base.group,id+'.png'),old=path.join(work,'rejected',id+'-v1.png');fs.mkdirSync(path.dirname(old),{recursive:true});if(!fs.existsSync(old))fs.copyFileSync(dest,old);fs.copyFileSync(source,dest);
 records.push({id,reason,prompt,source,rejected:old,usage:response.usage,usd:cost(response.usage),command:[process.execPath,...args]});fs.writeFileSync(stateFile,JSON.stringify(records,null,2)+'\n');
 console.log(JSON.stringify({id,ok:true,usd:cost(response.usage)}));
}
