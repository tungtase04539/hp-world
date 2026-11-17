await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {createPartyRoute}=await import('../../server/src/game/match4v4/party.js');
const {CAPS,CHANNEL,CHAT_CODE}=await import('../../js/shared/protocol.js');
const {decodeS2C}=await import('../../js/shared/codec.js');
test('validated PARTY delivery treats match phrases as u16 presets while enforcing team, blocks, capabilities and shadow',()=>{
  const make=id=>({accountId:id,state:'active',caps:CAPS.SOCIAL1|CAPS.M4,conn:{},entity:{netId:id.charCodeAt(0),x:1,z:2},trust:{caps:{readFree:false}}});
  const a=make('a'),b=make('b'),opponent=make('c'),outside=make('d'),received=[];
  let blocked=false;const route=createPartyRoute({social:{blocked:(s,r)=>blocked&&(s===b||r===b),send:(s,bytes)=>received.push({s,m:decodeS2C(bytes)})},
    membership:id=>id==='d'?null:{key:'l1:0',mode:1,team:[a,b]},quick:JSON.parse(readFileSync(new URL('../../content/match4v4/quick.json',import.meta.url)))});
  assert.equal(route.route(outside,{text:'Cố lên!'}).ok,false);
  assert.equal(route.route(a,{text:'arbitrary input'}).code,CHAT_CODE.PRESET_ONLY);
  const rt=route.route(a,{text:'  Đồng lòng nào!  '.normalize('NFD')});assert.equal(rt.ok,true);
  assert.deepEqual(rt.ctx,{matchPhrase:true,teamKey:'l1:0',audience:['a','b'],x:null,z:null});
  assert.deepEqual(route.check(a,'  Đồng lòng nào!  '.normalize('NFD')),{teamKey:'l1:0',teamIds:['a','b'],mode:1,phrase:'qc.unity'});
  assert.equal(route.deliver(a,rt,{text:'Đồng lòng nào!',shadow:false,ref:42}),2);
  assert.equal(received[1].s,b);assert.equal(received[1].m.channel,CHANNEL.PARTY);assert.equal(received[1].m.msgRef,42);
  assert.equal(received.some(r=>r.s===opponent),false);assert.equal(b.trust.caps.readFree,false);
  received.length=0;assert.equal(route.deliver(a,rt,{text:'Đồng lòng nào!',shadow:true,ref:43}),1);assert.equal(received[0].s,a);
  blocked=true;assert.equal(route.route(a,{text:'Đồng lòng nào!'}).recipients.includes(b),false);
  b.caps=CAPS.SOCIAL1;blocked=false;assert.equal(route.deliver(a,rt,{text:'Đồng lòng nào!',shadow:false,ref:44}),1);
});
