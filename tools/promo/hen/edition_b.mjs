// Editorial time is in seconds from the supplied recording, never from the old notes.
export const fps=30;
export const retakeKeys=['1','7','18b','19','19b','20'];
export const retakeRevision='e575d408f2437135ca8c08ccea98d34ef5f4a406';
export const frameAt=t=>Math.ceil(t*fps-1e-7);
export const families=['me','ong','ban_ca','cong_nhan','so_mi','be_trai','be_gai','dan1','dan2','dan3'];
const gathering=['hen',...families];
const cast={
  '1':['cong_nhan','dan1','dan2'],'2':['ban_ca','dan1'],'2b':['dan1'],
  '3':['dan2'],'4':['me'],'5':['hen','be_gai','be_trai'],'6':['hen'],'7':[],
  '8':gathering,'9':gathering,'10':gathering,'11':['hen','be_gai'],'12':['hen','ong'],
  '13':gathering,'13b':gathering,'14':gathering,'15':gathering,
  '16':families,'16b':families,'16c':['dan1','dan2','dan3','cong_nhan','ong'],
  '17':gathering,'18':['me'],'18b':['me','hen'],'19':gathering,'19b':gathering,
  '20':['hen','cong_nhan'],'20b':['me']
};
const hours={'2':20.5,'2b':20.5,'3':20.8,'6':20.5,'7':21.5,'16':22.3,'16b':22.3};
export const flashback={start:frameAt(114.42),source:frameAt(27.30),frames:30};
export function makeCut(timeline){
  const {picture_end:end,beats,lamps}=timeline;
  const edge=Math.round(end*fps), marks={};
  for(const {t,what} of lamps){
    const key=/^cảnh (\d+[bc]?):/.exec(what)?.[1];
    if(!key)throw Error('Unknown lamp cue '+what);
    (marks[key]??=[]).push(t);
  }
  const shots=beats.filter(b=>b.t<end).map(({t,desc},i)=>{
    const key=desc.split(' ')[0],start=frameAt(t),stop=Math.min(edge,frameAt(beats[i+1].t));
    if(!cast[key]||stop<=start)throw Error('Invalid beat '+key);
    return {key,id:'b'+key,start,end:stop,time:t,hour:hours[key]??(['1','5','16c','20'].includes(key)?21:22),
      cast:cast[key],marks,sfx:timeline.sfx,sample:Math.floor((start+stop)/2)};
  });
  if(shots.at(-1).end!==edge||beats.at(-1).t!==end)throw Error('Missing picture end');
  return shots;
}
export function ramp(t,a,b){const x=Math.max(0,Math.min(1,(t-a)/(b-a)));return x*x*(3-2*x);}
export function powerAt(s,t,P,occupied=[]){
  const c=s.marks,key=s.key,local=(p,k,more)=>({...p,k,...more});
  const off=(a,b)=>1-ramp(t,a-1/30,a)+ramp(t,b-1/30,b);
  const city=t>=c['7'][0]&&t<c['16'][0]?0:1;
  let lamps=[],W=city,waves=[W,W,W];
  if(key==='1')lamps=[local(P.worker,off(c['1'][0],c['1'][0]+.8))];
  if(key==='3')lamps=[local(P.lake,1-ramp(t,c['3'][0]-1/30,c['3'][0]+1/30))];
  if(key==='4')lamps=[local(P.home,off(...c['4']))];
  if(key==='5'||key==='20'){
    const start=c[key][0],d=t-start;
    const here=d<0?1: .1+.9*(1-ramp(d,0,.45)+ramp(d,1.35,2.85));
    lamps=[local(P.east,here),local(P.eastNext,1),local(P.eastPrev,key==='5'?.1+.9*ramp(t,34.4,35.70):1)];
  }
  if(key==='6')lamps=[local(P.deepLamp,.15)];
  if(['16','16b'].includes(key)){
    const d=t-c['16'][0];waves=[0,.3,.6].map(delay=>ramp(d,delay,delay+.19));W=waves[0];
    lamps=occupied.map(p=>local(p,0));
  }
  if(key==='16c')lamps=occupied.map(p=>local(p,0));
  if(['17','18','18b','19','19b'].includes(key)){
    let k=key.startsWith('19')?1:0, extras={};
    const [a,b]=c['18b'];
    if(key==='18b'){
      k=ramp(t,a,b);extras={heat:k,pool:ramp(t,a+.35,b)};
    }
    const d=t-c['17'][0],flash=key==='17'?.8*ramp(d,0,.17)*(1-ramp(d,.31,.5)):0;
    lamps=[local(P.home,k,extras),local(P.fish,flash),...occupied.filter(p=>p.id!==P.home.id&&p.id!==P.fish.id).map(p=>local(p,0))];
  }
  if(key==='20b')lamps=[local(P.home,off(...c['20b']))];
  return {L:city,W,waves,lamps};
}
export function castAtFrame(s,frame){
  const t=frame/30;
  if(s.key==='2')return [t<9.52?'ban_ca':'dan1'];
  if(s.key==='5'&&t<40.60)return ['hen'];
  if(s.key==='12'&&t>=74.36)return [];
  return s.cast;
}
