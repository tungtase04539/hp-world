// Existing regression fixtures only: move fixed/ephemeral listeners to A's range.
export async function load(url,context,nextLoad) {
 const result=await nextLoad(url,context);
 if(url.endsWith('/server/test/helpers/client.mjs')) {
  const source = 'const talentAPorts = new Set(); const talentAPairs = (process.env.TAL_A_TEST_PORTS || "10422,10424,10426,10428").split(",").map(Number); if(talentAPairs.some(p=>![10422,10424,10426,10428].includes(p))) throw Error("tal_a_invalid_ports");\n' + result.source.toString()
   .replace('const config = testConfig(over);', 'const port = talentAPairs.find(p=>!talentAPorts.has(p)); if(!port) throw Error("tal_a_ports_exhausted"); talentAPorts.add(port); const config = testConfig(over);')
   .replace('...opts });','...opts, ports: {game:port,admin:port+1} });')
   .replace('return { app, config, game:', 'const stop=app.stop.bind(app); app.stop=async(...args)=>{try{return await stop(...args)}finally{talentAPorts.delete(port)}}; return { app, config, game:');
  return {...result,source};
 }
 if(url.endsWith('/server/bots/fakeserver.mjs')) return {...result,source:result.source.toString().replace('game.listen(port, host, r)','game.listen(10426, host, r)').replace('admin.listen(adminPort, host, r)','admin.listen(10427, host, r)')};
 if(url.endsWith('/server/test/pre_c2b_ops.test.js')) return {...result,source:result.source.toString().replaceAll('10222','10428')};
 if(url.endsWith('/server/test/core.test.js')) return {...result,source:result.source.toString().replace("t.listen('127.0.0.1', 0)","t.listen('127.0.0.1', 10429)")};
 return result;
}
