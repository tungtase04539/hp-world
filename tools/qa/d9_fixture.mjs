// Loopback-only disposable fixture. No owner config, cloud identity, or persistent DB.
import { testConfig } from '../../server/test/helpers/client.mjs';
import { startServer } from '../../server/src/main.js';
import { generateKeyPair, createLocalJWKSet, exportJWK, SignJWT } from '../../server/node_modules/jose/dist/webapi/index.js';
import { createSupabaseVerifier } from '../../server/src/api/supabase.js';
const url='https://jenbqabgxlnefxaoxeoc.supabase.co',sub='12345678-2222-4333-8444-123456789012';
const {privateKey,publicKey}=await generateKeyPair('ES256');
const keySet=createLocalJWKSet({keys:[{...await exportJWK(publicKey),kid:'d9-fixture',alg:'ES256'}]});
const app=await startServer({config:testConfig({INVITE_REQUIRED:'false'}),ports:{game:9804,admin:9805},supabaseConfig:{url,anonKey:'test-only',siteKey:'1x00000000000000000000AA'},supabaseVerify:createSupabaseVerifier({url,keySet})});
app.provide('supabaseUserFetch', async () => ({ok:true,json:async()=>({id:sub,is_anonymous:false,identities:[{provider:'google',identity_data:{sub:'fixture-google-sub'}}]})}));
app.http.get('/qa/d9/token',async req=>new SignJWT({role:'authenticated',is_anonymous:req.queryObj?.linked!=='1',app_metadata:{providers:req.queryObj?.linked==='1'?['google']:['anonymous']}}).setProtectedHeader({alg:'ES256',kid:'d9-fixture'}).setIssuer(url+'/auth/v1').setAudience('authenticated').setSubject(sub).setIssuedAt().setExpirationTime('10m').sign(privateKey).then(token=>({token})));
let stopping=false;
async function stop(){if(stopping)return;stopping=true;await app.stop();process.exit(0);}
process.on('SIGTERM',stop);process.on('SIGINT',stop);
console.log('D9 fixture ready on loopback 9804/9805');
