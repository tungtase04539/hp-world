// Read-only per-update route provenance. No setters or agent/controller calls.
import {writeGzip} from '../traffic_cd8_stream.mjs';
import {observeWaits} from '../cd12d/queue_wait.mjs';

const rows=[];
const causes=['replan','firstChoice','other'];
const classes=['passThrough','junctionCorner','deadEnd'];
const counts=()=>Object.fromEntries(causes.map(c=>[c,Object.fromEntries(classes.map(k=>[k,0]))]));
process.once('beforeExit',async()=>{
  if(process.env.E1B_DIAG)await writeGzip(process.env.E1B_DIAG,{
    definition:'Executed same-edge direction changes; replan provenance requires replanAt increase, next identity change and observation of the existing release call in the apply block in one update. Marker-only coincidences are counted separately. Pacing = at least two reversals in 120 seconds; replan pacing requires two replan reversals. Counts are unique walkers per instance.',
    rows:rows.map(r=>({...r,topNodes:[...r.nodes.values()].sort((a,b)=>b.total-a.total||a.node-b.node).slice(0,5),nodes:[...r.nodes.values()]}))
  });
});

export function nodeClass(t,eid,dir){
  const e=t.graph.edges[eid],id=dir?e.a:e.b,n=t.graph.nodes[id],ref=eid*2+dir;
  const kind=n.out.length===1?'deadEnd':n.out.length===2&&!t.junctionControl.controls.has(ref)&&!t.junctionControl.walkControls.has(ref)?'passThrough':'junctionCorner';
  return {node:id,x:n.x,z:n.z,kind};
}

export function observeReversals(t){
  observeWaits(t);
  const row={center:null,frames:0,seconds:0,reversals:counts(),pacing:{total:0,replan:0,replanByClass:Object.fromEntries(classes.map(k=>[k,0]))},crossingStarts:{zebra:0,mouth:0,total:0},replanChoices:0,markerOnlyChoices:0,events:[],nodes:new Map()};
  rows.push(row);
  const states=new WeakMap(),update=t.update;
  // prepare can set the first next, then a rejected replan bumps replanAt in
  // the same update. Observe the existing apply-block call to disambiguate it.
  // This is traffic.js's only junctionControl.release call; delegate once with
  // the original receiver/arguments and never call any controller method extra.
  const release=t.junctionControl.release;
  let released=null;
  t.junctionControl.release=function(...args){
    const a=args[0];
    if(released&&a.type==='walk')released.set(a,{next:a.next,replanAt:a.replanAt});
    return release.apply(this,args);
  };
  t.update=function(...args){
    const before=new Map();
    for(const a of t.agents)if(a.type==='walk'&&!a.kill){
      let state=states.get(a);
      if(!state){state={next:a.next,replan:false,recent:[],paced:false,replanPaced:false,pacedClasses:new Set()};states.set(a,state);}
      // An external fixture may deliberately replace next between updates.
      if(state.next!==a.next){state.next=a.next;state.replan=false;}
      before.set(a,{e:a.e,dir:a.dir,next:a.next,replanAt:a.replanAt,crossing:a.crossing,mouth:a.mouthCross,replan:state.replan});
    }
    released=new Map();
    let result;
    try{result=update.apply(t,args);}catch(error){released=null;throw error;}
    row.center??=[args[2].x,args[2].z];row.frames++;row.seconds+=args[0];
    for(const a of t.agents)if(a.type==='walk'&&!a.kill){
      const old=before.get(a);
      let state=states.get(a);
      if(!state){state={next:a.next,replan:false,recent:[],paced:false,replanPaced:false,pacedClasses:new Set()};states.set(a,state);}
      if(a.crossing&&a.crossing!==old?.crossing){row.crossingStarts.zebra++;row.crossingStarts.total++;}
      if(a.mouthCross&&a.mouthCross!==old?.mouth){row.crossingStarts.mouth++;row.crossingStarts.total++;}
      if(!old)continue;
      if(a.e===old.e&&a.dir===(old.dir^1)){
        const cause=a.prev?(old.replan?'replan':'firstChoice'):'other';
        const node=nodeClass(t,old.e,old.dir),event={time:row.seconds,id:a.audioId,edge:old.e,dir:old.dir,cause,...node};
        row.reversals[cause][node.kind]++;row.events.push(event);
        let summary=row.nodes.get(node.node);
        if(!summary){summary={node:node.node,x:node.x,z:node.z,total:0,replan:0,firstChoice:0,other:0};row.nodes.set(node.node,summary);}
        summary.total++;summary[cause]++;
        state.recent=state.recent.filter(e=>row.seconds-e.time<=120+1e-7);state.recent.push(event);
        if(!state.paced&&state.recent.length>=2){state.paced=true;row.pacing.total++;}
        const replans=state.recent.filter(e=>e.cause==='replan');
        if(!state.replanPaced&&replans.length>=2){state.replanPaced=true;row.pacing.replan++;}
        for(const kind of classes)if(!state.pacedClasses.has(kind)&&replans.filter(e=>e.kind===kind).length>=2){state.pacedClasses.add(kind);row.pacing.replanByClass[kind]++;}
      }
      if(a.next!==old.next){
        const marker=!!a.next&&(a.replanAt||0)>(old.replanAt||0),applied=released.get(a);
        state.replan=marker&&!!applied&&a.next!==applied.next&&(a.replanAt||0)>(applied.replanAt||0);
        if(marker&&!state.replan)row.markerOnlyChoices++;
        if(state.replan)row.replanChoices++;
      }
      state.next=a.next;
    }
    released=null;
    return result;
  };
  return t;
}
