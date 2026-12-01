await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const {photoHost,photoView,flush}=await import('./nqfix1f_host.mjs');
const {classPhotoSlots}=await import('../../js/nq/classphoto/slots.js');
const {SITE}=await import('../../js/nq/site.js');
const url=new URL('../../js/nq/classphoto/stage.js',import.meta.url);
const source=process.env.NQPOLISH1_BASE?execFileSync('git',['show',process.env.NQPOLISH1_BASE+':js/nq/classphoto/stage.js'],{cwd:new URL('../../',import.meta.url),encoding:'utf8',timeout:30000}):readFileSync(url,'utf8');
const {classPhotoSpec,createClassPhotoStage}=await import('data:text/javascript,'+encodeURIComponent(source.replace(/from '([^']+)'/g,(_,p)=>"from '"+(p.startsWith('.')?new URL(p,url).href:p)+"'")));

test('NQPOLISH1 both human pose choices retain the N1-compatible wave, including remote participants',async t=>{
  const h=photoHost();t.after(()=>h.cleanup());const emotes=[];h.hooks.on('emote',id=>emotes.push(id));
  for(const pose of ['wave','clap']){
    const s=photoView('upright-'+pose,5000);s.self.pose=pose;s.participants[0].pose=pose;s.participants.push({netId:2,slot:1,pose});
    const spec=classPhotoSpec(s,{social:{myNetId:()=>1},ra:()=>({positions:()=>[{netId:2}]})},classPhotoSlots(SITE));
    assert.equal(spec.emote.get(2),1,'non-wave emotes switch uniformed remote N1 to the compatibility body');
    const stage=createClassPhotoStage(h.options);try{stage.begin(s);stage.warm(s);assert.equal(emotes.at(-1),1,'local N1 must keep its uniformed body');}finally{stage.dispose();}
  }
});
test('NQPOLISH1 capture waits past the two-second N1 wave and its crossfade, then restores',async t=>{
  const h=photoHost({online:false}),s=photoView('upright',5000),stage=createClassPhotoStage(h.options),old=h.game.player.group.position.clone();
  const emotes=[];h.hooks.on('emote',id=>emotes.push(id));t.after(()=>{stage.dispose();h.cleanup();});
  const result=stage.capture(s);await flush();
  for(let i=0;i<22;i++)h.frame();
  assert.equal(h.downloads.length,0,'0.8s captures the tilted wave; even 2s still has its 0.22s crossfade');
  for(let i=0;i<5;i++)h.frame();assert.equal(await result,true);assert.equal(h.downloads.length,1);
  assert.deepEqual(h.game.player.group.position,old);assert.equal(h.game.photoMode,null);assert.equal(emotes.at(-1),0);
  h.frame();assert.equal(h.downloads.length,1);
});
