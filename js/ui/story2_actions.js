import { on } from '../gamehooks.js';
import { onPhone, openPhone } from '../phone/registry.js';
import { story2Flags, story2Flag, story2ScenePoint } from '../shared/story2.js';

// Observations gate dialogue locally. Online authority still owns location and receipts.
export function createStory2Actions({ctx,progress,render,button,append,lang}) {
  let current=null,last={x:ctx.pState.pos.x,z:ctx.pState.pos.z},walk=0,run=0,yaw=ctx.cam?.yaw??0,turned=false,round=null;
  const ready=new Map(),failures=new Map(),off=[];
  const entered=new Map();
  const attempts=new Map();
  let basicStatus=null;
  const tr=(vi,en)=>lang()==='en'?en:vi;
  function signal(event) {
    if(!current||current.node.ack!==event)return;
    if(event==='photo:saved'&&Math.hypot(ctx.pState.pos.x-current.point.x,ctx.pState.pos.z-current.point.z)>12)return;
    ready.set(current.key,true);render();
  }
  off.push(on('resident:signal',signal),onPhone('app',e=>{if(e.id==='story-messages')signal('phone:open:messages');}));
  const coach=e=>{if(e.detail?.event==='map:destination'&&current?.node.ack==='map:destination'){
    import('../map2/index.js').then(({getMapInfo})=>{const d=getMapInfo().destination,p=current?.mapPoint;if(d&&p&&Math.hypot(d.x-p.x,d.z-p.z)<2)signal('map:destination');});
  }};
  document.addEventListener?.('hp:coach-event',coach);
  const failed=key=>{failures.set(key,(failures.get(key)??0)+1);render();};
  async function launch() {
    const c=current;if(!c)return;
    const previous=attempts.get(c.key);
    if(previous&&!ready.has(c.key)&&Date.now()-previous>1000)failed(c.key);
    attempts.set(c.key,Date.now());
    try {
      if(c.node.ack==='seat:sat'||c.node.ack==='food:eaten'){
        const {breakfast}=await import('./story30_breakfast.js');
        const flags=story2Flags(progress());
        if(!breakfast(ctx,render,{seatOnly:c.node.ack==='seat:sat',food:story2Flag(flags,'food_banhmi')?'food_banhmi':'food_banhda',failed:()=>failed(c.key)}))failed(c.key);
      }else if(c.node.ack==='photo:saved')openPhone('photo');
      else if(c.node.ack==='phone:open:messages')openPhone('story-messages');
      else if(c.node.ack==='photo:shown'){ready.set(c.key,true);render();}
      else if(c.node.ack==='map:destination'){
        const {setDestination}=await import('../map2/index.js');
        if(!setDestination({...c.mapPoint,label:tr(c.q.id==='story.1.3'?'Quán Hoa':'Gốc phượng',c.q.id==='story.1.3'?'Quán Hoa':'Flamboyant tree')}))failed(c.key);
        openPhone('maps');
      }else if(c.node.ack==='shuttle:round_end'){
        if(round)return;
        const p=ctx.life?.points.find(p=>p.id==='shuttle-opera');
        if(!p||!(await ctx.life.command(p,'join'))?.ok){failed(c.key);return;}
        round={key:c.key,started:Date.now(),hits:0,drops:0,last:0,point:p};ctx.life.open(p.id);
      }
    }catch{failed(c.key);}
  }
  return {
    clear(){current=null;basicStatus=null;},
    bind(q,p,node) {
      current=null;
      if(q.version<32||!node?.ack)return null;
      const key=q.id+':'+node.id,point=story2ScenePoint(q.id);
      if(!entered.has(key))entered.set(key,Date.now());
      const mapPoint=q.id==='story.1.3'?{x:-16,z:138}:{x:-12,z:105};
      current={q,p,node,key,point,mapPoint};
      if(node.image&&ready.has(key)){const img=append('img','');img.src=node.image;img.alt=tr('Ảnh cũ: ba người, bốn suất','Old photo: three people, four portions');img.style.width='100%';}
      if(!ready.has(key)){
        const labels={'seat:sat':['Ngồi','Sit'],'food:eaten':['Ăn','Eat'],'phone:open:messages':['Mở tin nhắn Linh','Open Linh’s messages'],'photo:saved':['Mở Máy ảnh','Open Camera'],'map:destination':['Ghim → Chỉ đường','Pin → Directions'],'photo:shown':['Đưa ảnh','Show photo'],'shuttle:round_end':['Vào vòng đá cầu','Play a round']};
        if(labels[node.ack])button(tr(...labels[node.ack]),launch,'v2_action');
        if((failures.get(key)??0)>=2)button(tr('Bỏ qua bước này','Skip this step'),()=>{ready.set(key,'skipped');render();},'v2_skip');
        if(node.ack==='coach:basic')basicStatus=append('p',tr('Xoay camera, đi 8 m và chạy 2 m.','Turn the camera, walk 8 m and run 2 m.'));
      }
      return {ready:ready.has(key),many:ready.get(key)==='many'};
    },
    tick() {
      const pos=ctx.pState.pos,d=Math.hypot(pos.x-last.x,pos.z-last.z);last={x:pos.x,z:pos.z};
      if(d<2){walk+=d;if(ctx.input?.run)run+=d;}
      if(Math.abs(Math.atan2(Math.sin((ctx.cam?.yaw??0)-yaw),Math.cos((ctx.cam?.yaw??0)-yaw)))>=Math.PI/4)turned=true;
      if(basicStatus)basicStatus.textContent=tr('Xoay camera','Turn camera')+`: ${turned?'✓':'…'} · ${Math.floor(walk)}/8 m · `+tr('Chạy','Run')+`: ${Math.floor(run)}/2 m`;
      if(current?.node.ack==='coach:basic'&&turned&&walk>=8&&run>=2&&!ready.has(current.key))signal('coach:basic');
      if(current?.node.ack==='seat:sat'&&ctx.pState.sit&&!ready.has(current.key))signal('seat:sat');
      if(current?.q.id==='story.6.3'&&current.node.ack==='food:eaten'&&Date.now()-entered.get(current.key)>=20000&&!ready.has(current.key))signal('food:eaten');
      if(round){
        const s=ctx.life.states.get('shuttle-opera'),hits=s?.hits??0;
        round.hits=Math.max(round.hits,hits);if(hits<round.last)round.drops++;round.last=hits;
        if(Date.now()-round.started>=50000||round.drops>=3){
          const completed=round;round=null;ctx.life.command(completed.point,'leave');ready.set(completed.key,completed.hits>=5?'many':true);render();
        }
      }
    },
    destroy(){for(const f of off)f();document.removeEventListener?.('hp:coach-event',coach);if(round)ctx.life?.command(round.point,'leave');},
  };
}
