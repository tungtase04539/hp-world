// Ingest supplied vectors only. This tool does not draw or modify a path.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {LM,LM_FACE,EXTRAS,ROADS_DT} from '../../js/mapdata.js';
import {CHECKINS} from '../../js/shared/life2.js';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const json=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
const relocate=v=>typeof v==='string'?v.replaceAll('assets/','assets/v2/d6/'):Array.isArray(v)?v.map(relocate):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,w])=>[k,relocate(w)])):v;
function files(dir){return fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0).flatMap(e=>e.isDirectory()?files(path.join(dir,e.name)):[path.join(dir,e.name)]);}
function svgGate(s,name){
 if(/<(?:text|tspan|image|script)\b|\bhref\s*=|<!DOCTYPE|<!ENTITY|\bNaN\b/i.test(s))throw Error(`Design unsafe SVG: ${name}`);
 const stack=[];let roots=0;const clean=s.replace(/<!--[\s\S]*?-->/g,'').replace(/<\?xml[^?]*\?>/g,'');
 for(const m of clean.matchAll(/<([^>]+)>/g)){const t=m[1];if(t.startsWith('/')){if(stack.pop()!==t.slice(1).trim())throw Error(`Design malformed SVG: ${name}`);}else{const tag=t.match(/^([\w:-]+)\b/);if(!tag)throw Error(`Design malformed SVG: ${name}`);if(!stack.length)roots++;if(!t.endsWith('/'))stack.push(tag[1]);}}
 if(stack.length||roots!==1||!/^\s*<svg\b/.test(clean))throw Error(`Design malformed SVG: ${name}`);
}
export function generate(input){
 const outputs=new Map(),provenance={};
 const read=(p,hashes=provenance)=>{const bytes=fs.readFileSync(path.join(input,p));hashes[p]=sha(bytes);return bytes;};
 const data=(p,hashes)=>JSON.parse(read(p,hashes));
 const sourceArt=data('D6/data/so_art.json'),sourceSites=data('D6/data/sites.json'),sourceFrames=data('D6/data/frames.json'),layouts=data('D6/data/layouts.json'),plates=data('D6/data/plates.json'),style=data('D6/data/style.json');
 const d2=data('D2/icons.json'),d5=data('D5/data/d2_icons_add.json');
 // ICN1 is an additive Design source. Keep the historical D2/D5/D6 hashes in art;
 // the sprite manifest records the new sources alongside those original hashes.
 const icn1Hashes={},icn1=data('ICN1/data/d2_icons_add.json',icn1Hashes),icn1Art=data('ICN1/data/so_art.json',icn1Hashes);
 if(icn1.icons.length!==13||new Set(icn1.icons.map(r=>r.id)).size!==13||icn1.icons.some(r=>r.group!=='rare'||!r.id.startsWith('rare-')||r.symbol!==`d2-${r.id}`))throw Error('Design missing/different ICN1 icons');
 if(icn1Art.rows.length!==13||new Set(icn1Art.rows.map(r=>r.soId)).size!==13||icn1Art.iconGaps.length!==0||sourceArt.iconGaps.length!==13)throw Error('Design missing/different ICN1 art');
 for(const row of icn1Art.rows){
  const index=sourceArt.rows.findIndex(r=>r.soId===row.soId),gap=sourceArt.iconGaps.find(g=>g.soId===row.soId);
  if(index<0||!gap||sourceArt.rows[index].art.icon!==gap.fallbackIcon||row.page!=='rare'||row.art.iconMatch!=='exact'||Object.hasOwn(row,'fallbackIcon')||!icn1.icons.some(r=>r.id===row.art.icon))throw Error(`Design ICN1 art mismatch: ${row.soId}`);
  sourceArt.rows[index]=row;
 }
 sourceArt.iconGaps=icn1Art.iconGaps;
 let sprite=read('D2/assets/d2-icons.svg').toString();svgGate(sprite,'D2/assets/d2-icons.svg');
 const added=[];
 for(const row of [...d5.icons].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)){
  const src=`D5/${row.srcFile}`,s=read(src).toString();svgGate(s,src);const m=s.match(/^\s*<svg\b([^>]*)>([\s\S]*)<\/svg>\s*$/);if(!m)throw Error(`Design malformed SVG: ${src}`);
  const attrs=m[1].replace(/\s+(?:xmlns(?::\w+)?|width|height)="[^"]*"/g,'');added.push(`  <symbol id="${row.symbol}"${attrs}>${m[2]}</symbol>`);
 }
 added.push('<!-- ICN1: 13 self-made rare icons by Claude Design; owner approved 2026-11-08. -->');
 // Preserve the approved ICN1 source order and every path/attribute byte.
 for(const row of icn1.icons){
  const src=`ICN1/${row.srcFile}`,s=read(src,icn1Hashes).toString();svgGate(s,src);const m=s.match(/^\s*<svg\b([^>]*)>([\s\S]*)<\/svg>\s*$/);if(!m)throw Error(`Design malformed SVG: ${src}`);
  const attrs=m[1].replace(/\s+(?:xmlns(?::\w+)?|width|height)="[^"]*"/g,'');added.push(`  <symbol id="${row.symbol}"${attrs}>${m[2]}</symbol>`);
 }
 sprite=sprite.replace(/\s*<\/svg>\s*$/,`\n${added.join('\n')}\n</svg>\n`);svgGate(sprite,'merged sprite');
 const symbols=[...sprite.matchAll(/<symbol\b[^>]*\bid="([^"]+)"/g)].map(m=>m[1]);if(symbols.length!==196||new Set(symbols).size!==196)throw Error('Design missing/different D2/D5/ICN1 symbols');
 const icons=[['D2',d2.icons],['D5',d5.icons],['ICN1',icn1.icons]].flatMap(([pkg,rows])=>rows.map(({srcFile,...r})=>({
  ...r,file:`assets/v2/d2-icons.svg#${r.symbol}`,sourceId:`${pkg}:${r.id}`,
  sourceHashKey:pkg==='D2'?'D2/assets/d2-icons.svg':`${pkg}/${srcFile}`
 })));
 if(icons.length!==198||new Set(icons.map(r=>r.id)).size!==198||icons.some(r=>!symbols.includes(r.symbol)||r.aliasOf&&icons.find(a=>a.id===r.aliasOf)?.symbol!==r.symbol))throw Error('Design missing/different manifest icon');
 outputs.set('assets/v2/d2-icons.svg',Buffer.from(sprite));outputs.set('assets/v2/d2-icons.json',json({...d2,sprite:'assets/v2/d2-icons.svg',files:'assets/v2/d2-icons.svg#d2-<id>',counts:{...Object.fromEntries([...new Set(icons.map(r=>r.group))].map(g=>[g,icons.filter(r=>r.group===g).length])),total:198,drawn:196},icons,ingestion:{symbols:196,ids:198,sourceHashes:{...Object.fromEntries(Object.entries(provenance).filter(([p])=>p.startsWith('D2/')||p.startsWith('D5/'))),...icn1Hashes}}}));
 const assetFiles=files(path.join(input,'D6/assets'));if(assetFiles.length!==173)throw Error('Design missing D6 assets');
 for(const p of assetFiles){const rel=path.relative(path.join(input,'D6'),p).split(path.sep).join('/'),bytes=read('D6/'+rel);svgGate(bytes.toString(),'D6/'+rel);outputs.set(rel.replace('assets/','assets/v2/d6/'),bytes);}
 const landmarkSource=fs.readFileSync(path.join(root,'js/landmarks.js'),'utf8');const cutoff=landmarkSource.indexOf('\n];',landmarkSource.indexOf('export const LANDMARKS'))+3;if(cutoff<3)throw Error('LANDMARKS anchor changed');
 const lmCode=landmarkSource.slice(0,cutoff).replace(/^import[^\n]*\n/gm,'').replace('export const LANDMARKS','const LANDMARKS');
 const landmarks=vm.runInNewContext(lmCode+'\nLANDMARKS',{LM,LM_FACE,EXTRAS},{timeout:1000});
 if(landmarks.length!==27)throw Error('LANDMARKS contract changed');
 const landmarksById=Object.fromEntries(landmarks.map(p=>[p.id,p]));
 const art=relocate(sourceArt);art.format='so16.art/1';art.sites=relocate(sourceSites);art.derived={mission:{overlay:'assets/v2/d6/plates/anh_de.tile.svg'},kite:{kind:'plate',plateId:'dieu',tile:'assets/v2/d6/plates/dieu.tile.svg',plateFile:'assets/v2/d6/plates/dieu.svg'}};
 art.authoredMeta={};
 for(const file of ['cong_trinh','chuyen_cu','am_thuc','ca','dieu','do_hiem']){
  const p=`content/v2/so/${file}.json`,book=JSON.parse(fs.readFileSync(path.join(root,p)));for(const e of book.entries){const page={chuyen_cu:'stories',do_hiem:'rare'}[file]??file;art.authoredMeta[`so.${page}.${e.id}`]={zone:e.zone,...(e.kind?{kind:e.kind}:{}),...(e.legacy?{legacy:e.legacy}:{})};}
 }
 for(const gap of art.iconGaps){const row=art.rows.find(r=>r.soId===gap.soId);if(!row||row.art.icon!==gap.fallbackIcon)throw Error('Design gap mismatch');row.fallbackIcon=gap.fallbackIcon;}
 const places={},sites=sourceSites.sites;
 const roadPoint=(id)=>{const road=ROADS_DT.find(r=>r.id===id);if(!road)throw Error(`Missing sourced road ${id}`);const i=Math.floor((road.pts.length-1)/2);return {point:road.pts[i],src:`js/mapdata.js:ROADS_DT[id=${id}].pts[${i}]; estimate of site frontage`};};
 const explicit={lkt_row:174123362,nhathuong_row:174415363,tambac_river:236736628,tambac_bridge:240456236,benbinh:174121682,benbinh_ferry:174632239,cam_river:174632239};
 function sitePlace(id,siteId,kind,radius){
  const site=sites[siteId];if(!site)throw Error(`Design missing site ${siteId}`);let point,center;
  if(site.landmarkId&&landmarksById[site.landmarkId]){const p=landmarksById[site.landmarkId];point=[p.x,p.z];center=`js/landmarks.js:LANDMARKS[id=${site.landmarkId}] (discovery point; D6 site ${siteId})`;}
  else if(LM[site.landmarkId??siteId]){const key=site.landmarkId??siteId;point=LM[key];center=`js/mapdata.js:LM.${key}`;}
  else if(explicit[siteId]){const p=roadPoint(explicit[siteId]);point=p.point;center=p.src;}
  else throw Error(`Missing sourced point: ${siteId}`);
  // D6 gives height above ground/water, not a terrain elevation: both vertical aim and radius are estimates.
  return {id,kind,ref:kind==='landmark'?site.landmarkId:siteId,x:point[0],y:site.dims.h/2,z:point[1],subjectRadiusM:site.dims.h/2,visitRadiusM:radius,zone:site.waiting?null:site.zone,waiting:site.waiting,src:{center,y:`estimated: ground/water base 0 + D6.sites.${siteId}.dims.h / 2 (${site.dims.src})`,subjectRadiusM:`estimated: D6.sites.${siteId}.dims.h / 2 (${site.dims.src}); vertical silhouette`,visitRadiusM:kind==='landmark'?'js/main.js:landmark discovery radius 18m':'APPROACH_G16 §5.5: building radius25m (proposal)'}};
 }
 for(const row of art.rows){if(row.page==='landmarks'&&row.art.site)places[row.soId]=sitePlace(row.soId,row.art.site,'landmark',18);if(row.page==='cong_trinh')places[row.soId]=sitePlace(row.soId,row.art.site,'cong_trinh',25);}
 art.checkins={};
 for(const p of CHECKINS){
  const ar=art.rows.find(r=>r.soId===`so.photos.checkin_${p.id}`)?.art;if(!ar)throw Error(`Design missing checkin ${p.id}`);
  const site=sites[ar.site];const height=site?.dims.h??6;
  const place={kind:'checkin',ref:p.id,x:p.x,y:height/2,z:p.z,subjectRadiusM:height/2,visitRadiusM:12,zone:site?.zone??'K1',waiting:false,src:{center:`js/shared/life2.js:CHECKINS[id=${p.id}]`,y:site?`estimated: D6 site ${ar.site} height / 2, base0`:'estimated: garden canopy aim3m',subjectRadiusM:site?`estimated: D6 site ${ar.site} height / 2`:'estimated: garden canopy radius3m',visitRadiusM:'server/src/game/life2.js:checkin radius12m'}};
  art.checkins[p.id]={...place,art:ar};for(const prefix of ['checkin','spot']){const id=`so.photos.${prefix}_${p.id}`;places[id]={id,...place};}
 }
 const newRows=art.rows.filter(r=>r.proposed).map(r=>({id:r.soId,page:'landmarks',title:landmarksById[r.landmarkId].name,progressKey:r.soId,countsTowardProgress:true,landmarkId:r.landmarkId,waiting:r.waiting,zone:r.waiting?null:sites[r.landmarkId].zone,owner:'G16a',unlockKind:'proximity'}));
 const patches={};const aliases={opera:'opera',quanhoa:'quanhoa',lechan:'lechan',chosat:'market',port:'port',tambac:'lake'};for(const [tour,venue] of Object.entries(aliases))patches[`so.landmarks.tour_${tour}`]={progressKey:`so.landmarks.passport_${venue}`};patches['so.landmarks.tour_breakfast']={countsTowardProgress:false};
 const index=JSON.parse(fs.readFileSync(path.join(root,'content/v2/so_index.json')));for(const r of index.rows)if(r.legacySource==='titles')patches[r.id]={countsTowardProgress:false};
 for(const p of CHECKINS)for(const prefix of ['checkin','spot'])patches[`so.photos.${prefix}_${p.id}`]={progressKey:`so.photos.venue_${p.id}`};
 const rules={frameHalfFovFraction:.9,maxDistanceM:300,sizeBands:{small:[.15,.35],medium:[.30,.60],large:[.55,.90]},maxRollDeg:1.5,hours:{day:[[6,18]],night:[[18,24],[0,6]],golden_am:[[6,7]],golden_pm:[[17,18]]},rainThreshold:.15,api:{metadataMaxBytes:16384,maxImportIds:400,albumCapacity:100,imageMaxBytes:60000,tileMaxBytes:8000,imageLongEdge:512,tileWidth:160,tileHeight:160,bodyMaxBytes:107052,captureMaxAgeMs:90000,captureFutureMs:2000,cameraDistanceM:8,sessionMaxAgeMs:2500,ratePerSecond:3,rateBurst:12,albumPostsPerMinute:6,weatherStates:['clear','cloudy','overcast','drizzle','showers','thunderstorm','fog','cold','humid']},proposals:['sizeBands.small/large','maxDistanceM','maxRollDeg','api image/tile byte caps','capture/session/camera validation bounds'],sources:{geometry:'APPROACH_G16 §5.6, CONTRACT revision3; D1 §8',clock:'G0 gameHourFloat (injected), day7175 real seconds',rain:'js/shared/life2.js:.15',api:'CONTRACT revision3; router metadata16384 + encoded60000/8000 =107052'}};
 const prints=art.rows.filter(r=>r.page==='cong_trinh').map(r=>({id:`print.${r.soId.split('.').at(-1)}`,entryId:r.soId,art:r.art.plate,frameId:'tranh_cong_trinh',scaleBarM:r.art.scaleBarM,dims:r.art.dims}));
 const rewardRules=[['tem','frame','missions',1],['tranh_cong_trinh','frame','buildings',1],['ca_ky_luc','frame','weightedCatches',1],['danh_hieu','frame','activeLandmarks',12],['go_cham','frame','buildings',10],['hoa_phuong','frame','flowers',10],['cang_dem','frame','nightMissions',3],['la_bang','frame','missions',30],...[8,16,24].map(n=>[`so_landmarks_${n}`,'title','activeLandmarks',n])].map(([id,type,metric,threshold])=>({id,type,metric,threshold,source:'APPROACH_G16 §5.7',proposal:!['tem','tranh_cong_trinh','ca_ky_luc'].includes(id)}));
 art.provenance={sourceHashes:provenance,repoAnchors:Object.fromEntries(['js/landmarks.js','js/mapdata.js','js/shared/life2.js','js/shared/v2/so.js','js/shared/v2/ids.js','content/v2/so_index.json',...['cong_trinh','chuyen_cu','am_thuc','ca','dieu','do_hiem'].map(n=>`content/v2/so/${n}.json`)].map(p=>[p,sha(fs.readFileSync(path.join(root,p)))])),note:'Read-only supplied self-made art. ICN1 closes all 13 rare drawings (Claude Design, owner approved 2026-11-08); estimates are proposals.'};
 const frames=relocate(sourceFrames);for(const [id,frame]of Object.entries(frames.frames))frame.cssBorderImage=frame.cssBorderImage.replace(`url(${id}.svg)`,`url(assets/v2/d6/frames/${id}.svg)`);
 const generated={rows:{format:'so16.rows/1',rows:newRows,places},places:{format:'so16.places/1',places},overlay:{format:'so16.overlay/1',patches},art,frames:{format:'so16.frames/1',...frames},layout:{format:'so16.layout/1',layouts:relocate(layouts),plates:relocate(plates),style:relocate(style),rules},rewards:{format:'so16.rewards/1',freeFrames:['vien_kem','vien_trang','polaroid','phim'],rules:rewardRules,prints}};
 for(const [name,value] of Object.entries(generated))outputs.set(`content/v2/so16/${name}.json`,json(value));return outputs;
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
 const args=process.argv.slice(2),i=args.indexOf('--input');if(i<0||!args[i+1])throw Error('Use --input <supplied design directory> [--check]');const expected=generate(path.resolve(args[i+1]));let failures=0;
 for(const [rel,bytes] of expected){const target=path.join(root,rel);if(args.includes('--check')){if(!fs.existsSync(target)||!fs.readFileSync(target).equals(bytes)){console.error(`DIFF ${rel}`);failures++;}}else{fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,bytes);}}
 if(args.includes('--check')&&fs.existsSync(path.join(root,'assets/v2/d6')))for(const p of files(path.join(root,'assets/v2/d6'))){const rel=path.relative(root,p).split(path.sep).join('/');if(!expected.has(rel)){console.error(`EXTRA ${rel}`);failures++;}}
 console.log(`${args.includes('--check')?'CHECK':'GENERATED'} ${expected.size} files; ${failures} differences`);process.exitCode=failures?1:0;
}
