import fs from 'node:fs';
const out='C:/Users/Admin/hp-world-work/phaseD/c2/c2a-evidence';
const read=p=>fs.existsSync(p)?fs.readFileSync(p,'utf8'):null;
const summary={functionalOnly:true,performanceAcceptance:false,tests:{},exits:{},publicSolo:[],generatedAt:new Date().toISOString()};
for(const name of ['client','client-dom','talent-unit','pages','net','server','acceptance','i18n','content','assets','water']){
 const folder=[out,out+'/final'].filter(p=>fs.existsSync(`${p}/${name}.log`)).sort((a,b)=>fs.statSync(`${b}/${name}.log`).mtimeMs-fs.statSync(`${a}/${name}.log`).mtimeMs)[0]||out;
 const log=read(`${folder}/${name}.log`);if(log===null)continue;
 const counts=Object.fromEntries([...log.matchAll(/(?:ℹ|#)\s*(tests|pass|fail|skipped|cancelled)\s+(\d+)/g)].map(m=>[m[1],Number(m[2])]));
 const failures=[...log.matchAll(/^✖ (.+)$/gm)].map(m=>m[1].replace(/\s+\([\d.]+ms\)$/,'')).filter(s=>s!=='failing tests:');
 summary.tests[name]={log:`${folder}/${name}.log`,...counts,exit:read(`${folder}/${name}.exit`)?.trim()??null,failures:[...new Set(failures)]};
}
for(const file of fs.readdirSync(out).filter(p=>p.endsWith('.exit')))summary.exits[file.slice(0,-5)]=read(out+'/'+file)?.trim();
for(const [name,result] of Object.entries(summary.tests))if(result.exit!==null)summary.exits[name]=result.exit;
const solo=read(out+'/solo/solo.json');
if(solo)summary.publicSolo=JSON.parse(solo).map(r=>({name:r.name,ok:r.ok,errors:r.errors,external:r.external.length,ws:r.ws.length,httpFailures:r.failed.length,legalPages:r.legal?.length}));
fs.writeFileSync(out+'/summary.json',JSON.stringify(summary,null,2));
console.log(JSON.stringify(summary,null,2));
