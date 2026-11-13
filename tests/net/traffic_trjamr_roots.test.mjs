await import('./register.mjs');
process.env.HP_TIER='1';
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {Scene,PerspectiveCamera}=await import('three');
const {setup}=await import('./traffic_cd10_graph_fixture.mjs');
const {setTrafficClock}=await import('../../js/traffic_rules.js');
const {bodyOverlap}=await import('./fixtures/trjamr/harness.mjs');

async function replay(name,x,z){
  const {net}=setup();net.trafficContext=null;
  const {createTraffic}=await import('../../js/traffic.js?trjamr='+name);
  const t=createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net});
  const player={x,z,y:100},camera=new PerspectiveCamera(70,16/9,.1,2000);
  camera.position.set(x,170,z+20);camera.lookAt(x,2,z);
  let now=0;setTrafficClock(()=>now*1000);
  return {t,tick(n){now=n*.05;t.update(.05,now,player,camera.position,camera);}};
}

test('TRJAMR walker mutual wait clears',async()=>{
  const {t,tick}=await replay('walk',1586,-31);
  let pair=null,maxStationary=0,overlaps=0;
  for(let n=0;n<6000;n++){
    tick(n);
    if(n===560){
      const car=t.agents.find(a=>a.audioId===202),walker=t.agents.find(a=>a.audioId===267);
      assert.ok(car&&walker,'T1 b1 captured vehicle/walker pair exists before M1');
      pair=[car,walker];
    }
    if(!pair)continue;
    const [a,w]=pair;
    if(!a.kill)maxStationary=Math.max(maxStationary,a.stationary||0);
    if(!a.kill&&!w.kill&&bodyOverlap(a,w))overlaps++;
    for(const prop of t.junctionControl.gridlock?.parkedBodies||[])
      if(!a.kill&&bodyOverlap(a,{...prop,h:prop.heading||0,type:'car'}))overlaps++;
  }
  assert.ok(maxStationary < 200, 'TRJAMR walker wait ' + maxStationary + ' s');
  assert.equal(overlaps,0,'50 ms walker/vehicle/parked-prop body oracle');
});

test('TRJAMR impossible exit replans',async()=>{
  const {t,tick}=await replay('exit',1271,-489);
  let bikes=null,overlaps=0;
  for(let n=0;n<10000;n++){
    tick(n);
    if(n===4000){
      bikes=t.agents.filter(a=>[191,199].includes(a.audioId));
      assert.equal(bikes.length,2,'T1 b14 e411 stop-line bikes exist');
      assert.ok(bikes.every(a=>a.e===411&&a.next?.e===660));
    }
    if(bikes)for(let i=0;i<bikes.length;i++)for(let j=i+1;j<bikes.length;j++)
      if(!bikes[i].kill&&!bikes[j].kill&&bodyOverlap(bikes[i],bikes[j]))overlaps++;
  }
  assert.ok(bikes.every(a=>a.kill||a.e!==411),'TRJAMR e411 stop-line bikes still stuck after 300 s');
  assert.equal(overlaps,0,'50 ms vehicle/vehicle swept body oracle');
});
