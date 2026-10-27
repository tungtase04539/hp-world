import fs from 'node:fs';
import crypto from 'node:crypto';
const hash=x=>crypto.createHash('sha256').update(x).digest('hex');
const hmac=(k,v)=>crypto.createHmac('sha256',k).update(v).digest();
const enc=x=>encodeURIComponent(x).replace(/[!'()*]/g,c=>'%'+c.charCodeAt(0).toString(16).toUpperCase());
export function s3Storage(config){
 function signed(method,id='',query={}){
  const c=JSON.parse(fs.readFileSync(config.s3File,'utf8'));
  const url=new URL(c.endpoint);if(url.protocol!=='https:')throw new Error('S3 requires HTTPS');
  const region=c.region||'ap-south-1',time=new Date().toISOString().replace(/[:-]|\.\d{3}/g,''),day=time.slice(0,8),scope=`${day}/${region}/s3/aws4_request`;
  // Keep object key separators as path separators. Encoding the whole key as
  // `%2F` produces a different object name for Supabase Storage and breaks
  // hourly `anticheat/<account>/<hour>` keys.
  const pathId = id ? String(id).split('/').map(enc).join('/') : '';
  url.pathname=url.pathname.replace(/\/$/,'')+'/'+enc(config.bucket)+(pathId?'/'+pathId:'');
  const params={...query,'X-Amz-Algorithm':'AWS4-HMAC-SHA256','X-Amz-Credential':c.accessKeyId+'/'+scope,'X-Amz-Date':time,'X-Amz-Expires':'60','X-Amz-SignedHeaders':'host'};
  const canonical=Object.entries(params).map(([k,v])=>[enc(k),enc(v)]).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>k+'='+v).join('&');
  const request=[method,url.pathname,canonical,'host:'+url.host+'\n','host','UNSIGNED-PAYLOAD'].join('\n');
  const key=hmac(hmac(hmac(hmac('AWS4'+c.secretAccessKey,day),region),'s3'),'aws4_request');
  url.search=canonical+'&X-Amz-Signature='+hmac(key,'AWS4-HMAC-SHA256\n'+time+'\n'+scope+'\n'+hash(request)).toString('hex');
  return url.href;
 }
 const name=id=>{if(!/^[a-f0-9]{32}\.png$/.test(id))throw new Error('Invalid image id');return id;};
 const objectName=id=>{id=String(id);if(id.length>240||id.startsWith('/')||id.includes('..')||!/^[A-Za-z0-9_./-]+$/.test(id))throw new Error('Invalid private object name');return id;};
 async function request(method,id,body,contentType='application/octet-stream'){const r=await fetch(signed(method,id),{method,body,headers:body?{'Content-Type':contentType}:{},signal:AbortSignal.timeout(15000)});if(!r.ok)throw new Error('S3 request failed: '+r.status);}
 return {put:(id,bytes)=>request('PUT',name(id),bytes,'image/png'),remove:id=>request('DELETE',name(id)),signed:async id=>signed('GET',name(id)),
  putNamed:(id,bytes,contentType='application/octet-stream')=>request('PUT',objectName(id),bytes,contentType),
  removeNamed:id=>request('DELETE',objectName(id)), signedNamed:async id=>signed('GET',objectName(id)),
  ensureBucket:async()=>{throw new Error('Provision and verify private bucket with admin tooling before enabling S3');},
  list:async()=>{throw new Error('Use service-role administrative backup tooling for bucket listing');}};
}
