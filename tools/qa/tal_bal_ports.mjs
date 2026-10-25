// Test-only listener guard. Ephemeral binds are assigned inside BAL's range.
// Fixed ports outside the range fail closed; do not silently borrow another package's range.
import net from 'node:net';
import {createRequire} from 'node:module';
const busy=new Set();
function claim(port) {
  if(Number(port)===0) {
    for(let p=10470;p<=10479;p++)if(!busy.has(p)){busy.add(p);return p;}
    throw Error('TAL_BAL_PORT_RANGE_EXHAUSTED');
  }
  if(!Number.isInteger(Number(port))||Number(port)<10470||Number(port)>10479)
    throw Error(`TAL_BAL_PORT_POLICY: prohibited listener ${port}`);
  busy.add(Number(port));return Number(port);
}
const listen=net.Server.prototype.listen;
net.Server.prototype.listen=function(...args) {
  let port;
  if(typeof args[0]==='object' && args[0]!==null) {
    port=claim(args[0].port);args[0]={...args[0],port};
  }else {port=claim(args[0]);args[0]=port;}
  this.once('close',()=>busy.delete(port));this.once('error',()=>busy.delete(port));
  return listen.apply(this,args);
};
// uWS bypasses net.Server, so guard its native listener as well.
try {
  const require=createRequire(new URL('../../server/package.json',import.meta.url));
  const u=require('uWebSockets.js'), app=u.App, close=u.us_listen_socket_close, tokens=new Map();
  u.App=(...args)=>{
    const instance=app(...args), original=instance.listen;
    instance.listen=function(...params) {
      const index=typeof params[0]==='string'?1:0, port=claim(params[index]);params[index]=port;
      const callback=params.at(-1);
      params[params.length-1]=token=>{if(token)tokens.set(token,port);else busy.delete(port);callback(token);};
      return original.apply(this,params);
    };
    return instance;
  };
  u.us_listen_socket_close=token=>{busy.delete(tokens.get(token));tokens.delete(token);return close(token);};
}catch(error) {
  if(error.message?.startsWith('TAL_BAL_'))throw error;
  // Missing native module keeps the existing ws fallback; no fake adapter.
}
