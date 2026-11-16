// Run the repository's required world gates against a port-zero local server.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath} from 'node:url';
import {spawn,execFileSync} from 'node:child_process';
const ROOT=fileURLToPath(new URL('../../../',import.meta.url)),E=path.resolve(process.argv[2]||'/Users/macstudio/hp-world-work/jobs-out/LTOVAL1');
const scratch=path.join(E,'gates-tmp');fs.mkdirSync(scratch,{recursive:true});process.env.TMPDIR=scratch;
const sha=fs.readFileSync(path.join(ROOT,'js/assets.js'),'utf8').match(/export const ASSETS_SHA = '([a-f0-9]+)'/)[1],cache=new Map(),missing=[];
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.glb':'model/gltf-binary','.wasm':'application/wasm','.ogg':'audio/ogg'};
const server=http.createServer((req,res)=>{
 const rel=decodeURIComponent(new URL(req.url,'http://local').pathname).replace(/^\/+/, '')||'index.html';
 if(rel.split('/').includes('..'))return res.writeHead(403).end();
 const file=path.join(ROOT,rel);let bytes;
 try{if(fs.existsSync(file)&&fs.statSync(file).isFile())bytes=fs.readFileSync(file);
  else if(/^(assets|assets_lite)\//.test(rel)){
   if(!cache.has(rel)){try{cache.set(rel,execFileSync('git',['show',sha+':'+rel],{cwd:ROOT,timeout:60000,maxBuffer:128<<20,stdio:['ignore','pipe','ignore']}));}catch{cache.set(rel,null);}}
   bytes=cache.get(rel);
  }
 }catch{}
 if(!bytes){missing.push(rel);return res.writeHead(404).end();}
 res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'}).end(bytes);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const port=server.address().port;
const results=[];
try{
 for(const [id,args]of [['diag',['tools/diag.mjs','--port',String(port)]],['waterbfs',['tools/waterbfs.mjs']],['tour',['tools/tour.mjs','--port',String(port),'--out',path.join(E,'tour'),'--wait','600']]]){
  const log=fs.openSync(path.join(E,'logs/'+id+'.log'),'w');
  const child=spawn('/opt/homebrew/bin/timeout',['1200s',process.execPath,...args],{cwd:ROOT,env:{...process.env,HPW_NO_DEPLOY:'1',HPW_DEBUG_DIR:scratch,CHROME_PATH:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',HPW_QA_EXTRA:'&server=off&assetsrc=local&qaTier=3&timefreeze=1&time=13:00&weather=clear&aq=0'},stdio:['ignore',log,log]});
  const code=await new Promise(r=>child.on('exit',r));fs.closeSync(log);results.push({id,code});console.log('LTOVAL1_GATE '+JSON.stringify({id,code}));
 }
}finally{await new Promise(r=>server.close(r));fs.writeFileSync(path.join(E,'gates.json'),JSON.stringify({port,results,missing:[...new Set(missing)]},null,2)+'\n');}
