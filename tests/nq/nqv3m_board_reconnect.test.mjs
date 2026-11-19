// NQV3M M2: when the FIRST board GET is lost to the network, a note written offline is sent
// within seconds of reconnecting (not after the 300 s read back-off). A server that answered
// "disabled" (or with a server error) keeps its back-off; POSTs stay one second apart.
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {createNqSync}=await import('../../js/nq/board/sync.js');
const {board_templates:templates}=await import('../../js/nq/glue/content.js');
const NOW=Date.parse('2026-11-20T08:00:00+07:00');
const tpl=(i=0)=>({o:templates.openers[i%3].id,t:templates.targets[i%6].id,w:templates.wishes[i%10].id});
const memory=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};};
const row=(id,at=NOW)=>({id,at,day:'2026-11-20',kind:'tpl',tpl:tpl(),sig:'parent'});

// `get` answers each GET; POSTs are acknowledged like the real server.
function harness(get){
  let at=NOW,live=true,serial=0;const calls=[],local={board:[],wall:[]};
  const sync=createNqSync({templates,storage:memory(),now:()=>at,isOnline:()=>live,readFree:()=>true,localEntries:s=>local[s],request:async(method,body,query)=>{
    calls.push({method,body,query,at});
    if(method==='GET')return get(calls.filter(c=>c.method==='GET').length);
    return {ok:true,data:{enabled:true,entry:{id:String(++serial),surface:body.surface,kind:body.kind,tpl:body.tpl??null,text:body.text??null,sig:body.sig??null,khoa:null,day:'2026-11-20',at}}};
  }});
  return {sync,calls,local,advance:ms=>at+=ms,now:()=>at,online:v=>live=v,
    gets:()=>calls.filter(c=>c.method==='GET'),posts:()=>calls.filter(c=>c.method==='POST')};
}
const okGet={ok:true,data:{enabled:true,entries:[]}};
// Reconnect, then keep resyncing once a simulated second for `seconds`.
async function reconnectFor(h,seconds){
  h.online(true);const start=h.now();
  for(let s=0;s<=seconds;s++){await h.sync.resync();if(s<seconds)h.advance(1000);}
  return start;
}

for(const lost of [{ok:false,error:'network'},{ok:false,error:'offline'},'throw'])
test('NQV3M first GET lost ('+(lost==='throw'?'request throws':lost.error)+'), note written offline is sent within seconds of reconnect',async()=>{
  const h=harness(n=>{if(n===1){if(lost==='throw')throw Error('socket');return lost;}return okGet;});
  try{
    assert.equal((await h.sync.pull('board')).ok,false,'the first GET fails');
    h.online(false);await h.sync.resync();
    h.advance(2000);h.local.board.push(row('offline-note',h.now()));
    h.advance(3000);await h.sync.resync();assert.equal(h.posts().length,0,'nothing is sent while offline');
    const start=await reconnectFor(h,5);
    assert.equal(h.posts().length,1,'sent within 5 s of reconnect, not after 300 s');
    assert.equal(h.posts()[0].body.clientId,'offline-note');
    assert.ok(h.posts()[0].at-start<=5000);
    assert.equal(h.sync.status(),'online');
  }finally{h.sync.dispose();}
});

test('NQV3M POST spacing stays one second after the reconnect retry',async()=>{
  const h=harness(n=>n===1?{ok:false,error:'network'}:okGet);
  try{
    await h.sync.pull('board');h.online(false);await h.sync.resync();
    h.local.board.push(row('a',h.now()),row('b',h.now()+1));h.advance(1000);
    h.online(true);await h.sync.resync();await h.sync.resync();
    assert.deepEqual(h.posts().map(c=>c.body.clientId),['a']);
    h.advance(999);await h.sync.resync();assert.equal(h.posts().length,1);
    h.advance(1);await h.sync.resync();assert.deepEqual(h.posts().map(c=>c.body.clientId),['a','b']);
  }finally{h.sync.dispose();}
});

test('NQV3M control: a server-disabled answer keeps its 10 minute back-off across reconnect',async()=>{
  const h=harness(()=>({ok:true,data:{enabled:false,entries:[]}}));
  try{
    assert.equal((await h.sync.pull('board')).error,'disabled');
    h.online(false);await h.sync.resync();h.local.board.push(row('x',h.now()));h.advance(1000);
    await reconnectFor(h,30);
    assert.equal(h.gets().length,1,'no new GET inside the disabled window');
    assert.equal(h.posts().length,0);
  }finally{h.sync.dispose();}
});

test('NQV3M control: a server error (not the network) keeps the 5 minute read back-off across reconnect',async()=>{
  const h=harness(n=>n===1?{ok:false,error:'server_error',status:503}:okGet);
  try{
    await h.sync.pull('board');h.online(false);await h.sync.resync();h.local.board.push(row('y',h.now()));h.advance(1000);
    await reconnectFor(h,30);
    assert.equal(h.gets().length,1,'no GET retry before the back-off ends');assert.equal(h.posts().length,0);
    h.advance(300000);await h.sync.resync();await h.sync.resync();
    assert.equal(h.posts().length,1,'sent once the back-off ends');
  }finally{h.sync.dispose();}
});
