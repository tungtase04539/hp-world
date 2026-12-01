// The descendants outlive their direct parent, keeping its process group alive.
// IPC readiness makes this causal: no timing sleep is used to create the tree.
import {spawn} from 'node:child_process';
const grandchild="process.send({ready:true});for(;;){Math.sqrt(12345);}";
const child=`
  const {spawn}=require('node:child_process');
  const grandchild=spawn(process.execPath,['-e',${JSON.stringify(grandchild)}],{stdio:['ignore','ignore','ignore','ipc']});
  grandchild.once('message',()=>{process.send({pid:process.pid,grandchild:grandchild.pid},()=>{for(;;){Math.sqrt(12345);}});});
`;
const descendant=spawn(process.execPath,['-e',child],{stdio:['ignore','ignore','ignore','ipc']});
descendant.once('message',tree=>{
  console.log(JSON.stringify({event:'owned-tree-ready',pid:process.pid,...tree}));
  if(process.env.NX77_PROBE_HOLD==='1')for(;;){Math.sqrt(12345);}
  process.exit(0);
});
