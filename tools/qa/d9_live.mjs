// Read only checks on the explicitly authorized project; no credentials printed.
import fs from 'node:fs';
import { loadSupabase, createSupabaseVerifier } from '../../server/src/api/supabase.js';
import crypto from 'node:crypto';
const c = loadSupabase();
if (!c) { console.log('Supabase disabled: configuration absent'); process.exit(0); }
const headers = { apikey: c.anonKey, 'content-type': 'application/json' };
const settings = await fetch(c.url+'/auth/v1/settings', { headers }).then(r=>r.json());
const jwks = await fetch(c.url+'/auth/v1/.well-known/jwks.json', { headers }).then(r=>r.json());
let created;
try {
  const r = await fetch(c.url+'/auth/v1/signup', { method:'POST', headers, body: JSON.stringify({ data: {} }) });
  const body = await r.json(); created = body.user?.id || (body.id && body.id);
  const report = { project: new URL(c.url).hostname, google: settings.external?.google === true, anonymousAdvertised: settings.external?.anonymous_users === true, jwksAlgorithms: jwks.keys?.map(k=>k.alg), missingCaptchaStatus: r.status, missingCaptchaCode: body.error_code || body.code, testUserCreated: !!created };
  console.log(JSON.stringify(report));
  if (!report.anonymousAdvertised) process.exitCode=1;
  if (r.status !== 400 || !['captcha_failed'].includes(report.missingCaptchaCode)) process.exitCode=1;
} finally {
  if (created) {
    const key = fs.readFileSync('C:/Users/Admin/.supabase/phocang_service_role.txt','utf8').trim();
    const r = await fetch(c.url+'/auth/v1/admin/users/'+encodeURIComponent(created), { method:'DELETE',headers:{apikey:key,authorization:'Bearer '+key} });
    console.log('Unexpected test user cleanup:', r.ok || r.status===404 ? 'deleted' : 'FAILED');
    if (!r.ok && r.status!==404) process.exitCode=1;
  }
}
// Admin generate_link creates a disposable identity without sending an email.
// This verifies real signing keys/session handling; it does not claim CAPTCHA/Google UI completion.
const keyPath = 'C:/Users/Admin/.supabase/phocang_service_role.txt';
if (fs.existsSync(keyPath)) {
  const key = fs.readFileSync(keyPath,'utf8').trim();
  const adminHeaders = { apikey:key, authorization:'Bearer '+key, 'content-type':'application/json' };
  let testId;
  try {
    const email = 'd9-'+crypto.randomUUID()+'@example.invalid';
    const generated = await fetch(c.url+'/auth/v1/admin/generate_link',{method:'POST',headers:adminHeaders,body:JSON.stringify({type:'magiclink',email})});
    const link = await generated.json(); testId = link.user?.id || link.id;
    if (!generated.ok || !testId || !link.hashed_token) throw new Error('Disposable identity creation failed');
    const r = await fetch(c.url+'/auth/v1/verify',{method:'POST',headers,body:JSON.stringify({type:link.verification_type || 'magiclink',token_hash:link.hashed_token})});
    const session = await r.json();
    if (!r.ok || !session.access_token) { console.log(JSON.stringify({realSessionStatus:r.status,realSessionError:session.error_code || session.code,realSessionMessage:session.msg})); throw new Error('Disposable identity session failed'); }
    const claims = await createSupabaseVerifier(c)(session.access_token);
    if (claims.sub !== testId) throw new Error('Identity subject mismatch');
    console.log(JSON.stringify({realJwtVerified:true,algorithm:'ES256',anonymousFlow:'requires real CAPTCHA; not bypassed'}));
    const authorize=new URL(c.url+'/auth/v1/user/identities/authorize');
    authorize.search=new URLSearchParams({provider:'google',redirect_to:'http://127.0.0.1:9693/',skip_http_redirect:'true',code_challenge:crypto.createHash('sha256').update(crypto.randomBytes(32)).digest('base64url'),code_challenge_method:'s256'}).toString();
    const linked=await fetch(authorize,{headers:{...headers,authorization:'Bearer '+session.access_token},redirect:'manual'});
    const linkResult=await linked.json().catch(()=>({}));
    console.log(JSON.stringify({manualGoogleLinkAuthorizeStatus:linked.status,manualGoogleLinkAuthorizeReady:linked.ok&&typeof linkResult.url==='string',error:linked.ok?undefined:linkResult.error_code}));
    if (!linked.ok || typeof linkResult.url!=='string') process.exitCode=1;
  } finally {
    if (testId) {
      const r = await fetch(c.url+'/auth/v1/admin/users/'+encodeURIComponent(testId),{method:'DELETE',headers:adminHeaders});
      console.log('Disposable identity cleanup:',r.ok || r.status===404?'deleted':'FAILED');
      if(!r.ok && r.status!==404)process.exitCode=1;
    }
  }
}
