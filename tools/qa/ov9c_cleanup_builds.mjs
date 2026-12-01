// Remove only explicitly named OV9-C disposable Pages outputs after their hosts close.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const root=fs.realpathSync('C:/Users/Admin/AppData/Local/Temp');
const allowed=new Set(['hp-online-verify-haiphong3d-ov9c-next.tmp','hp-online-verify-phocang-ov9c','hp-online-verify-haiphong3d-ov9c']);
for(const name of process.argv.slice(2)){
 assert.ok(allowed.has(name),'Only owned OV9-C outputs may be removed');
 const target=path.join(root,name);
 if(!fs.existsSync(target))continue;
 assert.equal(fs.realpathSync(target),target);
 const marker=name.endsWith('.tmp')?path.join(target,'.hpw_pages_tmp'):target+'.build.json';
 assert.ok(fs.existsSync(marker),'Pages ownership marker required');
 const row={target,marker,removedAt:new Date().toISOString()};
 fs.rmSync(target,{recursive:true});
 if(!name.endsWith('.tmp'))fs.unlinkSync(marker);
 console.log(JSON.stringify(row));
}
