await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const {withTestDOM}=await import('../../tools/qa/i1d_test_support.mjs');
const {Vector3,Scene,Group}=await import('three');
const {SITE}=await import('../../js/nq/site.js');
const {default:schedule}=await import('../../content/nq/ceremony.json',{with:{type:'json'}});

const url=new URL('../../js/demo_feedback.js',import.meta.url);
const source=process.env.NQPOLISH1_BASE
  ?execFileSync('git',['show',process.env.NQPOLISH1_BASE+':js/demo_feedback.js'],{cwd:new URL('../../',import.meta.url),encoding:'utf8',timeout:30000})
  :readFileSync(url,'utf8');
// Isolate the lifetime hook; exercise the complete shipped frame/survey code.
const imports=source.match(/^import .*;$/gm).filter(line=>!line.includes("from './gamehooks.js'"));
const dependencies=await import('data:text/javascript,'+encodeURIComponent(imports.join('\n').replace(/from '([^']+)'/g,(_,p)=>"from '"+new URL(p,url).href+"'")+"\nexport {"+imports.map(line=>line.match(/import \{([^}]+)\}/)?.[1]??line.match(/import (\w+)/)[1]).join(',')+"};"));
function initWithHooks(on){return new Function('deps','on','const {'+Object.keys(dependencies).join(',')+'}=deps;'+source.replace(/^import .*;\n/gm,'').replaceAll('export ','').replace(/import\('([^']+)'/g,(_,p)=>"import('"+new URL(p,url).href+"'")+';return initDemoFeedback;')(dependencies,on);}

async function fixture(fn,{search='',now=Date.parse('2026-11-19T12:00:00+07:00'),onCampus=false}={}) {
  return withTestDOM(async({doc,storage})=>{
    const oldNow=Date.now,oldSearch=location.search;let at=now,frame;
    Date.now=()=>at;location.search=search;
    const ctx={net:{online:false},pState:{pos:new Vector3(onCampus?SITE.yard.centre.x:0,2,onCampus?SITE.yard.centre.z:0)},cam:{yaw:0},scene:new Scene()};
    const init=initWithHooks((event,fn)=>{if(event==='frame')frame=fn;return()=>{};});
    try{await init(ctx).nqReady;await fn({doc,storage,ctx,step:dt=>frame(dt),advance:ms=>at+=ms,panel:()=>doc.getElementById('demoFeedbackDialog')});}
    finally{Date.now=oldNow;location.search=oldSearch;}
  });
}
const markers=[
  ['class photo panel',{nqClassphoto:'panel'}],['class photo countdown',{nqClassphoto:'countdown'}],
  ['class photo countdown dock',{nqClassphoto:'countdown-dock'}],['class photo preview',{},'nq-classphoto-preview'],
  ['board',{},'nqBoardOverlay'],['wall close control',{},'nqDialogClose'],
  ['teacher',{nqTeacherId:'nq_t04'}],['drum',{},'nqDrum'],['timeline',{nqTimeline:''}],
  ['role picker',{},'',{'aria-labelledby':'nq-role-title'}],['activities',{nqReader:'1',nqPanel:'tasks'}],
  ['keepsake',{nqKeepsake:'1'}],['classroom',{nqClassroom:'1'}],['identity',{},'nq-id-overlay'],
  ...['flying','toast','caption','confetti'].map(kind=>['flowers '+kind,{nqVase:kind}]),
];
for(const [label,dataset,className='',attrs={}]of markers)test('NQPOLISH1 survey defers during '+label+' and shows later',()=>fixture(({doc,storage,step,panel})=>{
  const node=doc.createElement('section');Object.assign(node.dataset,dataset);node.className=className;for(const [k,v]of Object.entries(attrs))node.setAttribute(k,v);doc.body.append(node);
  step(1201);step(30);assert.equal(!!panel().open,false);assert.equal(storage.getItem('hp.demo.survey'),null,'defer must not mark the survey delivered');
  node.remove();step(.1);assert.equal(panel().open,true);assert.match(panel().textContent,/Trước khi kết thúc/);assert.ok(storage.getItem('hp.demo.survey'));
}));
test('NQPOLISH1 hidden roots/ancestors and persistent campus HUD do not postpone forever',()=>fixture(({doc,step,panel})=>{
  const hidden=doc.createElement('section');hidden.hidden=true;
  const nested=doc.createElement('section');nested.dataset.nqTimeline='';hidden.append(nested);doc.body.append(hidden);
  for(const dataset of [{nqClassphoto:'panel'},{nqControls:'1'},{nqClock:'1'},{nqVase:'yard'},{nqVase:'hall'}]){const n=doc.createElement('section');Object.assign(n.dataset,dataset);n.hidden=!!dataset.nqClassphoto;doc.body.append(n);}
  step(1201);assert.equal(panel().open,true);
}));
test('NQPOLISH1 pending capture without a visible panel defers until the stage clears',()=>fixture(({ctx,step,panel})=>{
  const root=new Group();root.name='nq_classphoto_students';ctx.scene.add(root);step(1201);assert.equal(!!panel().open,false);
  root.removeFromParent();step(.1);assert.equal(panel().open,true);
}));
for(const session of schedule.sessions)for(const phase of schedule.phases)test('NQPOLISH1 campus ceremony '+session.id+'/'+phase.id+' defers until outside',()=>{
  const start=Date.parse('2026-11-20T'+session.start+':00+07:00'),now=start+(phase.fromMin+.1)*60000;
  return fixture(({ctx,step,panel})=>{step(1201);assert.equal(!!panel().open,false);ctx.pState.pos.set(0,2,0);step(.1);assert.equal(panel().open,true);},{now,onCampus:true});
});
test('NQPOLISH1 survey resumes on campus after ceremony ends',()=>fixture(({step,advance,panel})=>{
  step(1201);assert.equal(!!panel().open,false);advance(60001);step(.1);assert.equal(panel().open,true);
},{now:Date.parse('2026-11-20T07:49:00+07:00'),onCampus:true}));
for(const phase of schedule.phases)test('NQPOLISH1 forced phase '+phase.id+' follows NQ override policy',()=>fixture(({ctx,step,panel})=>{
  step(1201);assert.equal(!!panel().open,false);ctx.pState.pos.set(0,2,0);step(.1);assert.equal(panel().open,true);
},{search:'?nq2011ceremony='+phase.id,onCampus:true}));
test('NQPOLISH1 date override advances with the clock and later shows',()=>fixture(({step,advance,panel})=>{
  step(1201);assert.equal(!!panel().open,false);advance(60001);step(.1);assert.equal(panel().open,true);
},{search:'?nq2011date=2026-11-20T07:49',onCampus:true}));
for(const search of ['?nq2011=0&nq2011ceremony=flag','?nq2011ceremony=invalid','?nq2011ceremony=flag&nq2011ceremony=show','?nq2011date=2026-02-30T07:30'])test('NQPOLISH1 disabled/invalid QA override does not block: '+search,()=>fixture(({step,panel})=>{step(1201);assert.equal(panel().open,true);},{search,onCampus:true}));
