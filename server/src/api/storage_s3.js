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
  url.pathname=url.pathname.replace(/\/$/,'')+'/'+enc(config.bucket)+(id?'/'+enc(id):'');
  const params={...query,'X-Amz-Algorithm':'AWS4-HMAC-SHA256','X-Amz-Credential':c.accessKeyId+'/'+scope,'X-Amz-Date':time,'X-Amz-Expires':'60','X-Amz-SignedHeaders':'host'};
  const canonical=Object.entries(params).map(([k,v])=>[enc(k),enc(v)]).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>k+'='+v).join('&');
  const request=[method,url.pathname,canonical,'host:'+url.host+'\n','host','UNSIGNED-PAYLOAD'].join('\n');
  const key=hmac(hmac(hmac(hmac('AWS4'+c.secretAccessKey,day),region),'s3'),'aws4_request');
  url.search=canonical+'&X-Amz-Signature='+hmac(key,'AWS4-HMAC-SHA256\n'+time+'\n'+scope+'\n'+hash(request)).toString('hex');
  return url.href;
 }
 const name=id=>{if(!/^[a-f0-9]{32}\.png$/.test(id))throw new Error('Invalid image id');return id;};
 async function request(method,id,body){const r=await fetch(signed(method,name(id)),{method,body,headers:body?{'Content-Type':'image/png'}:{},signal:AbortSignal.timeout(15000)});if(!r.ok)throw new Error('S3 request failed: '+r.status);}
 return {put:(id,bytes)=>request('PUT',id,bytes),remove:id=>request('DELETE',id),signed:async id=>signed('GET',name(id)),
  ensureBucket:async()=>{throw new Error('Provision and verify private bucket with admin tooling before enabling S3');},
  list:async()=>{throw new Error('Use service-role administrative backup tooling for bucket listing');}};
}
