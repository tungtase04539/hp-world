import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {buildSoCatalog} from '../../js/shared/v2/so16/catalog.js';
import {soProgress} from '../../js/shared/v2/so.js';

const root=fileURLToPath(new URL('../../',import.meta.url));
const generator='tools/v2/gen_collectible_ids.mjs';
const output='js/shared/v2/collectibles/ids.js';
const inputs=['content/v2/so/dieu.json','content/v2/so/do_hiem.json','content/v2/so16/kites_extra.json'];
const text=file=>fs.readFileSync(path.join(root,file),'utf8').replaceAll('\r\n','\n');
const json=file=>JSON.parse(text(file));
const modules=()=>import('../../js/shared/v2/collectibles/ids.js');
const authored=()=>inputs.map(json);
function temporary(t){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'kf1a-ids-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  return dir;
}
function run(dir,args=[]){
  return spawnSync(process.execPath,[path.join(dir,generator),...args],{cwd:dir,encoding:'utf8',timeout:15000});
}
function put(dir,file,value){
  const target=path.join(dir,file);fs.mkdirSync(path.dirname(target),{recursive:true});
  fs.writeFileSync(target,value);
}
function fixture(t){
  const dir=temporary(t);put(dir,generator,text(generator));
  return dir;
}
function invalid(t,cases){
  const dir=fixture(t),sentinel=path.join(dir,'result.js');
  for(const [label,mutate] of cases){
    const data=authored();mutate(data);
    inputs.forEach((file,i)=>put(dir,file,JSON.stringify(data[i])+'\n'));
    fs.writeFileSync(sentinel,'existing output sentinel\n');
    const result=run(dir,['--out',sentinel]);
    assert.equal(result.status,1,label+' '+result.stderr);
    assert.equal(fs.readFileSync(sentinel,'utf8'),'existing output sentinel\n',label);
    fs.unlinkSync(sentinel);
    assert.equal(run(dir,['--out',sentinel]).status,1,label);
    assert.equal(fs.existsSync(sentinel),false,label);
    assert.equal(run(dir).status,1,label);
    assert.equal(fs.existsSync(path.join(dir,output)),false,label);
  }
}
function catalog(){
  const get=name=>json('content/v2/so16/'+name+'.json');
  return buildSoCatalog({index:json('content/v2/so_index.json'),rows16:get('rows'),overlay:get('overlay'),missions:get('missions_src'),kites:get('kites_extra'),
    art:{...get('art'),layout:get('layout'),frames:get('frames'),rewards:get('rewards')}});
}
function frozen(value){
  if(value&&typeof value==='object'){
    assert.equal(Object.isFrozen(value),true);
    Object.values(value).forEach(frozen);
  }
}

test('KF1a generated IDs retain authored order, exact unlock objects and deep immutability',async()=>{
  const {KITE_FEAT_IDS:feats,KITE_MODEL_IDS:models,RARE_ITEM_IDS:rare,RARE_ITEM_SOURCES:sources}=await modules();
  const [kite,items,extra]=authored();
  assert.deepEqual(feats,kite.entries.filter(r=>r.kind==='feat').map(r=>'so.dieu.'+r.id));
  assert.deepEqual(models,[...kite.entries.filter(r=>r.kind==='model').map(r=>'so.dieu.'+r.id),...extra.rows.map(r=>r.id)]);
  assert.deepEqual(rare,items.entries.map(r=>'so.rare.'+r.id));
  assert.deepEqual([feats.length,models.length,rare.length],[10,14,30]);
  assert.equal(new Set([...feats,...models,...rare]).size,54);
  assert.equal(JSON.stringify(sources),JSON.stringify(Object.fromEntries(items.entries.map(r=>['so.rare.'+r.id,r.unlock]))));
  const counts={side_story:0,job:0,event:0,so:0};
  Object.values(sources).forEach(s=>counts[s.how]++);
  assert.deepEqual(counts,{side_story:24,job:4,event:1,so:1});
  [feats,models,rare,sources].forEach(frozen);
  assert.throws(()=>feats.push('so.dieu.dt99'),TypeError);
  assert.throws(()=>sources[rare[0]].id='changed',TypeError);
});

test('KF1a generator reproduces committed bytes, writes only its target and check detects drift',t=>{
  const dir=fixture(t);inputs.forEach(file=>put(dir,file,text(file)));
  const before=inputs.map(file=>fs.readFileSync(path.join(dir,file)));
  const expected=Buffer.from(text(output));
  assert.equal(expected.toString().startsWith('// SINH TỰ ĐỘNG bởi tools/v2/gen_collectible_ids.mjs — ĐỪNG SỬA TAY\n'),true);
  assert.equal(expected.includes(13),false);assert.equal(expected.at(-1),10);
  for(const name of ['first.js','second.js']){
    const result=run(dir,['--out',name]);assert.equal(result.status,0,result.stderr);
    assert.deepEqual(fs.readFileSync(path.join(dir,name)),expected);
  }
  assert.equal(fs.existsSync(path.join(dir,output)),false);
  const allFiles=()=>fs.readdirSync(dir,{recursive:true}).filter(p=>fs.statSync(path.join(dir,p)).isFile()).sort();
  const files=allFiles();assert.equal(run(dir).status,0);
  assert.deepEqual(allFiles(),[...files,output].sort());
  assert.deepEqual(fs.readFileSync(path.join(dir,output)),expected);
  assert.equal(run(dir,['--check']).status,0);
  const altered=Buffer.concat([expected,Buffer.from('// drift\n')]);
  fs.writeFileSync(path.join(dir,output),altered);
  assert.equal(run(dir,['--check']).status,1);
  assert.deepEqual(fs.readFileSync(path.join(dir,output)),altered);
  fs.unlinkSync(path.join(dir,output));
  assert.equal(run(dir,['--check']).status,1);
  assert.equal(fs.existsSync(path.join(dir,output)),false);
  inputs.forEach((file,i)=>assert.deepEqual(fs.readFileSync(path.join(dir,file)),before[i]));
});

test('KF1a generator rejects duplicate IDs and every group count drift without partial output',t=>{
  const groups=[['feat',d=>d[0].entries,'feat'],['model',d=>d[0].entries,'model'],['extra',d=>d[2].rows],['rare',d=>d[1].entries]];
  const cases=[];
  for(const [name,rows,kind] of groups){
    const relevant=d=>rows(d).filter(r=>!kind||r.kind===kind);
    cases.push([name+' duplicate',d=>{relevant(d)[1].id=relevant(d)[0].id;}]);
    cases.push([name+' too few',d=>{const a=rows(d);a.splice(a.indexOf(relevant(d)[0]),1);}]);
    cases.push([name+' too many',d=>{const r=structuredClone(relevant(d)[0]);r.id=name==='extra'?'so.dieu.dkx_new':name==='rare'?'r99_new':name==='feat'?'dt99':'dk99';rows(d).push(r);}]);
  }
  invalid(t,cases);
});

test('KF1a generator rejects unknown kinds, unlock methods and missing or extra unlock keys',t=>{
  const cases=[
    ['unknown kind',d=>{d[0].entries[0].kind='unknown';}],
    ['missing kind',d=>{delete d[0].entries[0].kind;}],
    ['extra unknown kind',d=>{d[2].rows[0].kind='unknown';}],
    ['rare unknown kind',d=>{d[1].entries[0].kind='unknown';}],
    ['unknown model method',d=>{d[0].entries[0].unlock.how='unknown';}],
    ['unknown feat method',d=>{d[0].entries.at(-1).unlock.how='unknown';}],
    ['missing kite unlock',d=>{delete d[0].entries[0].unlock;}],
    ['extra kite unlock key',d=>{d[0].entries[0].unlock.id='unused';}],
    ['missing kite how',d=>{delete d[0].entries[0].unlock.how;}],
    ['unknown rare method',d=>{d[1].entries[0].unlock.how='unknown';}],
    ['missing rare unlock',d=>{delete d[1].entries[0].unlock;}],
    ['null rare unlock',d=>{d[1].entries[0].unlock=null;}],
    ['array rare unlock',d=>{d[1].entries[0].unlock=[];}],
    ['noncanonical extra',d=>{d[2].rows[0].id='dkx_canh_cop';}],
    ['malformed rare ID',d=>{d[1].entries[0].id='r18';}],
    ['empty source key',d=>{d[1].entries[0].unlock.id='';}],
    ['numeric source key',d=>{d[1].entries[0].unlock.id=1.5;}],
    ['unknown extra format',d=>{d[2].format='unknown';}],
  ];
  for(const how of ['side_story','job','event','so']){
    const find=d=>d[1].entries.find(r=>r.unlock.how===how);
    for(const key of Object.keys(authored()[1].entries.find(r=>r.unlock.how===how).unlock)){
      cases.push([how+' missing '+key,d=>{delete find(d).unlock[key];}]);
    }
    cases.push([how+' extra key',d=>{find(d).unlock.unused='extra';}]);
  }
  invalid(t,cases);
});

test('KF1a all IDs resolve in the real catalog with unchanged quotas and six non-counting models',async()=>{
  const {KITE_FEAT_IDS:feats,KITE_MODEL_IDS:models,RARE_ITEM_IDS:rare,RARE_ITEM_SOURCES:sources}=await modules();
  const cat=catalog();assert.equal(cat.rows.length,362);
  for(const id of feats)assert.deepEqual({page:cat.byId[id]?.page,kind:cat.byId[id]?.kind},{page:'dieu',kind:'flight_feat'});
  for(const [i,id] of models.entries()){
    assert.deepEqual({page:cat.byId[id]?.page,kind:cat.byId[id]?.kind},{page:'dieu',kind:'model'});
    assert.equal(cat.byId[id].countsTowardProgress,i<8,id);
  }
  for(const id of rare){
    assert.equal(cat.byId[id]?.page,'rare',id);
    assert.equal(cat.byId[id].unlockKind,sources[id].how,id);
    assert.equal(cat.byId[id].legacySource,undefined,id);
  }
  const progress=soProgress({entries:{}},cat);
  assert.equal(progress.overall.total,281);
  assert.equal(progress.pages.dieu.total,18);
});

test('KF1a rare sources resolve all authored side rewards, jobs, market event and the Ha story',async()=>{
  const {RARE_ITEM_SOURCES:sources}=await modules();
  let sides=0,jobs=0,events=0,so=0;
  for(const [id,source] of Object.entries(sources)){
    if(source.how==='side_story'){
      const side=json('content/v2/side/'+source.id+'.json');sides++;
      assert.equal(side.id,source.id);
      assert.equal(side.reward.effects.some(e=>e.kind==='item'&&e.id===id.slice('so.rare.'.length)),true,id);
    }else if(source.how==='job'){
      jobs++;assert.equal(json('content/v2/jobs.json').rows.some(r=>r.id===source.job),true,id);
    }else if(source.how==='event'){
      events++;assert.equal(source.event,'cho_phien');
      assert.equal(json('content/v2/events.json').rows.some(r=>r.id===source.event),true,id);
    }else{so++;assert.deepEqual(source,{how:'so'});}
  }
  assert.deepEqual([sides,jobs,events,so],[24,4,1,1]);
  assert.deepEqual(sources['so.rare.r18_khung_dieu_tre'],{how:'side_story',id:'s_n63_ha'});
});
