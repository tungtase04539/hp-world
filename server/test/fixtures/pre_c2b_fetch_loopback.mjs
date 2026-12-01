// Test-only preload: the production rule is HTTPS-only, so the fixture config uses https://storage.test
// and this hook redirects those requests to the local http fixture server.
const real=globalThis.fetch,port=process.env.PRE_C2B_LOOPBACK_PORT;
globalThis.fetch=(input,init)=>{
  const u=new URL(typeof input==='string'?input:input.url);
  if(u.origin==='https://storage.test'){u.protocol='http:';u.host='127.0.0.1:'+port;}
  return real(u,init);
};
