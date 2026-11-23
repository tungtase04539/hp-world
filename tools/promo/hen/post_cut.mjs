// Chỉ số khung tính từ 0. Các nhát cắt con nằm trong nhịp của bản âm thanh.
export const fps=30;
export const frameAt=t=>Math.round(t*fps);
export const smooth=x=>{const q=Math.min(1,Math.max(0,x));return q*q*(3-2*q);};
export const sampleUnit=n=>((Math.sin(n*73.124+3.49)*43758.5453)%1+1)%1;
export const distantCast=['P1_l2_f1','P2_l2_f0','P3_l2_f1','P4_l2_f0','P5_l2_f1','P6_l2_f0','P7_l2_f1','P8_l2_f0'];
export const nearCast=['P9','P3','P11','P7','P13','P14','P15','P2','P10','P5','P12','P6'].map(p=>p+'_l0_f0');
export function squarePosition(i){
  const ix=i%42,iz=Math.floor(i/42);
  return {x:-24+1.13*ix+.56*(iz%2)+.54*(sampleUnit(i)-.5),
    z:32+iz+.59*(sampleUnit(i+9)-.5)+.34*Math.sin(ix*.45+iz*.16)};
}
const cutaways={
  '1':[['dial'],['facade',4.38]],
  '2':[['arrival']],
  '3':[['rush'],['fastDial',16.34],['late',17.88]],
  '4':[['cafe'],['slowDial',27.05],['sip',29.28],['tvLead',30]],
  '5':[['penalty'],['ball',33.80],['stopDial','stop']],
  '5b':[['goal'],['restart',39.65]],
  '6':[['children']], '7':[['grand']], '8':[['scratch']],
  '9':[['establish'],['festival',59.02]],
  '10':[['count'],['spinDial','spin']],
  '11':[['horn'],['mc',72.0]], '12':[['alarm'],['panicDial',78.34]],
  '13':[['trapped'],['bread',84.54]], '14':[['stepBite']],
  '15':[['turn'],['wave',94.4]], '16':[['syncDial']],
  '17':[['realize']], '18':[['memoryRush'],['memoryTower',111.12],['memoryBall',112],['memoryScreen',114.70],['memorySquare',115.86]],
  '19':[['wait'],['smile',123.45],['countLead',124.9]],
  '20':[['countdown'],['midnightDial',127.24]],
  '21':[['strike'],['fireworks','burst']],
  '22':[['together']], '23':[['lane'],['watch',142.65],['farewell',144.87]],
};
const memories={memoryRush:['rush',.07],memoryTower:['syncDial',.10],memoryBall:['penalty',0],memoryScreen:['ball',0],memorySquare:['wave',.15]};
export function edit(timeline){
  const events=Object.fromEntries(Object.entries(timeline.sfx).map(([k,v])=>[k,frameAt(v)]));
  events.burst=frameAt(timeline.sfx.midnight+.6);
  const end=frameAt(timeline.picture_end);
  const beats=timeline.beats.map((b,i)=>({key:b.desc.split(' ')[0],desc:b.desc,start:frameAt(b.t),end:frameAt(timeline.beats[i+1]?.t??timeline.picture_end)}));
  const shots=[];
  for(const b of beats.filter(b=>b.end>b.start)){
    const marks=cutaways[b.key].map(([name,time])=>({name,beat:b.key,start:time==null?b.start:typeof time==='string'?events[time]:frameAt(time)}));
    for(const [i,m] of marks.entries()){
      const shot={...m,end:marks[i+1]?.start??b.end};
      if(shot.end<=shot.start)throw Error('Nhát cắt quá ngắn ở '+m.name);
      if(memories[m.name]){
        const [name,offset]=memories[m.name],source=shots.find(q=>q.name===name);
        shot.source=name;shot.sourceFrame=source.start+frameAt(offset);
        if(shot.sourceFrame+shot.end-shot.start>source.end)throw Error('Hồi tưởng vượt lượt quay '+name);
      }
      shots.push(shot);
    }
  }
  if(shots.at(-1).end!==end)throw Error('Thiếu đuôi hình');
  return {events,end,beats,shots};
}
const wrap=(n,base)=>((n%base)+base)%base;
const exact=(sec)=>[wrap(sec,43200)/120,wrap(sec,3600)/10,wrap(sec,60)*6];
export function clockDial(timeline){
  const {events,shots}=edit(timeline);
  const states=timeline.clock.map(row=>({...row,f:frameAt(row.t)}));
  const [normal,fast,slow,stop,resume,spin,lock,midnight]=states;
  if([stop.f,spin.f,lock.f,midnight.f].join()!==[events.stop,events.spin,events.sync,events.midnight].join())throw Error('Mốc kim lệch tiếng');
  const hhmm=s=>{const [h,m]=s.match(/\d\d:\d\d/)[0].split(':').map(Number);return 3600*h+60*m;};
  const start=hhmm(normal.show),morning=hhmm(fast.show),coffee=hhmm(slow.show),frozen=hhmm(stop.show);
  const fastInsert=shots.find(s=>s.name==='fastDial').start, spinTime=hhmm(spin.show);
  const easeStart=lock.f-2*fps,span=(easeStart-spin.f)/fps,land=(lock.f-midnight.f)/fps;
  // The panicked minute hand makes whole extra revolutions. Choose their integer
  // count first so the integral of the brake lands exactly on the civil dial.
  const real=1/3600,turns= Math.round(2*(span+1)-(exact(land)[1]-exact(spinTime)[1])/360);
  const turnsToLock=turns+(exact(land)[1]-exact(spinTime)[1])/360;
  const speed=(turnsToLock-real)/(span+1);
  return f=>{
    const state=states.findLast(s=>s.f<=f);
    if(state===normal)return {angles:exact(start+(f-normal.f)/fps),rate:1,mode:'normal'};
    if(state===fast){
      const t=(f-fast.f)/fps,read=(f-fastInsert)/fps,progress=Math.max(0,Math.min(1,read/2));
      return {angles:[(morning/3600+2*progress)*30,wrap(read,1)*360,wrap(t*1.24,1)*360],rate:1,mode:'fast'};
    }
    if(state===slow)return {angles:exact(coffee+(f-slow.f)/fps*Number(slow.rate)),rate:slow.rate,mode:'slow'};
    if(state===stop||state===resume){
      const secs=state===stop?0:(f-resume.f)/fps;
      return {angles:exact(frozen+secs),rate:state.rate,mode:state===stop?'stopped':'restart'};
    }
    if(state===spin){
      const t=(f-spin.f)/fps,brake=Math.max(0,(f-easeStart)/fps),u=brake/2;
      const traveled=speed*t+(real-speed)*2*(u**3-.5*u**4);
      const hour=exact(spinTime)[0]+(exact(land)[0]-exact(spinTime)[0])*smooth(t/(span+2));
      const sec=wrap(60+land+(f-lock.f)/fps,60)*6;
      return {angles:[hour,wrap(exact(spinTime)[1]+360*traveled,360),sec],rate:speed+(real-speed)*smooth(u),mode:brake?'brake':'spin'};
    }
    const delta=f-midnight.f;
    const angles=exact(delta/fps);angles[2]=wrap(Math.floor(delta/fps),60)*6;
    return {angles,rate:1,mode:'exact',civil:wrap(Math.floor(delta/fps),86400)};
  };
}
