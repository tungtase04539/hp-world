import {WEEKLY_CUPS} from '../../../../js/shared/v2/rep.js';
import {cupWeek} from '../../../../js/shared/v2/cups/rules.js';

export const AT=Date.parse('2026-11-02T11:00:00Z');
export const POSITIONS=[1,2,3,4,214,Number.MAX_SAFE_INTEGER];
export function boardFixture(positions=POSITIONS){
  return {available:true,computedAt:AT,rows:positions.map((rank,i)=>({rank,subject:`player-${i}`,name:`Người chơi ${i+1}`,club:'Hội Bến Sông',value:1.04,detail:{shiftCount:24}})),
    me:{rank:214,value:1.04,detail:{shiftCount:24}}};
}
export function cupsFixture(division='rookie'){
  const week=cupWeek(WEEKLY_CUPS,AT);
  return {...week,serverAt:AT,current:{...week.current,jobId:'banh_da_cua',available:true},
    days:week.days.map(d=>d.kind==='job'?{...d,jobId:'banh_da_cua'}:d),
    me:{googleLinked:true,club:{id:'club-a',name:'Bến Sông'},entries:[{kind:'job',division,score:1.21,place:null}],team:null,chessDivision:division},
    standings:{job:{[division]:[]}},clubPos:{job:{rank:4,count:37}},
    chess:[{division,tournamentId:'8e889d46-00c2-48c0-b2ce-f25dc6ea9115',state:'registration'}],
    windows:week.windows,lastWeek:[{kind:'fishing',club:{name:'Bến Sông'},rank:1,value:18400}],
    rewards:{kinds:['decoration','title','club_points']},
    strongest:{allTime:POSITIONS.map((rank,i)=>({rank,clubId:`club-${i}`,name:`Hội Bến Sông ${i+1}`,value:700-i})),
      form:[{rank:214,clubId:'club-a',name:'Bến Sông',value:125}],mine:null}};
}

// Inject only the published I1 readiness/request boundary; views and G14 stay real.
export function sessionFixture({board=boardFixture(),cups=cupsFixture(),lang='vi',enabled=true,online=true,tables={}}={}){
  const calls=[],opened=[];let account='nx56-a',readyCalls=0,boardData=board,cupsData=cups;
  const request=async args=>{
    calls.push(args);
    if(args.path==='/v1/rep')return {jobs:[{id:'giao_hang',name:{vi:'Giao hàng',en:'Delivery'}}]};
    if(args.path.startsWith('/v1/rep/board?'))return boardData;
    if(args.path==='/v1/rep/votes')return {remaining:2,limit:3,visited:[{target:'home-a',name:'Nhà Bến Sông',canVote:true}]};
    if(args.path==='/v1/rep/vote')return {ok:true};
    if(args.path==='/v1/cups')return cupsData;
    if(args.path.startsWith('/v1/cups/'))return {ok:true};
    throw Error('unexpected_fixture_path:'+args.path);
  };
  const game={tier:1,net:{online,cfg:{v2:true},economyAccountId:()=>account},v2:{getV2Enabled:()=>enabled,
    whenV2Ready:async()=>{readyCalls++;return {enabled:true,current:()=>true,content:{tables},ports:{request}};}}};
  return {game,ctx:{game,lang,openApp:(...args)=>opened.push(args)},calls,opened,
    get readyCalls(){return readyCalls;},setAccount:value=>{account=value;},setBoard:value=>{boardData=value;},setCups:value=>{cupsData=value;}};
}
