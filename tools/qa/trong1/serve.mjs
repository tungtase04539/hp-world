import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const E=path.resolve(process.argv[2]),isBase=process.argv.includes('--base'),ROOT=isBase?path.join(E,'base'):path.resolve(fileURLToPath(new URL('../../../',import.meta.url)));
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.jpg':'image/jpeg','.png':'image/png','.wasm':'application/wasm','.svg':'image/svg+xml','.woff2':'font/woff2'};
export const server=http.createServer((req,res)=>{try{
 const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname),prefix=pathname.startsWith('/base-tip/')?'/base-tip/':pathname.startsWith('/base/')?'/base/':null,base=prefix?path.join(E,prefix.slice(1,-1)):pathname.startsWith('/evidence/')?E:pathname.startsWith('/owner/')?E:ROOT;
 const rel=prefix?pathname.slice(prefix.length):pathname.slice(1)||'index.html',file=path.resolve(base,rel);
 if(!file.startsWith(base+path.sep)||!fs.statSync(file).isFile())throw Error('missing');res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.setHeader('Cache-Control','no-store');fs.createReadStream(file).pipe(res);
 }catch{res.writeHead(404);res.end('missing');}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));fs.writeFileSync(path.join(E,'qa/server'+(isBase?'_base':'')+'.json'),JSON.stringify({pid:process.pid,port:server.address().port,cwd:ROOT}));console.log('TRONG1_SERVER '+server.address().port);
process.on('SIGTERM',()=>server.close());
