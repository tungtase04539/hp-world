import fs from 'node:fs';
export async function monitor(g,output){
 const c=await g.ctx.newCDPSession(g.pg);await c.send('Debugger.enable');let last=Date.now(),pending=false,captured=false;
 c.on('Debugger.paused',async e=>{if(captured)return;captured=true;const frames=[];for(const f of e.callFrames){const v={};for(const name of ['w','h','cx','cz','metres','yaw','northUp','ppm','tp','loX','hiX','loZ','hiZ','ix','iz','arguments'])v[name]=await c.send('Debugger.evaluateOnCallFrame',{callFrameId:f.callFrameId,expression:name,returnByValue:true}).catch(x=>({error:String(x)}));frames.push({name:f.functionName,location:f.location,locals:v});}fs.writeFileSync(output,JSON.stringify({at:new Date().toISOString(),frames},null,2));await c.send('Debugger.resume').catch(()=>{});await g.br.close();});
 const t=setInterval(()=>{if(captured)return;if(Date.now()-last>15000){c.send('Debugger.pause').catch(()=>{});return;}if(pending)return;pending=true;g.pg.evaluate(()=>performance.now()).then(()=>{last=Date.now();pending=false}).catch(()=>{});},1000);t.unref();g.br.on('disconnected',()=>clearInterval(t));
}
