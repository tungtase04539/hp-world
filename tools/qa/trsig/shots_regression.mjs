// Node-only boundary test: execute the real runner with an in-memory server,
// storage and page. Camera calculations use the real roadnet and THREE.
await import('../../../tests/net/register.mjs');
const {default:assert}=await import('node:assert/strict');
const {default:fs}=await import('node:fs');
const {default:path}=await import('node:path');
const {fileURLToPath,pathToFileURL}=await import('node:url');
const {createHash}=await import('node:crypto');
const vm=await import('node:vm');
const THREE=await import('three');
const {buildRoadNet}=await import('../../../js/roadnet.js');
const {ROADS_DT}=await import('../../../js/mapdata.js');
const marks=await import('../../../js/roadmarks.js');
const root=fileURLToPath(new URL('../../../',import.meta.url));
const source=process.argv[2]||fileURLToPath(new URL('shots.mjs',import.meta.url));
const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,
  OSM_SIGNALS:marks.OSM_SIGNALS,OSM_CROSSINGS:marks.OSM_CROSSINGS,MARKS:marks.ROAD_MARK_EVIDENCE});
const outputs=new Map(),options=[],screenshots=[],storage=new Map();let paused=0,coachHidden=false;
const out=path.join(root,'virtual-trsig-shots');
const context=vm.createContext({URL,console:{log(){}},process:{argv:[process.execPath,source,'--root',root,'--out',out],env:{}},
  document:{querySelector(key){assert.equal(key,'[data-coach="resident.later"]');return {click(){paused++;}};},
    getElementById(){return {checkVisibility:()=>!coachHidden};}},
  localStorage:{getItem:key=>storage.get(key)},
  window:{__hp:{THREE,world:{roadNet:net},player:{visible:true},teleport(){},
    resident:{progress:{state:{paused:true}},coach:{enabled:true,setEnabled(value){this.enabled=value;storage.set('hp3d.coach.enabled',value?'on':'off');}}}}}});
const pg={
  async addInitScript(){},async route(){},async waitForTimeout(){},
  async addStyleTag({content}){assert.match(content,/#coach-overlay,#resident-coach\{display:none!important;visibility:hidden!important\}/);coachHidden=true;},
  async waitForFunction(fn){assert.equal(vm.runInContext(`(${fn.toString()})()`,context),true);},
  async evaluate(fn,arg){
    if(fn.name==='headVisibility')return [{head:'upper',visible:5,total:5},{head:'repeater',visible:5,total:5}];
    if(arg?.point){context.poseInput=arg;return vm.runInContext(`(${fn.toString()})(poseInput)`,context);}
    if(typeof arg==='number')return {vehicle:0,pedestrian:false,remaining:10,walkRemaining:0};
    if(fn.toString().includes('__trsigPreFreezeResult'))return {decorative:[],signals:net.signals.length};
    return vm.runInContext(`(${fn.toString()})()`,context);
  },
  async screenshot({path:file}){screenshots.push(file);},
};
const openGame=async option=>{
  options.push(option);for(const [key,value]of Object.entries(option.initialStorage||{}))storage.set(key,value);
  await option.beforeNavigate(pg);
  return {pg,tier:option.quality==='lite'?1:3,gpu:'ANGLE Metal Apple test boundary',hpReadyMs:1,errors:[],async cleanUI(){},async close(){}};
};
const dependencies={
  'node:fs':{default:{readFileSync:fs.readFileSync,mkdirSync(){},writeFileSync(file,value){outputs.set(file,value);}}},
  'node:path':{default:path},'node:url':{fileURLToPath},'node:crypto':{createHash},
  '../launch.mjs':{openGame},'./server.mjs':{serveRoot:async()=>({port:0,async close(){}})},
  './scene_audit.mjs':{auditScene:()=>({})},
  './visibility.mjs':{headVisibility:function headVisibility(){}},
};
const mod=new vm.SourceTextModule(fs.readFileSync(source,'utf8'),{context,identifier:pathToFileURL(source).href,
  initializeImportMeta(meta){meta.url=pathToFileURL(source).href;}});
await mod.link(spec=>{
  const values=dependencies[spec];assert.ok(values,`unexpected runner dependency ${spec}`);
  return new vm.SyntheticModule(Object.keys(values),function(){for(const [key,value]of Object.entries(values))this.setExport(key,value);},{context});
});
await mod.evaluate({timeout:10000});
const result=JSON.parse(outputs.get(path.join(out,'final-shots.json')));
assert.equal(result.records.filter(r=>['driver','pedestrian'].includes(r.view)).length,56,'preserve the original day/night T1/T3 frames');
assert.equal(options.length,4);
for(const option of options)assert.equal(option.initialStorage?.['hp3d.coach.enabled'],'off','disable the coach before world boot');
assert.equal(paused,4,'pause the separate resident lesson card in every boot');
for(const boot of result.boots)assert.deepEqual(boot.coach,{enabled:false,stored:'off',lessonPaused:true,visible:false});
const near=result.records.filter(r=>r.view==='driver-near');
assert.equal(near.length,4,'J(357.5,-261.1) needs an 8 m lane frame in all four modes');
for(const frame of near){
  assert.deepEqual(frame.junction,[357.5,-261.1]);
  assert.equal(frame.approachIndex,1,'clear evidence uses the neighbouring approach, retaining the obstructed first approach as a diagnostic');
  const line=net.signalLines.find(l=>l.ref===frame.pole.entry);
  assert.ok(line);
  const delta=[frame.eye[0]-line.x,frame.eye[2]-line.z];
  assert.ok(Math.abs(-delta[0]*line.tx-delta[1]*line.tz-8)<1e-6,'eye is 8 m upstream of the actual stop stripe');
  assert.ok(Math.abs(delta[0]*line.tz-delta[1]*line.tx+.5)<1e-6,'eye stays in the approaching half of the road, towards its centre');
}
const checks=result.records.filter(r=>r.visibility&&r.view!=='driver-near');
assert.equal(checks.length,8,'report both 12 m and 25 m in every mode');
for(const frame of checks)assert.equal(frame.approachIndex,0,'retain the original obstructed approach for world-owner review');
assert.deepEqual([...new Set(checks.map(r=>r.driverDistance))].sort((a,b)=>a-b),[12,25]);
for(const frame of result.records){assert.equal(frame.ui.coach,false);assert.equal(frame.ui.lessonPaused,true);assert.equal(frame.ui.visible,false);}
assert.equal(screenshots.length,64);
console.log('TRSIGFU_SHOTS_REGRESSION coach=off lesson=paused original=56 near=4 lane=8m checks=12,25m PASS');
