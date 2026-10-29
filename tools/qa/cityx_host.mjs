// Immutable tonghop comparison and current worktree, on CITYX's assigned ports.
import {serveActivities} from './act_overlay_host.mjs';
const hosts=[];
for(const [port,revision] of [[17520,'5c0b443a'],[17521,null]]){
  hosts.push(await serveActivities({port,revision}));console.log(`CITYX host :${port} ${revision||'worktree'}`);
}
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{for(const server of hosts)server.close();});
