// CPU regression preload. Confine ephemeral and fixed listeners to TAL-B.
import net from 'node:net';
import {createRequire} from 'node:module';
const reserved=new Set();
const redirects=JSON.parse(process.env.HPW_TAL_B_PORT_MAP || '{}');
const nativeFetch=globalThis.fetch;
globalThis.fetch=function(input,options) {
 const raw=typeof input==='string'?input:input instanceof URL?input.href:null;
 if(raw) {
  const url=new URL(raw);
  if(['127.0.0.1','localhost','[::1]'].includes(url.hostname)&&redirects[url.port]) {
   url.port=String(redirects[url.port]);return nativeFetch(url,options);
  }
 }
 return nativeFetch(input,options);
};
const first=Number(process.env.HPW_TAL_B_CPU_FIRST || 10431);
if(!Number.isInteger(first)||first<10431||first>10439)throw Error('TAL_B_PORT_RANGE_INVALID');
function allocate(requested) {
 const n=Number(requested);
 if(!Number.isInteger(n)||n<0||n>65535)throw Error(`TAL_B_PORT_INVALID:${requested}`);
 if(n===0 || n<10430 || n>10439) {
  // 10430 belongs to the GPU/static harness; CPU services use 10431..10439.
  for(let p=first;p<=10439;p++) if(!reserved.has(p)){
   reserved.add(p);
   if(n!==0){redirects[n]=p;process.env.HPW_TAL_B_PORT_MAP=JSON.stringify(redirects);}
   return p;
  }
  throw Error('TAL_B_PORTS_EXHAUSTED');
 }
 reserved.add(n);return n;
}
const original=net.Server.prototype.listen;
net.Server.prototype.listen=function(...args) {
 const config=args[0];
 const p=allocate(typeof config==='object'?config.port:config);
 args[0]=typeof config==='object'?{...config,port:p}:p;
 const release=()=>reserved.delete(p);
 this.once('close',release);this.once('error',release);
 return original.apply(this,args);
};
const require=createRequire(new URL('../../server/package.json',import.meta.url));
try {
 const native=require('uWebSockets.js'),make=native.App,close=native.us_listen_socket_close,ports=new Map();
 native.App=(...options)=>{
  const app=make(...options),listen=app.listen;
  app.listen=function(...args) {
   const i=typeof args[0]==='string'?1:0,p=allocate(args[i]),callback=args.at(-1);
   args[i]=p;
   args[args.length-1]=socket=>{if(socket)ports.set(socket,p);else reserved.delete(p);callback(socket);};
   return listen.apply(this,args);
  };
  return app;
 };
 native.us_listen_socket_close=socket=>{reserved.delete(ports.get(socket));ports.delete(socket);return close(socket);};
} catch(e) {if(e.code!=='MODULE_NOT_FOUND')throw e;}
