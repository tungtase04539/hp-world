await import('./register.mjs');
process.env.HP_TIER='1';
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {Scene,PerspectiveCamera}=await import('three');
const {setup}=await import('./traffic_cd10_graph_fixture.mjs');
const {setTrafficClock}=await import('../../js/traffic_rules.js');
const {sweptOverlap}=await import('./fixtures/trjamr/harness.mjs');

async function replay(name,x,z){
  const {net}=setup();net.trafficContext=null;
  const {createTraffic}=await import('../../js/traffic.js?trjamr='+name);
  const t=createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net});
  const player={x,z,y:100},camera=new PerspectiveCamera(70,16/9,.1,2000);
  camera.position.set(x,170,z+20);camera.lookAt(x,2,z);
  let now=0;setTrafficClock(()=>now*1000);
  return {t,tick(n){now=n*.05;t.update(.05,now,player,camera.position,camera);}};
}

test('TRJAMR impossible exit replans',async()=>{
  const {t,tick}=await replay('exit',1271,-489);
  let bikes=null,overlaps=0,before;
  for(let n=0;n<10000;n++){
    tick(n);
    if(n===4000){
      bikes=t.agents.filter(a=>[191,199].includes(a.audioId));
      assert.equal(bikes.length,2,'T1 b14 e411 stop-line bikes exist');
      assert.ok(bikes.every(a=>a.e===411&&a.next?.e===660));
    }
    if(bikes)for(let i=0;i<bikes.length;i++)for(let j=i+1;j<bikes.length;j++)
      if(before&&!bikes[i].kill&&!bikes[j].kill&&sweptOverlap(before[i],bikes[i],before[j],bikes[j]))overlaps++;
    if(bikes)before=bikes.map(a=>({...a}));
  }
  assert.ok(bikes.every(a=>a.kill||a.e!==411),'TRJAMR e411 stop-line bikes still stuck after 300 s');
  assert.equal(overlaps,0,'50 ms vehicle/vehicle swept body oracle');
  console.log('TRJAMR_EXIT '+JSON.stringify(bikes.map(a=>({id:a.audioId,e:a.e,kill:!!a.kill,
    noAlternate:a.gridlockRetire?.set.noAlternate,kind:a.gridlockRetire?.set.kind}))));
});
