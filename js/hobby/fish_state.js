// Pure session state: presentation never decides a catch. Commands use LIFE2's receipt path.
import {castPhase} from '../shared/life2.js';
export function canFishAt(spot,pos,cityx=false){return !!spot&&!!pos&&(spot.zone==='core'||spot.zone==='cityx'&&cityx)&&Math.hypot(pos.x-spot.x,pos.z-spot.z)<=3;}
export class FishSession {
 constructor({command,now,rtt=()=>0,event=()=>{},cleanup=()=>{}}){
  this.command=command;this.now=now;this.rtt=rtt;this.event=event;this.cleanup=cleanup;
  this.phase='idle';this.spot=null;this.cast=null;this.castAt=0;this.biteAt=0;this.expiresAt=0;
  this.active=false;this.elapsed=0;this.progress=0;this.tension=0;this.holding=false;this.released=0;
  this.castSent=false;this.reelSent=false;this.landed=false;this.nibbles=0;this.bitten=false;
  this.run=0;this.runs=0;this.runLock=false;this.seed=0;this.walkFor=0;this.generation=0;this.fishId=null;this.caught=false;this.reason='';this.pausedPhase='floating';
 }
 start(spot,pos,cityx,gear){
  if(!canFishAt(spot,pos,cityx))return false;
  if(this.active)this.end('restart');
  if(!gear){this.event('gear');return false;}
  this.active=true;this.spot=spot;this.phase='ready';this.cast=null;this.elapsed=0;this.walkFor=0;this.progress=0;this.generation++;this.event('ready');return true;
 }
 press(){
  if(!this.active)return;
  if(this.phase==='ready'||this.phase==='result'){
   this.phase='casting';this.elapsed=0;this.castSent=false;this.reelSent=false;this.landed=false;this.nibbles=0;this.bitten=false;this.run=0;this.runLock=false;this.progress=0;this.tension=0;this.fishId=null;this.caught=false;this.cast=null;this.holding=false;this.released=0;this.event('cast');
  }else if(this.cast&&!this.reelSent){
   const phase=castPhase(this.cast,this.now());
   if(phase==='unsynced')return;
   if(phase==='expired'){this.sendReel();return;}
   if(phase==='bite'&&(this.phase==='bite'||this.phase==='floating'||this.phase==='nibble')){this.phase='hooked';this.holding=true;this.released=0;this.event('hook');}
   else if(this.phase==='hooked'||this.phase==='reeling'){this.holding=true;this.released=0;}
  }
 }
 release(){this.holding=false;}
 async sendCast(){
  if(this.castSent)return;this.castSent=true;this.event('release');const token=this.generation;const at=this.now();
  let result;try{result=await this.command('cast',this.spot.id);}catch{result=null;}
  if(!this.active||token!==this.generation)return;
  if(!result){this.phase='returning';this.elapsed=0;this.event('error');return;}
  this.acceptCast(result,at);
  this.event('authority');
 }
 acceptCast(cast,at){
  this.cast=cast;this.castAt=Date.parse(cast.castAt)||at;this.biteAt=Date.parse(cast.biteAt);this.expiresAt=Date.parse(cast.expiresAt);
  this.seed=(Math.floor(this.castAt)^Math.floor(this.castAt/65536))>>>0;this.runs=this.seed%2;
 }
 resume(cast){
  if(!this.active||!cast)return false;
  this.acceptCast(cast,this.now());this.castSent=true;this.reelSent=false;this.landed=true;this.nibbles=0;this.bitten=false;this.run=0;this.runLock=false;this.progress=0;this.tension=0;this.elapsed=0;this.holding=false;
  this.phase='floating';this.step(0,this.now());this.event('authority');return true;
 }
 async sendReel(){
  if(this.reelSent)return;this.reelSent=true;this.phase='settling';this.progress=1;this.holding=false;const token=this.generation;
  let result;try{result=await this.command('reel',this.spot.id);}catch{result=null;}
  if(!this.active||token!==this.generation)return;
  this.cast=null;this.caught=result?.caught===true;this.fishId=result?.fishId||null;this.phase='result';this.elapsed=0;
  this.event(result?this.caught?'catch':'miss':'error');
 }
 // @frame
 step(dt,now){
  if(!this.active)return;
  if(!Number.isFinite(now)){if(this.phase!=='unsynced'){this.pausedPhase=this.phase;this.phase='unsynced';}return;}
  if(this.phase==='unsynced')this.phase=this.pausedPhase;
  this.elapsed+=dt;
  if(this.phase==='casting'){
   if(this.elapsed>=.55&&!this.castSent)this.sendCast();
   if(this.elapsed>=1.45&&!this.landed){this.landed=true;this.phase='floating';this.event('land');}
  }else if(this.phase==='returning'){
   if(this.elapsed>=.6){this.phase='ready';this.tension=0;this.elapsed=0;this.event('ready');}
  }else if(this.phase==='result'){
   if(this.elapsed>=1.2){this.phase='ready';this.progress=0;this.tension=0;this.elapsed=0;this.event('ready');}
  }
  if(!this.cast||this.reelSent||this.phase==='casting')return;
  if(this.phase==='hooked'){this.phase='reeling';this.event('reel');}
  if(this.phase==='reeling'){
   if(this.holding&&now>=this.expiresAt-350-this.rtt()){this.sendReel();return;}
   if(this.runLock){
    if(!this.holding){this.released+=dt;if(this.released>=.15){this.runLock=false;this.run++;this.event('resume');}}
    else this.released=0;
   }else if(this.holding){
    this.progress=Math.min(1,this.progress+dt/.8);
    if(this.run<this.runs&&this.progress>=.34){this.progress=.34;this.runLock=true;this.released=0;this.event('run');}
    if(this.progress>=1)this.sendReel();
   }
   this.tension=this.holding?this.runLock?1:.65:.15;return;
  }
  const phase=castPhase(this.cast,now);
  if(phase==='waiting'){
   const till=(this.biteAt-now)/1000;
   if(till<=1.2&&this.nibbles===0){this.nibbles=1;this.event('nibble');}
   if(till<=.6&&this.nibbles===1){this.nibbles=2;this.event('nibble');}
   this.phase=till<=1.2&&till>.98||till<=.6&&till>.38?'nibble':'floating';
  }else if(phase==='bite'){
   this.phase='bite';if(!this.bitten){this.bitten=true;this.event('bite');}
  }else if(phase==='expired')this.phase='expired';
 }
 // @endframe
 // @frame
 guard(dt,input,phone,overlay,photo,interior,mounted,x,z){
  if(!this.active)return;
  if(input>.5)this.walkFor+=dt;else this.walkFor=0;
  if(this.walkFor>=.25)this.end('walk');
  else if(phone)this.end('phone');else if(overlay)this.end('overlay');else if(photo)this.end('photo');
  else if(interior)this.end('interior');else if(mounted)this.end('mount');
  else if(Math.hypot(x-this.spot.x,z-this.spot.z)>1.5)this.end('relocation');
 }
 // @endframe
 end(reason){
  if(!this.active)return;this.reason=reason;this.active=false;this.generation++;this.phase='idle';this.holding=false;this.cast=null;this.tension=0;this.cleanup(reason);this.event('end');
 }
}
