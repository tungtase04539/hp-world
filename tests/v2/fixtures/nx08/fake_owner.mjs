// Node-only owner for NX210. It never launches a browser or another server process.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {createHash} from 'node:crypto';

const out=process.env.NX08_OUT,caseDir=process.env.NX210_CASE_DIR;
const option=name=>process.argv.find(arg=>arg.startsWith(name+'='))?.slice(name.length+1);
const requestedPort=Number(option('--remote-debugging-port'));
const profile=option('--user-data-dir')||process.env.NX08_PROFILE_DIR;
const log=event=>fs.appendFileSync(path.join(out,'fake-events.jsonl'),JSON.stringify({at:Date.now(),...event})+'\n');
const sockets=new Set();let requests=0,connections=0,terminating=false;
const server=http.createServer((request,response)=>{
 if(request.url!=='/json/version'){response.writeHead(404).end();return;}
 const id=++requests;log({event:'health-start',id});
 setTimeout(()=>{
  if(process.env.NX210_POST_HEALTH_FAIL==='1'&&fs.existsSync(path.join(caseDir,'post-health-fail'))){response.writeHead(503).end();log({event:'health-finish',id});return;}
  const port=process.env.NX210_MISMATCH==='1'?actualPort+1:actualPort;
  response.setHeader('content-type','application/json');
  response.end(JSON.stringify({webSocketDebuggerUrl:`ws://127.0.0.1:${port}/devtools/browser/nx210`}));
  log({event:'health-finish',id});
 },Number(process.env.NX210_HEALTH_DELAY_MS||0));
});
server.on('connection',socket=>{sockets.add(socket);socket.on('close',()=>sockets.delete(socket));});
server.on('upgrade',(request,socket)=>{
 if(process.env.NX210_WS_REFUSE==='1'){socket.destroy();return;}
 if(process.env.NX210_WS_HANG==='1')return;
 const accept=createHash('sha1').update(request.headers['sec-websocket-key']+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
 socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+accept+'\r\n\r\n');
 log({event:'websocket',connections:++connections});
 socket.on('data',data=>{if((data[0]&15)===8)socket.end(Buffer.from([0x88,0]));});
 socket.on('error',()=>{});
});
// A legacy fixed port can be taken before the real owner binds. Port zero avoids it.
let squatter;
if(process.env.NX210_SQUATTER==='1'&&requestedPort){
 squatter=http.createServer((_request,response)=>response.end(JSON.stringify({webSocketDebuggerUrl:`ws://127.0.0.1:${requestedPort}/wrong-owner`})));
 await new Promise((resolve,reject)=>{squatter.once('error',reject);squatter.listen(requestedPort,'127.0.0.1',resolve);});
}
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(squatter?0:requestedPort,'127.0.0.1',resolve);});
const actualPort=server.address().port;
if(profile){fs.mkdirSync(profile,{recursive:true});fs.writeFileSync(path.join(profile,'DevToolsActivePort'),actualPort+'\n/devtools/browser/nx210\n');}
fs.writeFileSync(path.join(out,'fake-owner.json'),JSON.stringify({pid:process.pid,requestedPort,actualPort,squatterPort:squatter?.address().port??null})+'\n');
for(let i=0;i<55;i++)console.log('NX210 owner log line '+i);
log({event:'listening',port:actualPort});

function closeHTTP(){
 log({event:'http-close'});server.close();
 for(const socket of sockets)socket.destroy();
}
const timer=setInterval(()=>{
 if(terminating||!caseDir||!fs.existsSync(path.join(caseDir,'child-started')))return;
 if(process.env.NX210_CLOSE_ONLY_MS!==undefined){terminating=true;setTimeout(closeHTTP,Number(process.env.NX210_CLOSE_ONLY_MS));return;}
 const delay=process.env.NX210_EXIT_AFTER_MS;
 if(delay===undefined)return;
 terminating=true;
 const ms=Number(delay),lead=Number(process.env.NX210_HTTP_CLOSE_LEAD_MS||0);
 if(lead)setTimeout(closeHTTP,Math.max(0,ms-lead));
 setTimeout(()=>{log({event:'exit',code:Number(process.env.NX210_EXIT_CODE||137)});process.exit(Number(process.env.NX210_EXIT_CODE||137));},ms);
},10);
process.on('SIGTERM',()=>{
 log({event:'SIGTERM'});clearInterval(timer);closeHTTP();squatter?.close();
 setTimeout(()=>process.exit(0),Number(process.env.NX210_CLOSE_DELAY_MS||0));
});
