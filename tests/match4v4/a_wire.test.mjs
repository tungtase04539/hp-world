await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const codec=await import('../../js/shared/codec.js');
const {C2S,S2C,PROTO_VERSION,CAPS,EVENT,ACTION,OP_NAMES}=await import('../../js/shared/protocol.js');
test('M4 additive protocol 1 extension uses reserved D2 ids and keeps legacy enum snapshots',()=>{
  assert.equal(PROTO_VERSION,1);assert.equal(CAPS.M4,128);assert.equal(EVENT.M4_CAPS,100);assert.equal(ACTION.M4_ENTER,50);
  assert.equal(C2S.MATCH_INPUT,0x15);assert.equal(S2C.MATCH_STATE,0x8b);
  assert.equal(Object.keys(C2S).includes('MATCH_INPUT'),false);assert.equal(Object.keys(S2C).includes('MATCH_STATE'),false);
  assert.equal(OP_NAMES[0x15],'MATCH_INPUT');assert.equal(OP_NAMES[0x8b],'MATCH_STATE');
});
test('M4 codecs round trip extremes, pool objects, reject short/trailing/count/kind and fuzz without throwing',()=>{
  assert.equal(typeof codec.encodeMatchInput,'function');assert.equal(typeof codec.encodeMatchState,'function');
  const w=new codec.Writer(1024),pool={},spool={};
  for(const kind of [1,14,16,28,255])for(const seq of [0,65535]){
    const bytes=codec.encodeMatchInput(w,kind,seq,-2147483648,2147483647,4294967295).slice();
    assert.equal(bytes.length,16);
    assert.deepEqual(codec.decodeC2S(bytes),{op:0x15,kind,seq,a:-2147483648,b:2147483647,tMs:4294967295});
    const p=codec.decodeC2S(bytes,pool);assert.equal(codec.decodeC2S(bytes,pool),p);
    for(let n=1;n<16;n++)assert.ok(codec.decodeC2S(bytes.slice(0,n)).err);
    assert.ok(codec.decodeC2S(Uint8Array.from([...bytes,0])).err);
    bytes[1]=0;assert.ok(codec.decodeC2S(bytes).err);
  }
  for(const n of [0,1,19,24,32]){
    const vals=Array.from({length:n},(_,i)=>i%2?-2147483648:2147483647);
    const bytes=codec.encodeMatchState(w,6,4294967295,65535,1.7e12+.25,vals).slice();
    assert.equal(bytes.length,17+4*n);
    assert.deepEqual(codec.decodeS2C(bytes),{op:0x8b,kind:6,matchRef:4294967295,seq:65535,serverMs:1.7e12+.25,vals});
    assert.equal(codec.decodeS2C(bytes,spool),codec.decodeS2C(bytes,spool));
    for(let i=1;i<bytes.length;i++)assert.ok(codec.decodeS2C(bytes.slice(0,i)).err);
    assert.ok(codec.decodeS2C(Uint8Array.from([...bytes,0])).err);
    bytes[16]=33;assert.ok(codec.decodeS2C(bytes).err);
  }
  let s=717;for(let i=0;i<5000;i++){s=Math.imul(s,1664525)+1013904223|0;const b=Uint8Array.from({length:(s>>>0)%160},(_,j)=>s>>>j%24);if(b.length)b[0]=i%2?0x15:0x8b;assert.doesNotThrow(()=>codec.decode(b));}
});
test('low-32 clock unwrap handles signed and full-u32 wrap, every vals pair round trips',async()=>{
  const wire=await import('../../js/shared/match4v4/wire.js');
  for(const ref of [4294967200,4294967350,1.79e12])for(const delta of [-400,-1,0,30,2000])assert.equal(wire.fromLo32(wire.lo32(ref+delta),ref),Math.trunc(ref+delta));
  for(const names of ['Result','Praised','Invite','Call','QueueTurn','RejoinOffer','CalibStart','Tug']){
    const n=names==='Tug'?19:names==='Result'?11:names==='Praised'?1:names==='Call'||names==='QueueTurn'?2:3;
    const vals=Array.from({length:n},(_,i)=>i-1),o=wire['unpack'+names](vals);assert.deepEqual(wire['pack'+names](o),vals);
  }
  const l={phase:2,mode:1,flags:5,countdownMsLeft:15000,roomCode:1234,queueLen:1,seats:Array(8).fill(123)};
  assert.deepEqual(wire.unpackLobby(wire.packLobby(l)),l);
  const start={mode:1,slot:0,seed:123,netIds:[1,2,0,0,3,4,0,0],npcMask:204,rulesVersion:1};
  assert.deepEqual(wire.unpackStart(wire.packStart(start)),start);
  for(const name of ['Tick','Spectate'])assert.deepEqual(wire['unpack'+name](wire['pack'+name]([1,2,3])),[1,2,3]);
  assert.deepEqual(wire.unpackEvent(wire.packEvent({event:3,args:[1,2]})),{event:3,args:[1,2]});
});
