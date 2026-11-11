import test from 'node:test';
import assert from 'node:assert/strict';
import {BEHAVIOR_FIELDS,CHANGE_POINT_LIMITATION,findChangePoints,attributionTable,validateMeasurement,validateEndpointReport} from '../tools/qa/gfx/gbg3_bisect.mjs';

const vector=(hash='A',overrides={})=>({...Object.fromEntries(BEHAVIOR_FIELDS.map(field=>[field,hash])),...overrides});
function evaluator(values) {
 const calls=new Map();
 return {calls,read:async rev=>{calls.set(rev,(calls.get(rev)??0)+1);return structuredClone(values[rev]);}};
}
function endpointFixture() {
 const row=(rev,reduced)=>({rev,reduced,fields:vector(rev==='p0'?'A':'B'),renderer:'SwiftShader synthetic evaluator'});
 return {baseRev:'p0',candidateRev:'p1',runs:{base:[row('p0',false),row('p0',false)],candidate:[row('p1',false),row('p1',false)]},
  reduced:{base:row('p0',true),candidate:row('p1',true),equivalent:true},useReduced:true,pass:true};
}

test('a single adjacent change is found and endpoints are independently repeated',async()=>{
 const fake=evaluator({p0:vector(),p1:vector(),p2:vector('B'),p3:vector('B'),p4:vector('B')});
 const changes=await findChangePoints(['p0','p1','p2','p3','p4'],fake.read);
 assert.deepEqual(changes.map(row=>[row.field,row.beforeRev,row.commit,row.before,row.after]),BEHAVIOR_FIELDS.map(field=>[field,'p1','p2','A','B']));
 assert.equal(fake.calls.get('p0'),2);assert.equal(fake.calls.get('p4'),2);
 for(const [rev,count]of fake.calls)if(rev!=='p0'&&rev!=='p4')assert.equal(count,1);
});

test('two changes of one field retain both transitions and hashes',async()=>{
 const fake=evaluator({p0:vector(),p1:vector('A',{'data.edge':'B'}),p2:vector('A',{'data.edge':'B'}),p3:vector('A',{'data.edge':'C'})});
 const changes=await findChangePoints(['p0','p1','p2','p3'],fake.read);
 assert.deepEqual(changes.map(({field,commit,before,after})=>({field,commit,before,after})),[
  {field:'data.edge',commit:'p1',before:'A',after:'B'},
  {field:'data.edge',commit:'p3',before:'B',after:'C'},
 ]);
});

test('different fields changing at different merges are attributed separately',async()=>{
 const fake=evaluator({p0:vector(),p1:vector('A',{samples:'B'}),p2:vector('A',{samples:'B',frontEdges:'C'}),p3:vector('A',{samples:'B',frontEdges:'C','data.dead':'D'})});
 const changes=await findChangePoints(['p0','p1','p2','p3'],fake.read);
 assert.deepEqual(changes.map(row=>[row.field,row.commit]),[['samples','p1'],['frontEdges','p2'],['data.dead','p3']]);
});

test('equal-endpoint pruning documents that an unseen A to B to A reversion is undetectable',async()=>{
 const fake=evaluator({p0:vector(),p1:vector('B'),p2:vector()});
 assert.deepEqual(await findChangePoints(['p0','p1','p2'],fake.read),[]);
 assert.equal(fake.calls.has('p1'),false);
 assert.match(CHANGE_POINT_LIMITATION,/Equal endpoint.*A -> B -> A.*cannot be detected/);
});

test('a reversion is retained when another field keeps the segment endpoints different',async()=>{
 const fake=evaluator({p0:vector(),p1:vector('A',{'data.edge':'B'}),p2:vector('A',{samples:'C'})});
 const changes=await findChangePoints(['p0','p1','p2'],fake.read);
 assert.deepEqual(changes.filter(row=>row.field==='data.edge').map(row=>[row.commit,row.before,row.after]),[['p1','A','B'],['p2','B','A']]);
});

test('a same-revision endpoint mismatch throws before bisection',async()=>{
 for(const badRev of ['p0','p2']){
  const calls=new Map();
  await assert.rejects(findChangePoints(['p0','p1','p2'],async rev=>{
   const count=(calls.get(rev)??0)+1;calls.set(rev,count);
   return vector(rev===badRev&&count===2?'unstable':rev==='p2'?'B':'A');
  }),new RegExp('Unreproducible endpoint '+badRev+': same-rev mismatch'));
  assert.equal(calls.has('p1'),false);
 }
});

test('evaluator metadata and nested behavior are accepted without changing hashes',async()=>{
 const nested=hash=>({data:{edge:hash,edgeCover:hash,floors:hash,dead:hash},samples:hash,frontEdges:hash});
 const changes=await findChangePoints([{sha:'p0'},{rev:'p1'}],async rev=>({fields:nested(rev==='p0'?'A':'B'),dir:rev}));
 assert.equal(changes.length,6);assert.ok(changes.every(row=>row.before==='A'&&row.after==='B'));
 await assert.rejects(findChangePoints(['p0','p1'],async()=>({samples:'A'})),/Missing behavior hash/);
 await assert.rejects(findChangePoints(['p0','p0'],async()=>vector()),/distinct/);
});

test('measurement identity is checked before callers can fill omitted metadata',async()=>{
 assert.deepEqual(validateMeasurement(vector(),{rev:'p0',reduced:false}).fields,vector());
 const row={rev:'p0',reduced:false,fields:vector(),renderer:'SwiftShader synthetic evaluator'};
 assert.deepEqual(validateMeasurement(row,{rev:'p0',reduced:false,requireRenderer:true}).fields,vector());
 for(const mutation of [r=>{r.rev='p1';},r=>{r.rev=undefined;}]){
  const wrong=structuredClone(row);mutation(wrong);
  assert.throws(()=>validateMeasurement(wrong,{rev:'p0',reduced:false}),/Measurement revision mismatch/);
 }
 for(const reduced of [true,'false',undefined])assert.throws(()=>validateMeasurement({...row,reduced},{rev:'p0',reduced:false}),/Measurement recipe mismatch/);
 assert.throws(()=>validateMeasurement({...row,driverHash:'different'},{rev:'p0',reduced:false,driverHash:'expected'}),/Measurement driver provenance mismatch/);
 await assert.rejects(findChangePoints(['p0','p1'],async()=>({...row,rev:'other'})),/Measurement revision mismatch/);
 assert.equal(row.rev,'p0');assert.equal(row.reduced,false);
});

test('saved endpoint validation recomputes admission and accepts both revision-key schemas',()=>{
 const report=endpointFixture(),original=structuredClone(report),expected={base:'p0',candidate:'p1',driverHash:'driver-digest'};
 const validated=validateEndpointReport(report,expected);
 assert.equal(validated.measurements.length,6);assert.deepEqual(validated.aaIdentity,{base:true,candidate:true});
 assert.equal(validated.allSixDiffer,true);assert.equal(validated.reducedEquivalent,true);assert.equal(validated.interiorRecipe,'C1/day');
 assert.deepEqual(report,original);
 const ownSchema={...report,base:report.baseRev,candidate:report.candidateRev,driverHash:expected.driverHash};
 delete ownSchema.baseRev;delete ownSchema.candidateRev;
 assert.equal(validateEndpointReport(ownSchema,expected).allSixDiffer,true);
 for(const row of [...report.runs.base,...report.runs.candidate,report.reduced.base,report.reduced.candidate]){delete row.rev;delete row.reduced;}
 assert.equal(validateEndpointReport(report,expected).measurements.length,6);
});

test('saved PASS reports reject mismatched run identities and invalid admission evidence',()=>{
 const expected={base:'p0',candidate:'p1',driverHash:'driver-digest'};
 const cases=[
  [r=>{r.runs.base[0].rev='p1';},/Measurement revision mismatch/],
  [r=>{r.reduced.candidate.rev='p0';},/Measurement revision mismatch/],
  [r=>{r.runs.candidate[1].reduced=true;},/Measurement recipe mismatch/],
  [r=>{r.reduced.base.reduced=false;},/Measurement recipe mismatch/],
  [r=>{r.runs.base[1].fields.samples='unstable';},/Unreproducible saved endpoint/],
  [r=>{r.runs.base[0].renderer='unverified';},/SwiftShader renderer required/],
  [r=>{delete r.reduced.candidate.renderer;},/SwiftShader renderer required/],
  [r=>{for(const row of r.runs.candidate)row.fields.samples='A';},/all six fields must differ/],
  [r=>{r.runs.base.pop();},/two full runs/],
  [r=>{r.driverHash='different';},/driver provenance differs/],
  [r=>{r.runs.base[0].driverHash='different';},/Measurement driver provenance mismatch/],
  [r=>{r.base='different';},/different revisions/],
  [r=>{r.pass='true';},/pass=true/],
 ];
 for(const [mutate,message]of cases){const report=endpointFixture();mutate(report);assert.throws(()=>validateEndpointReport(report,expected),message);}
});

test('saved reduced-equivalence claims cannot replace measured full versus reduced comparison',()=>{
 const report=endpointFixture();report.reduced.base.fields.samples='reduced-difference';
 const validated=validateEndpointReport(report,{base:'p0',candidate:'p1'});
 assert.equal(validated.reducedEquivalent,false);assert.equal(validated.interiorRecipe,'full');
 assert.equal(report.reduced.equivalent,true);assert.equal(report.useReduced,true);
});

test('attribution preserves repeated fields, both hashes, exact commits and owning evidence',()=>{
 const changes=[
  {field:'data.edge',before:'A',after:'B',beforeRev:'p0',commit:'inner1'},
  {field:'data.edge',before:'B',after:'C',beforeRev:'p1',commit:'merge2',innerCommit:'inner2'},
 ];
 const merges=[{sha:'merge1',tag:'JOB1',commits:['inner1'],intended:'yes',evidence:['spec:4']},
  {sha:'merge2',tag:'JOB2',commits:[{sha:'inner2'}],intended:'no',evidence:['report:8']}];
 const rows=attributionTable(changes,merges);
 assert.deepEqual(rows.map(row=>[row.field,row.before,row.after,row.commit,row.merge,row.innerCommit,row.tag,row.intended,row.evidence]),[
  ['data.edge','A','B','inner1','merge1','inner1','JOB1','yes',['spec:4']],
  ['data.edge','B','C','merge2','merge2','inner2','JOB2','no',['report:8']],
 ]);
 assert.deepEqual(changes[0],{field:'data.edge',before:'A',after:'B',beforeRev:'p0',commit:'inner1'});
});

test('attribution refuses missing hashes and a row without commit or measured unresolved reason',()=>{
 const valid={field:'samples',before:'A',after:'B'};
 assert.throws(()=>attributionTable([valid]),/commit or an explicit unresolved reason/);
 assert.throws(()=>attributionTable([{...valid,unresolvedReason:'  '}]),/commit or an explicit unresolved reason/);
 for(const key of ['before','after']){
  const row={...valid,commit:'p1'};delete row[key];
  assert.throws(()=>attributionTable([row]),/both before and after hashes/);
 }
 const [row]=attributionTable([{...valid,unresolvedReason:'Tree object missing at measured revision p1',evidence:['log:2']}]);
 assert.equal(row.commit,null);assert.equal(row.unresolvedReason,'Tree object missing at measured revision p1');
 assert.deepEqual(row.evidence,['log:2']);
 assert.throws(()=>attributionTable([{...valid,commit:'p1',intended:'maybe'}]),/Intended/);
});

test('aggregate branch attribution retains the first change and every contributing hash transition',()=>{
 const innerTransitions=[{commit:'inner1',beforeRev:'p0',before:'A',after:'B'},{commit:'inner2',beforeRev:'inner1',before:'B',after:'C'}];
 const [row]=attributionTable([{field:'data.edge',before:'A',after:'C',commit:'merge1',innerCommit:'inner1',innerCommits:['inner1','inner2'],innerTransitions}],
  [{sha:'merge1',tag:'JOB1',commits:['inner1','inner2']}]);
 assert.equal(row.innerCommit,'inner1');assert.equal(row.after,'C');assert.equal(row.innerTransitions[0].after,'B');
 assert.deepEqual(row.innerTransitions,innerTransitions);assert.deepEqual(row.innerCommits,['inner1','inner2']);
});
