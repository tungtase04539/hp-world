// Vérifie les identités publiques et la séquence CITYX sans modifier leur contenu.
import fs from 'node:fs';
import {decodeRB,FP_FIELDS} from '../../../js/buildings_data.js';
import {RB_B64} from '../../../js/buildings_real.js';
import {RB_B64 as BASE} from '/work/base-regen/js/buildings_real.js';
import {interiorPlaces as current} from '../../../js/shared/interior.js';
import {interiorPlaces as previous} from '/work/base-regen/js/shared/interior.js';
import {createHash} from 'node:crypto';
import {centroid} from '../../bgeom.mjs';
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
function rows(b64){const D=decodeRB(b64);return Array.from({length:D.nB},(_,b)=>{const pts=[];for(let v=D.vStart[b];v<D.vStart[b+1];v++)pts.push([D.x[v],D.z[v]]);const c=centroid(pts);return {c,r:Math.hypot(...c),row:{pts,...Object.fromEntries(['floors','style','roof','wall','flags','info','seed'].map(f=>[f,D[f][b]])),fp:D.fpE[b]>=0?Object.fromEntries(FP_FIELDS.map(f=>[f,D.fp[f][D.fpE[b]]])):null}};});}
const a=rows(BASE),b=rows(RB_B64),band=r=>r.filter(x=>x.r>1600&&x.r<=1750).map(x=>x.row);
const old=previous(),next=current(),catalogEqual=JSON.stringify(old)===JSON.stringify(next);
const spots=JSON.parse(fs.readFileSync(new URL('../../../content/discover/spots.json',import.meta.url))),publicIds=spots.filter(s=>s.source.startsWith('rb-')).map(s=>({id:s.source,found:next.some(p=>p.id===s.source&&Math.hypot(p.x-s.x,p.z-s.z)<.02)}));
const out={catalogEqual,catalogCount:old.length,publicIds,cityxSequenceEqual:sha(band(a))===sha(band(b)),cityxBeforeSha256:sha(band(a)),cityxAfterSha256:sha(band(b)),cityxCount:band(a).length};
fs.writeFileSync('/work/evidence/e3b/identity.json',JSON.stringify(out,null,2)+'\n');console.log(JSON.stringify(out));if(!catalogEqual||publicIds.some(s=>!s.found)||!out.cityxSequenceEqual)process.exitCode=1;
