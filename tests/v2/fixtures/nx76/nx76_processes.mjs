import fs from 'node:fs';
export const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
export function snapshot(){
 const rows=new Map();
 for(const name of fs.readdirSync('/proc'))if(/^\d+$/.test(name))try{
  const raw=fs.readFileSync('/proc/'+name+'/stat','utf8'),parts=raw.slice(raw.lastIndexOf(')')+2).split(' ');
  rows.set(Number(name),{pid:Number(name),ppid:Number(parts[1]),pgid:Number(parts[2]),start:parts[19],rss:Number(parts[21])*4096,state:parts[0]});
 }catch(error){if(!['ENOENT','ESRCH','EACCES'].includes(error.code))throw error;}
 return rows;
}
export function track(root,owned,rows=snapshot()){
 let ids=new Set([root,...owned.keys()]),changed=true;
 while(changed){changed=false;for(const row of rows.values())if(ids.has(row.ppid)&&!ids.has(row.pid)){ids.add(row.pid);changed=true;}}
 for(const id of ids){const row=rows.get(id);if(row&&!owned.has(id))owned.set(id,row);}
 return rows;
}
export function live(owned,rows=snapshot()){return [...owned.values()].filter(row=>{const actual=rows.get(row.pid);return actual&&actual.start===row.start&&actual.state!=='Z';});}
export function signalOwned(owned,signal){const rows=snapshot(),errors=[];for(const row of live(owned,rows))try{process.kill(row.pid,signal);}catch(error){if(error.code!=='ESRCH')errors.push(error);}return errors;}
export async function until(predicate,ms=5000,label='fixture boundary'){
 const end=Date.now()+ms;
 while(Date.now()<end){const value=await predicate();if(value)return value;await pause(10);}throw Error(label+' deadline');
}
