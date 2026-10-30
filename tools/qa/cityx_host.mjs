// Immutable reviewed CITYX-2 comparison and current worktree, assigned ports.
import {serveActivities} from './act_overlay_host.mjs';
import fs from 'node:fs';
import path from 'node:path';
const hosts=[];
for(const [port,revision] of [[17520,'38babb22'],[17521,null]]){
  const server=await serveActivities({port,revision});
  // Iteration payloads stay outside Git until the single final cell commit.
  if(!revision&&process.env.CITYX_DATA_DIR){
    const original=server.listeners('request')[0],draft=path.resolve(process.env.CITYX_DATA_DIR);
    server.removeAllListeners('request');server.on('request',(req,res)=>{
      const name=new URL(req.url,'http://localhost').pathname;
      if(!name.startsWith('/content/cityx/'))return original(req,res);
      const relative=name.slice('/content/cityx/'.length),file=path.resolve(draft,relative);
      if(!file.startsWith(draft+path.sep)){res.writeHead(403).end();return;}
      try{const bytes=fs.readFileSync(file);res.writeHead(200,{'Content-Type':name.endsWith('.json')?'application/json':'application/octet-stream','Cache-Control':'no-store'}).end(bytes);}catch{res.writeHead(404).end();}
    });
  }
  hosts.push(server);console.log(`CITYX host :${port} ${revision||'worktree'} ${!revision&&process.env.CITYX_DATA_DIR||''}`);
}
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{for(const server of hosts)server.close();});
