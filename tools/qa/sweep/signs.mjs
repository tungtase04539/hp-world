import fs from 'node:fs';
import {SHOP_SIGNS} from '../../../js/shopsigns.js';
const errors=[];
const knownUnaccented=/\b(CA PHE|TAP HOA|BANH MI|DIEN THOAI|GIAI KHAT|SUA XE|NHA THUOC|HAI PHONG)\b/;
for(const [x,z,,text] of SHOP_SIGNS) {
 if(text.includes('\ufffd')||/[\u0000-\u001f]/.test(text)||knownUnaccented.test(text))errors.push({x,z,text,type:'sign-text-encoding-or-missing-diacritics',source:'tools/pano_loop/gen_shopsigns.mjs'});
}
const out=process.argv[2]||'C:/Users/Admin/hp-world-work/phaseD/qasweep';
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(out+'/signs.json',JSON.stringify({checked:SHOP_SIGNS.length,unique:new Set(SHOP_SIGNS.map(r=>r[3])).size,errors,limitation:'Source strings only; rendered atlas/canvas still requires visual review. No Vietnamese OCR.'},null,2));
console.log(`sign strings: ${SHOP_SIGNS.length}; suspects: ${errors.length}`);
if(errors.length)process.exitCode=1;
