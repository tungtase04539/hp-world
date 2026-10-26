// Mounted only by the disposable verification Compose; never part of a release image.
import fs from 'node:fs';
import {createLocalJWKSet} from '/app/server/node_modules/jose/dist/webapi/index.js';
import {loadConfig} from '/app/server/src/config.js';
import {startServer} from '/app/server/src/main.js';
import {createSupabaseVerifier} from '/app/server/src/api/supabase.js';
const loaded=loadConfig({envFile:null});
// Disposable local PG has no Supabase CA; this deviation is reported, never shipped.
const config={...loaded,db:{...loaded.db,requireSsl:false}};
const supabaseConfig={url:'https://jenbqabgxlnefxaoxeoc.supabase.co',anonKey:'fixture-public-only',siteKey:'1x00000000000000000000AA'};
const realFetch=globalThis.fetch;
globalThis.fetch=async(url,options)=>{
 if(new URL(url).hostname==='rtc.live.cloudflare.com')throw new Error('Live Realtime verification is reserved for opening checklist');
 if(String(url).startsWith(supabaseConfig.url)) {
  if(!String(url).endsWith('/auth/v1/user'))throw new Error('Unexpected fixture identity request');
  const payload=JSON.parse(Buffer.from(String(options.headers.authorization||options.headers.Authorization).split('.')[1],'base64url'));
  return Response.json({id:payload.sub,is_anonymous:false,identities:[{provider:'google',identity_data:{sub:'fixture-'+payload.sub}}]});
 }
 return realFetch(url,options);
};
const app=await startServer({config,supabaseConfig,supabaseVerify:createSupabaseVerifier({url:supabaseConfig.url,keySet:createLocalJWKSet(JSON.parse(fs.readFileSync('/fixture/jwks.json')))})});
for(const sig of ['SIGINT','SIGTERM'])process.on(sig,async()=>{await app.stop(sig);process.exit(0);});
