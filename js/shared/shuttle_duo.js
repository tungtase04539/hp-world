// Wire contract (all EVENT values <=8 signed i32):
// FLIGHT [match,seq,fromNetId,toNetId,shotWord,Tdisplay,T,seed_i32]
// shotWord bit15 = server-authoritative far; bits10..14 = talent percent.
// POINT  [match,aScore,bScore,rally,serveNetId,badge,reason]
// END    [match,winnerNetId,aScore,bScore,reason,moneyForRecipient]
// INVITE [kind,otherNetId,handle,mode,remainingSeconds]
// QUICK  [match,fromNetId,lineId]
// SHUTTLE_INVITE target=netId (0 joins the 60s queue), arg=0 rally/1 net.
// target bit31 means an authenticated friends-UI fno, resolved on the server.
// SHUTTLE_ANSWER target=invite handle, arg=0 decline/1 accept;
// target=match handle,arg=2 leaves (forfeit); target=0,arg=3 leaves queue.
import {NET_CELLS,netWindows} from './shuttle_net.js';
export const DUO_KIND=Object.freeze({inside:0,outside:1,thigh:2,heel:3,high:4,smash:5});
export const DUO_INVITE=Object.freeze({INVITE:1,ACCEPTED:2,DECLINED:3,EXPIRED:4,WAITING_RECONNECT:5,WAITING:6});
export const DUO_END=Object.freeze({COMPLETE:0,LEAVE:1,DISCONNECT:2,INELIGIBLE:3});
export function friendInviteTarget(fno) {if(!Number.isSafeInteger(fno)||fno<1||fno>0x7fffffff)throw Error('bad_wire');return (0x80000000|fno)>>>0;}
export const QUICK_LINES=Object.freeze([
 {id:1,vi:'Đẹp lắm!',en:'Nice one!'}, {id:2,vi:'Chuyền nhẹ thôi',en:'Easy passes'},
 {id:3,vi:'Bổ đi!',en:'Smash it!'}, {id:4,vi:'Thêm ván nữa?',en:'One more game?'},
 {id:5,vi:'Mình phải đi rồi',en:'I have to go'}, {id:6,vi:'Cảm ơn bạn',en:'Thanks'}
].map(Object.freeze));
const int=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
const requireInt=(v,a,b)=>{if(!int(v,a,b))throw Error('bad_wire');return v;};
export function packKick({seq,kind,grade,aim,dtLocal}) {
 return {target:(requireInt(seq,0,65535)|(requireInt(kind,0,5)<<16)|(requireInt(grade,0,3)<<19)|(requireInt(aim,0,7)<<21))>>>0,arg:Math.max(0,Math.min(65535,Math.round(Number.isFinite(dtLocal)?dtLocal:0)))};
}
export function unpackKick({target,arg}) {
 requireInt(target,0,0xffffffff);requireInt(arg,0,65535);
 if(target>>>25)throw Error('bad_wire');
 const value={seq:target&65535,kind:(target>>>16)&7,grade:(target>>>19)&3,aim:(target>>>21)&15,dtLocal:arg};
 if(value.kind>5||value.aim>7)throw Error('bad_wire');return value;
}
export function packShot({kind=0,grade=3,aim=1,mode=0,windowPct=0,far=false}) {return requireInt(kind,0,5)|(requireInt(grade,0,3)<<3)|(requireInt(aim,0,7)<<5)|(requireInt(mode,0,1)<<9)|(requireInt(Math.round(windowPct*100),0,25)<<10)|(far?1<<15:0);}
export function unpackShot(word) {requireInt(word,0,65535);const value={kind:word&7,grade:(word>>>3)&3,aim:(word>>>5)&15,mode:(word>>>9)&1,windowPct:((word>>>10)&31)/100,far:!!(word&(1<<15))};if(value.kind>5||value.aim>7||value.windowPct>.25||word&(1<<8))throw Error('bad_wire');return value;}
export function duoWindows({mode=0,kind=0,grade=3,far=false,windowPct=0}) {
 return netWindows({ok:mode===1?230:240,good:140,perfect:80},{smash:kind===5&&grade===3,far,windowPct});
}
export function duoFlightView(f,receiving) {
 const cell=NET_CELLS[Math.min(5,f.aim)];
 return {...f,receiving,at:0,due:f.Tdisplay,T:f.Tdisplay,raised:f.kind===4,kind:Object.keys(DUO_KIND)[f.kind],windows:duoWindows(f),landing:{xMm:receiving&&f.from!==f.to?-cell[0]:cell[0],zMm:cell[1],yMm:0},wind:{xMm:0,zMm:0},pigeonBlocks:[],calledReceiver:0};
}
const shapes={flight:8,point:7,end:6,invite:5,quick:3};
export function packEvent(type,args) {if(!shapes[type]||!Array.isArray(args)||args.length!==shapes[type]||!args.every(n=>int(n,-2147483648,2147483647)))throw Error('bad_wire');return [...args];}
export function unpackEvent(type,args) {
 const a=packEvent(type,Array.from(args));
 if(type==='flight'){const shot=unpackShot(a[4]);if(!int(a[1],0,65535)||a[5]<900||a[5]>a[6]||a[6]>4000)throw Error('bad_wire');return {match:a[0],seq:a[1],from:a[2],to:a[3],...shot,Tdisplay:a[5],T:a[6],seed:a[7]>>>0};}
 if(type==='point')return {match:a[0],score:[a[1],a[2]],rally:a[3],serve:a[4],badge:a[5],reason:a[6]};
 if(type==='end')return {match:a[0],winner:a[1],score:[a[2],a[3]],reason:a[4],money:a[5]};
 if(type==='invite')return {kind:a[0],other:a[1],handle:a[2],mode:a[3],seconds:a[4]};
 if(!int(a[2],1,6))throw Error('bad_wire');return {match:a[0],from:a[1],line:a[2]};
}
export function duoHash(seed,seq) {let h=(seed^Math.imul(seq+1,0x9e3779b9))>>>0;h=Math.imul(h^(h>>>16),0x85ebca6b);return (h^(h>>>13))>>>0;}
export function duoFlight({seed,seq,kind=0,grade=3,aim=1,rtt=0}) {
 const h=duoHash(seed^kind^(grade<<4)^(aim<<8),seq),T=kind===4?2200:kind===5?1100+h%201:1400+h%401;
 return {T,Tdisplay:Math.max(900,T-Math.min(120,Math.max(0,Math.round(rtt/2)))),aim,kind,grade};
}
export function medianRtt(samples=[]) {const a=samples.slice(-5).filter(Number.isFinite).sort((x,y)=>x-y);return Math.max(0,Math.min(200,a.length?a[Math.floor(a.length/2)]:0));}
export function acceptKick({sentAt,arrival,T,Tdisplay,ok=240,good=140,perfect=80,dtLocal,declaredGrade=3,rtts=[]}) {
 if(![sentAt,arrival,T,Tdisplay,ok,good,perfect,dtLocal].every(Number.isFinite)||!int(dtLocal,0,65535)||!int(declaredGrade,0,3))return {accepted:false,grade:0,reason:'bad_wire'};
 const sample=arrival-sentAt-dtLocal,slack=medianRtt([...rtts,sample]),errMs=dtLocal-Tdisplay;
 if(arrival<sentAt+.5*T||arrival>sentAt+T+ok+slack+100)return {accepted:false,grade:0,reason:'receipt_window',sample,slack};
 // Include this measurement in the trailing five, with the absolute 200ms cap.
 if(sample<0||sample>slack+100)return {accepted:false,grade:0,reason:'latency',sample,slack};
 const a=Math.abs(errMs),derived=a<=perfect?3:a<=good?2:a<=ok?1:0;
 return {accepted:derived>0,grade:Math.min(declaredGrade,derived),derived,errMs,sample,slack,reason:derived?'ok':'timing'};
}
export function netMatchOver(score) {return Math.max(...score)>=15||Math.max(...score)>=11&&Math.abs(score[0]-score[1])>=2;}
export function duoRewardEligible({points,elapsedMs,acceptedKicks,mode}) {return mode==='rally'?acceptedKicks>=30:points>=11&&elapsedMs>=90000;}
