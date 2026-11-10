import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
const prior='C:/Users/Admin/hp-world-work/phaseD/jobs/wt/GBG1/jobs-out/GBG1/deps/node_modules';
const pw='C:/Users/Admin/hp-world-work/rev-XB4HFUFU-function/pw/node_modules';
const roots=[process.cwd(),'C:/Users/Admin/hp-world-work/phaseD/jobs/GBG2-test-base'];
const link=(from,to)=>{
 if(fs.existsSync(to)){if(fs.realpathSync(to).toLowerCase()!==fs.realpathSync(from).toLowerCase())throw Error('Unexpected dependency '+to);return;}
 fs.symlinkSync(from,to,'junction');
};
const paths={esbuild:path.join(pw,'esbuild'),'playwright-core':path.join(pw,'playwright-core'),sharp:path.join(prior,'sharp'),ws:path.join(prior,'ws'),'web-push':path.join(prior,'web-push')};
for(const root of roots){
 fs.mkdirSync(path.join(root,'node_modules'),{recursive:true});
 for(const [name,from] of Object.entries(paths))link(from,path.join(root,'node_modules',name));
 link(prior,path.join(root,'server/node_modules'));
}
const require=createRequire(path.join(process.cwd(),'package.json'));
const result={installed:false,roots,packages:Object.fromEntries(Object.keys(paths).map(name=>[name,{resolved:require.resolve(name),source:fs.realpathSync(paths[name])}]))};
fs.writeFileSync('jobs-out/GBG2/dependencies.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
